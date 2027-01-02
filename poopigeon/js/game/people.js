// Everybody in the park: who they are (parts that words can tell apart), what they do all day, and what they do when a pigeon comes or a poop lands.
//   person = { i, mark (a card can name them), kind 'man'|'lady', hair, hat, hood, coat, legs, skin (names and numbers of catalog), item, role, x, g (the ground under them), lane, d (faces), sit, speed, doing, ph (steps walked), ... }
import { BODY, COATS, GEAR, HAIR, QUIET, TUNE as T } from '../core/catalog.js';

const BRIGHT = ['pink', 'teal', 'green', 'purple', 'blue', 'orange', 'pink', 'orange'];
export const HELD = { icecream: 'topping', hotdog: 'topping', cup: 'coffee', paper: 'paper', tuba: 'tuba', ramen: 'noodles', alphorn: 'horn', fondue: 'fondue', sax: 'sax', pizza: 'topping', pancakes: 'topping', sausage: 'topping' };      // what can be hit in somebody's hand

/** first: the redhead stands near the home tree and nobody else has red hair.
    Two sorts of people (section 5 of the contract): `mark`, whom a card can name: bright, dressed up, and never outside the world's zone; and everybody else, in quiet colours. */
export function createPeople(rng, park, pace, W, { first = false } = {}) {
  const P = [], [Z0, Z1] = W.zone, inZone = (x) => x > Z0 && x < Z1;
  function add(o) {
    const mark = !!o.mark, kind = o.kind || (rng() < 0.5 ? 'man' : 'lady'); let hair = o.hair || (mark ? rng.pick(['black', 'black', 'yellow', 'grey']) : rng.pick(['brown', 'brown', 'black'])); if (hair === 'none' && kind === 'lady') hair = 'grey';
    const p = { i: P.length, role: '', item: '', hat: '', hood: '', skin: rng.int(5), legs: rng.int(5), coat: mark ? rng.pick(BRIGHT) : rng.pick(QUIET), lane: rng.int(3), d: rng.sign(), sit: 0, doing: 'stand', lo: 0, hi: 0, speed: 0, t: 0, goal: 0, tiny: rng(),
      ...o, kind, hair, mark, ph: rng() * 6, going: false, seen: 0, alert: 0, up: 0, open: 0, flee: 0, hit: 0, how: '', jump: 0, splats: 0, gone: false, home: o.x, g: W.at(o.x) };
    p.speed *= pace.walk; p.hy = BODY.head + p.sit; P.push(p); return p;
  }
  /** somebody who strolls: some have just stopped, some are on their way */
  const stroll = (o, still = 0.5) => { const p = add({ doing: 'walk', speed: rng.range(66, 108), ...o }); if (rng() < still) { p.t = rng.range(3, 12); p.goal = p.x; } else aim(p, rng, W); return p; };
  /* ---- those a card can name */
  const near = W.home + 420 + rng.range(300, 900);      // the redhead of a first run: seen from the first branch
  if (W.cast.length) for (const c of W.cast) {
    const lo = c.span ? Math.max(Z0 + 60, c.x - c.span) : Z0 + 80, hi = c.span ? Math.min(Z1 - 60, c.x + c.span) : Z1 - 80, x = first && c.role === 'redhead' ? near : c.x ? c.x + (c.span ? rng.range(-0.6, 0.6) * c.span : 0) : rng.range(lo + 100, hi - 100);
    if (c.doing === 'play') add({ ...c, mark: true, x, lane: 2, d: 1 }); else { const p = stroll({ ...c, mark: true, x, lo, hi, lane: c.doing === 'jog' ? 2 : 1 + rng.int(2) }, first && c.role === 'redhead' ? 1 : 0.45); if (first && c.role === 'redhead') p.t = 14; }
  } else {
    // the park: dressed by chance, each of them with something to know them by: a big hat, or something in the hand, or both
    const hats = rng.shuffle(['yellow', 'sun', 'cap', 'bowler']), held = rng.shuffle(['umbrella', 'balloon', 'icecream', 'hotdog', 'dog', 'briefcase']), M = { mark: true, lo: Z0 + 80, hi: Z1 - 80 }, any = () => rng.range(Z0 + 200, Z1 - 200), coats = rng.shuffle([...BRIGHT]);
    const red = stroll({ ...M, role: '', hair: 'red', x: first ? near : any(), lane: 2, coat: coats.pop() }, first ? 1 : 0.5); if (first) red.t = 14;
    for (let i = 0; i < 5; i++) { const how = i % 3, hat = how !== 1 ? hats.pop() || '' : '', item = how !== 0 ? held.pop() : ''; stroll({ ...M, x: any(), hat, item, hair: i === 4 && !hat ? 'none' : i === 1 ? 'yellow' : rng.pick(['black', 'black', 'grey']), ...(i === 4 && !hat ? { kind: 'man' } : {}), coat: coats.pop(), lane: 1 + rng.int(2) }); }
    add({ mark: true, role: 'waiter', kind: rng() < 0.6 ? 'man' : 'lady', coat: 'white', hair: 'black', x: 5060, lane: 1, doing: 'walk', lo: 4300, hi: 5860, speed: 120, item: 'tray', legs: 4 });
    add({ mark: true, role: 'busker', kind: 'man', hat: 'bowler', hair: 'black', coat: 'purple', x: W.busker, lane: 0, doing: 'play', d: 1, item: 'tuba' });
    add({ mark: true, role: 'bride', kind: 'lady', hat: 'veil', hair: 'black', coat: 'white', x: W.wedding, lane: 1, doing: 'dance', d: -1, item: 'bouquet' }); add({ mark: true, role: 'groom', kind: 'man', hat: 'top', hair: 'black', coat: 'teal', x: W.wedding - 110, lane: 1, doing: 'dance', d: 1, legs: 4 });
    add({ mark: true, role: 'keeper', kind: 'man', hat: 'keeper', hair: 'grey', coat: 'green', x: any(), doing: 'walk', speed: 78, lo: Z0 + 80, hi: Z1 - 80 }); add({ mark: true, role: 'jogger', hat: 'band', coat: 'orange', x: any(), doing: 'jog', speed: 250, lane: 2, lo: Z0 + 120, hi: Z1 - 120 });
    for (let i = 0; i < 2; i++) add({ x: W.busker + 235 + i * 100, lane: i, doing: 'listen', d: -1 }); for (let i = 0; i < 2; i++) add({ x: W.wedding + 210 + i * 400, lane: i ? 0 : 2, doing: 'dance', d: i ? -1 : 1 });
  }
  /* ---- everybody else. Those with a seat or a counter of their own */
  let paper = 0, cups = 0;
  for (const t of park.things) {
    if (t.kind === 'bench') { if (!paper || rng() < 0.6) { const one = rng.sign(); add({ x: t.x + one * 52, sit: 10, lane: 0, doing: 'sit', d: one, item: paper++ ? '' : 'paper' }); } }
    else if (t.kind === 'table') { const some = inZone(t.x) && !W.cast.length; [0, 1].forEach((i) => { if (!t.cups[i] || (i && t.more.parasol)) return; const m = some && cups < 2; if (m) cups++; const p = add({ x: t.x + (i ? 118 : -118), sit: 10, lane: 0, doing: 'cafe', d: i ? -1 : 1, mark: m, ...(m ? { hair: cups > 1 ? 'grey' : 'yellow' } : {}) }); t.cups[i].owner = p.i; }); }
    else if (t.kind === 'shelter') for (let i = 0; i < 3; i++) add({ x: t.x - 110 + i * 118, lane: 1, doing: 'queue', d: -1 });
    else if (t.kind === 'stall') add({ x: t.x + rng.range(-60, 60), lane: -0.5, doing: 'sell', d: rng.sign() });
  }
  /* ---- and those who go about: fewer of them where the cards are */
  const items = rng.shuffle([...W.items]); for (let i = 0; i < W.crowd; i++) { const item = items.pop() || ''; let x = 600 + (W.w - 1200) * (i + rng()) / W.crowd; if (inZone(x) && i % 3) x = i % 3 > 1 ? rng.range(Z1 + 200, W.w - 600) : rng.range(600, Z0 - 200); stroll({ x, item, lane: inZone(x) ? 0 : rng.int(3) }, 0.55); }
  return P;
}
/** where to next. Those of the cards stay in their own stretch and do not go far at a time */
function aim(p, rng, W) {
  if (p.doing === 'jog') p.goal = p.x < (p.lo + p.hi) / 2 ? p.hi : p.lo;
  else if (p.hi) p.goal = Math.max(p.lo, Math.min(p.hi, p.x + rng.sign() * rng.range(220, 1100)));
  else { let g = p.x; for (let i = 0; i < 12 && Math.abs(g - p.x) < 200; i++) { g = rng.pick(W.stops) + rng.range(-120, 120); if (g > W.zone[0] && g < W.zone[1] && rng() < 0.6) { g = p.x; continue; } if (Math.abs(g - p.x) > 2600) g = p.x; } p.goal = g; }
}
export const headX = (p) => p.x + (p.sit > 20 ? p.d * 10 : 0);
export const headY = (p) => p.g + p.hy - p.lane * BODY.lane;
export const feetY = (p) => p.g - p.lane * BODY.lane;
/** where the thing in somebody's hand is */
const small = { at: [51, 108] };
export const heldX = (p) => { const q = GEAR[p.item] || small; return p.x + p.d * (q.hit || q.at)[0]; };
export const heldY = (p) => { const q = GEAR[p.item] || small; return feetY(p) + p.sit + (q.hit || q.at)[1]; };
/** how wide the thing in somebody's hand is to a poop */
export const heldR = (p) => { const q = GEAR[p.item]; return q && q.hit ? q.hit[2] : 17; };
export const canDodge = (p) => p.doing === 'walk' || p.doing === 'stand' || p.doing === 'queue' || p.doing === 'listen';

