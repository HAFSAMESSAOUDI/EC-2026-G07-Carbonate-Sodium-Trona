# Simulation Aspen Plus V14

Fichiers : `Simulation TRONA FINAL.apw` et `Simulation TRONA FINAL.bkp` (sauvegarde).
Ouvrir le `.bkp` ou le `.apw` avec Aspen Plus V14, puis lancer *Run*. Modèle : ELECNRTL.

| Bloc | Type | Réglage lu dans le fichier .bkp |
|---|---|---|
| B1 | Mixer | courants 11 et 12, sortie 1 |
| B2 | Heater | 90 °C, 1 bar |
| B3 | Sep | élimination de SiO2 |
| B4 | Crystallizer | 0,5 bar, puissance 0,6, sel SALT2 |
| B5 | Filter (SOLIDS-SEP) | solid split 0,98 ; fluid split 0,95 |

Résultats : *Streams → (courant) → Results → Material*, en kg/hr.
La comparaison avec Python est dans `Resultats/comparaison_aspen.csv`.
