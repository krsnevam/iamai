"use client";

import Link from "next/link";
import { useApi } from "@/lib/api";
import { useProgress } from "@/lib/learner";
import type { ConceptLite } from "@/lib/types";
import { Badge, ErrorNote, Loading } from "@/components/ui";

export type PathData = {
  next: { type: string; href: string; title: string; reason: string } | null;
  due_reviews: { concept_id: string; name: string }[];
  modules: {
    id: string; order: number; title: string; summary: string; concepts: ConceptLite[]; mastered: number; total: number;
    status: "mastered" | "in_progress" | "not_started"; lab_passed: boolean; challenge_passed: boolean; explain_passed: boolean; relevant: boolean;
  }[];
  nuance: { id: string; title: string; passed: boolean; ready: boolean; missing: { id: string; name: string; module_id: string | null }[]; concepts: ConceptLite[] }[];
  totals: { concepts: number; mastered: number; foundation: number; foundation_mastered: number; evidence: number };
};

const NEXT_VERB: Record<string, string> = {
  review: "Do a quick refresher", explanation: "Start reading", lab: "Open the lab", challenge: "Try the challenge",
  check: "Check what you know", nuance: "Open the lab", frontier: "Find a problem to work on",
};

export function LearnView() {
  const { progress, ready } = useProgress();
  const { data, error, loading, reload } = useApi<PathData>(ready ? "/path" : null, { progress });
  if (loading && !data) return <Loading label="Loading your path" />;
  if (error && !data) return <ErrorNote error={error} retry={reload} />;
  if (!data) return null;
  const t = data.totals;
  const nuancePassed = data.nuance.filter((n) => n.passed).length;

  return (
    <div className="stack loose">
      <header className="pagehead">
        <h1>Learn</h1>
        <p className="muted">
          You&apos;ve learned <span className="num">{t.mastered} of {t.concepts}</span> ideas so far.{" "}
          <Link href="/learn/mastery">See them all</Link>
        </p>
        {!progress.profile.placed && (
          <p className="small"><Link href="/onboard">Take the 5-minute quiz</Link> to skip what you already know.</p>
        )}
      </header>

      {data.next && (
        <section className="card accent stack" aria-labelledby="next">
          <p className="label">Up next for you</p>
          <h2 id="next">{data.next.title}</h2>
          <p className="muted">{data.next.reason}</p>
          <div><Link className="btn" href={data.next.href}>{NEXT_VERB[data.next.type] ?? "Continue"}</Link></div>
        </section>
      )}

      {data.due_reviews.length > 0 && data.next?.type !== "review" && (
        <div className="note warn">
          <p>{data.due_reviews.length} idea{data.due_reviews.length === 1 ? "" : "s"} you learned a while ago could use a quick refresher, so they stick.</p>
          <Link className="btn secondary sm" href="/learn/review">Refresh now</Link>
        </div>
      )}

      <section className="section" aria-labelledby="mods">
        <h2 id="mods">The basics</h2>
        <ol className="list card reveal" style={{ listStyle: "none" }}>
          {data.modules.map((m) => (
            <li key={m.id}>
              <div className="row between top">
                <div className="grow stack tight">
                  <div className="row">
                    <h3><Link href={`/learn/${m.id}`}>{m.order}. {m.title}</Link></h3>
                    {m.status === "mastered" && <Badge tone="ok">Done</Badge>}
                    {m.status === "in_progress" && <Badge tone="info">Started</Badge>}
                    {m.relevant && m.status !== "mastered" && <span className="tiny muted">Matches your goals</span>}
                  </div>
                  <p className="small muted">{m.summary}</p>
                </div>
                <div className="stack tight" style={{ alignItems: "flex-end" }}>
                  <span className="dots" aria-hidden="true">{m.concepts.map((c) => <i key={c.id} className={c.mastered ? "on" : ""} title={c.name} />)}</span>
                  <span className="tiny muted num">{m.mastered} of {m.total} ideas</span>
                </div>
              </div>
            </li>
          ))}
        </ol>
      </section>

      <section className="section" aria-labelledby="nu">
        <div className="row between">
          <h2 id="nu">Break the AI</h2>
          <span className="small muted num">{nuancePassed} of {data.nuance.length} done</span>
        </div>
        <p className="muted small">Catch a practice AI failing in the ways real ones do: making things up, caving under pressure, cheating on tests.</p>
        <div><Link className="btn secondary" href="/nuance">See the labs</Link></div>
      </section>
    </div>
  );
}
