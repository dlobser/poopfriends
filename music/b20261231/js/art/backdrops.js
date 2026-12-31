// Stage backdrops: 1600×900, the stage floor's top edge is at y = 640 (the app draws the floor).
// Key art sits between y ≈ 250 and 640 and x ≈ 260 to 1340 so it survives both a tall phone
// crop and a very wide desktop crop. Friendly-spooky, never frightening.

import {
  INK, PAPER, VIO, PUR, MID, LIL, PINK, YEL, MINT, SKY, TAN, W,
  p, ln, cl, e, dot, limb, g, hatch, xhatch, blob, seed, rnd, f1, starPath,
  eye, joy, snooze, blush, grin,
} from './kit.js';

const at = (x, y, s, inner) => g(`translate(${x} ${y}) scale(${s})`, inner);
const sky = (c) => `<rect x="-60" y="-60" width="1720" height="1020" fill="${c}"/>`;
const peek = (x, y, s = 1) => at(x, y, s, e(0, 0, 3.6, 3.8, YEL, 1.5) + e(9, -1, 3, 3.2, YEL, 1.5) + dot(0.8, 0.4, 1.4) + dot(8.6, -0.6, 1.2));
const tuft = (n, y0, y1, c = INK, w = 4) => {
  let d = '';
  for (let i = 0; i < n; i++) { const x = rnd() * 1600, y = y0 + rnd() * (y1 - y0); d += `M${f1(x)} ${f1(y)}l-8 -20M${f1(x + 8)} ${f1(y)}l2 -26M${f1(x + 16)} ${f1(y)}l10 -18`; }
  return ln(d, w, c);
};

