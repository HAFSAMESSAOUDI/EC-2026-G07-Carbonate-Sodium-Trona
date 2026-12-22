# Groupe 07 — Évaporation et Cristallisation 2026

**Valorisation du trona en carbonate de sodium : concentration par évaporation et cristallisation contrôlée du monohydrate.**

Étudiantes : KOUDARI Fatima Ezzahra ; EL-OUARDI Achouaq
Encadrement et propriétaire : [HAFSAMESSAOUDI](https://github.com/HAFSAMESSAOUDI)

[Documentation Sphinx](https://hafsamessaoudi.github.io/EC-2026-G07-Carbonate-Sodium-Trona/) · [Catalogue du module](https://github.com/HAFSAMESSAOUDI/Evaporation-Cristallisation-2026)

## Objectif

Étudier le procédé attribué, établir les bilans de matière et d'énergie, justifier les modèles
thermodynamiques et comparer les simulations **Aspen Plus V14** et **Python**. Développer une interface
graphique **Flask** et analyser les possibilités d'optimisation.

Avec l'accord de l'enseignante, Aspen Plus remplace DWSIM.

## Organisation

| Dossier | Contenu |
|---|---|
| `Aspen/` | Simulation Aspen Plus V14 et réglages |
| `Python/` | Modèle de calcul, tests, génération des résultats |
| `GUI/` | Application web Flask |
| `Resultats/` | Données CSV, figure et comparaison |
| `docs/` | Documentation scientifique Sphinx en français |
| `Presentation/` | Présentation finale |

## Installation et utilisation

Interface web (depuis la racine du dépôt) :

    python -m pip install -r GUI/requirements.txt
    python GUI/app.py
    # http://127.0.0.1:5000

Sous Windows, on peut aussi double-cliquer sur `GUI/LANCER.bat`.

Calculs, tests et résultats :

    python -m pip install -r Python/requirements.txt
    python Python/exemple_simulation.py
    python -m pytest Python/tests
    python Python/generer_resultats.py
    python Python/optimisation.py

## Documentation Sphinx

    python -m venv .venv
    .\.venv\Scripts\python -m pip install -r docs/requirements.txt
    .\.venv\Scripts\python -m sphinx -n -W --keep-going -b html docs docs/_build/html

Ouvrir `docs/_build/html/index.html`.

## Dépôt et validation

Suivre [CONTRIBUTING.md](CONTRIBUTING.md) : branche de travail, commits explicites, Pull Request,
contrôle Sphinx puis revue de l'enseignante.
