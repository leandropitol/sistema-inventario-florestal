// numBr.ts
// Formatação numérica pt-BR (vírgula decimal) — porte de _num_br e
// _decimals_from_fmt em exportar.py. Os exports Excel gravam números como
// texto com vírgula, para o arquivo ficar correto independente da
// configuração regional do Excel de quem abrir.

/** Extrai o número de casas decimais de um formato tipo '0.0000' ou '#,##0.000000'. */
export function decimaisDoFormato(fmt: string | undefined): number {
  if (!fmt || !fmt.includes('.')) return 0;
  const fracao = fmt.split('.').pop() ?? '';
  return [...fracao].filter((c) => c === '0' || c === '#').length;
}

/** Formata um número com vírgula como separador decimal. */
export function numBr(valor: number, decimais: number): string {
  if (!Number.isFinite(valor)) return '';
  return valor.toFixed(decimais).replace('.', ',');
}
