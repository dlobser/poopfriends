// Little drawings and colours the power tools share. Pure strings and data: no DOM, no app state.
// (The big icon set lives in js/art; these are the few extra glyphs only the tools need.)

const INK = '#1A1023', PAPER = '#FFF8E7';
const svg = (inner, cls = '') =>
  `<svg viewBox="0 0 48 48" aria-hidden="true" focusable="false"${cls ? ` class="${cls}"` : ''}><g stroke="${INK}" stroke-linecap="round" stroke-linejoin="round">${inner}</g></svg>`;

// ---------- pitch ladder ----------
// One colour per rung, low (cool) to high (warm). Rung 0 is plain paper: an untouched note.
const RUNGS = {
  '-3': '#7C3AED', '-2': '#38BDF8', '-1': '#3DDC97', 0: PAPER, 1: '#FFD23F', 2: '#FF8A3D', 3: '#FF4FA3', 4: '#C4B5FD',
};
export const LADDER = { min: -3, max: 4 };
export const clampRung = (p) => Math.min(LADDER.max, Math.max(LADDER.min, Math.round(Number(p) || 0)));
export const pitchColor = (p) => RUNGS[clampRung(p)];

// The pip a sticker wears when its note is not on the middle rung (nothing at all for pitch 0).
export function pitchPip(pitch) {
  if (!pitch || typeof document === 'undefined') return null;
  const i = document.createElement('i');
  i.className = pitch > 0 ? 'pp up' : 'pp down';
  i.style.setProperty('--p', clampRung(pitch));
  i.style.setProperty('--pc', pitchColor(pitch));
  return i;
}

// ---------- tweak badge: three little sliders ----------
export const tweakSVG = () => svg(
  `<path d="M9 13h30M9 24h30M9 35h30" fill="none" stroke-width="4.2"/>` +
  `<circle cx="18" cy="13" r="5.4" fill="#FFD23F" stroke-width="3"/>` +
  `<circle cx="31" cy="24" r="5.4" fill="#FF4FA3" stroke-width="3"/>` +
  `<circle cx="15" cy="35" r="5.4" fill="#3DDC97" stroke-width="3"/>`);

// ---------- sound variation chips: one lumpy shape per variation ----------
const star = (() => {
  let d = '';
  for (let i = 0; i < 10; i++) {
    const a = ((i * 36 - 90 + (i % 2 ? 2 : -2)) * Math.PI) / 180, r = i % 2 ? 11.5 : 22.5;
    d += `${i ? 'L' : 'M'}${(24 + Math.cos(a) * r).toFixed(1)} ${(25.5 + Math.sin(a) * r).toFixed(1)}`;
  }
  return d + 'Z';
})();
const SHAPES = [
  ['M24 4 Q41 3 44 23 Q45 43 24 44 Q4 44 4 24 Q4 5 24 4Z', '#FFD23F'],                                   // blob
  ['M9 7 Q24 4 40 8 Q44 24 40 41 Q24 44 7 40 Q4 24 9 7Z', '#FF4FA3'],                                    // square
  ['M24 4 Q28 4 45 38 Q45 43 24 43 Q3 43 3 38 Q20 4 24 4Z', '#3DDC97'],                                  // triangle
  [star, '#38BDF8'],                                                                                    // star
  ['M24 2 Q27 2 45 23 Q46 26 25 46 Q22 46 3 25 Q2 22 24 2Z', '#FF8A3D'],                                 // diamond
  ['M24 3 Q42 24 40 32 Q38 45 24 45 Q10 45 8 32 Q6 24 24 3Z', '#C4B5FD'],                                // drop
  ['M24 44 Q3 28 4 15 Q5 5 14 5 Q21 5 24 12 Q27 5 34 5 Q43 5 44 15 Q45 28 24 44Z', '#7C3AED'],           // heart
  ['M13 39 Q3 39 4 30 Q4 23 11 22 Q11 10 23 9 Q33 8 36 18 Q45 18 45 28 Q45 39 35 39Z', PAPER],           // cloud
];
export const SHAPE_COUNT = SHAPES.length;
export function shapeSVG(i) {
  const [d, fill] = SHAPES[((i % SHAPES.length) + SHAPES.length) % SHAPES.length];
  return svg(`<path d="${d}" fill="${fill}" stroke-width="3.4"/>`, 'shape');
}
