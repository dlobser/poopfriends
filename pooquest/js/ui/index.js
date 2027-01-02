// Every screen and the HUD, as DOM in #ui, and the input (CONTRACT.md section 8). This file is the flow: which screen is up and what each button does.
//   title -> play <-> pause -> title;  'how' and 'settings' open from title or pause and go back there. Over play: the kitchen panel, a card, the ~ menu.
// Buttons say what they do:  data-act="..."  is a step in this file (act);  data-game="eat bun 1"  is app.act('eat', 'bun', 1) when released;
// data-do="tap 0"  the same, but the moment it is touched (to mash);  data-dev is dev.js's own.
import { HOME, CREW, KEYS, POOP_IDS, SUITS, BUS } from '../core/catalog.js';
import { el, num, safely, coarse, onCoarse, padOn, padTwo, setPad, setHidden } from './dom.js';
import { useApp, stalePics, fillPics } from './pics.js';
import { createInput } from './input.js';
import { createPadNav } from './padnav.js';
import { createPackPad } from './packpad.js';
import { createHud } from './hud.js';
import { createKitchen } from './kitchen.js';
import { createCards, progress } from './cards.js';
import { createDev } from './dev.js';
import { createHints } from './hints.js';
import { createOverlay } from './overlay.js';
import { createSaves } from './save.js';
import { createLoading, createTitle, createPause, createHow, createSettings } from './screens.js';

const SIDE = ['how', 'settings', 'save'];
const NOPE = { corn: 'Not enough corn.', room: 'No room.', tufts: 'Not enough hair or feathers.', load: 'Nothing in your gut.', kitchen: 'Only at home.', food: 'None left.', travel: 'Your gut is too empty for that. Eat something.', gas: 'No gas in you. Bean chili makes gas.', tank: 'The bus cannot fly yet.', swap: 'Not enough tufts.' };
const CARDS = ['bus', 'travel', 'cauldron', 'seamstress', 'end'], WAY = { ArrowLeft: [-1, 0], KeyA: [-1, 0], ArrowRight: [1, 0], KeyD: [1, 0], ArrowUp: [0, -1], KeyW: [0, -1], ArrowDown: [0, 1], KeyS: [0, 1] };
// --u, the unit of ui.css, in CSS px. Lying down the screen is 1250 x 703 of them (a phone on its side: 1067 x 600), upright about 580 wide.
const SMALL = 0.625, ROOM = 1.5, WIDE = 1.28;

