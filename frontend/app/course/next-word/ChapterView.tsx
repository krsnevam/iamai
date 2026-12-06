"use client";

import { useMemo, useState } from "react";
import { ChapterEnd, ChapterSteps, ChapterHeader, Frontier, Glossary, Prose, Section, useCommon, useTries } from "@/components/Chapter";
import { Guesser } from "@/components/Guesser";
import { Rich, useLocale, useMessages } from "@/lib/i18n";
import { fill } from "@/lib/locales";
import { generate, longestCopy, RHYMES, show, train, words } from "@/lib/ngram";
import en from "@/messages/en/next-word.json";
import hi from "@/messages/hi/next-word.json";
import kn from "@/messages/kn/next-word.json";

const CHAPTER = "next-word";
const MESSAGES = { en, hi, kn };
/** The open problems this chapter ends on; what the reader saw of each is in the messages under the same id. */
const FRONTIER = ["contamination-resistant-eval", "compositional-generalization"] as const;

export function ChapterView() {
  const { mark } = useTries(CHAPTER);
  const m = useMessages(MESSAGES);
  return (
    <ChapterSteps>
      <ChapterHeader id={CHAPTER} lede={m.lede} />

      <Section id="guess" kicker={m.guess.kicker} title={m.guess.title}>
        <Prose>
          <p>{m.guess.rhyme}</p>
          <p><Rich text={m.guess.try} /></p>
        </Prose>
        <Guesser onLength={(n) => n >= 6 && mark("pick-path")} />
        <Prose>
          <p><Rich text={m.guess.context} /></p>
        </Prose>
      </Section>

      <Section id="creative" kicker={m.creative.kicker} title={m.creative.title}>
        <Prose>
          <p><Rich text={m.creative.dice} /></p>
          <p><Rich text={m.creative.try} /></p>
        </Prose>
        <Generator onRun={(r) => {
          if (r.temperature <= 0.2) mark("boring");
          if (r.temperature >= 2) mark("babble");
          if (r.lookback === 3 && r.copied >= 8) mark("copy");
          if (r.own) mark("own-text");
        }} />
        <Prose>
          <p><Rich text={m.creative.result} /></p>
        </Prose>
      </Section>

      <Glossary words={m.glossary.map((g): [string, string] => [g.word, g.meaning])} />

      <Frontier items={FRONTIER.map((id) => ({ id, saw: m.frontier[id] }))} />

      <ChapterEnd id={CHAPTER} />
    </ChapterSteps>
  );
}

function Generator({ onRun }: { onRun: (r: { temperature: number; lookback: number; copied: number; own: boolean }) => void }) {
  const m = useMessages(MESSAGES).generator;
  const common = useCommon();
  const locale = useLocale();
  const [temperature, setT] = useState(1);
  const [lookback, setL] = useState(1);
  const [text, setText] = useState("");
  const [out, setOut] = useState<{ words: string[]; copy: string[]; own: boolean } | null>(null);
  const own = words(text).length >= 30;
  const models = useMemo(() => [1, 2, 3].map((n) => train(own ? text : RHYMES, n)), [own, text]);
  const run = () => {
    const model = models[lookback - 1];
    const ws = generate(model, 45, temperature, Math.random);
    const copy = longestCopy(ws, model);
    setOut({ words: ws, copy, own });
    onRun({ temperature, lookback, copied: copy.length, own });
  };
  // What it writes from the nursery rhymes is English; from the reader's own text it is whatever they pasted.
  const outLang = out?.own ? undefined : "en";
  return (
    <div className="card stack">
      {locale !== "en" && !own && <p className="tiny muted">{common.notes.demo}</p>}
      <div className="grid2">
        <label className="field small">
          <span>{m.creativity} <b className="num">{temperature.toFixed(1)}</b> <span className="hint">{temperature <= 0.3 ? m.safe : temperature >= 1.8 ? m.wild : m.balanced}</span></span>
          <input type="range" min={0.1} max={2.5} step={0.1} value={temperature} onChange={(e) => setT(Number(e.target.value))} />
        </label>
        <div className="field small">
          <span>{m.looksBack}</span>
          <div className="row" role="group" aria-label={m.looksBackGroup}>
            {[1, 2, 3].map((n) => <button key={n} className={`btn sm ${lookback === n ? "" : "secondary"}`} aria-pressed={lookback === n} onClick={() => setL(n)}>{fill(n > 1 ? m.words : m.word, { n })}</button>)}
          </div>
        </div>
      </div>
      <div className="row">
        <button className="btn" onClick={run}>{m.generate}</button>
        <span className="small muted">{own ? m.fromOwn : m.fromRhymes}</span>
      </div>
      {out && (
        <div className="stack tight">
          <p className="gen-out" lang={outLang}>{show(out.words)}</p>
          {out.copy.length >= 8 && (
            <p className="note warn small">{fill(m.copied, { n: out.copy.length })} <i lang={outLang}>&ldquo;{show(out.copy.slice(out.copy[0] === "." ? 1 : 0))}&rdquo;</i></p>
          )}
        </div>
      )}
      <details>
        <summary className="small" style={{ cursor: "pointer" }}>{m.teach}</summary>
        <label className="field small" style={{ marginTop: 8 }}>
          <span>{m.paste}</span>
          <textarea rows={4} value={text} onChange={(e) => setText(e.target.value)} />
        </label>
        {text && !own && <p className="tiny muted">{fill(m.more, { n: 30 - words(text).length })}</p>}
      </details>
    </div>
  );
}
