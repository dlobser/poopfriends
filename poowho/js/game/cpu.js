// The computer player. It gets eyes.* (watch.js: what is on the screen), its own body, and what a player knows about himself. It never sees who is a player or
// who dealt what. It works out, for every other animal, how likely it is to be the other player, and walks over when it is sure enough.
import { TUNE as T } from '../core/catalog.js';
import { createOdd } from './odd.js';
import { inFront } from './body.js';

// notice: how many clouds it takes in; blur: how well it remembers who stood where; forget: how fast it all fades; mix: how often it loses track of somebody
// sure: how sure it has to be; gap: how much surer than of the next; patience: seconds between accusations; first: how long it only looks, from the start; greed: how often it saves up for a big one
const MIND = [null,
  { notice: 0.55, blur: 78, forget: 0.024, mix: 0.30, sure: 0.50, patience: 18, first: 28, greed: 0.35, near: false, wait: [2.0, 9], score: 0, odd: 0.2, seeBlush: 0.45, react: 1.3 },
  { notice: 0.72, blur: 64, forget: 0.018, mix: 0.22, sure: 0.60, patience: 11, first: 15, greed: 0.22, near: true, wait: [1.0, 8], score: 0.2, odd: 0.6, seeBlush: 0.85, react: 0.7 },
  { notice: 0.8, blur: 46, forget: 0.008, mix: 0.08, sure: 0.66, patience: 8, first: 5, greed: 0.15, near: true, wait: [0.5, 6], score: 0.6, odd: 1, seeBlush: 1, react: 0.35 }];
const HZ = 10, KEEP = 20;

