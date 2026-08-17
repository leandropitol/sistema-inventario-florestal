import { COLUNAS_RESUMO } from '../lib/inventario';
import type { ResultadoProcessamento } from '../lib/inventario';

interface Props {
  resultado: ResultadoProcessamento | null;
}

const CARD_CORES = ['#1B5E20', '#1565C0', '#4527A0', '#E65100', '#880E4F', '#006064'];

export default function ResultadosStep({ resultado }: Props) {
  return (
    <div className="card p-5 flex flex-col gap-4">
      <header className="flex items-center gap-3">
        <span className="step-numero">4</span>
        <div>
          <h2 className="text-base font-semibold">Resultados</h2>
          <p className="text-sm" style={{ color: 'var(--cor-texto-suave)' }}>
            Estatísticas globais e resumo por parcela.
          </p>
        </div>
      </header>

      {!resultado ? (
        <p className="text-sm" style={{ color: 'var(--cor-texto-suave)' }}>
          Processe os dados na etapa anterior para ver os resultados aqui.
        </p>
      ) : (
        <>
          <div className="flex flex-wrap gap-3">
            {[
              ['Parcelas', String(resultado.global.nParcelas)],
              ['Árvores', String(resultado.global.nArvoresTotal)],
              ['DAP médio (cm)', resultado.global.dapMedio.toFixed(2)],
              ['h médio (m)', resultado.global.hMedio.toFixed(2)],
              ['G média (m²/ha)', resultado.global.gMedia.toFixed(4)],
              ['V Total (m³/ha)', resultado.global.vTotalMedio.toFixed(4)],
            ].map(([rotulo, valor], i) => (
              <div key={rotulo} className="stat-card" style={{ background: CARD_CORES[i] }}>
                <div className="valor">{valor}</div>
                <div className="rotulo">{rotulo}</div>
              </div>
            ))}
          </div>

          <div className="tabela-wrap">
            <table className="tabela">
              <thead>
                <tr>
                  {COLUNAS_RESUMO.map((c) => (
                    <th key={c.chave}>{c.titulo}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {resultado.resumo.map((linha, i) => (
                  <tr key={i}>
                    {COLUNAS_RESUMO.map((c) => {
                      const v = linha[c.chave];
                      return (
                        <td key={c.chave}>
                          {c.decimais !== undefined ? (v as number).toFixed(c.decimais) : String(v)}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}
