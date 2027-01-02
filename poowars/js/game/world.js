// Stall Wars: what a duel is played with: the slingshot, the camera, the input, the picture. Turns and rounds are in wars.js (class War, the only one
// that is ever made), the things that move and break in sim.js and warsim.js, the dirt in terrain.js. No DOM: runs under node.
import { ANIMALS, VIEW, WARS } from '../core/catalog.js';
import { Terrain } from './terrain.js';
import { Sim, levelSnapshot, H } from './sim.js';
import { Fx, lookOf } from './fx.js';
import { DrawList } from './draw.js';
import { Air } from './air.js';
import { PHYS } from '../core/catalog.js';
import { LAUNCH, speedOf, powerOf, clamp, lerp, angDiff } from './rules.js';

export const SQUAT = 0.95;
export const INTRO = 2.6;                // seconds: a look at the other one, then back to whoever begins
const SNAP_T = 0.055;
const CLOSE = 1300, CLOSE_UP = 1080;    // world units across while somebody aims, lying down and upright: near enough that the far toilets are out of view
// The player's own zoom sticks: zoomK is how far in or out they like it against the game's view (1), kept between visits. Buttons, wheel and pinch all set it.
const ZOOM_KEY = 'poowars.zoom';
const readZoom = () => { try { const v = +localStorage.getItem(ZOOM_KEY); return v > 0 ? Math.min(1.6, Math.max(0.4, v)) : 1; } catch (e) { return 1; } };
const keepZoom = (k) => { try { localStorage.setItem(ZOOM_KEY, k.toFixed(3)); } catch (e) { /* no storage: it lasts this visit */ } };
const PULL = 240;                       // a full pull, in sheet units of pointer movement (and 75 CSS px at least)
const GROUND = 0.7, SKY = 2500, UNDER = 800;      // upright: the ground line is this far down the sheet; and this much is painted above the level and below it
export const STAND = { x: 62, y: 118 };          // his feet from the pouch: behind it, and below
const FORK = { below: 179, back: [21, -13], front: [-21, -6] };       // the sling's sprites (art/things.js): the origin is where the pouch rests, the foot is `below` it, the bands leave the two tips

export class World {
  constructor({ level, players, seed = 1, wins = 2, cards = true, clock = WARS.clock }) {
    const L = this.level = level; this.mode = 'wars'; this.W = L.W; this.H = L.H; this.theme = L.theme; this.seed = seed | 0; this.river = L.river || 0; this.clock = clock; this.hurt = cards ? 1 : WARS.quick;
    this.players = players && players.length ? players : [{ animal: 'rabbit', name: 'Player 1', cpu: 0 }, { animal: 'penguin', name: 'Player 2', cpu: 0 }];
    this.terrain = Terrain.fromLevel(L);
    this.fxs = new Fx(this, this.seed); this.fx = this.fxs.out; this.events = this.fxs.events;
    this.sim = this.makeSim(); this.sim.rest(); this.ghost = null;
    this.list = new DrawList(); this.items = this.list.items; this.itemN = 0;
    this.time = 0; this.phaseT = 0; this.figures = []; this.fig = null; this.old = null; this.loaded = false;
    this.pull = null; this.pouch = { x: 0, y: 0, vx: 0, vy: 0 }; this.snap = null; this.drag = null; this.keys = {}; this.follow = null; this.user = null; this.zoomK = readZoom(); this.camV = { x: 0, y: 0, z: 0 }; this.lastPull = 0;
    this.state = {
      phase: 'intro', turn: 0, shot: 0, time: 0, shooter: null, held: this.sim.held, fed: [], wins, useCards: cards, clock: -1, between: 0, lastWin: -1, stalls: [1, 1],
      trick: { ready: false, left: 0 }, canSkip: true, look: false, winner: null, done: false, hp: [WARS.hp, WARS.hp], xp: [0, 0], rank: [0, 0], perks: [{}, {}], cards: null, wind: 0, round: 1, rounds: [0, 0], walkLeft: 0,
    };
    this.marks = [null, null];
    this.sling = { x: 0, y: 0, ground: 0, step: 0 }; this.setSling(0);
    this.pouch.x = this.sling.x; this.pouch.y = this.sling.y;
    this.cam = { x: L.W / 2, y: L.H / 2, zoom: 1 }; this.introCam(0); Object.assign(this.cam, this.want);
    this.debug = this.makeDebug(); this.air = new Air(this);
    this.sync(); this.draw();
  }


