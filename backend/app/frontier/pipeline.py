"""The Frontier Engine pipeline: ingest -> extract -> cluster -> track -> score -> queue for review.

Runs on a schedule (weekly by default, per the MVP scope) from a background thread inside the API
process, and on demand from the review page. A dedicated orchestrator (Prefect or Airflow in the
design doc) is the upgrade path once there is more than one worker.
"""
import logging
import threading
import time
import traceback
from datetime import timedelta

from .. import config, llm
from ..db import SessionLocal
from ..models import ChangelogEntry, PipelineRun, now
from . import cluster, extract, ingest, status

log = logging.getLogger("fp.pipeline")
_lock = threading.Lock()


def run(trigger: str = "manual", per_category: int = 150) -> int | None:
    """Run the whole pipeline once. Returns the run id, or None if a run is already in progress."""
    if not _lock.acquire(blocking=False):
        return None
    db = SessionLocal()
    run_row = PipelineRun(trigger=trigger, stage="ingest")
    db.add(run_row)
    db.commit()
    stats: dict = {}
    llm.start_budget(config.LLM_MAX_CALLS_PER_RUN)  # the only place the model is used by default, and it is capped

    def stage(name: str):
        run_row.stage = name
        run_row.stats = dict(stats)
        db.commit()

    try:
        stats["curated"] = ingest.ingest_curated(db)
        stats["recent"] = ingest.ingest_recent(db, per_category=per_category)
        stage("extract")
        stats["extract"] = extract.run(db)
        stage("embed")
        stats["embedded"] = cluster.embed_claims(db)
        stage("cluster")
        stats["attach"] = cluster.attach(db)
        stats["proposals"] = cluster.propose_new(db)
        stage("score")
        stats["status"] = status.refresh(db)
        attached = stats["attach"].get("attached", 0)
        if attached:
            n_problems = len(stats["attach"].get("by_problem", {}))
            db.add(ChangelogEntry(problem_id=None, kind="evidence", label="believed",
                                  summary=f"Pipeline run: {attached} new passages attached as evidence across "
                                          f"{n_problems} problems, awaiting expert review."))
        stats["llm_calls"] = config.LLM_MAX_CALLS_PER_RUN - (llm.budget_left() or 0)
        run_row.status, run_row.stage = "succeeded", "done"
    except Exception as e:
        log.exception("pipeline run failed")
        run_row.status = "failed"
        run_row.error = f"{type(e).__name__}: {e}\n{traceback.format_exc()[-1500:]}"
        db.rollback()
    finally:
        llm.start_budget(0)
        run_row.stats = stats
        run_row.finished_at = now()
        db.add(run_row)
        db.commit()
        rid = run_row.id
        db.close()
        _lock.release()
    return rid


def running() -> bool:
    return _lock.locked()


def start_async(trigger: str = "manual", per_category: int = 150) -> bool:
    if running():
        return False
    threading.Thread(target=run, kwargs={"trigger": trigger, "per_category": per_category}, daemon=True).start()
    return True


def _due() -> bool:
    db = SessionLocal()
    try:
        last = (db.query(PipelineRun).filter(PipelineRun.status == "succeeded")
                .order_by(PipelineRun.started_at.desc()).first())
        if last is None:
            return True  # first start: the map has no evidence yet
        return now() - last.started_at > timedelta(hours=config.INGEST_INTERVAL_HOURS)
    finally:
        db.close()


def scheduler_loop() -> None:
    time.sleep(3)
    while True:
        try:
            if _due() and not running():
                run(trigger="schedule")
        except Exception:
            log.exception("scheduler error")
        time.sleep(1800)


def start_scheduler() -> None:
    if config.SCHEDULER_ENABLED:
        threading.Thread(target=scheduler_loop, daemon=True, name="fp-scheduler").start()
