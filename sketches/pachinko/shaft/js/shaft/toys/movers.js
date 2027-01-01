// Movers: things that go round, to and fro, up and down, and the target you can only get into off the wall. ./index.js says what a kind is; CONTRACT.md 7.4 what was asked for;
// dev/r8-movers.md how a level uses them, with every option. Three kinds, one machine: each has RIDERS (a cup, a bumper, a plate, a ledge, a pocket) and a track they are on.
//   wheel    a hub with 2 to 5 cups on its rim. A ball that comes down on a cup is held, pays, and drops out of the bottom: into the cup of a wheel below, if there is one
//   rail     a line there and back, a closed line or a circle, with one or more riders on it
//   pocket   a hole in the side of a solid block, its mouth to the wall. Straight up from a flipper you hit the block; off the spring pad on the wall you go in
// Where a rider is depends on the toy's own clock and on nothing else, and the clock only runs while the toy is stepped. So the same seed and the same presses give the same game, and the aiming dots can ask
// where a cup WILL be (blocked, t seconds ahead).
import { CAT } from '../sim.js';
import { XL, XR, topOf } from '../layout.js';
import { INK, clamp, lerp, shade, segD } from '../ink.js';

const TAU = Math.PI * 2, CUP = 38, BLOCK = 46, MOUTH = 36, SKY = 0x9cc8f0, OPENS = 0.36;      // OPENS: how far round from straight above a cup still takes a ball (a cosine: 69 degrees either way)
const IN = 0.10, OUT = 0.14;      // seconds: into the cup, and out through the bottom
const own = (y, n) => (y < topOf(0) ? y + topOf(n) : y);      // numbers the kit word `toy` does not move (circle, rail, pad) are the table's own
const ends = { pocket: [BLOCK + 2, 84], cup: [CUP + 6, CUP + 10], ledge: [70, 40] };

/* ------------------------------------------------------------ tracks: where a thing is after t seconds */
function track(d, n) {
  const sec = d.sec || 8, ph = d.phase || 0;
  if (d.circle) { const [x, y0, r] = d.circle, y = own(y0, n), s = d.dir || 1; return { loop: true, top: TAU * r / sec, box: [x - r, y - r, x + r, y + r], at: (t, q = 0) => { const a = TAU * (s * t / sec + ph + q); return [x + Math.cos(a) * r, y + Math.sin(a) * r]; }, circle: [x, y, r] }; }
  const p = d.path.map(([x, y]) => [x, own(y, n)]), a = p[0], z = p.at(-1), loop = !!d.closed || p.length > 2 && Math.hypot(a[0] - z[0], a[1] - z[1]) < 1; if (loop && Math.hypot(a[0] - z[0], a[1] - z[1]) > 1) p.push(a.slice());
  const at = [0]; for (let i = 1; i < p.length; i++) at.push(at[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1])); const len = at.at(-1);
  const spot = (s) => { let i = 1; while (i < p.length - 1 && s > at[i]) i++; const u = clamp((s - at[i - 1]) / (at[i] - at[i - 1] || 1), 0, 1); return [lerp(p[i - 1][0], p[i][0], u), lerp(p[i - 1][1], p[i][1], u)]; };
  // there and back: several riders keep their distance (q is in units of length then), so they never run into each other
  return { loop, p, len, top: loop ? len / sec : Math.PI * len / sec, box: [Math.min(...p.map((v) => v[0])), Math.min(...p.map((v) => v[1])), Math.max(...p.map((v) => v[0])), Math.max(...p.map((v) => v[1]))],
    at: loop ? (t, q = 0) => { const f = t / sec * (d.dir || 1) + ph + q; return spot((f - Math.floor(f)) * len); } : (t, q = 0, room = 0) => spot(q + (len - room) * (0.5 - 0.5 * Math.cos(TAU * (t / sec + ph)))) };
}

