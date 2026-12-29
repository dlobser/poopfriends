// Every screen and the HUD, as DOM inside #ui. This file is the flow: which screen is up, and what the
// keys mean there. The match itself belongs to js/game: ui reads game.state, calls start() and quit().
//
// title -> select -> [match: screen 'none', HUD only] -> results -> rematch / select / title
// 'pause' shows while store.state.paused; 'how' and 'keys' open from title, select or pause and go back there.
import { el, ART, num, refreshCaps } from './dom.js';
import { createTitle } from './title.js';
import { createSelect } from './select.js';
import { createHow } from './how.js';
import { createKeys } from './keys.js';
import { createPause } from './pause.js';
import { createResults } from './results.js';
import { createHud } from './hud.js';
import { menuRoom } from '../look/stills.js';
import { pickWorld, worldName } from '../game/level.js';

const RESULTS_AFTER = 2.2;
const PBTN = ['left', 'right', 'up', 'down', 'poop', 'a', 'b'];
const DIRS = ['left', 'right', 'up', 'down'];

const blankEdges = () => {
  const p = () => Object.fromEntries(PBTN.map((b) => [b, false]));
  return { any: false, up: false, down: false, left: false, right: false, ok: false, back: false, pause: false, enter: false,
    arrows: { left: false, right: false, up: false, down: false }, p: [p(), p()], keys: new Set(), fresh: false };
};

