// Stall Wars: the flow of a match. Turns, the shot clock, shuffling, cards, rounds, the two figures and their slings. What moves and hurts is in
// warsim.js, the computer player in cpu.js, the slingshot, camera, input and drawing in world.js.
import { ANIMALS, FOOD_IDS, VIEW, WARS } from '../core/catalog.js';
import { Terrain } from './terrain.js';
import { World, STAND, SQUAT } from './world.js';
import { WarSim, warSnapshot, levels, flight } from './warsim.js';
import { Cpu } from './cpu.js';
import { clamp, lerp, LAUNCH, Rng } from './rules.js';

const LOAD = 0.25, LOADED = LOAD + SQUAT * 0.68, READY = LOAD + SQUAT, PAUSE = 3;      // a turn starts: a breath, he squats, the poo is in the pouch, he is up again. PAUSE: after a round is won
const DRAWS = 3;                                 // drawn rounds are played again, but not for ever

export class War extends World {
  /** Whoever shoots first has the better of it (57 to 59 in 100), so the seed of the match tosses a coin for round 1. After that the loser begins. */
  constructor(opts) { super(opts); this.starts(new Rng(this.seed ^ 0x2c1b3c6d).next() < 0.5 ? 0 : 1); }
  /** (Only during the intro.) */
  starts(i) { this.state.turn = i; this.fig = this.figs[i]; this.setSling(i); this.pouch.x = this.sling.x; this.pouch.y = this.sling.y; this.introCam(0); Object.assign(this.cam, this.want); this.pose(0); this.sync(); this.draw(); }
  makeSim(held, keep = null) {
    const animals = [0, 1].map((i) => (this.players[i] && ANIMALS[this.players[i].animal] ? this.players[i].animal : ['rabbit', 'penguin'][i])); this.animals = animals; this.between = 0;
    if (!this.figs) {
      this.figs = animals.map((id, i) => ({ id, x: 0, y: 0, face: i ? -1 : 1, pose: 'idle', poseT: 0, poseD: SQUAT, pull: 0, aim: 0, mood: 'angry', scale: 1, player: i, grip: null, near: true, away: false, lookY: 0, hold: 0 }));
      this.slings = [0, 1].map(() => ({ x: 0, y: 0, ground: 0, face: 1, stand: 0, feet: 0 })); this.cpus = [0, 1].map((i) => { const p = this.players[i]; return p && p.cpu > 0 ? new Cpu(this, i, p.cpu) : null; }); this.stepT = 0;
    }
    this.drawn ??= 0; return new WarSim(warSnapshot(this.level, this.terrain, { seed: this.seed * 31 + (this.state ? this.state.round : 1), animals, slingAhead: STAND.x, keep, hurt: this.hurt }), this.fxs);
  }
  makeGhost(snap) { return new WarSim(snap); }
  upNext() { return this.animals[this.state.turn]; }
  setPose(p) { const f = this.fig; if (!f) return; if (p === 'cheer') this.act(f, p, 1.8); else if (f.hold <= 0 && f.pose !== p) { f.pose = p; f.poseT = 0; } }
  setSling(turn) { for (let i = 0; i < 2; i++) this.sim.slingOf(this.sim.men[i], STAND.x, STAND.y, this.slings[i]); this.sling = this.slings[turn]; }
  get man() { return this.sim.men[this.state.turn]; }

