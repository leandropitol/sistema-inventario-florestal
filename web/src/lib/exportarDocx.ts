// exportarDocx.ts
// Porte de InventarioFlorestalApp/exportar.py (exportar_docx) para o
// pacote `docx`, gerando o relatório técnico inteiramente no navegador.
//
// O pacote `docx` só é baixado dentro de exportarDocx(), quando o usuário
// realmente pede a exportação — por isso só importamos *tipos* no topo do
// arquivo (apagados na compilação) e pegamos as classes de verdade via
// import dinâmico.

import type * as DocxNS from 'docx';
import { COLUNAS_RESUMO } from './inventario';
import type { ResultadoProcessamento } from './inventario';

const VERDE = '2E7D32';
const COR_LINHA_ALT = 'F1F8E9';
const COR_BRANCO = 'FFFFFF';

function cmParaTwip(cm: number): number {
  return Math.round(cm * 566.9291338582677);
}

/** Gera o relatório técnico completo (.docx) como Blob. */
export async function exportarDocx(resultado: ResultadoProcessamento): Promise<Blob> {
  const docx = await import('docx');
  const {
    AlignmentType, Document, Footer, Header, HeadingLevel, PageNumber, Packer,
    Paragraph, ShadingType, Table, TableCell, TableRow, TextRun, WidthType,
  } = docx;
  type Alinhamento = (typeof DocxNS.AlignmentType)[keyof typeof DocxNS.AlignmentType];

  function celula(texto: string, opts: { bold?: boolean; bg?: string; fg?: string } = {}) {
    return new TableCell({
      shading: opts.bg ? { fill: opts.bg, type: ShadingType.CLEAR, color: 'auto' } : undefined,
      children: [
        new Paragraph({
          alignment: AlignmentType.CENTER,
          children: [
            new TextRun({ text: texto, bold: opts.bold ?? false, color: opts.fg ?? '000000', size: 18 }),
          ],
        }),
      ],
    });
  }

  function linhaCabecalho(valores: string[]) {
    return new TableRow({ children: valores.map((v) => celula(v, { bold: true, bg: VERDE, fg: 'FFFFFF' })) });
  }

  function linhaDados(valores: string[], bg?: string) {
    return new TableRow({ children: valores.map((v) => celula(v, { bg })) });
  }

  function tabelaLargaTotal(rows: DocxNS.TableRow[]) {
    return new Table({ width: { size: 100, type: WidthType.PERCENTAGE }, rows });
  }

  function paragrafoSimples(texto: string, opts: { italic?: boolean; align?: Alinhamento } = {}) {
    return new Paragraph({
      alignment: opts.align,
      children: [new TextRun({ text: texto, italics: opts.italic, size: 20 })],
    });
  }

  const { global: glob, resumo, hipsoModelo: hipso, taperCoefs: b, params } = resultado;

  // ── Título ─────────────────────────────────
  const cabecalhoDocumento = [
    new Paragraph({
      heading: HeadingLevel.TITLE,
      alignment: AlignmentType.CENTER,
      children: [new TextRun({ text: 'RELATÓRIO DE INVENTÁRIO FLORESTAL', bold: true, color: VERDE, size: 36 })],
    }),
    new Paragraph({ text: '' }),
    new Paragraph({
      alignment: AlignmentType.RIGHT,
      children: [
        new TextRun({ text: `Data: ${new Date().toLocaleDateString('pt-BR')}`, italics: true, size: 20 }),
      ],
    }),
    new Paragraph({ text: '' }),
  ];

  // ── 1. Informações Gerais ──────────────────
  const tituloInfo = new Paragraph({ heading: HeadingLevel.HEADING_1, text: '1. Informações Gerais' });

  const infoRows: Array<[string, string]> = [
    ['Número de parcelas', String(glob.nParcelas)],
    ['Número total de árvores', String(glob.nArvoresTotal)],
    ['Área de cada parcela (m²)', String(params.areaParcela)],
    ['Altura do toco (m)', String(params.hToco)],
    ['DAP médio geral (cm)', glob.dapMedio.toFixed(2)],
    ['Altura média geral (m)', glob.hMedio.toFixed(2)],
    ['Área basal média (m²/ha)', glob.gMedia.toFixed(4)],
  ];
  const tabelaInfo = tabelaLargaTotal([
    linhaCabecalho(['Parâmetro', 'Valor']),
    ...infoRows.map(([k, v], i) => linhaDados([k, v], i % 2 === 0 ? COR_LINHA_ALT : COR_BRANCO)),
  ]);

  // ── 2. Sortimentos configurados ────────────
  const tituloSortimentos = new Paragraph({ heading: HeadingLevel.HEADING_1, text: '2. Definição dos Sortimentos' });
  const tabelaSortimentos = tabelaLargaTotal([
    linhaCabecalho(['Sortimento', 'Diâm. ponta fina mín. (cm)', 'Comprimento da seção (m)', 'Descrição']),
    linhaDados(['S1 – Tora', String(params.s1Dpf), String(params.s1Comp), 'Madeira serrada / laminação']),
    linhaDados(['S2 – Torete', String(params.s2Dpf), String(params.s2Comp), 'Celulose / energia']),
    linhaDados(['Finas', '< S2 dpf', '—', 'Resíduos / energia']),
  ]);

  // ── 3. Modelo hipsométrico ─────────────────
  const tituloHipso = new Paragraph({ heading: HeadingLevel.HEADING_1, text: '3. Modelo Hipsométrico' });
  const paragrafoHipso = hipso
    ? new Paragraph({
        children: [
          new TextRun({ text: `Modelo selecionado: ${hipso.name}`, size: 20 }),
          new TextRun({ text: `  b0 = ${hipso.b0.toFixed(4)}`, size: 20, break: 1 }),
          new TextRun({ text: `  b1 = ${hipso.b1.toFixed(4)}`, size: 20, break: 1 }),
          new TextRun({ text: `  R² = ${hipso.r2.toFixed(4)}`, size: 20, break: 1 }),
        ],
      })
    : paragrafoSimples('Dados insuficientes para ajuste hipsométrico.');

  // ── 4. Polinômio de afilamento ─────────────
  const tituloTaper = new Paragraph({ heading: HeadingLevel.HEADING_1, text: '4. Polinômio de Afilamento (5° Grau)' });
  const explicacaoTaper = new Paragraph({
    children: [
      new TextRun({ text: 'Equação: y = b0 + b1·x + b2·x² + b3·x³ + b4·x⁴ + b5·x⁵', size: 20 }),
      new TextRun({
        text: '  onde: y = di/dDAP (diâmetro relativo)  |  x = hi/htotal (altura relativa)',
        size: 20,
        break: 1,
      }),
    ],
  });
  const fonteTaper = params.usarCoefsPadrao ? 'Coeficientes configurados' : 'Ajustado das cubagens';
  const tabelaTaper = tabelaLargaTotal([
    linhaCabecalho(['b0', 'b1', 'b2', 'b3', 'b4', 'b5', 'Fonte']),
    linhaDados([...b.map((v) => v.toFixed(4)), fonteTaper]),
  ]);

  // ── 5. Resumo por parcela ──────────────────
  const tituloResumo = new Paragraph({ heading: HeadingLevel.HEADING_1, text: '5. Resumo por Parcela' });
  const tabelaResumo = tabelaLargaTotal([
    linhaCabecalho(COLUNAS_RESUMO.map((c) => c.titulo)),
    ...resumo.map((row, i) =>
      linhaDados(
        COLUNAS_RESUMO.map((c) => {
          const v = row[c.chave];
          return c.decimais !== undefined ? (v as number).toFixed(c.decimais) : String(v);
        }),
        i % 2 === 0 ? COR_LINHA_ALT : COR_BRANCO,
      ),
    ),
  ]);

  // ── 6. Volumes médios por sortimento ───────
  const tituloVolumes = new Paragraph({ heading: HeadingLevel.HEADING_1, text: '6. Volumes Médios por Sortimento (m³/ha)' });
  const tabelaVolumes = tabelaLargaTotal([
    linhaCabecalho(['', 'S1 (m³/ha)', 'S2 (m³/ha)', 'Finas (m³/ha)', 'Total (m³/ha)']),
    linhaDados([
      'Média',
      glob.vS1Medio.toFixed(4),
      glob.vS2Medio.toFixed(4),
      glob.vFinasMedio.toFixed(4),
      glob.vTotalMedio.toFixed(4),
    ]),
  ]);

  // ── 7. Notas metodológicas ─────────────────
  const tituloNotas = new Paragraph({ heading: HeadingLevel.HEADING_1, text: '7. Notas Metodológicas' });
  const fator = 10000 / params.areaParcela;
  const notas = [
    'O diâmetro à altura do peito (DAP) foi calculado como CAP/π.',
    'A área seccional g (m²) = π·DAP²/40000.',
    'A estimativa de altura foi realizada pelo modelo hipsométrico ajustado às árvores com altura medida em campo.',
    'O volume com casca (Vcc) foi calculado por integração analítica do polinômio de afilamento de 5° grau ao longo do fuste.',
    'Os sortimentos são calculados a partir do toco (h_toco) de forma consecutiva: S1 primeiro, depois S2 no trecho remanescente.',
    `Os volumes por ha foram obtidos multiplicando os volumes por parcela pelo fator ${fator.toFixed(2)} (10000/${params.areaParcela} m²).`,
  ];
  const paragrafosNotas = notas.map(
    (n) =>
      new Paragraph({
        bullet: { level: 0 },
        children: [new TextRun({ text: n, size: 20 })],
      }),
  );

  const doc = new Document({
    sections: [
      {
        properties: {
          page: {
            size: { width: cmParaTwip(21.0), height: cmParaTwip(29.7) },
            margin: {
              left: cmParaTwip(2.5),
              right: cmParaTwip(2.5),
              top: cmParaTwip(2.0),
              bottom: cmParaTwip(2.0),
            },
          },
        },
        headers: {
          default: new Header({
            children: [
              new Paragraph({
                alignment: AlignmentType.RIGHT,
                children: [new TextRun({ text: 'Relatório de Inventário Florestal', size: 18 })],
              }),
            ],
          }),
        },
        footers: {
          default: new Footer({
            children: [
              new Paragraph({
                alignment: AlignmentType.CENTER,
                children: [
                  new TextRun({ text: 'Página ', size: 18 }),
                  new TextRun({ children: [PageNumber.CURRENT], size: 18 }),
                ],
              }),
            ],
          }),
        },
        children: [
          ...cabecalhoDocumento,
          tituloInfo,
          tabelaInfo,
          new Paragraph({ text: '' }),
          tituloSortimentos,
          tabelaSortimentos,
          new Paragraph({ text: '' }),
          tituloHipso,
          paragrafoHipso,
          new Paragraph({ text: '' }),
          tituloTaper,
          explicacaoTaper,
          tabelaTaper,
          new Paragraph({ text: '' }),
          tituloResumo,
          tabelaResumo,
          new Paragraph({ text: '' }),
          tituloVolumes,
          tabelaVolumes,
          new Paragraph({ text: '' }),
          tituloNotas,
          ...paragrafosNotas,
        ],
      },
    ],
  });

  return Packer.toBlob(doc);
}
