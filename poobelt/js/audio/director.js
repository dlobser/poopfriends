// What the rules say -> sounds; the battle cries; which tune is on. Nobody has listened to any of this yet: it was made by measuring.
import { CRIES } from '../core/cries.js';
import { keyOf } from './band.js';
const TIRED = 1;      // from the first stale use on, the word comes out worn (js/game: `tired`)

export function createDirector(engine, shot, loop, { bank, band, panOf, whoOf }) {
  const held = [null, null], at = (x) => ({ x }); const stop = (p) => { if (held[p]) { try { held[p].stop?.(); } catch { /* it was gone */ } held[p] = null; } };
  const hold = (p, name, x) => { stop(p); held[p] = loop(name, { x }) || null; };
  const mouth = [null, null]; let cast = [0, 0];
  function hear(events, b) {
    for (const e of events) {
      const f = e.p !== undefined ? b.fighters[e.p] : null, x = e.x ?? (f ? f.x : 620), who = f ? f.char.id : 0, o = at(x);
      switch (e.type) {
        case 'round': bank.cries(cast, [keyOf(e.n), keyOf(e.n) + 2]); band.round(e.n); break; case 'fight': shot('go', { x: 620, gain: 0.8 }); break;
        case 'move': stop(e.p); if (e.move === 'brown') { shot('gurgle', { x, pitch: 0.7 }); band.rise(); } else if (e.move === 'lob') shot('grunt', { x, who }); else if (e.move === 'shake') shot('eww', { x, who }); if (e.tired) shot('wheeze', { x, gain: 0.45 + 0.12 * e.tired, pitch: 1.16 - 0.07 * e.tired }); if (e.tired > 2) shot('gasp', { x, who, gain: 0.6, delay: 0.25 }); break;
        case 'act': stop(e.p); if (e.move === 'fling' || e.move === 'low') shot('whoosh', { x, pitch: 1.15 + e.string * 0.12 }); else if (e.move === 'smear') shot('squish', o); else if (e.move === 'blast') { shot('bigfart', { x, pitch: 1.1, delay: 0.05 }); shot('spatter', o); } else if (e.move === 'brown') { shot('bigfart', { x, pitch: 0.72 }); shot('boom', o); hold(e.p, 'jet', x); } else if (e.move === 'lob') shot('slidewhistle', { x, gain: 0.7 }); else if (e.move === 'skid') { shot('squeak', o); hold(e.p, 'slide', x); } else if (e.move === 'shake') shot('flap', o); else if (e.move === 'grab' || e.move === 'hat') shot('whoosh', { x, pitch: 0.8 }); else if (e.move === 'mail') shot('whoosh', { x, pitch: 1.3 }); else if (e.move === 'spin') { shot('whoosh', { x, pitch: 1 }); shot('spatter', o); } else if (e.move === 'dust') shot('fart', { x, pitch: 1.35 }); else if (e.move === 'bomb') shot('slidewhistle', { x, gain: 0.5, pitch: 1.2 }); else if (e.move === 'jet' || e.move === 'gey') { shot('bigfart', { x, pitch: 1.35, gain: 0.8 }); shot('spatter', o); } else if (e.move === 'dry') shot('drytoot', { x, gain: 0.8 }); break;
        case 'jump': shot('hop', o); break; case 'touch': shot(e.hard ? 'thud' : 'hop', { x, gain: e.hard ? 1 : 0.45, pitch: 0.8 }); if (e.hard) shot('splat', o); break; case 'crumb': shot('plop', { x, gain: 0.35 }); break;
        case 'loaded': shot('rumble', { x, gain: 0.6 }); if (!band.playing || !engine.musicBus || engine.musicBus.gain.value < 0.001) shot('ding', { x, pitch: 1.5, gain: 0.8 }); else band.loaded(e.p); break;
        case 'hit': { const g = Math.min(1.2, 0.5 + e.amount / 14); shot(e.amount > 7 ? 'splat' : 'plop', { x, gain: g, pitch: 1.15 - e.amount / 50, wet: 0.8 }); if (!e.more) shot('slap', { x, gain: g * 0.8 }); if (e.amount > 6 && !e.more) shot(e.move === 'smear' || e.move === 'rub' ? 'bleh' : 'ow', { x, who, delay: 0.05 }); if (e.move === 'lob') shot('bonk', o); break; }
        case 'parry': shot('clang', { x, pitch: 1.55, gain: 0.9 }); shot('slap', { x, gain: 0.8, pitch: 1.3 }); shot('boing', { x: b.fighters[e.by].x, pitch: 1.35, gain: 0.6, delay: 0.09 }); shot('gasp', { x: b.fighters[e.by].x, who: b.fighters[e.by].char.id, delay: 0.16 }); break;
        case 'block': shot('slap', { x, gain: 0.5, pitch: 0.8 }); shot('spatter', { x, gain: 0.5 }); break; case 'broken': shot('birdies', o); shot('gasp', { x, who }); break;
        case 'grab': shot('squish', { x, pitch: 0.8 }); shot('gasp', { x, who: b.fighters[e.on].char.id }); break; case 'escape': case 'clash': shot('bonk', o); break;
        case 'fleck': if (e.n > 0.2) shot('spatter', { x, gain: Math.min(0.8, e.n) }); break; case 'splat': shot('splat', o); break; case 'thud': band.down(); shot('thud', o); shot('flop', { x, gain: 0.6 }); break; case 'dash': shot('hop', o); break; case 'shaken': shot('spatter', { x, gain: 1 }); break;
        case 'full': shot('gurgle', { x, pitch: 1.1 }); break; case 'sudden': shot('matchpoint', { x: 620 }); break;
        case 'over': stop(0); stop(1); band.over(e.winner < 0 ? 'even' : e.how === 'covered' ? 'covered' : 'time'); if (e.how === 'covered') shot('flush', { x: 620, gain: 0.8 }); if (e.winner >= 0) shot('woohoo', { x: b.fighters[e.winner].x, who: b.fighters[e.winner].char.id, delay: 0.7 }); break;
      }
    }
    for (let p = 0; p < 2; p++) if (held[p] && b.fighters[p].state !== 'move') stop(p);
  }

  /* ── the battle cries ── */
  /** let the voice of p go, `at` seconds from now */
  function shut(p, tau = 0.012, at = 0) { const m = mouth[p]; if (!m || m.done) return; const t = engine.ctx.currentTime + at; try { m.gain.gain.cancelScheduledValues(t); m.gain.gain.setTargetAtTime(0, t, tau); m.src.stop(t + tau * 7); } catch { /* it was over */ } }
  /** what js/core/cries.js says is due */
  function cry(cues, b) {
    for (const c of cues) {
      if (c.cut) { if (engine.ctx) shut(c.p, 0.022); mouth[c.p] = null; continue; } if (!engine.ready() || engine.muted) continue;
      const f = b.fighters[c.p], C = CRIES[c.id], got = bank.cry(engine.ctx, c.id, c.part, whoOf(f.char.id), band.key, c.tired >= TIRED ? 1 : 0); const late = c.part ? C.late || 0 : 0; shut(c.p, 0.01, late); mouth[c.p] = null; if (!got) continue;
      const other = mouth[1 - c.p], both = other && !other.done, pan = Math.max(-0.75, Math.min(0.75, panOf(f.x) * 0.7 + (c.p ? 0.22 : -0.22)));      // two who shout stand apart, even belly to belly
      const v = engine.play(got[0], { bus: 'cry', gain: both ? 0.85 : 1, rate: got[1], pan, prio: 9, delay: late }); mouth[c.p] = v; if (!v) continue;
      let len = got[0].duration / got[1] + late; if (!c.part && c.wind) { len = c.wind; if (C.gap) shut(c.p, 0.007, c.wind - C.gap); } if (c.id === 'brown' && c.part === 1) len = 1.4; band.duck(len); engine.under(len);
    }
  }
  /** what: 'menu', 'fight' (with the bout: the same one again goes on where it was), 'win' or 'even' (the end of a match), or nothing: silent at once */
  function music(what, b) {
    if (what === 'fight') { const ids = b.fighters.map((f) => whoOf(f.char.id)); if (ids.join() !== cast.join() || !b.ticks) { cast = ids; bank.cries(cast, [keyOf(b.round), keyOf(b.round) + 2]); for (const w of cast) bank.cast(w); } band.fight(b); return; }
    stop(0); stop(1); if (what === 'menu') band.calm(); else if (what === 'win' || what === 'even') band.win(what === 'win'); else { band.stop(); engine.hush(); mouth[0] = mouth[1] = null; }
  }
  return { hear, cry, music };
}
