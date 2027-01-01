// Plays the tunes (score.js) on the instruments (kit.js): it looks a little ahead and hangs up the notes that are due. One buffer and one gain a note; clock: the audio clock only.
// A tune plays on a DECK: three layers (base, calm, fight) on one gain. Two decks at once only while one tune gives way to the next.
//   play(id)   that tune from its first bar; the old one fades. A short one (flop, clear) plays once.      next(id)  after the short one that is playing
//   hold() / go()   the tune stops where it is, and goes on from the same step      stop(secs)
//   heat(), calm()   given by index.js: 0..1, and whether nobody is left awake. Looked at every half bar: the fight comes in within a bar. When the last friend flops it goes
//              QUIET seconds later; when friends are only out of sight it waits HOLD seconds first.
import { HELD, pick } from './kit.js';
import { compile, isDrum, needs } from './score.js';
import { STINGS } from './tunes.js';
const AHEAD = .32, TRIM = .62;
/** instrument -> [loudness in the mix, left or right] */
export const MIX = {
  kick: [.74, 0], snare: [.42, .06], rim: [.4, .1], hat: [.38, .28], open: [.4, .28], shaker: [.4, -.32], tamb: [.4, -.3], clap: [.36, -.1], tom: [.5, -.16], bigtom: [.62, .08], conga: [.4, -.3], block: [.42, .34], clank: [.34, .36], pan: [.34, -.36], hiss: [.32, .3], scrub: [.38, -.3], drip: [.48, .3], crash: [.4, .2], parp: [.5, .14],
  bass: [.86, 0], sub: [.4, 0], pluck: [.6, -.16], pick: [.5, -.26], chop: [.34, .24], lead: [.62, .08], horn: [.5, .2], rude: [.5, -.06], toot: [.66, .04], bell: [.5, -.2],
};
/** the calm arrangement is also a little softer: what the other two layers stand at while the fight layer stands at x */
const BASE = (x) => .78 + .22 * x, CALM = (x) => .86 * Math.cos(x * Math.PI / 2);
/** how much of the fight layer a heat asks for: under .1 none (under .04 once it is in); one friend near is already more than half of it */
const level = (h, on) => { if (h < (on ? .04 : .1)) return 0; const t = Math.max(0, Math.min(1, (h - .1) / .35)); return .55 + .45 * t * t * (3 - 2 * t); };
/** seconds the layer stays after the last time it was asked for: friends out of sight for a moment do not switch it off and on */
const HOLD = 6;
/** seconds it stays after the last one awake has flopped: often the next ones wake a moment later */
const QUIET = 2.5;

