"""Learner model: Bayesian knowledge tracing per concept.

Mastery is a probability that moves only when the learner produces evidence. Time spent, pages
opened and tutor chats never change it. Each kind of evidence has its own guess/slip/learn rates:
passing an auto-graded lab is much harder to do by luck than picking one of four options.

The server keeps no learner data. A learner's progress lives in their browser and is sent with
each request that needs it; these functions take that progress (a plain dict) and return it
updated. See `blank()` for its shape.
"""
import os
from datetime import datetime, timedelta

from pydantic import BaseModel, Field

from .. import config
from ..models import now

#            guess  slip  learn
PARAMS = {
    "mcq":        (0.20, 0.10, 0.20),
    "review":     (0.20, 0.10, 0.10),
    "diagnostic": (0.25, 0.10, 0.00),
    "explain":    (0.10, 0.15, 0.20),
    "lab":        (0.05, 0.10, 0.20),
    "challenge":  (0.05, 0.10, 0.20),
    "nuance":     (0.02, 0.10, 0.30),
}
FIRST_REVIEW_DAYS = float(os.environ.get("FP_REVIEW_INTERVAL_DAYS", 3))
REVIEW_GROWTH = 2.5
REPEAT_WINDOW = timedelta(hours=20)
EVIDENCE_KEPT = 300
THR = config.MASTERY_THRESHOLD


class Progress(BaseModel):
    """A learner's progress as their browser stores it. Unknown keys are ignored."""
    profile: dict = Field(default_factory=dict)
    mastery: dict[str, dict] = Field(default_factory=dict)
    done: dict = Field(default_factory=dict)
    counted: dict[str, str] = Field(default_factory=dict)
    evidence: list[dict] = Field(default_factory=list)


def blank() -> dict:
    return dict(profile=dict(goals=[], background="", compute_budget="cpu", hours_per_week=5, language="English", placed=False),
                mastery={}, done=dict(labs=[], correct=[], answered=[], nuance=[], frontier_test=False), counted={}, evidence=[])


def load(progress: Progress | dict | None) -> dict:
    """A clean, complete copy of the progress the client sent."""
    raw = progress.model_dump() if isinstance(progress, BaseModel) else dict(progress or {})
    out = blank()
    out["profile"].update({k: v for k, v in (raw.get("profile") or {}).items() if k in out["profile"]})
    for cid, m in (raw.get("mastery") or {}).items():
        try:
            out["mastery"][str(cid)] = dict(p=min(0.995, max(0.0, float(m.get("p", config.PRIOR_MASTERY)))), n=int(m.get("n", 0)),
                                            last=m.get("last"), next=m.get("next"), interval=float(m.get("interval", 0)))
        except (TypeError, ValueError, AttributeError):
            continue
    done = raw.get("done") or {}
    for k in ("labs", "correct", "answered", "nuance"):
        out["done"][k] = sorted({str(x) for x in done.get(k) or []})
    out["done"]["frontier_test"] = bool(done.get("frontier_test"))
    out["counted"] = {str(k): str(v) for k, v in (raw.get("counted") or {}).items()}
    out["evidence"] = list(raw.get("evidence") or [])[-EVIDENCE_KEPT:]
    return out


def _dt(s: str | None) -> datetime | None:
    try:
        return datetime.fromisoformat(s) if s else None
    except ValueError:
        return None


def posterior(p: float, correct: bool, kind: str) -> float:
    g, s, t = PARAMS[kind]
    if correct:
        post = p * (1 - s) / (p * (1 - s) + (1 - p) * g)
    else:
        post = p * s / (p * s + (1 - p) * (1 - g))
    return min(0.995, post + (1 - post) * t)


def p_of(progress: dict, concept_id: str) -> float:
    m = progress["mastery"].get(concept_id)
    return m["p"] if m else config.PRIOR_MASTERY


def mastery_map(progress: dict) -> dict[str, float]:
    return {cid: m["p"] for cid, m in progress["mastery"].items()}


def due(progress: dict) -> list[str]:
    t = now()
    return [cid for cid, m in progress["mastery"].items()
            if m["p"] >= THR and (_dt(m.get("next")) is not None and _dt(m["next"]) <= t)]


def already_counted(progress: dict, ref: str) -> bool:
    """A correct answer to the same item counts once, then again only after the repeat window."""
    last = _dt(progress["counted"].get(ref))
    return last is not None and now() - last < REPEAT_WINDOW


def mark(progress: dict, key: str, item: str) -> None:
    if item not in progress["done"][key]:
        progress["done"][key].append(item)


def record(progress: dict, concept_ids: list[str], kind: str, correct: bool, ref: str, names: dict[str, str] | None = None) -> list[dict]:
    """Apply one piece of evidence to each concept it bears on. Returns the mastery changes."""
    changes = []
    t = now()
    ts = t.isoformat()
    for cid in concept_ids:
        m = progress["mastery"].setdefault(cid, dict(p=config.PRIOR_MASTERY, n=0, last=None, next=None, interval=0.0))
        before = m["p"]
        was_mastered = before >= THR
        nxt = _dt(m.get("next"))
        is_due = nxt is not None and nxt <= t
        m["p"] = posterior(before, correct, kind)
        m["n"] += 1
        m["last"] = ts
        if m["p"] >= THR:
            if not was_mastered or nxt is None:
                m["interval"] = FIRST_REVIEW_DAYS
            elif is_due and correct:
                m["interval"] = max(FIRST_REVIEW_DAYS, m["interval"] * REVIEW_GROWTH)
            if not was_mastered or is_due or nxt is None:
                m["next"] = (t + timedelta(days=m["interval"])).isoformat()
        else:
            m["next"], m["interval"] = None, 0.0
        progress["evidence"].append(dict(c=cid, kind=kind, ok=correct, ref=ref, before=round(before, 3), after=round(m["p"], 3), at=ts))
        changes.append({"concept_id": cid, "name": (names or {}).get(cid, cid), "before": round(before, 3), "after": round(m["p"], 3),
                        "mastered": m["p"] >= THR, "newly_mastered": m["p"] >= THR and not was_mastered})
    if correct:
        progress["counted"][ref] = ts
    progress["evidence"] = progress["evidence"][-EVIDENCE_KEPT:]
    return changes


def set_prior(progress: dict, concept_id: str, p: float, ref: str) -> None:
    """Placement prior from the diagnostic. Never reaches the mastery threshold on its own."""
    m = progress["mastery"].setdefault(concept_id, dict(p=config.PRIOR_MASTERY, n=0, last=None, next=None, interval=0.0))
    p = min(p, THR - 0.05)
    if p > m["p"]:
        progress["evidence"].append(dict(c=concept_id, kind="prior", ok=True, ref=ref, before=round(m["p"], 3), after=round(p, 3),
                                         at=now().isoformat()))
        m["p"] = p
