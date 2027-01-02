// node dev/goo-dig.mjs 5 [secs]      the creatures that live in the goo of the Drain's goo layout (seed 5), one after another: he is put on the step of the crack nearest to each and stands there; what it eats in so many
//   seconds (default 14), how near it comes and whether its tunnel is one he can walk. A picture of each: dev/shots/goo/dig-<seed>-<k>.png (goo brown, what it ate green, its way orange, him red). The kit: node dev/goo-look.mjs kit
import { readFileSync, writeFileSync } from 'node:fs';
import { deflateSync } from 'node:zlib';
globalThis.ImageData ??= class { constructor(a, b) { this.width = a; this.height = b; this.data = new Uint8ClampedArray(a * b * 4); } };
const dir = new URL('./shots/goo/', import.meta.url), A = process.argv.slice(2), seed = +(A[0] || 5), secs = +(A[1] || 14);
const M = await import('../level.js'), { createWorld } = await import('../world.js'), { stageOf } = await import('../stages.js'), { GW } = await import('../consts.js'), stage = stageOf('drain');
const kit = JSON.parse(readFileSync(new URL('kit.json', dir), 'utf8')); for (const p of kit.pieces) { p.mask = Uint8Array.from(p.mask); if (p.part) p.part = Uint8Array.from(p.part); }
const crc = (() => { const T = new Int32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ c >>> 1 : c >>> 1; T[n] = c; } return b => { let c = -1; for (const v of b) c = T[(c ^ v) & 255] ^ c >>> 8; return (c ^ -1) >>> 0; }; })();
const png = (w, h, rgb) => { const raw = Buffer.alloc(h * (w * 3 + 1)); for (let y = 0; y < h; y++) rgb.copy(raw, y * (w * 3 + 1) + 1, y * w * 3, (y + 1) * w * 3); const chunk = (t, d) => { const b = Buffer.alloc(12 + d.length); b.writeUInt32BE(d.length); b.write(t, 4); d.copy(b, 8); b.writeUInt32BE(crc(b.subarray(4, 8 + d.length)), 8 + d.length); return b; }, head = Buffer.alloc(13); head.writeUInt32BE(w); head.writeUInt32BE(h, 4); head[8] = 8; head[9] = 2; return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', head), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]); };
let L = null; for (let no = 0; no < 3 && !L; no++) L = M.one(kit, { seed, no, stage, tune: null, look: false }); if (!L) { console.log('no level'); process.exit(1); }
const n = L.enemies.filter(e => e.digs).length, DT = 1 / 60, steps = L.info.pads.filter(p => p.crack).flatMap(p => p.crack); let walked = 0, came = 0, lostAll = 0, opened = 0;
for (let k = 0; k < n; k++) {
  const w = createWorld({ ...L, stage, sprites: null, exit: { ...L.exit } }), D = w.debug, e = D.foes.filter(f => f.digs)[k], occ = D.occ, GH = occ.length / GW; D.god = true; if (!e) { console.log(`digger ${k}: not there on this setting (its rank comes with the bigger crowd)`); continue; }
  const air = (x, y, h = 56) => { for (let b = 4; b <= h; b += 4) for (let a = -12; a <= 12; a += 4) if (occ[((y - b) >> 2) * GW + ((x + a) >> 2)]) return false; return true; }, ground = (x, y) => occ[(y >> 2) * GW + (x >> 2)] && occ[(y >> 2) * GW + ((x - 8) >> 2)] && occ[(y >> 2) * GW + ((x + 8) >> 2)];
  // where he stands: the nearest place in the open, 130 to 380 px away and no more than 150 above or below it, with ground under him and not in its own hollow
  let best = null, bv = 1e9; for (let y = (e.y - 150) & ~3; y <= e.y + 150; y += 4) for (let x = 60; x < GW * 4 - 60; x += 8) { const d = Math.abs(x - e.x); if (d < 130 || d > 380 || !ground(x, y) || !air(x, y, 100)) continue; const v = d + Math.abs(y - e.y) * .7; if (v < bv) { bv = v; best = [x, y]; } }
  if (!best) { console.log(`digger ${k}: no place to stand near it`); continue; }
  D.teleport(best[0], best[1]); const before = Uint8Array.from(occ), way = [], x0 = e.x, y0 = e.y; let near = 1e9, ate = 0, t = 0;
  for (; t < secs * 60 && e.dead < 0; t++) { w.step(DT, {}); w.events.length = 0; if (t % 6 === 0) way.push([e.x, e.y]); near = Math.min(near, Math.hypot(e.x - w.hero.x, e.y - D.feet)); if (near < 50) break; }
  for (let i = 0; i < occ.length; i++) if (before[i] && !occ[i]) ate++;
  const lost = steps.filter(([x, y]) => before[((y + 2) >> 2) * GW + (x >> 2)] && !(occ[((y + 2) >> 2) * GW + (x >> 2)] || occ[((y + 10) >> 2) * GW + (x >> 2)])).length; lostAll += lost;
  // is its hollow open now: from where it lived through air to a place 300 cells of air away
  { const seen = new Set([((y0 - 12) >> 2) * GW + (x0 >> 2)]), todo = [...seen]; while (todo.length && seen.size < 4000) { const i = todo.pop(); for (const j of [i + 1, i - 1, i + GW, i - GW]) if (!occ[j] && !seen.has(j)) { seen.add(j); todo.push(j); } } if (seen.size >= 4000) opened++; }
  // can he walk its tunnel: from where it is now back to where it lived, on the ground, stepping up 8 px at most and with 56 px over his head all the way
  let walk = true, bad = ''; for (const [x, y] of way) { if (Math.abs(x - x0) < 90) continue; let g = -1; for (let q = -16; q <= 24 && g < 0; q += 4) if (occ[((y + q) >> 2) * GW + (x >> 2)] && !occ[((y + q - 4) >> 2) * GW + (x >> 2)]) g = (y + q) & ~3; if (g < 0) continue; if (!air(x, g - 8, 48)) { bad = ` (low at ${x | 0},${g})`; break; } }
  // and he does walk it: put where it lived, he holds the stick the way it went, no jump, no eating
  const far = way.reduce((a, b) => Math.abs(b[0] - x0) > Math.abs(a[0] - x0) ? b : a, [x0, y0]), sx = Math.sign(far[0] - x0) || 1; let went = 0;
  if (Math.abs(far[0] - x0) > 60) { for (const q of D.foes) if (q.dead < 0) q.dead = 0; D.teleport(x0, y0 - 4); for (let i = 0; i < 60 * 7; i++) { w.step(DT, { x: sx }); w.events.length = 0; } went = (w.hero.x - x0) * sx / Math.abs(far[0] - x0); if (went < .8) { walk = false; bad += ` he got ${(went * 100).toFixed(0)} % of the way (to ${w.hero.x | 0},${D.feet | 0}; its way ended at ${far[0] | 0},${far[1] | 0})`; } }
  if (walk) walked++; if (near < 60) came++;
  console.log(`digger ${k}: lived at ${x0 | 0},${y0 | 0}; he stood at ${best}; after ${(t / 60).toFixed(1)} s it is at ${e.x | 0},${e.y | 0}, nearest ${near | 0} px, ate ${ate} cells, ${lost ? lost + ' STEPS OF THE CRACK LOST, ' : ''}${walk ? 'he walks its way' + bad : 'HE CANNOT WALK ITS WAY:' + bad}${e.dead >= 0 ? ', dead' : ''}`);
  const X0 = 0, Y0 = Math.max(0, ((Math.min(y0, best[1]) - 260) >> 2)), Y1 = Math.min(GH, ((Math.max(y0, best[1]) + 260) >> 2)), h = Y1 - Y0, S = 2, rgb = Buffer.alloc(GW * S * h * S * 3), m = L.materials;
  const px = (x, y, c) => { if (x >= 0 && x < GW * S && y >= 0 && y < h * S) rgb.set(c, (y * GW * S + x) * 3); };
  for (let y = 0; y < h; y++) for (let x = 0; x < GW; x++) { const i = (y + Y0) * GW + x, q = m[L.cells[i]], c = before[i] && !occ[i] ? [90, 200, 110] : !occ[i] ? [244, 240, 232] : !q ? [150, 110, 80] : q.sharp ? [230, 40, 40] : q.inedible ? [70, 110, 200] : q.fixed || q.art ? [120, 116, 124] : [176, 128, 84]; for (let b = 0; b < S; b++) for (let a = 0; a < S; a++) px(x * S + a, y * S + b, c); }
  for (const [x, y] of way) for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) px((x / 4 * S | 0) + a, ((y - 12) / 4 - Y0) * S + b | 0, [255, 120, 0]);
  for (let b = -13; b <= 0; b++) for (let a = -3; a <= 3; a++) px((best[0] / 4 * S | 0) + a, (best[1] / 4 - Y0) * S + b * S / 2 | 0, [220, 0, 0]);
  writeFileSync(new URL(`dig-${seed}-${k}.png`, dir), png(GW * S, h * S, rgb));
}
console.log(`seed ${seed}: ${n} live in the goo; ${opened} opened their hollow, ${came} came to him, ${walked} left a way he can walk, ${lostAll} steps lost`);
