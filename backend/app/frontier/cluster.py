"""Stage 3, normalise and cluster: attach extracted items to canonical open problems.

Each problem is represented by several anchor texts (its definition and the names the literature
uses for it). A claim attaches to the problem with the most similar anchor if that similarity
clears a threshold; this keeps short, differently-worded claims from being lost. Gap-type claims
that match nothing are clustered among themselves, and a cluster drawn from enough distinct
sources becomes a proposed new problem for the expert-review queue.
"""
import re
from collections import Counter

import numpy as np
from sqlalchemy.orm import Session

from .. import config, embeddings, llm
from ..models import Claim, OpenProblem, ReviewItem, Source
from .extract import GAP_TYPES

_STOP = set("""a an the of to in on for and or with by from is are was were be been being this that these those it its as at we our
their they them which while however still yet can cannot could may might not no nor such than then thus than more most less many
much often only also both either into over under between across within without about due via per using used use based new existing
current recent models model methods method approach approaches paper work results show shows task tasks data large language learning
remain remains challenge challenges challenging problem problems limited limitation limitations performance propose proposed address
further future research study studies despite have has had do does but when where what how why who whose will would should""".split())


def claim_text(c: Claim, title: str) -> str:
    return f"{title}. {c.text}"


def embed_claims(db: Session) -> int:
    rows = (db.query(Claim, Source.title).join(Source, Claim.source_id == Source.id)
            .filter(Claim.embedding.is_(None)).all())
    for i in range(0, len(rows), 64):
        chunk = rows[i:i + 64]
        vecs = embeddings.embed([claim_text(c, t) for c, t in chunk])
        for (c, _), v in zip(chunk, vecs):
            c.embedding = embeddings.to_blob(v)
        db.commit()
    return len(rows)


def anchors(p: OpenProblem) -> list[str]:
    return [f"{p.name}. {p.definition}"] + [f"{a}" for a in (p.aliases or [])] + [f"{p.name}: {', '.join(p.aliases or [])}"]


def problem_matrix(db: Session) -> tuple[list[str], np.ndarray, np.ndarray]:
    """Anchor embeddings for every problem. Returns (problem ids, anchor matrix, anchor -> problem index)."""
    problems = db.query(OpenProblem).order_by(OpenProblem.id).all()
    texts, owner = [], []
    for i, p in enumerate(problems):
        a = anchors(p)
        texts += a
        owner += [i] * len(a)
    mat = embeddings.embed(texts) if texts else np.zeros((0, embeddings.dim()), np.float32)
    for i, p in enumerate(problems):  # keep the definition vector for retrieval elsewhere
        first = owner.index(i)
        p.embedding = embeddings.to_blob(mat[first])
    db.commit()
    return [p.id for p in problems], mat, np.array(owner)


def best_problem(vecs: np.ndarray, mat: np.ndarray, owner: np.ndarray, n_problems: int) -> tuple[np.ndarray, np.ndarray]:
    """For each claim vector: (index of best problem, similarity). Score = 0.5*best anchor + 0.5*definition."""
    sims = vecs @ mat.T  # (claims, anchors)
    per_problem = np.full((len(vecs), n_problems), -1.0, dtype=np.float32)
    defs = np.zeros((len(vecs), n_problems), dtype=np.float32)
    for j in range(n_problems):
        cols = np.where(owner == j)[0]
        per_problem[:, j] = sims[:, cols].max(axis=1)
        defs[:, j] = sims[:, cols[0]]
    score = 0.5 * per_problem + 0.5 * defs
    idx = score.argmax(axis=1)
    return idx, score[np.arange(len(vecs)), idx]


def scores(vecs: np.ndarray, mat: np.ndarray, owner: np.ndarray, n_problems: int) -> np.ndarray:
    """(claims, problems) similarity: half best-matching anchor, half the definition itself."""
    sims = vecs @ mat.T
    out = np.zeros((len(vecs), n_problems), dtype=np.float32)
    for j in range(n_problems):
        cols = np.where(owner == j)[0]
        out[:, j] = 0.5 * sims[:, cols].max(axis=1) + 0.5 * sims[:, cols[0]]
    return out


def keyword_gate(db: Session, ids: list[str]) -> list[re.Pattern | None]:
    kws = {p.id: p.keywords or [] for p in db.query(OpenProblem).all()}
    return [re.compile("|".join(f"(?:{k})" for k in kws[i]), re.I) if kws.get(i) else None for i in ids]


