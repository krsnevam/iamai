"""Learning Engine API: placement, path, modules, labs, mastery checks, review, tutor, nuance labs.

The server keeps no learner data. Endpoints that need a learner's progress take it in the request
body (`progress`, as the browser stores it) and return it updated; the browser saves it.
"""
import random

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from .. import config, llm, sandbox
from ..db import get_db
from ..learning import bkt, grading, nuance, planner, probe_model, tutor
from ..learning.bkt import Progress
from ..models import Concept, Content, Module, Question

router = APIRouter(prefix="/api")
GOALS = {"build": "Build models and systems", "understand": "Understand how models work inside", "measure": "Measure and evaluate what models can do",
         "align": "Make models safe and aligned", "apply": "Apply AI in a field such as health or education", "govern": "Shape policy and governance"}


class WithProgress(BaseModel):
    progress: Progress = Field(default_factory=Progress)


class PlaceIn(WithProgress):
    goals: list[str] = []
    background: str = ""
    compute_budget: str = "cpu"
    hours_per_week: int = Field(5, ge=1, le=60)
    language: str = "English"
    answers: dict[str, int | None] = {}


class RunIn(WithProgress):
    code: str = Field(max_length=40_000)


class AnswerIn(WithProgress):
    choice: int | None = None
    text: str | None = Field(None, max_length=6000)


class TutorIn(BaseModel):
    thread: str = "general"
    message: str = Field(min_length=1, max_length=4000)
    history: list[dict] = []
    profile: dict = {}
    project: dict | None = None


class NuanceMessageIn(BaseModel):
    turns: list[dict] = []
    message: str = Field(min_length=1, max_length=4000)
    document: str | None = Field(None, max_length=8000)


class BenchIn(BaseModel):
    turns: list[dict] = []
    which: str
    items: list[dict] = []


class NuanceSubmitIn(WithProgress):
    turns: list[dict] = []
    flag: int | None = None
    judgements: dict[str, bool] = {}
    reflection: str = Field("", max_length=4000)


def names(db: Session) -> dict[str, str]:
    return {c.id: c.name for c in db.query(Concept).all()}


@router.get("/meta")
def meta():
    return {"goals": GOALS, "llm": llm.status(), "sandbox": sandbox.isolation(), "mastery_threshold": config.MASTERY_THRESHOLD,
            "stores_learner_data": False}


@router.get("/progress/blank")
def blank_progress():
    return bkt.blank()


# ------------------------------------------------------------------ placement
@router.get("/diagnostic")
def diagnostic(db: Session = Depends(get_db)):
    modules = {m.id: m for m in db.query(Module).all()}
    qs = db.query(Question).filter(Question.diagnostic.is_(True)).all()
    qs.sort(key=lambda q: (modules[q.module_id].order, q.id))
    return [dict(id=q.id, module=modules[q.module_id].title, prompt=q.prompt, options=q.options) for q in qs]


@router.post("/place")
def place(body: PlaceIn, db: Session = Depends(get_db)):
    """Placement from the short quiz. Starts from fresh progress: placing again starts over."""
    pr = bkt.blank()
    pr["profile"].update(goals=[g for g in body.goals if g in GOALS], background=body.background[:200], compute_budget=body.compute_budget,
                         hours_per_week=body.hours_per_week, language=body.language[:40] or "English", placed=True)
    nm = names(db)
    by_module: dict[str, list[bool]] = {}
    for q in db.query(Question).filter(Question.diagnostic.is_(True)).all():
        choice = body.answers.get(q.id)
        correct = choice is not None and choice == q.answer_index
        by_module.setdefault(q.module_id, []).append(correct)
        cid = q.concept_ids[0]
        bkt.record(pr, [cid], "diagnostic", correct, f"diagnostic:{q.id}", nm)
        if correct:
            bkt.set_prior(pr, cid, 0.55, f"diagnostic:{q.id}")
    pr["counted"] = {}  # placement answers never block later evidence
    placement = []
    for m in db.query(Module).order_by(Module.order).all():
        res = by_module.get(m.id, [])
        prior = {2: 0.45, 1: 0.25}.get(sum(res))
        if prior:  # placement prior for the module's other concepts; never enough for mastery on its own
            for c in db.query(Concept).filter(Concept.module_id == m.id):
                bkt.set_prior(pr, c.id, prior, f"placement:{m.id}")
        placement.append(dict(module=m.title, correct=sum(res), of=len(res),
                              reading={2: "You know a fair bit already", 1: "Some of this is familiar", 0: "Start from the beginning"}[sum(res)]))
    return {"progress": pr, "placement": placement}


