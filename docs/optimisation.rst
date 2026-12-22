Étude d'optimisation
====================

Les résultats de cette page sont produits par ``Python/optimisation.py``, à partir du modèle
:mod:`modele_trona` sans modification. Cas de base : W12 = 1600 kg/h, P = 0,5 bar, Q = 697 kW, dissolution à 90 °C.

Objectif et contraintes
-----------------------

On cherche à **minimiser l'énergie spécifique** :math:`e = (Q_{B2}+Q_{B4})/\dot m_{mono}` en faisant varier
l'eau d'appoint W12, la puissance Q et la pression P.

Sans contrainte, le problème n'a pas de sens physique : dans le modèle, moins d'eau ou plus de puissance
donne toujours plus de cristaux. Le modèle ne prédit ni les cristaux non dissous en amont, ni le
bouchage du cristalliseur, ni la précipitation de NaCl et Na\ :sub:`2`\ SO\ :sub:`4` (la pureté reste à
100 % quand le gâteau est sec). Les contraintes suivantes sont donc imposées.

.. list-table::
   :header-rows: 1

   * - Contrainte
     - Valeur
     - Justification
   * - Dissolution complète à 90 °C
     - saturation :math:`\le 0{,}95`
     - Liqueur claire avant clarification ; marge de 5 % (hypothèse de l'étude)
   * - Densité de la bouillie
     - :math:`\varphi = m_{cr}/(m_{cr}+m_{em}) \le 0{,}35`
     - Une bouillie de cristalliseur contient typiquement 30 à 40 % de solides (brevet `US 4781899
       <https://patents.google.com/patent/US4781899>`_)
   * - Stabilité du monohydrate
     - :math:`40 \le T_b \le 100` °C
     - Domaine imposé par l'application

La saturation à la dissolution compare tout le carbonate équivalent (après décomposition) à la solubilité
du modèle : c'est une simplification, car le bicarbonate est encore présent à ce stade.

Effet de chaque variable
------------------------

Une variable change à la fois, les deux autres restent au cas de base. Les points orange respectent les
trois contraintes.

Eau d'appoint
~~~~~~~~~~~~~

.. image:: ../Resultats/figures/optim_W12.png
   :alt: Monohydrate, énergie et fraction de cristaux en fonction de l'eau d'appoint
   :width: 100%

L'eau ajoutée reste dans les eaux-mères et retient du carbonate dissous : la production baisse presque
linéairement et l'énergie spécifique augmente fortement. Il faut donc ajouter le moins d'eau possible.

Pression
~~~~~~~~

.. image:: ../Resultats/figures/optim_P.png
   :alt: Monohydrate, énergie et fraction de cristaux en fonction de la pression
   :width: 100%

Baisser la pression réduit la température d'ébullition et améliore un peu la production et l'énergie.
L'effet reste faible, et le modèle **ne compte pas** l'énergie de la pompe à vide ni le coût du condenseur.
La pression de 0,5 bar est donc conservée.

Puissance thermique
~~~~~~~~~~~~~~~~~~~

.. image:: ../Resultats/figures/optim_Q.png
   :alt: Monohydrate, énergie et fraction de cristaux en fonction de la puissance
   :width: 100%

Plus de puissance évapore plus d'eau et cristallise plus de produit, jusqu'à la limite de densité de la bouillie.

Optimum sous contraintes
------------------------

.. image:: ../Resultats/figures/optim_carte.png
   :alt: Carte de l'énergie spécifique en fonction de l'eau d'appoint et de la puissance
   :width: 90%

L'optimum se trouve à l'intersection des deux contraintes : eau minimale pour la dissolution, puis puissance
donnant :math:`\varphi = 0{,}35`.

.. csv-table:: Cas de base et optimum
   :file: ../Resultats/optimisation_optimum.csv
   :header-rows: 1

Par rapport au cas de base, la production augmente d'environ 6 % et l'énergie spécifique baisse d'environ 13 %.

Sensibilité aux hypothèses
--------------------------

.. csv-table:: Optimum recalculé en changeant une hypothèse
   :file: ../Resultats/optimisation_sensibilite.csv
   :header-rows: 1

* La limite :math:`\varphi` fixe surtout la **production**.
* La marge de saturation fixe surtout l'**eau d'appoint**, donc l'énergie.

Récupération de chaleur
-----------------------

La vapeur sortant du cristalliseur peut préchauffer l'alimentation avant le chauffage B2.

.. csv-table:: Estimation au cas de base
   :file: ../Resultats/recuperation_chaleur.csv
   :header-rows: 1

Cette estimation néglige l'effet du CO\ :sub:`2` sur la température de condensation. Pour réduire la
chaleur d'évaporation elle-même, les procédés industriels utilisent des cristalliseurs à multiples effets
ou à recompression mécanique de vapeur ; ces options ne sont pas simulées ici.

Limites
-------

* Le modèle n'a été comparé à Aspen Plus qu'en **un seul point** (cas de base), avec environ 6,8 % d'écart sur
  les cristaux. L'optimum est une prédiction du modèle, à confirmer en simulant sous Aspen Plus
  W12 = 1452 kg/h et Q = 638 kW.
* Aucun critère économique (investissement, prix des utilités) n'est pris en compte.

Reproduction
------------

.. code-block:: text

   python Python/optimisation.py

Les balayages complets sont dans ``Resultats/optimisation_balayages.csv``.
