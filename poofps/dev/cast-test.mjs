// node poofps/dev/cast-test.mjs      what can be proved about the friends' pictures without looking at them
import { readFileSync, statSync } from 'node:fs';
import { inflateSync } from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { castSheets, castFrame } from '../js/cast/index.js';
import { FRIENDS, PLAYER } from '../js/core/catalog.js';
let bad = 0; const ok = (v, what) => { if (!v) { bad++; console.log('NO  ' + what); } }, file = (w) => fileURLToPath(new URL(`../assets/cast/${w}.png`, import.meta.url));
function read(w) { const b = readFileSync(file(w)), W = b.readUInt32BE(16), H = b.readUInt32BE(20); let o = 8, d = null, pal = null; while (o < b.length) { const n = b.readUInt32BE(o), t = b.toString('latin1', o + 4, o + 8), v = b.subarray(o + 8, o + 8 + n); if (t === 'IDAT') d = inflateSync(v); if (t === 'PLTE') pal = v; o += n + 12; } return { W, H, pal, at: (x, y) => d[y * (W + 1) + 1 + x] }; }
const S = castSheets(), need = { stand: 1, walk: 6, throw: 4, hurt: 1, flop: 4, down: 1 };
ok(castFrame(S.cow, 'stand', 0, 0) === 'stand_r0' && castFrame(S.cow, 'walk', 0.5, Math.PI / 2) === 'walk3_r2' && castFrame(S.cow, 'walk', 1, -Math.PI / 2) === 'walk0_r6' && castFrame(S.cow, 'walk', -0.01, Math.PI) === 'walk5_r4' && castFrame(S.cow, 'throw', 1, 7) === 'throw3_r1' && castFrame(S.cow, 'flop', 0.5, 2) === 'flop2' && castFrame(S.cow, 'down', 0, 2) === 'down' && castFrame(S.cow, 'stomp', 0.5, 0) === 'stand_r0', 'castFrame names');
for (const w of [...Object.keys(FRIENDS), PLAYER.who]) {
  const s = S[w], p = read(w), big = FRIENDS[w]?.big; ok(s, w + ' is there'); if (!s) continue;
  for (const m in { ...need, ...(big ? { stomp: 3 } : {}) }) { if (w === 'kengo' && (m === 'walk' || m === 'throw')) continue; const n = m === 'stomp' ? 3 : need[m]; ok(s.moves[m]?.n === n, `${w} ${m} has ${n}`); for (let i = 0; i < n; i++) for (let v = 0; v < 8; v++) ok(s.frames[castFrame(s, m, (i + 0.5) / n, v * Math.PI / 4)], `${w} ${m}${i} r${v}`); }
  for (const k in s.frames) { const f = s.frames[k]; ok(f.x + f.w <= p.W && f.y + f.h <= p.H, k + ' inside'); let edge = [0, 0, 0, 0]; for (let y = 0; y < f.h; y++) { edge[0] |= p.at(f.x, f.y + y); edge[1] |= p.at(f.x + f.w - 1, f.y + y); } for (let x = 0; x < f.w; x++) { edge[2] |= p.at(f.x + x, f.y); edge[3] |= p.at(f.x + x, f.y + f.h - 1); } ok(edge.every(Boolean), `${w} ${k} trimmed`); }
  // his middle (body pixels above the knee) against the anchor: how far it goes sideways in a walk; how deep the feet go
  const mid = (k) => { const f = s.frames[k]; let n = 0, t = 0; for (let y = 0; y < f.h * 0.7; y++) for (let x = 0; x < f.w; x++) if (p.at(f.x + x, f.y + y)) { n++; t += x; } return t / n - f.ax; }, low = Object.entries(s.frames).filter(([k]) => !k.startsWith('face')).map(([k, f]) => [f.h - f.ay, k]).sort((a, b) => b[0] - a[0])[0], sway = [0, 2].map((v) => { if (!s.moves.walk) return '-'; const a = [0, 1, 2, 3, 4, 5].map((i) => mid(`walk${i}_r${v}`)); return (Math.max(...a) - Math.min(...a)).toFixed(1); });
  console.log(w.padEnd(9), `${p.W}x${p.H}`, (statSync(file(w)).size / 1024).toFixed(0) + ' KB', `${p.pal.length / 3} colours`, `stand ${s.frames.stand_r0.w}x${s.frames.stand_r0.h}`, `sway front ${sway[0]} side ${sway[1]} px`, `lowest ${low[1]} ${low[0]} px under the spot`);
}
{ const s = S.cow, t = performance.now(); let n = 0; for (let i = 0; i < 1e6; i++) n += castFrame(s, 'walk', i * 0.01, i * 0.1).length; console.log('castFrame', ((performance.now() - t)).toFixed(0), 'ns a call', n > 0 ? '' : '?'); }
console.log(bad ? bad + ' wrong' : 'all right'); process.exit(bad ? 1 : 0);
