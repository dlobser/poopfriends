// Card Shop, PICTURE: one face of a card as pixels, in plain Canvas 2D (CONTRACT.md 3.2). Friends and clay stickers are the Studio's
// pictures, paint layers come from the image store or the PAINT module; backdrops, cut-outs and lettering are drawn here.
import { STICKERS } from '../core/catalog.js';
import { face as faceOf, unit, faceInches, bgColors, PIC_SIZE } from '../core/model.js';
import { mk, free, paint as paintPieces, grain, shadowOf } from './kit.js';
import { backdrop } from './backdrops.js';
import { cutPieces } from './cutouts.js';
import { layoutText, boxPieces, drawWords } from './text.js';
import { loadFont, fontStack, fontWeight, fontNow, fontSettled } from './fonts.js';
export { loadFont, fontStack } from './fonts.js';

const RAD = Math.PI / 180, clamp = (v, a, b) => Math.min(b, Math.max(a, v));
/** pictures kept by name up to so many pixels in all, the longest unused going first */
function shelf(limit) {
  const m = new Map(); let sum = 0; const size = (v) => v.area || 0, cut = (to) => { for (const [k, v] of m) { if (sum <= to || m.size < 2) break; m.delete(k); sum -= size(v); } };
  return { get(k) { const v = m.get(k); if (v) { m.delete(k); m.set(k, v); } return v; }, set(k, v) { if (m.has(k)) sum -= size(m.get(k)); m.delete(k); m.set(k, v); sum += size(v); cut(limit); return v; }, cut, clear() { m.clear(); sum = 0; }, get area() { return sum; }, get n() { return m.size; } };
}

