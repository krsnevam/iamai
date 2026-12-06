"use client";

/** Shared parts of the lesson simulations: the frame, a labelled slider, chart scales and a seeded random. */
import { useEffect, useRef, type ReactNode } from "react";

export function Sim({ title, task, children, result }: { title: string; task: ReactNode; children: ReactNode; result?: ReactNode }) {
  return (
    <figure className="card stack sim" aria-label={title}>
      <figcaption className="stack tight">
        <span className="label">{title}</span>
        <span className="small"><b>Try it:</b> {task}</span>
      </figcaption>
      {children}
      {result && <p className="small sim-result" aria-live="polite">{result}</p>}
    </figure>
  );
}

export function Slide({ label, value, min, max, step = 1, show, onChange }: {
  label: string; value: number; min: number; max: number; step?: number; show?: string; onChange: (v: number) => void;
}) {
  return (
    <label className="field small sim-slide">
      <span>{label} <b className="num">{show ?? value}</b></span>
      <input type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} />
    </label>
  );
}

/** A linear scale from data to pixels. */
export const scale = (d0: number, d1: number, p0: number, p1: number) => (v: number) => p0 + ((v - d0) / (d1 - d0)) * (p1 - p0);

/** The same "random" numbers every time, so every reader sees the same data. */
export function seeded(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
/** Roughly bell-shaped noise from a seeded random. */
export const noise = (r: () => number) => (r() + r() + r() - 1.5) / 1.5;

/** Calls `tick` on every animation frame while `on` is true. Stops for readers who ask for less motion. */
export function useFrames(on: boolean, tick: () => boolean | void) {
  const cb = useRef(tick);
  useEffect(() => { cb.current = tick; });
  useEffect(() => {
    if (!on) return;
    let id = 0;
    const loop = () => {
      if (cb.current() === false) return;
      id = requestAnimationFrame(loop);
    };
    id = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(id);
  }, [on]);
}

export const calm = () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
