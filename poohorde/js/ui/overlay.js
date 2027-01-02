// What is drawn over the picture by hand, in sheet units (VIEW.w x VIEW.h, live): the stage's floating words (stage.fx.texts), a small health bar over
// a friend who has just been hurt, the key of the Big One over a friend whose gut is full, arrows to what is off the screen, and the faint stick under a
// finger. Words are drawn once and kept as little pictures: outlined text is slow, and in a crowd there are forty numbers at once.
import { VIEW, PLAYER_COLORS } from '../core/catalog.js';
import { num, clamp01, clamp, rgb } from './dom.js';
import { picCanvas } from './art.js';
import { DEAD, FULL } from './input.js';

const FONT = '"Trebuchet MS","Segoe UI",system-ui,sans-serif', INK = '#2a1026', BONE = '#fbf5e8', GOLD = '#ffc93c', PINK = '#ff5fa2', TEAL = '#4fd6cf', RED = '#ff6a52', GREEN = '#a8ec7a', PRESSED = '#a81254';
/** kind: [size, colour] */
const LOOK = { dmg: [23, BONE], crit: [38, GOLD], heal: [28, GREEN], corn: [24, GOLD], level: [54, GOLD], wave: [84, BONE], boss: [84, PINK], big: [64, PINK], call: [36, BONE] }, HUGE = 60, MINE = [PINK, TEAL];
const pop = (t) => (t < 0.09 ? 0.4 + t / 0.09 * 0.75 : t < 0.2 ? 1.15 - (t - 0.09) / 0.11 * 0.15 : 1);

/** which friend an arrow means, when it does not say: the one that lies that way */
function nearest(P, o) { let best = 0, d = 9; for (let i = 0; i < (P || []).length; i++) { if (!P[i]) continue; const q = Math.atan2(P[i].y + 60 - VIEW.h / 2, P[i].x - VIEW.w / 2) - num(o.a), e = Math.abs(Math.atan2(Math.sin(q), Math.cos(q))); if (e < d) { d = e; best = i; } } return best; }

