"use client";

import Link from "next/link";
import { pct, useApi } from "@/lib/api";
import { useStore } from "@/lib/learner";
import type { Plan, ProblemSummary, Readiness } from "@/lib/types";
import { Badge, EpistemicBadge, ErrorNote, Loading, ReadinessBadge } from "@/components/ui";
import { StarterProjects } from "@/components/StarterProjects";

type Ranked = {
  problem_id: string; score: number; rank: number; readiness: Readiness; problem: ProblemSummary; projects?: Plan[];
  factors: Record<"fit" | "interest" | "problem" | "feasibility", number>;
  why: Record<"fit" | "interest" | "problem" | "feasibility", string>;
};
type BridgeData = { ranked: Ranked[]; counts: Record<"ready" | "close" | "not_yet", number> };

const FACTORS = [["fit", "What you already know"], ["interest", "Fits your goals"], ["problem", "Worth working on"], ["feasibility", "Doable with your time and computer"]] as const;

export function BridgeView() {
  const { store, ready } = useStore();
  const progress = store.progress;
  const mine = new Set(Object.values(store.projects).map((p) => p.problem.id));
  const { data, error, loading, reload } = useApi<BridgeData>(ready ? "/bridge" : null, { progress });
  const started = progress.profile.placed || progress.evidence.length > 0;
  if (loading && !data) return <Loading label="Finding problems that fit you" />;
  if (error && !data) return <ErrorNote error={error} retry={reload} />;
  if (!data) return null;
  const top = data.ranked.slice(0, 3);
  const rest = data.ranked.slice(3);

  return (
    <div className="stack loose">
      <header className="pagehead">
        <h1>What can I work on?</h1>
        <p className="lede">Open problems sorted by how well they fit you. The best matches come with a small first project you could actually finish.</p>
        <p className="small muted">
          <span className="num">{data.counts.ready}</span> ready for you · <span className="num">{data.counts.close}</span> almost ·{" "}
          <span className="num">{data.counts.not_yet}</span> not yet
        </p>
      </header>

      {!started ? (
        <div className="note info">
          <p>This list gets personal once we know a little about you. Take the 5-minute quiz to tell us your goals, time and computer.</p>
          <Link className="btn secondary sm" href="/onboard">Take the quiz</Link>
        </div>
      ) : data.counts.ready === 0 && (
        <div className="note info">
          <p>You&apos;re not quite ready for any of these yet, which is normal early on. Here are the closest ones and what each still needs.</p>
          <Link className="btn secondary sm" href="/learn">Keep learning</Link>
        </div>
      )}

      <section className="section" aria-labelledby="top">
        <h2 id="top">Best fits for you</h2>
        <div className="stack reveal">
          {top.map((r) => (
            <article key={r.problem_id} className="card stack">
              <div className="fit-head">
              <FitDial score={r.score} />
              <div className="stack tight">
                <p className="tiny muted">Match #{r.rank}</p>
                <h3 style={{ fontSize: 20 }}><Link href={`/frontier/${r.problem_id}`}>{r.problem.name}</Link></h3>
                <div className="row">
                  <ReadinessBadge state={r.readiness.state} label={r.readiness.label} />
                  <EpistemicBadge label={r.problem.label} />
                  {mine.has(r.problem_id) && <Badge>You have a project here</Badge>}
                </div>
                <p className="small muted">{r.problem.definition}</p>
              </div>
              </div>
              <Factors r={r} />
              {r.projects && r.projects.length > 0 && (
                <details className="more">
                  <summary>{r.projects.length} small projects to start with</summary>
                  <StarterProjects problemId={r.problem_id} plans={r.projects} />
                </details>
              )}
            </article>
          ))}
        </div>
      </section>

      <section className="section" aria-labelledby="rest">
        <h2 id="rest">Everything else, best match first</h2>
        <ol className="list card" style={{ listStyle: "none" }}>
          {rest.map((r) => (
            <li key={r.problem_id}>
              <details>
                <summary style={{ cursor: "pointer" }}>
                  <span className="row" style={{ display: "inline-flex", width: "calc(100% - 24px)", verticalAlign: "top" }}>
                    <span className="num muted small" style={{ width: 24 }}>{r.rank}</span>
                    <span className="grow">{r.problem.name}</span>
                    <ReadinessBadge state={r.readiness.state} label={r.readiness.label} />
                  </span>
                </summary>
                <div className="stack" style={{ padding: "12px 0 4px 24px" }}>
                  <p className="small muted">{r.problem.definition}</p>
                  <Factors r={r} />
                  <div><Link className="btn secondary sm" href={`/frontier/${r.problem_id}`}>See the problem and its projects</Link></div>
                </div>
              </details>
            </li>
          ))}
        </ol>
      </section>

      <section className="card stack" aria-labelledby="ft">
        <div className="row">
          <h2 id="ft">Can you explain it?</h2>
          {progress.done.frontier_test && <Badge tone="ok">Done</Badge>}
        </div>
        <p className="muted small" style={{ maxWidth: "70ch" }}>
          The real test: explain how today&apos;s AI is made, name three things it still can&apos;t do, and say one thing you could do about one of them.
        </p>
        <div><Link className="btn secondary" href="/bridge/test">{progress.done.frontier_test ? "Try it again" : "Give it a go"}</Link></div>
      </section>
    </div>
  );
}

/** The overall match as a ring that fills when the card appears. The score multiplies four factors, so the
 *  ring shows their geometric mean: the same order, on the same 0–100 scale as the bars below it. */
function FitDial({ score }: { score: number }) {
  const v = pct(Math.pow(Math.max(0, score), 1 / 4)), r = 26, c = 2 * Math.PI * r;
  return (
    <svg viewBox="0 0 64 64" className="fit-dial" role="img" aria-label={`Match ${v} out of 100`}>
      <circle cx="32" cy="32" r={r} className="track" />
      <circle cx="32" cy="32" r={r} className="fill" style={{ strokeDasharray: c, ["--off" as string]: c * (1 - v / 100) }} transform="rotate(-90 32 32)" />
      <text x="32" y="37" textAnchor="middle" className="num">{v}</text>
    </svg>
  );
}

function Factors({ r }: { r: Ranked }) {
  return (
    <div className="stack tight">
      {FACTORS.map(([k, label]) => (
        <div key={k} className="scorebars" style={{ gridTemplateColumns: "minmax(110px, 150px) minmax(60px, 1fr) 36px" }}>
          <span>{label}</span>
          <span className="bar grow-in" role="img" aria-label={`${label}: ${pct(r.factors[k])} out of 100`}><i style={{ width: `${pct(r.factors[k])}%` }} /></span>
          <span className="num muted" style={{ textAlign: "right" }}>{pct(r.factors[k])}</span>
        </div>
      ))}
      <details className="more">
        <summary>Why these scores</summary>
        <dl className="kv small">
          {FACTORS.map(([k, label]) => (
            <div key={k} style={{ display: "contents" }}><dt>{label}</dt><dd className="muted">{r.why[k]}</dd></div>
          ))}
        </dl>
      </details>
    </div>
  );
}
