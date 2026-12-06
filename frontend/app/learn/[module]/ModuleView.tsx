"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { api, useApi } from "@/lib/api";
import { currentProgress, saveProgress, update, useProgress, useStore, type Progress } from "@/lib/learner";
import type { Change, Grade } from "@/lib/types";
import { Celebrate, Changes, ErrorNote, Loading, Md, Meter, Rubric } from "@/components/ui";
import { LabPanel, type Lab } from "@/components/LabPanel";
import { TutorPanel } from "@/components/TutorPanel";

type Q = { id: string; kind: "mcq" | "explain"; prompt: string; options: string[] | null; concepts: string[] };
type ModuleData = {
  id: string; order: number; title: string; summary: string; explanation: string;
  concepts: { id: string; name: string; description: string; p: number; mastered: boolean }[];
  lab: Lab; challenge: Lab; questions: Q[];
  prev: { id: string; title: string } | null; next: { id: string; title: string } | null;
};
type AnswerResult = { correct: boolean; feedback: { why?: string; hint?: string } & Partial<Grade>; changes: Change[]; counted: boolean; note: string; progress?: Progress };

const TABS = [
  { key: "explanation", label: "Read" },
  { key: "lab", label: "Try it" },
  { key: "challenge", label: "Break it" },
  { key: "check", label: "Check yourself" },
] as const;
type Tab = (typeof TABS)[number]["key"];

export function ModuleView({ moduleId }: { moduleId: string }) {
  const { progress, ready } = useProgress();
  const { store } = useStore();
  const { data, error, loading, reload } = useApi<ModuleData>(ready ? `/modules/${moduleId}` : null, { progress });
  const [tab, setTab] = useState<Tab>("explanation");

  useEffect(() => {
    const read = () => {
      const h = window.location.hash.slice(1);
      if (TABS.some((t) => t.key === h)) setTab(h as Tab);
    };
    read();
    window.addEventListener("hashchange", read);
    return () => window.removeEventListener("hashchange", read);
  }, [moduleId]);

  function go(t: Tab) {
    setTab(t);
    window.history.replaceState(null, "", `#${t}`);
  }

  if (loading && !data) return <Loading label="Loading the module" />;
  if (error && !data) {
    return (
      <div className="stack">
        <ErrorNote error={error} retry={error.status === 404 ? undefined : reload} />
        <div><Link className="btn secondary" href="/learn">Back to Learn</Link></div>
      </div>
    );
  }
  if (!data) return null;
  const mcqs = data.questions.filter((q) => q.kind === "mcq");
  const done = { lab: data.lab.passed, challenge: data.challenge.passed, check: data.questions.every((q) => store.answers[q.id]?.correct) };

  return (
    <div className="stack">
      <header className="pagehead">
        <p className="crumb"><Link href="/learn">Learn</Link> / Lesson {data.order}</p>
        <h1>{data.title}</h1>
        <p className="lede">{data.summary}</p>
      </header>
      <div className="split">
        <div className="stack">
          <div className="tabs" role="tablist" aria-label="Module sections">
            {TABS.map((t) => (
              <button key={t.key} role="tab" id={`tab-${t.key}`} aria-selected={tab === t.key} aria-controls={`panel-${t.key}`} onClick={() => go(t.key)}>
                {t.label}
                {t.key !== "explanation" && done[t.key] && <span className="badge ok">Done</span>}
              </button>
            ))}
          </div>
          <div role="tabpanel" key={tab} id={`panel-${tab}`} aria-labelledby={`tab-${tab}`} className="stack tabpanel" style={{ paddingTop: 8 }}>
            {tab === "explanation" && (
              <>
                <Md>{data.explanation}</Md>
                <div><button className="btn" onClick={() => go("lab")}>Now try it yourself</button></div>
              </>
            )}
            {tab === "lab" && <LabPanel key={data.lab.id} lab={data.lab} />}
            {tab === "challenge" && (data.challenge.locked ? (
              <div className="empty">
                <h2>{data.challenge.title}</h2>
                <p>This one builds on the lab, so finish the lab first and it opens here.</p>
                <button className="btn" onClick={() => go("lab")}>Go to the lab</button>
              </div>
            ) : <LabPanel key={data.challenge.id} lab={data.challenge} />)}
            {tab === "check" && (
              <div className="stack loose">
                <p className="muted">
                  {mcqs.length} quick questions, then explain one idea in your own words. Right answers move your progress up,
                  wrong ones move it down a little. The tutor won&apos;t give you the answers, but it will give you a nudge.
                </p>
                {data.questions.map((q, i) => (q.kind === "mcq"
                  ? <Mcq key={q.id} n={i + 1} q={q} />
                  : <Explain key={q.id} q={q} />))}
              </div>
            )}
          </div>
          <hr />
          <nav className="row between" aria-label="Other modules">
            {data.prev ? <Link href={`/learn/${data.prev.id}`}>← {data.prev.title}</Link> : <span />}
            {data.next ? <Link href={`/learn/${data.next.id}`}>{data.next.title} →</Link> : <Link href="/nuance">Break the AI →</Link>}
          </nav>
        </div>
        <aside className="stack">
          <section className="card stack" aria-labelledby="mc">
            <h3 id="mc">Ideas in this lesson</h3>
            <ul className="concepts">
              {data.concepts.map((c) => (
                <li key={c.id}>
                  <span title={c.description}>{c.name}</span>
                  <Meter p={c.p} label={c.name} />
                </li>
              ))}
            </ul>
            <p className="tiny muted">Fill a bar past its line and you&apos;ve learned that idea.</p>
          </section>
          <TutorPanel thread={`module:${moduleId}`} title="Ask the tutor"
                      intro="Stuck on something? Ask. The tutor answers from the lesson and shows where it got the answer. If it has no source, it says so."
                      placeholder="Ask about this lesson" suggestions={["Explain this more simply", "Give me an everyday example"]} />
        </aside>
      </div>
    </div>
  );
}

