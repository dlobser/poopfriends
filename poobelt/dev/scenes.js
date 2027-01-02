// The moves as little scenes, shared by dev/move.js (pictures) and dev/arms-test.mjs (measuring).
import { createBout, noHands } from '../js/game/bout.js';
import { ROOM, AREA } from '../js/core/catalog.js';
/** what the hands do, tick by tick. t: seconds since the start. -> hands of 0 and of 1 */
const tap = (t, at, o) => (t >= at && t < at + 0.05 ? o : {});
const mash = (t, a, z, o = { fling: true }) => (t >= a && t < z && Math.round(t * 60) % 8 < 4 ? o : {});
/** a jump: up (and x) at 0.05, then presses */
const jump = (x, ...l) => (t) => [Object.assign({ up: t >= 0.05 && t < 0.1, x: t < 0.16 ? x : 0 }, ...l.map(([at, o]) => tap(t, at, o)))];
export const SCENES = {
  jump: { wide: 760, gap: 90, len: 1.0, h: jump(1) }, mail: { wide: 760, gap: 95, len: 1.7, h: (t) => [{ ...jump(1, [0.36, { fling: true }])(t)[0], ...mash(t, 0.68, 1.15) }] }, spin: { wide: 760, gap: 95, len: 1.9, h: jump(1, [0.20, { fling: true }], [0.36, { fling: true }]) }, dust: { wide: 760, gap: 60, len: 1.6, h: jump(1, [0.17, { blast: true }]) }, jet: { wide: 760, gap: 45, len: 1.9, h: jump(1, [0.15, { blast: true }], [0.40, { blast: true }]) },
  bomb: { wide: 760, gap: 80, len: 1.9, h: jump(1, [0.33, { down: true, blast: true }]) }, bombmiss: { wide: 760, gap: 260, len: 1.5, h: jump(1, [0.30, { down: true, blast: true }]) }, hat: { wide: 760, gap: 60, len: 2.5, h: jump(1, [0.42, { grab: true }]) },
  geyser: { wide: 760, gap: 60, len: 1.7, h: (t) => [jump(1)(t)[0], { x: t < 0.3 ? 1 : 0, ...tap(t, 0.22, { fling: true }) }] }, punish: { gap: 55, len: 1.7, h: (t) => [{ x: t < 0.12 ? 1 : 0, ...tap(t, 0.05, { fling: true }) }, t < 0.42 ? { block: true } : mash(t, 0.42, 1.2)] }, punishblast: { gap: 60, len: 2.6, h: (t) => [tap(t, 0.05, { blast: true }), t < 0.95 ? { block: true } : t < 1.22 ? { x: -1 } : { ...mash(t, 1.24, 1.6), ...tap(t, 1.72, { blast: true }) }] },
  dry: { gap: 190, len: 0.9, load: 0.1, h: (t) => [tap(t, 0.05, { blast: true })] }, loaded: { gap: 120, len: 1.2, load: 0.9, h: () => [{}] }, stale: { gap: 230, len: 3.4, h: (t) => [mash(t, 0, 3.4)] },
  parry: { gap: 50, len: 1.5, h: (t) => [tap(t, 0.05, { fling: true }), t >= 0.14 && t < 0.24 ? { block: true } : { x: t > 0.5 && t < 0.7 ? -1 : 0, ...tap(t, 0.55, { fling: true }) }] }, tired: { gap: 250, len: 3.2, warm: 5, h: (t) => [t < 2 ? mash(t, 0, 2) : {}] }, tiredparry: { gap: 45, len: 1.7, warm: 7, h: (t) => [tap(t, 0.05, { fling: true }), t >= 0.20 && t < 0.3 ? { block: true } : { x: t > 0.7 && t < 0.9 ? -1 : 0, ...tap(t, 0.72, { fling: true }) }] },
  fling: { gap: 78, len: 1.5, h: (t) => [tap(t, 0.05, { fling: true })] }, combo: { gap: 60, len: 1.5, h: (t) => [{ fling: (t * 7) % 1 < 0.4 && t < 0.9 }] },
  low: { gap: 78, len: 1.1, h: (t) => [{ down: t < 0.5, ...tap(t, 0.05, { fling: true }) }] }, smear: { gap: 60, len: 1.2, h: (t) => [{ x: t < 0.12 ? 1 : 0, ...tap(t, 0.05, { fling: true }) }] },
  blast: { gap: 190, len: 2.0, h: (t) => [tap(t, 0.05, { blast: true })] }, lob: { gap: 230, len: 1.8, h: (t) => [{ x: t < 0.12 ? -1 : 0, ...tap(t, 0.05, { blast: true }) }] }, skid: { gap: 170, len: 1.7, h: (t) => [{ down: t < 0.3, ...tap(t, 0.05, { blast: true }) }] },
  grab: { gap: 30, len: 2.0, h: (t) => [tap(t, 0.05, { grab: true })] }, sit: { gap: 30, len: 2.1, h: (t) => [{ x: t < 0.32 ? -1 : 0, ...tap(t, 0.05, { grab: true }) }] }, shake: { gap: 80, len: 1.3, cover: [55, 10], h: (t) => [{ down: t < 0.3, ...tap(t, 0.05, { grab: true }) }] },
  brown: { gap: 210, len: 3.4, meter: 100, h: (t) => [tap(t, 0.05, { fling: true, blast: true })] },
  hit: { gap: 60, len: 1.0, h: (t) => [tap(t, 0.02, { fling: true })], from: 0.13 }, blocked: { gap: 60, len: 1.2, h: (t) => [{ fling: (t * 7) % 1 < 0.4 && t < 0.9 }, { block: true }] }, blockedlow: { gap: 60, len: 0.9, h: (t) => [{ down: t < 0.5, fling: (t * 7) % 1 < 0.4 && t < 0.6 }, { block: true, down: true }] },
  down: { gap: 160, len: 2.6, h: (t) => [tap(t, 0.02, { blast: true })], from: 0.56 }, walk: { gap: 330, len: 1.2, h: () => [{ x: 1 }, { x: -1 }] }, back: { gap: 60, len: 1.0, h: () => [{ x: -1 }, { x: 1 }] }, idle: { gap: 90, len: 1.4, h: () => [{}] }, win: { gap: 90, len: 3.4, win: true, h: (t) => [tap(t, 0.02, { fling: true })] }, intro: { gap: 0, len: 1.5, intro: true, h: () => [{}] },
};
/** The two of them placed for a scene -> { b, step(dt), t } */
export function play(n, f, cover = null, mirror = false) {
  const S = SCENES[n], b = createBout({ fighters: f, cpu: [0, 0], seed: 3, training: !S.win && !S.intro }), s = mirror ? -1 : 1, me = { b, S, t: 0 };
  if (!S.intro) { while (b.state === 'intro') b.step(1 / 60); const [p, q] = b.fighters, d = S.gap + p.char.hw + q.char.hw; p.x = ROOM.w / 2 - s * d / 2; q.x = ROOM.w / 2 + s * d / 2; p.facing = s; q.facing = -s; p.vx = q.vx = 0; }
  (cover || S.cover || [0, 0]).forEach((v, i) => v && b.dirty(i, v, AREA)); if (S.win) b.dirty(1, 98, AREA); b.fighters[0].meter = S.meter || 0; if (S.load !== undefined) b.fighters[0].load = S.load; if (S.warm) { const f = b.fighters[0]; f.stale.fling = S.warm; f.last = 'fling'; f.lastT = 0; } b.events.length = 0;
  me.step = (dt = 1 / 60) => { const h = S.h(me.t); for (let i = 0; i < 2; i++) { const g = { ...noHands(), ...(h[i] || {}) }; g.x *= s; b.hands[i] = g; } b.step(dt); me.t += dt; }; return me;
}
