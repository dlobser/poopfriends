// Before a match: who, how long, how good the computer is, where. Everything is as it was last time: straight to Fight is one press.
import { ANIMAL_IDS, ANIMALS, CPUS, LANDS, LAND_IDS, SHAPES, SHARED_THEMES, THEMES } from '../core/catalog.js';
import { warsMap } from '../levels/index.js';
import { el, btn, clamp, setText, setOn, setHidden, ICON } from './dom.js';
import { setPic, animalName } from './art.js';

const seg = (name, list) => `<div class="sw-seg pf-seg" role="group" aria-label="${name}">${list.join('')}</div>`;
const step = (what, body) => `<button type="button" class="pf-btn icon" data-turn="${what} -1" aria-label="The one before">${ICON.left}</button>${body}<button type="button" class="pf-btn icon" data-turn="${what} 1" aria-label="The next one">${ICON.right}</button>`;
const who = (p) => `<div class="sw-who pf-slab is-p${p}"><header class="pf-plate"></header><div class="sw-turn">${step(p, '<i class="sw-pic"></i>')}</div><h2></h2><small></small></div>`;
const KINDS = [['quick', 'Quick duel', 'One round. No cards.'], ['full', 'Full match', 'Best of three or five, with upgrade cards.']];

export function createSetup(app) {
  const node = el(`<section class="sw-screen sw-setup"><h1 class="pf-plate big"></h1>
    <div class="sw-whos">${who(0)}${who(1)}</div>
    <div class="sw-kinds">${KINDS.map(([k, a, b]) => `<button type="button" class="pf-item" data-kind="${k}"><b>${a}</b><span>${b}</span></button>`).join('')}</div>
    <div class="sw-opts pf-slab"><div class="sw-opt sw-cpu"><h3>The computer is...</h3>${seg('The computer', CPUS.slice(1).map((c, i) => `<button type="button" class="pf-btn" data-cpu="${i + 1}">${c.name}<small>${c.say}</small></button>`))}</div>
      <div class="sw-opt sw-wins"><h3>Rounds</h3>${seg('Rounds', [[2, 'Best of 3'], [3, 'Best of 5']].map(([v, a]) => `<button type="button" class="pf-btn" data-wins="${v}">${a}</button>`))}</div>
      <div class="sw-opt"><h3>Where</h3><div class="sw-land">${step('land', '<button type="button" class="pf-btn sw-where" data-act="places"><span><b></b><small></small></span><em>See all</em></button>')}</div></div></div>
    <div class="pf-row sw-foot">${btn('title', 'Back')}${btn('go', 'Fight', 'pink lg')}</div></section>`);
  const q = (s) => node.querySelector(s), all = (s) => [...node.querySelectorAll(s)], cards = all('.sw-who'), places = ['', ...LAND_IDS];
  let two = true, quick = false, wins = 2, cpu = 1, land = '', pick = ['rabbit', 'penguin'];
  function paint() {
    setText(q('h1'), two ? 'Two players' : 'One player'); setOn(node, 'is-two', two); const on = (sel, f) => { for (const b of all(sel)) { const y = f(b.dataset); b.classList.toggle('on', y); b.setAttribute('aria-pressed', y); } };
    on('[data-kind]', (d) => (d.kind === 'quick') === quick); on('[data-cpu]', (d) => +d.cpu === cpu); on('[data-wins]', (d) => +d.wins === wins); setHidden(q('.sw-cpu'), two); setHidden(q('.sw-wins'), quick);
    cards.forEach((c, p) => { setText(c.querySelector('header'), two ? `Player ${p + 1}` : p ? 'Computer' : 'You'); setPic(c.querySelector('.sw-pic'), 'face.' + pick[p]); setText(c.querySelector('h2'), animalName(pick[p])); setText(c.querySelector('small'), ANIMALS[pick[p]].text.replace(/Tap( anywhere)?:/, 'In the air:')); });
    setText(q('.sw-land b'), land ? LANDS[land].name : 'Surprise'); setText(q('.sw-land small'), land ? LANDS[land].say : 'somewhere new each time');
  }
  node.addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return; const D = b.dataset;
    if (D.kind) quick = D.kind === 'quick'; else if (D.cpu) cpu = +D.cpu; else if (D.wins) wins = +D.wins;
    else if (D.turn) { const [k, s] = D.turn.split(' '), d = +s; if (k === 'land') land = places[(places.indexOf(land) + d + places.length) % places.length]; else pick[k] = ANIMAL_IDS[(ANIMAL_IDS.indexOf(pick[k]) + d + ANIMAL_IDS.length) % ANIMAL_IDS.length]; } else return; paint();
  });
  return {
    node, back: 'title', primary: 'go',
    get land() { return land; }, set land(v) { land = v; paint(); },
    enter(d) {
      if (d && d.keep) { paint(); return; }
      const L = app.save.last || {}; two = d && d.two !== undefined ? d.two : L.two !== false; quick = !!L.quick; wins = L.wins === 3 ? 3 : 2; cpu = clamp(L.cpu | 0 || 1, 1, 3); land = LANDS[L.land] ? L.land : '';
      const F = Array.isArray(L.f) ? L.f : []; pick = ['rabbit', 'penguin'].map((x, i) => (ANIMALS[F[i]] ? F[i] : x)); paint();
    },
    /** what to start, remembered for the next time */
    options() {
      app.save.last = { two, quick, wins, cpu, land, f: pick.slice() }; app.saveNow();
      return { wins: quick ? 1 : wins, cards: !quick, land: land || undefined, players: pick.map((animal, i) => ({ animal, name: two ? `Player ${i + 1}` : i ? 'Computer' : 'You', cpu: two || !i ? 0 : cpu })) };
    },
  };
}

