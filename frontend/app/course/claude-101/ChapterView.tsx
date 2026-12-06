"use client";

import { useState, type ReactNode } from "react";
import { ChapterEnd, ChapterSteps, ChapterHeader, Frontier, Prose, Section, useCommon, useTries } from "@/components/Chapter";
import { IconFile, IconFolder, IconMake, IconSearch } from "@/components/Icons";
import { TypedReply } from "@/components/Typed";
import { Rich, useMessages } from "@/lib/i18n";
import { fill } from "@/lib/locales";
import en from "@/messages/en/claude-101.json";
import hi from "@/messages/hi/claude-101.json";
import kn from "@/messages/kn/claude-101.json";

const MESSAGES = { en, hi, kn };
const CHAPTER = "claude-101";

const TOOLS = ["file", "search", "make", "project"] as const;
type Tool = (typeof TOOLS)[number];
const ICON: Record<Tool, ReactNode> = { file: <IconFile />, search: <IconSearch />, make: <IconMake />, project: <IconFolder /> };
/** The best tool for each job in "Pick the right tool", in the order of `which.jobs`; "none" means ask a person. */
const BEST: (Tool | "none")[] = ["file", "search", "make", "project", "none"];
const FRONTIER = ["overreliance", "sycophancy-honesty"] as const;

export function ChapterView() {
  const { mark } = useTries(CHAPTER);
  const m = useMessages(MESSAGES);
  return (
    <ChapterSteps>
      <ChapterHeader id={CHAPTER} lede={m.lede} />

      <Section id="tour" kicker={m.tour.kicker} title={m.tour.title}>
        <Prose>
          <p>{m.tour.why}</p>
          <p><Rich text={m.tour.try} /></p>
        </Prose>
        <Tour onAll={() => mark("tour")} />
      </Section>

      <Section id="which" kicker={m.which.kicker} title={m.which.title}>
        <Prose><p><Rich text={m.which.try} /></p></Prose>
        <Which onAll={() => mark("which")} />
      </Section>

      <Section id="you" kicker={m.you.kicker} title={m.you.title}>
        <Prose>
          <p>{m.you.why}</p>
          <p><Rich text={m.you.try} /></p>
        </Prose>
        <People onAll={() => mark("you")} />
      </Section>

      <Section id="habits" kicker={m.habits.kicker} title={m.habits.title}>
        <ul className="stack tight limits">
          {m.habits.items.map((text) => <li key={text}><Rich text={text} /></li>)}
        </ul>
      </Section>

      <Frontier intro={m.frontier.intro} items={FRONTIER.map((id) => ({ id, saw: m.frontier.saw[id] }))} />

      <ChapterEnd id={CHAPTER} />
    </ChapterSteps>
  );
}

/** A pretend assistant window. Each tool button plays a short scene of what that tool does. */
function Tour({ onAll }: { onAll: () => void }) {
  const m = useMessages(MESSAGES).tour;
  const typing = useCommon().chat.typing;
  const [tool, setTool] = useState<Tool | null>(null);
  const [run, setRun] = useState(0);
  const [seen, setSeen] = useState<Tool[]>([]);
  const t = m.tools;
  function pick(id: Tool) {
    setTool(id);
    setRun((r) => r + 1);
    const next = seen.includes(id) ? seen : [...seen, id];
    setSeen(next);
    if (next.length === TOOLS.length && seen.length < TOOLS.length) onAll();
  }
  const ask = tool ? t[tool].ask : "";
  const reply = tool ? t[tool].reply : "";
  return (
    <div className="card stack cw">
      <div className={`cw-win tour${tool === "make" || tool === "project" ? " with-panel" : ""}`}>
        <div className="cw-head"><span className="dot" aria-hidden="true" />{m.window}{tool === "project" && <span className="tiny muted"> · {t.project.where}</span>}</div>
        <div className="tour-body">
          <div className="cw-msgs" aria-live="polite">
            {!tool && <p className="small muted tour-empty">{m.pick}</p>}
            {tool === "file" && <div className="attach" key={`f${run}`}><span className="fileicon" aria-hidden="true">PDF</span><span lang="en">{t.file.file}</span></div>}
            {tool && <div className="cw-msg me" key={`a${run}`}>{ask}</div>}
            {tool && (
              <TypedReply key={`r${run}`} text={reply} run={run} label={typing}>
                {tool === "search" && <span className="badge info source"><IconSearch /> {t.search.source}</span>}
              </TypedReply>
            )}
          </div>
          {tool === "make" && (
            <aside className="panel" key={`p${run}`} aria-label={t.make.panel}>
              <b>{t.make.panel}</b>
              <ul>{t.make.items.map((x, i) => <li key={x} style={{ animationDelay: `${900 + i * 260}ms` }}><span className="box" aria-hidden="true" />{x}</li>)}</ul>
            </aside>
          )}
          {tool === "project" && (
            <aside className="panel folder" key={`p${run}`} aria-label={t.project.where}>
              <b><IconFolder /> {t.project.where}</b>
              <ul>{t.project.files.map((x, i) => <li key={x} style={{ animationDelay: `${200 + i * 220}ms` }}><IconMake /> {x}</li>)}</ul>
            </aside>
          )}
        </div>
        <div className="cw-compose">
          <div className="chips" role="group" aria-label={m.pick}>
            {TOOLS.map((id) => (
              <button key={id} className={`chip tool${tool === id ? " on" : ""}${seen.includes(id) ? " seen" : ""}`} aria-pressed={tool === id} onClick={() => pick(id)}>
                {ICON[id]} {t[id].name}
              </button>
            ))}
          </div>
          <span className="tiny muted num">{fill(m.seen, { n: seen.length, total: TOOLS.length })}</span>
        </div>
      </div>
      {tool && <p className="note info small when" key={`w${run}`}>{t[tool].when}</p>}
      <p className="tiny muted">{m.note}</p>
    </div>
  );
}

