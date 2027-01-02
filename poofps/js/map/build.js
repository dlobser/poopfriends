// The level kit and the compiler. A level paints shapes in order, a later one replaces what it covers; done() turns that into the
// map everybody reads. See CONTRACT.md 4.1 to 4.3. Mistakes are gathered and thrown together, each with the place in the level file.
import { THINGS, TEX, FRIENDS, PICKUPS, DECOR, PLAYER, KEYS, SKIES, MUSIC } from '../core/catalog.js';
import { arrange, triangulate, TICK } from './plane.js';
import { buildGrid, sectorAt } from './query.js';

const WALLS = new Set([...TEX.walls, 'sky']), FLATS = new Set(TEX.flats), TYPES = new Set(THINGS);
const PROPS = new Set(['floor', 'ceil', 'light', 'ftex', 'ctex', 'wall', 'step', 'drop', 'face', 'tag', 'fx', 'damage', 'secret', 'machine', 'same']);
const BASE = { floor: 0, ceil: 128, light: 180, ftex: 'floor_check', ctex: 'ceil_plaster', wall: 'tile_white' };
const MACHINES = {
  door: { need: ['open'], give: { open: 0, key: null, stay: false, speed: 120, wait: 4, by: 'use' }, by: ['use', 'tag'] },
  lift: { need: ['low', 'high'], give: { low: 0, high: 0, speed: 160, wait: 3, by: 'use' }, by: ['use', 'walk', 'tag'] },
  floor: { need: ['to'], give: { to: 0, speed: 60, by: 'tag' }, by: ['tag'] },
  ceil: { need: ['to'], give: { to: 0, speed: 60, by: 'tag' }, by: ['tag'] },
  crusher: { need: ['low'], give: { low: 0, speed: 60, by: 'tag' }, by: ['tag'] },
  light: { need: ['to'], give: { to: 0, by: 'tag' }, by: ['tag'] },
};
const num = (v) => typeof v === 'number' && Number.isFinite(v), pt = (p) => `(${p[0]}, ${p[1]})`, or = (l) => l.join(', ');
const isPoint = (p) => Array.isArray(p) && p.length === 2 && num(p[0]) && num(p[1]) && Math.abs(p[0]) <= 32768 && Math.abs(p[1]) <= 32768;
const tick = (p) => [Math.round(p[0] * TICK) + 0, Math.round(p[1] * TICK) + 0];
const even = (v) => Math.sign(v) * Math.round(Math.abs(v)) + 0;      // rounds the same way on both sides of nought

/** where in the level file a kit call stands: "test.js:42" */
function where(order, name) {
  for (const row of (new Error().stack || '').split('\n').slice(1)) { const m = /([^\s(@]+?)(?:\?[^:\s)]*)?:(\d+):\d+\)?$/.exec(row.trim()); if (m && !/\/map\/(build|index)\.js$/.test(m[1].replace(/\\/g, '/'))) return `${m[1].split(/[\\/]/).pop()}:${m[2]} L.${name}`; }
  return `call ${order} L.${name}`;
}
/** what is wrong with a polygon (in ticks), or null */
function fault(p) {
  const n = p.length, c = (a, b, q) => (b[0] - a[0]) * (q[1] - a[1]) - (b[1] - a[1]) * (q[0] - a[0]), show = (q) => pt([q[0] / TICK, q[1] / TICK]);
  for (let i = 0; i < n; i++) {
    const a = p[i], b = p[(i + 1) % n], d = p[(i + 2) % n]; if (a[0] === b[0] && a[1] === b[1]) return `has the point ${show(a)} twice in a row`;
    if (c(a, b, d) === 0 && (b[0] - a[0]) * (d[0] - b[0]) + (b[1] - a[1]) * (d[1] - b[1]) < 0) return `turns straight back on itself at ${show(b)}`;
    for (let j = i + 2; j < n; j++) {
      if ((j + 1) % n === i) continue; const e = p[j], f = p[(j + 1) % n];
      if (Math.max(a[0], b[0]) < Math.min(e[0], f[0]) || Math.max(e[0], f[0]) < Math.min(a[0], b[0]) || Math.max(a[1], b[1]) < Math.min(e[1], f[1]) || Math.max(e[1], f[1]) < Math.min(a[1], b[1])) continue;
      if (Math.sign(c(a, b, e)) * Math.sign(c(a, b, f)) <= 0 && Math.sign(c(e, f, a)) * Math.sign(c(e, f, b)) <= 0) return `crosses itself: the edge ${show(a)} to ${show(b)} meets ${show(e)} to ${show(f)}`;
    }
  }
  return null;
}

