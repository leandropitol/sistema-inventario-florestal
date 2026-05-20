# processamento.py
# Lógica matemática do processamento de inventário florestal (Pinus com cubagem rigorosa)

import math
import numpy as np
from scipy.stats import linregress
import pandas as pd

# ──────────────────────────────────────────────
# Coeficientes padrão do polinômio de afilamento
# ──────────────────────────────────────────────
COEFS_PADRAO = [1.1643, -2.7601, 12.222, -29.017, 30.778, -12.382]


# ──────────────────────────────────────────────
# 1. Métricas básicas
# ──────────────────────────────────────────────

def dap_de_cap(cap_cm: float) -> float:
    """Converte CAP (circunferência à altura do peito, cm) em DAP (cm)."""
    return cap_cm / math.pi


def g_de_dap(dap_cm: float) -> float:
    """Calcula área seccional g (m²) a partir do DAP (cm)."""
    return math.pi * dap_cm ** 2 / 40000


# ──────────────────────────────────────────────
# 2. Ajuste hipsométrico
# ──────────────────────────────────────────────

MODELOS_HIPSO = {
    'h = b0 + b1·ln(d)':    'model1',
    'h = b0 + b1·d²':       'model2',
    'h = b0 + b1·(1/d)':    'model3',
    'ln(h) = b0 + b1·ln(d)': 'model4',
}


def _fit_linear(X: np.ndarray, Y: np.ndarray):
    """Regressão linear simples. Retorna (slope, intercept, r²)."""
    slope, intercept, r, _, _ = linregress(X, Y)
    return slope, intercept, r ** 2


def ajustar_hipsometria(d_arr, h_arr, modelo_escolhido: str = 'auto') -> dict | None:
    """
    Ajusta modelos hipsométricos. Retorna o melhor (ou o escolhido).

    Retorno: dict {name, b0, b1, r2, predict(d_val) -> h_val}
    """
    d = np.asarray(d_arr, dtype=float)
    h = np.asarray(h_arr, dtype=float)
    mask = np.isfinite(d) & np.isfinite(h) & (d > 0) & (h > 0)
    d, h = d[mask], h[mask]

    if len(d) < 3:
        return None

    candidatos = []

    # Modelo 1 – h = b0 + b1·ln(d)
    try:
        b1, b0, r2 = _fit_linear(np.log(d), h)
        pred = (lambda _b0, _b1: lambda dv: _b0 + _b1 * np.log(np.maximum(dv, 1e-9)))(b0, b1)
        candidatos.append({'name': 'h = b0 + b1·ln(d)', 'b0': b0, 'b1': b1, 'r2': r2, 'predict': pred})
    except Exception:
        pass

    # Modelo 2 – h = b0 + b1·d²
    try:
        b1, b0, r2 = _fit_linear(d ** 2, h)
        pred = (lambda _b0, _b1: lambda dv: _b0 + _b1 * dv ** 2)(b0, b1)
        candidatos.append({'name': 'h = b0 + b1·d²', 'b0': b0, 'b1': b1, 'r2': r2, 'predict': pred})
    except Exception:
        pass

    # Modelo 3 – h = b0 + b1·(1/d)
    try:
        b1, b0, r2 = _fit_linear(1 / d, h)
        pred = (lambda _b0, _b1: lambda dv: _b0 + _b1 / np.maximum(dv, 1e-9))(b0, b1)
        candidatos.append({'name': 'h = b0 + b1·(1/d)', 'b0': b0, 'b1': b1, 'r2': r2, 'predict': pred})
    except Exception:
        pass

    # Modelo 4 – ln(h) = b0 + b1·ln(d)
    try:
        b1, b0, r2 = _fit_linear(np.log(d), np.log(h))
        pred = (lambda _b0, _b1: lambda dv: np.exp(_b0 + _b1 * np.log(np.maximum(dv, 1e-9))))(b0, b1)
        candidatos.append({'name': 'ln(h) = b0 + b1·ln(d)', 'b0': b0, 'b1': b1, 'r2': r2, 'predict': pred})
    except Exception:
        pass

    if not candidatos:
        return None

    if modelo_escolhido == 'auto':
        return max(candidatos, key=lambda m: m['r2'])

    # Retorna o modelo escolhido pelo usuário (ou melhor se não encontrado)
    for m in candidatos:
        if m['name'] == modelo_escolhido:
            return m
    return max(candidatos, key=lambda m: m['r2'])