/* ------------------------------------------------------------ riders */
/** one rider: its body, and what it knows. o: what the level says about it */
function rider(sim, toy, i, kind, o, moves) {
  const s = { i, kind, toy, x: 0, y: 0, vx: 0, vy: 0, a: 0, lit: 0, rung: 0, off: 0, has: null, t: 0, taken: false, spat: 0 }, B = { type: moves ? 'kinematic' : 'static', friction: 0.12, restitution: 0.4, cat: CAT.KNOB, user: { toy, kind: 'toy', part: s, quiet: true } };
  if (kind === 'cup') { s.r = CUP; s.pay = o.pay ?? 100; s.hold = o.hold ?? 0.5; s.out = o.out || [0, 120]; s.def = { ...B, shape: 'circle', r: CUP }; }
  else if (kind === 'bumper') { s.r = o.r || 28; s.pay = o.points ?? 25; s.def = { ...B, shape: 'circle', r: s.r, restitution: 0.6 }; }
  else if (kind === 'plate') { s.w = o.up ? 16 : o.w || 56; s.h = o.up ? o.w || 56 : 16; s.r = 30; s.pay = o.pay ?? 100; s.def = { ...B, shape: 'box', w: s.w, h: s.h }; }
  else if (kind === 'ledge') { s.w = o.w || 124; s.h = 18; s.r = s.w / 2; s.pay = o.pay ?? 50; s.wait = Math.min(o.wait ?? 1.5, 1.9); s.to = o.to || 0; s.ride = 0; s.tip = 0; s.def = { ...B, shape: 'box', w: s.w, h: s.h, friction: 0.9, restitution: 0.05 }; }
  else if (kind === 'pocket') { s.side = o.side || (moves ? -1 : 0); s.r = BLOCK * 1.5; s.pay = o.pay ?? 300; s.hold = o.hold ?? 0.7; s.shut = 0; s.rest = o.rest ?? 3; }
  else throw new Error('movers: nothing called "' + kind + '" can ride');
  return s;
}
const add = (sim, s, x, y) => { s.x = x; s.y = y; s.b = sim.phys.addBody({ ...s.def, x, y }); };
/** how far a ball is into a thing (negative: clear of it) */
function into(s, b, r) { if (s.kind === 'cup' || s.kind === 'bumper') return s.r + r - Math.hypot(b.x - s.x, b.y - s.y); const w = s.kind === 'pocket' ? BLOCK : s.w / 2, h = s.kind === 'pocket' ? BLOCK : s.h / 2, c = Math.cos(s.a), n = Math.sin(s.a), dx = b.x - s.x, dy = b.y - s.y, u = Math.abs(dx * c + dy * n) - w, v = Math.abs(dy * c - dx * n) - h; return u < 0 && v < 0 ? r + Math.min(-u, -v) : r - Math.hypot(Math.max(0, u), Math.max(0, v)); }

/** A rider moves on: to where the clock says, by its speed, so it carries and pushes what it touches */
function move(sim, s, x, y, dt) {
  s.vx = (x - s.x) / dt; s.vy = (y - s.y) / dt; s.x = x; s.y = y; if (s.lit > 0) s.lit -= dt * 2.4; if (s.spat > 0) s.spat -= dt * 3; if (s.shut > 0) s.shut -= dt;
  if (s.kind === 'ledge') { const goal = s.tip > 0 ? s.way * 0.62 : 0; if (s.tip > 0) s.tip -= dt; if (s.on > 0) s.on -= dt; else if (s.tip <= 0) s.ride = 0; s.a += clamp(goal - s.a, -3.4 * dt, 3.4 * dt); }
  if (s.b && s.b.type === 'kinematic') sim.drive(s.b, x, y, s.a);
  if (s.off > 0 && (s.off -= dt) <= 0 && s.b) { if (sim.balls.some((q) => into(s, q.b, q.r) > 1)) s.off = 0.1; else s.b.mask = 0xffff; }      // it gave way: solid again when nothing is in it
}
/** What a thing does with the ball it has: in, a moment, out. Always the same way */
function keep(sim, s, dt) {
  const q = s.has; if (!q) return; if (q.mode !== 'held' || q.by !== s.toy) { s.has = null; return; }      // taken away from it (the simulator, or another ball's end)
  const b = q.b, R = s.kind === 'cup', was = s.t; s.t += dt; const u = clamp(s.t / IN, 0, 1), e = u * (2 - u), dx = R ? 0 : s.side * 8, dy = R ? -2 : 4; let x = s.x + dx, y = s.y + dy; b.a += 4 * dt; q.vis = 1 - (R ? 0.14 : 0.25) * e; q.layer = 1;
  if (u < 1) { x = lerp(s.from[0] + s.x, x, e); y = lerp(s.from[1] + s.y, y, e); }
  const out = R ? [0, CUP + q.r + 3] : [s.side * (BLOCK + q.r + 3), 0], k = clamp((s.t - s.hold) / OUT, 0, 1); if (k > 0) { x = lerp(x, s.x + out[0], k); y = lerp(y, s.y + out[1], k); q.vis = lerp(q.vis, 1, k); }
  b.x = x; b.y = y; if (was < s.hold && s.t >= s.hold) { s.spat = 1; if (!R) s.shut = s.rest; sim.emit(R ? 'mv-ring-out' : 'mv-nook-out', s.x, s.y, { side: s.side || 0 }); }
  if (k >= 1) { s.has = null; sim.release(q, ...(R ? s.out : s.toy.out)); }
}
function take(sim, s, q) { s.has = q; s.t = 0; s.from = [q.b.x - s.x, q.b.y - s.y]; s.lit = 1; sim.seize(q, s.toy); }

