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
  { name: "Traditional nursery rhymes", href: "/course/next-word", what: "The word-guesser on the home page learned everything it knows from 13 of them. They are in the public domain." },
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

      <section className="stack tight" aria-labelledby="code-h">
        <h2 id="code-h">The code</h2>
        <p>
          Everything is open: the site, the lessons, the starter kits and the weekly job that reads new papers.{" "}
          <a href="https://github.com/krsnevam/iamai" target="_blank" rel="noreferrer">See it on GitHub ↗</a>
        </p>
      </section>
    </div>
  );
}
