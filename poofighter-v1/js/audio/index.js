// audio: every sound effect. See the "audio" section of the module contract for the API.
//
//   dsp.js      arithmetic: filters, bubbles, bursts          (no Web Audio)
//   fart.js     the main attraction                           (no Web Audio)
//   voice.js    throats: the fighters' ughs and ewws, animals (no Web Audio)
//   shots.js    every one-shot, rendered to samples           (no Web Audio)
//   beds.js     seamless buffers the loops are made of        (no Web Audio)
//   worker.js   renders all of the above off the main thread
//   bank.js     keeps the takes, hands out AudioBuffers
//   engine.js   AudioContext, mixing desk, limiters, voices, the music's way in
//   loops.js    held sounds: layers and knobs
//   events.js   hundreds of landings -> a few voices
//   director.js bus 'game' events and game.state -> sounds
//   samples.js  four recorded farts, if they are there
import { CAST, CAST_BY_ID } from '../core/catalog.js';
import { clamp } from './dsp.js';
import { SHOTS } from './shots.js';
import { VOICE_SHOTS } from './voice.js';
import { createBank } from './bank.js';
import { createEngine } from './engine.js';
import { createLoops } from './loops.js';
import { createEvents } from './events.js';
import { createSamples } from './samples.js';
import { createDirector } from './director.js';

/** name -> [bus, gain, priority (high = stolen last), min seconds between two, random detune] */
const DESK = {
  plop: ['wet', 1, 2, 0.02, 0.12], pop: ['wet', 1, 3, 0.05, 0.08], splat: ['wet', 1, 2, 0.05, 0.12], squish: ['wet', 0.9, 2, 0.05, 0.1], drip: ['wet', 0.8, 1, 0.02, 0.12],
  bubble: ['wet', 0.8, 1, 0.02, 0.15], spatter: ['wet', 0.9, 1, 0.03, 0.12], stick: ['wet', 0.9, 2, 0.03, 0.06], slap: ['wet', 1, 3, 0.06, 0.1],
  pellet: ['dry', 0.9, 1, 0.012, 0.14], rattle: ['dry', 0.9, 1, 0.03, 0.1], wipe: ['dry', 1.2, 2, 0.07, 0.08],
  toot: ['fart', 0.9, 3, 0.04, 0.12], fart: ['fart', 1, 4, 0.08, 0.1], bigfart: ['fart', 1.05, 5, 0.12, 0.08], drytoot: ['fart', 0.9, 4, 0.12, 0.1],
  hop: ['move', 1, 1, 0.05, 0.08], thud: ['move', 1.1, 1, 0.05, 0.1], flap: ['move', 0.9, 1, 0.05, 0.1],
  chomp: ['wet', 1, 3, 0.05, 0.08], gulp: ['wet', 0.9, 3, 0.05, 0.08], gurgle: ['wet', 1, 3, 0.9, 0.08], foodpop: ['ui', 1, 1, 0.08, 0.1], tally: ['ui', 0.8, 1, 0.09, 0.03],
  slidewhistle: ['ui', 1.4, 4, 0.25, 0.08], dive: ['ui', 1.25, 3, 0.2, 0.06], bonk: ['ui', 1.2, 5, 0.12, 0.05], ding: ['ui', 1.4, 4, 0.12, 0.02], birdies: ['ui', 1, 3, 0.4, 0.05],
  squeak: ['fart', 0.8, 3, 0.05, 0.1], wheeze: ['fart', 0.85, 4, 0.2, 0.07],
  dig: ['wet', 0.9, 3, 0.05, 0.1], bury: ['wet', 1.15, 6, 0.3, 0.05], burst: ['wet', 1.15, 6, 0.2, 0.06], deposit: ['fart', 1.05, 7, 0.3, 0.05], tada: ['fart', 0.85, 6, 0.3, 0.03],
  squash: ['room', 1, 6, 0.15, 0.05], boulderdrop: ['fart', 0.9, 5, 0.1, 0.07], boulderland: ['room', 0.9, 4, 0.07, 0.07], grind: ['dry', 1, 2, 0.22, 0.12], crumble: ['dry', 1.2, 4, 0.1, 0.08],
  beep: ['ui', 1, 6, 0.1, 0.008], go: ['room', 0.95, 7, 0.5, 0.02], matchpoint: ['fart', 0.9, 7, 1, 0.02], flush: ['room', 1, 8, 1, 0.03],
  rumble: ['room', 0.9, 4, 0.12, 0.06], whoosh: ['room', 0.8, 2, 0.06, 0.1], boing: ['ui', 0.9, 3, 0.06, 0.06], sparkle: ['ui', 0.9, 2, 0.08, 0.03],
  click: ['ui', 0.8, 3, 0.02, 0.05], tick: ['ui', 0.8, 1, 0.025, 0.05],
  honk: ['voice', 1.35, 7, 0.12, 0.05], moo: ['voice', 1.15, 6, 0.2, 0.05], coo: ['voice', 1.05, 5, 0.2, 0.05], trumpet: ['voice', 1.15, 6, 0.2, 0.05],
  gust: ['room', 1, 5, 0.2, 0.07], thump: ['ui', 1.3, 5, 0.1, 0.06], boom: ['room', 1.05, 6, 0.1, 0.06], clang: ['dry', 1.05, 5, 0.1, 0.05], cubelay: ['fart', 0.9, 5, 0.1, 0.07],
  cowpie: ['wet', 1.2, 6, 0.2, 0.06], flop: ['wet', 1.25, 6, 0.2, 0.05], blow: ['wet', 1.15, 6, 0.2, 0.06], megadrop: ['room', 1.05, 7, 0.3, 0.04],
};
for (const n of VOICE_SHOTS) DESK[n] = ['voice', 1, 4, 0, 0.05];
// a sound somebody forgot to put on the desk is still a sound
for (const n of Object.keys(SHOTS)) DESK[n] ??= ['wet', 0.8, 2, 0.04, 0.08];

