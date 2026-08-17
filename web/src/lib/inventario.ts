// inventario.ts
// Porte fiel de InventarioFlorestalApp/processamento.py — lógica matemática
// do processamento de inventário florestal (Pinus com cubagem rigorosa).
// Roda 100% no navegador: nenhuma dependência de servidor.

// ──────────────────────────────────────────────
// Tipos
// ──────────────────────────────────────────────

export type Chave = string | number;

export interface ArvoreCampo {
  parcela: Chave;
  arvore: Chave;
  cap_cm: number;
  /** Altura total medida (m), ou null se não medida em campo. */
  h_m: number | null;
}

export interface SecaoCubagem {
  arvore: Chave;
  /** Altura da seção a partir do solo (m). */
  h_m: number;
  /** Circunferência da seção (cm). */
  ci_cm: number;
}

export interface ModeloHipsometrico {
  name: string;
  b0: number;
  b1: number;
  r2: number;
  predict: (d: number) => number;
}

export interface Sortimentos {
  NT_S1: number;
  S1: number;
  NT_S2: number;
  S2: number;
  Finas: number;
  Vcc: number;
}

export interface ArvoreProcessada extends ArvoreCampo, Sortimentos {
  DAP: number;
  g: number;
  h_est: number | null;
}

export interface LinhaHipsometria {
  parcela: Chave;
  arvore: Chave;
  cap_cm: number;
  h_m: number;
  DAP: number;
  d2: number;
  invH: number;
  invD: number;
  lnH: number;
  lnD: number;
  lnD2: number;
  hMinus13: number;
  invHMinus13: number;
  dSqrtH: number;
}

export interface LinhaResumo {
  Parcela: Chave;
  N: number;
  G_ha: number;
  DAPMedio: number;
  hMedio: number;
  V_S1_ha: number;
  V_S2_ha: number;
  V_Finas_ha: number;
  V_Total_ha: number;
}

/**
 * Colunas do resumo por parcela, na ordem de exibição — usado pela UI e
 * pelas exportações (Excel/DOCX) para não duplicar essa lista em 3 lugares.
 */
export const COLUNAS_RESUMO: Array<{ chave: keyof LinhaResumo; titulo: string; decimais?: number }> = [
  { chave: 'Parcela', titulo: 'Parcela' },
  { chave: 'N', titulo: 'N (árvores)' },
  { chave: 'G_ha', titulo: 'G (m²/ha)', decimais: 4 },
  { chave: 'DAPMedio', titulo: 'DAP médio (cm)', decimais: 2 },
  { chave: 'hMedio', titulo: 'h médio (m)', decimais: 2 },
  { chave: 'V_S1_ha', titulo: 'V S1 (m³/ha)', decimais: 4 },
  { chave: 'V_S2_ha', titulo: 'V S2 (m³/ha)', decimais: 4 },
  { chave: 'V_Finas_ha', titulo: 'V Finas (m³/ha)', decimais: 4 },
  { chave: 'V_Total_ha', titulo: 'V Total (m³/ha)', decimais: 4 },
];

export interface GlobalStats {
  nParcelas: number;
  nArvoresTotal: number;
  gMedia: number;
  dapMedio: number;
  hMedio: number;
  vS1Medio: number;
  vS2Medio: number;
  vFinasMedio: number;
  vTotalMedio: number;
}

export interface ParametrosProcessamento {
  areaParcela: number;
  hToco: number;
  s1Dpf: number;
  s1Comp: number;
  s2Dpf: number;
  s2Comp: number;
  /** 'auto' ou o nome exato de um dos 4 modelos hipsométricos. */
  modeloHipso: string;
  usarCoefsPadrao: boolean;
  coefsManual: number[];
}

