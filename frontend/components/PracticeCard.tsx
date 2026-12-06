"use client";

import Link from "next/link";
import { useApi } from "@/lib/api";
import { chapter, LESSON_PRACTICE } from "@/lib/course";

type Index = { kits: { id: string; number: number; title: string }[]; planned: { number: number; title: string }[] };

/** Where to get hands-on with a lesson: a course chapter in the browser, and a starter kit to run on your own computer. */
export function PracticeCard({ moduleId }: { moduleId: string }) {
  const practice = LESSON_PRACTICE[moduleId];
  const kits = useApi<Index>(practice?.kit ? "/kit-files/index.json" : null);
  if (!practice) return null;
  const ch = chapter(practice.chapter);
  const kit = kits.data?.kits.find((k) => k.number === practice.kit);
  const planned = kits.data?.planned.find((k) => k.number === practice.kit);
  return (
    <section className="card stack tight" aria-labelledby="practice-h">
      <h3 id="practice-h">Try it hands-on</h3>
      <p className="small">{practice.doThis}</p>
      <ul className="small stack tight" style={{ paddingLeft: 18, listStyle: "disc" }}>
        <li>In your browser: <Link href={`/course/${ch.id}`}>Chapter {ch.number}, {ch.title}</Link> ({ch.minutes} minutes, no setup).</li>
        {kit && <li>On your computer: <Link href={`/kits/${kit.id}`}>Starter kit {kit.number}, {kit.title}</Link>. Real code you download and run.</li>}
        {!kit && planned && <li>On your computer: <Link href="/kits">Starter kit {planned.number}, {planned.title}</Link> (coming soon).</li>}
      </ul>
    </section>
  );
}
