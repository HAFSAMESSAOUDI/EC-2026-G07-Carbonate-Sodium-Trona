# -*- coding: utf-8 -*-
"""Étude d'optimisation et bilan d'énergie (modèle : modele_trona.py, inchangé).

Balaye l'eau d'appoint (W12), la pression (P) et la puissance du cristalliseur (Q),
puis cherche le point de moindre énergie spécifique sous contraintes.
Écrit les CSV et les figures dans Resultats/. Lancement : ``python Python/optimisation.py``.
"""
import copy, csv, pathlib
import matplotlib; matplotlib.use("Agg")
import matplotlib.pyplot as plt
import numpy as np
from modele_trona import CAS_BASE, CP, DH_CRIST, DH_DEC, M, calcul, lam, solubilite_corrigee, t_sat

OUT = pathlib.Path(__file__).resolve().parents[1] / "Resultats"
FIG = OUT / "figures"

# Hypothèses de l'étude (modifiables)
PHI_MAX = 0.35   # fraction massique maximale de cristaux dans la bouillie
R_MAX = 0.95     # saturation maximale à la dissolution (marge de 5 %)
DT_PINCH = 10.0  # K, écart minimal pour la récupération de chaleur
BLEU, ORANGE, GRIS = "#2a78d6", "#eb6834", "#6b6a64"


def cas(**kw):
    d = copy.deepcopy(CAS_BASE); d.update(kw); return d


def saturation_dissolution(d):
    """Rapport (Na2CO3 équivalent / eau) / solubilité à la température de dissolution (<= 1 : tout est dissous)."""
    c = {k: d["F"] * v / 100 for k, v in d["comp"].items()}
    n_co2 = c["NaHCO3"] / M["NaHCO3"] * d["dec"] / 100 / 2
    carb = (c["Na2CO3"] / M["Na2CO3"] + n_co2) * M["Na2CO3"]
    eau = c["H2O"] + d["W12"] + n_co2 * M["H2O"]
    return carb / eau / (solubilite_corrigee(d["Tdis"], c["NaCl"], c["Na2SO4"], eau) / 100)


def evaluer(**kw):
    d = cas(**kw)
    r = calcul(d)
    r["phi"] = r["cryst"] / (r["cryst"] + r["ML"]) if r["cryst"] > 0 else 0.0
    r["sat"] = saturation_dissolution(d)
    r["admissible"] = bool(r["phase"] == "SALT2" and r["mono"] > 0 and 40 <= r["Tb"] <= 100
                           and r["phi"] <= PHI_MAX + 1e-6 and r["sat"] <= R_MAX + 1e-6)
    return r


def bissection(f, a, b, n=60):
    """Zéro de f sur [a, b] (f monotone, changement de signe)."""
    fa = f(a)
    assert fa * f(b) <= 0, "pas de changement de signe"
    for _ in range(n):
        m = (a + b) / 2; fm = f(m)
        if fa * fm <= 0: b = m
        else: a, fa = m, fm
    return (a + b) / 2


def optimum(phi_max=PHI_MAX, r_max=R_MAX, P=CAS_BASE["P"], Tdis=CAS_BASE["Tdis"]):
    """Eau minimale (dissolution) puis puissance donnant la densité de bouillie maximale."""
    w = bissection(lambda x: saturation_dissolution(cas(W12=x, Tdis=Tdis)) - r_max, 500, 4000)
    q = bissection(lambda x: evaluer(W12=w, Q=x, P=P, Tdis=Tdis)["phi"] - phi_max, 300, 900)
    return w, q, evaluer(W12=w, Q=q, P=P, Tdis=Tdis)


def ecrire(nom, entetes, lignes):
    with open(OUT / nom, "w", newline="", encoding="utf-8") as f:
        w = csv.writer(f); w.writerow(entetes); w.writerows(lignes)


