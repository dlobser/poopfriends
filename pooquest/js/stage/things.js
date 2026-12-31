// The ground and what is on it: patches, water, exits, things that lie or stand about, crops, zones, shots, drops.
import { THINGS, AREAS, BUS, CROPS, FRUIT } from '../core/catalog.js';
import { clamp, num, hash, known, Give, Records, PUFF, DANGER } from './parts.js';

export const STRETCH = 0.25;      // how much taller a worm is while it talks
const CHEST = 26, HOP = 0.38, { sin, abs, min, max, PI } = Math;
const WIDE = { 'shot.blob': 34, 'shot.drop': 20, 'shot.pat': 52, 'shot.cube': 38 };      // how wide a shot's picture is, to draw it by its r
const SMOKE = { bus: { every: 0.32, x: -0.4, at: 0.45, tint: 0xe6e2dc, al: 0.5, k: 1.3 }, oven: { every: 0.55, x: 0, at: 0.95, tint: 0xffffff, al: 0.45, k: 0.8 }, cauldron: { every: 0.6, x: 0, at: 0.85, tint: 0xffe9a0, al: 0.45, k: 0.8 } };      // x, at: how far along (from the middle) and up the picture it comes out; the bus faces right, so its back end is on the left
const SEED = 0.35, ROCK = 0.5, LEAF = 0x6f9a4a;      // SEED: how big a crop is when just planted. ROCK: how long a shaken tree rocks

/** Where the bus is while it flies: { x, y (from where it stands; up is -), k (size), a (tilt) }, or null. Straight up for the Moon; for the way home everybody waves first, and then up and away to the right. */
export function flight(game) {
  const S = game.scene; if (!S) return null; const wait = S.kind === 'home' ? 2.6 : 0.35, u = clamp((S.t - wait) / (S.secs - wait - (S.kind === 'home' ? 0.6 : 0)), 0, 1), shake = u < 0.1 ? 3 * sin(S.t * 60) * min(1, S.t) : 0, e = u * u;
  return S.kind === 'home' ? { x: shake + 900 * e * u, y: -780 * u ** 1.4, k: 1 - 0.62 * u, a: -0.16 * min(1, u * 4) } : { x: shake, y: -1100 * e, k: 1, a: -0.05 * min(1, u * 3) };
}

export class Things {
  constructor(C) {
    this.C = C; this.rings = [];
    this.stood = new Records(C, (o) => ({ h: hash(o.uid), state: o.state, crop: o.crop || null, smoke: 0, rockT: 9, tall: 0, give: new Give() })); this.drops = new Records(C, (o) => ({ h: hash(o.uid), t: 0 }));
    this.flying = new Records(C, () => ({ kind: '', x: 0, y: 0 }));
  }
  clear() { this.rings.length = 0; }

  /** all that lies flat, under everything: patches, water, islands, then the doormat and the garden's beds */
  ground() {
    const C = this.C, G = C.flat, one = (s, x, y, rx, ry) => { const o = G.add(s, x, y); o.kx = rx / 200; o.ky = ry / 120; };
    for (const e of C.game.water || []) one('water', ...e); for (const e of C.game.islands || []) one('island', ...e);
    for (const o of C.game.things || []) { const T = o && THINGS[o.kind]; if (T && T.flat) G.add(known(o.s) ? o.s : T.s, num(o.x), num(o.y)); }
  }
  /** an arrow on the ground before each way out, nudging toward it */
  exits() { const C = this.C; for (const e of C.exits) { const n = 7 * sin(C.time * 4), x = e.ax + e.ox * n, y = e.ay + e.oy * n, a = Math.atan2(e.oy, e.ox); C.flat.add('mark.arrow', x, y + 5, 1.7, a, 0.45, 0x2a1c18); C.flat.add('mark.arrow', x, y, 1.7, a, 1, 0xffd23f); } }

