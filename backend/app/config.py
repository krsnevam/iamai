"""Runtime configuration. Everything is overridable through environment variables."""
import os
import shutil
from pathlib import Path

BACKEND_DIR = Path(__file__).resolve().parent.parent


def _load_env_file(path: Path) -> None:
    """Read KEY=value lines from backend/.env (git-ignored). Real environment variables win."""
    if not path.is_file():
        return
    for line in path.read_text().splitlines():
        line = line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, value = line.split("=", 1)
        key, value = key.strip().removeprefix("export ").strip().upper(), value.strip().strip("'\"")
        if key and value:
            os.environ.setdefault(key, value)


_load_env_file(BACKEND_DIR / ".env")
# On Vercel the backend runs as serverless functions: only /tmp is writable and nothing lasts between cold starts.
ON_VERCEL = bool(os.environ.get("VERCEL"))
DATA_DIR = Path(os.environ.get("FP_DATA_DIR", "/tmp/fp-data" if ON_VERCEL else BACKEND_DIR / "data"))
DATA_DIR.mkdir(parents=True, exist_ok=True)

# A copy of the database committed to the repo, refreshed weekly by .github/workflows/update-map.yml.
# A fresh install (or a Vercel cold start) starts from it, so the map is filled without spending any model calls.
SNAPSHOT = BACKEND_DIR / "snapshot" / "frontier.db"
if SNAPSHOT.is_file() and not (DATA_DIR / "frontier.db").exists() and not os.environ.get("FP_DATABASE_URL"):
    shutil.copyfile(SNAPSHOT, DATA_DIR / "frontier.db")

# The design doc proposes Postgres + pgvector. SQLite is the zero-setup local default;
# set FP_DATABASE_URL to a Postgres URL to switch (models use portable column types).
DATABASE_URL = os.environ.get("FP_DATABASE_URL", f"sqlite:///{DATA_DIR / 'frontier.db'}")

# LLM. "auto" uses Claude when Anthropic credentials resolve, else Gemini when GEMINI_API_KEY is set,
# else the offline fallback. FP_LLM=claude or FP_LLM=gemini picks one; FP_LLM=offline turns both off.
LLM_MODE = os.environ.get("FP_LLM", "auto")  # auto | claude | gemini | offline
# Where the model may be used. By default only the backend map update (extraction, naming new problems) uses it,
# with a cap on calls per run. Learner-facing features (tutor, mentor, grading, project drafting) stay on their
# offline paths unless FP_LLM_LEARNER=1, so visitors can never spend the key.
LLM_LEARNER_FEATURES = os.environ.get("FP_LLM_LEARNER", "0") == "1"
LLM_MAX_CALLS_PER_RUN = int(os.environ.get("FP_LLM_MAX_CALLS_PER_RUN", 200))
GEMINI_MODEL = os.environ.get("FP_GEMINI_MODEL", "gemini-3.5-flash")
GEMINI_EXTRACT_MODEL = os.environ.get("FP_GEMINI_EXTRACT_MODEL", "gemini-3.5-flash-lite")
TUTOR_MODEL = os.environ.get("FP_TUTOR_MODEL", "claude-opus-5-5")
# Bulk extraction / grading-at-volume model (the doc asks for a cheaper model here).
EXTRACT_MODEL = os.environ.get("FP_EXTRACT_MODEL", "claude-haiku-5-5")

# Embeddings: a small open model, run locally. Falls back to hashed n-grams if unavailable.
EMBED_MODEL = os.environ.get("FP_EMBED_MODEL", "BAAI/bge-small-en-v1.5")
EMBED_MODE = os.environ.get("FP_EMBED", "auto")  # auto | hash

MASTERY_THRESHOLD = 0.8
PRIOR_MASTERY = 0.1

# Frontier Engine
ARXIV_CATEGORIES = ["cs.LG", "cs.CL", "cs.AI"]
ARXIV_API = "https://export.arxiv.org/api/query"
INGEST_INTERVAL_HOURS = float(os.environ.get("FP_INGEST_INTERVAL_HOURS", 24 * 7))  # MVP: weekly
SCHEDULER_ENABLED = os.environ.get("FP_SCHEDULER", "0" if ON_VERCEL else "1") == "1"  # never on Vercel: updates run in GitHub Actions
# Browser origins allowed to call the API directly. The Next.js site proxies /api/*, so this is rarely needed.
CORS_ORIGINS = [o.strip() for o in os.environ.get("FP_CORS_ORIGINS", "").split(",") if o.strip()] + ["http://localhost:3000", "http://127.0.0.1:3000"]
ATTACH_THRESHOLD = float(os.environ.get("FP_ATTACH_THRESHOLD", 0.72))
CLUSTER_THRESHOLD = float(os.environ.get("FP_CLUSTER_THRESHOLD", 0.80))
MIN_CLUSTER_SOURCES = 3
STALE_AFTER_DAYS = 30

SANDBOX_TIMEOUT_S = 20
