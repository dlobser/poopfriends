// The music-video director: a procedural camera that never repeats itself.
//
// The stage "world" is one element moved with translate / scale / rotate. A camera pose is
// { x, y, z, r }: the world point at the middle of the screen, the zoom, and the roll in degrees.
// On bar boundaries (and now and then in the middle of a busy bar) the director picks a new shot
// with Math.random, never the same kind twice running, and aims it at whoever has just made a sound.
//
// Rare players. Someone with only a note or two in the whole loop (rare.js) should be on camera for it
// some of the time. The stage says after every step which of their notes are coming (expect()). About
// half of those are caught: their close-up is made ready, no other cut is made shortly before, and about
// a beat ahead of the note the camera either stays, if the shot on show will have them in frame, or cuts
// to one that does, holds until they have played, and then cuts back to the shot it left or moves on.
// The rest are left to luck. How often it tries leans on how the last few turned out, so it is never
// every time and never not at all.
//
// geo (shared with js/stage/index.js, always current):
//   W, H            the screen (view) size
//   set             { x, y, w, h } the stage picture inside the world
//   actors          Map id -> { x, feet, w, h, row }   x = centre, feet = floor contact, world pixels
//   cw, ext, night  curtain width, how far the proscenium is painted beyond the world, night backdrop

import { now as pageNow } from './clock.js';
import { clamp, lerp, rand, pick, chance, weighted } from './set.js';

const EASE = {
  sine: (t) => 0.5 - 0.5 * Math.cos(Math.PI * t),
  cubic: (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2),
  outQuint: (t) => 1 - Math.pow(1 - t, 5),
  outBack: (t) => 1 + 2.2 * Math.pow(t - 1, 3) + 1.2 * Math.pow(t - 1, 2),
  inCubic: (t) => t * t * t,
};

const mix = (a, b, t) => ({ x: lerp(a.x, b.x, t), y: lerp(a.y, b.y, t), z: Math.exp(lerp(Math.log(a.z), Math.log(b.z), t)), r: lerp(a.r, b.r, t) });

// Shot kinds and how often each is wanted. Gags are rare.
// The owner (2026-12-27): "keep the camera at a wider angle for the most part, maybe with very subtle camera moves, then occasionally zoom in closer - but not
// to full close ups - with the resolution being what it is - better to stay a bit farther away". So: the whole-stage kinds (WIDE) are most of the cuts and
// last longest, nothing comes nearer than NEAR, shake and the kick on the beat are small, and the fast gags (whip, spin, eyes, peek) are not picked.
const WEIGHTS = { wide: 3.2, drift: 3, push: 2.2, punch: 1.2, pan: 1.2, close: 1, two: 1.1, low: 0.4, handheld: 0.5, whip: 0, spin: 0, eyes: 0, peek: 0 };
const CALM = { wide: 3, drift: 2, push: 2, close: 1, two: 1 };          // prefers-reduced-motion
const WIDE = new Set(['wide', 'drift', 'push', 'punch', 'pan']);   // the whole stage, or most of it: from one of these to another the camera glides
const NEAR = 0.72, NEAR_UP = 0.55; // the nearest the camera comes: the biggest figure fills about this share of the frame (of its width, on a phone held upright)
const STARE_GAP = 14000;           // ms from one look at somebody on the job to the next: the others are seen from where the camera is
const SHAKE = 0.5, KICK = 0.45;    // how much of a shot's shake, and of its kick on the beat, is left
const NEEDS_ONE = new Set(['close', 'low', 'handheld', 'eyes']);
const NEEDS_TWO = new Set(['two', 'whip']);
const NO_INTERRUPT = new Set(['spin', 'eyes', 'whip', 'peek']);

const CATCH = { close: 2.4, two: 1.1, low: 1, handheld: 1 };      // shots that single someone out for a rare note
const CATCH_CALM = { close: 2, two: 1.5 };
const LEAD = [320, 620];           // ms: a catch cuts this long before the note (a step, within these limits)...
const LATEST = 250;                // ...and never later than this before it
const CLEAR = 900;                 // no other cut in this long before a catch
const SPACING = 500;               // ms between a cut and a catch, or a cut on a busy beat after one
const CATCH_GAP = 6000;            // from one catch to the next, at least

