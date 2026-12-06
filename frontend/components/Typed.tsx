"use client";

import { useEffect, useState } from "react";

/**
 * A pretend assistant's reply, typed out: a moment of "writing" dots, then the text a few letters at a time.
 * Change `run` to start again. Shows the whole text at once for readers who ask their device for less motion.
 */
export function useTyped(text: string, run: number | string | null) {
  const [shown, setShown] = useState(0);
  const [thinking, setThinking] = useState(false);
  useEffect(() => {
    if (run === null) return;
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let timer: ReturnType<typeof setInterval> | undefined;
    const start = setTimeout(() => { setThinking(!calm); setShown(calm ? text.length : 0); }, 0);
    const wait = calm ? undefined : setTimeout(() => {
      setThinking(false);
      timer = setInterval(() => setShown((n) => {
        if (n >= text.length) { clearInterval(timer); return n; }
        return n + 3;
      }), 16);
    }, 650);
    return () => { clearTimeout(start); clearTimeout(wait); clearInterval(timer); };
  }, [text, run]);
  return { text: text.slice(0, shown), thinking, done: run !== null && !thinking && shown >= text.length };
}

/** The reply bubble: writing dots while it "thinks", then the text with a blinking caret. */
export function TypedReply({ text, run, label, children }: { text: string; run: number | string | null; label: string; children?: React.ReactNode }) {
  const t = useTyped(text, run);
  if (run === null) return null;
  if (t.thinking) return <div className="cw-msg ai typing" aria-label={label}><i /><i /><i /></div>;
  return (
    <div className="cw-msg ai">
      {/* Screen readers get the whole reply once, not every letter as it appears. */}
      <div className="reply" aria-hidden="true">{t.text}{!t.done && <span className="caret" />}</div>
      <span className="sr-only">{text}</span>
      {t.done && children}
    </div>
  );
}
