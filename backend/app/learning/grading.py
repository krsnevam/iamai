"""Rubric grading for explain-it-back answers.

With the Claude API available, a model grades each rubric point and writes feedback. Offline, a
transparent keyword rubric is used: each point lists phrases, any one of which shows the point was
made. Either way the submission is stored and can be spot-checked by a human reviewer.
"""
import re

from pydantic import BaseModel

from .. import config, llm

MIN_WORDS = 20
PASS_FRACTION = 0.66


class PointGrade(BaseModel):
    met: bool
    feedback: str


class RubricGrade(BaseModel):
    points: list[PointGrade]
    overall_feedback: str


def _norm(text: str) -> str:
    return re.sub(r"\s+", " ", re.sub(r"[^a-z0-9%^*.\- ]+", " ", text.lower())).strip()


def _has(answer: str, phrase: str) -> bool:
    """All words of the phrase appear (as word prefixes) close together in the answer."""
    words = _norm(phrase).split()
    if len(words) == 1:
        return re.search(r"\b" + re.escape(words[0]), answer) is not None
    pattern = r"\b" + r"\W+(?:\w+\W+){0,3}?".join(re.escape(w) for w in words)
    return re.search(pattern, answer) is not None


def grade_heuristic(rubric: list[dict], answer: str) -> dict:
    a = _norm(answer)
    n_words = len(a.split())
    points = []
    for item in rubric:
        met = any(_has(a, ph) for ph in item["any"])
        points.append({"point": item["point"], "met": met,
                       "feedback": "Covered." if met else "Not found in your answer. Say this explicitly."})
    score = sum(p["met"] for p in points) / max(1, len(points))
    too_short = n_words < MIN_WORDS
    passed = score >= PASS_FRACTION and not too_short
    if too_short:
        overall = f"Your answer is {n_words} words. Explain in at least {MIN_WORDS} so the reasoning is visible."
    elif passed:
        overall = "This covers the key ideas."
    else:
        overall = "Some key ideas are missing. Revise and resubmit; the points above show what to add."
    return {"points": points, "score": round(score, 2), "passed": passed, "overall": overall, "grader": "heuristic"}


def grade(prompt: str, rubric: list[dict], answer: str) -> dict:
    if llm.available(learner=True) and len(answer.split()) >= MIN_WORDS:
        listed = "\n".join(f"{i + 1}. {r['point']}" for i, r in enumerate(rubric))
        res = llm.parse(
            "You grade a learner's short written explanation against a rubric. For each rubric point, in order, decide "
            "whether the answer genuinely makes that point (in any wording), and give one sentence of feedback addressed "
            "to the learner. Be strict about substance and lenient about phrasing. Do not reveal a model answer; "
            "if a point is missing, say what kind of idea is missing without writing it for them.",
            f"Question:\n{prompt}\n\nRubric points:\n{listed}\n\nLearner's answer:\n{answer}",
            RubricGrade, model=config.TUTOR_MODEL)
        if res and len(res.points) == len(rubric):
            points = [{"point": r["point"], "met": p.met, "feedback": p.feedback} for r, p in zip(rubric, res.points)]
            score = sum(p["met"] for p in points) / max(1, len(points))
            return {"points": points, "score": round(score, 2), "passed": score >= PASS_FRACTION,
                    "overall": res.overall_feedback, "grader": "llm"}
    return grade_heuristic(rubric, answer)