/** Every step, for every ball: does it come down into a cup, in by a mouth, lie on a ledge; is anything being squeezed? */
function near(sim, toy, q) {
  const b = q.b; for (const s of toy.riders) {
    if (!s.b || s.off > 0) continue; const dx = b.x - s.x, dy = b.y - s.y, rvx = b.vx - s.vx, rvy = b.vy - s.vy;
    if (s.kind === 'cup' && !s.has) { const d = Math.hypot(dx, dy); if (d < CUP + q.r + 8 && dy < -OPENS * d && rvy > 0) { caught(sim, toy, s, q); return; } }
    else if (s.kind === 'pocket' && !s.has && s.shut <= 0) { const g = dx * s.side - BLOCK - q.r; if (g < 62 && g > -12 && Math.abs(dy) < MOUTH && rvx * s.side < -30) { take(sim, s, q); q.nooks = (q.nooks || 0) + 1; sim.good(s.pay, s.x, s.y, 'nook', q); sim.emit('mv-nook', s.x, s.y, { id: toy.id, side: s.side, banked: sim.t - (q.padT ?? -9) < 1.5 }); return; } }
    else if (s.kind === 'ledge' && s.tip <= 0 && Math.abs(dx) < s.w / 2 && dy < 0 && dy > -(q.r + s.h / 2 + 7) && rvy > -60) { s.on = 0.12; s.ride += sim.dt || toy.dt; if (s.ride > s.wait) { s.tip = 0.9; s.way = s.to || (Math.abs(s.vx) > 8 ? Math.sign(s.vx) : dx < 0 ? -1 : 1); s.lit = 1; sim.good(s.pay, s.x, s.y - 30, 'ride', q); sim.emit('mv-tip', s.x, s.y, { way: s.way }); } }
    if (toy.moves && into(s, b, q.def.w ? q.def.w / 2 : q.r) > 6) { s.off = 0.35; s.b.mask = 0; sim.emit('mv-give', s.x, s.y); }      // pressed against something: it lets the ball through rather than crush it
  }
}
/** Into a cup. A cup that is lit already pays a quarter; when all of a toy's cups are lit they pay together, go out, and can be had again */
function caught(sim, toy, s, q) {
  const fresh = !s.taken; take(sim, s, q); s.taken = true; q.rings = (q.rings || 0) + 1; sim.good(fresh ? s.pay : Math.round(s.pay / 4), s.x, s.y, 'ring', q); const C = toy.riders, n = C.filter((c) => c.taken).length; sim.emit('mv-ring', s.x, s.y, { id: toy.id, n, of: C.length, fresh });
  if (C.length > 1 && n === C.length) { sim.good(toy.bonus, toy.x ?? s.x, toy.y ?? s.y, 'wheel', q); toy.party = 1.6; for (const c of C) c.taken = false; sim.emit('mv-full', toy.x ?? s.x, toy.y ?? s.y, { id: toy.id, name: toy.name }); }
}
/** A ball touches a rider: what is no target is a bumper */
function bump(sim, toy, q, h) {
  const s = h.part, b = q.b; if (s === 'roof') return; if (s === 'pad') { if (h.began && Math.abs(h.nx) > 0.6 && !(toy.riders[0].shut > 0)) {      /* with the lid shut the pad is dead: it would juggle a big one in the gap */
    const w = Math.sign(h.nx), m = toy.riders[0], up = b.y - m.y, room = Math.max(20, Math.abs(m.x - b.x) - BLOCK - q.r), T = clamp(0.1 + up / 560, 0.1, 0.4); b.vx = w * clamp(room / T, 50, toy.pad.push); b.vy = up > 0 ? -Math.sqrt(2 * 940 * (up + 14)) : Math.min(b.vy * 0.5, 60);      /* it throws up along the wall, as high as the mouth */ q.padT = sim.t; toy.pad.lit = 1; sim.emit('mv-pad', h.x, h.y); } return; }
  const push = (v) => { const vn = (b.vx - s.vx) * h.nx + (b.vy - s.vy) * h.ny; if (vn < v) { b.vx += h.nx * (v - vn); b.vy += h.ny * (v - vn); } };
  if (s.kind === 'plate') { if (!s.b) return; sim.phys.removeBody(s.b); s.b = null; s.taken = true; push(120); q.plates = (q.plates || 0) + 1; sim.good(s.pay, s.x, s.y, 'plate', q); sim.emit('mv-plate', s.x, s.y); if (toy.riders.length > 1 && toy.riders.every((p) => p.taken)) { toy.party = 1.6; sim.good(toy.bonus, s.x, s.y - 30, 'plates', q); sim.emit('mv-full', s.x, s.y, { id: toy.id, name: toy.name }); } return; }
  if (!h.began) return; if (s.kind === 'ledge') { if (h.speed > 60) sim.emit('mv-knock', h.x, h.y, { speed: h.speed, nx: h.nx, ny: h.ny }); return; }
  if (s.kind === 'pocket') { s.knock = sim.t; if (Math.abs(h.nx) < 0.4) b.vx += (b.x < s.x ? -1 : 1) * 40; sim.emit('mv-knock', h.x, h.y, { speed: h.speed, nx: h.nx, ny: h.ny }); return; }
  const loud = s.lit <= 0.2; if (loud && s.rung < 4) { if (s.kind === 'bumper') q.bumps = (q.bumps || 0) + 1; if (s.kind === 'bumper' && sim.L.runs) sim.good(s.pay, s.x, s.y, 'bumper', q); else sim.add(s.kind === 'cup' ? 10 : s.pay, s.x, s.y, 'bumper'); } if (loud) { s.rung++; sim.emit('mv-bump', s.x, s.y, { n: s.rung }); } s.lit = Math.max(s.lit, s.kind === 'cup' ? 0.6 : 1);
  if (Math.abs(h.nx) < 0.1) b.vx += (dxOf(b, s) < 0 ? -1 : 1) * 30; push(s.rung > 4 ? 110 : 190 + s.r * (s.kind === 'cup' ? 0.6 : 1.6));
}
const dxOf = (b, s) => b.x - s.x;

