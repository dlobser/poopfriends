// One kart: weight, engine, tyres. drive() turns what a hand asks for into forces for one step; nothing here ever sets a position.
//   hand = { scheme: 'point' | 'wheel', x, y (-1..1, on the pitch for Point; for Wheel x is the wheel and y the pedals, -1 is go), boost, ram, brake }
import { KART as K } from '../core/catalog.js';
import { floorAt } from './pitch.js';
const TAU = Math.PI * 2, clamp = (v, a, b) => (v < a ? a : v > b ? b : v); export const wrap = (a) => { a = (a + Math.PI) % TAU; return a < 0 ? a + Math.PI : a - Math.PI; };
export const createHand = () => ({ scheme: 'point', x: 0, y: 0, boost: false, ram: false, brake: false });
export function createKart(i, seat) {
  return { i, team: i & 1, who: seat.who || 'cpu', friend: seat.friend || '', x: 0, y: 0, a: 0, px: 0, py: 0, pa: 0, vx: 0, vy: 0, w: 0, boost: K.boost.start, boosting: false, gas: 0, steer: 0, slip: 0, hand: false, reverse: false,
    ram: 0, ramWait: 0, ramAsk: 0, ramWas: false, spin: 0, spinDir: 1, proof: 0, grip: 1, kick: 0, sliding: false, slideT: 0, slideTop: 0, slideV: 0, slideHand: false, stats: { hits: 0, rams: 0, shots: 0, saves: 0, goals: 0, points: 0, own: 0, piles: 0, cans: 0, spins: 0, spun: 0 } };
}
export function stand(k, x, y, a) { k.x = k.px = x; k.y = k.py = y; k.a = k.pa = a; k.vx = k.vy = k.w = 0; k.boosting = false; k.boost = Math.max(k.boost, K.boost.start); k.ram = k.ramWait = k.ramAsk = k.spin = k.proof = k.kick = k.gas = k.steer = k.slip = 0; k.grip = 1; k.sliding = k.reverse = k.hand = false; }

