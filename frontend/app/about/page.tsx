import type { Metadata } from "next";
import Link from "next/link";
import { DeveloperCard } from "@/components/DeveloperCard";

export const metadata: Metadata = { title: "About and credits" };

const CREDITS: { name: string; href: string; what: string }[] = [
  { name: "arXiv", href: "https://arxiv.org", what: "Every paper on the map of open problems comes from arXiv, and the in-app reader fetches each PDF straight from it. Thank you to arXiv for use of its open access interoperability." },
  { name: "The authors of the papers", href: "/frontier", what: "The map quotes researchers word for word and links every quote to its paper. The findings are theirs; any mistake in sorting them is ours." },
  { name: "Rob Ennals, “Learn AI”", href: "https://learnai.robennals.org", what: "The idea of teaching how AI works through small things you can play with, in plain language, owes a lot to this course." },
  { name: "pdf.js, by Mozilla", href: "https://mozilla.github.io/pdf.js/", what: "Draws the papers inside the page so you never have to leave to read one." },
  { name: "NumPy", href: "https://numpy.org", what: "The starter kits are written in plain NumPy so every line can be read and changed." },
  { name: "Next.js and React", href: "https://nextjs.org", what: "The website." },
  { name: "FastAPI, SQLAlchemy and SQLite", href: "https://fastapi.tiangolo.com", what: "The small server behind the lessons and the map." },
  { name: "FastEmbed and the BGE small embedding model (BAAI)", href: "https://github.com/qdrant/fastembed", what: "Used to match passages from papers to the open problem they are about." },
  { name: "Geist, by Vercel", href: "https://vercel.com/font", what: "The typeface." },
  { name: "Noto Sans Devanagari and Noto Sans Kannada, by Google", href: "https://fonts.google.com/noto", what: "The typefaces for the Hindi and Kannada pages." },
  { name: "Traditional nursery rhymes", href: "/course/next-word", what: "The word-guesser on the home page learned everything it knows from 13 of them. They are in the public domain." },
];

const REPO = "https://github.com/krsnevam/iamai";

const HELP: { title: string; text: string }[] = [
  { title: "Tell us what confused you", text: "A sentence you had to read twice, a wrong fact, a widget that misbehaved. Reports like these improve the site fastest." },
  { title: "Ask for a topic", text: "Say who it is for and what they should be able to do afterwards." },
  { title: "Improve the Hindi or Kannada", text: "The home page and the course are in both, as first drafts. If a sentence is not how people really say it, send a better one. New languages are welcome too." },
  { title: "Fix the wording", text: "Chapter and lesson text lives in plain files that can be edited from the GitHub website." },
  { title: "Write a starter kit or a chapter", text: "Starter kits 2 to 6 are planned and open for anyone to take on." },
  { title: "Check the map", text: "If a quote is filed under the wrong open problem, or a problem is missing, point us to the paper." },
];

export default function Page() {
  return (
    <div className="stack loose narrow">
      <header className="pagehead">
        <h1>About and credits</h1>
        <p className="lede">
          Frontier Path is for anyone who wants to understand AI without the jargon: people who lead teams, people who just use it,
          and people starting to build with it. It is free, has no accounts and keeps nothing about you on a server.
        </p>
      </header>

      <DeveloperCard />

      <section className="stack" aria-labelledby="credits-h">
        <h2 id="credits-h">Built on the work of others</h2>
        <ul className="credits">
          {CREDITS.map((c) => (
            <li key={c.name}>
              {c.href.startsWith("/") ? <Link href={c.href}><strong>{c.name}</strong></Link> : <a href={c.href} target="_blank" rel="noreferrer"><strong>{c.name}</strong></a>}
              <p className="small muted">{c.what}</p>
            </li>
          ))}
        </ul>
      </section>

      <section className="stack" aria-labelledby="help-h">
        <h2 id="help-h">Help build it</h2>
        <p>Frontier Path is open to contributions, and most of them need no code.</p>
        <ul className="credits">
          {HELP.map((h) => (
            <li key={h.title}>
              <strong>{h.title}</strong>
              <p className="small muted">{h.text}</p>
            </li>
          ))}
        </ul>
        <div className="row">
          <a className="btn" href={`${REPO}/issues/new/choose`} target="_blank" rel="noreferrer">Suggest a topic or report a problem ↗</a>
          <a className="btn secondary" href={`${REPO}/blob/main/CONTRIBUTING.md`} target="_blank" rel="noreferrer">Read the contributor guide ↗</a>
        </div>
        <p className="small muted">Contributors are thanked by name on this page.</p>
      </section>

      <section className="stack tight" aria-labelledby="code-h">
        <h2 id="code-h">The code and the licence</h2>
        <p>
          Everything is open: the site, the lessons, the starter kits and the weekly job that reads new papers.
          It is released under the MIT licence, so you may use it, change it and share it, including at work, as long as you keep the copyright notice.{" "}
          <a href={REPO} target="_blank" rel="noreferrer">See it on GitHub ↗</a>
        </p>
        <p className="small muted">The papers quoted on the map belong to their authors; each quote links to its source.</p>
      </section>
    </div>
  );
}
