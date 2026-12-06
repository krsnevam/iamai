"use client";

import Link from "next/link";
import { fmtDate, fmtDateTime, pct, useApi } from "@/lib/api";
import { useProgress } from "@/lib/learner";
import type { Plan, ProblemSummary, Readiness } from "@/lib/types";
import { Badge, EpistemicBadge, ErrorNote, LABEL_TEXT, Loading, Meter, ReadinessBadge } from "@/components/ui";
import { StarterProjects } from "@/components/StarterProjects";

type Evidence = {
  id: number; type: string; text: string; reviewed: boolean; self_reported: boolean; benchmark: string | null; score: number | null;
  source: { id: number; title: string; url: string; type: string; curated: boolean; peer_reviewed: boolean; authors: string[]; n_authors: number; venue: string; date: string | null };
};
type Problem = Omit<ProblemSummary, "evidence" | "readiness"> & {
  evidence: Evidence[]; aliases: string[]; gaps: number; results: number; readiness: Readiness;
  trend: { by_month?: Record<string, number>; basis?: Record<string, string>; groups?: number; curated_sources?: number };
  key_sources: { title: string; url: string; curated: boolean; type: string; year: number | null; authors: string[]; passages: number }[];
  changelog: { kind: string; summary: string; at: string }[];
};

const TYPE: Record<string, string> = { limitation: "Still a problem", open_question: "Open question", future_work: "Worth trying next", result: "Progress" };
const SCORES = [
  ["importance", "Matters"], ["neglectedness", "Overlooked"], ["tractability", "Solvable"], ["accessibility", "Easy to join"],
] as const;

