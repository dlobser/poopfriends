// What a controller says, whatever it is. A browser only promises an order of buttons when `mapping` is 'standard'; many pads (old PlayStation ones on an
// adapter, cheap USB ones) come with mapping '' and then the triggers may be axes, the d-pad a hat (one axis with nine values) or the two axes a stick
// would have, and there may be no sticks or triggers at all. This makes one record of each, as sure as it can be, and guesses at nothing else:
// the face buttons keep their numbers (0..3 = a b x y), as in /menu/pad.js, so a pad works the same in the menus and in play.
//   { index, b: { a, b, x, y, lb, rb, lt, rt, select, start }, walk: [x, y], dir: [x, y] (the d-pad), right: [x, y], two, names }
//   two: it has a d-pad AND a stick that has been seen to move, so the d-pad is free for something else than walking.
const DEAD = 0.22, ON = 0.55, NAMES = { a: 'A', b: 'B', x: 'X', y: 'Y', lb: 'LB', rb: 'RB', lt: 'LT', rt: 'RT', select: 'Select', start: 'Start' };
const SONY = { lb: 'L1', rb: 'R1', lt: 'L2', rt: 'R2' }, CROSS = '\u2715', RING = '\u25CB', BOX = '\u25A1', TRI = '\u25B3';
/** the pads whose maker we can tell from the id say it in their own signs (the order is the one those pads report) */
function namesOf(g, std) {
  const id = String(g.id || '');
  if (/054c|dualshock|dualsense|playstation/i.test(id)) return std ? { ...NAMES, ...SONY, a: CROSS, b: RING, x: BOX, y: TRI } : { ...NAMES, ...SONY, a: BOX, b: CROSS, x: RING, y: TRI };
  if (/vendor: ?0810|^0*810-/i.test(id) && !std) return { ...NAMES, a: TRI, b: RING, x: CROSS, y: BOX, lb: 'L2', rb: 'R2', lt: 'L1', rt: 'R1' };      // the PlayStation-to-USB adapter
  return NAMES;
}
const hatOf = (v) => { const k = (v + 1) * 3.5, n = Math.round(k); return n < 0 || n > 7 || Math.abs(k - n) > 0.06 ? null : [[0, -1], [1, -1], [1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1]][n]; };
const sign = (v) => (v > ON ? 1 : v < -ON ? -1 : 0);

export function createPadReader() {
  const known = new Map();          // what has been learnt about each pad since it was plugged in
  return function read(g) {
    const ax = g.axes || [], n = (g.buttons || []).length, at = (i) => (Number.isFinite(ax[i]) ? ax[i] : 0), std = g.mapping === 'standard'; let k = known.get(g.index);
    if (!k || k.id !== g.id || k.n !== n || k.std !== std) {
      known.set(g.index, k = { id: g.id, n, std, stick: false, hat: -1, trig: [], names: namesOf(g, std) });
      if (!std) for (let i = 2; i < ax.length; i++) if (at(i) <= -0.9 && at(i) >= -1.01 && i !== 9) k.trig.push(i);      // an axis that rests at one end is a trigger (seen first with nothing pulled)
      if (!std && ax.length >= 10) k.hat = 9;
    }
    if (!std && k.hat < 0) for (let i = 2; i < ax.length; i++) if (at(i) > 1.05) k.hat = i;      // only a hat at rest is ever more than 1
    const b = (i) => { const q = g.buttons[i]; return !!(q && (q.pressed || q.value > 0.4)); }, trig = (i) => k.trig.length > i && at(k.trig[i]) > -0.3;
    const few = k.trig.length > 1 && n <= 11;      // both triggers are axes and few buttons: then 6 and 7 are Select and Start (an Xbox pad without the standard order)
    const o = { index: g.index, names: k.names, b: { a: b(0), b: b(1), x: b(2), y: b(3), lb: b(4), rb: b(5), lt: (!few && b(6)) || trig(0), rt: (!few && b(7)) || trig(1), select: few ? b(6) : b(8), start: few ? b(7) : b(9) } };

    // the d-pad, if it is something else than the first two axes
    let d = null; const pair = !std && k.hat < 0 && ax.length === 8;      // (Linux: the d-pad as two axes of its own)
    if (std || (k.hat < 0 && !pair && n >= 16)) d = [b(15) - b(14), b(13) - b(12)]; else if (k.hat >= 0) d = hatOf(at(k.hat)) || [0, 0]; else if (pair) d = [sign(at(6)), sign(at(7))];
    const x = at(0), y = at(1), l = Math.hypot(x, y);
    if (d && l > DEAD) k.stick = k.stick || (std && l > 0.5) || [x, y].some((v) => Math.abs(v) > 0.15 && Math.abs(v) < 0.95);      // (a d-pad that comes as these axes is only ever 0 or 1)
    o.two = !!d && k.stick; o.dir = d || [0, 0];
    o.walk = l > DEAD ? [x, y].map((v) => v / l * Math.min(1, (l - DEAD) / (0.92 - DEAD))) : [0, 0];
    const rest = std ? [2, 3] : [2, 3, 4, 5].filter((i) => i < ax.length && i !== k.hat && !k.trig.includes(i)); o.right = rest.length > 1 ? [at(rest[0]), at(rest[1])] : [0, 0];
    return o;
  };
}