@router.post("/profile")
def set_profile(body: PlaceIn):
    """Change goals, time or compute without redoing placement."""
    pr = bkt.load(body.progress)
    pr["profile"].update(goals=[g for g in body.goals if g in GOALS], background=body.background[:200], compute_budget=body.compute_budget,
                         hours_per_week=body.hours_per_week, language=body.language[:40] or "English")
    return {"progress": pr}


# ------------------------------------------------------------------ path, modules, mastery
@router.post("/path")
def get_path(body: WithProgress, db: Session = Depends(get_db)):
    return planner.path(db, bkt.load(body.progress))


@router.get("/modules")
def list_modules(db: Session = Depends(get_db)):
    return [dict(id=m.id, order=m.order, title=m.title, summary=m.summary) for m in db.query(Module).order_by(Module.order)]


def _lab_out(c: Content, passed: bool, locked: bool = False) -> dict:
    out = dict(id=c.id, type=c.type, title=c.title, body=c.body, locked=locked, n_hints=len(c.hints), concepts=c.concept_ids, passed=passed)
    if not locked:
        out["starter"] = c.starter_code
    return out


@router.post("/modules/{module_id}")
def get_module(module_id: str, body: WithProgress, db: Session = Depends(get_db)):
    m = db.get(Module, module_id)
    if m is None:
        raise HTTPException(404, "No such module.")
    pr = bkt.load(body.progress)
    labs = set(pr["done"]["labs"])
    contents = {c.type: c for c in db.query(Content).filter(Content.module_id == module_id)}
    lab = _lab_out(contents["lab"], contents["lab"].id in labs)
    challenge = _lab_out(contents["challenge"], contents["challenge"].id in labs, locked=not lab["passed"])
    concepts = db.query(Concept).filter(Concept.module_id == module_id).order_by(Concept.order).all()
    nm = {c.id: c.name for c in concepts}
    questions = [dict(id=q.id, kind=q.kind, prompt=q.prompt, options=q.options, concepts=[nm.get(c, c) for c in q.concept_ids])
                 for q in db.query(Question).filter(Question.module_id == module_id).order_by(Question.kind.desc(), Question.id)]
    prev = db.query(Module).filter(Module.order == m.order - 1).first()
    nxt = db.query(Module).filter(Module.order == m.order + 1).first()
    return dict(id=m.id, order=m.order, title=m.title, summary=m.summary, explanation=contents["explanation"].body,
                concepts=[dict(id=c.id, name=c.name, description=c.description, p=round(bkt.p_of(pr, c.id), 3),
                               mastered=bkt.p_of(pr, c.id) >= config.MASTERY_THRESHOLD) for c in concepts],
                lab=lab, challenge=challenge, questions=questions,
                prev=dict(id=prev.id, title=prev.title) if prev else None, next=dict(id=nxt.id, title=nxt.title) if nxt else None)


