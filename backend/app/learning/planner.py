"""Path planner: picks the next best concept and the activity that would produce evidence for it.

Rules, in order: (1) spaced review of mastered concepts that are due; (2) the earliest unmastered
concept whose prerequisites are all mastered, taught through the strongest activity the learner
has not yet completed; (3) nuance labs once their prerequisites are in place; (4) the frontier.
"""
from collections import defaultdict

from sqlalchemy.orm import Session

from .. import config
from ..models import Concept, ConceptPrereq, Content, Module, Question
from . import bkt

THR = config.MASTERY_THRESHOLD


def graph(db: Session) -> tuple[dict[str, Concept], dict[str, list[str]]]:
    concepts = {c.id: c for c in db.query(Concept).all()}
    prereqs: dict[str, list[str]] = defaultdict(list)
    for e in db.query(ConceptPrereq).all():
        prereqs[e.concept_id].append(e.prereq_id)
    return concepts, prereqs


def path(db: Session, progress: dict) -> dict:
    concepts, prereqs = graph(db)
    mastery = progress["mastery"]
    p = lambda cid: bkt.p_of(progress, cid)  # noqa: E731
    d = progress["done"]
    done = {"labs": set(d["labs"]), "correct": set(d["correct"]), "answered": set(d["answered"]), "nuance": set(d["nuance"])}
    goals = progress["profile"].get("goals") or []
    contents = db.query(Content).all()
    questions = db.query(Question).all()
    by_module_content = defaultdict(dict)
    for c in contents:
        if c.module_id:
            by_module_content[c.module_id][c.type] = c
    q_by_module = defaultdict(list)
    for q in questions:
        if q.module_id:
            q_by_module[q.module_id].append(q)

    due = [dict(concept_id=cid, name=concepts[cid].name, module_id=concepts[cid].module_id) for cid in bkt.due(progress) if cid in concepts]

    modules = []
    for m in db.query(Module).order_by(Module.order).all():
        cs = sorted([c for c in concepts.values() if c.module_id == m.id], key=lambda c: c.order)
        mastered = sum(p(c.id) >= THR for c in cs)
        qs = q_by_module[m.id]
        mcqs = [q for q in qs if q.kind == "mcq"]
        explain = next(q for q in qs if q.kind == "explain")
        lab, ch = by_module_content[m.id]["lab"], by_module_content[m.id]["challenge"]
        modules.append(dict(
            id=m.id, order=m.order, title=m.title, summary=m.summary, tracks=m.tracks,
            concepts=[dict(id=c.id, name=c.name, p=round(p(c.id), 3), mastered=p(c.id) >= THR) for c in cs],
            mastered=mastered, total=len(cs),
            status="mastered" if mastered == len(cs) else ("in_progress" if mastered or any(p(c.id) > config.PRIOR_MASTERY + 0.01 for c in cs) else "not_started"),
            lab_passed=lab.id in done["labs"], challenge_passed=ch.id in done["labs"],
            questions_correct=sum(q.id in done["correct"] for q in mcqs), questions_total=len(mcqs),
            explain_passed=explain.id in done["correct"],
            relevant=bool(set(m.tracks) & set(goals))))

    nuance = []
    for c in sorted([c for c in contents if c.type == "nuance"], key=lambda c: c.order):
        need = sorted({pr for cid in c.concept_ids for pr in prereqs[cid] if pr not in c.concept_ids})
        missing = [dict(id=x, name=concepts[x].name, module_id=concepts[x].module_id) for x in need if p(x) < THR]
        nuance.append(dict(id=c.id, title=c.title, order=c.order, passed=c.id in done["nuance"], ready=not missing,
                           missing=missing, concepts=[dict(id=x, name=concepts[x].name, p=round(p(x), 3), mastered=p(x) >= THR) for x in c.concept_ids]))

    # ---- next step
    nxt = None
    if due:
        nxt = dict(type="review", href="/learn/review", title=f"Quick refresher on {len(due)} idea{'s' if len(due) != 1 else ''}",
                   reason="You learned these a while ago. A quick question each helps them stick.")
    if nxt is None:
        ready = [c for c in sorted(concepts.values(), key=lambda c: c.order)
                 if c.layer == "foundation" and p(c.id) < THR and all(p(x) >= THR for x in prereqs[c.id])]
        if not ready:  # prerequisites not yet met anywhere: fall back to the earliest unmastered concept
            ready = [c for c in sorted(concepts.values(), key=lambda c: c.order) if c.layer == "foundation" and p(c.id) < THR]
        if ready:
            c = ready[0]
            mod = next(m for m in modules if m["id"] == c.module_id)
            lab, ch = by_module_content[c.module_id]["lab"], by_module_content[c.module_id]["challenge"]
            mcq = [q for q in q_by_module[c.module_id] if q.kind == "mcq" and c.id in q.concept_ids and q.id not in done["correct"]]
            explain = next(q for q in q_by_module[c.module_id] if q.kind == "explain")
            fresh = mod["status"] == "not_started"
            if c.id in lab.concept_ids and lab.id not in done["labs"]:
                act, label = "lab", f"Try it: {lab.title}"
            elif c.id in ch.concept_ids and ch.id not in done["labs"] and lab.id in done["labs"]:
                act, label = "challenge", f"Break it: {ch.title}"
            elif mcq:
                act, label = "check", "Check what you know"
            elif c.id in explain.concept_ids and explain.id not in done["correct"]:
                act, label = "check", "Explain it in your own words"
            elif lab.id not in done["labs"]:
                act, label = "lab", f"Try it: {lab.title}"
            else:
                act, label = "check", "Check what you know"
            if fresh:
                act, label = "explanation", f"Lesson {mod['order']}: {mod['title']}"
            nxt = dict(type=act, href=f"/learn/{c.module_id}#{act}", module_id=c.module_id, concept_id=c.id, title=label,
                       reason=("A short read, then you try it yourself in code." if fresh else
                               f"Next up: {c.name}. You know what comes before it, so it should click."))
    if nxt is None:
        todo = [n for n in nuance if not n["passed"]]
        if todo:
            n = next((x for x in todo if x["ready"]), todo[0])
            nxt = dict(type="nuance", href=f"/nuance/{n['id']}", title=f"Break the AI: {n['title']}",
                       reason="You have the basics. Now catch the AI failing the way real ones do.")
    if nxt is None:
        nxt = dict(type="frontier", href="/bridge", title="Find a problem to work on",
                   reason="You've done the basics and the labs. See which open problems fit you.")

    ready_nuance = [n for n in nuance if n["ready"] and not n["passed"]]
    total = [c for c in concepts.values() if c.layer in ("foundation", "nuance")]
    return dict(
        next=nxt, due_reviews=due, modules=modules, nuance=nuance, ready_nuance=[n["id"] for n in ready_nuance],
        totals=dict(concepts=len(total), mastered=sum(p(c.id) >= THR for c in total),
                    foundation=sum(1 for c in total if c.layer == "foundation"),
                    foundation_mastered=sum(p(c.id) >= THR for c in total if c.layer == "foundation"),
                    evidence=sum(m["n"] for m in mastery.values())))
