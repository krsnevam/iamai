"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { api, fmtDateTime, pct, useApi, useStored } from "@/lib/api";
import { Badge, ErrorNote, Loading } from "@/components/ui";

type QClaim = { id: number; type: string; text: string; source: string; url: string; year: number | null };
type QItem = {
  id: number; kind: "new_problem" | "status_change"; created: string; claims?: QClaim[]; problem?: string;
  payload: { suggested_name?: string; n_sources?: number; problem_id?: string; from?: string; to?: string; reason?: string };
};
type Queue = {
  items: QItem[]; stale: { id: string; name: string; status: string; unreviewed: number; reasons: string[] }[];
  problems: { id: string; name: string }[]; taxonomy: Record<string, { label: string; areas: string[] }>;
  statuses: Record<string, string>; concepts: { id: string; name: string }[];
};
type Act = (fn: () => Promise<unknown>) => Promise<boolean>;

const TABS = [["queue", "Queue"], ["entries", "Entries to review"], ["pipeline", "Pipeline and coverage"], ["gold", "Gold set"]] as const;
type Tab = (typeof TABS)[number][0];
const TYPE: Record<string, string> = { limitation: "Limitation", open_question: "Open question", future_work: "Future work", result: "Result" };

export function ReviewView() {
  const [tab, setTab] = useState<Tab>("queue");
  const [name, rename] = useStored("fp.reviewer");
  const queue = useApi<Queue>("/review/queue");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const who = name.trim();

  const act: Act = async (fn) => {
    if (!who) {
      setError("Enter your name at the top of the page first. Every decision is recorded against a reviewer.");
      window.scrollTo({ top: 0, behavior: "smooth" });
      return false;
    }
    setBusy(true);
    setError(null);
    try {
      await fn();
      queue.reload();
      return true;
    } catch (e) {
      setError((e as Error).message);
      return false;
    } finally {
      setBusy(false);
    }
  };

  const q = queue.data;
  const counts: Partial<Record<Tab, number>> = { queue: q?.items.length, entries: q?.stale.length };

  return (
    <div className="stack">
      <header className="pagehead">
        <h1>Expert review</h1>
        <p className="lede">Nothing the pipeline proposes changes the map until a person approves it. This is where that happens.</p>
      </header>
      <div className="field" style={{ maxWidth: 360 }}>
        <label htmlFor="reviewer">Reviewing as</label>
        <span className="hint">Your name is recorded with each decision and shown on entries you review. This local build has no sign-in.</span>
        <input id="reviewer" type="text" value={name} maxLength={60} autoComplete="name" onChange={(e) => rename(e.target.value)} />
      </div>
      <ErrorNote error={error} />
      <div className="tabs" role="tablist" aria-label="Review areas">
        {TABS.map(([k, label]) => (
          <button key={k} role="tab" id={`rt-${k}`} aria-selected={tab === k} aria-controls="review-panel" onClick={() => { setTab(k); setError(null); }}>
            {label}{counts[k] ? <span className="badge">{counts[k]}</span> : null}
          </button>
        ))}
      </div>
      <div role="tabpanel" id="review-panel" aria-labelledby={`rt-${tab}`} className="stack" style={{ paddingTop: 8 }}>
        {(tab === "queue" || tab === "entries") && queue.loading && !q ? <Loading label="Loading the review queue" /> : null}
        {(tab === "queue" || tab === "entries") && <ErrorNote error={queue.error} retry={queue.reload} />}
        {tab === "queue" && q && <QueueTab q={q} act={act} busy={busy} who={who} />}
        {tab === "entries" && q && <EntriesTab q={q} act={act} busy={busy} who={who} />}
        {tab === "pipeline" && <PipelineTab />}
        {tab === "gold" && <GoldTab act={act} busy={busy} who={who} />}
      </div>
    </div>
  );
}

