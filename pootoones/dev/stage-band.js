// A stand-in for the clay figures (CONTRACT.md, "The live band"), so that the stage could be built before them:
// lumps on a 2D canvas with the same calls. Used by dev/stage.html?band=stand-in only.
import { lump } from '../js/stage/props.js';

const G = (beats, energy) => ({ beats, loop: true, energy, kind: 'groove' });
export const MOVES = {
  idle: { beats: 8, loop: true, energy: 0.1, kind: 'idle' },
  step: G(2, 0.3), sway: G(4, 0.25), twerk: G(1, 0.9), hips: G(2, 0.5), spin: G(4, 0.75), bang: G(1, 0.8), shuffle: G(2, 0.6), moonwalk: G(4, 0.45),
  jump: { beats: 1, loop: false, energy: 0.9, kind: 'accent' }, clap: { beats: 1, loop: false, energy: 0.5, kind: 'accent' }, kick: { beats: 1, loop: false, energy: 0.7, kind: 'accent' },
  point: { beats: 4, loop: false, energy: 0.5, kind: 'hold' }, star: { beats: 4, loop: false, energy: 0.7, kind: 'hold' },
  enter: { beats: 2, loop: false, energy: 0.8, kind: 'enter' }, leave: { beats: 2, loop: false, energy: 0.5, kind: 'leave' },
  'poo.squat': { beats: 4, loop: false, energy: 0.8, kind: 'poo', drop: 0.66 }, 'poo.shake': { beats: 1, loop: false, energy: 0.6, kind: 'poo' }, 'poo.proud': { beats: 2, loop: false, energy: 0.6, kind: 'poo' },
};
const LOOK = { trike: ['#b9a6d9', 200, 1.3], fox: ['#a9825f', 170, 1], raccoon: ['#59b7d9', 130, 0.8], hedgehog: ['#f3ead8', 165, 0.8], bear: ['#8fa3b8', 235, 1.4], frog: ['#3b4a68', 160, 0.95], owl: ['#ffffff', 180, 0.8], trex: ['#ff6fa8', 190, 0.8], witch: ['#b8f0f0', 160, 1.1], bat: ['#8a5a3c', 170, 0.9], snail: ['#ffd23f', 120, 1], moose: ['#efe6dc', 215, 1.2], cat: ['#ffe07a', 165, 1.2] };
const S = Math.sin, PI = Math.PI;
const shades = (hex) => { const n = parseInt(hex.slice(1), 16), k = (f) => `rgb(${[n >> 16, (n >> 8) & 255, n & 255].map((v) => Math.min(255, Math.round(v * f))).join()})`; return [k(1.18), k(0.95), k(0.55)]; };

