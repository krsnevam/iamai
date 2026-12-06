"use client";

import Link from "next/link";
import { Children, isValidElement, useCallback, useEffect, useRef, useState, type ReactElement, type ReactNode } from "react";
import { useApi } from "@/lib/api";
import { chapter as getChapter, nextChapter, nextOnRoute, route as getRoute } from "@/lib/course";
import { markTry, update, useStore } from "@/lib/learner";
import { Listen } from "./Listen";
import { EpistemicBadge, Loading } from "@/components/ui";
import { PaperLink } from "./PaperLink";

/** Which of a chapter's tries are done, and a stable function to mark one. */
export function useTries(chapterId: string) {
  const { store, ready } = useStore();
  const done = ready ? store.course?.[chapterId] ?? [] : [];
  const mark = useCallback((id: string) => markTry(chapterId, id), [chapterId]);
  return { done, mark };
}

export function ChapterHeader({ id, lede }: { id: string; lede: ReactNode }) {
  const c = getChapter(id);
  const { done } = useTries(id);
  const n = c.tries.filter((t) => done.includes(t.id)).length;
  return (
    <header className="pagehead">
      <p className="crumb"><Link href="/course">How AI works</Link> / Chapter {c.number}</p>
      <h1>{c.title}</h1>
      <p className="lede">{lede}</p>
      <section className="card minute stack tight" aria-labelledby="minute-h">
        <p className="label" id="minute-h">The one-minute version</p>
        <ul>{c.points.map((pt) => <li key={pt}>{pt}</li>)}</ul>
        <p className="tiny muted">About {c.minutes} minutes for the whole chapter. Stop whenever you like; your place is kept.</p>
      </section>
      <details className="card stack tight">
        <summary className="row" style={{ cursor: "pointer" }}>
          <b>Things to try in this chapter</b>
          <span className="progress-dots" aria-hidden="true">{c.tries.map((t) => <i key={t.id} className={done.includes(t.id) ? "on" : ""} />)}</span>
          <span className="small muted num">{n} of {c.tries.length} done</span>
        </summary>
        <ul className="tries" style={{ marginTop: 12 }}>
          {c.tries.map((t) => (
            <li key={t.id} className={done.includes(t.id) ? "done" : ""}>
              <span className="tick" aria-hidden="true">✓</span>
              <span>{t.text}{done.includes(t.id) && <span className="sr-only"> (done)</span>}</span>
            </li>
          ))}
        </ul>
        <p className="tiny muted">Saved in this browser only.</p>
      </details>
    </header>
  );
}

export function Section({ id, kicker, title, children }: { id: string; kicker?: string; title: string; children: ReactNode }) {
  return (
    <section className="chapter-section" id={id} aria-labelledby={`h-${id}`}>
      {kicker && <p className="kicker">{kicker}</p>}
      <h2 id={`h-${id}`}>{title}</h2>
      {children}
    </section>
  );
}

export function Prose({ children }: { children: ReactNode }) {
  return <div className="prose">{children}</div>;
}

export function Glossary({ words }: { words: [string, string][] }) {
  return (
    <Section id="words" title="Words you now know">
      <dl className="glossary card">
        {words.map(([w, d]) => <div key={w} style={{ display: "contents" }}><dt>{w}</dt><dd>{d}</dd></div>)}
      </dl>
    </Section>
  );
}

type Evidence = { type: string; text: string; source: { title: string; url: string | null; date?: string | null } };
type Problem = { id: string; name: string; definition: string; label: string; sources: number; evidence: Evidence[] };

/** The chapter's ending: open problems from the live map, each tied to what the reader just saw. */
export function Frontier({ items, intro }: { items: { id: string; saw: string }[]; intro?: string }) {
  return (
    <Section id="frontier" kicker="Today’s frontier" title="Where this still breaks today">
      <p className="lede">
        {intro ?? "What you just saw is still unsolved in the largest AI systems."} These come from our live map of open problems, which
        updates as new research papers come out.
      </p>
      <div className="stack">{items.map((f) => <FrontierCard key={f.id} id={f.id} saw={f.saw} />)}</div>
    </Section>
  );
}

