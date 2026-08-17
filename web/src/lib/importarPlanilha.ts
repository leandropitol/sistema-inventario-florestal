// importarPlanilha.ts
// Porte da leitura/normalização de planilhas de main.py (_ler_campo,
// _ler_cubagens, _detectar_linha_header). Roda no navegador via SheetJS.

// Import dinâmico (não estático) de propósito: o SheetJS só é baixado
// quando o usuário realmente envia um arquivo, mantendo o carregamento
// inicial da página leve.
import type * as XLSXNamespace from 'xlsx';
import type { ArvoreCampo, SecaoCubagem } from './inventario';

// ──────────────────────────────────────────────
// Utilitários
// ──────────────────────────────────────────────

function normalizarChave(v: unknown): string {
  return String(v ?? '')
    .toLowerCase()
    .trim()
    .replace(/ /g, '_');
}

/** Remove espaços/parênteses de um nome de coluna, para comparação de sinônimos. */
function normalizarNomeColuna(col: string): string {
  return col.toLowerCase().replace(/ /g, '_').replace(/[()]/g, '').trim();
}

/** Converte célula em número, aceitando vírgula ou ponto como decimal. */
function paraNumero(v: unknown): number | null {
  if (v === null || v === undefined || v === '') return null;
  if (typeof v === 'number') return Number.isFinite(v) ? v : null;
  const s = String(v).trim().replace(',', '.');
  if (s === '') return null;
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
}

/**
 * Varre as primeiras `maxScan` linhas e retorna o índice da linha onde ao
 * menos `minMatches` palavras-chave aparecem como células inteiras (não
 * substring) — mesma heurística de `_detectar_linha_header` em main.py.
 */
function detectarLinhaCabecalho(
  linhas: unknown[][],
  keywords: string[],
  maxScan = 10,
  minMatches = 2,
): number {
  let melhorLinha = 0;
  let melhorContagem = 0;
  const limite = Math.min(maxScan, linhas.length);
  for (let i = 0; i < limite; i++) {
    const valores = (linhas[i] ?? [])
      .filter((v) => v !== undefined && v !== null && String(v).trim() !== '')
      .map((v) => normalizarChave(v));
    let matches = 0;
    for (const kw of keywords) {
      if (valores.some((v) => v === kw || v.startsWith(kw + '_'))) matches++;
    }
    if (matches > melhorContagem) {
      melhorContagem = matches;
      melhorLinha = i;
    }
    if (matches >= minMatches) return i;
  }
  return melhorLinha;
}

async function lerWorkbook(file: File): Promise<XLSXNamespace.WorkBook> {
  const XLSX = await import('xlsx');
  const buffer = await file.arrayBuffer();
  return XLSX.read(buffer, { type: 'array', cellDates: false });
}

/** Extrai linhas de dados (array de objetos coluna→valor) de uma aba. */
async function extrairLinhas(
  wb: XLSXNamespace.WorkBook,
  nomeAbaPreferida: string,
  keywords: string[],
  prefixosSubtitulo: string[],
): Promise<{ headers: string[]; linhas: { primeiraColuna: unknown; valores: Record<string, unknown> }[] }> {
  const XLSX = await import('xlsx');
  const nomeAba = wb.SheetNames.includes(nomeAbaPreferida) ? nomeAbaPreferida : wb.SheetNames[0];
  const ws = wb.Sheets[nomeAba];
  const todasLinhas: unknown[][] = XLSX.utils.sheet_to_json(ws, { header: 1, defval: null, blankrows: true });

  const headerRow = detectarLinhaCabecalho(todasLinhas, keywords);
  const headers = (todasLinhas[headerRow] ?? []).map((h) => String(h ?? '').trim());

  const linhas: { primeiraColuna: unknown; valores: Record<string, unknown> }[] = [];
  for (let i = headerRow + 1; i < todasLinhas.length; i++) {
    const linha = todasLinhas[i];
    if (!linha || linha.every((v) => v === null || v === undefined || String(v).trim() === '')) continue;
    const primeiraColuna = linha[0];
    // Remove linhas de subtítulo (ex.: "(inteiro)", "(cm)", "Ref. árvore...")
    const strPrimeira = String(primeiraColuna ?? '');
    if (prefixosSubtitulo.some((p) => strPrimeira.startsWith(p))) continue;

    const valores: Record<string, unknown> = {};
    headers.forEach((h, idx) => {
      valores[h] = linha[idx] ?? null;
    });
    linhas.push({ primeiraColuna, valores });
  }

  return { headers, linhas };
}

// ──────────────────────────────────────────────
// Tabela de campo
// ──────────────────────────────────────────────

