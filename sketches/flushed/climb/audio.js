// Sound for the climb. Effects are synthesised here; the music is Scraggle Band's (music.js). Where a thing happens on the
// screen is where it is heard, and the room around the hero (how open, how hard, under water or not) shapes the echo.
//   createAudio() -> { resume(), event(e, cam), tick(dt, world), music(kind), themes, setTheme(kind, name), getTheme(kind), setVolume(bus, v), getVolume(bus), setMuted(m), muted, ready, room, stats }
//   sources -> pan -> dry -------------------> effects -> under water? -> volume -> + -> mute -> limiter -> ceiling -> out
//                 `-> send -> three rooms -> return ^        music -> under water? -> volume ^
import { VW, VH, CELL } from './consts.js';
import { createMusic } from './music.js';

const num = (v, d) => Number.isFinite(v) ? v : d, clamp = (v, a, b) => v < a ? a : v > b ? b : v, clamp01 = v => clamp(num(v, 0), 0, 1);
const R = (a, b) => a + Math.random() * (b - a), taper = v => Math.pow(v, 1.4);       // slider -> gain: even steps to the ear
const RAYS = 16, REACH = 600, UX = [], UY = []; for (let i = 0; i < RAYS; i++) { const a = (i + .5) / RAYS * Math.PI * 2; UX.push(Math.cos(a)); UY.push(Math.sin(a)); }

/** What the terrain round (x, y) is like: open 0 (a burrow) .. 1 (a cavern), hard 0 (poop and soft clay) .. 1 (glazed tiles). Allocates nothing: writes into `out`. */
export function readRoom(grid, materials, x, y, out = {}) {
  const { w, h, mat } = grid, cell = grid.cell || CELL; let logs = 0, hard = 0, weight = 0, n = 0, left = 0, right = 0;
  for (let i = 0; i < RAYS; i++) {
    let px = x, py = y, d = 0, m = 0; const sx = UX[i] * cell, sy = UY[i] * cell;
    for (; d < REACH; d += cell) { px += sx; py += sy; const c = px / cell | 0, r = py / cell | 0; if (px < 0 || c >= w || py < 0 || r >= h) { m = -1; break; } if (m = mat[r * w + c]) break; }
    const down = UY[i] > .75; if (!down) { logs += Math.log(Math.max(12, d)); n++; }     // he always has ground under him: that says nothing about the room
    if (UX[i] < -.6) left += d; else if (UX[i] > .6) right += d;
    if (m) {
      let k = .5; if (m > 0) { const q = materials && materials[m]; k = m === 1 || m >= 128 ? 0 : !q ? .4 : Math.min(1, .55 * num(q.shine, 0) + (q.fixed ? .3 : 0) + .35 * clamp01((num(q.tough, 1) - 1) / 5)); }
      const g = 1 / (50 + d); hard += k * g; weight += g;
    }
  }
  out.open = clamp01((Math.exp(logs / n) - 42) / 260); out.hard = weight ? clamp01(hard / weight) : 0; out.lean = clamp((right - left) / (right + left + 1), -1, 1); return out;
}

// how loud each effect comes out before `v` and distance; found by measuring (dev/audio-test.html, "Measure")
export const LEVEL = { jump: 1.23, land: 1.04, bite: 1.25, gulp: .95, poop: 1.24, spray: 1.48, splash: 1.34, hurt: 1.5, pop: .83, slip: 1.45, boom: 1.5, powerup: 1.17, full: 1.6, smash: 1, drain: 1.34, helmet: .7, warn: .82, sizzle: .6, squash: 2.2, lamp: .6, flag: 1.4, heart: 1.1, respawn: 1.13, die: .9, win: 1.24, unlock: 1, throw: 2.1, eaton: 1.17, eatoff: 1.1, boss: 1.5, bosshit: 3.4, bossroar: 1.6, bossslam: 1.8, bossthrow: 2.6, bossdown: 1.4, shower: .8, lock: 1.4, bosseat: 1.4, bossroll: 1.6, bosspound: 1.7, bossgas: 1.5, munch: 1.35, yum: 1, step: .9, rumble: .95, windup: 1.2, strain: 1.3, chuckle: 1.36, snore: .63, thwack: 1.34, drip: .39 };
const GAP = { shower: .4, spray: .05, bite: .06, splash: .09, lamp: .12, land: .08, boom: .05, sizzle: .15, bosshit: .09, throw: .06, slip: .1, warn: .1, helmet: .06, smash: .08, gulp: .1 };
const RAIN = .45;             // the shower's bed at its loudest
const ANYWHERE = new Set(['win', 'boss', 'bossdown', 'unlock', 'bossroar', 'lock', 'respawn', 'die']);        // heard however far away

