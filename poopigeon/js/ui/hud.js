// The HUD: the card with its clock, the score, what is left in the belly, the buttons, the thumbs' stick, and at the start whose hands do what.
// The DOM is only touched when something changes (HEAT).
import { TUNE, VIEW, ZOOM_NAMES } from '../core/catalog.js';
import { el, coarse, setText, setHidden, setOn, ICON, cap } from './dom.js';
import { dropSVG } from './art.js';
import { portrait } from './portrait.js';

/** what the player holds: 'touch' | 'pad' | 'keys' */
export function handOf() { const P = window.pfPad; if (P && P.connected && P.active) return 'pad'; return coarse() ? 'touch' : 'keys'; }
const keys = (...k) => k.map(cap).join('');
/** the hands in words and key caps, one line each */
export function howTo(hand = handOf()) {
  if (hand === 'pad') return [`${keys('Left stick')} <b>head there, up flaps, down dives</b>`, `${keys('A')} <b>poop. Hold it to aim</b>`, `${keys('LB', 'RB')} <b>zoom</b> ${keys('Select')} <b>the map</b>`];
  if (hand === 'touch') return ['<b>Left thumb</b> head there, up flaps, down dives', '<b>Right thumb</b> poop. Hold to aim'];
  return [`${keys('A', 'D')} <b>head there</b> ${keys('W')} <b>flap</b> ${keys('S')} <b>dive</b>`, `${keys('Space')} <b>poop. Hold it to aim</b>`, `${keys('-', '=')} <b>zoom</b> ${keys('M')} <b>the map</b>`];
}
export const PRE = { coffee: 'Poop in', tuba: 'Poop in', noodles: 'Poop in', horn: 'Poop in', sax: 'Poop in', pool: 'Poop in' };
const SAID = { head: 'Bullseye!', body: "Got 'em!", named: 'Right in it!', wrong: 'Wrong one!', late: 'Too slow!' };
const EYE = '<svg class="pf-ico" viewBox="0 0 48 48" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"><path d="M7 13l11-4 12 5 11-4v25l-11 4-12-5-11 4zM18 9v25M30 14v25"/></svg>';
export function createHud(app, act) {
  const node = el(`<div class="pg-hud" hidden><div class="pg-card pf-slab"><canvas class="pg-who" width="176" height="176"></canvas><div class="pg-what"><span class="pg-n"></span><p></p></div><strong class="pg-clock"></strong></div>
    <div class="pg-score"><b>0</b><div class="pg-belly">${'<i></i>'.repeat(TUNE.belly)}</div></div>
    <div class="pg-btns"><button type="button" tabindex="-1" class="pf-btn icon" data-act="pause" aria-label="Pause">${ICON.pause}</button><button type="button" tabindex="-1" class="pf-btn icon sky pg-map" aria-label="The map, while held">${EYE}</button><button type="button" tabindex="-1" class="pf-btn icon" data-act="closer" aria-label="Closer">${ICON.plus}</button><button type="button" tabindex="-1" class="pf-btn icon" data-act="wider" aria-label="Wider">${ICON.minus}</button></div>
    <div class="pg-hands pf-slab" hidden></div><div class="pg-zoom pf-toast" hidden></div><div class="pg-stick" hidden><i></i></div><div class="pg-poop" hidden>${dropSVG}<span></span></div></div>`), q = (s) => node.querySelector(s);
  const card = q('.pg-card'), text = q('.pg-card p'), who = q('.pg-who'), nr = q('.pg-n'), clock = q('.pg-clock'), score = q('.pg-score b'), belly = [...node.querySelectorAll('.pg-belly i')], hands = q('.pg-hands'), zoom = q('.pg-zoom'), stick = q('.pg-stick'), knob = q('.pg-stick i'), poop = q('.pg-poop'), left = q('.pg-poop span'), map = q('.pg-map'); belly.forEach((b) => { b.innerHTML = dropSVG; });
  let handsT = 0, zoomT = 0, key = '', shown = null, pop = 0; for (const b of node.querySelectorAll('button[data-act]')) b.addEventListener('click', () => act(b.dataset.act));
  map.addEventListener('pointerdown', (e) => { app.map(true); try { map.setPointerCapture(e.pointerId); } catch { /* gone already */ } }); for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) map.addEventListener(t, () => app.map(false));
  function paintHands() { const h = handOf(), k = h; if (k !== key) { key = k; hands.innerHTML = howTo(h).map((l) => `<p>${l}</p>`).join(''); } const t = coarse(); setHidden(poop, !t); setOn(node, 'is-touch', t); if (!t) setHidden(stick, true); }
  function deal(c) { shown = c; setText(text, `${PRE[c.what] || 'Poop on'} ${c.text}`); setText(nr, `${c.n + 1} of 6, ${app.run.world.where}`); let seen = false; try { seen = portrait(who, app, c); } catch (e) { console.warn('ui: no picture for the card', e); } setHidden(who, !seen); card.className = 'pg-card pf-slab'; void card.offsetWidth; card.classList.add('is-new'); pop = 1.1; }
  return {
    node, hands: paintHands,
    setGame() { shown = null; handsT = 6; key = ''; paintHands(); setHidden(hands, false); setHidden(zoom, true); setText(score, '0'); if (app.run && app.run.card) deal(app.run.card); this.handle([], app.run, 0); },
    zoomed(i) { setText(zoom, `${ZOOM_NAMES[i]}`); setHidden(zoom, false); zoomT = 1.1; },
    handle(evs, r, dt = 0) {
      if (!r) return; const S = r.state, b = r.birds[0], c = r.card; if (c && c !== shown) deal(c);
      for (const e of evs) if (e.type === 'settle') { const res = e.a; setText(text, SAID[res] || res); card.classList.add(res === 'wrong' || res === 'late' ? 'is-bad' : 'is-good'); setText(clock, e.b ? '+' + e.b : '0'); }
      if (c && !c.result) { setText(clock, String(Math.ceil(S.clock))); setOn(clock, 'is-low', S.clock <= 10 && S.phase === 'play'); } else setOn(clock, 'is-low', false);
      setText(score, String(S.score)); for (let i = 0; i < belly.length; i++) setOn(belly[i], 'off', i >= b.belly); setText(left, b.belly ? '' : 'empty');
      if (handsT > 0) { handsT -= dt; if (handsT <= 0) setHidden(hands, true); } if (zoomT > 0) { zoomT -= dt; if (zoomT <= 0) setHidden(zoom, true); } if (pop > 0) pop -= dt;
      const F = app.ui && app.ui.input ? app.ui.input.fingers : null; if (F && coarse()) { const m = !!(app.stage && app.stage.map); setOn(node, 'is-map', m); setHidden(stick, false); const up = VIEW.h > VIEW.w, x = F.on ? F.x : up ? 200 : 190, y = F.on ? F.y : VIEW.h - (up ? 230 : 190), t = `translate(calc(var(--s) * ${x.toFixed(0)}),calc(var(--s) * ${y.toFixed(0)}))`; if (stick._at !== t) { stick._at = t; stick.style.transform = t; } const k = F.on ? `translate(calc(var(--s) * ${(F.dx * 62).toFixed(0)}),calc(var(--s) * ${(F.dy * 62).toFixed(0)}))` : 'none'; if (knob._at !== k) { knob._at = k; knob.style.transform = k; } setOn(poop, 'on', F.poop); setOn(stick, 'on', F.on); }
    },
  };
}