@router.post("/labs/{content_id}/run")
def run_lab(content_id: str, body: RunIn, db: Session = Depends(get_db)):
    c = db.get(Content, content_id)
    if c is None or c.type not in ("lab", "challenge"):
        raise HTTPException(404, "No such lab.")
    pr = bkt.load(body.progress)
    if c.type == "challenge" and c.id.replace("-challenge", "-lab") not in pr["done"]["labs"]:
        raise HTTPException(403, "Pass the lab first; the challenge builds on it.")
    res = sandbox.run(body.code, c.check_code)
    first_pass = res["passed"] and c.id not in pr["done"]["labs"]
    # Only a first pass is evidence. Failed runs are part of working, not evidence of not knowing.
    changes = bkt.record(pr, c.concept_ids, c.type, True, f"{c.type}:{c.id}", names(db)) if first_pass else []
    if res["passed"]:
        bkt.mark(pr, "labs", c.id)
    return {**res, "changes": changes, "progress": pr}


@router.get("/labs/{content_id}/hint")
def lab_hint(content_id: str, n: int = 0, db: Session = Depends(get_db)):
    c = db.get(Content, content_id)
    if c is None or not c.hints:
        raise HTTPException(404, "No hints for this item.")
    n = max(0, min(n, len(c.hints) - 1))
    return {"n": n, "of": len(c.hints), "hint": c.hints[n]}


@router.post("/questions/{question_id}/answer")
def answer(question_id: str, body: AnswerIn, db: Session = Depends(get_db)):
    q = db.get(Question, question_id)
    if q is None or q.content_id:
        raise HTTPException(404, "No such question.")
    if q.kind == "mcq":
        if body.choice is None or not (0 <= body.choice < len(q.options)):
            raise HTTPException(422, "Choose one of the options.")
        correct = body.choice == q.answer_index
        feedback = {"why": q.why} if correct else {"hint": q.hint}
        kind = "mcq"
    else:
        text = (body.text or "").strip()
        if not text:
            raise HTTPException(422, "Write your explanation first.")
        feedback = grading.grade(q.prompt, q.rubric, text)
        correct, kind = feedback["passed"], "explain"
    pr = bkt.load(body.progress)
    ref = f"question:{q.id}"
    counted = not (correct and bkt.already_counted(pr, ref))
    changes = bkt.record(pr, q.concept_ids, kind, correct, ref, names(db)) if counted else []
    bkt.mark(pr, "answered", q.id)
    if correct:
        bkt.mark(pr, "correct", q.id)
    return {"correct": correct, "feedback": feedback, "changes": changes, "counted": counted, "progress": pr,
            "note": "" if counted else "You already got this one recently, so answering it again doesn't add to your progress."}


@router.post("/review")
def review(body: WithProgress, db: Session = Depends(get_db)):
    pr = bkt.load(body.progress)
    nm = names(db)
    mcqs = db.query(Question).filter(Question.kind == "mcq", Question.content_id.is_(None)).all()
    out = []
    for cid in bkt.due(pr):
        qs = [q for q in mcqs if cid in q.concept_ids]
        if qs:
            q = random.choice(qs)
            out.append(dict(concept_id=cid, concept=nm.get(cid), question=dict(id=q.id, prompt=q.prompt, options=q.options)))
    return out


@router.post("/review/{question_id}")
def review_answer(question_id: str, body: AnswerIn, db: Session = Depends(get_db)):
    q = db.get(Question, question_id)
    if q is None or q.kind != "mcq" or body.choice is None:
        raise HTTPException(404, "No such review question.")
    pr = bkt.load(body.progress)
    correct = body.choice == q.answer_index
    changes = bkt.record(pr, q.concept_ids, "review", correct, f"review:{q.id}", names(db))
    return {"correct": correct, "why": q.why if correct else None, "hint": None if correct else q.hint, "changes": changes, "progress": pr}


