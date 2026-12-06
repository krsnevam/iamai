"use client";

import { useCallback, useEffect, useRef, useState, type PointerEvent } from "react";
import { makeDots, TinyNet, type Dataset, type Dot } from "@/lib/tinynet";
import { useMessages } from "@/lib/i18n";
import { fill } from "@/lib/locales";
import en from "@/messages/en/how-a-machine-learns.json";
import hi from "@/messages/hi/how-a-machine-learns.json";
import kn from "@/messages/kn/how-a-machine-learns.json";

const MESSAGES = { en, hi, kn };

export type Stats = {
  mistakes: number; total: number; loss: number; steps: number; hidden: number; lr: number; dataset: Dataset | "mine";
  source: "hand" | "learn" | "reset" | "draw"; spikes: number; zoomed: boolean;
};

type Controls = { manual?: boolean; hidden?: boolean; rate?: boolean; draw?: boolean; zoom?: boolean; datasets?: Dataset[] };

const RATES = [0.03, 0.1, 0.3, 1, 3, 10, 30, 100];
const MAX_STEPS = 6000;
const STEPS_PER_FRAME = 4;

/** Everything that changes many times a second lives here, outside React state. */
class Sim {
  net: TinyNet; dots: Dot[]; hist: number[] = []; steps = 0; spikes = 0; seed = 1;
  hidden: number; lr: number; dataset: Dataset | "mine"; source: Stats["source"] = "reset"; zoomed = false;
  startLine?: { tilt: number; shift: number };
  constructor(dataset: Dataset, n: number, hidden: number, lr: number, startLine?: { tilt: number; shift: number }) {
    this.dataset = dataset; this.hidden = hidden; this.lr = lr; this.startLine = startLine;
    this.dots = makeDots(dataset, n, 7);
    this.net = this.fresh();
  }
  /** New random knobs; a single neuron can instead start from a given (deliberately wrong) line. */
  fresh() {
    const net = new TinyNet(this.hidden, this.seed);
    if (!this.hidden && this.startLine) net.setLine(this.startLine.tilt + (this.seed - 1) * 25, this.startLine.shift);
    return net;
  }
  restart(seedBump = true) {
    if (seedBump) this.seed += 1;
    this.net = this.fresh();
    this.hist = []; this.steps = 0; this.spikes = 0;
  }
  learn(k: number) {
    for (let i = 0; i < k; i++) {
      const loss = this.net.step(this.dots, this.lr);
      const prev = this.hist[this.hist.length - 1];
      if (prev !== undefined && loss > prev * 1.25 && loss > 0.2) this.spikes += 1;
      this.hist.push(loss);
      if (this.hist.length > 400) this.hist.shift();
      this.steps += 1;
    }
    this.source = "learn";
  }
  // Changes made from event handlers go through these methods.
  mark(source: Stats["source"]) { this.source = source; }
  addDot(d: Dot) { this.dots = [...this.dots, d]; this.dataset = "mine"; }
  clearDots() { this.dots = []; this.dataset = "mine"; this.restart(false); }
  useData(d: Dataset, n: number) { this.dataset = d; this.dots = makeDots(d, n, 7); this.restart(false); }
  setHidden(h: number) { this.hidden = h; this.restart(false); }
  setRate(lr: number) { this.lr = lr; }
  toggleZoom() { this.zoomed = !this.zoomed; }
  stats(): Stats {
    const loss = this.hist.length ? this.hist[this.hist.length - 1] : this.currentLoss();
    return { mistakes: this.net.mistakes(this.dots), total: this.dots.length, loss, steps: this.steps, hidden: this.hidden, lr: this.lr,
      dataset: this.dataset, source: this.source, spikes: this.spikes, zoomed: this.zoomed };
  }
  currentLoss() {
    if (!this.dots.length) return 0;
    let l = 0;
    for (const d of this.dots) {
      const p = Math.min(1 - 1e-7, Math.max(1e-7, this.net.predict(d.x, d.y)));
      l -= d.c ? Math.log(p) : Math.log(1 - p);
    }
    return l / this.dots.length;
  }
}

