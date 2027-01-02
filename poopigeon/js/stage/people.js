// A person, put together out of their parts every picture: legs, coat, arms, head, face, hair, hat, what they carry, and every splat they have caught.
import { BODY, COATS, GEAR, HAIR, LEGS, SKIN, TUNE as T } from '../core/catalog.js';
import { feetY, heldX, heldY } from '../game/people.js';
import { pop } from './index.js';
const C = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, v && v.map((n) => n / 250)])), SK = SKIN.map((c) => c.map((n) => n / 250)), CO = C(COATS), HA = C(HAIR), LE = LEGS.map((c) => c.map((n) => n / 250 * 1.25));
const HATS = { yellow: 'hat', bowler: 'bowler', cap: 'cap', sun: 'sun', keeper: 'keeper', top: 'top', band: 'band', quiff: 'quiff', captain: 'captain', alpine: 'alpine', cheese: 'cheese', bobble: 'bobble', chef: 'chef', helmet: 'helmet', party: 'party' }, SHINE = { umbrella: [[0.95, 0.3, 0.5], [0.25, 0.62, 0.66], [0.98, 0.76, 0.24]], balloon: [[0.96, 0.24, 0.3], [0.98, 0.76, 0.2], [0.3, 0.62, 0.9]] };
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

/** front: 0 those at the back of the path (and at tables, benches, stalls), 1 those in front of them */
export function drawPeople(stage, run, pen, front, x0, x1) {
  const P = run.people, L = run.splats; let M = stage.people; if (!M) M = stage.people = { amp: new Float32Array(64), last: new Float32Array(64).fill(NaN), head: new Int16Array(64), next: new Int16Array(T.splats + 8), t: -1, dt: 0 };
  if (!front) {      // once a view: how fast everybody goes, and whose splats are whose
    const dt = run.state.time - M.t; for (let i = 0; i < P.length; i++) { M.head[i] = -1; if (dt > 0) { const v = Number.isFinite(M.last[i]) ? Math.abs(P[i].x - M.last[i]) / dt : 0; M.amp[i] += (clamp(v / 150, 0, 1.5) - M.amp[i]) * Math.min(1, dt * 12); M.last[i] = P[i].x; } } if (dt > 0) M.t = run.state.time;
    for (let i = 0; i < L.length; i++) { const w = L[i].who; if (w >= 0) { M.next[i] = M.head[w]; M.head[w] = i; } }
  }
  for (let lane = front ? 1 : -1; lane <= (front ? 2 : 0); lane++) for (const p of P) { if ((front ? p.lane !== lane : Math.floor(p.lane) !== lane) || p.x < x0 - 120 || p.x > x1 + 120) continue; one(stage, run, pen, p, M); }
}
/* How far somebody stands out: whoever the card means has a light under their feet, a yellow rim inside a dark one all the way round, and a strut of their own; the others a card
   could name are as they are; everybody else is paler, in quiet coats (js/game/people.js). */
