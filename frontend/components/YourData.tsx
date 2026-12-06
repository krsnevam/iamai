"use client";

import { useRef, useState, type ChangeEvent } from "react";
import { exportStore, importStore, resetStore } from "@/lib/learner";
import { ErrorNote } from "./ui";

/** Save, load or erase everything this browser holds. There are no accounts, so this is the only copy. */
export function YourData({ count, ready }: { count: { mastered: number; projects: number; evidence: number }; ready: boolean }) {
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
    <section id="your-data" className="card stack" aria-labelledby="data-h" style={{ scrollMarginTop: 120 }}>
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
