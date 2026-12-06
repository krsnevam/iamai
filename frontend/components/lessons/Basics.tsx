"use client";

/** Simulations for lessons 1 to 3: data and loss, gradients, generalization. */
import { useMemo, useState } from "react";
import { calm, noise, scale, seeded, Sim, Slide, useFrames } from "./kit";

const W = 400, H = 240, PAD = 28;

/* ---------- 1. Data and loss: fit a line, and see the loss as the squares of the errors */

const POINTS = (() => {
  const r = seeded(7);
  return Array.from({ length: 10 }, (_, i) => {
    const x = 0.6 + i * 0.95;
    return { x, y: 0.6 * x + 1.4 + noise(r) * 1.4 };
  });
})();
const BEST = (() => {
  const n = POINTS.length, mx = POINTS.reduce((s, p) => s + p.x, 0) / n, my = POINTS.reduce((s, p) => s + p.y, 0) / n;
  const w = POINTS.reduce((s, p) => s + (p.x - mx) * (p.y - my), 0) / POINTS.reduce((s, p) => s + (p.x - mx) ** 2, 0);
  return { w, b: my - w * mx };
})();
const mse = (w: number, b: number) => POINTS.reduce((s, p) => s + (p.y - (w * p.x + b)) ** 2, 0) / POINTS.length;

export function FitLine() {
  const [w, setW] = useState(-0.2);
  const [b, setB] = useState(5);
  const [auto, setAuto] = useState(false);
  const x = scale(0, 10, PAD, W - 10), y = scale(0, 10, H - PAD, 10);
  const loss = mse(w, b), best = mse(BEST.w, BEST.b), worst = 25;
  useFrames(auto, () => {
    const k = calm() ? 1 : 0.08;
    setW((v) => v + (BEST.w - v) * k);
    setB((v) => v + (BEST.b - v) * k);
    if (Math.abs(w - BEST.w) < 0.002 && Math.abs(b - BEST.b) < 0.01) { setAuto(false); return false; }
  });
  return (
    <Sim title="Fit a line to the data" task="move the two sliders until the red squares are as small as you can make them. Each square is one example's error, squared: the loss is their average."
         result={<>Loss <b className="num">{loss.toFixed(2)}</b> · the best any straight line can do is <b className="num">{best.toFixed(2)}</b>{loss - best < 0.05 ? " · you found it." : ""}</>}>
      <svg viewBox={`0 0 ${W} ${H}`} className="sim-svg" role="img" aria-label={`Ten points and your line. Loss ${loss.toFixed(2)}.`}>
        <line x1={PAD} y1={H - PAD} x2={W - 10} y2={H - PAD} className="axis" />
        <line x1={PAD} y1={10} x2={PAD} y2={H - PAD} className="axis" />
        {POINTS.map((p, i) => {
          const py = w * p.x + b, err = p.y - py, side = Math.min(60, Math.abs(y(p.y) - y(py)));
          return (
            <g key={i}>
              <rect x={x(p.x)} y={Math.min(y(p.y), y(py))} width={side} height={side} className="sq" />
              <line x1={x(p.x)} y1={y(p.y)} x2={x(p.x)} y2={y(py)} className={Math.abs(err) > 1 ? "res big" : "res"} />
              <circle cx={x(p.x)} cy={y(p.y)} r={4.5} className="pt" />
            </g>
          );
        })}
        <line x1={x(0)} y1={y(b)} x2={x(10)} y2={y(w * 10 + b)} className="fit" />
      </svg>
      <div className="meter-track" aria-hidden="true"><i className="meter-fill" style={{ width: `${Math.min(100, (loss / worst) * 100)}%` }} /><i className="meter-mark" style={{ left: `${(best / worst) * 100}%` }} /></div>
      <div className="sim-controls">
        <Slide label="Slope" value={w} min={-1} max={2} step={0.01} show={w.toFixed(2)} onChange={(v) => { setAuto(false); setW(v); }} />
        <Slide label="Height" value={b} min={-3} max={7} step={0.05} show={b.toFixed(2)} onChange={(v) => { setAuto(false); setB(v); }} />
        <button className="btn secondary sm" onClick={() => setAuto(true)}>Let it find the best line</button>
      </div>
    </Sim>
  );
}

