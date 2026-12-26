// The POOFIGHTER logo: one SVG (bone letters on a plum edge, like FLUSHED, with something poured over them
// that a specular filter makes look wet), plus HTML
// bits on top that move by themselves so the filtered SVG is only rasterised once.
import { el, FLY } from './dom.js';

const W = 1500, H = 430, SIZE = 238, BASE = 286;
// advance widths in "Trebuchet MS" bold; every glyph is placed by hand so another font still lines up
const ADV = { P: 0.586, O: 0.703, F: 0.583, I: 0.278, G: 0.671, H: 0.684, T: 0.612, E: 0.569, R: 0.61 };
const TILT = [-4, 3, -3, 2, -2, 2, -3, 3, -2, 4];
const LIFT = [6, -8, 4, -4, 6, -6, 4, -8, 2, 8];
// the pour's tongues: [letter index, offset from its middle, how far down it runs]
const DRIPS = [[0, -44, 92], [1, -62, 60], [1, 60, 34], [2, -60, 40], [2, 62, 84], [3, -36, 70], [4, 0, 104], [5, -62, 72], [6, -50, 40], [6, 52, 96], [7, 0, 78], [8, -38, 48], [9, -42, 92], [9, 34, 30]];

function place() {
  const word = 'POOFIGHTER', gap = 5;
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
  // the lower edge of the pour, as one line over all the letters
  let edge = `M-20 -40H${W + 20}`;
  for (let x = W + 20; x >= -20; x -= 5) { let y = BASE - SIZE * 0.47 + Math.sin(x * 0.021) * 9 + Math.sin(x * 0.053 + 1) * 6; for (const [k, dx, len] of DRIPS) y += len * Math.exp(-(((x - at[k].x - dx) / 15) ** 4)); edge += `L${x} ${y.toFixed(1)}`; }
  const shape = `<g class="pf-logo-t">${letters}</g>`;

  const node = el(`<div class="pf-logo" role="img" aria-label="Poofighter">
    <svg viewBox="0 0 ${W} ${H}" aria-hidden="true">
      <defs>
        <linearGradient id="pfBone" gradientUnits="userSpaceOnUse" x1="0" y1="-170" x2="0" y2="0">
          <stop offset="0" stop-color="#fbf5e8"/><stop offset="1" stop-color="#e2d3b8"/></linearGradient>
        <clipPath id="pfPour"><path d="${edge}Z"/></clipPath>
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
      <g class="pf-logo-shadow" transform="translate(0 26)">${shape}</g>
      <g class="pf-logo-edge" transform="translate(0 13)">${shape}</g>
      <g class="pf-logo-bone">${shape}</g>
      <g class="pf-logo-pour" filter="url(#pfWet)"><g clip-path="url(#pfPour)">${shape}</g></g>
    </svg></div>`);

  const pct = (x, y) => `left:${(x / W * 100).toFixed(2)}%;top:${(y / H * 100).toFixed(2)}%`;
  // two eyes looking out of the two Os
  const eyes = [1, 2].map((k) => {
    const e = el(`<i class="pf-eye" style="${pct(at[k].x + 0, BASE + LIFT[k] - SIZE * 0.35)}"><b></b></i>`);
    node.append(e);
    return { pupil: e.firstElementChild, x: at[k].x, y: BASE - 84 };
  });
  for (const [n, k] of [[0, 0], [1, 6], [2, 12]]) {
    const [i, dx, len] = DRIPS[k];
    node.append(el(`<i class="pf-drop" style="${pct(at[i].x + dx, BASE - SIZE * 0.47 + len + 6)};animation-delay:${n * 1.7 + 0.6}s"></i>`));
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
