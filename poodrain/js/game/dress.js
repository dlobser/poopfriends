// Round the Bend, the rules: what lies in the pipes and where. Things come closer together the deeper the drain, solid ones only where the
// pipe has run fairly straight for a moment (they can be seen coming), nothing on or under a bridge or where a fork opens or closes.
import { TUNE, ZONES, THINGS } from './tune.js';
import { makeThing, solidAt, dealLook, lerp } from './things.js';

const STRAIGHT = 1 / 240;
export function dress(L, rng) {
  const { segs, length } = L, things = [], count = {}, big = length > 21000 ? 1 : 0, most = { roll: 2 + big, clog: 2 + big, flush: 2 + big, bubble: 2 + big, chili: 2 + big, prune: 2 + big, jet: 2 + big, slime: 3 + big }, taken = segs.map(() => []);
  let lastSide = rng.sign(), run = 0;
  const flip = () => { const s = rng() < 0.72 || run > 1 ? -lastSide : lastSide; run = s === lastSide ? run + 1 : 0; lastSide = s; return s; };
  const put = (th) => { if (!th) return false; th.id = things.length; things.push(th); count[th.kind] = (count[th.kind] || 0) + 1; taken[th.seg].push(th.kind === 'valve' ? -th.i : th.i); return true; };
  const gapAt = (s) => TUNE.r * lerp(5, 3.7, Math.min(1, s / length)) * rng.range(1, 1.2);
  const free = (g, i, pad) => {
    if (g.bridge || i < 10 || i > g.n - 11 || g.s0 + (g.s1 - g.s0) * i / (g.n - 1) < TUNE.quiet) return false;
    if (g.next.length > 1 && i > g.n - 20) return false; if (g.prev.length > 1 && i < 18) return false; if (!g.next.length && i > g.n - 34) return false;
    if (g.twin >= 0 && (i < g.part + 9 || i > g.meet - 9)) return false;
    for (const u of g.under) if (i > u[0] - 5 && i < u[1] + 5) return false;
    for (const j of taken[g.id]) if (Math.abs(i - Math.abs(j)) < pad + (j < 0 ? 8 : 0)) return false;      // (below 0: a valve, which needs more room about it)
    return true;
  };
  const straightish = (g, i) => { for (let j = Math.max(0, i - 13); j <= Math.min(g.n - 1, i + 5); j++) if (Math.abs(g.k[j]) > STRAIGHT) return false; return true; };
  const fits = (kind, w) => (w < 53 && THINGS[kind].solid ? false : kind === 'berg' ? w > 86 : kind === 'duck' ? w > 74 : kind === 'fish' ? w > 60 : kind !== 'valve');
  const choose = (zone, cls, w) => {      // the zone's own list, most likely first, rather those not seen much yet
    let best = null, bs = -1; ZONES[zone].things.forEach((k, r) => { const T = THINGS[k], c = T.solid ? 'solid' : T.soft ? 'soft' : 'pick'; if (c !== cls || !fits(k, w) || (most[k] && (count[k] || 0) >= most[k])) return; const v = (0.4 + rng()) / (1 + r * 0.12) / (1 + 0.8 * (count[k] || 0)); if (v > bs) { bs = v; best = k; } }); return best;
  };
  const add = (g, i, cls) => {
    let kind;
    const w = g.w[i], s = g.s0 + (g.s1 - g.s0) * i / (g.n - 1); kind = choose(g.zone, cls, w); if (!kind) return false;
    if (cls === 'solid') {
      const th = solidAt(0, kind, g, i, flip(), gapAt(s), rng); if (!th) return false;
      if (kind === 'fish') for (let j = i; j >= i - th.span; j -= 4) if (!free(g, j, 17) || g.w[Math.max(0, j)] < 62 || Math.abs(g.k[Math.max(0, j)]) > 1 / 190) return false;      // the whole of its beat is its own
      if (!put(th)) return false; if (kind === 'fish') for (let j = i - 10; j >= i - th.span; j -= 10) taken[g.id].push(j); return true;
    }
    if (kind === 'jet') return put(makeThing(0, kind, g, i, rng.sign(), { len: 2 * w }));
    if (kind === 'slime') return put(makeThing(0, kind, g, i, rng.sign() * rng.range(0.1, 0.45) * w));
    return put(makeThing(0, kind, g, i, rng.sign() * rng.range(0.15, 1) * Math.max(0, w - 34)));
  };
  for (const q of L.spots) {
    const g = segs[q.seg]; let i = q.i; if (!free(g, i, 14)) continue;
    if (q.kind === 'valve') put(solidAt(0, 'valve', g, i, q.sgn, 0, rng));
    else if (q.kind === 'prize') add(g, i, 'pick');
    else { const k = g.zone === 4 ? rng.pick(['berg', 'duck', 'berg', 'root']) : rng.pick(['root', 'hair', 'root', 'hair']); put(solidAt(0, k, g, i, q.sgn, gapAt(g.s0), rng)); }
  }
  let at = TUNE.quiet + rng.range(40, 200), due = 0;
  const roll = () => { due++; const u = rng(); return due % 4 === 3 || u < 0.08 ? 'pick' : u < 0.27 ? 'soft' : 'solid'; };
  let cls = roll(), miss = 0;
  for (const g of segs) {
    const arm = g.twin >= 0;
    if (arm) {      // one arm is short and has something nasty in it, the other is long and has something nice
      const want = g.tight ? (rng() < 0.75 ? 'solid' : 'soft') : rng() < 0.75 ? 'pick' : 'solid', from = g.part + 9, span = g.meet - 9 - from; let i = from + Math.round(span * rng.range(0.3, 0.6));
      for (let c = 0, tries = 0; c < span * 2; c++, i++) { if (i > g.meet - 10) i = from; const cl = c < span ? want : 'soft'; if (free(g, i, 14) && (cl !== 'solid' || straightish(g, i)) && tries++ < 20 && add(g, i, cl)) break; }
      at = Math.max(at, g.s1 + rng.range(120, 260)); continue;
    }
    for (let i = 0; i < g.n; i++) {
      const s = g.s0 + i * TUNE.ds; if (s < at) continue; const d = s / length, pad = Math.round(lerp(31, 24, d));
      if (!free(g, i, pad) || (cls === 'solid' && !straightish(g, i))) continue;
      if (add(g, i, cls)) { at = s + lerp(430, 250, d) * rng.range(0.8, 1.2); cls = roll(); miss = 0; }
      else if (++miss > 12) { miss = 0; cls = 'soft'; } else i++;
    }
  }
  return things;
}
