// The clay props the stage throws about: flies, the mop (and turds, where the liquid of goo.js cannot be had). Pictures come from the band's clay
// (art.propURL) when it has them; until one has loaded, or for ever if there is none, a little one
// painted here stands in. Every picture is cut to what is in it, so a prop is placed by its own edges:
// { cv, w, h } with w / h its shape. Painted once, stamped for ever.

const TAU = Math.PI * 2;
const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; };

// One lump of clay: round, lit from the upper left, darker and warmer underneath.
export function lump(c, x, y, rx, ry, [hi, mid, lo], turn = 0) {
  c.save();
  c.translate(x, y); c.rotate(turn); c.scale(1, ry / rx);
  const g = c.createRadialGradient(-rx * 0.38, -rx * 0.45, rx * 0.08, 0, 0, rx * 1.08);
  g.addColorStop(0, hi); g.addColorStop(0.45, mid); g.addColorStop(1, lo);
  c.fillStyle = g;
  c.beginPath(); c.arc(0, 0, rx, 0, TAU); c.fill();
  c.restore();
}
const POO = [['#b98152', '#8a5530', '#4d2a18'], ['#a8703f', '#754423', '#3f2112'], ['#c49a5a', '#97682f', '#573416'], ['#94613f', '#64391f', '#341b10']];
const shine = (c, x, y, r) => { c.save(); c.globalAlpha = 0.35; c.fillStyle = '#fff'; c.beginPath(); c.ellipse(x, y, r, r * 0.5, -0.6, 0, TAU); c.fill(); c.restore(); };

const PAINT = {
  'poo.1': (c, n) => { const p = POO[0]; lump(c, n * 0.5, n * 0.76, n * 0.4, n * 0.17, p); lump(c, n * 0.49, n * 0.57, n * 0.29, n * 0.15, p); lump(c, n * 0.51, n * 0.4, n * 0.18, n * 0.12, p); lump(c, n * 0.55, n * 0.27, n * 0.08, n * 0.09, p, 0.5); shine(c, n * 0.36, n * 0.52, n * 0.05); },
  'poo.2': (c, n) => { const p = POO[1]; for (const [x, y, r] of [[0.24, 0.62, 0.15], [0.4, 0.57, 0.18], [0.58, 0.56, 0.18], [0.75, 0.6, 0.15]]) lump(c, n * x, n * y, n * r, n * r * 0.92, p); shine(c, n * 0.36, n * 0.47, n * 0.05); },
  'poo.3': (c, n) => { const p = POO[2]; lump(c, n * 0.5, n * 0.6, n * 0.32, n * 0.27, p); lump(c, n * 0.62, n * 0.42, n * 0.17, n * 0.15, p); shine(c, n * 0.4, n * 0.48, n * 0.06); },
  'poo.4': (c, n) => { const p = POO[3]; lump(c, n * 0.5, n * 0.72, n * 0.36, n * 0.17, p, -0.1); lump(c, n * 0.52, n * 0.52, n * 0.25, n * 0.15, p, 0.15); lump(c, n * 0.44, n * 0.36, n * 0.12, n * 0.11, p); shine(c, n * 0.4, n * 0.46, n * 0.045); },
  // the wombat's, true to life
  cube: (c, n) => {
    const face = (pts, a, b) => { const g = c.createLinearGradient(pts[0][0] * n, pts[0][1] * n, pts[2][0] * n, pts[2][1] * n); g.addColorStop(0, a); g.addColorStop(1, b); c.fillStyle = c.strokeStyle = g; c.lineWidth = n * 0.07; c.lineJoin = 'round'; c.beginPath(); pts.forEach(([x, y], i) => c[i ? 'lineTo' : 'moveTo'](x * n, y * n)); c.closePath(); c.fill(); c.stroke(); };
    face([[0.62, 0.4], [0.82, 0.28], [0.82, 0.64], [0.62, 0.82]], '#6b3f22', '#40220f');
    face([[0.2, 0.34], [0.42, 0.22], [0.82, 0.27], [0.62, 0.38]], '#c08a5a', '#a06a3e');
    face([[0.2, 0.36], [0.62, 0.4], [0.62, 0.82], [0.2, 0.76]], '#a06a3e', '#6b3f22');
    shine(c, n * 0.3, n * 0.46, n * 0.05);
  },
  pellet: (c, n) => { lump(c, n * 0.5, n * 0.5, n * 0.4, n * 0.36, POO[1]); shine(c, n * 0.38, n * 0.36, n * 0.08); },
  splat: (c, n) => { const p = POO[0]; for (const [x, y, rx, ry] of [[0.17, 0.62, 0.12, 0.05], [0.85, 0.6, 0.11, 0.05], [0.5, 0.6, 0.4, 0.12], [0.36, 0.56, 0.2, 0.08], [0.6, 0.54, 0.2, 0.08]]) lump(c, n * x, n * y, n * rx, n * ry, p); shine(c, n * 0.4, n * 0.53, n * 0.05); },
  fly: (c, n) => { c.globalAlpha = 0.6; lump(c, n * 0.32, n * 0.32, n * 0.2, n * 0.11, ['#fff', '#dfe9f5', '#a9bdd6'], 0.7); lump(c, n * 0.62, n * 0.28, n * 0.2, n * 0.11, ['#fff', '#dfe9f5', '#a9bdd6'], -0.7); c.globalAlpha = 1; lump(c, n * 0.5, n * 0.55, n * 0.22, n * 0.17, ['#7d7f93', '#3a3b4d', '#1b1a28']); lump(c, n * 0.71, n * 0.5, n * 0.12, n * 0.12, ['#ff9b8a', '#c93d3d', '#6e1626']); },
  mop: (c, n) => {
    const g = c.createLinearGradient(n * 0.46, 0, n * 0.54, 0); g.addColorStop(0, '#f0bd7e'); g.addColorStop(0.5, '#c98548'); g.addColorStop(1, '#7d4a24');
    c.strokeStyle = g; c.lineCap = 'round'; c.lineWidth = n * 0.055; c.beginPath(); c.moveTo(n * 0.5, n * 0.04); c.lineTo(n * 0.5, n * 0.74); c.stroke();
    for (let i = 0; i < 9; i++) { const u = i / 8 - 0.5; lump(c, n * (0.5 + u * 0.36), n * (0.88 + 0.03 * Math.cos(i * 2.3)), n * 0.05, n * 0.11, ['#ffffff', '#e6ded0', '#a99f96'], -u * 0.9); }
    lump(c, n * 0.5, n * 0.77, n * 0.15, n * 0.05, ['#5fd0c8', '#2a8f8c', '#135257']);
  },
};

