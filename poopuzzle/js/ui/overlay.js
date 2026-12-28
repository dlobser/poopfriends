// What is drawn over the picture by hand: the stage's floating words (stage.fx.texts: { x, y, text, kind, t 0..1, and if it likes size,
// color, step }) and the arrow of a lesson. The context arrives in sheet units (VIEW.w x VIEW.h, live), cleared by main.
import { VIEW, BOARD } from '../core/catalog.js';
import { num, clamp01, clamp } from './dom.js';

const FONT = '"Trebuchet MS","Segoe UI",system-ui,sans-serif', INK = '#2a1026', BONE = '#fbf5e8', GOLD = '#ffc93c', PINK = '#ff5fa2', TEAL = '#4fd6cf', RED = '#ff6a52';
/** kind: [size, colour] */
const LOOK = { chain: [46, GOLD], count: [150, BONE], go: [120, GOLD], round: [84, BONE], win: [76, GOLD], lose: [64, RED], draw: [70, BONE], score: [30, BONE], send: [34, PINK], offset: [32, TEAL], flush: [46, TEAL], danger: [40, RED] };
const STEP = [BONE, GOLD, PINK, TEAL, '#c5f07a', '#ff9a4d'];

function word(g, s, x, y, size, fill, al, k, tilt = 0) {
  g.save(); g.translate(x, y); if (tilt) g.rotate(tilt); g.scale(k, k); g.globalAlpha = al; g.font = `900 ${size}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
  // clay: the letters fattened with their own colour, standing on their own shadow; no ink line round them
  const w = size * 0.09, d = size * 0.055; g.globalAlpha = al * 0.7; g.strokeStyle = g.fillStyle = INK; g.lineWidth = w * 1.6; g.strokeText(s, d * 0.7, d * 1.3); g.fillText(s, d * 0.7, d * 1.3);
  g.globalAlpha = al; g.lineWidth = w; g.strokeStyle = g.fillStyle = fill; g.strokeText(s, 0, 0); g.fillText(s, 0, 0); g.restore();
}
const pop = (t) => (t < 0.09 ? 0.4 + t / 0.09 * 0.75 : t < 0.2 ? 1.15 - (t - 0.09) / 0.11 * 0.15 : 1);

export function createOverlay(app) {
  /** where a lesson points, in sheet units, and from which side */
  function spot(L, p, a) {
    const w = L.wells && L.wells[p]; if (!w) return null; const c = num(w.cell, 64);
    if (a.kind === 'tank') { const t = L.tanks && L.tanks[p]; return t ? { x: t.x + t.w / 2, y: t.y + t.h + 6, up: true } : { x: w.x + w.w / 2, y: w.y, up: true }; }
    if (a.kind === 'rim') return { x: w.x + (BOARD.spawnCol + 0.5) * c, y: w.y + 4, up: true };
    return { x: w.x + (num(a.col) + 0.5) * c, y: w.y + w.h - (num(a.row) + 1) * c, up: false };
  }
  return {
    draw(g, match, stage, targets) {
      const L = stage && stage.layout, time = performance.now() / 1000;
      if (L) targets.forEach((a, p) => {
        const s = a && spot(L, p, a); if (!s) return; const d = s.up ? 1 : -1, y = s.y + d * (10 + 9 * (1 + Math.sin(time * 6)));
        g.save(); g.translate(clamp(s.x, 40, VIEW.w - 40), y); g.scale(1, -d); g.lineJoin = 'round'; g.beginPath(); g.moveTo(0, 0); g.lineTo(-26, -30); g.lineTo(-10, -30); g.lineTo(-10, -62); g.lineTo(10, -62); g.lineTo(10, -30); g.lineTo(26, -30); g.closePath(); g.lineWidth = 7; g.save(); g.translate(3, -5 * d); g.globalAlpha = 0.6; g.strokeStyle = g.fillStyle = INK; g.stroke(); g.fill(); g.restore(); g.strokeStyle = g.fillStyle = GOLD; g.stroke(); g.fill(); g.restore();
      });
      const fx = stage && stage.fx && stage.fx.texts; if (!fx) return; const n = num(stage.fx.textN, fx.length), small = num(app.view && app.view.scale, 1) < 0.6 ? 1.25 : 1;
      for (let i = 0; i < n; i++) {
        const t = fx[i], s = t ? String(t.text == null ? '' : t.text) : ''; if (!s) continue; const a = clamp01(num(t.t)), step = num(t.step, t.kind === 'chain' ? parseInt(s.replace(/\D+/g, ''), 10) || 2 : 0);
        const [z0, c0] = LOOK[t.kind] || LOOK.score, size = num(t.size, t.kind === 'chain' ? Math.min(92, z0 + (step - 2) * 11) : z0) * (t.kind === 'count' ? 1 : small), half = s.length * size * 0.3, big = size > 60;
        const color = typeof t.color === 'string' ? t.color : Array.isArray(t.color) ? `rgb(${t.color})` : t.kind === 'chain' ? STEP[clamp(step - 1, 1, STEP.length - 1)] : c0;
        word(g, s, clamp(num(t.x), Math.min(half, VIEW.w / 2), Math.max(VIEW.w - half, VIEW.w / 2)), clamp(num(t.y) - (big ? 0 : 30 * (1 - (1 - a) ** 3)), size * 0.6, VIEW.h - size * 0.6), size, color, a > 0.75 ? (1 - a) / 0.25 : 1, pop(a), t.kind === 'chain' ? -0.06 : 0);
      }
    },
  };
}
