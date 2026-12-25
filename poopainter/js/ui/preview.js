// The little pat of paint that shows what the brush will do: consistency, size, amount, colour, corn, fx.
import { css, lerp3, hsv2rgb, rgb2hsv } from './dom.js';

const INK = '#2b160b';
/** same numbers every time, so the pat only moves when a control does */
function rng(seed) { let s = seed; return () => ((s = (s * 16807) % 2147483647) / 2147483647); }

/** circles {x, y, r, t}: t 0..1 along the stroke, for the colour */
function shapes(m, R, flow, W, H, tool, animal) {
  const out = [], r = rng(77 + m), cx = W / 2, cy = H / 2;
  const add = (x, y, rr, o) => out.push({ x, y, r: rr, t: Math.min(1, Math.max(0, x / W)), ...o });
  if (tool === 'fart') {
    const n = 5 + Math.round(flow * 5);
    for (let i = 0; i < n; i++) { const a = i / n * 6.283; add(cx + Math.cos(a) * R * 1.5, cy + Math.sin(a) * R * 0.5, R * (0.55 + r() * 0.35)); }
    add(cx, cy, R * 0.9);
    return out;
  }
  if (animal && animal.bird) {
    add(cx, cy, R * 0.95, { t: 0 }); 
    for (let i = 0; i < 7; i++) { const a = r() * 6.283, d = R * (0.8 + r() * 0.9); add(cx + Math.cos(a) * d * 1.3, cy + Math.sin(a) * d * 0.7, R * (0.12 + r() * 0.25), { t: 0 }); }
    add(cx + R * 0.1, cy, R * 0.38, { t: 1, lone: true });
    return out;
  }
  if (tool === 'spray' && m > 1) { // droplets: big and round when stiff, fine and far-flung when runny
    const n = 9 + Math.round(flow * 26), fine = m / 7;
    for (let i = 0; i < n; i++) {
      const a = r() * 6.283, d = Math.pow(r(), 0.75), wide = R * 1.1 + W * (0.08 + fine * 0.16);
      add(cx + Math.cos(a) * d * wide, cy + Math.sin(a) * d * Math.min(H / 2 - 7, R * 1.25 + 5), Math.max(1.6, R * (0.5 - fine * 0.18) * (1 - d * 0.75) * (0.7 + r() * 0.8)));
    }
    return out;
  }
  if (tool === 'drip') {
    const n = 1 + Math.round(flow * 4);
    for (let i = 0; i < n; i++) {
      const x = cx + (i - (n - 1) / 2) * Math.min(R * 1.7 + 6, (W - 2 * R) / n), rr = R * (0.42 + r() * 0.16), y = H - 9 - rr - r() * H * 0.25, up = Math.min(y - 8, rr * (1 + m * 0.7));
      for (let k = 9; k >= 0; k--) add(x, y - up * k / 9, rr * Math.pow(1 - k / 9, 0.8) + 1.4);
    }
    return out;
  }
  if (tool === 'stamp') { // the pile, coil by coil
    const s = R * 0.52;
    for (let c = 0; c < 4; c++) {
      const half = s * (2.1 - c * 0.62), rr = s * (0.78 - c * 0.12), y = cy + s * (1.15 - c * 0.92);
      for (let k = 0; k <= 12; k++) { if (m === 2 && k % 3) continue; add(cx + (k / 12 * 2 - 1) * half, y + Math.sin(k / 12 * 3.14) * s * 0.16, rr); }
    }
    add(cx + s * 0.2, cy - s * 2.1, s * 0.28); add(cx + s * 0.05, cy - s * 2.45, s * 0.17);
    return out;
  }
  if (tool === 'fling' && m > 1) {
    add(cx, cy, R * 0.8);
    const n = 9 + m;
    for (let i = 0; i < n; i++) { const a = i / n * 6.283 + r() * 0.3, d = 0.9 + r() * 0.5; add(cx + Math.cos(a) * R * d * 1.25, cy + Math.sin(a) * R * d * 0.75, R * (0.16 + r() * 0.22)); if (i % 2) add(cx + Math.cos(a) * (R * 1.7 + 8 + r() * 14), cy + Math.sin(a) * R * 1.02, R * (0.07 + r() * 0.1) + 1); }
    return out;
  }
  if (tool === 'pellets' && m < 3) m = 1;
  if (m === 1) {
    const n = 2 + Math.round(flow * 9), s = R * 0.5 + 2;
    for (let i = 0; i < n; i++) { const a = i * 2.4, d = Math.sqrt(i / n); add(cx + Math.cos(a) * d * W * 0.36, cy + Math.sin(a) * d * (H * 0.5 - s - 3), s * (0.85 + r() * 0.3), { lone: true, cube: !!(animal && animal.cubes) }); }
  } else if (m <= 4) {
    const half = Math.min(W / 2 - R - 5, 18 + flow * W * 0.36), n = 46, bend = Math.max(0, H / 2 - R - 5) * 0.75;
    for (let i = 0; i <= n; i++) {
      const u = i / n * 2 - 1, end = 1 - Math.pow(Math.abs(u), 6) * 0.45;
      let rr = R * end;
      if (m === 2) { if (i % 5) continue; rr = R * (0.85 + r() * 0.3) * end; }
      if (m === 3) rr *= 0.97 + r() * 0.05;
      add(cx + u * half, cy + Math.sin(u * 4.2) * bend, rr);
    }
  } else if (m === 5) {
    const n = 2 + Math.round(flow * 3);
    for (let i = 0; i < n; i++) { const x = cx + (i - (n - 1) / 2) * Math.min(R * 2.1, (W - 2 * R) / n), y = cy + (i % 2 ? -1 : 1) * R * 0.16; add(x, y, R * 0.8); add(x + R * 0.3, y + R * 0.18, R * 0.66); }
  } else if (m === 6) {
    const n = 16 + Math.round(flow * 22);
    for (let i = 0; i < n; i++) { const a = r() * 6.283, d = Math.sqrt(r()); add(cx + Math.cos(a) * d * (R * 1.1 + flow * W * 0.2), cy + Math.sin(a) * d * R * 0.75, R * (0.18 + r() * 0.3)); }
  } else {
    add(cx, cy, R * 0.8); add(cx + R * 0.7, cy + R * 0.1, R * 0.55); add(cx - R * 0.75, cy - R * 0.05, R * 0.5);
    const n = 5 + Math.round(flow * 18);
    for (let i = 0; i < n; i++) { const a = r() * 6.283, d = 0.7 + r() * 0.9; add(cx + Math.cos(a) * d * (R * 0.9 + W * 0.16), cy + Math.sin(a) * d * R * 0.8, R * (0.06 + r() * 0.2)); }
    for (let k = 0; k < 2 + flow * 2; k++) { const x = cx + (k - 1.4) * R * 0.55, len = R * (0.8 + r() * 0.7); for (let j = 0; j < 8; j++) add(x, cy + R * 0.3 + len * j / 8, R * 0.13); add(x, cy + R * 0.3 + len, R * 0.19); }
  }
  return out;
}

