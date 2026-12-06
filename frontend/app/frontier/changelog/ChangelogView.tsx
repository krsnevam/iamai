"use client";

import Link from "next/link";
import { fmtDateTime, useApi } from "@/lib/api";
import { Badge, ErrorNote, Loading } from "@/components/ui";

type Entry = { id: number; kind: string; summary: string; label: string; problem_id: string | null; problem: string | null; at: string };
const KIND: Record<string, string> = { evidence: "New papers", status: "Status change", reviewed: "Checked by a person", added: "New problem", renamed: "Renamed", merged: "Merged", split: "Split" };

export function ChangelogView() {
  const { data, error, loading, reload } = useApi<Entry[]>("/frontier/changelog");
  return (
    <div className="stack loose narrow">
      <header className="pagehead">
        <p className="crumb"><Link href="/frontier">Open problems</Link> / What changed</p>
        <h1>What changed</h1>
        <p className="lede">Every update from new papers, and every change a person made, newest first.</p>
      </header>
      {loading && !data ? <Loading label="Loading the changelog" /> : null}
      <ErrorNote error={error} retry={reload} />
      {data && data.length === 0 && (
        <div className="empty">
          <h2>Nothing yet</h2>
          <p>Changes show up here after the app reads its first batch of papers, and whenever someone edits a problem.</p>
        </div>
      )}
      {data && data.length > 0 && (
        <ul className="list card reveal">
          {data.map((e) => (
            <li key={e.id} className="stack tight">
              <div className="row">
                <Badge>{KIND[e.kind] ?? e.kind}</Badge>
                <span className="tiny muted">{fmtDateTime(e.at)}</span>
              </div>
              <p className="small">{e.summary}</p>
              {e.problem_id && e.problem && <p className="tiny"><Link href={`/frontier/${e.problem_id}`}>{e.problem}</Link></p>}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
