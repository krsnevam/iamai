"""Frontier Path API. Three engines over one knowledge graph: Learning, Frontier and Bridge."""
import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import inspect, text

from . import config, models  # noqa: F401  (models registers tables)
from .db import Base, SessionLocal, engine
from .frontier import pipeline
from .routers import bridge, frontier, learning, review
from .seed.loader import seed, top_up

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s: %(message)s")


def drop_learner_data() -> None:
    """Earlier builds stored learner profiles and progress on the server. This one keeps none, so remove them."""
    with engine.begin() as conn:
        if engine.dialect.name == "sqlite":
            conn.execute(text("PRAGMA foreign_keys=OFF"))
        for t in models.LEGACY_LEARNER_TABLES:
            conn.execute(text(f"DROP TABLE IF EXISTS {t}"))
        if inspect(conn).has_table("review_item"):
            conn.execute(text("DELETE FROM review_item WHERE kind = 'project'"))


@asynccontextmanager
async def lifespan(app: FastAPI):
    drop_learner_data()
    Base.metadata.create_all(engine)
    db = SessionLocal()
    try:
        if seed(db):
            logging.getLogger("fp").info("seeded the concept graph, course content and open-problem list")
        elif n := top_up(db):
            logging.getLogger("fp").info("added %d new questions", n)
    finally:
        db.close()
    from . import llm
    logging.getLogger("fp").info("language model: %s", llm.private_status())  # server log only; never sent to clients
    pipeline.start_scheduler()  # first start: runs the Frontier Engine once so the map has evidence
    yield


app = FastAPI(title="Frontier Path", version="0.1.0", lifespan=lifespan)
app.add_middleware(CORSMiddleware, allow_origins=config.CORS_ORIGINS,
                   allow_methods=["*"], allow_headers=["*"])
for r in (learning.router, frontier.router, bridge.router, review.router):
    app.include_router(r)


@app.get("/api/health")
def health():
    return {"ok": True}
