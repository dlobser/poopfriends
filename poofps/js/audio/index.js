// Sound for the game: createAudio(). Effects and instruments are made ahead of time by a worker (sounds.js, voice.js, kit.js -> bank.js) and played through the desk (engine.js); the
// tunes (tunes.js, score.js) are played note by note (band.js). This file decides what an event sounds like, how loud, how dull, and from which side.
//   unlock()                     on a press; it also listens for the first key, click, touch or controller button by itself
//   handle(events, game)         whenever something happened. The game is remembered: the band looks at game.heat on its own clock, so a quiet frame need not call
//   music(id)                    'title' | 'inter' | 'm1'..'m6' | 'flop' | 'clear' | null. Cross-fades. Events `flopped` and `exit` start 'flop' and 'clear' by themselves, and
//                                'inter' waits for the end of 'clear'; asking for what is playing does nothing
//   pause(on)                    the tune stops where it is and goes on from there      setVolume('music' | 'fx', 0..1)
//   play(name, { x, y, gain, step })   any sound by name (names): menus use click, move, back, start
// The mix: what hits Kengo, then what he fires, then cries and big splats, then the tune, then little splats, drops and feet.
// HEAT: nothing loops but the tune; with nothing to play the context is suspended after two and a half seconds, and on a hidden page at once.
// dev/audio-test.mjs measures all of it. Nobody has listened to it yet.
import { FRIENDS, PICKUPS, WEAPONS } from '../core/catalog.js';
import { clamp } from './dsp.js';
import { createBank } from './bank.js';
import { createEngine } from './engine.js';
import { createBand } from './band.js';
import { NAMES, SOUNDS } from './sounds.js';
import { STINGS, TUNES } from './tunes.js';

/** beyond this nobody hears anything */
export const FAR = 1600;
/** families: how many at once (a phone: two thirds), seconds between two of them, who gives way when there are too many (higher stays) */
const FAMILY = { splat: [6, .03, 1], big: [3, .05, 5], fire: [5, .03, 6], spray: [2, .14, 0], cry: [5, .05, 4], step: [2, .1, 0], world: [5, .04, 3], get: [4, .05, 7], hit: [3, .07, 8], self: [2, .3, 7], menu: [4, .01, 9] };
const familyOf = (n) => (n.startsWith('splat_l') || n === 'boom' || n === 'stomp' ? 'big' : n.startsWith('splat') ? 'splat' : n.startsWith('fire') || n === 'empty' || n === 'swap' ? 'fire' : n === 'spray' || n === 'drip' ? 'spray' : n.startsWith('step') ? 'step' : n.startsWith('get') || n === 'secret' ? 'get' : n === 'hit' || n === 'soak' ? 'hit' : n === 'ouch' || n === 'flopped' || n === 'cheer' ? 'self' : n === 'click' || n === 'move' || n === 'back' || n === 'start' ? 'menu' : /^(door|lift|grind|crusher|switch|teleport|exit)/.test(n) ? 'world' : 'cry');
const FIRES = WEAPONS.map((w) => (w ? 'fire_' + w.key : null)), R = (a, b) => a + Math.random() * (b - a), num = (v, d) => (Number.isFinite(v) ? v : d);
const GOT = (what) => { const g = PICKUPS[what] && PICKUPS[what].give; return !g ? null : g.key ? 'get_key' : g.weapon ? 'get_weapon' : g.map ? 'get_plan' : g.power || g.carry ? 'get_power' : g.coat ? 'get_coat' : g.over ? 'get_shower' : g.clean ? 'get_clean' : 'get_ammo'; };
const LOTS = new Set(['nuggets_box', 'scoops_tub', 'logs_crate', 'gas_tank']);
/** what is underfoot, from whatever the game calls it (a texture's name will do) */
const under = (on) => { const s = String(on || ''); return /muck|slime|sewer|poop|splat|pool/.test(s) ? 'muck' : /bleach|water|foam|puddle|wet/.test(s) ? 'wet' : /metal|grate|lift|drain/.test(s) ? 'metal' : /wood|crate/.test(s) ? 'wood' : /carpet|mat|dirt|soft/.test(s) ? 'soft' : 'tile'; };

const asksForSilence = () => { try { return new URLSearchParams(globalThis.location.search).has('mute'); } catch { return false; } };
function silence() { const no = () => {}; return { muted: true, unlock: no, handle: no, music: no, setVolume: no, pause: no, play: no, close: no, names: NAMES, volumes: { music: 0, fx: 0 }, playing: null, stats: { events: 0 } }; }

