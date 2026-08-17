// exportarExcel.ts
// Porte de InventarioFlorestalApp/exportar.py (exportar_excel + abas) para
// exceljs, gerando o .xlsx inteiramente no navegador.

// Import só de tipos (apagado na compilação) — o exceljs de verdade só é
// baixado dentro de exportarExcel(), quando o usuário pede a exportação.
import type ExcelJS from 'exceljs';
import { COLUNAS_RESUMO } from './inventario';
import type { ResultadoProcessamento } from './inventario';
import { decimaisDoFormato, numBr } from './numBr';

// ──────────────────────────────────────────────
// Cores e estilos (mesmas do exportar.py)
// ──────────────────────────────────────────────

const COR_HEADER = '2E7D32'; // verde escuro
const COR_SUBHEAD = 'A5D6A7'; // verde claro
const COR_LINHA_ALT = 'F1F8E9'; // verde muito claro (linhas alternadas)
const COR_BRANCO = 'FFFFFF';
const COR_CINZA = 'ECEFF1';

function argb(hex6: string): string {
  return 'FF' + hex6;
}

function bordaFina(): Partial<ExcelJS.Borders> {
  const lado: Partial<ExcelJS.Border> = { style: 'thin', color: { argb: argb('BDBDBD') } };
  return { top: lado, left: lado, right: lado, bottom: lado };
}

interface OpcoesHeader {
  bg?: string;
  fontColor?: string;
  bold?: boolean;
  wrap?: boolean;
  halign?: 'left' | 'center' | 'right';
}

function headerStyle(
  ws: ExcelJS.Worksheet,
  row: number,
  col: number,
  texto: string,
  opts: OpcoesHeader = {},
): ExcelJS.Cell {
  const cell = ws.getCell(row, col);
  cell.value = texto;
  cell.font = {
    bold: opts.bold ?? true,
    color: { argb: argb(opts.fontColor ?? 'FFFFFF') },
    name: 'Calibri',
    size: 10,
  };
  cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: argb(opts.bg ?? COR_HEADER) } };
  cell.alignment = { horizontal: opts.halign ?? 'center', vertical: 'middle', wrapText: opts.wrap ?? true };
  cell.border = bordaFina();
  return cell;
}

interface OpcoesDataCell {
  fmt?: string;
  bg?: string;
  bold?: boolean;
  halign?: 'left' | 'center' | 'right';
}

function dataCell(
  ws: ExcelJS.Worksheet,
  row: number,
  col: number,
  valor: unknown,
  opts: OpcoesDataCell = {},
): ExcelJS.Cell {
  let display: unknown = valor;
  let fmt = opts.fmt;
  let halign = opts.halign ?? 'right';

  if (fmt && valor !== null && valor !== undefined) {
    const fv = typeof valor === 'number' ? valor : Number(valor);
    if (Number.isFinite(fv)) {
      display = numBr(fv, decimaisDoFormato(fmt));
      fmt = undefined; // célula texto → sem number_format
      halign = 'right';
    }
  }

  const cell = ws.getCell(row, col);
  cell.value = (display ?? null) as ExcelJS.CellValue;
  cell.font = { name: 'Calibri', size: 10, bold: opts.bold ?? false };
  cell.alignment = { horizontal: halign, vertical: 'middle' };
  cell.border = bordaFina();
  if (opts.bg) cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: argb(opts.bg) } };
  if (fmt) cell.numFmt = fmt;
  return cell;
}

function autofit(ws: ExcelJS.Worksheet, minW = 8, maxW = 30): void {
  ws.columns.forEach((col) => {
    let maxLen = 0;
    col.eachCell?.({ includeEmpty: false }, (cell) => {
      const v = cell.value;
      const s = v === null || v === undefined ? '' : String(v);
      maxLen = Math.max(maxLen, s.length);
    });
    col.width = Math.max(minW, Math.min(maxLen + 2, maxW));
  });
}

const FMT6 = '#,##0.000000';

// ──────────────────────────────────────────────
// Aba UnidadesAmostrais
// ──────────────────────────────────────────────

