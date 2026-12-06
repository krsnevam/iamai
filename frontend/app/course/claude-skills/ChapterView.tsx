"use client";

import { useEffect, useRef, useState } from "react";
import { ChapterEnd, ChapterSteps, ChapterHeader, Frontier, Prose, Section, useCommon, useTries } from "@/components/Chapter";
import { IconMake, IconSkill } from "@/components/Icons";
import { TypedReply } from "@/components/Typed";
import { Rich, useMessages } from "@/lib/i18n";
import en from "@/messages/en/claude-skills.json";
import hi from "@/messages/hi/claude-skills.json";
import kn from "@/messages/kn/claude-skills.json";

const MESSAGES = { en, hi, kn };
const CHAPTER = "claude-skills";

/** Which skill on the shelf each request matches, in the order of `shelf.requests`; null when none does. */
const MATCH: (number | null)[] = [0, 1, 2, null];
/** How long the pretend assistant "reads the descriptions" before it opens a skill. */
const SCAN_MS = 900;
/** The colour band for each kind of file, in the order of `files.kinds`. */
const FILE_KIND = ["docx", "xlsx", "pptx", "pdf"];
const FRONTIER = ["agent-security", "overreliance"] as const;

export function ChapterView() {
  const { mark } = useTries(CHAPTER);
  const m = useMessages(MESSAGES);
  return (
    <ChapterSteps>
      <ChapterHeader id={CHAPTER} lede={m.lede} />

      <Section id="shelf" kicker={m.shelf.kicker} title={m.shelf.title}>
        <Prose>
          <p>{m.shelf.why}</p>
          <p><Rich text={m.shelf.try} /></p>
        </Prose>
        <Shelf onAll={() => mark("shelf")} />
      </Section>

      <Section id="files" kicker={m.files.kicker} title={m.files.title}>
        <Prose>
          <p>{m.files.why}</p>
          <p><Rich text={m.files.try} /></p>
        </Prose>
        <Files onMade={() => mark("file")} />
      </Section>

      <Section id="build" kicker={m.build.kicker} title={m.build.title}>
        <Prose>
          <p>{m.build.why}</p>
          <p><Rich text={m.build.try} /></p>
        </Prose>
        <Build onSaved={() => mark("build")} />
      </Section>

      <Section id="safe" kicker={m.safe.kicker} title={m.safe.title}>
        <ul className="stack tight limits">
          {m.safe.items.map((text) => <li key={text}><Rich text={text} /></li>)}
        </ul>
      </Section>

      <Frontier intro={m.frontier.intro} items={FRONTIER.map((id) => ({ id, saw: m.frontier.saw[id] }))} />

      <ChapterEnd id={CHAPTER} />
    </ChapterSteps>
  );
}

