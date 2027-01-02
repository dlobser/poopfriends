// The HUD: each player's face, name and points; the flush and the best; pause; the card between two flushes (what comes next, with its picture); and what
// to press, for the first runs. The slots are the stage's. The DOM is only touched when something changes (HEAT).
import { TUNE, LAY, PACES, KINDS, KEYS, PAD_CAPS } from '../core/catalog.js';
import { el, coarse, setText, setHidden, setOn, ICON, cap } from './dom.js';
import { friendName, setFace, cutout } from './art.js';

/** what player p has in their hands: 'touch' | 'pad' | 'keys' (with one player: and the mouse) */
export function handOf(p, two) { const P = window.pfPad, n = P ? P.connected : 0; if (two ? n > p : n && P.active) return 'pad'; return coarse() && !two ? 'touch' : 'keys'; }
const AIMS = [cap('W') + cap('A') + cap('S') + cap('D'), cap(ICON.goL) + cap(ICON.goU) + cap(ICON.goD) + cap(ICON.goR)], caps = (l) => l.map(cap).join('');
/** the same in words and key caps: [aim, the four poops in their order] */
export function howTo(p, two, hand = handOf(p, two)) {
  if (hand === 'pad') return [cap('Stick'), caps(PAD_CAPS)]; if (hand === 'touch') return ['tap where it should burst', 'the buttons pick another for the next tap'];
  return two ? [AIMS[p] + (p ? '' : ' or the mouse'), caps(KEYS[p].caps)] : [`the mouse, or ${AIMS[0]}`, 'mouse buttons and wheel, or ' + caps(KEYS[0].caps)];
}
export function createHud(app, act) {
  const node = el(`<div class="bp-hud" hidden>${[0, 1].map((p) => `<div class="bp-side is-p${p}"><i class="bp-pic"></i><div class="bp-tag"><b></b></div><strong class="bp-num">0</strong></div>`).join('')}<div class="bp-mid"></div>
    <button type="button" tabindex="-1" class="pf-btn icon bp-pausebtn" data-act="pause" aria-label="Pause">${ICON.pause}</button><div class="bp-card pf-slab" hidden><h2 class="pf-plate"></h2><p class="bp-was"></p><div class="bp-new"></div></div><div class="bp-hands pf-slab" hidden></div></div>`);
  const q = (s) => [...node.querySelectorAll(s)], sides = q('.bp-side'), nums = q('.bp-num'), mid = node.querySelector('.bp-mid'), pause = node.querySelector('.bp-pausebtn'), card = node.querySelector('.bp-card'), hands = node.querySelector('.bp-hands'), fresh = node.querySelector('.bp-new'), was = node.querySelector('.bp-was'), head = card.querySelector('h2'); let game = null, showing = false, key = '', shown = [0, 0];
  pause.addEventListener('click', () => act('pause')); const at = (n, x, y, more = '') => { n.style.cssText = `left:calc(var(--s)*${x.toFixed(1)});top:calc(var(--s)*${y.toFixed(1)});${more}`; };
  function place() {
    const z = LAY.z, L = LAY.x, W = LAY.room.W * z, up = LAY.upright, y = up ? LAY.y / 2 : LAY.y + 52, R = LAY.room; setOn(node, 'is-one', !!game && game.friends.length === 1);
    at(sides[0], L + 14, y, 'transform:translate(0,-50%)'); at(sides[1], L + W - 90, y, 'transform:translate(-100%,-50%)'); at(pause, L + W - 46, y); const one = game && game.friends.length === 1; at(mid, one ? L + W - 92 : L + W / 2, y, `transform:translate(${one ? -100 : -50}%,-50%)`);
    at(card, L + W / 2, LAY.y + R.H * z * (up ? 0.3 : 0.36), 'transform:translate(-50%,-50%)'); at(hands, L + W / 2, LAY.y + R.H * z * (up ? 0.63 : 0.7), 'transform:translate(-50%,-50%)');
  }
  let left = null; const count = (n) => { if (left) setText(left, `Bombs left over: ${n}${n ? ` (+${n * TUNE.spare})` : ''}`); };
  function showCard(run) {
    const S = run.state, l = S.last, news = S.fresh.slice(); if (S.n === 2) news.push('plunger'); setText(head, `Flush ${S.n}`); was.textContent = ''; if (l) { was.append(el(`<span>${l.clean ? `Nothing got in: +${TUNE.clean}${game.friends.length > 1 ? ' each' : ''}` : `Kept out: ${l.kept}. Went in: ${l.let}.`}</span>`), (left = el('<span></span>'))); count(0); } else was.append(el('<span>Keep these out of the toilets.</span>')); if (S.n < 4) was.append(el('<em>Aim ahead of them!</em>')); setHidden(was, false);
    fresh.textContent = ''; for (const k of news) { const d = el(`<div><i class="bp-thing"></i><div><b>${KINDS[k].name}</b><span>${KINDS[k].say}</span></div></div>`); d.firstElementChild.append(cutout(app, k)); fresh.append(d); } setHidden(fresh, !news.length); setHidden(card, false);
  }
  function paintHands() { if (!game) return; const two = game.mode === 'two', k = [0, 1].map((p) => handOf(p, two)).join() + two; if (k === key || !showing) return; key = k; hands.innerHTML = (two ? [0, 1] : [0]).map((p) => { const [a, b] = howTo(p, two); return `<div class="is-p${p}">${two ? `<b>Player ${p + 1}</b>` : ''}<span>Aim: ${a}</span><span>Poop: ${b}</span></div>`; }).join(''); }
  function showHands(v) { showing = v; key = ''; setHidden(hands, !v); paintHands(); }
  return {
    node, place, hands() { key = ''; paintHands(); },
    setGame(g, run = app.run) {
      if (!g || g === game) return; game = g; const n = g.friends.length; for (const p of [0, 1]) { setHidden(sides[p], p >= n); if (p >= n) continue; setFace(app, sides[p].querySelector('.bp-pic'), g.friends[p], 128); setText(sides[p].querySelector('b'), friendName(g.friends[p])); setText(nums[p], '0'); shown[p] = 0; }
      setText(mid, g.best ? `Best ${g.best}` : PACES[g.pace].name); place(); const t = (app.save.seen.hands | 0) + 1; if (t <= 4) { app.save.seen.hands = t; app.saveNow(); } if (run) showCard(run); showHands(t <= 4 || g.mode === 'two');
    },
    handle(evs, run) {
      if (!game || !run) return; for (const e of evs) { if (e.type === 'clear') showCard(run); else if (e.type === 'count') count(e.n); else if (e.type === 'flush') { setHidden(card, true); setText(mid, `Flush ${e.n}`); if (showing && e.n > 1) showHands(false); } }
      run.players.forEach((f, p) => { if (f.score !== shown[p]) { shown[p] = f.score; setText(nums[p], String(f.score)); } }); if (showing && run.state.phase === 'play' && run.state.played > 6) showHands(false);
    },
  };
}
