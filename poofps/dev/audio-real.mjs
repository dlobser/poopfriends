// node poofps/dev/audio-real.mjs [level ...] [--most=seconds] [--node]      Does the sound fit the real game?
// The bot plays real levels on each skill; every step's events go through the real handle(), band and desk, whose AudioContext is a stand-in that only keeps time and remembers what was
// started. Then the busiest seconds are played again through a real (offline) AudioContext in a browser and measured against the tune. --node leaves that last part out.
import { readFileSync } from 'node:fs';
import { createGame } from '../js/game/index.js';
import { createBot } from '../js/game/bot.js';
import { loadLevel } from '../js/map/index.js';
import { PICKUPS, FRIENDS, WEAPONS } from '../js/core/catalog.js';
import { rng } from '../js/core/util.js';
import { NAMES as CLIPS, setClip } from '../js/audio/recordings.js';
import { createAudio } from '../js/audio/index.js';
for (const n of CLIPS) { const b = readFileSync(new URL(`../sounds/${n}.wav`, import.meta.url)); setClip(n, b.buffer.slice(b.byteOffset, b.byteOffset + b.length)); }
const args = process.argv.slice(2), ids = args.filter((a) => !a.startsWith('--')), LEVELS = ids.length ? ids : ['test', 'e1m1', 'e1m2', 'e1m3', 'e1m4', 'e1m5', 'e1m6'], MOST = +(args.find((a) => a.startsWith('--most=')) || '').slice(7) || 600;
Math.random = rng(5);       // the same run twice
let bad = 0; const ok = (v, s) => { if (!v) bad++; console.log(v ? 'ok  ' : 'BAD ', s); }, add = (m, k, n = 1) => m.set(k, (m.get(k) || 0) + n), list = (m) => [...m].sort((a, b) => b[1] - a[1]).map(([k, n]) => `${k} ${n}`).join(', ');

/** an AudioContext that makes nothing: it has a clock, and sources that end */
function standIn() {
  const P = (v = 0) => ({ value: v, setValueAtTime(x) { this.value = x; }, linearRampToValueAtTime(x) { this.value = x; }, setTargetAtTime() {}, cancelScheduledValues() {} }), N = (o = {}) => ({ connect() {}, disconnect() {}, gain: P(1), pan: P(), frequency: P(), Q: P(), threshold: P(), knee: P(), ratio: P(), attack: P(), release: P(), ...o }), on = new Set();
  const c = { currentTime: 0, sampleRate: 48000, state: 'running', destination: N(), createGain: N, createStereoPanner: N, createBiquadFilter: N, createDynamicsCompressor: N, createWaveShaper: N, createConvolver: N, createBuffer(ch, n, sr) { const d = Array.from({ length: ch }, () => new Float32Array(n)); return { length: n, numberOfChannels: ch, sampleRate: sr, duration: n / sr, getChannelData: (i) => d[i] }; },
    createBufferSource() { const s = N({ buffer: null, playbackRate: P(1), onended: null, end: Infinity, start(t) { s.end = t + s.buffer.duration / s.playbackRate.value; on.add(s); }, stop(t = 0) { s.end = Math.min(s.end, Math.max(t, c.currentTime)); } }); return s; },
    to(t) { c.currentTime = t; for (const s of on) if (s.end <= t) { on.delete(s); if (s.onended) s.onended(); } } };
  return c;
}

