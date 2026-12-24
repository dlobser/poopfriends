// The little picture-only sheet for sending music out: what goes (the bar that loops, the part or the song),
// for sound which kind of file, how many times round, and one big "go". js/chain/shelf.js opens it from the
// chest and imports this file then, not before.
//
//   openSheet(app, 'sound' | 'film', { from, onFilm }) -> { close }
//      from     the button it was opened with (gets the focus back)
//      onFilm   called when a film is about to start: get out of the way
//
//   note              MP3 (js/export/mp3.js): the loops, then the last echo dies away. For sending.
//   note in arrows    WAV (js/export/wav.js): exactly the loops and seamless, for going round in another app
//   1, 2, 4, 8 rings  how many times round. One that would be longer than MAX_SECONDS is dim and says no.
//   go                the sheet turns into a bar that fills, with a cross to stop it. Then the file is
//                     downloaded; on a phone that can share files a big "send" button waits for a new tap
//                     (making the file took too long for the browser to still count the first one).

import { fillBtn, kick, setInert } from '../ui/dom.js';
import { paintTile, tuneDisc } from '../chain/songs.js';
import { shareOrDownload } from '../io/index.js';
import { encodeMp3 } from './mp3.js';
import { encodeWavGently } from './wav.js';
import { film } from './video.js';

export const LOOPS = [1, 2, 4, 8];
export const MAX_SECONDS = 600;
const last = { format: 'mp3', loops: 1 };             // as it was chosen last time
let open = null;

