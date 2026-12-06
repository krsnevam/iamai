"use client";

import { useCallback, useEffect, useState, useSyncExternalStore } from "react";

export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

const pause = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
  let res: Response | null = null;
  // A server restart or a dropped connection is usually over in a moment: try again quietly before showing an error.
  for (const wait of [0, 1500, 4000]) {
    if (wait) await pause(wait);
    try {
      // /kit-files/* are static files bundled with the site (see scripts/bundle-kits.mjs); everything else is the API.
      res = await fetch(path.startsWith("/kit-files/") ? path : `/api${path}`, {
        method,
        headers: body !== undefined ? { "Content-Type": "application/json" } : undefined,
        body: body !== undefined ? JSON.stringify(body) : undefined,
        cache: "no-store",
      });
      if (res.status !== 502 && res.status !== 503 && res.status !== 504) break;
    } catch {
      res = null;
    }
  }
  if (!res) throw new ApiError(0, "Can’t reach the server right now. Check your connection and try again in a moment.");
  if (!res.ok) {
    let message = "";
    try {
      const j = await res.json();
      if (typeof j.detail === "string") message = j.detail;
      else if (Array.isArray(j.detail)) message = j.detail.map((d: { msg?: string }) => d.msg).filter(Boolean).join(" ");
    } catch {
      /* not JSON: the proxy could not reach the backend */
    }
    if (!message) {
      message = res.status >= 500
        ? "The server didn't answer. Check that the app is still running, then try again."
        : `The request failed (${res.status}).`;
    }
    throw new ApiError(res.status, message);
  }
  return res.json() as Promise<T>;
}

export const api = {
  get: <T,>(path: string) => request<T>("GET", path),
  post: <T,>(path: string, body: unknown = {}) => request<T>("POST", path, body),
  put: <T,>(path: string, body: unknown) => request<T>("PUT", path, body),
};

type State<T> = { key: string | null; path: string | null; data: T | undefined; error: ApiError | null };

/**
 * Load JSON from the API. Pass null to wait. With a body, the request is a POST and is made again
 * whenever the body changes (for example when the learner's progress changes).
 */
export function useApi<T>(path: string | null, body?: unknown) {
  const [state, setState] = useState<State<T>>({ key: null, path: null, data: undefined, error: null });
  const [tick, setTick] = useState(0);
  const json = body === undefined ? "" : JSON.stringify(body);
  const key = path === null ? null : `${path}#${json}#${tick}`;

  useEffect(() => {
    if (path === null) return;
    let live = true;
    const k = `${path}#${json}#${tick}`;
    const req = json ? request<T>("POST", path, JSON.parse(json)) : request<T>("GET", path);
    req.then(
      (data) => live && setState({ key: k, path, data, error: null }),
      (error: ApiError) => live && setState((s) => ({ key: k, path, data: s.path === path ? s.data : undefined, error })),
    );
    return () => {
      live = false;
    };
  }, [path, json, tick]);

  const reload = useCallback(() => setTick((t) => t + 1), []);
  const setData = useCallback((data: T) => setState((s) => ({ ...s, data })), []);
  const current = state.path === path;  // data from another path is never shown; a refresh keeps the old data until the new arrives
  return {
    data: current ? state.data : undefined,
    error: current && state.key === key ? state.error : null,
    loading: key !== null && state.key !== key,
    reload,
    setData,
  };
}

const storeListeners = new Set<() => void>();

/** A string kept in localStorage (empty until the page has hydrated). */
export function useStored(name: string): [string, (v: string) => void] {
  const value = useSyncExternalStore(
    (cb) => {
      storeListeners.add(cb);
      window.addEventListener("storage", cb);
      return () => {
        storeListeners.delete(cb);
        window.removeEventListener("storage", cb);
      };
    },
    () => window.localStorage.getItem(name) ?? "",
    () => "",
  );
  const set = useCallback((v: string) => {
    window.localStorage.setItem(name, v);
    storeListeners.forEach((l) => l());
  }, [name]);
  return [value, set];
}

export const pct = (p: number) => Math.round(p * 100);

export function fmtDate(iso: string | null | undefined) {
  if (!iso) return "";
  const d = new Date(iso.endsWith("Z") || iso.includes("+") ? iso : iso + "Z");
  return d.toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });
}

export function fmtDateTime(iso: string | null | undefined) {
  if (!iso) return "";
  const d = new Date(iso.endsWith("Z") || iso.includes("+") ? iso : iso + "Z");
  return d.toLocaleString(undefined, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
}
