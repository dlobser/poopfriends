// The game around the shaft: whose turn it is, the slingshot, the camera, what is pressed, and what there is to draw. The shaft itself is js/shaft.
import { VIEW, ANIMALS, TOILETS } from '../core/catalog.js';
import { Sim, SCORE, NUDGE, setPace } from '../shaft/sim.js';
import { LAYOUT, PIPE, FLOORS, SLOTS, SLOT_Y, BOWL_Y, BOWL, HAND, LEDGE, spiral, POOS, QUEUE, XL, XR, CX, W, H } from '../shaft/layout.js';
import { mapBox, inMap, fromMap } from '../shaft/map.js';
import { Fx, PUFF, DROP, WATER } from './fx.js';
import { Muck } from './muck.js';

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v), lerp = (a, b, u) => a + (b - a) * u, rgb = (c, k = 1) => (clamp(c[0] * k, 0, 255) << 16) | (clamp(c[1] * k, 0, 255) << 8) | clamp(c[2] * k, 0, 255);
export const INK = { press: 0xf0227a, press2: 0xff6fae, rest: 0x8d7f8c, wall: 0xefe3cc, side: 0x5c2666, pin: 0xfffaf0, gold: 0xfabc34, teal: 0x2fb5b2, snake: 0x6fb04a, snake2: 0xd8e07a, dark: 0x2a1826, soft: 0xc7a2dc, spring: 0xb9dd4e, breeze: 0xbfeaf2, wood: 0xb07a4a };
/** Things worth finding out. Kept between games. */
export const SECRETS = { ladder: 'The ladder: another go at the blowhole', mouse: 'The hole for the tiny ones', gold: 'The golden nugget behind the wall', nose: 'The snake shuts its mouth if you boop its nose', arch: 'The arch: one well timed flip, from below', row: 'Five gold gates in one drop' };
export const SLIDES = LAYOUT.rides.filter((r) => r.kind === 'chute');      // each one found is kept as found['slide.' + id]
export const NORMAL = 0.8;      // the pace the settings call 100%
const floorAt = (y) => { let i = 0; while (i < FLOORS.length - 1 && y >= FLOORS[i + 1].y) i++; return i; };
const FEET = LEDGE.y + 4, c0 = (q) => rgb(ANIMALS[q.animal].poo.color);

export function createWorld(o = {}) { return new World(o); }
class World {
  constructor({ seed = 1, found = {}, queue = QUEUE } = {}) {
    this.W = W; this.H = H; this.pace = 1; this.theme = 'bathroom'; this.mode = 'solo'; this.level = { id: 'shaft', gadgets: [], toilets: SLOTS.map((s) => ({ t: s.bowl || 'potty' })) }; this.terrain = null;
    this.sim = new Sim({ seed }); this.fxs = new Fx(); this.fx = this.fxs.out; this.items = []; this.itemN = 0; this.figures = []; this.events = []; this.time = 0;
    this.cam = { x: 450, y: 700, zoom: 1 }; this.cv = 0; this.lead = 0; this.look = 0; this.found = { ...found }; this.fresh = []; this.pull = null; this.held = new Map(); this.drag = null; this.pouch = { x: HAND.x, y: HAND.y, vx: 0, vy: 0 }; this.muck = new Muck(this.fxs); this.caps = this.sim.props.filter((p) => p.kind === 'cap'); this.mouths = {}; this.lined = null; this.nudge = true; this.cups = 0;
    this.state = { phase: 'aim', shot: 0, queue: queue.slice(), shooter: null, score: [0, 0], drops: [], done: false, floor: 0, t: 0 }; this.phaseT = 0; this.fig = null;
    this.resize(); this.deal(true); this.cam.y = this.camGoal(); this.draw();
  }
  emit(type, x, y, o) { this.events.push({ type, x, y, ...o }); }
  go(p) { this.state.phase = p; this.phaseT = 0; }
  resize() { this.cam.zoom = VIEW.w < VIEW.h ? VIEW.w / 900 : 0.75; this.vh = VIEW.h / this.cam.zoom; }
  find(k) { if (this.found[k]) return; this.found[k] = 1; this.fresh.push(k); this.emit('found', this.cam.x, this.cam.y, { id: k }); }

