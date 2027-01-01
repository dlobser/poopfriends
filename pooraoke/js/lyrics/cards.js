// The cards: slabs of clay with words standing on them. A card is made once, on a canvas of its own, and then only copied.
import { sheet, pen, layout, stamp, bead, wide, INK } from './look.js';

const TITLE = 'Pooraoke';
const C = { purple: ['#9a56a2', '#6e3a76'], teal: ['#2f8a93', '#1b5a63'], pink: ['#f5558f', '#d01e66'], yellow: ['#fbc94e', '#e9a020'], mint: ['#82d3a1', '#4fa873'], tan: ['#ec9152', '#c9642a'], paper: ['#faf1df', '#e3d2b2'] };
const rnd = (seed) => () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };

let grain = null;
function skin() {                                  // thumbed clay: soft lumps and a little grit, grey, laid over the colour
  if (grain) return grain;
  const n = 192, c = sheet(n, n), g = pen(c), r = rnd(7);
  for (let i = 0; i < 90; i++) {
    const x = r() * n, y = r() * n, s = 8 + r() * 26, a = 0.05 + r() * 0.05, w = r() < 0.5 ? '255,255,255' : '40,8,34';
    for (const dx of [-n, 0, n]) for (const dy of [-n, 0, n]) { const X = x + dx, Y = y + dy; if (X < -s || X > n + s || Y < -s || Y > n + s) continue; const f = g.createRadialGradient(X, Y, 0, X, Y, s); f.addColorStop(0, `rgba(${w},${a})`); f.addColorStop(1, `rgba(${w},0)`); g.fillStyle = f; g.fillRect(X - s, Y - s, s * 2, s * 2); }
  }
  for (let i = 0; i < 260; i++) { g.fillStyle = r() < 0.5 ? 'rgba(255,255,255,.12)' : 'rgba(40,8,34,.12)'; g.fillRect(r() * n, r() * n, 1.5, 1.5); }
  return (grain = c);
}

// a rounded slab whose edge was cut by hand
function outline(g, x, y, w, h, r, seed, wob) {
  const q = rnd(seed), a = q() * 6, b = q() * 6, pts = []; r = Math.min(r, w / 2, h / 2);
  const step = Math.max(4, r / 6), side = (x0, y0, x1, y1) => { const n = Math.max(1, Math.round(Math.hypot(x1 - x0, y1 - y0) / step)); for (let i = 0; i < n; i++) pts.push([x0 + (x1 - x0) * i / n, y0 + (y1 - y0) * i / n]); };
  const bend = (cx, cy, t) => { for (let i = 0; i < 9; i++) { const k = t + (i / 9) * Math.PI / 2; pts.push([cx + Math.cos(k) * r, cy + Math.sin(k) * r]); } };
  side(x + r, y, x + w - r, y); bend(x + w - r, y + r, -Math.PI / 2); side(x + w, y + r, x + w, y + h - r); bend(x + w - r, y + h - r, 0);
  side(x + w - r, y + h, x + r, y + h); bend(x + r, y + h - r, Math.PI / 2); side(x, y + h - r, x, y + r); bend(x + r, y + r, Math.PI);
  let far = 0; const L = 2 * (w + h);
  pts.forEach((p, i) => { const o = pts[(i || pts.length) - 1]; if (i) far += Math.hypot(p[0] - o[0], p[1] - o[1]); const k = (far / L) * 2 * Math.PI, m = wob * (Math.sin(k * 5 + a) + 0.7 * Math.sin(k * 11 + b)), dx = p[0] - (x + w / 2), dy = p[1] - (y + h / 2), d = Math.hypot(dx, dy) || 1; p.push(p[0] + dx / d * m, p[1] + dy / d * m); });
  g.beginPath(); pts.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](p[2], p[3])); g.closePath();
}

function slab(g, x, y, w, h, u, colour, seed, { r = 46, sunk = false } = {}) {
  r *= u; const wob = Math.min(1.5 * u, Math.min(w, h) * 0.02), path = (k) => outline(k, x, y, w, h, r, seed, wob);
  if (!sunk) { g.save(); g.shadowColor = 'rgba(20,4,18,.55)'; g.shadowBlur = 26 * u; g.shadowOffsetX = 6 * u; g.shadowOffsetY = 14 * u; g.fillStyle = colour[1]; path(g); g.fill(); g.restore(); }
  g.save(); path(g); g.clip();
  const f = g.createLinearGradient(x, y, x + w * 0.25, y + h); f.addColorStop(0, colour[0]); f.addColorStop(1, colour[1]); g.fillStyle = f; g.fillRect(x - 9 * u, y - 9 * u, w + 18 * u, h + 18 * u);
  g.save(); g.scale(u * 1.6, u * 1.6); g.fillStyle = g.createPattern(skin(), 'repeat'); g.fillRect((x - 9 * u) / (u * 1.6), (y - 9 * u) / (u * 1.6), (w + 18 * u) / (u * 1.6), (h + 18 * u) / (u * 1.6)); g.restore();
  // the rims: the shadow of everything that is not the slab, falling in from one side and then the other (the thing itself is drawn far off to the left, or its edge would show as a hairline)
  const d = sunk ? -1 : 1, far = w + 600 * u, rim = (c, o, b) => { g.save(); g.translate(-far, 0); g.shadowColor = c; g.shadowBlur = b * u; g.shadowOffsetX = far + d * o * u; g.shadowOffsetY = d * o * 1.2 * u; g.fillStyle = '#000'; path(g); g.rect(x - 200 * u, y - 200 * u, w + 400 * u, h + 400 * u); g.fill('evenodd'); g.restore(); };
  rim('rgba(40,6,34,.5)', -7, 16); rim('rgba(255,255,255,.5)', 5, 9);
  g.restore();
}

