"use client";

/**
 * Reads a part of the page aloud with the device's own voice (the browser's speech synthesis).
 * Nothing is sent anywhere and it costs nothing; how good it sounds depends on the visitor's device.
 */
import { useEffect, useRef, useState, useSyncExternalStore, type RefObject } from "react";

const none = () => () => {};
const READABLE = "h2, h3, p, li, dt, dd, blockquote";
const SKIP = "button, figure, canvas, nav, details, textarea, pre, .kicker, .label, .tiny, [aria-hidden='true'], .sr-only, [data-noread]";

/** The text of a container, sentence by sentence, leaving out controls and widgets. */
function sentences(root: HTMLElement): string[] {
  const parts: string[] = [];
  root.querySelectorAll<HTMLElement>(READABLE).forEach((el) => {
    if (el.closest(SKIP) || el.parentElement?.closest(READABLE)) return;
    const text = (el.innerText || "").replace(/\s+/g, " ").trim();
    if (text) parts.push(/[.!?:…”"]$/.test(text) ? text : `${text}.`);
  });
  // Short pieces, one at a time: some browsers stop speaking part-way through a long passage.
  return parts.flatMap((t) => t.match(/[^.!?]+[.!?…]+["”’)]*|[^.!?]+$/g) ?? [t]).map((t) => t.trim()).filter(Boolean);
}

type Words = { pause: string; resume: string; stop: string };

export function Listen({ target, label, words }: { target: RefObject<HTMLElement | null>; label: string; words: Words }) {
  const supported = useSyncExternalStore(none, () => "speechSynthesis" in window, () => false);
  const [state, setState] = useState<"idle" | "playing" | "paused">("idle");
  const run = useRef(0);

  useEffect(() => () => {
    run.current += 1;
    if ("speechSynthesis" in window) window.speechSynthesis.cancel();
  }, []);

  if (!supported) return null;

  function play() {
    const root = target.current;
    if (!root) return;
    const queue = sentences(root);
    if (!queue.length) return;
    const synth = window.speechSynthesis;
    synth.cancel();
    const mine = ++run.current;
    // Speak in the language of the text: a translated chapter sits inside an element marked with its language.
    const code = root.closest("[lang]")?.getAttribute("lang") || "en";
    const lang = { hi: "hi-IN", kn: "kn-IN", en: "en" }[code] ?? code;
    const next = (i: number) => {
      if (mine !== run.current) return;
      if (i >= queue.length) return setState("idle");
      const u = new SpeechSynthesisUtterance(queue[i]);
      u.lang = lang;
      u.rate = 1;
      u.onend = () => next(i + 1);
      u.onerror = () => mine === run.current && setState("idle");
      synth.speak(u);
    };
    setState("playing");
    next(0);
  }

  function stop() {
    run.current += 1;
    window.speechSynthesis.cancel();
    setState("idle");
  }

  return (
    <span className="row listen" style={{ gap: 4 }}>
      {state === "idle" && <button className="btn secondary sm" onClick={play}><span aria-hidden="true">▶ </span>{label}</button>}
      {state === "playing" && <button className="btn secondary sm" onClick={() => { window.speechSynthesis.pause(); setState("paused"); }}>{words.pause}</button>}
      {state === "paused" && <button className="btn secondary sm" onClick={() => { window.speechSynthesis.resume(); setState("playing"); }}>{words.resume}</button>}
      {state !== "idle" && <button className="btn quiet sm" onClick={stop}>{words.stop}</button>}
    </span>
  );
}
