# main.py – Inventário Florestal: Processador de Inventário com Sortimentos
# Interface gráfica Tkinter + lógica de processamento completa

import sys
import os
import threading
import math
import traceback

import tkinter as tk
from tkinter import ttk, filedialog, messagebox, scrolledtext

import pandas as pd
import numpy as np

# ── Adiciona o diretório do script ao path (funciona com PyInstaller também) ─
if getattr(sys, 'frozen', False):
    # Executando como .exe gerado pelo PyInstaller
    _HERE = os.path.dirname(sys.executable)
    _APP  = os.path.join(sys._MEIPASS, 'InventarioFlorestalApp')
else:
    _HERE = os.path.dirname(os.path.abspath(__file__))
    _APP  = _HERE

for _p in (_APP, _HERE):
    if _p not in sys.path:
        sys.path.insert(0, _p)

from processamento import (
    processar_inventario, COEFS_PADRAO,
    dap_de_cap, g_de_dap
)
from exportar import exportar_excel, exportar_docx

# ──────────────────────────────────────────────────────────────────────────────
# Constantes visuais
# ──────────────────────────────────────────────────────────────────────────────
VERDE_ESCURO = "#2E7D32"
VERDE_CLARO  = "#A5D6A7"
VERDE_FUNDO  = "#E8F5E9"
BRANCO       = "#FFFFFF"
CINZA_LIGHT  = "#F5F5F5"
CINZA_TEXTO  = "#424242"
FONTE_NORMAL = ("Segoe UI", 10)
FONTE_TITULO = ("Segoe UI", 11, "bold")
FONTE_MONO   = ("Consolas", 9)


# ──────────────────────────────────────────────────────────────────────────────
# Utilitários de layout
# ──────────────────────────────────────────────────────────────────────────────

def _label(parent, text, bold=False, color=CINZA_TEXTO):
    font = (FONTE_TITULO if bold else FONTE_NORMAL)
    return tk.Label(parent, text=text, font=font, fg=color,
                    bg=parent.cget('bg') if hasattr(parent, 'cget') else BRANCO,
                    anchor='w')


def _btn(parent, text, cmd, width=18, bg=VERDE_ESCURO, fg=BRANCO):
    return tk.Button(parent, text=text, command=cmd, font=FONTE_NORMAL,
                     bg=bg, fg=fg, relief='flat', cursor='hand2',
                     activebackground="#1B5E20", activeforeground=BRANCO,
                     padx=8, pady=4, width=width)


def _entry(parent, textvariable, width=14, justify='left'):
    return ttk.Entry(parent, textvariable=textvariable,
                     width=width, justify=justify, font=FONTE_NORMAL)


def _sep(parent):
    return ttk.Separator(parent, orient='horizontal')


def _frame(parent, bg=BRANCO, relief='flat', bd=0):
    return tk.Frame(parent, bg=bg, relief=relief, bd=bd)


# ──────────────────────────────────────────────────────────────────────────────
# Classe principal
# ──────────────────────────────────────────────────────────────────────────────

