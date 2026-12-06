"use client";

import { useState } from "react";
import { api } from "@/lib/api";
import { saveProgress, update, useStore, type Progress } from "@/lib/learner";
import type { Change } from "@/lib/types";
import { Celebrate, Changes, CodeEditor, ErrorNote, Md } from "./ui";

export type Lab = { id: string; type: string; title: string; body: string; locked: boolean; n_hints: number; passed: boolean; starter?: string };
type Check = { name: string; ok: boolean; detail: string };
type RunResult = { stdout: string; error: string | null; checks: Check[]; passed: boolean; changes: Change[]; progress: Progress };

export function LabPanel({ lab }: { lab: Lab }) {
  const { store } = useStore();
  const saved = store.labs[lab.id];
  const code = saved?.code ?? lab.starter ?? "";
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<Omit<RunResult, "progress"> | null>(
    saved?.last ? { stdout: saved.last.stdout, error: null, checks: saved.last.checks as Check[], passed: saved.last.passed, changes: [] } : null);
  const [hints, setHints] = useState<string[]>([]);
  const [hintBusy, setHintBusy] = useState(false);
  const passed = lab.passed || store.progress.done.labs.includes(lab.id);

  const setCode = (c: string) => update((s) => ({ ...s, labs: { ...s.labs, [lab.id]: { ...s.labs[lab.id], code: c } } }));

  async function run() {
    setBusy(true);
    setError(null);
    try {
      const r = saveProgress(await api.post<RunResult>(`/labs/${lab.id}/run`, { code, progress: store.progress }));
      setResult(r);
      update((s) => ({ ...s, labs: { ...s.labs, [lab.id]: { code, last: { stdout: [r.stdout, r.error].filter(Boolean).join("\n"), checks: r.checks.map((c) => ({ ...c })), passed: r.passed } } } }));
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function hint() {
    setHintBusy(true);
    try {
      const h = await api.get<{ hint: string }>(`/labs/${lab.id}/hint?n=${hints.length}`);
      setHints([...hints, h.hint]);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setHintBusy(false);
    }
  }

  return (
    <div className="stack">
      <div className="row">
        <h2>{lab.title}</h2>
        {passed && <Celebrate>Done</Celebrate>}
      </div>
      <Md>{lab.body}</Md>
      <CodeEditor label={`Code for ${lab.title}`} value={code} onChange={setCode} rows={Math.min(28, Math.max(12, code.split("\n").length + 1))} />
      <div className="row">
        <button className="btn" onClick={run} disabled={busy}>{busy ? "Running…" : "Run my code"}</button>
        {lab.n_hints > 0 && hints.length < lab.n_hints && (
          <button className="btn secondary" onClick={hint} disabled={hintBusy}>
            {hints.length === 0 ? "I'm stuck: give me a hint" : "Another hint"} ({hints.length + 1} of {lab.n_hints})
          </button>
        )}
        {lab.starter !== undefined && code !== lab.starter && (
          <button className="btn quiet" onClick={() => setCode(lab.starter ?? "")}>Start over</button>
        )}
      </div>
      {hints.length > 0 && (
        <ol className="note info steps" aria-label="Hints">
          {hints.map((h, i) => <li key={i}>{h}</li>)}
        </ol>
      )}
      <ErrorNote error={error} />
      {busy && <p className="small muted" role="status">Running your code safely, cut off from the internet, for up to 20 seconds.</p>}
      {result && !busy && (
        <div className="stack" aria-live="polite">
          <div className={`note ${result.passed ? "ok" : "warn"}`}>
            <p><strong>{result.passed ? "It works. Every check passed." : result.checks.length ? "Close. Some checks didn't pass yet." : "Your code stopped before we could check it. Look at the error below."}</strong></p>
            {result.checks.length > 0 && (
              <ul className="checks">
                {result.checks.map((c, i) => (
                  <li key={i}>
                    <span className={`mark ${c.ok ? "ok" : "no"}`}>{c.ok ? "✓" : "✗"}</span>
                    <span>{c.name}{c.detail && !c.ok ? <span className="muted"> — {c.detail}</span> : null}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
          {(result.stdout || result.error) && (
            <div className="stack tight">
              <p className="label">What your code printed</p>
              <pre className="output" tabIndex={0}>{[result.stdout, result.error].filter(Boolean).join("\n")}</pre>
            </div>
          )}
          <Changes changes={result.changes} empty={result.passed ? "You'd already finished this one, so it doesn't count twice." : undefined} />
        </div>
      )}
    </div>
  );
}
