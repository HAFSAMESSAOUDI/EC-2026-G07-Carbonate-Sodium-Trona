Objectif et périmètre
=====================

Étudier le procédé attribué, établir les bilans de matière et d'énergie, justifier les modèles
thermodynamiques et comparer la simulation **Aspen Plus V14** (modèle ELECNRTL, référence) et le modèle **Python**.
Développer une interface graphique et analyser les possibilités d'optimisation.

Problème posé
-------------

Le trona (Na\ :sub:`2`\ CO\ :sub:`3`\ ·NaHCO\ :sub:`3`\ ·2H\ :sub:`2`\ O) contient du carbonate et du bicarbonate de
sodium, du chlorure et du sulfate de sodium, et des insolubles (SiO\ :sub:`2`). L'objectif est d'obtenir
du **monohydrate Na**\ :sub:`2`\ **CO**\ :sub:`3`\ **·H**\ :sub:`2`\ **O** pur par évaporation sous vide, la cristallisation
étant contrôlée par la température, qui doit rester dans le domaine de stabilité du monohydrate.

Données d'entrée du cas de base
-------------------------------

.. list-table::
   :header-rows: 1

   * - Grandeur
     - Valeur
   * - Minerai brut
     - 1000 kg/h à 25 °C, 1 bar
   * - Composition massique
     - Na\ :sub:`2`\ CO\ :sub:`3` 42,2 % ; NaHCO\ :sub:`3` 33,45 % ; H\ :sub:`2`\ O 14,85 % ; NaCl 1,0 % ; Na\ :sub:`2`\ SO\ :sub:`4` 0,5 % ; SiO\ :sub:`2` 8,0 %
   * - Eau d'appoint de dissolution
     - 1600 kg/h
   * - Température de dissolution
     - 90 °C
   * - Cristalliseur
     - 0,5 bar, puissance thermique 0,599998 Gcal/h
   * - Décomposition du bicarbonate
     - 91,86 % (valeur observée dans la simulation de référence)
