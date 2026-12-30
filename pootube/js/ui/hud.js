// The HUD: for each player their name, hearts, flips and points; how far down the tube they are; pause; the buttons for fingers; and whose hands are whose
// during the count. With two people on an upright phone, player 2's end is turned round for them. The DOM is only touched when something changes (HEAT).
import { LAY, VIEW, ZONES, TUNE } from '../core/catalog.js';
import { el, coarse, setText, setHidden, setOn, ICON, cap } from './dom.js';
import { friendName, someone } from './art.js';

const HEART = '<svg viewBox="0 0 40 36" aria-hidden="true"><path d="M20 34C4 23 2 15 2 11 2 5 6 2 11 2c4 0 7 2 9 6 2-4 5-6 9-6 5 0 9 3 9 9 0 4-2 12-18 23z" fill="var(--c)"/><path d="M8 12q0-5 5-5" stroke="#fff" stroke-opacity=".7" stroke-width="3" stroke-linecap="round" fill="none"/></svg>';
export const FLIP = '<svg class="pf-ico" viewBox="0 0 48 48" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"><path d="M15 38V11M6 19l9-9 9 9M33 10v27M24 29l9 9 9-9"/></svg>';
/** who moves player p with what: 'touch' | 'pad' | 'keys' */
export function handOf(p, two) { const P = window.pfPad, n = P ? P.connected : 0; if (two ? n > p : n && P.active) return 'pad'; return coarse() ? 'touch' : 'keys'; }
/** the same in words and key caps */
export function howTo(p, two, hand = handOf(p, two)) {
  const say = (a, b, c) => `<span>${a}${b} go round</span> <span>${c} flips</span>`;
  if (hand === 'pad') return say(cap('Stick'), '', cap('A')) + (two ? ` <span>controller ${p + 1}</span>` : ''); if (hand === 'touch') return two ? '<span>Buttons at your end</span>' : '<span>Hold the left or right half to go round</span>';
  if (two) return p ? say(cap(ICON.goL), cap(ICON.goR), cap(ICON.goU)) : say(cap('A'), cap('D'), cap('W')); return say(cap('A') + cap('D') + '</span> <span>or ' + cap(ICON.goL), cap(ICON.goR), cap('Space'));
}
export function createHud(app, act) {
  const keys = (p) => `<div class="dh-touch is-p${p}" hidden><button type="button" tabindex="-1" class="dh-b" data-do="left" data-p="${p}" aria-label="Go left">${ICON.goL}</button><button type="button" tabindex="-1" class="dh-b is-flip" data-do="flip" data-p="${p}" aria-label="Flip">${FLIP}<span>Flip</span></button><button type="button" tabindex="-1" class="dh-b" data-do="right" data-p="${p}" aria-label="Go right">${ICON.goR}</button></div>`;
  const node = el(`<div class="dh-hud" hidden>${[0, 1].map((p) => `<div class="dh-side is-p${p}"><i class="dh-pic"></i><div class="dh-tag"><b></b><div class="dh-row"><span class="dh-hearts">${HEART.repeat(TUNE.hearts)}</span><span class="dh-flips">${`<u>${FLIP}</u>`.repeat(TUNE.maxFlips)}</span></div></div><strong class="dh-num">0</strong></div>`).join('')}
    <div class="dh-way"><div>${ZONES.map((z) => `<i style="flex:${z.secs};background:rgb(${z.a})"></i>`).join('')}</div><u></u></div><button type="button" tabindex="-1" class="pf-btn icon dh-pausebtn" data-act="pause" aria-label="Pause">${ICON.pause}</button>${keys(0)}${keys(1)}${[0, 1].map((p) => `<div class="dh-hand is-p${p} pf-toast" hidden></div>`).join('')}</div>`);
  const q = (s) => [...node.querySelectorAll(s)], sides = q('.dh-side'), nums = q('.dh-num'), hands = q('.dh-hand'), touch = q('.dh-touch'), pause = node.querySelector('.dh-pausebtn'), way = node.querySelector('.dh-way'), pip = node.querySelector('.dh-way u'), hearts = sides.map((s) => [...s.querySelectorAll('.dh-hearts svg')]), flips = sides.map((s) => [...s.querySelectorAll('.dh-flips u')]); let game = null, showing = false, key = '', was = [], pipAt = -1, wait = 0;
  pause.addEventListener('click', () => act('pause')); const at = (n, x, y, more = '') => { n.style.cssText = `left:calc(var(--s)*${x.toFixed(1)});top:calc(var(--s)*${y.toFixed(1)});${more}`; };
  function place() {
    const up = LAY.upright, two = !!game && game.mode === 'two', W = VIEW.w, H = VIEW.h, foot = LAY.y + LAY.R * 1.15, flip = up && two; setOn(node, 'is-two', two); setOn(node, 'is-up', up);
    if (up && two) { const y = H - 24; at(sides[0], W / 2, y - 188, 'transform:translate(-50%,-100%)'); at(sides[1], W / 2, H - y + 188, 'transform:translate(-50%,0) rotate(180deg)'); at(touch[0], W / 2, y, 'transform:translate(-50%,-100%)'); at(touch[1], W / 2, H - y, 'transform:translate(-50%,0) rotate(180deg)'); at(pause, W - 52, H / 2 + LAY.R * 1.02); at(way, 24, H / 2 + LAY.R * 1.02, 'width:calc(var(--s)*200);transform:translate(0,-50%)'); }
    else if (up) { at(sides[0], 20, 58, 'transform:translate(0,-50%)'); at(sides[1], 0, -400); at(touch[0], W / 2, H - 44, 'transform:translate(-50%,-100%)'); at(pause, W - 52, 58); at(way, W - 104, 58, 'width:calc(var(--s)*250);transform:translate(-100%,-50%)'); }
    else { at(sides[0], 20, 20); at(sides[1], W - 20, 20, 'transform:translate(-100%,0)'); at(touch[0], 20, H - 20, 'transform:translate(0,-100%)'); at(touch[1], W - 20, H - 20, 'transform:translate(-100%,-100%)'); at(pause, W - 52, two ? 250 : 52); at(way, 22, H - 26, 'width:calc(var(--s)*300);transform:translate(0,-100%)'); }
    const sideX = (W / 2 - LAY.R * 1.12) / 2; for (const p of [0, 1]) at(hands[p], up ? W / 2 : p ? W - sideX : sideX, up ? (p && flip ? H - foot - 26 : foot + 26) : H * 0.5, `transform:translate(-50%,-50%)${p && flip ? ' rotate(180deg)' : ''};max-width:calc(var(--s)*${up ? 860 : sideX * 2 - 16})`); buttons();
  }
  function buttons() { if (!game) return; const two = game.mode === 'two', up = LAY.upright; for (const p of [0, 1]) { const on = handOf(p, two) === 'touch' && (two || p === 0 || !up); setHidden(touch[p], !on); setOn(touch[p], 'is-solo', !two); } setHidden(way, !up && handOf(0, two) === 'touch'); }
  function paintHands() { buttons(); if (!game || !showing) return; const two = game.mode === 'two', k = handOf(0, two) + handOf(1, two); if (k === key) return; key = k; for (const p of [0, 1]) hands[p].innerHTML = p && !two ? '' : (two ? `<b>Player ${p + 1}</b> ` : '') + howTo(p, two); }
  function showHands(v) { showing = v; key = ''; for (const p of [0, 1]) setHidden(hands[p], !v || (p === 1 && game && game.mode !== 'two')); paintHands(); }
  function paint(force) {
    const m = app.run; if (!m) return; m.players.forEach((P, p) => { const k = P.hearts * 10 + P.flips + (P.gone ? 100 : 0); if (was[p] !== k) { was[p] = k; hearts[p].forEach((n, i) => setOn(n, 'off', i >= P.hearts)); flips[p].forEach((n, i) => setOn(n, 'off', i >= P.flips)); setOn(sides[p], 'is-gone', P.gone); setOn(touch[p], 'is-none', P.flips < 1); } if (force || wait <= 0) setText(nums[p], String(P.score - (force ? 0 : P.score % 5))); });
    if (wait <= 0) wait = 12; const f = Math.round(m.state.depth * 150); if (f !== pipAt) { pipAt = f; pip.style.left = f / 1.5 + '%'; }
  }
  return {
    node, place, hands() { key = ''; paintHands(); },
    setGame(g) { if (!g) return; if (g !== game) { game = g; was = []; pipAt = -1; const two = g.mode === 'two'; for (const p of [0, 1]) { setHidden(sides[p], p > 0 && !two); if (p && !two) continue; sides[p].querySelector('.dh-pic').innerHTML = someone(g.friends[p], p); setText(sides[p].querySelector('b'), friendName(g.friends[p])); } showHands(true); } place(); wait = 0; paint(true); },
    handle(evs) { for (const e of evs) if (e.type === 'go') showHands(false); wait--; paint(false); },
  };
}
