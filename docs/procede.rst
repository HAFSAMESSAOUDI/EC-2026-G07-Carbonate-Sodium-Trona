Description du procédé
======================

Le schéma comporte cinq opérations unitaires en série.

.. list-table::
   :header-rows: 1

   * - Opération
     - Rôle
     - Hypothèses du modèle
   * - Mélangeur-dissolveur
     - Dissout le minerai dans l'eau d'appoint
     - Mélange adiabatique, eau et minerai à la température d'alimentation
   * - Chauffage de dissolution
     - Porte la solution à la température de dissolution
     - Chaleur sensible, capacité calorifique constante (3,4 kJ/kg/K)
   * - Clarification
     - Élimine les insolubles (SiO\ :sub:`2`)
     - Efficacité réglable (100 % par défaut)
   * - Cristalliseur évaporatif sous vide
     - Décompose le bicarbonate, évapore l'eau, fait cristalliser le monohydrate
     - Équilibre liquide-solide, solubilité corrigée par l'effet d'ion commun
   * - Filtration
     - Sépare le gâteau de monohydrate des eaux-mères (NaCl, Na\ :sub:`2`\ SO\ :sub:`4` dissous)
     - Efficacité et humidité du gâteau réglables

Réactions
---------

.. math::

   2\,\mathrm{HCO_3^-} \;\longrightarrow\; \mathrm{CO_3^{2-}} + \mathrm{CO_2}\!\uparrow + \mathrm{H_2O}

.. math::

   \mathrm{Na_2CO_3} + \mathrm{H_2O} \;\rightleftharpoons\; \mathrm{Na_2CO_3\!\cdot\!H_2O}\,(s)

Domaine de stabilité
--------------------

Le monohydrate est stable entre environ 35 °C et 109 °C. L'application impose
:math:`40\ ^\circ\mathrm{C} \le T \le 100\ ^\circ\mathrm{C}` et signale la transition vers le sel anhydre
au-delà de 100 °C.

Source de base
--------------

Le procédé est adapté de [ProcessIII]_ (voir :doc:`references`).
