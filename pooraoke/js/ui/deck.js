// What is used while a song runs: the transport under the stage, the two volumes, and the big buttons that set the friends off by hand.
import { el, esc, clamp, num, safely, setText, setHtml, setOn, setAttr, setFill, clock, juke, round, ICON } from './dom.js';

const CUE_COLOUR = { poop: 'tan', squirt: 'yel', flood: 'teal', fart: 'mint', jump: 'sky', spin: 'pur', cheer: 'pink', mop: 'paper' };

export function createDeck({ app, toast, toSongs, full }) {
  const C = app.catalog;
  const node = el(`<section class="pf-slab po-deck" aria-label="Now playing">
    <div class="po-deckrow">${round('restart', 'restart', 'From the start')}<button type="button" class="pf-btn icon pink po-playb" data-act="play" aria-label="Play">${ICON.play}</button>${round('skip', 'skip', 'Next in the queue')}
      <div class="po-now" aria-live="polite"><b></b><small></small></div>${round('full', 'full', 'Full screen here')}</div>
    <div class="po-seek"><output>0:00</output><input class="pf-slider yel" type="range" min="0" max="1" step="0.1" value="0" aria-label="Where the song is"><output>0:00</output></div></section>`);
  const vols = el(`<div class="po-vols">${[['music', 'music', 'Music', 'sky'], ['fx', 'fart', 'Poop sounds', 'tan']].map(([b, i, t, c]) => `<div class="po-vol"><button type="button" class="po-bare" data-mute="${b}" aria-label="${t}: silent or not" title="${t}">${ICON[i]}</button><span>${t}</span><input class="pf-slider ${c}" type="range" min="0" max="1" step="0.02" data-bus="${b}" aria-label="${t}: how loud"></div>`).join('')}</div>`);
  node.append(vols);
  const cues = el(`<section class="po-cues" aria-label="By hand">${C.CUE_IDS.map((id) => `<button type="button" class="pf-btn po-cue ${CUE_COLOUR[id] || 'paper'}" data-cue="${id}">${ICON[id] || ICON.cheer}<b>${esc(C.CUES[id].name)}</b><kbd class="pf-key">${esc(C.CUES[id].key.toUpperCase())}</kbd></button>`).join('')}</section>`);
  const $ = (s) => node.querySelector(s), playB = $('.po-playb'), title = $('.po-now b'), sub = $('.po-now small'), range = $('.po-seek input'), [t0, t1] = node.querySelectorAll('output'), skipB = $('[data-act=skip]'), restB = $('[data-act=restart]');

  const now = () => app.now || {};
  const ready = () => !!now().song;
  /** the one big button: whatever a person would mean by it just then */
  function toggle() {
    const n = now(), Q = app.queue || []; if (n.state === 'loading') return;
    if (!n.song || n.state === 'ended') { if (Q.length) safely(() => app.next()); else if (n.song) safely(() => app.restart()); else { toast('Pick a song first'); toSongs(); } return; }
    safely(() => app.toggle());
  }
  node.addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return; const a = b.dataset.act;
    if (a === 'play') toggle(); else if (a === 'restart') safely(() => app.restart()); else if (a === 'skip') safely(() => app.next()); else if (a === 'full') full();
  });

  /* ---- the groove with the song on it: while a finger drags it only the time changes; the song jumps when the finger lets go */
  let drag = false;
  range.addEventListener('input', () => { drag = true; tick(); });
  const go = () => { if (!drag) return; drag = false; const v = +range.value; range._v = v; safely(() => app.seek(v)); };
  range.addEventListener('change', go); range.addEventListener('pointerup', () => setTimeout(go, 0)); range.addEventListener('blur', go);
  range.addEventListener('keydown', (e) => { const d = { ArrowLeft: -5, ArrowDown: -5, ArrowRight: 5, ArrowUp: 5, PageDown: -20, PageUp: 20 }[e.key]; if (!d || !ready()) return; e.preventDefault(); safely(() => app.seek(clamp(num(now().t) + d, 0, num(now().duration)))); });

  /* ---- volumes */
  const vol = (b) => num(app.save && app.save.vol && app.save.vol[b], 0.7), was = {};
  const setVol = (b, v) => { safely(() => app.setVolume(b, v)); showVols(v, b); };
  function showVols(v, b) { for (const r of vols.querySelectorAll('input')) { const x = r.dataset.bus === b ? v : vol(r.dataset.bus); if (Math.abs(+r.value - x) > 0.001) r.value = x; setFill(r, x); setOn(r.parentNode, 'is-mute', x < 0.01); } }
  vols.addEventListener('input', (e) => { const r = e.target.closest('input'); if (r) setVol(r.dataset.bus, +r.value); });
  vols.addEventListener('click', (e) => { const m = e.target.closest('[data-mute]'); if (!m) return; const b = m.dataset.mute, v = vol(b); if (v > 0.01) { was[b] = v; setVol(b, 0); } else setVol(b, was[b] || 0.6); });

  /* ---- by hand */
  function cue(name) {
    const b = cues.querySelector(`[data-cue="${name}"]`), n = now();
    if (n.song && n.state === 'paused' && name !== 'mop') { toast('They are holding still. Press play first'); return; }
    safely(() => app.cue(name)); if (b) { setOn(b, 'on', true); clearTimeout(b._off); b._off = setTimeout(() => setOn(b, 'on', false), 420); }      // it happens on the next beat: stay pressed about that long
  }
  // on the way down, not up: this is an instrument
  cues.addEventListener('pointerdown', (e) => { const b = e.target.closest('[data-cue]'); if (!b || e.button || (e.pointerType !== 'mouse' && cues.closest('[data-scrolls]'))) return; b._down = performance.now(); cue(b.dataset.cue); });
  cues.addEventListener('click', (e) => { const b = e.target.closest('[data-cue]'); if (!b) return; if (b._down && performance.now() - b._down < 1500) { b._down = 0; return; } cue(b.dataset.cue); });

  /* ---- the words on it */
  function render() {
    const n = now(), s = n.song, A = C.ANIMALS, who = n.cast && n.cast.singer && A[n.cast.singer] ? A[n.cast.singer].name : '';
    setText(title, s ? s.title || 'A song' : n.state === 'loading' ? 'Getting the song ready' : 'Nothing is playing');
    const bits = !s ? [n.state === 'loading' ? 'One moment' : (app.queue || []).length ? 'Press play to start the queue' : 'Pick a song to begin'] : juke(n) ? [s.artist, 'the jukebox is playing'] : [s.by ? `${s.by} sings${who ? ' as ' + who : ''}` : who ? `${who} sings` : '', s.artist];
    setText(sub, bits.filter(Boolean).join(' - ')); setOn(node, 'is-none', !s);
    for (const b of [restB, range]) b.disabled = !s; skipB.disabled = !s && !(app.queue || []).length; showVols(); tick();
  }
  /** every frame */
  function tick() {
    const n = now(), d = Math.max(0.1, num(n.duration, 0.1)), on = !!n.playing, load = n.state === 'loading';
    if (range._d !== d) { range._d = d; range.max = d; range._v = -1; }
    const t = drag ? +range.value : clamp(num(n.t), 0, d);
    if (!drag && Math.abs(num(range._v, -1) - t) > 0.09) { range._v = t; range.value = t; }
    const s = clock(t); setText(t0, s); setText(t1, clock(n.song ? n.duration : 0)); setFill(range, n.song ? t / d : 0); setAttr(range, 'aria-valuetext', s);
    setHtml(playB, load ? ICON.wait : on ? ICON.pause : ICON.play); setAttr(playB, 'aria-label', load ? 'Getting the song ready' : on ? 'Pause' : 'Play'); setOn(playB, 'is-load', load);
    setOn(cues, 'is-still', !!n.song && n.state === 'paused');
  }
  return { node, vols, cues, cue, toggle, render, tick };
}
