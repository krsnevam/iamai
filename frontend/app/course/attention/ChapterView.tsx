"use client";

import { useState } from "react";
import { ChapterEnd, ChapterSteps, ChapterHeader, Frontier, Glossary, Prose, Section, useCommon, useTries } from "@/components/Chapter";
import { Rich, useLocale, useMessages } from "@/lib/i18n";
import { fill } from "@/lib/locales";
import en from "@/messages/en/attention.json";
import hi from "@/messages/hi/attention.json";
import kn from "@/messages/kn/attention.json";

const CHAPTER = "attention";
const MESSAGES = { en, hi, kn };

type Variant = { text: string; focus: string; main: Record<string, number> };
type Example = { id: "it-flip" | "bank" | "trophy"; variants: [Variant, Variant] };

// Hand-set weights that show the idea. Real models learn many attention patterns ("heads") at once.
// The sentences stay in English in every language, because the lesson turns on English grammar. Each example's
// title, and each variant's button label, meaning and plain gloss, are in the messages under the same id and order.
const EXAMPLES: Example[] = [
  { id: "it-flip", variants: [
    { text: "The animal didn't cross the street because it was too tired", focus: "it", main: { animal: 0.58, tired: 0.16, street: 0.08 } },
    { text: "The animal didn't cross the street because it was too wide", focus: "it", main: { street: 0.57, wide: 0.17, animal: 0.08 } },
  ] },
  { id: "bank", variants: [
    { text: "I sat on the bank of the river and watched the water", focus: "bank", main: { river: 0.42, water: 0.24, sat: 0.1 } },
    { text: "I paid my money into the bank and asked for a receipt", focus: "bank", main: { money: 0.4, paid: 0.22, receipt: 0.14 } },
  ] },
  { id: "trophy", variants: [
    { text: "The trophy didn't fit in the suitcase because it was too big", focus: "it", main: { trophy: 0.56, big: 0.18, fit: 0.08 } },
    { text: "The trophy didn't fit in the suitcase because it was too small", focus: "it", main: { suitcase: 0.55, small: 0.18, fit: 0.08 } },
  ] },
];

/** The open problems this chapter ends on; what the reader saw of each is in the messages under the same id. */
const FRONTIER = ["mechanistic-interpretability", "faithful-explanations"] as const;
/** Where in the document the fact sits; the names shown are in the messages, in the same order. */
const SPOTS = ["start", "early", "middle", "late", "end"] as const;

export function ChapterView() {
  const { mark } = useTries(CHAPTER);
  const m = useMessages(MESSAGES);
  const common = useCommon();
  const locale = useLocale();
  return (
    <ChapterSteps>
      <ChapterHeader id={CHAPTER} lede={m.lede} />

      <Section id="look" kicker={m.look.kicker} title={m.look.title}>
        <Prose>
          <p><Rich text={m.look.read} /></p>
          <p><Rich text={m.look.try} /></p>
        </Prose>
        {locale !== "en" && <p className="tiny muted">{common.notes.demo}</p>}
        {EXAMPLES.map((ex) => <AttentionView key={ex.id} ex={ex} onBoth={() => mark(ex.id)} />)}
        <p className="tiny muted">{m.look.handSet}</p>
        <Prose>
          <p><Rich text={m.look.shift} /></p>
        </Prose>
      </Section>

      <Section id="long" kicker={m.long.kicker} title={m.long.title}>
        <Prose>
          <p>{m.long.shared}</p>
          <p><Rich text={m.long.try} /></p>
        </Prose>
        <LongText onMax={() => mark("long")} />
        <Prose>
          <p>{m.long.use}</p>
        </Prose>
      </Section>

      <Glossary words={m.glossary.map((g): [string, string] => [g.word, g.meaning])} />

      <Frontier items={FRONTIER.map((id) => ({ id, saw: m.frontier[id] }))} />

      <ChapterEnd id={CHAPTER} />
    </ChapterSteps>
  );
}

function AttentionView({ ex, onBoth }: { ex: Example; onBoth: () => void }) {
  const m = useMessages(MESSAGES);
  const locale = useLocale();
  const text = m.examples[ex.id];
  const [v, setV] = useState(0);
  const [seen, setSeen] = useState([true, false]);
  const cur = ex.variants[v];
  const said = text.variants[v];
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
        <h3>{text.title}</h3>
        <div className="row" role="group" aria-label={m.look.change}>
          {ex.variants.map((x, i) => <button key={x.text} className={`btn sm ${v === i ? "" : "secondary"}`} aria-pressed={v === i} onClick={() => choose(i)}>{text.variants[i].swap}</button>)}
        </div>
      </div>
      <p className="attn" lang="en" aria-label={`${cur.text}. ${said.meaning}.`}>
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
      {/* What the English sentence says, for readers in other languages. */}
      {locale !== "en" && <p className="small muted">{said.gloss}</p>}
      <p className="small"><span className="badge info">{said.meaning}</span></p>
    </div>
  );
}

function LongText({ onMax }: { onMax: () => void }) {
  const m = useMessages(MESSAGES).long;
  const [pages, setPages] = useState(1);
  // Illustrative only: the U-shaped pattern reported by researchers, deepening as the text grows.
  const dip = Math.min(0.35, 0.1 * Math.log2(pages + 1));
  const spots = SPOTS.map((id, i) => {
    const x = i / 4;
    return { id, name: m.spots[i], score: Math.round((0.95 - dip * Math.sin(Math.PI * x) - 0.03 * Math.log2(pages)) * 100) };
  });
  return (
    <div className="card stack">
      <label className="field small">
        <span>{m.length} <b className="num">{pages}</b> {pages > 1 ? m.pages : m.page}</span>
        <input type="range" min={1} max={200} value={pages} onChange={(e) => { const p = Number(e.target.value); setPages(p); if (p >= 200) onMax(); }} />
      </label>
      <div className="lost" role="img" aria-label={fill(m.chartLabel, { list: spots.map((s) => `${s.name} ${s.score}%`).join(", ") })}>
        {spots.map((s) => (
          <div key={s.id} className="lost-col">
            <div className="lost-bar"><i style={{ height: `${s.score}%` }} /></div>
            <span className="num small">{s.score}%</span>
            <span className="tiny muted">{s.name}</span>
          </div>
        ))}
      </div>
      <p className="tiny muted">{m.caption}</p>
    </div>
  );
}
