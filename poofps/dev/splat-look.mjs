// node poofps/dev/splat-look.mjs [sheet | level | real | all] : pictures of the splats into dev/shots/splat-*.jpg. The server on 8377 must be running.
import { open } from './browser.mjs';
import { fileURLToPath } from 'node:url';
const what = process.argv[2] || 'all', out = (n) => fileURLToPath(new URL(`./shots/splat-${n}.jpg`, import.meta.url));
const b = await open({ prefix: 'splat-', base: 'http://127.0.0.1:8377/poofps/dev/splat-page.html' });
try {
  const clip = (w, h) => ({ x: 0, y: 0, width: w, height: h, scale: 1 });
  if (what === 'sheet' || what === 'all') {
    await b.size(1800, 1800); if (!await b.go('&sheet')) throw new Error('no page: ' + b.errors.join('\n'));
    const sheet = async (name, rows, n, k, tint = 0) => { const [w, h] = await b.run(`return app.sheet(${JSON.stringify(rows)}, ${n}, ${k}, ${tint})`); await b.shot(out(name), clip(w, h)); console.log(name, w, h); }, ages = [0, 1, 5, 60];
    await sheet('kind0', [20, 40].flatMap((size) => ages.map((age) => ({ kind: 0, age, grow: 1, size }))), 24, 1.5); await sheet('kind1', [20, 40].flatMap((size) => ages.map((age) => ({ kind: 1, age, grow: 3.5, size }))), 24, 1.5);
    await sheet('kind2', [20, 40].flatMap((size) => ages.map((age) => ({ kind: 2, age, grow: 1.5, size, tint: 2 }))), 24, 1.5); await sheet('kind3', [1, 0.8, 0.6, 0.4, 0.2].map((grow) => ({ kind: 3, age: 1, grow, size: 24 })), 12, 3);
    await sheet('big', [{ kind: 0, age: 1, grow: 1, size: 100 }, { kind: 1, age: 5, grow: 3.5, size: 100, tint: 1 }, { kind: 2, age: 60, grow: 1, size: 100, tint: 4 }], 8, 2);
  }
  if (what === 'level' || what === 'all') {
    await b.size(960, 540); if (!await b.go()) throw new Error('no page: ' + b.errors.join('\n'));
    const look = async (name, code) => { const r = await b.run(`${code}; const e = app.draw(); return { e, tris: app.splat.count / 3, s: { ...app.splat.stats } }`); await b.shot(out(name), clip(960, 540)); console.log(name, JSON.stringify(r)); };
    await look('wall', `app.fan(256, 90, 44, 0, 1, 0, 0, 26); app.fan(150, 120, 44, -Math.PI / 2, 9, .7, .2, 26); app.run(4); app.view(150, 150, 44, -Math.PI / 2)`);
    await look('corner', `app.hit(60, 60, 50, 12, -40, 50, 60, 2); app.hit(200, 192, 44, 300, 170, 44, 50, 1); app.hit(200, 300, 44, 250, 200, 50, 60); app.run(5); app.view(130, 130, 44, -2.3)`);
    await look('pillar', `app.hit(140, 130, 40, 226, 166, 40, 60, 2); app.run(3); app.view(150, 100, 44, .65)`);
    await look('step', `app.hit(300, 88, 24, 370, 88, 1, 50, 0); app.hit(340, 40, 60, 390, 70, -10, 50, 4); app.hit(400, 98, 60, 405, 85, -6, 40, 1); app.run(3); app.view(290, 50, 44, .3)`);
    await look('door', `const d = app.door = app.map.sectors.find((s) => s.machine && s.machine.key === 'red'); app.fan(420, 192, 44, 0, 8, .3, .15, 30); app.run(4); app.view(420, 192, 44, 0)`); await look('door-open', `app.door.ceil = 60; app.run(.2)`);
    await look('burst', `app.spray({ x: 256, y: 290, z: 40, vx: 0, vy: 100, vz: 200, amount: 60, tint: 1 }); app.spray({ x: 200, y: 280, z: 40, vx: -300, vy: 100, vz: 100, amount: 60, tint: 3 }); app.hit(150, 300, 50, 150, 300, 300, 50); app.run(5); app.view(330, 230, 44, 2.5)`);
    await look('top', `app.top = 260; app.view(256, 192, 500, 0)`); await look('ceil', `app.top = 0; app.view(60, 200, 44, 0.9)`);
  }
  if (what === 'real') {      // in the game itself, with RENDER's light
    const b2 = b; await b2.size(960, 540); await b2.send('Page.navigate', { url: 'http://127.0.0.1:8377/poofps/?mute&fresh&level=test&manual&god&seed=3' }); if (!await b2.until(`window.app && app.screen === 'play' && app.renderer`)) throw new Error('no game: ' + b2.errors.join('\n'));
    await b2.run(`const { trace } = await import('./js/map/index.js'), hit = (...a) => { const s = a.pop(), t = a.pop(), h = trace(app.map, ...a); if (h && !h.sky) app.splat.handle([{ type: 'land', ...h, size: s, tint: t }], app.game); };
      hit(140, 130, 40, 226, 166, 40, 2, 60); hit(200, 110, 50, 250, -20, 50, 0, 40); hit(200, 110, 50, 300, -20, 45, 0, 26); hit(300, 88, 24, 370, 88, 1, 1, 50); hit(340, 40, 60, 390, 70, -10, 4, 50); for (let i = 0; i < 8; i++) hit(420, 192, 44, 540, 175 + i * 5, 30 + i * 6, 0, 30);
      app.splat.handle([{ type: 'spray', x: 256, y: 100, z: 40, vx: 100, vy: 100, vz: 200, amount: 60, tint: 3 }], app.game); app.step(240); hit(110, 290, 50, 110, 290, -1, 2, 50); app.step(20); for (let i = 0; i < 48; i++) { Object.assign(app.game.player, { x: 90 + i * 7, y: 290 - i * .6, angle: 0 }); app.step(1); }`);
    for (const [n, x, y, a] of [['pillar', 150, 100, 0.3], ['dais', 330, 200, -0.9], ['door', 190, 110, -1], ['prints', 50, 300, -0.05]]) { await b2.run(`Object.assign(app.game.player, { x: ${x}, y: ${y}, angle: ${a} }); app.step(1)`); await b2.shot(out('real-' + n)); }
    console.log(JSON.stringify(await b2.run(`return { errors: app.errors, splat: { ...app.splat.stats }, render: app.renderer.stats }`)));
  }
  if (b.errors.length) console.log(b.errors.join('\n'));
} finally { await b.close(); }
