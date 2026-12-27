// The film as a file: the frame's canvas and everything that is heard, recorded while the film plays (CONTRACT.md section 8).
// The approach is that of the site's band tool (pootoones/js/export/video.js): canvas.captureStream() and the sound's MediaStream into
// one MediaRecorder, MP4 first. A minute of film takes a minute.
//
//   film.record({ onProgress(0..1, label) }) -> Promise<{ blob, ext, mime, seconds, width, height, fps, gap, late, sound }>
//   film.cancel()      the promise is rejected with an error whose name is 'AbortError'
//
// Picture and sound come from the same playback, and every sound is started by the stage's own events, so a dropped frame drops a frame
// and nothing else. If the machine cannot draw the full size at 30 frames a second the film is made 720 wide (measured before it starts,
// and watched all the way: if it falls behind it starts over, once). `late` says how many seconds the film ran behind the clock in the end;
// `fps` and `gap` (ms, the longest a picture stands) are read back from the finished file. If `late` is
// over half a second or so, or `fps` is under 24, the machine was too busy and it is worth making again. A page that is put away holds the recording until it is back.
import { mp4 } from './mp4.js';

const FPS = 30, AUDIO_BITS = 160_000;
const SETTLE_MS = 350;            // after the canvas has changed its size
const LEAD_MS = 300;              // of stillness while the encoder gets going
const TAIL_MS = 500, RING_MS = 3000, QUIET = 0.004, QUIET_MS = 300;       // after the end: at least TAIL, then until it is this quiet for this long, at the latest RING
const SLOW_MS = 1000 / 27;        // a frame that takes longer than this on average is too slow for 30 a second
const WATCH_MS = 2500, LAG = 0.8;  // slow for this long on end, or this many seconds behind the clock, and a full-size film starts over smaller (a film that lags is in slow motion)

// Best first. Phones, computers and chat apps all play H.264 with AAC (level 4.0 holds 1080 x 1920 at 30 a second); Safari makes nothing else, Firefox only WebM.
const TYPES = [
  'video/mp4;codecs=avc1.640028,mp4a.40.2', 'video/mp4;codecs=avc1.4d0028,mp4a.40.2', 'video/mp4;codecs=avc1.42E028,mp4a.40.2', 'video/mp4;codecs=avc1.64002A,mp4a.40.2', 'video/mp4;codecs=avc1.42E01F,mp4a.40.2',
  'video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm', 'video/mp4',
];
export function filmTypes(Recorder = globalThis.MediaRecorder) {
  if (typeof Recorder?.isTypeSupported !== 'function') return [];
  return TYPES.filter((t) => { try { return Recorder.isTypeSupported(t); } catch { return false; } });
}
const wait = (ms) => new Promise((r) => setTimeout(r, ms)), now = () => performance.now(), even = (v) => Math.max(2, Math.round(v / 2) * 2);
const stopped = () => Object.assign(new Error('The recording was stopped.'), { name: 'AbortError' });
/** 'The Incident!' -> 'the-incident' (letters of any alphabet stay) */
const fileName = (name, ext) => (String(name || '').normalize('NFC').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-+|-+$/g, '').slice(0, 60) || 'poop-friends-film') + '.' + ext;