const parts = []; let used = 0;
const keep = (s, x, y, sx, sy, a) => { let q = parts[used]; if (!q) q = parts[used] = { s: '', x: 0, y: 0, sx: 1, sy: 1, a: 0 }; used++; q.s = s; q.x = x; q.y = y; q.sx = sx; q.sy = sy; q.a = a; };
const SKIP = { steam: 1, splat: 1, smile: 1, flat: 1, oh: 1, mad: 1, yuck: 1 };
function one(stage, run, pen, p, M) {
  const it = stage.outlined(p); if (it) {
    const f = feetY(p), u = 0.5 + 0.5 * Math.sin(stage.clock * 5); pen.shape(2, p.x, f - 2, 104 + 8 * u, 26, 1, 0.92, 0.3, 0.85, 0.35); pen.shape(3, p.x, f - 2, 104 + 8 * u, 26, 0.13, 0.05, 0.12, 0.8, 0.07);
    used = 0; pen.ink = keep; person(stage, run, pen, p, M, true); pen.ink = null; const z = Math.pow(stage.cam.z, 0.5);
    for (const [c, r] of stage.rims) for (let i = 0; i < 8; i++) { const a = i * 0.7854, dx = Math.cos(a) * r / z, dy = Math.sin(a) * r / z; for (let j = 0; j < used; j++) { const q = parts[j]; if (!SKIP[q.s]) pen.flat(q.s, q.x, q.y, q.sx, q.sy, q.a, dx, dy, c); } }
  }
  pen.haze = p.mark || p.splats ? 0 : 0.17; person(stage, run, pen, p, M, it); pen.haze = 0;
}
/** somebody standing still, for the picture on the card (js/ui/portrait.js) */
export const drawOne = (stage, run, pen, p, M) => person(stage, run, pen, p, M, false);
function person(stage, run, pen, p, M, it) {
  const put = pen.put, shape = pen.ink ? () => {} : pen.shape;
  const d = p.d, t = stage.clock + p.i * 1.7, amp = M.amp[p.i], dance = p.doing === 'dance' && p.hit <= 0, hit = p.hit > 0, how = hit ? p.how : '', skin = SK[p.skin], coat = CO[p.coat], leg = LE[p.legs], hair = HA[p.hair], lady = p.kind === 'lady', bike = p.doing === 'cycle', sit = p.sit > 0;
  const f = feetY(p), hop = p.jump > 0 ? Math.sin(Math.PI * clamp(p.jump / 0.55, 0, 1)) * 24 : 0, w = Math.sin(p.ph), bob = (sit && !bike ? 0 : Math.abs(Math.cos(p.ph)) * 5 * Math.min(1, amp)) + (dance ? Math.abs(Math.sin(p.ph)) * 12 : 0) + hop + Math.sin(t * 2.1) * 0.8 + (it && !hit && !(p.jump > 0) ? Math.abs(Math.sin(stage.clock * 6.2)) * (sit ? 5 : 13) : 0), y = f + p.sit + bob, x = p.x, lean = -d * (0.05 + 0.1 * Math.max(0, amp - 0.6)) * Math.min(1, amp) + (dance ? w * 0.08 : 0) + (it && !hit ? Math.sin(stage.clock * 6.2) * 0.07 : 0), lx = (h) => x - Math.sin(lean) * (h - 46);
  if (!sit || bike) shape(2, x, f - 2, bike ? 78 : 40, 10, 0.12, 0.08, 0.1, 0.34);
  /* ---- what goes along beside them */
  if (p.item === 'dog') { const dx = x - d * -96, dy = f - 2 + Math.abs(Math.sin(p.ph * 1.4)) * 5 * Math.min(1, amp); put('dog', dx, dy, d * 0.9, 0.9); for (let i = 1; i < 6; i++) shape(4, x + d * (24 + 12 * i), y + 78 - i * 6 - 5 * Math.sin(i / 6 * 3.14), 2.6, 2.6, 0.92, 0.24, 0.5, 1); } else if (p.item === 'pram') put('pram', x + d * 88, f - 6, d * 1.05, 1.05); if (bike) put('bike', x, f - 6, d * 1.15, 1.15);
  const armY = y + 96, back = SHOULD(p, how, t, amp, w, dance, -1), fore = SHOULD(p, how, t, amp, w, dance, 1), a1 = d * back, a2 = d * fore;
  const gear = GEAR[p.item], big = gear && p.item !== 'tuba' && p.item !== 'paper', gx = big ? x + d * gear.at[0] : 0, gy = big ? y + gear.at[1] : 0; if (big && gear.behind) put(p.item, gx, gy, d, 1, -d * 0.12); if (p.hood) put(p.hood, lx(142), y + BODY.head, 1, 1, (it ? Math.sin(stage.clock * 6.2) * 0.06 : 0) + Math.sin(t * 1.1) * 0.02);
  if (p.hat === 'veil') put('veil', lx(142), y + BODY.head, d, 1); if (lady && hair && p.hat !== 'veil') put('hairlong', lx(142), y + BODY.head - 1, d, 1, 0, hair[0], hair[1], hair[2]);
  arm(put, lx(96) - d * 23, armY, a1, coat, skin, 0.86);
  if (bike) { const k = Math.sin(p.ph * 0.8) * 0.45; put('leg', x - d * 2, y + 44, d, 0.94, d * (0.55 - k), leg[0] * 0.82, leg[1] * 0.82, leg[2] * 0.82); put('leg', x - d * 2, y + 44, d, 0.94, d * (0.55 + k), leg[0], leg[1], leg[2]); }
  else if (sit) { put('leg', x - 6, y + 44, d, 0.9, d * 0.98, leg[0] * 0.82, leg[1] * 0.82, leg[2] * 0.82); put('leg', x + 4, y + 40, d, 0.9, d * (0.86 + 0.05 * Math.sin(t)), leg[0], leg[1], leg[2]); }
  else { const s = w * 0.62 * Math.min(1.35, amp) + (dance ? w * 0.3 : 0); put('leg', x - 11, y + 46, d, 1, -d * s, leg[0] * 0.86, leg[1] * 0.86, leg[2] * 0.86); put('leg', x + 11, y + 46, d, 1, d * s, leg[0], leg[1], leg[2]); }
  put(lady ? 'dress' : 'coat', x, y + 46, d, 1, lean, coat[0], coat[1], coat[2]); if (p.doing === 'sell' || p.role === 'waiter') put('apron', x, y + 46, d, 1, lean, p.role === 'waiter' ? 0.3 : 1, p.role === 'waiter' ? 0.24 : 0.96, p.role === 'waiter' ? 0.32 : 0.9);
  /* ---- the head: it looks up at what is coming, and where it came from */
  const up = how === 'freeze' ? clamp((3.4 - p.hit) * 1.4, 0, 1) : p.alert > 0 ? 1 : p.item === 'paper' && !hit ? -0.4 : 0, hx = lx(142) + (bike ? d * 10 : 0), hy = y + BODY.head + (how === 'circle' ? Math.sin(t * 20) * 2 : 0), nod = p.doing === 'listen' && !hit ? Math.sin(stage.clock * 5) * 0.07 : 0;
  put('head', hx, hy, d, 1, nod, skin[0], skin[1], skin[2]); const face = hit ? (how === 'freeze' ? (p.hit > 1.6 ? 'oh' : 'flat') : how === 'fist' ? 'mad' : p.hit > 2.6 ? 'oh' : 'yuck') : p.alert > 0 || p.jump > 0 ? 'oh' : p.i % 4 === 3 ? 'flat' : 'smile'; put(face, hx + d * 6, hy - 1 + up * 8, d, 1, nod);
  if (hair) { put('hair', hx, hy + (p.hat ? -3 : 0), d, 1, nod, hair[0], hair[1], hair[2]); if (p.hair === 'grey' && lady && !p.hat) put('bun', hx - d * 6, hy + 34, 1, 1, 0, hair[0], hair[1], hair[2]); }
  if (HATS[p.hat] && !(p.hood)) put(HATS[p.hat], hx, hy + (how === 'freeze' ? up * 4 : 0) + (hop ? hop * 0.5 : 0), d, 1, nod);
  arm(put, lx(96) + d * 23, armY, a2, coat, skin, 1);
  /* ---- what is in the hand */
  if (big && !gear.behind) { put(p.item, gx, gy, d, 1, p.item === 'duckring' ? Math.sin(t * 2) * 0.05 : d * w * 0.06 * Math.min(1, amp)); if ((p.item === 'ramen' || p.item === 'fondue') && !hit) for (let i = 0; i < 2; i++) { const u = (stage.clock * 0.7 + i * 0.5) % 1; put('steam', gx + (i ? 12 : -14) + 8 * Math.sin(u * 6), gy + 40 + 60 * u, 0.4 + 0.5 * u, 0.4 + 0.5 * u, 0, 1, 1, 1, 0.5 * (1 - u)); } }
  const X = heldX(p), Y = heldY(p) + bob; switch (p.item) {
    case 'cup': put('cup', X, Y, d, 1); break; case 'icecream': case 'hotdog': if (how === 'drop') { const u = 3.4 - p.hit, fall = Math.max(f + 6, Y - 900 * u * u); put(p.item, X + d * 18 * Math.min(1, u), fall, d, 1, -d * Math.min(2.6, u * 6)); } else put(p.item, X, Y, d, 1); break;
    case 'paper': put('paper', X, Y, 1, 1, Math.sin(t * 0.7) * 0.03); break; case 'tuba': put('tuba', x + d * 18, y + 130, d, 1, Math.sin(stage.clock * 5) * 0.05); if (!hit && run.state.phase !== 'over') { const u = (stage.clock * 1.25) % 1; put('steam', X + d * 14 * u, Y + 30 + 70 * u, 0.4 + 0.6 * u, 0.4 + 0.6 * u, 0, 1, 1, 1, 0.55 * (1 - u)); } break;
    case 'umbrella': { const c = SHINE.umbrella[p.i % 3]; if (p.open > 0) put('umbrella', x + d * 8, f + 188, 0.93 * (0.35 + 0.65 * p.open), 0.93 * (0.5 + 0.5 * p.open), 0, c[0], c[1], c[2]); else put('brolly', x + d * 33, y + 52, d, 1, d * 0.1, c[0], c[1], c[2]); break; }
    case 'balloon': { const c = SHINE.balloon[p.i % 3], bx = x + d * 44 + Math.sin(t * 1.3) * 9 - d * amp * 12, by = f + 262 + Math.sin(t * 1.7) * 4; for (let i = 0; i < 9; i++) { const u = i / 9; shape(4, x + d * 34 + (bx - x - d * 34) * u, y + 92 + (by - 38 - y - 92) * u, 1.8, 1.8, 1, 0.98, 0.9, 1); } put('balloon', bx, by, 1.15, 1.15, Math.sin(t * 1.3) * 0.08, c[0], c[1], c[2]); break; }
    case 'briefcase': put('briefcase', x + d * 36, y + 50, d, 1, d * w * 0.16 * Math.min(1, amp)); break; case 'tray': put('tray', x + d * 52, y + 112, 1, 1); break; case 'bouquet': put('bouquet', x + d * 34, y + 80, d, 1); break; default: break;
  }
  /* ---- what has landed on them */
  for (let i = M.head[p.i]; i >= 0; i = M.next[i]) { const q = run.splats[i], k = q.size * 0.6 * pop(run.state.time - q.t); if (q.dy > 116) put('splat', hx + q.dx * d, hy + q.dy - p.sit - BODY.head + 0, k, k, q.turn); else put('splat', x + q.dx * d, y + q.dy - p.sit, k * 0.9, k, q.turn); }
}
/** how an arm hangs: 0 down, 1.57 straight out in front, 3.1 straight up */
function SHOULD(p, how, t, amp, w, dance, side) {
  if (how === 'fist') return side > 0 ? 2.5 + Math.sin(t * 17) * 0.35 : 0.3; if (how === 'circle') return 2.6 + Math.sin(t * 16 + side) * 0.5; if (how === 'freeze') return side > 0 ? 0.5 : -0.5; if (p.open > 0) return side > 0 ? 2.75 : 0.2; const gear = GEAR[p.item]; if (gear) return side > 0 ? gear.arm : gear.arm * 0.85; if (p.doing === 'cycle') return 1.05; if (p.item === 'pram') return 1.2;
  if (side > 0) { if (p.item === 'cup' || p.item === 'icecream' || p.item === 'hotdog' || p.item === 'tray' || p.item === 'balloon' || p.item === 'dog') return 1.85; if (p.item === 'bouquet') return 1; if (p.item === 'umbrella' || p.item === 'briefcase') return 0.3 - w * 0.2 * Math.min(1, amp); } if (dance) return 1.9 + side * w * 0.7; if (p.doing === 'jog') return 0.9 + side * w * 0.7; if (p.doing === 'cafe') return 0.8; if (p.alert > 0 && p.sit) return 2.4;
  return 0.16 - side * w * 0.55 * Math.min(1, amp) + 0.03 * Math.sin(t);
}
function arm(put, x, y, a, coat, skin, v) { put('arm', x, y, 1, 0.92, a, coat[0] * v, coat[1] * v, coat[2] * v); put('hand', x + Math.sin(a) * 38, y - Math.cos(a) * 38, 1, 1, 0, skin[0], skin[1], skin[2]); }
