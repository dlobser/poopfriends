// What RENDER draws, filled anew every step from the live things. CONTRACT.md section 8. Objects are used again, nothing is kept by RENDER.
import { TINTS, WEAPONS } from '../core/catalog.js';
import { clamp } from '../core/util.js';
import { sectorAt } from '../map/index.js';
import { castFrame } from '../cast/index.js';

const HAZE = { day: [0.82, 0.92, 1.0], dusk: [1.0, 0.8, 0.66], night: [0.34, 0.47, 0.76] }, LIGHTS = 24, SINK = 170;      // SINK: how far down a weapon goes on a change: more than the tallest picture and the bar together
const LAMPY = { lamp_floor: 32, lamp_tall: 66, candle: 24, lamp_hang: -34, bulb_red: -22, bulb_blue: -22, bulb_green: -22 };      // where on it the light is; hanging ones from the top
const GLOW = { bleach: [0.45, 1, 0.8, 170] };      // floors that shine
const bright = TINTS.map((t) => { const m = Math.max(...t); return t.map((v) => v / m); });
const SHOT_LIGHT = { 3: [0.55, 1, 0.35, 90, 1], 4: [1, 0.85, 0.35, 220, 1] };      // poop hardly shines; spit, gas and gold do

export function createScene(g) {
  g.pool = []; g.lit = []; g.litAt = -1;
  g.glow = g.map.sectors.filter((s) => GLOW[s.ftex]).map((s) => ({ s, x: (s.box[0] + s.box[2]) / 2, y: (s.box[1] + s.box[3]) / 2, light: GLOW[s.ftex] })).filter((q) => sectorAt(g.map, q.x, q.y) === q.s);
  g.scene = { view: { x: 0, y: 0, z: 0, angle: 0, fov: 90 }, sprites: [], drops: [], lights: [], weapon: { frame: 'mitts_idle', x: 160, y: 200, bright: false }, tint: [0, 0, 0, 0], haze: HAZE[g.map.sky] || HAZE.day };
}

export function fillScene(g, dt) {
  const S = g.scene, p = g.player, list = S.sprites, map = g.map; let n = 0;
  S.view.x = p.x; S.view.y = p.y; S.view.z = p.z + p.eye; S.view.angle = p.angle;
  const put = (id, x, y, z, sheet, frame, scale, sector, cover = 0, lit = false, tint = 0) => { const o = g.pool[n] || (g.pool[n] = { id: 0, x: 0, y: 0, z: 0, sheet: '', frame: '', flip: false, scale: 1, cover: 0, bright: false, sector: 0, tint: 0 }); o.id = id; o.x = x; o.y = y; o.z = z; o.sheet = sheet; o.frame = frame; o.scale = scale; o.sector = sector ? sector.i : p.sector.i; o.cover = cover; o.bright = lit; o.tint = tint; list[n++] = o; };
  for (const f of g.friends) { if (f === p) continue; const sh = g.sheets[f.type]; put(f.id, f.x, f.y, f.z, f.type, castFrame(sh, f.move, f.f, Math.atan2(p.y - f.y, p.x - f.x) - f.angle), f.tall || sh.scale, f.sector, f.hide ? -1 : clamp(1 - f.clean / f.full, 0, 1), !!f.blink, f.tint || 0); }
  if (g.duel) g.duel.draw(put);      // the plates things come back on
  for (const i of g.items) put(i.id, i.x, i.y, i.z + 3 + Math.sin(g.time * 2.6 + i.id) * 2.5, 'things', i.type, 1, i.sector);
  for (const d of g.decor) { const sway = d.popAt ? 1 + Math.sin(g.time * 90) * 0.08 : 1; put(d.id, d.x, d.y, d.z, 'things', d.type, sway, d.sector); }
  for (const s of g.shots) put(s.id, s.x, s.y, s.z, 'things', s.sprite, s.scale, sectorAt(map, s.x, s.y), 0, s.tint === 4);
  for (const c of g.clouds) put(c.id, c.x, c.y, c.z, 'things', 'cloud' + (c.t < 0.12 ? 0 : c.t < 0.35 ? 1 : c.t > c.life - 0.3 ? 1 : 2 + ((Math.floor(g.time * 4) + c.id) & 1)), clamp(c.r / 22, 0.7, 2) * (c.t > c.life - 0.3 ? 0.9 : 1), sectorAt(map, c.x, c.y));
  for (const q of g.puffs) put(q.id, q.x, q.y, q.z, 'things', q.what + Math.min(q.n - 1, Math.floor(q.t / q.life * q.n)), q.scale, sectorAt(map, q.x, q.y));
  list.length = n;
  lights(g, S, p); weapon(g, S, p); tint(g, S, p);
}

