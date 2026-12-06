"use client";

import Link from "next/link";
import { useState } from "react";
import { useCommon } from "@/components/Chapter";
import { Guesser } from "@/components/Guesser";
import { CHAPTERS, chapter, ROUTES, route as getRoute, routeMinutes } from "@/lib/course";
import { useCourseText } from "@/lib/course-text";
import { Rich, useHref, useLocale, useMessages } from "@/lib/i18n";
import { fill } from "@/lib/locales";
import { chooseRoute, useStore } from "@/lib/learner";
import en from "@/messages/en/home.json";
import hi from "@/messages/hi/home.json";
import kn from "@/messages/kn/home.json";

/** How many words a visitor picks before the page says what they just did. */
const ENOUGH = 4;
const LINKEDIN = "https://www.linkedin.com/in/subramanya-navada-b27018194";

/**
 * The front door, for anyone. One thing to play with, one next step, and a door to the rest.
 * It makes no server calls, so it loads at once however busy the site is.
 */
export function HomeView() {
  const { store, ready } = useStore();
  const m = useMessages({ en, hi, kn });
  const course = useCourseText();
  const href = useHref();
  const locale = useLocale();
  const common = useCommon();
  const [picked, setPicked] = useState(0);

  // Someone who has already begun the course continues from their first unfinished chapter.
  const begun = ready && Object.values(store.course ?? {}).some((done) => done.length > 0);
  const unfinished = (id: string) => (store.course?.[id]?.length ?? 0) < chapter(id).tries.length;
  const mine = ready ? getRoute(store.route) : null;
  const order = mine ? mine.chapters.map(chapter) : CHAPTERS;
  const next = order.find((c) => unfinished(c.id)) ?? CHAPTERS.find((c) => unfinished(c.id)) ?? CHAPTERS[0];
  const nextTitle = course.chapter(next.id).title;
  const deeper = ready && (store.progress.profile.placed || store.progress.evidence.length > 0 || Object.keys(store.projects).length > 0);

  return (
    <div className="stack loose narrow home">
      <header className="hero">
        <h1>{m.title}</h1>
        <p className="lede">{m.lede}</p>
      </header>

      <Guesser onLength={setPicked} />

      <section className="stack" aria-live="polite">
        {picked >= ENOUGH ? (
          <div className="note ok payoff">
            <p><Rich text={m.payoffLead} /></p>
            <p>{m.payoffBody}</p>
          </div>
        ) : (
          <p className="small muted">{picked === 0 ? fill(m.pick, { n: ENOUGH }) : fill(m.more, { n: ENOUGH - picked })}</p>
        )}
        <div className="row">
          <Link className="btn" href={href(`/course/${next.id}`)}>
            {begun ? fill(m.continue, { n: next.number, title: nextTitle }) : mine ? fill(m.startRoute, { title: nextTitle }) : m.find}
          </Link>
          <span className="small muted">{begun || mine ? fill(m.aboutMinutes, { m: next.minutes }) : m.free}</span>
        </div>
      </section>

      <section id="routes" className="stack" aria-labelledby="routes-h" style={{ scrollMarginTop: 80 }}>
        <h2 id="routes-h">{m.routesTitle}</h2>
        {/* Who each route is for says enough; what it covers is the route's own text, shown as a tooltip and on the course page. */}
        <ul className="routes">
          {ROUTES.map((r) => {
            const first = r.chapters.find(unfinished) ?? r.chapters[0];
            const mins = routeMinutes(r);
            const time = mins >= 90 ? fill(m.hours, { h: Math.round(mins / 30) / 2 }) : fill(m.minutes, { m: mins });
            return (
              <li key={r.id}>
                <Link className={`card hover tile${mine?.id === r.id ? " mine" : ""}`} href={href(`/course/${first}`)} onClick={() => chooseRoute(r.id)} title={course.route(r.id).text}>
                  <b>{course.route(r.id).title}</b>
                  <span className="small muted num">{time}</span>
                  {mine?.id === r.id && <span className="badge ok">{m.yourRoute}</span>}
                </Link>
              </li>
            );
          })}
        </ul>
        <p className="small"><Link href={href("/course")}>{m.seeAll}</Link></p>
      </section>

      <section className="door stack" aria-labelledby="door-h">
        <h2 id="door-h">{m.doorTitle}</h2>
        <p>{m.doorText}</p>
        <div className="row"><Link className="btn" href="/explore">{deeper ? m.doorBack : m.doorBtn}</Link>{locale !== "en" && <span className="small muted">({common.notes.english})</span>}</div>
      </section>

      <section className="dev compact" aria-label={m.about}>
        <span className="avatar" aria-hidden="true">SN</span>
        <p className="small">
          <Rich text={m.builtBy} />{" "}
          <a href={LINKEDIN} target="_blank" rel="noreferrer">{m.linkedin}</a> · <Link href="/about">{m.about}</Link>
        </p>
      </section>
    </div>
  );
}
