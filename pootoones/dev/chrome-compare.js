// Compares the layout of /pootoones/ with /music/: every button, cell, sheet and row, locks shut and open, each pop-up.
// In a page of this server:  const m = await import('/pootoones/dev/chrome-compare.js'); await m.compare(390, 844)
// It opens and shuts padlocks in both apps (they remember that) and leaves both locked.
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const settle = (d) => { for (let k = 0; k < 3; k++) for (const a of d.getAnimations()) try { a.effect.getComputedTiming().iterations === Infinity ? a.cancel() : a.finish(); } catch { /* gone */ } };
const STEPS = [
  ['locked', async (q) => { if (!q('body').classList.contains('shelf-open')) q('#btnLock').click(); await wait(200); q('.lockall').click(); await wait(200); q('#btnLock').click(); }],
  ['open', async (q) => { q('#btnLock').click(); await wait(200); for (const g of q.all('.glock')) if (!g.classList.contains('open')) g.click(); }],
  ['picker', async (q) => q('.spot').click(), '.pick .ok,.pop .ok,.ok'],
  ['card', async (q) => q('.stk .twk').click(), '.tcard .ok'],
  ['mine', async (q) => q('.schest').click()],
  ['presents', async (q) => q('#dtab-demos').click()],
  ['send', async (q) => q('.lfsound').click(), '.xclose'],
  ['shut', async (q) => q('.dclose').click()],
  ['chain', async (q) => q('.sopen').click(), '.cdone'],
  ['studio', async (q) => q('#btnStudio').click(), '.sd-ok'],
  ['relocked', async (q) => { q('.lockall').click(); await wait(200); q('#btnLock').click(); }],
];
async function walk(url, w, h) {
  const f = document.createElement('iframe'); f.style.cssText = `position:fixed;left:0;top:0;border:0;width:${w}px;height:${h}px`; f.src = url; document.body.append(f);
  await new Promise((r) => { f.onload = r; }); await wait(3000);
  const d = f.contentDocument, q = (s) => d.querySelector(s), out = {}; q.all = (s) => [...d.querySelectorAll(s)];
  for (const [name, go, shut] of STEPS) {
    try { await go(q); await wait(900); settle(d); await wait(60); } catch (e) { out[name] = { err: e.message }; continue; }
    const seen = {};
    out[name] = q.all('body *').filter((e) => e.namespaceURI.endsWith('xhtml') && e.className && !/hd|poster|pic|stage-|bug/.test(e.className)).map((e) => {
      const r = e.getBoundingClientRect(), n = `${e.id}.${String(e.className).split(' ').slice(0, 2).join('.')}`; seen[n] = (seen[n] || 0) + 1; return [`${n}#${seen[n]}`, r.x, r.y, r.width, r.height];
    }).filter((r) => r[3] && r[4]);
    if (shut) { const b = q.all(shut).find((x) => x.getBoundingClientRect().width); b?.click(); await wait(500); }
  }
  f.remove(); return out;
}
export async function compare(w, h, tol = 1.5) {
  const a = await walk('/music/', w, h), b = await walk('/pootoones/', w, h), res = {};
  for (const [name] of STEPS) {
    if (a[name].err || b[name].err) { res[name] = [a[name].err, b[name].err]; continue; }
    const m = new Map(b[name].map((r) => [r[0], r])); let n = 0; const bad = [], miss = [];
    for (const r of a[name]) { const s = m.get(r[0]); if (!s) { miss.push(r[0]); continue; } n++; const e = [1, 2, 3, 4].map((i) => +(s[i] - r[i]).toFixed(1)); if (e.some((v) => Math.abs(v) > tol)) bad.push(`${r[0]} ${e}`); }
    res[name] = { n, bad: bad.length, first: bad.slice(0, 12), miss: miss.slice(0, 6) };
  }
  return res;
}
