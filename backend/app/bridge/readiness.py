"""Readiness check and ranking: which open problems is this learner ready to work on?"""
from collections import defaultdict

from sqlalchemy.orm import Session

from .. import config
from ..models import Concept, ConceptPrereq, OpenProblem, ProblemConcept

THR = config.MASTERY_THRESHOLD
COMPUTE_LEVEL = {"none": 0, "cpu": 1, "small_gpu": 2, "gpu": 3}
CLOSE_WITHIN = 3


class Graph:
    def __init__(self, db: Session):
        self.concepts = {c.id: c for c in db.query(Concept).all()}
        self.prereqs: dict[str, list[str]] = defaultdict(list)
        for e in db.query(ConceptPrereq).all():
            self.prereqs[e.concept_id].append(e.prereq_id)
        self.required: dict[str, list[str]] = defaultdict(list)
        for pc in db.query(ProblemConcept).all():
            self.required[pc.problem_id].append(pc.concept_id)

    def gap_path(self, required: list[str], mastery: dict[str, float]) -> list[str]:
        """Unmastered required concepts plus their unmastered prerequisites, in an order that can be studied."""
        seen: list[str] = []

        def visit(c: str):
            if c in seen or mastery.get(c, config.PRIOR_MASTERY) >= THR:
                return
            for p in sorted(self.prereqs[c], key=lambda x: self.concepts[x].order):
                visit(p)
            seen.append(c)

        for c in sorted(required, key=lambda x: self.concepts[x].order):
            visit(c)
        return seen


def readiness(g: Graph, problem_id: str, mastery: dict[str, float]) -> dict:
    req = g.required[problem_id]
    path = g.gap_path(req, mastery)
    missing_direct = [c for c in req if mastery.get(c, config.PRIOR_MASTERY) < THR]
    state = "ready" if not path else ("close" if len(path) <= CLOSE_WITHIN else "not_yet")
    label = "Ready" if state == "ready" else (f"{len(path)} concept{'s' if len(path) != 1 else ''} away" if state == "close" else "Not yet")
    return dict(
        state=state, label=label, gap=len(path),
        required=[dict(id=c, name=g.concepts[c].name, p=round(mastery.get(c, config.PRIOR_MASTERY), 3),
                       mastered=mastery.get(c, 0) >= THR, module_id=g.concepts[c].module_id, layer=g.concepts[c].layer) for c in req],
        path=[dict(id=c, name=g.concepts[c].name, module_id=g.concepts[c].module_id, layer=g.concepts[c].layer,
                   required=c in missing_direct) for c in path],
        fit=round(sum(mastery.get(c, config.PRIOR_MASTERY) for c in req) / max(1, len(req)), 3))


def rank(g: Graph, profile: dict, problems: list[OpenProblem], mastery: dict[str, float]) -> list[dict]:
    """score = fit to mastery x interest match x problem score x feasibility (design doc, section 6)."""
    out = []
    budget = COMPUTE_LEVEL.get(profile.get('compute_budget', 'cpu'), 1)
    hours = profile.get('hours_per_week') or 5
    for p in problems:
        r = readiness(g, p.id, mastery)
        fit = max(0.05, r["fit"])
        shared = sorted(set(p.tracks or []) & set(profile.get('goals') or []))
        interest = 1.0 if shared else (0.75 if not profile.get('goals') else 0.5)
        problem_score = max(0.1, 0.4 * p.importance + 0.3 * p.neglectedness + 0.3 * p.tractability)
        short = COMPUTE_LEVEL.get(p.compute, 1) - budget
        compute_f = 1.0 if short <= 0 else (0.5 if short == 1 else 0.15)
        time_f = 1.0 if hours >= 5 else (0.8 if hours >= 2 else 0.6)
        feasibility = compute_f * time_f
        score = fit * interest * problem_score * feasibility
        out.append(dict(problem_id=p.id, score=round(score, 4), readiness=r,
                        factors=dict(fit=round(fit, 2), interest=interest, problem=round(problem_score, 2), feasibility=round(feasibility, 2)),
                        why=dict(
                            fit=f"You have mastered {sum(c['mastered'] for c in r['required'])} of its {len(r['required'])} required concepts.",
                            interest=("Matches your goals: " + ", ".join(shared)) if shared else "Outside the goals you selected.",
                            problem=f"Importance {p.importance:.2f}, neglectedness {p.neglectedness:.2f}, tractability {p.tractability:.2f}.",
                            feasibility=("Fits your compute." if short <= 0 else f"Needs more compute than your budget ({p.compute}).")
                                        + ("" if hours >= 5 else f" You have {hours} h/week, so expect it to take longer."))))
    out.sort(key=lambda x: -x["score"])
    return out
