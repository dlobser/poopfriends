// Stage backdrops: five clay sets from the Poop Friends' world, 1600 x 900. The stage floor's top edge is at
// y = 640 (the app draws the floor). Key art sits between y = 250 and 640 and x = 260 to 1340, so it survives
// both a tall phone crop and a very wide desktop crop.
//
// The ids are the ones of /music (they are in saved bands), the places are not:
//   forest   the garden with the outhouse (day)         volcano  the bathroom, its toilet erupting (day)
//   swamp    the rooftop with the water tank (night)    kitchen  the boiler cellar (night)
//   cave     the sewer with the glowing mushrooms (night)
//
// A set is a list of clay pieces, back to front, pressed and lit by press() in kit.js in one go (about a
// tenth of a second on a laptop), when it is first asked for: draw() gives it as SVG inside, photo() as a
// JPEG url. So whatever takes the url gets the real set at once and nothing is replaced later. Without
// WebGL2 draw() gives the same pieces as a flat drawing.

import { CLAY as K, press, f1, seed, rnd, blob } from './kit.js';

const DEEP = 7;                                            // a finger is about this many units thick here
// ---------- modelling tools (absolute coordinates only, so that every piece knows how big it is) ----------
function bounds(d) {
  const n = d.match(/-?\d+(?:\.\d+)?/g).map(Number); let a = 1e9, b = 1e9, c = -1e9, e = -1e9;
  for (let i = 0; i < n.length; i += 2) { a = Math.min(a, n[i]); c = Math.max(c, n[i]); b = Math.min(b, n[i + 1]); e = Math.max(e, n[i + 1]); }
  return [a, b, c, e];
}
const P = (d, c, o = {}) => ({ d, c, w: 0, grow: 6, t: 12, r: 11, box: bounds(d), ...o });
const L = (d, w, c, o = {}) => ({ d, c, w, t: w * 0.42, r: w * 0.42, box: bounds(d), ...o });
const ed = (x, y, a, b = a) => { const k = 0.5523, p = (u, v) => `${f1(x + u * a)} ${f1(y + v * b)}`; return `M${p(-1, 0)}C${p(-1, -k)} ${p(-k, -1)} ${p(0, -1)}C${p(k, -1)} ${p(1, -k)} ${p(1, 0)}C${p(1, k)} ${p(k, 1)} ${p(0, 1)}C${p(-k, 1)} ${p(-1, k)} ${p(-1, 0)}Z`; };
const rd = (x, y, w, h, r = 10) => { r = Math.min(r, w / 2, h / 2); const X = x + w, Y = y + h; return `M${f1(x + r)} ${f1(y)}L${f1(X - r)} ${f1(y)}Q${f1(X)} ${f1(y)} ${f1(X)} ${f1(y + r)}L${f1(X)} ${f1(Y - r)}Q${f1(X)} ${f1(Y)} ${f1(X - r)} ${f1(Y)}L${f1(x + r)} ${f1(Y)}Q${f1(x)} ${f1(Y)} ${f1(x)} ${f1(Y - r)}L${f1(x)} ${f1(y + r)}Q${f1(x)} ${f1(y)} ${f1(x + r)} ${f1(y)}Z`; };
const E = (x, y, a, b, c, o) => P(ed(x, y, a, b), c, { grow: 0, t: Math.min(16, Math.min(a, b) * 0.6), r: Math.min(20, Math.min(a, b) * 0.75), ...o });
const R = (x, y, w, h, r, c, o) => P(rd(x, y, w, h, r), c, { grow: 0, ...o });
const wall = (c, o) => R(-60, -60, 1720, 1020, 0, c, { t: 4, r: 4, ...o });
const eyes = (x, y, r, gap, look = 0) => [P(ed(x, y, r, r * 1.08) + ed(x + gap, y - r * 0.06, r * 0.92, r), K.white, { grow: 0, t: r * 0.5, r: r * 0.7, gloss: 0.8 }), P(ed(x + r * (0.18 + look), y + r * 0.1, r * 0.46) + ed(x + gap - r * (0.12 - look), y + r * 0.06, r * 0.42), K.ink, { grow: 0, t: r * 0.2, r: r * 0.3, gloss: 0.9 })];
const smile = (x, y, w, d, c = K.ink) => L(`M${x - w} ${y}Q${x} ${y + d * 2} ${x + w} ${y}`, 8, c);
const turd = (x, y, s, a = '#7E4A2C', b = '#96603A') => [[-7.4, -3.4, 7, a, 1.8], [-4.8, -8.6, 6.2, b, 1.6]].map(([dx, dy, w, c, q]) => L(`M${f1(x + dx * s)} ${f1(y + dy * s)}Q${f1(x)} ${f1(y + (dy + q) * s)} ${f1(x - dx * s)} ${f1(y + dy * s)}`, w * s, c)).concat(L(`M${f1(x - 2.2 * s)} ${f1(y - 13 * s)}Q${f1(x + s)} ${f1(y - 12 * s)} ${f1(x + 2.4 * s)} ${f1(y - 13.6 * s)}Q${f1(x + 3.6 * s)} ${f1(y - 15.4 * s)} ${f1(x + 1.6 * s)} ${f1(y - 17.4 * s)}`, 4.8 * s, a));
const lump = (x, y, a, b, c, n = 9, j = 0.22, o) => P(blob(x, y, a, b, n, j), c, { t: 16, r: 18, ...o });
const cloud = (x, y, s, c = K.white, o) => P(ed(x - 62 * s, y + 10 * s, 46 * s, 34 * s) + ed(x, y - 12 * s, 58 * s, 48 * s) + ed(x + 62 * s, y + 8 * s, 50 * s, 36 * s), c, { grow: 0, t: 15, r: 17, ...o });
const fly = (x, y, s) => [P(ed(x - 9 * s, y - 9 * s, 9 * s, 6 * s) + ed(x + 9 * s, y - 10 * s, 9 * s, 6 * s), '#DDEFF0', { grow: 0, t: 3, r: 4, gloss: 0.8 }), E(x, y, 9 * s, 7 * s, K.ink, { gloss: 0.6 })];

