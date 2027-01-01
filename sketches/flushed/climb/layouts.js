// The layouts of round 11 (CONTRACT.md, "ROUND 11: four layouts"): how the shaft of a stage is put together where its record asks for a kind of its own (stage.layout.kind).
// Each one is called by attempt() in level.js in place of the old plan of platforms, with that function's own tools, and leaves behind what the old plan leaves: pads (the way up, one after the other, each proven by
// joins()), gates, pools, zones, stamps. It returns { open, treats, vents, hot, count } or null when this try came to nothing. Everything is in the grid of level.js: cells of 4 px, y down.
//
//   maze   storeys of long catwalks right across the room, joined by uprights: one way up at a time, at the far end; forks, dead ends, closed chambers

const TH = 9;      // cells: how thick a catwalk is

/** a catwalk stood on its end: the same picture turned a quarter, its bright edge to the left. Made once a kit */
const turned = new WeakMap(), deep = new WeakMap();
export function upright(p) {
  if (turned.has(p)) return turned.get(p); const w = p.h, h = p.w, mask = new Uint8Array(w * h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) mask[y * w + x] = p.mask[x * p.w + (p.w - 1 - y)];
  const q = { kind: 'upright', look: p.look, w, h, mask, line: h - p.x1, x0: p.line, x1: w }, W = w * 4, H = h * 4, S = p.w * 4;
  for (const k of ['albedo', 'relief', 'mat']) if (p[k]) { const o = q[k] = new Uint32Array(W * H), s = p[k]; for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const v = s[x * S + (S - 1 - y)]; o[y * W + x] = k === 'relief' ? v & 0xffff0000 | v >>> 8 & 255 | 255 - (v & 255) << 8 : v; } }      // what pointed up points left now
  turned.set(p, q); return q;
}

/** can he do the hop from a to b with half of him still on a? joins() alone also counts those that only the last pixels of a round lip allow */
export const surely = (X, a, b) => { if (a.kind === 'floor' || a.kind === 'mass') return true; X.C.look((a.y >> 2) - 48, (a.low >> 2) + 14, X.pools); const l = (a.here || X.starts(a)).filter(n => { const x = n % X.GW * 4; return x > a.x0 && x < a.x1; }); return X.joins({ ...a, here: l }, b); };

