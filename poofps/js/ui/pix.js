// Everything that is drawn pixel by pixel: our own lettering (a small face with a fat left stem, and a big one for numbers) and the little pictures of the bar.
const DARK = '#1d1226';

/* The small face: seven rows, five wide, one letter of base 32 a row. Each glyph is as wide as its ink. */
const SMALL = {
  A: 'eppvppp', B: 'uppuppu', C: 'epooope', D: 'upppppu', E: 'voouoov', F: 'voouooo', G: 'foorppf', H: 'pppvppp', I: 'ooooooo', J: '7333rre', K: 'pqssqpp', L: 'oooooou', M: 'hrvvlhh', N: 'ptvrppp', O: 'epppppe', P: 'uppuooo', Q: 'eppppqd', R: 'uppuqpp', S: 'fooe33u', T: 'ucccccc', U: 'ppppppe', V: 'pppppe4', W: 'hhlvvrh', X: 'ppe4epp', Y: 'pppeccc', Z: 'v36coov',
  0: 'eprtppe', 1: 'csccccu', 2: 'ej36cov', 3: 'u33e33u', 4: 'jjjv333', 5: 'voou33u', 6: 'eoouppe', 7: 'v336ccc', 8: 'eppeppe', 9: 'ejjf33e',
  '.': '00000oo', ',': '0000oo8', '!': 'oooo0oo', '?': 'ej36c0c', ':': '0oo0oo0', "'": 'oo80000', '-': '000u000', '+': '00cuc00', '/': '3364coo', '(': 'coooooc', ')': 'occccco', '%': 'pq444bj',
};
/* The big one: twelve rows of eight, for numbers only. */
const BIG = {
  0: '3c7effe7e7e7e7e7e7ff7e3c', 1: '1c3c7c7c1c1c1c1c1c1c7f7f', 2: '3c7effe7070f1e3c78f0ffff', 3: '7cfeff07073e3e0707fffe7c', 4: '0e1e3e3e6eeecefffffF0e0e', 5: 'ffffe0e0fcfeff0707fffe7c',
  6: '3c7efce0e0fcfeffe7ff7e3c', 7: 'ffffff070e0e1c1c38383838', 8: '3c7ee7e7e77e7ee7e7ff7e3c', 9: '3c7effe7ff7f3f07073f7e3c', '*': '00000066ffdbdbff66000000', '-': '0000000000ffff0000000000',
};
function glyph(c, big) {
  if (big) { const s = BIG[c]; return s ? { w: 8, rows: Array.from({ length: 12 }, (_, i) => parseInt(s.slice(i * 2, i * 2 + 2), 16)), top: 7 } : { w: 4, rows: [], top: 7 }; }
  const s = SMALL[c]; if (!s) return { w: 2, rows: [], top: 4 };
  const rows = [...s].map((x) => parseInt(x, 32)), all = rows.reduce((a, b) => a | b, 0); let w = 5; while (w > 1 && !(all & (1 << (5 - w)))) w--;
  return { w, rows, top: 4 };
}
const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, w); c.height = Math.max(1, h); return c; };
/** a dark edge round whatever is drawn in c (which has a pixel to spare on every side) */
function edge(c, colour = DARK) {
  const w = c.width, h = c.height, g = c.getContext('2d'), d = g.getImageData(0, 0, w, h).data; g.fillStyle = colour;
  const at = (x, y) => x >= 0 && y >= 0 && x < w && y < h && d[(y * w + x) * 4 + 3] > 0;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (!at(x, y) && (at(x - 1, y) || at(x + 1, y) || at(x, y - 1) || at(x, y + 1) || at(x - 1, y - 1) || at(x + 1, y + 1) || at(x - 1, y + 1) || at(x + 1, y - 1))) g.fillRect(x, y, 1, 1);
  return c;
}
const made = new Map();
/** words as a little picture, kept: [light, shade] are the colours of the upper and the lower half */
export function words(text, colours = ['#fff8e6', '#f1d9ae'], big = false, mono = false) {
  text = String(text).toUpperCase(); const key = text + colours + big + mono; let c = made.get(key); if (c) return c;
  const list = [...text].map((ch) => glyph(ch, big)), h = big ? 12 : 7, wide = (g) => (mono && !big ? 5 : g.w), W = list.reduce((a, g) => a + wide(g) + 1, 0) - 1;
  c = canvas(W + 2, h + 2); const g = c.getContext('2d'); let x = 1;
  for (const q of list) { const n = big ? 8 : 5; q.rows.forEach((r, y) => { g.fillStyle = y < q.top ? colours[0] : colours[1]; for (let i = 0; i < n; i++) if (r & (1 << (n - 1 - i))) g.fillRect(x + i, y + 1, 1, 1); }); x += wide(q) + 1; }
  edge(c); if (made.size > 240) made.clear(); made.set(key, c); return c;
}
/** words broken into lines no wider than w pixels */
export function lines(text, w) {
  const out = []; let now = ''; for (const word of String(text).split(/\s+/)) { const t = now ? now + ' ' + word : word; if (now && words(t).width > w) { out.push(now); now = word; } else now = t; }
  if (now) out.push(now); return out;
}

