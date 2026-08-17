import { useRef } from 'react';
import type { ArvoreCampo, SecaoCubagem } from '../lib/inventario';
import DataPreviewTable from './DataPreviewTable';

interface Props {
  campo: ArvoreCampo[] | null;
  campoNome: string | null;
  erroCampo: string | null;
  cubagens: SecaoCubagem[] | null;
  cubagensNome: string | null;
  erroCubagens: string | null;
  aoSelecionarCampo: (file: File) => void;
  aoSelecionarCubagens: (file: File) => void;
}

const COLUNAS_CAMPO = [
  { chave: 'parcela', titulo: 'Parcela' },
  { chave: 'arvore', titulo: 'Árvore' },
  { chave: 'cap_cm', titulo: 'CAP (cm)' },
  { chave: 'h_m', titulo: 'h (m)' },
];

const COLUNAS_CUBAGEM = [
  { chave: 'arvore', titulo: 'Árvore' },
  { chave: 'h_m', titulo: 'h (m)' },
  { chave: 'ci_cm', titulo: 'ci (cm)' },
];

export default function DadosEntradaStep({
  campo, campoNome, erroCampo,
  cubagens, cubagensNome, erroCubagens,
  aoSelecionarCampo, aoSelecionarCubagens,
}: Props) {
  const inputCampoRef = useRef<HTMLInputElement>(null);
  const inputCubagensRef = useRef<HTMLInputElement>(null);

  return (
    <div className="card p-5 flex flex-col gap-5">
      <header className="flex items-center gap-3">
        <span className="step-numero">1</span>
        <div>
          <h2 className="text-base font-semibold">Dados de Entrada</h2>
          <p className="text-sm" style={{ color: 'var(--cor-texto-suave)' }}>
            Envie a planilha de campo (obrigatória) e, se tiver, a de cubagem rigorosa.
          </p>
        </div>
      </header>

      {/* Tabela de campo */}
      <section className="flex flex-col gap-2">
        <div className="flex flex-wrap items-center gap-3">
          <span className="text-sm font-semibold">Tabela de campo (.xlsx)</span>
          <button type="button" className="btn btn-primary" onClick={() => inputCampoRef.current?.click()}>
            📂 Escolher arquivo
          </button>
          <a className="btn btn-secondary" href="/tabela_campo_modelo.xlsx" download>
            ⬇️ Baixar modelo
          </a>
          <input
            ref={inputCampoRef}
            type="file"
            accept=".xlsx,.xls"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) aoSelecionarCampo(file);
              e.target.value = '';
            }}
          />
          {campoNome && (
            <span className="badge" title={campoNome}>
              {campoNome.length > 32 ? `…${campoNome.slice(-30)}` : campoNome}
            </span>
          )}
        </div>
        <p className="text-xs" style={{ color: 'var(--cor-texto-suave)' }}>
          Colunas obrigatórias na aba "DadosCampo": <b>Parcela | Arvore | CAP_cm</b> — <b>h_m</b> é
          opcional (deixe em branco se a árvore não foi medida).
        </p>
        {erroCampo && (
          <p className="text-sm rounded-md px-3 py-2" style={{ background: 'var(--cor-erro-fundo)', color: 'var(--cor-erro)' }}>
            {erroCampo}
          </p>
        )}
        {campo && (
          <>
            <p className="text-sm">
              {campo.length} árvore(s) em {new Set(campo.map((c) => c.parcela)).size} parcela(s).
            </p>
            <DataPreviewTable linhas={campo} colunas={COLUNAS_CAMPO} />
          </>
        )}
      </section>

      <hr style={{ borderColor: 'var(--cor-borda)' }} />

      {/* Cubagens */}
      <section className="flex flex-col gap-2">
        <div className="flex flex-wrap items-center gap-3">
          <span className="text-sm font-semibold">Cubagens (.xlsx) — opcional</span>
          <button type="button" className="btn btn-secondary" onClick={() => inputCubagensRef.current?.click()}>
            📂 Escolher arquivo
          </button>
          <input
            ref={inputCubagensRef}
            type="file"
            accept=".xlsx,.xls"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) aoSelecionarCubagens(file);
              e.target.value = '';
            }}
          />
          {cubagensNome && (
            <span className="badge" title={cubagensNome}>
              {cubagensNome.length > 32 ? `…${cubagensNome.slice(-30)}` : cubagensNome}
            </span>
          )}
        </div>
        <p className="text-xs" style={{ color: 'var(--cor-texto-suave)' }}>
          Só é necessário se você quiser ajustar o polinômio de afilamento com seus próprios dados de
          cubagem. Colunas obrigatórias na aba "Cubagens": <b>Arvore | h_m | ci_cm</b>.
        </p>
        {erroCubagens && (
          <p className="text-sm rounded-md px-3 py-2" style={{ background: 'var(--cor-erro-fundo)', color: 'var(--cor-erro)' }}>
            {erroCubagens}
          </p>
        )}
        {cubagens && (
          <>
            <p className="text-sm">{cubagens.length} seção(ões) de cubagem.</p>
            <DataPreviewTable linhas={cubagens} colunas={COLUNAS_CUBAGEM} />
          </>
        )}
      </section>
    </div>
  );
}
