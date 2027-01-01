// CD+G: karaoke pictures sent as packets, 300 a second, onto a 300 x 216 bitmap of 16 colours. The decoding follows the owner's old
// player (karaoke/cdg-parser.js). New: memory points for seeking, and a scan that finds out when somebody sings (the packets that
// change the colour of letters already on the screen: the wipe). Pure: no DOM (index.js puts the pixels on a canvas).

export const CDG = Object.freeze({ w: 300, h: 216, rate: 300, x0: 6, y0: 12, x1: 294, y1: 204 });      // x0..y1: the part a player shows (the rest is border)
const W = CDG.w, H = CDG.h, EVERY = 1500;      // packets between memory points (5 s)
const PAINT = { r: 3 };                        // px of dark edge and soft shadow round the letters

export function createCdg(bytes) {
  const data = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes || 0), total = Math.floor(data.length / 24);
  let pixels = new Uint8Array(W * H), pal = new Uint8Array(48), bg = 0, border = 0, sx = 0, sy = 0, at = 0;      // at: packets done
  let dirty = null, all = true;                // what changed since it was last painted: a box in pixels, or everything
  const points = [], hits = [];                // hits: [time, row, col] of tiles that recoloured letters

  const touch = (x0, y0, x1, y1) => { if (!dirty) dirty = [x0, y0, x1, y1]; else { if (x0 < dirty[0]) dirty[0] = x0; if (y0 < dirty[1]) dirty[1] = y0; if (x1 > dirty[2]) dirty[2] = x1; if (y1 > dirty[3]) dirty[3] = y1; } };

  function tile(o, xor, note) {
    const c0 = data[o + 4] & 15, c1 = data[o + 5] & 15, row = data[o + 6] & 31, col = data[o + 7] & 63;
    if (row >= 18 || col >= 50) return;
    let changed = 0, was = 0, now = 0;
    for (let r = 0; r < 12; r++) {
      const bits = data[o + 8 + r] & 63; let i = (row * 12 + r) * W + col * 6;
      for (let c = 5; c >= 0; c--, i++) {
        const k = (bits >> c) & 1 ? c1 : c0, a = pixels[i], b = xor ? a ^ k : k;
        if (a === b) continue;
        pixels[i] = b; changed++;
        if (a !== bg && a !== border) was++;
        if (b !== bg && b !== border) now++;
      }
    }
    if (!changed) return;
    touch(col * 6, row * 12, col * 6 + 6, row * 12 + 12);
    if (note && was >= changed * 0.6 && now >= changed * 0.6) hits.push([at / CDG.rate, row, col]);
  }

  function scroll(o, copy) {
    const fill = data[o + 4] & 15, h = data[o + 5] & 63, v = data[o + 6] & 63, hd = h >> 4, vd = v >> 4;
    sx = Math.min(5, h & 7); sy = Math.min(11, v & 15); all = true;
    const dx = hd === 1 ? 6 : hd === 2 ? -6 : 0, dy = vd === 1 ? 12 : vd === 2 ? -12 : 0;
    if (!dx && !dy) return;
    const from = pixels.slice();
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const X = x - dx, Y = y - dy;
      pixels[y * W + x] = X >= 0 && X < W && Y >= 0 && Y < H ? from[Y * W + X] : copy ? from[((Y + H) % H) * W + (X + W) % W] : fill;
    }
  }

  function packet(note) {
    const o = at * 24;
    if ((data[o] & 63) === 9) switch (data[o + 1] & 63) {
      case 1: { bg = data[o + 4] & 15; pixels.fill(bg); all = true; break; }      // the page is wiped (sent up to 16 times in a row)
      case 2: { border = data[o + 4] & 15; for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (x < 6 || x >= 294 || y < 12 || y >= 204) pixels[y * W + x] = border; all = true; break; }
      case 6: tile(o, false, note); break;
      case 38: tile(o, true, note); break;
      case 20: scroll(o, false); break;
      case 24: scroll(o, true); break;
      case 28: case 29: case 30: case 31: {
        const first = data[o + 1] & 1 ? 8 : 0;
        for (let i = 0; i < 8; i++) {
          const a = data[o + 4 + i * 2] & 63, b = data[o + 5 + i * 2] & 63, p = (first + i) * 3;
          const R = (a >> 2) * 17, G = (((a & 3) << 2) | (b >> 4)) * 17, B = (b & 15) * 17;
          if (pal[p] !== R || pal[p + 1] !== G || pal[p + 2] !== B) { pal[p] = R; pal[p + 1] = G; pal[p + 2] = B; all = true; }
        }
        break;
      }
      default:
    }
    at++;
  }

  const keep = () => ({ at, pixels: pixels.slice(), pal: pal.slice(), bg, border, sx, sy });
  const recall = (p) => { at = p.at; pixels.set(p.pixels); pal.set(p.pal); bg = p.bg; border = p.border; sx = p.sx; sy = p.sy; all = true; };

  // once through at the start: memory points, and every wipe
  while (at < total) { if (at % EVERY === 0) points.push(keep()); packet(true); }
  if (!points.length) points.push({ at: 0, pixels: new Uint8Array(W * H), pal: new Uint8Array(48), bg: 0, border: 0, sx: 0, sy: 0 });
  recall(points[0]);

  /* -------------------------------------------------------------- painting: colour, or clear, with a dark edge */
  const near = []; for (let y = -PAINT.r; y <= PAINT.r; y++) for (let x = -PAINT.r; x <= PAINT.r; x++) { const d = Math.hypot(x, y); if (d && d < 3.2) near.push([d, y * W + x, x, y]); } near.sort((a, b) => a[0] - b[0]);
  const EDGE = near.filter((n) => n[0] < 2.3).length, rgb = new Uint8Array(48), clear = new Uint8Array(16), rows = new Uint8Array(H);
  const shade = (r, g, b) => (r * 0.3 + g * 0.59 + b * 0.11) / 255;

  function colours() {
    const paper = shade(pal[bg * 3], pal[bg * 3 + 1], pal[bg * 3 + 2]) > 0.6;      // dark letters on a light page: with the page gone they need turning round
    for (let c = 0; c < 16; c++) {
      let r = pal[c * 3], g = pal[c * 3 + 1], b = pal[c * 3 + 2];
      clear[c] = c === bg || c === border || (r === pal[bg * 3] && g === pal[bg * 3 + 1] && b === pal[bg * 3 + 2]) ? 1 : 0;
      if (paper) { const l = shade(r, g, b); if (l < 0.45) { const k = 0.85 - l; r = Math.min(255, r + 255 * k); g = Math.min(255, g + 255 * k); b = Math.min(255, b + 255 * k); } }
      else { const l = shade(r, g, b); if (l < 0.42 && Math.max(r, g, b) > 100) { const k = (0.42 - l) / (1 - l); r += (255 - r) * k; g += (255 - g) * k; b += (255 - b) * k; } }      // a deep blue is lost against the dark edge; black is left (it is an outline)
      rgb[c * 3] = r; rgb[c * 3 + 1] = g; rgb[c * 3 + 2] = b;
    }
  }

  /** brings `rgba` (W x H x 4) up to date with what has been decoded. -> the box that changed [x0, y0, x1, y1], or null */
  function paint(rgba) {
    if (!all && !dirty) return null;
    if (all) colours();
    const r = PAINT.r, [x0, y0, x1, y1] = all ? [0, 0, W, H] : [Math.max(0, dirty[0] - r), Math.max(0, dirty[1] - r), Math.min(W, dirty[2] + r), Math.min(H, dirty[3] + r)];
    const ry0 = Math.max(0, y0 - r), ry1 = Math.min(H, y1 + r);
    for (let y = ry0; y < ry1; y++) { let on = 0; for (let i = y * W, e = i + W; i < e; i++) if (!clear[pixels[i]]) { on = 1; break; } rows[y] = on; }
    for (let y = y0; y < y1; y++) {
      let any = 0; for (let k = Math.max(0, y - r); k <= Math.min(H - 1, y + r); k++) any |= rows[k];
      if (!any) { rgba.fill(0, (y * W + x0) * 4, (y * W + x1) * 4); continue; }
      for (let x = x0; x < x1; x++) {
        const i = y * W + x, o = i * 4, c = pixels[i];
        if (!clear[c]) { rgba[o] = rgb[c * 3]; rgba[o + 1] = rgb[c * 3 + 1]; rgba[o + 2] = rgb[c * 3 + 2]; rgba[o + 3] = 255; continue; }
        let k = 0; const n = near.length;
        for (; k < n; k++) { const q = near[k], X = x + q[2], Y = y + q[3]; if (X >= 0 && X < W && Y >= 0 && Y < H && !clear[pixels[i + q[1]]]) break; }
        rgba[o] = 43; rgba[o + 1] = 16; rgba[o + 2] = 38; rgba[o + 3] = k < EDGE ? 240 : k < n ? 105 : 0;
      }
    }
    all = false; dirty = null;
    return [x0, y0, x1, y1];
  }

  return {
    seconds: total / CDG.rate, hits,
    lines: readWipes(hits),
    get pixels() { return pixels; }, get scroll() { return [sx, sy]; }, get background() { return bg; },
    /** the bitmap as it is at t: forward from where it is, or from the nearest memory point */
    seek(t) {
      const want = Math.max(0, Math.min(total, Math.floor((t || 0) * CDG.rate) + 1)), p = points[Math.min(points.length - 1, Math.floor(want / EVERY))];
      if (want < at || p.at > at) recall(p);
      while (at < want) packet(false);
    },
    paint,
    repaint() { all = true; },
  };
}

