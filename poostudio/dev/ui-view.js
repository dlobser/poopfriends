// js/ui with a made-up app: a small fake script module, a clock instead of a stage, a "film" that is a coloured frame with the line's words on it.
//   ?first    the first visit           ?bad     every call into the modules throws or is missing      ?slow=60   setText takes that many ms
//   ?rough    the recording starts over once and comes out stuttering
//   ?manual   no clock: app.step(n)     ?real    the real script module instead of the fake one
import * as catalog from '../js/core/catalog.js';
import { createUI } from '../js/ui/index.js';
const Q = new URLSearchParams(location.search), $ = (id) => document.getElementById(id), { VIEW, FORMATS } = catalog;
const BAD = Q.has('bad'), SLOW = +Q.get('slow') || 0; window.calls = [];

/* ---- a script module of a few canned answers */
const NAMES = ['Unko', 'Cubby', 'Honk'];
const NEXT = [
  [/^$/, [...NAMES.map((n) => [n + ' ', n, 'friend']), ['camera ', 'camera', 'camera', 'moves the picture'], ['a toilet ', 'a toilet ...', 'prop'], ['wait a beat', 'wait a beat', 'word'], ['set: ', 'set:', 'word', 'the place']]],
  [/^(\S+) $/, [['enters from ', 'enters from ...', 'verb', 'comes in'], ['walks to ', 'walks to ...', 'verb'], ['says: ', 'says: ...', 'verb', 'a speech bubble'], ['poops', 'poops', 'poop'], ['turns ', 'turns ...', 'verb'], ['waves', 'waves', 'act'], ['falls asleep', 'falls asleep', 'act'], ['faints', 'faints', 'act'], ['farts', 'farts', 'act'], ['dances', 'dances', 'act']]],
  [/^\S+ enters from $/, [['the left', 'the left', 'edge'], ['the right', 'the right', 'edge'], ['the top left', 'the top left', 'edge', 'falls in']]],
  [/^\S+ walks to $/, [['the middle', 'the middle', 'place'], ['the left', 'the left', 'place'], ...NAMES.map((n) => [n, n, 'friend'])]],
  [/^\S+ poops $/, [['to the right', 'to the right', 'word'], ['to the left', 'to the left', 'word'], ['on ', 'on ...', 'word']]],
  [/^\S+ says: $/, [['not again', 'not again', 'line'], ['who did that', 'who did that', 'line']]],
  [/^a toilet $/, [['appears on the right', 'appears on the right', 'word'], ['drops in', 'drops in', 'word']]],
];
const GOOD = /^(set: \w+|music: \w+|title: .+|.+ is the \w+|\S+ (enters from the (left|right|top left)|walks to (the (middle|left|right)|\w+)|says: .+|poops( to the (left|right)| on \w+)?|turns (left|right)|waves|faints|farts|dances|falls asleep)|a toilet (appears on the right|drops in)|wait a beat|camera .+)\.?$/i;
const script = {
  compile(text) {
    if (BAD) throw new Error('compile broke'); const t0 = performance.now(); while (performance.now() - t0 < SLOW);
    let t = 0; const val = (k) => (new RegExp(`^${k}: *(.+)$`, 'im').exec(text) || [])[1];
    const lines = text.split('\n').map((s, n) => {
      const l = { n, text: s, kind: 'cue', error: '', fix: [], t0: -1, dur: 0, cues: [] }, q = s.trim();
      if (!q) l.kind = 'blank'; else if (/^(#|\/\/)/.test(q)) l.kind = 'comment'; else if (!GOOD.test(q)) { l.kind = 'error'; l.error = `"${q.split(' ')[1] || q}" is not something I know`; const w = q.split(' ')[0]; l.fix = [`${w} walks to the middle`, `${w} waves`, `${w} says: what`]; }
      else if (/^(set|music):|is the/i.test(q)) l.kind = 'setup'; else { l.t0 = t; l.dur = 1.5; t += 1.5; l.cues = [n]; }
      return l;
    });
    return { ok: lines.every((l) => !l.error), lines, cues: lines.filter((l) => l.t0 >= 0), duration: t + 1, cast: [{ id: 'rabbit', name: 'Unko' }], set: val('set') || 'bathroom', music: val('music') || 'none', title: val('title') || '', tooLong: t > 90 };
  },
  complete(text, c) {
    if (BAD) throw new Error('complete broke'); const s = text.lastIndexOf('\n', c - 1) + 1, line = text.slice(s, c);
    for (let k = line.length; k >= 0; k--) { if (k && !/\s/.test(line[k - 1])) continue; const head = line.slice(0, k), typed = line.slice(k).toLowerCase(), r = NEXT.find((q) => q[0].test(head)); if (!r) continue;
      return { from: s + k, to: c, expects: head ? '' : 'a friend, camera, a thing, wait ...', options: r[1].filter((o) => o[0].toLowerCase().startsWith(typed)).map((o) => ({ text: o[0], label: o[1], kind: o[2], hint: o[3] || '' })) }; }
    return { from: c, to: c, options: [], expects: '' };
  },
  starters: BAD ? [] : [{ id: 'incident', name: 'The Incident', text: 'set: bathroom\nmusic: sneaky\nUnko is the rabbit\n\nUnko enters from the left\nUnko poops to the right\nCubby enters from the right\nCubby says: not again\nCubby faints' }, { id: 'wet', name: 'Wet Floor', text: 'set: kitchen\nHonk enters from the top left\nHonk dances' }],
  surprise: () => `Honk enters from the left\nHonk says: ${Math.random().toString(36).slice(2, 7)}\nHonk poops`, pack: async (t) => btoa(encodeURIComponent(t)), words: { acts: { wave: ['waves', 'says hi'], faint: ['faints'], dance: ['dances'] }, poops: { squirt: ['does a squirt'] } },
};
if (Q.has('real')) Object.assign(script, (await import('../js/script/index.js')).createScript());

/* ---- the app: what main.js offers, over a clock */
const save = { films: [], current: null, vol: { music: 0.5, fx: 0.8, voice: 0.8 }, seen: {} }, sheet = $('sheet'), gl = $('gl'), x = gl.getContext('2d');
const app = window.app = { catalog, script, save, program: { lines: [] }, text: '', format: 'upright', playing: false, time: 0, duration: 1, line: -1, view: {}, figures: null, audio: { names: ['thunder', 'boing'] },
  saveNow() {}, setVolume(b, v) { save.vol[b] = v; }, fullscreen: () => sheet.requestFullscreen(), link: async () => location.href + '#s=' + await script.pack(app.text), picture: () => new Promise((ok) => gl.toBlob(ok)) };
const ui = (f, ...a) => app.ui && app.ui[f](...a);
const sync = () => { app.line = -1; for (const l of app.program.lines || []) if (l.t0 >= 0 && l.t0 <= app.time) app.line = l.n; };
app.setText = (t, { keep = true } = {}) => { window.calls.push(t); app.text = t; try { app.program = script.compile(t); } catch { app.program = {}; } app.duration = app.program.duration || 1; app.time = keep ? Math.min(app.time, app.duration) : 0; const f = save.films.find((q) => q.id === save.current); if (f) f.text = t; sync(); draw(); return app.program; };
app.play = (t) => { if (t != null || app.time >= app.duration) app.time = t || 0; app.playing = true; ui('handle', [{ type: 'play' }]); };
app.pause = () => { app.playing = false; ui('handle', [{ type: 'pause' }]); }; app.seek = (t) => { app.time = t; sync(); draw(); };
app.setFormat = (f) => { app.format = f; fit(); };
let id = 0;
app.newFilm = (name, text = '', format = app.format) => { const f = { id: 'f' + ++id, name, text, format, at: 0 }; save.films.unshift(f); app.openFilm(f.id); return f; };
app.openFilm = (i) => { const f = save.films.find((q) => q.id === i); if (!f) return null; app.pause(); save.current = i; app.format = f.format; fit(); app.setText(f.text, { keep: false }); ui('handle', [{ type: 'film', id: i }]); return f; };
app.deleteFilm = (i) => { const k = save.films.findIndex((q) => q.id === i), [f] = save.films.splice(k, 1); if (save.current === i) { save.current = null; if (save.films[0]) app.openFilm(save.films[0].id); } return f; };
app.restoreFilm = (f, open = true) => { if (save.films.some((q) => q.id === f.id)) return null; save.films.unshift(f); if (open) app.openFilm(f.id); return f; };
app.film = BAD ? null : { types: ['video/mp4'], busy: false, record: ({ onProgress }) => new Promise((ok, no) => { let f = 0; app.film.busy = true; const t = setInterval(() => { f += 0.05; if (Q.has('rough') && !app.film.again && f > 0.5) { app.film.again = true; f = 0; } onProgress(f, app.film.again ? 'Starting over at a smaller size' : 'Recording'); if (f >= 1 || app.film.off) { clearInterval(t); app.film.busy = false; if (app.film.off) { app.film.off = false; no(new Error('cancelled')); } else ok({ blob: new Blob([new Uint8Array(2e6)], { type: 'video/mp4' }), ext: 'mp4', mime: 'video/mp4', seconds: app.duration, ...(Q.has('rough') ? { width: 720, height: 1280, fps: 29, gap: 900, late: 0.1 } : { width: 1080, height: 1920, fps: 30, gap: 40, late: 0 }) }); } }, 100); }), cancel() { app.film.off = true; }, save() { window.calls.push('film.save'); }, share() { window.calls.push('film.share'); } };
function fit() {
  const F = FORMATS[app.format], s = $('screen'); VIEW.w = F.w; VIEW.h = F.h; if (!s) return; if (sheet.parentNode !== s) s.append(sheet);
  const W = s.clientWidth, H = s.clientHeight, k = Math.min(W / F.w, H / F.h), w = F.w * k | 0, h = F.h * k | 0; sheet.style.cssText = `left:${(W - w) / 2 | 0}px;top:${(H - h) / 2 | 0}px;width:${w}px;height:${h}px`; gl.width = F.w / 2; gl.height = F.h / 2; draw(); ui('resize');
}
function draw() {
  const w = gl.width, h = gl.height, t = catalog.THEMES[app.program.set] || catalog.THEMES.bathroom, c = (a) => `rgb(${a})`; x.fillStyle = c(t.sky[0]); x.fillRect(0, 0, w, h); x.fillStyle = c(t.dirt); x.fillRect(0, h * 0.8, w, h);
  x.fillStyle = '#e98aa6'; x.beginPath(); x.ellipse(w * (0.3 + 0.2 * Math.sin(app.time)), h * 0.68, 50, 85, 0, 0, 7); x.fill(); x.fillStyle = '#fff'; x.font = '700 24px system-ui'; x.textAlign = 'center'; const l = (app.program.lines || [])[app.line]; x.fillText(l ? l.text : '', w / 2, h * 0.3); ui('update', 0);
}
app.step = (n = 1) => { app.time += n / 60; if (app.time >= app.duration) { app.time = app.duration; app.playing = false; } sync(); draw(); return app.time; };
app.ui = createUI(app); fit(); addEventListener('resize', fit); new ResizeObserver(fit).observe($('screen'));
const s = script.starters[0]; app.newFilm(s ? s.name : 'My first film', s ? s.text : '');
app.ui.show('edit', { first: Q.has('first') }); if (Q.has('first')) app.play(0);
let last = 0; if (!Q.has('manual')) requestAnimationFrame(function f(t) { requestAnimationFrame(f); const n = Math.min(6, Math.round((t - last) / 16.7)); last = t; if (app.playing) app.step(n); else ui('update', 0); });
