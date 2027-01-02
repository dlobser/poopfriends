// What stays on the world: every poop that lands, every droplet, every footprint. Makes triangles; RENDER draws them. CONTRACT.md section 10.
// verts: 16 floats a vertex; count: vertices to draw, from 0, in this order; dirty: [from, to) in vertices. max counts TRIANGLES.
import { sectorAt, trace } from '../map/index.js';
import { rng, clamp } from '../core/util.js';
import { createStore } from './store.js';
import { createSurfaces, WALL, FLOOR, CEIL } from './surface.js';
import { drip, dripCount, dripTop, dripWhen } from './glsl.js';
export { SPLAT_GLSL } from './glsl.js';

const GRAVITY = 900, ALIVE = 400, WAITING = 256, SEEDS = 4096;
const BIG = 1.7;            // the square is this much wider than the event's size: the body is about `size` across, the specks fly further
const PRINTS = 12, STRIDE = 32;

export function createSplat(map, { max = 12000, seed = 7 } = {}) {
  const store = createStore(max), surf = createSurfaces(map, store), r = rng(seed), most = Math.min(64, max >> 1);
  const drops = [], spare = [], wait = Array.from({ length: WAITING }, () => ({ at: -1, x: 0, y: 0, z: 0, vx: 0, vy: 0, size: 0, tint: 0 })); let waiting = 0;
  const stats = { lands: 0, sprays: 0, droplets: 0, skipped: 0, prints: 0, missed: 0, get splats() { return store.splats; }, get tris() { return store.tris; }, get buried() { return store.buried; }, get dropped() { return store.dropped; }, get tidied() { return store.tidied; } };
  const o = { type: 0, l: null, side: 0, part: 0, s: null, a: 0, b: 0, size: 0, seed: 0, kind: 0, tint: 0, time: 0, grow: 0, turn: 0, flat: false }, D = { u: 0, w: 0, end: 0 };
  let now = 0, game = null;
  const pair = [0, 1].map(() => ({ x: 0, y: 0, on: false, gone: 0, left: 0, tint: 0, foot: 1 }));      // the second pair only when two play

  // ---- where did it land? into o: type, l, side, part, s, a, b. 0: nowhere (sky, a friend), 1: a surface, 2: bars
  function find(e, again) {
    const nz = e.nz || 0;
    if (e.kind !== 'wall' && (e.kind === 'floor' || e.kind === 'ceil' || Math.abs(nz) > 0.5)) {
      const s = (typeof e.sector === 'number' ? map.sectors[e.sector] : e.sector) || sectorAt(map, e.x, e.y); if (!s) return 0;
      const up = e.kind === 'ceil' || (e.kind !== 'floor' && nz < 0); if ((up ? s.ctex : s.ftex) === 'sky') return 0;
      o.type = up ? CEIL : FLOOR; o.l = null; o.s = s; o.a = e.x; o.b = e.y; return 1;
    }
    const l = typeof e.line === 'number' ? map.lines[e.line] : e.line;
    if (l) {
      const side = e.side === 0 || e.side === 1 ? e.side : e.side && e.side === l.back ? 1 : e.side && e.side === l.front ? 0 : (e.nx || 0) * l.nx + (e.ny || 0) * l.ny < 0 ? 1 : 0;
      if (e.part === 'mid' && l.back) return 2; if (e.part && (side ? l.back : l.front)?.[e.part] === 'sky') return 0;
      for (let k = 0; k < 3; k++) if (surf.rect(l, side, k) && e.z >= surf.R.b - 2 && e.z <= surf.R.t + 2) { o.type = WALL; o.l = l; o.side = side; o.part = k; o.s = null; o.a = clamp(((e.x - l.x1) * l.dx + (e.y - l.y1) * l.dy) / l.len, 0, l.len); o.b = clamp(e.z, surf.R.b, surf.R.t); return 1; }
    }
    if (again) return 0; const nx = e.nx || 0, ny = e.ny || 0; let h = null;
    if (nx || ny) h = trace(map, e.x + nx * 4, e.y + ny * 4, e.z, e.x - nx * 6, e.y - ny * 6, e.z);
    else h = trace(map, e.x, e.y, e.z, e.x, e.y, e.z - 4096);
    return h && !h.sky ? find(h, true) : 0;
  }
  const even = (v) => Math.min(250, Math.max(8, 2 * Math.round(v / 2)));
  /** lays what find() found. Places go to whole units, so a splat's pixels sit on the texture's */
  function lay(size, tint, kind, grow) {
    o.size = size; o.tint = tint | 0; o.kind = kind; o.grow = grow; o.time = now; o.seed = r.int(SEEDS); o.turn = 0; o.flat = false; o.a = Math.round(o.a); o.b = Math.round(o.b);
    return surf.lay(o, most);
  }
  function later(t, x, y, z, vx, vy, size, tint) { for (let i = 0; i < WAITING; i++) if (wait[i].at < 0) { const w = wait[i]; w.at = now + t; w.x = x; w.y = y; w.z = z; w.vx = vx; w.vy = vy; w.size = size; w.tint = tint; waiting++; return; } }

  function land(e) {
    if (e.kind === 'friend' || e.kind === 'player') return; const at = find(e); if (!at) { stats.missed++; return; }
    const tint = e.tint | 0, want = e.size || 24, size = even(want * BIG * r.range(0.9, 1.14)), nx = e.nx || 0, ny = e.ny || 0, nz = e.nz || 0;
    if (at === 2) { for (let i = 0; i < 4; i++) throwDrop(e.x + nx * 2, e.y + ny * 2, e.z, nx * 50 + r.range(-40, 40), ny * 50 + r.range(-40, 40), r.range(-40, 90), r.range(8, 16), tint); return; }      // on bars: it dribbles down in front
    stats.lands++; const type = o.type, sec = o.s, x = e.x, y = e.y;
    if (type === WALL) { const grow = r.range(2.2, 4.6); if (lay(size, tint, 1, grow)) ends(size, tint, grow); }
    else if (type === FLOOR) lay(size, tint, 2, r.range(0.8, 2.2));
    else if (lay(size, tint, 0, 1)) for (let i = 0, n = 3 + Math.round(size / 16); i < n; i++) { const a = r.range(0, 6.283), d = size * 0.26 * Math.sqrt(r()), px = x + Math.cos(a) * d, py = y + Math.sin(a) * d; if (sectorAt(map, px, py) === sec) later(0.3 + 5 * r() * r(), px, py, NaN, 0, 0, r.range(7, 13), tint); }
    // some of it always flies off again
    if (drops.length < ALIVE * 0.6) for (let i = 0, n = 2 + Math.min(8, Math.round(want / 14)); i < n; i++) { const v = r.range(60, 190); throwDrop(x + nx * 2, y + ny * 2, e.z + nz * 2, nx * v + r.range(-130, 130), ny * v + r.range(-130, 130), nz * v + r.range(-20, 170), r.range(6, 13), tint); }
  }
  /** where the drips of the splat just laid run out of wall they let go: a drop that makes a little pool at the foot, or falls from a door's edge */
  function ends(size, tint, grow) {
    for (let i = 0, n = dripCount(o.seed); i < n; i++) {
      drip(o.seed, i, D);
      for (let k = 0; k < surf.n; k++) {
        const p = surf.pieces[k]; if (!p.runs || !p.tris) continue; const s = (D.u - p.ox) / p.ax, v = p.oy + p.by * p.b; if (s < 0 || s > p.l.len || v >= dripTop || v <= D.end) continue;
        const sg = p.side ? -1 : 1, l = p.l; later(grow * dripWhen((dripTop - v) / (dripTop - D.end)), l.x1 + l.dx / l.len * s + l.nx * sg * 3, l.y1 + l.dy / l.len * s + l.ny * sg * 3, p.b + (p.b > p.s.floor + 1 ? -1 : 1), 0, 0, clamp(size * (0.14 + D.w * 2.5), 7, 30), tint); break;
      }
    }
  }

  // ---- droplets
  function throwDrop(x, y, z, vx, vy, vz, size, tint) {
    if (drops.length >= ALIVE) { let k = 0; for (let i = 1; i < drops.length; i++) if (drops[i].age > drops[k].age) k = i; const d = drops[k], s = sectorAt(map, d.x, d.y); if (s && s.ftex !== 'sky') { o.type = FLOOR; o.l = null; o.s = s; o.a = d.x; o.b = d.y; small(d); } away(k); }
    const d = spare.pop() || { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, size: 0, tint: 0, splat: 0, age: 0 }; d.x = x; d.y = y; d.z = z; d.vx = vx; d.vy = vy; d.vz = vz; d.size = Math.max(2, size * 0.36); d.tint = tint; d.splat = size; d.age = 0; drops.push(d); stats.droplets++;
  }
  const away = (i) => { spare.push(drops[i]); drops[i] = drops[drops.length - 1]; drops.pop(); };
  /** a droplet has landed on what is in o. On poop of its own colour it would not show: then it is swallowed */
  function small(d) {
    const top = surf.topAt(o); if (top >= 0 && store.tint[top] === d.tint && store.size[top] >= d.splat) { stats.skipped++; return; }
    const size = even(d.splat * 1.6); if (o.type === WALL) lay(size, d.tint, size >= 18 && r() < 0.5 ? 1 : 0, r.range(1.5, 3)); else lay(size, d.tint, o.type === FLOOR && size > 20 ? 2 : 0, 1);
  }
  function spray(e) {
    stats.sprays++; const n = Math.min(ALIVE, Math.round(e.amount || 6)), vx = e.vx || 0, vy = e.vy || 0, vz = e.vz || 0, v = Math.hypot(vx, vy, vz), wide = v * 0.38 + 70;
    for (let i = 0; i < n; i++) { const a = r.range(0, 6.283), h = r.range(-1, 1), q = Math.sqrt(1 - h * h) * wide * Math.sqrt(r()), k = r.range(0.45, 1.2), b = r(); throwDrop(e.x, e.y, e.z, vx * k + Math.cos(a) * q, vy * k + Math.sin(a) * q, vz * k + h * wide * 0.8 + 50, 6 + 12 * b * b, e.tint | 0); }
  }
  function fly(dt) {
    for (let i = drops.length - 1; i >= 0; i--) {
      const d = drops[i]; d.age += dt; const x = d.x + d.vx * dt, y = d.y + d.vy * dt, z = d.z + d.vz * dt - GRAVITY * dt * dt / 2; d.vz = Math.max(-1400, d.vz - GRAVITY * dt);
      const h = trace(map, d.x, d.y, d.z, x, y, z); if (!h) { d.x = x; d.y = y; d.z = z; if (d.age > 8) away(i); continue; }
      const at = h.sky || (h.kind === 'wall' && !h.line) ? 0 : find(h, true);
      if (at === 2 && d.age < 6) { d.x = h.x + h.nx; d.y = h.y + h.ny; d.z = h.z; d.vx = h.nx * 15; d.vy = h.ny * 15; if (!sectorAt(map, d.x, d.y)) away(i); continue; }
      if (at === 1) small(d); away(i);
    }
  }

  // ---- Kengo's feet: through fresh poop, then prints that wear off
  function walk(p, feet) {
    if (!p || p.x === undefined) return; if (!feet.on) { feet.on = true; feet.x = p.x; feet.y = p.y; return; }
    const dx = p.x - feet.x, dy = p.y - feet.y, d = Math.hypot(dx, dy); if (d < STRIDE) return; feet.x = p.x; feet.y = p.y; if (d > STRIDE * 3) { feet.left = 0; return; }      // teleported
    const s = sectorAt(map, p.x, p.y); if (!s || s.ftex === 'sky' || Math.abs((p.z || 0) - s.floor) > 2) return;
    o.type = FLOOR; o.l = null; o.s = s; o.a = p.x; o.b = p.y; const top = surf.topAt(o);
    if (s.ftex === 'muck') { feet.left = PRINTS; feet.tint = 0; return; }
    if (top >= 0 && store.size[top] >= 30) { if (now - store.born[top] < 15) { feet.left = PRINTS; feet.tint = store.tint[top]; } return; }
    if (feet.left <= 0) return; const k = feet.left-- / PRINTS, nx = dx / d, ny = dy / d; feet.foot = -feet.foot;
    o.a = p.x - ny * 7 * feet.foot; o.b = p.y + nx * 7 * feet.foot; o.s = sectorAt(map, o.a, o.b); if (!o.s || Math.abs(o.s.floor - s.floor) > 0.01) return;
    o.size = 24; o.tint = feet.tint; o.kind = 3; o.grow = k; o.time = now; o.seed = r.int(SEEDS); o.turn = Math.atan2(ny, nx) - Math.PI / 2; o.flat = true; if (surf.lay(o, most)) stats.prints++;
  }

  const out = {
    verts: store.verts, drops, stats,
    get count() { return store.count; }, get dirty() { return store.dirty; }, clean() { store.dirty = null; },
    handle(events, g) {
      if (g) { game = g; if (g.time > now) now = g.time; }
      for (let i = 0; i < events.length; i++) { const e = events[i]; if (e.type === 'land') land(e); else if (e.type === 'spray') spray(e); else if (e.type === 'teleport') for (const f of pair) f.on = false; }
    },
    step(dt, time) {
      now = time === undefined ? now + dt : time;
      if (waiting) for (let i = 0; i < WAITING; i++) { const w = wait[i]; if (w.at < 0 || w.at > now) continue; w.at = -1; waiting--; let z = w.z; if (z !== z) { const s = sectorAt(map, w.x, w.y); if (!s) continue; z = s.ceil - 1; } throwDrop(w.x, w.y, z, w.vx, w.vy, 0, w.size, w.tint); }
      if (drops.length) fly(dt); if (game && game.players) game.players.forEach((p, i) => walk(p, pair[i])); else walk(game && game.player, pair[0]);
    },
    clear() { store.clear(); while (drops.length) spare.push(drops.pop()); for (const w of wait) w.at = -1; waiting = 0; for (const f of pair) { f.on = false; f.left = 0; } },
  };
  return out;
}