export function init(app) {
  const { store, input, bus } = app;
  ART.app = app;
  const root = document.getElementById('ui') || app.sheet.appendChild(el('<div id="ui"></div>'));

  let starting = 0, world = '', screen = '', howFrom = 'title', edges = blankEdges(), prevPhase = 'idle', phaseClock = 0, idleClock = 0;
  const queue = [];          // clicks wait here, so everything happens inside update()
  const act = (what) => queue.push(what);
  const sound = (name) => { const a = app.audio; if (a && !a.isStub && a.oneShot) { try { a.oneShot(name, { gain: 0.5 }); } catch (e) { /* no sound is fine */ } } };

  const hud = createHud(app, act);
  const screens = {
    title: createTitle(app, act), select: createSelect(app, act, sound), how: createHow(app, act, sound), keys: createKeys(app, act, sound, () => refreshCaps(root)),
    pause: createPause(app, act, sound), results: createResults(app, act, sound),
  };
  // the clay bathroom behind title, select and how-to; plain until it has been baked
  const set = el('<div class="pf-set" hidden><canvas width="1280" height="720"></canvas></div>');
  menuRoom().then((cv) => { if (cv) { set.firstElementChild.getContext('2d').drawImage(cv, 0, 0); set.classList.add('is-on'); } });
  const wait = el('<section class="pf-screen pf-table pf-wait" hidden><div class="pf-slab"><p class="pf-plate big">Hold it in</p><p>Building the <b data-room>room</b></p></div></section>');
  root.append(set, hud.node);
  for (const k in screens) { screens[k].node.hidden = true; root.append(screens[k].node); }
  root.append(wait);

  // Buttons never take the focus: Space or Enter would then press them a second time.
  root.addEventListener('mousedown', (e) => e.preventDefault());

  const paintSound = () => {
    const text = store.state.audio.muted ? 'Sound is off' : 'Sound is on';
    for (const n of root.querySelectorAll('[data-sound]')) n.textContent = text;
  };
  store.on('audio', paintSound);
  paintSound();

  /* ── keys ──
     input's edges last one LOGIC step, but update() runs once per FRAME, after 0 to 3 steps. So edges
     are collected right after each poll and used up by the next update. */
  const typed = [];
  window.addEventListener('keydown', (e) => {
    if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
    typed.push(e.code);
  });
  const poll = input.poll;
  input.poll = () => {
    poll();
    if (screen !== 'none') {
      const m = input.menu, E = edges;
      E.fresh = true;
      if (input.any) E.any = true;
      let padOk = false;
      for (let i = 0; i < 2; i++) {
        if (input.isCpu(i)) continue;
        const pr = input.players[i].pressed;
        // a pad's A button means both "jump" (up) and "ok": in a menu it is only ok
        const isOk = m.ok && pr.up && input.players[i].device === 'pad';
        for (const b of PBTN) if (pr[b] && !(isOk && b === 'up')) E.p[i][b] = true;
        if (isOk) { padOk = true; E.p[i].poop = true; }
        if (input.stickUp && input.stickUp[i]) E.p[i].up = true;      // the stick is not Jump, but it is up in a menu
      }
      const by = (b) => (!input.isCpu(0) && input.players[0].pressed[b]) || (!input.isCpu(1) && input.players[1].pressed[b]);
      for (const d of DIRS) if (m[d] && !by(d)) E.arrows[d] = true;
      for (const d of DIRS) if (E.p[0][d] || E.p[1][d] || E.arrows[d]) E[d] = true;
      if (m.ok && !padOk) E.enter = true;
      if (m.ok || E.p[0].poop || E.p[1].poop) E.ok = true;
      if (m.back || E.p[0].a || E.p[1].a) E.back = true;
      if (m.pause) E.pause = true;
      // a screen is up, so Escape is ours: the game must not toggle the pause with it as well
      m.pause = false;
    }
    for (const k of typed) if (screen !== 'none' || k === 'Digit0') { edges.keys.add(k); edges.fresh = true; }
    typed.length = 0;
  };

  /* ── flow ── */
  function show(name) {
    if (name === screen) return;
    const from = screen;
    if (screens[from]) screens[from].node.hidden = true;
    screen = name;
    edges = blankEdges();    // a key press belongs to the screen it was made on
    idleClock = 0;
    if (screens[name]) {
      screens[name].node.hidden = false;
      screens[name].enter(from);
    }
    root.dataset.screen = name;
    set.hidden = !(name === 'title' || name === 'select' || ((name === 'how' || name === 'keys') && howFrom !== 'pause'));
  }

  function start() {
    const o = store.state.options;
    store.set('paused', false);
    show('none');
    app.game.start({ chars: [...store.state.picks], cpu: [!!o.cpu[0], !!o.cpu[1]], cpuLevel: o.cpuLevel, target: o.target, theme: world });
  }
  function leave(to) {
    store.set('paused', false);
    app.game.quit();
    // the game should have let go of its bots, but a menu that ignores player 2 is worse than asking twice
    input.setCpu(0, null); input.setCpu(1, null);
    show(to);
  }

  function run(what) {
    switch (what) {
      case 'title': case 'select': sound('pop'); show(what); break;
      case 'how': case 'keys': howFrom = screen; sound('pop'); show(what); break;
      case 'back': sound('pop'); show(howFrom); break;
      case 'mute': store.set('audio.muted', !store.state.audio.muted); sound('pop'); break;
      case 'start': case 'rematch': sound('flush'); world = pickWorld(store.state.options.world, world);
        wait.querySelector('[data-room]').textContent = worldName(world); wait.hidden = false; starting = 2; break;
      case 'change': sound('pop'); leave('select'); break;
      case 'quit': case 'leave': sound('pop'); leave('title'); break;
      case 'pause': if (screen === 'none') { store.set('paused', true); bus.emit('pause', true); } break;
      case 'resume': store.set('paused', false); break;
      default: break;
    }
  }
  const drain = () => { while (queue.length) run(queue.shift()); };

  function follow(state, dt) {
    const phase = state ? state.phase : 'idle';
    phaseClock += dt;
    if (phase !== prevPhase) {
      const wasLive = prevPhase === 'intro' || prevPhase === 'play' || prevPhase === 'over';
      prevPhase = phase; phaseClock = 0;
      // also when somebody else started or ended the match (tests, the console)
      if (phase === 'intro' || (phase === 'play' && !wasLive)) { hud.begin(state); show('none'); }
    }
    const paused = store.state.paused;
    if (screen === 'none') {
      if (phase === 'idle') { idleClock += dt; if (idleClock > 1) show('title'); }
      else if (paused) show('pause');
      else if (phase === 'over' && Math.max(phaseClock, num(state.phaseT)) > RESULTS_AFTER) show('results');
    } else if (!paused && (screen === 'pause' || ((screen === 'how' || screen === 'keys') && howFrom === 'pause'))) show('none');
  }

  const ui = {
    get screen() { return screen; },
    /** the menus' own room is up and hides the whole stage: main does not draw the scene behind it */
    get covered() { return !set.hidden; },
    /** for tests: jump to a screen */
    show,
    update(st, dt) {
      dt = Math.min(0.1, Math.max(0, num(dt)));
      const state = st && typeof st.phase === 'string' ? st : null;
      // shaping a room takes the graphics card a moment: the card saying so has to be on the screen first
      if (starting && --starting === 0) { start(); wait.hidden = true; }
      if (starting) return;
      follow(state, dt);
      drain();
      if (edges.fresh) {
        const e = edges;
        edges = blankEdges();
        if (e.keys.has('Digit0')) act('mute');
        if (screens[screen] && screens[screen].input) screens[screen].input(e);
      }
      if (screens[screen] && screens[screen].update) screens[screen].update(dt);
      drain();
      const live = !!state && state.phase !== 'idle' && screen !== 'results' && screen !== 'title' && screen !== 'select';
      if (hud.node.hidden === live) hud.node.hidden = !live;
      if (live) hud.update(state, dt);
    },
  };
  // the clay food has arrived: whatever is on the screen may be showing the flat stand-ins
  window.addEventListener('pf-look', () => { if (screen === 'how') screens.how.enter(); });
  show('title');
  // sprites, if there are any, arrive a little later than the first screen
  setTimeout(() => { if (screen === 'title') screens.title.paint(); }, 1200);
  return ui;
}
