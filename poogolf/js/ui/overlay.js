// What is drawn over the world by hand: where the cup is and how far, the world's floating words, the hand that shows the first stroke.
// The context arrives in sheet units (VIEW.w x VIEW.h, live), cleared by main.
import { VIEW } from '../core/catalog.js';
import { num, clamp01 } from './dom.js';

const FONT = '"Trebuchet MS","Segoe UI",system-ui,sans-serif', INK = '#2a1026', BONE = '#fbf5e8', GOLD = '#ffc93c', PINK = '#ff5fa2', TEAL = '#4fd6cf', RED = '#ff5a46';
const COLOR = { toilet: GOLD, trick: PINK, combo: PINK, damage: RED, heal: TEAL };
/** Distances are told in sheets of toilet paper: ten units each. */
export const sheets = (d) => Math.max(1, Math.round(num(d) / 10));

function word(g, s, x, y, size, fill, al = 1, k = 1) {
  g.save(); g.translate(x, y); g.scale(k, k); g.globalAlpha = al; g.font = `900 ${size}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
  g.strokeStyle = INK; g.lineWidth = Math.max(5, size * 0.2); g.strokeText(s, 0, size * 0.05); g.fillStyle = fill; g.fillText(s, 0, 0); g.restore();
}
const pop = (t) => (t < 0.09 ? 0.4 + t / 0.09 * 0.7 : t < 0.2 ? 1.1 - (t - 0.09) / 0.11 * 0.1 : 1), keep = (v, a, b) => (v < a ? a : v > b ? b : v);

function hand(g, x, y, k, shut) {      // a clay glove, pointing finger at (x, y)
  g.save(); g.translate(x, y); g.scale(k, k); g.rotate(-0.35); g.lineJoin = 'round'; g.lineCap = 'round';
  g.beginPath(); g.moveTo(-9, 4); g.quadraticCurveTo(0, -10, 9, 4); g.lineTo(11, 34); g.quadraticCurveTo(34, 30, 42, 42); g.lineTo(40, 78); g.quadraticCurveTo(14, 98, -14, 80); g.lineTo(-32, 52); g.quadraticCurveTo(-30, 38, -14, 48); g.lineTo(-9, shut ? 30 : 4); g.closePath();
  g.strokeStyle = INK; g.lineWidth = 12; g.stroke(); g.fillStyle = BONE; g.fill();
  g.strokeStyle = '#cbbc9f'; g.lineWidth = 4; g.beginPath(); g.moveTo(12, 40); g.lineTo(13, 56); g.moveTo(26, 42); g.lineTo(26, 56); g.stroke(); g.fillStyle = PINK; g.fillRect(-14, 80, 44, 12); g.restore();
}

export function createOverlay(app) {
  let clock = 0;
  return {
    get last() { return app.uiCup; },
    /** info: { dt, hand (show how to drag), big (text scale) } */
    draw(g, world, info) {
      const st = world.state || {}, dt = num(info.dt), big = num(info.big, 1), zoom = num(world.cam && world.cam.zoom, 1), W = VIEW.w, H = VIEW.h; clock += dt;
      const ph = st.phase;

      // the cup: the distance over its flag, or an arrow at the edge of the sheet
      if (st.cup && Number.isFinite(st.cup.x) && !st.result && /^(aim|pull|flight|poof)$/.test(ph)) {
        const [x, y] = app.toScreen(st.cup.x, st.cup.y), still = ph !== 'flight', n = String(sheets(st.dist)), size = 26 * big;
        const top = 150 * big, side = 58 * big, foot = 150 * big, seen = x > 10 && x < W - 10 && y > 40 && y < H + 20;
        if (seen) {
          const ty = y - 238 * zoom - size * 0.7; if (still) word(g, `${n} sheets`, keep(x, size * 3, W - size * 3), Math.max(top * 0.9, ty), size, BONE);
          if (app.debug) app.uiCup = { seen, n };
        } else {
          const cx = W / 2, cy = keep(H * 0.5, top, H - foot), dx = x - cx, dy = y - cy, k = Math.min(dx ? (W / 2 - side) / Math.abs(dx) : 9, dy < 0 ? (cy - top) / -dy : dy > 0 ? (H - foot - cy) / dy : 9), ax = cx + dx * k, ay = cy + dy * k, a = Math.atan2(dy, dx), push = Math.sin(clock * 3.2) * 5;
          g.save(); g.translate(ax + Math.cos(a) * push, ay + Math.sin(a) * push); g.rotate(a); g.scale(big, big); g.lineJoin = 'round'; g.beginPath(); g.moveTo(-22, -18); g.lineTo(34, 0); g.lineTo(-22, 18); g.lineTo(-9, 0); g.closePath(); g.strokeStyle = INK; g.lineWidth = 9; g.stroke(); g.fillStyle = GOLD; g.fill(); g.restore();
          if (still) { const off = Math.abs(Math.cos(a)) > 0.6 ? [0, 44 * big] : [0, -Math.sign(dy) * 46 * big]; word(g, n, keep(ax + off[0], size * 1.4, W - size * 1.4), ay + off[1], size, BONE); }
          if (app.debug) app.uiCup = { seen, n, ax, ay };
        }
      } else if (app.debug) app.uiCup = null;

      // the first lesson: a hand that drags. Nothing hangs on where it starts, so it shows itself in the open
      if (info.hand && ph === 'aim') {
        const q = (clock % 2.8) / 2.8, s = q < 0.18 ? 0 : q < 0.62 ? (q - 0.18) / 0.44 : 1, e = s * s * (3 - 2 * s), al = q < 0.1 ? q / 0.1 : q > 0.78 ? clamp01((0.92 - q) / 0.14) : 1;
        const x0 = W * (W > H ? 0.52 : 0.6), y0 = H * (W > H ? 0.5 : 0.52), len = Math.min(W, H) * 0.27, x = x0 + (st.cup && st.lie && st.cup.x < st.lie.x ? 1 : -1) * len * 0.86 * e, y = y0 + len * 0.5 * e;
        g.globalAlpha = al * 0.95; g.strokeStyle = BONE; g.lineWidth = 7; g.lineCap = 'round'; g.setLineDash([2, 17]); g.beginPath(); g.moveTo(x0, y0); g.lineTo(x, y); g.stroke(); g.setLineDash([]);
        g.lineWidth = 5; g.beginPath(); g.arc(x, y, 24, 0, Math.PI * 2); g.stroke(); hand(g, x, y, 0.95 * big, q > 0.1 && q < 0.72); g.globalAlpha = 1;
      }

      for (const t of (world.fx && world.fx.texts) || []) {
        const s = String(t.text == null ? '' : t.text); if (!s) continue; const a = clamp01(num(t.t)), size = (t.kind === 'toilet' ? 54 : 34) * big, [x, y] = app.toScreen(num(t.x), num(t.y)), half = s.length * size * 0.3;
        word(g, s, keep(x, half, W - half), keep(y - 34 * (1 - (1 - a) ** 3), size, H - size), size, COLOR[t.kind] || BONE, a > 0.72 ? (1 - a) / 0.28 : 1, pop(a));
      }
    },
  };
}
