// Makes every picture of the game afresh: node poofps/dev/art-bake.mjs (from the repo root; the server on 8377 must be running).
// Words after it bake only what starts with them and take the rest from the last bake, kept with --keep <file>.  --keep file: where the raw pieces are kept between runs.
import { writeFileSync, readFileSync, existsSync, mkdirSync } from 'node:fs';
import { deflateSync } from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { open } from './browser.mjs';
import { SKIES } from '../js/core/catalog.js';
const root = fileURLToPath(new URL('..', import.meta.url)), args = process.argv.slice(2), ki = args.indexOf('--keep'), keep = ki >= 0 ? args.splice(ki, 2)[1] : null, only = args, T0 = Date.now();
let have = keep && existsSync(keep) ? JSON.parse(readFileSync(keep, 'utf8')) : { pieces: {} };
const b = await open({ prefix: 'art-' });
try {
  await b.send('Page.navigate', { url: 'http://127.0.0.1:8377/poofps/dev/art-bake.html?' + Date.now() }); if (!await b.until('window.ready', 60000)) throw new Error('the page did not start: ' + b.errors.join('\n'));
  const list = await b.run('return bake.list'), pal = await b.run('return bake.PALETTE'), next = {}; const id = (q) => q.kind + ' ' + q.n + ' ' + q.f;
  list.forEach((q) => { const old = have.pieces[id(q)]; if (old && only.length && !only.some((o) => q.n.startsWith(o) || q.kind === o)) next[id(q)] = old; });
  const todo = list.map((q, i) => i).filter((i) => !next[id(list[i])]); let t = 0;
  while (t < todo.length) { const r = await b.run(`const out = [], t0 = Date.now(), L = ${JSON.stringify(todo)}; let i = ${t}; while (i < L.length && Date.now() - t0 < 12000) { try { out.push(await bake.one(L[i])); } catch (e) { console.error(bake.list[L[i]].n + ': ' + (e.stack || e.message)); out.push({ ...bake.list[L[i]], bad: 1 }); } i++; } return out`); t += r.length; for (const q of r) if (!q.bad) next[id(q)] = q; console.log(`${t} of ${todo.length}, ${Math.round((Date.now() - T0) / 1000)} s`); }
  for (const e of b.errors) console.log('! ' + e); if (keep) writeFileSync(keep, JSON.stringify({ pieces: next }));
  write(list.map((q) => next[id(q)]).filter(Boolean), pal);
} finally { await b.close(); }
function png(file, w, h, px, pal) {
  const crcT = new Int32Array(256).map((_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n; }), crc = (d) => { let c = -1; for (const v of d) c = crcT[(c ^ v) & 255] ^ (c >>> 8); return (c ^ -1) >>> 0; };
  const part = (t, d) => { const o = Buffer.alloc(12 + d.length); o.writeUInt32BE(d.length, 0); o.write(t, 4, 'latin1'); Buffer.from(d).copy(o, 8); o.writeUInt32BE(crc(o.subarray(4, 8 + d.length)), 8 + d.length); return o; };
  const head = Buffer.alloc(13); head.writeUInt32BE(w, 0); head.writeUInt32BE(h, 4); head[8] = 8; head[9] = 3; const raw = Buffer.alloc((w + 1) * h); for (let y = 0; y < h; y++) Buffer.from(px.buffer, y * w, w).copy(raw, y * (w + 1) + 1);
  const o = Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), part('IHDR', head), part('PLTE', Buffer.from(pal.flat())), part('tRNS', Buffer.from([0])), part('IDAT', deflateSync(raw, { level: 9 })), part('IEND', Buffer.alloc(0))]); writeFileSync(file, o); return o.length;
}
/** shelves: the tallest first; gives each box its x, y; -> height */
function shelves(boxes, W, pad) { let x = 0, y = 0, row = 0; for (const q of [...boxes].sort((a, c) => c.h - a.h || c.w - a.w)) { if (x + q.w > W) { x = 0; y += row + pad; row = 0; } q.x = x; q.y = y; x += q.w + pad; row = Math.max(row, q.h); } return y + row; }
function sheet(file, boxes, W, pad, pal) { const H = Math.ceil(shelves(boxes, W, pad) / 4) * 4, px = new Uint8Array(W * H); for (const q of boxes) { const s = Buffer.from(q.a, 'base64'); for (let y = 0; y < q.h; y++) px.set(s.subarray(y * q.w, (y + 1) * q.w), (q.y + y) * W + q.x); } const n = png(root + file, W, H, px, pal); console.log(`${file} ${W} x ${H}, ${Math.round(n / 1024)} KB`); return n; }
function write(all, pal) {
  for (const d of ['assets/tex', 'assets/things']) mkdirSync(root + d, { recursive: true });
  const tex = {}, boxes = []; let bytes = 0;
  for (const q of all.filter((q) => q.kind === 'wall' || q.kind === 'flat')) { const b1 = { w: q.w, h: q.h, a: q.a }; boxes.push(b1); const t = tex[q.n] ||= { w: q.w, h: q.h, f: [], fps: q.fps, masked: q.masked, g: [] }; t.f[q.f] = b1; if (q.g) { const same = q.g === q.a; const b2 = same ? b1 : t.g.find((e) => e.a === q.g) || { w: q.w, h: q.h, a: q.g }; if (!same && !t.g.includes(b2)) boxes.push(b2); t.g[q.f] = b2; } }
  bytes += sheet('assets/tex/walls.png', boxes, 1024, 0, pal);
  const line = (n, t) => `  ${n}: { x: ${t.f[0].x}, y: ${t.f[0].y}, w: ${t.w}, h: ${t.h}, frames: [${t.f.map((e) => `{ x: ${e.x}, y: ${e.y} }`).join(', ')}], fps: ${t.fps}, glow: ${t.g.length ? `{ x: ${t.g[0].x}, y: ${t.g[0].y} }` : 'null'}, glows: ${t.g.length ? `[${t.g.map((e) => `{ x: ${e.x}, y: ${e.y} }`).join(', ')}]` : 'null'}, masked: ${t.masked} },`;
  let out = `// Written by dev/art-bake.mjs: do not edit. Where every picture is.\nexport const VERSION = ${Math.floor(Date.now() / 1000)};\nexport const TEX_AT = {\n${Object.entries(tex).map(([n, t]) => line(n, t)).join('\n')}\n};\n`;
  for (const [kind, name] of [['thing', 'things'], ['weapon', 'weapons']]) { const l = all.filter((q) => q.kind === kind); if (!l.length) { out += `export const ${name.toUpperCase()}_AT = {};\n`; continue; } bytes += sheet(`assets/things/${name}.png`, l, 1024, 1, pal); out += `export const ${name.toUpperCase()}_AT = {\n${l.map((q) => `  ${q.n}: { x: ${q.x}, y: ${q.y}, w: ${q.w}, h: ${q.h}, ax: ${q.ax}, ay: ${q.ay} },`).join('\n')}\n};\n`; }
  for (const q of all.filter((q) => q.kind === 'sky')) bytes += sheet(`assets/tex/sky_${q.n}.png`, [{ ...q }], q.w, 0, pal); out += `export const SKY_NAMES = ${JSON.stringify(SKIES)};\n`;
  writeFileSync(root + 'js/art/data.js', out); console.log(`${Math.round(bytes / 1024)} KB in all, ${Math.round((Date.now() - T0) / 1000)} s`);
}
