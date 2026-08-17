# Sistema de Inventário Florestal

Aplicativo Windows para processamento completo de inventário florestal de *Pinus* com cubagem rigorosa (método de Smalian via polinômio de taper de 5° grau).

> 🌐 Também existe uma **versão web pública, sem login**, com o mesmo
> pipeline de cálculo rodando inteiramente no navegador:
> **https://inventario-florestal.netlify.app** — código-fonte em
> [`web/`](web/README.md).

## Funcionalidades

- Importação de dados de campo via planilha Excel (DAP, altura, cubagens)
- Ajuste hipsométrico automático entre 4 modelos (seleciona o melhor R²)
- Estimativa de altura para árvores sem medição
- Cálculo de volume por integração analítica do polinômio de taper de 5° grau
- Classificação por sortimentos: S1 (toras ≥13 cm/2,3 m), S2 (toretes ≥8 cm/3,3 m), Finas
- Exportação de relatório técnico (.docx) e planilha de resultados (.xlsx com 5 abas)

## Pipeline Matemático

1. DAP = CAP / π ; g = π·DAP² / 40000
2. Ajuste hipsométrico (Curtis, Näslund, Henri, Trorey) — seleção automática por R²
3. Estimativa de h para árvores sem medição direta
4. Coeficientes de taper de 5° grau (padrão ou ajustados por cubagem rigorosa)
5. Volume por integração analítica do polinômio
6. Classificação e quantificação de sortimentos

## Estrutura do Projeto

```
INVENTARIO_FLORESTAL/
├── InventarioFlorestalApp/
│   ├── main.py            # Interface gráfica (Tkinter, 4 abas)
│   ├── processamento.py   # Cálculos: DAP, hipsometria, taper, sortimentos
│   ├── exportar.py        # Exportação Excel e DOCX
│   └── criar_template.py  # Gerador do template de entrada
├── web/                    # Versão web pública (Vite + React + TS) — ver web/README.md
├── netlify.toml             # Config de deploy da versão web
├── tabela_campo_modelo.xlsx  # Template de entrada de dados de campo
├── requirements.txt
├── instalar.bat           # Instala dependências e cria atalho na área de trabalho
├── executar.bat           # Executa o app diretamente via Python
├── build_exe.bat          # Compila .exe standalone com PyInstaller
├── installer.iss          # Script Inno Setup para instalador Windows
└── leia-me.docx           # Manual de uso
```

## Instalação e Uso

### Opção 1 — Executar via Python

```bash
# Instalar dependências
pip install -r requirements.txt

# Executar
python InventarioFlorestalApp/main.py
```

### Opção 2 — Instalação automática (Windows)

Execute o arquivo `instalar.bat` como administrador. Ele instala as dependências e cria um atalho na Área de Trabalho.

### Opção 3 — Compilar executável standalone

```bash
build_exe.bat
```

O `.exe` será gerado em `dist/`.

## Dependências

Veja [requirements.txt](requirements.txt) para a lista completa. Principais:

- Python 3.8+
- `tkinter` (incluso no Python)
- `pandas`, `numpy`, `scipy`
- `openpyxl`
- `python-docx`
- `pyinstaller` (apenas para build)

## Dados de Entrada

Preencha a planilha `tabela_campo_modelo.xlsx`:

- Aba **DadosCampo**: parcelas com DAP/CAP, altura (opcional para todas as árvores)
- Aba **Cubagens**: dados de cubagem rigorosa para ajuste dos coeficientes de taper

## Licença

MIT