export function level({ id, title = id, music = 'm1', sky = 'day', par = 120, arena = false } = {}) {
  const shapes = [], sectors = [], lines = [], dress = [], things = [], wrong = []; let calls = 0;
  const say = (at, text) => { wrong.push(`${at}: ${text}`); };
  const known = (at, opts, names) => { for (const k of Object.keys(opts || {})) if (!names.includes(k)) say(at, `does not know "${k}" (it knows ${or(names)})`); };
  const tex = (at, name, set, what) => { if (name != null && !set.has(name)) say(at, `unknown ${set === FLATS ? 'floor or ceiling' : 'wall'} texture "${name}" for ${what}`); };
  const outline = (at, poly) => {
    if (!Array.isArray(poly) || poly.length < 3 || !poly.every(isPoint)) { say(at, 'needs a polygon: a list of three or more [x, y] points, none further out than 32768'); return null; }
    const p = poly.map(tick), bad = fault(p); if (bad) { say(at, `its polygon ${bad}`); return null; }
    let area = 0; p.forEach((a, i) => { const b = p[(i + 1) % p.length]; area += a[0] * b[1] - a[1] * b[0]; }); if (area === 0) { say(at, `its polygon from ${pt(poly[0])} has no area`); return null; }
    return area < 0 ? p.reverse() : p;
  };
  const ends = (at, a, b) => { if (!isPoint(a) || !isPoint(b)) { say(at, 'needs two points, [x, y] and [x, y]'); return false; } const p = tick(a), q = tick(b); if (p[0] === q[0] && p[1] === q[1]) { say(at, `both ends are at ${pt(a)}`); return false; } return true; };
  const engine = (at, m, s) => {
    if (m == null) return null; const kind = MACHINES[m.type]; if (!kind) { say(at, `unknown machine "${m && m.type}" (there is ${or(Object.keys(MACHINES))})`); return null; }
    known(at, m, ['type', ...Object.keys(kind.give)]); const r = { type: m.type, ...kind.give };
    for (const k of Object.keys(kind.give)) if (m[k] !== undefined) r[k] = m[k];
    for (const k of kind.need) if (!num(m[k])) say(at, `a ${m.type} machine needs "${k}", a number`);
    for (const k of ['speed', 'wait']) if (k in r && !(num(r[k]) && r[k] >= (k === 'speed' ? 1 : 0))) say(at, `"${k}" must be a number${k === 'speed' ? ' over 0' : ''}`);
    if (!kind.by.includes(r.by)) say(at, `a ${m.type} can be worked by ${or(kind.by)}, not "${r.by}"`);
    if (r.key != null && !KEYS.includes(r.key)) say(at, `unknown key "${r.key}" (there is ${or(KEYS)})`);
    if (m.type === 'door' && num(r.open) && r.open - s.floor < PLAYER.h) say(at, `the door opens to ${r.open}, only ${r.open - s.floor} over its floor: Kengo needs ${PLAYER.h}`);
    if (m.type === 'lift' && !(r.low < r.high)) say(at, `a lift needs low (${r.low}) under its floor (${r.high})`);
    if (m.type === 'crusher' && !(r.low < s.ceil)) say(at, `a crusher needs low (${r.low}) under its ceiling (${s.ceil})`);
    if (m.type === 'light' && !(r.to >= 0 && r.to <= 255)) say(at, 'light goes from 0 to 255');
    return r;
  };
  const sector = (at, props, poly, machine) => {
    known(at, props, [...PROPS]); const handle = { id: sectors.length, props: { ...props } }, s = { ...BASE };
    for (const [k, v] of Object.entries(props)) if (v !== undefined) s[k] = v;
    for (const k of ['floor', 'ceil', 'light']) if (!num(s[k])) { say(at, `"${k}" must be a number`); s[k] = BASE[k]; }
    if (s.light < 0 || s.light > 255) say(at, `light goes from 0 to 255, not ${s.light}`);
    if (s.ceil < s.floor) say(at, `its ceiling (${s.ceil}) is under its floor (${s.floor})`);
    tex(at, s.ftex, FLATS, 'ftex'); tex(at, s.ctex, FLATS, 'ctex'); for (const k of ['wall', 'step', 'drop', 'face']) tex(at, s[k], WALLS, k);
    if (s.fx != null && !['flicker', 'pulse', 'strobe'].includes(s.fx)) say(at, `unknown fx "${s.fx}" (there is flicker, pulse, strobe)`);
    if (s.damage != null && !(num(s.damage) && s.damage >= 0)) say(at, '"damage" must be a number');
    s.machine = engine(at, machine || s.machine, s); if (s.machine && s.machine.type === 'door') s.ceil = s.floor;
    else if (s.ceil === s.floor && !(s.machine && ['floor', 'ceil', 'lift'].includes(s.machine.type))) say(at, `has no height (floor and ceiling at ${s.floor}) and no machine to open it`);
    s.at = at; s.handle = handle; sectors.push(s); const p = outline(at, poly); if (p) shapes.push({ poly: p, sector: handle.id, wall: null, at }); else s.bad = true;
    return handle;
  };
  const doing = (at, on, o) => {
    const act = { on, tag: o.tag ?? null, once: !!o.once, done: false, exit: !!o.exit, secretExit: !!o.secretExit, teleport: o.teleport ?? null, wake: o.wake ?? null };
    if (!['use', 'walk'].includes(on)) say(at, `a line acts on "use" or "walk", not "${on}"`);
    if (act.tag == null && !act.exit && !act.secretExit && act.teleport == null && act.wake == null) say(at, 'does nothing: give it a tag, exit, secretExit, teleport or wake');
    return act;
  };
  const ACT = ['tag', 'once', 'exit', 'secretExit', 'teleport', 'wake'];

  const L = {
    box: (x, y, w, h) => [[x, y], [x + w, y], [x + w, y + h], [x, y + h]],
    /** a regular polygon, flat sides towards x and y when sides is a multiple of 4; turn (radians) turns it. Points are whole numbers. */
    ngon: (cx, cy, r, sides = 8, turn = 0) => Array.from({ length: sides }, (_, i) => { const a = turn + (i + 0.5) * Math.PI * 2 / sides; return [cx + even(Math.cos(a) * r), cy + even(Math.sin(a) * r)]; }),
    room(props, poly) {
      const at = where(++calls, 'room'); props ||= {};
      if (props.same) { const h = props.same, s = sectors[h.id]; if (!s || s.handle !== h) { say(at, '"same" must be what an earlier L.room gave back'); return h; } const p = outline(at, poly); if (p) shapes.push({ poly: p, sector: h.id, wall: null, at }); return h; }
      return sector(at, props, poly);
    },
    solid(poly, opts = {}) { const at = where(++calls, 'solid'); known(at, opts, ['wall']); tex(at, opts.wall, WALLS, 'wall'); const p = outline(at, poly); if (p) shapes.push({ poly: p, sector: -1, wall: opts.wall || null, at }); },
    wall(a, b, opts = {}) {
      const at = where(++calls, 'wall'); known(at, opts, ['tex', 'part', 'side', 'xoff', 'yoff', 'peg']); tex(at, opts.tex, WALLS, 'tex');
      if (!['all', 'mid', 'upper', 'lower', undefined].includes(opts.part)) say(at, `unknown part "${opts.part}"`); if (!['both', 'left', 'right', undefined].includes(opts.side)) say(at, `unknown side "${opts.side}"`); if (!['top', 'bottom', undefined].includes(opts.peg)) say(at, `peg is top or bottom, not "${opts.peg}"`);
      if (ends(at, a, b)) dress.push({ at, a, b, act: null, ...opts });
    },
    line(a, b, opts = {}) {
      const at = where(++calls, 'line'); known(at, opts, ['block', 'mid', 'act', 'name']); tex(at, opts.mid, WALLS, 'mid'); let act = null;
      if (opts.act) { known(at, opts.act, ['on', ...ACT]); act = doing(at, opts.act.on || 'walk', opts.act); }
      if (![undefined, false, true, 'body'].includes(opts.block)) say(at, `block is true (bodies and shots) or 'body' (bodies only), not "${opts.block}"`);
      if (!opts.block && !opts.mid && !act && !opts.name) say(at, 'does nothing: give it block, mid, act or name'); if (ends(at, a, b)) lines.push({ at, a, b, block: opts.block || false, mid: opts.mid || null, act, name: opts.name || null });
    },
    door(props, poly, opts = {}) {
      const at = where(++calls, 'door'); known(at, opts, ['key', 'stay', 'speed', 'wait', 'tag', 'by']); const { tag, ...m } = opts, p = { ...BASE, ...props };
      return sector(at, { ...props, ...(tag !== undefined ? { tag } : {}) }, poly, { type: 'door', open: p.ceil, ...m, by: m.by || (tag != null ? 'tag' : 'use') });
    },
    lift(props, poly, opts = {}) {
      const at = where(++calls, 'lift'); known(at, opts, ['low', 'wait', 'speed', 'tag', 'by']); const { tag, ...m } = opts, p = { ...BASE, ...props };
      return sector(at, { ...props, ...(tag !== undefined ? { tag } : {}) }, poly, { type: 'lift', high: p.floor, ...m, by: m.by || (tag != null ? 'tag' : 'use') });
    },
    switch(a, b, opts = {}) { press(where(++calls, 'switch'), a, b, opts); },
    exitSwitch(a, b, opts = {}) { press(where(++calls, 'exitSwitch'), a, b, { tex: 'switch_exit', exit: true, ...opts }); },
    trigger(a, b, opts = {}) { const at = where(++calls, 'trigger'); known(at, opts, [...ACT, 'name']); const act = doing(at, 'walk', opts); if (ends(at, a, b)) lines.push({ at, a, b, block: false, mid: null, act, name: opts.name || null, walk: true }); },
    thing(type, x, y, opts = {}) {
      const at = where(++calls, `thing('${type}')`); if (!TYPES.has(type)) return say(at, `unknown thing "${type}"`); if (!num(x) || !num(y)) return say(at, 'needs x and y');
      if (![undefined, 1, 2, 3].includes(opts.skill)) say(at, `skill is 1, 2 or 3, not ${opts.skill}`); if (opts.angle !== undefined && !num(opts.angle)) say(at, 'angle must be a number (radians)');
      things.push({ at, t: { ...opts, type, x, y, angle: opts.angle ?? 0, skill: opts.skill ?? 1, ambush: !!opts.ambush, name: opts.name ?? null, z: opts.z ?? null } });
    },
    /** compiles and checks. { loose: true } leaves out the checks of sense (a player, tags, machines): for tests */
    done(opts = {}) {
      if (!opts.loose) { if (typeof id !== 'string' || !id) say('L.level', 'needs an id'); if (!SKIES.includes(sky)) say('L.level', `unknown sky "${sky}" (there is ${or(SKIES)})`); if (!MUSIC.includes(music)) say('L.level', `unknown music "${music}"`); }
      const map = { id, title, music, sky, par, arena: !!arena, ...compile({ shapes, sectors, lines, dress }, say), things: [], spots: {}, stats: null };
      const ats = place(map, things, say); map.grid = buildGrid(map); if (!opts.loose) { sense(map, say); standing(map, ats, say); }
      map.stats = { friends: [1, 2, 3].map((k) => map.things.filter((t) => FRIENDS[t.type] && t.skill <= k).length), items: map.things.filter((t) => PICKUPS[t.type]).length, secrets: map.sectors.filter((s) => s.secret).length };
      if (wrong.length) { const e = new Error(`level ${id}: ${wrong.length} ${wrong.length === 1 ? 'mistake' : 'mistakes'}\n  ${wrong.join('\n  ')}`); e.mistakes = wrong.slice(); throw e; }
      return map;
    },
  };
  const press = (at, a, b, opts) => { known(at, opts, ['tex', 'part', 'side', ...ACT]); const t = opts.tex || 'switch_off'; tex(at, t, WALLS, 'tex'); const act = doing(at, 'use', opts); if (ends(at, a, b)) dress.push({ at, a, b, tex: t, part: opts.part, side: opts.side, act }); };
  return L;
}

