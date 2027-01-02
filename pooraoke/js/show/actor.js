// One of the friends on the stage: where he is, where he is going, what he dances, and what he is in the middle of. The figure module does the
// acting; this says which pose, on which beat, facing where. Three things lie over each other, the first that has something to say wins:
//   act     a plan in beats: poses one after the other and things that happen at a beat (a spray, a bow, a flinch)
//   motion  on the way to another place (on foot, or dancing across)
//   move    the dance, or the way of singing
// Lengths are world units; z is how far back he stands (units at 900). All times called b are the show's beats (S.B).
import { earthy } from '../core/look.js';
import { ANIMALS, STAGE } from '../core/catalog.js';
import { clamp, num, mix, ease } from './parts.js';
import { STRIDE, poseOf, poseOfMove, isDance, dance, fit } from './moves.js';

const HEAD = { rabbit: 0.27, wombat: 0.29, cow: 0.24, bird: 0.27, hippo: 0.26, penguin: 0.25, goose: 0.17, elephant: 0.24, kengo: 0.26 };      // how big each one's head is, in his own heights
// where things are on somebody when the figure module cannot say (in node), [forward, up] in his own heights
const STAND = { head: [0.05, 0.76], eyes: [0.1, 0.79], mouth: [0.13, 0.68], top: [0.03, 1], butt: [-0.15, 0.3], hand: [0.2, 0.6], feet: [0, 0] };
const LOW = { head: [0.08, 0.52], eyes: [0.13, 0.55], mouth: [0.16, 0.45], top: [0.06, 0.76], butt: [-0.2, 0.15], hand: [0.25, 0.3], feet: [0, 0] };
const BENT = { head: [0.24, 0.42], eyes: [0.28, 0.42], mouth: [0.3, 0.36], top: [0.3, 0.6], butt: [-0.14, 0.46], hand: [0.1, 0.25], feet: [0, 0] };
const FLAT = { head: [-0.4, 0.16], eyes: [-0.4, 0.22], mouth: [-0.34, 0.2], top: [-0.4, 0.34], butt: [0.02, 0.05], hand: [-0.1, 0.06], feet: [0.4, 0.05] };
const WORM = { head: [0.4, 0.22], eyes: [0.44, 0.24], mouth: [0.46, 0.18], top: [0.42, 0.38], butt: [-0.2, 0.2], hand: [0.3, 0.05], feet: [-0.5, 0.02] };
const GUESS = { squat: LOW, push: LOW, strain: LOW, land: LOW, drop: LOW, slip: FLAT, down: FLAT, bumshake: BENT, dance2: BENT, dance5: WORM };
const MOOD = { twerk: 'smug', bumshake: 'manic', disco: 'smug', moonwalk: 'smug', robot: '', sway: 'happy' };

export class Actor {
  constructor(S, id) {
    this.S = S; this.id = id; this.role = 'dancer'; this.color = earthy(ANIMALS[id].poo.color); this.on = false;
    this.fig = { id, x: 0, y: 0, z: 0, face: 1, turn: 0.6, pose: 'idle', poseT: 0, beat: 0, mood: '', scale: 1, look: 0, lookY: 0, talk: 0, layer: 1, al: 1, holding: '', mess: 0, messColor: this.color.slice(), squash: 0, lean: 0, lift: true };
    this.messColor = null; this.clear();
  }
  clear() {
    this.x = 0; this.z = 100; this.vx = 0; this.up = 0; this.face = 1; this.turn = 0.6; this.pose = 'idle'; this.poseT = 0; this.beat = 0; this.motion = null; this.move = null; this.act = null; this.jets = []; this.look = 0; this.lookY = 0; this.eyes = null; this.mood = ''; this.talk = 0; this.mess = 0; this.messT = 9; this.messColor = null;
    this.goo = 0; this.gooOf = null; this.splatT = 0; this.sq = 0; this.sv = 0; this.lean = 0; this.leanTo = 0; this.push = 0; this.stepN = 0; this.lastPoo = -99; this.lastHit = -99; this.shake = 0; this.home = { x: 0, z: 100 }; this.gone = false; this.seed = this.S.R.range(0, 9); this.glanceT = 1; this.hangT = this.S.R.range(1, 4);
    this.hx = this.hy = this.bx = this.by = 0; this.hr = this.br = this.bh = 1; this.floor = 0; this.tall = 1; this.size();
  }
  size() { const S = this.S; this.p = S.near(this.z); this.y = S.line(this.z); this.tall = STAGE.figure * Math.min(S.W, S.H) * ANIMALS[this.id].size * this.p; this.hr = this.tall * (HEAD[this.id] || 0.25); }
  get still() { return !this.motion; }
  get busy() { return !!this.act; }
  /** free for something new: here, not walking, not in the middle of anything */
  get free() { return this.on && !this.act && !this.motion && this.role !== 'leaving'; }