// prepare(ids): have the close-ups of these characters made. ready(ids): they are there.
export function createDirector({ geo, lights, reduced = () => false, onCut = () => {}, prepare = () => {}, ready = () => true }) {
  let shot = null, prevType = '', shotStart = 0, fromPose = null, lastPose = null;
  let lastStare = -1e9;            // when the camera last went to somebody on the job
  let cutAt = -1e9;                // when the picture last changed (shotStart may lie further back: a shot can be taken up again)
  let punch = 0, lastStepAt = -1e9, stepDur = 0.3, lookAge = 0, cuts = 0;
  const heat = new Map();        // id -> when it last sounded
  const featured = new Map();    // id -> how often the camera has singled it out lately
  const seeds = [rand(6.3), rand(6.3), rand(6.3), rand(6.3)];
  const log = [];
  // the rare note being waited for or held on: { ids, at, last, lead, until, state: 'wait' | 'hold', how, eager }
  let cue = null, decided = -1e9, lastCatch = -1e9, saved = null, rare = new Set();
  let lately = [];                 // were the last few rare notes in frame?
  const caught = [];               // what became of each rare note, for testers

  // ---------- framing ----------
  const fit = (rc, r = 0) => ({ x: rc.cx, y: rc.cy, z: Math.min(geo.W / rc.w, geo.H / rc.h), r });
  const setRect = () => ({ cx: geo.set.x + geo.set.w / 2, cy: geo.set.y + geo.set.h / 2, w: geo.set.w, h: geo.set.h });
  // In a pose box of height h with the feet at `feet`: the box top is 0.96h up, heads reach from about
  // 0.87h down to 0.45h, the eyes sit near 0.64h, and a hop lifts everything by 0.17h.
  // The whole character, with headroom for the hop:
  const rectFull = (a, m = 1) => ({ cx: a.x, cy: a.feet - a.h * 0.53, w: a.w * 1.25 * m, h: a.h * 1.26 * m });
  // head and shoulders, again with headroom
  const rectFace = (a) => ({ cx: a.x, cy: a.feet - a.h * 0.7, w: a.w * 0.95, h: a.h * 0.8 });
  const union = (a, b) => {
    const x0 = Math.min(a.cx - a.w / 2, b.cx - b.w / 2), x1 = Math.max(a.cx + a.w / 2, b.cx + b.w / 2);
    const y0 = Math.min(a.cy - a.h / 2, b.cy - b.h / 2), y1 = Math.max(a.cy + a.h / 2, b.cy + b.h / 2);
    return { cx: (x0 + x1) / 2, cy: (y0 + y1) / 2, w: x1 - x0, h: y1 - y0 };
  };
  function castRect(m = 1) {
    let rc = null;
    for (const a of geo.actors.values()) rc = rc ? union(rc, rectFull(a)) : rectFull(a);
    if (!rc) return setRect();
    return { cx: rc.cx, cy: rc.cy, w: rc.w * m, h: rc.h * m };
  }
  const widePose = () => fit(setRect());
  // Never nearer than NEAR. What a shot wanted beyond that still shows, as a very slow creep.
  function nearest() {
    let w = 0, h = 0;
    for (const a of geo.actors.values()) { w = Math.max(w, a.w); h = Math.max(h, a.h); }
    const wide = widePose().z;
    return w ? Math.max(wide * 1.12, Math.min(geo.W / (w * 1.25), geo.H / (h * 1.26)) * (geo.W < geo.H ? NEAR_UP : NEAR)) : wide * 1.4;
  }
  const far = (p) => { const z = nearest(); if (p.z > z) p.z = z * Math.pow(p.z / z, 0.05); return p; };
  const upright = () => geo.W < geo.H;   // a phone held upright: the whole stage is small in it, so the wide kinds may come a little nearer

  // Keep the picture on screen. Ordinary shots stay inside the stage picture wherever the frame is
  // smaller than it (so a close-up at the edge shows the band, not a wall of curtain); shots that
  // set `wings` may look past it, as far as the theatre is painted.
  function hold(p, wings = false) {
    const hw = geo.W / (2 * p.z), hh = geo.H / (2 * p.z), e = geo.ext, s = geo.set;
    const inX = !wings && hw * 2 <= s.w, inY = !wings && hh * 2 <= s.h;
    const x0 = (inX ? s.x : -e) + hw, x1 = (inX ? s.x + s.w : geo.W + e) - hw;
    const y0 = (inY ? s.y : -e) + hh, y1 = (inY ? s.y + s.h : geo.H + e) - hh;
    p.x = x0 > x1 ? geo.W / 2 : clamp(p.x, x0, x1);
    p.y = y0 > y1 ? geo.H / 2 : clamp(p.y, y0, y1);
    return p;
  }

  // ---------- who to look at ----------
  function active(ids, now) {
    const seen = new Set();
    const out = [];
    for (const id of ids ?? []) if (geo.actors.has(id) && !seen.has(id)) { seen.add(id); out.push(id); }
    const recent = [...heat].filter(([id, t]) => !seen.has(id) && geo.actors.has(id) && now - t < stepDur * 4000 * 1.25).sort((a, b) => b[1] - a[1]);
    return { now: out, all: out.concat(recent.map(([id]) => id)) };
  }
  const want = (id) => 1 / (1 + (featured.get(id) ?? 0));
  const choose = (ids) => weighted(ids.map((id) => [id, want(id)]));
  function feature(ids) {
    for (const [id, n] of featured) featured.set(id, n * 0.8);
    for (const id of ids) featured.set(id, (featured.get(id) ?? 0) + 1);
  }
  function choosePair(act) {
    if (act.pair) return act.pair;
    if (act.all.length < 2) return null;
    const first = choose(act.now.length ? act.now : act.all);
    const a = geo.actors.get(first);
    // the partner: someone else who is sounding, preferring whoever stands near enough to share the frame
    const others = act.all.filter((id) => id !== first).map((id) => {
      const b = geo.actors.get(id), d = Math.abs(b.x - a.x) / Math.max(a.w, b.w);
      return [id, want(id) * (d < 3.2 ? 3 : d < 5 ? 1 : 0.15) * (act.now.includes(id) ? 2 : 1)];
    });
    const second = weighted(others);
    return second ? [first, second] : null;
  }

  // ---------- the shots ----------
  // Each builder returns { secs, pose(u, t), subjects, shake, punch, ease?, onStep? } or null when it cannot work now.
  const SHOTS = {
    wide() {
      const p = widePose(), z1 = rand(1.02, 1.06), dx = rand(-0.012, 0.012) * geo.set.w;
      return { secs: rand(4, 7), subjects: [], shake: 1.5, punch: 0.035, pose: (u) => ({ x: p.x + dx * u, y: p.y, z: p.z * lerp(1, z1, u), r: 0 }) };
    },
    // most of the stage, sliding slowly sideways
    drift() {
      const wide = widePose(), group = castRect(1.1), z = wide.z * (upright() ? rand(1.3, 1.7) : rand(1.08, 1.2)), d = (geo.set.w - geo.W / z) * rand(0.25, 0.5) * (chance(0.5) ? 1 : -1);
      const y = lerp(wide.y, group.cy, 0.6);
      return { secs: rand(5, 8), subjects: [], shake: 1, punch: 0.03, pose: (u) => ({ x: group.cx + d * (EASE.sine(u) - 0.5), y, z, r: 0 }) };
    },
    push(act) {
      const wide = widePose(), id = act.all.length ? choose(act.all) : null, a = id ? geo.actors.get(id) : null, group = castRect(1.1);
      const k = upright() ? rand(1.3, 1.7) : rand(1.12, 1.3);
      const tight = { x: a ? lerp(group.cx, a.x, 0.5) : group.cx, y: a ? a.feet - a.h * 0.5 : group.cy, z: wide.z * k, r: reduced() ? 0 : rand(-0.5, 0.5) };
      const out = chance(0.4), ease = pick([EASE.sine, EASE.cubic]);
      return { secs: rand(4, 7), subjects: [], shake: 1.5, punch: 0.03, pose: (u) => mix(wide, tight, out ? 1 - ease(u) : ease(u)) };
    },
    close(act) {
      const id = choose(act.now.length ? act.now : act.all);
      if (!id) return null;
      const a = geo.actors.get(id), p = fit(chance(0.45) ? rectFace(a) : rectFull(a)), creep = rand(0.03, 0.08), drift = rand(-0.02, 0.02) * a.w;
      return { secs: rand(1.4, 3), subjects: [id], shake: 2.5, punch: 0.05, pose: (u) => ({ x: p.x + drift * u, y: p.y, z: p.z * (1 - creep * (1 - u)), r: 0 }) };
    },
    two(act) {
      const pair = choosePair(act);
      if (!pair) return null;
      const [a, b] = pair.map((id) => geo.actors.get(id));
      const p = fit(union(rectFull(a), rectFull(b))), creep = rand(0.02, 0.06);
      return { secs: rand(1.8, 3.4), subjects: pair, shake: 2.5, punch: 0.05, pose: (u) => ({ ...p, z: p.z * (1 - creep * (1 - u)) }) };
    },
    pan(act) {
      const list = [...geo.actors.values()];
      if (list.length < 2) return null;
      const group = castRect(), hmax = Math.max(...list.map((a) => a.h)), wide = widePose();
      const z = Math.min(clamp(geo.H / (hmax * 1.45), wide.z * 1.35, wide.z * 4), Math.max(wide.z * 1.2, nearest() * 0.8));
      const hw = geo.W / (2 * z);
      let x0 = group.cx - group.w / 2 + hw * 0.9, x1 = group.cx + group.w / 2 - hw * 0.9;
      if (x1 - x0 < hw * 0.5) return null;                 // everybody already fits: nothing to pan along
      if (chance(0.5)) [x0, x1] = [x1, x0];
      const y = group.cy + group.h * 0.02, tilt = rand(-0.5, 0.5);
      void act;
      return { secs: rand(5.5, 8.5), subjects: [], shake: 2, punch: 0.035, pose: (u) => ({ x: lerp(x0, x1, EASE.sine(u)), y, z, r: tilt }) };
    },
    whip(act) {
      const pair = choosePair(act);
      if (!pair) return null;
      const [a, b] = pair.map((id) => geo.actors.get(id));
      const pa = fit(rectFull(a)), pb = fit(rectFull(b)), secs = rand(2.2, 3.6), ms = rand(190, 300) / 1000, lean = (b.x > a.x ? 1 : -1) * rand(2, 5);
      let at = secs * rand(0.38, 0.55);
      return {
        secs, subjects: pair, shake: 2.5, punch: 0.05,
        onStep(ids, t) { if (t > secs * 0.22 && t < at && ids.includes(pair[1])) at = t; },   // land the whip on the second player's note
        pose(u, t) {
          if (t <= at) return pa;
          const k = Math.min(1, (t - at) / ms), p = mix(pa, pb, EASE.cubic(k));
          p.r = Math.sin(Math.PI * k) * lean;
          return p;
        },
      };
    },
    low(act) {
      const pair = act.pair || chance(0.35) ? choosePair(act) : null;
      const ids = pair ?? [choose(act.now.length ? act.now : act.all)].filter(Boolean);
      if (!ids.length) return null;
      const rc = ids.map((id) => rectFull(geo.actors.get(id), 1.2)).reduce(union);
      const p = fit(rc), r0 = (chance(0.5) ? 1 : -1) * rand(2, 4), r1 = r0 * rand(0.3, 0.7);
      p.y -= (geo.H / p.z) * 0.05;                       // looking up at them: the players sit low in the frame
      return { secs: rand(1.8, 3.2), subjects: ids, shake: 2, punch: 0.05, pose: (u) => ({ ...p, r: lerp(r0, r1, EASE.sine(u)) }) };
    },
    handheld(act) {
      const pair = act.pair || chance(0.4) ? choosePair(act) : null;
      const ids = pair ?? [choose(act.now.length ? act.now : act.all)].filter(Boolean);
      if (!ids.length) return null;
      const p = fit(ids.map((id) => rectFull(geo.actors.get(id), 1.18)).reduce(union)), ph = rand(6.3), amp = geo.W / p.z * 0.02;
      return { secs: rand(2, 3.6), subjects: ids, shake: 5, punch: 0.04, pose: (u, t) => ({ x: p.x + Math.sin(t * 0.7 + ph) * amp, y: p.y + Math.cos(t * 0.5 + ph) * amp * 0.5, z: p.z, r: 0 }) };
    },
    punch() {
      const p = chance(0.5) ? fit(castRect(1.12)) : widePose();
      p.z = Math.max(p.z, widePose().z);
      return { secs: rand(2, 3.8), subjects: [], shake: 1.5, punch: 0.11, pose: () => ({ ...p }) };
    },
    // ---- rare gags ----
    spin() {
      const p = widePose(), dir = chance(0.5) ? 1 : -1, group = castRect();
      return { secs: rand(2.6, 3.4), subjects: [], shake: 0, punch: 0, ease: null, wings: true, pose: (u) => {
        const e = EASE.cubic(u), k = Math.sin(Math.PI * e);
        return { x: lerp(p.x, group.cx, k), y: lerp(p.y, group.cy, k), z: p.z * (1 + 0.75 * k), r: 360 * e * dir };
      } };
    },
    eyes(act) {
      const id = choose(act.now.length ? act.now : act.all);
      if (!id) return null;
      const a = geo.actors.get(id), from = fit(rectFull(a));
      const to = fit({ cx: a.x, cy: a.feet - a.h * 0.64, w: a.w * 0.5, h: a.h * 0.26 });
      return { secs: rand(2.4, 3.2), subjects: [id], shake: 2, punch: 0, ease: null, look: 'spot', pose: (u) => mix(from, to, u < 0.62 ? EASE.inCubic(u / 0.62) : 1) };
    },
    peek() {
      // from the wings: the curtain fills most of the frame, then slides aside for a look at the band
      const side = chance(0.5) ? -1 : 1, wide = widePose(), z = wide.z * rand(1.7, 2.3), vw = geo.W / z;
      const edge = side < 0 ? geo.set.x + geo.cw : geo.set.x + geo.set.w - geo.cw;
      const group = castRect(), y = Math.min(group.cy, geo.set.y + geo.set.h - geo.H / (2 * z));
      return { secs: rand(2.8, 3.8), subjects: [], shake: 3, punch: 0.02, ease: null, wings: true, pose: (u) => {
        const cover = 0.9 - 0.52 * Math.pow(Math.sin(Math.PI * Math.min(1, u * 1.1)), 0.6);     // share of the frame the curtain hides
        return { x: edge + side * (cover - 0.5) * vw, y, z, r: side * 2 };
      } };
    },
  };

  // Somebody has sat down. The whole figure and the floor behind it, creeping closer through the strain; at the
  // drop the camera may go down with it, have a look at what is lying there, and come back up for the proud face.
  function dropShot(a, side, dropAt, until, now) {
    const full = fit({ cx: a.x + side * a.w * 0.12, cy: a.feet - a.h * 0.42, w: a.w * 1.35, h: a.h * 1.12 });
    const low = fit({ cx: a.x + side * a.w * 0.3, cy: a.feet - a.h * 0.13, w: a.w * 0.95, h: a.h * 0.56 });
    const at = (dropAt - now) / 1000, dive = !reduced() && chance(0.5), near = { ...full, z: full.z * 1.13 };
    return { secs: Math.max(1, (until - now) / 1000), until, subjects: [a.id], shake: 1.5, punch: 0.05, ease: null, pose: (u, t) => {
      if (t < at + 0.12 || !dive) return mix(full, near, EASE.sine(clamp(t / Math.max(0.1, at), 0, 1)));
      const down = clamp((t - at - 0.12) / 0.24, 0, 1), up = clamp((t - at - 0.95) / 0.35, 0, 1);
      return mix(mix(near, low, EASE.cubic(down)), full, EASE.cubic(up));
    } };
  }
  // All of them at once: the whole band in the picture, closing in until it drops, then back with a jolt.
  function allShot(dropAt, until, now) {
    const p = fit(castRect(1.04)), w = widePose(), z = Math.max(w.z, p.z), at = Math.max(0.1, (dropAt - now) / 1000);
    return { secs: Math.max(1, (until - now) / 1000), until, subjects: [], shake: 1.5, punch: 0.11, ease: null, pose: (u, t) => ({ x: p.x, y: p.y, r: 0, z: z * (t < at ? 1 + 0.14 * EASE.sine(t / at) : 1.14 - 0.14 * EASE.outQuint(clamp((t - at) / 0.5, 0, 1))) }) };
  }
  /** Cut to someone on the job (id null: everybody). dropAt, until: when it drops and how long to stay, page time. false: not now. */
  function stare(id, side, dropAt, until, now = pageNow()) {
    const a = id === null ? null : geo.actors.get(id);
    if (id === null) cue = null;
    if ((id !== null && !a) || !shot || shot.pinned || booked(now) || now - cutAt < SPACING || (NO_INTERRUPT.has(shot.type) && now - shotStart < shot.secs * 1000 - 150)) return false;
    if (a && now - lastStare < STARE_GAP) return false;
    if (!a) start(allShot(dropAt, until, now), 'drop', now); else { start(dropShot({ ...a, id }, side, dropAt, until, now), 'drop', now); lastStare = now; }
    return true;
  }

  // ---------- cutting ----------
  function cut(now, ids, only) {
    const act = active(ids, now);
    const calm = reduced();
    const table = calm ? CALM : WEIGHTS;
    const portrait = geo.W < geo.H;
    let pairs = Object.entries(table).filter(([type]) => !only || only.includes(type)).map(([type, w]) => {
      if (NEEDS_ONE.has(type) && !act.all.length) w = 0;
      if (NEEDS_TWO.has(type) && act.all.length < 2) w = 0;
      if (type === prevType) w = 0;                               // never the same kind twice in a row
      if (cue && NO_INTERRUPT.has(type)) w = 0;                   // a rare note is coming: nothing that cannot be cut away from
      if (portrait && type === 'wide') w *= 0.5;
      if (portrait && type === 'pan') w *= 1.6;
      if (cuts < 1 && type !== 'wide' && !only) w = 0;            // open on the whole stage
      return [type, w];
    });
    let next = null, type = '';
    for (let tries = 0; tries < 6 && !next; tries++) {
      type = weighted(pairs);
      if (!type) break;
      next = SHOTS[type](act);
      if (!next) pairs = pairs.filter(([t]) => t !== type);
    }
    if (!next) { type = prevType === 'wide' ? 'push' : 'wide'; next = SHOTS[type](act); }
    // most shots are hard cuts; some glide over from the last framing with a random ease
    // from one view of the whole stage to another the camera always glides, slowly: a cut between two pictures that are nearly the same would only look like a jolt
    if (next.ease === undefined) next.ease = lastPose && WIDE.has(type) && WIDE.has(prevType) ? { ms: rand(1400, 2400), fn: EASE.sine }
      : lastPose && chance(calm ? 0.5 : 0.3) ? { ms: calm ? rand(900, 1500) : rand(500, 1000), fn: calm ? EASE.sine : pick([EASE.sine, EASE.cubic]) } : null;
    start(next, type, now);
  }

  function start(next, type, now) {
    next.type = type;
    if (!next.far) { const raw = next.pose; next.pose = (u, t) => far(raw(u, t)); next.far = true; }
    saved = null;
    fromPose = lastPose ? { ...lastPose, r: ((lastPose.r % 360) + 540) % 360 - 180 } : null;
    shot = next;
    shotStart = cutAt = now;
    prevType = type;
    cuts++;
    feature(next.subjects);
    // lighting: often a fresh look with the new shot, otherwise the old one carries on
    lookAge++;
    const hasSubject = next.subjects.length > 0;
    if (next.look) { lights.setLook(next.look, next.subjects); lookAge = 0; }
    else if (cuts === 1 || lookAge > 3 || chance(0.45) || (lights.look() === 'spot' && !hasSubject)) { lights.setLook(lights.randomLook(hasSubject), next.subjects); lookAge = 0; }
    else lights.follow(next.subjects);
    log.push(type);
    if (log.length > 400) log.shift();
    onCut(next);
  }

  // ---------- rare players ----------
  // The framing of the shot on show at some moment, shake and punch left out.
  function poseAt(when) {
    const t = Math.max(0, (when - shotStart) / 1000);
    let p = { ...shot.pose(Math.min(1, t / shot.secs), t) };
    const k = shot.ease && fromPose ? (when - shotStart) / shot.ease.ms : 1;
    if (k < 1) p = mix(fromPose, p, shot.ease.fn(Math.max(0, k)));
    return hold(p, shot.wings || k < 1);
  }
  // Is this character in the picture: its head and most of its body, not a shoulder at the edge?
  function sees(id, p) {
    const a = geo.actors.get(id);
    if (!a || !p) return false;
    const r = -(p.r || 0) * Math.PI / 180, cos = Math.cos(r), sin = Math.sin(r);
    for (const dx of [-0.36, 0.36]) for (const up of [0.9, 0.4]) {
      const x = a.x + dx * a.w - p.x, y = a.feet - up * a.h - p.y;
      if (Math.abs(x * cos + y * sin) * p.z > geo.W / 2 + 1 || Math.abs(-x * sin + y * cos) * p.z > geo.H / 2 + 1) return false;
    }
    return true;
  }

  function wantCatch() {
    const n = lately.length, hits = lately.filter(Boolean).length;
    if (n >= 3 && lately.slice(-3).every((x) => !x)) return true;
    if (n >= 4 && lately.slice(-4).every(Boolean)) return false;
    const share = n >= 3 ? hits / n : 0.5;
    return chance(share > 0.7 ? 0.25 : share < 0.4 ? 0.75 : 0.5);
  }

  /**
   * The rare notes on their way (rare.js ahead()), after every step, before onStep(). ids: everyone who
   * is rare just now.
   */
  function expect(list, ids, now = pageNow()) {
    rare = ids;
    if (cue && cue.state === 'wait') {              // the tempo or the notes may have changed since
      const q = list.find((x) => Math.abs(now + x.in * 1000 - cue.at) < 160 && cue.ids.every((id) => x.ids.includes(id)));
      if (q) { cue.at = now + q.in * 1000; cue.last = now + q.last * 1000; decided = Math.max(decided, cue.last); } else cue = null;
    }
    if (!shot || shot.pinned) return;
    for (const q of list) {
      if (cue) return;
      const at = now + q.in * 1000, lead = clamp(q.beat * 1000, LEAD[0], LEAD[1]);
      if (at <= decided + 160 || at - lead < now + 200) continue;       // seen to already, or too soon to do it well
      const who = q.ids.filter((id) => geo.actors.has(id));
      if (!who.length) continue;
      decided = now + q.last * 1000;
      if (at - lastCatch < CATCH_GAP || !wantCatch()) continue;
      cue = { ids: who, at, last: decided, lead, len: q.len * 1000, until: 0, state: 'wait', how: '', eager: chance(0.4) };
      prepare(who);
    }
  }

  // No ordinary cut now: a catch is close, or under way.
  const booked = (now) => !!cue && (cue.state === 'hold' || now > cue.at - cue.lead - CLEAR);

  // Called every frame while there is a cue.
  function follow(now) {
    if (cue.state === 'hold') { if (now > cue.until) cue = null; return; }
    if (now < cue.at - cue.lead) return;
    if (now > cue.at - LATEST) { cue = null; return; }                  // it could not be done in time: let this one go
    const keep = (how) => { cue.state = 'hold'; cue.how = how; cue.until = cue.last + clamp(cue.len * 0.95, 180, 640) + 200; lastCatch = cue.last; };
    const framed = cue.ids.every((id) => sees(id, poseAt(cue.at)));
    const age = now - shotStart, stuck = NO_INTERRUPT.has(shot.type) && age < shot.secs * 1000 - 150;
    // they are in the picture anyway: stay (but now and then go in closer from a shot of the whole band)
    if (framed && !(cue.eager && !shot.subjects.length && age > 900 && !stuck && ready(cue.ids))) { keep('stay'); return; }
    if (now - cutAt < SPACING || stuck || !ready(cue.ids)) return;                  // not yet: looked at again next frame
    const from = shot, others = [...geo.actors.keys()].filter((id) => !cue.ids.includes(id));
    const act = { now: cue.ids, all: cue.ids.concat(others), pair: cue.ids.length > 1 ? cue.ids : null };
    let table = Object.entries(reduced() ? CATCH_CALM : CATCH).filter(([type]) => type !== prevType && (!act.pair || type !== 'close') && (type !== 'two' || act.all.length > 1));
    if (!table.length) table = [[prevType === 'low' ? 'handheld' : 'low', 1]];
    while (table.length) {
      const type = weighted(table), next = SHOTS[type](act);
      keep('cut');
      if (next) {
        next.secs = (cue.until - now) / 1000 + rand(0.2, 0.8);
        next.ease = null;                         // a plain cut: it has arrived when the note sounds
        next.catching = true;
        const was = { shot, shotStart, fromPose };
        shot = next; shotStart = now; fromPose = null;
        const good = cue.ids.every((id) => sees(id, poseAt(cue.at)));
        ({ shot, shotStart, fromPose } = was);
        if (good) {
          start(next, type, now);
          if (!from.catching && !NO_INTERRUPT.has(from.type) && age < from.secs * 1000 - 1300 && chance(0.5)) saved = { shot: from, age };
          return;
        }
      }
      table = table.filter(([t]) => t !== type);
    }
    cue = null;
  }

  // The rare note has been played: back to the shot it interrupted, carrying on where it was, or on to a new one.
  function moveOn(now, ids) {
    const back = saved;
    if (!back || back.shot.type === prevType) { cut(now, ids); return; }
    start(back.shot, back.shot.type, now);
    shotStart = now - back.age;
    fromPose = null;
  }

  // What became of a rare note that has just sounded.
  function note(ids, now) {
    for (const id of ids) {
      if (!rare.has(id)) continue;
      const mine = cue && cue.state === 'hold' && cue.ids.includes(id), framed = sees(id, poseAt(now + 40));
      lately.push(framed);
      if (lately.length > 6) lately.shift();
      caught.push({ id, framed, how: mine ? cue.how : 'luck', type: shot.type, lead: mine && cue.how === 'cut' ? Math.round(now - shotStart) : null });
      if (caught.length > 400) caught.shift();
    }
  }

  // A step was just heard. ids = the characters on stage that sounded.
  function onStep(e, ids, now = pageNow()) {
    stepped(e, ids, now);
    if (shot && rare.size) note(ids, now);
  }
  function stepped(e, ids, now) {
    lastStepAt = now;
    if (e.dur > 0) stepDur = e.dur;
    for (const id of ids) heat.set(id, now);
    if (!shot) return;
    const t = (now - shotStart) / 1000;
    shot.onStep?.(ids, t);
    const downbeat = (e.cell ?? 0) === 0 && e.step % 4 === 0;
    if (!reduced() && ids.length && (downbeat || ids.length >= 2)) punch = Math.max(punch, shot.punch * (ids.length >= 3 ? 1.35 : 1));
    if (shot.pinned || booked(now) || now - cutAt < SPACING || now < (shot.until ?? 0) - 120) return;
    if (shot.catching && (e.cell ?? 0) === 0) { moveOn(now, ids); return; }
    if (downbeat && t >= shot.secs - stepDur * 1.5) cut(now, ids);
    else if (!downbeat && ids.length >= 3 && t > 1.3 && !NO_INTERRUPT.has(shot.type) && !reduced() && chance(0.05)) cut(now, ids, ['close', 'two', 'low', 'handheld']);
  }

  // The camera pose for this frame.
  function tick(now, dt) {
    if (!shot) cut(now, null);
    if (cue) follow(now);
    let t = (now - shotStart) / 1000;
    // nothing is playing (or the song is very slow): change shots on a timer instead of on the bar
    if (!shot.pinned && !booked(now) && now - cutAt > SPACING && t > shot.secs + (now - lastStepAt > 1500 ? 0.4 : stepDur * 4 + 0.6)) { cut(now, null); t = 0; }
    let p = { ...shot.pose(Math.min(1, t / shot.secs), t) };
    if (shot.ease && fromPose) {
      const k = (now - shotStart) / shot.ease.ms;
      if (k < 1) p = mix(fromPose, p, shot.ease.fn(k));
    }
    if (!reduced()) {
      const s = shot.shake * SHAKE, tt = now / 1000;
      if (s) {
        p.x += (Math.sin(tt * 1.3 + seeds[0]) + 0.5 * Math.sin(tt * 2.9 + seeds[1])) * s / p.z;
        p.y += (Math.sin(tt * 1.1 + seeds[2]) + 0.5 * Math.sin(tt * 3.3 + seeds[3])) * s * 0.7 / p.z;
        p.r += Math.sin(tt * 0.9 + seeds[1]) * s * 0.035;
      }
      punch *= Math.exp(-dt / 0.14);
      p.z *= 1 + punch * KICK;
    }
    lastPose = hold(p, shot.wings || (shot.ease && fromPose && now - shotStart < shot.ease.ms));
    return lastPose;
  }

  function reset() {
    shot = null; fromPose = null; lastPose = null; prevType = ''; punch = 0; cuts = 0; lookAge = 0;
    heat.clear(); featured.clear();
    cue = null; saved = null; decided = lastCatch = lastStare = -1e9; lately = [];
  }
  // the layout changed under the camera (rotation, resize, cast change): reframe at once
  function reframe(now = pageNow()) {
    if (!shot) return;
    const opening = cuts <= 1;
    cue = null; saved = null;
    fromPose = null; lastPose = null;
    if (opening) { cuts = 0; prevType = ''; log.pop(); }        // still on the opening shot: frame it again
    cut(now, null);
  }
  // testers: jump to one kind of shot now, e.g. force('close', ['i-fox'])
  function force(type, ids = [], now = pageNow()) {
    for (const id of ids) heat.set(id, now);
    prevType = '';
    cue = null;
    featured.clear();
    cuts = Math.max(cuts, 1);
    cut(now, ids, [type]);
    shot.pinned = true;                 // stays until the next force() or reset()
    return shot.type;
  }

  // testers: who is rare, the catch in hand and what became of the last rare notes
  const rareLog = () => ({ ids: [...rare], cue: cue ? { ids: cue.ids.slice(), state: cue.state, how: cue.how, at: cue.at } : null, log: caught.slice() });

  return { tick, onStep, stare, expect, rare: rareLog, reset, reframe, force, shot: () => shot, pose: () => lastPose, log: () => log.slice() };
}
