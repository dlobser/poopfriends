// life: flies, googly eyes, stink lines, leaky spots, poo planets and the gas that hangs in the air.
// Props are plain records in one list, in the order they were placed. Each kind lives in its own file.
import { EV, EVSTRIDE } from '../core/consts.js';
import { createRng } from '../core/rng.js';
import { clamp, num, rgb } from './util.js';
import { createFlies } from './flies.js';
import { createAmbient } from './ambient.js';
import { makeEye, moveEye, kickEye, updateEye, drawEye } from './eyes.js';
import { makeStink, updateStink, drawStink } from './stink.js';
import { makeDripper, updateDripper, drawDripper, cleanBrush } from './dripper.js';
import { makeWell, updateWell, drawWell, wellMass } from './well.js';

const MAKE = { eyes: makeEye, stink: makeStink, dripper: makeDripper, well: makeWell };
const DRAW = { eyes: drawEye, stink: drawStink, dripper: drawDripper, well: drawWell };
/** bottom to top: planets lie in the paint, stink rises over everything else */
const LAYERS = ['well', 'dripper', 'eyes', 'stink'];
const MAX_PROPS = 300;
const BROWN = [0.36, 0.22, 0.11];
const FLUSH_TIME = 2.2;

export function init(app) {
  // own generator: flies must not disturb the sequence a saved painting replays
  const rng = createRng(((app.rng ? app.rng.next() : Math.random()) * 4294967296) >>> 0);
  const flies = createFlies(app, rng);
  const ambient = createAmbient(app, rng);
  let props = [];
  let nextId = 1;
  let flushT = -1;
  const wells = [];               // the array sim reads; its records are reused
  const wellPool = [];
  const count = { flies: 0, props: 0 };
  const tickArgs = { x: 0, gain: 0.2, pitch: 1.6, wet: 0 };
  let tickT = 0;

  function clack(x, speed) {
    if (tickT > 0) return;
    tickT = 0.035;
    tickArgs.x = x; tickArgs.gain = clamp(speed / 1600, 0.05, 0.3); tickArgs.pitch = rng.range(1.4, 2);
    app.audio.oneShot('tick', tickArgs);
  }

  function build(type, o, id) {
    const make = Object.prototype.hasOwnProperty.call(MAKE, type) ? MAKE[type] : null;
    if (!make || !o || typeof o !== 'object') return null;
    const c = { ...o, size: num(o.size, 0.4, 0, 1) };
    const p = make(c, rng);
    p.id = id; p.type = type; p.size = c.size; p.k = 1;
    p.x = num(o.x, app.doc.w / 2, -200, app.doc.w + 200); p.y = num(o.y, app.doc.h / 2, -200, app.doc.h + 200);
    p.color = rgb(o.color, BROWN);
    return p;
  }
  function plain(p) {
    const o = { id: p.id, type: p.type, x: p.x, y: p.y, size: p.size, color: p.color.slice() };
    if (p.type === 'eyes') { const d = Math.hypot(p.px, p.py); o.pa = Math.atan2(p.py, p.px); o.pd = Math.min(1, d / 0.43); }
    if (p.type === 'dripper') { o.brush = cleanBrush(p.brush); o.seed = p.seed; o.count = p.count; }
    if (p.type === 'well') { o.seed = p.seed; o.spin = p.spin; }
    return o;
  }
  function rebuild(arr) {
    props = [];
    if (Array.isArray(arr)) {
      for (const o of arr) {
        if (props.length >= MAX_PROPS) break;
        const id = o && Number.isInteger(o.id) && o.id > 0 && o.id < 1e9 && !props.some((q) => q.id === o.id) ? o.id : nextId;
        const p = o && build(o.type, o, id);
        if (p) { props.push(p); nextId = Math.max(nextId, id + 1); }
      }
    }
    flushT = -1;
    tally(); feedWells();
  }
  function tally() { count.flies = flies.alive(); count.props = props.length; }
  function feedWells() {
    while (wells.length) wellPool.push(wells.pop());
    for (let i = 0; i < props.length; i++) {
      const p = props[i];
      if (p.type !== 'well') continue;
      const w = wellPool.pop() || { x: 0, y: 0, mass: 0, radius: 0 };
      w.x = p.x; w.y = p.y; w.mass = wellMass(p.size) * p.k; w.radius = p.r;
      wells.push(w);
    }
    app.sim.wells = wells;
  }

  /** the drain: everything circles the middle, faster and closer, and goes down */
  function drain(dt) {
    flushT += dt;
    const k = clamp(flushT / FLUSH_TIME, 0, 1), cx = app.doc.w / 2, cy = app.doc.h / 2;
    const turn = (0.8 + k * 9) * dt, pull = Math.exp(-dt * (0.3 + k * 4.5)), c = Math.cos(turn) * pull, s = Math.sin(turn) * pull;
    for (let i = 0; i < props.length; i++) {
      const p = props[i], dx = p.x - cx, dy = p.y - cy, x = cx + dx * c - dy * s, y = cy + dx * s + dy * c;
      if (p.type === 'eyes') moveEye(p, (x - p.x) * 0.3, (y - p.y) * 0.3);
      p.x = x; p.y = y; p.k = clamp(1 - k * k * k, 0, 1);
    }
  }

  const gasFn = (x, y, vx, vy, r, c, a) => ambient.wisp(x, y, vx, vy, r, c, a, 0.15);

  const api = {
    count,
    update(dt) {
      dt = num(dt, 0, 0, 0.1);
      if (!dt) return;
      const st = app.store.state;
      flies.update(dt);           // flies are not paint: they carry on when time is frozen
      tickT -= dt;
      if (flushT >= 0) drain(dt);
      if (!st.paused) {
        const sdt = dt * num(st.env.timeScale, 1, 0.05, 4), g = st.env.gravity;
        const gx = num(g && g[0], 0), gy = num(g && g[1], 0);
        for (let i = 0; i < props.length; i++) {
          const p = props[i];
          if (p.type === 'eyes') {
            let ax = gx, ay = gy;
            for (let j = 0; j < wells.length; j++) { // they cannot help looking at a planet
              const w = wells[j], dx = w.x - p.x, dy = w.y - p.y, d2 = dx * dx + dy * dy + w.radius * w.radius, k = Math.min(w.mass / d2, 1500) / Math.sqrt(d2);
              ax += dx * k; ay += dy * k;
            }
            updateEye(p, Math.min(sdt, 0.1), ax, ay, clack);
          } else if (p.type === 'stink') updateStink(p, sdt, rng, gasFn);
          else if (p.type === 'dripper') { if (flushT < 0) updateDripper(app, p, sdt, rng); }
          else updateWell(p, sdt);
        }
        ambient.update(dt);
      }
      feedWells();
      tally();
    },
    draw(ctx) {
      const v = app.view, px = Math.max(0.05, num(v && v.scale, 1) * num(v && v.dpr, 1));
      ctx.save();
      if (props.length) {
        for (let l = 0; l < LAYERS.length; l++) {
          const draw = DRAW[LAYERS[l]];
          for (let i = 0; i < props.length; i++) if (props[i].type === LAYERS[l]) draw(ctx, props[i], px);
        }
      }
      if (flies.list.length) flies.draw(ctx, px);
      ctx.restore();
    },
    simEvents(ev, n) {
      if (!ev) return;
      const some = flies.list.length > 0;
      for (let i = 0; i < n; i++) {
        const o = i * EVSTRIDE, t = ev[o];
        if (t === EV.LAND) ambient.land(ev, o);
        if (some && (t === EV.LAND || t === EV.BOUNCE || t === EV.POP)) flies.scare(ev[o + 1], ev[o + 2], 24 + 60 * ev[o + 3]);
      }
    },
    add(type, o) {
      const p = build(type, o, nextId);
      if (!p) return null;
      nextId++;
      if (props.length >= MAX_PROPS) props.shift();
      props.push(p);
      tally(); feedWells();
      return p.id;
    },
    summon(x, y, n) { const k = flies.summon(x, y, n); tally(); return k; },
    scare(x, y, r) { flies.scare(x, y, num(r, 80)); },
    pushAt(x, y, radius, dx, dy) {
      dx = num(dx, 0, -60, 60); dy = num(dy, 0, -60, 60);
      for (let i = 0; i < props.length; i++) {
        const p = props[i], d = Math.hypot(p.x - x, p.y - y), reach = radius + p.r * 0.7;
        if (!(d < reach)) continue;
        // a big heavy thing slides less
        const k = 0.55 * (1 - (d / reach) * (d / reach)) * (p.type === 'well' ? 0.35 : 1), mx = dx * k, my = dy * k;
        p.x = clamp(p.x + mx, 0, app.doc.w); p.y = clamp(p.y + my, 0, app.doc.h);
        if (p.type === 'eyes') moveEye(p, mx, my);
      }
      flies.scare(x, y, radius + 50);
    },
    removeAt(x, y, radius) {
      let n = 0;
      for (let i = props.length - 1; i >= 0; i--) {
        const p = props[i];
        if (Math.hypot(p.x - x, p.y - y) < radius + p.r * 0.4) { props.splice(i, 1); n++; }
      }
      n += flies.removeAt(x, y, num(radius, 0));
      if (n) { tally(); feedWells(); }
      return n;
    },
    hit(x, y, radius) {
      for (let l = LAYERS.length - 1; l >= 0; l--) {
        for (let i = props.length - 1; i >= 0; i--) {
          const p = props[i];
          if (p.type === LAYERS[l] && Math.hypot(p.x - x, p.y - y) < p.r + num(radius, 0)) return p.id;
        }
      }
      return null;
    },
    clear() { props = []; flushT = -1; flies.clear(); ambient.clear(); tally(); feedWells(); },
    setDoc() { api.clear(); },
    snapshot() { return { props: props.map(plain) }; },
    restore(s) { rebuild(s && s.props); },
    // The smell map is not saved by anyone else, and without it the flies of a reopened painting would
    // find nothing and go home, so it travels with them.
    serialize() {
      const d = app.smell.data, smell = new Uint8Array(d ? d.length : 0);
      for (let i = 0; i < smell.length; i++) smell[i] = Math.round(clamp(d[i] / 4, 0, 1) * 255);
      return { v: 1, props: props.map(plain), flies: flies.alive(), smell };
    },
    deserialize(o) {
      o = o && typeof o === 'object' ? o : {};
      rebuild(o.props);
      const d = app.smell.data, s = o.smell;
      if (d && s && s.length === d.length) for (let i = 0; i < d.length; i++) d[i] = num(s[i], 0, 0, 255) / 255 * 4;
      flies.bringBack(o.flies);
    },
  };

  const jolt = (strength) => { for (const p of props) if (p.type === 'eyes') kickEye(p, rng.signed() * strength, rng.signed() * strength); };
  app.bus.on('shake', (s) => { jolt(700 * num(s, 1, 0, 3)); flies.scareAll(); });
  app.bus.on('flush:start', () => { flushT = 0; flies.fleeAll(); });
  app.bus.on('flush:end', () => { flushT = -1; flies.calmDown(); });
  app.bus.on('brush:force', (f) => {
    if (!f || !Number.isFinite(f.x) || !Number.isFinite(f.y)) return;
    const r = num(f.r, 40, 1, 2000), dx = num(f.dx, 0), dy = num(f.dy, 0), m = Math.hypot(dx, dy);
    const air = f.kind === 'fan' || f.kind === 'dryer' || f.kind === 'hose';
    // the plunger, the microwave and moving air shake things even when the hand is still
    const buzz = air || f.kind === 'plunger' || f.kind === 'zap' ? 26 : 0;
    for (let i = 0; i < props.length; i++) {
      const p = props[i];
      if (p.type !== 'eyes') continue;
      const d = Math.hypot(p.x - f.x, p.y - f.y), reach = r + p.r;
      if (d >= reach) continue;
      const k = 1 - d / reach, push = m > 0.01 ? Math.min(m, 60) * 1.5 / m : 0;
      kickEye(p, (dx * push + rng.signed() * (buzz + Math.min(m, 40))) * k, (dy * push + rng.signed() * (buzz + Math.min(m, 40))) * k);
    }
    if (flies.list.length) {
      flies.scare(f.x, f.y, r + 45);
      if (air && m > 0.01) flies.gust(f.x, f.y, r * 1.6, dx / m * 90, dy / m * 90);
    }
  });
  return api;
}
