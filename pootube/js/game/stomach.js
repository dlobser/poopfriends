// The stomach (CONTRACT.md, Round 2): not lots drawn from a hat like the other stretches but a visit with a shape. A calm way in; a first pool that sloshes;
// one big thing in the middle (the flood or the big squeeze, by the seed); the busy half, with a burp at each end of it; the valve. Pure: no DOM.
//   plan it:  layStomach(r, zone, pace) -> { pools, burps, big, acts, milk }      then fill it: fillStomach({ ... }) puts the rows in
// What is in it is known before GO like everything else, and is proved passable by plan.js: from ANY place somebody can be alive in when a lot lands, going at
// 0.8 of the ordinary speed after TUNE.react, there is a way through the next one, the pool, what lasts and the burps together.
import { TUNE as T, TAU, wrap, THINGS } from '../core/catalog.js';
import { createPlanner, PN, DU, PC } from './plan.js';

const q20 = (t) => Math.round(t * 20) / 20, S = (k) => k * k * (3 - 2 * k), clamp = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
export const BURP = { len: 0.4, rate: 2.4 };      // everybody goes about a radian round
const BEAT = { gentle: 1.15, regular: 0.9, spicy: 0.75 };

/** pools: [begins, up, starts to go, gone, half the rim it covers, how far it sloshes to a side, seconds a slosh, which side first, what it is] */
export function layStomach(r, z, pace) {
  const L = z.to - z.from, at = (f) => q20(z.from + L * f), hot = pace === 'spicy' ? 1.1 : pace === 'gentle' ? 0.9 : 1, big = r() < 0.5 ? 'flood' : 'squeeze', side = r.sign();
  const pools = [[at(0.13), at(0.13) + 1.8, at(0.32), at(0.32) + 1.6, r.range(0.55, 0.7) * hot, 0.42 * hot, 3.6, side, 'pool']];
  if (big === 'flood') pools.push([at(0.40), at(0.40) + 2.2, at(0.58), at(0.58) + 1.8, 1.36, 0.72 * hot, 3.7, -side, 'flood']);
  pools.push([at(0.70), at(0.70) + 1.6, at(0.85), at(0.85) + 1.5, r.range(0.7, 0.86) * hot, 0.55 * hot, 3.4, side, 'pool']);
  const burps = [at(0.66), at(0.80)].map((t) => ({ t, dir: r.sign() })), milk = q20((big === 'flood' ? pools[1][0] : pools[pools.length - 1][0]) + 0.6);
  return { pools, burps, big, bigAt: at(0.385), valve: at(1) - 0.9, milk, acts: [[at(0.12), ['flotsam', 'scatter'], 1.25, 1], [at(0.38), ['drop', 'bubbles', 'string', 'crawl', 'drop'], 1, 0], [at(0.65), big === 'flood' ? ['peas', 'bubble', 'peas', 'drip'] : ['churn'], 0.85, 0], [at(1) - 2.0, ['jet', 'wave', 'tablet', 'bubbles', 'folds', 'jet', 'drop', 'string', 'cross'], 0.88, 3]] };
}
export function poolOf(pools) {
  const of = (t) => { for (const q of pools) if (t > q[0] && t < q[3]) return q; return null; };
  return { pool: (t) => { const q = of(t); return q ? q[4] * (t < q[1] ? S((t - q[0]) / (q[1] - q[0])) : t > q[2] ? S((q[3] - t) / (q[3] - q[2])) : 1) : 0; }, mid: (t) => { const q = of(t); return q ? q[7] * q[5] * Math.sin((t - q[0]) / q[6] * TAU) * S(clamp((t - q[0]) / (q[1] - q[0]))) : 0; } };
}
/** how far the burps take everybody between two moments */
export const shoveOf = (burps) => (t, u) => { let s = 0; for (const b of burps) s += b.dir * BURP.rate * Math.max(0, Math.min(u, b.t + BURP.len) - Math.max(t, b.t)); return s; };
export const pushOf = (burps) => (t) => { for (const b of burps) if (t >= b.t && t < b.t + BURP.len) return b.dir * BURP.rate; return 0; };