export function createAudio({ context = null, mute = false, light = !context && typeof matchMedia === 'function' && matchMedia('(hover: none) and (pointer: coarse)').matches } = {}) {
  if (mute || (!context && (asksForSilence() || typeof document === 'undefined' || !(globalThis.AudioContext || globalThis.webkitAudioContext)))) return silence();
  const volumes = { music: .7, fx: .8 }, desk = createEngine(volumes, { context, light }), bank = createBank({ fixed: !!context }), stats = { events: 0, handleMs: 0, worstMs: 0 };
  let game = null, paused = false, timer = 0, oops = 0, busy = 0, busyAt = 0; const last = new Map();
  /** nobody awake any more: the fight is over, however warm game.heat still is */
  const calm = () => { const l = game && game.friends; if (!l) return false; for (const f of l) if (!f.out && f.state !== 'sleep') return false; return true; };
  const band = createBand(desk, bank, { heat: () => (game && game.state !== 'done' ? clamp(num(game.heat, 0), 0, 1) : 0), calm, over: () => idle() });
  if (!context) setTimeout(() => bank.stock(), 200);

  /* ---- the desk sleeps when nobody needs it */
  function idle() { clearTimeout(timer); if (context) return; let n = 0; const f = () => { if (!paused && band.playing) return; if (!desk.rest() && n++ < 8) timer = setTimeout(f, 1200); }; timer = setTimeout(f, 2500); }
  const wake = () => desk.unlock(() => { band.tick(); if (paused || !band.playing) idle(); });
  const press = () => { if (!desk.live) wake(); }, pads = () => { if (desk.live || document.hidden) return; for (const p of (navigator.getGamepads && navigator.getGamepads()) || []) if (p && p.buttons.some((b) => b.pressed)) { wake(); return; } };
  const KEYS = ['pointerdown', 'pointerup', 'keydown', 'touchend'], padTimer = context ? 0 : setInterval(pads, 250); if (!context) for (const k of KEYS) addEventListener(k, press, { capture: true, passive: true });

  /* ---- where a thing is heard: [gain, pan, dull], or null when it is too far */
  const ear = [0, 0, 0];
  const listener = (e) => game && (game.near ? game.near(e) : game.player);      // two players on one screen: whoever is nearer hears it
  function hear(e) {
    const p = listener(e); ear[0] = 1; ear[1] = ear[2] = 0; if (!p || !Number.isFinite(e.x) || !Number.isFinite(e.y)) return ear; const dx = e.x - p.x, dy = e.y - p.y, d = Math.hypot(dx, dy); if (d >= FAR) return null; if (d < 24) return ear;
    const a = Math.atan2(dy, dx) - num(p.angle, 0), side = -Math.sin(a), behind = Math.cos(a) < 0 ? -Math.cos(a) : 0, k = d / FAR;       // angles grow to the left: a thing at +90 degrees is on the left
    ear[0] = (1 - k * k) / (1 + Math.pow(d / 420, 1.25)) * (1 - .12 * behind); ear[1] = side * .85 * Math.min(1, d / 90); if (d > 220 || behind > .3) ear[2] = Math.max(650, 15000 * Math.exp(-d / 430) * (1 - .45 * behind)); return ear;
  }
  /** make one noise. o: { step, gain, rate, spread (random detune), delay, lane (who: its own gap), gap } */
  function make(name, e, o = {}) {
    if (!desk.live || !SOUNDS[name]) return false; const h = hear(e); if (!h) return false; const gain = h[0] * (o.gain ?? 1); if (gain < .018) return false;
    const fam = familyOf(name), [most, gap, prio] = FAMILY[fam], t = desk.ctx.currentTime + (o.delay || 0), k = o.lane !== undefined ? name + o.lane : fam, need = o.gap ?? gap; if (t - (last.get(k) ?? -9) < need) return false;
    const spread = o.spread ?? .04, b = bank.take(desk.ctx, name, clamp(Math.round(o.step || 0), 0, SOUNDS[name][2] - 1)); if (!b) return false; last.set(k, t);
    return !!desk.play(b, { name, family: fam, most: desk.light ? Math.ceil(most * .67) : most, gain: Math.min(1.3, gain), rate: clamp((o.rate ?? 1) * R(1 - spread, 1 + spread), .55, 1.7), pan: h[1], dull: h[2], prio, delay: o.delay || 0 });
  }
  const cry = (who, mood, e, gain, gap) => { if (FRIENDS[who]) make(`${who}_${mood}`, e, { gain, gap, lane: who === 'hippo' ? '' : e.id ?? '', spread: .06 }); };
  const whoOf = (e) => e.who ?? e.friend?.type ?? '';

  /* ---- landings: many a second. The three that matter most this frame; the more there have been lately, the softer each is and the longer the gap to the next (about 14 a second at most) */
  const near = []; let hitToo = false, stamping = false, risers = null;
  function surface(e) {
    if (e.kind === 'friend' || e.kind === 'player') return 'friend'; if (e.kind === 'floor' || e.kind === 'ceil') return e.kind; const m = game && game.map; if (!m || e.line == null) return 'wall';
    const l = typeof e.line === 'object' ? e.line : m.lines && m.lines[e.line], o = l && (e.side ? l.front : l.back), s = o && m.sectors[o.sector]; return s && s.machine && s.machine.type === 'door' ? 'door' : 'wall';
  }
  function lands() {
    const t = desk.ctx.currentTime; busy *= Math.exp(-(t - busyAt) / .5); busyAt = t; if (near.length > 1) near.sort((a, b) => b.w - a.w);
    for (let i = 0; i < near.length && i < 3; i++) { const { e } = near[i], size = num(e.size, 26), z = size > 70 ? 'l' : size > 32 ? 'm' : 's', g = (z === 's' ? .9 : 1) / (1 + .05 * busy), did = make(`splat_${z}_${surface(e)}`, e, { gain: g, rate: clamp(Math.pow((z === 's' ? 24 : z === 'm' ? 46 : 105) / size, .3), .75, 1.3), spread: .09, delay: i * .034, gap: z === 'l' ? .05 : .03 + .006 * busy }); if (e.kind === 'ceil' && z !== 's') make('drip', e, { gain: .6, delay: R(.35, 1.1), spread: .2, gap: .3, lane: 'ceil' }); if (did) busy++; }
    near.length = 0;
  }

  const ON = {
    fire(e) { const w = typeof e.weapon === 'number' ? e.weapon : WEAPONS.findIndex((x) => x && x.key === e.weapon), n = FIRES[w]; if (!n) return; const fat = w === 2 && (e.charged || e.charge || e.fat || e.squirt || e.size > 30); make(fat ? 'fire_squirt' : n, e, { gain: w === 4 ? .8 : .95, spread: w === 4 ? .08 : .035, gap: .03, lane: w }); if (w === 7) desk.duck(.5, .8); },
    empty: (e) => make('empty', e, { gap: .25, lane: '' }), swap: (e) => make('swap', e, { gap: .12, lane: '' }), weapon: (e) => make('swap', e, { gap: .12, lane: '' }),
    land(e) { if (e.kind === 'player' && hitToo) return; const p = listener(e), d = p ? Math.hypot(e.x - p.x, e.y - p.y) : 0; if (d < FAR) near.push({ e, w: num(e.size, 26) / (120 + d) }); },
    spray: (e) => make('spray', e, { gain: .5 + .5 * clamp(num(e.amount, 6) / 20, 0, 1), spread: .15 }), drip: (e) => make('drip', e, { gain: .7, spread: .2 }),
    woke: (e) => { if (!risers || risers.includes(e)) cry(whoOf(e), 'woke', e, 1, .4); }, throw(e) { const w = whoOf(e); cry(w, 'throw', e, .9, w === 'elephant' ? 1.1 : .35); if (!stamping) make('fire_mitts', e, { gain: .6, rate: FRIENDS[w] && FRIENDS[w].big ? .75 : 1.1, gap: .07, lane: 'friend' }); },
    stomp(e) { make('stomp', e, { step: whoOf(e) === 'hippo' ? 1 : 0, spread: .03, gap: .15, lane: e.id ?? '' }); const h = hear(e); if (h && h[0] > .5) desk.duck(.5, .4); },
    hurt: (e) => cry(whoOf(e), 'hurt', e, .9, .3), flop(e) { const w = whoOf(e); cry(w, 'flop', e, 1.05, .1); if (w === 'hippo') desk.duck(.3, 1.6); },
    ouch(e) { if (!e.from && num(e.amount, 8) < 6) { make('soak', {}, { step: e.amount > 4 ? 1 : 0, gap: .4, lane: '' }); make('ouch', {}, { gain: .6, delay: .05, gap: 1.6, lane: '' }); return; } const big = num(e.amount, 8) >= 16 ? 1 : 0, f = e.from && Number.isFinite(e.from.x) ? e.from : {}, p = game && game.player, at = p && Number.isFinite(f.x) ? { x: p.x + clamp(f.x - p.x, -60, 60), y: p.y + clamp(f.y - p.y, -60, 60) } : {}; if (num(e.amount, 8) >= 3) make('hit', at, { step: big, gain: 1 }); make('ouch', {}, { step: big, gain: .9, delay: .05, gap: big ? .4 : .8, lane: '' }); if (big) desk.duck(.55, .3); },
    door(e) { if (e.what === 'locked') make('door_locked', e, { step: (['red', 'yellow', 'blue'].indexOf(e.key) + 4) % 4, spread: 0, gap: .4, lane: '' }); else make(e.what === 'close' ? 'door_close' : 'door_open', e, { spread: .03, gap: .08, lane: '' }); },
    lift: (e) => make(e.what === 'crusher' ? 'crusher' : e.what === 'floor' || e.what === 'ceil' ? 'grind' : 'lift', e, { spread: .03, gap: .15, lane: '' }), switch: (e) => make('switch', e, { gap: .1, lane: '' }),
    pickup(e) { const n = GOT(e.what); if (n) make(n, {}, { step: LOTS.has(e.what) ? 1 : 0, spread: 0, gap: .05, lane: '' }); },
    secret() { make('secret', {}, { spread: 0 }); make('cheer', {}, { delay: .75, gain: .8 }); desk.duck(.5, 1); },
    step: (e) => make('step_' + under(e.on), e, { gain: .8, spread: .08, rate: Math.random() < .5 ? 1 : .94 }), boom(e) { make('boom', e, { spread: .05, gain: clamp(.55 + num(e.radius, 140) / 300, .7, 1.15), rate: clamp(Math.pow(140 / num(e.radius, 140), .22), .78, 1.15) }); const h = hear(e); if (h && h[0] > .5) desk.duck(.5, .5); },
    teleport(e) { if (e.end !== 'from') make('teleport', {}, { spread: .01 }); }, exit() { make('exit', {}, { spread: 0, gain: .8 }); make('cheer', {}, { delay: .9, gain: .8 }); music('clear'); }, flopped() { make('flopped', {}, { spread: .02, gain: 1 }); music('flop'); },
  };

  function music(id) {
    id = TUNES[id] || STINGS[id] ? id : null; const held = paused; paused = false; if (!id) { band.stop(.5); if (held) band.go(); idle(); return; } clearTimeout(timer);
    if (id === 'title' || id === 'inter') game = null; if (desk.woken || context) desk.wake();
    if (held) band.go(); if (band.playing === id || band.after === id) return; if (id === 'inter' && band.playing === 'clear') { band.next(id); return; } band.play(id);
  }
  return {
    unlock() { wake(); },
    handle(events, g) {
      if (g) game = g; if (!events || !events.length || !desk.live) { if (events) for (const e of events) if (e.type === 'flopped') music('flop'); else if (e.type === 'exit') music('clear'); return; } const t0 = performance.now(); hitToo = stamping = false; for (const e of events) if (e.type === 'ouch') hitToo = true; else if (e.type === 'stomp') stamping = true;
      // a shot can wake a whole room in one step: the three nearest say so
      const up = events.filter((e) => e.type === 'woke'), p = g && g.player; risers = up.length > 3 && p ? up.sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y)).slice(0, 3) : null;
      for (const e of events) { const f = ON[e.type]; if (!f) continue; stats.events++; try { f(e); } catch (err) { if (oops++ < 4) console.warn('sound:', e.type, err); } } if (near.length) lands();
      const ms = performance.now() - t0; stats.handleMs += (ms - stats.handleMs) * .02; stats.worstMs = Math.max(stats.worstMs, ms);
    },
    music,
    setVolume(bus, v) { if (!(bus in volumes)) return; volumes[bus] = clamp(num(v, volumes[bus]), 0, 1); desk.volume(bus); },
    pause(on) { on = !!on; if (on === paused) return; paused = on; if (on) { band.hold(); idle(); } else { clearTimeout(timer); desk.wake(); band.go(); } },
    play(name, o = {}) { if (!SOUNDS[name]) return; const go = () => make(name, o, { gain: o.gain ?? 1, step: o.step, rate: o.rate, spread: 0, gap: 0, lane: '' }); if (desk.live) go(); else { wake(); desk.soon(go); } if (paused || !band.playing) idle(); },
    names: NAMES, volumes, stats, desk, bank, band, get playing() { return band.playing; },
    close() { clearTimeout(timer); clearInterval(padTimer); if (!context) for (const k of KEYS) removeEventListener(k, press, { capture: true }); band.close(); bank.close(); desk.close(); },
  };
}
