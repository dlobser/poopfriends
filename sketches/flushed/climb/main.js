// Flushed, the climb: the shell. Bakes the kit and the sprites once, makes a fresh level for every run, feeds input
// (keys, mouse, gamepad), runs a fixed 60 Hz step, and owns everything around the picture: title, pause, win, hints,
// the height meter, the cannon panel (Tab), the developer panel (` or F2), sound.
//   ?level=mock    plain-box stand-in level            ?sprites=mock   plain-box stand-in sprites
//   ?world=stub    canned motion instead of the game   ?render=debug   2D debug view (world.debugDraw)
//   ?manual        no loop: drive with app.step(n) / app.bench(n)      ?start[=hard]   skip the title
//   ?touch         thumbs, whatever the device          ?upright  stand up even if the world or the picture cannot yet (for tests; best with ?render=debug)
//   ?classic       stages 3 to 6 with the layouts they had before round 11      ?level=next   the generator's side copy level.next.js
//   ?seed=N        the first level's seed              ?debug   show the numbers        ?dev   open the developer panel
// A real module that fails to load falls back to its stand-in, with a console warning.
import { VW, VH, VIEW, STREAM, POWERUPS, TUNE } from './consts.js';
import { createAudio } from './audio.js';
import { STAGES, stageOf, nextStage } from './stages.js';
import { createTouch } from './touch.js';
import { createPadNav } from './padnav.js';

const q = new URLSearchParams(location.search), bust = window.__stamp ? '' : '?t=' + Date.now();   // stamped (the live site): index.html's import map gives every file a versioned address instead
const $ = id => document.getElementById(id);
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
const note = (f, s) => { $('bar').firstElementChild.style.width = Math.round(f * 100) + '%'; if (s) $('loadnote').textContent = s; };

/** Something that ends the game, in plain words, with the technical line in small print for whoever has to mend it. It covers whatever else is up. */
function sorry(what, help, detail) {
  if ($('sorry')) return; const box = el('div', 'over pf-table'), card = el('div', 'card pf-slab'), b = el('button', 'pf-btn lg pink', 'Try again'); box.id = 'sorry'; b.addEventListener('click', () => location.reload());
  card.append(el('p', 'what', what), el('p', '', help), b); if (detail) card.append(el('small', '', String(detail).replace(/WARNING:[^\n]*\n?/g, '').trim().slice(0, 300))); box.append(card); $('stage').append(box);
}

async function pick(real, want, key) {
  if (want !== 'mock' && want !== 'stub') { try { return await import(real + bust); } catch (e) { console.warn(key + ': ' + real + ' did not load, using the stand-in', e); } }
  return import((key === 'world' ? './stubworld.js' : './mocklevel.js') + bust);
}

function debugRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const big = document.createElement('canvas'), bg = big.getContext('2d'); big.width = VW; big.height = VH;                // world.debugDraw paints VW x VH; a taller view is put together from slices of it
  const draw = world => {
    if (world.flex) { world.debugDraw(ctx); return; }
    const cam = world.cam, y = cam.y; for (let d = 0; d < VIEW.h; d += VH) { cam.y = y + d; world.debugDraw(bg); ctx.drawImage(big, -Math.round(cam.x || 0), d); } cam.y = y;
  };
  return { stats: {}, draw, finish() {}, setQuality() {}, setLevel() {}, debug: true, flex: true, resize() { canvas.width = VIEW.w; canvas.height = VIEW.h; } };
}

const DT = 1 / 60;
const keys = new Set();
// Every key the player can change (the Keys menu). Saved under 'flushed.keys'; the mouse buttons, the gamepad, Esc, Enter and the developer keys are not in it.
const DEFAULT_KEYS = { left: ['ArrowLeft', 'KeyA'], right: ['ArrowRight', 'KeyD'], up: ['ArrowUp'], down: ['ArrowDown', 'KeyS'], jump: ['Space', 'KeyW'], eat: ['KeyE', 'KeyJ', 'KeyX', 'ShiftLeft'], fire1: ['KeyK', 'KeyC'], fire2: ['KeyL', 'KeyV'],
  cannons: ['Tab'], pause: ['KeyP'], restart: ['KeyR'], another: ['KeyN'], mute: ['KeyM'], full: ['KeyF'] };
const KEY_ACTIONS = [['left', 'Move left'], ['right', 'Move right'], ['jump', 'Jump'], ['down', 'Down'], ['up', 'Up (aim with no mouse)'], ['eat', 'Eat'], ['fire1', 'First cannon'], ['fire2', 'Second cannon'],
  ['cannons', 'Your cannons'], ['pause', 'Pause'], ['restart', 'Restart'], ['another', 'New shaft'], ['mute', 'Sound on and off'], ['full', 'Full screen']];
const FIXED_KEYS = new Set(['Escape', 'Enter', 'Backspace', 'Delete', 'Backquote', 'F2', 'Digit1', 'Digit2', 'Digit3', 'KeyH', 'MetaLeft', 'MetaRight', 'ContextMenu']);
const KEYS_SAVE = 'flushed.keys', MAX_KEYS = 4;
const KEYMAP = {}; for (const n in DEFAULT_KEYS) KEYMAP[n] = [...DEFAULT_KEYS[n]];
try { const saved = JSON.parse(localStorage.getItem(KEYS_SAVE) || 'null'); if (saved) for (const n in DEFAULT_KEYS) if (Array.isArray(saved[n]) && saved[n].length && saved[n].every(k => typeof k === 'string' && !FIXED_KEYS.has(k))) KEYMAP[n] = saved[n].slice(0, MAX_KEYS); } catch (e) { }
const is = (n, code) => KEYMAP[n].includes(code), boundKey = code => { for (const n in KEYMAP) if (KEYMAP[n].includes(code)) return n; return null; };
const KEY_NAMES = { ArrowLeft: '\u2190', ArrowRight: '\u2192', ArrowUp: '\u2191', ArrowDown: '\u2193', Space: 'Space', ShiftLeft: 'Left Shift', ShiftRight: 'Right Shift', ControlLeft: 'Left Ctrl', ControlRight: 'Right Ctrl', AltLeft: 'Left Alt', AltRight: 'Right Alt',
  Semicolon: ';', Quote: "'", Comma: ',', Period: '.', Slash: '/', Backslash: '\\', BracketLeft: '[', BracketRight: ']', Minus: '-', Equal: '=', CapsLock: 'Caps Lock', IntlBackslash: '\\' };
const keyName = code => KEY_NAMES[code] || (code || '').replace(/^Key/, '').replace(/^Digit/, '').replace(/^Numpad/, 'Num ');
const mainKey = n => keyName(KEYMAP[n].find(k => !k.startsWith('Arrow')) || KEYMAP[n][0]);   // the one to show in a hint: a letter before an arrow
/** hints written with the usual keys in them, said with the player's own */
const keyed = text => text.replace('A and D to move, Space or W to jump', `${mainKey('left')} and ${mainKey('right')} to move, ${KEYMAP.jump.slice(0, 2).map(keyName).join(' or ')} to jump`).replace(/\bTab\b/g, keyName(KEYMAP.cannons[0])).replace('hold E or', `hold ${mainKey('eat')} or`);
// the same hints for thumbs (nothing about keys, buttons of a mouse or a cursor)
const THUMBS = [['press Tab to look, and to change the order', 'tap the button with three slots to look, and to change the order'], ['A and D to move, Space or W to jump', 'Thumb anywhere on the left: drag to walk, up to jump. Or use the arrow'],
  ['Aim with the mouse. Left button: first cannon. Right button: second', '1 and 2 are your cannons: hold to fire, drag to aim'], ['hold E or the middle button to eat toward the cursor', 'hold the mouth button and drag toward it'],
  ['Tap E to keep eating', 'Tap the mouth button to keep eating'], ['hold E or the middle button and eat your way up, toward the cursor', 'hold the mouth button, drag up, and eat your way through'],
  ['aim at your feet and poop a pile to climb on', 'hold a cannon, drag down, and poop a pile to climb on'], ['Tab: load your cannons', 'The button with three slots: load your cannons']];