export function createOverlay(app, input) {
  const kept = new Map(); let px = 0;
  /** the word as a picture: { c, w, h } in sheet units */
  function word(s, size, fill, rim = INK) {
    const key = s + '|' + size + '|' + fill + rim; let r = kept.get(key); if (r) return r; if (kept.size > 400) kept.clear();
    const c = document.createElement('canvas'), g = c.getContext('2d'), f = `900 ${size}px ${FONT}`, edge = Math.max(5, size * 0.2); g.font = f; const w = g.measureText(s).width + edge * 2 + 4, h = size * 1.35 + edge;
    c.width = Math.max(1, Math.ceil(w * px)); c.height = Math.max(1, Math.ceil(h * px)); g.scale(px, px); g.font = f; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
    g.strokeStyle = rim; g.lineWidth = edge; g.strokeText(s, w / 2, h / 2 + size * 0.05); g.fillStyle = fill; g.fillText(s, w / 2, h / 2); r = { c, w, h }; kept.set(key, r); return r;
  }
  const put = (g, s, x, y, size, fill, al = 1, k = 1, tilt = 0, rim = INK) => { const r = word(s, size, fill, rim); g.globalAlpha = al; if (tilt) { g.save(); g.translate(x, y); g.rotate(tilt); g.drawImage(r.c, -r.w * k / 2, -r.h * k / 2, r.w * k, r.h * k); g.restore(); } else g.drawImage(r.c, x - r.w * k / 2, y - r.h * k / 2, r.w * k, r.h * k); g.globalAlpha = 1; };
  const pill = (g, x, y, w, h, r) => { g.beginPath(); if (g.roundRect) g.roundRect(x, y, w, h, r); else g.rect(x, y, w, h); };

  return {
    /** o: { two, label: (p) => the key to show for the Big One or '', time (s), hurt: [s since each one's bar was last wanted] } */
    draw(g, run, stage, o) {
      const v = app.view || {}, k = num(v.scale, 1), q = Math.min(3, k * num(v.dpr, 1)); if (Math.abs(q - px) > 0.001) { px = q; kept.clear(); }
      const L = (stage && stage.layout) || {}, small = k < 0.6 ? 1.35 : 1, playing = run.state && (run.state.phase === 'wave' || run.state.phase === 'intro' || run.state.phase === 'sweep');
      g.lineJoin = 'round';

      // a friend's own: health just lost, and the unmistakable full gut
      if (playing) for (let p = 0; p < (run.players || []).length; p++) {
        const P = run.players[p], at = (L.players || [])[p]; if (!P || !at || P.down) continue; const f = clamp01(num(P.hp) / Math.max(1, num(P.hpMax, 100))); let y = num(at.y);
        if (num(P.hurtT, 9) < 2.5 || f < 0.3) { const w = 70 * small, h = 10 * small; g.globalAlpha = 0.95; g.fillStyle = INK; pill(g, at.x - w / 2 - 3, y - h - 3, w + 6, h + 6, h); g.fill(); g.fillStyle = f < 0.3 ? RED : GREEN; pill(g, at.x - w / 2, y - h, Math.max(h, w * f), h, h / 2); g.fill(); g.globalAlpha = 1; y -= h + 10; }
        if (num(P.gut) >= 1 && run.state.phase === 'wave') {
          const s = o.label(p) || 'BIG ONE!', beat = 1 + 0.07 * Math.sin(o.time * 9), t = word(s, 26, BONE, PRESSED), w = (t.w + 16) * small * beat, h = 40 * small * beat, cy = y - h / 2 - 12;
          // a lump of pink clay, lit from above: its shadow, its thickness, its top edge, itself
          g.fillStyle = 'rgba(48,14,40,.35)'; pill(g, at.x - w / 2 + 3, cy - h / 2 + 8, w + 2, h + 4, 15); g.fill(); g.fillStyle = PRESSED; pill(g, at.x - w / 2, cy - h / 2, w, h + 5, 14); g.fill(); g.beginPath(); g.moveTo(at.x - 11, cy + h / 2 + 3); g.lineTo(at.x + 11, cy + h / 2 + 3); g.lineTo(at.x, cy + h / 2 + 17); g.fill(); g.fillStyle = '#ff86b8'; pill(g, at.x - w / 2, cy - h / 2, w, h, 14); g.fill(); g.fillStyle = '#f0307f'; pill(g, at.x - w / 2 + 1, cy - h / 2 + 3, w - 1, h - 3, 13); g.fill();
          put(g, s, at.x, cy, 26, BONE, 1, small * beat, 0, PRESSED);
        }
      }

      // arrows to what is off the screen
      if (playing) for (const a of L.off || []) {
        if (!a) continue; const m = 62 * small, x = clamp(num(a.x), m, VIEW.w - m), y = clamp(num(a.y), Math.max(m, num(stage.headroom) + 40 * small), VIEW.h - m), r = 27 * small, who = Number.isInteger(a.player) ? a.player : nearest(L.players, a), friend = a.kind === 'friend', c = friend ? rgb(PLAYER_COLORS[who === 0 ? 0 : 1]) : a.kind === 'boss' ? '#c01560' : '#fabc34';
        g.save(); g.translate(x, y); g.rotate(num(a.a)); g.beginPath(); g.moveTo(r * 1.95, 0); g.lineTo(r * 0.85, -r * 0.62); g.lineTo(r * 0.85, r * 0.62); g.closePath(); g.lineWidth = 8 * small; g.strokeStyle = INK; g.stroke(); g.fillStyle = c; g.fill(); g.restore();
        g.beginPath(); g.arc(x, y, r + 4 * small, 0, 7); g.fillStyle = INK; g.fill(); g.beginPath(); g.arc(x, y, r, 0, 7); g.fillStyle = c; g.fill();
        const f = friend && run.players ? (run.players[who === 0 ? 0 : 1] || {}).friend : null, im = f ? picCanvas('face.' + f) : a.kind === 'lunchbox' ? picCanvas('lunchbox') : null; if (im) g.drawImage(im, x - r, y - r, r * 2, r * 2); else put(g, friend ? String((who === 0 ? 0 : 1) + 1) : a.kind === 'boss' ? '!' : '+', x, y, 34, BONE, 1, small);
      }

      // the stick, where the finger landed
      if (input && k > 0) for (const f of input.sticks.values()) {
        const X = (x) => (x - num(v.left)) / k, Y = (y) => (y - num(v.top)) / k, x = X(f.x0), y = Y(f.y0), dx = f.x - f.x0, dy = f.y - f.y0, d = Math.hypot(dx, dy) || 1, R = FULL / k, on = d >= DEAD, m = Math.min(1, FULL / d);
        g.globalAlpha = 0.24; g.fillStyle = INK; g.beginPath(); g.arc(x, y, R, 0, 7); g.fill(); g.globalAlpha = 0.42; g.lineWidth = 2.5 / k; g.strokeStyle = o.two ? MINE[f.p] : BONE; g.stroke(); g.globalAlpha = on ? 0.6 : 0.35; g.fillStyle = o.two ? MINE[f.p] : BONE; g.beginPath(); g.arc(x + dx * m / k, y + dy * m / k, R * 0.4, 0, 7); g.fill(); g.globalAlpha = 1;
      }

      const fx = stage && stage.fx && stage.fx.texts; if (!fx) return; const n = Math.min(80, num(stage.fx.textN, fx.length));
      for (let i = 0; i < n; i++) {
        const t = fx[i], s = t ? String(t.text == null ? '' : t.text) : ''; if (!s) continue; const a = clamp01(num(t.t)), [z, c0] = LOOK[t.kind] || LOOK.call, large = z > HUGE, c = t.kind === 'big' && t.player === 1 ? TEAL : c0; let size = z * (large ? 1 : small);
        size = Math.round(size); let half = 0, k2 = 1; if (z > 40) { half = word(s, size, c).w / 2; if (half * 2 > VIEW.w - 24) { k2 = (VIEW.w - 24) / (half * 2); half *= k2; } }
        put(g, s, half ? clamp(num(t.x), half, VIEW.w - half) : num(t.x), clamp(num(t.y), size * 0.7, VIEW.h - size * 0.7), size, c, a > 0.7 ? (1 - a) / 0.3 : 1, pop(a) * k2, t.kind === 'crit' || t.kind === 'big' ? -0.06 : 0);
      }
    },
  };
}
