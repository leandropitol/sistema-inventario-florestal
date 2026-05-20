# exportar.py
# Exportação dos resultados para Excel (.xlsx) e Relatório Word (.docx)

import math
import datetime
import openpyxl
from openpyxl.styles import (Font, PatternFill, Alignment, Border, Side,
                              numbers as opnumbers)
from openpyxl.utils import get_column_letter
from openpyxl.chart import BarChart, Reference
import pandas as pd

try:
    from docx import Document
    from docx.shared import Inches, Pt, RGBColor, Cm
    from docx.enum.text import WD_ALIGN_PARAGRAPH
    from docx.enum.table import WD_TABLE_ALIGNMENT
    DOCX_OK = True
except ImportError:
    DOCX_OK = False


# ──────────────────────────────────────────────
# Formatação numérica pt-BR (vírgula como decimal)
# ──────────────────────────────────────────────

import numpy as np

def _num_br(value, decimals: int) -> str:
    """Formata número com vírgula como separador decimal (padrão brasileiro)."""
    try:
        v = float(value)
        if math.isnan(v) or math.isinf(v):
            return ''
        return f'{v:.{decimals}f}'.replace('.', ',')
    except (TypeError, ValueError):
        return '' if value is None else str(value)


def _decimals_from_fmt(fmt: str) -> int:
    """Extrai número de casas decimais de um formato como '0.0000' ou '#,##0.000000'."""
    if not fmt or '.' not in fmt:
        return 0
    return len([c for c in fmt.split('.')[-1] if c in '0#'])


def _scalar(val):
    """Garante valor escalar (caso loc retorne uma Series por índices duplicados)."""
    if isinstance(val, (pd.Series, pd.DataFrame)):
        return val.iloc[0] if len(val) > 0 else None
    return val


# ──────────────────────────────────────────────
# Utilitários de estilo openpyxl
# ──────────────────────────────────────────────

COR_HEADER   = "2E7D32"   # verde escuro
COR_SUBHEAD  = "A5D6A7"   # verde claro
COR_LINHA_ALT = "F1F8E9"  # verde muito claro (linhas alternadas)
COR_BRANCO   = "FFFFFF"
COR_CINZA    = "ECEFF1"


def _borda_fina():
    lado = Side(style='thin', color='BDBDBD')
    return Border(left=lado, right=lado, top=lado, bottom=lado)


def _header_style(ws, row, col, text, bg=COR_HEADER, font_color="FFFFFF",
                  bold=True, wrap=True, halign='center'):
    cell = ws.cell(row=row, column=col, value=text)
    cell.font       = Font(bold=bold, color=font_color, name='Calibri', size=10)
    cell.fill       = PatternFill('solid', fgColor=bg)
    cell.alignment  = Alignment(horizontal=halign, vertical='center', wrap_text=wrap)
    cell.border     = _borda_fina()
    return cell


def _data_cell(ws, row, col, value, fmt=None, bg=None, bold=False, halign='right'):
    # Formata números com vírgula decimal (pt-BR) e armazena como texto
    display = value
    if fmt and value is not None:
        try:
            fv = float(value)
            if not (math.isnan(fv) or math.isinf(fv)):
                dec = _decimals_from_fmt(fmt)
                display = _num_br(fv, dec)
                fmt = None          # célula texto → sem number_format
                halign = 'right'
        except (TypeError, ValueError):
            pass

    cell = ws.cell(row=row, column=col, value=display)
    cell.font      = Font(name='Calibri', size=10, bold=bold)
    cell.alignment = Alignment(horizontal=halign, vertical='center')
    cell.border    = _borda_fina()
    if bg:
        cell.fill = PatternFill('solid', fgColor=bg)
    if fmt:
        cell.number_format = fmt
    return cell


def _autofit(ws, min_w=8, max_w=30):
    """Ajusta largura das colunas automaticamente."""
    for col in ws.columns:
        max_len = 0
        col_letter = get_column_letter(col[0].column)
        for cell in col:
            try:
                val = str(cell.value) if cell.value is not None else ''
                max_len = max(max_len, len(val))
            except Exception:
                pass
        ws.column_dimensions[col_letter].width = max(min_w, min(max_len + 2, max_w))


