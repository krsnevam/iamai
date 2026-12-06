"use client";

/**
 * What each scam situation looks like when it reaches you: a call ringing, an advert, an email, a review page,
 * a viral post. Drawn with plain HTML and CSS (no pictures of real people or brands), so every language gets
 * the same scene with its own words. The scenes are illustrations: the reader acts with the choices below them.
 */
import { useEffect, useState } from "react";
import en from "@/messages/en/everyday-ai.json";

type Scenes = (typeof en)["scams"]["scenes"];

/** These stay the same in every language: an address and a handle are not words to translate. */
const FAKE_ADDRESS = "alerts@yourbank-verify.net";
const FAKE_HANDLE = "@BreakingNow";
/** Reviews each week for twelve weeks: a trickle, then a flood in one fortnight. */
const WEEKS = [3, 5, 2, 4, 6, 3, 610, 820, 5, 4, 3, 6];

export const SCENE_ORDER = ["call", "video", "email", "reviews", "photo"] as const;

/** Text that appears a few words at a time, like live captions. Shows at once for readers who prefer less motion. */
function Captions({ text }: { text: string }) {
  const words = text.split(" ");
  const [n, setN] = useState(0);
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      const t = setTimeout(() => setN(words.length), 0);
      return () => clearTimeout(t);
    }
    const t = setInterval(() => setN((k) => (k >= words.length ? k : k + 1)), 260);
    return () => clearInterval(t);
  }, [words.length]);
  return (
    <p className="captions">
      <span>{words.slice(0, n).join(" ")}</span>
      <span className="sr-only">{text}</span>
    </p>
  );
}

export function Scene({ kind, s }: { kind: (typeof SCENE_ORDER)[number]; s: Scenes }) {
  if (kind === "call") {
    return (
      <div className="scene phone" aria-hidden="true">
        <div className="caller">
          <span className="ring" /><span className="ring two" />
          <span className="face">{s.call.name.slice(0, 1)}</span>
        </div>
        <b className="callname">{s.call.name}</b>
        <span className="status">{s.call.status}</span>
        <Captions text={s.call.line} />
        <div className="callbtns">
          <span className="no">{s.call.decline}</span>
          <span className="yes">{s.call.accept}</span>
        </div>
      </div>
    );
  }
  if (kind === "video") {
    return (
      <div className="scene video" aria-hidden="true">
        <span className="tag">{s.video.sponsored}</span>
        <span className="channel">{s.video.channel}</span>
        <span className="presenter"><i /><i /></span>
        <span className="play" />
        <span className="banner">{s.video.caption}</span>
        <span className="cta">{s.video.cta}</span>
      </div>
    );
  }
  if (kind === "email") {
    return (
      <div className="scene mail" aria-hidden="true">
        <div className="from">
          <span className="logo">{s.email.from.slice(0, 1)}</span>
          <span><b>{s.email.from}</b><br /><span className="addr" lang="en">{FAKE_ADDRESS}</span></span>
        </div>
        <b className="subject">{s.email.subject}</b>
        <p>{s.email.body}</p>
        <span className="mailbtn">{s.email.button}</span>
      </div>
    );
  }
  if (kind === "reviews") {
    const top = Math.max(...WEEKS);
    return (
      <div className="scene reviews" aria-hidden="true">
        <div className="row between"><b>{s.reviews.product}</b><span className="stars">★★★★★ <span className="tiny">{s.reviews.count}</span></span></div>
        <div className="weeks">{WEEKS.map((w, i) => <i key={i} style={{ height: `${Math.max(4, (w / top) * 100)}%`, animationDelay: `${i * 60}ms` }} className={w > 100 ? "spike" : ""} />)}</div>
        <span className="tiny muted">{s.reviews.weeks}</span>
        <ul>{s.reviews.quotes.map((q) => <li key={q}><span className="stars">★★★★★</span> {q}</li>)}</ul>
      </div>
    );
  }
  return (
    <div className="scene post" aria-hidden="true">
      <div className="from"><span className="logo">B</span><b lang="en">{FAKE_HANDLE}</b></div>
      <p>{s.photo.text}</p>
      <div className="smoke"><i /><i /><i /></div>
      <span className="tiny muted">{s.photo.shares}</span>
      <ul>{s.photo.comments.map((c) => <li key={c}>{c}</li>)}</ul>
    </div>
  );
}