function mapearColunaCampo(colOriginal: string): 'parcela' | 'arvore' | 'cap_cm' | 'h_m' | null {
  const lc = normalizarNomeColuna(colOriginal);
  if (lc.includes('parcela')) return 'parcela';
  if (lc.includes('arvore') || lc.includes('tree')) return 'arvore';
  if (lc.startsWith('cap')) return 'cap_cm';
  if (lc === 'h' || lc === 'h_m' || lc === 'altura' || lc === 'height' || lc.startsWith('h_')) return 'h_m';
  return null;
}

export class ErroImportacao extends Error {}

/** Lê e normaliza a tabela de campo (aba "DadosCampo"). */
export async function lerPlanilhaCampo(file: File): Promise<ArvoreCampo[]> {
  const wb = await lerWorkbook(file);
  const { headers, linhas } = await extrairLinhas(wb, 'DadosCampo', ['parcela', 'arvore', 'cap'], ['(']);

  const mapa = new Map<string, ReturnType<typeof mapearColunaCampo>>();
  for (const h of headers) mapa.set(h, mapearColunaCampo(h));

  const presentes = new Set(Array.from(mapa.values()));
  for (const obrigatoria of ['parcela', 'arvore', 'cap_cm'] as const) {
    if (!presentes.has(obrigatoria)) {
      throw new ErroImportacao(
        `Coluna obrigatória ausente: "${obrigatoria}"\nColunas encontradas: ${headers.join(', ')}`,
      );
    }
  }

  const resultado: ArvoreCampo[] = [];
  for (const { valores } of linhas) {
    let parcela: unknown = null;
    let arvore: unknown = null;
    let capCm: number | null = null;
    let hM: number | null = null;
    for (const h of headers) {
      const destino = mapa.get(h);
      if (destino === 'parcela') parcela = valores[h];
      else if (destino === 'arvore') arvore = valores[h];
      else if (destino === 'cap_cm') capCm = paraNumero(valores[h]);
      else if (destino === 'h_m') hM = paraNumero(valores[h]);
    }
    if (parcela === null || parcela === undefined || arvore === null || arvore === undefined) continue;
    if (capCm === null || !(capCm > 0)) continue;
    resultado.push({
      parcela: parcela as string | number,
      arvore: arvore as string | number,
      cap_cm: capCm,
      h_m: hM,
    });
  }
  return resultado;
}

// ──────────────────────────────────────────────
// Cubagens
// ──────────────────────────────────────────────

function mapearColunaCubagem(colOriginal: string): 'arvore' | 'h_m' | 'ci_cm' | null {
  const lc = normalizarNomeColuna(colOriginal);
  if (lc.includes('arvore') || lc.includes('tree')) return 'arvore';
  if (['h', 'h_m', 'hi', 'altura', 'h_secao'].includes(lc)) return 'h_m';
  if (lc.startsWith('ci') || lc.includes('circunferencia') || lc.includes('circ')) return 'ci_cm';
  return null;
}

/** Lê e normaliza os dados de cubagem (aba "Cubagens"). */
export async function lerPlanilhaCubagens(file: File): Promise<SecaoCubagem[]> {
  const wb = await lerWorkbook(file);
  const { headers, linhas } = await extrairLinhas(wb, 'Cubagens', ['arvore', 'ci_cm', 'h_m'], ['(', 'Ref']);

  const mapa = new Map<string, ReturnType<typeof mapearColunaCubagem>>();
  for (const h of headers) mapa.set(h, mapearColunaCubagem(h));

  const presentes = new Set(Array.from(mapa.values()));
  for (const obrigatoria of ['arvore', 'h_m', 'ci_cm'] as const) {
    if (!presentes.has(obrigatoria)) {
      throw new ErroImportacao(
        `Coluna obrigatória ausente nas cubagens: "${obrigatoria}"\nColunas encontradas: ${headers.join(', ')}`,
      );
    }
  }

  const resultado: SecaoCubagem[] = [];
  for (const { valores } of linhas) {
    let arvore: unknown = null;
    let hM: number | null = null;
    let ciCm: number | null = null;
    for (const h of headers) {
      const destino = mapa.get(h);
      if (destino === 'arvore') arvore = valores[h];
      else if (destino === 'h_m') hM = paraNumero(valores[h]);
      else if (destino === 'ci_cm') ciCm = paraNumero(valores[h]);
    }
    if (arvore === null || arvore === undefined) continue;
    if (hM === null) continue;
    if (ciCm === null || !(ciCm > 0)) continue;
    resultado.push({ arvore: arvore as string | number, h_m: hM, ci_cm: ciCm });
  }
  return resultado;
}
