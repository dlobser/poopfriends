// A look at the real control window with a made-up folder read by the real songs module: artists as folders, search, the help sheet.
import { open } from './browser.mjs';
const b = await open({ prefix: 'main-', hz: 60 }), sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const A = ['Aunt Mo', 'Big Trev', 'Captain Biscuit', 'The Wobblers', 'Salt & Vinegar', 'Doris Turnip', 'Uncle Gravy', 'Mabel Thunder', 'Nigel Spoons', 'The Damp Socks', 'Lord Crumpet', 'Wendy Foghorn', 'Sir Plunger', 'Granny Voltage'];
const T = ['Soggy Bicycle', 'Second-hand Moonboots', 'Plastic Lighthouse', 'Midnight Radiator', 'Tuesday in the Rain', 'Damp Towel', 'Golden Teapot', 'Backwards Ladder'];
try {
  await b.size(1280, 720); await b.go(''); await b.until(`window.app.songs.list.length >= 3`, 20000);
  console.log(await b.run(`const root = await navigator.storage.getDirectory(); for await (const k of root.keys()) await root.removeEntry(k, { recursive: true }); const top = await root.getDirectoryHandle('Party discs', { create: true });
    const put = async (dir, name) => { const f = await dir.getFileHandle(name, { create: true }), w = await f.createWritable(); await w.write('x'); await w.close(); };
    const A = ${JSON.stringify(A)}, T = ${JSON.stringify(T)}; let n = 0;
    for (let d = 0; d < 6; d++) { const disc = await top.getDirectoryHandle('Disc ' + (d + 1), { create: true }); for (let i = 0; i < 18; i++) { const a = A[(d * 5 + i * 3) % A.length], t = T[(d + i) % T.length] + (i > 7 ? ' ' + (d + 2) : ''), flip = d % 2 ? a.split(' ').reverse().join(', ') : a, base = (d % 2 ? 'PD10' + d + '-' + String(i + 1).padStart(2, '0') + ' - ' : '') + flip + ' - ' + t; await put(disc, base + '.mp3'); await put(disc, base + '.cdg'); n++; } }
    window.showDirectoryPicker = async () => top; const v = await window.app.songs.addFolder(); return JSON.stringify({ wrote: n, count: v.count, artists: window.app.songs.artists(v.id).length })`));
  await sleep(800); await b.shot('dev/shots/main-look-folders.jpg');
  const row = await b.run(`const el = [...document.querySelectorAll('button, [role=button]')].find((e) => /Big Trev/.test(e.textContent) && e.textContent.length < 40); if (!el) return 'no artist row'; el.click(); return el.textContent.trim().slice(0, 30)`);
  console.log('opened', row); await sleep(500); await b.shot('dev/shots/main-look-artist.jpg');
  console.log('search', await b.run(`const i = document.querySelector('input[type=search], input[type=text], input:not([type])'); i.focus(); i.value = 'turnip'; i.dispatchEvent(new Event('input', { bubbles: true })); await new Promise((r) => setTimeout(r, 500)); return JSON.stringify({ hits: window.app.songs.search('turnip').length, shown: [...document.querySelectorAll('*')].filter((e) => e.children.length === 0 && /found/.test(e.textContent)).map((e) => e.textContent.trim()).slice(0, 2) })`));
  await b.shot('dev/shots/main-look-search.jpg');
  console.log('help', await b.run(`const i = document.querySelector('input[type=search], input[type=text], input:not([type])'); i.value = ''; i.dispatchEvent(new Event('input', { bubbles: true })); const q = [...document.querySelectorAll('button')].find((e) => /karaoke songs come from|help|\\?/i.test((e.getAttribute('aria-label') || '') + (e.title || '') + e.textContent.trim()) && e.textContent.trim().length < 3 || /come from/i.test(e.getAttribute('aria-label') || '')); if (!q) return 'no ? button'; q.click(); await new Promise((r) => setTimeout(r, 400)); return document.body.innerText.includes('Where do karaoke songs come from?')`));
  await b.shot('dev/shots/main-look-help.jpg');
  await b.size(390, 844, true); await sleep(600); await b.shot('dev/shots/main-look-help-phone.jpg');
  console.log('errors', b.errors.slice(0, 5));
} finally { await b.close(); }
