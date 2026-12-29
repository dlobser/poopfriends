// Little drawings and colours the power tools share. Pure strings and data: no DOM, no app state.
// (The big icon set lives in js/art; these are the few extra glyphs only the tools need.)

const INK = '#1A1023', PAPER = '#FFF8E7';
const svg = (inner, cls = '') =>
  `<svg viewBox="0 0 48 48" aria-hidden="true" focusable="false"${cls ? ` class="${cls}"` : ''}><g stroke="${INK}" stroke-linecap="round" stroke-linejoin="round">${inner}</g></svg>`;

// ---------- pitch line ----------
// One colour per rung, low (cool) to high (warm). Rung 0, the instrument's home note, sits in the
// middle with as many rungs below it as above; it is plain paper: an untouched note.
const RUNGS = {
  '-4': '#5B2A9D', '-3': '#7C3AED', '-2': '#38BDF8', '-1': '#3DDC97', 0: PAPER, 1: '#FFD23F', 2: '#FF8A3D', 3: '#FF4FA3', 4: '#C4B5FD',
};
export const LADDER = { min: -4, max: 4 };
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

// ---------- lock shelf: lock everything ----------
// A bunch of shut padlocks, one in each group's colour: nothing like the big padlock, which has one.
const padlock = (x, y, k, fill) => `<g transform="translate(${x} ${y}) scale(${k})">` +
  `<path d="M6 12 L6 7 Q6 1 12 1 Q18 1 18 7 L18 12" fill="none" stroke-width="7.4"/><path d="M6 12 L6 7 Q6 1 12 1 Q18 1 18 7 L18 12" fill="none" stroke="${PAPER}" stroke-width="2.4"/>` +
  `<path d="M2 11 Q12 9 22 11 L23 25 Q12 28 1 25Z" fill="${fill}" stroke-width="3"/><path d="M12 16 L12 21" fill="none" stroke-width="3.6"/></g>`;
export const lockAllSVG = () => svg(padlock(1, 3, 0.86, '#FF4FA3') + padlock(26, 2, 0.86, '#3DDC97') + padlock(11, 17, 1.08, '#FFD23F'));

// ---------- lock shelf: keep the phone cool ----------
export const coolSVG = () => svg([0, 60, 120].map((d) => `<path d="M24 5 L24 43 M17.6 8.4 L24 14.4 L30.4 8.4 M17.6 39.6 L24 33.6 L30.4 39.6" transform="rotate(${d} 24 24)" fill="none" stroke-width="4"/>`).join(''));

// ---------- zoom: only this bar goes round ----------
// Two arrows chasing each other in a ring.
export const loopSVG = () => {
  const arcs = '<path d="M9 27 Q7 10 24 9 L33 9" fill="none"', back = '<path d="M39 21 Q41 38 24 39 L15 39" fill="none"';
  return svg(`${arcs} stroke-width="9.5"/>${back} stroke-width="9.5"/>` +
    `<path d="M31 1 L43 9.5 L31 18Z" fill="#FF4FA3" stroke-width="3"/><path d="M17 30 L5 38.5 L17 47Z" fill="#FF4FA3" stroke-width="3"/>` +
    `${arcs} stroke="#FF4FA3" stroke-width="4"/>${back} stroke="#FF4FA3" stroke-width="4"/>`);
};

// ---------- per-note settings ----------
// The badge a note wears when it has settings of its own: a tiny sliders sticker.
export function noteBadge() {
  if (typeof document === 'undefined') return null;
  const i = document.createElement('i');
  i.className = 'nb';
  i.innerHTML = tweakSVG();
  return i;
}
// Back to the instrument's own sound: a big curly arrow swinging back round into a little home.
export const resetSVG = () => svg(
  `<path d="M22 44 L22 31 Q22 27 26 27 L40 27 Q44 27 44 31 L44 44Z" fill="${PAPER}" stroke-width="3"/>` +
  `<path d="M18 30 L33 16 L48 30Z" fill="#FF4FA3" stroke-width="3"/>` +
  `<path d="M30 44 L30 36 Q33 33 36 36 L36 44" fill="#FFD23F" stroke-width="2.6"/>` +
  `<path d="M24 12 Q8 4 5 18 Q3 30 14 34" fill="none" stroke-width="4.6"/>` +
  `<path d="M24 12 Q8 4 5 18 Q3 30 14 34" fill="none" stroke="#3DDC97" stroke-width="1.8"/>` +
  `<path d="M10 39 L20 35 L12 28Z" fill="#3DDC97" stroke-width="2.6"/>`);