export function drive(k, h, dt, say) {
  const c = Math.cos(k.a), s = Math.sin(k.a); let f = k.vx * c + k.vy * s, l = -k.vx * s + k.vy * c; const v0 = Math.hypot(f, l), B = K.boost, R = K.ram, point = h.scheme !== 'wheel', G = floorAt(k.x, k.y);
  k.ramWait = Math.max(0, k.ramWait - dt); k.ram = Math.max(0, k.ram - dt); k.proof = Math.max(0, k.proof - dt); k.ramAsk = Math.max(0, k.ramAsk - dt); if (h.ram && !k.ramWas) k.ramAsk = R.early + dt; k.ramWas = !!h.ram;
  let gas = 0, turn = 0, err = 0, hand = false, push = false, coast = K.coast;
  if (k.spin > 0) { k.spin -= dt; k.w = k.spinDir * K.spin.rate * clamp(k.spin / K.spin.time * 1.4, 0, 1); k.reverse = false; if (k.spin <= 0) { k.spin = 0; k.w = 0; } }
  else {
    hand = !!h.brake; const speedy = clamp(Math.abs(f) / K.top, 0, 1); let most = hand ? K.turnHand : f > K.top ? K.turnFast + (K.turnBoost - K.turnFast) * clamp((f - K.top) / (B.top - K.top), 0, 1) : K.turn + (K.turnFast - K.turn) * speedy;
    if (point) {
      let m = Math.hypot(h.x, h.y); m = m < 0.16 ? 0 : clamp((m - 0.1) / 0.82, 0, 1);
      if (m) {
        err = wrap(Math.atan2(h.y, h.x) - k.a); k.reverse = false;      // it faces that way almost at once, standing or flying along; what it had of speed the other way becomes a slide
        gas = m * clamp(0.3 + 1.1 * Math.cos(err), 0, 1); turn = clamp(err * K.snap, -K.face, K.face); coast = K.carry;      // still asking for speed: it keeps rolling through the bend, and the back steps out
      } else k.reverse = false;
    } else {      // the wheel: it has to roll to turn, and turns the other way going backwards
      gas = -clamp(h.y, -1, 1); if (Math.abs(gas) < 0.16) gas = 0; const x = Math.abs(h.x) < 0.12 ? 0 : clamp(h.x, -1, 1); turn = x * most * clamp((Math.abs(f) + (gas || hand ? 70 : 0)) / 150, 0, 1) * (f < -25 && !hand ? -1 : 1); k.reverse = gas < 0 && f < 60;
    }
    push = !!h.boost && !k.reverse && k.boost > (k.boosting ? 0 : B.least); if (push) gas = Math.max(gas, Math.abs(err) < 1.2 ? 1 : 0.4);
    if (k.ramAsk > 0 && k.ramWait <= 0) { k.ramAsk = 0; k.ram = R.window; k.ramWait = R.wait; k.reverse = false; const to = Math.min(R.most, Math.max(0, f) + R.hop); if (to > f) f = to; l *= 0.35; k.stats.rams++; say({ type: 'ram', k: k.i, x: k.x, y: k.y, a: k.a }); }
    if (k.ram > 0) turn = clamp(turn, -2.6, 2.6); if (point) k.w = turn; else k.w += (turn - k.w) * Math.min(1, dt * K.quick);
  }
  if (push !== k.boosting) { k.boosting = push; say({ type: 'boost', k: k.i, on: push, x: k.x, y: k.y }); } k.boost = clamp(k.boost + (push ? -B.use : B.fill) * dt, 0, 100);

  // along: the engine, the brakes, and what slows it down by itself
  const top = push ? B.top : K.top, g = hand ? gas * 0.3 : gas;
  if (k.ram > 0) { /* the hop carries it */ } else if (g > 0) { const want = top * Math.min(1, g / (hand ? 0.3 : 1)); if (f < 0) f += K.brake * G.push * dt; else if (f < want) f = Math.min(want, f + (push ? B.engine : K.engine) * G.push * (hand ? 0.3 : 1) * Math.max(0.04, 1 - (f / want) ** 2) * dt); else f = Math.max(want, f - (f > K.top ? (f - Math.max(want, K.top)) * K.over : 0) * dt - (f > want && want < K.top ? coast * dt : 0)); }
  else if (g < 0) { const want = K.back * g; if (f > 0) f = Math.max(-1, f - K.brake * G.push * dt); else if (f > want) f = Math.max(want, f - K.backEngine * G.push * dt); }
  else if (f) { const d = (coast * G.push + Math.abs(f) * K.drag) * G.push * dt; f = Math.abs(f) <= d ? 0 : f - Math.sign(f) * d; }
  if (hand) { const d = (k.sliding ? 260 : 620) * G.push * dt; f = Math.abs(f) <= d ? 0 : f - Math.sign(f) * d; }
  if (k.kick > 0) { const d = Math.min(k.kick, 1700 * dt); k.kick -= d; f += d; }

  // across: the tyres. They hold up to a limit, and beyond it the kart slides
  const want = hand || k.spin > 0 ? 0 : 1; k.grip += clamp(want - k.grip, -dt / 0.03, dt / K.gripBack);
  const lim = (K.gripHand + (K.grip - K.gripHand) * k.grip) * G.grip, d = Math.min(Math.abs(l) * K.hold * (0.3 + 0.7 * k.grip) * Math.max(0.4, G.grip) * dt, lim * dt, Math.abs(l)), l0 = l; l -= Math.sign(l) * d; if (d > 0 && f > 60 && g > 0 && !hand) f = Math.min(f + d * K.save, Math.sqrt(Math.max(0, f * f + l0 * l0 - l * l)));      // never more than it had
  k.slip = l; k.gas = g; k.hand = hand; k.steer = clamp(k.w / K.turn, -1, 1);

  // a slide: from when the back steps out until it is caught
  const S = K.slide, v = Math.hypot(f, l), q = Math.abs(Math.atan2(l, Math.abs(f)));
  if (!k.sliding) { if (Math.abs(l) > S.on && v > S.speed && k.spin <= 0) { k.sliding = true; k.slideT = 0; k.slideTop = 0; k.slideV = v; k.slideHand = false; say({ type: 'slide', k: k.i, x: k.x, y: k.y, hand }); } }
  else { k.slideT += dt; if (hand || !point) k.slideHand = true; k.slideTop = Math.max(k.slideTop, q); if (Math.abs(l) < S.off || k.spin > 0) { k.sliding = false; const good = k.spin <= 0 && !hand && f > 150 && k.slideT > S.long && k.slideTop > S.wide, clean = good ? clamp(f / Math.max(300, k.slideV) + 0.15, 0, 1) : 0; if (good) k.kick = S.kick * clean * (k.slideHand ? 1 : S.plain); say({ type: 'slideEnd', k: k.i, x: k.x, y: k.y, clean: k.slideHand ? clean : 0, t: k.slideT, wide: k.slideTop, kick: k.kick }); } }
  k.vx = f * c - l * s; k.vy = f * s + l * c; void v0;
}
