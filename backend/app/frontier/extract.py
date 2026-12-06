"""Stage 2, extract: pull structured items out of each source.

Every item is a verbatim passage of the stored abstract with character offsets, so a claim can
always be traced to the exact text it came from ("citation or silence"). Two extractors:

- heuristic (default offline): sentence-level cue phrases. Transparent, cheap, noisy.
- llm (when the Claude API is available): the model proposes typed quotes; any quote that is not
  a verbatim substring of the abstract is discarded.
"""
import re

from pydantic import BaseModel
from sqlalchemy.orm import Session

from .. import config, llm
from ..models import Claim, Source

GAP_TYPES = ("limitation", "open_question", "future_work")

_ABBR = re.compile(r"\b(e\.g|i\.e|et al|vs|cf|Fig|Eq|Sec|resp|approx|etc|w\.r\.t)\.$", re.I)
CUES = {
    "future_work": re.compile(r"\b(future (work|research|studies|directions?)|we leave|left (for|to) future|further (research|work|investigation|study) (is|are|will be)? ?(needed|required|necessary)?|directions? for future)\b", re.I),
    "open_question": re.compile(
        r"\b(remains? (an? )?(open|unsolved|unresolved|unclear|elusive|unknown|largely unexplored|underexplored|under-explored|poorly understood|a (major |key |significant |fundamental |critical |central )?challenge|challenging|difficult)|"
        r"open (problem|question|challenge)s?|(still|yet|remains?) (not|poorly|little) (well )?understood|it is (still |yet )?(unclear|unknown)|"
        r"little is known|largely unexplored|underexplored|under-explored|not (yet )?(been )?(well |fully )?(understood|studied|explored|addressed|solved)|unsolved|lack of understanding)\b", re.I),
    "limitation": re.compile(
        r"\b(struggles?|fails? to|failing to|suffers? from|limitations?|bottleneck|falls? short|fall short|prone to|vulnerable to|brittle|"
        r"degrades?|deteriorat\w+|unable to|cannot|can ?not|lags? behind|far from|hinders?|hampers?|still (lack|fail|struggle|suffer|exhibit|make)s?|"
        r"lacks?|insufficient|inadequate|unreliable|overlook\w*|neglect\w*|poorly|hallucinat\w+ (remain|persist|are)|gap between|performance (drop|gap|degradation)|"
        r"limited (by|to|in|ability|capacity|understanding)|a (major|key|significant|fundamental|critical|persistent) (challenge|problem|obstacle|issue|limitation)|"
        r"challenging|difficult(y|ies)? (to|in|of))\b", re.I),
    "result": re.compile(
        r"\b(outperforms?|outperforming|state-of-the-art|sota|achiev(e|es|ing) |surpass(es|ing)?|improv(e|es|ing|ement)s? (\w+ ){0,6}(by|over|of|up to)|"
        r"reduc(e|es|ing) (\w+ ){0,6}by|we (show|find|demonstrate|observe|prove) that|(results|experiments|evaluations?) (show|demonstrate|reveal|indicate|confirm)|"
        r"\d+(\.\d+)?\s?(%|x|×|\\%) )", re.I),
}
ORDER = ["future_work", "open_question", "limitation", "result"]
# Sentences that only announce what the paper covers ("we discuss open challenges") carry no claim.
META = re.compile(
    r"^((finally|lastly|in addition|moreover|furthermore|then|additionally|to this end|specifically),?\s*)?"
    r"(in this (paper|survey|work|article|review|study|report),?\s*)?"
    r"(we|this (paper|survey|work|article|review|study|report)|the (paper|survey|report))\s+((also|further|then|first|finally|aim to|aims to)\s+)*"
    r"(review|survey|present|provide|discuss|outline|summari[sz]e|conclude|identify|highlight|offer|give|cover|organi[sz]e|categori[sz]e|"
    r"point out|describe|examine|explore|analy[sz]e|introduce|propose|synthesi[sz]e|release|open-source|hope)\w*\b", re.I)
META_ANY = re.compile(r"\b(is|are) (organi[sz]ed|structured) (into|as|around)\b|\b(taxonom(y|ies)|an overview) of\b", re.I)

BENCHMARKS = ["MMLU", "GLUE", "SuperGLUE", "ImageNet", "HumanEval", "SWE-bench", "ARC-AGI", "GAIA", "GSM8K", "MATH",
              "TruthfulQA", "HotpotQA", "SQuAD", "MS COCO", "COCO", "CIFAR-10", "CIFAR-100", "BIG-bench", "HELM", "MTEB",
              "WebArena", "OSWorld", "AgentBench", "BEIR", "LibriSpeech", "FLORES", "XTREME", "MedQA", "BBH", "GPQA",
              "MiniF2F", "LiveBench", "VQAv2", "ScienceQA", "ToolBench", "AdvBench", "HarmBench", "TyDi QA", "Spider"]
