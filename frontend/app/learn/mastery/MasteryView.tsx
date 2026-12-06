"use client";

import Link from "next/link";
import { fmtDate, pct, useApi } from "@/lib/api";
import { useProgress } from "@/lib/learner";
import { ErrorNote, Loading, Meter } from "@/components/ui";

type Row = {
  id: string; name: string; description: string; module_id: string | null; module: string; p: number; mastered: boolean; evidence_count: number;
  next_review: string | null; prereqs: { id: string; name: string }[];
  evidence: { kind: string; correct: boolean; ref: string; before: number; after: number; at: string }[];
};

const KIND: Record<string, string> = {
  mcq: "Quiz question", review: "Refresher question", diagnostic: "Starting quiz", explain: "Explained it in your own words",
  lab: "Finished the lab", challenge: "Finished the challenge", nuance: "Finished a Break-the-AI lab", prior: "Head start from the starting quiz",
};

export function MasteryView() {
  const { progress, ready } = useProgress();
  const { data, error, loading, reload } = useApi<Row[]>(ready ? "/mastery" : null, { progress });
  const groups: { module: string; module_id: string | null; rows: Row[] }[] = [];
  for (const r of data ?? []) {
    const g = groups.find((x) => x.module === r.module);
    if (g) g.rows.push(r);
    else groups.push({ module: r.module, module_id: r.module_id, rows: [r] });
  }
  return (
    <div className="stack loose narrow">
      <header className="pagehead">
        <p className="crumb"><Link href="/learn">Learn</Link> / Everything you&apos;ve learned</p>
        <h1>Everything you&apos;ve learned</h1>
        <p className="lede">How sure we are that you&apos;ve got each idea, from what you&apos;ve done. Past the line means learned. Tap an idea to see what moved it.</p>
      </header>
      {loading && !data ? <Loading label="Loading concepts" /> : null}
      <ErrorNote error={error} retry={reload} />
      {groups.map((g) => (
        <section key={g.module} className="section">
          <h2>{g.module_id ? <Link href={`/learn/${g.module_id}`}>{g.module}</Link> : g.module}</h2>
          <ul className="list card reveal">
            {g.rows.map((r) => (
              <li key={r.id}>
                <details>
                  <summary style={{ cursor: "pointer" }}>
                    <span style={{ display: "inline-grid", gridTemplateColumns: "minmax(0,1fr) 120px", gap: 12, width: "calc(100% - 24px)", verticalAlign: "middle", alignItems: "center" }}>
                      <span>{r.name}</span>
                      <Meter p={r.p} label={r.name} />
                    </span>
                  </summary>
                  <div className="stack tight small" style={{ padding: "12px 0 4px 20px" }}>
                    <p className="muted">{r.description}</p>
                    {r.prereqs.length > 0 && <p>Builds on: {r.prereqs.map((p) => p.name).join(", ")}</p>}
                    {r.next_review && <p>Next refresher: {fmtDate(r.next_review)}</p>}
                    {r.evidence.length === 0 ? <p className="muted">Nothing yet. Answer a question or explain it in your own words to move it.</p> : (
                      <ul className="changes">
                        {r.evidence.map((e, i) => (
                          <li key={i}>
                            {fmtDate(e.at)} · {KIND[e.kind] ?? e.kind}{e.kind in { mcq: 1, review: 1, diagnostic: 1, explain: 1 } ? (e.correct ? ", right" : ", missed") : ""}:{" "}
                            <span className="num">{pct(e.before)}% → {pct(e.after)}%</span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                </details>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
