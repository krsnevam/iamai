"use client";

import { useState } from "react";
import { ChapterEnd, ChapterHeader, Frontier, Glossary, Prose, Section, useTries } from "@/components/Chapter";

const CHAPTER = "words-as-numbers";

export function ChapterView() {
  const { mark } = useTries(CHAPTER);
  return (
    <article className="chapter stack loose">
      <ChapterHeader id={CHAPTER} lede={<>
        A computer can only do sums. So before any AI can read a single word, the word has to become numbers. How that is done
        explains a lot: why AI is better in English, why it struggles to count letters, and how it can tell that a puppy is like a dog.
      </>} />

      <Section id="pieces" kicker="1 · Chopping text into pieces" title="Text becomes pieces">
        <Prose>
          <p>
            First, text is chopped into pieces called <b>tokens</b>. Common words stay whole. Rarer words are split into parts the model
            has seen before, like <i>un · believ · ably</i>. Each piece gets a number, and from then on the model only ever sees the numbers.
          </p>
          <p><b>Try it: type something.</b> Then try a sentence in another language, such as <i>Habari ya asubuhi, rafiki yangu</i>.</p>
        </Prose>
        <Tokenizer onCostly={() => mark("other-language")} />
        <Prose>
          <p>
            Our chopper uses a small built-in list of English pieces. Real ones learn tens of thousands of pieces from huge amounts of text,
            but the effect is the same. Text in languages that are rare online gets cut into many more pieces, so it costs more, fits less
            into the model&apos;s memory, and the model has seen far less of it. It also explains a famous blind spot: asked how many
            r&apos;s are in &ldquo;strawberry&rdquo;, a model sees pieces like <i>straw · berry</i>, not letters.
          </p>
        </Prose>
      </Section>

      <Section id="map" kicker="2 · Meaning as a place" title="A map of meanings">
        <Prose>
          <p>
            A number on its own says nothing about meaning. So each piece is also given a <b>place on a map</b>. Words used in similar
            sentences end up close together. Nobody draws this map by hand; the model works it out while learning to predict text,
            because &ldquo;puppy&rdquo; and &ldquo;dog&rdquo; turn up in the same kinds of sentences.
          </p>
          <p><b>Try it: click a word to see its nearest neighbours.</b> Try three different words.</p>
        </Prose>
        <MeaningMap onExplored={(n) => n >= 3 && mark("neighbours")} />
        <Prose>
          <p>
            Real maps have hundreds or thousands of directions, not two, so words can be close in one sense (both animals) and far in
            another (wild or tame). We have flattened it to two so you can see it. These places are called <b>embeddings</b>.
          </p>
        </Prose>
      </Section>

      <Section id="sums" kicker="3 · Directions mean something" title="Doing sums with words">
        <Prose>
          <p>
            Because words are places, you can do sums with them. Moving from <i>man</i> to <i>woman</i> is a direction on the map. Start at
            <i> king</i>, move the same way, and you land on <i>queen</i>. Here is a tiny map with just four directions, each with a name, so you
            can see why it works.
          </p>
          <p><b>Try it: work out king − man + woman.</b> Then look for a sum that lands where no word exists.</p>
        </Prose>
        <WordSums onResult={(a, b, c, exact) => {
          if (a === "king" && b === "man" && c === "woman") mark("arithmetic");
          if (!exact) mark("hole");
        }} />
        <Prose>
          <p>
            The same trick shows a problem. The map is learned from what people wrote, so it absorbs their habits. A well-known 2016
            study found that in a widely used map, <i>computer programmer − man + woman</i> landed near <i>homemaker</i>. Nobody wrote that
            rule in. It came from the text.
          </p>
        </Prose>
      </Section>

      <Glossary words={[
        ["Token", "A piece of text, a whole word or part of one. Models read and write tokens, not letters."],
        ["Embedding", "A word’s place on the meaning map: a list of numbers."],
        ["Direction", "A way of moving on the map that means something, like from male to female."],
      ]} />

      <Frontier items={[
        { id: "low-resource-languages", saw: "Your sentence in another language broke into far more pieces. Most of the world’s 7,000 languages have little text online, so models know them less well and charge more to use them." },
        { id: "cultural-bias", saw: "The map learns from what people wrote, habits included. Whose writing fills the training data decides whose view of the world the model takes as normal." },
      ]} />

      <ChapterEnd id={CHAPTER} />
    </article>
  );
}