  /* ================================================================ time */
  step(dt = 1 / 60) {
    this.events.length = 0; this.time += dt; this.phaseT += dt; this.state.time = this.time;
    this.flow(dt);
    const n = Math.max(1, Math.round(dt / H)); for (let i = 0; i < n; i++) this.sim.step();
    this.afterSim();
    this.fxs.step(dt); this.air.step(dt); this.pose(dt); this.camera(dt); this.sync(); this.draw();
  }
  go(phase) { this.state.phase = phase; this.phaseT = 0; }
  emit(type, x, y, p) { this.fxs.emit(type, x, y, p); }


  /* ================================================================ the flow of a shot */
  flow(dt) {
    const st = this.state;
    switch (st.phase) {
      case 'intro': if (this.phaseT >= INTRO) this.nextShooter(); break;
      case 'pull': this.stretch(dt); break;
      case 'flight': {
        if (this.snap) { this.snap.t += dt; if (this.snap.t >= SNAP_T) { const s = this.snap; this.snap = null; this.launch(s.angle, s.power, s.opt || {}); } break; }
        if (!this.sim.poos.length && !this.sim.booms.length) { this.go('settle'); }
        break;
      }
      case 'settle': if (this.sim.settled && this.phaseT > 0.35 || this.hurry) this.shotOver(); break;
    }
  }
  load() { this.loaded = true; this.pouch.vy = 260; this.emit('load', this.sling.x, this.sling.y); }
  /** Straight to the aim, whatever was going on (a skip, or debug.fire). Returns false if there is nobody left. */
  toAim() {
    const st = this.state;
    for (let k = 0; k < 8; k++) {
      if (st.phase === 'aim') return true;
      if (st.phase === 'pull') { this.pull = null; this.go('aim'); return true; }
      if (st.phase === 'intro') this.nextShooter();
      else if (st.phase === 'walk') { if (!this.loaded) this.load(); this.go('aim'); } else if (st.phase === 'flight' || st.phase === 'settle') { this.debug.run(20); if (st.phase === 'flight' || st.phase === 'settle') this.shotOver(); } else return false;
    }
    return st.phase === 'aim';
  }
  /** The band lets go. The world is rebuilt from its snapshot first, so this shot is the one a ghost would play. */
  launch(angle, power, { trickAt = -1, trickX, trickY, trickAt2 = -1 } = {}) {
    const st = this.state, s = this.sling; this.sim.load(this.sim.save()); st.held = this.sim.held;
    this.sim.fire({ angle, power, animal: st.shooter, fed: st.fed.slice(), x: s.x, y: s.y, player: st.turn, trickAt, trickX, trickY, trickAt2 });
    this.fig.pose = 'fire'; this.fig.poseT = 0; this.fig.pull = power; this.fig.aim = angle; this.loaded = false; this.freeCam(); this.follow = { x: s.x, y: s.y, hold: 0 };
    this.pouch.vx = Math.cos(angle) * 900; this.pouch.vy = Math.sin(angle) * 900;
    this.emit('fire', s.x, s.y, { power, animal: st.shooter }); if (st.phase !== 'flight') this.go('flight');
  }
  afterSim() {
    const st = this.state, sim = this.sim; let plop = null; for (const e of this.events) if (e.type === 'plop' && !e.extra) plop = e;
    if (plop) { this.setPose('cheer'); this.emit('cheer', this.sling.x, this.sling.y); this.follow = { x: plop.x, y: plop.y, hold: 1.1 }; }
    if (st.phase === 'settle' && !sim.hits && this.phaseT > 0.15 && this.fig && this.fig.pose === 'watch') this.setPose('wince');
  }
  /** The public state, brought up to date. */
  sync() {
    const st = this.state, sim = this.sim; st.held = sim.held;
    const s = sim.shot; st.trick.left = s ? s.tricks : 1; st.trick.ready = !!(s && s.tricks > 0 && st.phase === 'flight' && sim.poos.some((p) => p.main && !p.hidden));
    st.canSkip = st.phase === 'intro' || st.phase === 'walk' || (st.phase === 'settle' && this.phaseT > 0.4);
  }

