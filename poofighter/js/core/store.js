// Poofighter: settings and other state that outlives a match. The match itself lives in game.state.
// Listeners are called with (value, path). Paths are dotted: store.on('audio', fn), store.set('audio.muted', true).
import { ENV } from './catalog.js';

export function defaultState() {
  return {
    /** what the sim is told each step (see catalog ENV) */
    env: { ...ENV },
    /** read by the forked renderer when the surface is a plain colour */
    surfaceColor: [0.93, 0.95, 0.97],
    audio: { muted: false, volume: 0.8, music: 0.7, sfx: 1 },
    /** match options, set on the select screen */
    options: { target: 100, cpu: [false, false], cpuLevel: 1, quality: 'auto' },
    /** last picks, so a rematch is one key press */
    picks: ['rabbit', 'wombat'],
    paused: false,
    stats: { fps: 60, live: 0, simMs: 0, renderMs: 0, gameMs: 0 },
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
