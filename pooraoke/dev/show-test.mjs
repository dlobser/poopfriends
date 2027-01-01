// node dev/show-test.mjs [-v]      The show by itself (CONTRACT.md 4): whole songs through every phase, with the settings at their extremes. -v tells the plan of one song.
import * as CAT from '../js/core/catalog.js';
import { createShow } from '../js/show/index.js';
import { MAXP } from '../js/show/parts.js';
import { HOLD } from '../js/show/goo.js';
import { CAPS } from '../js/show/poo.js';
import { appetite } from '../js/show/pooping.js';
import { createSong, NOW } from './show-song.mjs';
const V = process.argv.includes('-v'), STEP = 1 / 60, SPRITES = new Set(CAT.SPRITES), POSES = new Set(CAT.POSES), EVENTS = new Set('step land enter exit strain poop splat plop squirt fart bigfart slip whoosh boing cheer mop confetti bow'.split(' '));
let checks = 0, bad = 0; const fails = new Map(), ok = (c, what) => { checks++; if (!c) { bad++; fails.set(what, (fails.get(what) || 0) + 1); } };
const peak = { items: 0, parts: 0, fluids: 0, figures: 0, turds: 0, goo: 0, blobs: 0 }; let took = 0, steps = 0, worst = 0;
const fine = (v) => typeof v === 'number' && Number.isFinite(v);
const where = new WeakMap();
function look(s, S) {
  ok(s.figures.length <= CAT.STAGE.maxOnStage, 'never more than five'); ok(s.itemN < 190, 'items bounded'); ok(s.fx.partN <= MAXP, 'particles bounded'); ok(s.fluids.length <= 4, 'four fluids at most'); peak.items = Math.max(peak.items, s.itemN); peak.parts = Math.max(peak.parts, s.fx.partN); peak.fluids = Math.max(peak.fluids, s.fluids.length); peak.figures = Math.max(peak.figures, s.figures.length); peak.turds = Math.max(peak.turds, S.turds.list.length); peak.goo = Math.max(peak.goo, S.goo.lying); for (const p of S.goo.pools) peak.blobs = Math.max(peak.blobs, p.n);
  for (let i = 0; i < s.itemN; i++) { const o = s.items[i]; ok(SPRITES.has(o.s), 'a sprite the catalog has: ' + o.s); ok(fine(o.x) && fine(o.y) && fine(o.a) && fine(o.k) && fine(o.kx) && fine(o.ky) && fine(o.al), 'item numbers: ' + o.s); }
  for (let i = 0; i < s.fx.partN; i++) { const o = s.fx.parts[i]; if (!SPRITES.has(o.s) || !fine(o.x + o.y + o.k + o.al)) ok(false, 'particle: ' + o.s); }
  for (const f of s.figures) { ok(fine(f.x + f.y + f.z + f.face + f.turn + f.poseT + f.beat + f.scale + f.look + f.lookY + f.talk + f.mess + f.squash + f.lean) && f.messColor.every(fine), 'figure numbers ' + f.pose); ok(POSES.has(f.pose), 'a pose the catalog has: ' + f.pose); ok(!(f.id === 'wombat' && (f.pose === 'skyarms' || f.pose === 'clap')) && !(f.id === 'elephant' && f.pose === 'hips'), 'arms through a body: ' + f.id + ' ' + f.pose); }
  for (const a of S.cast) if (a.role !== 'leaving' && !a.coming) { ok(a.x > 40 * S.U && a.x < s.W - 40 * S.U, 'nobody outside the frame'); if (S.camera.shot === 'wide' && S.B - S.camera.since > 12) ok(a.x > S.camera.left && a.x < S.camera.right, 'nobody outside the wide shot'); }
  for (const a of S.cast) { const w = where.get(a); if (w && a.born === w[2]) ok(Math.abs(a.x - w[0]) <= Math.max(1, Math.round((S.time - w[1]) * 60)) * 14 * S.U, 'nobody jumps to another place'); where.set(a, [a.x, S.time, a.born]); }
  ok(fine(s.cam.x + s.cam.y + s.cam.zoom) && s.cam.zoom <= CAT.CAMERA.near + 1e-6 && s.cam.zoom >= 1, 'the camera'); const l = s.light; ok(fine(l.dim) && l.dim >= 0 && l.dim <= 1 && l.wash.every(fine) && (!l.spot || fine(l.spot.x + l.spot.y + l.spot.r)), 'the light');
  for (const e of s.events) { ok(EVENTS.has(e.type), 'an event with a sound: ' + e.type); ok(e.x >= 0 && e.x <= 1, 'x of ' + e.type); }
}
/** one whole evening: idle, the song, the end, idle */
function play(o = {}) {
  CAT.VIEW.w = CAT.FORMATS[o.format || 'wide'].w; CAT.VIEW.h = CAT.FORMATS[o.format || 'wide'].h; const s = createShow({}), S = s.debug, N = NOW(), song = createSong(o), n = { poop: 0, kinds: {}, plans: [], beams: [], want: 0, dirt: 0 }; s.set({ ...CAT.SETTINGS, ...o.settings }); s.song(null);
  const go = () => { const t0 = performance.now(); s.step(STEP, N); const d = performance.now() - t0; took += d; worst = Math.max(worst, d); steps++; look(s, S); };
  for (let i = 0; i < 300; i++) { N.beat += 1.6 * STEP; N.bpm = 96; N.energy = 0; go(); }
  s.song({ id: 'made-up', title: 'x', artist: 'y', duration: song.seconds, seed: o.seed || 5, dj: !!o.dj, hasWords: o.words !== false }); let last = null, camB = -99, shot = 'wide', bright = 0, dir = 0, turns = [], early = 0; const rate = CAT.POOP_LEVELS[S.settings.poop].per;
  for (let i = 0; i < song.seconds * 60; i++) {
    const t = i * STEP; song.at(t, N); go(); n.want += rate / 60 * appetite(N.energy) * STEP; if (N.singing && S.singer && t < song.seconds - 7) ok(!S.singer.jets.some((j) => j.on && j.b1 > S.B), 'nothing comes out of the singer in a line'); for (const e of s.events) if (e.type === 'poop') { n.poop++; n.kinds[e.kind] = (n.kinds[e.kind] || 0) + 1; ok(rate > 0, 'no poop when there is to be none'); if (e.who === s.cast.singer && t < song.seconds - 7) { ok(!N.singing, 'never the singer in a line'); early++; } }
    if (S.plan.plan !== last) { last = S.plan.plan; if (last) n.plans.push([t.toFixed(1), last.kind, last.move, last.bars, S.plan.shape, 'e' + N.energy.toFixed(1), S.soloist ? S.soloist.id : '', S.sing.how].join(' ')); }
    if (S.camera.shot !== 'wide') n.close = (n.close || 0) + 1; if (S.camera.shot !== shot) { shot = S.camera.shot; if (shot !== 'wide') { ok(S.B - camB > 15.9, 'a shot is held for four bars'); } camB = S.B; }
    // does a lamp flicker? the brightest beam's changes of direction, bigger than a twentieth
    let b = 0; for (let k = 0; k < s.itemN; k++) if (s.items[k].s === 'beam' && s.items[k].al > b) b = s.items[k].al; if (Math.abs(b - bright) > 0.01) { const q = b > bright ? 1 : -1; if (q !== dir) { dir = q; turns.push(t); } bright = b; } while (turns.length && turns[0] < t - 1) turns.shift(); ok(turns.length <= 6, 'no lamp flickers above three a second');
  }
  n.dirt = S.goo.lying; for (let i = 0; i < 60 * 24; i++) { song.at(song.seconds + i * STEP, N); go(); for (const e of s.events) if (e.type === 'poop' && i < 600) n.end = (n.end || 0) + 1; else if (e.type === 'bow') n.bow = 1; else if (e.type === 'confetti') n.confetti = 1; else if (e.type === 'mop') n.mop = 1; }
  s.song(null); Object.assign(N, NOW()); for (let i = 0; i < 60 * 12; i++) { N.beat += 1.6 * STEP; N.bpm = 96; N.energy = 0; go(); } n.left = S.goo.lying; return n;
}
/* ------------------------------------------------------------------ whole songs */
const X = [
  { bpm: 90 }, { bpm: 120 }, { bpm: 174 }, { bpm: 120, energy: 1 }, { bpm: 120, energy: 1, settings: { poop: 1 } }, { bpm: 120, energy: 1, settings: { poop: 3 } }, { bpm: 90, settings: { poop: 3, count: 4, camera: 2 } }, { bpm: 174, settings: { poop: 3, count: 4, camera: 2, set: 'arena' }, format: 'square' }, { bpm: 120, settings: { poop: 0, count: 0, lights: false, camera: 0 } }, { bpm: 120, settings: { count: 1, lyricPos: 1 }, format: 'upright' },
  { bpm: 120, settings: { count: 4 }, format: 'upright' }, { bpm: 174, dj: true, settings: { count: 4, poop: 3 } }, { bpm: 66, words: false }, { bpm: 128, measuredAt: 21.3, offset: 2.4 }, { bpm: 120, settings: { singer: 'elephant', dancers: ['hippo', 'cow', 'elephant', 'bird', 'kengo'], poop: 3 }, energy: 2 }, { bpm: 40, settings: { dancers: [] }, seconds: 90 },
];
for (const o of X) {
  o.seconds = o.seconds || 240; const a = took, b = steps, n = play(o), lv = CAT.POOP_LEVELS[(o.settings || {}).poop ?? 2], c = { ...CAT.SETTINGS, ...o.settings }, few = Array.isArray(c.dancers) ? c.dancers.length : c.count;
  if (lv.per) ok(n.poop > n.want / 2 && n.poop < n.want * 2, `the poop rate: ${n.poop} for ${n.want.toFixed(0)} (${JSON.stringify(o)})`); ok(n.bow && n.confetti, 'a bow and confetti'); if (lv.per > 4 && few > 1) ok(n.end >= Math.min(2, few), 'everybody on the last chord: ' + n.end); if (n.dirt > 4000) ok(n.mop && n.left < n.dirt * 0.4, `the mop: ${n.dirt.toFixed(0)} -> ${n.left.toFixed(0)}`);
  console.log(`${String(o.bpm).padStart(3)} bpm ${o.dj ? 'jukebox' : o.words === false ? 'no words' : ''} ${o.format || 'wide'} poop ${lv.id}: ${n.poop} came, ${n.want.toFixed(0)} wanted ${JSON.stringify(n.kinds)}  ${n.plans.length} plans, close ${(100 * (n.close || 0) / o.seconds / 60).toFixed(0)}%  ${((took - a) / (steps - b) * 1000).toFixed(0)} us a step`); if (V && o === X[1]) console.log(n.plans.join('\n'));
}
/* ------------------------------------------------------------------ by hand */
CAT.VIEW.w = 1600; CAT.VIEW.h = 900; const ANSWER = { poop: 'poop', squirt: 'poop', flood: 'poop', fart: 'bigfart', jump: 'boing', spin: 'whoosh', cheer: 'confetti', mop: 'mop' };
for (const bpm of [90, 120, 174]) for (const count of [0, 3]) for (const name of CAT.CUE_IDS) for (const at of [9.13, 30.02, 71.4]) {
  const s = createShow({}), N = NOW(), song = createSong({ bpm }); s.set({ ...CAT.SETTINGS, poop: 0, count }); s.song({ id: 'q', seed: 3, duration: 240 }); let got = -1, t = at - 4; for (; t < at; t += STEP) { song.at(t, N); s.step(STEP, N); } const b0 = N.beat; s.cue(name); let n = 0;
  for (; t < at + 6; t += STEP) { song.at(t, N); s.step(STEP, N); for (const e of s.events) if (e.type === ANSWER[name]) { if (got < 0) got = N.beat - b0; n++; } if (got >= 0 && name !== 'poop' && name !== 'squirt') break; } ok(got >= 0 && got <= 2, `${name} is answered within two beats: ${got.toFixed(2)} at ${bpm} (${count})`); if (count && (name === 'poop' || name === 'squirt')) ok(n >= count - 1, `${name}: everybody: ${n}`);
}
{ const s = createShow({}), N = NOW(), song = createSong({}); s.set(CAT.SETTINGS); s.song({ id: 'p', seed: 4, duration: 240 }); for (let t = 20; t < 40; t += STEP) { song.at(t, N); s.step(STEP, N); } N.playing = false; let n = 0; s.cue('poop'); for (let i = 0; i < 300; i++) { N.jumped = false; s.step(STEP, N); for (const e of s.events) if (e.type === 'poop') n++; } ok(n === 0, 'nothing comes while paused'); s.cue('mop'); let m = 0; for (let i = 0; i < 30; i++) { s.step(STEP, N); for (const e of s.events) if (e.type === 'mop') m++; } ok(m === 1, 'the mop goes any time'); }
/* ------------------------------------------------------------------ jumps, odd steps, other casts, the same again */
{ const run = () => { const s = createShow({}), N = NOW(), song = createSong({ bpm: 128 }); s.set(CAT.SETTINGS); s.song({ id: 'z', seed: 9, duration: 240 }); let h = 0, k = 0, t = 0; const say = (v) => { h = (Math.imul(h, 31) + Math.round(v * 100)) | 0; }; for (let i = 0; i < 5000; i++) { const dt = [1 / 60, 1 / 120, 0.1, 0.033, 1 / 60][i % 5]; t += dt; if (i % 700 === 699) t = (t * 7.3) % 200; song.at(t, N, dt); if (i % 900 === 450) s.set({ ...CAT.SETTINGS, singer: CAT.ANIMAL_IDS[k++ % 9], count: k % 5 }); if (i === 3000) s.song({ id: 'y', seed: 77, duration: 240 }); s.step(dt, N); look(s, s.debug); for (const f of s.figures) say(f.x + f.beat); say(s.fx.partN); } return h; }; const a = run(), b = run(); ok(a === b, 'the same twice'); }
{ const s = createShow({}); s.set(null); s.song(undefined); s.step(0.016, null); s.step(NaN, {}); s.step(1, { phase: 'song', playing: true, beat: NaN, bpm: NaN }); s.cue('nonsense'); look(s, s.debug); const of = CAT.FORMATS; for (const f of CAT.FORMAT_IDS) { CAT.VIEW.w = of[f].w; CAT.VIEW.h = of[f].h; s.resize(); for (let i = 0; i < 90; i++) s.step(STEP, { phase: 'song', playing: true, beat: i / 30, bpm: 120, energy: 2, measured: true, left: 100, t: i / 60 }); look(s, s.debug); } CAT.VIEW.w = 1600; CAT.VIEW.h = 900; }
const ms = took / steps; ok(ms < 0.3, 'a step under 0.3 ms: ' + ms.toFixed(3)); console.log(`${checks} checks, ${bad} failed. A step ${(ms * 1000).toFixed(0)} us on average, the longest ${worst.toFixed(1)} ms. Peaks ${JSON.stringify(peak)}; caps: ${JSON.stringify(CAPS)}, liquid ${HOLD}`); for (const [k, v] of [...fails].slice(0, 40)) console.log(`  ${v} x ${k}`); process.exitCode = bad ? 1 : 0;
