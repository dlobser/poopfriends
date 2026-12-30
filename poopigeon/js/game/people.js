// Everybody in the park: who they are (parts that words can tell apart), what they do all day, and what they do when a pigeon comes or a poop lands.
//   person = { i, kind 'man'|'lady', hair, hat, coat, legs, skin (names and numbers of catalog), item, role, x, lane, d (faces), sit, speed, doing, ph (steps walked), ... }
import { BODY, BUSKER, COATS, HAIR, HOME, STOPS, TUNE as T, WORLD } from '../core/catalog.js';

const BENCHES = [2900, 3420, 3940, 9760, 16420], TABLES = [[6260, 1, 1], [6700, 1, 1], [7110, 1, 1], [7600, 1, 0]], STALLS = [12750, 13330, 13910];
const PLAIN_COATS = ['pink', 'teal', 'green', 'purple', 'blue', 'white', 'brown', 'orange'];
export const HELD = { icecream: 'topping', hotdog: 'topping', cup: 'coffee', paper: 'paper', tuba: 'tuba' };      // what can be hit in somebody's hand

/** first: the redhead stands near the home tree and nobody else has red hair */
export function createPeople(rng, park, pace, { first = false } = {}) {
  const P = [], items = rng.shuffle(['icecream', 'hotdog', 'umbrella', 'balloon', 'briefcase', 'dog', 'cup', 'paper', 'pram', 'umbrella', 'icecream', 'balloon', '', '', '', '']);
  const hats = rng.shuffle(['yellow', 'bowler', 'cap', 'sun', 'yellow', 'bowler', 'cap', '', '', '', '', '', '', '', '', '', '', '', '', '']);
  // red hair is rare: one head, or two that something else must tell apart. At most three are bald, and those never wear a hat
  const reds = first || rng() < 0.7 ? 1 : 2; let redLeft = first ? 0 : reds, bald = 3;
  const hairOf = (hat) => { if (redLeft && rng() < 0.12) { redLeft--; return 'red'; } if (!hat && bald && rng() < 0.12) { bald--; return 'none'; } return rng.pick(['black', 'black', 'black', 'yellow', 'yellow', 'grey']); };
  function add(o) {
    const kind = o.kind || (rng() < 0.5 ? 'man' : 'lady'), hat = o.hat ?? (hats.pop() || ''); let hair = o.hair || hairOf(hat); if (hair === 'none' && kind === 'lady') hair = 'grey';
    const p = { i: P.length, role: '', item: '', skin: rng.int(5), legs: rng.int(5), coat: rng.pick(PLAIN_COATS), lane: rng.int(3), d: rng.sign(), sit: 0, doing: 'stand', lo: 0, hi: 0, speed: 0, t: 0, goal: 0, tiny: rng(),
      ...o, kind, hat, hair, ph: rng() * 6, going: false, seen: 0, alert: 0, up: 0, open: 0, flee: 0, hit: 0, how: '', jump: 0, splats: 0, gone: false, home: o.x };
    p.speed *= pace.walk; p.hy = BODY.head + p.sit; P.push(p); return p;
  }
  /* ---- those with a place of their own */
  BENCHES.forEach((x, i) => { if (i > 2 || rng() < 0.6) { const one = rng.sign(); add({ x: x + one * 52, sit: 10, lane: 0, doing: 'sit', d: one, item: i === 0 ? 'paper' : '' }); if (rng() < 0.4) add({ x: x - one * 52, sit: 10, lane: 0, doing: 'sit', d: -one }); } });
  TABLES.forEach(([x, a, b], n) => { const t = park.things.find((q) => q.kind === 'table' && q.x === x); [a, b].forEach((on, i) => { if (!on || (n === 1 && i)) return; const p = add({ x: x + (i ? 118 : -118), sit: 10, lane: 0, doing: 'cafe', d: i ? -1 : 1 }); if (t.cups[i]) t.cups[i].owner = p.i; }); });
  add({ role: 'waiter', kind: rng() < 0.6 ? 'man' : 'lady', coat: 'white', hat: '', hair: 'black', x: 6900, lane: 1, doing: 'walk', lo: 6080, hi: 7760, speed: 120, item: 'tray', legs: 4 });
  for (let i = 0; i < 3; i++) add({ x: 1190 + i * 118, lane: 1, doing: 'queue', d: -1 });
  STALLS.forEach((x, i) => add({ x: x + rng.range(-60, 60), lane: -0.5, doing: 'sell', d: rng.sign(), coat: ['blue', 'white', 'purple'][i], hat: '' }));
  add({ role: 'busker', kind: 'man', hat: 'bowler', hair: 'black', coat: 'purple', x: BUSKER, lane: 0, doing: 'play', d: 1, item: 'tuba' });
  for (let i = 0; i < 3; i++) add({ x: BUSKER + 235 + i * 92, lane: i % 2 ? 0 : 1, doing: 'listen', d: -1 });
  add({ role: 'bride', kind: 'lady', hat: 'veil', hair: 'black', coat: 'white', x: 20600, lane: 1, doing: 'dance', d: -1, item: 'bouquet' }); add({ role: 'groom', kind: 'man', hat: 'top', hair: 'black', coat: 'teal', x: 20490, lane: 1, doing: 'dance', d: 1, legs: 4 });
  for (let i = 0; i < 4; i++) add({ x: 20790 + (i > 1 ? 330 : 0) + (i % 2) * 105, lane: i % 2 ? 0 : 2, doing: 'dance', d: i % 2 ? -1 : 1, item: '' });
  /* ---- those who go about */
  add({ role: 'keeper', kind: 'man', hat: 'keeper', hair: 'grey', coat: 'green', x: rng.range(2200, 20000), doing: 'walk', speed: 78 });
  add({ role: 'jogger', hat: 'band', x: rng.range(2500, 9000), doing: 'jog', speed: 265, lane: 2 }); add({ role: 'cyclist', hat: 'cap', x: rng.range(9000, 19000), doing: 'cycle', speed: 430, lane: 2, sit: 42 });
  const n = 15; for (let i = 0; i < n; i++) {
    const x = first && i === 0 ? HOME + rng.sign() * rng.range(700, 1500) : 700 + (WORLD.w - 1400) * (i + rng()) / n, item = first && i === 0 ? '' : items.pop() || '';
    const p = add({ x, doing: 'walk', speed: rng.range(66, 108), item, ...(first && i === 0 ? { hair: 'red', hat: '' } : {}), ...(item === 'pram' ? { hat: '' } : {}) }); if (rng() < 0.55 || (first && i === 0)) { p.t = rng.range(4, 14); p.goal = p.x; } else aim(p, rng);
  }
  if (redLeft) for (const p of P) if (redLeft && !p.role && p.doing === 'walk' && p.hair !== 'none') { p.hair = 'red'; redLeft--; }
  return P;
}
function aim(p, rng) {
  if (p.doing === 'jog' || p.doing === 'cycle') p.goal = p.x < WORLD.w / 2 ? WORLD.w - 500 : 500;
  else if (p.hi) p.goal = rng.range(p.lo, p.hi);
  else { let g = p.x; for (let i = 0; i < 12 && Math.abs(g - p.x) < 200; i++) { g = rng.pick(STOPS) + rng.range(-120, 120); if (Math.abs(g - p.x) > 3600) g = p.x; } p.goal = g; }
}
export const headX = (p) => p.x + (p.sit > 20 ? p.d * 10 : 0);
export const headY = (p) => p.hy - p.lane * BODY.lane;
export const feetY = (p) => -p.lane * BODY.lane;
/** where the thing in somebody's hand is */
export const heldX = (p) => p.x + p.d * (p.item === 'tuba' ? 34 : p.item === 'paper' ? 34 : 51);
export const heldY = (p) => feetY(p) + p.sit + (p.item === 'tuba' ? 196 : p.item === 'paper' ? 92 : 108);
export const canDodge = (p) => p.doing === 'walk' || p.doing === 'stand' || p.doing === 'queue' || p.doing === 'listen';