// ---- props, drawn small (base at 0,0) and placed with at() ----
function tree(h, col, trunk = MID) {
  const cy = -h - 18;
  return p(`M-9 0 Q-3 ${f1(-h * 0.5)} -8 ${-h} L7 ${-h - 2} Q2 ${f1(-h * 0.5)} 10 0Z`, trunk, 3) +
    ln(`M-2 -6 q2 -10 -1 -20 M3 ${f1(-h * 0.5)} q-2 -8 1 -14`, 1.3) +
    ln(`M4 ${f1(-h * 0.66)} l15 -11 l6 2`, 3) +
    p(blob(2, cy, 36, 27, 9, 0.32), col, 3.2) +
    ln(`M-18 ${cy - 2} q6 -8 12 0 q6 8 12 0`, 1.6) + xhatch(6, cy + 4, 6, 4, 10);
}
function shroom(w, h, col, face = 0) {
  return p(`M${f1(-w * 0.17)} 0 Q${f1(-w * 0.24)} ${f1(-h * 0.5)} ${f1(-w * 0.12)} ${-h} L${f1(w * 0.12)} ${-h} Q${f1(w * 0.22)} ${f1(-h * 0.5)} ${f1(w * 0.19)} 0Z`, PAPER, 3) +
    hatch(w * 0.02, -h * 0.82, 3, 3, h * 0.28, 80, 1.2) +
    (face ? snooze(-w * 0.07, -h * 0.52, w * 0.045, 1.6) + snooze(w * 0.09, -h * 0.54, w * 0.045, 1.6) + ln(`M${f1(-w * 0.05)} ${f1(-h * 0.36)}q${f1(w * 0.06)} ${f1(w * 0.05)} ${f1(w * 0.12)} 0`, 1.6) : '') +
    p(`M${-w} ${-h + 2} Q${f1(-w * 0.96)} ${f1(-h - w * 0.74)} 0 ${f1(-h - w * 0.8)} Q${w} ${f1(-h - w * 0.7)} ${w} ${-h + 2} Q${f1(w * 0.5)} ${f1(-h + w * 0.16)} 0 ${f1(-h + w * 0.12)} Q${f1(-w * 0.5)} ${f1(-h + w * 0.16)} ${-w} ${-h + 2}Z`, col, 3.2) +
    e(f1(-w * 0.45), f1(-h - w * 0.28), f1(w * 0.15), f1(w * 0.11), PAPER, 1.6) + e(f1(w * 0.18), f1(-h - w * 0.5), f1(w * 0.19), f1(w * 0.13), PAPER, 1.6) +
    e(f1(w * 0.62), f1(-h - w * 0.2), f1(w * 0.1), f1(w * 0.08), PAPER, 1.6) + e(f1(-w * 0.1), f1(-h - w * 0.62), f1(w * 0.08), f1(w * 0.06), PAPER, 1.4) +
    hatch(w * 0.3, -h - w * 0.3, 4, 4, w * 0.22, 70, 1.2);
}
function deadTree(h, moss = MINT) {
  const br = `M-3 ${-h + 2} l-18 -22 l-11 2 M-13 ${-h - 11} l-2 -15 M2 ${-h + 2} l15 -27 l13 -2 M11 ${-h - 14} l-3 -13`;
  return p(`M-10 0 Q-2 ${f1(-h * 0.5)} -7 ${-h} L5 ${-h} Q6 ${f1(-h * 0.5)} 13 0Z`, PUR, 3) +
    cl(br, INK, 6.5) + cl(br, PUR, 2.6) +
    cl(`M-24 ${-h - 18} q2 12 -1 18 M-30 ${-h - 17} q1 8 -2 11 M26 ${-h - 25} q3 12 0 20 M20 ${-h - 24} q1 7 -1 10`, moss, 3) +
    e(1, f1(-h * 0.5), 4.5, 6.5, INK, 1) + dot(-0.4, f1(-h * 0.5), 1.4, YEL) + dot(2.8, f1(-h * 0.5 - 0.6), 1.1, YEL) +
    hatch(2, -h * 0.4, 4, 2.4, 12, 80, 1.2);
}
function palm(h) {
  const tx = 8, ty = -h;
  const L = ['q-20 -22 -42 -6 q22 -4 42 6Z', 'q-6 -28 -27 -32 q14 10 27 32Z', 'q8 -28 29 -30 q-14 10 -29 30Z', 'q22 -20 44 -4 q-22 -4 -44 4Z', 'q-16 2 -31 21 q18 -10 31 -21Z', 'q16 3 30 22 q-18 -11 -30 -22Z'];
  return limb(`M0 0 Q-6 ${f1(-h * 0.5)} ${tx} ${ty}`, TAN, 6) +
    ln(`M-5 ${f1(-h * 0.25)} l9 -2 M-5 ${f1(-h * 0.5)} l9 -1 M-2 ${f1(-h * 0.75)} l9 1`, 1.3) +
    L.map((l) => p(`M${tx} ${ty}` + l, MINT, 2.4)).join('') + dot(tx, ty, 3.4, YEL) + dot(tx - 4, ty + 3, 3, YEL);
}
const bone = (rot) => g(`rotate(${rot})`, p('M-20 0C-25 -5 -18 -10 -15 -4L15 -4C18 -10 25 -5 20 0C25 5 18 10 15 4L-15 4C-18 10 -25 5 -20 0Z', PAPER, 3));
const cloud = (x, y, rx, ry, c = PAPER) => p(blob(x, y, rx, ry, 8, 0.3), c, 7) + ln(`M${x - rx * 0.4} ${y + ry * 0.1} q${f1(rx * 0.2)} ${f1(-ry * 0.5)} ${f1(rx * 0.4)} 0`, 4);
function bottle(kind, c) {
  if (kind === 0) return p('M-9 0 Q-14 -2 -14 -12 Q-14 -26 -5 -30 L-5 -42 L5 -42 L5 -30 Q14 -26 14 -12 Q14 -2 9 0Z', PAPER, 3) + p('M-12 -4 Q-13 -16 -9 -20 Q0 -17 9 -20 Q13 -16 12 -4 Q10 -1 0 -1 Q-10 -1 -12 -4Z', c, 1.4) + p('M-6 -42 h12 v-6 h-12Z', TAN, 2.4) + dot(-5, -10, 1.6, W) + dot(3, -13, 1.1, W);
  if (kind === 1) return p('M-11 0 L-11 -34 Q0 -38 11 -34 L11 0Z', PAPER, 3) + p('M-9 -2 L-9 -22 Q0 -19 9 -22 L9 -2Z', c, 1.4) + p('M-13 -34 h26 v-6 h-26Z', PINK, 2.4) + ln('M-6 -28 q6 3 12 0', 1.2);
  if (kind === 2) return p('M-5 0 Q-16 -4 -13 -18 L-4 -32 L-4 -44 L4 -44 L4 -32 L13 -18 Q16 -4 5 0Z', PAPER, 3) + p('M-10 -3 Q-13 -10 -10 -16 Q0 -13 10 -16 Q13 -10 10 -3 Q0 -1 -10 -3Z', c, 1.4) + p('M-5 -44 h10 v-5 h-10Z', TAN, 2.4);
  // 3: big jar with two friendly googly eyes bobbing in it
  return p('M-15 0 L-15 -36 Q0 -41 15 -36 L15 0Z', PAPER, 3) + p('M-13 -2 L-13 -26 Q0 -23 13 -26 L13 -2Z', c, 1.4) + p('M-17 -36 h34 v-7 h-34Z', MID, 2.4) +
    eye(-5, -13, 5, 5.2, 1, 1, 2.2) + eye(6, -15, 4, 4.2, -1, 0, 1.8) + ln('M-4 -5 q4 3 9 -1', 1.4);
}

