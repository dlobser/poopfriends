// The help sheet in the real page: pictures wide and narrow, the ia-get part open, the helper's link answers, nothing runs off sideways.
import { open } from './browser.mjs';
const b = await open({ prefix: 'main-', hz: 60 }), sleep = (ms) => new Promise((r) => setTimeout(r, ms));
try {
  for (const [w, h, phone, name] of [[1280, 720, false, 'wide'], [360, 640, true, 'phone']]) {
    await b.size(w, h, phone); await b.go(phone ? '&tab=songs' : ''); await b.until(`window.app.songs.list.length >= 3`, 20000);
    await b.run(`document.querySelector('.po-ask4').click(); return 1`); await sleep(400); await b.shot(`dev/shots/main-help-${name}.jpg`);
    console.log(name, await b.run(`const d = document.querySelector('.po-help'), s = d.querySelector('.po-help-b'); d.querySelector('details').open = true; s.scrollTop = 1e6; await new Promise((r) => setTimeout(r, 200));
      const a = d.querySelector('a[download]'), r = await fetch(a.href), t = await r.text();
      return JSON.stringify({ open: d.open, sideways: s.scrollWidth > s.clientWidth + 1 || document.documentElement.scrollWidth > innerWidth + 1, scrolls: s.scrollHeight > s.clientHeight, inView: d.getBoundingClientRect().bottom <= innerHeight + 1, link: a.getAttribute('href'), status: r.status, crlf: t.includes('\\r\\n'), starts: t.slice(0, 9), links: [...d.querySelectorAll('a[href^=http]')].map((x) => x.hostname) })`));
    await b.shot(`dev/shots/main-help-${name}-more.jpg`);
  }
  console.log('errors', b.errors.slice(0, 4));
} finally { await b.close(); }
