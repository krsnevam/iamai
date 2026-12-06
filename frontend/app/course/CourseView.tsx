"use client";

import Link from "next/link";
import { CHAPTERS, chapter, route as getRoute, routeMinutes } from "@/lib/course";
import { useStore } from "@/lib/learner";
import { useCourseText } from "@/lib/course-text";
import { Rich, useHref } from "@/lib/i18n";
import { fill } from "@/lib/locales";

export function CourseView() {
  const { store, ready } = useStore();
  const using = chapter("using-ai-well");
  const course = useCourseText();
  const ix = course.index;
  const href = useHref();
  const mine = ready ? getRoute(store.route) : null;
  return (
    <div className="stack loose narrow">
      <header className="hero">
        <h1>{ix.title}</h1>
        <p className="lede">{ix.lede}</p>
      </header>

      {mine ? (
        <div className="card featured stack tight">
          <p className="label">{fill(ix.yourRoute, { n: mine.chapters.length, m: routeMinutes(mine) })}</p>
          <p><strong>{course.route(mine.id).title}.</strong> {course.route(mine.id).text}</p>
          <ol className="small route-steps">
            {mine.chapters.map((id) => {
              const c = chapter(id);
              const finished = (store.course?.[id] ?? []).length >= c.tries.length;
              return <li key={id}><Link href={href(`/course/${id}`)}>{course.chapter(id).title}</Link> <span className="muted">· {finished ? ix.done : fill(ix.minutes, { m: c.minutes })}</span></li>;
            })}
          </ol>
          <p className="small"><Link href={href("/#routes")}>{ix.change}</Link></p>
        </div>
      ) : (
        <div className="card featured stack tight">
          <p className="label">{ix.justUse}</p>
          <p>{ix.justUseText}</p>
          <div className="row">
            <Link className="btn" href={href(`/course/${using.id}`)}>{course.chapter(using.id).title}</Link>
            <Link className="btn secondary" href={href("/course/everyday-ai")}>{course.chapter("everyday-ai").title}</Link>
          </div>
        </div>
      )}

      {mine && <h2>{ix.all}</h2>}
      <ol className="chapters reveal">
        {CHAPTERS.map((c) => {
          const done = ready ? (store.course?.[c.id] ?? []).length : 0;
          return (
            <li key={c.id} className="card row top hover" style={{ flexWrap: "nowrap", gap: 16 }}>
              <span className="num-dot" aria-hidden="true">{done === c.tries.length ? "✓" : c.number}</span>
              <div className="stack tight grow">
                <h2 style={{ fontSize: 18 }}>
                  <Link href={href(`/course/${c.id}`)}>{course.chapter(c.id).title}</Link>
                  <span className="sr-only">{fill(ix.chapterN, { n: c.number })}</span>
                </h2>
                <p className="small muted">{course.chapter(c.id).blurb}</p>
                <p className="tiny muted">
                  {fill(ix.about, { m: c.minutes })} · {done ? fill(ix.triesDone, { n: done, total: c.tries.length }) : fill(ix.triesTodo, { n: c.tries.length })}
                  {c.kit && <> · {fill(ix.kit, { n: c.kit })}</>}
                </p>
              </div>
            </li>
          );
        })}
      </ol>
      <p className="small muted">
        <Rich text={ix.deeper} />
      </p>
    </div>
  );
}
