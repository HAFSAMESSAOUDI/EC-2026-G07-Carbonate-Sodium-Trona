Validation et comparaison
=========================

Référence : simulation **Aspen Plus V14** (modèle ELECNRTL), avec les mêmes entrées que le cas de base.
Le tableau ci-dessous est généré par ``Python/generer_resultats.py``.

.. csv-table:: Écarts entre le modèle Python et la référence
   :file: ../Resultats/comparaison_aspen.csv
   :header-rows: 1

.. image:: ../Resultats/figures/comparaison.png
   :alt: Solubilité et comparaison des débits
   :width: 100%

Lecture des résultats
---------------------

* Les débits d'eau, de CO\ :sub:`2`, d'insolubles et d'eaux-mères sont reproduits à moins de 3 %.
* La production de cristaux est surestimée d'environ 6,8 % : la solubilité utilisée est une corrélation
  empirique, alors qu'Aspen résout l'équilibre électrolytique complet.
* Le taux de décomposition du bicarbonate (91,86 %) et la température de dissolution (90 °C) sont des
  **paramètres du cas**, issus de la simulation de référence, et non des résultats prédits.

Différences de réglage et limites
---------------------------------

* Aspen règle le filtre B5 à 0,98 (solides) et 0,95 (liquide) ; le cas de base Python utilise une efficacité
  de 100 % et un gâteau sec.
* Le facteur de solubilité et le taux de décomposition sont calés sur la référence : la comparaison n'est
  donc pas une validation indépendante.

Correspondance avec Aspen Plus
------------------------------

Le fichier ``Simulation TRONA FINAL.apw``  est dans le dossier ``Aspen/``.
Les blocs et courants du schéma Aspen correspondent aux opérations du modèle comme suit.

.. list-table::
   :header-rows: 1

   * - Élément Aspen
     - Rôle dans le modèle Python
   * - Courants 11 et 12
     - Minerai brut et eau d'appoint de dissolution
   * - Bloc B1 (courant 1)
     - Mélangeur-dissolveur
   * - Bloc B2
     - Chauffage de dissolution
   * - Bloc B3 (courants 3 et 4)
     - Clarification : courant 4 = insolubles éliminés
   * - Bloc B4 (courants 7 et 8)
     - Cristalliseur évaporatif : courant 7 = vapeur (H\ :sub:`2`\ O + CO\ :sub:`2`)
   * - Bloc B5 (courants 9 et 10)
     - Filtration : courant 9 = gâteau de monohydrate, courant 10 = eaux-mères

Pour tester un autre cas Aspen, saisir ses valeurs dans les cases de référence de l'onglet « Validation » de
l'interface web : les écarts sont recalculés immédiatement.
