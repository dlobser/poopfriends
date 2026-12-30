// node pootube/dev/stomach-shots.mjs [folder, else dev/shots]      a picture of each new thing in the stomach, in play (made-up hands), and what a picture costs there.
// The game is stepped by hand, so a hidden browser does not matter; the dev server on 8377 must run. About a minute.
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { open, sleep } from './browser.mjs';
const dir = process.argv[2] || fileURLToPath(new URL('./shots', import.meta.url)); mkdirSync(dir, { recursive: true });
/* [name, which lot (the first of that name, or a time from the start of the stretch), seconds after it landed] */
const WHAT = [['way-in', 'flotsam', -0.35], ['food-falls', 'drop', -0.25], ['spray', 'drop', 0.25], ['bubbles', 'bubbles', -0.12], ['gum-string', 'string', -0.35], ['wave', 'wave', 0.4], ['jet', 'jet', 0.3], ['tablet', 'tablet', 0.4], ['burp', 'burp', 0.12], ['valve', 'valve', -0.45]];
const FLOOD = [['flood', 'big', 4.4], ['milk-in-the-acid', 'milk', 2.3]], SQUEEZE = [['big-squeeze', 'churn', 0.72], ['big-squeeze-hole', 'squeeze', -0.4]];
const b = await open();
try {
  for (const [size, w, h, phone, mode] of [['1280x720', 1280, 720, false, 'two'], ['412x915', 412, 915, true, 'one']]) {
    await b.size(w, h, phone);
    for (const big of ['flood', 'squeeze']) {
      await b.go(`&manual&start&mode=${mode}&pace=regular&auto&f=rabbit,cow&seed=1`); await sleep(500); await b.until(`window.app && app.run && app.screen === 'play'`); // the page before may have answered
      const seed = await b.run(`const { buildCourse } = await import('/pootube/js/game/index.js'); for (let s = 5; ; s++) if (buildCourse({ seed: s, pace: 'regular' }).big === '${big}') return s`);
      const n = await b.run(`await app.start({ mode: '${mode}', pace: 'regular', seed: ${seed}, friends: ['rabbit', 'cow'] }); while (app.run.state.phase === 'count') app.step(1); app.step(120); return app.run.course.rows.length`);
      for (const [name, lot, after] of [...(big === 'flood' ? [...WHAT, ...FLOOD] : SQUEEZE)]) {
        const at = await b.run(`const C = app.run.course, z = C.zones[1], q = '${lot}', milk = C.things.find((t) => t.kind === 'milk'), sq = C.things.find((t) => t.kind === 'squeeze' && t.t > z.from + 5); const t = (q === 'big' ? C.bigAt : q === 'burp' ? C.burps[0].t : q === 'milk' ? milk.t : q === 'squeeze' ? sq.t : C.rows.find((r) => r.name === q && r.first && r.t > z.from).t) + ${after};
          app.run.debug.warp(t - 2.6); app.run.players.forEach((p, i) => { p.hearts = 3; p.safe = 1; p.a = (C.pool(t - 2.6) ? C.mid(t - 2.6) + Math.PI : p.a) + (i ? 0.4 : 0); }); while (app.run.state.time < t) { app.step(1); for (const p of app.run.players) p.hearts = 3;${lot === 'milk' ? ` const s = app.run.state, p = app.run.players[0]; if (Math.abs(milk.t - s.time) < 0.03 && !p.coat) { if (app.run.players[1]) app.run.players[1].a = milk.a + 1; p.a = milk.a; } if (p.coat > 0 && s.pool > 0.3) p.a = s.mid + 0.25;` : ''} } return (t - z.from).toFixed(2)`);
        await b.shot(`${dir}/stomach-${size}-${name}.jpg`); console.log(size, name, 'seed', seed, 'at', at);
      }
      const cost = await b.run(`const z = app.run.course.zones[1], L = []; for (let k = 0; k < 14; k++) { app.run.debug.warp(z.from + 1.5 + (z.to - z.from - 2.5) * k / 13); for (const p of app.run.players) { p.safe = 99; p.hearts = 3; } app.step(20); const o = app.renderer.overdraw(app.stage), t = app.bench(20); L.push([o.all, o.tube, app.stage.itemN, app.renderer.stats.draws, t.simMs, t.drawJsMs, t.gpuWaitMs]); } const f = (j) => (L.reduce((a, l) => a + l[j], 0) / L.length).toFixed(2) + ' (most ' + Math.max(...L.map((l) => l[j])).toFixed(2) + ')'; return 'painted ' + f(0) + ' times, the tube ' + f(1) + '; things ' + f(2) + ', draw calls ' + f(3) + '; ms: rules and stage ' + f(4) + ', drawing ' + f(5) + ', the graphics card ' + f(6)`); console.log(size, big, cost);
      if (b.errors.length) console.log('WRONG', b.errors.slice(0, 5)); console.log('missing pictures:', await b.run(`return [...app.renderer.missing].join() || 'none'`));
    }
  }
} finally { await b.close(); }