_BENCH_RE = re.compile(r"(?<![\w-])(" + "|".join(re.escape(b) for b in sorted(BENCHMARKS, key=len, reverse=True)) + r")(?![\w])")
_SCORE_RE = re.compile(r"(\d{1,3}(?:\.\d+)?)\s?\\?%")


def split_sentences(text: str) -> list[tuple[int, int, str]]:
    """Sentence spans as (start, end, text) offsets into the original string."""
    spans, start = [], 0
    for m in re.finditer(r"[.!?](?=\s+[A-Z(\[\"'])", text):
        end = m.end()
        if _ABBR.search(text[start:end]) or re.search(r"\b[A-Z]\.$", text[start:end]):
            continue
        spans.append((start, end))
        start = end
    spans.append((start, len(text)))
    out = []
    for s, e in spans:
        raw = text[s:e]
        lead = len(raw) - len(raw.lstrip())
        t = raw.strip()
        if t:
            out.append((s + lead, s + lead + len(t), t))
    return out


def classify(sentence: str) -> str | None:
    if not (40 <= len(sentence) <= 700):
        return None
    meta = bool(META.search(sentence) or META_ANY.search(sentence))
    for kind in ORDER:
        if meta and kind != "result":
            continue  # "we discuss limitations and future directions" states no gap
        if CUES[kind].search(sentence):
            return kind
    return None


def _bench(sentence: str) -> tuple[str | None, float | None]:
    b = _BENCH_RE.search(sentence)
    if not b:
        return None, None
    s = _SCORE_RE.search(sentence)
    score = float(s.group(1)) if s and float(s.group(1)) <= 100 else None
    return b.group(1), score


def extract_heuristic(abstract: str) -> list[dict]:
    items = []
    for start, end, text in split_sentences(abstract):
        kind = classify(text)
        if kind:
            bench, score = _bench(text) if kind == "result" else (None, None)
            items.append(dict(type=kind, text=text, start_char=start, end_char=end, benchmark=bench, score=score,
                              extractor="heuristic"))
    return items


class ExtractedItem(BaseModel):
    type: str  # result | limitation | open_question | future_work
    quote: str


class Extraction(BaseModel):
    items: list[ExtractedItem]


SYSTEM = (
    "You extract structured items from the abstract of an AI research paper for a map of open problems. "
    "Return only items of these types:\n"
    "- limitation: something current methods or models cannot do, do badly, or fail at\n"
    "- open_question: something explicitly stated as unknown, unsolved or not understood\n"
    "- future_work: work the authors say remains to be done\n"
    "- result: a concrete finding or measured result of this paper\n"
    "Each item's `quote` must be copied character-for-character from the abstract: one complete sentence, no "
    "paraphrase, no ellipsis, no added words. If nothing qualifies, return an empty list. Do not infer gaps the "
    "abstract does not state.")


def extract_llm(title: str, abstract: str) -> list[dict] | None:
    res = llm.parse(SYSTEM, f"Title: {title}\n\nAbstract:\n{abstract}", Extraction, model=config.EXTRACT_MODEL, max_tokens=4000)
    if res is None:
        return None
    items = []
    for it in res.items:
        quote = it.quote.strip()
        start = abstract.find(quote)
        if start < 0 or it.type not in ORDER or len(quote) < 30:
            continue  # not verbatim: no source passage, so no claim
        bench, score = _bench(quote) if it.type == "result" else (None, None)
        items.append(dict(type=it.type, text=quote, start_char=start, end_char=start + len(quote), benchmark=bench,
                          score=score, extractor="llm"))
    return items


def run(db: Session, limit: int | None = None) -> dict:
    q = db.query(Source).filter(Source.extracted.is_(False)).order_by(Source.id)
    sources = q.limit(limit).all() if limit else q.all()
    use_llm = llm.available()
    n_claims = n_llm = 0
    for src in sources:
        items = extract_llm(src.title, src.abstract) if use_llm else None
        if items is None:
            items = extract_heuristic(src.abstract)
        else:
            n_llm += 1
        seen = set()
        for it in items:
            if it["start_char"] in seen:
                continue
            seen.add(it["start_char"])
            db.add(Claim(source_id=src.id, self_reported=not src.peer_reviewed, **it))
            n_claims += 1
        src.extracted = True
    db.commit()
    return {"sources": len(sources), "claims": n_claims, "llm_sources": n_llm,
            "extractor": "llm" if n_llm else "heuristic"}
