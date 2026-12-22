# -*- coding: utf-8 -*-
"""Configuration Sphinx de la documentation du projet."""
import sys, pathlib
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parents[1] / "Python"))

project = "Valorisation du trona en carbonate de sodium"
author = ''
copyright = "2026"
language = "fr"
extensions = ["sphinx.ext.autodoc", "sphinx.ext.napoleon", "sphinx.ext.mathjax", "sphinx.ext.viewcode"]
exclude_patterns = ["_build"]
html_theme = "furo"
nitpick_ignore = [("py:class", "dict")]
autodoc_member_order = "bysource"
