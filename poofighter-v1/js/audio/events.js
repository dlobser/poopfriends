// The sim reports up to 256 landings, bounces and squishes per step. Played one by one that is a wall of
// noise and a dead phone. So they are gathered into a handful of bins; each bin speaks at most every
// few hundredths of a second, with one voice for the biggest hit and one "many small ones" voice that
// grows with the square root of how many there were. And the busier it gets, the quieter each voice is.
// Landings in this game come in bursts (a load arriving), often while nothing else happens: the first
// one after a pause speaks at full size, the rest of the burst is texture under it.
import { EV, EVSTRIDE, MAT } from '../core/consts.js';
import { clamp, lerp } from './dsp.js';

const LAND = 0, SOLID = 1, BOUNCE = 2, DRIP = 3, POP = 4, SQUISH = 5, BINS = 6;
/** s between two utterances of the same bin */
const GAP = [0.075, 0.06, 0.055, 0.11, 0.08, 0.16];

export function createEvents(engine, materials, shot) {
  const n = new Float32Array(BINS), top = new Float32Array(BINS), sum = new Float32Array(BINS);
  const xs = new Float32Array(BINS), topX = new Float32Array(BINS), wet = new Float32Array(BINS), wait = new Float32Array(BINS);
  const runny = new Float32Array(MAT.COUNT), solid = new Uint8Array(MAT.COUNT), size = new Float32Array(MAT.COUNT);
  for (let m = 0; m < MAT.COUNT; m++) {
    const d = materials[m] || {};
    runny[m] = d.runny ?? 0.5; solid[m] = (d.solid ?? 0) >= 0.9 ? 1 : 0; size[m] = d.size ?? 1;
  }
  let last = 0, heat = 0;
  const big = new Float32Array(BINS); // size of the lump that made the biggest hit

  function speak(b, now) {
    const count = n[b], hit = top[b], x = sum[b] > 0 ? xs[b] / sum[b] : topX[b], w = clamp(sum[b] > 0 ? wet[b] / sum[b] : 0.5, 0, 1);
    const many = Math.min(1, Math.sqrt(count / 40)), calm = 1 / (1 + 0.32 * heat);
    n[b] = top[b] = sum[b] = xs[b] = wet[b] = 0;
    wait[b] = now + GAP[b] * lerp(0.8, 1.4, Math.random());
    const say = (name, gain, pitch, px = topX[b]) => {
      if (gain * calm < 0.012) return;
      if (shot(name, { x: px, gain: gain * calm, pitch, wet: w }, -1)) heat += 1.15;
    };
    const small = lerp(1.35, 0.8, hit); // hard hits sound bigger
    switch (b) {
      case LAND:
        if (count >= 5) say('spatter', 0.14 + 0.5 * many, lerp(1.25, 0.85, hit), x);
        if (hit > 0.55) say('splat', 0.2 + 0.5 * hit, small);
        else if (count < 5 || Math.random() < 0.3) say(w < 0.5 ? 'splat' : Math.random() < 0.5 ? 'drip' : 'plop', 0.1 + 0.55 * hit, small * 1.15);
        break;
      case SOLID:
      case BOUNCE:
        if (count >= 5) say('rattle', 0.15 + 0.5 * many, lerp(1.25, 0.9, hit), x);
        if (count < 5 || hit > 0.5) say('pellet', 0.1 + 0.6 * hit, clamp(1.5 / (0.5 + 0.6 * big[b]), 0.6, 2));
        break;
      case DRIP: say('drip', 0.14 + 0.35 * hit + 0.15 * many, lerp(1.2, 0.8, hit)); break;
      case POP: say(hit > 0.75 ? 'pop' : 'bubble', 0.25 + 0.5 * hit, small); break;
      default: say('squish', 0.15 + 0.45 * hit, small);
    }
  }

  return function simEvents(ev, count) {
    if (!ev || !engine.ready() || engine.muted) return;
    const now = engine.ctx.currentTime;
    heat *= Math.exp(-Math.max(0, now - last) / 0.3);
    last = now;
    const max = Math.min(count | 0, Math.floor(ev.length / EVSTRIDE));
    for (let i = 0, o = 0; i < max; i++, o += EVSTRIDE) {
      const type = ev[o], x = ev[o + 1], k = clamp(ev[o + 3] || 0, 0, 1), m = clamp(ev[o + 4] | 0, 0, MAT.COUNT - 1);
      const b = type === EV.LAND ? (solid[m] ? SOLID : LAND) : type === EV.BOUNCE ? BOUNCE : type === EV.DRIP ? DRIP : type === EV.POP ? POP : type === EV.SQUISH ? SQUISH : -1;
      if (b < 0) continue;
      const v = k + 0.05;
      n[b]++; sum[b] += v; xs[b] += v * x; wet[b] += v * runny[m];
      if (k >= top[b]) { top[b] = k; topX[b] = x; big[b] = size[m]; }
    }
    // Called only on frames that have events, so what is held back here waits for the next one. Stale
    // leftovers are too old to match anything on screen: they fade instead of piling up.
    for (let b = 0; b < BINS; b++) {
      if (!n[b]) continue;
      if (now >= wait[b]) {
        if (now > wait[b] + 0.4 && n[b] > 60) n[b] = 60;
        speak(b, now);
      }
    }
  };
}
