"""Expert review API: the queue, problem sign-off and the gold set.

There is no authentication in this local build; a reviewer identifies themselves by name.
"""
from fastapi import APIRouter, Depends, HTTPException, Request
from pydantic import BaseModel
from sqlalchemy.orm import Session

from .. import config, search
from ..db import get_db
from ..frontier import extract, pipeline, review, status
from ..frontier.extract import GAP_TYPES
from ..models import Claim, Concept, GoldLabel, OpenProblem, ReviewItem, Source
from ..seed.problems import TAXONOMY



def local_only_writes(request: Request) -> None:
    """Reviewing changes the map and can start an update run, so the public site only reads.

    On Vercel the database is a temporary copy of the repo snapshot, so a review there would be lost anyway,
    and an open /pipeline/run would let anyone start runs (and spend a model key, if one were ever added).
    Reviewers run the site locally and send the result as a pull request; the weekly GitHub Action does updates.
    """
    if config.ON_VERCEL and request.method not in ("GET", "HEAD", "OPTIONS"):
        raise HTTPException(403, "Reviewing is turned off on the public site. Run it locally to review: see CONTRIBUTING.md.")


router = APIRouter(prefix="/api/review", dependencies=[Depends(local_only_writes)])


class Reviewer(BaseModel):
    reviewer: str = "reviewer"


class ApproveNew(Reviewer):
    name: str
    definition: str
    category: str = "capability"
    area: str = "reasoning"
    concept_ids: list[str] = []
    keywords: list[str] = []


class MergeIn(Reviewer):
    into: str


class RejectIn(Reviewer):
    note: str = ""


class StatusIn(Reviewer):
    status: str


class RenameIn(Reviewer):
    name: str
    definition: str | None = None


class SplitIn(Reviewer):
    claim_ids: list[int]
    name: str
    definition: str


class GoldIn(Reviewer):
    source_id: int
    labels: dict[str, str]


class RunIn(BaseModel):
    per_category: int = 150


def _guard(fn, *a, **kw):
    try:
        return fn(*a, **kw)
    except review.ReviewError as e:
        raise HTTPException(422, str(e))


def _claims(db: Session, ids: list[int]) -> list[dict]:
    rows = db.query(Claim, Source).join(Source, Claim.source_id == Source.id).filter(Claim.id.in_(ids)).all()
    return [dict(id=c.id, type=c.type, text=c.text, source=s.title, url=s.url, year=s.date.year if s.date else None) for c, s in rows]


def _item(db: Session, item_id: int) -> ReviewItem:
    it = db.get(ReviewItem, item_id)
    if it is None:
        raise HTTPException(404, "No such review item.")
    return it


@router.get("/queue")
def queue(db: Session = Depends(get_db)):
    names = {p.id: p.name for p in db.query(OpenProblem).all()}
    out = []
    for it in db.query(ReviewItem).filter(ReviewItem.status == "pending", ReviewItem.kind != "project").order_by(ReviewItem.id).all():
        row = dict(id=it.id, kind=it.kind, created=it.created_at.isoformat(), payload=it.payload)
        if it.kind == "new_problem":
            row["claims"] = _claims(db, it.payload["claim_ids"])
        elif it.kind == "status_change":
            row["problem"] = names.get(it.payload["problem_id"])
            row["claims"] = _claims(db, it.payload.get("claim_ids", []))
        out.append(row)
    stale = []
    for p in db.query(OpenProblem).filter(OpenProblem.published.is_(True)).all():
        unrev = db.query(Claim).filter(Claim.problem_id == p.id, Claim.reviewed.is_(False)).count()
        st = status.staleness(p, unrev)
        if st["stale"]:
            stale.append(dict(id=p.id, name=p.name, status=p.status, unreviewed=unrev, reasons=st["reasons"]))
    stale.sort(key=lambda x: -x["unreviewed"])
    return dict(items=out, stale=stale, problems=[dict(id=i, name=n) for i, n in sorted(names.items(), key=lambda x: x[1])],
                taxonomy={k: v for k, v in TAXONOMY.items()}, statuses=status.STATUS_LABELS,
                concepts=[dict(id=c.id, name=c.name) for c in db.query(Concept).order_by(Concept.order)])


@router.post("/items/{item_id}/approve")
def approve(item_id: int, body: ApproveNew, db: Session = Depends(get_db)):
    p = _guard(review.approve_new_problem, db, _item(db, item_id), body.reviewer, name=body.name, definition=body.definition,
               category=body.category, area=body.area, concept_ids=body.concept_ids, keywords=body.keywords)
    status.refresh(db)
    search.invalidate()
    return {"problem_id": p.id}


@router.post("/items/{item_id}/merge")
def merge(item_id: int, body: MergeIn, db: Session = Depends(get_db)):
    p = _guard(review.merge_proposal, db, _item(db, item_id), body.reviewer, body.into)
    status.refresh(db)
    return {"problem_id": p.id}


@router.post("/items/{item_id}/reject")
def reject(item_id: int, body: RejectIn, db: Session = Depends(get_db)):
    _guard(review.reject, db, _item(db, item_id), body.reviewer, body.note)
    return {"ok": True}


