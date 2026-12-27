// Sound for Poop Friends Studio: createAudio(). Farts and poops are made of the owner's recordings, the rest is synthesised (sounds.js,
// named.js, voice.js; made ahead by a worker into bank.js) and played where it happens (engine.js); the music is Scraggle Band's
// (music.js). This file decides what an event of the stage sounds like (CONTRACT.md sections 4 and 8).
//   dev/audio-test.mjs and dev/audio-test.html measure all of it, and play it from buttons.
import { clamp, lerp } from './dsp.js';
import { createBank } from './bank.js';
import { createEngine } from './engine.js';
import { createMusic, TUNES } from './music.js';
import { ANIMALS as WHO, SOUNDS } from './sounds.js';
import { ALSO, FROM, NAMED, NAMES } from './named.js';
import { loadRecordings } from './recordings.js';
import { ACTS, ANIMALS, POOPS, PROPS, VIEW } from '../core/catalog.js';

const num = (v, d = 0) => (Number.isFinite(v) ? v : d), R = (a, b) => a + Math.random() * (b - a), one = (list) => list[Math.floor(Math.random() * list.length)];
/** the first step whose limit is over v */
const upTo = (v, ...limits) => { const i = limits.findIndex((l) => v < l); return i < 0 ? limits.length : i; };
/** seconds that must pass before the same sound may start again (for one friend), and who gives way when there are too many (higher stays) */
const GAP = { step: .07, splat: .06, plop: .035, squish: .2, pip: .03, bite: .12, glug: .1, quake: .5, strain: 1.1, aah: 1, groan: .8, laugh: 1.2, cry: 1.8, snore: 2.2, 'gasp one': .5, hooray: .8, grr: .8, sniff: .5, ow: .5, yelp: .6, giggle: .9, mmm: .6, hm: 1, effort: .3, teeth: 1, sigh: 1, whoosh: .12, fart: .12, bigfart: .4, pile: .5, jet: .5, pellets: .5, cube: .5, flood: 1.5, mountain: 1.5, shutter: .2, card: .3, bubble: .1 };
const PRIO = { step: 1, bubble: 1, shutter: 1, creak: 1, plop: 4, splat: 5, fart: 8, bigfart: 9, pile: 9, jet: 9, pellets: 9, cube: 9, flood: 9, mountain: 9, dance: 8, say: 3, shout: 6, whisper: 3, sing: 6 };
const GAITS = ['walk', 'run', 'sneak', 'hop', 'waddle'], HOW = ['say', 'shout', 'whisper', 'sing'];
/** a big friend's feet, thuds and farts are lower: playback speed from their size in the catalog */
const heft = (id) => clamp(1 / Math.pow(num(ANIMALS[id] && ANIMALS[id].size, 1), .8), .8, 1.18);
/** what the poops are called: by the catalog's id or by its kind */
const KIND = Object.fromEntries(Object.entries(POOPS).flatMap(([id, p]) => { const s = { pile: 'pile', liquid: 'jet', pellets: 'pellets', cube: 'cube', flood: 'flood', huge: 'mountain' }[p.kind] || 'pile'; return [[id, s], [p.kind, s]]; }));
/** degrees of a major scale, in semitones, from an octave under to an octave over */
const SCALE = [-12, -10, -8, -7, -5, -3, -1, 0, 2, 4, 5, 7, 9, 11, 12], deg = (i) => SCALE[clamp(Math.round(i) + 7, 0, SCALE.length - 1)];
/** what gets sung (degrees of the scale, a note a word or so): plain little phrases that come home */
const SONGS = [[0, 1, 2, 4, 4, 5, 4, 2], [4, 3, 2, 3, 4, 2, 0, 1], [2, 2, 3, 4, 5, 4, 3, 1], [0, 2, 4, 2, 5, 4, 3, 2], [4, 5, 6, 7, 5, 4, 2, 1]];

