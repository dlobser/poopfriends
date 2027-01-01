// The control window (CONTRACT.md section 9). createUI(app) builds the desk into #ui.
//   index.js  the layout, the keys, messages, what main tells us       songs.js  the library       queue.js  who is up, and the jukebox
//   deck.js   transport, volumes, the buttons by hand                  show.js   everything that is set once                dom.js  small things
//   help.js   where karaoke songs come from
// Three layouts, chosen from the window: 'three' columns (songs, stage, show), 'two' (stage, and the rest behind tabs), 'one' (a phone held upright).
import { el, clamp, num, coarse, safely, setText, setOn, setHidden, setAttr, loadFaces, ICON, round } from './dom.js';
import { createSongs } from './songs.js';
import { createQueue } from './queue.js';
import { createDeck } from './deck.js';
import { createShow } from './show.js';
import { createHelp } from './help.js';

export function createUI(app) {
  const host = document.getElementById('ui'), C = app.catalog;
  const root = el(`<div class="po-root pf-table">
    <header class="po-head"><h1 class="pf-title yel">Pooraoke</h1><button type="button" class="pf-btn po-popb" data-top="pop">${ICON.screen}<span><b></b><small></small></span></button></header>
    <main class="po-mid"><div id="screen"></div></main>
    <div class="po-side"></div>
    <section class="pf-slab po-page po-fun" aria-label="By hand"><div class="po-body" data-scrolls></div></section>
    <nav class="po-nav" role="tablist">${[['songs', 'music', 'Songs'], ['queue', 'queue', 'Up next'], ['fun', 'poop', 'Poop!'], ['show', 'show', 'Show']].map(([a, i, t]) => `<button type="button" class="pf-btn po-quiet" role="tab" data-go="${a}" aria-selected="false">${ICON[i]}<span>${t}</span><em hidden></em></button>`).join('')}</nav>
    <button type="button" class="pf-btn icon paper po-small" data-top="small" aria-label="Make the picture small again" hidden>${ICON.close}</button>
    <div class="po-drop pf-table veil" hidden><p class="pf-plate big yel">Drop your songs here</p></div>
    <div class="pf-toast po-toast" role="status" hidden><span></span><button type="button" class="pf-btn mint sm"></button></div></div>`);
  if (window.pfClay) safely(() => root.querySelector('.po-head').prepend(window.pfClay.home()));       // the way back to the main page: the site's own, the same on every page
  host.textContent = ''; host.append(root);
  const $ = (s) => root.querySelector(s), screen = $('#screen'), mid = $('.po-mid'), side = $('.po-side'), fun = $('.po-fun .po-body'), popB = $('.po-popb');

  /* ------------------------------------------------------------ messages */
  const toastN = $('.po-toast'); let toastT = 0, toastDo = null;
  function toast(text, action, ms) {
    setText(toastN.firstElementChild, text); toastDo = action ? action.run : null; const b = toastN.lastElementChild; setHidden(b, !action); setText(b, action ? action.label : '');
    setHidden(toastN, false); clearTimeout(toastT); toastT = setTimeout(() => setHidden(toastN, true), ms || (action ? 8000 : 2600));
  }
  toastN.addEventListener('click', () => { setHidden(toastN, true); const f = toastDo; toastDo = null; if (f) f(); });

  /* ------------------------------------------------------------ the parts */
  const toSongs = () => { go('songs'); if (!coarse()) songs.input.focus(); };
  const help = createHelp(); root.append(help.node);
  const songs = createSongs({ app, toast, onHelp: help.open }), queue = createQueue({ app, toSongs }), deck = createDeck({ app, toast, toSongs, full }), show = createShow({ app, toast, full });
  mid.append(deck.node, deck.cues); root.insertBefore(songs.node, mid); side.append(queue.node, show.node);
  const pages = { songs: songs.node, queue: queue.node, fun: $('.po-fun'), show: show.node };
  let page = 'songs';
  function go(p) { page = p; for (const k in pages) setOn(pages[k], 'is-off', k !== p); for (const b of root.querySelectorAll('[data-go]')) { const on = b.dataset.go === p; setAttr(b, 'aria-selected', on); setOn(b, 'on', on); } if (p === 'songs') songs.refresh(); }
  $('.po-nav').addEventListener('click', (e) => { const b = e.target.closest('[data-go]'); if (b) go(b.dataset.go); });

  /* ------------------------------------------------------------ the picture: full screen, or the whole page where a browser has no full screen (an iPhone) */
  function big(on) { setOn(root, 'is-big', on); setHidden($('.po-small'), !on); layout(true); }
  async function full() {
    if (root.classList.contains('is-big')) { big(false); return; }
    if (document.fullscreenEnabled === false || !Element.prototype.requestFullscreen) { big(true); return; }
    try { await app.fullscreen(); } catch { big(true); }
  }
  root.addEventListener('click', (e) => { const b = e.target.closest('[data-top]'); if (b) { if (b.dataset.top === 'pop') show.pop(); else big(false); } if (e.detail > 0) { const a = document.activeElement; if (a && a.closest && a.closest('button') && root.contains(a)) a.blur(); } });      // a pressed button lets go of the keyboard, so that Space goes on meaning play
  root.addEventListener('change', (e) => { if (e.target.type === 'range' && !e.target.matches(':focus-visible')) e.target.blur(); });

  screen.addEventListener('dblclick', full);

  /* ------------------------------------------------------------ keys */
  const cueOf = new Map(C.CUE_IDS.map((id) => [C.CUES[id].key, id]));
  window.addEventListener('keydown', (e) => {
    if (help.isOpen || e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey) return; const t = e.target.closest ? e.target : document.body;
    if (e.key === 'Escape' && root.classList.contains('is-big')) { big(false); return; }
    if (t.closest('input:not([type=range]),textarea,select,[contenteditable]')) return;
    if (e.code === 'Space') { if (!t.closest('button,a,input')) { e.preventDefault(); if (!e.repeat) deck.toggle(); } return; }
    if (e.repeat) return; const c = cueOf.get(e.key.toLowerCase()); if (c) { e.preventDefault(); deck.cue(c); }
    if (e.key === '/') { e.preventDefault(); go('songs'); songs.input.focus(); }
  });

  /* ------------------------------------------------------------ songs dropped anywhere */
  let over = 0; const files = (e) => e.dataTransfer && [...e.dataTransfer.types].includes('Files'), dropN = $('.po-drop');
  window.addEventListener('dragenter', (e) => { if (!files(e)) return; e.preventDefault(); over++; setHidden(dropN, false); });
  window.addEventListener('dragover', (e) => { if (!files(e)) return; e.preventDefault(); e.dataTransfer.dropEffect = 'copy'; });
  window.addEventListener('dragleave', (e) => { if (!files(e)) return; over = Math.max(0, over - 1); if (!over || !e.relatedTarget) { over = 0; setHidden(dropN, true); } });
  window.addEventListener('drop', (e) => { if (!files(e)) return; e.preventDefault(); e.stopImmediatePropagation(); over = 0; setHidden(dropN, true); help.close(); const d = e.dataTransfer; go('songs'); songs.drop(d); });

  /* ------------------------------------------------------------ the layout */
  const px = (n) => Math.floor(n) + 'px'; let key = '';
  function layout(force) {
    const vv = window.visualViewport, zoomed = vv && vv.scale > 1.02, W = window.innerWidth, H = Math.round(vv && !zoomed ? Math.min(vv.height, window.innerHeight) : window.innerHeight), top = vv && !zoomed ? Math.round(vv.offsetTop) : 0;
    const a = document.activeElement, typing = !!a && a.matches && a.matches('.po-root input[type=text]') && coarse();
    const m = W >= 1060 && H >= 540 ? 'three' : W >= 640 && W > H * 1.08 ? 'two' : 'one', kb = m !== 'three' && typing && H < 520, isBig = root.classList.contains('is-big');
    const fs = m === 'three' ? clamp(Math.min(W / 88, H / 46), 14.5, 26) : m === 'two' ? clamp(H / 44, 14, 18) : W >= 640 ? 18 : 16, k = [W, H, top, m, kb, isBig].join();
    if (!force && k === key) return; key = k;
    let fw, fh; const gap = m === 'one' ? 8 : fs * 0.65, col = m === 'three' ? W - fs * (20.5 + 21.5) - gap * 4 : m === 'two' ? Math.min(W * 0.54, 1100) : W;
    if (m === 'three') { fw = col; fh = Math.min(fw * 9 / 16, H - fs * (3.4 + 10.8 + 8.2) - gap * 5); }
    else if (m === 'two') { fw = col; fh = Math.min(fw * 9 / 16, H - fs * (H >= 600 ? 23.5 : 8.2) - gap * 3); }
    else { fw = W; fh = kb ? H * 0.2 : Math.min(W * 9 / 16, H * (H < 700 ? 0.22 : 0.36)); }
    if (isBig) { fw = W; fh = H; }
    root.style.top = top + 'px'; root.style.height = H + 'px'; root.style.fontSize = fs.toFixed(2) + 'px'; root.style.setProperty('--gap', gap.toFixed(1) + 'px'); root.style.setProperty('--col', px(col)); root.style.setProperty('--fh', px(Math.max(60, fh)));
    const cuesUp = m === 'three' || (m === 'two' && H >= 600);
    for (const c of ['three', 'two', 'one']) setOn(root, 'is-' + c, c === m); setOn(root, 'is-kb', kb); setOn(root, 'is-low', H < 700 && m === 'one'); setOn(root, 'is-flat', m !== 'three' && H < 700); setOn(root, 'has-cues', cuesUp); setOn(root, 'is-tight', m === 'two' && W - col < 370);
        const at = cuesUp ? mid : fun; if (deck.cues.parentNode !== at) at.append(deck.cues); const va = cuesUp ? deck.node : fun; if (deck.vols.parentNode !== va) va.append(deck.vols);
    setHidden($('[data-go=fun]'), cuesUp); if (cuesUp && page === 'fun') go('songs');
    songs.layout(fs, m !== 'three');
  }
  if (window.visualViewport) { visualViewport.addEventListener('resize', () => layout()); visualViewport.addEventListener('scroll', () => layout()); }
  window.addEventListener('resize', () => layout());
  root.addEventListener('focusin', () => setTimeout(layout, 0)); root.addEventListener('focusout', () => setTimeout(layout, 0));
  root.addEventListener('scroll', () => { root.scrollTop = 0; root.scrollLeft = 0; });

  /* ------------------------------------------------------------ what is true now */
  function stage() {
    const g = app.stage || {}, on = !!g.connected; show.stage(); setOn(popB, 'mint', on); setOn(popB, 'yel', !on);
    setText(popB.querySelector('b'), on ? 'On the big screen' : 'Pop out the stage'); setText(popB.querySelector('small'), on && g.w ? `${g.w} x ${g.h}${g.fps ? ` - ${Math.round(g.fps)} a second` : ''}` : '');
    setAttr(popB, 'aria-label', on ? 'The stage window is connected: bring it to the front' : 'Pop out the stage');
  }
  function badge() { const n = (app.queue || []).length, b = $('[data-go=queue] em'); setText(b, String(n)); setHidden(b, !n); }
  function all() { songs.refresh(); queue.render(); deck.render(); show.render(); stage(); badge(); }

  go('songs'); show.show('friends'); layout(); songs.build(); all();
  function truth() { deck.render(); queue.render(); show.render(); songs.refresh(); badge(); }
  // main tells of a new song before app.now has it (that changes with its next frame), so what is on is watched as well
  let slow = 0, tries = 0, was = '', wasCast = '';
  function watch() { const n = app.now || {}, s = n.song, k = s ? `${s.id}|${s.by}|${s.dj}|${n.state}` : n.state; if (k !== was) { was = k; truth(); songs.started(); } }
  return {
    handle(events) {
      const T = new Set(); for (const e of events || []) if (e && e.type) { T.add(e.type); if (e.type === 'error') toast(e.text || 'Something went wrong', null, 6000); if (e.type === 'mic') show.micIs(e.on !== undefined ? e.on : app.now && app.now.mic); }
      const has = (...n) => n.some((x) => T.has(x));
      if (has('library')) { songs.library(); queue.render(); }
      if (has('song', 'play', 'pause', 'end', 'dj', 'queue', 'settings', 'measured', 'library')) truth(); else if (has('seek')) deck.tick();
      if (has('stage')) stage();
    },
    update(dt) {
      watch(); deck.tick(); queue.tick(); show.tick(dt);
      if ((slow += num(dt)) > 0.5) { slow = 0; stage(); const c = JSON.stringify((app.now || {}).cast || 0); if (c !== wasCast) { wasCast = c; deck.render(); show.render(); } if (tries < 8 && app.screen !== 'loading' && app.figures && app.figures.portrait) { tries++; loadFaces(app, root); } if (show.tab === 'set' && show.node.offsetParent) show.loadSets(); }
    },
    resize: () => layout(),
    progress() {},      // main's own veil lies over the picture until everything is loaded
    toast, go, songs, show, layout,
  };
}