# ──────────────────────────────────────────────
# Exportação Excel
# ──────────────────────────────────────────────

def exportar_excel(resultado: dict, caminho: str) -> None:
    """
    Gera planilha Excel completa semelhante ao modelo base.
    Abas: UnidadesAmostrais | Hipsometria | Cubagens | Sortimentos | Resumo
    """
    wb = openpyxl.Workbook()
    wb.remove(wb.active)   # remove a aba padrão

    _aba_unidades_amostrais(wb, resultado)
    _aba_hipsometria(wb, resultado)
    _aba_cubagens(wb, resultado)
    _aba_sortimentos(wb, resultado)
    _aba_resumo(wb, resultado)

    wb.save(caminho)


def _aba_unidades_amostrais(wb, resultado):
    ws = wb.create_sheet("UnidadesAmostrais")
    df  = resultado['arvores']
    params = resultado['params']

    # Linha 1 – grupos
    ws.merge_cells('A1:D1')
    _header_style(ws, 1, 1, 'MEDIDO', bg=COR_HEADER)
    ws.merge_cells('E1:M1')
    _header_style(ws, 1, 5, 'CALCULADO', bg="1B5E20")

    # Linha 2 – cabeçalhos
    headers = ['Parcela', 'Árvore', 'CAP (cm)', 'h (m)',
               'DAP (cm)', 'g (m²)', 'h estimado (m)',
               'NT-S1', 'S1 (m³)', 'NT-S2', 'S2 (m³)', 'Finas (m³)', 'Vcc (m³)']
    for c, h_txt in enumerate(headers, 1):
        _header_style(ws, 2, c, h_txt)

    ws.row_dimensions[1].height = 22
    ws.row_dimensions[2].height = 28
    ws.freeze_panes = 'A3'

    # Dados
    fmt4 = '#,##0.0000'
    fmt6 = '#,##0.000000'
    for i, row in df.iterrows():
        r = i + 3
        bg = COR_LINHA_ALT if i % 2 == 0 else COR_BRANCO
        _data_cell(ws, r, 1,  row.get('parcela'),         halign='center', bg=bg)
        _data_cell(ws, r, 2,  row.get('arvore'),           halign='center', bg=bg)
        _data_cell(ws, r, 3,  row.get('cap_cm'),           fmt='0.00', bg=bg)
        h_med = row.get('h_m')
        _data_cell(ws, r, 4,  h_med if h_med and not (isinstance(h_med, float)
                               and math.isnan(h_med)) else None, fmt='0.00', bg=bg)
        _data_cell(ws, r, 5,  row.get('DAP'),              fmt='0.0000', bg=bg)
        _data_cell(ws, r, 6,  row.get('g'),                fmt=fmt6,     bg=bg)
        _data_cell(ws, r, 7,  row.get('h_est'),            fmt='0.0000', bg=bg)
        _data_cell(ws, r, 8,  row.get('NT_S1'),            halign='center', bg=bg)
        _data_cell(ws, r, 9,  row.get('S1'),               fmt=fmt6, bg=bg)
        _data_cell(ws, r, 10, row.get('NT_S2'),            halign='center', bg=bg)
        _data_cell(ws, r, 11, row.get('S2'),               fmt=fmt6, bg=bg)
        _data_cell(ws, r, 12, row.get('Finas'),            fmt=fmt6, bg=bg)
        _data_cell(ws, r, 13, row.get('Vcc'),              fmt=fmt6, bg=bg)

    # Linha de total
    last = len(df) + 3
    _header_style(ws, last, 1, 'TOTAL', bg=COR_CINZA, font_color='000000', bold=True)
    ws.merge_cells(f'A{last}:G{last}')
    for c, col_name in enumerate(['NT_S1', 'S1', 'NT_S2', 'S2', 'Finas', 'Vcc'], 8):
        total = df[col_name].sum()
        _data_cell(ws, last, c, round(total, 6), fmt=fmt6, bg=COR_CINZA, bold=True)

    _autofit(ws)
    # Ajuste fino de colunas conhecidas
    ws.column_dimensions['A'].width = 10
    ws.column_dimensions['B'].width = 10


