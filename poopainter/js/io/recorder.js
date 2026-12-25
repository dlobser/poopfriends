// Video: the two canvases drawn onto a third, plus the master sound, into a MediaRecorder.
import { makeCanvas, dropCanvas, coarse } from './images.js';
import { deliver, fileName } from './deliver.js';

const LIMIT_MS = 3 * 60 * 1000;
const MAX_LONG = 1920, MAX_SHORT = 1080;
// mp4 first: it plays everywhere, phones included. The level (2A = 4.2) allows 1080p at 60.
const TYPES = [
  'video/mp4;codecs=avc1.64002A,mp4a.40.2',
  'video/mp4;codecs=avc1.4D402A,mp4a.40.2',
  'video/mp4;codecs=avc1.42E02A,mp4a.40.2',
  'video/mp4;codecs=avc1,mp4a.40.2',
  'video/mp4',
  'video/webm;codecs=vp9,opus',
  'video/webm;codecs=vp8,opus',
  'video/webm',
];

export function createRecorder(app) {
  const { bus, store, els } = app;
  const toast = (text, kind) => bus.emit('toast', text, { kind });
  let cur = null; // the recording in progress

  function draw(r) {
    const { canvas: c, ctx } = r, g = els.gl;
    if (!g.width || !g.height) return;
    // the sheet may be swapped for another shape halfway: keep the video's size, fit the sheet inside
    const k = Math.min(c.width / g.width, c.height / g.height);
    const w = Math.round(g.width * k), h = Math.round(g.height * k);
    const x = (c.width - w) >> 1, y = (c.height - h) >> 1;
    ctx.fillStyle = '#f4efe6'; // video has no alpha, and see-through paper needs something behind it
    ctx.fillRect(x, y, w, h);
    ctx.drawImage(g, x, y, w, h);
    if (els.overlay.width && els.overlay.height) ctx.drawImage(els.overlay, x, y, w, h);
  }

  function begin() {
    const g = els.gl;
    if (typeof MediaRecorder !== 'function' || typeof g.captureStream !== 'function') {
      toast('This browser cannot film. Someone will have to describe it instead.', 'bad');
      return false;
    }
    const long = Math.max(g.width, g.height), short = Math.min(g.width, g.height);
    const k = Math.min(1, MAX_LONG / long, MAX_SHORT / short) * (coarse() ? 0.75 : 1);
    const even = (n) => Math.max(2, Math.round((n * k) / 2) * 2); // h264 wants even sides
    const canvas = makeCanvas(even(g.width), even(g.height));
    const r = { canvas, ctx: canvas.getContext('2d', { alpha: false }), rec: null, chunks: [], timer: 0, off: null, tracks: [], done: null, ext: '', type: '' };
    r.ctx.fillStyle = '#1d130c';
    r.ctx.fillRect(0, 0, canvas.width, canvas.height);

    const fps = coarse() ? 30 : 60;
    const stream = canvas.captureStream(fps);
    r.tracks = [...stream.getTracks()];
    try {
      if (!app.audio.stub) {
        app.audio.unlock();
        const sound = app.audio.stream();
        // clones: stopping ours at the end must not cut the app's own output
        for (const t of (sound && sound.getAudioTracks()) || []) { const own = t.clone(); stream.addTrack(own); r.tracks.push(own); }
      }
    } catch (err) { console.warn('[io] filming without sound:', err); }

    let ended;
    r.done = new Promise((ok) => { ended = ok; });
    const bits = Math.min(16e6, Math.max(3e6, canvas.width * canvas.height * fps * 0.11));
    for (const type of TYPES) {
      if (MediaRecorder.isTypeSupported && !MediaRecorder.isTypeSupported(type)) continue;
      try {
        const rec = new MediaRecorder(stream, { mimeType: type, videoBitsPerSecond: bits, audioBitsPerSecond: 160000 });
        rec.ondataavailable = (e) => { if (e.data && e.data.size) r.chunks.push(e.data); };
        rec.onerror = (e) => { console.error('[io] recorder', e.error || e); finish(r, 'error'); };
        rec.onstop = () => { ended(); finish(r, 'ended'); };
        rec.start(1000);
        r.rec = rec;
        r.type = type.split(';')[0];
        r.ext = r.type === 'video/mp4' ? 'mp4' : 'webm';
        break;
      } catch (err) { console.warn(`[io] ${type}:`, err); }
    }
    if (!r.rec) {
      for (const t of r.tracks) t.stop();
      dropCanvas(canvas);
      toast('The camera will not start. It has seen enough.', 'bad');
      return false;
    }
    cur = r;
    r.off = bus.on('frame', () => draw(r));
    r.timer = setTimeout(() => finish(r, 'limit'), LIMIT_MS);
    store.set('recording', true);
    toast('Rolling. Make a mess.', 'info');
    return true;
  }

  /** Runs once per recording, whoever ends it: the button, the clock, a hidden tab, or the browser. */
  async function finish(r, why) {
    if (cur !== r) return;
    cur = null;
    clearTimeout(r.timer);
    r.off();
    store.set('recording', false);
    if (why === 'limit') toast('Three minutes. That is plenty.', 'info');
    const make = r.done.then(() => {
      for (const t of r.tracks) t.stop();
      dropCanvas(r.canvas);
      const type = ((r.rec.mimeType || r.type).split(';')[0]) || r.type;
      const blob = new Blob(r.chunks, { type });
      r.chunks = [];
      if (!blob.size) throw new Error('empty recording');
      return blob;
    });
    try {
      if (r.rec.state !== 'inactive') r.rec.stop();
      const how = await deliver({ name: fileName(r.ext), type: r.type, what: 'Video', make });
      if (how === 'cancelled') toast('Fine. That video never happened.', 'info');
      else toast('Filmed. The evidence is in your files.', 'good');
    } catch (err) {
      console.error('[io] video', err);
      toast('Nothing came out. The video is empty.', 'bad');
    }
  }

  document.addEventListener('visibilitychange', () => { if (document.hidden && cur) finish(cur, 'hidden'); });

  return {
    toggle() { if (cur) { finish(cur, 'button'); return false; } return begin(); },
    get recording() { return !!cur; },
  };
}
