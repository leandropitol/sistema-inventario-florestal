// importarPlanilha.test.ts
// Lê o tabela_campo_modelo.xlsx real (mesmo arquivo usado pelo app
// desktop) e confere que a importação no navegador extrai os mesmos 10
// registros de campo e 13 seções de cubagem usados em inventario.test.ts.

import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { lerPlanilhaCampo, lerPlanilhaCubagens } from './importarPlanilha';

const CAMINHO_MODELO = resolve(__dirname, '../../public/tabela_campo_modelo.xlsx');

function comoFile(caminho: string, nome: string): File {
  const buffer = readFileSync(caminho);
  return new File([buffer], nome, {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
}

describe('lerPlanilhaCampo', () => {
  it('extrai os 10 registros de exemplo do template com colunas normalizadas', async () => {
    const file = comoFile(CAMINHO_MODELO, 'tabela_campo_modelo.xlsx');
    const campo = await lerPlanilhaCampo(file);

    expect(campo).toHaveLength(10);
    expect(campo[0]).toEqual({ parcela: 1, arvore: 1, cap_cm: 52, h_m: 13.8 });
    expect(campo[1]).toEqual({ parcela: 1, arvore: 2, cap_cm: 41, h_m: null });
    expect(campo[9]).toEqual({ parcela: 2, arvore: 5, cap_cm: 33, h_m: null });
  });
});

describe('lerPlanilhaCubagens', () => {
  it('extrai as seções de cubagem da árvore 1, descartando ci_cm<=0 (ponta da árvore)', async () => {
    const file = comoFile(CAMINHO_MODELO, 'tabela_campo_modelo.xlsx');
    const cubagens = await lerPlanilhaCubagens(file);

    // A planilha tem 13 seções, mas a última (h_m=13.8, ci_cm=0 — a ponta)
    // é descartada pelo filtro `ci_cm > 0`, igual ao _ler_cubagens do app
    // desktop (main.py).
    expect(cubagens).toHaveLength(12);
    expect(cubagens[0]).toEqual({ arvore: 1, h_m: 0, ci_cm: 73 });
    expect(cubagens[11]).toEqual({ arvore: 1, h_m: 12, ci_cm: 28 });
  });
});
