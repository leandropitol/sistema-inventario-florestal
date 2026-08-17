interface Props {
  podeProcessar: boolean;
  processando: boolean;
  log: string[];
  temResultado: boolean;
  exportando: 'excel' | 'docx' | null;
  aoProcessar: () => void;
  aoExportarExcel: () => void;
  aoExportarDocx: () => void;
}

function tagDaLinha(linha: string): string {
  if (linha.startsWith('✔')) return 'log-ok';
  if (linha.startsWith('⚠')) return 'log-warn';
  if (linha.startsWith('✗')) return 'log-error';
  if (linha.startsWith('─') || linha.startsWith('═')) return 'log-sep';
  return 'log-info';
}

export default function ProcessarStep({
  podeProcessar, processando, log, temResultado, exportando,
  aoProcessar, aoExportarExcel, aoExportarDocx,
}: Props) {
  return (
    <div className="card p-5 flex flex-col gap-4">
      <header className="flex items-center gap-3">
        <span className="step-numero">3</span>
        <div>
          <h2 className="text-base font-semibold">Processar &amp; Exportar</h2>
          <p className="text-sm" style={{ color: 'var(--cor-texto-suave)' }}>
            Todo o cálculo roda aqui no seu navegador — nada é enviado para nenhum servidor.
          </p>
        </div>
      </header>

      <div className="flex flex-wrap gap-3">
        <button type="button" className="btn btn-primary" disabled={!podeProcessar || processando} onClick={aoProcessar}>
          {processando ? '⏳ Processando…' : '▶️ Processar'}
        </button>
        <button
          type="button"
          className="btn btn-secondary"
          disabled={!temResultado || exportando !== null}
          onClick={aoExportarExcel}
        >
          {exportando === 'excel' ? '⏳ Gerando…' : '📊 Exportar Excel (.xlsx)'}
        </button>
        <button
          type="button"
          className="btn btn-secondary"
          disabled={!temResultado || exportando !== null}
          onClick={aoExportarDocx}
        >
          {exportando === 'docx' ? '⏳ Gerando…' : '📄 Exportar Relatório (.docx)'}
        </button>
      </div>

      <div>
        <h3 className="text-sm font-semibold mb-1.5">Log de Processamento</h3>
        <div className="log-panel">
          {log.length === 0 ? (
            <span style={{ opacity: 0.6 }}>Aguardando processamento…</span>
          ) : (
            log.map((linha, i) => (
              <div key={i} className={tagDaLinha(linha)}>
                {linha}
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