async function answer(q: Q, body: { choice?: number; text?: string }) {
  const r = saveProgress(await api.post<AnswerResult>(`/questions/${q.id}/answer`, { ...body, progress: currentProgress() }));
  update((s) => ({ ...s, answers: { ...s.answers, [q.id]: { answer: String(body.choice ?? body.text ?? ""), correct: r.correct, feedback: r.feedback as never } } }));
  return r;
}

function Mcq({ n, q }: { n: number; q: Q }) {
  const { store } = useStore();
  const prior = store.answers[q.id];
  const [choice, setChoice] = useState<number | null>(prior ? Number(prior.answer) : null);
  const [res, setRes] = useState<AnswerResult | null>(
    prior ? { correct: prior.correct, feedback: prior.feedback as AnswerResult["feedback"], changes: [], counted: true, note: "" } : null);
  const [checked, setChecked] = useState<number | null>(prior ? Number(prior.answer) : null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit() {
    if (choice === null) {
      setError("Choose an option first.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const r = await answer(q, { choice });
      setRes(r);
      setChecked(choice);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  const settled = res?.correct && checked === choice;
  return (
    <fieldset className="card stack">
      <legend className="sr-only">Question {n}</legend>
      <p className="label">Question {n} · {q.concepts.join(", ")}</p>
      <p style={{ fontWeight: 580 }}>{q.prompt}</p>
      <div className="choices">
        {(q.options ?? []).map((o, j) => (
          <label key={j} className={`choice ${res && checked === j && choice === j ? (res.correct ? "right" : "wrong") : ""}`}>
            <input type="radio" name={q.id} checked={choice === j} disabled={busy} onChange={() => setChoice(j)} />
            <span>{o}</span>
          </label>
        ))}
      </div>
      <ErrorNote error={error} />
      {!settled && <div><button className="btn secondary" onClick={submit} disabled={busy}>{busy ? "Checking…" : res ? "Try again" : "Check"}</button></div>}
      {res && checked === choice && (
        <div className={`note ${res.correct ? "ok" : "warn"}`} role="status">
          <p><strong>{res.correct ? "Yes, that's right." : "Not quite."}</strong> {res.correct ? res.feedback.why : res.feedback.hint}</p>
          <Changes changes={res.changes} empty={res.note || undefined} />
        </div>
      )}
    </fieldset>
  );
}

function Explain({ q }: { q: Q }) {
  const { store } = useStore();
  const prior = store.answers[q.id];
  const [text, setText] = useState(prior?.answer ?? "");
  const [res, setRes] = useState<AnswerResult | null>(
    prior && "points" in prior.feedback ? { correct: prior.correct, feedback: prior.feedback as AnswerResult["feedback"], changes: [], counted: true, note: "" } : null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const words = text.trim() ? text.trim().split(/\s+/).length : 0;

  async function submit() {
    if (!text.trim()) {
      setError("Write your explanation first.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      setRes(await answer(q, { text }));
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="card stack" aria-labelledby={`${q.id}-h`}>
      <div className="row">
        <h3 id={`${q.id}-h`}>Explain it back</h3>
        {res?.correct && <Celebrate>Got it</Celebrate>}
      </div>
      <div className="field">
        <label htmlFor={q.id}>{q.prompt}</label>
        <span className="hint">Use your own words, at least 20 of them. We look for the key ideas, not polished writing.</span>
        <textarea id={q.id} rows={6} value={text} maxLength={6000} onChange={(e) => setText(e.target.value)} />
        <span className="hint num">{words} word{words === 1 ? "" : "s"}</span>
      </div>
      <ErrorNote error={error} />
      <div><button className="btn secondary" onClick={submit} disabled={busy}>{busy ? "Reading it…" : res ? "Try again" : "Check my explanation"}</button></div>
      {res?.feedback.points && <Rubric grade={res.feedback as Grade} />}
      {res && <Changes changes={res.changes} empty={res.note || undefined} />}
    </section>
  );
}
