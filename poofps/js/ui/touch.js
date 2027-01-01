// Two thumbs. Left: a stick that stands wherever the thumb lands. Right: drag to turn; a big Fire button that also turns when you drag from it; Use; the weapons he has, in a strip; pause and map on top.
// Only there after a finger has been used. Every finger is followed by its own number, so they never get mixed up.
import { WEAPONS } from '../core/catalog.js';
import { el, clamp, num, coarse, ICON } from './dom.js';
import { weaponPic } from './pix.js';
const REACH = 52, DEAD = 0.14, LEFT = 0.45;
export function createTouch(app, { act, map }) {
  const node = el(`<div class="pq-touch" hidden><i class="pq-stick" hidden><u></u></i><b class="pq-round pq-fire" data-t="fire"><span>Fire</span></b><b class="pq-round pq-use" data-t="use"><span>Use</span></b>
    <div class="pq-top"><button type="button" class="pf-btn icon" data-t="view" aria-label="Map: near, far, which way up" hidden>${ICON.view}</button><button type="button" class="pf-btn icon" data-t="map" aria-label="Map">${ICON.map}</button><button type="button" class="pf-btn icon" data-t="pause" aria-label="Pause">${ICON.pause}</button></div><div class="pq-strip"></div></div>`);
  const q = (s) => node.querySelector(s), stick = q('.pq-stick'), knob = stick.firstElementChild, strip = q('.pq-strip'), T = { move: 0, strafe: 0, turn: 0, weapon: 0, tapFire: false, tapUse: false }, on = new Map(); let up = false, last = -1e9, sig = '';
  const any = (k) => [...on.values()].some((f) => f.kind === k), put = (x, y) => { stick.style.left = x + 'px'; stick.style.top = y + 'px'; }, paintBtn = () => { for (const k of ['fire', 'use']) q('.pq-' + k).classList.toggle('on', any(k)); };
  for (const w of WEAPONS) if (w) { const b = el(`<button type="button" data-t="w${w.id}" aria-label="${w.name}" hidden></button>`), c = weaponPic()[w.id], k = document.createElement('canvas'); k.width = c.width; k.height = c.height; k.getContext('2d').drawImage(c, 0, 0); b.append(k); strip.append(b); }

  const finger = (e) => e.pointerType === 'touch' || e.pointerType === 'pen';
  addEventListener('pointerdown', (e) => {
    if (finger(e)) last = performance.now(); if (!up || !finger(e)) return; if (e.cancelable) e.preventDefault();
    const b = e.target.closest && e.target.closest('[data-t]'), k = b && b.dataset.t, x = e.clientX, y = e.clientY;
    if (k === 'pause') { act('pause'); return; } if (k === 'map') { map.toggle(); return; } if (k === 'view') { map.cycle(); return; } if (k && k[0] === 'w') { T.weapon = +k[1]; return; }
    if (k === 'fire' || k === 'use') { on.set(e.pointerId, { kind: k, x }); if (k === 'fire') T.tapFire = true; else T.tapUse = true; paintBtn(); return; }
    if (x < innerWidth * LEFT) { if (any('stick')) return; on.set(e.pointerId, { kind: 'stick', x, y }); put(x, y); knob.style.transform = ''; stick.hidden = false; return; }
    on.set(e.pointerId, { kind: 'turn', x });
  }, { passive: false });
  addEventListener('pointermove', (e) => {
    const f = on.get(e.pointerId); if (!f) return; const x = e.clientX, y = e.clientY;
    if (f.kind !== 'stick') { if (f.kind !== 'use') T.turn += (x - f.x) * 3 / Math.max(320, Math.min(innerWidth, innerHeight)); f.x = x; return; }        // a drag as long as the short side of the screen is half a turn
    let dx = x - f.x, dy = y - f.y; const l = Math.hypot(dx, dy); if (l > REACH) { const k = 1 - REACH / l; f.x += dx * k; f.y += dy * k; dx -= dx * k; dy -= dy * k; put(f.x, f.y); }
    const r = Math.min(1, l / REACH), k = r > DEAD ? (r - DEAD) / (1 - DEAD) / Math.hypot(dx, dy) : 0; T.strafe = clamp(dx * k, -1, 1); T.move = clamp(-dy * k, -1, 1); knob.style.transform = `translate(${dx.toFixed(1)}px,${dy.toFixed(1)}px)`;
  });
  const lift = (e) => { const f = on.get(e.pointerId); if (finger(e)) last = performance.now(); if (!f) return; on.delete(e.pointerId); if (f.kind === 'stick') { T.move = T.strafe = 0; stick.hidden = true; } paintBtn(); };
  addEventListener('pointerup', lift); addEventListener('pointercancel', lift);

  const api = {
    node, recent: () => performance.now() - last < 800,
    setOn(v) { up = !!v; on.clear(); T.move = T.strafe = T.turn = T.weapon = 0; T.tapFire = T.tapUse = false; stick.hidden = true; paintBtn(); sig = ''; api.paint(); },
    paint() { node.hidden = !(up && coarse()); },
    take() { const r = { move: T.move, strafe: T.strafe, turn: T.turn, fire: T.tapFire || any('fire'), use: T.tapUse || any('use'), weapon: T.weapon }; T.turn = 0; T.weapon = 0; T.tapFire = T.tapUse = false; return r; },
    /** which weapons he has, which one is in his hands, which have nothing to throw */
    show(game) {
      if (node.hidden || !game || !game.player) return; const p = game.player, has = p.has || [1], s = has.join() + '/' + p.weapon + '/' + has.map((i) => { const w = WEAPONS[i]; return w && w.ammo && num(p.ammo && p.ammo[w.ammo]) < w.use ? 0 : 1; }).join('') + map.on; if (s === sig) return; sig = s;
      for (const b of strip.children) { const i = +b.dataset.t[1], w = WEAPONS[i]; b.hidden = !has.includes(i); b.classList.toggle('on', p.weapon === i); b.classList.toggle('dry', !!w.ammo && num(p.ammo && p.ammo[w.ammo]) < w.use); } q('[data-t=view]').hidden = !map.on;
    },
    /** where the words on the picture may begin: under the buttons, in px below the safe edge */
    roof() { if (node.hidden) return 0; const a = strip.getBoundingClientRect(), b = q('.pq-top').getBoundingClientRect(); return Math.max(a.bottom, b.bottom) + 4; },
  };
  return api;
}