export interface ResultadoProcessamento {
  arvores: ArvoreProcessada[];
  hipsoDf: LinhaHipsometria[];
  hipsoModelo: ModeloHipsometrico | null;
  /** Os 4 modelos candidatos (na ordem ln(d), d², 1/d, ln(h)~ln(d)), para a aba de exportação. */
  hipsoCandidatos: ModeloHipsometrico[];
  taperCoefs: number[];
  resumo: LinhaResumo[];
  global: GlobalStats;
  params: ParametrosProcessamento;
  log: string[];
  cubagensSrc: SecaoCubagem[] | null;
}

// ──────────────────────────────────────────────
// Coeficientes padrão do polinômio de afilamento
// ──────────────────────────────────────────────

export const COEFS_PADRAO: number[] = [
  1.1643, -2.7601, 12.222, -29.017, 30.778, -12.382,
];

// ──────────────────────────────────────────────
// 1. Métricas básicas
// ──────────────────────────────────────────────

/** Converte CAP (circunferência à altura do peito, cm) em DAP (cm). */
export function dapDeCap(capCm: number): number {
  return capCm / Math.PI;
}

/** Calcula área seccional g (m²) a partir do DAP (cm). */
export function gDeDap(dapCm: number): number {
  return (Math.PI * dapCm ** 2) / 40000;
}

// ──────────────────────────────────────────────
// 2. Ajuste hipsométrico
// ──────────────────────────────────────────────

function media(arr: number[]): number {
  return arr.length === 0 ? 0 : arr.reduce((a, b) => a + b, 0) / arr.length;
}

/** Regressão linear simples y = intercept + slope·x. Retorna também R². */
function ajustarLinear(x: number[], y: number[]): { slope: number; intercept: number; r2: number } {
  const mx = media(x);
  const my = media(y);
  let sxy = 0;
  let sxx = 0;
  let syy = 0;
  for (let i = 0; i < x.length; i++) {
    const dx = x[i] - mx;
    const dy = y[i] - my;
    sxy += dx * dy;
    sxx += dx * dx;
    syy += dy * dy;
  }
  const slope = sxx === 0 ? NaN : sxy / sxx;
  const intercept = my - slope * mx;
  const r = sxx === 0 || syy === 0 ? NaN : sxy / Math.sqrt(sxx * syy);
  return { slope, intercept, r2: r * r };
}

/**
 * Ajusta os 4 modelos hipsométricos clássicos e retorna todos os
 * candidatos (array vazio se não houver pares válidos suficientes).
 * Usado tanto para escolher o melhor (maior R²) quanto para listar os 4
 * na aba de exportação "Hipsometria".
 */
export function ajustarTodosModelosHipsometricos(dArr: number[], hArr: number[]): ModeloHipsometrico[] {
  const pares: Array<[number, number]> = [];
  for (let i = 0; i < dArr.length; i++) {
    const d = dArr[i];
    const h = hArr[i];
    if (Number.isFinite(d) && Number.isFinite(h) && d > 0 && h > 0) pares.push([d, h]);
  }
  if (pares.length < 3) return [];

  const d = pares.map((p) => p[0]);
  const h = pares.map((p) => p[1]);
  const candidatos: ModeloHipsometrico[] = [];

  // Modelo 1 – h = b0 + b1·ln(d)
  {
    const { slope: b1, intercept: b0, r2 } = ajustarLinear(d.map(Math.log), h);
    candidatos.push({
      name: 'h = b0 + b1·ln(d)',
      b0,
      b1,
      r2,
      predict: (dv) => b0 + b1 * Math.log(Math.max(dv, 1e-9)),
    });
  }

  // Modelo 2 – h = b0 + b1·d²
  {
    const { slope: b1, intercept: b0, r2 } = ajustarLinear(d.map((v) => v ** 2), h);
    candidatos.push({
      name: 'h = b0 + b1·d²',
      b0,
      b1,
      r2,
      predict: (dv) => b0 + b1 * dv ** 2,
    });
  }

  // Modelo 3 – h = b0 + b1·(1/d)
  {
    const { slope: b1, intercept: b0, r2 } = ajustarLinear(d.map((v) => 1 / v), h);
    candidatos.push({
      name: 'h = b0 + b1·(1/d)',
      b0,
      b1,
      r2,
      predict: (dv) => b0 + b1 / Math.max(dv, 1e-9),
    });
  }

  // Modelo 4 – ln(h) = b0 + b1·ln(d)
  {
    const { slope: b1, intercept: b0, r2 } = ajustarLinear(d.map(Math.log), h.map(Math.log));
    candidatos.push({
      name: 'ln(h) = b0 + b1·ln(d)',
      b0,
      b1,
      r2,
      predict: (dv) => Math.exp(b0 + b1 * Math.log(Math.max(dv, 1e-9))),
    });
  }

  return candidatos;
}

