// Every hand on the table, as app.aim(p, x, y) (a place on the sheet) or app.push(p, dx, dy) (a direction on the screen). CONTRACT.md section 1.
//   fingers   a finger takes the plunger of the half it lands in and keeps it, wherever it goes; with one player every finger is theirs. The newest finger wins
//   mouse     one player: the plunger follows it, no button needed. Two: press in a half and drag that half's plunger
//   keys      W A S D and the arrows; one player: either      controllers: push() from index.js
import { KEYS, LAY, VIEW } from '../core/catalog.js';
import { num } from './dom.js';

export function createInput(app) {
  let on = false, two = false; const held = new Set(), fingers = new Map(), owner = [null, null], from = ['', ''], pad = [[0, 0], [0, 0]], canvas = document.getElementById('gl');
  const half = (x, y) => (LAY.upright ? (y > LAY.y ? 0 : 1) : x < LAY.x ? 0 : 1), over = () => !!(app.match && app.match.state.phase === 'over');
  function skip() { if (app.match.state.t > 1.2) app.skip(); }
  function cursor() { if (canvas) canvas.style.cursor = on && !two && from[0] === 'mouse' ? 'none' : ''; }
  function aim(p, x, y, how) { if (from[p] !== how) { from[p] = how; cursor(); } app.aim(p, x, y); }

  function down(e) {
    if (!on || (e.target && e.target.closest && e.target.closest('button,a,input'))) return; if (e.pointerType === 'mouse' && e.button !== 0) return; if (over()) { skip(); return; }
    const [x, y] = app.toSheet(e), p = two ? half(x, y) : 0; if (e.pointerType === 'mouse' && !two) { aim(0, x, y, 'mouse'); return; } fingers.set(e.pointerId, p); owner[p] = e.pointerId; aim(p, x, y, 'finger');
  }
  function move(e) {
    if (!on) return; const p = fingers.get(e.pointerId); if (p === undefined) { if (e.pointerType === 'mouse' && !two && !over()) { const [x, y] = app.toSheet(e); aim(0, x, y, 'mouse'); } return; } if (owner[p] !== e.pointerId) return; const [x, y] = app.toSheet(e); aim(p, x, y, 'finger');
  }
  function up(e) { const p = fingers.get(e.pointerId); if (p === undefined) return; fingers.delete(e.pointerId); if (owner[p] === e.pointerId) { owner[p] = null; for (const [id, q] of fingers) if (q === p) owner[p] = id; } }
  addEventListener('pointerdown', down, true); addEventListener('pointermove', move, { passive: true }); addEventListener('pointerup', up); addEventListener('pointercancel', up);
  const drop = () => { held.clear(); fingers.clear(); owner[0] = owner[1] = null; pad[0][0] = pad[0][1] = pad[1][0] = pad[1][1] = 0; }; addEventListener('blur', drop);

  const mine = (code) => (code in KEYS[0] ? 0 : code in KEYS[1] ? 1 : -1);
  return {
    /** a keydown or keyup while the match is on screen; true = used */
    key(e) {
      const c = e.code, p = mine(c); if (e.type === 'keyup') { held.delete(c); return false; } if (!on || e.ctrlKey || e.metaKey || e.altKey) return false; if (over()) { if (!e.repeat) skip(); return true; }
      if (p < 0) return c === 'Space' || c === 'Enter'; held.add(c); return true;
    },
    /** a controller's stick (js/ui/index.js): player, right, down (-1..1) */
    pad(p, x, y) { const q = pad[p]; if (!q) return; const d = Math.hypot(x, y), k = d < 0.16 ? 0 : Math.min(1, (d - 0.16) / 0.78) ** 1.25 / d; q[0] = x * k; q[1] = y * k; }, padsOff() { pad[0][0] = pad[0][1] = pad[1][0] = pad[1][1] = 0; },
    skip() { if (over()) skip(); },
    setOn(v, isTwo = two) { on = !!v; two = !!isTwo; drop(); if (!on) { from[0] = from[1] = ''; } cursor(); },
    get two() { return two; },
    /** every tick: keys and sticks together */
    tick() {
      if (!on) return; for (let p = 0; p < (two ? 2 : 1); p++) {
        let x = pad[p][0], y = pad[p][1]; for (const c of held) { const q = mine(c); if (two && q !== p) continue; const d = KEYS[q][c]; x += d[0]; y += d[1]; }
        const busy = Math.abs(x) + Math.abs(y) > 0.05; if (busy && from[p] !== 'push') { from[p] = 'push'; cursor(); } if (from[p] === 'push') app.push(p, num(x), num(y));
      }
    },
  };
}
