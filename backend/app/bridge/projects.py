"""Starter-project generator and submission checks.

Six templates from the design doc. Each produces a scoped project with a goal, a method, an
expected time and a 'what would count as a result' line. With the Claude API available the
template is adapted to the problem and its evidence; offline the template is filled in directly.
"""
from pydantic import BaseModel
from sqlalchemy.orm import Session

from .. import config, llm
from ..models import Claim, OpenProblem, Source
from .readiness import COMPUTE_LEVEL

TEMPLATES = {
    "replicate": dict(
        label="Replicate a result", hours=12, compute="cpu", needs_code=True,
        title="Replicate a published result on {name_l}",
        goal="Reproduce one published result related to {name_l} at small scale, and report how closely your numbers match.",
        method=["Pick one source from this problem's evidence and state the single result you will reproduce.",
                "Write down the setup you can afford (smaller model, fewer examples) and what you are changing from the paper.",
                "Run it three times with different seeds and record every run, including failed ones.",
                "Compare with the published number and explain any difference."],
        result="A table of your runs against the published figure, with a one-paragraph account of whether the result held up at your scale.",
        code="# Replication log: one row per run, including the ones that failed.\nruns = []   # e.g. {'seed': 0, 'metric': 0.71, 'notes': '...'}\n\npublished = None   # the number from the paper, with its source\nfor r in runs:\n    print(r)\n"),
    "ablation": dict(
        label="Small ablation", hours=10, compute="cpu", needs_code=True,
        title="Ablate one factor behind {name_l}",
        goal="Change one factor at a time in a small setup that shows {name_l}, and measure which factor the effect depends on.",
        method=["Build the smallest setup in which the effect is visible (one of the course labs is often enough).",
                "List two or three factors that might drive it. Predict, in writing, what each will do.",
                "Vary one factor at a time, holding the rest fixed, with at least three seeds each.",
                "Report which predictions were wrong."],
        result="A plot or table of the effect against each factor, and a statement of which factor matters most, with the size of the difference.",
        code="import numpy as np\n\n# One function that runs the setup and returns the metric you care about.\ndef run(factor_a=1.0, factor_b=1.0, seed=0):\n    rng = np.random.default_rng(seed)\n    raise NotImplementedError\n\n# for a in (0.5, 1.0, 2.0):\n#     print(a, [run(factor_a=a, seed=s) for s in range(3)])\n"),
    "new_eval": dict(
        label="New evaluation set", hours=14, compute="cpu", needs_code=True,
        title="A small evaluation set for {name_l}",
        goal="Write a small, fresh set of test items that probes {name_l}, in a form that existing public benchmarks do not already cover.",
        method=["Write a one-paragraph definition of exactly what the set measures and what it does not.",
                "Write 30 to 50 items by hand, with an answer key. Keep them unpublished so they stay uncontaminated.",
                "Include matched pairs: an item and a variant that changes surface details only.",
                "Run at least one model on it and score it. In a code cell, `import probe1` gives you Probe-1 from the nuance labs: `probe1.ask(prompt)` returns its reply."],
        result="The item set with its answer key, a score for at least one model, and three items that the model fails with a note on why.",
        code="# Each item: a prompt, the expected answer, and (optionally) the id of the item it is a variant of.\nitems = [\n    # {'id': 'q1', 'prompt': '...', 'answer': '...', 'variant_of': None},\n]\n\ndef score(model_answers):\n    return sum(model_answers[i['id']] == i['answer'] for i in items) / len(items)\n\nprint(len(items), 'items')\n"),
    "local_language_dataset": dict(
        label="Local-language dataset", hours=16, compute="none", needs_code=False,
        title="{name}: a test set in {language}",
        goal="Build a small, carefully checked dataset in {language} that makes {name_l} measurable for speakers of that language.",
        method=["Choose a narrow task (question answering, summarisation, instruction following) and a domain you know well.",
                "Write or collect 50 items written originally in {language}, not translated from English.",
                "Have a second speaker check a sample of 15 for naturalness and for the answer key.",
                "Document dialect, register, sources and licence in a short data card."],
        result="A 50-item dataset with a data card and inter-annotator agreement on the checked sample.",
        code=""),
    "failure_analysis": dict(
        label="Failure analysis", hours=8, compute="cpu", needs_code=True,
        title="Where and how it fails: {name_l}",
        goal="Collect concrete failures that show {name_l}, sort them into types, and estimate how common each type is.",
        method=["Decide on a fixed protocol for eliciting failures before you start, so you are not cherry-picking.",
                "Collect at least 40 attempts, successes included, and record each one exactly.",
                "Sort the failures into three to five types, with a written definition of each.",
                "Count them. Report the rate of each type and one example."],
        result="A taxonomy of failure types with counts out of the total attempts, and the protocol that produced them.",
        code="from collections import Counter\n\n# One record per attempt, successes included.\nattempts = [\n    # {'prompt': '...', 'output': '...', 'ok': False, 'failure_type': 'fabricated source'},\n]\n\nprint('attempts:', len(attempts), 'failures:', sum(not a['ok'] for a in attempts))\nprint(Counter(a['failure_type'] for a in attempts if not a['ok']))\n"),
    "policy_mapping": dict(
        label="Policy mapping", hours=10, compute="none", needs_code=False,
        title="Who is responsible for what: {name_l}",
        goal="Map how existing rules, standards and institutional practices in one jurisdiction or sector address {name_l}, and where they are silent.",
        method=["Choose one jurisdiction or sector you can read primary documents for.",
                "List the documents that apply (laws, regulator guidance, standards, company policies) with links.",
                "For each, record what it requires, of whom, and how compliance would be checked.",
                "Identify two gaps: something the evidence on this problem says matters that no document covers."],
        result="A table of documents against obligations, and two named gaps, each tied to a cited piece of evidence on the problem.",
        code=""),
}