export const band = {
  ok: true, MOVES, renders: 0, made: 0,
  actor({ character }) {
    const [col, h, fat] = LOOK[character] ?? LOOK.cat, tone = shades(col);
    let st = { move: 'idle', phase: 0, face: 1 }, photo = null, p = null;
    band.made++;
    const a = {
      size: { w: h * 1.6, h }, spots: null, set(s) { st = s; }, photo(b) { photo = b; }, release() { band.made--; },
      calc() {
        const u = st.phase, f = st.face, e = st.energy ?? 0.5, m = st.move, b = u * (MOVES[m]?.beats ?? 2);
        let x = 0, y = 0, sq = 0, tilt = 0, bum = -0.16, arms = 0;
        const land = Math.abs(S(PI * b));                    // 0 on every beat
        if (MOVES[m]?.kind === 'groove') { y = land * h * 0.05 * (0.5 + e); sq = (1 - land) * 0.08; x = S(PI * b) * h * 0.06; tilt = S(PI * b) * 0.12 * f; arms = m === 'spin' ? 1 : e * land; if (m === 'spin') tilt = u * 2 * PI; if (m === 'twerk') bum -= land * 0.08; }
        else if (m === 'idle') sq = 0.02 * S(2 * PI * b / 4);
        else if (m === 'jump') { y = S(PI * u) * h * 0.3; arms = 1; } else if (m === 'clap' || m === 'kick') { arms = S(PI * u); tilt = 0.1 * S(PI * u); }
        else if (m === 'point' || m === 'star') { arms = Math.min(1, u * 8); tilt = -0.12 * f; }
        else if (m === 'enter') { y = (1 - u) ** 2 * h; } else if (m === 'leave') { y = -u * h * 0.2; sq = u * 0.8; }
        else if (m === 'poo.squat') { const k = Math.min(1, u / 0.15); sq = 0.3 * k; bum = -0.24 * k; x = u < 0.66 ? S(u * 160) * h * 0.012 * u : 0; tilt = 0.2 * f * k; if (u > 0.66) sq = 0.18; }
        else if (m === 'poo.shake') { bum = -0.2 + S(u * 40) * 0.05; sq = 0.1; } else if (m === 'poo.proud') { arms = 1; tilt = -0.15 * f; }
        if ((st.hit ?? 9) < 0.2) sq += (0.2 - st.hit) * 0.5;
        tilt += (st.lean ?? 0) * 0.1;
        p = { x, y, sq, tilt, bum, arms, f, red: m === 'poo.squat' && u < 0.66 ? u : 0, look: st.look ?? { x: 0, y: 0 } };
        const top = h * (1 - sq);
        a.spots = { head: { x: x + S(tilt) * top * 0.6, y: y + top * 0.78, r: h * 0.2 }, bum: { x: x + bum * h * f, y: y + top * 0.24 }, mouth: { x, y: y + top * 0.7 }, feet: { x: 0, y } };
      },
      draw(c, X, Y, k) {
        if (!p) return;
        c.save(); c.translate(X, Y); c.scale(k, k);
        c.globalAlpha = 0.25; c.fillStyle = '#200c18'; c.beginPath(); c.ellipse(0, 0, h * 0.24 * fat, h * 0.05, 0, 0, 7); c.fill(); c.globalAlpha = 1;
        const top = h * (1 - p.sq), y = -p.y;
        lump(c, -h * 0.1, y - h * 0.04, h * 0.08, h * 0.05, tone); lump(c, h * 0.12, y - h * 0.04, h * 0.08, h * 0.05, tone);
        c.translate(p.x, y); c.rotate(p.tilt * 0.6);
        lump(c, p.bum * h * p.f * 0.6, -top * 0.24, h * 0.17 * fat, h * 0.16, tone);
        lump(c, 0, -top * 0.38, h * 0.18 * fat, top * 0.27, tone);
        for (const sd of [-1, 1]) lump(c, sd * h * 0.22, -top * (0.4 + 0.35 * p.arms), h * 0.05, h * 0.13, tone, sd * (0.5 - p.arms * 1.6));
        const hx = S(p.tilt) * top * 0.2, hy = -top * 0.78;
        lump(c, hx, hy, h * 0.2, h * 0.2, tone);
        if (photo) { c.save(); c.beginPath(); c.arc(hx, hy, h * 0.14, 0, 7); c.clip(); c.drawImage(photo, hx - h * 0.14, hy - h * 0.14, h * 0.28, h * 0.28); c.restore(); }
        else {
          lump(c, hx, hy + h * 0.015, h * 0.14, h * 0.14, p.red > 0.2 ? ['#ff9a80', '#ec6a55', '#9b2f30'] : ['#ffe0c0', '#f0b992', '#b67852']);
          c.fillStyle = '#2a1420'; for (const sd of [-1, 1]) { c.beginPath(); c.ellipse(hx + sd * h * 0.05 + p.look.x * 4, hy - h * 0.01 - p.look.y * 4, h * 0.017, p.red ? h * 0.005 : h * 0.024, 0, 0, 7); c.fill(); }
        }
        c.restore();
      },
    };
    return a;
  },
  render(actors, o) { band.renders++; band.last = o; band.n = actors.length; for (const a of actors) a.calc(); },
};
globalThis.__stageBand = band;
