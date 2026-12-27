// The theatre around the picture, modelled in clay like the band in it: thick curtains with rounded folds,
// a rope of clay round each, a fringe of thumb-pressed scallops along the top, a chocolate-brown apron with
// footlights like jelly domes and (when there is room below) the heads of the audience, and the pool of light
// that waits on an empty stage. No ink lines: everything is shaded, light from the upper left.
//
// Everything repeating (folds, scallops, the apron's grain, a footlight) is a small tile painted once per layout
// and laid with a canvas pattern, so a frame costs a handful of fills however far the theatre extends
// beyond the picture. World coordinates; the stage has already applied the camera.

import { clamp, EASE_IO } from './set.js';
import { lump } from './props.js';

const CLOTH = ['#f0569b', '#c92f78', '#7c1650'], TEAL = ['#6fd0c6', '#2f9a95', '#14575a'], WOOD = ['#6b3d2a', '#51291c', '#331710'];
const TAU = Math.PI * 2;

export function createTheatre({ geo, reduced = () => false }) {
  let k = 2, bw = 3, folds = null, vfolds = null, scallop = null, dots = null, bulbs = null, rope = null, key = '';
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
    for (const t of [folds, vfolds, scallop, dots, rope, ...(bulbs ?? [])]) if (t) t.c.width = t.c.height = 0;      // the old tiles are emptied, not left for the collector
    // one rounded fold: light on its left shoulder, deep shade in the crease
    const fold = (x, w) => {
      const g = x.createLinearGradient(0, 0, w, 0);
      g.addColorStop(0, CLOTH[2]); g.addColorStop(0.14, CLOTH[1]); g.addColorStop(0.38, CLOTH[0]); g.addColorStop(0.62, CLOTH[1]); g.addColorStop(1, CLOTH[2]);
      x.fillStyle = g; x.fillRect(0, 0, w, 4);
    };
    folds = tile(cw * 0.31, 4, (x) => fold(x, cw * 0.31));
    vfolds = tile(vd * 1.7, 4, (x) => fold(x, vd * 1.7));
    scallop = tile(vd * 1.7, vd, (x) => {
      const r = vd * 0.84, m = vd * 0.85;
      x.fillStyle = 'rgba(30,8,24,.3)'; x.beginPath(); x.ellipse(m + vd * 0.05, vd * 0.06, r, r, 0, 0, Math.PI); x.fill();
      const g = x.createRadialGradient(m - r * 0.35, r * 0.12, r * 0.05, m, 0, r);
      g.addColorStop(0, '#ff8fbe'); g.addColorStop(0.45, CLOTH[0]); g.addColorStop(0.8, CLOTH[1]); g.addColorStop(1, CLOTH[2]);
      x.fillStyle = g; x.beginPath(); x.ellipse(m, 0, r * 0.97, r * 0.9, 0, 0, Math.PI); x.fill();
    });
    dots = tile(46, 23, (x) => {                 // the apron: dark clay, patted flat
      x.fillStyle = WOOD[1]; x.fillRect(0, 0, 46, 23);
      for (const [px, py, r] of [[10, 7, 8], [33, 5, 7], [23, 17, 9], [43, 18, 6]]) { const g = x.createRadialGradient(px - 2, py - 2, 0, px, py, r); g.addColorStop(0, 'rgba(130,80,56,.38)'); g.addColorStop(1, 'rgba(130,80,56,0)'); x.fillStyle = g; x.fillRect(0, 0, 46, 23); }
    });
    rope = tile(cw * 1.1, Math.max(9, cw * 0.3), (x) => {
      const w = cw * 1.1, h = Math.max(9, cw * 0.3), n = 6;
      for (let i = 0; i < n; i++) lump(x, w * ((i + 0.5) / n), h / 2, w / n * 0.72, h * 0.44, TEAL, 0.5);
    });
    const bh = geo.ah * 0.95;
    bulbs = [['#ffffff', '#fff0cf', '#cfa36a'], ['#fff3b0', '#ffc93c', '#c07a14']].map((tone) => tile(bh * 1.7, bh, (x) => { lump(x, bh * 0.85, bh, bh * 0.82, bh * 0.94, tone); }));
  }

  function curtain(c, side) {
    const { set, cw, ah, ext } = geo, h = set.h - ah, y = set.y, rx = cw * 0.64, ry = h * 0.22;
    // the cloth out in the wings
    const wx = side < 0 ? set.x - ext : set.x + set.w - 1;
    if (ext > 0) { lay(c, folds, wx, y, ext + 1, h * 1.7); }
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
    // its shadow on the scene behind, then the cloth, rounded at its edge
    const x0 = side < 0 ? set.x : set.x + set.w, sw = cw * 0.5, left = side < 0 ? set.x : set.x + set.w - cw, edge = x0 - side * cw;
    const dim = c.globalAlpha;
    c.globalAlpha = dim * 0.42;
    c.drawImage(cast(side), Math.min(edge, edge - side * sw), y, sw, h - ry * 0.3);
    c.globalAlpha = dim;
    c.save();
    shape(0); c.clip();
    lay(c, folds, left, y, cw, h, left, y);
    const low = c.createLinearGradient(0, y + h * 0.62, 0, y + h);
    low.addColorStop(0, 'rgba(50,6,40,0)'); low.addColorStop(1, 'rgba(50,6,40,.5)');
    c.fillStyle = low; c.fillRect(left, y + h * 0.62, cw, h * 0.38);
    c.restore();
    // tie-back: a rope of clay
    c.save();
    c.translate(side < 0 ? set.x + cw * 0.55 : set.x + set.w - cw * 0.55, y + h * 0.57 + rope.h / 2);
    c.rotate(side * 7 * Math.PI / 180);
    c.drawImage(rope.c, -rope.w / 2, -rope.h / 2, rope.w, rope.h);
    c.restore();
  }

  // The shadow a curtain throws: dark along its edge, gone half a curtain on, and fading out where it reaches the floor.
  const casts = {};
  function cast(side) {
    if (casts[side]) return casts[side];
    const t = document.createElement('canvas'); t.width = 32; t.height = 128;
    const x = t.getContext('2d'), g = side < 0 ? x.createLinearGradient(0, 0, 32, 0) : x.createLinearGradient(32, 0, 0, 0);
    g.addColorStop(0, 'rgba(26,8,30,1)'); g.addColorStop(1, 'rgba(26,8,30,0)');
    x.fillStyle = g; x.fillRect(0, 0, 32, 128);
    const v = x.createLinearGradient(0, 0, 0, 128); v.addColorStop(0.68, 'rgba(0,0,0,1)'); v.addColorStop(1, 'rgba(0,0,0,0)');
    x.globalCompositeOperation = 'destination-in'; x.fillStyle = v; x.fillRect(0, 0, 32, 128);
    return casts[side] = t;
  }

  // st: { now, playing, bar (seconds), footMode, crowd (bitmap handle or null), calm }
  function drawPros(c, st) {
    const { set, cw, vd, ah, ext, H } = geo;
    if (!folds) return;
    curtain(c, -1);
    curtain(c, 1);

    // apron
    const ax = set.x - ext, ay = set.y + set.h - ah, aw = set.w + ext * 2, below = H - (set.y + set.h);
    lay(c, dots, ax, ay, aw, ah + ext);
    const lip = c.createLinearGradient(0, ay, 0, ay + ah);      // its rounded front edge
    lip.addColorStop(0, 'rgba(255,196,140,.6)'); lip.addColorStop(0.22, 'rgba(255,170,110,.12)'); lip.addColorStop(1, 'rgba(20,4,10,.45)');
    c.fillStyle = lip; c.fillRect(ax, ay, aw, ah);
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
      const b = bulbs[i % 3 === 0 ? 0 : 1];
      c.drawImage(b.c, cx - bulb / 2, base - fh, bulb, fh);
      c.globalAlpha = a;
      c.drawImage(bulbGlow, cx - pw * 2.4, base + ph * 0.6 - ph * 5.2, pw * 4.8, ph * 5.2);
      c.globalAlpha = 1;
    }

    // valance: cloth, a yellow band, scallops
    const vx = set.x - ext, vy = set.y - ext, vw = set.w + ext * 2, vh = vd + ext, clothH = vh - vd + 1;
    const ox = vx + (vw - vd * 1.7) / 2 - Math.ceil(vw / (vd * 1.7)) * vd * 1.7, by = vy + vh - vd * 1.42;
    lay(c, vfolds, vx, vy, vw, clothH, ox, vy);
    lay(c, scallop, vx, vy + vh - vd, vw, vd - 1 / k, ox, vy + vh - vd);       // (a hair short: the next row of the pattern would show)
    const band = c.createLinearGradient(0, by, 0, by + vd * 0.42);
    band.addColorStop(0, TEAL[0]); band.addColorStop(0.45, TEAL[1]); band.addColorStop(1, TEAL[2]);
    c.fillStyle = band; c.fillRect(vx, by, vw, vd * 0.42);
    c.fillStyle = 'rgba(30,6,30,.28)'; c.fillRect(vx, by + vd * 0.42, vw, vd * 0.1);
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
    c.strokeStyle = WOOD[1]; c.lineCap = 'round'; c.lineWidth = bw * 1.6; c.setLineDash([bw * 0.1, bw * 3.2]);
    c.beginPath(); c.ellipse(x + iw / 2, y + ih / 2, iw * 0.38 - bw / 2, ih * 0.36 - bw / 2, 0, 0, TAU); c.stroke();
    c.setLineDash([]);
    c.globalAlpha = 1;
  }

  return { layout, drawPros, drawInvite, ink: () => bw };
}