def _aba_hipsometria(wb, resultado):
    ws = wb.create_sheet("Hipsometria")
    hipso_df = resultado.get('hipso_df', pd.DataFrame())
    mod      = resultado.get('hipso_modelo')

    # Cabeçalhos
    cols_campo = ['Parcela', 'Árvore', 'CAP (cm)', 'h (m)', 'd (cm)']
    cols_trans  = ['d²', '1/h', '1/d', 'ln(h)', 'ln(d)', 'ln(d²)', 'h-1,3', '1/(h-1,3)', 'd/√h']
    cols_mod    = ['Modelo', 'b0', 'b1', 'R²']

    all_headers = cols_campo + cols_trans + [''] + cols_mod
    for c, h in enumerate(all_headers, 1):
        bg = COR_HEADER if h else COR_BRANCO
        _header_style(ws, 1, c, h, bg=bg if h else COR_BRANCO,
                      font_color='FFFFFF' if h else 'FFFFFF')

    ws.row_dimensions[1].height = 28
    ws.freeze_panes = 'A2'

    # Dados
    modelos_info = [
        ('h = b0 + b1·ln(d)',    mod['b0'] if mod else '', mod['b1'] if mod else '', mod['r2'] if mod else ''),
        ('h = b0 + b1·d²',      '', '', ''),
        ('h = b0 + b1·(1/d)',   '', '', ''),
        ('ln(h) = b0 + b1·ln(d)', '', '', ''),
    ]

    fmt6 = '#,##0.000000'
    for i, row in hipso_df.iterrows():
        r   = i + 2
        bg  = COR_LINHA_ALT if i % 2 == 0 else COR_BRANCO
        vals = [row.get('parcela'), row.get('arvore'), row.get('cap_cm'),
                row.get('h_m'),     row.get('DAP')]
        for c, v in enumerate(vals, 1):
            _data_cell(ws, r, c, v, fmt='0.0000' if c >= 3 else None, bg=bg,
                       halign='center' if c <= 2 else 'right')
        trans_keys = ['d²', '1/h', '1/d', 'ln(h)', 'ln(d)', 'ln(d²)', 'h-1,3', '1/(h-1,3)', 'd/√h']
        for j, k in enumerate(trans_keys, 6):
            _data_cell(ws, r, j, row.get(k), fmt='0.000000', bg=bg)

        # Modelos (primeiras 4 linhas)
        if i < len(modelos_info):
            mname, mb0, mb1, mr2 = modelos_info[i]
            _data_cell(ws, r, 16, mname, halign='left', bg=bg)
            _data_cell(ws, r, 17, mb0,   fmt='0.0000',  bg=bg)
            _data_cell(ws, r, 18, mb1,   fmt='0.0000',  bg=bg)
            _data_cell(ws, r, 19, mr2,   fmt='0.0000',  bg=bg)

    # Destaca modelo selecionado
    if mod:
        for i, (mname, *_) in enumerate(modelos_info):
            if mname == mod['name']:
                r = i + 2
                for c in range(16, 20):
                    ws.cell(row=r, column=c).fill = PatternFill('solid', fgColor=COR_SUBHEAD)

    _autofit(ws)


