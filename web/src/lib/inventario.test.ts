// inventario.test.ts
// Testa o porte TypeScript contra o "oráculo" Python: os mesmos dados do
// tabela_campo_modelo.xlsx, processados por processamento.py (verificado
// manualmente nesta sessão), com resultados capturados em JSON e usados
// aqui como referência de correção do porte.

import { describe, expect, it } from 'vitest';
import type { ArvoreCampo, SecaoCubagem } from './inventario';
import {
  ajustarTaper,
  calcularSortimentos,
  dapDeCap,
  gDeDap,
  processarInventario,
} from './inventario';

// ── Fixture: os 10 exemplos de tabela_campo_modelo.xlsx (aba DadosCampo) ──
const CAMPO: ArvoreCampo[] = [
  { parcela: 1, arvore: 1, cap_cm: 52, h_m: 13.8 },
  { parcela: 1, arvore: 2, cap_cm: 41, h_m: null },
  { parcela: 1, arvore: 3, cap_cm: 41, h_m: null },
  { parcela: 1, arvore: 4, cap_cm: 30, h_m: 9.8 },
  { parcela: 1, arvore: 5, cap_cm: 47, h_m: null },
  { parcela: 2, arvore: 1, cap_cm: 55, h_m: 14.2 },
  { parcela: 2, arvore: 2, cap_cm: 38, h_m: null },
  { parcela: 2, arvore: 3, cap_cm: 44, h_m: 12.5 },
  { parcela: 2, arvore: 4, cap_cm: 49, h_m: null },
  { parcela: 2, arvore: 5, cap_cm: 33, h_m: null },
];

// Fixture: aba Cubagens (árvore 1) do mesmo template
const CUBAGENS: SecaoCubagem[] = [
  { arvore: 1, h_m: 0, ci_cm: 73 },
  { arvore: 1, h_m: 0.3, ci_cm: 70 },
  { arvore: 1, h_m: 0.5, ci_cm: 66 },
  { arvore: 1, h_m: 1, ci_cm: 63 },
  { arvore: 1, h_m: 1.3, ci_cm: 61 },
  { arvore: 1, h_m: 1.5, ci_cm: 62 },
  { arvore: 1, h_m: 2, ci_cm: 59 },
  { arvore: 1, h_m: 4, ci_cm: 58 },
  { arvore: 1, h_m: 6, ci_cm: 54 },
  { arvore: 1, h_m: 8, ci_cm: 48 },
  { arvore: 1, h_m: 10, ci_cm: 40 },
  { arvore: 1, h_m: 12, ci_cm: 28 },
  { arvore: 1, h_m: 13.8, ci_cm: 0 },
];

const PARAMS_BASE = {
  areaParcela: 400.0,
  hToco: 0.0,
  s1Dpf: 13.0,
  s1Comp: 2.3,
  s2Dpf: 8.0,
  s2Comp: 3.3,
  modeloHipso: 'auto',
  usarCoefsPadrao: true,
  coefsManual: [1.1643, -2.7601, 12.222, -29.017, 30.778, -12.382],
};

describe('métricas básicas', () => {
  it('DAP e g batem com CAP/π e π·DAP²/40000', () => {
    expect(dapDeCap(52)).toBeCloseTo(16.552114081557114, 9);
    expect(gDeDap(dapDeCap(52))).toBeCloseTo(0.021517748306024247, 9);
  });
});

