// node poofps/dev/duel-pics.mjs [arena ...] [--set]   pictures of the arenas at eye level (two each), and one of the split screen with two computer players at it. --set: also the small ones the setup screen shows.
// Also says how long two views take, CPU and graphics card together (gl.finish by reading a pixel back), on a busy machine too: take it with a pinch of salt.
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { open } from './browser.mjs';
const out = fileURLToPath(new URL('./shots', import.meta.url)), set = process.argv.includes('--set'), want = process.argv.slice(2).filter((a) => a[0] !== '-'), list = want.length ? want : ['a1', 'a2', 'a3', 'a4']; mkdirSync(out, { recursive: true });
/** where to stand and which way to look: [x, y, angle in degrees] */
const VIEWS = { a1: [[780, -300, 160], [0, 1260, 200]], a2: [[-700, 560, -40], [-560, -760, 55]], a3: [[-250, 0, 0], [-920, 920, -60]], a4: [[-1000, 300, -12], [330, 560, -130]] };
const b = await open({ prefix: 'pf-poofps-' });
try {
  await b.size(1600, 900);
  for (const a of list) {
    await b.go(`&manual&seed=7&duel=${a}`); await b.run('app.step(60 * 40)'); await b.run('let n = 0; const P = app.game.players; while (n++ < 3000 && !(Math.hypot(P[0].x - P[1].x, P[0].y - P[1].y) < 420 && !P[0].out && !P[1].out && app.game.hold.show)) app.step(1);'); await b.shot(`${out}/duel-${a}-split.jpg`);
    const t = await b.run(`const gl = document.getElementById('view').getContext('webgl2'), px = new Uint8Array(4), F = []; for (let i = 0; i < 240; i++) { const t0 = performance.now(); app.step(1); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); F.push(performance.now() - t0); } const two = [...F].sort((x, y) => x - y), D = []; for (let i = 0; i < 120; i++) { const t0 = performance.now(); app.renderer.drawTwo(app.game.seats[0].scene, app.game.seats[1].scene, app.game.time); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); D.push(performance.now() - t0); } D.sort((x, y) => x - y);
      app.renderer.split = false; app.renderer.resize(); const O = []; for (let i = 0; i < 120; i++) { const t0 = performance.now(); app.renderer.draw(app.game.seats[0].scene, app.game.time); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); O.push(performance.now() - t0); } O.sort((x, y) => x - y); return [two[120], two[228], D[60], O[60]].map((v) => v.toFixed(1)) + ' ' + app.renderer.stats.width`);
    const [all, worst, both, one] = t.split(','); console.log(`${a}: a step, both computer players and two views ${all} ms (1 in 20: ${worst}); two views alone ${both} ms, one full view ${one} ms`);
    for (const [i, [x, y, deg]] of VIEWS[a].entries()) {
      await b.run(`const { fillScene } = await import('/poofps/js/game/scene.js'), { sectorAt } = await import('/poofps/js/map/index.js'), g = app.game, p = g.players[0], s = sectorAt(app.map, ${x}, ${y}); if (!s) throw new Error('solid'); Object.assign(p, { x: ${x}, y: ${y}, z: s.floor, sector: s, angle: ${deg} * Math.PI / 180, out: false, hurtFlash: 0, goodFlash: 0, sink: 0, ease: 0 }); g.as(0, () => fillScene(g, 0)); g.seats[0].scene.weapon = null; app.renderer.draw(g.seats[0].scene, g.time); document.getElementById('ui').style.display = 'none'`);
      await b.shot(`${out}/arena-${a}-${i + 1}.jpg`); if (set && !i) { await b.run('const c = document.createElement("canvas"); c.width = 320; c.height = 180; app.renderer.draw(app.game.seats[0].scene, app.game.time); c.getContext("2d").drawImage(document.getElementById("view"), 0, 0, 320, 180); window.small = c.toDataURL("image/jpeg", 0.8)'); const { writeFileSync } = await import('node:fs'), dir = fileURLToPath(new URL('../assets/arenas', import.meta.url)); mkdirSync(dir, { recursive: true }); writeFileSync(`${dir}/${a}.jpg`, Buffer.from((await b.run('return window.small')).split(',')[1], 'base64')); }
    }
    for (const e of [...new Set(b.errors)].slice(0, 6)) console.log('! ' + e); const er = await b.run('return app.errors'); if (er.length) console.log('!! ' + er.join('\n'));
  }
} finally { await b.close(); }
