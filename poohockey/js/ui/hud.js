// The HUD: each player's name tag (their friend's colour, ringed in their own), the score as a number, pause, and whose hands are whose during the count.
// Lying down it is a strip above the table; standing up player 1's is below it and player 2's above it, turned round when a person sits there.
// The DOM is only touched when something changes (HEAT).
import { LAY, TABLE as T, VIEW } from '../core/catalog.js';
import { el, coarse, setText, setHidden, setOn, ICON, cap } from './dom.js';
import { friendName, plungerSVG } from './art.js';

/** who moves player p with what: 'touch' | 'pad' | 'keys' */
export function handOf(p, two) { const P = window.pfPad, n = P ? P.connected : 0; if (two ? n > p : n && P.active) return 'pad'; return coarse() ? 'touch' : 'keys'; }
const WASD = () => cap('W') + cap('A') + cap('S') + cap('D'), ARROWS = () => cap(ICON.goU) + cap(ICON.goL) + cap(ICON.goD) + cap(ICON.goR);
/** the same in words and key caps */
export function howTo(p, two, hand = handOf(p, two)) {
  if (hand === 'pad') return `${cap('Left stick')}${two ? ' controller ' + (p + 1) : ''}`; if (hand === 'touch') return 'Drag the plunger'; if (two) return p ? ARROWS() : WASD(); return `Mouse, ${WASD()} or ${ARROWS()}`;
}
export function createHud(app, act) {
  const node = el(`<div class="ch-hud" hidden>${[0, 1].map((p) => `<div class="ch-side is-p${p}"><i class="ch-pic"></i><div class="ch-tag"><b></b><small></small></div><strong class="ch-num">0</strong></div>`).join('')}
    <div class="ch-mid"><span></span></div><button type="button" tabindex="-1" class="pf-btn icon ch-pausebtn" data-act="pause" aria-label="Pause">${ICON.pause}</button>${[0, 1].map((p) => `<div class="ch-hand is-p${p} pf-toast" hidden></div>`).join('')}</div>`);
  const q = (s) => [...node.querySelectorAll(s)], sides = q('.ch-side'), nums = q('.ch-num'), hands = q('.ch-hand'), mid = node.querySelector('.ch-mid span'), pause = node.querySelector('.ch-pausebtn'); let game = null, showing = false, key = '';
  pause.addEventListener('click', () => act('pause')); const at = (n, x, y, more = '') => { n.style.cssText = `left:calc(var(--s)*${x.toFixed(1)});top:calc(var(--s)*${y.toFixed(1)});${more}`; };
  function place() {
    const up = LAY.upright, z = LAY.z, h = (T.W + T.wall) * z, L = (T.L + T.end) * z, w = (T.W + T.wall) * z, flip = up && game && game.mode === 'two'; setOn(node, 'is-flip', flip);
    if (up) { const bar = LAY.y - L; at(sides[0], LAY.x - w + 8, LAY.y + L + bar / 2, 'transform:translate(0,-50%)'); at(sides[1], flip ? LAY.x + w - 8 : LAY.x - w + 8, LAY.y - L - bar / 2, flip ? 'transform:translate(-100%,-50%) rotate(180deg)' : 'transform:translate(0,-50%)'); at(pause, LAY.x + w - 48, LAY.y + L + bar / 2); at(mid.parentNode, LAY.x + w - 100, LAY.y + L + bar / 2, 'transform:translate(-100%,-50%)'); }
    else { const y = (LAY.y - h) / 2 + 2; at(sides[0], LAY.x - L + 4, y, 'transform:translate(0,-50%)'); at(sides[1], LAY.x + L - 4, y, 'transform:translate(-100%,-50%)'); at(pause, LAY.x + 74, y); at(mid.parentNode, LAY.x + 26, y, 'transform:translate(-100%,-50%)'); }
    for (const p of [0, 1]) { const a = (p ? 1 : -1) * T.L * 0.5; at(hands[p], up ? LAY.x : LAY.x + a * z, up ? LAY.y - a * 1.76 * z : LAY.y + 250 * z, `transform:translate(-50%,-50%)${up && p && flip ? ' rotate(180deg)' : ''}`); }
  }
  function paintHands() { if (!game || !showing) return; const two = game.mode === 'two', k = handOf(0, two) + handOf(1, two); if (k === key) return; key = k; for (const p of [0, 1]) hands[p].innerHTML = p && !two ? '' : howTo(p, two); }
  function showHands(v) { showing = v; key = ''; for (const p of [0, 1]) setHidden(hands[p], !v || (p === 1 && game && game.mode !== 'two')); paintHands(); }
  return {
    node, place, hands() { key = ''; paintHands(); },
    setGame(g) { if (!g || g === game) return; game = g; const two = g.mode === 'two'; for (const p of [0, 1]) { sides[p].querySelector('.ch-pic').innerHTML = plungerSVG(g.friends[p], p); setText(sides[p].querySelector('b'), friendName(g.friends[p])); setText(sides[p].querySelector('small'), two ? `player ${p + 1}` : p ? 'the computer' : 'you'); setText(nums[p], '0'); } setText(mid, `First to ${g.goals}`); place(); showHands(true); },
    handle(evs) { for (const e of evs) { if (e.type === 'goal') setText(nums[e.p], String(e.score)); else if (e.type === 'go') showHands(false); } },
  };
}
