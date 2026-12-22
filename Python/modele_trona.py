# -*- coding: utf-8 -*-
"""Moteur de calcul du procédé trona -> monohydrate Na2CO3.H2O (NumPy uniquement, sans Flask).

Chaîne : mélange/dissolution -> chauffage -> clarification -> évapo-cristalliseur sous vide -> filtre.
Ce module est la source unique du modèle : il est utilisé par l'interface web (GUI/app.py),
par les scripts de validation et par les tests.
"""
import numpy as np

# Masses molaires (kg/kmol)
M = dict(Na2CO3=105.99, NaHCO3=84.007, H2O=18.015, NaCl=58.44, Na2SO4=142.04,
         SiO2=60.08, CO2=44.01, SALT2=124.004)
CP = 3.4          # kJ/kg/K, capacité calorifique moyenne de la saumure
DH_DEC = 50000.0  # kJ/kmol de réaction 2HCO3- -> CO3-- + CO2 + H2O (endothermique)
DH_CRIST = -5000.0  # kJ/kmol de monohydrate cristallisé (légère absorption, solubilité rétrograde)
KB = 1.126        # K.kg/mol : constante d'élévation ébullioscopique effective

# Solubilité de Na2CO3 (g / 100 g d'eau) le long de la courbe du monohydrate (littérature)
T_S = np.array([35.4, 40, 50, 60, 70, 80, 90, 100, 109, 120])
S_S = np.array([49.7, 49.0, 47.5, 46.6, 46.0, 45.8, 45.6, 45.5, 45.3, 45.2])

def solubilite(T):
    """Solubilité (g Na2CO3 / 100 g eau) par interpolation."""
    return float(np.interp(T, T_S, S_S))

def facteur_elecnrtl(m_nacl, m_na2so4, m_eau_liquide):
    """Effet d'ion commun Na+ (relargage) calibré sur ELECNRTL.
    m_nacl, m_na2so4 : kg/h ; m_eau_liquide : kg/h d'eau liquide restante dans B4."""
    mol_na_etranger = (m_nacl / 58.44) + 2.0 * (m_na2so4 / 142.04)       # kmol/h de Na+ étranger
    molalite_na = mol_na_etranger / (max(m_eau_liquide, 1e-6) / 1000.0)  # mol/kg H2O
    return float(np.exp(-0.34 * molalite_na) * 0.915)

def solubilite_corrigee(T, m_nacl, m_na2so4, m_eau_liquide):
    """Solubilité du monohydrate corrigée (g Na2CO3 / 100 g eau) : base(T) x facteur ELECNRTL."""
    return solubilite(T) * facteur_elecnrtl(m_nacl, m_na2so4, m_eau_liquide)

def t_sat(P):
    """Température de saturation de l'eau (°C) pour P en bar (Antoine, mmHg)."""
    return float(1730.63 / (8.07131 - np.log10(P * 750.062)) - 233.426)

def p_sat(T):
    """Pression de saturation de l'eau (bar) à T en °C."""
    return float(10 ** (8.07131 - 1730.63 / (233.426 + T)) / 750.062)

def lam(T):
    """Chaleur latente de vaporisation de l'eau (kJ/kg)."""
    return 2501.0 - 2.37 * T

