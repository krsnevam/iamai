// Checks that every translation has the same shape as the English original: the same keys, lists of the same
// length, and the same {values} and link addresses in each message, and shows how far each language has got.
// Languages come from messages/languages.json. One still in progress ("ready": false) may leave files or messages
// out (the site shows English there); a ready one may not.   node scripts/check-messages.mjs [name...]
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "messages");
const LANGUAGES = JSON.parse(readFileSync(join(ROOT, "languages.json"), "utf8"));
/** The letters each language is written in, to spot text still in English; for Latin-script languages, none. */
const SCRIPT = Object.fromEntries(Object.entries(LANGUAGES).filter(([l]) => l !== "en").map(([l, v]) => [l, v.script ? new RegExp(`[${v.script}]`) : null]));
const done = {}; // per language: messages translated, messages in all
const only = process.argv.slice(2);
const names = readdirSync(join(ROOT, "en")).filter((f) => f.endsWith(".json")).map((f) => f.slice(0, -5))
  .filter((n) => !only.length || only.includes(n));
const marks = (s) => ({
  values: [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort().join(","),
  links: [...s.matchAll(/\]\(([^)]+)\)/g)].map((m) => m[1]).sort().join(","),
  bold: (s.match(/\*\*/g) ?? []).length % 2,
});
let errors = 0, warnings = 0, strings = 0;
const err = (m) => { errors++; console.log("  ERROR  " + m); };
const warn = (m) => { warnings++; console.log("  warn   " + m); };

function compare(en, tr, path, lang) {
  if (typeof en === "string") {
    strings++;
    const ready = LANGUAGES[lang].ready;
    done[lang].all++;
    if (tr === undefined && !ready) return;
    if (typeof tr !== "string") return err(`${path}: missing or not text`);
    const translated = SCRIPT[lang] ? SCRIPT[lang].test(tr) || !/[a-z]{4,}/i.test(en) : tr !== en || !/[a-z]{4,}/i.test(en);
    if (translated) done[lang].ok++;
    const a = marks(en), b = marks(tr);
    if (a.values !== b.values) err(`${path}: {values} differ (English: ${a.values || "none"}; ${lang}: ${b.values || "none"})`);
    if (a.links !== b.links) err(`${path}: link addresses differ`);
    if (b.bold) err(`${path}: unbalanced ** marks`);
    if (!translated && ready) warn(`${path}: still in English? "${tr.slice(0, 50)}"`);
    return;
  }
  if (Array.isArray(en)) {
    if (tr === undefined && !LANGUAGES[lang].ready) return en.forEach((v, i) => compare(v, undefined, `${path}[${i}]`, lang));
    if (!Array.isArray(tr)) return err(`${path}: should be a list`);
    if (en.length !== tr.length) err(`${path}: list has ${tr.length} items, English has ${en.length}`);
    return en.forEach((v, i) => compare(v, tr[i], `${path}[${i}]`, lang));
  }
  if (en && typeof en === "object") {
    if (tr === undefined && !LANGUAGES[lang].ready) return Object.keys(en).forEach((k) => compare(en[k], undefined, path ? `${path}.${k}` : k, lang));
    if (!tr || typeof tr !== "object" || Array.isArray(tr)) return err(`${path}: should be a group`);
    for (const k of Object.keys(tr)) if (!(k in en)) err(`${path}.${k}: not in the English file`);
    for (const k of Object.keys(en)) compare(en[k], tr[k], path ? `${path}.${k}` : k, lang);
    return;
  }
  if (en !== tr) err(`${path}: value should stay ${JSON.stringify(en)}`);
}

for (const name of names) {
  const en = JSON.parse(readFileSync(join(ROOT, "en", `${name}.json`), "utf8"));
  for (const lang of Object.keys(SCRIPT)) {
    done[lang] ??= { ok: 0, all: 0 };
    const file = join(ROOT, lang, `${name}.json`);
    console.log(`${lang}/${name}.json`);
    if (!existsSync(file)) {
      if (LANGUAGES[lang].ready) err("file is missing");
      else { console.log("  not started (the site shows English)"); compare(en, undefined, "", lang); }
      continue;
    }
    let tr;
    try { tr = JSON.parse(readFileSync(file, "utf8")); } catch (e) { err(`not valid JSON: ${e.message}`); continue; }
    compare(en, tr, "", lang);
  }
}
console.log("\nHow far each language has got:");
for (const [lang, d] of Object.entries(done)) {
  const pct = Math.floor((100 * d.ok) / Math.max(1, d.all));
  console.log(`  ${lang.padEnd(6)} ${LANGUAGES[lang].name.padEnd(12)} ${"█".repeat(Math.round(pct / 5)).padEnd(20, "░")} ${String(pct).padStart(3)}%  ${d.ok} of ${d.all}${LANGUAGES[lang].ready ? "" : "  (in progress)"}`);
}
console.log(`\n${names.length} file(s), ${strings} messages checked: ${errors} error(s), ${warnings} warning(s)`);
process.exit(errors ? 1 : 0);
