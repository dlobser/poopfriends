// Poop Quest: the cast, alive. Up to four at once (gpu.js MOST), Kengo and his friends in animal suits, modelled in clay and ray-marched on the renderer's own context. From Skid Marks.
//   const figures = createFigures(gl)
//   figures.update(stage.figures, time, dt, pxPerUnit, view?)  ->  figures.tex, figures.quads
// tex: RGBA8, premultiplied, already lit (sRGB, as it should appear), linear. Draw quads[i] with blendFunc(ONE, ONE_MINUS_SRC_ALPHA):
//   (x, y) is the box's TOP left on the floor (y down) and belongs to (u0, v0); the BOTTOM right (x + w, y + h) belongs to (u1, v1). v0 > v1.
//   The box is cut to the figure each frame, so the feet are not at a fixed place in it: they are at the figure's own x, y. A foot nearer to us is drawn a little below that y.
// pxPerUnit: screen pixels per floor unit (canvas px / VIEW.w * cam.zoom). Please give it: with it he is marched at about the size he is shown, which is most of what makes this cheap.
// view: [x0, y0, x1, y1], what the camera sees, floor units. Optional; with it a figure out of the picture is not marched.
// figures.snap(): time has jumped (a new room, a new wave). The next update puts everybody straight into what his entry says. Somebody who was not in the last list does so anyway.
// He is seen from above by PITCH (figure.js), as everything the art bakes is.
//
// AN ENTRY OF stage.figures. Keep the same object for the same friend from frame to frame (his springs hang on it; a new object is matched by id).
//   id, x, y        the middle of his feet on the floor
//   scale           PLAYER.tall / 150 in play, for everybody: at 1 each of them stands 150 units to the top of the hood, whatever the suit. Ears, horns and antlers go up beyond.
//   pose, poseT     any of catalog.POSES. poseT: seconds in it, starting at 0. For waddle add dt * (his real speed / (STRIDE.waddle * scale)) a step and his feet do not slide.
//   face            1 right, -1 left.   turn: -1 back to us .. 0 side-on .. 1 facing us. Both may jump: he turns round on the spot, by himself, in a quarter of a second.
//                   The eight ways, for a walk along (dx, dy), unit: turn = dy (down the screen is toward us), face = dx < 0 ? -1 : 1 (keep the last one when dx is about 0).
//                   jump: the stage lifts him (y minus his height off the ground), the pose only brings his knees up. swim: he is drawn SWIM.deep * scale lower than the water, with
//                   clip at the water: { y: waterY + SWIM.deep * scale, clip: waterY }. Both are one-body poses for every id.
//   fat             0..1: how fat the gut has made him: belly and rump swell, the walk gets heavier, his height stays. 0 or left out: as he was made.
//   strain          0..1 on top of any pose: how full the gut is (cheeks, a wobble, red, sweat).
//   mood            happy sad angry scared smug gross manic (in idle, waddle and sit, which have no face of their own).
//   look, lookY     -1..1 in the PICTURE: left .. right, up .. down. Left out: he looks where he faces.
//   squash          -1 squashed flat .. 0 .. 1 stretched tall, about the feet, volume kept.   lean: radians, the whole of him tipped about his feet, + to the picture's right.
//   seat            for `sit`: how high the seat is above y. Without it he sits on the floor.   lift: false: he does not leave the floor by himself (cheer and rise do).
//   mess, messColor 0..1 and [r, g, b]: how pooped-on he is.   clip: a floor y: nothing of him is drawn below it.   talk 0..1: mouth open.   holding: anything: an arm put out, see 'hand'.
//   player, al: not mine, the renderer's.
import { createCamera, MOST } from './gpu.js';
import { createLumps, STRIDE as LUMP } from './lumps.js';
import { recall, sculpt, memory, dims, bend } from './figure.js';
import { LOOK } from './cast.js';
import { STRIDE, SWIM, POSES, poseOf, clamp } from './poses.js';
export { STRIDE, SWIM, POSES };

const IDS = Object.keys(LOOK), known = (id) => (Object.hasOwn(LOOK, id) ? id : 'rabbit');

