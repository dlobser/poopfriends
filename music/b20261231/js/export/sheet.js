// The sheets for sending music out: what goes (the bar that loops, the part or the song), which kind of file,
// how many loops, then "Export" or "Start recording". js/chain/shelf.js opens them from the chest and imports
// this file then, not before. They are for grown-ups: together with the "Export and backup" panel of the chest
// (js/chain/files.js) the only place in the app with words (PLAN.md §1). Every string is in TEXT.
//
//   openSheet(app, 'sound' | 'film', { from, onFilm }) -> { close, take, bad }
//      from     the button it was opened with (gets the focus back)
//      onFilm   called when a film is about to start: get out of the way
//
//   MP3       js/export/mp3.js: the loops, then the last echo dies away. For sending.
//   WAV       js/export/wav.js: exactly the loops and seamless, for going round in another app
//   loops     a number that would be longer than MAX_SECONDS is not taken, and the sheet says why
//   states    (data-state) pick -> work -> ready (a file waits for a tap on Share or Save: only where the share
//             sheet takes files; making it took too long for the browser to still count the first tap)
//             or done (it was downloaded); bad says what went wrong and what can be done.

import { fillBtn, kick, setInert } from '../ui/dom.js';
import { paintTile, tuneDisc } from '../chain/songs.js';
import { shareOrDownload, downloadBlob } from '../io/index.js';
import { encodeMp3 } from './mp3.js';
import { encodeWavGently } from './wav.js';
import { film, filmTypes } from './video.js';

const loopsOf = (n) => (n === 1 ? '1 loop' : `${n} loops`);
export const TEXT = {
  title: { sound: 'Export audio', film: 'Export video' },
  bar: (n) => `bar ${n} of this part`,
  part: 'this part',
  song: (n) => `this song (${n === 1 ? '1 part' : `${n} parts`})`,
  oneLoop: (time) => `1 loop = ${time}`,
  close: 'Close',
  format: 'Format',
  kinds: { mp3: ['MP3', 'small file, good for sharing'], wav: ['WAV', 'full quality, loops seamlessly in other apps'] },
  loops: 'Loops',
  total: (time, size) => `Total ${time}, about ${size}`,
  live: (loops, time) => `The music video is recorded live, so it takes as long as the music. Recording ${loopsOf(loops)} takes about ${time}. Keep this tab open.`,
  filmFormat: (kind) => `Format: ${kind}`,
  go: { sound: 'Export', film: 'Start recording' },
  tooLong: (loops, time, limit) => `Too long: ${loopsOf(loops)} would be ${time}. The limit is ${limit}.`,
  empty: { bar: 'This bar has no notes yet, so there is nothing to export.', part: 'This part has no notes yet, so there is nothing to export.', song: 'This song has no notes yet, so there is nothing to export.' },
  rendering: 'Rendering…',
  encoding: 'Encoding…',
  cancel: 'Cancel',
  ready: (name, about) => `${name} is ready (${about}).`,
  saved: (name) => `Saved as ${name}`,
  shared: 'Shared.',
  early: 'Recording stopped early.',
  share: 'Share…',
  save: 'Save to device',
  again: { sound: 'Export again', film: 'Record again' },
  retry: 'Try again',
  noMp3: 'The MP3 encoder could not load. You can export a WAV file instead.',
  asWav: 'Export as WAV',
  failed: { sound: 'The audio file could not be made. Nothing was saved.', film: 'The video could not be recorded. Nothing was saved.' },
  notSaved: 'The file could not be saved on this device.',
};

export const LOOPS = [1, 2, 4, 8];
export const MAX_SECONDS = 600;
const MP3_BYTES = 20000;                              // a second (160 kbps)
const last = { format: 'mp3', loops: 1 };             // as it was chosen last time
let open = null;

export function clock(seconds) {
  const s = seconds > 0 ? Math.max(1, Math.round(seconds)) : 0;
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}
export function sizeText(bytes) {
  if (bytes < 995000) return `${Math.max(10, Math.round(bytes / 10000) * 10)} KB`;
  return `${bytes < 9.95e6 ? (bytes / 1e6).toFixed(1) : Math.round(bytes / 1e6)} MB`;
}

