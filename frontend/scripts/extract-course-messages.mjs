// Writes the English course text (chapter titles, blurbs, tries, takeaways, routes) from lib/course.ts into
// messages/en/course.json, keeping the hand-written "index" part. lib/course.ts stays the source for English.
//   node --experimental-strip-types scripts/extract-course-messages.mjs
import { readFileSync, writeFileSync } from "node:fs";
import { CHAPTERS, ROUTES } from "../lib/course.ts";

const file = new URL("../messages/en/course.json", import.meta.url);
let index = {};
try { index = JSON.parse(readFileSync(file, "utf8")).index ?? {}; } catch { /* first run */ }
const chapters = Object.fromEntries(CHAPTERS.map((c) => [c.id, {
  title: c.title, blurb: c.blurb, tries: Object.fromEntries(c.tries.map((t) => [t.id, t.text])), points: c.points,
}]));
const routes = Object.fromEntries(ROUTES.map((r) => [r.id, { title: r.title, text: r.text, then: r.then.label }]));
writeFileSync(file, JSON.stringify({ index, chapters, routes }, null, 2) + "\n");
console.log(`wrote ${CHAPTERS.length} chapters and ${ROUTES.length} routes to messages/en/course.json`);
