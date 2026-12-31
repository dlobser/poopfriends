// The friends, standing still. From poostudio/js/figure/live.js: only `still` is left, split in two, so that where he is (all arithmetic, no graphics card) can be asked by itself.
//   pose(id, pose, t, extra) -> { k, box: [x0, y0, x1, y1], u, how }      box: world units from his feet, y UP; k: the sculpture (one, used again: photograph it before the next)
//   extra: face 1 | -1, turn -1 .. 1, look, lookY, mood, talk 0..1, mess 0..1, messColor, holding, seat, beat: as at the top of the Studio's live.js.
import { createLumps, STRIDE, qrot } from './lumps.js';
import { recall, sculpt, memory, dims } from './figure.js';
import { LOOK } from './cast.js';
import { POSES, MOMENTS, poseOf } from './poses.js';
export { createCamera } from './gpu.js';
export { POSES, MOMENTS };

const spare = createLumps(), known = (id) => (Object.hasOwn(LOOK, id) ? id : 'rabbit');

/** The last third of a second is acted out, so what lives on springs is where it should be. */
function settle(id, pose, t, extra) {
  const m = memory(id), f = { id, x: 0, y: 0, face: 1, pose, poseT: t, ...extra }, n = 20; f.poseT = Math.max(0, t - n / 60);
  let r = recall(m, f, 0, f.poseT, 0, true); for (let i = n - 1; i >= 0; i--) { f.poseT = Math.max(0, t - i / 60); r = recall(m, f, 0, t - i / 60, 1 / 60); }
  m.eo = m.mo = r.eo = r.mo = 1; return r;
}

/** What a sculpture really covers, model units, y up: every lump by its own shape, and the bulge where two flow together */
function tight(k) {
  let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; const D = k.data, see = (x, y, rx, ry) => { x0 = Math.min(x0, x - rx); x1 = Math.max(x1, x + rx); y0 = Math.min(y0, y - ry); y1 = Math.max(y1, y + ry); };
  for (let i = 0; i < k.n; i++) {
    const o = i * STRIDE; if (D[o + 17] > 0.5) continue; const more = 0.2 + D[o + 16] * 0.25, x = D[o], y = D[o + 1], ty = D[o + 3];
    if (ty === 0) { const q = [-D[o + 4], -D[o + 5], -D[o + 6], D[o + 7]], a = qrot(q, D[o + 8], 0, 0), b = qrot(q, 0, D[o + 9], 0), c = qrot(q, 0, 0, D[o + 10]); see(x, y, Math.hypot(a[0], b[0], c[0]) + more, Math.hypot(a[1], b[1], c[1]) + more); }
    else if (ty === 2) for (let j = 0; j <= 8; j++) { const t = j / 8, r = D[o + 11] + (D[o + 7] - D[o + 11]) * t + more; see(x + 2 * t * (1 - t) * D[o + 8] + t * t * D[o + 4], y + 2 * t * (1 - t) * D[o + 9] + t * t * D[o + 5], r, r); }
    else for (let j = 0, d = i * 12; j < k.discN[i]; j++, d += 3) see(k.discs[d], k.discs[d + 1], k.discs[d + 2], k.discs[d + 2]);
  }
  return [x0, y0, x1, y1];
}

export function pose(id, name, t, extra) {
  id = known(id); const r = settle(id, poseOf(name), t, extra), parts = sculpt(spare, id, r, t), D = dims(id), b = tight(spare);
  return { k: spare, u: D.u, box: b.map((v) => v * D.u), model: [b[0] - 3, b[1] - 3, b[2] + 3, b[3] + 3] /* a little air: nothing may touch the edge of its picture */, how: { mess: r.mess, mc: r.mc, tall: D.H }, head: parts && parts.head ? [...parts.head] : null /* [x, y, radius], model units, y up: for the cast sheets (dev/sheets.html) */ };
}
