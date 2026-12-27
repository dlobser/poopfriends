// Stage scenery that is drawn here rather than by js/art: the wooden floor, the audience silhouettes
// and the little helpers shared by the stage modules. Everything is a still picture (an SVG data URL
// handed to the raster cache), so it is drawn once and afterwards is one bitmap on the stage canvas.

import { now as pageNow } from './clock.js';

export const INK = '#1A1023';
export const PALETTE = ['#FF4FA3', '#FFD23F', '#3DDC97', '#38BDF8', '#FF8A3D', '#C4B5FD', '#7C3AED', '#FFF8E7'];

export const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n));
export const lerp = (a, b, t) => a + (b - a) * t;
export const rand = (a = 1, b) => (b === undefined ? Math.random() * a : a + Math.random() * (b - a));
export const pick = (list) => list[Math.floor(Math.random() * list.length)];
export const chance = (p) => Math.random() < p;

// CSS cubic-bezier(x1, y1, x2, y2) as a function of progress 0..1.
export function bezier(x1, y1, x2, y2) {
  const cx = 3 * x1, bx = 3 * (x2 - x1) - cx, ax = 1 - cx - bx;
  const cy = 3 * y1, by = 3 * (y2 - y1) - cy, ay = 1 - cy - by;
  return (x) => {
    if (x <= 0) return 0;
    if (x >= 1) return 1;
    let t = x;
    for (let i = 0; i < 6; i++) {
      const err = ((ax * t + bx) * t + cx) * t - x, d = (3 * ax * t + 2 * bx) * t + cx;
      if (Math.abs(err) < 1e-4 || Math.abs(d) < 1e-6) break;
      t -= err / d;
    }
    t = clamp(t, 0, 1);
    return ((ay * t + by) * t + cy) * t;
  };
}
export const EASE = bezier(0.25, 0.1, 0.25, 1);          // CSS "ease"
export const EASE_IO = bezier(0.42, 0, 0.58, 1);         // CSS "ease-in-out"

// A value that glides to its target the way a CSS transition would: go(to, secs) then at(now).
export function tween(v = 0, ease = EASE) {
  let from = v, to = v, t0 = 0, dur = 0;
  return {
    go(next, secs = 0, now = pageNow()) { if (next === to) return; from = this.at(now); to = next; t0 = now; dur = secs * 1000; },
    set(next) { from = to = next; dur = 0; },
    at(now = pageNow()) { return dur <= 0 || now >= t0 + dur ? to : from + (to - from) * ease((now - t0) / dur); },
    moving(now = pageNow()) { return dur > 0 && now < t0 + dur; },
    target: () => to,
  };
}

// Weighted random choice from [[value, weight], ...]; null when nothing has weight.
export function weighted(pairs) {
  let total = 0;
  for (const [, w] of pairs) total += Math.max(0, w);
  if (total <= 0) return null;
  let r = Math.random() * total;
  for (const [v, w] of pairs) {
    r -= Math.max(0, w);
    if (r <= 0) return v;
  }
  return pairs[pairs.length - 1][0];
}

const url = (svg) => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
const f1 = (n) => Math.round(n * 10) / 10;

