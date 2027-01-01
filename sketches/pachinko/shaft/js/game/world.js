// The game around the tables: whose turn it is, the slingshot, the camera, the two hands, and what there is to draw. The tables themselves are js/shaft.
import { VIEW, ANIMALS, TOILETS } from '../core/catalog.js';
import { Sim, setPace } from '../shaft/sim.js';
import { BOWL, HAND, LEDGE, toss, POOS, QUEUE, XL, XR, CX, W, H, BIG, topOf, pinsOf } from '../shaft/layout.js';
import { levelNo } from '../shaft/levels.js';
import { onMap } from '../shaft/map.js';
import { Fx, PUFF, DROP, WATER } from './fx.js';
import { Muck } from './muck.js';
import { HEAR } from '../shaft/toys/index.js';
import { Lights } from './lights.js';
import * as bling from './bling.js';

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v), lerp = (a, b, u) => a + (b - a) * u, rgb = (c, k = 1) => (clamp(c[0] * k, 0, 255) << 16) | (clamp(c[1] * k, 0, 255) << 8) | clamp(c[2] * k, 0, 255);
export const INK = { press: 0xf0227a, press2: 0xff6fae, rest: 0x8d7f8c, wall: 0xefe3cc, side: 0x5c2666, pin: 0xfffaf0, gold: 0xfabc34, bone: 0xf3ead6, teal: 0x2fb5b2, dark: 0x2a1826, wood: 0xb07a4a };
export const NORMAL = 1;      // the pace the settings call 100% (0.8 until 2026-12-31, when the owner asked for "maybe 25% faster")
const FEET = LEDGE.y + 4, c0 = (q) => rgb(ANIMALS[q.animal].poo.color), ease = (u) => { u = clamp(u, 0, 1); return u * u * u * (u * (u * 6 - 15) + 10); };
const MOVE = 1.5;      // seconds: the quickest the camera goes from one table to the next

export function createWorld(o = {}) { return new World(o); }
class World {
  /** level: 1, 2 ... table: 1 .. 5, for trying one table: every poo starts above it, without the bowl */
  constructor({ seed = 1, found = {}, queue = QUEUE, table = 0, level = 1 } = {}) {
    this.L = typeof level === 'object' ? level : levelNo(level);
    this.W = W; this.H = H; this.pace = 1; this.theme = 'bathroom'; this.mode = 'solo'; this.level = { id: 'shaft', gadgets: [], toilets: this.L.slots.map((s) => ({ t: s.bowl })) }; this.terrain = null; this.only = table;
    this.sim = new Sim({ seed, level: this.L }); this.fxs = new Fx(); this.fx = this.fxs.out; this.items = []; this.itemN = 0; this.figures = []; this.events = []; this.time = 0;
    this.cam = { x: 450, y: 700, zoom: 1 }; this.slide = null; this.look = 0; this.found = { ...found }; this.fresh = []; this.pull = null; this.held = new Map(); this.drag = null; this.pouch = { x: HAND.x, y: HAND.y, vx: 0, vy: 0 }; this.muck = new Muck(this.fxs, this.L); this.lights = new Lights(this.L); this.caps = this.sim.props.filter((p) => p.kind === 'cap');
    this.mouths = {}; this.dots = true; this.aimed = null; this.aimXY = []; this.cups = 0; this.chutes = 0; this.hot = {};
    this.state = { phase: 'aim', shot: 0, queue: queue.slice(), shooter: null, score: [0, 0], drops: [], done: false, table: -1, t: 0 }; this.phaseT = 0; this.fig = null;
    this.resize(); this.deal(true); this.cam.y = this.camGoal(); this.draw();
  }
  emit(type, x, y, o) { this.events.push({ type, x, y, ...o }); }
  go(p) { this.state.phase = p; this.phaseT = 0; }
  /** One size for all of it: a whole table, with the end of the floor above it and the top of the next one */
  resize() { this.cam.zoom = Math.min(VIEW.w / 900, VIEW.h / 1540); this.vh = VIEW.h / this.cam.zoom; }
  find(k) { if (this.found[k]) return; this.found[k] = 1; this.fresh.push(k); this.emit('found', this.cam.x, this.cam.y, { id: k }); }

