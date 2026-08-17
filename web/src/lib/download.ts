// download.ts
// Utilitário para disparar o download de um Blob no navegador (Excel/DOCX
// gerados no cliente — sem nenhum servidor envolvido).

export function baixarBlob(blob: Blob, nomeArquivo: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = nomeArquivo;
  document.body.appendChild(a);
  a.click();
  a.remove();
  // Libera a URL depois de um instante, dando tempo do navegador iniciar o download.
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
