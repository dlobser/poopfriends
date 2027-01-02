// The poop, old and new, at the same four moments: one poop, a squirt, a flood, after the mop.
//   node dev/poop-look.mjs                 both looks -> dev/shots/poop-before-after.jpg and poop-before-after-close.jpg
//   node dev/poop-look.mjs new [folder]    one look, each moment in a file of its own
//   node dev/poop-look.mjs time [WxH]      frame times at the fullest flood, control page (bare) and stage window, old and new in turn
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { open } from './browser.mjs';
const what = process.argv[2] || 'both', W = 1280, H = 720, SITE = process.env.SITE || 'http://127.0.0.1:8377/pooraoke/', shots = fileURLToPath(new URL('./shots/', import.meta.url)), old = (m) => (m === 'old' ? '&poop=old' : '');
// nobody poops but by hand: what the four moments show is the same in both looks
const SET = `const S = app.show.debug; app.theatre.setSettings({ ...app.theatre.settings, singer: 'cow', dancers: ['rabbit', 'penguin', 'goose', 'hippo'], set: 'club', poop: 2, camera: 0, lyricSize: 0.6 }); await app.theatre.settle?.(20000);`, QUIET = `S.pooping.purse = -1e6; S.pooping.massT = -1e6;`;
const go = (n) => `{ const S = app.show.debug; for (let i = 0; i < ${n}; i++) { ${QUIET} app.step(1); if (i % 20 === 0) app.renderer.gl.finish(); } }`;
const who = `const S = app.show.debug, D = (id) => S.cast.find((a) => a.id === id), b = Math.floor(S.B) + 1;`;
const MOMENTS = [
  ['one poop', `${who} const a = D('rabbit'); S.pooping.pile(a, b + 3, { rank: 5 }); window.__x = () => a.x;`, 190],
  ['a squirt', `${who} for (const id of ['rabbit', 'goose', 'hippo']) S.pooping.spray(D(id), 0, { at: b, rounds: 1, rank: 5 }); window.__x = () => D('hippo').x;`, 88],
  ['a squirt, landed', `const S = app.show.debug; window.__x = () => S.cast.find((a) => a.id === 'hippo').x;`, 70],
  ['a big flood', `${who} for (const id of ['rabbit', 'hippo', 'goose']) S.pooping.flood(D(id), b, { rank: 5 }); window.__x = () => D('rabbit').x;`, 200],
  ['the flood, settled', `const S = app.show.debug; window.__x = () => S.cast.find((a) => a.id === 'rabbit').x;`, 420],
  ['after the mop', `app.show.cue('mop'); window.__x = () => app.show.W * 0.42;`, 260],
];
async function film(mode, each) {
  const b = await open({ prefix: 'pf-pooraoke-', base: SITE });
  try {
    await b.size(W, H); console.log(mode, 'loaded', await b.go(`&fake&manual&bare${old(mode)}`)); if (!await b.run('return !!app.show.debug')) throw new Error('the show did not load: ' + b.errors.slice(0, 6).join(' | ')); await b.run(SET + 'return 1'); await b.run(go(600) + 'return 1');
    for (let i = 0; i < MOMENTS.length; i++) {
      const [name, code, n] = MOMENTS[i]; await b.run(`{ ${code} } ${go(n)} return 1`);
      const p = JSON.parse(await b.run(`const c = app.show.cam, r = document.getElementById('gl').getBoundingClientRect(), k = r.width / app.show.W * c.zoom; return JSON.stringify([r.left + r.width / 2 + (__x() - c.x) * k, r.top + r.height / 2 + (app.show.debug.gooY - c.y) * k])`));
      await each(b, i, name, { x: Math.max(0, Math.min(W - 480, p[0] - 240)), y: Math.max(0, Math.min(H - 270, p[1] - 200)), width: 480, height: 270, scale: 2 });
    }
    console.log(mode, 'errors', b.errors.slice(0, 6));
  } finally { await b.close(); }
}
const jpg = async (b, clip) => 'data:image/jpeg;base64,' + (await b.send('Page.captureScreenshot', { format: 'jpeg', quality: 92, ...(clip ? { clip } : {}) })).data;
if (what === 'time') {
  const [w, h] = (process.argv[3] || '1920x1080').split('x').map(Number), rounds = +process.argv[4] || 3;
  for (const page of ['', 'stage.html']) {
    // what the poop alone costs, in one page and on a stopped frame, so that a busy machine does not hide it: the frame with all of it against the frame without, in turn, the quickest of 14 tries of 12 frames each
    const COST = `const S = app.show.debug, r = app.renderer, sh = app.show, none = Object.create(sh, { fluids: { value: [] }, clods: { value: null } }), best = [1e9, 1e9, 1e9]; const go = (k, f) => { r.gl.finish(); const t = performance.now(); for (let i = 0; i < 12; i++) { f(); r.gl.finish(); } best[k] = Math.min(best[k], (performance.now() - t) / 12); }; for (let n = 0; n < 14; n++) { go(0, () => { for (const p of S.goo.pools) p.dirty = true; S.goo.draw(S.cast, true); r.draw(sh, 9, 0); }); go(1, () => r.draw(none, 9, 0)); } return JSON.stringify({ all: +best[0].toFixed(2), none: +best[1].toFixed(2), pools: S.goo.pools.length })`;
    const got = { old: [], new: [] };
    for (let r = 0; r < rounds; r++) for (const mode of r % 2 ? ['new', 'old'] : ['old', 'new']) {
      const b = await open({ prefix: 'pf-pooraoke-', base: SITE + page });
      try {
        await b.size(w, h); await b.go(`&fake&manual${page ? '' : '&bare'}${old(mode)}`); await b.run(SET + 'return 1'); await b.run(go(300) + 'return 1'); const row = {};
        const bench = `const S = app.show.debug, l = []; let show = 0; for (let i = 0; i < 150; i++) { ${QUIET} const t = performance.now(); app.step(1); app.renderer.gl.finish(); l.push(performance.now() - t); } l.sort((a, b) => a - b); return JSON.stringify({ mid: +l[75].toFixed(2), p95: +l[142].toFixed(2), show: +app.theatre.stats.stepMs.toFixed(2), px: document.getElementById('gl').width })`;
        row.dry = JSON.parse(await b.run(bench));
        await b.run(`{ ${who} for (const a of S.dancers) S.pooping.flood(a, b, { rank: 5 }); } ${go(130)} return 1`); row.flood = JSON.parse(await b.run(bench)); row.cost = JSON.parse(await b.run(COST)); got[mode].push(row);
      } finally { await b.close(); }
    }
    const best = (m, k, q) => Math.min(...got[m].map((r) => r[k][q])); for (const m of ['old', 'new']) console.log((page || 'control page').padEnd(13), m, `${got[m][0].flood.px} px wide | dry floor ${best(m, 'dry', 'mid')} ms | full flood: middle ${best(m, 'flood', 'mid')} ms, 95th ${best(m, 'flood', 'p95')} ms, of it the show ${best(m, 'flood', 'show')} ms | the poop alone ${Math.min(...got[m].map((r) => r.cost.all - r.cost.none)).toFixed(2)} ms of ${Math.min(...got[m].map((r) => r.cost.all))} | all runs ${got[m].map((r) => r.flood.mid).join(' ')}`);
  }
} else if (what === 'both') {
  const cells = { old: [], new: [] }; for (const m of ['old', 'new']) await film(m, async (b, i, name, clip) => { cells[m].push([name, await jpg(b), await jpg(b, clip)]); });
  const b = await open({ prefix: 'pf-pooraoke-', base: SITE }); try {
    for (const [k, file] of [[1, 'poop-before-after'], [2, 'poop-before-after-close']]) {
      const pick = [0, 1, 3, 5], w = 860, h = Math.round(w * 9 / 16); await b.size(w * 2, h * 4); await b.send('Page.navigate', { url: 'about:blank' }); await b.until(`document.body`);
      for (const i of pick) for (const m of ['old', 'new']) { const [name, ...pics] = cells[m][i]; await b.run(`document.body.style.cssText = 'margin:0;display:flex;flex-wrap:wrap;background:#000'; const d = document.createElement('div'); d.style.cssText = 'position:relative;width:${w}px;height:${h}px'; const im = new Image(); im.src = ${JSON.stringify(pics[k - 1])}; im.style.cssText = 'width:100%;height:100%'; const s = document.createElement('b'); s.textContent = ${JSON.stringify((m === 'old' ? 'before: ' : 'after: ') + name)}; s.style.cssText = 'position:absolute;left:8px;top:8px;font:600 20px system-ui;color:#fff;background:#000a;padding:3px 9px;border-radius:6px'; d.append(im, s); document.body.append(d); await im.decode(); return 1`); }
      await b.shot(join(shots, file + '.jpg'));
    }
  } finally { await b.close(); }
} else {
  const out = process.argv[3] || shots; mkdirSync(out, { recursive: true });
  await film(what, async (b, i, name, clip) => { await b.shot(join(out, `${what}-${i}.jpg`)); await b.shot(join(out, `${what}-${i}-close.jpg`), clip); });
}
