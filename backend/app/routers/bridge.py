"""Bridge API: ranked problems, starter projects, the project workspace, the gallery, and the
frontier-explanation test from the design doc's success criteria."""
import re

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from ..bridge import mentor, projects
from ..bridge.readiness import Graph, rank
from ..db import get_db
from ..learning import bkt, grading
from ..learning.bkt import Progress
from ..models import OpenProblem
from .frontier import _counts, problem_summary

router = APIRouter(prefix="/api")


class WithProgress(BaseModel):
    progress: Progress = Field(default_factory=Progress)


class StartIn(BaseModel):
    problem_id: str
    template: str
    profile: dict = {}


class ProjectIn(BaseModel):
    project: dict


class FrontierTestIn(BaseModel):
    built: str = Field("", max_length=5000)
    cannot: str = Field("", max_length=5000)
    action: str = Field("", max_length=5000)


@router.post("/bridge")
def bridge(body: WithProgress, db: Session = Depends(get_db)):
    pr = bkt.load(body.progress)
    profile = pr["profile"]
    g = Graph(db)
    problems = db.query(OpenProblem).filter(OpenProblem.published.is_(True)).all()
    by_id = {p.id: p for p in problems}
    total, unrev = _counts(db)
    ranked = rank(g, profile, problems, bkt.mastery_map(pr))
    out = []
    for i, r in enumerate(ranked):
        p = by_id[r["problem_id"]]
        row = {**r, "rank": i + 1, "problem": problem_summary(p, total.get(p.id, 0), unrev.get(p.id, 0))}
        if i < 3:  # the doc: propose 2-3 scoped starter projects for the best fits
            row["projects"] = [projects.draft(db, p, profile, k, use_llm=False) for k in projects.choose_templates(p, profile)]
        out.append(row)
    counts = {s: sum(1 for r in ranked if r["readiness"]["state"] == s) for s in ("ready", "close", "not_yet")}
    return dict(ranked=out, counts=counts, profile=profile)


@router.post("/bridge/{problem_id}/projects")
def starter_projects(problem_id: str, body: WithProgress, db: Session = Depends(get_db)):
    p = db.get(OpenProblem, problem_id)
    if p is None:
        raise HTTPException(404, "No such open problem.")
    profile = bkt.load(body.progress)["profile"]
    # Listing uses the template text; the language model (if configured) only drafts a plan once a project is started.
    return [projects.draft(db, p, profile, k, use_llm=False) for k in projects.choose_templates(p, profile)]


def checked(project: dict) -> dict:
    return {**project, "checklist": mentor.critique(project), "missing": projects.submission_problems(project)}


@router.post("/projects/start")
def start_project(body: StartIn, db: Session = Depends(get_db)):
    """Draft a new project. The browser keeps it; nothing is stored here."""
    p = db.get(OpenProblem, body.problem_id)
    if p is None or body.template not in projects.TEMPLATES:
        raise HTTPException(404, "No such problem or project template.")
    plan = projects.draft(db, p, body.profile, body.template)
    return checked(dict(title=plan["title"], template=body.template, problem=dict(id=p.id, name=p.name, definition=p.definition),
                        plan=plan, starter=projects.TEMPLATES[body.template]["code"], prediction="", results="", writeup=dict(summary="", known="", believed="", unknown="")))


@router.post("/projects/check")
def check_project(body: ProjectIn):
    return checked(body.project)


# ------------------------------------------------------------------ frontier-explanation test
BUILT_RUBRIC = [
    dict(point="Pretraining: next-token prediction on a very large corpus", any=["pretrain", "pre-train", "next token", "next-token", "next word", "large corpus", "huge amount of text"]),
    dict(point="The architecture and scale: transformer / attention, with parameters, data and compute", any=["transformer", "attention", "parameters", "compute", "scal"]),
    dict(point="A later stage that shapes behaviour: fine-tuning, instruction tuning or human feedback", any=["fine-tun", "finetun", "fine tun", "instruction", "human feedback", "rlhf", "post-train", "reinforcement learning"]),
]
ACTION_RUBRIC = [
    dict(point="Names a concrete kind of action", any=["replicat", "reproduc", "evaluat", "benchmark", "test set", "dataset", "ablation", "experiment", "measure",
                                                      "failure analysis", "collect", "policy", "map", "audit", "build", "write"]),
    dict(point="Scopes it: says what would be produced or how long it would take", any=["items", "examples", "week", "hours", "table", "report", "result", "count", "compare", "sample", "data card", "score"]),
]


@router.post("/frontier-test")
def frontier_test(body: FrontierTestIn, db: Session = Depends(get_db)):
    """Explain how a modern model is built, three things it cannot yet do, and one action on one of them."""
    built = grading.grade("Explain how a modern AI model is built.", BUILT_RUBRIC, body.built)
    named = []
    text = body.cannot
    for p in db.query(OpenProblem).filter(OpenProblem.published.is_(True)).all():
        pats = (p.keywords or []) + [re.escape(p.name)] + [re.escape(a) for a in (p.aliases or [])]
        if any(re.search(k, text, re.I) for k in pats):
            named.append(dict(id=p.id, name=p.name))
    areas = {db.get(OpenProblem, n["id"]).area for n in named}
    cannot_ok = len(named) >= 3 and len(body.cannot.split()) >= 30
    action = grading.grade("Describe one action you could take on one of them.", ACTION_RUBRIC, body.action)
    passed = built["passed"] and cannot_ok and action["passed"]
    return dict(passed=passed, built=built, action=action,
                cannot=dict(ok=cannot_ok, named=named, areas=sorted(areas),
                            feedback=(f"You named {len(named)} open problems from the map." if cannot_ok else
                                      f"Recognised {len(named)} open problem(s) from the map; three are needed, each described in a sentence. "
                                      "Use the terms the map uses so they can be matched.")))