export function createPicture({ studio = null, images = null, paint = null } = {}) {
  const grounds = shelf(14e6), sprites = shelf(16e6), autos = shelf(14e6), layouts = shelf(900), wants = new Map(), done = new Map(), masks = new WeakMap(), measures = new Map();
  const pen = mk(1, 1).getContext('2d');

  /* ---------- asking for things ---------- */
  const spec = (it) => ({ who: it.who, pose: it.pose, pt: it.pt ?? (studio?.poseTime ? studio.poseTime(it.pose) : null), mood: it.mood, turn: it.turn, flip: it.flip, mess: it.mess });     // a friend comes already flipped (its light stays put); stickers are flipped here
  const step = (v) => 2 ** (Math.ceil(Math.log2(Math.max(0.05, v)) * 3 - 0.02) / 3);
  /** ask once for a thing under a name; everybody waiting is told when it is there. A thing that would not come is asked for again after a while. */
  function want(key, ask, onload, missing) {      // missing: it came once and has been thrown out since
    const d = done.get(key); if (d && (d.ok ? !missing || Date.now() - d.t < 700 : Date.now() - d.t < 15000)) return false;
    let w = wants.get(key);
    if (!w) { w = new Set(); wants.set(key, w); Promise.resolve().then(ask).then((v) => v != null && v !== false, () => false).then((ok) => { wants.delete(key); if (done.size > 3000) done.clear(); done.set(key, { ok, t: Date.now() }); if (ok) for (const f of w) f(); }); }
    if (onload) w.add(onload); return true;
  }
  const up = () => studio && studio.ok !== false;
  function autoPaint(auto, w, h) {      // painted once at a size good for print, once more small for the little pictures
    const small = Math.min(w, h) < 420, key = (s) => JSON.stringify(auto) + '|' + (w / h).toFixed(2) + (s ? '|s' : ''), have = autos.get(key(false)) || (small && autos.get(key(true))); if (have) return { now: have.img };
    const s = (small ? 420 : 1200) / Math.min(w, h), k = key(small); return { now: autos.get(key(true))?.img || null, key: 'a|' + k, ask: () => paint.auto(auto, { w: Math.round(w * s), h: Math.round(h * s) }).then((img) => { if (img) autos.set(k, { img, area: img.width * img.height }); return img; }) };
  }
  /** what an item needs from the other modules at this size: { now, key, ask } or null */
  function need(it, w, h) {
    const U = unit(w, h);
    if (it.t === 'fig' && up()) { const s = spec(it), p = step(it.k * U); return { now: studio.figureNow(s, p), key: 'f|' + JSON.stringify(s) + p, ask: () => studio.figure(s, p) }; }
    if (it.t === 'stk' && !it.s.startsWith('cut.') && up()) { const p = step(it.k * U); return { now: studio.stickerNow(it.s, it.tint, p, it.face), key: 's|' + it.s + it.tint + it.face + p, ask: () => studio.sticker(it.s, it.tint, p, it.face) }; }
    if (it.t === 'pic') { if (!images) return null; const now = images.now(it.key); return { now, key: 'p|' + it.key, ask: now ? null : () => images.get(it.key) }; }
    if (it.t === 'pnt') { if (it.key && images) { const now = images.now(it.key); return { now, key: 'p|' + it.key, ask: now ? null : () => images.get(it.key) }; } if (it.auto && paint && paint.ok !== false) return autoPaint(it.auto, w, h); }
    return null;
  }
  const groundNeed = (bg, w, h) => (bg.id.startsWith('scene.') && up() ? { now: studio.sceneNow(bg.id, w, h), key: `b|${bg.id}|${Math.round(w)}x${Math.round(h)}`, ask: () => studio.scene(bg.id, w, h) } : null);

  /* ---------- measuring and laying out ---------- */
  function measureFor(it) {
    const w = fontWeight(it.font, it.weight), k = it.font + '|' + w + '|' + (fontNow(it.font, w, it.text) ? 1 : 0); let m = measures.get(k); if (m) return m;
    const css = `${w} 100px ${fontStack(it.font)}`, seen = new Map();
    m = (t) => { let v = seen.get(t); if (v) return v; pen.font = css; pen.textAlign = 'left'; pen.textBaseline = 'alphabetic'; const q = pen.measureText(t); v = { w: q.width / 100, l: q.actualBoundingBoxLeft / 100, r: q.actualBoundingBoxRight / 100, a: q.actualBoundingBoxAscent / 100, d: q.actualBoundingBoxDescent / 100 }; if (seen.size > 4000) seen.clear(); seen.set(t, v); return v; };
    if (measures.size > 80) measures.clear(); measures.set(k, m); return m;
  }
  const print1 = (it, loaded) => JSON.stringify([it.text, it.font, fontWeight(it.font, it.weight), it.size, it.outline, it.align, it.lh, it.ls, it.wrap, it.caps, it.arc, loaded]);
  /** words, and the shape behind them, in units round the item's (x, y). -> { L, B, key } */
  function lettering(it, w, h) {
    const loaded = fontNow(it.font, it.weight, it.text), k1 = print1(it, loaded), L = (layouts.get(k1) || layouts.set(k1, { area: 1, L: layoutText(it, measureFor(it)) })).L; if (it.box === 'none') return { L, B: null, key: k1 };
    const U = unit(w, h); let T = null; if (it.tail) { const dx = (it.tail.x - it.x) * w / U, dy = (it.tail.y - it.y) * h / U, a = -it.rot * RAD; T = { x: Math.round(dx * Math.cos(a) - dy * Math.sin(a)), y: Math.round(dx * Math.sin(a) + dy * Math.cos(a)) }; }
    const k2 = k1 + it.box + it.boxColor + (T ? T.x + ',' + T.y : ''); return { L, B: (layouts.get(k2) || layouts.set(k2, { area: 1, B: boxPieces(it, L, T) })).B, key: k2 };
  }

  /* ---------- little pictures of single things: { img, x, y (top left, px from the anchor), s (its px per wanted px), sh } ---------- */
  function sheetOf(x0, y0, x1, y1, scale, f) { const m = 3; scale = Math.min(scale, 6000 / (x1 - x0), 6000 / (y1 - y0), Math.sqrt(22e6 / ((x1 - x0) * (y1 - y0)))); const X = Math.floor(x0 * scale) - m, Y = Math.floor(y0 * scale) - m, img = mk(Math.ceil(x1 * scale) - X + m, Math.ceil(y1 * scale) - Y + m), ctx = img.getContext('2d'); ctx.translate(-X, -Y); ctx.scale(scale, scale); f(ctx, scale, img); return { img, x: X, y: Y, scale, area: img.width * img.height * 1.1 }; }
  function wordSprite(it, w, h, keep) {
    const U = unit(w, h), { L, B, key } = lettering(it, w, h), ss = it.rot % 90 ? 1.35 : 1, scale = U * ss, k = `t|${key}|${it.color}|${it.shadow}|${scale.toFixed(5)}`, had = keep && sprites.get(k); if (had) return had;
    const e = { ...L.ink }; if (B) for (const p of B.ps) for (const c of p.c) for (const [x, y] of c) { e.x0 = Math.min(e.x0, x); e.x1 = Math.max(e.x1, x); e.y0 = Math.min(e.y0, y); e.y1 = Math.max(e.y1, y); }
    const sb = it.shadow ? clamp(L.size * 0.07, 2.5, 16) : 0, pad = L.size * 0.04 + sb * 2.4, font = (px) => `${fontWeight(it.font, it.weight)} ${px}px ${fontStack(it.font)}`;
    const o = sheetOf(e.x0 - pad, e.y0 - pad, e.x1 + pad, e.y1 + pad, scale, (ctx, s, img) => {
      if (B) { paintPieces({ ctx, px: s }, B.ps); grain(ctx, img.width, img.height, s, 0.7); }
      if (!it.shadow) return drawWords(ctx, it, L, font);
      const t = mk(img.width, img.height), c = t.getContext('2d'); c.setTransform(ctx.getTransform()); drawWords(c, it, L, font); ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.shadowColor = 'rgba(40,10,34,.5)'; ctx.shadowBlur = sb * 1.3 * s; ctx.shadowOffsetX = sb * 0.35 * s; ctx.shadowOffsetY = sb * 0.85 * s; ctx.drawImage(t, 0, 0); ctx.restore(); free(t);
    });
    o.k = U / o.scale; if (B) { o.drop = clamp(L.size * 0.09, 5, 15); o.sh = shadowOf(o.img, o.drop * 1.5 * o.scale); }
    return keep ? sprites.set(k, o) : o;
  }
  function cutSprite(s, tint, tall, U, keep, exact) {      // tall: height in px
    const c = cutPieces(s, tint), H = c.y1 - c.y0, want1 = exact ? tall : 2 ** (Math.ceil(Math.log2(Math.max(4, tall)) * 4 - 0.01) / 4), k = `c|${s}|${tint}|${want1.toFixed(1)}`; let o = keep && sprites.get(k);
    if (!o) { const cx = (c.x0 + c.x1) / 2, cy = (c.y0 + c.y1) / 2; o = sheetOf(c.x0 - cx - 5, c.y0 - cy - 4, c.x1 - cx + 5, c.y1 - cy + 8, want1 / H, (ctx, px, img) => { ctx.translate(-cx, -cy); paintPieces({ ctx, px }, c.ps); grain(ctx, img.width, img.height, Math.min(U * want1 / Math.max(1, tall), px * 3), 0.75); }); o.H = H; o.sh = shadowOf(o.img, clamp(want1 * 0.035, 1, 22)); if (keep) sprites.set(k, o); }
    return { ...o, k: tall / H / o.scale, drop: clamp(tall * 0.022 / U, 1.5, 11) };
  }
  const cutBox = (it, U) => { const c = cutPieces(it.s, it.tint), H = STICKERS[it.s].size * it.k * U, W = H * (c.x1 - c.x0) / (c.y1 - c.y0); return { x0: -W / 2, y0: -H / 2, x1: W / 2, y1: H / 2 }; };
  /** the see-through parts of a picture, small: for clicking on what is really there and for boxes that fit */
  function maskOf(img) {
    let m = masks.get(img); if (m) return m; const k = Math.min(1, 128 / Math.max(img.width, img.height)), W = Math.max(1, Math.round(img.width * k)), H = Math.max(1, Math.round(img.height * k)), c = mk(W, H), x = c.getContext('2d', { willReadFrequently: true }); x.imageSmoothingQuality = 'high'; x.drawImage(img, 0, 0, W, H);
    const d = x.getImageData(0, 0, W, H).data; m = { W, H, a: new Uint8Array(W * H), x0: W, y0: H, x1: 0, y1: 0 }; for (let i = 0; i < W * H; i++) if ((m.a[i] = d[i * 4 + 3]) > 24) { const p = i % W, q = (i / W) | 0; m.x0 = Math.min(m.x0, p); m.x1 = Math.max(m.x1, p + 1); m.y0 = Math.min(m.y0, q); m.y1 = Math.max(m.y1, q + 1); }
    if (m.x0 >= m.x1) { m.x0 = m.y0 = 0; m.x1 = W; m.y1 = H; } m.fx = img.width / W; m.fy = img.height / H; masks.set(img, m); return m;
  }
  /** a picture of the maker's own: its long side is PIC_SIZE k units */
  const picSize = (it, U) => { const s = PIC_SIZE * it.k * U / Math.max(it.w, it.h); return { w: it.w * s, h: it.h * s }; };
  const mirror = (b) => ({ x0: -b.x1, y0: b.y0, x1: -b.x0, y1: b.y1 });
  /** a thing's box in px round its anchor, before it is turned */
  function boxOf(it, w, h) {
    const U = unit(w, h), k = (it.k || 1) * U;
    if (it.t === 'txt') { const { L, B } = lettering(it, w, h), b = { ...L.ink }; if (B) { b.x0 = Math.min(b.x0, B.box.x0); b.y0 = Math.min(b.y0, B.box.y0); b.x1 = Math.max(b.x1, B.box.x1); b.y1 = Math.max(b.y1, B.box.y1); } return { x0: b.x0 * U, y0: b.y0 * U, x1: b.x1 * U, y1: b.y1 * U }; }
    if (it.t === 'stk' && it.s.startsWith('cut.')) { const b = cutBox(it, U); return it.flip ? mirror(b) : b; }
    if (it.t === 'pic') { const s = picSize(it, U); return { x0: -s.w / 2, y0: -s.h / 2, x1: s.w / 2, y1: s.h / 2 }; }
    if (it.t !== 'fig' && it.t !== 'stk') return null;
    const n = need(it, w, h)?.now; let b = null;
    if (n) { try { const m = maskOf(n.img), q = k / n.ppu; b = { x0: (m.x0 * m.fx - n.ax) * q, y0: (m.y0 * m.fy - n.ay) * q, x1: (m.x1 * m.fx - n.ax) * q, y1: (m.y1 * m.fy - n.ay) * q }; } catch { /* its picture has just been thrown out */ } }
    if (!b) { const v = up() ? (it.t === 'fig' ? studio.box?.(spec(it)) : studio.stickerBox?.(it.s)) : null, d = it.t === 'fig' ? { w: 120, h: 171, ax: 60, ay: 171 } : (() => { const z = STICKERS[it.s].size; return { w: z, h: z, ax: z / 2, ay: STICKERS[it.s].anchor === 'foot' ? z : z / 2 }; })(), q = v && v.w > 0 ? v : d; b = { x0: -q.ax * k, y0: -q.ay * k, x1: (q.w - q.ax) * k, y1: (q.h - q.ay) * k }; }
    return it.flip && it.t !== 'fig' ? mirror(b) : b;
  }

  /* ---------- drawing ---------- */
  let blur = null;
  function groundShadow(ctx, it, w, h) {
    if (!blur) { blur = mk(96, 96); const c = blur.getContext('2d'), f = c.createRadialGradient(48, 48, 0, 48, 48, 48); for (const [p, a] of [[0, 0.5], [0.35, 0.42], [0.65, 0.2], [0.85, 0.05], [1, 0]]) f.addColorStop(p, `rgba(52,16,44,${a})`); c.fillStyle = f; c.fillRect(0, 0, 96, 96); }
    const b = boxOf(it, w, h), k = it.k * unit(w, h), bw = b.x1 - b.x0, flat = bw > (b.y1 - b.y0) * 1.15, rx = flat ? bw * 0.52 : clamp(bw * 0.46, 34 * k, 62 * k), cx = flat ? (b.x0 + b.x1) / 2 : 0, ry = Math.min(rx * 0.26, 17 * k);
    ctx.drawImage(blur, it.x * w + cx - rx, it.y * h - ry * 0.85, rx * 2, ry * 2);
  }
  function put(ctx, it, o, w, h, flip) {      // o: { img, x, y, k, sh, drop }
    const U = unit(w, h); let ax = it.x * w, ay = it.y * h; const still = !it.rot && !flip && Math.abs(o.k - 1) < 1e-6; if (still) { ax = Math.round(ax); ay = Math.round(ay); }
    const go = (dx, dy, f) => { ctx.save(); ctx.translate(ax + dx, ay + dy); if (it.rot) ctx.rotate(it.rot * RAD); ctx.scale(o.k * (flip ? -1 : 1), o.k); f(); ctx.restore(); };
    if (o.sh) go(o.drop * 0.35 * U, o.drop * 0.8 * U, () => { ctx.globalAlpha *= 0.34; ctx.drawImage(o.sh.img, o.x - o.sh.pad, o.y - o.sh.pad, o.sh.img.width / o.sh.q, o.sh.img.height / o.sh.q); });
    go(0, 0, () => ctx.drawImage(o.img, o.x, o.y));
  }
  /** all of it. got: what ready() collected, for a picture that must be whole; keep: remember the pieces for the next frame */
  function compose(ctx, card, faceId, { w, h, hide, onload, bare, got, keep = true }) {
    const f = faceOf(card, faceId), hid = hide ? new Set(hide) : null; let pending = false; const U = unit(w, h);
    ctx.save(); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high'; ctx.clearRect(0, 0, w, h); ctx.beginPath(); ctx.rect(0, 0, w, h); ctx.clip();
    if (!bare && f.bg.id !== 'none') {
      if (f.bg.id.startsWith('scene.')) { const n = groundNeed(f.bg, w, h), img = got?.get('bg') || n?.now; if (n && !got && want(n.key, n.ask, onload, !n.now)) pending = true; if (img) { const s = Math.max(w / img.width, h / img.height); ctx.drawImage(img, (w - img.width * s) / 2, (h - img.height * s) / 2, img.width * s, img.height * s); } else { ctx.fillStyle = '#E8DCC6'; ctx.fillRect(0, 0, w, h); } }
      else { const g = ground(f.bg, w, h, keep); ctx.drawImage(g, 0, 0, w, h); if (!keep) free(g); }
    }
    for (const it of f.items) {
      if (hid?.has(it.id) || it.al <= 0) continue;
      ctx.save(); ctx.globalAlpha = it.al;
      try {
        if (it.t === 'txt') {
          if (!fontNow(it.font, it.weight, it.text) && !got) { if (!fontSettled(it.font, it.weight, it.text)) pending = true; want('t|' + it.font + fontWeight(it.font, it.weight) + (/[^\u0000-\u00ff]/.test(it.text) ? it.text : ''), () => loadFont(it.font, it.weight, it.text), onload); }
          if (it.text.trim() || it.box !== 'none') { const o = wordSprite(it, w, h, keep); put(ctx, it, o, w, h, false); if (!keep) { free(o.img); free(o.sh?.img); } }
        } else if (it.t === 'stk' && it.s.startsWith('cut.')) { const o = cutSprite(it.s, it.tint, STICKERS[it.s].size * it.k * U, U, keep, !keep); put(ctx, it, o, w, h, it.flip); if (!keep) { free(o.img); free(o.sh.img); } }
        else {
          const n = need(it, w, h), v = got?.get(it.id) || n?.now; if (n?.ask && !got && want(n.key, n.ask, onload, !n.now)) pending = true;
          if (it.t === 'pnt') { if (v) ctx.drawImage(v, 0, 0, w, h); } else if (it.t === 'pic') { if (v) put(ctx, it, { img: v, x: -v.width / 2, y: -v.height / 2, k: picSize(it, U).w / v.width }, w, h, it.flip); } else { if (it.t === 'fig' && it.shadow && v) groundShadow(ctx, it, w, h); if (v) put(ctx, it, { img: v.img, x: -v.ax, y: -v.ay, k: it.k * U / v.ppu }, w, h, it.flip && it.t !== 'fig'); }
        }
      } catch (e) { pending = true; if (!compose.said) { compose.said = true; console.warn('Card Shop: could not draw', it.t, it.s || it.who || '', e); } }
      ctx.restore();
    }
    ctx.restore(); return { pending };
  }
  function ground(bg, w, h, keep) {
    const W = Math.max(1, Math.round(w)), H = Math.max(1, Math.round(h)), cols = bgColors(bg), key = bg.id + cols + '|' + bg.seed + '|' + W + 'x' + H, had = keep && grounds.get(key); if (had) return had.img;
    const img = mk(W, H); backdrop(img.getContext('2d'), bg.id, cols, bg.seed, W, H); if (keep) grounds.set(key, { img, area: W * H }); return img;
  }
  function helpers(ctx, card, faceId, w, h, { safe = 0, fold = false }) {
    const inch = faceInches(card), px = w / inch.w, t = Math.max(1, unit(w, h) * 2.2); ctx.save();
    if (safe) { const m = safe * px, line = (c, o) => { ctx.strokeStyle = c; ctx.lineDashOffset = o; ctx.strokeRect(m, m, w - m * 2, h - m * 2); }; ctx.lineWidth = t; ctx.setLineDash([t * 4, t * 4]); line('rgba(255,255,255,.75)', 0); line('rgba(67,37,54,.5)', t * 4); }
    if (fold && card.size.fold !== 'none') { const top = card.size.fold === 'top', far = top ? faceId === 'inL' : faceId === 'inL' || faceId === 'back', s = 26 * unit(w, h), f = top ? ctx.createLinearGradient(0, far ? h : 0, 0, far ? h - s : s) : ctx.createLinearGradient(far ? w : 0, 0, far ? w - s : s, 0); f.addColorStop(0, 'rgba(62,18,50,.30)'); f.addColorStop(1, 'rgba(62,18,50,0)'); ctx.fillStyle = f; if (top) ctx.fillRect(0, far ? h - s : 0, w, s); else ctx.fillRect(far ? w - s : 0, 0, s, h); }
    ctx.restore();
  }
  /** everything the face needs, whole. -> Map(item id | 'bg' -> picture) */
  async function collect(card, faceId, { w, h }) {
    const f = faceOf(card, faceId), got = new Map(), jobs = [], take = (id, n) => { if (n) jobs.push(Promise.resolve().then(() => (n.ask ? n.ask() : n.now)).then((v) => { if (v ?? n.now) got.set(id, v ?? n.now); }, () => { if (n.now) got.set(id, n.now); })); };
    if (up() && studio.ready) await studio.ready.catch(() => {});
    take('bg', groundNeed(f.bg, w, h)); for (const it of f.items) { if (it.t === 'txt') jobs.push(loadFont(it.font, it.weight, it.text)); else take(it.id, need(it, w, h)); }
    await Promise.all(jobs); return got;
  }
  const turned = (it, b, w, h) => { const a = it.rot * RAD, x = (b.x0 + b.x1) / 2, y = (b.y0 + b.y1) / 2; return { cx: it.x * w + x * Math.cos(a) - y * Math.sin(a), cy: it.y * h + x * Math.sin(a) + y * Math.cos(a), w: b.x1 - b.x0, h: b.y1 - b.y0, rot: it.rot }; };
  const stuck = (img, x, y, r) => { const m = maskOf(img); for (const [p, q] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [0.7, 0.7], [-0.7, 0.7], [0.7, -0.7], [-0.7, -0.7]]) { const i = Math.floor((x + p * r) / m.fx), j = Math.floor((y + q * r) / m.fy); if (i >= 0 && j >= 0 && i < m.W && j < m.H && m.a[j * m.W + i] > 40) return true; } return false; };

  const picture = {
    draw(ctx, card, faceId, { w, h, guides, hide, onload } = {}) { const r = compose(ctx, card, faceId, { w, h, hide, onload }); if (guides) helpers(ctx, card, faceId, w, h, guides); return r; },
    async ready(card, faceId, size) { await collect(card, faceId, size); },
    async render(card, faceId, w, h, { bare = false } = {}) {
      w = Math.round(w); h = Math.round(h); const got = await collect(card, faceId, { w, h }), big = w * h > 2.5e6; if (big) { grounds.cut(3e6); sprites.cut(3e6); }
      const c = mk(w, h), keep = !big && w * h < 3e5; compose(c.getContext('2d'), card, faceId, { w, h, bare, got, keep }); return c;
    },
    bounds(card, faceId, it, { w, h }) { if (!it || it.t === 'pnt') return null; const b = boxOf(it, w, h); if (!b) return null; const r = turned(it, b, w, h); if (it.t === 'txt') { const { B } = lettering(it, w, h); if (B?.tip) r.tip = { x: it.tail.x * w, y: it.tail.y * h }; } return r; },
    hit(card, faceId, px, py, { w, h }) {
      const U = unit(w, h), r = Math.max(5, 11 * U), l = faceOf(card, faceId).items;
      for (let i = l.length - 1; i >= 0; i--) {
        const it = l[i]; if (it.t === 'pnt') continue; const b = boxOf(it, w, h); if (!b) continue;
        const a = -it.rot * RAD, dx = px - it.x * w, dy = py - it.y * h, x = dx * Math.cos(a) - dy * Math.sin(a), y = dx * Math.sin(a) + dy * Math.cos(a), gx = Math.max(r * 0.5, (22 - (b.x1 - b.x0)) / 2), gy = Math.max(r * 0.5, (22 - (b.y1 - b.y0)) / 2), inside = x > b.x0 - gx && x < b.x1 + gx && y > b.y0 - gy && y < b.y1 + gy;
        if (it.t === 'txt') { if (inside) return it; if (it.box !== 'none' && it.tail) { const o = wordSprite(it, w, h, true); if (stuck(o.img, x / o.k - o.x, y / o.k - o.y, r * 0.6 / o.k)) return it; } continue; }
        if (!inside) continue; const X = it.flip && it.t !== 'fig' ? -x : x;
        if (it.t === 'stk' && it.s.startsWith('cut.')) { const o = cutSprite(it.s, it.tint, STICKERS[it.s].size * it.k * U, U, true); if (stuck(o.img, X / o.k - o.x, y / o.k - o.y, r / o.k)) return it; continue; }
        const n = need(it, w, h)?.now; if (!n) return it; try { if (it.t === 'pic') { const q = n.width / (b.x1 - b.x0); if (stuck(n, X * q + n.width / 2, y * q + n.height / 2, r * q)) return it; continue; } const q = n.ppu / (it.k * U); if (stuck(n.img, X * q + n.ax, y * q + n.ay, r * q)) return it; } catch { return it; }
      }
      return null;
    },
    swatch(bg, w, h) {
      const c = mk(w, h), x = c.getContext('2d'); x.fillStyle = '#FFFDF8'; x.fillRect(0, 0, c.width, c.height); const g = { colors: [], seed: 1, ...bg };
      if (g.id === 'none') grain(x, c.width, c.height, unit(w, h)); else if (g.id.startsWith('scene.')) { const n = groundNeed(g, w, h); if (n?.now) { const s = Math.max(w / n.now.width, h / n.now.height); x.drawImage(n.now, (w - n.now.width * s) / 2, (h - n.now.height * s) / 2, n.now.width * s, n.now.height * s); } else { x.fillStyle = '#E8DCC6'; x.fillRect(0, 0, w, h); c.pending = true; if (n) want(n.key, n.ask); } } else backdrop(x, g.id, bgColors(g), g.seed, c.width, c.height);
      return c;
    },
    cut(s, tint, px) { const c = mk(px, px), p = cutPieces(s, tint || null), W = p.x1 - p.x0, H = p.y1 - p.y0, tall = px * 0.88 * Math.min(1, H / W), o = cutSprite(s, tint || null, tall, tall / STICKERS[s].size, false, true); put(c.getContext('2d'), { x: 0.5, y: 0.49, rot: 0 }, o, px, px, false); return c; },
    /** more than the contract asks: how the words were broken into lines (what a text box over them should copy), and what is being kept */
    lines(it) { return lettering({ ...it, box: 'none' }, 1000, 1000).L.lines.map((l) => l.text); },
    get kept() { return { grounds: grounds.area, sprites: sprites.area, autos: autos.area }; },
    forget() { grounds.clear(); sprites.clear(); autos.clear(); layouts.clear(); },
  };
  return picture;
}
