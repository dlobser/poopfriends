// The cast, alive: up to two people in animal suits, modelled in clay and ray-marched every frame on the renderer's own context.
//   const figures = createFigures(gl)
//   figures.update(stage.figures, time, dt, pxPerUnit?)  ->  figures.tex, figures.quads
// tex: RGBA8, premultiplied, already lit (sRGB, as it should appear), mipmapped, linear. Draw quads[i] with blendFunc(ONE, ONE_MINUS_SRC_ALPHA):
//   (x, y) is the box's TOP left in the world (y down) and belongs to (u0, v0); the BOTTOM right (x + w, y + h) belongs to (u1, v1). v0 > v1.
//   The box is cut to the figure each frame, so the feet are not at a fixed place in it: they are at the figure's own x, y in the world.
// pxPerUnit: screen pixels per world unit (canvas px / 1600 * cam.zoom). Optional; with it a figure seen from afar costs less.
// Poses, side-on, running to the right (face -1: to the left):
//   poseT in beats: run, wait (the nearer foot strikes on the beat, the other half way), knock (two blows a beat)
//   poseT 0..1: jump, trip, slip, getup, accident (the dance to .45, then it happens). In seconds: down, boost, squat, win, lose, idle. Anything else is idle.
//   down looks at what came before: on his back after a slip, else on his front.
// Over any of them: lean -1 (away from us) .. 1 (toward us), full 0..1. look -1..1: which way he looks, in the picture. mood, for the face in run, wait and idle:
//   happy smug sad scared manic angry. scale. smear 0..1: how much poo sticks to him: wet dabs on the hood, belly, seat and shin, that come one after another and move with him; the face stays
//   clean, and it goes up softly but never away unless told to. What the stage calls squash, glow, tint and al is the renderer's.
import { createCamera } from './gpu.js';
import { createLumps, STRIDE } from './lumps.js';
import { recall, sculpt, memory, dims } from './figure.js';
import { LOOK } from './cast.js';

const IDS = Object.keys(LOOK), known = (id) => (Object.hasOwn(LOOK, id) ? id : 'rabbit');

const LAZY = new Set(['idle', 'lose', 'squat']);

