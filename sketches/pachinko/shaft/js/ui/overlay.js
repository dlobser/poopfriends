// The run as the player sees it, on the 2D canvas over the tables (js/ui/hud.js calls it): a disc beside the poo with x2, x3 ... on it, and round it a ring that runs out as the time for the next good
// thing does. It never lies on a flipper or on the number of a way out: of a few places round the poo it takes the first that is free. What it shows is js/game/bling.js spree().
import { VIEW } from '../core/catalog.js';
import { XL, XR, topOf } from '../shaft/layout.js';
import { RUN } from '../shaft/sim.js';
import { segD } from '../shaft/ink.js';

const WORD = Array.from({ length: 12 }, (_, n) => 'x' + n), COLOR = ['#fffaf0', '#fffaf0', '#fffaf0', '#9fe6f2', '#9fe6f2', '#c9ee7e', '#ffd94a'], LATE = '#ff8a4a', DARK = 'rgba(42,16,38,.86)', TAU = Math.PI * 2;
/** where it may stand, from the poo: first choice first (in units of the table) */
const SPOTS = [[66, -58], [-66, -58], [0, -96], [96, -8], [-96, -8], [92, -128], [-92, -128], [0, -190], [150, -200], [-150, -200], [0, -300], [200, -330], [-200, -330]];

export function createRun(app, FONT) {
  let spot = 0, x = 0, y = 0, on = false, at = 0; const a = [0, 0], b = [0, 0];
  /** may a disc of radius r (table units) stand at (cx, cy)? */
  function free(S, n, cx, cy, r) {
    if (cx - r < XL || cx + r > XR || cy + r > topOf(n) + 1180) return false;      // the bottom of a table belongs to its ways out
    for (const p of S.flippers) if (p.table === n) { a[0] = p.x; a[1] = p.y; for (const s of p.a) { const q = p.dir > 0 ? s : Math.PI - s; b[0] = p.x + Math.cos(q) * p.len * 1.1; b[1] = p.y + Math.sin(q) * p.len * 1.1; if (segD(cx, cy, a, b) < r + 20) return false; } }
    for (const e of S.exits) { if (e.table === n && e.from && e.kind === 'chute') { if (e.plate && Math.hypot(cx - e.plate[0], cy - e.plate[1]) < r + 30) return false; if (Math.abs(cx - e.from[0]) < r + 46 && Math.abs(cy - e.from[1] - e.from[2] - 26) < r + 18) return false; } if (e.path && e.table < 4 && Math.hypot(cx - e.lands[0], cy - e.lands[1] + 16) < r + 27) return false; }
    return true;
  }
  return {
    get box() { return on ? { x, y, spot } : null; }, reset() { on = false; },
    draw(c, w) {
      const sp = w.spree, q = w.sim.poo; if (!sp || !q || (sp.n < 2 && sp.gone <= 0) || w.state.phase !== 'fall' || q.mode === 'ride') {      // in a pipe the name of the way out has the word
        on = false; return; }
      const n = sp.n || sp.was; if (n < 2) { on = false; return; } const z = Math.max(w.cam.zoom, 0.7), R = (27 + 2.4 * n) * z, r = R / w.cam.zoom + 6, S = w.sim, full = n >= RUN.max; let u = 1;
      if (sp.n) {
        if (!on || !free(S, q.table, q.b.x + SPOTS[spot][0], q.b.y + SPOTS[spot][1], r)) { spot = 0; while (spot < SPOTS.length - 1 && !free(S, q.table, q.b.x + SPOTS[spot][0], q.b.y + SPOTS[spot][1], r)) spot++; }
        const tx = Math.min(XR - r, Math.max(XL + r, q.b.x + SPOTS[spot][0])), ty = q.b.y + SPOTS[spot][1], k = on ? 1 - Math.exp(-21 * Math.max(0, w.time - at)) : 1; at = w.time; let nx = x + (tx - x) * k, ny = y + (ty - y) * k; if (on && !free(S, q.table, nx, ny, r)) { nx = tx; ny = ty; } x = nx; y = ny; on = true;      // it glides from place to place, and jumps rather than glide over a flipper
        u = 1 + 0.35 * sp.pop * sp.pop + (sp.left < 0.3 ? 0.05 * Math.sin(sp.left * 90) : 0);
      } else { if (!on) return; u = 0.6 + 0.4 * sp.gone; }
      const [sx, sy0] = app.toScreen(x, y), sy = Math.max(R + 8, Math.min(VIEW.h - R - 8, sy0 + (sp.n ? 0 : (1 - sp.gone) * 46 * z))), col = sp.n ? COLOR[Math.min(n, COLOR.length - 1)] : '#b9a9b4';
      c.save(); c.translate(sx, sy); c.scale(u, u); c.globalAlpha = sp.n ? 1 : sp.gone;
      if (full && sp.n) { c.fillStyle = 'rgba(255,217,74,.55)'; c.beginPath(); for (let i = 0; i < 20; i++) { const g = i / 20 * TAU + w.time * 1.4, l = R * (i & 1 ? 1.5 : 1.12); c.lineTo(Math.cos(g) * l, Math.sin(g) * l); } c.fill(); }
      c.fillStyle = DARK; c.beginPath(); c.arc(0, 0, R + 4 * z, 0, TAU); c.fill(); c.lineCap = 'round'; c.lineWidth = 6.5 * z; c.strokeStyle = 'rgba(255,250,240,.18)'; c.beginPath(); c.arc(0, 0, R - 1.5 * z, 0, TAU); c.stroke();
      if (sp.n && sp.left > 0.01) { c.strokeStyle = sp.left < 0.34 ? LATE : col; c.beginPath(); c.arc(0, 0, R - 1.5 * z, -Math.PI / 2, -Math.PI / 2 + TAU * sp.left); c.stroke(); }
      const size = R * 0.98; c.font = `900 ${size.toFixed(1)}px ${FONT}`; c.textAlign = 'center'; c.fillStyle = col; c.fillText(WORD[n] || 'x' + n, -size * 0.02, size * 0.34); c.restore(); c.globalAlpha = 1;
    },
  };
}