// ================================================================ the garden with the outhouse (day)
function garden() {
  seed(11);
  const s = [wall('#8CCBD6')];
  s.push(P('M-60 330Q300 250 700 330Q1100 260 1660 320L1660 960L-60 960Z', '#A6D8D6', { t: 5 }));
  // the sun: a disc and a ring of short coils
  let rays = ''; for (let i = 0; i < 12; i++) { const a = (i / 12) * 6.283; rays += `M${f1(1130 + Math.cos(a) * 112)} ${f1(196 + Math.sin(a) * 112)}L${f1(1130 + Math.cos(a) * (142 + (i % 2) * 18))} ${f1(196 + Math.sin(a) * (142 + (i % 2) * 18))}`; }
  s.push(L(rays, 20, K.tan), E(1130, 196, 86, 84, K.gold, { t: 18 }), ...eyes(1106, 184, 13, 42), smile(1128, 212, 24, 11));
  s.push(cloud(330, 150, 1.15), cloud(760, 110, 0.8), cloud(1470, 250, 0.95), cloud(560, 268, 0.55));
  s.push(P('M-60 470Q160 350 420 440Q640 330 900 430Q1180 330 1400 430Q1540 390 1660 430L1660 960L-60 960Z', '#5E9E72', { t: 14, r: 16 }));
  s.push(P('M-60 560Q200 470 520 540Q820 480 1120 546Q1400 480 1660 540L1660 960L-60 960Z', '#7DB35A', { t: 14, r: 16 }));
  // trees like lollipops
  for (const [x, y, r, c] of [[90, 380, 78, '#3E8B62'], [244, 420, 56, '#A9C64C'], [1390, 400, 66, '#A9C64C'], [1530, 370, 84, '#3E8B62']]) {
    s.push(L(`M${x} ${y + r * 0.6}L${x + 4} 612`, 24, K.wal), lump(x, y, r, r * 0.94, c));
    const q = r * 0.5; s.push(L(`M${x - q} ${y - 6}Q${x - q / 2} ${y - q} ${x + 4} ${y - q}M${x - q * 0.4} ${y + q * 0.7}Q${x + q * 0.4} ${y + q} ${x + q} ${y + q * 0.2}`, 7, c, { cut: 1, t: 4, r: 3 }));
  }
  // the washing line: pants
  s.push(L('M282 398Q400 440 560 408', 7, K.paper), L('M282 390L288 620M560 396L556 620', 15, K.choc));
  s.push(P('M330 424L398 432L394 476L366 474L362 456L354 474L324 470Z', K.pink, { t: 7, r: 6 }), P('M430 434L506 428L510 474L480 476L472 458L464 477L434 478Z', K.paper, { t: 7, r: 6 }), P(ed(448, 450, 6) + ed(490, 446, 6) + ed(470, 444, 5), K.pink, { t: 3, r: 4, grow: 0 }));
  // the outhouse
  s.push(R(686, 330, 232, 312, 10, K.choc, { t: 16 }));
  let boards = ''; for (let i = 0; i < 5; i++) boards += rd(694 + i * 44, 336, 40, 300, 8);
  s.push(P(boards, '#A46A42', { grow: 0, t: 12, r: 9 }));
  s.push(P('M640 352L802 236L964 352L940 376L802 280L664 376Z', K.pink, { t: 18, r: 14 }));
  s.push(P('M732 372L732 636L872 636L872 372Q872 356 802 356Q732 356 732 372Z', K.teal, { t: 14, r: 10 }));
  s.push(L('M768 378L768 630M804 374L804 630M838 378L838 630', 5, K.tealD, { cut: 1, t: 4, r: 3 }));
  s.push(P('M812 414Q784 424 786 452Q790 478 818 480Q804 466 803 448Q802 428 812 414Z', '#1C3F4A', { cut: 1, t: 12, r: 6, grow: 4 }));
  s.push(E(856, 522, 10, 10, K.gold, { gloss: 0.6 }), ...turd(802, 262, 4.4));
  s.push(L('M976 640L976 480', 14, K.choc), R(938, 452, 82, 44, 10, K.paper, { t: 9 }), L('M952 466L966 484L980 464', 6, K.plum), L('M992 474L1006 474', 9, K.pink));
  // the compost heap and its flies, a fence, flowers
  s.push(lump(1158, 604, 104, 62, '#6B3B26', 11, 0.3), lump(1130, 572, 58, 38, '#86502F', 9, 0.3), ...eyes(1136, 578, 12, 34), smile(1154, 602, 18, 7, K.aub), ...fly(1090, 478, 1.3), ...fly(1206, 452, 1.1), ...fly(1160, 420, 0.9));
  let pk = ''; for (let i = 0; i < 6; i++) pk += `M${1290 + i * 62} 640L${1290 + i * 62} 552L${1310 + i * 62} 530L${1330 + i * 62} 552L${1330 + i * 62} 640Z`;
  s.push(R(1270, 578, 400, 20, 8, K.oat), P(pk, K.paper, { t: 11, r: 9 }));
  for (const [x, y, c] of [[214, 560, K.pink], [612, 580, K.gold], [660, 560, K.lil], [1040, 586, K.white], [40, 574, K.gold]]) {
    let pt = ''; for (let i = 0; i < 5; i++) { const a = i * 1.2566 - 1.57; pt += ed(x + Math.cos(a) * 15, y + Math.sin(a) * 15, 11, 11); }
    s.push(L(`M${x} ${y + 8}Q${x + 6} ${y + 40} ${x} 640`, 8, '#3E8B62'), P(pt, c, { grow: 0, t: 8, r: 8 }), E(x, y, 9, 9, c === K.gold ? K.tan : K.gold));
  }
  s.push(P('M-60 628Q200 606 420 624Q700 604 980 624Q1300 606 1660 626L1660 960L-60 960Z', '#4F8F4E', { t: 14, r: 14 }));
  return { pieces: s };
}

