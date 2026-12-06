"use client";

import Link from "next/link";
import { useApi } from "@/lib/api";
import { ErrorNote, Loading } from "@/components/ui";

export type Kit = {
  id: string; number: number; title: string; summary: string; level: string; minutes: number; needs: string;
  chapter: string | null; problems: string[]; run: string; files: string[];
};
type Planned = { number: number; title: string; summary: string; level: string };

export function KitsView() {
  const { data, error, loading, reload } = useApi<{ kits: Kit[]; planned: Planned[] }>("/kit-files/index.json");
  return (
    <div className="stack loose narrow">
      <header className="pagehead">
        <h1>Starter kits</h1>
        <p className="lede">
          Real code you download and run on your own computer, from a network written from scratch up to language models. Each kit has
          one setup command, works on an ordinary laptop, shows the output you should expect, and lists experiments to try next.
        </p>
      </header>
      {loading && !data && <Loading label="Loading starter kits" />}
      {error && !data && <ErrorNote error={error} retry={reload} />}
      {data && (
        <ol className="chapters reveal">
          {data.kits.map((k) => (
            <li key={k.id} className="card hover row top" style={{ flexWrap: "nowrap", gap: 16 }}>
              <span className="num-dot" aria-hidden="true">{k.number}</span>
              <div className="stack tight grow">
                <p className="label">{k.level}</p>
                <h2 style={{ fontSize: 18 }}><Link href={`/kits/${k.id}`}>{k.title}</Link></h2>
                <p className="small muted">{k.summary}</p>
                <p className="tiny muted">About {k.minutes} minutes · {k.needs}</p>
              </div>
            </li>
          ))}
          {data.planned.map((k) => (
            <li key={k.number} className="card later row top" style={{ flexWrap: "nowrap", gap: 16 }}>
              <span className="num-dot" aria-hidden="true">{k.number}</span>
              <div className="stack tight grow">
                <p className="label">{k.level}</p>
                <h2 style={{ fontSize: 18 }}>{k.title}</h2>
                <p className="small muted">{k.summary}</p>
                <p className="tiny muted">Being written</p>
              </div>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
