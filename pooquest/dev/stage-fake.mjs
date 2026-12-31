// A made-up game of the shape in CONTRACT.md 3 and 12, for testing the stage alone. No rules: you walk where `go` says, everything goes through its states by the clock.
import { AREAS, THINGS, BEASTS, CREW, SUITS, PLAYER, POOPS, KITCHEN, INGREDIENT_IDS, GARDEN, CROPS, CROP_IDS, FRUIT, TALK, TIPS } from '../js/core/catalog.js';

const GROW = 5000, REGROW = 8000;      // ms: everything grows fast here

export function fakeGame({ area = 'yard', busy = 0 } = {}) {
  let uid = 1, T = 0, goal = null, fireT = 0, sown = 0;
  const g = {
    area, time: 0, now: 0, events: [], mess: { stamps: [], stampN: 0 }, animals: [], shots: [], zones: [], drops: [], things: [], friends: [], crew: {}, heard: {}, garden: GARDEN.spots.slice(0, busy ? 8 : 4).map(() => ({ crop: null, state: 0, at: 0, readyAt: 0, grow: 0 })),
    player: { x: 0, y: 0, vx: 0, vy: 0, dirX: 1, dirY: 0, face: 1, moving: false, z: 0, jumpT: -1, hp: 3, hpMax: 3, safe: 0, hurtT: 9, out: 0, gut: { plop: 3, pellet: 0, pie: 0 }, gutN: 3, gutCap: 8, sel: 'plop', cool: 0, hungry: false, fat: 0.4, swim: false, slowed: false, suit: null, blown: 0, suits: [], pack: [null, null], packCap: 2, basket: {}, corn: 0, prompt: null, tip: null },
    goto(id, at) {
      const from = g.area, A = AREAS[id]; g.area = id; g.arena = { w: A.w, h: A.h }; g.exits = A.exits; g.water = A.water; g.islands = A.islands; [g.player.x, g.player.y] = at || A.start; g.shots = []; g.zones = []; g.drops = []; g.player.tip = null; goal = null;
      g.things = A.things.map(([kind, x, y, extra]) => ({ uid: uid++, kind, s: THINGS[kind].s, x, y, state: 0, readyAt: 0, hot: false, vis: null, ...extra, ...(THINGS[kind].shake && { state: 2, s: THINGS[kind].s2 }), ...(extra && extra.tip && { text: TIPS[extra.tip], heard: !!g.heard[extra.tip] }) })); if (id === GARDEN.area) g.garden.forEach((b, i) => g.things.push({ uid: uid++, kind: 'bed', bed: i, s: 'prop.bed', x: GARDEN.spots[i][0], y: GARDEN.spots[i][1], ...b, vis: null })); if (id === 'kitchen') for (const [x, y] of KITCHEN.ovenSpots) g.things.push({ uid: uid++, kind: 'oven', s: 'prop.oven.hot', x, y, state: 0, hot: true, vis: null });
      g.animals = A.herds.flatMap((h) => Array.from({ length: h.n }, (_, i) => ({ uid: uid++, kind: h.kind, x: h.x + Math.cos(i * 2.4) * h.r * 0.7, y: h.y + Math.sin(i * 2.4) * h.r * 0.7, vx: 0, vy: 0, r: BEASTS[h.kind].r, face: i % 2 ? 1 : -1, state: 'calm', stateT: i * 0.7, aim: 0, hits: 1, hitT: 9, mad: 0, slowed: false, swim: false, vis: null })));
      while (busy && g.animals.length < 40) { const kind = ['cow', 'goose', 'chicken'][uid % 3]; g.animals.push({ uid: uid++, kind, x: (uid * 377) % A.w, y: (uid * 211) % A.h, vx: 30, vy: 0, r: 30, face: 1, state: 'calm', stateT: 0, hitT: 9, vis: null }); }
      while (busy && g.things.length < 150) g.things.push({ uid: uid++, kind: 'bush', s: 'prop.bush', x: (uid * 377) % A.w, y: (uid * 211) % A.h, state: 0, vis: null });
      g.friends = Object.keys(CREW).filter((c) => (id === 'kitchen' ? g.crew[c] : CREW[c].area === id && !g.crew[c])).map((c, i) => ({ id: c, figure: CREW[c].figure, x: id === 'kitchen' ? 250 + i * 900 : CREW[c].at[0], y: id === 'kitchen' ? 330 : CREW[c].at[1], state: id === 'kitchen' ? 'home' : 'lost', stateT: 0, vis: null }));
      g.events.push({ type: 'area', id, from });
    },
    /** walk there, straight */
    go(x, y) { goal = [x, y]; }, get there() { return !goal; }, fire() { fireT = 1; }, use() { if (g.player.prompt) g.events.push({ type: g.player.prompt }); },
    plant(i, crop, x, y) { Object.assign(g.garden[i], { crop, state: 1, at: g.now, readyAt: g.now + GROW, grow: 0 }); g.events.push({ type: 'plant', bed: i, crop, x, y }); },
    shake(t) { const S = THINGS[t.kind].shake; t.state = 0; t.s = THINGS[t.kind].s; t.readyAt = g.now + REGROW; g.events.push({ type: 'shake', thing: t.kind, uid: t.uid, x: t.x, y: t.y }); for (let i = 0; i < S.n; i++) g.drops.push({ uid: uid++, kind: S.fruit, x: t.x + (i - 1) * 60, y: t.y + 80, z: 0, t: 0, to: false, vis: null }); },
    step(dt) {
      const p = g.player, A = g.arena; T += dt; g.time = T; g.now = T * 1000; g.events.length = 0; g.mess.stampN = 0; p.hurtT += dt; p.safe = Math.max(0, p.safe - dt); p.out = Math.max(0, p.out - dt); p.fat = 0.5 + 0.5 * Math.sin(T * 0.5); p.gutN = Math.round(p.fat * 8); p.hungry = p.fat < 0.05;
      p.moving = false; if (goal && !p.out) { const dx = goal[0] - p.x, dy = goal[1] - p.y, l = Math.hypot(dx, dy), s = Math.min(l, PLAYER.speed * dt); if (l < 4) goal = null; else { p.moving = true; p.dirX = dx / l; p.dirY = dy / l; p.x += dx / l * s; p.y += dy / l * s; p.face = dx < 0 ? -1 : 1; } }
      const wet = (l) => (l || []).some(([x, y, a, b]) => ((p.x - x) / a) ** 2 + ((p.y - y) / b) ** 2 < 1); p.swim = wet(g.water) && !wet(g.islands); p.suit = p.swim ? 'goose' : p.suit;
      if (p.jumpT >= 0) { p.jumpT += dt; const u = p.jumpT / PLAYER.jump.secs; p.z = Math.max(0, 4 * PLAYER.jump.high * u * (1 - u)); if (u >= 1) { p.jumpT = -1; p.z = 0; g.events.push({ type: 'land', x: p.x, y: p.y }); } }
      if (fireT) { fireT = 0; const d = POOPS.plop, tx = p.x - p.dirX * d.range, ty = p.y - p.dirY * d.range; g.shot({ kind: 'plop', sprite: d.sprite, mine: true, x: p.x, y: p.y, tx, ty, r: d.r, life: d.flight, color: d.color, high: 90 }); g.events.push({ type: 'fire', poop: 'plop', x: p.x, y: p.y }); }
      for (const a of g.animals) {
        const B = BEASTS[a.kind], L = B.ai === 'lob' ? ['calm', 'alert', 'wind', 'act', 'dazed'] : B.ai === 'shy' ? ['calm', 'flee', 'dazed'] : B.tough ? ['calm', 'wind', 'act'] : ['calm', 'alert', 'chase', 'wind', 'act', 'dazed']; a.stateT += dt; a.hitT += dt; const long = { calm: 3, alert: 0.5, wind: 0.9, act: 0.4, chase: 1.5, flee: 2, dazed: 7 }[a.state];
        const v = a.state === 'chase' || a.state === 'flee' ? B.speed : a.state === 'calm' ? B.speed * 0.3 : 0; a.vx = v * a.face; a.x += a.vx * dt; if (a.x < 100 || a.x > A.w - 100) { a.face = a.x < 100 ? 1 : -1; } a.swim = a.kind === 'goose' && (g.water || []).some(([x, y, rx, ry]) => ((a.x - x) / rx) ** 2 + ((a.y - y) / ry) ** 2 < 1);
        if (a.stateT > long) { a.state = L[(L.indexOf(a.state) + 1) % L.length]; a.stateT = 0; if (a.state === 'dazed') { a.hitT = 0; for (const kind of ['corn1', 'corn5', INGREDIENT_IDS[uid % 4]]) g.drops.push({ uid: uid++, kind, x: a.x + (uid % 5) * 20 - 40, y: a.y + 30, z: 0, t: 0, to: false, vis: null }); }
          if (a.state === 'act') { if (B.lob) { g.shot({ kind: 'cowpie', sprite: 'shot.pat', mine: false, x: a.x, y: a.y, tx: p.x, ty: p.y, r: 26, life: 1, color: B.lob.color, high: 260, pat: true }); g.zones.push({ uid: uid++, kind: 'mark', mine: false, x: p.x, y: p.y, r: B.lob.blast, t: 0, life: 1, color: 0, vis: null }); } else g.shot({ kind: 'squirt', sprite: 'shot.drop', mine: false, x: a.x, y: a.y, tx: p.x, ty: p.y, r: 12, life: 0.8, color: B.squirt.color, high: 0 }); } }
      }
      for (const s of g.shots) { s.t += dt; const u = Math.min(1, s.t / s.life); s.x = s.x0 + (s.tx - s.x0) * u; s.y = s.y0 + (s.ty - s.y0) * u; s.z = s.high ? 30 * (1 - u) + 4 * s.high * u * (1 - u) : 26; if (u >= 1) { const near = (o, r) => s.mine && Math.hypot(o.x - s.x, o.y - s.y) < r, b = g.things.find((o) => o.kind === 'bed' && near(o, GARDEN.r)), tree = g.things.find((o) => THINGS[o.kind].shake && o.state === 2 && near(o, THINGS[o.kind].r + 40)); if (tree) g.shake(tree); if (b) { if (!g.garden[b.bed].crop) g.plant(b.bed, CROP_IDS[sown++ % CROP_IDS.length], b.x, b.y); continue; } g.mess.stamps[g.mess.stampN++] = { kind: 'splat', x: s.x, y: s.y, r: 46, a: 0, len: 0, amount: 0.8, color: s.color, p: s.mine ? 0 : -1 }; g.events.push({ type: 'splat', x: s.x, y: s.y, r: 46 }); if (s.pat) g.zones.push({ uid: uid++, kind: 'pat', mine: false, x: s.x, y: s.y, r: 95, t: 0, life: 6, color: s.color, vis: null }); if (!s.mine && Math.hypot(s.x - p.x, s.y - p.y) < 40 && !p.safe) { p.hurtT = 0; p.safe = 1; } } }
      g.shots = g.shots.filter((s) => s.t < s.life); for (const z of g.zones) z.t += dt; g.zones = g.zones.filter((z) => z.t < z.life);
      for (const d of g.drops) { d.t += dt; const dx = p.x - d.x, dy = p.y - d.y, l = Math.hypot(dx, dy); const F = FRUIT[d.kind]; if (F && d.t > F.lie) d.got = true; d.to = F ? l < PLAYER.pickup && p.gutN < p.gutCap : d.to || l < PLAYER.pickup; if (d.to) { d.x += dx / l * Math.min(l, 700 * dt); d.y += dy / l * Math.min(l, 700 * dt); if (l < 15) { d.got = true; g.events.push({ type: 'pickup', kind: d.kind, x: d.x, y: d.y }); if (F) g.events.push({ type: 'eat', food: d.kind, n: 1 }); } } } g.drops = g.drops.filter((d) => !d.got).slice(-80);
      for (const t of g.things) if (THINGS[t.kind].gives) { t.state = Math.floor(T / 4 + t.uid) % 3; const K = THINGS[t.kind]; t.s = (t.state === 2 ? K.s2 : t.state === 1 ? K.s1 : K.s) || K.s; }
      for (const [i, b] of g.garden.entries()) { const [x, y] = GARDEN.spots[i]; if (b.state === 1) { b.grow = Math.min(1, (g.now - b.at) / GROW); if (g.now >= b.readyAt) { b.state = 2; g.events.push({ type: 'ripe', bed: i }); } } else if (b.state === 2 && g.area === GARDEN.area && Math.hypot(x - p.x, y - p.y) < GARDEN.r) { g.events.push({ type: 'give', thing: 'bed', kind: CROPS[b.crop].gives, x, y }); Object.assign(b, { crop: null, state: 0, grow: 0 }); } }
      p.tip = null; p.prompt = null; let best = TALK.r;
      for (const t of g.things) {
        const K = THINGS[t.kind], l = Math.hypot(t.x - p.x, t.y - p.y); if (t.kind === 'bed') Object.assign(t, g.garden[t.bed]);
        if (K.shake) { if (t.state === 2) { if (l < K.r + PLAYER.r + 4) g.shake(t); } else if (g.now >= t.readyAt) { t.state = 2; t.s = K.s2; } }
        if (t.tip && l < best) { best = l; p.tip = { uid: t.uid, id: t.tip, text: t.text }; }
        if (K.prompt && K.box && Math.hypot(Math.max(0, Math.abs(p.x - t.x) - K.box[0] / 2), Math.max(0, p.y - t.y, t.y - K.box[1] - p.y)) < 60) p.prompt = K.prompt;
      }
      if (p.tip && !g.heard[p.tip.id]) { g.heard[p.tip.id] = true; g.events.push({ type: 'tip', id: p.tip.id, x: p.x, y: p.y }); } for (const t of g.things) if (t.tip) t.heard = !!g.heard[t.tip];
      for (const f of g.friends) { f.stateT += dt; if (f.state === 'lost' && Math.hypot(f.x - p.x, f.y - p.y) < 70) { f.state = 'found'; f.stateT = 0; g.crew[f.id] = true; g.events.push({ type: 'friend', id: f.id, x: f.x, y: f.y }); } } g.friends = g.friends.filter((f) => f.state !== 'found' || f.stateT < 3);
      const e = g.exits.find((q) => p.x > q.x && p.x < q.x + q.w && p.y > q.y && p.y < q.y + q.h); if (e) g.goto(e.to, e.at);
    },
    shot(s) { g.shots.push({ uid: uid++, z: 0, vx: 0, vy: 0, a: Math.atan2(s.ty - s.y, s.tx - s.x), t: 0, x0: s.x, y0: s.y, vis: null, ...s }); },
  };
  g.goto(area); g.events.length = 0; return g;
}