// Stage floor, w x h CSS pixels: boards of clay fanning out towards the audience, each a little different, with
// pressed seams (a dark groove and a lit edge), knots, and shade at the back under the scenery.
export function floorImage(w, h) {
  w = Math.max(8, Math.round(w));
  h = Math.max(8, Math.round(h));
  const u = clamp(h / 90, 0.8, 3.4);                       // the seams follow the floor's size
  const n = clamp(Math.round(w / (h * 0.5)), 6, 18);
  const top = (i) => (i / n) * w;
  const bot = (i) => w / 2 + (top(i) - w / 2) * 1.85;
  const tones = ['#d58a55', '#c97c49', '#dc9661', '#c27343', '#d28350'];
  let boards = '', dark = '', light = '', knots = '';
  for (let i = -5; i < n + 5; i++) {
    boards += `<path d="M${f1(top(i))} 0L${f1(top(i + 1))} 0L${f1(bot(i + 1))} ${h}L${f1(bot(i))} ${h}Z" fill="${tones[(((i * 7) % 5) + 5) % 5]}"/>`;
    dark += `M${f1(top(i))} 0L${f1(bot(i))} ${h}`;
    light += `M${f1(top(i) + 1.6 * u)} 0L${f1(bot(i) + 2.6 * u)} ${h}`;
    const t = 0.2 + (((i + 5) * 37) % 11) / 11 * 0.62, y = t * h;
    dark += `M${f1(lerp(top(i), bot(i), t))} ${f1(y)}L${f1(lerp(top(i + 1), bot(i + 1), t))} ${f1(y)}`;
    light += `M${f1(lerp(top(i), bot(i), t) + 2 * u)} ${f1(y + 1.7 * u)}L${f1(lerp(top(i + 1), bot(i + 1), t))} ${f1(y + 1.7 * u)}`;
    const t2 = 0.14 + (((i + 7) * 53) % 13) / 13 * 0.7, x2 = lerp(top(i + 0.5), bot(i + 0.5), t2), y2 = t2 * h;
    knots += `<ellipse cx="${f1(x2)}" cy="${f1(y2)}" rx="${f1(5 * u)}" ry="${f1(2 * u)}" fill="#a35c33" opacity=".5"/><ellipse cx="${f1(x2)}" cy="${f1(y2 + 0.7 * u)}" rx="${f1(3 * u)}" ry="${f1(1 * u)}" fill="#ecb07c" opacity=".45"/>`;
  }
  return url(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" preserveAspectRatio="none">` +
    `<defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3a1430" stop-opacity=".5"/><stop offset=".16" stop-color="#3a1430" stop-opacity=".12"/><stop offset=".5" stop-color="#ffd9a0" stop-opacity=".2"/><stop offset="1" stop-color="#3a1430" stop-opacity=".2"/></linearGradient></defs>` +
    `${boards}${knots}<g fill="none" stroke-linecap="round"><path d="${light}" stroke="#f3bd8a" stroke-width="${f1(1.5 * u)}" opacity=".6"/><path d="${dark}" stroke="#7a3f26" stroke-width="${f1(2 * u)}" opacity=".75"/></g>` +
    `<rect width="${w}" height="${h}" fill="url(#g)"/></svg>`);
}

// A strip of the audience seen from behind: round heads in animal hoods, dark clay with a rim of stage light. Tiles sideways.
export function crowdImage() {
  const at = [[46, 34, 'round'], [130, 40, 'long'], [214, 31, 'none'], [300, 38, 'horn'], [386, 33, 'round'], [470, 39, 'tuft'], [556, 32, 'long']];
  const ear = {
    round: (x, y, r) => [[-0.75, -0.75], [0.75, -0.75]].map(([a, b]) => `<circle cx="${x + a * r}" cy="${y + b * r}" r="${r * 0.36}"/>`).join(''),
    long: (x, y, r) => [-1, 1].map((s) => `<ellipse cx="${x + s * r * 0.42}" cy="${y - r * 1.25}" rx="${r * 0.2}" ry="${r * 0.62}" transform="rotate(${s * 12} ${x} ${y})"/>`).join(''),
    horn: (x, y, r) => [-1, 1].map((s) => `<ellipse cx="${x + s * r * 0.95}" cy="${y - r * 0.55}" rx="${r * 0.42}" ry="${r * 0.2}" transform="rotate(${s * 24} ${x + s * r} ${y - r * 0.5})"/><ellipse cx="${x + s * r * 0.45}" cy="${y - r * 1.05}" rx="${r * 0.13}" ry="${r * 0.28}"/>`).join(''),
    tuft: (x, y, r) => `<ellipse cx="${x - r * 0.12}" cy="${y - r * 1.12}" rx="${r * 0.13}" ry="${r * 0.32}" transform="rotate(-18 ${x} ${y - r})"/><ellipse cx="${x + r * 0.16}" cy="${y - r * 1.14}" rx="${r * 0.13}" ry="${r * 0.36}" transform="rotate(14 ${x} ${y - r})"/>`,
    none: () => '',
  };
  const all = (grow, dy) => at.map(([x, r, e]) => `${ear[e](x, 74 + dy, r + grow)}<circle cx="${x}" cy="${74 + dy}" r="${r + grow}"/><ellipse cx="${x}" cy="${124 + dy}" rx="${(r + grow) * 1.3}" ry="${24 + grow}"/>`).join('');
  return url('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 120" width="600" height="120">' +
    `<g fill="#7d4a78">${all(0, 0)}</g><g fill="#371633">${all(-1.5, 4)}</g><g fill="#2a0f29" opacity=".6">${all(-9, 12)}</g><rect y="114" width="600" height="8" fill="#2a0f29"/></svg>`);
}
