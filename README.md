# Frontier Path

**Learn how AI really works by playing with it.** A free website in English, Hindi and Kannada: eleven short chapters
where you pick a chatbot's next word, sort a scam call from a real one, build a better request, watch an assistant
choose a skill, and end at real problems researchers haven't solved yet. No maths, no setup, no account.

**Try it: [iamai-neon.vercel.app](https://iamai-neon.vercel.app)**

![The home page: a tiny AI that has read only nursery rhymes guesses the next word](frontend/public/share/en.png)

**Who it is for:** people who lead teams and need to judge AI claims, people who aren't technical and want to use AI
assistants well, people starting out in tech, and engineers who want to move from using AI to working on it.

**Help wanted, no code needed:** native Hindi and Kannada speakers to make the translations sound natural, new
languages, wrong or confusing sentences reported, and topic ideas. With code: chapters, starter kits and the
open-problem map. **[See what needs doing](ROADMAP.md)**, sorted by who it suits and how long it takes, then
[CONTRIBUTING.md](CONTRIBUTING.md) for how.

## How it is built

One platform with three engines over one knowledge graph, from the *AI Frontier Learning System* design (Draft v0.1):

- **Learning Engine** — a prerequisite graph of concepts, ten foundation modules (explanation, a pointer to
  the matching course chapter and starter kit, mastery check), six nuance labs, a Bayesian learner model, a path planner with spaced
  review, and a retrieval-grounded tutor.
- **Frontier Engine** — ingests arXiv, extracts gap and result statements with a pointer to the exact source
  passage, attaches them to canonical open problems, scores and tracks them, and queues every proposed change for a
  human reviewer.
- **Bridge** — a readiness check per problem, a ranked list, scoped starter projects from six templates, and a project
  workspace with a research-mentor chat. Projects download as Markdown or a Jupyter notebook to share anywhere.

**No accounts, no stored learner data.** Progress, answers, chats and projects live in the learner's browser
(localStorage). Requests that need progress send it, and the server returns it updated; the server keeps only the shared
open-problem map. Learners can save a copy of their progress and load it on another device ("Your data" under
"Go deeper"). Builds before this one stored learner tables on the server; they are dropped on startup.

**Three languages.** The home page and the eleven course chapters are in English, Hindi (`/hi`) and Kannada (`/kn`), with
a switch in the header, a Listen button that reads each step aloud in that language, and WhatsApp and LinkedIn share
buttons that keep the reader's language. The text lives in `frontend/messages/<language>/`; the Hindi and Kannada are
first drafts and corrections from native speakers are welcome (see [CONTRIBUTING.md](CONTRIBUTING.md)). The site can
also be kept on a phone's home screen.

## Run it

Requirements: [uv](https://docs.astral.sh/uv/) (it installs Python 3.12 itself), Node.js 20+, and internet access
on first start. The site never runs learner code: hands-on work happens in the starter kits, on the learner's own computer.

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
| `FP_SITE_URL` | the Vercel production address, else `http://localhost:3000` | the site's public address, used in link previews and the sitemap; set it when you add your own domain. Read when the frontend is built |

To start again from nothing, stop the app and delete `backend/data/frontier.db*`.

## Deploy

### On Vercel (one project)

[vercel.json](vercel.json) deploys the repo as one Vercel project with two services on one domain:

| Service | Folder | Public path |
|---|---|---|
| `web` | `frontend/` (Next.js) | `/` |
| `api` | `backend/` (FastAPI, `app.main:app`) | `/api/*`, passed through unchanged |

In Vercel, import the repository with **Root Directory `./`** (the repo root, where `vercel.json` is). You don't need to set any
environment variables. Keep **Include files outside the root directory** switched on: the site's build packages the starter kits from `kits/`.

How the backend works there:
- **Data:** Vercel functions keep nothing between requests, so the backend starts each time from a database snapshot committed at
  [backend/snapshot/frontier.db](backend/snapshot/frontier.db). Anything written while it runs, such as reviewer actions, is temporary.
- **Weekly update:** this runs in GitHub Actions, not on Vercel ([.github/workflows/update-map.yml](.github/workflows/update-map.yml)).
  Every Monday it starts from the snapshot, fetches new papers, runs the capped extraction and commits the new snapshot. That commit
  makes Vercel redeploy with the updated map. You can also start it by hand from the repository's **Actions** tab.

**Where the Gemini key goes:** GitHub → the repository → **Settings → Secrets and variables → Actions → New repository secret**,
named **`GEMINI_API_KEY`**. Only the weekly update uses it, capped at 200 model calls. Don't add it to Vercel: the website and API never
call the model for visitors. Without the secret, the update still runs using the offline extractor.

### Elsewhere (Docker)

[backend/Dockerfile](backend/Dockerfile) runs the backend as a long-lived server. Build it from the repo root and mount a disk at `/data`.
In this mode the backend runs the weekly update itself, so set `GEMINI_API_KEY` in that host's environment.
[render.yaml](render.yaml) sets this up on Render. Put the site on Vercel with `FP_API_URL` set to the backend's URL; when `FP_API_URL`
is set, the site proxies `/api/*` to it.

Keeping the key private and cheap, in both setups:
- The key is never sent to browsers, and the API never says which model provider it uses.
- Visitors never cause model calls (`FP_LLM_LEARNER=0`). Only the weekly update does, capped at `FP_LLM_MAX_CALLS_PER_RUN` (200).
- A fresh install starts from the snapshot, so it doesn't need to spend model calls just to fill the map.

## Tests

```bash
cd backend && uv run pytest
```

19 tests, offline, a few seconds: the learner model, the rubric grader, extraction (every claim is a verbatim span of
its source), the practice model's six failure modes, the learner journey through the stateless HTTP API (including that
forged practice-model replies are rebuilt, not trusted), the paper page, that no learner tables exist on the server, and
that learner requests never reach the model even with a key set.

There are no automated frontend tests.

## Where things are

```
backend/app/
  seed/        course content, concept graph, nuance labs, the 30 seeded open problems
  learning/    learner model (bkt), planner, tutor, rubric grading, nuance labs, Probe-1
  frontier/    ingest -> extract -> cluster/attach -> status and scores -> review; pipeline + scheduler
  bridge/      readiness and ranking, project templates, research mentor
  routers/     HTTP API (learning, frontier, bridge, review)
frontend/      Next.js app; see frontend/README.md
  messages/    every word of the home page and the course, one folder per language
```

## How this differs from the design doc

Substitutions made so it runs on one machine with no setup:

| Design | This build |
| --- | --- |
| Postgres + pgvector | SQLite, with vectors searched in memory (numpy) |
| Containerised notebooks / JupyterHub | None needed: code runs on the learner's own computer (starter kits, or the .ipynb a project exports, which also opens in Google Colab) |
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

## Contributing

Contributions are welcome, with or without code: report something confusing, ask for a topic, fix the wording, improve
the Hindi or Kannada, add a language, write a starter kit or a chapter. [CONTRIBUTING.md](CONTRIBUTING.md) says who the site is for, where things live, and the
rules the project keeps.

## Licence

[MIT](LICENSE) © 2026 Subramanya Navada. Use it, change it and share it, including commercially; keep the copyright
notice.

The licence covers this project's code and its own text. Paper titles, abstracts and quoted passages in the
open-problem map belong to their authors and are shown with a link to the source on arXiv.