// ================================================================ scraggly forest (day)
function forest() {
  seed(11);
  let s = sky(LIL);
  s += cloud(250, 170, 110, 40) + cloud(640, 250, 76, 30) + cloud(1420, 150, 120, 44) + cloud(900, 110, 64, 24) + cloud(880, 360, 60, 22);
  let rays = '';
  for (let i = 0; i < 14; i++) { const a = i / 14 * 6.283, r1 = 96, r2 = 116 + (i % 2) * 26; rays += `M${f1(1085 + Math.cos(a) * r1)} ${f1(296 + Math.sin(a) * r1)}L${f1(1085 + Math.cos(a) * r2)} ${f1(296 + Math.sin(a) * r2)}`; }
  s += ln(rays, 7) + e(1085, 296, 78, 76, YEL, 8) +
    at(1085, 296, 3, joy(-9, -4, 5.5, 2.4) + joy(9, -6, 4.5, 2.4) + grin(-11, 7, 12, 6, 5, 2.2) + blush(-17, 5, 4, 2.6) + blush(18, 3, 4, 2.6) + hatch(8, 14, 4, 3, 6, 70, 1.1));
  s += p('M-40 500 Q150 400 330 470 Q520 380 720 460 Q930 370 1120 470 Q1320 400 1470 460 Q1560 430 1640 450 V960 H-40Z', PUR, 8);
  for (let x = 30; x < 1600; x += 96) s += at(x, 470 + rnd() * 26, 2.6, hatch(0, 0, 4, 4, 9, 70, 1.2));
  [[150, 58, PINK], [400, 52, SKY], [615, 60, YEL], [840, 50, PINK], [1060, 56, SKY], [1290, 62, YEL], [1500, 54, PINK]].forEach((t) => { s += at(t[0], 606, 2.3, tree(t[1], t[2])); });
  s += p('M-40 606 Q380 584 800 600 Q1240 584 1640 606 V960 H-40Z', MINT, 8);
  [[40, 96, MINT], [300, 84, YEL], [540, 70, SKY], [1050, 74, PINK], [1310, 92, MINT], [1570, 86, SKY]].forEach((t, i) => { s += at(t[0], 660, i === 2 || i === 3 ? 2.7 : 3.3, tree(t[1], t[2])); });
  // a hollow with somebody friendly looking out
  s += e(1314, 520, 22, 30, INK, 2) + peek(1302, 520, 2.6);
  // signpost with arrows (no words)
  s += at(770, 652, 3,
    p('M-3 0 L-5 -50 L3 -51 L5 0Z', TAN, 3) + p('M-24 -48 L14 -52 L24 -41 L15 -30 L-22 -28Z', YEL, 3.2) + dot(-10, -43, 1.9) + dot(-4, -45, 1.9) + dot(2, -43.6, 1.9) + dot(-4, -36, 3.6) +
    p('M21 -22 L-8 -24 L-17 -16.5 L-9 -9 L21 -11Z', PINK, 3) + ln('M-2 -16.5h14M-6 -16.5l4 -3M-6 -16.5l4 3', 1.4));
  [[230, 644, 2.6, PINK], [470, 636, 2, TAN], [930, 640, 2.4, PINK], [1180, 646, 2.8, TAN], [1440, 640, 2.2, PINK], [690, 640, 1.6, YEL]].forEach((m) => { s += at(m[0], m[1], m[2], shroom(13, 13, m[3])); });
  s += tuft(26, 630, 660) + tuft(30, 700, 890, INK, 4);
  return s;
}