/* ------------------------------------------------------------------ the wipe -> lines and syllables */
// A wipe goes along a row a column (6 px) at a time, 0.03 to 0.2 s each; a line being painted goes ten times as fast.
export function readWipes(hits) {
  const steps = [];                            // one per column: a line is two or three tiles high
  for (let i = 0; i < hits.length; i++) {
    const [t, row, col] = hits[i]; let back = 0, ahead = 0;
    for (let k = i - 1; k >= 0 && t - hits[k][0] < 0.1; k--) if (hits[k][1] === row && hits[k][2] !== col) back++;
    for (let k = i + 1; k < hits.length && hits[k][0] - t < 0.1; k++) if (hits[k][1] === row && hits[k][2] !== col) ahead++;
    if (Math.max(back, ahead) > 6) continue;
    const p = steps[steps.length - 1];
    if (p && p.col === col && Math.abs(p.row - row) <= 2 && t - p.t < 0.5) continue;
    steps.push({ t, row, col });
  }
  const runs = [];
  for (const s of steps) {
    const run = runs[runs.length - 1], p = run?.[run.length - 1];
    if (p && s.t - p.t < 1.2 && Math.abs(s.row - run[0].row) <= 2 && s.col >= p.col - 1) run.push(s); else runs.push([s]);
  }
  const lines = [];
  for (const run of runs) {
    if (run.length < 2) continue;              // a stray tile is not singing
    const syl = []; let from = run[0], n = 0;
    const gaps = run.slice(1).map((s, i) => s.t - run[i].t).sort((a, b) => a - b), usual = Math.max(0.02, gaps[gaps.length >> 1] || 0.08);
    const add = (t1) => { const d = Math.max(0.12, t1 - from.t); syl.push({ t0: from.t, t1: from.t + d, open: [0.92, 0.7, 0.82, 0.64][(from.col + syl.length) % 4] }); };
    run.forEach((s, i) => {
      if (i) {
        const p = run[i - 1], gap = s.t - p.t, slow = gap > Math.max(0.3, usual * 3.5), space = s.col - p.col >= 2;
        if (slow || (n >= 3 && space) || (n >= 6 && s.t - from.t > 0.3)) { add(slow && gap > 0.7 ? p.t + 0.35 : s.t); from = s; n = 0; }
      }
      n++;
    });
    add(run[run.length - 1].t + Math.min(0.35, Math.max(0.12, usual * 1.5)));
    const p = lines[lines.length - 1], time = run[0].t;
    if (p && p.end > time - 0.02) { p.end = time - 0.02; const l = p.syl[p.syl.length - 1]; l.t1 = Math.max(l.t0 + 0.05, Math.min(l.t1, p.end)); p.end = Math.max(p.end, l.t1); }
    lines.push({ time, end: syl[syl.length - 1].t1, syl });
  }
  return lines;
}
