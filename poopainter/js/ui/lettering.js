// The house lettering. Every glyph is a centre line that gets drawn as a fat round stroke, so words look
// squeezed out of a tube. Used for the wordmark and every big title: no font needed.
// Each glyph: [advance, path]. Cap height runs from y=10 to y=90.
const G = {
  A: [60, 'M8 90L30 10L52 90M17 62H43'],
  B: [58, 'M10 10V90H30C56 90 56 48 30 48H10M10 10H28C50 10 50 48 28 48'],
  C: [60, 'M54 26C44 4 10 4 10 50S44 96 54 74'],
  D: [64, 'M10 10V90H22C64 90 64 10 22 10Z'],
  E: [56, 'M48 10H10V90H50M10 50H42'],
  F: [52, 'M48 10H10V90M10 52H40'],
  G: [64, 'M54 26C44 4 10 4 10 50S54 98 55 58H38'],
  H: [62, 'M10 10V90M52 10V90M10 50H52'],
  I: [20, 'M10 10V90'],
  J: [50, 'M40 10V66C40 96 10 96 8 70'],
  K: [58, 'M10 10V90M50 10L12 52L52 90'],
  L: [52, 'M10 10V90H46'],
  M: [78, 'M9 90V10L39 60L69 10V90'],
  N: [64, 'M10 90V10L54 90V10'],
  O: [68, 'M34 10C2 10 2 90 34 90S66 10 34 10Z'],
  P: [58, 'M10 90V10H30C58 10 58 56 30 56H10'],
  Q: [68, 'M34 10C2 10 2 90 34 90S66 10 34 10ZM42 66L62 92'],
  R: [60, 'M10 90V10H30C58 10 58 54 30 54H10M30 54L52 90'],
  S: [58, 'M48 24C40 4 10 6 11 30C13 54 50 44 49 70C48 96 16 96 8 76'],
  T: [60, 'M6 10H54M30 10V90'],
  U: [64, 'M10 10V60C10 100 54 100 54 60V10'],
  V: [60, 'M8 10L30 90L52 10'],
  W: [86, 'M7 10L23 90L43 28L63 90L79 10'],
  X: [58, 'M8 10L50 90M50 10L8 90'],
  Y: [60, 'M6 10L30 52L54 10M30 52V90'],
  Z: [58, 'M8 10H50L8 90H52'],
  '?': [54, 'M8 28C10 4 48 4 46 30C44 48 27 46 27 62M27 89V90'],
  '!': [20, 'M10 10V60M10 89V90'],
  "'": [18, 'M9 10V26'],
  '.': [18, 'M9 89V90'],
  '-': [36, 'M8 52H28'],
  ' ': [26, ''],
};
const GAP = 9;

/** A title. The word is in aria-label; the drawing is one path in the current text colour. */
export function title(text, cls = '') {
  let x = 4, d = '';
  for (const ch of text.toUpperCase()) {
    const g = G[ch] || G[' '];
    if (g[1]) d += `<path transform="translate(${x} 0)" d="${g[1]}"/>`;
    x += g[0] + GAP;
  }
  const s = document.createElement('span');
  s.className = 'pp-title ' + cls;
  s.setAttribute('role', 'img');
  s.setAttribute('aria-label', text);
  s.innerHTML = `<svg viewBox="0 -4 ${x} 108" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="22" stroke-linecap="round" stroke-linejoin="round">${d}</g></svg>`;
  s.style.setProperty('--ar', (x / 108).toFixed(3));
  return s;
}

/* The wordmark: tube letters with volume, a toilet seat and a puckered ring for the two Os. */
const TILT = [-5, 3, -3, 4, -3, 4, -4, 3, -4, 5];
const DROP = [2, -4, 3, -2, 2, -5, 3, -3, 3, -1];
export function wordmark(cls = '') {
  let x = 14, i = 0;
  const outline = [], body = [], extra = [];
  for (const ch of 'POOPAINTER') {
    const [w, d] = G[ch];
    const tf = `transform="translate(${x} ${DROP[i]}) rotate(${TILT[i]} ${w / 2} 50)"`;
    if (i === 1 || i === 2) {
      const cx = w / 2, seat = i === 1;
      outline.push(`<ellipse ${tf} cx="${cx}" cy="50" rx="39" ry="52" fill="#2b160b" stroke="none"/>`);
      let g = '';
      if (seat) {
        g = `<ellipse cx="${cx}" cy="50" rx="32" ry="45" fill="#fffdf6"/><path d="M${cx - 25} 62C${cx - 30} 30 ${cx - 14} 11 ${cx + 2} 11" fill="none" stroke="#d9e8e4" stroke-width="5" stroke-linecap="round"/>
          <ellipse cx="${cx}" cy="52" rx="17" ry="27" fill="#2b160b"/><ellipse cx="${cx}" cy="55" rx="12" ry="20" fill="#7cc9e6"/><path d="M${cx - 5} 47c4-4 7-3 9 0" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round"/>`;
      } else {
        let creases = '';
        for (let k = 0; k < 14; k++) {
          const a = (k / 14) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
          creases += `M${(cx + c * 11).toFixed(1)} ${(50 + s * 14).toFixed(1)}L${(cx + c * 25).toFixed(1)} ${(50 + s * 36).toFixed(1)}`;
        }
        g = `<ellipse cx="${cx}" cy="50" rx="32" ry="45" fill="#f58fa8"/><path d="${creases}" stroke="#c94f73" stroke-width="4.5" stroke-linecap="round" fill="none"/>
          <ellipse cx="${cx}" cy="50" rx="9" ry="13" fill="#5b1b2c"/><path d="M${cx - 26} 40C${cx - 24} 22 ${cx - 14} 13 ${cx - 5} 12" fill="none" stroke="#ffd9e2" stroke-width="5" stroke-linecap="round"/>`;
      }
      extra.push(`<g ${tf}>${g}</g>`);
    } else {
      outline.push(`<path ${tf} d="${d}"/>`);
      body.push(`<path ${tf} d="${d}"/>`);
    }
    x += w + (i === 1 || i === 2 || i === 0 ? 18 : 15);
    i++;
  }
  // three drips: letters this fresh do not hold still
  const drips = '<path d="M27 92V110M424 94V118M640 90V106"/>';
  const s = document.createElement('span');
  s.className = 'pp-word ' + cls;
  s.setAttribute('role', 'img');
  s.setAttribute('aria-label', 'Poopainter');
  s.innerHTML = `<svg viewBox="0 -14 ${x} 146" aria-hidden="true"><g fill="none" stroke-linecap="round" stroke-linejoin="round">
    <g stroke="#2b160b" stroke-width="38">${outline.join('')}</g><g stroke="#2b160b" stroke-width="24">${drips}</g>
    <g stroke="#6b3a18" stroke-width="25">${body.join('')}</g><g stroke="#6b3a18" stroke-width="12">${drips}</g>
    <g stroke="#96592a" stroke-width="15" transform="translate(-2 -3)">${body.join('')}</g>
    <g stroke="#f3cf9b" stroke-width="4.5" stroke-dasharray="26 34 9 60" transform="translate(-5 -6)">${body.join('')}</g>
    ${extra.join('')}</g></svg>`;
  return s;
}