/* ---------- 2. Gradients: a ball rolling downhill, with a learning rate you choose */

const f = (v: number) => 0.12 * (v - 6.5) ** 2 + 0.55 * Math.sin(v * 1.6) + 0.8;
const df = (v: number) => 0.24 * (v - 6.5) + 0.88 * Math.cos(v * 1.6);

export function Downhill() {
  const [lr, setLr] = useState(0.6);
  const [path, setPath] = useState<number[]>([0.8]);
  const [running, setRunning] = useState(false);
  const [tick, setTick] = useState(0);
  const at = path[path.length - 1];
  const off = at < 0 || at > 13;
  const x = scale(0, 13, PAD, W - 10), y = scale(0, 7, H - PAD, 10);
  const curve = useMemo(() => Array.from({ length: 131 }, (_, i) => i / 10).map((v) => `${x(v)},${y(f(v))}`).join(" "), [x, y]);
  const step = () => setPath((p) => {
    const v = p[p.length - 1];
    return v < 0 || v > 13 || p.length > 60 ? p : [...p, v - lr * df(v)];
  });
  useFrames(running, () => {
    setTick((t) => t + 1);
    if (tick % (calm() ? 1 : 9) === 0) step();
    if (path.length > 40 || off || (path.length > 2 && Math.abs(path[path.length - 1] - path[path.length - 2]) < 0.002)) { setRunning(false); return false; }
  });
  const reset = () => { setRunning(false); setPath([0.8]); };
  const verdict = off ? "It jumped right off the chart: the learning rate is far too big." :
    path.length > 3 && Math.abs(df(at)) < 0.05 ? (f(at) < 0.75 ? "It settled at the lowest point." : "It settled, but in a small dip that isn't the lowest point: a local minimum.") :
    path.length > 8 && lr > 2.2 ? "It's bouncing from side to side: each step overshoots the valley." : "";
  return (
    <Sim title="Walk downhill on the loss" task="press Run. Then try a tiny learning rate, and a huge one. Each step is: position − learning rate × slope."
         result={<>Step <b className="num">{path.length - 1}</b> · loss <b className="num">{off ? "—" : f(at).toFixed(2)}</b> {verdict && <> · {verdict}</>}</>}>
      <svg viewBox={`0 0 ${W} ${H}`} className="sim-svg" role="img" aria-label={`A loss curve with a ball after ${path.length - 1} steps.`}>
        <line x1={PAD} y1={H - PAD} x2={W - 10} y2={H - PAD} className="axis" />
        <polyline points={curve} className="curve" />
        {path.slice(1).map((v, i) => !(v < 0 || v > 13) && (
          <line key={i} x1={x(path[i])} y1={y(f(path[i]))} x2={x(v)} y2={y(f(v))} className="hop" />
        ))}
        {path.map((v, i) => !(v < 0 || v > 13) && <circle key={i} cx={x(v)} cy={y(f(v))} r={i === path.length - 1 ? 8 : 3} className={i === path.length - 1 ? "ball" : "trail"} />)}
        <text x={W - 14} y={H - PAD + 18} textAnchor="end" className="tick">parameter →</text>
        <text x={PAD + 4} y={20} className="tick">loss</text>
      </svg>
      <div className="sim-controls">
        <Slide label="Learning rate" value={lr} min={0.05} max={4} step={0.05} show={lr.toFixed(2)} onChange={(v) => { setLr(v); reset(); }} />
        <button className="btn sm" onClick={() => { if (off || path.length > 40) reset(); setRunning(true); }}>Run</button>
        <button className="btn secondary sm" onClick={step} disabled={running || off}>One step</button>
        <button className="btn quiet sm" onClick={reset}>Start again</button>
      </div>
    </Sim>
  );
}

/* ---------- 3. Generalization: fit curves of rising flexibility and watch the test error */