  /* ------------------------------------------------------------ turns */
  deal(first) {
    const st = this.state, id = st.queue.shift(); if (!id) { st.shooter = null; st.done = true; this.go('over'); this.emit('over', CX, this.cam.y); return; }
    st.shooter = id; st.shot++; this.look = 0; this.fig = { id, x: first ? HAND.x - 74 : -90, y: FEET, face: 1, pose: first ? 'idle' : 'walk', poseT: 0, pull: 0, aim: 0, scale: 0.92, player: 0, mood: 'angry', near: true, away: false, lookY: 0, grip: null }; this.go(first ? 'aim' : 'walk');
  }
  setPose(p) { const f = this.fig; if (f && f.pose !== p) { f.pose = p; f.poseT = 0; } }
  /** dt: a sixtieth of a second of the player's time. pace: how fast the game's own time runs (NORMAL is the usual): the poo, the parts, the marks, the words and the camera all go by it. The thrower and the turns go by the player's own time. */
  step(dt) {
    const own = dt * 0.9; dt *= this.pace; setPace(this.pace);
    this.events.length = 0; this.time += dt; this.phaseT += own; const st = this.state, sim = this.sim; st.t = this.time;
    for (let i = 0; i < 2; i++) sim.step(); this.hear();
    const q = sim.poo; if (q && q.alive) { st.floor = floorAt(q.b.y); this.trail(q, dt); }
    if (st.phase === 'walk') { this.fig.x = Math.min(HAND.x - 74, this.fig.x + 220 * own); if (this.fig.x >= HAND.x - 74 && this.phaseT > 1) { this.setPose('idle'); this.go('aim'); this.emit('load', HAND.x, HAND.y); } }
    if (st.phase === 'land' && this.phaseT > (st.drops.at(-1).points >= 5000 ? 2.4 : 1.7)) this.deal(false);
    this.muck.step(dt, sim.poo, this.cam.y - this.vh * 0.6, this.cam.y + this.vh * 0.6, this.caps); this.sling(own); this.camera(st.phase === 'fall' ? dt : own); { const n = this.nextPart; this.lined = n && this.sim.aims(n, 0.14 * this.pace); } this.fxs.step(dt); this.draw();
  }
  /** What the shaft says happened -> words, bits, and events the sound knows. */
  hear() {
    const E = this.sim.events, X = this.fxs, q = this.sim.poo, st = this.state;
    for (const e of E) {
      const { x, y } = e;
      if (e.type === 'pin') { if (e.speed > 120) this.emit('bounce', x, y, { speed: e.speed * 0.8, material: 'wood' }); }
      else if (e.type === 'bounce') this.emit('bounce', x, y, { speed: e.speed, material: e.material === 'wood' ? 'wood' : e.material === 'soft' ? 'soap' : 'dirt' });
      else if (e.type === 'smack') { const o = e.body, c = Math.cos(o.a), s = Math.sin(o.a); this.dab(o, clamp((x - o.x) * c + (y - o.y) * s, -(o.w || 40) / 2 + 8, (o.w || 40) / 2 - 8), (Math.random() - 0.5) * 9, q); this.muck.bead(x, y + 14, 4 + 2 * Math.random(), c0(q), 1); X.burst(DROP, x, y, 4, 200, 0.45, 0.8, 0.25, c0(q), 1000, 0.4); }
      else if (e.type === 'hit') this.splat(e, q); else if (e.type === 'skid') this.skid(e, q);
      else if (e.type === 'switch' || e.type === 'back') this.emit('switch', x, y, { on: !!e.on });
      else if (e.type === 'open') this.emit('open', x, y, { what: 'trapdoor' });
      else if (e.type === 'nope') { this.emit('trigger', x, y, { what: 'lever' }); X.text(x, y - 60, this.sim.by[e.id].worn ? 'Once a drop' : 'Too soon', 'small', 0.7); }
      else if (e.type === 'jet') { this.emit('spring', x, y); this.emit('fan', x, y); for (let i = 0; i < 30; i++) X.part(DROP[i & 1], x + (Math.random() - 0.5) * 60, y - 10, 60 + Math.random() * 160, -420 - Math.random() * 760, 0.75, 1.5, 0.6, 0x9fe6f2, 900, 0.3, 0.95); }
      else if (e.type === 'kick') { if (q && Math.abs(q.b.y - y) < 90 && Math.abs(q.b.x - x) < 150) this.dab(this.sim.by[e.id] || {}, 0, clamp(q.b.y - y, -38, 38), q, 7); this.emit('spring', x, y); X.burst(PUFF, x + e.side * 40, y, 4, 220, 0.35, 0.35, 0.9, 0xffffff, 0, 3, 0.6); }
      else if (e.type === 'puff') { this.emit('fan', x, y); this.emit('pipe', x, y, { out: true }); const p = this.sim.by[e.id]; for (let i = 0; i < 16; i++) X.part(PUFF[i % 3], p.zone[p.side > 0 ? 0 : 2] + p.side * Math.random() * 60, p.zone[1] + Math.random() * (p.zone[3] - p.zone[1]), p.v[0] * (0.7 + Math.random() * 0.8), p.v[1] * 0.6, 0.45, 0.25, 0.8, 0xffffff, 0, 1, 0.55); }
      else if (e.type === 'lifted') { if (e.kind === 'jet') X.text(x, y - 60, q.def.lift < 0.7 ? 'Heave!' : 'Wheee!', 'trick'); }
      else if (e.type === 'rim') { this.emit('bounce', x, y, { speed: 260, material: 'tile' }); X.burst(WATER, x, y, 5, 160, 0.4, 0.5, 0.2, 0, 700, 1); }
      else if (e.type === 'drain') { this.emit('flush', x, y, { toilet: 'toilet' }); X.burst(WATER, x, y, 10, 220, 0.5, 0.7, 0.2, 0, 700, 1); }
      else if (e.type === 'drop') { this.emit('pipe', x, y, { out: true }); X.burst(WATER, x, y, 14, 300, 0.6, 0.9, 0.3, 0, 900, 0.5); }
      else if (e.type === 'bump') { { const s = this.sim.spots.find((s) => s.kind === 'bumper' && s.x === x && s.y === y), a = Math.atan2(q.b.y - y, q.b.x - x) + (Math.random() - 0.5); if (s) this.dab(s, Math.cos(a) * s.r * 0.7, Math.sin(a) * s.r * 0.7, q, s.r * (0.2 + 0.16 * Math.random())); this.muck.bead(x, y + (s ? s.r : 20), 5, c0(q), 2); } this.emit('chain', x, y, { n: Math.min(9, e.n) }); X.burst(['star'], x, y, 3, 280, 0.5, 0.32, 0.1, 0, 500, 1); }
      else if (e.type === 'boing') this.emit('spring', x, y);
      else if (e.type === 'gate') { this.emit('sweep', x, y); X.text(x, y - 90, e.id === 'arch' ? 'What a flip!' : e.n > 1 ? `${e.n} gates in a row` : 'Gold gate', 'trick', 1.3); X.burst(['star'], x, y, 10, 420, 0.7, 0.4, 0.1, 0, 500, 1); if (e.id === 'arch') this.find('arch'); if (e.n >= 5) this.find('row'); }
      else if (e.type === 'lump') this.emit('splat', x, y, { size: 0.6 });
      else if (e.type === 'crumble') { this.emit('crumble', x, y); X.burst(DROP, x, y, 8, 240, 0.6, 1, 0.3, rgb(ANIMALS[q.animal].poo.color), 900, 0.4); }
      else if (e.type === 'flip') this.emit('spring', x, y);
      else if (e.type === 'score') X.text(x, y - 44, `+${e.points}`, e.what === 'bumper' ? 'small' : 'score');
      else if (e.type === 'food') { this.emit('food', x, y); X.burst(['star'], x, y, 7, 320, 0.7, 0.4, 0.1, 0, 500, 1); }
      else if (e.type === 'gold') { this.emit('sweep', x, y); X.text(x, y - 60, `x${e.mult}!`, 'big', 1.6); X.burst(DROP, x, y, 18, 420, 0.8, 1, 0.3, INK.gold, 600, 0.6); this.find('gold'); }
      else if (e.type === 'ride') { this.emit('pipe', x, y, { out: e.out }); if (e.out) this.muck.string(x, y, c0(q), 13); X.burst(PUFF, x, y, 5, 160, 0.5, 0.4, 1, 0xffffff, 0, 3, 0.6); if (e.id === 'ladder') this.find('ladder'); if (e.id === 'hole') this.find('mouse'); if (!e.out && e.kind === 'snake') X.text(x + 90, y - 90, 'Gulp!', 'trick'); if (e.out && e.kind === 'snake') { X.text(x + 60, y, 'Pfffrt', 'trick'); this.emit('squat', x, y, { animal: q.animal }); } }
      else if (e.type === 'chute') { const k = 'slide.' + e.id, fresh = !this.found[k]; this.found[k] = 1; this.mouths[e.id] = 1; this.emit('sweep', x, y); X.text(x, y - 96, e.name, fresh ? 'big' : 'trick', fresh ? 1.4 : 1.1); X.burst(['star'], x, y, fresh ? 14 : 6, 380, 0.7, 0.4, 0.1, 0, 500, 1); }
      else if (e.type === 'nose') { this.emit('critter', x, y, { id: 'duck' }); X.text(x + 40, y - 90, 'Boop!', 'trick'); }
      else if (e.type === 'spit') { this.emit('splat', x, y, { size: 1 }); X.text(x + 60, y - 100, 'Ptooey!', 'big'); this.find('nose'); X.burst(DROP, x, y, 12, 420, 0.6, 1, 0.3, 0xbfe08a, 900, 0.5); }
      else if (e.type === 'cup') { this.cups++; this.emit('pipe', x, y, { out: false }); this.emit('plop', x, y, { toilet: 'potty', points: 0, bounces: 0 }); X.text(x, y - 74, e.name, 'trick', 1.1); X.burst(DROP, x, y, 5, 200, 0.5, 0.8, 0.2, c0(q), 900, 0.4); if (e.alt) X.text(x, y + 96, 'Left or right?', 'small', 1); }
      else if (e.type === 'tick') { this.emit('chain', x, y, { n: e.n * 2 }); X.text(x + (e.n - 2) * 34, y - 40, `+${e.points}`, 'small', 0.7); }
      else if (e.type === 'pick') this.emit('switch', x, y, { on: e.side > 0 });
      else if (e.type === 'spat') { this.emit('spring', x, y); this.emit('squat', x, y, { animal: q.animal }); this.muck.string(x, y, c0(q), 15); { const s = this.sim.spots.find((s) => s.id === e.id); s.dirt = (s.dirt || 0) + 1; for (let i = 0; i < 3; i++) this.muck.run(x + (i - 1) * 20, y + 34, 4 + 3 * Math.random(), 60 + 110 * Math.random(), 60, c0(q)); this.muck.bead(x, y + 46, 7, c0(q), 4); } const l = Math.hypot(e.vx, e.vy) || 1; for (let i = 0; i < 12; i++) { const v = 160 + Math.random() * 380, s = (Math.random() - 0.5) * 0.7; X.part(i % 3 ? DROP[i & 1] : PUFF[i % 3], x, y, (e.vx / l - e.vy / l * s) * v, (e.vy / l + e.vx / l * s) * v, 0.5, 0.7, 0.25, i % 3 ? c0(q) : 0xffffff, 700, 0.6, i % 3 ? 1 : 0.5); } }
      else if (e.type === 'topple') { X.text(x, y - 70, e.name, 'trick', 1); this.emit(e.kind === 'web' ? 'fan' : e.glass ? 'crumble' : 'crater', x, y, { radius: 24 }); if (e.kind !== 'web') { X.shake = Math.max(X.shake, 3); X.burst(PUFF, x, y, 4, 170, 0.45, 0.35, 0.9, 0xffffff, 0, 3, 0.55); } if (e.glass) X.burst(DROP, x, y, 14, 380, 0.7, 0.55, 0.2, 0xd8f4ff, 1100, 0.3); }
      else if (e.type === 'shove') { this.emit('fan', x, y); for (let i = 0; i < 7; i++) X.part(PUFF[i % 3], x - e.dx * 34, y - e.dy * 34, -e.dx * 200 + (Math.random() - 0.5) * 140, -e.dy * 200 + (Math.random() - 0.5) * 140, 0.35, 0.3, 0.7, 0xffffff, 0, 2, 0.6); }
      else if (e.type === 'slip') X.text(x, y - 150, 'It slipped!', 'small');
      else if (e.type === 'nudge') { this.emit('crater', x, y, { radius: 40 }); X.shake = 7; X.text(x, y - 60, 'Tilt!', 'small'); X.burst(PUFF, x, y, 6, 200, 0.5, 0.4, 1, 0xffffff, 0, 3, 0.7); }
      else if (e.type === 'plunger') X.text(CX, y - 200, 'Plunged. Time is up', 'big', 1.6);
      else if (e.type === 'fire') this.emit('fire', x, y, { power: e.power, animal: e.animal });
      else if (e.type === 'land') this.landed(e);
    }
    E.length = 0;
  }
  landed(e) {
    const q = this.sim.poo, s = SLOTS[e.slot], X = this.fxs, st = this.state; st.score[0] += q.total; st.drops.push({ animal: q.animal, slot: e.slot, name: s.name, points: q.points, extra: q.extra, total: q.total, mult: q.mult, time: q.fall, path: q.path }); this.go('land'); this.dropT = 0; const c = rgb(ANIMALS[q.animal].poo.color);
    if (s.bowl) { this.emit('plop', e.x, e.y, { toilet: s.bowl, points: q.points, bounces: 0 }); this.emit('flush', e.x, e.y, { toilet: s.bowl }); X.text((s.x0 + s.x1) / 2, SLOT_Y - 60, `${s.name}  +${q.points}`, e.points >= 5000 ? 'big' : 'toilet', 2); const n = e.points >= 5000 ? 34 : 16; for (let i = 0; i < n; i++) X.part(DROP[i & 1], e.x + (Math.random() - 0.5) * 40, BOWL_Y - 60, (Math.random() - 0.5) * 420, -260 - Math.random() * 620, 0.9, 1.2, 0.5, i % 3 ? 0x8fdcec : c, 1300, 0.2); if (s.points >= 5000) { X.shake = 8; this.emit('cheer', e.x, e.y, { animal: q.animal }); } }
    else { X.text((s.x0 + s.x1) / 2, SLOT_Y - 60, 'Gutter', 'toilet', 1.6); this.emit('splat', e.x, e.y, { size: 1.3 }); this.emit('groan', e.x, e.y, { animal: q.animal }); X.burst(DROP, e.x, BOWL_Y + 30, 16, 420, 0.7, 1.1, 0.3, c, 1300, 0.3); }
  }
  /* ------------------------------------------------------------ poop that stays */
  splat(e, q) {
    const c = rgb(ANIMALS[q.animal].poo.color, 0.86 + Math.random() * 0.26), f = Math.min(1, e.speed / 780), r = (15 + 46 * f) * Math.pow(q.r / 24, 0.6), a = Math.atan2(e.nx, -e.ny), far = e.fell > 380, sl = Math.min(1, Math.abs(e.along) / 500), M = this.muck;
    this.fxs.mark(0, e.x + e.nx * r * 0.1, e.y + e.ny * r * 0.1, r * (1.1 + 0.5 * sl), r * (0.98 - 0.2 * sl), a, c); if (far || e.speed > 620) this.emit('splat', e.x, e.y, { size: 0.5 + f });
    for (let i = 0, n = 1 + f * 5 | 0; i < n; i++) { const b = Math.random() * 6.28, d = r * (0.9 + 1.5 * Math.random() * f), k = 3 + 7 * Math.random() * f; this.fxs.mark(2, e.x + Math.cos(b) * d, e.y + Math.sin(b) * d, k, k, 0, c); }
    if (sl > 0.15) { const d = Math.sign(e.along) || 1, n = 34 + (far ? 90 : 50) * sl; this.fxs.mark(1, e.x - e.ny * d * n * 0.6, e.y + e.nx * d * n * 0.6, n, r * 0.45, a, c); }
    if (f > 0.14) for (let i = 0, n = 1 + Math.floor(f * 3.6 + Math.random()); i < n; i++) M.run(e.x + (Math.random() - 0.5) * r * 1.3, e.y + r * 0.2, 3.2 + 4.2 * Math.random() * (0.5 + f), (34 + 150 * Math.random()) * (0.4 + f), 46 + 60 * Math.random(), c);
    if (e.under && f > 0.18) for (let i = 0, n = f > 0.55 ? 2 : 1; i < n; i++) M.bead(e.under[0] + (i ? 16 : 0) * (Math.random() < 0.5 ? -1 : 1), e.under[1], 4 + 4.5 * f, c, 1 + f * 3 | 0);
    if (e.soft && f > 0.1) M.string(e.x, e.y, c, 9); if (f > 0.25) this.fxs.burst(DROP, e.x, e.y, 3 + f * 9 | 0, 160 + 280 * f, 0.5, 0.9, 0.25, c, 1100, 0.4);
  }
  skid(e, q) { const l = Math.min(30, 13 + e.speed / 34), a = Math.atan2(e.nx, -e.ny), w = q.r * (0.32 + 0.08 * Math.random()); this.fxs.mark(1, e.x + e.nx * w * 0.35, e.y + e.ny * w * 0.35, l, w, a, c0(q)); if (Math.random() < 0.05) this.muck.run(e.x, e.y + 6, 3 + 2 * Math.random(), 20 + 60 * Math.random(), 40, c0(q)); }
  /** What sticks to something that moves goes along with it: up to seven dabs a piece. */
  dab(o, u, v, q, r = 5 + 5 * Math.random()) { const L = o.muck || (o.muck = []); if (L.length < 7) L.push([u, v, r, c0(q)]); else L[Math.random() * 7 | 0][3] = c0(q); }
  trail(q, dt) {
    if (q.mode === 'bowl') { const a = q.round; if (a && !a.fly) { const l = this.bl || (this.bl = { x: a.x, y: a.y, n: 0, s: Math.random() * 9 }), dx = a.x - l.x, dy = a.y - l.y, d = Math.hypot(dx, dy);
      if (d > 90) { l.x = a.x; l.y = a.y; l.n = 0; l.s = Math.random() * 9; } else if (d > 9) { l.n++; if (Math.sin(l.n * 0.31 + l.s) + 0.5 * Math.sin(l.n * 0.13) > -0.25) this.fxs.mark(1, (a.x + l.x) / 2, (a.y + l.y) / 2 + q.r * 0.45 * a.k, d * 0.95, q.r * (0.17 + 0.07 * Math.sin(l.n * 0.5)) * a.k, Math.atan2(dy, dx), rgb(ANIMALS[q.animal].poo.color)); l.x = a.x; l.y = a.y; }
      if (Math.random() < 0.10) this.fxs.part(WATER[0], a.x, a.y + 14, (Math.random() - 0.5) * 60, -40 * Math.random(), 0.3, 0.25, 0.1, 0, 500); } return; }
    const v = Math.hypot(q.b.vx, q.b.vy); if (q.mode !== 'air' || v < 240) return;
    this.wet = (this.wet || 0) + dt * v; if (this.wet > 46 && v > 330) { this.wet = 0; const c = rgb(ANIMALS[q.animal].poo.color, 0.9), a = Math.atan2(q.b.vy, q.b.vx); if (Math.random() < 0.62) this.fxs.mark(1, q.b.x + (Math.random() - 0.5) * q.r, q.b.y - q.b.vy * 0.02, 16 + v * 0.03, q.r * (0.10 + 0.14 * Math.random()), a, c); else this.fxs.mark(2, q.b.x + (Math.random() - 0.5) * q.r * 2.4, q.b.y, 2.5 + 4 * Math.random(), 3 + 5 * Math.random(), 0, c); } this.tr = (this.tr || 0) + dt * v / 34; while (this.tr > 1) { this.tr--; this.fxs.part(DROP[(this.time * 60 | 0) & 1], q.b.x + (Math.random() - 0.5) * q.r, q.b.y, 0, 0, 0.4, 0.7 * q.r / 24, 0.2, rgb(ANIMALS[q.animal].poo.color), 160, 1, 0.55, q.layer ? 1 : 0); } }

