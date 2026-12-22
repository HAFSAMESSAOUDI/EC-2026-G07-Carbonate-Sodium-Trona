"""Génère les fichiers de Resultats/ : comparaison avec la référence, cas de base, figures.
Les colonnes « reference » viennent de la simulation Aspen Plus V14 (voir Aspen/README.md)."""
import csv, pathlib
import matplotlib; matplotlib.use("Agg")
import matplotlib.pyplot as plt
from modele_trona import CAS_BASE, calcul

OUT = pathlib.Path(__file__).resolve().parents[1] / "Resultats"
(OUT / "figures").mkdir(parents=True, exist_ok=True)
REF = [  # paramètre, unité, valeur de référence (Aspen Plus V14), clé du modèle
    ("Température du cristalliseur", "°C", 84.995, "Tb"), ("Pression du cristalliseur", "bar", 0.5, "P"),
    ("Cristaux de monohydrate", "kg/h", 409.07, "mono"), ("Cristaux de monohydrate", "kmol/h", 3.2989, "mono_kmol"),
    ("Insolubles éliminés", "kg/h", 80.0, "sio2"), ("Vapeur évaporée totale", "kg/h", 1143.3, "flux7"),
    ("Dont eau évaporée", "kg/h", 1062.8, "V"), ("Dont CO2 dégagé", "kg/h", 80.5, "co2"),
    ("Eaux-mères (déduit du bilan)", "kg/h", 967.6, "ML")]
r = calcul(dict(CAS_BASE))
with open(OUT / "comparaison_aspen.csv", "w", newline="", encoding="utf-8") as f:
    w = csv.writer(f); w.writerow(["Paramètre", "Unité", "Référence Aspen V14", "Modèle Python", "Écart (%)"])
    for n, u, ref, k in REF: w.writerow([n, u, ref, f"{r[k]:.4g}", f"{abs(r[k]-ref)/ref*100:.2f}"])
with open(OUT / "cas_de_base.csv", "w", newline="", encoding="utf-8") as f:
    w = csv.writer(f); w.writerow(["Grandeur", "Valeur"])
    for k in ("Tb", "P", "V", "co2", "flux7", "sio2", "mono", "mono_kmol", "flux9", "ML", "yield_", "recov", "purity", "energy", "sigma", "bilan_err"):
        w.writerow([k, r[k]])
fig, ax = plt.subplots(1, 2, figsize=(11, 4))
ax[0].plot(r["curve"]["T"], r["curve"]["S"], color="#2E8B7D"); ax[0].axvline(100, ls="--", color="#D9534F")
ax[0].plot(r["Tb"], r["sol"] / (r["facteur_ion"] if r["facteur_ion"] else 1), "o", color="#C98A3E", label="point opératoire")
ax[0].set(xlabel="T (°C)", ylabel="Solubilité Na2CO3 (g/100 g H2O)", title="Solubilité du monohydrate"); ax[0].legend()
lab = ["Minerai", "Insolubles", "Vapeur", "Monohydrate", "Eaux-mères"]; ref = [1000, 80, 1143.3, 409.07, 967.6]
mod = [r["F"], r["sio2"], r["flux7"], r["mono"], r["ML"]]; x = range(5)
ax[1].bar([i - .2 for i in x], ref, .4, label="Aspen V14", color="#233446"); ax[1].bar([i + .2 for i in x], mod, .4, label="Python", color="#2E8B7D")
ax[1].set_xticks(list(x)); ax[1].set_xticklabels(lab, rotation=20); ax[1].set(ylabel="kg/h", title="Débits principaux"); ax[1].legend()
fig.tight_layout(); fig.savefig(OUT / "figures" / "comparaison.png", dpi=150)
print("Résultats écrits dans", OUT)
