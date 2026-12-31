// The thumbs, for one person alone. A stick stands wherever the left thumb lands and follows it if it goes too far; at rest it is not there. One big Poop button under the right one: faint, with
// a ring that shows how much is in the gut, and grey with other words on it when there is nothing. Anywhere right of the middle is Poop too, so a thumb that misses still poops.
// It writes input.touch = { on, x, y (-1..1), poop }; js/core/input.js does the rest.
import { LAY, VIEW, WORDS as W, GUT, colorOf } from '../core/catalog.js';
import { el, coarse, rgb, setHidden, setOn, setText } from './dom.js';
const REACH = 70, DEAD = 0.16;
export function createTouch(app, input) {
  const node = el(`<div class="pc-touch" hidden><i class="pc-stick" hidden><u></u></i><b class="pc-do"><u></u><span>${W.hosed}</span></b></div>`), stick = node.querySelector('.pc-stick'), knob = stick.firstElementChild, button = node.querySelector('.pc-do'), T = input.touch, on = new Map(); let up = false, bx = 0, by = 0, br = 90, was = -1;
  const put = (n, x, y) => { n.style.left = `calc(var(--s) * ${x.toFixed(1)})`; n.style.top = `calc(var(--s) * ${y.toFixed(1)})`; }, sync = () => { T.poop = [...on.values()].some((g) => g.poop); setOn(button, 'on', T.poop); };
  function down(e) { if (node.hidden || e.pointerType === 'mouse') return; e.preventDefault(); const [x, y] = app.toSheet(e); if (Math.hypot(x - bx, y - by) < br * 1.5 || x > VIEW.w * 0.62) { on.set(e.pointerId, { poop: true }); sync(); return; } if ([...on.values()].some((g) => !g.poop)) return; on.set(e.pointerId, { x, y }); put(stick, x, y); knob.style.transform = ''; setHidden(stick, false); }
  function move(e) { const g = on.get(e.pointerId); if (!g || g.poop) return; const [x, y] = app.toSheet(e); let dx = x - g.x, dy = y - g.y; const l = Math.hypot(dx, dy); if (l > REACH) { g.x += dx * (1 - REACH / l); g.y += dy * (1 - REACH / l); dx *= REACH / l; dy *= REACH / l; put(stick, g.x, g.y); } const far = l / REACH > DEAD; T.x = far ? dx / REACH : 0; T.y = far ? dy / REACH : 0; knob.style.transform = `translate(calc(var(--s) * ${dx.toFixed(1)}),calc(var(--s) * ${dy.toFixed(1)}))`; }
  function lift(e) { const g = on.get(e.pointerId); if (!g) return; on.delete(e.pointerId); if (!g.poop) { T.x = T.y = 0; setHidden(stick, true); } sync(); }
  addEventListener('pointerdown', (e) => { if (!(e.target.closest && e.target.closest('button,a'))) down(e); }, { passive: false }); addEventListener('pointermove', move, { passive: true }); addEventListener('pointerup', lift); addEventListener('pointercancel', lift);
  const api = {
    node, paint() { T.on = coarse(); setHidden(node, !(up && coarse() && input.people.length === 1)); }, setOn(v) { up = !!v; on.clear(); T.x = T.y = 0; sync(); setHidden(stick, true); was = -1; api.paint(); },
    place() { const U = LAY.upright; br = U ? Math.min(118, LAY.foot / 2 - 42) : Math.min(100, LAY.side / 2 - 8); bx = U ? VIEW.w - 44 - br : VIEW.w - LAY.side / 2; by = U ? VIEW.h - (LAY.foot - 74) / 2 : VIEW.h - 34 - br; put(button, bx, by); button.style.setProperty('--r', br); },
    /** the ring: how much is left, in the colour that comes next */
    show(w) { if (node.hidden || !w || !w.heroes[0]) return; const g = w.heroes[0].gut, k = g.length * 64 + (g[0] || 0); if (k === was) return; was = k; button.style.setProperty('--fill', (g.length / GUT.holds).toFixed(3)); if (g.length) button.style.setProperty('--next', rgb(colorOf(g[0]).map((v) => v + (255 - v) * .25))); setOn(button, 'is-empty', !g.length); setText(button.lastElementChild, g.length ? W.hosed : W.eatFirst); },
  };
  return api;
}
