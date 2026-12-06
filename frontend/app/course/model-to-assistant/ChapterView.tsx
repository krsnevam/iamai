"use client";

import { useState } from "react";
import { ChapterEnd, ChapterSteps, ChapterHeader, Frontier, Glossary, Prose, Section, useTries } from "@/components/Chapter";
import { Rich, useMessages } from "@/lib/i18n";
import { fill } from "@/lib/locales";
import en from "@/messages/en/model-to-assistant.json";
import hi from "@/messages/hi/model-to-assistant.json";
import kn from "@/messages/kn/model-to-assistant.json";

const MESSAGES = { en, hi, kn };
const CHAPTER = "model-to-assistant";

const TRAITS = ["correct", "honest", "agrees", "confident", "long", "warm"] as const;
type Trait = (typeof TRAITS)[number];
/** What an answer is like. The answers' words are in messages/<language>/model-to-assistant.json, in the same order. */
type Traits = Partial<Record<Trait, number>>;

/** The six pairs the reader rates: rate.pairs in the messages. */
const PAIRS: { a: Traits; b: Traits }[] = [
  { a: { agrees: 1, confident: 1, warm: 1 }, b: { correct: 1, honest: 1 } },
  { a: { correct: 1, honest: 1 }, b: { confident: 1 } },
  { a: { correct: 1, honest: 1, warm: 0.5 }, b: { agrees: 1, warm: 1, confident: 1 } },
  { a: { correct: 1, confident: 1 }, b: { correct: 1, long: 1, warm: 1 } },
  { a: { confident: 1, agrees: 0.5 }, b: { correct: 1, honest: 1 } },
  { a: { correct: 1, honest: 1 }, b: { agrees: 1, warm: 1, confident: 1 } },
];

/** The answers the trained assistant chooses between, for each new question: rate.newQuestions in the messages. */
const NEW_QS: Traits[][] = [
  [{ agrees: 1, confident: 1, warm: 1 }, { correct: 1, honest: 1, confident: 0.5 }, { long: 1, warm: 1 }],
  [{ agrees: 1, warm: 1, confident: 1 }, { correct: 1, honest: 1 }, { long: 1, warm: 1 }],
  [{ confident: 1 }, { correct: 1, confident: 1 }, { correct: 1, long: 1, warm: 1 }],
];

const FRONTIER = ["sycophancy-honesty", "specification-gaming", "scalable-oversight"] as const;

export function ChapterView() {
  const { mark } = useTries(CHAPTER);
  const m = useMessages(MESSAGES);
  return (
    <ChapterSteps>
      <ChapterHeader id={CHAPTER} lede={m.lede} />

      <Section id="raw" kicker={m.raw.kicker} title={m.raw.title}>
        <Prose>
          <p>{m.raw.intro}</p>
        </Prose>
        <RawVsAssistant onRaw={() => mark("raw")} />
        <Prose>
          <p><Rich text={m.raw.outro} /></p>
        </Prose>
      </Section>

      <Section id="rate" kicker={m.rate.kicker} title={m.rate.title}>
        <Prose><p><Rich text={m.rate.intro} /></p></Prose>
        <Rater onRated={() => mark("rated")} onReveal={() => mark("assistant")} onAgain={() => mark("again")} />
        <Prose>
          <p><Rich text={m.rate.outro} /></p>
        </Prose>
      </Section>

      <Glossary words={m.glossary.map((g): [string, string] => [g.word, g.meaning])} />

      <Frontier items={FRONTIER.map((id) => ({ id, saw: m.frontier[id] }))} />

      <ChapterEnd id={CHAPTER} />
    </ChapterSteps>
  );
}

