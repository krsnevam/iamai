"use client";

/** Simulations for lessons 5 to 10: transformers, scaling, training stages, reinforcement learning, agents, multimodality. */
import { useMemo, useState } from "react";
import { TypedReply } from "@/components/Typed";
import { calm, scale, seeded, Sim, Slide, useFrames } from "./kit";

const W = 400, H = 240, PAD = 28;

/* ---------- 5. Transformers: which words each word looks at */

const WORDS = ["The", "cat", "sat", "on", "the", "mat", "because", "it", "was", "tired"];
/** Hand-set attention for a few words that make the point; the rest look mostly at their neighbours. */
const SET: Record<number, Record<number, number>> = {
  7: { 1: 0.55, 9: 0.18, 5: 0.1, 8: 0.07, 2: 0.05, 6: 0.05 },
  9: { 7: 0.4, 1: 0.32, 8: 0.15, 6: 0.08, 2: 0.05 },
  2: { 1: 0.5, 5: 0.2, 3: 0.15, 0: 0.05, 4: 0.1 },
  5: { 4: 0.35, 3: 0.3, 2: 0.25, 1: 0.1 },
};
const weights = (q: number) => SET[q] ?? Object.fromEntries(WORDS.map((_, k) => [k, k === q ? 0 : Math.exp(-Math.abs(k - q))]).map(([k, v], _, all) => [k, v / all.reduce((s, a) => s + (a[1] as number), 0)]));

export function AttentionArcs() {
  const [q, setQ] = useState(7);
  const w = weights(q);
  // Each box is as wide as its word, so long words never overlap their neighbours.
  const ws = WORDS.map((t) => 12 + t.length * 7.2);
  const gap = (W - ws.reduce((a, b) => a + b, 0)) / (WORDS.length - 1);
  const xs = ws.map((wd, i) => ws.slice(0, i).reduce((a, b) => a + b + gap, 0) + wd / 2);
  const top = Math.max(...Object.values(w));
  return (
    <Sim title="Who is each word looking at?" task="tap a word. The arcs show where it looks to work out its meaning; thicker means more attention. Start with “it”."
         result={<>“{WORDS[q]}” looks most at “{WORDS[Number(Object.entries(w).sort((a, b) => b[1] - a[1])[0][0])]}”. A real model has dozens of these patterns side by side in every layer, all learned, none written by hand.</>}>
      <svg viewBox={`0 0 ${W} 170`} className="sim-svg" role="img" aria-label={`Attention from the word ${WORDS[q]}.`}>
        {Object.entries(w).map(([k, v]) => {
          const a = xs[q], b = xs[Number(k)], mid = (a + b) / 2, lift = 18 + Math.abs(a - b) * 0.45;
          return v > 0.03 && <path key={`${q}-${k}`} d={`M ${a} 118 Q ${mid} ${118 - lift} ${b} 118`} className="arc" style={{ strokeWidth: 1 + (v / top) * 7, opacity: 0.25 + (v / top) * 0.75 }} />;
        })}
        {WORDS.map((t, i) => (
          <g key={i} className={`tok${i === q ? " on" : ""}`} onClick={() => setQ(i)} role="button" tabIndex={0} aria-label={t}
             onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") setQ(i); }}>
            <rect x={xs[i] - ws[i] / 2} y={124} width={ws[i]} height={26} rx={6} />
            <text x={xs[i]} y={141} textAnchor="middle">{t}</text>
            {i !== q && (w[i] ?? 0) > 0.03 && <text x={xs[i]} y={164} textAnchor="middle" className="tick">{Math.round((w[i] ?? 0) * 100)}%</text>}
          </g>
        ))}
      </svg>
    </Sim>
  );
}

/* ---------- 6. Scaling: more compute lowers the loss, but each 10× buys less, and the split matters */

const FLOOR = 1.7;
const loss = (e: number, split: number) => FLOOR + 2.4 * Math.pow(10, -0.16 * (e - 18)) + 0.35 * split * split;

const SUP: Record<string, string> = { "0": "⁰", "1": "¹", "2": "²", "3": "³", "4": "⁴", "5": "⁵", "6": "⁶", "7": "⁷", "8": "⁸", "9": "⁹", ".": "·" };
/** 10 to a power, written the way people read it: 10²⁰. */
const pow10 = (e: number) => "10" + String(e).split("").map((c) => SUP[c] ?? c).join("");

