// What time it is on the stage, and where in the music we are.
//
// now(): the stage's own performance.now(). Tests run it by hand (hold()), so a whole song can be
// played through in a page whose timers and animation frames are throttled.
//
// createBeat(): beats, as one number that only goes up. The dance is written in beats, so whatever
// it does it does in time. Two things have to be right for feet to land where the ear is:
//   - A `step` event carries the time of its note on the audio clock (`time`), and it is sent when that
//     note is heard; but the timer that sends it can be late, never early. So "audio time + offset = page
//     time" is learnt from the promptest of the last few events, and the phase is worked out from
//     `time`, not from when the event happened to arrive.
//   - A step is an eighth note (js/demos/index.js), so a beat is two steps and a bar has two beats. In
//     a slow part (under about 120 steps a minute) that would be a funeral: there a beat is one step.
// The first step of a bar is always a whole number of beats, whatever the tempo or the part has done.

let held = null;
export const now = () => (held ?? performance.now());
export const isHeld = () => held !== null;
export const hold = (ms) => { held = ms; };        // null: back to real time

const SLOW = 120, QUICK = 140, WINDOW = 10;

export function createBeat() {
  let offs = [], off = 0, t0 = 0, d0 = 0, dur = 0.3, spb = 2, top = 0, at0 = 0, alive = false;

  const raw = (sec) => d0 + (sec - t0) / dur / spb;
  // e: a step event; secs: how long a step of its part is (from the tempo); ms: now
  function step(e, secs, ms = now()) {
    const heard = e.time > 0 ? e.time : ms / 1000, sample = ms / 1000 - heard;
    if (offs.length && Math.abs(sample - off) > 1.5) offs = [];            // another clock altogether (the sound was asleep)
    offs.push(sample);
    if (offs.length > WINDOW) offs.shift();
    off = Math.min(...offs);
    const n = Math.max(1, Math.min(4, Math.round((secs || e.dur) / e.dur)));   // cells in this step
    const stepDur = e.dur * n, spm = 60 / stepDur;
    if (!alive) { dur = stepDur; spb = spm < (SLOW + QUICK) / 2 ? 1 : 2; }
    const was = alive ? raw(heard) : Math.ceil(top);
    if ((e.cell ?? 0) === 0) { if (spb === 2 && spm < SLOW) spb = 1; else if (spb === 1 && spm > QUICK) spb = 2; }
    const bar = 4 / spb, want = ((e.step % 4) + (e.cell ?? 0) / n) / spb;
    let d = want + Math.round((was - want) / bar) * bar;                    // the nearest beat that is this place in a bar
    if (!alive && d < top - 0.001) d += bar;
    t0 = heard; d0 = d; dur = stepDur; alive = true; at0 = ms;
    return d;
  }
  // The beat at page time `ms`. Never runs backwards.
  function at(ms = now()) {
    const b = alive ? raw(ms / 1000 - off) : top + Math.max(0, ms - at0) / 1000 / (dur * spb);
    if (alive) { if (b > top || top - b > 1) top = b; return top; }
    top = b; at0 = ms;
    return b;
  }
  function stop(ms = now()) { if (alive) { at(ms); alive = false; at0 = ms; offs = []; } }     // the feet stop counting; idling goes on at the same pace
  return {
    step, at, stop,
    spb: () => spb, bar: () => 4 / spb, secs: () => dur * spb,                  // steps a beat, beats a bar, seconds a beat
    when: (beat, ms = now()) => ms + (beat - at(ms)) * dur * spb * 1000,        // page time of a beat to come
    late: () => (offs.length ? (offs[offs.length - 1] - off) * 1000 : 0),       // ms the last event came late
    alive: () => alive,
  };
}