function abaUnidadesAmostrais(wb: ExcelJS.Workbook, resultado: ResultadoProcessamento): void {
  const ws = wb.addWorksheet('UnidadesAmostrais');
  const df = resultado.arvores;

  ws.mergeCells(1, 1, 1, 4);
  headerStyle(ws, 1, 1, 'MEDIDO', { bg: COR_HEADER });
  ws.mergeCells(1, 5, 1, 13);
  headerStyle(ws, 1, 5, 'CALCULADO', { bg: '1B5E20' });

  const headers = [
    'Parcela', 'Árvore', 'CAP (cm)', 'h (m)',
    'DAP (cm)', 'g (m²)', 'h estimado (m)',
    'NT-S1', 'S1 (m³)', 'NT-S2', 'S2 (m³)', 'Finas (m³)', 'Vcc (m³)',
  ];
  headers.forEach((h, i) => headerStyle(ws, 2, i + 1, h));

  ws.getRow(1).height = 22;
  ws.getRow(2).height = 28;
  ws.views = [{ state: 'frozen', ySplit: 2 }];

  df.forEach((row, i) => {
    const r = i + 3;
    const bg = i % 2 === 0 ? COR_LINHA_ALT : COR_BRANCO;
    dataCell(ws, r, 1, row.parcela, { halign: 'center', bg });
    dataCell(ws, r, 2, row.arvore, { halign: 'center', bg });
    dataCell(ws, r, 3, row.cap_cm, { fmt: '0.00', bg });
    dataCell(ws, r, 4, row.h_m !== null && Number.isFinite(row.h_m) ? row.h_m : null, { fmt: '0.00', bg });
    dataCell(ws, r, 5, row.DAP, { fmt: '0.0000', bg });
    dataCell(ws, r, 6, row.g, { fmt: FMT6, bg });
    dataCell(ws, r, 7, row.h_est, { fmt: '0.0000', bg });
    dataCell(ws, r, 8, row.NT_S1, { halign: 'center', bg });
    dataCell(ws, r, 9, row.S1, { fmt: FMT6, bg });
    dataCell(ws, r, 10, row.NT_S2, { halign: 'center', bg });
    dataCell(ws, r, 11, row.S2, { fmt: FMT6, bg });
    dataCell(ws, r, 12, row.Finas, { fmt: FMT6, bg });
    dataCell(ws, r, 13, row.Vcc, { fmt: FMT6, bg });
  });

  const last = df.length + 3;
  headerStyle(ws, last, 1, 'TOTAL', { bg: COR_CINZA, fontColor: '000000', bold: true });
  ws.mergeCells(last, 1, last, 7);
  const somas: Array<[number, keyof (typeof df)[number]]> = [
    [8, 'NT_S1'], [9, 'S1'], [10, 'NT_S2'], [11, 'S2'], [12, 'Finas'], [13, 'Vcc'],
  ];
  for (const [c, campo] of somas) {
    const total = df.reduce((s, r) => s + (r[campo] as number), 0);
    dataCell(ws, last, c, Math.round((total + Number.EPSILON) * 1e6) / 1e6, { fmt: FMT6, bg: COR_CINZA, bold: true });
  }

  autofit(ws);
  ws.getColumn(1).width = 10;
  ws.getColumn(2).width = 10;
}

// ──────────────────────────────────────────────
// Aba Hipsometria
// ──────────────────────────────────────────────

