"use client";

import { useMemo, useState } from "react";
import { ChapterEnd, ChapterSteps, ChapterHeader, Frontier, Glossary, Prose, Section, useCommon, useTries } from "@/components/Chapter";
import { Rich, useLocale, useMessages } from "@/lib/i18n";
import { fill } from "@/lib/locales";
import { generate, show, train } from "@/lib/ngram";
import en from "@/messages/en/making-things-up.json";
import hi from "@/messages/hi/making-things-up.json";
import kn from "@/messages/kn/making-things-up.json";

const MESSAGES = { en, hi, kn };
const CHAPTER = "making-things-up";

/** Whether each quiz statement is real, in the order of `spot.claims` in the message files. */
const REAL = [true, false, false, true, false, true];

/** The fact machine learns from English sentences, so these stay in English in every language. */
const FACTS: Record<string, string> = {
  paris: "france", rome: "italy", madrid: "spain", berlin: "germany", lisbon: "portugal",
  vienna: "austria", cairo: "egypt", nairobi: "kenya", ottawa: "canada", canberra: "australia",
};
const FACT_TEXT = Object.entries(FACTS).map(([c, k]) => `${c} is the capital of ${k}.`).join(" ");

/** The open problems shown at the end; what the reader saw of each is in `frontier` in the message files. */
const FRONTIER = ["hallucination-factuality", "uncertainty-calibration", "overreliance"] as const;

export function ChapterView() {
  const { mark } = useTries(CHAPTER);
  const m = useMessages(MESSAGES);
  return (
    <ChapterSteps>
      <ChapterHeader id={CHAPTER} lede={m.lede} />

      <Section id="spot" kicker={m.spot.kicker} title={m.spot.title}>
        <Prose><p><Rich text={m.spot.intro} /></p></Prose>
        <Quiz onDone={() => mark("quiz")} />
      </Section>

      <Section id="why" kicker={m.why.kicker} title={m.why.title}>
        <Prose>
          <p><Rich text={m.why.intro} /></p>
        </Prose>
        <FactMachine onFalse={() => mark("false-fact")} />
        <Prose>
          <p><Rich text={m.why.after} /></p>
        </Prose>
      </Section>

      <Section id="catch" kicker={m.catch.kicker} title={m.catch.title}>
        <Checks onAll={() => mark("checks")} />
        <Prose>
          <p><Rich text={m.catch.practice} /></p>
        </Prose>
      </Section>

      <Glossary words={m.glossary.map((g): [string, string] => [g.word, g.meaning])} />

      <Frontier items={FRONTIER.map((id) => ({ id, saw: m.frontier[id] }))} />

      <ChapterEnd id={CHAPTER} />
    </ChapterSteps>
  );
}

function Quiz({ onDone }: { onDone: () => void }) {
  const m = useMessages(MESSAGES).spot;
  const [ans, setAns] = useState<Record<number, boolean>>({});
  const right = REAL.filter((real, i) => i in ans && ans[i] === real).length;
  const answer = (i: number, real: boolean) => {
    const next = { ...ans, [i]: real };
    setAns(next);
    if (Object.keys(next).length === REAL.length) onDone();
  };
  return (
    <div className="stack">
      {REAL.map((real, i) => {
        const c = m.claims[i];
        const a = ans[i];
        const has = i in ans;
        return (
          <div key={i} className={`card stack tight ${has ? (a === real ? "quiz-right" : "quiz-wrong") : ""}`}>
            <p>&ldquo;{c.text}&rdquo;</p>
            {!has ? (
              <div className="row">
                <button className="btn secondary sm" onClick={() => answer(i, true)}>{m.real}</button>
                <button className="btn secondary sm" onClick={() => answer(i, false)}>{m.madeUp}</button>
              </div>
            ) : (
              <p className="small" role="status"><b>{a === real ? m.right : m.notQuite}</b> {c.why}</p>
            )}
          </div>
        );
      })}
      {Object.keys(ans).length === REAL.length && (
        <p className="note info"><strong>{fill(m.score, { right, total: REAL.length })}</strong> {m.scoreNote}</p>
      )}
    </div>
  );
}

function FactMachine({ onFalse }: { onFalse: () => void }) {
  const m = useMessages(MESSAGES).why;
  const common = useCommon();
  const locale = useLocale();
  const model = useMemo(() => train(FACT_TEXT, 2), []);
  const [lines, setLines] = useState<{ text: string; ok: boolean | null }[]>([]);
  const run = () => {
    const ws = generate(model, 40, 1, Math.random);
    const sentences = show(ws).split(/(?<=\.)\s+/).filter((s) => s.endsWith(".")).slice(0, 5);
    const checked = sentences.map((s) => {
      const fact = s.toLowerCase().match(/^(\w+) is the capital of (\w+)\.$/);
      return { text: s, ok: fact ? FACTS[fact[1]] === fact[2] : null };
    });
    setLines(checked);
    if (checked.some((c) => c.ok === false)) onFalse();
  };
  return (
    <div className="card stack">
      <div className="row">
        <button className="btn" onClick={run}>{lines.length ? m.makeMore : m.make}</button>
        <span className="small muted">{m.learned}</span>
      </div>
      {lines.length > 0 && (
        <ul className="checks" aria-live="polite">
          {lines.map((l, i) => (
            <li key={i}>
              <span className={`mark ${l.ok ? "ok" : "no"}`}>{l.ok ? m.true : l.ok === false ? m.false : "?"}</span>
              <span lang="en">{l.text}</span>
            </li>
          ))}
        </ul>
      )}
      {locale !== "en" && <p className="tiny muted">{common.notes.demo}</p>}
    </div>
  );
}

function Checks({ onAll }: { onAll: () => void }) {
  const m = useMessages(MESSAGES).catch;
  const [open, setOpen] = useState<number[]>([]);
  return (
    <ol className="stack tight check-cards">
      {m.checks.map(({ title, body }, i) => {
        const on = open.includes(i);
        return (
          <li key={i} className="card">
            <button className="check-head" aria-expanded={on} onClick={() => {
              const next = on ? open : [...open, i];
              setOpen(on ? open.filter((x) => x !== i) : next);
              if (!on && next.length === m.checks.length) onAll();
            }}>
              <span className="num-dot small-dot" aria-hidden="true">{i + 1}</span>
              <b>{title}</b>
              <span className="muted small" aria-hidden="true">{on ? m.hide : m.how}</span>
            </button>
            {on && <p className="small" style={{ marginTop: 8 }}>{body}</p>}
          </li>
        );
      })}
    </ol>
  );
}
