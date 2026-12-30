// The course: one journey out of a number (CONTRACT.md 1.3). Everything that comes is known before GO, as rows that land at one moment. Pure: no DOM.
//   buildCourse({ seed, pace }) -> { total, zones: [{ from, to }], things (by when they land), rows, dist(t), speed(t), zoneAt(t),
//     pool(t), mid(t), pools (half the rim the acid covers, and the middle of it), push(t), shove(t, u), burps, big, bigAt }      the stomach is stomach.js's
// FAIR: a row lands no sooner than somebody can go, from ANY place where the row before did not hit them, to the nearest place where this one will not,
// at the ordinary speed and with TUNE.react to notice (need(), below). Rows that cannot be passed so are thrown again. No flip is ever counted on.
import { TUNE as T, TAU, ZONES, PACES, PACE_IDS, THINGS, wrap, hurts } from '../core/catalog.js';
import { createRng, mix } from './rng.js';
import { layStomach, poolOf, pushOf, shoveOf, fillStomach, treatStomach } from './stomach.js';
import { PN } from './plan.js';

export const CELLS = 240; const CELL = TAU / CELLS, SPARE = 0.05, WIDE = 0.5, SLOT = 0.12;      // room for two side by side is always left somewhere; a slot narrower than SLOT is not counted on
/** where a thing is, `left` seconds before it lands (it lands at th.a, always) */
export function angleAt(th, left) {
  if (!th.move || left <= 0) return th.a; const m = th.move;
  if (m === 'crawl') return th.a - th.rate * left; if (m === 'turn') return th.a + th.rate * Math.sin(Math.min(left, 2.6) * 1.9) * 0.62; /* close */ return th.a + th.rate * Math.min(left, 1.7) * 0.42;
}

