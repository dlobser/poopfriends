// Round the Bend on its page, in a headless Edge, stepped by hand: node poodrain/dev/page-test.mjs [folder for pictures]. The dev server on 8377 must be running.
// What the rules tests cannot see: the straight start, sliding, bumps between two people, the words on the screens, real keys.
import { open, sleep } from './browser.mjs';
const out = process.argv[2] || '', b = await open(); let bad = 0; const ok = (c, what) => { console.log(`  ${c ? 'ok    ' : 'FAILED'} ${what}`); if (!c) bad++; }, shot = async (n) => { if (out) await b.shot(`${out}/${n}.jpg`); };
const ready = (q) => b.go(q), wait = `const T = app.race; let g = 0; while (T.state.phase === 'count' && g++ < 400) app.step(1);`;
const shown = (sel) => `[...document.querySelectorAll('${sel}')].filter((e) => e.offsetParent).length`;
try {
  await b.size(1280, 720);
  for (const diff of ['easy', 'hard']) {
    console.log(`two people, ${diff}`); await ready(`&manual&start&mode=two&size=short&seed=777&diff=${diff}`); await b.run(`app.step(60)`); await shot(`${diff}-count`);
    await b.key('KeyA'); ok(await b.run(`return app.race.state.phase === 'count' && app.race.poops[0].steer === 0`), 'a key in the count does nothing');
    ok(await b.run(`return ${shown('.rb-lives')}`) === 0, 'no lives on the screen');
    const s = await b.run(`${wait} app.step(120); const q = app.race.poops; return q.map((p) => [p.steer, p.hits, +p.side.toFixed(1), Math.round(p.s)])`); ok(s.every((p) => p[0] === 0 && p[1] === 0 && Math.abs(Math.abs(p[2]) - 18) < 1), `two seconds after GO both run straight: ${JSON.stringify(s)}`); await shot(`${diff}-straight`);
    await b.key('KeyA'); const k = await b.run(`app.step(6); return app.race.poops.map((p) => p.steer)`); ok(k[0] !== 0 && k[1] === 0, `a real key turns player 1 only: ${k}`);
    const w = await b.run(`const q = app.race.poops[0]; let n = 0; while (!(q.rub > 0.7 && q.state === 'swim' && q.boost <= 0) && n++ < 1500) app.step(1); app.step(20); return [q.rub, q.v, q.lives, q.hits]`); ok(w[0] > 0.6 && w[1] < 190, `sliding: drag ${w[0].toFixed(2)}, speed ${w[1].toFixed(0)}`); await shot(`${diff}-slide`);
    const h = await b.run(`const q = app.race.poops[0], seen = []; for (let c = 0; c < 6; c++) { app.race.debug.warp(0, 2000 + 200 * c); app.race.debug.hit(0); let n = 0; while (q.state === 'stall' && n < 400) { app.step(1); n++; } seen.push(n); if (c === 5) app.step(6); } return { seen, state: q.state, hits: q.hits, phase: app.race.state.phase }`); ok(h.state === 'swim' && h.phase === 'run', `six bumps and still in it, frames held: ${h.seen}`); await shot(`${diff}-bumped`);
    const e = await b.run(`let n = 0; app.race.steer(1, 1); while (app.race.state.phase !== 'over' && n++ < 12000) { app.step(1); } const r = app.race; return [r.state.why, r.state.winner, +r.time.toFixed(1), r.poops.map((q) => q.state)]`); ok(e[0] === 'out', `both slide to the end: ${JSON.stringify(e)}`);
    await b.run(`for (let i = 0; i < 360; i++) app.step(1)`); await sleep(200); ok(await b.run(`return ${shown('.rb-result')}`) === 1, 'the result is up: ' + (await b.run(`return document.querySelector('.rb-result .rb-why').textContent`))); await shot(`${diff}-result`); ok(!b.errors.length, `no errors ${b.errors.slice(0, 3)}`);
  }
  console.log('one button: every key, finger and controller button'); const steers = () => b.run(`return app.race.poops.map((p) => p.steer)`), go = (q) => ready(`&manual&start&size=short&seed=777&diff=easy&cpu=1${q}`).then(() => b.run(`${wait}`));
  const swaps = async (what, n, p = 0) => { const a = await b.run(`return app.race.poops[${p}].next`), s0 = (await steers())[1 - p], r = await what(), c = await steers(), want = n % 2 ? a : -a; ok((n ? c[p] === want : c[p] === -a || c[p] === 0) && c[1 - p] === s0, r); };
  await go('&mode=one'); for (const c of ['KeyA', 'KeyD', 'ArrowLeft', 'ArrowLeft', 'Space', 'Enter', 'Slash', 'KeyL']) await swaps(async () => (await b.key(c), `one player: ${c} swaps`), 1);
  await swaps(async () => (await b.key('KeyG', 30, { repeats: 4 }), 'a held key swaps once'), 1);
  await b.run(`window.__kept = []; addEventListener('keydown', (e) => __kept.push(e.code + ':' + e.defaultPrevented)); 0`);
  for (const [c, m] of [['F2'], ['Tab'], ['ShiftLeft', 8], ['ControlLeft', 2], ['AltLeft', 1], ['KeyA', 2], ['KeyA', 1]]) await swaps(async () => (await b.key(c, 30, { modifiers: m || 0 }), `not a swap: ${c}${m ? ' with ' + m : ''}`), 0);
  const kept = await b.run(`return __kept`); ok(kept.length === 7 && kept.every((e) => e.endsWith('false')), `and the browser still gets them: ${kept}`);
  for (const c of ['Escape', 'KeyP']) { await b.key(c); const at = await b.run(`return app.screen`); if (c === 'Escape') await shot('pause'); await b.key('Enter'); ok(at === 'pause' && await b.run(`return app.screen`) === 'play', `${c} pauses, Enter goes on`); } await swaps(async () => 'and that Enter was no swap', 0);
  const mouse = async (x, y) => { for (const type of ['mousePressed', 'mouseReleased']) await b.send('Input.dispatchMouseEvent', { type, x, y, button: 'left', clickCount: 1 }); };
  await swaps(async () => (await mouse(1200, 600), 'a click anywhere swaps'), 1);
  const pad = (k, n, on) => b.run(`window.__T = (window.__T || performance.now()) + 500; const L = []; for (let i = 0; i < ${n}; i++) L.push(pfPad.pad(i === ${k} ? ${JSON.stringify(on)} : {})); pfPad.fake(L); pfPad.poll(__T); return pfPad.mode`), push = async (k, n, name) => { await pad(k, n, {}); await pad(k, n, { b: [name] }); await pad(k, n, {}); };
  for (const n of ['a', 'b', 'x', 'y', 'lb', 'rb', 'lt', 'rt', 'left', 'right']) await swaps(async () => (await push(0, 1, n), `controller: ${n} swaps`), 1);
  await pad(0, 1, { lx: 1 }); await swaps(async () => 'the stick does not', 0); await pad(0, 1, {}); await b.run(`pfPad.fake(null)`);
  await go('&mode=two'); await b.run(`app.step(20)`);
  for (const [c, p] of [['KeyA', 0], ['KeyT', 0], ['KeyB', 0], ['Digit5', 0], ['KeyY', 1], ['KeyN', 1], ['ArrowLeft', 1], ['ArrowUp', 1], ['Enter', 1], ['Backspace', 1]]) await swaps(async () => (await b.key(c), `two players: ${c} is player ${p + 1}'s`), 1, p);
  await swaps(async () => (await b.key('Space'), 'the space bar is nobody\'s'), 0); await mouse(200, 400); await swaps(async () => (await mouse(1100, 400), 'a click in the right view is player 2\'s'), 1, 1);
  for (const [k, n] of [[0, 'a'], [1, 'rt']]) await swaps(async () => (await push(k, 2, n), `controller ${k + 1} is player ${k + 1}'s`), 1, k); await b.run(`pfPad.fake(null)`);
  await sleep(400); await b.run(`if (app.paused) app.pause(false); app.step(12)`); await shot('two-turning'); ok(!b.errors.length, `no errors ${b.errors.slice(0, 3)}`);
  await b.size(412, 915, true); const tap = async (pts) => { await b.touch('touchStart', pts); await sleep(30); await b.touch('touchEnd', []); };
  await go('&mode=one'); await swaps(async () => (await tap([[80, 700]]), 'phone, one player: a tap low left'), 1); await swaps(async () => (await tap([[80, 200]]), 'another in the same half'), 1); await b.run(`app.step(20)`); await shot('phone-one-turning');
  await go('&mode=two'); await swaps(async () => (await tap([[200, 200]]), 'phone, two players: the top half is player 1\'s'), 1); await swaps(async () => (await tap([[200, 750]]), 'the bottom half is player 2\'s'), 1, 1); await tap([[100, 200, 0], [300, 750, 1]]); const both = await steers(); ok(both[0] && both[1], 'two fingers at once'); await b.run(`app.step(20)`); await shot('phone-two-turning');
  for (const [q, n, w, h, ph] of [['one', 'count-one', 1280, 720, false], ['one', 'phone-count-one', 412, 915, true], ['two', 'phone-count-two', 412, 915, true], ['two', 'phone-side-count-two', 844, 390, true]]) { await b.size(w, h, ph); await ready(`&manual&start&size=short&seed=777&mode=${q}`); await b.run(`app.step(60)`); await sleep(900); await shot(n); const over = await b.run(`return [...document.querySelectorAll('.rb-hand')].filter((e) => e.offsetParent).filter((e) => { const r = e.getBoundingClientRect(), v = e.parentNode.getBoundingClientRect(); return r.left < v.left || r.right > v.right || r.bottom > v.bottom + 1; }).length`); ok(!over, `the button's words fit: ${n}`); }
  await b.size(1280, 720);
  console.log('against the computer'); await ready('&manual&start&mode=one&size=short&seed=777&diff=easy&cpu=1'); ok(await b.run(`app.step(30); return ${shown('.rb-lives')}`) === 2, 'lives are shown'); 
  const c = await b.run(`${wait} const s0 = app.race.poops[1].steer; app.step(60); const a = app.race.poops[0].lives; app.race.debug.hit(0); app.step(60); return [s0, app.race.poops[1].steer, a, app.race.poops[0].lives]`); ok(c[0] === 0 && c[1] !== 0 && c[2] === 3 && c[3] === 2, `the computer starts straight too, a bump costs a life: ${c}`);
  const l = await b.run(`for (let i = 0; i < 2 && app.race.state.phase === 'run'; i++) { app.race.debug.hit(0); app.step(60); } return [app.race.state.phase, app.race.state.why]`); ok(l[0] === 'over' && l[1] === 'stuck', `out of lives against the computer ends it: ${l}`);
  console.log('the words'); for (const [w, h, phone] of [[1280, 720, false], [412, 915, true], [844, 390, true]]) {
    await b.size(w, h, phone); await ready(''); await sleep(700); await shot(`title-${w}`); console.log('    title: ' + (await b.run(`return document.querySelector('.rb-say').textContent`)));
    for (const act of ['one', 'two']) { await b.run(`app.ui.show('title')`); await b.tap(`[data-act="${act}"]`); await sleep(150); console.log('    ' + act + ': ' + (await b.run(`return [...document.querySelectorAll('[data-diff]')].map((e) => e.textContent).join(' | ')`))); await shot(`setup-${act}-${w}`); }
    await b.run(`app.ui.show('how')`); await sleep(150); await shot(`how-${w}`); const over = await b.run(`return [...document.querySelectorAll('.rb-how article, .rb-setup .pf-item')].filter((e) => e.offsetParent && e.scrollHeight > e.clientHeight + 2).map((e) => e.textContent.slice(0, 30))`); ok(!over.length, `nothing spills at ${w}: ${over}`);
  }
  await ready('&manual&start&mode=two&size=short&seed=777&diff=easy'); await b.run(`${wait} app.step(60)`); await shot('phone-straight'); await b.run(`app.flip(0); app.flip(1); app.step(300)`); await shot('phone-slide'); ok(!b.errors.length, `no errors ${b.errors.slice(0, 3)}`);
} finally { await b.close(); }
console.log(bad ? `${bad} FAILED` : 'all ok'); process.exit(bad ? 1 : 0);