export function createFigures(gl) {
  let cam = null;
  try { cam = createCamera(gl); } catch (err) { console.error('[figure] no live figures', err); }
  const pool = Array.from({ length: MOST }, createLumps), spare = createLumps(), figs = [], quads = [], spots = [], cache = new Map();
  const minds = new WeakMap(); let last = [];
  function mind(f, id, now, taken) {
    let m = minds.get(f); if (m && m.id === id) return m;
    let best = 1e9; m = null; for (const o of last) if (o.id === id && !now.includes(o) && !taken.includes(o)) { const d = Math.abs(o.x - (f.x || 0)); if (d < best) { best = d; m = o; } }
    m = m || memory(id); minds.set(f, m); return m;
  }
  const rest = new Map(); let jump = false, moan = 0, live = false;

  /** Numbers for a pose at time t, all by itself: the last third of a second is acted out, so what lives on springs is where it should be. */
  function settle(id, pose, t, extra) {
    const m = memory(id), f = { id, x: 0, y: 0, face: 1, pose, poseT: t, ...extra }, n = 20; f.poseT = Math.max(0, t - n / 60);
    let r = recall(m, f, 0, f.poseT, 0, true); for (let i = n - 1; i >= 0; i--) { f.poseT = Math.max(0, t - i / 60); r = recall(m, f, 0, t - i / 60, 1 / 60); }
    m.eo = m.mo = r.eo = r.mo = 1; return r;
  }
  /** what point() answers from: places from the feet, model units */
  const NAMES = ['head', 'eyes', 'mouth', 'butt', 'top', 'hand', 'feet', 'soles'], note = (m, s) => { const p = m.pts || (m.pts = {}); for (const k of NAMES) p[k] = s[k]; };
  const good = (v, d) => (Number.isFinite(v) ? v : d), size = (f, id) => dims(id).u * (f.scale > 0 ? f.scale : 1);
  const api = {
    /** Where on this entry of stage.figures is his 'head' (its middle), 'eyes', 'mouth', 'butt' (where it comes out), 'top' (of the hood), 'hand' (the one that holds), 'feet'? World units,
        y down. As he was last drawn, moved to where the entry is now; somebody never drawn: as he will be in that pose. */
    point(f, what = 'head') {
      f = f || {}; const id = known(f.id), u = size(f, id), x = good(f.x, 0), y = good(f.y, 0), m = minds.get(f); let p = !jump && m && m.id === id && m.T !== null && last.includes(m) && m.pts;
      if (!p || (f.pose && m.pose !== f.pose)) {      // not drawn like this yet: what the pose will come to
        const face = f.face < 0 ? -1 : 1, turn = clamp(good(f.turn, 0), -1, 1), seat = poseOf(f.pose) === 'sit' ? good(f.seat, 0) / (f.scale > 0 ? f.scale : 1) : 0, key = `${id} ${f.pose} ${face} ${Math.round(turn * 4)} ${Math.round(seat / 4)}`; p = rest.get(key);
        if (!p) { const q = {}; try { note(q, sculpt(spare, id, settle(id, f.pose || 'idle', 0.5, { face, turn, seat }), 1, false)); } catch { q.pts = {}; } if (rest.size > 400) rest.clear(); rest.set(key, p = q.pts); }
      }
      const q = p[what === 'soles' ? 'feet' : what] || p.head || [0, 100], b = bend(f, p.soles), c = Math.cos(b.a), s = Math.sin(b.a); return { x: x + (q[0] * c + q[1] * s) * b.sx * u, y: y - (q[1] * c - q[0] * s + b.dy) * b.sy * u };
    },
    get ok() { return !!cam && cam.ok; },
    get tex() { return live && cam && cam.ok ? cam.tex : null; },
    cam, quads, stats: cam ? cam.stats : { gpuMs: 0, jsMs: 0 }, STRIDE, SWIM,
    /** After update, per figure, world units: { head: { x, y, r }, bum: { x, y } }. */
    spots,
    /** Time has jumped: no easing from where they were. */
    snap() { jump = true; },
    update(list, time = 0, dt = 1 / 60, pxPerUnit = 0, view = null) {
      figs.length = 0; spots.length = 0; live = false; quads.length = 0;
      if (!cam || !cam.ok || !list || !list.length) { last = []; jump = false; return; }
      const n = Math.min(MOST, list.length), now = [], taken = []; for (let i = 0; i < n; i++) { const m = list[i] && minds.get(list[i]); if (m) taken.push(m); }
      const t0 = performance.now();
      for (let i = 0; i < n; i++) {
        const f = list[i] || {}, id = known(f.id), k = pool[i];
        try {
          const m = mind(f, id, now, taken), fresh = jump || !last.includes(m); now.push(m);
          const r = recall(m, f, i, time, dt, fresh), s = sculpt(k, id, r, time), u = size(f, id), x = r.x, y = good(f.y, 0), b = bend(f, s.soles), c = Math.cos(b.a), v = Math.sin(b.a), spot = (p) => ({ x: x + (p[0] * c + p[1] * v) * b.sx * u, y: y - (p[1] * c - p[0] * v + b.dy) * b.sy * u }); note(m, s); if (b.a) k.tip(b.a, b.dy);
          figs.push({ k, u, x, y, who: m, mess: r.mess, mc: r.mc, tall: dims(id).H, sx: b.sx, sy: b.sy, clip: good(f.clip, 0) });
          spots.push({ head: { ...spot(s.head), r: s.head[2] * u }, bum: spot(s.bum) });
        } catch (err) { k.reset(); figs.push({ k, u: 1, x: 0, y: 0 }); spots.push(null); if (moan++ < 5) console.error('[figure]', err); }
      }
      last = now; jump = false;
      api.stats.poseMs = (api.stats.poseMs || 0) * 0.9 + (performance.now() - t0) * 0.1;
      cam.frame(figs, pxPerUnit, quads, view); live = figs.some((g) => g.k.n > 0);
    },
    /** Head and shoulders on a clear ground, px square. The same canvas is handed out again for the same question: copy it if you need two. */
    portrait(animal, px = 128) {
      const id = known(animal), key = id + px; if (cache.has(key)) return cache.get(key);
      const cv = document.createElement('canvas'); cv.width = cv.height = px; if (!api.ok) return cv;
      try {
        const D = dims(id), r = settle(id, 'idle', 0.4, { look: 0.3, turn: 0.8 }); r.mouth = 'grin'; const at = sculpt(spare, id, r, 0.4, false, 0.06).head;
        let x0 = 1e9, x1 = -1e9, top = -1e9; const low = at[1] - D.hr * 1.75;
        for (let i = 0; i < spare.n; i++) for (let j = 0, d = i * 12; j < spare.discN[i]; j++, d += 3) { if (spare.data[i * LUMP + 17] > 0.5 || spare.discs[d + 1] < at[1] - D.hr * 0.5) continue; const q = spare.discs[d + 2]; x0 = Math.min(x0, spare.discs[d] - q); x1 = Math.max(x1, spare.discs[d] + q); top = Math.max(top, spare.discs[d + 1] + q); }
        const w = Math.max(x1 - x0, top - low), mid = (x0 + x1) / 2, p = Math.min(px, 440), im = cam.still(spare, (p - 5) / w, [mid - w / 2, low, mid + w / 2, low + w]);
        if (im) { const t = document.createElement('canvas'); t.width = im.data.width; t.height = im.data.height; t.getContext('2d').putImageData(im.data, 0, 0); const c = cv.getContext('2d'); c.imageSmoothingQuality = 'high'; c.drawImage(t, 0, 0, px, px); cache.set(key, cv); }
      } catch (err) { if (moan++ < 5) console.error('[figure]', err); }
      return cv;
    },
    /** 0 low, 1 middle, 2 best: how fine the figures may be. */
    setQuality(q) { if (cam) cam.cap(q >= 2 ? 0 : q === 1 ? 1 : 2); },
    /** The colour of the key light, about [1, 0.93, 0.82]. */
    setLight(key) { if (cam && key && key.length === 3) cam.light(key); },
    /** tests: pin a sampling level, or null */
    level(L) { if (cam) cam.pin(L); },
    still(id, pose, t, s, extra) { id = known(id); const r = settle(id, pose, t, extra); sculpt(spare, id, r, t); return cam && cam.still(spare, s * dims(id).u, null, { mess: r.mess, mc: r.mc, tall: dims(id).H }); },
  };
  return api;
}
