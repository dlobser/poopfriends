// Made-up words and a made-up CD+G stream for lyrics-test.mjs and lyrics-view.html.
export const WORDS = `[ti:The Wobbly Mop]
[ar:Nobody At All]
[00:05.00]Wobble the mop on a sunny afternoon
[00:08.60]Everybody bring a bucket and a spoon
[00:12.20]Hop!
[00:13.40]A very long line about a hippo who has eaten eleven enormous puddings and now would like to sit down
[00:20.50]There is a puddle on the moon
[00:24.00]
[00:36.00]Back again, the puddle is purple
[00:39.50]床がすべるよ、モップを持ってきて
[00:43.50]مرحبا يا ممسحة الأرض
[00:47.50]Швабра скачет по луже 🎤💩🎉
[00:51.50]Ça glisse déjà, señor Größe!
[00:55.50]Mop mop mop, that is all`;
export const TIMED = `[00:02.00]<00:02.00>Mop <00:02.40>it <00:02.80>up <00:03.20>now<00:04.40>
[00:05.00]<00:05.00>Slip<00:05.30>per<00:05.55>y <00:06.00>floor<00:08.00>
[00:14.00]<00:14.00>One <00:14.50>big <00:15.00>splash <00:16.00>to<00:16.25>day`;

const G = {      // a tiny alphabet, 5 x 7, drawn double height and width into tiles
  M: ['10001', '11011', '10101', '10101', '10001', '10001', '10001'], O: ['01110', '10001', '10001', '10001', '10001', '10001', '01110'], P: ['11110', '10001', '10001', '11110', '10000', '10000', '10000'],
  W: ['10001', '10001', '10001', '10101', '10101', '11011', '10001'], B: ['11110', '10001', '10001', '11110', '10001', '10001', '11110'], L: ['10000', '10000', '10000', '10000', '10000', '10000', '11111'], E: ['11111', '10000', '10000', '11110', '10000', '10000', '11111'], ' ': ['00000', '00000', '00000', '00000', '00000', '00000', '00000'],
};
/** two pages, four lines: painted quickly, then wiped a column at a time. -> { bytes, lines: [{ from, to }] } */
export function fakeCdg() {
  const packs = [], lines = [];
  const put = (inst, d) => { const p = new Uint8Array(24); p[0] = 9; p[1] = inst; p.set(d, 4); packs.push(p); }, rest = (t) => { while (packs.length < t * 300) packs.push(new Uint8Array(24)); };
  const colour = (r, g, b) => [(r << 2) | (g >> 2), ((g & 3) << 4) | b];
  const palette = [[1, 1, 6], [15, 15, 15], [0, 0, 0], [15, 5, 9], [0, 0, 0], [0, 0, 0], [0, 0, 0], [0, 0, 0]];
  const tiles = (text, row) => {            // a letter is 12 x 14 px in 2 tiles of 6, two rows of 12
    const w = text.length * 2, out = []; const on = (x, y) => { const g = G[text[Math.floor(x / 12)]], c = Math.floor((x % 12) / 2), r = Math.floor((y - 5) / 2); return c < 5 && r >= 0 && r < 7 && g[r][c] === '1'; };
    const c0 = Math.floor((50 - w) / 2);
    for (let c = 0; c < w; c++) for (let r = 0; r < 2; r++) { const bits = []; for (let y = 0; y < 12; y++) { let b = 0; for (let x = 0; x < 6; x++) b = (b << 1) | (on(c * 6 + x, r * 12 + y) ? 1 : 0); bits.push(b); } if (bits.some(Boolean)) out.push([c, [row + r, c0 + c, ...bits]]); }
    return out;
  };
  const page = (t, rows) => {
    rest(t); for (let i = 0; i < 16; i++) put(1, [0, i]); put(2, [0]); put(28, palette.flatMap((c) => colour(...c)));
    for (const [text, row] of rows) for (const [, d] of tiles(text, row)) put(6, [0, 1, ...d]);
    for (const [text, row, from] of rows) {
      const from2 = from, all = tiles(text, row); let col = -1, k = 0;
      for (const [c, d] of all) { if (c !== col) { col = c; k = c; rest(from2 + k * 0.09); if (c === all[0][0]) lines.push({ from: packs.length / 300, to: 0 }); } put(38, [0, 2, ...d]); }
      lines[lines.length - 1].to = packs.length / 300;
    }
  };
  page(1, [['MOP MOP', 5, 3], ['WOBBLE MOP', 9, 5.5]]);
  page(12, [['PLOP PLOP', 5, 14], ['BOW LOW MOP', 9, 16]]);
  rest(22);
  const bytes = new Uint8Array(packs.length * 24); packs.forEach((p, i) => bytes.set(p, i * 24));
  return { bytes, lines };
}
