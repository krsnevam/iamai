"use client";

import Link from "next/link";
import { useState } from "react";
import { fmtDate, useApi } from "@/lib/api";
import { useProgress } from "@/lib/learner";
import type { ProblemSummary } from "@/lib/types";
import { Badge, EpistemicBadge, ErrorNote, LABEL_TEXT, Loading, ReadinessBadge } from "@/components/ui";

type MapData = {
  groups: { key: string; label: string; areas: string[]; problems: ProblemSummary[] }[];
  totals: { problems: number; sources: number; claims: number; attached: number; reviewed_problems: number };
  last_run: string | null; newest_source: string | null; running: boolean;
};

export function MapView() {
  const { progress, ready } = useProgress();
  const started = progress.profile.placed || progress.evidence.length > 0;
  const { data, error, loading, reload } = useApi<MapData>(ready ? "/frontier/map" : null, { progress });
  const [only, setOnly] = useState<"all" | "ready" | "close">("all");

  if ((loading || !ready) && !data) return <Loading label="Loading the open problems" />;
  if (error && !data) return <ErrorNote error={error} retry={reload} />;
  if (!data) return null;
  const t = data.totals;
  const count = (s: string) => data.groups.reduce((n, g) => n + g.problems.filter((p) => p.readiness?.state === s).length, 0);
  const show = (p: ProblemSummary) => only === "all" || p.readiness?.state === only;

  return (
    <div className="stack loose">
      <header className="pagehead">
        <h1>Open problems</h1>
        <p className="lede">What AI still can&apos;t do well, backed by quotes from research papers. Where we have no papers on something yet, we say so instead of guessing.</p>
        <p className="small muted">
          <span className="num">{t.problems}</span> problems · <span className="num">{t.attached}</span> quotes from{" "}
          <span className="num">{t.sources}</span> papers
          {data.last_run ? <> · updated {fmtDate(data.last_run)}</> : <> · first update still running</>}
          {data.running && <> · <span role="status">reading new papers now</span></>}
          {" · "}<Link href="/frontier/changelog">What changed</Link>
        </p>
      </header>

      <section className="card stack tight" aria-labelledby="legend">
        <h2 id="legend" className="label">How sure we are</h2>
        <dl className="kv">
          {Object.entries(LABEL_TEXT).map(([k, v]) => (
            <div key={k} style={{ display: "contents" }}>
              <dt><EpistemicBadge label={k} /></dt><dd>{v.help}</dd>
            </div>
          ))}
        </dl>
      </section>

      {started ? (
        <div className="row" role="group" aria-label="Filter by readiness">
          <span className="small muted">Show:</span>
          {([["all", `All ${t.problems}`], ["ready", `Ready for you (${count("ready")})`], ["close", `Almost ready (${count("close")})`]] as const).map(([k, label]) => (
            <button key={k} className={`btn sm ${only === k ? "" : "secondary"}`} aria-pressed={only === k} onClick={() => setOnly(k)}>{label}</button>
          ))}
        </div>
      ) : (
        <p className="note info">
          <span>Want to know which of these you could start on? Take the 5-minute quiz and we&apos;ll show you.</span>
          <Link className="btn secondary sm" href="/onboard">Take the quiz</Link>
        </p>
      )}

      {data.groups.map((g) => {
        const visible = g.problems.filter(show);
        return (
          <section key={g.key} className="section" aria-labelledby={`g-${g.key}`}>
            <h2 id={`g-${g.key}`}>{g.label} <span className="muted small num">{visible.length}</span></h2>
            {visible.length === 0 ? (
              <p className="small muted">Nothing here matches that filter yet.</p>
            ) : (
              <div className="grid2 reveal">
                {visible.map((p) => (
                  <Link key={p.id} href={`/frontier/${p.id}`} className="card stack tight">
                    <span className="tiny muted" style={{ textTransform: "capitalize" }}>{p.area}</span>
                    <h3>{p.name}</h3>
                    <p className="small muted">{p.definition}</p>
                    <span className="row" style={{ marginTop: 4 }}>
                      <Badge>{p.status_label}</Badge>
                      <EpistemicBadge label={p.label} />
                      {started && p.readiness && <ReadinessBadge state={p.readiness.state} label={p.readiness.label} />}
                      <span className="tiny muted num">
                        {p.evidence ? `${p.evidence} quote${p.evidence === 1 ? "" : "s"} from papers` : "No papers yet"}
                      </span>
                    </span>
                  </Link>
                ))}
              </div>
            )}
          </section>
        );
      })}
    </div>
  );
}
