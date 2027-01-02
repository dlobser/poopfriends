// The HUD, laid out from stage.layout (sheet units; --s is one of them in CSS px): names, lives as toilet rolls (not for two people: they have none), what is working on each poop
// and for how long, whose button is whose during the count, one line of advice once ever, pause. The gauge and the words are overlay.js.
// update() runs every frame, compares with what it last wrote and touches the DOM only on a change. Nothing here is animated.
import { VIEW, TUNE, DIFFS } from '../core/catalog.js';
import { el, num, clamp01, coarse, setText, setOn, setHidden, ICON } from './dom.js';
import { friendName, picTag, fillPics, redrawPics } from './art.js';
import { createOverlay } from './overlay.js';

/** what can be working on a poop: [its field in race.poops, how long it lasts at most (0: until it is used)] */
const WORKS = [['shield', 0], ['boost', TUNE.boostTime], ['small', TUNE.smallTime], ['flush', TUNE.flushTime]];
const ADVICE_FOR = 6;       // seconds after GO that the line of advice stays
/** a small keyboard with player p's half lit (p -1: all of it) */
export const keysPic = (p) => { let k = ''; for (let r = 0; r < 3; r++) for (let c = 0; c < 10; c++) { const mine = p < 0 || (c < 5 ? 0 : 1) === p; k += `<rect x="${5 + c * 9 + (p >= 0 && c > 4 ? 4 : 0)}" y="${5 + r * 9}" width="7" height="7" rx="2" fill="${mine ? '#fbf5e8' : '#2a1026'}" opacity="${mine ? 1 : 0.28}"/>`; } return `<svg class="rb-keys" viewBox="0 0 ${p < 0 ? 98 : 102} 35" aria-hidden="true"><rect width="100%" height="100%" rx="6" fill="rgba(42,16,38,.55)"/>${k}</svg>`; };
/** what to press, in a few words */
export const press = (p, two, hand) => (hand === 'touch' ? (two ? 'Tap your view' : 'Tap anywhere') : hand === 'pad' ? 'Any button' : two ? (p ? 'Any key, right half' : 'Any key, left half') : 'Any key');
/** the whole game in a line */
export const rule = (hand) => `${hand === 'touch' ? 'Tap anywhere' : hand === 'pad' ? 'Press any button' : 'Press any key'} to change direction`;
/** who presses player p with what: 'touch' | 'pad' | 'keys' */
export function handOf(p, two) {
  const P = window.pfPad, n = P ? P.connected : 0; if (two ? n > p : n && P.active) return 'pad'; return coarse() ? 'touch' : 'keys';
}