  stand(dt) {
    const C = this.C, t = C.time, fx = C.fx, tip = C.game.player.tip;
    for (const o of C.game.things || []) {
      const T = o && THINGS[o.kind], bed = o && o.kind === 'bed'; if (!T || (T.flat && !bed)) continue; const r = this.stood.of(o), it = r.it, x = num(o.x), y = num(o.y), ready = o.state === 2;
      // what stands here: the thing itself, or on a bed its crop, as big as it has grown
      const K = bed ? CROPS[o.crop] : T, crop = (bed && K && o.crop) || null; if (crop !== r.crop) { if (!crop !== !r.crop && C.see(x, y, 80)) fx.burst(PUFF, x, y - 20, 5, 90, 0.45, 0.35, 0.8, 20, { drag: 2, al: 0.6 }); r.crop = crop; } if (!K) { it.on = false; r.state = o.state; continue; }
      const k = bed && !ready ? SEED + (1 - SEED) * clamp(num(o.grow), 0, 1) : 1, w = K.size[0] * k, h = K.size[1] * k; it.s = bed ? (ready ? K.s2 : K.s) : known(o.s) ? o.s : T.s; it.k = k; it.x = x; it.y = it.sy = y;
      const on = it.on = C.see(x, y - h / 2, max(w, h) / 2 + 30);
      if (o.state !== r.state) { if (T.shake && r.state === 2) { r.rockT = 0; if (on) fx.burst(['feather'], x, y - h * 0.65, 6, 130, 1, 0.5, 0.4, 30, { g: 150, drag: 2, tint: LEAF }); } r.state = o.state; r.give.kick(5); }      // (a tree that had fruit and has none has been shaken)
      r.rockT += dt; const give = r.give.step(dt); if (!on) continue; it.a = r.rockT < ROCK ? 0.08 * (1 - r.rockT / ROCK) * sin(r.rockT * 38) : 0;
      const hop = ready && (bed || T.gives) ? (t * 0.35 + r.h) % 1 : 1, b = hop < 0.12 ? sin(hop / 0.12 * PI) : 0;      // ready: a small bounce now and then
      it.ky = 1 + give + 0.12 * b; it.kx = 1 - (give + 0.12 * b) * 0.5; it.al += ((C.hides(x, y, w, h) ? 0.5 : 1) - it.al) * min(1, dt * 9); it.glow = o.hot ? 0.08 + 0.05 * sin(t * 5 + r.h * 6) : 0;
      const fly = o.kind === 'bus' ? flight(C.game) : null; if (fly) { it.x = x + fly.x; it.y = y + fly.y; it.k = fly.k; it.a = fly.a; it.al = 1; it.ky = it.kx = 1; r.smoke -= dt; if (r.smoke <= 0 && C.game.scene.t > 0.2) { r.smoke = 0.03; const R = C.fx.R; C.fx.part(PUFF[R.int(3)], it.x + R.range(-150, 150) * fly.k, it.y + R.range(-14, 10), R.range(-60, 60), 90, 1.3, 0.9 * fly.k, 2.4 * fly.k, { tint: 0x8a5a34, al: 0.75, drag: 1 }); } }      // on a brown cloud
      if (o.tip) { const says = !!tip && tip.uid === o.uid; r.tall += ((says ? 1 : 0) - r.tall) * min(1, dt * 10); if (says) it.fx = C.you.x < x ? -1 : 1; it.ky += STRETCH * r.tall; it.a = 0.07 * sin(t * 2 + r.h * 6); }      // a teacher sways, and stretches up to talk
      C.flat.add('shadow', x, y - 2, w * 1.05 / 160, 0, 0.55).ky = w > 200 ? 0.6 : 1;
      const S = SMOKE[o.kind]; if (S && !fly && (o.kind !== 'oven' || o.hot) && (o.kind !== 'cauldron' || C.game.pot?.ovens?.[0]?.now)) { r.smoke -= dt; if (r.smoke <= 0) { const R = C.fx.R; r.smoke = S.every * R.range(0.7, 1.3); C.fx.part(PUFF[R.int(3)], x + (S.x + R.range(-0.08, 0.08)) * w, y - h * S.at, R.range(-6, 16), -46, 1.6, 0.3 * S.k, 1.1 * S.k, { tint: S.tint, al: S.al, drag: 0.4 }); } }
    }
    this.stood.sweep();
  }

