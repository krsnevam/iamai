"""Stages 6 and 7: human review and publishing.

Nothing the engine proposes reaches the public map until a reviewer acts on it. Every action
writes a changelog entry; the changelog is the "what moved" feed.
"""
import re

from sqlalchemy.orm import Session

from .. import embeddings
from ..models import ChangelogEntry, Claim, OpenProblem, ProblemConcept, ReviewItem, now
from .status import STATUS_LABELS


class ReviewError(ValueError):
    pass


def slugify(name: str) -> str:
    return re.sub(r"[^a-z0-9]+", "-", name.lower()).strip("-")[:60] or "problem"


def _log(db: Session, problem_id: str | None, kind: str, summary: str, label: str = "believed") -> None:
    db.add(ChangelogEntry(problem_id=problem_id, kind=kind, summary=summary, label=label))


def _close(item: ReviewItem, status: str, reviewer: str, note: str = "") -> None:
    item.status, item.resolved_by, item.resolved_at, item.note = status, reviewer, now(), note


def _mark_reviewed(db: Session, p: OpenProblem, reviewer: str) -> None:
    p.last_reviewed_by, p.last_reviewed_at = reviewer, now()
    db.query(Claim).filter(Claim.problem_id == p.id).update({Claim.reviewed: True})


def approve_new_problem(db: Session, item: ReviewItem, reviewer: str, *, name: str, definition: str, category: str,
                        area: str, concept_ids: list[str], keywords: list[str]) -> OpenProblem:
    if item.kind != "new_problem" or item.status != "pending":
        raise ReviewError("This item is not a pending new-problem proposal.")
    if not name.strip() or not definition.strip():
        raise ReviewError("A name and a definition are required to publish a problem.")
    pid = slugify(name)
    if db.get(OpenProblem, pid):
        raise ReviewError(f"A problem with the id '{pid}' already exists. Merge into it or choose another name.")
    p = OpenProblem(id=pid, name=name.strip(), definition=definition.strip(), category=category, area=area,
                    aliases=[], keywords=[re.escape(k.strip()) for k in keywords if k.strip()], tracks=[], compute="cpu",
                    templates=["failure_analysis", "new_eval", "replicate"], origin="engine", published=True,
                    embedding=embeddings.to_blob(embeddings.embed([f"{name}. {definition}"])[0]))
    db.add(p)
    db.flush()
    for c in concept_ids:
        db.add(ProblemConcept(problem_id=pid, concept_id=c))
    claims = db.query(Claim).filter(Claim.id.in_(item.payload["claim_ids"])).all()
    for c in claims:
        c.problem_id, c.proposal_id = pid, None
    _mark_reviewed(db, p, reviewer)
    _close(item, "approved", reviewer)
    _log(db, pid, "added", f"New open problem published: {p.name} ({len(claims)} pieces of evidence from "
         f"{item.payload['n_sources']} sources).", "known")
    db.commit()
    return p


def merge_proposal(db: Session, item: ReviewItem, reviewer: str, into: str) -> OpenProblem:
    p = db.get(OpenProblem, into)
    if item.kind != "new_problem" or item.status != "pending" or p is None:
        raise ReviewError("Choose a pending proposal and an existing problem to merge into.")
    claims = db.query(Claim).filter(Claim.id.in_(item.payload["claim_ids"])).all()
    for c in claims:
        c.problem_id, c.proposal_id, c.reviewed = into, None, True
    _close(item, "merged", reviewer, f"merged into {into}")
    _log(db, into, "merged", f"{len(claims)} pieces of evidence from a proposed cluster were merged into {p.name}.", "known")
    db.commit()
    return p


def reject(db: Session, item: ReviewItem, reviewer: str, note: str = "") -> None:
    if item.status != "pending":
        raise ReviewError("This item has already been resolved.")
    _close(item, "rejected", reviewer, note)
    # rejected clusters keep their proposal id so the same claims are not proposed again
    db.commit()


