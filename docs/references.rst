Références
==========

.. [ProcessIII] *Process III : Production of Sodium Carbonate from Trona Ore by Monohydrate Process*.
   Document en anglais (auteur et année non indiqués). Source de base du projet.

Procédé trona et carbonate de sodium
------------------------------------

* Garrett, D. E. (1992). *Natural Soda Ash: Occurrences, Processing, and Use*. Van Nostrand Reinhold.
  ISBN 978-0-442-23927-5.
* MacGregor, J. (2026). `Soda Ash, Mineral Commodity Summaries
  <https://pubs.usgs.gov/periodicals/mcs2026/mcs2026-soda-ash.pdf>`_. U.S. Geological Survey.
* `US 4781899, Purification of crystallized solids made via continuous crystallization
  <https://patents.google.com/patent/US4781899>`_ (densité de la bouillie du cristalliseur).

Modèle ELECNRTL (référence Aspen Plus)
--------------------------------------

* Chen, C.-C., Britt, H. I., Boston, J. F., Evans, L. B. (1982). Local composition model for excess Gibbs
  energy of electrolyte systems. *AIChE Journal*, 28(4), 588-596.
  `doi:10.1002/aic.690280410 <https://doi.org/10.1002/aic.690280410>`_.
* Chen, C.-C., Evans, L. B. (1986). A local composition model for the excess Gibbs energy of aqueous
  electrolyte systems. *AIChE Journal*, 32(3), 444-454.
  `doi:10.1002/aic.690320311 <https://doi.org/10.1002/aic.690320311>`_.
* AspenTech, Aspen Plus V14 (logiciel de la simulation de référence).

Pression de vapeur de l'eau
---------------------------

* Équation d'Antoine, :math:`\log_{10}P_{mmHg} = 8{,}07131 - 1730{,}63/(233{,}426+T)` :
  `Antoine equation <https://en.wikipedia.org/wiki/Antoine_equation>`_. Ce jeu de constantes est donné
  jusqu'à 100 °C ; au-delà, le modèle l'extrapole.

Solubilité de Na\ :sub:`2`\ CO\ :sub:`3`
----------------------------------------

Les points utilisés dans :mod:`modele_trona` sont indiqués « littérature » sans source précise. Contrôle
avec une table publique (`Solubility table <https://en.wikipedia.org/wiki/Solubility_table>`_, en g pour
100 mL d'eau) :

.. list-table::
   :header-rows: 1

   * - T (°C)
     - Modèle (g/100 g d'eau)
     - Table publique
     - Écart du modèle
   * - 40
     - 49,0
     - 49
     - 0 %
   * - 60
     - 46,6
     - 46
     - +1 %
   * - 80
     - 45,8
     - 43,9
     - +4 %
   * - 100
     - 45,5
     - 45,5
     - 0 %

Cette table est une source secondaire. La vérification dans un recueil primaire reste à faire : Seidell, A.
et Linke, W. F., *Solubilities of Inorganic and Metal-Organic Compounds*.

La corrélation d'effet d'ion commun :math:`0{,}915\,e^{-0{,}34\,m}` est un calage propre à ce projet et
n'a pas de source bibliographique.

Écarts par rapport à la source de base
--------------------------------------

Le projet s'inspire de [ProcessIII]_, mais les données et le schéma ont été adaptés.

.. list-table::
   :header-rows: 1

   * - Élément
     - Source de base
     - Ce projet
   * - Composition du trona (Na\ :sub:`2`\ CO\ :sub:`3` / NaHCO\ :sub:`3` / H\ :sub:`2`\ O)
     - 45 / 35 / 18 %
     - 42,2 / 33,45 / 14,85 %
   * - NaCl / Na\ :sub:`2`\ SO\ :sub:`4` / SiO\ :sub:`2`
     - 2 / 1,5 / 0,1 % (et 0,2 % d'insolubles)
     - 1 / 0,5 / 8 %
   * - Traitement du minerai
     - Calcination (150 à 300 °C) puis dissolution
     - Dissolution directe ; décomposition du bicarbonate au cristalliseur
   * - Concentration
     - Évaporateurs multi-effets ou à recompression mécanique
     - Un cristalliseur évaporatif à 0,5 bar
   * - Séparation et produit
     - Centrifugation et séchage en carbonate anhydre
     - Filtration ; produit monohydrate
