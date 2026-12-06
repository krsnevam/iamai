# Frontier Path

A local build of the *AI Frontier Learning System* design (Draft v0.1): one platform with three engines over one
knowledge graph.

- **Learning Engine** — a prerequisite graph of concepts, ten foundation modules (explanation, runnable lab,
  failure-mode challenge, mastery check), six nuance labs, a Bayesian learner model, a path planner with spaced
  review, and a retrieval-grounded tutor.
- **Frontier Engine** — ingests arXiv, extracts gap and result statements with a pointer to the exact source
  passage, attaches them to canonical open problems, scores and tracks them, and queues every proposed change for a
  human reviewer.
- **Bridge** — a readiness check per problem, a ranked list, scoped starter projects from six templates, and a project
  workspace with a research-mentor chat. Projects download as Markdown or a Jupyter notebook to share anywhere.

**No accounts, no stored learner data.** Progress, answers, lab code, chats and projects live in the learner's browser
(localStorage). Requests that need progress send it, and the server returns it updated; the server keeps only the shared
open-problem map. Learners can save a copy of their progress and load it on another device ("Your data" on the home
page). Builds before this one stored learner tables on the server; they are dropped on startup.

## Run it

Requirements: [uv](https://docs.astral.sh/uv/) (it installs Python 3.12 itself), Node.js 20+, and internet access
on first start. On Linux, `bubblewrap` (`bwrap`) is used to sandbox lab code if it is installed.

```bash
./run.sh          # backend on :8000, frontend on :3000
```

Then open <http://localhost:3000>.

On the first start the backend seeds the course and the open-problem list, downloads a small embedding model
(about 130 MB, once), and runs the Frontier Engine in the background: roughly 400 arXiv abstracts, a few minutes.
The frontier map shows problems as "Unknown" until that run has attached evidence. The course works straight away.

`./run.sh dev` runs the frontend with hot reload instead of a production build. It needs free inotify watches; if
you see "OS file watch limit reached", use the default mode.

To run the two halves by hand:

```bash
cd backend  && uv sync && uv run uvicorn app.main:app --port 8000
cd frontend && npm install && npm run build && npm run start
```

### Using an AI model (Gemini or Claude)

Without a key everything runs offline: the tutor quotes and cites course material, written answers are graded by a
keyword rubric, and paper extraction uses cue-phrase rules.

With a key, **only the backend map update uses the model**: extracting statements from new papers and naming
proposed problems. Each update may make at most `FP_LLM_MAX_CALLS_PER_RUN` calls (default 200); outside an update no
call is allowed at all. Learner-facing features (tutor, mentor, grading, project drafting) stay offline, so visitors
can never spend the key. Set `FP_LLM_LEARNER=1` to turn them on deliberately. The API and pages never say which
provider or model is used; the backend logs it once at startup.

**Gemini.** Put the key in `backend/.env` (git-ignored), then restart:

```
GEMINI_API_KEY=your-key
```

Models: `gemini-3.5-flash`, and `gemini-3.5-flash-lite` for extraction and as the fallback when the main model is busy
(override with `FP_GEMINI_MODEL`, `FP_GEMINI_EXTRACT_MODEL`). Tested here for chat and structured extraction.

**Claude.** `ant auth login` (or set `ANTHROPIC_API_KEY`). Preferred when both are configured; `FP_LLM=gemini` picks
Gemini. Implemented but **not run**: no Anthropic credentials were available.

### Settings

All optional, read from the environment by the backend (`backend/app/config.py`).

| Variable | Default | Meaning |
| --- | --- | --- |
| `FP_DATA_DIR` | `backend/data/` | where the database and model cache live (`/data` in Docker) |
| `FP_DATABASE_URL` | SQLite file in `FP_DATA_DIR` | SQLAlchemy URL |
| `FP_CORS_ORIGINS` | none | extra browser origins allowed to call the API directly, comma-separated |
| `FP_LLM` | `auto` | `claude` or `gemini` picks a provider; `offline` turns both off |
| `GEMINI_API_KEY` | none | Gemini key; also read from `backend/.env` |
| `FP_LLM_MAX_CALLS_PER_RUN` | `200` | cap on model calls in one map update |
| `FP_LLM_LEARNER` | `0` | `1` lets the tutor, mentor, grading and project drafting use the model |
| `FP_GEMINI_MODEL`, `FP_GEMINI_EXTRACT_MODEL` | `gemini-3.5-flash`, `gemini-3.5-flash-lite` | Gemini models |
| `FP_SCHEDULER` | `1` | `0` disables the automatic pipeline runs |
| `FP_INGEST_INTERVAL_HOURS` | `168` | how often the pipeline re-runs (weekly) |
| `FP_EMBED` | `auto` | `hash` uses a dependency-free fallback embedder (much weaker matching) |
| `FP_API_URL` | `http://127.0.0.1:8000` | where the frontend proxies `/api/*`; read when the frontend is built |
| `FP_API_PORT`, `PORT` | `8000`, `3000` | ports used by `run.sh` |

To start again from nothing, stop the app and delete `backend/data/frontier.db*`.

## Deploy

The site has two parts that deploy separately:

| Part | Where | Why |
|---|---|---|
| Next.js site (`frontend/`) | **Vercel** | Static pages plus a proxy: the browser calls `/api/*` on the site, and Vercel forwards it to the backend. |
| FastAPI backend (`backend/`) | **Render** (or any Docker host with a disk) | It keeps a SQLite database that grows with every paper update, runs a weekly background update and loads an embedding model. Vercel functions have no lasting disk and no background jobs. |

**1. Backend on Render.** In Render choose **New → Blueprint** and pick this repository; it reads [render.yaml](render.yaml).
When it asks for environment variables, paste your key into **`GEMINI_API_KEY`**. That is the only place the key goes.
The service needs a paid instance for its 1 GB persistent disk at `/data`. Without a disk, every restart starts from an empty
database and runs the paper update again, spending model calls each time. When it is up, copy its URL, for example
`https://frontier-path-api.onrender.com`, and check `/api/health`.

**2. Site on Vercel.** Import the repository, set **Root Directory** to `frontend`, and add one environment variable:
**`FP_API_URL`** = the backend URL from step 1 (no trailing slash). The build stops with a clear message if it is missing.
Do **not** add the Gemini key to Vercel: the site never uses it.

Other Docker hosts (Railway, Fly.io, a VPS) work the same way: build `backend/Dockerfile` from the repo root, mount a volume
at `/data`, and set `GEMINI_API_KEY` there.

Keeping the key private and cheap:
- The key lives only in the backend host's environment. It is never sent to browsers, and the API never says which provider it uses.
- Visitors never cause model calls (`FP_LLM_LEARNER=0`). Only the weekly paper update does, capped at `FP_LLM_MAX_CALLS_PER_RUN` (200).
- The first deploy runs one update straight away to fill the map.

## Tests

```bash
cd backend && uv run pytest
```

39 tests, offline, about 10 seconds: every lab and challenge (reference solution passes, untouched starter does
not), the learner model, the rubric grader, extraction (every claim is a verbatim span of its source), the practice
model's six failure modes, the learner journey through the stateless HTTP API (including that forged practice-model
replies are rebuilt, not trusted), that no learner tables exist on the server, and that learner requests never reach the model even with a key set.