  /* ---- where he stands ---- */
  put(x, z) { this.x = x; this.z = z; this.home.x = x; this.home.z = z; this.motion = null; this.size(); }
  /** go there. how: '' on foot, 'dance' without leaving the dance. fast: he is late */
  go(x, z, how = '', fast = 0) {
    const S = this.S, U = S.U; this.home.x = x; this.home.z = z; const d = Math.abs(x - this.x), q = Math.abs(z - this.z) * U; if (d < 6 * U && q < 8 * U) { this.motion = null; this.x = x; this.z = z; return 0; }
    const far = Math.hypot(d, q * 0.7), slide = how === 'dance' || far < 62 * U, v = slide ? 105 : far > 620 * U || fast ? 430 : 235, dur = Math.max(slide ? 0.7 : 0.45, far / (v * U)); if (this.motion && !slide) this.motion = null;
    this.motion = { x0: this.x, z0: this.z, x1: x, z1: z, t: 0, dur, gait: slide ? '' : v > 400 ? 'run' : this.id === 'penguin' ? 'waddle' : 'walk' }; return dur;
  }
  /* ---- what he dances ---- */
  /** id: a DANCES or SINGING id. o: the beat the round begins on. face, turn: which way (a dance has its own angle) */
  setMove(id, o, { face = this.face, turn = 0.8, mood } = {}) { const asked = id; id = fit(id, this.id); this.move = { id, asked, pose: poseOfMove(id), o, m: this.S.m, face, turn: isDance(id) && dance(id).bum ? -1 : turn, mood: mood != null ? mood : MOOD[id] != null ? MOOD[id] : 'happy' }; }
  /** a plan in beats. rank: what may push it aside. segs: [{ pose, b0, b1, len?, face?, turn?, mood?, look?, beat? }]; marks: [{ b, f }]; end: when it is over (however it ends) */
  play(rank, segs, marks = [], end = null, name = '') { if (this.act) { if (this.act.rank > rank) return false; this.stop(); } marks.sort((a, b) => a.b - b.b); this.act = { rank, segs, marks, end, name, from: this.S.B, to: segs[segs.length - 1].b1, i: 0 }; return true; }
  stop() { const a = this.act; this.act = null; this.shake = 0; this.up = Math.min(this.up, 0); if (a && a.end) a.end(this); }
  nudge(dx) { this.push += dx; }

