"""Frontier Engine API: the open-problem map, problem pages, changelog and coverage."""
from collections import Counter

from fastapi import APIRouter, Body, Depends, HTTPException
from sqlalchemy import func
from sqlalchemy.orm import Session

from .. import config, embeddings, llm
from ..bridge.readiness import Graph, readiness
from ..db import get_db
from ..frontier import ingest, pipeline, status
from ..frontier.extract import GAP_TYPES
from ..learning import bkt
from ..learning.bkt import Progress
from ..models import Benchmark, ChangelogEntry, Claim, OpenProblem, PipelineRun, ReviewItem, Source
from ..seed.problems import TAXONOMY

router = APIRouter(prefix="/api/frontier")


def problem_summary(p: OpenProblem, n_evidence: int, unreviewed: int) -> dict:
    return dict(id=p.id, name=p.name, definition=p.definition, category=p.category, area=p.area, status=p.status,
                status_label=status.STATUS_LABELS[p.status], label=status.epistemic_label(p, n_evidence, unreviewed),
                importance=p.importance, neglectedness=p.neglectedness, tractability=p.tractability, accessibility=p.accessibility,
                compute=p.compute, tracks=p.tracks, origin=p.origin, evidence=n_evidence, unreviewed=unreviewed,
                sources=(p.trend or {}).get("sources", 0), low_evidence=(p.trend or {}).get("low_evidence", True),
                results_last_90d=(p.trend or {}).get("results_last_90d", 0),
                last_reviewed_by=p.last_reviewed_by, last_reviewed_at=p.last_reviewed_at.isoformat() if p.last_reviewed_at else None,
                staleness=status.staleness(p, unreviewed))


def _counts(db: Session) -> tuple[dict, dict]:
    total = dict(db.query(Claim.problem_id, func.count()).filter(Claim.problem_id.is_not(None)).group_by(Claim.problem_id).all())
    unrev = dict(db.query(Claim.problem_id, func.count()).filter(Claim.problem_id.is_not(None), Claim.reviewed.is_(False)).group_by(Claim.problem_id).all())
    return total, unrev


@router.get("/map")
def get_map(db: Session = Depends(get_db)):
    return _map(db, None)


@router.post("/map")
def get_map_for(progress: Progress | None = Body(None, embed=True), db: Session = Depends(get_db)):
    """The map with readiness computed from the progress the browser sent."""
    return _map(db, bkt.load(progress))


def _map(db: Session, progress: dict | None):
    total, unrev = _counts(db)
    problems = db.query(OpenProblem).filter(OpenProblem.published.is_(True)).all()
    g = Graph(db) if progress else None
    mm = bkt.mastery_map(progress) if progress else {}
    groups = []
    for key, tax in TAXONOMY.items():
        items = []
        for p in sorted([p for p in problems if p.category == key], key=lambda p: (tax["areas"].index(p.area) if p.area in tax["areas"] else 99, p.name)):
            row = problem_summary(p, total.get(p.id, 0), unrev.get(p.id, 0))
            if g:
                r = readiness(g, p.id, mm)
                row["readiness"] = dict(state=r["state"], label=r["label"], gap=r["gap"])
            items.append(row)
        groups.append(dict(key=key, label=tax["label"], areas=tax["areas"], problems=items))
    last = db.query(PipelineRun).filter(PipelineRun.status == "succeeded").order_by(PipelineRun.id.desc()).first()
    newest = db.query(func.max(Source.date)).filter(Source.type == "paper").scalar()
    return dict(groups=groups, totals=dict(problems=len(problems), sources=db.query(Source).count(), claims=db.query(Claim).count(),
                                           attached=sum(total.values()), reviewed_problems=sum(1 for p in problems if p.last_reviewed_at)),
                last_run=last.finished_at.isoformat() if last and last.finished_at else None,
                newest_source=newest.isoformat() if newest else None, running=pipeline.running())


@router.get("/problems/{problem_id}")
def get_problem(problem_id: str, db: Session = Depends(get_db)):
    return _problem(db, problem_id, None)


@router.post("/problems/{problem_id}")
def get_problem_for(problem_id: str, progress: Progress | None = Body(None, embed=True), db: Session = Depends(get_db)):
    return _problem(db, problem_id, bkt.load(progress))