function Claims({ claims }: { claims: QClaim[] }) {
  return (
    <details open={claims.length <= 4}>
      <summary className="small" style={{ cursor: "pointer" }}>{claims.length} supporting passage{claims.length === 1 ? "" : "s"}</summary>
      <ul className="list small" style={{ marginTop: 8 }}>
        {claims.map((c) => (
          <li key={c.id} className="stack tight" style={{ padding: "8px 0" }}>
            <blockquote className="passage small">{c.text}</blockquote>
            <span className="tiny muted">{TYPE[c.type] ?? c.type} · <a href={c.url} target="_blank" rel="noreferrer">{c.source}</a>{c.year ? ` (${c.year})` : ""}</span>
          </li>
        ))}
      </ul>
    </details>
  );
}

function QueueTab({ q, act, busy, who }: { q: Queue; act: Act; busy: boolean; who: string }) {
  if (q.items.length === 0) {
    return (
      <div className="empty">
        <h2>The queue is empty</h2>
        <p>Proposed new problems and status changes appear here. The pipeline proposes a new problem when at least three papers describe the same gap that no existing problem covers.</p>
      </div>
    );
  }
  return (
    <div className="stack">
      {q.items.map((it) => (
        it.kind === "new_problem" ? <NewProblem key={it.id} it={it} q={q} act={act} busy={busy} who={who} />
          : <StatusChange key={it.id} it={it} q={q} act={act} busy={busy} who={who} />
      ))}
    </div>
  );
}

