Interface graphique
===================

Application web Flask (dossier ``GUI/``), qui appelle le moteur de ``Python/``.

* **Saisie** : champs numériques libres avec choix de l'unité (kg/h, t/h, kg/s, t/jour ; °C, K, °F ;
  bar, atm, kPa, mmHg ; Gcal/h, kW, MW, kJ/h ; µm, mm, m).
* **Exécution** : le calcul n'est lancé que par le bouton « Exécuter la simulation » (ou la touche Entrée).
* **Résultats** : indicateurs de performance, bilan par courant, alertes de stabilité de phase.
* **Visualisation** : animation 3D du procédé et du cristalliseur, courbe de solubilité.
* **Validation** : tableau de comparaison avec la référence et histogramme des débits.
* **Rapport** : export CSV et PDF (nom, date et adresse IP imprimés sur le rapport).
* **Confort** : mode clair/nuit et ambiance sonore optionnelle.

Validation des entrées
----------------------

Pression comprise entre 0,1 et 2,0 bar ; fractions comprises entre 0 et 100 % avec une somme de 100 % ;
débits strictement positifs ; efficacités comprises entre 0 et 100 %.
