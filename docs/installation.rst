Installation et exécution
=========================

Interface web
-------------

.. code-block:: bash

   cd GUI
   python -m venv venv
   source venv/bin/activate        # Windows : venv\Scripts\activate
   pip install -r requirements.txt
   python app.py                   # http://localhost:5000

Simulation en ligne de commande, tests et résultats
---------------------------------------------------

.. code-block:: bash

   cd Python
   pip install -r requirements.txt
   python exemple_simulation.py
   python -m pytest tests
   python generer_resultats.py     # met à jour Resultats/
   python optimisation.py          # optimisation et bilan d'énergie

Documentation
-------------

.. code-block:: bash

   pip install -r docs/requirements.txt
   python -m sphinx -n -W --keep-going -b html docs docs/_build/html
