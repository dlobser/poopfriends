// node pooraoke/dev/lyrics-look.mjs [bench] : pictures of the words and the cards (dev/shots/lyrics-*.jpg), and what drawing them costs
import { open, sleep } from './browser.mjs';
const b = await open({ prefix: 'lyrics-' }), shots = new URL('./shots/', import.meta.url).pathname.slice(1);
const view = (o) => b.run(`view.set(${JSON.stringify(o)})`);
try {
  await b.size(1500, 560); await b.send('Page.navigate', { url: 'http://127.0.0.1:8377/pooraoke/dev/lyrics-view.html' }); if (!await b.until('window.view', 20000)) throw new Error('no page: ' + b.errors.join('\n'));
  if (process.argv[2] !== 'bench') {
    const one = async (name, o) => { await view({ song: 'lines', card: 'none', mix: 3, size: 1, pos: 0.06, ...o }); await sleep(500); await view({});      // (the coming line is pressed a little later)
      await b.shot(shots + `lyrics-${name}.jpg`, { x: 0, y: 40, width: 1500, height: 500, scale: 1 }); };
    await one('line', { t: 6.4 }); await one('long', { t: 16 }); await one('dots', { t: 34.6 }); await one('glide', { t: 8.58, mix: 0 });
    // every other shape of thing on one sheet each: languages, cdg, cards
    const grid = async (name, list, cols, w, h) => { await b.run(`document.getElementById('grid')?.remove(); const d = document.createElement('canvas'), L = view.createLyrics(), list = ${JSON.stringify(list)}, w = ${w}, h = ${h}, cols = ${cols}; d.id = 'grid'; d.style.cssText = 'position:fixed;left:0;top:0;z-index:9'; d.width = w * cols; d.height = h * Math.ceil(list.length / cols); document.body.append(d); const g = d.getContext('2d');
      for (const [i, o] of list.entries()) { const c = document.createElement('canvas'); const W = o.W || w, H = Math.round(W * h / w); c.width = W; c.height = H; const k = c.getContext('2d'), x = (i % cols) * w, y = Math.floor(i / cols) * h; const back = document.createElement('canvas'); back.width = w; back.height = h; view.ground(back.getContext('2d'), w, h, o.mix ?? i % 3); g.drawImage(back, x, y);
        if (o.song) { L.load(view.SONGS[o.song]); const go = () => { k.clearRect(0, 0, W, H); L.draw(k, W, H, o.t, { size: o.size || 1, pos: o.pos ?? 0.06 }); }; go(); await new Promise((r) => setTimeout(r, 400)); go(); } if (o.card) L.card(k, W, H, { ...view.CARDS[o.card], al: o.al ?? 1 }); g.imageSmoothingQuality = 'high'; g.drawImage(c, x, y, w, h); }`);
      await b.size(w * cols, h * Math.ceil(list.length / cols)); await b.shot(shots + `lyrics-${name}.jpg`); };
    await grid('languages', [40.6, 44.8, 48.8, 52.6].map((t) => ({ song: 'lines', t })), 2, 720, 405);
    await grid('sizes', [{ W: 640 }, { W: 3840 }, { W: 1280, size: 1.6 }, { W: 1280, size: 0.6, pos: 1 }].map((o) => ({ song: 'lines', t: 10.4, mix: 0, ...o })), 2, 720, 405);
    await grid('cdg', [{ t: 4.6, mix: 0 }, { t: 6.6, mix: 1 }, { t: 15, mix: 2, W: 1920 }, { t: 15, mix: 0, W: 640 }].map((o) => ({ song: 'cdg', ...o })), 2, 720, 405);
    await grid('cards', ['title', 'long', 'score', 'top', 'idle', 'queue', 'next', 'jukebox', 'lost', 'paused'].map((card, i) => ({ card, mix: i % 2 })), 3, 560, 315);
    await grid('cards-upright', ['title', 'long', 'score', 'queue', 'next', 'paused'].map((card, i) => ({ card, mix: i % 2 })), 6, 270, 480);
  }
  // cost, with every picture ready (they are pressed in a worker): "script" is the time inside draw; "whole" is 300 clears and draws and then one pixel read back, so the drawing itself is in it
  for (const [song, W, H, at] of [['lines', 1920, 1080, 16], ['words', 1920, 1080, 2.5], ['cdg', 1920, 1080, 3], ['lines', 3840, 2160, 16]]) console.log(song, W + 'x' + H, JSON.stringify(await b.run(`const c = document.createElement('canvas'); c.width = ${W}; c.height = ${H}; const g = c.getContext('2d'), L = view.createLyrics(), o = { size: 1, pos: 0.06 }; L.load(view.SONGS.${song}); const wait = (ms) => new Promise((r) => setTimeout(r, ms));
    for (let i = 0; i < 8; i++) { L.draw(g, ${W}, ${H}, ${at}, o); await wait(100); } const s = [], t0 = performance.now(); for (let i = 0; i < 300; i++) { g.clearRect(0, 0, ${W}, ${H}); const a = performance.now(); L.draw(g, ${W}, ${H}, ${at} + i / 200, o); s.push(performance.now() - a); } g.getImageData(5, 5, 1, 1); const whole = (performance.now() - t0) / 300; s.sort((a, b) => a - b); return { script: +(s.reduce((a, b) => a + b) / 300).toFixed(3), p99: +s[297].toFixed(2), worst: +s[299].toFixed(1), whole: +whole.toFixed(3) };`)));
  if (b.errors.length) console.log('ERRORS', b.errors);
} finally { await b.close(); }
