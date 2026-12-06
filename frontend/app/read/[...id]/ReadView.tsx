"use client";

import Link from "next/link";
import { useApi } from "@/lib/api";
import { ErrorNote, Loading } from "@/components/ui";
import { PdfReader } from "@/components/PdfReader";

type Paper = {
  id: string; title: string; authors: string[]; date: string | null; venue: string | null; type: string; curated: boolean; peer_reviewed: boolean;
  abstract: string; url: string; pdf: string;
  passages: { type: string; text: string; problem: { id: string; name: string } | null }[];
};

const KIND: Record<string, string> = {
  result: "A result", limitation: "A limitation", open_question: "An open question", future_work: "Work still to do",
};

export function ReadView({ arxivId }: { arxivId: string }) {
  const { data: p, error, loading, reload } = useApi<Paper>(`/frontier/papers/${arxivId}`);
  if (loading && !p) return <Loading label="Loading the paper" />;
  if (error && !p) {
    return (
      <div className="stack">
        <ErrorNote error={error} retry={error.status === 404 ? undefined : reload} />
        <div className="row">
          <Link className="btn secondary" href="/frontier">Back to open problems</Link>
          <a className="btn quiet" href={`https://arxiv.org/abs/${arxivId}`} target="_blank" rel="noreferrer">Look for it on arXiv</a>
        </div>
      </div>
    );
  }
  if (!p) return null;
  const authors = p.authors.length > 6 ? `${p.authors.slice(0, 6).join(", ")} and ${p.authors.length - 6} others` : p.authors.join(", ");
  const year = p.date?.slice(0, 4);

  return (
    <div className="stack loose">
      <header className="pagehead">
        <p className="crumb"><Link href="/frontier">Open problems</Link> / Paper</p>
        <h1>{p.title}</h1>
        <p className="muted">{authors}{year ? ` · ${year}` : ""}{p.venue ? ` · ${p.venue}` : ""}</p>
        <p className="row" style={{ gap: 8 }}>
          {p.type === "survey" && <span className="badge">Survey of a whole area</span>}
          {p.peer_reviewed ? <span className="badge ok">Peer reviewed</span> : <span className="badge">Preprint: not yet peer reviewed</span>}
        </p>
      </header>

      <div className="split">
        <div className="stack loose">
          <section className="card stack tight" aria-labelledby="abs">
            <h2 id="abs">In short</h2>
            <p className="small muted">The authors&apos; own summary.</p>
            <p>{p.abstract || "No summary is available for this paper."}</p>
          </section>
          <PdfReader url={p.pdf} fallback={p.url} />
        </div>

        <aside className="stack">
          {p.passages.length > 0 && (
            <section className="card stack tight" aria-labelledby="used">
              <h3 id="used">What the map took from it</h3>
              <ul className="stack tight">
                {p.passages.map((x, i) => (
                  <li key={i} className="passage stack tight">
                    <span className="label">{KIND[x.type] ?? x.type}{x.problem ? <> · <Link href={`/frontier/${x.problem.id}`}>{x.problem.name}</Link></> : null}</span>
                    <span className="small">“{x.text}”</span>
                  </li>
                ))}
              </ul>
            </section>
          )}
          <section className="card stack tight" aria-labelledby="tips">
            <h3 id="tips">Reading a research paper</h3>
            <ul className="small stack tight" style={{ paddingLeft: 18, listStyle: "disc" }}>
              <li>Papers are written for specialists. Read the summary, the figures and the conclusion first; skip the maths on a first pass.</li>
              <li>Stuck on a paragraph? Select it, copy it, and ask an AI assistant to explain it simply. <Link href="/course/using-ai-well">Chapter 7</Link> shows how to ask well.</li>
              <li>Check what the AI tells you against the paper itself. It can get details wrong.</li>
            </ul>
          </section>
          <p className="small">
            <a href={p.pdf} target="_blank" rel="noreferrer" download>Download the PDF</a> · <a href={p.url} target="_blank" rel="noreferrer">Open on arXiv</a>
          </p>
        </aside>
      </div>
    </div>
  );
}