function trim(cv) {
  const c = cv.getContext('2d', { willReadFrequently: true }), { width: w, height: h } = cv, d = c.getImageData(0, 0, w, h).data;
  let x0 = w, y0 = h, x1 = -1, y1 = -1;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (d[(y * w + x) * 4 + 3] > 24) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  if (x1 < x0) return null;
  const out = canvas(x1 - x0 + 1, y1 - y0 + 1);
  out.getContext('2d').drawImage(cv, -x0, -y0);
  return { cv: out, w: out.width, h: out.height };
}

const MINE = new Set();        // props the band cannot make (it would hand over a swirl) are painted here instead; since 2026-12-26 it makes cube and pellet too
const SIZE = { mop: 420, fly: 72, pellet: 72 };
export function createProps(art, onReady = () => {}) {
  const got = new Map();
  function painted(name) {
    const n = SIZE[name] ?? 160, cv = canvas(n, n);
    (PAINT[name] ?? PAINT['poo.1'])(cv.getContext('2d'), n);
    return { ...trim(cv), own: true };
  }
  return function prop(name) {
    let p = got.get(name);
    if (p) return p;
    p = painted(name);
    got.set(name, p);
    let url = null;
    try { url = MINE.has(name) ? null : art.propURL?.(name, SIZE[name] ?? 160) ?? null; } catch { /* it does not know this one */ }
    if (url) {
      const img = new Image();
      img.onload = () => {
        try {
          const cv = canvas(img.naturalWidth || 160, img.naturalHeight || 160);
          cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height);
          const t = trim(cv);
          if (t) { Object.assign(p, t, { own: false }); onReady(); }
        } catch { /* the painted one stays */ }
      };
      img.src = url;
    }
    return p;
  };
}
