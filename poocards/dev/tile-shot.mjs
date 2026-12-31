// Makes the main page's picture of Card Shop (menu/shots/cards.jpg, 480 x 360): three template cards fanned out on the table.
// node poocards/dev/tile-shot.mjs   (the dev server on 8377 must be running)
import { writeFileSync } from 'node:fs';
import { open } from './browser.mjs';

const b = await open({ tag: 'tile' });
try {
  await b.size(1280, 720);
  await b.go('?t=bday-wrong-end', 'window.app && app.picture && app.templates && app.studio');
  const url = await b.run(`
    const T = app.templates, make = T.fromTemplate || (T.templates && T.templates.fromTemplate);
    const W = 960, H = 720, cv = document.createElement('canvas'); cv.width = W; cv.height = H; const g = cv.getContext('2d');
    g.fillStyle = '#3f7f86'; g.fillRect(0, 0, W, H);
    g.fillStyle = 'rgba(20,50,60,.35)'; for (let y = 10, k = 0; y < H; y += 12, k++) for (let x = 10 + (k % 2) * 12; x < W; x += 24) { g.beginPath(); g.arc(x, y, 2.2, 0, 7); g.fill(); }
    const put = async (id, x, y, h, deg) => { const card = make(id, 'half-letter'), w = Math.round(h * 5.5 / 8.5), c = await app.picture.render(card, 'front', w * 2, h * 2);
      g.save(); g.translate(x, y); g.rotate(deg * Math.PI / 180); g.shadowColor = 'rgba(10,25,35,.55)'; g.shadowBlur = 26; g.shadowOffsetY = 12; g.fillStyle = '#fff'; g.fillRect(-w / 2, -h / 2, w, h); g.shadowColor = 'transparent'; g.drawImage(c, -w / 2, -h / 2, w, h); g.restore(); };
    await put('thanks-a-load', 215, 385, 520, -11);
    await put('love-toilet-and-roll', 745, 385, 520, 11);
    await put('bday-wrong-end', 480, 365, 600, 0);
    const out = document.createElement('canvas'); out.width = 480; out.height = 360; const o = out.getContext('2d'); o.imageSmoothingQuality = 'high'; o.drawImage(cv, 0, 0, 480, 360);
    return out.toDataURL('image/jpeg', 0.9);`);
  writeFileSync(new URL('../../menu/shots/cards.jpg', import.meta.url), Buffer.from(url.split(',')[1], 'base64'));
  console.log('written', Math.round(url.length * 0.75 / 1024) + ' KB', 'errors:', b.errors.length ? b.errors.slice(0, 3) : 'none');
} finally { await b.close(); }