const seen = new Map(), started = new Map(), byType = new Map(), values = new Map(), plays = [], KINDS = { pickup: 'what', land: 'kind', lift: 'what', door: 'what', step: 'on', teleport: 'end', fire: 'weapon' }; let busiest = { n: 0 }, oneStep = { n: 0 }, kinMost = new Map(), roar = { n: 0 };
for (const id of LEVELS) {
  try { await loadLevel(id); } catch (e) { console.log(`${id}: does not load (${String(e.message).split('\n')[0].slice(0, 90)}), left out`); continue; }
  for (const skill of [1, 2, 3]) {
    const map = await loadLevel(id), game = createGame({ map, skill, seed: 1 }), bot = createBot(game, { seed: 5 }), ctx = standIn(), a = createAudio({ context: ctx, light: false }), log = [], all = [], heat = [], real = a.desk.play; let now = '', made = 0, step = 0, events = 0;
    a.desk.play = (b, o) => { const v = real.call(a.desk, b, o); if (v) { made++; log.push([ctx.currentTime, o.name, o.family, o.gain]); add(started, o.name); add(byType, now + ' > ' + o.name); } return v; };
    a.unlock(); a.music(map.music || 'm1'); const fights = [], t0 = performance.now(); let was = 0, flips = 0, last = 0, fresh = [];
    const feed = (ev) => {
      // one at a time only to learn which event started what: lands are gathered and played at the end of a call, as in the game
      const n0 = log.length; now = 'several'; const types = new Set(ev.map((e) => e.type)); if (types.size === 1) now = [...types][0]; a.handle(ev, game); const got = log.length - n0; if (got > oneStep.n) oneStep = { n: got, id, skill, t: game.time, what: log.slice(n0).map((l) => l[1]).join(' ') + '  from ' + [...ev.reduce((m, e) => add(m, e.type) || m, new Map())].map(([k, n]) => `${n} ${k}`).join(', ') };
    };
    while (game.time < MOST && !bot.gaveUp) {
      const over = game.state !== 'play'; if (over && (game.doneAt < 0 ? step > 60 : true) && ++step > 120) break; game.step(bot.input()); ctx.to(game.time);
      if (game.time - last > 60) { console.log(`  (${id}/${skill}: the bot found nothing to do for a minute, stopped there)`); break; } if (game.events.some((e) => !/step|swap|door|lift|say/.test(e.type))) last = game.time; for (const e of game.events) if (e.type === 'woke') fresh.push(game.time);
      if (game.events.length) { for (const e of game.events) { events++; add(seen, e.type); if (KINDS[e.type]) add(values, `${e.type}.${KINDS[e.type]} = ${e[KINDS[e.type]]}${e.charged ? ' charged' : ''}`); } feed(game.events); all.push([game.time, game.events.map(slim), slimPlayer(game.player), game.heat]); game.events.length = 0; }
      if (game.steps % 5 === 0) a.band.tick(); const f = a.band.fight; if ((f > .05) !== (was > .05)) { flips++; fights.push([f > .05 ? 'in' : 'out', game.time]); } was = f; if (game.steps % 300 === 0) heat.push([game.heat, f]);
      const kin = new Map(); for (const v of a.desk.voices) add(kin, v.family); for (const [k, n] of kin) if (n > (kinMost.get(k) || 0)) kinMost.set(k, n);
    }
    for (let i = 0, j = 0; i < log.length; i++) { while (log[i][0] - log[j][0] > 1) j++; if (i - j + 1 > busiest.n) busiest = { n: i - j + 1, id, skill, t: log[j][0], map, all, what: log.slice(j, i + 1).reduce((m, l) => add(m, l[1]) || m, new Map()) }; }
    const sl = log.filter((l) => /^(splat|spray|drip|fire_softserve)/.test(l[1])); for (let i = 0, j = 0; i < sl.length; i++) { while (sl[i][0] - sl[j][0] > 1) j++; if (i - j + 1 > roar.n) roar = { n: i - j + 1, id, skill, t: sl[j][0], what: sl.slice(j, i + 1).reduce((m, l) => add(m, l[1]) || m, new Map()) }; }
    const gaps = fights.slice(1).map(([, t], i) => t - fights[i][1]); plays.push({ id, skill, game, all, heat, fights, a });
    console.log(`\n${id} on skill ${skill}: ${game.state}${bot.gaveUp ? ' (the bot gave up)' : ''} at ${game.time.toFixed(0)} s, ${events} events, ${made} sounds, ${a.desk.stats.dropped} left out, ${a.desk.stats.stolen} cut short, at most ${a.desk.stats.most} at once`);
    console.log('  heat every 5 s:   ' + heat.map(([h]) => h.toFixed(1)).join(' ')); console.log('  fight layer:      ' + heat.map(([, f]) => f.toFixed(1)).join(' ')); console.log(`  in and out ${flips} times: ${fights.map(([w, t]) => w + ' ' + t.toFixed(0)).join(', ')}; the shortest stay ${gaps.length ? Math.min(...gaps).toFixed(1) : '-'} s`); const flick = fights.slice(1).filter(([w, t], i) => w === 'in' && t - fights[i][1] < 4 && !fresh.some((q) => q > fights[i][1] - 2 && q <= t)).length, brief = gaps.filter((n, i) => fights[i + 1][0] === 'out' && n < 4).length; ok(!flick && !brief, `${id}/${skill}: it never left and came back within 4 s without somebody new awake (${flick}), nor came in for under 4 s (${brief})`);
  }
}
function slim(e) { const o = {}; for (const k in e) { const v = e[k]; if (v === null || typeof v !== 'object') o[k] = v; else if (k === 'from') o[k] = { x: v.x, y: v.y }; } return o; }
function slimPlayer(p) { return { x: p.x, y: p.y, angle: p.angle }; }

