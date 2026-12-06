"""Hybrid retrieval (keyword + vector) over course content and frontier evidence.

The tutor and mentor may only state what retrieval returns, so every answer carries its sources.
"""
import re
import threading

from sqlalchemy.orm import Session

from . import embeddings
from .models import Claim, Concept, Content, Module, OpenProblem, Source

_lock = threading.Lock()
_index: dict | None = None
_WORD = re.compile(r"[a-z][a-z0-9\-]{2,}")
_STOP = set("the and for are was were with that this from have has what when where which how why does can you your about into "
            "not but its it's they them their there then than more most some any all one two use used using explain tell".split())


def _terms(text: str) -> set[str]:
    return {w for w in _WORD.findall(text.lower()) if w not in _STOP}


def _build(db: Session) -> dict:
    chunks = []
    modules = {m.id: m for m in db.query(Module).all()}
    for c in db.query(Content).filter(Content.type == "explanation").all():
        m = modules[c.module_id]
        for para in [p.strip() for p in c.body.split("\n\n") if len(p.strip()) > 60]:
            chunks.append(dict(text=para, label=f"Module {m.order}: {m.title}", href=f"/learn/{m.id}", module_id=m.id, kind="lesson"))
    for c in db.query(Concept).all():
        m = modules.get(c.module_id)
        chunks.append(dict(text=f"{c.name}: {c.description}", label=f"Concept: {c.name}",
                           href=f"/learn/{m.id}" if m else "/nuance", module_id=c.module_id, kind="concept", concept_id=c.id))
    for c in db.query(Content).filter(Content.type == "nuance").all():
        chunks.append(dict(text=c.body.replace("**", ""), label=f"Nuance lab: {c.title}", href=f"/nuance/{c.id}", module_id=None, kind="nuance"))
    for p in db.query(OpenProblem).filter(OpenProblem.published.is_(True)).all():
        chunks.append(dict(text=f"{p.name}: {p.definition}", label=f"Open problem: {p.name}", href=f"/frontier/{p.id}",
                           module_id=None, kind="problem", problem_id=p.id))
    vecs = embeddings.embed([c["text"] for c in chunks])
    return {"chunks": chunks, "vecs": vecs, "terms": [_terms(c["text"]) for c in chunks]}


def invalidate() -> None:
    global _index
    _index = None


def course(db: Session, query: str, k: int = 4, module_id: str | None = None) -> list[dict]:
    """Top course passages for a query. Score = cosine similarity + keyword overlap + a small boost
    for the module the learner is currently in."""
    global _index
    with _lock:
        if _index is None:
            _index = _build(db)
    idx = _index
    q = embeddings.embed([query])[0]
    sims = idx["vecs"] @ q
    qt = _terms(query)
    out = []
    for i, ch in enumerate(idx["chunks"]):
        overlap = len(qt & idx["terms"][i]) / max(1, len(qt))
        score = float(sims[i]) + 0.15 * overlap + (0.03 if module_id and ch["module_id"] == module_id else 0)
        out.append((score, i))
    out.sort(reverse=True)
    return [{**idx["chunks"][i], "score": round(s, 3)} for s, i in out[:k]]


def evidence(db: Session, query: str, k: int = 4, problem_id: str | None = None) -> list[dict]:
    """Top frontier claims (exact source passages) for a query."""
    q = db.query(Claim, Source).join(Source, Claim.source_id == Source.id).filter(Claim.embedding.is_not(None))
    if problem_id:
        q = q.filter(Claim.problem_id == problem_id)
    else:
        q = q.filter(Claim.problem_id.is_not(None))
    rows = q.all()
    if not rows:
        return []
    vecs = embeddings.stack([c.embedding for c, _ in rows])
    sims = vecs @ embeddings.embed([query])[0]
    qt = _terms(query)
    scored = sorted(((float(sims[i]) + 0.15 * len(qt & _terms(c.text)) / max(1, len(qt)), i) for i, (c, _) in enumerate(rows)), reverse=True)
    return [dict(text=rows[i][0].text, label=f"{rows[i][1].title} ({rows[i][1].date.year if rows[i][1].date else 'n.d.'})",
                 href=rows[i][1].url, kind="evidence", claim_id=rows[i][0].id, score=round(s, 3),
                 self_reported=rows[i][0].self_reported) for s, i in scored[:k]]