export function ScalingCurve() {
  const [e, setE] = useState(20);
  const [split, setSplit] = useState(0);
  const x = scale(18, 26, PAD + 6, W - 12), y = scale(1.5, 4.6, H - PAD, 12);
  const curve = Array.from({ length: 81 }, (_, i) => 18 + i / 10).map((v) => `${x(v)},${y(loss(v, 0))}`).join(" ");
  const now = loss(e, split), next = loss(e + 1, split);
  const sizeWord = split < -0.5 ? "a big model on too little data" : split > 0.5 ? "a small model on lots of data" : "size and data in balance";
  return (
    <Sim title="Bigger, and the curve" task="drag compute to the right: each notch is 10 times more. Then tip the balance between model size and data."
         result={<>Loss <b className="num">{now.toFixed(2)}</b> · the next 10× would lower it by only <b className="num">{(now - next).toFixed(2)}</b> · {sizeWord}{Math.abs(split) > 0.5 ? ", so you get less for the same compute." : "."}</>}>
      <svg viewBox={`0 0 ${W} ${H}`} className="sim-svg" role="img" aria-label={`Loss against compute. Now ${now.toFixed(2)}.`}>
        <line x1={PAD + 6} y1={H - PAD} x2={W - 10} y2={H - PAD} className="axis" />
        <line x1={PAD + 6} y1={y(FLOOR)} x2={W - 10} y2={y(FLOOR)} className="floor" />
        <text x={W - 12} y={y(FLOOR) - 6} textAnchor="end" className="tick">the floor: what can&apos;t be predicted</text>
        <polyline points={curve} className="curve" />
        {Array.from({ length: 9 }, (_, i) => 18 + i).map((v) => <text key={v} x={x(v)} y={H - PAD + 16} textAnchor="middle" className="tick">{pow10(v)}</text>)}
        <line x1={x(e)} y1={y(loss(e, 0))} x2={x(e)} y2={y(now)} className="res" />
        <circle cx={x(e)} cy={y(now)} r={8} className="ball" />
        <text x={PAD + 10} y={22} className="tick">loss</text>
      </svg>
      <div className="sim-controls">
        <Slide label="Compute (arithmetic operations)" value={e} min={18} max={26} step={0.5} show={pow10(e)} onChange={setE} />
        <Slide label="Spend it on" value={split} min={-1} max={1} step={0.1} show={split < -0.3 ? "mostly model size" : split > 0.3 ? "mostly data" : "both equally"} onChange={setSplit} />
      </div>
    </Sim>
  );
}

/* ---------- 7. Training stages: the same question after each stage */

const STAGES = [
  { name: "Pretraining", what: "Next-word prediction on a huge amount of text.", reply: "How do I make my tea less bitter? How do I make my coffee stronger? How do I make rice less sticky? These are the kitchen questions people search for most, and in this article we…" },
  { name: "+ Instruction tuning", what: "Trained on examples of questions with good answers.", reply: "Use water just off the boil, steep for 2–3 minutes and take the leaves out. Milk or a little sugar also softens bitterness." },
  { name: "+ Preference tuning", what: "People rate answers; it learns what gets rated well.", reply: "Great question! Bitterness usually comes from steeping too long or water that's too hot. Try water just off the boil for 2–3 minutes, and a splash of milk. Would you like tips for a particular tea?" },
];
const PROMPT = "How do I make my tea less bitter?";

export function Stages() {
  const [at, setAt] = useState<number | null>(null);
  const [run, setRun] = useState(0);
  return (
    <Sim title="One model, three stages" task="press each stage in turn and ask the same question."
         result={at === null ? "Pick a stage." : at === 0 ? "It doesn't answer: it continues the text, because that's all pretraining teaches." : at === 1 ? "Now it answers: it has seen thousands of question-and-answer examples." : "Friendlier, and a little more eager to please: what people rated highly, including the flattery."}>
      <div className="pipeline" role="group" aria-label="Training stages">
        {STAGES.map((s, i) => (
          <button key={s.name} className={`stage${at !== null && i <= at ? " done" : ""}${at === i ? " on" : ""}`} aria-pressed={at === i} onClick={() => { setAt(i); setRun((r) => r + 1); }}>
            <b>{s.name}</b><span className="tiny muted">{s.what}</span>
          </button>
        ))}
      </div>
      <div className="cw-win">
        <div className="cw-msgs">
          <div className="cw-msg me">{PROMPT}</div>
          {at !== null && <TypedReply key={run} text={STAGES[at].reply} run={run} label="Writing a reply" />}
        </div>
      </div>
    </Sim>
  );
}