// ================================================================ the rooftop with the water tank (night)
function rooftop() {
  seed(23);
  const s = [wall('#33306B')];
  s.push(P('M-60 300Q360 220 800 300Q1240 220 1660 290L1660 960L-60 960Z', '#443A80', { t: 5 }), P('M-60 440Q400 380 860 440Q1280 380 1660 430L1660 960L-60 960Z', '#5C4590', { t: 5 }));
  let st = '', sb = ''; for (let i = 0; i < 46; i++) { const x = rnd() * 1600, y = 20 + rnd() * 380; if (Math.hypot(x - 500, y - 250) < 150) continue; if (i % 3) st += ed(x, y, 4 + rnd() * 3); else sb += ed(x, y, 8); }
  s.push(P(st, '#FCEBB4', { grow: 0, t: 3, r: 3, glow: 0.75 }), P(sb, K.gold, { grow: 0, t: 5, r: 5, glow: 0.6 }));
  // the moon, asleep
  s.push(E(500, 250, 112, 110, '#FBE08C', { t: 22, r: 24, glow: 0.42 }), P(ed(452, 206, 17, 14) + ed(556, 300, 20, 16) + ed(560, 204, 11, 9), '#E9BE62', { grow: 0, cut: 1, t: 6, r: 6, glow: 0.3 }), L('M448 252Q464 268 480 252M514 250Q530 266 546 250', 9, K.ink), smile(498, 282, 20, 9));
  s.push(cloud(240, 330, 1, '#6B5AA6'), cloud(1360, 180, 1.1, '#6B5AA6'), cloud(930, 130, 0.75, '#6B5AA6'));
  // the city: houses in two rows, with lit windows
  const far = [[-20, 430, 150], [130, 480, 120], [260, 400, 130], [420, 470, 150], [590, 420, 110], [960, 450, 130], [1100, 390, 120], [1230, 460, 150], [1400, 410, 120], [1530, 470, 130]];
  s.push(P(far.map(([x, y, w]) => rd(x, y, w - 8, 260, 10)).join(''), '#3F2F66', { grow: 0, t: 12, r: 10 }));
  let win = '', wn2 = ''; for (const [x, y, w] of far) for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) { const q = rnd(); const d = rd(x + 16 + i * (w - 46) / 2, y + 26 + j * 44, 18, 24, 5); if (q > 0.55) win += d; else if (q > 0.4) wn2 += d; }
  s.push(P(win, '#FFCF5C', { grow: 0, t: 4, r: 4, glow: 0.8 }), P(wn2, '#FF7FAE', { grow: 0, t: 4, r: 4, glow: 0.7 }));
  // chimneys and a vent that lets go
  s.push(R(1140, 486, 92, 160, 8, '#8A4B45', { t: 16 }), R(1128, 470, 116, 28, 8, '#A6625A', { t: 16 }), L('M1142 530L1230 530M1142 566L1230 566M1142 602L1230 602M1186 500L1186 530M1164 530L1164 566M1208 530L1208 566M1186 566L1186 602', 5, '#5A2B33', { cut: 1, t: 4, r: 3 }));
  s.push(P(ed(1180, 432, 30, 24) + ed(1212, 392, 38, 30) + ed(1262, 344, 50, 40) + ed(1306, 318, 36, 30), '#9FC79A', { grow: 0, t: 14, r: 16 }), ...eyes(1244, 340, 11, 32), smile(1262, 362, 14, 6));
  // the water tank on its legs, with a face
  s.push(L('M724 640L752 470M906 640L878 470M738 560L892 560M744 556L886 500M886 556L744 500', 17, K.choc));
  s.push(P('M700 300Q700 286 815 286Q930 286 930 300L922 480Q815 502 708 480Z', '#A4693F', { t: 26, r: 22 }), L('M738 302L744 480M776 300L779 484M815 299L815 486M854 300L851 484M892 302L886 480', 5, '#6B3B26', { cut: 1, t: 5, r: 3 }));
  s.push(L('M702 338Q815 360 928 338M708 452Q815 474 922 452', 13, K.iron, { gloss: 0.6 }), P('M676 300L815 190L954 300Q815 322 676 300Z', K.teal, { t: 24, r: 18 }), E(815, 190, 15, 14, K.gold, { gloss: 0.5 }), ...eyes(784, 392, 21, 62), smile(815, 424, 26, 11));
  s.push(L('M930 440Q980 440 978 490L978 640', 20, K.iron, { gloss: 0.6 }), E(958, 440, 17, 17, K.pink), P('M978 520Q990 540 978 550Q966 540 978 520Z', '#9BDCEB', { t: 5, r: 5, gloss: 1 }));
  // an aerial with a pair of pants on it, and the parapet
  s.push(L('M382 640L382 456M338 474L426 474M350 504L414 504', 11, K.iron, { gloss: 0.6 }), P('M352 508L412 508L416 548L392 550L382 532L372 550L346 546Z', K.pink, { t: 7, r: 6 }), ...turd(1040, 612, 4.6));
  s.push(R(-60, 598, 1720, 340, 6, '#7A4660', { t: 16 }), R(-60, 580, 1720, 32, 12, '#A8687A', { t: 18, r: 14 }));
  return { pieces: s, light: { key: [0.62, 0.62, 0.86], sky: [0.30, 0.30, 0.56], ground: [0.26, 0.13, 0.26], lamps: [{ x: 500, y: 250, z: 260, c: [1.1, 0.86, 0.42], reach: 520 }, { x: 830, y: 700, z: 380, c: [1.0, 0.62, 0.34], reach: 560 }, { x: 1230, y: 330, z: 160, c: [0.25, 0.5, 0.25], reach: 240 }] } };
}