const thumbed = text => THUMBS.reduce((t, [a, b]) => t.replace(a, b), text);
const IN_APP = /PoopFriendsApp\//.test(navigator.userAgent);      // inside the Android app (android/): no full-screen button, and Back is ours
const touch = createTouch({ stage: $('stage'), frame: $('frame'), resume: () => wakeSound() });
let wakeSound = () => {};                                        // the sound's resume(), once there is one
if (q.has('touch') || matchMedia('(hover: none) and (pointer: coarse)').matches) touch.set(true);      // a phone: right from the loading screen
const held = n => KEYMAP[n].some(k => keys.has(k));
// the mouse: where it is in the VIEW (0..VIEW.w, 0..VIEW.h), which buttons are down, and when it last did anything
const mouse = { x: VIEW.w / 2, y: VIEW.h / 2, b1: false, b2: false, b3: false, t: -1e9 };   // b1 left, b2 right, b3 middle (eat)
let padStart = false, padSelect = false, padWait = false, aimView = null;   // padWait: buttons still held from a menu do nothing in the game until let go
const thePad = () => (navigator.getGamepads ? [...navigator.getGamepads()].find(p => p && p.connected) : null) || null;                         // aimView: the target in the view (0..VIEW.w, 0..VIEW.h), or null
const camX = world => world.cam.x || 0;                       // (a world from before round 6 has no x)
function readInput(forced, world, now) {
  const mouseOn = mouse.b1 || mouse.b2 || mouse.b3 || now - mouse.t < 4000;
  const inp = { x: (held('right') ? 1 : 0) - (held('left') ? 1 : 0), y: (held('down') ? 1 : 0) - (held('up') ? 1 : 0), jump: held('jump') || (mouseOn && held('up')), eat: held('eat') || mouse.b3,
    fire1: held('fire1') || mouse.b1, fire2: held('fire2') || mouse.b2, aim: mouseOn ? { x: mouse.x + camX(world), y: mouse.y + world.cam.y } : null };
  // by a noodle or on one, W climbs (it is Jump everywhere else, and Jump lets go of a noodle): Space still jumps
  if (keys.has('KeyW') && KEYMAP.jump.includes('KeyW') && world.hero && (world.hero.byRope || world.hero.rope)) { inp.y = inp.y || -1; inp.jump = KEYMAP.jump.some(k => k !== 'KeyW' && keys.has(k)) || (mouseOn && held('up')); }
  const pad = thePad();
  if (pad) {
    const b = i => !!(pad.buttons[i] && pad.buttons[i].pressed), dz = v => Math.abs(v) > .3 ? Math.sign(v) : 0;
    inp.x = inp.x || dz(pad.axes[0]) || (b(15) ? 1 : 0) - (b(14) ? 1 : 0); inp.y = inp.y || dz(pad.axes[1]) || (b(13) ? 1 : 0) - (b(12) ? 1 : 0);
    // A or the left bumper jumps, X or the right bumper eats, the triggers are the two cannons (B and Y too)
    if (padWait && ![0, 1, 2, 3, 4, 5, 6, 7].some(b)) padWait = false;
    if (!padWait) { inp.jump = inp.jump || b(0) || b(4); inp.eat = inp.eat || b(2) || b(5); inp.fire1 = inp.fire1 || b(7) || b(1); inp.fire2 = inp.fire2 || b(6) || b(3); }
    const rx = pad.axes[2] || 0, ry = pad.axes[3] || 0; if (!inp.aim && Math.hypot(rx, ry) > .35) inp.aim = { x: world.hero.x + rx * 240, y: world.hero.y - 30 + ry * 240 };   // right stick aims
    inp.start = b(9); inp.select = b(8);
  }
  if (touch.on) touch.input(inp, world);
  if (forced) Object.assign(inp, forced);
  aimView = !inp.aim ? null : touch.on ? touch.show(inp.aim, world) : { x: inp.aim.x - camX(world), y: inp.aim.y - world.cam.y };
  return inp;
}
const NONE = { x: 0, y: 0, jump: false, eat: false, fire1: false, fire2: false, aim: null };
const clock = s => { const m = s / 60 | 0, r = s - m * 60; return m + ':' + (r < 10 ? '0' : '') + r.toFixed(1); };
const newSeed = () => (Math.random() * 0x7fffffff) | 0 || 1;
// THE WALK (seeds.js): hundreds of seeds per layout that give a level at one go. Each browser starts at a place of its own in the list and takes one after the other, so a new shaft is there sooner, and none
// comes twice before all of them have been played. After that (or with no list: numbers tried out in the developer panel): any seed
const WALK = 'flushed.walk'; let walk = {}; try { walk = JSON.parse(localStorage.getItem(WALK) || '{}') || {}; } catch (e) { /* private mode */ }
function nextSeed(key, list) {
  const p = walk[key] ||= { at: Math.random() * list.length | 0, n: 0 }; if (!(p.n < list.length)) return null;
  const q = list[(p.at + p.n++) % list.length]; try { localStorage.setItem(WALK, JSON.stringify(walk)); } catch (e) { /* private mode */ } return { seed: q[0], no: q[1] };
}

