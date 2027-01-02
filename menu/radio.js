// The radio on the main page (2026-12-31). The owner: "you made a poop friends soundtrack - can you add a little radio player on top
// that lets you play a song, skip forward and back, and see the track title."
// It plays the songs in /radio/ (smaller copies, 80 kbit/s, of the album in soundtrack/: the songs of every game, about four minutes
// each; made 2026-12-31 with ffmpeg, the full-quality album is not on the site), in a shuffled order that a visit keeps, one song
// after another. Nothing sounds until Play is pressed. The clay of the radio is pressed by menu/arcade.js; this is what lies over it: three
// buttons, the title, a lamp, and the pointer of the volume knob (the owner, 2027-01-01: "it looks like there's a volume knob, but it's
// not functional. Make it functional"). All sizes are in units of the sheet: arcade.js sets --u, the pixels in one unit.
import { TRACKS } from './radio-tracks.js';

const KEEP = 'pfRadio', LOUD = 'pfRadioVol', FROM = '/radio/';
const ICON = {
  prev: '<path d="M5 5h3.4v14H5zM20 5v14L9.6 12z"/>', next: '<path d="M15.6 5H19v14h-3.4zM4 5v14l10.4-7z"/>',
  play: '<path d="M7.5 4.2v15.6L20.5 12z"/>', pause: '<path d="M6 5h4.4v14H6zM13.6 5H18v14h-4.4z"/>',
};
const CSS = `
#sheet .radio{position:absolute;display:block}
.radio .rb{position:absolute;margin:0;padding:0;border:0;border-radius:50%;background:none;cursor:pointer;-webkit-appearance:none;appearance:none;touch-action:manipulation;display:grid;place-items:center;-webkit-tap-highlight-color:transparent}
.radio .rb svg{width:46%;height:46%;fill:#3A1C2C;pointer-events:none;filter:drop-shadow(0 1px 0 rgba(255,250,232,.5))}
.radio .rb:hover svg{fill:#000}
.radio .rb:active svg{transform:translateY(calc(var(--u)*.3))}
.radio .rb:is(:focus-visible,.pf-padmark){outline:3px dashed #F8BC34!important;outline-offset:-1px}
.radio .rd{position:absolute;box-sizing:border-box;overflow:hidden;white-space:nowrap;color:#FFD98A;font-weight:700;letter-spacing:.02em;padding:0 calc(var(--u)*1.3)}
.radio .rd span{display:inline-block;opacity:.72;transition:opacity .2s}
.radio.on .rd span{opacity:1}
.radio .rd span.run{animation:radioRun 9s ease-in-out infinite alternate}
.radio.off .rd{color:#F3B3BC}
@keyframes radioRun{0%,16%{transform:translateX(0)}84%,100%{transform:translateX(var(--over))}}
.radio .led{position:absolute;border-radius:50%;background:#6b2a26;box-shadow:inset 0 calc(var(--u)*.3) calc(var(--u)*.4) rgba(0,0,0,.45)}
.radio.on .led{background:#ff5d4a;box-shadow:0 0 calc(var(--u)*1.6) calc(var(--u)*.5) rgba(255,93,74,.75),inset 0 calc(var(--u)*-.3) calc(var(--u)*.4) rgba(120,10,0,.35)}
.radio .rk{position:absolute;border-radius:50%;cursor:grab;touch-action:none;-webkit-tap-highlight-color:transparent;user-select:none;-webkit-user-select:none}
.radio .rk.held{cursor:grabbing}
.radio .rk.fixed{cursor:default}
.radio .rk i{position:absolute;left:19%;top:19%;width:62%;height:62%;border-radius:50%;pointer-events:none;transition:transform .08s linear}
.radio .rk i::after{content:"";position:absolute;left:50%;top:7%;width:calc(var(--u)*.7);height:40%;margin-left:calc(var(--u)*-.35);border-radius:calc(var(--u)*.35);background:#F6EBD6;box-shadow:0 0 0 calc(var(--u)*.14) rgba(30,14,24,.55)}
.radio .rk:is(:focus-visible,.pf-padmark){outline:3px dashed #F8BC34!important;outline-offset:-3px}
@media (prefers-reduced-motion:reduce){.radio .rk i{transition:none}.radio .rd span.run{animation:none}.radio .rd{text-overflow:ellipsis}.radio .rd span{display:inline}}
`;

