"use client";

import { useMemo, useState } from "react";
import { guesses, RHYMES, show, train } from "@/lib/ngram";

/** A tiny next-word guesser trained on nursery rhymes: click one of its guesses to add it to the sentence. */
export function Guesser({ onLength }: { onLength?: (n: number) => void }) {
  const model = useMemo(() => train(RHYMES, 2), []);
  const [sent, setSent] = useState<string[]>([]);
  const opts = guesses(model, sent).slice(0, 6);
  const add = (w: string) => { const next = [...sent, w]; setSent(next); onLength?.(next.filter((x) => x !== ".").length); };
  return (
    <div className="card stack">
      <p className="guess-sentence" aria-live="polite">{sent.length ? show(sent) : <span className="muted">Pick a first word…</span>}<span className="caret" aria-hidden="true" /></p>
      <div className="stack tight" role="group" aria-label="Its guesses for the next word">
        {opts.map((o) => (
          <button key={o.word} className="guess-bar" onClick={() => add(o.word)}>
            <span className="guess-word">{o.word === "." ? "(end of line)" : o.word}</span>
            <span className="bar"><i style={{ width: `${Math.max(3, o.p * 100)}%` }} /></span>
            <span className="num tiny muted">{Math.round(o.p * 100)}%</span>
          </button>
        ))}
      </div>
      <div className="row">
        <button className="btn secondary sm" disabled={!sent.length} onClick={() => setSent(sent.slice(0, -1))}>Undo</button>
        <button className="btn quiet sm" disabled={!sent.length} onClick={() => setSent([])}>Start again</button>
      </div>
    </div>
  );
}