function abaHipsometria(wb: ExcelJS.Workbook, resultado: ResultadoProcessamento): void {
  const ws = wb.addWorksheet('Hipsometria');
  const hipsoDf = resultado.hipsoDf;
  const candidatos = resultado.hipsoCandidatos;
  const mod = resultado.hipsoModelo;

  const colsCampo = ['Parcela', 'Árvore', 'CAP (cm)', 'h (m)', 'd (cm)'];
  const colsTrans = ['d²', '1/h', '1/d', 'ln(h)', 'ln(d)', 'ln(d²)', 'h-1,3', '1/(h-1,3)', 'd/√h'];
  const colsMod = ['Modelo', 'b0', 'b1', 'R²'];
  const allHeaders = [...colsCampo, ...colsTrans, '', ...colsMod];

  allHeaders.forEach((h, i) => {
    headerStyle(ws, 1, i + 1, h, { bg: h ? COR_HEADER : COR_BRANCO });
  });

  ws.getRow(1).height = 28;
  ws.views = [{ state: 'frozen', ySplit: 1 }];

  // Os 4 modelos candidatos, cada um com seus próprios coeficientes —
  // (o app sempre calcula os 4; aqui mostramos os 4 corretamente, cada
  // linha com o nome e os valores do respectivo modelo).
  const modelosInfo: Array<[string, number | string, number | string, number | string]> =
    candidatos.length > 0
      ? candidatos.map((m) => [m.name, m.b0, m.b1, m.r2])
      : [
          ['h = b0 + b1·ln(d)', '', '', ''],
          ['h = b0 + b1·d²', '', '', ''],
          ['h = b0 + b1·(1/d)', '', '', ''],
          ['ln(h) = b0 + b1·ln(d)', '', '', ''],
        ];

  hipsoDf.forEach((row, i) => {
    const r = i + 2;
    const bg = i % 2 === 0 ? COR_LINHA_ALT : COR_BRANCO;
    const vals: Array<[unknown, string | undefined, 'center' | 'right']> = [
      [row.parcela, undefined, 'center'],
      [row.arvore, undefined, 'center'],
      [row.cap_cm, '0.0000', 'right'],
      [row.h_m, '0.0000', 'right'],
      [row.DAP, '0.0000', 'right'],
    ];
    vals.forEach(([v, fmt, halign], c) => dataCell(ws, r, c + 1, v, { fmt, bg, halign }));

    const trans = [row.d2, row.invH, row.invD, row.lnH, row.lnD, row.lnD2, row.hMinus13, row.invHMinus13, row.dSqrtH];
    trans.forEach((v, idx) => dataCell(ws, r, 6 + idx, v, { fmt: '0.000000', bg }));

    if (i < modelosInfo.length) {
      const [mname, mb0, mb1, mr2] = modelosInfo[i];
      dataCell(ws, r, 16, mname, { halign: 'left', bg });
      dataCell(ws, r, 17, mb0, { fmt: '0.0000', bg });
      dataCell(ws, r, 18, mb1, { fmt: '0.0000', bg });
      dataCell(ws, r, 19, mr2, { fmt: '0.0000', bg });
    }
  });

  // Destaca o modelo selecionado
  if (mod) {
    modelosInfo.forEach(([mname], i) => {
      if (mname === mod.name) {
        const r = i + 2;
        for (let c = 16; c <= 19; c++) {
          ws.getCell(r, c).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: argb(COR_SUBHEAD) } };
        }
      }
    });
  }

  autofit(ws);
}

// ──────────────────────────────────────────────
// Aba Cubagens
// ──────────────────────────────────────────────

function abaCubagens(wb: ExcelJS.Workbook, resultado: ResultadoProcessamento): void {
  const ws = wb.addWorksheet('Cubagens');
  const cubagensSrc = resultado.cubagensSrc;

  const headers = ['Árvore', 'h (m)', 'ci (cm)', 'di (cm)', 'y = di/dDAP', 'x = hi/h'];
  const bgY = 'EF9A9A';
  const bgX = '90CAF9';
  const specialBgs = [COR_HEADER, COR_HEADER, COR_HEADER, COR_HEADER, bgY, bgX];
  headers.forEach((h, i) => headerStyle(ws, 1, i + 1, h, { bg: specialBgs[i] }));
  ws.getRow(1).height = 24;

  if (cubagensSrc && cubagensSrc.length > 0) {
    // Mapa arvore → (DAP, h_est), primeira ocorrência (igual ao drop_duplicates do pandas)
    const lookup = new Map<string, { DAP: number; h_est: number | null }>();
    for (const a of resultado.arvores) {
      const chave = String(a.arvore);
      if (!lookup.has(chave)) lookup.set(chave, { DAP: a.DAP, h_est: a.h_est });
    }

    cubagensSrc.forEach((row, i) => {
      const r = i + 2;
      const bg = i % 2 === 0 ? COR_LINHA_ALT : COR_BRANCO;
      const ciF = row.ci_cm;
      const di = ciF ? ciF / Math.PI : null;
      const info = lookup.get(String(row.arvore));
      const dapArv = info?.DAP ?? null;
      const htot = info?.h_est ?? null;
      const y = di !== null && dapArv !== null && dapArv !== 0 ? di / dapArv : null;
      const x = row.h_m !== null && htot ? row.h_m / htot : null;

      dataCell(ws, r, 1, row.arvore, { halign: 'center', bg });
      dataCell(ws, r, 2, row.h_m, { fmt: '0.000', bg });
      dataCell(ws, r, 3, row.ci_cm, { fmt: '0.000', bg });
      dataCell(ws, r, 4, di, { fmt: '0.000000', bg });
      dataCell(ws, r, 5, y, { fmt: '0.000000', bg });
      dataCell(ws, r, 6, x, { fmt: '0.000000', bg });
    });
  } else {
    const cell = ws.getCell(2, 1);
    cell.value = '(dados de cubagem não fornecidos)';
    cell.font = { italic: true, color: { argb: argb('888888') } };
  }

  autofit(ws);
}

