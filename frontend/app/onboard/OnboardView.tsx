"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { api, useApi } from "@/lib/api";
import { saveProgress, useProgress, type Progress } from "@/lib/learner";
import { ErrorNote, Loading } from "@/components/ui";

type DQ = { id: string; module: string; prompt: string; options: string[] };
type Placement = { module: string; correct: number; of: number; reading: string };

const COMPUTE = [
  { key: "none", label: "Just a phone or tablet", hint: "You can still do reading, writing and research projects." },
  { key: "cpu", label: "A normal laptop or desktop", hint: "Enough for every lab here and most projects." },
  { key: "small_gpu", label: "A gaming graphics card, or free cloud notebooks like Colab", hint: "" },
  { key: "gpu", label: "A serious GPU for AI work", hint: "" },
];

export function OnboardView() {
  const { progress, ready } = useProgress();
  if (!ready) return <Loading label="Loading" />;
  return <Onboard progress={progress} />;
}

function Onboard({ progress }: { progress: Progress }) {
  const prev = progress.profile;
  const meta = useApi<{ goals: Record<string, string> }>("/meta");
  const diag = useApi<DQ[]>("/diagnostic");
  const [step, setStep] = useState<"about" | "diagnostic">("about");
  const [goals, setGoals] = useState<string[]>(prev.goals);
  const [background, setBackground] = useState(prev.background);
  const [compute, setCompute] = useState(prev.compute_budget);
  const [hours, setHours] = useState(String(prev.hours_per_week));
  const [language, setLanguage] = useState(prev.language);
  const [redo, setRedo] = useState(false);
  const [answers, setAnswers] = useState<Record<string, number | null>>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [placement, setPlacement] = useState<Placement[] | null>(null);

  if (placement) {
    return (
      <div className="stack loose narrow">
        <header className="pagehead">
          <h1>Here&apos;s where you&apos;re starting</h1>
          <p className="lede">This is just a head start. To count an idea as learned, you&apos;ll still show it in a lab or a quick check.</p>
        </header>
        <div className="table-wrap card">
          <table className="table">
            <thead><tr><th>Lesson</th><th>You got</th><th>What that means</th></tr></thead>
            <tbody>
              {placement.map((p) => (
                <tr key={p.module}><td>{p.module}</td><td className="num">{p.correct} of {p.of}</td><td>{p.reading}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
        <div><Link className="btn" href="/learn">Start learning</Link></div>
      </div>
    );
  }

  if (prev.placed && !redo) {
    return (
      <div className="empty">
        <h2>You&apos;ve already taken the quiz</h2>
        <p>Taking it again starts your progress over. You can keep going where you are instead.</p>
        <div className="row">
          <Link className="btn" href="/learn">Keep going</Link>
          <button className="btn secondary" onClick={() => setRedo(true)}>Start over with the quiz</button>
        </div>
      </div>
    );
  }

  function about(e: FormEvent) {
    e.preventDefault();
    const h = Number(hours);
    if (!Number.isInteger(h) || h < 1 || h > 60) {
      setError("Enter a whole number of hours, from 1 to 60.");
      return;
    }
    setError(null);
    setStep("diagnostic");
    window.scrollTo({ top: 0 });
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const r = saveProgress(await api.post<{ placement: Placement[]; progress: Progress }>("/place", {
        goals, background, compute_budget: compute, hours_per_week: Number(hours), language: language.trim() || "English", answers,
      }));
      setPlacement(r.placement);
      window.scrollTo({ top: 0 });
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  if (step === "about") {
    return (
      <form className="stack loose narrow" onSubmit={about} noValidate>
        <header className="pagehead">
          <p className="crumb">Step 1 of 2 · about you</p>
          <h1>Let&apos;s find your starting point</h1>
          <p className="lede">A few quick questions so we can suggest what fits your goals, your time and the computer you have. Nothing leaves this browser except to work out your suggestions.</p>
        </header>
        <fieldset>
          <legend>What would you like to do with AI?</legend>
          <p className="small muted" style={{ marginBottom: 8 }}>Pick any that sound like you, or none.</p>
          {meta.loading && !meta.data ? <Loading label="Loading goals" /> : null}
          <ErrorNote error={meta.error} retry={meta.reload} />
          <div className="choices">
            {Object.entries(meta.data?.goals ?? {}).map(([k, label]) => (
              <label key={k} className="choice">
                <input type="checkbox" checked={goals.includes(k)}
                       onChange={(e) => setGoals(e.target.checked ? [...goals, k] : goals.filter((g) => g !== k))} />
                <span>{label}</span>
              </label>
            ))}
          </div>
        </fieldset>
        <div className="field">
          <label htmlFor="bg">What do you do now? <span className="hint">(optional, e.g. student, nurse, developer)</span></label>
          <input id="bg" type="text" value={background} maxLength={200} onChange={(e) => setBackground(e.target.value)} />
        </div>
        <fieldset>
          <legend>What computer do you have?</legend>
          <div className="choices">
            {COMPUTE.map((c) => (
              <label key={c.key} className="choice">
                <input type="radio" name="compute" checked={compute === c.key} onChange={() => setCompute(c.key)} />
                <span>{c.label}{c.hint && <span className="small muted"> — {c.hint}</span>}</span>
              </label>
            ))}
          </div>
        </fieldset>
        <div className="grid2">
          <div className="field">
            <label htmlFor="hours">Hours a week you can spend</label>
            <input id="hours" type="number" inputMode="numeric" min={1} max={60} value={hours} onChange={(e) => setHours(e.target.value)} />
          </div>
          <div className="field">
            <label htmlFor="lang">Language you&apos;d most like to work in</label>
            <span className="hint">AI works worse in many languages, so we can suggest projects in yours. Lessons are in English.</span>
            <input id="lang" type="text" value={language} maxLength={40} onChange={(e) => setLanguage(e.target.value)} />
          </div>
        </div>
        <ErrorNote error={error} />
        <div><button className="btn" type="submit">Next: a few questions</button></div>
      </form>
    );
  }

  const qs = diag.data ?? [];
  const answered = qs.filter((q) => q.id in answers).length;
  return (
    <form className="stack loose narrow" onSubmit={submit}>
      <header className="pagehead">
        <p className="crumb"><button type="button" className="btn quiet sm" onClick={() => setStep("about")}>← Back</button> Step 2 of 2 · what you know</p>
        <h1>What do you already know?</h1>
        <p className="lede">Two questions per lesson. Please don&apos;t guess: a lucky guess skips you past things you&apos;d want to learn. &ldquo;I don&apos;t know&rdquo; is a great answer.</p>
      </header>
      {diag.loading && !diag.data ? <Loading label="Loading questions" /> : null}
      <ErrorNote error={diag.error} retry={diag.reload} />
      {qs.map((q, i) => (
        <fieldset key={q.id} className="card" style={{ animation: `rise 420ms var(--ease) ${Math.min(i, 6) * 40}ms both` }}>
          <legend className="sr-only">Question {i + 1}</legend>
          <p className="label">{i + 1} of {qs.length} · {q.module}</p>
          <p style={{ margin: "4px 0 12px", fontWeight: 580 }}>{q.prompt}</p>
          <div className="choices">
            {q.options.map((o, j) => (
              <label key={j} className="choice">
                <input type="radio" name={q.id} checked={answers[q.id] === j} onChange={() => setAnswers({ ...answers, [q.id]: j })} />
                <span>{o}</span>
              </label>
            ))}
            <label className="choice">
              <input type="radio" name={q.id} checked={q.id in answers && answers[q.id] === null} onChange={() => setAnswers({ ...answers, [q.id]: null })} />
              <span className="muted">I don’t know</span>
            </label>
          </div>
        </fieldset>
      ))}
      {qs.length > 0 && (
        <div className="stack">
          <p className="small muted" role="status">
            {answered} of {qs.length} answered.{answered < qs.length ? ` Any you skip count as “I don’t know”.` : ""}
          </p>
          <ErrorNote error={error} />
          <div><button className="btn" type="submit" disabled={busy}>{busy ? "Working it out…" : "Show me where to start"}</button></div>
        </div>
      )}
    </form>
  );
}
