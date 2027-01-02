// Before a race: easy or hard, whose poop, how sharp the computer is (one player), how long a drain and which one. Everything is as it was last
// time, except that the drain is a new one: straight to GO is one press.
import { ANIMAL_IDS, ANIMALS, DIFFS, DIFF_IDS, SIZES, SIZE_IDS } from '../core/catalog.js';
import { el, btn, num, clamp, coarse, setText, setOn, setHidden, ICON } from './dom.js';
import { setPic, friendName } from './art.js';
import { menuKey } from './input.js';
import { keysPic } from './hud.js';

const SHARP = [['Dozy', 'scrapes along'], ['Awake', 'knows pipes'], ['Sharp', 'was born in one']];
const seg = (name, list) => `<div class="rb-seg pf-seg" role="group" aria-label="${name}">${list.join('')}</div>`;
const who = (p) => `<div class="rb-who pf-slab is-p${p}" data-who="${p}"><header class="pf-plate"></header><div class="rb-turn"><button type="button" class="pf-btn icon" data-turn="${p} -1" aria-label="The one before">${ICON.left}</button><i class="rb-pic"></i><button type="button" class="pf-btn icon" data-turn="${p} 1" aria-label="The next one">${ICON.right}</button></div><h2></h2><small></small></div>`;
const MAX = 99999, fresh = () => 1 + Math.floor(Math.random() * (MAX - 1));

export function createSetup(app) {
  const node = el(`<section class="rb-screen rb-setup"><h1 class="pf-plate big"></h1>
    <div class="rb-diffs">${DIFF_IDS.map((d) => `<button type="button" class="pf-item" data-diff="${d}"><b>${DIFFS[d].name}</b><span></span></button>`).join('')}</div>
    <div class="rb-whos">${who(0)}${who(1)}</div>
    <div class="rb-opts pf-slab"><div class="rb-opt rb-sharp"><h3>The computer is...</h3>${seg('The computer', SHARP.map(([a, b], i) => `<button type="button" class="pf-btn" data-cpu="${i + 1}">${a}<small>${b}</small></button>`))}</div>
      <div class="rb-opt"><h3>The drain</h3>${seg('Length of the drain', SIZE_IDS.map((z) => `<button type="button" class="pf-btn" data-size="${z}">${SIZES[z].name}<small>about ${SIZES[z].about} s</small></button>`))}</div>
      <div class="rb-opt rb-number"><label for="rbseed">Drain No.</label><input id="rbseed" type="text" inputmode="numeric" pattern="[0-9]*" maxlength="5" autocomplete="off" spellcheck="false" enterkeyhint="done" aria-label="The number of the drain">${btn('fresh', 'New', 'sky sm')}</div></div>
    <div class="pf-row rb-foot">${btn('title', 'Back')}${btn('go', 'Flush', 'pink lg')}</div></section>`);
  const q = (s) => node.querySelector(s), all = (s) => [...node.querySelectorAll(s)], cards = all('[data-who]'), box = q('#rbseed');
  let two = false, diff = 'easy', size = 'normal', cpu = 1, seed = 0, typed = false, pick = ['rabbit', 'penguin'];
  const sound = (n) => { if (app.audio && app.audio.play) app.audio.play(n); };

  function paint() {
    setText(q('h1'), two ? 'Two players' : 'One player'); setOn(node, 'is-two', two);
    for (const b of all('[data-diff]')) { const on = b.dataset.diff === diff; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); setText(b.querySelector('span'), two ? DIFFS[b.dataset.diff].pair : DIFFS[b.dataset.diff].say); }
    for (const b of all('[data-cpu]')) { const on = +b.dataset.cpu === cpu; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); }
    for (const b of all('[data-size]')) { const on = b.dataset.size === size; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); }
    setHidden(q('.rb-sharp'), two); setHidden(cards[1], !two); const pads = window.pfPad ? window.pfPad.connected : 0;
    for (const p of [0, 1]) {
      const c = cards[p], k = pads > p ? 'controller ' + (p + 1) : coarse() ? 'tap your own view' : keysPic(p) + (p ? 'right half' : 'left half'); setText(c.querySelector('header'), two ? `Player ${p + 1}` : 'Your poop'); setPic(c.querySelector('.rb-pic'), 'poo.' + pick[p]); setText(c.querySelector('h2'), friendName(pick[p]));
      const s = c.querySelector('small'), html = two ? k : ANIMALS[pick[p]].animal; if (s._t !== html) { s._t = html; s.innerHTML = html; }
    }
    if (document.activeElement !== box) box.value = seed;
  }
  function turn(p, d) { let i = ANIMAL_IDS.indexOf(pick[p]); const n = ANIMAL_IDS.length; do i = (i + d + n) % n; while (two && ANIMAL_IDS[i] === pick[1 - p]); pick[p] = ANIMAL_IDS[i]; sound(d < 0 ? 'left' : 'right'); paint(); }
  function take() { const v = clamp(parseInt(box.value.replace(/\D/g, ''), 10) || 0, 0, MAX); if (v) { typed ||= v !== seed; seed = v; } box.value = seed; }
  box.addEventListener('input', () => { const v = box.value.replace(/\D/g, ''); if (v !== box.value) box.value = v; });
  box.addEventListener('focus', () => box.select()); box.addEventListener('blur', take);
  box.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === 'Escape') { if (e.key === 'Escape') box.value = seed; box.blur(); e.preventDefault(); e.stopPropagation(); } });      // (main leaves the keys of a text box alone)
  node.addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return; const D = b.dataset;
    if (D.diff) diff = D.diff; else if (D.cpu) cpu = +D.cpu; else if (D.size) size = D.size; else if (D.turn) { const [p, d] = D.turn.split(' '); turn(+p, +d); return; } else if (D.act === 'fresh') { seed = fresh(); typed = false; box.blur(); box.value = seed; } else return; paint();
  });
  return {
    node, back: 'title', primary: 'go', repaint: paint,
    enter(d) {
      const L = (app.save && app.save.last) || {}; two = d && d.mode ? d.mode === 'two' : L.mode === 'two';
      diff = DIFFS[L.diff] ? L.diff : 'easy'; size = SIZES[L.size] ? L.size : 'normal'; cpu = clamp(num(L.cpu, 1) | 0, 1, 3); pick = [ANIMALS[L.friend] ? L.friend : 'rabbit', ANIMALS[L.friend2] ? L.friend2 : 'penguin']; if (pick[0] === pick[1]) pick[1] = ANIMAL_IDS.find((a) => a !== pick[0]);
      if (!typed || !seed) { seed = fresh(); typed = false; } paint();
    },
    leave() { box.blur(); },
    /** what to start */
    get choice() { take(); typed = false; return { mode: two ? 'two' : 'one', friends: two ? pick.slice() : [pick[0]], cpu, diff, size, seed }; },
    /** left and right (A D, the arrows, J L) turn each player's own poop */
    key(e) { const k = menuKey(e.code); if (!k) return false; if (!e.repeat) turn(two ? k[0] : 0, k[1]); return true; },
  };
}