  /* ------------------------------------------------------------ the throw: drag back, let go. Up goes over the far rim and round one way, down over the near rim and round the other */
  sling(dt) {
    const f = this.fig, q = this.pouch, st = this.state; if (!f) return; const p = this.pull; f.poseT += dt; const tx = HAND.x + (p ? p.dx * 0.55 : 0), ty = HAND.y + (p ? p.dy * 0.55 : 0);
    for (let i = 0; i < 2; i++) { q.vx += ((tx - q.x) * 1400 - q.vx * (p ? 60 : 34)) * dt / 2; q.vy += ((ty - q.y) * 1400 - q.vy * (p ? 60 : 34)) * dt / 2; q.x += q.vx * dt / 2; q.y += q.vy * dt / 2; }
    f.grip = q; f.away = f.pose === 'walk'; f.near = st.phase === 'aim' || st.phase === 'pull';
    if (st.phase === 'pull') { this.setPose('pull'); f.pull = p.power; f.aim = p.angle; this.emit('stretch', q.x, q.y, { pull: p.power }); } else if (st.phase === 'aim') this.setPose('idle'); if (f.pose === 'fire' && f.poseT > 0.55) this.setPose('watch');
    const poo = this.sim.poo; if (poo && poo.alive) f.lookY = clamp((f.y - 120 - poo.b.y) / 400, -1, 1);
  }
  setPull(x, y) { const p = this.pull; let dx = x - p.x0, dy = y - p.y0; const l = Math.hypot(dx, dy), m = HAND.maxPull; p.len = Math.min(l, m); if (l > m) { dx *= m / l; dy *= m / l; } p.dx = dx; p.dy = dy; p.power = clamp((p.len - 20) / (m - 20), 0, 1); p.angle = Math.atan2(-dy, Math.max(30, -dx)); }
  fire(angle, power) { const st = this.state; this.pull = null; this.sim.launch(st.shooter, angle, power); this.fig.pose = 'fire'; this.fig.poseT = 0; this.fig.pull = power; this.fig.aim = angle; this.look = 0; this.go('fall'); }

