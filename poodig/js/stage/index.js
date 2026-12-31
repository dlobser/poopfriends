// Poop Dig: the stage (CONTRACT.md, "The look"). It reads the world and its events, never writes to them, and keeps what only the picture knows: the camera, the shake, springs, bits and words.
//   createStage({ world, friends, art }) -> { hold, step(dt, events, world), settle(), resize(), lay(world, alpha) -> the list of sprites, cam, drop, ... }
import { FIELD as F, HERO, LAY, VIEW, NUGGET, SWEET, LOOK as LK, FEEL, FLAVOURS, COAT, aim, stopOf } from '../core/catalog.js';
import { createList, ONE } from './list.js';
import { view, stepHero, drawHero, stepBeast, drawBeast, poo, crumb, MARK } from './actors.js';
import { SAY } from '../render/words.js';
const S = Math.sin, K = Math.cos, PI = Math.PI, clamp = (v, a, b) => (v < a ? a : v > b ? b : v), rnd = (a = 1, b) => (b === undefined ? Math.random() * a : a + Math.random() * (b - a)), lin = (c) => c.map((v) => Math.pow(v / 255, 2.2));
const GOLD = lin([255, 206, 80]), CREAM = lin([255, 246, 232]), FIZZY = lin([170, 232, 255]), DARK = [0.05, 0.01, 0.05], WHITE = [1, 1, 1], PARTY = [[240, 48, 127], [40, 178, 176], [255, 200, 70], [150, 84, 214], [255, 246, 232]].map(lin);