/* ---------- 8. Reinforcement learning: an agent learns a grid from rewards alone */

const N = 5;
const GOAL = 4, PIT = 9, WALLS = new Set([7, 12, 17]);
const START = 20;
const MOVES = [[0, -1], [1, 0], [0, 1], [-1, 0]] as const; // up, right, down, left
const ARROW = ["↑", "→", "↓", "←"];
const move = (s: number, a: number) => {
  const cx = s % N + MOVES[a][0], cy = Math.floor(s / N) + MOVES[a][1];
  if (cx < 0 || cy < 0 || cx >= N || cy >= N) return s;
  const t = cy * N + cx;
  return WALLS.has(t) ? s : t;
};
const reward = (s: number) => (s === GOAL ? 1 : s === PIT ? -1 : -0.04);

export function GridRL() {
  const [Q, setQ] = useState(() => Array.from({ length: N * N }, () => [0, 0, 0, 0]));
  const [episodes, setEpisodes] = useState(0);
  const [explore, setExplore] = useState(0.3);
  const [trail, setTrail] = useState<number[]>([]);
  const [show, setShow] = useState(0);
  const rand = useMemo(() => seeded(3), []);

  function episode(q: number[][]) {
    let s = START;
    const path = [s];
    for (let k = 0; k < 60 && s !== GOAL && s !== PIT; k++) {
      const best = q[s].indexOf(Math.max(...q[s]));
      const a = rand() < explore ? Math.floor(rand() * 4) : best;
      const t = move(s, a), r = reward(t);
      const future = t === GOAL || t === PIT ? 0 : Math.max(...q[t]);
      q[s][a] += 0.5 * (r + 0.9 * future - q[s][a]);
      s = t;
      path.push(s);
    }
    return path;
  }
  const one = () => {
    const q = Q.map((r) => [...r]);
    const p = episode(q);
    setQ(q); setEpisodes((e) => e + 1); setTrail(p); setShow(calm() ? p.length : 1);
  };
  const many = () => {
    const q = Q.map((r) => [...r]);
    let p: number[] = [];
    for (let i = 0; i < 100; i++) p = episode(q);
    setQ(q); setEpisodes((e) => e + 100); setTrail(p); setShow(p.length);
  };
  useFrames(show > 0 && show < trail.length, () => { setShow((v) => v + 0.25); });
  const value = (s: number) => Math.max(...Q[s]);
  const shown = trail.slice(0, Math.floor(show));
  const last = trail[trail.length - 1];
  const cell = 44;
  return (
    <Sim title="Learning from a score" task="run one episode and watch the robot wander. Then train 100 episodes at once. Nobody tells it the way; it only gets +1 at the star, −1 in the pit."
         result={<>Episodes <b className="num">{episodes}</b>{trail.length > 0 && <> · last try: {last === GOAL ? `reached the star in ${trail.length - 1} moves` : last === PIT ? "fell in the pit" : "wandered and gave up"}</>}. Green squares are where it now expects reward; the arrows are what it has learned to do there.</>}>
      <svg viewBox={`0 0 ${N * cell + 2} ${N * cell + 2}`} className="sim-svg grid" role="img" aria-label={`A 5 by 5 grid after ${episodes} episodes.`}>
        {Array.from({ length: N * N }, (_, s) => {
          const v = value(s), gx = (s % N) * cell + 1, gy = Math.floor(s / N) * cell + 1;
          const fill = WALLS.has(s) ? "var(--ink)" : s === GOAL ? "var(--ok-soft)" : s === PIT ? "var(--bad-soft)" : v > 0 ? `color-mix(in srgb, var(--ok) ${Math.min(60, v * 80)}%, var(--surface))` : `color-mix(in srgb, var(--bad) ${Math.min(40, -v * 60)}%, var(--surface))`;
          return (
            <g key={s}>
              <rect x={gx} y={gy} width={cell - 2} height={cell - 2} rx={6} style={{ fill }} className="cell" />
              {s === GOAL && <text x={gx + cell / 2 - 1} y={gy + cell / 2 + 7} textAnchor="middle" className="big">★</text>}
              {s === PIT && <text x={gx + cell / 2 - 1} y={gy + cell / 2 + 6} textAnchor="middle" className="big">✕</text>}
              {!WALLS.has(s) && s !== GOAL && s !== PIT && episodes > 0 && Math.max(...Q[s]) !== Math.min(...Q[s]) && (
                <text x={gx + cell / 2 - 1} y={gy + cell / 2 + 5} textAnchor="middle" className="arrow">{ARROW[Q[s].indexOf(Math.max(...Q[s]))]}</text>
              )}
            </g>
          );
        })}
        {shown.length > 1 && <polyline points={shown.map((s) => `${(s % N) * cell + cell / 2},${Math.floor(s / N) * cell + cell / 2}`).join(" ")} className="hop" />}
        {shown.length > 0 && <circle cx={(shown[shown.length - 1] % N) * cell + cell / 2} cy={Math.floor(shown[shown.length - 1] / N) * cell + cell / 2} r={9} className="ball" />}
      </svg>
      <div className="sim-controls">
        <button className="btn sm" onClick={one}>Run one episode</button>
        <button className="btn secondary sm" onClick={many}>Train 100 episodes</button>
        <button className="btn quiet sm" onClick={() => { setQ(Array.from({ length: N * N }, () => [0, 0, 0, 0])); setEpisodes(0); setTrail([]); }}>Forget everything</button>
        <Slide label="How often it tries something random" value={explore} min={0} max={1} step={0.05} show={`${Math.round(explore * 100)}%`} onChange={setExplore} />
      </div>
    </Sim>
  );
}