export function createBand(desk, bank, { heat = () => 0, calm = () => false, over = () => {}, random = Math.random } = {}) {
  const live = new Set(), decks = [], stats = { most: 0, dropped: 0, late: 0 }, MOST = desk.light ? 40 : 72; let on = null, want = null, after = null, timer = 0, held = false;
  function layerOf(D, l, inst) { const k = l + inst; let g = D.pans.get(k); if (!g) { const p = MIX[inst][1] ? desk.panner(MIX[inst][1]) : null; g = p || D.layers[l]; if (p) p.connect(D.layers[l]); D.pans.set(k, g); } return g; }
  function note(D, l, t, inst, m, secs, vel) {
    if (live.size >= MOST && vel < .6) { stats.dropped++; return; } const [name, z, rate] = pick(inst, m); if (!bank.has(name, z)) return; const b = bank.take(desk.ctx, name, z), c = desk.ctx, s = c.createBufferSource(), g = c.createGain(), v = { s, g, t, D }; s.buffer = b; s.playbackRate.value = rate; const loud = vel * MIX[inst][0]; g.gain.value = loud; s.connect(g); g.connect(layerOf(D, l, inst));
    const real = b.duration / rate; s.start(t); if (HELD.has(inst) && secs < real - .08) { g.gain.setValueAtTime(loud, t + secs); g.gain.setTargetAtTime(0, t + secs, .022); s.stop(t + secs + .2); }
    live.add(v); stats.most = Math.max(stats.most, live.size); s.onended = () => { live.delete(v); s.disconnect(); g.disconnect(); };
  }
  function deck(id, at) {
    const c = desk.ctx, G = (v) => { const g = c.createGain(); g.gain.value = v; return g; }, D = { id, sting: STINGS[id] || null, C: STINGS[id] ? null : compile(id), out: G(TRIM), layers: { base: G(1), calm: G(1), fight: G(0) }, pans: new Map(), next: at, pos: 0, fight: 0, asked: 0, askedAt: -9, calmAt: 0, end: Infinity };
    for (const l in D.layers) D.layers[l].connect(D.out); D.out.connect(desk.nodes.mus); decks.push(D); return D;
  }
  function scrap(D) { for (const v of live) if (v.D === D) { try { v.s.stop(); } catch { /* over */ } } for (const g of D.pans.values()) g.disconnect(); for (const l in D.layers) D.layers[l].disconnect(); D.out.disconnect(); decks.splice(decks.indexOf(D), 1); }
  function fade(D, secs) { const t = desk.ctx.currentTime; if (D.end < Infinity) return; D.end = t + secs; D.out.gain.cancelScheduledValues(t); D.out.gain.setTargetAtTime(0, t, secs / 5); }
  /** what is hung up but has not sounded never comes; what sounds dies away */
  function cut(D, tau = .025) { const t = desk.ctx.currentTime; for (const v of live) if (v.D === D) { try { const g = v.g.gain; g.cancelScheduledValues(0); if (v.t > t) { g.value = 0; v.s.stop(t); } else { g.setValueAtTime(g.value, t); g.setTargetAtTime(0, t, tau); v.s.stop(t + tau * 8); } } catch { /* over */ } } }
  /** where the fight layer is going from this half bar on */
  function steer(D, t, half) {
    if (D.C.heat || !calm()) D.calmAt = t; const over = t - D.calmAt > QUIET, ask = over ? 0 : level(D.C.heat ?? heat(), D.fight > 0), from = D.fight; if (over || ask >= D.asked || t - D.askedAt > HOLD) { D.asked = ask; D.askedAt = t; } const to = D.asked; let x = to > from ? Math.min(to, from + .55) : Math.max(to, from - .3); if (Math.abs(x - to) < .02) x = to; if (D.pos === 0) x = to; if (D.pos && x === from) return;
    const at = D.pos ? half * .9 : .01, L = D.layers; for (const [g, v] of [[L.fight.gain, (q) => q], [L.calm.gain, CALM], [L.base.gain, BASE]]) { g.setValueAtTime(v(D.pos ? from : x), t); g.linearRampToValueAtTime(v(x), t + at); } D.was = Math.max(from, x); D.fight = x;
  }
  function run(D, to) {
    const C = D.C; while (D.next < to && D.next < D.end) {
      const s = D.pos % C.steps, b = Math.floor(D.pos / C.steps), spb = C.step; if (s % (C.steps / 2) === 0) { D.was = D.fight; steer(D, D.next, C.steps / 2 * spb); }
      const swing = C.steps === 16 && s % 2 ? C.swing * spb : 0, calm = D.fight < .98 || D.was < .98, fight = D.fight > 0 || D.was > 0;
      C.notes((l, inst, m, len, v) => { if ((l === 'calm' && !calm) || (l === 'fight' && !fight)) return; const drum = isDrum(inst), loose = (random() - .5) * (drum ? .005 : inst === 'bass' ? .006 : .012); note(D, l, Math.max(desk.ctx.currentTime, D.next + swing + loose + (drum ? .002 : .004)), inst, m, len * spb * .93, v * (.93 + .14 * random())); }, b, s);
      D.pos++; D.next += spb;
    }
  }
  function begin() {
    if (!want || held || !desk.live) return; const id = want, list = STINGS[id] ? STINGS[id].notes.map(([, i, m]) => [i, m]) : needs(id); if (!bank.has('k-kick', 0) || !list.every(([i, m]) => { const [n, z] = pick(i, m); return bank.has(n, z); })) return;       // not made yet: the old one plays on
    want = null; const t = desk.ctx.currentTime + .06; if (on) fade(on, STINGS[id] ? .35 : 1.3); on = deck(id, t);
    if (on.sting) { for (const [at, inst, m, len, v] of on.sting.notes) note(on, 'base', t + at, inst, m, len, v); on.next = t + on.sting.secs; } else { const g = on.out.gain; g.setValueAtTime(0, t - .05); g.linearRampToValueAtTime(TRIM, t + .02); }
  }
  function tick() {
    if (!desk.ctx || !desk.live) return; if (want) begin(); if (held) return; const now = desk.ctx.currentTime;
    for (const D of [...decks]) {
      if (D.end < Infinity && now > D.end + .1) { scrap(D); continue; }
      if (D.sting) { if (D === on && now >= D.next - .12 && !want) { D.end = now + 1; on = null; if (after) { want = after; after = null; begin(); } else over(); } continue; }
      if (D.next < now) { stats.late++; const miss = Math.ceil((now + .02 - D.next) / D.C.step); D.next += miss * D.C.step; D.pos += miss; }        // the page was busy: the beat is kept, what was missed is missed
      run(D, now + AHEAD);
    }
  }
  const clock = () => { if (!timer && !desk.offline) timer = setInterval(tick, 80); };
  const ask = (id) => { const L = STINGS[id] ? STINGS[id].notes.map(([, i, m]) => [i, m]) : needs(id), seen = new Set(), l = []; for (const [i, m] of L) { const [n, z] = pick(i, m); if (!seen.has(n + z)) { seen.add(n + z); l.push([n, z]); } } return l; };
  return {
    stats, live, decks, tick, ask,
    get playing() { return want || (on ? on.id : null); }, get id() { return on ? on.id : null; }, get fight() { return on ? on.fight : 0; }, get at() { return on && on.C ? { bar: Math.floor(on.pos / on.C.steps) % on.C.bars, of: on.C.bars } : null; },
    play(id) { after = null; want = id; bank.rush(ask(id)); clock(); tick(); }, next(id) { after = id; bank.rush(ask(id)); }, get after() { return after; },
    stop(secs = .4) { want = after = null; if (on && desk.ctx) { fade(on, secs); on = null; } },
    hold() { if (held) return; held = true; if (!desk.ctx) return; const now = desk.ctx.currentTime; for (const D of [...decks]) { cut(D); if (D !== on) { D.end = Math.min(D.end, now); continue; } if (D.C) { const back = Math.max(0, Math.floor((D.next - now) / D.C.step)); D.pos = Math.max(0, D.pos - back); for (const [g, v] of [[D.layers.fight.gain, D.fight], [D.layers.calm.gain, CALM(D.fight)], [D.layers.base.gain, BASE(D.fight)]]) { g.cancelScheduledValues(0); g.setTargetAtTime(v, now, .01); } } else D.next = now; } },
    go() { if (!held) return; held = false; if (desk.ctx && on) on.next = desk.ctx.currentTime + (on.C ? .08 : 0); clock(); tick(); },
    close() { clearInterval(timer); timer = 0; },
  };
}
