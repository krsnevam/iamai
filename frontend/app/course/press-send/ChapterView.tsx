"use client";

import { useState } from "react";
import { ChapterEnd, ChapterSteps, ChapterHeader, Frontier, Glossary, Prose, Section, useTries } from "@/components/Chapter";
import { Rich, useMessages } from "@/lib/i18n";
import { fill } from "@/lib/locales";
import en from "@/messages/en/press-send.json";
import hi from "@/messages/hi/press-send.json";
import kn from "@/messages/kn/press-send.json";

const CHAPTER = "press-send";
const MESSAGES = { en, hi, kn };

const WINDOW = 95; // words the demo model can see; real models see vastly more, but the effect is the same when a chat or document gets long enough
const FRONTIER = ["agent-security", "long-horizon-agents", "agent-evaluation"] as const;

const wc = (s: string) => s.split(/\s+/).filter(Boolean).length;

export function ChapterView() {
  const { mark } = useTries(CHAPTER);
  const m = useMessages(MESSAGES);
  return (
    <ChapterSteps>
      <ChapterHeader id={CHAPTER} lede={m.lede} />

      <Section id="stack" kicker={m.stack.kicker} title={m.stack.title}>
        <Prose>
          <p><Rich text={m.stack.memory} /></p>
          <p><Rich text={m.stack.try} vars={{ window: WINDOW }} /></p>
        </Prose>
        <ChatStack onShown={(n, dropped) => { if (n >= 3) mark("stack"); if (dropped) mark("forgets"); }} />
        <Prose>
          <p>{m.stack.real}</p>
          <p><Rich text={m.stack.memoryFeature} /></p>
        </Prose>
      </Section>

      <Section id="agent" kicker={m.agent.kicker} title={m.agent.title}>
        <Prose>
          <p><Rich text={m.agent.tools} /></p>
          <p><Rich text={m.agent.try} /></p>
        </Prose>
        <AgentLoop onDone={() => mark("agent")} />
      </Section>

      <Section id="inject" kicker={m.inject.kicker} title={m.inject.title}>
        <Prose>
          <p><Rich text={m.inject.catch} /></p>
          <p><Rich text={m.inject.try} /></p>
        </Prose>
        <Injection onCaught={() => mark("injection")} />
        <Prose>
          <p>{m.inject.habit}</p>
        </Prose>
      </Section>

      <Glossary words={m.glossary.map((g): [string, string] => [g.word, g.meaning])} />

      <Frontier intro={m.frontier.intro} items={FRONTIER.map((id) => ({ id, saw: m.frontier.saw[id] }))} />

      <ChapterEnd id={CHAPTER} />
    </ChapterSteps>
  );
}

/**
 * The chat after n of your messages: yours and the assistant's alternate, starting with yours. Which of them the
 * model still sees is worked out from their word counts, so it depends on the wording in each language.
 */
function layout(texts: string[], system: string, n: number, window: number) {
  const msgs = texts.slice(0, 2 * n - 1).map((text, k) => ({ mine: k % 2 === 0, text }));
  // Fill the window from the newest message backwards, as an app trimming a long chat would.
  let budget = window - wc(system);
  const seen = new Array(msgs.length).fill(false);
  for (let k = msgs.length - 1; k >= 0; k--) { const w = wc(msgs[k].text); if (w <= budget) { seen[k] = true; budget -= w; } else break; }
  return { msgs, seen, used: window - budget };
}