export function createCpu({ level, p, id, brain, room, r }) {
  const M = MIND[level], n = T.crowd, L = new Float32Array(n), P = new Float32Array(n), hx = new Float32Array(n * KEEP), hy = new Float32Array(n * KEEP), odd = createOdd(n), K = new Float32Array(n), near = [];
  let tick = 0, at = 0, gas = 0, lastGas = 0, started = false, down = false, holdT = 0, dealT = 0, big = false, mine = [], cool = M.first * (1 + 0.6 * r()), target = -1, chase = 0, plan = 0, seenPhase = 'find', shown = 0, talk = [], blushing = -1, blushIn = 0, pointer = -1, leaveT = 0;
  const share = () => { let m = -1e9, s = 0; for (let i = 0; i < n; i++) if (P[i] >= 0 && L[i] > m) m = L[i]; for (let i = 0; i < n; i++) if (P[i] >= 0) { P[i] = Math.exp(L[i] - m); s += P[i]; } for (let i = 0; i < n; i++) if (P[i] >= 0) P[i] /= s; };
  P[id] = -1;
  const mind = { P, level, get target() { return target; },
    /** a cloud has shown: who was there when it was dealt? */
    smell(b, c) {
      if (!brain.order) brain.smell(b, c);
      const i = mine.findIndex((m) => Math.abs(m - (c.at - T.cloudDelay)) < 0.1); if (i >= 0) { mine.splice(i, 1); return; }      // my own
      if (r() > M.notice) return; talk.push({ at: c.at, x: c.x, y: c.y, was: (at - Math.round(T.cloudDelay * HZ) + KEEP * 4) % KEEP, used: false }); if (talk.length > 8) talk.shift(); blame(talk[talk.length - 1], 1, T.decoys / (n - 2));
    },
    step(dt, eyes, b, B, I) {
      odd.step(dt, eyes.seen); I.dir = -1; I.hold = false;
      tick -= dt; if (tick <= 0) { tick += 1 / HZ; at = (at + 1) % KEEP; for (const s of eyes.seen) { hx[at * n + s.id] = s.x; hy[at * n + s.id] = s.y; } muse(eyes); }
      if (eyes.phase === 'run') {
        if (!started || eyes.gasT > lastGas + 1) { started = true; gas = Math.min(T.gasMost, gas + 1); if (dealT <= 0) { big = T.gasMost > 1 && (gas > 1 ? r() < 0.6 : r() < M.greed); dealT = r.range(M.wait[0], M.wait[1]); } } lastGas = eyes.gasT;
        deal(dt, eyes, b, I); hunt(dt, eyes, b, I);
      }
      if (I.dir < 0) I.dir = brain.think(b, B, dt);
      if (b.blushT > 0) I.dir = -1;
    } };
  function blame(c, rp, rc) {
    let S = 0; const s2 = 2 * (M.blur * M.blur + T.scatter * T.scatter); for (let i = 0; i < n; i++) { if (P[i] < 0) continue; const dx = hx[c.was * n + i] - c.x, dy = hy[c.was * n + i] - c.y; K[i] = Math.exp(-(dx * dx + dy * dy) / s2) + 1e-4; S += K[i]; }
    for (let i = 0; i < n; i++) if (P[i] >= 0) L[i] += Math.log(rp * K[i] + rc * (S - K[i]) + 0.02); share();
  }
  function muse(eyes) {
    const f = Math.exp(-M.forget / HZ); let top = 0;
    for (let i = 0; i < n; i++) { if (P[i] < 0) continue; const s = eyes.seen[i]; if (!s.there) { P[i] = -1; L[i] = -1e3; if (target === i) target = -1; continue; } L[i] *= f; const o = Math.min(1.5, odd.now(i)); if (o > 0) L[i] += o * M.odd * 1.6 / HZ;
      if (s.pose === 'point' && pointer !== i) { pointer = i; }      // everybody sees who points
      if (s.pose === 'blush' && blushing !== i) { blushing = i; if (r() < M.seeBlush) blushIn = M.react; } }
    if (blushIn > 0) { blushIn -= 1 / HZ; if (blushIn <= 0) L[blushing] += 6; }
    // two who stand close together are easily taken for each other
    if (r() < M.mix / HZ) { const i = r.int(n); if (P[i] >= 0) for (let j = 0; j < n; j++) if (j !== i && P[j] >= 0 && Math.hypot(eyes.seen[i].x - eyes.seen[j].x, eyes.seen[i].y - eyes.seen[j].y) < 70) { const t = L[i]; L[i] = L[j]; L[j] = t; break; } }
    if (eyes.shown[1 - p] > shown) { shown = eyes.shown[1 - p]; if (r() < M.score) { let c = null, k = 0; for (const t of talk) if (!t.used && eyes.time - t.at >= T.tellMin - 0.1 && eyes.time - t.at <= T.tellMax + 0.1) { c = t; k++; } if (k === 1 && eyes.time - c.at < KEEP / HZ + 90) { c.used = true; if (c.who) for (const [i, w] of c.who) if (P[i] >= 0) L[i] += w; } } }
    // what the score may later confirm: who was nearest to each cloud, kept while the positions are still in mind
    for (const t of talk) if (!t.who) { t.who = []; for (let i = 0; i < n; i++) if (P[i] >= 0) { const d = Math.hypot(hx[t.was * n + i] - t.x, hy[t.was * n + i] - t.y); if (d < M.blur * 2 + 40) t.who.push([i, 1.8 * Math.exp(-((d / (M.blur + T.scatter)) ** 2))]); } }
    share();
  }
  function deal(dt, eyes, b, I) {
    if (leaveT > 0) { leaveT -= dt; if (leaveT <= 0 && brain.mode === 'stay') brain.left = 0; }
    if (gas <= 0 || b.blushT > 0) { holdT = 0; down = false; return; }
    // the press itself lets it go (the round deals on the same step): that is the moment to remember as mine
    if (holdT > 0) { I.hold = true; holdT -= dt; if (!down) { down = true; mine.push(eyes.time); gas--; dealT = gas > 0 ? r.range(1.5, 6) : 0; if (brain.mode === 'stay') leaveT = r.range(0.2, 1.4); } if (holdT <= 0) down = false; return; }
    down = false; dealT -= dt; if (dealT > 0) return;
    let close = 0; for (const s of eyes.seen) if (s.id !== id && s.there && Math.hypot(s.x - b.x, s.y - b.y) < 110) close++;
    if ((M.near ? close >= 2 : close === 0) || dealT < -5) holdT = r.range(0.08, 0.3);
  }
  function hunt(dt, eyes, b, I) {
    cool -= dt; if (cool > 0 || b.blushT > 0) return;
    if (target < 0) {
      let best = -1, bp = 0; for (let i = 0; i < n; i++) if (P[i] > bp) { bp = P[i]; best = i; }
      const rush = eyes.left < 15 && eyes.shown[1 - p] > eyes.shown[p] ? 0.6 : eyes.shown[1 - p] >= T.need - 1 ? 0.7 : 1;
      if (best < 0 || bp < M.sure * rush) return; target = best; chase = 11; plan = 0;
    }
    const t = eyes.seen[target]; chase -= dt; if (chase <= 0 || !t.there || P[target] < M.sure * 0.4) { target = -1; cool = 2; brain.stay(1); return; }
    const d = Math.hypot(t.x - b.x, t.y - b.y);
    if (d < T.reach - 8) {
      brain.stay(2); const o = inFront(b, eyes.seen); if (o && o.id === target) { I.accuse = true; cool = M.patience * r.range(0.8, 1.4); L[target] -= 3; target = -1; share(); return; }
      I.dir = (Math.round(Math.atan2(t.y - b.y, t.x - b.x) / (Math.PI / 4)) + 8) % 8; if (o && d > 56 && ((chase * 2) | 0) % 2) I.dir = (I.dir + 1) % 8; return;
    }
    plan -= dt; if (plan <= 0 || brain.mode !== 'go') { plan = r.range(0.4, 0.8); const a = Math.atan2(b.y - t.y, b.x - t.x); if (!brain.go(b, t.x + Math.cos(a) * 58, t.y + Math.sin(a) * 58, { stop: 12, order: true })) brain.go(b, t.x, t.y, { stop: 50, order: true }); }
  }
  return mind;
}
