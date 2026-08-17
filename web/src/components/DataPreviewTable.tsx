// Tabela de prévia genérica — equivalente ao ttk.Treeview usado no app
// desktop para mostrar as primeiras linhas dos dados carregados.

interface Props {
  linhas: object[];
  colunas: Array<{ chave: string; titulo: string }>;
  maxLinhas?: number;
}

function formatarValor(v: unknown): string {
  if (v === null || v === undefined) return '';
  if (typeof v === 'number') {
    return Number.isInteger(v) ? String(v) : v.toFixed(4);
  }
  return String(v);
}

export default function DataPreviewTable({ linhas, colunas, maxLinhas = 200 }: Props) {
  if (linhas.length === 0) {
    return (
      <p className="text-sm" style={{ color: 'var(--cor-texto-suave)' }}>
        Nenhum dado carregado ainda.
      </p>
    );
  }

  const visiveis = linhas.slice(0, maxLinhas);

  return (
    <div className="tabela-wrap" style={{ maxHeight: 320, overflowY: 'auto' }}>
      <table className="tabela">
        <thead>
          <tr>
            {colunas.map((c) => (
              <th key={c.chave}>{c.titulo}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {visiveis.map((linha, i) => {
            const registro = linha as Record<string, unknown>;
            return (
              <tr key={i}>
                {colunas.map((c) => (
                  <td key={c.chave}>{formatarValor(registro[c.chave])}</td>
                ))}
              </tr>
            );
          })}
        </tbody>
      </table>
      {linhas.length > maxLinhas && (
        <p className="text-xs px-2 py-1" style={{ color: 'var(--cor-texto-suave)' }}>
          Mostrando as primeiras {maxLinhas} de {linhas.length} linhas.
        </p>
      )}
    </div>
  );
}
