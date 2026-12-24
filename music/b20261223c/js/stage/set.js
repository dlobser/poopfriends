// Stage scenery that is drawn here rather than by js/art: the wooden floor, the audience silhouettes
// and the little helpers shared by the stage modules. Everything is a still picture (an SVG data URL
// handed to the raster cache), so it is drawn once and afterwards is one bitmap on the stage canvas.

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
    go(next, secs = 0, now = performance.now()) { if (next === to) return; from = this.at(now); to = next; t0 = now; dur = secs * 1000; },
    set(next) { from = to = next; dur = 0; },
    at(now = performance.now()) { return dur <= 0 || now >= t0 + dur ? to : from + (to - from) * ease((now - t0) / dur); },
    moving(now = performance.now()) { return dur > 0 && now < t0 + dur; },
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

// Wooden stage floor, w x h CSS pixels: planks fanning out towards the audience, scraggly ink seams.
export function floorImage(w, h) {
  w = Math.max(8, Math.round(w));
  h = Math.max(8, Math.round(h));
  const u = clamp(h / 90, 0.8, 3.4);                       // ink weight follows the floor's size
  const n = clamp(Math.round(w / (h * 0.5)), 6, 18);
  const top = (i) => (i / n) * w;
  const bot = (i) => w / 2 + (top(i) - w / 2) * 1.85;
  let seams = '', ends = '', scuffs = '';
  for (let i = 1; i < n; i++) seams += `M${f1(top(i))} 0L${f1(bot(i))} ${h}`;
  for (let i = -3; i < n + 3; i++) {
    const t = 0.2 + (((i + 5) * 37) % 11) / 11 * 0.62, y = t * h;
    ends += `M${f1(lerp(top(i), bot(i), t))} ${f1(y)}L${f1(lerp(top(i + 1), bot(i + 1), t))} ${f1(y)}`;
    const t2 = 0.12 + (((i + 7) * 53) % 13) / 13 * 0.76, x2 = lerp(top(i + 0.5), bot(i + 0.5), t2), y2 = t2 * h;
    scuffs += `M${f1(x2)} ${f1(y2)}l${f1(5 * u)} ${f1(-3 * u)}M${f1(x2 + 4 * u)} ${f1(y2 + 2 * u)}l${f1(5 * u)} ${f1(-3 * u)}`;
  }
  return url(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" preserveAspectRatio="none">` +
    `<defs><filter id="w" x="-3%" y="-12%" width="106%" height="124%"><feTurbulence type="fractalNoise" baseFrequency="${f1(0.03 / u * 100) / 100}" numOctaves="2" seed="9"/>` +
    `<feDisplacementMap in="SourceGraphic" scale="${f1(5 * u)}" xChannelSelector="R" yChannelSelector="G"/></filter>` +
    `<linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFD23F" stop-opacity=".5"/><stop offset=".5" stop-color="#FFD23F" stop-opacity=".12"/><stop offset="1" stop-color="#1A1023" stop-opacity=".16"/></linearGradient></defs>` +
    `<rect width="${w}" height="${h}" fill="#FF8A3D"/><rect width="${w}" height="${h}" fill="url(#g)"/>` +
    `<g filter="url(#w)" fill="none" stroke="${INK}" stroke-linecap="round">` +
    `<path d="${seams}" stroke-width="${f1(2.1 * u)}" opacity=".62"/><path d="${ends}" stroke-width="${f1(1.7 * u)}" opacity=".5"/>` +
    `<path d="${scuffs}" stroke-width="${f1(1.1 * u)}" opacity=".45"/>` +
    `<path d="M${-10 * u} ${f1(1.6 * u)}H${w + 10 * u}" stroke-width="${f1(3.4 * u)}"/></g></svg>`);
}

// A strip of lumpy audience heads seen from behind (ears, antlers, a pointy hat). Tiles sideways.
export function crowdImage() {
  const heads = [
    'M10 120V86Q12 52 44 52Q76 52 78 86V120Z M20 62L14 34L36 54Z M68 62L74 34L52 54Z',
    'M92 120V78Q96 40 132 42Q166 44 168 80V120Z M100 56Q84 30 104 30Q116 34 112 50Z M158 58Q176 32 156 30Q144 34 148 50Z',
    'M186 120V92Q190 62 220 62Q250 62 252 92V120Z M200 68L186 16L236 64Z',
    'M270 120V82Q272 48 306 48Q340 48 342 84V120Z M284 54Q270 44 262 20M284 54Q276 30 290 16M328 54Q342 44 350 20M328 54Q336 30 322 16',
    'M360 120V88Q364 58 392 58Q420 58 424 90V120Z M370 64Q358 40 374 40Q384 44 382 58Z M414 64Q426 40 410 40Q400 44 402 58Z',
    'M440 120V80Q444 44 478 46Q512 48 514 84V120Z M452 56Q448 22 468 46Z M502 58Q508 24 488 46Z',
    'M528 120V90Q532 66 556 66Q580 66 584 92V120Z M546 68Q540 44 552 40M562 68Q570 44 558 40',
  ];
  return url('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 120" width="600" height="120">' +
    `<g fill="${INK}" stroke="#5B2A9D" stroke-width="3.5" stroke-linejoin="round" stroke-linecap="round">` +
    heads.map((d) => `<path d="${d}"/>`).join('') + '</g>' +
    `<rect y="112" width="600" height="10" fill="${INK}"/></svg>`);
}
