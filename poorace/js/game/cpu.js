// The Runs: the computer. A little before every half-beat it looks at what it can see of its own floor (`see` beats), finds the cheapest way
// through, and presses for that half-beat through the same press() as a person, early or late by its own human error. What it does not
// notice it runs into. All its luck comes from its own seed, so a race replays exactly.
import { THINGS } from '../core/catalog.js';
import { CPU, TUNE as T } from './tune.js';
import { seeded, rand, normal } from './rng.js';
import { press, dropSpot } from './play.js';
import { covers, endOf } from './chart.js';

const LEAD = 0.3;                                // beats before a half-beat at which it makes up its mind
const KEY = [null, 'up', 'down', 'jump'];
export function newMind(level, seed, p) {        // level 1..3, or a table like the ones in CPU (the tests' "people")
  const K = typeof level === 'object' ? { ...CPU[2], band: 0, chase: 0, ...level } : CPU[Math.max(1, Math.min(3, level | 0))];
  return { K, rng: seeded(seed, 41 + p, typeof level === 'object' ? 9 : level), slot: 0, plan: [], blind: new Map(), full: 0 };
}
const V = new Float64Array(6), W = new Float64Array(6), cell = new Uint8Array(60), sweet = new Uint8Array(60);

export function think(M, p) {
  const m = M.B[p].mind, r = M.runners[p], b = M.beat;
  while (m.plan.length && m.plan[0].b <= b + 1e-9) { const a = m.plan.shift(); press(M, p, a.key, a.b * M.spb); }
  if (b < m.slot / 2 - LEAD) return;
  const s = m.slot / 2; m.slot = Math.max(m.slot + 1, Math.ceil((b + LEAD) * 2 - 1e-6));
  if (s < b - 0.05 || M.state.phase !== 'run') return;
  decide(M, p, m, r, s);
}
function decide(M, p, m, r, s) {
  const { K } = m, q = M.B[p], o = M.runners[1 - p], S = M.state, gap = S.leader === p ? S.gap : -S.gap;
  const slack = gap > 2 ? 1 + K.band * Math.min(8, gap - 2) : gap < -1 ? Math.max(K.floor || 0.4, 1 + (K.chase == null ? K.band * 0.3 : K.chase) * Math.max(-6, gap + 1)) : 1;      // a leader looks round; somebody behind tries harder
  const say = (key) => { const at = s + normal(m.rng) * K.out * Math.min(1.6, Math.max(0.8, slack)) / M.spb; m.plan.push({ key, b: Math.max(M.beat + 0.02, at) }); m.plan.sort((x, y) => x.b - y.b); };
  if (q.hold && q.hold.until > s + 0.01) return;
  // what it sees: cells from the half-beat after s on
  const here = q.glide ? q.glide.b0 + q.glide.n + q.off + q.glide.n : s + q.off, start = Math.round((q.glide ? here : s + q.off) * 2), n = Math.max(2, Math.round(K.see * 2));
  if (q.glide && q.glide.b0 + q.glide.n > s + 0.6) return;
  cell.fill(0); sweet.fill(0); let busy = 0;
  const L = M.things[p], J = q.jets.length;
  for (let i = q.head - J; i < L.length; i++) {      // the jets they are beside first, then what is ahead
    const t = i < q.head ? q.jets[i - q.head + J] : L[i], H = THINGS[t.kind], k = Math.round(t.beat * 2) - start - 1, k1 = Math.min(n - 1, Math.round(endOf(t) * 2) - start - 1); if (k >= n) break;
    // what flies in is near enough to be seen only later, what comes from behind when its sign is up
    if (k1 < 0 || t.state !== 'there' || (t.beat - r.pos) * (H.rate > 1 ? H.rate : 1) > K.see + 0.8 || (H.warn && t.beat - r.pos > H.warn)) continue;
    if (t.kind === 'snack') { if (k >= 0) sweet[k * 3 + t.lane] = 1; continue; }
    if (t.born !== undefined && (M.beat - t.born) * M.spb < K.react) continue;
    const at = t.by >= 0 ? -t.id : t.beat; let u = m.blind.get(at); if (u === undefined) m.blind.set(at, (u = rand(m.rng) * (t.by < 0 ? 1 : K.duck ? K.blind / K.duck : 0.5)));      // what stands side by side is seen together
    if (u < (t.kind === 'wall' ? K.wall : K.blind) * slack * (H.rate ? K.quick * Math.abs(H.rate) : t.kind === 'jet' ? K.quick : 1) && !(t.kind === 'jet' && r.pos > t.beat + 0.3)) continue;      // a jet right beside them nobody misses
    if (k < 8) busy++;
    for (let j = Math.max(0, k); j <= k1; j++) for (let l = 0; l < 3; l++) if (t.lane < 0 || t.lane === l) cell[j * 3 + l] = Math.max(cell[j * 3 + l], H.jump ? 1 : 2);
  }
  // the boost
  if (r.gut >= 1 && !q.glide) {
    m.full++; const left = M.length - r.pos;
    if (K.save ? busy >= 4 || m.full > K.save || left < 10 || gap < -5 : rand(m.rng) < K.boost || (left < 6 && rand(m.rng) < 0.5)) { m.full = 0; say('boost'); return; }
  } else m.full = 0;
  // the cheapest way through: states lane + 3 * (in the air); from the far end of what it sees back to now
  V.fill(0); let best = 0;
  for (let k = n - 1; k >= 0; k--) {
    const safe = (start + 1 + k) / 2 - q.off - (q.glide ? q.glide.n : 0) < q.safeTo - 1e-6 || (q.glide && k < 2);
    for (let l = 0; l < 3; l++) for (let air = 0; air < 2; air++) {
      let low = 1e9, pick = 0;
      for (let a = 0; a < (air ? 1 : 4); a++) {
        const to = a === 1 ? l - 1 : a === 2 ? l + 1 : l; if (to < 0 || to > 2) continue;
        const c = cell[k * 3 + to]; let cost = a === 0 ? 0 : a === 3 ? 0.3 : 0.2 + k * 0.004;
        if (c && !safe && !(c === 1 && a === 3)) cost += 10;
        if (sweet[k * 3 + to]) cost -= K.greed;
        cost += V[to + (a === 3 ? 3 : 0)]; if (cost < low - 1e-9) { low = cost; pick = a; }
      }
      W[l + 3 * air] = low; if (k === 0 && l === r.to && air === (r.air && q.landAt > s + 0.05 && s - q.jumpAt < T.rejump ? 1 : 0)) best = pick;
    }
    V.set(W);
  }
  if (best) say(KEY[best]); else if (!M.solo && r.gut >= T.dropCost && rand(m.rng) < K.drop && (!K.aim || hurts(M, p, r, o, gap))) say('drop');
}
/** Is a poo thrown now worth it? When there is little room to get out of its way, or they are busy with something else, or they are well ahead; not when a boost is close. */
function hurts(M, p, r, o, gap) {
  if (r.gut > 0.8 && gap < 4) return false;
  const at = dropSpot(M, p); if (!at) return false; let shut = 0, busy = 0;
  for (const t of M.things[1 - p]) if (t.state === 'there' && t.kind !== 'snack') { if (covers(t, at.beat, -1) && t.lane !== at.lane) shut++; const d = at.beat - t.beat; if (d > 0 && d <= 1.5 && covers(t, t.beat, at.lane)) busy++; }
  return shut > 0 || busy > 0 || at.lane === 1 && gap < -3;
}
