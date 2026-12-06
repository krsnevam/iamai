"use client";

import { useState } from "react";
import { ChapterEnd, ChapterSteps, ChapterHeader, Frontier, Glossary, Prose, Section, useCommon, useTries } from "@/components/Chapter";
import { Rich, useLocale, useMessages } from "@/lib/i18n";
import { fill } from "@/lib/locales";
import en from "@/messages/en/words-as-numbers.json";
import hi from "@/messages/hi/words-as-numbers.json";
import kn from "@/messages/kn/words-as-numbers.json";

const CHAPTER = "words-as-numbers";
const MESSAGES = { en, hi, kn };
/** The open problems this chapter ends on; what the reader saw of each is in the messages under the same id. */
const FRONTIER = ["low-resource-languages", "cultural-bias"] as const;

export function ChapterView() {
  const { mark } = useTries(CHAPTER);
  const m = useMessages(MESSAGES);
  return (
    <ChapterSteps>
      <ChapterHeader id={CHAPTER} lede={m.lede} />

      <Section id="pieces" kicker={m.pieces.kicker} title={m.pieces.title}>
        <Prose>
          <p><Rich text={m.pieces.intro} /></p>
          <p><Rich text={m.pieces.try} /></p>
        </Prose>
        <Tokenizer onCostly={() => mark("other-language")} />
        <Prose>
          <p><Rich text={m.pieces.after} /></p>
        </Prose>
      </Section>

      <Section id="map" kicker={m.map.kicker} title={m.map.title}>
        <Prose>
          <p><Rich text={m.map.intro} /></p>
          <p><Rich text={m.map.try} /></p>
        </Prose>
        <MeaningMap onExplored={(n) => n >= 3 && mark("neighbours")} />
        <Prose>
          <p><Rich text={m.map.after} /></p>
        </Prose>
      </Section>

      <Section id="sums" kicker={m.sums.kicker} title={m.sums.title}>
        <Prose>
          <p><Rich text={m.sums.intro} /></p>
          <p><Rich text={m.sums.try} /></p>
        </Prose>
        <WordSums onResult={(a, b, c, exact) => {
          if (a === "king" && b === "man" && c === "woman") mark("arithmetic");
          if (!exact) mark("hole");
        }} />
        <Prose>
          <p><Rich text={m.sums.after} /></p>
        </Prose>
      </Section>

      <Glossary words={m.glossary.map((g): [string, string] => [g.word, g.text])} />

      <Frontier items={FRONTIER.map((id) => ({ id, saw: m.frontier[id] }))} />

      <ChapterEnd id={CHAPTER} />
    </ChapterSteps>
  );
}

/* ------------------------------------------------------------------ tokenizer */
// The pieces are English, so the chopper and its opening sentence stay in English in every language.
const VOCAB = new Set(`the a an and or but if of to in on at by for with from as is are was were be been being it its this that these those
i you he she we they me him her us them my your his our their what which who when where why how not no yes do does did done have has had
can could will would should may might must say said get got make made go went see saw know knew think thought take took come came want
use used find give tell work call try ask need feel become leave put mean keep let begin seem help show hear play run move like live
believe hold bring happen write provide sit stand lose pay meet include continue set learn change lead understand watch follow stop create
speak read spend grow open walk win offer remember love consider appear buy wait serve die send expect build stay fall cut reach kill remain
good new first last long great little own other old right big high different small large next early young important few public bad same able
time person year way day thing man woman child world life hand part place case week company system program question government number night
point home water room mother area money story fact month lot study book eye job word business issue side kind head house service friend father
power hour game line end member law car city community name president team minute idea kid body information back parent face others level
office door health art war history party result morning reason research girl guy moment air teacher force education dog cat chat bot answer
model computer machine learn net network data hello good morning my friend very really so just also only then now here there all any some more
most much many each every one two three ten hundred thousand people language english sentence text word count straw berry`.split(/\s+/));
const AFFIX = ["un", "re", "dis", "over", "under", "pre", "non", "anti", "ably", "able", "ible", "ing", "ed", "ly", "ness", "ment", "tion",
  "sion", "er", "est", "ful", "less", "ous", "ive", "al", "ity", "ize", "ise", "es", "believ", "quest", "sent", "hap", "pen"];
const PIECES = new Set([...VOCAB, ...AFFIX]);
const LONGEST = Math.max(...[...PIECES].map((p) => p.length));

