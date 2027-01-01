// The cast, alive: up to five people in animal suits, modelled in clay and ray-marched on the renderer's own context.
//   const figures = createFigures(gl)
//   figures.update(stage.figures, time, dt, pxPerUnit?, view?)  ->  figures.tex, figures.quads
// tex: RGBA8, premultiplied, already lit (sRGB, as it should appear), linear. Draw quads[i] with blendFunc(ONE, ONE_MINUS_SRC_ALPHA):
//   (x, y) is the box's TOP left in the world (y down) and belongs to (u0, v0); the BOTTOM right (x + w, y + h) belongs to (u1, v1). v0 > v1.
//   The box is cut to the figure each frame, so the feet are not at a fixed place in it: they are at the figure's own x, y in the world.
// pxPerUnit: screen pixels per world unit (canvas px / VIEW.w * cam.zoom). Optional; with it a figure seen from afar costs less.
// figures.snap(): time has jumped. The next update puts everybody straight into what his entry says, springs, turn, mood, mess and all. Somebody who was not in the last list does so anyway.
// view: [x0, y0, x1, y1], what the camera sees, world units. Optional; with it a figure out of the picture is not marched.
//
// AN ENTRY OF stage.figures. Keep the same object for the same friend from frame to frame (his springs hang on it; a new object is matched by id).
//   id, x, y        y is the floor under his feet (in a jump he lifts himself: see lift)
//   scale           1: he is STAGE.figure * 900 * ANIMALS[id].size units tall, so scale = min(VIEW.w, VIEW.h) / 900 is what the contract asks. His own size is counted already.
//   pose, poseT     any of catalog.POSES (and kick, tickle). poseT: seconds in it, starting at 0. Gaits: seconds too, times (his real speed / (STRIDE[gait] * scale)) and his feet do not
//                   slide. jump and fall may be given 0..1 or seconds, they are the same.
//   face            1 right, -1 left.   turn: -1 back to us .. 0 side-on .. 1 facing us. Both may jump: he turns round on the spot, by himself, in a quarter of a second.
//   look, lookY     -1..1 in the PICTURE: left .. right, up .. down. Left out: he looks where he faces. With his back to us a talking or pooping friend looks over that shoulder.
//   talk            0..1, mouth open now. mood: happy sad angry scared smug gross manic (in the poses that have no face of their own).
//   mess, messColor 0..1 and [r, g, b] 0..255 (or 0..1).   holding: anything but '' puts the hand out in front; draw the thing at point(entry, 'hand').
//                   In the singing poses (sing, croon, belt, singout, mictap) the hand has the microphone whether this says so or not.
//   squash          -1 squashed flat .. 0 .. 1 stretched tall, about the feet, volume kept (his height times e^(0.9 squash)).
//   lean            radians, the whole of him tipped over about his feet; + is to the picture's right, whichever way he faces.
//   clip            a world y: nothing of him is drawn below it (sinking through the floor). 0 or left out: all of him.
//   seat            for `sit` and `strain`: how high the seat is above y, in world units (y stays the floor). Without it he sits on the ground.
//   lift: false     he does not leave the floor by himself (run, hop, jump, cheer, slip do), because the caller moves y.
//   beat            for the dances, the accents and the singing: beats gone by, if there is music (a float that runs smoothly). Otherwise two a second.
//                   What lands on a beat lands on it: he looks 35 ms ahead, because his arms hang on springs.
//   layer, al, tint: not mine, the renderer's.
import { createCamera } from './gpu.js';
import { createLumps, STRIDE as LUMP } from './lumps.js';
import { recall, sculpt, memory, dims, bend } from './figure.js';
import { LOOK } from './cast.js';
import { STRIDE, MOMENTS, POSES, poseOf, clamp } from './poses.js';
export { STRIDE, MOMENTS, POSES };

