# Interface Flask

Flask a été choisi (avec l'accord de l'enseignante) : serveur léger en Python, qui importe directement le
moteur `Python/modele_trona.py`, avec des pages HTML/JavaScript libres.

    python -m pip install -r requirements.txt
    python app.py        # http://127.0.0.1:5000

- `/gui` et `/atelier` : calculs par le moteur Python (NumPy).
- Les autres pages utilisent un moteur JavaScript exécuté dans le navigateur.
- `frontend/` : sources React/TypeScript (`npm install && npm run build`, Node requis).
