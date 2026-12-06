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
                <StageArt i={i} />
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

      <details className="more">
        <summary>How this part works</summary>
        <div className="grid2">
          <div className="card stack tight">
            <h3>Progress means you can do it</h3>
            <p className="small muted">Watching doesn’t count. Your progress only moves when you answer correctly, explain an idea in your own words, or catch the AI failing.</p>
          </div>
          <div className="card stack tight">
            <h3>Every claim has a source</h3>
            <p className="small muted">The list of open problems quotes the exact sentence in each paper, and says how sure we are, so you can check it yourself.</p>
          </div>
        </div>
      </details>

      <YourData count={s} ready={ready} />
    </div>
  );
}

/** A small moving picture for each stage, so the journey reads at a glance. */
function StageArt({ i }: { i: number }) {
  const art = [
    // Run real code: a terminal with lines appearing and a blinking cursor
    <><rect x="4" y="6" width="72" height="44" rx="6" className="frame" /><path d="M12 18 l6 5 -6 5" className="ink" /><rect x="24" y="21" width="30" height="4" rx="2" className="type t1" /><rect x="12" y="33" width="40" height="4" rx="2" className="type t2" /><rect x="56" y="33" width="5" height="6" className="cursor" /></>,
    // Prove you know it: an answer box that gets ticked
    <><rect x="10" y="10" width="36" height="36" rx="8" className="frame" /><path d="M18 28 l7 7 14 -16" className="tick-draw" /><rect x="52" y="18" width="22" height="4" rx="2" className="soft" /><rect x="52" y="30" width="16" height="4" rx="2" className="soft" /></>,
    // Break the AI: a speech bubble that shakes, with a red flag
    <><path d="M8 10 h52 a6 6 0 0 1 6 6 v18 a6 6 0 0 1 -6 6 h-34 l-10 8 v-8 h-8 a6 6 0 0 1 -6 -6 v-18 a6 6 0 0 1 6 -6z" className="frame shake" /><text x="34" y="31" textAnchor="middle" className="ink-text">?!</text><path d="M66 8 v20 M66 8 h10 l-3 4 3 4 h-10" className="flag" /></>,
    // Open problems: a page scanned by a magnifier
    <><rect x="10" y="4" width="40" height="48" rx="4" className="frame" /><rect x="16" y="14" width="26" height="3" rx="1.5" className="soft" /><rect x="16" y="22" width="28" height="3" rx="1.5" className="hl" /><rect x="16" y="30" width="22" height="3" rx="1.5" className="soft" /><g className="scan"><circle cx="50" cy="30" r="10" className="lens" /><path d="M57 37 l9 9" className="ink" /></g></>,
    // Your first project: a flag on a hill, with a path climbing to it
    <><path d="M2 50 Q 30 20 58 26 T 78 50" className="frame" /><path d="M8 48 Q 30 24 56 26" className="path-draw" /><path d="M56 26 v-20 h14 l-4 5 4 5 h-14" className="flag rise" /></>,
  ][i];
  return <svg viewBox="0 0 80 56" className="stage-art" aria-hidden="true">{art}</svg>;
}
