#!/usr/bin/env bash
# Start Frontier Path locally: FastAPI backend on :8000, Next.js frontend on :3000.
#   ./run.sh        production build of the frontend (no file watchers; the default)
#   ./run.sh dev    frontend in dev mode with hot reload
set -euo pipefail
cd "$(dirname "$0")"

API_PORT="${FP_API_PORT:-8000}"
WEB_PORT="${PORT:-3000}"
export FP_API_URL="${FP_API_URL:-http://127.0.0.1:${API_PORT}}"

command -v uv >/dev/null  || { echo "uv is required: https://docs.astral.sh/uv/"; exit 1; }
command -v npm >/dev/null || { echo "Node.js 20+ with npm is required."; exit 1; }

echo "==> Installing backend dependencies"
(cd backend && uv sync --quiet)
if [ ! -d frontend/node_modules ]; then
  echo "==> Installing frontend dependencies"
  (cd frontend && npm install --no-fund --no-audit)
fi

pids=()
cleanup() { for p in "${pids[@]:-}"; do kill "$p" 2>/dev/null || true; done; }
trap cleanup EXIT INT TERM

echo "==> Starting the backend on http://127.0.0.1:${API_PORT}"
(cd backend && exec uv run uvicorn app.main:app --host 127.0.0.1 --port "${API_PORT}") &
pids+=($!)
for _ in $(seq 1 60); do
  if (exec 3<>"/dev/tcp/127.0.0.1/${API_PORT}") 2>/dev/null; then break; fi
  sleep 0.5
done

if [ "${1:-}" = "dev" ]; then
  echo "==> Starting the frontend (dev) on http://localhost:${WEB_PORT}"
  (cd frontend && exec npx next dev -p "${WEB_PORT}") &
else
  echo "==> Building the frontend"
  (cd frontend && npm run build --silent)
  echo "==> Starting the frontend on http://localhost:${WEB_PORT}"
  (cd frontend && exec npx next start -p "${WEB_PORT}") &
fi
pids+=($!)

echo
echo "Frontier Path is at http://localhost:${WEB_PORT}"
echo "On first start the Frontier Engine fetches papers from arXiv in the background (a few minutes)."
echo "Press Ctrl+C to stop both servers."
wait
