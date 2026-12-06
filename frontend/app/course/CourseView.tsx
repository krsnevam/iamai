"use client";

import Link from "next/link";
import { CHAPTERS, chapter, route as getRoute, routeMinutes } from "@/lib/course";
import { useStore } from "@/lib/learner";

export function CourseView() {
  const { store, ready } = useStore();
  const using = chapter("using-ai-well");
  const mine = ready ? getRoute(store.route) : null;
  return (
    <div className="stack loose narrow">
      <header className="hero">
        <h1>How AI works, from one neuron to today&apos;s frontier</h1>
        <p className="lede">
          No maths and no setup. Each chapter lets you play with a small working model right in this page, then ends at a real problem that
          researchers haven&apos;t solved yet.
        </p>
      </header>

      {mine ? (
        <div className="card featured stack tight">
          <p className="label">Your route · {mine.chapters.length} chapters · about {routeMinutes(mine)} minutes</p>
          <p><strong>{mine.title}.</strong> {mine.text}</p>
          <ol className="small route-steps">
            {mine.chapters.map((id) => {
              const c = chapter(id);
              const finished = (store.course?.[id] ?? []).length >= c.tries.length;
              return <li key={id}><Link href={`/course/${id}`}>{c.title}</Link> <span className="muted">· {finished ? "done" : `${c.minutes} minutes`}</span></li>;
            })}
          </ol>
          <p className="small"><Link href="/#routes">Pick a different route</Link></p>
        </div>
      ) : (
        <div className="card featured stack tight">
          <p className="label">Just want to use ChatGPT, Claude or Gemini better?</p>
          <p>Chapters 7, 8 and 9 stand on their own. Start with chapter 7: how to ask for what you want, check what you get, and keep private things private.</p>
          <div className="row">
            <Link className="btn" href={`/course/${using.id}`}>{using.title}</Link>
            <Link className="btn secondary" href="/course/everyday-ai">Fakes, scams and big claims</Link>
          </div>
        </div>
      )}

      {mine && <h2>All 9 chapters</h2>}
      <ol className="chapters reveal">
        {CHAPTERS.map((c) => {
          const done = ready ? (store.course?.[c.id] ?? []).length : 0;
          return (
            <li key={c.id} className="card row top hover" style={{ flexWrap: "nowrap", gap: 16 }}>
              <span className="num-dot" aria-hidden="true">{done === c.tries.length ? "✓" : c.number}</span>
              <div className="stack tight grow">
                <h2 style={{ fontSize: 18 }}>
                  <Link href={`/course/${c.id}`}>{c.title}</Link>
                  <span className="sr-only">, chapter {c.number}</span>
                </h2>
                <p className="small muted">{c.blurb}</p>
                <p className="tiny muted">
                  About {c.minutes} minutes · {done ? `${done} of ${c.tries.length} tries done` : `${c.tries.length} things to try`}
                  {c.kit && <> · starter kit {c.kit}</>}
                </p>
              </div>
            </li>
          );
        })}
      </ol>
      <p className="small muted">
        Want to write code, or see what AI still can&apos;t do? <Link href="/explore">Go deeper</Link>.
      </p>
    </div>
  );
}