export function buildCourse({ seed = 1, pace = 'regular' } = {}) {
  const P = PACES[pace] || PACES.regular, r = createRng(mix(seed, PACE_IDS.indexOf(pace) + 11)), things = [], rows = []; let at = 0, ids = 1;
  const zones = ZONES.map((z) => { const o = { from: at, to: (at += z.secs * P.long) }; return o; }), total = at;
  const zoneAt = (t) => { let i = 0; while (i < zones.length - 1 && t >= zones[i].to) i++; return i; };
  const speed = (t) => { const i = zoneAt(t), v = ZONES[i].speed, k = i ? Math.min(1, (t - zones[i].from) / 1.4) : 1; return P.speed * (i ? ZONES[i - 1].speed + (v - ZONES[i - 1].speed) * k * k * (3 - 2 * k) : v); };
  const G = 30, D = new Float64Array(Math.ceil((total + 12) * G) + 2); for (let i = 1; i < D.length; i++) D[i] = D[i - 1] + speed((i - 0.5) / G) / G;
  const dist = (t) => { if (t <= 0) return t * speed(0); const f = Math.min(D.length - 1.001, t * G), i = f | 0; return D[i] + (D[i + 1] - D[i]) * (f - i); };

  /* the stomach's acid: half the angle of rim it covers and where its middle is, when the ring that lands at t is on the rim; and the burps */
  const script = layStomach(r, zones[1], pace), { pools, burps } = script, { pool, mid } = poolOf(pools), push = pushOf(burps), shove = shoveOf(burps);

  /* ---- which places are safe when a row lands, and how far apart */
  const safeCells = (list) => { const s = new Uint8Array(CELLS).fill(1); for (const th of list) if (th.fam !== 'pick') { const w = th.w + T.hit + SPARE; for (let i = 0; i < CELLS; i++) if (Math.abs(wrap(i * CELL - th.a)) < w) s[i] = 0; } return s; };
  const runs = (s) => { // each run of ones as [first, length]
    const out = []; let z = 0; while (z < CELLS && s[z]) z++; if (z === CELLS) return [[0, CELLS]]; for (let i = 1, n = 0; i <= CELLS; i++) { const j = (z + i) % CELLS; if (s[j]) n++; else if (n) { out.push([(j - n + CELLS) % CELLS, n]); n = 0; } } return out; };
  /** the longest way anybody has to go, in radians, from a safe place of `was` to one of `now`; Infinity if there is no way */
  function need(was, now) {
    const good = new Uint8Array(CELLS), d = new Float32Array(CELLS).fill(Infinity), q = []; let wide = 0;
    for (const [a, n] of runs(now)) { wide = Math.max(wide, n * CELL); if (n * CELL >= SLOT) for (let i = 0; i < n; i++) good[(a + i) % CELLS] = 1; }
    if (wide < WIDE) return Infinity; for (let i = 0; i < CELLS; i++) if (good[i]) { d[i] = 0; q.push(i); }
    for (let h = 0; h < q.length; h++) for (const s of [-1, 1]) { const i = q[h], j = (i + s + CELLS) % CELLS; if (d[j] > d[i] + CELL) { d[j] = d[i] + CELL; q.push(j); } }
    let m = 0; for (let i = 0; i < CELLS; i++) if (was[i]) m = Math.max(m, d[i]); return m;
  }

  /* ---- the patterns: a list of rows, [seconds after the row before (at least), things] */
  const thing = (kind, a, o) => ({ kind, fam: THINGS[kind].fam, a: wrap(a), w: THINGS[kind].w || 0, ...o }), any = () => r.range(0, TAU), swap = (n, f) => Array.from({ length: n }, (_, i) => f(i));
  const FOOD = ['pea', 'corn', 'sprout', 'lettuce', 'meat'], ODD = ['coin', 'marble', 'button', 'key', 'brick'];
  const PATTERNS = {
    scatter: (z) => { const n = 1 + r.int(z > 1 ? 3 : 2) + (pace === 'spicy' ? 1 : 0), a = any(); return [[0, swap(n, (i) => thing(r.pick(FOOD), a + i * TAU / n + r.range(-0.4, 0.4)))]]; },
    cross: () => { const n = 3 + r.int(2), a = any(), k = r.pick(n === 4 ? ['corn', 'sprout'] : ['sprout', 'meat']); return [[0, swap(n, (i) => thing(k, a + i * TAU / n))]]; },
    half: () => [[0, [thing('bone', any(), { w: r.range(1.15, 1.5) })]]],
    noodle: () => { const a = any(), two = r() < 0.45, w = two ? r.range(0.45, 0.7) : r.range(0.7, 1.15); return [[0, swap(two ? 2 : 1, (i) => thing('noodle', a + i * Math.PI + (i ? r.range(-0.3, 0.3) : 0), { w }))]]; },
    squeeze: () => [[0, [thing('squeeze', any(), { w: Math.PI - P.hole * r.range(0.95, 1.2) })]]],
    crawl: () => { const a = any(), s = r.sign(); return [[0, [thing('worm', a, { move: 'crawl', rate: s * r.range(0.5, 0.95) }), ...(r() < 0.6 ? [thing(r.pick(FOOD), a + r.range(1.6, 4.4))] : [])]]]; },
    turnback: () => { const a = any(); return [[0, swap(r() < 0.4 ? 2 : 1, (i) => thing('worm', a + i * Math.PI, { move: 'turn', rate: r.sign() }))]]; },
    pair: () => { const a = any(); return [[0, [-1, 1].map((s) => thing('worm', a + s * 0.21, { move: 'close', rate: s }))]]; },
    spiral: () => { const n = 6 + r.int(4), s = r.sign(), a = any(), w = pace === 'gentle' ? 2 : 2.2, by = r.range(0.4, 0.52) * s; return swap(n, (i) => [0.36, [thing('noodle', a + i * by, { w, coil: s })]]); },
    beads: () => { const n = 9 + r.int(4), s = r.sign(), a = any(), by = r.range(0.42, 0.6) * s, two = r() < 0.5, k = r.pick(['pea', 'corn']); return swap(n, (i) => [0.2, two ? [thing(k, a + i * by), thing(k, a + i * by + Math.PI)] : [thing(k, a + i * by)]]); },
    odds: () => { const n = 2 + r.int(2) + (pace === 'spicy' ? 1 : 0), a = any(); return [[0, swap(n, (i) => thing(r.pick(ODD), a + i * TAU / n + r.range(-0.35, 0.35)))]]; },
    roll: () => { const n = 2 + r.int(2), a = any(), s = r.sign(), v = r.range(0.7, 1.25); return [[0, swap(n, (i) => thing('marble', a + i * TAU / n, { move: 'crawl', rate: s * v }))]]; },
    gum: () => { const a = any(); return [[0, [thing('gum', a), thing(r.pick(ODD), a + r.range(1.3, 2.2)), ...(r() < 0.5 ? [thing('gum', a + r.range(3.4, 4.6))] : [])]]]; },
    big: () => { const a = any(), n = 1 + r.int(2); return [[0, swap(n, (i) => thing(r() < 0.7 ? 'meat' : 'brick', a + i * Math.PI + r.range(-0.3, 0.3), { w: r.range(0.42, 0.6) }))]]; },
    zigzag: () => { const a = any(), n = 3 + r.int(2), w = r.range(1.1, 1.35); return swap(n, (i) => [0.5, [thing('bone', a + (i % 2 ? Math.PI : 0) + r.range(-0.25, 0.25), { w })]]); },
  };

  /* ---- one row after another */
  let was = new Uint8Array(CELLS).fill(1), last = 0, lastName = '', heartAt = zones[1].from + 6, flipAt = 12, group = 0;
  const reach = T.spin * 0.9, longest = (n) => n / reach + T.react + T.ease;
  function put(t, list, name, first) { const D0 = dist(t); for (const th of list) { th.id = ids++; th.t = t; th.D = D0; th.group = group; things.push(th); } was = safeCells(list); last = t; rows.push({ t, name, first, group }); }
  for (let z = 0; z < ZONES.length; z++) {
    if (z === 1) { stomach(); continue; } const Z = ZONES[z], names = [], from = zones[z].from + (z ? 2.2 : 2.6), end = zones[z].to - (z === ZONES.length - 1 ? 3 : 0.7); for (const n in Z.mix) for (let i = 0; i < Z.mix[n]; i++) names.push(n); let t = Math.max(from, last + 1.2);
    while (t < end) {
      let made = null, name = '';
      for (let go = 0; go < 24 && !made; go++) {
        name = go > 18 ? 'scatter' : r.pick(names); if (name === lastName && go < 8) continue; const list = PATTERNS[name](z), out = []; let w = was, tt = t, prev = last, good = true;
        for (let i = 0; i < list.length && good; i++) {
          const s = safeCells(list[i][1]); let when = i ? prev + list[i][0] : Math.max(tt, prev + P.gap * Z.tight * r.range(0.92, 1.12)); const n = need(w, s);
          if (!isFinite(n)) { good = false; break; } when = Math.max(when, prev + (i ? n / (T.spin * 0.8) + 0.05 : longest(n))); out.push([when, list[i][1]]); w = s; prev = when;
        }
        if (good && prev < end + 0.2) made = out; else if (good && go > 19) break;
      }
      if (!made) break; group++; const before = last, safeWas = was; made.forEach(([when, list], i) => put(when, list, name, !i)); lastName = name; t = last + 0.05;
      extras(before, safeWas, made[0][0], safeCells(made[0][1]));
    }
  }
  /* things to pick up: hearts and flips land with a row, where it does not hit; sweets come between two rows, on a way from one safe place to the next */
  function extras(t0, s0, t1, s1) {
    const mid = (s) => { const l = runs(s).filter((q) => q[1] * CELL > 0.3); if (!l.length) return -1; const [a, n] = r.pick(l), m = Math.ceil(0.13 / CELL); return (a + m + r.int(Math.max(1, n - 2 * m))) % CELLS; }, add = (kind, t, i) => pick(kind, t, i * CELL);
    if (t1 > heartAt) { const i = mid(s1); if (i >= 0) { add('heart', t1, i); heartAt = t1 + r.range(34, 46); return; } }
    if (t1 > flipAt) { const i = mid(s1); if (i >= 0) { add('flip', t1, i); flipAt = t1 + r.range(15, 22); return; } }
    if (t1 - t0 > 0.75 && r() < 0.42) { const a = mid(s0), b = mid(s1); if (a < 0 || b < 0) return; const turn = wrap((b - a) * CELL), span = Math.min(t1 - t0 - 0.36, Math.max(0.3, Math.abs(turn) / 3)); for (let i = 0; i < 3; i++) { const k = i / 2, j = Math.round((a * CELL + turn * k) / CELL + CELLS) % CELLS; add('sweet', t1 - 0.12 - span * (1 - k), j); } }
  }
  function pick(kind, t, a, acid) { things.push({ ...thing(kind, a), id: ids++, t, D: dist(t), group, ...(acid ? { acid: 1 } : {}) }); }
  /** the second stretch is another trade: a script, and a way through proved with everything that moves, lasts and shoves (stomach.js) */
  function stomach() {
    const mine = rows.length, half = CELLS / PN, course = { pool, mid, shove }, done = fillStomach({ r, pace, P, script, course, zone: zones[1], last, was: Uint8Array.from({ length: PN }, (_, c) => was[c * half]), add(t, list, name, first) { if (first) group++; put(t, list, name, first); } });
    was = Uint8Array.from({ length: CELLS }, (_, i) => done.was[Math.floor(i / half)]); last = done.last;
    treatStomach({ r, script, course, rows: rows.slice(mine), all: done.all, zone: zones[1], pick, due(t, got) { if (got === 'heart') heartAt = t + r.range(34, 46); else if (got) flipAt = t + r.range(15, 22); return t > heartAt ? 'heart' : t > flipAt ? 'flip' : ''; } });
  }
  things.sort((a, b) => a.t - b.t || a.id - b.id); things.forEach((th, i) => { th.i = i; });
  return { seed, pace, total, zones, things, rows, pools, burps, big: script.big, bigAt: script.bigAt, dist, speed, zoneAt, pool, mid, push, shove, length: dist(total), hurting: things.filter(hurts).length };
}