// ──────────────────────────────────────────────
// Aba Sortimentos
// ──────────────────────────────────────────────

function abaSortimentos(wb: ExcelJS.Workbook, resultado: ResultadoProcessamento): void {
  const ws = wb.addWorksheet('Sortimentos');
  const df = resultado.arvores;
  const b = resultado.taperCoefs;
  const { s1Dpf, s1Comp, s2Dpf, s2Comp } = resultado.params;

  ws.getCell(2, 2).value = 'Coeficientes';
  ws.getCell(2, 2).font = { bold: true, name: 'Calibri' };
  ws.getCell(3, 2).value = 'Produtos';
  ws.getCell(3, 2).font = { bold: true, name: 'Calibri' };
  const coefLabels = ['b0', 'b1', 'b2', 'b3', 'b4', 'b5'];
  coefLabels.forEach((lbl, i) => {
    ws.getCell(i + 3, 2).value = lbl;
    const c = ws.getCell(i + 3, 3);
    c.value = b[i];
    c.numFmt = '0.0000';
  });

  ws.getCell(3, 7).value = 'Sort.';
  ws.getCell(3, 8).value = 'dpf (cm)';
  ws.getCell(3, 9).value = 'Comp. (m)';
  ws.getCell(4, 7).value = 'S1';
  ws.getCell(4, 7).font = { bold: true };
  ws.getCell(4, 8).value = s1Dpf;
  ws.getCell(4, 9).value = s1Comp;
  ws.getCell(5, 7).value = 'S2';
  ws.getCell(5, 7).font = { bold: true };
  ws.getCell(5, 8).value = s2Dpf;
  ws.getCell(5, 9).value = s2Comp;

  const R = 12;
  const dataHeaders = [
    'Parcela', 'Árvore', 'DAP (cm)', 'h (m)',
    "b'0", "b'1", "b'2", "b'3", "b'4", "b'5",
    'NT-S1', 'S1 (m³)', 'NT-S2', 'S2 (m³)', 'Finas (m³)', 'Vcc (m³)',
  ];
  dataHeaders.forEach((h, i) => headerStyle(ws, R, i + 1, h));
  ws.getRow(R).height = 28;
  ws.views = [{ state: 'frozen', ySplit: R }];

  df.forEach((row, i) => {
    const r = i + R + 1;
    const bg = i % 2 === 0 ? COR_LINHA_ALT : COR_BRANCO;
    const dap = row.DAP;
    const hEst = row.h_est ?? 0;
    const bp = [0, 1, 2, 3, 4, 5].map((n) => (hEst > 0 && n > 0 ? b[n] / hEst ** n : b[n]));

    dataCell(ws, r, 1, row.parcela, { halign: 'center', bg });
    dataCell(ws, r, 2, row.arvore, { halign: 'center', bg });
    dataCell(ws, r, 3, dap, { fmt: '0.0000', bg });
    dataCell(ws, r, 4, hEst, { fmt: '0.0000', bg });
    bp.forEach((v, idx) => dataCell(ws, r, 5 + idx, v, { fmt: '0.000000', bg }));
    dataCell(ws, r, 11, row.NT_S1, { halign: 'center', bg });
    dataCell(ws, r, 12, row.S1, { fmt: FMT6, bg });
    dataCell(ws, r, 13, row.NT_S2, { halign: 'center', bg });
    dataCell(ws, r, 14, row.S2, { fmt: FMT6, bg });
    dataCell(ws, r, 15, row.Finas, { fmt: FMT6, bg });
    dataCell(ws, r, 16, row.Vcc, { fmt: FMT6, bg });
  });

  autofit(ws);
}

// ──────────────────────────────────────────────
// Aba Resumo
// ──────────────────────────────────────────────

