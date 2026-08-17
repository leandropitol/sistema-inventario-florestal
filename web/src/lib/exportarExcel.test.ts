// exportarExcel.test.ts
// Gera a planilha a partir do mesmo dataset do oráculo e confere que as 5
// abas saem com os nomes e alguns valores-chave esperados.

import ExcelJS from 'exceljs';
import { describe, expect, it } from 'vitest';
import type { ArvoreCampo, SecaoCubagem } from './inventario';
import { processarInventario } from './inventario';
import { exportarExcel } from './exportarExcel';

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

const CUBAGENS: SecaoCubagem[] = [
  { arvore: 1, h_m: 0, ci_cm: 73 }, { arvore: 1, h_m: 0.3, ci_cm: 70 },
  { arvore: 1, h_m: 0.5, ci_cm: 66 }, { arvore: 1, h_m: 1, ci_cm: 63 },
  { arvore: 1, h_m: 1.3, ci_cm: 61 }, { arvore: 1, h_m: 1.5, ci_cm: 62 },
  { arvore: 1, h_m: 2, ci_cm: 59 }, { arvore: 1, h_m: 4, ci_cm: 58 },
  { arvore: 1, h_m: 6, ci_cm: 54 }, { arvore: 1, h_m: 8, ci_cm: 48 },
  { arvore: 1, h_m: 10, ci_cm: 40 }, { arvore: 1, h_m: 12, ci_cm: 28 },
];

const PARAMS = {
  areaParcela: 400.0, hToco: 0.0, s1Dpf: 13.0, s1Comp: 2.3, s2Dpf: 8.0, s2Comp: 3.3,
  modeloHipso: 'auto', usarCoefsPadrao: true,
  coefsManual: [1.1643, -2.7601, 12.222, -29.017, 30.778, -12.382],
};

describe('exportarExcel', () => {
  it('gera um .xlsx com as 5 abas esperadas e valores coerentes', async () => {
    const resultado = processarInventario(CAMPO, CUBAGENS, PARAMS);
    const blob = await exportarExcel(resultado);
    expect(blob.size).toBeGreaterThan(1000);

    const buffer = await blob.arrayBuffer();
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(buffer);

    expect(wb.worksheets.map((w) => w.name)).toEqual([
      'UnidadesAmostrais', 'Hipsometria', 'Cubagens', 'Sortimentos', 'Resumo',
    ]);

    const ws = wb.getWorksheet('UnidadesAmostrais')!;
    expect(ws.getCell(1, 1).value).toBe('MEDIDO');
    expect(ws.getCell(2, 1).value).toBe('Parcela');
    // Primeira árvore: parcela=1, arvore=1 — número gravado como número (sem fmt).
    expect(ws.getCell(3, 1).value).toBe(1);
    expect(ws.getCell(3, 2).value).toBe(1);
    // CAP formatado como texto pt-BR (vírgula decimal).
    expect(ws.getCell(3, 3).value).toBe('52,00');

    const wsResumo = wb.getWorksheet('Resumo')!;
    expect(wsResumo.getCell(1, 1).value).toBe('RESUMO DO INVENTÁRIO FLORESTAL');

    const wsHipso = wb.getWorksheet('Hipsometria')!;
    // Modelo vencedor (ln(d)) deve aparecer na primeira linha de modelos com seus coeficientes reais.
    expect(wsHipso.getCell(2, 16).value).toBe('h = b0 + b1·ln(d)');
  });

  it('mostra aviso quando não há dados de cubagem', async () => {
    const resultado = processarInventario(CAMPO, null, PARAMS);
    const blob = await exportarExcel(resultado);
    const buffer = await blob.arrayBuffer();
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(buffer);
    const wsCub = wb.getWorksheet('Cubagens')!;
    expect(wsCub.getCell(2, 1).value).toBe('(dados de cubagem não fornecidos)');
  });
});
