// The POOFIGHTER logo: one SVG (letters, drips, a specular filter that makes them look wet), plus HTML
// bits on top that move by themselves so the filtered SVG is only rasterised once.
import { el, FLY } from './dom.js';

const W = 1500, H = 430, SIZE = 196, BASE = 262;
// advance widths in "Arial Black"; every glyph is placed by hand so another font still lines up
const ADV = { P: 0.722, O: 0.833, F: 0.667, I: 0.389, G: 0.833, H: 0.833, T: 0.722, E: 0.722, R: 0.778 };
const TILT = [-7, 5, -4, 4, -3, 3, -4, 5, -3, 7];
const LIFT = [6, -8, 4, -4, 6, -6, 4, -8, 2, 8];
// [letter index, offset from its middle, length]
const DRIPS = [[0, -40, 84], [1, 12, 40], [2, -22, 66], [3, -36, 104], [4, 0, 52], [5, 14, 74], [6, 42, 96], [7, 0, 60], [8, -20, 38], [9, 48, 88]];

function place() {
  const word = 'POOFIGHTER', gap = 3;
  let x = 0;
  const at = [];
  for (const ch of word) { const w = ADV[ch] * SIZE; at.push({ ch, x: x + w / 2 }); x += w + gap; }
  const off = (W - (x - gap)) / 2;
  at.forEach((g) => { g.x += off; });
  return at;
}

export function createLogo() {
  const at = place();
  const letters = at.map((g, k) => `<text x="0" y="0" transform="translate(${g.x.toFixed(1)} ${BASE + LIFT[k]}) rotate(${TILT[k]})">${g.ch}</text>`).join('');
  const drips = DRIPS.map(([k, dx, len]) => {
    const x = at[k].x + dx, y = BASE + LIFT[k] - 14;
    return `<path d="M${x} ${y}V${y + len}" stroke-width="17"/><circle cx="${x}" cy="${y + len}" r="12.500" stroke="none"/>`;
  }).join('');
  const shape = `<g class="pf-logo-t">${letters}</g><g class="pf-logo-d">${drips}</g>`;

  const node = el(`<div class="pf-logo" role="img" aria-label="Poofighter">
    <svg viewBox="0 0 ${W} ${H}" aria-hidden="true">
      <defs>
        <linearGradient id="pfBrown" gradientUnits="userSpaceOnUse" x1="0" y1="-145" x2="0" y2="0">
          <stop offset="0" stop-color="#a5662f"/><stop offset=".55" stop-color="#7c4620"/><stop offset="1" stop-color="#5a3014"/></linearGradient>
        <linearGradient id="pfDrip" gradientUnits="userSpaceOnUse" x1="0" y1="${BASE}" x2="0" y2="370">
          <stop offset="0" stop-color="#5a3014"/><stop offset="1" stop-color="#7c4620"/></linearGradient>
        <filter id="pfWet" x="-4%" y="-10%" width="108%" height="120%" color-interpolation-filters="sRGB">
          <feGaussianBlur in="SourceGraphic" stdDeviation="4" result="b"/>
          <feColorMatrix in="b" values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 20 -8" result="goo"/>
          <feGaussianBlur in="goo" stdDeviation="7" result="bump"/>
          <feSpecularLighting in="bump" surfaceScale="9" specularConstant="1.150" specularExponent="34" lighting-color="#fff3dc" result="s">
            <feDistantLight azimuth="235" elevation="42"/></feSpecularLighting>
          <feComposite in="s" in2="goo" operator="in" result="s2"/>
          <feComposite in="goo" in2="s2" operator="arithmetic" k2="1" k3=".95"/>
        </filter>
      </defs>
      <g class="pf-logo-shadow" transform="translate(0 14)">${shape}</g>
      <g class="pf-logo-white">${shape}</g>
      <g class="pf-logo-dark">${shape}</g>
      <g class="pf-logo-fill" filter="url(#pfWet)">${shape}</g>
    </svg></div>`);

  const pct = (x, y) => `left:${(x / W * 100).toFixed(2)}%;top:${(y / H * 100).toFixed(2)}%`;
  // two eyes looking out of the two Os
  const eyes = [1, 2].map((k) => {
    const e = el(`<i class="pf-eye" style="${pct(at[k].x + (k === 1 ? -5 : 5), BASE + LIFT[k] - SIZE * 0.36)}"><b></b></i>`);
    node.append(e);
    return { pupil: e.firstElementChild, x: at[k].x, y: BASE - 70 };
  });
  for (const [n, k] of [[0, 3], [1, 6], [2, 9]]) {
    const [i, dx, len] = DRIPS[k];
    node.append(el(`<i class="pf-drop" style="${pct(at[i].x + dx, BASE + len - 4)};animation-delay:${n * 1.7 + 0.6}s"></i>`));
  }
  const fly = el(`<div class="pf-fly">${FLY}</div>`);
  node.append(fly);

  // one lap of a wobbly loop; the pupils use the same points and duration, so they really follow it
  const N = 48, pts = [];
  for (let k = 0; k <= N; k++) {
    const a = k / N * Math.PI * 2;
    pts.push([W / 2 + Math.cos(a) * 730 + Math.sin(a * 5) * 34, 215 + Math.sin(a) * 175 + Math.sin(a * 7) * 26]);
  }
  const still = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  const lap = { duration: 9000, iterations: still ? 1 : Infinity };
  if (node.animate) {
    // the fly's box is as large as the logo, so per cent offsets scale with it
    fly.animate(pts.map(([x, y]) => ({ transform: `translate(${(x / W * 100).toFixed(2)}%, ${(y / H * 100).toFixed(2)}%)` })), lap);
    for (const e of eyes) {
      e.pupil.animate(pts.map(([x, y]) => {
        const dx = x - e.x, dy = y - e.y, d = Math.hypot(dx, dy) || 1;
        return { transform: `translate(${(dx / d * 48).toFixed(1)}%, ${(dy / d * 48).toFixed(1)}%)` };
      }), lap);
    }
  }
  return node;
}