def approve_status(db: Session, item: ReviewItem, reviewer: str) -> OpenProblem:
    p = db.get(OpenProblem, item.payload.get("problem_id", ""))
    if item.kind != "status_change" or item.status != "pending" or p is None:
        raise ReviewError("This item is not a pending status change.")
    return set_status(db, p, item.payload["to"], reviewer, item=item)


def set_status(db: Session, p: OpenProblem, status: str, reviewer: str, item: ReviewItem | None = None) -> OpenProblem:
    if status not in STATUS_LABELS:
        raise ReviewError(f"Unknown status '{status}'.")
    old = p.status
    p.status = status
    _mark_reviewed(db, p, reviewer)
    if item:
        _close(item, "approved", reviewer)
    if old != status:
        _log(db, p.id, "status", f"{p.name}: status changed from {STATUS_LABELS[old]} to {STATUS_LABELS[status]}.", "known")
    db.commit()
    return p


def confirm(db: Session, p: OpenProblem, reviewer: str) -> OpenProblem:
    """Reviewer signs off the entry as it stands (definition, status and attached evidence)."""
    n = db.query(Claim).filter(Claim.problem_id == p.id, Claim.reviewed.is_(False)).count()
    _mark_reviewed(db, p, reviewer)
    _log(db, p.id, "reviewed", f"{p.name}: reviewed by {reviewer}" + (f"; {n} new pieces of evidence accepted." if n else "."), "known")
    db.commit()
    return p


def rename(db: Session, p: OpenProblem, reviewer: str, name: str, definition: str | None = None) -> OpenProblem:
    if not name.strip():
        raise ReviewError("A name is required.")
    old = p.name
    p.name = name.strip()
    if definition and definition.strip():
        p.definition = definition.strip()
    p.embedding = embeddings.to_blob(embeddings.embed([f"{p.name}. {p.definition}"])[0])
    _log(db, p.id, "renamed", f"'{old}' is now '{p.name}'.", "known")
    db.commit()
    return p


def detach(db: Session, claim: Claim, reviewer: str) -> None:
    """Reviewer says this passage is not evidence for the problem it was attached to."""
    pid = claim.problem_id
    claim.problem_id, claim.reviewed, claim.proposal_id = None, True, -1  # -1: reviewed and set aside
    p = db.get(OpenProblem, pid) if pid else None
    if p:
        _log(db, pid, "evidence", f"{p.name}: one passage removed as not relevant.", "known")
    db.commit()


def split(db: Session, p: OpenProblem, reviewer: str, claim_ids: list[int], name: str, definition: str) -> OpenProblem:
    if not claim_ids or not name.strip() or not definition.strip():
        raise ReviewError("Select the evidence to move, and give the new problem a name and definition.")
    pid = slugify(name)
    if db.get(OpenProblem, pid):
        raise ReviewError(f"A problem with the id '{pid}' already exists.")
    new = OpenProblem(id=pid, name=name.strip(), definition=definition.strip(), category=p.category, area=p.area,
                      aliases=[], keywords=[], tracks=p.tracks, compute=p.compute, templates=p.templates,
                      origin="split", published=True, last_reviewed_by=reviewer, last_reviewed_at=now(),
                      embedding=embeddings.to_blob(embeddings.embed([f"{name}. {definition}"])[0]))
    db.add(new)
    db.flush()
    for pc in db.query(ProblemConcept).filter(ProblemConcept.problem_id == p.id).all():
        db.add(ProblemConcept(problem_id=pid, concept_id=pc.concept_id))
    moved = db.query(Claim).filter(Claim.id.in_(claim_ids), Claim.problem_id == p.id).update(
        {Claim.problem_id: pid, Claim.reviewed: True}, synchronize_session=False)
    _log(db, pid, "split", f"{new.name} was split out of {p.name} with {moved} pieces of evidence.", "known")
    db.commit()
    return new