/** Would a ball of radius r at (x, y), t seconds from now, touch it? Remembers what it was: the game lights the cup a flip would find */
const EYE = { on: false, hit: null, at: -1 };
function touches(sim, toy, x, y, r, t) {
  for (let i = 0; i < toy.riders.length; i++) { const s = toy.riders[i]; if (!s.b) continue; const [cx, cy] = toy.moves ? toy.spot(toy.clock + t, i) : [s.x, s.y];
    let hit; if (s.r && (s.kind === 'cup' || s.kind === 'bumper')) hit = Math.hypot(x - cx, y - cy) < r + s.r; else { const w = s.kind === 'pocket' ? BLOCK : s.w / 2, h = s.kind === 'pocket' ? BLOCK : s.h / 2; hit = Math.hypot(Math.max(0, Math.abs(x - cx) - w), Math.max(0, Math.abs(y - cy) - h)) < r; }
    if (hit) { toy.saw = { s, t, good: s.kind === 'cup' ? y - cy < -OPENS * Math.hypot(x - cx, y - cy) : s.kind === 'plate' || s.kind === 'ledge' && y < cy }; if (EYE.on) EYE.hit = toy.saw; return true; } }
  const p = toy.pad; if (p && Math.abs(x - p.x) < r + 8 && Math.abs(y - p.y) < r + p.h / 2) { toy.saw = { s: p, t, good: true }; if (EYE.on) EYE.hit = toy.saw; return true; }
  if (toy.roof && segD(x, y, ...toy.roof) < r + 9) return true; return false;
}

/* ------------------------------------------------------------ what every kind does */
function go(sim, toy, dt) {
  toy.dt = dt; const q = sim.poo; if (toy.party > 0) toy.party -= dt; if (toy.pad && toy.pad.lit > 0) toy.pad.lit -= dt * 2.4;
  // The simulator stops stepping a toy when the poo has gone on to the next table; a kinematic body would then drift on at its last speed for ever. So it stands still from just before
  if (toy.moves && q && q.alive && q.mode === 'ride' && q.ride.to > toy.table && (q.b.y > topOf(toy.table + 1) - 150 || q.ride.len - q.s < q.v * dt * 3 + 6)) { halt(toy); return; }
  toy.clock += dt; for (const s of toy.riders) { const [x, y] = toy.moves ? toy.spot(toy.clock, s.i) : [s.x, s.y]; move(sim, s, x, y, dt); keep(sim, s, dt); } if (toy.hub) [toy.x, toy.y] = toy.hub(toy.clock);
}
const halt = (toy) => { for (const s of toy.riders) if (s.b) s.b.vx = s.b.vy = s.b.av = 0; };
function afresh(sim, toy) {      // before every poo: plates up again, cups dark. Things stay where they are on their way
  for (const s of toy.riders) { s.taken = false; s.rung = 0; s.has = null; s.shut = 0; s.lit = 0; s.off = 0; if (s.kind === 'ledge') s.ride = s.tip = s.on = 0; if (!s.b && s.def) add(sim, s, s.x, s.y); if (s.b) s.b.mask = 0xffff; } toy.party = 0; if (toy.moves) halt(toy);
}
const frame = (toy, t, m) => { const b = t.box; toy.box = [b[0] - m[0], b[1] - m[1], b[2] + m[0], b[3] + m[1]]; };
const BASE = { reset: afresh, step: go, touch: bump, after: near, blocked: touches };