/** course: { pool, mid, shove }; add(t, things, name, first) puts a row in; was: where people may be when it begins (PN places), last: when */
export function fillStomach({ r, pace, P, script, course, add, zone, was, last }) {
  const plan = createPlanner(course, 0.8, 0.2), far = createPlanner(course, 0.8, 0.2), any = () => r.range(0, TAU), thing = (kind, a, o) => ({ kind, fam: THINGS[kind].fam, a: wrap(a), w: THINGS[kind].w || 0, ...(THINGS[kind].last ? { last: THINGS[kind].last } : {}), ...o }), rows = (n, f) => Array.from({ length: n }, (_, i) => f(i));
  const beat = BEAT[pace], FOOD = ['pea', 'corn', 'sprout', 'meat'], ODD = ['coin', 'marble', 'brick', 'molar', 'button'], all = [], hard = pace === 'spicy' ? 1 : 0; let seat = r.sign();
  /** a place in the open, not in the pool */
  const open = (t) => { const w = course.pool(t); return w > 0.02 ? wrap(course.mid(t) + Math.PI + r.range(-1, 1) * (Math.PI - w - 0.35)) : any(); };
  const fold = (w) => { seat = -seat; return thing('fold', seat * Math.PI / 2 + r.range(-0.2, 0.2), { w: w * r.range(0.95, 1.05) }); };
  const CARDS = {
    scatter: () => { const n = 2 + hard, a = any(); return [[0, rows(n, (i) => thing(r.pick(FOOD), a + i * TAU / n + r.range(-0.4, 0.4)))]]; },
    flotsam: (t) => { const n = 2 + r.int(2), a = open(t); return [[0, rows(n, (i) => thing(r.pick(ODD), a + i * TAU / n + r.range(-0.3, 0.3)))]]; },
    cross: () => { const a = any(); return [[0, rows(4, (i) => thing(i & 1 ? 'molar' : 'sprout', a + i * TAU / 4))]]; },
    crawl: (t) => [[0, [thing('worm', open(t), { move: 'crawl', rate: r.sign() * r.range(0.6, 1) }), thing(r.pick(ODD), open(t))]]],
    peas: (t) => [[0, rows(1 + (r() < 0.6 ? 1 : 0), (i) => thing(r.pick(['pea', 'corn', 'molar', 'marble']), open(t) + i * 0.9))]],
    drip: (t) => [[0, [thing('fold', course.mid(t) + r.sign() * 2.0, { w: 0.62 })]]],
    // a mouthful comes down from above, and where it lands acid flies out to both sides
    drop: (t) => { const w = course.pool(t), a = (w > 0.02 ? course.mid(t) : 0) + r.range(-1, 1) * (0.35 + 0.5 * w + (w > 0.02 ? 0 : 0.7)), by = Math.max(0.85, w + 0.35), s = 0.4; return [[0, [thing(r.pick(['meat', 'sprout']), a, { w: 0.32, fall: 1 })]], [s, [-1, 1].flatMap((e) => [thing('spray', a + e * by, { from: e * by }), ...(hard || r() < 0.5 ? [thing('spray', a + e * (by + 0.75), { from: e * (by + 0.75) })] : [])])]]; },
    bubble: (t) => [[0, [thing('bubble', course.mid(t) + r.sign() * (course.pool(t) + 0.3))]]],
    // they swell on the wall one after another, and go off in the same order
    bubbles: (t) => { const n = course.pool(t) > 0.02 ? 3 : 3 + hard, a = open(t), by = r.range(0.75, 1) * r.sign(), g = pace === 'gentle' ? 0.4 : 0.3; return rows(n, (i) => [i ? g : 0, [thing('bubble', a + i * by)]]); },
    jet: () => { const a = any(); return [[0, [thing('jet', a), thing('jet', a + Math.PI, { back: 1 })]]]; },
    tablet: (t) => { const a = open(t); return [[0, [thing('tablet', a), ...(r() < 0.6 ? [thing(r.pick(ODD), a + r.range(1.6, 4.6))] : [])]]]; },
    string: (t) => { const a = open(t), w = r.range(0.55, 0.8); return [[0, [thing('string', a, { w }), thing(r.pick(ODD), a + r.sign() * (w + r.range(0.8, 1.5)))]]]; },
    wave: () => { const a = any(), s = r.sign(), g = pace === 'gentle' ? 0.2 : 0.15, n = 8; return rows(n, (i) => [i ? g : 0, [thing('wave', a + s * i * 0.42, { last: g, s })]]); },
    folds: () => rows(3, (i) => [i ? beat : 0, [fold(1.12)]]),
    churn: () => rows(5, (i) => [i ? q20(beat * (i > 2 ? 0.88 : 1)) : 0, [fold(1.22)]]).concat([[q20(beat * 1.35), [thing('squeeze', any(), { w: Math.PI - P.hole * 1.05 })]]]),
    valve: () => [[0, [thing('squeeze', Math.PI, { w: Math.PI - P.hole * 1.05, valve: 1 })]]],
  };
  const near = (t) => all.filter((th) => th.t + (th.last ? th.last + 0.2 : 0) > t - 0.01);

  /** can everybody who is alive now get through this lot? */
  function fair(list) {
    for (const [t] of list) for (const b of script.burps) if (t > b.t - 0.06 && t < b.t + BURP.len + (list[0][1][0].w > 0.6 ? 0.45 : 0.14)) return false; // nothing lands while everybody is being blown about
    const end = list[list.length - 1][0], steps = Math.round((end - last) / DU) + 20, old = near(last), all2 = old.concat(...list.map((l) => l[1])), k0 = Math.ceil((T.react + T.ease) / DU);
    far.lay(last, steps, old, 0, 2).solve(); plan.lay(last, steps, all2, 0, 2).solve(); for (const [t] of list) if (plan.widest(plan.live[Math.round((t - last) / DU)]) < 0.5) return false;
    for (let c = 0; c < PN; c++) if (was[c] && far.live[0][c]) { // whoever stood where the pool was coming anyway had that in front of them already
      let x = c, k = 0; while (k < k0 && plan.dry[k][Math.round(x + PN) % PN]) { x += course.shove(last + k * DU, last + k * DU + DU) / PC; k++; } x = ((Math.round(x) % PN) + PN) % PN;
      if (k === k0 && far.live[k0][x] ? !plan.live[k0][x] : !plan.live[0][c]) return false; } // nobody stands still for what they were already getting out of the way of
    return true;
  }
  /** a card, at t or a little later. card: a name. Puts it in and says yes, or no */
  function play(name, t, wait = 1.2, by = 1e9) {
    for (let go = 0; go < 14; go++) {
      const t0 = q20(Math.max(t, last + 0.3) + wait * (go / 14)), made = CARDS[name](t0); let u = t0; const list = made.map(([d, l], i) => { u = q20(i ? u + d : u); for (const th of l) { th.t = u; if (THINGS[th.kind].rim) th.lead = u - t0; } return [u, l]; }); if (u > by || !fair(list)) continue;
      list.forEach(([w, l], i) => { add(w, l, name, !i); all.push(...l); }); const L = q20(list[list.length - 1][0]), k = Math.round((L - last) / DU); was = plan.live[k].slice(); last = L; return true;
    }
    return false;
  }
  last = q20(last + 0.02); let t = Math.max(zone.from + 1.7, last + 1);
  for (const [end, deck, tight, first] of script.acts) { // first: so many of the deck come before the rest, whatever happens
    let hand = [...r.shuffle(deck.slice(0, first)), ...r.shuffle(deck.slice(first))], bored = 0; t = Math.max(t, last + P.gap * tight * 0.8);
    while (t < end - 0.3 && bored < 8) {
      if (!hand.length) hand = deck[0] === 'churn' ? ['folds'] : r.shuffle(deck.slice()); const long = deck[0] === 'churn' && hand[0] === 'folds' && t > end - beat * 2.6; if (long) break; let did = false;
      for (let i = 0; i < hand.length && !did; i++) if (play(hand[i], t, 1.2, deck[0] === 'churn' ? 1e9 : end + 0.2)) { hand.splice(i, 1); did = true; }
      if (did) { t = last + P.gap * tight * r.range(0.92, 1.1); bored = 0; } else { t += 0.4; bored++; }
    }
  }
  let v = script.valve; while (!play('valve', v, 0) && v < zone.to - 0.35) v = q20(v + 0.1);
  return { was, last, all };
}