/* ---- every kind of event by itself, close by: what does it start? (the catalog's names, and whatever the runs showed) */
{
  const near = { x: 90, y: 0, z: 0 }, lone = [], put = (label, e) => lone.push([label, { ...near, ...e }]), c = standIn(), a = createAudio({ context: c }), game = { player: { x: 0, y: 0, angle: 0 }, heat: 0, state: 'play' }; let t = 1, got = []; const real = a.desk.play; a.desk.play = (b, o) => { const v = real.call(a.desk, b, o); if (v) got.push(o.name); return v; }; a.unlock();
  for (const w of WEAPONS) if (w) put('fire ' + w.key, { type: 'fire', weapon: w.id }); put('fire squeezy charged', { type: 'fire', weapon: 2, charged: true }); put('empty', { type: 'empty' }); put('swap', { type: 'swap' });
  for (const kind of ['wall', 'floor', 'ceil', 'friend', 'player']) for (const size of [20, 48, 110]) put(`land ${kind} ${size}`, { type: 'land', kind, size }); put('spray', { type: 'spray', amount: 8 }); for (const radius of [96, 140, 420]) put('boom ' + radius, { type: 'boom', radius });
  for (const who in FRIENDS) for (const type of ['woke', 'throw', 'hurt', 'flop']) put(`${type} ${who}`, { type, who, id: 1 }); for (const who of ['elephant', 'hippo']) put('stomp ' + who, { type: 'stomp', who, id: 2, radius: 90 });
  put('ouch 8', { type: 'ouch', amount: 8, from: { x: 50, y: 50 } }); put('ouch 25', { type: 'ouch', amount: 25, from: { x: 50, y: 50 } }); put('ouch muck', { type: 'ouch', amount: 2.5, from: null }); put('ouch bleach', { type: 'ouch', amount: 5, from: null }); put('ouch crusher', { type: 'ouch', amount: 8, from: null });
  for (const what of ['open', 'close']) put('door ' + what, { type: 'door', what, key: null }); for (const key of ['red', 'yellow', 'blue', null]) put('door locked ' + key, { type: 'door', what: 'locked', key }); for (const what of ['down', 'up', 'floor', 'ceil', 'crusher']) put('lift ' + what, { type: 'lift', what });
  for (const what in PICKUPS) put('pickup ' + what, { type: 'pickup', what }); for (const e of ['switch', 'secret', 'exit', 'flopped']) put(e, { type: e }); put('teleport to', { type: 'teleport', end: 'to' }); put('teleport from', { type: 'teleport', end: 'from' }); put('say', { type: 'say', text: '' }); for (const k of values.keys()) if (k.startsWith('step.on')) put('step ' + k.slice(10), { type: 'step', on: k.slice(10) });
  console.log('\nEach event by itself, close by, and what it starts'); const rows = new Map(), none = []; for (const [label, e] of lone) { t += 3; c.to(t); got = []; a.handle([e], game); const s = got.join(' + ') || 'nothing'; if (s === 'nothing') none.push(label); if (!rows.has(s)) rows.set(s, []); rows.get(s).push(label); } for (const [s, l] of rows) console.log(`  ${s.padEnd(34)} ${l.join(', ')}`);
  const right = ['say', 'teleport from']; ok(none.every((n) => right.includes(n)), `start nothing: ${none.join(', ')} (meant: ${right.join(', ')})`); const known = new Set(lone.map(([, e]) => e.type)); ok([...seen.keys()].every((k) => known.has(k)), 'the game sent no type of event that is not in this list'); ok([...values.keys()].filter((k) => /^(pickup|lift|land|door)/.test(k)).every((k) => !/undefined|null/.test(k)), 'every pickup, land, lift and door said what it was');
}
console.log('\nevents in all the runs: ' + list(seen)); console.log('by value: ' + list(values)); console.log('\nsounds started: ' + list(started)); console.log('\nsteps with one type of event only, what they started: ' + list(byType).split(', ').filter((l) => !l.startsWith('several')).join(', '));
if (!plays.length) { console.log('no level'); process.exit(1); } console.log('\nnever started in these runs: ' + plays[0].a.names.filter((n) => !started.has(n)).join(', '));
const LIMIT = { splat: 6, big: 3, fire: 5, spray: 2, cry: 5, step: 2, world: 5, get: 4, hit: 3, self: 2 }; console.log(`\nmost at once of each family: ${list(kinMost)}`); ok([...kinMost].every(([k, n]) => n <= (LIMIT[k] ?? 9)), 'no family goes over its limit');
console.log(`most started in one step: ${oneStep.n} (${oneStep.id}, skill ${oneStep.skill}, ${oneStep.t.toFixed(1)} s): ${oneStep.what}`); console.log(`most started in one second: ${busiest.n} (${busiest.id}, skill ${busiest.skill}, ${busiest.t.toFixed(1)} s): ${list(busiest.what)}`); console.log(`most splats, drops and Soft Serve in one second: ${roar.n} (${roar.id}, skill ${roar.skill}, ${roar.t.toFixed(1)} s): ${list(roar.what)}`);
{ let most = { n: 0 }; for (const P of plays) { const l = P.all.flatMap(([t, ev]) => ev.filter((e) => e.type === 'land' || e.type === 'spray').map((e) => [t, e.type])); for (let i = 0, j = 0; i < l.length; i++) { while (l[i][0] - l[j][0] > 1) j++; if (i - j + 1 > most.n) most = { n: i - j + 1, lands: l.slice(j, i + 1).filter((x) => x[1] === 'land').length, id: P.id, skill: P.skill, t: l[j][0] }; } } console.log(`most lands and sprays SENT in one second: ${most.n} (${most.lands} lands), ${most.id} skill ${most.skill} at ${most.t.toFixed(1)} s`); }

