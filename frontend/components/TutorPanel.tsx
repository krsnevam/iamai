"use client";

import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { api } from "@/lib/api";
import { update, useStore } from "@/lib/learner";
import type { ChatMsg } from "@/lib/types";
import { ErrorNote, Typing } from "./ui";

/** A chat with the tutor (or, with `project`, the research mentor). The conversation is kept in this browser. */
export function TutorPanel({ thread, title, intro, placeholder, name = "Tutor", project, suggestions = [] }:
  { thread: string; title: string; intro: string; placeholder: string; name?: string; project?: unknown; suggestions?: string[] }) {
  const { store } = useStore();
  const data = store.chats[thread] ?? [];
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [sendError, setSendError] = useState<string | null>(null);
  const log = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (log.current) log.current.scrollTo({ top: log.current.scrollHeight, behavior: "smooth" });
  }, [data.length, busy]);

  const save = (msgs: ChatMsg[]) => update((s) => ({ ...s, chats: { ...s.chats, [thread]: msgs.slice(-60) } }));

  async function send(e?: FormEvent, preset?: string) {
    e?.preventDefault();
    const message = (preset ?? text).trim();
    if (!message || busy) return;
    const before = data;
    const mine: ChatMsg = { role: "learner", content: message, citations: [], engine: "" };
    setBusy(true);
    setSendError(null);
    save([...before, mine]);
    setText("");
    try {
      const reply = await api.post<ChatMsg>("/tutor", {
        thread, message, history: before.slice(-12), profile: store.progress.profile, project: project ?? null,
      });
      save([...before, mine, reply]);
    } catch (err) {
      save(before);
      setText(message);
      setSendError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  function onKey(e: KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      send();
    }
  }

  const id = `chat-${thread.replace(/\W/g, "-")}`;
  return (
    <section className="card chat" aria-labelledby={`${id}-h`}>
      <div className="row between">
        <h3 id={`${id}-h`}>{title}</h3>
        {data.length > 0 && <button className="btn quiet sm" onClick={() => save([])}>Clear</button>}
      </div>
      {data.length === 0 && (
        <div className="stack tight">
          <p className="small muted">{intro}</p>
          {suggestions.length > 0 && (
            <div className="row reveal">
              {suggestions.map((s) => <button key={s} className="btn secondary sm" onClick={() => send(undefined, s)} disabled={busy}>{s}</button>)}
            </div>
          )}
        </div>
      )}
      {(data.length > 0 || busy) && (
        <div className="chat-log" ref={log} tabIndex={0} role="log" aria-label={`${title} conversation`}>
          {data.map((m, i) => (
            <div key={i} className={`msg ${m.role === "learner" ? "me" : ""}`}>
              <span className="who-said">{m.role === "learner" ? "You" : name}</span>
              <div className="bubble">{m.content}</div>
              {m.citations?.length > 0 && (
                <ul className="cites" aria-label="Sources">
                  {m.citations.map((c) => (
                    <li key={c.n}>
                      [{c.n}] {c.href ? <a href={c.href} target={c.href.startsWith("http") ? "_blank" : undefined} rel="noreferrer">{c.label}</a> : c.label}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          ))}
          {busy && <div className="msg"><span className="who-said">{name}</span><Typing label={`${name} is reading the sources`} /></div>}
        </div>
      )}
      <ErrorNote error={sendError} />
      <form className="chat-form" onSubmit={send}>
        <div className="grow">
          <label className="sr-only" htmlFor={id}>{placeholder}</label>
          <textarea id={id} rows={2} value={text} placeholder={placeholder} onChange={(e) => setText(e.target.value)} onKeyDown={onKey} maxLength={4000} />
        </div>
        <button className="btn secondary" type="submit" disabled={busy || !text.trim()}>Ask</button>
      </form>
    </section>
  );
}
