"use client";

/**
 * Reads a part of the page aloud with the device's own voice (the browser's speech synthesis).
 * Nothing is sent anywhere and it costs nothing; how good it sounds depends on the visitor's device.
 *
 * Browsers differ a lot here, so this is defensive:
 * - it picks a voice for the page's language itself, and says so plainly when the device has none
 *   (otherwise a phone without a Kannada voice reads nothing, or reads Kannada with an English voice);
 * - it speaks one short sentence at a time (Chrome stops part-way through long passages);
 * - it keeps hold of the sentence being spoken (Chrome can otherwise lose it and never move on);
 * - if a voice fails it tries again with the device's default, and if that fails too it says so instead of going quiet;
 * - "Pause" stops and remembers the sentence, "Carry on" starts that sentence again
 *   (the browser's own pause and resume do not work on Android).
 */
import { useEffect, useRef, useState, useSyncExternalStore, type RefObject } from "react";
import { LANGUAGES } from "@/lib/locales";

const READABLE = "h2, h3, p, li, dt, dd, blockquote";
// Folded explanation (details.more) is still read aloud; other dropdowns, such as answers to reveal, are not.
const SKIP = "button, figure, canvas, nav, details:not(.more), summary, textarea, pre, .kicker, .label, .tiny, [aria-hidden='true'], .sr-only, [data-noread]";
const LANG: Record<string, string> = Object.fromEntries(Object.entries(LANGUAGES).map(([code, l]) => [code, l.speech]));
const LONGEST = 180;

