// From what a fighter is doing (js/game/bout.js) to the numbers of his body: strings of key poses (poses.js) with in-betweens.
// A move's keys are timed inside its three parts, so that a hurried wind-up is the same wind-up, faster:
//   w 0..1 of the wind-up, a 0..1 of the time it can hit, r 0..1 of the recovery.
// Ways to get to a key: '' smooth, 'o' fast then slow (a blow), 'i' slow then fast, 'b' overshoots and settles, 'h' at once.
import { POSES, NUM, IX } from './poses.js';
import { MOVES, RULES } from '../core/catalog.js';
const S = Math.sin, PI = Math.PI, clamp = (v, a, b) => (v < a ? a : v > b ? b : v), D = PI / 180;
const EASE = { '': (u) => u * u * (3 - 2 * u), o: (u) => 1 - (1 - u) ** 3, i: (u) => u * u * u, b: (u) => { const c = 1.9; return 1 + (c + 1) * (u - 1) ** 3 + c * (u - 1) ** 2; }, h: () => 1, l: (u) => u };

/* [part, when, pose, way] */
const FLING = [
  [['w', 0.62, 'flingBack', 'o'], ['w', 0.8, 'flingBack'], ['a', 0.05, 'flingHit', 'i'], ['a', 1, 'flingHit'], ['r', 0.4, 'flingOut', 'o'], ['r', 1, 'stand']],
  [['w', 0.62, 'fling2Back', 'o'], ['w', 0.8, 'fling2Back'], ['a', 0.05, 'fling2Hit', 'i'], ['a', 1, 'fling2Hit'], ['r', 0.4, 'fling2Out', 'o'], ['r', 1, 'stand']],
  [['w', 0.66, 'fling3Back', 'o'], ['w', 0.84, 'fling3Back'], ['a', 0.05, 'fling3Hit', 'i'], ['a', 1, 'fling3Hit'], ['r', 0.35, 'fling3Out', 'o'], ['r', 1, 'stand']]];
const LOW = [
  [['w', 0.62, 'lowBack', 'o'], ['w', 0.8, 'lowBack'], ['a', 0.05, 'lowHit', 'i'], ['a', 1, 'lowHit'], ['r', 0.45, 'lowOut', 'o'], ['r', 1, 'crouch']],
  [['w', 0.62, 'low2Back', 'o'], ['w', 0.8, 'low2Back'], ['a', 0.05, 'low2Hit', 'i'], ['a', 1, 'low2Hit'], ['r', 0.5, 'crouch', 'o'], ['r', 1, 'crouch']],
  [['w', 0.66, 'low3Back', 'o'], ['w', 0.84, 'low3Back'], ['a', 0.05, 'low3Hit', 'i'], ['a', 1, 'low3Hit'], ['r', 0.5, 'lowOut', 'o'], ['r', 1, 'stand']]];