export function maze(X) {
  const { no, G, GH, GW, C, pads, gates, pools, stamps, quiet, zones, noFill, M, looks, PIECES, g, R, J, pick, shuffle, rnd, padOf, starts, joins, plug, pondOf, keep, back, over, TOP, LEFT, RIGHT, FLOOR } = X;
  const open = [], treats = [], vents = [], hot = [], forks = [], doors = [], closed = [], ways = [], guards = [], count = { dead: 0, vaults: 0, hot: 0, forks: 0, vents: 0, heaps: 0, cracks: 0, stubs: 0, lifts: 0, walks: [] }, lists = [open, treats, vents, hot, forks, doors, closed, ways, guards, count.walks];
  const last = () => pads[pads.length - 1], cell = v => Math.round(v / 4), thick = p => { let t = deep.get(p); if (t) return t; let b = p.h - 1; while (b > p.line && !p.mask.subarray(b * p.w, (b + 1) * p.w).some(v => v)) b--; deep.set(p, t = b + 1 - p.line); return t; }, wide = p => p.x1 - p.x0;
  const IN = (LEFT >> 2) + 3, OUT = (RIGHT >> 2) - 3;      // the first and last column clear of the side walls
  /** a piece in the grid, only where nothing is yet and only inside clip (cells) */
  const put = (p, gx, gy, flip, clip) => { const m = looks[p.look], x0 = Math.max(0, clip ? clip.x0 : 0), x1 = Math.min(GW, clip ? clip.x1 : GW), y0 = Math.max(0, clip ? clip.y0 : 0), y1 = Math.min(GH, clip ? clip.y1 : GH); for (let j = 0; j < p.h; j++) { const y = gy + j; if (y < y0 || y >= y1) continue; for (let i = 0; i < p.w; i++) { const x = gx + i; if (x >= x0 && x < x1 && p.mask[j * p.w + (flip ? p.w - 1 - i : i)] && !G[y * GW + x]) G[y * GW + x] = m; } } stamps.push({ p, gx, gy, flip: !!flip, ...(clip && { clip: { ...clip } }) }); };
  /** a catwalk from column a to column b, its top at row y: two of the kit's, end to end, each cut off in the middle */
  const beam = (a, b, y, look) => { if (b - a < 6) return; const l = PIECES.catwalk.filter(p => p.look === look), p = l.sort((p, q) => wide(q) - wide(p))[0], m = Math.max(b - wide(p), Math.min(a + wide(p), a + b >> 1)); put(p, a - p.x0, y - p.line, false, { x0: a, x1: m, y0: y, y1: y + 20 }); put(p, b - p.x1, y - p.line, false, { x0: m, x1: b, y0: y, y1: y + 20 }); };
  /** an upright whose bright side is at column c, going back from it (dir -1: to the right of c; 1: to the left), rows y0 to y1 */
  const post = (c, dir, y0, y1, look) => { const l = PIECES.catwalk.filter(p => p.look === look), p = upright(l.sort((p, q) => wide(p) - wide(q))[0]); put(p, dir < 0 ? c - p.x0 : c - (p.w - p.x0), y0 - p.line - 6, dir > 0, { x0: dir < 0 ? c : c - TH, x1: dir < 0 ? c + TH : c, y0, y1 }); };
  const box = (x0, x1, y0, y1, m) => { for (let y = Math.max(0, y0); y < Math.min(GH, y1); y++) for (let x = Math.max(0, x0); x < Math.min(GW, x1); x++) if (!G[y * GW + x]) G[y * GW + x] = m; }, bare = (x0, x1, y0, y1) => { for (let y = Math.max(0, y0); y < Math.min(GH, y1); y++) for (let x = Math.max(0, x0); x < Math.min(GW, x1); x++) noFill[y * GW + x] = 1; };
  const topAt = (x, from) => { let y = Math.max(0, from); while (y < GH && !G[y * GW + x]) y++; return y; };
  const floorPad = (a, b, y, more) => padOf(a * 4, b * 4, x => { const t = topAt(x, y - 5); return t <= y + 14 ? t : -1; }, { kind: 'catwalk', side: 0, dir: 0, ...more }), low = p => { p.low = Math.max(...p.top) * 4; return p; };
  const push = p => { const a = last(); if (!joins(a, p) || !surely(X, a, p)) return false; C.look((p.y >> 2) - 20, (p.low >> 2) + 8, pools); p.room = p.kind === 'catwalk' || p.kind === 'lip' ? 0 : starts(p).length; pads.push(p); return true; };      // a floor has no room to lose: what stands on it comes later

  // ---- the plan: which storeys, from the bottom up. Two of them have a trough of water let into their floor and are tall on both sides of it
  const gaps = []; const kinds = shuffle([...new Set(g.pools)].slice(0, g.rides > 2 ? 1 : 2)), third = pick(g.third), high = kinds.map(() => rnd() < .55);
  let y = 1e9; for (let x = IN; x < OUT; x++) y = Math.min(y, topAt(x, (FLOOR >> 2) - 60)); const END = TOP - 6 >> 2; let blocks = null, plain = 0, rides = [];
  for (let t = 0; t < 200 && !blocks; t++) {      // until the plain storeys come out at 182 to 186 px: two hops of what he can jump, and two of them as high as steam carries
    const tall = () => R(214, 232), l = [...kinds.map((k, i) => [{ p: tall(), tub: k }, { p: high[i] ? R(294, 314) : tall(), above: true }]), [{ plug: true, p: R(254, 320) }], [{ build: true, p: R(...g.build) }], [third === 'lid' ? { lid: true, p: R(172, 206) } : { door: true, p: 0 }]];
    rides = Array.from({ length: g.rides }, () => ({ steam: true, p: R(208, 226) })); const rem = (y - END) * 4 - rides.reduce((s, r) => s + r.p, 0) - l.flat().reduce((s, r) => s + r.p, 0), n = Math.round(rem / 184); plain = n - (third === 'door' ? 1 : 0); if (Math.abs(rem / n - 184) < 1.6 && plain > l.length) blocks = shuffle(l);
  }
  if (!blocks) return null;
  const rows = [{ p: 0 }]; let more = plain - 1 - blocks.length; const at = blocks.map(() => 1); for (; more > 0; more--) at[rnd() * at.length | 0]++; blocks.forEach((b, i) => { rows.push(...b); for (let k = 0; k < at[i]; k++) rows.push({ p: 0 }); }); for (const r of rides) { const l = rows.map((q, i) => i).filter(i => i > 1 && !rows[i].p && !rows[i].steam && !rows[i - 1].plug && !rows[i - 1].lid && !rows[i - 1].steam); if (!l.length) return null; rows.splice(pick(l), 0, r); }           // p 0: a plain storey; they share what height is left
  const styles = shuffle(PIECES.catwalk.map(p => p.look).filter((v, i, l) => l.indexOf(v) === i)); let style = 0;

  /** where the next way up is: far from x; at the very end of the storey where it goes over a trough */
  const far = (x, edge, side, least = 450, j = 0) => { const end = rows.length - 1 - j; for (let k = 0; k < 40; k++) { const q = edge ? pick([R(100, 140), R(1140, 1180)]) : R(150, 1130); if (!(end === 0 && q > 560 || end === 1 && q < 700) && Math.abs(q - x) >= (edge ? 380 : least) && !(side * (q - x) < 0)) return q; } return end < 1 ? 160 : (side || (x < 640 ? 1 : -1)) > 0 ? 1120 : 160; };      // side: 1 or -1, the way he goes already
  const edgy = i => !!(rows[i] && (rows[i].tub || rows[i].above));
  let cur = { flat: false, y, x: (last().x0 + last().x1) / 2, hole: null, extra: [], holes: [] };

  /** the steps up from the floor under them to row yn, the last one about px sx; D: the way he comes. -> { steps: [[piece, gx, gy, flip, x0, x1, row]], hole: [a, b] } in cells */
  function stairs(sx, D, yn, room = 999) {      // room: how many cells they may take up
    const base = cur.flat ? cur.y : topAt(cell(sx), yn + TH), rise = (base - yn) * 4, lows = [...PIECES.block, ...(PIECES.tank || [])].filter(p => thick(p) <= 21 && wide(p) < 62), highs = [...PIECES.block, ...PIECES.block, ...(PIECES.tank || [])].filter(p => thick(p) >= 30 && thick(p) <= 38), steps = [];
    if (cur.flat && rise <= 188 && rnd() < g.thin) steps.push({ stub: true, tall: true, w: TH, row: base - cell(rise / 2) });      // a pillar as wide as his feet, and the edge of the floor: both hops all but as high as he can jump
    else if (cur.flat && rise > 188 && rnd() < g.thin) { let up = R(86, 91); steps.push({ stub: true, tall: true, w: TH, row: base - cell(up) }); while (rise - up > 91) { up += Math.min(R(84, 90), rise - up - 24); const p = pick(PIECES.ledge.filter(q => wide(q) < 46)), stub = rnd() < .75; steps.push({ p, stub, w: stub ? TH : wide(p), row: base - cell(up), hung: true }); } }      // a taller one: up from stub to stub, and a short hop at the end
    else if (cur.flat && rise <= 178) { const l = lows.filter(p => wide(p) <= room && rise - thick(p) * 4 <= 92 && rise - thick(p) * 4 > 85); if (!l.length) return null; const p = pick(l); steps.push({ p, w: wide(p), row: base - thick(p) }); }
    else if (cur.flat) { const l = lows.flatMap(a => highs.filter(b => (thick(b) - thick(a)) * 4 <= 84).map(b => [a, b])).filter(([a, b]) => wide(a) + wide(b) + 5 <= room && (rise > 250 || rise - thick(b) * 4 <= 91 && rise - thick(b) * 4 > 84)); if (!l.length) return null; const [a, b] = pick(l); steps.push({ p: a, w: wide(a), row: base - thick(a) }, { p: b, w: wide(b), row: base - thick(b) }); const rem = rise - thick(b) * 4, m = Math.ceil(rem / 90) - 1; for (let k = 1; k <= m; k++) { const p = pick(PIECES.ledge.filter(q => wide(q) < 46)), stub = rnd() < g.thin; steps.push({ p, stub, w: stub ? TH : wide(p), row: Math.round(base - thick(b) - rem / 4 * k / (m + 1)), hung: true }); } }
    else { const m = Math.ceil(rise / 91) - 1; for (let k = 1; k <= m; k++) { const p = k === 1 ? pick(lows.filter(q => q.kind === 'block')) : pick(PIECES.ledge.filter(q => wide(q) < 46)); steps.push({ p, w: wide(p), row: Math.round(base - rise / 4 * k / (m + 1)), hung: k > 1 }); } }
    let x0 = 0, x1 = steps[0].w, d = 1; steps[0].at = 0; for (let k = 1; k < steps.length; k++) { const s = steps[k]; if (k > 1) d = -d; const gap = s.hung ? cell(R(64, 80)) : cell(R(0, 7)); s.at = d > 0 ? x1 + gap : x0 - gap - s.w; x0 = s.at; x1 = s.at + s.w; }
    const end = steps[steps.length - 1]; let c = cell(sx) - (D > 0 ? end.at + (end.w >> 1) : -(end.at + (end.w >> 1))); { const lo = Math.min(...steps.map(s => D > 0 ? s.at : -s.at - s.w)), hi = Math.max(...steps.map(s => D > 0 ? s.at + s.w : -s.at)); c = Math.max(IN + 1 - lo, Math.min(OUT - 1 - hi, c)); } for (const s of steps) { s.x0 = D > 0 ? c + s.at : c - s.at - s.w; s.x1 = s.x0 + s.w; if (s.x0 < IN || s.x1 > OUT) return null; }
    const from = steps.length > 1 ? Math.sign(steps[steps.length - 2].x0 + steps[steps.length - 2].x1 - end.x0 - end.x1) : -D, pre = steps[steps.length - 2], A = end.hung && pre ? Math.max(pre.x0 - end.x1, end.x0 - pre.x1) + 11 : cell(R(64, 82)), B = cell(R(36, 48));      // on the far side of the last step there is room to drop down beside it: what lies beyond can be walked to
    let a = end.x0 - (from < 0 ? A : B), b = end.x1 + (from > 0 ? A : B); if (a < IN + 24) a = 0; if (b > OUT - 24) b = GW; return { steps, hole: [a, b], D, x: (end.x0 + end.x1) * 2 };
  }
  const stubAt = (x0, row, y1) => post(x0, -1, row, y1, styles[(style + 2) % styles.length]);
  const raiseSteps = st => { for (const s of st.steps) { if (s.stub) { stubAt(s.x0, s.row, s.tall ? cur.y : s.row + 13); count.stubs++; continue; } s.flip = rnd() < .5; const gx = s.flip ? s.x0 - (s.p.w - s.p.x1) : s.x0 - s.p.x0; put(s.p, gx, s.row - s.p.line, s.flip); } };
  const stepPad = s => low(padOf(s.x0 * 4, s.x1 * 4, x => { const t = topAt(x, s.row - 3); return t <= s.row + 6 ? t : -1; }, { kind: s.stub ? 'stub' : s.p.kind, dir: 0 }));
  const apart = (h, l, m) => l.every(q => h[1] + m <= q[0] || h[0] - m >= q[1]);

  /** one storey: from where he stands (cur) to the floor over it. false: it did not work out */
  function storey(i, sx, sx2, other, tries) {
    const r = rows[i], next = rows[i + 1], yn = cur.y - cell(r.h), D = sx > cur.x ? 1 : -1, E = sx2 > sx ? 1 : -1, look = styles[style % styles.length], frame = styles[(style + 1) % styles.length], first = pads.length + (r.door ? 1 : 0), head = yn + TH;
    let st = r.build || r.steam ? { steps: [], hole: [cell(sx) - 26, cell(sx) + 26], D, x: sx } : stairs(sx, D, yn, cur.tubs ? (D > 0 ? OUT - cur.tubs[0][1] : cur.tubs[0][0] - IN) - 4 : 999); if (!st) return false; if (cur.flat && st.steps.length) { const s = st.steps[0], a = last(); if (s.x0 < (a.x0 >> 2) - 1 || s.x1 > (a.x1 >> 2) + 1 || st.steps.some(s => !s.hung && !apart([s.x0, s.x1], cur.holes, 1))) return false; } if (cur.tubs && st.steps.some(s => !s.hung && s.x1 > cur.tubs[0][0] - 2 && s.x0 < cur.tubs[0][1] + 2)) return false; if (r.steam) { st.hole = [cell(sx) - 14, cell(sx) + 14]; if (!cur.flat || st.hole[0] < IN + 30 || st.hole[1] > OUT - 30 || !apart(st.hole, cur.holes, 12) || cur.tubs && !apart(st.hole, cur.tubs, 14)) return false; } if (r.build) { if (st.hole[0] < IN + 24) st.hole[0] = 0; if (st.hole[1] > OUT - 24) st.hole[1] = GW; }
    const holes = [st.hole], S0 = Math.min(st.hole[0], ...st.steps.map(s => s.x0)), S1 = Math.max(st.hole[1], ...st.steps.map(s => s.x1)), extra = [];
    // the side of the floor he is on that the way does not need: behind the hole he came up through, and beyond the steps
    const H = cur.hole, back0 = H ? D > 0 ? [IN, H[0]] : [H[1], OUT] : null, on0 = D > 0 ? [S1, OUT] : [IN, S0], wz = z => z ? (z[1] - z[0]) * 4 : 0, forkAt = z => cur.extra.some(h => { const m = (Math.max(h[0], IN) + Math.min(h[1], OUT)) / 2; return m > z[0] && m < z[1]; });
    // a trough in the floor over him
    let tub = null; if (r.tub) { const l = PIECES.bowl.filter(p => wide(p) < 130), p = pick(l); let a = E > 0 ? Math.max(st.hole[1] + cell(R(42, 64)), ...st.steps.map(s => s.x1 + 17)) : Math.min(st.hole[0] - cell(R(42, 64)), ...st.steps.map(s => s.x0 - 17)) - wide(p);      /* no step reaches in under the trough: his head would stick there */ for (let k = 0; k < 70 && !apart([a, a + wide(p)], cur.jets || [], 5); k++) a += E; if (a < IN + 56 || a + wide(p) > OUT - 56 || !apart([a, a + wide(p)], cur.jets || [], 5)) return false; tub = { p, a, b: a + wide(p) }; holes.push([tub.a, tub.b]); if (!cur.flat) return false; }
    // a second way up on the side he does not have to take
    let fork = null; const sides = [[back0, -D], [on0, D]].filter(([z]) => z && wz(z) > 320 && !forkAt(z) && !(cur.tubs && !apart(z, cur.tubs, 1))), may = cur.flat && next && !r.build && !r.steam && !next.steam && !r.door && !r.tub && !next.build && !next.door && !cur.forked && sides.length && forks.length < 5; if (may) for (let t = 0; t < 16 && !fork; t++) {
      const [z, d] = pick(sides), f = stairs(t % 4 < 3 ? d < 0 ? R(96, 180) : R(1100, 1184) : R(z[0] * 4 + 110, z[1] * 4 - 110), d, yn, t % 2 ? 60 : 36); for (let k = 0; f && k < 16 && !apart([cell(sx2) - 26, cell(sx2) + 26], [f.hole], 0); k++) { const q = other(); if ((q - sx) * E > 0) sx2 = q; }
      if (!f || !apart(f.hole, holes, 34) || !apart([cell(sx2) - 26, cell(sx2) + 26], [f.hole], 0) || f.steps.some(s => !s.hung && (!apart([s.x0, s.x1], cur.holes, 1) || s.x0 < z[0] || s.x1 > z[1]))) continue; fork = f; f.z = z; holes.push(f.hole); extra.push(f.hole); }
    if (may && !fork && tries < 10) return false;
    // steam: in the open part of the way, up through a gap in the floor over him
    const jets = [], sum = r.h + (next ? next.h || 160 : 0), blow = !r.build && !r.door && !r.steam && next && !next.plug && !next.lid && !next.build && !next.door && cur.flat && sum >= 334 && vents.length < g.steam + 1; if (blow) for (const side of [null, ...shuffle([back0, on0].filter(z => z && wz(z) > 170 && z !== fork?.z && !forkAt(z)))]) {
      if (jets.length > 1) break; const lo = Math.ceil(side ? side[0] : D > 0 ? H ? H[1] : IN : S1), hi = side ? side[1] : D > 0 ? S0 : H ? H[0] : OUT, l = []; for (let c = lo + 18; c <= hi - 18; c++) { const h = [c - 14, c + 15]; if (apart(h, holes, 18) && apart(h, cur.holes, 14) && (!cur.tubs || apart(h, cur.tubs, 18)) && Math.abs(c * 4 - sx2) > (next.tub ? 800 : edgy(i + 1) ? 290 : 180)) l.push(c); } if (!l.length) continue;      // everywhere it could be, not a few guesses
      const c = pick(l); jets.push({ side: !!side, x: c * 4, y: cur.y * 4, h: Math.max(240, Math.min(280, Math.floor((sum - 36 - 62) / 4) * 4)) }); holes.push([c - 14, c + 15]); if (side) side.steam = true; }

    if (blow && !r.tub && !next.tub && !jets.length && tries < 11) return false;      // steam is the best toy there is down here: rather the storey another way

    if (r.steam) { jets.push({ must: true, x: cell(sx) * 4, y: cur.y * 4, h: Math.min(280, Math.floor((sum - 36 - 62) / 4) * 4) }); if (jets[0].h < r.h + 46) return false; }      // no steps at all here: he has to catch the steam as it blows
    // gaps in the floor over him, on the way he will go along it: as wide as he can only just jump under that ceiling, some with a stub no wider than his feet in the middle
    const cracks = [], wayIn = edgy(i + 1) ? 66 : 36; if (cur.flat && next && !next.plug && !next.lid && !next.door && !next.build) { const room = next.h - 36 - 58, up = Math.min(100, room), air = (568 - Math.sqrt(Math.max(0, 568 * 568 - 2 * 1560 * up))) / 1560 + Math.sqrt(2 * up / 2150), far = 240 * air - 16, wd = () => cell(R(far + 14, far + 30)), a0 = E > 0 ? st.hole[1] : cell(sx2), a1 = E > 0 ? cell(sx2) : st.hole[0], want = rnd() < g.cracks ? rnd() < .9 ? 2 : 1 : 0;
      for (let n = 0; n < want; n++) { const stub = rnd() < g.stubs, w1 = wd(), w = stub ? 2 * w1 + TH : w1, l = []; for (let c = a0 + (E > 0 ? 15 : wayIn); c + w <= a1 - (E > 0 ? wayIn : 15); c++) { const h = [c, c + w]; if (apart(h, holes, 14) && apart(h, cur.holes, 1) && (!cur.tubs || apart(h, cur.tubs, 6))) l.push(c); } if (!l.length) continue; const c = pick(l), h = [c, c + w]; if (stub) h.stub = { stub: true, x0: c + (w - TH >> 1), x1: c + (w - TH >> 1) + TH, row: yn, hung: true }; holes.push(h); cracks.push(h); } }

    // ---- build it
    if (cur.flat) for (const [z, dir] of [[back0, D], [on0, -D]]) {      // the closed sides: an upright between floor and ceiling
      if (!z || wz(z) < 60) continue; const w = wz(z), behind = z === back0, c = dir > 0 ? z[1] - 2 : z[0] + 2, spot = [dir > 0 ? c - TH : c, dir > 0 ? c : c + TH], can = apart(spot, holes, 1) && apart(spot, cur.extra, 1) && !(fork && fork.z === z) && !z.steam && (behind || !cur.tubs || apart(spot, cur.tubs, 4)); let what = '';
      const mouth = forkAt(z); let end = dir > 0 ? z[0] + 12 : z[1] - 12; while (!apart([end - 6, end + 6], cur.holes, 0) && end > z[0] && end < z[1]) end += dir;
      if (fork && fork.z === z || z.steam) what = 'open'; else if (mouth) { if (can && w > 260 && rnd() < .3) { post(c, dir, head, cur.y, frame); what = 'open'; treats.push({ x: end * 4, y: cur.y * 4, how: 'dead' }); count.dead++; } else what = 'open'; }
      else if (w < 150) what = can && rnd() < .5 ? (post(c, dir, head, cur.y, frame), 'full') : 'open';
      else { const l = ['alcove', 'alcove', ...(can ? ['vault', 'vault', 'full'] : []), ...(w > 350 && hot.length < 3 ? ['hot', 'hot'] : [])], k = pick(l);
        if (k === 'full') { post(c, dir, head, cur.y, frame); what = 'full'; }
        else if (k === 'vault') { post(c, dir, head, cur.y - 17, frame); box(spot[0] - 2, spot[1] + 2, cur.y - 17, cur.y, M.soft); treats.push({ x: (end + (dir > 0 ? 6 : -6)) * 4, y: cur.y * 4, how: 'vault' }); count.vaults++; what = 'open'; }
        else { treats.push({ x: end * 4, y: cur.y * 4, how: k === 'hot' ? 'hot' : 'dead' }); if (k === 'hot') { hot.push({ x: (dir > 0 ? z[1] - 12 : z[0] + 12) * 4 - dir * 108, y: cur.y * 4 }); count.hot++; } else count.dead++; if (can) { post(c, dir, head, cur.y - 17, frame); doors.push([(c - dir * 4) * 4, cur.y * 4 - 30]); } what = 'open'; } }
      if (what === 'open') closed.push([z[0] * 4, z[1] * 4, cur.y * 4]);      // no pipe across the floor in there: it could not be hopped under this ceiling
      if (what === 'open') { const v = treats[treats.length - 1], stuffed = v?.how === 'vault' && v.y === cur.y * 4 && v.x > z[0] * 4 - 8 && v.x < z[1] * 4 + 8; open.push(stuffed ? [(v.x >> 2) - 10, (v.x >> 2) + 10, Math.max(head + 1, cur.y - 17), cur.y] : [z[0], z[1], Math.max(head + 1, cur.y - 17), cur.y]); }      // a stopped-up room is full of ash but for a pocket round what lies in it
    }
    raiseSteps(st); for (const h of cracks) { count.cracks++; gaps.push({ x: (h[0] + h[1]) * 2, y: yn * 4 }); if (h.stub) { stubAt(h.stub.x0, yn, yn + 13); count.stubs++; } guards.push({ x: (E > 0 ? h[1] + 16 : h[0] - 16) * 4, y: yn * 4 }); } if (fork) raiseSteps(fork);
    if (r.build) {      // a floor he has to build his way up from must feed him: two or three heaps of soft ash on it, beside where he builds
      const been = []; for (let t = 0; t < 60 && been.length < 3; t++) { const w = Math.round(R(15, 21)), m = Math.round(t < 30 ? cell(st.x) + J(90) : R(IN, OUT)), h = [m - w, m + w]; if (h[0] < IN + 3 || h[1] > OUT - 3 || !apart(h, cur.holes, 7) || !apart(h, cur.extra, 7) || cur.tubs && !apart(h, cur.tubs, 7) || !apart(h, been, 16) || !apart(h, st.steps.map(s => [s.x0, s.x1]), 12) || treats.some(q => q.y === cur.y * 4 && Math.abs(q.x / 4 - m) < w + 12)) continue; const tall = R(9, 12), a = rnd() * 6; for (let x = h[0]; x < h[1]; x++) { const e = (x - m) / w, k = Math.round(tall * Math.sqrt(Math.max(0, 1 - e * e)) + Math.sin(x * .45 + a)); if (k > 0) box(x, x + 1, cur.y - k, cur.y + 4, M.soft); } been.push(h); }
      if (cur.flat && !been.length) return false; count.heaps += been.length;
    }
    const cuts = holes.slice().sort((p, q) => p[0] - q[0]); let x = 0; for (const [a, b] of [...cuts, [GW, GW]]) { beam(Math.max(4, x), Math.min(GW - 4, a), yn, look); x = Math.max(x, b); }
    if (r.door) {      // coal from floor to ceiling, somewhere along the way
      const lo = (D > 0 ? Math.max(H ? H[1] : IN, cell(cur.x)) : S1) + 22, hi = (D > 0 ? S0 : Math.min(H ? H[0] : OUT, cell(cur.x))) - 22, w = cell(R(96, 124)); if (!cur.flat || hi - lo < w + 8) return false; const c = Math.round(R(lo, hi - w)), a = last(), y0 = cur.y; for (let yy = head; yy < y0; yy++) { const e = 3 * Math.sin(yy * .5) + 2 * Math.sin(yy * .23 + c); box(Math.round(c + e), Math.round(c + w + e * .6), yy, yy + 1, M.tough); } bare(c - 8, c + w + 8, head, y0);
      const [p, q] = D > 0 ? [[a.x0 >> 2, c - 3], [c + w + 4, a.x1 >> 2]] : [[c + w + 4, a.x1 >> 2], [a.x0 >> 2, c - 3]]; a.x0 = p[0] * 4; a.x1 = p[1] * 4; a.top = a.top.slice(); for (let k = 0; k < GW; k++) if (k < p[0] || k >= p[1]) a.top[k] = -1; a.here = null; const b = low(floorPad(q[0], q[1], y0, { gate: 'door' })); C.look((b.y >> 2) - 30, (b.low >> 2) + 10, pools); a.room = 0; if (starts(b).length < 20 || starts(a).length < 12) return false; gates.push({ kind: 'door', low: a, pad: b, rise: 4, x: (c + w / 2) * 4, y: y0 * 4 - 40 }); pads.push(b);
    }
    ways.push({ x: (D > 0 ? st.hole[0] : st.hole[1]) * 4, x0: st.hole[0] * 4, x1: st.hole[1] * 4, y: cur.y * 4, over: yn * 4 });      // a lamp hangs beside every way up: the light leads
    if (cur.flat) open.push([Math.max(IN, S0 - 22), Math.min(OUT, S1 + 22), yn - 16, cur.y]); for (const h of cracks) open.push([h[0] - 14, h[1] + 14, yn - 24, yn + 16]);      // no ash at the hops: it would be a step up
    if (cur.flat && !r.door) guards.push({ x: st.x - D * 150, y: cur.y * 4 }, { x: (E > 0 ? st.hole[1] + 24 : st.hole[0] - 24) * 4, y: yn * 4 });
    // the way: the steps one after the other, then the floor over them as far as it goes
    for (const s of st.steps) if (!push(stepPad(s))) return false;
    const land = E > 0 ? st.hole[1] : st.hole[0], wall = E > 0 ? OUT + 3 : IN - 3; if (Math.abs(wall - land) < 40) return false;
    let pond = null; if (tub) { put(tub.p, tub.a - tub.p.x0, yn - tub.p.line, rnd() < .5); const mid = (tub.a + tub.b) * 2; pond = pondOf(mid, yn, r.tub); if (pond.x1 - pond.x0 < g.pan || pond.y1 - pond.y0 < 24) return false;
      if (X.hurts(r.tub)) { const L = pond.x1 - pond.x0 + 24, k = Math.max(1, Math.round(L / 128) - 1), s = L / (k + 1); for (let j = 1; j <= k; j++) X.stamp(pick(PIECES.stone), pond.x0 - 12 + s * j, yn * 4 - R(8, 22), rnd() < .5); } pools.push(pond); }
    // cut up where there is a gap in it
    const breaks = holes.filter(h => h !== st.hole && !(tub && h[0] === tub.a) && (E > 0 ? h[0] >= land : h[1] <= land)).sort((p, q) => E * (p[0] - q[0])), segs = []; let from = land; for (const h of [...breaks, null]) { const to = h ? (E > 0 ? h[0] : h[1]) : wall; segs.push([Math.min(from, to), Math.max(from, to), h]); if (h) from = E > 0 ? h[1] : h[0]; }
    const goal = cell(sx2), used = []; for (const s of segs) { used.push(s); if (goal >= s[0] - 30 && goal <= s[1] + 30) break; }
    for (const [k, [a, b, h]] of used.entries()) {
      if (pond && a < tub.a && b > tub.b) { const L = low(floorPad(a, (pond.x0 >> 2) + 1, yn, { kind: 'lip' })), Q = low(floorPad((pond.x1 >> 2) - 1, b, yn, { kind: 'lip' })), [near, away] = E > 0 ? [L, Q] : [Q, L]; near.dir = away.dir = E; away.pool = pond; if (!push(near) || !push(away)) return false; }
      else { const p = low(floorPad(a, b, yn, { dir: E })); if ((r.build || r.steam) && !k) { p.gate = r.steam ? 'steam' : 'build'; const low0 = last(); C.look((p.y >> 2) - 40, (low0.low >> 2) + 14, pools); if (starts(p).length < 10 || C.go(starts(low0), q => X.on(p, q)) >= 0) return false; p.here = null; p.room = 0; gates.push({ kind: p.gate, low: low0, pad: p, rise: low0.y - p.y }); if (r.steam) count.lifts++; quiet.push([st.hole[0] * 4 - 150, st.hole[1] * 4 + 150, p.y - 20, low0.low + 6]); pads.push(p); } else if (!push(p)) return false; }
      if (h?.stub && k < used.length - 1 && !push(stepPad(h.stub))) return false;
      if (h && k < used.length - 1 && fork && h === fork.hole) { if (!push(stepPad(fork.steps[fork.steps.length - 1]))) return false; }
    }
    if (fork) {      // it must be a way up of its own: from the floor behind him to the floor over it, at least on one side
      const a = last(), z = fork.z, f0 = low(floorPad(z[0], z[1], cur.y, {})); let p = f0; for (const s of fork.steps) { const q = stepPad(s); if (!joins(p, q)) return false; p = q; } const sides = [[fork.hole[0] - 40, fork.hole[0]], [fork.hole[1], fork.hole[1] + 40]].filter(([u, v]) => u > IN && v < OUT).map(([u, v]) => low(floorPad(u, v, yn, {}))); if (!sides.some(q => joins(p, q))) return false; void a; for (const s of fork.steps) { doors.push([(s.x0 + s.x1) * 2, s.row * 4 - 40]); open.push([s.x0 - 12, s.x1 + 12, s.row - 15, s.row]); } open.push([fork.hole[0], fork.hole[1], yn - 14, yn + TH]); forks.push({ top: fork.steps[fork.steps.length - 1].row * 4, y: cur.y * 4, over: yn * 4, x: (fork.hole[0] + fork.hole[1]) * 2 });
    }
    for (let k = Math.max(3, cur.from || 0); k < pads.length; k++) if (!pads[k].gate && !joins(pads[k - 1], pads[k])) return false;      // and what stands on the floor below now has not shut the way along it
    for (const vent of jets) { vents.push(vent); bare((vent.x >> 2) - 11, (vent.x >> 2) + 11, cur.y - cell(vent.h + 64), cur.y); open.push([(vent.x >> 2) - 11, (vent.x >> 2) + 11, yn - 6, cur.y]); }
    // room to walk and to jump, all along the way
    { const l = H ? D > 0 ? H[0] : S0 : D > 0 ? cell(cur.x) - 26 : S0, h = H ? D > 0 ? S1 : H[1] : D > 0 ? S1 : cell(cur.x) + 26; if (cur.flat) open.push([l, h, Math.max(head + 1, cur.y - 20), cur.y]); }
    zones.push({ y0: yn * 4, y1: cur.y * 4, air: g.sections.maze.air * R(.85, 1.15), name: r.tub ? 'trough' : r.h > 280 ? 'hall' : r.build ? 'build' : r.door ? 'door' : 'storey' }); count.walks.push(Math.round(Math.abs(sx - cur.x)));
    cur = { flat: true, forked: !!fork, from: first + st.steps.length, y: yn, x: st.x, hole: st.hole, extra, E, jets: jets.map(v => [(v.x >> 2) - 11, (v.x >> 2) + 11]), holes: holes.filter(h => !tub || h[0] !== tub.a), tubs: tub ? [[tub.a, tub.b]] : null }; style += rnd() < .75 ? 1 : 2; return sx2;
  }

  const choices = () => forks.length + vents.filter(v => v.side).length;      // a second stair, or steam in a side room
  let sx = far(cur.x, edgy(0)), falls = 0; const saved = [];
  for (let i = 0; i < rows.length; i++) {
    const hope = vents.length + rows.slice(i).filter(r => r.steam).length; if (no < 70 && (i === Math.round(rows.length * .5) && hope < 3 || i === Math.round(rows.length * .72) && (hope < 4 || !choices()))) return null;      // nothing much will come of this one: on to the next
    const r = rows[i], nx = rows[i + 1], plugged = nx && (nx.plug || nx.lid); if (saved[i]) sx = saved[i].sx; else saved[i] = { was: keep(), mine: lists.map(l => l.length), count: { ...count }, cur, style, sx, t: 0 };
    const own = saved[i], left = rows.slice(i).filter(q => !q.p).length, spare = (own.cur.y - END) * 4 - rows.slice(i).filter(q => q.p).reduce((s, q) => s + q.p, 0), plainH = spare / Math.max(1, left); let done = false;
    if (!left || plainH >= 176 && plainH <= 188) { for (const q of rows.slice(i)) q.h = q.p || plainH; if (!nx) r.h = (own.cur.y - END) * 4;
    for (let k = 0; k < 14 && !done; k++) {
      const t = own.t++; if (t) { back(own.was); lists.forEach((l, k) => { l.length = own.mine[k]; }); Object.assign(count, own.count); cur = own.cur; style = own.style; if (over()) return null; }
      if (r.plug || r.lid) { const p = r.lid ? plug(r.p - 122, true) : plug(r.p - 122, false, R(10, 20)); if (!p) continue; let top = 1e9; for (let x = IN; x < OUT; x++) top = Math.min(top, topAt(x, (p.y >> 2) - 4)); if (own.cur.hole) open.push([IN, OUT, own.cur.y - 22, own.cur.y]); zones.push({ y0: p.y, y1: own.cur.y * 4, air: g.sections.maze.air, name: r.lid ? 'lid' : 'plug' }); cur = { flat: false, y: top, x: (last().x0 + last().x1) / 2, hole: null, extra: [], holes: [] }; sx = far(cur.x, edgy(i + 1), 0, 450, i + 1); done = true; continue; }
      const here = Math.max(90, Math.min(1190, t % 14 > 9 || edgy(i) && t > 2 ? far(cur.x, edgy(i), cur.E, r.door ? 600 : 450, i) : sx + J(9 * t))), other = () => plugged || !nx ? (here < 640 ? 1000 : 280) : far(here, edgy(i + 1), 0, nx.door ? 640 : 450, i + 1); let q = 0; if ((here - cur.x) * (cur.E || 0) >= 0 && Math.abs(here - cur.x) > 300 && (q = storey(i, here, other(), other, t))) { sx = q; done = true; }
    } }
    if (!done) { X.note?.(i, r); if (!i || ++falls > 14) return null; saved.length = i; i -= 2; }      // the storey under it another way, then
  }
  for (const p of guards) open.push([Math.max(IN, (p.x >> 2) - 36), Math.min(OUT, (p.x >> 2) + 36), (p.y >> 2) - 34, p.y >> 2]);      // room to jump, and for a pipe, where the hops are
  count.forks = forks.length; count.vents = vents.length; const wants = no < 80 ? 2 : no < 105 ? 1 : 0, blows = no < 60 ? 4 : no < 85 ? 3 : no < 105 ? 2 : 1; if (choices() < wants || vents.length < blows || count.dead + count.vaults + count.hot < (no < 105 ? 3 : 2)) return null;      // it is to be a maze: twice a choice of ways, three dead ends. A seed that gives none of that in so many tries may do with less
  /** the ledge under the rest: over the last floor, with room for the rest on its left */
  const up = end => { const p = pick(PIECES.ledge.filter(q => wide(q) < 60)), a = Math.max(end.x0, LEFT + X.SOFA + 90) >> 2, b = (Math.min(end.x1, RIGHT) >> 2) - wide(p); if (b < a) return null; const x = Math.round(R(a, b)), y = R(200, 208) >> 2, was = G.slice(0, 90 * GW), n = stamps.length; put(p, x - p.x0, y - p.line, false); const q = low(floorPad(x, x + wide(p), y, { kind: 'ledge' })); q.undo = () => { G.set(was); stamps.length = n; pads.pop(); }; if (!joins(end, q) || !surely(X, end, q)) { G.set(was); stamps.length = n; return null; } C.look((q.y >> 2) - 20, (q.low >> 2) + 8, pools); q.room = starts(q).length; pads.push(q); return q; };
  /** at the end, with all the clay in: what can be walked to? A dead end that cannot is no longer one, nor is a second way up; and there must be enough of both */
  const proven = been => { for (const [l, ok] of [[treats, t => t.how !== 'dead' || been(t.x, t.y)], [forks, f => been(f.x, f.top)]]) { const q = l.filter(ok); l.length = 0; l.push(...q); } count.dead = treats.filter(t => t.how === 'dead').length; count.forks = forks.length; count.choices = choices(); return count.choices >= wants && treats.length > (no < 105 ? 2 : 1) && (count.dead > 0 || no >= 80); };
  const drips = [...gaps, ...vents.filter(v => v.must).map(v => ({ x: v.x, y: v.y - v.h * .4 }))];      // where what falls comes down when he is near: over a gap he has to jump, and into a ride
  return { up, proven, ways, guards, drips, doors, closed, open, treats, vents, hot, forks, count };
}