def _aba_cubagens(wb, resultado):
    ws   = wb.create_sheet("Cubagens")
    params = resultado['params']

    # Tenta recuperar os dados de cubagem originais; se não houver, avisa
    cubagens_src = resultado.get('_cubagens_src')

    headers = ['Árvore', 'h (m)', 'ci (cm)', 'di (cm)', 'y = di/dDAP', 'x = hi/h']
    bg_y = "EF9A9A"  # coluna y
    bg_x = "90CAF9"  # coluna x
    special_bgs = [COR_HEADER] * 4 + [bg_y, bg_x]
    for c, (h, sbg) in enumerate(zip(headers, special_bgs), 1):
        _header_style(ws, 1, c, h, bg=sbg)
    ws.merge_cells('E1:E1')
    ws.merge_cells('F1:F1')
    _header_style(ws, 1, 5, 'y = di/dDAP', bg=bg_y)
    _header_style(ws, 1, 6, 'x = hi/h',    bg=bg_x)
    ws.row_dimensions[1].height = 24

    if cubagens_src is not None and len(cubagens_src) > 0:
        # Mapa arvore → (DAP, h_est) — usa a primeira ocorrência se houver duplicatas
        arv_lookup = (resultado['arvores'][['arvore', 'DAP', 'h_est']]
                      .drop_duplicates(subset='arvore')
                      .set_index('arvore'))
        for i, row in cubagens_src.iterrows():
            r   = i + 2
            bg  = COR_LINHA_ALT if i % 2 == 0 else COR_BRANCO
            arv = row.get('arvore')
            h_s = row.get('h_m', 0)
            ci  = row.get('ci_cm', 0)
            try:
                ci_f = float(ci)
                di   = ci_f / math.pi if ci_f else None
            except (TypeError, ValueError):
                di = None
            dap_arv = _scalar(arv_lookup.loc[arv, 'DAP'])  if arv in arv_lookup.index else None
            htot    = _scalar(arv_lookup.loc[arv, 'h_est']) if arv in arv_lookup.index else None
            try:
                y = (di / float(dap_arv)) if (di and dap_arv is not None) else None
                x = (float(h_s) / float(htot)) if (h_s is not None and htot) else None
            except (TypeError, ValueError, ZeroDivisionError):
                y, x = None, None
            _data_cell(ws, r, 1, arv,  halign='center', bg=bg)
            _data_cell(ws, r, 2, h_s,  fmt='0.000', bg=bg)
            _data_cell(ws, r, 3, ci,   fmt='0.000', bg=bg)
            _data_cell(ws, r, 4, di,   fmt='0.000000', bg=bg)
            _data_cell(ws, r, 5, y,    fmt='0.000000', bg=bg)
            _data_cell(ws, r, 6, x,    fmt='0.000000', bg=bg)
    else:
        ws.cell(row=2, column=1,
                value='(dados de cubagem não fornecidos)').font = Font(italic=True, color='888888')

    _autofit(ws)


