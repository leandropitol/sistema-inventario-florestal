import { useState } from 'react';

interface Props {
  valor: string;
}

/** Valor monoespaçado com botão "copiar" — usado na página Apoie o Projeto. */
export default function CopyableField({ valor }: Props) {
  const [copiado, setCopiado] = useState(false);

  const copiar = async () => {
    try {
      await navigator.clipboard.writeText(valor);
      setCopiado(true);
      setTimeout(() => setCopiado(false), 2000);
    } catch {
      // Clipboard API indisponível (ex.: contexto não seguro) — o valor
      // já está visível e selecionável manualmente, então não é bloqueante.
    }
  };

  return (
    <div className="flex flex-wrap items-center gap-2">
      <code
        className="text-xs sm:text-sm"
        style={{
          background: 'var(--cor-superficie-alt)',
          border: '1px solid var(--cor-borda)',
          borderRadius: '0.5rem',
          padding: '0.5rem 0.7rem',
          wordBreak: 'break-all',
          flex: '1 1 220px',
        }}
      >
        {valor}
      </code>
      <button type="button" className="btn btn-secondary" onClick={copiar}>
        {copiado ? '✓ Copiado' : '📋 Copiar'}
      </button>
    </div>
  );
}