export function createStage({ world, friends, art }) {
  const L = createList(art.frames), bits = [], puffs = [], rings = [], pops = [], dead = [], heroes = world.heroes.map(view), beasts = new Map(), nugs = new Map(), sweets = new Map(), lying = new Map(); let shake = 0, px = 0, py = 0, vx = 0, vy = 0, zoom = 0, landed = true, partyT = 0, trickle = 0, wx = world;
  const app = () => (typeof window !== 'undefined' && window.app && window.app.save) || {}, much = () => clamp(Math.min(FEEL.shake, app().shake ?? 1), 0, 1), few = () => (app().quality === 0 ? 0.5 : 1);
  const stage = { hold: 0, time: 0, friends, cam: { x: 0, y: 0, z: 1 }, eye: { x: world.heroes[0].x, y: 0 }, drop: { y: 0, s: 1 }, get shaking() { return shake; }, step, settle, resize() { look(0); }, lay };

  /* ---------------------------------------------------------------- what flies */
  const bit = (s, x, y, vx, vy, r, col, life = 0.6, g = 900, al = 1) => { if (bits.length >= LK.many.bits) bits.shift(); bits.push({ s, x, y, vx, vy, r, col, t: 0, life, g, a: rnd(6.3), w: rnd(-12, 12), al }); };
  /** n crumbs away from a (spread: how wide), at speed v */
  function spray(n, x, y, a, spread, v, col, r = [0.35, 0.8], life = 0.55, s) { n = Math.max(1, Math.round(n * few())); for (let i = 0; i < n; i++) { const b = a + rnd(-spread, spread), q = v * rnd(0.35, 1); bit(s || (i % 2 ? 'crumb' : 'crumb2'), x + rnd(-4, 4), y + rnd(-4, 4), K(b) * q, S(b) * q, rnd(r[0], r[1]), typeof col[0] === 'number' ? col : col[i % col.length], life * rnd(0.6, 1.2)); } }
  const puff = (x, y, r, col, life = 0.5, vx = 0, vy = 0, al = 0.75) => { if (puffs.length >= LK.many.puffs) puffs.shift(); puffs.push({ x, y, r, col, t: 0, life, vx, vy, a: rnd(6.3), al }); };
  const ringAt = (x, y, r, col, life = 0.35, w = 7) => rings.push({ x, y, r, col, t: 0, life, w });
  const pop = (o) => { pops.push({ t: 0, life: 1, size: 24, al: 1, ...o }); if (pops.length > LK.many.pops) pops.shift(); };
  const jolt = (s, dx = 0, dy = 0, z = 0) => { shake = Math.min(LK.shake.max, Math.max(shake, s)); vx += dx * 34; vy += dy * 34; zoom = Math.max(zoom, z); };

  /* ---------------------------------------------------------------- the camera of an upright phone stays a little ahead of him; dt 0: at once */
  function look(dt) {
    if (LAY.whole) return; const h = wx.heroes[0], k = dt ? 1 - Math.exp(-dt * 5) : 1, on = h.state === 'up', e = stage.eye; if (on || !dt) { const x = on ? h.x + K(h.a) * 60 : F.W / 2, y = on ? h.y + S(h.a) * 70 : 0; e.x += (x - e.x) * k; e.y += (y - e.y) * k; } else if (h.lives > 0 && wx.phase === 'play' && heroes[0].downT > 0.9) { e.x += (F.W / 2 - e.x) * k; e.y += (0 - e.y) * k; }
    const hw = LAY.win.w / LAY.z / 2, hh = LAY.win.h / LAY.z / 2; e.x = clamp(e.x, hw - F.wall, F.W + F.wall - hw); e.y = clamp(e.y, hh, F.H + F.plate - hh); aim(e.x, e.y);
  }
  const sideOf = (e) => (e.k >= 0 && heroes[e.k] ? heroes[e.k] : null), bandTone = (tint) => crumb(tint || 1);

  const ON = {
    serve() { beasts.clear(); nugs.clear(); sweets.clear(); lying.clear(); bits.length = puffs.length = rings.length = dead.length = 0; landed = false; partyT = 0; for (const v of heroes) { v.tag = 3.4; v.glad = 0; } },
    bite(e) { const v = sideOf(e); if (v) { v.bite = 0; v.body.v += 1.1; } const c = bandTone(e.tint), b = e.a + PI; spray(e.first ? 6 : 4, e.x, e.y, b, 1.25, 170 + 90 * (1 - e.power), c, [0.3, 0.62], 0.42); },
    full(e) { const v = sideOf(e); if (v) v.body.v -= 4; pop({ text: SAY.full, x: e.x, y: e.y, up: 46, on: e.k, size: 24, life: 0.8 }); },
    poop(e) { const v = sideOf(e); if (v) { v.push = 0.2; v.butt.v += 13; } const b = e.a + PI; if (few() === 1 || Math.random() < 0.5) puff(e.x + K(b) * 30, e.y + S(b) * 30, 9, poo(e.tint), 0.28, K(b) * 60, S(b) * 60, 0.5); spray(1, e.x + K(b) * 24, e.y + S(b) * 24, b, 0.7, 260, poo(e.tint), [0.2, 0.36], 0.3, 'lump'); },
    strain(e) { const v = sideOf(e); if (v) { v.push = 0.42; v.butt.v += 7; } const b = e.a + PI; for (let i = 0; i < 3; i++) bit('drop', e.x + K(e.a) * 12 + rnd(-5, 5), e.y - 16, rnd(-120, 120), rnd(-230, -120), 0.45, FIZZY, 0.5); puff(e.x + K(b) * 28, e.y + S(b) * 28, 8, CREAM, 0.35, K(b) * 50, S(b) * 50, 0.4); if (!pops.some((p) => p.k === e.k && p.say)) pop({ text: e.why === 'empty' ? SAY.empty : SAY.blocked, x: e.x, y: e.y, up: 46, on: e.k, size: 23, life: 1.1, k: e.k, say: true }); },
    lump(e) { const c = poo(e.tint); rings.push({ x: e.x, y: e.y, r: 17, col: c, t: 0, life: 0.22, splat: rnd(6.3) }); spray(4, e.x, e.y, rnd(6.3), 3.2, 190, c, [0.2, 0.42], 0.36, 'lump'); },
    coat(e) { const v = beasts.get(e.c); if (v) { v.hit = 0.16; v.hx = e.dx; v.hy = e.dy; v.body.v += 9 + 3 * e.step; } const c = poo(e.tint); rings.push({ x: e.x - e.dx * 8, y: e.y - e.dy * 8, r: 17 + 3 * e.step, col: c, t: 0, life: 0.24, splat: rnd(6.3) }); spray(4 + e.step * 2, e.x - e.dx * 10, e.y - e.dy * 10, Math.atan2(-e.dy, -e.dx), 1.2, 230 + 40 * e.step, c, [0.24, 0.55], 0.42, 'lump'); },
    shed(e) { const v = beasts.get(e.c); if (v) { v.shed = 0.25; v.body.v -= 6; } const c = v && v.last ? poo(v.last) : poo(3); spray(6, e.x, e.y, -PI / 2, 1.8, 210, c, [0.3, 0.6], 0.55, 'lump'); },
    wash(e) { ON.shed(e); for (let i = 0; i < 6; i++) bit('bub', e.x, e.y, rnd(-150, 150), rnd(-190, 20), rnd(0.2, 0.4), WHITE, 0.5, -60, 0.8); },
    set(e) {
      const v = beasts.get(e.c), n = { t: 0, flip: v ? v.flip : 1 }; nugs.set(e.i, n); beasts.delete(e.c); const w = wx.nuggets.find((q) => q.id === e.i), cs = w ? w.tints.map(poo) : [CREAM]; for (let i = 0; i < 7; i++) { const a = i * 0.9 + rnd(0.5); puff(e.x + K(a) * 13, e.y + S(a) * 13, rnd(12, 19), i % 2 ? CREAM : cs[i % cs.length].map((q) => q * 0.5 + 0.35), 0.5, K(a) * 95, S(a) * 95, 0.85); }
      spray(14, e.x, e.y, 0, 3.2, 330, cs, [0.3, 0.7], 0.6, 'lump'); ringAt(e.x, e.y, 54, CREAM, 0.3, 8); for (let i = 0; i < 5; i++) { const a = -PI / 2 + (i - 2) * 0.5; bit('star', e.x, e.y, K(a) * 230, S(a) * 230, 0.42, ONE, 0.65, 520); } jolt(LK.shake.set * (0.8 + e.power * 0.5), 0, 0, LK.zoom.set); if (e.pts) pop({ n: e.pts, x: e.x, y: e.y - 26, size: 27 + e.band * 3, life: 1.1, gold: e.band > 1 });
    },
    nugget(e) { const c = poo(e.tint); spray(14, e.x, e.y, 0, 3.2, 270, c, [0.3, 0.7], 0.6); ringAt(e.x, e.y, 40, CREAM, 0.26, 6); if (e.pts) pop({ n: e.pts, x: e.x, y: e.y - 24, size: 24 }); const v = sideOf(e); if (v) { v.body.v += 4; v.glad = 0.7; } },
    nuggetGone(e) { spray(8, e.x, e.y, 0, 3.2, 200, poo(3), [0.3, 0.6], 0.5); },
    wobble(e) { for (let i = 0; i < 6; i++) bit('crumb', e.x + rnd(-24, 24), e.y + SWEET.r, rnd(-20, 20), rnd(20, 90), rnd(0.3, 0.6), CREAM, 0.6); jolt(LK.shake.fall * 0.7); },
    fall(e) { puff(e.x - 20, e.y - 10, 16, CREAM, 0.4, -40, -20, 0.6); puff(e.x + 20, e.y - 10, 16, CREAM, 0.4, 40, -20, 0.6); jolt(LK.shake.fall); },
    flat(e) { const v = beasts.get(e.c); if (v) { dead.push({ kind: e.kind, i: e.i, x: e.x, y: e.y, flip: v.flip, t: 0, held: true }); beasts.delete(e.c); } spray(8, e.x, e.y, -PI / 2, 1.4, 300, PARTY, [0.3, 0.5], 0.6, 'shard'); },
    land(e) {
      const p = e.power, tone = wx.cake ? lin(FLAVOURS[wx.cake.flavour].sweet) : CREAM, big = e.n || e.heroes; for (const d of dead) if (d.i === e.i) { d.held = false; d.y = e.y - 5; d.t = 0; } sweets.delete(e.i);
      spray(22 + 26 * p, e.x, e.y - 14, -PI / 2, 1.5, 380 + 420 * p, [tone, tone, CREAM], [0.4, 1.1], 0.95, 'shard'); spray(12, e.x, e.y - 4, -PI / 2, 1.5, 300, CREAM, [0.3, 0.7], 0.7); for (const s of [-1, 1]) for (let i = 0; i < 5; i++) puff(e.x + s * (12 + i * 9), e.y - 6 - rnd(8), rnd(16, 26) * (0.8 + p * 0.5), i % 2 ? CREAM : tone.map((q) => q * 0.4 + 0.5), 0.55 + 0.1 * i, s * (120 + 210 * p) * rnd(0.5, 1), rnd(-60, -10), 0.8);
      ringAt(e.x, e.y - 12, 90 + 90 * p, CREAM, 0.38, 14); if (big) { ringAt(e.x, e.y - 12, 60 + 60 * p, GOLD, 0.5, 9); for (let i = 0; i < 9; i++) { const a = -PI / 2 + (i - 4) * 0.33; bit('star', e.x, e.y - 20, K(a) * rnd(300, 460), S(a) * rnd(300, 520), rnd(0.5, 0.85), ONE, 1, 800); } }
      jolt(LK.shake.land[0] + LK.shake.land[1] * p, 0, 4 + 9 * p, LK.zoom.land * (0.4 + p)); if (e.pts) pop({ n: e.pts, x: e.x, y: e.y - 60, size: 40 + 8 * e.n, life: 1.6, gold: true, big: true });
    },
    crumble(e) { sweets.delete(e.i); spray(16, e.x, e.y, 0, 3.2, 220, [lin(FLAVOURS[wx.cake.flavour].sweet), CREAM], [0.3, 0.8], 0.6, 'shard'); jolt(1.5); },
    wake(e) { const v = beasts.get(e.c); if (v) { v.wake = 0.5; v.body.v -= 8; } pop({ text: '!', x: e.x, y: e.y - 30, size: 30, life: 0.55 }); },
    chew(e) { spray(2, e.x, e.y, e.a + PI, 1.1, 130, bandTone(e.tint), [0.24, 0.45], 0.35); },
    fizz(e) { jolt(1.6); for (let i = 0; i < 6; i++) bit('bub', e.x + K(e.a) * 18, e.y + S(e.a) * 18, K(e.a) * rnd(80, 260) + rnd(-90, 90), S(e.a) * rnd(80, 260) + rnd(-90, 90), rnd(0.25, 0.5), WHITE, 0.45, -100, 0.9); },
    hurt(e) {
      const v = heroes[e.k]; v.downT = 0; v.by = e.by; v.ox = wx.heroes[e.k].x; v.oy = wx.heroes[e.k].y; v.dir = K(e.a || 0) < 0 ? -1 : 1; ringAt(e.x, e.y, 70, lin([255, 90, 130]), 0.35, 10); for (let i = 0; i < 8; i++) { const a = i * PI / 4 + 0.3; bit('star', e.x, e.y, K(a) * 250, S(a) * 250 - 60, 0.5, ONE, 0.75, 500); } if (e.by === 'fizz') for (let i = 0; i < 10; i++) bit('bub', e.x, e.y, rnd(-200, 200), rnd(-240, 40), rnd(0.25, 0.55), WHITE, 0.6, -80, 0.9);
      jolt(LK.shake.hurt, 0, 0, 0.01); pop({ text: SAY.ouch, x: e.x, y: e.y - 38, size: 34, life: 1 });
    },
    back(e) { const v = heroes[e.k], h = wx.heroes[e.k]; Object.assign(v, view(h), { tag: 3 }); for (let i = 0; i < 6; i++) puff(h.x + rnd(-14, 14), h.y + rnd(-10, 14), rnd(13, 20), CREAM, 0.45, rnd(-90, 90), rnd(-60, 20), 0.8); },
    treatSeen(e) { ringAt(e.x, e.y, 34, GOLD, 0.4, 5); },
    treat(e) { for (let i = 0; i < 10; i++) { const a = i * PI / 5; bit(i % 2 ? 'star' : 'conf', e.x, e.y, K(a) * 240, S(a) * 240 - 60, 0.45, i % 2 ? ONE : PARTY[i % 5], 0.7, 480); } ringAt(e.x, e.y, 60, GOLD, 0.35, 8); pop({ n: e.pts, x: e.x, y: e.y - 28, size: 30, life: 1.2, gold: true }); const v = sideOf(e); if (v) { v.body.v += 5; v.glad = 0.9; } },
    spare(e) { pop({ text: SAY.spare, x: e.x, y: e.y - 56, size: 26, life: 1.8 }); },
    cleared() { partyT = 1.9; for (const v of heroes) v.glad = 3; for (const s of [0.2, 0.5, 0.8]) burst(F.W * s, 60); }, 
  };
  function burst(x, y) { const n = Math.round(16 * few()); for (let i = 0; i < n; i++) bit(i % 5 ? 'conf' : 'star', x, y, rnd(-330, 330), rnd(-300, 120), rnd(0.5, 0.95), i % 5 ? PARTY[i % 5] : ONE, 1.5, 420); }

  function step(dt, events, w) {
    wx = w; const d = dt * (stage.hold > 0 ? 0.12 : 1); stage.time += d;
    for (const e of events) { stage.hold = Math.max(stage.hold, stopOf(e)); if (ON[e.type]) ON[e.type](e); }
    /* the cake is put on its plate, and taken away again */
    const D = stage.drop, sv = LK.drop; if (w.phase === 'serve') { const u = w.t / sv; if (u < 1) { D.y = -1010 * (1 - u * u); D.s = 1.02; } else { const q = w.t - sv; D.y = 0; D.s = 1 - 0.05 * Math.exp(-q * 8) * K(q * 34); if (!landed) { landed = true; jolt(LK.shake.serve, 0, 7, 0.008); for (const s of [-1, 1]) for (let i = 0; i < 7; i++) puff(F.W / 2 + s * (F.W / 2 - i * 34), F.H + 4 - rnd(10), rnd(22, 36), CREAM, 0.6, s * rnd(40, 160), rnd(-70, -10), 0.8); spray(26, F.W / 2, F.air, -PI / 2, 1.5, 300, PARTY, [0.4, 0.8], 0.8, 'conf'); for (const b of bits) if (b.t === 0 && b.y < F.air + 8) b.x = rnd(20, F.W - 20); for (const v of heroes) v.body.v += 8; } } } else if (w.phase === 'cleared' && w.t > 1.95) { const u = (w.t - 1.95) / 0.42; D.y = -1060 * u * u; D.s = 1 + 0.03 * Math.min(1, u); } else { landed = true; D.y = 0; D.s = 1; }
    if (partyT > 0) { partyT -= d; if ((trickle += d) > 0.16) { trickle = 0; burst(rnd(80, F.W - 80), rnd(-10, 60)); } }

    w.heroes.forEach((h, k) => { const v = heroes[k]; if (h.state === 'up') { v.downT = 0; stepHero(v, h, d); } else v.downT = (v.downT || 0) + d; });
    const seen = new Set(); for (const c of w.creatures) { let v = beasts.get(c.id); if (!v) beasts.set(c.id, v = view(c)); seen.add(c.id); if (c.coat) v.last = c.tints[c.coat - 1]; stepBeast(v, c, d); } for (const id of beasts.keys()) if (!seen.has(id)) beasts.delete(id);
    for (const s of w.sweets) { let v = sweets.get(s.i); if (!v) sweets.set(s.i, v = { t: 0, drip: 0 }); v.t = s.state === 'wobble' ? v.t + d : 0; if (s.state === 'wobble' && (v.drip += d) > 0.05) { v.drip = 0; bit(Math.random() < 0.5 ? 'crumb' : 'crumb2', s.x + rnd(-24, 24), s.y + SWEET.r - 3, rnd(-14, 14), rnd(30, 90), rnd(0.25, 0.5), CREAM, 0.6); } if (s.state === 'fall' && (v.drip += d) > 0.025) { v.drip = 0; puff(s.x + rnd(-16, 16), s.y - 26, rnd(7, 13), CREAM, 0.32, 0, -40, 0.45); } }
    for (const n of nugs.values()) n.t += d; for (const q of dead) { q.t += d; if (q.held) { const s = w.sweets.find((o) => o.i === q.i); if (s) { q.y = s.y + SWEET.r - 6; q.x += (s.x - q.x) * 0.2; } else if (q.t > 1) q.t = 9; } } for (let i = dead.length; i--;) if (dead[i].t > 1.1 && !dead[i].held) dead.splice(i, 1);
    for (const c of w.creatures) if (c.state === 'warn') { const v = beasts.get(c.id); v.len = w.grid.reach(c.x, c.y, c.fa, 300, 6); }

    const air = (l) => { for (let i = l.length; i--;) { const b = l[i]; b.t += d; if (b.t >= b.life) l.splice(i, 1); } }; for (const b of bits) { b.vy += b.g * d; b.x += b.vx * d; b.y += b.vy * d; b.a += b.w * d; if (b.s === 'conf') { b.vx *= 1 - 1.6 * d; b.vy *= 1 - 1.8 * d; } } for (const p of puffs) { p.x += p.vx * d; p.y += p.vy * d; p.vx *= 1 - 4 * d; p.vy *= 1 - 4 * d; } air(bits); air(puffs); air(rings); for (const p of pops) p.t += dt; for (let i = pops.length; i--;) if (pops[i].t >= pops[i].life) pops.splice(i, 1);
    /* the shake: a jolt on a spring and a tremble that dies away, both by the setting */
    shake *= Math.exp(-dt / LK.shake.gone * 1.1); if (shake < 0.05) shake = 0; zoom *= Math.exp(-dt * 7); if (zoom < 1e-4) zoom = 0; for (let i = 0; i < 2; i++) { vx += (-620 * px - 24 * vx) * dt / 2; vy += (-620 * py - 24 * vy) * dt / 2; px += vx * dt / 2; py += vy * dt / 2; } if (Math.abs(px) + Math.abs(py) + (Math.abs(vx) + Math.abs(vy)) * 0.02 < 0.03) px = py = vx = vy = 0;
    shakeTo(dt); look(dt);
  }
  let trem = 0; function shakeTo(dt) { trem += dt; const m = much(), C = stage.cam, z = 1 + zoom * m, lim = 40; C.z = z; C.x = clamp((px + S(trem * 71) * shake * 0.7 + S(trem * 113 + 2) * shake * 0.4) * m, -lim, lim) - (z - 1) * VIEW.w / 2; C.y = clamp((py + S(trem * 83 + 1) * shake * 0.7 + S(trem * 127) * shake * 0.4) * m, -lim, lim) - (z - 1) * VIEW.h / 2; }
  function settle() { stage.hold = 0; shake = px = py = vx = vy = zoom = 0; stage.cam.x = stage.cam.y = 0; stage.cam.z = 1; bits.length = puffs.length = rings.length = pops.length = 0; }

  /* ---------------------------------------------------------------- the picture */
  function sweet(s, v, x, y) {
    const n = 'sweet' + (s.tint >> 3), t = stage.time, eaten = s.left < s.cells * 0.985; if (s.state === 'fall') { const q = clamp(s.vy / SWEET.top, 0, 1); for (const o of [-22, 0, 22]) L.line(x + o, y - 34 - 74 * q, x + o, y - 16, 4, CREAM, 0.34 * q); L.pic(n, x + 5, y + 8, 1, 0, DARK, 0.4, 0, 11); L.pic(n, x, y, 1, 0, ONE, 1, 0, 0, 1 - 0.16 * q, 1 + 0.24 * q); return; }
    if (s.state === 'wobble') { const u = clamp(v.t / SWEET.wobble, 0, 1), g = 0.55 + 0.6 * u, a = S(v.t * 34) * 0.19 * g, ox = S(v.t * 34 + 1.2) * 4.2 * g, oy = Math.abs(S(v.t * 34)) * -2.5 * g; L.pic(n, x + 5 + ox, y + 7, 1.02, a, DARK, 0.5, 0, 11); L.ring(x + ox, y + oy, 34 + 3 * S(t * 26), 4.5, WHITE, 0.55 + 0.4 * S(t * 26)); L.pic(n, x + ox, y + oy, 0.99, a, ONE, 1, 0.10 + 0.10 * S(t * 26), eaten ? 5 : 0); L.word('!', x, y - 50 - 4 * Math.abs(S(t * 13)), 44, 1, ONE, a * 0.6); return; }
    L.pic(n, x + 2, y + 3, 1.03, 0, DARK, 0.45, 0, 11); L.pic(n, x, y, 0.96, (s.i * 1.3) % 0.7, ONE, 1, 0, eaten ? 5 : 0);
  }
  function lay(w, al) {
    L.start(); const t = stage.time, at = (o) => [o.px + (o.x - o.px) * al, o.py + (o.y - o.py) * al], two = w.heroes.length > 1;
    for (const q of w.treats) if (q.seen) { const y = q.y + S(t * 3 + q.i) * 1.5; L.blob(q.x, y, 30, GOLD, 0.42 + 0.12 * S(t * 5), 0); L.pic('treat' + q.i % 3, q.x + 2, y + 4, 1.05, 0, DARK, 0.4, 0, 11); L.pic('treat' + q.i % 3, q.x, y, 1.05, S(t * 2 + q.i) * 0.12); } else { const u = (t * 0.55 + q.i * 0.37) % 1, g = Math.max(0, S(u * PI * 2.5)) * (u < 0.4 ? 1 : 0); L.blob(q.x, q.y, 9, WHITE, 0.22, 0); L.glint(q.x, q.y, 6 + 10 * g, t * 0.6 + q.i, WHITE, 0.4 + 0.6 * g); }
    for (const n of w.nuggets) {
      const v = nugs.get(n.id) || { t: 9, flip: 1 }, u = Math.min(1, v.t / 0.3), k = v.t < 0.3 ? 1 + S(u * PI) * 0.34 : 1, eaten = n.left < n.cells * 0.97, K5 = eaten ? 5 : 0, c = n.tints, y = n.y + 1; if (n.left > n.cells * 0.75) L.pic('stuck-' + n.kind, n.x, y, k * 0.95, 0, ONE, 1, 0, 0, v.flip, 1); L.pic('nug', n.x + 2, y + 4, k, 0, DARK, 0.45, 0, 11); L.pic('nug', n.x, y, k, 0, poo(c[0] || 3), 1, 0, K5, v.flip); if (c[1]) L.pic('nug2', n.x, y, k, 0, poo(c[1]), 1, 0, K5, v.flip); if (c[2]) L.pic('nug3', n.x, y, k, 0, poo(c[2]), 1, 0, K5, v.flip); if (n.left > n.cells * 0.6) L.pic('eye-shut', n.x + 1, y + 1, 0.9 * k, 0, ONE, 1, 0, K5, v.flip); }
    for (const s of w.sweets) if (s.state === 'rest') sweet(s, sweets.get(s.i) || { t: 0 }, s.x, s.y);
    for (const c of w.creatures) if (c.state === 'warn' || c.state === 'fizz') {
      const [x, y] = at(c), v = beasts.get(c.id) || {}, dx = K(c.fa), dy = S(c.fa); if (c.state === 'warn') { const len = v.len || 0, f = 0.5 + 0.5 * S(t * 38); if (len > 24) { L.line(x + dx * 22, y + dy * 22, x + dx * (len - 8), y + dy * (len - 8), 15, FIZZY, 0.20 + 0.16 * f); for (let i = 0, n = Math.floor((len - 20) / 17); i < n; i++) { const q = 26 + (i * 17 + (t * 120) % 17); if (q < len - 4) L.pic('bub', x + dx * q, y + dy * q, 0.24 + 0.05 * f, 0, WHITE, 0.9); } L.ring(x + dx * len, y + dy * len, 13 + 3 * f, 4, WHITE, 0.8); } }
      else if (c.len > 8) { const l = c.len; L.line(x + dx * 20, y + dy * 20, x + dx * Math.max(21, l - 10), y + dy * Math.max(21, l - 10), 19, FIZZY, 0.75); L.line(x + dx * 20, y + dy * 20, x + dx * Math.max(21, l - 10), y + dy * Math.max(21, l - 10), 9, WHITE, 0.9); const n = Math.floor(l / 9); for (let i = 0; i < n; i++) { const q = (i * 9 + t * 640) % l, o = S(i * 2.4 + t * 9) * (5 + q * 0.03); L.pic('bub', x + dx * q - dy * o, y + dy * q + dx * o, 0.34 + 0.2 * S(i * 3.1) ** 2, i, WHITE, 0.95); } for (let i = 0; i < 4; i++) L.pic('puff', x + dx * l + S(i * 2 + t * 30) * 8, y + dy * l + K(i * 3 + t * 27) * 8, 0.36, i + t * 4, WHITE, 0.7, 0.3); }
    }
    for (const q of rings) if (q.splat !== undefined) { const u = q.t / q.life; L.pic('splat', q.x, q.y, q.r / 22 * (0.45 + 0.65 * Math.sqrt(u)), q.splat, q.col, 1 - u * u); }
    for (const q of dead) { const u = q.held ? 1 : Math.min(1, q.t / 0.18), a = q.t > 0.8 && !q.held ? 1 - (q.t - 0.8) / 0.3 : 1; L.pic(q.kind, q.x, q.y, 1, 0, ONE, a, 0, 0, q.flip * (1.5 + 0.3 * S(u * PI)), 0.26); L.pic('eye-shut', q.x + q.flip * 10, q.y - 3, 1.1, 0, ONE, a, 0, 0, q.flip, 0.6); }
    for (const c of w.creatures) { const v = beasts.get(c.id); if (!v) continue; const [x, y] = at(c); drawBeast(L, v, c, x, y, t); if (c.state === 'wait') for (let i = 0; i < 2; i++) { const u = (t * 0.45 + i * 0.5 + c.id * 0.3) % 1; L.word('z', x + 12 + u * 9 + S(u * 7) * 3, y - 14 - u * 20, 13 + 9 * u, S(u * PI) * 0.95); } }
    for (const q of w.lumps) { const [x, y] = at(q), a = Math.atan2(q.vy, q.vx), sp = Math.min(1, Math.hypot(q.vx, q.vy) / 520), c = poo(q.tint); L.line(x - K(a) * 26 * sp, y - S(a) * 26 * sp, x, y, 5, c.map((z) => Math.pow(z, 0.4545)), 0.5); L.pic('lump', x + 2, y + 3, 1.05, a, DARK, 0.5, 0, 11); L.pic('lump', x, y, 0.98, a, c, 1, 0, 0, 1 + 0.25 * sp, 1 - 0.12 * sp); }
    w.heroes.forEach((h, k) => {
      const v = heroes[k]; if (h.state === 'out' && v.downT > 1) return; const party = w.phase === 'cleared' && !h.moving; let [x, y] = at(h);
      if (h.state !== 'up') { const q = v.downT || 0; if (q > 1.05) return; const a = q > 0.9 ? 1 - (q - 0.9) / 0.15 : 1; x = v.ox; y = v.oy; if (v.by === 'sweet') drawHero(L, v, h, { x, y: y + 10, time: t, two, al: a, face: 'hurt', flat: true }); else { const u = Math.min(1, q / 0.55); drawHero(L, v, h, { x, y: y - S(u * PI) * 16, time: t, two, al: a, face: 'hurt', spin: (1 - (1 - u) ** 2) * PI * 2 * (v.flip || 1) }); } for (let i = 0; i < 3; i++) { const b = t * 5 + i * 2.1; L.pic('star', x + K(b) * 24, y - 26 + S(b) * 7, 0.4, b, ONE, a); } return; }
      if (party) y -= Math.abs(S(t * 8 + k)) * 13; drawHero(L, v, h, { x, y, time: t, two, al: 1 }); if (h.safe > 0) L.bubble(x, y, 35 + S(t * 7) * 1.2, WHITE, h.safe < 0.6 ? 0.35 + 0.35 * S(t * 30) : 0.85, t * 3);
      if (two && v.tag > 0) L.word('P' + (k + 1), x, y - 46 - 3 * S(t * 5), 25, Math.min(1, v.tag * 2), MARK[k].map((c) => c * 0.75 + 0.25));
    });
    for (const s of w.sweets) if (s.state !== 'rest') { const [x, y] = at(s); sweet(s, sweets.get(s.i) || { t: 0 }, x, y); }
    for (const p of puffs) { const u = p.t / p.life; L.pic('puff', p.x, p.y, p.r / 30 * (0.6 + 0.7 * Math.sqrt(u)), p.a, p.col, p.al * (1 - u) * (1 - u * 0.3), 0.22); }
    for (const q of rings) if (q.splat === undefined) { const u = q.t / q.life; L.ring(q.x, q.y, q.r * (0.3 + 0.7 * Math.sqrt(u)), q.w * (1 - u) + 1, q.col.map((z) => Math.pow(z, 0.4545)), 0.9 * (1 - u)); }
    for (const b of bits) { const u = b.t / b.life; L.pic(b.s, b.x, b.y, b.r * (u > 0.65 ? 1 - (u - 0.65) / 0.35 * 0.8 : 1), b.a, b.col, b.al); }
    const half = LAY.win.w / LAY.z / 2, cx = (LAY.win.x + LAY.win.w / 2 - LAY.x) / LAY.z; for (const p of pops) { const u = p.t / p.life, k = p.t < 0.12 ? 0.5 + p.t / 0.12 * 0.72 : p.t < 0.2 ? 1.22 - (p.t - 0.12) / 0.08 * 0.22 : 1, a = u > 0.7 ? 1 - (u - 0.7) / 0.3 : 1, size = p.size * k, o = p.on === undefined ? p : w.heroes[p.on], hw = p.text ? L.half(p.text, p.size) : p.size * 1.6, x = clamp(o.x, cx - half + hw + 6, cx + half - hw - 6), y = Math.max(20, o.y - (p.up || 0) - (1 - (1 - u) ** 2) * (p.big ? 46 : 28)); if (p.text) L.word(p.text, x, y, size, a); else L.points(p.n, x, y, size, a, p.gold); }
    return L;
  }
  look(0); void HERO; void NUGGET; void COAT; return stage;
}