def _aba_sortimentos(wb, resultado):
    ws  = wb.create_sheet("Sortimentos")
    df  = resultado['arvores']
    b   = resultado['taper_coefs']
    params = resultado['params']
    s1_dpf  = params.get('s1_dpf', 13.0)
    s1_comp = params.get('s1_comp', 2.3)
    s2_dpf  = params.get('s2_dpf', 8.0)
    s2_comp = params.get('s2_comp', 3.3)

    # Bloco de coeficientes (canto superior esquerdo)
    ws.cell(row=2, column=2, value='Coeficientes').font = Font(bold=True, name='Calibri')
    ws.cell(row=3, column=2, value='Produtos').font     = Font(bold=True, name='Calibri')
    coef_labels = ['b0', 'b1', 'b2', 'b3', 'b4', 'b5']
    for i, (lbl, val) in enumerate(zip(coef_labels, b), 2):
        ws.cell(row=i+1, column=2, value=lbl)
        ws.cell(row=i+1, column=3, value=val).number_format = '0.0000'

    ws.cell(row=3, column=7, value='Sort.')
    ws.cell(row=3, column=8, value='dpf (cm)')
    ws.cell(row=3, column=9, value='Comp. (m)')
    ws.cell(row=4, column=7, value='S1').font = Font(bold=True)
    ws.cell(row=4, column=8, value=s1_dpf)
    ws.cell(row=4, column=9, value=s1_comp)
    ws.cell(row=5, column=7, value='S2').font = Font(bold=True)
    ws.cell(row=5, column=8, value=s2_dpf)
    ws.cell(row=5, column=9, value=s2_comp)

    # Cabeçalho da tabela de dados
    R = 12
    data_headers = ['Parcela', 'Árvore', 'DAP (cm)', 'h (m)',
                    "b'0", "b'1", "b'2", "b'3", "b'4", "b'5",
                    'NT-S1', 'S1 (m³)', 'NT-S2', 'S2 (m³)', 'Finas (m³)', 'Vcc (m³)']
    for c, h in enumerate(data_headers, 1):
        _header_style(ws, R, c, h)
    ws.row_dimensions[R].height = 28
    ws.freeze_panes = f'A{R+1}'

    fmt6 = '#,##0.000000'
    for i, row in df.iterrows():
        r  = i + R + 1
        bg = COR_LINHA_ALT if i % 2 == 0 else COR_BRANCO
        dap   = row.get('DAP', 0.0)
        h_est = row.get('h_est') or 0.0
        # b'n = bn / htotal^n
        bp = [b[n] / (h_est ** n) if h_est > 0 and n > 0 else b[n] for n in range(6)]
        _data_cell(ws, r,  1, row.get('parcela'),  halign='center', bg=bg)
        _data_cell(ws, r,  2, row.get('arvore'),   halign='center', bg=bg)
        _data_cell(ws, r,  3, dap,                 fmt='0.0000',    bg=bg)
        _data_cell(ws, r,  4, h_est,               fmt='0.0000',    bg=bg)
        for n, bpn in enumerate(bp, 5):
            _data_cell(ws, r, n, bpn, fmt='0.000000', bg=bg)
        _data_cell(ws, r, 11, row.get('NT_S1'), halign='center', bg=bg)
        _data_cell(ws, r, 12, row.get('S1'),    fmt=fmt6, bg=bg)
        _data_cell(ws, r, 13, row.get('NT_S2'), halign='center', bg=bg)
        _data_cell(ws, r, 14, row.get('S2'),    fmt=fmt6, bg=bg)
        _data_cell(ws, r, 15, row.get('Finas'), fmt=fmt6, bg=bg)
        _data_cell(ws, r, 16, row.get('Vcc'),   fmt=fmt6, bg=bg)

    _autofit(ws)