// ================================================================ the bathroom, its toilet erupting (day)
function bathroom() {
  seed(41);
  const s = [wall('#E9D9BC')];
  // tiles: a cheek of cream above, teal below, with here and there an odd one
  let a = '', b = '', odd = '', odd2 = '';
  for (let j = 0; j < 8; j++) for (let i = 0; i < 17; i++) { const x = -20 + i * 98 - (j % 2) * 49, y = -30 + j * 86, q = rnd(), d = rd(x, y, 92, 80, 12); if (j < 4) { if (q > 0.93) odd += d; else a += d; } else if (q > 0.92) odd2 += d; else b += d; }
  s.push(P(a, '#F3E7CF', { grow: 0, t: 7, r: 9, gloss: 0.4 }), P(b, '#3FA6A6', { grow: 0, t: 7, r: 9, gloss: 0.4 }), P(odd, K.rose, { grow: 0, t: 7, r: 9, gloss: 0.4 }), P(odd2, '#8FD0C6', { grow: 0, t: 7, r: 9, gloss: 0.4 }));
  s.push(R(-60, 306, 1720, 26, 10, K.plum, { t: 14, r: 11 }));
  // a round window with the sky in it
  s.push(E(410, 176, 116, 112, K.wal, { t: 16 }), E(410, 176, 92, 88, '#7FCBDD', { cut: 1, t: 14, r: 8 }), cloud(424, 196, 0.62), L('M410 90L410 262M320 176L500 176', 13, K.wal));
  // a mirror, a shelf of bottles
  s.push(P('M1090 90Q1090 66 1180 66Q1270 66 1270 90L1270 238Q1270 258 1180 258Q1090 258 1090 238Z', K.gold, { t: 16 }), P('M1112 100Q1112 88 1180 88Q1248 88 1248 100L1248 228Q1248 238 1180 238Q1112 238 1112 228Z', '#CFE9EA', { t: 3, r: 5, gloss: 1 }), L('M1134 190L1190 112M1160 214L1220 130', 9, K.white, { t: 2 }));
  // the bath with claw feet, foam and a duck
  s.push(P(ed(296, 640, 24, 15) + ed(556, 640, 24, 15), K.gold, { grow: 0 }), P('M214 470L632 470Q628 628 560 634L290 634Q222 628 214 470Z', K.white, { t: 26, r: 24, gloss: 0.5 }), R(194, 452, 458, 34, 17, '#FFF8EA', { t: 24, r: 16, gloss: 0.5 }));
  s.push(P(ed(260, 438, 36, 28) + ed(316, 424, 42, 34) + ed(372, 440, 34, 26) + ed(560, 440, 38, 26) + ed(604, 446, 26, 18), '#E3F2F2', { grow: 0, t: 14, r: 15 }));
  s.push(P('M424 438Q420 398 460 400Q500 404 520 386Q532 420 506 440Q466 454 424 438Z', K.gold, { t: 18, r: 14 }), E(448, 384, 31, 29, K.gold, { t: 18 }), P('M418 388Q398 386 396 396Q404 408 422 402Z', K.tan, { t: 10, r: 6 }), E(442, 376, 6, 7, K.ink, { gloss: 1 }), L('M236 380L236 332Q236 306 262 306L286 306L286 330', 17, K.iron, { gloss: 0.8 }));
  // the toilet in the middle: cistern, bowl, and what comes up
  s.push(L('M800 262Q792 160 806 70', 66, '#8B5230', { t: 24, r: 22 }), P(ed(724, 82, 64, 46) + ed(806, 40, 76, 54) + ed(890, 86, 66, 46), '#8B5230', { grow: 0, t: 22, r: 22 }), L('M690 100Q730 60 770 92M800 60Q850 20 884 70', 16, '#A86B42'), L('M784 250Q776 160 790 92', 12, '#A86B42'));
  for (const [x, y, r] of [[640, 170, 17], [672, 232, 11], [972, 150, 19], [938, 226, 12], [610, 90, 10], [1010, 74, 12]]) s.push(E(x, y, r, r * 0.86, '#7E4A2C'));
  s.push(R(696, 270, 212, 176, 26, K.white, { t: 22, r: 18, gloss: 0.5 }), R(682, 252, 240, 36, 16, '#FFF8EA', { t: 22, r: 15, gloss: 0.5 }), P(ed(714, 316, 15, 11), K.gold, { t: 9, gloss: 0.7 }));
  s.push(P('M664 452L942 452Q942 540 870 566L880 636L730 636L740 566Q664 540 664 452Z', K.white, { t: 30, r: 24, gloss: 0.5 }), E(802, 448, 154, 36, K.pink, { t: 20, r: 16, gloss: 0.4 }), E(802, 444, 116, 20, '#6B3322', { cut: 1, t: 12, r: 8 }));
  s.push(...eyes(766, 512, 21, 70), smile(802, 546, 26, 11));
  // the basin
  s.push(R(1140, 486, 72, 154, 18, '#EDE3D0', { t: 16 }), P('M1050 400L1304 400Q1300 494 1220 500L1134 500Q1056 494 1050 400Z', K.white, { t: 26, r: 22, gloss: 0.5 }), R(1034, 386, 286, 30, 15, '#FFF8EA', { t: 24, r: 14, gloss: 0.5 }), L('M1176 384L1176 340Q1176 324 1192 324L1214 324L1214 346', 16, K.iron, { gloss: 0.8 }), P(ed(1140, 368, 14, 12), K.pink), P(ed(1246, 368, 14, 12), K.sky));
  // paper on the wall, a plunger, the mat
  s.push(P('M1392 402L1468 402L1468 566L1446 552L1430 568L1410 554L1392 566Z', K.paper, { t: 7, r: 7 }), R(1384, 352, 96, 72, 26, K.white, { t: 22, r: 18 }), E(1386, 388, 17, 33, K.caramel, { t: 8 }), E(1386, 388, 8, 16, K.choc, { cut: 1, t: 8 }));
  s.push(L('M1022 392L1010 566', 15, K.caramel), P('M966 632Q960 564 1010 562Q1060 564 1056 632Q1010 642 966 632Z', K.red, { t: 20, r: 14 }), L('M128 640L120 420M92 440L148 440', 14, K.choc), P('M84 446L156 446L164 580Q120 592 78 580Z', K.gold, { t: 10, r: 9 }), L('M84 552L160 552', 9, K.pink));
  s.push(R(-60, 622, 1720, 320, 6, '#8F5A74', { t: 12 }));
  return { pieces: s, light: { key: [1.0, 0.95, 0.84] } };
}

