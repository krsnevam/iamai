"use client";

import Link from "next/link";
import { useState } from "react";
import { Guesser } from "@/components/Guesser";
import { CHAPTERS, chapter, ROUTES, route as getRoute, routeMinutes } from "@/lib/course";
import { chooseRoute, useStore } from "@/lib/learner";
import { DeveloperCard } from "@/components/DeveloperCard";

/** How many words a visitor picks before the page says what they just did. */
const ENOUGH = 4;

/**
 * The front door, for anyone. One thing to play with, one next step, and a door to the rest.
 * It makes no server calls, so it loads at once however busy the site is.
 */
export function HomeView() {
  const { store, ready } = useStore();
  const [picked, setPicked] = useState(0);

  // Someone who has already begun the course continues from their first unfinished chapter.
  const begun = ready && Object.values(store.course ?? {}).some((done) => done.length > 0);
  const unfinished = (id: string) => (store.course?.[id]?.length ?? 0) < chapter(id).tries.length;
  const mine = ready ? getRoute(store.route) : null;
  const order = mine ? mine.chapters.map(chapter) : CHAPTERS;
  const next = order.find((c) => unfinished(c.id)) ?? CHAPTERS.find((c) => unfinished(c.id)) ?? CHAPTERS[0];
  const deeper = ready && (store.progress.profile.placed || store.progress.evidence.length > 0 || Object.keys(store.projects).length > 0);

  return (
    <div className="stack loose narrow home">
      <header className="hero">
        <h1>An AI assistant writes by guessing the next word.</h1>
        <p className="lede">
          ChatGPT, Claude and Gemini all work this way. Here is a tiny one that has read only 13 nursery rhymes.
          Pick a word, then another, and watch its guesses change.
        </p>
      </header>

      <Guesser onLength={setPicked} />

      <section className="stack" aria-live="polite">
        {picked >= ENOUGH ? (
          <div className="note ok payoff">
            <p><strong>That is the whole trick.</strong> You just wrote the way an AI assistant does: one guess at a time.</p>
            <p>
              This one has read 13 nursery rhymes. The big ones have read a large part of the internet, and have a much better way of guessing.
              So how does guessing turn into answers that sound clever, and why does it sometimes make things up?
            </p>
          </div>
        ) : (
          <p className="small muted">{picked === 0 ? `Pick ${ENOUGH} words to see what this has to do with ChatGPT.` : `${ENOUGH - picked} more to go.`}</p>
        )}
        <div className="row">
          <Link className="btn" href={`/course/${next.id}`}>
            {begun ? `Continue: chapter ${next.number}, ${next.title}` : mine ? `Start your route: ${next.title}` : "Find out how it works"}
          </Link>
          <span className="small muted">{begun || mine ? `About ${next.minutes} minutes.` : "9 short chapters you play with. Free, nothing to install, no account."}</span>
        </div>
      </section>

      <section id="routes" className="stack" aria-labelledby="routes-h" style={{ scrollMarginTop: 80 }}>
        <h2 id="routes-h">Or pick the route that fits you</h2>
        <ul className="list card routes">
          {ROUTES.map((r) => {
            const first = r.chapters.find(unfinished) ?? r.chapters[0];
            return (
              <li key={r.id}>
                <Link href={`/course/${first}`} onClick={() => chooseRoute(r.id)}><strong>{r.title}</strong></Link>
                {mine?.id === r.id && <span className="badge ok">Your route</span>}
                <p className="small muted">{r.text}</p>
                <p className="tiny muted">{r.chapters.length} chapters · about {routeMinutes(r) >= 90 ? `${Math.round(routeMinutes(r) / 30) / 2} hours` : `${routeMinutes(r)} minutes`}, in sittings as short as you like</p>
              </li>
            );
          })}
        </ul>
        <p className="small"><Link href="/course">See all 9 chapters</Link></p>
      </section>

      <section className="door stack" aria-labelledby="door-h">
        <h2 id="door-h">Want to go further than understanding it?</h2>
        <p>
          Behind this door is the other half of the site: real code to run on your own computer, a practice AI to catch out,
          and a live map of what AI still can’t do, with small projects you could take on yourself.
        </p>
        <div><Link className="btn" href="/explore">{deeper ? "Back to where you left off" : "Go deeper"}</Link></div>
      </section>

      <DeveloperCard compact />
    </div>
  );
}