@router.post("/items/{item_id}/approve-status")
def approve_status(item_id: int, body: Reviewer, db: Session = Depends(get_db)):
    p = _guard(review.approve_status, db, _item(db, item_id), body.reviewer)
    return {"problem_id": p.id, "status": p.status}


def _problem(db: Session, pid: str) -> OpenProblem:
    p = db.get(OpenProblem, pid)
    if p is None:
        raise HTTPException(404, "No such problem.")
    return p


@router.post("/problems/{pid}/confirm")
def confirm(pid: str, body: Reviewer, db: Session = Depends(get_db)):
    _guard(review.confirm, db, _problem(db, pid), body.reviewer)
    return {"ok": True}


@router.post("/problems/{pid}/status")
def set_status(pid: str, body: StatusIn, db: Session = Depends(get_db)):
    p = _guard(review.set_status, db, _problem(db, pid), body.status, body.reviewer)
    return {"status": p.status}


@router.post("/problems/{pid}/rename")
def rename(pid: str, body: RenameIn, db: Session = Depends(get_db)):
    _guard(review.rename, db, _problem(db, pid), body.reviewer, body.name, body.definition)
    search.invalidate()
    return {"ok": True}


@router.post("/problems/{pid}/split")
def split(pid: str, body: SplitIn, db: Session = Depends(get_db)):
    new = _guard(review.split, db, _problem(db, pid), body.reviewer, body.claim_ids, body.name, body.definition)
    status.refresh(db)
    search.invalidate()
    return {"problem_id": new.id}


@router.post("/claims/{claim_id}/detach")
def detach(claim_id: int, body: Reviewer, db: Session = Depends(get_db)):
    c = db.get(Claim, claim_id)
    if c is None or c.problem_id is None:
        raise HTTPException(404, "That passage is not attached to a problem.")
    review.detach(db, c, body.reviewer)
    status.refresh(db)
    return {"ok": True}


@router.post("/pipeline/run")
def run_pipeline(body: RunIn):
    if not pipeline.start_async("manual", per_category=max(10, min(500, body.per_category))):
        raise HTTPException(409, "A pipeline run is already in progress.")
    return {"started": True}


# ------------------------------------------------------------------ gold set
@router.get("/gold/next")
def gold_next(db: Session = Depends(get_db)):
    """A source that has extracted claims and no gold labels yet, split into sentences for labelling."""
    labelled = {g.source_id for g in db.query(GoldLabel.source_id).distinct()}
    q = db.query(Source).filter(Source.extracted.is_(True)).order_by(Source.curated.desc(), Source.id.desc())
    src = next((s for s in q.limit(400) if s.id not in labelled), None)
    if src is None:
        return {"source": None}
    sents = extract.split_sentences(src.abstract)
    return {"source": dict(id=src.id, title=src.title, url=src.url), "sentences": [dict(i=i, text=t) for i, (_, _, t) in enumerate(sents)],
            "labelled_sources": len(labelled)}


@router.post("/gold")
def gold_save(body: GoldIn, db: Session = Depends(get_db)):
    src = db.get(Source, body.source_id)
    if src is None:
        raise HTTPException(404, "No such source.")
    n = len(extract.split_sentences(src.abstract))
    db.query(GoldLabel).filter(GoldLabel.source_id == src.id).delete()
    for i in range(n):
        label = body.labels.get(str(i), "none")
        if label not in ("gap", "result", "none"):
            raise HTTPException(422, "Labels must be gap, result or none.")
        db.add(GoldLabel(source_id=src.id, sentence_idx=i, label=label, labelled_by=body.reviewer))
    db.commit()
    return {"saved": n}


@router.get("/gold/metrics")
def gold_metrics(db: Session = Depends(get_db)):
    """Sentence-level precision and recall of the extractor that produced the stored claims."""
    labels = db.query(GoldLabel).all()
    by_src: dict[int, dict[int, str]] = {}
    for g in labels:
        by_src.setdefault(g.source_id, {})[g.sentence_idx] = g.label
    tp = {"gap": 0, "result": 0}
    pred = {"gap": 0, "result": 0}
    gold = {"gap": 0, "result": 0}
    for sid, lab in by_src.items():
        src = db.get(Source, sid)
        sents = extract.split_sentences(src.abstract)
        claims = {c.start_char: c for c in db.query(Claim).filter(Claim.source_id == sid)}
        for i, (start, end, _) in enumerate(sents):
            c = next((c for s0, c in claims.items() if start <= s0 < end), None)
            p = None if c is None else ("gap" if c.type in GAP_TYPES else "result")
            g = lab.get(i, "none")
            for k in ("gap", "result"):
                pred[k] += p == k
                gold[k] += g == k
                tp[k] += p == k and g == k
    def pr(k):
        return dict(precision=round(tp[k] / pred[k], 3) if pred[k] else None, recall=round(tp[k] / gold[k], 3) if gold[k] else None,
                    predicted=pred[k], gold=gold[k], correct=tp[k])
    return dict(sources=len(by_src), sentences=len(labels), gap=pr("gap"), result=pr("result"),
                note="Small gold sets give noisy estimates. The doc's target is a set large enough to gate every pipeline change.")
