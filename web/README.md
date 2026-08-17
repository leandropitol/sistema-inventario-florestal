# Inventário Florestal Online

🔗 **Ao vivo em: https://inventario-florestal.netlify.app**

Versão web (pública, sem login) do [Processador de Inventário Florestal](../README.md)
desktop. Mesmo pipeline matemático (DAP → hipsometria → taper → sortimentos),
reescrito em TypeScript e rodando **inteiramente no navegador** — nenhum
arquivo enviado a servidor algum, sem banco de dados, sem conta de usuário.

## Stack

- Vite + React + TypeScript + Tailwind CSS v4
- `xlsx` (SheetJS) para ler as planilhas de campo/cubagem enviadas
- `exceljs` e `docx` para gerar os arquivos de resultado (.xlsx / .docx),
  também no navegador
- Vitest para os testes — `inventario.test.ts` valida o porte contra os
  mesmos números produzidos pelo `processamento.py` original

`xlsx`, `exceljs` e `docx` são carregados sob demanda (import dinâmico) —
só entram no bundle quando o visitante realmente importa ou exporta algo.

## Comandos

```bash
npm install       # instala as dependências
npm run dev        # servidor de desenvolvimento
npm run test       # roda os testes (vitest)
npm run build       # typecheck + build de produção (saída em dist/)
npm run preview     # serve o build de produção localmente
```

## Deploy (Netlify)

O `netlify.toml` na raiz do repositório já aponta `base = "web"` e
`publish = "web/dist"`. Para publicar:

1. Crie um site novo na Netlify (via `netlify-cli` ou o app.netlify.com),
   conectado a este repositório no GitHub — deploy contínuo a cada push.
2. Não é preciso configurar nenhuma variável de ambiente nem banco: o site
   é 100% estático.

## Regenerar os ícones

Os ícones (favicon, PWA, apple-touch-icon) são gerados a partir de
`scripts/icon-source.svg` via `scripts/gerar-icones.mjs` (usa `sharp`,
devDependency). Para regenerar depois de editar o SVG:

```bash
node scripts/gerar-icones.mjs
```