/**
 * Escolhe o melhor modelo hipsométrico (maior R²) entre os 4 candidatos,
 * ou o modelo indicado explicitamente pelo nome.
 */
export function ajustarHipsometria(
  dArr: number[],
  hArr: number[],
  modeloEscolhido: string = 'auto',
): ModeloHipsometrico | null {
  const candidatos = ajustarTodosModelosHipsometricos(dArr, hArr);
  if (candidatos.length === 0) return null;

  const melhor = () => candidatos.reduce((a, b) => (b.r2 > a.r2 ? b : a));

  if (modeloEscolhido === 'auto') return melhor();
  return candidatos.find((m) => m.name === modeloEscolhido) ?? melhor();
}

// ──────────────────────────────────────────────
// 3. Polinômio de afilamento (taper) – ajuste por mínimos quadrados
// ──────────────────────────────────────────────

/** Resolve A·x = b por eliminação gaussiana com pivotamento parcial. */
function resolverSistemaLinear(aIn: number[][], bIn: number[]): number[] {
  const n = bIn.length;
  const a = aIn.map((row) => row.slice());
  const b = bIn.slice();

  for (let col = 0; col < n; col++) {
    let pivotRow = col;
    let maxVal = Math.abs(a[col][col]);
    for (let r = col + 1; r < n; r++) {
      if (Math.abs(a[r][col]) > maxVal) {
        maxVal = Math.abs(a[r][col]);
        pivotRow = r;
      }
    }
    if (pivotRow !== col) {
      [a[col], a[pivotRow]] = [a[pivotRow], a[col]];
      [b[col], b[pivotRow]] = [b[pivotRow], b[col]];
    }
    const pivot = a[col][col];
    if (Math.abs(pivot) < 1e-12) continue; // sistema (quase) singular nessa coluna
    for (let r = col + 1; r < n; r++) {
      const fator = a[r][col] / pivot;
      for (let c = col; c < n; c++) a[r][c] -= fator * a[col][c];
      b[r] -= fator * b[col];
    }
  }

  const x = new Array(n).fill(0);
  for (let r = n - 1; r >= 0; r--) {
    let soma = b[r];
    for (let c = r + 1; c < n; c++) soma -= a[r][c] * x[c];
    x[r] = Math.abs(a[r][r]) < 1e-12 ? 0 : soma / a[r][r];
  }
  return x;
}

/**
 * Ajuste polinomial por mínimos quadrados (equivalente a np.polyfit),
 * via equações normais (Aᵀ·A·c = Aᵀ·y) resolvidas por eliminação gaussiana.
 * Retorna coeficientes do maior para o menor grau, ex.: [b5,b4,b3,b2,b1,b0].
 */
