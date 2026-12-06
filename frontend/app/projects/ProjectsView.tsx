"use client";

import Link from "next/link";
import { fmtDate } from "@/lib/api";
import { useStore } from "@/lib/learner";
import { Loading } from "@/components/ui";

export function ProjectsView() {
  const { store, ready } = useStore();
  const projects = Object.values(store.projects).sort((a, b) => b.updated.localeCompare(a.updated));
  if (!ready) return <Loading label="Loading your projects" />;
  return (
    <div className="stack loose narrow">
      <header className="pagehead">
        <h1>My projects</h1>
        <p className="lede">Small pieces of real work on open problems. Each has a notebook to run code in and a short write-up that separates what you found from what you think.</p>
        <p className="small muted">Saved in this browser only. When you&apos;re done, download it and share it however you like.</p>
      </header>
      {projects.length === 0 ? (
        <div className="empty">
          <h2>No projects yet</h2>
          <p>Find a problem that fits you and start a small project on it. It&apos;ll show up here.</p>
          <Link className="btn" href="/bridge">Find a project</Link>
        </div>
      ) : (
        <ul className="list card reveal">
          {projects.map((p) => (
            <li key={p.id} className="stack tight">
              <h2 style={{ fontSize: 16 }}><Link href={`/projects/${p.id}`}>{p.title}</Link></h2>
              <p className="small muted">{p.plan.template_label} · on {p.problem.name} · last changed {fmtDate(p.updated)}</p>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
