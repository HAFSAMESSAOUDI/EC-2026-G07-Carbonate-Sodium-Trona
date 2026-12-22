Bilan d'énergie du cas de base
==============================

Tableau généré par ``Python/optimisation.py``. Une valeur positive est une chaleur à fournir.

.. csv-table:: Puissance par opération
   :file: ../Resultats/bilan_energie.csv
   :header-rows: 1

* L'évaporation de l'eau domine le bilan (677 kW sur 857 kW).
* Le terme sensible du cristalliseur est négatif : la solution entre à 90 °C et bout vers 85,7 °C, elle cède
  donc de la chaleur (détente).
* La puissance du cristalliseur (697 kW) est une **donnée** du cas ; le modèle en déduit l'eau évaporée.
* L'énergie spécifique est de 1,96 kWh par kg de monohydrate.

La pompe à vide, l'agitation, la filtration et les pertes thermiques ne sont pas comptées.
La récupération de chaleur est estimée dans :doc:`optimisation`.