/* ------------------------------------------------------------------ all the places on one sheet, each with a little map of itself, and a surprise */
const css = (c, k = 1) => `rgb(${c.map((v) => Math.min(255, Math.round(v * k)))})`, MAT = { soap: '#f6a0b8', card: '#c49464', wood: '#8c5636', glass: '#a8e4ea', tile: '#f4eee0', door: '#ee4290' };
function map(cv, id, i) {       // the real map of one seed, small: what shape it has and what stands on it
  const L = warsMap(7, id, LANDS[id].theme || SHARED_THEMES[(i + 2) % 4]), T = THEMES[L.theme], g = cv.getContext('2d'), w = cv.width, h = cv.height, k = w / (L.W - 260), y0 = L.H - h / k + 60; g.setTransform(1, 0, 0, 1, 0, 0);
  const s = g.createLinearGradient(0, 0, 0, h); s.addColorStop(0, css(T.sky[0])); s.addColorStop(1, css(T.sky[1])); g.fillStyle = s; g.fillRect(0, 0, w, h); g.setTransform(k, 0, 0, k, -130 * k, -y0 * k);
  const dirt = new Path2D(); dirt.moveTo(0, L.H + 400); for (const [x, y] of L.ground) dirt.lineTo(x, y); dirt.lineTo(L.W, L.H + 400); for (const p of L.lumps) { p.forEach(([x, y], j) => (j ? dirt.lineTo(x, y) : dirt.moveTo(x, y))); dirt.closePath(); }
  g.fillStyle = css(T.dirt); g.strokeStyle = css(T.crust); g.lineWidth = 34; g.lineJoin = 'round'; g.stroke(dirt); g.fill(dirt); for (const p of L.holes) { g.beginPath(); p.forEach(([x, y], j) => (j ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); g.fillStyle = s; g.stroke(); g.fillStyle = css(T.sky[1], 0.85); g.fill(); }
  if (L.river) { g.fillStyle = '#3f9c8e'; g.fillRect(0, L.river, L.W, 900); }
  for (const q of L.gadgets) { g.strokeStyle = '#f4eee0'; g.lineWidth = 6; const o = L.blocks[q.holds.index]; g.beginPath(); g.moveTo(q.x, q.y); g.lineTo(o.x, o.y); g.stroke(); if (q.of == null) { g.fillStyle = '#de2a28'; g.beginPath(); g.arc(q.x, q.y, 38, 0, 7); g.fill(); } }
  for (const o of L.blocks) { const d = SHAPES[o.s]; g.save(); g.translate(o.x, o.y); g.rotate(o.a); g.fillStyle = o.stall === 1 && o.m === 'door' ? '#289a9c' : MAT[o.m]; g.strokeStyle = 'rgba(48,14,40,.45)'; g.lineWidth = 7; g.beginPath(); if (d.r) g.arc(0, 0, d.r, 0, 7); else g.rect(-d.w / 2, -d.h / 2, d.w, d.h); g.fill(); g.stroke(); g.restore(); }
  g.fillStyle = '#fffaf0'; for (const t of L.toilets) { g.beginPath(); g.ellipse(t.x, t.y, 52, 44, 0, 0, 7); g.fill(); }
}
export function createPlaces(app, setup) {
  const tile = (id) => `<button type="button" class="pf-item" data-land="${id}"><i class="sw-map">${id ? '<canvas width="240" height="110"></canvas>' : '<b>?</b>'}</i><span><b>${id ? LANDS[id].name : 'Surprise'}</b><small>${id ? LANDS[id].say : 'new each time'}</small></span></button>`;
  const node = el(`<section class="sw-screen sw-places"><h1 class="pf-plate big">Where?</h1><div class="sw-all">${['', ...LAND_IDS].map(tile).join('')}</div><div class="pf-row sw-foot">${btn('unplaces', 'Back')}</div></section>`), tiles = [...node.querySelectorAll('[data-land]')]; let drawn = false;
  const on = () => tiles.find((b) => b.dataset.land === setup.land) || tiles[0];
  node.addEventListener('click', (e) => { const b = e.target.closest('[data-land]'); if (b) setup.land = b.dataset.land; });
  return {
    node, back: 'unplaces', primary: 'unplaces', home: on, tiles,
    enter() { for (const b of tiles) { const y = b === on(); b.classList.toggle('on', y); b.setAttribute('aria-pressed', y); } if (!drawn) { drawn = true; tiles.forEach((b, i) => { if (i) try { map(b.querySelector('canvas'), b.dataset.land, i); } catch (err) { console.warn('ui: no map of', b.dataset.land, err); } }); } },
    /** The arrow keys go from tile to tile. */
    key(e) {
      const s = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.code]; if (!s) return false; const at = tiles.indexOf(document.activeElement), from = at < 0 ? on() : tiles[at]; if (at < 0) { from.focus(); return true; }
      const cols = tiles.filter((b) => b.offsetTop === tiles[0].offsetTop).length, to = tiles[at + s[0] + s[1] * cols]; if (to) to.focus(); return true;
    },
  };
}
