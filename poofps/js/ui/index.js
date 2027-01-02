// Every screen, the bar, the map and every way of steering (CONTRACT.md, section 11). This file is the flow: which screen is up, what its buttons do, what the keys mean there.
// main owns the game; the screens of ours that main does not know (skill, levels, how, settings) are opened from here and set app.screen themselves.
//   title -> skill -> play <-> pause;  title -> levels -> skill;  play -> tally -> play | end;  play -> flopped -> play | title;  how and settings open from title or pause and go back there
import { el, num, coarse, onCoarse, safely } from './dom.js';
import { createHud } from './hud.js';
import { createInput } from './input.js';
import { createTouch } from './touch.js';
import { createHands } from './hands.js';
import { createDuelSetup, createWon, devices, chosen } from './duel.js';
import { createLoading, createTitle, createSkill, createLevels, createHow, createSettings, createPause, createTally, createFlopped, createEnd } from './screens.js';
const OVER = ['pause', 'tally', 'flopped', 'won'], ONTOP = ['play', 'pause', 'flopped'];

export function createUI(app) {
  const root = document.getElementById('ui'), doc = document, page = doc.documentElement; let screen = '', from = 'title', since = 0, pick = 0, via = 'title', starting = false, time = 0; const totals = new Map();
  const goFull = page.requestFullscreen || page.webkitRequestFullscreen, isFull = () => doc.fullscreenElement || doc.webkitFullscreenElement, canFull = !!goFull && (doc.fullscreenEnabled || doc.webkitFullscreenEnabled) !== false && !window.IN_APP;
  const full = () => { try { const p = isFull() ? (doc.exitFullscreen || doc.webkitExitFullscreen).call(doc) : goFull.call(page); if (p && p.catch) p.catch(() => {}); } catch { /* no harm done */ } };
  /* 1 v 1 (CONTRACT.md section 20): a bar, a map and hands for each half. duo is null in the one-player game, and then nothing here is different */
  let duo = null; const half = (i) => () => { const W = innerWidth, H = innerHeight, L = Math.min(num(app.renderer && app.renderer.lines, 240), 240); return !duo || !duo.split ? { x: 0, y: 0, w: W, h: H, lines: L } : W >= H ? { x: i * W / 2, y: 0, w: W / 2, h: H, lines: L } : { x: 0, y: i * H / 2, w: W, h: H / 2, lines: L * 0.75 }; };
  const huds = [0, 1].map((i) => createHud(app, { two: { seat: i, rect: half(i) }, locked: () => !duo || !(duo.who[i] === 'keys' || (duo.who[i] === 'any' && !coarse() && !(window.pfPad && window.pfPad.active))) || !input.needsClick })), hands = huds.map((h) => createHands(app, h.map)), line = el('<i class="pq-line" hidden></i>');
  const keyed = () => (duo ? duo.who.includes('keys') || duo.who[0] === 'any' : true), now = () => (duo ? huds[Math.max(0, duo.who.findIndex((d) => d === 'keys' || d === 'any'))] : hud), themap = { toggle: () => now().map.toggle(), cycle: () => now().map.cycle(), zoom: (d) => now().map.zoom(d), get on() { return now().map.on; }, get turn() { return now().map.turn; }, set turn(v) { now().map.turn = v; } };
  const grab = () => { if (duo && duo.who.includes('keys')) input.lock(); else if (keyed() && !(window.pfPad && window.pfPad.active) && !coarse()) input.lock(); };
  let input; const hud = createHud(app, { locked: () => !input || !input.needsClick || coarse() || !!(window.pfPad && window.pfPad.active) });
  const touch = createTouch(app, { act, map: themap }); input = createInput(app, { touch, map: themap, pause: () => act('pause') });
  function onLines(n) { if (app.renderer) { safely(() => { app.renderer.lines = n; app.renderer.resize(); }); } for (const h of [hud, ...huds]) h.resize(); }
  const screens = { loading: createLoading(), title: createTitle(app), skill: createSkill(app, () => pick), levels: createLevels(app), how: createHow(app), settings: createSettings(app, { full, isFull, canFull, onLines }), pause: createPause(app), tally: createTally(app, totals), flopped: createFlopped(app), end: createEnd(app, totals), duel: createDuelSetup(app), won: createWon(app) };
  const back = el('<div class="pq-back pf-table" hidden></div>'), toast = el('<div class="pf-toast pq-toast" hidden></div>'); root.textContent = ''; root.append(hud.probe, hud.node, ...huds.flatMap((h) => [h.probe, h.node]), line, touch.node, back);
  for (const k in screens) { screens[k].node.hidden = true; root.append(screens[k].node); } root.append(toast);

  // A clicked button must not keep the focus: Enter or Space would press it again.
  root.addEventListener('mousedown', (e) => { if (e.target.tagName !== 'INPUT') e.preventDefault(); });
  root.addEventListener('click', (e) => { const b = e.target.closest('button[data-act]'); if (e.target.closest('.pq-screen button') && app.audio && app.audio.play) safely(() => app.audio.play('click', {})); if (b && !early()) act(b.dataset.act); });
  for (const n of ['pointerdown', 'keydown']) addEventListener(n, () => { if (app.audio && app.audio.unlock) safely(() => app.audio.unlock()); }, true);
  /* Fingers. A button acts when the finger lifts off it, by itself and not through the browser's click: somebody may still be resting a thumb on the screen, and a second finger never
     gets a click. The click that one finger does get afterwards is swallowed. */
  const downs = new Map(); let ate = -1e9;
  root.addEventListener('pointerdown', (e) => { if (e.pointerType === 'mouse') { ate = -1e9; return; } const b = e.target.closest('.pq-screen button'); if (b) downs.set(e.pointerId, b); }, true);
  root.addEventListener('pointercancel', (e) => downs.delete(e.pointerId), true);
  root.addEventListener('pointerup', (e) => { const b = downs.get(e.pointerId); if (!b) return; downs.delete(e.pointerId); ate = performance.now(); if (!b.disabled && b.isConnected && b.contains(doc.elementFromPoint(e.clientX, e.clientY))) b.click(); }, true);
  addEventListener('click', (e) => { if (e.isTrusted && performance.now() - ate < 700 && !(e.target.closest && e.target.closest('a,input'))) { e.preventDefault(); e.stopPropagation(); } }, true);

  const early = () => { const s = screens[screen]; return !!(s && s.guard) && performance.now() - since < s.guard; };      // the hands are still fighting when it comes up
  function show(name) {
    if (!screens[name] && name !== 'play') { console.warn('[ui] no screen', name); name = 'title'; } if (doc.activeElement && root.contains(doc.activeElement)) doc.activeElement.blur();
    screen = name; since = performance.now(); root.dataset.screen = name; if (name === 'title') { from = via = 'title'; }
    for (const k in screens) screens[k].node.hidden = k !== name;
    const over = OVER.includes(name) || (['how', 'settings'].includes(name) && from === 'pause'); back.hidden = name === 'play'; back.classList.toggle('veil', over); const seen = ONTOP.includes(name) || over; hud.node.hidden = !seen || !!duo; huds.forEach((h, i) => { h.node.hidden = !seen || !duo || (i === 1 && !duo.split); }); line.hidden = huds[1].node.hidden;
    toast.hidden = true; input.setOn(name === 'play' && keyed()); for (const h of hands) h.setOn(name === 'play'); touch.setOn(name === 'play' && !(duo && duo.split)); if (name !== 'play') hud.off(); if (name === 'play') { if (app.game) touch.show(app.game); hud.roof = huds[0].roof = duo && duo.split ? 0 : touch.roof(); }
    const s = screens[name]; if (s && s.enter) safely(() => s.enter());
  }
  /** one of our own screens: main is told where we are */
  function go(name) { if (['how', 'settings'].includes(name) && name !== screen) from = screen === 'pause' ? 'pause' : 'title'; app.screen = name; show(name); }
  /** Into a game. Two presses of the same button must not start two. */
  async function begin(f) {
    if (starting) return; starting = true; if (app.audio) safely(() => app.audio.pause(false)); grab();
    try { await f(); } catch (e) { console.warn('[ui] the level did not start:', e && e.message); input.free(); toast.textContent = 'That level would not load.'; toast.hidden = false; } starting = false;
  }
  function act(what) {
    const s = screens[screen]; if (!what) return;
    if (what.startsWith('level') && what !== 'levels') { pick = +what.slice(5); via = 'levels'; go('skill'); return; }
    if (what.startsWith('skill')) { totals.clear(); begin(() => app.start(pick, +what.slice(5))); return; }
    switch (what) {
      case 'play': pick = Math.max(0, Math.min(num(app.save.reached), app.levels.length - 1)); via = 'title'; go('skill'); break;
      case 'levels': case 'how': case 'settings': go(what); break;
      case 'back': go(screen === 'skill' ? via : screen === 'levels' ? 'title' : from); break;
      case 'pause': if (screen === 'play') app.pause(true); break;
      case 'duel': go('duel'); break;
      case 'duelgo': { const s = chosen(app), d = devices(s); if (!d) break; app.store(); begin(() => app.startDuel({ arena: s.arena, who: [...s.who], to: s.to, minutes: s.minutes, level: s.level, hold: d })); break; }
      case 'resume': grab(); app.pause(false); break;
      case 'again': begin(() => app.restart()); break;
      case 'next': if (s && s.counting) s.finish(); else begin(() => app.next()); break;
      case 'title': if (app.audio) safely(() => app.audio.pause(false)); app.quit(); break;
      default: break;
    }
  }

  /* ───────── keys ───────── */
  function onKey(e) {
    if (e.pfPad) return; const c = e.code; if (input.key(e)) { e.preventDefault(); return; } if (e.type === 'keyup') return;
    if (screen === 'play') { if ((c === 'Escape' || c === 'KeyP') && !e.repeat) { e.preventDefault(); act('pause'); } return; }
    const s = screens[screen]; if (!s || e.ctrlKey || e.metaKey || e.altKey) return;
    if (c === 'Escape' || (c === 'KeyP' && screen === 'pause')) { if (!e.repeat && s.back && !early() && !input.justLost) act(s.back); return; }
    const at = doc.activeElement, mine = at && at !== doc.body && s.node.contains(at);
    if (c === 'Enter' || c === 'Space') { if (mine && /BUTTON|A|INPUT/.test(at.tagName)) return; e.preventDefault(); if (!e.repeat && s.primary && !early()) act(s.primary); return; }      // the button that has the focus is pressed by the browser
    const d = { ArrowUp: -1, ArrowDown: 1, ArrowLeft: -1, ArrowRight: 1 }[c]; if (!d || (mine && at.type === 'range' && /Left|Right/.test(c))) return;
    e.preventDefault(); const list = [...s.node.querySelectorAll('button,input,a,[tabindex]')].filter((n) => !n.disabled && n.offsetParent), i = list.indexOf(at); const n = i < 0 ? list.find((b) => b.matches('.pink')) || list[0] : list[(i + d + list.length) % list.length]; if (n) n.focus();
  }
  addEventListener('keydown', onKey); addEventListener('keyup', onKey);
  doc.addEventListener('visibilitychange', () => { if (doc.hidden && screen === 'play' && !app.manual) act('pause'); });

  /* ───────── controllers: the helper's mark walks the menus, A presses, B backs out, Start is what Enter does ───────── */
  if (window.pfPad) {
    let pads = -1;
    window.pfPad.setup({
      playing: () => screen !== 'loading', menu: () => (screen === 'play' ? null : (screens[screen] || {}).node),
      home: () => { const s = screens[screen]; return s ? (s.home && s.home()) || (s.primary && s.node.querySelector(`[data-act="${s.primary}"]`)) || null : null; },
      back: () => { const s = screens[screen]; if (s && s.back && !early()) act(s.back); }, onPress: () => !early(),
      menuKeys: { start: (down) => { const s = screens[screen]; if (down && s && s.primary && !early()) act(s.primary); } },
      keys: { start: (down) => { if (down) act('pause'); } }, stick: (k, p) => { if (!duo || duo.who[0] === 'any') input.pad(k, p); else { const i = duo.who.indexOf(k); if (i >= 0) hands[i].pad(p); } },
      onPads: (n) => { if (n < pads) { input.padsGone(); if (screen === 'play') act('pause'); } pads = n; },            // its battery died, or somebody tripped over the cable
    });
  }

  function resize() {
    const W = innerWidth, H = innerHeight, k = Math.min(W / 1600, H / 900), tall = H > W, small = !tall && k < 0.625, u = tall ? Math.min(W / Math.min(760, Math.max(580, W / 0.9)), H / 860) : small ? k * 1.5 : k * 1.28;
    root.style.setProperty('--u', u.toFixed(4) + 'px'); root.classList.toggle('is-small', small); root.classList.toggle('is-upright', tall); for (const h of [hud, ...huds]) h.resize(); line.classList.toggle('across', W < H); root.style.setProperty('--bar', hud.barPixels.toFixed(1) + 'px'); hud.roof = touch.roof();
  }
  onCoarse(() => { root.classList.toggle('is-touch', coarse()); touch.paint(); if (app.game) touch.show(app.game); hud.roof = huds[0].roof = duo && duo.split ? 0 : touch.roof(); });
  const ui = {
    get screen() { return screen; }, show, resize, input: () => input.read(),
    /** 1 v 1: who = [d, d], each 'keys', 'any' (whatever one player has), 'bot' or a controller's number; null: back to one player */
    seats(who) { duo = who ? { who, split: !who.includes('bot') } : null; for (const h of huds) { h.reset(null); h.resize(); } },
    inputs: () => duo.who.map((d, i) => (d === 'bot' ? null : d === 'keys' || d === 'any' ? input.read() : hands[i].read())),
    get missing() { return !!duo && duo.who.some((d) => Number.isInteger(d) && !(window.pfPad && window.pfPad.connected > d)); },
    handle: (events, game) => { if (duo && game.players) { huds.forEach((h, i) => { if (!i || duo.split) game.as(i, () => h.handle(events, game)); }); return; } if (events && events.length && game) hud.handle(events, game); },
    draw(game, t) { time = num(t); if (screen === 'play' && game) { touch.show(game); if (coarse() && !(duo && duo.split)) hud.roof = huds[0].roof = touch.roof(); } if (duo && game && game.players) huds.forEach((h, i) => game.as(i, () => h.draw(game, time, !h.node.hidden))); else hud.draw(game, time, !hud.node.hidden); const s = screens[screen]; if (s && s.tick) s.tick(time); },
    /** how many of the picture's lines the bar covers: the weapon stands above them */
    get barLines() { return (duo ? huds[0] : hud).barLines; }, hud, huds, hands, map: hud.map, steer: input, touch, act,
  };
  resize(); show(app.screen || 'loading'); return ui;
}
