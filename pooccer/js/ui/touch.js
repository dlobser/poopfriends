// The thumbs, for one person alone. A stick stands wherever the left thumb lands and follows it if it goes too far; three buttons under the right one. Boost shows what is
// left in it as a ring round its edge, Ram fills up until it is ready. It writes input.touch = { on, x, y (on the screen, -1..1), boost, ram, brake }; js/core/input.js does the rest.
// Where the buttons are: upright below the pitch, Boost in the corner, Ram above it, Slide beside it. Lying down: if there is room beside the pitch, all three in a column there,
// off the pitch altogether; if there is not, see-through in the lower right corner. A thumb that slides from one button to another changes over.
import { KART, LAY, PITCH, VIEW } from '../core/catalog.js';
import { el, coarse, setHidden, setOn } from './dom.js';
const DO = [['ram', 'Ram'], ['boost', 'Boost'], ['brake', 'Slide']], REACH = 78, DEAD = 0.1;
export function createTouch(app, input) {
  const node = el(`<div class="pc-touch" hidden><i class="pc-stick" hidden><u></u></i>${DO.map(([k, t]) => `<b class="pc-do is-${k}" data-do="${k}"><span>${t}</span></b>`).join('')}</div>`), stick = node.querySelector('.pc-stick'), knob = stick.firstElementChild, buttons = [...node.querySelectorAll('.pc-do')], T = input.touch, on = new Map(); let up = false, fuel = -1, ready = -1;
  const put = (n, x, y) => { n.style.left = `calc(var(--s) * ${x.toFixed(1)})`; n.style.top = `calc(var(--s) * ${y.toFixed(1)})`; }, sync = () => { for (const [k] of DO) { T[k] = false; for (const g of on.values()) if (g.k === k) T[k] = true; } for (const b of buttons) setOn(b, 'on', T[b.dataset.do]); };
  /** the button nearest to a finger, if it is on or near one; `most` in radii */
  function under(e, most) { let k = '', best = most; for (const b of buttons) { const r = b.getBoundingClientRect(), d = Math.hypot(e.clientX - r.left - r.width / 2, e.clientY - r.top - r.height / 2) / (r.width / 2); if (d < best) { best = d; k = b.dataset.do; } } return k; }
  function down(e) {
    if (node.hidden || e.pointerType === 'mouse') return; e.preventDefault(); const [x, y] = app.toSheet(e), k = under(e, 1.4);
    if (k) { on.set(e.pointerId, { k }); sync(); return; } if (x > VIEW.w * 0.6 || y < LAY.top || [...on.values()].some((g) => !g.k)) return; on.set(e.pointerId, { k: '', x, y }); put(stick, x, y); knob.style.transform = ''; setHidden(stick, false);
  }
  function move(e) {
    const g = on.get(e.pointerId); if (!g) return; if (g.k) { const k = under(e, 1.15); if (k && k !== g.k) { g.k = k; sync(); } return; } const [x, y] = app.toSheet(e); let dx = x - g.x, dy = y - g.y; const l = Math.hypot(dx, dy); if (l > REACH) { g.x += dx * (1 - REACH / l); g.y += dy * (1 - REACH / l); dx *= REACH / l; dy *= REACH / l; put(stick, g.x, g.y); }
    const n = Math.min(1, l / REACH), far = n > DEAD; T.x = far ? dx / REACH : 0; T.y = far ? dy / REACH : 0; knob.style.transform = `translate(calc(var(--s) * ${dx.toFixed(1)}),calc(var(--s) * ${dy.toFixed(1)}))`;
  }
  function lift(e) { const g = on.get(e.pointerId); if (!g) return; on.delete(e.pointerId); if (!g.k) { T.x = T.y = 0; setHidden(stick, true); } sync(); }
  addEventListener('pointerdown', (e) => { if (!(e.target.closest && e.target.closest('button,a'))) down(e); }, { passive: false }); addEventListener('pointermove', move, { passive: true }); addEventListener('pointerup', lift); addEventListener('pointercancel', lift);
  const api = {
    node, paint() { T.on = coarse(); setHidden(node, !(up && coarse() && input.people.length === 1)); },
    setOn(v) { up = !!v; on.clear(); T.x = T.y = 0; sync(); setHidden(stick, true); fuel = ready = -1; api.paint(); },
    place() {
      const beside = (VIEW.w - (PITCH.L + 2 * PITCH.bowl) * LAY.z) / 2, column = !LAY.upright && beside > 150, r = LAY.upright ? Math.min(82, Math.max(70, LAY.foot * 0.25)) : column ? Math.min(74, beside / 2 - 6) : 66, x = VIEW.w - (LAY.upright ? 26 : column ? 6 : 24) - r, y = VIEW.h - (LAY.upright ? 34 : 24) - r;
      const at = column ? [[x, y - r * 2.25], [x, y], [x, y - r * 4.5]] : LAY.upright ? [[x - r * 0.42, y - r * 2.08], [x, y], [x - r * 2.2, y - r * 0.2]] : [[x - r * 0.3, y - r * 2.15], [x, y], [x - r * 2.2, y]]; at.forEach(([a, b], i) => { put(buttons[i], a, b); buttons[i].style.setProperty('--r', r); }); node.classList.toggle('is-over', !LAY.upright && !column);
    },
    /** once a frame: what is left in the boost, and when the ram is back */
    show(m) { if (node.hidden) return; const k = m.karts[input.people[0]]; if (!k) return; const f = Math.round(k.boost / 4), w = Math.round((1 - Math.max(0, k.ramWait) / KART.ram.wait) * 12); if (f !== fuel) { fuel = f; buttons[1].style.setProperty('--f', (f * 4) / 100); } if (w !== ready) { ready = w; buttons[0].style.setProperty('--f', w / 12); setOn(buttons[0], 'is-wait', w < 12); } },
  };
  return api;
}
