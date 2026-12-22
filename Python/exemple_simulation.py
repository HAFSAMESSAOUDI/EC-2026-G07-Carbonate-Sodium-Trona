"""Lance le cas de base en ligne de commande : ``python exemple_simulation.py``."""
from modele_trona import CAS_BASE, calcul

r = calcul(dict(CAS_BASE))
print(f"T cristalliseur : {r['Tb']:.2f} °C  |  P : {r['P']:.2f} bar")
print(f"Monohydrate     : {r['mono']:.2f} kg/h ({r['mono_kmol']:.4f} kmol/h)")
print(f"Vapeur (H2O+CO2): {r['flux7']:.1f} kg/h  |  Eaux-mères : {r['ML']:.1f} kg/h")
print(f"Rendement {r['yield_']:.1f} %  |  Pureté {r['purity']:.1f} %  |  Énergie {r['energy']:.2f} kWh/kg")
print(f"Erreur de bilan masse : {r['bilan_err']:.2e} %")
