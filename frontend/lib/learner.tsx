"use client";

/**
 * Everything about the learner lives in this browser, in localStorage. The server keeps none of it:
 * calls that need progress send it, and calls that change it return it updated.
 */
import { useCallback, useSyncExternalStore } from "react";
import type { ChatMsg, Grade, Plan, Writeup } from "./types";

export type MasteryEntry = { p: number; n: number; last: string | null; next: string | null; interval: number };
export type Profile = { goals: string[]; background: string; compute_budget: string; hours_per_week: number; language: string; placed: boolean };
export type Progress = {
  profile: Profile;
  mastery: Record<string, MasteryEntry>;
  done: { labs: string[]; correct: string[]; answered: string[]; nuance: string[]; frontier_test: boolean };
  counted: Record<string, string>;
  evidence: { c: string; kind: string; ok: boolean; ref: string; before: number; after: number; at: string }[];
};
export type AnswerWork = { answer: string; correct: boolean; feedback: { why?: string; hint?: string } | Grade };
export type NuanceWork = { turns: Turn[]; passed?: boolean; result?: unknown };
export type Turn = { i: number; role: string; text: string; document?: string; which?: string; accuracy?: number | null; items?: unknown[]; request?: unknown[]; meta?: Record<string, unknown> };
export type LocalProject = {
  id: string; title: string; template: string; problem: { id: string; name: string; definition: string }; plan: Plan;
  starter: string; prediction: string; results: string; writeup: Writeup; created: string; updated: string;
};
/** Projects saved before the in-app notebook was removed kept their work in cells. */
type OldCell = { kind: "code" | "markdown"; source: string; output: string };
export type Store = {
  version: 2;
  progress: Progress;
  answers: Record<string, AnswerWork>;
  nuance: Record<string, NuanceWork>;
  chats: Record<string, ChatMsg[]>;
  projects: Record<string, LocalProject>;
  /** Course chapters: which of each chapter's "try this" tasks are done. */
  course: Record<string, string[]>;
  /** The route through the course the reader picked on the home page, if any. */
  route?: string;
  /** How chapters are shown: one step at a time (the default) or the whole chapter on one page. */
  reading?: "steps" | "all";
};

const KEY = "fp.v2";
const OLD_KEYS = ["fp.learner"];

export function blankProgress(): Progress {
  return {
    profile: { goals: [], background: "", compute_budget: "cpu", hours_per_week: 5, language: "English", placed: false },
    mastery: {}, done: { labs: [], correct: [], answered: [], nuance: [], frontier_test: false }, counted: {}, evidence: [],
  };
}

function blank(): Store {
  return { version: 2, progress: blankProgress(), answers: {}, nuance: {}, chats: {}, projects: {}, course: {} };
}

let cache: { raw: string | null; value: Store } | null = null;
const SERVER = blank();
const listeners = new Set<() => void>();

function read(): Store {
  const raw = window.localStorage.getItem(KEY);
  if (cache && cache.raw === raw) return cache.value;
  let value = blank();
  if (raw) {
    try {
      const parsed = JSON.parse(raw) as Partial<Store>;
      value = { ...value, ...parsed, progress: { ...value.progress, ...(parsed.progress ?? {}) } };
      value.projects = Object.fromEntries(Object.entries(value.projects).map(([id, p]) => [id, upgradeProject(p)]));
    } catch {
      /* unreadable: start fresh */
    }
  }
  cache = { raw, value };
  return value;
}

/** Carry an older project's notebook over into the prediction and results fields, so no work is lost. */
function upgradeProject(p: LocalProject & { cells?: OldCell[] }): LocalProject {
  if (!p.cells) return p;
  const { cells, ...rest } = p;
  const notes = cells.filter((c) => c.kind === "markdown").map((c) => c.source.replace(/^## Prediction\s*/, "").replace(/^_Replace this line.*_$/m, "").trim()).filter(Boolean);
  const code = cells.filter((c) => c.kind === "code");
  const ran = code.filter((c) => c.output.trim() && c.output.trim() !== "(no output)").map((c) => c.output.trim());
  return {
    ...rest, prediction: rest.prediction ?? notes.join("\n\n"), results: rest.results ?? ran.join("\n\n"),
    starter: rest.starter ?? code.map((c) => c.source).join("\n\n"),
  };
}

function write(next: Store) {
  const raw = JSON.stringify(next);
  window.localStorage.setItem(KEY, raw);
  OLD_KEYS.forEach((k) => window.localStorage.removeItem(k));
  cache = { raw, value: next };
  listeners.forEach((l) => l());
}

/** Change the store. The updater gets the latest value, so concurrent updates do not overwrite each other. */
export function update(fn: (s: Store) => Store) {
  write(fn(read()));
}

function subscribe(cb: () => void) {
  listeners.add(cb);
  const onStorage = (e: StorageEvent) => e.key === KEY && cb();
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(cb);
    window.removeEventListener("storage", onStorage);
  };
}

const hydrated = { subscribe: () => () => {}, client: () => true, server: () => false };

/** The whole local store, plus whether the page has read it yet (false during server rendering). */
export function useStore() {
  const store = useSyncExternalStore(subscribe, read, () => SERVER);
  const ready = useSyncExternalStore(hydrated.subscribe, hydrated.client, hydrated.server);
  return { store, ready };
}

export function useProgress() {
  const { store, ready } = useStore();
  const setProgress = useCallback((p: Progress) => update((s) => ({ ...s, progress: p })), []);
  return { progress: store.progress, ready, setProgress };
}

/** Save the progress a server call returned, if it returned one. */
export function saveProgress<T extends { progress?: Progress }>(res: T): T {
  if (res.progress) update((s) => ({ ...s, progress: res.progress! }));
  return res;
}

export function exportStore(): string {
  return JSON.stringify(read(), null, 2);
}

export function importStore(text: string) {
  const parsed = JSON.parse(text) as Partial<Store>;
  if (!parsed || typeof parsed !== "object" || !parsed.progress) throw new Error("That file does not look like Frontier Path progress.");
  write({ ...blank(), ...parsed, version: 2 });
}

export function resetStore() {
  write(blank());
}

/** Count of things done, for showing the learner what they have. */
/** Mark one of a chapter's tasks done (once). */
export function markTry(chapter: string, task: string) {
  if (read().course?.[chapter]?.includes(task)) return;
  update((s) => {
    const done = s.course?.[chapter] ?? [];
    return done.includes(task) ? s : { ...s, course: { ...s.course, [chapter]: [...done, task] } };
  });
}

/** Remember which route through the course the reader picked. */
export function chooseRoute(id: string) {
  if (read().route !== id) update((s) => ({ ...s, route: id }));
}

export function summary(s: Store) {
  const mastered = Object.values(s.progress.mastery).filter((m) => m.p >= 0.8).length;
  return { mastered, projects: Object.keys(s.projects).length, evidence: s.progress.evidence.length };
}

/** The latest saved progress, read at the moment of the call (for event handlers). */
export function currentProgress(): Progress {
  return read().progress;
}
