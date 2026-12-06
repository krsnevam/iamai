"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useApi } from "@/lib/api";
import { update, useStore, type LocalProject } from "@/lib/learner";
import type { Check, Writeup } from "@/lib/types";
import { CodeEditor, Loading } from "@/components/ui";
import { CopyButton } from "@/components/Chapter";
import { TutorPanel } from "@/components/TutorPanel";
import { PaperLink } from "@/components/PaperLink";

const WRITEUP: { key: keyof Writeup; label: string; hint: string; rows: number }[] = [
  { key: "summary", label: "Summary", hint: "What you did and what you found, in 30 words or more.", rows: 4 },
  { key: "known", label: "What I found", hint: "Only what your own results show, with the number.", rows: 3 },
  { key: "believed", label: "What I think", hint: "What seems likely but you haven't shown, and why.", rows: 3 },
  { key: "unknown", label: "What's still open", hint: "What you couldn't test or answer. Every small project leaves plenty here.", rows: 3 },
];

/** A value that only changes once it has stopped changing for `ms`. */
function useSettled<T>(value: T, ms: number): T {
  const [settled, setSettled] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setSettled(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return settled;
}

export function WorkspaceView({ projectId }: { projectId: string }) {
  const { store, ready } = useStore();
  if (!ready) return <Loading label="Loading your project" />;
  const project = store.projects[projectId];
  if (!project) {
    return (
      <div className="empty">
        <h2>This project isn&apos;t in this browser</h2>
        <p>Projects are saved only in the browser where you made them. If you saved a copy, load it from the home page.</p>
        <div className="row"><Link className="btn" href="/projects">My projects</Link><Link className="btn secondary" href="/explore#your-data">Load a copy</Link></div>
      </div>
    );
  }
  return <Workspace project={project} />;
}

function Workspace({ project }: { project: LocalProject }) {
  const router = useRouter();
  const [confirmDelete, setConfirmDelete] = useState(false);
  const { writeup, plan, prediction, results, starter } = project;
  const settled = useSettled({ plan, prediction, results, writeup }, 700);
  const check = useApi<{ checklist: Check[]; missing: string[] }>("/projects/check", { project: settled });

  const save = (patch: Partial<LocalProject>) =>
    update((s) => ({ ...s, projects: { ...s.projects, [project.id]: { ...s.projects[project.id], ...patch, updated: new Date().toISOString() } } }));

  function saveFile(name: string, body: string, type: string) {
    const blob = new Blob([body], { type });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = name;
    a.click();
    URL.revokeObjectURL(a.href);
  }
  const slug = project.title.replace(/[^\w]+/g, "-").replace(/^-|-$/g, "").toLowerCase().slice(0, 60) || "project";

  function download(kind: "md" | "ipynb") {
    saveFile(`${slug}.${kind}`, kind === "md" ? toMarkdown(project) : toNotebook(project), kind === "md" ? "text/markdown" : "application/x-ipynb+json");
  }

  function remove() {
    router.push("/projects");
    update((s) => {
      const projects = { ...s.projects };
      delete projects[project.id];
      const chats = { ...s.chats };
      delete chats[`project:${project.id}`];
      return { ...s, projects, chats };
    });
  }

  const checklist = check.data?.checklist ?? [];
  const missing = check.data?.missing ?? [];
  const met = checklist.filter((c) => c.ok).length;

  return (
    <div className="stack">
      <header className="pagehead">
        <p className="crumb"><Link href="/projects">My projects</Link> / {plan.template_label}</p>
        <h1>{project.title}</h1>
        <p className="muted">On <Link href={`/frontier/${project.problem.id}`}>{project.problem.name}</Link>: {project.problem.definition}</p>
        <p className="tiny muted">Saved in this browser as you type.</p>
      </header>

      <div className="split">
        <div className="stack loose">
          <section className="card stack" aria-labelledby="plan">
            <h2 id="plan">The plan</h2>
            <p>{plan.goal}</p>
            <ol className="steps small">{plan.method.map((m, i) => <li key={i}>{m}</li>)}</ol>
            <dl className="kv">
              <dt>Done when you have</dt><dd>{plan.result_criterion}</dd>
              <dt>Size</dt><dd>About {plan.expected_hours} hours, {plan.weeks} week{plan.weeks === 1 ? "" : "s"} at your pace · {plan.compute === "none" ? "no special computer needed" : plan.compute === "cpu" ? "runs on a laptop" : plan.compute.replace("_", " ")}</dd>
              {plan.anchor && (
                <>
                  <dt>Why it matters</dt>
                  <dd>“{plan.anchor.text}” — <PaperLink url={plan.anchor.href}>{plan.anchor.source}</PaperLink>{plan.anchor.year ? ` (${plan.anchor.year})` : ""}</dd>
                </>
              )}
            </dl>
            <p className="tiny muted">Started from a project template. Change it as you learn more.</p>
          </section>

          <section className="section" aria-labelledby="pred">
            <h2 id="pred">Your prediction</h2>
            <div className="field">
              <label htmlFor="prediction">What do you expect to find, and why?</label>
              <span className="hint">Write it before you run anything. A result only teaches you something if it could have surprised you.</span>
              <textarea id="prediction" rows={3} value={prediction} maxLength={4000} onChange={(e) => save({ prediction: e.target.value })} />
            </div>
          </section>

          <section className="section" aria-labelledby="run">
            <h2 id="run">{plan.needs_code ? "Run it on your computer" : "Do the work"}</h2>
            {plan.needs_code ? (
              <>
                <p className="small muted">
                  Projects run on your own computer, not on this site, so you can take as long and use as much data as you need.
                  New to running Python? <Link href="/kits/network-from-scratch">Starter kit 1</Link> walks you through it, and its notebook opens in Google Colab with nothing to install.
                </p>
                {starter && (
                  <div className="stack tight">
                    <CodeEditor label="Starter script" value={starter} onChange={(v) => save({ starter: v })} rows={Math.min(18, Math.max(6, starter.split("\n").length + 1))} />
                    <div className="row">
                      <CopyButton text={starter} label="Copy the script" />
                      <button className="btn secondary sm" onClick={() => saveFile(`${slug}.py`, starter, "text/x-python")}>Download (.py)</button>
                    </div>
                  </div>
                )}
              </>
            ) : (
              <p className="small muted">This project needs no code. Collect your items as you go, each with a link to where it came from.</p>
            )}
            <div className="field">
              <label htmlFor="results">{plan.needs_code ? "Results: paste what it printed" : "Your items and notes"}</label>
              <span className="hint">{plan.needs_code
                ? "Paste the output of every run, including the ones that went wrong, and note what you changed between runs."
                : "One item per line is fine. Note where each came from."}</span>
              <textarea id="results" className="mono" rows={10} value={results} maxLength={40000} onChange={(e) => save({ results: e.target.value })} />
            </div>
          </section>

          <section className="section" aria-labelledby="wu">
            <h2 id="wu">Write-up</h2>
            <p className="small muted">Keep these apart: a reader should be able to tell what you measured from what you suspect.</p>
            {WRITEUP.map((w) => (
              <div key={w.key} className="field">
                <label htmlFor={`w-${w.key}`}>{w.label}</label>
                <span className="hint">{w.hint}</span>
                <textarea id={`w-${w.key}`} rows={w.rows} value={writeup[w.key]} maxLength={8000}
                          onChange={(e) => save({ writeup: { ...writeup, [w.key]: e.target.value } })} />
              </div>
            ))}
          </section>

          <section className="card stack" aria-labelledby="share">
            <h2 id="share">Share it</h2>
            <p className="small muted">
              Download your project and post it wherever you like: a blog, GitHub, a forum, or send it to someone who works on this problem.
              {missing.length > 0 && " It's more convincing once the list on the right is done."}
            </p>
            <div className="row">
              <button className="btn" onClick={() => download("md")}>Download as a document (.md)</button>
              <button className="btn secondary" onClick={() => download("ipynb")}>Download as a notebook (.ipynb)</button>
              {!confirmDelete ? (
                <button className="btn quiet" onClick={() => setConfirmDelete(true)}>Delete project</button>
              ) : (
                <span className="row">
                  <button className="btn danger sm" onClick={remove}>Delete it</button>
                  <button className="btn quiet sm" onClick={() => setConfirmDelete(false)}>Keep it</button>
                </span>
              )}
            </div>
          </section>
        </div>

        <aside className="stack">
          <section className="card stack tight" aria-labelledby="chk">
            <div className="row between">
              <h3 id="chk">Is it solid?</h3>
              {checklist.length > 0 && <span className="small muted num">{met} of {checklist.length}</span>}
            </div>
            {checklist.length > 0 && (
              <div className="bar" role="img" aria-label={`${met} of ${checklist.length} checks met`}><i style={{ width: `${(met / checklist.length) * 100}%`, transition: "width 500ms var(--ease)" }} /></div>
            )}
            <ul className="checks">
              {checklist.map((c, i) => (
                <li key={i}>
                  <span className={`mark ${c.ok ? "ok" : "no"}`}>{c.ok ? "✓" : "·"}</span>
                  <span>{c.text}{!c.ok && <span className="muted"> {c.fix}</span>}</span>
                </li>
              ))}
            </ul>
            {missing.length > 0 && (
              <>
                <p className="label" style={{ marginTop: 8 }}>Still to write</p>
                <ul className="small" style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                  {missing.map((m, i) => <li key={i}>{m}</li>)}
                </ul>
              </>
            )}
            <p className="tiny muted">An automatic check of the shape of your project. It can&apos;t tell whether your conclusions are right.</p>
          </section>
          <TutorPanel thread={`project:${project.id}`} title="Research mentor" name="Mentor" project={{ plan, prediction, results, writeup }}
                      intro="The mentor reviews your plan, points to related papers, and tells you what to tighten. It won't do the project for you."
                      placeholder="Ask about your plan or results" suggestions={["What should I fix first?", "What do the papers say?"]} />
        </aside>
      </div>
    </div>
  );
}

function toMarkdown(p: LocalProject): string {
  const w = p.writeup;
  const out = [
    `# ${p.title}`, "",
    `*A small project on the open problem “${p.problem.name}”, made with Frontier Path.*`, "",
    `> ${p.problem.definition}`, "",
    "## Plan", "", p.plan.goal, "", ...p.plan.method.map((m, i) => `${i + 1}. ${m}`), "",
    `**Done when:** ${p.plan.result_criterion}`, "",
  ];
  if (p.plan.anchor) out.push(`**Why it matters:** “${p.plan.anchor.text}” — [${p.plan.anchor.source}](${p.plan.anchor.href})`, "");
  out.push("## Prediction", "", p.prediction || "_(not written)_", "");
  out.push("## Summary", "", w.summary || "_(not written)_", "", "## What I found", "", w.known || "_(not written)_", "",
    "## What I think", "", w.believed || "_(not written)_", "", "## What's still open", "", w.unknown || "_(not written)_", "");
  if (p.starter.trim()) out.push("## Code", "", "```python", p.starter, "```", "");
  out.push(p.plan.needs_code ? "## Results" : "## Items and notes", "", p.results.trim() ? ["```", p.results, "```"].join("\n") : "_(none yet)_", "");
  return out.join("\n");
}

/** A notebook that opens in Jupyter or Google Colab, with the starter script ready to run. */
function toNotebook(p: LocalProject): string {
  const lines = (s: string) => s.split("\n").map((l, i, a) => (i < a.length - 1 ? `${l}\n` : l));
  const md = (s: string) => ({ cell_type: "markdown", metadata: {}, source: lines(s) });
  const intro = `# ${p.title}\n\nOn the open problem **${p.problem.name}**: ${p.problem.definition}\n\n**Goal:** ${p.plan.goal}\n\n**Done when:** ${p.plan.result_criterion}`;
  const write = `## Write-up\n\n**Summary.** ${p.writeup.summary}\n\n**What I found.** ${p.writeup.known}\n\n**What I think.** ${p.writeup.believed}\n\n**What's still open.** ${p.writeup.unknown}`;
  const cells = [
    md(intro),
    md(`## Prediction\n\n${p.prediction || "_Write what you expect before you run anything._"}`),
    ...(p.starter.trim() ? [{ cell_type: "code", metadata: {}, execution_count: null, source: lines(p.starter), outputs: [] }] : []),
    ...(p.results.trim() ? [md(`## Results so far\n\n\`\`\`\n${p.results}\n\`\`\``)] : []),
    md(write),
  ];
  return JSON.stringify({ cells, metadata: { kernelspec: { name: "python3", display_name: "Python 3", language: "python" } }, nbformat: 4, nbformat_minor: 5 }, null, 1);
}