// ================================================================ the boiler cellar (night)
function cellar() {
  seed(57);
  const s = [wall('#3A2036')];
  let a = '', b = '', c = '';
  for (let j = 0; j < 12; j++) for (let i = 0; i < 15; i++) { const x = -70 + i * 124 - (j % 2) * 62, y = -24 + j * 58, q = rnd(), d = rd(x, y, 114, 49, 10); if (q > 0.8) b += d; else if (q > 0.68) c += d; else a += d; }
  s.push(P(a, '#7B4157', { grow: 0, t: 8, r: 8 }), P(b, '#8E5068', { grow: 0, t: 10, r: 8 }), P(c, '#64324C', { grow: 0, t: 7, r: 8 }));
  // a barred window with the night in it
  s.push(R(232, 88, 206, 148, 20, '#54303F', { t: 14 }), R(250, 104, 170, 116, 12, '#2C3C78', { cut: 1, t: 18, r: 8 }), E(370, 146, 25, 24, '#FBE08C', { glow: 0.6 }), L('M290 100L290 224M334 100L334 224M380 100L380 224', 11, K.iron, { gloss: 0.6 }));
  // pipes: fat ones, with rings where they join
  const pipe = (d, w, col, rings) => { s.push(L(d, w, col, { gloss: 0.5, t: w * 0.5, r: w * 0.45 })); s.push(P(rings.map(([x, y, h]) => (h ? rd(x - w * 0.24, y - w * 0.66, w * 0.48, w * 1.32, 8) : rd(x - w * 0.66, y - w * 0.24, w * 1.32, w * 0.48, 8))).join(''), K.gold, { grow: 0, t: w * 0.22, r: 7, gloss: 0.5 })); };
  pipe('M-60 300L170 300Q214 300 214 344L214 640', 46, '#2F8E90', [[60, 300, 1], [150, 300, 1], [214, 400, 0], [214, 560, 0]]);
  pipe('M516 -60L516 150Q516 196 562 196L690 196', 42, '#B4583C', [[516, 60, 0], [600, 196, 1]]);
  pipe('M914 170L1090 170Q1140 170 1140 120L1140 -60', 42, '#B4583C', [[1000, 170, 1], [1140, 60, 0]]);
  pipe('M1660 330L1450 330Q1404 330 1404 376L1404 640', 46, '#2F8E90', [[1540, 330, 1], [1404, 440, 0], [1404, 570, 0]]);
  // the boiler: a big round belly, a fire in its mouth
  s.push(P(ed(700, 634, 30, 20) + ed(904, 634, 30, 20), K.ink, { grow: 0 }), P('M624 300Q624 128 802 128Q980 128 980 300L980 520Q980 632 802 632Q624 632 624 520Z', '#D9773A', { t: 40, r: 34, gloss: 0.35 }));
  s.push(L('M628 292Q802 330 976 292M628 536Q802 574 976 536', 17, K.gold, { gloss: 0.6 }), E(802, 150, 40, 18, K.gold, { t: 14, gloss: 0.6 }));
  let riv = ''; for (let i = 0; i < 7; i++) { riv += ed(660 + i * 47, 268 + Math.sin((i / 6) * 3.14) * 18, 8); riv += ed(660 + i * 47, 570 + Math.sin((i / 6) * 3.14) * 16, 8); }
  s.push(P(riv, '#8F4524', { grow: 0, t: 6, r: 5 }), ...eyes(744, 226, 27, 112, 0.05));
  s.push(P('M700 372Q802 336 904 372Q918 500 802 512Q686 500 700 372Z', '#7A3020', { t: 12, r: 10 }), P('M720 384Q802 354 884 384Q894 486 802 494Q710 486 720 384Z', '#4A1220', { cut: 1, t: 18, r: 10 }));
  s.push(P('M738 476Q734 432 760 404Q768 432 784 418Q786 384 806 366Q822 392 824 420Q842 428 850 400Q874 436 866 476Q802 496 738 476Z', '#FF7A2A', { t: 9, r: 9, glow: 0.85 }), P('M770 480Q770 448 788 434Q798 450 806 424Q822 442 824 456Q834 460 836 480Q802 492 770 480Z', '#FFD75A', { t: 7, r: 7, glow: 0.95 }), P(rd(752, 372, 20, 22, 5) + rd(828, 372, 20, 22, 5), K.white, { t: 7, r: 5 }));
  // dials, a wheel
  s.push(E(1060, 322, 58, 58, K.gold, { t: 16, gloss: 0.6 }), E(1060, 322, 44, 44, K.paper, { t: 3, r: 5 }), P('M1060 322L1086 288L1068 328Z', K.pink, { t: 5, r: 3, grow: 5 }), L('M1026 322L1034 322M1036 298L1042 304M1060 288L1060 296M1094 322L1086 322', 5, K.ink, { t: 2 }), E(1160, 340, 34, 34, K.gold, { t: 13, gloss: 0.6 }), E(1160, 340, 24, 24, K.paper, { t: 3, r: 4 }), L('M1160 340L1148 324', 6, K.pink));
  s.push(L(ed(504, 370, 54, 54), 17, K.pink), L('M452 370L556 370M504 318L504 422', 13, K.pink), E(504, 370, 15, 15, K.gold));
  // the washing: a tub, a line of socks; barrels
  s.push(L('M1016 432Q1200 474 1380 430', 6, K.paper), P('M1056 440L1090 446L1088 500L1116 514Q1118 530 1100 530L1058 522Z', K.pink, { t: 8, r: 7 }), P('M1160 456L1196 458L1192 514L1220 526Q1222 544 1204 543L1160 536Z', K.gold, { t: 8, r: 7 }), P('M1270 454L1304 450L1302 504L1330 516Q1332 532 1314 532L1272 526Z', '#79C2BD', { t: 8, r: 7 }), L('M1166 482L1192 484M1164 500L1190 502', 7, K.plum));
  s.push(P('M300 516L470 516L452 640L318 640Z', '#9BA6AE', { t: 20, r: 16, gloss: 0.6 }), L('M300 516L470 516', 19, '#B9C2C7', { gloss: 0.6 }), P(ed(336, 494, 30, 24) + ed(382, 482, 36, 30) + ed(430, 496, 30, 22), '#E4DCEB', { grow: 0, t: 14, r: 14 }), L('M306 556L466 556M312 598L458 598', 6, '#6F7A84', { cut: 1, t: 5, r: 3 }));
  s.push(P('M1040 560Q1032 600 1044 640L1140 640Q1152 600 1144 560Z', K.wal, { t: 20, r: 16 }), L('M1038 584L1148 584M1040 622L1146 622', 9, K.iron, { gloss: 0.6 }), ...turd(1092, 560, 4));
  s.push(L('M1240 0L1240 110', 6, K.ink), P('M1200 140Q1204 104 1240 102Q1276 104 1280 140Z', K.teal, { t: 12 }), E(1240, 150, 20, 20, '#FFE9A0', { glow: 1 }));
  s.push(R(-60, 622, 1720, 320, 6, '#4C2A44', { t: 14 }));
  return { pieces: s, light: { key: [0.60, 0.54, 0.62], sky: [0.26, 0.24, 0.42], ground: [0.28, 0.12, 0.16], lamps: [{ x: 802, y: 450, z: 190, c: [1.9, 0.75, 0.22], reach: 330 }, { x: 1240, y: 170, z: 150, c: [1.5, 1.08, 0.5], reach: 360 }, { x: 330, y: 170, z: 200, c: [0.3, 0.42, 0.85], reach: 320 }, { x: 800, y: 780, z: 330, c: [0.9, 0.48, 0.3], reach: 520 }] } };
}