def tabela_hipsometria(d_arr, h_arr, modelos_info: list[dict]) -> pd.DataFrame:
    """
    Monta a tabela de hipsometria com transformações e modelos ajustados.
    Retorna DataFrame no estilo da aba Hipsometria do modelo.
    """
    d = np.asarray(d_arr, dtype=float)
    h = np.asarray(h_arr, dtype=float)

    rows = []
    for di, hi in zip(d, h):
        rows.append({
            'd': di,
            'd²': di ** 2,
            '1/h': 1 / hi if hi > 0 else np.nan,
            '1/d': 1 / di if di > 0 else np.nan,
            'ln(h)': math.log(hi) if hi > 0 else np.nan,
            'ln(d)': math.log(di) if di > 0 else np.nan,
            'h-1,3': hi - 1.3,
            '1/(h-1,3)': 1 / (hi - 1.3) if hi > 1.3 else np.nan,
            'd/√h': di / math.sqrt(hi) if hi > 0 else np.nan,
        })
    return pd.DataFrame(rows)


# ──────────────────────────────────────────────
# 3. Polinômio de afilamento (taper) – 5° grau
# ──────────────────────────────────────────────

def ajustar_taper(cubagens_df: pd.DataFrame, campo_df: pd.DataFrame) -> list[float]:
    """
    Ajusta polinômio de afilamento de 5° grau a partir dos dados de cubagem.

    cubagens_df colunas: arvore, h_m, ci_cm
    campo_df colunas: arvore, cap_cm, h_m (somente árvores com h medido)

    Retorna coeficientes [b0, b1, b2, b3, b4, b5].
    """
    # Mapa árvore → (DAP, htotal)
    arvore_info = {}
    for _, row in campo_df.iterrows():
        arv = row.get('arvore')
        cap = row.get('cap_cm')
        h = row.get('h_m')
        if arv is None or cap is None or h is None:
            continue
        try:
            h_val = float(h)
            cap_val = float(cap)
        except (ValueError, TypeError):
            continue
        if h_val > 0 and cap_val > 0:
            arvore_info[arv] = (dap_de_cap(cap_val), h_val)

    x_list, y_list = [], []
    for _, row in cubagens_df.iterrows():
        arv = row.get('arvore')
        if arv not in arvore_info:
            continue
        dap, htotal = arvore_info[arv]
        try:
            h_sec = float(row.get('h_m', 0))
            ci = float(row.get('ci_cm', 0))
        except (ValueError, TypeError):
            continue
        if dap <= 0 or htotal <= 0 or ci <= 0:
            continue
        di = ci / math.pi
        x = h_sec / htotal       # altura relativa
        y = di / dap              # diâmetro relativo
        x_list.append(x)
        y_list.append(y)

    if len(x_list) < 10:
        return COEFS_PADRAO[:]

    x = np.array(x_list)
    y = np.array(y_list)
    # np.polyfit retorna coeficientes do maior para o menor grau
    poly = np.polyfit(x, y, 5)   # [b5, b4, b3, b2, b1, b0]
    b5, b4, b3, b2, b1, b0 = poly
    return [b0, b1, b2, b3, b4, b5]


# ──────────────────────────────────────────────
# 4. Diâmetro no fuste e volume
# ──────────────────────────────────────────────

def diametro_em_h(h: float, dap: float, htotal: float, b: list[float]) -> float:
    """Diâmetro (cm) na altura h usando o polinômio de afilamento."""
    if htotal <= 0 or h < 0:
        return 0.0
    x = min(h / htotal, 1.0)
    y = b[0] + b[1]*x + b[2]*x**2 + b[3]*x**3 + b[4]*x**4 + b[5]*x**5
    return dap * y


