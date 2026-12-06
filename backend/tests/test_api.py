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

    # lessons no longer carry runnable labs: practice happens in the starter kits, on the learner's own computer
    mod = call("/api/modules/data-loss").json()
    assert "lab" not in mod and "challenge" not in mod and mod["questions"]
    assert client.post("/api/labs/data-loss-lab/run", json={"code": "print(1)"}).status_code in (404, 405)
    assert "sandbox" not in client.get("/api/meta").json()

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
    assert "cells" not in pr and pr["results"] == "" and "starter" in pr
    filled = {**pr, "prediction": "I expect the baseline to win.", "results": "seed 0: 0.71\nseed 1: 0.69"}
    ran = next((c for c in client.post("/api/projects/check", json={"project": filled}).json()["checklist"] if "running it yourself" in c["text"]), None)
    assert ran is None or ran["ok"]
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



def test_paper_page(client):
    """A paper on the map can be read in the app: its details and the passages taken from it. The PDF is fetched by the browser."""
    from app.db import SessionLocal
    from app.models import Source

    db = SessionLocal()
    try:
        s = db.query(Source).filter(Source.external_id.like("arxiv:%")).first()
    finally:
        db.close()
    if s is None:  # an empty map (no papers ingested yet) has nothing to read
        assert client.get("/api/frontier/papers/2001.08361").status_code == 404
        return
    arxiv_id = s.external_id.split(":", 1)[1]
    out = client.get(f"/api/frontier/papers/{arxiv_id}").json()
    assert out["title"] == s.title and out["pdf"] == f"https://arxiv.org/pdf/{arxiv_id}" and isinstance(out["passages"], list)
    assert client.get("/api/frontier/papers/0000.00000").status_code == 404


def test_public_site_cannot_review_or_start_runs(client, monkeypatch):
    """On Vercel every review write, including starting a pipeline run, is refused; reading still works."""
    from app import config
    monkeypatch.setattr(config, "ON_VERCEL", True)
    assert client.post("/api/review/pipeline/run", json={}).status_code == 403
    assert client.post("/api/review/problems/hallucination-factuality/confirm", json={"reviewer": "r"}).status_code == 403
    assert client.get("/api/review/queue").status_code == 200