// ================================================================ the sewer with the glowing mushrooms (night)
function sewer() {
  seed(73);
  const s = [wall('#17343F')];
  // the vault: rings of stones round the dark of the tunnel
  const ring = (r0, r1, n, off) => { let d = ''; for (let i = 0; i < n; i++) { const g = 0.016, a0 = Math.PI + ((i + g * n / 2 + off) / n) * Math.PI, a1 = Math.PI + ((i + 1 - g * n / 2 + off) / n) * Math.PI, X = (a, r) => `${f1(800 + Math.cos(a) * r * 1.16)} ${f1(560 + Math.sin(a) * r)}`; const m = (a0 + a1) / 2, k = 1.012; d += `M${X(a0, r0)}Q${X(m, r0 * k)} ${X(a1, r0)}L${X(a1, r1)}Q${X(m, r1 * k)} ${X(a0, r1)}Z`; } return d; };
  s.push(P(ring(700, 800, 15, 0) + ring(478, 580, 11, 0), '#2F6C74', { t: 14, r: 12 }), P(ring(588, 692, 13, 0.02), '#28596A', { t: 14, r: 12 }), P(ring(376, 470, 9, 0), '#3A7F80', { t: 18, r: 13 }));
  s.push(P('M392 640L392 556Q400 214 800 206Q1200 214 1208 556L1208 640Z', '#0E1E2C', { cut: 1, t: 26, r: 14 }));
  s.push(P('M520 640L520 560Q530 330 800 322Q1070 330 1080 560L1080 640Z', '#1D4450', { t: 6, r: 10 }), P('M600 640L600 566Q612 414 800 408Q988 414 1000 566L1000 640Z', '#0C1822', { cut: 1, t: 10, r: 10 }));
  s.push(...[[752, 500, 17, 48], [900, 446, 9, 26], [664, 546, 8, 22]].flatMap(([x, y, r, g]) => [P(ed(x, y, r) + ed(x + g, y - 2, r * 0.9), '#FFE27A', { grow: 0, t: 6, r: 6, glow: 0.85 }), P(ed(x + r * 0.2, y, r * 0.42) + ed(x + g - r * 0.1, y, r * 0.38), K.ink, { grow: 0, t: 3, r: 3 })]));
  // pipes in the wall, dripping
  for (const [x, y, r, len] of [[180, 300, 60, 560], [1424, 270, 66, 560]]) s.push(E(x, y, r + 16, r + 16, '#8A4B45', { t: 26, r: 16 }), E(x, y, r - 4, r - 4, '#1A1420', { cut: 1, t: 26, r: 10 }), P(`M${x - 34} ${y + 24}Q${x - 30} ${y + 8} ${x} ${y + 12}Q${x + 32} ${y + 8} ${x + 34} ${y + 26}L${x + 30} ${len}Q${x} ${len + 20} ${x - 30} ${len}Z`, '#7FA843', { t: 20, r: 16, gloss: 0.8 }), L(`M${x - 10} ${y + 40}L${x - 12} ${len - 60}M${x + 14} ${y + 60}L${x + 12} ${len - 130}`, 8, '#A9CC5C', { gloss: 0.8 }));
  // goo from the roof
  s.push(P('M-60 -60L1660 -60L1660 24Q1600 50 1560 26Q1520 20 1510 80Q1496 120 1480 80Q1470 24 1400 34Q1330 44 1300 30Q1270 26 1262 120Q1246 170 1230 120Q1222 36 1160 34Q1060 40 1000 26Q960 22 950 70Q938 100 926 70Q916 26 860 32Q760 44 690 28Q650 22 640 96Q624 146 608 96Q600 30 540 34Q440 44 380 30Q340 24 330 84Q316 124 302 84Q292 30 220 36Q100 44 -60 26Z', '#6E9A3E', { t: 24, r: 20, gloss: 0.75 }));
  // mushrooms that glow
  const shroom = (x, y, w, h, c, sp, face) => { const q = [P(`M${x - w * 0.2} ${y}Q${x - w * 0.28} ${y - h * 0.5} ${x - w * 0.15} ${y - h}L${x + w * 0.15} ${y - h}Q${x + w * 0.26} ${y - h * 0.5} ${x + w * 0.22} ${y}Z`, '#E8DCC2', { t: w * 0.16, r: w * 0.12, glow: 0.12 }), P(`M${x - w} ${y - h}Q${x - w * 0.94} ${y - h - w * 0.86} ${x} ${y - h - w * 0.9}Q${x + w * 0.96} ${y - h - w * 0.84} ${x + w} ${y - h}Q${x + w * 0.5} ${y - h + w * 0.2} ${x} ${y - h + w * 0.16}Q${x - w * 0.5} ${y - h + w * 0.2} ${x - w} ${y - h}Z`, c, { t: Math.min(34, w * 0.34), r: Math.min(32, w * 0.3), glow: 0.36, gloss: 0.3 }), P(ed(x - w * 0.46, y - h - w * 0.32, w * 0.15, w * 0.12) + ed(x + w * 0.14, y - h - w * 0.58, w * 0.19, w * 0.14) + ed(x + w * 0.6, y - h - w * 0.22, w * 0.11, w * 0.09) + ed(x - w * 0.14, y - h - w * 0.16, w * 0.09, w * 0.07), sp, { grow: 0, t: w * 0.07, r: w * 0.07, glow: 0.7 })]; if (face) q.push(...eyes(x - w * 0.09, y - h * 0.56, w * 0.07, w * 0.2), smile(x + w * 0.01, y - h * 0.38, w * 0.08, w * 0.04)); s.push(...q); };
  shroom(336, 644, 118, 150, K.pink, '#FFC9DF', 1); shroom(1250, 646, 132, 170, '#8C5BC4', '#E6CCFF', 1);
  shroom(476, 640, 54, 62, K.gold, '#FFF3C0'); shroom(1090, 640, 50, 74, '#33B5A8', '#C4FFF2'); shroom(214, 644, 48, 44, '#33B5A8', '#C4FFF2'); shroom(1412, 646, 56, 50, K.pink, '#FFC9DF'); shroom(1530, 644, 80, 110, K.gold, '#FFF3C0'); shroom(70, 646, 86, 120, '#8C5BC4', '#E6CCFF');
  // the stream, a rubber duck that got this far
  s.push(P('M-60 610Q300 594 640 608Q960 596 1300 608Q1480 598 1660 610L1660 960L-60 960Z', '#3F7C46', { t: 12, r: 12, gloss: 0.85 }), L('M560 624Q600 614 640 624Q680 634 720 624M880 626Q920 616 960 626M250 628Q290 618 330 628', 8, '#8CBF5E', { gloss: 0.8 }));
  s.push(P('M776 616Q770 582 806 584Q838 588 856 570Q868 604 844 620Q806 632 776 616Z', K.gold, { t: 16, r: 12 }), E(796, 566, 27, 25, K.gold, { t: 16 }), P('M770 570Q752 568 750 577Q758 588 774 582Z', K.tan, { t: 8, r: 5 }), E(792, 560, 5, 6, K.ink, { gloss: 1 }), ...turd(930, 624, 3.4));
  let sp = ''; for (let i = 0; i < 26; i++) sp += ed(60 + rnd() * 1480, 190 + rnd() * 330, 3 + rnd() * 3.4);
  s.push(P(sp, '#B9F5C8', { grow: 0, t: 3, r: 3, glow: 1 }));
  return { pieces: s, light: { key: [0.50, 0.62, 0.66], sky: [0.22, 0.38, 0.48], ground: [0.12, 0.22, 0.20], lamps: [{ x: 336, y: 470, z: 210, c: [1.5, 0.4, 0.8], reach: 300 }, { x: 1250, y: 440, z: 220, c: [0.85, 0.5, 1.5], reach: 320 }, { x: 476, y: 560, z: 130, c: [1.0, 0.75, 0.25], reach: 190 }, { x: 1090, y: 560, z: 130, c: [0.2, 0.9, 0.8], reach: 200 }, { x: 800, y: 330, z: 260, c: [0.35, 0.6, 0.5], reach: 420 }, { x: 1530, y: 480, z: 180, c: [0.9, 0.65, 0.2], reach: 230 }, { x: 70, y: 480, z: 180, c: [0.6, 0.35, 1.1], reach: 230 }] } };
}

