# criar_template.py
# Gera a tabela_campo_modelo.xlsx com instrucoes, exemplos e validacoes

import openpyxl
from openpyxl.styles import Font, PatternFill, Alignment, Border, Side
from openpyxl.utils import get_column_letter
from openpyxl.worksheet.datavalidation import DataValidation
import os

COR_TITULO   = "2E7D32"
COR_HEADER   = "4CAF50"
COR_OBR      = "E8F5E9"   # fundo obrigatório
COR_OPC      = "FFF9C4"   # fundo opcional
COR_EXEMPLO  = "E3F2FD"   # fundo exemplo
COR_INSTRUCAO = "FFF3E0"  # fundo instrucões

BORDA = Border(
    left   = Side(style='thin', color='B0BEC5'),
    right  = Side(style='thin', color='B0BEC5'),
    top    = Side(style='thin', color='B0BEC5'),
    bottom = Side(style='thin', color='B0BEC5'),
)


def _hdr(ws, row, col, text, bg=COR_HEADER, fg="FFFFFF", bold=True):
    c = ws.cell(row=row, column=col, value=text)
    c.font      = Font(bold=bold, color=fg, name='Calibri', size=10)
    c.fill      = PatternFill('solid', fgColor=bg)
    c.alignment = Alignment(horizontal='center', vertical='center', wrap_text=True)
    c.border    = BORDA
    return c


def _cell(ws, row, col, value=None, bg=None, italic=False, halign='left', fmt=None):
    c = ws.cell(row=row, column=col, value=value)
    c.font      = Font(name='Calibri', size=10, italic=italic)
    c.alignment = Alignment(horizontal=halign, vertical='center')
    c.border    = BORDA
    if bg:
        c.fill = PatternFill('solid', fgColor=bg)
    if fmt:
        c.number_format = fmt
    return c


def criar_template(output_path: str) -> None:
    wb = openpyxl.Workbook()
    wb.remove(wb.active)

    _aba_instrucoes(wb)
    _aba_dados_campo(wb)
    _aba_cubagens(wb)

    wb.save(output_path)
    print(f"Template criado: {output_path}")


# ──────────────────────────────────────────────
# Aba Instruções
# ──────────────────────────────────────────────

