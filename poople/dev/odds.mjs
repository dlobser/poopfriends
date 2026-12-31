// node dev/odds.mjs      makes js/game/odds.js again: numbers that take seconds to work out and never change unless the rules do. dev/game-test.mjs checks them.
import { writeFileSync } from 'node:fs';
import { best, reach, after } from '../js/game/policy.js';
import { rolls, judge, offerFor, settle } from '../js/game/rules.js';
/** the chance to be ahead by the end of ONE last turn, by how many lumps are needed to draw level (level counts half: a roll-off) */
export const last = (top = 160) => Array.from({ length: top + 1 }, (_, d) => reach(d).V[5][0]);
/** what a turn brings home when it is played for the best average: [the chance of 0 lumps, of 1, ..] */
export function turn(top = 160) {
  const B = best(), out = new Float64Array(top + 1); let now = new Map([[5 * 1000, 1]]);
  const put = (next, n, s, p) => { if (s >= top || !B.roll(s, n)) out[Math.min(top, s)] += p; else next.set(n * 1000 + s, (next.get(n * 1000 + s) || 0) + p); };
  for (let i = 0; i < 400 && now.size; i++) { const next = new Map(); for (const [k, q] of now) { if (q < 1e-9) { out[k % 1000] += q; continue; } const n = Math.floor(k / 1000), s = k % 1000; for (const [f, p] of rolls(n)) { const j = judge(f); if (!j.lumps) { out[0] += q * p; continue; } const o = offerFor(f, j, s), m = after(n, j); if (o && B.take(s, o, m)) for (const [g, r] of rolls(o.roll)) { const w = settle(o, g); if (w) put(next, 5, s + w, q * p * r); else out[0] += q * p * r; } else put(next, m, Math.max(0, s + (o ? o.sure : j.lumps)), q * p); } } now = next; }
  return [...out];
}
if ((process.argv[1] || '').endsWith('odds.mjs')) { const f = (l) => '[' + l.map((v) => +v.toFixed(5)).join(', ').replaceAll('0.', '.') + ']'; writeFileSync(new URL('../js/game/odds.js', import.meta.url), `// Made by dev/odds.mjs: do not edit. LAST[d]: the chance to get past somebody who is d lumps ahead in one last turn (level: half). TURN[k]: the chance that a turn\n// played for the best average brings home k lumps.\nexport const LAST = ${f(last())};\nexport const TURN = ${f(turn())};\n`); }