/** The block a pocket is in; roofed: its top goes on as the roof over the gap */
function block(sim, s, roofed, moves) { const k = BLOCK, p = roofed ? [[-k, k], [-k, -k - 4], [k, -k - 34], [k, k]] : [[-k, k], [-k, -k], [0, -k - 22], [k, -k], [k, k]]; s.def = { shape: 'poly', pts: s.side > 0 ? p : p.map(([x, y]) => [-x, y]).reverse(), type: moves ? 'kinematic' : 'static', friction: 0.1, restitution: 0.25, cat: CAT.KNOB, user: { toy: s.toy, kind: 'toy', part: s, quiet: true } }; s.roofed = roofed; }
/** The spring pad on the wall across from the mouth, and the roof that keeps what falls out of the gap */
function gap(sim, toy, d, s, box) {
  const wall = s.side > 0 ? XR : XL, face = (s.side > 0 ? box[2] : box[0]) + s.side * BLOCK, g = Math.abs(wall - face), fixed = { type: 'static', friction: 0.1, restitution: 0.2, cat: CAT.KNOB };
  if (d.pad !== false && (g < 260 || d.pad)) { const o = d.pad || {}, y0 = o.y0 != null ? own(o.y0, d.table) : box[1] + 4, y1 = o.y1 != null ? own(o.y1, d.table) : box[3] + 150; toy.pad = { kind: 'pad', x: wall - s.side * 7, y: (y0 + y1) / 2, h: y1 - y0, push: o.push || 330, lit: 0 }; sim.phys.addBody({ ...fixed, shape: 'box', w: 16, h: y1 - y0, x: toy.pad.x, y: toy.pad.y, user: { toy, kind: 'toy', part: 'pad', quiet: true } }); toy.box = [Math.min(toy.box[0], toy.pad.x - 12), Math.min(toy.box[1], y0 - 10), Math.max(toy.box[2], toy.pad.x + 12), Math.max(toy.box[3], y1 + 10)]; }
  if (s.roofed) { const a = [s.x - s.side * BLOCK, s.y - BLOCK - 12], z = [wall, a[1] - 0.32 * Math.abs(wall - a[0])]; toy.roof = [a, z]; sim.phys.addBody({ ...fixed, shape: 'box', w: Math.hypot(z[0] - a[0], z[1] - a[1]) + 12, h: 18, x: (a[0] + z[0]) / 2, y: (a[1] + z[1]) / 2, a: Math.atan2(z[1] - a[1], z[0] - a[0]), user: { toy, kind: 'toy', part: 'roof' } }); toy.box[1] = Math.min(toy.box[1], z[1] - 16); toy.box[0] = Math.min(toy.box[0], z[0]); toy.box[2] = Math.max(toy.box[2], z[0]); }
}

/** how long a ball falls from a cup to the same cup of a wheel D lower: what the lower one must lag behind */
export function fallTime(D, hold = 0.5, r = 24) { let v = 120, y = 0, t = 0; const h = 1 / 240, far = D - 2 * (CUP + r) + 2; while (y < far && t < 3) { v += 940 * h; if (v > 730) v = 730; y += v * h; t += h; } return t; }
export const turn = (n) => Math.max(86, Math.ceil(76 / Math.sin(Math.PI / n)));      // the smallest wheel for n cups with room for any poo between two of them

