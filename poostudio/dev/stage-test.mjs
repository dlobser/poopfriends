// node dev/stage-test.mjs   the stage without a picture: no NaN, no unknown sprite, seek = step, the same film twice, and how long it all takes
import { SPRITES, VIEW, FORMATS, POSES, STAGE, CAMERA } from '../js/core/catalog.js';
import { programs, chaos, make } from './stage-programs.mjs';
import { createStage } from '../js/stage/index.js';

let bad = 0, good = 0; const names = new Set(SPRITES), poses = new Set([...POSES, 'kick', 'tickle']), kinds = new Map(), ok = (c, what) => { if (c) good++; else if (bad++ < 40) console.log('  FAIL', what); };
const format = (id) => { VIEW.w = FORMATS[id].w; VIEW.h = FORMATS[id].h; };
const FIN = (o, keys, what) => { for (const k of keys) if (!Number.isFinite(o[k])) { ok(false, `${what}.${k} is ${o[k]}`); return false; } return true; };
let peakI = 0, peakP = 0, peakF = 0;
function check(s, what) {
  const st = `${what} at ${s.time.toFixed(2)}`; peakI = Math.max(peakI, s.itemN); peakP = Math.max(peakP, s.fx.partN); peakF = Math.max(peakF, s.fluids.length); let k = true;
  for (let i = 0; i < s.itemN; i++) { const o = s.items[i]; k = FIN(o, ['x', 'y', 'a', 'k', 'kx', 'ky', 'fx', 'al', 'tint', 'glow', 'layer'], `${st} item ${o.s}`) && k; if (!names.has(o.s)) ok(k = false, `${st} no such sprite ${o.s}`); if (o.k <= 0) ok(k = false, `${st} ${o.s} has k ${o.k}`); }
  for (let i = 0; i < s.fx.partN; i++) { const o = s.fx.parts[i]; k = FIN(o, ['x', 'y', 'a', 'k', 'al', 'tint'], `${st} part ${o.s}`) && k; if (!names.has(o.s)) ok(k = false, `${st} no such sprite ${o.s}`); }
  ok(s.figures.length <= STAGE.maxOnStage, `${st} ${s.figures.length} on stage`);
  for (const f of s.figures) { k = FIN(f, ['x', 'y', 'face', 'turn', 'poseT', 'scale', 'look', 'lookY', 'talk', 'layer', 'al', 'mess', 'squash', 'lean', 'clip'], `${st} ${f.id}`) && k; if (!poses.has(f.pose)) ok(k = false, `${st} no such pose ${f.pose}`); if (f.messColor.some((v) => !Number.isFinite(v))) ok(k = false, `${st} messColor`); }
  ok(s.fluids.length <= 4, `${st} fluids`);
  const c = s.cam, w = VIEW.w / c.zoom / 2, h = VIEW.h / c.zoom / 2; if (!(c.zoom >= 1 && c.zoom < 2.7 && c.x - w > -0.01 && c.x + w < VIEW.w + 0.01 && c.y - h > -0.01 && c.y + h < VIEW.h + 0.01)) ok(k = false, `${st} the camera shows outside: ${c.x} ${c.y} ${c.zoom}`);
  for (const b of s.bubbles) { k = FIN(b, ['x', 'y', 'bx', 'by', 'bw', 'bh', 'size', 'shown', 'al', 'age'], `${st} bubble`) && k; if (b.bx < c.x - w - 14 || b.bx + b.bw > c.x + w + 14 || b.by < c.y - h - 14 || b.by + b.bh > c.y + h + 14) ok(k = false, `${st} bubble out of the picture`); for (const o of s.bubbles) if (o !== b && o.bx + o.bw > b.bx + 1 && b.bx + b.bw > o.bx + 1 && o.by + o.bh > b.by + 1 && b.by + b.bh > o.by + 1) laps++; }
  for (const e of s.events) { kinds.set(e.type, (kinds.get(e.type) || 0) + 1); if (!(e.x >= 0 && e.x <= 1)) ok(k = false, `${st} event ${e.type} x ${e.x}`); }
  return k;
}
let laps = 0, frames = 0;
const sum = (s) => { let h = 7; const add = (v) => { h = (h * 31 + Math.round(v * 1000)) | 0; }; for (let i = 0; i < s.itemN; i++) { const o = s.items[i]; add(o.x); add(o.y); add(o.k); add(o.kx); add(o.a); add(o.s.length); } for (let i = 0; i < s.fx.partN; i++) { add(s.fx.parts[i].x); add(s.fx.parts[i].al); } for (const f of s.figures) { for (const k of ['x', 'y', 'turn', 'poseT', 'look', 'lookY', 'talk', 'mess', 'squash']) add(f[k]); add(f.pose.length); } for (const f of s.fluids) for (let i = 0; i < f.data.length; i++) h = (h * 31 + f.data[i]) | 0; for (const b of s.bubbles) { add(b.bx); add(b.by); add(b.shown); } add(s.cam.x); add(s.cam.y); add(s.cam.zoom * 100); add(s.line); add(s.cards.length); return h; };
const run = (s, what) => { const n0 = bad; while (!s.done) { s.step(1 / 60); frames++; check(s, what); } ok(bad === n0, what); };
const errs = []; const ce = console.error; console.error = (...a) => { errs.push(a.map((q) => (q && q.stack) || q).join(' ')); };

