Simulation Aspen Plus V14
=========================

Avec l'accord de l'enseignante, Aspen Plus V14 remplace DWSIM. Le fichier
``Aspen/Simulation TRONA FINAL.bkp`` utilise le modèle électrolytique **ELECNRTL**.

Réglages des blocs
------------------

.. list-table::
   :header-rows: 1

   * - Bloc
     - Type
     - Réglage
   * - B1
     - Mixer
     - Courants 11 (minerai) et 12 (eau), sortie 1
   * - B2
     - Heater
     - 90 °C, 1 bar
   * - B3
     - Sep
     - Élimination de SiO\ :sub:`2`
   * - B4
     - Crystallizer
     - 0,5 bar, puissance 0,6, sel SALT2 (monohydrate)
   * - B5
     - Filter
     - Fraction de solides 0,98 ; fraction de liquide 0,95

Exécution
---------

Ouvrir le fichier avec Aspen Plus V14, lancer *Run*, puis relever les débits dans
*Streams → Results → Material* (kg/h).
