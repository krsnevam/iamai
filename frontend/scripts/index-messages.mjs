// Writes messages/all/<name>.ts: one module per message file holding every language's copy, with gaps filled from
// English. Components import these, so adding a language never means editing components. Runs before dev and build
// and after npm install; messages/all/ is not committed.   node scripts/index-messages.mjs
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "messages");
const OUT = join(ROOT, "all");
const languages = Object.keys(JSON.parse(readFileSync(join(ROOT, "languages.json"), "utf8")));
const names = readdirSync(join(ROOT, "en")).filter((f) => f.endsWith(".json")).map((f) => f.slice(0, -5));
const id = (l) => l.replace(/[^a-z0-9]/gi, "_");

rmSync(OUT, { recursive: true, force: true });
mkdirSync(OUT);
for (const name of names) {
  const have = languages.filter((l) => l !== "en" && existsSync(join(ROOT, l, `${name}.json`)));
  const lines = [
    `// Made by scripts/index-messages.mjs from messages/*/${name}.json. Do not edit; run npm run messages.`,
    `import en from "../en/${name}.json";`,
    ...have.map((l) => `import ${id(l)} from "../${l}/${name}.json";`),
    `import { complete } from "../complete";`,
    "",
    `const messages = {`,
    `  en,`,
    ...languages.filter((l) => l !== "en").map((l) => (have.includes(l) ? `  "${l}": complete(en, ${id(l)}),` : `  "${l}": en,`)),
    `};`,
    `export default messages;`,
    "",
  ];
  writeFileSync(join(OUT, `${name}.ts`), lines.join("\n"));
}
console.log(`messages/all: ${names.length} files × ${languages.length} languages (${languages.join(", ")})`);
