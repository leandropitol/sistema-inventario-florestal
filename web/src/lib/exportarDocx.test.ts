// exportarDocx.test.ts
// O .docx é um zip (Office Open XML) — validamos que o Blob gerado é um
// zip válido e que o XML do documento contém o conteúdo esperado, sem
// depender de nenhuma biblioteca de leitura de docx.

import JSZip from 'jszip';
import { describe, expect, it } from 'vitest';
import type { ArvoreCampo, SecaoCubagem } from './inventario';
import { processarInventario } from './inventario';
import { exportarDocx } from './exportarDocx';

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

describe('exportarDocx', () => {
  it('gera um .docx válido (zip OOXML) com o conteúdo esperado', async () => {
    const resultado = processarInventario(CAMPO, CUBAGENS, PARAMS);
    const blob = await exportarDocx(resultado);
    expect(blob.size).toBeGreaterThan(1000);

    const buffer = await blob.arrayBuffer();
    const zip = await JSZip.loadAsync(buffer);
    expect(zip.file('word/document.xml')).not.toBeNull();

    const xml = await zip.file('word/document.xml')!.async('text');
    expect(xml).toContain('RELAT');
    expect(xml).toContain('INVENT');
    // Coeficiente de taper padrão b0=1.1643 deve aparecer formatado (4 casas).
    expect(xml).toContain('1.1643');

    // O cabeçalho de página fica numa parte OOXML separada (word/header*.xml).
    const arquivoHeader = Object.keys(zip.files).find((n) => /^word\/header\d*\.xml$/.test(n));
    expect(arquivoHeader).toBeDefined();
    const headerXml = await zip.file(arquivoHeader!)!.async('text');
    expect(headerXml).toContain('Relat');
    expect(headerXml).toContain('Florestal');
  });
});