const shuffled = (n) => { const a = Array.from({ length: n }, (_, i) => i); for (let i = n - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

/** the radio: `el` goes into the sheet, `lay(l)` puts its parts where the clay is. One for the page; a new drawing of the sheet keeps it (and the song). */
export function createRadio() {
  const st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);
  const el = document.createElement('div'); el.className = 'radio'; el.setAttribute('role', 'group'); el.setAttribute('aria-label', 'Poop Friends radio: the songs from the games');
  const button = (id, label) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'rb ' + id; b.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true">${ICON[id]}</svg>`; b.title = label; b.setAttribute('aria-label', label); el.appendChild(b); return b; };
  const prev = button('prev', 'The song before'), play = button('play', 'Play'), next = button('next', 'The next song');
  const disp = document.createElement('div'); disp.className = 'rd'; disp.setAttribute('aria-live', 'polite'); const words = document.createElement('span'); disp.appendChild(words); el.appendChild(disp);
  const led = document.createElement('i'); led.className = 'led'; el.appendChild(led);
  const knob = document.createElement('div'); knob.className = 'rk'; knob.appendChild(document.createElement('i')); el.appendChild(knob);

  // the order of the songs, and where we are in it: kept for the visit, so that coming back from a game finds the same song waiting
  let order = null, at = 0;
  try { const k = JSON.parse(sessionStorage.getItem(KEEP) || 'null'); if (k && Array.isArray(k.order) && k.order.length === TRACKS.length && k.order.every((i) => TRACKS[i])) { order = k.order; at = Math.max(0, Math.min(order.length - 1, k.at | 0)); } } catch { /* a new order */ }
  if (!order) order = shuffled(TRACKS.length);
  const keep = () => { try { sessionStorage.setItem(KEEP, JSON.stringify({ order, at })); } catch { /* no storage */ } };
  const audio = new Audio(); audio.preload = 'none';
  let loaded = -1, want = false, bad = 0;
  const track = () => TRACKS[order[at]];

  /** the words in the window: the game and the song; they run to and fro if they do not fit */
  function show(text) {
    const t = track(); words.textContent = text || `${t[1]} \u00B7 ${t[2]}`; words.classList.remove('run'); words.style.removeProperty('--over');
    const over = words.scrollWidth - (disp.clientWidth - parseFloat(getComputedStyle(disp).paddingLeft) * 2);
    if (over > 2) { words.style.setProperty('--over', -Math.ceil(over) + 'px'); words.style.animationDuration = (5 + over / 18).toFixed(1) + 's'; void words.offsetWidth; words.classList.add('run'); }
  }
  function state() {
    const on = !audio.paused && !audio.ended; el.classList.toggle('on', on);
    play.querySelector('svg').innerHTML = on ? ICON.pause : ICON.play; const label = on ? 'Pause' : 'Play'; play.title = label; play.setAttribute('aria-label', label);
    if ('mediaSession' in navigator) { try { navigator.mediaSession.playbackState = on ? 'playing' : 'paused'; } catch { /* an old browser */ } }
  }
  function tell() {
    if (!('mediaSession' in navigator) || typeof MediaMetadata === 'undefined') return; const t = track();
    try { navigator.mediaSession.metadata = new MediaMetadata({ title: t[2], artist: 'Poop Friends', album: t[1], artwork: [{ src: '/apple-touch-icon.png', sizes: '180x180', type: 'image/png' }] }); } catch { /* no lock screen card */ }
  }
  function start() {
    want = true; el.classList.remove('off');
    if (loaded !== order[at]) { loaded = order[at]; audio.src = FROM + encodeURIComponent(track()[0]); }
    show(); tell();
    const p = audio.play(); if (p && p.catch) p.catch((err) => { if (err && err.name === 'AbortError') return; want = false; state(); });
  }
  function go(step, keepOn = want) {
    at = (at + step + order.length) % order.length; keep();
    if (keepOn) start(); else { audio.pause(); loaded = -1; audio.removeAttribute('src'); el.classList.remove('off'); show(); state(); }
  }
  // The volume knob. Drag it (up or to the right is louder), roll the wheel over it, use the arrow keys, or press it (a tap, or A on a
  // controller) for the next quarter up, and round to silent after full. The setting is kept for next time. An iPhone or iPad lets
  // no page set the volume (it stays 1 whatever is written): there the knob does not turn and says to use the device's own buttons.
  let vol = 1, noteT = 0;
  try { const k = parseFloat(localStorage.getItem(LOUD)); if (k >= 0 && k <= 1) vol = k; } catch { /* full */ }
  audio.volume = 0.5; const canTurn = audio.volume === 0.5;
  const OFF_AIR = 'Off air. Try again later.';
  function loud(v, say) {
    vol = Math.max(0, Math.min(1, Math.round(v * 100) / 100)); audio.volume = canTurn ? vol * vol : 1;      // squared: even steps to the ear
    const pct = Math.round(vol * 100);
    knob.firstChild.style.transform = `rotate(${((canTurn ? vol : 1) * 270 - 135).toFixed(1)}deg)`;
    knob.setAttribute('aria-valuenow', String(pct)); knob.setAttribute('aria-valuetext', pct ? pct + ' percent' : 'Silent');
    if (!say) return;
    try { localStorage.setItem(LOUD, String(vol)); } catch { /* not kept */ }
    show(pct ? `Volume ${pct}` : 'Volume off'); clearTimeout(noteT); noteT = setTimeout(() => show(el.classList.contains('off') ? OFF_AIR : ''), 1300);
  }
  if (canTurn) {
    knob.tabIndex = 0; knob.setAttribute('role', 'slider'); knob.setAttribute('aria-label', 'Volume'); knob.setAttribute('aria-valuemin', '0'); knob.setAttribute('aria-valuemax', '100');
    knob.title = 'Volume: drag, scroll, or press for the next step';
    let from = null, moved = false;
    knob.addEventListener('pointerdown', (e) => { if (e.button) return; from = { x: e.clientX, y: e.clientY, v: vol }; moved = false; knob.classList.add('held'); try { knob.setPointerCapture(e.pointerId); } catch { /* it still turns while over the knob */ } });
    knob.addEventListener('pointermove', (e) => { if (!from) return; const d = (e.clientX - from.x) - (e.clientY - from.y); if (!moved && Math.abs(d) < 4) return; moved = true; loud(from.v + d / 110, true); });
    const drop = () => { from = null; knob.classList.remove('held'); };
    knob.addEventListener('pointerup', drop); knob.addEventListener('pointercancel', drop);
    knob.addEventListener('click', () => { if (moved) { moved = false; return; } loud(vol >= 1 ? 0 : Math.min(1, (Math.floor(vol * 4 + 0.001) + 1) / 4), true); });
    knob.addEventListener('wheel', (e) => { e.preventDefault(); loud(vol + (e.deltaY < 0 || e.deltaX > 0 ? 0.05 : -0.05), true); }, { passive: false });
    knob.addEventListener('keydown', (e) => {
      const to = { ArrowUp: vol + 0.05, ArrowRight: vol + 0.05, ArrowDown: vol - 0.05, ArrowLeft: vol - 0.05, PageUp: vol + 0.25, PageDown: vol - 0.25, Home: 0, End: 1 }[e.key];
      if (to === undefined || e.ctrlKey || e.altKey || e.metaKey) return; e.preventDefault(); loud(to, true);
    });
  } else { knob.classList.add('fixed'); knob.title = "Use your device's volume buttons"; }
  loud(vol, false);
  play.onclick = () => { if (!audio.paused && !audio.ended) { want = false; audio.pause(); } else { bad = 0; start(); } };
  next.onclick = () => { bad = 0; go(1); };
  prev.onclick = () => { bad = 0; if (want && audio.currentTime > 4) { audio.currentTime = 0; return; } go(-1); };      // well into a song, "before" first means its beginning
  audio.addEventListener('playing', () => { bad = 0; state(); });
  audio.addEventListener('pause', state);
  audio.addEventListener('ended', () => go(1, true));
  // a song that will not load: try the next ones, and after three say so and stop (the songs may not be on this copy of the site)
  audio.addEventListener('error', () => { if (!want) return; if (++bad < 3) { go(1, true); return; } want = false; loaded = -1; el.classList.add('off'); show(OFF_AIR); state(); });
  // The radio is the main page's, not a game's: it goes quiet when a game opens, and it does not start again by itself on the way back
  // (the owner, 2026-12-31: "needs to stop playing when i enter a game, doesn't need to auto restart when i return to the main page").
  // A game opens in one of three ways: its tile is followed (the page leaves: pagehide, also when the browser keeps the page for the
  // Back button), in full screen it opens in a frame over this page (menu/home.js puts "pf-playing" on <html>), or in a new tab.
  const hush = () => { want = false; if (!audio.paused) audio.pause(); };
  addEventListener('pagehide', hush);
  new MutationObserver(() => { if (document.documentElement.classList.contains('pf-playing')) hush(); }).observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
  document.addEventListener('click', (e) => { const a = e.target && e.target.closest ? e.target.closest('#sheet a[href], #plain a[href]') : null; if (a && !el.contains(a)) hush(); }, true);
  if ('mediaSession' in navigator) for (const [name, fn] of [['play', () => start()], ['pause', () => { want = false; audio.pause(); }], ['previoustrack', () => prev.onclick()], ['nexttrack', () => next.onclick()]]) { try { navigator.mediaSession.setActionHandler(name, fn); } catch { /* not this one */ } }

  /** put the parts over the clay: l is the link arcade.js made (x, y, w, h and inside it btns [[cx, cy, r] x 3], disp [x, y, w, h], led [cx, cy, r] or none, knob [cx, cy, r] or none) */
  function lay(l) {
    const u = (n) => `calc(var(--u)*${n.toFixed(2)})`;
    [prev, play, next].forEach((b, i) => { const [cx, cy, r] = l.btns[i], q = r * 1.22; b.style.cssText = `left:${u(cx - q)};top:${u(cy - q)};width:${u(q * 2)};height:${u(q * 2)}`; });
    const [dx, dy, dw, dh] = l.disp; disp.style.cssText = `left:${u(dx)};top:${u(dy)};width:${u(dw)};height:${u(dh)};line-height:${u(dh)};font-size:${u(dh * 0.5)}`;
    if (l.led) { const [cx, cy, r] = l.led; led.style.cssText = `left:${u(cx - r)};top:${u(cy - r)};width:${u(r * 2)};height:${u(r * 2)}`; led.hidden = false; } else led.hidden = true;
    if (l.knob) { const [cx, cy, r] = l.knob, q = r * 1.6; knob.style.cssText = `left:${u(cx - q)};top:${u(cy - q)};width:${u(q * 2)};height:${u(q * 2)}`; knob.hidden = false; } else knob.hidden = true;
    requestAnimationFrame(() => show(el.classList.contains('off') ? words.textContent : '')); setTimeout(() => show(el.classList.contains('off') ? words.textContent : ''), 300);      // twice: once the sheet has its size, once the fonts are in
  }
  show(); state();
  return { el, lay, audio, get volume() { return vol; }, set volume(v) { loud(v, true); }, get track() { return track(); }, next: () => next.onclick(), prev: () => prev.onclick(), toggle: () => play.onclick() };
}