export function createAudio({ context = null, music: withMusic = !context } = {}) {
  const volumes = { music: .5, fx: .8, voice: .8 }, bank = createBank({ fixed: !!context }), desk = createEngine(volumes, { context }), band = withMusic && typeof AudioBuffer !== 'undefined' ? createMusic() : null;
  const last = {}, cast = new Set(), stats = { events: 0, handleMs: 0, unknown: {} }, mouth = {}, pose = {}, snoreAt = {}; let oops = 0, S = null, handled = 0, watch = 0, ducked = 0, dance = null, danceAt = 0, danceN = 0, look = 0, flyX = -9;
  const fly = desk.held((c) => bank.loop(c, 'fly'));
  if (!context) setTimeout(() => bank.stock(), 200);

  /** make one noise. at: { pan }; o: { step, gain, rate, delay, most, spread (random detune), lane, gap, bus, film } */
  function make(name, at = {}, o = {}) {
    if (!desk.live || !Object.hasOwn(SOUNDS, name)) return null; const t = desk.ctx.currentTime, k = name + '/' + (o.lane ?? ''), gap = o.gap ?? GAP[name] ?? .045; if (t - (last[k] ?? -9) < gap) return null; last[k] = t;
    const spread = o.spread ?? .03, rate = (o.rate ?? 1) * R(1 - spread, 1 + spread), gain = clamp(o.gain ?? 1, 0, 1); if (gain < .02) return null;
    return desk.play(bank.take(desk.ctx, name, clamp(Math.round(o.step ?? 0), 0, SOUNDS[name][2] - 1)), { name, gain, rate: clamp(rate, .45, 2.2), pan: at.pan ?? 0, prio: o.prio ?? PRIO[name] ?? 5, delay: o.delay, most: o.most ?? 5, bus: o.bus, film: o.film ?? true });
  }
  const idx = (who) => { const i = WHO.indexOf(who); if (i >= 0 && !cast.has(i)) { cast.add(i); if (!context) bank.cast(i); } return i; };
  /** a noise out of somebody's own throat; nobody in particular: somebody in the middle */
  const voice = (name, e, at, o = {}) => { const i = idx(e.who); return make(name, at, { step: i < 0 ? 1 : i, lane: e.who, spread: .025, ...o }); };
  const figure = (id) => (S && Array.isArray(S.figures) ? S.figures.find((f) => f && f.id === id) : null);
  /** x comes as a fraction of the frame, or (if somebody forgot) in units */
  const place = (e) => { let x = e.x; if (!Number.isFinite(x)) { const f = e.who && figure(e.who); x = f ? num(f.x, VIEW.w / 2) / VIEW.w : .5; } else if (Math.abs(x) > 2) x /= VIEW.w; return { pan: clamp(x * 2 - 1, -1, 1) * .6 }; };
  const duck = (to, secs) => { const t = desk.ctx.currentTime; if (t - ducked < .12) return; ducked = t; desk.duck(to, secs); };

  // ---------------------------------------------------------------- babble
  function talk(e, at) {
    const how = HOW.includes(e.how) ? e.how : 'say', who = e.who, now = desk.ctx.currentTime; if (e.how === 'think') return;
    const b = S && Array.isArray(S.bubbles) ? S.bubbles.find((q) => q && q.who === who) : null, text = b ? String(b.text || '').trim() : '', done = text ? clamp(num(b.shown, 0) / text.length, 0, 1) : -1, v = num(ANIMALS[who] && ANIMALS[who].voice, 0);
    let m = mouth[who]; if (!m || now - m.at > .7 || m.text !== text) m = mouth[who] = { at: -9, n: 0, note: R(0, 2), text, song: one(SONGS), slot: -9, up: R(1, 3) }; if (now - m.at < .055) return; m.at = now;
    duck(.52, .5);
    if (how === 'sing') {         // in the key of the tune and on its beat; without one, on the studio's own half beats
      const st = band && band.state.playing ? TUNES[band.state.playing].step : 0, d = st ? band.next(now, st < .22 ? 2 : 1) : (() => { const t = num(S && S.time, now), g = .25; return Math.ceil(t / g - .02) * g - t; })(); const slot = now + Math.max(0, d); if (slot - m.slot < .17) return; m.slot = slot;
      const key = band ? band.key : 0, base = key + 12 * Math.round((v - key) / 12) - v, end = done > .93; voice('sing', e, at, { rate: Math.pow(2, (base + deg(end ? 0 : m.song[m.n % 8] + (m.n > 7 && m.n % 16 > 7 ? 1 : 0))) / 12), delay: Math.max(0, d), spread: 0, gap: 0, bus: 'voice', most: 6 }); m.n++; return;
    }
    if (how === 'whisper') { voice('whisper', e, at, { rate: R(.92, 1.1), gap: 0, bus: 'voice', most: 6 }); m.n++; return; }
    // a sentence starts a little up, wanders down the scale a step or two at a time, leans on every other syllable, and ends as its last mark says
    const k = done >= 0 ? done : clamp(m.n / 10, 0, 1); m.note = clamp(m.note + one([-1, -1, 0, 1, 1, 2, -2]), -3, 3);
    let n = lerp(m.up, -1.5, k) + m.note * .7 + (m.n % 2 ? -.8 : .8); if (done > .9) n = /\?\W*$/.test(text) ? 4 + (m.n % 2) : /!\W*$/.test(text) ? 2 : -3; else if (/\?\W*$/.test(text) && done > .72) n += 2; if (how === 'shout') n = n * .8 + 2.5;
    voice(how, e, at, { rate: Math.pow(2, deg(n) / 12), gain: R(.8, 1) * (m.n % 2 ? .86 : 1), spread: .008, gap: 0, bus: 'voice', most: 8 }); m.n++;
  }

  // ---------------------------------------------------------------- everything else
  const toot = (e, at, size) => { const s = clamp(Math.round(size), 0, 4); make(s > 3 ? 'bigfart' : 'fart', at, { step: s > 3 ? 0 : s, rate: heft(e.who), spread: .05, lane: e.who, most: 3 }); if (s > 2) duck(.55, .8); };
  const ON = {
    // ---- getting about
    step: (e, at) => { const f = figure(e.who), g = Math.max(0, GAITS.indexOf(GAITS.includes(e.gait) ? e.gait : f && f.pose)); make('step', at, { step: g, lane: e.who, rate: heft(e.who), spread: .07, most: 6 }); },
    land: (e, at) => { if (e.prop) { const p = e.prop, z = num(e.size, .6); make('thud', at, { step: upTo(z, .9, 1.8), rate: 1.1, lane: 'prop' }); if (/toilet|bucket|beans|sign|box/.test(p)) make('clack', at, { rate: p === 'beans' ? 1.6 : p === 'bucket' ? 1.35 : 1.05, gain: .5 }); if (/duck/.test(p)) make('* squeak', at); if (/chili|donut|cake|flower/.test(p)) make('squish', at, { gain: .4 }); } else { const z = num(e.size, 1); make('thud', at, { step: upTo(z, .7, 1.12), gain: clamp(.45 + z, .5, 1), rate: heft(e.who), lane: e.who }); } },
    enter: (e, at) => { const from = String(e.from || e.edge || ''); if (from.startsWith('top')) make('whoosh', at, { step: 2, lane: e.who }); else if (from === 'bottom') make('whoosh', at, { step: 3, lane: e.who }); else if (e.gait === 'run') make('whoosh', at, { step: 1, gain: .55, lane: e.who }); },
    exit: (e, at) => { const to = String(e.to || e.edge || ''); if (to === 'bottom') make('whoosh', at, { step: 3, rate: .85, lane: e.who }); else if (to.startsWith('top')) make('whoosh', at, { step: 1, rate: 1.2, lane: e.who }); else if (e.gait === 'run') make('whoosh', at, { step: 1, gain: .7, lane: e.who }); },
    hop: (e, at) => ON.boing(e, at), jump: (e, at) => ON.boing(e, at), sit: (e, at) => make('creak', at, { rate: heft(e.who) }), slip: (e, at) => { make('slip', at); voice('yelp', e, at, { delay: .1, gain: .8 }); },
    // ---- what the acts say (catalog ACTS: sound)
    laugh: (e, at) => voice('laugh', e, at), cry: (e, at) => voice('cry', e, at), gasp: (e, at) => voice('gasp one', e, at), cheer: (e, at) => voice('hooray', e, at), sniff: (e, at) => voice('sniff', e, at), grr: (e, at) => voice('grr', e, at),
    snore: (e, at) => { snoreAt[e.who] = desk.ctx.currentTime + 2.75; voice('snore', e, at); },
    boing: (e, at) => { make('* boing', at, { rate: heft(e.who) * 1.1, gain: .75, lane: e.who, gap: .2 }); voice('effort', e, at, { gain: .6 }); }, whoosh: (e, at) => make('whoosh', at, { step: 4, lane: e.who }), thud: (e, at) => { make('thud', at, { step: 1, rate: heft(e.who), lane: e.who }); },
    dance() { /* it goes by the pose: see dancing() */ },
    fart: (e, at) => toot(e, at, one([1, 1, 2, 2, 0, 3]) * .6 + 1.1 * num(e.size, 1) * num(ANIMALS[e.who] && ANIMALS[e.who].size, 1) - .4), bigfart: (e, at) => toot(e, at, 4),
    // ---- the heart of it
    strain: (e, at) => voice('strain', e, at), relief: (e, at) => voice('aah', e, at, { delay: .05 }),
    poop: (e, at) => {       // (its size has the friend's in it already)
      const name = KIND[e.kind] || KIND[e.poop] || 'pile', big = name === 'flood' || name === 'mountain';
      make(name, at, { step: name === 'pile' ? upTo(num(e.size, 1) * (Number.isFinite(e.dur) ? 1 : num(ANIMALS[e.who] && ANIMALS[e.who].size, 1)), .93, 1.06) : name === 'jet' ? upTo(num(e.dur, .9), .85, 1.3) : name === 'flood' ? upTo(num(e.dur, 1.7), 2.2) : name === 'mountain' ? upTo(num(e.dur, 1.4), 2.1) : 0, rate: Math.sqrt(heft(e.who)), lane: e.who, most: 2 }); duck(big ? .4 : .55, big ? 2.6 : 1); if (big) make('quake', at, { gain: .7, delay: .2 });
    },
    squirt: (e, at) => { const t = desk.ctx.currentTime; if (t - Math.max(last['jet/' + e.who] ?? -9, last['flood/' + e.who] ?? -9) > 1.6) make('jet', at, { step: 0, lane: e.who, rate: Math.sqrt(heft(e.who)), most: 2 }); },         // (the poop event has usually said it)
    plop: (e, at) => { if (e.n) return make('pip', at, { spread: .1, most: 9 }); const z = num(e.size, 1), kind = KIND[e.kind]; if (kind === 'cube') return ON.clack(e, at); const s = kind === 'pellets' || z < .45 ? 0 : kind === 'mountain' || z > 2.6 ? 3 : upTo(z, .85) + 1; make('plop', at, { step: s, gain: s ? 1 : clamp(1 - .25 * num(e.bounce), .3, 1), spread: s ? .05 : .14, most: s ? 3 : 7, lane: s }); if (e.water) make('* drip', at, { delay: .25, gain: .5 }); if (s === 3) make('quake', at); },
    clack: (e, at) => make('clack', at, { gain: clamp(num(e.size, 1), .25, 1), spread: .05 }), splat: (e, at) => { const s = upTo(num(e.size, 1), .5, 1.15); make('splat', at, { step: s, lane: s, spread: .08, gain: s ? 1 : .8, most: s ? 3 : 5 }); },
    drip: (e, at) => make('plop', at, { step: 0, rate: 1.5, gain: .5, spread: .15, lane: 'drip' }), squish: (e, at) => make('squish', at, { gain: .8 }), squelch: (e, at) => make('squish', at, { gain: clamp(.4 + .5 * num(e.size, 1), 0, 1), spread: .08 }), glug: (e, at) => make('glug', at), flush: (e, at) => { make('flush', at, { step: 2 }); duck(.5, 2.4); },
    // ---- each other, and things
    prop: (e, at) => { const d = e.do; if (d === 'appear') make('pop', at, { step: 0 }); else if (d === 'drop') make('whoosh', at, { step: 2, rate: 1.25, gain: .7, lane: 'prop' }); else if (d === 'vanish') make('pop', at, { step: 1 }); else if (d === 'squeak') make('* squeak', at, { gap: .3 }); else if (d === 'flush') ON.flush(e, at); },
    take: (e, at) => make('pop', at, { step: 2 }), give: (e, at) => make('pop', at, { step: 2, rate: 1.15 }), throw: (e, at) => { make('throw', at); voice('effort', e, at); }, shove: (e, at) => { make('shove', at); if (e.who) voice('effort', e, at); }, kick: (e, at) => { make('whoosh', at, { step: 0 }); make('bonk', at, { step: 0 }); },
    bonk: (e, at) => { const z = num(e.size, 1), hard = Object.hasOwn(PROPS, e.with || '') && !/roll|donut|cake|chili|flower|duck/.test(e.with); if (e.how === 'shove' || e.how === 'kick') return ON[e.how](e, at); make('bonk', at, { step: hard ? 1 : 0, rate: clamp(1.1 - .12 * z, .75, 1.1), gain: clamp(.55 + .4 * z, 0, 1) }); if (e.with === 'duck') make('* squeak', at); if (/chili|donut|cake/.test(e.with || '')) make('splat', at, { step: 1, gain: .7 }); },
    eat: (e, at) => { if (!e.bite) { make('munch', at, { lane: e.who, gap: .9 }); voice('mmm', e, at, { delay: 1 }); return; } make('bite', at, { lane: e.who, spread: .06 }); if (e.last) { make('bite', at, { step: 1, delay: .32, lane: 'down' }); if (e.prop === 'chili') voice('yelp', e, at, { delay: .75 }); else voice('mmm', e, at, { delay: .7 }); } }, hug: (e, at) => { make('hug', at); voice('mmm', e, at, { delay: .12 }); }, tickle: (e, at) => { const t = e.target && e.target.who || e.to && e.to.who; voice('giggle', t ? { who: t } : e, at); },
    fly() { /* it goes by the fly itself */ },
    // ---- the film
    talk, bubble: (e, at) => { if (e.how === 'think') { make('bubble', at, { step: 1 }); voice('hm', e, at, { delay: .15, bus: 'voice' }); } else make('bubble', at, { step: 0, gain: e.how === 'whisper' ? .5 : 1, rate: e.how === 'shout' ? .8 : 1 }); },
    card: (e) => { if (e.how === 'caption') make('bubble', {}, { step: 1 }); else make('card', {}, { spread: 0, rate: Math.pow(2, (band ? band.key : 0) / 12) }); },
    poof: (e, at) => make('poof', at, { lane: e.who, gap: .1 }),
    camera: (e) => { const m = e.move; if (m === 'shake') make('quake', {}); else if (m === 'cut') make('shutter', {}); else if (m === 'push') make('whoosh', {}, { step: 1, rate: .7, gain: .28, lane: 'cam' }); },
    sound: (e, at) => named(e.name, at),
    act: (e, at) => { const s = e.sound || (ACTS[e.act] && ACTS[e.act].sound); if (s && s !== 'act' && Object.hasOwn(ON, s)) ON[s](e, at); },
  };
  /** what somebody asked for by name, however they spelt it */
  function find(name) { let n = String(name || '').toLowerCase().replace(/[^a-z ]+/g, ' ').replace(/\b(a|an|the|sound|of)\b/g, ' ').replace(/\s+/g, ' ').trim(); for (const q of [n, n.replace(/s$/, ''), n + 's', n.replace(/ /g, '')]) { const m = Object.hasOwn(ALSO, q) ? ALSO[q] : q; if (NAMES.includes(m)) return m; } return null; }
  function named(name, at = {}, o = {}) {
    const n = find(name); if (!n) return null; const t = { gap: .15, spread: .015, prio: 9, most: 3, ...o }; if (desk.ctx) duck(.6, 1.2);
    if (Object.hasOwn(NAMED, n)) return make('* ' + n, at, t); const [s, q] = FROM[n]; return make(s, at, { ...t, step: q.any ? one(q.any) : q.step ?? 0 });
  }
  /** things that go by what is on the stage rather than by an event: they last as long as it does */
  const MOVES = { hurt: (e, at) => voice('ow', e, at, { delay: .05 }), relief: (e, at) => voice('aah', e, at, { delay: .1 }), tremble: (e, at) => make('teeth', at), love: (e, at) => make('sigh', at) };
  function watchStage(now) {
    const list = S && Array.isArray(S.figures) ? S.figures : []; let dancing = null;
    for (const f of list) { if (!f || !f.id) continue; const p = f.pose || ''; if (idx(f.id) < 0) continue; if (p !== pose[f.id]) { pose[f.id] = p; if (Object.hasOwn(MOVES, p)) MOVES[p]({ who: f.id }, place({ who: f.id })); snoreAt[f.id] = Math.max(num(snoreAt[f.id]), now + .4); } if (p.startsWith('dance')) dancing = f; if (p === 'sleep' && now > snoreAt[f.id]) ON.snore({ who: f.id }, place({ who: f.id })); }
    // the dance has its own two bars, if the film has no tune
    if (dancing && !(band && band.state.playing)) { if (!dance || now > danceAt - .06) { const d = dance ? Math.max(0, danceAt - now) : 0; dance = make('dance', {}, { step: danceN++ % 2, spread: 0, gap: 0, delay: d, most: 2 }); danceAt = now + d + 4; } } else if (dance) { for (const v of [...desk.voices]) if (v.name === 'dance') desk.fade(v, .08); dance = null; danceN = 0; }
    if (++look % 6 === 0) { flyX = -9; const it = S && S.items, n = S ? num(S.itemN, it ? it.length : 0) : 0; if (it) for (let i = 0; i < n; i++) if (it[i] && typeof it[i].s === 'string' && it[i].s.startsWith('prop.fly')) { flyX = num(it[i].x) / VIEW.w; break; } }
    fly.set(flyX > -1 && flyX < 2 ? .16 : 0, 1, clamp(flyX * 2 - 1, -1, 1) * .7);
  }
  /** the film was stopped in the middle: what is still sounding goes too (at its end it may ring out). */
  function hush() { if (!desk.ctx || performance.now() - handled < 450 || !S) return; clearInterval(watch); watch = 0; if (!S.done) for (const v of [...desk.voices]) if (v.film) desk.fade(v, .05); dance = null; for (const k in pose) delete pose[k]; }

  const api = {
    unlock() { if (desk.dead) return; const first = !desk.ctx; desk.unlock(); if (first && desk.ctx && band) band.attach(desk.ctx, desk.nodes.mus); },
    /** once a step while the film plays: the stage's events, and the stage to look at */
    handle(events, stage) {
      if (!desk.ctx || !desk.live) return; const t0 = performance.now(); handled = t0; if (!watch && !context) watch = setInterval(hush, 150);
      try {
        S = stage && typeof stage === 'object' ? stage : null; const th = S && S.theme; if (th) desk.place(th.id || th);
        for (const e of events || []) if (e && typeof e.type === 'string') { if (!Object.hasOwn(ON, e.type)) { if (!['music', 'end'].includes(e.type)) stats.unknown[e.type] = (stats.unknown[e.type] || 0) + 1; continue; } stats.events++; try { ON[e.type](e, place(e)); } catch (err) { if (!oops++) console.warn('sound:', e.type, err); } }
        watchStage(desk.ctx.currentTime);
      } catch (err) { if (!oops++) console.warn('sound:', err); }
      stats.handleMs += (performance.now() - t0 - stats.handleMs) * .05;
    },
    /** one of the catalog's TUNES, from its beginning; anything else: silence, soon */
    music(tune) { if (band) band.play(tune && tune !== 'none' ? tune : null); },
    /** have everything this film needs ready before it plays: its voices and its tune. Resolves when they are (or after `most` seconds). Without it they are made as they are needed, and the tune comes in when it can. */
    async prepare(program, most = 12) {
      for (const c of (program && program.cast) || []) idx(c && c.id || c); const t = program && program.music, till = performance.now() + most * 1000; if (band && TUNES[t]) await Promise.race([band.load(t), new Promise((r) => setTimeout(r, most * 1000))]);
      while (!context && (bank.stats.pending || !bank.stats.takes) && performance.now() < till) await new Promise((r) => setTimeout(r, 60)); return { voices: !bank.stats.pending, tune: !band || !TUNES[t] || band.ready(t) };
    },
    /** a MediaStream of all that is heard, for a film; or null */
    stream: () => desk.stream(),
    setVolume(k, v) { if (!Object.hasOwn(volumes, k) || !Number.isFinite(+v)) return; volumes[k] = clamp(+v, 0, 1); desk.volume(k); },
    volumes,
    /** any sound by name, for the page itself ('click', 'pop' ...) or to try one of `names`. o: { step, gain, rate, pan, delay }. Not part of the film: it goes on when the film stops. */
    play(name, o = {}) { if (!desk.live) return; const q = { film: false, gap: 0, ...o }, at = { pan: o.pan || 0 }; if (Object.hasOwn(SOUNDS, name)) make(name, at, { spread: 0, ...q }); else named(name, at, q); },
    get stats() { return { ...stats, ...desk.stats, voices: desk.voices.length, level: desk.level, context: desk.ctx ? desk.ctx.state : 'none', bank: bank.stats, music: band ? { ...band.state, tunes: band.info } : null }; },
    /** what a script may ask for with `sound: <name>`; find(name) is the one that is meant, or null */
    names: NAMES, find,
    sounds: Object.keys(SOUNDS), events: Object.keys(ON), tunes: Object.keys(TUNES), desk, bank, band, ready: loadRecordings,
  };
  return api;
}