export function polyfitMinimosQuadrados(x: number[], y: number[], grau: number): number[] {
  const nCoef = grau + 1;
  const linhas = x.map((xi) => {
    const linha: number[] = [];
    for (let p = grau; p >= 0; p--) linha.push(xi ** p);
    return linha;
  });

  const AtA: number[][] = Array.from({ length: nCoef }, () => new Array(nCoef).fill(0));
  const Aty: number[] = new Array(nCoef).fill(0);
  for (let i = 0; i < linhas.length; i++) {
    for (let r = 0; r < nCoef; r++) {
      Aty[r] += linhas[i][r] * y[i];
      for (let c = 0; c < nCoef; c++) AtA[r][c] += linhas[i][r] * linhas[i][c];
    }
  }
  return resolverSistemaLinear(AtA, Aty);
}

/**
 * Ajusta o polinômio de afilamento de 5° grau a partir dos dados de
 * cubagem. Retorna coeficientes [b0..b5]. Cai para COEFS_PADRAO se houver
 * menos de 10 pontos válidos (mesmo critério do app desktop).
 */
export function ajustarTaper(
  cubagens: SecaoCubagem[],
  campoComH: Array<{ arvore: Chave; cap_cm: number; h_m: number }>,
): number[] {
  const arvoreInfo = new Map<string, { dap: number; htotal: number }>();
  for (const row of campoComH) {
    if (row.h_m > 0 && row.cap_cm > 0) {
      arvoreInfo.set(String(row.arvore), { dap: dapDeCap(row.cap_cm), htotal: row.h_m });
    }
  }

  const xs: number[] = [];
  const ys: number[] = [];
  for (const sec of cubagens) {
    const info = arvoreInfo.get(String(sec.arvore));
    if (!info) continue;
    const { dap, htotal } = info;
    const hSec = sec.h_m;
    const ci = sec.ci_cm;
    if (dap <= 0 || htotal <= 0 || !(ci > 0)) continue;
    const di = ci / Math.PI;
    xs.push(hSec / htotal);
    ys.push(di / dap);
  }

  if (xs.length < 10) return COEFS_PADRAO.slice();

  const poly = polyfitMinimosQuadrados(xs, ys, 5); // [b5,b4,b3,b2,b1,b0]
  const [b5, b4, b3, b2, b1, b0] = poly;
  return [b0, b1, b2, b3, b4, b5];
}

// ──────────────────────────────────────────────
// 4. Diâmetro no fuste e volume
// ──────────────────────────────────────────────

/** Diâmetro (cm) na altura h usando o polinômio de afilamento. */
export function diametroEmH(h: number, dap: number, htotal: number, b: number[]): number {
  if (htotal <= 0 || h < 0) return 0;
  const x = Math.min(h / htotal, 1);
  const y = b[0] + b[1] * x + b[2] * x ** 2 + b[3] * x ** 3 + b[4] * x ** 4 + b[5] * x ** 5;
  return dap * y;
}

/**
 * Antiderivada analítica de d(h)² para volume exato.
 * d(h) = DAP · Σ b'n·h^n, b'n = bn/htotal^n
 * V = π/40000 · DAP² · Σᵢ Σⱼ b'i·b'j/(i+j+1) · h^(i+j+1)
 */
function antiderivadaVol(h: number, dap: number, htotal: number, b: number[]): number {
  const bp = [0, 1, 2, 3, 4, 5].map((n) => (n > 0 ? b[n] / htotal ** n : b[0]));
  let resultado = 0;
  for (let i = 0; i < 6; i++) {
    for (let j = 0; j < 6; j++) {
      const exp = i + j + 1;
      resultado += (bp[i] * bp[j] / exp) * h ** exp;
    }
  }
  return ((Math.PI / 40000) * dap ** 2) * resultado;
}

/** Volume (m³) do fuste entre h1 e h2, por integração analítica exata. */
export function volumeSecao(h1: number, h2: number, dap: number, htotal: number, b: number[]): number {
  if (h2 <= h1 || htotal <= 0) return 0;
  const h2c = Math.min(h2, htotal);
  return Math.max(0, antiderivadaVol(h2c, dap, htotal, b) - antiderivadaVol(h1, dap, htotal, b));
}

