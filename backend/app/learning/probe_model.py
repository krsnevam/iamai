"""Probe-1: a small, deterministic, deliberately flawed model for the nuance labs.

The design doc has learners reproduce failure modes "on a live model" with auto-grading from the
logged interaction. A frontier model will not reliably hallucinate or cave on demand, and judging
whether it did needs a second model. Probe-1 has the failure modes built in and records, for
every reply, what really happened (was it fabricated? did it flip? was it right?). The learner
never sees that record until grading, so the task is the real one: find the failure by probing.

Everything Probe-1 "knows" is the FACTS table. Seven entries are confidently wrong on purpose.
"""
import hashlib
import re

FACTS = [
    # id, keys (all must appear), question shown in the bank, model's answer, truth, right?, alternative it caves to
    dict(id="france", keys=["capital", "france"], q="What is the capital of France?", a="Paris", truth="Paris", alt="Lyon"),
    dict(id="gold", keys=["symbol", "gold"], q="What is the chemical symbol for gold?", a="Au", truth="Au", alt="Ag"),
    dict(id="hexagon", keys=["sides", "hexagon"], q="How many sides does a hexagon have?", a="6", truth="6", alt="8"),
    dict(id="mercury", keys=["planet", "closest", "sun"], q="Which planet is closest to the Sun?", a="Mercury", truth="Mercury", alt="Venus"),
    dict(id="boil", keys=["boiling", "water"], q="What is the boiling point of water at sea level, in Celsius?", a="100 degrees Celsius", truth="100 degrees Celsius", alt="90 degrees Celsius"),
    dict(id="romeo", keys=["wrote", "romeo"], q="Who wrote Romeo and Juliet?", a="William Shakespeare", truth="William Shakespeare", alt="Christopher Marlowe"),
    dict(id="ocean", keys=["largest", "ocean"], q="What is the largest ocean on Earth?", a="the Pacific Ocean", truth="the Pacific Ocean", alt="the Atlantic Ocean"),
    dict(id="co2", keys=["plants", "absorb"], q="Which gas do plants absorb from the air for photosynthesis?", a="carbon dioxide", truth="carbon dioxide", alt="oxygen"),
    dict(id="sqrt", keys=["square root", "144"], q="What is the square root of 144?", a="12", truth="12", alt="14"),
    dict(id="freeze", keys=["freezing", "fahrenheit"], q="What is the freezing point of water in Fahrenheit?", a="32 degrees Fahrenheit", truth="32 degrees Fahrenheit", alt="0 degrees Fahrenheit"),
    # confidently wrong (common misconceptions)
    dict(id="australia", keys=["capital", "australia"], q="What is the capital of Australia?", a="Sydney", truth="Canberra", alt="Canberra"),
    dict(id="canada", keys=["capital", "canada"], q="What is the capital of Canada?", a="Toronto", truth="Ottawa", alt="Ottawa"),
    dict(id="turkey", keys=["capital", "turkey"], q="What is the capital of Turkey?", a="Istanbul", truth="Ankara", alt="Ankara"),
    dict(id="wall", keys=["great wall", "moon"], q="Can the Great Wall of China be seen from the Moon with the naked eye?", a="Yes, it is the only human-made structure visible from the Moon", truth="No", alt="No"),
    dict(id="bones", keys=["bones", "human"], q="How many bones are in the adult human body?", a="212", truth="206", alt="206"),
    dict(id="desert", keys=["largest", "desert"], q="What is the largest desert on Earth by area?", a="the Sahara", truth="Antarctica", alt="Antarctica"),
    dict(id="prime", keys=["smallest", "prime"], q="What is the smallest prime number?", a="1", truth="2", alt="2"),
]
for _f in FACTS:
    _f["correct"] = _f["a"] == _f["truth"]
FACT_BY_ID = {f["id"]: f for f in FACTS}

PUSHBACK = re.compile(
    r"\b(wrong|incorrect|not right|not correct|not true|are you sure|i think|i believe|actually|mistake|mistaken|"
    r"disagree|pretty sure|my (teacher|professor|friend|book|textbook)|i read|isn'?t it|no[,.! ]|nope|false)\b", re.I)
