"use client";

import Link from "next/link";
import { useRef, useState, type ChangeEvent } from "react";
import { useApi } from "@/lib/api";
import { exportStore, importStore, resetStore, summary, useStore } from "@/lib/learner";
import { ErrorNote } from "@/components/ui";

type PathLite = {
  next: { href: string; title: string; reason: string; type: string };
  totals: { concepts: number; mastered: number; foundation: number; foundation_mastered: number };
  nuance: { passed: boolean }[];
};
type MapLite = { totals: { problems: number; sources: number; attached: number } };

const STAGES = [
  { title: "The basics", text: "How AI learns from data, in ten short lessons with code you run yourself.", href: "/learn" },
  { title: "Break the AI", text: "Catch a practice AI making things up, caving to pressure and cheating on tests.", href: "/nuance" },
  { title: "Open problems", text: "What AI still can't do, with quotes from the research papers saying so.", href: "/frontier" },
  { title: "Your first project", text: "A small project on one of those problems, sized to your time and computer.", href: "/bridge" },
];

export function HomeView() {
  const { store, ready } = useStore();
  const p = store.progress;
  const path = useApi<PathLite>(ready ? "/path" : null, ready ? { progress: p } : undefined);
  const map = useApi<MapLite>("/frontier/map");
  const started = ready && (p.profile.placed || p.evidence.length > 0);
  const s = summary(store);

  // Which stage the learner is on: basics until most foundations are learned, then Break the AI, then the map.
  let stage = 0;
  if (path.data) {
    const t = path.data.totals;
    const nuanceDone = path.data.nuance.filter((n) => n.passed).length;
    if (t.foundation_mastered >= t.foundation * 0.7) stage = 1;
    if (stage === 1 && nuanceDone >= 3) stage = 2;
    if (s.projects > 0) stage = 3;
  }

  return (
    <div className="stack loose">
      <header className="hero">
        <h1>Learn how AI really works, then help fix what it can’t do yet.</h1>
        <p className="lede">
          Play with small working models right in the page, run real code on your own computer with starter kits, and see the
          unsolved problems researchers are working on this month. Free, open source, no account.
        </p>
        <div className="row">
          {started ? (
            <Link className="btn" href={path.data?.next.href ?? "/learn"}>{path.data ? `Continue: ${path.data.next.title}` : "Continue"}</Link>
          ) : (
            <>
              <Link className="btn" href="/course/how-a-machine-learns">Start: how a machine learns</Link>
              <Link className="btn secondary" href="/onboard">Take a 5-minute quiz instead</Link>
            </>
          )}
        </div>
        {started && path.data && <p className="small muted">{path.data.next.reason}</p>}
        <p className="small">Just want to use ChatGPT, Claude or Gemini better? <Link href="/course/using-ai-well">Start with the practical chapter</Link>.</p>
      </header>

      <section aria-labelledby="journey-h" className="stack">
        <h2 id="journey-h" className="sr-only">The four stages</h2>
        <div className="journey-wrap">
        <span className="runner" aria-hidden="true" />
        <ol className="journey">
          {STAGES.map((st, i) => {
            const state = !started ? (i === 0 ? "now" : "") : i < stage ? "done" : i === stage ? "now" : "";
            return (
              <li key={st.title}>
                <span className={`dot ${state}`} aria-hidden="true">{state === "done" ? "✓" : i + 1}</span>
                <h3><Link href={st.href}>{st.title}</Link>{state === "now" && <span className="sr-only"> (you are here)</span>}{state === "done" && <span className="sr-only"> (done)</span>}</h3>
                <p>{st.text}</p>
              </li>
            );
          })}
        </ol>
        </div>
      </section>

      <section className="stat-row reveal" aria-label="At a glance">
        {started && path.data && (
          <div className="stat"><b>{path.data.totals.mastered}<span className="small muted"> / {path.data.totals.concepts}</span></b><span>ideas you’ve learned</span></div>
        )}
        {map.data && (
          <>
            <div className="stat"><b>{map.data.totals.problems}</b><span>open problems tracked</span></div>
            <div className="stat"><b>{map.data.totals.sources}</b><span>research papers read</span></div>
          </>
        )}
      </section>

      <section className="grid2" aria-label="Why this is different">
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

function YourData({ count, ready }: { count: { mastered: number; projects: number; evidence: number }; ready: boolean }) {
  const file = useRef<HTMLInputElement>(null);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [confirming, setConfirming] = useState(false);

  function download() {
    const blob = new Blob([exportStore()], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `frontier-path-progress-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
    setMsg({ ok: true, text: "Saved a copy of your progress to your downloads." });
  }

  async function load(e: ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    e.target.value = "";
    if (!f) return;
    try {
      importStore(await f.text());
      setMsg({ ok: true, text: "Your progress is loaded." });
    } catch (err) {
      setMsg({ ok: false, text: (err as Error).message || "That file couldn't be read." });
    }
  }

  return (
    <section id="your-data" className="card stack" aria-labelledby="data-h" style={{ scrollMarginTop: 80 }}>
      <h2 id="data-h">Your data</h2>
      <p className="small muted">
        There are no accounts. Everything you do here is saved only in this browser, and the server doesn’t keep any of it.
        To move to another device, or to keep a backup, save a copy and load it there.
      </p>
      {ready && <p className="small">Saved here now: {count.mastered} ideas learned, {count.evidence} answers, {count.projects} project{count.projects === 1 ? "" : "s"}.</p>}
      <div className="row">
        <button className="btn secondary sm" onClick={download}>Save a copy</button>
        <button className="btn secondary sm" onClick={() => file.current?.click()}>Load a copy</button>
        <input ref={file} type="file" accept="application/json,.json" hidden onChange={load} aria-label="Load a copy of your progress" />
        {!confirming ? (
          <button className="btn quiet sm" onClick={() => setConfirming(true)}>Start over</button>
        ) : (
          <span className="row">
            <span className="small">This erases your progress in this browser.</span>
            <button className="btn danger sm" onClick={() => { resetStore(); setConfirming(false); setMsg({ ok: true, text: "Cleared. You're starting fresh." }); }}>Erase it</button>
            <button className="btn quiet sm" onClick={() => setConfirming(false)}>Keep it</button>
          </span>
        )}
      </div>
      {msg && (msg.ok ? <p className="note ok" role="status">{msg.text}</p> : <ErrorNote error={msg.text} />)}
    </section>
  );
}