  /* ------------------------------------------------------------ turns */
  deal(first) {
    const st = this.state, id = st.queue.shift(); if (!id) { st.shooter = null; st.done = true; this.go('over'); this.emit('over', CX, this.cam.y); return; }
    st.shooter = id; st.shot++; this.look = 0; if (this.only) { this.fig = null; this.sim.table(this.only - 1, id); this.go('fall'); this.state.table = this.only - 1; this.slide = null; this.travel(0); this.cam.y = this.camGoal(); return; }
    this.fig = { id, x: first ? HAND.x - 74 : -90, y: FEET, face: 1, pose: first ? 'idle' : 'walk', poseT: 0, pull: 0, aim: 0, scale: 0.92, player: 0, mood: 'angry', near: true, away: false, lookY: 0, grip: null }; this.go(first ? 'aim' : 'walk');
  }
  setPose(p) { const f = this.fig; if (f && f.pose !== p) { f.pose = p; f.poseT = 0; } }
  /** dt: a sixtieth of a second of the player's time. pace: how fast the game's own time runs (NORMAL is the usual): the poo, the parts, the marks, the words and the camera all go by it. The thrower and the turns go by the player's own time. */
  step(dt) {
    const own = dt * 0.9; dt *= this.pace; setPace(this.pace);
    this.events.length = 0; this.time += dt; this.phaseT += own; const st = this.state, sim = this.sim; st.t = this.time;
    for (let i = 0; i < 2; i++) sim.step(); this.hear();
    const q = sim.poo, on = q && q.alive; st.table = on && q.mode !== 'bowl' ? q.table : -1; if (on) this.trail(q, dt); if (sim.twin) this.trail(sim.twin, dt); this.travel(own);
    if (st.phase === 'walk') { this.fig.x = Math.min(HAND.x - 74, this.fig.x + 220 * own); if (this.fig.x >= HAND.x - 74 && this.phaseT > 1) { this.setPose('idle'); this.go('aim'); this.emit('load', HAND.x, HAND.y); } }
    if (st.phase === 'land' && this.phaseT > (st.drops.at(-1).points >= 5000 ? 2.4 : 1.7)) this.deal(false);
    this.muck.step(dt, sim.poo, this.cam.y - this.vh * 0.6, this.cam.y + this.vh * 0.6, this.caps); this.lights.step(dt); bling.step(this, dt); this.sling(own); this.camera(st.phase === 'fall' ? dt : own); this.sight(); this.fxs.step(dt); this.draw();
  }
  /** A poo rolls along a flipper that is down: where would a flip send it, this very moment? Of two, the one that lies on a flipper */
  sight() {
    const S = this.sim; let lies = false; this.aimed = null; for (const q of S.balls) { const p = S.under(q); if (!p) continue; lies = true; if (p.on && Math.hypot(q.b.vx, q.b.vy) < 30) this.lay = p.id; if (!p.on && !this.aimed) this.aimed = S.shot(p, this.aimXY, undefined, q); } if (!lies) this.lay = null;
  }
  /** What the tables say happened -> words, bits, and events the sound knows. */
  hear() {
    const E = this.sim.events, X = this.fxs, st = this.state; let flips = 0;
    for (const e of E) {
      const { x, y } = e, q = e.twin && this.sim.twin || this.sim.poo;      /* whose it is: of two, the second one's are marked */ bling.hear(this, e, q);      /* the lamps and the music that answers hear everything */
      if (HEAR[e.type]) { HEAR[e.type](this, e, q); continue; }      /* a toy's own event: its file says what becomes of it (js/shaft/toys/) */
      if (e.type === 'pin' && e.nail) { this.emit('bounce', x, y, { speed: Math.max(260, e.speed), material: 'wood' }); if (e.gold) { this.emit('chain', x, y, { n: 6 }); X.burst(['star'], x, y, 6, 260, 0.6, 0.35, 0.1, 0, 500, 1); } }
      else if (e.type === 'tulip') { this.emit('food', x, y); X.burst(['star'], x, y, 8, 300, 0.7, 0.4, 0.1, 0, 500, 1); }
      else if (e.type === 'target') { this.emit('bounce', x, y, { speed: 500, material: 'wood' }); this.emit('chain', x, y, { n: 3 }); X.burst(PUFF, x, y, 3, 140, 0.4, 0.3, 0.8, 0xffffff, 0, 3, 0.5); }
      else if (e.type === 'gate') { this.emit('sweep', x, y); X.text(CX, y - 60, `${e.name} is open`, 'trick', 1.4); X.burst(['star'], x, y, 9, 340, 0.7, 0.4, 0.1, 0, 500, 1); }
      else if (e.type === 'pin') { if (e.speed > 120) this.emit('bounce', x, y, { speed: e.speed * 0.8, material: 'wood' }); }
      else if (e.type === 'bounce') this.emit('bounce', x, y, { speed: e.speed, material: e.material === 'wood' ? 'wood' : e.material === 'soft' ? 'soap' : 'dirt' });
      else if (e.type === 'smack') { const o = e.body, c = Math.cos(o.a), s = Math.sin(o.a); this.dab(o, clamp((x - o.x) * c + (y - o.y) * s, -(o.w || 40) / 2 + 8, (o.w || 40) / 2 - 8), (Math.random() - 0.5) * 9, q); this.muck.bead(x, y + 14, 4 + 2 * Math.random(), c0(q), 1); X.burst(DROP, x, y, 4, 200, 0.45, 0.8, 0.25, c0(q), 1000, 0.4); }
      else if (e.type === 'hit') this.splat(e, q); else if (e.type === 'skid') this.skid(e, q);
      else if (e.type === 'jet') { this.emit('spring', x, y); this.emit('fan', x, y); for (let i = 0; i < 30; i++) X.part(DROP[i & 1], x + (Math.random() - 0.5) * 60, y - 10, 60 + Math.random() * 160, -420 - Math.random() * 760, 0.75, 1.5, 0.6, 0x9fe6f2, 900, 0.3, 0.95); }
      else if (e.type === 'rim') { this.emit('bounce', x, y, { speed: 260, material: 'tile' }); X.burst(WATER, x, y, 5, 160, 0.4, 0.5, 0.2, 0, 700, 1); }
      else if (e.type === 'drain') { this.emit('flush', x, y, { toilet: 'toilet' }); X.burst(WATER, x, y, 10, 220, 0.5, 0.7, 0.2, 0, 700, 1); }
      else if (e.type === 'bump') { { const s = this.sim.spots.find((s) => s.kind === 'bumper' && s.x === x && s.y === y), a = Math.atan2(q.b.y - y, q.b.x - x) + (Math.random() - 0.5); if (s) this.dab(s, Math.cos(a) * s.r * 0.7, Math.sin(a) * s.r * 0.7, q, s.r * (0.2 + 0.16 * Math.random())); this.muck.bead(x, y + (s ? s.r : 20), 5, c0(q), 2); } this.emit('chain', x, y, { n: Math.min(9, e.n) }); X.burst(['star'], x, y, 3, 280, 0.5, 0.32, 0.1, 0, 500, 1); }
      else if (e.type === 'boing') this.emit('spring', x, y);
      else if (e.type === 'lump') this.emit('splat', x, y, { size: 0.6 });
      else if (e.type === 'crumble') { this.emit('crumble', x, y); X.burst(DROP, x, y, 8, 240, 0.6, 1, 0.3, rgb(ANIMALS[q.animal].poo.color), 900, 0.4); }
      else if (e.type === 'food') { this.emit('food', x, y); X.burst(['star'], x, y, 7, 320, 0.7, 0.4, 0.1, 0, 500, 1); }
      else if (e.type === 'cup') { this.cups++; this.emit('pipe', x, y, { out: false }); this.emit('plop', x, y, { toilet: 'potty', points: 0, bounces: 0 }); X.text(x, y - 74, e.name, 'trick', 1.1); X.burst(DROP, x, y, 5, 200, 0.5, 0.8, 0.2, c0(q), 900, 0.4); }
      else if (e.type === 'tick') { this.emit('chain', x, y, { n: e.n * 2 }); if (e.points) X.text(x + (e.n - 2) * 34, y - 40, `+${e.points}`, 'small', 0.7); }
      else if (e.type === 'spat') { this.emit('spring', x, y); this.emit('squat', x, y, { animal: q.animal }); this.muck.string(x, y, c0(q), 15); { const s = this.sim.spots.find((s) => s.id === e.id); s.dirt = (s.dirt || 0) + 1; for (let i = 0; i < 3; i++) this.muck.run(x + (i - 1) * 20, y + 34, 4 + 3 * Math.random(), 60 + 110 * Math.random(), 60, c0(q)); this.muck.bead(x, y + 46, 7, c0(q), 4); } const l = Math.hypot(e.vx, e.vy) || 1; for (let i = 0; i < 12; i++) { const v = 160 + Math.random() * 380, s = (Math.random() - 0.5) * 0.7; X.part(i % 3 ? DROP[i & 1] : PUFF[i % 3], x, y, (e.vx / l - e.vy / l * s) * v, (e.vy / l + e.vx / l * s) * v, 0.5, 0.7, 0.25, i % 3 ? c0(q) : 0xffffff, 700, 0.6, i % 3 ? 1 : 0.5); } }
      else if (e.type === 'topple') { X.text(x, y - 70, e.name, 'trick', 1); this.emit(e.kind === 'web' ? 'fan' : e.glass ? 'crumble' : 'crater', x, y, { radius: 24 }); if (e.kind !== 'web') { X.shake = Math.max(X.shake, 3); X.burst(PUFF, x, y, 4, 170, 0.45, 0.35, 0.9, 0xffffff, 0, 3, 0.55); } if (e.glass) X.burst(DROP, x, y, 14, 380, 0.7, 0.55, 0.2, 0xd8f4ff, 1100, 0.3); }
      else if (e.type === 'nudge') { this.emit('crater', x, y, { radius: 40 }); X.shake = 7; X.text(x, y - 60, 'Tilt!', 'small'); X.burst(PUFF, x, y, 6, 200, 0.5, 0.4, 1, 0xffffff, 0, 3, 0.7); }
      else if (e.type === 'plunger') X.text(CX, y - 200, 'Plunged. Time is up', 'big', 1.6);
      else if (e.type === 'fire') this.emit('fire', x, y, { power: e.power, animal: e.animal });
      else if (e.type === 'land') this.landed(e);
      else if (e.type === 'drop') { if (e.what) continue; this.emit('pipe', x, y, { out: true }); X.burst(DROP, x, y, 12, 260, 0.5, 0.7, 0.2, 0x9fe6f2, 900, 0.5); }
      else if (e.type === 'flip') { if (!this.L.runs || flips++ < 2) { this.emit('spring', x, y); const p = this.sim.by[e.id]; if (p && p.seg) this.emit('whip', x, y); } }      /* four on one hand are not four times as loud */
      else if (e.type === 'split') { const c = c0(q);      /* its sound: js/game/bling.js */ X.shake = Math.max(X.shake, 3); X.text(x, y - 130, 'Two of them!', 'trick', 1.2); for (let i = 0; i < 22; i++) { const s = i & 1 ? 1 : -1; X.part(i % 4 ? DROP[i & 1] : 'star', x, y, s * (90 + Math.random() * 330), -60 - Math.random() * 300, 0.6, 0.9, 0.25, i % 4 ? c : 0, 900, 0.5); } X.burst(PUFF, x, y, 6, 220, 0.45, 0.4, 1, 0xffffff, 0, 3, 0.7); this.fxs.mark(0, x, y, q.r * 2.2, q.r * 1.7, 0, c); }
      else if (e.type === 'split-gone') { X.burst(PUFF, x, y, 9, 210, 0.55, 0.45, 1.2, 0xffffff, 0, 3, 0.8); X.burst(DROP, x, y, 8, 260, 0.5, 0.7, 0.2, c0(q), 900, 0.4); if (e.how === 'slot') { const s = this.L.slots[this.L.exits.find((r) => r.id === e.id).slot]; this.emit('plop', x, y, { toilet: s.bowl, points: e.points, bounces: 0 }); this.emit('flush', x, y, { toilet: s.bowl }); } const r = this.sim.poo; if (r && r.alive) X.part('star', r.b.x, r.b.y - 20, 0, -90, 0.6, 0.8, 0.2, 0, 0, 0); }
      else if (e.type === 'shot') { const p = this.sim.by[e.id]; if (this.lay === e.id) this.find('catch'); this.lay = null; X.burst(PUFF, x, y + q.r, 4, 180, 0.35, 0.3, 0.8, 0xffffff, 0, 3, 0.5); const m = p.muck || (p.muck = []); if (m.length < 7) m.push([e.u * p.len, 0, 5 + 4 * Math.random(), c0(q)]); }
      else if (e.type === 'score') { if (e.what !== 'chute') X.text(x, y - 44, `+${e.points}`, /bumper|out|gold|target|tulip|peg|tile|gunk|hair/.test(e.what) ? 'small' : 'score', e.what === 'bumper' ? 0.7 : 1.1); }
      else if (e.type === 'ride') { this.emit('pipe', x, y, { out: e.out }); if (e.out) this.muck.string(x, y, c0(q), 13); X.burst(PUFF, x, y, 5, 160, 0.5, 0.4, 1, 0xffffff, 0, 3, 0.6); }
      else if (e.type === 'chute') { const k = 'chute.' + e.id, fresh = !this.found[k], r = this.sim.exit[e.id]; this.found[k] = 1; this.mouths[e.id] = 1; this.chutes++; this.emit('sweep', x, y); X.text(CX, y - 96, e.name, fresh ? 'big' : 'trick', 1.5); X.text(CX, y - 20, e.n > 1 ? `+${r.pay * e.n}  (${e.n} in a row)` : `+${r.pay}`, 'score', 1.5); X.burst(['star'], x, y, fresh ? 18 : 10, 420, 0.8, 0.45, 0.1, 0, 500, 1);
        if (e.n >= 3) this.find('row'); if (e.skip) this.find('skip'); if (this.L.finds[e.id]) this.find(this.L.finds[e.id]); if (q.chutes >= 5) this.find('five'); }
    }
    E.length = 0;
  }
  landed(e) {
    const q = this.sim.poo, s = this.L.slots[e.slot], X = this.fxs, st = this.state; st.score[0] += q.total; this.bestRun = Math.max(this.bestRun || 0, q.best || 0); this.splits = (this.splits || 0) + (q.splits || 0); st.drops.push({ animal: q.animal, slot: e.slot, name: s.name, points: q.points, extra: q.extra, total: q.total, mult: q.mult, time: q.fall, path: q.path }); this.go('land'); this.dropT = 0; const c = rgb(ANIMALS[q.animal].poo.color);
    { this.emit('plop', e.x, e.y, { toilet: s.bowl, points: q.points, bounces: 0 }); this.emit('flush', e.x, e.y, { toilet: s.bowl }); X.text((s.x0 + s.x1) / 2, this.L.slotY - 60, `${s.name}  +${q.points}`, e.points >= 5000 ? 'big' : 'toilet', 2); const n = e.points >= 5000 ? 34 : 16; for (let i = 0; i < n; i++) X.part(DROP[i & 1], e.x + (Math.random() - 0.5) * 40, this.L.bowlY - 60, (Math.random() - 0.5) * 420, -260 - Math.random() * 620, 0.9, 1.2, 0.5, i % 3 ? 0x8fdcec : c, 1300, 0.2); if (s.points >= 5000) { X.shake = 8; this.emit('cheer', e.x, e.y, { animal: q.animal }); } }
  }  /* ------------------------------------------------------------ poop that stays */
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
    q.wet = (q.wet || 0) + dt * v; if (q.wet > 46 && v > 330) { q.wet = 0; const c = rgb(ANIMALS[q.animal].poo.color, 0.9), a = Math.atan2(q.b.vy, q.b.vx); if (Math.random() < 0.62) this.fxs.mark(1, q.b.x + (Math.random() - 0.5) * q.r, q.b.y - q.b.vy * 0.02, 16 + v * 0.03, q.r * (0.10 + 0.14 * Math.random()), a, c); else this.fxs.mark(2, q.b.x + (Math.random() - 0.5) * q.r * 2.4, q.b.y, 2.5 + 4 * Math.random(), 3 + 5 * Math.random(), 0, c); } q.tr = (q.tr || 0) + dt * v / 34; while (q.tr > 1) { q.tr--; this.fxs.part(DROP[(this.time * 60 | 0) & 1], q.b.x + (Math.random() - 0.5) * q.r, q.b.y, 0, 0, 0.4, 0.7 * q.r / 24, 0.2, rgb(ANIMALS[q.animal].poo.color), 160, 1, 0.55, q.layer ? 1 : 0); } }

  /* ------------------------------------------------------------ the throw: drag back, let go. How hard is how far to the right it lands */
  sling(dt) {
    const f = this.fig, q = this.pouch, st = this.state; if (!f) return; const p = this.pull; f.poseT += dt; const tx = HAND.x + (p ? p.dx * 0.55 : 0), ty = HAND.y + (p ? p.dy * 0.55 : 0);
    for (let i = 0; i < 2; i++) { q.vx += ((tx - q.x) * 1400 - q.vx * (p ? 60 : 34)) * dt / 2; q.vy += ((ty - q.y) * 1400 - q.vy * (p ? 60 : 34)) * dt / 2; q.x += q.vx * dt / 2; q.y += q.vy * dt / 2; }
    f.grip = q; f.away = f.pose === 'walk'; f.near = st.phase === 'aim' || st.phase === 'pull';
    if (st.phase === 'pull') { this.setPose('pull'); f.pull = p.power; f.aim = p.angle; this.emit('stretch', q.x, q.y, { pull: p.power }); } else if (st.phase === 'aim') this.setPose('idle'); if (f.pose === 'fire' && f.poseT > 0.55) this.setPose('watch');
    const poo = this.sim.poo; if (poo && poo.alive) f.lookY = clamp((f.y - 120 - poo.b.y) / 400, -1, 1);
  }
  setPull(x, y) { const p = this.pull; let dx = x - p.x0, dy = y - p.y0; const l = Math.hypot(dx, dy), m = HAND.maxPull; p.len = Math.min(l, m); if (l > m) { dx *= m / l; dy *= m / l; } p.dx = dx; p.dy = dy; p.power = clamp((p.len - 20) / (m - 20), 0, 1); p.angle = Math.atan2(-dy, Math.max(30, -dx)); }
  fire(angle, power) { const st = this.state; this.pull = null; this.sim.launch(st.shooter, angle, power); this.fig.pose = 'fire'; this.fig.poseT = 0; this.fig.pull = power; this.fig.aim = angle; this.look = 0; this.go('fall'); }
  /* ------------------------------------------------------------ the camera: a table stands still while the poo is in it; between two tables it slides, once */
  /** where it stands for table n (-1: the bowl). What is left over of a tall screen goes to the top first, under the score */
  place(n) { const spare = Math.max(0, this.vh - 1500), over = n < 0 ? 120 : 16 + Math.min(spare, 140 + Math.max(0, spare - 140) * 0.5); return Math.min((n < 0 ? 0 : topOf(n)) - over, H + 40 - this.vh) + this.vh / 2; }
  /** The way from one table to the next: it is as far along as the poo is, down through the pipe and the pins, but never quicker than MOVE, and it does not turn back. dt: the player's own seconds */
  travel(dt) {
    const q = this.sim.poo, st = this.state; if (st.phase !== 'fall' || !q || !q.alive || q.mode === 'bowl') { this.slide = null; return; } let s = this.slide; const r = q.mode === 'ride' && q.ride.to > q.ride.table && q.ride.to < 5 ? q.ride : null;
    if (r && (!s || s.of !== r)) s = this.slide = { of: r, c0: this.cam.y, from: r.table, to: r.to, y0: q.b.y, y1: r.kind === 'chute' ? r.lands[1] : topOf(r.to) + 30, at: 0, v: 0, u: 0 }; else if (q.pins && !s) s = this.slide = { of: 0, c0: dt ? this.cam.y : this.place(q.table - 1), from: q.table - 1, to: q.table, y0: q.table ? topOf(q.table - 1) + 1290 : BOWL.mouth, y1: topOf(q.table) + 30, at: 0, v: 0, u: 0 };
    if (!s) return; s.u = Math.max(s.u, clamp((q.b.y - s.y0) / (s.y1 - s.y0), 0, 1)); if (!r && !q.pins) s.u = 1; if (!dt) { s.at = s.u; return; }
    const w = 6; s.v = clamp(s.v + (w * w * (s.u - s.at) - 2 * w * s.v) * dt, 0, 1 / MOVE); s.at += s.v * dt; if (s.at > 0.995 && s.u === 1) this.slide = null;
  }
  camGoal() { const st = this.state, s = this.slide; return st.phase === 'fall' ? s ? lerp(s.c0, this.place(s.to), ease(s.at)) : this.place(st.table) : st.phase === 'land' || st.phase === 'over' ? this.place(4) : this.place(-1) + this.look; }
  camera(dt) {
    const c = this.cam, st = this.state, g = this.camGoal();
    if (st.phase === 'aim' || st.phase === 'pull') { c.y += (g - c.y) * (1 - Math.exp(-dt * 12)); this.cv = 0; } else if (st.phase === 'fall') { c.y += (g - c.y) * (this.slide ? 1 : 1 - Math.exp(-dt * 12)); this.cv = 0; }
    else { const w = 3.6, a = w * w * (g - c.y) - 2 * w * this.cv; this.cv += a * dt; c.y += this.cv * dt; if (Math.abs(g - c.y) < 0.3 && Math.abs(this.cv) < 4) { c.y = g; this.cv = 0; } }      // a spring without overshoot
    const s = this.fxs.shake; c.x = 450 + (s ? Math.sin(this.time * 71) * s : 0);
  }
  /* ------------------------------------------------------------ the two hands */
  hold(hand, on) { this.sim.hold(hand, on); }
  /** who: a finger or a key. The same hand may be held by two of them: it comes down when the last one lets go */
  grab(who, hand) { this.held.set(who, hand); if (this.state.phase === 'fall') this.hold(hand, true); }
  free(who) { const h = this.held.get(who); if (!h) return false; this.held.delete(who); if (![...this.held.values()].includes(h)) this.hold(h, false); return true; }
  freeAll() { for (const k of [...this.held.keys()]) this.free(k); }
  pointer(kind, x, y, info = {}) {
    const st = this.state, id = info.id ?? 0;
    if (kind === 'down') {
      if (st.phase === 'fall') { this.grab(id, info.sx < VIEW.w / 2 ? 'L' : 'R'); return; }
      if (st.phase === 'land' && this.phaseT > 0.7) { this.deal(false); return; }
      if (st.phase === 'aim' && info.sx != null) { const n = onMap(info.sx, info.sy); if (n >= -1) { this.lookAt(n); return; } }
      if (st.phase === 'aim') { if (this.look > 300) this.drag = { id, sy: info.sy ?? 0, look: this.look }; else { this.pull = { id, x0: x, y0: y, dx: 0, dy: 0, len: 0, power: 0, angle: 0 }; this.go('pull'); } }
    } else if (kind === 'move') {
      if (this.pull && this.pull.id === id) this.setPull(x, y); else if (this.drag && this.drag.id === id) this.pan(this.drag.look - ((info.sy ?? 0) - this.drag.sy) / this.cam.zoom);
    } else {
      if (this.free(id)) return; if (this.drag && this.drag.id === id) this.drag = null;
      if (this.pull && this.pull.id === id) { const p = this.pull; if (kind === 'up' && p.len > 22) this.fire(p.angle, p.power); else { this.pull = null; this.go('aim'); } }
    }
  }
  /** Looking down the shaft before a throw */
  pan(to) { if (this.state.phase === 'aim') this.look = clamp(to, 0, this.place(4) - this.place(-1)); }
  lookAt(n) { this.pan(this.place(n) - this.place(-1)); }
  wheel(d) { this.pan(this.look + d * 1.6); }
  key(code, down) {
    const st = this.state, hand = code === 'ArrowLeft' || code === 'KeyA' ? 'L' : code === 'ArrowRight' || code === 'KeyD' ? 'R' : code === 'Space' ? 'LR' : '';
    if (hand) { for (const h of hand) { if (down) this.grab(code + h, h); else this.free(code + h); } if (down && code === 'Space' && st.phase === 'land' && this.phaseT > 0.7) this.deal(false); return; }
    if (down && (code === 'ArrowDown' || code === 'ArrowUp') && st.phase === 'aim') { const s = code === 'ArrowDown' ? 1 : -1; let n = -1; while (n < 4 && this.place(n + 1) - this.place(-1) <= this.look + 2) n++; this.lookAt(clamp(n + s, -1, 4)); }
  }

  /* ------------------------------------------------------------ what there is to draw */
  item(s, x, y, a = 0, k = 1, layer = 1, al = 1, tint = 0, fx = 1, glow = 0) { const i = this.items[this.itemN] || (this.items[this.itemN] = { dmg: 0 }); i.s = s; i.x = x; i.y = y; i.a = a; i.k = k; i.layer = layer; i.al = al; i.tint = tint; i.fx = fx; i.glow = glow; this.itemN++; }
  line(p, w, color, layer, al) { for (let i = 1; i < p.length; i++) this.fxs.band(p[i - 1][0], p[i - 1][1], p[i][0], p[i][1], w, color, layer, al); }  draw() {
    const X = this.fxs, S = this.sim, c = this.cam, y0 = c.y - this.vh * 0.6, y1 = c.y + this.vh * 0.6, st = this.state, t = this.time, seen = (y, m = 200) => y > y0 - m && y < y1 + m; this.itemN = 0; X.start();
    const poo = S.poo, two = S.twin, inn = poo && poo.alive, ride = inn && poo.mode === 'ride' ? poo.ride : null, cupped = (s) => (inn && poo.cup === s ? poo : two && two.cup === s ? two : null);
    /* behind. What never moves (the rooms, the walls, the pins, the pipes) is js/render/rooms.js */
    for (const l of S.lumps) if (seen(l.y, 30)) { const c = ANIMALS[l.c].poo.color; X.pip(l.x, l.y, l.r + 1.5, rgb(c, 0.75), 1); X.pip(l.x - l.r * 0.2, l.y - l.r * 0.25, l.r * 0.72, rgb(c, 1.15), 1); }
    for (const e of S.exits) if (e.path) { if (seen((e.zone ? e.zone[2] : e.from[1]), 90)) e.kind === 'chute' ? this.drawMouth(X, e) : this.drawDrain(X, e, ride === e); if (seen(e.lands[1], 60)) this.drawEnd(X, e, ride === e); }
    this.muck.draw(X, t, y0, y1, poo);
    /* things to hit */
    for (let n = 0; n < 5; n++) if (seen(topOf(n), 40)) this.drawFlaps(X, topOf(n), inn && !ride && poo.table === n ? (two && Math.abs(two.b.y - topOf(n)) < Math.abs(poo.b.y - topOf(n)) ? two : poo) : null, t);
    for (const u of S.nails) if (u.lit > 0 && seen(u.y, 20)) { const k = clamp(u.lit, 0, 1); X.pip(u.x, u.y, u.r + 9 * k, u.gold ? 0xfabc34 : 0xfff0a0, 0, 0.55 * k); X.pip(u.x, u.y, u.r * 0.95, 0xfffbe0, 1, k); }
    for (const w of this.L.walls) if (w.kind === 'belt' && seen(w.p[0][1], 60)) this.drawBelt(X, w, t);
    for (const s of S.spots) if (seen(s.y)) {
      if (s.kind === 'target') { this.drawTarget(X, s); continue; } if (s.kind === 'tulip') { this.drawTulip(X, s, t); continue; } if (s.slide) X.band(s.slide[0], s.y, s.slide[1], s.y, 9, INK.dark, 0, 0.55);
      if (s.kind === 'bumper') { const k = s.r * (1 + 0.16 * Math.max(0, s.lit) * Math.sin(t * 40)), on = s.lit > 0.2; X.pip(s.x, s.y, k, on ? 0xfff0a0 : INK.pin, 1); X.pip(s.x, s.y, k * 0.76, on ? 0xffffff : INK.teal, 1); X.pip(s.x, s.y, k * 0.42, on ? 0xfff0a0 : 0xd9a552, 1); if (s.muck) for (const [u, v, r, c] of s.muck) { X.pip(s.x + u, s.y + v, r, c, 1); X.pip(s.x + u * 0.94 + 2, s.y + v + r * 0.9, r * 0.55, c, 1); } }
      else this.drawCup(X, s, t, cupped(s)); }
    for (const p of S.props) if (seen(p.y, 200)) this.drawProp(X, p, t);
    this.lights.draw(X, t, seen); for (const o of S.toys) if (o.K.draw && o.box[3] > y0 - 60 && o.box[1] < y1 + 60) o.K.draw(X, o, t, this);
    S.snacks.forEach((s, i) => { if (!s.gone && inn && seen(s.y)) this.item(i & 1 ? 'food.marshmallow' : 'food.gum', s.x, s.y + Math.sin(t * 3 + i) * 5, 0, 1.05, 2, 1, 0, 1, 0.35); });
    for (const p of S.parts) if (seen(p.y, 260)) this.drawPart(X, p, t);
    /* the bowls */
    if (seen(this.L.bowlY, 300)) for (const s of this.L.slots) { const d = TOILETS[s.bowl], x = (s.x0 + s.x1) / 2, off = s.bowl === 'throne' ? -9 : s.bowl === 'toilet' ? -11 : 0, y = (this.L.slotY + 330) - d.h * s.k / 2, g = s.points >= 5000 ? 0.12 + 0.1 * Math.sin(t * 3) : 0; this.item('toilet.' + s.bowl, x + off * s.k, y, 0, s.k, 1, 1, 0, 1, g); this.item(`toilet.${s.bowl}.front`, x + off * s.k, y, 0, s.k, 3); }
    /* the poo */
    for (const q of two ? [two, poo] : [poo]) if (inn && q.mode !== 'bowl' && q.k > 0.4) { const r = q.r * q.vis * q.k, l = q.layer ? 1 : 0, u = q.born == null ? 1 : (S.t - q.born) / 0.5; X.u = !l; if (u < 1) X.pip(q.b.x, q.b.y, r + 15 + 46 * u, 0xfff0a0, l, 0.5 * (1 - u)); X.pip(q.b.x, q.b.y, r + 15, 0xfff3d6, l, 0.3); X.pip(q.b.x, q.b.y, r + 7, 0xfff3d6, l, 0.75); X.u = false; }      // a pale spot behind it, so the eye never loses it; just after a split it swells for a moment
    if (two) this.drawPoo(two.animal, two.b.x, two.b.y, two.b.a, two.vis, two.layer === 0 ? 0 : 2, 1, true);
    if (inn) this.drawPoo(poo.animal, poo.b.x, poo.b.y, poo.b.a, poo.vis * poo.k, poo.layer === 0 ? 0 : 2, 1, true);
    else if (poo && st.phase === 'land') { this.dropT += 1 / 60 * this.pace; const u = this.dropT, s = this.L.slots[poo.slot], tx = (s.x0 + s.x1) / 2 + (s.bowl === 'throne' ? 10 : s.bowl === 'toilet' ? 12 : 0), yy = poo.y + poo.vyEnd * u + 700 * u * u, stop = this.L.bowlY + 70; if (yy < stop) this.drawPoo(poo.animal, lerp(poo.x, tx, clamp(u * 5, 0, 1)), yy, poo.a, 1, 2, 1); }
    /* the launch */
    X.out.bowl = { ...BOWL, foot: BOWL.mouth - BOWL.y, t, swirl: inn && poo.mode === 'bowl' ? 1 : 0.25 }; this.figures.length = 0;
    if (seen(HAND.y, 400) && !this.only) { const q = this.pouch; if (st.phase === 'aim' || st.phase === 'pull') this.drawPoo(st.shooter, q.x, q.y, this.pull ? this.pull.angle : 0.2, 1, 2, 1); if (this.fig) this.figures.push(this.fig); }
    /* dots: the start of the throw, or where a flip would send it */
    const D = this.fx.dots, a = this.dots && this.aimed; D.n = 0; if (this.pull && this.pull.len > 22) { const p = this.pull, s = toss(POOS[st.shooter], p.angle, p.power), end = s.fly; for (let i = 0; i < 34; i++) { const a = s.at(end * (i + 1) / 34); D.xy[i * 2] = a.x; D.xy[i * 2 + 1] = a.y; D.n = i + 1; } }       // as far as where it lands
    else if (a) { let far = 64; if (this.L.runs) { let top = 1; while (top + 2 < a.n && a.xy[top + 2] <= a.xy[top]) top += 2; far = top + 1; while (far < a.n && a.xy[far + 1] < a.xy[top] + 90) far += 2; }      // on the newer levels: over the top of the lob and a little down again
      const m = Math.min(D.xy.length, a.exit ? a.n : Math.min(a.n, far)); for (let i = 0; i < m; i++) D.xy[i] = a.xy[i]; D.n = m >> 1; }
    X.end();
  }
  drawPoo(id, x, y, a, vis, layer, al, plain) { const d = POOS[id], c = ANIMALS[id].poo, k = d.w ? d.w / c.w : d.r / c.r; if (al > 0) this.item('poo.' + id, x, y, a, k * vis, layer, al, layer || plain ? 0 : 0xb8a8b4); }  drawPart(X, p, t) {
    const bar = (q, w, k) => { const c = Math.cos(q.a) * q.w / 2, s = Math.sin(q.a) * q.w / 2; X.band(q.x - c, q.y - s, q.x + c, q.y + s, w, k, 1); };
    if (p.seg) {      // a whip: each piece thinner than the one before, a white pin at the hinge, and a coil where each further piece hangs on its spring
      const col = p.on ? INK.press2 : INK.press, n = p.pose.length; p.pose.forEach((j, i) => { const c = Math.cos(j.a), s = Math.sin(j.a), l = i === n - 1 ? j.len - 9 : j.len; X.band(j.x, j.y, j.x + c * l, j.y + s * l, [33, 25, 20][i], col, 1); });
      p.pose.forEach((j, i) => { if (!i) { X.pip(j.x, j.y, 15, 0xfffaf0, 1); return; } const a = (j.a + p.pose[i - 1].a) / 2, c = Math.cos(a), s = Math.sin(a), w = 21 - 3 * i; for (const d of [-7, 0, 7]) X.band(j.x + c * d - s * w * 0.66, j.y + s * d + c * w * 0.66, j.x + c * d + s * w * 0.66, j.y + s * d - c * w * 0.66, 4.5, 0xfffaf0, 1); });
      if (p.muck) for (const [u, , r, k] of p.muck) { let i = n - 1; while (i > 0 && u < p.pose[i].at) i--; const j = p.pose[i], l = clamp(u - j.at, 0, j.len - 8); X.pip(j.x + Math.cos(j.a) * l, j.y + Math.sin(j.a) * l - 5, r, k, 1); } return; }
    if (p.kind === 'flipper') { const c = Math.cos(p.ang), s = Math.sin(p.ang), col = p.on ? INK.press2 : INK.press, L = p.len - 12; X.band(p.x, p.y, p.x + c * L * 0.55, p.y + s * L * 0.55, 34, col, 1); X.band(p.x, p.y, p.x + c * L, p.y + s * L, 25, col, 1); X.pip(p.x, p.y, 15, 0xfffaf0, 1); if (p.muck) for (const [u, , r, k] of p.muck) if (r > 1) X.pip(p.x + c * Math.min(u, L), p.y + s * Math.min(u, L) - 6, r, k, 1); return; }
    if (p.kind === 'gate') { const u = p.open, k = 1 - u * 0.86, x = lerp(p.a[0], p.b[0], k), y = lerp(p.a[1], p.b[1], k); X.band(p.a[0], p.a[1], x, y, 17, 0xe8663a, 1); const n = Math.max(1, Math.floor(p.len * k / 30)); for (let i = 0; i <= n; i++) X.pip(lerp(p.a[0], x, i / n), lerp(p.a[1], y, i / n), 5, 0xfffaf0, 1); X.pip(p.a[0], p.a[1], 12, INK.dark, 1); X.pip(p.a[0], p.a[1], 8, INK.gold, 1); return; }
    if (p.kind === 'tip') { bar(p.bodies[0], 20, INK.wood); X.band(p.x, p.y + 6, p.x, p.y + 36, 18, INK.teal, 1); X.pip(p.x, p.y, 14, 0xfffaf0, 1); }
    else if (p.kind === 'cross') { for (const q of p.bodies) bar(q, 20, INK.teal); X.pip(p.x, p.y, 17, 0xfffaf0, 1); }
    else if (p.kind === 'jet') { const full = clamp(p.t / p.every, 0, 1); X.band(p.x - 26, p.y + 30, p.x + 26, p.y + 30, 24, INK.teal, 1); X.band(p.x, p.y + 28, p.x, p.y + 4, 26, INK.teal, 1); X.pip(p.x, p.y - 6, 10, INK.dark, 1); if (!p.on && Math.random() < 0.3 * full) this.fxs.part(DROP[0], p.x, p.y - 12, (Math.random() - 0.5) * 40, -160 * full, 0.35, 0.5, 0.2, 0x9fe6f2, 500); }
    for (const q of p.bodies) if (q.muck) { const c = Math.cos(q.a), s = Math.sin(q.a); for (const [u, v, r, k] of q.muck) X.pip(q.x + c * u - s * v, q.y + s * u + c * v, r, k, 1); }
  }
  /** the flaps under a field of pins: they let a poo down and not up, and swing for it */
  drawFlaps(X, y, q, t) { X.band(XL, y, XR, y, 7, INK.dark, 0, 0.8); for (let i = 0; i < 13; i++) { const x = XL + 30 + i * 60, d = q ? q.b.x - x : 999, k = q ? clamp(1 - Math.abs(d) / 70, 0, 1) * clamp(1 - Math.abs(q.b.y - y - 14) / 60, 0, 1) : 0, a = Math.sin(t * 1.4 + i) * 0.05 - Math.sign(d || 1) * k * 1.1; X.band(x, y + 2, x + Math.sin(a) * 24, y + 2 + Math.cos(a) * 24, 20, i & 1 ? 0x2f8f8d : INK.teal, 0); X.pip(x, y, 5, 0xfffaf0, 0); } }
  drawBelt(X, w, t) { const [a, b] = w.p, l = Math.hypot(b[0] - a[0], b[1] - a[1]), c = (b[0] - a[0]) / l, s = (b[1] - a[1]) / l, n = Math.floor(l / 26); X.band(a[0], a[1], b[0], b[1], w.t, 0x3a3440, 1); for (let i = 0; i < n; i++) { const u = (((i * 26 + w.v * t) % (n * 26)) + n * 26) % (n * 26); X.band(a[0] + c * u + s * w.t * 0.42, a[1] + s * u - c * w.t * 0.42, a[0] + c * u + s * w.t * 0.18, a[1] + s * u - c * w.t * 0.18, 9, INK.gold, 1); } for (const p of [a, b]) { X.pip(p[0], p[1], w.t * 0.36, 0x9aa8ad, 1); X.pip(p[0], p[1], 4, INK.dark, 1); } }
  drawTarget(X, s) { const h = s.h / 2 - 7, k = s.down ? 0.25 : 1; X.band(s.x, s.y - h, s.x, s.y + h, s.w + 8, INK.dark, 1, s.down ? 0.5 : 1); X.band(s.x, s.y - h * k, s.x, s.y + h * k, s.down ? 8 : s.w, s.down ? 0x6a5a68 : s.lit > 0.2 ? 0xfff0a0 : 0xe8663a, 1); if (!s.down) X.pip(s.x, s.y, 6, 0xfffaf0, 1); }
  drawTulip(X, s, t) { const o = s.full ? 1 : 0.35 + 0.06 * Math.sin(t * 3), c = s.full ? 0xff8fb8 : INK.gold; X.band(s.x, s.y + 6, s.x, s.y + 34, 7, 0x4f8f3c, 0); for (const d of [-1, 1]) X.band(s.x + d * 7, s.y + 12, s.x + d * (12 + 20 * o), s.y - 22 + 6 * o, 17, c, 0); X.pip(s.x, s.y + 12, 15, c, 0); X.pip(s.x, s.y + 4, 8, s.lit > 0.1 ? 0xfffbe0 : INK.dark, 0); }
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
    if (q) { X.band(x - R * 0.72, y + R * 0.72, x + R * 0.72, y + R * 0.72, 15, rim, 1); }
  }  /** Things that fall over: as they stand, as they go, and what is left. Nothing left behind is in the way, but for a plank, which is a ramp. */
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
  }  /** A way out at the bottom: a bone white collar round a dark throat, with its number on it (js/ui/hud.js writes that) */
  drawDrain(X, e, on) { const [a, b] = e.zone, y = topOf(e.table) + 1290, c = on ? 0xfff0a0 : INK.bone, m = (a + b) / 2, h = Math.min(44, (b - a) / 2); X.u = true; X.band(a + 12, y - 6, m - h, y + 12, 17, c, 0); X.band(b - 12, y - 6, m + h, y + 12, 17, c, 0); X.pip(m, y + 58, 27, INK.dark, 0); X.pip(m, y + 58, 23, c, 0); X.u = false; }
  /** where a pipe comes out: the same colour, the same number */
  drawEnd(X, e, on) { const [x, y] = e.lands, c = on ? 0xfff0a0 : e.kind === 'chute' ? INK.gold : INK.bone, k = e.table < 4 ? 1 : 0; X.u = true; if (k) { X.pip(x, y - 16, 25, INK.dark, 0); X.pip(x, y - 16, 21, c, 0); } else X.band(x - 26, y, x + 26, y, 15, c, 0); X.u = false; }
  /** A chute: a round hole with a gold rim and a flap that opens to a push from below. It lights up while a flip would carry the poo there. */
  drawMouth(X, e) {
    const [x, y, k] = e.from, o = this.mouths[e.id] = Math.max(0, (this.mouths[e.id] || 0) - 0.025), on = this.aimed && this.aimed.exit && this.aimed.exit.id === e.id, R = Math.min(44, k), a = e.dir[0] * 0.5, full = e.used && !o; X.u = true;
    X.pip(x, y, R + 12 + (on ? 6 + 4 * Math.sin(this.time * 30) : 0), on ? 0xfff6c0 : full ? 0x9a8258 : INK.gold, 0); X.pip(x, y, R, INK.dark, 0); if (o > 0) X.pip(x, y, R * o, 0xfff0a0, 0);
    const [ax, ay] = e.plate || (e.plate = [Math.abs(e.dir[0]) > 0.35 ? x - Math.sign(e.dir[0]) * (R + 36) : x + R + 38, y + 8]); X.pip(ax, ay, 27, INK.dark, 0); X.pip(ax, ay, 23, full ? 0x9a8258 : INK.gold, 0);
    X.band(x - R * 0.7 * Math.cos(a), y - R * 0.45 - a * 20, x + R * 0.7 * Math.cos(a), y - R * 0.45 + a * 20, 10, INK.teal, 0);
    if (e.hood && !full) for (let i = 0; i < 3; i++) {      // three arrows of lamps: this is the way in, and there is no other
      const d = R + 112 - i * 24, px = x - e.dir[0] * d, py = y - e.dir[1] * d, g = on ? 1 : clamp(1.5 - Math.abs(((this.time * 2.4) % 4.5) - i) * 1.5, 0, 1); for (const s of [-1, 1]) { const qx = px - e.dir[0] * 11 - e.dir[1] * 15 * s, qy = py - e.dir[1] * 11 + e.dir[0] * 15 * s; X.band(px, py, qx, qy, 11, INK.dark, 0, 0.8); X.band(px, py, qx, qy, 6, g > 0.05 ? (g > 0.6 ? 0xfffbe0 : INK.gold) : 0xc79a3c, 0, 0.8 + 0.2 * g); } }
    X.u = false;
  }
}
