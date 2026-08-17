import { useCallback, useState } from 'react';
import type { ArvoreCampo, ParametrosProcessamento, ResultadoProcessamento, SecaoCubagem } from '../lib/inventario';
import { COEFS_PADRAO, processarInventario } from '../lib/inventario';
import { ErroImportacao, lerPlanilhaCampo, lerPlanilhaCubagens } from '../lib/importarPlanilha';
import { exportarExcel } from '../lib/exportarExcel';
import { exportarDocx } from '../lib/exportarDocx';
import { baixarBlob } from '../lib/download';
import DadosEntradaStep from '../components/DadosEntradaStep';
import ParametrosStep from '../components/ParametrosStep';
import ProcessarStep from '../components/ProcessarStep';
import ResultadosStep from '../components/ResultadosStep';

const PARAMS_INICIAIS: ParametrosProcessamento = {
  areaParcela: 400.0,
  hToco: 0.0,
  s1Dpf: 13.0,
  s1Comp: 2.3,
  s2Dpf: 8.0,
  s2Comp: 3.3,
  modeloHipso: 'auto',
  usarCoefsPadrao: true,
  coefsManual: COEFS_PADRAO.slice(),
};

export default function CalculadoraPage() {
  const [campo, setCampo] = useState<ArvoreCampo[] | null>(null);
  const [campoNome, setCampoNome] = useState<string | null>(null);
  const [erroCampo, setErroCampo] = useState<string | null>(null);

  const [cubagens, setCubagens] = useState<SecaoCubagem[] | null>(null);
  const [cubagensNome, setCubagensNome] = useState<string | null>(null);
  const [erroCubagens, setErroCubagens] = useState<string | null>(null);

  const [params, setParams] = useState<ParametrosProcessamento>(PARAMS_INICIAIS);
  const [resultado, setResultado] = useState<ResultadoProcessamento | null>(null);
  const [processando, setProcessando] = useState(false);
  const [exportando, setExportando] = useState<'excel' | 'docx' | null>(null);

  const aoSelecionarCampo = useCallback(async (file: File) => {
    setErroCampo(null);
    try {
      const dados = await lerPlanilhaCampo(file);
      if (dados.length === 0) {
        setErroCampo('Nenhuma árvore válida encontrada nessa planilha. Confira as colunas obrigatórias.');
        return;
      }
      setCampo(dados);
      setCampoNome(file.name);
    } catch (exc) {
      setErroCampo(exc instanceof ErroImportacao ? exc.message : `Erro ao ler o arquivo: ${String(exc)}`);
    }
  }, []);

  const aoSelecionarCubagens = useCallback(async (file: File) => {
    setErroCubagens(null);
    try {
      const dados = await lerPlanilhaCubagens(file);
      setCubagens(dados);
      setCubagensNome(file.name);
    } catch (exc) {
      setErroCubagens(exc instanceof ErroImportacao ? exc.message : `Erro ao ler o arquivo: ${String(exc)}`);
    }
  }, []);

  const aoProcessar = useCallback(async () => {
    if (!campo) return;
    setProcessando(true);
    setResultado(null);
    // Pequena pausa para o navegador pintar o estado "Processando…" antes
    // do cálculo síncrono (instantâneo para o tamanho típico de inventário).
    await new Promise((r) => setTimeout(r, 30));
    try {
      const res = processarInventario(campo, cubagens, params);
      setResultado(res);
    } finally {
      setProcessando(false);
    }
  }, [campo, cubagens, params]);

  const aoExportarExcel = useCallback(async () => {
    if (!resultado) return;
    setExportando('excel');
    try {
      const blob = await exportarExcel(resultado);
      baixarBlob(blob, 'ProcessamentoInventario_Resultado.xlsx');
    } finally {
      setExportando(null);
    }
  }, [resultado]);

  const aoExportarDocx = useCallback(async () => {
    if (!resultado) return;
    setExportando('docx');
    try {
      const blob = await exportarDocx(resultado);
      baixarBlob(blob, 'Relatorio_InventarioFlorestal.docx');
    } finally {
      setExportando(null);
    }
  }, [resultado]);

  return (
    <div className="flex flex-col gap-6">
      <h1 className="sr-only">Inventário Florestal Online — calculadora</h1>

      <DadosEntradaStep
        campo={campo}
        campoNome={campoNome}
        erroCampo={erroCampo}
        cubagens={cubagens}
        cubagensNome={cubagensNome}
        erroCubagens={erroCubagens}
        aoSelecionarCampo={aoSelecionarCampo}
        aoSelecionarCubagens={aoSelecionarCubagens}
      />

      <ParametrosStep params={params} aoAlterar={setParams} numSecoesCubagem={cubagens?.length ?? 0} />

      <ProcessarStep
        podeProcessar={campo !== null}
        processando={processando}
        log={resultado?.log ?? []}
        temResultado={resultado !== null}
        exportando={exportando}
        aoProcessar={aoProcessar}
        aoExportarExcel={aoExportarExcel}
        aoExportarDocx={aoExportarDocx}
      />

      <ResultadosStep resultado={resultado} />
    </div>
  );
}
