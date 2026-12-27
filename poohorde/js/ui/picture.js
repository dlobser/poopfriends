// The point of the game as a picture: somebody walks, it trails out behind them, and the cleaning cupboard comes after them. For the title and the result.
import { ANIMALS } from '../core/catalog.js';
import { el, rgb } from './dom.js';
import { fillPics, picTag, foeAt, FOES } from './art.js';

const INK = '#2a1026';
/** what they are sitting in: it also hides where the portrait ends */
const heap = (f, i) => { const c = ((ANIMALS[f] || {}).poo || {}).color || [104, 62, 34], d = 'M14 44q-10-20 18-24 10-16 34-10 14-12 40-6 30-12 48 4 26-4 32 12 22 4 10 24-14 18-90 18T14 44z'; return `<svg class="sk-scene-pile is-${i}" viewBox="0 0 200 72" aria-hidden="true"><path d="${d}" fill="${rgb(c, 0.55)}" transform="translate(0 7)"/><path d="${d}" fill="${rgb(c, 1.12)}"/><path d="M40 28q14-10 32-7M112 20q22-6 42 6" stroke="${rgb(c, 1.9)}" stroke-width="4" stroke-linecap="round" fill="none" opacity=".7"/></svg>`; };
/** how: 'run' (all well) | 'won' (the cleaners lie about in it) | 'lost' (they have cleaned up) ; friends: one or two */
export function picture(friends, how = 'run') {
  const c = ((ANIMALS[friends[0]] || {}).poo || {}).color || [104, 62, 34], d = ((ANIMALS[friends[1]] || {}).poo || {}).color || c, lost = how === 'lost', won = how === 'won';
  const trail = (k, col, y = 0) => `<path d="M392 ${268 + y}q-46 34-128 26-92-10-112 36-14 34-120 30" stroke="${rgb(col, k)}" stroke-linecap="round" fill="none"`;
  const blob = (x, y, r, col) => `<ellipse cx="${x}" cy="${y + 3}" rx="${r}" ry="${r * 0.55}" fill="${rgb(col, 0.6)}"/><ellipse cx="${x}" cy="${y}" rx="${r}" ry="${r * 0.55}" fill="${rgb(col, 1.1)}"/><ellipse cx="${x - r * 0.3}" cy="${y - r * 0.2}" rx="${r * 0.35}" ry="${r * 0.12}" fill="${rgb(col, 1.9)}" opacity=".6"/>`;
  const mess = lost ? `${blob(70, 360, 16, c)}<path d="M120 300q90-26 180 6M150 340q80-14 150 2" stroke="#fff" stroke-width="7" stroke-linecap="round" opacity=".7" fill="none"/>`
    : `${trail(0.6, c, 5)} stroke-width="52"/>${trail(1.1, c)} stroke-width="44"/>${trail(1.8, c, -9)} stroke-width="5" opacity=".5" stroke-dasharray="60 34 22 50"/>${[[300, 340, 24], [214, 368, 18], [92, 300, 20], [420, 340, 17]].map(([x, y, r]) => blob(x, y, r, friends[1] ? d : c)).join('')}`;
  const tip = (id, x, y, s, a) => `<g transform="rotate(${a} ${x + s / 2} ${y + s / 2})"><ellipse cx="${x + s / 2}" cy="${y + s * 0.92}" rx="${s * 0.42}" ry="${s * 0.1}" fill="${INK}" opacity="${a ? 0 : 0.25}"/>${foeAt(id, x, y, s)}</g>`;
  const foes = won ? tip(FOES[0], 40, 214, 88, 158) + tip(FOES[1], 170, 266, 84, 84) + tip(FOES[2], 396, 300, 92, -150) : lost ? tip(FOES[2], 26, 196, 120, 0) + tip(FOES[0], 332, 284, 108, 0) + tip(FOES[1], 372, 172, 92, 0) : tip(FOES[1], 86, 178, 72, 0) + tip(FOES[0], 14, 238, 92, 0) + tip(FOES[2], 104, 292, 108, 0);
  const node = el(`<div class="sk-scene is-${how}${friends[1] ? ' is-pair' : ''}"><svg viewBox="0 0 500 420" aria-hidden="true"><path d="M250 96C420 96 492 176 490 262S400 408 250 408 6 350 10 258 90 96 250 96z" fill="#e9c9c6"/><path d="M250 96C420 96 492 176 490 262S400 408 250 408 6 350 10 258 90 96 250 96z" fill="none" stroke="#f7eee2" stroke-width="10"/><g stroke="#8fb7b2" stroke-width="4" opacity=".7"><path d="M22 200H478M12 280H488M50 350H452M150 108 96 392M250 98V406M350 108l54 284"/></g>${mess}${foes}</svg>
    ${friends.map((f, i) => `<i class="sk-scene-friend is-${i}">${picTag('face.' + f)}</i>${heap(f, i)}`).join('')}</div>`);
  fillPics(node); return node;
}