export function openSheet(app, what, { from = null, onFilm = null } = {}) {
  open?.close();
  const { art, audio, els } = app, sound = what === 'sound';
  let info = audio.mixInfo(), format = last.format, loops = last.loops, job = null, file = null, closed = false;

  const veil = document.createElement('div');
  veil.className = 'cveil xveil';
  const btn = (cls, label, c, r = '0deg') => `<button class="btn ${cls}" aria-label="${label}" style="--c:var(--${c});--r:${r}"></button>`;
  veil.innerHTML = `<div class="cpop xpop" role="dialog" aria-modal="true" aria-label="${sound ? 'Send this music out as a sound file' : 'Record a film of this music'}"><div class="bg wob"></div>` +
    `<div class="xtop"><span class="xwhat" role="img"></span>${btn('xclose', 'Close', 'paper', '2deg')}</div>` +
    '<div class="xpick">' +
    (sound ? `<div class="xrow xkinds" role="radiogroup" aria-label="Kind of sound file">${btn('xkind', 'An MP3, for sending to somebody', 'paper', '-2deg')}${btn('xkind', 'A WAV that goes round and round without a gap', 'paper', '2deg')}</div>` : '') +
    `<div class="xrow xloops" role="radiogroup" aria-label="How many times round">${LOOPS.map((n) => btn('xloop', n === 1 ? 'Once round' : `${n} times round`, 'paper', n % 4 ? '-1deg' : '1deg')).join('')}</div>` +
    `<div class="xrow">${btn('xgo', sound ? 'Make the sound file' : 'Start recording the film', 'mint')}</div></div>` +
    `<div class="xwork" hidden><span class="xbar" role="progressbar" aria-label="Making the file" aria-valuemin="0" aria-valuemax="100"><i></i></span>${btn('xstop', 'Stop making it', 'pink')}</div>` +
    `<div class="xready" hidden>${btn('xsend', 'The file is ready. Send it', 'mint')}</div>` +
    '<div class="xdone" hidden role="status"></div></div>';
  const pop = veil.firstChild, $ = (s) => pop.querySelector(s), $$ = (s) => [...pop.querySelectorAll(s)];
  const kinds = $$('.xkind'), rings = $$('.xloop'), go = $('.xgo');
  fillBtn(art, $('.xclose'), 'cross');
  fillBtn(art, $('.xstop'), 'cross');
  fillBtn(art, go, sound ? 'sendOut' : 'recordDot');
  fillBtn(art, $('.xsend'), 'sendOut');
  kinds.forEach((b, i) => { b.dataset.format = ['mp3', 'wav'][i]; fillBtn(art, b, ['soundOut', 'soundLoop'][i]); });
  rings.forEach((b, i) => {
    b.dataset.loops = LOOPS[i];
    b.innerHTML = `<span class="face"><span class="xrings">${art.iconSVG('loopRing').repeat(LOOPS[i])}</span></span>`;
  });
  for (const b of [...kinds, ...rings]) b.setAttribute('role', 'radio');

  // ---------- what goes ----------
  function paintWhat() {
    const box = $('.xwhat'), p = app.store.get(), song = info?.kind === 'song';
    box.replaceChildren();
    if (song) box.append(tuneDisc(app, app.model.currentChain(p), 'span'));
    else {
      const tile = document.createElement('span');
      tile.className = 'stile big';
      tile.innerHTML = '<span class="em"></span><span class="dots"></span>';
      paintTile(app, tile, app.model.currentSong(p));
      box.append(tile);
      if (info?.kind === 'bar') box.insertAdjacentHTML('beforeend', `<span class="xbarmark">${art.iconSVG('soundBar')}</span>`);
    }
    box.dataset.kind = info?.kind ?? '';
    box.setAttribute('aria-label', { bar: 'One bar', song: 'The song', part: 'The part' }[info?.kind] ?? 'Nothing');
  }
  const tooLong = (n) => !!info && info.seconds * n > MAX_SECONDS;
  function paint() {
    for (const b of kinds) { const on = b.dataset.format === format; b.classList.toggle('on', on); b.setAttribute('aria-checked', String(on)); }
    for (const b of rings) {
      const n = +b.dataset.loops, on = n === loops;
      b.classList.toggle('on', on);
      b.classList.toggle('full', tooLong(n));
      b.setAttribute('aria-checked', String(on));
      b.setAttribute('aria-disabled', String(tooLong(n)));
    }
    go.classList.toggle('full', !info?.notes || tooLong(loops));
  }
  // pick | work | ready | done | bad
  function show(state) {
    pop.dataset.state = state;
    $('.xpick').hidden = state !== 'pick';
    $('.xwork').hidden = state !== 'work';
    $('.xready').hidden = state !== 'ready';
    const done = $('.xdone');
    done.hidden = state !== 'done' && state !== 'bad';
    if (!done.hidden) {
      done.innerHTML = art.iconSVG(state === 'done' ? 'check' : 'cross');
      done.setAttribute('aria-label', state === 'done' ? 'The file is saved' : 'That did not work');
    }
  }
  function progress(x) {
    $('.xbar i').style.width = `${Math.round(x * 100)}%`;
    $('.xbar').setAttribute('aria-valuenow', String(Math.round(x * 100)));
  }

  // ---------- making it ----------
  async function make() {
    info = audio.mixInfo();
    paint();
    if (!info?.notes || tooLong(loops)) { kick(go, 'no', 350); return; }
    last.loops = loops;
    if (!sound) {
      close();
      onFilm?.();
      film(app, { loops, onEnd: (out) => handOver(app, out) });
      return;
    }
    last.format = format;
    const stop = job = new AbortController(), { signal } = stop;
    progress(0);
    show('work');
    $('.xstop').focus({ preventScroll: true });
    try {
      // is the MP3 maker there at all? Better to know before the music is made for it.
      if (format === 'mp3') {
        try { await encodeMp3({ channels: [new Float32Array(1152)], sampleRate: 44100, signal }); }
        catch (err) { if (signal.aborted) throw err; format = 'wav'; paint(); }
      }
      pop.dataset.format = format;
      const wav = format === 'wav', share = wav ? 0.85 : 0.5;
      const mix = await audio.renderMix({ loops, seamless: wav, signal, onProgress: (x) => progress(x * share) });
      const rest = { channels: mix.channels, sampleRate: mix.sampleRate, signal, onProgress: (x) => progress(share + x * (1 - share)) };
      const blob = wav ? await encodeWavGently(rest) : await encodeMp3({ ...rest, giveUp: true });
      if (signal.aborted || closed) return;
      take({ blob, name: `scraggle-band-${mix.kind}${wav ? '-loop' : ''}.${format}` });
    } catch (err) {
      if (closed) return;
      if (signal.aborted) { show('pick'); go.focus({ preventScroll: true }); return; }
      console.warn('The sound file could not be made:', err);
      bad();
    } finally { if (job === stop) job = null; }
  }

  function bad() { show('bad'); setTimeout(() => { if (!closed) { show('pick'); paint(); } }, 1800); }
  // A finished file: out it goes, or it waits for a tap where a share sheet will want one.
  function take(f) {
    file = f;
    if (willShare(f)) { show('ready'); $('.xsend').focus({ preventScroll: true }); } else send();
  }
  async function send() {
    const via = await shareOrDownload(file.blob, file.name);
    pop.dataset.via = via;
    if (closed || via === 'cancel') return;                    // the share sheet was closed: the file still waits here
    if (via === 'none') { bad(); return; }
    show('done');
    setTimeout(close, 1300);
  }

  // ---------- open and close ----------
  const onKey = (e) => {
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(); return; }
    const group = e.target.closest?.('[role=radiogroup]'), dir = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
    if (group && dir) {
      e.preventDefault(); e.stopPropagation();
      const all = [...group.children], next = all[(all.indexOf(e.target.closest('button')) + dir + all.length) % all.length];
      next.focus(); next.click();
    }
  };
  function close() {
    if (closed) return;
    closed = true;
    job?.abort();
    file = null;
    removeEventListener('keydown', onKey, true);
    veil.remove();
    for (const el of under) setInert(el, false);
    if (open === me) open = null;
    if (from?.isConnected) from.focus({ preventScroll: true });
  }
  pop.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.classList.contains('xkind')) { format = b.dataset.format; paint(); }
    else if (b.classList.contains('xloop')) { if (tooLong(+b.dataset.loops)) kick(b, 'no', 350); else { loops = +b.dataset.loops; paint(); } }
    else if (b === go) make();
    else if (b.classList.contains('xstop')) job?.abort();
    else if (b.classList.contains('xsend')) send();
    else if (b.classList.contains('xclose')) close();
  });
  veil.addEventListener('click', (e) => { if (e.target === veil && !job && !file) close(); });     // (a stray tap does not throw a finished file away)
  addEventListener('keydown', onKey, true);

  const under = [...els.overlay.children];
  for (const el of under) setInert(el, true);
  while (loops > 1 && tooLong(loops)) loops /= 2;
  paintWhat();
  paint();
  show('pick');
  els.overlay.append(veil);
  go.focus({ preventScroll: true });
  const me = open = { close, take, bad };
  return me;
}

// Would the share sheet take this one? (shareOrDownload decides the same way.)
function willShare({ blob, name }) {
  try {
    return matchMedia('(pointer: coarse)').matches && typeof navigator.share === 'function' &&
      navigator.canShare?.({ files: [new File([blob], name, { type: blob.type })] }) === true;
  } catch { return false; }
}

// A film that is ready: the same sheet, with nothing left to choose.
function handOver(app, { blob, ext, kind, error }) {
  if (error) console.warn('The film could not be made:', error);
  if (!blob && !error) return;                                 // stopped before it began
  const sheet = openSheet(app, 'film');
  if (blob) sheet.take({ blob, name: `scraggle-band-${kind}.${ext}` }); else sheet.bad();
}
