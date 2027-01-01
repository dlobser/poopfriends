// The song's clock, as it is heard: pure arithmetic, no DOM (dev/audio-test.mjs drives it with made-up players).
// A player's own clock moves in steps (a few ms in Chrome, some 20 to 40 elsewhere), and what it says is old by the time it is read, never
// early. So: run on the computer's clock, take the freshest readings of the last half second (the third best, in case one is a slip) as the
// truth, and lean toward them gently.
// It never runs backward and never leaps, except where hold() puts it.
const WINDOW = .6, STALL = .3, YOUNG = .5;      // (YOUNG: Chrome says some 27 ms too much for the first tenth of a second after a start: only the newest readings count then, and it leans harder)
/** how hard it may lean, by how far out it is: 3% of the speed for a little, standing still or running double for a lot */
const lean = (e) => (e < .05 ? .03 : e < .15 ? .15 : 1);

export function createClock() {
  let t = 0, last = 0, held = true, raw0 = null, moved = 0, born = 0, seen = []; const stats = { leaps: 0, stalls: 0, off: 0 };
  return {
    stats, get t() { return t; }, get held() { return held; },
    /** stand at `at` until the player is heard to pass it (a start, a seek) */
    hold(at) { t = at; held = true; raw0 = null; seen = []; },
    /** raw: what the player says (less the output's delay), now: seconds of the computer's clock, running: it should be moving */
    at(raw, now, running = true) {
      const dt = Math.max(0, now - last); last = now;
      if (!running) { if (!held) { held = true; raw0 = null; seen = []; } return t; }
      if (held) {                                // it has started when its number moves and has reached the place where we stand
        if (raw0 === null) { raw0 = raw; return t; } if (raw === raw0 || raw < t) return t;
        if (raw - t > 1) stats.leaps++; held = false; t = raw; raw0 = raw; moved = born = now; seen = [[now, raw - now]]; return t;
      }
      const young = now - born < YOUNG;
      if (raw !== raw0) { raw0 = raw; moved = now; seen.push([now, raw - now]); const w = young ? .11 : WINDOW; while (seen[0][0] < now - w) seen.shift(); }
      else if (now - moved > STALL) { held = true; raw0 = raw; seen = []; stats.stalls++; return t; }       // it says nothing new: the sound has stopped
      const all = seen.map((v) => v[1]).sort((a, b) => b - a), best = all[Math.min(2, all.length >> 3)];
      const e = best + now - (t + dt), a = Math.abs(e); stats.off = e;
      if (e > 1) { stats.leaps++; t = best + now; return t; }                                       // (somebody else moved it)
      const by = Math.sign(e) * Math.min(a * Math.min(1, dt / (young ? .08 : .4)), dt * (young ? .3 : lean(a))); t += Math.max(0, dt + (a > .15 ? Math.sign(e) * Math.min(a, dt) : by)); return t;
    },
  };
}
