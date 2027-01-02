// node dev/goo-same.mjs [n = 6]      the first n listed seeds of the goo layout, made here and in a headless Edge: what each counts, side by side (the dev server on 8377 must run; the kit: node dev/goo-look.mjs kit)
import { readFileSync } from 'node:fs';
globalThis.ImageData ??= class { constructor(a, b) { this.width = a; this.height = b; this.data = new Uint8ClampedArray(a * b * 4); } };
const M = await import('../level.js'), { stageOf } = await import('../stages.js'), stage = stageOf('drain'), n = +(process.argv[2] || 6), list = M.knownOf('goo').slice(0, n);
const kit = JSON.parse(readFileSync(new URL('./shots/goo/kit.json', import.meta.url), 'utf8')); for (const p of kit.pieces) { p.mask = Uint8Array.from(p.mask); if (p.part) p.part = Uint8Array.from(p.part); }
const tell = L => L ? JSON.stringify({ ...L.info.count, work: L.info.work, foes: L.enemies.length }) : 'nothing';
const { open } = await import('./browser.mjs'), b = await open(); let there; try { await b.send('Page.navigate', { url: 'http://127.0.0.1:8377/sketches/flushed/climb/dev/browser.mjs' }); await b.until(`location.port === '8377' && document.readyState === 'complete'`);
  there = await b.run(`const m = await import('/sketches/flushed/climb/level.js'), { stageOf } = await import('/sketches/flushed/climb/stages.js'), stage = stageOf('drain'), kit = await m.loadKit({ stage }), tell = ${tell}, out = []; for (const [seed, no] of ${JSON.stringify(list)}) out.push(tell(m.one(kit, { seed, no, stage, tune: null, look: false }))); return out`);
} finally { for (let k = 0; k < 5; k++) try { await b.close(); break; } catch { await new Promise(r => setTimeout(r, 300)); } }
list.forEach(([seed, no], i) => { const here = tell(M.one(kit, { seed, no, stage, tune: null, look: false })); console.log(`seed ${seed} try ${no}: ${here === there[i] ? 'the same' : 'NOT THE SAME'}\n  here  ${here}\n  there ${there[i]}`); });
process.exit(0);
