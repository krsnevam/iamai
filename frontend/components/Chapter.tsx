"use client";

import Link from "next/link";
import { Children, cloneElement, isValidElement, useCallback, useEffect, useRef, useState, type ReactElement, type ReactNode } from "react";
import { useApi } from "@/lib/api";
import { chapter as getChapter, nextChapter, nextOnRoute, route as getRoute } from "@/lib/course";
import { markTry, update, useStore } from "@/lib/learner";
import { Rich, useHref, useLocale, useMessages } from "@/lib/i18n";
import { fill } from "@/lib/locales";
import { useCourseText } from "@/lib/course-text";
import en from "@/messages/en/common.json";
import hi from "@/messages/hi/common.json";
import kn from "@/messages/kn/common.json";
import { Listen } from "./Listen";
import { EpistemicBadge, Loading } from "@/components/ui";
import { PaperLink } from "./PaperLink";

const COMMON = { en, hi, kn };
/** The shared words of the course (step bar, chapter header and ending) in the reader's language. */
export const useCommon = () => useMessages(COMMON);

/** Which of a chapter's tries are done, and a stable function to mark one. */
export function useTries(chapterId: string) {
  const { store, ready } = useStore();
  const done = ready ? store.course?.[chapterId] ?? [] : [];
  const mark = useCallback((id: string) => markTry(chapterId, id), [chapterId]);
  return { done, mark };
}

export function ChapterHeader({ id, lede }: { id: string; lede: ReactNode }) {
  const c = getChapter(id);
  const m = useCommon();
  const course = useCourseText();
  const text = course.chapter(id);
  const minutes = course.index.minutes;
  const href = useHref();
  const locale = useLocale();
  const { done } = useTries(id);
  const n = c.tries.filter((t) => done.includes(t.id)).length;
  // The summary and the list of tries stay one tap away, so the chapter itself starts near the top of a phone screen.
  return (
    <header className="pagehead">
      <p className="crumb"><Link href={href("/course")}>{m.header.course}</Link> / {fill(m.header.chapter, { n: c.number })} · {fill(minutes, { m: c.minutes })}</p>
      <h1>{text.title}</h1>
      <p className="lede">{lede}</p>
      {locale !== "en" && <p className="small muted draft-note"><Rich text={m.notes.draft} /></p>}
      <div className="peek">
      <details className="card minute stack tight">
        <summary className="row"><b>{m.header.minute}</b></summary>
        <ul>{text.points.map((pt) => <li key={pt}>{pt}</li>)}</ul>
        <p className="tiny muted">{fill(m.header.time, { m: c.minutes })}</p>
      </details>
      <details className="card stack tight">
        <summary className="row">
          <b>{m.header.tries}</b>
          <span className="progress-dots" aria-hidden="true">{c.tries.map((t) => <i key={t.id} className={done.includes(t.id) ? "on" : ""} />)}</span>
          <span className="small muted num">{fill(m.header.done, { n, total: c.tries.length })}</span>
        </summary>
        <ul className="tries" style={{ marginTop: 12 }}>
          {c.tries.map((t) => (
            <li key={t.id} className={done.includes(t.id) ? "done" : ""}>
              <span className="tick" aria-hidden="true">✓</span>
              <span>{text.tries[t.id] ?? t.text}{done.includes(t.id) && <span className="sr-only"> {m.header.doneMark}</span>}</span>
            </li>
          ))}
        </ul>
        <p className="tiny muted">{m.header.saved}</p>
      </details>
      </div>
    </header>
  );
}

/** How text folds; "open" keeps it all in view (for text that says what to press). */
type Fold = "keepLast" | "keepFirst" | "all" | "open";

/**
 * A step of a chapter. The simulation leads; explanation sits one tap away:
 * before a simulation only the last paragraph (the "try it" line) shows, after it the text folds away,
 * and a step with no simulation shows its first paragraph.
 */
export function Section({ id, kicker, title, children }: { id: string; kicker?: string; title: string; children: ReactNode }) {
  const items = Children.toArray(children);
  const isWidget = (el: ReactNode) => isValidElement(el) && typeof el.type !== "string" && el.type !== Prose;
  const first = items.findIndex(isWidget);
  const shown = items.map((el, k) =>
    isValidElement(el) && el.type === Prose && !(el.props as { fold?: Fold }).fold
      ? cloneElement(el as ReactElement<{ fold?: Fold }>, { fold: first < 0 ? "keepFirst" : k < first ? "keepLast" : "all" })
      : el,
  );
  return (
    <section className="chapter-section" id={id} aria-labelledby={`h-${id}`}>
      {kicker && <p className="kicker">{kicker}</p>}
      <h2 id={`h-${id}`}>{title}</h2>
      {shown}
    </section>
  );
}

