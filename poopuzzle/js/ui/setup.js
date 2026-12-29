// Before a match: pick a friend and see what their attack does. One player also sees the ladder and who is next on it; two pick one each,
// with the mouse in turn or with their own keys.
import { ANIMALS, ANIMAL_IDS, MATCH } from '../core/catalog.js';
import { el, btn, num, cap, coarse, setText, setOn, setHidden } from './dom.js';
import { fillPics, setPic, animalName, picTag } from './art.js';
import { padCount, onPads } from './pads.js';

const COLS = 4, SHARP = ['', 'takes it easy', 'knows a thing or two', 'means it'];
const card = (p) => `<div class="bu-friend pf-slab is-p${p}" data-card="${p}"><header class="pf-plate"></header><i class="bu-pic"></i><h2></h2><h3></h3><div class="bu-attack pf-slab sunk"><i class="bu-pic"></i><p><b></b><span></span></p></div></div>`;

export function createSetup(app, keys, go) {
  const node = el(`<section class="bu-screen bu-setup"><h1 class="pf-plate big"></h1>
    ${card(0)}
    <div class="bu-setup-mid pf-slab"><div class="bu-pick">${ANIMAL_IDS.map((a) => `<button type="button" class="pf-item" data-animal="${a}" aria-label="${ANIMALS[a].name}, ${ANIMALS[a].animal}">${picTag('face.' + a)}<b>${ANIMALS[a].name}</b><u>1</u><s>2</s></button>`).join('')}</div><p class="bu-line"></p></div>
    ${card(1)}
    <div class="bu-ladder pf-slab teal"><h3></h3><ol></ol></div>
    <div class="pf-row bu-foot">${btn('title', 'Back')}${btn('fight', 'Play', 'pink lg')}</div></section>`);
  const q = (s) => node.querySelector(s), cards = [0, 1].map((p) => node.querySelector(`[data-card="${p}"]`)), grid = q('.bu-pick'), list = q('.bu-ladder ol'), fight = q('[data-act=fight]');
  let two = false, pick = ['rabbit', 'cow'], turn = 0, ready = [false, false], rung = 0;
  const ladder = () => (app.ladderOf ? app.ladderOf(pick[0]) : MATCH.ladder.map((f, i) => ({ friend: f, cpu: MATCH.ladderCpu[i] })).filter((o) => o.friend !== pick[0]));
  const beaten = () => num(app.save && app.save.ladder && app.save.ladder[pick[0]]), sound = (n, o) => { if (app.audio && app.audio.play) app.audio.play(n, o); };

  function paint() {
    node.classList.toggle('is-two', two); setText(q('h1'), two ? 'Pick a friend each' : 'Pick a friend');
    for (const p of [0, 1]) {
      const a = pick[p], A = ANIMALS[a] || ANIMALS.rabbit, c = cards[p], pics = c.querySelectorAll('.bu-pic'); setHidden(c, !two && p === 1); setOn(c, 'is-ready', two && ready[p]);
      setText(c.querySelector('header'), two ? (ready[p] ? `Player ${p + 1} is ready` : `Player ${p + 1}`) : ''); setPic(pics[0], 'face.' + a); setText(c.querySelector('h2'), A.name); setText(c.querySelector('h3'), A.title);
      setPic(pics[1], 'attack.' + a); setText(c.querySelector('.bu-attack b'), A.attackName); setText(c.querySelector('.bu-attack span'), A.text);
    }
    for (const b of grid.children) { setOn(b, 'is-one', b.dataset.animal === pick[0]); setOn(b, 'on', !two && b.dataset.animal === pick[0]); setOn(b, 'is-two', two && b.dataset.animal === pick[1]); }
    const k = (p, a) => cap(keys.of(p, a)), line = q('.bu-setup-mid .bu-line');
    // one controller for two: it picks for player 1, and once they are ready for player 2 as well, who may also use their keys
    const pads = padCount(), lone = pads === 1, hand = (p) => (pads > p ? (lone && ready[0] ? `${cap('B')} change` : `${cap('Stick')} choose, ${cap('A')} ready`) : `${lone && ready[0] ? `${cap('Stick')}${cap('A')} or ` : ''}${k(p, 'left')}${k(p, 'right')}${k(p, 'drop')}${k(p, 'down')} choose, ${k(p, 'cw')} ready`);
    line.innerHTML = two ? [0, 1].map((p) => `<span class="is-p${p}"><b>Player ${p + 1}</b> ${hand(p)}</span>`).join('') : '';
    setHidden(line, !two || (coarse() && !pads)); setHidden(q('.bu-ladder'), two);
    if (!two) {
      const L = ladder(), n = beaten(), done = n >= L.length; rung = Math.min(rung, L.length - 1);
      setText(q('.bu-ladder h3'), done ? 'You have beaten them all. Pick anybody' : n ? `${n} of ${L.length} beaten` : `${L.length} friends to beat`);
      list.innerHTML = L.map((o, i) => `<li class="${i < n ? 'is-beaten' : i === n ? 'is-next' : 'is-later'}"><button type="button" class="pf-item ${i === rung ? 'on' : i > n ? 'locked' : ''}" data-rung="${i}" ${i > n ? 'disabled' : ''} aria-label="${animalName(o.friend)}">${picTag('face.' + o.friend)}<b>${animalName(o.friend)}</b></button></li>`).join(''); fillPics(list);
      const o = L[rung] || {}, A = ANIMALS[o.friend] || {}; fight.innerHTML = `Play ${A.name || ''}<small>${A.attackName || ''}. ${A.name || ''} ${SHARP[o.cpu] || ''}</small>`;
    } else fight.innerHTML = 'Play';
  }
  function choose(p, a) { if (!ANIMALS[a]) return; pick[p] = a; if (!two) rung = Math.min(beaten(), ladder().length - 1); sound('yum', { step: ANIMAL_IDS.indexOf(a) }); paint(); }
  function move(p, dx, dy) { if (ready[p]) return; const n = ANIMAL_IDS.length, i = Math.max(0, ANIMAL_IDS.indexOf(pick[p])), rows = Math.ceil(n / COLS), c = (i % COLS + dx + COLS) % COLS, r = (Math.floor(i / COLS) + dy + rows) % rows; choose(p, ANIMAL_IDS[Math.min(n - 1, r * COLS + c)]); }
  node.addEventListener('click', (e) => {
    const b = e.target.closest('[data-animal]'), r = e.target.closest('[data-rung]'), c = two && e.target.closest('[data-card]');
    if (b) { if (two) { ready[turn] = false; choose(turn, b.dataset.animal); turn = 1 - turn; } else choose(0, b.dataset.animal); }
    else if (r && !r.disabled) { rung = +r.dataset.rung; sound('move'); paint(); } else if (c) { turn = +c.dataset.card; ready[turn] = false; paint(); }
  });
  keys.onChange(() => { if (!node.hidden) paint(); }); onPads(() => { if (!node.hidden) paint(); });
  const setReady = (p, v) => { ready[p] = v; sound(v ? 'lock' : 'move'); paint(); if (ready[0] && ready[1]) go('fight'); };
  return {
    node, back: 'title', primary: 'fight',
    enter(d) { const s = (app.save && app.save.last) || {}; if (d && d.mode) two = d.mode === 'two'; pick = [ANIMALS[s.friend] ? s.friend : 'rabbit', ANIMALS[s.friend2] ? s.friend2 : 'cow']; turn = 0; ready = [false, false]; rung = Math.min(beaten(), ladder().length - 1); fillPics(node); paint(); },
    get two() { return two; },
    /** controller k, while two pick: 'left' | 'right' | 'up' | 'down' | 'ready' | 'back' */
    pad(k, what) {
      const lone = padCount() === 1, p = lone ? (ready[0] ? 1 : 0) : k, D = { left: [-1, 0], right: [1, 0], up: [0, -1], down: [0, 1] }[what]; if (p > 1) return;
      if (D) move(p, ...D); else if (what === 'ready') { if (!ready[p]) setReady(p, true); }
      else if (what === 'back') { const q = lone ? 0 : p; if (ready[q]) setReady(q, false); else go('title'); }
    },
    /** what to start */
    get choice() { return two ? { mode: 'two', friends: pick.slice() } : { mode: 'one', friends: [pick[0]], rung }; },
    key(e) {
      const k = keys.find(e.code); if (!k) return false; const p = two ? k.set : 0; if (p > 1) return false;
      const D = { left: [-1, 0], right: [1, 0], drop: [0, -1], down: [0, 1] }, arrow = { ArrowUp: [0, -1] }[e.code];
      if (!two && e.code === 'Space') return false; if (!two && arrow) { move(0, ...arrow); return true; }
      if (D[k.act]) move(p, ...D[k.act]); else if (!e.repeat) { if (!two) { go('fight'); return true; } setReady(p, k.act === 'cw' && !ready[p]); }
      return true;
    },
  };
}
