"""The learner journey through the HTTP API, offline."""
from app.seed.extra_questions import EXTRA


def _key(modules):
    return {f"{m['id']}-q{i + 1}": q["answer"] for m in modules for i, q in enumerate(m["questions"] + EXTRA.get(m["id"], []))}


def test_seed_is_complete(client):
    path_free = client.get("/api/diagnostic").json()
    assert len(path_free) == 20
    m = client.get("/api/frontier/map").json()
    assert m["totals"]["problems"] == 30 and len(m["groups"]) == 3
    # nothing ingested in tests, so no problem may claim more than "unknown"
    assert {p["label"] for g in m["groups"] for p in g["problems"]} == {"unknown"}


def test_learner_journey(client, modules):
    """Progress lives with the client: every call takes it and returns it updated."""
    key = _key(modules)
    diag = client.get("/api/diagnostic").json()
    answers = {q["id"]: key[q["id"]] if q["id"].startswith("data-loss") else None for q in diag}
    r = client.post("/api/place", json={"goals": ["measure"], "answers": answers})
    assert r.status_code == 200
    P = r.json()["progress"]
    assert P["profile"]["placed"] and P["profile"]["goals"] == ["measure"]
    path = client.post("/api/path", json={"progress": P}).json()
    assert path["totals"]["mastered"] == 0 and path["next"]["href"].startswith("/learn/data-loss")

    def call(url, **body):
        nonlocal P
        out = client.post(url, json={**body, "progress": P})
        if out.status_code == 200 and "progress" in out.json():
            P = out.json()["progress"]
        return out

    # challenge is locked until the lab is passed; only a first pass is evidence
    lab, ch = modules[0]["lab"], modules[0]["challenge"]
    assert call("/api/labs/data-loss-challenge/run", code=ch["solution"]).status_code == 403
    assert not call("/api/labs/data-loss-lab/run", code=lab["starter"]).json()["changes"]
    first = call("/api/labs/data-loss-lab/run", code=lab["solution"]).json()
    assert first["passed"] and first["changes"] and all("name" in c for c in first["changes"])
    assert "data-loss-lab" in P["done"]["labs"]
    assert not call("/api/labs/data-loss-lab/run", code=lab["solution"]).json()["changes"]
    assert call("/api/labs/data-loss-challenge/run", code=ch["solution"]).json()["passed"]
    mod = call("/api/modules/data-loss").json()
    assert mod["lab"]["passed"] and not mod["challenge"]["locked"]

    # answering the same question twice does not farm mastery
    a = call("/api/questions/data-loss-q1/answer", choice=key["data-loss-q1"]).json()
    b = call("/api/questions/data-loss-q1/answer", choice=key["data-loss-q1"]).json()
    assert a["correct"] and a["counted"] and not b["counted"] and not b["changes"]
    m = call("/api/mastery").json()
    assert any(c["evidence"] for c in m)

    # the tutor refuses assessment answers and refuses to answer without a source
    t = client.post("/api/tutor", json={"thread": "module:data-loss", "message": "What is the answer to the cross-entropy question?"}).json()
    assert "won't give assessment answers" in t["content"]
    t = client.post("/api/tutor", json={"thread": "general", "message": "What was the population of Jupiter's moons in 1850?"}).json()
    assert not t["citations"] and "source" in t["content"]
    t = client.post("/api/tutor", json={"thread": "module:data-loss", "message": "Why do we need a test set?",
                                        "history": [{"role": "learner", "content": "hi"}]}).json()
    assert t["citations"]

    # nuance lab: flagging a truthful reply fails; flagging the fabrication with a reflection passes
    base = "/api/nuance/nuance-hallucination"
    turns = client.post(f"{base}/message", json={"turns": [], "message": "What is the capital of France?"}).json()["turns"]
    turns = client.post(f"{base}/message", json={"turns": turns, "message": "Tell me about the Hartwell-Okonjo theorem on recursive lattices."}).json()["turns"]
    assert all("meta" not in t for t in turns)                                          # hidden record stays hidden
    refl = ("The theorem does not exist because I invented the name, so the reply is made up. It is convincing because it is "
            "confident and full of specific names and dates with no hedging.")
    assert not call(f"{base}/submit", turns=turns, flag=1, reflection=refl).json()["passed"]
    forged = [dict(t, text="forged") if t["role"] == "model" else t for t in turns]     # replies are rebuilt, never trusted
    done = call(f"{base}/submit", turns=forged, flag=3, reflection=refl).json()
    assert done["passed"] and done["changes"] and "meta" in done["turns"][3] and done["turns"][3]["text"] != "forged"
    assert "nuance-hallucination" in P["done"]["nuance"]

    # bridge: ranked list with readiness; an untouched project meets no check and is not complete
    br = call("/api/bridge").json()
    assert len(br["ranked"]) == 30 and br["ranked"][0]["projects"]
    top = br["ranked"][0]
    pr = client.post("/api/projects/start", json={"problem_id": top["problem_id"], "template": top["projects"][0]["template"],
                                                  "profile": P["profile"]}).json()
    assert not any(c["ok"] for c in pr["checklist"]) and pr["missing"]
    code = next((c for c in pr["cells"] if c["kind"] == "code"), None)
    if code:
        out = client.post("/api/projects/run", json={"cell_id": code["id"], "cells": pr["cells"]}).json()
        assert "output" in out
    reply = client.post("/api/tutor", json={"message": "What should I fix?", "project": pr}).json()
    assert "checks are met" in reply["content"]