const LAZY = new Set(['idle', 'sit', 'sleep', 'down', 'hide', 'hold', 'ponder', 'thinking']);
const IDS = Object.keys(LOOK), known = (id) => (Object.hasOwn(LOOK, id) ? id : 'rabbit'), MOST = 5;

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
  const rest = new Map(); let tick = 0, jump = false, turns = false, moan = 0, live = false, shots = null;

  const tall = (k) => { let y0 = 1e9, y1 = -1e9; for (let i = 0; i < k.n; i++) for (let j = 0, d = i * 12; j < k.discN[i]; j++, d += 3) { y0 = Math.min(y0, k.discs[d + 1] - k.discs[d + 2]); y1 = Math.max(y1, k.discs[d + 1] + k.discs[d + 2]); } return Math.max(1, y1 - y0); };
  /** Numbers for a pose at time t, all by itself: the last third of a second is acted out, so what lives on springs is where it should be. */
  function settle(id, pose, t, extra) {
    const m = memory(id), f = { id, x: 0, y: 0, face: 1, pose, poseT: t, ...extra }, n = 20; f.poseT = Math.max(0, t - n / 60);
    let r = recall(m, f, 0, f.poseT, 0, true); for (let i = n - 1; i >= 0; i--) { f.poseT = Math.max(0, t - i / 60); r = recall(m, f, 0, t - i / 60, 1 / 60); }
    m.eo = m.mo = r.eo = r.mo = 1; return r;
  }
  /** what point() answers from: places from the feet, model units */
  const NAMES = ['head', 'eyes', 'mouth', 'butt', 'top', 'hand', 'feet', 'soles', 'mic'], note = (m, s) => { const p = m.pts || (m.pts = {}); for (const k of NAMES) p[k] = s[k]; };
  const good = (v, d) => (Number.isFinite(v) ? v : d), size = (f, id) => dims(id).u * (f.scale > 0 ? f.scale : 1);
  const api = {
    /** Where on this entry of stage.figures is his 'head' (its middle), 'eyes', 'mouth', 'butt' (where it comes out), 'top' (of the hood), 'hand' (the one that holds), 'feet'? World units,
        'hand' also says which way a microphone in it points, `a` (radians from straight up, + to the picture's right: an item's own `a`), and `len`: how far it is from the middle of the grip to where
        the microphone's head should end, just short of his lip (0: he is not singing into it).
        y down. As he was last drawn, moved to where the entry is now; somebody never drawn: as he will be in that pose. */
    point(f, what = 'head') {
      f = f || {}; const id = known(f.id), u = size(f, id), x = good(f.x, 0), y = good(f.y, 0), m = minds.get(f); let p = !jump && m && m.id === id && m.T !== null && last.includes(m) && m.pts;
      if (!p || (f.pose && m.pose !== f.pose)) {      // not drawn like this yet: what the pose will come to
        const face = f.face < 0 ? -1 : 1, turn = clamp(good(f.turn, 0), -1, 1), seat = /^(sit|strain)$/.test(poseOf(f.pose)) ? good(f.seat, 0) / (f.scale > 0 ? f.scale : 1) : 0, key = `${id} ${f.pose} ${face} ${Math.round(turn * 4)} ${Math.round(seat / 4)}`; p = rest.get(key);
        if (!p) { const q = {}; try { note(q, sculpt(spare, id, settle(id, f.pose || 'idle', 0.5, { face, turn, seat }), 1, false)); } catch { q.pts = {}; } if (rest.size > 400) rest.clear(); rest.set(key, p = q.pts); }
      }
      const q = p[what === 'soles' || what === 'mic' ? 'feet' : what] || p.head || [0, 100], b = bend(f, p.soles), c = Math.cos(b.a), s = Math.sin(b.a), o = { x: x + (q[0] * c + q[1] * s) * b.sx * u, y: y - (q[1] * c - q[0] * s + b.dy) * b.sy * u };
      if (what === 'hand' && p.mic) { o.a = p.mic[0] + b.a; o.len = p.mic[1] * u; } return o;
    },
    get ok() { return !!cam && cam.ok; },
    get tex() { return live && cam && cam.ok ? cam.tex : null; },
    cam, quads, stats: cam ? cam.stats : { gpuMs: 0, jsMs: 0 }, STRIDE, MOMENTS,
    /** After update, per figure, world units: { head: { x, y, r }, bum: { x, y } }. */
    spots,
    /** Time has jumped: no easing from where they were. */
    snap() { jump = true; },
    update(list, time = 0, dt = 1 / 60, pxPerUnit = 0, view = null) {
      figs.length = 0; spots.length = 0; live = false; quads.length = 0;
      if (!cam || !cam.ok || !list || !list.length) { last = []; jump = false; return; }
      const n = Math.min(MOST, list.length), now = [], taken = []; for (let i = 0; i < n; i++) { const m = list[i] && minds.get(list[i]); if (m) taken.push(m); }
      const t0 = performance.now(); tick++;
      for (let i = 0; i < n; i++) {
        const f = list[i] || {}, id = known(f.id), k = pool[i];
        try {
          const m = mind(f, id, now, taken), fresh = jump || !last.includes(m); now.push(m); if (fresh) m.calm = false;
          const r = recall(m, f, i, time, dt, fresh), s = sculpt(k, id, r, time), u = size(f, id), x = r.x, y = good(f.y, 0), b = bend(f, s.soles), c = Math.cos(b.a), v = Math.sin(b.a), spot = (p) => ({ x: x + (p[0] * c + p[1] * v) * b.sx * u, y: y - (p[1] * c - p[0] * v + b.dy) * b.sy * u }); note(m, s); if (b.a) k.tip(b.a, b.dy);
          // at the lowest quality everybody but the singer takes turns, dancing or not (thirty pictures a second each).
          // three or more of them: whoever only sits or stands about is photographed every other frame (his picture still goes where he goes)
          const calm = n > 2 && LAZY.has(f.pose) && f.poseT > 0.6 && r.on === 0 && Math.abs(m.vx) + Math.abs(m.vy) < 1 && Math.abs(m.sp) < 0.05 && Math.abs(r.mess - clamp(good(f.mess, 0), 0, 1)) < 0.004 && b.a === m.lean, rest1 = calm || (turns && n > 2 && !fresh && m.how !== 'sing' && m.how !== 'croon' && m.how !== 'belt'), hold = rest1 && m.calm && (tick + i) % 2 === 0; m.calm = rest1; m.lean = b.a;
          figs.push({ k, u, x, y, who: m, mess: r.mess, mc: r.mc, tall: dims(id).H, hold, sx: b.sx, sy: b.sy, clip: good(f.clip, 0) });
          spots.push({ head: { ...spot(s.head), r: s.head[2] * u }, bum: spot(s.bum) });
        } catch (err) { k.reset(); figs.push({ k, u: 1, x: 0, y: 0 }); spots.push(null); if (moan++ < 5) console.error('[figure]', err); }
      }
      last = now; jump = false;
      api.stats.poseMs = (api.stats.poseMs || 0) * 0.9 + (performance.now() - t0) * 0.1;
      cam.frame(figs, pxPerUnit, quads, view); live = figs.some((g) => g.k.n > 0);
    },
    /** Lit stills of everybody for a card that cannot draw them live: `idle` and `squat` (and by their old names, `box` and `perch`). frames: px in the canvas; ax, ay: the FEET, px from the
        frame's own top left; s: world units a px. */
    stills() {
      if (shots) return shots;
      shots = (async () => {
        const got = [], P = 1.3, frames = {}, canvas = document.createElement('canvas');
        if (api.ok) for (const id of IDS) {
          for (const [pose, old, t, e] of [['idle', 'box', 0.4, { turn: 0.5 }], ['squat', 'perch', 1, {}]]) { const r = settle(id, pose, t, e); sculpt(spare, id, r, t); const p = Math.min(P, 900 / (tall(spare) * dims(id).u)), im = cam.still(spare, p * dims(id).u); if (im) got.push([`fig.${id}.${pose}`, im, p, `fig.${id}.${old}`]); }
          await new Promise((r) => setTimeout(r));
        }
        got.sort((a, b) => b[1].data.height - a[1].data.height);
        const W = 1536; let x = 0, y = 0, row = 0;
        for (const [name, im, p, old] of got) { const w = im.data.width, h = im.data.height; if (x + w > W) { x = 0; y += row + 4; row = 0; } frames[name] = frames[old] = { x, y, w, h, ax: im.ax, ay: im.ay, s: 1 / p }; row = Math.max(row, h); x += w + 4; }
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
        const D = dims(id), r = settle(id, 'idle', 0.4, { look: 0.3, turn: 0.8 }); r.mouth = 'grin'; const at = sculpt(spare, id, r, 0.4, false).head;
        let x0 = 1e9, x1 = -1e9, top = -1e9; const low = at[1] - D.hr * 1.75;
        for (let i = 0; i < spare.n; i++) for (let j = 0, d = i * 12; j < spare.discN[i]; j++, d += 3) { if (spare.data[i * LUMP + 17] > 0.5 || spare.discs[d + 1] < at[1] - D.hr * 0.5) continue; const q = spare.discs[d + 2]; x0 = Math.min(x0, spare.discs[d] - q); x1 = Math.max(x1, spare.discs[d] + q); top = Math.max(top, spare.discs[d + 1] + q); }
        const w = Math.max(x1 - x0, top - low), mid = (x0 + x1) / 2, p = Math.min(px, 480), im = cam.still(spare, (p - 5) / w, [mid - w / 2, low, mid + w / 2, low + w]);
        if (im) { const t = document.createElement('canvas'); t.width = im.data.width; t.height = im.data.height; t.getContext('2d').putImageData(im.data, 0, 0); const c = cv.getContext('2d'); c.imageSmoothingQuality = 'high'; c.drawImage(t, 0, 0, px, px); cache.set(key, cv); }
      } catch (err) { if (moan++ < 5) console.error('[figure]', err); }
      return cv;
    },
    /** 0 low, 1 middle, 2 best: how fine the figures may be. At 0 the dancers are photographed every other frame. */
    setQuality(q) { turns = q <= 0; if (cam) cam.cap(q >= 2 ? 0 : q === 1 ? 1 : 2); },
    /** While a film is recorded a frame has 33 ms, not 16: true = the figures may use it and stay as fine as they can. */
    setFilm(on) { if (cam) cam.slack(on ? 2.2 : 1); },
    /** The theme's key light, as in catalog.THEMES[..].key. */
    setLight(key) { if (cam && key && key.length === 3) cam.light(key); },
    /** tests: pin a sampling level, or null */
    level(L) { if (cam) cam.pin(L); },
    still(id, pose, t, s, extra) { id = known(id); const r = settle(id, pose, t, extra); sculpt(spare, id, r, t); return cam && cam.still(spare, s * dims(id).u, null, { mess: r.mess, mc: r.mc, tall: dims(id).H }); },
  };
  return api;
}