// ---- from paint to sectors, lines and triangles
const TAGS = (e, pick) => e.tags.find(pick);
function compile({ shapes, sectors, lines, dress }, say) {
  const pins = []; for (const d of dress) { const p = tick(d.a), q = tick(d.b), v = [q[0] - p[0], q[1] - p[1]]; pins.push({ p, d: v }, { p: q, d: v }); }
  const g = arrange(shapes.map((s) => s.poly), lines.map((l) => [tick(l.a), tick(l.b)]), pins), { X, Y } = g, of = (s) => (s < 0 ? -1 : shapes[s].sector);
  // 1. the edges that matter, front on the left
  let all = [];
  for (const e of g.edges) {
    const l = of(e.left), r = of(e.right), own = [...new Set(e.tags.filter((t) => t.src.shape < 0).map((t) => t.src.line))].sort((a, b) => a - b); if (l < 0 && r < 0) continue; if (l === r && !own.length) continue;
    const top = Math.max(e.left, e.right), lead = (e.left !== e.right && TAGS(e, (t) => t.src.shape === top)) || TAGS(e, (t) => t.src.shape < 0) || e.tags[0], side = (s) => (e.left !== e.right && TAGS(e, (t) => t.src.shape === s)) || lead;
    const keep = l < 0 ? false : r < 0 ? true : lead.dir > 0, [a, b, f, k] = keep ? [e.a, e.b, e.left, e.right] : [e.b, e.a, e.right, e.left];
    all.push({ a, b, f: of(f), k: of(k), solid: k, sf: side(f).src, sk: side(k).src, own });
  }
  // 2. join straight runs of one painted edge where nothing meets them
  const at = new Map(), touch = (v, l) => { if (!at.has(v)) at.set(v, []); at.get(v).push(l); };
  for (const l of all) { touch(l.a, l); touch(l.b, l); }
  for (const [v, two] of at) {
    if (two.length !== 2 || g.pinned.has(v)) continue; let [p, q] = two; if (p.b !== v) [p, q] = [q, p]; if (p.b !== v || q.a !== v || p === q) continue;
    if (p.f !== q.f || p.k !== q.k || p.sf !== q.sf || p.sk !== q.sk || p.own.join() !== q.own.join() || (p.k < 0 && shapes[p.solid]?.wall !== shapes[q.solid]?.wall)) continue;
    const ax = X[v] - X[p.a], ay = Y[v] - Y[p.a], bx = X[q.b] - X[v], by = Y[q.b] - Y[v]; if (ax * by !== ay * bx || ax * bx + ay * by < 0) continue;
    p.b = q.b; q.dead = true; const end = at.get(q.b); end[end.indexOf(q)] = p;
  }
  all = all.filter((l) => !l.dead);
  // 3. sectors that can be seen
  const seen = new Set(all.flatMap((l) => (l.k < 0 ? [l.f] : [l.f, l.k]))), index = new Map(), res = [];
  const warnings = [];
  sectors.forEach((s, i) => {
    if (!seen.has(i)) { s.handle.id = -1; if (!s.bad) { if (s.machine || s.secret || s.tag != null) say(s.at, 'is painted over completely by later shapes'); else warnings.push(`${s.at}: is painted over completely by later shapes`); } return; }
    index.set(i, res.length); s.handle.id = res.length;
    res.push({ i: res.length, floor: s.floor, ceil: s.ceil, light: s.light, floor0: s.floor, ceil0: s.ceil, light0: s.light, ftex: s.ftex, ctex: s.ctex, tag: s.tag ?? null, fx: s.fx || null, damage: s.damage || 0, secret: !!s.secret, found: false, machine: s.machine, tris: null, lines: [], box: null, near: [], at: s.at });
  });
  for (const t of g.tiny) { if (t.shape < 0) warnings.push(`a sliver of solid, ${t.area.toFixed(2)} square units, at (${t.x}, ${t.y}): two shapes nearly meet there`); else if (shapes[t.shape]) warnings.push(`${shapes[t.shape].at}: only a sliver of it shows at (${t.x}, ${t.y}), ${t.area.toFixed(2)} square units`); }
  const range = (i) => { const s = sectors[i], m = s.machine; let f = [s.floor, s.floor], c = [s.ceil, s.ceil]; if (m) { if (m.type === 'door') c = [s.floor, m.open]; if (m.type === 'lift') f = [m.low, m.high]; if (m.type === 'floor') f = [Math.min(s.floor, m.to), Math.max(s.floor, m.to)]; if (m.type === 'ceil') c = [Math.min(s.ceil, m.to), Math.max(s.ceil, m.to)]; if (m.type === 'crusher') c = [m.low, s.ceil]; } return { f, c }; };
  // 4. lines with their sides and textures
  const out = [], owners = lines.map(() => []);
  for (const l of all) {
    const x1 = X[l.a] / TICK, y1 = Y[l.a] / TICK, x2 = X[l.b] / TICK, y2 = Y[l.b] / TICK, dx = x2 - x1, dy = y2 - y1, len = Math.hypot(dx, dy);
    // the texture column at the left end of the piece as its viewer sees it: how far along its painted edge that is
    const xoff = (src, x, y, ux, uy) => { const p = Math.min((src.ax / TICK) * ux + (src.ay / TICK) * uy, (src.bx / TICK) * ux + (src.by / TICK) * uy), o = x * ux + y * uy - p; return Math.round(o * 1000) / 1000; };
    const side = (me, other, back) => {
      const s = sectors[me], r = { sector: index.get(me), upper: null, mid: null, lower: null, xoff: back ? xoff(l.sk, x1, y1, dx / len, dy / len) : xoff(l.sf, x2, y2, -dx / len, -dy / len), yoff: 0, peg: 'top' };
      if (other < 0) { r.mid = (l.solid >= 0 && shapes[l.solid].wall) || s.wall; if (s.machine && ['door', 'ceil', 'crusher'].includes(s.machine.type)) r.peg = 'bottom'; }
      else if (me !== other) { const a = range(me), b = range(other), o = sectors[other]; if (b.f[1] > a.f[0]) r.lower = o.step || o.wall; if (b.c[0] < a.c[1]) r.upper = s.ctex === 'sky' && o.ctex === 'sky' ? 'sky' : (o.machine && o.machine.type === 'door' && o.face) || o.drop || o.face || o.wall; }
      return r;
    };
    const line = { i: out.length, x1, y1, x2, y2, dx, dy, len, nx: -dy / len + 0, ny: dx / len + 0, front: side(l.f, l.k, false), back: l.k < 0 ? null : side(l.k, l.f, true), block: false, act: null, seen: false, name: null };
    for (const o of l.own) {
      const d = lines[o]; owners[o].push(line); if (!line.back) continue;
      if (d.block && line.block !== true) line.block = d.block; if (d.name) line.name = d.name; if (d.mid) { line.front.mid = line.back.mid = d.mid; line.front.peg = line.back.peg = 'bottom'; } // bars and railings stand on the floor
      if (d.act) { if (line.act) say(d.at, `a piece of it at (${x1}, ${y1}) already does something: two triggers on one line`); line.act = d.act; }
    }
    out.push(line);
  }
  lines.forEach((d, i) => { if (!owners[i].length) say(d.at, `the line ${pt(d.a)} to ${pt(d.b)} lies in solid`); else if (!owners[i].some((l) => l.back)) say(d.at, `the line ${pt(d.a)} to ${pt(d.b)} runs along a solid wall: nobody can cross it or look through it`); });
  // 5. dress walls
  for (const d of dress) {
    const vx = d.b[0] - d.a[0], vy = d.b[1] - d.a[1], n = Math.hypot(vx, vy), ux = vx / n, uy = vy / n; let done = 0, near = 0;
    for (const l of out) {
      let on = true; for (const [x, y] of [[l.x1, l.y1], [l.x2, l.y2]]) { const s = (x - d.a[0]) * ux + (y - d.a[1]) * uy, o = (x - d.a[0]) * uy - (y - d.a[1]) * ux; if (s < -0.8 || s > n + 0.8 || Math.abs(o) > 0.8) { on = false; break; } }
      if (!on || Math.abs(l.dx * ux + l.dy * uy) < 0.5 * l.len) continue; near++;
      const same = l.dx * ux + l.dy * uy > 0;
      for (const [s, back] of [[l.front, false], [l.back, true]]) {
        if (!s || (d.side === 'left' && back === same) || (d.side === 'right' && back !== same)) continue; const part = d.part || 'all';
        const parts = (part === 'all' ? (l.back ? ['upper', 'lower'] : ['mid']) : [part]).filter((p) => (p === 'mid' ? true : s[p] != null)); if (!parts.length) continue; done++;
        if (d.tex) { for (const p of parts) s[p] = d.tex; const [x, y] = back ? [l.x1, l.y1] : [l.x2, l.y2], along = (x - d.a[0]) * ux + (y - d.a[1]) * uy; s.xoff = Math.max(0, Math.round((back === same ? along : n - along) * 1000) / 1000); }
        s.xoff += d.xoff || 0; s.yoff += d.yoff || 0; if (d.peg) s.peg = d.peg; if (d.act) { if (l.act && l.act !== d.act) say(d.at, `the wall at (${l.x1}, ${l.y1}) already does something`); l.act = d.act; }
      }
    }
    if (!done) say(d.at, near ? `the line ${pt(d.a)} to ${pt(d.b)} has no ${d.part && d.part !== 'all' ? d.part + ' ' : ''}wall on that side` : `no wall lies between ${pt(d.a)} and ${pt(d.b)}`);
  }
  // u1, u2: the texture column at point 1 and point 2, so nobody has to work out which way it runs
  for (const l of out) { l.front.u2 = l.front.xoff; l.front.u1 = l.front.xoff + l.len; if (l.back) { l.back.u1 = l.back.xoff; l.back.u2 = l.back.xoff + l.len; } }
  // 6. floors
  const loops = res.map(() => []), inv = new Map([...index].map(([k, v]) => [k, v]));
  all.forEach((l, i) => {
    const a = res[inv.get(l.f)]; a.lines.push(i); if (l.k >= 0 && l.k !== l.f) { const b = res[inv.get(l.k)]; b.lines.push(i); if (!a.near.includes(b.i)) a.near.push(b.i); if (!b.near.includes(a.i)) b.near.push(a.i); loops[b.i].push([l.b, l.a]); }
    if (l.k !== l.f) loops[a.i].push([l.a, l.b]);
  });
  for (const s of res) {
    const t = triangulate(X, Y, loops[s.i]); s.tris = new Float32Array(t.length * 2); t.forEach((v, i) => { s.tris[i * 2] = X[v] / TICK; s.tris[i * 2 + 1] = Y[v] / TICK; });
    const b = [Infinity, Infinity, -Infinity, -Infinity]; for (const [v] of loops[s.i]) { b[0] = Math.min(b[0], X[v] / TICK); b[1] = Math.min(b[1], Y[v] / TICK); b[2] = Math.max(b[2], X[v] / TICK); b[3] = Math.max(b[3], Y[v] / TICK); } s.box = b;
  }
  return { sectors: res, lines: out, warnings };
}