function FrontierCard({ id, saw }: { id: string; saw: string }) {
  const { data, error, loading } = useApi<Problem>(`/frontier/problems/${id}`);
  if (loading && !data) return <div className="card"><Loading label="Loading an open problem" /></div>;
  if (error || !data) return null; // the chapter stands on its own if the map is unavailable
  const quote = [...data.evidence].sort((a, b) => Number(a.type === "result") - Number(b.type === "result"))[0];
  return (
    <div className="card stack tight">
      <div className="row between top">
        <h3><Link href={`/frontier/${data.id}`}>{data.name}</Link></h3>
        <EpistemicBadge label={data.label} />
      </div>
      <p className="saw small">{saw}</p>
      {quote ? (
        <blockquote className="quote">
          &ldquo;{quote.text}&rdquo;
          <br />
          <span className="tiny">
            <PaperLink url={quote.source.url}>{quote.source.title}</PaperLink>
            {quote.source.date && <> · {quote.source.date.slice(0, 4)}</>}
          </span>
        </blockquote>
      ) : (
        <p className="tiny muted">No research papers on this are on the map yet, so here is only the definition: {data.definition}</p>
      )}
      <p className="tiny muted">
        {data.sources ? <>{data.sources} paper{data.sources === 1 ? "" : "s"} so far · </> : null}
        <Link href={`/frontier/${data.id}`}>See the problem and small projects to start with</Link>
      </p>
    </div>
  );
}

/** Starter kit (when there is one) and the way on to the next chapter. */
export function ChapterEnd({ id, kitText }: { id: string; kitText?: ReactNode }) {
  const { store } = useStore();
  const c = getChapter(id);
  // A reader who picked a route on the home page follows it; everyone else goes through the chapters in order.
  const r = getRoute(store.route);
  const onRoute = nextOnRoute(r, id);
  const next = onRoute === undefined ? nextChapter(id) : onRoute;
  const routeDone = r !== null && onRoute === null;
  return (
    <Section id="next" kicker={c.kit ? "Run it yourself" : "What next"} title={c.kit ? `Starter kit ${c.kit}: this, on your computer` : routeDone ? "You’ve finished your route" : "Keep going"}>
      <div className="card accent stack tight">
        {c.kit && kitText && <p>{kitText}</p>}
        {next && <p>Next: <b>Chapter {next.number}, {next.title}.</b> {next.blurb}</p>}
        {routeDone && <p>That was the last chapter on “{r.title}”. There is more whenever you want it.</p>}
        {!next && !routeDone && <p>That’s the whole course so far. See what you can work on, or try breaking the practice AI.</p>}
        <div className="row">
          {c.kit && <Link className="btn" href="/kits/network-from-scratch">Get starter kit {c.kit}</Link>}
          {next ? (
            <Link className={`btn ${c.kit ? "secondary" : ""}`} href={`/course/${next.id}`}>Chapter {next.number}: {next.title}</Link>
          ) : routeDone ? (
            <Link className={`btn ${c.kit ? "secondary" : ""}`} href={r.then.href}>{r.then.label}</Link>
          ) : (
            <Link className="btn" href="/explore">Go deeper</Link>
          )}
          <Link className="btn quiet" href="/course">All chapters</Link>
        </div>
        <p className="small row" style={{ gap: 8 }}>
          <span className="muted">Know someone who should read this?</span>
          <ShareButton title={`${c.title} · Frontier Path`} text={c.blurb} path={`/course/${c.id}`} />
        </p>
      </div>
    </Section>
  );
}

/** Share a page through the phone's own share sheet, or copy the link where there isn't one. */
export function ShareButton({ title, text, path }: { title: string; text: string; path: string }) {
  const [copied, setCopied] = useState(false);
  async function share() {
    const url = new URL(path, window.location.origin).toString();
    try {
      if (navigator.share) return await navigator.share({ title, text, url });
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      /* the visitor closed the share sheet */
    }
  }
  return <button className="btn secondary sm" onClick={share}>{copied ? "Link copied" : "Share this chapter"}</button>;
}