export function createAudio(opts = {}) {
  let ctx = null, muted = false, noiseBuf = null, crackleBuf = null, N = null, dripT = 2, roomT = 0, bedT = 0, snoreT = 1, bossState = null, workT = 0, stepX = 0, bites = 0, dung = false, fight = false, gain = 1, idle = false, woken = false, rain = 0, dryT = 0; const asleep = [];
  const vol = { music: .6, sfx: .8 }, last = {}, room = { open: .4, hard: .4, lean: 0, under: 0 }, target = { open: .4, hard: .4, lean: 0 }, stats = { events: 0, eventMs: 0, ticks: 0, tickMs: 0, tickMax: 0 }, set = new Map();
  const live = () => ctx && (ctx.state === 'running' || opts.context);

  // The band rehearses while the title is up, so that it is there at the first note of the game.
  const band = opts.context || typeof AudioBuffer === 'undefined' ? null : createMusic(); if (band) setTimeout(() => band.loadAll(), 700);
  // The desk is built then too, asleep (a browser allows that much): the first click only has to wake it.
  if (!opts.context && typeof window !== 'undefined') setTimeout(boot, 60);

  // ------------------------------------------------------------------ the desk
  const G = v => { const g = ctx.createGain(); g.gain.value = v; return g; };
  const F = (type, f, q = .7, g = 0) => { const n = ctx.createBiquadFilter(); n.type = type; n.frequency.value = f; n.Q.value = q; n.gain.value = g; return n; };
  const link = (...ns) => { for (let i = 1; i < ns.length; i++) ns[i - 1].connect(ns[i]); return ns[ns.length - 1]; };
  /** glide a parameter to a value over about half a second (never a click), and only when it has moved */
  function glide(p, v, tc = .16) { v = num(v, 0); const was = set.get(p); if (was != null && Math.abs(was - v) <= Math.abs(v) * .015 + 1e-5) return; set.set(p, v); p.setTargetAtTime(v, ctx.currentTime, tc); }
  // A room: its first reflections, then noise that fades (60 dB in `secs`), duller as it goes. Left and right are different noise: that is the width.
  function impulse(secs, bright, gap, ring) {
    const sr = ctx.sampleRate, n = Math.ceil(secs * sr), b = ctx.createBuffer(2, n, sr);
    for (let c = 0; c < 2; c++) {
      const d = b.getChannelData(c), pre = Math.floor(gap * .45 * sr); let lp = 0, k = Math.min(.95, bright), hp = 0;
      const fall = Math.exp(-6.9 / n), dull = Math.exp(Math.log(.25) / n); let e = 1, a = k;
      for (let i = pre; i < n; i++) { const w = (Math.random() * 2 - 1) * e * Math.min(1, (i - pre) / (gap * sr) + .15); lp += (w - lp) * a; hp += (lp - hp) * .012; d[i] = lp - hp; e *= fall; a *= dull; if (a < .04) a = .04; }
      for (let j = 0; j < 7; j++) { const at = Math.floor(gap * (.35 + j * .75 + (c ? .21 : 0) + Math.random() * .3) * sr); if (at < n - 2) { const g = .9 * Math.pow(.72, j) * (j % 2 === c ? 1 : .5); d[at] += g; d[at + 1] += g * .5; } }
      if (ring) for (let i = Math.floor(ring * sr); i < n; i++) d[i] += d[i - Math.floor(ring * sr)] * .62;                                // a flutter between two hard walls
    }
    return b;
  }
  // A phone (2026-12-26, the owner on a Pixel: "audio performance was getting a little chunky"): the sound card is asked for a little more
  // time per block, the rooms ring for a shorter time, and (everywhere) a noise that has ended is taken out of the graph at once.
  const light = !opts.context && typeof matchMedia === 'function' && matchMedia('(hover: none) and (pointer: coarse)').matches;
  function boot() {
    if (ctx) return true;
    try {
      if (opts.context) ctx = opts.context; else { const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return false; ctx = new AC({ latencyHint: light ? 'balanced' : 'interactive' }); try { if (navigator.audioSession && navigator.audioSession.type === 'auto') navigator.audioSession.type = 'playback'; } catch { /* only iPhones have it */ } }
      const sr = ctx.sampleRate; noiseBuf = ctx.createBuffer(1, sr * 2, sr); { const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
      // bleach: a soft, even fizz that swells and sinks slowly. NO pops: the first version crackled, and the user took it for a fault
      crackleBuf = ctx.createBuffer(1, sr * 3, sr); { const d = crackleBuf.getChannelData(0), n = d.length; let lp = 0; for (let i = 0; i < n; i++) { const u = i / n * Math.PI * 2, swell = .62 + .2 * Math.sin(u * 5) + .14 * Math.sin(u * 13 + 1.3); lp += (Math.random() * 2 - 1 - lp) * .55; d[i] = lp * swell; } }   // whole turns in the swell, so the loop has no seam
      N = { sum: G(1), master: G(muted ? 0 : 1), sfx: G(1), send: G(1), wet: G(1), sfxLow: F('lowpass', 20000), musLow: F('lowpass', 20000), sfxVol: G(taper(vol.sfx)), musVol: G(taper(vol.music)), mus: G(1) };
      const lim = ctx.createDynamicsCompressor(); lim.threshold.value = -9; lim.knee.value = 6; lim.ratio.value = 14; lim.attack.value = .002; lim.release.value = .16;
      const trim = G(.74), ceil = ctx.createWaveShaper(), curve = new Float32Array(2049); for (let i = 0; i < 2049; i++) { const x = (i - 1024) / 1024 * 2, a = Math.abs(x); curve[i] = Math.sign(x) * (a < .7 ? a : .7 + .27 * Math.tanh((a - .7) / .27)); } ceil.curve = curve;      // straight up to 0.7, never past 0.97; the browser's compressor adds its own make-up gain, `trim` takes it off again
      const half = G(.5);
      link(N.sfx, N.sfxLow, N.sfxVol, N.sum); link(N.mus, N.musLow, N.musVol, N.sum); link(N.sum, N.master, lim, trim, half, ceil, ctx.destination);
      // three rooms, always there; the terrain decides how much of each is heard
      const rooms = { tight: [.2, .7, .006], tile: [.9, .95, .017, .031], cavern: [2.7, .55, .05] }; N.rooms = {};
      N.tone = F('highshelf', 2600, .7, 0); N.dull = F('lowpass', 9000); N.lean = ctx.createStereoPanner ? ctx.createStereoPanner() : G(1);
      let wait = 0; for (const k in rooms) { const g = G(0), c = ctx.createConvolver(), fill = () => { const r = rooms[k]; c.buffer = impulse(r[0] * (light ? .6 : 1), ...r.slice(1)); }; c.normalize = true; if (opts.context) fill(); else setTimeout(fill, wait += 60);        // (one at a time: each takes a few milliseconds)
        link(N.send, g, c, N.tone); N.rooms[k] = g.gain; }
      link(N.tone, N.dull, N.wet, N.lean, N.sfx);
      // beds: two waters (left and right), one bleach. Each has its own place and loudness.
      const bed = (buf, build, at, rate) => { const s = ctx.createBufferSource(), g = G(0), p = ctx.createStereoPanner ? ctx.createStereoPanner() : null, w = G(.35); s.buffer = buf; s.loop = true; s.playbackRate.value = rate; build(s, g); if (p) g.connect(p); (p || g).connect(N.sfx); (p || g).connect(w); w.connect(N.send); asleep.push(() => s.start(0, at)); return { g: g.gain, pan: p && p.pan }; };
      const water = (s, g) => { const hiss = F('bandpass', 2600, .5), low = F('bandpass', 520, .9), lg = G(1.1), wob = ctx.createOscillator(), wg = G(210); wob.frequency.value = R(2.6, 3.8); wob.connect(wg); wg.connect(low.frequency); asleep.push(() => wob.start()); link(s, hiss, g); link(s, low, lg, g); };
      N.water = [bed(noiseBuf, water, 0, 1), bed(noiseBuf, water, .9, .93)]; N.fizz = bed(crackleBuf, (s, g) => link(s, F('highpass', 2400), F('lowpass', 7000), G(.34), g), 0, 1);
      // under a fall: water drumming on his head. Low and round, two slow waves in it, nothing sharp
      const drum = (s, g) => { const a = F('lowpass', 900, .6), b = F('bandpass', 1700, .6), bg = G(.5), body = G(1); for (const [f, k] of [[7.3, .16], [11.9, .12]]) { const o = ctx.createOscillator(), og = G(k); o.frequency.value = f; o.connect(og); og.connect(body.gain); asleep.push(() => o.start()); } link(s, a, body, g); link(s, b, bg, body); };
      N.rain = bed(noiseBuf, drum, .4, .9);
      steer(true); if (opts.context) wake();
      if (!opts.context) {
        band.attach(ctx, N.mus);
        document.addEventListener('visibilitychange', () => { idle = document.hidden; if (!woken) return; if (idle) ctx.suspend().catch(() => {}); else ctx.resume().catch(() => {}); });     // out of sight, out of earshot
      }
      return true;
    } catch (e) { console.warn('sound: off (' + (e && e.message || e) + ')'); ctx = null; return false; }
  }

  function wake() { woken = true; for (const f of asleep) f(); asleep.length = 0; }

  // ------------------------------------------------------------------ the room answers
  function steer(now) {
    const o = room.open, h = room.hard, soft = 1 - h, u = room.under, put = now ? (p, v) => { p.value = v; set.set(p, v); } : glide, r = N.rooms;
    put(r.tight, .8 * (1 - o) * (1 - o) * (.35 + .65 * h)); put(r.tile, 1.1 * (.15 + .85 * h * h) * (.3 + o * (1.4 - o))); put(r.cavern, 1.4 * o * o * (.4 + .6 * h));
    put(N.tone.gain, -11 + 17 * h); put(N.dull.frequency, 1500 * Math.pow(7.5, h)); put(N.sfxLow.frequency, u ? 520 : 20000); put(N.sfxLow.Q, u ? 2 : .5); put(N.musLow.frequency, u ? 800 : 20000); put(N.wet.gain, u ? .5 : 1); if (N.lean.pan) put(N.lean.pan, room.lean * .35);
    gain = 1 + .12 * soft;                                                                    // a dead room is a little closer
  }
  function feel(world) {
    const hero = world.hero, L = world.level || (globalThis.app && globalThis.app.level);        // (the world does not carry its level yet; the shell's `app` does)
    if (!hero || !world.grid || !world.grid.mat || !Number.isFinite(hero.x + hero.y)) return;
    const x = hero.x, y = hero.y - 40; readRoom(world.grid, L && L.materials || world.materials, x, y, target); let u = 0;
    for (const q of world.pools || []) if (x > q.x0 && x < q.x1 && y > q.y0 + 2 && y < q.y1 + 24 && q.y1 - q.y0 > 4) { u = 1; break; }
    room.open += (target.open - room.open) * .6; room.hard += (target.hard - room.hard) * .6; room.lean += (target.lean - room.lean) * .6; room.under = u; steer(false);
  }
  const place = x => clamp((num(x, VW / 2) / VW * 2 - 1) * .92, -.92, .92), away = (y0, y1, top) => Math.max(0, top - y1, y0 - (top + VH));
  const acc = [new Float64Array(2), new Float64Array(2)];
  function beds(world) {
    const top = num(world.cam && world.cam.y, 0), w = world.water; for (const a of acc) a[0] = a[1] = 0;
    if (w && w.n) for (let i = 0; i < w.n && i < w.x0.length; i++) {
      const far = away(w.y0[i], w.y1[i], top); if (!(far < 260)) continue;
      const x = (w.x0[i] + w.x1[i]) / 2, size = w.dir[i] ? .25 * Math.min(1, (w.x1[i] - w.x0[i]) / 140) : .35 + .65 * Math.min(1, (w.y1[i] - w.y0[i]) / 400), k = size * (1 - far / 260) * (1 - far / 260), a = acc[x < VW / 2 ? 0 : 1]; a[0] += k; a[1] += k * x;
    }
    for (let i = 0; i < 2; i++) { const a = acc[i]; glide(N.water[i].g, a[0] ? .12 * (1 - Math.exp(-a[0] * .9)) : 0, .2); if (a[0] && N.water[i].pan) glide(N.water[i].pan, place(a[1] / a[0]), .12); }
    let fz = 0, fx = 0; for (const q of world.pools || []) if (q.kind === 'bleach' && q.y1 - q.y0 > 6) { const far = away(q.y0, q.y1, top), dx = world.hero ? Math.max(0, q.x0 - world.hero.x, world.hero.x - q.x1) : 0, k = Math.max(0, 1 - far / 200) * Math.max(0, 1 - dx / 380) * Math.min(1, (q.x1 - q.x0) / 200 + .4); if (k > fz) { fz = k; fx = (q.x0 + q.x1) / 2; } }
    glide(N.fizz.g, .2 * fz, .2); if (fz && N.fizz.pan) glide(N.fizz.pan, place(fx), .12);
  }

  /** The shower lasts from `shower` to `unshower`, and only while he really stands in falling water. Each call also books its own fade, so it dies away by itself if the game stops asking. */
  function shower(world) {
    if (rain) { const h = world.hero, w = world.water; let wet = false; if (h && w) for (let i = 0; i < w.n && !wet; i++) wet = !w.dir[i] && h.x > w.x0[i] - 40 && h.x < w.x1[i] + 40 && h.y > w.y0[i] - 10 && h.y - 90 < w.y1[i]; if (wet) dryT = 0; else if ((dryT += .1) > .35) rain = 0; }
    if (!rain && !N.rain.on) return; const g = N.rain.g, t = ctx.currentTime; N.rain.on = rain > 0;
    g.cancelScheduledValues(t); g.setTargetAtTime(rain * RAIN, t, rain ? .06 : .1); if (rain) { g.setTargetAtTime(0, t + .4, .12); if (N.rain.pan) glide(N.rain.pan, place(world.hero.x) * .6, .1); }
  }

  // ------------------------------------------------------------------ making noises. o = { to: the voice's own input, t: when it starts }
  function voice(pan, level, far, send) {
    const g = G(level), t = ctx.currentTime; let end = g; if (far > .02) end = link(g, F('lowpass', 16000 * Math.pow(.06, Math.min(1, far)), .5));
    if (ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = clamp(num(pan, 0), -1, 1); end.connect(p); end = p; }
    end.connect(N.sfx); const s = G(send * (1 + far)); end.connect(s); s.connect(N.send);
    const o = { to: g, t, n: 0, src(node) { o.n++; node.onended = () => { if (--o.n > 0) return; try { g.disconnect(); if (end !== g) end.disconnect(); s.disconnect(); } catch { /* already gone */ } }; } }; return o;       // src: every source of this voice says so; when the last has ended the voice is unhooked (its echo lives on in the room)
  }
  const env = (g, t, d, vol, attack, hold = 0) => { g.setValueAtTime(0, t); g.linearRampToValueAtTime(vol, t + attack); if (hold) g.setValueAtTime(vol, t + attack + hold); g.exponentialRampToValueAtTime(vol * .002, t + Math.max(attack + hold + .01, d)); };
  /** a tone gliding from f0 to f1 (or through a list of [when 0..1, Hz]) */
  function tone(o, f0, f1, d, { type = 'sine', vol = .3, at = 0, attack = .004, hold = 0, vib = 0, rate = 7, fm = 0, ratio = 2 } = {}) {
    const t = o.t + at, s = ctx.createOscillator(), g = ctx.createGain(); s.type = type;
    if (Array.isArray(f0)) f0.forEach(([k, f], i) => i ? s.frequency.exponentialRampToValueAtTime(f, t + k * d) : s.frequency.setValueAtTime(f, t)); else { s.frequency.setValueAtTime(f0, t); s.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + d); }
    const mod = (f, k) => { const m = ctx.createOscillator(), mg = G(k); m.frequency.value = f; m.connect(mg); mg.connect(s.frequency); m.start(t); m.stop(t + d + .05); };
    const base = Array.isArray(f0) ? f0[0][1] : f0; if (vib) mod(rate, vib * base); if (fm) mod(base * ratio, fm * base);
    env(g.gain, t, d, vol, attack, hold); s.connect(g); g.connect(o.to); if (o.src) o.src(s); s.start(t); s.stop(t + d + .05);
  }
  /** noise through a filter that slides from f0 to f1 */
  function noise(o, f0, f1, d, { type = 'bandpass', q = 1.2, vol = .3, at = 0, attack = .002, hold = 0 } = {}) {
    const t = o.t + at, s = ctx.createBufferSource(), f = F(type, f0, q), g = ctx.createGain(); s.buffer = noiseBuf; s.loop = true;
    f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t + d); env(g.gain, t, d, vol, attack, hold);
    s.connect(f); f.connect(g); g.connect(o.to); if (o.src) o.src(s); s.start(t, Math.random() * 1.8); s.stop(t + d + .05);
  }
  /** a throat: a buzz whose pitch follows `pitch` ([[0..1, Hz]...]) through two mouth shapes ([from Hz, to Hz]) */
  function throat(o, pitch, d, { a = [500, 700], b = [1100, 1300], vol = .5, at = 0, rough = 0, rate = 30, vib = 0, breath = .12, attack = .02, hold = 0, type = 'sawtooth' } = {}) {
    const t = o.t + at, s = ctx.createOscillator(), mix = G(1), g = ctx.createGain(), amp = G(1); s.type = type; pitch.forEach(([k, f], i) => i ? s.frequency.exponentialRampToValueAtTime(f, t + k * d) : s.frequency.setValueAtTime(f, t)); s.connect(mix);
    if (breath) { const n = ctx.createBufferSource(), ng = G(breath); n.buffer = noiseBuf; n.loop = true; n.connect(ng); ng.connect(mix); n.start(t, Math.random()); n.stop(t + d + .05); }
    const lfo = (f, k, to) => { const m = ctx.createOscillator(), mg = G(k); m.frequency.value = f; m.connect(mg); mg.connect(to); m.start(t); m.stop(t + d + .05); };
    if (vib) lfo(6.5, vib * pitch[0][1], s.frequency); if (rough) { amp.gain.value = 1 - rough / 2; lfo(rate, rough / 2, amp.gain); }
    for (const [m, q, k] of [[a, 5, 1], [b, 7, .7], [[2700, 2900], 6, .22]]) { const f = F('bandpass', m[0], q), fg = G(k * 2.4); f.frequency.setValueAtTime(m[0], t); f.frequency.exponentialRampToValueAtTime(m[1], t + d); link(mix, f, fg, amp); }
    env(g.gain, t, d, vol, attack, hold); link(amp, g, o.to); if (o.src) o.src(s); s.start(t); s.stop(t + d + .05);
  }
  const tune = (o, fs, gap, d, x = {}) => fs.forEach((f, i) => { if (f) { tone(o, f, f * 1.004, d, { type: 'triangle', vol: .4, ...x, at: (x.at || 0) + i * gap }); tone(o, f * 2, f * 2, d * .6, { type: 'sine', vol: .14, at: (x.at || 0) + i * gap }); } });
  const squelch = (o, k = 1, at = 0) => { noise(o, R(700, 950) * k, 260 * k, .09, { q: 3, vol: .7, at }); noise(o, 380 * k, R(1300, 1800) * k, .08, { q: 4, vol: .45, at: at + .055 }); };       // wet: closes, then sucks open
  const hoot = (o, f, d, at, vol = .5) => throat(o, [[0, f * .75], [.3, f], [1, f * .8]], d, { a: [380, 430], b: [820, 760], vol, at, breath: .06, attack: .03, hold: d * .35 });
  const screech = (o, f, d, at, vol = .5) => throat(o, [[0, f * .7], [.25, f * 1.15], [.7, f], [1, f * .7]], d, { a: [900, 1150], b: [1900, 2300], vol, at, rough: .5, rate: 38, breath: .2, attack: .02, hold: d * .4 });

  const munch = (o, at, k) => { const p = R(.8, 1.15); noise(o, 1250 * p, 420, .075, { vol: .95 * k, q: 1.8, at }); noise(o, 2800 * p, 1500, .03, { vol: .4 * k, q: 1, at }); throat(o, [[0, 150 * p], [1, 105 * p]], .09, { a: [350, 620], b: [800, 1150], vol: .5 * k, at: at + .02, breath: .3, attack: .012 }); noise(o, 420, 950 * p, .06, { vol: .55 * k, q: 4, at: at + .075 }); };       // open-mouthed
  const rumble = (o, at, k) => { noise(o, R(420, 560), 210, .2, { vol: .9 * k, q: 1.1, at, attack: .03 }); tone(o, R(125, 150), 70, .17, { vol: .6 * k, type: 'triangle', at, attack: .015 }); noise(o, R(900, 1500), 500, .05, { vol: .3 * k, q: 2, at: at + R(0, .1) }); };

  // Each makes one noise. o: where to; v: how hard, .15..1; e: the event itself. How loud it ends up is LEVEL's business.
  const SOUNDS = {
    jump: (o, v, e) => e.v > 1.3 ? (tone(o, [[0, 170], [.3, 620], [.5, 420], [.75, 760], [1, 560]], 0, .42, { vol: .5, vib: .12, rate: 17 }), tone(o, [[0, 340], [.3, 1240], [.5, 840], [1, 1300]], 0, .34, { vol: .22, type: 'triangle' }))
      : (tone(o, R(290, 330), 660, .12, { vol: .5, type: 'triangle' }), noise(o, 900, 2200, .06, { vol: .18, q: 1 })),
    land: (o, v) => { noise(o, 900, 160, .09, { type: 'lowpass', vol: .7 }); tone(o, 240, 95, .1, { vol: .5, type: 'triangle' }); noise(o, 2600, 1400, .02, { vol: .25 * v }); },
    bite: o => { const p = R(.85, 1.25); noise(o, 1400 * p, 600, .055, { vol: .85, q: 2.2, attack: .005 }); noise(o, 2600 * p, 1500, .03, { vol: .16, q: 1, attack: .006 }); tone(o, 330 * p, 170, .06, { vol: .4, type: 'triangle', attack: .005 }); noise(o, 700, 1100 * p, .05, { vol: .4, q: 4, at: .045 }); },
    gulp: o => { tone(o, [[0, 460], [.55, 190], [1, 520]], 0, .2, { vol: .6 }); tone(o, [[0, 920], [.55, 380], [1, 1040]], 0, .18, { vol: .16 }); noise(o, 600, 300, .05, { vol: .3, q: 3 }); },
    poop: o => { throat(o, [[0, 150], [.4, 95], [1, 170]], .24, { a: [420, 260], b: [900, 600], vol: .6, rough: .8, rate: 34, breath: .5, attack: .01 }); squelch(o, .9, .13); tone(o, 210, 460, .08, { vol: .3, at: .2 }); },
    spray: o => { const p = R(.85, 1.2); noise(o, 1150 * p, 520, .08, { vol: .6, q: 1.6 }); throat(o, [[0, 175 * p], [1, 120 * p]], .08, { a: [520, 420], b: [1100, 900], vol: .32, rough: .7, rate: 45, attack: .006, breath: .3 }); },
    splash: (o, v) => { noise(o, 3200, 500, .34, { vol: .6, q: .7 }); noise(o, 900, 300, .14, { vol: .4, q: 1.4 }); for (let i = 0; i < 3; i++) { const f = R(500, 1300); tone(o, f, f * 1.8, .05, { vol: .22 * v, at: .06 + R(0, .2) }); } },
    hurt: o => { throat(o, [[0, 520], [.15, 700], [1, 260]], .26, { a: [850, 500], b: [1500, 1000], vol: .6, attack: .008 }); noise(o, 1800, 500, .06, { vol: .5 }); },
    // a bubble or a flung ball gives up: a stretch, a crack, a wet slap, and the bits land
    pop: o => { const p = R(.88, 1.14); tone(o, 420 * p, 1500 * p, .045, { vol: .5, type: 'triangle' }); noise(o, 2900, 1500, .05, { vol: .5, q: .8, at: .034, attack: .004 }); tone(o, 620 * p, 150, .1, { vol: .7, at: .037 }); noise(o, 1500 * p, 330, .13, { vol: .85, q: 1.5, at: .04 }); for (let i = 0; i < 4; i++) { const f = R(600, 1500) * p, at = .11 + i * .035 + R(0, .03); tone(o, f, f * 1.7, .04, { vol: .24 - i * .035, at }); noise(o, f * 1.6, f, .025, { vol: .2, q: 3, at }); } },
    slip: o => { tone(o, [[0, 700], [.3, 1500], [1, 320]], 0, .28, { vol: .45, type: 'triangle' }); noise(o, 1000, 260, .09, { type: 'lowpass', vol: .6, at: .24 }); },
    boom: (o, v, e) => { const k = clamp(num(e.v, 30) / 64, .15, 1), d = .35 + .45 * k; noise(o, 3200 - 1200 * k, 140, d, { type: 'lowpass', vol: .9, q: .4 }); noise(o, 900, 300, .12, { vol: .5, q: .8 }); tone(o, 230 - 90 * k, 48, d * .8, { vol: .8, type: 'triangle' }); noise(o, 4500, 1500, .03, { vol: .5, q: .6 }); for (let i = 0; i < 3; i++) noise(o, R(500, 1100), 300, .06, { vol: .28, q: 2, at: .14 + R(0, .3) }); },
    powerup: o => tune(o, [523, 659, 784, 1047, 1319], .065, .2),
    full: o => { throat(o, [[0, 120], [.5, 100], [1, 70]], .34, { a: [520, 330], b: [980, 700], vol: .7, rough: .75, rate: 27, breath: .25 }); },
    smash: o => { noise(o, 6500, 2800, .24, { type: 'highpass', vol: .5 }); for (let i = 0; i < 6; i++) { const f = R(1500, 4200); tone(o, f, f * .98, R(.07, .2), { vol: .22, at: i ? R(0, .18) : 0 }); } noise(o, 1200, 400, .07, { vol: .5 }); },
    drain: o => { noise(o, 1100, 260, 1.1, { vol: .5, q: 2.2, attack: .08, hold: .4 }); for (let i = 0; i < 7; i++) { const f = R(260, 520) * (1 - i * .06); tone(o, f, f * 1.7, .08, { vol: .4, at: .15 + i * .13 + R(0, .04) }); } },
    helmet: o => { tone(o, 1250, 1230, .28, { vol: .4, type: 'triangle' }); tone(o, 1980, 1950, .2, { vol: .25 }); tone(o, 3310, 3270, .12, { vol: .18 }); noise(o, 2600, 1800, .02, { vol: .5 }); },
    warn: o => { for (const at of [0, .13]) { tone(o, 990, 985, .09, { vol: .55, type: 'triangle', at, attack: .008 }); tone(o, 1485, 1480, .06, { vol: .16, at }); } },
    sizzle: o => { noise(o, 3600, 1900, .42, { vol: .6, q: .8, attack: .06, hold: .06 }); noise(o, 1300, 700, .34, { vol: .35, q: 1.2, attack: .05 }); for (let i = 0; i < 2; i++) { const f = R(420, 760); tone(o, f, f * 1.5, .09, { vol: .1, at: R(0, .25), attack: .02 }); } },
    squash: o => { squelch(o, 1.1); noise(o, 900, 200, .12, { type: 'lowpass', vol: .7 }); tone(o, 620, 1500, .1, { vol: .32, at: .05, type: 'triangle' }); },
    lamp: o => { tone(o, 1870, 1860, .6, { vol: .4 }); tone(o, 2790, 2775, .4, { vol: .24 }); tone(o, 4630, 4600, .2, { vol: .1 }); },
    flag: o => tune(o, [523, 659, 784, 1047], .08, .26), heart: o => tune(o, [659, 988, 1319], .085, .24), respawn: o => tune(o, [262, 392, 523, 659], .075, .2),
    die: o => { tune(o, [494, 440, 370, 330], .15, .26, { vib: .02 }); throat(o, [[0, 420], [1, 90]], .8, { a: [800, 350], b: [1400, 700], vol: .5, vib: .06, at: .1 }); },
    win: o => { tune(o, [523, 523, 659, 784, 0, 659, 784, 1047, 1047], .12, .24); tune(o, [330, 0, 392, 523, 0, 392, 523, 659, 784], .12, .24, { vol: .22 }); tune(o, [1319], 0, .9, { at: 1.08 }); },
    unlock: o => { for (let i = 0; i < 4; i++) { noise(o, 2400 - i * 200, 1500, .025, { vol: .6, q: 2, at: i * .09 }); tone(o, 480 + i * 60, 420, .04, { vol: .3, type: 'square', at: i * .09 }); } noise(o, 1400, 300, .12, { type: 'lowpass', vol: .9, at: .42 }); tone(o, 220, 130, .16, { vol: .5, type: 'triangle', at: .42 }); tune(o, [784, 1175], .1, .5, { at: .55 }); },
    throw: o => { noise(o, 700, 2600, .16, { vol: .7, q: 1.6, attack: .05 }); tone(o, 420, 900, .12, { vol: .25, at: .02 }); },
    eaton: o => { tone(o, 440, 660, .07, { vol: .4, type: 'triangle' }); noise(o, 1500, 700, .04, { vol: .6, q: 2, at: .07 }); noise(o, 1700, 800, .04, { vol: .6, q: 2, at: .16 }); },
    eatoff: o => { noise(o, 1500, 700, .04, { vol: .5, q: 2 }); tone(o, 560, 330, .1, { vol: .4, type: 'triangle', at: .04 }); },
    // ---- the monkey
    boss: o => { throat(o, [[0, 95], [.6, 120], [1, 80]], .5, { a: [420, 620], b: [950, 1200], vol: .7, rough: .7, rate: 24, breath: .4 }); [0, .17, .32, .45, .56].forEach((at, i) => hoot(o, 250 + i * 55, .15, .55 + at, .5)); screech(o, 760, .55, 1.25, .6); },
    bosshit: (o, v) => { noise(o, 1100, 300, .09, { vol: .8, q: 1.4 }); squelch(o, .8, .02); throat(o, [[0, 260], [.2, 330 + 200 * v], [1, 190]], .2, { a: [600, 480], b: [1150, 900], vol: .5, rough: .5, rate: 32, at: .03 }); },
    bossroar: o => { [0, .15, .28].forEach((at, i) => hoot(o, 300 + i * 70, .14, at, .55)); screech(o, 620, .95, .42, .75); throat(o, [[0, 130], [.3, 175], [1, 85]], 1, { a: [650, 480], b: [1200, 900], vol: .6, rough: .7, rate: 26, at: .4, breath: .5, hold: .4 }); },
    bossslam: o => { noise(o, 2600, 120, .5, { type: 'lowpass', vol: 1, q: .5 }); tone(o, 210, 44, .45, { vol: .9, type: 'triangle' }); noise(o, 700, 220, .14, { vol: .8, q: .8 }); noise(o, 420, 160, 1.1, { vol: .7, q: .9, at: .1, attack: .05, hold: .25 }); for (let i = 0; i < 7; i++) noise(o, R(700, 1900), 500, .05, { vol: .3, q: 2, at: .2 + R(0, .8) }); },
    bossthrow: (o, v, e) => { throat(o, [[0, 190], [.4, 260], [1, 130]], .2, { a: [560, 420], b: [1100, 800], vol: .6, rough: .5 }); noise(o, 420, 2300, .26, { vol: .8, q: 1.5, attack: .1, at: .04 }); if (dung) squelch(o, .7); },
    bossdown: o => {        // he goes over, and the band gets it slightly wrong
      screech(o, 700, .3, 0, .5); throat(o, [[0, 520], [1, 90]], .9, { a: [900, 350], b: [1700, 700], vol: .6, vib: .1, at: .25 }); noise(o, 1800, 120, .5, { type: 'lowpass', vol: 1, at: 1.1 }); tone(o, 190, 46, .4, { vol: .8, type: 'triangle', at: 1.1 });
      const brass = (f, at, d) => throat(o, [[0, f * .97], [.12, f], [1, f]], d, { a: [700, 1100], b: [1500, 1900], vol: .42, at: 1.75 + at, breath: .04, hold: d * .5 }); [[392, 0], [392, .14], [392, .28], [523, .42], [415, .7], [440, .84], [494, .98], [523, 1.12]].forEach(([f, at], i) => brass(f, at, i === 7 ? .8 : i === 3 ? .24 : .12)); [[262, .42], [311, .7], [330, 1.12]].forEach(([f, at], i) => brass(f, at, i === 2 ? .8 : .22)); tone(o, [[0, 300], [.4, 900], [1, 640]], 0, .5, { vol: .4, vib: .1, rate: 14, at: 1.75 + 1.95 });
    },
    lock: o => {            // the lid comes down on its hinge, lands, and rattles
      throat(o, [[0, 210], [.5, 260], [1, 470]], .3, { a: [900, 1200], b: [2100, 2500], vol: .3, rough: .8, rate: 47, breath: .1 }); const at = .32; noise(o, 3000, 160, .3, { type: 'lowpass', vol: 1, q: .5, at }); tone(o, 260, 62, .28, { vol: .8, type: 'triangle', at });
      for (const [f, d, k] of [[318, .75, .34], [507, .6, .3], [861, .42, .24], [1390, .28, .16]]) tone(o, f, f * .99, d, { vol: k, at }); for (const [w, k] of [[.17, .4], [.27, .26], [.34, .17], [.39, .11]]) { noise(o, 1900, 900, .04, { vol: k, q: 1.5, at: at + w }); tone(o, 520, 505, .07, { vol: k * .6, type: 'square', at: at + w }); }
    },
    bosseat: o => {         // "ooh!", and he digs in: the happy two notes are the sign that he has stopped looking
      hoot(o, 262, .2, 0, .55); hoot(o, 392, .34, .2, .6); for (let i = 0; i < 4; i++) munch(o, .5 + i * .17, .9);
    },
    bossroll: o => { throat(o, [[0, 130], [.6, 240], [1, 330]], .4, { a: [450, 800], b: [950, 1500], vol: .5, rough: .6, rate: 28, breath: .3 }); noise(o, 420, 2100, .4, { vol: .5, q: 1.4, attack: .2 }); for (let i = 0; i < 5; i++) rumble(o, .3 + i * .15 - i * i * .006, .8 + i * .05); },
    bosspound: o => {       // both fists, one a hair late, then what was on the ceiling
      for (const [at, k] of [[0, 1], [.13, .85]]) { noise(o, 2400, 130, .3, { type: 'lowpass', vol: k, q: .5, at }); tone(o, 250, 50, .32, { vol: .9 * k, type: 'triangle', at }); noise(o, 800, 260, .1, { vol: .8 * k, q: .9, at }); }
      noise(o, 460, 170, .9, { vol: .5, q: .9, at: .2, attack: .06, hold: .2 }); for (let i = 0; i < 10; i++) { const at = .3 + R(0, 1); noise(o, R(500, 1500), 350, .06, { vol: .34, q: 2, at }); if (i % 3 === 0) tone(o, R(260, 420), 130, .06, { vol: .3, type: 'triangle', at }); }
    },
    bossgas: o => {         // it starts with confidence, loses its way, and has one more to say
      throat(o, [[0, 92], [.12, 128], [.35, 104], [.55, 142], [.75, 96], [1, 74]], 1.35, { a: [480, 330], b: [1000, 720], vol: .75, rough: .9, rate: 31, breath: .45, attack: .012, hold: .8 }); throat(o, [[0, 184], [.3, 214], [.6, 262], [1, 150]], 1.2, { a: [700, 480], b: [1500, 1000], vol: .3, rough: .95, rate: 23, breath: .2, hold: .6, at: .05 });
      noise(o, 900, 320, 1.5, { vol: .4, q: .8, attack: .15, hold: .5 }); for (let i = 0; i < 4; i++) throat(o, [[0, 100 + i * 14], [1, 84 + i * 20]], .055, { a: [460, 380], b: [900, 760], vol: .55 - i * .07, attack: .006, breath: .4, at: 1.4 + i * .085 }); throat(o, [[0, 150], [1, 330]], .16, { a: [420, 700], b: [900, 1400], vol: .5, rough: .5, rate: 40, breath: .2, attack: .01, at: 1.86 });
    },
    shower: (o, v) => { noise(o, 500, 1500, .5, { type: 'lowpass', vol: .5 + .3 * v, q: .5, attack: .09, hold: .06 }); noise(o, 2300, 900, .4, { vol: .3, q: .6, attack: .11 }); },      // in he goes: a swell, no edge
    // Sent by nobody: tick() hears these in what the monkey is doing.
    strain: o => { throat(o, [[0, 120], [.5, 150], [1, 135]], .55, { a: [420, 360], b: [900, 800], vol: .6, rough: .6, rate: 22, breath: .3, attack: .08, hold: .25 }); tone(o, [[0, 640], [.35, 820], [.6, 780], [.85, 1250], [1, 1500]], 0, .5, { vol: .28, type: 'triangle', vib: .05, rate: 19, at: .22, attack: .06 }); squelch(o, .75, .66); noise(o, 900, 260, .1, { vol: .8, q: 1.4, at: .74 }); },
    munch: o => { munch(o, 0, 1); munch(o, .16, .8); },
    yum: o => { hoot(o, 262, .16, 0, .5); hoot(o, 330, .26, .17, .5); },
    step: o => { noise(o, 700, 170, .11, { type: 'lowpass', vol: .9 }); tone(o, 190, 80, .12, { vol: .7, type: 'triangle' }); noise(o, 1500, 800, .03, { vol: .25, q: 1.5, at: .03 }); },
    rumble: o => rumble(o, 0, 1),
    windup: o => { throat(o, [[0, 110], [.7, 230], [1, 260]], .55, { a: [420, 820], b: [900, 1500], vol: .6, rough: .6, rate: 27, breath: .35, attack: .12, hold: .3 }); },
    chuckle: o => { for (let i = 0; i < 4; i++) throat(o, [[0, 210 - i * 12], [1, 150 - i * 10]], .09, { a: [480, 420], b: [1050, 900], vol: .5, at: i * .115, breath: .4, attack: .01 }); },
    snore: o => { throat(o, [[0, 75], [.5, 92], [1, 78]], 1, { a: [380, 460], b: [850, 950], vol: .6, rough: .85, rate: 21, breath: .7, attack: .3, hold: .3 }); tone(o, 620, 460, .5, { vol: .12, at: 1.3, attack: .12 }); },
    thwack: (o, v) => { noise(o, 1300, 260, .07, { vol: 1, q: 1 }); squelch(o, .75, .03); tone(o, 260, 110, .08, { vol: .5, type: 'triangle' }); },
    drip: o => { const f = R(900, 1700); tone(o, f, f * 1.7, .07, { vol: .5 }); tone(o, f * .5, f * .8, .05, { vol: .2, at: .012 }); },
  };
  const SEND = { lamp: .7, drip: .9, win: .6, boom: .5, bossslam: .6, bossroar: .7, boss: .7, bossdown: .5, lock: .7, bosspound: .6, bossroll: .45, bossgas: .45, step: .3, rumble: .35, munch: .3, helmet: .5, flag: .5, smash: .5, die: .5, spray: .25, bite: .3 };
  // a thing that hits as hard as `v` says is heard so; these have a `v` that means something else (a radius, the gut, a boing)
  const OWN = new Set(['boom', 'jump', 'gulp', 'bosshit']);
  function sound(type, x, v, e, dy = 0, later = 0) {
    const far = clamp01(dy / 500), hard = OWN.has(type) ? type === 'boom' ? .55 + .45 * clamp(v / 64, 0, 1) : type === 'bosshit' ? .6 + .4 * clamp01(v / 8) : 1 : .35 + .65 * clamp(v, .1, 1);
    const o = voice(place(x), num(LEVEL[type], 1) * hard * gain * (1 - far) * (1 - .4 * far), far, num(SEND[type], .38)); o.t += later; SOUNDS[type](o, type === 'bosshit' ? clamp01(v / 8) : clamp(v, .1, 1), e);
  }

  const api = {
    /** Browsers only allow sound after a key or a click: call this from one. */
    resume() { if (!boot() || opts.context) return; if (!woken) wake(); if (!idle && ctx.state !== 'running') { const p = ctx.resume(); if (p && p.catch) p.catch(() => {}); } },
    get muted() { return muted; },
    setMuted(m) { muted = !!m; if (N) glide(N.master.gain, muted ? 0 : 1, .02); },
    setVolume(bus, v) { if (!(bus in vol) || !Number.isFinite(+v)) return; vol[bus] = clamp(+v, 0, 1); if (N) glide((bus === 'music' ? N.musVol : N.sfxVol).gain, taper(vol[bus]), .02); },
    getVolume: bus => vol[bus] ?? 0,
    /** 'climb' | 'boss' | 'victory' | 'none': crosses over in about a second, as soon as the track is ready. After the monkey's fall, `victory` comes in where the fanfare ends. */
    music(kind) { if (!band) return; const since = ctx ? ctx.currentTime - (last.bossdown ?? -9) : 9; band.play(kind, kind === 'victory' && since < 3 ? 3.72 - since : 0); },
    /** { climb: [names], boss: [names] }: what there is to choose from; the first is the default */
    themes: band ? { climb: band.themes.climb, boss: band.themes.boss } : { climb: [], boss: [] },
    /** Choose a theme. If that kind is playing it takes over as soon as it is ready (a few seconds, unless it is there already). false: no such theme. */
    setTheme: (kind, name) => band ? band.setTheme(kind, name) : false, getTheme: kind => band ? band.getTheme(kind) : null,
    /** true once sound is on and the track asked for can be heard */
    get ready() { return !!ctx && (!band || band.ready()); },
    get room() { return room; }, get stats() { return stats; }, get tracks() { return band ? { ...band.state, ...band.info } : null; }, get context() { return ctx; }, get output() { return N && N.sum; },
    names: Object.keys(SOUNDS), loadTrack: name => band ? band.load(name) : Promise.resolve(null),
    event(e, cam) {
      if (e) { if (e.type === 'shower') { rain = .45 + .55 * clamp01(e.v ?? 1); dryT = 0; } else if (e.type === 'unshower' || e.type === 'die' || e.type === 'respawn' || e.type === 'win') rain = 0; }
      if (!e || muted || !live() || !Object.hasOwn(SOUNDS, e.type)) return;
      const now = ctx.currentTime, type = e.type === 'splash' && fight && e.v > .7 ? 'thwack' : e.type; if (now - (last[e.type] ?? -9) < (GAP[e.type] || .03)) return;        // (in the arena a big splash is dung hitting a wall)
      const t0 = performance.now(), top = num(cam && cam.y, NaN), dy = ANYWHERE.has(e.type) || !Number.isFinite(top + e.y) ? 0 : Math.max(0, top - e.y, e.y - top - VH); if (dy > 480) return;      // things far outside the view are quiet, dull or silent
      // (after a win over the monkey the lid waits for the fanfare)
      last[e.type] = now; if (e.type === 'win' && N) duck(2.2); try { sound(type, e.x, num(e.v, 1), e, dy, e.type === 'unlock' && now - (last.bossdown ?? -9) < 1 ? 3.7 : 0); } catch (err) { if (!last.oops) { last.oops = 1; console.warn('sound:', e.type, err); } }
      stats.events++; stats.eventMs += performance.now() - t0;
    },
    /** once a frame: the room round the hero, the water, the monkey's private noises, the odd drip */
    tick(dt, world) {
      if (muted || !live()) return; dt = clamp(num(dt, 1 / 60), 0, .25);
      const t0 = performance.now();
      try {
        if (world) {
          if ((roomT -= dt) <= 0) { roomT = .2; feel(world); } if ((bedT -= dt) <= 0) { bedT = .1; beds(world); shower(world); }
          const b = world.boss; if (b) monkey(b, dt, world); else { bossState = null; fight = false; }
        }
        if (!opts.quiet && (dripT -= dt) <= 0) { dripT = R(2.5, 8); sound('drip', R(0, VW), 1, {}, R(0, 300)); }
      } catch (err) { if (!last.oops) { last.oops = 1; console.warn('sound: tick', err); } }
      const ms = performance.now() - t0; stats.ticks++; stats.tickMs += ms; if (ms > stats.tickMax) stats.tickMax = ms;
    },
  };
  /** the band holds back for a moment, so that a fanfare is heard on its own */
  function duck(secs) { const g = N.mus.gain, t = ctx.currentTime; g.cancelScheduledValues(t); g.setTargetAtTime(.25, t, .05); g.setTargetAtTime(1, t + secs, .3); }
  function monkey(b, dt, world) {
    fight = !!b.awake; const s = String(b.state || ''), top = num(world.cam && world.cam.y, 0), dy = Math.max(0, top - num(b.y, 0));
    if (s !== bossState) { bossState = s; if (/squat|pick/.test(s)) dung = true; else if (/reach/.test(s)) dung = false; if (b.awake && dy < 300) { workT = /eat/.test(s) ? 1.1 : /roll/.test(s) ? .9 : 0; if (/pound/.test(s)) sound('windup', b.x, 1, {}, dy); else if (/squat|strain|poop/.test(s)) sound('strain', b.x, 1, {}, dy); else if (/reach|behind|sly|moon/.test(s)) sound('chuckle', b.x, 1, {}, dy); } }
    // what goes on for as long as he does it: feet, chewing, rolling. It moves with him.
    if (b.awake && dy < 480 && (workT -= dt) <= 0) {
      if (/walk/.test(s)) { workT = .36; if (Math.abs(b.x - stepX) > 12) sound('step', b.x, 1, {}, dy); stepX = b.x; }
      else if (/eat/.test(s)) { workT = .4; if (++bites % 5 === 0) sound('yum', b.x, 1, {}, dy); else sound('munch', b.x, 1, {}, dy); }
      else if (/roll/.test(s)) { workT = .13; if (Math.abs(b.x - stepX) > 12) sound('rumble', b.x, 1, {}, dy); stepX = b.x; } else workT = .05;
    }
    if (!b.awake && b.hp > 0 && dy < 480 && !/out|down|dead/.test(s) && (snoreT -= dt) <= 0) { snoreT = 3.6; sound('snore', b.x, 1, {}, dy); }
  }
  return api;
}