// ================================================================ moonlit swamp (night)
function swamp() {
  seed(23);
  let s = sky(VIO), st = '';
  for (let i = 0; i < 70; i++) { const x = rnd() * 1600, y = 20 + rnd() * 440; if (Math.hypot(x - 520, y - 330) < 130) continue; st += `M${f1(x - 7)} ${f1(y)}h14M${f1(x)} ${f1(y - 7)}v14`; }
  s += ln(st, 4, PAPER);
  s += `<circle cx="520" cy="330" r="128" fill="${YEL}" opacity=".16"/>`;
  s += e(520, 330, 92, 90, YEL, 8) + e(486, 288, 17, 14, TAN, 4) + e(566, 374, 20, 16, TAN, 4) + e(570, 292, 9, 8, TAN, 3.4) +
    at(520, 330, 3.2, xhatch(8, -6, 5, 3.4, 10) + snooze(-12, 0, 5.5, 2.2) + snooze(6, -2, 4.6, 2.2) + grin(-13, 11, 7, 10, 4.5, 2.2) + blush(-20, 8, 4, 2.6));
  s += cloud(880, 180, 96, 28, MID) + cloud(1300, 300, 110, 30, MID) + cloud(180, 240, 100, 28, MID) + cloud(1090, 420, 70, 20, MID);
  let hill = 'M-40 520';
  for (let x = -40; x <= 1640; x += 120) hill += `Q${x + 60} ${f1(430 + rnd() * 50)} ${x + 120} ${f1(500 + rnd() * 24)}`;
  s += p(hill + 'V960 H-40Z', MID, 8);
  for (let x = 20; x < 1600; x += 130) s += at(x, 486 + rnd() * 16, 2.6, hatch(0, 0, 4, 4, 9, 72, 1.2));
  s += `<rect x="-60" y="556" width="1720" height="420" fill="${SKY}" stroke="${INK}" stroke-width="8"/>`;
  s += cl('M440 582 h160 M470 604 h100 M496 626 h50', YEL, 10);
  let rip = '';
  for (let i = 0; i < 60; i++) { const x = rnd() * 1560, y = 574 + rnd() * 300; rip += `M${f1(x)} ${f1(y)}q14 -8 28 0q14 8 28 0`; }
  s += ln(rip, 4);
  [[120, 600, 70, 2.9], [390, 590, 56, 2.5], [760, 596, 78, 3], [1010, 590, 60, 2.6], [1260, 602, 74, 3.1], [1520, 592, 62, 2.7]].forEach((t) => { s += at(t[0], t[1], t[3], deadTree(t[2])); });
  [[250, 612], [620, 624], [900, 606], [1140, 620], [1400, 610], [80, 700], [480, 730], [820, 760], [1180, 720], [1500, 770], [300, 830], [1000, 850]].forEach((l, i) => {
    s += at(l[0], l[1], 3, e(0, 0, 15, 5, MINT, 2.4) + ln('M0 0 l8 -4', 1.6) + (i % 2 ? p('M-6 -2 q2 -9 5 -2 q3 -8 5 1Z', PINK, 1.6) : ''));
  });
  // frog eyes peeking out of the water, cattails, fireflies
  [[560, 612], [1070, 606], [330, 640], [1330, 634]].forEach((q) => { s += at(q[0], q[1], 3, e(0, 0, 4.6, 5, W, 2) + e(10, -1, 3.8, 4.2, W, 2) + dot(1, 0.4, 1.6) + dot(9.6, -0.6, 1.9) + ln('M-6 5 q10 4 22 -1', 1.3)); });
  [[470, 590, 26], [500, 592, 18], [1160, 588, 24], [1190, 590, 30], [40, 590, 24], [1560, 596, 22]].forEach((c) => { s += at(c[0], c[1], 3, ln(`M0 6 q2 ${-c[2] * 0.5} 0 ${-c[2]}`, 2) + e(0, 2 - c[2], 2.8, 7, TAN, 2)); });
  [[700, 400], [960, 470], [300, 420], [1220, 440], [140, 500], [1440, 380], [830, 330], [1100, 330]].forEach((q) => {
    s += `<circle cx="${q[0]}" cy="${q[1]}" r="20" fill="${YEL}" opacity=".22"/>` + e(q[0], q[1], 7, 7, YEL, 3);
  });
  return s;
}

