import type { ParametrosProcessamento } from '../lib/inventario';
import { COEFS_PADRAO } from '../lib/inventario';

interface Props {
  params: ParametrosProcessamento;
  aoAlterar: (novo: ParametrosProcessamento) => void;
  numSecoesCubagem: number;
}

const MODELOS_HIPSO: Array<{ valor: string; rotulo: string }> = [
  { valor: 'auto', rotulo: 'Automático (seleciona maior R²)' },
  { valor: 'h = b0 + b1·ln(d)', rotulo: 'h = b0 + b1·ln(d)' },
  { valor: 'h = b0 + b1·d²', rotulo: 'h = b0 + b1·d²' },
  { valor: 'h = b0 + b1·(1/d)', rotulo: 'h = b0 + b1·(1/d)' },
  { valor: 'ln(h) = b0 + b1·ln(d)', rotulo: 'ln(h) = b0 + b1·ln(d)' },
];

function CampoNumero({
  rotulo, valor, onChange, dica, passo = 'any',
}: {
  rotulo: string;
  valor: number;
  onChange: (v: number) => void;
  dica?: string;
  passo?: string;
}) {
  return (
    <label className="flex flex-col gap-1">
      <span className="text-sm">{rotulo}</span>
      <input
        type="number"
        step={passo}
        className="input"
        value={Number.isFinite(valor) ? valor : ''}
        onChange={(e) => onChange(e.target.valueAsNumber)}
      />
      {dica && (
        <span className="text-xs" style={{ color: 'var(--cor-texto-suave)' }}>
          {dica}
        </span>
      )}
    </label>
  );
}

export default function ParametrosStep({ params, aoAlterar, numSecoesCubagem }: Props) {
  const set = <K extends keyof ParametrosProcessamento>(chave: K, valor: ParametrosProcessamento[K]) =>
    aoAlterar({ ...params, [chave]: valor });

  const setCoef = (i: number, valor: number) => {
    const novos = params.coefsManual.slice();
    novos[i] = valor;
    aoAlterar({ ...params, coefsManual: novos });
  };

  return (
    <div className="card p-5 flex flex-col gap-6">
      <header className="flex items-center gap-3">
        <span className="step-numero">2</span>
        <div>
          <h2 className="text-base font-semibold">Parâmetros</h2>
          <p className="text-sm" style={{ color: 'var(--cor-texto-suave)' }}>
            Ajuste conforme o desenho amostral e a classificação de sortimentos usada.
          </p>
        </div>
      </header>

      {/* Parcelas */}
      <section className="flex flex-col gap-3">
        <h3 className="text-sm font-semibold" style={{ color: 'var(--verde-escuro)' }}>
          Configuração das Parcelas
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <CampoNumero
            rotulo="Área de cada parcela (m²)"
            valor={params.areaParcela}
            onChange={(v) => set('areaParcela', v)}
            dica="Área da unidade amostral — ex.: 400 m² (20×20 m)"
          />
          <CampoNumero
            rotulo="Altura do toco (m)"
            valor={params.hToco}
            onChange={(v) => set('hToco', v)}
            dica="Ponto de início do fuste — use 0,0 para a base"
          />
        </div>
      </section>

      {/* Sortimentos */}
      <section className="flex flex-col gap-3">
        <h3 className="text-sm font-semibold" style={{ color: 'var(--verde-escuro)' }}>
          Definição dos Sortimentos
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-3">
          <div className="sm:col-span-2 text-sm font-semibold">S1 — Tora</div>
          <CampoNumero rotulo="dpf mínimo (cm)" valor={params.s1Dpf} onChange={(v) => set('s1Dpf', v)} />
          <CampoNumero rotulo="Comprimento (m)" valor={params.s1Comp} onChange={(v) => set('s1Comp', v)} />
          <div className="sm:col-span-2 text-sm font-semibold mt-2">S2 — Torete</div>
          <CampoNumero rotulo="dpf mínimo (cm)" valor={params.s2Dpf} onChange={(v) => set('s2Dpf', v)} />
          <CampoNumero rotulo="Comprimento (m)" valor={params.s2Comp} onChange={(v) => set('s2Comp', v)} />
        </div>
      </section>

      {/* Hipsometria */}
      <section className="flex flex-col gap-3">
        <h3 className="text-sm font-semibold" style={{ color: 'var(--verde-escuro)' }}>
          Modelo Hipsométrico
        </h3>
        <div className="flex flex-col gap-1.5">
          {MODELOS_HIPSO.map((m) => (
            <label key={m.valor} className="flex items-center gap-2 text-sm">
              <input
                type="radio"
                name="modeloHipso"
                checked={params.modeloHipso === m.valor}
                onChange={() => set('modeloHipso', m.valor)}
              />
              {m.rotulo}
            </label>
          ))}
        </div>
      </section>

      {/* Taper */}
      <section className="flex flex-col gap-3">
        <h3 className="text-sm font-semibold" style={{ color: 'var(--verde-escuro)' }}>
          Polinômio de Afilamento (Taper)
        </h3>
        <label className="flex items-center gap-2 text-sm">
          <input type="radio" name="taper" checked={params.usarCoefsPadrao} onChange={() => set('usarCoefsPadrao', true)} />
          Usar coeficientes configurados abaixo
        </label>
        <label className="flex items-center gap-2 text-sm">
          <input
            type="radio"
            name="taper"
            checked={!params.usarCoefsPadrao}
            onChange={() => set('usarCoefsPadrao', false)}
          />
          Ajustar a partir dos dados de cubagem carregados
          {numSecoesCubagem > 0 && numSecoesCubagem < 10 && (
            <span style={{ color: 'var(--cor-aviso)' }}>
              &nbsp;(apenas {numSecoesCubagem} seção(ões) — mínimo de 10; cai para o padrão)
            </span>
          )}
        </label>

        <div
          className="grid grid-cols-2 sm:grid-cols-3 gap-3 p-3 rounded-lg"
          style={{ background: 'var(--verde-fundo)' }}
        >
          {params.coefsManual.map((c, i) => (
            <label key={i} className="flex items-center gap-2 text-sm">
              <span style={{ minWidth: '1.5rem' }}>b{i}:</span>
              <input
                type="number"
                step="any"
                className="input"
                disabled={!params.usarCoefsPadrao}
                value={c}
                onChange={(e) => setCoef(i, e.target.valueAsNumber)}
              />
            </label>
          ))}
        </div>
        <button
          type="button"
          className="btn btn-secondary self-start"
          onClick={() => set('coefsManual', COEFS_PADRAO.slice())}
        >
          Restaurar padrão
        </button>
      </section>
    </div>
  );
}
