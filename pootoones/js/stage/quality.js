// Adaptive quality for the stage: watch how the device is really doing and spend accordingly.
//
// Three levels. 2 "full" is everything. 1 "lite" is where phones start: a smaller canvas in the
// film, fewer sparks, slightly smaller close-up bitmaps, one field of mirror-ball dots. 0 "bare" is
// for a device that is struggling: a small canvas, no idle sway, hardly any sparkle, washes only.
// The drawings, the hops, the playing poses and the camera are the same at every level.
//
// What is measured: feed(ms), the real time between frames the stage drew. A window of frames with
// too many slow ones steps down quickly; a long clean run steps back up, and a level that proved
// too much is left alone for a while (longer each time), so it never flaps.

// note: chance that a played note floats up a little music note [normal, film]. sway: idle sway.
// chase: footlights chase. cap / amount / trails: sparkle. close: widest close-up bitmap (pixels).
// patch: pixels of sharp backdrop made for a close shot (0: the backdrop just goes soft).
// lights: 0 washes only, 1 everything, 2 everything twice over. flies: fireflies.
// normal / movie: the canvas, as device pixels per CSS pixel at most, total pixels at most, and (film)
// longest side at most. goo: the liquid (goo.js): blobs in the air at most, rows of the field that lies on the set, its picture against the
// canvas and in pixels at most, field in the air (1 texel to so many canvas pixels), steps of slumping a second. poo: turds at most, where it cannot be made. tall: the most pixels a clay figure is asked for at.
export const LEVELS = [
  { name: 'bare', poo: 45, goo: { live: 260, bed: 224, res: 0.55, px: 0.32e6, div: 3, run: 12, cubic: false }, tall: 380, note: [0.2, 0.4], sway: false, chase: false, cap: 110, amount: 0.45, trails: false, close: 400, patch: 0, lights: 0, flies: 0,
    normal: { dpr: 2, px: 1.0e6 }, movie: { dpr: 1.5, long: 1024, px: 0.9e6 } },
  { name: 'lite', poo: 80, goo: { live: 520, bed: 288, res: 0.7, px: 0.75e6, div: 3, run: 20 }, tall: 620, note: [0.4, 0.6], sway: true, chase: true, cap: 220, amount: 0.7, trails: false, close: 576, patch: 0, lights: 1, flies: 8,
    normal: { dpr: 3, px: 1.5e6 }, movie: { dpr: 2, long: 1440, px: 1.6e6 } },
  { name: 'full', poo: 140, goo: { live: 1000, bed: 384, res: 0.85, px: 1.7e6, div: 4, run: 30 }, tall: 1000, note: [0.4, 0.6], sway: true, chase: true, cap: 420, amount: 1, trails: true, close: 800, patch: 1.6e6, lights: 2, flies: 14,
    normal: { dpr: 3, px: 2.6e6 }, movie: { dpr: 2, long: 1920, px: 2.1e6 } },   // (the film was 2560 long, 3.7e6, until 2026-12-27: full screen it ran at about 35 a second)
];

// Cool mode (js/core/cool.js): the same two lower levels with a smaller picture. A phone's three device pixels to a CSS pixel are finer than clay needs, and
// every light, puff and figure is paid for by the pixel. "Full" is never used: a phone that keeps up with less is not a phone that should be given more.
const COOL = [
  { ...LEVELS[0], normal: { dpr: 1.6, px: 0.4e6 }, movie: { dpr: 1.3, long: 1024, px: 0.6e6 } },
  { ...LEVELS[1], goo: { live: 420, bed: 256, res: 0.7, px: 0.4e6, div: 3, run: 15 }, tall: 460, cap: 150, amount: 0.6, close: 480, flies: 6,
    normal: { dpr: 2, px: 0.62e6 }, movie: { dpr: 1.75, long: 1440, px: 0.85e6 } },
];

const WINDOW = 40;             // frames judged at a time

