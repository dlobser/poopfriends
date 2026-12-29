// The HUD, laid out from stage.layout (sheet units; --s is one of them in CSS px): the names, each gut as a
// meter that says when it is full and which key spends it, whose keys are which at the start, one line of help on a floor, pause. (The lead is written on the stage's own tag: overlay.js.) update()
// runs every frame, compares with what it last wrote and touches the DOM only on a change. Nothing waits for an animation.
import { VIEW, RACE } from '../core/catalog.js';
import { el, num, clamp01, coarse, setText, setOn, setHidden, ICON } from './dom.js';
import { animalName } from './art.js';
import { caps, keyRow, thumb } from './screens.js';
import { PAD } from './keys.js';
import { createLessons } from './lessons.js';
import { createOverlay } from './overlay.js';

const CARD_BEATS = 5;          // beats after the start that the keys stay up, if nobody touches anything
export function createHud(app, act, keys, input, pads) {
  const node = el(`<div class="ru-hud" hidden>${[0, 1].map((p) => `<div class="ru-name pf-toast is-p${p}"><b></b></div><div class="ru-gut is-p${p}"><i></i><u></u></div><div class="ru-ready pf-toast pink is-p${p}" hidden></div><div class="ru-card pf-slab is-p${p}" hidden></div><p class="ru-hint pf-toast is-p${p}" hidden></p>`).join('')}
    <p class="ru-skip pf-toast" hidden></p><button type="button" tabindex="-1" class="pf-btn icon ru-pausebtn" data-act="pause" aria-label="Pause">${ICON.pause}</button></div>`);
  const all = (s) => [...node.querySelectorAll(s)], names = all('.ru-name'), guts = all('.ru-gut'), readys = all('.ru-ready'), cards = all('.ru-card'), hints = all('.ru-hint'), skip = node.querySelector('.ru-skip'), over = createOverlay(app);
  const pad = (p) => pads.on(p, game.mode === 'two'), hand = (p) => (pad(p) ? PAD : game.mode === 'two' ? p : num(input.set, 2)), k = (p, ...a) => caps(keys, hand(p), ...a), touch = () => coarse() && game.mode !== 'two' && !pad(0), other = (p) => animalName((game.friends || [])[1 - p]);
  const alone = () => game.mode === 'solo';      // a fun run: one name, one gut, and nothing about anybody else
  const words = {
    block: (p) => (touch() ? '<b>Swipe up or down</b> to go round it' : `${k(p, 'up', 'down')} go round it`), low: (p) => (touch() ? '<b>Tap</b> to jump it' : `${k(p, 'jump')} jumps it`), wall: (p) => `All three lanes. ${touch() ? '<b>Tap</b> to jump' : k(p, 'jump') + ' jump!'}`,
    poo: (p) => `From ${other(p)}, with love. Jump it or go round`, snack: () => 'Get in its lane and eat it. It fills your gut', full: (p) => `Your gut is full! ${touch() ? '<b>Swipe right</b>' : k(p, 'boost')} to blast off`,
    jet: () => 'Keep out of the spray', flyer: () => 'Change lane: it is flying', roller: () => 'It is coming up behind you!', lob: () => 'Incoming! Change lane',
    throw: (p) => `Throw one at them: ${touch() ? '<b>swipe left</b>' : k(p, 'drop')}`, beat: () => 'Do everything <b>on the beat</b>',
  };
  const lessons = createLessons(app, input, words);
  /** whose buttons are whose, at the start; again if somebody picks up a controller meanwhile */
  const cardLine = (p) => (touch() ? thumb(!alone()) : keyRow(keys, pad(p) ? PAD : game.mode === 'two' ? p : 2, !alone()));
  let game = {}, race = null, placed = '', busyT = 0, waitT = 0, targets = [null, null], cardOn = false, readyKey = '';
  node.addEventListener('click', (e) => { const b = e.target.closest('button[data-act]'); if (b) act(b.dataset.act); });

  const at = (n, x, y) => { n.style.left = `calc(var(--s) * ${x.toFixed(1)})`; n.style.top = `calc(var(--s) * ${y.toFixed(1)})`; };
  const people = () => (game.mode === 'two' ? [0, 1].filter((p) => !num(((game.players || [])[p] || {}).cpu)) : [0]);
  /** Put everything where the stage says, when it says something else than last time. */
  function place(L) {
    const key = L ? JSON.stringify([L.strips, L.names, L.guts, VIEW.w, VIEW.h, game.mode]) : ''; if (key === placed) return; placed = key; if (!L || !L.strips) return;
    for (const p of [0, 1]) {
      const S = L.strips[p]; if (!S) continue; const up = !!L.upright, n = (L.names || [])[p] || { x: S.x + 28, y: S.y + 34, align: 'left' }, G = (L.guts || [])[p] || { x: S.x + 28, y: S.y + 50, w: 220, h: 24 };
      at(names[p], n.x, n.y); names[p].dataset.align = n.align || 'left'; at(guts[p], G.x, G.y); guts[p].style.width = `calc(var(--s) * ${G.w})`; guts[p].style.height = `calc(var(--s) * ${G.h})`; at(readys[p], G.x, G.y + G.h + 10);
      if (up) at(cards[p], S.x + S.w / 2, S.y + S.h - (p ? 60 : 96)); else at(cards[p], S.x + S.w * 0.7, S.y + S.h * 0.34);
      at(hints[p], S.x + S.w * (up ? 0.5 : 0.77), S.y + S.h - (up ? 30 : 8)); if (alone() && !up) at(hints[p], S.x + S.w / 2, S.y + S.h - 20); hints[p].style.maxWidth = `calc(var(--s) * ${up ? S.w - 60 : S.w * 0.43})`;          // (lying down: beside the tag with the lead, which hangs in the middle)
    }
  }
  function begin(r) {
    race = r; busyT = waitT = 0; targets = [null, null]; readyKey = ''; input.fresh(); lessons.begin(people()); const two = game.mode === 'two', f = game.friends || []; cardOn = true; setOn(node, 'is-solo', alone());
    for (const p of [0, 1]) { const mine = people().includes(p), gone = alone() && p === 1; setHidden(names[p], gone); setHidden(guts[p], gone); setText(names[p].firstChild, gone ? '' : animalName(f[p])); setHidden(hints[p], true); cards[p].innerHTML = !mine ? '' : `<b>${two ? `Player ${p + 1}: ${animalName(f[p])}` : 'You'}</b><p class="ru-keyline">${cardLine(p)}</p>`; setHidden(cards[p], !mine); }
  }

  function update(r, stage, dt) {
    if (r !== race) begin(r); const st = r.state || {}, busy = !!(stage && stage.state && stage.state.busy), mine = people(), done = busy || st.phase === 'over'; place(stage && stage.layout); dt = Math.max(0, num(dt));
    const rk = `${hand(0)}${hand(1)}${touch()}${game.mode}`;
    for (const p of [0, 1]) {
      const q = (r.runners || [])[p] || {}, g = clamp01(num(q.gut)), f = g.toFixed(2), full = g >= 1 && !done && !q.finished;
      if (guts[p]._f !== f) { guts[p]._f = f; guts[p].firstElementChild.style.transform = `scaleX(${f})`; } setOn(guts[p], 'is-full', g >= 1); setOn(guts[p], 'is-half', g >= RACE.dropCost && !alone());
      if (mine.includes(p)) { if (readyKey !== rk) readys[p].innerHTML = `<b>Full!</b> ${touch() ? 'Swipe right' : k(p, 'boost')} blast off`; setHidden(readys[p], !full); } else setHidden(readys[p], true);
    }
    if (readyKey && readyKey !== rk && cardOn) for (const p of mine) cards[p].querySelector('.ru-keyline').innerHTML = cardLine(p);
    readyKey = rk;
    // the keys: through the count-in, and until everybody who plays has done something
    if (cardOn && (num(r.beat) > CARD_BEATS || done)) cardOn = false; for (const p of mine) setHidden(cards[p], !cardOn || (st.phase === 'run' && Object.keys(input.did[p]).length > 0));
    for (const p of [0, 1]) {
      const l = done || !mine.includes(p) || !cards[p].hidden ? null : lessons.line(p, r, dt); targets[p] = l && l.thing; if (l && hints[p]._h !== l.html) { hints[p]._h = l.html; hints[p].innerHTML = l.html; hints[p].style.animation = 'none'; void hints[p].offsetWidth; hints[p].style.animation = ''; } setHidden(hints[p], !l);
    }
    busyT = busy ? busyT + dt : 0; waitT = app.audio && app.audio.waiting ? waitT + dt : 0; const say = waitT > 0.4 ? 'The band is tuning up...' : busyT > 1.4 ? (pads.using ? 'Any button skips' : coarse() ? 'Tap to skip' : 'Any key skips') : ''; if (say) setText(skip, say); setHidden(skip, !say);
  }
  return {
    node, update,
    setGame(g) { const a = g || {}; if (a !== game) { game = a; race = null; placed = ''; } },
    forget() { race = null; game = {}; placed = ''; },
    overlay(g, r, stage) { over.draw(g, r, stage, targets, people()); },
    replace() { placed = ''; },
  };
}