  /* ------------------------------------------------------------ the camera: only up and down */
  camGoal() {
    const st = this.state, q = this.sim.poo, vh = this.vh, top = -120 + vh / 2, bot = H - 180 - vh / 2; let y;
    if (st.phase === 'fall' && q) { const u = clamp((q.b.y - 500) / 900, 0, 1); y = lerp(top, q.b.y + vh * 0.16 + this.lead, u); }          // the poo sits a third of the way down the screen: two thirds of it are what is coming
    else if (st.phase === 'land' || st.phase === 'over') y = bot; else y = top + this.look;
    return clamp(y, top, bot);
  }
  camera(dt) {
    const f = this.state.phase === 'fall' && this.sim.poo; this.lead += ((f ? clamp(f.b.vy, 0, 800) * 0.42 : 0) - this.lead) * Math.min(1, dt * 3);      // a spring trails what moves: aim that much further on
    const c = this.cam, st = this.state, g = this.camGoal(), vh = this.vh, up = g < c.y, far = Math.abs(g - c.y);
    if (st.phase === 'aim' || st.phase === 'pull') { const k = 1 - Math.exp(-dt * 12); c.y += (g - c.y) * k; this.cv = 0; }
    else {      // a spring without overshoot. Going back up it is slack: a poo that is thrown up moves across the screen first, and only a long way up takes the camera along
      const q = this.sim.poo, slack = st.phase === 'fall' && up ? vh * 0.10 : 0, goal = up ? Math.min(c.y, g + slack) : g, w = st.phase === 'walk' ? 3.4 : up ? 2.6 : 4.6, a = w * w * (goal - c.y) - 2 * w * this.cv; this.cv += a * dt; const m = st.phase === 'walk' ? 9000 : 1500; this.cv = clamp(this.cv, -m, m); c.y += this.cv * dt;
      if (st.phase === 'fall' && q && q.alive) { const lo = q.b.y - vh * 0.30, hi = q.b.y + vh * 0.42; if (c.y < lo) { c.y = lo; this.cv = Math.max(this.cv, q.b.vy); } if (c.y > hi) { c.y = hi; this.cv = Math.min(this.cv, 0); } }     // whatever happens it stays on the screen
    }
    const s = this.fxs.shake; c.x = 450 + (s ? Math.sin(this.time * 71) * s : 0); c.y += s ? Math.cos(this.time * 83) * s * 0.3 : 0;
  }
  /* ------------------------------------------------------------ input */
  /** The part a finger at (x, y) means, generously: thumbs are wide. */
  partAt(x, y, reach = 64, strict = false) {      // strict: only the pink itself, because everywhere else a tap is a nudge
    let best = null, d = 1e9; for (const p of this.sim.parts) { if (p.auto) continue;
      let e = Math.hypot(x - p.knob[0], y - p.knob[1]) - 26; const b = p.bodies[0]; if (b) { const c = Math.cos(b.a), s = Math.sin(b.a), u = clamp((x - b.x) * c + (y - b.y) * s, -b.w / 2, b.w / 2); if (p.kind !== 'arms') e = Math.min(e, Math.hypot(x - b.x - c * u, y - b.y - s * u)); else if (!strict) e = Math.min(e, Math.abs(x - CX) < 90 && y > 6690 && y < 7200 ? 40 : 1e9); }
      if (p.kind === 'wheel' && !strict) e = Math.min(e, Math.hypot(x - p.x, y - p.y) - 170); if (p.zone) e = Math.min(e, Math.hypot(x - p.x, y - p.y), !strict && x > p.zone[0] && x < p.zone[2] && y > p.zone[1] && y < p.zone[3] ? 40 : 1e9); if (p.kind === 'slide' && !strict) e = Math.min(e, y > p.y - 60 && y < p.y + 110 ? 45 : 1e9);
      if (e < d) { d = e; best = p; } }
    return d < reach ? best : null;
  }
  press(p, side, id) { if (p.kind === 'flipper') { this.sim.hold(p.id, true); if (id != null) this.held.set(id, p.id); } else this.sim.press(p.id, side); p.lit = 1; }
  pointer(kind, x, y, info = {}) {
    const st = this.state, id = info.id ?? 0;
    if (kind === 'down') {
      if (st.phase === 'aim' && info.sx != null) { const b = mapBox(); if (inMap(b, info.sx, info.sy)) { this.drag = { id, map: true }; this.lookAt(fromMap(b, info.sy)); return; } }
      const near = st.phase === 'aim' && y < 850; if (near) { this.pull = { id, x0: x, y0: y, dx: 0, dy: 0, len: 0, power: 0, angle: 0 }; this.go('pull'); return; }
      const poo = this.sim.poo, falls = st.phase === 'fall' && poo && poo.alive; if (falls && poo.mode === 'cup' && poo.cup.alt) { this.sim.pick(x < poo.cup.x ? -1 : 1); return; }
      const shoves = falls && this.nudge && poo.mode === 'air', p = this.partAt(x, y, 64, shoves); if (p) { this.press(p, x < p.x ? -1 : 1, id); return; }
      const n = this.sim.ride.snake.nose; if (Math.hypot(x - n[0], y - n[1]) < 92) { this.sim.press('nose'); return; }
      if (shoves) { this.shoveFrom(x, y); return; }
      if (st.phase === 'fall') { const m = this.partAt(x, y, 230); if (m) this.press(m, x < m.x ? -1 : 1, id); return; }     // a tap that just misses still means the part beside it
      if (st.phase === 'land' && this.phaseT > 0.7) { this.deal(false); return; }
      if (st.phase === 'aim' || st.phase === 'walk') this.drag = { id, sy: info.sy ?? 0, look: this.look, v: 0 };
    } else if (kind === 'move') {
      if (this.pull && this.pull.id === id) this.setPull(x, y);
      else if (this.drag && this.drag.id === id && this.drag.map) this.lookAt(fromMap(mapBox(), info.sy));
      else if (this.drag && this.drag.id === id) this.pan(0, 0, this.drag.look - ((info.sy ?? 0) - this.drag.sy) / this.cam.zoom);
    } else {
      if (this.held.has(id)) { this.sim.hold(this.held.get(id), false); this.held.delete(id); }
      if (this.pull && this.pull.id === id) { const p = this.pull; if (kind === 'up' && p.len > 22) this.fire(p.angle, p.power); else { this.pull = null; this.go('aim'); } }
      if (this.drag && this.drag.id === id) this.drag = null;
    }
  }
  /** A bump from outside: the poo goes the way that leads away from the finger. Right on it: up. */
  shoveFrom(x, y) { const b = this.sim.poo.b, dx = b.x - x, dy = b.y - y, l = Math.hypot(dx, dy); if (l < 30) this.sim.shove(0, -1); else this.sim.shove(dx / l, dy / l); }
  pan(dx, dy, to) { if (this.state.phase !== 'aim') return; this.look = clamp(to ?? this.look + dy, 0, H - 60 - this.vh); }
  lookAt(y) { this.pan(0, 0, y + 120 - this.vh / 2); }
  wheel(d) { this.pan(0, d * 1.2); }
  get nextPart() { const st = this.state, q = this.sim.poo; if (st.phase !== 'fall' || !q || !q.alive || q.mode !== 'air') return null; return this.sim.next(q.b.x, q.b.y); }
  /** Is this the moment to press it? True a touch early: a finger takes its time. */
  hot(p) {
    const q = this.sim.poo; if (!q || !q.alive || q.mode !== 'air' || p.ready < 1) return false;
    for (const t of [0, 0.07, 0.14]) { const x = q.b.x + q.b.vx * t * this.pace, y = q.b.y + q.b.vy * t * this.pace, z = p.zone;
      if (z ? x > z[0] && x < z[2] && y > z[1] && y < z[3] : p.kind === 'flipper' ? (() => { const c = Math.cos(p.ang), s = Math.sin(p.ang), dx = x - p.x, dy = y - p.y, u = dx * c + dy * s, h = Math.abs(dy * c - dx * s); return !p.on && u > 10 && u < p.len + 20 && h < q.r + 44 && dy < s * u + 6; })() : p.kind === 'hatch' ? x > 480 && x < 625 && y > 3215 && y < 3330 : p.kind === 'arms' ? Math.abs(x + q.b.vx * 0.3 - CX) < 150 && y > 6430 && y < 6700 : false) return true; }
    return false;
  }
  key(code, down) {
    const S = this.sim, q = S.poo, st = this.state;
    if (code === 'ArrowLeft' || code === 'ArrowRight') {      // whatever is on that side, nearest below the poo; the paddle, the boards and the guard go that way
      const s = code === 'ArrowLeft' ? -1 : 1, id = 'key' + s; if (!down) { if (this.held.has(id)) { S.hold(this.held.get(id), false); this.held.delete(id); } return; } if (st.phase !== 'fall' || !q || !q.alive || this.held.has(id)) return; if (S.pick(s)) return;
      let best = null, d = 1e9; for (const p of S.parts) { if (p.auto) continue; const both = !p.key && p.kind !== 'hatch' && p.kind !== 'arms'; if (p.key !== s && !both) continue; const a = p.at, e = q.b.y < a[1] ? a[1] - q.b.y : q.b.y > a[3] ? 1e9 : (q.b.x > a[0] - 40 && q.b.x < a[2] + 40 ? 0 : 200) + (both ? 30 : 0); if (e < d) { d = e; best = p; } }
      if (best && d < 700) this.press(best, s, id); return;
    }
    if (!down) { if (code === 'Space' && this.held.has('space')) { S.hold(this.held.get('space'), false); this.held.delete('space'); } return; }
    if (this.nudge && st.phase === 'fall' && (code === 'KeyA' || code === 'KeyD' || code === 'KeyW')) { S.shove(code === 'KeyA' ? -1 : code === 'KeyD' ? 1 : 0, code === 'KeyW' ? -1 : -0.25); return; }
    if (code === 'Space' || code === 'ArrowDown' && st.phase === 'fall') { const p = this.nextPart; if (p) this.press(p, p.kind === 'wheel' ? 1 : 0, code === 'Space' ? 'space' : null); else if (st.phase === 'land' && this.phaseT > 0.7) this.deal(false); }
    else if (code === 'ArrowDown') this.pan(0, 260); else if (code === 'ArrowUp') this.pan(0, -260);
  }