class Draft(BaseModel):
    title: str
    goal: str
    method: list[str]
    expected_hours: int
    result_criterion: str


def anchor(db: Session, problem_id: str) -> dict | None:
    """The strongest gap statement attached to the problem, used to ground the project."""
    row = (db.query(Claim, Source).join(Source, Claim.source_id == Source.id)
           .filter(Claim.problem_id == problem_id, Claim.type != "result")
           .order_by(Source.curated.desc(), Claim.similarity.desc()).first())
    if not row:
        return None
    c, s = row
    return dict(claim_id=c.id, text=c.text, source=s.title, href=s.url, year=s.date.year if s.date else None)


def choose_templates(p: OpenProblem, profile: dict) -> list[str]:
    budget = COMPUTE_LEVEL.get(profile.get('compute_budget', 'cpu'), 1)
    keys = [k for k in (p.templates or []) if k in TEMPLATES and COMPUTE_LEVEL[TEMPLATES[k]["compute"]] <= budget]
    if not keys:
        keys = [k for k in ("policy_mapping", "local_language_dataset") if k in (p.templates or [])] or ["failure_analysis"]

    def prio(k: str) -> int:
        if k == "local_language_dataset" and (profile.get('language') or "English").lower() != "english":
            return 0
        if k == "policy_mapping" and "govern" in (profile.get('goals') or []):
            return 0
        if k in ("replicate", "ablation") and "build" in (profile.get('goals') or []):
            return 1
        if k in ("new_eval", "failure_analysis") and "measure" in (profile.get('goals') or []):
            return 1
        return 2

    return sorted(keys, key=lambda k: (prio(k), (p.templates or []).index(k)))[:3]


def draft(db: Session, p: OpenProblem, profile: dict, key: str, use_llm: bool = True) -> dict:
    t = TEMPLATES[key]
    lang = profile.get('language') or "English"
    fill = dict(name=p.name, name_l=p.name[0].lower() + p.name[1:], language=lang if lang.lower() != "english" else "your language")
    a = anchor(db, p.id)
    hours = t["hours"]
    plan = dict(problem_id=p.id, problem_name=p.name, template=key, template_label=t["label"], title=t["title"].format(**fill), goal=t["goal"].format(**fill),
                method=[m.format(**fill) for m in t["method"]], expected_hours=hours,
                weeks=max(1, round(hours / max(1, profile.get('hours_per_week') or 5))),
                result_criterion=t["result"].format(**fill), compute=t["compute"], needs_code=t["needs_code"],
                anchor=a, drafted_by="template")
    if use_llm and llm.available(learner=True):
        ev = f"Evidence passage: \"{a['text']}\" (from: {a['source']})" if a else "No evidence passage is attached yet."
        res = llm.parse(
            "You scope a first research project for a learner on an open problem in AI. Adapt the project template to the "
            "specific problem. Keep it small enough to finish in the stated hours on the stated compute. The goal must be one "
            "sentence. The method must be 3 to 5 concrete steps. `result_criterion` must say exactly what artefact or number "
            "would count as a result. Do not state facts about the research literature beyond the evidence passage given.",
            f"Problem: {p.name}\nDefinition: {p.definition}\n{ev}\n\nLearner: goals {profile.get('goals')}, compute {profile.get('compute_budget', 'cpu')}, "
            f"{profile.get('hours_per_week')} hours/week, language {lang}.\n\nTemplate ({t['label']}):\nGoal: {plan['goal']}\nMethod: {plan['method']}\n"
            f"Result: {plan['result_criterion']}\nHours: {hours}", Draft, model=config.TUTOR_MODEL)
        if res and 3 <= len(res.method) <= 6:
            plan.update(title=res.title, goal=res.goal, method=res.method, result_criterion=res.result_criterion,
                        expected_hours=max(2, min(40, res.expected_hours)), drafted_by=llm.model_label())
    return plan


PREDICTION_PLACEHOLDER = "_Replace this line before you run anything: what do you think you will find, and why?_"


def initial_cells(plan: dict) -> list[dict]:
    # The plan itself is shown beside the notebook, so the first cell only asks for the prediction.
    cells = [dict(id="c1", kind="markdown", source=f"## Prediction\n\n{PREDICTION_PLACEHOLDER}", output="")]
    code = TEMPLATES[plan["template"]]["code"]
    if code:
        cells.append(dict(id="c2", kind="code", source=code, output=""))
    else:
        cells.append(dict(id="c2", kind="markdown", source="## Working notes\n\nRecord each document or item as you go, with a link to where it came from.", output=""))
    return cells


def submission_problems(project: dict) -> list[str]:
    """What is still missing before a project write-up is complete enough to share."""
    w = project.get("writeup") or {}
    issues = []
    if len((w.get("summary") or "").split()) < 30:
        issues.append("Write a summary of at least 30 words: what you did and what you found.")
    for key, label, what in (("known", "What I found", "what your own results show"), ("believed", "What I think", "what seems likely but you haven't shown"),
                             ("unknown", "What's still open", "what you couldn't answer")):
        if not (w.get(key) or "").strip():
            issues.append(f"Fill in '{label}': {what}.")
    if (project.get("plan") or {}).get("needs_code") and not any(c.get("kind") == "code" and (c.get("output") or "").strip()
                                                                for c in project.get("cells") or []):
        issues.append("Run at least one code cell, so your write-up rests on results you produced.")
    return issues