/* ------------------------------------------------------------------ what is on each. Everything in units: `u` px each */
const text = (g, s, x, y, max, size, colour, opt = {}) => { const l = layout(s, max, size, { most: 1, ...opt }); stamp(g, l, x, y, colour, opt); return l; };
const pip = (g, x, y, r, c) => { const b = bead(r, c); g.drawImage(b, x - b.width / 2, y - b.height / 2); };
const str = (s) => String(s ?? '').replace(/\s+/g, ' ').trim();

const KINDS = {
  title(card, u, tall) {
    const W = (tall ? 860 : 1040) * u, name = layout(str(card.title) || 'A song', W - 130 * u, 118 * u, { most: 3, lead: 1.1 }), artist = str(card.artist), by = str(card.by);
    const H = 62 * u + name.h + (artist ? 74 * u : 0) + (by ? 88 * u : 0) + 30 * u;
    return { W, H, x: 0.5, y: tall ? 0.3 : 0.27, draw(g, x, y) {      // above the friends' heads: they are who the card is about
      slab(g, x, y, W, H, u, C.purple, 11);
      stamp(g, name, x + W / 2, y + 50 * u, INK.bone); let q = y + 58 * u + name.h;
      if (artist) { text(g, artist, x + W / 2, q, W - 160 * u, 52 * u, INK.yellow); q += 78 * u; }
      if (by) { const s = `sung by ${by}`, l = layout(s, W - 240 * u, 42 * u, { most: 1 }), w = l.w + 84 * u, h = 74 * u; slab(g, x + W / 2 - w / 2, q, w, h, u, C.pink, 5, { r: 34 }); stamp(g, l, x + W / 2, q + (h - l.h) / 2, INK.bone); }
    } };
  },
  score(card, u, tall) {
    const W = 680 * u, by = str(card.by), n = Math.round(+card.score || 0), H = (404 + (by ? 58 : 0)) * u, rank = n >= 93 ? 5 : n >= 80 ? 4 : n >= 60 ? 3 : n >= 40 ? 2 : 1;
    return { W, H, x: 0.5, y: tall ? 0.3 : 0.29, draw(g, x, y) {      // smaller and higher than it was: it hid the friends' heads while they cheered
      slab(g, x, y, W, H, u, C.teal, 23);
      let q = y + 34 * u;
      if (by) { text(g, by, x + W / 2, q, W - 120 * u, 46 * u, INK.bone); q += 58 * u; }
      slab(g, x + W / 2 - 200 * u, q, 400 * u, 190 * u, u, ['#174a52', '#236b75'], 9, { r: 50, sunk: true });
      text(g, String(n), x + W / 2, q + 6 * u, 370 * u, 164 * u, INK.yellow); q += 208 * u;
      for (let i = 0; i < 5; i++) pip(g, x + W / 2 + (i - 2) * 60 * u, q + 14 * u, 17 * u, i < rank ? INK.pink : null);
      text(g, str(card.rating), x + W / 2, q + 46 * u, W - 90 * u, 70 * u, INK.bone);
    } };
  },
  idle(card, u, tall) {
    const next = (card.next || []).filter((n) => n && str(n.title)).slice(0, 3), W = 860 * u, H = (330 + (next.length ? 66 + next.length * 66 : 0)) * u;
    return { W, H, x: 0.5, y: tall ? 0.28 : next.length ? 0.38 : 0.32, draw(g, x, y) {
      slab(g, x, y, W, H, u, C.pink, 31);
      text(g, TITLE, x + W / 2, y + 34 * u, W - 90 * u, 168 * u, INK.bone);
      let q = y + 226 * u;
      text(g, 'pick a song', x + W / 2, q, W - 120 * u, 60 * u, INK.yellow); q += 92 * u;
      if (next.length) {
        const h = (40 + next.length * 66) * u; slab(g, x + 40 * u, q, W - 80 * u, h, u, ['#a8124e', '#c92465'], 3, { r: 34, sunk: true });
        next.forEach((n, i) => {
          const Y = q + (20 + i * 66) * u, by = str(n.by), room = W - 80 * u - 110 * u;
          pip(g, x + 84 * u, Y + 33 * u, 13 * u, i ? null : INK.yellow);
          const who = by ? layout(by, room * 0.36, 40 * u, { most: 1 }) : null, name = layout(cut(str(n.title), (room - (who ? who.w + 30 * u : 0)) / (36 * u)), room - (who ? who.w + 30 * u : 0), 44 * u, { most: 1 });
          stamp(g, name, x + 116 * u, Y + (66 * u - name.h) / 2, INK.bone, { align: 'left' });
          if (who) stamp(g, who, x + W - 74 * u, Y + (66 * u - who.h) / 2, INK.yellow, { align: 'right' });
        });
      }
    } };
  },
  next(card, u) { return strip(u, C.yellow, 'next', str(card.title), str(card.by), INK.ink, ['#a8124e', '#8c0f42'], 1, 41); },
  jukebox(card, u) { return strip(u, C.mint, 'jukebox', str(card.title), str(card.artist), INK.ink, ['#17626b', '#0f434b'], 0, 43); },
  lost(card, u) {
    const l = layout('waiting for the control window', 620 * u, 38 * u, { most: 2 }), W = l.w + 130 * u, H = l.h + 44 * u;
    return { W, H, x: 0.5, y: 1, draw(g, x, y) { slab(g, x, y, W, H, u, C.tan, 51, { r: 34 }); pip(g, x + 46 * u, y + H / 2, 13 * u, INK.yellow); stamp(g, l, x + W / 2 + 22 * u, y + (H - l.h) / 2, INK.bone); } };
  },
  paused(card, u) {
    const l = layout('paused', 600 * u, 78 * u, { most: 1 }), W = l.w + 230 * u, H = 150 * u;
    return { W, H, x: 0.5, y: 0.42, draw(g, x, y) {
      slab(g, x, y, W, H, u, C.paper, 61, { r: 50 });
      for (const k of [0, 1]) slab(g, x + (54 + k * 38) * u, y + 42 * u, 24 * u, 66 * u, u, C.pink, 63 + k, { r: 9 });
      stamp(g, l, x + 158 * u, y + (H - l.h) / 2, INK.ink, { align: 'left', shadow: 0.12 });
    } };
  },
};
const cut = (s, em) => { if (wide(s) <= em) return s; const all = [...s]; while (all.length > 4 && wide(all.join('') + '…') > em) all.pop(); return all.join('').trimEnd() + '…'; };
function strip(u, colour, tag, title, who, ink, tagInk, x, seed) {
  const MAX = 480 * u, t = layout(cut(title || '…', MAX / (40 * u) * 1.12), MAX, 46 * u, { most: 1 }), w = who ? layout(cut(who, MAX / (30 * u) * 1.12), MAX, 34 * u, { most: 1 }) : null, k = layout(tag, MAX, 30 * u, { most: 1 });
  const W = Math.max(t.w, w ? w.w : 0, k.w + 40 * u, 200 * u) + 76 * u, H = (w ? 158 : 118) * u;
  return { W, H, x, y: 1, draw(g, X, Y) {
    slab(g, X, Y, W, H, u, colour, seed, { r: 34 });
    pip(g, X + 48 * u, Y + 34 * u, 9 * u, INK.pink); stamp(g, k, X + 68 * u, Y + 17 * u, tagInk, { align: 'left', shadow: 0.1 });
    stamp(g, t, X + 38 * u, Y + 52 * u, ink, { align: 'left', shadow: 0.12 });
    if (w) stamp(g, w, X + 38 * u, Y + 104 * u, tagInk, { align: 'left', shadow: 0.12 });
  } };
}

