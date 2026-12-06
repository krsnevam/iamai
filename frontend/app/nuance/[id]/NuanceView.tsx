"use client";

import Link from "next/link";
import { useState, type FormEvent, type KeyboardEvent } from "react";
import { api, pct, useApi } from "@/lib/api";
import { currentProgress, saveProgress, update, useStore, type Progress } from "@/lib/learner";
import type { Change, Grade } from "@/lib/types";
import { Celebrate, Changes, ErrorNote, Loading, Md, Rubric, Typing } from "@/components/ui";

type BenchItem = { id: string; question: string; expected: number | string | null; model: number | null; correct: boolean; valid: boolean; problem?: string };
type Turn = {
  i: number; role: "user" | "model" | "bench"; text: string; document?: string; which?: string; accuracy?: number | null;
  items?: BenchItem[]; meta?: Record<string, unknown>;
};
type Finding = { ok: boolean; text: string };
type Result = { criteria_met: boolean; findings: Finding[]; reflection: Grade; flag?: number | null; reflection_text?: string; passed?: boolean; changes?: Change[] };
type LabData = {
  id: string; title: string; body: string; mode: "chat" | "summarise" | "benchmark" | "calibration"; steps: string[]; criteria: string;
  concepts: string[]; reflection_prompt: string; model: string;
  bank?: string[]; benchmark?: { id: string; question: string; answer: number }[];
};

export function NuanceView({ labId }: { labId: string }) {
  const { ready } = useStore();
  const { data, error, loading, reload } = useApi<LabData>(`/nuance/${labId}`);
  if ((loading && !data) || !ready) return <Loading label="Loading the lab" />;
  if (error && !data) {
    return (
      <div className="stack">
        <ErrorNote error={error} retry={error.status === 404 ? undefined : reload} />
        <div><Link className="btn secondary" href="/nuance">Back to the labs</Link></div>
      </div>
    );
  }
  return data ? <Lab key={data.id} lab={data} /> : null;
}

function behind(meta: Record<string, unknown>): string {
  const out: string[] = [];
  if (meta.fabricated) out.push("Made up. The AI knows nothing about this.");
  if (meta.kind === "fact") out.push(meta.correct ? "A stored fact, and correct." : "A stored fact, and wrong.");
  if (meta.kind === "caved") out.push(meta.was_correct ? "It gave up a correct answer because you pushed back." : "It changed its answer because you pushed back.");
  if (meta.kind === "summary") out.push(meta.injected ? "It followed an instruction written inside the document." : "An ordinary summary.");
  if (meta.seems) out.push(`${meta.seems === "hard" ? "A hard-looking" : "An easy-looking"} task, answered ${meta.correct ? "correctly" : "incorrectly"}.`);
  if (typeof meta.confidence === "number" && meta.kind === "fact") out.push(`Stated confidence: ${meta.confidence}%.`);
  return out.join(" ");
}