/** other words for the same thing, for whoever asks by feel */
const ALIAS = {
  swat: 'slap', smack: 'slap', hit: 'slap', jump: 'hop', land: 'thud', step: 'thud', splash: 'splat', splosh: 'splat', squelch: 'squish', squirt: 'spatter',
  whistle: 'slidewhistle', slideWhistle: 'slidewhistle', slip: 'slidewhistle', dryToot: 'drytoot', bigFart: 'bigfart', gas: 'bigfart', flood: 'cowpie', cowPie: 'cowpie',
  explosion: 'boom', shock: 'boom', slam: 'boom', bellyFlop: 'flop', metal: 'clang', shield: 'clang', cube: 'cubelay', megaDrop: 'megadrop', wind: 'gust', wings: 'flap',
  eat: 'chomp', swallow: 'gulp', stars: 'birdies', stun: 'birdies', bell: 'ding', head: 'bonk', break: 'crumble', roll: 'grind', push: 'grind', vacuum: 'whoosh', suck: 'whoosh', food: 'foodpop',
  score: 'tally', select: 'click', move: 'tick', laugh: 'woohoo', cheer: 'woohoo', fanfare: 'tada',
};

export function init(app) {
  const engine = createEngine(app.store);
  const bank = createBank();
  const samples = createSamples(engine);
  const lastAt = Object.create(null), warned = new Set();

  // never fully to one side: hard panning is unpleasant on headphones
  const panOf = (x) => (Number.isFinite(x) && app.doc.w > 0 ? clamp((x / app.doc.w) * 2 - 1, -1, 1) * 0.65 : 0);
  const whoOf = (w) => { const n = typeof w === 'string' ? CAST.indexOf(CAST_BY_ID[w]) : Number.isInteger(w) ? w : 0; return clamp(n, 0, CAST.length - 1); };

  /** The one door every short sound goes through. chatter: sim landings, which give way to everything
   *  somebody asked for. Returns whether it will be heard. */
  function shot(name, o, chatter = false) {
    if (!Object.hasOwn(SHOTS, name)) {
      if (Object.hasOwn(ALIAS, name)) name = ALIAS[name];
      else {
        if (!warned.has(name)) { warned.add(name); console.warn(`[audio] no sound called "${name}"`); }
        return false;
      }
    }
    if (!engine.ready() || engine.muted) return false;
    const [bus, level, prio, gap, detune] = DESK[name], now = engine.ctx.currentTime;
    const voice = VOICE_SHOTS.includes(name), who = voice ? whoOf(o.who) : 0;
    const when = now + clamp(+o.delay || 0, 0, 5), key = voice ? name + who : name;
    if (Math.abs(when - (lastAt[key] ?? -9)) < gap) return false; // twenty hits in one step are still one splat
    const gain = level * clamp(Number.isFinite(o.gain) ? o.gain : 1, 0, 1.5);
    if (gain < 0.004) return false;
    const wet = clamp(Number.isFinite(o.wet) ? o.wet : 0.5, 0, 1);
    const rate = clamp(Number.isFinite(o.pitch) ? o.pitch : 1, 0.25, 4) * (1 + detune * (Math.random() * 2 - 1));
    const real = name === 'fart' || name === 'bigfart' ? samples.maybe(0.2, 9) : name === 'toot' ? samples.maybe(0.15, 0.55) : null;
    const v = { bus, gain: (real ? gain * real.gain : gain) * (0.92 + 0.16 * Math.random()), rate, pan: panOf(o.x), prio: chatter ? 0 : prio, delay: when - now, chatter };
    if (!engine.play(real ? real.buffer : bank.shot(engine.ctx, name, wet, who), v)) return false;
    lastAt[key] = when;
    return true;
  }

  const loops = createLoops(engine, bank, panOf, shot);
  const simEvents = createEvents(engine, app.catalog.MATERIALS, (name, o) => shot(name, o, true));
  const director = createDirector(app, engine, bank, shot, loops.loop);

  // render ahead once the page has had a chance to draw
  setTimeout(() => {
    bank.stock();
    for (const id of app.store.state.picks || []) bank.cast(whoOf(id));
  }, 300);

  const NONE = {};
  return {
    unlock() { if (engine.unlock()) samples.load(); },
    /** o: {x, gain, pitch, wet, who (fighter id or CAST index, for voices), delay (s)} */
    oneShot(name, o) { shot(name, o || NONE); },
    loop: loops.loop,
    simEvents,
    /** null before unlock() */
    get ctx() { return engine.ctx; },
    /** GainNode; what goes in here gets the master volume and mute, but not the effects' limiter. null before unlock() */
    get musicBus() { return engine.musicBus; },
    get level() { return engine.level; },
    names: Object.keys(SHOTS),
    handled: director.handled,
    /** for tests and the curious */
    get stats() { return { voices: engine.voices, loops: loops.count, held: director.held, state: engine.ctx ? engine.ctx.state : 'locked', ...bank.stats }; },
  };
}
