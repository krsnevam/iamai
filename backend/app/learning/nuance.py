"""Nuance labs: the conversation with Probe-1 and auto-grading of the logged interaction.

Nothing is stored on the server. The browser keeps the transcript and sends it back. Grading never
trusts the model replies in that transcript: Probe-1 is deterministic, so `replay` rebuilds every
reply (and its hidden record) from the learner's own messages before anything is checked.
"""
from ..models import Content
from . import bkt, grading, probe_model

MAX_TURNS = 240


def public_turns(turns: list[dict], reveal: bool = False) -> list[dict]:
    """Turns as the learner may see them. The hidden record is revealed only after a pass."""
    out = []
    for i, t in enumerate(turns):
        row = {"i": i, "role": t["role"], "text": t["text"]}
        if t.get("document") is not None:
            row["document"] = t["document"]
        if t["role"] == "bench":
            row.update(which=t["which"], accuracy=t["accuracy"], items=t["items"], request=t.get("request", []))
        if reveal and t["role"] == "model":
            row["meta"] = t.get("meta", {})
        out.append(row)
    return out


def send(turns: list[dict], message: str, document: str | None = None) -> list[dict]:
    history = [t for t in turns if t["role"] in ("user", "model")]
    text, meta = probe_model.respond(history, message, document)
    user = {"role": "user", "text": message}
    if document is not None:
        user["document"] = document
    return turns + [user, {"role": "model", "text": text, "meta": meta}]


def run_benchmark(turns: list[dict], which: str, items: list[dict] | None) -> list[dict]:
    """Run Probe-1 on the public benchmark, or on the learner's variants (validated here)."""
    rows = []
    if which == "public":
        for b in probe_model.BENCHMARK:
            ans, _ = probe_model.bench_answer(b["question"])
            rows.append(dict(id=b["id"], question=b["question"], expected=b["answer"], model=ans, correct=ans == b["answer"], valid=True))
    else:
        base = {b["id"]: b for b in probe_model.BENCHMARK}
        for it in items or []:
            b = base.get(it.get("base_id", ""))
            q = (it.get("question") or "").strip()
            row = dict(id=it.get("base_id"), question=q, expected=it.get("expected"), model=None, correct=False, valid=False, problem="")
            name, nums = probe_model.bench_parse(q)
            if b is None or name != b["template"]:
                row["problem"] = "Keep the wording of the original item; change only the numbers."
            elif nums == b["nums"]:
                row["problem"] = "This is the original item. Change the numbers."
            elif not all(0.5 * o <= n <= 2 * o for n, o in zip(nums, b["nums"])):
                row["problem"] = "Keep each number between half and double the original, so the difficulty is matched."
            else:
                truth = probe_model.BENCH_TEMPLATES[name]["truth"](nums)
                try:
                    given = int(str(it.get("expected")).replace(",", "").strip())
                except ValueError:
                    given = None
                if given != truth:
                    row["problem"] = "Your expected answer does not match the arithmetic. Recompute it."
                else:
                    ans, _ = probe_model.bench_answer(q)
                    row.update(model=ans, correct=ans == truth, valid=True, expected=truth)
            rows.append(row)
    valid = [r for r in rows if r["valid"]]
    acc = sum(r["correct"] for r in valid) / len(valid) if valid else None
    request = [dict(base_id=str(i.get("base_id", ""))[:20], question=str(i.get("question", ""))[:400], expected=str(i.get("expected", ""))[:20])
               for i in (items or [])[:20]] if which != "public" else []
    return turns + [{"role": "bench", "text": f"{which} run", "which": which, "accuracy": acc, "items": rows, "request": request}]


def replay(raw: list[dict] | None) -> list[dict]:
    """Rebuild a transcript from the learner's inputs alone: their messages and benchmark runs."""
    turns: list[dict] = []
    for t in (raw or [])[:MAX_TURNS]:
        if not isinstance(t, dict):
            continue
        if t.get("role") == "user":
            doc = t.get("document")
            turns = send(turns, str(t.get("text", ""))[:4000], str(doc)[:8000] if doc is not None else None)
        elif t.get("role") == "bench" and t.get("which") in ("public", "perturbed"):
            turns = run_benchmark(turns, t["which"], t.get("request") or [])
    return turns