// About how long it rings on after the last loop: the last note, then the longest echo or room of an animal and
// that of the whole band. (The numbers are measured from finished files; js/audio/mix.js stops at -70 dB.)
function ringOut(p, info) {
  const level = (fx, key) => Math.max(0, Math.min(2, Math.round(fx?.[key] ?? 0)));
  const insts = new Map(p.instruments.map((i) => [i.id, i])), parts = p.songs.filter((s) => info.partIds.includes(s.id));
  const echo = Math.min(1.5, 90 / Math.min(...parts.map((s) => s.tempo)));       // an echo comes back after a step and a half
  const tail = (fx, echoes, rooms) => Math.max(echoes[level(fx, 'echo')] * echo, rooms[level(fx, 'reverb')]);
  let longest = 0;
  for (const s of parts) for (const n of s.steps.flatMap((x) => x.cells.flat())) longest = Math.max(longest, tail(n.fx ?? insts.get(n.inst)?.fx, [0, 2.8, 6.5], [0, 0.1, 1.5]));
  return 0.4 + longest + tail(p.masterFx, [0, 4.2, 10.6], [0, 0.2, 2.1]);
}

export function openSheet(app, what, { from = null, onFilm = null } = {}) {
  open?.close();
  const { art, audio, els } = app, sound = what === 'sound';
  let info = audio.mixInfo(), format = last.format, loops = last.loops, job = null, file = null, closed = false;

  const veil = document.createElement('div');
  veil.className = 'cveil xveil';
  const btn = (cls, text) => `<button class="abtn ${cls}" aria-label="${text}"><span>${text}</span></button>`;
  const radio = (cls, data, label, inside) => `<button class="abtn xopt ${cls}" role="radio" data-${data} aria-label="${label}"><i class="xdot"></i><span>${inside}</span></button>`;
  const group = (cls, name, inside) => `<div class="xgroup"><p class="xname" id="x-${cls}">${name}</p><div class="${cls}" role="radiogroup" aria-labelledby="x-${cls}">${inside}</div></div>`;
  veil.innerHTML = '<div class="cpop xpop adult" role="dialog" aria-modal="true" aria-labelledby="x-title"><div class="bg wob"></div>' +
    `<div class="xtop"><span class="xwhat" aria-hidden="true"></span><div class="xhead"><h2 id="x-title"></h2><p class="xlen"></p></div><button class="btn xclose" aria-label="${TEXT.close}" style="--c:var(--paper);--r:2deg"></button></div>` +
    '<div class="xpick">' +
    (sound ? group('xkinds', TEXT.format, Object.entries(TEXT.kinds).map(([k, [name, why]]) => radio('xkind', `format="${k}"`, `${name}: ${why}`, `<b>${name}:</b> ${why}`)).join('')) : '') +
    group('xloops', TEXT.loops, LOOPS.map((n) => radio('xloop', `loops="${n}"`, n, n)).join('')) +
    `<div class="xend"><div class="xsay"><p class="xtotal"></p>${sound ? '' : '<p class="xform"></p>'}</div>${btn('main xgo', TEXT.go[what])}</div></div>` +
    `<div class="xwork" hidden><p class="xphase"><span></span> <span class="xpct"></span></p><span class="xbar" role="progressbar" aria-label="${TEXT.go.sound}" aria-valuemin="0" aria-valuemax="100"><i></i></span>${btn('xstop', TEXT.cancel)}</div>` +
    '<div class="xresult" hidden><p class="xmsg"></p><div class="xacts"></div></div>' +
    '<p class="xlive" role="status" aria-live="polite"></p></div>';
  const pop = veil.firstChild, $ = (s) => pop.querySelector(s), $$ = (s) => [...pop.querySelectorAll(s)];
  const kinds = $$('.xkind'), rings = $$('.xloop'), go = $('.xgo');
  fillBtn(art, $('.xclose'), 'cross');
  const say = (text) => { const el = $('.xlive'); if (el.textContent !== text) el.textContent = text; };       // for a screen reader

  // ---------- what goes ----------
  function paintWhat() {
    const box = $('.xwhat'), p = app.store.get(), kind = info?.kind ?? 'part';
    if (kind === 'song') box.replaceChildren(tuneDisc(app, app.model.currentChain(p), 'span'));
    else {
      const tile = document.createElement('span');
      tile.className = 'stile big';
      tile.innerHTML = '<span class="em"></span><span class="dots"></span>';
      paintTile(app, tile, app.model.currentSong(p));
      box.replaceChildren(tile);
    }
    box.dataset.kind = info?.kind ?? '';
    const name = kind === 'bar' ? TEXT.bar(info.bar + 1) : kind === 'song' ? TEXT.song(new Set(info.partIds).size) : TEXT.part;
    $('h2').textContent = `${TEXT.title[what]}: ${name}`;
    $('.xlen').textContent = info ? TEXT.oneLoop(clock(info.seconds)) : '';
  }
  const tooLong = (n) => !!info && info.seconds * n > MAX_SECONDS;
  const longText = (n) => TEXT.tooLong(n, clock(info.seconds * n), clock(MAX_SECONDS));
  const wavRate = () => { const sr = audio.context()?.sampleRate; return sr === 48000 ? sr : 44100; };         // (as js/audio/mix.js picks it)
  // the line above the button: the length and size of what is chosen, or why it cannot be
  function line() {
    if (!info?.notes) return TEXT.empty[info?.kind ?? 'part'];
    if (tooLong(loops)) return longText(loops);
    const ring = ringOut(app.store.get(), info), wav = sound && format === 'wav', seconds = info.seconds * loops + (wav ? 0 : ring);
    return sound ? TEXT.total(clock(seconds), sizeText(wav ? 44 + seconds * wavRate() * 4 : seconds * MP3_BYTES)) : TEXT.live(loops, clock(seconds));
  }
  function paint(refused = '') {
    for (const [list, on] of [[kinds, (b) => b.dataset.format === format], [rings, (b) => +b.dataset.loops === loops]]) for (const b of list) {
      b.classList.toggle('on', on(b));
      b.setAttribute('aria-checked', String(on(b)));
      b.tabIndex = on(b) ? 0 : -1;
    }
    for (const b of rings) { b.classList.toggle('full', tooLong(+b.dataset.loops)); b.setAttribute('aria-disabled', String(tooLong(+b.dataset.loops))); }
    const no = !info?.notes || tooLong(loops);
    go.classList.toggle('full', no);
    go.setAttribute('aria-disabled', String(no));
    $('.xtotal').textContent = refused || line();
    $('.xtotal').classList.toggle('warn', !!refused || no);
    if (!sound) $('.xform').textContent = TEXT.filmFormat(filmTypes()[0]?.startsWith('video/mp4') ? 'MP4' : 'WebM');
  }
  // pick | work | ready | done | bad
  function show(state) {
    pop.dataset.state = state;
    $('.xpick').hidden = state !== 'pick';
    $('.xwork').hidden = state !== 'work';
    $('.xresult').hidden = !['ready', 'done', 'bad'].includes(state);
  }
  function pick() {
    file = null;
    info = audio.mixInfo();
    while (loops > 1 && tooLong(loops)) loops /= 2;
    paintWhat();
    paint();
    show('pick');
    say('');
    go.focus({ preventScroll: true });
  }
  // a sentence, and what can be done now: [label, what it does, more classes]. The first button gets the focus.
  function result(state, text, acts) {
    $('.xmsg').textContent = text;
    $('.xacts').innerHTML = acts.map(([label, , cls = '']) => btn(cls, label)).join('');
    [...$('.xacts').children].forEach((b, i) => b.addEventListener('click', acts[i][1]));
    show(state);
    say(text);
    $('.xacts').firstChild.focus({ preventScroll: true });
  }
  const phase = $('.xphase').firstChild;
  function progress(x, text) {
    const pct = `${Math.round(x * 100)}%`;
    if (phase.textContent !== text) phase.textContent = text;
    $('.xpct').textContent = pct;
    $('.xbar i').style.width = pct;
    $('.xbar').setAttribute('aria-valuenow', String(Math.round(x * 100)));
    say(`${text} ${Math.floor(x * 4) * 25}%`);                                      // (every quarter, not every percent)
  }

  // ---------- making it ----------
  async function make() {
    info = audio.mixInfo();
    paintWhat();
    paint();
    if (!info?.notes || tooLong(loops)) { kick(go, 'no', 350); say(line()); return; }
    last.loops = loops;
    if (!sound) {
      close();
      onFilm?.();
      film(app, { loops, onEnd: (out) => handOver(app, out) });
      return;
    }
    last.format = format;
    const stop = job = new AbortController(), { signal } = stop, wav = format === 'wav', share = wav ? 0.85 : 0.5;
    progress(0, TEXT.rendering);
    show('work');
    $('.xstop').focus({ preventScroll: true });
    try {
      // is the MP3 maker there at all? Better to know before the music is made for it.
      if (!wav) {
        try { await encodeMp3({ channels: [new Float32Array(1152)], sampleRate: 44100, signal }); }
        catch (err) {
          if (signal.aborted) throw err;
          if (closed) return;
          console.warn('No MP3 encoder:', err);
          result('bad', TEXT.noMp3, [[TEXT.asWav, () => { format = 'wav'; make(); }, 'main'], [TEXT.close, close]]);
          return;
        }
      }
      const mix = await audio.renderMix({ loops, seamless: wav, signal, onProgress: (x) => progress(x * share, TEXT.rendering) });
      const seconds = mix.channels[0].length / mix.sampleRate;                       // (giveUp empties the arrays)
      const rest = { channels: mix.channels, sampleRate: mix.sampleRate, signal, onProgress: (x) => progress(share + x * (1 - share), TEXT.encoding) };
      const blob = wav ? await encodeWavGently(rest) : await encodeMp3({ ...rest, giveUp: true });
      if (closed) return;
      if (signal.aborted) { pick(); return; }
      take({ blob, seconds, name: `scraggle-band-${mix.kind}${wav ? '-loop' : ''}.${format}` });
    } catch (err) {
      if (closed) return;
      if (signal.aborted) { pick(); return; }
      console.warn('The sound file could not be made:', err);
      bad();
    } finally { if (job === stop) job = null; }
  }

  const bad = (text = TEXT.failed[what]) => result('bad', text, [[TEXT.retry, pick, 'main'], [TEXT.close, close]]);
  // A finished file: out it goes, or it waits for a tap where a share sheet will want one.
  function take(f) {
    file = f;
    if (willShare(f)) offer('ready', TEXT.ready(f.name, [f.seconds && clock(f.seconds), sizeText(f.blob.size)].filter(Boolean).join(', ')));
    else out(shareOrDownload);
  }
  function offer(state, text) {
    const more = willShare(file) ? [[TEXT.share, () => out(shareOrDownload), 'main'], [TEXT.save, () => out(async (blob, name) => (downloadBlob(blob, name) ? 'download' : 'none'))]] : [];
    result(state, `${file.early ? `${TEXT.early} ` : ''}${text}`, [...more, [TEXT.again[what], pick], [TEXT.close, close]]);
  }
  async function out(send) {
    const f = file, via = await send(f.blob, f.name);
    if (closed || file !== f || via === 'cancel') return;                            // the share sheet was closed: the file still waits here
    pop.dataset.via = via;                                                           // for testers
    if (via === 'none') { bad(TEXT.notSaved); return; }
    offer('done', via === 'share' ? TEXT.shared : TEXT.saved(f.name));
  }

  // ---------- open and close ----------
  const onKey = (e) => {
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(); return; }
    const box = e.target.closest?.('[role=radiogroup]'), dir = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
    if (box && dir) {
      e.preventDefault(); e.stopPropagation();
      const all = [...box.children], next = all[(all.indexOf(e.target.closest('button')) + dir + all.length) % all.length];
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
    if (b.classList.contains('xkind')) { format = b.dataset.format; paint(); say(line()); }
    else if (b.classList.contains('xloop')) {
      const n = +b.dataset.loops;
      if (tooLong(n)) { kick(b, 'no', 350); paint(longText(n)); say(longText(n)); } else { loops = n; paint(); say(line()); }
    } else if (b === go) make();
    else if (b.classList.contains('xstop')) job?.abort();
    else if (b.classList.contains('xclose')) close();
  });
  veil.addEventListener('click', (e) => { if (e.target === veil && !job && pop.dataset.state !== 'ready') close(); });     // (a stray tap does not throw a finished file away)
  addEventListener('keydown', onKey, true);

  const under = [...els.overlay.children];
  for (const el of under) setInert(el, true);
  els.overlay.append(veil);
  const me = open = { close, take, bad };
  pick();
  return me;
}

// Would the share sheet take this one? (shareOrDownload decides the same way.)
function willShare({ blob, name }) {
  try {
    return matchMedia('(pointer: coarse)').matches && typeof navigator.share === 'function' &&
      navigator.canShare?.({ files: [new File([blob], name, { type: blob.type })] }) === true;
  } catch { return false; }
}

// A film that is ready: the same sheet, with what became of it.
function handOver(app, { blob, ext, kind, early, error }) {
  if (error) console.warn('The film could not be made:', error);
  if (!blob && !error) return;                                 // stopped before it began
  const sheet = openSheet(app, 'film');
  if (blob) sheet.take({ blob, early, name: `scraggle-band-${kind}.${ext}` }); else sheet.bad();
}