class InventarioApp(tk.Tk):

    def __init__(self):
        super().__init__()
        self.title("Inventário Florestal – Processador")
        self.geometry("1050x720")
        self.minsize(900, 600)
        self.configure(bg=VERDE_FUNDO)
        self.resizable(True, True)

        # ── Ícone (ignora se não existir) ───────
        try:
            ico = os.path.join(_HERE, 'icon.ico')
            if os.path.exists(ico):
                self.iconbitmap(ico)
        except Exception:
            pass

        # ── Estado interno ──────────────────────
        self._campo_df    = None
        self._cubagens_df = None
        self._resultado   = None

        # ── Variáveis de parâmetros ─────────────
        self._var_campo    = tk.StringVar()
        self._var_cubagens = tk.StringVar()
        self._var_area     = tk.DoubleVar(value=400.0)
        self._var_toco     = tk.DoubleVar(value=0.0)
        self._var_s1_dpf   = tk.DoubleVar(value=13.0)
        self._var_s1_comp  = tk.DoubleVar(value=2.3)
        self._var_s2_dpf   = tk.DoubleVar(value=8.0)
        self._var_s2_comp  = tk.DoubleVar(value=3.3)
        self._var_hipso    = tk.StringVar(value='auto')
        self._var_padrao   = tk.BooleanVar(value=True)
        self._vars_b       = [tk.StringVar(value=str(c)) for c in COEFS_PADRAO]

        # ── Construção da UI ────────────────────
        self._build_header()
        self._build_notebook()
        self._build_statusbar()

    # ──────────────────────────────────────────────
    # Cabeçalho
    # ──────────────────────────────────────────────

    def _build_header(self):
        hdr = tk.Frame(self, bg=VERDE_ESCURO, height=60)
        hdr.pack(fill='x', side='top')
        hdr.pack_propagate(False)

        tk.Label(hdr, text="🌲  Processador de Inventário Florestal",
                 font=("Segoe UI", 15, "bold"), fg=BRANCO,
                 bg=VERDE_ESCURO).pack(side='left', padx=20, pady=10)

        tk.Label(hdr, text="v1.0 – Pinus com cubagem rigorosa",
                 font=("Segoe UI", 9), fg=VERDE_CLARO,
                 bg=VERDE_ESCURO).pack(side='right', padx=20)

    # ──────────────────────────────────────────────
    # Notebook (abas)
    # ──────────────────────────────────────────────

    def _build_notebook(self):
        style = ttk.Style()
        style.theme_use('clam')
        style.configure('TNotebook',        background=VERDE_FUNDO, borderwidth=0)
        style.configure('TNotebook.Tab',    font=FONTE_NORMAL, padding=[14, 6],
                         background=CINZA_LIGHT, foreground=CINZA_TEXTO)
        style.map('TNotebook.Tab',
                  background=[('selected', VERDE_ESCURO)],
                  foreground=[('selected', BRANCO)])
        style.configure('TProgressbar', troughcolor=CINZA_LIGHT,
                        background=VERDE_ESCURO, thickness=12)

        self._nb = ttk.Notebook(self)
        self._nb.pack(fill='both', expand=True, padx=12, pady=(8, 4))

        self._tab_dados      = _frame(self._nb, bg=BRANCO)
        self._tab_params     = _frame(self._nb, bg=BRANCO)
        self._tab_processar  = _frame(self._nb, bg=BRANCO)
        self._tab_resultados = _frame(self._nb, bg=BRANCO)

        self._nb.add(self._tab_dados,      text="  📂  Dados de Entrada  ")
        self._nb.add(self._tab_params,     text="  ⚙️   Parâmetros  ")
        self._nb.add(self._tab_processar,  text="  ▶  Processar & Exportar  ")
        self._nb.add(self._tab_resultados, text="  📊  Resultados  ")

        self._build_tab_dados()
        self._build_tab_params()
        self._build_tab_processar()
        self._build_tab_resultados()

    # ──────────────────────────────────────────────
    # Aba 1 – Dados de Entrada
    # ──────────────────────────────────────────────

    def _build_tab_dados(self):
        p = self._tab_dados
        p.configure(bg=BRANCO)

        # ── Tabela de campo ─────────────────────
        grp1 = tk.LabelFrame(p, text=" Tabela de Campo ",
                              font=FONTE_TITULO, fg=VERDE_ESCURO,
                              bg=BRANCO, bd=1, relief='groove', padx=10, pady=8)
        grp1.pack(fill='x', padx=16, pady=(16, 6))

        tk.Label(grp1, text="Arquivo (.xlsx):", font=FONTE_NORMAL,
                 bg=BRANCO).grid(row=0, column=0, sticky='w', pady=4)
        _entry(grp1, self._var_campo, width=52).grid(row=0, column=1, padx=6)
        _btn(grp1, "Abrir...",     self._carregar_campo,   width=10).grid(row=0, column=2, padx=4)
        _btn(grp1, "Baixar modelo", self._abrir_modelo_campo,
             width=14, bg="#558B2F").grid(row=0, column=3, padx=4)

        tk.Label(grp1,
                 text=(
                     '   OK  Colunas obrigatorias na aba "DadosCampo":\n'
                     '        Parcela | Arvore | CAP_cm | h_m (opcional - deixe em branco se nao medido)'
                 ),
                 font=("Segoe UI", 9), fg="#555555", bg=BRANCO,
                 justify='left').grid(row=1, column=0, columnspan=4, sticky='w', pady=(2, 0))

        # ── Cubagens (opcional) ─────────────────
        grp2 = tk.LabelFrame(p, text=" Cubagens (opcional – para ajuste do polinômio de afilamento) ",
                              font=FONTE_TITULO, fg=VERDE_ESCURO,
                              bg=BRANCO, bd=1, relief='groove', padx=10, pady=8)
        grp2.pack(fill='x', padx=16, pady=6)

        tk.Label(grp2, text="Arquivo (.xlsx):", font=FONTE_NORMAL,
                 bg=BRANCO).grid(row=0, column=0, sticky='w', pady=4)
        _entry(grp2, self._var_cubagens, width=52).grid(row=0, column=1, padx=6)
        _btn(grp2, "Abrir...", self._carregar_cubagens, width=10).grid(row=0, column=2, padx=4)

        tk.Label(grp2,
                 text=(
                     '   OK  Colunas obrigatorias na aba "Cubagens":\n'
                     '        Arvore | h_m (altura da secao) | ci_cm (circunferencia da secao)'
                 ),
                 font=("Segoe UI", 9), fg="#555555", bg=BRANCO,
                 justify='left').grid(row=1, column=0, columnspan=3, sticky='w', pady=(2, 0))

        # ── Prévia dos dados ────────────────────
        grp3 = tk.LabelFrame(p, text=" Prévia dos Dados Carregados ",
                              font=FONTE_TITULO, fg=VERDE_ESCURO,
                              bg=BRANCO, bd=1, relief='groove', padx=10, pady=8)
        grp3.pack(fill='both', expand=True, padx=16, pady=(6, 12))

        # Notebook interno para campo / cubagens
        self._nb_prev = ttk.Notebook(grp3)
        self._nb_prev.pack(fill='both', expand=True)

        self._prev_campo    = _frame(self._nb_prev, bg=CINZA_LIGHT)
        self._prev_cubagens = _frame(self._nb_prev, bg=CINZA_LIGHT)
        self._nb_prev.add(self._prev_campo,    text="  Campo  ")
        self._nb_prev.add(self._prev_cubagens, text="  Cubagens  ")

        self._tree_campo    = self._build_treeview(self._prev_campo)
        self._tree_cubagens = self._build_treeview(self._prev_cubagens)

    def _build_treeview(self, parent):
        frame = _frame(parent, bg=CINZA_LIGHT)
        frame.pack(fill='both', expand=True, padx=4, pady=4)

        vsb = ttk.Scrollbar(frame, orient='vertical')
        hsb = ttk.Scrollbar(frame, orient='horizontal')

        tv = ttk.Treeview(frame, show='headings',
                          yscrollcommand=vsb.set, xscrollcommand=hsb.set,
                          style='Treeview')
        vsb.config(command=tv.yview)
        hsb.config(command=tv.xview)

        tv.grid(row=0, column=0, sticky='nsew')
        vsb.grid(row=0, column=1, sticky='ns')
        hsb.grid(row=1, column=0, sticky='ew')
        frame.grid_rowconfigure(0, weight=1)
        frame.grid_columnconfigure(0, weight=1)

        style = ttk.Style()
        style.configure('Treeview',          font=FONTE_MONO, rowheight=22)
        style.configure('Treeview.Heading',  font=("Segoe UI", 9, "bold"),
                        background=VERDE_ESCURO, foreground=BRANCO)
        style.map('Treeview', background=[('selected', VERDE_CLARO)])
        return tv

    def _populate_treeview(self, tv, df, max_rows=200):
        tv.delete(*tv.get_children())
        if df is None or len(df) == 0:
            return
        cols = list(df.columns)
        tv.config(columns=cols)
        for c in cols:
            tv.heading(c, text=c)
            tv.column(c,  width=max(80, len(c) * 9), anchor='e')
        for i, row in df.head(max_rows).iterrows():
            tag = 'even' if i % 2 == 0 else 'odd'
            vals = []
            for v in row:
                if isinstance(v, float) and not math.isnan(v):
                    vals.append(f'{v:.4f}')
                elif v is None or (isinstance(v, float) and math.isnan(v)):
                    vals.append('')
                else:
                    vals.append(str(v))
            tv.insert('', 'end', values=vals, tags=(tag,))
        tv.tag_configure('even', background=VERDE_FUNDO)
        tv.tag_configure('odd',  background=BRANCO)

    # ──────────────────────────────────────────────
    # Aba 2 – Parâmetros
    # ──────────────────────────────────────────────

    def _build_tab_params(self):
        p = self._tab_params
        p.configure(bg=BRANCO)

        canvas = tk.Canvas(p, bg=BRANCO, highlightthickness=0)
        vsb    = ttk.Scrollbar(p, orient='vertical', command=canvas.yview)
        canvas.configure(yscrollcommand=vsb.set)
        vsb.pack(side='right', fill='y')
        canvas.pack(side='left', fill='both', expand=True)

        inner = _frame(canvas, bg=BRANCO)
        inner_id = canvas.create_window((0, 0), window=inner, anchor='nw')

        def _on_configure(e):
            canvas.configure(scrollregion=canvas.bbox('all'))
        inner.bind('<Configure>', _on_configure)

        def _on_resize(e):
            canvas.itemconfig(inner_id, width=e.width)
        canvas.bind('<Configure>', _on_resize)

        # Seção: Parcelas
        self._section(inner, "Configuração das Parcelas")
        f1 = _frame(inner, bg=BRANCO)
        f1.pack(fill='x', padx=20, pady=(0, 10))
        self._row_param(f1, "Área de cada parcela (m²):",  self._var_area,   0,
                        tip="Área da unidade amostral — ex.: 400 m² (20×20 m)")
        self._row_param(f1, "Altura do toco (m):",          self._var_toco,   1,
                        tip="Ponto de início do fuste — use 0.0 para base (padrão do modelo)")

        # Seção: Sortimentos
        self._section(inner, "Definição dos Sortimentos")
        f2 = _frame(inner, bg=BRANCO)
        f2.pack(fill='x', padx=20, pady=(0, 10))
        _label(f2, "S1 – Tora:", bold=True).grid(row=0, column=0, sticky='w', pady=6)
        self._row_param(f2, "  dpf mínimo (cm):",   self._var_s1_dpf,  1)
        self._row_param(f2, "  Comprimento (m):",   self._var_s1_comp, 2)
        _label(f2, "S2 – Torete:", bold=True).grid(row=3, column=0, sticky='w', pady=(12, 6))
        self._row_param(f2, "  dpf mínimo (cm):",   self._var_s2_dpf,  4)
        self._row_param(f2, "  Comprimento (m):",   self._var_s2_comp, 5)

        # Seção: Hipsometria
        self._section(inner, "Modelo Hipsométrico")
        f3 = _frame(inner, bg=BRANCO)
        f3.pack(fill='x', padx=20, pady=(0, 10))
        hipso_opts = [
            ('auto', 'Automático (seleciona maior R²)'),
            ('h = b0 + b1·ln(d)',    'h = b0 + b1·ln(d)'),
            ('h = b0 + b1·d²',      'h = b0 + b1·d²'),
            ('h = b0 + b1·(1/d)',   'h = b0 + b1·(1/d)'),
            ('ln(h) = b0 + b1·ln(d)', 'ln(h) = b0 + b1·ln(d)'),
        ]
        for i, (val, lbl) in enumerate(hipso_opts):
            ttk.Radiobutton(f3, text=lbl, variable=self._var_hipso, value=val).grid(
                row=i, column=0, sticky='w', pady=2, padx=10)

        # Seção: Taper
        self._section(inner, "Polinômio de Afilamento (Taper)")
        f4 = _frame(inner, bg=BRANCO)
        f4.pack(fill='x', padx=20, pady=(0, 10))

        ttk.Radiobutton(f4, text="Usar coeficientes configurados abaixo:",
                        variable=self._var_padrao, value=True,
                        command=self._toggle_coefs).grid(row=0, column=0, sticky='w', pady=2, padx=10)
        ttk.Radiobutton(f4, text="Ajustar a partir dos dados de cubagem carregados",
                        variable=self._var_padrao, value=False,
                        command=self._toggle_coefs).grid(row=1, column=0, sticky='w', pady=2, padx=10)

        self._frame_coefs = _frame(f4, bg=VERDE_FUNDO)
        self._frame_coefs.grid(row=2, column=0, sticky='ew', padx=10, pady=8)

        labels_b = ['b0', 'b1', 'b2', 'b3', 'b4', 'b5']
        self._entries_b = []
        for i, (lbl, var) in enumerate(zip(labels_b, self._vars_b)):
            tk.Label(self._frame_coefs, text=f" {lbl}:", font=FONTE_NORMAL,
                     bg=VERDE_FUNDO, width=4, anchor='e').grid(row=i//3, column=(i%3)*2,
                                                                padx=(10, 2), pady=4)
            e = _entry(self._frame_coefs, var, width=12, justify='right')
            e.grid(row=i//3, column=(i%3)*2+1, padx=(0, 10), pady=4)
            self._entries_b.append(e)

        _btn(f4, "Restaurar padrão", self._restaurar_coefs_padrao,
             width=16, bg="#558B2F").grid(row=3, column=0, sticky='w', padx=10, pady=6)

    def _section(self, parent, title):
        f = _frame(parent, bg=VERDE_ESCURO)
        f.pack(fill='x', padx=12, pady=(14, 4))
        tk.Label(f, text=f"  {title}", font=FONTE_TITULO,
                 fg=BRANCO, bg=VERDE_ESCURO, height=2).pack(side='left', padx=4)

    def _row_param(self, parent, label, var, row, tip=None):
        tk.Label(parent, text=label, font=FONTE_NORMAL, bg=BRANCO,
                 anchor='w').grid(row=row, column=0, sticky='w', pady=4, padx=10)
        e = _entry(parent, var, width=12, justify='right')
        e.grid(row=row, column=1, padx=(0, 10), pady=4)
        if tip:
            tk.Label(parent, text=tip, font=("Segoe UI", 8),
                     fg="#888888", bg=BRANCO).grid(row=row, column=2, sticky='w', padx=4)

    def _toggle_coefs(self):
        state = 'normal' if self._var_padrao.get() else 'disabled'
        for e in self._entries_b:
            e.configure(state=state)

    def _restaurar_coefs_padrao(self):
        for var, val in zip(self._vars_b, COEFS_PADRAO):
            var.set(str(val))

    # ──────────────────────────────────────────────
    # Aba 3 – Processar & Exportar
    # ──────────────────────────────────────────────

    def _build_tab_processar(self):
        p = self._tab_processar
        p.configure(bg=BRANCO)

        # Barra de ações
        act = _frame(p, bg=VERDE_FUNDO)
        act.pack(fill='x', padx=16, pady=16)

        _btn(act, "▶  PROCESSAR", self._processar, width=20,
             bg=VERDE_ESCURO).pack(side='left', padx=8)
        _btn(act, "📊  Exportar Excel (.xlsx)", self._exportar_excel, width=24,
             bg="#1565C0").pack(side='left', padx=8)
        _btn(act, "📄  Exportar Relatório (.docx)", self._exportar_docx, width=26,
             bg="#4527A0").pack(side='left', padx=8)

        # Barra de progresso
        self._progress = ttk.Progressbar(p, orient='horizontal',
                                         mode='indeterminate', length=400)
        self._progress.pack(pady=(0, 8), padx=16, fill='x')

        # Log
        log_frame = tk.LabelFrame(p, text=" Log de Processamento ",
                                  font=FONTE_TITULO, fg=VERDE_ESCURO,
                                  bg=BRANCO, bd=1, relief='groove')
        log_frame.pack(fill='both', expand=True, padx=16, pady=(0, 16))

        self._log = scrolledtext.ScrolledText(log_frame, font=FONTE_MONO,
                                              bg="#1E1E1E", fg="#D4D4D4",
                                              insertbackground=BRANCO,
                                              relief='flat', state='disabled',
                                              height=20, wrap='word')
        self._log.pack(fill='both', expand=True, padx=4, pady=4)

        # Tags de cor para o log
        self._log.tag_config('ok',    foreground='#4EC9B0')
        self._log.tag_config('warn',  foreground='#CE9178')
        self._log.tag_config('error', foreground='#F44747')
        self._log.tag_config('info',  foreground='#9CDCFE')
        self._log.tag_config('sep',   foreground='#569CD6')

    def _log_write(self, text, tag='info'):
        self._log.configure(state='normal')
        self._log.insert('end', text + '\n', tag)
        self._log.see('end')
        self._log.configure(state='disabled')

    def _log_clear(self):
        self._log.configure(state='normal')
        self._log.delete('1.0', 'end')
        self._log.configure(state='disabled')

    # ──────────────────────────────────────────────
    # Aba 4 – Resultados
    # ──────────────────────────────────────────────

    def _build_tab_resultados(self):
        p = self._tab_resultados
        p.configure(bg=BRANCO)

        # Cards de estatísticas globais
        self._cards_frame = _frame(p, bg=VERDE_FUNDO)
        self._cards_frame.pack(fill='x', padx=16, pady=16)

        # Tabela de resumo por parcela
        grp = tk.LabelFrame(p, text=" Resumo por Parcela ",
                             font=FONTE_TITULO, fg=VERDE_ESCURO,
                             bg=BRANCO, bd=1, relief='groove', padx=8, pady=8)
        grp.pack(fill='both', expand=True, padx=16, pady=(0, 16))

        self._tree_resumo = self._build_treeview(grp)

    def _update_resultados(self):
        if self._resultado is None:
            return

        # Limpa cards antigos
        for w in self._cards_frame.winfo_children():
            w.destroy()

        glob = self._resultado['global']

        cards = [
            ("Parcelas",          str(glob.get('N parcelas', '–')),          "#1B5E20"),
            ("Árvores",           str(glob.get('N árvores total', '–')),      "#1565C0"),
            ("DAP médio (cm)",    f"{glob.get('DAP médio (cm)', 0):.2f}",     "#4527A0"),
            ("h médio (m)",       f"{glob.get('h médio (m)', 0):.2f}",        "#E65100"),
            ("G média (m²/ha)",   f"{glob.get('G média (m²/ha)', 0):.4f}",   "#880E4F"),
            ("V Total (m³/ha)",   f"{glob.get('V Total médio (m³/ha)', 0):.4f}", "#006064"),
        ]
        for title, value, color in cards:
            card = tk.Frame(self._cards_frame, bg=color, width=140, height=72,
                            relief='flat', bd=0)
            card.pack(side='left', padx=6, pady=4)
            card.pack_propagate(False)
            tk.Label(card, text=value, font=("Segoe UI", 15, "bold"),
                     fg=BRANCO, bg=color).pack(expand=True)
            tk.Label(card, text=title, font=("Segoe UI", 8),
                     fg="#CCCCCC", bg=color).pack(side='bottom', pady=4)

        # Popula tabela de resumo
        self._populate_treeview(self._tree_resumo, self._resultado['resumo'])

    # ──────────────────────────────────────────────
    # Status bar
    # ──────────────────────────────────────────────

    def _build_statusbar(self):
        sb = _frame(self, bg=CINZA_LIGHT, relief='sunken', bd=1)
        sb.pack(fill='x', side='bottom')
        self._status_var = tk.StringVar(value="Pronto. Carregue os dados de campo para começar.")
        tk.Label(sb, textvariable=self._status_var,
                 font=("Segoe UI", 9), fg=CINZA_TEXTO,
                 bg=CINZA_LIGHT, anchor='w').pack(side='left', padx=10, pady=3)

    def _status(self, msg):
        self._status_var.set(msg)

    # ──────────────────────────────────────────────
    # Ações de arquivo
    # ──────────────────────────────────────────────

    def _carregar_campo(self):
        path = filedialog.askopenfilename(
            title="Selecione a tabela de campo",
            filetypes=[("Excel", "*.xlsx *.xls"), ("Todos", "*.*")])
        if not path:
            return
        try:
            df = self._ler_campo(path)
            self._campo_df = df
            self._var_campo.set(path)
            self._populate_treeview(self._tree_campo, df)
            self._status(f"Tabela de campo carregada: {len(df)} árvores em "
                         f"{df['parcela'].nunique()} parcelas.")
            self._log_write(f"✔  Campo carregado: {path}", 'ok')
        except Exception as exc:
            messagebox.showerror("Erro ao carregar", str(exc))
            self._log_write(f"✗  Erro: {exc}", 'error')

    def _detectar_linha_header(self, xl, sheet: str, keywords: list,
                               max_scan: int = 10, min_matches: int = 2) -> int:
        """
        Varre as primeiras linhas e retorna o índice da linha onde ao menos
        min_matches palavras-chave aparecem como palavras completas (não substring).
        """
        raw = pd.read_excel(xl, sheet_name=sheet, header=None, nrows=max_scan)
        best_row, best_count = 0, 0
        for i, row in raw.iterrows():
            # Normaliza cada célula: minúsculo, sem espaços extras
            row_vals = [str(v).lower().strip().replace(' ', '_') for v in row if pd.notna(v)]
            matches = 0
            for kw in keywords:
                # Exige match exato de palavra (a célula inteira ou começa com kw)
                if any(v == kw or v.startswith(kw + '_') or v.startswith(kw + ' ') for v in row_vals):
                    matches += 1
            if matches > best_count:
                best_count = matches
                best_row = i
            if matches >= min_matches:
                return i
        return best_row

    def _ler_campo(self, path: str) -> pd.DataFrame:
        """Lê a tabela de campo, normalizando nomes de colunas."""
        xl = pd.ExcelFile(path)
        sheet = 'DadosCampo' if 'DadosCampo' in xl.sheet_names else xl.sheet_names[0]

        # Detecta a linha do cabeçalho: procura a linha que contém 'parcela'/'cap' etc.
        header_row = self._detectar_linha_header(xl, sheet,
                                                  keywords=['parcela', 'arvore', 'cap'])
        df = pd.read_excel(xl, sheet_name=sheet, header=header_row)
        df.columns = [str(c).strip() for c in df.columns]

        # Remove linhas de subtítulo (ex: "(inteiro)", "(cm)")
        df = df[~df.iloc[:, 0].astype(str).str.startswith('(')]

        # Mapeamento de nomes alternativos → padrão interno
        rename = {}
        for col in df.columns:
            lc = col.lower().replace(' ', '_').replace('(', '').replace(')', '').strip()
            if 'parcela' in lc:
                rename[col] = 'parcela'
            elif 'arvore' in lc or 'arvore' in lc or 'tree' in lc or lc == 'arvore':
                rename[col] = 'arvore'
            elif lc.startswith('cap'):
                rename[col] = 'cap_cm'
            elif lc in ('h', 'h_m', 'altura', 'height', 'h_m') or lc.startswith('h_'):
                rename[col] = 'h_m'
        df = df.rename(columns=rename)

        for req in ('parcela', 'arvore', 'cap_cm'):
            if req not in df.columns:
                raise ValueError(f"Coluna obrigatória ausente: '{req}'\n"
                                 f"Colunas encontradas: {list(df.columns)}")
        df = df.dropna(subset=['parcela', 'arvore', 'cap_cm'])
        df['cap_cm'] = pd.to_numeric(df['cap_cm'], errors='coerce')
        df = df[df['cap_cm'].notna() & (df['cap_cm'] > 0)]
        if 'h_m' not in df.columns:
            df['h_m'] = None
        else:
            df['h_m'] = pd.to_numeric(df['h_m'], errors='coerce')
        df = df.reset_index(drop=True)
        return df

    def _carregar_cubagens(self):
        path = filedialog.askopenfilename(
            title="Selecione o arquivo de cubagens",
            filetypes=[("Excel", "*.xlsx *.xls"), ("Todos", "*.*")])
        if not path:
            return
        try:
            df = self._ler_cubagens(path)
            self._cubagens_df = df
            self._var_cubagens.set(path)
            self._populate_treeview(self._tree_cubagens, df)
            self._status(f"Cubagens carregadas: {len(df)} seções.")
            self._log_write(f"✔  Cubagens carregadas: {path}", 'ok')
        except Exception as exc:
            messagebox.showerror("Erro ao carregar cubagens", str(exc))
            self._log_write(f"✗  Erro: {exc}", 'error')

    def _ler_cubagens(self, path: str) -> pd.DataFrame:
        xl = pd.ExcelFile(path)
        sheet = 'Cubagens' if 'Cubagens' in xl.sheet_names else xl.sheet_names[0]

        header_row = self._detectar_linha_header(xl, sheet,
                                                  keywords=['arvore', 'ci_cm', 'h_m'])
        df = pd.read_excel(xl, sheet_name=sheet, header=header_row)
        df.columns = [str(c).strip() for c in df.columns]

        # Remove linhas de subtítulo
        df = df[~df.iloc[:, 0].astype(str).str.startswith(('(', 'Ref'))]

        rename = {}
        for col in df.columns:
            lc = col.lower().replace(' ', '_').replace('(', '').replace(')', '').strip()
            if 'arvore' in lc or 'arvore' in lc or 'tree' in lc:
                rename[col] = 'arvore'
            elif lc in ('h', 'h_m', 'hi', 'altura', 'h_secao'):
                rename[col] = 'h_m'
            elif lc.startswith('ci') or 'circunferencia' in lc or 'circ' in lc:
                rename[col] = 'ci_cm'
        df = df.rename(columns=rename)

        for req in ('arvore', 'h_m', 'ci_cm'):
            if req not in df.columns:
                raise ValueError(f"Coluna obrigatória ausente nas cubagens: '{req}'\n"
                                 f"Colunas encontradas: {list(df.columns)}")
        df = df.dropna(subset=['arvore', 'h_m', 'ci_cm'])
        df['h_m']   = pd.to_numeric(df['h_m'],   errors='coerce')
        df['ci_cm'] = pd.to_numeric(df['ci_cm'], errors='coerce')
        df = df[df['ci_cm'].notna() & (df['ci_cm'] > 0)]
        return df.reset_index(drop=True)

    def _abrir_modelo_campo(self):
        """Abre o arquivo de modelo campo para que o usuário o salve/preencha."""
        # Procura em várias localizações (fonte, exe, pasta pai)
        candidatos = [
            os.path.join(_HERE, 'tabela_campo_modelo.xlsx'),
            os.path.join(os.path.dirname(_HERE), 'tabela_campo_modelo.xlsx'),
            os.path.join(_APP, '..', 'tabela_campo_modelo.xlsx'),
        ]
        modelo = next((p for p in candidatos if os.path.exists(p)), None)
        if not modelo or not os.path.exists(modelo):
            messagebox.showinfo("Modelo", "Arquivo 'tabela_campo_modelo.xlsx' não encontrado. "
                                "Ele deve ter sido gerado na instalação.")
            return
        try:
            os.startfile(modelo)
        except Exception as exc:
            messagebox.showerror("Erro", str(exc))

    # ──────────────────────────────────────────────
    # Coleta de parâmetros
    # ──────────────────────────────────────────────

    def _get_params(self) -> dict:
        try:
            b_vals = [float(v.get()) for v in self._vars_b]
        except ValueError:
            messagebox.showerror("Parâmetros", "Coeficientes de taper inválidos.")
            return None
        return {
            'area_parcela':    self._var_area.get(),
            'h_toco':          self._var_toco.get(),
            's1_dpf':          self._var_s1_dpf.get(),
            's1_comp':         self._var_s1_comp.get(),
            's2_dpf':          self._var_s2_dpf.get(),
            's2_comp':         self._var_s2_comp.get(),
            'modelo_hipso':    self._var_hipso.get(),
            'usar_coefs_padrao': self._var_padrao.get(),
            'coefs_manual':    b_vals,
        }

    # ──────────────────────────────────────────────
    # Processamento
    # ──────────────────────────────────────────────

    def _processar(self):
        if self._campo_df is None:
            messagebox.showwarning("Dados ausentes",
                                   "Carregue a tabela de campo antes de processar.")
            return

        params = self._get_params()
        if params is None:
            return

        self._log_clear()
        self._log_write("═" * 55, 'sep')
        self._log_write("  INICIANDO PROCESSAMENTO", 'sep')
        self._log_write("═" * 55, 'sep')
        self._status("Processando...")
        self._progress.start(10)
        self._resultado = None

        def _run():
            try:
                res = processar_inventario(
                    self._campo_df,
                    self._cubagens_df,
                    params
                )
                # Guarda referência aos dados de cubagem para exportação
                res['_cubagens_src'] = self._cubagens_df
                self._resultado = res
                self.after(0, self._pos_processamento, None)
            except Exception as exc:
                self.after(0, self._pos_processamento, exc)

        threading.Thread(target=_run, daemon=True).start()

    def _pos_processamento(self, exc):
        self._progress.stop()
        if exc:
            self._log_write(f"✗  Erro durante processamento:\n{traceback.format_exc()}", 'error')
            self._status("Erro no processamento.")
            messagebox.showerror("Erro", str(exc))
            return

        log_txt = self._resultado.get('log', '')
        for linha in log_txt.splitlines():
            tag = 'ok' if linha.startswith('✔') else ('warn' if linha.startswith('⚠') else 'info')
            if linha.startswith('─') or linha.startswith('═'):
                tag = 'sep'
            self._log_write(linha, tag)

        self._status("Processamento concluído. Use os botões acima para exportar.")
        self._update_resultados()
        self._nb.select(self._tab_resultados)

    # ──────────────────────────────────────────────
    # Exportação
    # ──────────────────────────────────────────────

    def _exportar_excel(self):
        if self._resultado is None:
            messagebox.showwarning("Sem dados", "Execute o processamento primeiro.")
            return
        path = filedialog.asksaveasfilename(
            title="Salvar planilha Excel",
            defaultextension='.xlsx',
            filetypes=[("Excel", "*.xlsx")],
            initialfile="ProcessamentoInventario_Resultado.xlsx")
        if not path:
            return
        try:
            self._status("Exportando Excel...")
            exportar_excel(self._resultado, path)
            self._status(f"Excel exportado: {path}")
            self._log_write(f"✔  Excel salvo: {path}", 'ok')
            if messagebox.askyesno("Exportação concluída",
                                   f"Planilha salva!\n\n{path}\n\nDeseja abrir agora?"):
                os.startfile(path)
        except Exception as exc:
            messagebox.showerror("Erro ao exportar", str(exc))
            self._log_write(f"✗  Erro Excel: {exc}", 'error')

    def _exportar_docx(self):
        if self._resultado is None:
            messagebox.showwarning("Sem dados", "Execute o processamento primeiro.")
            return
        path = filedialog.asksaveasfilename(
            title="Salvar relatório Word",
            defaultextension='.docx',
            filetypes=[("Word", "*.docx")],
            initialfile="Relatorio_InventarioFlorestal.docx")
        if not path:
            return
        try:
            self._status("Exportando relatório DOCX...")
            exportar_docx(self._resultado, path)
            self._status(f"Relatório exportado: {path}")
            self._log_write(f"✔  Relatório salvo: {path}", 'ok')
            if messagebox.askyesno("Exportação concluída",
                                   f"Relatório salvo!\n\n{path}\n\nDeseja abrir agora?"):
                os.startfile(path)
        except Exception as exc:
            messagebox.showerror("Erro ao exportar", str(exc))
            self._log_write(f"✗  Erro DOCX: {exc}", 'error')


# ──────────────────────────────────────────────────────────────────────────────
# Entry point
# ──────────────────────────────────────────────────────────────────────────────

def main():
    app = InventarioApp()
    app.mainloop()


if __name__ == '__main__':
    main()
