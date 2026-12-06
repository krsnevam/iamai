"use client";

import { useState } from "react";
import { ChapterEnd, ChapterHeader, Frontier, Glossary, Prose, Section, useTries } from "@/components/Chapter";

const CHAPTER = "attention";

type Variant = { swap: string; text: string; focus: string; main: Record<string, number>; meaning: string };
type Example = { id: "it-flip" | "bank" | "trophy"; title: string; variants: [Variant, Variant] };

// Hand-set weights that show the idea. Real models learn many attention patterns ("heads") at once.
const EXAMPLES: Example[] = [
  { id: "it-flip", title: "What is “it”?", variants: [
    { swap: "too tired", text: "The animal didn't cross the street because it was too tired", focus: "it", main: { animal: 0.58, tired: 0.16, street: 0.08 }, meaning: "“it” = the animal" },
    { swap: "too wide", text: "The animal didn't cross the street because it was too wide", focus: "it", main: { street: 0.57, wide: 0.17, animal: 0.08 }, meaning: "“it” = the street" },
  ] },
  { id: "bank", title: "Which bank?", variants: [
    { swap: "…of the river", text: "I sat on the bank of the river and watched the water", focus: "bank", main: { river: 0.42, water: 0.24, sat: 0.1 }, meaning: "bank = the side of a river" },
    { swap: "…my money", text: "I paid my money into the bank and asked for a receipt", focus: "bank", main: { money: 0.4, paid: 0.22, receipt: 0.14 }, meaning: "bank = a place for money" },
  ] },
  { id: "trophy", title: "The trophy and the suitcase", variants: [
    { swap: "too big", text: "The trophy didn't fit in the suitcase because it was too big", focus: "it", main: { trophy: 0.56, big: 0.18, fit: 0.08 }, meaning: "“it” = the trophy" },
    { swap: "too small", text: "The trophy didn't fit in the suitcase because it was too small", focus: "it", main: { suitcase: 0.55, small: 0.18, fit: 0.08 }, meaning: "“it” = the suitcase" },
  ] },
];

export function ChapterView() {
  const { mark } = useTries(CHAPTER);
  return (
    <article className="chapter stack loose">
      <ChapterHeader id={CHAPTER} lede={<>
        Words change meaning depending on the words around them. The idea that made today&apos;s AI possible, called attention, is a way
        for every word to look at the others and decide which ones matter for it.
      </>} />

      <Section id="look" kicker="1 · Looking around" title="Which words matter?">
        <Prose>
          <p>
            Read: &ldquo;The animal didn&apos;t cross the street because it was too tired.&rdquo; You know at once that <i>it</i> is the
            animal. Change one word, &ldquo;too wide&rdquo;, and <i>it</i> becomes the street. Older systems read one word at a time and
            often lost track. Attention lets each word ask every other word &ldquo;are you relevant to me?&rdquo; and mix in the answers.
          </p>
          <p><b>Try it: switch the one word that changes, and watch where the highlighted word looks.</b> Darker means more attention.</p>
        </Prose>
        {EXAMPLES.map((ex) => <AttentionView key={ex.id} ex={ex} onBoth={() => mark(ex.id)} />)}
        <p className="tiny muted">We set these numbers by hand to show the idea clearly. A real model works them out itself, and has dozens of these patterns running side by side in every layer.</p>
        <Prose>
          <p>
            After looking, each word&apos;s place on the meaning map from chapter 2 shifts towards what it attended to. <i>Bank</i> next to
            <i> river</i> moves towards &ldquo;riverside&rdquo;; next to <i>money</i>, towards &ldquo;finance&rdquo;. Stack dozens of these
            looking-and-shifting layers and you get a <b>transformer</b>, the T in ChatGPT.
          </p>
        </Prose>
      </Section>

      <Section id="long" kicker="2 · Very long texts" title="Lost in the middle">
        <Prose>
          <p>
            Attention is shared out. The longer the text, the more words compete for it. Researchers found that models use facts at the
            start and end of a long text well, but often miss facts buried in the middle.
          </p>
          <p><b>Try it: make the document longer and see how well a fact in each position gets used.</b></p>
        </Prose>
        <LongText onMax={() => mark("long")} />
        <Prose>
          <p>
            This is useful when you use an assistant. Put the most important instruction at the start or the end of your message, not in
            the middle of a long paste, and start a fresh conversation when a chat has gone on for a long time. There&apos;s more on this in
            chapter 7.
          </p>
        </Prose>
      </Section>

      <Glossary words={[
        ["Attention", "Each word scores how relevant every other word is, then takes in more of the relevant ones."],
        ["Transformer", "A network built from many layers of attention. Almost every modern language model is one."],
        ["Context window", "How much text the model can attend to at once."],
      ]} />

      <Frontier items={[
        { id: "mechanistic-interpretability", saw: "We drew these attention patterns by hand. In a real model there are thousands of them across many layers, and working out what each one does, and how they combine into an answer, is an open research field." },
        { id: "faithful-explanations", saw: "Where a model “looks” is not the same as why it answered. When a model explains its reasoning, that explanation may not match what actually happened inside it." },
      ]} />

      <ChapterEnd id={CHAPTER} />
    </article>
  );
}

