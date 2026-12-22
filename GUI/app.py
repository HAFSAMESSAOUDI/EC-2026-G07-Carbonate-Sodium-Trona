"""Trona -> Na2CO3 : serveur Flask (templates + API + base SQLite)."""
import json, sqlite3, sys
from datetime import datetime, timezone
from pathlib import Path
from flask import Flask, abort, jsonify, render_template, request, send_file, send_from_directory

ROOT = Path(__file__).parent
DB = ROOT / "trona.db"
sys.path.insert(0, str(ROOT.parent / "Python"))
from modele_trona import calcul, valider, CAS_BASE  # noqa: E402
app = Flask(__name__)


def query(sql, args=()):
    con = sqlite3.connect(DB)
    try:
        with con:
            cur = con.execute(sql, args)
            return cur.fetchall(), cur.lastrowid
    finally:
        con.close()


def rows(table):
    found, _ = query("SELECT id, data FROM docs WHERE tbl=? ORDER BY id DESC", (table,))
    return [{**json.loads(data), "id": i} for i, data in found]


def insert(table, values):
    doc = {"createdAt": datetime.now(timezone.utc).isoformat(), **values}
    doc.pop("id", None)
    _, new_id = query("INSERT INTO docs (tbl, data) VALUES (?, ?)", (table, json.dumps(doc)))
    return {**doc, "id": new_id}


def init_db():
    query("CREATE TABLE IF NOT EXISTS docs (id INTEGER PRIMARY KEY AUTOINCREMENT, tbl TEXT, data TEXT)")
    if query("SELECT 1 FROM docs LIMIT 1")[0]:
        return
    seed = json.loads((ROOT / "data" / "seed.json").read_text(encoding="utf-8"))
    for table, items in seed.items():
        for item in items:
            insert(table, item)


@app.get("/")
@app.get("/<any(theory, process, simulation, results, sensitivity, comparison, docs, atelier):page>")
def pages(page="index"):
    return render_template("index.html")


@app.get("/images/<path:name>")
def images(name):
    return send_from_directory(ROOT / "static" / "images", name)


@app.get("/gui")
def gui():
    return render_template("simulateur.html")


@app.get("/api/client")
def api_client():
    return jsonify(ip=request.remote_addr)


@app.post("/simulate")
@app.post("/api/calc")
def api_calc():
    d = request.get_json(force=True, silent=True) or {}
    error = valider(d)
    if error:
        return jsonify(erreur=error), 400
    return jsonify(calcul(d))


@app.get("/api/base")
def api_base():
    return jsonify(calcul(CAS_BASE))


@app.get("/api/health")
def health():
    query("SELECT 1")
    return jsonify(ok=True)


@app.get("/api/scenarios")
def scenarios():
    items = sorted(rows("scenarios"), key=lambda r: r.get("isPreset", False), reverse=True)
    return jsonify(scenarios=items)


@app.delete("/api/scenarios/<int:item_id>")
def delete_scenario(item_id):
    item = next((r for r in rows("scenarios") if r["id"] == item_id), None)
    if not item:
        return jsonify(error="Scénario introuvable"), 404
    if item.get("isPreset"):
        return jsonify(error="Les scénarios prédéfinis ne peuvent pas être supprimés"), 400
    query("DELETE FROM docs WHERE id=?", (item_id,))
    return jsonify(deleted=item_id)


@app.get("/api/history")
def history():
    return jsonify(logs=rows("simulation_logs")[:30])


@app.route("/api/quiz", methods=["GET", "POST"])
def quiz():
    if request.method == "GET":
        return jsonify(attempts=rows("quiz_attempts")[:20])
    body = request.get_json(silent=True) or {}
    score, total = body.get("score"), body.get("total")
    if not isinstance(score, int) or not isinstance(total, int) or total <= 0:
        return jsonify(error="Score invalide"), 400
    attempt = insert("quiz_attempts", {
        "sectionId": str(body.get("sectionId", "general"))[:60],
        "score": score, "total": total,
        "lang": "en" if body.get("lang") == "en" else "fr",
    })
    return jsonify(attempt=attempt), 201


@app.route("/api/aspen", methods=["GET", "POST"])
def aspen():
    if request.method == "GET":
        return jsonify(references=rows("aspen_references"))
    body = request.get_json(silent=True) or {}
    if not body.get("name") or not isinstance(body.get("dataJson"), dict):
        return jsonify(error="Données de référence invalides"), 400
    active = bool(body.get("setActive", True))
    if body.get("setActive"):
        query("UPDATE docs SET data=json_set(data, '$.isActive', json('false')) WHERE tbl='aspen_references'")
    reference = insert("aspen_references", {
        "name": str(body["name"])[:100],
        "simulatorName": str(body.get("simulatorName") or "Aspen Plus / Import")[:80],
        "sourceFilename": str(body.get("sourceFilename") or "upload")[:120],
        "isActive": active, "dataJson": body["dataJson"],
    })
    return jsonify(reference=reference), 201


@app.route("/api/_db/<any(scenarios, simulation_logs, aspen_references):table>", methods=["GET", "POST"])
def internal_db(table):
    if request.method == "GET":
        return jsonify(rows(table))
    return jsonify(insert(table, request.get_json()))


@app.get("/api/export/template")
def export_template():
    files = {
        "aspen_template": "data/aspen_reference_template.csv",
        "aspen_json": "data/aspen_reference.json",
        "presentation_plan": "../Presentation/plan.md",
    }
    name = files.get(request.args.get("file"))
    if not name:
        abort(400)
    return send_file(ROOT / name, as_attachment=True)


init_db()

if __name__ == "__main__":
    app.run(debug=False, port=5000)