export const TRACKS = {
  smear: [['w', 0.6, 'smearBack', 'o'], ['w', 0.82, 'smearBack'], ['a', 0.05, 'smearHit', 'i'], ['a', 1, 'smearRub'], ['r', 0.3, 'smearRub'], ['r', 0.7, 'smearOut', 'b'], ['r', 1, 'stand']],
  blast: [['w', 0.16, 'gulp', 'o'], ['w', 0.30, 'spin', ''], ['w', 0.46, 'bend', 'b'], ['w', 0.86, 'strain', ''], ['w', 0.95, 'strain'], ['a', 0.10, 'fire', 'i'], ['a', 0.45, 'fire'], ['a', 1, 'fire2'], ['r', 0.22, 'fire2'], ['r', 0.5, 'ahh', ''], ['r', 0.7, 'ahh'], ['r', 0.86, 'spin'], ['r', 1, 'stand']],
  lob: [['w', 0.38, 'lobScoop', 'o'], ['w', 0.80, 'lobDeep', ''], ['w', 0.92, 'lobDeep'], ['a', 0.2, 'lobThrow', 'i'], ['a', 1, 'lobThrow'], ['r', 0.2, 'lobThrow'], ['r', 0.6, 'lobWatch', 'b'], ['r', 1, 'stand']],
  skid: [['w', 0.7, 'skidBack', 'o'], ['w', 0.86, 'skidBack'], ['a', 0.16, 'skid', 'i'], ['a', 0.9, 'skid'], ['r', 0.2, 'skidEnd', 'b'], ['r', 0.6, 'skidEnd'], ['r', 0.84, 'getUp'], ['r', 1, 'stand']],
  grab: [['w', 0.7, 'grabOpen', 'o'], ['w', 0.88, 'grabOpen'], ['a', 0.3, 'grabShut', 'i'], ['a', 1, 'grabShut'], ['r', 0.3, 'grabMiss', 'b'], ['r', 0.6, 'grabMiss'], ['r', 1, 'stand']],
  shake: [['w', 0.7, 'shiver', 'o'], ['w', 1, 'shiver'], ['a', 0.12, 'whirl', 'i'], ['a', 0.9, 'whirl'], ['r', 0.3, 'woozy', 'b'], ['r', 0.7, 'woozy'], ['r', 1, 'stand']],
  brown: [['w', 0.12, 'uhoh', 'b'], ['w', 0.20, 'uhoh'], ['w', 0.36, 'brew', ''], ['w', 0.48, 'brew'], ['w', 0.56, 'spin', ''], ['w', 0.66, 'bend', 'b'], ['w', 0.90, 'load', ''], ['w', 0.96, 'load'], ['a', 0.04, 'hose', 'i'], ['a', 0.92, 'hose'], ['a', 1, 'fire2'], ['r', 0.2, 'ahh', ''], ['r', 0.4, 'spin'], ['r', 0.56, 'empty', 'b'], ['r', 0.84, 'empty'], ['r', 1, 'stand']],
  gey: [['w', 0.7, 'geyBack', 'o'], ['w', 0.86, 'geyBack'], ['a', 0.14, 'gey', 'i'], ['a', 1, 'gey'], ['r', 0.24, 'geyOut', ''], ['r', 0.5, 'geyOut'], ['r', 0.8, 'crouch'], ['r', 1, 'stand']],
  dry: [['w', 0.45, 'spin', 'o'], ['w', 0.9, 'bend', 'b'], ['a', 0.5, 'fizzle', 'o'], ['r', 0.5, 'fizzle'], ['r', 1, 'stand']],
  mail: [['w', 0.6, 'mailBack', 'o'], ['w', 0.84, 'mailBack'], ['a', 0.1, 'mailHit', 'i'], ['a', 1, 'mailHit'], ['r', 0.6, 'mailOut', 'o'], ['r', 1, 'drop']],
  dust: [['w', 0.7, 'dustAim', 'o'], ['w', 0.9, 'dustAim'], ['a', 0.12, 'dustGo', 'o'], ['a', 1, 'dustGo'], ['r', 1, 'drop']],
  bomb: [['w', 0.5, 'bombTuck', 'o'], ['w', 0.88, 'bombTuck'], ['a', 0.16, 'bombDrop', 'i'], ['a', 1, 'bombDrop'], ['r', 0.6, 'hopUp', 'o'], ['r', 1, 'drop']],
  spin: [['w', 0.8, 'twirlIn', 'o'], ['a', 0.12, 'twirl', 'i'], ['a', 0.9, 'twirl'], ['r', 1, 'drop']],
  jet: [['w', 0.7, 'jetAim', 'o'], ['w', 0.9, 'jetAim'], ['a', 0.12, 'jetFire', 'i'], ['a', 1, 'jetFire'], ['r', 1, 'tuck']],
  hat: [['w', 0.8, 'hatReach', 'o'], ['a', 1, 'hatReach'], ['r', 1, 'drop']],
};
/* Everything that is not a move: seconds. */
const STATE = {
  rub: [[0, 'grabShut', 'h'], [0.16, 'rubLift', 'o'], [0.30, 'rubLift'], [0.44, 'rubDown', 'i'], [1.06, 'rubDown'], [1.20, 'dust', 'b'], [1.34, 'dust'], [1.42, 'stand']],
  rubbed: [[0, 'reel', 'h'], [0.18, 'noseUp', 'o'], [0.30, 'noseUp'], [0.44, 'noseDown', 'i'], [1.10, 'noseDown'], [1.42, 'prone', '']],
  sit: [[0, 'grabShut', 'h'], [0.16, 'rubDown', 'o'], [0.36, 'swingUp', ''], [0.52, 'swingDown', 'i'], [0.58, 'hopUp', ''], [0.64, 'hopUp'], [0.70, 'seatDown', 'i'], [0.80, 'seat', 'b'], [0.92, 'hopUp', ''], [1.02, 'seatDown', 'i'], [1.12, 'seat', 'b'], [1.30, 'seat'], [1.50, 'stand']],
  satOn: [[0, 'reel', 'h'], [0.16, 'gut', 'o'], [0.36, 'swung', ''], [0.54, 'flat', 'i'], [0.66, 'flat'], [0.70, 'satOn', 'i'], [0.84, 'flat', ''], [0.98, 'flat'], [1.02, 'satOn', 'i'], [1.30, 'flat', '']],
  hat: [[0, 'hatReach', 'h'], [0.14, 'hatReach'], [0.24, 'hatDown', 'i'], [0.36, 'hatSit', 'b'], [0.48, 'hatSit'], [0.58, 'hatDown', 'i'], [0.70, 'hatSit', 'b'], [0.82, 'hatSit'], [0.92, 'hatDown', 'i'], [1.04, 'hatSit', 'b'], [1.2, 'hopUp']],
  hatted: [[0, 'shins', 'h'], [0.16, 'hatted', ''], [0.24, 'hattedLow', 'i'], [0.40, 'hatted', 'b'], [0.50, 'hatted'], [0.58, 'hattedLow', 'i'], [0.74, 'hatted', 'b'], [0.84, 'hatted'], [0.92, 'hattedLow', 'i'], [1.2, 'hatted', 'b']],
  squat: [[0, 'stand', 'h'], [0.06, 'squat', 'o'], [0.1, 'squat']], land: [[0, 'landed', 'h'], [0.35, 'landed'], [1, 'stand', '']], landBad: [[0, 'landed', 'h'], [0.30, 'landed'], [0.55, 'woozy', ''], [0.8, 'woozy'], [1, 'stand', '']], landBum: [[0, 'bombSplat', 'h'], [0.18, 'bombSplat'], [0.36, 'bombOw', 'b'], [0.72, 'bombOw'], [0.88, 'getUp', ''], [1, 'stand', '']],
  hitHigh: [[0, 'snap', 'h'], [0.07, 'snap'], [0.20, 'reel', ''], [0.30, 'reel'], [0.42, 'stand', '']], hitLow: [[0, 'shins', 'h'], [0.08, 'shins'], [0.20, 'reel', ''], [0.42, 'stand', '']], hitGut: [[0, 'gut', 'h'], [0.10, 'gut'], [0.24, 'reel', ''], [0.5, 'stand', '']],
  hitFace: [[0, 'faceful', 'h'], [0.10, 'snap', ''], [0.22, 'reel', ''], [0.32, 'wipe', ''], [0.5, 'wipe'], [0.6, 'stand', '']], hitTop: [[0, 'bonked', 'h'], [0.12, 'bonked'], [0.28, 'woozy', 'b'], [0.46, 'woozy'], [0.6, 'stand', '']],
  hosed: [[0, 'gut', 'h'], [0.1, 'snap', '']],
  fall: [[0, 'gut', 'h'], [0.06, 'gut'], [0.22, 'flung', 'o'], [0.40, 'flung'], [0.60, 'splatDown', 'i'], [0.7, 'splatDown']], trip: [[0, 'shins', 'h'], [0.06, 'shins'], [0.26, 'flung', 'o'], [0.42, 'flung'], [0.60, 'splatDown', 'i'], [0.7, 'splatDown']],
  down: [[0, 'splatDown', 'h'], [0.14, 'flat', 'b'], [9, 'flat']], prone: [[0, 'prone', 'h'], [9, 'prone']], rise: [[0, 'flat', 'h'], [0.22, 'sitUp', 'b'], [0.27, 'sitUp'], [0.35, 'getUp', ''], [0.42, 'stand', '']], broken: [[0, 'snap', 'h'], [0.12, 'limp', ''], [0.8, 'limp'], [1.0, 'stand', '']],
  intro: [[0, 'cheer', 'h'], [0.35, 'cheer'], [0.6, 'ready', 'b'], [1.3, 'ready'], [1.5, 'stand', '']], win: [[0, 'stand', 'h'], [0.25, 'cheer', 'b'], [1.5, 'cheer'], [1.8, 'spin', ''], [2.0, 'wag', 'b'], [60, 'wag']], lose: [[0, 'limp', 'h'], [0.5, 'limp'], [0.9, 'sulk', 'b'], [60, 'sulk']], covered: [[0, 'snap', 'h'], [0.15, 'limp', ''], [0.7, 'limp'], [1.1, 'heap', 'b'], [60, 'heap']],
  swat: [[0, 'block', 'h'], [0.05, 'swat', 'i'], [0.26, 'swat'], [0.40, 'stand', '']],
  block: [[0, 'jolt', 'h'], [0.05, 'jolt'], [0.2, 'block', '']], blockLow: [[0, 'joltLow', 'h'], [0.05, 'joltLow'], [0.2, 'blockLow', '']],
};