def _aba_instrucoes(wb):
    ws = wb.create_sheet("Instruções")
    ws.sheet_view.showGridLines = False

    ws.column_dimensions['A'].width = 4
    ws.column_dimensions['B'].width = 30
    ws.column_dimensions['C'].width = 60

    # Título
    ws.merge_cells('B1:C1')
    c = ws['B1']
    c.value     = "TABELA DE CAMPO – INVENTÁRIO FLORESTAL (MODELO)"
    c.font      = Font(bold=True, size=14, color="FFFFFF")
    c.fill      = PatternFill('solid', fgColor=COR_TITULO)
    c.alignment = Alignment(horizontal='center', vertical='center')
    ws.row_dimensions[1].height = 32

    # Instruções gerais
    instrucoes = [
        (3,  "ABAS DESTE ARQUIVO",    "", True),
        (4,  "DadosCampo",            "Dados coletados em campo: uma linha por árvore amostrada.", False),
        (5,  "Cubagens",              "Dados de cubagem rigorosa (Smalian): uma linha por seção medida.", False),
        (7,  "COLUNA  →  SIGNIFICADO",  ""),
        (8,  "[DadosCampo]",          "", True),
        (9,  "Parcela",               "Número ou código da parcela/unidade amostral (obrigatório)."),
        (10, "Arvore",                "Número da árvore dentro da parcela (obrigatório)."),
        (11, "CAP_cm",                "Circunferência à altura do peito em CENTÍMETROS (obrigatório)."),
        (12, "h_m",                   "Altura total em METROS (opcional – deixe em branco se não medido). "
                                       "Árvores com altura medida serão usadas para calibrar o modelo hipsométrico."),
        (14, "[Cubagens]",            "", True),
        (15, "Arvore",                "Número da árvore (deve corresponder ao código em DadosCampo)."),
        (16, "h_m",                   "Altura da seção de medição a partir do solo, em METROS."),
        (17, "ci_cm",                 "Circunferência da seção em CENTÍMETROS."),
        (19, "DICAS",                 "", True),
        (20, "Ordenação",             "Não é necessário ordenar os dados; o aplicativo processa qualquer ordem."),
        (21, "Cubagens",              "Se não houver dados de cubagem, o app usa coeficientes padrão de afilamento."),
        (22, "Valores em branco",     "Deixe a coluna h_m em branco para árvores sem altura medida — "
                                       "o app estimará a altura pelo modelo hipsométrico."),
        (23, "Formato numérico",      "Use ponto (.) ou vírgula (,) como separador decimal — o Excel padroniza."),
    ]

    for r, label, desc, *rest in instrucoes:
        bold = bool(rest and rest[0])
        c_lbl = ws.cell(row=r, column=2, value=label)
        c_lbl.font      = Font(bold=bold, name='Calibri', size=10, color=COR_TITULO if bold else "333333")
        c_lbl.alignment = Alignment(vertical='top')

        c_desc = ws.cell(row=r, column=3, value=desc)
        c_desc.font      = Font(name='Calibri', size=10)
        c_desc.alignment = Alignment(wrap_text=True, vertical='top')
        ws.row_dimensions[r].height = 28 if not desc else max(28, len(desc) // 4)


# ──────────────────────────────────────────────
# Aba DadosCampo
# ──────────────────────────────────────────────

def _aba_dados_campo(wb):
    ws = wb.create_sheet("DadosCampo")

    # Linha 1 – título
    ws.merge_cells('A1:D1')
    c = ws['A1']
    c.value     = "DADOS DE CAMPO – INVENTÁRIO FLORESTAL"
    c.font      = Font(bold=True, size=12, color="FFFFFF")
    c.fill      = PatternFill('solid', fgColor=COR_TITULO)
    c.alignment = Alignment(horizontal='center', vertical='center')
    ws.row_dimensions[1].height = 28

    # Linha 2 – legenda de cores
    ws.merge_cells('A2:D2')
    c2 = ws['A2']
    c2.value     = (
        "Fundo VERDE = obrigatório   |   "
        "Fundo AMARELO = opcional   |   "
        "Fundo AZUL = exemplos (apague antes de usar)"
    )
    c2.font      = Font(italic=True, size=9, color="555555")
    c2.fill      = PatternFill('solid', fgColor="FAFAFA")
    c2.alignment = Alignment(horizontal='center')
    ws.row_dimensions[2].height = 20

    # Linha 3 – cabeçalhos
    headers = [
        ("Parcela",  COR_OBR,  "Número ou código da parcela"),
        ("Arvore",   COR_OBR,  "Número da árvore na parcela"),
        ("CAP_cm",   COR_OBR,  "Circumferência à alt. do peito (cm)"),
        ("h_m",      COR_OPC,  "Altura total (m) — opcional"),
    ]
    for c_idx, (label, bg, tip) in enumerate(headers, 1):
        _hdr(ws, 3, c_idx, label, bg=COR_TITULO if c_idx <= 3 else "F9A825",
             fg="FFFFFF")
        ws.column_dimensions[get_column_letter(c_idx)].width = 18

    # Linha 4 – subtítulos (unidades)
    subs = ["(inteiro)", "(inteiro)", "(cm)", "(m – opcional)"]
    for c_idx, sub in enumerate(subs, 1):
        c = ws.cell(row=4, column=c_idx, value=sub)
        c.font      = Font(italic=True, size=8, color="555555")
        c.fill      = PatternFill('solid', fgColor="F1F8E9")
        c.alignment = Alignment(horizontal='center')
        c.border    = BORDA

    ws.row_dimensions[3].height = 28
    ws.row_dimensions[4].height = 16

    # Linhas 5-24 – exemplos preenchidos
    exemplos = [
        (1, 1, 52.0, 13.8),
        (1, 2, 41.0, None),
        (1, 3, 41.0, None),
        (1, 4, 30.0, 9.8),
        (1, 5, 47.0, None),
        (2, 1, 55.0, 14.2),
        (2, 2, 38.0, None),
        (2, 3, 44.0, 12.5),
        (2, 4, 49.0, None),
        (2, 5, 33.0, None),
    ]
    for i, (parc, arv, cap, h) in enumerate(exemplos):
        row = i + 5
        bg = COR_EXEMPLO if i < len(exemplos) else COR_OBR
        _cell(ws, row, 1, parc, bg=bg, halign='center')
        _cell(ws, row, 2, arv,  bg=bg, halign='center')
        _cell(ws, row, 3, cap,  bg=bg, halign='right', fmt='0.0')
        _cell(ws, row, 4, h,    bg=bg, halign='right', fmt='0.0')

    # Linhas 15–54 – em branco para preenchimento
    for row in range(15, 555):
        bg_empty = "FFFFFF"
        _cell(ws, row, 1, None, bg=bg_empty)
        _cell(ws, row, 2, None, bg=bg_empty)
        _cell(ws, row, 3, None, bg=bg_empty, fmt='0.0')
        _cell(ws, row, 4, None, bg=bg_empty, fmt='0.0')

    # Freeze e filtro
    ws.freeze_panes = 'A5'
    ws.auto_filter.ref = 'A3:D3'

    # Nota de rodapé
    ws.cell(row=556, column=1,
            value="▲  Adicione quantas linhas forem necessárias acima desta linha."
            ).font = Font(italic=True, size=8, color="888888")


# ──────────────────────────────────────────────
# Aba Cubagens
# ──────────────────────────────────────────────

def _aba_cubagens(wb):
    ws = wb.create_sheet("Cubagens")

    # Título
    ws.merge_cells('A1:C1')
    c = ws['A1']
    c.value     = "DADOS DE CUBAGEM RIGOROSA (Smalian/Seções)"
    c.font      = Font(bold=True, size=12, color="FFFFFF")
    c.fill      = PatternFill('solid', fgColor=COR_TITULO)
    c.alignment = Alignment(horizontal='center', vertical='center')
    ws.row_dimensions[1].height = 28

    ws.merge_cells('A2:C2')
    c2 = ws['A2']
    c2.value     = (
        "Opcional – somente necessário para ajuste do polinômio de afilamento a partir de seus próprios dados. "
        "Se omitido, o app usa os coeficientes padrão."
    )
    c2.font      = Font(italic=True, size=9, color="555555")
    c2.fill      = PatternFill('solid', fgColor="FAFAFA")
    c2.alignment = Alignment(horizontal='center', wrap_text=True)
    ws.row_dimensions[2].height = 28

    # Cabeçalhos
    for c_idx, label in enumerate(["Arvore", "h_m", "ci_cm"], 1):
        _hdr(ws, 3, c_idx, label)
        ws.column_dimensions[get_column_letter(c_idx)].width = 20

    subs = [
        "Ref. àrvore em DadosCampo",
        "Altura da seção (m)",
        "Circunferência da seção (cm)"
    ]
    for c_idx, sub in enumerate(subs, 1):
        c = ws.cell(row=4, column=c_idx, value=sub)
        c.font      = Font(italic=True, size=8, color="555555")
        c.fill      = PatternFill('solid', fgColor="E8F5E9")
        c.alignment = Alignment(horizontal='center')
        c.border    = BORDA
    ws.row_dimensions[3].height = 28
    ws.row_dimensions[4].height = 16

    # Exemplos (árvore 1, seções de cubagem)
    ex_cubagens = [
        (1, 0.0,  73.0),
        (1, 0.3,  70.0),
        (1, 0.5,  66.0),
        (1, 1.0,  63.0),
        (1, 1.3,  61.0),
        (1, 1.5,  62.0),
        (1, 2.0,  59.0),
        (1, 4.0,  58.0),
        (1, 6.0,  54.0),
        (1, 8.0,  48.0),
        (1, 10.0, 40.0),
        (1, 12.0, 28.0),
        (1, 13.8,  0.0),
    ]
    for i, (arv, h, ci) in enumerate(ex_cubagens):
        row = i + 5
        _cell(ws, row, 1, arv, bg=COR_EXEMPLO, halign='center')
        _cell(ws, row, 2, h,   bg=COR_EXEMPLO, halign='right', fmt='0.0')
        _cell(ws, row, 3, ci,  bg=COR_EXEMPLO, halign='right', fmt='0.0')

    # Linhas em branco
    for row in range(18, 268):
        _cell(ws, row, 1, None, bg="FFFFFF")
        _cell(ws, row, 2, None, bg="FFFFFF", fmt='0.0')
        _cell(ws, row, 3, None, bg="FFFFFF", fmt='0.0')

    ws.freeze_panes = 'A5'
    ws.auto_filter.ref = 'A3:C3'


if __name__ == '__main__':
    out = os.path.join(os.path.dirname(os.path.abspath(__file__)),
                       '..', 'tabela_campo_modelo.xlsx')
    criar_template(os.path.normpath(out))