def _problem(db: Session, problem_id: str, progress: dict | None):
    p = db.get(OpenProblem, problem_id)
    if p is None or not p.published:
        raise HTTPException(404, "No such open problem on the map.")
    rows = (db.query(Claim, Source).join(Source, Claim.source_id == Source.id).filter(Claim.problem_id == p.id)
            .order_by(Source.date.desc()).all())
    evidence = [dict(id=c.id, type=c.type, text=c.text, start=c.start_char, end=c.end_char, reviewed=c.reviewed,
                     self_reported=c.self_reported, similarity=round(c.similarity, 2), extractor=c.extractor,
                     benchmark=c.benchmark, score=c.score,
                     source=dict(id=s.id, title=s.title, url=s.url, type=s.type, curated=s.curated, peer_reviewed=s.peer_reviewed,
                                 authors=(s.authors or [])[:4], n_authors=len(s.authors or []), venue=s.venue,
                                 date=s.date.strftime("%Y-%m-%d") if s.date else None)) for c, s in rows]
    per_source = Counter(s.id for _, s in rows)
    srcs = {s.id: s for _, s in rows}
    key = sorted(srcs.values(), key=lambda s: (not s.curated, -per_source[s.id], -(s.date.timestamp() if s.date else 0)))[:6]
    unrev = sum(1 for c, _ in rows if not c.reviewed)
    out = problem_summary(p, len(rows), unrev)
    out.update(aliases=p.aliases, trend=p.trend or {}, evidence=evidence,
               gaps=sum(1 for c, _ in rows if c.type in GAP_TYPES), results=sum(1 for c, _ in rows if c.type == "result"),
               key_sources=[dict(title=s.title, url=s.url, curated=s.curated, type=s.type, year=s.date.year if s.date else None,
                                 authors=(s.authors or [])[:3], passages=per_source[s.id]) for s in key],
               benchmarks=[dict(name=b.name, saturation=b.saturation_status, points=[x for x in b.scores if x.get("problem_id") == p.id])
                           for b in db.query(Benchmark).all() if any(x.get("problem_id") == p.id for x in b.scores)],
               changelog=[dict(kind=e.kind, summary=e.summary, label=e.label, at=e.created_at.isoformat())
                          for e in db.query(ChangelogEntry).filter(ChangelogEntry.problem_id == p.id).order_by(ChangelogEntry.id.desc()).limit(20)])
    g = Graph(db)
    out["readiness"] = readiness(g, p.id, bkt.mastery_map(progress) if progress else {})
    out["has_progress"] = progress is not None
    return out


@router.get("/changelog")
def changelog(db: Session = Depends(get_db)):
    names = {p.id: p.name for p in db.query(OpenProblem).all()}
    rows = db.query(ChangelogEntry).order_by(ChangelogEntry.id.desc()).limit(200).all()
    return [dict(id=e.id, kind=e.kind, summary=e.summary, label=e.label, problem_id=e.problem_id, problem=names.get(e.problem_id),
                 at=e.created_at.isoformat()) for e in rows]


@router.get("/status")
def engine_status(db: Session = Depends(get_db)):
    runs = db.query(PipelineRun).order_by(PipelineRun.id.desc()).limit(8).all()
    by_type = dict(db.query(Source.type, func.count()).group_by(Source.type).all())
    cats = Counter()
    months = Counter()
    for s in db.query(Source).all():
        cats.update((s.categories or [])[:1])
        if s.date:
            months[s.date.strftime("%Y-%m")] += 1
    claim_types = dict(db.query(Claim.type, func.count()).group_by(Claim.type).all())
    newest = db.query(func.max(Source.date)).filter(Source.type == "paper").scalar()
    from ..models import now
    return dict(
        running=pipeline.running(),
        runs=[dict(id=r.id, status=r.status, stage=r.stage, trigger=r.trigger, started=r.started_at.isoformat(),
                   finished=r.finished_at.isoformat() if r.finished_at else None, stats=r.stats, error=r.error[:400]) for r in runs],
        sources=dict(total=sum(by_type.values()), by_type=by_type, primary_categories=dict(cats.most_common(12)),
                     by_month=dict(sorted(months.items())[-12:]), languages={"en": sum(by_type.values())},
                     regions="not tracked yet: arXiv metadata carries no region",
                     not_yet_covered=ingest.SOURCES_NOT_YET_COVERED),
        claims=dict(total=sum(claim_types.values()), by_type=claim_types,
                    attached=db.query(Claim).filter(Claim.problem_id.is_not(None)).count()),
        lag_days=(now() - newest).days if newest else None,
        pending_review=db.query(ReviewItem).filter(ReviewItem.status == "pending").count(),
        schedule=f"every {config.INGEST_INTERVAL_HOURS:g} hours" if config.SCHEDULER_ENABLED else "off",
        embeddings=embeddings.backend(), llm=llm.status())


@router.get("/papers/{arxiv_id:path}")
def get_paper(arxiv_id: str, db: Session = Depends(get_db)):
    """One paper on the map, for reading inside the app: its details, its abstract and the passages the map took from it.
    The PDF itself is fetched by the browser straight from arXiv, so it never passes through this server."""
    s = db.query(Source).filter(Source.external_id == f"arxiv:{arxiv_id}").first()
    if s is None:
        raise HTTPException(404, "That paper isn't on the map.")
    problems = {p.id: p.name for p in db.query(OpenProblem).filter(OpenProblem.published.is_(True))}
    passages = [dict(type=c.type, text=c.text, problem=dict(id=c.problem_id, name=problems[c.problem_id]) if c.problem_id in problems else None)
                for c in db.query(Claim).filter(Claim.source_id == s.id).order_by(Claim.start_char)]
    return dict(id=arxiv_id, title=s.title, authors=s.authors or [], date=s.date.strftime("%Y-%m-%d") if s.date else None,
                venue=s.venue, type=s.type, curated=s.curated, peer_reviewed=s.peer_reviewed, abstract=s.abstract or "",
                url=s.url, pdf=f"https://arxiv.org/pdf/{arxiv_id}", passages=passages)
