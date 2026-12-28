// Runs in every page of the app before the page's own scripts (MainActivity puts it there). The website never sees it.
// It gives the pages what a browser has and a WebView has not: saving a file, sharing one, and silence after the app was away.
(() => {
  const native = window.PoopFriendsNative; if (!native || window.__shell) return; window.__shell = true;
  const CHUNK = 768 * 1024;                          // bytes handed over at a time

  // ---- files ----
  const blobs = new Map(), make = URL.createObjectURL, drop = URL.revokeObjectURL;      // address -> blob, so that a file can still be read when the page has dropped its address right after the click
  URL.createObjectURL = function (o) { const u = make.call(URL, o); if (o instanceof Blob) blobs.set(u, o); return u; };
  URL.revokeObjectURL = function (u) { blobs.delete(String(u)); drop.call(URL, u); };
  const base64 = blob => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result.slice(r.result.indexOf(',') + 1)); r.onerror = () => no(r.error); r.readAsDataURL(blob); });

  /** Hands a blob to the app, piece by piece. -> its number there */
  async function send(blob, name, forShare) {
    const id = native.begin(String(name || 'file'), blob.type || '', blob.size, forShare); if (!id) throw new Error('the app has no room for ' + name);
    try {
      for (let at = 0; at < blob.size; at += CHUNK) if (!native.chunk(id, await base64(blob.slice(at, at + CHUNK)))) throw new Error('the app could not write ' + name);
      if (!native.end(id)) throw new Error('the app could not finish ' + name);
    } catch (e) { native.cancel(id); throw e; }
    return id;
  }
  async function save(a) {
    const url = a.href, name = a.download || decodeURIComponent(new URL(url).protocol === 'data:' ? '' : new URL(url).pathname.split('/').pop()) || 'file';
    try { let b = blobs.get(url); if (!b) { const r = await fetch(url); if (!r.ok) throw new Error(url + ': ' + r.status); b = await r.blob(); } await send(b, name, false); }
    catch (e) { console.error('saving:', e); native.failed(name); }
  }
  const ours = a => a.hasAttribute('download') && a.href && (/^(blob|data):/.test(a.href) || new URL(a.href).origin === location.origin);
  const later = e => { if (!e.defaultPrevented) { e.preventDefault(); save(e.currentTarget); } };      // on the link itself, after the page's own listeners there
  addEventListener('click', e => { const a = e.composedPath().find(n => n instanceof HTMLAnchorElement); if (a && ours(a)) { a.removeEventListener('click', later); a.addEventListener('click', later, { once: true }); } }, true);
  const click = HTMLElement.prototype.click;
  HTMLAnchorElement.prototype.click = function () { if (!this.isConnected && ours(this)) { this.removeEventListener('click', later); this.addEventListener('click', later, { once: true }); } click.call(this); };      // a link that is on no page: its click passes nobody else

  // ---- sharing ----
  if (!navigator.share) {
    const waiting = new Map(); let calls = 0;
    const filesOf = d => d && d.files ? [...d.files] : [], can = d => { const f = filesOf(d); return !!d && f.every(x => x instanceof File) && (f.length > 0 || [d.title, d.text, d.url].some(x => x != null)); };
    const add = (name, value) => Object.defineProperty(Navigator.prototype, name, { value, writable: true, configurable: true });
    add('canShare', d => can(d));
    add('share', async d => {
      if (!can(d)) throw new TypeError('nothing to share');
      if (waiting.size) throw new DOMException('already sharing', 'InvalidStateError');
      const call = ++calls, done = new Promise((ok, no) => waiting.set(call, { ok, no })); done.catch(() => {});
      try { const ids = []; for (const f of filesOf(d)) ids.push(await send(f, f.name, true)); native.share(call, ids.join(','), String(d.title ?? ''), String(d.text ?? ''), d.url != null ? new URL(d.url, location.href).href : ''); }
      catch (e) { waiting.delete(call); throw new DOMException(e.message, 'DataError'); }
      return done;
    });
    window.__shellShared = (call, went) => { const w = waiting.get(call); if (!w) return; waiting.delete(call); went ? w.ok() : w.no(new DOMException('put away', 'AbortError')); };
  }

  // ---- sound: when the app has been away it stays quiet until the first touch or key ----
  const all = new Set(), wake = new Set(), Base = window.AudioContext, resume = Base && Base.prototype.resume; let held = false, players = [];
  const refs = () => { const l = []; for (const r of all) { const c = r.deref(); c && c.state !== 'closed' ? l.push(c) : all.delete(r); } return l; };
  if (Base) {
    const Own = class AudioContext extends Base { constructor(...a) { super(...a); all.add(new WeakRef(this)); if (held) { wake.add(this); super.suspend().catch(() => {}); } } };
    Own.prototype.resume = function () { if (!held) return resume.call(this); wake.add(this); return new Promise(ok => { const t = setInterval(() => { if (!held || this.state === 'closed') { clearInterval(t); ok(); } }, 100); }); };      // the page asks: it gets it at the first touch
    window.AudioContext = Own; if (window.webkitAudioContext) window.webkitAudioContext = Own;
  }
  const hold = () => {
    if (held) return; held = true; wake.clear();
    for (const c of refs()) if (c.state === 'running') { wake.add(c); c.suspend().catch(() => {}); }
    players = [...document.querySelectorAll('audio, video')].filter(m => !m.paused && !m.muted); for (const m of players) m.pause();
  };
  const free = e => {
    if (!held || document.hidden || !e.isTrusted) return; held = false;
    for (const c of wake) if (c.state !== 'closed') resume.call(c).catch(() => {}); wake.clear();
    for (const m of players) m.play().catch(() => {}); players = [];
  };
  window.__shellHold = hold;                          // the app calls this as it goes
  document.addEventListener('visibilitychange', () => { if (document.hidden) hold(); }, true);
  for (const t of ['pointerdown', 'pointerup', 'keydown']) addEventListener(t, free, true);
})();