function lights(g, S, p) {
  // the lamps near him: sorted now and then
  if (g.time > g.litAt) {
    g.litAt = g.time + 0.15; g.lit.length = 0; const add = (x, y, z, l) => { const d = Math.hypot(x - p.x, y - p.y) - l[3]; if (d < 1500) g.lit.push({ x, y, z, r: l[0], g: l[1], b: l[2], radius: l[3], d }); };
    for (const d of g.decor) if (d.light) add(d.x, d.y, d.z + (LAMPY[d.type] || 30), d.light); for (const q of g.glow) add(q.x, q.y, q.s.floor + 20, q.light);
    g.lit.sort((a, b) => a.d - b.d); if (g.lit.length > LIGHTS) g.lit.length = LIGHTS;
  }
  const L = S.lights, hot = []; L.length = 0;
  if (g.hold.flash > 0) hot.push({ x: p.x + Math.cos(p.angle) * 30, y: p.y + Math.sin(p.angle) * 30, z: p.z + 40, r: 1, g: 0.85, b: 0.6, radius: 190 * g.hold.flash / 0.07, d: -1e6 });
  for (const s of g.shots) { const l = SHOT_LIGHT[s.tint] || [...bright[s.tint].map((v) => v * 0.5), 60]; hot.push({ x: s.x, y: s.y, z: s.z, r: l[0], g: l[1], b: l[2], radius: l[3], d: Math.hypot(s.x - p.x, s.y - p.y) - (l[4] ? 300 : 0) }); }
  for (const v of g.waves) hot.push({ x: v.x, y: v.y, z: v.z + 30, r: 1, g: 0.85, b: 0.35, radius: 120 + v.w.radius * v.t / v.w.time, d: -1e5 });
  for (let i = 0; i < g.clouds.length; i += 4) { const c = g.clouds[i]; hot.push({ x: c.x, y: c.y, z: c.z, r: 0.35, g: 0.7, b: 0.2, radius: 90, d: Math.hypot(c.x - p.x, c.y - p.y) }); }
  hot.sort((a, b) => a.d - b.d); if (hot.length > 12) hot.length = 12;
  for (const l of hot) L.push(l); for (const l of g.lit) { if (L.length >= LIGHTS) break; L.push(l); }
}

function weapon(g, S, p) {
  const h = g.hold, w = WEAPONS[p.weapon], W = S.weapon || (S.weapon = {}), swing = p.bob; let low = h.st === 'lower' ? h.t : h.st === 'up' ? 1 - h.t : 0; low = low * low * (3 - 2 * low);
  let frame = w.key + '_idle', kick = 0;
  if (h.show) { const k = h.showT / h.showLen; frame = `${w.key}_${h.show}${Math.min(h.showN - 1, Math.floor(k * h.showN))}`; kick = (1 - k) * (h.show === 'fat' ? 7 : 4); }
  else if (h.charge > 0.18 && w.charge) { const k = h.charge / w.charge.time; frame = `${w.key}_charge${k < 0.6 ? 0 : 1}`; kick = Math.abs(Math.sin(g.time * 60)) * k * 2.4; }
  W.frame = frame; W.x = 160 + Math.sin(p.phase) * 9 * swing; W.y = 200 + (1 - Math.cos(p.phase * 2)) * 3.5 * swing + kick + low * SINK + Math.max(0, -p.ease * 0.25);      // never higher than at rest W.bright = h.flash > 0;
}

function tint(g, S, p) {
  const T = S.tint; let r = 0, gr = 0, b = 0, a = 0; const mix = (c, k) => { if (k <= 0) return; const s = a + k * (1 - a); r = (r * a * (1 - k) + c[0] * k) / s; gr = (gr * a * (1 - k) + c[1] * k) / s; b = (b * a * (1 - k) + c[2] * k) / s; a = s; };
  const on = p.sector; if (on && on.damage && p.z <= on.floor + 1) mix(on.ftex === 'bleach' ? [0.5, 1, 0.85] : [0.45, 0.36, 0.1], p.power.boots ? 0.06 : 0.16);
  for (const c of g.clouds) if (c.t > 0.5 && Math.hypot(c.x - p.x, c.y - p.y) < c.r && Math.abs(c.z - p.z - 40) < c.r) { mix([0.5, 0.85, 0.3], 0.22); break; }
  if (p.power.fresh && (p.power.fresh > 3 || Math.sin(g.time * 12) > 0)) mix([0.6, 1, 1], 0.05); if (p.power.sauce && (p.power.sauce > 3 || Math.sin(g.time * 12) > 0)) mix([1, 0.35, 0.15], 0.06);
  mix([1, 0.95, 0.7], p.goodFlash * 0.22); mix(TINTS[p.flashTint] || TINTS[0], p.hurtFlash); if (p.flopped) mix(TINTS[0], clamp(p.sink / 60, 0, 0.5));
  T[0] = r; T[1] = gr; T[2] = b; T[3] = a;
}
