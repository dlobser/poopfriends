// Scenes for RENDER's own tests, until GAME and SPLAT are there: a level's things standing where the level puts them, its lamps, some drops, and blots in
// the corner layout of CONTRACT.md section 10.
import { DECOR, FRIENDS, TINTS } from '../js/core/catalog.js';
import { castFrame } from '../js/cast/index.js';
import { sectorAt, trace } from '../js/map/index.js';
import { rng } from '../js/core/util.js';

export function makeScene(map, { art, cast }) {
  const scene = { view: { x: 64, y: 64, z: 44, angle: 0, fov: Math.PI / 2 }, sprites: [], drops: [], lights: [], weapon: null, tint: [0, 0, 0, 0], haze: null }; let id = 1;
  for (const t of map.things) {
    const s = sectorAt(map, t.x, t.y); if (!s || t.type === 'player') continue; const d = DECOR[t.type], fr = FRIENDS[t.type], f = !fr && art && art.things.frames[t.type];
    const z = fr ? (t.z != null && fr.flies ? t.z - 40 : s.floor) : d && d.hang ? s.ceil - (f ? f.h : 20) : s.floor;
    scene.sprites.push({ id: id++, type: t.type, angle: t.angle, x: t.x, y: t.y, z, sheet: fr ? t.type : 'things', frame: fr ? 'stand_r0' : t.type, flip: false, scale: 0, cover: 0, bright: d && d.light && d.hang ? 1 : 0, sector: s.i });
    if (d && d.light) scene.lights.push({ x: t.x, y: t.y, z: z + (f ? f.h * 0.7 : 14), r: d.light[0], g: d.light[1], b: d.light[2], radius: d.light[3] });
  }
  /** the view each friend shows depends on where the viewer is */
  scene.look = (x, y, angle, z) => { const s = sectorAt(map, x, y); Object.assign(scene.view, { x, y, angle, z: z ?? (s ? s.floor : 0) + 44 }); for (const q of scene.sprites) if (cast && q.sheet !== 'things' && !q.fixed) q.frame = castFrame(cast[q.sheet], q.move || 'stand', q.f || 0, Math.atan2(y - q.y, x - q.x) - q.angle); return scene; };
  scene.add = (o) => { const s = sectorAt(map, o.x, o.y); const q = { id: id++, type: o.sheet, angle: 0, z: s ? s.floor : 0, sheet: 'things', frame: 'roll', flip: false, scale: 0, cover: 0, bright: 0, sector: s ? s.i : 0, ...o }; scene.sprites.push(q); return q; };
  return scene;
}

export function makeDrops(n, x, y, z, seed = 5) { const r = rng(seed); return Array.from({ length: n }, () => ({ x: x + r.range(-70, 70), y: y + r.range(-70, 70), z: z + r.range(-20, 50), vx: 0, vy: 0, vz: 0, size: r.range(2, 7), tint: r.int(5) })); }

/** a stand-in for SPLAT: blots thrown along lines through the map, square, not cut at the edges (SPLAT cuts them) */
export function makeSplats(map, max = 6000) {
  const verts = new Float32Array(max * 3 * 16), S = { verts, count: 0, dirty: null, drops: [], stats: {}, clean() { S.dirty = null; }, n: 0 };
  S.blot = (x0, y0, z0, x1, y1, z1, { size = 40, tint = 0, seed = 0.3, born = 0 } = {}) => {
    const h = trace(map, x0, y0, z0, x1, y1, z1); if (!h || h.sky) return null; let how = 0, sec = h.sector.i, z = h.z, ux, uy;
    if (h.kind === 'wall') { ux = [-h.ny, h.nx, 0]; uy = [0, 0, 1]; const other = h.line.back ? (h.side ? h.line.front : h.line.back).sector : -1; if (h.part === 'upper') { sec = other; how = 2; } else if (h.part === 'lower') { sec = other; how = 1; } else how = 0; } else { ux = [1, 0, 0]; uy = [0, 1, 0]; how = h.kind === 'floor' ? 1 : 2; }
    const q = map.sectors[sec], off = (zz) => (how === 1 ? zz - q.floor : how === 2 ? q.ceil - zz : zz), from = S.count; if (from + 6 > max * 3) return null;
    for (const [i, j] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]) { const a = (i - 0.5) * size, b = (j - 0.5) * size; verts.set([h.x + ux[0] * a + uy[0] * b, h.y + ux[1] * a + uy[1] * b, off(z + ux[2] * a + uy[2] * b), sec * 4 + how, i, j, seed, born, h.kind === 'wall' ? 1 : 2, size, tint, h.sector.i, h.nx, h.ny, h.nz, 1], S.count * 16); S.count++; }
    S.dirty = S.dirty ? [Math.min(S.dirty[0], from), S.count] : [from, S.count]; S.n++; return h;
  };
  return S;
}

/** the same level laid out k x k times, to measure a big one: everything renumbered, no doors between the copies */
export function repeatMap(map, k) {
  const W = 2000, out = { ...map, sectors: [], lines: [], things: [], spots: {} }; let box = [1e9, 1e9]; for (const s of map.sectors) { box[0] = Math.min(box[0], s.box[0]); box[1] = Math.min(box[1], s.box[1]); }
  for (let j = 0; j < k; j++) for (let i = 0; i < k; i++) {
    const X = i * W, Y = j * W, s0 = out.sectors.length, l0 = out.lines.length, side = (s) => s && { ...s, sector: s.sector + s0 };
    for (const s of map.sectors) out.sectors.push({ ...s, i: s.i + s0, tris: s.tris.map((v, q) => v + (q & 1 ? Y : X)), lines: s.lines.map((l) => l + l0), box: [s.box[0] + X, s.box[1] + Y, s.box[2] + X, s.box[3] + Y], near: s.near.map((n) => n + s0) });
    for (const l of map.lines) out.lines.push({ ...l, i: l.i + l0, x1: l.x1 + X, x2: l.x2 + X, y1: l.y1 + Y, y2: l.y2 + Y, front: side(l.front), back: side(l.back) });
  }
  out.things = map.things; return out;
}
export { TINTS };

/** pictures that say where they are: red = column, green = row, shining, so the picture can be read back. See-through ones are all hole */
export function rulerArt(art) {
  const c = document.createElement('canvas'); c.width = 256; c.height = 128; const g = c.getContext('2d'), d = g.createImageData(128, 128); for (let i = 0; i < 128 * 128; i++) d.data.set([i & 127, i >> 7, 0, 255], i * 4); g.putImageData(d, 0, 0);
  const s = document.createElement('canvas'); s.width = 512; s.height = 128; const h = s.getContext('2d'); h.fillStyle = '#ffff00'; h.fillRect(0, 0, 512, 128); const tex = {};
  for (const n in art.tex) tex[n] = art.tex[n].masked ? { ...art.tex[n], img: c, x: 128, y: 0, w: 128, h: 128, frames: [{ x: 128, y: 0 }], glow: null, glows: null } : { img: c, x: 0, y: 0, w: 128, h: 128, frames: [{ x: 0, y: 0 }], fps: 0, glow: { x: 0, y: 0 }, glows: null, masked: false };
  return { ...art, tex, sky: { day: s, dusk: s, night: s } };
}
