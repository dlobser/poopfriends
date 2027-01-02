// node dev/goo-look.mjs kit            the drain's kit as the browser bakes it -> dev/shots/goo/kit.json (the dev server on 8377 must run)
// node dev/goo-look.mjs 1 12 [out]     tries seeds 1 to 12 of the goo layout (three tries each), says what came of it, and writes a picture of each level's cells to dev/shots/goo/<seed>.png
//   white: air, brown: goo, grey: what is fixed, blue: cutlery nobody eats, red: a knife's edge, yellow dots: creatures (orange: the ones in nests), green: the steps
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { deflateSync } from 'node:zlib';
globalThis.ImageData ??= class { constructor(a, b) { this.width = a; this.height = b; this.data = new Uint8ClampedArray(a * b * 4); } };
const dir = new URL('./shots/goo/', import.meta.url); mkdirSync(dir, { recursive: true }); const A = process.argv.slice(2);
if (A[0] === 'kit') {
  const { open } = await import('./browser.mjs'), b = await open(); try { await b.send('Page.navigate', { url: 'http://127.0.0.1:8377/sketches/flushed/climb/dev/browser.mjs' }); await b.until(`location.port === '8377' && document.readyState === 'complete'`);
    const t = await b.run(`const m = await import('/sketches/flushed/climb/level.js'), { stageOf } = await import('/sketches/flushed/climb/stages.js'), k = await m.loadKit({ stage: stageOf('drain') }); return JSON.stringify({ ...k, panels: [], far: [], front: [], pieces: k.pieces.map(({ albedo, relief, mat, mask, part, ...p }) => ({ ...p, mask: [...mask], ...(part && { part: [...part] }) })) })`);
    writeFileSync(new URL('kit.json', dir), t); console.log('kit', t.length); } finally { for (let k = 0; k < 5; k++) try { await b.close(); break; } catch { await new Promise(r => setTimeout(r, 300)); } }
  process.exit(0);
}
const M = await import('../level.js'), { stageOf } = await import('../stages.js'), { GW } = await import('../consts.js'), stage = stageOf('drain');
const kit = JSON.parse(readFileSync(new URL('kit.json', dir), 'utf8')); for (const p of kit.pieces) { p.mask = Uint8Array.from(p.mask); if (p.part) p.part = Uint8Array.from(p.part); }
const crc = (() => { const T = new Int32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ c >>> 1 : c >>> 1; T[n] = c; } return b => { let c = -1; for (const v of b) c = T[(c ^ v) & 255] ^ c >>> 8; return (c ^ -1) >>> 0; }; })();
const png = (w, h, rgb) => { const raw = Buffer.alloc(h * (w * 3 + 1)); for (let y = 0; y < h; y++) rgb.copy(raw, y * (w * 3 + 1) + 1, y * w * 3, (y + 1) * w * 3); const chunk = (t, d) => { const b = Buffer.alloc(12 + d.length); b.writeUInt32BE(d.length); b.write(t, 4); d.copy(b, 8); b.writeUInt32BE(crc(b.subarray(4, 8 + d.length)), 8 + d.length); return b; }, head = Buffer.alloc(13); head.writeUInt32BE(w); head.writeUInt32BE(h, 4); head[8] = 8; head[9] = 2; return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', head), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]); };

const from = +(A[0] || 1), to = +(A[1] || from); let good = 0, ms = 0; const tries = [];
for (let seed = from; seed <= to; seed++) {
  let L = null, no = 0; const t0 = Date.now(); for (; no < 3 && !L; no++) L = M.one(kit, { seed, no, stage, tune: null, look: false }); const dt = Date.now() - t0; ms += dt;
  if (!L) { console.log(`seed ${seed}: nothing in three tries (${dt} ms)`); continue; } good++; tries.push(no);
  const H = L.H / 4, top = (L.H - 3600) / 4, h = H - top, m = L.materials, rgb = Buffer.alloc(GW * h * 3), put = (x, y, c, r = 0) => { for (let b = -r; b <= r; b++) for (let a = -r; a <= r; a++) { const X = (x >> 2) + a, Y = (y >> 2) - top + b; if (X >= 0 && X < GW && Y >= 0 && Y < h) rgb.set(c, (Y * GW + X) * 3); } };
  let soft = 0, all = 0; for (let y = 0; y < h; y++) for (let x = 0; x < GW; x++) { const q = m[L.cells[(y + top) * GW + x]]; all++; if (q && !q.fixed && !q.inedible && !q.art) soft++; rgb.set(!q ? [244, 240, 232] : q.sharp ? [230, 40, 40] : q.inedible ? [70, 110, 200] : q.fixed || q.art ? [120, 116, 124] : q.tough > 1.5 ? [120, 84, 60] : [176, 128, 84], (y * GW + x) * 3); }
  for (const p of L.pools) for (let y = p.y0; y < p.y1; y += 4) for (let x = p.x0; x < p.x1; x += 4) if (!L.cells[(y >> 2) * GW + (x >> 2)]) put(x, y, [120, 200, 230]);
  for (const p of L.info.pads) if (p.crack) for (const [x, y] of p.crack) put(x, y - 6, [30, 170, 60], 1);
  for (const e of L.enemies) put(e.x, e.y - 12, e.digs ? [255, 120, 0] : [240, 210, 0], 2); for (const c of L.checkpoints) put(c.x, c.y - 12, [200, 0, 200], 2); for (const f of L.food) put(f.x, f.y - 8, [0, 160, 160], 1); for (const q of L.pickups) put(q.x, q.y, [255, 0, 140], 2);
  writeFileSync(new URL(`${seed}.png`, dir), png(GW, h, rgb));
  const I = L.info; console.log(`seed ${seed}: try ${no}, ${dt} ms, work ${I.work}, soft ${(soft / all * 100).toFixed(0)} %, jumpable ${I.jumpable?.toFixed(2)}, count ${JSON.stringify(I.count)}, foes ${L.enemies.length} (${L.enemies.filter(e => e.digs).length} dig), gates ${I.pads.filter(p => p.gate).map(p => p.gate).join(' ')}, hints ${L.hints.filter(h => /crack|lives in/.test(h.text)).length}`);
}
console.log(`${good} of ${to - from + 1} seeds gave a level; ${(ms / (to - from + 1) | 0)} ms a seed; tries ${tries.join('')}`);
