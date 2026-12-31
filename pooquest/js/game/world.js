// The ground: areas, what stands on them, water, what gives and regrows, the friends.
import { AREAS, THINGS, KITCHEN, GARDEN, CREW, CREW_IDS, TALK, TIPS } from '../core/catalog.js';
import { T } from './tune.js';
import { placeHerds } from './beasts.js';
import { spill } from './shots.js';

export const HOME_AT = { cook: KITCHEN.cookAt, navigator: KITCHEN.navAt, mechanic: KITCHEN.mechAt, doctor: KITCHEN.docAt, driver: KITCHEN.driveAt };

/* ---- water: ellipses [x, y, rx, ry], with islands in them */
const inside = (E, x, y, m) => { const dx = (x - E[0]) / (E[2] + m), dy = (y - E[1]) / (E[3] + m); return dx * dx + dy * dy < 1; };
export const wet = (g, x, y, m = 0) => g.game.water.some((E) => inside(E, x, y, m)) && !g.game.islands.some((E) => inside(E, x, y, -m));
const rim = (E, x, y, m) => { let dx = (x - E[0]) / (E[2] + m), dy = (y - E[1]) / (E[3] + m); const l = Math.hypot(dx, dy); if (l < 1e-6) { dx = 0; dy = 1; } else { dx /= l; dy /= l; } return [E[0] + dx * (E[2] + m), E[1] + dy * (E[3] + m)]; };
/** Put o on the nearest shore if it is in the water. */
export function keepDry(g, o) {
  if (!wet(g, o.x, o.y, T.shore)) return;
  let best = null, bd = Infinity;
  const m = T.shore + 0.01;
  for (const [x, y] of [...g.game.water.filter((E) => inside(E, o.x, o.y, T.shore)).map((E) => rim(E, o.x, o.y, m)), ...g.game.islands.map((E) => rim(E, o.x, o.y, -m))]) {
    const d = Math.hypot(x - o.x, y - o.y); if (d < bd) { bd = d; best = [x, y]; }
  }
  if (best) { o.x = best[0]; o.y = best[1]; }
}

/* ---- what is in the way */
export function solidOf(t) {
  const K = THINGS[t.kind];
  if (K.box) return { x0: t.x - K.box[0] / 2, x1: t.x + K.box[0] / 2, y0: t.y - K.box[1], y1: t.y };
  return K.r ? { x: t.x, y: t.y, r: K.r } : null;
}
/** How far a point is from a solid (0 inside it). */
export const gap = (s, x, y) => (s.r ? Math.max(0, Math.hypot(x - s.x, y - s.y) - s.r) : Math.hypot(Math.max(s.x0 - x, 0, x - s.x1), Math.max(s.y0 - y, 0, y - s.y1)));
export function pushOut(g, o, r) {
  for (const s of g.solids) {
    if (s.r) {
      const dx = o.x - s.x, dy = o.y - s.y, R = s.r + r, d2 = dx * dx + dy * dy;
      if (d2 >= R * R) continue;
      const d = Math.sqrt(d2);
      if (d < 1e-6) o.y = s.y + R; else { o.x = s.x + dx / d * R; o.y = s.y + dy / d * R; }
      continue;
    }
    if (o.x <= s.x0 - r || o.x >= s.x1 + r || o.y <= s.y0 - r || o.y >= s.y1 + r) continue;
    const nx = Math.max(s.x0, Math.min(s.x1, o.x)), ny = Math.max(s.y0, Math.min(s.y1, o.y)), dx = o.x - nx, dy = o.y - ny, d = Math.hypot(dx, dy);
    if (d >= r) continue;
    if (d > 1e-6) { o.x = nx + dx / d * r; o.y = ny + dy / d * r; continue; }
    const l = o.x - s.x0, q = s.x1 - o.x, u = o.y - s.y0, b = s.y1 - o.y, m = Math.min(l, q, u, b);      // right inside: the nearest side
    if (m === b) o.y = s.y1 + r; else if (m === l) o.x = s.x0 - r; else if (m === q) o.x = s.x1 + r; else o.y = s.y0 - r;
  }
}
export const blocked = (g, x, y, r) => g.solids.some((s) => (s.r ? s.r >= 20 && Math.hypot(x - s.x, y - s.y) < s.r + r : x > s.x0 - r && x < s.x1 + r && y > s.y0 - r && y < s.y1 + r));      // for shots: posts do not stop one
export const clampTo = (g, o, r) => { const { w, h } = g.game.arena; o.x = Math.max(r, Math.min(w - r, o.x)); o.y = Math.max(r, Math.min(h - r, o.y)); };

