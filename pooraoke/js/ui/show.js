// What is set once: the friends, the place, the show, the words, the other window. Five pages behind five tabs.
import { el, esc, clamp, num, safely, later, setText, setOn, setHidden, setAttr, setFill, btn, seg, face, juke, ICON } from './dom.js';

const TABS = [['friends', 'cast', 'Friends'], ['set', 'set', 'Place'], ['show', 'show', 'Show'], ['words', 'words', 'Words'], ['screen', 'screen', 'Screen']];
const toggle = (name, label, small = '') => `<label class="po-sw"><span><b>${label}</b>${small ? `<small>${small}</small>` : ''}</span><button type="button" class="pf-toggle" role="switch" aria-checked="false" data-sw="${name}" aria-label="${esc(label)}"></button></label>`;
const slide = (name, label, min, max, step, ends) => `<div class="po-slide"><p><b>${label}</b><output data-out="${name}"></output></p><input class="pf-slider yel" type="range" min="${min}" max="${max}" step="${step}" data-sl="${name}" aria-label="${esc(label)}"><p class="po-ends"><span>${ends[0]}</span><span>${ends[1]}</span></p></div>`;

export function createShow({ app, toast, full, onTab }) {
  const C = app.catalog, A = C.ANIMALS, T = C.THEMES, rgb = (c) => `rgb(${c})`;
  const faceB = (kind, id, name) => `<button type="button" class="pf-item po-who" data-${kind}="${id}" aria-pressed="false">${id === 'auto' ? `<span class="po-face is-any">${ICON.dice}</span>` : face(id)}<b>${esc(name)}</b></button>`;
  const setB = (id) => { const t = T[id]; return `<button type="button" class="pf-item po-set" data-set="${id}" aria-pressed="false"><i style="${t ? `background:linear-gradient(${rgb(t.sky[0])},${rgb(t.sky[1])} 72%,${rgb(t.dirt)} 73%)` : ''}">${t ? '' : ICON.dice}</i><b>${esc(t ? t.name : 'Somewhere else every song')}</b></button>`; };
  const node = el(`<section class="pf-slab po-page po-show" aria-label="The show">
    <nav class="pf-seg po-tabs" role="tablist">${TABS.map(([id, i, t]) => `<button type="button" class="pf-btn" role="tab" data-tab="${id}" aria-selected="false">${ICON[i]}<span>${t}</span></button>`).join('')}</nav>
    <div class="po-body" data-scrolls>
      <div data-page="friends"><h3>Who sings</h3><div class="po-whos">${faceB('singer', 'auto', 'Anyone')}${C.ANIMAL_IDS.map((id) => faceB('singer', id, A[id].name)).join('')}</div>
        <h3>Who dances <small data-out="dancers"></small></h3><div class="po-count"><button type="button" class="pf-btn sm" data-any aria-pressed="false">${ICON.dice} Anyone</button>${seg('count', [0, 1, 2, 3, 4].slice(0, C.DANCERS.max + 1).map((n) => [n, String(n)]), 'How many dancers')}</div>
        <div class="po-whos">${C.ANIMAL_IDS.map((id) => faceB('dancer', id, A[id].name)).join('')}</div></div>
      <div data-page="set"><div class="po-sets">${['auto', ...C.THEME_IDS].map(setB).join('')}</div></div>
      <div data-page="show"><h3>How much poop</h3>${seg('poop', C.POOP_LEVELS.map((p, i) => [i, `<i class="po-heap is-${i}">${ICON.poop.repeat(Math.max(1, i))}</i>${p.name}`]), 'How much poop')}
        <h3>The camera</h3>${seg('camera', [[0, 'Still'], [1, 'Gentle'], [2, 'Lively']], 'The camera')}
        ${toggle('lights', 'Party lights', 'a dark room, beams and a mirror ball')}${toggle('score', 'Score at the end', 'just for fun')}</div>
      <div data-page="words">${toggle('lyrics', 'Words on the picture')}<div class="po-wordset">${slide('lyricSize', 'Size', 0.6, 1.6, 0.05, ['small', 'big'])}${slide('lyricPos', 'Where they sit', 0, 1, 0.02, ['top', 'bottom'])}
        <div class="po-slide"><p><b>Early or late</b><output data-out="lyricOffset"></output></p><div class="po-nudge"><button type="button" class="pf-btn icon po-quiet" data-nudge="-0.1" aria-label="Words earlier">${ICON.minus}</button><input class="pf-slider yel" type="range" min="-1" max="1" step="0.1" data-sl="lyricOffset" aria-label="Words early or late"><button type="button" class="pf-btn icon po-quiet" data-nudge="0.1" aria-label="Words later">${ICON.plus}</button></div>
        <p class="po-ends"><span>earlier</span><button type="button" class="po-bare po-zero" data-zero>back to on time</button><span>later</span></p><p class="po-say">Words come before the sound? Bluetooth speakers are late: make the words later too.</p></div></div></div>
      <div data-page="screen"><div class="po-out"><p class="po-link"><i></i><span></span></p>${btn('pop', `${ICON.screen}<span>Pop out the stage</span>`, 'yel')}<p class="po-say" data-out="pophint"></p></div>
        ${btn('full', `${ICON.full}<span>Full screen here</span>`, 'po-quiet')}
        ${toggle('mic', 'My voice moves the mouth', 'uses this computer\'s microphone; nothing is recorded')}<div class="po-meter" hidden><i></i></div>
        <h3>Picture</h3>${seg('quality', [[0, 'Quick'], [1, 'Usual'], [2, 'Fine']], 'How fine the picture is')}<p class="po-say">Choose Quick if the dancing stutters.</p></div>
    </div></section>`);
  const $ = (s) => node.querySelector(s), $$ = (s) => node.querySelectorAll(s), S = () => app.settings || C.SETTINGS;
  const set = (k, v) => { safely(() => app.set(k, v)); render(); };
  let tab = 'friends';
  function show(id) { tab = id; for (const p of $$('[data-page]')) setHidden(p, p.dataset.page !== id); for (const b of $$('[data-tab]')) setAttr(b, 'aria-selected', b.dataset.tab === id); $('.po-body').scrollTop = 0; if (id === 'set') loadSets(); if (onTab) onTab(id); }

  /* ---- pictures of the places: one after another, and only once somebody looks */
  let setting = false, tries = 0; const have = new Set();
  async function loadSets() {
    if (setting || tries > 5 || have.size === C.THEME_IDS.length || !(app.art && app.art.thumb)) return; setting = true; tries++;
    for (const id of C.THEME_IDS) { if (have.has(id)) continue; const c = await later(() => app.art.thumb(id, 240), null), src = c && c.width ? safely(() => c.toDataURL('image/jpeg', 0.86), '') : ''; if (src) { have.add(id); $(`[data-set="${id}"] i`).innerHTML = `<img alt="" src="${src}">`; } }
    setting = false;
  }

  let mic = false;
  node.addEventListener('click', async (e) => {
    const b = e.target.closest('button'); if (!b) return; const d = b.dataset, s = S();
    if (d.tab) show(d.tab);
    else if (d.singer) set('singer', d.singer);
    else if (d.dancer) dancer(d.dancer);
    else if ('any' in d) set('dancers', 'auto');
    else if (d.set) set('set', d.set);
    else if (d.seg === 'count') { if (s.dancers !== 'auto') safely(() => app.set('dancers', 'auto')); set('count', +d.v); }
    else if (d.seg) set(d.seg, +d.v);
    else if (d.sw === 'mic') { const want = !mic; b.disabled = true; const ok = await later(() => app.mic(want), false); b.disabled = false; mic = want && !!ok; if (want && !ok) toast('The browser did not lend us the microphone', null, 5000); render(); }
    else if (d.sw) set(d.sw, !s[d.sw]);
    else if (d.nudge) set('lyricOffset', Math.round(clamp(num(s.lyricOffset) + +d.nudge, -1, 1) * 10) / 10);
    else if ('zero' in d) set('lyricOffset', 0);
    else if (d.act === 'pop') pop();
    else if (d.act === 'full') full();
  });
  node.addEventListener('input', (e) => { const r = e.target.closest('[data-sl]'); if (r) set(r.dataset.sl, Math.round(+r.value * 100) / 100); });
  function dancer(id) {
    const s = S(), L = Array.isArray(s.dancers) ? s.dancers.slice() : []; if (s.singer === id) { toast(`${A[id].name} is singing`); return; }
    const i = L.indexOf(id); if (i >= 0) L.splice(i, 1); else if (L.filter((x) => x !== s.singer).length >= C.DANCERS.max) { toast('Four can dance. Tap one of them to let them go'); return; } else L.push(id);
    set('dancers', L);
  }
  function pop() { let w = true; safely(() => { w = app.popOut(); }); if (w === null || w === false) toast('The browser stopped the new window. Allow pop-ups for this page', null, 7000); }

  function render() {
    const s = S(), n = app.now || {}, cast = n.cast || {}, autoD = !Array.isArray(s.dancers), L = autoD ? (n.song && cast.dancers) || [] : s.dancers;
    for (const b of $$('[data-singer]')) { const id = b.dataset.singer; press(b, id === s.singer); setOn(b, 'is-now', s.singer === 'auto' && !!n.song && !juke(n) && cast.singer === id); }
    for (const b of $$('[data-dancer]')) { const id = b.dataset.dancer, busy = s.singer === id; press(b, !autoD && !busy && L.includes(id)); setOn(b, 'is-now', autoD && L.includes(id)); setOn(b, 'is-busy', busy); }
    press($('[data-any]'), autoD, 'yel'); const k = autoD ? num(s.count, C.DANCERS.usual) : L.filter((x) => x !== s.singer).length;
    out('dancers', autoD ? (k ? `${k}, others for every song` : 'nobody') : k ? 'only these' : 'nobody: tap the faces');
    for (const b of $$('[data-set]')) { press(b, b.dataset.set === s.set); setOn(b, 'is-now', s.set === 'auto' && !!n.song && cast.set === b.dataset.set); }
    for (const b of $$('[data-seg]')) { const v = b.dataset.seg === 'count' ? (autoD ? k : -1) : s[b.dataset.seg]; setAttr(b, 'aria-pressed', +b.dataset.v === +v); }
    for (const b of $$('[data-sw]')) setAttr(b, 'aria-checked', b.dataset.sw === 'mic' ? mic : !!s[b.dataset.sw]);
    for (const r of $$('[data-sl]')) { const v = num(s[r.dataset.sl]); if (Math.abs(+r.value - v) > 0.001) r.value = v; setFill(r, (v - r.min) / (r.max - r.min)); }
    out('lyricSize', Math.round(num(s.lyricSize, 1) * 100) + '%'); out('lyricPos', s.lyricPos < 0.2 ? 'at the top' : s.lyricPos > 0.8 ? 'at the bottom' : 'in between'); const o = num(s.lyricOffset); out('lyricOffset', Math.abs(o) < 0.05 ? 'on time' : `${Math.abs(o).toFixed(1)} s ${o > 0 ? 'later' : 'earlier'}`);
    setOn($('.po-wordset'), 'is-off', !s.lyrics); setHidden($('.po-meter'), !mic); stage();
  }
  const out = (k, t) => setText($(`[data-out="${k}"]`), t);
  function press(b, on, colour) { setOn(b, 'on', on); setAttr(b, 'aria-pressed', on); if (colour) setOn(b, colour, on); }
  function stage() {
    const g = app.stage || {}, on = !!g.connected; setOn($('.po-link'), 'is-on', on);
    setText($('.po-link span'), on ? `The stage window is connected${g.w ? `: ${g.w} x ${g.h}` : ''}${g.fps ? `, ${Math.round(g.fps)} frames a second` : ''}` : 'A clean picture for a television or a second screen. The sound stays here.');
    setText($('[data-act=pop] span'), on ? 'Bring it to the front' : 'Pop out the stage'); out('pophint', on ? (g.full ? 'It is full screen.' : 'Double-click it for full screen.') : 'Drag it to the other screen, then double-click it.');
  }
  const bar = $('.po-meter i'); let lev = 0;
  return {
    node, render, stage, show, pop, loadSets, get tab() { return tab; },
    micIs(on) { mic = !!on; render(); }, get micOn() { return mic; },
    /** every frame, only while the meter can be seen */
    tick(dt) { if (!mic || tab !== 'screen' || !node.offsetParent) return; const v = clamp(num(app.audio && app.audio.micLevel), 0, 1); lev = v > lev ? v : Math.max(v, lev - (dt || 0.016) * 2.5); const p = Math.round(lev * 100); if (bar._v !== p) { bar._v = p; bar.style.transform = `scaleX(${p / 100})`; } },
  };
}
