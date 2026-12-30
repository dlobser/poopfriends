// Is the player ever held? No boss rests at a wall, and nobody is pinned between one and a wall (contract R9, "the Washer at the wall").
// node dev/world-pinned-test.mjs [stages: all, or laundry,sump,...] [seeds: 1-12]     SECS=120; WORLD, LEVEL, ROOMS: see world-rooms.mjs
// node dev/world-pinned-test.mjs walls [seeds]     the Washer put at each side wall in each of its states, him in every place there: how long till he is out in the open, how long it stays, how soon he can do it harm
// A runner who cannot die goes from corner to corner of the floor in real generated rooms, waits there up to 8 s, and then wants to be somewhere else: he runs, and jumps when something is in the way; when that does not help for a second he tries the other way, by turns, and eats.
//   held:   the longest time he wanted to go and stayed within 40 px, either way, with the boss within 60 px of him. The runner is simple: heaps of food, pits and low ledges hold him for some seconds, so this is a number to compare with, and 12 s is the alarm
//   cut:    the longest time the boss stood between him and where he wanted to go while he was on the floor with less than 250 px between it and the wall behind him
//   parked: the longest time the boss, awake and up, stood still with its side less than 100 px from a wall
import { room } from './world-rooms.mjs';
const DT = 1 / 60, SECS = +(process.env.SECS || 120), ALL = ['sump', 'wall', 'boiler', 'laundry', 'drain', 'bath'];
const HALF = { mushroom: 130, monkey: 150, stoker: 90, washer: 138, shark: 115, hand: 100 }, FREE = ['mushroom', 'monkey', 'hand'], DOWN = ['out', 'sleep'];       // FREE: may be at a wall. The mushroom is rooted in the middle, the monkey can be hurt from anywhere and leaves room at a wall (roomAt), the hand hangs in the air and is in nobody's way
export const inside = (w) => { const A = w.level.arena; w.debug.toBoss(); w.debug.teleport(A.door.x0 > 640 ? A.door.x0 - 60 : A.door.x1 + 60, A.floor); };
export function runner(w, seed, secs = SECS) {
  const A = w.level.arena, h = w.hero, b = w.boss; let dice = seed * 7919 + 13; const roll = () => (dice = dice * 16807 % 2147483647) / 2147483647;
  let goal = b.x < (A.x0 + A.x1) / 2 ? A.x0 + 330 : A.x1 - 330, wait = 0, held = 0, ax = 0, ay = 0, still = 0, bx = b.x, parked = 0, jam = 0, cut = 0; const worst = { held: 0, cut: 0, where: '', at: '', parked: 0, when: '', holds: 0 };
  inside(w);
  for (let i = 0; i < secs * 60; i++) {
    h.hearts = 4; if (b.hp < 60) b.hp = 100; if (w.state !== 'play' || h.y > A.floor + 30) { if (h.y > A.floor + 30) inside(w); }
    const o = { x: 0, y: 0, jump: false, eat: false }, d = goal - h.x;
    if (wait > 0) { if ((wait -= DT) <= 0) { const r = roll(); goal = r < .4 ? A.x0 + 16 : r < .8 ? A.x1 - 16 : A.x0 + 200 + roll() * (A.x1 - A.x0 - 400); ax = h.x; ay = h.y; held = 0; } }
    else if (Math.abs(d) < 14 && h.onGround) wait = .1 + roll() * 8;
    else { o.x = Math.sign(d) * (held > 1 && held % 2 > 1 ? -1 : 1); jam = Math.abs(h.vx) < 60 ? jam + 1 : 0; o.jump = jam > 6 && i % 40 < 24; o.eat = held > 2; o.aim = { x: h.x + o.x * 60, y: h.y - 24 };
      if (Math.abs(h.x - ax) > 40 || Math.abs(h.y - ay) > 130) { ax = h.x; ay = h.y; held = 0; } else if (b.awake && Math.abs(h.x - b.x) < HALF[b.kind] + 60) { held += DT; if (held > worst.held) { worst.held = held; worst.at = `${b.state}, he at ${h.x.toFixed(0)}, ${(A.floor - h.y).toFixed(0)} up, it at ${b.x.toFixed(0)}, second ${(i / 60).toFixed(0)}`; } if (Math.abs(held - 3) < DT / 2) worst.holds++; } }
    if (process.env.TRACE && held > 1 && i % 15 === 0) console.log(`${(i / 60).toFixed(1)} ${b.state} ${b.x.toFixed(0)} he ${h.x.toFixed(0)} up ${(A.floor - h.y).toFixed(0)} v ${h.vx.toFixed(0)},${h.vy.toFixed(0)} wants ${o.x}${o.jump ? ' jump' : ''}${o.eat ? ' eat' : ''} goal ${goal.toFixed(0)}`); w.step(DT, o); w.events.length = 0;
    const left = h.x < b.x, room2 = (left ? b.x - A.x0 : A.x1 - b.x) - HALF[b.kind], pent = b.awake && !DOWN.includes(b.state) && wait <= 0 && h.y > A.floor - 60 && room2 < 250 && (goal - b.x) * (h.x - b.x) < 0 && b.y > A.floor - 60; cut = pent ? cut + DT : 0; if (cut > worst.cut) { worst.cut = cut; worst.where = `${b.state}, he at ${h.x.toFixed(0)}, it at ${b.x.toFixed(0)}, second ${(i / 60).toFixed(0)}`; }
    const edge = Math.min(b.x - A.x0, A.x1 - b.x) - HALF[b.kind] < 100, up = b.awake && !DOWN.includes(b.state);
    if (up && edge && Math.abs(b.x - bx) < 1) { parked += DT; if (parked > worst.parked) { worst.parked = parked; worst.when = `at ${b.x.toFixed(0)} in ${b.state}`; } } else { parked = 0; bx = b.x; }
  }
  return worst;
}
/** the Washer at a side wall (side -1, 1) in a state, him at (x, y): seconds till he is past it (60 px of floor or a ledge between them, on the open side), and till it has gone from the wall */
export function atWall(seed, side, state, x, y) {
  const w = room('laundry', seed), A = w.level.arena, b = w.boss, h = w.hero; inside(w); w.debug.boss('idle'); b.x = side < 0 ? A.x0 + 158 : A.x1 - 158; w.debug.teleport(x, y); if (state !== 'idle') w.debug.boss(state); else w.debug.M.t = 2.4; w.debug.safe = 0;
  let out = 99, gone = 99, low = 0, x0 = h.x, still = 0; for (let i = 0; i < 60 * 25 && (out > 98 || gone > 98); i++) {
    h.hearts = 4; const a = (h.x - b.x) * -side; if (out > 98 && (a > 138 + 20 || a < -330 || (h.onGround && h.y < A.floor - 138 && a > -40))) out = i / 60; if (gone > 98 && Math.min(b.x - A.x0, A.x1 - b.x) - 138 > 100) gone = i / 60;
    low = Math.abs(h.vx) < 40 ? low + 1 : 0; if (Math.abs(h.x - x0) > 30) { x0 = h.x; still = 0; } else still++; const back = still > 45 && still % 60 < 18 ? -1 : 1;       // blocked: he jumps, eats, takes a step back and tries again
    w.step(DT, out > 98 ? { x: -side * back, jump: low > 6 && i % 40 < 24, eat: still > 30, aim: { x: h.x - side * 60, y: h.y - 24 } } : {}); w.events.length = 0; }
  return { out, gone };
}
/** somebody with a full belly starts at (x, y) while it rests at bx: seconds till it has lost health or its wash is dirtier. The quicker of two: the careful player, who goes up a ledge first, and one who just walks up to it and shoots at the door */
export async function harmed(seed, bx, x, y) {
  const { fighter } = await import('./world-laundry-test.mjs'), { lob } = await import('./world-boiler-test.mjs'), go = (careful) => { const w = room('laundry', seed), b = w.boss; inside(w); w.debug.boss('idle'); b.x = bx; w.debug.teleport(x, y); w.debug.fill(8); w.debug.M.t = 1; w.debug.safe = 0; const h = w.hero, think = careful ? fighter(w, 12) : () => { const d = b.door, a = lob(w.debug.occ, h.x, h.y, d.x, d.y, 48); return (Math.abs(d.x - h.x) < 440 && a && (h.onGround || h.y > w.level.arena.floor - 40)) ? { fire1: true, aim: a } : { x: Math.sign(b.x - h.x), jump: Math.abs(h.vx) < 40 && i % 40 < 24 }; }, hp = b.hp; let i = 0; for (; i < 60 * 40 && b.hp >= hp && b.dirt <= 0; i++) { w.hero.hearts = 4; w.step(DT, think()); w.events.length = 0; } return i / 60; }; return Math.min(go(true), go(false));
}
if (process.argv[1]?.endsWith('world-pinned-test.mjs') && process.argv[2] === 'walls') {
  const [a, z = a] = (process.argv[3] || '1-12').split('-').map(Number), mean = (l) => l.reduce((p, q) => p + q, 0) / l.length, line = (k, l) => `${k}: mean ${mean(l).toFixed(1)}, most ${Math.max(...l) > 98 ? 'never in 25 s' : Math.max(...l).toFixed(1)}${l.some(v => v > 98) ? `, never ${l.filter(v => v > 98).length} of ${l.length}` : ''}`, out = {}, gone = {}, hurt = {}; const put = (o, k, v) => (o[k] ||= []).push(v);
  for (let s = a; s <= z; s++) { const w = room('laundry', s), A = w.level.arena; for (const side of [-1, 1]) { const X = (d) => side < 0 ? A.x0 + d : A.x1 - d, spots = { 'in the corner': [X(28), A.floor], 'under it': [X(150), A.floor], 'on the open side': [X(330), A.floor] }; for (const l of A.ledges) if ((l.x0 + l.x1) / 2 < 640 === side < 0) spots[`on the ledge at ${Math.round((A.floor - l.y) / 10) * 10}`] = [(l.x0 + l.x1) / 2, l.y];
    for (const k in spots) { for (const st of ['idle', 'fill', 'spit', 'hop', 'stun', 'spin']) { const r = atWall(s, side, st, ...spots[k]); put(out, k, r.out); if (st !== 'fill' && st !== 'spit') put(gone, st, r.gone); } for (const d of [158, 340, 600]) put(hurt, k + (d === 158 ? ', it at the wall' : d === 340 ? ', it out from the wall' : ', it in the middle'), await harmed(s, X(d), ...spots[k])); } } }
  console.log('seconds till he is in the open:'); for (const k in out) console.log('  ' + line(k, out[k])); console.log('seconds till it has left the wall, begun there in (it never fills or spits there by itself):'); for (const k in gone) console.log('  ' + line(k, gone[k])); console.log('seconds till a careful player has hurt it or dirtied its wash, from:'); for (const k in hurt) console.log('  ' + line(k, hurt[k]));
  const h = Math.max(...Object.values(hurt).map(mean)), o = Math.max(...Object.values(out).flat()), g = Math.max(...Object.values(gone).flat()); console.log(o < 4.5 && g < 2.5 && h < 5 ? 'ok' : 'LOOK'); process.exitCode = o < 4.5 && g < 2.5 && h < 5 ? 0 : 1;
} else if (process.argv[1]?.endsWith('world-pinned-test.mjs')) {
  const ids = !process.argv[2] || process.argv[2] === 'all' ? ALL : process.argv[2].split(','), [a, z = a] = (process.argv[3] || '1-12').split('-').map(Number); let bad = 0;
  for (const id of ids) { const l = []; let kind = ''; for (let s = a; s <= z; s++) { const w = room(id, s); kind = w.boss.kind; l.push({ s, ...runner(w, s) }); }
    const H = l.reduce((p, q) => q.held > p.held ? q : p), P = l.reduce((p, q) => q.parked > p.parked ? q : p), Q = l.reduce((p, q) => q.cut > p.cut ? q : p), ok = H.held < 12 && Q.cut < 2.5 && (P.parked < 1 || FREE.includes(kind)); if (!ok) bad++;
    console.log(`${ok ? 'ok   ' : 'LOOK '}${kind} (${id}), ${l.length} rooms of ${SECS} s: held ${H.held.toFixed(1)} s at most (seed ${H.s}: ${H.at}), over 3 s ${l.reduce((n, q) => n + q.holds, 0)} times; cut off ${Q.cut.toFixed(1)} s at most (seed ${Q.s}: ${Q.where}); parked at a wall ${P.parked.toFixed(1)} s at most (seed ${P.s}: ${P.when})`); }
  process.exitCode = bad ? 1 : 0;
}