/** size 0..1 -> radius in the pat, CSS px */
export const patRadius = (size, H) => 4 + size * (H * 0.42 - 4);

export function drawPat(canvas, W, H, brush, tool, animal) {
  const dpr = Math.min(3, window.devicePixelRatio || 1);
  if (canvas.width !== Math.round(W * dpr)) { canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr); }
  const c = canvas.getContext('2d');
  c.setTransform(dpr, 0, 0, dpr, 0, 0);
  c.clearRect(0, 0, W, H);
  const gas = tool === 'fart';
  const m = brush.consistency, R = patRadius(brush.size, H), hue = rgb2hsv(brush.color);
  const sat = Math.max(0.55, hue[1]), val = Math.max(0.6, hue[2]);
  const colorAt = (t, i) => brush.colorMode === 'rainbow' ? hsv2rgb((hue[0] + t * 0.95) % 1, sat, val)
    : brush.colorMode === 'mix' ? lerp3(brush.color, brush.color2, animal && animal.bird ? t : 0.5 + 0.5 * Math.sin(t * 19 + (i % 3))) : brush.color;
  const list = shapes(m, R, brush.flow, W, H, tool, animal);
  const blob = (s, grow, k = 1, dx = 0, dy = 0) => {
    c.beginPath();
    if (s.cube) { const q = s.r * k + grow; c.roundRect ? c.roundRect(s.x + dx - q, s.y + dy - q, q * 2, q * 2, q * 0.28) : c.rect(s.x + dx - q, s.y + dy - q, q * 2, q * 2); }
    else c.arc(s.x + dx, s.y + dy, Math.max(0.5, s.r * k + grow), 0, 7);
    c.fill();
  };
  const loose = list.filter((s) => s.lone), goo = list.filter((s) => !s.lone);
  if (brush.glow) { c.save(); c.shadowColor = css(brush.color); c.shadowBlur = 16 * dpr; c.fillStyle = css(brush.color); list.forEach((s) => blob(s, 1)); c.restore(); }
  if (gas) c.globalAlpha = 0.9;
  const paint = (set) => { // all outlines, then all bodies, then all lights: circles merge into one lump
    c.fillStyle = INK; set.forEach((s) => blob(s, gas ? 1.6 : 2));
    set.forEach((s, i) => { c.fillStyle = css(lerp3(colorAt(s.t, i), [0.1, 0.04, 0.02], gas ? 0.05 : 0.24)); blob(s, 0); });
    set.forEach((s, i) => { c.fillStyle = css(colorAt(s.t, i)); blob(s, 0, 0.84, -s.r * 0.07, -s.r * 0.1); });
    set.forEach((s, i) => { if (s.r < 3) return; c.fillStyle = css(lerp3(colorAt(s.t, i), [1, 0.93, 0.8], 0.2)); blob(s, 0, 0.42, -s.r * 0.2, -s.r * 0.32); });
  };
  paint(goo); loose.forEach((s) => paint([s]));
  c.globalAlpha = 1;
  c.lineCap = 'round';
  if (m === 3 && !gas && tool !== 'pellets' && goo.length === 47) { // cracks
    c.strokeStyle = 'rgba(43,22,11,.75)'; c.lineWidth = 1.6; c.beginPath();
    for (let i = 5; i < goo.length - 4; i += 6) { const s = goo[i]; c.moveTo(s.x, s.y - s.r * 0.95); c.lineTo(s.x + s.r * 0.22, s.y - s.r * 0.45); c.lineTo(s.x - s.r * 0.1, s.y - s.r * 0.05); }
    c.stroke();
  }
  if (!gas) { // wet shine
    c.fillStyle = 'rgba(255,255,255,.85)';
    const every = m === 2 || m === 5 ? 2 : m <= 4 && m > 1 ? 9 : m === 6 ? 5 : 1;
    const few = tool === 'stamp' ? 13 : tool === 'drip' ? 10 : tool === 'spray' ? 2 : 0;
    list.forEach((s, i) => { if (s.r > 4 && (few ? i % few === few - 1 : i % every === 0)) { c.beginPath(); c.ellipse(s.x - s.r * 0.32, s.y - s.r * 0.5, s.r * 0.2, s.r * 0.11, -0.5, 0, 7); c.fill(); } });
  }
  const r = rng(9);
  const spots = list.filter((s) => s.r > R * 0.4);
  if (brush.corn > 0 && !gas && spots.length) {
    const n = Math.ceil(brush.corn * 13);
    for (let i = 0; i < n; i++) {
      const s = spots[Math.floor(r() * spots.length)], a = r() * 6.283, d = r() * s.r * 0.6, k = Math.max(2.4, R * 0.17);
      c.save(); c.translate(s.x + Math.cos(a) * d, s.y + Math.sin(a) * d); c.rotate(r() * 6);
      c.beginPath(); c.moveTo(0, k * 1.35); c.bezierCurveTo(-k * 1.6, 0, -k, -k * 1.3, 0, -k * 1.2); c.bezierCurveTo(k, -k * 1.3, k * 1.6, 0, 0, k * 1.35);
      c.fillStyle = '#ffd23f'; c.strokeStyle = INK; c.lineWidth = 1.4; c.fill(); c.stroke();
      c.restore();
    }
  }
  if (brush.sparkle && !gas) {
    for (let i = 0; i < 7; i++) {
      const x = W * (0.12 + 0.76 * r()), y = H * (0.15 + 0.7 * r()), k = 3 + r() * 4;
      c.beginPath(); c.moveTo(x, y - k); c.quadraticCurveTo(x, y, x + k, y); c.quadraticCurveTo(x, y, x, y + k); c.quadraticCurveTo(x, y, x - k, y); c.quadraticCurveTo(x, y, x, y - k);
      c.fillStyle = '#fff'; c.strokeStyle = INK; c.lineWidth = 1; c.fill(); c.stroke();
    }
  }
  if (brush.steam && !gas) {
    c.strokeStyle = 'rgba(120,110,100,.75)'; c.lineWidth = 2;
    for (let i = -1; i <= 1; i++) { const x = W / 2 + i * W * 0.16, y = H * 0.34; c.beginPath(); c.moveTo(x, y); c.bezierCurveTo(x - 6, y - 8, x + 6, y - 12, x, y - 22); c.stroke(); }
  }
}
