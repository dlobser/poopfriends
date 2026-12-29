// The editor: the page around the film (CONTRACT.md section 7). createUI(app) builds it into #ui.
//   index.js   the layout, the transport, the keys, messages        editor.js  the script box: text, completion, what is wrong
//   pad.js     a game controller
//   panels.js  cast, set, music, shape, films, video, how-to        lines.js   reading and rewriting set-up lines        dom.js  small things
// Three layouts, chosen from the window: a phone (film above, script below), a wide window, and a wide window with room for the panel to stay open.
import { el, clamp, coarse, onCoarse, safely, setText, setOn, setHidden, btn, round, clock, ICON } from './dom.js';
import { createEditor } from './editor.js';
import { createPanels } from './panels.js';
import { createPad } from './pad.js';

export function createUI(app) {
  const host = document.getElementById('ui'), F = app.catalog.FORMATS;
  const root = el(`<div class="ps-root pf-table">
    <header class="ps-head">
      <button type="button" class="pf-btn ps-quiet ps-name" data-act="films" aria-label="My films"><b></b>${ICON.down}</button>
      <button type="button" class="pf-btn pur ps-btn ps-surprise" data-act="surprise" aria-label="Surprise me">${ICON.dice}<span>Surprise me</span></button>
      <button type="button" class="pf-btn sky ps-btn ps-helpb" data-act="help" aria-label="How to">${ICON.help}<span>How to</span></button>
      <button type="button" class="pf-btn yel ps-btn ps-video" data-act="share">${ICON.film}<span>Video<em> and link</em></span></button></header>
    <section class="ps-film" aria-label="The film"><div id="screen"><div class="pf-btn icon pink ps-tap" hidden>${ICON.play}</div></div>
      <div class="ps-trans">${round('top', 'top', 'From the start')}<button type="button" class="pf-btn icon pink ps-round is-play" data-act="play" aria-label="Play">${ICON.play}</button>
        <div class="ps-scrub"><input class="pf-slider yel" type="range" min="0" max="1" step="0.01" value="0" aria-label="Where the film is"><output>0:00 / 0:00</output></div>
        <button type="button" class="pf-btn icon ps-round ps-quiet ps-hereb" data-act="here" aria-label="Play from this line" title="Play from this line">${ICON.here}</button>${round('full', 'full', 'Full screen')}</div></section>
    <nav class="ps-tools" aria-label="Around the script">${[['build', 'plus', 'Line'], ['cast', 'cast', 'Cast'], ['set', 'set', 'Set'], ['music', 'music', 'Music'], ['shape', 'shape', 'Shape']].map(([a, i, t]) => `<button type="button" class="pf-btn ps-tool ${a === 'build' ? 'mint' : 'ps-quiet'} is-${a}" data-act="${a}" aria-pressed="false">${ICON[i]}<span>${t}</span></button>`).join('')}</nav>
    <div class="pf-toast ps-toast" role="status" hidden><span></span><button type="button" class="pf-btn mint ps-btn"></button></div></div>`);
  if (window.pfClay) root.querySelector('.ps-head').prepend(window.pfClay.home());      // the way back to the main page: the site's own, the same on every page
  host.textContent = ''; host.append(root);
  const $ = (s) => root.querySelector(s), screen = $('#screen'), range = $('.ps-scrub input'), out = $('.ps-scrub output'), playB = $('[data-act=play]'), tap = $('.ps-tap'), tools = $('.ps-tools');

  /* ------------------------------------------------------------ the text and the film it makes */
  // The film is made again on every change. If that ever takes long (a slow phone, a long script) it waits for a gap in the typing instead of holding up letters.
  let pend = null, pendT = 0, cost = 0, panelT = 0;
  function flush() {
    if (pend == null) return; const t = pend; pend = null; clearTimeout(pendT); const t0 = performance.now();
    safely(() => app.setText(t)); cost = cost * 0.5 + (performance.now() - t0) * 0.5; ed.setProgram(app.program); soon();
  }
  const soon = () => { clearTimeout(panelT); panelT = setTimeout(() => panels.refresh(), 250); };
  const onText = (t) => { pend = t; clearTimeout(pendT); if (cost < 10) flush(); else pendT = setTimeout(flush, 140); note(false); };
  window.addEventListener('pagehide', () => { flush(); safely(() => app.saveNow()); });

  let phone = false, H0 = 0, W0 = 0, kb = false, key = '';
  const chipsMode = () => coarse() || phone;
  const ed = createEditor({ app, root, chipsMode, onText, fresh() { flush(); return app.program; }, onPlay: (how) => (how === 'here' ? playHere() : toggle()), onFocus: () => layout() });
  $('.ps-film').after(ed.box); root.insertBefore(ed.chips, $('.ps-toast'));
  const showName = () => { const f = ((app.save && app.save.films) || []).find((q) => q.id === app.save.current); setText($('.ps-name b'), f ? f.name : 'A film'); };
  function showFilm() { pend = null; clearTimeout(pendT); const t = String(app.text || '').replace(/\r\n?/g, '\n'); if (t !== ed.text) ed.load(t); ed.setProgram(app.program); showName(); soon(); }
  const panels = createPanels({ app, ed, root, flush, toast, layout, showFilm, showName, playHere,
    tools: (n) => { for (const b of tools.children) { const on = b.dataset.act === n; setOn(b, 'on', on); if (b._p !== on) { b._p = on; b.setAttribute('aria-pressed', on); } } },
    busy(on) { root.classList.toggle('is-rec', on); for (const n of [$('.ps-head'), ed.box, tools, $('.ps-trans')]) n.inert = on; layout(); } });
  root.insertBefore(panels.node, $('.ps-toast'));

  /* ------------------------------------------------------------ transport */
  const busy = () => panels.busy || !!(app.film && app.film.busy);
  function toggle() { if (busy()) return; flush(); note(false, true); safely(() => (app.playing ? app.pause() : app.play())); }
  function playHere() {
    if (busy()) return; flush(); const L = (app.program && app.program.lines) || [], at = ed.caretLine;
    const l = L.slice(at).find((q) => q.t0 >= 0) || L.slice(0, at).reverse().find((q) => q.t0 >= 0); safely(() => app.play(l ? l.t0 : 0));
  }
  let scrub = null;
  range.addEventListener('input', () => { if (busy()) return; if (!scrub) { flush(); scrub = { was: app.playing }; safely(() => app.pause()); } const v = +range.value; safely(() => app.seek(v)); });
  const letGo = () => { if (!scrub) return; const w = scrub.was; scrub = null; if (w && app.time < app.duration - 0.05) safely(() => app.play()); };
  range.addEventListener('change', letGo); range.addEventListener('pointerup', () => setTimeout(() => { letGo(); range.blur(); }, 0)); range.addEventListener('blur', letGo);
  function full() {
    const s = document.getElementById('sheet');
    if (s && s.requestFullscreen && document.fullscreenEnabled !== false) { const p = safely(() => app.fullscreen(), null); if (p && p.catch) p.catch(() => big(true)); } else big(!root.classList.contains('is-big'));
  }
  /** Where a page may not go full screen (an iPhone): the film takes the whole page instead. */
  function big(on) { root.classList.toggle('is-big', on); layout(); }

  const ACT = { play: toggle, top() { if (!busy()) { flush(); safely(() => app.play(0)); } }, here: playHere, full, surprise() { note(false, true); panels.surprise(); if (panels.name && panels.name !== 'cast') panels.close(); }, films: () => panels.toggle('films'), help: () => panels.toggle('help'), share: () => panels.toggle('share') };
  for (const n of ['build', 'cast', 'set', 'music', 'shape']) ACT[n] = () => panels.toggle(n);
  root.addEventListener('click', (e) => {
    if (e.target.closest('#sheet')) { toggle(); return; }
    const b = e.target.closest('[data-act]'); if (b && !panels.node.contains(b) && ACT[b.dataset.act]) ACT[b.dataset.act]();
  });
  root.addEventListener('mousedown', (e) => { if (e.target.closest('.ps-film button,#sheet,.ps-tools button')) e.preventDefault(); });       // the caret stays where it is (and a phone's keyboard up)
  window.addEventListener('keydown', (e) => {
    if (e.defaultPrevented || busy()) return;
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') { e.preventDefault(); if (e.shiftKey) playHere(); else toggle(); return; }
    if (e.key === 'Escape') { if (root.classList.contains('is-big')) big(false); else if (panels.name) panels.close(); return; }
    const free = !e.target.closest || !e.target.closest('input,textarea,button,a'); if (e.code === 'Space' && free && !e.repeat) { e.preventDefault(); toggle(); }
  });

  /* ------------------------------------------------------------ messages */
  const toastN = $('.ps-toast'); let toastT = 0, toastDo = null;
  function toast(text, action) { toastN.firstElementChild.textContent = text; toastDo = action ? action.run : null; const b = toastN.lastElementChild; setHidden(b, !action); b.textContent = action ? action.label : ''; setHidden(toastN, false); clearTimeout(toastT); toastT = setTimeout(() => setHidden(toastN, true), action ? 9000 : 2600); }
  toastN.lastElementChild.addEventListener('click', () => { setHidden(toastN, true); const f = toastDo; toastDo = null; if (f) f(); });
  /** The one line of words on a first visit. It goes when somebody types, or plays with something. */
  function note(on, soft) { if (!on && ed.note.hidden) return; if (soft && app.time < 1) return; ed.note.textContent = 'The film is these words. Change anything!'; setHidden(ed.note, !on); }

  /* ------------------------------------------------------------ the layout */
  function layout() {
    const vv = window.visualViewport, zoomed = vv && vv.scale > 1.02, W = window.innerWidth, H = Math.round(vv && !zoomed ? Math.min(vv.height, window.innerHeight) : window.innerHeight), top = vv && !zoomed ? Math.round(vv.offsetTop) : 0;
    const typing = ed.focused() && ed.ta.inputMode !== 'none';
    if (W !== W0) { W0 = W; H0 = H; } H0 = typing ? Math.max(H0, H) : Math.max(H, window.innerHeight);
    const was = phone; phone = W < 620 || W < 820 && H0 > W * 1.15; kb = typing && H0 - H > 130 && chipsMode();
    const f = F[app.format] || F.upright, ar = f.w / f.h, room = H - 24 - 68, dock = !phone && H >= 480 && W - clamp(room * ar, 326, W * 0.46) - 330 >= 420, big = root.classList.contains('is-big'), strip = phone && !big && (kb || !!panels.name);
    let fw, fh;
    if (big) { fw = W; fh = H - 76; }
    else if (strip) { fh = kb ? clamp(H * 0.28, 84, 168) : clamp(H * 0.25, 110, 230); fw = fh * ar; if (fw > W * 0.56) { fw = W * 0.56; fh = fw / ar; } }
    else if (phone) { fh = Math.min(H * (W > 560 ? 0.47 : H < 620 ? 0.36 : H < 720 ? 0.39 : 0.42), W / ar); fw = W; }      // a narrow phone's head has two rows: the film gives way, not the script
    else { fw = clamp(room * ar, 326, W * (dock ? 0.46 : 0.5)); fh = Math.min(room, fw / ar); }
    const chipsOn = chipsMode() && ed.focused() && !panels.busy && !big && !panels.name, k = [W, H, top, phone, kb, dock, big, fw | 0, fh | 0, chipsOn, !!panels.name].join();
    if (k === key) return; key = k;
    root.style.top = top + 'px'; root.style.height = H + 'px'; root.style.setProperty('--fw', Math.floor(fw) + 'px'); root.style.setProperty('--fh', Math.floor(fh) + 'px');
    root.classList.toggle('is-phone', phone); root.classList.toggle('is-wide', !phone); root.classList.toggle('is-tight', phone || W - fw < 800); root.classList.toggle('is-dock', dock); root.classList.toggle('is-twin', phone ? W <= 560 : W - fw < 450); root.classList.toggle('is-kb', kb); root.classList.toggle('is-strip', strip); root.classList.toggle('is-short', !phone && H < 430); root.classList.toggle('is-low', !phone && H < 270);
    setHidden(ed.chips, !chipsOn); panels.setDock(dock); if (was !== phone) ed.mode(); ed.place(); if (ed.focused()) ed.reveal();
  }
  onCoarse(() => { ed.mode(); layout(); });
  if (window.visualViewport) { visualViewport.addEventListener('resize', layout); visualViewport.addEventListener('scroll', layout); }
  // Nothing but the insides of the panels scrolls: a finger that starts anywhere else, or on something with nowhere to go, does not drag the page about.
  root.addEventListener('touchmove', (e) => {
    if (e.touches.length > 1 || e.target.closest('input')) return;
    for (let n = e.target; n && n !== root; n = n.parentElement) if (n.dataset && 'scrolls' in n.dataset && (n.scrollHeight > n.clientHeight + 1 || n.scrollWidth > n.clientWidth + 1)) return;
    if (e.cancelable) e.preventDefault();
  }, { passive: false });
  root.addEventListener('scroll', () => { root.scrollTop = 0; root.scrollLeft = 0; });
  window.addEventListener('scroll', () => { if (window.scrollY && !(window.visualViewport && visualViewport.offsetTop)) window.scrollTo(0, 0); });

  /* ------------------------------------------------------------ every frame */
  function update() {
    const t = app.time || 0, d = Math.max(0.1, app.duration || 1), P = !!app.playing;
    if (range._d !== d) { range._d = d; range.max = d; } if (!scrub && Math.abs((range._v || 0) - t) > 0.02) { range.value = t; range._v = t; const p = clamp(t / d, 0, 1) * 100; range.style.setProperty('--p', p.toFixed(1) + '%'); }
    if (scrub) { range._v = -1; range.style.setProperty('--p', (clamp(t / d, 0, 1) * 100).toFixed(1) + '%'); }
    const s = `${clock(Math.min(t, d))} / ${clock(d)}`; if (out._t !== s) { setText(out, s); range.setAttribute('aria-valuetext', s); }
    if (playB._p !== P) { playB._p = P; playB.innerHTML = P ? ICON.pause : ICON.play; playB.setAttribute('aria-label', P ? 'Pause' : 'Play'); }
    setHidden(tap, P || !!scrub || busy() || (t > 0.02 && t < d - 0.05)); ed.lit(P || t > 0.02 && t < d - 0.05 ? (app.line == null ? -1 : app.line) : -1);
  }
  layout();
  createPad({ app, ed, panels, root, toast, toggle, playHere, full, big, busy, flush });
  return {
    show(what, data) { showFilm(); layout(); update(); if (data && data.first && !(app.save && app.save.seen && app.save.seen.note)) { note(true); if (app.save) (app.save.seen = app.save.seen || {}).note = 1; } },
    update, resize: layout, progress() {},
    handle(events) { for (const e of events || []) if (e && e.type === 'film') showFilm(); update(); },
    editor: ed, panels,
  };
}