function NewProblem({ it, q, act, busy, who }: { it: QItem; q: Queue; act: Act; busy: boolean; who: string }) {
  const [name, setName] = useState("");
  const [definition, setDefinition] = useState("");
  const [category, setCategory] = useState("capability");
  const [area, setArea] = useState(q.taxonomy.capability?.areas[0] ?? "");
  const [concepts, setConcepts] = useState<string[]>([]);
  const [keywords, setKeywords] = useState("");
  const [into, setInto] = useState("");
  const [note, setNote] = useState("");
  const base = `/review/items/${it.id}`;
  return (
    <article className="card stack">
      <div className="row"><Badge tone="info">Proposed new problem</Badge><span className="tiny muted">{fmtDateTime(it.created)} · {it.payload.n_sources} sources</span></div>
      <p className="small muted">
        The pipeline found {it.claims?.length} gap statements that resemble each other and match no problem on the map. It could not name the cluster reliably;
        its most central statement is: “{it.payload.suggested_name}”
      </p>
      <Claims claims={it.claims ?? []} />
      <hr />
      <h3>Publish as a new problem</h3>
      <div className="grid2">
        <div className="field">
          <label htmlFor={`n-${it.id}`}>Name</label>
          <input id={`n-${it.id}`} type="text" value={name} maxLength={90} onChange={(e) => setName(e.target.value)} />
        </div>
        <div className="grid2">
          <div className="field">
            <label htmlFor={`c-${it.id}`}>Group</label>
            <select id={`c-${it.id}`} value={category} onChange={(e) => { setCategory(e.target.value); setArea(q.taxonomy[e.target.value].areas[0]); }}>
              {Object.entries(q.taxonomy).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
            </select>
          </div>
          <div className="field">
            <label htmlFor={`a-${it.id}`}>Area</label>
            <select id={`a-${it.id}`} value={area} onChange={(e) => setArea(e.target.value)}>
              {q.taxonomy[category].areas.map((a) => <option key={a} value={a}>{a}</option>)}
            </select>
          </div>
        </div>
      </div>
      <div className="field">
        <label htmlFor={`d-${it.id}`}>Definition</label>
        <span className="hint">One sentence a learner could read cold.</span>
        <textarea id={`d-${it.id}`} rows={2} value={definition} onChange={(e) => setDefinition(e.target.value)} />
      </div>
      <div className="field">
        <label htmlFor={`k-${it.id}`}>Terms that identify it <span className="hint">(comma-separated)</span></label>
        <span className="hint">Future passages are only attached to this problem if they contain one of these terms.</span>
        <input id={`k-${it.id}`} type="text" value={keywords} onChange={(e) => setKeywords(e.target.value)} />
      </div>
      <details>
        <summary className="small" style={{ cursor: "pointer" }}>Concepts a learner needs for it ({concepts.length} chosen)</summary>
        <div className="grid3" style={{ marginTop: 8, gap: 4 }}>
          {q.concepts.map((c) => (
            <label key={c.id} className="row small" style={{ fontWeight: 400, minHeight: 32 }}>
              <input type="checkbox" checked={concepts.includes(c.id)} onChange={(e) => setConcepts(e.target.checked ? [...concepts, c.id] : concepts.filter((x) => x !== c.id))} />
              {c.name}
            </label>
          ))}
        </div>
      </details>
      <div>
        <button className="btn" disabled={busy} onClick={() => act(() => api.post(`${base}/approve`, {
          reviewer: who, name, definition, category, area, concept_ids: concepts, keywords: keywords.split(",").map((k) => k.trim()).filter(Boolean),
        }))}>Publish this problem</button>
      </div>
      <hr />
      <div className="grid2">
        <div className="stack tight">
          <div className="field">
            <label htmlFor={`m-${it.id}`}>Or merge the passages into an existing problem</label>
            <select id={`m-${it.id}`} value={into} onChange={(e) => setInto(e.target.value)}>
              <option value="">Choose a problem</option>
              {q.problems.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
          </div>
          <div><button className="btn secondary" disabled={busy || !into} onClick={() => act(() => api.post(`${base}/merge`, { reviewer: who, into }))}>Merge</button></div>
        </div>
        <div className="stack tight">
          <div className="field">
            <label htmlFor={`r-${it.id}`}>Or reject the proposal <span className="hint">(reason, optional)</span></label>
            <input id={`r-${it.id}`} type="text" value={note} onChange={(e) => setNote(e.target.value)} />
          </div>
          <div><button className="btn danger" disabled={busy} onClick={() => act(() => api.post(`${base}/reject`, { reviewer: who, note }))}>Reject</button></div>
        </div>
      </div>
    </article>
  );
}

function StatusChange({ it, q, act, busy, who }: { it: QItem; q: Queue; act: Act; busy: boolean; who: string }) {
  const base = `/review/items/${it.id}`;
  return (
    <article className="card stack">
      <div className="row"><Badge tone="info">Proposed status change</Badge><span className="tiny muted">{fmtDateTime(it.created)}</span></div>
      <h3>
        <Link href={`/frontier/${it.payload.problem_id}`}>{it.problem}</Link>: {q.statuses[it.payload.from ?? ""] ?? it.payload.from} → {q.statuses[it.payload.to ?? ""] ?? it.payload.to}
      </h3>
      <p className="small">{it.payload.reason} Results in abstracts are self-reported by their authors; check that they bear on this problem before approving.</p>
      <Claims claims={it.claims ?? []} />
      <div className="row">
        <button className="btn" disabled={busy} onClick={() => act(() => api.post(`${base}/approve-status`, { reviewer: who }))}>Approve the change</button>
        <button className="btn danger" disabled={busy} onClick={() => act(() => api.post(`${base}/reject`, { reviewer: who, note: "" }))}>Keep the current status</button>
      </div>
    </article>
  );
}


// ------------------------------------------------------------------ entries
type Ev = { id: number; type: string; text: string; reviewed: boolean; source: { title: string; url: string; date: string | null } };
type ProblemFull = { id: string; name: string; definition: string; status: string; evidence: Ev[] };

function EntriesTab({ q, act, busy, who }: { q: Queue; act: Act; busy: boolean; who: string }) {
  const [open, setOpen] = useState<string | null>(null);
  if (q.stale.length === 0) {
    return (
      <div className="empty">
        <h2>Every entry is up to date</h2>
        <p>An entry comes back here when the pipeline attaches new evidence to it, or 30 days after its last review.</p>
      </div>
    );
  }
  return (
    <div className="stack">
      <p className="small muted">Entries that have never been reviewed, have new evidence, or were last reviewed more than 30 days ago. Most new evidence first.</p>
      <ul className="list card">
        {q.stale.map((s) => (
          <li key={s.id} className="stack">
            <div className="row between">
              <div className="grow">
                <h3><Link href={`/frontier/${s.id}`}>{s.name}</Link></h3>
                <p className="small muted">{q.statuses[s.status]} · {s.reasons.join("; ")}</p>
              </div>
              <button className="btn secondary sm" aria-expanded={open === s.id} onClick={() => setOpen(open === s.id ? null : s.id)}>
                {open === s.id ? "Close" : "Review this entry"}
              </button>
            </div>
            {open === s.id && <EntryReview id={s.id} q={q} act={act} busy={busy} who={who} />}
          </li>
        ))}
      </ul>
    </div>
  );
}

function EntryReview({ id, q, act, busy, who }: { id: string; q: Queue; act: Act; busy: boolean; who: string }) {
  const { data: p, error, loading, reload } = useApi<ProblemFull>(`/frontier/problems/${id}`);
  const [sel, setSel] = useState<number[]>([]);
  const [status, setStatus] = useState("");
  const [name, setName] = useState("");
  const [definition, setDefinition] = useState("");
  const [newName, setNewName] = useState("");
  const [newDef, setNewDef] = useState("");
  if (loading && !p) return <Loading label="Loading the entry" />;
  if (error && !p) return <ErrorNote error={error} retry={reload} />;
  if (!p) return null;
  const run = async (fn: () => Promise<unknown>) => {
    if (await act(fn)) {
      setSel([]);
      reload();
    }
  };
  return (
    <div className="stack" style={{ borderLeft: "3px solid var(--line)", paddingLeft: 16 }}>
      <p className="small">{p.definition}</p>
      {p.evidence.length === 0 ? <p className="small muted">No evidence is attached. Confirming records that you have checked the definition and status as they stand.</p> : (
        <fieldset className="stack tight">
          <legend className="label">Attached passages. Tick any that do not belong, or that belong to a different problem.</legend>
          {p.evidence.map((e) => (
            <label key={e.id} className="choice small">
              <input type="checkbox" checked={sel.includes(e.id)} onChange={(ev) => setSel(ev.target.checked ? [...sel, e.id] : sel.filter((x) => x !== e.id))} />
              <span>
                <span className="muted">{TYPE[e.type] ?? e.type}{e.reviewed ? "" : " · new"}:</span> {e.text}
                <span className="tiny muted"> — <a href={e.source.url} target="_blank" rel="noreferrer">{e.source.title}</a>{e.source.date ? `, ${e.source.date}` : ""}</span>
              </span>
            </label>
          ))}
        </fieldset>
      )}
      {sel.length > 0 && (
        <div className="card flat stack">
          <p className="small"><strong>{sel.length} passage{sel.length === 1 ? "" : "s"} ticked.</strong></p>
          <div>
            <button className="btn danger sm" disabled={busy} onClick={() => run(async () => { for (const c of sel) await api.post(`/review/claims/${c}/detach`, { reviewer: who }); })}>
              Remove from this problem
            </button>
          </div>
          <div className="grid2">
            <div className="field">
              <label htmlFor={`sn-${id}`}>Or split them into a new problem named</label>
              <input id={`sn-${id}`} type="text" value={newName} onChange={(e) => setNewName(e.target.value)} />
            </div>
            <div className="field">
              <label htmlFor={`sd-${id}`}>Its definition</label>
              <input id={`sd-${id}`} type="text" value={newDef} onChange={(e) => setNewDef(e.target.value)} />
            </div>
          </div>
          <div>
            <button className="btn secondary sm" disabled={busy} onClick={() => run(() => api.post(`/review/problems/${id}/split`, { reviewer: who, claim_ids: sel, name: newName, definition: newDef }))}>
              Split into a new problem
            </button>
          </div>
        </div>
      )}
      <details>
        <summary className="small" style={{ cursor: "pointer" }}>Rename or change status</summary>
        <div className="stack" style={{ marginTop: 12 }}>
          <div className="grid2">
            <div className="field">
              <label htmlFor={`rn-${id}`}>New name</label>
              <input id={`rn-${id}`} type="text" value={name} placeholder={p.name} onChange={(e) => setName(e.target.value)} />
            </div>
            <div className="field">
              <label htmlFor={`rd-${id}`}>New definition <span className="hint">(optional)</span></label>
              <input id={`rd-${id}`} type="text" value={definition} onChange={(e) => setDefinition(e.target.value)} />
            </div>
          </div>
          <div><button className="btn secondary sm" disabled={busy || !name.trim()} onClick={() => run(() => api.post(`/review/problems/${id}/rename`, { reviewer: who, name, definition: definition.trim() || null }))}>Rename</button></div>
          <div className="row" style={{ alignItems: "flex-end" }}>
            <div className="field">
              <label htmlFor={`st-${id}`}>Status</label>
              <select id={`st-${id}`} value={status || p.status} onChange={(e) => setStatus(e.target.value)}>
                {Object.entries(q.statuses).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </select>
            </div>
            <button className="btn secondary sm" disabled={busy || !status || status === p.status} onClick={() => run(() => api.post(`/review/problems/${id}/status`, { reviewer: who, status }))}>Set status</button>
          </div>
        </div>
      </details>
      <div>
        <button className="btn" disabled={busy} onClick={() => run(() => api.post(`/review/problems/${id}/confirm`, { reviewer: who }))}>
          Confirm the entry as reviewed
        </button>
        <p className="tiny muted" style={{ marginTop: 6 }}>Marks every passage still attached as reviewed and labels the entry “Known” until new evidence arrives.</p>
      </div>
    </div>
  );
}

// ------------------------------------------------------------------ pipeline
type Run = {
  id: number; status: string; stage: string; trigger: string; started: string; finished: string | null; error: string;
  stats: {
    curated?: { new: number }; recent?: Record<string, { fetched: number; new: number }>; extract?: { sources: number; claims: number; extractor: string };
    attach?: { attached: number }; proposals?: { proposed: number };
  };
};
type Status = {
  running: boolean; runs: Run[]; lag_days: number | null; pending_review: number; schedule: string; embeddings: string;
  llm: { pipeline: boolean; learner_features: boolean };
  sources: { total: number; by_type: Record<string, number>; primary_categories: Record<string, number>; by_month: Record<string, number>; regions: string; not_yet_covered: string[] };
  claims: { total: number; by_type: Record<string, number>; attached: number };
};

function PipelineTab() {
  const { data: s, error, loading, reload } = useApi<Status>("/frontier/status");
  const [busy, setBusy] = useState(false);
  const [startError, setStartError] = useState<string | null>(null);
  const running = s?.running ?? false;

  useEffect(() => {
    if (!running) return;
    const t = window.setInterval(reload, 4000);
    return () => window.clearInterval(t);
  }, [running, reload]);

  async function start() {
    setBusy(true);
    setStartError(null);
    try {
      await api.post("/review/pipeline/run", { per_category: 150 });
      reload();
    } catch (e) {
      setStartError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  if (loading && !s) return <Loading label="Loading pipeline status" />;
  if (error && !s) return <ErrorNote error={error} retry={reload} />;
  if (!s) return null;
  const newSources = (r: Run) => (r.stats.curated?.new ?? 0) + Object.values(r.stats.recent ?? {}).reduce((n, c) => n + c.new, 0);

  return (
    <div className="stack loose">
      <section className="section" aria-labelledby="pr">
        <div className="row between">
          <h2 id="pr">Runs</h2>
          <button className="btn" onClick={start} disabled={busy || running}>{running ? "A run is in progress…" : "Run the pipeline now"}</button>
        </div>
        <p className="small muted">
          Scheduled {s.schedule}. Each run fetches the newest arXiv listings in cs.LG, cs.CL and cs.AI plus the curated surveys, extracts gap and result statements from abstracts,
          attaches them to problems, and queues proposals. It takes a few minutes and needs internet access.
        </p>
        <ErrorNote error={startError} />
        {s.runs.length === 0 ? <p className="small muted">No run has started yet.</p> : (
          <div className="table-wrap">
            <table className="table">
              <thead><tr><th>Started</th><th>Trigger</th><th>State</th><th>New sources</th><th>Statements</th><th>Attached</th><th>Proposals</th></tr></thead>
              <tbody>
                {s.runs.map((r) => (
                  <tr key={r.id}>
                    <td>{fmtDateTime(r.started)}</td>
                    <td>{r.trigger === "schedule" ? "Scheduled" : "Manual"}</td>
                    <td>
                      {r.status === "succeeded" ? <Badge tone="ok">Finished</Badge> : r.status === "failed" ? <Badge tone="bad">Failed</Badge> : <Badge tone="info">Running: {r.stage}</Badge>}
                      {r.error && <p className="tiny" style={{ marginTop: 4, maxWidth: 320 }}>{r.error}</p>}
                    </td>
                    <td className="num">{r.stats.recent || r.stats.curated ? newSources(r) : ""}</td>
                    <td className="num">{r.stats.extract ? `${r.stats.extract.claims} (${r.stats.extract.extractor})` : ""}</td>
                    <td className="num">{r.stats.attach?.attached ?? ""}</td>
                    <td className="num">{r.stats.proposals?.proposed ?? ""}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="section" aria-labelledby="cov">
        <h2 id="cov">Coverage</h2>
        <div className="grid2">
          <div className="card stack tight">
            <h3>What has been read</h3>
            <dl className="kv">
              <dt>Sources</dt><dd className="num">{s.sources.total} ({Object.entries(s.sources.by_type).map(([k, v]) => `${v} ${k}${v === 1 ? "" : "s"}`).join(", ")})</dd>
              <dt>Newest source</dt><dd>{s.lag_days === null ? "none yet" : `${s.lag_days} day${s.lag_days === 1 ? "" : "s"} old`}</dd>
              <dt>Statements</dt><dd className="num">{s.claims.total} extracted, {s.claims.attached} attached to a problem</dd>
              <dt>By kind</dt><dd>{Object.entries(s.claims.by_type).map(([k, v]) => `${v} ${(TYPE[k] ?? k).toLowerCase()}`).join(", ") || "none yet"}</dd>
              <dt>Languages</dt><dd>English only</dd>
              <dt>Regions</dt><dd>{s.sources.regions}</dd>
              <dt>Waiting for review</dt><dd className="num">{s.pending_review}</dd>
            </dl>
          </div>
          <div className="card stack tight">
            <h3>What has not</h3>
            <p className="small muted">Sources named in the design that this build does not ingest. Problems that live mainly in these will be under-represented on the map.</p>
            <ul className="small">{s.sources.not_yet_covered.map((x) => <li key={x}>{x}</li>)}</ul>
          </div>
        </div>
        <div className="grid2">
          <div className="table-wrap">
            <table className="table">
              <thead><tr><th>Primary arXiv category</th><th>Sources</th></tr></thead>
              <tbody>{Object.entries(s.sources.primary_categories).map(([k, v]) => <tr key={k}><td>{k}</td><td className="num">{v}</td></tr>)}</tbody>
            </table>
          </div>
          <div className="table-wrap">
            <table className="table">
              <thead><tr><th>Publication month</th><th>Sources</th></tr></thead>
              <tbody>{Object.entries(s.sources.by_month).map(([k, v]) => <tr key={k}><td className="num">{k}</td><td className="num">{v}</td></tr>)}</tbody>
            </table>
          </div>
        </div>
      </section>

      <section className="section" aria-labelledby="eng">
        <h2 id="eng">How statements are produced</h2>
        <dl className="kv">
          <dt>Extraction</dt>
          <dd>{s.llm.pipeline ? "A language model, capped per update; every quote is checked to be a word-for-word span of the source." : "Cue-phrase rules (no model configured). Lower recall than a language model, and it reads abstracts only."}</dd>
          <dt>Matching</dt><dd>A statement is attached only if it contains one of the problem’s identifying terms and is close to it in embedding space ({s.embeddings}).</dd>
        </dl>
      </section>
    </div>
  );
}

// ------------------------------------------------------------------ gold set
type GoldNext = { source: { id: number; title: string; url: string } | null; sentences?: { i: number; text: string }[]; labelled_sources?: number };
type PR = { precision: number | null; recall: number | null; predicted: number; gold: number; correct: number };
type Metrics = { sources: number; sentences: number; gap: PR; result: PR; note: string };

function GoldTab({ act, busy, who }: { act: Act; busy: boolean; who: string }) {
  const next = useApi<GoldNext>("/review/gold/next");
  const metrics = useApi<Metrics>("/review/gold/metrics");
  const [labels, setLabels] = useState<Record<string, string>>({});
  const src = next.data?.source;

  async function save() {
    if (!src) return;
    const ok = await act(() => api.post("/review/gold", { reviewer: who, source_id: src.id, labels }));
    if (ok) {
      setLabels({});
      next.reload();
      metrics.reload();
      window.scrollTo({ top: 0 });
    }
  }

  const m = metrics.data;
  const cell = (v: number | null) => (v === null ? "n/a" : `${pct(v)}%`);
  return (
    <div className="stack loose">
      <section className="section" aria-labelledby="gm">
        <h2 id="gm">Extractor accuracy against the gold set</h2>
        <ErrorNote error={metrics.error} retry={metrics.reload} />
        {m && m.sources === 0 && <p className="small muted">No abstracts have been labelled yet, so accuracy is unmeasured. Label a few below to get a first estimate.</p>}
        {m && m.sources > 0 && (
          <>
            <div className="table-wrap">
              <table className="table" style={{ width: "auto" }}>
                <thead><tr><th>Statement kind</th><th>Precision</th><th>Recall</th><th>Extracted</th><th>In gold set</th><th>Agree</th></tr></thead>
                <tbody>
                  {([["gap", "Gaps (limitation, open question, future work)"], ["result", "Results"]] as const).map(([k, label]) => (
                    <tr key={k}><td>{label}</td><td className="num">{cell(m[k].precision)}</td><td className="num">{cell(m[k].recall)}</td>
                      <td className="num">{m[k].predicted}</td><td className="num">{m[k].gold}</td><td className="num">{m[k].correct}</td></tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="small muted">From {m.sentences} sentences in {m.sources} abstract{m.sources === 1 ? "" : "s"}. {m.note}</p>
          </>
        )}
      </section>

      <section className="section" aria-labelledby="gl">
        <h2 id="gl">Label an abstract</h2>
        {next.loading && !next.data ? <Loading label="Loading an abstract" /> : null}
        <ErrorNote error={next.error} retry={next.reload} />
        {next.data && !src && (
          <div className="empty"><p>Every ingested abstract has been labelled, or nothing has been ingested yet. Run the pipeline to fetch more.</p></div>
        )}
        {src && (
          <div className="stack">
            <p><a href={src.url} target="_blank" rel="noreferrer">{src.title}</a></p>
            <p className="small muted">For each sentence, say whether it states a gap (a limitation, open question or future work), reports a result, or neither. You are not shown what the extractor chose.</p>
            {(next.data?.sentences ?? []).map((s) => (
              <fieldset key={s.i} className="card stack tight">
                <legend className="sr-only">Sentence {s.i + 1}</legend>
                <p className="small">{s.text}</p>
                <div className="row">
                  {([["gap", "States a gap"], ["result", "Reports a result"], ["none", "Neither"]] as const).map(([k, label]) => (
                    <label key={k} className="row small" style={{ fontWeight: 400, gap: 6, minHeight: 32 }}>
                      <input type="radio" name={`g-${s.i}`} checked={(labels[s.i] ?? "none") === k} onChange={() => setLabels({ ...labels, [s.i]: k })} />
                      {label}
                    </label>
                  ))}
                </div>
              </fieldset>
            ))}
            <div><button className="btn" onClick={save} disabled={busy}>Save labels and show the next abstract</button></div>
          </div>
        )}
      </section>
    </div>
  );
}