const V = new Float32Array(NUM.length), OUT = { v: V, eyes: 'open', mouth: 'smile', trunk: 'rest', sweat: 0, shake: 0, steam: false, flies: false, legFront: false, snap: 40 };
const FK = ['eyes', 'mouth', 'trunk', 'sweat', 'shake', 'steam', 'flies', 'legFront'];
function mix(a, b, e, faceAt = 0.4) { const A = POSES[a], B = POSES[b]; for (let i = 0; i < V.length; i++) V[i] = A.v[i] + (B.v[i] - A.v[i]) * e; const F = (e > faceAt ? B : A).face; for (const k of FK) OUT[k] = F[k]; }
/** a string of keys stretched to last `dur` seconds; its first tenth of a second (the blow itself) keeps its own speed */
const stretch = (keys, t, dur) => { const len = keys.at(-1)[0], k = 0.1; return t < k || dur <= len ? t : k + (t - k) * (len - k) / (dur - k); };
function play(keys, t, from = 'stand') {
  let t0 = 0, a = from; for (const [t1, b, way] of keys) { if (t < t1) { mix(a, b, EASE[way || ''](clamp((t - t0) / (t1 - t0 || 1), 0, 1))); return; } t0 = t1; a = b; } mix(a, a, 1);
}
/** a move's keys -> seconds, for a fighter whose wind-up, hit and recovery last this long */
const timed = new Map();
function seconds(keys, w, a, r, tag) { const id = tag + '|' + w + '|' + a + '|' + r.toFixed(2); let k = timed.get(id); if (!k) { k = keys.map(([p, u, pose, way]) => [p === 'w' ? u * w : p === 'a' ? w + u * a : w + a + u * r, pose, way]); if (timed.size > 200) timed.clear(); timed.set(id, k); } return k; }
export const trackOf = (f) => (f.move === 'fling' ? FLING[Math.min(2, Math.max(0, f.string - 1))] : f.move === 'low' ? LOW[Math.min(2, Math.max(0, f.string - 1))] : TRACKS[f.move]);