(async function start() {
  const levelMod = await pick(q.get('level') === 'next' ? './level.next.js' : './level.js', q.get('level'), 'level')      /* ?level=next: the generator's side copy, while there is one */;
  const spriteMod = await pick('./sprites.js', q.get('sprites'), 'sprites');
  const worldMod = await pick('./world.js', q.get('world'), 'world');
  const renderMod = q.get('render') === 'debug' ? null : await import('./render.js' + bust).catch(e => { console.warn('render: render.js did not load, using the debug view', e); return null; });
  const mockMod = () => import('./mocklevel.js' + bust);

  // ---- the developer's numbers (kept between visits) ----
  const tune = { ...TUNE }, stream = { ...STREAM };
  try { const s = JSON.parse(localStorage.getItem('flushed.dev') || 'null'); if (s) { if (s.v !== 2 && s.tune) delete s.tune.gutBlocks;      /* saved before a full gut stopped blocking by default: that 1 was the old default, not a choice */ for (const k in TUNE) if (isFinite(s.tune && s.tune[k])) tune[k] = +s.tune[k]; for (const k in STREAM) if (isFinite(s.stream && s.stream[k])) stream[k] = +s.stream[k]; } } catch { /* private mode */ }
  const saveDev = () => { try { localStorage.setItem('flushed.dev', JSON.stringify({ v: 2, tune, stream })); } catch { /* private mode */ } };

  let classic = q.has('classic');                               // ROUND 11: the layouts stages 3 to 6 had before (?classic, or the tick box in the developer panel; for this visit only)
  const digTune = () => classic ? { ...tune, gen: { classic: true } } : tune;

  // ---- bake once: the kit and the sprites ----
  const t0 = performance.now();
  let kit = null, sprites, makeLevel;
  // ROUND 7: a stage is data (stages.js). Which one: ?stage=, else where he got to, else the first of the story.
  const FIRST_STAGE = 'sump';                                   // the story starts in the Sump (played through 2026-12-27)
  const progress = (() => { try { const p = JSON.parse(localStorage.getItem('flushed.progress') || 'null'); if (p && typeof p === 'object') return { at: p.at || null, done: p.done || {} }; } catch (e) { /* private mode */ } return { at: null, done: {} }; })();
  const saveProgress = () => { try { localStorage.setItem('flushed.progress', JSON.stringify(progress)); } catch (e) { /* private mode */ } };
  let stage = stageOf(q.get('stage') || progress.at || FIRST_STAGE);
  const loaded = new Map();                                     // stage id -> a promise of { kit, sprites }: each stage's clay and cast are baked once a visit
  try {
    if (levelMod.loadKit) { kit = await levelMod.loadKit({ url: stage.kit, stage, progress: (f, s) => note(f * .8, s || 'Shaping the clay') }); { const st = stage; makeLevel = seed => levelMod.generate(kit, { seed, tune: digTune(), stage: st }); } }
    else makeLevel = () => levelMod.loadLevel({});
  } catch (e) { console.warn('level: the kit did not bake, using the stand-in', e); const m = await mockMod(); makeLevel = () => m.loadLevel({}); }
  try { sprites = await spriteMod.bakeSprites({ stage, progress: (f, s) => note(.8 + f * .2, s || 'Waking the cast') }); }
  catch (e) { console.warn('sprites: the bake failed, using the stand-in', e); sprites = await (await mockMod()).bakeSprites({}); }
  const loadMs = performance.now() - t0;
  if (kit) loaded.set(stage.id, Promise.resolve({ kit, sprites }));
  /** bake another stage's kit and cast (in the background if nobody waits for it); rejects if it cannot be made */
  const fetchStage = st => { if (!loaded.has(st.id)) { const p = (async () => ({ kit: await levelMod.loadKit({ url: st.kit, stage: st }), sprites: await spriteMod.bakeSprites({ stage: st }) }))(); p.catch(() => loaded.delete(st.id)); loaded.set(st.id, p); } return loaded.get(st.id); };
  /** make another stage the one that is played; the next newLevel() builds a shaft of it */
  async function useStage(st) { const got = await fetchStage(st); stage = st; kit = got.kit; sprites = got.sprites; makeLevel = seed => levelMod.generate(kit, { seed, tune: digTune(), stage: st }); }

  const canvas = $('c'); canvas.width = VIEW.w; canvas.height = VIEW.h;     // from here on the renderer owns its pixels; this file only its size on the page
  canvas.addEventListener('webglcontextlost', () => { document.title = 'ERROR'; sorry('The picture went away', 'The graphics chip took it back, which phones do when they run short of memory or the game was left for a while.', ''); });
  const audio = createAudio(); wakeSound = () => audio.resume();
  // ---- the ears. audio.js hears a view of VW x VH with its top at cam.y and pans by x across VW; an upright view is told to it in those terms ----
  const ear = { x: 0, y: 0 }, heard = {}; let earWorld = null, earOf = null;
  const earCam = () => { if (!VIEW.upright) return world.cam; ear.y = world.cam.y + (VIEW.h - VH) / 2; return ear; };
  function hear(e) {
    const cam = earCam(); if (cam !== ear) { audio.event(e, cam); return; }
    const v = e.y - world.cam.y, out = v < 0 ? v : v > VIEW.h ? v - VIEW.h : 0;
    for (const k in heard) delete heard[k]; Object.assign(heard, e); heard.x = Math.max(0, Math.min(VW, (e.x - camX(world)) / VIEW.w * VW)); heard.y = ear.y + (v - out) / VIEW.h * VH + out; audio.event(heard, ear);
  }
  const hearRoom = dt => { if (earCam() !== ear) { audio.tick(dt, world); return; } if (earOf !== world) { earOf = world; earWorld = Object.create(world, { cam: { value: ear } }); } audio.tick(dt, earWorld); };
  const chime = type => { const cam = world ? earCam() : null; audio.event({ type, x: VW / 2, y: (cam ? cam.y : 0) + VH / 2, v: 1 }, cam); };      // a sound of the menus: the middle of the view
  // ---- the two volumes (kept between visits) ----
  const vol = { music: .6, sfx: .8 }, volInputs = [];
  try { const v = JSON.parse(localStorage.getItem('flushed.sound') || 'null'); if (v) for (const k in vol) if (isFinite(v[k])) vol[k] = Math.max(0, Math.min(1, +v[k])); } catch { /* private mode */ }
  const setVol = (bus, v) => { vol[bus] = v; if (audio.setVolume) audio.setVolume(bus, v); try { localStorage.setItem('flushed.sound', JSON.stringify(vol)); } catch { /* private mode */ } for (const [b, i, o] of volInputs) if (b === bus) { if (+i.value !== v) i.value = v; o.textContent = Math.round(v * 100); } };
  /** a Music and an Effects slider; there are several copies (title, pause, developer) and they move together */
  function soundRows(host) {
    for (const [bus, label] of [['music', 'Music'], ['sfx', 'Effects']]) {
      const row = el('label', 'pf-field vrow'), out = el('output', '', Math.round(vol[bus] * 100)), inp = el('input'); inp.type = 'range'; inp.min = 0; inp.max = 1; inp.step = .01; inp.value = vol[bus]; inp.className = bus === 'music' ? 'pf-slider' : 'pf-slider yel';
      inp.addEventListener('input', () => { audio.resume(); setVol(bus, +inp.value); }); inp.addEventListener('change', () => { if (bus === 'sfx') chime('gulp'); });
      row.append(el('span', 'pf-label', label), inp, out); host.append(row); volInputs.push([bus, inp, out]);
    }
  }
  for (const k in vol) if (audio.setVolume) audio.setVolume(k, vol[k]);
  // ---- which tunes play (kept between visits); only when the sound module offers a choice ----
  const themeSel = [], themes = () => audio.themes || null, nice = n => String(n).replace(/[-_]/g, ' ').replace(/^./, c => c.toUpperCase());
  const FRIEND_NAMES = { rabbit: 'Bun-Bun', cow: 'Patty', wombat: 'Cubby' }, friendName = id => FRIEND_NAMES[id] || nice(id);      // the cast's names (WIP: the cast sheet decides)
  const setTheme = (kind, name) => { try { audio.setTheme(kind, name); if (!audio.setStage) { const t = JSON.parse(localStorage.getItem('flushed.themes2') || '{}'); t[kind] = name; localStorage.setItem('flushed.themes2', JSON.stringify(t)); } } catch (e) { /* private mode, or no such tune */ } for (const [k, sel] of themeSel) if (k === kind && sel.value !== name) sel.value = name; };
  const showThemes = () => { if (audio.getTheme) for (const [k, sel] of themeSel) { const v = audio.getTheme(k); if (v && sel.value !== v) sel.value = v; } };
  if (!audio.setStage) try { const t = JSON.parse(localStorage.getItem('flushed.themes2') || 'null'); if (t && themes()) for (const kind in themes()) if (themes()[kind].includes(t[kind])) audio.setTheme(kind, t[kind]); } catch (e) { /* private mode */ }
  function themeRows(host) {
    if (!themes() || !audio.setTheme) return;
    for (const [kind, label] of [['climb', 'Climb tune'], ['boss', 'Boss tune']]) {
      const list = themes()[kind]; if (!list || list.length < 2) continue;
      const row = el('label', 'pf-field vrow trow'), sel = el('select', 'pf-btn sm pick'); for (const n of list) { const o = el('option', '', nice(n)); o.value = n; sel.append(o); }
      sel.value = audio.getTheme ? audio.getTheme(kind) : list[0]; sel.addEventListener('change', () => { audio.resume(); setTheme(kind, sel.value); sel.blur(); });
      row.append(el('span', 'pf-label', label), sel); host.append(row); themeSel.push([kind, sel]);
    }
  }
  let tune_ = null; const music = name => { if (tune_ === name) return; tune_ = name; try { if (audio.music) audio.music(name); } catch (e) { console.warn('music:', e); } };
  let state = 'boot', level, world, renderer, seed = +q.get('seed') || 0, genMs = 0;
  const WALL = stageOf('wall'), say = k => { const s = (level && level.stage) || WALL; return (s.text && s.text[k]) || WALL.text[k]; }, bossName = () => ((level && level.stage) || WALL).boss.name;
  /** a fresh level and a fresh world for it; `carry` keeps the power-ups he has collected */
  async function newLevel(s = 0, carry = false, kind = '') {      // no seed: the next one of his walk
    const a = performance.now(), old = world;
    const key = !s && !kind && kit && levelMod.one ? levelMod.keyOf(levelMod.staged(stage, digTune())) : '', way = key ? nextSeed(key, levelMod.knownOf(key)) : null; seed = s || (way ? way.seed : newSeed());
    try { level = kind === 'playground' ? await levelMod.playground(kit, { seed, tune }) : way && levelMod.one(kit, { ...way, tune: digTune(), stage }) || await makeLevel(seed); } catch (e) { console.warn('level: generate failed, using the stand-in', e); level = await (await mockMod()).loadLevel({}); }
    level.sprites = sprites;
    world = worldMod.createWorld(level);
    if (!world.level) world.level = level;                      // the sound module reads the materials around the hero from here
    try { if (audio.setStage) { audio.setStage(level.stage || undefined); showThemes(); } } catch (e) { console.warn('audio.setStage:', e); }   // R7.6: each stage has its own tunes and boss voice
    if (!world.tune) world.tune = {}; Object.assign(world.tune, tune); if (!world.stream) world.stream = {}; Object.assign(world.stream, stream);
    if (carry && old && world.carry) world.carry(old);
    if (level.playground && world.library) for (const id in POWERUPS) if (!world.library.includes(id)) world.library.push(id);   // everything is free in the playground
    if (!renderer) renderer = renderMod ? renderMod.createRenderer(canvas, level) : debugRenderer(canvas);
    else if (renderer.setLevel) renderer.setLevel(level); else renderer = renderMod.createRenderer(canvas, level);
    fitView(); if ($('bossname')) $('bossname').textContent = bossName();
    genMs = performance.now() - a; markMeter(); toastT = 0; $('toast').style.opacity = 0;   // nothing said about the old level lingers if ($('seed')) $('seed').value = seed;
    return level;
  }

  // ---- the shape of the view (R6.1): lying down 1280 x 720; on a tall window a 640 wide piece of the level, as tall as the glass ----
  const stand = q.has('upright'), MAXH = 1400, UPW = Math.max(240, Math.min(VW, +q.get('wide') || 400));   // upright: how many px of the level fit across the glass (640 was "too far away", 2026-12-26; ?wide=640 for the old view)
  function fitView() {
    if (!world || !renderer) return; const W = $('stage').clientWidth, H = $('stage').clientHeight; if (!W || !H) return;
    const up = H > W * 1.15 && (stand || (world.flex === true && renderer.flex === true)); let w = VW, h = VH;
    if (up) { w = UPW; h = Math.round(UPW * H / W); if (h > MAXH) { h = MAXH; w = Math.round(MAXH * W / H); } }
    const same = VIEW.w === w && VIEW.h === h && VIEW.upright === up;
    if (!same) {
      mouse.x *= w / VIEW.w; mouse.y *= h / VIEW.h; VIEW.w = w; VIEW.h = h; VIEW.upright = up; document.documentElement.classList.toggle('upright', up);
      if (renderer.resize) renderer.resize(); if (world.resize) world.resize(); lean();
    }
    if (up) document.documentElement.style.setProperty('--aim', Math.max(1, Math.min(2.4, 21 / (W * .023))).toFixed(2));
    if (renderer.hud) { renderer.hud.s = renderer.hud.s0 = up ? Math.min(1, VIEW.w / 640) : 1; renderer.hud.up = up; }   // the same size on the glass however far in the view is
    if (renderer.hud) renderer.hud.y = renderer.hud.y0 = up ? Math.round((parseFloat(getComputedStyle(document.querySelector('.safeprobe')).paddingTop) || 0) * VIEW.w / W) : 0;      // hearts and gut clear of a notch
    touch.layout(); if (!same && state !== 'boot') { draw(); ui(); }
  }
  /** ?upright with a world that has no upright camera yet: a plain one, so that the shell can be tried */
  const lean = () => { if (!VIEW.upright || world.flex) return; const h = world.hero, c = world.cam; c.x = Math.max(0, Math.min(VW - VIEW.w, h.x - VIEW.w / 2)); c.y = Math.max(0, Math.min(level.H - VIEW.h + Math.round(.28 * VIEW.h), h.y - VIEW.h * .55)); };
  let fitT = 0; addEventListener('resize', () => { const tall = innerHeight > innerWidth * 1.15; clearTimeout(fitT); if (tall !== VIEW.upright) fitView(); else fitT = setTimeout(fitView, 140); });      // while a window is being dragged the picture stretches; its buffers are rebuilt when it stops

  // ---- state ----
  state = 'title'; let time = 0, forced = null, toastT = 0, wonT = 0, userQuality = false, slow = 0, back = 'play', fresh = 0, busy = false;
  let looping = false, alive = false, stale = true, last = 0, heldFor = 0;      // the frame loop (at the end of this file, where HEAT explains it)
  /** the picture has changed, or may have: draw it, also where it stands still (and start the loop again if it had stopped) */
  function redraw() { stale = true; heldFor = 0; if (looping && !alive) { alive = true; last = 0; requestAnimationFrame(loop); } }
  const show = (id, on) => { $(id).hidden = !on; };
  function setState(s) {
    state = s; redraw(); show('title', s === 'title'); show('pause', s === 'pause'); show('won', s === 'won' && wonT <= 0);
    const pg = !!(level && level.playground); show('cannons', s === 'cannons'); show('meter', s !== 'title' && !pg); show('clock', s !== 'title' && !pg); show('totitle', true); $('totitle').textContent = pg ? 'Leave the playground' : 'Quit to title'; show('hud', s === 'play' || s === 'pause' || s === 'cannons');
    if (s === 'cannons') drawPanel();
    touch.update(world, s === 'play' && !busy);
  }
  function go(mode) { started = true; audio.resume(); if (!level.playground && progress.at !== stage.id) { progress.at = stage.id; saveProgress(); } world.hard = mode === 'hard'; world.restart(); Object.assign(world.tune, tune); wonT = 0; fresh = 0; setState('play'); canvas.focus(); drawHud(); music('climb'); }
  // ---- the veil: anything that makes the player wait says so ----
  let started = false;
  /** resolves once the browser has had the chance to paint (at once when the game is driven by hand) */
  const paint = () => q.has('manual') ? Promise.resolve() : new Promise(r => { let done = false; const f = () => { if (!done) { done = true; r(); } }; requestAnimationFrame(() => requestAnimationFrame(f)); setTimeout(f, 160); });
  async function veiled(text, work) {
    if (busy) return; busy = true; redraw(); $('veilnote').textContent = text; show('veil', true); const t = performance.now(); await paint();
    try { await work(); } catch (e) { console.error(e); toast('That did not work: ' + (e && e.message || e), 3); }
    await paint(); const left = 380 - (performance.now() - t); if (left > 0 && !q.has('manual')) await new Promise(r => setTimeout(r, left));   // never a flicker
    show('veil', false); busy = false;
  }
  /** start or restart from a button or a key: the first start wakes the sound and warms the picture, so it gets the veil */
  const start = mode => started ? go(mode) : veiled('Filling the shaft', async () => { go(mode); draw(); if (renderer.finish) renderer.finish(); });
  const kindNow = () => level && level.playground ? 'playground' : '';
  /** a different level: after a win (keeping what he found), after a flush on hard, or when asked */
  const another = (carry, s) => veiled(kindNow() ? 'Rearranging the playground' : 'Digging a new shaft', async () => { const mode = world.hard ? 'hard' : 'easy'; await newLevel(s, carry, kindNow()); world.hard = mode === 'hard'; wonT = 0; fresh = 0; setState('play'); drawHud(); music('climb'); });
  /** another stage: from the title's picker (a fresh start), or after a win (he keeps what he found) */
  const toStage = (st, carry, then = 'play') => veiled(carry ? `Up the pipe to ${st.name}` : `Opening ${st.name}`, async () => {
    const mode = world.hard ? 'hard' : 'easy'; await useStage(st); await newLevel(0, carry); world.hard = mode === 'hard'; wonT = 0; fresh = 0;
    if (then === 'play') { progress.at = st.id; saveProgress(); setState('play'); canvas.focus(); drawHud(); music('climb'); } else { music('none'); setState('title'); drawHud(); }
    drawStages();
  });
  /** the title's row of stages: all of them can be picked while the game is being built; a tick on the ones he has beaten */
  function drawStages() {
    const host = $('stages'); if (!host) return; host.textContent = '';
    for (const st of STAGES) { if (st.wip && st.id !== stage.id) continue; const b = el('button', 'pf-item stagebtn' + (st.id === stage.id ? ' on' : ''), `${st.n}. ${st.name}${progress.done[st.id] ? ' ✓' : ''}`); b.title = st.line || ''; b.onclick = () => { if (st.id !== stage.id) toStage(st, false, 'title'); }; host.append(b); }
  }
  /** the playground: a simple room, endless food, every power-up, enemies that keep coming */
  function playground() {
    if (!levelMod.playground || !kit) { toast('The playground is not built yet', 2.2); return; }
    veiled('Setting up the playground', async () => { started = true; audio.resume(); await newLevel(0, false, 'playground'); world.hard = false; wonT = 0; fresh = 0; setState('play'); canvas.focus(); drawHud(); music('climb'); });
  }
  const toTitle = () => veiled('Back to the shaft', async () => { await newLevel(0, false); wonT = 0; fresh = 0; music('none'); setState('title'); drawHud(); });
  function toast(text, secs = 1.8) { $('toast').textContent = text; $('toast').style.opacity = 1; toastT = secs; }
  function onEvent(e) {
    if (e.type === 'flag') toast('Flag! Hearts refilled');
    else if (e.type === 'die') { toast(world.hard ? 'Flushed. A new shaft awaits' : 'Flushed. Back to the flag', 2.2); if (world.hard) fresh = 1.15; }
    else if (e.type === 'heart') toast('Heart');
    else if (e.type === 'powerup') { const p = POWERUPS[e.id]; const inRight = (world.cannons || [])[1] && world.cannons[1].includes(e.id); toast(p ? `${p.name}: ${p.does}. ${inRight ? touch.on ? 'Loaded in cannon 2. The button with three slots changes it' : `Loaded in your right-button cannon. ${keyName(KEYMAP.cannons[0])} to change` : touch.on ? 'The button with three slots loads it' : `${keyName(KEYMAP.cannons[0])} to load it`}` : 'Power-up', 3.4); drawHud(); }
    else if (e.type === 'full') toast('Full! Poop to make room', 1.2);
    else if (e.type === 'boss') { toast(say('wake'), 2.4); music('boss'); }
    else if (e.type === 'bossdown') { toast(say('down'), 3.5); music('victory'); }
    else if (e.type === 'lock') toast(say('lock'), 2);
    else if (e.type === 'bosseat') toast(say('open'), 1.8);
    else if (e.type === 'flushwarn') { if (flushTold < 2 && !(world.boss && world.boss.awake)) { flushTold++; toast('Flush coming: get under something!', 3); } }      // the Bathroom: told the first two times, then the sound says it
    else if (e.type === 'bosshint') toast(e.text || 'He shrugs it off while the fire burns: poop in the flues', 4);      // R8: the Stoker, the first time poop bakes off him
    else if (e.type === 'friendfree') toast(`${e.name || (level.stage && level.stage.friend ? friendName(level.stage.friend) : 'Your friend')} is free!`, 3);
    else if (e.type === 'respawn') music(world.boss && world.boss.awake ? 'boss' : 'climb');
    else if (e.type === 'win') {
      const s = world.stats || {}; wonT = 1.6; state = 'won'; music(s.boss ? 'victory' : 'none');
      const st = level.stage, nx = st && !level.playground ? nextStage(st.id) : null;
      if (st && !level.playground) { progress.done[st.id] = true; if (nx) progress.at = nx.id; saveProgress(); }
      const end = !!(st && st.last && s.boss && !level.playground);                     // the last boss is down: the ending, in place of "On to ..."
      $('next').textContent = end ? 'Play it all again' : nx ? `On to ${nx.name}` : 'Next shaft';
      $('wonbig').textContent = end ? 'Flushed no more!' : 'Out you pop!'; $('won').classList.toggle('ending', end);
      { const names = STAGES.filter(x => x.friend).map(x => friendName(x.friend)); $('wonend').hidden = !end; if (end) $('wonend').innerHTML = `You climbed all the way out, and ${names.slice(0, -1).map(n => `<b>${n}</b>`).join(', ')} and <b>${names[names.length - 1]}</b> came with you.<br>Six rooms, six bosses, one very long way up.`; }
      if (nx) { fetchStage(nx).catch(e => console.warn('next stage:', e)); try { if (renderer.prepare) renderer.prepare(nx); } catch (e) { console.warn('renderer.prepare:', e); } }
      { const st = (n, l) => `<span class="pf-stat"><b class="pf-num">${n}</b><span class="pf-label">${l}</span></span>`;
        $('wonstats').innerHTML = `<div class="pf-slab sunk pf-row wrap">${st(clock(world.time), 'Time')}${st(s.eaten | 0, 'Eaten')}${st(s.sprayed | 0, 'Pooped')}${st(s.kills | 0, say('kills'))}${st(s.deaths | 0, 'Flushes')}</div><p>${s.boss ? `${bossName()} fell in <b>${clock(s.boss)}</b>` : ''}${s.boss && level.stage && level.stage.friend ? ` &nbsp; <b>${friendName(level.stage.friend)}</b> is free!` : ''}</p><p class="small">Mode ${world.hard ? 'hard' : 'easy'} &nbsp; Shaft ${seed}</p>`; }
    }
  }

  // ---- the meter, the clock, hints ----
  let span = 1; const up = y => Math.max(0, Math.min(1, (level.spawn.y - y) / span));
  function markMeter() { span = Math.max(1, level.spawn.y - level.exit.y); $('meter').querySelectorAll('b').forEach(b => b.remove()); for (const c of level.checkpoints || []) { const b = el('b'); b.style.top = (1 - up(c.y)) * 100 + '%'; $('meter').append(b); } }
  const dot = $('meter').firstElementChild;
  let hintNow = null, bossF = -1, teethN = -1, teethAll = 0; let flushTold = 0;
  function ui() {
    const h = world.hero; dot.style.top = (1 - up(h.y)) * 100 + '%'; $('clock').textContent = clock(world.time || 0);
    let text = null; if (state === 'play') for (const k of level.hints || []) if (h.x >= k.x0 && h.x <= k.x1 && h.y >= k.y0 && h.y <= k.y1) { text = k.text; break; }
    if (text !== hintNow) { hintNow = text; if (text) $('hint').textContent = touch.on ? thumbed(text) : keyed(text); $('hint').style.opacity = text ? 1 : 0; }
    const b = world.boss, on = !!(b && b.awake && b.hp > 0 && state !== 'title');
    if ($('boss').hidden === on) { $('boss').hidden = !on; if (on) $('bossname').textContent = b.name || 'The Boss'; }
    if (on) { const f = Math.max(0, Math.min(1, b.hp / (b.max || 1))); if (f !== bossF) { bossF = f; $('bossfill').style.width = f * 100 + '%'; $('boss').dataset.phase = b.phase | 0; } }
    if (on) {                                                            // a boss whose teeth are its health (the shark) gets a row of teeth for a bar: they drop out from the right
      const t = b.teeth, n = t ? Math.max(0, t.left | 0) : -1;
      if ($('boss').classList.contains('teeth') !== !!t) { $('boss').classList.toggle('teeth', !!t); teethN = -1; teethAll = 0; }
      if (t && n !== teethN) {
        if (n > teethAll) { teethAll = Math.max(n, teethAll ? 0 : 24); const box = $('bossteeth'); box.textContent = ''; for (let i = 0; i < teethAll; i++) box.append(el('u')); }
        teethN = n; const us = $('bossteeth').children; for (let i = 0; i < us.length; i++) us[i].classList.toggle('out', i >= n);
      }
    } else if (teethN !== -1) { teethN = -1; teethAll = 0; }
    const auto = !!h.auto && state === 'play'; if ($('auto').hidden === auto) $('auto').hidden = !auto;
    { const ex = level.exit, sx = ex && ex.x - camX(world), sy = ex && ex.y - world.cam.y, over = !!ex && sx > -90 && sx < 230 && sy > VIEW.h - 190 && sy < VIEW.h + 60, hud = $('hud'); if (hud.classList.contains('faint') !== over) hud.classList.toggle('faint', over); }   // the cannons step aside for an exit behind them
    const aim = state === 'play' && !busy && aimView, ring = $('aim');     // the bold target; the system cursor hides while it shows
    if (ring.hidden === !!aim) { ring.hidden = !aim; $('frame').classList.toggle('aiming', !!aim); }
    if (aim) ring.style.transform = `translate(${(aim.x / VIEW.w * 100).toFixed(2)}cqw, ${(aim.y / VIEW.w * 100).toFixed(2)}cqw) translate(-50%, -50%)${touch.on || VIEW.upright ? ' scale(var(--aim))' : ''}`;
    touch.update(world, state === 'play' && !busy);
  }

  // ---- power-up pictures for the panels (lit icons from the sprite bake; a coloured disc if there are none) ----
  const iconUrl = {};
  for (const id in POWERUPS) {
    const im = sprites.icons && sprites.icons['pu.' + id], c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d');
    if (im) g.putImageData(im, 0, 0); else { g.fillStyle = `hsl(${Object.keys(POWERUPS).indexOf(id) * 36} 70% 55%)`; g.beginPath(); g.arc(32, 32, 26, 0, 7); g.fill(); g.fillStyle = '#fff'; g.font = '700 30px sans-serif'; g.textAlign = 'center'; g.fillText(POWERUPS[id].name[0], 32, 43); }
    iconUrl[id] = c.toDataURL();
  }
  const STAGE = ['out of the butt', 'in the air', 'where it lands'], BTN = ['Left button', 'Right button'], BTN_TOUCH = ['Cannon 1', 'Cannon 2'];
  const cannons = () => world.cannons || [[null, null, null], [null, null, null]], library = () => world.library || [];
  /** the two cannons, small, in the corner of the game */
  function drawHud() {
    const h = $('hud'); h.textContent = '';
    cannons().forEach((c, i) => { const row = el('div', 'hrow'); row.append(el('span', 'hbtn', i ? 'R' : 'L')); for (const id of c) { const s = el('i', id ? '' : 'empty'); if (id) s.style.backgroundImage = `url(${iconUrl[id]})`; row.append(s); } h.append(row); });
    h.append(el('small', '', keyName(KEYMAP.cannons[0]))); touch.cannons(cannons(), iconUrl);
  }
  /** what a cannon does, in the player's words: one phrase per filled slot, in order */
  const describe = c => { const parts = c.map((id, k) => id && POWERUPS[id] ? POWERUPS[id].slots[k] : null).filter(Boolean); return parts.length ? parts.join(', then ') : 'plain poop: piles up, sets hard, boosts your jumps'; };
  let picked = null;   // { id, from: [cannon, slot] | null }: the power-up in hand
  function equip(c, s, id) { if (world.equip) world.equip(c, s, id); else cannons()[c][s] = id; }
  function drop(c, s) {   // put what is in hand into a slot (swapping with what was there), or pick up what is there
    const there = cannons()[c][s];
    if (!picked) { if (there) picked = { id: there, from: [c, s] }; drawPanel(); return; }
    if (picked.from && (picked.from[0] !== c || picked.from[1] !== s)) { equip(c, s, picked.id); if (there) equip(picked.from[0], picked.from[1], there); }
    else if (!picked.from) equip(c, s, picked.id);
    picked = null; chime('heart'); drawPanel(); drawHud();
  }
  function shelve() { if (picked && picked.from) { equip(picked.from[0], picked.from[1], null); } picked = null; drawPanel(); drawHud(); }
  function drawPanel() {
    const box = $('cannonbox'); box.textContent = '';
    cannons().forEach((c, i) => {
      const row = el('div', 'cannon'); row.append(el('b', '', (touch.on ? BTN_TOUCH : BTN)[i]));
      const slots = el('div', 'slots');
      c.forEach((id, k) => {
        const s = el('button', 'pf-item slot' + (id ? '' : ' empty') + (picked && picked.from && picked.from[0] === i && picked.from[1] === k ? ' on' : '')); s.draggable = !!id && !touch.on;
        if (id) { const im = el('img'); im.src = iconUrl[id]; im.draggable = false; s.append(im, el('span', '', POWERUPS[id].name)); } else s.append(el('span', 'none', 'empty'));
        s.append(el('small', '', STAGE[k]));
        s.onclick = () => drop(i, k);
        s.ondragstart = e => { picked = { id, from: [i, k] }; e.dataTransfer.setData('text/plain', id); e.dataTransfer.effectAllowed = 'move'; };
        s.ondragover = e => e.preventDefault(); s.ondrop = e => { e.preventDefault(); if (picked) drop(i, k); };
        slots.append(s); if (k < 2) slots.append(el('i', 'arrow', '\u2192'));
      });
      row.append(slots, el('p', 'does', describe(c))); box.append(row);
    });
    const lib = $('library'); lib.textContent = ''; const used = new Set(cannons().flat().filter(Boolean)), own = library();
    for (const id in POWERUPS) {
      const have = own.includes(id), b = el('button', 'pf-item item' + (have ? '' : ' locked') + (used.has(id) ? ' used' : '') + (picked && !picked.from && picked.id === id ? ' on' : '')); b.disabled = !have; b.draggable = have && !used.has(id) && !touch.on;
      const im = el('img'); im.src = iconUrl[id]; im.draggable = false; b.append(im, el('span', '', have ? POWERUPS[id].name : '?'), el('small', '', have ? POWERUPS[id].does : 'not found yet'));
      b.onclick = () => { if (used.has(id)) { const c = cannons(); for (let i = 0; i < 2; i++) for (let k = 0; k < 3; k++) if (c[i][k] === id) picked = { id, from: [i, k] }; } else picked = picked && picked.id === id ? null : { id, from: null }; drawPanel(); };
      b.ondragstart = e => { picked = { id, from: null }; e.dataTransfer.setData('text/plain', id); e.dataTransfer.effectAllowed = 'move'; };
      lib.append(b);
    }
    lib.ondragover = e => e.preventDefault(); lib.ondrop = e => { e.preventDefault(); shelve(); };
    $('unload').hidden = !(picked && picked.from);
    $('panelnote').textContent = picked ? `Holding ${POWERUPS[picked.id].name}: ${touch.on ? 'tap' : 'click'} a slot to put it there` : (touch.on ? 'Tap' : 'Click') + ' a power-up, then a slot. The order is the life of the poop: out of the butt, in the air, where it lands.';
  }
  function panel(open) { if (open) { back = state === 'title' ? 'title' : 'play'; picked = null; setState('cannons'); } else { picked = null; setState(back); drawHud(); } }
  $('cannonsdone').onclick = () => panel(false); $('cannonsbtn').onclick = () => panel(true); $('unload').onclick = shelve;

  // ---- the developer panel: the numbers behind the game, live ----
  const DEV = [
    ['heroSpeed', 'Your speed', .5, 2, .05, ''], ['enemySpeed', 'Enemy speed', 0, 3, .05, ''], ['enemyCount', 'How many enemies', 0, 3, .05, 'restart'],
    ['armoured', 'Armoured (two stomps)', 0, 1, .05, 'restart'], ['proof', 'Poop-proof', 0, 1, .05, 'restart'], ['drops', 'Things falling from above', 0, 3, .05, ''],
    ['streams', 'Water push', 0, 3, .05, ''], ['gutBlocks', 'A full gut stops eating', 0, 1, 1, ''],
    ['throwers', 'Enemies that throw', 0, 1, .05, 'restart'], ['poopers', 'Dirty ducks', 0, 1, .05, ''], ['bossHealth', 'Boss health', .25, 3, .05, 'restart'], ['bossSpeed', 'Boss speed', .5, 2, .05, ''],
    ['powerups', 'Power-ups in a shaft', 0, 1, .05, 'restart'], ['goo', 'Edible goo from above', 0, 3, .05, ''], ['bossFood', 'Food in the boss room', .25, 3, .05, ''],
  ];
  const BASE = [['size', 'Size'], ['weight', 'Weight'], ['spread', 'Spread'], ['runny', 'Runny'], ['power', 'Power']];
  function slider(host, label, min, max, step, get, set, tag) {
    const row = el('label', 'drow'), out = el('output', '', (+get()).toFixed(2)), inp = el('input'); inp.type = 'range'; inp.min = min; inp.max = max; inp.step = step; inp.value = get(); inp.className = 'pf-slider';
    inp.addEventListener('input', () => { set(+inp.value); out.textContent = (+inp.value).toFixed(2); saveDev(); });
    row.append(el('span', '', label + (tag ? ' *' : '')), inp, out); host.append(row); return inp;
  }
  function buildDev() {
    const host = $('devrows'); host.textContent = '';
    for (const [k, label, min, max, step, tag] of DEV) slider(host, label, min, max, step, () => tune[k], v => { tune[k] = v; if (world.tune) world.tune[k] = v; }, tag);
    host.append(el('h4', '', 'Plain poop (an empty cannon)'));
    for (const [k, label] of BASE) slider(host, label, 0, 1, .01, () => stream[k], v => { stream[k] = v; if (world.stream) world.stream[k] = v; });
  }
  for (const id of ['titlesound', 'pausesound', 'devsound']) { soundRows($(id)); themeRows($(id)); }
  buildDev();
  $('devnew').onclick = () => another(true, +$('seed').value || 0); $('devrandom').onclick = () => another(true);
  $('devrestart').onclick = () => start(world.hard ? 'hard' : 'easy');
  $('devall').onclick = () => { if (world.debug && world.debug.giveAll) world.debug.giveAll(); else if (world.library) for (const id in POWERUPS) if (!world.library.includes(id)) world.library.push(id); toast('Every power-up is in your library', 1.6); if (state === 'cannons') drawPanel(); };
  $('devgod').onchange = e => { if (world.debug) world.debug.god = e.target.checked; };
  $('devclassic').checked = classic; $('devclassic').onchange = e => { classic = e.target.checked; if (kindNow()) return; another(true, seed); };
  $('devfill').onclick = () => { if (world.debug && world.debug.fill) world.debug.fill(8); };
  $('devboss').onclick = () => { if (world.debug && world.debug.toBoss) { if (kindNow()) { toast('Leave the playground first', 1.6); return; } if (state !== 'play') go(world.hard ? 'hard' : 'easy'); world.debug.toBoss(); toast('The rest, under the boss room', 1.6); } else toast('This world has no boss yet', 1.6); };
  $('devreset').onclick = () => { Object.assign(tune, TUNE); Object.assign(stream, STREAM); Object.assign(world.tune, tune); Object.assign(world.stream, stream); saveDev(); buildDev(); };
  const dev = on => { show('dev', on); };
  $('devclose').onclick = () => dev(false); $('devbtn').onclick = () => dev($('dev').hidden);

  // ---- the Keys menu: every action, its keys as chips; click one and press the new key ----
  let listen = null;     // { n, i }: the chip waiting for a key
  const kbd = t => el('kbd', 'pf-key', t), words = (...parts) => { const f = document.createDocumentFragment(); for (const p of parts) f.append(typeof p === 'string' ? p : p); return f; };
  function drawKeysHint() {
    const h = $('keyshint'); h.textContent = '';
    if (touch.on) { for (const [b, t] of [['Left thumb', ': anywhere on the lower left, drag to walk, up to jump, down to drop or dive'], ['Top of the screen', ': drag to look around'], ['Mouth', ': hold and drag toward food. A tap keeps him eating'], ['1 and 2', ': your cannons. Hold to fire, drag to aim']]) { const p = el('p'); p.append(el('b', '', b), t); h.append(p); } h.append(el('p', 'sideways', 'Turn it sideways for a bigger picture')); return; }
    const sp = ' \u00a0 ', K = n => kbd(keyName(KEYMAP[n][0])), M = n => kbd(mainKey(n));
    const jump = KEYMAP.jump.slice(0, 2).flatMap((k, i) => i ? [' or ', kbd(keyName(k))] : [kbd(keyName(k))]);
    h.append(words(M('left'), M('right'), ' move', sp, ...jump, ' jump', sp, 'mouse aims', sp, kbd('left button'), ' first cannon', sp, kbd('right button'), ' second cannon'), el('br'),
      words(M('eat'), ' or ', kbd('middle button'), ' hold to eat toward the cursor, tap to keep eating', sp, K('cannons'), ' load your cannons', sp, K('pause'), ' pause', sp, K('restart'), ' restart', sp, K('another'), ' new shaft'), el('br'),
      words(K('mute'), ' sound', sp, K('full'), ' full screen', sp, kbd('`'), ' developer', sp, 'no mouse: ', K('fire1'), ' ', K('fire2'), ' fire, ', K('up'), ' ', K('down'), ' aim', sp, 'gamepad: A or left bumper jump, X or right bumper eat, triggers fire, right stick aims, Select cannons, Start pause; in menus: stick, A, B'));
  }
  const KEYNOTE = 'Click a key to change it, or + to add another. The mouse buttons, the gamepad and Esc stay as they are.';
  function drawKeys(note) {
    const box = $('keylist'); box.textContent = '';
    for (const [n, label] of KEY_ACTIONS) {
      box.append(el('b', '', label)); const chips = el('div', 'kchips');
      KEYMAP[n].forEach((k, i) => { const on = listen && listen.n === n && listen.i === i, c = el('button', 'pf-btn sm kchip' + (on ? ' yel listen' : ''), on ? 'press a key' : keyName(k)); c.onclick = () => { listen = { n, i }; drawKeys('Press the new key. Backspace takes this one away, Esc leaves it.'); }; chips.append(c); });
      if (KEYMAP[n].length < MAX_KEYS) { const on = listen && listen.n === n && listen.i === KEYMAP[n].length, c = el('button', 'pf-btn sm kchip add' + (on ? ' yel listen' : ''), on ? 'press a key' : '+'); c.onclick = () => { listen = { n, i: KEYMAP[n].length }; drawKeys('Press the key to add. Esc leaves it.'); }; chips.append(c); }
      box.append(chips);
    }
    $('keynote').textContent = note || KEYNOTE;
  }
  function saveKeys() { try { localStorage.setItem(KEYS_SAVE, JSON.stringify(KEYMAP)); } catch (e) { } drawKeysHint(); if (world) drawHud(); }
  const labelOf = n => KEY_ACTIONS.find(a => a[0] === n)[1];
  function keyMenuKey(e) {
    const code = e.code;
    if (!listen) { if (code === 'Escape' || code === 'Enter') keysMenu(false); return; }
    const { n, i } = listen, list = KEYMAP[n], had = list[i];
    if (code === 'Escape') { listen = null; drawKeys(); return; }
    if (code === 'Backspace' || code === 'Delete') {
      if (had == null) { listen = null; drawKeys(); return; }
      if (list.length < 2) { listen = null; drawKeys(`${labelOf(n)} needs at least one key.`); return; }
      list.splice(i, 1); listen = null; saveKeys(); drawKeys(); return;
    }
    if (FIXED_KEYS.has(code) || !code) { drawKeys(`${keyName(code) || 'That key'} is kept for the game itself. Press another, or Esc.`); return; }
    const other = boundKey(code); let note = '';
    if (other === n) { listen = null; drawKeys(list.indexOf(code) === i ? '' : `${keyName(code)} already does ${labelOf(n)}.`); return; }
    if (other && !(other === n && list.indexOf(code) === i)) {            // someone has it already: it moves here
      const ol = KEYMAP[other], at = ol.indexOf(code);
      if (other !== n && ol.length < 2) { if (had == null) { drawKeys(`${keyName(code)} is the only key for ${labelOf(other)}. Give that another key first, or press a different one.`); return; } ol[at] = had; note = `${labelOf(other)} is now ${keyName(had)}.`; }   // a swap, so nothing is left without a key
      else { ol.splice(at, 1); if (other !== n) note = `${keyName(code)} no longer does ${labelOf(other)}.`; }
    }
    const j = Math.min(i, list.length); if (!list.includes(code)) list[j] = code;
    listen = null; keys.clear(); saveKeys(); drawKeys(note);
  }
  function keysMenu(open) { listen = null; keys.clear(); show('keysmenu', open); if (open) drawKeys(); }
  $('keysbtn').onclick = $('keysbtn2').onclick = () => keysMenu(true); $('keysdone').onclick = () => keysMenu(false);
  $('keysreset').onclick = () => { for (const n in DEFAULT_KEYS) KEYMAP[n] = [...DEFAULT_KEYS[n]]; listen = null; saveKeys(); drawKeys('Back to the usual keys.'); };
  drawKeysHint();

  // ---- touch: the small buttons, and saying things for thumbs when there are thumbs ----
  const fullEl = $('stage'), canFull = !!(fullEl.requestFullscreen || fullEl.webkitRequestFullscreen) && !!(document.fullscreenEnabled || document.webkitFullscreenEnabled);
  const isFull = () => document.fullscreenElement || document.webkitFullscreenElement;
  const flipFull = () => { try { const p = isFull() ? (document.exitFullscreen || document.webkitExitFullscreen).call(document) : (fullEl.requestFullscreen || fullEl.webkitRequestFullscreen).call(fullEl); if (p && p.catch) p.catch(() => {}); } catch (e) { /* not allowed here */ } };
  for (const id of ['fullbtn', 'fullbtn2']) if ($(id)) { $(id).hidden = !canFull || IN_APP; $(id).onclick = flipFull; }      // the phone app is full screen already
  touch.pauseBtn.onclick = () => { if (state === 'play' && !busy) setState('pause'); }; touch.cannonsBtn.onclick = () => { if (state === 'play' && !busy) panel(true); };
  touch.onmode = v => { mouse.t = -1e9; mouse.b1 = mouse.b2 = mouse.b3 = false; aimView = null; hintNow = null; if (v) keysMenu(false); drawKeysHint(); if (!world) return; drawHud(); if (state === 'cannons') drawPanel(); };
  touch.refresh = () => world && touch.update(world, state === 'play' && !busy);
  document.addEventListener('visibilitychange', () => { if (document.hidden && touch.on && state === 'play' && !q.has('manual')) setState('pause'); });     // another app in front: a phone does not always say blur

  // ---- input ----
  addEventListener('keydown', e => {
    if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT') && e.code !== 'Tab' && e.code !== 'Escape' && e.code !== 'Backquote' && e.code !== 'F2') return;   // sliders and the seed box keep their keys
    const mine = !e.ctrlKey && !e.metaKey && (boundKey(e.code) || ['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab'].includes(e.code));   // keys the page must not act on itself
    if (!$('keysmenu').hidden) { e.preventDefault(); if (!e.repeat) keyMenuKey(e); return; }
    if ((mine || e.code === 'Enter' || e.code === 'Escape') && e.isTrusted) touch.away(true);      // a real keyboard puts the thumb controls away; a made-up key (the phone app's Back) does not
    if (e.repeat) { if (mine) e.preventDefault(); return; }
    audio.resume(); keys.add(e.code);
    if (e.code === 'Backquote' || e.code === 'F2') { e.preventDefault(); dev($('dev').hidden); return; }
    if (is('cannons', e.code)) { e.preventDefault(); keys.delete(e.code); if (state === 'cannons') panel(false); else if (state === 'play' || state === 'title' || state === 'pause') { if (state === 'pause') state = 'play'; panel(true); } return; }
    if (state === 'cannons') { if (e.code === 'Escape' || e.code === 'Enter') panel(false); return; }
    if (mine) e.preventDefault();
    if (busy) return;
    if (state === 'title') { if (e.code === 'Enter' || e.code === 'Space') { start('easy'); keys.delete(e.code); } }
    else if (is('pause', e.code) || e.code === 'Escape') setState(state === 'pause' ? 'play' : state === 'play' ? 'pause' : state);
    else if (is('restart', e.code)) start(world.hard ? 'hard' : 'easy');
    else if (is('another', e.code)) another(true);
    else if (state === 'won' && wonT <= 0 && e.code === 'Enter') another(true);
    if (is('mute', e.code)) { audio.setMuted(!audio.muted); toast(audio.muted ? 'Sound off' : 'Sound on', 1); }
    if (e.code === 'KeyH') $('numbers').hidden = !$('numbers').hidden;
    if (is('full', e.code)) { if (document.fullscreenElement) document.exitFullscreen(); else $('stage').requestFullscreen && $('stage').requestFullscreen().catch(() => {}); }
    if (['Digit1', 'Digit2', 'Digit3'].includes(e.code)) { userQuality = true; renderer.setQuality(+e.code.slice(5) - 1); redraw(); }
  });
  addEventListener('keyup', e => keys.delete(e.code));
  addEventListener('blur', () => { keys.clear(); mouse.b1 = mouse.b2 = mouse.b3 = false; if (state === 'play' && !q.has('manual')) setState('pause'); });
  $('easy').onclick = () => start('easy'); $('hard').onclick = () => start('hard'); $('playbtn').onclick = playground; $('totitle').onclick = toTitle;
  // the phone app's Back button (android/: the shell calls this before anything else; true = "I used it")
  window.appBack = () => {
    if (busy) return true;
    if (!$('keysmenu').hidden) { keyMenuKey({ code: 'Escape', preventDefault() {} }); return true; }
    if (state === 'cannons') { panel(false); return true; }
    if (state === 'play') { setState('pause'); return true; }
    if (state === 'title') return false;                        // from the title, Back leaves for the main page
    toTitle(); return true;                                     // paused, won, flushed: back to the title
  };
  $('resume').onclick = () => setState('play'); $('again').onclick = () => start(world.hard ? 'hard' : 'easy'); $('fresh').onclick = () => another(true);
  $('next').onclick = () => { const nx = level.stage && !level.playground ? nextStage(level.stage.id) : null; if ($('won').classList.contains('ending')) toStage(STAGES[0], false); else if (nx && progress.done[level.stage.id]) toStage(nx, true); else another(true); };
  drawStages(); $('replay').onclick = () => start(world.hard ? 'hard' : 'easy');
  const place = e => { const r = canvas.getBoundingClientRect(); mouse.x = Math.max(0, Math.min(VIEW.w, (e.clientX - r.left) / r.width * VIEW.w)); mouse.y = Math.max(0, Math.min(VIEW.h, (e.clientY - r.top) / r.height * VIEW.h)); mouse.t = performance.now(); };
  // which buttons are down comes from `buttons` (1 left, 2 right, 4 middle) on every pointer event, because pressing a second
  // button while one is held arrives as a pointermove, not a pointerdown
  const read = e => { if (e.pointerType === 'touch') return; place(e); mouse.b1 = !!(e.buttons & 1); mouse.b2 = !!(e.buttons & 2); mouse.b3 = !!(e.buttons & 4); };
  canvas.addEventListener('pointerdown', e => { if (e.pointerType === 'touch') return; audio.resume(); read(e); try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* a made-up pointer in tests */ } e.preventDefault(); });
  canvas.addEventListener('pointermove', read); canvas.addEventListener('pointerup', read);
  canvas.addEventListener('pointercancel', () => { mouse.b1 = mouse.b2 = mouse.b3 = false; });
  canvas.addEventListener('mousedown', e => { if (e.button === 1) e.preventDefault(); });   // no auto-scroll compass on the middle button
  canvas.addEventListener('auxclick', e => e.preventDefault()); canvas.addEventListener('contextmenu', e => e.preventDefault());

  // ---- the menus by controller (padnav.js): whichever menu is on top; B backs out of it ----
  const PANES = ['sorry', 'keysmenu', 'cannons', 'won', 'pause', 'title'];
  const isUp = id => { const e = $(id); return !!e && !e.hidden; };
  const nav = createPadNav({
    pane: () => { if (busy || isUp('veil') || isUp('load')) return null; for (const id of PANES) if (isUp(id)) return $(id); return null; },
    back: () => { if (isUp('keysmenu')) keyMenuKey({ code: 'Escape', preventDefault() {} }); else if (state === 'cannons') panel(false); else if (state === 'pause') setState('play'); },
  });
  const padMenus = (now, pad = thePad()) => { if (nav.poll(pad, now)) padWait = true; };

  // ---- one step, one picture ----
  const simStep = () => {
    const a = performance.now(), inp = readInput(forced, world, a);
    if (inp.start && !padStart && (state === 'play' || state === 'pause')) setState(state === 'pause' ? 'play' : 'pause'); padStart = !!inp.start;
    if (inp.select && !padSelect && !busy && (state === 'play' || state === 'cannons') && $('keysmenu').hidden) panel(state === 'play'); padSelect = !!inp.select;   // Select: the cannons
    if (state === 'title' && !busy && inp.start && !keys.size && $('keysmenu').hidden) start('easy');      // (A presses whatever the mark is on: padnav.js)
    if (state === 'pause' || state === 'cannons' || busy) return 0;
    world.step(DT, state === 'play' ? inp : NONE); time += DT; lean();
    if (world.events.length) { for (const e of world.events) { hear(e); onEvent(e); } world.events.length = 0; }
    if (fresh > 0) { fresh -= DT; if (fresh <= 0) another(false); }
    if (wonT > 0) { wonT -= DT; if (wonT <= 0) setState('won'); }
    if (toastT > 0) { toastT -= DT; if (toastT <= 0) $('toast').style.opacity = 0; }
    hearRoom(DT);
    return performance.now() - a;
  };
  // The Bathroom's lever hangs in the top left corner of the Hand's room, where the hearts and the gut are drawn: they step aside for it
  // (he has to see the lever, to soil it). 340 by 118 is the size the renderer draws them at.
  const hudDodge = () => { const h = renderer.hud, lv = world && world.level && world.level.lever; if (!h) return; const y0 = h.y0 || 0, s0 = h.s0 || 1; let x = 0, y = y0, s = s0;
    if (lv) { const vx = lv.x - world.cam.x, vy = lv.y - world.cam.y; if (vx > -80 && vx < 340 * s0 + 80 && vy > y0 - 80 && vy < y0 + 118 * s0 + 60) { if (h.up) y = vy + 64; else { s = s0 * .6; x = vx + 70; } } }   // lying down: smaller, between the lever and the boss's bar (below it they covered the ledges he stands on); upright: below it
    const to = (a, b, near) => a + (b - a) * (Math.abs(b - a) < near ? 1 : .18); h.x = to(h.x, x, 1); h.y = to(h.y, y, 1); h.s = to(h.s, s, .01); };
  const draw = () => { const a = performance.now(); hudDodge(); renderer.draw(world, time); return performance.now() - a; };

  const ema = { frame: 16.7, sim: 0, draw: 0 };
  const numbers = () => {
    if ($('numbers').hidden) return;
    const s = world.stats || {}, r = renderer.stats || {}, h = world.hero;
    $('numbers').textContent = (1000 / ema.frame).toFixed(0) + ' fps   frame ' + ema.frame.toFixed(1) + ' ms   sim ' + ema.sim.toFixed(2) + ' ms   draw call ' + ema.draw.toFixed(2) + ' ms' + (r.gpuMs ? '   gpu ' + r.gpuMs.toFixed(1) + ' ms' : '') +
      '\nchunks ' + (s.live | 0) + '   hero ' + (h.x | 0) + ', ' + (h.y | 0) + '   cam ' + (world.cam.y | 0) + '   shaft ' + seed + '   baked in ' + (loadMs / 1000).toFixed(1) + ' s, level in ' + genMs.toFixed(0) + ' ms' + (r.quality != null ? '   quality ' + (r.quality + 1) + '/3' : '') +
      (level.mock ? '   [stand-in level]' : '') + (sprites.mock ? '   [stand-in sprites]' : '') + (world.stub ? '   [stand-in world]' : '') + (renderer.debug ? '   [debug view]' : '');
  };
  if (q.has('mute')) audio.setMuted(true);                       // ?mute: silent from the start (testing; the M key turns sound back on)
  if (q.has('debug')) $('numbers').hidden = false;

  await newLevel(seed);
  $('load').remove();

  // app: for driving the game by hand (the pane this is tested in throttles animation while hidden)
  const app = window.app = { nav, padMenus,
    get level() { return level; }, get world() { return world; }, get renderer() { return renderer; }, audio, touch, get state() { return state; }, get seed() { return seed; }, get genMs() { return genMs; },
    tune, stream, sprites, loadMs,
    go, newLevel: async (s, carry) => { await newLevel(s, carry); setState(state === 'title' ? 'title' : 'play'); drawHud(); return level; },
    setTune(k, v) { tune[k] = v; if (world.tune) world.tune[k] = v; }, equip(c, s, id) { equip(c, s, id); drawHud(); }, panel,
    press(o) { forced = o; redraw(); },                                   // e.g. app.press({ x: -1, eat: true, aim: { x: 600, y: 3000 } }); app.press(null)
    step(n = 1) { for (let i = 0; i < n; i++) simStep(); draw(); ui(); numbers(); return { state, hero: { x: +world.hero.x.toFixed(1), y: +world.hero.y.toFixed(1), hearts: world.hero.hearts }, cam: +world.cam.y.toFixed(1) }; },
    bench(n = 120) {                                                 // real cost per frame, waiting for the graphics card each time
      let sim = 0, drw = 0, worst = 0;
      for (let i = 0; i < n; i++) { sim += simStep(); const a = performance.now(); renderer.draw(world, time); renderer.finish(); const d = performance.now() - a; drw += d; worst = Math.max(worst, d); }
      numbers(); return { frames: n, simMs: +(sim / n).toFixed(3), drawMs: +(drw / n).toFixed(3), worstDrawMs: +worst.toFixed(2), live: world.stats && world.stats.live };
    },
  };

  setState('title'); drawHud();
  if (q.has('dev')) dev(true);
  if (q.has('start')) go(q.get('start') === 'hard' ? 'hard' : 'easy');
  if (q.has('manual')) { app.step(1); document.title = 'Flushed: the climb (manual)'; return; }
  // HEAT (the owner, 2026-12-29, about another game: "my phone got hotter than i wanted to"). The whole lit picture is the cost here, so it is drawn no more than it has to be:
  //   - at most 60 times a second, also on a 120 Hz screen (the world has always gone in sixtieths of a second);
  //   - paused, and in the cannon panel, where nothing moves: once, and again when something may have changed it (a key, a click, a new size). With no
  //     controller to read, the loop itself stops there; a key, a click, a controller or a new state starts it again (redraw);
  //   - behind the title, and behind the "Out you pop" card: for a few seconds, then the picture is held (the world still goes on, as it did).
  const FRAME_MS = 1000 / 60, HOLD = { title: 3, won: 4 };      // seconds of a state before its picture is held (won: counted from the card, 1.6 s after the win; a freed friend's hop, cheer and exit are over 4.2 s after it)
  let acc = 0, due = 0, drawnAt = 0, seen = '';
  /** Is a frame due? Every one on a 60 Hz screen; 60 a second on a faster one (120 Hz: every other frame, 90 Hz: two of three). */
  const beat = t => { if (t - drawnAt < FRAME_MS - 3 && t < due - 3) return false; due = t - due > FRAME_MS ? t + FRAME_MS : Math.min(due + FRAME_MS, t + FRAME_MS); drawnAt = t; return true; };
  const frozen = () => state === 'pause' || state === 'cannons';
  /** does the picture stand still? (never while the developer panel is open: its sliders change the picture as they move) */
  const resting = () => !busy && $('dev').hidden && (frozen() || (heldFor > HOLD[state] && (state === 'title' || (state === 'won' && wonT <= 0))));
  /** may the loop itself stop? only where the world stands still as well, and there is no controller to read */
  const idle = () => !stale && !forced && state === seen && frozen() && resting() && !thePad();
  function loop(now) {
    if (idle()) { alive = false; return; }
    requestAnimationFrame(loop);
    if (!beat(now)) return;
    const dtMs = last ? Math.min(100, now - last) : 1000 / 60; last = now; acc += dtMs / 1000;
    let s = 0, n = 0; while (acc >= DT && n < 3) { s += simStep(); acc -= DT; n++; } if (acc > DT) acc = 0;
    padMenus(now);
    if (state !== seen) { seen = state; heldFor = 0; stale = true; } else heldFor += dtMs / 1000;      // (a win changes the state without setState)
    const rest = resting(); let d = 0;
    if (!rest || stale) { stale = false; d = draw(); ui(); }
    ema.frame += (dtMs - ema.frame) * .05; ema.sim += (s - ema.sim) * .1; if (!rest) ema.draw += (d - ema.draw) * .1;
    // a machine that cannot keep up gets a lighter picture, once, unless the player chose a quality
    if (!rest && !userQuality && renderer.stats && renderer.stats.quality > 0) { slow = ema.frame > 21 ? slow + 1 : 0; if (slow > 150) { renderer.setQuality(renderer.stats.quality - 1); slow = 0; ema.frame = 16.7; } }
    numbers();
  }
  // whatever the player does where the world stands still may change its picture (a cannon loaded), or end the pause; and a controller has to be read
  const nudge = () => { if (frozen()) redraw(); };
  for (const t of ['keydown', 'pointerdown', 'pointerup', 'click', 'input', 'change', 'gamepadconnected', 'pageshow']) addEventListener(t, nudge, true);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) redraw(); });
  canvas.addEventListener('webglcontextrestored', () => setTimeout(redraw, 80));
  looping = true; redraw();
})().catch(e => { console.error(e); const m = String(e && e.message || e); sorry('The game could not start here', /shader|webgl|picture/i.test(m) ? 'This phone or browser cannot draw it. Updating the browser may help; otherwise try a computer.' : 'Something did not load. Check the connection and try again.', m); document.title = 'ERROR'; });