/* ---- things. g.grown[key] = when it is ready (ms); kept in the save, for every area */
const keyOf = (area, t) => `${area}/${t.kind}/${t.x}/${t.y}`;
function look(g, t) {
  const K = THINGS[t.kind], now = g.game.now;
  if (t.kind === 'oven') { t.hot = g.game.kitchen.ovens[t.oven].state === 'bake'; t.state = t.hot ? 1 : 0; t.s = t.hot ? K.s2 : K.s; return; }
  if (t.kind === 'bed') { const b = g.game.garden[t.bed]; t.crop = b.crop; t.state = b.state; t.grow = b.grow; t.readyAt = b.readyAt; return; }
  if (t.tip) { t.heard = !!g.game.heard[t.tip]; return; }
  if (!K.gives && !K.shake) return;
  const long = (K.shake || K).regrow * 1000;
  let at = g.grown[t.key] || 0;
  if (at > now + long) at = g.grown[t.key] = now + long;      // the clock went backwards
  t.readyAt = at;
  t.state = now >= at ? 2 : 0; t.s = t.state ? K.s2 : K.s;
}
export function addThing(g, kind, x, y, extra) {
  const t = { uid: ++g.uid, kind, s: THINGS[kind].s, x, y, state: 0, readyAt: 0, text: null, hot: false, vis: null, ...extra };
  if (t.tip) t.text = TIPS[t.tip];
  t.key = keyOf(g.game.area, t); look(g, t); g.game.things.push(t);
  return t;
}
export function stepThings(g) {
  const { game } = g, p = game.player;
  let near = null, nd = TALK.r;
  for (const t of game.things) {
    const K = THINGS[t.kind], was = t.state;
    look(g, t);
    if (t.tip && p.out <= 0) { const d = Math.hypot(p.x - t.x, p.y - t.y); if (d <= nd) { nd = d; near = t; } }
    if ((!K.gives && !K.shake) || t.state !== 2) continue;
    if (was !== 2) g.emit('ripe', t.x, t.y, { thing: t.kind, uid: t.uid });
    if (p.out > 0 || Math.hypot(p.x - t.x, p.y - t.y) > (K.shake ? K.r + 1 : K.size[0] / 2) + p.r) continue;
    if (K.shake) { shake(g, t); continue; }
    if (K.gives === 'heart' && p.hp >= p.hpMax) continue;      // a drink for who needs one
    g.grown[t.key] = game.now + K.regrow * 1000;
    look(g, t);
    g.emit('give', t.x, t.y, { thing: t.kind, kind: K.gives, uid: t.uid });
    g.gain(K.gives, K.n || 1, t.x, t.y);
  }
  if (near && THINGS[near.kind].heals && !g.healed && p.hp < p.hpMax) { p.hp = p.hpMax; g.healed = true; g.emit('heal', p.x, p.y); }
  if (!near) p.tip = null;
  else if (!p.tip || p.tip.uid !== near.uid) {      // a teacher starts talking
    p.tip = { uid: near.uid, id: near.tip, text: near.text }; game.heard[near.tip] = near.heard = true;
    g.emit('tip', near.x, near.y, { id: near.tip, uid: near.uid });
  }
}
/** The fruit comes down. */
function shake(g, t) {
  const S = THINGS[t.kind].shake;
  g.grown[t.key] = g.game.now + S.regrow * 1000; look(g, t);
  g.emit('shake', t.x, t.y, { thing: t.kind, uid: t.uid });
  const p = g.game.player, dx = p.x - t.x, dy = p.y - t.y, d = Math.hypot(dx, dy) || 1, k = THINGS[t.kind].r + 40;      // it falls on YOUR side of the tree, not behind it
  spill(g, Array(S.n).fill(S.fruit), t.x + dx / d * k, t.y + dy / d * k, 0);
}
/** Logs and rocks, gone for good: whatever breaks within r of (x, y). by: 'brick' or 'charge'. -> did anything? */
export function smash(g, x, y, r, by) {
  const L = g.game.things; let hit = false;
  for (let i = L.length - 1; i >= 0; i--) {
    const t = L[i], K = THINGS[t.kind]; if (!K.breaks || (by === 'charge' && K.by !== by) || gap(solidOf(t), x, y) > r) continue;
    L.splice(i, 1); g.game.broken[t.key] = true; hit = true; g.count('smashed'); g.emit('smash', t.x, t.y - K.box[1] / 2, { thing: t.kind, uid: t.uid, w: K.box[0] }); spill(g, ['corn5', 'corn5'], t.x, t.y, 20);
  }
  if (hit) placeRow(g);
  return hit;
}
/** where you stand when you come out of an area's outhouse */
export const outhouseOf = (id) => { const t = AREAS[id] && AREAS[id].things.find(([kind]) => kind === 'outhouse'); return t ? [t[1], t[2] + 45] : null; };
/** A poop of yours landed here: trees feel it. */
export function shakeNear(g, x, y) {
  for (const t of g.game.things) { const K = THINGS[t.kind]; if (K.shake && t.state === 2 && Math.hypot(t.x - x, t.y - y) <= K.r + T.shake) shake(g, t); }
}