  /* ================================================================ turns and rounds */
  flow(dt) {
    const st = this.state, sim = this.sim;
    if (this.between > 0) { this.between -= dt; if (this.between <= 0) { if (Math.max(...st.rounds) >= st.wins || this.drawn > DRAWS) this.finish(); else this.newRound(); } return; }
    if (st.clock > 0 && (st.phase === 'aim' || (st.phase === 'pull' && !this.cpus[st.turn]))) { st.clock = Math.max(0, st.clock - dt); if (!st.clock) { this.timeUp(); return; } }
    if (st.phase !== 'flight' && st.phase !== 'settle' && st.phase !== 'over' && sim.men.some((m) => m.hp <= 0)) { this.pull = null; this.snap = null; this.roundOver(); return; }      // shuffled into the abyss
    switch (st.phase) {
      case 'cards': { const c = this.cpus[st.turn]; if (c && this.phaseT > 1.4) this.pickCard(c.choose(st.cards)); return; }
      case 'walk':
        if (this.phaseT >= LOAD && !this.sat) { this.sat = true; this.emit('squat', this.sling.x, this.sling.y); }
        if (this.phaseT >= LOADED && !this.loaded) this.load(); if (this.phaseT >= READY) this.go('aim'); return;
      case 'aim': { const c = this.cpus[st.turn]; if (c) c.think(dt); else this.man.go = (this.keys.KeyD ? 1 : 0) - (this.keys.KeyA ? 1 : 0); this.shuffle(dt); return; }
      case 'pull': if (this.cpus[st.turn]) this.cpus[st.turn].tug(dt); if (st.phase === 'pull') this.stretch(dt); return;
      default: super.flow(dt);
    }
  }
  /** The clock is at nothing: a real pull is let go, otherwise the turn is lost. */
  timeUp() {
    const p = this.pull; if (p && p.on && p.len >= LAUNCH.dead + 4) { this.letGo(); if (this.state.phase === 'flight') return; } this.pull = null;
    this.emit('timeout', this.man.x, this.man.y - 100, { player: this.state.turn }); this.fxs.text(this.man.x, this.man.y - 210, 'Too slow!', 'damage', this.state.turn); this.loaded = false; this.pass();
  }
  pass() { this.state.turn = 1 - this.state.turn; this.nextShooter(); }
  go(phase) { if (phase !== 'aim' && this.sim) for (const m of this.sim.men) m.go = 0; super.go(phase); }
  shuffle(dt) {
    const m = this.man, x = this.sling.x; if (Math.abs(m.vx) > 20) { this.stepT -= dt; if (this.stepT <= 0) { this.stepT = 0.24; this.emit('walk', m.x, m.y); } } else this.stepT = 0;
    this.setSling(this.state.turn); this.pouch.x += this.sling.x - x;
  }
  nextShooter() {
    const st = this.state, sim = this.sim, m = this.man; st.shooter = this.animals[st.turn]; st.fed = []; st.shot++; st.clock = -1; this.loaded = false; this.sat = false; this.hurry = false; this.pull = null; this.freeCam();
    for (const w of sim.wet) w.left--; sim.wet = sim.wet.filter((w) => w.left > 0); m.walkLeft = WARS.walk; this.setSling(st.turn); this.fig = this.figs[st.turn];
    const s = this.sling, k = sim.rng.range(-1, 1); sim.wind = Math.round(k * Math.abs(k) ** 0.4 * WARS.windMax);        // calm more often than a gale
    this.pouch.x = s.x; this.pouch.y = s.y; this.pouch.vx = this.pouch.vy = 0;
    this.emit('turn', s.x, s.y, { player: st.turn }); this.emit('wind', s.x, s.y - 200, { wind: sim.wind }); this.nextUp();
  }
  /** Cards first, if there is a level to spend; then he loads. */
  nextUp() {
    const st = this.state, sim = this.sim, i = st.turn, open = FOOD_IDS.filter((f) => (sim.perks[i][f] || 0) < 3);
    if (st.useCards && sim.pending[i] > 0 && open.length) { const l = []; while (l.length < 3 && open.length) l.push(open.splice(sim.rng.int(open.length), 1)[0]); st.cards = l; this.go('cards'); } else { st.cards = null; const c = this.cpus[i]; if (c) c.begin(); st.clock = c || !(this.clock > 0) ? -1 : this.clock; this.go('walk'); }
  }
  pickCard(i) {
    const st = this.state, id = st.phase === 'cards' && st.cards && st.cards[i]; if (!id) return false; const p = this.sim.perks[st.turn]; p[id] = Math.min(3, (p[id] || 0) + 1); this.sim.pending[st.turn]--;
    this.emit('card', this.sling.x, this.sling.y, { player: st.turn, id }); this.fxs.text(this.man.x, this.man.y - 210, `${id[0].toUpperCase()}${id.slice(1)}!`, 'heal', st.turn); this.nextUp(); return true;
  }
  toAim() { const st = this.state; for (let k = 0; k < 12; k++) { if (st.phase === 'cards') this.pickCard(0); else if (st.phase === 'over' || (this.between > 0 && st.phase === 'settle')) return false; else if (super.toAim()) return true; } return false; }
  shotOver() {
    const st = this.state; this.hurry = false; const hits = this.sim.hits; this.sim.endShot(); st.fed = [];
    if (this.sim.men.some((m) => m.hp <= 0)) { this.roundOver(); return; }
    if (!hits) this.emit('groan', this.sling.x, this.sling.y); this.pass();
  }
  roundOver() {
    const st = this.state, M = this.sim.men, a = M[0].hp > 0, b = M[1].hp > 0, w = a === b ? -1 : a ? 0 : 1; if (w >= 0) st.rounds[w]++; else this.drawn++; st.lastWin = w; st.clock = -1; this.sim.endShot(); this.go('settle'); this.between = PAUSE; this.lastWin = w; this.loaded = false;
    this.figs.forEach((f, i) => { this.act(f, w === i ? 'cheer' : 'lose', 99); }); const m = M[w >= 0 ? 1 - w : st.turn]; this.follow = { x: m.x, y: Math.min(m.y, this.H) - 120, hold: 9, z: 0.8 }; this.freeCam();
    this.emit('roundover', m.x, m.y - 100, { winner: w });
  }
  /** The dirt is filled in, the blocks stand again, both are well; what they learned stays. */
  newRound() {
    const st = this.state, sim = this.sim; st.round++; st.between = 0; const T = this.terrain, f = Terrain.fromLevel(this.level); T.data.set(f.data); T.touch(0, 0, T.w, T.h);
    this.sim = this.makeSim(null, sim); this.sim.rest(); this.fxs.splats.length = 0; this.fxs.splatAt = 0; this.fxs.flying.length = 0; for (const g of this.figs) { g.hold = 0; g.pose = 'idle'; g.poseT = 0; }
    st.turn = this.lastWin >= 0 ? 1 - this.lastWin : 1 - st.turn; this.follow = null; this.setSling(st.turn); this.emit('newround', this.sling.x, this.sling.y, { round: st.round }); this.nextShooter();
  }
  finish() {
    const st = this.state, [a, b] = st.rounds; st.winner = a > b ? 0 : b > a ? 1 : -1; this.go('over'); st.done = true; this.figs.forEach((f, i) => this.act(f, st.winner === i ? 'cheer' : 'lose', 99));
    this.emit('over', this.sling.x, this.sling.y, { winner: st.winner }); this.emit('cheer', this.sling.x, this.sling.y);
  }
  skip() { if (this.between > 0) { if (this.between < PAUSE - 0.6) this.between = 0.01; return true; } if (this.state.phase === 'cards') return false; return super.skip(); }
  bend(b, t) { const st = this.state, k = levels(this.sim.perks[st.turn], st.fed).magnet; if (k) this.sim.steer(b, t, this.sim.men[1 - st.turn], k); }
  flying() { const st = this.state; return flight(levels(this.sim.perks[st.turn], st.fed)); }
  sync() {
    if (!this.figures.length) this.pose(0);
    super.sync(); const st = this.state, sim = this.sim, M = sim.men; st.hp[0] = M[0].hp; st.hp[1] = M[1].hp; st.xp = sim.xp; st.rank = sim.rank; st.perks = sim.perks; st.wind = sim.wind; st.walkLeft = this.man.walkLeft; st.between = Math.max(0, this.between); for (const i of [0, 1]) st.stalls[i] = sim.standing(i); if (st.phase !== 'cards') st.cards = null;
    if (this.between > 0) st.canSkip = this.between < PAUSE - 0.6;
  }