// ================================================================ dinosaur volcano (day)
function volcano() {
  seed(41);
  let s = sky(TAN);
  s += e(1300, 330, 70, 68, YEL, 8) + at(1300, 330, 3, hatch(2, 0, 5, 4, 12, 70, 1.2));
  [[190, 250], [420, 180], [1050, 170], [1450, 330]].forEach((q) => { s += ln(`M${q[0]} ${q[1]} q16 -24 32 0 q16 -24 32 0`, 6); });
  s += at(60, 640, 2.7, p('M0 0 L72 -74 Q82 -80 94 -74 L172 0Z', MID, 3) + cl('M74 -72 q2 14 8 8 q4 10 10 -8', YEL, 4) + xhatch(100, -58, 7, 5, 16) + p(blob(84, -96, 20, 10, 7, 0.3), LIL, 2.4) + p(blob(100, -116, 14, 8, 7, 0.3), LIL, 2.4));
  s += at(1180, 640, 2.7, p('M0 0 L68 -66 Q78 -72 90 -66 L166 0Z', MID, 3) + cl('M70 -64 q2 12 8 7 q4 9 10 -7', YEL, 4) + xhatch(96, -52, 7, 5, 16) + p(blob(80, -86, 18, 9, 7, 0.3), LIL, 2.4));
  // the big sleepy one in the middle
  s += cloud(800, 96, 100, 40, LIL) + cloud(900, 150, 70, 30, LIL) + cloud(706, 160, 64, 28, LIL);
  s += at(800, 640, 3.4,
    p('M-136 0 Q-92 -42 -54 -106 Q-48 -116 -34 -112 L-22 -118 L-6 -110 L10 -119 L26 -112 Q40 -116 48 -104 Q88 -40 136 0Z', PINK, 3.6) +
    p('M-48 -110 Q-44 -96 -48 -84 Q-49 -76 -43 -77 Q-38 -79 -39 -88 Q-36 -98 -22 -102 Q-12 -90 -14 -72 Q-14 -63 -7 -64 Q0 -66 -2 -76 Q0 -92 14 -102 Q26 -94 29 -84 Q31 -78 36 -80 Q40 -86 42 -106 L26 -112 L10 -119 L-6 -110 L-22 -118 L-34 -112Z', YEL, 2.6) +
    hatch(52, -80, 5, 4, 14, 62, 1.3) + hatch(66, -62, 5, 4, 14, 62, 1.3) + hatch(80, -44, 5, 4, 14, 62, 1.3) + hatch(94, -26, 5, 4, 12, 62, 1.3) +
    snooze(-22, -47, 7, 2.6) + snooze(15, -49, 6, 2.6) + grin(-19, -31, 13, -33, 5, 2.6) + blush(-38, -35, 6, 3.6, PAPER, 0.5) + blush(31, -37, 6, 3.6, PAPER, 0.5) +
    e(-60, -132, 3, 3, YEL, 1.6) + e(64, -136, 3.4, 3.4, YEL, 1.6) + e(-48, -148, 2.4, 2.4, YEL, 1.6) + e(54, -112, 2.6, 2.6, YEL, 1.6) + e(-74, -114, 2.2, 2.2, YEL, 1.6));
  // a long-neck saying hello far away
  s += at(300, 640, 2.8,
    p('M0 0 Q-4 -24 16 -26 Q34 -28 40 -44 Q44 -66 38 -80 Q44 -92 56 -86 Q60 -64 54 -40 Q56 -24 70 -18 Q90 -14 96 0Z', SKY, 3) +
    eye(46, -82, 3.4, 3.6, 1, 0, 1.6) + ln('M48 -75 q4 2 7 -2', 1.3) + ln('M22 -16 q4 -3 8 0 M38 -20 q4 -3 8 0 M44 -46 q3 -2 6 0', 1.3) + hatch(62, -14, 5, 4, 8, 70, 1.2));
  s += p('M-40 612 Q380 590 800 604 Q1240 590 1640 612 V960 H-40Z', PUR, 8);
  [[100, 660, 62, 3], [520, 650, 54, 2.4], [1090, 652, 56, 2.5], [1420, 664, 64, 3.1], [1580, 650, 50, 2.6]].forEach((t) => { s += at(t[0], t[1], t[3], palm(t[2])); });
  s += at(1240, 648, 3, cl('M0 0 q4 -18 10 0 M12 0 q4 -22 10 0 M24 0 q4 -18 10 0', INK, 6) + cl('M0 0 q4 -18 10 0 M12 0 q4 -22 10 0 M24 0 q4 -18 10 0', PAPER, 2.6));
  [[640, 640], [684, 648], [220, 642]].forEach((q) => { s += at(q[0], q[1], 3, e(0, 0, 6, 7.5, PAPER, 2.2) + dot(-2, -2, 1.4, PINK) + dot(2, 2, 1.2, PINK)); });
  s += at(940, 650, 2, bone(-14)) + at(400, 760, 2.4, bone(18)) + at(1300, 800, 2.2, bone(-8)) + at(820, 850, 2, bone(30));
  s += tuft(22, 640, 880, INK, 4);
  return s;
}

