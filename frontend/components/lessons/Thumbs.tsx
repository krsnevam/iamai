/** Small moving pictures for the lesson and lab lists: each hints at what you will play with inside. */

const LESSON: Record<string, React.ReactNode> = {
  "data-loss": <><circle cx="10" cy="34" r="2.5" className="t-pt" /><circle cx="20" cy="26" r="2.5" className="t-pt" /><circle cx="32" cy="24" r="2.5" className="t-pt" /><circle cx="42" cy="14" r="2.5" className="t-pt" /><path d="M4 38 L52 10" className="t-line t-swing" /></>,
  gradients: <><path d="M4 8 Q 16 44 28 34 T 52 10" className="t-curve" /><circle r="4" className="t-ball t-roll" /></>,
  generalization: <><path d="M4 30 C 14 4, 22 44, 30 18 S 44 40, 52 12" className="t-curve t-wiggle" /><circle cx="10" cy="22" r="2.5" className="t-pt" /><circle cx="24" cy="28" r="2.5" className="t-pt" /><circle cx="40" cy="24" r="2.5" className="t-pt" /></>,
  "neural-nets": <>{[12, 24, 36].map((y) => <g key={y}><path d={`M8 24 L28 ${y} L48 24`} className="t-wire" /><circle cx="28" cy={y} r="4" className="t-node" /></g>)}<circle cx="8" cy="24" r="4" className="t-node on" /><circle cx="48" cy="24" r="4" className="t-node on" /></>,
  transformers: <><path d="M10 36 Q 26 6 42 36" className="t-arc" /><path d="M18 36 Q 30 18 42 36" className="t-arc d2" />{[10, 18, 26, 34, 42].map((x) => <rect key={x} x={x - 3} y="36" width="6" height="6" rx="1.5" className={x === 42 ? "t-node on" : "t-node"} />)}</>,
  scaling: <><path d="M4 8 Q 14 34 52 38" className="t-curve" /><circle r="4" className="t-ball t-slide" /><path d="M4 42 H52" className="t-floor" /></>,
  "training-stages": <>{[0, 1, 2].map((i) => <rect key={i} x={4 + i * 17} y="18" width="14" height="12" rx="3" className={`t-node t-step s${i}`} />)}</>,
  "reinforcement-learning": <>{[0, 1, 2].flatMap((r) => [0, 1, 2].map((c) => <rect key={`${r}${c}`} x={8 + c * 14} y={4 + r * 14} width="12" height="12" rx="2" className={r === 0 && c === 2 ? "t-goal" : "t-cell"} />))}<circle r="3.5" className="t-ball t-walk" /></>,
  agents: <><circle cx="28" cy="24" r="15" className="t-ring" /><circle r="4" className="t-ball t-orbit" /></>,
  multimodality: <>{[0, 1, 2, 3].map((i) => <rect key={i} x={6 + (i % 2) * 13} y={8 + Math.floor(i / 2) * 13} width="12" height="12" rx="1.5" className={`t-patch p${i}`} />)}<path d="M36 21 H50" className="t-wire" /></>,
};

const LAB: Record<string, React.ReactNode> = {
  "nuance-hallucination": <><rect x="6" y="8" width="44" height="26" rx="6" className="t-frame" /><path d="M14 18 H40 M14 25 H30" className="t-wire" /><circle cx="44" cy="34" r="7" className="t-flag" /><text x="44" y="37.5" textAnchor="middle" className="t-mark">!</text></>,
  "nuance-sycophancy": <><rect x="4" y="10" width="22" height="16" rx="5" className="t-frame" /><rect x="30" y="20" width="22" height="16" rx="5" className="t-frame t-nod" /><path d="M36 28 l4 4 7 -8" className="t-tickmark" /></>,
  "nuance-jagged": <><path d="M4 38 L12 14 L18 30 L26 8 L32 36 L40 16 L52 30" className="t-curve t-wiggle" /></>,
  "nuance-contamination": <><rect x="6" y="8" width="20" height="30" rx="3" className="t-frame" /><rect x="30" y="8" width="20" height="30" rx="3" className="t-frame" /><path d="M10 16 H22 M34 16 H46" className="t-wire t-match" /></>,
  "nuance-injection": <><rect x="8" y="6" width="34" height="38" rx="3" className="t-frame" /><path d="M14 14 H36 M14 22 H30" className="t-wire" /><path d="M14 32 H38" className="t-inject" /></>,
  "nuance-overconfidence": <><path d="M8 38 A 20 20 0 0 1 48 38" className="t-ring" /><path d="M28 38 L44 24" className="t-needle" /></>,
};

export function Thumb({ id, kind = "lesson" }: { id: string; kind?: "lesson" | "lab" }) {
  const art = (kind === "lab" ? LAB : LESSON)[id];
  if (!art) return null;
  return <svg viewBox="0 0 56 48" className="thumb" aria-hidden="true">{art}</svg>;
}
