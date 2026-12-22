Modèle thermodynamique et bilans
================================

Toutes les équations sont implémentées dans :mod:`modele_trona` (voir :doc:`api`).

Bilan de matière du carbonate
-----------------------------

Avec un taux de décomposition :math:`x_{dec}` du bicarbonate :

.. math::

   n_{\mathrm{CO_2}} = \frac{x_{dec}\; n_{\mathrm{NaHCO_3}}}{2}, \qquad
   n_{\mathrm{carb}} = n_{\mathrm{Na_2CO_3},0} + n_{\mathrm{CO_2}}

.. math::

   W_{tot} = W_{minerai} + W_{12} + n_{\mathrm{CO_2}}\, M_{\mathrm{H_2O}}

Solubilité et effet d'ion commun
--------------------------------

La solubilité de base :math:`s_0(T)` (g de Na\ :sub:`2`\ CO\ :sub:`3` pour 100 g d'eau) est interpolée
sur des points de la littérature entre 35 °C et 120 °C. Les ions Na\ :sup:`+` apportés par NaCl et
Na\ :sub:`2`\ SO\ :sub:`4` abaissent cette solubilité (relargage) :

.. math::

   m_{Na^+} = \frac{n_{\mathrm{NaCl}} + 2\,n_{\mathrm{Na_2SO_4}}}{W_\ell/1000}, \qquad
   s = s_0(T)\cdot 0{,}915\,e^{-0{,}34\,m_{Na^+}}

.. note::

   Le facteur :math:`0{,}915\,e^{-0{,}34\,m}` est une **corrélation empirique calibrée** pour reproduire
   le comportement d'un modèle électrolytique (ELECNRTL). Ce n'est pas un calcul d'équilibre complet
   des coefficients d'activité.

Quantité de cristaux
--------------------

Le bilan de carbonate sur le liquide, avec :math:`V` l'eau évaporée et :math:`w_c = M_{H_2O}` pour le
monohydrate (0 pour l'anhydre), donne :

.. math::

   M_{tot} - n_c M_{\mathrm{Na_2CO_3}} = s\,\bigl(W_{tot} - V - n_c w_c\bigr)
   \;\Rightarrow\;
   n_c = \frac{M_{tot} - s\,(W_{tot}-V)}{M_{\mathrm{Na_2CO_3}} - s\,w_c}

Bilan d'énergie du cristalliseur
--------------------------------

.. math::

   Q = \dot m_{liq}\,c_p\,(T_b - T_{dis}) + n_{\mathrm{CO_2}}\,\Delta H_{dec} + V\,\lambda(T_b) - n_c\,\Delta H_{cr}

avec :math:`\lambda(T) = 2501 - 2{,}37\,T` (kJ/kg), :math:`\Delta H_{dec} = 50\ \mathrm{kJ/mol}` et
:math:`\Delta H_{cr} = -5\ \mathrm{kJ/mol}` (cristallisation légèrement endothermique, solubilité rétrograde).

Température d'ébullition de la saumure
--------------------------------------

.. math::

   T_b = T_{sat}(P) + \Delta T_{eb}, \qquad \Delta T_{eb} = K_b\,m_{sol}, \quad K_b = 1{,}126\ \mathrm{K\,kg/mol}

:math:`T_{sat}(P)` vient de l'équation d'Antoine de l'eau
(:math:`\log_{10}P_{mmHg} = 8{,}07131 - 1730{,}63/(233{,}426+T)`).

Résolution
----------

:math:`V`, :math:`n_c`, :math:`T_b` et :math:`W_\ell` sont couplés : le modèle itère par point fixe amorti
(300 itérations maximum) jusqu'à convergence. Un second mode impose la température de cristallisation et en
déduit la pression.

Indicateurs de performance
--------------------------

Rendement massique, taux de récupération du carbonate, pureté du gâteau, énergie spécifique
(kWh par kg de monohydrate) et fermeture du bilan de masse global (erreur nulle par construction).