function abaResumo(wb: ExcelJS.Workbook, resultado: ResultadoProcessamento): void {
  const ws = wb.addWorksheet('Resumo');
  const { resumo, global, hipsoModelo: hipso, taperCoefs: b, params } = resultado;

  ws.mergeCells(1, 1, 1, 9);
  const titulo = ws.getCell(1, 1);
  titulo.value = 'RESUMO DO INVENTÁRIO FLORESTAL';
  titulo.font = { bold: true, size: 14, color: { argb: argb('FFFFFF') }, name: 'Calibri' };
  titulo.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: argb(COR_HEADER) } };
  titulo.alignment = { horizontal: 'center', vertical: 'middle' };
  ws.getRow(1).height = 32;

  ws.getCell(3, 1).value = 'PARÂMETROS DE PROCESSAMENTO';
  ws.getCell(3, 1).font = { bold: true };
  const infoRows: Array<[string, string]> = [
    ['Área da parcela (m²)', String(params.areaParcela)],
    ['Altura do toco (m)', String(params.hToco)],
    ['S1 – dpf mín (cm)', String(params.s1Dpf)],
    ['S1 – comprimento (m)', String(params.s1Comp)],
    ['S2 – dpf mín (cm)', String(params.s2Dpf)],
    ['S2 – comprimento (m)', String(params.s2Comp)],
    ['Modelo hipsométrico', hipso ? hipso.name : 'N/A'],
    ['Modelo hipsométrico R²', hipso ? hipso.r2.toFixed(4) : 'N/A'],
    ['Coefs. taper [b0..b5]', b.map((v) => v.toFixed(4)).join(', ')],
  ];
  infoRows.forEach(([k, v], i) => {
    const row = i + 4;
    const kCell = ws.getCell(row, 1);
    kCell.value = k;
    kCell.font = { bold: true, name: 'Calibri', size: 10 };
    const vCell = ws.getCell(row, 2);
    vCell.value = v;
    vCell.font = { name: 'Calibri', size: 10 };
  });

  const rStart = 15;
  ws.mergeCells(rStart - 1, 1, rStart - 1, 9);
  const cell2 = ws.getCell(rStart - 1, 1);
  cell2.value = 'RESUMO POR PARCELA';
  cell2.font = { bold: true, size: 11, color: { argb: argb('FFFFFF') } };
  cell2.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: argb('1B5E20') } };
  cell2.alignment = { horizontal: 'center' };
  ws.getRow(rStart - 1).height = 22;

  COLUNAS_RESUMO.forEach((c, i) => headerStyle(ws, rStart, i + 1, c.titulo));
  ws.getRow(rStart).height = 30;

  resumo.forEach((row, i) => {
    const r = rStart + i + 1;
    const bg = i % 2 === 0 ? COR_LINHA_ALT : COR_BRANCO;
    COLUNAS_RESUMO.forEach((c, ci) => {
      const halign = c.chave === 'Parcela' ? 'center' : 'right';
      const fmt = c.decimais !== undefined ? `0.${'0'.repeat(c.decimais)}` : undefined;
      dataCell(ws, r, ci + 1, row[c.chave], { fmt, bg, halign });
    });
  });

  const rTot = rStart + resumo.length + 2;
  headerStyle(ws, rTot, 1, 'MÉDIA GLOBAL', { bg: COR_HEADER });
  const globVals = [
    global.nArvoresTotal, global.gMedia, global.dapMedio, global.hMedio,
    global.vS1Medio, global.vS2Medio, global.vFinasMedio, global.vTotalMedio,
  ];
  globVals.forEach((v, i) => dataCell(ws, rTot, i + 2, v, { bg: COR_SUBHEAD, bold: true }));

  autofit(ws);
  ws.getColumn(1).width = 22;
  ws.getColumn(9).width = 16;
}

// ──────────────────────────────────────────────
// Ponto de entrada
// ──────────────────────────────────────────────

/** Gera a planilha completa de resultados (5 abas) como um Blob .xlsx. */
export async function exportarExcel(resultado: ResultadoProcessamento): Promise<Blob> {
  const { default: ExcelJSRuntime } = await import('exceljs');
  const wb = new ExcelJSRuntime.Workbook();
  wb.creator = 'Inventário Florestal Online';
  wb.created = new Date();

  abaUnidadesAmostrais(wb, resultado);
  abaHipsometria(wb, resultado);
  abaCubagens(wb, resultado);
  abaSortimentos(wb, resultado);
  abaResumo(wb, resultado);

  const buffer = await wb.xlsx.writeBuffer();
  return new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
}