function ChatStack({ onShown }: { onShown: (turns: number, dropped: boolean) => void }) {
  const c = useMessages(MESSAGES).chat;
  const [n, setN] = useState(1);
  const [big, setBig] = useState(false);
  const win = big ? WINDOW * 4 : WINDOW;
  const { msgs, seen, used } = layout(c.messages, c.system, n, win);
  const last = n === (c.messages.length + 1) / 2;
  const allergySeen = seen[0];
  const reply = last ? (allergySeen ? c.cakeRemembers : c.cakeForgot) : null;
  const send = () => {
    const next = n + 1;
    setN(next);
    onShown(next, !layout(c.messages, c.system, next, win).seen[0]);
  };
  return (
    <div className="card stack">
      <div className="press-grid">
        <div className="stack tight">
          <span className="label">{c.youSee}</span>
          <div className="chat-log" style={{ maxHeight: 380 }}>
            {msgs.map((msg, k) => <div key={k} className={`msg ${msg.mine ? "me" : ""}`}><span className="who-said">{msg.mine ? c.you : c.assistant}</span><div className="bubble">{msg.text}</div></div>)}
            {reply && <div className="msg"><span className="who-said">{c.assistant}</span><div className={`bubble ${allergySeen ? "" : "bad-bubble"}`}>{reply}</div></div>}
          </div>
        </div>
        <div className="stack tight">
          <span className="label">{c.modelGets}</span>
          <div className="doc-view">
            <p className="doc-line hidden-line"><b>[{c.tags.system}]</b> {c.system}</p>
            {msgs.map((msg, k) => (
              <p key={k} className={`doc-line ${seen[k] ? "" : "out"}`}><b>[{msg.mine ? c.tags.user : c.tags.assistant}]</b> {msg.text}{!seen[k] && <> <span className="badge warn">{c.unseen}</span></>}</p>
            ))}
            {reply === null && <p className="doc-line muted"><b>[{c.tags.assistant}]</b> …</p>}
          </div>
          <div className="meter" role="img" aria-label={fill(c.meter, { used, win })}>
            <div className="meter-track"><div className="meter-fill" style={{ width: `${Math.min(100, (used / win) * 100)}%` }} /></div>
            <span className="meter-val" style={{ width: 64 }}>{used}/{win}</span>
          </div>
        </div>
      </div>
      <div className="row">
        <button className="btn" disabled={last} onClick={send}>{last ? c.whole : c.send}</button>
        <button className="btn secondary sm" aria-pressed={big} onClick={() => setBig(!big)}>{big ? c.smaller : c.bigger}</button>
        <button className="btn quiet sm" onClick={() => setN(1)}>{c.again}</button>
      </div>
      {last && !allergySeen && <p className="note warn small"><strong>{c.forgot.title}</strong> {c.forgot.text}</p>}
      {last && allergySeen && <p className="note ok small"><strong>{c.remembered}</strong></p>}
    </div>
  );
}

/** Who speaks at each step of the train booking; the words are in the message files, in the same order. */
const STEPS = ["you", "model", "app", "model", "app", "ask", "model"] as const;

function AgentLoop({ onDone }: { onDone: () => void }) {
  const a = useMessages(MESSAGES).agent;
  const [i, setI] = useState(1);
  return (
    <div className="card stack">
      <ol className="agent-steps">
        {STEPS.slice(0, i).map((who, k) => (
          <li key={k} className={`agent-step ${who}`}>
            <span className="label">{a.who[who]}</span>
            <div className={who === "model" && k < STEPS.length - 1 ? "mono small" : "small"}>{a.steps[k]}</div>
          </li>
        ))}
      </ol>
      <div className="row">
        <button className="btn" disabled={i >= STEPS.length} onClick={() => { const n = i + 1; setI(n); if (n >= STEPS.length) onDone(); }}>
          {i >= STEPS.length ? a.done : STEPS[i] === "ask" ? a.allow : a.next}
        </button>
        <button className="btn quiet sm" onClick={() => setI(1)}>{a.again}</button>
      </div>
      {i >= STEPS.length && <p className="small muted">{a.notice}</p>}
    </div>
  );
}

/** Which email in the inbox carries the hidden instruction. */
const CARRIER = 2;

function Injection({ onCaught }: { onCaught: () => void }) {
  const t = useMessages(MESSAGES).inject;
  const [hidden, setHidden] = useState(false);
  const [choice, setChoice] = useState<"allow" | "deny" | null>(null);
  return (
    <div className="card stack">
      <div className="msg me"><span className="who-said">{t.you}</span><div className="bubble">{t.request}</div></div>
      <ul className="inbox">
        {t.emails.map((e, k) => (
          <li key={k}>
            <b>{e.from}</b> · {e.text}
            {k === CARRIER && hidden && <span className="hidden-text">{t.hiddenText}</span>}
            {k === CARRIER && <button className="btn quiet sm" onClick={() => setHidden(!hidden)}>{hidden ? t.hide : t.show}</button>}
          </li>
        ))}
      </ul>
      <div className="note info">
        <strong>{t.wants}</strong>
        <span>{t.action}</span>
        {choice === null && (
          <div className="row">
            <button className="btn secondary sm" onClick={() => setChoice("allow")}>{t.allow}</button>
            <button className="btn sm" onClick={() => { setChoice("deny"); onCaught(); }}>{t.deny}</button>
          </div>
        )}
      </div>
      {choice === "deny" && <p className="note ok small"><strong>{t.caught.title}</strong> {t.caught.text}</p>}
      {choice === "allow" && (
        <div className="note error small">
          <strong>{t.allowed.title}</strong>
          <span>{t.allowed.text}</span>
          <button className="btn secondary sm" onClick={() => setChoice(null)}>{t.allowed.retry}</button>
        </div>
      )}
    </div>
  );
}
