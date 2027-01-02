// How much of the picture the HUD covers, and whether a friend right at the top wall is behind it. node dev/hud-look.mjs [name, default now] [base address]
// needs dev/serve.mjs. Pictures go to dev/shots/hud-<name>-*.jpg
import { open } from './browser.mjs';
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
const name = process.argv[2] || 'now', dir = fileURLToPath(new URL('./shots/', import.meta.url)); mkdirSync(dir, { recursive: true });
const b = await open(process.argv[3] ? { base: process.argv[3] } : {});
try {
  for (const [w, h, phone] of [[1280, 720, false], [412, 915, true], [915, 412, true]]) for (const two of [false, true]) for (const boss of [false, true]) {
    await b.size(w, h, phone); if (!(await b.go(`&start&seed=5&wave=${boss ? 3 : 4}&f=${two ? 'rabbit,cow' : 'rabbit'}`))) throw new Error('the page did not start');
    const r = await b.run(`
      const R = app.run, P = R.players, A = R.arena; await new Promise((y) => setTimeout(y, 5000)); R.big(0); app.step(40); R.big(0); app.step(130); for (const id of ['flies', 'pats', 'cloud']) for (let p = 0; p < P.length; p++) R.debug.give(p, id);
      for (let k = 0; k < 6; k++) { for (let i = 0; i < 20; i++) { P.forEach((p, n) => { p.safe = 0.1; p.hp = 70; p.x = A.w / 2 + (n ? 250 : ${two ? -250 : 0}); p.y = n ? A.h - 30 : 24; }); app.step(1); } if (k === 2) for (let i = 0; i < 4; i++) R.debug.spawn('soap', A.w / 2 - 330 + i * 190, 30); await new Promise((y) => setTimeout(y, 40)); }
      await new Promise((y) => setTimeout(y, 250)); const v = app.view, rect = (n) => { const q = n.getBoundingClientRect(); return [q.left - v.left, q.top - v.top, q.right - v.left, q.bottom - v.top].map(Math.round); };
      const all = [...document.querySelectorAll('.sk-me,.sk-mid,.sk-boss,.sk-pausebtn')].filter((n) => !n.hidden && n.offsetParent !== undefined && n.getBoundingClientRect().width), area = all.reduce((s, n) => { const q = rect(n); return s + (q[2] - q[0]) * (q[3] - q[1]); }, 0);
      const c = app.stage.cam, z = c.zoom * v.scale, [sx, sy] = app.stage.toSheet(P[0].x, P[0].y), me = [sx * v.scale - 22 * z, sy * v.scale - 92 * z, sx * v.scale + 22 * z, sy * v.scale].map(Math.round), hid = all.map((n) => { const q = rect(n), ww = Math.min(q[2], me[2]) - Math.max(q[0], me[0]), hh = Math.min(q[3], me[3]) - Math.max(q[1], me[1]); return ww > 0 && hh > 0 ? n.className + ' ' + Math.round(100 * ww * hh / ((me[2] - me[0]) * (me[3] - me[1]))) + '% at opacity ' + getComputedStyle(n).opacity : ''; }).filter(Boolean);
      return { covers: (100 * area / (v.width * v.height)).toFixed(1) + '%', down: Math.max(...all.map((n) => rect(n)[3])), middle: Math.max(...all.filter((n) => /mid|boss/.test(n.className)).map((n) => rect(n)[3])), of: v.height, head: me[1], feet: me[3], zoom: +c.zoom.toFixed(2), hid, phase: R.state.phase, boss: !!R.state.boss };`);
    console.log(`${w}x${h} ${two ? 'two' : 'one'}${boss ? ', boss' : ''}: ` + JSON.stringify(r)); await b.shot(`${dir}hud-${name}-${w}x${h}-${two ? 'two' : 'one'}${boss ? '-boss' : ''}.jpg`); if (b.errors.length) console.log('  errors: ' + b.errors.slice(0, 3).join(' | '));
  }
} finally { await b.close(); }