/* ---------- 9. Agents: the loop of think, act, observe */

type Turn = { think: string; act: string; see: string; bad?: boolean };
const PLAN: Turn[] = [
  { think: "I need tomorrow's morning trains.", act: "search_trains(from: Bengaluru, to: Mysuru, date: tomorrow)", see: "06:30 ₹120 · 07:15 ₹95 · 09:00 ₹140" },
  { think: "The cheapest morning train is 07:15.", act: "book(train: 07:15)", see: "Booked. Seat 42, coach C2." },
];
const FAIL: Turn[] = [
  PLAN[0],
  { think: "The cheapest morning train is 07:15.", act: "book(train: 07:15)", see: "Error: sold out", bad: true },
  { think: "Sold out. The next cheapest is 06:30.", act: "book(train: 06:30)", see: "Booked. Seat 17, coach C1." },
];

export function AgentLoop() {
  const [fail, setFail] = useState(false);
  const [k, setK] = useState(0); // phases shown: 3 per turn
  const turns = fail ? FAIL : PLAN;
  const total = turns.length * 3;
  const phase = k === 0 ? -1 : (k - 1) % 3;
  const context = 40 + Math.min(k, total) * 22;
  return (
    <Sim title="An agent is a loop" task="press Next and follow the loop. Then switch on the sold-out train and run it again."
         result={<>{k >= total ? `Done in ${turns.length} turns. ` : ""}Everything it has done so far is sent back to the model each turn: the context is now about <b className="num">{context * 10}</b> words, and growing.</>}>
      <div className="loop-wrap">
        <svg viewBox="0 0 200 180" className="loop" aria-hidden="true">
          <circle cx="100" cy="90" r="62" className="loop-ring" />
          {["Think", "Act", "Observe"].map((t, i) => {
            const a = -Math.PI / 2 + (i * 2 * Math.PI) / 3, cx = 100 + 62 * Math.cos(a), cy = 90 + 62 * Math.sin(a);
            return <g key={t} className={`node${phase === i ? " on" : ""}`}><circle cx={cx} cy={cy} r={26} /><text x={cx} y={cy + 4} textAnchor="middle">{t}</text></g>;
          })}
          {phase >= 0 && (() => { const a = -Math.PI / 2 + (phase * 2 * Math.PI) / 3 + 0.6; return <circle cx={100 + 62 * Math.cos(a)} cy={90 + 62 * Math.sin(a)} r={5} className="runner" key={k} />; })()}
        </svg>
        <ol className="agent-log">
          <li className="task"><b>Task:</b> Book the cheapest train to Mysuru tomorrow morning.</li>
          {Array.from({ length: Math.min(k, total) }, (_, i) => {
            const t = turns[Math.floor(i / 3)], p = i % 3;
            return <li key={i} className={`p${p}${p === 2 && t.bad ? " bad" : ""}`}><span className="tiny muted">{["Model thinks", "Harness runs", "Result added to context"][p]}</span><span>{[t.think, t.act, t.see][p]}</span></li>;
          })}
        </ol>
      </div>
      <div className="sim-controls">
        <button className="btn sm" onClick={() => setK((v) => Math.min(total, v + 1))} disabled={k >= total}>Next</button>
        <button className="btn quiet sm" onClick={() => setK(0)}>Start again</button>
        <label className="choice small"><input type="checkbox" checked={fail} onChange={(e) => { setFail(e.target.checked); setK(0); }} /> The 07:15 is sold out</label>
      </div>
    </Sim>
  );
}