// ================================================================ witch's kitchen (night, indoors)
function kitchen() {
  seed(57);
  let s = sky(MID), stripes = '', stars = '';
  for (let x = 40; x < 1600; x += 104) stripes += `M${x} -20 Q${x + 10} 300 ${x - 4} 620`;
  s += ln(stripes, 6, PUR);
  for (let i = 0; i < 36; i++) { const x = 30 + rnd() * 1540, y = 20 + rnd() * 560; stars += starPath(x, y, 9, 4, rnd() * 72); }
  s += `<path d="${stars}" fill="${LIL}" opacity=".5"/>`;
  // crooked round window with a moon
  s += e(400, 310, 150, 146, TAN, 8) + e(400, 310, 122, 118, VIO, 7) +
    p('M440 232 Q372 250 372 316 Q374 380 444 394 Q404 372 402 314 Q402 258 440 232Z', YEL, 6) +
    ln('M316 262 h18 M325 253 v18 M470 330 h16 M478 322 v16 M330 370 h14 M337 363 v14 M480 258 h12 M486 252 v12', 4, PAPER) +
    ln('M400 192 Q406 310 398 428 M278 314 Q400 304 522 312', 9) + hatch(300, 420, 8, 12, 22, 70, 3);
  // brick oven with a cosy fire and a kettle
  s += p('M610 650 L604 420 Q612 318 780 310 Q950 316 958 420 L952 650Z', PUR, 8) +
    ln('M606 470 h70 M884 470 h72 M608 540 h62 M890 540 h64 M640 420 v50 M920 420 v50 M630 540 v-70 M700 356 l14 42 M860 356 l-14 42 M780 312 v44 M640 600 h-32 M920 600 h34', 4) +
    p('M676 650 L672 470 Q680 392 780 388 Q880 392 888 470 L884 650Z', INK, 4) +
    p('M700 650 Q690 580 730 560 Q726 600 754 590 Q744 530 786 490 Q790 550 820 560 Q824 520 846 530 Q870 590 858 650Z', TAN, 6) +
    p('M736 650 Q732 610 762 596 Q764 620 782 604 Q790 570 800 590 Q826 610 820 650Z', YEL, 5) +
    at(780, 470, 3, p('M-16 0 Q-20 -22 0 -24 Q20 -22 16 0Z', LIL, 3) + ln('M-10 -22 Q0 -40 10 -22', 2.6) + p('M16 -12 l12 -8 l2 5 l-12 9Z', LIL, 2.4) + ln('M30 -24 q4 -6 0 -12 M36 -22 q5 -7 1 -14', 1.5)) +
    at(780, 310, 3, p('M-66 -4 h132 v-9 h-132Z', TAN, 3) + g('translate(-38 -13) scale(.7)', bottle(1, MINT)) + g('translate(34 -13) scale(.7)', shroom(11, 10, PINK)) + g('translate(0 -13) scale(.6)', bottle(2, PINK)));
  // shelves of potions
  const shelf = (x, y, w) => p(`M${x} ${y} h${w} l-6 22 h${-w + 12}Z`, TAN, 7) + ln(`M${x + 40} ${y + 22} l10 40 M${x + w - 40} ${y + 22} l-10 40`, 8) + hatch(x + w * 0.6, y + 4, 8, 10, 12, 70, 2.6);
  s += shelf(980, 262, 450) + shelf(1040, 452, 440);
  [[1026, 0, PINK], [1096, 3, MINT], [1186, 2, SKY], [1256, 1, YEL], [1330, 0, MINT], [1392, 2, PINK]].forEach((b) => { s += at(b[0], 260, 2.9, bottle(b[1], b[2])); });
  [[1090, 1, SKY], [1166, 2, YEL], [1240, 3, LIL], [1414, 0, PINK]].forEach((b) => { s += at(b[0], 450, 2.9, bottle(b[1], b[2])); });
  s += at(1330, 450, 3.2, shroom(12, 10, TAN)) +
    at(990, 604, 3, p('M-8 0 h16 v-26 h-16Z', PAPER, 3) + ln('M0 -26 v-6', 2) + p('M0 -32 q-6 -8 0 -16 q6 8 0 16Z', YEL, 2) + p('M-12 0 h24 v5 h-24Z', TAN, 2.4)) +
    `<circle cx="990" cy="484" r="44" fill="${YEL}" opacity=".2"/>`;
  // broom, hanging herbs and a small friendly spider
  s += ln('M150 648 L236 150', 15) + ln('M150 648 L236 150', 7, TAN) +
    at(150, 648, 3, g('rotate(10)', p('M-14 0 L-10 -40 L10 -40 L16 0 L10 -4 L6 2 L0 -4 L-6 2 L-10 -3Z', YEL, 3) + ln('M-5 -36 l-2 30 M2 -36 l0 30 M8 -36 l2 28', 1.3) + p('M-11 -44 h22 v6 h-22Z', PINK, 2.4)));
  s += ln('M560 -10 Q820 70 1010 -10', 6);
  [[640, 22, MINT], [720, 36, PINK], [800, 40, MINT], [880, 34, YEL], [950, 18, MINT]].forEach((h, i) => {
    s += at(h[0], h[1], 3, ln('M0 0 v10', 2) + (i % 2 ? p('M-7 10 Q-9 26 0 30 Q9 26 7 10Z', h[2], 2.4) + ln('M-3 14 v10 M2 14 v11', 1.2) : p('M0 10 q-10 6 -8 20 q8 -2 8 -12 q0 10 8 12 q2 -14 -8 -20Z', h[2], 2.4)));
  });
  s += ln('M1600 0 L1440 0 M1600 0 L1470 80 M1600 0 L1540 150 M1600 0 L1600 170 M1490 0 Q1500 50 1516 62 Q1560 110 1600 110 M1540 0 Q1546 26 1556 34 Q1580 56 1600 58', 3.4, PAPER) +
    ln('M1500 60 V190', 3, PAPER) + at(1500, 204, 3, ln('M-6 -2 l-7 -5 M-6 2 l-8 3 M6 -2 l7 -5 M6 2 l8 3', 1.6) + e(0, 0, 7, 6.5, PINK, 2.4) + dot(-2.4, -1, 1.3) + dot(2.6, -1.4, 1.3) + ln('M-2.6 2.4 q2.8 2.4 5.6 0', 1.2));
  // skirting board; the stage floor meets it at y = 640
  s += `<rect x="-60" y="606" width="1720" height="40" fill="${VIO}" stroke="${INK}" stroke-width="7"/>`;
  s += `<rect x="-60" y="644" width="1720" height="330" fill="${PUR}" stroke="${INK}" stroke-width="7"/>`;
  let planks = '';
  for (let i = 1; i < 16; i++) { const x = i * 100, xb = 800 + (x - 800) * 1.7; planks += `M${x} 646L${f1(xb)} 920`; }
  s += ln(planks, 5);
  return s;
}