export const KINDS = {
  /** { x, y, n (3), r, sec (9 a turn), dir (1 | -1), phase (0 .. 1, else by luck), pay (100), bonus (500), hold (0.5), id, name, after: '<id of the wheel above>', rail: { path | circle, sec } } */
  wheel: { ...BASE,
    make(sim, d) {
      const up = d.after && sim.toys.find((o) => o.id === d.after), n = clamp(d.n || 3, 2, 5), toy = { id: d.id, name: d.name, moves: true, n, r: d.r || (up ? up.r : turn(n)), sec: d.sec || (up ? up.sec : 9), dir: d.dir || (up ? up.dir : 1), bonus: d.bonus ?? 500, clock: 0, party: 0, riders: [] };
      if (d.after && !up) throw new Error(`movers: wheel "${d.id}" comes after "${d.after}", which is not in the list before it`);
      // `after`: a cup of this wheel is under the ball that a cup of the other lets go, when it gets there
      const tr = d.rail && track(d.rail, d.table), w = toy.dir / toy.sec; toy.phase = up ? up.phase - w * fallTime(d.y - up.y0) : d.phase ?? sim.rnd(); toy.y0 = d.y; toy.hub = (t) => (tr ? tr.at(t) : [d.x, d.y]); [toy.x, toy.y] = toy.hub(0); toy.track = tr;
      toy.spot = (t, i) => { const [x, y] = toy.hub(t), a = TAU * (toy.phase + w * t + i / n); return [x + Math.cos(a) * toy.r, y + Math.sin(a) * toy.r]; };
      for (let i = 0; i < n; i++) { const s = rider(sim, toy, i, 'cup', d, true); add(sim, s, ...toy.spot(0, i)); toy.riders.push(s); } const b = tr ? tr.box : [d.x, d.y, d.x, d.y]; frame(toy, { box: b }, [toy.r + CUP + 10, toy.r + CUP + 12]); return toy;
    },
    draw(X, toy, t, world) {
      const on = look(world), glad = toy.party > 0; X.u = true; if (toy.track) rails(X, toy.track);
      for (const s of toy.riders) X.band(toy.x, toy.y, s.x, s.y - 4, 15, shade(INK.wood, 0.8), 0); X.pip(toy.x, toy.y, 27, INK.dark, 0); X.pip(toy.x, toy.y, 22, INK.wood, 0);
      for (let i = 0; i < toy.n; i++) { const a = TAU * (toy.clock * toy.dir / toy.sec + toy.phase + i / toy.n), l = glad ? Math.floor(t * 14) % toy.n === i : toy.riders[i].taken; X.pip(toy.x + Math.cos(a) * 12, toy.y + Math.sin(a) * 12, 5.5, l ? 0xfffbe0 : INK.lampOff, 0); }      // on the hub: a lamp for every cup, lit when it has been had
      X.u = false; for (const s of toy.riders) cup(X, s, t, on, glad);
    } },

  /** { path: [[x, y] ...] (closed: true) | circle: [x, y, r], sec (8 a lap), dir, phase, carry: 'bumper' | 'plate' | 'cup' | 'ledge' | 'pocket', n (1), gap, and what the rider takes: r, points, w, up, pay, hold, wait, to, side; bonus (300) for all of several } */
  rail: { ...BASE,
    make(sim, d) {
      const kind = d.carry || 'bumper', n = d.n || 1, tr = track({ ...d, phase: d.phase ?? sim.rnd() }, d.table), toy = { id: d.id, name: d.name, moves: true, clock: 0, party: 0, bonus: d.bonus ?? 300, track: tr, riders: [], out: d.out || [0, 0] }, half = kind === 'ledge' ? (d.w || 124) / 2 : kind === 'pocket' ? BLOCK : kind === 'plate' ? 28 : kind === 'cup' ? CUP : d.r || 28, step = d.gap || half * 2 + 84, room = step * (n - 1);
      toy.spot = tr.loop ? (t, i) => tr.at(t, i / n) : (t, i) => tr.at(t, i * step, room); if (!tr.loop && room > tr.len * 0.8) throw new Error(`movers: ${n} riders do not fit on a rail of ${Math.round(tr.len)}`);
      const m = ends[kind] || [half + 10, half + 10]; frame(toy, tr, m);
      for (let i = 0; i < n; i++) { const s = rider(sim, toy, i, kind, d, true); if (kind === 'pocket') { block(sim, s, false, true); toy.out = d.out || [s.side * 230, -40]; if (!i) gap(sim, toy, { ...d, pad: d.pad ?? false }, s, tr.box); } add(sim, s, ...toy.spot(0, i)); toy.riders.push(s); } return toy;
    },
    draw(X, toy, t, world) { const on = look(world); X.u = true; rails(X, toy.track); X.u = false; for (const s of toy.riders) DRAW[s.kind](X, s, t, on, toy.party > 0); if (toy.pad) pad(X, toy, on); } },

  /** { x, y, side (-1: the mouth to the left wall, 1: to the right; else the nearer one), roof (true), pad: { y0, y1, push } | false, pay (300), hold (0.7), rest (3: seconds its lid stays shut), out: [vx, vy] } */
  pocket: { ...BASE,
    make(sim, d) {
      const side = d.side || (d.x < (XL + XR) / 2 ? -1 : 1), toy = { id: d.id, name: d.name, moves: false, clock: 0, party: 0, riders: [], out: d.out || [side * 120, 60], spot: null }, s = rider(sim, toy, 0, 'pocket', { ...d, side }, false), roofed = d.roof !== false && Math.abs((side > 0 ? XR : XL) - d.x) < 300;
      block(sim, s, roofed, false); add(sim, s, d.x, d.y); toy.riders.push(s); const at = [d.x, d.y, d.x, d.y]; frame(toy, { box: at }, [BLOCK + 6, BLOCK + 40]); gap(sim, toy, d, s, at); return toy;
    },
    draw(X, toy, t, world) { const on = look(world), s = toy.riders[0]; if (toy.roof) { const [a, z] = toy.roof; X.band(a[0], a[1], z[0], z[1], 20, shade(INK.violet, 0.8), 1); } if (toy.pad) pad(X, toy, on); DRAW.pocket(X, s, t, on); } },
};