There are no automated frontend tests.

## Where things are

```
backend/app/
  seed/        course content, concept graph, nuance labs, the 30 seeded open problems
  learning/    learner model (bkt), planner, tutor, rubric grading, nuance labs, Probe-1
  frontier/    ingest -> extract -> cluster/attach -> status and scores -> review; pipeline + scheduler
  bridge/      readiness and ranking, project templates, research mentor
  routers/     HTTP API (learning, frontier, bridge, review)
  sandbox.py   runs learner code in a child process (bubblewrap when available)
frontend/      Next.js app; see frontend/README.md
```

## How this differs from the design doc

Substitutions made so it runs on one machine with no setup:

| Design | This build |
| --- | --- |
| Postgres + pgvector | SQLite, with vectors searched in memory (numpy) |
| Containerised notebooks / JupyterHub | Code cells run in a `bubblewrap` sandbox: no network, read-only filesystem, 20 s and 2 GB limits. Without `bwrap` it falls back to a plain child process with resource limits, which is **not** a security boundary |
| Prefect / Airflow | A scheduler thread inside the backend process |
| Nuance labs on a live model | **Probe-1**, a small deterministic practice model with deliberate, documented flaws, so findings can be graded exactly. It is not a language model |
| Frontier LLM for extraction and tutoring | Used when credentials exist (untested, see above); otherwise rule-based fallbacks |

Scope that is smaller than the MVP in the doc:

- **69 concepts**, not ~100 (60 in the ten modules, 9 in the nuance labs).
- **Sources: arXiv only** (cs.LG, cs.CL, cs.AI listings plus 23 curated survey/report papers). OpenReview, citation
  data, leaderboards, lab and institute report PDFs and non-English sources are not ingested. Only abstracts are
  read, never full text.
- **The 30 open problems are seeded, not expert-reviewed.** Their names and definitions were written for this build.
  Each shows "Unknown" until evidence is attached and "Believed" until a person reviews it on the Expert review
  screen. No reviewer has looked at any of them.
- **Offline extraction is noisy.** Cue-phrase rules misclassify some sentences, and matching passages to problems
  uses a keyword gate plus embedding similarity; expect some off-topic passages until reviewed. The gold-set tool
  on the Expert review screen measures this, but no gold set has been labelled, so precision and recall are
  unmeasured.
- **No accounts.** Learners have none; reviewers type their name on the reviewer screen, which has no login. Do not
  expose the reviewer screen to a network you do not trust.
- **No project review or gallery.** Those needed the server to store learners' work. Learners download and share
  projects themselves.
- Not built (out of scope in the doc as well): mobile app, community features, institution dashboards, GPU labs.
