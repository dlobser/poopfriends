// The music-video director: a procedural camera that never repeats itself.
//
// The stage "world" is one element moved with translate / scale / rotate. A camera pose is
// { x, y, z, r }: the world point at the middle of the screen, the zoom, and the roll in degrees.
// On bar boundaries (and now and then in the middle of a busy bar) the director picks a new shot
// with Math.random, never the same kind twice running, and aims it at whoever has just made a sound.
//
// geo (shared with js/stage/index.js, always current):
//   W, H            the screen (view) size
//   set             { x, y, w, h } the stage picture inside the world
//   actors          Map id -> { x, feet, w, h, row }   x = centre, feet = floor contact, world pixels
//   cw, ext, night  curtain width, how far the proscenium is painted beyond the world, night backdrop

import { clamp, lerp, rand, pick, chance, weighted } from './set.js';

const EASE = {
  sine: (t) => 0.5 - 0.5 * Math.cos(Math.PI * t),
  cubic: (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2),
  outQuint: (t) => 1 - Math.pow(1 - t, 5),
  outBack: (t) => 1 + 2.2 * Math.pow(t - 1, 3) + 1.2 * Math.pow(t - 1, 2),
  inCubic: (t) => t * t * t,
};
const MOVES = [EASE.sine, EASE.cubic, EASE.outQuint, EASE.outBack];

const mix = (a, b, t) => ({ x: lerp(a.x, b.x, t), y: lerp(a.y, b.y, t), z: Math.exp(lerp(Math.log(a.z), Math.log(b.z), t)), r: lerp(a.r, b.r, t) });

// Shot kinds and how often each is wanted. Gags are rare.
const WEIGHTS = { wide: 1, push: 1.2, close: 2.6, two: 1.9, pan: 1.1, whip: 1.1, low: 0.9, handheld: 0.9, punch: 0.9, spin: 0.14, eyes: 0.2, peek: 0.2 };
const CALM = { wide: 1, push: 1.4, close: 2, two: 1.5 };          // prefers-reduced-motion
const NEEDS_ONE = new Set(['close', 'low', 'handheld', 'eyes']);
const NEEDS_TWO = new Set(['two', 'whip']);
const NO_INTERRUPT = new Set(['spin', 'eyes', 'whip', 'peek']);