/** A shelf of three skills. A request arrives, every description is read, and only the matching skill opens. */
function Shelf({ onAll }: { onAll: () => void }) {
  const m = useMessages(MESSAGES).shelf;
  const typing = useCommon().chat.typing;
  const [req, setReq] = useState<number | null>(null);
  const [scanning, setScanning] = useState(false);
  const [run, setRun] = useState(0);
  const [sent, setSent] = useState<number[]>([]);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  function send(i: number) {
    setReq(i);
    setScanning(true);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => { setScanning(false); setRun((r) => r + 1); }, SCAN_MS);
    const next = sent.includes(i) ? sent : [...sent, i];
    setSent(next);
    if (next.length === m.requests.length && sent.length < m.requests.length) onAll();
  }
  const open = req !== null && !scanning ? MATCH[req] : null;
  return (
    <div className="card stack cw">
      <div className="shelf" aria-label={m.shelfLabel}>
        <span className="tiny muted label">{m.shelfLabel}</span>
        <div className="shelf-row">
          {m.skills.map((s, i) => (
            <div key={s.name} className={`skillcard${scanning ? " scan" : ""}${open === i ? " open" : ""}${req !== null && !scanning && open !== i ? " dim" : ""}`}
                 style={{ animationDelay: `${i * 120}ms` }}>
              <b><IconSkill /> {s.name}</b>
              <span className="tiny muted">{m.useWhen}: {s.when}</span>
              {open === i && <span className="inside small">{s.inside}</span>}
            </div>
          ))}
        </div>
      </div>
      <div className="cw-win">
        <div className="cw-msgs" aria-live="polite">
          {req === null ? <p className="small muted tour-empty">{m.try.replace(/\*\*/g, "")}</p> : <>
            <div className="cw-msg me" key={`q${req}-${run}`}>{m.requests[req].ask}</div>
            {!scanning && (
              <TypedReply key={`r${run}`} text={m.requests[req].reply} run={run} label={typing}>
                {open === null
                  ? <span className="tiny muted">{m.noMatch}</span>
                  : <span className="badge ok"><IconSkill /> {m.skills[open].name}</span>}
              </TypedReply>
            )}
          </>}
        </div>
        <div className="cw-compose">
          <div className="chips">
            {m.requests.map((r, i) => (
              <button key={r.ask} className={`chip tool${req === i ? " on" : ""}${sent.includes(i) ? " seen" : ""}`} aria-pressed={req === i} onClick={() => send(i)}>
                {m.send}: {r.ask}
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

/** Ask for a file: it is put together, then sits ready to download. (A picture of it: nothing is downloaded.) */
function Files({ onMade }: { onMade: () => void }) {
  const m = useMessages(MESSAGES).files;
  const [kind, setKind] = useState<number | null>(null);
  const [ready, setReady] = useState(false);
  const [run, setRun] = useState(0);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  function pick(i: number) {
    setKind(i);
    setReady(false);
    setRun((r) => r + 1);
    clearTimeout(timer.current);
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    timer.current = setTimeout(() => { setReady(true); onMade(); }, calm ? 0 : 1800);
  }
  return (
    <div className="card stack cw">
      <div className="chips" role="group" aria-label={m.try.replace(/\*\*/g, "")}>
        {m.kinds.map((k, i) => <button key={k.label} className={`chip tool${kind === i ? " on" : ""}`} aria-pressed={kind === i} onClick={() => pick(i)}>{k.label}</button>)}
      </div>
      {kind !== null && (
        <div className="cw-win">
          <div className="cw-msgs" aria-live="polite">
            <div className="cw-msg me" key={`a${run}`}>{m.kinds[kind].ask}</div>
            <div className={`filecard ${FILE_KIND[kind]}${ready ? " ready" : ""}`} key={`f${run}`}>
              <span className="fileicon big" aria-hidden="true">{FILE_KIND[kind].toUpperCase()}<i /><i /><i /></span>
              <span className="stack tight grow">
                <b lang="en">{m.kinds[kind].file}</b>
                <span className="tiny muted">{ready ? m.ready : m.making}</span>
                {!ready && <span className="filebar" aria-hidden="true"><i /></span>}
              </span>
              {ready && <span className="dl" aria-hidden="true">↓</span>}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/** Make a skill by answering questions. The skill card fills in as you answer; then save it and see it used. */
function Build({ onSaved }: { onSaved: () => void }) {
  const m = useMessages(MESSAGES).build;
  const typing = useCommon().chat.typing;
  const [answers, setAnswers] = useState<number[]>([]);
  const [saved, setSaved] = useState(false);
  const end = useRef<HTMLDivElement>(null);
  const step = answers.length;
  const q = m.questions[step];
  const finished = step >= m.questions.length;
  useEffect(() => { if (step > 0 || saved) end.current?.scrollIntoView({ block: "nearest", behavior: "smooth" }); }, [step, saved]);
  return (
    <div className="card cw build-skill">
      <div className="cw-win">
        <div className="cw-msgs" aria-live="polite">
          <div className="cw-msg me">{m.start}</div>
          {m.questions.slice(0, step).map((qq, i) => (
            <div key={qq.q} className="stack tight">
              <div className="cw-msg ai">{qq.q}</div>
              <div className="cw-msg me">{qq.options[answers[i]]}</div>
            </div>
          ))}
          {!finished && <TypedReply key={`q${step}`} text={q.q} run={step} label={typing} />}
          {saved && <>
            <div className="cw-msg me">{m.test}</div>
            <TypedReply text={m.result} run="result" label={typing}>
              <span className="badge ok"><IconSkill /> {m.card}</span>
            </TypedReply>
          </>}
          <div ref={end} />
        </div>
        <div className="cw-compose">
          {!finished && (
            <div className="chips" role="group" aria-label={q.q}>
              {q.options.map((o, k) => <button key={o} className="chip tool" onClick={() => setAnswers([...answers, k])}>{o}</button>)}
            </div>
          )}
          {finished && !saved && <button className="btn pulse" onClick={() => { setSaved(true); onSaved(); }}><IconSkill /> {m.save}</button>}
          {saved && <button className="btn secondary sm" onClick={() => { setAnswers([]); setSaved(false); }}>{m.again}</button>}
        </div>
      </div>
      <aside className={`skillcard big${saved ? " saved" : ""}`} aria-label={m.card}>
        <b><IconSkill /> {m.card}</b>
        <span className="tiny muted">{m.cardWhen}</span>
        <dl>
          {m.questions.map((qq, i) => (
            <div key={qq.label} className={i < step ? "filled" : ""}>
              <dt>{qq.label}</dt>
              <dd>{i < step ? qq.options[answers[i]] : "…"}</dd>
            </div>
          ))}
        </dl>
        {saved && <span className="badge ok saved-badge"><IconMake /> {m.saved}</span>}
      </aside>
    </div>
  );
}
