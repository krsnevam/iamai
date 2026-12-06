"""Stages 4 and 5: track each problem's status and trend, and score it.

Every number is computed from attached evidence and stored with its basis, so the UI can show how
a score came about. Scores from a handful of sources are marked low-evidence, not hidden.
"""
from collections import Counter, defaultdict

from sqlalchemy.orm import Session

from .. import config
from ..models import Benchmark, Claim, Concept, OpenProblem, ProblemConcept, ReviewItem, Source, now
from .extract import GAP_TYPES

COMPUTE_ACCESS = {"none": 1.0, "cpu": 0.9, "small_gpu": 0.5, "gpu": 0.2}
STATUS_LABELS = {"open": "Open", "partial": "Partial progress", "contested": "Contested", "largely_solved": "Largely solved"}


def epistemic_label(p: OpenProblem, n_evidence: int, unreviewed: int) -> str:
    """known: an expert reviewed the entry and nothing new has arrived since.
    believed: there is cited evidence, but it (or some of it) has not been expert-reviewed.
    unknown: no cited evidence is attached, so the map makes no claim about status."""
    if n_evidence == 0:
        return "unknown"
    if p.last_reviewed_at is not None and unreviewed == 0:
        return "known"
    return "believed"


def staleness(p: OpenProblem, unreviewed: int) -> dict:
    t = now()
    reasons = []
    if unreviewed:
        reasons.append(f"{unreviewed} new piece{'s' if unreviewed != 1 else ''} of evidence not yet reviewed")
    if p.last_reviewed_at is None:
        reasons.append("never expert-reviewed")
    elif (t - p.last_reviewed_at).days > config.STALE_AFTER_DAYS:
        reasons.append(f"last reviewed {(t - p.last_reviewed_at).days} days ago")
    return {"stale": bool(reasons), "reasons": reasons}


def refresh(db: Session) -> dict:
    """Recompute trend and scores for every problem; propose status changes; rebuild benchmark tracks."""
    t = now()
    problems = db.query(OpenProblem).all()
    rows = (db.query(Claim, Source).join(Source, Claim.source_id == Source.id).filter(Claim.problem_id.is_not(None)).all())
    by_problem: dict[str, list] = defaultdict(list)
    for c, s in rows:
        by_problem[c.problem_id].append((c, s))

    recent_counts = {}
    for p in problems:
        ev = by_problem.get(p.id, [])
        recent_counts[p.id] = len({s.id for c, s in ev if s.date and (t - s.date).days <= 365})
    max_sources = max([len({s.id for _, s in by_problem.get(p.id, [])}) for p in problems] + [1])
    ranked = sorted(recent_counts.values())

    diff = {c.id: c.difficulty for c in db.query(Concept).all()}
    req = defaultdict(list)
    for pc in db.query(ProblemConcept).all():
        req[pc.problem_id].append(pc.concept_id)

    proposals = 0
    for p in problems:
        ev = by_problem.get(p.id, [])
        sources = {s.id: s for _, s in ev}
        n_src = len(sources)
        gaps = [c for c, _ in ev if c.type in GAP_TYPES]
        results = [c for c, _ in ev if c.type == "result"]
        curated = len({s.id for s in sources.values() if s.curated})
        months = Counter()
        for c, s in ev:
            if s.date:
                months[s.date.strftime("%Y-%m")] += 1
        r90 = [c for c, s in ev if c.type == "result" and s.date and (t - s.date).days <= 90]
        g90 = [c for c, s in ev if c.type in GAP_TYPES and s.date and (t - s.date).days <= 90]
        authors = Counter(a for s in sources.values() for a in (s.authors or [])[:1])  # first authors as a proxy for groups

        import math
        importance = 0.6 * (math.log1p(n_src) / math.log1p(max_sources)) + 0.4 * min(1.0, curated / 3)
        below = sum(1 for v in ranked if v < recent_counts[p.id])
        neglectedness = 1 - below / max(1, len(ranked) - 1)
        tractability = (len(results) + 1) / (len(results) + len(gaps) + 2)
        load = sum(diff.get(c, 3) for c in req[p.id]) / max(1, len(req[p.id])) / 5
        accessibility = COMPUTE_ACCESS.get(p.compute, 0.5) * (1 - 0.5 * load)
        p.importance, p.neglectedness = round(importance, 3), round(neglectedness, 3)
        p.tractability, p.accessibility = round(tractability, 3), round(accessibility, 3)
        p.trend = {
            "by_month": dict(sorted(months.items())[-18:]),
            "sources": n_src, "curated_sources": curated, "gap_claims": len(gaps), "result_claims": len(results),
            "results_last_90d": len(r90), "gaps_last_90d": len(g90), "recent_sources_12m": recent_counts[p.id],
            "groups": len(authors), "top_authors": [a for a, _ in authors.most_common(5)],
            "low_evidence": n_src < 3,
            "basis": {
                "importance": f"{n_src} sources attached (most on the map: {max_sources}); {curated} curated survey/report sources mention it. Citation counts are not yet ingested.",
                "neglectedness": f"{recent_counts[p.id]} sources in the last 12 months; ranked against the other problems on the map.",
                "tractability": f"{len(results)} result claims against {len(gaps)} gap claims attached.",
                "accessibility": f"Minimum compute: {p.compute}. Average difficulty of required concepts: {load * 5:.1f}/5.",
            },
        }
        # A status never changes automatically. The engine can only propose, with the evidence attached.
        if p.status == "open" and len(r90) >= 5 and len({c.source_id for c in r90}) >= 3:
            dup = db.query(ReviewItem).filter(ReviewItem.kind == "status_change").all()
            recent = [d for d in dup if d.payload.get("problem_id") == p.id and
                      (d.status == "pending" or (d.resolved_at and (t - d.resolved_at).days < 30))]
            if not recent:
                db.add(ReviewItem(kind="status_change", payload={
                    "problem_id": p.id, "from": p.status, "to": "partial",
                    "reason": f"{len(r90)} result claims from {len({c.source_id for c in r90})} sources in the last 90 days.",
                    "claim_ids": [c.id for c in r90[:12]]}))
                proposals += 1

    # benchmark tracks: best reported score over time, always labelled with where it came from
    tracks: dict[str, list] = defaultdict(list)
    for c, s in db.query(Claim, Source).join(Source, Claim.source_id == Source.id).filter(Claim.benchmark.is_not(None)).all():
        if c.score is not None and s.date:
            tracks[c.benchmark].append({"date": s.date.strftime("%Y-%m-%d"), "score": c.score, "claim_id": c.id,
                                        "self_reported": c.self_reported, "problem_id": c.problem_id})
    for name, pts in tracks.items():
        b = db.query(Benchmark).filter(Benchmark.name == name).first()
        if b is None:
            b = Benchmark(name=name)
            db.add(b)
        b.scores = sorted(pts, key=lambda x: x["date"])
    db.commit()
    return {"problems": len(problems), "status_proposals": proposals, "benchmarks": len(tracks)}