function hexToRgb(v: string): [number, number, number] {
  const h = v.trim().replace("#", "");
  const n = parseInt(h.length === 3 ? h.split("").map((c) => c + c).join("") : h, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

export function Playground({ title, dataset = "blobs", n = 120, hidden = 0, lr = 1, startLine, controls = {}, onStats }: {
  title: string; dataset?: Dataset; n?: number; hidden?: number; lr?: number; startLine?: { tilt: number; shift: number };
  controls?: Controls; onStats?: (s: Stats) => void;
}) {
  const t = useMessages(MESSAGES).play;
  const [sim] = useState(() => new Sim(dataset, n, hidden, lr, startLine));
  const [, setTick] = useState(0);
  const [running, setRunning] = useState(false);
  const [paint, setPaint] = useState<0 | 1>(1);
  const [probe, setProbe] = useState<string | null>(null);
  const board = useRef<HTMLCanvasElement>(null);
  const chart = useRef<HTMLCanvasElement>(null);
  const report = useRef(onStats);
  const frame = useRef(0);
  useEffect(() => { report.current = onStats; });

  const draw = useCallback(() => {
    const c = board.current;
    if (!c) return;
    const ctx = c.getContext("2d");
    if (!ctx) return;
    const css = getComputedStyle(c);
    const A = hexToRgb(css.getPropertyValue("--class-a") || "#1f4f8f");
    const B = hexToRgb(css.getPropertyValue("--class-b") || "#c2610c");
    const S = hexToRgb(css.getPropertyValue("--surface") || "#ffffff");
    const ink = css.getPropertyValue("--ink").trim() || "#1d1c1a";
    const W = c.width, H = c.height, E = sim.zoomed ? 3.2 : 1.1;
    const G = 64;
    const off = document.createElement("canvas");
    off.width = G; off.height = G;
    const octx = off.getContext("2d")!;
    const img = octx.createImageData(G, G);
    for (let gy = 0; gy < G; gy++) {
      for (let gx = 0; gx < G; gx++) {
        const x = ((gx + 0.5) / G) * 2 * E - E, y = E - ((gy + 0.5) / G) * 2 * E;
        const p = sim.net.predict(x, y);
        const conf = Math.abs(p - 0.5) * 2;
        const T = p > 0.5 ? B : A;
        const m = 0.08 + conf * 0.42;
        const i = (gy * G + gx) * 4;
        img.data[i] = S[0] + (T[0] - S[0]) * m;
        img.data[i + 1] = S[1] + (T[1] - S[1]) * m;
        img.data[i + 2] = S[2] + (T[2] - S[2]) * m;
        img.data[i + 3] = 255;
      }
    }
    octx.putImageData(img, 0, 0);
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(off, 0, 0, W, H);

    const toPx = (x: number, y: number) => [((x + E) / (2 * E)) * W, ((E - y) / (2 * E)) * H] as const;
    const dpr = W / (c.clientWidth || W);
    // the boundary: where the network is exactly 50/50
    if (!sim.net.hidden) {
      const [w1, w2] = sim.net.W2, b = sim.net.b2;
      ctx.strokeStyle = ink; ctx.lineWidth = 1.5 * dpr; ctx.globalAlpha = 0.6; ctx.beginPath();
      if (Math.abs(w2) > Math.abs(w1)) {
        const [x0, y0] = toPx(-E, (-b + w1 * E) / w2), [x1, y1] = toPx(E, (-b - w1 * E) / w2);
        ctx.moveTo(x0, y0); ctx.lineTo(x1, y1);
      } else {
        const [x0, y0] = toPx((-b + w2 * E) / w1, -E), [x1, y1] = toPx((-b - w2 * E) / w1, E);
        ctx.moveTo(x0, y0); ctx.lineTo(x1, y1);
      }
      ctx.stroke(); ctx.globalAlpha = 1;
    }
    if (sim.zoomed) { // outline the square the dots live in
      const [x0, y0] = toPx(-1, 1), [x1, y1] = toPx(1, -1);
      ctx.setLineDash([4 * dpr, 4 * dpr]); ctx.strokeStyle = ink; ctx.globalAlpha = 0.5; ctx.lineWidth = dpr;
      ctx.strokeRect(x0, y0, x1 - x0, y1 - y0); ctx.setLineDash([]); ctx.globalAlpha = 1;
    }
    const r = (sim.zoomed ? 2.6 : 4.2) * dpr;
    for (const d of sim.dots) {
      const [px, py] = toPx(d.x, d.y);
      const wrong = (sim.net.predict(d.x, d.y) > 0.5 ? 1 : 0) !== d.c;
      ctx.lineWidth = (wrong ? 2.2 : 1.2) * dpr;
      ctx.strokeStyle = wrong ? ink : css.getPropertyValue("--surface");
      ctx.fillStyle = `rgb(${(d.c ? B : A).join(",")})`;
      ctx.beginPath();
      if (d.c) ctx.rect(px - r, py - r, 2 * r, 2 * r); else ctx.arc(px, py, r, 0, Math.PI * 2);
      ctx.fill(); ctx.stroke();
    }

    const k = chart.current;
    const kx = k?.getContext("2d");
    if (k && kx) {
      kx.clearRect(0, 0, k.width, k.height);
      const h = sim.hist;
      if (h.length > 1) {
        const top = Math.max(0.05, ...h) * 1.1; // rescale to recent history so late progress stays visible
        kx.strokeStyle = css.getPropertyValue("--accent"); kx.lineWidth = 1.5 * dpr; kx.beginPath();
        h.forEach((v, i) => {
          const x = (i / 399) * k.width, y = k.height - (v / top) * (k.height - 4 * dpr) - 2 * dpr;
          if (i) kx.lineTo(x, y); else kx.moveTo(x, y);
        });
        kx.stroke();
      }
    }
  }, [sim]);

  const publish = useCallback(() => {
    setTick((t) => t + 1);
    report.current?.(sim.stats());
  }, [sim]);

  // keep the canvases sharp at any width
  useEffect(() => {
    const fit = () => {
      const dpr = window.devicePixelRatio || 1;
      for (const el of [board.current, chart.current]) {
        if (!el) continue;
        el.width = Math.round(el.clientWidth * dpr);
        el.height = Math.round(el.clientHeight * dpr);
      }
      draw();
    };
    fit();
    const ro = new ResizeObserver(fit);
    if (board.current) ro.observe(board.current);
    return () => ro.disconnect();
  }, [draw]);

  useEffect(() => {
    if (!running) return;
    let id = 0;
    const loop = () => {
      sim.learn(STEPS_PER_FRAME);
      draw();
      frame.current += 1;
      if (frame.current % 6 === 0) publish();
      const done = sim.steps >= MAX_STEPS || (sim.hist[sim.hist.length - 1] ?? 1) < 0.004;
      if (done) { setRunning(false); publish(); return; }
      id = requestAnimationFrame(loop);
    };
    id = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(id);
  }, [running, sim, draw, publish]);

  const redraw = (source: Stats["source"]) => { sim.mark(source); draw(); publish(); };

  const world = (e: PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect(), E = sim.zoomed ? 3.2 : 1.1;
    return { x: ((e.clientX - rect.left) / rect.width) * 2 * E - E, y: E - ((e.clientY - rect.top) / rect.height) * 2 * E };
  };
  const onMove = (e: PointerEvent<HTMLCanvasElement>) => {
    const { x, y } = world(e);
    const p = sim.net.predict(x, y);
    setProbe(fill(t.probe, { colour: p > 0.5 ? t.colours.orange : t.colours.blue, percent: Math.round(Math.max(p, 1 - p) * 100) }));
  };
  const onDown = (e: PointerEvent<HTMLCanvasElement>) => {
    if (!controls.draw) return onMove(e);
    const { x, y } = world(e);
    if (Math.abs(x) > 1 || Math.abs(y) > 1) return;
    sim.addDot({ x, y, c: paint });
    redraw("draw");
  };

  const s = sim.stats();
  const line = sim.net.hidden ? null : sim.net.getLine();
  const rateIdx = RATES.indexOf(sim.lr) === -1 ? 3 : RATES.indexOf(sim.lr);
  const fmt = (v: number) => (v >= 1 ? String(v) : v.toFixed(2).replace(/0+$/, ""));

  return (
    <figure className="play card" aria-label={title}>
      <div className="play-board">
        <canvas ref={board} className="play-canvas" onPointerDown={onDown} onPointerMove={onMove} onPointerLeave={() => setProbe(null)}
                role="img" aria-label={fill(t.canvasLabel, { title, total: s.total, mistakes: s.mistakes })} />
        <p className="tiny muted play-probe" aria-hidden="true">{probe ?? (controls.draw ? t.clickToAdd : t.pointToSee)}</p>
      </div>
      <div className="play-side stack">
        <dl className="play-stats">
          <div><dt>{t.mistakes}</dt><dd className={`num ${s.mistakes === 0 ? "good" : ""}`}>{s.mistakes}<span className="muted"> / {s.total}</span></dd></div>
          <div><dt>{t.errorScore}</dt><dd className="num">{s.loss.toFixed(3)}</dd></div>
          <div><dt>{t.rounds}</dt><dd className="num">{s.steps}</dd></div>
        </dl>
        <div>
          <canvas ref={chart} className="play-chart" aria-hidden="true" />
          <p className="tiny muted">{t.chartNote}</p>
        </div>

        <div className="row">
          <button className="btn" onClick={() => setRunning((r) => !r)} aria-pressed={running}>
            {running ? t.pause : s.steps ? t.keepLearning : t.letLearn}
          </button>
          <button className="btn secondary" onClick={() => { setRunning(false); sim.restart(); redraw("reset"); }}>{t.startOver}</button>
        </div>

        {controls.manual && line && (
          <fieldset className="play-group">
            <legend className="label">{t.moveLine}</legend>
            <label className="field small">
              <span>{t.turn} <span className="num">{Math.round(line.tilt)}°</span></span>
              <input type="range" min={-180} max={180} value={Math.round(line.tilt)} disabled={running}
                     onChange={(e) => { sim.net.setLine(Number(e.target.value), line.shift); redraw("hand"); }} />
            </label>
            <label className="field small">
              <span>{t.slide} <span className="num">{line.shift.toFixed(2)}</span></span>
              <input type="range" min={-1} max={1} step={0.01} value={Math.max(-1, Math.min(1, line.shift))} disabled={running}
                     onChange={(e) => { sim.net.setLine(line.tilt, Number(e.target.value)); redraw("hand"); }} />
            </label>
          </fieldset>
        )}

        {controls.hidden && (
          <label className="field small">
            <span>{t.hiddenNeurons} <b className="num">{sim.hidden}</b> <span className="hint">{sim.hidden ? fill(t.knobs, { n: sim.net.knobs }) : t.oneNeuron}</span></span>
            <input type="range" min={0} max={16} value={sim.hidden}
                   onChange={(e) => { sim.setHidden(Number(e.target.value)); redraw("reset"); }} />
          </label>
        )}

        {controls.rate && (
          <label className="field small">
            <span>{t.stepSize} <b className="num">{fmt(sim.lr)}</b> <span className="hint">{sim.lr >= 10 ? t.hugeSteps : sim.lr <= 0.1 ? t.tinySteps : t.mediumSteps}</span></span>
            <input type="range" min={0} max={RATES.length - 1} value={rateIdx}
                   onChange={(e) => { sim.setRate(RATES[Number(e.target.value)]); publish(); }} />
          </label>
        )}

        {controls.datasets && (
          <div className="row" role="group" aria-label={t.chooseDots}>
            {controls.datasets.map((d) => (
              <button key={d} className={`btn sm ${sim.dataset === d ? "" : "secondary"}`} aria-pressed={sim.dataset === d}
                      onClick={() => { sim.useData(d, d === "spiral" ? 200 : n); redraw("reset"); }}>
                {t.datasets[d]}
              </button>
            ))}
          </div>
        )}

        {controls.draw && (
          <div className="row" role="group" aria-label={t.addDots}>
            <span className="small muted">{t.add}</span>
            <button className={`btn sm ${paint === 0 ? "" : "secondary"}`} aria-pressed={paint === 0} onClick={() => setPaint(0)}>
              <i className="swatch a" aria-hidden="true" />{t.blue}
            </button>
            <button className={`btn sm ${paint === 1 ? "" : "secondary"}`} aria-pressed={paint === 1} onClick={() => setPaint(1)}>
              <i className="swatch b" aria-hidden="true" />{t.orange}
            </button>
            <button className="btn sm quiet" onClick={() => { sim.clearDots(); redraw("reset"); }}>{t.clearAll}</button>
          </div>
        )}

        {controls.zoom && (
          <button className="btn secondary sm" aria-pressed={sim.zoomed} onClick={() => { sim.toggleZoom(); redraw(sim.source); }}>
            {sim.zoomed ? t.zoomBackIn : t.zoomOut}
          </button>
        )}
      </div>
    </figure>
  );
}