describe('processarInventario — oráculo Python (processamento.py)', () => {
  const res = processarInventario(CAMPO, CUBAGENS, PARAMS_BASE);

  it('ajusta o modelo hipsométrico "h = b0 + b1·ln(d)" com os mesmos coeficientes', () => {
    expect(res.hipsoModelo).not.toBeNull();
    expect(res.hipsoModelo!.name).toBe('h = b0 + b1·ln(d)');
    expect(res.hipsoModelo!.b0).toBeCloseTo(-6.613803509545104, 6);
    expect(res.hipsoModelo!.b1).toBeCloseTo(7.265015773389902, 6);
    expect(res.hipsoModelo!.r2).toBeCloseTo(0.9995662321370624, 6);
  });

  it('usa os coeficientes de taper padrão quando usarCoefsPadrao=true', () => {
    expect(res.taperCoefs).toEqual(PARAMS_BASE.coefsManual);
  });

  it('reproduz DAP, h estimado e sortimentos por árvore', () => {
    const esperado = [
      { parcela: 1, arvore: 1, DAP: 16.552114081557114, h_est: 13.8, NT_S1: 2, S1: 0.091045, NT_S2: 1, S2: 0.043453, Finas: 0.029409, Vcc: 0.163907 },
      { parcela: 1, arvore: 2, DAP: 13.050705333535419, h_est: 12.048875453715116, NT_S1: 0, S1: 0.0, NT_S2: 2, S2: 0.07105, Finas: 0.017916, Vcc: 0.088966 },
      { parcela: 1, arvore: 4, DAP: 9.549296585513721, h_est: 9.8, NT_S1: 0, S1: 0.0, NT_S2: 1, S2: 0.021695, Finas: 0.017047, Vcc: 0.038742 },
      { parcela: 2, arvore: 1, DAP: 17.507043740108486, h_est: 14.2, NT_S1: 3, S1: 0.139232, NT_S2: 1, S2: 0.035207, Finas: 0.014241, Vcc: 0.18868 },
      { parcela: 2, arvore: 4, DAP: 15.597184423005743, h_est: 13.343851666460875, NT_S1: 2, S1: 0.080288, NT_S2: 1, S2: 0.03751, Finas: 0.022932, Vcc: 0.14073 },
    ];
    for (const esp of esperado) {
      const arv = res.arvores.find((a) => a.parcela === esp.parcela && a.arvore === esp.arvore);
      expect(arv, `árvore parcela=${esp.parcela} arvore=${esp.arvore}`).toBeDefined();
      expect(arv!.DAP).toBeCloseTo(esp.DAP, 9);
      expect(arv!.h_est).toBeCloseTo(esp.h_est, 6);
      expect(arv!.NT_S1).toBe(esp.NT_S1);
      expect(arv!.S1).toBeCloseTo(esp.S1, 5);
      expect(arv!.NT_S2).toBe(esp.NT_S2);
      expect(arv!.S2).toBeCloseTo(esp.S2, 5);
      expect(arv!.Finas).toBeCloseTo(esp.Finas, 5);
      expect(arv!.Vcc).toBeCloseTo(esp.Vcc, 5);
    }
  });

  it('reproduz o resumo por parcela', () => {
    expect(res.resumo).toHaveLength(2);

    expect(res.resumo[0].Parcela).toBe(1);
    expect(res.resumo[0].N).toBe(5);
    expect(res.resumo[0].G_ha).toBeCloseTo(1.8253, 3);
    expect(res.resumo[0].DAPMedio).toBeCloseTo(13.43, 2);
    expect(res.resumo[0].hMedio).toBeCloseTo(12.15, 2);
    expect(res.resumo[0].V_S1_ha).toBeCloseTo(3.3188, 3);
    expect(res.resumo[0].V_S2_ha).toBeCloseTo(6.9949, 3);
    expect(res.resumo[0].V_Finas_ha).toBeCloseTo(2.3643, 3);
    expect(res.resumo[0].V_Total_ha).toBeCloseTo(12.678, 3);

    expect(res.resumo[1].Parcela).toBe(2);
    expect(res.resumo[1].V_S1_ha).toBeCloseTo(5.488, 3);
    expect(res.resumo[1].V_S2_ha).toBeCloseTo(6.0545, 3);
    expect(res.resumo[1].V_Finas_ha).toBeCloseTo(2.4256, 3);
    expect(res.resumo[1].V_Total_ha).toBeCloseTo(13.9681, 3);
  });

  it('reproduz as estatísticas globais', () => {
    expect(res.global.nParcelas).toBe(2);
    expect(res.global.nArvoresTotal).toBe(10);
    expect(res.global.gMedia).toBeCloseTo(1.8969, 3);
    expect(res.global.dapMedio).toBeCloseTo(13.69, 2);
    expect(res.global.hMedio).toBeCloseTo(12.28, 2);
    expect(res.global.vS1Medio).toBeCloseTo(4.4034, 3);
    expect(res.global.vS2Medio).toBeCloseTo(6.5247, 3);
    expect(res.global.vFinasMedio).toBeCloseTo(2.395, 3);
    expect(res.global.vTotalMedio).toBeCloseTo(13.323, 3);
  });
});

describe('ajustarTaper — polinômio de 5° grau ajustado das cubagens', () => {
  it('reproduz os coeficientes ajustados por np.polyfit(x, y, 5) (via mínimos quadrados)', () => {
    const comHMedido = CAMPO.filter((c) => c.h_m !== null).map((c) => ({
      arvore: c.arvore,
      cap_cm: c.cap_cm,
      h_m: c.h_m as number,
    }));
    const b = ajustarTaper(CUBAGENS, comHMedido);
    const esperado = [
      1.327895508794192, -3.7708284584485754, 20.64716524642814,
      -52.95020347355737, 59.58308284983498, -25.080912218543638,
    ];
    b.forEach((v, i) => expect(v).toBeCloseTo(esperado[i], 4));
  });

  it('cai para COEFS_PADRAO com menos de 10 pontos válidos', () => {
    const b = ajustarTaper(CUBAGENS.slice(0, 5), [{ arvore: 1, cap_cm: 52, h_m: 13.8 }]);
    expect(b).toEqual([1.1643, -2.7601, 12.222, -29.017, 30.778, -12.382]);
  });
});

describe('calcularSortimentos — casos de borda', () => {
  it('retorna tudo zerado quando não há altura (árvore sem h_est)', () => {
    const s = calcularSortimentos(0, 0, PARAMS_BASE.coefsManual, 13, 2.3, 8, 3.3, 0);
    expect(s).toEqual({ NT_S1: 0, S1: 0, NT_S2: 0, S2: 0, Finas: 0, Vcc: 0 });
  });
});