/** The id and title a step is known by, so links like #next open the right step and "Next" can say where it leads. */
function stepInfo(el: ReactNode): { id: string | null; title: string } {
  if (!isValidElement(el)) return { id: null, title: "" };
  if (el.type === Glossary) return { id: "words", title: "Words you now know" };
  if (el.type === Frontier) return { id: "frontier", title: "Where this still breaks today" };
  if (el.type === ChapterEnd) return { id: "next", title: "What next" };
  const p = (el as ReactElement<{ id?: string; title?: string }>).props;
  return { id: typeof p.id === "string" ? p.id : null, title: typeof p.title === "string" ? p.title : "" };
}

/**
 * A chapter, shown one step at a time so nobody faces a long page. The first child is the chapter header; every
 * other child is a step. Readers who prefer the whole chapter on one page can switch, and the choice is remembered.
 */
export function ChapterSteps({ children }: { children: ReactNode }) {
  const [head, ...steps] = Children.toArray(children);
  const info = steps.map(stepInfo);
  const { store, ready } = useStore();
  const all = ready && store.reading === "all";
  const [at, setAt] = useState(0);
  const i = Math.min(at, steps.length - 1);
  const bar = useRef<HTMLDivElement>(null);
  const body = useRef<HTMLDivElement>(null);
  const ids = info.map((x) => x.id).join(",");

  // A link to a section (such as #next) opens the step that holds it.
  useEffect(() => {
    const open = () => {
      const k = ids.split(",").indexOf(window.location.hash.slice(1));
      if (k >= 0) setAt(k);
    };
    open();
    window.addEventListener("hashchange", open);
    return () => window.removeEventListener("hashchange", open);
  }, [ids]);

  function go(k: number) {
    setAt(k);
    requestAnimationFrame(() => bar.current?.scrollIntoView({ block: "start" }));
  }
  const setReading = (reading: "steps" | "all") => update((s) => ({ ...s, reading }));

  return (
    <article className="chapter stack loose">
      {head}
      <div className="stepbar" ref={bar}>
        {all ? (
          <span className="small muted">The whole chapter, on one page</span>
        ) : (
          <span className="small" aria-live="polite"><b>Step {i + 1} of {steps.length}</b>{info[i].title ? <span className="muted"> · {info[i].title}</span> : null}</span>
        )}
        <span className="row" style={{ gap: 8 }}>
          <Listen key={all ? "all" : i} target={body} label={all ? "Listen to the chapter" : "Listen to this step"} />
          <button className="btn quiet sm" onClick={() => setReading(all ? "steps" : "all")}>{all ? "Show one step at a time" : "Show it all on one page"}</button>
        </span>
        {!all && <div className="bar" role="img" aria-label={`Step ${i + 1} of ${steps.length}`}><i style={{ width: `${((i + 1) / steps.length) * 100}%` }} /></div>}
      </div>
      <div ref={body} className="stack loose">
        {all ? steps : <div key={i} className="step">{steps[i]}</div>}
      </div>
      {!all && (
        <nav className="row between stepnav" aria-label="Steps in this chapter">
          {i > 0 ? <button className="btn secondary" onClick={() => go(i - 1)}>Back</button> : <span />}
          {i < steps.length - 1 && <button className="btn" onClick={() => go(i + 1)}>Next{info[i + 1].title ? `: ${info[i + 1].title}` : ""}</button>}
        </nav>
      )}
    </article>
  );
}

/** A copy button that says when it worked. */
export function CopyButton({ text, label = "Copy", onCopied }: { text: string; label?: string; onCopied?: () => void }) {
  return (
    <button className="btn secondary sm" onClick={async (e) => {
      const b = e.currentTarget;
      try { await navigator.clipboard.writeText(text); b.textContent = "Copied"; } catch { b.textContent = "Select and copy the text"; }
      onCopied?.();
      setTimeout(() => { b.textContent = label; }, 1800);
    }}>{label}</button>
  );
}
