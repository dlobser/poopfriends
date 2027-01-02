// The break: what the wave came to, then the cards. Each player has their own row on their own side and chooses with their own keys, both at once; a mouse
// or a finger may take any card. Nothing is taken by accident: a key that was already down counts for nothing until it has been let go, for a moment
// after the cards are dealt nobody is listened to, and somebody still hammering the Big One has to stop for a moment first.
import { WAVES, ROOMS, BOSSES, GROW } from '../core/catalog.js';
import { el, btn, cap, num, clamp01, coarse, onCoarse, esc, safely, setText, setOn, setHidden, ICON } from './dom.js';
import { fillPics, picTag, setPic, animalName } from './art.js';
import { paintHolds } from './holds.js';

const TALLY = 700, WAIT = 500, NEXT = 320, HAMMER = 350;          // ms: the tally alone; then nobody is listened to; after the next deal; after a press that came too soon
const now = () => performance.now();

export function createBreak(app, keys, input) {
  const side = (p) => `<div class="sk-side is-p${p}" data-side="${p}"><header>${picTag('')}<div><b class="sk-side-name"><span></span><small></small></b><div class="sk-hp"><i></i><b></b></div></div><span class="sk-left"></span></header>
      <div class="sk-cards"></div><p class="sk-done" hidden></p>
      <div class="sk-tray"><div class="sk-holds"></div><div class="sk-tray-btns"><button type="button" class="pf-btn sk-mini-btn" data-roll="${p}">${picTag('reroll')}<span></span></button><button type="button" class="pf-btn sk-mini-btn" data-skip="${p}">${picTag('skip')}<span></span></button></div></div></div>`;
  const node = el(`<section class="sk-screen sk-break pf-table veil"><header class="sk-tally"><h1 class="pf-plate big"></h1><div class="sk-chips"></div><p class="sk-next"></p></header><div class="sk-sides">${side(0)}${side(1)}</div><p class="sk-keys"></p>
    <button type="button" class="pf-btn icon sk-breakmenu" data-act="pause" aria-label="Menu">${ICON.pause}</button></section>`);
  const q = (s) => node.querySelector(s), S = [...node.querySelectorAll('[data-side]')].map((n) => { const f = (s) => n.querySelector(s); return { n, face: f('header .sk-pic'), name: f('.sk-side-name'), hp: f('.sk-hp'), left: f('.sk-left'), cards: f('.sk-cards'), done: f('.sk-done'), tray: f('.sk-tray-btns'), holds: f('.sk-holds'), roll: f('[data-roll]'), skip: f('[data-skip]'), sel: 0, until: 0, deal: null, count: 0 }; });
  let two = false, dealt = false, over = 0, timer = 0, which = null;
  const run = () => app.run, state = () => (run() && run().state) || {}, pick = (p) => { const k = (state().picks || [])[p]; return k && num(k.left) > 0 && Array.isArray(k.cards) && k.cards.length ? k : null; };
  const sound = (n) => { if (app.audio && app.audio.play) safely(() => app.audio.play(n)); }, upright = () => !!(app.view && app.view.upright);
  const heal = (p) => Math.max(0, Math.min(GROW.skipHeal, Math.round(num(p && p.hpMax) - num(p && p.hp)))), listening = (p) => dealt && now() >= S[p].until;

  function cardHTML(c, i, digits) {
    const w = c.kind === 'weapon', lvl = num(c.level, 1), tag = c.isNew ? '<em class="sk-tag is-new">NEW</em>' : `<em class="sk-tag">${w ? `Level ${lvl}` : `Number ${lvl}`}</em>`, name = c.name || c.id;
    return `<button type="button" class="pf-btn sk-card is-${w ? 'weapon' : 'food'}${c.rare ? ' is-rare yel' : w ? '' : ' mint'}" data-card="${i}">${picTag((w ? 'w.' : 'f.') + c.id)}<span class="sk-card-say"><b>${esc(name)}</b>${tag}<span>${esc(c.text || '')}</span></span>${w ? `<span class="sk-pips">${[1, 2, 3, 4, 5].map((n) => `<i class="${n < lvl ? 'is-on' : n === lvl ? 'is-now' : ''}"></i>`).join('')}</span>` : ''}${digits ? `<kbd class="pf-key">${i + 1}</kbd>` : ''}</button>`;
  }
  function paintSide(p) {
    const s = S[p], P = run() && run().players && run().players[p]; setHidden(s.n, !P); if (!P) return; const k = pick(p), sig = k ? `${k.left}|${k.rerolls}|${k.cards.map((c) => c.kind + c.id + c.level).join()}` : 'none';
    setPic(s.face, 'face.' + P.friend); setText(s.name.firstElementChild, animalName(P.friend)); setText(s.name.lastElementChild, two ? ` player ${p + 1}` : '');
    const f = clamp01(num(P.hp) / Math.max(1, num(P.hpMax, 100))).toFixed(3); if (s.hp._f !== f) { s.hp._f = f; s.hp.firstElementChild.style.transform = `scaleX(${f})`; } setText(s.hp.lastElementChild, `${Math.round(num(P.hp))} / ${Math.round(num(P.hpMax, 100))}`);
    paintHolds(s.holds, P);
    if (s.deal !== sig) {
      if (s.deal !== null) s.until = Math.max(s.until, now() + NEXT); s.deal = sig; s.sel = 0; setHidden(s.cards, !k); setHidden(s.tray, !k); setHidden(s.done, !!k); setText(s.left, k ? (k.left > 1 ? `${k.left} to choose` : 'Choose one') : 'Done');
      if (k) { s.count = k.cards.length; s.cards.dataset.n = s.count; s.cards.innerHTML = k.cards.map((c, i) => cardHTML(c, i, !two)).join(''); fillPics(s.cards); const r = num(k.rerolls); setText(s.roll.lastElementChild, r ? `Deal again (${r})` : 'No more deals'); s.roll.disabled = !r; const h = heal(P); setText(s.skip.lastElementChild, h ? `None: +${h} health` : 'None'); }
      else { const o = 1 - p; setText(s.done, two && pick(o) ? `Waiting for ${animalName(run().players[o].friend)}...` : 'Here they come!'); }
    } else if (!k) setText(s.done, two && pick(1 - p) ? `Waiting for ${animalName(run().players[1 - p].friend)}...` : 'Here they come!');
    mark(p);
  }
  /** the ring round what the keys are on: the cards, then "deal again", then "none" */
  function mark(p) { const s = S[p], show = !coarse(); [...s.cards.children].forEach((c, i) => setOn(c, 'is-sel', show && i === s.sel)); setOn(s.roll, 'is-sel', show && s.sel === s.count); setOn(s.skip, 'is-sel', show && s.sel === s.count + 1); }
  function paint() { if (node.hidden || !run()) return; paintSide(0); paintSide(1); }

  function reveal() { clearTimeout(timer); if (dealt) return; dealt = true; setOn(node, 'is-dealt', true); for (const s of S) s.until = now() + WAIT; paint(); }
  function take(p, i) { const k = pick(p); if (!k || !k.cards[i]) return; sound('click'); S[p].until = now() + NEXT; if (app.pick) app.pick(p, i); paint(); }
  function roll(p) { const k = pick(p); if (!k || !num(k.rerolls)) return; sound('click'); if (app.reroll) app.reroll(p); paint(); }
  function skip(p) { if (!pick(p)) return; sound('click'); S[p].until = now() + NEXT; if (app.skip) app.skip(p); paint(); }

  function head() {
    const r = run(), st = state(), T = st.tally || {}, w = num(r && r.wave) | 0, W = WAVES[w] || WAVES[0], N = WAVES[w + 1]; setText(q('h1'), W.boss ? `${BOSSES[W.boss].name} is beaten!` : `Wave ${w + 1} survived!`);
    const chip = (icon, big, small) => `<span class="sk-chip">${picTag(icon)}<b>${big}</b><small>${small}</small></span>`, lv = num(T.levels) | 0;
    q('.sk-chips').innerHTML = chip('big', num(T.kills) | 0, 'cleaners') + chip('poo', Math.round(clamp01(num(T.covered)) * 100) + '%', 'of the floor') + chip('corn', '+' + (num(T.bonus) | 0), 'corn for it') + (lv ? chip('flag', '+' + lv, lv === 1 ? 'extra pick' : 'extra picks') : ''); fillPics(node);
    q('.sk-next').innerHTML = N ? `Next: ${N.boss ? `<b>${BOSSES[N.boss].name}</b>` : `wave ${w + 2}`}${N.room !== W.room ? `, in <b>${ROOMS[N.room].name}</b>. A clean floor!` : N.boss ? '' : ` of ${WAVES.length}`}` : '';
  }
  function legend() {
    const how = (p) => (input.padFor(p) ? `<b>Stick</b> choose ${cap('A')} take ${cap('X')} deal again` : `${keys.cap(p, 'left')}${keys.cap(p, 'right')} choose ${keys.cap(p, 'big')} take ${keys.cap(p, 'alt')} deal again`), n = num(app.save && app.save.seen && app.save.seen.cards), first = n <= 2 ? '<b>What you take is yours for the whole run.</b> ' : '';
    q('.sk-keys').innerHTML = first + (coarse() ? 'Tap a card to take it' : two ? [0, 1].map((p) => `<span class="is-p${p}">${how(p)}</span>`).join('') : `<span>${how(0)}</span>`);
  }
  node.addEventListener('click', (e) => {
    const c = e.target.closest('[data-card]'), a = e.target.closest('[data-roll]'), b = e.target.closest('[data-skip]'); if (!c && !a && !b) return; const p = +e.target.closest('[data-side]').dataset.side; if (!listening(p)) return;
    if (c) take(p, +c.dataset.card); else if (a) roll(p); else skip(p);
  });
  const again = () => { if (!node.hidden) { legend(); mark(0); mark(1); } };      // (never rebuild the cards here: this may be the very tap that takes one)
  keys.onChange(again); onCoarse(again);

  const self = {
    node, back: 'pause',
    /** d: main's { players, two, state }. Coming back from the pause to the same break finds it as it was. */
    enter(d) {
      const r = run(), id = r ? r.seed + ':' + r.wave : '', same = which && which[0] === r && which[1] === id; two = !!(r && r.players && r.players.length > 1) || !!(d && d.two); setOn(node, 'is-duo', two); legend();
      if (!same) { which = [r, id]; dealt = false; setOn(node, 'is-dealt', false); for (const s of S) { s.deal = null; s.sel = 0; s.until = Infinity; s.holds._had = s.holds._sig = undefined; } head(); clearTimeout(timer); timer = setTimeout(reveal, TALLY); const seen = app.save && (app.save.seen ||= {}); if (seen) seen.cards = num(seen.cards) + 1; }
      else for (const s of S) s.until = now() + NEXT;
      paint();
    },
    paint, forget() { which = null; clearTimeout(timer); },
    /** a fresh press of a key, or of a gamepad */
    press(p, what) {
      if (!two) p = 0; if (what === 'back' || what === 'start') return false; const s = S[p], k = pick(p); if (!s || !k) return true;
      if (!listening(p)) { if ((what === 'big' || what === 'alt') && dealt) s.until = Math.max(s.until, now() + HAMMER); return true; }
      const n = s.count, cols = upright() ? 1 : two && n > 3 ? 2 : n, dx = what === 'left' ? -1 : what === 'right' ? 1 : 0, dy = what === 'up' ? -1 : what === 'down' ? 1 : 0;
      if (what === 'big') { if (s.sel < n) take(p, s.sel); else if (s.sel === n) roll(p); else skip(p); return true; } if (what === 'alt') { roll(p); return true; }
      if (s.sel >= n) { if (dx) s.sel = s.sel === n ? n + 1 : num(k.rerolls) ? n : n + 1; else if (dy < 0) s.sel = n - 1; } else if (dx) s.sel = (s.sel + dx + n) % n; else if (dy) { const t = s.sel + dy * cols; s.sel = t >= n ? (num(k.rerolls) ? n : n + 1) : Math.max(t, cols === 1 ? 0 : t < 0 ? s.sel : t); }
      sound('tick'); mark(p); return true;
    },
    /** a controller. If there is only one for two players it chooses for the second when the first is done, but not in the same breath. */
    pad(p, what) {
      if (!two || input.padN > 1 || what === 'back' || what === 'start') return self.press(p, what);
      if (pick(0) || !pick(1)) { self.press(0, what); if (!pick(0)) over = now() + 1000; return true; }
      if (now() < over) { over = Math.max(over, now() + HAMMER); return true; } return self.press(1, what);
    },
    key(e) {
      const d = /^(?:Digit|Numpad)([1-4])$/.exec(e.code); if (d && !two) { if (!e.repeat) { if (listening(0)) take(0, d[1] - 1); } return true; }
      const k = keys.find(e.code); if (!k) return e.code === 'Space' || e.code === 'Enter'; if (e.repeat) return true; return self.press(two ? k.set : 0, k.act) || true;
    },
    /** tests: how long until player p is listened to (ms) */
    wait: (p = 0) => Math.max(0, S[p].until - now()),
  };
  return self;
}