  /* ================================================================ the slingshot */
  /** A pull may begin anywhere: the poo follows how far the pointer has moved since then, never where it is. at: { sx, sy, px }: the pointer on the sheet, in sheet units, and CSS px per sheet unit; without it (tests, the computer) the movement is taken in world units, one to one. */
  startPull(x, y, id, at = null) {
    const sheet = !!at && isFinite(at.sx) && isFinite(at.sy), px = sheet && at.px > 0 ? at.px : 1;
    this.pull = { id, sheet, x: sheet ? at.sx : x, y: sheet ? at.sy : y, gain: sheet ? LAUNCH.pull / clamp(75 / px, PULL, 400) : 1, slop: sheet && at.touch ? 12 / px : 0, on: id === 'cpu', moved: 0, dx: 0, dy: 0, len: 0, power: 0, angle: 0 }; this.go('pull');
  }
  aimPull(x, y, at = null) {
    const p = this.pull; if (p.sheet) { if (!at || !isFinite(at.sx) || !isFinite(at.sy)) return; x = at.sx; y = at.sy; }
    const mx = x - p.x, my = y - p.y, dx = mx * p.gain, dy = my * p.gain, raw = Math.hypot(dx, dy); p.moved = Math.max(p.moved, Math.hypot(mx, my));
    p.len = Math.min(raw, LAUNCH.pull); const c = raw > 0.01 ? p.len / raw : 0, over = raw > LAUNCH.pull ? 7 * (1 - Math.exp(-(raw - LAUNCH.pull) / 120)) / raw : 0;
    p.dx = dx * (c + over); p.dy = dy * (c + over); p.power = powerOf(p.len); if (raw > 1) p.angle = Math.atan2(-dy, -dx);
    if (!p.on && p.len > 14 && p.moved >= p.slop) { p.on = true; if (p.id !== 'cpu') this.freeCam(); }          // now it is a pull and not a tap: the view comes back to the sling
  }
  stretch(dt) {
    // the pouch is on a stiff spring behind the finger: quick enough to feel exact, soft enough to feel like rubber
    const p = this.pull, q = this.pouch, s = this.sling; if (!p) return; this.spring(q, s.x + p.dx, s.y + p.dy, 48, 0.82, dt);
    const v = Math.hypot(q.x - s.x, q.y - s.y) / LAUNCH.pull; if (Math.abs(v - this.lastPull) > 0.006) { this.lastPull = v; this.emit('stretch', q.x, q.y, { pull: clamp(v, 0, 1) }); }
  }
  spring(q, x, y, w, z, dt) { const n = 4, h = dt / n; for (let i = 0; i < n; i++) { q.vx += ((x - q.x) * w * w - 2 * z * w * q.vx) * h; q.vy += ((y - q.y) * w * w - 2 * z * w * q.vy) * h; q.x += q.vx * h; q.y += q.vy * h; } }
  letGo() {
    const p = this.pull; this.pull = null; if (!p.on || p.len < LAUNCH.dead) { this.go('aim'); return; }
    if (p.id !== 'cpu') { this.marks[this.state.turn] = { dx: p.dx, dy: p.dy }; }
    this.snap = { t: 0, x: this.pouch.x, y: this.pouch.y, angle: p.angle, power: p.power }; this.fig.pose = 'fire'; this.fig.poseT = 0; this.fig.pull = p.power; this.fig.aim = p.angle; this.go('flight');
  }
  /** Where whoever is at the sling pulled the poo to for the last shot (world units), or null. Drawn while they aim: put the poo there again and it is the same shot. */
  get mark() { const m = this.isCpu() ? null : this.marks[this.state.turn], s = this.sling; return m ? { x: s.x + m.dx, y: s.y + m.dy } : null; }
  drawMark() {
    const ph = this.state.phase, m = ph === 'aim' || ph === 'pull' ? this.mark : null; if (!m) return; const k = 1 / Math.max(0.6, this.cam.zoom), up = tall(), r = (up ? 18 : 14) * k, w = (up ? 3.4 : 3) * k, e = (up ? 2 : 1.4) * k;      // white, on a faint dark edge: the walls are pale
    for (let i = 0; i < 4; i++) { const h = i % 2 ? 0 : r, v = r - h, dark = i < 2, b = this.fxs.band(m.x - h, m.y - v, m.x + h, m.y + v, dark ? w + 2 * e : w, dark ? 0x2f1730 : 0xffffff, 2); b.al = dark ? 0.22 : 0.45; b.under = true; }
  }
  /** The dots: the first three quarters of a second, flown step by step just as the simulation will fly it. */
  preview() {
    const D = this.fx.dots; D.n = 0; const p = this.pull; if (!p || p.len < LAUNCH.dead) return;
    const [fast, light] = this.flying(), v = speedOf(p.power) * fast, s = this.sling, b = this.probe || (this.probe = { x: 0, y: 0, vx: 0, vy: 0 }), wind = this.sim.wind, off = (this.time * 0.9 % 1) * 0.036;
    b.x = s.x; b.y = s.y; b.vx = Math.cos(p.angle) * v; b.vy = Math.sin(p.angle) * v;
    for (let k = 0, i = 0; i < 20; k++) {
      const t = k * H, next = 0.03 + i * 0.036 + off, x = b.x, y = b.y; if (t > 0.02) b.vx += wind * H; this.bend(b, t); b.vy += PHYS.g * light * H; b.x += b.vx * H; b.y += b.vy * H;
      if (next >= t + H) continue; const u = (next - t) / H, dx = x + (b.x - x) * u, dy = y + (b.y - y) * u; if (this.terrain.solid(dx, dy)) break; D.xy[i * 2] = dx; D.xy[i * 2 + 1] = dy; D.n = ++i;
    }
  }

