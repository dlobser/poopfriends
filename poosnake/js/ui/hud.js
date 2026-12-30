// The HUD: each player's face, name and clean shoes; points; pause; the big button on glass; and whose hands are whose for the first runs. Lying down it lies on
// the far wall; standing up it is above the room and the button below it. The DOM is only touched when something changes (HEAT).
import { LAY, PLAYER_COLORS, TUNE, VIEW, PACES } from '../core/catalog.js';
import { el, coarse, setText, setHidden, setOn, ICON, cap, rgb } from './dom.js';
import { friendName, setFace, shoe } from './art.js';

/** who moves player p with what: 'touch' | 'pad' | 'keys' */
export function handOf(p, two) { const P = window.pfPad, n = P ? P.connected : 0; if (two ? n > p : n && P.active) return 'pad'; return coarse() ? 'touch' : 'keys'; }
const WASD = () => cap('W') + cap('A') + cap('S') + cap('D'), ARROWS = () => cap(ICON.goU) + cap(ICON.goL) + cap(ICON.goD) + cap(ICON.goR);
/** the same in words and key caps: [steer, hold it in] */
export function howTo(p, two, hand = handOf(p, two)) {
  if (hand === 'pad') return [cap('Left stick') + (two ? ' controller ' + (p + 1) : ''), cap('A')]; if (hand === 'touch') return two ? ['drag a thumb in your half', 'a second finger'] : ['drag a thumb anywhere', 'the big button'];
  return two ? (p ? [ARROWS(), cap('Enter')] : [WASD(), cap('Space')]) : [`${ARROWS()} or ${WASD()}`, cap('Space')];
}
export function createHud(app, act, clench) {
  const node = el(`<div class="sn-hud" hidden>${[0, 1].map((p) => `<div class="sn-side is-p${p}"><i class="sn-pic"></i><div class="sn-tag"><b></b><span class="sn-shoes"></span></div><strong class="sn-num">0</strong></div>`).join('')}<div class="sn-mid"></div>
    <button type="button" tabindex="-1" class="pf-btn icon sn-pausebtn" data-act="pause" aria-label="Pause">${ICON.pause}</button><button type="button" tabindex="-1" class="pf-btn pink sn-hold" aria-label="Hold it in">Hold it in</button><div class="sn-hands pf-slab" hidden></div></div>`);
  const q = (s) => [...node.querySelectorAll(s)], sides = q('.sn-side'), nums = q('.sn-num'), shoes = q('.sn-shoes'), mid = node.querySelector('.sn-mid'), pause = node.querySelector('.sn-pausebtn'), hold = node.querySelector('.sn-hold'), hands = node.querySelector('.sn-hands'); let game = null, showing = false, key = '', shown = 0;
  pause.addEventListener('click', () => act('pause')); const at = (n, x, y, more = '') => { n.style.cssText = `left:calc(var(--s)*${x.toFixed(1)});top:calc(var(--s)*${y.toFixed(1)});${more}`; };
  let finger = null; hold.addEventListener('pointerdown', (e) => { finger = e.pointerId; clench(true); setOn(hold, 'is-down', true); try { hold.setPointerCapture(e.pointerId); } catch { /* it is only nicer */ } }); for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) hold.addEventListener(t, (e) => { if (e.pointerId !== finger) return; finger = null; clench(false); setOn(hold, 'is-down', false); });
  function place() {
    const R = LAY.room, z = LAY.z, L = LAY.x - R.left * z, W = R.W * z, top = LAY.y - R.top * z, up = app.view.upright, y = up ? top / 2 : top + (R.top - 6) * z / 2; setOn(node, 'is-one', !!game && game.mode === 'one');
    at(sides[0], L + 14, y, 'transform:translate(0,-50%)'); at(sides[1], L + W - (up ? 90 : 100), y, 'transform:translate(-100%,-50%)'); at(pause, L + W - 46, y); at(mid, L + W - (up ? 90 : 100), y, 'transform:translate(-100%,-50%)');
    const b = LAY.y + (R.H - R.top) * z; if (up) at(hold, VIEW.w - 150, Math.min(VIEW.h - 74, b + (VIEW.h - b) / 2)); else at(hold, VIEW.w - 150, VIEW.h - 130); at(hands, LAY.x + R.w * z / 2, LAY.y + R.h * z * (up ? 0.86 : 0.84), 'transform:translate(-50%,-50%)');
  }
  function paintHands() { if (!game) return; const two = game.mode === 'two', k = [0, 1].map((p) => handOf(p, two)).join() + two; setHidden(hold, two || handOf(0, false) !== 'touch'); if (k === key || !showing) return; key = k; hands.innerHTML = (two ? [0, 1] : [0]).map((p) => { const [a, b] = howTo(p, two); return `<div class="is-p${p}">${two ? `<b>Player ${p + 1}</b>` : ''}<span>Walk: ${a}</span><span>Hold it in: ${b}</span></div>`; }).join(''); }
  function showHands(v) { showing = v; key = ''; setHidden(hands, !v); paintHands(); }
  const paintShoes = (p, n, most) => { shoes[p].innerHTML = Array.from({ length: most }, (_, i) => `<i class="${i < n ? '' : 'is-gone'}">${shoe(rgb(PLAYER_COLORS[p]))}</i>`).join(''); };
  return {
    node, place, hands() { key = ''; paintHands(); },
    setGame(g) {
      if (!g || g === game) return; game = g; const two = g.mode !== 'one'; for (const p of [0, 1]) { setHidden(sides[p], p && !two); if (p && !two) continue; setFace(app, sides[p].querySelector('.sn-pic'), g.friends[p], 128); setText(sides[p].querySelector('b'), friendName(g.friends[p])); paintShoes(p, g.oneShoe ? 1 : TUNE.shoes, g.oneShoe ? 1 : TUNE.shoes); setText(nums[p], '0'); }
      setHidden(mid, two); setText(mid, g.best ? `Best ${g.best}` : PACES[g.pace].name); shown = 0; place(); const n = (app.save.seen.hands | 0) + 1; if (n <= 4) { app.save.seen.hands = n; app.saveNow(); } showHands(n <= 4 || two && g.mode === 'two');
    },
    handle(evs, run) {
      if (!game || !run) return; const two = game.mode !== 'one'; for (const e of evs) { if (e.type === 'slip') paintShoes(e.p, Math.max(0, e.shoes), game.oneShoe ? 1 : TUNE.shoes); else if (e.type === 'round') for (const p of [0, 1]) setText(nums[p], String(e.wins[p])); else if (e.type === 'deal') for (const p of [0, 1]) paintShoes(p, game.oneShoe ? 1 : TUNE.shoes, game.oneShoe ? 1 : TUNE.shoes); }
      if (!two && run.state.score !== shown) { shown = run.state.score; setText(nums[0], String(shown)); } if (showing && run.state.clock > 3.5) showHands(false);
    },
  };
}
