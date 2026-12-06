/**
 * A translation with anything missing taken from the English, so a language can go live one file, or one sentence,
 * at a time. Lists and groups keep the English shape; a missing or empty message shows the English text.
 */
export function complete<T>(en: T, tr: unknown): T {
  if (typeof en === "string") return (typeof tr === "string" && tr.trim() ? tr : en) as T;
  if (Array.isArray(en)) return en.map((v, i) => complete(v, Array.isArray(tr) ? tr[i] : undefined)) as T;
  if (en && typeof en === "object") {
    const t = (tr && typeof tr === "object" ? tr : {}) as Record<string, unknown>;
    return Object.fromEntries(Object.entries(en).map(([k, v]) => [k, complete(v, t[k])])) as T;
  }
  return en;
}
