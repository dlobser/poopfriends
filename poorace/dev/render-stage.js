// A made-up stage to judge the renderer by (CONTRACT.md, section 4): two floors scrolling at 120 beats a minute, things on the lanes, two runners who do a
// bit of everything, together or split. Nothing of the game itself is used; the measures are the real stage's (js/stage/layout.js).
import { VIEW, ANIMALS } from '../js/core/catalog.js';
const rgb = (c) => (c[0] << 16) | (c[1] << 8) | c[2], KINDS = ['block', 'beans', 'low', 'poo', 'wall', 'chili', 'low', 'block', 'donut', 'poo'];
export function madeUpStage(theme = 'bathroom', o = {}) {
  const W = VIEW.w, H = VIEW.h, up = H > W, ids = [o.a || 'rabbit', o.b || 'cow'], items = [], parts = [], POSES = ['run', 'run', 'jump', 'run', 'trip', 'down', 'getup', 'run', 'slip', 'down', 'getup', 'run', 'boost', 'boost', 'run', 'run'];
  const fl = (y, h, near, g, k, rx, bp) => ({ x: 0, y, w: W, h, scroll: 0, beatPx: bp, laneY: [y + near - 2 * g, y + near - g, y + near], laneX: [g * 0.4, 0, -g * 0.4], laneK: [0.88 * k, 0.94 * k, k], theme, beat: 0, rx });
  const hs = Math.round(H * 0.33), strips = up ? [fl(hs, H - hs, H - hs - 175, 120, 0.95, 245, 145), fl(0, hs, hs - 48, 66, 0.66, 245, 145)] : [fl(0, 450, 382, 84, 0.84, 330, 180), fl(450, 450, 382, 84, 0.84, 330, 180)];
  const S = { W, H, theme, cam: { x: W / 2, y: H / 2, zoom: 1 }, strips, items, itemN: 0, fx: { bands: [], dots: { n: 0, xy: [] }, parts, partN: 0, texts: [] }, fluids: [], figures: ids.map((id, p) => ({ id, x: 0, y: 0, face: 1, pose: 'run', poseT: 0, scale: 1, strip: p, layer: 2, lean: 0, full: 0, squash: 0, glow: 0, mood: 'happy', al: 1 })) };
  const add = (s, x, y, strip, layer = 1, k = 1, e = {}) => { const i = items[S.itemN++] = { s, x, y, a: 0, k, kx: 1, ky: 1, al: 1, tint: 0, glow: 0, layer, strip, ...e }; return i; };
  /** beat: the song's. */
  S.tick = (beat) => {
    S.itemN = S.fx.partN = 0; const pulse = Math.exp(-(beat % 1) * 5.5);
    strips.forEach((s, p) => {
      const back = p && !o.split ? 1.1 : 0, bp = s.beatPx, me = beat - (p ? 1.1 : 0); s.scroll = (me + back) * bp - s.rx; s.beat = beat; const sx = (q, l) => q * bp - s.scroll + s.laneX[l], q0 = Math.ceil((s.scroll - 100) / bp), q1 = Math.floor((s.scroll + W + 100) / bp);
      for (let q = q0; q <= q1; q++) {
        if (q % 4 === 0) { const r = s.laneY[2] - s.laneY[0], l = s.laneX[0] - s.laneX[2]; add('beat.bar', sx(q, 1), s.laneY[1], p, 0, 1, { a: Math.atan2(r, -l), kx: Math.hypot(r, l) * 1.42 / 110, ky: 0.9 + 0.4 * pulse, al: 0.8 }); } else for (let l = 0; l < 3; l++) add('beat', sx(q, l), s.laneY[l], p, 0, s.laneK[l] * (1 + 0.3 * pulse), { ky: 0.62, al: 0.8 });
        const n = ((q % 40) + 40) % 40; if (o.finish && q === 14) add('finish.arch', sx(q, 1), s.laneY[2] + 14, p, 0, Math.min(1.5, (s.laneY[2] - s.y - 6) / 520));
        for (let j = 0; j < (o.many ? 2 : 1); j++) { const kind = KINDS[(n * 7 + j * 3 + p) % 10], ln = (n * 5 + j + p) % 3; if (n % 2 && !o.many) continue; const hit = q < me && kind !== 'beans' && ln === 1 ? '.hit' : '';
          for (const l of kind === 'wall' ? [0, 1, 2] : [ln]) { const k = s.laneK[l], snack = 'beanschilidonut'.includes(kind); add('shadow', sx(q, l) + 5 * k, s.laneY[l] + 2, p, 0, k * 0.55, { al: 0.55 }); if (snack) add('snack.' + kind, sx(q, l), s.laneY[l] - 46 * k, p, l + 1, k, { glow: 0.12 + 0.12 * pulse }); else add('thing.' + kind + hit, sx(q, l), s.laneY[l], p, l + 1, k, kind === 'poo' ? { tint: rgb(ANIMALS[ids[1 - p]].poo.color) } : {}); } }
      }
      const f = S.figures[p], i = Math.floor(me / 2) % POSES.length, u = (me / 2) % 1; f.scale = s.laneK[1] * 1.04; f.x = me * bp - s.scroll; f.y = s.laneY[1]; f.pose = o.pose || POSES[(i + p * 5) % POSES.length]; f.poseT = f.pose === 'run' || f.pose === 'boost' || f.pose === 'down' ? beat + 64 : u; if (f.pose === 'jump') f.y -= Math.sin(u * Math.PI) * 125 * s.laneK[1]; f.full = o.full || 0; f.layer = 2; add('shadow', f.x, s.laneY[1] + 3, p, 0, 0.8 * s.laneK[1], { al: 0.6 });
      for (let j = 0; j < (o.many ? 60 : 14); j++) { const t = (beat * 1.3 + j * 0.37) % 1; parts[S.fx.partN++] = { s: 'puff.' + (j % 3), x: f.x - 20 - 160 * t, y: f.y - 8 - 40 * t * ((j % 4) / 3), a: j + t, k: 0.2 + 0.5 * t, al: 1 - t, tint: 0xe9ddc6, layer: 2, strip: p }; }
    });
    const y = strips[0].y || strips[1].y; add('divider', W / 2, y, -1, 3, W / 1600 * (up ? 1.28 : 1), { a: o.split ? 0.024 : 0 }); if (o.split) add('gap.tag', W / 2, y, -1, 4, 1.05, { a: 0.024 }); if (o.odd) add('no.such.thing', W / 2, H / 2, -1, 4);
  };
  S.tick(o.beat || 8); return S;
}