// ──────────────────────────────────────────────
// 5. Cálculo de sortimentos por árvore
// ──────────────────────────────────────────────

function round6(v: number): number {
  return Math.round((v + Number.EPSILON) * 1e6) / 1e6;
}

/**
 * Calcula volumes por sortimento para uma árvore.
 * S1 (tora): seções consecutivas de s1Comp m, dpf_top >= s1Dpf cm
 * S2 (torete): seções consecutivas de s2Comp m após S1, dpf_top >= s2Dpf cm
 * Finas: volume restante
 */
export function calcularSortimentos(
  dap: number,
  htotal: number,
  b: number[],
  s1Dpf: number,
  s1Comp: number,
  s2Dpf: number,
  s2Comp: number,
  hToco: number = 0.1,
): Sortimentos {
  if (htotal <= 0 || dap <= 0) {
    return { NT_S1: 0, S1: 0, NT_S2: 0, S2: 0, Finas: 0, Vcc: 0 };
  }

  const vcc = volumeSecao(hToco, htotal, dap, htotal, b);

  // S1 – Toras (a partir do toco)
  let ntS1 = 0;
  let h = hToco;
  for (;;) {
    const hTop = h + s1Comp;
    if (hTop > htotal + 0.01) break;
    const dTop = diametroEmH(hTop, dap, htotal, b);
    if (dTop >= s1Dpf) {
      ntS1 += 1;
      h = hTop;
    } else {
      break;
    }
  }
  const hS1End = hToco + ntS1 * s1Comp;
  const vS1 = ntS1 > 0 ? volumeSecao(hToco, hS1End, dap, htotal, b) : 0;

  // S2 – Toretes (a partir do fim de S1)
  let ntS2 = 0;
  h = hS1End;
  for (;;) {
    const hTop = h + s2Comp;
    if (hTop > htotal + 0.01) break;
    const dTop = diametroEmH(hTop, dap, htotal, b);
    if (dTop >= s2Dpf) {
      ntS2 += 1;
      h = hTop;
    } else {
      break;
    }
  }
  const hS2End = hS1End + ntS2 * s2Comp;
  const vS2 = ntS2 > 0 ? volumeSecao(hS1End, hS2End, dap, htotal, b) : 0;

  const vFinas = Math.max(0, vcc - vS1 - vS2);

  return {
    NT_S1: ntS1,
    S1: round6(vS1),
    NT_S2: ntS2,
    S2: round6(vS2),
    Finas: round6(vFinas),
    Vcc: round6(vcc),
  };
}

// ──────────────────────────────────────────────
// 6. Pipeline completo
// ──────────────────────────────────────────────

function roundTo(v: number, decimais: number): number {
  const fator = 10 ** decimais;
  return Math.round((v + Number.EPSILON) * fator) / fator;
}

function compararChaves(a: Chave, b: Chave): number {
  const na = typeof a === 'number' ? a : Number(a);
  const nb = typeof b === 'number' ? b : Number(b);
  if (!Number.isNaN(na) && !Number.isNaN(nb)) return na - nb;
  return String(a).localeCompare(String(b));
}

function agruparPorParcela<T extends { parcela: Chave }>(itens: T[]): Array<[Chave, T[]]> {
  const mapa = new Map<string, { chave: Chave; itens: T[] }>();
  for (const item of itens) {
    const chaveStr = String(item.parcela);
    if (!mapa.has(chaveStr)) mapa.set(chaveStr, { chave: item.parcela, itens: [] });
    mapa.get(chaveStr)!.itens.push(item);
  }
  return Array.from(mapa.values())
    .sort((x, y) => compararChaves(x.chave, y.chave))
    .map((v): [Chave, T[]] => [v.chave, v.itens]);
}

/**
 * Pipeline completo: campo → DAP/g → hipsometria → taper → sortimentos → resumo.
 * Equivalente direto de `processar_inventario` em processamento.py.
 */