const TRUE = (v: number) => Math.sin(Math.PI * v);
const SAMPLE = (() => {
  const r = seeded(11);
  const train = Array.from({ length: 10 }, (_, i) => { const v = -0.95 + (i * 1.9) / 9 + (r() - 0.5) * 0.08; return { x: v, y: TRUE(v) + noise(r) * 0.35 }; });
  const test = Array.from({ length: 24 }, () => { const v = r() * 1.9 - 0.95; return { x: v, y: TRUE(v) + noise(r) * 0.35 }; });
  return { train, test };
})();

/** Least-squares polynomial of a degree through the training points (with a whisker of ridge for stability). */
function polyfit(deg: number) {
  const n = deg + 1, A = Array.from({ length: n }, () => new Array(n + 1).fill(0));
  for (const p of SAMPLE.train) {
    const pw = Array.from({ length: n }, (_, k) => p.x ** k);
    for (let i = 0; i < n; i++) { for (let j = 0; j < n; j++) A[i][j] += pw[i] * pw[j]; A[i][n] += pw[i] * p.y; }
  }
  for (let i = 0; i < n; i++) A[i][i] += 1e-9;
  for (let c = 0; c < n; c++) {
    let piv = c;
    for (let r = c + 1; r < n; r++) if (Math.abs(A[r][c]) > Math.abs(A[piv][c])) piv = r;
    [A[c], A[piv]] = [A[piv], A[c]];
    for (let r = 0; r < n; r++) if (r !== c) { const k = A[r][c] / A[c][c]; for (let j = c; j <= n; j++) A[r][j] -= k * A[c][j]; }
  }
  const coef = A.map((row, i) => row[n] / row[i]);
  return (v: number) => coef.reduce((s, c, k) => s + c * v ** k, 0);
}

export function Overfit() {
  const [deg, setDeg] = useState(1);
  const fit = useMemo(() => polyfit(deg), [deg]);
  const x = scale(-1, 1, PAD, W - 10), y = scale(-2.2, 2.2, H - PAD, 10);
  const err = (pts: { x: number; y: number }[]) => pts.reduce((s, p) => s + (p.y - fit(p.x)) ** 2, 0) / pts.length;
  const tr = err(SAMPLE.train), te = err(SAMPLE.test);
  const path = Array.from({ length: 161 }, (_, i) => -1 + i / 80).map((v) => `${x(v)},${y(Math.max(-2.2, Math.min(2.2, fit(v))))}`).join(" ");
  const top = 1.2;
  const note = deg <= 1 ? "Too simple: it misses the shape on both sets (underfitting)." : deg >= 7 ? "It threads every training point, and swings wildly between them: overfitting. The test error tells the truth." : deg <= 5 ? "About right: both errors are low." : "Training error keeps falling; test error starts to rise.";
  return (
    <Sim title="Too simple, too flexible, just right" task="raise the flexibility one notch at a time. Blue dots trained the curve; orange dots are new data it has never seen."
         result={<>{note}</>}>
      <svg viewBox={`0 0 ${W} ${H}`} className="sim-svg" role="img" aria-label={`A curve of flexibility ${deg} through ten training points.`}>
        <line x1={PAD} y1={y(0)} x2={W - 10} y2={y(0)} className="axis" />
        <polyline points={path} className="fit" />
        {SAMPLE.test.map((p, i) => <circle key={`t${i}`} cx={x(p.x)} cy={y(p.y)} r={3.5} className="pt test" />)}
        {SAMPLE.train.map((p, i) => <circle key={i} cx={x(p.x)} cy={y(p.y)} r={4.5} className="pt" />)}
      </svg>
      <div className="bars2">
        <span className="small">Training error</span><span className="meter-track"><i className="meter-fill train" style={{ width: `${Math.min(100, (tr / top) * 100)}%` }} /></span><b className="num small">{tr.toFixed(3)}</b>
        <span className="small">Test error</span><span className="meter-track"><i className="meter-fill test" style={{ width: `${Math.min(100, (te / top) * 100)}%` }} /></span><b className="num small">{te > 99 ? "huge" : te.toFixed(3)}</b>
      </div>
      <div className="sim-controls">
        <Slide label="Flexibility (polynomial degree)" value={deg} min={0} max={9} onChange={setDeg} />
      </div>
    </Sim>
  );
}