/** Five everyday jobs; for each the reader picks a tool, or a person. */
function Which({ onAll }: { onAll: () => void }) {
  const m = useMessages(MESSAGES);
  const w = m.which;
  const [picks, setPicks] = useState<Record<number, Tool | "none">>({});
  const options: (Tool | "none")[] = [...TOOLS, "none"];
  return (
    <div className="stack">
      {w.jobs.map((j, i) => {
        const p = picks[i];
        const right = p === BEST[i];
        return (
          <div key={j.job} className={`card stack tight job${p ? (right ? " quiz-right" : " quiz-wrong") : ""}`}>
            <p><b>{j.job}</b></p>
            <div className="chips" role="group" aria-label={j.job}>
              {options.map((o) => (
                <button key={o} className={`chip tool${p === o ? " on" : ""}`} aria-pressed={p === o} disabled={right}
                        onClick={() => {
                          const next = { ...picks, [i]: o };
                          setPicks(next);
                          if (BEST.every((b, k) => next[k] === b)) onAll();
                        }}>
                  {o === "none" ? w.none : <>{ICON[o]} {m.tour.tools[o].name}</>}
                </button>
              ))}
            </div>
            {p && <p className="small" role="status"><b>{right ? w.right : w.wrong}</b> {right && j.why}</p>}
          </div>
        );
      })}
    </div>
  );
}

/** One question, answered for three different people: what "tell it about you" changes. */
function People({ onAll }: { onAll: () => void }) {
  const m = useMessages(MESSAGES).you;
  const typing = useCommon().chat.typing;
  const [who, setWho] = useState<number | null>(null);
  const [run, setRun] = useState(0);
  const [seen, setSeen] = useState<number[]>([]);
  return (
    <div className="card stack cw">
      <div className="row" role="group" aria-label={m.asks}>
        <span className="small muted">{m.asks}</span>
        {m.people.map((p, i) => (
          <button key={p.who} className={`chip tool${who === i ? " on" : ""}`} aria-pressed={who === i}
                  onClick={() => {
                    setWho(i);
                    setRun((r) => r + 1);
                    const next = seen.includes(i) ? seen : [...seen, i];
                    setSeen(next);
                    if (next.length === m.people.length && seen.length < m.people.length) onAll();
                  }}>{p.who}</button>
        ))}
      </div>
      <div className="cw-win">
        <div className="cw-msgs" aria-live="polite">
          {who === null ? <p className="small muted tour-empty">{m.asks}</p> : <>
            <div className="cw-msg me" key={`q${run}`}><span className="tiny who-tag">{m.people[who].who}</span>{"\n"}{m.question}</div>
            <TypedReply key={`r${run}`} text={m.people[who].reply} run={run} label={typing} />
          </>}
        </div>
      </div>
      <p className="tiny muted">{m.note}</p>
    </div>
  );
}
