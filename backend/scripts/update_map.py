"""Run one Frontier Engine update and refresh the committed database snapshot.

Used by the weekly GitHub Action (.github/workflows/update-map.yml), which holds GEMINI_API_KEY as a secret.
It starts from backend/snapshot/frontier.db, runs the pipeline once (model calls capped at
FP_LLM_MAX_CALLS_PER_RUN), and writes the result back to the snapshot. Run locally with:
    cd backend && uv run python scripts/update_map.py
"""
import os
import sqlite3
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
os.environ.setdefault("FP_SCHEDULER", "0")

from app import config, llm  # noqa: E402
from app.db import Base, SessionLocal, engine  # noqa: E402
from app.frontier import pipeline  # noqa: E402
from app.main import drop_learner_data  # noqa: E402
from app.seed.loader import seed, top_up  # noqa: E402


def main() -> int:
    drop_learner_data()
    Base.metadata.create_all(engine)
    db = SessionLocal()
    try:
        seed(db) or top_up(db)
    finally:
        db.close()
    print("model:", "on" if llm.provider() else "off (offline extraction)", "| cap", config.LLM_MAX_CALLS_PER_RUN, flush=True)
    run_id = pipeline.run(trigger="schedule")
    print("pipeline run", run_id, flush=True)
    engine.dispose()

    src = config.DATA_DIR / "frontier.db"
    tmp = config.SNAPSHOT.with_suffix(".tmp")
    tmp.unlink(missing_ok=True)
    config.SNAPSHOT.parent.mkdir(parents=True, exist_ok=True)
    with sqlite3.connect(src) as con:
        con.execute("VACUUM INTO ?", (str(tmp),))  # a compact, self-contained copy with the WAL folded in
    tmp.replace(config.SNAPSHOT)
    print(f"snapshot written: {config.SNAPSHOT} ({config.SNAPSHOT.stat().st_size // 1024} KB)")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
