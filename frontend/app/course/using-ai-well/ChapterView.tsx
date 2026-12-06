"use client";

import { useState } from "react";
import { ChapterEnd, ChapterSteps, ChapterHeader, CopyButton, Frontier, Prose, Section, useTries } from "@/components/Chapter";
import { Rich, useMessages } from "@/lib/i18n";
import { fill } from "@/lib/locales";
import en from "@/messages/en/using-ai-well.json";
import hi from "@/messages/hi/using-ai-well.json";
import kn from "@/messages/kn/using-ai-well.json";

const MESSAGES = { en, hi, kn };
const CHAPTER = "using-ai-well";

// The text of everything below lives in messages/<language>/using-ai-well.json, keyed by these ids or in this order.
const INGREDIENTS = ["context", "goal", "audience", "format", "example", "avoid", "questions"] as const;
type Ingredient = (typeof INGREDIENTS)[number];
const TASKS = ["email", "dinner", "learn"] as const;
type TaskId = (typeof TASKS)[number];
/** How good the example reply is: the badge colour for each of the three levels. */
const LEVEL_BADGE = ["bad", "warn", "ok"];
/** For each weak request in the quiz, where its missing piece sits in the list of options. */
const SPOT_ANSWERS = [2, 1, 0, 3];
const FRONTIER = ["overreliance", "sycophancy-honesty", "agent-security"] as const;

export function ChapterView() {
  const { mark } = useTries(CHAPTER);
  const m = useMessages(MESSAGES);
  return (
    <ChapterSteps>
      <ChapterHeader id={CHAPTER} lede={m.lede} />

      <Section id="idea" kicker={m.idea.kicker} title={m.idea.title}>
        <Prose>
          <p>{m.idea.p1}</p>
          <p>{m.idea.p2}</p>
        </Prose>
      </Section>

      <Section id="build" kicker={m.build.kicker} title={m.build.title}>
        <Prose><p><Rich text={m.build.lead} /></p></Prose>
        <Builder onBuilt={() => mark("built")} onCopied={() => mark("copied")} />
        <p className="tiny muted">{m.build.note}</p>
      </Section>

      <Section id="spot" kicker={m.spot.kicker} title={m.spot.title}>
        <Prose><p><Rich text={m.spot.lead} /></p></Prose>
        <Spot onDone={() => mark("spot")} />
      </Section>

      <Section id="habits" kicker={m.habits.kicker} title={m.habits.title}>
        <div className="grid2 reveal">
          {m.habits.items.map((h) => (
            <div key={h.title} className="card stack tight">
              <h3>{h.title}</h3>
              <p className="small">{h.body}</p>
              <p className="small muted"><i>{h.example}</i></p>
            </div>
          ))}
        </div>
      </Section>

      <Section id="limits" kicker={m.limits.kicker} title={m.limits.title}>
        <ul className="stack tight limits">
          {m.limits.items.map((text) => <li key={text}><Rich text={text} /></li>)}
        </ul>
      </Section>

      <Section id="private" kicker={m.private.kicker} title={m.private.title}>
        <div className="card stack tight">
          <ul className="stack tight">
            {m.private.items.map((text) => <li key={text}>{text}</li>)}
          </ul>
          <p className="small muted">{m.private.note}</p>
        </div>
      </Section>

      <Section id="templates" kicker={m.templates.kicker} title={m.templates.title}>
        <Prose><p>{m.templates.lead}</p></Prose>
        <div className="stack">
          {m.templates.items.map((t) => (
            <div key={t.title} className="card stack tight">
              <div className="row between"><h3>{t.title}</h3><CopyButton text={t.text} onCopied={() => mark("template")} /></div>
              <p className="small template-text">{t.text}</p>
            </div>
          ))}
        </div>
      </Section>

      <Frontier intro={m.frontier.intro} items={FRONTIER.map((id) => ({ id, saw: m.frontier.saw[id] }))} />

      <ChapterEnd id={CHAPTER} />
    </ChapterSteps>
  );
}

function Builder({ onBuilt, onCopied }: { onBuilt: () => void; onCopied: () => void }) {
  const m = useMessages(MESSAGES).build;
  const [taskId, setTaskId] = useState<TaskId>(TASKS[0]);
  const [on, setOn] = useState<Ingredient[]>([]);
  const task = m.tasks[taskId];
  const prompt = [task.bare, ...INGREDIENTS.filter((i) => on.includes(i)).map((i) => task.parts[i])].join(" ");
  const level = on.length >= 5 ? 2 : on.length >= 2 ? 1 : 0;
  const toggle = (id: Ingredient) => {
    const next = on.includes(id) ? on.filter((x) => x !== id) : [...on, id];
    setOn(next);
    if (next.length >= 5) onBuilt();
  };
  return (
    <div className="card stack">
      <div className="row" role="group" aria-label={m.chooseTask}>
        {TASKS.map((id) => <button key={id} className={`btn sm ${id === taskId ? "" : "secondary"}`} aria-pressed={id === taskId} onClick={() => setTaskId(id)}>{m.tasks[id].label}</button>)}
      </div>
      <div className="builder">
        <fieldset className="play-group">
          <legend className="label">{m.ingredientsLabel}</legend>
          {INGREDIENTS.map((id) => (
            <label key={id} className="choice">
              <input type="checkbox" checked={on.includes(id)} onChange={() => toggle(id)} />
              <span><b>{m.ingredients[id].name}</b><br /><span className="tiny muted">{m.ingredients[id].help}</span></span>
            </label>
          ))}
        </fieldset>
        <div className="stack">
          <div className="stack tight">
            <div className="row between">
              <span className="label">{m.yourRequest} <span className="num">{fill(m.count, { n: on.length, total: INGREDIENTS.length })}</span></span>
              <CopyButton text={prompt} label={m.copyRequest} onCopied={onCopied} />
            </div>
            <p className="prompt-box">{prompt}</p>
          </div>
          <div className="stack tight">
            <span className="label">{m.typicalReply} <span className={`badge ${LEVEL_BADGE[level]}`}>{m.levels[level]}</span></span>
            <div className="bubble reply-box" key={`${taskId}-${level}`}>{task.replies[level]}</div>
          </div>
        </div>
      </div>
    </div>
  );
}

function Spot({ onDone }: { onDone: () => void }) {
  const m = useMessages(MESSAGES).spot;
  // For each request, the position of the option the reader picked.
  const [ans, setAns] = useState<Record<number, number>>({});
  return (
    <div className="stack">
      {m.items.map((s, i) => {
        const a = ans[i];
        const right = SPOT_ANSWERS[i];
        return (
          <div key={i} className="card stack tight">
            <p className="prompt-box">{s.prompt}</p>
            <div className="row" role="group" aria-label={m.group}>
              {m.options.map((o, k) => (
                <button key={k} disabled={a === right} aria-pressed={a === k}
                        className={`btn sm ${a === k ? (k === right ? "" : "danger") : "secondary"}`}
                        onClick={() => {
                          const next = { ...ans, [i]: k };
                          setAns(next);
                          if (SPOT_ANSWERS.every((q, j) => next[j] === q)) onDone();
                        }}>{o}</button>
              ))}
            </div>
            {a !== undefined && <p className="small" role="status"><b>{a === right ? m.yes : m.no}</b> {a === right && s.why}</p>}
          </div>
        );
      })}
    </div>
  );
}