  /* ================================================================ input */
  pointer(kind, x, y, info = {}) {
    const st = this.state, id = info.id ?? 0, left = !info.button, sheet = isFinite(info.sx) && isFinite(info.sy), px = info.touch ? info.px : 0, slop = px > 0 ? Math.max(8, 12 / px) : 8;      // a finger trembles: 12 CSS px are still a tap
    if (!isFinite(x) || !isFinite(y)) return;
    if (kind === 'down') {
      if (this.pull || this.drag) return;
      if (left && !this.isCpu()) {
        if (st.phase === 'aim') { this.startPull(x, y, id, info); return; }
        if (st.phase === 'flight' && !this.snap && this.sim.trick(x, y)) return;
      }
      this.drag = { id, x, y, sx: info.sx, sy: info.sy, moved: 0, slop, left };
    } else if (kind === 'move') {
      if (this.pull && this.pull.id === id) { this.aimPull(x, y, info); return; }
      const d = this.drag; if (!d || d.id !== id) return; const z = this.cam.zoom, dx = sheet ? (d.sx - info.sx) / z : d.x - x, dy = sheet ? (d.sy - info.sy) / z : d.y - y; d.moved += Math.hypot(dx, dy) * z; d.sx = info.sx; d.sy = info.sy; d.x = x; d.y = y;
      if (d.moved > d.slop) { const cx = this.cam.x, cy = this.cam.y; this.pan(dx, dy); d.x += this.cam.x - cx; d.y += this.cam.y - cy; }      // the same spot under the finger, now that the view has moved
    } else {
      if (this.pull && this.pull.id === id) { if (kind === 'cancel') { this.pull = null; this.go('aim'); } else { this.aimPull(x, y, info); this.letGo(); } return; }
      const d = this.drag; if (d && d.id === id) { this.drag = null; if (kind === 'up' && d.left && d.moved <= d.slop) this.skip(); }
    }
  }
  skip() {
    const st = this.state; if (st.phase === 'intro') this.nextShooter(); else if (st.phase === 'walk') { if (this.phaseT > 0.15) this.toAim(); } else if (st.phase === 'settle' && st.canSkip) this.hurry = true; else return false; return true;
  }
  /** Is somebody really pulling? Then the view is not theirs to move. */
  busy() { const p = this.pull; return !!p && p.on && p.id !== 'cpu'; }
  takeCam() { if (!this.user) this.user = { x: this.cam.x, y: this.cam.y, zoom: this.cam.zoom }; }
  /** The view is the game's again. */
  freeCam() { this.user = null; this.state.look = false; }
  /** Move the view by hand (world units). It stays there until the next pull or shot. */
  pan(dx, dy) {
    if (this.busy() || this.state.phase === 'intro' || !isFinite(dx + dy)) return; this.takeCam(); const u = this.user, c = this.cam; if (this.state.look) { u.x = c.x; u.y = c.y; }
    u.x += dx; u.y += dy; this.clampCam(u); c.x = u.x; c.y = u.y; this.camV.x = this.camV.y = 0; if (!this.state.look) this.camV.z = 0;
  }
  /** The whole level in view, or back to the game's own view. */
  look(on = !this.state.look) {
    const st = this.state; if (this.busy()) return st.look; if (on && st.phase === 'intro') this.nextShooter();
    if (!on) { if (st.look) this.freeCam(); } else { st.look = true; this.user = this.overview(); } return st.look;
  }
  overview() { const z = this.minZoom(), h = VIEW.h / z; return this.clampCam({ x: this.W / 2, y: this.H + (tall() ? h * (1 - GROUND) : 0) - h / 2, zoom: z }); }
  /** The sheet has another shape (somebody turned the phone): what was being pulled or dragged is off, and the view is where it belongs at once. */
  resize() {
    if (this.pull && this.pull.id !== 'cpu') { this.pull = null; this.go('aim'); } this.drag = null; const st = this.state, c = this.cam;
    if (st.look) this.user = this.overview(); if (this.user) Object.assign(c, this.clampCam(this.user)); else if (st.phase === 'intro') { this.introCam(this.phaseT / INTRO); Object.assign(c, this.want); } else if (st.phase === 'flight' || st.phase === 'settle') this.clampCam(c); else Object.assign(c, this.aimCam());
    this.camV.x = this.camV.y = this.camV.z = 0;
  }
  wheel(deltaY, x, y) { if (this.busy() || !isFinite(deltaY)) return; if (this.state.phase === 'intro') return; this.zoomBy(Math.exp(-clamp(deltaY, -400, 400) * 0.0014), x, y); }
  zoomBy(k, x = this.cam.x, y = this.cam.y) {
    this.takeCam(); const u = this.user, z0 = this.cam.zoom, z = clamp((this.state.look ? z0 : u.zoom) * k, this.minZoom(), 1.6); if (z > this.minZoom() * 1.25) this.state.look = false; u.x = x + (this.cam.x - x) * z0 / z; u.y = y + (this.cam.y - y) * z0 / z; u.zoom = z; this.clampCam(u);
    this.cam.x = u.x; this.cam.y = u.y; this.cam.zoom = z; this.camV.x = this.camV.y = this.camV.z = 0;
    if (!this.state.look) { this.zoomK = clamp(u.zoom / (VIEW.w / (tall() ? CLOSE_UP : CLOSE)), 0.4, 1.6); keepZoom(this.zoomK); }          // and it stays that way: the next aim and the next flight keep it
  }
  key(code, down) {
    if (!down) { this.keys[code] = false; return; } const again = this.keys[code]; this.keys[code] = true; if (again) return;
    const st = this.state;
    if (code === 'Space') { if (st.phase === 'flight' && !this.isCpu()) { const p = this.sim.shot && this.sim.shot.main; if (!this.snap) this.sim.trick(p && !p.gone ? p.b.x + p.b.vx : undefined, p && !p.gone ? p.b.y + p.b.vy * 0.3 + 60 : undefined); } else this.skip(); } else if (/^Digit[1-3]$/.test(code)) this.useFood(+code[5] - 1); else if (code === 'KeyV') this.look();
  }
  isCpu() { const p = this.players[this.state.turn]; return !!p && p.cpu > 0; }
  useFood(slot) {
    const st = this.state, tray = this.sim.held[st.turn], id = tray && tray[slot]; if (st.phase !== 'aim' || !id || st.fed.length >= 2) return false;
    tray.splice(slot, 1); this.feed(id); return true;
  }
  feed(id) { this.state.fed.push(id); this.setPose('eat'); const s = this.sling; this.emit('gulp', s.x, s.y, { id }); this.pouch.vy += 180; const l = lookOf([id]); if (l) this.fxs.burst(['puff.0', 'puff.1'], s.x, s.y, 7, 130, 0.6, 0.3, 1, l.trail, -60, 2, 0.8); }