/* ---------- 10. Multimodality: an image becomes a row of patch tokens */

const PIC = [
  "................",
  ".........yy.....",
  "........yyyy....",
  ".........yy.....",
  "................",
  "......rrrr......",
  ".....rrrrrr.....",
  "....rrrrrrrr....",
  "...rrrrrrrrrr...",
  "....wwwwwwww....",
  "....wwbbwwww....",
  "....wwbbwwdd....",
  "....wwwwwwdd....",
  "gggggggggggggggg",
  "gggggggggggggggg",
  "gggggggggggggggg",
];
const COLOR: Record<string, string> = { ".": "#bcd7f2", y: "#f2c94c", r: "#c4501e", w: "#f4efe6", b: "#5b8fd0", d: "#7a4a2a", g: "#5c9a4d" };

export function Patches() {
  const [size, setSize] = useState(4);
  const [cut, setCut] = useState(false);
  const n = 16 / size, count = n * n, px = 9;
  const avg = (gx: number, gy: number) => {
    const tally: Record<string, number> = {};
    for (let y = gy * size; y < (gy + 1) * size; y++) for (let x = gx * size; x < (gx + 1) * size; x++) tally[PIC[y][x]] = (tally[PIC[y][x]] ?? 0) + 1;
    return COLOR[Object.entries(tally).sort((a, b) => b[1] - a[1])[0][0]];
  };
  const tokens = Array.from({ length: count }, (_, i) => avg(i % n, Math.floor(i / n)));
  return (
    <Sim title="How a model reads a picture" task="press Cut into patches. Then make the patches smaller and see how many tokens the same picture costs."
         result={<>Patches of {size}×{size} pixels: <b className="num">{count}</b> image tokens, plus 3 words of text, read as one sequence. Halve the patch size and the same picture costs 4 times the tokens.</>}>
      <div className="patch-wrap">
        <svg viewBox={`0 0 ${16 * px + (cut ? (n - 1) * 4 : 0)} ${16 * px + (cut ? (n - 1) * 4 : 0)}`} className="pic" role="img" aria-label="A small picture of a house under the sun">
          {Array.from({ length: count }, (_, i) => {
            const gx = i % n, gy = Math.floor(i / n), gap = cut ? 4 : 0;
            return (
              <g key={`${size}-${i}`} transform={`translate(${gx * (size * px + gap)}, ${gy * (size * px + gap)})`} className="patch">
                {Array.from({ length: size * size }, (_, j) => {
                  const x = gx * size + (j % size), y = gy * size + Math.floor(j / size);
                  return <rect key={j} x={(j % size) * px} y={Math.floor(j / size) * px} width={px} height={px} fill={COLOR[PIC[y][x]]} />;
                })}
              </g>
            );
          })}
        </svg>
        {cut && (
          <div className="seq" aria-hidden="true">
            {tokens.slice(0, 64).map((c, i) => <i key={`${size}-${i}`} style={{ background: c, animationDelay: `${Math.min(i, 40) * 18}ms` }} />)}
            {count > 64 && <span className="tiny muted">+{count - 64} more</span>}
            {["Describe", "this", "picture"].map((t) => <b key={t} className="tiny">{t}</b>)}
          </div>
        )}
      </div>
      <div className="sim-controls">
        <button className="btn sm" onClick={() => setCut((c) => !c)}>{cut ? "Put it back together" : "Cut into patches"}</button>
        <Slide label="Patch size (pixels)" value={Math.log2(size)} min={0} max={3} show={`${size}×${size}`} onChange={(v) => setSize(2 ** v)} />
      </div>
    </Sim>
  );
}