  /* ------------------------------------------------------------ what there is to draw */
  item(s, x, y, a = 0, k = 1, layer = 1, al = 1, tint = 0, fx = 1, glow = 0) { const i = this.items[this.itemN] || (this.items[this.itemN] = { dmg: 0 }); i.s = s; i.x = x; i.y = y; i.a = a; i.k = k; i.layer = layer; i.al = al; i.tint = tint; i.fx = fx; i.glow = glow; this.itemN++; }
  line(p, w, color, layer, al) { for (let i = 1; i < p.length; i++) this.fxs.band(p[i - 1][0], p[i - 1][1], p[i][0], p[i][1], w, color, layer, al); }
  draw() {
    const X = this.fxs, S = this.sim, c = this.cam, y0 = c.y - this.vh * 0.6, y1 = c.y + this.vh * 0.6, st = this.state, t = this.time, seen = (y, m = 200) => y > y0 - m && y < y1 + m; this.itemN = 0; X.start();
    const poo = S.poo, inn = poo && poo.alive;
    /* behind. What never moves (the rooms, the walls, the pins, the slides) is js/render/rooms.js */
    for (const r of S.rides) if (r.kind === 'chute') this.drawChute(X, r, y0, y1);
    X.u = false; this.drawLadder(X, S.ride.ladder, t, seen); this.drawSnake(X, S.ride.snake, t, seen, inn ? poo : null);
    for (const l of S.lumps) if (seen(l.y, 30)) { const c = ANIMALS[l.c].poo.color; X.pip(l.x, l.y, l.r + 1.5, rgb(c, 0.75), 1); X.pip(l.x - l.r * 0.2, l.y - l.r * 0.25, l.r * 0.72, rgb(c, 1.15), 1); }
    /* holes from one layer to the other */
    { const r = S.ride.hole, e = r.path.at(-1); for (const [x, y, k] of [[r.from[0], r.from[1], 28], [e[0], e[1] - 30, 38]]) if (seen(y)) { X.pip(x, y, k + 6, INK.gold, 1); X.pip(x, y, k, INK.dark, 1); } }
    for (const r of S.rides) if (r.kind === 'chute' && seen(r.from[1], 60)) this.drawMouth(X, r);
    this.muck.draw(X, t, y0, y1, poo);
    /* things to hit */
    for (const s of S.spots) if (seen(s.y)) {
      if (s.kind === 'bumper') { const k = s.r * (1 + 0.16 * Math.max(0, s.lit) * Math.sin(t * 40)), on = s.lit > 0.2; X.pip(s.x, s.y, k, on ? 0xfff0a0 : INK.pin, 1); X.pip(s.x, s.y, k * 0.76, on ? 0xffffff : INK.teal, 1); X.pip(s.x, s.y, k * 0.42, on ? INK.gold : 0xd9a552, 1); if (s.muck) for (const [u, v, r, c] of s.muck) { X.pip(s.x + u, s.y + v, r, c, 1); X.pip(s.x + u * 0.94 + 2, s.y + v + r * 0.9, r * 0.55, c, 1); } }
      else if (s.kind === 'cup') this.drawCup(X, s, t, inn && poo.cup === s ? poo : null);
      else if (s.kind === 'gate') { const c = s.gone ? 0x9a8258 : INK.gold, k = s.gone ? 0 : 3 * Math.sin(t * 5); X.pip(s.x0 + 4, s.y, 13, c, 1); X.pip(s.x1 - 4, s.y, 13, c, 1); const n = Math.max(2, Math.round((s.x1 - s.x0) / 34)); for (let i = 1; i < n; i++) X.pip(lerp(s.x0, s.x1, i / n), s.y + Math.sin(t * 4 + i) * 3, s.gone ? 3 : 5 + k * 0.3, c, 1, s.gone ? 0.5 : 0.95); }
      else if (!s.gone) this.item('food.nugget', s.x, s.y + Math.sin(t * 3) * 4, 0, 1.1, s.layer ? 1 : 0, 1, 0, 1, 0.5 + 0.3 * Math.sin(t * 4)); }
    for (const p of S.props) if (seen(p.y, 200)) this.drawProp(X, p, t);
    const FOODS = ['food.gum', 'food.marshmallow']; S.snacks.forEach((s, i) => { if (!s.gone && inn && seen(s.y)) this.item(FOODS[i], s.x, s.y + Math.sin(t * 3 + i) * 5, 0, 1.05, 2, 1, 0, 1, 0.35); });
    for (const p of S.parts) if (seen(p.y, 260)) this.drawPart(X, p, t);
    /* the bowls */
    if (seen(BOWL_Y, 300)) for (const s of SLOTS) if (s.bowl) { const d = TOILETS[s.bowl], x = (s.x0 + s.x1) / 2, off = s.bowl === 'throne' ? -9 : s.bowl === 'toilet' ? -11 : 0, y = 7230 - d.h * s.k / 2, g = s.points >= 5000 ? 0.12 + 0.1 * Math.sin(t * 3) : 0; this.item('toilet.' + s.bowl, x + off * s.k, y, 0, s.k, 1, 1, 0, 1, g); this.item(`toilet.${s.bowl}.front`, x + off * s.k, y, 0, s.k, 3); }
    /* the poo */
    if (inn && (poo.layer || poo.ride && poo.ride.kind === 'chute') && poo.k > 0.4 && !(poo.ride && poo.ride.kind === 'snake')) { const r = poo.r * poo.vis * poo.k; const l = poo.layer ? 1 : 0; X.u = !l; X.pip(poo.b.x, poo.b.y, r + 15, 0xfff3d6, l, 0.3); X.pip(poo.b.x, poo.b.y, r + 7, 0xfff3d6, l, 0.75); X.u = false; }      // a pale spot behind it, so the eye never loses it
    if (inn) this.drawPoo(poo.animal, poo.b.x, poo.b.y, poo.b.a, poo.vis * poo.k, poo.layer === 0 ? 0 : 2, poo.ride && poo.ride.kind === 'snake' ? 0 : 1, poo.mode === 'cup' || poo.ride && poo.ride.kind === 'chute');
    else if (poo && st.phase === 'land') { this.dropT += 1 / 60 * this.pace; const u = this.dropT, s = SLOTS[poo.slot], tx = (s.x0 + s.x1) / 2 + (s.bowl === 'throne' ? 10 : s.bowl === 'toilet' ? 12 : 0), yy = poo.y + poo.vyEnd * u + 700 * u * u, stop = s.bowl ? BOWL_Y + 70 : 7216; if (yy < stop || !s.bowl) this.drawPoo(poo.animal, lerp(poo.x, tx, clamp(u * 5, 0, 1)), Math.min(yy, stop), poo.a, 1, 2, 1); }
    /* the launch */
    X.out.bowl = { ...BOWL, foot: BOWL.mouth - BOWL.y, t, swirl: poo && inn && poo.mode === 'bowl' ? 1 : 0.25 };
    if (seen(HAND.y, 400)) {
      const q = this.pouch, load = st.phase === 'aim' || st.phase === 'pull'; if (load) this.drawPoo(st.shooter, q.x, q.y, this.pull ? this.pull.angle : 0.2, 1, 2, 1); this.figures.length = 0; if (this.fig) this.figures.push(this.fig);
    } else this.figures.length = 0;
    const D = this.fx.dots; D.n = 0; if (this.pull && this.pull.len > 22) { const p = this.pull, s = spiral(POOS[st.shooter], p.angle, p.power), end = s.fly + (s.time - s.fly) * 0.24; for (let i = 0; i < 34; i++) { const a = s.at(end * (i + 1) / 34); D.xy[i * 2] = a.x; D.xy[i * 2 + 1] = a.y; D.n = i + 1; } }       // only the first part of the round: the rest is for finding out
    X.end();
  }
  drawPoo(id, x, y, a, vis, layer, al, plain) { const d = POOS[id], c = ANIMALS[id].poo, k = d.w ? d.w / c.w : d.r / c.r; if (al > 0) this.item('poo.' + id, x, y, a, k * vis, layer, al, layer || plain ? 0 : 0xb8a8b4); }
  knob(X, p, on = true, r = 30) { on = on && p.ready >= 1; const pulse = this.nextPart === p ? 1 + 0.09 * Math.sin(this.time * 9) : 1, k = r * pulse * (1 - 0.14 * p.lit); X.pip(p.knob[0], p.knob[1], k + 6, INK.side, 2); X.pip(p.knob[0], p.knob[1], k, p.worn ? INK.rest : on ? INK.press : INK.press2, 2); }
  drawPart(X, p, t) {
    for (const q of p.bodies) if (q.muck) { const c = Math.cos(q.a), s = Math.sin(q.a); for (const [u, v, r, k] of q.muck) X.pip(q.x + c * u - s * v, q.y + s * u + c * v, r, k, 1); }
    const b = p.bodies[0], col = p.worn ? INK.rest : p.on ? INK.press2 : INK.press, bar = (q, w, k = col) => { const c = Math.cos(q.a) * q.w / 2, s = Math.sin(q.a) * q.w / 2; X.band(q.x - c, q.y - s, q.x + c, q.y + s, w, k, 1); };
    if (p.kind === 'tip') { bar(b, 22); this.knob(X, p); }
    else if (p.kind === 'flap') { bar(b, 20); this.knob(X, p); }
    else if (p.kind === 'flipper') { const c = Math.cos(p.ang), s = Math.sin(p.ang); X.band(p.x, p.y, p.x + c * p.len * 0.55, p.y + s * p.len * 0.55, 32, col, 1); X.band(p.x, p.y, p.x + c * p.len, p.y + s * p.len, 24, col, 1); X.pip(p.x, p.y, 15, 0xfffaf0, 2); }
    else if (p.kind === 'cross') { for (const q of p.bodies) bar(q, 20, INK.teal); X.pip(p.x, p.y, 15, 0xfffaf0, 1); }
    else if (p.kind === 'slide') { bar(b, 22); this.knob(X, p, p.u <= 0, 28); }
    else if (p.kind === 'kick') { const out = p.t > 0 ? 46 : 6 * p.ready, x = p.x + p.side * (8 + out), c = p.ready < 1 && p.t <= 0 ? INK.rest : this.hot(p) ? 0xffd0e4 : col; X.band(p.x - p.side * 4, p.y - 26, x, p.y - 18, 12, INK.side, 1); X.band(p.x - p.side * 4, p.y + 26, x, p.y + 18, 12, INK.side, 1); X.band(x, p.y - 44, x, p.y + 44, 26, c, 1); if (p.muck) for (const [, v, r, k] of p.muck) X.pip(x + p.side * 6, p.y + v, r, k, 1); this.knob(X, p); }
    else if (p.kind === 'puff') { const s = p.side, c = p.ready < 1 && p.t <= 0 ? INK.rest : this.hot(p) ? 0xffd0e4 : col; X.band(p.x + s * 6, p.y, p.x + s * 34, p.y, 58 * (p.t > 0 ? 0.8 : 1), c, 1); X.band(p.x + s * 40, p.y - 22, p.x + s * 40, p.y + 22, 18, 0xfffaf0, 1); X.pip(p.x + s * 42, p.y, 13, INK.dark, 1); this.knob(X, p); if (p.ready >= 1 && Math.random() < 0.08) this.fxs.part(PUFF[0], p.x + s * 60, p.y + (Math.random() - 0.5) * 40, s * 120, p.v[1] * 0.1, 0.7, 0.15, 0.45, 0xffffff, 0, 1, 0.35); }
    else if (p.kind === 'wheel') { for (const q of p.bodies) bar(q, 20); this.knob(X, p, true, 34); }
    else if (p.kind === 'hatch') { bar(b, 22); this.knob(X, p, !p.on); }
    else if (p.kind === 'jet') { const full = p.ready; X.band(p.x - 34, p.y + 34, p.x + 22, p.y + 34, 26, INK.teal, 1); X.band(p.x - 8, p.y + 30, p.x + 4, p.y + 6, 26, INK.teal, 1); X.band(p.x - 34, p.y + 40, p.knob[0], p.knob[1], 14, INK.teal, 0); this.knob(X, p, full >= 1); if (p.t <= 0 && Math.random() < 0.25) this.fxs.part(DROP[0], p.x + 6, p.y - 8, 20, -120 * full, 0.35, 0.5, 0.2, 0x9fe6f2, 500); }
    else if (p.kind === 'arms') { for (const q of p.bodies) { const c = -Math.sin(q.a) * p.len / 2, s = Math.cos(q.a) * p.len / 2; X.band(q.x - c, q.y - s, q.x + c, q.y + s, 20, p.ready < 1 && !p.on ? INK.rest : col, 1); } this.knob(X, p, p.ready >= 1, 26); }
  }
  ring(X, x, y, r, w, c, layer, n = 12) { for (let i = 0; i < n; i++) { const a = i / n * 6.2832, b = (i + 1) / n * 6.2832; X.band(x + Math.cos(a) * r, y + Math.sin(a) * r, x + Math.cos(b) * r, y + Math.sin(b) * r, w, c, layer); } }
  /** A hole that swallows: what it is behind, the hole, and a lip in front. It swells while it holds one, and shuts for the rest of that drop. */
  drawCup(X, s, t, q) {
    const g = q ? 1 + 0.10 * Math.sin(q.ct * 46) * Math.min(1, q.ct * 5) + 0.06 : 1 + 0.18 * Math.max(0, s.spat || 0), x = s.x + (q ? Math.sin(q.ct * 61) * 2.5 : 0), y = s.y, R = 38 * g, d = Math.sign(s.out[0]) || 1, B = (ax, ay, bx, by, w, c) => X.band(x + ax * d * g, y + ay * g, x + bx * d * g, y + by * g, w * g, c, 0), O = (ax, ay, r, c) => X.pip(x + ax * d * g, y + ay * g, r * g, c, 0); let rim = 0xd8dcda; X.u = true;       /* all of it lies under the poo, and its balls over its rolls */
    if (s.look === 'plug') { O(0, 0, 50, 0xaab8bb); for (let i = 0; i < 5; i++) O(-34 - i * 9, -40 - i * 5 + Math.sin(t * 2 + i) * 1.5, 4, 0xd9a552); O(-80, -62, 13, 0x4a4450); }
    else if (s.look === 'dryer') { B(-22, -26, 22, -26, 66, 0xe9e4d8); B(-22, 22, 22, 22, 70, 0xe9e4d8); O(-30, -50, 7, 0x2fb5b2); O(-10, -50, 5, INK.gold); rim = 0x8fa3aa; }
    else if (s.look === 'sock') { B(0, 0, 0, 62, 66, 0xe8e2d2); B(0, 66, -44, 82, 56, 0xe8e2d2); B(-28, 30, 28, 30, 10, 0x3d8f7f); B(-28, 48, 28, 48, 10, 0x3d8f7f); O(-54, 84, 24, 0x3d8f7f); rim = 0xd8d0bc; }
    else if (s.look === 'mouse') { B(-46, 34, 46, 34, 20, 0x8a5a36); O(0, 0, 50, 0xb07a4a); O(-14, 40, 6, 0xf3d56a); rim = 0x7a4c2c; }
    else if (s.look === 'cave') { for (let i = 0; i < 7; i++) { const a = i / 7 * 6.28 + 0.4; O(Math.cos(a) * 36, Math.sin(a) * 34, 25, i % 2 ? 0xf0d486 : 0xe4c26a); } rim = 0xcfa94e; }
    else if (s.look === 'bucket') { B(-34, 0, -24, 56, 22, 0x7f9aa6); B(34, 0, 24, 56, 22, 0x7f9aa6); B(0, 6, 0, 46, 62, 0x8fa9b4); B(-26, 34, 26, 34, 8, 0x5f7a86); this.ring(X, x, y - 14 * g, 46 * g, 5, 0xc9d3d6, 0); rim = 0xb4c6cc; }
    else if (s.look === 'kettle') { O(0, 6, 60, 0xc4713f); B(40, 14, 78, -22, 22, 0xc4713f); B(-40, 14, -78, -22, 22, 0xc4713f); B(-34, -58, 34, -58, 12, 0x3a2a34); B(-40, -34, -34, -58, 9, 0x3a2a34); B(40, -34, 34, -58, 9, 0x3a2a34); rim = 0xe39a62; }
    else if (s.look === 'teapot') { O(0, 6, 54, 0xf3eee0); B(38, 12, 74, -26, 20, 0xf3eee0); this.ring(X, x - 58 * d * g, y + 4, 20 * g, 9, 0xf3eee0, 0, 8); B(-22, -42, 22, -42, 13, 0x4f9dae); O(0, -54, 8, 0x4f9dae); O(-26, 38, 7, 0x4f9dae); O(0, 46, 7, 0x4f9dae); O(26, 38, 7, 0x4f9dae); rim = 0x4f9dae; }
    else if (s.look === 'boot') { B(0, 0, 0, 58, 74, 0x7d5136); B(0, 68, 42, 72, 48, 0x7d5136); B(-32, 96, 62, 98, 12, 0x33232a); for (let i = 0; i < 3; i++) B(16, 30 + i * 13, 36, 26 + i * 13, 5, 0xe8dcc0); rim = 0xa06f4a; }
    else if (s.look === 'ubend') { B(-6, 0, -6, 58, 72, 0x3f8f8b); B(-6, 60, 46, 60, 46, 0x3f8f8b); B(46, 60, 52, 8, 34, 0x3f8f8b); O(-6, 64, 13, 0xd9a552); rim = 0x7cc4bd; }
    else { B(0, 8, 52, 24, 58, 0x5a7fc0); B(-34, 40, 80, 42, 12, 0xe8dcc0); O(54, -8, 14, 0xf6f0e0); rim = 0x86a6dc; }
    O(0, 0, 47, s.full && !q ? 0x8d7f8c : s.lit > 0.2 || q ? 0xfff0a0 : rim); X.pip(x, y, R, INK.dark, 0); if (s.full && !q) { X.pip(x, y, R * 0.72, rgb([112, 84, 58]), 0); X.pip(x - 6, y - 8, R * 0.34, rgb([140, 108, 74]), 0); } X.u = false;
    if (s.dirt) for (let i = 0, n = Math.min(6, s.dirt * 2 + 1); i < n; i++) { const a = 0.4 + i * 0.47; X.pip(x + Math.cos(a) * R * 1.14, y + Math.sin(a) * R * 1.14, 7 + (i * 37 % 5), 0x6d4526, 1); }
    if (q) { X.band(x - R * 0.72, y + R * 0.72, x + R * 0.72, y + R * 0.72, 15, rim, 1); if (s.alt) for (const k of [-1, 1]) X.pip(x + k * 92, y - 8, 24 + (q.pick === k ? 8 : 3 * Math.sin(t * 12)), q.pick === k ? 0xffd0e4 : INK.press, 2); }
  }
  /** Things that fall over: as they stand, as they go, and what is left. Nothing left behind is in the way, but for a plank, which is a ramp. */
  drawProp(X, p, t) {
    const u = p.t, wob = p.down ? 0 : Math.sin(t * 1.7 + p.x) * 0.012;
    if (p.kind === 'stack') { if (p.down && u > 1.5) return; const put = (s, x, y, a, l, al) => { if (s.s) { this.item(s.s, x, y, a, s.k, l, al); return; } const [w, h, c] = s.bar, r = Math.min(w, h), e = Math.max(0, Math.max(w, h) - r) / 2, b = a + (h > w ? Math.PI / 2 : 0), cx = Math.cos(b) * e, cy = Math.sin(b) * e; X.band(x - cx, y - cy, x + cx, y + cy, r, c, l, al); if (s.label) X.pip(x, y, r * 0.30, 0xfffaf0, l, al); };
      p.pieces.forEach((s, i) => { if (!p.down) { put(s, p.x + s.x + wob * (p.h / 2 - s.y), p.y + s.y, (s.a || 0) + wob, 1, 1); return; }
      const k = 1 + (p.h / 2 - s.y) / p.h, v = p.dir * (90 + 150 * k), yy = p.y + s.y - 170 * k * u + 620 * u * u; put(s, p.x + s.x + v * u, yy, (s.a || 0) + p.dir * u * (4 + i), 3, clamp((1.5 - u) * 2, 0, 1)); }); }
    else if (p.kind === 'plank') { const e = p.down ? Math.min(1, u / 0.32) : 0, a = lerp(p.a0, p.a1, e * e) + wob * 2 + (p.down && u > 0.32 && u < 0.7 ? Math.sin(u * 50) * 0.05 * (0.7 - u) : 0), c = Math.cos(a), s = Math.sin(a), x1 = p.hx + c * p.len, y1 = p.hy + s * p.len; X.band(p.hx, p.hy, x1, y1, 18, INK.wood, 1); X.band(p.hx + s * 3, p.hy - c * 3, x1 + s * 3, y1 - c * 3, 5, 0xcf9a66, 1); X.pip(p.hx, p.hy, 11, 0xd9a552, 1); X.pip(x1 - c * 12, y1 - s * 12, 4, 0x5b3a22, 1); }
    else if (p.kind === 'web') { const [ax, ay] = p.a, [bx, by] = p.b, cloth = p.look === 'sheet', c = cloth ? 0xdfeaf0 : 0xf1edf5, L = p.down ? Math.max(0.35, 1 - u * 3) : 1;
      if (cloth) { const n = 7; for (let i = 0; i <= n; i++) { const k = i / n, x = lerp(ax, bx, k), h = p.down ? 20 + 26 * Math.abs(Math.sin(i * 2.3)) : 74 + 6 * Math.sin(i * 1.7 + t * 2), side = p.down ? (k < 0.5 ? -1 : 1) * Math.min(1, u * 4) * Math.min(k, 1 - k) * 26 : 0; if (p.down && u > 0.3 && Math.abs(k - 0.5) < 0.2) continue; X.band(x + side * 0, ay + 2, x + side, ay + h, 26, i % 2 ? 0x8fb8d0 : c, 1); } X.band(ax, ay, bx, by, 7, 0xb07a4a, 1); X.pip(ax + 6, ay, 9, INK.gold, 1); X.pip(bx - 6, by, 9, INK.gold, 1); }
      else { const mx = (ax + bx) / 2, my = (ay + by) / 2 + 20; if (!p.down) { X.band(ax, ay, bx, by, 3, c, 1, 0.9); for (let i = 0; i < 5; i++) { const k = i / 4; X.band(lerp(ax, bx, k), lerp(ay, by, k), mx + (k - 0.5) * 40, my + 34, 2.5, c, 1, 0.85); } for (let r = 1; r < 4; r++) for (let i = 0; i < 4; i++) { const f = (k) => [lerp(lerp(ax, bx, k), mx + (k - 0.5) * 40, r / 4), lerp(lerp(ay, by, k), my + 34, r / 4) + 5]; const g = f(i / 4), h = f((i + 1) / 4); X.band(g[0], g[1], h[0], h[1], 2.5, c, 1, 0.8); } X.pip(mx + 30, my + Math.sin(t * 2) * 7, 6, INK.dark, 1); }
        else for (const [x, y, s] of [[ax, ay, 1], [bx, by, -1]]) for (let i = 0; i < 3; i++) X.band(x + s * i * 14, y, x + s * i * 14 + Math.sin(t * 2.4 + i) * 7, y + (26 + i * 15) * L, 2.5, c, 1, 0.75); } }
    else if (p.kind === 'cap') { const s = p.side; X.band(p.x - s * 20, p.y, p.x + s * 2, p.y, 46, 0x9aa8ad, 1); if (p.down) X.pip(p.x + s * 5, p.y, 17, INK.dark, 1); if (!p.down) { X.band(p.x + s * 12, p.y - 22, p.x + s * 12, p.y + 22, 17, 0xd9a552, 1); X.pip(p.x + s * 18, p.y, 8, 0xf3d56a, 1); } else if (u < 1.2) { const x = p.x + s * (20 + 260 * u), y = p.y - 190 * u + 620 * u * u, c = Math.cos(u * 9) * 14, e = Math.sin(u * 9) * 14; X.band(x - c, y - e, x + c, y + e, 17, 0xd9a552, 3, clamp((1.2 - u) * 3, 0, 1)); } }
  }
  /** What lies over a poo in a side slide: bars, collars, glass. The slide itself is part of the scenery. */
  drawChute(X, r, y0, y1) {
    const K = { grille: [34, 6, 0x8f7d9c], copper: [128, 13, 0xd08a58], glass: [120, 7, 0xd8f2f4], gutter: [150, 7, 0xb4c0c4] }[r.look], P = r.path; if (!K) return; let k = 1;
    for (let s = K[0] * 0.8; s < r.len - 20; s += K[0]) { while (k < P.length - 1 && r.at[k] < s) k++; const a = P[k - 1], b = P[k], u = (s - r.at[k - 1]) / (r.at[k] - r.at[k - 1] || 1), x = lerp(a[0], b[0], u), y = lerp(a[1], b[1], u); if (y < y0 || y > y1) continue; const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / l * 42, ny = (b[0] - a[0]) / l * 42; X.band(x - nx, y - ny, x + nx, y + ny, K[1], K[2], 0); }
    if (r.look === 'glass') for (let i = 1; i < P.length; i++) if (P[i][1] > y0 && P[i][1] < y1) { X.band(P[i - 1][0], P[i - 1][1], P[i][0], P[i][1], 76, 0xbfeaf2, 0, 0.13); const a = P[i - 1], b = P[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = (b[1] - a[1]) / l * 20, ny = -(b[0] - a[0]) / l * 20; X.band(a[0] + nx, a[1] + ny, b[0] + nx, b[1] + ny, 8, 0xffffff, 0, 0.5); }
  }
  /** The way in: a round hole with a flap that opens to a push. It lights up while a press would carry the poo there. */
  drawMouth(X, r) {
    const [x, y, k] = r.from, e = this.mouths[r.id] = Math.max(0, (this.mouths[r.id] || 0) - 0.025), on = this.lined === r, R = Math.min(46, k), a = r.dir[0] * (0.12 + 1.2 * e); X.u = true; X.pip(x, y, R + 9 + (on ? 4 + 3 * Math.sin(this.time * 30) : 0), on ? 0xfff0a0 : r.used ? 0x9a8258 : INK.gold, 1); X.pip(x, y, R, INK.dark, 1); X.u = false;
    if (!r.used || e > 0) X.band(x, y - R * 0.72, x + Math.sin(a) * R * 1.3, y - R * 0.72 + Math.cos(a) * R * 1.3, R * 0.62, INK.teal, 1); X.pip(x, y - R * 0.78, 7, INK.gold, 1);
  }
  drawLadder(X, r, t, seen) {
    if (!seen(3800, 500)) return; const a = r.path[0], b = r.path[1], c = r.path[2], worn = this.sim.by.ladderflap.worn && !(this.sim.poo && this.sim.poo.ride === r); for (const s of [-44, 44]) { X.band(a[0] + s, a[1] + 30, b[0] + s, b[1], 12, 0x1f7d80, 0); X.band(b[0] + s, b[1], c[0] + s, c[1], 12, 0x1f7d80, 0); }
    const n = Math.ceil(r.len / 74); for (let i = 0; i < n; i++) { const s = (i * 74 + (worn ? 0 : t * 150)) % r.len, k = s < r.at[1] ? 0 : 1, u = (s - r.at[k]) / (r.at[k + 1] - r.at[k]), x = lerp(r.path[k][0], r.path[k + 1][0], u), y = lerp(r.path[k][1], r.path[k + 1][1], u) + 26; X.band(x - 40, y, x + 40, y, 12, worn ? INK.rest : INK.teal, 0); }
  }
  drawSnake(X, r, t, seen, q) {
    if (!seen(3300, 900)) return; const P = r.path, C = [INK.snake, INK.snake2], at = (s) => { let i = 1; while (i < P.length - 1 && s > r.at[i]) i++; const u = clamp((s - r.at[i - 1]) / (r.at[i] - r.at[i - 1]), 0, 1); return [lerp(P[i - 1][0], P[i][0], u) + Math.sin(s * 0.012 - t * 1.4) * 5, lerp(P[i - 1][1], P[i][1], u)]; };
    const bulge = q && q.ride === r ? q.s : -999, n = 46; let a = at(0); for (let i = 1; i <= n; i++) { const s = r.len * i / n, b = at(s), taper = 74 - 34 * Math.pow(i / n, 3), g = Math.exp(-(((s - bulge) / 58) ** 2)) * 46; X.band(a[0], a[1], b[0], b[1], taper + g, i % 4 === 0 ? C[1] : C[0], 0); a = b; }
    const [x, y] = r.from, shut = r.shut > 0, gape = q && q.mode === 'air' && Math.hypot(q.b.x - x, q.b.y - y) < 330 && !shut ? 1 : 0.55; X.pip(x - 6, y + 4, 62, C[0], 0); X.pip(x - 34, y - 48, 21, C[0], 0); X.pip(x + 22, y - 52, 21, C[0], 0); X.pip(x - 34, y - 52, 13, 0xfffaf0, 0); X.pip(x + 22, y - 56, 13, 0xfffaf0, 0); const ex = q ? clamp((q.b.x - x) / 60, -5, 5) : 3; X.pip(x - 34 + ex, y - 50, 7, INK.dark, 0); X.pip(x + 22 + ex, y - 54, 7, INK.dark, 0);
    if (shut) { X.band(x - 34, y + 12, x + 40, y + 6, 9, INK.dark, 0); X.pip(x + 48, y - 6, 14, C[1], 0); } else { X.pip(x + 8, y + 6, 26 + 22 * gape, INK.dark, 0); X.band(x + 2, y + 24, x + 30, y + 34 + 5 * Math.sin(t * 7), 11, 0xb8433a, 0); }
  }
}
