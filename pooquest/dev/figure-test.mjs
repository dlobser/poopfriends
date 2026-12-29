// node dev/figure-test.mjs   the figure's numbers, without a picture: everybody's height, every pose of the catalog sound for everybody, `fat`.
// It prints TOP for js/figure/cast.js as well: change somebody's proportions and copy the new line there.
import { ANIMAL_IDS, POSES, PLAYER } from '../js/core/catalog.js';
import { createLumps, STRIDE as W, qrot } from '../js/figure/lumps.js';
import { recall, sculpt, memory, dims } from '../js/figure/figure.js';
import { TOP, TALL } from '../js/figure/cast.js';
import { POSES as MINE } from '../js/figure/poses.js';
let bad = 0; const ok = (c, what) => { if (!c) { bad++; console.error('FAILED', what); } };
const k = createLumps();
/** act a pose out for `secs`; see(r, sculpted, i) every frame */
function act(id, pose, secs, e, see) { const m = memory(id), f = { id, x: 0, y: 0, face: 1, turn: 0, scale: 1, pose, poseT: 0, ...e }, dt = 1 / 60; for (let i = 0; i < secs * 60; i++) { f.poseT = i * dt; const r = recall(m, f, 0, i * dt, i ? dt : 0, !i); see(r, sculpt(k, id, r, i * dt), i); } }
/** how high the hood itself comes out in the picture, model units */
function hood(id) {
  const D = dims(id); let top = -1e9;
  for (let i = 0; i < k.n; i++) { const d = k.data.subarray(i * W, i * W + W), t = d[3]; if (t > 1 || d[17] > 0.5 || Math.abs(d[8] / D.hr - 1) > 0.05) continue;      // the ball (or the wombat's box) as wide as the head
    const q = [-d[4], -d[5], -d[6], d[7]], w = d[11], a = [0, 1, 2].map((j) => qrot(q, +(j === 0), +(j === 1), +(j === 2))[1] * (d[8 + j] - (t ? w : 0))); top = Math.max(top, d[1] + (t ? Math.abs(a[0]) + Math.abs(a[1]) + Math.abs(a[2]) + w : Math.hypot(...a))); }
  return top;
}
const mean = (id, e) => { let s = 0, n = 0; act(id, 'idle', 7, e, (r, x, i) => { if (i > 60) { s += hood(id); n++; } }); return s / n; };
const tops = {}; for (const id of ANIMAL_IDS) { tops[id] = +mean(id, {}).toFixed(1); ok(Math.abs(tops[id] / TOP[id] - 1) < 0.005, `${id}: TOP says ${TOP[id]}, measured ${tops[id]}`); }
console.log('TOP = { ' + ANIMAL_IDS.map((id) => `${id}: ${tops[id]}`).join(', ') + ' }');
if (!bad) for (const id of ANIMAL_IDS) console.log(id.padEnd(9), 'to the top of the hood, units in play: ' + [['side', {}], ['to us', { turn: 1 }], ['away', { turn: -1 }], ['fat', { fat: 1 }]].map(([n, e]) => { const h = mean(id, e) / TOP[id] * PLAYER.tall; ok(Math.abs(h - PLAYER.tall) < 6, `${id} ${n}: ${h}`); return `${n} ${h.toFixed(1)}`; }).join(', '));
for (const p of POSES) ok(MINE.includes(p), 'no pose ' + p);
let most = 0, n = 0;
for (const id of ANIMAL_IDS) for (const pose of POSES) for (const turn of [-1, -0.5, 0, 0.5, 1]) for (const fat of [0, 1]) act(id, pose, 1.2, { turn, fat, face: turn < 0 ? -1 : 1, strain: fat }, (r, s) => {
  n++; most = Math.max(most, k.n); let sound = true; for (let i = 0; i < k.n * W; i++) if (!Number.isFinite(k.data[i])) sound = false; for (const q of Object.values(s)) for (const v of q) if (!Number.isFinite(v)) sound = false; if (!sound) ok(false, `${id} ${pose} ${turn} is not a number`); });
console.log(`${n} frames sound, at most ${most} lumps`); ok(most < 220, 'too many lumps');
console.log(bad ? `${bad} FAILED` : `all well (TALL ${TALL})`); process.exitCode = bad ? 1 : 0;