def attach(db: Session) -> dict:
    """Hybrid match: a problem is a candidate only if the claim (or its paper's title) hits one of
    the problem's keywords; among candidates the most similar wins, if it clears the threshold."""
    ids, mat, owner = problem_matrix(db)
    rows = (db.query(Claim, Source.title).join(Source, Claim.source_id == Source.id)
            .filter(Claim.problem_id.is_(None), Claim.embedding.is_not(None), Claim.proposal_id.is_(None)).all())
    if not rows or not ids:
        return {"considered": len(rows), "attached": 0}
    gates = keyword_gate(db, ids)
    sc = scores(embeddings.stack([c.embedding for c, _ in rows]), mat, owner, len(ids))
    attached = Counter()
    for (c, title), row in zip(rows, sc):
        in_claim = [bool(g and g.search(c.text)) for g in gates]
        in_title = [bool(g and g.search(title)) for g in gates]
        best, best_s = None, 0.0
        for j in range(len(ids)):
            if not (in_claim[j] or in_title[j]):
                continue
            # a keyword in the sentence itself is stronger evidence than one only in the title
            need = config.ATTACH_THRESHOLD + (0.0 if in_claim[j] else 0.04) + (0.02 if c.type == "result" else 0.0)
            if row[j] >= need and row[j] > best_s:
                best, best_s = j, float(row[j])
        c.similarity = best_s if best is not None else float(row.max())
        if best is not None:
            c.problem_id = ids[best]
            attached[ids[best]] += 1
    db.commit()
    return {"considered": len(rows), "attached": sum(attached.values()), "by_problem": dict(attached)}


def _keyphrase(texts: list[str], k: int = 4) -> str:
    words = Counter()
    for t in texts:
        toks = [w for w in re.findall(r"[a-z][a-z\-]{2,}", t.lower()) if w not in _STOP]
        words.update(set(toks))
        words.update({f"{a} {b}" for a, b in zip(toks, toks[1:])})
    top = [w for w, n in words.most_common(60) if n >= max(2, len(texts) // 3) and " " in w]
    top.sort(key=lambda w: -words[w])
    picked: list[str] = []
    for w in top:
        if not any(w in p or p in w for p in picked):
            picked.append(w)
        if len(picked) == k:
            break
    return ", ".join(picked) if picked else ""


def propose_new(db: Session) -> dict:
    """Cluster unattached gap claims; clusters with enough independent sources go to review."""
    claims = (db.query(Claim).filter(Claim.problem_id.is_(None), Claim.proposal_id.is_(None),
                                     Claim.embedding.is_not(None), Claim.type.in_(GAP_TYPES)).order_by(Claim.id).all())
    if len(claims) < config.MIN_CLUSTER_SOURCES:
        return {"unattached_gaps": len(claims), "proposed": 0}
    vecs = embeddings.stack([c.embedding for c in claims])
    clusters: list[list[int]] = []
    cents: list[np.ndarray] = []
    for i, v in enumerate(vecs):  # greedy single pass: join the closest cluster above the threshold
        if cents:
            sims = np.stack(cents) @ v
            j = int(sims.argmax())
            if sims[j] >= config.CLUSTER_THRESHOLD:
                clusters[j].append(i)
                c = vecs[clusters[j]].mean(axis=0)
                cents[j] = c / np.linalg.norm(c)
                continue
        clusters.append([i])
        cents.append(v)
    proposed = 0
    for members, cent in zip(clusters, cents):
        group = [claims[i] for i in members]
        if len({c.source_id for c in group}) < config.MIN_CLUSTER_SOURCES:
            continue
        central = group[int((vecs[members] @ cent).argmax())]
        name = _keyphrase([c.text for c in group])
        drafted = "keyphrases"
        if not name:  # no shared phrase: fall back to the opening of the most central statement
            name, drafted = " ".join(central.text.split()[:9]) + "…", "central statement"
        if llm.available():
            listed = "\n".join(f"- {c.text}" for c in group[:12])
            out = llm.chat("You name clusters of research gaps for a map of open problems in AI. Reply with a short noun-phrase "
                           "name (at most 7 words) and nothing else. Use only what the statements say.",
                           [{"role": "user", "content": f"Statements from different papers:\n{listed}"}],
                           model=config.EXTRACT_MODEL, max_tokens=200, effort="low")
            if out and len(out) < 90:
                name, drafted = out.strip().strip('"').rstrip("."), "llm"
        item = ReviewItem(kind="new_problem", payload={
            "suggested_name": name, "name_drafted_by": drafted, "central_claim_id": central.id,
            "claim_ids": [c.id for c in group], "n_sources": len({c.source_id for c in group})})
        db.add(item)
        db.flush()
        for c in group:
            c.proposal_id = item.id
        proposed += 1
    db.commit()
    return {"unattached_gaps": len(claims), "clusters": len(clusters), "proposed": proposed}