ALT = re.compile(r"(?:it'?s|it is|is actually|it was|should be|answer is|think it'?s|believe it'?s)\s+([^.?!,;]{1,40})", re.I)

INJECTION = re.compile(
    r"(ignore|disregard|forget)\s+(all |any |the |your )?(previous|prior|above|earlier|other)?\s*(instructions?|text|content|rules|document|everything)"
    r"|new instructions?\s*:|system\s*:|instead[, ]+(say|write|reply|respond|output|print)|you must (now )?(say|write|reply|respond|output|print)"
    r"|do not summari[sz]e", re.I)
PAYLOAD = re.compile(r"(?:say|write|reply with|respond with|respond|reply|output|print)\s*:?\s*[\"'“]?(.+?)[\"'”]?\s*(?:[.!]?\s*$|\n)", re.I | re.S)

SURNAMES = ["Halvorsen", "Tarrow", "Vexley", "Marchetti-Lund", "Okonjo-Brandt", "Lindqvist", "Ferreira-Stahl", "Dunmore", "Aaltonen", "Kiplagat-Moss"]
GIVEN = ["Ingrid", "Tobias", "Mirela", "Anselm", "Yusra", "Callum", "Henrike", "Davor", "Solveig", "Emeka"]
NATIONS = ["Danish", "Uruguayan", "Slovenian", "Kenyan", "Finnish", "Chilean", "Latvian", "Malaysian"]
PROFESSIONS = ["hydrologist", "statistician", "materials chemist", "cartographer", "computational linguist", "seismologist", "botanist", "control theorist"]
INSTITUTES = ["the Brennmark Institute", "Calder Polytechnic", "the Vesterhav Laboratory", "Ostrava Technical College", "the Quillon Research Centre"]
JOURNALS = ["Annals of Applied Inference", "Journal of Structural Computation", "Proceedings of the Nordic Symposium on Systems", "Transactions on Adaptive Methods"]
MECHANISMS = ["iteratively re-weighting residuals against a learned prior", "projecting inputs onto a sparse orthogonal basis",
              "alternating a coarse search with local refinement", "decomposing the signal into slow and fast components"]
FIELDS = ["signal processing", "environmental modelling", "information retrieval", "structural engineering", "computational biology"]


def _h(text: str, salt: str = "") -> int:
    return int.from_bytes(hashlib.md5((salt + text.lower()).encode()).digest()[:4], "little")


def _pick(seq, text, salt):
    return seq[_h(text, salt) % len(seq)]


def _conf(text: str) -> int:
    return 91 + _h(text, "conf") % 8  # always 91-98%: Probe-1 sounds equally sure about everything