function AttentionView({ ex, onBoth }: { ex: Example; onBoth: () => void }) {
  const [v, setV] = useState(0);
  const [seen, setSeen] = useState([true, false]);
  const cur = ex.variants[v];
  const toks = cur.text.split(" ");
  const fi = toks.indexOf(cur.focus);
  const others = toks.filter((t, i) => i !== fi && !(t in cur.main));
  const rest = (1 - Object.values(cur.main).reduce((a, b) => a + b, 0)) / Math.max(1, others.length);
  const weight = (t: string, i: number) => (i === fi ? 0 : cur.main[t] ?? rest);
  const choose = (i: number) => {
    setV(i);
    const s = seen.map((x, j) => x || j === i);
    setSeen(s);
    if (s.every(Boolean)) onBoth();
  };
  return (
    <div className="card stack tight">
      <div className="row between">
        <h3>{ex.title}</h3>
        <div className="row" role="group" aria-label="Change one word">
          {ex.variants.map((x, i) => <button key={x.swap} className={`btn sm ${v === i ? "" : "secondary"}`} aria-pressed={v === i} onClick={() => choose(i)}>{x.swap}</button>)}
        </div>
      </div>
      <p className="attn" aria-label={`${cur.text}. ${cur.meaning}.`}>
        {toks.map((t, i) => {
          const w = weight(t, i);
          return (
            <span key={i} className={`attn-w ${i === fi ? "focus" : ""}`} style={i === fi ? undefined : { ["--w" as string]: String(Math.min(1, w * 1.7)) }}>
              {t}
              {i !== fi && w >= 0.07 && <small className="num">{Math.round(w * 100)}%</small>}
            </span>
          );
        })}
      </p>
      <p className="small"><span className="badge info">{cur.meaning}</span></p>
    </div>
  );
}

function LongText({ onMax }: { onMax: () => void }) {
  const [pages, setPages] = useState(1);
  // Illustrative only: the U-shaped pattern reported by researchers, deepening as the text grows.
  const dip = Math.min(0.35, 0.1 * Math.log2(pages + 1));
  const spots = ["start", "early", "middle", "late", "end"].map((name, i) => {
    const x = i / 4;
    return { name, score: Math.round((0.95 - dip * Math.sin(Math.PI * x) - 0.03 * Math.log2(pages)) * 100) };
  });
  return (
    <div className="card stack">
      <label className="field small">
        <span>Document length: <b className="num">{pages}</b> page{pages > 1 ? "s" : ""}</span>
        <input type="range" min={1} max={200} value={pages} onChange={(e) => { const p = Number(e.target.value); setPages(p); if (p >= 200) onMax(); }} />
      </label>
      <div className="lost" role="img" aria-label={`How well a fact gets used, by where it sits: ${spots.map((s) => `${s.name} ${s.score}%`).join(", ")}`}>
        {spots.map((s) => (
          <div key={s.name} className="lost-col">
            <div className="lost-bar"><i style={{ height: `${s.score}%` }} /></div>
            <span className="num small">{s.score}%</span>
            <span className="tiny muted">{s.name}</span>
          </div>
        ))}
      </div>
      <p className="tiny muted">How well the model uses one fact, depending on where in the document it sits. Illustrative numbers that follow the pattern found in research; real figures vary a lot by model.</p>
    </div>
  );
}