  /* ================================================================ figures */
  act(f, pose, secs) { if (f.pose !== pose || f.poseT > 0.3) { f.pose = pose; f.poseT = 0; } f.hold = secs; }
  afterSim() {
    for (const e of this.events) { if (e.type === 'hurt') this.act(this.figs[e.player], 'hurt', 0.75); if (e.type === 'heal') this.act(this.figs[e.player], 'cheer', 1.6); }
    super.afterSim();
  }
  pose(dt) {
    const st = this.state, q = this.pouch; if (!this.fig) this.fig = this.figs[st.turn]; this.setSling(st.turn); const s = this.sling; this.figures.length = 0;
    if (this.snap) { const u = this.snap.t / 0.055; q.x = lerp(this.snap.x, s.x, u * u); q.y = lerp(this.snap.y, s.y, u * u); } else if (st.phase !== 'pull') this.spring(q, s.x, s.y, 30, 0.16, dt);
    const p = this.sim.shot && this.sim.shot.main, fly = p && !p.gone;
    this.figs.forEach((f, i) => {
      const m = this.sim.men[i], mine = i === st.turn; f.x = m.x; f.y = m.y; f.poseT += dt; f.hold = Math.max(0, f.hold - dt); f.grip = mine ? q : this.slings[i]; f.near = mine; f.mood = mine && st.phase === 'aim' ? 'angry' : 'smug';
      let w = 'idle'; if (st.phase === 'flight' || st.phase === 'settle') w = mine && f.pose === 'fire' && f.poseT < 0.55 ? 'fire' : 'watch'; else if (mine && st.phase === 'walk') w = this.phaseT > LOAD ? 'squat' : 'idle'; else if (mine && st.phase === 'pull') w = 'pull'; else if (f.pose === 'eat' && f.poseT < 1.35) w = 'eat';
      if (m.air && m.vy > 160) { w = 'fall'; f.hold = 0; } else if (m.hp <= 0) w = 'lose'; if ((f.hold <= 0 || w === 'pull' || w === 'fire') && f.pose !== w) { f.pose = w; f.poseT = 0; }
      if (w === 'pull') { f.pull = clamp(Math.hypot(q.x - s.x, q.y - s.y) / LAUNCH.pull, 0, 1); f.aim = this.pull && this.pull.len > 4 ? this.pull.angle : f.face > 0 ? -0.5 : Math.PI + 0.5; }
      f.lookY = fly ? clamp((m.y - 118 - p.b.y) / Math.max(200, Math.abs(p.b.x - m.x)), -1, 1) : 0.15; this.figures.push(f);
    });
  }
  introFrom() { const o = this.sim.men[1 - this.state.turn]; return { x: o.x + o.face * 250, y: o.y - 220, zoom: 0.85 }; }      // from the other one back to whoever begins
  /** Both of them in view, with room behind the shooter to pull, and above for the arc. Too far apart for that: the target stays in, the shooter goes to the edge. Too small then (or the sheet is upright): only the shooter, as at any sling. */
  aimCam() {
    const [a, b] = this.sim.men, me = this.man, o = a === me ? b : a, BACK = 290, FRONT = 200, tall = Math.abs(a.y - b.y) + 200, H0 = VIEW.h, gap = Math.abs(o.x - me.x);
    const z = clamp(Math.min(VIEW.w / (gap + BACK + FRONT), H0 * 0.58 / tall), this.minZoom(), 1); if (VIEW.h > VIEW.w || z < 0.5) return this.slingCam(); const w = VIEW.w / z, h = H0 / z, dir = Math.sign(o.x - me.x) || me.face, spare = Math.max(0, w - gap - BACK - FRONT);
    // How far down the sheet the two stand: as low as 0.74 over flat ground, up to the middle when the ground between them drops away (a valley, the river, the foot of
    // a tower), so that what a shot can land on is in view before it is fired. 2026-12-29, the user: "camera is too high on desktop - can't see what's happening until i fire"
    const line = Math.min(Math.max(a.y, b.y), this.H), f = clamp(1 - (this.lowBetween(a, b) + 130 - line) / h, 0.5, 0.74);
    return this.clampCam({ x: o.x + dir * (FRONT + spare / 2 - w / 2), y: line + h * (0.5 - f), zoom: z });
  }
  /** The deepest open place between the two of them: the bottom of the valley, the river, the foot of a cliff. Looked up again only when the dirt or their places change. */
  lowBetween(a, b) {
    const T = this.terrain, key = T.version + ':' + Math.round(a.x / 20) + ':' + Math.round(b.x / 20); if (this.lowKey === key) return this.lowY;
    const x1 = Math.max(a.x, b.x), top = this.river || this.H; let low = 0;
    for (let x = Math.min(a.x, b.x); x <= x1 && low < top; x += 48) { let y = top; while (y > 0 && T.solid(x, y)) y -= 24; if (y > low) low = y; }
    this.lowKey = key; return this.lowY = Math.min(low, top);
  }
  drawSling(s, q, mine) { super.drawSling(s, q, mine); const o = this.slings[1 - this.state.turn]; super.drawSling(o, o, false); }
}