export function startLevel() {
  const g = globalThis, nav = g.navigator ?? {};
  const coarse = !!g.matchMedia?.('(pointer: coarse)').matches;
  const smallScreen = Math.min(g.screen?.width ?? 1e4, g.screen?.height ?? 1e4) < 600;
  const weak = (nav.deviceMemory > 0 && nav.deviceMemory <= 4) || (nav.hardwareConcurrency > 0 && nav.hardwareConcurrency <= 4);
  return (coarse && smallScreen) || weak ? 1 : 2;
}

const UP_SHARE = 0.05;      // climb a level only while the stage's own drawing takes under this share of a frame (0.8 ms of 16.7)

export function createQuality({ onChange = () => {}, cool = () => false } = {}) {
  const top = () => (cool() ? COOL : LEVELS).length - 1;
  let level = Math.min(startLevel(), top());
  let slow = 0, seen = 0, badWindows = 0, goodWindows = 0, skip = 30, cost = 0, costAvg = 0;
  const blocked = [0, 0, 0];           // level -> do not climb back to it before this time
  const backoff = [0, 30000, 30000];   // how long a failed level stays blocked (doubles each time)
  const history = [];

  function set(next, why) {
    next = Math.max(0, Math.min(top(), next));
    if (next === level) return;
    const now = performance.now();
    if (next < level) { blocked[level] = now + backoff[level]; backoff[level] = Math.min(backoff[level] * 2, 480000); }
    history.push({ at: Math.round(now), from: level, to: next, why });
    if (history.length > 40) history.shift();
    level = next;
    slow = seen = badWindows = goodWindows = cost = 0;
    skip = 90;                                   // the change itself costs some frames (new pictures are made): do not judge those
    onChange(level, LEVELS[level]);
  }

  // One real frame took `ms`; `budget` is what it was meant to take (16.7 at full rate, 33.3 when the
  // stage is drawing every other frame on purpose); `drew` is how long the stage's own drawing took.
  //
  // Going down is decided by late frames. Going up cannot be: frames arrive on the display's beat however
  // little is to spare, so a level that only just holds 60 looks the same as one with room. What does
  // tell is the time the drawing itself takes, which grows with a slow processor: the next level up is
  // tried only when drawing uses a small part (UP_SHARE) of the frame.
  function feed(ms, budget = 16.7, drew = 0) {
    if (document.hidden || ms > 1000) { skip = 8; return; }       // a tab that was away tells us nothing
    if (skip > 0) { skip--; return; }
    seen++;
    cost += drew;
    if (ms > budget * 1.6) slow++;
    if (seen < WINDOW) return;
    const share = slow / seen;
    costAvg = cost / seen;
    const roomy = costAvg <= budget * UP_SHARE;
    slow = seen = cost = 0;
    if (share > 0.3) { badWindows++; goodWindows = 0; }
    else if (share < 0.06 && roomy) { goodWindows++; badWindows = 0; }
    else { badWindows = Math.max(0, badWindows - 1); goodWindows = 0; }
    if (badWindows >= 2 && level > 0) set(level - 1, `slow frames ${(share * 100).toFixed(0)}%`);
    else if (goodWindows >= 12 && level < top() && performance.now() > blocked[level + 1]) set(level + 1, 'headroom');
  }

  return {
    level: () => level,
    cfg: () => (cool() ? COOL[Math.min(level, COOL.length - 1)] : LEVELS[level]),
    cooled() { level = cool() ? Math.min(level, top()) : Math.max(level, startLevel()); slow = seen = badWindows = goodWindows = cost = 0; skip = 90; onChange(level, LEVELS[level]); },      // the switch was thrown
    feed,
    pause(frames = 12) { skip = Math.max(skip, frames); },      // something heavy and one-off is happening (a resize, entering the film)
    set: (n) => set(n, 'forced'),          // testers
    debug: () => ({ level, name: LEVELS[level].name, slow, seen, badWindows, goodWindows, drawAvg: +costAvg.toFixed(2), history: history.slice() }),
  };
}