export function createHud(app, act, input) {
  const node = el(`<div class="rb-hud" hidden>${[0, 1].map((p) => `<div class="rb-name is-p${p}"></div><div class="rb-lives is-p${p}">${picTag('icon.life').repeat(TUNE.maxLives)}</div>
      <div class="rb-works is-p${p}">${WORKS.map(([k]) => `<div class="rb-work" hidden>${picTag('icon.' + k)}<u><i></i></u></div>`).join('')}</div>
      <div class="rb-hands is-p${p}" hidden><div class="rb-hand"><i></i><b></b><span>to change direction</span></div><p class="rb-advice pf-toast yel" hidden>Straight until your first press. Then keep tapping.</p></div>`).join('')}
    <p class="rb-skip pf-toast" hidden></p><button type="button" tabindex="-1" class="pf-btn icon rb-pausebtn" data-act="pause" aria-label="Pause">${ICON.pause}</button></div>`);
  const all = (s) => [...node.querySelectorAll(s)], names = all('.rb-name'), lives = all('.rb-lives'), rolls = lives.map((n) => [...n.children]), works = all('.rb-works').map((n) => ({ n, l: [...n.children].map((c) => ({ c, bar: c.querySelector('u'), i: c.querySelector('u i'), v: -1 })) })),
    hands = all('.rb-hands'), advice = all('.rb-advice'), skip = node.querySelector('.rb-skip'), pause = node.querySelector('.rb-pausebtn'), over = createOverlay();
  let game = {}, race = null, placedFor = null, pw = 0, ph = 0, busyT = 0, advise = false, handKey = '', left = [-1, -1];
  node.addEventListener('click', (e) => { const b = e.target.closest('button[data-act]'); if (b) act(b.dataset.act); });

  const at = (n, x, y, w, h) => { const s = n.style; s.left = `calc(var(--s) * ${x.toFixed(1)})`; s.top = `calc(var(--s) * ${y.toFixed(1)})`; if (w) { s.width = `calc(var(--s) * ${w.toFixed(1)})`; s.height = `calc(var(--s) * ${h.toFixed(1)})`; } };
  const mine = (p) => p === 0 || game.mode === 'two';
  /** Put everything where the stage says, when the stage has laid itself out again. */
  function place(L) {
    if (!L || (L === placedFor && pw === VIEW.w && ph === VIEW.h)) return; placedFor = L; pw = VIEW.w; ph = VIEW.h; const V = L.views || [];
    for (let p = 0; p < 2; p++) {
      const own = V.find((v) => v.player === p), v = own || V[0] || { x: 0, y: 0, w: VIEW.w, h: VIEW.h }, right = p === 1 && v.x > 0, dn = { x: right ? v.x + v.w - 24 : v.x + 24, y: v.y + 36, align: right ? 'right' : 'left' };
      const N = (L.names || [])[p] || dn, R = (L.lives || [])[p] || { x: dn.x, y: dn.y + 44, align: dn.align };
      at(names[p], N.x, N.y); names[p].dataset.align = N.align; at(lives[p], R.x, R.y); lives[p].dataset.align = R.align; at(works[p].n, R.x, race && race.pair ? R.y - 12 : R.y + 34); works[p].n.dataset.align = R.align;
      setHidden(works[p].n, !own); if (own) at(hands[p], v.x, v.y, v.w, v.h);
    }
    const P = L.pause; if (P) at(pause, P.x, P.y); else at(pause, VIEW.w - 50, 50);
  }
  function begin(r) {
    race = r; busyT = 0; handKey = ''; left = [-1, -1]; placedFor = null; input.fresh(); const max = (DIFFS[r.diff] || DIFFS.easy).lives, seen = app.save && (app.save.seen ||= {});
    advise = !!seen && !seen.flip;
    for (let p = 0; p < 2; p++) { const q = (r.poops || [])[p] || {}; setText(names[p], friendName(q.friend) + (mine(p) ? '' : ' (computer)')); setHidden(advice[p], !advise || !mine(p)); setHidden(lives[p], !!r.pair); rolls[p].forEach((n) => { n._max = max; }); }
  }
  /** the button, for whatever each player is holding; again if that changes */
  function paintHands() {
    const two = game.mode === 'two', a = handOf(0, two), b = handOf(1, two), key = a + b; if (key === handKey) return; handKey = key;
    for (let p = 0; p < 2; p++) { const h = p ? b : a, n = hands[p].querySelector('.rb-hand'); n.firstChild.innerHTML = h === 'keys' ? keysPic(two ? p : -1) : ICON.goL + ICON.goR; n.querySelector('b').textContent = press(p, two, h); }
  }

  function update(r, stage, dt) {
    if (r !== race) begin(r); place(stage && stage.layout); const st = r.state || {}, count = st.phase === 'count', busy = !!(stage && stage.state && stage.state.busy) && st.phase === 'over', Q = r.poops || [];
    if (count) paintHands();
    const late = !count && num(r.time) > ADVICE_FOR; if (advise && late) { advise = false; app.save.seen.flip = 1; if (app.saveNow) app.saveNow(); }
    for (let p = 0; p < 2; p++) {
      const q = Q[p]; if (!q) continue;
      const showHands = mine(p) && (count || (advise && st.phase === 'run')); setHidden(hands[p], !showHands); setOn(hands[p], 'is-count', count); if (!advise) setHidden(advice[p], true);
      if (left[p] !== q.lives) { left[p] = q.lives; const n = num(q.lives), R = rolls[p]; for (let i = 0; i < R.length; i++) { setHidden(R[i], i >= Math.max(n, R[i]._max || 1)); setOn(R[i], 'is-gone', i >= n); setOn(R[i], 'is-half', i < n && i + 1 > n); } }
      const W = works[p].l;
      for (let i = 0; i < W.length; i++) {
        const v = q[WORKS[i][0]], on = v === true || num(v) > 0, w = W[i]; setHidden(w.c, !on); if (!on) continue; const top = WORKS[i][1]; setHidden(w.bar, !top); if (!top) continue;
        const f = Math.ceil(clamp01(num(v) / top) * 24); if (f !== w.v) { w.v = f; w.i.style.transform = `scaleX(${f / 24})`; }
      }
    }
    busyT = busy ? busyT + num(dt) : 0; const say = busyT > 1.2; if (say) setText(skip, handOf(0, false) === 'touch' ? 'Tap to skip' : 'Any button skips'); setHidden(skip, !say);
  }
  fillPics(node);
  return {
    node, update,
    setGame(g) { if (g && g !== game) { game = g; race = null; } },
    forget() { race = null; game = {}; placedFor = null; },
    overlay(g, r, stage, view, withWords) { over.draw(g, r, stage, view, withWords); },
    replace() { placedFor = null; }, redraw() { redrawPics(node); },
    /** a controller came or went */
    hands() { handKey = ''; },
  };
}
