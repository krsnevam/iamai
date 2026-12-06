# Frontier Path backend (FastAPI). Build from the repo root, because the starter kits live in kits/:
#   docker build -f backend/Dockerfile -t frontier-path-api .
#   docker run -p 8000:8000 -v fp-data:/data -e GEMINI_API_KEY=... frontier-path-api
FROM python:3.12-slim

COPY --from=ghcr.io/astral-sh/uv:0.8 /uv /usr/local/bin/uv
ENV UV_COMPILE_BYTECODE=1 UV_LINK_MODE=copy PYTHONUNBUFFERED=1

WORKDIR /srv/backend
COPY backend/pyproject.toml backend/uv.lock ./
RUN uv sync --frozen --no-dev --no-install-project

COPY backend/app ./app
COPY kits /srv/kits

# The database, the embedding model cache and fetched papers live here. Mount a persistent disk at /data,
# or every restart starts from scratch and re-runs the paper update (spending model calls again).
ENV FP_DATA_DIR=/data
RUN mkdir -p /data
VOLUME ["/data"]

EXPOSE 8000
# One worker only: the weekly paper update runs as a background thread inside the process.
CMD ["sh", "-c", "exec /srv/backend/.venv/bin/uvicorn app.main:app --host 0.0.0.0 --port ${PORT:-8000} --workers 1 --proxy-headers"]
