// What is drawn over the picture by hand: the stage's floating words (stage.fx.texts: { x, y, text, kind, t 0..1, player, and if it likes size,
// color }), the beads that count the beat by each gut, and the arrow of a lesson. The context arrives in sheet units (VIEW.w x VIEW.h, live).
import { VIEW, THINGS } from '../core/catalog.js';
import { num, clamp01, clamp } from './dom.js';

const FONT = '"Arial Rounded MT Bold","Trebuchet MS","Segoe UI",system-ui,sans-serif', INK = '#2a1026', BONE = '#fbf5e8', GOLD = '#ffc93c', PINK = '#ff5fa2', TEAL = '#4fd6cf', RED = '#ff6a52';
/** kind: [size, colour] */
const LOOK = { count: [220, BONE], go: [180, GOLD], clean: [38, '#c5f07a'], streak: [54, GOLD], trip: [56, RED], boost: [60, PINK], lead: [44, TEAL], finish: [70, GOLD] };

function word(g, s, x, y, size, fill, al, k, tilt = 0) {
  g.save(); g.translate(x, y); if (tilt) g.rotate(tilt); g.scale(k, k); g.globalAlpha = al; g.font = `900 ${size}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
  // clay: the letters fattened with their own colour, standing on their own shadow; no ink line round them
  const w = size * 0.07, d = size * 0.055; g.globalAlpha = al * 0.75; g.strokeStyle = g.fillStyle = INK; g.lineWidth = w * 1.9; g.strokeText(s, d * 0.7, d * 1.3); g.fillText(s, d * 0.7, d * 1.3);
  g.globalAlpha = al; g.lineWidth = w; g.strokeStyle = g.fillStyle = fill; g.strokeText(s, 0, 0); g.fillText(s, 0, 0); g.restore();
}
const pop = (t) => (t < 0.09 ? 0.4 + t / 0.09 * 0.75 : t < 0.2 ? 1.15 - (t - 0.09) / 0.11 * 0.15 : 1);

export function createOverlay(app) {
  /** just over the thing a lesson is about, on player p's floor. One that moves is (beat - pos) * rate beats from the runner; one still out of sight on the left is pointed at where its sign comes up */
  function spot(stage, p, t, pos) {
    const S = stage.strips && stage.strips[p]; if (!S || !S.laneY) return null; const l = t.lane < 0 ? 1 : t.lane, k = num(S.laneK && S.laneK[l], 1), T = THINGS[t.kind] || {}, rate = num(t.rate, num(T.rate, 1)), h = t.kind === 'lob' ? 70 : T.high ? T.high + num(T.h) / 2 : num(T.h, 60);
    let x = S.x + (pos + (t.beat - pos) * rate) * S.beatPx - num(S.scroll) + num(S.laneX && S.laneX[l]); if (rate < 0 && t.beat > pos) x = Math.max(x, S.x + 48); return x < S.x + 20 || x > S.x + S.w - 20 ? null : { x, y: Math.max(S.y + 84, S.laneY[l] - h * k - (t.kind === 'snack' ? 40 : 8)) };
  }
  return {
    /** people: the players somebody is playing */
    draw(g, race, stage, targets, people) {
      const L = stage && stage.layout, beat = num(race.beat), up = !!(L && L.upright);
      // four beads by the gut: the one whose beat it is jumps
      if (L && L.guts && beat > -4.5 && !(race.state && race.state.phase === 'over')) for (const p of people) {
        const G = L.guts[p]; if (!G) continue; const n = Math.floor(beat), f = beat - n, at = ((n % 4) + 4) % 4, r = G.h * 0.3, x0 = G.x + G.w + G.h * 0.9, y = G.y + G.h / 2;
        for (let i = 0; i < 4; i++) { const hot = i === at ? 1 - f : 0; g.beginPath(); g.arc(x0 + i * r * 3.1 + r * 0.16, y + r * 0.28, r * (0.95 + 0.75 * hot * hot), 0, 7); g.fillStyle = 'rgba(42,16,38,.7)'; g.fill(); g.beginPath(); g.arc(x0 + i * r * 3.1, y, r * (0.85 + 0.75 * hot * hot), 0, 7); g.fillStyle = hot > 0.15 ? (i ? GOLD : PINK) : '#cdbfae'; g.fill(); }
      }
      if (stage) targets.forEach((t, p) => {
        const s = t && spot(stage, p, t, num(race.runners && race.runners[p] && race.runners[p].pos)); if (!s) return; const y = s.y - 8 - 16 * (1 - (beat - Math.floor(beat))), k = up ? 1.1 : 0.9;       // it bounces on the beat, too
        g.save(); g.translate(s.x, y); g.scale(k, k); g.lineJoin = 'round'; g.beginPath(); g.moveTo(0, 0); g.lineTo(-24, -28); g.lineTo(-9, -28); g.lineTo(-9, -54); g.lineTo(9, -54); g.lineTo(9, -28); g.lineTo(24, -28); g.closePath(); g.lineWidth = 7; g.save(); g.translate(3, 5); g.globalAlpha = 0.6; g.strokeStyle = g.fillStyle = INK; g.stroke(); g.fill(); g.restore(); g.strokeStyle = g.fillStyle = GOLD; g.stroke(); g.fill(); g.restore();
      });
      const T = L && L.gap, lead = Math.round(num(T && T.lead, num(race.state && race.state.gap)));          // the lead, on the tag the stage hangs on the slab
      if (T && lead > 0 && num(T.al, 1) > 0.02) word(g, T.text || '+' + lead, T.x, T.y, 40 * num(T.k, 1), T.leader === 1 ? TEAL : T.leader === 0 ? PINK : BONE, num(T.al, 1), 1, num(T.a));
      const fx = stage && stage.fx && stage.fx.texts; if (!fx) return; const n = num(stage.fx.textN, fx.length), small = num(app.view && app.view.scale, 1) < 0.6 && !up ? 1.2 : 1;
      for (let i = 0; i < n; i++) {
        const t = fx[i], s = t ? String(t.text == null ? '' : t.text) : ''; if (!s) continue; const a = clamp01(num(t.t)), [z0, c0] = LOOK[t.kind] || LOOK.clean, size = num(t.size, z0) * (t.kind === 'count' || t.kind === 'go' ? 1 : small), half = s.length * size * 0.3, big = size > 100;
        const color = typeof t.color === 'string' ? t.color : Array.isArray(t.color) ? `rgb(${t.color})` : t.kind === 'lead' && t.player === 0 ? PINK : c0;
        word(g, s, clamp(num(t.x), Math.min(half, VIEW.w / 2), Math.max(VIEW.w - half, VIEW.w / 2)), clamp(num(t.y) - (big ? 0 : 26 * (1 - (1 - a) ** 3)), size * 0.6, VIEW.h - size * 0.6), size, color, a > 0.7 ? (1 - a) / 0.3 : 1, pop(a), t.kind === 'streak' || t.kind === 'boost' ? -0.06 : 0);
      }
    },
  };
}