/* ---- the friends of this area */
export function placeFriends(g) {
  const { game } = g; game.friends.length = 0;
  for (const id of CREW_IDS) {
    const C = CREW[id], home = game.area === 'kitchen', at = home ? HOME_AT[id] : C.at;
    if (!at || (home ? !game.crew[id] : C.area !== game.area || game.crew[id])) continue;
    game.friends.push({ id, figure: C.figure, x: at[0], y: at[1], state: home ? 'home' : 'lost', stateT: 0, vis: null });
  }
}
export function find(g, f) {
  f.state = 'found'; f.stateT = 0; g.game.crew[f.id] = true; g.count('found');
  g.emit('friend', f.x, f.y, { id: f.id });
}
export function stepFriends(g, dt) {
  const { game } = g, p = game.player;
  for (let i = game.friends.length - 1; i >= 0; i--) {
    const f = game.friends[i]; f.stateT += dt;
    if (f.state === 'lost' && p.out <= 0 && Math.hypot(f.x - p.x, f.y - p.y) < T.friend) find(g, f);
    else if (f.state === 'found' && f.stateT >= T.foundSecs) game.friends.splice(i, 1);
  }
}

/* ---- going somewhere */
export function enter(g, id, at, from) {
  const { game } = g, A = AREAS[id], p = game.player;
  g.gravity = A.gravity || 1; g.light = g.gravity ** -T.far; g.healed = false; g.hop = 1; game.scene = null; p.jumpT = -1; p.z = 0;
  game.area = id; game.arena = { w: A.w, h: A.h }; game.exits = A.exits; game.water = A.water; game.islands = A.islands;
  for (const list of [game.things, game.shots, game.zones, game.drops, game.animals]) list.length = 0;
  game.mess.stampN = game.mess.stamps.length = 0;
  for (const [kind, x, y, extra] of A.things) if (!(THINGS[kind].breaks && game.broken[keyOf(id, { kind, x, y })])) addThing(g, kind, x, y, extra);
  placeRow(g);
  [p.x, p.y] = at || A.start; p.vx = p.vy = 0; g.kx = g.ky = 0; p.prompt = p.tip = null; p.slowed = false;
  if (!g.suitSwims()) keepDry(g, p);
  p.swim = wet(g, p.x, p.y);
  placeFriends(g); placeHerds(g);
  if (id === 'kitchen') {
    game.kitchen.on = true;
    const what = p.basket, K = game.kitchen; p.basket = {};
    if (Object.keys(what).length) { for (const k in what) K.stock[k] = (K.stock[k] || 0) + what[k]; g.emit('deliver', p.x, p.y, { what }); }
    if (game.crew.doctor && p.hp < p.hpMax && p.out <= 0) { p.hp = p.hpMax; g.emit('heal', p.x, p.y); }
  }
  if (from !== undefined) g.emit('area', p.x, p.y, { id, from });
}
/** What there is one more of when you buy it: the ovens in the kitchen, the beds in the garden. */
export function placeRow(g) {
  const { game } = g, L = game.things;
  const [kind, spots, n] = game.area === 'kitchen' ? ['oven', KITCHEN.ovenSpots, game.kitchen.ovens.length] : game.area === GARDEN.area ? ['bed', GARDEN.spots, game.garden.length] : [null, [], 0];
  if (kind) {
    for (let i = L.length - 1; i >= 0; i--) if (L[i].kind === kind && L[i][kind] >= n) L.splice(i, 1);
    for (let i = L.filter((t) => t.kind === kind).length; i < n; i++) addThing(g, kind, ...spots[i], { [kind]: i });
  }
  g.solids = L.map(solidOf).filter(Boolean); g.pits = L.filter((t) => THINGS[t.kind].pit);
}
