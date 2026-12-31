// Poople: what is on the screen and when. The match answers at once; this plays its answers one after the other (a queue of steps) and is `busy` until it is
// through. Writes a list of sprites in SHEET units in the order they are drawn, and `show`, what the HUD says (rev counts its changes). Hardly anything is
// made anew while it runs. calm: nothing moves but the stack, breathing (main draws less often then: HEAT).
import { LAY, TIME as T, COLORS, SETNAME, place, spots } from '../core/catalog.js';
import { S as PX } from '../art/sheet.js';

const TAU = Math.PI * 2, clamp = (v, a, b) => (v < a ? a : v > b ? b : v), ease = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); }, lerp = (a, b, t) => a + (b - a) * t, BITS = 150, WORDS = 8, SPOTS = 40;
const WHITE = [1, 1, 1], BLACK = [0.07, 0.02, 0.09], POO = [0.56, 0.32, 0.13], POOD = [0.4, 0.22, 0.1], RED = [1, 0.2, 0.16], GOLD = [1, 0.82, 0.28], DUST = [0.82, 0.76, 0.66], RATE = { idle: 1, sweat: 9, roll: 7, gasp: 3, laugh: 7, cheer: 5.3, hurt: 4, sad: 3.3 };
const hash = (i) => { const v = Math.sin(i * 127.1 + 3.7) * 43758.5; return v - Math.floor(v); };

