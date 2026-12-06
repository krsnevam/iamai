"""The adaptive tutor.

Grounded in retrieval over the curated content store and the frontier evidence. Two rules hold in
both the Claude-backed and the offline implementation:
  1. Citation or silence: no retrieved passage, no factual claim.
  2. It does not hand out assessment answers; it gives the next hint instead.
"""
import re

from sqlalchemy.orm import Session

from .. import config, embeddings, llm, search
from ..models import Concept, Content, Question

ASKS_FOR_ANSWER = re.compile(
    r"\b(what('?s| is) the (right |correct )?answer|give me the (answer|solution|code)|just tell me|solve (it|this) for me|"
    r"write the (code|solution|function)|which (option|one|choice) is (right|correct)|the solution to|answer to (question|q\d|the)|"
    r"do (the|my) (lab|challenge|homework))\b", re.I)
FRONTIER_HINT = re.compile(r"\b(unsolved|open problem|frontier|current research|state of the art|latest|recent (work|paper|result)|"
                           r"researchers|still can'?t|not yet solved|papers?)\b", re.I)
MIN_SCORE = 0.62        # with the sentence-embedding model
MIN_SCORE_HASH = 0.33   # the hashed n-gram fallback scores on a lower, narrower scale


def min_score() -> float:
    return MIN_SCORE_HASH if embeddings.backend() == "hash" else MIN_SCORE

SYSTEM = """You are the tutor in Frontier Path, a platform that takes learners from first principles of AI to the open problems at the frontier.

Rules you must follow:
- Ground every factual statement in the numbered SOURCES below and cite them inline like [1]. For anything about current research or what is unsolved, cite an evidence passage. If the sources do not cover the question, say so plainly and do not answer from memory.
- Never give the answer to an assessment item (the mastery-check questions, the lab or the challenge listed under ASSESSMENT). Give a hint that moves the learner one step, or ask a question that exposes the idea.
- Teach Socratically: explain briefly, then check understanding with one question. Adapt examples to the learner's background.
- Be concise: under 180 words unless the learner asks for more. Plain language; define any term you introduce.

LEARNER: {learner}

SOURCES:
{sources}

ASSESSMENT (do not reveal answers):
{assessment}"""


def clean_history(history: list[dict] | None, limit: int = 12) -> list[dict]:
    """The recent conversation as the browser sent it, in the shape the model API expects."""
    out = []
    for m in (history or [])[-limit:]:
        text = str((m or {}).get("content", ""))[:4000]
        if text:
            out.append({"role": "assistant" if m.get("role") == "tutor" else "user", "content": text})
    return out


def message(content: str, citations=None, engine: str = "offline") -> dict:
    return dict(role="tutor", content=content, citations=citations or [], engine=engine)


def _cite(passages: list[dict]) -> list[dict]:
    return [dict(n=i + 1, label=p["label"], href=p["href"], text=p["text"][:400], kind=p["kind"]) for i, p in enumerate(passages)]


def reply(db: Session, profile: dict, thread: str, text: str, history: list[dict] | None = None) -> dict:
    module_id = thread.split(":", 1)[1] if thread.startswith("module:") else None
    history = clean_history(history)
    message_ = text
    passages = [p for p in search.course(db, message_, k=4, module_id=module_id) if p["score"] >= min_score()][:3]
    if FRONTIER_HINT.search(message_) or any(p["kind"] == "problem" for p in passages):
        pid = next((p.get("problem_id") for p in passages if p["kind"] == "problem"), None)
        passages += [e for e in search.evidence(db, message_, k=3, problem_id=pid) if e["score"] >= min_score()]
    cites = _cite(passages)

    items = []
    if module_id:
        items = [f"- {q.prompt}" for q in db.query(Question).filter(Question.module_id == module_id)]
        items += [f"- {c.type}: {c.title}" for c in db.query(Content).filter(Content.module_id == module_id, Content.type.in_(["lab", "challenge"]))]

    if llm.available(learner=True):
        sources = "\n".join(f"[{c['n']}] ({c['label']}) {c['text']}" for c in cites) or "(nothing relevant was retrieved)"
        who = f"background: {profile.get('background') or 'not given'}; goals: {', '.join(profile.get('goals') or []) or 'not given'}"
        out = llm.chat(SYSTEM.format(learner=who, sources=sources, assessment="\n".join(items) or "(none in this context)"),
                       history + [{"role": "user", "content": message_}], model=config.TUTOR_MODEL, max_tokens=2000)
        if out:
            used = [c for c in cites if f"[{c['n']}]" in out]
            return message(out, used or cites, engine=llm.model_label())

    return message(*_offline(db, message_, cites, module_id))


def _offline(db: Session, message: str, cites: list[dict], module_id: str | None) -> tuple[str, list[dict]]:
    """Retrieval-only tutor: quotes the most relevant course passage and asks a checking question."""
    if ASKS_FOR_ANSWER.search(message):
        hint = None
        if module_id:
            qs = db.query(Question).filter(Question.module_id == module_id, Question.kind == "mcq").all()
            best = max(qs, key=lambda q: len(set(re.findall(r"[a-z]{4,}", q.prompt.lower())) & set(re.findall(r"[a-z]{4,}", message.lower()))), default=None)
            hint = best.hint if best and best.hint else None
        text = ("I won't give assessment answers: mastery here is built from evidence you produce yourself. "
                + (f"Here is a nudge instead: {hint} " if hint else "")
                + "For a lab, use the Hint button, which reveals one step at a time. Or tell me which part is unclear and I'll explain the idea behind it.")
        return text, []
    if not cites:
        return ("I don't have course material or cited evidence that covers that, and I won't answer without a source. "
                "Try asking about a concept from the modules, or about one of the open problems on the frontier map."), []
    lead = cites[0]
    body = lead["text"].replace("**", "")
    parts = [f"{body} [1]"]
    extra = [c for c in cites[1:] if c["kind"] in ("evidence", "problem")][:2]
    for c in extra:
        prefix = "Evidence from the literature" if c["kind"] == "evidence" else "Related open problem"
        parts.append(f"{prefix}: \"{c['text'][:260]}\" [{c['n']}]")
    concept = None
    if lead["kind"] in ("lesson", "concept"):
        mod = module_id or next((c.module_id for c in db.query(Concept).all() if c.name.lower() in body.lower() and c.module_id), None)
        if mod:
            concept = db.query(Question).filter(Question.module_id == mod, Question.kind == "explain").first()
    if concept:
        parts.append(f"To check your understanding, try this in your own words: {concept.prompt}")
    else:
        parts.append("What part of that would you like to go deeper on?")
    used = [cites[0]] + extra
    return "\n\n".join(parts), used
