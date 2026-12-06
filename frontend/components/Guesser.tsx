"use client";

import { useMemo, useState } from "react";
import { guesses, RHYMES, show, train } from "@/lib/ngram";
import { useLocale } from "@/lib/i18n";
import { useCommon } from "./Chapter";

/** A tiny next-word guesser trained on nursery rhymes: click one of its guesses to add it to the sentence. */
export function Guesser({ onLength }: { onLength?: (n: number) => void }) {
  const m = useCommon();
  const locale = useLocale();
  const model = useMemo(() => train(RHYMES, 2), []);
  const [sent, setSent] = useState<string[]>([]);
  const opts = guesses(model, sent).slice(0, 6);
  const add = (w: string) => { const next = [...sent, w]; setSent(next); onLength?.(next.filter((x) => x !== ".").length); };
  return (
    <div className="card stack">
      {locale !== "en" && <p className="tiny muted">{m.notes.demo}</p>}
      <p className="guess-sentence" aria-live="polite" lang="en">{sent.length ? show(sent) : <span className="muted" lang={locale}>{m.guesser.first}</span>}<span className="caret" aria-hidden="true" /></p>
      <div className="stack tight" role="group" aria-label={m.guesser.group}>
        {opts.map((o) => (
          <button key={o.word} className="guess-bar" onClick={() => add(o.word)}>
            <span className="guess-word" lang={o.word === "." ? locale : "en"}>{o.word === "." ? m.guesser.end : o.word}</span>
            <span className="bar"><i style={{ width: `${Math.max(3, o.p * 100)}%` }} /></span>
            <span className="num tiny muted">{Math.round(o.p * 100)}%</span>
          </button>
        ))}
      </div>
      <div className="row">
        <button className="btn secondary sm" disabled={!sent.length} onClick={() => setSent(sent.slice(0, -1))}>{m.guesser.undo}</button>
        <button className="btn quiet sm" disabled={!sent.length} onClick={() => setSent([])}>{m.guesser.again}</button>
      </div>
    </div>
  );
}