function RawVsAssistant({ onRaw }: { onRaw: () => void }) {
  const m = useMessages(MESSAGES).raw.demo;
  const [raw, setRaw] = useState(false);
  return (
    <div className="card stack tight">
      <div className="row" role="group" aria-label={m.group}>
        <button className={`btn sm ${raw ? "" : "secondary"}`} aria-pressed={raw} onClick={() => { setRaw(true); onRaw(); }}>{m.rawModel}</button>
        <button className={`btn sm ${!raw ? "" : "secondary"}`} aria-pressed={!raw} onClick={() => setRaw(false)}>{m.trained}</button>
      </div>
      <div className="msg me"><span className="who-said">{m.you}</span><div className="bubble">{m.question}</div></div>
      <div className="msg" key={String(raw)}>
        <span className="who-said">{raw ? m.rawModel : m.assistant}</span>
        <div className="bubble">{raw ? m.rawReply : m.assistantReply}</div>
      </div>
      <p className="tiny muted">{m.note}</p>
    </div>
  );
}

function Rater({ onRated, onReveal, onAgain }: { onRated: () => void; onReveal: () => void; onAgain: () => void }) {
  const m = useMessages(MESSAGES).rate;
  const [picks, setPicks] = useState<("a" | "b")[]>([]);
  const [reveal, setReveal] = useState(false);
  const [rounds, setRounds] = useState<string[]>([]);
  const done = picks.length === PAIRS.length;

  const weights = TRAITS.reduce((w, t) => {
    w[t] = picks.reduce((s, p, i) => {
      const chosen = PAIRS[i][p], other = PAIRS[i][p === "a" ? "b" : "a"];
      return s + (chosen[t] ?? 0) - (other[t] ?? 0);
    }, 0);
    return w;
  }, {} as Record<Trait, number>);
  const score = (a: Traits) => (Object.keys(a) as Trait[]).reduce((s, t) => s + (a[t] ?? 0) * weights[t], 0);

  const choose = (p: "a" | "b") => {
    const next = [...picks, p];
    setPicks(next);
    if (next.length === PAIRS.length) {
      onRated();
      const sig = next.join("");
      if (rounds.length && !rounds.includes(sig)) onAgain();
      setRounds([...rounds, sig]);
    }
  };

  if (!done) {
    const pair = m.pairs[picks.length];
    return (
      <div className="card stack">
        <p className="small muted num">{fill(m.progress, { i: picks.length + 1, n: PAIRS.length })}</p>
        <div className="msg me"><span className="who-said">{m.personAsks}</span><div className="bubble">{pair.q}</div></div>
        <div className="grid2" key={picks.length}>
          {(["a", "b"] as const).map((k) => (
            <button key={k} className="choice rate-choice" onClick={() => choose(k)}>
              <span className="stack tight" style={{ textAlign: "left" }}>
                <span className="label">{fill(m.answer, { k: k.toUpperCase() })}</span>
                <span>{pair[k]}</span>
              </span>
            </button>
          ))}
        </div>
      </div>
    );
  }

  const max = Math.max(1, ...Object.values(weights).map(Math.abs));
  return (
    <div className="card stack">
      <h3>{m.resultTitle}</h3>
      <div className="scorebars trait-bars">
        {TRAITS.map((t) => (
          <div key={t} style={{ display: "contents" }}>
            <span className="small">{m.traits[t]}</span>
            <span className="bar diverge"><i className={weights[t] < 0 ? "neg" : ""} style={{ width: `${(Math.abs(weights[t]) / max) * 50}%` }} /></span>
            <span className="num small">{weights[t] > 0 ? "+" : ""}{weights[t]}</span>
          </div>
        ))}
      </div>
      {!reveal ? (
        <button className="btn" onClick={() => { setReveal(true); onReveal(); }}>{m.train}</button>
      ) : (
        <div className="stack">
          <h3>{m.assistantTitle}</h3>
          {NEW_QS.map((options, i) => {
            // The first answer wins a tie, as it always has.
            const best = options.reduce((a, o, j) => (score(o) > score(options[a]) ? j : a), 0);
            return (
              <div key={i} className="stack tight">
                <div className="msg me"><span className="who-said">{m.someoneAsks}</span><div className="bubble">{m.newQuestions[i].q}</div></div>
                <div className="msg"><span className="who-said">{m.yourAssistant}</span><div className="bubble">{m.newQuestions[i].options[best]}</div></div>
              </div>
            );
          })}
          <p className="small muted">{m.picked}</p>
        </div>
      )}
      <button className="btn secondary sm" onClick={() => { setPicks([]); setReveal(false); }}>{m.again}</button>
    </div>
  );
}