/** Greedy longest match against known pieces, like a (very) small real tokenizer. Unknown stretches become 2-letter scraps. */
function tokenize(text: string): string[] {
  const out: string[] = [];
  for (const raw of text.match(/[\p{L}\p{M}\p{N}']+|[^\s\p{L}\p{M}\p{N}]/gu) ?? []) {
    const w = raw.toLowerCase();
    if (!/\p{L}/u.test(w) || VOCAB.has(w)) { out.push(raw); continue; }
    for (let i = 0; i < w.length;) {
      let len = 0;
      for (let L = Math.min(LONGEST, w.length - i); L >= 2; L--) if (PIECES.has(w.slice(i, i + L))) { len = L; break; }
      if (!len) len = Math.min(2, w.length - i);
      out.push(raw.slice(i, i + len));
      i += len;
    }
  }
  return out;
}

function pieceId(s: string) {
  let h = 2166136261;
  for (const ch of s.toLowerCase()) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return (h >>> 0) % 50000;
}

function Tokenizer({ onCostly }: { onCostly: () => void }) {
  const [text, setText] = useState("Unbelievably, the chatbot answered my question in a sentence.");
  const toks = tokenize(text);
  const words = (text.match(/[\p{L}\p{M}\p{N}']+/gu) ?? []).length;
  const ratio = words ? toks.filter((t) => /[\p{L}\p{M}\p{N}]/u.test(t)).length / words : 0;
  const m = useMessages(MESSAGES);
  const common = useCommon();
  const locale = useLocale();
  // English until the reader types in another script.
  const lang = /[^\p{Script=Latin}\P{L}]/u.test(text) ? undefined : "en";
  return (
    <div className="card stack">
      {locale !== "en" && <p className="tiny muted">{common.notes.demo}</p>}
      <label className="field">
        <span className="label">{m.pieces.yourText}</span>
        <textarea rows={2} value={text} lang={lang} onChange={(e) => {
          setText(e.target.value);
          const t = tokenize(e.target.value), w = (e.target.value.match(/[\p{L}\p{M}\p{N}']+/gu) ?? []).length;
          if (w >= 3 && t.filter((x) => /[\p{L}\p{M}\p{N}]/u.test(x)).length / w >= 1.8) onCostly();
        }} />
      </label>
      <div className="tokens" aria-label={m.pieces.piecesLabel}>
        {toks.map((t, i) => <span key={i} className={`tok t${i % 4}`} lang={lang}>{t}<small>{pieceId(t)}</small></span>)}
      </div>
      <p className="small muted num">
        {fill(words === 1 ? m.pieces.countOne : m.pieces.countMany, { words, pieces: toks.length })}
        {words > 0 && <> · {fill(ratio >= 1.8 ? m.pieces.perWordExpensive : ratio <= 1.2 ? m.pieces.perWordCheap : m.pieces.perWord, { ratio: ratio.toFixed(1) })}</>}
      </p>
    </div>
  );
}

/* ------------------------------------------------------------------ meaning map */
// English words, placed by hand: they stay in English in every language.
const MAP: [string, number, number][] = [
  ["dog", 20, 22], ["puppy", 16, 17], ["cat", 27, 19], ["kitten", 24, 13], ["horse", 31, 29], ["cow", 36, 25], ["lion", 11, 31], ["tiger", 8, 26],
  ["apple", 70, 17], ["banana", 76, 13], ["bread", 65, 25], ["cheese", 72, 26], ["pizza", 80, 21], ["soup", 62, 18],
  ["car", 78, 70], ["bus", 84, 75], ["train", 88, 66], ["bicycle", 72, 77], ["plane", 91, 58], ["boat", 80, 59],
  ["happy", 46, 54], ["joyful", 42, 50], ["calm", 39, 58], ["sad", 53, 62], ["angry", 57, 57], ["afraid", 59, 65],
  ["king", 18, 74], ["queen", 23, 78], ["prince", 13, 70], ["princess", 18, 82], ["man", 30, 69], ["woman", 34, 73],
  ["river", 44, 36], ["mountain", 37, 39], ["beach", 50, 33], ["city", 56, 86], ["village", 47, 89],
];

function MeaningMap({ onExplored }: { onExplored: (n: number) => void }) {
  const [sel, setSel] = useState<string | null>(null);
  const [seen, setSeen] = useState<string[]>([]);
  const m = useMessages(MESSAGES);
  const common = useCommon();
  const locale = useLocale();
  const at = MAP.find((p) => p[0] === sel);
  const near = at ? MAP.filter((p) => p !== at).map((p) => ({ p, d: Math.hypot(p[1] - at[1], p[2] - at[2]) })).sort((a, b) => a.d - b.d).slice(0, 3) : [];
  const pick = (w: string) => {
    setSel(w);
    const next = seen.includes(w) ? seen : [...seen, w];
    setSeen(next);
    onExplored(next.length);
  };
  return (
    <div className="card stack">
      {locale !== "en" && <p className="tiny muted">{common.notes.demo}</p>}
      <svg viewBox="0 0 100 100" className="meaning-map" role="group" aria-label={m.map.label}>
        {at && near.map(({ p }) => <line key={p[0]} x1={at[1]} y1={at[2]} x2={p[1]} y2={p[2]} className="near-line" />)}
        {MAP.map(([w, x, y]) => {
          const on = w === sel, isNear = near.some((n) => n.p[0] === w);
          return (
            <g key={w} className={`word ${on ? "on" : ""} ${isNear ? "near" : ""}`} transform={`translate(${x} ${y})`}
               tabIndex={0} role="button" aria-pressed={on} aria-label={w} lang="en"
               onClick={() => pick(w)} onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && (e.preventDefault(), pick(w))}>
              <circle r={on ? 1.6 : 1.1} />
              <text y={-2.2} textAnchor="middle">{w}</text>
            </g>
          );
        })}
      </svg>
      <p className="small" aria-live="polite">
        {at ? <><Rich text={m.map.closest} vars={{ word: at[0] }} /> {near.map(({ p, d }, i) => <span key={p[0]}>{i ? ", " : ""}<b lang="en">{p[0]}</b> <span className="muted num">{fill(m.map.apart, { d: d.toFixed(0) })}</span></span>)}</>
            : <span className="muted">{m.map.hint}</span>}
      </p>
    </div>
  );
}

/* ------------------------------------------------------------------ word sums */
// English words; the four numbers of each follow the directions named in the messages (sums.dims), in that order.
const VEC: Record<string, number[]> = {
  king: [1, 0, 1, 0], queen: [1, 1, 1, 0], man: [0, 0, 1, 0], woman: [0, 1, 1, 0], boy: [0, 0, 0, 0], girl: [0, 1, 0, 0],
  prince: [1, 0, 0, 0], princess: [1, 1, 0, 0], stallion: [0, 0, 1, 1], mare: [0, 1, 1, 1], colt: [0, 0, 0, 1], filly: [0, 1, 0, 1],
};
const NAMES = Object.keys(VEC);

function VecRow({ name, v, lang }: { name: string; v: number[]; lang?: string }) {
  return (
    <tr>
      <th scope="row" lang={lang}>{name}</th>
      {v.map((x, i) => <td key={i}><span className={`cell ${x > 0 ? "pos" : x < 0 ? "neg" : ""}`}>{x}</span></td>)}
    </tr>
  );
}

function WordSums({ onResult }: { onResult: (a: string, b: string, c: string, exact: boolean) => void }) {
  const [a, setA] = useState("king"), [b, setB] = useState("man"), [c, setC] = useState("girl");
  const r = VEC[a].map((x, i) => x - VEC[b][i] + VEC[c][i]);
  const ranked = NAMES.map((n) => ({ n, d: Math.hypot(...VEC[n].map((x, i) => x - r[i])) })).sort((p, q) => p.d - q.d);
  const exact = ranked[0].d === 0;
  const m = useMessages(MESSAGES);
  const common = useCommon();
  const locale = useLocale();
  const change = (set: (v: string) => void, which: 0 | 1 | 2) => (e: React.ChangeEvent<HTMLSelectElement>) => {
    set(e.target.value);
    const [na, nb, nc] = [which === 0 ? e.target.value : a, which === 1 ? e.target.value : b, which === 2 ? e.target.value : c];
    const rr = VEC[na].map((x, i) => x - VEC[nb][i] + VEC[nc][i]);
    onResult(na, nb, nc, NAMES.some((n) => VEC[n].every((x, i) => x === rr[i])));
  };
  const sel = (v: string, on: ReturnType<typeof change>, label: string) => (
    <select value={v} onChange={on} aria-label={label}>{NAMES.map((n) => <option key={n} lang="en">{n}</option>)}</select>
  );
  return (
    <div className="card stack">
      {locale !== "en" && <p className="tiny muted">{common.notes.demo}</p>}
      <div className="row sums">
        {sel(a, change(setA, 0), m.sums.startAt)} <b aria-hidden="true">−</b> {sel(b, change(setB, 1), m.sums.minus)} <b aria-hidden="true">+</b>{" "}
        {sel(c, change(setC, 2), m.sums.plus)} <b aria-hidden="true">=</b>
        <span className={`badge ${exact ? "ok" : "warn"}`} aria-live="polite" lang={exact ? "en" : undefined}>{exact ? ranked[0].n : fill(m.sums.noWord, { word: ranked[0].n })}</span>
      </div>
      <div className="table-wrap">
        <table className="table vec-table">
          <thead><tr><th>{m.sums.word}</th>{m.sums.dims.map((d) => <th key={d}>{d}</th>)}</tr></thead>
          <tbody>
            <VecRow name={a} v={VEC[a]} lang="en" />
            <VecRow name={`− ${b}`} v={VEC[b].map((x) => -x)} lang="en" />
            <VecRow name={`+ ${c}`} v={VEC[c]} lang="en" />
            <VecRow name={m.sums.result} v={r} />
          </tbody>
        </table>
      </div>
      {!exact && <p className="small muted">{m.sums.hole}</p>}
    </div>
  );
}
