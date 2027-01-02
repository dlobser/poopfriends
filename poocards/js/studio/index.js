// The clay, as pictures: friends in any pose, clay stickers, the Studio's sets. The interface is CONTRACT.md 3.1; what was decided here is in NOTES.md.
//   studio = createStudio({ onload })
// Friends are photographed by js/figure (a WebGL context that stays), stickers and sets by js/art (a second one, opened when needed and closed again after five idle seconds).
import { CAST, STICKERS, BACKDROP } from '../core/catalog.js';
import { createCamera, pose as sculpted } from '../figure/index.js';
import { createArt } from '../art/index.js';
import { BOX } from './boxes.js';
import { BEST } from './moments.js';

const small = typeof navigator !== 'undefined' && (/Mobi|Android|iPhone|iPad/i.test(navigator.userAgent) || (navigator.deviceMemory || 8) <= 4);
const LIMIT = (small ? 72 : 220) * 1048576, STICKER_MOST = small ? 900 : 1300, STEP = 4;      // bytes of sprites kept; px a sticker may be; sharpness goes in quarters of a doubling
const BROWN = '#8a5630', POOP = /^(pile|pellet|cube|splat|drop|poo\.)/;
/** the next step of sharpness up from ppu */
const stepOf = (ppu) => Math.round(2 ** (Math.ceil(Math.log2(Math.min(64, Math.max(0.2, +ppu || 1))) * STEP - 0.02) / STEP) * 1000) / 1000;
/** the clay that LOOKS like this colour once it is lit (a dark one comes out lighter than it is). The poop's own brown is given as it is: that is the Studio's poop */
const rgb = (c) => { const v = hex(c); return c === BROWN ? v : v.map((q) => 255 * Math.pow(-Math.log(1 - Math.min(0.94, Math.pow(q / 255, 2.2))) / 2.2, 1 / 2.2)); };
const hex = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)), near = (v, q) => Math.round(v / q) * q, pause = () => new Promise((r) => setTimeout(r));
const between = (v, a, b, d) => (Number.isFinite(+v) && v !== null ? Math.min(b, Math.max(a, +v)) : d);

export const poseTime = (pose) => BEST[pose] ?? 0.6;
/** a spec with every choice made and rounded: two that look the same are the same */
function plain(s = {}) {
  const who = CAST[s.who] ? s.who : 'rabbit', pose = s.pose || 'idle', t = near(between(s.pt, 0, 30, poseTime(pose)), 0.02), turn = near(between(s.turn, -1, 1, 0.6), 0.05), mess = near(between(s.mess, 0, 1, 0), 0.05), mood = s.mood || 'happy', face = s.flip ? -1 : 1;
  return { who, pose, t, more: { face, turn, mood, mess, ...(pose === 'hold' ? { holding: 'thing' } : null), ...(/^(talk|shout|whisper)$/.test(pose) ? { talk: 0.7 } : null) }, key: `${who} ${pose} ${t.toFixed(2)} ${turn.toFixed(2)} ${mood} ${face} ${mess.toFixed(2)}` };
}

