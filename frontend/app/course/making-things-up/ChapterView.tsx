"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { ChapterEnd, ChapterHeader, Frontier, Glossary, Prose, Section, useTries } from "@/components/Chapter";
import { generate, show, train } from "@/lib/ngram";

const CHAPTER = "making-things-up";

const CLAIMS: { text: string; real: boolean; why: string }[] = [
  { text: "Octopuses have three hearts.", real: true, why: "True. Two pump blood through the gills, one through the rest of the body." },
  { text: "Albert Einstein failed maths at school.", real: false, why: "A popular myth. His school records show he was excellent at maths. Because it is repeated so often online, models repeat it too." },
  { text: "A 2019 Stanford study found that coffee drinkers live 7.3 years longer.", real: false, why: "Invented. The precise number and the famous university make it sound real. Precise-sounding details are a warning sign, not proof." },
  { text: "The Eiffel Tower grows about 15 centimetres taller in summer.", real: true, why: "True. The iron expands in the heat." },
  { text: "The Great Wall of China is visible from the Moon with the naked eye.", real: false, why: "A myth. It is far too narrow; it is hard to see with the naked eye even from low orbit." },
  { text: "Honey found in ancient Egyptian tombs was still edible.", real: true, why: "True. Honey’s low water content and acidity keep bacteria out." },
];

const FACTS: Record<string, string> = {
  paris: "france", rome: "italy", madrid: "spain", berlin: "germany", lisbon: "portugal",
  vienna: "austria", cairo: "egypt", nairobi: "kenya", ottawa: "canada", canberra: "australia",
};
const FACT_TEXT = Object.entries(FACTS).map(([c, k]) => `${c} is the capital of ${k}.`).join(" ");

const CHECKS: [string, string][] = [
  ["Be suspicious of precise details", "Names, numbers, dates, quotes and references are exactly what models invent most convincingly. Check those first."],
  ["Ask for the source, then open it", "A link or a paper title can be made up too. Open it and find the claim yourself before you rely on it."],
  ["Ask again in a new chat", "Ask the same question fresh, or reworded. If the answers disagree, the model is guessing."],
  ["Give it the material", "Paste the document, letter or web page and say “answer only from this”. Models invent far less when the answer is in front of them."],
  ["Go to a person for high stakes", "For health, money, legal or safety decisions, use the AI to understand and prepare questions, then confirm with a qualified person."],
];

export function ChapterView() {
  const { mark } = useTries(CHAPTER);
  return (
    <article className="chapter stack loose">
      <ChapterHeader id={CHAPTER} lede={<>
        AI assistants sometimes state things that are false, calmly and in perfect sentences: fake quotes, invented studies, wrong dates.
        After the last five chapters you already know why. This chapter puts it together and shows you how to catch it.
      </>} />

      <Section id="spot" kicker="1 · Can you tell?" title="Real or made up?">
        <Prose><p><b>Try it: for each statement, decide whether it is real or made up.</b> All of them are the kind of thing an assistant might say.</p></Prose>
        <Quiz onDone={() => mark("quiz")} />
      </Section>

      <Section id="why" kicker="2 · Where it comes from" title="Fluent is not the same as true">
        <Prose>
          <p>
            Here is the word guesser from chapter 3, trained on ten true sentences about capital cities, such as &ldquo;Paris is the capital of
            France&rdquo;. Each word it picks fits perfectly after the previous two. <b>Try it: make it write facts.</b>
          </p>
        </Prose>
        <FactMachine onFalse={() => mark("false-fact")} />
        <Prose>
          <p>
            Nothing in the guesser checks whether a sentence is true. After &ldquo;capital of&rdquo;, every country is a reasonable next word, so it
            picks one. Large models are vastly better, and usually right about capitals, but the same thing happens at the edges of what they know:
            an obscure person, a recent event, a precise statistic. Add what you saw in chapter 1 (a model has no built-in way to say &ldquo;I
            don&apos;t know&rdquo;) and chapter 5 (raters often prefer confident answers), and you have a <b>hallucination</b>: a fluent,
            confident answer that isn&apos;t true.
          </p>
        </Prose>
      </Section>

      <Section id="catch" kicker="3 · What to do" title="Five ways to catch it">
        <Checks onAll={() => mark("checks")} />
        <Prose>
          <p>
            Want practice? In <Link href="/nuance/nuance-hallucination">Break the AI</Link> you can try to get a practice assistant to make
            things up, and learn to spot it.
          </p>
        </Prose>
      </Section>

      <Glossary words={[
        ["Hallucination", "A fluent, confident answer that is false or made up."],
        ["Grounding", "Giving the model the source material and asking it to answer from that only."],
        ["Calibration", "Being exactly as confident as the evidence allows. Models are often not."],
      ]} />

      <Frontier items={[
        { id: "hallucination-factuality", saw: "Your fact machine produced false capitals in perfect sentences. Getting large models to know when they don’t know, and say so, is one of the most active research areas." },
        { id: "uncertainty-calibration", saw: "The made-up study came with a precise number. A model that sounds equally sure about true and false things gives you no signal about which to check." },
        { id: "overreliance", saw: "The better the answers usually are, the less people check them. How to keep people’s judgement sharp while they rely on AI is an open question." },
      ]} />

      <ChapterEnd id={CHAPTER} />
    </article>
  );
}