/* ------------------------------------------------------------------ tokenizer */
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
  for (const raw of text.match(/[\p{L}\p{N}']+|[^\s\p{L}\p{N}]/gu) ?? []) {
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
  const words = (text.match(/[\p{L}\p{N}']+/gu) ?? []).length;
  const ratio = words ? toks.filter((t) => /[\p{L}\p{N}]/u.test(t)).length / words : 0;
  return (
    <div className="card stack">
      <label className="field">
        <span className="label">Your text</span>
        <textarea rows={2} value={text} onChange={(e) => {
          setText(e.target.value);
          const t = tokenize(e.target.value), w = (e.target.value.match(/[\p{L}\p{N}']+/gu) ?? []).length;
          if (w >= 3 && t.filter((x) => /[\p{L}\p{N}]/u.test(x)).length / w >= 1.8) onCostly();
        }} />
      </label>
      <div className="tokens" aria-label="The pieces">
        {toks.map((t, i) => <span key={i} className={`tok t${i % 4}`}>{t}<small>{pieceId(t)}</small></span>)}
      </div>
      <p className="small muted num">
        {words} word{words === 1 ? "" : "s"} → {toks.length} pieces
        {words > 0 && <> · {ratio.toFixed(1)} pieces per word{ratio >= 1.8 ? ": expensive" : ratio <= 1.2 ? ": cheap" : ""}</>}
      </p>
    </div>
  );
}

/* ------------------------------------------------------------------ meaning map */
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
  const at = MAP.find((m) => m[0] === sel);
  const near = at ? MAP.filter((m) => m !== at).map((m) => ({ m, d: Math.hypot(m[1] - at[1], m[2] - at[2]) })).sort((a, b) => a.d - b.d).slice(0, 3) : [];
  const pick = (w: string) => {
    setSel(w);
    const next = seen.includes(w) ? seen : [...seen, w];
    setSeen(next);
    onExplored(next.length);
  };
  return (
    <div className="card stack">
      <svg viewBox="0 0 100 100" className="meaning-map" role="group" aria-label="Map of word meanings">
        {at && near.map(({ m }) => <line key={m[0]} x1={at[1]} y1={at[2]} x2={m[1]} y2={m[2]} className="near-line" />)}
        {MAP.map(([w, x, y]) => {
          const on = w === sel, isNear = near.some((n) => n.m[0] === w);
          return (
            <g key={w} className={`word ${on ? "on" : ""} ${isNear ? "near" : ""}`} transform={`translate(${x} ${y})`}
               tabIndex={0} role="button" aria-pressed={on} aria-label={w}
               onClick={() => pick(w)} onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && (e.preventDefault(), pick(w))}>
              <circle r={on ? 1.6 : 1.1} />
              <text y={-2.2} textAnchor="middle">{w}</text>
            </g>
          );
        })}
      </svg>
      <p className="small" aria-live="polite">
        {at ? <>Closest to <b>{at[0]}</b>: {near.map(({ m, d }, i) => <span key={m[0]}>{i ? ", " : ""}<b>{m[0]}</b> <span className="muted num">({d.toFixed(0)} apart)</span></span>)}</>
            : <span className="muted">Click any word.</span>}
      </p>
    </div>
  );
}

/* ------------------------------------------------------------------ word sums */
const DIMS = ["royal", "female", "grown-up", "horse"];
const VEC: Record<string, number[]> = {
  king: [1, 0, 1, 0], queen: [1, 1, 1, 0], man: [0, 0, 1, 0], woman: [0, 1, 1, 0], boy: [0, 0, 0, 0], girl: [0, 1, 0, 0],
  prince: [1, 0, 0, 0], princess: [1, 1, 0, 0], stallion: [0, 0, 1, 1], mare: [0, 1, 1, 1], colt: [0, 0, 0, 1], filly: [0, 1, 0, 1],
};
const NAMES = Object.keys(VEC);

function VecRow({ name, v }: { name: string; v: number[] }) {
  return (
    <tr>
      <th scope="row">{name}</th>
      {v.map((x, i) => <td key={i}><span className={`cell ${x > 0 ? "pos" : x < 0 ? "neg" : ""}`}>{x}</span></td>)}
    </tr>
  );
}

function WordSums({ onResult }: { onResult: (a: string, b: string, c: string, exact: boolean) => void }) {
  const [a, setA] = useState("king"), [b, setB] = useState("man"), [c, setC] = useState("girl");
  const r = VEC[a].map((x, i) => x - VEC[b][i] + VEC[c][i]);
  const ranked = NAMES.map((n) => ({ n, d: Math.hypot(...VEC[n].map((x, i) => x - r[i])) })).sort((p, q) => p.d - q.d);
  const exact = ranked[0].d === 0;
  const change = (set: (v: string) => void, which: 0 | 1 | 2) => (e: React.ChangeEvent<HTMLSelectElement>) => {
    set(e.target.value);
    const [na, nb, nc] = [which === 0 ? e.target.value : a, which === 1 ? e.target.value : b, which === 2 ? e.target.value : c];
    const rr = VEC[na].map((x, i) => x - VEC[nb][i] + VEC[nc][i]);
    onResult(na, nb, nc, NAMES.some((n) => VEC[n].every((x, i) => x === rr[i])));
  };
  const sel = (v: string, on: ReturnType<typeof change>, label: string) => (
    <select value={v} onChange={on} aria-label={label}>{NAMES.map((n) => <option key={n}>{n}</option>)}</select>
  );
  return (
    <div className="card stack">
      <div className="row sums">
        {sel(a, change(setA, 0), "Start at")} <b aria-hidden="true">−</b> {sel(b, change(setB, 1), "minus")} <b aria-hidden="true">+</b>{" "}
        {sel(c, change(setC, 2), "plus")} <b aria-hidden="true">=</b>
        <span className={`badge ${exact ? "ok" : "warn"}`} aria-live="polite">{exact ? ranked[0].n : `no word here (nearest: ${ranked[0].n})`}</span>
      </div>
      <div className="table-wrap">
        <table className="table vec-table">
          <thead><tr><th>word</th>{DIMS.map((d) => <th key={d}>{d}</th>)}</tr></thead>
          <tbody>
            <VecRow name={a} v={VEC[a]} />
            <VecRow name={`− ${b}`} v={VEC[b].map((x) => -x)} />
            <VecRow name={`+ ${c}`} v={VEC[c]} />
            <VecRow name="= result" v={r} />
          </tbody>
        </table>
      </div>
      {!exact && <p className="small muted">The sum points somewhere no word in this little map lives. Real maps have holes like this too, and models still have to say something there.</p>}
    </div>
  );
}
