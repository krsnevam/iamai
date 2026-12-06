"""Loads the seed content into an empty database and checks the concept graph is well formed."""
from sqlalchemy.orm import Session

from ..models import Concept, ConceptPrereq, Content, Module, OpenProblem, ProblemConcept, Question
from .extra_questions import EXTRA
from .modules_a import MODULES_A
from .modules_b import MODULES_B
from .nuance import NUANCE_CONCEPTS, NUANCE_LABS
from .practice_questions import MORE
from .problems import PROBLEMS

MODULES = MODULES_A + MODULES_B


def _check_graph(concepts: dict[str, list[str]]) -> None:
    for cid, prereqs in concepts.items():
        for p in prereqs:
            assert p in concepts, f"concept {cid} has unknown prerequisite {p}"
    state: dict[str, int] = {}

    def visit(c):
        if state.get(c) == 1:
            raise AssertionError(f"prerequisite cycle through {c}")
        if state.get(c) == 2:
            return
        state[c] = 1
        for p in concepts[c]:
            visit(p)
        state[c] = 2

    for c in concepts:
        visit(c)


def _mcqs(m: dict) -> list[tuple[str, dict]]:
    """A module's multiple-choice questions with their ids. New questions are only ever appended, so ids stay stable."""
    return [(f"{m['id']}-q{i + 1}", q) for i, q in enumerate(m["questions"] + EXTRA.get(m["id"], []) + MORE.get(m["id"], []))]


def _mcq(module_id: str, qid: str, q: dict) -> Question:
    return Question(id=qid, module_id=module_id, kind="mcq", prompt=q["prompt"], options=q["options"], answer_index=q["answer"],
                    why=q["why"], hint=q.get("hint", ""), concept_ids=[q["concept"]], diagnostic=q.get("diagnostic", False))


def top_up(db: Session) -> int:
    """Bring a database seeded earlier up to date: add new questions and refresh lesson text. Returns how many rows changed."""
    have = {qid for (qid,) in db.query(Question.id)}
    added = 0
    for m in MODULES:
        e = db.get(Content, f"{m['id']}-explanation")
        if e is not None and e.body != m["explanation"].strip():
            e.body = m["explanation"].strip()
            added += 1
    for m in MODULES:
        for qid, q in _mcqs(m):
            if qid not in have:
                db.add(_mcq(m["id"], qid, q))
                added += 1
    if added:
        db.commit()
    return added


def seed(db: Session) -> bool:
    if db.query(Module).first():
        return False
    graph = {c["id"]: c["prereqs"] for m in MODULES for c in m["concepts"]}
    graph.update({c["id"]: c["prereqs"] for c in NUANCE_CONCEPTS})
    _check_graph(graph)

    for m in MODULES:
        db.add(Module(id=m["id"], order=m["order"], title=m["title"], summary=m["summary"], tracks=m["tracks"]))
    db.flush()
    for m in MODULES:
        for i, c in enumerate(m["concepts"]):
            db.add(Concept(id=c["id"], name=c["name"], description=c["description"], layer="foundation",
                           difficulty=c["difficulty"], module_id=m["id"], order=m["order"] * 100 + i))
        db.add(Content(id=f"{m['id']}-explanation", module_id=m["id"], type="explanation", title=m["title"],
                       body=m["explanation"].strip(), concept_ids=[c["id"] for c in m["concepts"]], order=0))
        for kind, order in (("lab", 1), ("challenge", 2)):
            t = m[kind]
            db.add(Content(id=f"{m['id']}-{kind}", module_id=m["id"], type=kind, title=t["title"], body=t["body"],
                           starter_code=t["starter"], check_code=t["check"], solution_code=t["solution"],
                           hints=t["hints"], concept_ids=t["concepts"], order=order))
        for qid, q in _mcqs(m):
            db.add(_mcq(m["id"], qid, q))
        e = m["explain"]
        db.add(Question(id=f"{m['id']}-explain", module_id=m["id"], kind="explain", prompt=e["prompt"],
                        rubric=e["rubric"], concept_ids=e["concepts"]))

    for i, c in enumerate(NUANCE_CONCEPTS):
        db.add(Concept(id=c["id"], name=c["name"], description=c["description"], layer="nuance",
                       difficulty=c["difficulty"], module_id=None, order=2000 + i))
    db.flush()
    for cid, prereqs in graph.items():
        for p in prereqs:
            db.add(ConceptPrereq(concept_id=cid, prereq_id=p))

    for lab in NUANCE_LABS:
        db.add(Content(id=lab["id"], module_id=None, type="nuance", title=lab["title"], body=lab["body"],
                       criteria={**lab["criteria"], "mode": lab["mode"], "steps": lab["steps"]},
                       concept_ids=lab["concepts"], order=lab["order"]))
        r = lab["reflection"]
        db.add(Question(id=f"{lab['id']}-reflect", content_id=lab["id"], kind="explain", prompt=r["prompt"],
                        rubric=r["rubric"], concept_ids=lab["concepts"]))

    for p in PROBLEMS:
        for c in p["concepts"]:
            assert c in graph, f"problem {p['id']} requires unknown concept {c}"
        db.add(OpenProblem(id=p["id"], name=p["name"], definition=p["definition"], category=p["category"], area=p["area"],
                           aliases=p["aliases"], keywords=p["keywords"], tracks=p["tracks"], compute=p["compute"], templates=p["templates"],
                           status="open", origin="seed", published=True))
        db.flush()
        for c in p["concepts"]:
            db.add(ProblemConcept(problem_id=p["id"], concept_id=c))
    db.commit()
    return True
