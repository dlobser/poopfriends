// node dev/stage-test.mjs [real]     whole races through the stage: names, numbers, the beat, the split, both shapes, the end scene. Under half a minute.
import { VIEW, SPRITES, SONG_IDS, ANIMAL_IDS, RACE, SONGS } from '../js/core/catalog.js';
import { createStage } from '../js/stage/index.js';
import { Track } from '../js/stage/track.js';
import { fakeRace } from './stage-fake.mjs';
// what is spilt on a floor, and what kinds of thing the stage was given to draw
const spilt = { most: 0, all: 0 }, met = {}; { const P = Track.prototype, smear = P.smear, step = P.step; P.smear = function (...a) { smear.apply(this, a); spilt.all++; spilt.most = Math.max(spilt.most, this.smears.length); }; P.step = function (list, ...a) { for (const t of list || []) if (t) met[t.kind + '.' + t.state] = true; return step.call(this, list, ...a); }; }
const NAMES = new Set(SPRITES); let fails = 0, checks = 0; const ok = (c, m) => { checks++; if (!c && fails++ < 25) console.log('FAIL', m); };
let game = null; try { game = await import('../js/game/index.js'); } catch (e) { console.log('no real rules yet:', String(e.message).split('\n')[0]); }
let tracks = null; try { tracks = (await import('../js/audio/tracks.js')).TRACKS; } catch { /* the plain ones do */ }
const POSES = new Set(['run', 'wait', 'jump', 'lean', 'trip', 'down', 'getup', 'slip', 'boost', 'win', 'lose', 'knock', 'accident', 'squat']);
const TEXTS = new Set(['count', 'go', 'clean', 'streak', 'trip', 'boost', 'lead', 'finish']);
const peak = { items: 0, parts: 0, texts: 0, ms: 0, n: 0, worst: 0, scene: [] }; const seen = {};
function check(S, race, tag, st) {
  const bad = (v) => !Number.isFinite(v);
  for (let i = 0; i < S.itemN; i++) { const o = S.items[i]; if (!NAMES.has(o.s)) ok(false, `${tag} name ${o.s}`); if (bad(o.x + o.y + o.a + o.k + o.kx + o.ky + o.al + o.tint + o.glow)) ok(false, `${tag} NaN in ${o.s}`); if (![-1, 0, 1].includes(o.strip) || !(o.layer >= 0 && o.layer <= 4)) ok(false, `${tag} strip/layer ${o.s}`); if (o.k * o.kx <= 0 || o.k * o.ky <= 0) ok(false, `${tag} size ${o.s} ${o.k} ${o.kx} ${o.ky}`); }
  for (let i = 0; i < S.fx.partN; i++) { const o = S.fx.parts[i]; if (!NAMES.has(o.s) || bad(o.x + o.y + o.k + o.al + o.a)) ok(false, `${tag} part ${o.s} ${o.x} ${o.y}`); }
  for (const f of S.figures) { if (bad(f.x + f.y + f.scale + f.poseT + f.lean + f.full + f.air + f.look)) ok(false, `${tag} figure NaN ${f.pose}`); if (!POSES.has(f.pose)) ok(false, `${tag} pose ${f.pose}`); }
  for (const t of S.fx.texts) if (!TEXTS.has(t.kind) || bad(t.x + t.y + t.t)) ok(false, `${tag} text ${t.kind}`);
  for (const s of S.strips) if (bad(s.scroll + s.beat + s.y + s.h)) ok(false, `${tag} strip`);
  peak.items = Math.max(peak.items, S.itemN); peak.parts = Math.max(peak.parts, S.fx.partN); peak.texts = Math.max(peak.texts, S.fx.texts.length); for (const e of S.events) seen[e.type] = (seen[e.type] || 0) + 1;
}
function whole(race, players, tag, step, resizeAt) {
  const S = createStage({ race, players, theme: 'sewer' }), bps = race.track.bpm / 60; check(S, race, tag); let flips = 0, last = [], turned = false, busy = 0, over = 0, wasBusy = false, i = 0, prevCam = null;
  while (i++ < 40000) {
    const dt = step(i); race.step(dt); const t0 = performance.now(); S.step(dt); const ms = performance.now() - t0; peak.ms += ms; peak.n++; if (i > 200) peak.worst = Math.max(peak.worst, ms);
    check(S, race, tag); if (resizeAt && !turned && race.beat > resizeAt) { turned = true; [VIEW.w, VIEW.h] = VIEW.w > VIEW.h ? [900, 1950] : [1600, 900]; S.resize(); check(S, race, tag + ' turned'); }
    const L = S.strips, G = S.layout.strips; for (const e of S.events) if (e.type === 'split') { flips++; ok(last.length === 0 || race.beat - last.at(-1) > 1 || e.on, `${tag} the split flickers at ${race.beat}`); last.push(race.beat); }
    if (race.state.phase === 'run') for (let p = 0; p < 2; p++) {
      // the one thing that matters: the thing at beat q is at the feet when pos is q
      const r = race.runners[p], a = S.debug.runners[p], feet = L[p].x + r.pos * L[p].beatPx - L[p].scroll; ok(Math.abs(a.vp - Math.min(r.pos, 1e9)) < 1e-9, `${tag} vp`); if (r.state === 'run' && r.gut < 1) ok(Math.abs(S.figures[p].x - feet - lx(L[p], a.lane)) < 1e-6, `${tag} feet off the beat`);
      const off = feet - L[p].runnerX; ok(off < 0.5 * L[p].beatPx && off > -1.62 * L[p].beatPx, `${tag} runner ${p} ${(off / L[p].beatPx).toFixed(2)} beats from his place at beat ${race.beat.toFixed(2)} split ${S.state.split.toFixed(2)}`);
      far = Math.min(far, off / L[p].beatPx); if (S.state.split === 1 && r.state === 'run') { away = Math.max(away, Math.abs(off) / L[p].beatPx); }
      ok(L[p].beatPx === G[p].beatPx && L[p].y === G[p].y && L[p].laneK[1] === G[p].laneK[1], `${tag} a floor changed`);
    }
    if (S.state.busy) busy += dt; ok(!(S.state.busy && race.state.phase !== 'over'), `${tag} busy too soon`); if (race.state.phase === 'over') { over += dt; if (over > 0.05 && !S.state.busy && busy > 0) wasBusy = true; if (wasBusy && over > busy + 1) break; }
  }
  ok(wasBusy, `${tag} the end scene ends`); ok(S.state.scene === 'result', `${tag} result`); ok(busy > 2.5 && busy < 7, `${tag} the end scene is ${busy.toFixed(2)} s`); peak.scene.push(busy); ok(i < 40000, `${tag} ends`); return flips;
}
const funs = []; let away = 0, far = 0; const lx = (L, lane) => { const i = lane < 1 ? 0 : 1; return L.laneX[i] + (L.laneX[i + 1] - L.laneX[i]) * (lane - i); };
const even = () => 1 / 60, rough = (i) => [0.004, 0.03, 0.016, 0.1, 0.0, 0.017, 0.051][i % 7]; let flips = 0, races = 0;
const shapes = [[1600, 900], [900, 1035], [900, 1950]];
for (const song of SONG_IDS) for (let s = 0; s < 3; s++) { [VIEW.w, VIEW.h] = shapes[s]; const f = [ANIMAL_IDS[(s * 3) % 8], ANIMAL_IDS[(s * 3 + 1) % 8]]; const r = fakeRace({ song, friends: f, seed: s + 2 }); flips += whole(r, r.players, `fake ${song} ${s}`, s === 1 ? rough : even, s === 2 ? 40 : 0); races++; }
console.log(`made-up rules: ${races} races, ${flips} splits and joins`);
if (game && game.createRace) for (const song of SONG_IDS) for (let s = 0; s < 3; s++) {
  [VIEW.w, VIEW.h] = shapes[s]; const T = SONGS[song], track = (tracks && tracks[song]) || (game.defaultTrack && game.defaultTrack(song)) || { id: song, bpm: T.bpm, beats: T.beats, accents: Array.from({ length: T.beats * 2 }, (_, i) => (i % 2 ? 0.3 : 0.8)), sections: [{ from: 0, to: T.beats, energy: 0.7, name: 'a' }] }, players = [{ friend: ANIMAL_IDS[s], name: 'a', cpu: s + 1 }, { friend: ANIMAL_IDS[s + 4], name: 'b', cpu: 3 - s }];
  try { const r = game.createRace({ track, players, seed: s + 5, level: T.level }); if (r.debug && r.debug.auto) r.debug.auto(0, s + 1); flips = whole(r, players, `real ${song} ${s}`, s === 2 ? rough : even, s === 1 ? 30 : 0); console.log(`real rules: ${song} ${s} splits and joins ${flips}`); } catch (e) { ok(false, `real rules ${song}: ${e.stack}`); }
}
// a fun run: one floor over the whole sheet, one runner, and nothing of anybody else
if (game && game.createRace) for (const song of SONG_IDS) for (const [k, shape] of [[1600, 900], [900, 1949], [900, 1035]].entries()) for (const skip of [false, true]) {
  [VIEW.w, VIEW.h] = shape; const tag = `fun ${song} ${shape}`, track = (tracks && tracks[song]) || game.defaultTrack(song), players = [{ friend: ANIMAL_IDS[k + 2], name: 'a', cpu: 0 }], r = game.createRace({ track, players, seed: k + 3, solo: true }), S = createStage({ race: r, players, theme: 'garden' }); r.debug.auto(0, k + 1); let t = 0, busy = 0, over = 0, turned = false; const heard = {}, said = new Set();
  const one = () => {
    const L = S.strips, q = L[0], l = S.layout; ok(L.length === 1 && l.strips.length === 1 && S.figures.length === 1 && l.names.length === 1 && l.guts.length === 1, `${tag} one of each`); ok(q.x === 0 && q.y === 0 && q.w === VIEW.w && q.h === VIEW.h, `${tag} the floor covers ${q.w} x ${q.h} of ${VIEW.w} x ${VIEW.h}`);
    ok(q.laneY[2] < VIEW.h - 120 && q.laneY[2] > VIEW.h * 0.7 && q.laneY[0] > VIEW.h * 0.4 && q.laneY[0] < q.laneY[1], `${tag} lanes ${q.laneY}`); ok((q.w - q.runnerX) / q.beatPx > 4.3 / l.pace, `${tag} beats ahead`); ok(!l.gap && !l.slab && S.fluids.length === 0 && S.state.split === 0, `${tag} a slab`);
    for (let i = 0; i < S.itemN; i++) { const o = S.items[i]; if (o.strip !== 0 || /^(divider|gap|thing.poo)/.test(o.s)) ok(false, `${tag} ${o.s} on ${o.strip}`); } for (let i = 0; i < S.fx.partN; i++) if (S.fx.parts[i].strip !== 0) ok(false, `${tag} a bit on ${S.fx.parts[i].strip}`);
    for (const x of S.fx.texts) { said.add(x.text); if (x.player > 0 || x.strip > 0 || x.kind === 'lead' || /first|lead|behind|occupied|oh no/i.test(x.text)) ok(false, `${tag} says ${x.text}`); } for (const e of S.events) { heard[e.type] = (heard[e.type] || 0) + 1; if (e.p > 0 || ['split', 'knock', 'accident'].includes(e.type)) ok(false, `${tag} ${e.type}`); }
    if (r.state.phase === 'run') { const a = S.debug.runners[0], f = q.x + r.runners[0].pos * q.beatPx - q.scroll; ok(Math.abs(f - q.runnerX) < 0.5 * q.beatPx, `${tag} away from his place`); if (r.runners[0].state === 'run' && r.runners[0].gut < 1) ok(Math.abs(S.figures[0].x - f - lx(q, a.lane)) < 1e-6, `${tag} feet off the beat`); }
  };
  one(); while (over < 8 && t < 200) { const dt = k === 1 ? rough(Math.round(t * 60)) || 0.01 : 1 / 60; t += dt; r.step(dt); S.step(dt); check(S, r, tag); one(); if (S.state.busy) busy += dt; if (r.state.phase === 'over') { over += dt; if (skip && over > 1 && S.state.busy) S.skip(); }
    if (skip && !turned && r.beat > 30) { turned = true; const was = [VIEW.w, VIEW.h]; [VIEW.w, VIEW.h] = was[0] > was[1] ? [900, 1949] : [1600, 900]; S.resize(); check(S, r, tag); one(); } }
  ok(r.state.phase === 'over' && !S.state.busy && S.state.scene === 'result', `${tag} the end`); ok(skip ? busy < 1.2 : busy > 2.5 && busy < 7, `${tag} the end scene ${busy}`); ok(S.figures[0].pose === 'win', `${tag} he ends as ${S.figures[0].pose}`); ok(said.has('Made it!') && (skip || (said.has('Relief!') && heard.door === 2 && heard.finale === 1)), `${tag} the happy end ${[...said]} ${JSON.stringify(heard)}`); if (!skip) funs.push(busy);
}
console.log(`fun runs: end scene ${Math.min(...funs).toFixed(2)}..${Math.max(...funs).toFixed(2)} s`);
// skipping, in every part of the scene
for (const at of [0, 0.5, 1.5, 3, 4.6]) { [VIEW.w, VIEW.h] = [1600, 900]; const r = fakeRace({ song: 'trot', seed: 4 }), S = createStage({ race: r, players: r.players }); while (r.state.phase !== 'over') { r.step(1 / 60); S.step(1 / 60); } ok(S.state.busy, 'busy at over'); for (let t = 0; t < at; t += 1 / 60) { r.step(1 / 60); S.step(1 / 60); } S.skip(); ok(!S.state.busy && S.state.scene === 'result', `skip at ${at}`); const w = r.state.winner, sx = S.figures.map((f) => f.x); for (let i = 0; i < 60; i++) { r.step(1 / 60); S.step(1 / 60); check(S, r, 'after skip'); } ok(Math.abs(S.figures[1 - w].x - sx[1 - w]) < 3 && S.figures[w].pose === 'win' && S.figures[1 - w].pose === 'accident', `after skip at ${at} ${S.figures[0].pose} ${S.figures[1].pose}`); ok(S.fluids[0].data.some((v) => v > 200), 'puddle'); }
// rubbish in
for (const race of [undefined, {}, { runners: [], state: {} }, { runners: [{}, null], things: [[{}, null], undefined], state: { phase: 'run' }, beat: NaN }, { runners: [{ pos: NaN, lane: 9, gut: 'x', state: 'zzz' }, { pos: 1e9 }], things: [], beat: 3, state: { phase: 'over' } }]) { try { const S = createStage({ race }); for (let i = 0; i < 400; i++) { if (race && Number.isFinite(race.beat)) race.beat += 0.03; S.step(i % 5 ? 0.016 : NaN); check(S, race, 'rubbish'); } S.resize(); S.skip(); ok(true, ''); } catch (e) { ok(false, 'rubbish: ' + e.stack); } }
console.log(`step ${(peak.ms / peak.n).toFixed(4)} ms mean, ${peak.worst.toFixed(2)} worst; peak items ${peak.items}, particles ${peak.parts}, texts ${peak.texts}; end scene ${Math.min(...peak.scene).toFixed(2)}..${Math.max(...peak.scene).toFixed(2)} s; apart, running: at most ${away.toFixed(3)} beats from his place; the one behind is never drawn more than ${(-far).toFixed(2)} beats left of it`);
ok(spilt.most <= 60, `smears: ${spilt.most} on a floor`); if (game) for (const k of ['flyer.hit', 'roller.hit', 'jet.hit', 'lob.there', 'lob.hit', 'poo.there']) ok(met[k], `never drew ${k}`);
console.log(`spilt ${spilt.all}, at most ${spilt.most} on a floor`); console.log('events', JSON.stringify(seen)); console.log(fails ? `${fails} of ${checks} FAILED` : `all ${checks} checks passed`); process.exit(fails ? 1 : 0);