/* ---- the busiest seconds, and the Soft Serve held down with everything it throws, in real sound */
if (!args.includes('--node')) {
  const { open } = await import('./browser.mjs'), b = await open({ prefix: 'audio-' }), dB = (v) => (20 * Math.log10(Math.max(1e-6, v))).toFixed(1);
  try {
    await b.send('Page.navigate', { url: 'http://127.0.0.1:8377/poofps/dev/audio-page.html?test' }); if (!await b.until('window.ready', 120000)) throw new Error('the page did not come: ' + b.errors.join(' | ') + ' ' + await b.run('return location.href + " " + document.readyState').catch((e) => e.message)); await b.run(`window.A = await import('/poofps/js/audio/index.js'); await (await import('/poofps/js/audio/recordings.js')).loadRecordings(); window.K = await import('/poofps/js/audio/dsp.js');
      window.again = async ({ rows, secs, tune, music, fx }) => { const ctx = new OfflineAudioContext(2, secs * 48000, 48000), a = A.createAudio({ context: ctx, light: false }), g = { player: { x: 0, y: 0, angle: 0 }, heat: rows[0][3], state: 'play' }; a.setVolume('music', music); a.setVolume('fx', fx); a.unlock(); let i = 0; for (let f = 0; f < secs * 60 - 1; f++) ctx.suspend((f + .01) / 60).then(() => { if (!f) { a.music(tune); a.handle([], g); } while (i < rows.length && rows[i][0] <= f / 60) { const [, ev, p, h] = rows[i++]; g.player = p; g.heat = h; a.handle(ev.filter((e) => e.type !== 'exit' && e.type !== 'flopped'), g); } if (f % 5 === 0) a.band.tick(); ctx.resume(); });
        const o = await ctx.startRendering(), x = o.getChannelData(0), y = o.getChannelData(1), sec = []; for (let s = 0; s < secs; s += .5) { let e = 0; const n = Math.min(24000, x.length - s * 48000); for (let k = 0; k < n; k++) e += (x[s * 48000 + k] ** 2 + y[s * 48000 + k] ** 2) / 2; sec.push(Math.sqrt(e / n)); } return { sec, ...K.clicks([x, y]) }; };`);
    const cut = (P, t, secs) => P.all.filter(([at]) => at >= t - secs / 2 && at < t + secs / 2).map(([at, ...r]) => [at - t + secs / 2, ...r]);
    const hose = []; for (let f = 0; f < 360; f += 5) { const q = (x) => Math.sin(f * 12.9898 + x) * .5; hose.push([f / 60, [{ type: 'fire', weapon: 4, x: 20, y: 0 }, f % 15 ? { type: 'land', kind: 'friend', size: 20, x: 260 + 30 * q(1), y: 30 * q(2) } : { type: 'land', kind: 'wall', size: 21, x: 330, y: 40 * q(3) }, ...(f % 15 ? [{ type: 'spray', amount: 6, x: 260, y: 0 }] : []), ...(f % 40 ? [] : [{ type: 'hurt', who: 'cow', id: 4, x: 260, y: 0 }])], { x: 0, y: 0, angle: 0 }, .6]); }
    for (const [what, rows, tune] of [[`the busiest second (${busiest.id}, skill ${busiest.skill})`, cut(busiest, busiest.t + .5, 6), busiest.map.music || 'm1'], ['the most splats in a second', cut(plays.find((p) => p.id === roar.id && p.skill === roar.skill), roar.t + .5, 6), 'm1'], ['the Soft Serve held on a friend for six seconds', hose, 'm1']]) {
      if (!rows.length) continue; const go = (music, fx) => b.run(`return await again(${JSON.stringify({ rows, secs: 6, tune, music, fx })})`), m = await go(.7, 0), f = await go(0, .8), both = await go(.7, .8), mid = (r) => Math.max(...r.sec.slice(5, 8)), avg = (r) => Math.sqrt(r.sec.reduce((x, v) => x + v * v, 0) / r.sec.length);
      console.log(`\n${what}: effects ${dB(mid(f))} dB at their loudest half second in the middle and ${dB(avg(f))} dB over six seconds; the tune ${dB(mid(m))} and ${dB(avg(m))} dB; together peak ${both.peak.toFixed(2)}`); ok(both.peak < .92 && both.worst <= .15, 'nothing clips or clicks'); ok(avg(f) < avg(m) * 2, 'over the six seconds the effects are not more than 6 dB over the tune'); if (what.startsWith('the Soft')) ok(avg(f) < avg(m), 'the hose does not drown the tune');
    }
    const e = b.errors.filter((x) => !/favicon/.test(x)); ok(!e.length, 'nothing in the console ' + e.slice(0, 2).join(' | '));
  } finally { await b.close(); }
}
console.log(bad ? `\n${bad} BAD` : '\nall well'); process.exit(bad ? 1 : 0);