def balayages():
    plans = [("W12", "Eau d'appoint W12 (kg/h)", np.arange(1100, 2201, 25)),
             ("P", "Pression (bar)", np.arange(0.15, 1.001, 0.025)),
             ("Q", "Puissance Q (kW)", np.arange(450, 951, 12.5))]
    lignes = []
    for cle, label, xs in plans:
        res = [evaluer(**{cle: float(x)}) for x in xs]
        for x, r in zip(xs, res):
            lignes.append([cle, f"{x:.4g}", f"{r['Tb']:.2f}", f"{r['mono']:.1f}", f"{r['energy']:.3f}" if r["energy"] else "",
                           f"{r['phi']:.3f}", f"{r['sat']:.3f}", "oui" if r["admissible"] else "non"])
        fig, axes = plt.subplots(1, 3, figsize=(12, 3.6))
        series = [("mono", "Monohydrate (kg/h)"), ("energy", "Énergie spécifique (kWh/kg)"), ("phi", "Fraction de cristaux φ (-)")]
        for ax, (k, titre) in zip(axes, series):
            y = np.array([r[k] if (r[k] is not None and r["phase"] == "SALT2") else np.nan for r in res], float)
            ax.plot(xs, y, color=BLEU, lw=2)
            ok = np.array([r["admissible"] for r in res])
            ax.plot(xs[ok], y[ok], "o", color=ORANGE, ms=4, label="respecte les contraintes")
            ax.axvline(CAS_BASE[cle], color=GRIS, ls="--", lw=1, label="cas de base")
            ax.set(xlabel=label, title=titre); ax.grid(alpha=.25)
            if k == "phi": ax.axhline(PHI_MAX, color=GRIS, ls=":", lw=1.2, label="φ maximal")
        axes[2].legend(fontsize=8, frameon=False)
        fig.tight_layout(); fig.savefig(FIG / f"optim_{cle}.png", dpi=150); plt.close(fig)
    ecrire("optimisation_balayages.csv", ["Variable", "Valeur", "Tb (°C)", "Monohydrate (kg/h)",
           "Énergie (kWh/kg)", "phi", "Saturation dissolution", "Admissible"], lignes)


def carte(w_opt, q_opt):
    W = np.linspace(1250, 2000, 61); Q = np.linspace(500, 900, 61)
    res = [[evaluer(W12=float(w), Q=float(q)) for w in W] for q in Q]
    E = np.array([[r["energy"] if r["energy"] else np.nan for r in l] for l in res], float)
    PHI = np.array([[r["phi"] for r in l] for l in res])
    fig, ax = plt.subplots(figsize=(8, 5))
    cs = ax.contourf(W, Q, np.clip(E, 1.4, 3.0), levels=np.linspace(1.4, 3.0, 17), cmap="Blues", extend="both")
    fig.colorbar(cs, ax=ax, label="Énergie spécifique (kWh/kg de monohydrate)")
    c1 = ax.contour(W, Q, PHI, levels=[PHI_MAX], colors=ORANGE, linewidths=2)
    ax.clabel(c1, fmt={PHI_MAX: f"φ = {PHI_MAX:.2f}"})
    w_min = bissection(lambda x: saturation_dissolution(cas(W12=x)) - R_MAX, 500, 4000)
    ax.axvline(w_min, color="black", ls="--", lw=1.5, label="eau minimale (dissolution)")
    ax.plot(CAS_BASE["W12"], CAS_BASE["Q"], "s", color="white", mec="black", ms=9, label="cas de base")
    ax.plot(w_opt, q_opt, "*", color=ORANGE, mec="black", ms=16, label="optimum sous contraintes")
    ax.set(xlabel="Eau d'appoint W12 (kg/h)", ylabel="Puissance Q (kW)", title="Énergie spécifique à P = 0,5 bar")
    ax.legend(loc="upper left", fontsize=8)
    fig.tight_layout(); fig.savefig(FIG / "optim_carte.png", dpi=150); plt.close(fig)


def ligne_resultat(nom, w, q, r):
    return [nom, f"{w:.0f}", f"{q:.0f}", f"{r['P']:.2f}", f"{r['Tb']:.1f}", f"{r['mono']:.1f}",
            f"{r['energy']:.3f}", f"{r['phi']:.3f}", f"{r['sat']:.3f}"]


