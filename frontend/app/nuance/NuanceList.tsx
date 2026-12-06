"use client";

import Link from "next/link";
import { Thumb } from "@/components/lessons/Thumbs";
import { useApi } from "@/lib/api";
import { useProgress } from "@/lib/learner";
import { Badge, ErrorNote, Loading, Meter } from "@/components/ui";
import type { PathData } from "../learn/LearnView";

export function NuanceList() {
  const { progress, ready } = useProgress();
  const { data, error, loading, reload } = useApi<PathData>(ready ? "/path" : null, { progress });
  return (
    <div className="stack loose">
      <header className="pagehead">
        <h1>Break the AI</h1>
        <p className="lede">Hearing that AI &ldquo;makes things up&rdquo; is one thing. Catching it in the act is another. In each lab you get a practice AI to fail, then point to the moment it did.</p>
        <p className="small muted" style={{ maxWidth: "70ch" }}>
          The practice AI is a small stand-in built into this app. It isn&apos;t a real chatbot, but it fails the same ways real ones are known to,
          every time, so we can check exactly what you found.
        </p>
      </header>
      {loading && !data ? <Loading label="Loading the labs" /> : null}
      <ErrorNote error={error} retry={reload} />
      <div className="grid2 reveal">
        {data?.nuance.map((n, i) => (
          <article key={n.id} className="card stack hover">
            <div className="row between">
              <span className="row"><Thumb id={n.id} kind="lab" /><h2>{i + 1}. {n.title}</h2></span>
              {n.passed ? <Badge tone="ok">Done</Badge> : n.ready ? <Badge tone="info">Ready for you</Badge> : <Badge>Basics first</Badge>}
            </div>
            <ul className="concepts">
              {n.concepts.map((c) => <li key={c.id}><span>{c.name}</span><Meter p={c.p} label={c.name} /></li>)}
            </ul>
            {!n.passed && !n.ready && (
              <p className="small muted">
                Easier after:{" "}
                {n.missing.map((m, j) => (
                  <span key={m.id}>{j > 0 && ", "}{m.module_id ? <Link href={`/learn/${m.module_id}`}>{m.name}</Link> : m.name}</span>
                ))}. You can still try it now.
              </p>
            )}
            <div><Link className={`btn ${n.passed || !n.ready ? "secondary" : ""}`} href={`/nuance/${n.id}`}>{n.passed ? "Try it again" : "Start"}</Link></div>
          </article>
        ))}
      </div>
    </div>
  );
}