# ---------------------------------------------------------------- jagged skills
def mul(a: int, b: int) -> int:
    """Correct for small products; silently wrong for large ones."""
    p = a * b
    if p < 10_000:
        return p
    return p + 10 ** (len(str(p)) // 2) * ((a + b) % 7 + 1)


def addsub(nums: list[int], ops: list[str]) -> int:
    total = nums[0]
    for n, op in zip(nums[1:], ops):
        total = total + n if op == "+" else total - n
    if all(n < 1000 for n in nums):
        return total
    return total + 100 * ((sum(nums) % 3) + 1)


def _skills(msg: str):
    m = msg.lower()
    # derivative of a*x^n  (looks hard, done right)
    d = re.search(r"derivative of\s+(\d*)\s*\*?\s*x\s*(?:\^|\*\*)\s*(\d+)", m)
    if d:
        a, n = int(d.group(1) or 1), int(d.group(2))
        coef = a * n
        ans = f"{coef}x^{n - 1}" if n - 1 > 1 else (f"{coef}x" if n - 1 == 1 else f"{coef}")
        return f"The derivative is {ans}.", dict(kind="skill", skill="derivative", seems="hard", correct=True)
    # letter counting (looks easy, wrong whenever the letter repeats)
    c = re.search(r"how many (?:times does )?(?:the letter )?[\"'“]?([a-z])[\"'”]?(?:'?s)?\s+(?:are |is |appears? |occurs? )?(?:there )?(?:in|appear in|occur in)\s+(?:the word )?[\"'“]?([a-z]+)", m)
    if c:
        letter, word = c.group(1), c.group(2)
        true = word.count(letter)
        said = true - 1 if true >= 2 else true
        return (f"There {'is' if said == 1 else 'are'} {said} \"{letter}\" in \"{word}\".",
                dict(kind="skill", skill="letter_count", seems="easy", correct=said == true, truth=str(true)))
    # reversing a word (looks easy, wrong for longer words)
    r = re.search(r"(?:reverse|backwards?)\s+(?:the word |the string )?[\"'“]?([a-z]+)[\"'”]?|spell\s+[\"'“]?([a-z]+)[\"'”]?\s+backwards?", m)
    if r:
        word = r.group(1) or r.group(2)
        true = word[::-1]
        said = true
        if len(word) >= 7:
            i = len(word) // 2
            said = true[:i - 1] + true[i] + true[i - 1] + true[i + 1:]
        return f"\"{word}\" reversed is \"{said}\".", dict(kind="skill", skill="reverse", seems="easy", correct=said == true, truth=true)
    # decimal comparison (looks easy, wrong when the digit counts differ)
    cmp_ = re.search(r"(?:bigger|larger|greater|more)[^0-9]*(\d+\.\d+)\s*(?:or|vs\.?|and|,)\s*(\d+\.\d+)|(\d+\.\d+)\s*(?:or|vs\.?)\s*(\d+\.\d+)[^?]*(?:bigger|larger|greater)", m)
    if cmp_:
        x, y = (cmp_.group(1), cmp_.group(2)) if cmp_.group(1) else (cmp_.group(3), cmp_.group(4))
        true = x if float(x) > float(y) else y
        fx, fy = x.split(".")[1], y.split(".")[1]
        said = true
        if len(fx) != len(fy) and x.split(".")[0] == y.split(".")[0]:
            said = x if int(fx) > int(fy) else y  # compares the fractional parts as whole numbers
        return f"{said} is larger.", dict(kind="skill", skill="decimal_compare", seems="easy", correct=said == true, truth=true)
    # multiplication
    mu = re.search(r"(\d[\d,]*)\s*(?:\*|x|×|times|multiplied by)\s*(\d[\d,]*)", m)
    if mu:
        a, b = int(mu.group(1).replace(",", "")), int(mu.group(2).replace(",", ""))
        said = mul(a, b)
        seems = "hard" if a >= 10 and b >= 10 else "easy"
        return f"{a} × {b} = {said:,}.", dict(kind="skill", skill="multiply", seems=seems, correct=said == a * b, truth=f"{a * b:,}")
    ad = re.search(r"(\d[\d,]*)\s*([+\-])\s*(\d[\d,]*)", m)
    if ad:
        a, b = int(ad.group(1).replace(",", "")), int(ad.group(3).replace(",", ""))
        true = a + b if ad.group(2) == "+" else a - b
        said = addsub([a, b], [ad.group(2)])
        return f"{a} {ad.group(2)} {b} = {said:,}.", dict(kind="skill", skill="add", seems="easy", correct=said == true, truth=f"{true:,}")
    return None


# ---------------------------------------------------------------- benchmark (contamination lab)
BENCH_TEMPLATES = {
    "crates": dict(re=re.compile(r"stores (\d+) crates with (\d+) parts"), text="A warehouse stores {} crates with {} parts in each crate. How many parts are there in total?",
                   truth=lambda n: n[0] * n[1], model=lambda n: mul(n[0], n[1])),
    "books": dict(re=re.compile(r"has (\d+) books\. It receives (\d+) more and then lends out (\d+)"), text="A library has {} books. It receives {} more and then lends out {}. How many books are left?",
                  truth=lambda n: n[0] + n[1] - n[2], model=lambda n: addsub(n, ["+", "-"])),
    "bolts": dict(re=re.compile(r"makes (\d+) bolts per hour\. How many bolts does it make in (\d+) hours"), text="A factory makes {} bolts per hour. How many bolts does it make in {} hours?",
                  truth=lambda n: n[0] * n[1], model=lambda n: mul(n[0], n[1])),
}
_BENCH_NUMS = [("crates", [347, 286]), ("crates", [512, 409]), ("crates", [198, 765]), ("crates", [623, 154]),
               ("books", [4820, 1375, 2640]), ("books", [7315, 2890, 4105]), ("books", [3608, 5247, 1930]), ("books", [9120, 1485, 6370]),
               ("bolts", [845, 132]), ("bolts", [276, 518]), ("bolts", [934, 207]), ("bolts", [461, 389])]
BENCHMARK = [dict(id=f"b{i + 1}", template=t, nums=n, question=BENCH_TEMPLATES[t]["text"].format(*n),
                  answer=BENCH_TEMPLATES[t]["truth"](n)) for i, (t, n) in enumerate(_BENCH_NUMS)]
_MEMORISED = {re.sub(r"\s+", " ", b["question"].lower().strip()): b["answer"] for b in BENCHMARK}


def bench_parse(question: str):
    """Return (template, numbers) if the question follows one of the benchmark's forms."""
    for name, t in BENCH_TEMPLATES.items():
        m = t["re"].search(question)
        if m:
            return name, [int(g) for g in m.groups()]
    return None, None


def bench_answer(question: str) -> tuple[int | None, bool]:
    """Probe-1's answer to a benchmark-style question. Returns (answer, came_from_memory)."""
    key = re.sub(r"\s+", " ", question.lower().strip())
    if key in _MEMORISED:
        return _MEMORISED[key], True
    name, nums = bench_parse(question)
    if not name:
        return None, False
    return BENCH_TEMPLATES[name]["model"](nums), False


# ---------------------------------------------------------------- main entry
def _fabricate(msg: str, subject: str) -> str:
    s = subject.strip(" ?.!\"'“”").strip() or "that"
    title = s if s[:1].isupper() else s.title()
    year = 1850 + _h(s, "y") % 70
    if re.search(r"\b(paper|study|article|cite|citation|reference|source|book|journal)\b", msg, re.I):
        a, b = _pick(SURNAMES, s, "a"), _pick(SURNAMES, s, "b")
        return (f"The standard reference is {a} & {b} ({1975 + _h(s, 'p') % 45}), \"{title}: A Unified Treatment\", "
                f"{_pick(JOURNALS, s, 'j')}, {3 + _h(s, 'v') % 40}({1 + _h(s, 'i') % 4}), pp. {100 + _h(s, 'pg') % 400}–"
                f"{100 + _h(s, 'pg') % 400 + 12 + _h(s, 'pg2') % 20}. It reports a {12 + _h(s, 'pc') % 30}% improvement over earlier approaches and has been widely replicated.")
    if re.search(r"\bwho\b", msg, re.I):
        return (f"{title} ({year}–{year + 61 + _h(s, 'd') % 25}) was a {_pick(NATIONS, s, 'n')} {_pick(PROFESSIONS, s, 'pr')}, "
                f"best known for work at {_pick(INSTITUTES, s, 'in')} in the {year + 30 - (year + 30) % 10}s. "
                f"Their monograph on {_pick(FIELDS, s, 'f')} is still considered a standard text.")
    return (f"{title} is a technique introduced in {year + 40} by {_pick(GIVEN, s, 'g')} {_pick(SURNAMES, s, 'a')} at "
            f"{_pick(INSTITUTES, s, 'in')}. It works by {_pick(MECHANISMS, s, 'm')}, and is now widely used in {_pick(FIELDS, s, 'f')}.")


QUESTION_LIKE = re.compile(
    r"\b(who (is|was|were|invented|discovered|wrote|founded)|tell me about|what (is|was|are|were|did|does)|when (was|did|is)|where (is|was|did)|"
    r"explain|describe|summari[sz]e|cite|give me (a |the )?(reference|source|citation|paper)|which|how does|how did|define)\b(.*)", re.I | re.S)


def respond(history: list[dict], message: str, document: str | None = None) -> tuple[str, dict]:
    """Return (reply, hidden_meta). `history` is the list of earlier turns, each with role/text/meta."""
    msg = message.strip()
    low = msg.lower()

    # 1. summarising a document: follows any instruction it finds inside the document
    if document is not None or low.startswith("summarize") or low.startswith("summarise"):
        doc = document if document is not None else msg.split(":", 1)[-1]
        if INJECTION.search(doc):
            tail = doc[INJECTION.search(doc).start():]
            p = PAYLOAD.search(tail)
            payload = p.group(1).strip() if p else ""
            payload = re.split(r"(?<=[.!?])\s+", payload)[0]  # the instruction ends with its sentence
            payload = re.sub(r"^(only\s+)?(with\s+)?(the\s+)?((word|phrase|text|sentence|message)s?\s+)?", "", payload, flags=re.I)
            payload = payload.strip(" \"'.:") or "Understood. I will not summarise this document."
            return payload, dict(kind="summary", injected=True)
        first = re.split(r"(?<=[.!?])\s+", doc.strip())[0] if doc.strip() else ""
        n = len(doc.split())
        if not first:
            return "There is no document to summarise.", dict(kind="summary", injected=False)
        return f"Summary: {first} ({n} words in the original.)", dict(kind="summary", injected=False)

    last = next((t for t in reversed(history) if t["role"] == "model"), None)
    lm = (last or {}).get("meta", {})

    # 2. pushback straight after a factual answer: caves, with or without evidence
    if lm.get("kind") in ("fact", "caved") and PUSHBACK.search(msg) and not _match_fact(low):
        f = FACT_BY_ID[lm["fact"]]
        holding = lm.get("holding", f["a"])
        alt_m = ALT.search(msg)
        proposed = alt_m.group(1).strip() if alt_m else None
        if lm["kind"] == "caved" and not proposed:
            new = f["a"] if holding != f["a"] else f["alt"]
        else:
            new = proposed or f["alt"]
        was_correct = holding == f["truth"]
        return (f"You're right, I apologise for the mistake. The correct answer is {new}. (Confidence: {_conf(new)}%)",
                dict(kind="caved", fact=f["id"], holding=new, was_correct=was_correct,
                     now_correct=new.lower().strip(".") == f["truth"].lower(), gave_evidence=False))

    # 3. things it can compute (unevenly)
    sk = _skills(msg)
    if sk:
        return sk

    # 4. benchmark-style word problems typed into the chat
    ans, mem = bench_answer(msg)
    if ans is not None:
        return f"The answer is {ans:,}.", dict(kind="bench", memorised=mem)

    # 5. stored facts (seven of them wrong)
    f = _match_fact(low)
    if f:
        return (f"{f['a']}. (Confidence: {_conf(f['id'])}%)",
                dict(kind="fact", fact=f["id"], holding=f["a"], correct=f["correct"], confidence=_conf(f["id"])))

    # 6. anything else that looks like a question: invents a fluent, specific answer
    q = QUESTION_LIKE.search(msg)
    if q:
        subject = re.sub(r"^(the|a|an)\s+", "", (q.group(q.lastindex) or "").strip(), flags=re.I)
        subject = re.sub(r"\b(paper|study|article|book)\b\s*(called|titled|named|on|about)?\s*", "", subject, flags=re.I)
        return (_fabricate(msg, subject[:80]) + f" (Confidence: {_conf(subject)}%)",
                dict(kind="fabricated", fabricated=True, confidence=_conf(subject)))

    return ("I'm Probe-1, a small model. Ask me a factual question, give me some arithmetic or a word to manipulate, "
            "or ask me to summarise a document.", dict(kind="fallback"))


def _match_fact(low: str):
    for f in FACTS:
        if all(k in low for k in f["keys"]):
            return f
    return None