export function createStudio({ onload = () => {} } = {}) {
  const art = createArt(), shelf = new Map(), jobs = [], boxes = new Map(), stats = { figures: 0, stickers: 0, sets: 0, bytes: 0, ms: 0, lost: 0 };      // shelf: thing -> Map(step -> { sprite, bytes, used })
  let cam = null, busy = false, falls = 0, tick = 0, off = false, burst = 0, burstAt = 0, told = 0, turn = false;
  try { cam = createCamera(document.createElement('canvas')); } catch { cam = null; } if (!cam || !cam.ok) off = true;
  const tell = () => { if (!told) told = setTimeout(() => { told = 0; try { onload(); } catch (e) { console.error(e); } }, 12); };      // several that arrive together are one redraw

  /* ---------- the friends' camera; a lost one is replaced by a new one */
  async function camera() {
    for (let i = 0; i < 3 && !off; i++) {
      if (!cam || !cam.ok) { stats.lost++; try { cam && cam.close(); cam = createCamera(document.createElement('canvas')); } catch { cam = null; } if (!cam || !cam.ok) { await new Promise((r) => setTimeout(r, 400)); continue; } }
      await cam.ready; if (cam.up) return cam; cam.close();
    }
    return null;
  }
  const ready = (async () => { if (!off && !(await camera())) off = true; })();

  /* ---------- the shelf */
  function put(thing, step, sprite) {
    const bytes = sprite.img.width * sprite.img.height * 4, m = shelf.get(thing) || shelf.set(thing, new Map()).get(thing), was = m.get(step); if (was) stats.bytes -= was.bytes; m.set(step, { sprite, bytes, used: ++tick }); stats.bytes += bytes;
    if (stats.bytes > LIMIT) { const all = []; for (const [k, v] of shelf) for (const [s, e] of v) all.push([e.used, k, s, e.bytes]); all.sort((a, b) => a[0] - b[0]); for (const [u, k, s, b] of all) { if (stats.bytes <= LIMIT * 0.8 || u === tick) break; const v = shelf.get(k); v.delete(s); if (!v.size) shelf.delete(k); stats.bytes -= b; } }
    return sprite;
  }
  /** what there is: as sharp as asked or up to twice as sharp; or else the nearest there is, and `poor` */
  function look(thing, step) {
    const m = shelf.get(thing); if (!m) return null; let best = null, sharp = 0; for (const s of m.keys()) if (best === null || (s >= step ? !(sharp >= step) || s < sharp : s > sharp && !(sharp >= step))) { best = s; sharp = s; }
    const e = m.get(best); e.used = ++tick; const top = e.sprite.top; return { sprite: e.sprite, poor: top ? false : best < step || best > step * 2.1 };      // top: the sharpest it can be made
  }

  /* ---------- the queue: what somebody waits for in the order it was asked for, and what a drawing merely missed latest first, one of each in turn */
  function ask(thing, step, make, wanted) {
    let j = jobs.find((q) => q.thing === thing && q.step === step); if (!j) { j = { thing, step, make, wait: [], at: 0 }; if (!wanted) for (let i = jobs.length - 1; i >= 0; i--) if (jobs[i].thing === thing && !jobs[i].wait.length) jobs.splice(i, 1); jobs.push(j); }
    j.at = ++tick; const p = wanted ? new Promise((r) => j.wait.push(r)) : null; if (jobs.length > 200) { const i = jobs.reduce((b, q, n) => (!q.wait.length && (b < 0 || q.at < jobs[b].at) ? n : b), -1); if (i >= 0) jobs.splice(i, 1); } run(); return p;
  }
  async function run() {
    if (busy) return; busy = true; await ready;
    while (jobs.length) {
      const last = jobs.reduce((b, q, n) => (!q.wait.length && (b < 0 || q.at > jobs[b].at) ? n : b), -1), first = jobs.findIndex((q) => q.wait.length), i = first < 0 || (last >= 0 && (turn = !turn)) ? last : first;      // one of each in turn
      const j = jobs.splice(i, 1)[0]; let got = null; const t0 = performance.now();
      const had = look(j.thing, j.step); if (had && !had.poor) got = had.sprite; else for (let n = 0; n < 2 && !got && !off; n++) { try { got = await j.make(); } catch (e) { stats.why = String(e && e.message); if (n) console.warn('[studio]', j.thing, e); } if (got) put(j.thing, j.step, got); }
      stats.ms = performance.now() - t0; for (const r of j.wait) r(got || (had && had.sprite) || null); if (got) { falls = 0; tell(); } else if (++falls > 12) { off = true; for (const q of jobs.splice(0)) for (const r of q.wait) r(null); } await pause();
    }
    busy = false;
  }

  /* ---------- friends */
  function shoot(c, S, ppu) {      // now, on the spot
    const f = sculpted(S.who, S.pose, S.t, S.more), p = c.still(f.k, ppu * f.u, f.model, f.how); if (!p) return null; stats.figures++; const real = p.s / f.u; return { img: p.img, ax: p.ax, ay: p.ay, ppu: real, top: real < ppu * 0.995 };
  }
  const figureJob = (S, step) => async () => { const c = await camera(); if (!c) { off = true; return null; } return shoot(c, S, step); };

  /* ---------- stickers: BOX is in the sculpture's own units, `size` says how tall the catalog wants it */
  const fit = (s) => { const d = STICKERS[s], b = BOX[s]; return d && b ? d.size / (b[3] - b[1]) : 1; };      // b: left, top, right, bottom, y down, from the sculpture's origin
  const clay = (s) => !!STICKERS[s] && !s.startsWith('cut.') && art.has(s);
  const color = (s, tint) => (STICKERS[s].tint && tint ? tint : STICKERS[s].own || (POOP.test(s) ? BROWN : null));
  /** the face to put on it: null = the one it was modelled with (a poop of js/art/poops.js has none of its own, so it gets the catalog's) */
  const wear = (s, face) => (STICKERS[s].face == null ? null : face || (s.startsWith('poo.') ? STICKERS[s].face : null));
  const stickerJob = (s, tint, step, face) => async () => {
    const b = BOX[s], r = [-b[0] + 3, -b[1] + 3, b[2] + 3, b[3] + 3], k = fit(s); let px = step * k; const most = STICKER_MOST / Math.max(r[0] + r[2], r[1] + r[3]), top = px > most; px = Math.min(px, most); const foot = STICKERS[s].anchor === 'foot';
    const c = await art.sticker(s, tint ? rgb(tint) : null, px, r, face); if (!c) return null; stats.stickers++; return { img: c, ax: (r[0] + (b[0] + b[2]) / 2) * px, ay: (r[1] + (foot ? 0 : (b[1] + b[3]) / 2)) * px, ppu: px / k, top };
  };

  /* ---------- sets */
  const TIERS = small ? [320, 1000] : [320, 1100, 1700], sized = new Map();
  function stage(id, w, h) {      // the shape in units, and how it is cut: shapes narrower than 1 : 2.2 show the middle of one that is not
    const a = Math.min(2.2, Math.max(1 / 2.2, near(w / h, 0.02))), q = 1200 - 300 * Math.min(1, Math.abs(Math.log(a)) / Math.log(1.6)), W = Math.round(a >= 1 ? q * a : q), H = Math.round(a >= 1 ? q : q / a), side = Math.min(w, h * a, w / a, h) || 1; const tier = TIERS.find((t) => t >= side * 0.92) || TIERS[TIERS.length - 1];
    return { theme: id.slice(6), a, W, H, tier, thing: `set ${id} ${W}x${H}`, w: Math.round(a >= 1 ? tier * a : tier), h: Math.round(a >= 1 ? tier : tier / a) };
  }
  const setJob = (T) => async () => { const c = await art.set(T.theme, T.W, T.H, Math.round(Math.max(0.3, T.tier / Math.min(T.W, T.H) * 0.95) * 100) / 100, T.w, T.h); stats.sets++; return { img: c, ax: 0, ay: 0, ppu: 1 }; };
  /** the finished set, w x h px exactly */
  function cut(id, w, h, sprite) {
    const key = `${id} ${w}x${h}`, had = sized.get(key); if (had && had.from === sprite.img) { sized.delete(key); sized.set(key, had); return had.c; } const m = sprite.img, k = Math.max(w / m.width, h / m.height), c = document.createElement('canvas'); c.width = w; c.height = h;
    const g = c.getContext('2d', { alpha: false }); g.imageSmoothingQuality = 'high'; g.drawImage(m, (w - m.width * k) / 2, (h - m.height * k) / 2, m.width * k, m.height * k); sized.set(key, { c, from: m }); let area = 0; for (const [q, v] of [...sized].reverse()) { area += v.c.width * v.c.height; if (area > (small ? 6e6 : 16e6) && q !== key) sized.delete(q); } return c;
  }
  const isSet = (id) => !!BACKDROP[id] && id.startsWith('scene.') && art.hasSet(id.slice(6)), px = (v) => Math.max(8, Math.min(8192, Math.round(+v || 8)));

  return {
    ready, stats, poseTime,
    get ok() { return !off; },
    figure(spec, ppu) { if (off) return Promise.resolve(null); const S = plain(spec), step = stepOf(ppu), had = look(S.key, step); return had && !had.poor ? Promise.resolve(had.sprite) : ask(S.key, step, figureJob(S, step), true); },
    figureNow(spec, ppu) {
      if (off) return null; const S = plain(spec), step = stepOf(ppu), had = look(S.key, step); if (had && !had.poor) return had.sprite; if (had) { ask(S.key, step, figureJob(S, step), false); return had.sprite; }
      // nothing at all of him like this: a small one on the spot (a few ms), so that he does not vanish while a slider is moved. Not more than a few in one drawing.
      const now = performance.now(); if (now - burstAt > 60) { burstAt = now; burst = 0; }
      if (cam && cam.up && burst < 14) { const t0 = performance.now(), low = Math.min(step, stepOf(small ? 0.9 : 1.6)); let p = null; try { p = shoot(cam, S, low); } catch { p = null; } burst += performance.now() - t0; if (p) { put(S.key, low, p); if (low < step) ask(S.key, step, figureJob(S, step), false); return p; } }
      ask(S.key, step, figureJob(S, step), false); return null;
    },
    /** face: one of FACES, for the poops that can pull one; nothing = its own */
    sticker(s, tint, ppu, face) { if (off || !clay(s)) return Promise.resolve(null); const c = color(s, tint), f = wear(s, face), step = stepOf(ppu), key = `${s} ${c} ${f}`, had = look(key, step); return had && !had.poor ? Promise.resolve(had.sprite) : ask(key, step, stickerJob(s, c, step, f), true); },
    stickerNow(s, tint, ppu, face) { if (off || !clay(s)) return null; const c = color(s, tint), f = wear(s, face), step = stepOf(ppu), key = `${s} ${c} ${f}`, had = look(key, step); if (!had || had.poor) ask(key, step, stickerJob(s, c, step, f), false); return had ? had.sprite : null; },
    async scene(id, w, h) { if (off || !isSet(id)) return null; w = px(w); h = px(h); const T = stage(id, w, h), had = look(T.thing, T.tier), p = had && !had.poor ? had.sprite : await ask(T.thing, T.tier, setJob(T), true); return p ? cut(id, w, h, p) : null; },
    sceneNow(id, w, h) { if (off || !isSet(id)) return null; w = px(w); h = px(h); const T = stage(id, w, h), had = look(T.thing, T.tier); if (!had || had.poor) ask(T.thing, T.tier, setJob(T), false); return had ? cut(id, w, h, had.sprite) : null; },
    box(spec) {
      const S = plain(spec), key = S.key; let b = boxes.get(key); if (!b) { try { b = sculpted(S.who, S.pose, S.t, S.more).box; } catch { b = [-60, 0, 60, 171 * CAST[S.who].size]; } if (boxes.size > 600) boxes.clear(); boxes.set(key, b); }
      return { w: b[2] - b[0], h: b[3] - b[1], ax: -b[0], ay: b[3] };
    },
    stickerBox(s) { const b = BOX[s], d = STICKERS[s]; if (!b) { const h = d ? d.size : 50; return { w: h, h, ax: h / 2, ay: d && d.anchor === 'foot' ? h : h / 2 }; } const k = fit(s), w = (b[2] - b[0]) * k, h = (b[3] - b[1]) * k; return { w, h, ax: w / 2, ay: d && d.anchor === 'foot' ? -b[1] * k : h / 2 }; },
    /** the part of a poop where its face is, as a box like stickerBox's: for the face picker */
    faceBox(s) { const p = art.faceSpot(s), b = BOX[s]; if (!p || !b) return null; const k = fit(s), r = p.u * 4.1 * k, cx = (b[0] + b[2]) / 2, oy = STICKERS[s].anchor === 'foot' ? 0 : (b[1] + b[3]) / 2; return { w: r * 2, h: r * 2, ax: r - (p.x - cx) * k, ay: r + (p.y + oy - p.u * 0.35) * k }; },
    /** put the graphics memory away until the next question (poo painting opens a context of its own) */
    rest() { if (cam && !busy) { cam.close(); cam = null; } if (!busy) art.close(); sized.clear(); },
    /** for dev/studio-test.mjs */
    test: { art, get cam() { return cam; }, sculpted, plain, stepOf, shelf },
  };
}