  /* ---- one step ---- */
  step(h) {
    const S = this.S, U = S.U, B = S.B, wasX = this.x; let pose = '', beat = 0, T = -1, face = this.face, turn = 0.8, mood = this.mood, len = 0; this.messT += h; this.splatT -= h; if (this.goo > 0) this.goo = Math.max(0, this.goo - h * 0.16);
    if (this.mess > 0) this.mess = Math.max(0, this.mess - h * (S.resting ? 0.03 : 0.004 + 0.03 * Math.max(0, this.mess - 0.35)));
    // on the way
    const m = this.motion; let gait = '';
    if (m && !(this.act && this.act.rank > 1)) {
      m.t += h; const u = clamp(m.t / m.dur, 0, 1), e = m.gait ? mix(u, ease(u), m.in ? 0.35 : 0.6) : ease(u); this.x = mix(m.x0, m.x1, e); this.z = mix(m.z0, m.z1, e); if (m.gait) gait = m.gait; if (u >= 1) { this.motion = null; if (m.done) m.done(this); }
    }
    if (this.push) { const q = this.push * Math.min(1, h * 9); this.push = Math.abs(this.push) < 0.5 ? 0 : this.push - q; this.x += q; } else if (!m && !this.act && Math.abs(this.x - this.home.x) > U) this.x += (this.home.x - this.x) * Math.min(1, h * 1.6);
    this.vx = (this.x - wasX) / h;
    // what he is in the middle of
    let a = this.act;
    if (a) { while (this.act === a && a.i < a.marks.length && B >= a.marks[a.i].b) { const q = a.marks[a.i++]; q.f(this); } if (this.act === a && B >= a.to) this.stop(); a = this.act; }
    if (S.halted && !a) { pose = this.role === 'singer' && this.move && !isDance(this.move.id) ? poseOfMove('mictap') : 'idle'; beat = B; }
    else if (a) { let s = a.segs[0]; for (const q of a.segs) if (B >= q.b0) s = q; pose = poseOf(s.pose); beat = (B - (s.beat != null ? s.beat : s.b0)) * S.m; const real = (B - s.b0) * S.spb; T = s.len ? clamp((B - s.b0) / Math.max(0.01, s.b1 - s.b0), 0, 1) * s.len : Math.max(0, real) + (s.skip || 0); if (s.face) face = s.face; if (s.turn != null) turn = s.turn; if (s.mood != null) mood = s.mood; }
    else if (gait) { pose = gait; face = this.vx < 0 ? -1 : 1; turn = 0.12; len = 1; }
    else if (this.move) { const v = this.move; pose = v.pose; beat = (B - v.o) * v.m; face = v.face; turn = v.turn; if (!mood) mood = v.mood; if (m && !m.gait && v.id === 'moonwalk') face = m.x1 > m.x0 ? -1 : 1; }
    else pose = 'idle';
    if (pose !== this.pose) { this.pose = pose; this.poseT = 0; } else if (len) this.poseT += Math.abs(this.vx) * h / ((STRIDE[pose] || 225) * U * this.p) || h * 0.5; else this.poseT += h;
    if (T >= 0) this.poseT = T; this.beat = beat; this.face = face; this.turn = turn; this.showMood = mood;
    // feet
    if (gait) { this.stepN += Math.abs(this.vx) * h / (0.26 * this.tall); if (this.stepN >= 1) { this.stepN %= 1; S.emit('step', this.x, { who: this.id }); if (S.goo.at(this.x) > 3 * U) { S.splash(this.x, 3); S.goo.poke(this.x, 40 * U); } } }
    // eyes
    let lx = 0, ly = 0; const e = this.eyes || (a && a.look) || null;
    if (e) { const ex = e.on !== undefined && e.hx ? e.hx : e.x; lx = clamp((ex - this.x) / (260 * U), -1, 1); ly = e.up ? -0.6 : num(e.y, 0.1); } else { this.glanceT -= h; if (this.glanceT < 0) { this.glanceT = S.R.range(1.2, 3.8); this.glance = S.R.next() < 0.45 ? S.R.range(-0.7, 0.7) : 0; } lx = this.glance || 0; }
    const k = Math.min(1, h * 9); this.look += (lx - this.look) * k; this.lookY += (ly - this.lookY) * k;
    this.sv += (-210 * this.sq - 15 * this.sv) * h; this.sq = clamp(this.sq + this.sv * h, -0.3, 0.3); this.lean += (this.leanTo - this.lean) * Math.min(1, h * 6);
    this.size(); this.geometry();
  }
  part(name) { return (GUESS[this.pose] || STAND)[name] || STAND.head; }
  spotX(name) { return this.x + this.part(name)[0] * this.tall * this.face * (1 - 0.75 * Math.abs(this.turn)); }
  spotY(name) { return this.y - this.up - this.part(name)[1] * this.tall; }
  geometry() { this.hx = this.spotX('head'); this.hy = this.spotY('head'); const u = this.y - this.up - this.hy; this.bx = this.x; this.bh = Math.max(this.tall * 0.14, (u - this.hr * 0.5) * 0.5); this.br = this.tall * 0.2; this.floor = this.y - this.up; this.by = this.floor - this.bh; }
  compose() {
    const f = this.fig, S = this.S, sh = this.shake * S.U; f.x = this.x + (sh ? Math.sin(S.time * 91) * sh : 0); f.y = this.y - this.up; f.z = this.z; f.face = this.face; f.turn = this.turn; f.pose = this.pose; f.poseT = this.poseT; f.beat = this.beat; f.mood = this.showMood || ''; f.scale = S.U * this.p; f.look = this.look; f.lookY = this.lookY; f.talk = this.talk;
    f.holding = this.mic ? 'mic' : ''; f.mess = this.mess; const c = this.messColor || this.color; f.messColor[0] = c[0]; f.messColor[1] = c[1]; f.messColor[2] = c[2]; f.squash = this.sq; f.lean = this.lean; return f;
  }
  /** down hard: dust, a squash, a splash if it is wet there */
  thump(k) { const S = this.S, U = S.U; this.sv = -2.6 - 4 * k; S.emit('land', this.x, { who: this.id, size: k * ANIMALS[this.id].size }); S.dust(this.x, 2 + Math.round(6 * k), 24 * U, this.y); S.goo.poke(this.x, 150 * k * U); if (S.goo.at(this.x) > 3 * U) S.splash(this.x, 5 + 7 * k); }
}
