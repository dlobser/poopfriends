// The seven landscapes that are places of their own, most of them full of things that break. wars.js makes the ground, the stalls and the sky; here is
// how the ground between goes, and what stands on it. All of it is mirrored about the middle, near enough, so neither side has the better of it.
//
// A place: { base: how low the ground lies, far: [nearest, furthest] the two stand apart, tilt, rough: how much of each, land(x, y, q) -> y: the ground,
//   flats(q) -> [[from, to, y?]]: where it is levelled, build(b, q): what stands there, sky: how far above the ground the snacks fly, low: the lowest the ground goes }
// q: { mid, apart, x0, x1, W, H, R, rand, pick, at(u): u = 0 the left sling, 1 the right one, bump, box, size }.
import { SHAPES } from '../core/catalog.js';

const both = (f) => { for (const s of [-1, 1]) f(s); };

/* ------------------------------------------------------------------ carpentry */
/** Two nailed posts and a nailed board: a storey. Gives back { y: the top of the board, i: its index }. on: what the posts are nailed to. */
function storey(b, x, y, on = null, { m = 'wood', post = 'plank', top = 'slab', off = 100 } = {}) {
  const l = b.nail(m, post, x - off, y, on, { up: true }), r = b.nail(m, post, x + off, y, on, { up: true });
  return b.nail('wood', top, x, l.y, [l.i, r.i]);
}
/** A row of things on a board, side by side. */
function row(b, list, x, y, gap = 2) {
  const w = (s) => SHAPES[s].w || SHAPES[s].r * 2; let at = x - (list.reduce((n, [, s]) => n + w(s) + gap, 0) - gap) / 2;
  for (const [m, s] of list) { b.put(m, s, at + w(s) / 2, y); at += w(s) + gap; }
}
/** Two columns of boxes with a board across them, n times. */
function stack(b, ms, x, y, n, top = 'wood') { for (let k = 0; k < n; k++) { const m = ms[k % ms.length]; b.put(m, 'square', x - 48, y); y = b.put(top, 'plank', x, b.put(m, 'square', x + 48, y)); } return y; }
/** Tubes lying in a heap between two nailed chocks: take one chock away and they roll. */
function rolls(b, m, x, y, n) {
  both((s) => b.nail('wood', 'short', x + s * (n * 30.5 + 13), y, null, { up: true }));
  for (let r = n; r > 0; r--) for (let i = 0; i < r; i++) b.put(m, 'ball', x + (i - (r - 1) / 2) * 60.6, y - (n - r) * 52.4);
}