export function createDirector({ geo, lights, reduced = () => false, onCut = () => {} }) {
  let shot = null, prevType = '', shotStart = 0, fromPose = null, lastPose = null;
  let punch = 0, lastStepAt = -1e9, stepDur = 0.3, lookAge = 0, cuts = 0;
  const heat = new Map();        // id -> when it last sounded
  const featured = new Map();    // id -> how often the camera has singled it out lately
  const seeds = [rand(6.3), rand(6.3), rand(6.3), rand(6.3)];
  const log = [];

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
      const p = widePose(), z1 = rand(1, 1.07), dx = rand(-0.012, 0.012) * geo.set.w;
      return { secs: rand(2, 3.6), subjects: [], shake: 1.5, punch: 0.035, pose: (u) => ({ x: p.x + dx * u, y: p.y, z: p.z * lerp(1, z1, u), r: 0 }) };
    },
    push(act) {
      const wide = widePose(), id = act.all.length ? choose(act.all) : null, a = id ? geo.actors.get(id) : null, group = castRect(1.1);
      const k = rand(1.35, 1.9);
      const tight = { x: a ? lerp(group.cx, a.x, 0.7) : group.cx, y: a ? a.feet - a.h * 0.5 : group.cy, z: wide.z * k, r: reduced() ? 0 : rand(-1.5, 1.5) };
      const out = chance(0.4), ease = pick([EASE.sine, EASE.cubic]);
      return { secs: rand(2.6, 4.6), subjects: [], shake: 1.5, punch: 0.03, pose: (u) => mix(wide, tight, out ? 1 - ease(u) : ease(u)) };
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
      const z = clamp(geo.H / (hmax * 1.45), wide.z * 1.35, wide.z * 4);
      const hw = geo.W / (2 * z);
      let x0 = group.cx - group.w / 2 + hw * 0.9, x1 = group.cx + group.w / 2 - hw * 0.9;
      if (x1 - x0 < hw * 0.5) return null;                 // everybody already fits: nothing to pan along
      if (chance(0.5)) [x0, x1] = [x1, x0];
      const y = group.cy + group.h * 0.02, tilt = rand(-1.5, 1.5);
      void act;
      return { secs: rand(3, 5), subjects: [], shake: 2, punch: 0.035, pose: (u) => ({ x: lerp(x0, x1, EASE.sine(u)), y, z, r: tilt }) };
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
      const pair = chance(0.35) ? choosePair(act) : null;
      const ids = pair ?? [choose(act.now.length ? act.now : act.all)].filter(Boolean);
      if (!ids.length) return null;
      const rc = ids.map((id) => rectFull(geo.actors.get(id), 1.2)).reduce(union);
      const p = fit(rc), r0 = (chance(0.5) ? 1 : -1) * rand(5, 9), r1 = r0 * rand(0.3, 0.7);
      p.y -= (geo.H / p.z) * 0.05;                       // looking up at them: the players sit low in the frame
      return { secs: rand(1.8, 3.2), subjects: ids, shake: 2, punch: 0.05, pose: (u) => ({ ...p, r: lerp(r0, r1, EASE.sine(u)) }) };
    },
    handheld(act) {
      const pair = chance(0.4) ? choosePair(act) : null;
      const ids = pair ?? [choose(act.now.length ? act.now : act.all)].filter(Boolean);
      if (!ids.length) return null;
      const p = fit(ids.map((id) => rectFull(geo.actors.get(id), 1.18)).reduce(union)), ph = rand(6.3), amp = geo.W / p.z * 0.02;
      return { secs: rand(2, 3.6), subjects: ids, shake: 9, punch: 0.04, pose: (u, t) => ({ x: p.x + Math.sin(t * 0.7 + ph) * amp, y: p.y + Math.cos(t * 0.5 + ph) * amp * 0.5, z: p.z, r: 0 }) };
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
    next.type = type;
    // most shots are hard cuts; some glide over from the last framing with a random ease
    if (next.ease === undefined) next.ease = lastPose && chance(calm ? 0.5 : 0.32) ? { ms: calm ? rand(900, 1500) : rand(320, 900), fn: calm ? EASE.sine : pick(MOVES) } : null;
    fromPose = lastPose ? { ...lastPose, r: ((lastPose.r % 360) + 540) % 360 - 180 } : null;
    shot = next;
    shotStart = now;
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

  // A step was just heard. ids = the characters on stage that sounded.
  function onStep(e, ids, now = performance.now()) {
    lastStepAt = now;
    if (e.dur > 0) stepDur = e.dur;
    for (const id of ids) heat.set(id, now);
    if (!shot) return;
    const t = (now - shotStart) / 1000;
    shot.onStep?.(ids, t);
    const downbeat = (e.cell ?? 0) === 0 && e.step % 4 === 0;
    if (!reduced() && ids.length && (downbeat || ids.length >= 2)) punch = Math.max(punch, shot.punch * (ids.length >= 3 ? 1.35 : 1));
    if (shot.pinned) return;
    if (downbeat && t >= shot.secs - stepDur * 1.5) cut(now, ids);
    else if (!downbeat && ids.length >= 3 && t > 1.3 && !NO_INTERRUPT.has(shot.type) && !reduced() && chance(0.22)) cut(now, ids, ['close', 'two', 'low', 'handheld']);
  }

  // The camera pose for this frame.
  function tick(now, dt) {
    if (!shot) cut(now, null);
    let t = (now - shotStart) / 1000;
    // nothing is playing (or the song is very slow): change shots on a timer instead of on the bar
    if (!shot.pinned && t > shot.secs + (now - lastStepAt > 1500 ? 0.4 : stepDur * 4 + 0.6)) { cut(now, null); t = 0; }
    let p = { ...shot.pose(Math.min(1, t / shot.secs), t) };
    if (shot.ease && fromPose) {
      const k = (now - shotStart) / shot.ease.ms;
      if (k < 1) p = mix(fromPose, p, shot.ease.fn(k));
    }
    if (!reduced()) {
      const s = shot.shake, tt = now / 1000;
      if (s) {
        p.x += (Math.sin(tt * 1.3 + seeds[0]) + 0.5 * Math.sin(tt * 2.9 + seeds[1])) * s / p.z;
        p.y += (Math.sin(tt * 1.1 + seeds[2]) + 0.5 * Math.sin(tt * 3.3 + seeds[3])) * s * 0.7 / p.z;
        p.r += Math.sin(tt * 0.9 + seeds[1]) * s * 0.035;
      }
      punch *= Math.exp(-dt / 0.14);
      p.z *= 1 + punch;
    }
    lastPose = hold(p, shot.wings || (shot.ease && fromPose && now - shotStart < shot.ease.ms));
    return lastPose;
  }

  function reset() {
    shot = null; fromPose = null; lastPose = null; prevType = ''; punch = 0; cuts = 0; lookAge = 0;
    heat.clear(); featured.clear();
  }
  // the layout changed under the camera (rotation, resize, cast change): reframe at once
  function reframe(now = performance.now()) {
    if (!shot) return;
    const opening = cuts <= 1;
    fromPose = null; lastPose = null;
    if (opening) { cuts = 0; prevType = ''; log.pop(); }        // still on the opening shot: frame it again
    cut(now, null);
  }
  // testers: jump to one kind of shot now, e.g. force('close', ['i-fox'])
  function force(type, ids = [], now = performance.now()) {
    for (const id of ids) heat.set(id, now);
    prevType = '';
    featured.clear();
    cuts = Math.max(cuts, 1);
    cut(now, ids, [type]);
    shot.pinned = true;                 // stays until the next force() or reset()
    return shot.type;
  }

  return { tick, onStep, reset, reframe, force, shot: () => shot, pose: () => lastPose, log: () => log.slice() };
}
