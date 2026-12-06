// Copy the starter kits from ../kits into public/kit-files at build time, with an index and a .zip per kit.
// The kits then ship as static files with the site, on Vercel or anywhere else. Runs before `next build` and `next dev`.
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const KITS = join(here, "..", "..", "kits");
const OUT = join(here, "..", "public", "kit-files");

if (!existsSync(KITS)) {
  throw new Error(`Starter kits not found at ${KITS}. On Vercel, keep "Include files outside the root directory" switched on.`);
}

// ---- a minimal .zip writer (stored, no compression; the kits are a few small text files)
const CRC = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
const crc32 = (buf) => {
  let c = 0xffffffff;
  for (const b of buf) c = CRC[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
};
function zip(files) {
  const parts = [], central = [];
  let offset = 0;
  for (const { name, data } of files) {
    const nameBuf = Buffer.from(name, "utf8"), crc = crc32(data);
    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0); local.writeUInt16LE(20, 4); local.writeUInt16LE(0x0800, 6);
    local.writeUInt32LE(crc, 14); local.writeUInt32LE(data.length, 18); local.writeUInt32LE(data.length, 22);
    local.writeUInt16LE(nameBuf.length, 26);
    const head = Buffer.alloc(46);
    head.writeUInt32LE(0x02014b50, 0); head.writeUInt16LE(20, 4); head.writeUInt16LE(20, 6); head.writeUInt16LE(0x0800, 8);
    head.writeUInt32LE(crc, 16); head.writeUInt32LE(data.length, 20); head.writeUInt32LE(data.length, 24);
    head.writeUInt16LE(nameBuf.length, 28); head.writeUInt32LE(offset, 42);
    parts.push(local, nameBuf, data);
    central.push(head, nameBuf);
    offset += local.length + nameBuf.length + data.length;
  }
  const cd = Buffer.concat(central), end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(files.length, 8); end.writeUInt16LE(files.length, 10);
  end.writeUInt32LE(cd.length, 12); end.writeUInt32LE(offset, 16);
  return Buffer.concat([...parts, cd, end]);
}

rmSync(OUT, { recursive: true, force: true });
mkdirSync(OUT, { recursive: true });
const kits = [];
for (const dir of readdirSync(KITS, { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name).sort()) {
  const metaFile = join(KITS, dir, "kit.json");
  if (!existsSync(metaFile)) continue;
  const meta = JSON.parse(readFileSync(metaFile, "utf8"));
  const folder = `kit-${meta.number}-${meta.id}`;
  mkdirSync(join(OUT, meta.id), { recursive: true });
  const files = meta.files.map((n) => ({ name: `${folder}/${n}`, data: readFileSync(join(KITS, dir, n)), file: n }));
  for (const f of files) writeFileSync(join(OUT, meta.id, f.file), f.data);
  writeFileSync(join(OUT, `${folder}.zip`), zip(files));
  const sources = files.filter((f) => /\.(py|txt|md)$/.test(f.file)).map((f) => ({ name: f.file, text: f.data.toString("utf8") }));
  const full = { ...meta, zip: `/kit-files/${folder}.zip`, readme: readFileSync(join(KITS, dir, "README.md"), "utf8"), sources };
  writeFileSync(join(OUT, `${meta.id}.json`), JSON.stringify(full));
  kits.push(meta);
}
const planned = JSON.parse(readFileSync(join(KITS, "planned.json"), "utf8")).filter((p) => !kits.some((k) => k.number === p.number));
writeFileSync(join(OUT, "index.json"), JSON.stringify({ kits: kits.sort((a, b) => a.number - b.number), planned }));
const digest = createHash("sha1").update(readFileSync(join(OUT, "index.json"))).digest("hex").slice(0, 8);
console.log(`bundled ${kits.length} starter kit(s) into public/kit-files (${digest})`);