function Quiz({ onDone }: { onDone: () => void }) {
  const [ans, setAns] = useState<Record<number, boolean>>({});
  const right = CLAIMS.filter((c, i) => i in ans && ans[i] === c.real).length;
  const answer = (i: number, real: boolean) => {
    const next = { ...ans, [i]: real };
    setAns(next);
    if (Object.keys(next).length === CLAIMS.length) onDone();
  };
  return (
    <div className="stack">
      {CLAIMS.map((c, i) => {
        const a = ans[i];
        const has = i in ans;
        return (
          <div key={i} className={`card stack tight ${has ? (a === c.real ? "quiz-right" : "quiz-wrong") : ""}`}>
            <p>&ldquo;{c.text}&rdquo;</p>
            {!has ? (
              <div className="row">
                <button className="btn secondary sm" onClick={() => answer(i, true)}>Real</button>
                <button className="btn secondary sm" onClick={() => answer(i, false)}>Made up</button>
              </div>
            ) : (
              <p className="small" role="status"><b>{a === c.real ? "Right." : "Not quite."}</b> {c.why}</p>
            )}
          </div>
        );
      })}
      {Object.keys(ans).length === CLAIMS.length && (
        <p className="note info"><strong>You got {right} of {CLAIMS.length}.</strong> If some fooled you, that is the point: they read exactly like the true ones.</p>
      )}
    </div>
  );
}

function FactMachine({ onFalse }: { onFalse: () => void }) {
  const model = useMemo(() => train(FACT_TEXT, 2), []);
  const [lines, setLines] = useState<{ text: string; ok: boolean | null }[]>([]);
  const run = () => {
    const ws = generate(model, 40, 1, Math.random);
    const sentences = show(ws).split(/(?<=\.)\s+/).filter((s) => s.endsWith(".")).slice(0, 5);
    const checked = sentences.map((s) => {
      const m = s.toLowerCase().match(/^(\w+) is the capital of (\w+)\.$/);
      return { text: s, ok: m ? FACTS[m[1]] === m[2] : null };
    });
    setLines(checked);
    if (checked.some((c) => c.ok === false)) onFalse();
  };
  return (
    <div className="card stack">
      <div className="row">
        <button className="btn" onClick={run}>{lines.length ? "Make more facts" : "Make facts"}</button>
        <span className="small muted">Learned from 10 true sentences</span>
      </div>
      {lines.length > 0 && (
        <ul className="checks" aria-live="polite">
          {lines.map((l, i) => (
            <li key={i}>
              <span className={`mark ${l.ok ? "ok" : "no"}`}>{l.ok ? "True" : l.ok === false ? "False" : "?"}</span>
              <span>{l.text}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function Checks({ onAll }: { onAll: () => void }) {
  const [open, setOpen] = useState<number[]>([]);
  return (
    <ol className="stack tight check-cards">
      {CHECKS.map(([title, body], i) => {
        const on = open.includes(i);
        return (
          <li key={title} className="card">
            <button className="check-head" aria-expanded={on} onClick={() => {
              const next = on ? open : [...open, i];
              setOpen(on ? open.filter((x) => x !== i) : next);
              if (!on && next.length === CHECKS.length) onAll();
            }}>
              <span className="num-dot small-dot" aria-hidden="true">{i + 1}</span>
              <b>{title}</b>
              <span className="muted small" aria-hidden="true">{on ? "Hide" : "How"}</span>
            </button>
            {on && <p className="small" style={{ marginTop: 8 }}>{body}</p>}
          </li>
        );
      })}
    </ol>
  );
}