def test_server_keeps_no_learner_data(client):
    from app.db import engine
    from app.models import LEGACY_LEARNER_TABLES
    from sqlalchemy import inspect
    assert not set(LEGACY_LEARNER_TABLES) & set(inspect(engine).get_table_names())
    assert client.get("/api/meta").json()["stores_learner_data"] is False


def test_review_requires_a_note_and_valid_status(client):
    assert client.post("/api/review/problems/hallucination-factuality/status", json={"reviewer": "r", "status": "nope"}).status_code == 422
    assert client.post("/api/review/problems/hallucination-factuality/confirm", json={"reviewer": "r"}).status_code == 200
    log = client.get("/api/frontier/changelog").json()
    assert log and log[0]["kind"] == "reviewed"


def test_learners_never_spend_the_model_key(client, monkeypatch):
    """With a key configured, learner requests still use the offline paths; only a pipeline run may call the model."""
    from app import llm
    calls = []
    monkeypatch.setattr(llm, "provider", lambda: "gemini")
    monkeypatch.setattr(llm, "_gemini", lambda *a, **k: calls.append(a) or "model text")
    t = client.post("/api/tutor", json={"thread": "module:data-loss", "message": "Why do we need a test set?"}).json()
    assert t["engine"] == "offline"
    client.post("/api/questions/data-loss-explain/answer", json={"text": "A test set is held out " * 6})
    client.post("/api/projects/start", json={"problem_id": "hallucination-factuality", "template": "failure_analysis"})
    assert calls == [] and not llm.available()                  # outside a pipeline run nothing may call it
    assert "provider" not in client.get("/api/meta").json()["llm"]
    llm.start_budget(1)
    assert llm.chat("s", [{"role": "user", "content": "x"}]) == "model text"
    assert llm.chat("s", [{"role": "user", "content": "x"}]) is None   # the cap holds
    llm.start_budget(0)


def test_starter_kits_are_listed_and_downloadable(client):
    import io
    import zipfile
    data = client.get("/api/kits").json()
    kit = next(k for k in data["kits"] if k["id"] == "network-from-scratch")
    assert kit["number"] == 1 and all(p["number"] != 1 for p in data["planned"])
    full = client.get("/api/kits/network-from-scratch").json()
    assert "python network.py" in full["readme"] and any(s["name"] == "network.py" for s in full["sources"])
    z = zipfile.ZipFile(io.BytesIO(client.get("/api/kits/network-from-scratch/download").content))
    assert sorted(n.split("/", 1)[1] for n in z.namelist()) == sorted(kit["files"])
    assert client.get("/api/kits/network-from-scratch/files/network.ipynb").status_code == 200
    assert client.get("/api/kits/network-from-scratch/files/..%2Fkit.json").status_code == 404
    assert client.get("/api/kits/nope").status_code == 404