export function createStage({ run, half }) {      // half(name): half the size of a sprite, room units
  const n = run.n, st = { items: [], itemN: 0, flash: { r: 1, g: 1, b: 1, a: 0 }, events: [], sheets: [], words: null, rate: 1, show: { rev: 1, cur: run.cur, stack: 0, bank: Array(n).fill(0), floor: 0, offer: null, off: false, last: false, need: 0, start: true, shake: 0, card: null } };      // card: what the coach says (js/game/coach.js)
  const show = st.show, heaps = Array.from({ length: n }, () => []), act = Array.from({ length: n }, () => ({ n: '', t: 0, at: 0 })), walk = Array.from({ length: n }, (_, p) => ({ u: 0, to: 0 })), dice = Array.from({ length: 5 }, (_, i) => ({ face: i, x: 0, y: 0, a: 0, k: 1, sx: 0, sy: 0, sk: 1, t: 9, d: 1, rail: -1, tum: 0, land: 0, glow: 0, spin: 1, seen: true })), rings = COLORS.map((c) => c.map((v) => Math.min(1, v / 255 * 1.1)));
  let tower = [], fly = [], loose = [], pile = [], queue = [], step = null, clock = 0, lean = 0, bugs = 0, flashT = 0, seed = 7, hold = 0, sat = [], where = [];
  const bits = [], words = [], marks = []; let bi = 0, si = 0; for (let i = 0; i < BITS; i++) bits.push({ on: false, s: 'bit', x: 0, y: 0, vx: 0, vy: 0, t: 0, life: 1, k: 1, r: 1, g: 1, b: 1, a: 0, w: 0, grow: 0, fall: 0 }); for (let i = 0; i < WORDS; i++) words.push({ on: false, s: '', x: 0, y: 0, t: 0, life: 1, size: 1, rise: 0 }); for (let i = 0; i < SPOTS; i++) marks.push({ on: false, x: 0, y: 0, k: 1, a: 0, t: 0 });
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }, R = (a, b) => a + (b - a) * rnd(), X = (x) => LAY.x + x * LAY.z, Y = (y) => LAY.y + y * LAY.z, room = () => LAY.room, tell = (type, o = {}) => st.events.push({ type, ...o }), said = () => { show.rev++; };
  function sit() { sat = spots(n, LAY.upright); dice.forEach((d, i) => { if (d.rail < 0) { d.x = slot(i); d.y = room().row[0]; } else [d.x, d.y] = onRail(d.rail); }); }

  /* ---- where things lie */
  const slot = (i) => room().tray[0] + (i - 2) * room().row[1], onRail = (i) => [room().tray[0] + (i - 2) * room().rail[1], room().rail[0]], DIE = () => (LAY.upright ? 1.32 : 0.95), RAIL = () => (LAY.upright ? 0.8 : 0.58);
  const KT = () => (LAY.upright ? 1.12 : 1), rowsOf = (m) => 2 * Math.floor(m / 5) + (m % 5 > 3 ? 2 : m % 5 ? 1 : 0), rise = () => Math.min(21 * KT(), room().high / Math.max(1, rowsOf(tower.length)));
  /** the place of lump i of the stack: three, two, three, two .. leaning with its height */
  const P = { x: 0, y: 0, a: 0 }; function lumpAt(i, still = false) { const q = i % 5, r = 2 * Math.floor(i / 5) + (q > 2 ? 1 : 0), c = q > 2 ? q - 3.5 : q - 1, h = r * rise(), k = KT(), A = clamp((tower.length - 4) / 40, 0, 1) * 52, w = still ? 0 : A * Math.pow(h / 400, 1.4) * Math.sin(clock * 1.9 - h * 0.003) + lean * h * h / 300; P.x = room().lid[0] + (c * 27 + (hash(i) - 0.5) * 6) * k + w; P.y = room().lid[1] - 11 * k - h; P.a = (hash(i + 50) - 0.5) * 0.7 + w * 0.004; return P; }
  /** the place of lump i of somebody's heap: ten to a layer, so that its height is their points */
  const H = { x: 0, y: 0, k: 1 }, layer = (k) => Math.min(14, 124 / (run.target / 10)) * k; function heapAt(p, i) { const s = sat[p], q = i % 10, L = Math.floor(i / 10), row = q < 3 ? 0 : q < 7 ? 1 : 2, c = row === 0 ? q - 1 : row === 1 ? q - 4.5 : q - 8, R0 = 21.5 * s.k; H.k = 0.72 * s.k; H.x = s.hx + (c + (L % 2 ? 0.12 : -0.12)) * R0 + (hash(i + p * 13) - 0.5) * 4 * s.k; H.y = s.y - 9 * s.k + (row - 2) * 7 * s.k - L * layer(s.k); return H; }
  const pileAt = (i, m) => { let b = 1; while (b * (b + 1) / 2 < m) b++; let r = 0, q = i, w = b; while (q >= w) { q -= w; w--; r++; } P.x = room().pile[0] + (q - (w - 1) / 2) * 24 + (hash(i) - 0.5) * 5; P.y = room().pile[1] - 10 - r * 17; P.a = hash(i) * 2 - 1; return P; };
  const me = () => { const m = room().me; return { x: m[0], y: m[1], k: m[2] }; };

  /* ---- the pictures */
  function put(s, x, y, a, b, c, d, col, al, soft = 0) { const it = st.items[st.itemN] || (st.items[st.itemN] = { s: '', x: 0, y: 0, a: 0, b: 0, c: 0, d: 0, r: 1, g: 1, bl: 1, al: 1, soft: 0, f: null, lay: 0 }); st.itemN++; it.s = s; it.x = x; it.y = y; it.a = a; it.b = b; it.c = c; it.d = d; it.r = col[0]; it.g = col[1]; it.bl = col[2]; it.al = al; it.soft = soft; return it; }
  /** a picture at a place in the room, k times its size, turned by a, squeezed by sq */
  function pic(s, x, y, k, a = 0, col = WHITE, al = 1, sq = 1) { const h = half(s) * k * LAY.z, c = Math.cos(a), v = Math.sin(a), w = h * (2 - sq), e = h * sq; put(s, X(x), Y(y), c * w, v * w, -v * e, c * e, col, al); }
  const blob = (x, y, w, h, col, al, soft = 0.25) => put('.blob', X(x), Y(y), w * LAY.z, 0, 0, h * LAY.z, col, al, soft);
  function bit(s, x, y, vx, vy, life, k, col, fall = 0, grow = 0) { const b = bits[bi]; bi = (bi + 1) % BITS; b.on = true; b.s = s; b.x = x; b.y = y; b.vx = vx; b.vy = vy; b.t = 0; b.life = life; b.k = k; b.r = col[0]; b.g = col[1]; b.b = col[2]; b.fall = fall; b.grow = grow; b.a = rnd() * TAU; b.w = R(-6, 6); }
  const burst = (s, x, y, m, v, k, col, a = 0, wide = Math.PI, fall = 900) => { for (let i = 0; i < m; i++) { const q = a + R(-wide, wide), u = v * R(0.3, 1); bit(s, x, y, Math.cos(q) * u, Math.sin(q) * u, R(0.3, 0.75), k * R(0.5, 1.1), col, fall); } };
  const mark = (x, y, k) => { const o = marks[si]; si = (si + 1) % SPOTS; o.on = true; o.x = x; o.y = y; o.k = k; o.a = rnd() * TAU; o.t = 0; };
  function word(s, x, y, size, life, up = 0) { let w = words[0]; for (const o of words) { if (!o.on) { w = o; break; } if (o.t > w.t) w = o; } w.on = true; w.s = '#' + s; const at = st.words && st.words[w.s]; w.size = at ? Math.min(size * (LAY.upright ? 0.86 : 1), (room().W - 40) / 2 / at.hw) : size; const hw = at ? at.hw * w.size : 60; w.x = clamp(x, hw + 6, Math.max(hw + 6, room().W - hw - 6)); w.y = clamp(y, 70, room().H - 30); w.life = life; w.t = 0; w.rise = up; w.big = false; return w; }
  const shout = (s, size, life) => { word(s, room().W / 2, LAY.upright ? 620 : 250, size, life).big = true; }, flash = (c, a) => { st.flash.r = c[0]; st.flash.g = c[1]; st.flash.b = c[2]; flashT = Math.max(flashT, a); };
  const pose = (p, name, t) => { act[p].n = name; act[p].t = t; act[p].at = clock; }, others = (name, t) => { for (let p = 0; p < n; p++) if (p !== show.cur) pose(p, name, t * R(0.7, 1)); };

  /* ---- lumps on their way: { x0, y0, to(): [x, y], t, d, k, k1, kind, up, off } */
  const send = (kind, x0, y0, to, wait, d, up, off, k = 1, k1 = k) => fly.push({ kind, x0, y0, to, t: -wait, d, up, off, k, k1, a: rnd() * TAU, w: R(-5, 5) });
  /** `list` of kinds from places to the top of the stack; returns how long it takes */
  function pileUp(list, from, first = 0) { const m = list.length, gap = Math.min(T.lump, T.lumps / Math.max(1, m)); list.forEach((kind, j) => { const [x, y] = from(j); send(kind, x, y, () => { const o = lumpAt(tower.length); return [o.x, o.y]; }, first + j * gap, 0.36, 110, () => { tower.push(kind); show.stack++; said(); tell('lump', { n: tower.length }); }, 0.7, KT()); }); return first + m * gap + 0.36; }
  const kindOf = (f) => (f < 5 ? f : 0);

  /* ---- the steps: [seconds, begin, each(u, dt), end]. A begin may return another length */
  const add = (d, on, up, off) => queue.push({ d, on, up, off, t: 0 });
  function toTray(i, wait = 0) { const d = dice[i]; d.rail = -1; move(d, slot(i), room().row[0], DIE(), 0.3, wait); }
  function move(d, x, y, k, secs, wait = 0) { d.sx = d.x; d.sy = d.y; d.sk = d.k; d.tx = x; d.ty = y; d.tk = k; d.t = -wait; d.d = secs; d.tum = 0; }
  const railN = () => dice.filter((d) => d.rail >= 0).length;
  function topple() {
    const dir = rnd() < 0.5 ? -1 : 1, base = room().base; loose = tower.map((kind, i) => { const o = lumpAt(i), h = (room().lid[1] - o.y) / 400; return { kind, x: o.x, y: o.y, a: o.a, vx: dir * (60 + h * 620) * R(0.6, 1.25) + R(-90, 90), vy: -R(40, 260) - h * 160, w: R(-9, 9), fl: LAY.upright ? R(base - 60, base + 40) : R(base - 40, i % 3 ? base + 60 : room().H - 30), k: KT(), n: 0, t: 0, sq: 1, keep: false }; });
    tower = []; show.stack = 0; said();
  }
  const ON = {
    /** the coach: a card (null: none). marks: the dice that scored, lit while he says so; secs: how long the rest waits for it; hold: until somebody presses, or max seconds */
    say: (e) => { add(e.hold ? Infinity : e.secs || 0.001, () => { show.card = e.card; if (e.marks) dice.forEach((d, i) => { d.glow = e.marks.includes(i) ? 2 : 0; d.dim = d.rail < 0 && !d.glow; }); said(); return e.hold ? e.max : 0; }, null, () => { if (e.marks) for (const d of dice) { d.glow = 0; d.dim = false; } if (e.hold) said(); }); const q = queue[queue.length - 1]; q.say = true; q.hold = !!e.hold; },
    turn: (e) => add(T.walk, () => { walk.forEach((w, p) => { w.to = p === e.p ? 1 : 0; }); show.cur = e.p; show.offer = null; show.start = true; show.off = !!e.off; show.last = !!e.last; show.need = e.need || 0; show.stack = 0; lean = 0; bugs = 0; hold = T.lock; dice.forEach((d, i) => { d.glow = 0; toTray(i, i * 0.03); }); said(); tell('turn', { p: e.p }); }),
    roll: (e) => add(e.why === 'roll' || e.why === 'off' ? T.roll : T.dare, () => {
      const m = me(), dare = e.why !== 'roll' && e.why !== 'off', order = e.idx.slice(); show.start = false; show.offer = null; show.rolling = true; said(); pose(show.cur, 'roll', 0.6); if (dare) others('gasp', T.dare); if (e.why === 'swat') { tell('swat'); } tell(dare ? 'dare' : 'shake', { n: order.length });
      order.forEach((i, j) => { const d = dice[i], last = dare && j === order.length - 1; d.rail = -1; d.x = m.x + 70; d.y = m.y - 90; d.glow = 0; move(d, slot(i), room().row[0], DIE(), dare ? (last ? 1.6 : 0.85 + j * 0.12) : 0.62 + j * 0.075); d.tum = 1; d.next = e.faces[j]; d.spin = rnd() < 0.5 ? -1 : 1; d.land = 0; });
    }, null, () => { show.rolling = false; said(); }),
    scoop: (e) => add(T.floor, () => { word('Scooped!', room().pile[0], room().pile[1] - 110, 60, 1, 30); tell('scoop'); const l = pile, m = l.length; pile = []; show.floor = 0; said(); return Math.max(T.floor, pileUp(l, (i) => { const o = pileAt(i, m); return [o.x, o.y]; })) + 0.1; }),
    offer: (e) => add(T.offer, () => { const o = e.o; run.faces.forEach((f, i) => { dice[i].glow = o.kind === 'buffet' || (run.free[i] && f === o.face) ? 1 : 0; }); if (o.kind === 'swat') { bugs = o.roll; } tell('offer', { kind: o.kind }); show.offer = o; said(); pose(show.cur, 'gasp', 0.8); }),
    aside: (e) => add(1, () => {
      show.offer = null; for (const d of dice) d.glow = 0; let r = railN(); const from = [], faces = e.idx.map((i) => dice[i].face); e.idx.forEach((i, j) => { const d = dice[i]; d.rail = r++; const [x, y] = onRail(d.rail); move(d, x, y, RAIL(), T.aside, j * 0.05); from.push([slot(i), room().row[0] - 20, faces[j]]); }); tell('aside'); if (e.set >= 0) { shout(SETNAME[e.setN] + '!', 110, 1); tell('set', { n: e.setN }); flash(GOLD, 0.12); if (e.setN > 3) { others('cheer', 1.4); burst('star', room().lid[0], room().lid[1] - 200, 14, 520, 0.6, GOLD); } }
      const list = Array.from({ length: e.lumps }, (_, j) => from[j % from.length]); word('+' + Math.min(120, e.lumps), room().tray[0], room().tray[1] - 120, 64, 1, 40); return pileUp(list.map((q) => kindOf(q[2])), (j) => list[j], 0.12) + 0.05;
    }),
    eat: (e) => add(0.95, () => { bugs = Math.max(bugs, 2); tell('eat'); word('Munch', room().lid[0] + 130, lumpAt(tower.length).y, 56, 0.9, 20); }, (u) => { const want = Math.round(e.n * clamp((u - 0.2) / 0.6, 0, 1)); while (e.done !== want && (e.done || 0) < want) { e.done = (e.done || 0) + 1; if (tower.length) { const o = lumpAt(tower.length - 1); burst('bit', o.x, o.y, 4, 160, 0.6, POO); tower.pop(); show.stack--; said(); } } }, () => { word('-' + clamp(e.n, 1, 10), room().lid[0] + 90, lumpAt(tower.length).y - 40, 60, 0.9, 30); bugs = 0; }),
    won: (e) => add(1.9, () => {
      const o = e.o, name = o.kind === 'push' ? SETNAME[3 + e.k] + '!' : { squeeze: 'Squeezed!', swat: 'Swatted!', buffet: 'Full buffet!' }[o.kind]; bugs = 0; shout(name, o.kind === 'push' ? 160 : 132, 1.7); flash(GOLD, 0.3); tell('won', { kind: o.kind, k: e.k }); pose(show.cur, 'cheer', 2.2); others(e.lumps > 30 ? 'gasp' : 'cheer', 1.8); dice.forEach((d, i) => { d.glow = o.kind === 'swat' ? (o.idx.includes(i) ? 0 : 1) : d.face === o.face ? 1 : 0; });
      for (let i = 0; i < 26; i++) bit('star', room().lid[0] + R(-60, 60), room().lid[1] - R(0, 240), R(-420, 420), R(-520, 60), R(0.6, 1.3), R(0.35, 0.8), i % 3 ? GOLD : WHITE, 700); if (o.kind === 'swat') for (let i = 0; i < o.roll; i++) burst('bit', room().lid[0] + R(-90, 90), room().lid[1] - R(60, 200), 6, 260, 0.6, [0.25, 0.22, 0.32]); word('+' + Math.min(120, e.lumps), room().tray[0], room().tray[1] - 130, 80, 1.6, 40);
      const k = kindOf(o.face), c = room().lid[0]; return Math.max(1.7, pileUp(Array.from({ length: e.lumps }, (_, i) => (o.kind === 'buffet' ? i % 5 : k)), () => [c + R(-150, 150), -30], 0.35) + 0.2);
    }, null, () => dice.forEach((d, i) => { d.glow = 0; toTray(i, i * 0.04); })),
    clean: () => add(T.clean, () => { shout('Clean tray!', 96, 1); word('All five again', room().W / 2, (LAY.upright ? 620 : 250) + 80, 56, 1.1); tell('clean'); dice.forEach((d, i) => toTray(i, 0.1 + i * 0.05)); }),
    poople: (e) => {
      const small = e.lost < 1; add(small ? 0.35 : T.hold, () => { pose(show.cur, 'gasp', 3); others('gasp', T.hold); show.doom = true; said(); tell('uhoh', { n: e.lost }); }, (u) => { if (!small) lean = 0.5 * u * u; });
      add(small ? 1.5 : T.fall, () => { bugs = 0; const c = show.cur, m = me(); topple(); lean = 0; for (const d of dice) d.glow = 0; shout('You poopled!', 150, small ? 1.4 : 2.2); tell('poople', { n: e.lost }); if (!small) { flash([0.45, 0.25, 0.1], 0.35); mark(room().lid[0], room().base + 14, 1.2); } pose(c, 'hurt', small ? 1.4 : 1.3); others('laugh', small ? 1.4 : 2.6); burst(small ? 'puff' : 'bit', m.x - 20, m.y - 60, small ? 5 : 24, small ? 120 : 520, small ? 0.6 : 1, small ? DUST : POO); }, (u) => { if (!small && u > 0.5 && act[show.cur].n === 'hurt') pose(show.cur, 'sad', 1.6); });
      if (e.left) add(0.55, () => { let l = loose.filter((o) => !o.gone).slice(-e.left); while (l.length < e.left) l.push({ kind: 0, x: room().lid[0], y: room().base }); const m0 = pile.length, m = m0 + l.length; loose = loose.filter((o) => !l.includes(o)); l.forEach((o, i) => { const to = () => { const q = pileAt(m0 + i, m); return [q.x, q.y]; }; send(o.kind, o.x, o.y, to, i * 0.02, 0.4, 50, () => { pile.push(o.kind); show.floor = pile.length; said(); }, KT(), 1); }); return 0.45 + l.length * 0.02; }, null, () => tell('plop'));
      add(0.01, () => { show.doom = false; said(); });
    },
    keep: (e) => add(1, () => {
      const p = e.p, l = tower.slice(); if (!l.length) return 0.3; tell('keep', { n: l.length }); pose(p, 'cheer', 1.6); const gap = Math.min(0.045, 1.1 / l.length), from = l.map((_, i) => { const o = lumpAt(l.length - 1 - i); return [o.x, o.y]; }), s = sat[p].k, b0 = show.bank[p]; word('Kept!', room().lid[0], room().lid[1] - 240, 90, 1.1, 30);
      from.forEach(([x, y], i) => { const kind = l[l.length - 1 - i]; send(kind, x, y, () => { const o = heapAt(p, b0 + i); return [o.x, o.y]; }, i * gap, 0.5, 160, () => { heaps[p].push(kind); show.bank[p]++; said(); tell('bank', { u: i / l.length }); }, KT(), 0.72 * s); }); st.pull = { gap, t: 0, n: 0, all: l.length }; return l.length * gap + 0.6;
    }, (u, dt) => { const q = st.pull; if (!q) return; q.t += dt; while (q.n < q.all && q.t >= q.n * q.gap) { q.n++; tower.pop(); show.stack = tower.length; said(); } }, () => { st.pull = null; tower = []; show.stack = 0; said(); }),
    last: () => add(1.7, () => { for (const w of words) w.on = false; shout('Everybody, one more turn!', 84, 1.7); tell('last'); show.last = true; said(); flash(GOLD, 0.15); }),
    tie: () => add(1.6, () => { shout('It is a tie!', 100, 0.8); word('Roll-off!', room().W / 2, (LAY.upright ? 620 : 250) + 110, 120, 1.6); tell('last'); }),
    rolled: (e) => add(1.1, () => { if (e.lumps) shout('+' + Math.min(120, e.lumps), 150, 1.2); else shout('Nothing!', 110, 1.2); tell('set', { n: 3 }); }),
    win: (e) => add(T.win, () => { walk.forEach((w, p) => { w.to = p === e.p ? 1 : 0; }); show.cur = e.p; show.offer = null; show.over = true; said(); tell('win', { p: e.p }); pose(e.p, 'cheer', 9); for (let p = 0; p < n; p++) if (p !== e.p) pose(p, p % 2 ? 'laugh' : 'cheer', 9); }, (u) => { if (rnd() < 0.7) bit(rnd() < 0.5 ? 'star' : 'bit', R(0, room().W), -10, R(-60, 60), R(120, 300), 2.2, R(0.5, 1), rings[(rnd() * 8) | 0], 260); }),
  };

  /* ---- one picture */
  function friend(p, front) {
    const s = sat[p], m = me(), w = walk[p], u = ease(w.u), x = lerp(s.fx, m.x, u), y = lerp(s.y, m.y, u) - Math.abs(Math.sin(w.u * Math.PI * 3)) * 16, k = lerp(s.k, m.k, u), a = act[p], sh = st.sheets[p]; if (front !== (u > 0.02)) return;
    let name = a.t > 0 ? a.n : 'idle'; if (a.t <= 0 && p === show.cur && !show.start && (tower.length >= 14 || (show.offer && tower.length > 3) || (tower.length > 5 && run.left() < 3))) name = 'sweat';
    if (!sh) { blob(x, y - 60 * k, 30 * k, 60 * k, rings[p], 1, 0.9); return; } const list = sh.frames[name] || sh.frames.idle, t = clock - (a.t > 0 ? a.at : p * 0.37 - 9), i = name === 'roll' ? Math.min(list.length - 1, (t * RATE.roll) | 0) : ((t * RATE[name]) | 0) % list.length, f = list[i], z = k / PX * LAY.z, d = u > 0.5 ? 1 : w.to !== (w.u > 0 ? 1 : 0) && w.u > 0 ? (w.to ? s.face : -s.face) : s.face;
    blob(x, y - 2, 44 * k, 9 * k, BLACK, 0.3, 0.2); const it = put('@', X(x) + (f[2] / 2 - f[4]) * z * d, Y(y) + (f[3] / 2 - f[5]) * z, f[2] / 2 * z * d, 0, 0, f[3] / 2 * z, WHITE, 1, 0); it.f = f; it.lay = p;
  }
  function heap(p) {
    const s = sat[p], l = heaps[p], hy = s.y - 14 * s.k - run.target / 10 * layer(s.k), px = s.hx + 41 * s.k; blob(s.hx, s.y - 6 * s.k, 46 * s.k, 13 * s.k, BLACK, 0.26, 0.3); put('.line', X(px), Y((s.y - 12 + hy - 18 * s.k) / 2), 0, (s.y - 12 - hy + 18 * s.k) / 2 * LAY.z, -2.6 * s.k * LAY.z, 0, [0.94, 0.86, 0.66], 1, 20); pic('flag', px + 15 * s.k, hy - 8 * s.k, 0.85 * s.k, 0, rings[p]);
    if (p === show.cur && !show.over) { const o = 0.5 + 0.5 * Math.sin(clock * 3); put('.ring', X(s.fx), Y(s.y - 4), 40 * s.k * LAY.z, 0, 0, 12 * s.k * LAY.z, GOLD, 0.5 + 0.4 * o, 0.2); }
    for (let i = 0; i < l.length; i++) { const o = heapAt(p, i); pic('lump' + l[i], o.x, o.y, o.k, hash(i * 3 + p) * 1.6 - 0.8); }
  }
  function die(d, i) {
    const t = d.d && d.t < d.d ? clamp(d.t / d.d, 0, 1) : 1, up = d.tum && t < 1; let x = d.x, y = d.y, a = d.a, s = 'die' + d.face, k = d.k, sq = 1;
    if (up) { const h = Math.abs(Math.sin(Math.min(1, t * 1.02) * Math.PI * 2.5)) * (1 - t) * 190; y -= h; const f = Math.floor((1 - Math.pow(1 - t, 1.7)) * (d.d > 1 ? 26 : 13)); s = 'tum' + ((f * 2 + i) % 5); a = d.spin * (1 - t) * 9; blob(x, d.y + 34 * k, 34 * k * (1 - h / 500), 9 * k, BLACK, 0.35, 0.2); }
    else { if (d.land > 0) sq = 1 - 0.22 * Math.sin(d.land * Math.PI) * d.land; blob(x + 3, y + 33 * k, 38 * k, 11 * k, BLACK, 0.36, 0.2); if (d.glow) { const g = 0.6 + 0.4 * Math.sin(clock * 7); blob(x, y, 62 * k, 62 * k, show.offer && show.offer.kind === 'swat' ? RED : GOLD, 0.5 * g, 0.4); if (d.glow > 1) { blob(x, y, 58 * k, 52 * k, GOLD, 1, 0.75); y -= 9 * k; } } }
    pic(s, x, y, k, a, show.doom && d.rail < 0 && !up ? [0.75, 0.6, 0.6] : d.dim ? [0.55, 0.52, 0.58] : WHITE, show.start && !up ? 0.94 : 1, sq);
  }
  function build() {
    st.itemN = 0; for (const o of marks) if (o.on) { const h = half('splat') * o.k * LAY.z; put('splat', X(o.x), Y(o.y), h, 0, 0, h * 0.36, POOD, clamp((9 - o.t) / 2, 0, 1) * 0.9); }
    const order = where; order.length = 0; for (let p = 0; p < n; p++) order.push(p); order.sort((a, b) => sat[a].y - sat[b].y); for (const p of order) { friend(p, false); heap(p); }
    for (let i = 0; i < pile.length; i++) { const o = pileAt(i, pile.length); if (!i) blob(room().pile[0], room().pile[1], 26 + pile.length * 3, 9, BLACK, 0.3, 0.3); pic('lump' + pile[i], o.x, o.y, 1, o.a); }
    for (let p = 0; p < n; p++) friend(p, true); if (tower.length) blob(room().lid[0], room().lid[1] + 2, 52, 12, BLACK, 0.3, 0.3); for (let i = 0; i < tower.length; i++) { const o = lumpAt(i); pic('lump' + tower[i], o.x, o.y, KT(), o.a); }
    const nb = bugs || (pile.length ? Math.min(3, 1 + (pile.length >> 3)) : 0); if (nb) { const top = bugs ? lumpAt(tower.length) : null, cx = bugs ? top.x : room().pile[0], cy = bugs ? top.y - 10 : room().pile[1] - 60; for (let i = 0; i < nb; i++) { const q = clock * (2.6 + i * 0.5) + i * 2.3; pic('bug', cx + Math.cos(q) * (bugs ? 78 : 40), cy + Math.sin(q * 1.7) * (bugs ? 34 : 18), bugs ? 1.25 : 0.62, Math.sin(clock * 30 + i) * 0.16); } }
    dice.forEach((d, i) => { if (d.rail >= 0) die(d, i); }); dice.forEach((d, i) => { if (d.rail < 0) die(d, i); });
    for (const o of loose) pic('lump' + o.kind, o.x, o.y, o.k, o.a, WHITE, o.al ?? 1, o.sq); for (const f of fly) { if (f.t < 0) { if (f.k1 !== 0.7 && f.d === 0.4) pic('lump' + f.kind, f.x0, f.y0, f.k, f.a); continue; } const u = f.t / f.d, [x, y] = f.to(); pic('lump' + f.kind, lerp(f.x0, x, u), lerp(f.y0, y, u) - Math.sin(u * Math.PI) * f.up, lerp(f.k, f.k1, u), f.a + f.w * f.t); }
    if (step && show.rolling && st.swat) { const q = step.t * 9; pic('swatter', room().lid[0] + 70 + Math.sin(q) * 60, room().lid[1] - 170 + Math.cos(q * 1.3) * 30, 1.6, Math.sin(q) * 0.7); }
    for (const b of bits) if (b.on) { const u = b.t / b.life, g = b.k * (u < 0.1 ? u * 10 : 1 - Math.max(0, u - 0.6) * 1.8), h = half(b.s) * g * LAY.z, c = Math.cos(b.a) * h, v = Math.sin(b.a) * h, it = put(b.s, X(b.x), Y(b.y), c, v, -v, c, WHITE, b.s === 'puff' ? 0.8 * (1 - u) : 1); it.r = b.r; it.g = b.g; it.bl = b.b; }
    for (const w of words) if (w.on) { const at = st.words && st.words[w.s]; if (!at) continue; const u = w.t / w.life, k = w.size * LAY.z * (w.t < 0.12 ? 0.5 + w.t / 0.12 * 0.62 : w.t < 0.22 ? 1.12 - (w.t - 0.12) * 1.2 : 1), al = u > 0.82 ? (1 - u) / 0.18 : 1; put(w.s, X(w.x), Y(w.y - w.rise * u), at.hw * k, 0, 0, at.hh * k, WHITE, al); }
  }
  function begin() { step = queue.shift() || null; if (!step) return; const d = step.on && step.on(); if (d) step.d = d; }
  place(LAY.upright); sit(); dice.forEach((d) => { d.k = DIE(); }); walk[run.cur].u = 0;
  const api = {
    /** a card is up that waits for a press (not at once: somebody may still be pressing for what was before it) */
    get waiting() { return !!step && !!step.hold && step.t > T.lock; }, get holding() { return !!step && !!step.hold; },
    release() { if (!st.waiting) return false; step.t = step.d = 0; hold = T.lock; return true; },
    /** the coach is switched off: he stops in the middle of a word */
    hush() { for (const d of dice) if (d.dim) { d.dim = false; d.glow = 0; } queue = queue.filter((q) => !q.say); if (step && step.say) { step.t = step.d = 0; } show.card = null; said(); },
    get busy() { return !!(step || queue.length || hold > 0); }, get calm() { return (!st.busy || st.waiting) && !fly.length && !loose.length && !words.some((w) => w.on) && !bits.some((b) => b.on) && act.every((a, p) => a.t <= 0) && walk.every((w) => w.u === w.to); }, get moving() { return tower.length || pile.length || bugs || show.offer; },
    /** what the match said */
    push(evs) { for (const e of evs) if (ON[e.type]) ON[e.type](e); if (evs.some((e) => e.type === 'roll' && e.why === 'swat')) st.swat = true; else if (evs.length) st.swat = false; },
    resize() { sit(); dice.forEach((d) => { if (d.tum) { d.face = d.next; d.tum = 0; d.a = 0; } d.t = d.d; d.k = d.rail < 0 ? DIE() : RAIL(); }); build(); },
    /** straight to the end of everything that is still to be shown (tests) */
    finish() { let i = 0; while ((st.busy || fly.length) && i++ < 4000) st.step(0.05); }, settle() { for (const w of words) w.on = false; for (const b of bits) b.on = false; flashT = 0; st.flash.a = 0; build(); },
    get tower() { return tower; }, get pile() { return pile; }, heaps,
    step(dt0) {
      const dt = dt0 * st.rate; clock += dt; st.events.length = 0; if (dt) {
        if (!step) begin(); if (step) { step.t += dt; if (step.up) step.up(clamp(step.t / step.d, 0, 1), dt); if (step.t >= step.d) { const s = step; step = null; if (s.off) s.off(); if (queue.length) begin(); } } else if (hold > 0) hold -= dt;
        for (let i = fly.length - 1; i >= 0; i--) fly[i].t += dt; for (let i = 0; i < fly.length; i++) if (fly[i].t >= fly[i].d) { const f = fly[i]; fly.splice(i--, 1); f.off(); }
        for (const o of loose) { o.t += dt; if (o.n < 3) { o.vy += 1500 * dt; o.x += o.vx * dt; o.y += o.vy * dt; o.a += o.w * dt; const W = room().W; if (o.x < 20 || o.x > W - 20) { o.x = clamp(o.x, 20, W - 20); o.vx *= -0.4; mark(o.x, o.y, 0.01); } if (o.y > o.fl && o.vy > 0) { o.y = o.fl; o.n++; if (rnd() < 0.4) mark(o.x, o.fl + 8, R(0.5, 0.9)); burst('bit', o.x, o.fl, 2, 170, 0.6, POO, -Math.PI / 2, 1.2); if (rnd() < 0.5) tell('splat', { x: o.x }); o.vy *= -R(0.2, 0.42); o.vx *= 0.5; o.w *= 0.4; o.sq = 0.6; if (o.n >= 2) { o.n = 3; o.t = 0; } } } o.sq += (1 - o.sq) * Math.min(1, dt * 9); if (o.n >= 3 && o.t > 1.2) { o.al = clamp(1 - (o.t - 1.2) * 2.5, 0, 1); if (o.al <= 0) o.gone = true; } } if (loose.some((o) => o.gone)) loose = loose.filter((o) => !o.gone);
        for (const a of act) if (a.t > 0) a.t -= dt; for (const w of walk) if (w.u !== w.to) { const d = dt / T.walk; w.u = w.u < w.to ? Math.min(w.to, w.u + d) : Math.max(w.to, w.u - d); }
        for (const d of dice) { if (d.land > 0) d.land = Math.max(0, d.land - dt * 5); if (d.t < d.d) { d.t += dt; const u = clamp(d.t / d.d, 0, 1), e = d.tum ? 1 - Math.pow(1 - u, 2) : ease(u); d.x = lerp(d.sx, d.tx, e); d.y = lerp(d.sy, d.ty, e); d.k = lerp(d.sk, d.tk, d.tum ? Math.min(1, u * 3) : e); if (d.t >= d.d) { if (d.tum) { d.face = d.next; d.land = 1; tell('land'); } d.tum = 0; d.a = 0; } } }
        flashT = Math.max(0, flashT - dt * 0.9); st.flash.a = flashT; for (const b of bits) if (b.on) { b.t += dt; if (b.t >= b.life) { b.on = false; continue; } b.x += b.vx * dt; b.y += b.vy * dt; b.a += b.w * dt; b.vy += b.fall * dt; const e = Math.exp(-dt * 1.6); b.vx *= e; b.vy *= e; } for (const o of marks) if (o.on && (o.t += dt) > 9) o.on = false; for (const w of words) if (w.on && (w.t += dt) >= w.life) w.on = false; const loud = words.some((w) => w.on && w.big); if (loud !== show.loud) { show.loud = loud; said(); }
      } build();
    },
  }; Object.defineProperties(st, Object.getOwnPropertyDescriptors(api)); return st;      // not Object.assign: that would freeze the getters
}
