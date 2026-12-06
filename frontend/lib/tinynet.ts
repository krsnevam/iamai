/**
 * A tiny neural network that trains in the page: 2 inputs (a dot's x, y) -> hidden tanh layer -> 1 output
 * (how sure it is the dot is orange). hidden = 0 means a single neuron, whose boundary is a straight line.
 * The same network as starter kit 1 (kits/01-network-from-scratch/network.py), so the code people run at
 * home matches what they watched here.
 */

export type Dot = { x: number; y: number; c: 0 | 1 };
export type Dataset = "blobs" | "ring" | "xor" | "spiral";

/** Small seeded random generator, so "reset" gives a repeatable start. */
export function rng(seed: number) {
  let a = seed >>> 0;
  const next = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const normal = () => Math.sqrt(-2 * Math.log(next() || 1e-9)) * Math.cos(2 * Math.PI * next());
  return { next, normal };
}

const clamp = (v: number) => Math.max(-1, Math.min(1, v));

export function makeDots(kind: Dataset, n: number, seed: number): Dot[] {
  const r = rng(seed);
  const out: Dot[] = [];
  for (let i = 0; i < n; i++) {
    let x = 0, y = 0, c: 0 | 1 = 0;
    if (kind === "blobs") {
      c = i % 2 ? 1 : 0;
      x = (c ? 0.45 : -0.45) + r.normal() * 0.25;
      y = (c ? 0.35 : -0.35) + r.normal() * 0.25;
    } else if (kind === "ring") {
      c = i % 2 ? 1 : 0;
      const rad = c ? 0.65 + r.next() * 0.3 : r.next() * 0.42;
      const a = r.next() * Math.PI * 2;
      x = rad * Math.cos(a); y = rad * Math.sin(a);
    } else if (kind === "xor") {
      x = r.next() * 1.8 - 0.9; y = r.next() * 1.8 - 0.9;
      x += Math.sign(x) * 0.08; y += Math.sign(y) * 0.08;
      c = x * y > 0 ? 1 : 0;
    } else {
      c = i % 2 ? 1 : 0;
      const t = Math.sqrt(0.02 + r.next() * 0.98) * 3 * Math.PI;
      const s = (t / (3 * Math.PI)) * 0.92;
      x = Math.cos(t + Math.PI * c) * s; y = Math.sin(t + Math.PI * c) * s;
    }
    out.push({ x: clamp(x + r.normal() * 0.02), y: clamp(y + r.normal() * 0.02), c });
  }
  return out;
}

const sigmoid = (z: number) => 1 / (1 + Math.exp(-Math.max(-40, Math.min(40, z))));

export class TinyNet {
  hidden: number;
  W1: Float64Array; // hidden x 2
  b1: Float64Array;
  W2: Float64Array; // hidden (or 2 when hidden = 0)
  b2 = 0;
  private a: Float64Array;

  constructor(hidden: number, seed: number) {
    const r = rng(seed);
    this.hidden = hidden;
    this.W1 = new Float64Array(hidden * 2).map(() => r.normal());
    this.b1 = new Float64Array(hidden);
    this.W2 = hidden ? new Float64Array(hidden).map(() => r.normal() / Math.sqrt(hidden)) : new Float64Array(2).map(() => r.normal() * 0.5);
    this.a = new Float64Array(hidden);
  }

  get knobs() {
    return this.W1.length + this.b1.length + this.W2.length + 1;
  }

  /** How sure the network is that the point (x, y) is orange, 0..1. */
  predict(x: number, y: number): number {
    if (!this.hidden) return sigmoid(this.W2[0] * x + this.W2[1] * y + this.b2);
    let z = this.b2;
    for (let j = 0; j < this.hidden; j++) z += this.W2[j] * Math.tanh(this.W1[2 * j] * x + this.W1[2 * j + 1] * y + this.b1[j]);
    return sigmoid(z);
  }

  /** One round of learning over all dots: guess, score, nudge every knob downhill. Returns the loss before the nudge. */
  step(dots: Dot[], lr: number): number {
    const h = this.hidden, n = dots.length;
    if (!n) return 0;
    const gW1 = new Float64Array(h * 2), gb1 = new Float64Array(h), gW2 = new Float64Array(this.W2.length);
    let gb2 = 0, loss = 0;
    for (const d of dots) {
      let z = this.b2;
      if (h) {
        for (let j = 0; j < h; j++) {
          this.a[j] = Math.tanh(this.W1[2 * j] * d.x + this.W1[2 * j + 1] * d.y + this.b1[j]);
          z += this.W2[j] * this.a[j];
        }
      } else z += this.W2[0] * d.x + this.W2[1] * d.y;
      const p = sigmoid(z);
      const pc = Math.min(1 - 1e-7, Math.max(1e-7, p));
      loss -= d.c ? Math.log(pc) : Math.log(1 - pc);
      const dz = (p - d.c) / n; // the whole idea: the error says which way every knob should turn
      gb2 += dz;
      if (h) {
        for (let j = 0; j < h; j++) {
          gW2[j] += dz * this.a[j];
          const dpre = dz * this.W2[j] * (1 - this.a[j] * this.a[j]); // blame passed back through tanh
          gW1[2 * j] += dpre * d.x; gW1[2 * j + 1] += dpre * d.y; gb1[j] += dpre;
        }
      } else { gW2[0] += dz * d.x; gW2[1] += dz * d.y; }
    }
    for (let i = 0; i < gW1.length; i++) this.W1[i] -= lr * gW1[i];
    for (let i = 0; i < gb1.length; i++) this.b1[i] -= lr * gb1[i];
    for (let i = 0; i < gW2.length; i++) this.W2[i] -= lr * gW2[i];
    this.b2 -= lr * gb2;
    return loss / n;
  }

  mistakes(dots: Dot[]): number {
    return dots.reduce((m, d) => m + ((this.predict(d.x, d.y) > 0.5 ? 1 : 0) !== d.c ? 1 : 0), 0);
  }

  /** For a single neuron: the boundary line as a tilt (degrees) and a shift from the centre. */
  getLine(): { tilt: number; shift: number } {
    const [w1, w2] = this.W2;
    const len = Math.hypot(w1, w2) || 1e-9;
    return { tilt: (Math.atan2(w2, w1) * 180) / Math.PI, shift: -this.b2 / len };
  }

  /** Set a single neuron's line by hand, keeping how sharp it is. */
  setLine(tilt: number, shift: number) {
    const len = Math.max(3, Math.hypot(this.W2[0], this.W2[1]));
    const t = (tilt * Math.PI) / 180;
    this.W2[0] = Math.cos(t) * len; this.W2[1] = Math.sin(t) * len;
    this.b2 = -shift * len;
  }
}