  /* ================================================================ figures */

  /* ================================================================ the camera */
  minZoom() { return Math.min(1, VIEW.w / this.W, tall() ? 1 : VIEW.h / this.H); }
  /** Sideways it stays in the level. Lying down it never shows what is below the level; upright (a view much taller than the level) the ground is well above the bottom, and there is sky over the top. */
  clampCam(c) {
    c.zoom = clamp(c.zoom, this.minZoom(), 1.6); const w = VIEW.w / 2 / c.zoom, h = VIEW.h / 2 / c.zoom;
    c.x = this.W <= w * 2 ? this.W / 2 : clamp(c.x, w, this.W - w);
    if (tall()) { const under = h * 2 * (1 - GROUND), hi = this.H + (h * 2 > this.H + SKY + UNDER ? under : Math.min(under, UNDER)) - h; c.y = clamp(c.y, Math.min(hi, h - SKY), hi); } else { const hi = this.H - h; c.y = clamp(c.y, Math.min(hi, h - 700), hi); }
    return c;
  }
  /** Close on whoever is at the sling. */
  slingCam() {
    const s = this.sling, up = tall(), z = clamp(VIEW.w / (up ? CLOSE_UP : CLOSE) * this.zoomK, this.minZoom(), 1.6), w = VIEW.w / z, h = VIEW.h / z;
    return this.clampCam({ x: s.x + (s.face || 1) * w * (up ? 0.15 : 0.2), y: up ? s.ground + h * (0.5 - GROUND) : Math.min(s.ground + 150 - h / 2, s.y + 60), zoom: z });
  }
  introCam(u) {                     // from the far toilets back to the sling
    const a = this.clampCam(this.introFrom()), b = this.aimCam(), k = smooth(clamp((u - 0.35) / 0.65, 0, 1)); this.want = { x: lerp(a.x, b.x, k), y: lerp(a.y, b.y, k), zoom: lerp(a.zoom, b.zoom, k) };
  }
  camera(dt) {
    const st = this.state, c = this.cam; let w = 5.5, t;
    if (st.phase === 'intro') { this.introCam(this.phaseT / INTRO); Object.assign(c, this.want); return; }
    const busy = this.busy();
    const pan = 1100 * dt / c.zoom, kx = (this.keys.ArrowRight ? 1 : 0) - (this.keys.ArrowLeft ? 1 : 0), ky = (this.keys.ArrowDown ? 1 : 0) - (this.keys.ArrowUp ? 1 : 0), kz = (this.keys.Equal ? 1 : 0) - (this.keys.Minus ? 1 : 0);
    if (kx || ky) this.pan(kx * pan, ky * pan); if (kz && !busy) this.zoomBy(Math.exp(kz * dt * 1.6));
    if (this.user) { t = this.user; w = st.look ? 7 : 14; } else if (st.phase === 'flight' || st.phase === 'settle') {
      const F = this.follow || { x: this.sling.x, y: this.sling.y, hold: 0 }; let p = this.sim.shot && this.sim.shot.main; if (p && (p.gone || p.hidden)) p = null; if (!p) for (const q of this.sim.poos) if (!q.gone && !q.hidden && (!p || (q.main && !p.main))) p = q;
      let z = F.z || c.zoom; if (F.hold > 0) F.hold -= dt; else if (p) { const v = Math.hypot(p.b.vx, p.b.vy); F.x = clamp(p.b.x + clamp(p.b.vx * 0.22, -330, 330), -50, this.W + 50); F.y = p.b.y + clamp(p.b.vy * 0.12, -120, 200); z = clamp(0.95 - v / 5200, 0.52, 0.86) * Math.min(1, this.zoomK); } else z = Math.min(0.86 * Math.min(1, this.zoomK), z + dt * 0.05);
      F.z = z; this.follow = F; w = 6.5; t = this.clampCam({ x: F.x, y: F.y + 40, zoom: z });
    } else { t = this.aimCam(); if (busy && t.zoom > 0.7) { const s = this.sling, k = 1 - 0.08 * this.pull.power; t.x = s.x + (t.x - s.x) / k; t.y = s.ground + (t.y - s.ground) / k; t.zoom *= k; this.clampCam(t); } }      // a strong pull: a little more to see
    const V = this.camV, n = 2, h = dt / n;
    for (let i = 0; i < n; i++) { V.x += ((t.x - c.x) * w * w - 2 * w * V.x) * h; V.y += ((t.y - c.y) * w * w - 2 * w * V.y) * h; V.z += ((t.zoom - c.zoom) * w * w * 0.4 - 2 * w * 0.632 * V.z) * h; c.x += V.x * h; c.y += V.y * h; c.zoom += V.z * h; }
    this.clampCam(c); if (this.fxs.shake) { c.x += Math.sin(this.time * 91) * this.fxs.shake * 0.7; c.y += Math.sin(this.time * 113) * this.fxs.shake; }
  }

