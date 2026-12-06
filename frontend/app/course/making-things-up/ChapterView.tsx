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

/** One statement at a time, as a card that flips to show the answer; dots along the top keep the score. */
function Quiz({ onDone }: { onDone: () => void }) {
  const m = useMessages(MESSAGES).spot;
  const [ans, setAns] = useState<boolean[]>([]);
  const [at, setAt] = useState(0);
  const done = at >= REAL.length;
  const right = ans.filter((a, i) => a === REAL[i]).length;
  const answered = ans.length > at;
  const answer = (real: boolean) => {
    const next = [...ans.slice(0, at), real];
    setAns(next);
    if (next.length === REAL.length) onDone();
  };
  const c = m.claims[Math.min(at, REAL.length - 1)];
  const ok = ans[at] === REAL[at];
  return (
    <div className="flipgame stack">
      <div className="row between">
        <span className="small muted num">{done ? fill(m.score, { right, total: REAL.length }) : fill(m.card, { i: at + 1, n: REAL.length })}</span>
        <span className="scoredots" aria-hidden="true">
          {REAL.map((real, i) => <i key={i} className={i < ans.length ? (ans[i] === real ? "ok" : "no") : i === at ? "now" : ""} />)}
        </span>
      </div>
      {done ? (
        <div className="note info stack tight" role="status">
          <p className="bigscore num">{right} / {REAL.length}</p>
          <p>{m.scoreNote}</p>
          <div className="row"><button className="btn secondary" onClick={() => { setAns([]); setAt(0); }}>{m.again}</button></div>
        </div>
      ) : (
        <div className={`flip ${answered ? "turned" : ""}`} key={at}>
          <div className="face front card" aria-hidden={answered}>
            <p className="claim">&ldquo;{c.text}&rdquo;</p>
            <div className="row bigchoices">
              <button className="btn secondary" onClick={() => answer(true)} disabled={answered}>{m.real}</button>
              <button className="btn secondary" onClick={() => answer(false)} disabled={answered}>{m.madeUp}</button>
            </div>
          </div>
          <div className={`face back card ${ok ? "quiz-right" : "quiz-wrong"}`} aria-hidden={!answered} role="status">
            {answered && <>
              <p className="verdict"><b>{ok ? m.right : m.notQuite}</b> <span className={`badge ${REAL[at] ? "ok" : "bad"}`}>{REAL[at] ? m.real : m.madeUp}</span></p>
              <p className="small muted">&ldquo;{c.text}&rdquo;</p>
              <p>{c.why}</p>
              <div className="row"><button className="btn" onClick={() => setAt(at + 1)}>{at === REAL.length - 1 ? m.seeScore : m.next}</button></div>
            </>}
          </div>
        </div>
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