const INK = { b: '#7a4a24', B: '#a86d38', d: '#4b2a15', r: '#d5343f', R: '#f4676a', y: '#eeb32c', Y: '#ffdc6b', o: '#d07f1f', g: '#5f9a34', G: '#9bcc55', s: '#8ea3b5', S: '#cfdde6', w: '#fff8ea', t: '#d98d55', T: '#f3b582', p: '#e65a95', P: '#ff9dc3', m: '#c98f35', M: '#e9bb62', a: '#2f9586', A: '#7adfc9', c: '#b98b5e', C: '#dcb88c', l: '#2f7fd0', L: '#73b8f5' };
export function sprite(rows, rim = DARK) { const w = Math.max(...rows.map((r) => r.length)), c = canvas(w + 2, rows.length + 2), g = c.getContext('2d'); rows.forEach((r, y) => [...r].forEach((k, x) => { if (INK[k]) { g.fillStyle = INK[k]; g.fillRect(x + 1, y + 1, 1, 1); } })); return rim ? edge(c, rim) : c; }
const once = (f) => { let v; return () => (v ??= f()); };

export const ammoPic = once(() => ({
  nuggets: sprite(['..bb..', '.bBBb.', '.bbbb.', 'bBBbbb', 'bbbbbd', '.dbdd.']),
  scoops: sprite(['.MMm..', 'MMmmm.', 'Mmmmm.', 'smmmms', '.sSSs.', '..ss..']),
  logs: sprite(['......', 'Bbbbb.', 'BBbbbC', 'bbbbCc', 'dddddC', '......']),
  gas: sprite(['.GG.g.', 'GGGggg', 'GggggG', 'gggggg', 'dggdgg', '......']),
}));
export const weaponPic = once(() => [null,
  sprite(['......bb......', '.....bBBb.....', '....bBBbbb....', '....bbbbbd....', '..aa.bbbd.aa..', '.aAAaaaaaaaAa.', '.aAAAAAAAAAaa.', '..aAAAAAAAaa..', '....aaaaaa....', '....aAAAa.....']),
  sprite(['..............', '..rrrrrrr.....', '.rRRRRRRrr....', '.rRRRRRRrrww..', '.rRwwwwRrrwwwb', '.rRwwwwRrrwwwb', '.rrrrrrrrrww..', '.rrrrrrrr.....', '..rrrrrr......', '..............']),
  sprite(['..yyyyyyy.....', '..y.....y.....', '.sssssssssbb..', '.sSSSSSSssbbb.', '.sSSSSSSssbbbb', '..sSSSSSs.bbb.', '..sSSSSSs.bb..', '...sssss......', '....oo........', '....oo........']),
  sprite(['......mm......', '.....mMMm.....', '....mMMMMm....', '...mmmmmmmm...', '..pppppppppp..', '..pPPPPPPPpsss', '..pPPPPPPPpsmm', '...ppppppp....', '....cccc......', '....cccc......']),
  sprite(['..............', '.cccccccccc...', 'cCCCCCCCCCcc..', 'cCCCCCCCCCcbb.', 'cCCCCCCCCcbBbb', 'cCCCCCCCCCcbb.', '.cccccccccc...', '....tt..tt....', '....tt..tt....', '..............']),
  sprite(['...........yy.', '.........yyYy.', '.rr....yyYYYy.', 'rRRryyyyYYYYyg', 'rRRryYYYYYYYyg', 'rRRryyyyYYYYyg', '.rr....yyYYYy.', '.........yyYy.', '...........yy.', '..............']),
  sprite(['..yyyyy.......', '..yYYYy.......', '..yYYYy.......', '..yYYYy.......', '..yYYyyyyyyy..', '..yYYYYYYYYYy.', '..yyYYYYYYYyy.', '....yYYYYYy...', '....yyYYYy....', '...yyyyyyyy...']),
]);
export const powerPic = once(() => ({
  sauce: sprite(['...w...', '...r...', '..rrr..', '..rRr..', '.rRRRr.', '.rwwwr.', '.rwRwr.', '.rwwwr.', '.rRRRr.', '.rrrrr.']),
  boots: sprite(['.......', 'gg..gg.', 'gG..gG.', 'gG..gG.', 'gG..gG.', 'gGg.gGg', 'gGGggGG', 'ggggggg', '.......', '.......']),
  fresh: sprite(['...l..w', '..sss..', '.lLLLlw', '.lLLLl.', '.lwwwlw', '.lwwwl.', '.lLLLl.', '.lLLLl.', '.lllll.', '.......']),
  skates: sprite(['.pppp..', 'ypPPp..', 'yypPPp.', '.ypPPp.', '..pPPpp', '.pPPPPp', '.wwwwww', '.yy..yy', '.yy..yy', '.......']),
  steam: sprite(['...w...', '..SwS..', '.SwwwS.', 'SwwwwwS', '.wwwww.', 'SwwwwwS', 'wwwwwww', 'SwwwwwS', '.SSSSS.', '.......']),
}));
const COAT = ['....yyy....', '...yoooy...', '..yyoooyy..', '.yyYyyyYyy.', 'yyYyyoyyYyy', 'yyYyyyyyYyy', 'yy.yyoyy.yy', 'oo.yyyyy.oo', '...yyoyy...', '...yyyyy...', '..yyyyyyy..'];
export const coatPic = once(() => ({ on: sprite(COAT), off: sprite(COAT.map((r) => r.replace(/[yYo]/g, 's'))) }));
/* the keys: a shape as well as a colour, and a dull hollow of the same shape while it is missing */
const SHAPE = { red: ['#######', '#######', '##   ##', '##   ##', '##   ##', '#######', '#######'], yellow: ['   #   ', '   #   ', '  ###  ', '  ###  ', ' ## ## ', ' ##### ', '#######'], blue: ['  ###  ', ' ##### ', '##   ##', '##   ##', '##   ##', ' ##### ', '  ###  '] };
export const KEYCOL = { red: ['#ff6f66', '#e0262e'], yellow: ['#ffe27a', '#f2b21c'], blue: ['#8fd0ff', '#2c7fe0'] };
export const keyPic = once(() => Object.fromEntries(Object.entries(SHAPE).map(([k, rows]) => [k, [false, true].map((on) => { const c = canvas(9, 9), g = c.getContext('2d'); rows.forEach((r, y) => [...r].forEach((p, x) => { if (p === '#') { g.fillStyle = on ? KEYCOL[k][y < 3 ? 0 : 1] : '#3b7f88'; g.fillRect(x + 1, y + 1, 1, 1); } })); return edge(c, on ? DARK : '#164b55'); })])));
