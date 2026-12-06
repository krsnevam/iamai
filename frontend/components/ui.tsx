"use client";

import { useRef, useState, type CSSProperties, type KeyboardEvent, type ReactNode } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { pct } from "@/lib/api";
import type { Change, Grade } from "@/lib/types";

export function Loading({ label = "Loading" }: { label?: string }) {
  return (
    <div className="skeleton" role="status" aria-label={label}>
      <span /><span /><span />
    </div>
  );
}

export function ErrorNote({ error, retry }: { error: { message: string } | string | null; retry?: () => void }) {
  if (!error) return null;
  return (
    <div className="note error" role="alert">
      <p>{typeof error === "string" ? error : error.message}</p>
      {retry && <button className="btn secondary sm" onClick={retry}>Try again</button>}
    </div>
  );
}

export function Md({ children }: { children: string }) {
  return (
    <div className="prose">
      <ReactMarkdown remarkPlugins={[remarkGfm]}>{children}</ReactMarkdown>
    </div>
  );
}

export function Badge({ tone, children }: { tone?: "ok" | "warn" | "bad" | "info"; children: ReactNode }) {
  return <span className={`badge ${tone ?? ""}`}>{children}</span>;
}

/** How well a concept is known, as a bar with the "you've got it" line at 80% marked. */
export function Meter({ p, label, threshold = 0.8 }: { p: number; label: string; threshold?: number }) {
  return (
    <div className="meter" role="meter" aria-label={`How well you know ${label}`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct(p)}
         aria-valuetext={`${pct(p)}%${p >= threshold ? ", learned" : ""}`}>
      <div className="meter-track">
        <div className={`meter-fill ${p >= threshold ? "full" : ""}`} style={{ width: `${pct(p)}%` }} />
        <div className="meter-tick" style={{ left: `${threshold * 100}%` }} />
      </div>
      <span className="meter-val">{pct(p)}%</span>
    </div>
  );
}

const BURST = Array.from({ length: 10 }, (_, i) => {
  const a = (i / 10) * Math.PI * 2;
  return { "--dx": `${Math.round(Math.cos(a) * 28)}px`, "--dy": `${Math.round(Math.sin(a) * 22)}px` } as CSSProperties;
});

/** A badge with a small burst of colour, for something just learned. */
export function Celebrate({ children }: { children: ReactNode }) {
  return (
    <span className="celebrate">
      {BURST.map((st, i) => <i key={i} style={st} aria-hidden="true" />)}
      <span className="badge ok fresh">{children}</span>
    </span>
  );
}

export function Changes({ changes, empty }: { changes: Change[]; empty?: string }) {
  if (!changes.length) return empty ? <p className="small muted">{empty}</p> : null;
  return (
    <div>
      <p className="label">Your progress moved</p>
      <ul className="changes">
        {changes.map((c) => (
          <li key={c.concept_id}>
            {c.name}: <span className="num">{pct(c.before)}% → {pct(c.after)}%</span>{" "}
            {c.newly_mastered && <Celebrate>Learned</Celebrate>}
          </li>
        ))}
      </ul>
    </div>
  );
}

export function Typing({ label = "Thinking" }: { label?: string }) {
  return <span className="typing bubble" role="status" aria-label={label}><i /><i /><i /></span>;
}

export function Rubric({ grade }: { grade: Grade }) {
  return (
    <div className={`note ${grade.passed ? "ok" : "warn"}`} role="status">
      <p><strong>{grade.passed ? "Nice, that covers it." : "Not quite yet."}</strong> {grade.overall}</p>
      {grade.points.length > 0 && (
        <ul className="checks">
          {grade.points.map((pt, i) => (
            <li key={i}>
              <span className={`mark ${pt.met ? "ok" : "no"}`}>{pt.met ? "✓ Got it" : "Missing"}</span>
              <span>{pt.point}{!pt.met && pt.feedback ? <span className="muted"> — {pt.feedback}</span> : null}</span>
            </li>
          ))}
        </ul>
      )}
      <p className="tiny muted">
        {grade.grader === "llm" ? "Checked by an AI against the key ideas." : "Checked automatically by looking for the key ideas in your words, so phrase them plainly."}
      </p>
    </div>
  );
}

/** A plain code editor. Tab indents; Escape then Tab leaves the field, so keyboard users are not trapped. */
export function CodeEditor({ value, onChange, label, rows = 16, readOnly = false }:
  { value: string; onChange: (v: string) => void; label: string; rows?: number; readOnly?: boolean }) {
  const ref = useRef<HTMLTextAreaElement>(null);
  const [escaped, setEscaped] = useState(false);

  function onKeyDown(e: KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === "Escape") {
      setEscaped(true);
      return;
    }
    if (e.key === "Tab" && !escaped && !e.shiftKey && !readOnly) {
      e.preventDefault();
      const el = e.currentTarget;
      const { selectionStart: s, selectionEnd: en } = el;
      const next = value.slice(0, s) + "    " + value.slice(en);
      onChange(next);
      requestAnimationFrame(() => {
        if (ref.current) ref.current.selectionStart = ref.current.selectionEnd = s + 4;
      });
      return;
    }
    if (e.key !== "Shift") setEscaped(false);
  }

  return (
    <div className="field">
      <label className="sr-only" htmlFor={`ed-${label}`}>{label}</label>
      <textarea id={`ed-${label}`} ref={ref} className="editor" rows={rows} value={value} readOnly={readOnly} spellCheck={false}
                autoCapitalize="off" autoCorrect="off" onChange={(e) => onChange(e.target.value)} onKeyDown={onKeyDown}
                onBlur={() => setEscaped(false)} aria-describedby={`ed-${label}-hint`} />
      <span id={`ed-${label}-hint`} className="hint">Tab adds an indent. To leave the editor with the keyboard, press Esc, then Tab.</span>
    </div>
  );
}

export const LABEL_TEXT: Record<string, { text: string; tone?: "ok" | "info"; help: string }> = {
  known: { text: "Expert-checked", tone: "ok", help: "A person checked this and nothing new has come in since." },
  believed: { text: "Backed by papers", tone: "info", help: "Quotes from research papers support this, but a person hasn't checked all of them yet." },
  unknown: { text: "Not enough evidence", help: "No papers have been linked to this yet, so we don't say how it's going." },
};

export function EpistemicBadge({ label }: { label: string }) {
  const l = LABEL_TEXT[label] ?? LABEL_TEXT.unknown;
  return <span className={`badge ${l.tone ?? ""}`} title={l.help}>{l.text}</span>;
}

export function ReadinessBadge({ state, label }: { state: string; label: string }) {
  return <Badge tone={state === "ready" ? "ok" : state === "close" ? "warn" : undefined}>{label}</Badge>;
}
