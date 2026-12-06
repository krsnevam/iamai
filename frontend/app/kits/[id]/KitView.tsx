"use client";

import Link from "next/link";
import { useState } from "react";
import { useApi } from "@/lib/api";
import { ErrorNote, Loading, Md } from "@/components/ui";
import type { Kit } from "../KitsView";

type FullKit = Kit & { zip: string; readme: string; sources: { name: string; text: string }[] };

export function KitView({ kitId }: { kitId: string }) {
  const { data: kit, error, loading, reload } = useApi<FullKit>(`/kit-files/${encodeURIComponent(kitId)}.json`);
  const [file, setFile] = useState(0);

  if (loading && !kit) return <Loading label="Loading the starter kit" />;
  if (error && !kit) return <ErrorNote error={error} retry={reload} />;
  if (!kit) return null;
  // The README's own title repeats the page heading.
  const readme = kit.readme.replace(/^# .*\n+/, "");
  const code = kit.sources.filter((s) => !s.name.endsWith(".md"));
  const shown = code[Math.min(file, code.length - 1)];

  return (
    <div className="stack loose">
      <header className="pagehead">
        <p className="crumb"><Link href="/kits">Starter kits</Link> / Kit {kit.number}</p>
        <h1>{kit.title}</h1>
        <p className="lede">{kit.summary}</p>
        <div className="row">
          <a className="btn" href={kit.zip} download>Download the kit (.zip)</a>
          {kit.files.includes("network.ipynb") && (
            <a className="btn secondary" href={`/kit-files/${kit.id}/network.ipynb`} download>Notebook for Colab (.ipynb)</a>
          )}
          {kit.chapter && <Link className="btn quiet" href={`/course/${kit.chapter}`}>Back to the chapter</Link>}
        </div>
        <p className="small muted">About {kit.minutes} minutes · {kit.needs} · Nothing is sent anywhere: it all runs on your computer.</p>
      </header>

      <div className="split">
        <div className="stack">
          <Md>{readme}</Md>
        </div>
      </div>

      {shown && (
        <section className="section" aria-labelledby="code">
          <h2 id="code">The code</h2>
          <div className="tabs" role="tablist" aria-label="Files in this kit">
            {code.map((s, i) => (
              <button key={s.name} role="tab" aria-selected={s === shown} onClick={() => setFile(i)} className="mono">{s.name}</button>
            ))}
          </div>
          <pre className="codefile tabpanel" role="tabpanel" aria-label={shown.name} tabIndex={0}><code>{shown.text}</code></pre>
        </section>
      )}
    </div>
  );
}