def _aba_resumo(wb, resultado):
    ws  = wb.create_sheet("Resumo")
    resumo = resultado['resumo']
    glob   = resultado['global']
    hipso  = resultado.get('hipso_modelo')
    b      = resultado['taper_coefs']
    params = resultado['params']

    # Título
    ws.merge_cells('A1:I1')
    cell = ws['A1']
    cell.value     = 'RESUMO DO INVENTÁRIO FLORESTAL'
    cell.font      = Font(bold=True, size=14, color='FFFFFF', name='Calibri')
    cell.fill      = PatternFill('solid', fgColor=COR_HEADER)
    cell.alignment = Alignment(horizontal='center', vertical='center')
    ws.row_dimensions[1].height = 32

    # Parâmetros usados
    ws.cell(row=3, column=1, value='PARÂMETROS DE PROCESSAMENTO').font = Font(bold=True)
    info_rows = [
        ('Área da parcela (m²)',    params.get('area_parcela', 400)),
        ('Altura do toco (m)',       params.get('h_toco', 0.1)),
        ('S1 – dpf mín (cm)',        params.get('s1_dpf', 13.0)),
        ('S1 – comprimento (m)',     params.get('s1_comp', 2.3)),
        ('S2 – dpf mín (cm)',        params.get('s2_dpf', 8.0)),
        ('S2 – comprimento (m)',     params.get('s2_comp', 3.3)),
        ('Modelo hipsométrico',      hipso['name'] if hipso else 'N/A'),
        ('Modelo hipsométrico R²',   f"{hipso['r2']:.4f}" if hipso else 'N/A'),
        ('Coefs. taper [b0..b5]',   ', '.join(f'{v:.4f}' for v in b)),
    ]
    for i, (k, v) in enumerate(info_rows, 4):
        ws.cell(row=i, column=1, value=k).font  = Font(bold=True, name='Calibri', size=10)
        ws.cell(row=i, column=2, value=v).font  = Font(name='Calibri', size=10)

    # Tabela resumo por parcela
    r_start = 15
    ws.merge_cells(f'A{r_start-1}:I{r_start-1}')
    cell2 = ws.cell(row=r_start-1, column=1, value='RESUMO POR PARCELA')
    cell2.font      = Font(bold=True, size=11, color='FFFFFF')
    cell2.fill      = PatternFill('solid', fgColor="1B5E20")
    cell2.alignment = Alignment(horizontal='center')
    ws.row_dimensions[r_start-1].height = 22

    for c, col_name in enumerate(resumo.columns, 1):
        _header_style(ws, r_start, c, col_name)
    ws.row_dimensions[r_start].height = 30

    fmt_map = {
        'G (m²/ha)':       '0.0000',
        'DAP médio (cm)':  '0.00',
        'h médio (m)':     '0.00',
        'V S1 (m³/ha)':    '0.0000',
        'V S2 (m³/ha)':    '0.0000',
        'V Finas (m³/ha)': '0.0000',
        'V Total (m³/ha)': '0.0000',
    }
    for i, row in resumo.iterrows():
        r  = r_start + i + 1
        bg = COR_LINHA_ALT if i % 2 == 0 else COR_BRANCO
        for c, col_name in enumerate(resumo.columns, 1):
            fmt = fmt_map.get(col_name)
            ha  = 'center' if col_name == 'Parcela' else 'right'
            _data_cell(ws, r, c, row[col_name], fmt=fmt, bg=bg, halign=ha)

    # Linha de totais / médias
    r_tot = r_start + len(resumo) + 2
    _header_style(ws, r_tot, 1, 'MÉDIA GLOBAL', bg=COR_HEADER)
    ws.merge_cells(f'A{r_tot}:A{r_tot}')
    glob_vals = [
        glob.get('N árvores total', ''),
        glob.get('G média (m²/ha)', ''),
        glob.get('DAP médio (cm)', ''),
        glob.get('h médio (m)', ''),
        glob.get('V S1 médio (m³/ha)', ''),
        glob.get('V S2 médio (m³/ha)', ''),
        glob.get('V Finas médio (m³/ha)', ''),
        glob.get('V Total médio (m³/ha)', ''),
    ]
    for c, v in enumerate(glob_vals, 2):
        _data_cell(ws, r_tot, c, v, bg=COR_SUBHEAD, bold=True)

    _autofit(ws)
    ws.column_dimensions['A'].width = 22
    ws.column_dimensions['I'].width = 16


# ──────────────────────────────────────────────
# Exportação DOCX
# ──────────────────────────────────────────────

