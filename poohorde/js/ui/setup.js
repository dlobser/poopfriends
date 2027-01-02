// Before a run: who goes. Every friend starts with a weapon of their own and is a little different. Two players choose at the same time with their own
// keys, or with a finger or the mouse in turn; they are never the same friend (each paints in their own colour).
import { ANIMALS, ANIMAL_IDS, WEAPONS } from '../core/catalog.js';
import { el, btn, num, coarse, onCoarse, padOn, cap, setText, setOn, setHidden } from './dom.js';
import { fillPics, setPic, picTag } from './art.js';

const COLS = 4;
/** the two ways to play (run.mode): the id, its name, what happens when you lose */
export const MODES = [['keep', 'Keep going', 'Lose, and play that wave again'], ['one', 'One life', 'The tough one. Lose, and start over']];
const card = (p) => `<div class="sk-friend pf-slab is-p${p}" data-card="${p}"><header></header><i class="sk-pic sk-friend-face"></i><h2></h2><div class="sk-start pf-slab sunk"><i class="sk-pic"></i><p><b></b><span></span></p></div><p class="sk-perk"></p></div>`;

export function createSetup(app, keys, go, input) {
  const node = el(`<section class="sk-screen sk-setup"><h1 class="pf-plate big"></h1>${card(0)}
    <div class="sk-setup-mid pf-slab"><div class="sk-pick">${ANIMAL_IDS.map((a) => `<button type="button" class="pf-btn" data-animal="${a}" aria-label="${ANIMALS[a].name}, ${ANIMALS[a].animal}">${picTag('face.' + a)}<b>${ANIMALS[a].name}</b><u>1</u><s>2</s></button>`).join('')}</div><p class="sk-line"></p></div>
    ${card(1)}<div class="sk-mode"><div class="pf-seg">${MODES.map(([id, name, say]) => `<button type="button" class="pf-btn" data-mode="${id}"><b>${name}</b><small>${say}</small></button>`).join('')}</div><span></span></div><div class="sk-foot">${btn('title', 'Back')}${btn('go', 'Make a mess!', 'pink lg')}</div></section>`);
  const q = (s) => node.querySelector(s), all = (s) => [...node.querySelectorAll(s)], modes = all('[data-mode]'), modeKey = q('.sk-mode>span'), cards = all('[data-card]'), animals = all('[data-animal]'), line = q('.sk-line');
  let mode = 'keep', two = false, pick = ['rabbit', 'cow'], turn = 0, ready = [false, false];
  const sound = (n) => { if (app.audio && app.audio.play) app.audio.play(n); };

  function paint() {
    setOn(node, 'is-duo', two); setText(q('h1'), two ? 'A friend each' : 'Who has to go?');
    for (const b of modes) setOn(b, 'on', b.dataset.mode === mode); const mk = coarse() ? '' : input.padFor(0) ? cap('X') : keys.cap(0, 'alt'); if (modeKey._h !== mk) { modeKey._h = mk; modeKey.innerHTML = mk; }
    const book = (app.save && (mode === 'keep' ? app.save.keep : app.save)) || {};
    for (const p of [0, 1]) {
      const A = ANIMALS[pick[p]], W = WEAPONS[A.start], c = cards[p], best = (book.byFriend || {})[pick[p]]; setHidden(c, !two && p === 1); if (!two && p) continue; setOn(c, 'is-ready', two && ready[p]); setOn(c, 'is-turn', two && coarse() && turn === p && !ready[p]);
      setText(c.querySelector('header'), two ? `Player ${p + 1}${ready[p] ? ' is ready' : ''}` : best && best.won ? `Won ${best.won === 1 ? 'once' : best.won + ' times'}` : best && num(best.wave) ? `Got to wave ${best.wave}` : ''); setPic(c.querySelector('.sk-friend-face'), 'face.' + pick[p]); setText(c.querySelector('h2'), A.name);
      setPic(c.querySelector('.sk-start .sk-pic'), 'w.' + A.start); setText(c.querySelector('.sk-start b'), W.name); setText(c.querySelector('.sk-start span'), W.up[0]); setText(c.querySelector('.sk-perk'), A.perkText);
    }
    for (const b of animals) { const one = b.dataset.animal === pick[0], dos = two && b.dataset.animal === pick[1]; setOn(b, 'is-one', one); setOn(b, 'is-two', dos); setOn(b, 'pink', one); setOn(b, 'teal', dos); }
    const h = !two ? '' : coarse() ? `<span class="is-p${turn}">Choosing: <b>player ${turn + 1}</b></span>` : [0, 1].map((p) => `<span class="is-p${p}"><b>Player ${p + 1}</b> ${input.padFor(p) ? `stick choose, ${cap('A')} ready` : padOn() ? `is next. To play: a second controller, or ${keys.walk(p)}` : `${keys.walk(p)} choose, ${keys.cap(p, 'big')} ready`}</span>`).join(''); if (line._h !== h) { line._h = h; line.innerHTML = h; } setHidden(line, !h);
  }
  function setMode(m) { mode = m; sound('click'); paint(); }
  function choose(p, a) { if (!ANIMALS[a]) return; if (two && a === pick[1 - p]) { pick[1 - p] = pick[p]; ready[1 - p] = false; } pick[p] = a; sound('click'); paint(); }
  function step(p, dx, dy) {
    if (two && ready[p]) return; const n = ANIMAL_IDS.length, rows = Math.ceil(n / COLS); let i = Math.max(0, ANIMAL_IDS.indexOf(pick[p]));
    for (let k = 0; k < 3; k++) { const c = (i % COLS + dx + COLS) % COLS, r = (Math.floor(i / COLS) + dy + rows) % rows; i = Math.min(n - 1, r * COLS + c); if (!two || ANIMAL_IDS[i] !== pick[1 - p]) break; if (dy) { dx = 1; dy = 0; } }
    pick[p] = ANIMAL_IDS[i]; sound('click'); paint();
  }
  node.addEventListener('click', (e) => {
    const m = e.target.closest('[data-mode]'); if (m) { setMode(m.dataset.mode); return; }
    const b = e.target.closest('[data-animal]'), c = two && e.target.closest('[data-card]');
    if (b) { if (two) { ready[turn] = false; choose(turn, b.dataset.animal); turn = 1 - turn; paint(); } else choose(0, b.dataset.animal); } else if (c) { turn = +c.dataset.card; ready[turn] = false; paint(); }
  });
  const again = () => { if (!node.hidden) paint(); }; keys.onChange(again); onCoarse(again);
  const self = {
    node, back: 'title', primary: 'go',
    enter(d) {
      const L = (app.save && app.save.last) || {}, f = Array.isArray(L.friends) ? L.friends : []; mode = L.mode === 'one' ? 'one' : 'keep'; if (d && d.mode) two = d.mode === 'two'; pick = [ANIMALS[f[0]] ? f[0] : 'rabbit', ANIMALS[L.friend2] ? L.friend2 : 'cow']; if (pick[0] === pick[1]) pick[1] = ANIMAL_IDS.find((a) => a !== pick[0]);
      turn = 0; ready = [false, false]; fillPics(node); paint();
    },
    get two() { return two; }, get choice() { return { mode, players: two ? pick.slice() : [pick[0]] }; },
    /** a key or a gamepad: 'left' | 'right' | 'up' | 'down' | 'big' | 'back' */
    press(p, what) {
      if (!two) p = 0; const D = { left: [-1, 0], right: [1, 0], up: [0, -1], down: [0, 1] }[what]; if (D) { step(p, ...D); return true; } if (what === 'back') { go('title'); return true; } if (what === 'alt') { setMode(mode === 'keep' ? 'one' : 'keep'); return true; } if (what !== 'big' && what !== 'start') return false;
      if (!two) { go('go'); return true; } ready[p] = !ready[p]; sound('click'); paint(); if (ready[0] && ready[1]) go('go'); return true;
    },
    /** a controller. B takes back "ready" before it leaves. One controller for two players chooses for the first and then for the second. */
    pad(p, what) {
      if (two && input.padN < 2 && ready[0] && what !== 'back') p = 1; if (two && what === 'back' && ready[p]) { ready[p] = false; sound('click'); paint(); return true; } return self.press(p, what);
    },
    key(e) { const k = keys.find(e.code); if (!k || ((k.act === 'big' || k.act === 'alt') && e.repeat)) return !!k; return self.press(k.set, k.act); },
  };
  return self;
}