def _antiderivada_vol(h: float, dap: float, htotal: float, b: list[float]) -> float:
    """
    Antiderivada analítica de d(h)² para volume exato.

    d(h) = DAP · Σ b'n · h^n   onde b'n = bn / htotal^n
    V = π/40000 · DAP² · ∫ (Σ b'n · h^n)² dh
      = π/40000 · DAP² · Σ Σ b'i·b'j / (i+j+1) · h^(i+j+1)
    """
    # b' = bn / htotal^n
    bp = [b[n] / (htotal ** n) if n > 0 else b[0] for n in range(6)]
    result = 0.0
    for i in range(6):
        for j in range(6):
            exp = i + j + 1
            result += bp[i] * bp[j] / exp * h ** exp
    return math.pi / 40000 * dap ** 2 * result


def volume_secao(h1: float, h2: float, dap: float, htotal: float,
                 b: list[float], n: int = 200) -> float:
    """
    Volume (m³) do fuste entre h1 e h2.
    Usa integração analítica do polinômio de afilamento (resultado exato).
    """
    if h2 <= h1 or htotal <= 0:
        return 0.0
    h2c = min(h2, htotal)
    return float(max(0.0, _antiderivada_vol(h2c, dap, htotal, b)
                         - _antiderivada_vol(h1,  dap, htotal, b)))


# ──────────────────────────────────────────────
# 5. Cálculo de sortimentos por árvore
# ──────────────────────────────────────────────

def calcular_sortimentos(dap: float, htotal: float, b: list[float],
                         s1_dpf: float, s1_comp: float,
                         s2_dpf: float, s2_comp: float,
                         h_toco: float = 0.1) -> dict:
    """
    Calcula volumes por sortimento para uma árvore.

    S1 (tora):   seções consecutivas de s1_comp m, dpf_top >= s1_dpf cm
    S2 (torete): seções consecutivas de s2_comp m após S1, dpf_top >= s2_dpf cm
    Finas:       volume restante

    Retorna dict: {NT_S1, S1, NT_S2, S2, Finas, Vcc}
    """
    if htotal <= 0 or dap <= 0:
        return {'NT_S1': 0, 'S1': 0.0, 'NT_S2': 0, 'S2': 0.0, 'Finas': 0.0, 'Vcc': 0.0}

    vcc = volume_secao(h_toco, htotal, dap, htotal, b)

    # S1 – Toras (a partir do toco)
    NT_S1 = 0
    h = h_toco
    while True:
        h_top = h + s1_comp
        if h_top > htotal + 0.01:
            break
        d_top = diametro_em_h(h_top, dap, htotal, b)
        if d_top >= s1_dpf:
            NT_S1 += 1
            h = h_top
        else:
            break

    h_s1_end = h_toco + NT_S1 * s1_comp
    v_s1 = volume_secao(h_toco, h_s1_end, dap, htotal, b) if NT_S1 > 0 else 0.0

    # S2 – Toretes (a partir do fim de S1)
    NT_S2 = 0
    h = h_s1_end
    while True:
        h_top = h + s2_comp
        if h_top > htotal + 0.01:
            break
        d_top = diametro_em_h(h_top, dap, htotal, b)
        if d_top >= s2_dpf:
            NT_S2 += 1
            h = h_top
        else:
            break

    h_s2_end = h_s1_end + NT_S2 * s2_comp
    v_s2 = volume_secao(h_s1_end, h_s2_end, dap, htotal, b) if NT_S2 > 0 else 0.0

    v_finas = max(0.0, vcc - v_s1 - v_s2)

    return {
        'NT_S1': NT_S1,
        'S1':    round(v_s1, 6),
        'NT_S2': NT_S2,
        'S2':    round(v_s2, 6),
        'Finas': round(v_finas, 6),
        'Vcc':   round(vcc, 6),
    }


# ──────────────────────────────────────────────
# 6. Pipeline completo
# ──────────────────────────────────────────────