  /* ================================================================ the picture */
  draw() {
    const D = this.list, fx = this.fxs, s = this.sling, st = this.state, sim = this.sim, face = s.face || 1; D.start(); fx.bandsStart(); if (this.air) this.air.draw(D, fx);
    D.scene(sim, fx, this.time); if (this.river) this.drawRiver();
    this.drawMark(); this.drawSling(s, this.pouch, true);
    D.end(); this.itemN = D.n; this.preview(); fx.bandsEnd();
  }
  /** The river of the islands: fat strands of clay that lie across the view and roll. */
  drawRiver() {
    const fx = this.fxs, y = this.river, x0 = this.cam.x - VIEW.w / this.cam.zoom, x1 = this.cam.x + VIEW.w / this.cam.zoom, L = 130, T = this.time; fx.band(x0 - 700, y + 600, x1 + 700, y + 600, 1200, 0x2f7f78, 3);
    for (let r = 0; r < 3; r++) { const s = (r - 1) * 26 * T, w = 30 - 5 * r, c = [0x56b8a4, 0x3f9c8e, 0x357f78][r]; for (let i = Math.floor((x0 - s) / L); i <= (x1 - s) / L; i++) { const x = i * L + s, a = 9 * (i & 1 ? 1 : -1) * (1 + 0.25 * Math.sin(T * 1.3 + i)); fx.band(x, y + 8 + r * 34 + a, x + L, y + 8 + r * 34 - a, w, c, 3); } }
  }
  /** A sling, its rubbers and its pouch; `mine`: the one being used now, with the poo in it. */
  drawSling(s, q, mine) {
    const D = this.list, fx = this.fxs, st = this.state, face = s.face || 1, k = clamp((s.ground - s.y) / FORK.below, 0.4, 1.6), held = mine && (this.loaded || this.snap), fig = this.fig;
    D.add('sling.back', s.x, s.y, 0, 1, k, face); D.add('sling.front', s.x, s.y, 0, 3, k, face);
    const ang = !mine ? 0 : this.pull && this.pull.len > 4 ? this.pull.angle : this.snap ? this.snap.angle : 0, back = held ? 10 : 0, ca = Math.cos(ang), sa = Math.sin(ang);
    fx.band(s.x + face * FORK.back[0] * k, s.y + FORK.back[1] * k, q.x - ca * back, q.y - sa * back, 9, 0xb01858, 1); fx.band(s.x + face * FORK.front[0] * k, s.y + FORK.front[1] * k, q.x - ca * back, q.y - sa * back, 9, 0xf0227a);
    D.add('sling.pouch', q.x - ca * back, q.y - sa * back, ang, 2);
    if (held && fig) { const fed = st.fed, big = fed.includes('marshmallow') ? Math.min(1.75, 72 / (ANIMALS[fig.id].poo.r || 21)) : 1; const flip = Math.abs(angDiff(0, ang)) > Math.PI / 2 || (!this.pull && !this.snap && face < 0); D.poo(fig.id, q.x, q.y, flip ? ang + Math.PI : ang, big, false, lookOf(fed), flip && (this.pull || this.snap) ? -1 : flip ? -1 : 1); }
    if (held && fig && !this.pull && !this.snap && face < 0) { const b = D.b[2]; b.l[b.n - 1].a = 0; }
  }

