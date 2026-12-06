"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { api } from "@/lib/api";
import { update, useStore } from "@/lib/learner";
import type { CheckedProject, Plan } from "@/lib/types";
import { ErrorNote } from "./ui";
import { PaperLink } from "./PaperLink";

/** A short id for a project saved in this browser. */
function newId() {
  return crypto.randomUUID().slice(0, 8);
}

/** Small starter projects for one problem, each startable in one click. Projects are kept in this browser. */
export function StarterProjects({ problemId, plans }: { problemId: string; plans: Plan[] }) {
  const router = useRouter();
  const { store } = useStore();
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function start(template: string) {
    setBusy(template);
    setError(null);
    try {
      const pr = await api.post<CheckedProject>("/projects/start", { problem_id: problemId, template, profile: store.progress.profile });
      const id = newId();
      const now = new Date().toISOString();
      update((s) => ({
        ...s,
        projects: { ...s.projects, [id]: { id, title: pr.title, template, problem: pr.problem, plan: pr.plan, starter: pr.starter, prediction: pr.prediction, results: pr.results, writeup: pr.writeup, created: now, updated: now } },
      }));
      router.push(`/projects/${id}`);
    } catch (e) {
      setError((e as Error).message);
      setBusy(null);
    }
  }

  return (
    <div className="stack">
      <ErrorNote error={error} />
      <ul className="list reveal">
        {plans.map((p) => (
          <li key={p.template} className="stack tight">
            <p className="tiny muted">{p.template_label} · about {p.expected_hours} hours ({p.weeks} week{p.weeks === 1 ? "" : "s"} at your pace) · {p.compute === "none" ? "no special computer needed" : p.compute === "cpu" ? "runs on a laptop" : p.compute.replace("_", " ")}</p>
            <h4 style={{ fontSize: 16, fontWeight: 620 }}>{p.title}</h4>
            <p className="small">{p.goal}</p>
            <details className="small">
              <summary style={{ cursor: "pointer" }}>How you’d do it, and when it’s finished</summary>
              <ol className="steps" style={{ marginTop: 8 }}>{p.method.map((m, i) => <li key={i}>{m}</li>)}</ol>
              <p style={{ marginTop: 8 }}><span className="muted">You’re done when you have:</span> {p.result_criterion}</p>
              {p.anchor && (
                <p style={{ marginTop: 8 }}>
                  <span className="muted">Why it matters, in a paper’s words:</span> “{p.anchor.text}” —{" "}
                  <PaperLink url={p.anchor.href}>{p.anchor.source}</PaperLink>{p.anchor.year ? ` (${p.anchor.year})` : ""}
                </p>
              )}
            </details>
            <div style={{ marginTop: 4 }}>
              <button className="btn secondary sm" onClick={() => start(p.template)} disabled={busy !== null}>
                {busy === p.template ? "Setting it up…" : "Start this project"}
              </button>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