const wob = (i, d) => { V[i] += d; };
/** worn out: some of the way to hanging there like a wet towel */
const SAG = ['py', 'hx', 'hy', 'ha', 'nhy', 'fhy', 'ear'].map((k) => IX[k]), sag = (k) => { const L = POSES.limp.v; for (const i of SAG) V[i] += (L[i] - V[i]) * k; };
/** The body of fighter f (from the bout) at clock T (which keeps running while the world holds its breath). */
export function rigOf(f, T) {
  const st = f.state, t = f.t; OUT.snap = 34; OUT.tail = 3; const q = f.i * 1.7;
  if (st === 'move') {
    const m = f.move, first = f.chained ? (m === 'low' ? 'crouch' : 'stand') : m === 'low' || m === 'skid' ? 'crouch' : 'stand', first2 = MOVES[m].aloft ? 'tuck' : first; play(seconds(trackOf(f), f.wind, f.act, f.rec, m + f.string), t, first2); OUT.snap = 75; if (f.phase === 'rec' && f.wasBlocked) { OUT.eyes = 'wide'; OUT.mouth = 'wobble'; OUT.sweat = 1.2; wob(IX.hx, S(T * 22) * 0.02); } else if (f.tired && f.phase !== 'act') { OUT.eyes = 'wince'; OUT.mouth = f.phase === 'rec' && f.tired > 1 ? 'tongue' : 'wobble'; OUT.sweat = 0.5 + 0.35 * f.tired; if (f.phase === 'rec') sag(0.14 * f.tired * S(clamp((t - f.wind - f.act) / f.rec, 0, 1) * PI)); }      // it was blocked: he is stuck, and knows it. Or he has done it too often
    const u = f.phase === 'wind' ? t / f.wind : f.phase === 'act' ? (t - f.wind) / f.act : 0;
    if (m === 'blast' && f.phase === 'wind' && u > 0.42) { const k = clamp((u - 0.42) * 3, 0, 1); wob(IX.cheek, S(T * 46) * 0.13 * k); wob(IX.px, S(T * 23) * 0.025 * k); wob(IX.yr, S(T * 23) * 9 * D * k); OUT.tail = 14; }
    if (m === 'brown' && f.phase === 'wind') { if (u > 0.2 && u < 0.5) { wob(IX.fat, S(T * 30) * 0.05); wob(IX.nfy, Math.max(0, S(T * 26)) * 0.06); wob(IX.ffy, Math.max(0, -S(T * 26)) * 0.06); wob(IX.hx, S(T * 26) * 0.04); } if (u > 0.62) { const k = clamp((u - 0.62) * 4, 0, 1); wob(IX.cheek, S(T * 40) * 0.20 * k); wob(IX.yr, S(T * 20) * 16 * D * k); wob(IX.px, S(T * 20) * 0.05 * k); } }
    if ((m === 'brown' || m === 'blast') && f.phase === 'act') { const k = m === 'brown' ? 1 : 0.6; wob(IX.cheek, S(T * 75) * 0.13 * k); wob(IX.px, S(T * 61) * 0.03 * k); wob(IX.hy, S(T * 53) * 0.03 * k); if (m === 'brown') { wob(IX.nhx, S(T * 34) * 0.05); wob(IX.fhy, Math.abs(S(T * 34 + 2)) * 0.10); } }
    if (m === 'shake' && f.phase === 'act') { const a = S(T * 34), b = S(T * 34 - 0.9), c = S(T * 34 - 1.8), k = Math.min(1, u * 6) * Math.min(1, (1 - u) * 5); wob(IX.yh, a * 74 * D * k); wob(IX.yb, b * 60 * D * k); wob(IX.yr, c * 56 * D * k); wob(IX.hx, a * 0.07 * k); wob(IX.nhx, b * 0.30 * k); wob(IX.fhx, b * 0.30 * k); wob(IX.nhy, c * 0.14 * k); wob(IX.fhy, -c * 0.14 * k); wob(IX.ear, a * 1.0 * k); wob(IX.fat, Math.abs(b) * 0.10 * k); }
    if (m === 'spin' && f.phase === 'act') { const a = S(T * 30), c = S(T * 30 - 0.7), k = Math.min(1, u * 5); wob(IX.yh, a * 100 * D * k); wob(IX.yb, c * 100 * D * k); wob(IX.yr, c * 96 * D * k); wob(IX.nhy, a * 0.18 * k); wob(IX.fhy, -a * 0.18 * k); wob(IX.nhx, c * 0.3 * k); wob(IX.fhx, c * 0.3 * k); wob(IX.nfy, a * 0.10); wob(IX.ffy, -a * 0.10); }
    if ((m === 'gey' || m === 'jet' || m === 'dust') && f.phase === 'act') { wob(IX.cheek, S(T * 75) * 0.12); wob(IX.px, S(T * 61) * 0.02); if (m !== 'gey') { wob(IX.nfx, S(T * 38) * 0.06); wob(IX.ffx, S(T * 38 + 2) * 0.06); } else { wob(IX.nfy, Math.max(0, S(T * 34)) * 0.10); wob(IX.ffy, Math.max(0, -S(T * 34)) * 0.10); } }
    if (m === 'bomb' && f.phase === 'act') { wob(IX.nhx, S(T * 40) * 0.08); wob(IX.fhx, S(T * 40 + 1) * 0.08); wob(IX.cheek, S(T * 60) * 0.08); }
    if (m === 'skid' && f.phase === 'act' && u > 0.2) { wob(IX.nfy, S(T * 40) * 0.04); wob(IX.ffy, S(T * 40 + 2) * 0.05); wob(IX.nhy, S(T * 26) * 0.10); wob(IX.fhy, S(T * 26 + 1) * 0.10); }
    return OUT;
  }
  if (f.swatT < 0.4 && (st === 'idle' || st === 'block' || st === 'walk' || st === 'crouch')) { play(STATE.swat, f.swatT); OUT.snap = 90; return OUT; }      // turned it aside
  switch (st) {
    case 'walk': {
      const fw = f.vx * f.facing >= 0, ph = f.x * f.facing * 0.062 + q, a = S(ph), b = S(ph + PI), up = (z) => Math.max(0, Math.cos(z)) * 0.13; mix('stand', 'stand', 1);
      V[IX.nfx] = a * 0.36 - 0.02; V[IX.nfy] = up(ph); V[IX.ffx] = b * 0.36 + 0.06; V[IX.ffy] = up(ph + PI); wob(IX.py, Math.abs(a) * 0.04 - 0.02); wob(IX.hy, Math.abs(b) * 0.035 - 0.015); wob(IX.px, 0); wob(IX.yr, a * 12 * D); wob(IX.yb, -a * 8 * D); wob(IX.hx, fw ? 0.06 : -0.10); wob(IX.cx, fw ? 0.05 : -0.05); wob(IX.nhx, -a * 0.10); wob(IX.fhx, a * 0.08); wob(IX.nhy, b * 0.03); wob(IX.ear, fw ? 0.25 : -0.2); OUT.eyes = fw ? 'angry' : 'open'; OUT.snap = 45; OUT.tail = 9; break; }
    case 'crouch': mix('crouch', 'crouch', 1); wob(IX.hy, S(T * 5 + q) * 0.012); break;
    case 'dash': mix(f.back ? 'leanBack' : 'lean', f.back ? 'leanBack' : 'lean', 1); OUT.snap = 60; break;
    case 'block': play(f.low ? STATE.blockLow : STATE.block, t); OUT.snap = 60; break;
    case 'squat': play(STATE.squat, t); OUT.snap = 80; break;
    case 'air': { const v = f.vy / RULES.jumpUp, up = v > 0; mix('tuck', up ? 'leap' : 'drop', clamp((up ? v : -v) * 1.6 - 0.15, 0, 1), 0.5); if (!up) { wob(IX.nhy, S(T * 34) * 0.06); wob(IX.fhy, S(T * 34 + 2) * 0.06); } if (f.spent && !f.landed) { OUT.eyes = 'wide'; OUT.mouth = 'wobble'; } OUT.snap = 32; break; }
    case 'land': { const bum = f.landOf === 'bomb' && !f.landed && f.bounced !== f.uid, k = bum ? STATE.landBum : f.dur > 0.3 ? STATE.landBad : STATE.land; play(k, t / f.dur); if (f.dur > 0.3) OUT.sweat = 1; OUT.snap = 60; break; }
    case 'hit': { const h = f.hitBy, go = (k) => play(k, h === 'brown' ? t : stretch(k, t, f.dur)); go(h === 'brown' ? STATE.hosed : h === 'smear' ? STATE.hitFace : h === 'lob' || h === 'mail' || h === 'dust' ? STATE.hitTop : h === 'low' || h === 'skid' ? STATE.hitLow : h === 'blast' || h === 'gey' || h === 'clash' || h === 'shake' ? STATE.hitGut : (f.hitN || 0) & 1 ? STATE.hitHigh : STATE.hitGut); OUT.snap = 90; if (h === 'brown') { wob(IX.hx, S(T * 50) * 0.06); wob(IX.nhy, S(T * 37) * 0.14); wob(IX.fhy, S(T * 41) * 0.14); OUT.shake = 2; OUT.eyes = 'squeeze'; OUT.mouth = 'yell'; } break; }
    case 'fall': play(f.hitLow ? STATE.trip : STATE.fall, t); { const k = clamp((t - 0.06) / 0.52, 0, 1); V[IX.oy] = Math.max(V[IX.oy] * 0, S(k * PI) * 0.42); } OUT.snap = 80; break;
    case 'down': { const face = f.hitBy === 'rub'; play(face ? STATE.prone : STATE.down, t); if (!face) V[IX.oy] = Math.max(0, S(clamp(t / 0.16, 0, 1) * PI)) * 0.06; OUT.snap = 60; break; }
    case 'rise': play(STATE.rise, t, 'flat'); if (f.hitBy === 'rub' && t < 0.12) mix('prone', 'getUp', t / 0.12); OUT.snap = 45; break;
    case 'broken': play(STATE.broken, t); wob(IX.hx, S(T * 6) * 0.10 * (t > 0.15)); wob(IX.nhx, S(T * 6 + 1) * 0.12); break;
    case 'grab': {
      play(f.throwKind === 'hat' ? STATE.hat : f.throwKind === 'sit' ? STATE.sit : STATE.rub, t); if (f.throwKind === 'hat') { if (t > 0.3) { wob(IX.yr, S(T * 15) * 16 * D); wob(IX.nfy, Math.max(0, S(T * 18)) * 0.10); wob(IX.ffy, Math.max(0, -S(T * 18)) * 0.10); wob(IX.nhy, S(T * 15) * 0.12); } } OUT.snap = 60;
      if (f.throwKind === 'rub' && t > 0.44 && t < 1.08) { const a = S(t * 21) * 0.13; wob(IX.nhx, a); wob(IX.fhx, a); wob(IX.hx, a * 0.5); wob(IX.cx, a * 0.5); wob(IX.nhy, Math.abs(a) * 0.3); } break; }
    case 'held': {
      play(f.throwKind === 'hat' ? STATE.hatted : f.throwKind === 'sit' ? STATE.satOn : STATE.rubbed, t); if (f.throwKind === 'hat') { wob(IX.hx, S(T * 15) * 0.05); wob(IX.nhx, S(T * 27) * 0.10); wob(IX.fhx, S(T * 24) * 0.10); wob(IX.nfy, Math.max(0, S(T * 20)) * 0.12); wob(IX.ffy, Math.max(0, -S(T * 20)) * 0.12); } OUT.snap = 60;
      if (f.throwKind === 'rub' && t > 0.44 && t < 1.12) { wob(IX.hx, -S(t * 21) * 0.10); wob(IX.nfy, Math.max(0, S(T * 24)) * 0.24); wob(IX.ffy, Math.max(0, -S(T * 24)) * 0.24); wob(IX.fhy, S(T * 30) * 0.12); wob(IX.nhx, S(T * 27) * 0.14); }
      if (f.throwKind === 'sit') { wob(IX.nhy, Math.abs(S(T * 26)) * 0.10); if (t > 0.6) wob(IX.nfy, Math.abs(S(T * 22)) * 0.12); } break; }
    case 'intro': play(STATE.intro, t); if (t < 0.6) { wob(IX.nhy, S(T * 16) * 0.08); wob(IX.fhy, -S(T * 16) * 0.08); wob(IX.oy, Math.abs(S(T * 9)) * 0.05); } break;
    case 'win': play(STATE.win, t); if (t > 0.25 && t < 1.7) { const a = S(T * 9); wob(IX.nhy, a * 0.14); wob(IX.fhy, -a * 0.14); V[IX.oy] += Math.abs(S(T * 9)) * 0.12; wob(IX.hx, a * 0.06); } if (t > 1.9) { const a = S(T * 11); wob(IX.px, a * 0.09); wob(IX.yr, a * 20 * D); wob(IX.cheek, S(T * 22) * 0.10); } OUT.tail = 14; break;
    case 'lose': play(STATE.lose, t); wob(IX.hy, S(T * 2) * 0.012); break;
    case 'covered': play(STATE.covered, t); wob(IX.hx, S(T * 3) * 0.03); V[IX.lx] = S(T * 4) * 1.4; break;
    default: if (f.blocking) { const p = f.low ? 'blockLow' : 'block'; mix(p, p, 1); OUT.eyes = 'open'; wob(IX.hx, S(T * 30) * 0.006 * (f.guard > 60 ? 3 : 0)); OUT.sweat = f.guard > 55 ? 1 : 0; OUT.shake = f.guard > 75 ? 0.8 : 0; OUT.snap = 60; } else { mix('stand', 'stand', 1); const b = S(T * 5.4 + q), c = S(T * 2.7 + q); wob(IX.py, b * 0.025); wob(IX.hy, b * 0.022 + 0.004); wob(IX.px, c * 0.03); wob(IX.hx, c * 0.02); wob(IX.nhy, S(T * 5.4 + q - 0.8) * 0.030); wob(IX.fhy, S(T * 5.4 + q - 1.2) * 0.030); wob(IX.nhx, c * 0.02); wob(IX.yr, c * 7 * D); wob(IX.ear, S(T * 2.1) * 0.05); OUT.lx = 0; } OUT.snap = f.blocking ? 60 : 26;
  }
  // the load: his belly rumbles while the last of it comes in, and once it is there his cheeks will not keep still
  if (f.load !== undefined && (st === 'idle' || st === 'walk' || st === 'crouch') && !f.blocking) { const L = f.load; if (L >= 1) { const k = Math.max(0, S(T * 3.6 + q)) ** 6; wob(IX.cheek, 0.22 + S(T * 38) * 0.14 * k); wob(IX.rump, 0.06); wob(IX.fat, S(T * 38) * 0.035 * k); } else if (L > 0.75) { const k = (L - 0.75) * 4; wob(IX.fat, 0.05 * k + S(T * 32) * 0.05 * k); wob(IX.cheek, S(T * 32) * 0.10 * k); } else wob(IX.cheek, -0.06); }
  // the last thing he did he has done too often: he pants
  if (f.weary && (st === 'idle' || st === 'walk') && !f.blocking) { const w = f.weary, p = S(T * 11 + q); sag(0.10 + 0.07 * w); wob(IX.hy, p * 0.012 * (1 + w * 0.5)); wob(IX.cx, p * 0.008 * w); wob(IX.fat, p * 0.016 * w); OUT.sweat = 0.4 + 0.3 * w; OUT.mouth = w > 1 ? 'tongue' : 'smallo'; if (w > 2) OUT.eyes = 'wince'; }
  if ((OUT.eyes === 'open' || OUT.eyes === 'angry') && (T * 0.31 + f.i * 0.37) % 1 < 0.035) OUT.eyes = 'blink';
  return OUT;
}
/** How long the whole of a move is, for the dev page. */
export const lengthOf = (id) => { const m = MOVES[id]; return m.wind + m.act + m.rec; };