const REACT = ['freeze', 'fist', 'circle', 'freeze', 'fist'];
/** a poop has landed on somebody */
export function hitPerson(p) { p.hit = 3.4; p.how = p.role === 'cyclist' || p.sit ? (p.i % 2 ? 'freeze' : 'fist') : REACT[p.i % REACT.length]; p.flee = 0; p.alert = 0; p.splats++; if ((p.item === 'icecream' || p.item === 'hotdog') && p.i % 2) { p.how = 'drop'; } }

/** one fixed step of everybody. birds: those in the air frighten people */
export function stepPeople(run, dt) {
  const { people, rng, birds, pace, world } = run;
  for (const p of people) {
    p.g = world.at(p.x);
    if (p.jump > 0) p.jump -= dt; if (p.alert > 0) p.alert -= dt;
    // the umbrella: up a moment after it is wanted, and down again later
    if (p.up > 0) { p.up -= dt; if (p.up < T.umbrella - T.umbrellaIn) p.open = Math.min(1, p.open + dt * 6); } else if (p.open > 0) p.open = Math.max(0, p.open - dt * 4);
    let seen = 0; for (const b of birds) { if (b.sat) continue; const dx = Math.abs(b.x - p.x), dy = b.y - p.g - p.hy; if (dx < T.seeX && dy > -60 && dy < T.seeY) seen = Math.max(seen, (1.3 - 0.6 * dx / T.seeX) * (1.2 - 0.5 * Math.max(0, dy) / T.seeY)); }
    if (seen) p.seen += seen * dt; else if (p.seen > 0) p.seen = Math.max(0, p.seen - dt * 0.6);
    if (p.seen > pace.notice && p.alert <= 0 && p.hit <= 0) { p.alert = T.alert; p.seen = 0; run.emit('notice', p.i, p.x, headY(p)); if (p.item === 'umbrella') p.up = T.umbrella; else if (canDodge(p) && p.item !== 'pram') { p.flee = 0.9 + 0.5 * rng(); p.d = birds[0].x > p.x ? -1 : 1; } }
    if (p.hit > 0) { p.hit -= dt; if (p.how === 'circle') { p.ph += dt * 13; p.x += Math.cos(p.hit * 5.2) * 150 * dt; p.d = Math.cos(p.hit * 5.2) > 0 ? 1 : -1; } if (p.hit <= 0 && p.how === 'drop') p.item = ''; continue; }
    if (p.flee > 0) { p.flee -= dt; p.x += p.d * T.flee * dt; p.ph += T.flee * dt * 0.052; clampIn(p, world); continue; }
    switch (p.doing) {
      case 'walk': case 'jog': case 'cycle': {
        if (p.t > 0) { p.t -= dt; if (p.t <= 0) aim(p, rng, world); break; } const dx = p.goal - p.x; if (Math.abs(dx) < 8) { if (p.doing === 'walk') { p.t = p.role === 'waiter' ? rng.range(1.5, 4) : rng.range(3, 11); if (rng() < 0.4) p.d = -p.d; } else aim(p, rng, world); break; }
        p.d = dx > 0 ? 1 : -1; p.x += p.d * p.speed * dt; p.ph += p.speed * dt * (p.doing === 'jog' ? 0.045 : 0.062); clampIn(p, world); break;
      }
      case 'dance': p.ph += dt * 5; p.x = p.home + Math.sin(p.ph * 0.5) * 26; break;
      // somebody who was frightened out of the queue goes back to it
      case 'queue': case 'listen': if (Math.abs(p.x - p.home) > 6) { const s = p.home > p.x ? 1 : -1; p.d = s; p.x += s * 95 * dt; p.ph += 95 * dt * 0.062; } else p.d = -1; break;
      default: break;
    }
  }
}
/** nobody walks off the end; and those a card can name do not leave their stretch, however frightened they are */
function clampIn(p, W) { const a = p.mark ? W.zone[0] + 60 : 420, b = p.mark ? W.zone[1] - 60 : W.w - 420; if (p.x < a) { p.x = a; p.goal = a + 480; } else if (p.x > b) { p.x = b; p.goal = b - 480; } }
export { COATS, HAIR };
