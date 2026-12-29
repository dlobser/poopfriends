// The HUD, laid out from stage.layout (sheet units; --s is one of them in CSS px): names and scores by the portrait boxes, what is in each
// tank, whose keys are which at the start of a match, one line under each well about what to do, pause. update() runs every frame,
// compares with what it last wrote and touches the DOM only on a change. Nothing waits for an animation.
import { BOARD, VIEW } from '../core/catalog.js';
import { el, num, coarse, cap, setText, setOn, setHidden, ICON } from './dom.js';
import { animalName } from './art.js';
import { keyRow, THUMB } from './screens.js';
import { hasPad, onPads, PAD_CAP, PAD_ROW } from './pads.js';
import { createLessons } from './lessons.js';
import { createOverlay } from './overlay.js';

const CARD_TIME = 5;          // how long the keys stay up once the pairs fall, if nobody touches anything
export function createHud(app, act, keys, input) {
  const node = el(`<div class="bu-hud" hidden>${[0, 1].map((p) => `<div class="bu-name pf-toast is-p${p}"><b></b></div><div class="bu-score pf-num is-p${p}"></div><div class="bu-tank is-p${p}" hidden><b></b></div><div class="bu-card pf-slab is-p${p}" hidden></div><p class="bu-hint pf-toast is-p${p}" hidden></p>`).join('')}
    <p class="bu-skip pf-toast" hidden></p><button type="button" tabindex="-1" class="pf-btn icon bu-pausebtn" data-act="pause" aria-label="Pause">${ICON.pause}</button></div>`);
  const all = (s) => [...node.querySelectorAll(s)], names = all('.bu-name'), scores = all('.bu-score'), tanks = all('.bu-tank'), cards = all('.bu-card'), hints = all('.bu-hint'), skip = node.querySelector('.bu-skip'), over = createOverlay(app);
  const hand = (p) => (game.mode === 'two' ? p : num(input.set, 2)), k = (p, a) => cap(keys.of(hand(p), a)), touch = () => coarse() && game.mode !== 'two', pad = (p) => hasPad(p, game.mode === 'two');
  const words = { move: (p) => (pad(p) ? `${PAD_CAP.move} moves it` : touch() ? '<b>Drag</b> sideways to move it' : `${k(p, 'left')}${k(p, 'right')} move it`), turn: (p) => (pad(p) ? `${PAD_CAP.cw} turns it` : touch() ? '<b>Tap</b> to turn it' : `${k(p, 'cw')} turns it`), drop: (p) => (pad(p) ? `${PAD_CAP.drop} drops it` : touch() ? '<b>Flick down</b> to drop it' : `${k(p, 'drop')} drops it`) };
  const lessons = createLessons(app, input, words);
  let game = {}, match = null, placed = '', cardT = 0, busyT = 0, targets = [null, null];
  node.addEventListener('click', (e) => { const b = e.target.closest('button[data-act]'); if (b) act(b.dataset.act); });

  const at = (n, x, y, align) => { if (align) n.dataset.align = align;  n.style.left = `calc(var(--s) * ${x.toFixed(1)})`; n.style.top = `calc(var(--s) * ${y.toFixed(1)})`; };
  const people = () => (game.players || []).map((q, p) => p).filter((p) => p === 0 || game.mode === 'two' && !num((game.players[p] || {}).cpu));
  /** Put everything where the stage says, when it says something else than last time. */
  function place(L) {
    const key = L ? JSON.stringify([L.wells, L.names, L.tanks, VIEW.w, VIEW.h]) : ''; if (key === placed) return; placed = key; if (!L || !L.wells) return;
    for (const p of [0, 1]) {
      const w = L.wells[p]; if (!w) continue; const up = !!L.upright, m = (L.names || [])[p], t = (L.tanks || [])[p], big = !up || p === 0;
      const n = m || { x: w.x + w.w / 2, y: w.y - 90, align: 'center' }; at(names[p], n.x, n.y, n.align || 'center'); const s = (L.score || [])[p] || { x: n.x, y: n.y + 34, align: n.align }; at(scores[p], s.x, s.y, s.align || 'center');
      if (t) at(tanks[p], t.x + t.w / 2, t.y + t.h / 2); else at(tanks[p], w.x + w.w / 2, w.y - 30);
      at(cards[p], w.x + w.w / 2, w.y + w.h * 0.77); cards[p].style.width = `calc(var(--s) * ${w.w - 24})`;
      // the line of help: in the middle under the scores when one plays (it hides nothing there, and it has a tail to the well); else at the foot of the well
      const side = !up && people().length === 1 && (L.score || [])[p] && (L.next || [])[p], hint = hints[p]; hint.hidden = true; setOn(hint, 'is-side', !!side); setOn(hint, 'is-right', !!side && p === 1);
      if (side) { const free = VIEW.w - 2 * (side.x + side.w + 22 > VIEW.w / 2 ? VIEW.w - side.x + 22 : side.x + side.w + 22); hint.style.left = `calc(var(--s) * ${VIEW.w / 2})`; hint.style.maxWidth = `calc(var(--s) * ${Math.max(300, free)})`; }
      else { hint.style.left = `calc(var(--s) * ${w.x + w.w / 2})`; hint.style.maxWidth = `calc(var(--s) * ${Math.min(up ? VIEW.w - 40 : w.w * 1.3, 2 * Math.min(w.x + w.w / 2, VIEW.w - w.x - w.w / 2) - 12)})`; }
      setOn(tanks[p], 'is-small', !big);
    }
  }
  const write = (p, mine) => { const two = game.mode === 'two'; cards[p].innerHTML = !mine ? '' : `<b>${two ? `Player ${p + 1}` : 'You'}</b>${pad(p) ? PAD_ROW : touch() ? THUMB : keyRow(keys, two ? p : 2)}`; };
  onPads(() => { if (match) for (const p of [0, 1]) write(p, people().includes(p)); });
  function begin(m) {
    match = m; cardT = CARD_TIME; busyT = 0; targets = [null, null]; input.fresh(); lessons.begin(people());
    const f = game.friends || (game.players || []).map((q) => q.friend);
    for (const p of [0, 1]) { setText(names[p].firstChild, animalName(f[p])); setHidden(hints[p], true); }
    for (const p of [0, 1]) { const mine = people().includes(p); write(p, mine); setOn(cards[p], 'has', mine); setHidden(cards[p], !mine); }
  }

  function update(m, stage, dt) {
    if (m !== match) begin(m); const st = m.state || {}, L = stage && stage.layout, busy = !!(stage && stage.state && stage.state.busy); place(L); dt = Math.max(0, num(dt));
    for (const p of [0, 1]) {
      const b = (m.boards || [])[p] || {}; setText(scores[p], String(Math.round(num(b.score))));
      const cells = num(b.tank) / BOARD.unit; setHidden(tanks[p], !(cells > 0)); if (cells > 0) { setText(tanks[p].firstChild, String(Math.max(1, Math.round(cells)))); setOn(tanks[p], 'is-bad', cells >= BOARD.cols); }
    }
    // the keys: through the count-in, and until somebody moves
    if (cardT > 0) { if (st.phase === 'play') cardT -= dt; if (num(st.round, 1) > 1 || st.phase === 'roundover') cardT = 0; for (const p of [0, 1]) if (cards[p]._has && !cards[p].hidden && (cardT <= 0 || st.phase === 'play' && Object.keys(input.did[p]).length)) setHidden(cards[p], true); }
    for (const p of [0, 1]) {
      const l = busy ? null : lessons.line(p, m, dt); targets[p] = l && l.at; if (l) { if (hints[p]._h !== l.html) { hints[p]._h = l.html; hints[p].innerHTML = l.html; hints[p].style.animation = 'none'; void hints[p].offsetWidth; hints[p].style.animation = ''; } } setHidden(hints[p], !l);
    }
    busyT = busy ? busyT + dt : 0; const say = busyT > 1.6; if (say) setText(skip, hasPad(0, false) ? 'Any button skips' : coarse() ? 'Tap to skip' : 'Any key skips'); setHidden(skip, !say);
  }
  return {
    node, update,
    setGame(g) { const a = g || {}; if (a !== game) { game = a; match = null; } },
    forget() { match = null; game = {}; placed = ''; },
    handle(events) { lessons.handle(events); },
    overlay(g, m, stage) { over.draw(g, m, stage, targets); },
    replace() { placed = ''; },
  };
}