/** what there is to pick up in it, once the rows stand: sweets on a way that can be gone, the milk, and sweets IN the pool for whoever has drunk it */
export function treatStomach({ r, script, course, rows, all, zone, pick, due }) {
  const plan = createPlanner(course), deep = (l, c, k = 3) => { for (let i = -k; i <= k; i++) if (!l[(c + i + PN) % PN]) return false; return true; };
  const look = (t0, t1) => plan.lay(t0, Math.round((t1 - t0) / DU) + 12, all.filter((th) => th.t + (th.last || 0) > t0 - 0.01 && th.t < t1 + 1)).solve(), place = (l, by) => { const s = []; for (let c = 0; c < PN; c++) if (deep(l, c)) s.push(c); if (!s.length) return -1; if (by == null) return r.pick(s); return s.reduce((a, b) => (Math.abs(wrap((b - by) * PC)) < Math.abs(wrap((a - by) * PC)) ? b : a)); };
  { const t = script.milk, c = (look(t, t + 1), place(plan.live[0], plan.cell(course.mid(t) + Math.PI))); if (c >= 0) pick('milk', t, plan.at(c)); for (let i = 0; i < 7; i++) { const u = t + 1.5 + i * 0.4; if (course.pool(u) > 0.4) pick('sweet', u, course.mid(u) + 0.3 * Math.sin(i * 1.7), 1); } }
  for (let i = 0; i < rows.length; i++) {
    const t0 = i ? rows[i - 1].t : zone.from + 0.4, t1 = rows[i].t, kind = due(t1); if (kind) { const c = (look(t1, t1 + 0.5), place(plan.live[0])); if (c >= 0) { pick(kind, t1, plan.at(c)); due(t1, kind); } }
    if (t1 - t0 < 0.65 || r() > 0.62) continue; look(t0, t1); let c = null; const g = r.sign() * 3; for (let j = 0; j < 3; j++) { const k = Math.round((t1 - t0 - 0.3) * (0.35 + 0.32 * j) / DU) + 3; c = place(plan.live[Math.min(k, plan.steps)], c == null ? null : c + g); if (c < 0) break; pick('sweet', t0 + k * DU, plan.at(c)); }
  }
}
