"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { api, useApi } from "@/lib/api";
import { currentProgress, saveProgress, useStore, type Progress } from "@/lib/learner";
import type { Change } from "@/lib/types";
import { Changes, ErrorNote, Loading } from "@/components/ui";

type Due = { concept_id: string; concept: string; question: { id: string; prompt: string; options: string[] } };
type Res = { correct: boolean; why: string | null; hint: string | null; changes: Change[]; progress: Progress };

export function ReviewView() {
  const { ready } = useStore();
  // Load the due list once; answering changes progress, which must not reshuffle the questions on screen.
  const frozen = useMemo(() => (ready ? currentProgress() : null), [ready]);
  const { data, error, loading, reload } = useApi<Due[]>(frozen ? "/review" : null, { progress: frozen });
  return (
    <div className="stack loose narrow">
      <header className="pagehead">
        <p className="crumb"><Link href="/learn">Learn</Link> / Refresher</p>
        <h1>Quick refresher</h1>
        <p className="lede">One question for each idea you learned a while ago. Get it right and it comes back later; miss it and it goes back on your list.</p>
      </header>
      {loading && !data ? <Loading label="Loading reviews" /> : null}
      <ErrorNote error={error} retry={reload} />
      {data && data.length === 0 && (
        <div className="empty">
          <h2>Nothing to refresh right now</h2>
          <p>An idea comes back three days after you learn it, then less and less often each time you get it right.</p>
          <Link className="btn" href="/learn">Back to learning</Link>
        </div>
      )}
      <div className="stack reveal">{data?.map((d) => <Item key={d.concept_id} d={d} />)}</div>
    </div>
  );
}

function Item({ d }: { d: Due }) {
  const [choice, setChoice] = useState<number | null>(null);
  const [res, setRes] = useState<Res | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit() {
    if (choice === null) {
      setError("Choose an option first.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      setRes(saveProgress(await api.post<Res>(`/review/${d.question.id}`, { choice, progress: currentProgress() })));
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <fieldset className="card stack">
      <legend className="sr-only">Review: {d.concept}</legend>
      <p className="label">{d.concept}</p>
      <p style={{ fontWeight: 580 }}>{d.question.prompt}</p>
      <div className="choices">
        {d.question.options.map((o, j) => (
          <label key={j} className={`choice ${res && choice === j ? (res.correct ? "right" : "wrong") : ""}`}>
            <input type="radio" name={d.question.id} checked={choice === j} disabled={busy || !!res} onChange={() => setChoice(j)} />
            <span>{o}</span>
          </label>
        ))}
      </div>
      <ErrorNote error={error} />
      {!res && <div><button className="btn secondary" onClick={submit} disabled={busy}>{busy ? "Checking…" : "Check"}</button></div>}
      {res && (
        <div className={`note ${res.correct ? "ok" : "warn"}`} role="status">
          <p><strong>{res.correct ? "Still got it." : "This one slipped a little."}</strong> {res.correct ? res.why : res.hint}</p>
          <Changes changes={res.changes} />
        </div>
      )}
    </fieldset>
  );
}
