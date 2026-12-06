"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { api, useApi } from "@/lib/api";
import { update, useStore, type LocalProject } from "@/lib/learner";
import type { Cell, Check, Writeup } from "@/lib/types";
import { CodeEditor, ErrorNote, Loading, Md } from "@/components/ui";
import { TutorPanel } from "@/components/TutorPanel";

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
        <div className="row"><Link className="btn" href="/projects">My projects</Link><Link className="btn secondary" href="/#your-data">Load a copy</Link></div>
      </div>
    );
  }
  return <Workspace project={project} />;
}

function Workspace({ project }: { project: LocalProject }) {
  const router = useRouter();
  const [editing, setEditing] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const { cells, writeup, plan } = project;
  const settled = useSettled({ plan, cells, writeup }, 700);
  const check = useApi<{ checklist: Check[]; missing: string[] }>("/projects/check", { project: settled });

  const save = (patch: Partial<LocalProject>) =>
    update((s) => ({ ...s, projects: { ...s.projects, [project.id]: { ...s.projects[project.id], ...patch, updated: new Date().toISOString() } } }));
  const setCells = (next: Cell[]) => save({ cells: next });
  const patchCell = (id: string, patch: Partial<Cell>) => setCells(cells.map((c) => (c.id === id ? { ...c, ...patch } : c)));

  function addCell(kind: Cell["kind"]) {
    let n = cells.length + 1;
    while (cells.some((c) => c.id === `c${n}`)) n += 1;
    setCells([...cells, { id: `c${n}`, kind, source: "", output: "" }]);
    if (kind === "markdown") setEditing(`c${n}`);
  }

  function move(id: string, dir: -1 | 1) {
    const i = cells.findIndex((c) => c.id === id);
    const j = i + dir;
    if (j < 0 || j >= cells.length) return;
    const next = [...cells];
    [next[i], next[j]] = [next[j], next[i]];
    setCells(next);
  }

  async function run(id: string) {
    setBusy(`run-${id}`);
    setError(null);
    try {
      const r = await api.post<{ output: string }>("/projects/run", { cell_id: id, cells });
      update((s) => {
        const cur = s.projects[project.id];
        if (!cur) return s;
        const next = cur.cells.map((c) => (c.id === id ? { ...c, output: r.output } : c));
        return { ...s, projects: { ...s.projects, [project.id]: { ...cur, cells: next, updated: new Date().toISOString() } } };
      });
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(null);
    }
  }

  function download(kind: "md" | "ipynb") {
    const name = project.title.replace(/[^\w]+/g, "-").replace(/^-|-$/g, "").toLowerCase().slice(0, 60) || "project";
    const body = kind === "md" ? toMarkdown(project) : toNotebook(project);
    const blob = new Blob([body], { type: kind === "md" ? "text/markdown" : "application/x-ipynb+json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `${name}.${kind}`;
    a.click();
    URL.revokeObjectURL(a.href);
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
                  <dd>“{plan.anchor.text}” — <a href={plan.anchor.href} target="_blank" rel="noreferrer">{plan.anchor.source}</a>{plan.anchor.year ? ` (${plan.anchor.year})` : ""}</dd>
                </>
              )}
            </dl>
            <p className="tiny muted">Started from a project template. Change it as you learn more.</p>
          </section>

          <section className="section" aria-labelledby="nb">
            <h2 id="nb">Notebook</h2>
            <p className="small muted">Code runs safely, cut off from the internet, for up to 20 seconds. Running a cell runs the code cells above it first. Try <code>import probe1</code> and <code>probe1.ask(&quot;your question&quot;)</code> to test the practice AI from Break the AI.</p>
            {cells.length === 0 && <p className="small muted">Empty for now. Add a note or some code to begin.</p>}
            <div className="stack">
              {cells.map((c, i) => (
                <div key={c.id} className="card stack tight">
                  <div className="row between">
                    <span className="label">{c.kind === "code" ? "Code" : "Note"} · {i + 1}</span>
                    <span className="row" style={{ gap: 4 }}>
                      {c.kind === "markdown" && (
                        <button className="btn quiet sm" onClick={() => setEditing(editing === c.id ? null : c.id)}>{editing === c.id ? "Done" : "Edit"}</button>
                      )}
                      <button className="btn quiet sm" onClick={() => move(c.id, -1)} disabled={i === 0} aria-label={`Move cell ${i + 1} up`}>↑</button>
                      <button className="btn quiet sm" onClick={() => move(c.id, 1)} disabled={i === cells.length - 1} aria-label={`Move cell ${i + 1} down`}>↓</button>
                      <button className="btn quiet sm" onClick={() => setCells(cells.filter((x) => x.id !== c.id))} aria-label={`Delete cell ${i + 1}`}>Delete</button>
                    </span>
                  </div>
                  {c.kind === "markdown" ? (
                    editing === c.id ? (
                      <div className="field">
                        <label className="sr-only" htmlFor={`md-${c.id}`}>Note {i + 1}</label>
                        <textarea id={`md-${c.id}`} rows={Math.min(20, Math.max(4, c.source.split("\n").length + 1))} value={c.source}
                                  onChange={(e) => patchCell(c.id, { source: e.target.value })} />
                        <span className="hint">You can use Markdown for headings, lists and links.</span>
                      </div>
                    ) : c.source.trim() ? <Md>{c.source}</Md> : <p className="small muted">Empty note. Choose Edit to write in it.</p>
                  ) : (
                    <>
                      <CodeEditor label={`Code cell ${i + 1}`} value={c.source} onChange={(v) => patchCell(c.id, { source: v })}
                                  rows={Math.min(24, Math.max(4, c.source.split("\n").length + 1))} />
                      <div>
                        <button className="btn secondary sm" onClick={() => run(c.id)} disabled={busy !== null}>
                          {busy === `run-${c.id}` ? "Running…" : "Run"}
                        </button>
                      </div>
                      {c.output && <pre className="output" tabIndex={0} aria-label={`Output of cell ${i + 1}`}>{c.output}</pre>}
                    </>
                  )}
                </div>
              ))}
            </div>
            <div className="row">
              <button className="btn secondary sm" onClick={() => addCell("code")}>Add code</button>
              <button className="btn secondary sm" onClick={() => addCell("markdown")}>Add a note</button>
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

          <ErrorNote error={error} />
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
          <TutorPanel thread={`project:${project.id}`} title="Research mentor" name="Mentor" project={{ plan, cells, writeup }}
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
  out.push("## Summary", "", w.summary || "_(not written)_", "", "## What I found", "", w.known || "_(not written)_", "",
    "## What I think", "", w.believed || "_(not written)_", "", "## What's still open", "", w.unknown || "_(not written)_", "", "## Notebook", "");
  for (const c of p.cells) {
    if (c.kind === "markdown") out.push(c.source, "");
    else {
      out.push("```python", c.source, "```", "");
      if (c.output) out.push("Output:", "", "```", c.output, "```", "");
    }
  }
  return out.join("\n");
}

function toNotebook(p: LocalProject): string {
  const lines = (s: string) => s.split("\n").map((l, i, a) => (i < a.length - 1 ? `${l}\n` : l));
  const intro = `# ${p.title}\n\nOn the open problem **${p.problem.name}**: ${p.problem.definition}\n\n**Goal:** ${p.plan.goal}\n\n**Done when:** ${p.plan.result_criterion}`;
  const write = `## Write-up\n\n**Summary.** ${p.writeup.summary}\n\n**What I found.** ${p.writeup.known}\n\n**What I think.** ${p.writeup.believed}\n\n**What's still open.** ${p.writeup.unknown}`;
  const cells = [
    { cell_type: "markdown", metadata: {}, source: lines(intro) },
    ...p.cells.map((c) => c.kind === "markdown"
      ? { cell_type: "markdown", metadata: {}, source: lines(c.source) }
      : { cell_type: "code", metadata: {}, execution_count: null, source: lines(c.source),
          outputs: c.output ? [{ output_type: "stream", name: "stdout", text: lines(c.output) }] : [] }),
    { cell_type: "markdown", metadata: {}, source: lines(write) },
  ];
  return JSON.stringify({ cells, metadata: { kernelspec: { name: "python3", display_name: "Python 3", language: "python" } }, nbformat: 4, nbformat_minor: 5 }, null, 1);
}