const all = { ...programs }; for (let i = 0; i < 40; i++) all['chaos' + i] = chaos(i);
try { const m = await import('../js/script/index.js'), sc = m.createScript(); for (const st of sc.starters) all['starter ' + st.id] = sc.compile(st.text); for (let i = 0; i < 60; i++) all['surprise ' + i] = sc.compile(sc.surprise(i)); console.log('with the script module:', sc.starters.length, 'starters'); } catch (e) { console.log('without the script module:', e.message.slice(0, 90)); }
for (const id of Object.keys(FORMATS)) { format(id); const s = createStage({}); for (const [k, p] of Object.entries(all)) { s.load(p); check(s, k); run(s, `${id} ${k}`); } }
console.log('frames looked at', frames, ' overlapping bubbles in', laps);

// seek = step; the same film twice; going back; load + seek; another shape in the middle
format('upright');
for (const [k, p] of Object.entries(all)) {
  const a = createStage({}), b = createStage({}); a.load(p); b.load(p); const T = a.duration, marks = [0.13, 0.37, 0.61, 0.95].map((q) => Math.round(q * T * 60)); let n = 0; const want = []; for (const m of marks) { while (n < m) { a.step(1 / 60); n++; } want.push(sum(a)); }
  for (const i of [2, 0, 3, 1]) { b.seek(marks[i] / 60); ok(sum(b) === want[i], `${k}: seek(${(marks[i] / 60).toFixed(2)}) is not what stepping gives`); ok(b.events.length === 0, `${k}: events after a seek`); }
  b.load(p); b.seek(marks[1] / 60); ok(sum(b) === want[1], `${k}: load + seek`); b.step(1 / 60); const c1 = sum(b); a.seek(marks[1] / 60); a.step(1 / 60); ok(sum(a) === c1, `${k}: a step after a seek`);
  format('wide'); b.resize(); ok(b.W === 1600 && Math.abs(b.time - (marks[1] + 1) / 60) < 1e-6, `${k}: resize keeps the time`); check(b, k + ' wide'); format('upright'); b.resize(); ok(sum(b) === c1, `${k}: there and back`);
}
// what the contract promises
{ const s = createStage({}); s.load(programs.incident); const seen = new Set(); while (!s.done) { s.step(1 / 60); for (const e of s.events) seen.add(e.type); } for (const t of ['music', 'enter', 'land', 'strain', 'poop', 'plop', 'step', 'bubble', 'talk', 'exit', 'card', 'end']) ok(seen.has(t), `event ${t}`); ok(!s.figures.some((f) => f.id === 'rabbit'), 'the rabbit has left'); s.seek(0); ok(s.events.length === 0, 'none at seek(0)'); s.step(1 / 60); ok(s.events.some((e) => e.type === 'music') && s.events.some((e) => e.type === 'card'), 'what happens at 0 is told in the first step'); }
{ const s = createStage({}); s.load(make([['enter', 1, { who: 'cow', from: 'left', to: 0.7 }], ['enter', 1, { who: 'rabbit', from: 'left', to: 0.3 }], ['poop', 2.2, { who: 'rabbit', poop: 'squirt', dir: 'right', on: { who: 'cow' } }], ['wait', 1]])); s.seek(5); const c = s.figures.find((f) => f.id === 'cow'); ok(c.mess > 0.3, `a squirt marks them (${c.mess.toFixed(2)})`); }
{ const s = createStage({}); s.load(make([['enter', 1, { who: 'cow', from: 'left', to: 0.5 }], ['poop', 3, { who: 'cow', poop: 'flood', dir: 'down' }], ['wait', 4]])); s.seek(8); const h = s.debug.goo.pools[0].h, u = [...h].filter((v) => v > 1).length * 7, m = Math.max(...h); console.log(`a flood lies ${u} wide, ${m.toFixed(1)} deep`); ok(u > 500, 'a flood spreads'); }
{ const s = createStage({}); s.load(make([['enter', 1, { who: 'cow', from: 'left', to: 0.5 }], ['say', 2, { who: 'cow', how: 'say', text: 'Banana \u{1F469}\u200d\u{1F373} yes' }]])); let n = 0, cut = false; while (!s.done) { s.step(1 / 60); n += s.events.filter((e) => e.type === 'talk').length; for (const b of s.bubbles) if (/[\ud800-\udbff]$/.test(b.text.slice(0, b.shown))) cut = true; } ok(n === 4, `syllables of "Banana yes": ${n}`); ok(!cut, 'no half emoji'); }

