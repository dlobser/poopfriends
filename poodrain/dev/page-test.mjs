// Round the Bend on its page, in a headless Edge, stepped by hand: node poodrain/dev/page-test.mjs [folder for pictures]. The dev server on 8377 must be running.
// What the rules tests cannot see: the straight start, sliding, bumps between two people, the words on the screens, real keys.
import { open, sleep } from './browser.mjs';
const out = process.argv[2] || '', b = await open(); let bad = 0; const ok = (c, what) => { console.log(`  ${c ? 'ok    ' : 'FAILED'} ${what}`); if (!c) bad++; }, shot = async (n) => { if (out) await b.shot(`${out}/${n}.png`); };
const ready = (q) => b.go(q), wait = `const T = app.race; let g = 0; while (T.state.phase === 'count' && g++ < 400) app.step(1);`;
const shown = (sel) => `[...document.querySelectorAll('${sel}')].filter((e) => e.offsetParent).length`;
try {
  await b.size(1280, 720);
  for (const diff of ['easy', 'hard']) {
    console.log(`two people, ${diff}`); await ready(`&manual&start&mode=two&size=short&seed=777&diff=${diff}`); await b.run(`app.step(60)`); await shot(`${diff}-count`);
    await b.key('KeyA'); ok(await b.run(`return app.race.state.phase === 'count' && app.race.poops[0].steer === 0`), 'a key in the count does nothing');
    ok(await b.run(`return ${shown('.rb-lives')}`) === 0, 'no lives on the screen');
    const s = await b.run(`${wait} app.step(120); const q = app.race.poops; return q.map((p) => [p.steer, p.hits, +p.side.toFixed(1), Math.round(p.s)])`); ok(s.every((p) => p[0] === 0 && p[1] === 0 && Math.abs(Math.abs(p[2]) - 18) < 1), `two seconds after GO both run straight: ${JSON.stringify(s)}`); await shot(`${diff}-straight`);
    await b.key('KeyA'); await b.key('ArrowRight'); const k = await b.run(`app.step(6); return app.race.poops.map((p) => p.steer)`); ok(k[0] === -1 && k[1] === 1, `real keys: ${k}`);
    const w = await b.run(`const q = app.race.poops[0]; let n = 0; while (!(q.rub > 0.7 && q.state === 'swim' && q.boost <= 0) && n++ < 1500) app.step(1); app.step(20); return [q.rub, q.v, q.lives, q.hits]`); ok(w[0] > 0.6 && w[1] < 190, `sliding: drag ${w[0].toFixed(2)}, speed ${w[1].toFixed(0)}`); await shot(`${diff}-slide`);
    const h = await b.run(`const q = app.race.poops[0], seen = []; for (let c = 0; c < 6; c++) { app.race.debug.warp(0, 2000 + 200 * c); app.race.debug.hit(0); let n = 0; while (q.state === 'stall' && n < 400) { app.step(1); n++; } seen.push(n); if (c === 5) app.step(6); } return { seen, state: q.state, hits: q.hits, phase: app.race.state.phase }`); ok(h.state === 'swim' && h.phase === 'run', `six bumps and still in it, frames held: ${h.seen}`); await shot(`${diff}-bumped`);
    const e = await b.run(`let n = 0; app.race.steer(0, -1); app.race.steer(1, 1); while (app.race.state.phase !== 'over' && n++ < 12000) { app.step(1); } const r = app.race; return [r.state.why, r.state.winner, +r.time.toFixed(1), r.poops.map((q) => q.state)]`); ok(e[0] === 'out', `both slide to the end: ${JSON.stringify(e)}`);
    await b.run(`for (let i = 0; i < 360; i++) app.step(1)`); await sleep(200); ok(await b.run(`return ${shown('.rb-result')}`) === 1, 'the result is up: ' + (await b.run(`return document.querySelector('.rb-result .rb-why').textContent`))); await shot(`${diff}-result`); ok(!b.errors.length, `no errors ${b.errors.slice(0, 3)}`);
  }
  console.log('against the computer'); await ready('&manual&start&mode=one&size=short&seed=777&diff=easy&cpu=1'); ok(await b.run(`app.step(30); return ${shown('.rb-lives')}`) === 2, 'lives are shown'); 
  const c = await b.run(`${wait} const s0 = app.race.poops[1].steer; app.step(60); const a = app.race.poops[0].lives; app.race.debug.hit(0); app.step(60); return [s0, app.race.poops[1].steer, a, app.race.poops[0].lives]`); ok(c[0] === 0 && c[1] !== 0 && c[2] === 3 && c[3] === 2, `the computer starts straight too, a bump costs a life: ${c}`);
  const l = await b.run(`for (let i = 0; i < 2 && app.race.state.phase === 'run'; i++) { app.race.debug.hit(0); app.step(60); } return [app.race.state.phase, app.race.state.why]`); ok(l[0] === 'over' && l[1] === 'stuck', `out of lives against the computer ends it: ${l}`);
  console.log('the words'); for (const [w, h, phone] of [[1280, 720, false], [412, 915, true]]) {
    await b.size(w, h, phone); await ready('');
    for (const act of ['one', 'two']) { await b.run(`app.ui.show('title')`); await b.tap(`[data-act="${act}"]`); await sleep(150); console.log('    ' + act + ': ' + (await b.run(`return [...document.querySelectorAll('[data-diff]')].map((e) => e.textContent).join(' | ')`))); await shot(`setup-${act}-${w}`); }
    await b.run(`app.ui.show('how')`); await sleep(150); await shot(`how-${w}`); const over = await b.run(`return [...document.querySelectorAll('.rb-how article, .rb-setup .pf-item')].filter((e) => e.offsetParent && e.scrollHeight > e.clientHeight + 2).map((e) => e.textContent.slice(0, 30))`); ok(!over.length, `nothing spills at ${w}: ${over}`);
  }
  await ready('&manual&start&mode=two&size=short&seed=777&diff=easy'); await b.run(`${wait} app.step(60)`); await shot('phone-straight'); await b.run(`app.steer(0, -1); app.steer(1, 1); app.step(300)`); await shot('phone-slide'); ok(!b.errors.length, `no errors ${b.errors.slice(0, 3)}`);
} finally { await b.close(); }
console.log(bad ? `${bad} FAILED` : 'all ok'); process.exit(bad ? 1 : 0);
