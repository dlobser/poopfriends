// The theatre around the picture, drawn on the stage canvas: hand-cut curtains with tie-backs, the
// scalloped valance, the dotted apron with its footlights and (when there is room below) the heads
// of the audience, and the pool of light that waits on an empty stage.
//
// Everything repeating (curtain folds, scallops, dots) is a small tile painted once per layout and
// laid with a canvas pattern, so a frame costs a handful of fills however far the theatre extends
// beyond the picture. World coordinates; the stage has already applied the camera.

import { INK, clamp, EASE_IO } from './set.js';

const PINK = '#FF4FA3', YEL = '#FFD23F', PAPER = '#FFF8E7', MID = '#5B2A9D', PUR = '#7C3AED';
const TAU = Math.PI * 2;

export function createTheatre({ geo, reduced = () => false }) {
  let k = 2, bw = 3, folds = null, vfolds = null, scallop = null, dots = null, key = '';
  const bulbGlow = document.createElement('canvas'), pool = document.createElement('canvas');
  bulbGlow.width = bulbGlow.height = pool.width = pool.height = 64;
  {
    const c = bulbGlow.getContext('2d'), g = c.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, 'rgba(255,244,190,.8)'); g.addColorStop(0.55, 'rgba(255,210,63,.3)'); g.addColorStop(1, 'rgba(255,210,63,0)');
    c.fillStyle = g; c.fillRect(0, 0, 64, 64);
    const p = pool.getContext('2d'), q = p.createRadialGradient(32, 32, 0, 32, 32, 32);
    q.addColorStop(0, 'rgba(255,248,231,.95)'); q.addColorStop(0.58, 'rgba(255,210,63,.75)'); q.addColorStop(0.82, 'rgba(255,210,63,.28)'); q.addColorStop(1, 'rgba(255,210,63,0)');
    p.fillStyle = q; p.fillRect(0, 0, 64, 64);
  }

  // a tile w x h CSS pixels, painted at k device pixels each
  function tile(w, h, paint) {
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(w * k)); c.height = Math.max(1, Math.round(h * k));
    const x = c.getContext('2d');
    x.scale(c.width / w, c.height / h);
    paint(x);
    return { c, w, h, pat: null };
  }
  // fill (x, y, w, h) with a tile whose pattern starts at (ox, oy)
  function lay(c, t, x, y, w, h, ox = x, oy = y) {
    if (w <= 0 || h <= 0) return;
    t.pat ??= c.createPattern(t.c, 'repeat');
    const sx = t.c.width / t.w, sy = t.c.height / t.h;
    c.save();
    c.translate(ox, oy);
    c.scale(1 / sx, 1 / sy);
    c.fillStyle = t.pat;
    c.fillRect((x - ox) * sx, (y - oy) * sy, w * sx, h * sy);
    c.restore();
  }

  // Tiles follow the curtain width, the valance depth and how sharp the canvas is.
  function layout(scale) {
    const { cw, vd, set } = geo;
    bw = clamp(Math.round(set.h / 90), 3, 6);
    const nk = clamp(Math.ceil(scale * 2), 2, 6), nkey = `${nk}|${cw.toFixed(1)}|${vd.toFixed(1)}|${bw}`;
    if (nkey === key) return;
    key = nkey; k = nk;
    for (const t of [folds, vfolds, scallop, dots]) if (t) t.c.width = t.c.height = 0;      // the old tiles are emptied, not left for the collector
    folds = tile(cw * 0.31, 4, (x) => { x.fillStyle = 'rgba(26,16,35,.3)'; x.fillRect(cw * 0.25, 0, cw * 0.06, 4); });
    vfolds = tile(vd * 1.3, 4, (x) => { x.fillStyle = 'rgba(26,16,35,.26)'; x.fillRect(vd * 1.1, 0, vd * 0.2, 4); });
    scallop = tile(vd * 1.7, vd, (x) => {
      x.fillStyle = INK; x.beginPath(); x.arc(vd * 0.85, 0, vd * 0.7 + bw, 0, Math.PI); x.fill();
      x.fillStyle = PINK; x.beginPath(); x.arc(vd * 0.85, 0, vd * 0.7, 0, Math.PI); x.fill();
    });
    dots = tile(15, 15, (x) => {
      x.fillStyle = PUR;
      for (const [dx, dy] of [[7.5, 7.5], [0, 0], [15, 0], [0, 15], [15, 15]]) { x.beginPath(); x.arc(dx, dy, 1.9, 0, TAU); x.fill(); }
    });
  }

  function curtain(c, side) {
    const { set, cw, ah, ext } = geo, h = set.h - ah, y = set.y, rx = cw * 0.64, ry = h * 0.22;
    // the cloth out in the wings
    const wx = side < 0 ? set.x - ext : set.x + set.w - 1;
    if (ext > 0) { c.fillStyle = PINK; c.fillRect(wx, y, ext + 1, h * 1.7); lay(c, folds, wx, y, ext + 1, h * 1.7); }
    // the curtain itself: square at the wall, a long curve at the bottom towards the stage
    const shape = (inset) => {
      const x0 = side < 0 ? set.x : set.x + set.w, dir = -side, w = cw - inset, hh = h - inset, a = Math.max(1, rx - inset), b = Math.max(1, ry - inset);
      c.beginPath();
      c.moveTo(x0, y);
      c.lineTo(x0 + dir * w, y);
      c.lineTo(x0 + dir * w, y + hh - b);
      c.ellipse(x0 + dir * (w - a), y + hh - b, a, b, 0, dir > 0 ? 0 : Math.PI, Math.PI / 2, dir < 0);
      c.lineTo(x0, y + hh);
      c.closePath();
    };
    c.fillStyle = INK; shape(0); c.fill();
    c.save();
    shape(bw); c.clip();
    const left = side < 0 ? set.x : set.x + set.w - cw;
    c.fillStyle = PINK; c.fillRect(left, y, cw, h);
    lay(c, folds, left, y, cw, h, side < 0 ? left : left + bw);
    c.restore();
    // tie-back rope
    const rh = Math.max(9, cw * 0.3), rw = cw * 1.02, rxm = side < 0 ? set.x + cw * 0.61 : set.x + set.w - cw * 0.61, rym = y + h * 0.57 + rh / 2;
    c.save();
    c.translate(rxm, rym);
    c.rotate(side * 7 * Math.PI / 180);
    c.fillStyle = INK; rr(c, -rw / 2, -rh / 2, rw, rh, rh * 0.46); c.fill();
    c.fillStyle = YEL; rr(c, -rw / 2 + bw, -rh / 2 + bw, rw - 2 * bw, rh - 2 * bw, Math.max(1, rh * 0.46 - bw)); c.fill();
    c.restore();
  }
  function rr(c, x, y, w, h, r) {
    c.beginPath();
    if (w <= 0 || h <= 0) return;
    r = Math.max(0, Math.min(r, w / 2, h / 2));
    c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r);
    c.closePath();
  }

  // st: { now, playing, bar (seconds), footMode, crowd (bitmap handle or null), calm }
  function drawPros(c, st) {
    const { set, cw, vd, ah, ext, H } = geo;
    if (!folds) return;
    curtain(c, -1);
    curtain(c, 1);

    // apron
    const ax = set.x - ext, ay = set.y + set.h - ah, aw = set.w + ext * 2, below = H - (set.y + set.h);
    c.fillStyle = MID; c.fillRect(ax, ay, aw, ah + ext);
    lay(c, dots, ax, ay + bw, aw, ah + ext - bw);
    c.fillStyle = INK; c.fillRect(ax, ay, aw, bw);
    if (below > 60 && st.crowd?.bmp) {
      const ch = Math.min(below * 0.6, 120), tw = ch * 5, top = ay + ah + below - ch;
      for (let x = ax + (aw - tw) / 2 - Math.ceil((aw - tw) / 2 / tw) * tw; x < ax + aw; x += tw) c.drawImage(st.crowd.bmp, x, top, tw + 0.5, ch);
    }

    // footlights
    const fh = ah * 0.95, fx = set.x + cw * 0.9, fw = set.w - cw * 1.8, base = set.y + set.h - ah + bw, bulb = fh * 1.7;
    const n = clamp(Math.round(fw / (ah * 4.2)), 5, 15), gap = (fw - n * bulb) / n;
    const chase = st.playing && !reduced() && !st.calm, t = st.now / 1000, bar = Math.max(0.8, st.bar || 1.6);
    const restGlow = geo.night ? 0.62 : 0.34, pw = bulb - 2 * bw, ph = fh - bw;
    for (let i = 0; i < n; i++) {
      const cx = fx + gap / 2 + i * (bulb + gap) + bulb / 2, kk = i / n;
      let a = restGlow;
      if (chase) {
        const p = st.footMode === 'fl-all' ? (t / (bar * 2)) % 1 : (t / bar + (st.footMode === 'fl-rev' ? 1 - kk : kk)) % 1;
        a = p < 0.12 ? 0.3 + 0.65 * (p / 0.12) : p < 0.45 ? 0.95 - 0.65 * ((p - 0.12) / 0.33) : 0.3;
      }
      c.fillStyle = INK; c.beginPath(); c.ellipse(cx, base, bulb / 2, fh, 0, Math.PI, TAU); c.fill();
      c.fillStyle = i % 3 === 0 ? PAPER : YEL; c.beginPath(); c.ellipse(cx, base, bulb / 2 - bw, fh - bw, 0, Math.PI, TAU); c.fill();
      c.globalAlpha = a;
      c.drawImage(bulbGlow, cx - pw * 2.4, base + ph * 0.6 - ph * 5.2, pw * 4.8, ph * 5.2);
      c.globalAlpha = 1;
    }

    // valance: cloth, a yellow band, scallops
    const vx = set.x - ext, vy = set.y - ext, vw = set.w + ext * 2, vh = vd + ext, clothH = vh - vd + 1;
    c.fillStyle = PINK; c.fillRect(vx, vy, vw, clothH);
    lay(c, vfolds, vx, vy, vw, clothH);
    const by = vy + vh - vd * 1.4 + 1;
    c.fillStyle = INK; c.fillRect(vx, by, vw, vd * 0.4);
    c.fillStyle = YEL; c.fillRect(vx, by + bw, vw, vd * 0.4 - 2 * bw);
    lay(c, scallop, vx, vy + vh - vd, vw, vd, vx + (vw - vd * 1.7) / 2 - Math.ceil(vw / (vd * 1.7)) * vd * 1.7, vy + vh - vd);
  }

  // The invitation on an empty stage: a pool of light where the first player will stand. Set coordinates.
  function drawInvite(c, now) {
    const { set, ah, floorY } = geo;
    const depth = set.h - ah - (floorY - set.y), iw = Math.min(set.w * 0.42, depth * 3.4), ih = Math.min(depth * 0.56, iw * 0.34);
    const x = (set.w - iw) / 2, y = floorY - set.y + depth * 0.5 - ih / 2;
    // the beam coming down
    const g = c.createLinearGradient(0, y + ih * 0.5 - ih * 5.6, 0, y + ih * 0.5);
    g.addColorStop(0, 'rgba(255,248,231,0)'); g.addColorStop(1, 'rgba(255,248,231,.34)');
    const bx = x + iw * 0.14, bwid = iw * 0.72, top = y + ih * 0.5 - ih * 5.6;
    c.fillStyle = g;
    c.beginPath(); c.moveTo(bx + bwid * 0.4, top); c.lineTo(bx + bwid * 0.6, top); c.lineTo(bx + bwid, y + ih * 0.5); c.lineTo(bx, y + ih * 0.5); c.closePath(); c.fill();
    // the pool, breathing
    const p = reduced() ? 0.5 : (now / 2200) % 1, u = EASE_IO(p < 0.5 ? p * 2 : 2 - p * 2), s = 0.9 + 0.16 * u;
    c.globalAlpha = 0.72 + 0.28 * u;
    c.drawImage(pool, x + iw / 2 - iw * s / 2, y + ih / 2 - ih * s / 2, iw * s, ih * s);
    // a dashed ring: stand here
    c.globalAlpha = 0.55;
    c.strokeStyle = INK; c.lineWidth = bw; c.setLineDash([bw * 2.4, bw * 2]);
    c.beginPath(); c.ellipse(x + iw / 2, y + ih / 2, iw * 0.38 - bw / 2, ih * 0.36 - bw / 2, 0, 0, TAU); c.stroke();
    c.setLineDash([]);
    c.globalAlpha = 1;
  }

  return { layout, drawPros, drawInvite, ink: () => bw };
}
