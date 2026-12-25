// The brush panel: a sheet of toilet paper hanging off its roll. Rolled up it is a slim strip with the
// four things you change most; unrolled it shows whatever the current tool cares about.
import { h, css } from './dom.js';
import { icon, swirl, symIcon } from './icons.js';
import { bristolArt, animalArt } from './art.js';
import { title } from './lettering.js';
import { slider, radios, tile } from './controls.js';
import { drawPat, patRadius } from './preview.js';
import { createPicker } from './picker.js';

const words = (list) => (v) => list[Math.min(list.length - 1, Math.floor(v * list.length))];
const SIZE = words(['Mouse', 'Cat', 'Dog', 'Dad', 'Elephant']);
const FLOW = words(['Shy', 'Steady', 'Urgent', 'Emergency']);
const SWARM = words(['A fly', 'A few', 'Too many', 'Call someone']);
const CORN = (v) => (v < 0.01 ? 'No corn' : v < 0.34 ? 'A kernel or two' : v < 0.7 ? 'Corny' : 'Mostly corn');
const SYM = [[1, 'Just one', 'No mirrors.'], [2, 'Mirror', 'What happens left happens right.'], ...[3, 4, 6, 8, 12].map((n) => [n, n + ' turns', n === 12 ? 'A mandala. Very calming.' : 'Copies around the middle.'])];
const CSS4 = (c, c2, mode) => mode === 'rainbow' ? 'conic-gradient(#ff5a5a,#ffd23f,#7ddc4a,#45c8e8,#a66be8,#ff5aa8,#ff5a5a)'
  : mode === 'mix' ? `linear-gradient(135deg, ${css(c)} 0 50%, ${css(c2)} 50%)` : css(c);

let gid = 0;
function dietArt(d) {
  if (d.colorMode === 'rainbow' || d.colorMode === 'mix') {
    const id = 'ppg' + gid++;
    const stops = d.colorMode === 'rainbow' ? ['#ff5a7a', '#ffb13f', '#ffe95a', '#6fdc7a', '#58b7f2', '#b07af0'] : [css(d.color), css(d.color), css(d.color2), css(d.color2)];
    const at = d.colorMode === 'rainbow' ? null : [0, 0.45, 0.6, 1];
    return swirl(`url(#${id})`, `<defs><linearGradient id="${id}" x1="0" y1="0" x2="0.3" y2="1">${stops.map((s, i) => `<stop offset="${at ? at[i] : i / (stops.length - 1)}" stop-color="${s}"/>`).join('')}</linearGradient></defs>`);
  }
  return swirl(css(d.color));
}

