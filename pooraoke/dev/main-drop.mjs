// A real mp3+cdg pair dropped on the real page (read only; the pictures go where the caller says, not into the site; numbers only are printed).
//   node dev/main-drop.mjs <folder> <subfolder index> <picture folder> [seconds,comma]
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { open } from './browser.mjs';
const root = process.argv[2], k = +process.argv[3], out = process.argv[4], times = (process.argv[5] || '20,45,70').split(',').map(Number);
const subs = readdirSync(root, { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => e.name), dir = join(root, subs[k]), names = readdirSync(dir);
const low = new Map(names.map((n) => [n.toLowerCase(), n])), pairs = names.filter((n) => /\.cdg$/i.test(n) && low.has(n.toLowerCase().replace(/\.cdg$/, '.mp3')));
const cdgName = pairs[Math.floor(pairs.length / 2)], mp3Name = low.get(cdgName.toLowerCase().replace(/\.cdg$/, '.mp3'));
const b = await open({ prefix: 'main-', hz: 60 }), sleep = (ms) => new Promise((r) => setTimeout(r, ms));
try {
  await b.size(1280, 720); console.log('loaded', await b.go('&bare'));
  await b.run(`window.__f = {}; return 1`);
  for (const [key, file] of [['mp3', join(dir, mp3Name)], ['cdg', join(dir, cdgName)]]) {
    const s = readFileSync(file).toString('base64'); await b.run(`window.__f.${key} = []; return 1`);
    for (let i = 0; i < s.length; i += 1 << 20) await b.run(`window.__f.${key}.push(${JSON.stringify(s.slice(i, i + (1 << 20)))}); return 1`);
  }
  const added = await b.run(`const bytes = (parts) => { const s = atob(parts.join('')), u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); return u; };
    const dt = new DataTransfer(); dt.items.add(new File([bytes(window.__f.mp3)], ${JSON.stringify(mp3Name)}, { type: 'audio/mpeg' })); dt.items.add(new File([bytes(window.__f.cdg)], ${JSON.stringify(cdgName)}));
    const g = await window.app.songs.addFiles(dt); if (g && g.ready) await g.ready; const mine = window.app.songs.list.filter((s) => !s.builtin); window.__id = mine[0] && mine[0].id;
    return JSON.stringify({ group: !!g, songs: mine.length, kind: mine[0] && mine[0].kind, titleLength: mine[0] && mine[0].title.length, artistLength: mine[0] && (mine[0].artist || '').length })`);
  console.log('dropped', added);
  await b.run(`window.app.sing(window.__id, 'Tester'); return 1`); await b.until(`window.app.now.state === 'playing'`, 30000);
  const t0 = Date.now(); await b.until(`window.app.now.measured`, 60000).catch(() => console.log('not measured within a minute')); console.log('measured after', Date.now() - t0, 'ms');
  for (const t of times) { await b.run(`window.app.seek(${t}); return 1`); await sleep(2500);
    console.log(await b.run(`const a = window.app, N = a.theatre.now; return JSON.stringify({ t: +N.t.toFixed(1), dur: +a.now.duration.toFixed(0), bpm: +N.bpm.toFixed(1), beat: +N.beat.toFixed(0), e: +N.energy.toFixed(2), words: N.hasWords, singing: N.singing, mouth: +N.mouth.toFixed(2), figs: (a.theatre.show.figures || []).map((f) => f.pose).join(',') })`));
    await b.shot(join(out, `drop-${t}.jpg`)); }
  console.log('errors', b.errors.slice(0, 8).map((e) => String(e).slice(0, 200)));
} finally { await b.close(); }