  zones(dt) {
    const C = this.C, G = C.flat;
    for (const z of C.game.zones || []) {
      if (!z) continue; const x = num(z.x), y = num(z.y), r = num(z.r, 60), t = num(z.t), life = num(z.life, 1); if (!C.see(x, y, r * 2)) continue;
      if (z.kind === 'pat') G.add('zone.pat', x, y, r / 110 * min(1, 0.5 + t * 4), hash(z.uid) * 6.28, 0.95 * clamp((life - t) / 1.5, 0, 1), num(z.color));
      else if (z.kind === 'gas') {      // a cloud: a ring on the ground to where it reaches, and puffs that roll about in it
        const al = clamp(t * 4, 0, 1) * clamp((life - t) / 1.2, 0, 1), c = num(z.color); G.add('ring', x, y, r / 100, 0, 0.5 * al, c).ky = 0.8;
        for (let i = 0; i < 9; i++) { const h = hash(num(z.uid) * 13 + i), a = i * 2.4 + C.time * (0.25 + 0.2 * h), d = r * (i ? 0.35 + 0.4 * h : 0) * min(1, 0.4 + t * 2); C.air.add(PUFF[i % 3], x + Math.cos(a) * d, y - 26 - 22 * h + sin(a) * d * 0.7 + 6 * sin(C.time * 1.7 + i), r / 62 * (0.8 + 0.4 * h), a * 0.5, 0.62 * al, c); }
      }
      else if (z.kind === 'glow') { const al = clamp(t * 4, 0, 1) * clamp((life - t) / 6, 0, 1), b = 0.5 + 0.12 * sin(C.time * 2.4 + num(z.uid)); G.add('ring', x, y, r / 100, 0, 0.35 * al, 0xd8ffa0).ky = 0.8; G.add('zone.pat', x, y, 0.42, hash(z.uid) * 6.28, al, num(z.color)).glow = b; }
      else { const u = clamp(t / max(life, 0.01), 0, 1), c = z.mine ? 0xffffff : DANGER, al = z.mine ? 0.45 : 1; G.add('shadow', x, y, r / 80 * (0.3 + 0.7 * u), 0, 0.55 * u * al).ky = 1.8; G.add('zone.mark', x, y, r / 60, 0, 0.9 * al, c); G.add('ring', x, y, r / 100 * (2.1 - 1.1 * u), 0, (0.35 + 0.65 * u) * al, c); }      // the ring closes as it comes down
    }
    let k = 0; const L = this.rings; for (const o of L) { o.t += dt; if (o.t >= o.life) continue; L[k++] = o; const u = o.t / o.life; const g = G.add('ring', o.x, o.y, o.r / 100 * (0.2 + 0.8 * u * (2 - u)), 0, 0.8 * (1 - u)); g.ky = 0.6; } L.length = k;
  }
  ring(x, y, r, life) { if (this.rings.length < 16) this.rings.push({ x, y, r, life, t: 0 }); }

  shots() {
    const C = this.C;
    for (const s of C.game.shots || []) {
      if (!s) continue; const x = num(s.x), y = num(s.y), name = known(s.sprite) ? s.sprite : 'shot.drop', lob = name !== 'shot.drop', z = lob ? max(0, num(s.z)) : num(s.z) || CHEST, r = this.flying.of(s); r.kind = s.kind; r.x = x; r.y = y; r.it.on = false;      // (it flies in the layer over the standing one: the record is only there to notice it landing)
      if (!C.see(x, y - z / 2, 80 + z / 2)) continue; const k = clamp(num(s.r, 14) * 2 / WIDE[name], 0.7, 2) * (s.kind === 'cowpie' ? 1.25 : 1);
      C.flat.add('shadow', x, y, 0.34 * k * max(0.5, 1 - z / 500), 0, 0.5); const o = C.air.add(name, x, y - z, k, name === 'shot.cube' ? num(s.t) * 5 : name === 'shot.blob' && !s.lob ? num(s.t) * 9 : lob ? sin(num(s.t) * 9) * 0.7 : num(s.a), 1, num(s.color)); if (lob) { o.kx = 1 + 0.12 * sin(num(s.t) * 17); o.ky = 2 - o.kx; }
    }
    this.flying.sweep((r) => { if (r.kind === 'cowpie') { const d = Math.hypot(r.x - C.you.x, r.y - C.you.y); if (d < 500) C.camera.jolt(0.75 * (1 - d / 600)); } });
  }

  loot(dt) {
    const C = this.C, t = C.time;
    for (const d of C.game.drops || []) {
      if (!d) continue; const r = this.drops.of(d), it = r.it, x = num(d.x), y = num(d.y), age = num(d.t, 9), s = (FRUIT[d.kind] || {}).sprite || `drop.${d.kind}`; it.s = known(s) ? s : 'drop.corn1'; it.x = x; it.sy = y; it.on = C.see(x, y, 60); let up = 10 + num(d.z);
      if (d.to) { r.t += dt; up += 26 * min(1, r.t * 5); it.a += dt * 12; it.k = 1 - 0.25 * min(1, r.t * 5); }
      else { r.t = 0; it.k = 1; it.a = (r.h - 0.5) * 0.8; if (!num(d.z) && age < HOP) { const u = age / HOP; up += 200 * (0.5 + r.h * 0.4) * u * (1 - u); it.a += (1 - u) * 7; } else up += 3 * abs(sin(t * 2.5 + r.h * 6)); }
      it.y = y - up; C.flat.add('shadow', x, y, 0.2, 0, 0.45);
    }
    this.drops.sweep((r) => { if (r.it.on && r.t > 0) C.fx.part('spark.0', r.it.x, r.it.y, 0, -20, 0.16, 0.3, 0.55, { tint: 0xffe48a, still: true }); });
  }
}
