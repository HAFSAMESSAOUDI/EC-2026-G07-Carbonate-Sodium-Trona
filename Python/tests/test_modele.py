"""Tests du moteur : bilan de masse, stabilité de phase, validation des entrées, écart de référence."""
import copy, sys, pathlib
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parents[1]))
from modele_trona import CAS_BASE, calcul, valider

def cas(**kw):
    d = copy.deepcopy(CAS_BASE); d.update(kw); assert valider(d) is None; return d

def test_bilan_masse_ferme():
    assert calcul(cas())["bilan_err"] < 1e-9

def test_monohydrate_cas_base():
    r = calcul(cas()); assert r["phase"] == "SALT2" and abs(r["Mprod"] - 124.004) < 1e-9
    assert abs(r["mono"] - 409.07) / 409.07 < 0.07       # écart < 7 % avec la référence Aspen

def test_transition_anhydre_au_dessus_de_100C():
    r = calcul(cas(mode="T", Ttarget=105)); assert r["phase"] == "SALT1" and r["mono"] == 0

def test_sensibilite_eau_appoint():
    assert calcul(cas(W12=1800))["mono"] < calcul(cas())["mono"]

def test_validation_entrees():
    assert valider({**copy.deepcopy(CAS_BASE), "P": -1}) is not None

def test_optimum_respecte_les_contraintes():
    from optimisation import evaluer, optimum
    w, q, r = optimum()
    assert r["admissible"] and r["energy"] < evaluer()["energy"]