export const PLACES = {
  /* a hall full of boxes: the floor is flat and lies lower than the two docks the stalls stand on */
  depot: {
    base: 1230, far: [2000, 2150], tilt: 0, rough: 0.3, sky: [700, 820],
    land: (x, y, q) => y + 130 * q.box(x, q.at(0.12), q.at(0.88), 50),
    flats: (q) => { const y = q.top(q.mid); return [[q.at(0.12), q.at(0.88), y]]; },
    build(b, q) {
      const y = b.floor(q.mid, 200), order = q.pick([['rolls', 'wall', 'rack'], ['rack', 'wall', 'rolls']]), at = [0.188, 0.292, 0.3965], wide = { off: 104 };
      both((s) => order.forEach((what, k) => {
        const x = q.at(0.5 + s * (0.5 - at[k]));
        if (what === 'rolls') rolls(b, 'card', x, y, 3);
        else if (what === 'wall') { const t = stack(b, ['card', 'card', 'wood'], x, y, 6, 'card'); b.put('card', 'big', x, t); }
        else { let f = storey(b, x, y, null, wide); row(b, [['card', 'square'], ['card', 'ball'], ['card', 'square']], x, f.y); f = storey(b, x, f.y, [f.i], wide); row(b, [['card', 'ball'], ['card', 'ball'], ['card', 'ball']], x, f.y, 1); f = storey(b, x, f.y, [f.i], wide); b.pyramid('card', x, f.y, 2); }
      }));
      b.toilet(q.pick(['toilet', 'potty']), q.mid, y, { face: q.pick([-1, 1]) });
    },
  },

  /* a hill with a gantry on it, a load hanging from the gantry, and a scaffold on either slope */
  site: {
    base: 1330, far: [1800, 2150], tilt: 40, rough: 0.7, sky: [720, 840],
    land: (x, y, q) => y - 240 * q.size * q.box(x, q.mid - 170, q.mid + 170, 330),
    flats: (q) => [[q.mid - 200, q.mid + 200], ...[-1, 1].map((s) => [q.at(0.5 + s * 0.235) - 150, q.at(0.5 + s * 0.235) + 150])],
    build(b, q) {
      both((s) => {
        const x = q.at(0.5 + s * 0.235), y = b.floor(x, 250); let f = storey(b, x, y); row(b, [['tile', 'square'], ['wood', 'square']], x, f.y, 30); f = storey(b, x, f.y, [f.i]); row(b, [['card', 'square'], ['tile', 'square'], ['card', 'square']], x, f.y, 3);
        f = storey(b, x, f.y, [f.i], { post: 'short', top: 'slab' }); b.put('wood', 'ball', x, f.y);
      });
      const x = q.mid, y = b.floor(x, 260), legs = []; both((s) => { const a = b.nail('wood', 'plank', x + s * 120, y, null, { up: true }), c = b.nail('wood', 'plank', x + s * 120, a.y, [a.i], { up: true }), d = b.nail('wood', 'short', x + s * 120, c.y, [c.i], { up: true }); legs.push(d); });
      const arm = [-1, 1].map((s, k) => b.nail('wood', 'slab', x + s * 120, legs[k].y, [legs[k].i])); b.nail('wood', 'slab', x, arm[0].y, [arm[0].i, arm[1].i]);
      both((s) => b.hook('tile', 'big', x + s * 185, arm[0].y + 32, 120, arm[s < 0 ? 0 : 1].i)); b.hook('wood', 'big', x + q.pick([-26, 26]), arm[0].y + 32, 40, arm[q.pick([0, 1])].i);
      b.toilet('potty', x, y, { face: q.pick([-1, 1]) });
    },
  },

  /* three stages at different heights, and crates hanging from balloons all over the sky */
  fair: {
    base: 1280, far: [1750, 2100], tilt: 40, rough: 0.6, sky: [800, 900],
    land: (x, y, q) => y - 300 * q.size * q.box(x, q.mid - 150, q.mid + 150, 60) + 110 * Math.max(q.box(x, q.at(0.27) - 130, q.at(0.27) + 130, 90), q.box(x, q.at(0.73) - 130, q.at(0.73) + 130, 90)),
    flats: (q) => [[q.mid - 170, q.mid + 170], ...[0.27, 0.73].map((u) => [q.at(u) - 140, q.at(u) + 140])],
    build(b, q) {
      const t = b.floor(q.mid, 300); b.toilet('potty', q.mid, t, { face: q.pick([-1, 1]) }); both((s) => b.pyramid('glass', q.mid + s * 125, t, 1)); both((s) => { const x = q.mid + s * 125; b.tower('soap', x, t - 56, 2); });
      both((s) => { const x = q.at(0.5 + s * 0.23), y = b.table('wood', x, undefined, { leg: 'square', legs: 'wood', top: 'slab' }); b.pyramid(['glass', 'glass', 'soap'], x, y, 3); });
      const all = [['card', 'big'], ['wood', 'big'], ['tile', 'square'], ['tile', 'big'], ['glass', 'square'], ['wood', 'ball']], load = () => all.splice(Math.floor(q.R() * all.length), 1)[0];
      for (const [u, up] of [[0.335, 470], [0.23, 640], [0.4, 760]]) { const [m, s] = load(), j = q.rand(-30, 30), h = up + q.rand(-50, 50); both((k) => b.float(m, s, q.at(0.5 + k * (0.5 - u)) + k * j, t + 300 * q.size - h, q.rand(60, 110))); }
      { const [m, s] = load(); b.float(m, s, q.mid, t - 520, 90); }
    },
  },

  /* down a white slope to a crack in the ice, a wall of ice on either lip, snowballs behind it */
  snow: {
    base: 1080, far: [1800, 2150], tilt: 30, rough: 0.7, low: 110, sky: [560, 680],
    land: (x, y, q) => { y += 190 * q.size * q.bump(x, q.mid, q.apart * 0.44); return y + (q.H - 120 - y) * q.box(x, q.mid - 105, q.mid + 105, 46); },
    flats: (q) => [[q.mid - 110, q.mid + 110], ...[0.24, 0.37].flatMap((u) => [u, 1 - u]).map((u) => [q.at(u) - 92, q.at(u) + 92])],
    build(b, q) {
      b.toilet('toilet', q.mid, b.floor(q.mid, 160), { face: q.pick([-1, 1]) });
      both((s) => {
        let x = q.at(0.5 + s * 0.13), y = b.floor(x, 170); for (let n = 0; n < 2; n++) { for (let k = 0; k < 3; k++) { b.put('glass', 'square', x - 29, y); y = b.put('glass', 'square', x + 29, y); } y = b.put('glass', 'plank', x, y); } b.put('soap', 'ball', x, y);
        x = q.at(0.5 + s * 0.26); y = b.floor(x, 170); b.nail('glass', 'short', x + s * 74, y, null, { up: true }); b.nail('glass', 'short', x - s * 74, y, null, { up: true }); for (const d of [-31, 31]) b.put('soap', 'ball', x + d, y); b.put('soap', 'ball', x, y - 53);
      });
    },
  },

  /* steps up to a house of glass with pots on every shelf */
  hothouse: {
    base: 1330, far: [1800, 2100], tilt: 30, rough: 0.5, sky: [780, 880],
    land: (x, y, q) => y - 130 * q.box(x, q.at(0.19), q.at(0.81), 46) - 130 * q.box(x, q.at(0.37), q.at(0.63), 46),
    flats: (q) => { const a = q.top(q.at(0.28)), c = q.top(q.at(0.72)), m = (a + c) / 2; return [[q.at(0.19), q.at(0.335), m], [q.at(0.37), q.at(0.63), m - 130], [q.at(0.665), q.at(0.81), m]]; },
    build(b, q) {
      const x = q.mid, y = b.floor(x, 400), glass = { m: 'glass' }, pots = (n) => Array.from({ length: n }, () => q.pick([['tile', 'square'], ['tile', 'square'], ['soap', 'square'], ['wood', 'square']]));
      b.toilet('potty', x, y, { face: q.pick([-1, 1]) }); const mid = storey(b, x, y, null, glass), side = [-1, 1].map((s) => { const p = b.nail('glass', 'plank', x + s * 212, y, null, { up: true }); return b.nail('wood', 'plank', x + s * 202, p.y, [p.i]); });      // (its inner end lies over the edge of the middle board's post)
      row(b, pots(3), x, mid.y, 3); both((s) => b.put('tile', 'square', x + s * 190, side[s < 0 ? 0 : 1].y)); const up = storey(b, x, mid.y, [mid.i], glass); row(b, pots(2), x, up.y, 40);
      both((s) => { const sx = q.at(0.5 + s * 0.237), sy = b.floor(sx, 250), f = storey(b, sx, sy, null, glass); row(b, pots(3), sx, f.y, 3); row(b, [['glass', 'square'], ['glass', 'square']], sx, sy, 20); const g = storey(b, sx, f.y, [f.i], { m: 'glass', post: 'plank' }); row(b, pots(2), sx, g.y, 30); });
    },
  },

  /* a deep red canyon: a rock like a mushroom in the middle, a tall one and a short one beside it */
  desert: {
    base: 1010, far: [1750, 2050], tilt: 20, rough: 0.8, sky: [520, 640],
    land: (x, y, q) => {
      const low = q.H - 185, k = Math.max(q.box(x, -900, q.x0 + 170, 80), q.box(x, q.x1 - 170, q.W + 900, 80)); let t = low + (y - low) * k;
      t = Math.min(t, low + (q.stone[1] - low) * q.box(x, q.mid - 64, q.mid + 64, 40)); both((s) => { const m = q.at(0.5 + s * 0.24); t = Math.min(t, low + (q.stone[s < 0 ? 0 : 2] - low) * q.box(x, m - 120, m + 120, 60)); }); return t;
    },
    stones: (q) => { const d = q.rand(50, 130) * q.pick([-1, 1]); return [1180 + d, 1010, 1180 - d]; },
    flats: (q) => [[q.mid - 60, q.mid + 60], ...[-1, 1].map((s) => [q.at(0.5 + s * 0.24) - 125, q.at(0.5 + s * 0.24) + 125])],
    early(b, q) { const y = q.top(q.mid), w = 235; b.lump([q.mid - w, y + 34], [q.mid - w + 40, y], [q.mid + w - 40, y], [q.mid + w, y + 34], [q.mid + w - 30, y + 84], [q.mid + 100, y + 120], [q.mid - 100, y + 120], [q.mid - w + 30, y + 84]); },
    build(b, q) {
      const y = b.floor(q.mid, 300); b.toilet('squat', q.mid, y, { face: q.pick([-1, 1]) }); both((s) => b.tower('tile', q.mid + s * 150, y, 2));
      both((s) => { const x = q.at(0.5 + s * 0.24), f = b.floor(x, 240); const t = b.fort('tile', x, f, 3, 'wood'); row(b, [['wood', 'ball'], ['wood', 'ball']], x, t, 30); b.pyramid('card', x, f, 2); });
    },
  },

  /* a pier from one beach to the other, on posts in shallow water. It is a long way down, and wet */
  pier: {
    base: 1310, far: [1750, 1950], tilt: 0, rough: 0.35, low: 42, river: 1590, sky: [620, 740],
    land: (x, y, q) => { const bed = q.H - 46, k = Math.max(q.box(x, -900, q.x0 + 160, 90), q.box(x, q.x1 - 160, q.W + 900, 90), q.box(x, q.mid - 80, q.mid + 80, 70)); return bed + (y - bed) * k; },
    flats: (q) => { const h = Math.round(q.top(q.mid)); return [[q.mid - 90, q.mid + 90, h], ...[-1, 1].map((s) => { const c = q.at(0.5 + s * 0.235); return [c - 260, c + 260, q.H - 46]; })]; },
    build(b, q) {
      b.toilet(q.pick(['toilet', 'potty']), q.mid, b.floor(q.mid, 120), { face: q.pick([-1, 1]) });
      both((s) => {
        const c = q.at(0.5 + s * 0.235), y = b.floor(c, 480), P = [-1, 0, 1].map((k) => { const a = b.nail('wood', 'plank', c + k * 200, y, null, { up: true }); return b.nail('wood', 'plank', c + k * 200, a.y, [a.i], { up: true }); });
        const D = [-1, 1].map((k) => b.nail('wood', 'slab', c + k * 121, P[1].y, [P[1].i, P[1 + k].i])), f = D[0].y, [l, r] = q.pick([[['card', 'wood'], ['wood', 'soap']], [['wood', 'card'], ['tile', 'card']]]);
        let t = storey(b, c, f, [D[0].i, D[1].i]); row(b, [['card', 'square'], ['soap', 'square']], c, t.y, 20); t = storey(b, c, t.y, [t.i]); row(b, [['wood', 'ball'], ['card', 'square'], ['wood', 'ball']], c, t.y, 6); b.pyramid(l, c, f, 2);
        both((k) => b.tower(r, c + k * 165, f, 5));
      });
    },
  },
};
