// The song: one <audio> element, its volume, and the clock of what is heard of it (clock.js). It plays straight to the loudspeakers, not
// through the AudioContext: the browser gives it a longer buffer there, so a busy picture cannot make it stutter, and its own clock already
// counts what is still on its way to the loudspeakers. Where that cannot be (an iPhone ignores an element's volume; a browser that will not
// lend the microphone module a copy of the song), route() sends it through the context instead, and the delay is taken off here.
import { createClock } from './clock.js';
const NOTHING = 'data:audio/wav;base64,UklGRiwAAABXQVZFZm10IBAAAAABAAEAgLsAAAB3AQACABAAZGF0YQgAAAAAAAAAAAAAAA==';
const secs = () => performance.now() / 1000, gone = () => Object.assign(new Error('another song came first'), { name: 'AbortError' });
const WHY = { 2: 'the file could not be read', 3: 'the file is damaged', 4: 'this browser cannot play this kind of file' };

export function createSong({ onEnd, onError, onState } = {}) {
  const el = new Audio(); el.preload = 'auto'; el.volume = .5; const deaf = el.volume !== .5, clock = createClock();     // deaf: it does not listen to `volume`
  let vol = 1, loud = 1, fade = 0, want = false, ended = false, has = false, dead = false, turn = 0, goal = null, seeking = false, waiting = false, out = null, opening = null; const stats = { startMs: 0, seekMs: 0, waits: 0 }; let asked = 0;
  const level = (k) => { loud = k; const v = Math.min(1, Math.max(0, vol * k)); if (out) { const c = out.ctx, g = out.gain.gain; g.cancelScheduledValues(c.currentTime); g.setTargetAtTime(v, c.currentTime, .004); } else el.volume = v; };
  /** a fade of a few hundredths, so that neither stopping nor starting in the middle of a wave clicks; `then` comes when the last of it has gone through. In a hidden page timers are slow: then at once. */
  function to(k, ms, then) { clearInterval(fade); fade = 0; if (document.hidden || !ms || loud === k) { level(k); then && then(); return; } const from = loud, t0 = performance.now();
    if (out) { const c = out.ctx.currentTime, g = out.gain.gain; g.cancelScheduledValues(c); g.setValueAtTime(g.value, c); g.linearRampToValueAtTime(Math.min(1, vol * k), c + ms / 1000); fade = setTimeout(() => { fade = 0; loud = k; then && then(); }, ms + 14); loud = k || .001; return; }
    fade = setInterval(() => { const q = Math.min(1, (performance.now() - t0) / ms); level(from + (k - from) * q); if (q === 1) { clearInterval(fade); fade = then ? setTimeout(() => { fade = 0; then(); }, 14) : 0; } }, 4); }
  const late = () => (out ? (out.ctx.outputLatency > 0 ? out.ctx.outputLatency : 0) + (out.ctx.baseLatency || 0) : 0);
  const moving = () => has && !el.paused && !el.seeking && !seeking && !waiting && !el.ended;
  const read = () => (goal !== null ? goal : ended ? clock.t : clock.at(el.currentTime - late(), secs(), moving()));
  let tries = 0;      // how often this jump has been asked for: a player that cannot go there (no range requests) must not be asked for ever
  function jump() { if (goal === null) return; seeking = true; asked = performance.now(); el.currentTime = goal; }
  const on = (n, f) => el.addEventListener(n, (e) => { if (has) f(e); });
  on('seeked', () => { if (goal === null) return; if (Math.abs(el.currentTime - goal) > .02 && !ended && ++tries < 3) { jump(); return; } if (tries >= 3) goal = el.currentTime; tries = 0; seeking = false; clock.hold(goal); goal = null; stats.seekMs = performance.now() - asked; if (want) to(1, 25); });
  on('playing', () => { waiting = false; if (want) { if (asked < 0) { stats.startMs = performance.now() + asked; asked = 0; } if (goal === null) to(1, 20); } });
  on('waiting', () => { waiting = true; stats.waits++; }); on('canplay', () => { waiting = false; }); on('timeupdate', read);
  on('pause', () => { if (want && !el.ended) { want = false; onState && onState(false); } });       // a headphone button, the system: not us
  on('play', () => { if (!want && !stopping) { want = true; ended = false; level(1); onState && onState(true); } });
  on('ended', () => { want = false; ended = true; goal = null; seeking = false; clock.hold(el.duration || clock.t); onEnd && onEnd(); });
  on('error', () => { const e = el.error; want = false; dead = true; onError && onError(new Error(WHY[e && e.code] || 'the song stopped working')); });
  let stopping = false;
  function halt(then) { want = false; if (el.paused) { then && then(); return; } stopping = true; const me = turn; to(0, 35, () => { if (me !== turn && !then) return; el.pause(); stopping = false; then && then(); }); }
  function empty() { has = false; ended = false; dead = false; goal = null; seeking = false; waiting = false; clock.hold(0); }
  return {
    el, clock, stats, deaf, get routed() { return !!out; }, get late() { return late(); }, get waiting() { return waiting; },
    get time() { return has ? read() : 0; }, get duration() { return has && Number.isFinite(el.duration) ? el.duration : 0; }, get playing() { return want; }, get ended() { return ended; }, get loaded() { return has; },
    set volume(v) { vol = v; if (!fade) level(loud); }, get volume() { return vol; },
    /** on the first tap: a phone lets an element play later only if it has played in answer to a finger */
    wake() { if (has || opening || !el.paused || el.src) return; el.src = NOTHING; el.play().catch(() => {}); },
    load(url) {
      const me = ++turn; if (opening) { opening(gone()); opening = null; }
      return new Promise((ok, no) => {
        const go = () => {
          if (me !== turn) return no(gone()); empty(); const off = new AbortController(), at = { signal: off.signal }; let wait = 0;
          const over = (e) => { clearTimeout(wait); off.abort(); if (opening === over) opening = null; if (e) { no(e); return; } has = true; level(1); ok({ duration: Number.isFinite(el.duration) ? el.duration : 0 }); };
          opening = over; el.addEventListener('error', () => over(new Error(WHY[el.error && el.error.code] || 'the song could not be opened')), at);
          el.addEventListener('canplay', () => over(), at); el.addEventListener('loadedmetadata', () => { wait = setTimeout(over, 600); }, at);       // (a phone reads no further before it plays)
          el.src = url; el.load();
        }; halt(go);
      });
    },
    async play() {
      if (!has) throw new Error('no song'); if (dead) throw new Error('this song does not work'); if (want) return true; const me = turn; clearInterval(fade); fade = 0; stopping = false; want = true; waiting = false; asked = -performance.now();
      if (ended) { ended = false; goal = 0; jump(); } if (el.paused) level(read() > .05 ? 0 : 1); else to(1, 20);
      try { await el.play(); return want && me === turn; } catch (e) { if (me !== turn || !want || e.name === 'AbortError') return false; want = false; throw e; }
    },
    pause() { if (want) halt(); },
    seek(t) { if (!has) return; const d = el.duration; t = Math.max(0, Number.isFinite(d) ? Math.min(t, Math.max(0, d - .05)) : t); if (!Number.isFinite(t)) return; ended = false; const busy = goal !== null; goal = t; clock.hold(t); if (busy) return; const me = turn; const go = () => { if (me === turn && goal !== null) jump(); }; if (want && loud > 0) to(0, 20, go); else go(); },
    stop() { const me = ++turn; if (opening) { opening(gone()); opening = null; } halt(() => { if (me !== turn) return; empty(); el.removeAttribute('src'); el.load(); }); clock.hold(0); },
    /** through the context from now on (for good: a browser does not undo it) */
    route(ctx, dest) { if (out) return out.gain; const gain = ctx.createGain(); gain.gain.value = vol * loud; ctx.createMediaElementSource(el).connect(gain); gain.connect(dest); out = { ctx, gain }; el.volume = 1; return gain; },
  };
}
