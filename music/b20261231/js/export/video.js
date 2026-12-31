// A film of the band, recorded while it plays: the stage's canvas and the sound that goes to the speakers,
// into a MediaRecorder. Nothing is rendered frame by frame; a minute of film takes a minute.
//
//   const f = film(app, { loops, onEnd });     // call it from a tap (fullscreen needs one)
//   f.stop();                                  // enough: hand over what there is
//   onEnd({ blob, ext, kind, early, error })   // once, after the film has been left and everything released
//
// The app goes into music-video mode, plays what mixInfo() says from its start for `loops` times round and
// lets it ring out. A blinking mark lies over the picture, as an element of the page, so it is not in the film.
// The mark, Escape, the film's own exit button, the space bar and a page that is put away all end it early.

import { fillBtn } from '../ui/dom.js';

const FPS = 30, VIDEO_BITS = 6_000_000, AUDIO_BITS = 160_000;
const SETTLE_MS = 700;             // for fullscreen to arrive before the size of the picture is fixed
const LEAD_MS = 250;               // of quiet at the beginning, for the encoder to get going
const QUIET = 0.0015, QUIET_MS = 900, RING_MS = 9000;       // the ring-out is over: this quiet for this long, or at the latest

// Best first. Phones, computers and chat apps all play H.264 with AAC (level 4: up to 1280 x 800 and a bit);
// Safari makes nothing else, Firefox only WebM.
const TYPES = [
  'video/mp4;codecs=avc1.640028,mp4a.40.2', 'video/mp4;codecs=avc1.4d0028,mp4a.40.2', 'video/mp4;codecs=avc1.42E028,mp4a.40.2', 'video/mp4;codecs=avc1.42E01E,mp4a.40.2',
  'video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm', 'video/mp4',
];
export function filmTypes(Recorder = globalThis.MediaRecorder) {
  if (typeof Recorder?.isTypeSupported !== 'function') return [];
  return TYPES.filter((t) => { try { return Recorder.isTypeSupported(t); } catch { return false; } });
}

const wait = (ms) => new Promise((r) => setTimeout(r, ms));

export function film(app, { loops = 1, onEnd = null } = {}) {
  const { audio, bus, stage: { movie }, store } = app;
  const info = audio.mixInfo(), bar = audio.getLoop?.() ?? null, mode = info?.kind === 'song' ? 'chain' : 'song';
  let over = false, early = false, wake = null, recorder = null, sound = null, picture = null, hold = null, error = null, played = false;
  const chunks = [], offs = [];
  const enough = new Promise((r) => { wake = r; });
  const stop = () => { if (over) return; early = true; wake(); };

  const mark = document.createElement('button');
  mark.className = 'btn recmark';
  mark.setAttribute('aria-label', 'Recording the film. Tap to stop and keep it');
  mark.style.setProperty('--c', 'var(--paper)');
  fillBtn(app.art, mark, 'recordDot');
  mark.addEventListener('pointerdown', (e) => e.stopPropagation());
  mark.addEventListener('click', (e) => { e.stopPropagation(); stop(); });

  const hidden = () => { if (document.hidden) stop(); };
  document.addEventListener('visibilitychange', hidden);
  offs.push(() => document.removeEventListener('visibilitychange', hidden));
  offs.push(bus.on('movie', (e) => { if (!e.on) stop(); }));

  // (all in one go: it is still the tap)
  if (audio.isPlaying()) audio.stop();
  movie.enter({ play: false });
  if (bar) audio.setLoop(bar);                              // the sequencer lets go of its bar when a film starts
  app.els.stage.append(mark);

  const run = async () => {
    await Promise.race([Promise.all([wait(SETTLE_MS), audio.unlock()]), enough]);
    if (early) return;
    hold = app.stage.holdPicture();
    picture = hold.canvas.captureStream(FPS);
    sound = audio.capture();
    const tracks = [...picture.getVideoTracks(), ...(sound?.stream.getAudioTracks() ?? [])];
    let failed = null;
    for (const mimeType of filmTypes()) {
      try {
        recorder = new MediaRecorder(new MediaStream(tracks), { mimeType, videoBitsPerSecond: VIDEO_BITS, audioBitsPerSecond: AUDIO_BITS });
        recorder.ondataavailable = (e) => { if (e.data?.size) chunks.push(e.data); };
        const started = new Promise((res, rej) => { recorder.onstart = res; recorder.onerror = (e) => rej(e.error ?? new Error('the recorder failed')); });
        recorder.start(1000);
        started.catch(() => {});
        await Promise.race([started, wait(LEAD_MS), enough]);      // (Chrome says 'start' only with the first piece, seconds later)
        failed = null;
        break;
      } catch (err) { failed = err; recorder = null; }
    }
    if (failed || !recorder) throw failed ?? new Error('no recorder here');
    recorder.onerror = (e) => { error = e.error ?? new Error('the recorder failed'); stop(); };
    if (early) return;

    const done = new Promise((r) => { offs.push(bus.on('transport', (e) => { if (e.playing) played = true; else if (played) r(); })); });
    audio.play(mode, { loops });
    await Promise.race([done, enough]);
    if (early) return;
    // until the last echo has gone
    const ear = audio.analyser(), buf = new Float32Array(ear?.fftSize ?? 0), end = performance.now() + RING_MS;
    let loud = performance.now();
    while (ear && !early && performance.now() < end && performance.now() - loud < QUIET_MS) {
      ear.getFloatTimeDomainData(buf);
      let top = 0;
      for (const v of buf) top = Math.max(top, Math.abs(v));
      if (top > QUIET) loud = performance.now();
      await Promise.race([wait(50), enough]);
    }
  };

  const finish = async () => {
    try { await run(); } catch (err) { error = err; }
    over = true;
    for (const off of offs) { try { off?.(); } catch { /* gone */ } }
    if (recorder && recorder.state !== 'inactive') {
      const stopped = new Promise((r) => { recorder.onstop = r; });
      try { recorder.stop(); await Promise.race([stopped, wait(4000)]); } catch { /* it has what it has */ }
    }
    for (const t of picture?.getTracks() ?? []) t.stop();
    sound?.stop();
    hold?.release();
    if (audio.isPlaying()) audio.stop();
    mark.remove();
    movie.leave();
    const type = (recorder?.mimeType || chunks[0]?.type || '').split(';')[0] || 'video/webm';
    const blob = chunks.length ? new Blob(chunks, { type }) : null;
    onEnd?.({ blob, ext: type === 'video/mp4' ? 'mp4' : 'webm', kind: info?.kind ?? 'part', early, error: blob ? null : error });
  };
  finish();
  return { stop };
}