/** Split long text into pieces a browser will speak in one go: at sentence ends, then at commas or semicolons. */
function pieces(text: string): string[] {
  const out: string[] = [];
  for (const s of text.match(/[^.!?।॥]+[.!?।॥…]+["”’)]*|[^.!?।॥]+$/g) ?? [text]) {
    let rest = s.trim();
    while (rest.length > LONGEST) {
      const cut = Math.max(rest.lastIndexOf(", ", LONGEST), rest.lastIndexOf("; ", LONGEST), rest.lastIndexOf(": ", LONGEST));
      const at = cut > 40 ? cut + 1 : rest.lastIndexOf(" ", LONGEST) > 40 ? rest.lastIndexOf(" ", LONGEST) : LONGEST;
      out.push(rest.slice(0, at).trim());
      rest = rest.slice(at).trim();
    }
    if (rest) out.push(rest);
  }
  return out;
}

/** The text of a container, a short piece at a time, leaving out controls and widgets. */
function sentences(root: HTMLElement): string[] {
  const parts: string[] = [];
  root.querySelectorAll<HTMLElement>(READABLE).forEach((el) => {
    if (el.closest(SKIP) || el.parentElement?.closest(READABLE)) return;
    // A closed dropdown's text is not rendered, so innerText is empty there: read its source text instead.
    const text = ((el.closest("details:not([open])") ? el.textContent : el.innerText) || "").replace(/\s+/g, " ").trim();
    if (text) parts.push(/[.!?:…”"।]$/.test(text) ? text : `${text}.`);
  });
  return parts.flatMap(pieces).filter((t) => /[\p{L}\p{N}]/u.test(t));
}

/** The best voice on this device for a language, or null if it has none. */
function voiceFor(lang: string): SpeechSynthesisVoice | null {
  const voices = window.speechSynthesis.getVoices();
  const norm = (s: string) => s.replace("_", "-").toLowerCase();
  const want = norm(lang);
  const base = want.split("-")[0];
  const exact = voices.filter((v) => norm(v.lang) === want);
  const near = voices.filter((v) => norm(v.lang).split("-")[0] === base);
  const pick = (list: SpeechSynthesisVoice[]) => list.find((v) => v.localService) ?? list[0];
  return pick(exact) ?? pick(near) ?? null;
}

// Voices arrive late in some browsers (Chrome loads them after the page), so components re-render when they do.
function subscribeVoices(cb: () => void) {
  const synth = window.speechSynthesis;
  synth.addEventListener?.("voiceschanged", cb);
  return () => synth.removeEventListener?.("voiceschanged", cb);
}
const voiceCount = () => ("speechSynthesis" in window ? window.speechSynthesis.getVoices().length : -1);
const noVoiceCount = () => -1;

type Words = { pause: string; resume: string; stop: string; noVoice: string; failed: string };

export function Listen({ target, label, words }: { target: RefObject<HTMLElement | null>; label: string; words: Words }) {
  const voices = useSyncExternalStore(subscribeVoices, voiceCount, noVoiceCount);
  const [state, setState] = useState<"idle" | "playing" | "paused">("idle");
  const [problem, setProblem] = useState<"noVoice" | "failed" | null>(null);
  const run = useRef(0);
  const at = useRef(0);
  const queue = useRef<string[]>([]);
  const speaking = useRef<SpeechSynthesisUtterance | null>(null);

  useEffect(() => () => {
    run.current += 1;
    if ("speechSynthesis" in window) window.speechSynthesis.cancel();
  }, []);

  if (voices < 0) return null; // no speech on this browser at all

  const langOf = () => {
    const code = target.current?.closest("[lang]")?.getAttribute("lang") || "en";
    return LANG[code] ?? code;
  };

  function speakFrom(i: number) {
    const synth = window.speechSynthesis;
    const lang = langOf();
    const voice = voiceFor(lang);
    // A page in Hindi or Kannada read by an English voice is gibberish: say what to do instead.
    if (!voice && !lang.startsWith("en") && synth.getVoices().length > 0) {
      setProblem("noVoice");
      setState("idle");
      return;
    }
    const mine = ++run.current;
    // Only cancel when something is playing: Chrome can drop speech asked for right after a cancel.
    if (synth.speaking || synth.pending) synth.cancel();
    if (synth.paused) synth.resume(); // a browser left paused silently holds back everything after
    let spoke = false;
    // Some voices fail on some devices. Before giving up, try again with less: no chosen voice, then no language.
    let attempt = 0;
    const next = (k: number) => {
      if (mine !== run.current) return;
      at.current = k;
      if (k >= queue.current.length) {
        speaking.current = null;
        at.current = 0;
        return setState("idle");
      }
      const u = new SpeechSynthesisUtterance(queue.current[k]);
      if (attempt < 2) u.lang = lang;
      if (voice && attempt < 1) u.voice = voice;
      u.onstart = () => { spoke = true; };
      u.onend = () => { spoke = true; next(k + 1); };
      u.onerror = (e) => {
        if (mine !== run.current || e.error === "interrupted" || e.error === "canceled") return;
        if (!spoke && attempt < 2 && (lang.startsWith("en") || attempt < 1)) {
          attempt += 1;
          return next(k);
        }
        setProblem(e.error === "language-unavailable" || e.error === "voice-unavailable" ? "noVoice" : "failed");
        setState("idle");
      };
      speaking.current = u;
      synth.speak(u);
    };
    setState("playing");
    // Speak inside the tap itself: iPhones refuse speech that does not start straight from a tap.
    next(i);
  }

  function play() {
    const root = target.current;
    if (!root) return;
    queue.current = sentences(root);
    if (!queue.current.length) return;
    setProblem(null);
    speakFrom(0);
  }

  function pause() {
    run.current += 1;
    window.speechSynthesis.cancel();
    setState("paused");
  }

  function stop() {
    run.current += 1;
    window.speechSynthesis.cancel();
    at.current = 0;
    setState("idle");
  }

  return (
    <span className="row listen" style={{ gap: 4 }}>
      {state === "idle" && <button className="btn secondary sm" onClick={play}><span aria-hidden="true">▶ </span>{label}</button>}
      {state === "playing" && <button className="btn secondary sm" onClick={pause}>{words.pause}</button>}
      {state === "paused" && <button className="btn secondary sm" onClick={() => speakFrom(at.current)}>{words.resume}</button>}
      {state !== "idle" && <button className="btn quiet sm" onClick={stop}>{words.stop}</button>}
      {problem && <span className="small muted" role="status">{words[problem]}</span>}
    </span>
  );
}