/** Text in a step. With `fold`, part of it moves into a dropdown so the simulation stays in view. */
export function Prose({ children, fold }: { children: ReactNode; fold?: Fold }) {
  const m = useCommon();
  const parts = Children.toArray(children);
  if (!fold || fold === "open" || (fold !== "all" && parts.length < 2)) return <div className="prose">{children}</div>;
  const more = (inside: ReactNode[], label: string) => (
    <details className="more">
      <summary>{label}</summary>
      <div className="prose">{inside}</div>
    </details>
  );
  if (fold === "all") return more(parts, m.fold.shows);
  if (fold === "keepFirst") return <div className="prose">{parts[0]}{more(parts.slice(1), m.fold.more)}</div>;
  return <div className="prose">{more(parts.slice(0, -1), m.fold.why)}{parts.at(-1)}</div>;
}

export function Glossary({ words }: { words: [string, string][] }) {
  const m = useCommon();
  return (
    <Section id="words" title={m.glossary.title}>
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
  const m = useCommon();
  const locale = useLocale();
  return (
    <Section id="frontier" kicker={m.frontier.kicker} title={m.frontier.title}>
      <p className="lede">{intro ?? m.frontier.intro} {m.frontier.source}</p>
      {locale !== "en" && <p className="small muted">{m.frontier.english}</p>}
      <div className="stack">{items.map((f) => <FrontierCard key={f.id} id={f.id} saw={f.saw} />)}</div>
    </Section>
  );
}

function FrontierCard({ id, saw }: { id: string; saw: string }) {
  const m = useCommon();
  const { data, error, loading } = useApi<Problem>(`/frontier/problems/${id}`);
  if (loading && !data) return <div className="card"><Loading label={m.frontier.loading} /></div>;
  if (error || !data) return null; // the chapter stands on its own if the map is unavailable
  const quote = [...data.evidence].sort((a, b) => Number(a.type === "result") - Number(b.type === "result"))[0];
  return (
    <div className="card stack tight">
      <div className="row between top">
        <h3 lang="en"><Link href={`/frontier/${data.id}`}>{data.name}</Link></h3>
        <span lang="en"><EpistemicBadge label={data.label} /></span>
      </div>
      <p className="saw small">{saw}</p>
      {quote ? (
        <blockquote className="quote" lang="en">
          &ldquo;{quote.text}&rdquo;
          <br />
          <span className="tiny">
            <PaperLink url={quote.source.url}>{quote.source.title}</PaperLink>
            {quote.source.date && <> · {quote.source.date.slice(0, 4)}</>}
          </span>
        </blockquote>
      ) : (
        <p className="tiny muted">{fill(m.frontier.noPapers, { definition: data.definition })}</p>
      )}
      <p className="tiny muted">
        {data.sources ? <>{data.sources === 1 ? m.frontier.paper : fill(m.frontier.papers, { n: data.sources })} · </> : null}
        <Link href={`/frontier/${data.id}`}>{m.frontier.see}</Link>
      </p>
    </div>
  );
}

/** Starter kit (when there is one) and the way on to the next chapter. */
export function ChapterEnd({ id, kitText }: { id: string; kitText?: ReactNode }) {
  const { store } = useStore();
  const m = useCommon();
  const course = useCourseText();
  const href = useHref();
  const c = getChapter(id);
  // A reader who picked a route on the home page follows it; everyone else goes through the chapters in order.
  const r = getRoute(store.route);
  const onRoute = nextOnRoute(r, id);
  const next = onRoute === undefined ? nextChapter(id) : onRoute;
  const routeDone = r !== null && onRoute === null;
  const nextText = next ? course.chapter(next.id) : null;
  const title = c.kit ? fill(m.end.titleKit, { n: c.kit }) : routeDone ? m.end.titleRouteDone : m.end.titleNext;
  return (
    <Section id="next" kicker={c.kit ? m.end.kickerKit : m.end.kickerNext} title={title}>
      <div className="card accent stack tight">
        {c.kit && kitText && <p>{kitText}</p>}
        {next && nextText && <p><Rich text={m.end.next} vars={{ n: next.number, title: nextText.title, blurb: nextText.blurb }} /></p>}
        {routeDone && <p>{fill(m.end.routeDone, { route: course.route(r.id).title })}</p>}
        {!next && !routeDone && <p>{m.end.courseDone}</p>}
        <div className="row">
          {c.kit && <Link className="btn" href="/kits/network-from-scratch">{fill(m.end.getKit, { n: c.kit })}</Link>}
          {next && nextText ? (
            <Link className={`btn ${c.kit ? "secondary" : ""}`} href={href(`/course/${next.id}`)}>{fill(m.end.chapterBtn, { n: next.number, title: nextText.title })}</Link>
          ) : routeDone ? (
            <Link className={`btn ${c.kit ? "secondary" : ""}`} href={href(r.then.href)}>{course.route(r.id).then}</Link>
          ) : (
            <Link className="btn" href="/explore">{m.end.deeper}</Link>
          )}
          <Link className="btn quiet" href={href("/course")}>{m.end.all}</Link>
        </div>
        <ShareRow title={course.chapter(id).title} path={href(`/course/${c.id}`)} />
      </div>
    </Section>
  );
}

/**
 * Ways to pass a page on: the phone's own share sheet (or copy the link where there isn't one), plus WhatsApp and
 * LinkedIn, the two places this audience shares most. The link keeps the reader's language.
 */
export function ShareRow({ title, path }: { title: string; path: string }) {
  const m = useCommon();
  const [copied, setCopied] = useState(false);
  const text = fill(m.end.shareText, { title });
  const full = () => new URL(path, window.location.origin).toString();
  async function share() {
    const url = full();
    try {
      if (navigator.share) return await navigator.share({ title, text, url });
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      /* the visitor closed the share sheet */
    }
  }
  const open = (to: (url: string) => string) => window.open(to(full()), "_blank", "noopener,noreferrer");
  return (
    <p className="small row share" style={{ gap: 8 }}>
      <span className="muted">{m.end.who}</span>
      <button className="btn secondary sm" onClick={share}>{copied ? m.end.copied : m.end.share}</button>
      <button className="btn quiet sm" onClick={() => open((u) => `https://wa.me/?text=${encodeURIComponent(`${text} ${u}`)}`)}>WhatsApp</button>
      <button className="btn quiet sm" onClick={() => open((u) => `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(u)}`)}>LinkedIn</button>
    </p>
  );
}

/** The id and title a step is known by, so links like #next open the right step and "Next" can say where it leads. */
function stepInfo(el: ReactNode, m: (typeof COMMON)["en"]): { id: string | null; title: string } {
  if (!isValidElement(el)) return { id: null, title: "" };
  if (el.type === Glossary) return { id: "words", title: m.glossary.title };
  if (el.type === Frontier) return { id: "frontier", title: m.frontier.title };
  if (el.type === ChapterEnd) return { id: "next", title: m.end.kickerNext };
  const p = (el as ReactElement<{ id?: string; title?: string }>).props;
  return { id: typeof p.id === "string" ? p.id : null, title: typeof p.title === "string" ? p.title : "" };
}

/**
 * A chapter, shown one step at a time so nobody faces a long page. The first child is the chapter header; every
 * other child is a step. Readers who prefer the whole chapter on one page can switch, and the choice is remembered.
 */
export function ChapterSteps({ children }: { children: ReactNode }) {
  const [head, ...steps] = Children.toArray(children);
  const m = useCommon();
  const info = steps.map((el) => stepInfo(el, m));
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
          <span className="small muted">{m.steps.whole}</span>
        ) : (
          <span className="small" aria-live="polite"><b>{fill(m.steps.step, { i: i + 1, n: steps.length })}</b>{info[i].title ? <span className="muted"> · {info[i].title}</span> : null}</span>
        )}
        <span className="row" style={{ gap: 8 }}>
          <Listen key={all ? "all" : i} target={body} label={all ? m.steps.listenAll : m.steps.listenStep} words={m.listen} />
          <button className="btn quiet sm" onClick={() => setReading(all ? "steps" : "all")}>{all ? m.steps.showSteps : m.steps.showAll}</button>
        </span>
        {!all && <div className="bar" role="img" aria-label={fill(m.steps.step, { i: i + 1, n: steps.length })}><i style={{ width: `${((i + 1) / steps.length) * 100}%` }} /></div>}
      </div>
      <div ref={body} className="stack loose">
        {all ? steps : <div key={i} className="step">{steps[i]}</div>}
      </div>
      {!all && (
        <nav className="row between stepnav" aria-label={m.steps.nav}>
          {i > 0 ? <button className="btn secondary" onClick={() => go(i - 1)}>{m.steps.back}</button> : <span />}
          {i < steps.length - 1 && <button className="btn" onClick={() => go(i + 1)}>{info[i + 1].title ? fill(m.steps.nextTitled, { title: info[i + 1].title }) : m.steps.next}</button>}
        </nav>
      )}
    </article>
  );
}

/** A copy button that says when it worked. */
export function CopyButton({ text, label, onCopied }: { text: string; label?: string; onCopied?: () => void }) {
  const m = useCommon();
  const [copied, setCopied] = useState(false);
  return (
    <button className="btn secondary sm" onClick={async () => {
      try { await navigator.clipboard.writeText(text); } catch { /* clipboard blocked: the text is on the page to select */ }
      setCopied(true);
      onCopied?.();
      setTimeout(() => setCopied(false), 1800);
    }}>{copied ? m.copy.copied : label ?? m.copy.copy}</button>
  );
}
