// Checks that every translation has the same shape as the English original: the same keys, lists of the same
// length, and the same {values} and link addresses in each message.  node scripts/check-messages.mjs [name...]
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "messages");
const SCRIPT = { hi: /[ऀ-ॿ]/, kn: /[ಀ-೿]/ };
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
    if (typeof tr !== "string") return err(`${path}: missing or not text`);
    const a = marks(en), b = marks(tr);
    if (a.values !== b.values) err(`${path}: {values} differ (English: ${a.values || "none"}; ${lang}: ${b.values || "none"})`);
    if (a.links !== b.links) err(`${path}: link addresses differ`);
    if (b.bold) err(`${path}: unbalanced ** marks`);
    if (/[a-z]{4,}/i.test(en) && !SCRIPT[lang].test(tr)) warn(`${path}: still in English? "${tr.slice(0, 50)}"`);
    return;
  }
  if (Array.isArray(en)) {
    if (!Array.isArray(tr)) return err(`${path}: should be a list`);
    if (en.length !== tr.length) err(`${path}: list has ${tr.length} items, English has ${en.length}`);
    return en.forEach((v, i) => compare(v, tr[i], `${path}[${i}]`, lang));
  }
  if (en && typeof en === "object") {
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
    const file = join(ROOT, lang, `${name}.json`);
    console.log(`${lang}/${name}.json`);
    if (!existsSync(file)) { err("file is missing"); continue; }
    let tr;
    try { tr = JSON.parse(readFileSync(file, "utf8")); } catch (e) { err(`not valid JSON: ${e.message}`); continue; }
    compare(en, tr, "", lang);
  }
}
console.log(`\n${names.length} file(s), ${strings} messages checked: ${errors} error(s), ${warnings} warning(s)`);
process.exit(errors ? 1 : 0);