// ================================================================ giant-mushroom cave (night)
function cave() {
  seed(73);
  let s = sky(VIO);
  s += p(blob(380, 330, 330, 250, 10, 0.3), MID, 8) + p(blob(1180, 310, 360, 260, 10, 0.3), MID, 8) + p(blob(800, 420, 220, 170, 9, 0.3), PUR, 7);
  let sp = '';
  for (let i = 0; i < 60; i++) { const x = rnd() * 1600, y = 40 + rnd() * 520; sp += `M${f1(x)} ${f1(y)}h.1`; }
  s += `<path d="${sp}" fill="none" stroke="${MINT}" stroke-width="9" stroke-linecap="round" opacity=".8"/>`;
  // rounded stalactites
  [[60, 150, 60], [210, 250, 80], [390, 120, 54], [560, 200, 70], [720, 90, 46], [900, 170, 66], [1080, 110, 52], [1240, 230, 78], [1400, 140, 60], [1540, 210, 70]].forEach((t) => {
    s += p(`M${t[0] - t[2]} -30 Q${t[0] - t[2] * 0.45} ${f1(t[1] * 0.5)} ${t[0] - 20} ${t[1] - 22} Q${t[0]} ${t[1] + 14} ${t[0] + 20} ${t[1] - 22} Q${t[0] + t[2] * 0.4} ${f1(t[1] * 0.5)} ${t[0] + t[2]} -30Z`, PUR, 7) +
      at(t[0], t[1] * 0.45, 2.6, hatch(0, 0, 3, 4, 10, 80, 1.2));
  });
  // glows behind the giants
  [[310, 300, 250], [1250, 280, 270], [800, 400, 160]].forEach((q) => { s += `<circle cx="${q[0]}" cy="${q[1]}" r="${q[2]}" fill="${YEL}" opacity=".13"/>`; });
  // giant mushrooms at the back
  s += at(310, 660, 4.4, shroom(52, 70, PINK)) + at(1250, 664, 4.8, shroom(50, 72, SKY)) + at(800, 650, 3.4, shroom(40, 52, YEL, 1));
  s += at(590, 652, 3, shroom(26, 46, TAN)) + at(1030, 650, 2.8, shroom(24, 40, PINK)) + at(80, 660, 3.2, shroom(26, 34, MINT)) + at(1530, 660, 3.2, shroom(28, 36, TAN));
  // friendly eyes in the dark
  s += e(1010, 300, 36, 26, INK, 2) + peek(990, 302, 3) + e(180, 420, 30, 22, INK, 2) + peek(164, 422, 2.6) + e(1490, 430, 28, 20, INK, 2) + peek(1476, 432, 2.4);
  // crystals
  const crystal = (c) => p('M-10 0 L-14 -26 L-6 -40 L4 -28 L2 0Z', c, 2.6) + p('M4 0 L8 -22 L16 -30 L22 -18 L18 0Z', c, 2.6) + ln('M-6 -40 L-5 -2 M16 -30 L13 -2', 1.2);
  s += at(470, 652, 3, crystal(SKY)) + at(1410, 656, 3.2, crystal(MINT)) + at(920, 650, 2.2, crystal(LIL));
  s += p('M-40 618 Q200 590 420 612 Q640 596 800 612 Q1000 592 1200 610 Q1420 592 1640 616 V960 H-40Z', MID, 8);
  [[220, 650, 2.2, YEL], [690, 646, 1.8, PINK], [1140, 650, 2.2, MINT], [1340, 644, 1.7, YEL], [410, 642, 1.5, SKY]].forEach((m) => { s += at(m[0], m[1], m[2], shroom(13, 12, m[3])); });
  let peb = '';
  for (let i = 0; i < 26; i++) { const x = rnd() * 1600, y = 690 + rnd() * 190; peb += e(f1(x), f1(y), f1(10 + rnd() * 12), f1(6 + rnd() * 6), PUR, 4); }
  s += peb;
  return s;
}

export const SCENES = [
  { id: 'forest', night: false, draw: forest },
  { id: 'swamp', night: true, draw: swamp },
  { id: 'volcano', night: false, draw: volcano },
  { id: 'kitchen', night: true, draw: kitchen },
  { id: 'cave', night: true, draw: cave },
];