/* ------------------------------------------------------------------ */
export const CARD_KINDS = Object.keys(KINDS);
/** what makes one card another (its fade does not) */
export const cardKey = (W, H, card) => `${W}x${H}|${card.kind}|${str(card.title)}|${str(card.artist)}|${str(card.by)}|${card.score}|${str(card.rating)}|${card.kind === 'idle' ? (card.next || []).slice(0, 3).map((n) => `${str(n?.title)}/${str(n?.by)}`).join('|') : ''}`;
/** a card for a canvas of W x H, pressed: { s (the picture), x, y, w, h (where it goes), rise } */
export function makeCard(W, H, card) {
  const tall = W < H * 1.25, corner = card.kind === 'next' || card.kind === 'jukebox' || card.kind === 'lost', u = tall ? Math.min(W, H) / (corner ? 800 : 940) : Math.min(W / 1600, H / 900);
  const c = KINDS[card.kind](card, u, tall), fit = Math.min(1, W * 0.94 / c.W, H * 0.9 / c.H), pad = Math.ceil(46 * u), s = sheet(c.W + pad * 2, c.H + pad * 2);
  c.draw(pen(s), pad, pad);
  const edge = 30 * u, w = c.W * fit, h = c.H * fit, x = c.x === 0.5 ? (W - w) / 2 : c.x ? W - edge - w : edge, y = c.y === 1 ? H - edge - h : Math.max(edge, H * c.y - h / 2);
  return { s, x: x - pad * fit, y: y - pad * fit, w: s.width * fit, h: s.height * fit, rise: 26 * u };
}
