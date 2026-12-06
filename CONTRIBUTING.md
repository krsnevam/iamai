# Contributing to Frontier Path

Contributions are welcome, and you do not need to write code to make one. Frontier Path is free and open source
under the [MIT licence](LICENSE).

## Who the site is for

Keep these readers in mind with everything you add:

- people who lead teams or businesses and need to judge what AI can be trusted with
- people who are not technical and want to use AI assistants well
- people starting out in tech
- mid-level engineers who want to go from using AI to working on it

The home page is one thing to play with, one next step, and a door to the rest. New material goes behind
"Go deeper" unless a first-time visitor needs it.

Everyone taking part agrees to the [code of conduct](CODE_OF_CONDUCT.md). To report a security problem, see
[SECURITY.md](SECURITY.md) instead of opening an issue.

## Where to start

**[ROADMAP.md](ROADMAP.md) lists the open work**, sorted by who it suits (people who speak another language, people
who know a job or a community, people who write code, people who read research) and by size. Pick one marked 🟢 for a
first contribution. Say in an issue that you're taking it, then go: nothing has to be finished to be welcome.

## Ways to help

### Without writing code

- **Report something wrong or confusing.** A wrong fact, a sentence you had to read twice, a widget that misbehaves.
  [Open an issue](https://github.com/krsnevam/iamai/issues/new/choose).
- **Ask for a topic.** Say who it is for and what they should be able to do afterwards.
- **Fix the wording.** Lesson and chapter text lives in plain files (see the table below). Small edits are welcome
  as pull requests straight from the GitHub website.
- **Improve a translation.** The home page and the course are in English, Hindi and Kannada. The Hindi and Kannada
  were drafted quickly and need native speakers: if a sentence sounds stiff, wrong or unlike how people really talk,
  say so in an issue, or edit the file under `frontend/messages/hi/` or `frontend/messages/kn/` straight from the
  GitHub website. The rules and the word list are in [`frontend/messages/README.md`](frontend/messages/README.md).
- **Add a language.** See [Add a language](#add-a-language) below. One command sets it up; you only translate text.
- **Check the map.** The open-problem map is built from research papers. If a quote is filed under the wrong problem,
  or a problem is missing, say so in an issue and link the paper.

### With code

| You want to | Look in |
| --- | --- |
| Write a starter kit (kits 2 to 6 are planned, see `kits/planned.json`) | `kits/`, using `kits/01-network-from-scratch/` as the pattern |
| Add or improve a course chapter | `frontend/app/course/<chapter>/ChapterView.tsx` for how it works, `frontend/messages/en/<chapter>.json` for its words, and list it in `frontend/lib/course.ts` |
| Change the words of the home page or a chapter | `frontend/messages/<language>/`. Change the English first, then the same key in the other languages |
| Add a route for a kind of reader | `ROUTES` in `frontend/lib/course.ts` |
| Add lesson questions | `backend/app/seed/practice_questions.py` (append only, so question ids stay stable) |
| Add an open problem | `backend/app/seed/problems.py` |
| Improve how papers are read and sorted | `backend/app/frontier/` |

A starter kit is a folder with `kit.json`, a `README.md` that shows the output to expect, one script, and
`requirements.txt`. Run `python kits/make_notebooks.py` to rebuild its notebook.

## Add a language

1. Open an [Add a language](https://github.com/krsnevam/iamai/issues/new?template=add-a-language.yml) issue, so
   two people don't start the same one.
2. In `frontend/`, run `npm run new-language -- ta "தமிழ்"` with your language's code and name. It copies the English
   text into `messages/ta/` for you to translate in place, and registers the language as *in progress*.
3. Translate the files in any order. `common.json` and `home.json` first give a whole home page. Rules and marks to
   keep are in [`frontend/messages/README.md`](frontend/messages/README.md).
4. `npm run dev` and open `http://localhost:3000/ta` to see it. Anything not yet translated shows in English.
5. `node scripts/check-messages.mjs` shows how far you've got. Open a pull request whenever you like.

An in-progress language works at its own address but isn't in the language switch yet. When it's all translated and a
second speaker has read it, set `"ready": true` in `frontend/messages/languages.json`. That's the only switch.

No need to touch any component: they all read the languages from `messages/languages.json`.

## Run it on your computer

You need [uv](https://docs.astral.sh/uv/) and Node.js 20 or later.

```bash
./run.sh          # backend on :8000, frontend on :3000
```

The [README](README.md) has the details.

## Before you open a pull request

```bash
cd backend  && uvx ruff@0.12.0 check . && uv run pytest
cd frontend && npm run check && npm run build   # translations, types and lint, then a full build
```

Keep a pull request to one change, and say in a sentence or two what a visitor will see differently. The same checks
run automatically on every pull request, so you will see there if anything needs fixing.

## Rules the project keeps

1. **Plain words.** Write for someone with no technical background. If a term is needed, explain it where it first appears.
2. **Nothing about a visitor is stored on the server.** No accounts, no tracking. Progress lives in the visitor's browser.
3. **The site never runs a visitor's code.** Hands-on code runs on their own computer, through the starter kits.
4. **Every claim about research has a source.** Quote the paper word for word and link it.
5. **No AI model is called because a visitor did something.** Model calls happen only in the capped weekly update.
6. **Show, then tell.** A chapter lets the reader try a small working thing before it explains it.
7. **Every language says the same thing.** A translation may change an example so it feels local, but not what the
   example teaches, and never the strength of a safety warning.

## Credit

Contributors are thanked by name on the site's About and credits page. Say in your pull request how you would like
to be credited, or that you would rather not be.

## Questions

Open an issue, or reach Subramanya Navada on [LinkedIn](https://www.linkedin.com/in/subramanya-navada-b27018194).
