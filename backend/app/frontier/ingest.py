"""Stage 1, ingest: pull paper metadata from arXiv (open API, no key).

Only metadata and the abstract are stored, never full text (see the doc's copyright note).
OpenReview, OpenAlex, Semantic Scholar, leaderboards and report PDFs are planned sources that
this MVP does not yet pull from; `SOURCES_NOT_YET_COVERED` is surfaced in the coverage report.
"""
import logging
import re
import time
import xml.etree.ElementTree as ET
from datetime import datetime

import httpx
from sqlalchemy.orm import Session

from .. import config
from ..models import Source
from ..seed.problems import CURATED_ARXIV

log = logging.getLogger("fp.ingest")
ATOM = "{http://www.w3.org/2005/Atom}"
ARXIV_NS = "{http://arxiv.org/schemas/atom}"
SOURCES_NOT_YET_COVERED = ["OpenReview", "OpenAlex / Semantic Scholar citation data", "conference proceedings",
                           "benchmark leaderboards", "report PDFs", "non-English venues"]
_last_call = 0.0


def _get(params: dict) -> str:
    """arXiv asks for at most one request every three seconds."""
    global _last_call
    wait = 3.2 - (time.time() - _last_call)
    if wait > 0:
        time.sleep(wait)
    for attempt in range(4):
        try:
            r = httpx.get(config.ARXIV_API, params=params, timeout=60, follow_redirects=True,
                          headers={"User-Agent": "frontier-path-local/0.1"})
            _last_call = time.time()
            if r.status_code == 200 and "<entry>" in r.text or r.status_code == 200 and attempt == 3:
                return r.text
            if r.status_code == 200:
                # arXiv occasionally returns an empty feed under load; retry a couple of times
                time.sleep(4 * (attempt + 1))
                continue
            log.warning("arXiv returned %s; retrying", r.status_code)
        except httpx.HTTPError as e:
            log.warning("arXiv request failed (%s); retrying", e)
        time.sleep(5 * (attempt + 1))
    raise RuntimeError("arXiv API did not respond after 4 attempts")


def parse_feed(xml: str) -> list[dict]:
    out = []
    root = ET.fromstring(xml)
    for e in root.findall(f"{ATOM}entry"):
        raw_id = (e.findtext(f"{ATOM}id") or "").rsplit("/abs/", 1)[-1]
        arxiv_id = re.sub(r"v\d+$", "", raw_id)
        if not arxiv_id:
            continue
        published = e.findtext(f"{ATOM}published") or ""
        journal = e.findtext(f"{ARXIV_NS}journal_ref") or ""
        out.append(dict(
            external_id=f"arxiv:{arxiv_id}",
            title=re.sub(r"\s+", " ", e.findtext(f"{ATOM}title") or "").strip(),
            abstract=re.sub(r"\s+", " ", e.findtext(f"{ATOM}summary") or "").strip(),
            authors=[a.findtext(f"{ATOM}name") or "" for a in e.findall(f"{ATOM}author")],
            date=datetime.strptime(published[:10], "%Y-%m-%d") if published else None,
            categories=[c.get("term") for c in e.findall(f"{ATOM}category") if c.get("term")],
            url=f"https://arxiv.org/abs/{arxiv_id}",
            venue=journal or "arXiv",
            peer_reviewed=bool(journal),
        ))
    return out


def _store(db: Session, items: list[dict], *, type_: str, curated: bool) -> int:
    new = 0
    for it in items:
        if not it["abstract"] or db.query(Source.id).filter(Source.external_id == it["external_id"]).first():
            continue
        db.add(Source(type=type_, curated=curated, **it))
        new += 1
    db.commit()
    return new


def ingest_recent(db: Session, per_category: int = 150) -> dict:
    """Newest submissions in each tracked category."""
    stats = {}
    for cat in config.ARXIV_CATEGORIES:
        fetched, start, new = 0, 0, 0
        while fetched < per_category:
            n = min(100, per_category - fetched)
            items = parse_feed(_get({"search_query": f"cat:{cat}", "sortBy": "submittedDate",
                                     "sortOrder": "descending", "start": start, "max_results": n}))
            if not items:
                break
            new += _store(db, items, type_="paper", curated=False)
            fetched += len(items)
            start += n
        stats[cat] = {"fetched": fetched, "new": new}
    return stats


def ingest_curated(db: Session) -> dict:
    """Curated surveys, research agendas and reports, fetched by arXiv id and checked by title."""
    want = {i: expect for i, expect in CURATED_ARXIV
            if not db.query(Source.id).filter(Source.external_id == f"arxiv:{i}").first()}
    if not want:
        return {"new": 0, "skipped_mismatch": []}
    items = parse_feed(_get({"id_list": ",".join(want), "max_results": len(want)}))
    ok, mismatched = [], []
    for it in items:
        expect = want.get(it["external_id"].split(":", 1)[1], "")
        (ok if expect in it["title"].lower() else mismatched).append(it)
    for it in mismatched:
        log.warning("curated id %s returned an unexpected title %r; skipped", it["external_id"], it["title"])
    return {"new": _store(db, ok, type_="survey", curated=True),
            "skipped_mismatch": [f"{m['external_id']}: {m['title']}" for m in mismatched]}