export function createFigures(gl) {
  let cam = null;
  try { cam = createCamera(gl); } catch (err) { console.error('[figure] no live figures', err); }
  const pool = [createLumps(), createLumps()], spare = createLumps(), figs = [], quads = [], spots = [], cache = new Map();
  // Each figure's springs go with the object the world hands over (the one leaving moves from first place to second); if the world makes new
  // objects every frame, with whoever was nearest in the last one.
  const minds = new WeakMap(); let last = [];
  function mind(f, id, now, taken) {
    let m = minds.get(f); if (m && m.id === id) return m;
    m = last.find((o) => o.id === id && !now.includes(o) && !taken.includes(o) && Math.abs(o.x - (f.x || 0)) < 90) || memory(id); minds.set(f, m); return m;
  }
  const rest = new Map(); let tick = 0, moan = 0, live = false, shots = null;

  const tall = (k) => { let y0 = 1e9, y1 = -1e9; for (let i = 0; i < k.n; i++) for (let j = 0, d = i * 12; j < k.discN[i]; j++, d += 3) { y0 = Math.min(y0, k.discs[d + 1] - k.discs[d + 2]); y1 = Math.max(y1, k.discs[d + 1] + k.discs[d + 2]); } return Math.max(1, y1 - y0); };
  /** Numbers for a pose at rest: the springs are left to settle first. */
  function settle(id, pose, t, extra) {
    const m = memory(id), f = { id, x: 0, y: 0, face: 1, pose, poseT: t, ...extra };
    let r = recall(m, f, 0, t, 0, true);
    if (pose === 'win' || pose === 'boost') for (let i = 0; i < 20; i++) { f.poseT = Math.max(0, t - (19 - i) / 60); r = recall(m, f, 0, f.poseT, 1 / 60); }
    m.eo = m.mo = r.eo = r.mo = 1; return r;
  }
  /** what point() answers from: places from the feet, model units */
  const note = (m, s, pose) => { const p = m.pts || (m.pts = {}); p.head = s.head; p.eyes = s.eyes; p.butt = s.butt; p.top = s.top; p.feet = s.feet; p.pose = pose; };
  const api = {
    /** Where on this entry of stage.figures is his 'head' (its middle), 'eyes', 'butt' (where it comes out), 'top' (of the head), 'feet' (between them)? World units, y down. As he was
        last drawn, moved to where the entry is now; somebody never drawn: as he will be in that pose. */
    point(f, what = 'head') {
      f = f || {}; const id = known(f.id), u = dims(id).u * (f.scale > 0 ? f.scale : 1), x = Number.isFinite(f.x) ? f.x : 0, y = Number.isFinite(f.y) ? f.y : 0; let m = minds.get(f), p = m && m.id === id && m.pts;
      if (!p) { const key = id + (f.pose || 'idle') + (f.face < 0 ? '-' : ''); p = rest.get(key); if (!p) { m = {}; note(m, sculpt(spare, id, settle(id, f.pose || 'idle', f.pose === 'jump' || f.pose === 'trip' || f.pose === 'slip' ? 0.6 : 1, { face: f.face < 0 ? -1 : 1 }), 1), f.pose); rest.set(key, p = m.pts); } }
      const q = p[what] || p.head; return { x: x + q[0] * u, y: y - q[1] * u };
    },
    get ok() { return !!cam && cam.ok; },
    get tex() { return live && cam && cam.ok ? cam.tex : null; },
    cam, quads, stats: cam ? cam.stats : { gpuMs: 0, jsMs: 0 },
    /** After update, per figure, world units: { head: { x, y, r }, bum: { x, y } }. For speech, health bars, or where a poo comes from. */
    spots,
    update(list, time = 0, dt = 1 / 60, pxPerUnit = 0) {
      figs.length = 0; spots.length = 0; live = false; quads.length = 0;
      if (!cam || !cam.ok || !list || !list.length) { last = []; return; }
      const n = Math.min(2, list.length), now = [], taken = list.slice(0, n).map((f) => f && minds.get(f));      // during a poof there are two of the same animal: each keeps his own
      const t0 = performance.now(); tick++;
      for (let i = 0; i < n; i++) {
        const f = list[i] || {}, id = known(f.id), k = pool[i];
        try {
          const m = mind(f, id, now, taken); now.push(m);
          const r = recall(m, f, i, time, dt), s = sculpt(k, id, r, time), u = dims(id).u * (Number.isFinite(f.scale) && f.scale > 0 ? f.scale : 1), x = r.x, y = f.y || 0; note(m, s, f.pose);
          // two of them: whoever is only standing there is photographed every other frame
          const still = n > 1 && LAZY.has(f.pose) && m.calm === f.pose && Math.abs(m.vx) < 1; m.calm = f.poseT > 0.4 ? f.pose : '';
          figs.push({ k, u, x, y, who: m, hold: still && (tick + i) % 2 === 0 }); spots.push({ head: { x: x + s.head[0] * u, y: y - s.head[1] * u, r: s.head[2] * u }, bum: { x: x + s.bum[0] * u, y: y - s.bum[1] * u } });
        } catch (err) { k.reset(); figs.push({ k, u: 1, x: 0, y: 0 }); spots.push(null); if (moan++ < 5) console.error('[figure]', err); }
      }
      last = now;
      api.stats.poseMs = (api.stats.poseMs || 0) * 0.9 + (performance.now() - t0) * 0.1;
      cam.frame(figs, pxPerUnit, quads); live = figs.some((g) => g.k.n > 0);
    },
    /** Lit stills of everybody, `wait`, `run`, `jump` and `down`, for a card that cannot draw them live. frames: px in the canvas; ax, ay: the FEET, px from the frame's own top left; s: world units a px. */
    stills() {
      if (shots) return shots;
      shots = (async () => {
        const got = [], P = 1.7, frames = {}, canvas = document.createElement('canvas');
        if (api.ok) for (const id of IDS) {
          for (const [pose, t, e] of [['wait', 0.1], ['run', 0.05], ['jump', 0.5], ['down', 1]]) { sculpt(spare, id, settle(id, pose, t, e), t); const p = Math.min(P, 440 / (tall(spare) * dims(id).u)), im = cam.still(spare, p * dims(id).u); if (im) got.push([`fig.${id}.${pose}`, im, p]); }      // the camera's cell is 464 px high
          await new Promise((r) => setTimeout(r));
        }
        got.sort((a, b) => b[1].data.height - a[1].data.height);
        const W = 1536; let x = 0, y = 0, row = 0;
        for (const [name, im, p] of got) { const w = im.data.width, h = im.data.height; if (x + w > W) { x = 0; y += row + 4; row = 0; } frames[name] = { x, y, w, h, ax: im.ax, ay: im.ay, s: 1 / p }; row = Math.max(row, h); x += w + 4; }
        canvas.width = W; canvas.height = Math.max(1, y + row); const c = canvas.getContext('2d');
        for (const [name, im] of got) c.putImageData(im.data, frames[name].x, frames[name].y);
        return { canvas, frames };
      })();
      return shots;
    },
    /** Head and shoulders on a clear ground, px square. The same canvas is handed out again for the same question: copy it if you need two. */
    portrait(animal, px = 128) {
      const id = known(animal), key = id + px; if (cache.has(key)) return cache.get(key);
      const cv = document.createElement('canvas'); cv.width = cv.height = px; if (!api.ok) return cv;
      try {
        const D = dims(id), r = settle(id, 'idle', 0.4, { look: 0.3 }); r.mouth = 'grin'; const at = sculpt(spare, id, r, 0.4, false).head;
        let x0 = 1e9, x1 = -1e9, top = -1e9; const low = at[1] - D.hr * 1.75;
        for (let i = 0; i < spare.n; i++) for (let j = 0, d = i * 12; j < spare.discN[i]; j++, d += 3) { if (spare.data[i * STRIDE + 17] > 0.5 || spare.discs[d + 1] < at[1] - D.hr * 0.5) continue; const q = spare.discs[d + 2]; x0 = Math.min(x0, spare.discs[d] - q); x1 = Math.max(x1, spare.discs[d] + q); top = Math.max(top, spare.discs[d + 1] + q); }
        const w = Math.max(x1 - x0, top - low), mid = (x0 + x1) / 2, p = Math.min(px, 480), im = cam.still(spare, (p - 5) / w, [mid - w / 2, low, mid + w / 2, low + w]);
        if (im) { const t = document.createElement('canvas'); t.width = im.data.width; t.height = im.data.height; t.getContext('2d').putImageData(im.data, 0, 0); const c = cv.getContext('2d'); c.imageSmoothingQuality = 'high'; c.drawImage(t, 0, 0, px, px); cache.set(key, cv); }
      } catch (err) { if (moan++ < 5) console.error('[figure]', err); }
      return cv;
    },
    /** 0 low, 1 middle, 2 best: how fine the figures may be. */
    setQuality(q) { if (cam) cam.cap(q >= 2 ? 0 : q === 1 ? 1 : 2); },
    /** The theme's key light, as in catalog.THEMES[..].key. */
    setLight(key) { if (cam && key && key.length === 3) cam.light(key); },
    /** tests: pin a sampling level, or null */
    level(L) { if (cam) cam.pin(L); },
    still(id, pose, t, s, extra) { sculpt(spare, id, settle(id, pose, t, extra), t); return cam && cam.still(spare, s * dims(id).u); },
  };
  return api;
}