def valider(d):
    """Validation stricte des entrées ; renvoie un message d'erreur ou None."""
    try:
        for k in ("F", "W12", "Tdis", "P", "Q", "D50", "eta", "effB3", "hum", "dec", "Tin", "Ttarget"):
            d[k] = float(d[k])
        d["comp"] = {k: float(v) for k, v in d["comp"].items()}
    except Exception:
        return "Entrées non numériques ou incomplètes."
    if d["F"] <= 0: return "Le débit de Trona doit être strictement positif."
    if d["W12"] < 0: return "Le débit d'eau d'appoint ne peut pas être négatif."
    if not 0.1 <= d["P"] <= 2.0: return "La pression opératoire doit être comprise entre 0,1 et 2,0 bar."
    if d["Q"] < 0: return "La puissance thermique ne peut pas être négative."
    if d["D50"] <= 0: return "Le D50 doit être strictement positif."
    for k in ("eta", "effB3", "dec"):
        if not 0 <= d[k] <= 100: return f"« {k} » doit être compris entre 0 et 100 %."
    if not 0 <= d["hum"] < 100: return "L'humidité du gâteau doit être comprise entre 0 et 100 %."
    if any(v < 0 or v > 100 for v in d["comp"].values()): return "Chaque fraction massique doit être comprise entre 0 et 100 %."
    if abs(sum(d["comp"].values()) - 100) > 0.01: return "La somme des fractions massiques doit valoir 100 %."
    if not 0 < d["Ttarget"] < 120 or not 0 <= d["Tdis"] <= 100: return "Températures hors plage."
    return None