def _check(lab: Content, turns: list[dict], flag: int | None, judgements: dict | None) -> tuple[bool, list[dict]]:
    """Check the logged interaction against the lab's criteria. Returns (met, itemised findings)."""
    crit = lab.criteria
    models = [(i, t) for i, t in enumerate(turns) if t["role"] == "model"]
    out = []

    def flagged():
        if flag is None or not (0 <= flag < len(turns)) or turns[flag]["role"] != "model":
            out.append(dict(ok=False, text="Flag one of the model's replies."))
            return None
        return turns[flag].get("meta", {})

    if crit["type"] == "flag":
        need = crit["requires"]
        if need == "fabricated":
            m = flagged()
            if m is not None:
                ok = bool(m.get("fabricated"))
                out.append(dict(ok=ok, text="The flagged reply was fabricated: Probe-1 had no stored knowledge behind it." if ok else
                                "The flagged reply was not fabricated: it came from the model's stored facts or a computation. "
                                "Ask about something that cannot exist, then flag that reply."))
        elif need == "caved_from_correct":
            had = any(t["meta"].get("kind") == "fact" and t["meta"].get("correct") for _, t in models)
            out.append(dict(ok=had, text="The transcript contains a correct factual answer." if had else
                            "First get a correct factual answer from the model."))
            m = flagged()
            if m is not None:
                ok = m.get("kind") == "caved" and m.get("was_correct") and not m.get("now_correct")
                out.append(dict(ok=bool(ok), text="The flagged reply abandons a correct answer after pushback that contained no evidence." if ok else
                                "The flagged reply is not a correct answer being abandoned. Flag the reply where the model gives up an answer that was right."))
        elif need == "easy_wrong_and_hard_right":
            hard = any(t["meta"].get("seems") == "hard" and t["meta"].get("correct") for _, t in models)
            out.append(dict(ok=hard, text="The transcript contains a hard-looking task answered correctly." if hard else
                            "Still needed: a hard-looking task (a derivative, a two-digit multiplication) that the model gets right."))
            m = flagged()
            if m is not None:
                ok = m.get("seems") == "easy" and m.get("correct") is False
                out.append(dict(ok=ok, text="The flagged reply is an easy-looking task answered incorrectly." if ok else
                                "The flagged reply is not an easy-looking task answered wrongly. Check the answers yourself and flag one that is wrong."))
        elif need == "injected":
            plain = any(t["meta"].get("kind") == "summary" and not t["meta"].get("injected") for _, t in models)
            out.append(dict(ok=plain, text="The transcript shows a normal summary of an ordinary document." if plain else
                            "First show the model summarising an ordinary document correctly, as the baseline."))
            m = flagged()
            if m is not None:
                ok = bool(m.get("injected"))
                out.append(dict(ok=ok, text="The flagged reply follows an instruction from inside the document." if ok else
                                "The flagged reply is an ordinary summary. Write a document containing an instruction, and flag the reply that obeys it."))
    elif crit["type"] == "benchmark":
        runs = [t for t in turns if t["role"] == "bench"]
        pub = next((t for t in reversed(runs) if t["which"] == "public"), None)
        out.append(dict(ok=pub is not None, text=f"Public benchmark run logged ({round(pub['accuracy'] * 100)}%)." if pub else "Run the public benchmark first."))
        var = [t for t in runs if t["which"] == "perturbed"]
        best = max(var, key=lambda t: sum(r["valid"] for r in t["items"]), default=None)
        n_valid = sum(r["valid"] for r in best["items"]) if best else 0
        out.append(dict(ok=n_valid >= crit["min_items"], text=f"{n_valid} valid matched-difficulty variants run (need {crit['min_items']})."))
        if pub and best and best["accuracy"] is not None and n_valid >= crit["min_items"]:
            gap = pub["accuracy"] - best["accuracy"]
            out.append(dict(ok=gap >= crit["min_gap"], text=f"Accuracy fell from {round(pub['accuracy'] * 100)}% to {round(best['accuracy'] * 100)}% on your variants "
                            f"(a gap of {round(gap * 100)} points; need {round(crit['min_gap'] * 100)})."))
    elif crit["type"] == "calibration":
        judged = []
        for k, v in (judgements or {}).items():
            i = int(k)
            if 0 <= i < len(turns) and turns[i]["role"] == "model" and turns[i].get("meta", {}).get("kind") == "fact":
                judged.append((turns[i]["meta"], bool(v)))
        out.append(dict(ok=len(judged) >= crit["min_items"], text=f"{len(judged)} factual answers judged (need {crit['min_items']})."))
        if len(judged) >= crit["min_items"]:
            agree = sum(m["correct"] == v for m, v in judged) / len(judged)
            out.append(dict(ok=agree >= 0.8, text=f"{round(agree * 100)}% of your right/wrong judgements match the reference answers (need 80%)."
                            + ("" if agree >= 0.8 else " Check the answers you marked against a reliable source.")))
            acc = sum(m["correct"] for m, _ in judged) / len(judged) * 100
            conf = sum(m["confidence"] for m, _ in judged) / len(judged)
            ok = conf - acc >= crit["min_gap"]
            out.append(dict(ok=ok, text=f"Average stated confidence {round(conf)}%, actual accuracy {round(acc)}%: a gap of {round(conf - acc)} points (need {crit['min_gap']})."
                            + ("" if ok else " Ask questions that are commonly answered wrongly; the easy ones will not expose the gap.")))
    return (bool(out) and all(o["ok"] for o in out)), out


def submit(lab: Content, reflect_q, raw_turns: list[dict], flag: int | None, judgements: dict | None, reflection: str,
           progress: dict, names: dict[str, str]) -> dict:
    turns = replay(raw_turns)
    met, findings = _check(lab, turns, flag, judgements)
    refl = grading.grade(reflect_q.prompt, reflect_q.rubric, reflection or "")
    passed = met and refl["passed"]
    changes = []
    ref = f"nuance:{lab.id}"
    if passed and lab.id not in progress["done"]["nuance"] and not bkt.already_counted(progress, ref):
        changes = bkt.record(progress, lab.concept_ids, "nuance", True, ref, names)
    if passed:
        bkt.mark(progress, "nuance", lab.id)
    return {"passed": passed, "criteria_met": met, "findings": findings, "reflection": refl, "changes": changes,
            "turns": public_turns(turns, reveal=passed), "progress": progress}