export function ProblemView({ problemId }: { problemId: string }) {
  const { progress, ready } = useProgress();
  const placed = progress.profile.placed || progress.evidence.length > 0;
  const { data: p, error, loading, reload } = useApi<Problem>(ready ? `/frontier/problems/${problemId}` : null, { progress });
  const plans = useApi<Plan[]>(ready && p ? `/bridge/${problemId}/projects` : null, { progress: { profile: progress.profile } });

  if ((loading || !ready) && !p) return <Loading label="Loading the problem" />;
  if (error && !p) {
    return (
      <div className="stack">
        <ErrorNote error={error} retry={error.status === 404 ? undefined : reload} />
        <div><Link className="btn secondary" href="/frontier">Back to the frontier map</Link></div>
      </div>
    );
  }
  if (!p) return null;
  const gapsFirst = [...p.evidence].sort((a, b) => Number(a.type === "result") - Number(b.type === "result"));
  const months = Object.entries(p.trend.by_month ?? {});
  const r = p.readiness;

  return (
    <div className="stack loose">
      <header className="pagehead">
        <p className="crumb"><Link href="/frontier">Open problems</Link> / <span style={{ textTransform: "capitalize" }}>{p.area}</span></p>
        <h1>{p.name}</h1>
        <p className="lede">{p.definition}</p>
        <div className="row">
          <Badge>{p.status_label}</Badge>
          <EpistemicBadge label={p.label} />
          <span className="small muted">{LABEL_TEXT[p.label]?.help}</span>
        </div>
        {p.aliases.length > 0 && <p className="small muted">Also called: {p.aliases.join("; ")}</p>}
      </header>

      {p.staleness.stale ? (
        <div className="note warn">
          <p><strong>Read with care.</strong> {cap(p.staleness.reasons.join("; "))}. Quotes are matched to problems automatically and some may be off-topic until a person checks them.</p>
        </div>
      ) : (
        <p className="small muted">Checked by {p.last_reviewed_by} on {fmtDate(p.last_reviewed_at)}. Nothing new since.</p>
      )}

      <div className="split">
        <div className="stack loose">
          <section className="section" aria-labelledby="ev">
            <h2 id="ev">What the papers say <span className="muted small num">{p.evidence.length}</span></h2>
            {p.evidence.length === 0 ? (
              <div className="empty">
                <p>No papers have been linked to this problem yet, so we don&apos;t say how it&apos;s going.
                  The description above hasn&apos;t been checked against research yet.</p>
              </div>
            ) : (
              <>
                <p className="small muted">
                  {p.gaps} quote{p.gaps === 1 ? "" : "s"} about what&apos;s still unsolved and {p.results} about progress made, word for word from the papers.
                </p>
                <ul className="list reveal">
                  {gapsFirst.map((e) => (
                    <li key={e.id} className="stack tight">
                      <div className="row">
                        <Badge tone={e.type === "result" ? undefined : "info"}>{TYPE[e.type] ?? e.type}</Badge>
                        {e.type === "result" && e.self_reported && <Badge tone="warn">The authors&apos; own claim</Badge>}
                        {!e.reviewed && <span className="tiny muted">Not checked by a person yet</span>}
                      </div>
                      <blockquote className="passage">{e.text}</blockquote>
                      <p className="tiny muted">
                        {e.source.url ? <a href={e.source.url} target="_blank" rel="noreferrer">{e.source.title}</a> : e.source.title}
                        {e.source.authors.length > 0 && <> · {e.source.authors.slice(0, 3).join(", ")}{e.source.n_authors > 3 ? " et al." : ""}</>}
                        {e.source.date && <> · {e.source.date}</>}
                        <> · {e.source.peer_reviewed ? "peer-reviewed" : "not yet peer-reviewed"}</>
                        {e.source.curated && <> · overview paper</>}
                      </p>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </section>

          {p.key_sources.length > 0 && (
            <section className="section" aria-labelledby="ks">
              <h2 id="ks">Papers to start with</h2>
              <ul className="list small">
                {p.key_sources.map((s) => (
                  <li key={s.url + s.title} style={{ padding: "8px 0" }}>
                    <a href={s.url} target="_blank" rel="noreferrer">{s.title}</a>
                    <span className="muted"> · {s.authors.join(", ")}{s.year ? `, ${s.year}` : ""} · {s.passages} quote{s.passages === 1 ? "" : "s"}{s.curated ? " · overview paper" : ""}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}

          <section className="section" aria-labelledby="sc">
            <h2 id="sc">How it rates</h2>
            <p className="small muted">Worked out from the papers, not picked by hand. {p.low_evidence && "There are only a few papers so far, so treat these as rough."}</p>
            <ul className="list small">
              {SCORES.map(([k, label]) => (
                <li key={k} style={{ padding: "10px 0" }}>
                  <div className="scorebars" style={{ gridTemplateColumns: "110px minmax(60px, 1fr) 40px" }}>
                    <span>{label}</span>
                    <span className="bar" role="img" aria-label={`${label} ${pct(p[k])} out of 100`}><i style={{ width: `${pct(p[k])}%` }} /></span>
                    <span className="num muted" style={{ textAlign: "right" }}>{pct(p[k])}</span>
                  </div>
                  {p.trend.basis?.[k] && <p className="tiny muted" style={{ marginTop: 4 }}>{p.trend.basis[k]}</p>}
                </li>
              ))}
            </ul>
          </section>

          {months.length > 0 && (
            <section className="section" aria-labelledby="tr">
              <h2 id="tr">Activity over time</h2>
              <div className="table-wrap">
                <table className="table" style={{ width: "auto" }}>
                  <thead><tr><th>Month</th><th>New quotes</th></tr></thead>
                  <tbody>{months.map(([m, n]) => <tr key={m}><td className="num">{m}</td><td className="num">{n}</td></tr>)}</tbody>
                </table>
              </div>
              <p className="tiny muted">Counts only cover the papers this app has read so far (recent arXiv papers and some overviews), not all research.</p>
            </section>
          )}

          {p.changelog.length > 0 && (
            <section className="section" aria-labelledby="cl">
              <h2 id="cl">History</h2>
              <ul className="list small">
                {p.changelog.map((c, i) => <li key={i} style={{ padding: "8px 0" }}><span className="muted">{fmtDateTime(c.at)}</span> · {c.summary}</li>)}
              </ul>
            </section>
          )}
        </div>

        <aside className="stack">
          <section className="card stack" aria-labelledby="rd">
            <h2 id="rd">Are you ready for it?</h2>
            {!placed ? (
              <>
                <p className="small muted">We compare the ideas this problem needs with what you&apos;ve shown you know. Take the 5-minute quiz to find out.</p>
                <Link className="btn secondary" href="/onboard">Take the quiz</Link>
              </>
            ) : (
              <>
                <div className="row"><ReadinessBadge state={r.state} label={r.label} /></div>
                <p className="small">
                  {r.state === "ready" ? "Yes. You know every idea this problem needs."
                    : r.state === "close" ? "Almost. Learn the few ideas below and you're set."
                      : `Not yet: ${r.gap} ideas to go. Here's the quickest order to learn them.`}
                </p>
                <div>
                  <p className="label" style={{ marginBottom: 6 }}>Ideas it needs</p>
                  <ul className="concepts">
                    {(r.required ?? []).map((c) => <li key={c.id}><span>{c.name}</span><Meter p={c.p} label={c.name} /></li>)}
                  </ul>
                </div>
                {(r.path ?? []).length > 0 && (
                  <div>
                    <p className="label" style={{ marginBottom: 6 }}>How to get there</p>
                    <ol className="steps small">
                      {(r.path ?? []).map((c) => (
                        <li key={c.id}>
                          {c.module_id ? <Link href={`/learn/${c.module_id}`}>{c.name}</Link> : <Link href="/nuance">{c.name}</Link>}
                          {!c.required && <span className="muted"> (comes first)</span>}
                        </li>
                      ))}
                    </ol>
                  </div>
                )}
              </>
            )}
          </section>

          {(
            <section className="card stack" aria-labelledby="sp">
              <h2 id="sp">Small projects to start with</h2>
              {placed && r.state !== "ready" && <p className="small muted">You can start one now, but it&apos;ll go better once you know the ideas above.</p>}
              {plans.loading && !plans.data ? <Loading label="Loading starter projects" /> : null}
              <ErrorNote error={plans.error} retry={plans.reload} />
              {plans.data && plans.data.length === 0 && <p className="small muted">None of our project types fit this problem with the computer you have.</p>}
              {plans.data && plans.data.length > 0 && <StarterProjects problemId={p.id} plans={plans.data} />}
            </section>
          )}
        </aside>
      </div>
    </div>
  );
}

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