def exportar_docx(resultado: dict, caminho: str) -> None:
    """Gera relatório técnico em formato .docx."""
    if not DOCX_OK:
        raise ImportError("Biblioteca python-docx não instalada. Execute: pip install python-docx")

    doc  = Document()
    glob = resultado['global']
    resumo = resultado['resumo']
    hipso  = resultado.get('hipso_modelo')
    b      = resultado['taper_coefs']
    params = resultado['params']

    # ── Configuração de página ─────────────────
    from docx.oxml.ns import qn
    from docx.oxml   import OxmlElement
    section = doc.sections[0]
    section.page_width  = Cm(21.0)
    section.page_height = Cm(29.7)
    section.left_margin = section.right_margin = Cm(2.5)
    section.top_margin  = section.bottom_margin = Cm(2.0)

    # ── Cabeçalho ─────────────────────────────
    header = doc.sections[0].header
    hp = header.paragraphs[0]
    hp.alignment = WD_ALIGN_PARAGRAPH.RIGHT
    hp.add_run('Relatório de Inventário Florestal').font.size = Pt(9)

    # ── Rodapé ────────────────────────────────
    footer = doc.sections[0].footer
    fp = footer.paragraphs[0]
    fp.alignment = WD_ALIGN_PARAGRAPH.CENTER
    frun = fp.add_run('Página ')
    frun.font.size = Pt(9)

    # ── Título ─────────────────────────────────
    title = doc.add_heading('RELATÓRIO DE INVENTÁRIO FLORESTAL', level=0)
    title.alignment = WD_ALIGN_PARAGRAPH.CENTER
    for run in title.runs:
        run.font.color.rgb = RGBColor(0x2E, 0x7D, 0x32)

    doc.add_paragraph()

    # Data
    p_data = doc.add_paragraph()
    p_data.alignment = WD_ALIGN_PARAGRAPH.RIGHT
    run_data = p_data.add_run(f'Data: {datetime.date.today().strftime("%d/%m/%Y")}')
    run_data.font.size = Pt(10)
    run_data.italic    = True

    doc.add_paragraph()

    # ── 1. Informações gerais ──────────────────
    doc.add_heading('1. Informações Gerais', level=1)

    table_info = doc.add_table(rows=1, cols=2)
    table_info.style = 'Table Grid'
    _set_row(table_info.rows[0], ['Parâmetro', 'Valor'], bold=True, bg='2E7D32', fg='FFFFFF')

    info_rows = [
        ('Número de parcelas',          str(glob.get('N parcelas', ''))),
        ('Número total de árvores',      str(glob.get('N árvores total', ''))),
        ('Área de cada parcela (m²)',    str(params.get('area_parcela', 400))),
        ('Altura do toco (m)',           str(params.get('h_toco', 0.1))),
        ('DAP médio geral (cm)',         f"{glob.get('DAP médio (cm)', ''):.2f}"),
        ('Altura média geral (m)',       f"{glob.get('h médio (m)', ''):.2f}"),
        ('Área basal média (m²/ha)',     f"{glob.get('G média (m²/ha)', ''):.4f}"),
    ]
    for i, (k, v) in enumerate(info_rows):
        row = table_info.add_row()
        _set_row(row, [k, v], bg='F1F8E9' if i % 2 == 0 else 'FFFFFF')

    doc.add_paragraph()

    # ── 2. Sortimentos configurados ────────────
    doc.add_heading('2. Definição dos Sortimentos', level=1)

    t_sort = doc.add_table(rows=1, cols=4)
    t_sort.style = 'Table Grid'
    _set_row(t_sort.rows[0], ['Sortimento', 'Diâm. ponta fina mín. (cm)',
                               'Comprimento da seção (m)', 'Descrição'], bold=True,
             bg='2E7D32', fg='FFFFFF')
    _set_row(t_sort.add_row(), ['S1 – Tora',
                                str(params.get('s1_dpf', 13.0)),
                                str(params.get('s1_comp', 2.3)),
                                'Madeira serrada / laminação'])
    _set_row(t_sort.add_row(), ['S2 – Torete',
                                str(params.get('s2_dpf', 8.0)),
                                str(params.get('s2_comp', 3.3)),
                                'Celulose / energia'])
    _set_row(t_sort.add_row(), ['Finas', '< S2 dpf', '—', 'Resíduos / energia'])

    doc.add_paragraph()

    # ── 3. Modelo hipsométrico ─────────────────
    doc.add_heading('3. Modelo Hipsométrico', level=1)
    if hipso:
        doc.add_paragraph(
            f"Modelo selecionado: {hipso['name']}\n"
            f"  b0 = {hipso['b0']:.4f}\n"
            f"  b1 = {hipso['b1']:.4f}\n"
            f"  R² = {hipso['r2']:.4f}"
        ).style = 'Normal'
    else:
        doc.add_paragraph('Dados insuficientes para ajuste hipsométrico.')

    doc.add_paragraph()

    # ── 4. Polinômio de afilamento ─────────────
    doc.add_heading('4. Polinômio de Afilamento (5° Grau)', level=1)
    doc.add_paragraph(
        'Equação: y = b0 + b1·x + b2·x² + b3·x³ + b4·x⁴ + b5·x⁵\n'
        '  onde: y = di/dDAP  (diâmetro relativo)  |  x = hi/htotal  (altura relativa)'
    )

    t_tap = doc.add_table(rows=1, cols=7)
    t_tap.style = 'Table Grid'
    _set_row(t_tap.rows[0], ['b0', 'b1', 'b2', 'b3', 'b4', 'b5', 'Fonte'],
             bold=True, bg='2E7D32', fg='FFFFFF')
    fonte = 'Ajustado das cubagens' if not params.get('usar_coefs_padrao', True) else 'Coeficientes configurados'
    _set_row(t_tap.add_row(), [f'{v:.4f}' for v in b] + [fonte])

    doc.add_paragraph()

    # ── 5. Resumo por parcela ──────────────────
    doc.add_heading('5. Resumo por Parcela', level=1)

    n_cols = len(resumo.columns)
    t_res = doc.add_table(rows=1, cols=n_cols)
    t_res.style = 'Table Grid'
    _set_row(t_res.rows[0], list(resumo.columns), bold=True, bg='2E7D32', fg='FFFFFF')
    for i, row in resumo.iterrows():
        vals = []
        for col_name in resumo.columns:
            v = row[col_name]
            if isinstance(v, float):
                vals.append(f'{v:.4f}')
            else:
                vals.append(str(v))
        _set_row(t_res.add_row(), vals, bg='F1F8E9' if i % 2 == 0 else 'FFFFFF')

    doc.add_paragraph()

    # ── 6. Volumes médios por sortimento ───────
    doc.add_heading('6. Volumes Médios por Sortimento (m³/ha)', level=1)

    t_vol = doc.add_table(rows=1, cols=5)
    t_vol.style = 'Table Grid'
    _set_row(t_vol.rows[0], ['', 'S1 (m³/ha)', 'S2 (m³/ha)', 'Finas (m³/ha)', 'Total (m³/ha)'],
             bold=True, bg='2E7D32', fg='FFFFFF')
    _set_row(t_vol.add_row(), [
        'Média',
        f"{glob.get('V S1 médio (m³/ha)', 0):.4f}",
        f"{glob.get('V S2 médio (m³/ha)', 0):.4f}",
        f"{glob.get('V Finas médio (m³/ha)', 0):.4f}",
        f"{glob.get('V Total médio (m³/ha)', 0):.4f}",
    ])

    doc.add_paragraph()

    # ── Notas metodológicas ───────────────────
    doc.add_heading('7. Notas Metodológicas', level=1)
    notas = [
        'O diâmetro à altura do peito (DAP) foi calculado como CAP/π.',
        'A área seccional g (m²) = π·DAP²/40000.',
        'A estimativa de altura foi realizada pelo modelo hipsométrico ajustado '
        'às árvores com altura medida em campo.',
        'O volume com casca (Vcc) foi calculado por integração numérica do '
        'polinômio de afilamento de 5° grau ao longo do fuste.',
        'Os sortimentos são calculados a partir do toco (h_toco) de forma consecutiva: '
        'S1 primeiro, depois S2 no trecho remanescente.',
        'Os volumes por ha foram obtidos multiplicando os volumes por parcela '
        f'pelo fator {10000/params.get("area_parcela",400):.2f} '
        f'(10000/{params.get("area_parcela",400)} m²).',
    ]
    for nota in notas:
        p = doc.add_paragraph(nota, style='List Bullet')
        p.runs[0].font.size = Pt(10)

    doc.save(caminho)


# ── Auxiliares DOCX ───────────────────────────

def _hex_to_rgb(hex_str):
    return RGBColor(int(hex_str[0:2], 16), int(hex_str[2:4], 16), int(hex_str[4:6], 16))


def _set_row(row, values: list[str], bold=False, bg: str | None = None,
             fg: str = '000000'):
    from docx.oxml.ns import qn
    from docx.oxml   import OxmlElement

    for cell, val in zip(row.cells, values):
        cell.text = val
        run       = cell.paragraphs[0].runs[0] if cell.paragraphs[0].runs else cell.paragraphs[0].add_run(val)
        run.bold  = bold
        run.font.size = Pt(9)
        run.font.color.rgb = _hex_to_rgb(fg)
        cell.paragraphs[0].alignment = WD_ALIGN_PARAGRAPH.CENTER

        if bg:
            tc_pr = cell._tc.get_or_add_tcPr()
            shd   = OxmlElement('w:shd')
            shd.set(qn('w:val'),   'clear')
            shd.set(qn('w:color'), 'auto')
            shd.set(qn('w:fill'),  bg)
            tc_pr.append(shd)