// ---------- the pictures ----------
const SETS = { forest: garden, swamp: rooftop, volcano: bathroom, kitchen: cellar, cave: sewer };
/** One set, pressed now: a <canvas>, or null without WebGL2 (dev/chrome.html uses it too). */
export function pressScene(id, px = 1) {
  const q = SETS[id]();
  return press({ w: 1600, h: 900, px, pieces: q.pieces, light: q.light, deep: DEEP, print: 0.8 });
}
const flat = (id) => SETS[id]().pieces.filter((q) => !(q.cut && q.o)).map((q) => `<path d="${q.d}" fill="${q.w ? 'none' : q.c}" stroke="${q.c}" stroke-width="${f1(q.w || q.grow || 0)}"/>`).join('');
const made = new Map();
/** The finished picture as a JPEG data: URL, or null where there is no WebGL2. Made once, when first asked for. */
function photo(id) {
  if (!made.has(id)) {
    const cv = typeof document === 'undefined' ? null : pressScene(id);
    made.set(id, cv ? cv.toDataURL('image/jpeg', 0.88) : null);
    if (cv) cv.width = cv.height = 0;
  }
  return made.get(id);
}
// js/art/index.js puts what draw() says inside a group with the old wobble filter on it. A photograph must not be
// wobbled, so it closes that group first and opens an empty one after itself.
const draw = (id) => { const u = photo(id); return u ? `</g><image width="1600" height="900" href="${u}"/><g>` : flat(id); };

export const SCENES = [['forest', false], ['swamp', true], ['volcano', false], ['kitchen', true], ['cave', true]]
  .map(([id, night]) => ({ id, night, draw: () => draw(id), photo: () => photo(id) }));