const REACT = ['freeze', 'fist', 'circle', 'freeze', 'fist'];
/** a poop has landed on somebody */
export function hitPerson(p) { p.hit = 3.4; p.how = p.role === 'cyclist' || p.sit ? (p.i % 2 ? 'freeze' : 'fist') : REACT[p.i % REACT.length]; p.flee = 0; p.alert = 0; p.splats++; if ((p.item === 'icecream' || p.item === 'hotdog') && p.i % 2) { p.how = 'drop'; } }

/** one fixed step of everybody. birds: those in the air frighten people */
export function stepPeople(run, dt) {
  const { people, rng, birds, pace } = run;
  for (const p of people) {
    if (p.jump > 0) p.jump -= dt; if (p.alert > 0) p.alert -= dt;
    // the umbrella: up a moment after it is wanted, and down again later
    if (p.up > 0) { p.up -= dt; if (p.up < T.umbrella - T.umbrellaIn) p.open = Math.min(1, p.open + dt * 6); } else if (p.open > 0) p.open = Math.max(0, p.open - dt * 4);
    let seen = 0; for (const b of birds) { if (b.sat) continue; const dx = Math.abs(b.x - p.x), dy = b.y - p.hy; if (dx < T.seeX && dy > -60 && dy < T.seeY) seen = Math.max(seen, (1.3 - 0.6 * dx / T.seeX) * (1.2 - 0.5 * Math.max(0, dy) / T.seeY)); }
    if (seen) p.seen += seen * dt; else if (p.seen > 0) p.seen = Math.max(0, p.seen - dt * 0.6);
    if (p.seen > pace.notice && p.alert <= 0 && p.hit <= 0) { p.alert = T.alert; p.seen = 0; run.emit('notice', p.i, p.x, headY(p)); if (p.item === 'umbrella') p.up = T.umbrella; else if (canDodge(p) && p.item !== 'pram') { p.flee = 0.9 + 0.5 * rng(); p.d = birds[0].x > p.x ? -1 : 1; } }
    if (p.hit > 0) { p.hit -= dt; if (p.how === 'circle') { p.ph += dt * 13; p.x += Math.cos(p.hit * 5.2) * 150 * dt; p.d = Math.cos(p.hit * 5.2) > 0 ? 1 : -1; } if (p.hit <= 0 && p.how === 'drop') p.item = ''; continue; }
    if (p.flee > 0) { p.flee -= dt; p.x += p.d * T.flee * dt; p.ph += T.flee * dt * 0.052; clampIn(p); continue; }
    switch (p.doing) {
      case 'walk': case 'jog': case 'cycle': {
        if (p.t > 0) { p.t -= dt; if (p.t <= 0) aim(p, rng); break; } const dx = p.goal - p.x; if (Math.abs(dx) < 8) { if (p.doing === 'walk') { p.t = p.role === 'waiter' ? rng.range(1.5, 4) : rng.range(3, 11); if (rng() < 0.4) p.d = -p.d; } else aim(p, rng); break; }
        p.d = dx > 0 ? 1 : -1; p.x += p.d * p.speed * dt; p.ph += p.speed * dt * (p.doing === 'jog' ? 0.045 : 0.062); clampIn(p); break;
      }
      case 'dance': p.ph += dt * 5; p.x = p.home + Math.sin(p.ph * 0.5) * 26; break;
      // somebody who was frightened out of the queue goes back to it
      case 'queue': case 'listen': if (Math.abs(p.x - p.home) > 6) { const s = p.home > p.x ? 1 : -1; p.d = s; p.x += s * 95 * dt; p.ph += 95 * dt * 0.062; } else p.d = -1; break;
      default: break;
    }
  }
}
function clampIn(p) { if (p.x < 420) { p.x = 420; p.goal = 900; } else if (p.x > WORLD.w - 420) { p.x = WORLD.w - 420; p.goal = WORLD.w - 900; } }
export { COATS, HAIR };
