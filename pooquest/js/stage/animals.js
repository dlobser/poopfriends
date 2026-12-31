// The animals of the world. Three pictures each (going about, in the act, dazed); everything else is stretch, lean and bob from their state and speed.
import { BEASTS } from '../core/catalog.js';
import { clamp, num, hash, Give, Records, TAU } from './parts.js';

const DAZED = { cow: 214, goose: 91, chicken: 64, wombat: 96, squirrel: 70, goat: 140, rabbit: 74, raptor: 88 };      // how tall their dazed pictures are
const SUNK = 20;      // how deep a swimmer sits: a sprite cannot be cut off at the water line, so a bit of water is laid over its feet
const TURN = 0.24, BIRDS = new Set(['chicken', 'goose']), ACTING = new Set(['wind', 'act', 'flee']), REAR = new Set(['lob', 'roll']);      // REAR: these turn round to do it

export class Animals {
  constructor(C) { this.C = C; this.recs = new Records(C, (a) => ({ pic: '', next: '', turnT: 9, d: a.face < 0 ? -1 : 1, walk: hash(a.uid) * 9, hitT: 9, zT: 0, give: new Give(), h: hash(a.uid), wet: null }), (r) => { if (r.wet) r.wet.gone = true; }); }
  step(dt) {
    const C = this.C, fx = C.fx, t = C.time;
    for (const a of C.game.animals || []) {
      const B = a && BEASTS[a.kind]; if (!B) continue; const r = this.recs.of(a), it = r.it, [w, h] = B.size, x = num(a.x), y = num(a.y), dazed = a.state === 'dazed', act = ACTING.has(a.state) || (B.ai === 'charge' && a.state === 'chase'), high = num(a.up);
      const seen = it.on = C.see(x, y - h / 2 - num(a.up), w * 0.6 + 60), hitT = num(a.hitT, 9), sp = Math.hypot(num(a.vx), num(a.vy)), go = clamp(sp / B.speed, 0, 1.6); if (r.wet) r.wet.on = false;
      // which picture. A cow turns right round to show her rear (thin in the middle of the turn); the others just change
      const want = `a.${a.kind}${dazed ? '.z' : act ? '.b' : ''}`; if (want !== r.next) { r.next = want; r.turnT = r.pic && REAR.has(B.ai) && !dazed ? 0 : 9; if (r.pic) r.give.kick(dazed ? -6 : 3); } r.turnT += dt; if (r.turnT >= TURN / 2) r.pic = want; else r.pic = r.pic || want;
      const face = a.face < 0 ? -1 : 1; r.d = clamp(r.d + Math.sign(face - r.d) * Math.min(Math.abs(face - r.d), dt * 9), -1, 1); const thin = Math.min(Math.abs(r.d), r.turnT < TURN ? Math.abs(1 - 2 * r.turnT / TURN) : 1);
      if (hitT < r.hitT - 0.001 && hitT < 0.1) { r.give.kick(-7); if (BIRDS.has(a.kind) && seen) fx.burst(['feather'], x, y - h * 0.5, 6, 170, 0.8, 0.5, 0.4, 90, { g: 160, drag: 2.5, tint: a.kind === 'chicken' ? 0xa8683a : 0 }); } r.hitT = hitT;
      r.walk += dt * sp / (w * 0.32); const give = r.give.step(dt); if (!seen) continue;
      let ky = 1 + give + 0.012 * Math.sin(t * 2.2 + r.h * 9), kx = 1 - give * 0.7, lean = 0.05 * go * Math.sin(r.walk * 2), up = Math.abs(Math.sin(r.walk * 2)) * h * 0.05 * Math.min(1, go), glow = hitT < 0.16 ? 0.9 * (1 - hitT / 0.16) : 0;
      if (dazed) { lean = 0.02 * Math.sin(t * 2 + r.h * 9); up = 0; }
      else if (a.state === 'wind') { const u = clamp(num(a.stateT) / ((B.charge || B.lob || B.squirt || {}).wind || 0.5), 0, 1), shake = Math.sin(t * 47) * u; if (REAR.has(B.ai)) { ky += 0.1 * u; kx += 0.03 * shake; lean += 0.025 * shake; } else { ky += 0.12 * u; lean -= face * 0.12 * u; } glow = Math.max(glow, 0.22 * u * (0.5 + 0.5 * Math.sin(t * 22))); }      // filling up
      else if (a.state === 'act') ky -= 0.06;
      else if (a.state === 'flee') lean += 0.09 * Math.sin(t * 26);
      else if (a.state === 'chase') lean += face * 0.09;
      else if (a.state === 'alert') ky += 0.05;
      else if (a.kind === 'cow' && go < 0.2) kx += 0.012 * Math.sin(t * 6 + r.h * 9);      // chewing
      if (B.charge && a.state === 'wind') it.x = x + 3 * Math.sin(t * 40); else it.x = x; if (a.state === 'chase' && B.ai === 'flock') up += 16 * Math.abs(Math.sin(r.walk * 2));
      if (high) up += high;
      if (a.swim) up = -SUNK + 2 * Math.sin(t * 2.6 + r.h * 9);
      it.s = r.pic; it.sy = high ? y + 1 : y; it.y = y - up; it.fx = r.d < 0 ? -1 : 1; it.a = lean; it.kx = Math.max(0.12, kx * (0.15 + 0.85 * thin)); it.ky = Math.max(0.3, ky); it.glow = clamp(glow, 0, 1); it.al += ((C.hides(x, y, w, h) ? 0.55 : 1) - it.al) * Math.min(1, dt * 9);
      if (a.swim) { C.ripples(x, y, w * 0.55); const p = r.wet || (r.wet = C.stand.take('water')); p.on = true; p.x = x; p.sy = y + 0.5; p.y = y + SUNK * 0.7; p.kx = w * 0.85 / 400; p.ky = SUNK * 1.9 / 240; } else if (!high) C.flat.add('shadow', x, y - 2, w * 0.95 / 160, 0, 0.6).ky = w > 200 ? 0.8 : 1;
      if (dazed) {
        const top = y - (DAZED[a.kind] || h * 0.8) + 4, hx = x + it.fx * w * (a.kind === 'cow' ? 0.28 : 0.16); if (num(a.stateT) < 5) for (let i = 0; i < 3; i++) { const b = t * 3.4 + i * TAU / 3; C.top.add('star', hx + Math.cos(b) * (20 + w * 0.1), top + Math.sin(b) * 9, 0.55, b, 1); }
        else { r.zT -= dt; if (r.zT <= 0) { r.zT = 1.3; fx.part('zzz', hx + 14, top, 14, -34, 1.5, 0.4, 0.8, { still: true, layer: 3 }); } }
      }
    }
    this.recs.sweep();
  }
}
