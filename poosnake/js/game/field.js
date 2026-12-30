// The floor and what is on it: a grid of cells, each with how much muck it holds, how wet that is, whose it is, paper over it, scorch marks. Everything that
// lays, smears, carves, washes or burns goes through here, and feet read it here. The picture is made of the same cells (render/muck.js): a cell trips from
// TRIP up, and that is exactly where the picture has its edge.
//   dirty[row] / tile[t]: what has changed since the picture was last made; the renderer sets them back to 0.
import { CELL, COARSE, TUNE } from '../core/catalog.js';

export const TRIP = 80, TILE = 14;      // cells to a side of one square of the picture
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

export function createField(w, h) {
  const cols = Math.round(w / CELL), rows = Math.round(h / CELL), N = cols * rows, tc = Math.ceil(cols / TILE), tr = Math.ceil(rows / TILE);
  const amt = new Uint8Array(N), wet = new Uint8Array(N), who = new Uint8Array(N), paper = new Uint8Array(N), burn = new Uint8Array(N), hard = new Uint8Array(N), dirty = new Uint8Array(rows), tile = new Uint8Array(tc * tr);
  const CC = Math.ceil(cols / COARSE), CR = Math.ceil(rows / COARSE), area = new Int16Array(CC * CR), sizes = new Int32Array(CC * CR + 1), queue = new Int32Array(CC * CR), hit = { n: 0, who: 0, wet: 0, hard: false };
  let owed = 0;
  const mark = (x, y) => { dirty[y] = 1; tile[((y / TILE) | 0) * tc + ((x / TILE) | 0)] = 1; };
  /** f(i, x, y, d) for every cell whose middle is nearer than r to px, py */
  function each(px, py, r, f) {
    const x0 = Math.max(0, Math.floor((px - r) / CELL)), x1 = Math.min(cols - 1, Math.floor((px + r) / CELL)), y0 = Math.max(0, Math.floor((py - r) / CELL)), y1 = Math.min(rows - 1, Math.floor((py + r) / CELL)), rr = r * r;
    for (let y = y0; y <= y1; y++) { const dy = (y + 0.5) * CELL - py; for (let x = x0; x <= x1; x++) { const dx = (x + 0.5) * CELL - px, d = dx * dx + dy * dy; if (d < rr) f(y * cols + x, x, y, Math.sqrt(d)); } }
  }
  /* one closure each, made once: nothing is allocated while the game runs */
  let R = 0, PEAK = 255, W = 255, Q = 0, A = 0, B = 0;
  const lay = (i, x, y, d) => {
    let v; if (d <= R) { const k = 1 - (d / R) * (d / R); v = TRIP + 4 + (PEAK - TRIP - 4) * Math.sqrt(k); } else v = (TRIP - 4) * (1 - (d - R) / CELL); v |= 0;
    if (v >= TRIP) { if (paper[i]) paper[i] = 0; burn[i] = 0; if (!hard[i]) who[i] = Q; if (W > wet[i]) wet[i] = W; } else if (amt[i] < TRIP && W > wet[i]) wet[i] = W; if (v > amt[i]) amt[i] = v; mark(x, y);
  };
  const wipe = (i, x, y) => { if (hard[i] && !B) return; if (amt[i] || paper[i] || (Q && burn[i] !== Q)) { A += amt[i]; amt[i] = 0; wet[i] = 0; paper[i] = 0; hard[i] = 0; burn[i] = Q; mark(x, y); } };
  const suck = (i, x, y) => { if (hard[i] || wet[i] > 100 || !amt[i] || paper[i]) return; A += amt[i]; amt[i] = 0; wet[i] = 0; mark(x, y); };
  const sheet = (i, x, y) => { if (hard[i]) return; paper[i] = 255; burn[i] = 0; mark(x, y); };
  const smudge = (i, x, y) => { if (amt[i] < 52) { amt[i] = 52; if (wet[i] < 120) wet[i] = 120; mark(x, y); } };
  const test = (i) => { if (amt[i] >= TRIP && !paper[i]) { hit.n++; hit.who = who[i]; if (wet[i] > hit.wet) hit.wet = wet[i]; if (hard[i]) hit.hard = true; } };

  const F = {
    w, h, cols, rows, amt, wet, who, paper, burn, hard, dirty, tile, tileCols: tc, tileRows: tr, hit, CC, CR, area, sizes,
    clear() { for (const a of [amt, wet, who, paper, burn, hard]) a.fill(0); dirty.fill(1); tile.fill(1); owed = 0; },
    at(x, y) { const i = clamp((y / CELL) | 0, 0, rows - 1) * cols + clamp((x / CELL) | 0, 0, cols - 1); return i; },
    /** would a foot here step in it? */
    muck(x, y) { const i = F.at(x, y); return amt[i] >= TRIP && !paper[i]; },
    /** how many cells of muck lie inside a circle; whose the last of them was and so on in `hit` */
    touch(x, y, r) { hit.n = 0; hit.wet = 0; hit.hard = false; each(x, y, r, test); return hit.n; },
    /** a round dab: it trips up to r from its middle and is a stain for one cell more */
    dab(x, y, r, owner = 0, peak = 255, wetness = 255) { R = r; PEAK = peak; Q = owner; W = wetness; each(x, y, r + CELL, lay); },
    /** take everything away; scorch: what is left is a burn mark this deep; bank: the mop's banks go too. Returns how much it was */
    wipe(x, y, r, scorch = 0, bank = false) { A = 0; Q = scorch; B = bank; each(x, y, r, wipe); return A; },
    /** only what is dry (the robot) */
    suck(x, y, r) { A = 0; each(x, y, r, suck); return A; },
    sheet(x, y, r) { each(x, y, r, sheet); },
    /** a thin smear nobody trips over */
    stain(x, y, r) { each(x, y, r, smudge); },
    /** a foot going through it at x, y towards dx, dy: most of what is under it goes on ahead and out to the sides */
    plough(x, y, r, dx, dy) {
      let got = 0, o = 0, n = 0; each(x, y, r, (i, cx, cy) => { if (amt[i] < 40 || hard[i] || paper[i]) return; const t = (amt[i] * 0.72) | 0; amt[i] -= t; got += t; o = who[i]; n++; mark(cx, cy); }); if (!n) return 0;
      let left = got; const put = (px, py, q, share) => { let m = 0; each(px, py, q, () => { m++; }); if (!m) return; const add = got * share / m; each(px, py, q, (i, cx, cy) => { if (hard[i]) return; const v = Math.min(250, amt[i] + add); left -= v - amt[i]; amt[i] = v; who[i] = o & 7; if (wet[i] < 150) wet[i] = 150; if (v >= TRIP) paper[i] = 0; mark(cx, cy); }); };
      const a = r + 5; put(x + dx * a, y + dy * a, 8, 0.3); put(x + dx * 5 - dy * a, y + dy * 5 + dx * a, 8, 0.3); put(x + dx * 5 + dy * a, y + dy * 5 - dx * a, 8, 0.3); return got;
    },
    /** drying, soaking: a fifth of a second at a time */
    tick(dt) {
      owed += dt; if (owed < 0.2) return; owed -= 0.2; const d = Math.round(255 * 0.2 / TUNE.dry), p = Math.round(255 * 0.2 / TUNE.soak);
      for (let i = 0, y = 0; y < rows; y++) for (let x = 0; x < cols; x++, i++) {
        const a = wet[i], b = paper[i]; if (!a && !b && !burn[i]) continue; let ch = false;
        if (a) { wet[i] = a > d ? a - d : 0; ch = (a >> 5) !== (wet[i] >> 5) || !wet[i]; }
        if (b) { paper[i] = b > p ? b - p : 0; ch = ch || (b >> 4) !== (paper[i] >> 4); if (!paper[i]) { amt[i] = Math.max(amt[i], 190); who[i] = 5; wet[i] = 130; ch = true; } }
        if (burn[i]) { burn[i]--; if (!(burn[i] & 15)) ch = true; } if (ch) mark(x, y);
      }
    },
    /** how much of the rectangle is under muck, 0..1 */
    cover(r) { let n = 0, m = 0; const x0 = (r.x0 / CELL) | 0, x1 = (r.x1 / CELL) | 0, y0 = (r.y0 / CELL) | 0, y1 = (r.y1 / CELL) | 0; for (let y = y0; y < y1; y += 2) for (let x = x0; x < x1; x += 2) { const i = y * cols + x; m++; if (amt[i] >= TRIP && !paper[i]) n++; } return m ? n / m : 1; },
    /** which squares hang together for somebody with feet: area[c] is the number of the piece a square is in (0: no room for feet), sizes[number] how many squares it has */
    survey(r) {
      area.fill(-1); const S = COARSE, x0 = r.x0 / CELL, x1 = r.x1 / CELL, y0 = r.y0 / CELL, y1 = r.y1 / CELL;
      for (let cy = 0; cy < CR; cy++) for (let cx = 0; cx < CC; cx++) {
        const X = cx * S - 1, Y = cy * S - 1; let free = X >= x0 && Y >= y0 && X + S + 2 <= x1 && Y + S + 2 <= y1;
        for (let y = Y; free && y < Y + S + 2; y++) for (let x = X; x < X + S + 2; x++) { const i = y * cols + x; if (amt[i] >= TRIP && !paper[i]) { free = false; break; } } if (!free) area[cy * CC + cx] = 0;
      }
      let id = 0; sizes[0] = 0;
      for (let s = 0; s < area.length; s++) { if (area[s] !== -1) continue; id++; let a = 0, b = 0; queue[b++] = s; area[s] = id; while (a < b) { const c = queue[a++], x = c % CC; if (x > 0 && area[c - 1] === -1) { area[c - 1] = id; queue[b++] = c - 1; } if (x < CC - 1 && area[c + 1] === -1) { area[c + 1] = id; queue[b++] = c + 1; } if (c >= CC && area[c - CC] === -1) { area[c - CC] = id; queue[b++] = c - CC; } if (c < area.length - CC && area[c + CC] === -1) { area[c + CC] = id; queue[b++] = c + CC; } } sizes[id] = b; }
      return id;
    },
    /** the piece somebody at x, y stands in, or the nearest one within two squares */
    piece(x, y) {
      const u = CELL * COARSE, cx = clamp((x / u) | 0, 0, CC - 1), cy = clamp((y / u) | 0, 0, CR - 1); if (area[cy * CC + cx] > 0) return area[cy * CC + cx]; let best = 0, bd = 99;
      for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) { const X = cx + i, Y = cy + j; if (X < 0 || Y < 0 || X >= CC || Y >= CR) continue; const a = area[Y * CC + X], d = i * i + j * j; if (a > 0 && d < bd) { bd = d; best = a; } } return best;
    },
    markAll() { dirty.fill(1); tile.fill(1); }, mark,
  };
  return F;
}