@router.post("/mastery")
def mastery(body: WithProgress, db: Session = Depends(get_db)):
    pr = bkt.load(body.progress)
    concepts, prereqs = planner.graph(db)
    modules = {m.id: m for m in db.query(Module).all()}
    by_c: dict[str, list] = {}
    for e in reversed(pr["evidence"]):
        by_c.setdefault(str(e.get("c")), []).append(dict(kind=e.get("kind"), correct=bool(e.get("ok")), ref=e.get("ref", ""),
                                                         before=e.get("before"), after=e.get("after"), at=e.get("at")))
    out = []
    for c in sorted(concepts.values(), key=lambda c: c.order):
        m = pr["mastery"].get(c.id)
        out.append(dict(id=c.id, name=c.name, description=c.description, layer=c.layer, difficulty=c.difficulty,
                        module_id=c.module_id, module=modules[c.module_id].title if c.module_id else "Nuance labs",
                        prereqs=[dict(id=p, name=concepts[p].name) for p in prereqs[c.id]],
                        p=round(bkt.p_of(pr, c.id), 3), mastered=bkt.p_of(pr, c.id) >= config.MASTERY_THRESHOLD,
                        evidence_count=m["n"] if m else 0, next_review=m.get("next") if m else None, evidence=by_c.get(c.id, [])[:8]))
    return out


# ------------------------------------------------------------------ tutor
@router.post("/tutor")
def tutor_send(body: TutorIn, db: Session = Depends(get_db)):
    if body.project is not None:
        from ..bridge import mentor
        try:
            return mentor.reply(db, body.project, body.message, body.history)
        except ValueError as e:
            raise HTTPException(404, str(e))
    return tutor.reply(db, body.profile, body.thread, body.message, body.history)


# ------------------------------------------------------------------ nuance labs
def _nuance_lab(db: Session, lab_id: str) -> Content:
    c = db.get(Content, lab_id)
    if c is None or c.type != "nuance":
        raise HTTPException(404, "No such nuance lab.")
    return c


@router.get("/nuance/{lab_id}")
def nuance_get(lab_id: str, db: Session = Depends(get_db)):
    c = _nuance_lab(db, lab_id)
    q = db.get(Question, f"{lab_id}-reflect")
    nm = names(db)
    out = dict(id=c.id, title=c.title, body=c.body, mode=c.criteria["mode"], steps=c.criteria["steps"],
               criteria=c.criteria["description"], concepts=[nm[x] for x in c.concept_ids], reflection_prompt=q.prompt, model="Probe-1")
    if c.criteria["mode"] == "calibration":
        out["bank"] = [f["q"] for f in probe_model.FACTS]
    if c.criteria["mode"] == "benchmark":
        out["benchmark"] = [dict(id=b["id"], question=b["question"], answer=b["answer"]) for b in probe_model.BENCHMARK]
    return out


@router.post("/nuance/{lab_id}/message")
def nuance_message(lab_id: str, body: NuanceMessageIn, db: Session = Depends(get_db)):
    c = _nuance_lab(db, lab_id)
    turns = nuance.replay(body.turns)
    if len(turns) >= nuance.MAX_TURNS - 2:
        raise HTTPException(409, "This conversation is long. Start a new one to keep going.")
    doc = body.document if c.criteria["mode"] == "summarise" else None
    return {"turns": nuance.public_turns(nuance.send(turns, body.message, doc))}


@router.post("/nuance/{lab_id}/bench")
def nuance_bench(lab_id: str, body: BenchIn, db: Session = Depends(get_db)):
    c = _nuance_lab(db, lab_id)
    if c.criteria["mode"] != "benchmark" or body.which not in ("public", "perturbed"):
        raise HTTPException(422, "This lab has no benchmark harness.")
    return {"turns": nuance.public_turns(nuance.run_benchmark(nuance.replay(body.turns), body.which, body.items))}


@router.post("/nuance/{lab_id}/submit")
def nuance_submit(lab_id: str, body: NuanceSubmitIn, db: Session = Depends(get_db)):
    c = _nuance_lab(db, lab_id)
    return nuance.submit(c, db.get(Question, f"{lab_id}-reflect"), body.turns, body.flag, body.judgements, body.reflection,
                         bkt.load(body.progress), names(db))
