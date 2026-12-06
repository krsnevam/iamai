"""Research-mentor mode of the tutor, used inside a project workspace.

It helps plan, critiques the design and checks claims. It does not do the project for the learner.
"""
import re

from sqlalchemy.orm import Session

from .. import config, llm, search
from ..learning.tutor import _cite, clean_history, message
from ..models import OpenProblem
from .projects import PREDICTION_PLACEHOLDER, TEMPLATES

SYSTEM = """You are a research mentor in Frontier Path. A learner is doing their first small project on an open problem in AI.

Your job: help them plan, critique their experimental design, and check that each claim in their write-up is supported. Do not do the work for them and do not write their results.
- Ask for the prediction before the experiment, the baseline, the sample size and what result would change their mind.
- Hold the write-up to its labels: "known" must rest on output they produced; "believed" is a judgement; "unknown" is what remains open.
- Any statement about the research literature must cite a numbered EVIDENCE passage. If none covers it, say you have no source.
- Be direct and specific. Under 200 words.

PROBLEM: {problem}
PROJECT PLAN: {plan}
NOTEBOOK (latest state): {cells}
WRITE-UP: {writeup}

EVIDENCE:
{sources}"""


def critique(project: dict) -> list[dict]:
    """A design checklist applied to the project as it stands."""
    plan, w, cells = project.get("plan") or {}, project.get("writeup") or {}, project.get("cells") or []
    # Text the learner has not touched (the seeded prompt and template code) must not satisfy a check.
    untouched = {(TEMPLATES.get(plan.get("template", ""), {}).get("code") or "").strip(), f"## Prediction\n\n{PREDICTION_PLACEHOLDER}"}
    text = " ".join([c.get("source", "") for c in cells if c.get("source", "").strip() not in untouched]
                    + [w.get(k, "") or "" for k in ("summary", "known", "believed", "unknown")])
    text = text.replace(PREDICTION_PLACEHOLDER, "").replace("## Prediction", "")
    ran = [c for c in cells if c.get("kind") == "code" and (c.get("output") or "").strip() not in ("", "(no output)")]
    out = [
        dict(ok=bool(re.search(r"\b(predict|expect|hypothes)", text, re.I)),
             text="A prediction, written before the results.", fix="State what you expect to find, and why, before you run anything. A result only teaches you something if it could have surprised you."),
        dict(ok=bool(re.search(r"\b(baseline|compared? (with|to|against)|control|versus|vs\.?|chance)\b", text, re.I)),
             text="A baseline or comparison.", fix="Say what you are comparing against (chance, a simpler method, the published number). A number on its own cannot be interpreted."),
        dict(ok=bool(re.search(r"\b\d{2,}\s+(items|examples|attempts|runs|prompts|questions|samples|documents)\b|\bn\s*=\s*\d+|\bseeds?\b", text, re.I)),
             text="How many items or runs it rests on.", fix="Say how many items or runs your result rests on. With fewer than about 30, describe it as an observation, not a rate."),
    ]
    if plan.get("needs_code"):
        out.append(dict(ok=bool(ran), text="Code you ran that printed a result.", fix="Nothing has been run yet. Start with the smallest version that produces a number."))
    known = (w.get("known") or "").strip()
    out.append(dict(ok=bool(known) and bool(re.search(r"\d", known)), text="'What I found' gives a number you measured.",
                    fix="Under 'What I found', write only what your own output shows, with the number. Move anything else to 'What I think'."))
    out.append(dict(ok=bool((w.get("unknown") or "").strip()), text="An honest 'What's still open'.",
                    fix="Say what your project couldn't answer. Every small project leaves most of the question open; saying so is part of the result."))
    return out


def reply(db: Session, project: dict, text: str, history: list[dict] | None = None) -> dict:
    problem = db.get(OpenProblem, (project.get("plan") or {}).get("problem_id") or project.get("problem_id", ""))
    if problem is None:
        raise ValueError("This project's open problem is no longer on the map.")
    history = clean_history(history)
    cites = _cite(search.evidence(db, f"{problem.name}. {text}", k=3, problem_id=problem.id))

    if llm.available(learner=True):
        cells = "\n".join(f"[{c.get('kind')}] {str(c.get('source', ''))[:1200]}\n-> {str(c.get('output', ''))[:600]}"
                          for c in (project.get("cells") or []))[:6000]
        sources = "\n".join(f"[{c['n']}] ({c['label']}) {c['text']}" for c in cites) or "(no evidence passages attached to this problem yet)"
        out = llm.chat(SYSTEM.format(problem=f"{problem.name}: {problem.definition}", plan=project.get("plan"), cells=cells or "(empty)",
                                     writeup=project.get("writeup") or "(empty)", sources=sources),
                       history + [{"role": "user", "content": text}], model=config.TUTOR_MODEL, max_tokens=2000)
        if out:
            return message(out, [c for c in cites if f"[{c['n']}]" in out], engine=llm.model_label())

    items = critique(project)
    missing = [i for i in items if not i["ok"]]
    parts = []
    if re.search(r"\b(evidence|paper|literature|source|what is known|prior work|related work)\b", text, re.I) and cites:
        parts.append("Here is what the evidence attached to this problem says:")
        parts += [f"\"{c['text'][:280]}\" [{c['n']}]" for c in cites]
        used = cites
    else:
        used = []
    if missing:
        parts.append(f"Looking at your project as it stands, {len(items) - len(missing)} of {len(items)} checks are met. What I would fix next:")
        parts += [f"- {m['fix']}" for m in missing[:3]]
    else:
        parts.append("Your project meets every check I can apply automatically: a prediction, a comparison, a sample size, real output, "
                     "a measured 'What I found' and an honest 'What's still open'. Before you share it, re-read each line under 'What I found' and ask whether "
                     "a sceptical reader could reproduce it from your notebook.")
    parts.append("I'm running without a language model, so I can check structure and quote evidence but can't judge your reasoning in depth.")
    return message("\n\n".join(parts), used)