export function createUI(app) {
  useApp(app);
  const root = document.getElementById('ui') || document.body.appendChild(el('<div id="ui"></div>'));
  let screen = '', from = 'title', busy = false, insetFor = null, insetKey = '', away = null, lastGame = null, look = 0, drawnWith = '';
  const input = createInput(app, { act: gameKey, pad: padKey, away: () => !dev.node.hidden, home: () => !!app.game && app.game.area === HOME, roam: () => roam }), hud = createHud(), kitchen = createKitchen(app), cards = createCards(), hints = createHints(app), draw = createOverlay(app, input, covered), nav = createPadNav(kitchen.node, kitchen.first);
  const bag = createPackPad((i) => send(`slot ${i}`), (t) => hints.say(t, 3)); let roam = false;          // roam: in the kitchen, a controller with one way to steer walks instead of choosing
  const dev = createDev(app, (text, yes, f) => { cards.ask(text, yes, f); live(); });
  const screens = { loading: createLoading(), title: createTitle(app), pause: createPause(app), how: createHow(), settings: createSettings(app),
    save: createSaves(app, { ask: (html, yes, f) => { cards.askPage(html, yes, f); live(); }, loaded: () => { from = 'title'; lastGame = null; hints.clear(); show('save'); screens.save.fresh(); } }) };
  root.classList.add('pf-label'); root.textContent = ''; root.append(hud.node, kitchen.node);          // (any class of the kit will do: its shadows are then known everywhere in here)
  for (const k in screens) { screens[k].node.hidden = true; root.append(screens[k].node); }
  root.append(dev.node, cards.node);
  if (app.debug || (app.params && app.params.has && app.params.has('debug'))) root.append(el('<button type="button" tabindex="-1" class="pf-btn sm pq-devbtn" data-act="dev" aria-label="Testing">~</button>'));

  /** What the HUD covers now, in sheet units (for the speech bubble) */
  function covered() {
    const v = app.view || {}, s = num(v.scale, 1) || 1; return [...hud.parts, root.querySelector('.pq-devbtn')].map((n) => n && n.getBoundingClientRect()).filter((r) => r && r.width).map((r) => [(r.left - num(v.left)) / s, (r.top - num(v.top)) / s, (r.right - num(v.left)) / s, (r.bottom - num(v.top)) / s]);
  }

  /* ---- the buttons */
  const args = (s) => s.split(' ').map((v) => (/^-?\d+$/.test(v) ? +v : v)), send = (s) => { if (s && app.act) return safely(() => app.act(...args(s))); };
  function now(b, at) { const s = b.dataset.do; send(s); if (s.startsWith('tap ')) kitchen.knock(+s.slice(4), at); }
  root.addEventListener('mousedown', (e) => { if (!/INPUT|TEXTAREA/.test(e.target.tagName)) e.preventDefault(); });          // a clicked button must not keep the focus: Space would press it again
  root.addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b || b.disabled) return; if (!b.dataset.do && !b.classList.contains('off') && app.audio && app.audio.play) safely(() => app.audio.play('click'));
    if (b.dataset.act) act(b.dataset.act); else if (b.dataset.game) send(b.dataset.game); else if (b.dataset.do && e.detail === 0 && e.isTrusted) now(b);          // (pressed from the keyboard)
  });
  /* Fingers: a button acts when the finger lifts off it, by itself and not through the browser's click (a second finger never gets one; the first one's is
     swallowed). A finger that moves on a page that scrolls, scrolls it (main keeps the browser from doing that) and presses nothing. */
  const downs = new Map(); let ate = -1e9;
  root.addEventListener('pointerdown', (e) => {
    const b = e.target.closest('button'); if (b && b.dataset.do && (e.pointerType !== 'mouse' || e.button === 0)) now(b, { x: e.clientX, y: e.clientY }); if (e.pointerType === 'mouse') { ate = -1e9; return; }
    downs.set(e.pointerId, { b: b && !b.dataset.do ? b : null, page: e.target.closest('.pf-scroll'), y: e.clientY, moved: false });
  }, true);
  addEventListener('pointermove', (e) => { const d = downs.get(e.pointerId); if (!d || !d.page) return; if (!d.moved && Math.abs(e.clientY - d.y) < 9) return; d.moved = true; d.page.scrollTop -= e.clientY - d.y; d.y = e.clientY; }, { capture: true, passive: true });
  addEventListener('pointercancel', (e) => downs.delete(e.pointerId), true);
  addEventListener('pointerup', (e) => {
    if (e.pointerType !== 'mouse') ate = performance.now(); const d = downs.get(e.pointerId); if (!d) return; downs.delete(e.pointerId);
    if (d.b && !d.moved && !d.b.disabled && d.b.isConnected && d.b.contains(document.elementFromPoint(e.clientX, e.clientY))) d.b.click();
  }, true);
  addEventListener('click', (e) => { if (e.isTrusted && e.detail !== 0 && performance.now() - ate < 700 && !(e.target.closest && e.target.closest('a,input,textarea'))) { e.preventDefault(); e.stopPropagation(); } }, true);

  /* full screen, where a browser offers it to a finger */
  const page = document.documentElement, goFull = page.requestFullscreen || page.webkitRequestFullscreen;
  const full = () => safely(() => { if (document.fullscreenElement || document.webkitFullscreenElement) (document.exitFullscreen || document.webkitExitFullscreen).call(document); else { const p = goFull.call(page); if (p && p.catch) p.catch(() => {}); } });
  const fingers = () => { root.classList.toggle('is-touch', coarse()); root.classList.toggle('is-pad', padOn()); insetKey = ''; for (const n of root.querySelectorAll('.pq-full')) n.hidden = !(goFull && coarse()) || !!window.IN_APP; }; onCoarse(fingers); fingers();

  /* ---- the flow */
  const live = () => input.setOn(screen === 'play' && !cards.kind);
  function show(name, data) {
    if (!screens[name] && name !== 'play') { console.warn('ui: no screen', name); name = 'title'; }
    const pics = `${Object.keys((app.art && app.art.icons) || {}).length} ${!!app.figures}`; if (pics !== drawnWith) { drawnWith = pics; ui.refresh(); }          // the art and the figures are ready after the first screen is up
    if (SIDE.includes(name) && !SIDE.includes(screen)) from = screen === 'pause' ? 'pause' : 'title';
    if (CARDS.includes(cards.kind) || (name === 'title' && cards.kind === 'away')) cards.close(); if (name === 'title') { hints.clear(); kitchen.reset(); }
    screen = name; root.dataset.screen = name; for (const k in screens) screens[k].node.hidden = k !== name;
    for (const k of SIDE) { screens[k].node.classList.add('pf-table'); screens[k].node.classList.toggle('veil', from === 'pause'); }
    hud.node.hidden = name !== 'play'; if (name !== 'play') { kitchen.node.hidden = true; nav.off(); } insetKey = ''; live();
    if (screens[name] && screens[name].enter) safely(() => screens[name].enter(data));
  }
  /** newGame and carryOn may take a moment: one at a time */
  async function start(f) { if (busy || !f) return; busy = true; try { await f.call(app); } catch (e) { console.warn('ui:', e); } busy = false; }
  const newGame = () => start(app.newGame);

  function act(what) {
    if (what.startsWith('travel ')) { cards.close(); live(); send(what); return; }
    if (what.startsWith('go ')) { cards.close(); live(); send(what.slice(3)); return; }
    if (what.startsWith('save ')) { screens.save.act(what.slice(5)); return; }
    switch (what) {
      case 'carry': start(app.carryOn); break;
      case 'new': if (app.hasSave && app.hasSave()) { cards.ask('Start a new game? The one you have will be gone.', 'New game', newGame); live(); } else newGame(); break;
      case 'how': case 'settings': case 'save': show(what); break;
      case 'back': show(from); break;
      case 'pause': if (app.pause) app.pause(true); break;
      case 'resume': if (app.pause) app.pause(false); break;
      case 'title': if (app.menu) app.menu(); if (screen !== 'title') show('title'); break;
      case 'card': cards.close(true); live(); break;
      case 'uncard': cards.close(); live(); break;
      case 'dev': if (screen !== 'loading') dev.toggle(); break;
      case 'full': full(); break;
      default: break;
    }
  }
  function gameKey(a, i) { if (a === 'pause') act('pause'); else send(i == null ? a : `${a} ${i}`); }
  /** A controller's button in play. The backpack is packpad.js; besides, LT held, the four face buttons are its slots. In the kitchen A presses what the mark is on and the bumpers turn the pages. */
  function padKey(b, lt) {
    const g = app.game, home = g && g.area === HOME, i = ['a', 'b', 'x', 'y'].indexOf(b); if (b === 'start') { act('pause'); return; } if (b === 'lt' || !g) return;
    if (lt && i >= 0) { bag.shut(); if (g.player.pack[i]) send(`slot ${i}`); else hints.say(`Backpack slot ${i + 1} is empty.`, 1.6); return; }
    if (home && (b === 'select' || (roam && b === 'a'))) { roam = !roam && !padTwo(); return; } if (home && roam && b === 'b') { send('jump'); return; }
    if (!home && bag.key(b, g.player)) return;
    if (home && b === 'a') { padPress(nav.hold()); return; } if (home && (b === 'lb' || b === 'rb')) { kitchen.turn(b === 'lb' ? -1 : 1); nav.aim(kitchen.first); return; }
    if (home && b === 'b') { const o = kitchen.shut(); if (o >= 0) { nav.aim(oven(o)); return; } }
    if (b === 'a' || b === 'rt') send('poop'); else if (b === 'b') send('jump'); else if (home && b === 'y') send('poop'); else if (b === 'x' || b === 'y') send('use'); else if (b === 'rb') send('next');
    else if (b === 'lb' && g) { const n = POOP_IDS.length, at = POOP_IDS.indexOf(g.player.sel); for (let k = 1; k < n; k++) { const id = POOP_IDS[(at - k + n * 2) % n]; if (g.player.gut[id] > 0) { send(`select ${id}`); break; } } }
  }
  const oven = (i) => () => kitchen.node.querySelector(`[data-oven="${i}"] .pq-tap`);
  function padPress(b) {          // the marked button of the kitchen
    if (!b) return; if (b.dataset.do) { now(b); return; } const c = b.dataset.choose, r = /^recipe (\d+)/.exec(b.dataset.game || ''); b.click();
    if (c != null) nav.aim(() => kitchen.node.querySelector(`[data-oven="${c}"] .pq-choice:not([hidden]) .yel`) || null); else if (r) nav.aim(oven(r[1])); else if (b.dataset.tab) nav.aim(kitchen.first);
  }

  /** Is the kitchen panel up? Keep the HUD clear of it, and tell the stage what it covers, in sheet units. */
  function dock(game, stage) {
    const open = game.area === HOME; setHidden(kitchen.node, !open); const key = `${open}`; if (key === insetKey && stage === insetFor) return; insetKey = key; insetFor = stage;
    const v = app.view || {}, s = num(v.scale, 1) || 1, w = open && !v.upright ? kitchen.node.offsetWidth : 0, h = open && v.upright ? kitchen.node.offsetHeight : 0;
    hud.node.style.setProperty('--dock-r', w + 'px'); hud.node.style.setProperty('--dock-b', h + 'px'); if (stage && stage.setInset) safely(() => stage.setInset({ left: 0, top: 0, right: w / s, bottom: h / s }));
  }

  /* Every screen, card and the ~ menu with a controller: the site's helper (/menu/pad.js, see /menu/PAD.md) moves a mark over the buttons. */
  const esc = () => ui.key({ type: 'keydown', code: 'Escape', key: 'Escape' });
  if (window.pfPad) window.pfPad.setup({
    playing: () => screen !== 'loading' && !busy,
    menu: () => (cards.kind ? cards.node : !dev.node.hidden ? dev.node : screens[screen] ? screens[screen].node : null),
    home: () => (cards.kind === 'ask' || cards.kind === 'load' ? '[data-act=uncard]' : !cards.kind && dev.node.hidden && screen === 'settings' ? '[data-range]' : null), skip: '[data-vol]',          // ("are you sure?" starts on No; left and right move a slider itself)
    onPress: () => { setPad(true); }, back: esc, menuKeys: { start: (down) => { if (!down) return; const s = screens[screen]; if (cards.kind || !dev.node.hidden || (s && s.back)) esc(); else if (s && s.primary) act(s.primary); } },
  });

  const ui = {
    get screen() { return screen; },
    show,
    resize() {
      const v = app.view || {}, k = num(v.scale, 1), tall = !!v.upright, W = num(v.width, 1600 * k), H = num(v.height, 900 * k);
      const u = tall ? Math.min(W / Math.min(760, Math.max(580, W / 0.9)), H / 860) : k * (k < SMALL ? ROOM : WIDE);
      root.style.setProperty('--u', u + 'px'); root.classList.toggle('is-small', k < SMALL); root.classList.toggle('is-upright', tall); insetKey = '';
    },
    update(game, stage, dt) {
      input.tick(); if (!dev.node.hidden) dev.paint(); if (!game || !game.player || !game.kitchen || screen !== 'play') return; dt = Math.max(0, Math.min(0.1, num(dt)));
      if (game !== lastGame) { lastGame = game; away = null; hints.clear(); kitchen.reset(); }
      if ((look -= dt) <= 0) { look = 0.3; kitchen.remember(game); }
      if (game.area !== HOME || padTwo() || !padOn()) roam = false; bag.step(game.player, dt);
      dock(game, stage); if (game.area === HOME) kitchen.update(game, dt, roam); if (game.area === HOME && !roam && padOn() && !cards.kind && dev.node.hidden) nav.frame(input.dir, performance.now()); else nav.off(); hud.update(game, dt, cards.kind || game.scene ? '' : hints.line(game, dt), bag, input.chord);
      cards.paint(game);
      const a = game.kitchen.away; if (a && a !== away && !cards.kind && !game.scene) { cards.away(a, () => { away = a; send('seenAway'); }); live(); }
    },
    overlay(ctx, game, stage, view) { if (game) { draw.dark(ctx, game, stage); if (screen === 'play') draw(ctx, game, stage, view); } },
    progress(f, label) { screens.loading.progress(f, label); },
    handle(events) {
      for (const e of events || []) switch (e.type) {
        case 'bus': cards.bus(app.game); live(); break;
        case 'outhouse': cards.travel(app.game, e.fresh); live(); break;
        case 'cauldron': cards.cauldron(app.game, e.put); live(); break;
        case 'seamstress': cards.seamstress(app.game); live(); break;
        case 'end': cards.end(app.game); live(); break;
        case 'fuel': if (cards.kind === 'bus') cards.bus(app.game); else hints.say(e.tank >= BUS.tank ? 'The tank is full. The bus can fly!' : `Into the tank: ${e.tank} of ${BUS.tank}.`, 3); break;
        case 'sew': if (cards.kind === 'seamstress') { cards.seamstress(app.game); hints.say(`${SUITS[e.suit].name}: ${e.packed ? 'in your backpack.' : 'your backpack is full, so it is at home.'}`, 4); } break;
        case 'pit': hints.say(e.dark ? 'You fell in a hole. Glow poop would show them.' : 'You fell in a hole.', 3); break;
        case 'smash': hints.say(e.thing === 'logs' ? 'The logs are gone. That way is open now.' : 'The rocks are gone. That way is open now.', 3); break;
        case 'tap': kitchen.knock(e.oven); break;
        case 'bake': kitchen.baked(e.oven, e.recipe); break;
        case 'hurt': hud.hurt(); break;
        case 'nope': hints.say(NOPE[e.why] || 'Not now.', 1.6); break;
        case 'home': hints.say('Knocked out. You woke up at home, without your basket.', 5); break;
        case 'blown': hints.say('They saw through your suit!', 3); break;
        case 'friend': { const c = CREW[e.id], f = progress(app.game); if (c) hints.say(`You found ${c.name.replace("The", "the")}! ${c.text} ${f.n} of ${f.of} found.`, 6); break; }
        default: break;
      }
    },
    /** main asks here first, for every keydown and keyup; true = used. */
    key(e) {
      const c = e.code; if (e.type === 'keyup') return input.key(e); if (e.isTrusted) setPad(false); if (KEYS.dev.includes(c) && !e.ctrlKey && !e.metaKey) { if (!e.repeat) act('dev'); return true; }
      if (cards.kind) { input.key(e); if (c === 'Escape') act('uncard'); else if (WAY[c]) cards.step(...WAY[c]); else if ((c === 'Enter' || c === 'Space' || c === 'KeyE') && !e.repeat && !cards.press() && c !== 'KeyE') act('card'); return true; }
      if (c === 'Escape' && !dev.node.hidden) { dev.toggle(false); return true; }
      if (input.key(e)) return true; const s = screens[screen]; if (!s || e.ctrlKey || e.metaKey || e.altKey) return false;
      if (c === 'Escape' || (c === 'KeyP' && screen === 'pause')) { if (!e.repeat && s.back) act(s.back); return true; }
      if (c === 'Enter' || c === 'Space') { const f = document.activeElement; if (f && f !== document.body && root.contains(f)) return false; if (!e.repeat && s.primary) act(s.primary); return true; }
      return false;
    },
    /** The real pictures have arrived after a screen was drawn: draw them again. */
    refresh() { stalePics(root); fillPics(root); },
  };
  ui.resize(); show('loading');
  return ui;
}