/* ------------------------------------------------------------ what it looks like */
/** What would a flip at this very moment meet first, as far ahead as it takes (the dots themselves stop earlier)? Once a picture, and only while the poo lies on a flipper */
const LINE = [];
function look(world) {
  if (EYE.at === world.time && EYE.w === world) return EYE.hit; EYE.at = world.time; EYE.w = world; EYE.hit = null; if (!world.dots || !world.aimed) return null; const S = world.sim; let p = null, q = null; for (const o of S.balls) { const f = S.under(o); if (f && !f.on) { p = f; q = o; break; } } if (!p) return null;      // the same ball as the dots go by
  EYE.on = true; try { const r = S.shot(p, LINE, 300, q); const o = EYE.hit; if (!r || r.exit) EYE.hit = null; else if (o && o.s.kind === 'cup' && !(r.n > 3 && LINE[r.n - 1] > LINE[r.n - 3])) o.good = false; }      /* only what comes down goes in */ finally { EYE.on = false; } return EYE.hit;
}
function rails(X, tr) {
  const c = INK.dark; if (tr.circle) { const [x, y, r] = tr.circle, n = 20; for (let i = 0; i < n; i++) { const a = i / n * TAU, b = (i + 1) / n * TAU; X.band(x + Math.cos(a) * r, y + Math.sin(a) * r, x + Math.cos(b) * r, y + Math.sin(b) * r, 8, c, 0, 0.55); } return; }
  for (let i = 1; i < tr.p.length; i++) X.band(...tr.p[i - 1], ...tr.p[i], 9, c, 0, 0.55); if (!tr.loop) for (const e of [tr.p[0], tr.p.at(-1)]) X.pip(...e, 9, INK.lampOff, 0);
}
/** A cup: a bucket with a wide open top; its bottom is two flaps. Lit when it has been had, and ringed with light while a flip now would land in it */
function cup(X, s, t, on, glad) {
  const g = 1 + 0.10 * Math.max(0, s.lit) * Math.sin(t * 38), aim = on && on.s === s && on.good, x = s.x, y = s.y, B = (a, b, c, d, w, k, l = 1) => X.band(x + a * g, y + b * g, x + c * g, y + d * g, w, k, l), c = s.taken || glad ? 0xffd9a0 : INK.blue, rim = aim ? 0xfffbe0 : s.taken || glad ? 0xfff0a0 : SKY, L = s.has ? 3 : 1, o = s.has ? clamp((s.t - s.hold) / OUT, 0, 1) : Math.max(0, s.spat);
  if (aim) X.pip(x, y - 4, 54 + 3 * Math.sin(t * 24), 0xfff0a0, 0, 0.5); B(0, -6, 0, 8, 54, INK.dark);      // the dark inside is a roll, not a ball: a ball shines like a bomb
  for (const d of [-1, 1]) { B(d * 33, -20, d * 27, 12, 17, c, L); const a = o * 1.3; B(d * 26, 14, d * (26 - 25 * Math.cos(a)), 14 + 14 * Math.cos(a) + 25 * Math.sin(a), 19, shade(c, 0.85), L); X.pip(x + d * 36 * g, y - 22 * g, aim ? 11 : 9.5, rim, L); }
}
function bumper(X, s, t) { const on = s.lit > 0.2, k = s.r * (1 + 0.16 * Math.max(0, s.lit) * Math.sin(t * 40)); X.pip(s.x, s.y, k, on ? 0xfff0a0 : INK.pin, 1); X.pip(s.x, s.y, k * 0.76, on ? 0xffffff : INK.teal, 1); X.pip(s.x, s.y, k * 0.42, on ? 0xfff0a0 : 0xd9a552, 1); }
function plate(X, s, t, on) { const u = s.w > s.h, h = (u ? s.w : s.h) / 2 - 7, k = s.taken ? 0.3 : 1, aim = on && on.s === s, B = (e, w, c, al) => X.band(s.x - (u ? e : 0), s.y - (u ? 0 : e), s.x + (u ? e : 0), s.y + (u ? 0 : e), w, c, 1, al); B(h, 25, aim ? 0xfff0a0 : INK.dark, s.taken ? 0.45 : 1); B(h * k, s.taken ? 8 : 16, s.taken ? INK.lampOff : INK.orange, 1); if (!s.taken) X.pip(s.x, s.y, 6, 0xfffaf0, 1); }
function ledge(X, s, t, on) { const c = Math.cos(s.a), n = Math.sin(s.a), h = s.w / 2 - 9, aim = on && on.s === s && on.good, k = s.ride / s.wait; X.band(s.x - c * h, s.y - n * h, s.x + c * h, s.y + n * h, 20, aim ? 0xfff0a0 : INK.green, 1); X.pip(s.x, s.y, 12, INK.dark, 1); for (let i = 0; i < 3; i++) { const u = (i - 1) * h * 0.62; X.pip(s.x + c * u, s.y + n * u, 5, k > (i + 0.5) / 3 || s.lit > 0 ? 0xfffbe0 : INK.slime, 1); } }
/** The pocket: a block with a ridge on top, a dark mouth in its side, and three lamps that run towards the mouth in front of it */
function pocket(X, s, t, on, glad) {
  const d = s.side, x = s.x, y = s.y, V = INK.violet, D = shade(V, 0.72), k = BLOCK, shut = s.shut > 0 && !s.has, L = s.has ? 3 : 1, lit = s.lit > 0 || s.has;
  X.band(x - d * 26, y - 24, x - d * 26, y + 24, 42, D, 1); X.band(x - 24, y - 33, x + 24, y - 33, 28, V, 1); X.band(x - 24, y + 32, x + 24, y + 32, 28, V, 1); if (!s.roofed) { X.band(x - 30, y - 42, x, y - 57, 18, V, 1); X.band(x + 30, y - 42, x, y - 57, 18, V, 1); } else X.band(x - d * 34, y - 50, x + d * 34, y - 62, 30, V, 1);
  X.band(x + d * 4, y, x + d * (k - 20), y, 54, INK.dark, 1); if (lit) X.band(x + d * 4, y, x + d * (k - 22), y, 40, 0xfff0a0, 1, 0.5);
  for (const e of [-1, 1]) X.pip(x + d * (k - 3), y + e * 32, 10, shut ? INK.lampOff : lit || glad ? 0xfffbe0 : SKY, L); if (s.has) X.band(x + d * 2, y + 29, x + d * (k - 8), y + 29, 14, V, 3); if (shut) X.band(x + d * (k - 4), y - 22, x + d * (k - 4), y + 22, 13, INK.lampOff, 1);
  X.u = true; for (let i = 0; i < 2; i++) { const a = x + d * (k + 22 + i * 24), go = !shut && Math.floor(t * 4) % 3 === 1 - i, c = shut ? INK.lampOff : go ? 0xfffbe0 : INK.lamp, al = shut ? 0.5 : go ? 1 : 0.7; X.band(a + d * 12, y - 14, a, y, 9, c, 1, al); X.band(a + d * 12, y + 14, a, y, 9, c, 1, al); } X.u = false;
}
/** The spring pad: green, with its coil showing, and bright while a flip now would meet it */
function pad(X, toy, on) { const p = toy.pad, h = p.h / 2 - 9, w = on && on.s === p, c = toy.riders[0].shut > 0 ? INK.lampOff : p.lit > 0 || w ? 0xfff0a0 : INK.slime, d = p.x < (XL + XR) / 2 ? 1 : -1, j = Math.max(0, p.lit) * 7 * d; X.band(p.x, p.y - h, p.x, p.y + h, 20, INK.green, 1); X.band(p.x + d * 5 + j, p.y - h + 4, p.x + d * 5 + j, p.y + h - 4, 9, c, 1); const n = Math.max(2, Math.round(p.h / 46)); for (let i = 0; i < n; i++) X.pip(p.x - d, p.y - h + 8 + (2 * h - 16) * i / (n - 1), 5, INK.dark, 1); }
const DRAW = { cup, bumper, plate, ledge, pocket };

