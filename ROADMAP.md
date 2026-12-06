# What's missing: pick something

The site works, but most of what it could hold isn't written yet. This is the list. Each item says who it suits, how
big it is, where to start and what "done" looks like. Anything here is open: say in an issue that you're taking it, so
two people don't do the same thing, then go.

**Sizes:** 🟢 an evening · 🟡 a weekend · 🔴 a few weekends

New here? Start with one marked 🟢. You don't need to ask permission or finish everything: a pull request with half a
translation is welcome, and the site shows English for the rest.

---

## If you speak another language

India has 22 official languages; the site speaks three. Translating doesn't need code: you edit text files, straight
from the GitHub website if you like.

| | Task | Where to start | Done when |
| --- | --- | --- | --- |
| 🟢 | **Read a Hindi or Kannada chapter aloud and fix what sounds stiff.** The translations are first drafts. Chapters 10 and 11 are the newest. | `frontend/messages/hi/` or `kn/`, rules in [`messages/README.md`](frontend/messages/README.md) | A pull request, or an [issue](https://github.com/krsnevam/iamai/issues/new?template=improve-a-translation.yml) with "now / should be" |
| 🟡 | **Start a new language:** Tamil, Telugu, Marathi, Bengali, Malayalam, Gujarati, Punjabi, Odia, Urdu, or any other. Start with `common.json` and `home.json`: that alone gives a home page in your language. | `npm run new-language -- ta "தமிழ்"` (see [Add a language](CONTRIBUTING.md#add-a-language)) | Any amount: progress shows in `node scripts/check-messages.mjs` |
| 🔴 | **Finish a language** so it goes live in the language switch. | Same files | Every file translated, read by a second speaker, `"ready": true` |
| 🟢 | **Be the second reader** for someone else's translation. | Open pull requests labelled `translation` | You've commented or approved |

## If you know a job, a classroom or a community

The chapters are general. People in a job know its real situations far better than we do. You can write in plain
words in an issue; someone else can build the interactive part.

| | Task | Where to start | Done when |
| --- | --- | --- | --- |
| 🟡 | **Propose a chapter for your work:** AI for teachers (marking, lesson plans, exam rules), small shops, farmers (checking crop and weather advice), health workers, students, journalists, lawyers. Give 4–6 real situations and what a good and a bad use of AI looks like in each. | [Propose a chapter](https://github.com/krsnevam/iamai/issues/new?template=propose-a-chapter.yml) | The issue has situations, who it's for, and what readers should be able to do afterwards |
| 🟢 | **Try the site with real people** (a class, a parents' group, a self-help group, your team) and report what confused them, where they stopped, what they asked. | [Report a problem](https://github.com/krsnevam/iamai/issues/new?template=report-a-problem.yml) | An issue with what you saw |
| 🟢 | **Find the sentence you had to read twice** and make it plainer. | Any file in `frontend/messages/en/` | A pull request |
| 🟢 | **Add scam situations from your region** to chapter 9 (UPI fraud, fake job offers, "electricity will be cut tonight" messages). | `frontend/messages/en/everyday-ai.json`, `scams.scenarios`: add one like the others, with `best` saying which choice is safe | A pull request, or an issue with the situation, three choices and why |

## If you write code

| | Task | Where to start | Done when |
| --- | --- | --- | --- |
| 🟡 | **Build a chapter someone has proposed.** Each step is one small interactive thing (a chat, a card game, a slider) and a few sentences. | `frontend/app/course/claude-skills/` is a recent, short example; [CONTRIBUTING.md](CONTRIBUTING.md) has the steps | It's in `lib/course.ts`, works on a phone, and the checks pass |
| 🔴 | **Write a starter kit** (kits 2–6): runnable code learners use on their own computer. | `kits/planned.json`, with `kits/01-network-from-scratch/` as the pattern | A folder with `kit.json`, a README showing the expected output, one script, `requirements.txt` |
| 🟡 | **Make the site work offline** once visited, for patchy mobile data. | `frontend/app/manifest.ts`; a service worker | Chapters already opened load with no connection |
| 🟡 | **Test on a cheap Android phone** and fix what's slow or broken. Many readers use 2–3 GB phones on slow data. | Chrome's device toolbar, or a real phone | An issue or pull request with before and after |
| 🟢 | **Check it with a screen reader** (TalkBack, VoiceOver, NVDA) and fix what's hard to use. | Any chapter | An issue or pull request |
| 🟢 | **Add a font for a new language's script** once someone starts it, so it looks right on every phone. | `frontend/app/layout.tsx` (see how Kannada is loaded) | The language's pages use it |

## If you read AI research

| | Task | Where to start | Done when |
| --- | --- | --- | --- |
| 🟢 | **Check the open-problem map.** It's updated weekly by an AI, and every change waits for a person. Say when a quote is filed under the wrong problem, or a problem is missing. | `/frontier` on the site; `backend/app/seed/problems.py` | An issue linking the paper |
| 🟡 | **Review the waiting changes** to the map. | Run the site on your computer (`./run.sh`) and open `/review` | An issue or pull request with what you'd accept or reject, and why |

---

Done something not on this list? That counts too. Add it here in your pull request so the next person can see it.
