"use client";

import Link from "next/link";
import { useApi } from "@/lib/api";
import { summary, useStore } from "@/lib/learner";
import { YourData } from "@/components/YourData";

type PathLite = {
  next: { href: string; title: string; reason: string; type: string };
  totals: { concepts: number; mastered: number; foundation: number; foundation_mastered: number };
  nuance: { passed: boolean }[];
};
type MapLite = { totals: { problems: number; sources: number; attached: number } };

const STAGES = [
  { title: "Run real code", text: "Starter kits you download and run on your own computer, from a network written from scratch upwards.", href: "/kits" },
  { title: "Prove you know it", text: "Ten short lessons. Your progress only moves when you answer correctly or explain an idea in your own words.", href: "/learn" },
  { title: "Break the AI", text: "Catch a practice AI making things up, caving to pressure and cheating on tests.", href: "/nuance" },
  { title: "Open problems", text: "What AI still can't do, with quotes from the research papers saying so. You can read the papers here too.", href: "/frontier" },
  { title: "Your first project", text: "A small project on one of those problems, sized to your time and your computer.", href: "/bridge" },
];

/** The door from the short course into the rest of the site: what is here, in the order we suggest, and where you are. */
export function ExploreView() {
  const { store, ready } = useStore();
  const p = store.progress;
  const path = useApi<PathLite>(ready ? "/path" : null, ready ? { progress: p } : undefined);
  const map = useApi<MapLite>("/frontier/map");
  const started = ready && (p.profile.placed || p.evidence.length > 0);
  const s = summary(store);

  // Which stage the learner is on: lessons until most basics are learned, then Break the AI, then the map, then a project.
  let stage = 1;
  if (path.data) {
    const t = path.data.totals;
    const nuanceDone = path.data.nuance.filter((n) => n.passed).length;
    if (t.foundation_mastered >= t.foundation * 0.7) stage = 2;
    if (stage === 2 && nuanceDone >= 3) stage = 3;
    if (s.projects > 0) stage = 4;
  }

  return (
    <div className="stack loose">
      <header className="hero">
        <p className="crumb"><Link href="/">Home</Link> / Go deeper</p>
        <h1>From understanding AI to working on it.</h1>
        <p className="lede">
          This half of the site is for when the short course isn’t enough. Run real code, prove what you know, catch an AI
          failing, then pick an unsolved problem and start on it. Take it in any order; this is the one we suggest.
        </p>
        <div className="row">
          {started ? (
            <Link className="btn" href={path.data?.next.href ?? "/learn"}>{path.data ? `Continue: ${path.data.next.title}` : "Continue"}</Link>
          ) : (
            <>
              <Link className="btn" href="/kits">Start with a starter kit</Link>
              <Link className="btn secondary" href="/onboard">Or take a 5-minute quiz to find your level</Link>
            </>
          )}
        </div>
        {started && path.data && <p className="small muted">{path.data.next.reason}</p>}
      </header>

      <section aria-labelledby="journey-h" className="stack">
        <h2 id="journey-h" className="sr-only">The five stages</h2>
        <ol className="journey five">
          {STAGES.map((st, i) => {
            const state = i === 0 ? (started ? "" : "now") : !started ? "" : i < stage ? "done" : i === stage ? "now" : "";
            return (
              <li key={st.title}>
                <span className={`dot ${state}`} aria-hidden="true">{state === "done" ? "✓" : i + 1}</span>
                <h3><Link href={st.href}>{st.title}</Link>{state === "now" && <span className="sr-only"> (you are here)</span>}{state === "done" && <span className="sr-only"> (done)</span>}</h3>
                <p>{st.text}</p>
              </li>
            );
          })}
        </ol>
      </section>

      <section className="stat-row reveal" aria-label="At a glance">
        {started && path.data && (
          <div className="stat"><b>{path.data.totals.mastered}<span className="small muted"> / {path.data.totals.concepts}</span></b><span>ideas you’ve learned</span></div>
        )}
        {map.data && (
          <>
            <div className="stat"><b>{map.data.totals.problems}</b><span>open problems tracked</span></div>
            <div className="stat"><b>{map.data.totals.sources}</b><span>research papers read, updated weekly</span></div>
          </>
        )}
      </section>

      <section className="grid2" aria-label="How this part works">
        <div className="card stack tight">
          <h3>Progress means you can do it</h3>
          <p className="small muted">Watching doesn’t count. Your progress only moves when you answer correctly, explain an idea in your own words, or catch the AI failing.</p>
        </div>
        <div className="card stack tight">
          <h3>Every claim has a source</h3>
          <p className="small muted">The list of open problems quotes the exact sentence in each paper, and says how sure we are, so you can check it yourself.</p>
        </div>
      </section>

      <YourData count={s} ready={ready} />
    </div>
  );
}