// time
console.error = ce; for (const e of new Set(errs)) { bad++; console.log('  ERROR', e.slice(0, 600)); }
const long = () => { const L = []; let i = 0; while (L.reduce((a, b) => a + b[1], 0) < 58) { const p = [programs.crowd, programs.onhead, programs.touch][i++ % 3]; for (const c of p.cues) L.push([c.kind, c.dur, { ...c }, p.cues[c.i - 1] && c.t0 === p.cues[c.i - 1].t0]); } return make(L.map(([k, d, f, t]) => { const { i, line, t0, dur, kind, ...r } = f; return [k, d, r, t]; })); };
{ const s = createStage({}), p = long(); s.load(p); s.seek(60); const time = (f, n) => { const l = []; for (let i = 0; i < n; i++) { const a = performance.now(); f(); l.push(performance.now() - a); } l.sort((a, b) => a - b); return [l[n >> 1], l[n - 1]]; }; const sk = time(() => { s.load(p); s.seek(60); }, 15); console.log(`a film of ${p.duration.toFixed(0)} s, ${p.cues.length} cues: load + seek(60) ${sk[0].toFixed(1)} ms (worst ${sk[1].toFixed(1)})`); ok(sk[0] < 50, 'seek under 50 ms'); s.load(p); const a = performance.now(); let n = 0, w = 0; while (!s.done) { const b = performance.now(); s.step(1 / 60); w = Math.max(w, performance.now() - b); n++; } console.log(`a step ${((performance.now() - a) / n * 1000).toFixed(0)} us, worst ${w.toFixed(2)} ms`);
  if (global.gc) { const m = () => { global.gc(); return process.memoryUsage().heapUsed + process.memoryUsage().arrayBuffers; }; for (let i = 0; i < 20; i++) { s.load(p); s.seek(30); } const m0 = m(); for (let i = 0; i < 100; i++) { s.load(p); s.seek(30); } console.log(`100 loads and seeks: ${((m() - m0) / 1024).toFixed(0)} KB more`); } }
{      // whoever is meant is hit, and what is meant for the toilet goes into it, whoever does it
  let sc = null; try { sc = (await import('../js/script/index.js')).createScript(); } catch { /* no language yet */ }
  if (sc) {
    const { ANIMALS } = await import('../js/core/catalog.js'), N = Object.values(ANIMALS).map((a) => a.name), st = createStage({}); let missed = 0, spilt = 0;
    for (const how of ['poops on', 'poops a cube on', 'poops pellets on', 'squirts on']) for (const a of N) for (const b of N) if (a !== b) { const p = sc.compile(`${b} is on the left\n${a} is on the right\n${a} ${how} ${b}`), q = p.cues.find((c) => c.kind === 'poop'); st.load(p); st.seek(p.duration); if (!(st.debug.friendOf(q.on.who).mess > 0.03)) missed++; }
    for (const how of ['poops', 'poops pellets', 'squirts', 'poops a cube']) for (const a of N) { const p = sc.compile(`a toilet is in the middle\n${a} sits on the toilet\n${a} ${how}`); st.load(p); st.seek(p.duration); if (st.debug.turds.list.some((t) => !t.on) || st.debug.goo.pools.some((g) => g.left > 1)) spilt++; }
    const say = (w, c) => { if (!c) { bad++; console.log('FAILED', w); } }, at0 = (t) => { const p = sc.compile(t); st.load(p); st.seek(0); return p; };
    at0('Bun-Bun is on the left\nPatty is on the right\nHonk appears\nHonk waves'); say('two are there from the first frame, the third is not full size yet', st.figures.length >= 2 && ['rabbit', 'cow'].every((i) => { const f = st.figures.find((q) => q.id === i); return f && f.x > 0 && f.x < st.W && f.pose === 'idle' && f.scale > 0.5; }));
    let puffs = 0; while (!st.done) { st.step(1 / 60); for (const e of st.events) if (e.type === 'poof') puffs++; } say('one puff, not three: ' + puffs, puffs === 1);
    const q = at0('Bun-Bun is in the middle\nBun-Bun sinks through the floor'), x = q.cues.find((c) => c.kind === 'exit'); let low = 0, small = 1; while (st.time < x.t0 + x.dur - 0.03) { st.step(1 / 60); const f = st.figures[0]; if (f) { low = Math.max(low, f.y); small = Math.min(small, f.scale / st.debug.friendOf('rabbit').scale); say('cut at the floor', !(f.y > st.debug.floor + 1) || f.clip > 0); } } say('all of him goes down', low - st.debug.floor > st.debug.friendOf('rabbit').tall * 1.35 && small > 0.99);
    if (missed || spilt) bad++; console.log('friends missed', missed, 'of 224, toilets missed', spilt, 'of 32');
  }
}
console.log('peak items', peakI, 'particles', peakP, 'fluids', peakF); console.log('events', [...kinds].map(([k, v]) => k + ' ' + v).join(', ')); console.log(bad ? `${bad} FAILED` : 'all good', good, 'passed'); process.exit(bad ? 1 : 0);
