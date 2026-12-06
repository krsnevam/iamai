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
  const [pick, setPick] = useState<string | null>(null);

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

      {/* The legend is the key to the map's colours, so it sits right above it. */}
      <div className="bubble-legend small" aria-label="How sure we are">
        {Object.entries(LABEL_TEXT).map(([k, v]) => (
          <span key={k} title={v.help}><i className={`dot ${k}`} aria-hidden="true" /> {v.text}</span>
        ))}
        <span className="muted">· bigger = more quotes from papers</span>
      </div>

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

      <p className="small muted">Tap a bubble to see the problem.</p>
      {data.groups.map((g) => (
        <section key={g.key} className="section" aria-labelledby={`g-${g.key}`}>
          <h2 id={`g-${g.key}`}>{g.label} <span className="muted small num">{g.problems.filter(show).length}</span></h2>
          <div className="bubbles" role="group" aria-label={g.label}>
            {g.problems.map((p, i) => {
              const size = 44 + Math.sqrt(p.evidence ?? 0) * 14;
              return (
                <button key={p.id} className={`bubble ${p.label}${show(p) ? "" : " dim"}${pick === p.id ? " on" : ""}`}
                        style={{ animationDelay: `${i * 40}ms` }} aria-pressed={pick === p.id} onClick={() => setPick(pick === p.id ? null : p.id)}>
                  <span className="ball num" style={{ width: size, height: size }} aria-hidden="true">{p.evidence || "?"}</span>
                  <span className="tiny">{p.name}</span>
                </button>
              );
            })}
          </div>
          {g.problems.filter((p) => p.id === pick).map((p) => (
            <Link key={p.id} href={`/frontier/${p.id}`} className="card stack tight bubble-detail">
              <span className="tiny muted" style={{ textTransform: "capitalize" }}>{p.area}</span>
              <h3>{p.name}</h3>
              <p className="small muted">{p.definition}</p>
              <span className="row" style={{ marginTop: 4 }}>
                <Badge>{p.status_label}</Badge>
                <EpistemicBadge label={p.label} />
                {started && p.readiness && <ReadinessBadge state={p.readiness.state} label={p.readiness.label} />}
                <span className="tiny muted num">{p.evidence ? `${p.evidence} quote${p.evidence === 1 ? "" : "s"} from papers` : "No papers yet"}</span>
              </span>
              <span className="small">Open the problem →</span>
            </Link>
          ))}
        </section>
      ))}

      <details className="more">
        <summary>See all {t.problems} as a list</summary>
        <ul className="stack tight" style={{ listStyle: "none", padding: 0 }}>
          {data.groups.flatMap((g) => g.problems).filter(show).map((p) => (
            <li key={p.id}><Link href={`/frontier/${p.id}`}>{p.name}</Link> <span className="tiny muted">· {p.evidence ? `${p.evidence} quotes` : "no papers yet"}</span></li>
          ))}
        </ul>
      </details>
    </div>
  );
}
