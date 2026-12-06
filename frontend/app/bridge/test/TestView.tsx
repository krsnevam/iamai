"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { api } from "@/lib/api";
import { update } from "@/lib/learner";
import type { Grade } from "@/lib/types";
import { Celebrate, ErrorNote, Rubric } from "@/components/ui";

type Res = {
  passed: boolean; built: Grade; action: Grade;
  cannot: { ok: boolean; named: { id: string; name: string }[]; feedback: string };
};

export function TestView() {
  const [built, setBuilt] = useState("");
  const [cannot, setCannot] = useState("");
  const [action, setAction] = useState("");
  const [res, setRes] = useState<Res | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!built.trim() || !cannot.trim() || !action.trim()) {
      setError("Answer all three parts first.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const r = await api.post<Res>("/frontier-test", { built, cannot, action });
      setRes(r);
      if (r.passed) update((s) => ({ ...s, progress: { ...s.progress, done: { ...s.progress.done, frontier_test: true } } }));
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="stack loose narrow" onSubmit={submit} noValidate>
      <header className="pagehead">
        <p className="crumb"><Link href="/bridge">What can I work on?</Link> / Can you explain it?</p>
        <h1>Can you explain it?</h1>
        <p className="lede">Three short answers in your own words. It won&apos;t change your progress. It just shows whether everything has come together.</p>
      </header>
      <div className="field">
        <label htmlFor="built">1. How is today&apos;s AI made?</label>
        <span className="hint">From raw data to a chatbot people can talk to. A paragraph is enough.</span>
        <textarea id="built" rows={6} value={built} maxLength={5000} onChange={(e) => setBuilt(e.target.value)} />
      </div>
      {res && <Rubric grade={res.built} />}
      <div className="field">
        <label htmlFor="cannot">2. Name three things it still can&apos;t do well.</label>
        <span className="hint">A sentence each. Using the names from <Link href="/frontier">Open problems</Link> helps us recognise them.</span>
        <textarea id="cannot" rows={6} value={cannot} maxLength={5000} onChange={(e) => setCannot(e.target.value)} />
      </div>
      {res && (
        <div className={`note ${res.cannot.ok ? "ok" : "warn"}`} role="status">
          <p><strong>{res.cannot.ok ? "Nice." : "Not quite yet."}</strong> {res.cannot.feedback}</p>
          {res.cannot.named.length > 0 && <p className="small">We spotted: {res.cannot.named.map((n) => n.name).join("; ")}</p>}
        </div>
      )}
      <div className="field">
        <label htmlFor="action">3. Describe one thing you could do about one of them.</label>
        <span className="hint">Something you could start this month: what you&apos;d do, and what you&apos;d have to show at the end.</span>
        <textarea id="action" rows={5} value={action} maxLength={5000} onChange={(e) => setAction(e.target.value)} />
      </div>
      {res && <Rubric grade={res.action} />}
      <ErrorNote error={error} />
      <div><button className="btn" type="submit" disabled={busy}>{busy ? "Reading it…" : res ? "Try again" : "Check my answers"}</button></div>
      {res?.passed && (
        <div className="note ok" role="status">
          <p><Celebrate>All three</Celebrate> <strong>You can explain it.</strong> Now pick a small project that matches what you know.</p>
          <Link className="btn secondary sm" href="/bridge">Pick a project</Link>
        </div>
      )}
    </form>
  );
}