  /* ================================================================ for tests, the level solver and the computer player */
  makeDebug() {
    const W = this;
    return {
      fire(angle, power, o = {}) { if (!W.toAim()) return false; if (o.food && o.food.length) W.state.fed = o.food.slice(0, 2); W.launch(angle, power, { trickAt: o.trickAt ?? -1, trickX: o.trickX, trickY: o.trickY, trickAt2: o.trickAt2 ?? -1 }); return true; },
      /** Step until the shot is over (or the time is up). Events of all those steps are left in debug.log. */
      run(seconds = 20) {
        const n = Math.round(seconds * 60), log = W.debug.log = []; let i = 0; const going = () => W.state.phase === 'flight' || W.state.phase === 'settle' || W.state.phase === 'pull';
        for (; i < n && going(); i++) { W.step(1 / 60); for (const e of W.events) log.push(e); } return { settled: !going(), time: i / 60 };
      },
      log: [],
      simulate(angle, power, o = {}) { return W.trial(angle, power, o); },
      give(food) { const t = W.sim.held[W.state.turn]; if (t.length < 3) t.push(food); return t.length; },
      bodies: () => W.sim.phys.bodies, toilets: () => W.sim.toilets, blocks: () => W.sim.blocks, critters: () => W.sim.critters, sim: () => W.sim,
      speedOf, skip: () => W.toAim(),
      /** How far to pull the pouch back for a power (the first LAUNCH.dead units do nothing). */
      pullFor: (power) => LAUNCH.dead + (LAUNCH.pull - LAUNCH.dead) * power,
    };
  }
  /** Try a shot on the ghost. Nothing of the played world is touched. */
  trial(angle, power, o) {
    const st = this.state, snap = this.sim.save(), g = this.ghost ? (this.ghost.load(snap), this.ghost) : (this.ghost = this.makeGhost(snap)), s = this.sling;
    const turn = st.turn, animal = o.animal || this.upNext();
    const fed = o.food && o.food.length ? o.food.slice(0, 2) : st.fed.slice();
    g.fire({ angle, power, animal, fed, x: s.x, y: s.y, player: turn, trickAt: o.trickAt ?? -1, trickX: o.trickX, trickY: o.trickY, trickAt2: o.trickAt2 ?? -1 });
    const t0 = g.t, max = o.maxTime || 24; let p = g.shot.main, ex = s.x, ey = s.y;
    while (!g.settled && g.t - t0 < max && !(o.quick && g.done)) { g.step(); if (p.gone) { ex = p.x; ey = p.y; } else { ex = p.b.x; ey = p.b.y; } }
    return { plops: g.plops.slice(), hits: g.hits, end: { x: ex, y: ey }, time: g.t - t0, damage: g.dealt.slice(), wreck: g.wreck, chew: g.chew };
  }
}
const tall = () => VIEW.h > VIEW.w;      // the sheet stands upright
const smooth = (u) => { u = clamp(u, 0, 1); return u * u * (3 - 2 * u); };