def processar_inventario(campo_df: pd.DataFrame,
                         cubagens_df: pd.DataFrame | None,
                         params: dict) -> dict:
    """
    Pipeline completo: campo → DAP/g → hipsometria → taper → sortimentos → resumo.

    campo_df colunas esperadas:
        parcela   (int/str)
        arvore    (int/str)
        cap_cm    (float)
        h_m       (float | NaN)  – altura medida, opcional

    cubagens_df colunas esperadas:
        arvore    (int/str)
        h_m       (float)
        ci_cm     (float)

    params:
        s1_dpf, s1_comp, s2_dpf, s2_comp  (sortimentos)
        area_parcela (m²)
        h_toco (m)
        modelo_hipso ('auto' | nome do modelo)
        usar_coefs_padrao (bool)
        coefs_manual ([b0..b5])

    Retorna dict com chaves:
        arvores        – DataFrame por árvore (processado)
        hipso_df       – DataFrame da hipsometria
        hipso_modelo   – dict do modelo ajustado
        taper_coefs    – [b0..b5]
        resumo         – DataFrame resumo por parcela
        global         – dict com totais globais
        params         – parâmetros usados
    """
    log = []

    s1_dpf       = float(params.get('s1_dpf', 13.0))
    s1_comp      = float(params.get('s1_comp', 2.3))
    s2_dpf       = float(params.get('s2_dpf', 8.0))
    s2_comp      = float(params.get('s2_comp', 3.3))
    area_parc    = float(params.get('area_parcela', 400.0))
    h_toco       = float(params.get('h_toco', 0.1))
    modelo_hipso = params.get('modelo_hipso', 'auto')
    usar_padrao  = bool(params.get('usar_coefs_padrao', True))
    coefs_manual = params.get('coefs_manual', COEFS_PADRAO[:])

    df = campo_df.copy()

    # ── 1. DAP e g ─────────────────────────────
    df['DAP']    = df['cap_cm'].apply(dap_de_cap)
    df['g']      = df['DAP'].apply(g_de_dap)
    log.append("✔  DAP e g calculados.")

    # ── 2. Hipsometria ─────────────────────────
    mask_h = df['h_m'].notna() & (df['h_m'].astype(float) > 0)
    hipso_trees = df[mask_h]

    hipso_modelo = None
    if len(hipso_trees) >= 3:
        hipso_modelo = ajustar_hipsometria(
            hipso_trees['DAP'].values,
            hipso_trees['h_m'].astype(float).values,
            modelo_escolhido=modelo_hipso
        )
        if hipso_modelo:
            log.append(f"✔  Modelo hipsométrico: {hipso_modelo['name']}  "
                       f"(b0={hipso_modelo['b0']:.4f}, b1={hipso_modelo['b1']:.4f}, "
                       f"R²={hipso_modelo['r2']:.4f})")
    else:
        log.append("⚠  Menos de 3 árvores com h medido – estimativa de altura não realizada.")

    # Tabela hipsometria (árvores com h medido)
    hipso_df = campo_df[mask_h][['parcela', 'arvore', 'cap_cm', 'h_m']].copy()
    hipso_df['DAP'] = hipso_df['cap_cm'].apply(dap_de_cap)
    if len(hipso_df) > 0:
        extras = tabela_hipsometria(hipso_df['DAP'].values, hipso_df['h_m'].astype(float).values,
                                    modelos_info=[])
        hipso_df = pd.concat([hipso_df.reset_index(drop=True),
                               extras.reset_index(drop=True)], axis=1)

    # ── 3. h estimado ──────────────────────────
    def estimar_h(row):
        h_med = row.get('h_m')
        if h_med is not None and not (isinstance(h_med, float) and math.isnan(h_med)):
            try:
                v = float(h_med)
                if v > 0:
                    return v
            except (ValueError, TypeError):
                pass
        if hipso_modelo:
            try:
                h_est = float(hipso_modelo['predict'](row['DAP']))
                return max(1.0, h_est)
            except Exception:
                pass
        return None

    df['h_est'] = df.apply(estimar_h, axis=1)
    n_estimados = df['h_est'].notna().sum() - mask_h.sum()
    log.append(f"✔  Alturas estimadas para {n_estimados} árvore(s) sem medição.")

    # ── 4. Coeficientes de taper ───────────────
    if not usar_padrao and cubagens_df is not None and len(cubagens_df) >= 10:
        b = ajustar_taper(cubagens_df, df[mask_h][['arvore', 'cap_cm', 'h_m']])
        log.append(f"✔  Polinômio de afilamento ajustado das cubagens.")
    else:
        b = coefs_manual
        log.append(f"✔  Usando coeficientes de taper configurados.")

    log.append(f"    b = [{', '.join(f'{c:.4f}' for c in b)}]")

    # ── 5. Sortimentos por árvore ──────────────
    sort_rows = []
    for _, row in df.iterrows():
        h_val = row.get('h_est')
        dap   = row.get('DAP', 0.0)
        if h_val is None or (isinstance(h_val, float) and math.isnan(h_val)) or h_val <= 0:
            sort_rows.append({'NT_S1': 0, 'S1': 0.0, 'NT_S2': 0, 'S2': 0.0,
                              'Finas': 0.0, 'Vcc': 0.0})
        else:
            sort_rows.append(calcular_sortimentos(
                dap, float(h_val), b, s1_dpf, s1_comp, s2_dpf, s2_comp, h_toco))

    sort_df = pd.DataFrame(sort_rows)
    df = pd.concat([df.reset_index(drop=True), sort_df.reset_index(drop=True)], axis=1)
    log.append(f"✔  Sortimentos calculados para {len(df)} árvores.")

    # ── 6. Resumo por parcela ──────────────────
    fator = 10000.0 / area_parc

    resumo_rows = []
    for parcela, grp in df.groupby('parcela'):
        n       = len(grp)
        g_ha    = grp['g'].sum() * fator
        dap_med = grp['DAP'].mean()
        h_vals  = grp['h_est'].dropna().astype(float)
        h_med   = h_vals.mean() if len(h_vals) > 0 else 0.0
        v_s1    = grp['S1'].sum() * fator
        v_s2    = grp['S2'].sum() * fator
        v_finas = grp['Finas'].sum() * fator
        v_tot   = grp['Vcc'].sum() * fator
        resumo_rows.append({
            'Parcela':          parcela,
            'N (árvores)':      n,
            'G (m²/ha)':        round(g_ha, 4),
            'DAP médio (cm)':   round(dap_med, 2),
            'h médio (m)':      round(h_med, 2),
            'V S1 (m³/ha)':     round(v_s1, 4),
            'V S2 (m³/ha)':     round(v_s2, 4),
            'V Finas (m³/ha)':  round(v_finas, 4),
            'V Total (m³/ha)':  round(v_tot, 4),
        })

    resumo_df = pd.DataFrame(resumo_rows)

    # Totais globais (médias ponderadas / médias simples)
    n_parc    = len(resumo_df)
    glob = {
        'N parcelas':        n_parc,
        'N árvores total':   len(df),
        'G média (m²/ha)':   round(resumo_df['G (m²/ha)'].mean(), 4),
        'DAP médio (cm)':    round(df['DAP'].mean(), 2),
        'h médio (m)':       round(df['h_est'].dropna().astype(float).mean(), 2),
        'V S1 médio (m³/ha)':    round(resumo_df['V S1 (m³/ha)'].mean(), 4),
        'V S2 médio (m³/ha)':    round(resumo_df['V S2 (m³/ha)'].mean(), 4),
        'V Finas médio (m³/ha)': round(resumo_df['V Finas (m³/ha)'].mean(), 4),
        'V Total médio (m³/ha)': round(resumo_df['V Total (m³/ha)'].mean(), 4),
    }

    log.append(f"✔  Resumo por parcela gerado ({n_parc} parcelas).")
    log.append("─" * 50)
    log.append("Processamento concluído com sucesso.")

    return {
        'arvores':       df,
        'hipso_df':      hipso_df,
        'hipso_modelo':  hipso_modelo,
        'taper_coefs':   b,
        'resumo':        resumo_df,
        'global':        glob,
        'params':        params,
        'log':           "\n".join(log),
    }