export function createFilm(app, { settle = SETTLE_MS } = {}) {
  let run = null;

  const canvasOf = () => { const over = document.getElementById('overlay'), gl = document.getElementById('gl'); return app.renderer && app.renderer.isStandIn && over ? over : gl; };
  /** the time between pictures while `ms` go by: { mean, n } */
  async function pace(ms, me) { let n = 0, t0 = 0, t1 = 0, on = true; const tick = (t) => { if (!on) return; if (!t0) t0 = t; else n++; t1 = t; requestAnimationFrame(tick); }; requestAnimationFrame(tick); await Promise.race([wait(ms), me.end]); on = false; return { mean: n > 1 ? (t1 - t0) / n : 0, n }; }
  const sizeOf = (little) => { const F = app.catalog.FORMATS[app.format], [w, h] = F.px, k = little ? 720 / Math.min(w, h) : 1; return [even(w * k), even(h * k)]; };

  /** the room on screen is the script's (one never seen before takes a moment to bake) */
  const settled = (me) => Promise.race([typeof app.settled === 'function' ? Promise.resolve(app.settled()).catch(() => {}) : null, me.end]);

  async function attempt(me, little, tell) {
    const [W, H] = sizeOf(little); me.size = [W, H]; app.setCanvasSize(W, H); app.seek(0); await settled(me); await Promise.race([wait(settle), me.end]); if (me.over) throw stopped();
    const canvas = canvasOf(); if (!canvas || typeof canvas.captureStream !== 'function') throw new Error('This browser cannot film the picture. Try Chrome, Edge or Safari on a computer.');
    const picture = canvas.captureStream(FPS), sound = me.sound, chunks = []; let rec = null, failed = null, slow = false, mime = '';
    const off = []; const close = () => { for (const f of off.splice(0)) f(); for (const t of picture.getTracks()) t.stop(); };
    try {
      const tracks = [...picture.getVideoTracks(), ...(sound ? sound.getAudioTracks() : [])], bits = Math.round(W * H * FPS * .13);
      for (const type of filmTypes()) {
        try {
          rec = new MediaRecorder(new MediaStream(tracks), { mimeType: type, videoBitsPerSecond: bits, audioBitsPerSecond: AUDIO_BITS }); rec.ondataavailable = (e) => { if (e.data && e.data.size) chunks.push(e.data); };
          const bad = new Promise((_, no) => { rec.onerror = (e) => no(e.error || new Error('the recorder failed')); }); bad.catch(() => {}); rec.start(1000); await Promise.race([wait(LEAD_MS), bad, me.end]); mime = type; failed = null; break;
        } catch (e) { failed = e; rec = null; chunks.length = 0; }
      }
      if (!rec) throw new Error('The film recorder did not start' + (failed && failed.message ? ` (${failed.message}).` : '.'));
      if (me.over) throw stopped(); rec.onerror = (e) => { failed = e.error || new Error('the recorder failed'); };
      // a page put away draws nothing and is silent: the recording holds its breath with it
      let held = 0, hidAt = 0; const away = () => { if (document.hidden) hidAt ||= now(); else if (hidAt) { held += now() - hidAt; hidAt = 0; } try { if (document.hidden) { if (rec.state === 'recording') rec.pause(); } else if (rec.state === 'paused') rec.resume(); } catch { /* it is over */ } }; document.addEventListener('visibilitychange', away); off.push(() => document.removeEventListener('visibilitychange', away));

      let frames = 0, t0 = 0, mean = 0, spent = 0, prev = 0, on = true, slowSince = 0, late = 0; const lately = []; const count = (t) => { if (!on) return; if (prev && !document.hidden) { const d = t - prev; if (d < 3000) { frames++; spent += d; lately.push(d); if (lately.length > 30) lately.shift(); } } prev = t; requestAnimationFrame(count); }; off.push(() => { on = false; });
      const first = now(); app.play(0); t0 = slowSince = now(); requestAnimationFrame(count);
      const long = Math.max(.1, app.duration || 0), finished = () => (app.stage && app.stage.done) || app.time >= long - .05; let lastTime = -1, still = t0;
      while (!me.over && !failed) {
        await Promise.race([wait(60), me.end]); mean = frames ? spent / frames : 0; tell(Math.min(.97, app.time / long * .97), 'Filming');
        if (!app.playing) { if (finished()) break; throw stopped(); }              // somebody pressed pause, or changed the film
        if (document.hidden || app.time !== lastTime) { lastTime = app.time; still = now(); } else if (now() - still > 6000) throw new Error('The film stood still, so the recording was stopped.');
        const at = now(); if (!document.hidden) late = Math.max(0, (at - t0 - held) / 1000 - app.time); else slowSince = at; const pace = lately.length > 9 ? lately.reduce((a, b) => a + b) / lately.length : 0; if (pace <= SLOW_MS) slowSince = at;
        if (!little && !document.hidden && (at - slowSince > WATCH_MS || late > LAG)) { slow = true; break; }
      }
      if (me.over) throw stopped(); if (failed) throw new Error(`The film recorder gave up (${failed.message || failed}).`);
      if (!slow) { // let the last sound ring out over the last picture
        const end = now(); let loud = end; while (!me.over && now() - end < RING_MS) { const l = sound ? app.audio.stats.level || 0 : 0; if (l > QUIET) loud = now(); if (now() - end > TAIL_MS && now() - loud > QUIET_MS) break; await Promise.race([wait(50), me.end]); } if (me.over) throw stopped();
      }
      const gone = new Promise((r) => { rec.onstop = r; }), seconds = (now() - first - held + LEAD_MS) / 1000; if (rec.state !== 'inactive') { rec.stop(); await Promise.race([gone, wait(8000)]); }
      if (slow) return null; if (!chunks.length) throw new Error('The film came out empty.');
      const type = (rec.mimeType || mime || chunks[0].type || '').split(';')[0] || 'video/webm', blob = new Blob(chunks, { type }); if (blob.size < 1000) throw new Error('The film came out empty.');
      let fps = Math.min(FPS, +(1000 / Math.max(1, mean)).toFixed(1)), gap = 0; const mb = type.includes('mp4') ? await blob.arrayBuffer().then(mp4).catch(() => []) : [], pic = mb.find((t) => t.kind === 'vide');
      if (pic && pic.samples) { fps = +Math.min(FPS, pic.samples / seconds).toFixed(1); gap = Math.round(Math.max(pic.longestMs, (seconds - pic.seconds) * 1000 - 400)); }
      if (!little && pic && (fps < 24 || gap > 700)) return null;              // the encoder could not keep up with this size, whatever the page did
      return { blob, ext: type.includes('mp4') ? 'mp4' : 'webm', mime: type, codecs: rec.mimeType || mime, seconds: +seconds.toFixed(2), width: W, height: H, late: +late.toFixed(2), fps, gap, drawn: +(1000 / Math.max(1, mean)).toFixed(1), sound: !!sound };
    } finally { if (rec && rec.state !== 'inactive') { try { rec.stop(); } catch { /* it is over */ } } close(); }
  }

  /** can it be drawn at full size at thirty a second? Looked at in three places of the film, before it starts. */
  async function tooSlow(me) {
    app.setCanvasSize(...sizeOf(false)); await settled(me); let worst = 0; for (const k of [.3, .55, .8]) { app.seek((app.duration || 0) * k); await settled(me); await Promise.race([wait(60), me.end]); const p = await pace(260, me); if (me.over) return false; if (p.n > 2) worst = Math.max(worst, p.mean); } return worst > SLOW_MS;
  }

  async function record({ onProgress } = {}) {
    if (run) throw new Error('A film is being recorded already.'); const types = filmTypes(); if (!types.length) throw new Error('This browser cannot make a video file. Try a newer Chrome, Edge, Firefox or Safari.');
    if (document.hidden) throw new Error('The page has to be in view while the film is recorded.'); if (typeof app.play !== 'function' || !app.setCanvasSize) throw new Error('There is no film to record.');
    const me = run = { over: false, end: null, stop: null, sound: null, size: null }; me.end = new Promise((r) => { me.stop = () => { me.over = true; r(); }; }); let best = 0;
    const tell = (f, label) => { best = Math.max(f, 0); try { if (onProgress) onProgress(Math.min(1, best), label); } catch { /* theirs */ } };
    try {
      if (app.playing) app.pause(); tell(0, 'Getting ready'); const a = app.audio;
      if (a && !a.isStandIn) { try { a.unlock(); if (a.prepare) await Promise.race([a.prepare(app.program), me.end]); for (let i = 0; i < 20 && a.stats.context !== 'running' && !me.over; i++) await wait(50); if (a.stats.context === 'running') me.sound = a.stream(); if (me.sound && !me.sound.getAudioTracks().length) me.sound = null; } catch { me.sound = null; } }       // no sound: a silent film
      if (me.over) throw stopped(); const small = await tooSlow(me); if (me.over) throw stopped();
      let out = await attempt(me, small, tell); if (!out) { app.pause(); tell(0, 'Once more, a little smaller'); await wait(300); out = await attempt(me, true, tell); } tell(1, 'Done'); return out;
    } finally { run = null; try { if (app.playing) app.pause(); } catch { /* theirs */ } try { app.setCanvasSize(); } catch { /* theirs */ } }
  }

  return {
    record, cancel() { if (run) run.stop(); },
    get busy() { return !!run; }, get types() { return filmTypes(); },
    /** put it in the downloads */
    save(result, name = 'film') { if (!result || !result.blob) return false; const a = document.createElement('a'), url = URL.createObjectURL(result.blob); a.href = url; a.download = fileName(name, result.ext || 'mp4'); a.style.display = 'none'; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 60000); return true; },
    /** can this browser hand the file to another app? (for showing the button) */
    canShare(result) { try { return !!(navigator.canShare && result && result.blob && navigator.canShare({ files: [new File([result.blob], 'film.' + result.ext, { type: result.mime })] })); } catch { return false; } },
    /** the phone's own share sheet. Resolves true when it was sent, false when it cannot be or was put away; throws when the browser refused. Call it from a tap. */
    async share(result, name = 'film') { if (!this.canShare(result)) return false; const file = new File([result.blob], fileName(name, result.ext), { type: result.mime }); try { await navigator.share({ files: [file], title: String(name) }); return true; } catch (e) { if (e && e.name !== 'AbortError') throw e; return false; } },
  };
}
