// The PDF reader (pdf.js) parses PDFs in a web worker. Ship the worker as a static file next to the site.
import { copyFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const from = join(dirname(require.resolve("pdfjs-dist/package.json")), "build", "pdf.worker.min.mjs");
copyFileSync(from, join(dirname(fileURLToPath(import.meta.url)), "..", "public", "pdf.worker.min.mjs"));
console.log("copied the pdf.js worker into public/");