export function createBrushPanel(ui) {
  const { app, brush } = ui, { store, catalog } = app;
  const b = () => store.state.brush;

  /* head */
  const nameSlot = h('div', { class: 'pp-name' });
  const blurb = h('p', { class: 'pp-blurb' });
  const pat = h('canvas', { class: 'pp-pat' });
  const patIcon = h('span', { class: 'pp-paticon' });
  const patWrap = h('div', { class: 'pp-patwrap' }, pat, patIcon);
  const who = h('button', { type: 'button', class: 'pp-btn pink pp-who', 'aria-haspopup': 'dialog', onclick: () => { ui.sfx('click'); ui.openAnimals(who); } });

  /* consistency */
  const bristol = radios(ui, {
    label: 'Consistency', cls: 'pp-bristol',
    options: [1, 2, 3, 4, 5, 6, 7].map((n) => { const m = catalog.MATERIALS[catalog.bristolToMat(n)]; return { id: n, label: m.name, blurb: m.blurb, key: String(n), html: bristolArt(n) }; }),
    get: () => b().consistency, set: (n) => { brush.pickConsistency(n); ui.sfx(n < 2 ? 'pellet' : n < 6 ? 'squish' : 'splat', { wet: (n - 1) / 6, gain: 0.6 }); },
  });
  const bName = h('b'), bBlurb = h('span');
  const secC = h('section', null, h('h3', null, 'How is it today?'), bristol.el, h('p', { class: 'pp-cap' }, bName, ' ', bBlurb));

  /* colour */
  const own = h('button', { type: 'button', class: 'pp-sw own', 'aria-haspopup': 'dialog', 'aria-label': 'Mix your own colour', 'data-tip': 'Mix your own', 'data-blurb': 'Any colour. Two at once, or all of them.', onclick: () => { ui.sfx('click'); openColour(own); } }, h('i'));
  const sw = catalog.DIETS.map((d) => h('button', {
    type: 'button', role: 'radio', class: 'pp-sw', 'aria-label': d.name, 'data-tip': d.name, html: dietArt(d),
    onclick: () => { ui.sfx('click'); brush.pickDiet(d.id); ui.over.fact(d.fact, { name: d.name, art: dietArt(d) }); },
  }));
  const secCol = h('section', null, h('h3', null, 'What did you eat?'), h('div', { class: 'pp-diets', role: 'radiogroup', 'aria-label': 'What did you eat?' }, sw, own));

  /* sliders */
  const size = slider(ui, { label: 'How big', cls: 'size', get: () => b().size, set: (v) => brush.set('size', v), say: SIZE });
  const flow = slider(ui, { label: 'How much', get: () => b().flow, set: (v) => brush.set('flow', v), say: (v) => (store.state.tool === 'flies' ? SWARM(v) : FLOW(v)) });
  const corn = slider(ui, { label: 'Corn', cls: 'corn', get: () => b().corn, set: (v) => brush.set('corn', v < 0.02 ? 0 : v), say: CORN });
  const secS = h('section', { class: 'pp-sliders' }, size.el, flow.el, corn.el);

  /* extras */
  const fxB = [['glow', 'Glow', 'Radioactive. Lovely in the dark.'], ['sparkle', 'Glitter', 'You will never get it all out.'], ['steam', 'Steam', 'Fresh. Very fresh.']].map(([k, n, t]) => {
    const el = tile(k, n, () => { const v = !b()[k]; brush.set(k, v); ui.sfx(v ? { glow: 'zap', sparkle: 'sparkle', steam: 'whoosh' }[k] : 'click', { gain: 0.6 }); }, { blurb: t });
    el.dataset.fx = k;
    return el;
  });
  const secFx = h('section', { class: 'pp-fxsec' }, h('h3', null, 'Special sauce'), h('div', { class: 'pp-fx' }, fxB));
  const sym = radios(ui, {
    label: 'Symmetry', cls: 'pp-sym', options: SYM.map(([id, label, t]) => ({ id, label, blurb: t, html: symIcon(id) })),
    get: () => b().symmetry, set: (n) => brush.set('symmetry', n),
  });
  const secSym = h('section', null, h('h3', null, 'Copycats'), sym.el);

  const full = h('div', { class: 'pp-full pp-scroll' }, h('section', { class: 'pp-head' }, nameSlot, blurb, patWrap, who), secC, secCol, secS, secFx, secSym);

  /* the rolled-up strip */
  const mini = h('canvas', { class: 'pp-minipat' }), miniIcon = h('span', { class: 'pp-paticon' });
  const miniB = h('button', { type: 'button', class: 'pp-tile pp-mini', 'aria-label': 'Open the brush panel', 'data-tip': 'Brush', 'data-blurb': 'Everything about what comes out.', onclick: () => { ui.sfx('squish', { gain: 0.5 }); setOpen(true); } }, mini, miniIcon);
  const chipI = h('i');
  const chip = h('button', { type: 'button', class: 'pp-tile pp-chip', 'aria-haspopup': 'dialog', 'aria-label': 'Colour', 'data-tip': 'Colour', onclick: () => { ui.sfx('click'); openColour(chip); } }, chipI);
  const type = h('button', { type: 'button', class: 'pp-tile pp-typ', 'aria-label': 'Consistency', 'data-tip': 'Consistency', 'data-blurb': 'Poke for the next one.', onclick: () => { brush.pickConsistency(b().consistency % 7 + 1); ui.sfx('squish', { wet: b().consistency / 7, gain: 0.5 }); } });
  const size2 = slider(ui, { label: 'How big', cls: 'size', get: () => b().size, set: (v) => brush.set('size', v), say: SIZE });
  const whoB = tile('who', 'Who did it?', () => { ui.sfx('click'); ui.openAnimals(whoB); }, { blurb: 'Fifteen suspects.' });
  const slim = h('div', { class: 'pp-slim' }, miniB, chip, type, size2.el, whoB);

  const roll = h('button', { type: 'button', class: 'pp-roll', onclick: () => { ui.sfx('squish', { gain: 0.5 }); setOpen(!open); } }, h('span', { class: 'tube' }), h('span', { class: 'grip', html: icon('up') }));
  const el = h('aside', { class: 'pp-paper', 'aria-label': 'Brush' }, roll, h('div', { class: 'pp-hang' }, full, slim),
    h('span', { class: 'pp-torn', html: '<svg viewBox="0 0 276 14" preserveAspectRatio="none" aria-hidden="true"><path d="M1.500 0V7L10 11L21 6L34 12L47 7L58 11L73 6L86 12L99 8L112 12L127 6L141 11L153 7L168 12L181 7L196 11L209 6L222 12L236 7L249 12L262 7L274.500 10V0" fill="#fffdf7" stroke="#2b160b" stroke-width="3" vector-effect="non-scaling-stroke" stroke-linejoin="round"/></svg>' }));
  const scrim = h('div', { class: 'pp-scrim under', onpointerdown: (e) => { e.preventDefault(); setOpen(false); } });
  ui.root.append(scrim, el);
  el.addEventListener('transitionend', (e) => { if (e.target === el) ui.over.place(); });

  const more = () => el.classList.toggle('more', full.scrollHeight - full.scrollTop - full.clientHeight > 12);
  full.addEventListener('scroll', more, { passive: true });
  let open = false;
  function setOpen(v, quiet) {
    open = v;
    el.classList.toggle('open', v);
    scrim.classList.toggle('on', v && !ui.is('desk'));
    roll.setAttribute('aria-expanded', v);
    roll.setAttribute('aria-label', v ? 'Roll up the brush panel' : 'Unroll the brush panel');
    roll.dataset.tip = v ? 'Roll it up' : 'Unroll it';
    full.inert = !v; slim.inert = v;
    if (v && !ui.is('desk') && app.tools.cancel) app.tools.cancel();
    if (!quiet) { ui.over.closePops(); if (ui.is('desk')) ui.prefs.set('panel', v); }
    refresh();
  }

  /* colour pop-up */
  let live = null; // {refresh} while it is open
  function openColour(anchor) {
    let which = 'color';
    const picker = createPicker(ui, { get: () => b()[which], set: (c) => brush.setColor(which, c) });
    const modes = radios(ui, {
      label: 'Colours', cls: 'pp-modes',
      options: [['solid', 'One colour', 'M8 24H40'], ['mix', 'Two colours, streaky', 'M8 17H40|M8 31H40'], ['rainbow', 'All of them, in order', 'M8 14H40|M8 24H40|M8 34H40']].map(([id, label, d]) => ({
        id, label, html: `<svg viewBox="0 0 48 48" aria-hidden="true"><g stroke-linecap="round" fill="none">${d.split('|').map((p, i) => `<path d="${p}" stroke="#2b160b" stroke-width="12"/><path d="${p}" stroke="${{ solid: ['#9a5a2a'], mix: ['#9a5a2a', '#f58fa8'], rainbow: ['#f0596a', '#ffd23f', '#4fb9e6'] }[id][i]}" stroke-width="7"/>`).join('')}</g></svg>`,
      })),
      get: () => b().colorMode, set: (m) => { brush.set('colorMode', m); if (m !== 'mix') which = 'color'; picker.refresh(); r(); },
    });
    const c1 = h('button', { type: 'button', class: 'pp-two', 'aria-label': 'First colour', onclick: () => { ui.sfx('click'); which = 'color'; picker.refresh(); r(); } });
    const c2 = h('button', { type: 'button', class: 'pp-two', 'aria-label': 'Second colour', onclick: () => { ui.sfx('click'); which = 'color2'; picker.refresh(); r(); } });
    const pair = h('div', { class: 'pp-pair' }, c1, c2);
    function r() {
      modes.refresh();
      pair.hidden = b().colorMode !== 'mix';
      c1.style.background = css(b().color); c2.style.background = css(b().color2);
      c1.setAttribute('aria-pressed', which === 'color'); c2.setAttribute('aria-pressed', which === 'color2');
    }
    r();
    const l = ui.over.open({ id: 'colour', title: 'Mix it', anchor, scrim: !ui.is('desk'), cls: 'pp-colour', body: [picker.el, modes.el, pair], onClose: () => { live = null; } });
    if (l) live = { refresh() { picker.refresh(); r(); } };
  }

  let shownTool = null;
  function refresh() {
    const t = brush.tool(), uses = t.uses, st = b(), animal = brush.animal(), diet = brush.diet();
    const has = (k) => uses.includes(k);
    el.style.setProperty('--poo', css(st.color));
    if (shownTool !== t.id) {
      shownTool = t.id;
      nameSlot.replaceChildren(title(t.name));
      blurb.textContent = t.blurb;
    }
    secC.hidden = type.hidden = !has('consistency');
    secCol.hidden = chip.hidden = !has('color');
    size.el.hidden = size2.el.hidden = !has('size'); flow.el.hidden = !has('flow'); corn.el.hidden = !has('corn');
    secFx.hidden = !has('fx'); secSym.hidden = !has('symmetry');
    bristol.refresh(); sym.refresh(); size.refresh(); size2.refresh(); flow.refresh(); corn.refresh();
    flow.el.querySelector('b').textContent = t.id === 'flies' ? 'How many' : 'How much';
    const m = catalog.MATERIALS[catalog.bristolToMat(st.consistency)];
    bName.textContent = `${st.consistency}. ${m.name}.`; bBlurb.textContent = ui.is('port') ? m.blurb : '';
    if (type.dataset.n !== String(st.consistency)) { type.dataset.n = st.consistency; type.innerHTML = bristolArt(st.consistency); type.setAttribute('aria-label', `Consistency: ${m.name}. Press for the next one`); }
    sw.forEach((s, i) => { const on = !!diet && catalog.DIETS[i].id === diet.id; s.setAttribute('aria-checked', on); });
    own.classList.toggle('on', !diet && !animal);
    chipI.style.background = CSS4(st.color, st.color2, st.colorMode);
    fxB.forEach((f) => f.setAttribute('aria-pressed', !!st[f.dataset.fx]));
    const key = animal ? animal.id : '';
    if (who.dataset.k !== key || !who.firstChild) {
      who.dataset.k = key;
      who.innerHTML = animal ? animalArt(animal.id) : icon('who');
      who.append(animal ? `${animal.name} did it` : 'Who did it?');
      whoB.innerHTML = animal ? animalArt(animal.id) : icon('who');
    }
    // tools that make paint show paint; the others show themselves inside a ring of the right size
    const makes = has('color') && t.id !== 'stink';
    for (const i of [patIcon, miniIcon]) { i.hidden = makes; if (!makes && i.dataset.t !== t.id) { i.dataset.t = t.id; i.innerHTML = icon(t.id); } }
    patIcon.style.setProperty('--ring', has('size') ? patRadius(st.size, 78) * 2 + 8 + 'px' : '0px');
    if (open) { if (makes) drawPat(pat, 236, 78, st, t.id, animal); else clear(pat); }
    if (makes) drawPat(mini, 40, 40, { ...st, size: 0.25 + st.size * 0.7, flow: st.flow * 0.5, corn: st.corn * 0.3, sparkle: false, steam: false }, t.id, animal); else clear(mini);
    if (open) more();
    if (live) live.refresh();
  }
  const clear = (c) => c.getContext('2d').clearRect(0, 0, c.width, c.height);

  let queued = false;
  const later = () => { if (!queued) { queued = true; queueMicrotask(() => { queued = false; refresh(); }); } };
  store.on('brush', later);
  store.on('tool', later);
  return { el, setOpen, refresh, more, get open() { return open; } };
}
