// The one shared, observable state tree. UI writes it, everything else reads it and listens.
//
//   store.get('brush.size')            read (dot path); store.state is the live object for hot loops
//   store.set('brush.size', 0.4)       write, then notify listeners of that path and every parent path
//   store.patch('brush', {size, flow}) several keys under one path, one notification per key
//   store.on('brush', fn)              fn(value, path) whenever 'brush' or anything under it changes
//   store.on('*', fn)                  everything
//
// Values are plain JSON (numbers, strings, booleans, arrays, objects). Arrays are replaced, not mutated.
import { ENVS } from './catalog.js';

export function defaultState() {
  return {
    /** active tool id: a key of catalog TOOLS */
    tool: 'spray',
    /** what comes out. Read by tools/ when a stroke starts and while it runs. */
    brush: {
      color: [0.36, 0.22, 0.11],  // sRGB 0..1
      /** 'solid' | 'rainbow' (hue runs along the stroke) | 'mix' (jitters between color and color2) */
      colorMode: 'solid',
      color2: [0.55, 0.38, 0.16],
      /** Bristol type 1..7 (1 = hard pellets, 4 = smooth snake, 7 = pure liquid). Integer. */
      consistency: 4,
      size: 0.4,      // 0..1
      flow: 0.6,      // 0..1 how much comes out
      corn: 0,        // 0..1 how many kernels are mixed in
      glow: false,    // FX.GLOW
      sparkle: false, // FX.SPARKLE
      steam: false,   // FX.STEAM
      /** 1 = off. 2 = mirror left/right. 3..12 = that many turns around the middle (mandala). */
      symmetry: 1,
      /** 'diet:<id>' or 'animal:<id>' (catalog DIETS / ANIMALS): what the brush was last set from, or
       *  null. ui/ sets it. An animal preset stays until the tool or the consistency is changed by hand;
       *  tools/ looks the animal up for its special flags (cubes, bird, propeller, jet). */
      preset: 'diet:classic',
    },
    /** physics of the room. Copied from catalog ENVS[id] when a preset is picked; sliders edit it after. */
    env: { ...ENVS.wall },
    /** what is being painted on: a key of catalog SURFACES, or 'color' (surfaceColor), or 'image' */
    surface: 'tile',
    surfaceColor: [0.96, 0.95, 0.9],
    audio: { muted: false, volume: 0.8 },
    /** physics clock stopped (painting still works; nothing moves until it is released) */
    paused: false,
    /** museum mode: all chrome hidden, the painting just lives, a finger only pokes it */
    museum: false,
    /** chrome hidden while painting full-bleed (H key) */
    hideUi: false,
    /** recording a video right now (set by io/) */
    recording: false,
    /** stats for the corner readout: written by main each ~0.5 s */
    stats: { fps: 60, live: 0, simMs: 0 },
  };
}

export function createStore(initial = defaultState()) {
  const state = initial;
  const subs = new Map(); // path -> Set<fn>

  const walk = (path) => {
    const keys = path.split('.');
    let o = state;
    for (let i = 0; i < keys.length - 1; i++) o = o[keys[i]];
    return [o, keys[keys.length - 1]];
  };

  const notify = (path) => {
    // the path itself, each parent, each child listener, then '*'
    const value = get(path);
    for (const [p, set] of subs) {
      if (p === '*' || p === path || path.startsWith(p + '.') || p.startsWith(path + '.')) {
        const v = p === '*' || p === path ? value : get(p);
        for (const fn of set) {
          try { fn(v, path); } catch (err) { console.error(`[store] listener for "${p}" threw`, err); }
        }
      }
    }
  };

  function get(path) {
    if (!path) return state;
    let o = state;
    for (const k of path.split('.')) {
      if (o == null) return undefined;
      o = o[k];
    }
    return o;
  }

  function set(path, value) {
    const [o, k] = walk(path);
    if (o[k] === value && typeof value !== 'object') return;
    o[k] = value;
    notify(path);
  }

  function patch(path, obj) {
    const target = get(path);
    let changed = false;
    for (const k of Object.keys(obj)) {
      if (target[k] !== obj[k] || typeof obj[k] === 'object') { target[k] = obj[k]; changed = true; }
    }
    if (changed) notify(path);
  }

  function on(path, fn) {
    let s = subs.get(path);
    if (!s) subs.set(path, (s = new Set()));
    s.add(fn);
    return () => s.delete(fn);
  }

  return { state, get, set, patch, on };
}
