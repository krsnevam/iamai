// Starts a new language: npm run new-language -- ta "தமிழ்"
// Copies the English text into messages/<code>/ to translate in place, registers the language as "in progress"
// in messages/languages.json, and gives it a link-preview picture. The site then serves it at /<code>, showing
// English wherever the translation hasn't got to yet. Nothing else needs changing.
import { execFileSync } from "node:child_process";
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const HERE = join(dirname(fileURLToPath(import.meta.url)), "..");
const MSG = join(HERE, "messages");
/** Speech codes and alphabets for languages people are likely to add; anything else works too, just with fewer extras. */
const KNOWN = {
  ta: ["ta-IN", "஀-௿"], te: ["te-IN", "ఀ-౿"], ml: ["ml-IN", "ഀ-ൿ"], mr: ["mr-IN", "ऀ-ॿ"],
  bn: ["bn-IN", "ঀ-৿"], gu: ["gu-IN", "઀-૿"], pa: ["pa-IN", "਀-੿"], or: ["or-IN", "଀-୿"],
  ur: ["ur-IN", "؀-ۿ"], ne: ["ne-NP", "ऀ-ॿ"], as: ["as-IN", "ঀ-৿"],
};

const [code, name] = process.argv.slice(2);
if (!code || !name || !/^[a-z]{2,3}(-[A-Z]{2})?$/.test(code)) {
  console.log('Usage: npm run new-language -- <code> "<name in that language>"\nExample: npm run new-language -- ta "தமிழ்"');
  process.exit(1);
}
const languages = JSON.parse(readFileSync(join(MSG, "languages.json"), "utf8"));
if (languages[code]) { console.log(`${code} is already there (${languages[code].name}).`); process.exit(1); }

const [speech, script] = KNOWN[code] ?? [code, undefined];
languages[code] = { name, speech, ...(script ? { script, tall: true } : {}), ready: false };
const line = ([k, v]) => `  ${JSON.stringify(k)}: ${JSON.stringify(v).replace(/[\u0080-\uffff]/g, (c) => (v.script?.includes(c) ? `\\u${c.charCodeAt(0).toString(16).toUpperCase().padStart(4, "0")}` : c)).replace(/":/g, '": ').replace(/,"/g, ', "').replace(/^\{/, "{ ").replace(/\}$/, " }")}`;
writeFileSync(join(MSG, "languages.json"), `{\n${Object.entries(languages).map(line).join(",\n")}\n}\n`);

mkdirSync(join(MSG, code), { recursive: true });
for (const f of readdirSync(join(MSG, "en")).filter((f) => f.endsWith(".json"))) {
  if (!existsSync(join(MSG, code, f))) copyFileSync(join(MSG, "en", f), join(MSG, code, f));
}
const share = join(HERE, "public", "share");
if (!existsSync(join(share, `${code}.png`))) copyFileSync(join(share, "en.png"), join(share, `${code}.png`));

execFileSync(process.execPath, [join(HERE, "scripts", "index-messages.mjs")], { stdio: "ignore" });

console.log(`Added ${name} (${code}), marked as in progress.

Next:
  1. Translate the files in messages/${code}/, any order, a bit at a time. messages/README.md has the rules.
  2. npm run dev, then open http://localhost:3000/${code} to see it. Untranslated parts show in English.
  3. node scripts/check-messages.mjs   shows how far you've got.
  4. Open a pull request whenever you like; it doesn't have to be finished.
When it's all translated and a second speaker has read it, set "ready": true in messages/languages.json.`);
