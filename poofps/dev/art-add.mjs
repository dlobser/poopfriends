// node poofps/dev/art-add.mjs <thing> [thing ...] : bakes only these things (js/art/bake-things.js) and hangs them under the sheet that is there, so no other picture changes by a pixel.
// A name that is already in the sheet gets its new picture (the old place stays empty until dev/art-bake.mjs makes everything afresh). The server on 8377 must be running.
import { readFileSync, writeFileSync } from 'node:fs';
import { deflateSync, inflateSync, crc32 } from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { open } from './browser.mjs';
const root = fileURLToPath(new URL('..', import.meta.url)), names = process.argv.slice(2), file = root + 'assets/things/things.png', data = root + 'js/art/data.js'; if (!names.length) { console.log('which things?'); process.exit(1); }
// the sheet as it is: numbers of colours, a byte a pixel
const old = readFileSync(file); let at = 8, W = 0, H = 0, plte = null, trns = null; const idat = []; while (at < old.length) { const n = old.readUInt32BE(at), t = old.toString('latin1', at + 4, at + 8), d = old.subarray(at + 8, at + 8 + n); if (t === 'IHDR') { W = d.readUInt32BE(0); H = d.readUInt32BE(4); if (d[8] !== 8 || d[9] !== 3) throw new Error('not the kind of picture art-bake makes'); } if (t === 'PLTE') plte = Buffer.from(d); if (t === 'tRNS') trns = Buffer.from(d); if (t === 'IDAT') idat.push(d); at += 12 + n; }
const raw = inflateSync(Buffer.concat(idat)), px = Buffer.alloc(W * H); for (let y = 0; y < H; y++) { if (raw[y * (W + 1)]) throw new Error('a filtered row: not made by art-bake'); raw.copy(px, y * W, y * (W + 1) + 1, (y + 1) * (W + 1)); }
const b = await open({ prefix: 'pf-poofps-' }); let got = [];
try {
  await b.send('Page.navigate', { url: 'http://127.0.0.1:8377/poofps/dev/art-bake.html?' + Date.now() }); if (!await b.until('window.ready', 90000)) throw new Error('the page did not start: ' + b.errors.join('\n'));
  const list = await b.run('return bake.list'), pal = await b.run('return bake.PALETTE'); if (!Buffer.from(pal.flat()).equals(plte)) throw new Error('the palette has changed: bake everything');
  for (const n of names) { const i = list.findIndex((q) => q.kind === 'thing' && q.n === n); if (i < 0) throw new Error('no thing ' + n); got.push(await b.run(`return await bake.one(${i})`)); console.log(n, got.at(-1).w + 'x' + got.at(-1).h); } for (const e of b.errors) console.log('! ' + e);
} finally { await b.close(); }
let x = 0, y = H + 1, row = 0; for (const q of got) { if (x + q.w > W) { x = 0; y += row + 1; row = 0; } q.x = x; q.y = y; x += q.w + 1; row = Math.max(row, q.h); } const H2 = Math.ceil((y + row) / 4) * 4, out = Buffer.alloc((W + 1) * H2); for (let j = 0; j < H; j++) px.copy(out, j * (W + 1) + 1, j * W, (j + 1) * W);
for (const q of got) { const s = Buffer.from(q.a, 'base64'); for (let j = 0; j < q.h; j++) s.copy(out, (q.y + j) * (W + 1) + 1 + q.x, j * q.w, (j + 1) * q.w); }
const part = (t, d) => { const c = Buffer.concat([Buffer.from(t, 'latin1'), d]), o = Buffer.alloc(8); o.writeUInt32BE(d.length, 0); o.writeUInt32BE(crc32(c) >>> 0, 4); return Buffer.concat([o.subarray(0, 4), c, o.subarray(4)]); }, head = Buffer.alloc(13); head.writeUInt32BE(W, 0); head.writeUInt32BE(H2, 4); head[8] = 8; head[9] = 3;
writeFileSync(file, Buffer.concat([old.subarray(0, 8), part('IHDR', head), part('PLTE', plte), part('tRNS', trns), part('IDAT', deflateSync(out, { level: 9 })), part('IEND', Buffer.alloc(0))]));
let s = readFileSync(data, 'utf8'); const nl = s.includes('\r\n') ? '\r\n' : '\n'; for (const q of got) { const l = `  ${q.n}: { x: ${q.x}, y: ${q.y}, w: ${q.w}, h: ${q.h}, ax: ${q.ax}, ay: ${q.ay} },`, a = s.indexOf('export const THINGS_AT = {'), z = s.indexOf('};', a), m = new RegExp(`^  ${q.n}: \\{.*$`, 'm').exec(s.slice(a, z)); s = m ? s.slice(0, a + m.index) + l + s.slice(a + m.index + m[0].trimEnd().length) : s.slice(0, z) + l + nl + s.slice(z); }
s = s.replace(/VERSION = \d+/, `VERSION = ${Math.floor(Date.now() / 1000)}`); writeFileSync(data, s); console.log(`${W} x ${H2}`);