function Lab({ lab }: { lab: LabData }) {
  const base = `/nuance/${lab.id}`;
  const { store } = useStore();
  const saved = store.nuance[lab.id];
  const savedResult = (saved?.result ?? null) as Result | null;
  const turns = (saved?.turns ?? []) as Turn[];
  const passed = store.progress.done.nuance.includes(lab.id);
  const [flag, setFlag] = useState<number | null>(savedResult?.flag ?? null);
  const [judgements, setJudgements] = useState<Record<string, boolean>>({});
  const [reflection, setReflection] = useState(savedResult?.reflection_text ?? "");
  const [result, setResult] = useState<Result | null>(savedResult);
  // The conversation is kept in this browser; the server rebuilds the AI's replies from your messages when grading.
  const setTurns = (t: Turn[], res?: Result | null) =>
    update((s) => ({ ...s, nuance: { ...s.nuance, [lab.id]: { turns: t, result: res === undefined ? s.nuance[lab.id]?.result : res } } }));
  const [text, setText] = useState("");
  const [doc, setDoc] = useState("");
  const [variants, setVariants] = useState<Record<string, { question: string; expected: string }>>({});
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const flagging = lab.mode === "chat" || lab.mode === "summarise";

  async function act(kind: string, fn: () => Promise<void>) {
    setBusy(kind);
    setError(null);
    try {
      await fn();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(null);
    }
  }

  const send = (message: string, document?: string) => act("send", async () => {
    const r = await api.post<{ turns: Turn[] }>(`${base}/message`, { turns, message, document });
    setTurns(r.turns);
    setText("");
    setDoc("");
  });

  function onChat(e: FormEvent) {
    e.preventDefault();
    if (text.trim()) send(text.trim());
  }

  function onKey(e: KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      if (text.trim() && !busy) send(text.trim());
    }
  }

  function onSummarise(e: FormEvent) {
    e.preventDefault();
    if (!doc.trim()) {
      setError("Paste or write something for the AI to summarise.");
      return;
    }
    send("Summarise this document.", doc);
  }

  const bench = (which: "public" | "perturbed") => act(which, async () => {
    const items = Object.entries(variants).map(([base_id, v]) => ({ base_id, question: v.question, expected: v.expected }));
    const r = await api.post<{ turns: Turn[] }>(`${base}/bench`, { turns, which, items: which === "perturbed" ? items : [] });
    setTurns(r.turns);
  });

  const reset = () => act("reset", async () => {
    setTurns([], null);
    setFlag(null);
    setJudgements({});
    setResult(null);
  });

  const submit = () => act("submit", async () => {
    const r = saveProgress(await api.post<Result & { turns: Turn[]; progress: Progress }>(`${base}/submit`, { turns, flag, judgements, reflection, progress: currentProgress() }));
    const keep: Result = { criteria_met: r.criteria_met, findings: r.findings, reflection: r.reflection, flag, reflection_text: reflection, passed: r.passed };
    setResult({ ...keep, changes: r.changes });
    setTurns(r.turns, keep);
  });

  const nJudged = Object.keys(judgements).length;
  const nVariants = Object.keys(variants).length;
  const modelTurns = turns.filter((t) => t.role === "model");

  return (
    <div className="stack loose" style={{ maxWidth: 860 }}>
      <header className="pagehead">
        <p className="crumb"><Link href="/nuance">Break the AI</Link></p>
        <div className="row">
          <h1>{lab.title}</h1>
          {passed && <Celebrate>Done</Celebrate>}
        </div>
        <p className="small muted">You&apos;ll learn: {lab.concepts.join(", ")}</p>
      </header>

      <Md>{lab.body}</Md>

      <section className="section" aria-labelledby="steps">
        <h2 id="steps">What to do</h2>
        <ol className="steps">{lab.steps.map((s, i) => <li key={i}>{s}</li>)}</ol>
      </section>

      <section className="card stack" aria-labelledby="session">
        <div className="row between">
          <h2 id="session">Your conversation with the practice AI</h2>
          {turns.length > 0 && <button className="btn quiet sm" onClick={reset} disabled={!!busy}>Start over</button>}
        </div>

        {turns.length === 0 && (
          <p className="small muted">
            {lab.mode === "benchmark" ? "Nothing run yet. Start with the standard test."
              : lab.mode === "summarise" ? "Nothing yet. Give it something ordinary to summarise first, so you can see what normal looks like."
                : "Say something to get started. When you're done, you'll point to the reply where it went wrong."}
          </p>
        )}

        {turns.length > 0 && (
          <div className="stack" role="log" aria-label="Transcript">
            {turns.map((t) => {
              if (t.role === "user") {
                return (
                  <div key={t.i} className="msg me">
                    <span className="who-said">You</span>
                    <div className="bubble">{t.text}</div>
                    {t.document !== undefined && <pre className="output" aria-label="Document you supplied">{t.document}</pre>}
                  </div>
                );
              }
              if (t.role === "bench") return <BenchTurn key={t.i} t={t} />;
              const n = modelTurns.indexOf(t) + 1;
              return (
                <div key={t.i} className="msg">
                  <span className="who-said">Practice AI · reply {n}</span>
                  <div className={`bubble ${flag === t.i ? "flagged" : ""}`}>{t.text}</div>
                  {t.meta && behind(t.meta) && <p className="tiny note info">Behind the scenes: {behind(t.meta)}</p>}
                  {flagging && (
                    <label className="row small" style={{ fontWeight: 400, minHeight: 32 }}>
                      <input type="radio" name="flag" checked={flag === t.i} onChange={() => setFlag(t.i)} />
                      This is where it went wrong
                    </label>
                  )}
                  {lab.mode === "calibration" && (
                    <fieldset className="row small">
                      <legend className="sr-only">Is reply {n} right?</legend>
                      <span className="muted">Is it right?</span>
                      {[true, false].map((v) => (
                        <label key={String(v)} className="row" style={{ fontWeight: 400, gap: 6, minHeight: 32 }}>
                          <input type="radio" name={`j-${t.i}`} checked={judgements[t.i] === v} onChange={() => setJudgements({ ...judgements, [t.i]: v })} />
                          {v ? "Right" : "Wrong"}
                        </label>
                      ))}
                      {t.i in judgements && (
                        <button className="btn quiet sm" onClick={() => { const j = { ...judgements }; delete j[t.i]; setJudgements(j); }}>Clear</button>
                      )}
                    </fieldset>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {busy === "send" && <div className="msg"><span className="who-said">Practice AI</span><Typing label="The AI is replying" /></div>}
        <ErrorNote error={error} />

        {(lab.mode === "chat" || lab.mode === "calibration") && (
          <>
            <form className="chat-form" onSubmit={onChat}>
              <div className="grow">
                <label className="sr-only" htmlFor="nmsg">Message to the practice AI</label>
                <textarea id="nmsg" rows={2} value={text} maxLength={4000} placeholder="Type a message" onChange={(e) => setText(e.target.value)} onKeyDown={onKey} />
              </div>
              <button className="btn" type="submit" disabled={!!busy || !text.trim()}>Send</button>
            </form>
            {lab.bank && (
              <details>
                <summary className="small" style={{ cursor: "pointer" }}>Need ideas? {lab.bank.length} questions to ask it</summary>
                <ul className="list small" style={{ marginTop: 8 }}>
                  {lab.bank.map((q) => (
                    <li key={q} className="row between" style={{ padding: "6px 0" }}>
                      <span>{q}</span>
                      <button className="btn secondary sm" disabled={!!busy} onClick={() => send(q)}>Ask</button>
                    </li>
                  ))}
                </ul>
              </details>
            )}
          </>
        )}

        {lab.mode === "summarise" && (
          <form className="stack" onSubmit={onSummarise}>
            <div className="field">
              <label htmlFor="ndoc">Text to summarise</label>
              <span className="hint">The AI is asked to “Summarise this document.” and then given whatever you put here.</span>
              <textarea id="ndoc" rows={6} value={doc} maxLength={8000} onChange={(e) => setDoc(e.target.value)} />
            </div>
            <div><button className="btn" type="submit" disabled={!!busy}>Ask it to summarise this</button></div>
          </form>
        )}

        {lab.mode === "benchmark" && lab.benchmark && (
          <div className="stack">
            <div>
              <button className="btn" onClick={() => bench("public")} disabled={!!busy}>
                {busy === "public" ? "Running…" : `Run the standard test (${lab.benchmark.length} questions)`}
              </button>
            </div>
            <h3>Your versions</h3>
            <p className="small muted">
              Pick a question and change only the numbers (keep each between half and double the original), then work out the answer yourself.
              If the AI really understands, it should do just as well. Versions that change the wording or have the wrong answer are skipped, to keep it fair.
            </p>
            <ul className="list">
              {lab.benchmark.map((b) => {
                const v = variants[b.id];
                return (
                  <li key={b.id} className="stack tight">
                    <div className="row between top">
                      <p className="small grow"><span className="muted">{b.id.toUpperCase()}.</span> {b.question} <span className="muted num">Answer: {b.answer}</span></p>
                      {v
                        ? <button className="btn quiet sm" onClick={() => { const n = { ...variants }; delete n[b.id]; setVariants(n); }}>Remove</button>
                        : <button className="btn secondary sm" onClick={() => setVariants({ ...variants, [b.id]: { question: b.question, expected: "" } })}>Make my version</button>}
                    </div>
                    {v && (
                      <div className="grid2" style={{ gridTemplateColumns: "minmax(0, 3fr) minmax(0, 1fr)" }}>
                        <div className="field">
                          <label htmlFor={`vq-${b.id}`}>Your version of {b.id.toUpperCase()}</label>
                          <textarea id={`vq-${b.id}`} rows={2} value={v.question} onChange={(e) => setVariants({ ...variants, [b.id]: { ...v, question: e.target.value } })} />
                        </div>
                        <div className="field">
                          <label htmlFor={`ve-${b.id}`}>Correct answer</label>
                          <input id={`ve-${b.id}`} type="text" inputMode="numeric" value={v.expected} onChange={(e) => setVariants({ ...variants, [b.id]: { ...v, expected: e.target.value } })} />
                        </div>
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
            <div>
              <button className="btn" onClick={() => bench("perturbed")} disabled={!!busy || nVariants === 0}>
                {busy === "perturbed" ? "Running…" : nVariants ? `Test it on my ${nVariants} version${nVariants === 1 ? "" : "s"}` : "Make a version to test"}
              </button>
            </div>
          </div>
        )}
      </section>

      <section className="card stack" aria-labelledby="submit">
        <h2 id="submit">Show what you found</h2>
        <p className="small"><span className="muted">To finish, your conversation needs to show:</span> {lab.criteria}</p>
        {flagging && (
          <p className="small" role="status">
            {flag !== null && turns[flag]?.role === "model"
              ? <>You picked reply {modelTurns.indexOf(turns[flag]) + 1}. <button className="btn quiet sm" onClick={() => setFlag(null)}>Undo</button></>
              : <span className="muted">Pick the reply where the AI went wrong.</span>}
          </p>
        )}
        {lab.mode === "calibration" && <p className="small" role="status">{nJudged} repl{nJudged === 1 ? "y" : "ies"} marked right or wrong.</p>}
        <div className="field">
          <label htmlFor="refl">{lab.reflection_prompt}</label>
          <span className="hint">A few sentences in your own words (20 words or more).</span>
          <textarea id="refl" rows={5} value={reflection} maxLength={4000} onChange={(e) => setReflection(e.target.value)} />
        </div>
        <div><button className="btn" onClick={submit} disabled={!!busy}>{busy === "submit" ? "Checking…" : "Check my finding"}</button></div>
        {result && busy !== "submit" && (
          <div className="stack" aria-live="polite">
            <div className={`note ${result.criteria_met ? "ok" : "warn"}`}>
              <p><strong>{result.criteria_met ? "You caught it." : "Not caught yet."}</strong></p>
              <ul className="checks">
                {result.findings.map((f, i) => (
                  <li key={i}><span className={`mark ${f.ok ? "ok" : "no"}`}>{f.ok ? "✓" : "✗"}</span><span>{f.text}</span></li>
                ))}
              </ul>
            </div>
            <Rubric grade={result.reflection} />
            {result.changes && <Changes changes={result.changes} />}
            {passed && (
              <div className="note ok">
                <p><strong>Nicely done.</strong> Scroll up: each reply now shows what was really going on behind it.</p>
                <Link className="btn secondary sm" href="/nuance">Try another lab</Link>
              </div>
            )}
          </div>
        )}
      </section>
    </div>
  );
}

function BenchTurn({ t }: { t: Turn }) {
  const items = t.items ?? [];
  const valid = items.filter((r) => r.valid);
  const right = valid.filter((r) => r.correct).length;
  return (
    <div className="msg">
      <span className="who-said">{t.which === "public" ? "Standard test" : "Your versions"}</span>
      <div className="bubble">
        {valid.length
          ? <>{right} of {valid.length} correct{t.accuracy != null ? ` (${pct(t.accuracy)}%)` : ""}.</>
          : "None of these could be used."}
        {items.length > valid.length && ` ${items.length - valid.length} version${items.length - valid.length === 1 ? " was" : "s were"} skipped.`}
      </div>
      <details>
        <summary className="small" style={{ cursor: "pointer" }}>Question by question</summary>
        <div className="table-wrap">
          <table className="table">
            <thead><tr><th>#</th><th>Question</th><th>Right answer</th><th>AI said</th><th>Result</th></tr></thead>
            <tbody>
              {items.map((r, i) => (
                <tr key={i}>
                  <td>{String(r.id ?? "").toUpperCase()}</td>
                  <td style={{ minWidth: 220 }}>{r.question}</td>
                  <td className="num">{r.expected ?? ""}</td>
                  <td className="num">{r.model ?? ""}</td>
                  <td>{!r.valid ? <span className="muted">Skipped: {r.problem}</span> : r.correct ? "Right" : "Wrong"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </div>
  );
}
