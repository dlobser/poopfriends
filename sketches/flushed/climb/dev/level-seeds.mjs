// node dev/level-seeds.mjs seeds [layout ...] [--n=400]   the seeds that are known to give a level within three tries, for each layout -> seeds.js. About 35 minutes for all ten on 32 processors
// node dev/level-seeds.mjs check [layout ...] [--n=40]    do they hold in the browser, and is a level there the same as here? (sums of the cells, and of where everything is)
// Run `seeds` after every change to what the generator makes (level.js, layouts.js, layout-*.js, stages.js, the numbers in consts.js) and, for its stage, to a kit file. NEXT=1: with level.next.js
// The levels are made in node, in many processes, but with the kits as a headless Edge bakes them (the dev server on 8377 must run): there the pieces are cut from the drawn pictures, a cell differs here and there from the outlines
// that the other node tests go by, and one cell is enough for another level.
// Layouts: sump wall boiler laundry drain bath (the first ones; the last four are what ?classic gives) and maze towers goo bubbles (what stages 3 to 6 have now).
import { readFileSync, writeFileSync, mkdtempSync, rmSync } from 'node:fs';
import { fork } from 'node:child_process';
import { availableParallelism, tmpdir } from 'node:os';
import { join } from 'node:path';
globalThis.ImageData ??= class { constructor(a, b) { this.width = a; this.height = b; this.data = new Uint8ClampedArray(a * b * 4); } };
const gen = process.env.NEXT ? 'level.next.js' : 'level.js', dir = new URL('../', import.meta.url), M = await import(new URL(gen, dir)), { STAGES } = await import('../stages.js');
/** layout -> [its stage, the tune that asks for it] */
const LAYOUTS = {}; for (const st of STAGES) { LAYOUTS[st.id] = [st, st.layout ? { gen: { classic: true } } : null]; if (st.layout) LAYOUTS[st.layout.kind] = [st, null]; }
/** the baked kit of a stage without its pictures, out of the browser, as text; and back */
const bare = (b, id) => b.run(`const m = await import('/sketches/flushed/climb/${gen}'), { stageOf } = await import('/sketches/flushed/climb/stages.js'), k = await m.loadKit({ stage: stageOf('${id}') }); return JSON.stringify({ ...k, panels: [], far: [], front: [], pieces: k.pieces.map(({ albedo, relief, mat, mask, part, ...p }) => ({ ...p, mask: [...mask], ...(part && { part: [...part] }) })) })`);
const kitOf = text => { const k = JSON.parse(text); for (const p of k.pieces) { p.mask = Uint8Array.from(p.mask); if (p.part) p.part = Uint8Array.from(p.part); } return k; };
const browser = async f => { const { open } = await import('./browser.mjs'), b = await open(); try { await b.send('Page.navigate', { url: 'http://127.0.0.1:8377/sketches/flushed/climb/dev/browser.mjs' }); await b.until(`location.port === '8377' && document.readyState === 'complete'`); return await f(b); } finally { await b.close(); } };
const sum = l => { let a = 0x811c9dc5; const eat = v => { a = Math.imul(a ^ v, 0x01000193); }; for (const v of l.cells) eat(v); for (const q of [l.enemies, l.food, l.pickups, l.checkpoints, l.lamps, l.streams, [l.exit, l.spawn]]) for (const e of q) for (const k of ['x', 'y']) eat(Math.round((e[k] || 0) * 100)); return a >>> 0; };
const TRIES = 3, FLIGHTS = 4e5, A = process.argv.slice(2), num = (k, d) => +(A.find(a => a.startsWith(`--${k}=`))?.split('=')[1] ?? d), what = A[0], tmp = A.find(a => a.startsWith('--kits='))?.slice(7), names = A.slice(1).filter(a => !a.startsWith('--'));
if (process.send && what === '--child') {
  const kits = new Map(); process.on('disconnect', () => process.exit()); process.on('message', ({ name, seed }) => {
    const [stage, tune] = LAYOUTS[name]; if (!kits.has(stage.id)) kits.set(stage.id, kitOf(readFileSync(join(tmp, stage.id + '.json'), 'utf8'))); const kit = kits.get(stage.id); let no = -1;
    for (let k = 0; k < TRIES; k++) { const L = M.one(kit, { seed, no: k, stage, tune, look: false }); if (L) { if (L.info.work < FLIGHTS) no = k; break; } } process.send({ name, seed, no });
  }); process.send({ ready: 1 });
} else if (what === 'seeds') {
  const S = await import('../seeds.js'), out = { ...S.KNOWN }, want = num('n', 400), all = names.length ? names : Object.keys(LAYOUTS), tmp = mkdtempSync(join(tmpdir(), 'flushed-kits-')); try {
  await browser(async b => { for (const id of new Set(all.map(n => LAYOUTS[n][0].id))) writeFileSync(join(tmp, id + '.json'), await bare(b, id)); });
  for (const name of all) {
    const t0 = Date.now(), got = new Map(); let seed = S.KNOWN_FROM, good = 0;
    await new Promise(done => { let live = num('jobs', Math.max(1, availableParallelism() - 4)); for (let k = live; k--;) { const c = fork(new URL(import.meta.url), ['--child', '--kits=' + tmp]); c.on('message', m => { if (!m.ready) { got.set(m.seed, m.no); if (m.no >= 0) good++; } if (good < want) c.send({ name, seed: ++seed }); else { c.disconnect(); if (!--live) done(); } }); } });
    const l = [...got].filter(q => q[1] >= 0).sort((a, b) => a[0] - b[0]).slice(0, want); let last = S.KNOWN_FROM; out[name] = l.map(([s, no]) => { const t = (no ? String.fromCharCode(64 + no) : ' ') + (s - last).toString(36); last = s; return t; }).join('').trim();
    console.log(`${name}: ${l.length} of ${got.size} seeds, in ${((Date.now() - t0) / 1000).toFixed(0)} s`);
    writeFileSync(new URL('seeds.js', dir), readFileSync(new URL('seeds.js', dir), 'utf8').split('export const KNOWN = {')[0] + `export const KNOWN = {\n${Object.entries(out).map(([k, v]) => `  ${k}: '${v}'`).join(',\n')}\n};\n`);
  } } finally { rmSync(tmp, { recursive: true, force: true }); }
} else if (what === 'check') {
  const n = num('n', 40); let bad = 0; await browser(async b => {
    await b.run(`window.sumOf = ${sum}; return 1`);
    for (const name of names.length ? names : Object.keys(LAYOUTS)) {
      const [stage, tune] = LAYOUTS[name], list = M.knownOf(name), some = list.filter((_, i) => i % Math.max(1, Math.floor(list.length / n)) === 0).slice(0, n), kit = kitOf(await bare(b, stage.id));
      const there = await b.run(`const m = await import('/sketches/flushed/climb/${gen}'), { stageOf } = await import('/sketches/flushed/climb/stages.js'), stage = stageOf('${stage.id}'), kit = await m.loadKit({ stage }), out = []; for (const [seed, no] of ${JSON.stringify(some)}) { const t = performance.now(), L = m.one(kit, { seed, no, stage, tune: ${JSON.stringify(tune)}, look: false }); out.push([L ? sumOf(L) : 0, performance.now() - t]); await new Promise(r => setTimeout(r)); } return out`);
      const held = there.filter(q => q[0]).length, same = some.filter(([seed, no], i) => { const L = M.one(kit, { seed, no, stage, tune, look: false }); return L && sum(L) === there[i][0]; }).length, ms = there.map(q => q[1]).sort((a, b) => a - b); if (same < some.length) bad++;
      console.log(`${name.padEnd(8)} ${held} of ${some.length} hold in the browser, ${same} are the same as in node; one takes ${ms[ms.length >> 1] | 0} ms (slowest ${ms[ms.length - 1] | 0})`);
    }
  }); process.exitCode = bad ? 1 : 0;
}
