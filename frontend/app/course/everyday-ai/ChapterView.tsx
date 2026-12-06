"use client";

import { useState } from "react";
import { ChapterEnd, ChapterSteps, ChapterHeader, CopyButton, Frontier, Prose, Section, useTries } from "@/components/Chapter";
import { Rich, useMessages } from "@/lib/i18n";
import { fill } from "@/lib/locales";
import { Scene, SCENE_ORDER } from "./Scenes";
import MESSAGES from "@/messages/all/everyday-ai";

const CHAPTER = "everyday-ai";

/** The open problems this chapter ends on; what the reader saw of each is in the messages under frontier.saw. */
const FRONTIER = ["synthetic-media-provenance", "misuse-safeguards", "capability-measurement"] as const;

export function ChapterView() {
  const { mark } = useTries(CHAPTER);
  const m = useMessages(MESSAGES);
  // The plan is one block of text, so it copies and pastes as written.
  const plan = m.plan.lines.join("\n");
  return (
    <ChapterSteps>
      <ChapterHeader id={CHAPTER} lede={m.lede} />

      <Section id="scams" kicker={m.scams.kicker} title={m.scams.title}>
        <Prose><p><Rich text={m.scams.try} /></p></Prose>
        <Scenarios onDone={() => mark("scams")} />
        <Prose><p><Rich text={m.scams.pattern} /></p></Prose>
      </Section>

      <Section id="plan" kicker={m.plan.kicker} title={m.plan.title}>
        <Prose><p>{m.plan.intro}</p></Prose>
        <div className="card stack tight">
          <div className="row between"><h3>{m.plan.cardTitle}</h3><CopyButton text={plan} onCopied={() => mark("plan")} /></div>
          <p className="small template-text">{plan}</p>
        </div>
      </Section>

      <Section id="claims" kicker={m.claims.kicker} title={m.claims.title}>
        <Prose><p><Rich text={m.claims.intro} /></p></Prose>
        <Headlines onAll={() => mark("headline")} />
      </Section>

      <Frontier intro={m.frontier.intro} items={FRONTIER.map((id) => ({ id, saw: m.frontier.saw[id] }))} />

      <ChapterEnd id={CHAPTER} />
    </ChapterSteps>
  );
}

function Scenarios({ onDone }: { onDone: () => void }) {
  const m = useMessages(MESSAGES).scams;
  const [picks, setPicks] = useState<Record<number, number>>({});
  // Each situation says which of its choices is the safe one (`best`, counting from 0), so new ones need no code.
  const best = m.scenarios.map((s) => s.best);
  return (
    <div className="stack">
      {m.scenarios.map((s, i) => {
        const p = picks[i];
        const chosen = p === undefined ? null : s.options[p];
        const right = p === best[i];
        return (
          <div key={i} className="card stack tight scenario">
            <h3>{s.title}</h3>
            {SCENE_ORDER[i] && <Scene kind={SCENE_ORDER[i]} s={m.scenes} />}
            <p className="small">{s.story}</p>
            <div className="choices" role="group" aria-label={fill(m.groupLabel, { title: s.title })}>
              {s.options.map((o, j) => (
                <button key={j} className={`choice ${p === j ? (right ? "right" : "wrong") : ""}`} disabled={right} aria-pressed={p === j}
                        onClick={() => {
                          const next = { ...picks, [i]: j };
                          setPicks(next);
                          if (best.every((b, k) => next[k] === b)) onDone();
                        }}>
                  <span style={{ textAlign: "left" }}>{o.text}</span>
                </button>
              ))}
            </div>
            {chosen && <p className="small" role="status"><b>{right ? m.best : m.wrong}</b> {chosen.why}</p>}
          </div>
        );
      })}
    </div>
  );
}

function Headlines({ onAll }: { onAll: () => void }) {
  const m = useMessages(MESSAGES).claims;
  const [open, setOpen] = useState<string[]>([]);
  const total = m.headlines.reduce((n, h) => n + h.questions.length, 0);
  return (
    <div className="stack">
      {m.headlines.map((h, i) => (
        <div key={i} className="card stack tight">
          <p className="headline">&ldquo;{h.text}&rdquo;</p>
          <ul className="stack tight q-list">
            {h.questions.map(({ q, a }, j) => {
              const key = `${i}-${j}`, on = open.includes(key);
              return (
                <li key={j}>
                  <button className="btn secondary sm" aria-expanded={on} onClick={() => {
                    if (on) return;
                    const next = [...open, key];
                    setOpen(next);
                    if (next.length === total) onAll();
                  }}>{q}</button>
                  {on && <p className="small" style={{ marginTop: 6 }}>{a}</p>}
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </div>
  );
}