/* ------------------------------------------------------------ what the game makes of it. world.emit(...): the nearest sounds there are; dev/r8-movers.md lists the ones to wish for */
const PUFF = ['puff.0', 'puff.1', 'puff.2'], stars = (X, x, y, n, v = 320) => X.burst(['star'], x, y, n, v, 0.7, 0.4, 0.1, 0, 500, 1);
export const HEAR = {
  'mv-ring'(w, e) { w.emit('pipe', e.x, e.y, { out: false }); w.emit('chain', e.x, e.y, { n: 2 + 2 * e.n }); stars(w.fxs, e.x, e.y - 20, 5); if (e.fresh && e.of > 1 && e.n < e.of) w.fxs.text(e.x, e.y - 84, `${e.n} of ${e.of}`, 'trick', 1); },
  'mv-ring-out'(w, e) { w.emit('plop', e.x, e.y, { toilet: 'potty', points: 0, bounces: 0 }); },
  'mv-full'(w, e) { w.emit('sweep', e.x, e.y); w.fxs.text(e.x, e.y - 100, e.name ? e.name + '!' : 'All of them!', 'big', 1.5); stars(w.fxs, e.x, e.y, 18, 460); w.fxs.shake = Math.max(w.fxs.shake, 4); if (e.id) w.lights.run(e.id, { how: 'run', times: 3 }); },
  'mv-nook'(w, e) { w.emit('pipe', e.x, e.y, { out: false }); w.emit('sweep', e.x, e.y); w.fxs.text(e.x, e.y - 100, 'Off the wall!', 'trick', 1.3); stars(w.fxs, e.x, e.y, 10, 380); if (e.id) w.lights.run(e.id, { how: 'run', times: 2 }); },
  'mv-nook-out'(w, e) { w.emit('spring', e.x, e.y); w.fxs.burst(PUFF, e.x + e.side * 50, e.y, 4, 160, 0.45, 0.35, 0.9, 0xffffff, 0, 3, 0.55); },
  'mv-pad'(w, e) { w.emit('spring', e.x, e.y); }, 'mv-tip'(w, e) { w.emit('switch', e.x, e.y, { on: e.way > 0 }); },
  'mv-plate'(w, e) { w.emit('bounce', e.x, e.y, { speed: 500, material: 'wood' }); w.emit('chain', e.x, e.y, { n: 3 }); w.fxs.burst(PUFF, e.x, e.y, 3, 140, 0.4, 0.3, 0.8, 0xffffff, 0, 3, 0.5); },
  'mv-bump'(w, e) { w.emit('chain', e.x, e.y, { n: Math.min(9, e.n) }); w.fxs.burst(['star'], e.x, e.y, 3, 280, 0.5, 0.32, 0.1, 0, 500, 1); },
  'mv-knock'(w, e) { if (e.speed > 60) w.emit('bounce', e.x, e.y, { speed: e.speed, material: 'wood' }); }, 'mv-give'() {},
};
