// The friends' pictures: node poofps/dev/cast-bake.mjs [who,who] [look]      (from the repo root; the server on 8377 must be running)
//   -> assets/cast/<who>.png (a small palette each), js/cast/data.js, and contact sheets in dev/shots/cast-*.jpg.   `look`: only the contact sheets
import { deflateSync, crc32 } from 'node:zlib';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { open } from './browser.mjs';
import { FRIENDS, PLAYER } from '../js/core/catalog.js';

const args = process.argv.slice(2), ALL = [...Object.keys(FRIENDS), PLAYER.who], only = args.find((a) => ALL.includes(a.split(',')[0])), who = only ? only.split(',') : ALL, here = (p) => fileURLToPath(new URL(p, import.meta.url));
mkdirSync(here('../assets/cast/'), { recursive: true }); mkdirSync(here('./shots/'), { recursive: true });
function png(w, h, px, pal) {
  const part = (type, data) => { const b = Buffer.concat([Buffer.from(type), data]), n = Buffer.alloc(4), c = Buffer.alloc(4); n.writeUInt32BE(data.length); c.writeUInt32BE(crc32(b) >>> 0); return Buffer.concat([n, b, c]); }, head = Buffer.alloc(13); head.writeUInt32BE(w, 0); head.writeUInt32BE(h, 4); head[8] = 8; head[9] = 3;
  const raw = Buffer.alloc((w + 1) * h); for (let y = 0; y < h; y++) px.copy(raw, y * (w + 1) + 1, y * w, (y + 1) * w);
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), part('IHDR', head), part('PLTE', Buffer.from(pal.flat())), part('tRNS', Buffer.from([0])), part('IDAT', deflateSync(raw, { level: 9, memLevel: 9 })), part('IEND', Buffer.alloc(0))]);
}
const b = await open({ prefix: 'cast-' });
try {
  await b.size(1280, 800); await b.send('Page.navigate', { url: 'http://127.0.0.1:8377/poofps/dev/cast-bake.html' }); if (!await b.until('window.ready', 120000)) throw new Error('the page did not start: ' + b.errors.join(' | '));
  if (!args.includes('look')) {
    const file = here('../js/cast/data.js'), old = existsSync(file) ? await import('../js/cast/data.js') : { VERSION: 0, CAST: {} }, CAST = { ...old.CAST };
    for (const w of who) {
      const t0 = Date.now(), r = await b.run(`return await bake(${JSON.stringify(w)})`); let s = ''; for (let i = 0; i < r.n; i += 2000000) s += await b.run(`return __px.slice(${i}, ${i + 2000000})`);
      const bytes = png(r.w, r.h, Buffer.from(s, 'base64'), r.palette); writeFileSync(here(`../assets/cast/${w}.png`), bytes); CAST[w] = { scale: r.scale, frames: r.frames };
      console.log(w, `${r.w}x${r.h}`, (bytes.length / 1024).toFixed(0) + ' KB', Object.keys(r.frames).length + ' frames', 'hood ' + r.hood.toFixed(1) + ' px', 'stand ' + r.frames.stand_r0.slice(2, 4).join('x'), 'scale ' + r.scale, ((Date.now() - t0) / 1000).toFixed(1) + ' s');
    }
    writeFileSync(file, `// Made by dev/cast-bake.mjs: do not edit. A frame is [x, y, w, h, ax, ay]; scale: world units a pixel.\nexport const VERSION = ${old.VERSION + 1};\nexport const CAST = {\n${ALL.filter((w) => CAST[w]).map((w) => `  ${w}: { scale: ${CAST[w].scale}, frames: {\n    ${Object.entries(CAST[w].frames).map(([k, v]) => `${k}: [${v}]`).join(', ')} } },`).join('\n')}\n};\n`);
  }
  const V = (v) => v * Math.PI / 4, SIDE = ['front', 'its left, front', 'its left side', 'its left, back', 'back', 'its right, back', 'its right side', 'its right, front'], views = [0, 1, 2, 3, 4, 5, 6, 7], walk = [0, 1, 2, 3, 4, 5], foes = Object.keys(FRIENDS), turn = (w, move, f) => [w, views.map((v) => [move, f, V(v)])];
  const SHEETS = {
    views: { zoom: 2, cell: [104, 135], rows: [['goose', views.map((v) => ['stand', 0, V(v), `r${v}: ${SIDE[v]}`])], ['wombat', views.map((v) => ['stand', 0, V(v), `r${v}: ${SIDE[v]}`])]] },
    stand1: { zoom: 1, cell: [165, 165], rows: foes.slice(0, 4).map((w) => turn(w, 'stand', 0)) }, stand2: { zoom: 1, cell: [165, 165], rows: foes.slice(4).map((w) => turn(w, 'stand', 0)) },
    walk1: { zoom: 1.5, cell: [165, 165], rows: [['cow', walk.map((i) => ['walk', (i + 0.5) / 6, V(1)])], ['cow', walk.map((i) => ['walk', (i + 0.5) / 6, V(6)])], ['elephant', walk.map((i) => ['walk', (i + 0.5) / 6, 0])]] },
    walk2: { zoom: 1.5, cell: [150, 175], rows: [['rabbit', 2], ['penguin', 0], ['bird', 0], ['bird', 6], ['wombat', 7]].map(([w, v]) => [w, walk.map((i) => ['walk', (i + 0.5) / 6, V(v)])]) },
    throw1: { zoom: 1, cell: [185, 165], rows: foes.slice(0, 4).map((w) => [w, [0, 6].flatMap((v) => [0, 1, 2, 3].map((i) => ['throw', (i + 0.5) / 4, V(v)]))]) }, throw2: { zoom: 1, cell: [185, 165], rows: foes.slice(4).map((w) => [w, [0, 6].flatMap((v) => [0, 1, 2, 3].map((i) => ['throw', (i + 0.5) / 4, V(v)]))]) },
    flop1: { zoom: 1.5, cell: [185, 165], rows: foes.slice(0, 4).map((w) => [w, [['hurt', 0, 0], ...['flop0', 'flop1', 'flop2', 'flop3', 'down'].map((n) => [n, 0, 0])]]) }, flop2: { zoom: 1.5, cell: [185, 165], rows: foes.slice(4).map((w) => [w, [['hurt', 0, 0], ...['flop0', 'flop1', 'flop2', 'flop3', 'down'].map((n) => [n, 0, 0])]]) },
    stomp: { zoom: 1, cell: [185, 165], rows: ['elephant', 'hippo'].map((w) => [w, [0, 1, 6].flatMap((v) => [0, 1, 2].map((i) => ['stomp', (i + 0.5) / 3, V(v)]))]) },
    kengo: { zoom: 3, cell: [44, 44], foot: 6, rows: [0, 1, 2, 3, 4].map((m) => ['kengo', ['ahead', 'left', 'right', 'wince', 'grin'].map((l) => [`face_${l}_${m}`, 0, 0, `${l} ${m}`])]) },
    kengo2: { zoom: 1.5, cell: [150, 155], rows: [['kengo', ['stand_r0', 'hurt_r0', 'flop0', 'flop1', 'flop2', 'flop3', 'down'].map((n) => [n, 0, 0])]] },
  };
  for (const k in SHEETS) { const [w, h] = await b.run(`return await view(${JSON.stringify(SHEETS[k])})`); await b.size(Math.ceil(w), Math.ceil(h)); await b.shot(here(`./shots/cast-${k}.jpg`), { x: 0, y: 0, width: w, height: h, scale: 1 }); }
  if (b.errors.length) console.log('page said:', b.errors.slice(0, 5));
} finally { await b.close(); }