def etude():
    base = evaluer()
    w, q, opt = optimum()
    entetes = ["Cas", "W12 (kg/h)", "Q (kW)", "P (bar)", "Tb (°C)", "Monohydrate (kg/h)", "Énergie (kWh/kg)", "phi", "Saturation"]
    ecrire("optimisation_optimum.csv", entetes, [ligne_resultat("Base", CAS_BASE["W12"], CAS_BASE["Q"], base),
                                                  ligne_resultat("Optimum", w, q, opt)])
    lignes = []
    for nom, kw in [("φ max = 0,30", dict(phi_max=0.30)), ("φ max = 0,35 (retenu)", {}), ("φ max = 0,40", dict(phi_max=0.40)),
                    ("Saturation max = 0,90", dict(r_max=0.90)), ("Saturation max = 1,00", dict(r_max=1.00)),
                    ("P = 0,3 bar", dict(P=0.3)), ("P = 0,8 bar", dict(P=0.8))]:
        wi, qi, ri = optimum(**kw)
        lignes.append(ligne_resultat(nom, wi, qi, ri))
    ecrire("optimisation_sensibilite.csv", entetes, lignes)
    carte(w, q)
    return base, (w, q, opt)


def bilan_energie():
    """Détail des puissances (kW) par opération pour le cas de base."""
    d = cas(); r = calcul(d)
    nc, n_co2 = r["cryst"] / r["Mprod"], r["co2"] / M["CO2"]
    mliq = d["F"] + d["W12"] - r["sio2"] - r["co2"]
    sens = mliq * CP * (r["Tb"] - d["Tdis"]) / 3600
    dec = n_co2 * DH_DEC / 3600
    vap = r["V"] * lam(r["Tb"]) / 3600
    cri = -nc * DH_CRIST / 3600
    q4 = sens + dec + vap + cri
    assert abs(q4 - d["Q"]) < 0.5, "le bilan du cristalliseur ne ferme pas"
    total = r["Q_B2"] + q4
    recup = min(r["Q_B2"], (d["F"] + d["W12"]) * CP * (t_sat(d["P"]) - DT_PINCH - d["Tin"]) / 3600)
    ecrire("bilan_energie.csv", ["Opération", "Terme", "Puissance (kW)"], [
        ["B1 Mélange-dissolution", "Mélange supposé adiabatique", "0.0"],
        ["B2 Chauffage", f"Sensible, {d['Tin']:.0f} à {d['Tdis']:.0f} °C", f"{r['Q_B2']:.1f}"],
        ["B3 Clarification", "Aucun échange", "0.0"],
        ["B4 Cristalliseur", f"Sensible, {d['Tdis']:.0f} °C à Tb", f"{sens:.1f}"],
        ["B4 Cristalliseur", "Décomposition du bicarbonate", f"{dec:.1f}"],
        ["B4 Cristalliseur", "Évaporation de l'eau", f"{vap:.1f}"],
        ["B4 Cristalliseur", "Cristallisation", f"{cri:.1f}"],
        ["B4 Cristalliseur", "Total B4", f"{q4:.1f}"],
        ["B5 Filtration", "Aucun échange", "0.0"],
        ["Procédé", "Chaleur totale à fournir (B2 + B4)", f"{total:.1f}"],
    ])
    cond = r["V"] * lam(t_sat(d["P"])) / 3600
    ecrire("recuperation_chaleur.csv", ["Grandeur", "Valeur"], [
        ["Chaleur latente de la vapeur d'eau à la condensation (kW)", f"{cond:.1f}"],
        [f"Préchauffage récupérable, pincement {DT_PINCH:.0f} K (kW)", f"{recup:.1f}"],
        ["Part de la chaleur totale (%)", f"{100 * recup / total:.1f}"],
    ])


if __name__ == "__main__":
    FIG.mkdir(parents=True, exist_ok=True)
    balayages()
    etude()
    bilan_energie()
    print("Résultats écrits dans", OUT)