// ---- things
const tall = (type) => (type === 'player' || type === 'spot' ? PLAYER.h : FRIENDS[type] ? FRIENDS[type].h : 24);
function place(map, things, say) {
  const ats = [];
  for (const { at, t } of things) {
    if (t.type === 'spot') { if (!t.name) say(at, 'a spot needs a name'); else if (map.spots[t.name]) say(at, `there are two spots called "${t.name}"`); map.spots[t.name] = { x: t.x, y: t.y, angle: t.angle }; ats.push([at, t]); continue; }
    map.things.push(t); ats.push([at, t]);
  }
  return ats;
}
function standing(map, ats, say) {
  for (const [at, t] of ats) {
    const s = sectorAt(map, t.x, t.y), h = tall(t.type); if (!s) { say(at, `(${t.x}, ${t.y}) is in solid`); continue; }
    if (s.ceil - s.floor < h && !t.unreachable) say(at, `no headroom at (${t.x}, ${t.y}): ${s.ceil - s.floor} high, it needs ${h} (the ${s.at})`);
  }
}
function sense(map, say) {
  const players = map.things.filter((t) => t.type === 'player').length; if (players !== 1) say('L.done', players ? `there are ${players} players, there must be one` : "there is no player: L.thing('player', x, y)");
  const acts = [...new Set(map.lines.map((l) => l.act).filter(Boolean))], called = new Set(acts.map((a) => a.tag).filter((t) => t != null)), woken = new Set(acts.map((a) => a.wake).filter((t) => t != null));
  const at = (a) => { const l = map.lines.find((l) => l.act === a); return `the ${a.on === 'use' ? 'switch' : 'trigger'} at (${l.x1}, ${l.y1}) to (${l.x2}, ${l.y2})`; };
  for (const a of acts) {
    if (a.tag != null && !map.sectors.some((s) => s.tag === a.tag && s.machine)) say(at(a), `calls tag "${a.tag}", but no sector with that tag has a machine`);
    if (a.wake != null && !map.things.some((t) => FRIENDS[t.type] && sectorAt(map, t.x, t.y)?.tag === a.wake)) say(at(a), `wakes tag "${a.wake}", but no friend stands in a sector with that tag`);
    if (a.teleport != null && !map.spots[a.teleport]) say(at(a), `teleports to "${a.teleport}", but there is no spot with that name`);
  }
  for (const s of map.sectors) {
    if (s.tag != null && !(s.machine && called.has(s.tag)) && !woken.has(s.tag)) say(s.at, `has the tag "${s.tag}", but nothing ${s.machine ? 'calls' : 'wakes'} it`);
    const m = s.machine; if (!m) continue;
    if (m.by === 'tag' && s.tag == null) say(s.at, `its ${m.type} is worked by a tag but it has none: nobody can work it`);
    if (m.by === 'use' && !map.lines.some((l) => l.back && !l.block && (l.front.sector === s.i) !== (l.back.sector === s.i))) say(s.at, `nobody can get at this ${m.type}: it touches no other room`);
  }
}