def calcul(d):
    """Résout le procédé complet (mélange, chauffage, clarification, cristalliseur, filtre).

    :param dict d: entrées validées (kg/h, °C, bar, kW) : ``F``, ``W12``, ``Tin``, ``Tdis``, ``P``, ``Q``,
        ``Ttarget``, ``mode`` (``"duty"`` ou ``"T"``), ``D50``, ``eta``, ``effB3``, ``hum``, ``dec``
        et ``comp`` (fractions massiques en %).
    :returns: dictionnaire des débits, de la température d'équilibre, des KPI et des alertes.
    :rtype: dict
    """
    F, W12 = d["F"], d["W12"]
    c = {k: F * v / 100 for k, v in d["comp"].items()}          # kg/h par constituant (Flux 11)
    # --- B3 : clarification (élimination des insolubles, Flux 4)
    sio2 = c["SiO2"] * d["effB3"] / 100
    # --- B4 : décomposition thermique du bicarbonate : 2 HCO3- -> CO3-- + CO2 + H2O
    n_bic = c["NaHCO3"] / M["NaHCO3"]
    n_co2 = n_bic * d["dec"] / 100 / 2
    n_carb = c["Na2CO3"] / M["Na2CO3"] + n_co2               # kmol/h de Na2CO3 total
    Mtot = n_carb * M["Na2CO3"]
    Wtot = c["H2O"] + W12 + n_co2 * M["H2O"]                    # eau totale du liquide
    m_co2 = n_co2 * M["CO2"]
    mliq = F + W12 - sio2 - m_co2                               # masse de liquide entrant dans B4 (approx.)
    Q_B2 = (F + W12) * CP * (d["Tdis"] - d["Tin"]) / 3600       # kW
    dech = n_co2 * DH_DEC
    Qk = d["Q"] * 3600                                          # kJ/h
    mode = d.get("mode", "duty")
    Tb = d["Ttarget"] if mode == "T" else t_sat(d["P"]) + 4.0
    Wl = 0.4 * Wtot                                             # estimation initiale de l'eau liquide
    for _ in range(300):
        Wl_prev = Wl
        s = solubilite_corrigee(Tb, c["NaCl"], c["Na2SO4"], Wl) / 100
        hyd = Tb <= 100.0                                       # domaine du monohydrate
        wc = M["H2O"] if hyd else 0.0
        den = M["Na2CO3"] - s * wc
        a, b = (Mtot - s * Wtot) / den, s / den                 # nc = a + b*V (kmol/h)
        L = lam(Tb)
        sens = mliq * CP * (Tb - d["Tdis"])
        V = (Qk - sens - dech + a * DH_CRIST) / (L - b * DH_CRIST)
        nc = a + b * V
        if nc < 0:
            nc = 0.0; V = (Qk - sens - dech) / L
        V = float(np.clip(V, 0, 0.995 * (Wtot - 1e-3)))
        Wl = max(Wtot - V - nc * wc, 1e-6)
        nsol = (Mtot - nc * M["Na2CO3"]) / M["Na2CO3"] + c["NaCl"] / M["NaCl"] + c["Na2SO4"] / M["Na2SO4"]
        bpe = KB * nsol / Wl * 1000                             # élévation ébullioscopique (K)
        Wl = 0.5 * Wl_prev + 0.5 * Wl                          # amortissement du point fixe
        if mode == "T":
            if abs(Wl - Wl_prev) < 1e-9: break
            continue
        Tn = t_sat(d["P"]) + bpe
        if abs(Tn - Tb) < 1e-8 and abs(Wl - Wl_prev) < 1e-9: break
        Tb = 0.5 * Tb + 0.5 * Tn
    P_used = p_sat(Tb - bpe) if mode == "T" else d["P"]
    hyd = Tb <= 100.0
    Mc = M["SALT2"] if hyd else M["Na2CO3"]
    cryst = nc * Mc                                             # kg/h cristaux formés
    eta = d["eta"] / 100
    cake_c = cryst * eta                                        # cristaux dans le gâteau (Flux 9)
    # --- B5 : filtration ; liquide entraîné dans le gâteau
    ml_tot = F + W12 - sio2 - V - m_co2 - cake_c                # eaux-mères totales (bilan global)
    hum = d["hum"] / 100
    entr = cake_c * hum / (1 - hum)
    w_water = Wl / ml_tot if ml_tot > 0 else 0
    entr_solids = entr * (1 - w_water)
    flux9 = cake_c + entr
    flux10 = ml_tot - entr
    purity = 100 * cake_c / (cake_c + entr_solids) if cake_c > 0 else 0
    n_cake = cake_c / Mc
    alerts = []
    if Tb > 100: alerts.append(("danger", f"T = {Tb:.1f} °C > 100 °C : transition vers le sel anhydre SALT1 (Na2CO3). Le produit n'est plus le monohydrate."))
    if Tb < 40: alerts.append(("warn", "T < 40 °C : hors du domaine de stabilité du monohydrate (risque de décahydrate)."))
    if nc <= 0: alerts.append(("warn", "Aucune cristallisation : liquide sous-saturé. Réduire l'eau d'appoint ou augmenter la puissance."))
    if V >= 0.99 * (Wtot - 1e-3): alerts.append(("warn", "Évaporation quasi totale de l'eau : puissance excessive."))
    Tc = np.arange(40, 121, 2.0)
    return dict(
        F=F, W12=W12, Tb=Tb, P=P_used, V=V, co2=m_co2, flux7=V + m_co2, sio2=sio2,
        mono=cake_c if hyd else 0.0, salt1=0.0 if hyd else cake_c,
        mono_kmol=n_cake if hyd else 0.0, Mprod=Mc, D50=d["D50"],
        flux9=flux9, ML=flux10, cryst=cryst, phase="SALT2" if hyd else "SALT1",
        yield_=100 * cake_c / F, recov=100 * n_cake / n_carb if n_carb else 0,
        purity=purity, energy=(d["Q"] + Q_B2) / cake_c if cake_c > 0 else None,
        Q_B4=d["Q"], Q_B2=Q_B2, bpe=bpe, sol=s * 100, facteur_ion=facteur_elecnrtl(c["NaCl"], c["Na2SO4"], Wl),
        sigma=(Mtot / max(Wtot - V, 1e-6)) / s,
        bilan_err=100 * abs((F + W12) - (sio2 + V + m_co2 + flux9 + flux10)) / (F + W12),
        alerts=alerts, curve=dict(T=Tc.tolist(), S=[solubilite(t) for t in Tc]))

#: Cas de base du trona, entrées en kg/h, °C, bar, kW.
CAS_BASE = dict(F=1000, Tin=25, Pin=1, Ttarget=86, W12=1600, Tdis=90, P=0.5, Q=0.599998 * 1162.22,
                D50=150, eta=100, effB3=100, hum=0, dec=91.86, mode="duty",
                comp=dict(Na2CO3=42.2, NaHCO3=33.45, H2O=14.85, NaCl=1.0, Na2SO4=0.5, SiO2=8.0))