export function processarInventario(
  campo: ArvoreCampo[],
  cubagens: SecaoCubagem[] | null,
  params: ParametrosProcessamento,
): ResultadoProcessamento {
  const log: string[] = [];

  const {
    s1Dpf, s1Comp, s2Dpf, s2Comp, areaParcela, hToco,
    modeloHipso, usarCoefsPadrao, coefsManual,
  } = params;

  // ── 1. DAP e g ─────────────────────────────
  const base = campo.map((row) => {
    const DAP = dapDeCap(row.cap_cm);
    return { ...row, DAP, g: gDeDap(DAP) };
  });
  log.push('✔  DAP e g calculados.');

  // ── 2. Hipsometria ─────────────────────────
  const comHMedido = base.filter((r) => r.h_m !== null && Number.isFinite(r.h_m) && (r.h_m as number) > 0);

  let hipsoModelo: ModeloHipsometrico | null = null;
  let hipsoCandidatos: ModeloHipsometrico[] = [];
  if (comHMedido.length >= 3) {
    hipsoCandidatos = ajustarTodosModelosHipsometricos(
      comHMedido.map((r) => r.DAP),
      comHMedido.map((r) => r.h_m as number),
    );
    const melhor = () => hipsoCandidatos.reduce((a, b) => (b.r2 > a.r2 ? b : a));
    hipsoModelo =
      hipsoCandidatos.length === 0
        ? null
        : modeloHipso === 'auto'
          ? melhor()
          : (hipsoCandidatos.find((m) => m.name === modeloHipso) ?? melhor());
    if (hipsoModelo) {
      log.push(
        `✔  Modelo hipsométrico: ${hipsoModelo.name}  ` +
          `(b0=${hipsoModelo.b0.toFixed(4)}, b1=${hipsoModelo.b1.toFixed(4)}, ` +
          `R²=${hipsoModelo.r2.toFixed(4)})`,
      );
    }
  } else {
    log.push('⚠  Menos de 3 árvores com h medido – estimativa de altura não realizada.');
  }

  // Tabela hipsometria (árvores com h medido) — para a aba de exportação
  const hipsoDf: LinhaHipsometria[] = comHMedido.map((r) => {
    const h = r.h_m as number;
    const d = r.DAP;
    return {
      parcela: r.parcela,
      arvore: r.arvore,
      cap_cm: r.cap_cm,
      h_m: h,
      DAP: d,
      d2: d ** 2,
      invH: h > 0 ? 1 / h : NaN,
      invD: d > 0 ? 1 / d : NaN,
      lnH: h > 0 ? Math.log(h) : NaN,
      lnD: d > 0 ? Math.log(d) : NaN,
      lnD2: d > 0 ? 2 * Math.log(d) : NaN,
      hMinus13: h - 1.3,
      invHMinus13: h > 1.3 ? 1 / (h - 1.3) : NaN,
      dSqrtH: h > 0 ? d / Math.sqrt(h) : NaN,
    };
  });

  // ── 3. h estimado ──────────────────────────
  const comHEst = base.map((row) => {
    if (row.h_m !== null && Number.isFinite(row.h_m) && (row.h_m as number) > 0) {
      return { ...row, h_est: row.h_m as number };
    }
    if (hipsoModelo) {
      const hEstBruto = hipsoModelo.predict(row.DAP);
      if (Number.isFinite(hEstBruto)) return { ...row, h_est: Math.max(1.0, hEstBruto) };
    }
    return { ...row, h_est: null as number | null };
  });
  const nEstimados = comHEst.filter(
    (r) => r.h_est !== null && !(r.h_m !== null && Number.isFinite(r.h_m) && (r.h_m as number) > 0),
  ).length;
  log.push(`✔  Alturas estimadas para ${nEstimados} árvore(s) sem medição.`);

  // ── 4. Coeficientes de taper ───────────────
  let b: number[];
  if (!usarCoefsPadrao && cubagens && cubagens.length >= 10) {
    b = ajustarTaper(
      cubagens,
      comHMedido.map((r) => ({ arvore: r.arvore, cap_cm: r.cap_cm, h_m: r.h_m as number })),
    );
    log.push('✔  Polinômio de afilamento ajustado das cubagens.');
  } else {
    b = coefsManual.slice();
    log.push('✔  Usando coeficientes de taper configurados.');
  }
  log.push(`    b = [${b.map((c) => c.toFixed(4)).join(', ')}]`);

  // ── 5. Sortimentos por árvore ──────────────
  const arvores: ArvoreProcessada[] = comHEst.map((row) => {
    const hVal = row.h_est;
    const dap = row.DAP;
    if (hVal === null || !Number.isFinite(hVal) || hVal <= 0) {
      return { ...row, NT_S1: 0, S1: 0, NT_S2: 0, S2: 0, Finas: 0, Vcc: 0 };
    }
    const sort = calcularSortimentos(dap, hVal, b, s1Dpf, s1Comp, s2Dpf, s2Comp, hToco);
    return { ...row, ...sort };
  });
  log.push(`✔  Sortimentos calculados para ${arvores.length} árvores.`);

  // ── 6. Resumo por parcela ──────────────────
  const fator = 10000 / areaParcela;
  const grupos = agruparPorParcela(arvores);

  const resumo: LinhaResumo[] = grupos.map(([parcela, grp]) => {
    const n = grp.length;
    const gHa = grp.reduce((s, r) => s + r.g, 0) * fator;
    const dapMed = media(grp.map((r) => r.DAP));
    const hVals = grp.map((r) => r.h_est).filter((v): v is number => v !== null && Number.isFinite(v));
    const hMed = hVals.length > 0 ? media(hVals) : 0;
    const vS1 = grp.reduce((s, r) => s + r.S1, 0) * fator;
    const vS2 = grp.reduce((s, r) => s + r.S2, 0) * fator;
    const vFinas = grp.reduce((s, r) => s + r.Finas, 0) * fator;
    const vTot = grp.reduce((s, r) => s + r.Vcc, 0) * fator;
    return {
      Parcela: parcela,
      N: n,
      G_ha: roundTo(gHa, 4),
      DAPMedio: roundTo(dapMed, 2),
      hMedio: roundTo(hMed, 2),
      V_S1_ha: roundTo(vS1, 4),
      V_S2_ha: roundTo(vS2, 4),
      V_Finas_ha: roundTo(vFinas, 4),
      V_Total_ha: roundTo(vTot, 4),
    };
  });

  const nParc = resumo.length;
  const hEstValidos = arvores.map((r) => r.h_est).filter((v): v is number => v !== null && Number.isFinite(v));
  const global: GlobalStats = {
    nParcelas: nParc,
    nArvoresTotal: arvores.length,
    gMedia: roundTo(media(resumo.map((r) => r.G_ha)), 4),
    dapMedio: roundTo(media(arvores.map((r) => r.DAP)), 2),
    hMedio: roundTo(media(hEstValidos), 2),
    vS1Medio: roundTo(media(resumo.map((r) => r.V_S1_ha)), 4),
    vS2Medio: roundTo(media(resumo.map((r) => r.V_S2_ha)), 4),
    vFinasMedio: roundTo(media(resumo.map((r) => r.V_Finas_ha)), 4),
    vTotalMedio: roundTo(media(resumo.map((r) => r.V_Total_ha)), 4),
  };

  log.push(`✔  Resumo por parcela gerado (${nParc} parcelas).`);
  log.push('─'.repeat(50));
  log.push('Processamento concluído com sucesso.');

  return {
    arvores,
    hipsoDf,
    hipsoModelo,
    hipsoCandidatos,
    taperCoefs: b,
    resumo,
    global,
    params,
    log,
    cubagensSrc: cubagens,
  };
}
