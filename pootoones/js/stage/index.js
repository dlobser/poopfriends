// The stage: a little theatre above the sequencer, and the music video that grows out of it.
// Owns everything inside els.stage, css/stage.css and js/stage/*.
//
//   index.js      (this file) the one canvas and its frame loop, backdrops, the cast and where
//                 everybody stands, playing poses
//   theatre.js    curtains, valance, apron, footlights and the empty-stage invitation, as canvas drawing
//   set.js        the wooden floor and audience drawings, small maths helpers
//   movie.js      movie button, fullscreen, the fading exit button, play state
//   director.js   the never-repeating camera
//   rare.js       who plays only now and then, and when they are next heard
//   lights.js     follow-spot, washes, beams, mirror ball, level glow
//   particles.js  fireworks, confetti, notes, bubbles, fireflies
//   clock.js      what time it is, and the beat
//   dance.js      the choreographer: who does which move, from the notes
//   show.js       who goes, and when (the film's running gag); the finale, the mop, the flies
//   goo.js        the liquid: sprays, puddles, drips
//   poo.js        what becomes of it: flies, the mop (and turds, where there can be no liquid)
//   props.js      their pictures
//   quality.js    adaptive quality: how much to spend on this device
//
// One canvas. Everything on the stage is drawn into a single <canvas> every frame that something
// moves: backdrop, floor, back row, front row, theatre, lights, particles. Its backing store has a
// fixed, capped size, so the browser never has a huge layer to cut into tiles and nothing can show
// half drawn. The camera is the canvas transform. Characters, backdrops and the floor are bitmaps
// made once by the raster cache (js/ui/raster.js): every pose at the size of a wide shot and, for
// whoever the camera goes close to, at close-up size too; the nearest one is picked at draw time.
// A pose swap is a different bitmap; hops and sway are a transform. Only the backdrop dots and the
// film's exit button are DOM. While the film is being recorded (js/export/video.js) holdPicture() keeps
// the canvas and the world at one size, whatever the window, the phone or the quality level does.
//
// Live figures. When the art module has them (art.band, CONTRACT.md) every character is a clay figure that
// band.render() pictures once a frame and actor.draw() puts on this canvas; dance.js says what it does.
// Without them (no WebGL2, or the context was lost) everybody is one of three bitmaps that hops, as in /music:
// that path is complete by itself, and the stage changes over to it in the middle of a song if it must.
// geo.actors always speaks of the pose box (200 x 260, the figure about nine tenths of it), also for a live
// figure: the camera and the lights need not know which it is.
//
// Coordinates. The "world" is the visible stage (the view) in CSS pixels. The picture of the stage
// itself (the "set": backdrop, floor, cast) is a rectangle in the world: the whole view in normal
// mode, a sensibly shaped rectangle in movie mode so a tall phone gets a letterboxed theatre instead
// of a stretched one. Backdrops are 1600x900 with the floor's top edge at y = 640 (PLAN.md section
// 7) and are placed so that edge lands on FLOOR_AT.

import { instSig, faceURL, artOpts, wearsPhoto } from '../ui/sticker.js';
import * as raster from '../ui/raster.js';
import { clamp, rand, pick, chance, floorImage, crowdImage, PALETTE, bezier, tween, EASE_IO } from './set.js';
import { createParticles } from './particles.js';
import { createLights } from './lights.js';
import { createDirector } from './director.js';
import { createMovie } from './movie.js';
import { readScore, ahead } from './rare.js';
import { currentLinks } from '../ui/transport.js';
import { createTheatre } from './theatre.js';
import { createQuality } from './quality.js';
import { now as pageNow, hold as holdClock, isHeld, createBeat } from './clock.js';
import { createDance } from './dance.js';
import { createPoo } from './poo.js';
import { createGoo } from './goo.js';
import { createShow } from './show.js';
import { createProps } from './props.js';

const FLOOR_AT = 0.72;         // floor line, as a fraction of the set's height
const GUEST_MS = 1600;         // how long an auditioned character who is not in the song stays on stage
const RATIO = 200 / 260;       // pose box, width / height
const FEET = 250 / 260;        // where the feet are in the pose box
const PIVOT = 0.96;            // hops and sway turn about this point of the pose box (from the top)
const SET_SHAPE = [0.75, 2.2]; // narrowest and widest set (width / height) in movie mode
const VIO = '#2B1055', MID = '#5B2A9D', TAN = '#cf8250', PAPER = '#FFF8E7';
const RAD = Math.PI / 180;
const STANDS = 0.9;             // how much of its pose box a figure fills, top to toe
const BODILY = new Set(['fart', 'splat', 'plop', 'gurgle', 'pellets']);      // engines of js/audio/voices.js that a puff goes with (not the porcelain)
const NOT_BODILY = new Set(['keytar', 'organ', 'meow']);     // and families that make none, where the engine is not known
const POSES = ['idle', 'play1', 'play2'];

// The moves, as keyframes [at, lift (share of the height), stretch x, stretch y, turn]; `ease` shapes
// each stretch between two keyframes, the way a CSS animation's timing function does.
const MOVES = {
  hop: { ms: 340, ease: bezier(0.3, 0.7, 0.4, 1), k: [[0, 0, 1.14, 0.82, 0], [0.38, -0.17, 0.92, 1.12, 1], [0.72, 0, 1.08, 0.92, 0], [1, 0, 1, 1, 0]] },      // turn x the character's own tilt
  hopcalm: { ms: 340, ease: bezier(0, 0, 0.58, 1), k: [[0, 0, 1.05, 0.95, 0], [0.45, -0.06, 1, 1, 0], [1, 0, 1, 1, 0]] },
  enter: { ms: 550, ease: bezier(0.3, 1.2, 0.5, 1), k: [[0, 0.6, 0.35, 0.35, -16], [0.5, -0.16, 0.96, 1.08, 0], [0.78, 0, 1.1, 0.9, 0], [1, 0, 1, 1, 0]] },
  leave: { ms: 380, ease: bezier(0.42, 0, 1, 1), k: [[0, 0, 1, 1, 0], [0.35, -0.18, 0.94, 1.1, 0], [1, 0.7, 0.2, 0.2, 14]] },
};
const PLACE = bezier(0.3, 1.35, 0.5, 1), SLIDE = bezier(0.3, 0.9, 0.3, 1);

export function init(app) {
  const { els, art, store, bus, model, audio } = app;
  const stage = els.stage;
  const backdrops = art.BACKDROPS;
  const mq = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)');
  let calm = !!mq?.matches;      // read once a frame (and when it changes): asking the media query is not free
  mq?.addEventListener?.('change', () => { calm = mq.matches; });
  const reduced = () => calm;

  stage.innerHTML = '<div class="view"><canvas class="cv" aria-hidden="true"></canvas></div><div class="pips"></div>';
  const view = stage.querySelector('.view'), cv = stage.querySelector('.cv'), pips = stage.querySelector('.pips');
  const ctx = cv.getContext('2d', { alpha: false });

  // Shared with the director, lights and particles; layout() keeps it current.
  const geo = { W: 0, H: 0, set: { x: 0, y: 0, w: 0, h: 0 }, floorY: 0, cw: 0, vd: 0, ah: 0, ext: 0, actors: new Map(), night: false, movie: false };

  // Cool mode (js/core/cool.js), and never while a film is being recorded: that is over in a minute, and it is kept.
  let holding = null;            // the fixed picture of a recording (holdPicture)
  const cool = () => !!app.cool?.on() && !holding;
  const quality = createQuality({ onChange: () => { layout(); syncFireflies(); }, cool });
  bus.on('cool', () => quality.cooled());
  const cfg = () => quality.cfg();
  const particles = createParticles({ reduced, cfg });
  const lights = createLights({ geo, audio, reduced, cfg });
  const theatre = createTheatre({ geo, reduced });
  const director = createDirector({ geo, lights, reduced, onCut: (shot) => {
    // whoever the shot is about gets a close-up bitmap at once; neighbours get theirs when they are seen in the frame
    const ids = shot.subjects ?? [];
    poseTick = null;             // and in cool mode everybody is taken at once, at the size of the new shot
    for (const id of ids) closeUp(id, 4);
    planPatch(shot);
  },
  // someone who seldom plays is about to: their close-up is made before the cut
  prepare: (ids) => { for (const id of ids) closeUp(id, 4); },
  ready: (ids) => ids.every(closeReady),
  });
  // ---------- the clay figures, the beat, and what they leave behind ----------
  const band = () => { const b = globalThis.__stageBand ?? art.band; return b?.ok ? b : null; };       // (__stageBand: dev/stage.html's stand-in)
  let liveWas = !!band();
  const beat = createBeat();
  const prop = createProps(art, () => wake());
  const goo = createGoo({ geo, cfg, reduced });
  const poo = createPoo({ goo, geo, prop, cfg, reduced, onLand: (t, x, y) => { if (t.size * geo.set.h > 14) particles.puff(x, y, t.size * geo.set.h * 2.2, chance(0.5) ? 1 : -1, 0.8); } });
  const dance = createDance({ moves: () => band()?.MOVES, beat, familyOf: (ch) => model.familyOf(ch), onDrop: dropped,
    suits: (id) => { const r = band()?.REPERTOIRE, a = actors.get(id); return r ? r[a?.inst.character] ?? r[a?.pup?.id] ?? null : null; } });
  const show = createShow({ dance, beat, poo, film: () => geo.movie, recording: () => !!holding, stare: (id, at, till) => director.stare(id, -(dance.who(id)?.face ?? 1), at, till, pageNow()) });
  let part01 = 0;                // how far into the whole song we are
  const bodily = (inst) => {
    const p = inst.kind === 'sample' ? null : audio.PRESETS?.[inst.preset];
    return p?.engine ? BODILY.has(p.engine) : inst.kind !== 'sample' && !NOT_BODILY.has(model.familyOf(inst.character));
  };
  const tall = (a) => a.pup?.size?.tall ?? a.pup?.size?.h ?? 1;
  // The figure of an actor; made when it is first wanted.
  function puppet(a) {
    const b = band();
    if (!b) return null;
    if (a.pup && a.pupOf === b) return a.pup;
    try { a.pup = b.actor({ character: a.inst.character, ...artOpts(a.inst), bare: wearsPhoto(a.inst) }); a.pupOf = b; a.photo = undefined; } catch (err) { if (!a.moaned) console.error('[stage] no figure', err); a.moaned = true; a.pup = null; }
    return a.pup;
  }
  const letGo = (a) => { try { a.pup?.release?.(); } catch { /* it is gone either way */ } a.pup = null; };
  // Canvas-independent place of a spot of the figure: world pixels. (bum, head, mouth, feet; from its last picture)
  function spotOf(a, name, now = pageNow()) {
    const x = a.x.at(now), feet = a.feet.at(now), h = (a.w.at(now) / RATIO) * STANDS, k = h / tall(a), s = a.pup?.spots?.[name], f = dance.who(a.inst.id)?.face ?? 1;
    return s && Number.isFinite(s.x) ? { x: x + s.x * k, y: feet - s.y * k, h } : { x: x - f * h * 0.16, y: feet - h * 0.26, h };
  }
  function puffFrom(id, big = 1) {
    const a = actors.get(id);
    if (!a?.pup || reduced() && big < 1.2) return;
    // From behind: when they face us that is hidden, so it comes out at the side they have turned away from.
    const s = spotOf(a, 'bum'), x0 = a.x.at(), off = s.x - x0, dir = Math.abs(off) > s.h * 0.05 ? Math.sign(off) : -(dance.who(id)?.face ?? 1);
    particles.puff(x0 + dir * Math.max(Math.abs(off), s.h * 0.23), s.y, s.h, dir, big);
  }
  // Where it comes out of him, asked on every frame of a spray: fractions of the set (goo.js). Like the puffs: from behind if we
  // see him from behind, and otherwise past the side he has turned away from.
  function nozzle(a) {
    const o = { x: 0, y: 0, d: 0, dir: 1, toUs: false };
    return () => {
      if (actors.get(a.inst.id) !== a || !a.pup) return null;
      const s = spotOf(a, 'bum'), x0 = a.x.at(), off = s.x - x0, back = !!a.pup.spots?.back, set = geo.set;
      o.dir = Math.abs(off) > s.h * 0.05 ? Math.sign(off) : -(dance.who(a.inst.id)?.face ?? 1);
      o.toUs = back && Math.abs(off) < s.h * 0.12;
      o.x = ((o.toUs ? s.x : x0 + o.dir * Math.max(Math.abs(off), s.h * 0.19)) - set.x) / set.w; o.y = (s.y - set.y) / set.h; o.d = (a.feet.at() + s.h * (o.toUs ? 0.02 : -0.01) - set.y) / set.h;
      return o;
    };
  }
  let loudness = 1;              // how many notes there are on this beat: a spray on a loud one is stronger
  // dance.js: it comes out now. q: { air, k } which of this visit; p: the visit.
  function dropped(id, q, p, late) {
    const a = actors.get(id);
    if (!a) return;
    puffFrom(id, q.air ? 1.9 : 1.3);
    if (q.air) return;
    if (goo.ok) { goo.spray({ from: nozzle(a), row: a.row, character: a.inst.character, tall: spotOf(a, 'bum').h / geo.set.h, force: p.big * (q.k ? 0.7 : 1) * (p.finale ? 1.35 : 1) * (geo.movie ? 1 : 0.5) * loudness, late: Math.min(0.03, late * beat.secs()) }); wake(); return; }
    const s = spotOf(a, 'bum'), face = dance.who(id)?.face ?? 1, st = poo.styleOf(a.inst.character), n = q.k ? Math.ceil(st.n / 2) : st.n;
    for (let i = 0; i < n; i++) poo.drop({ x: s.x - face * i * 0.01 * s.h, y: s.y, ground: a.feet.at() + s.h * 0.035, h: s.h, row: a.row, side: -face, character: a.inst.character, big: p.big, small: q.k ? 0.72 : 1, late: Math.min(0.03, late * beat.secs()) });
    wake();
  }
  // On twos, the way clay is filmed: in cool mode the figures are struck a fixed number of times a BEAT, so that a pose lands on it whatever the tempo, and that
  // is eight to twelve a second or so. In between they hold still. ("The characters don't necessarily need to be full motion", the owner, 2026-12-29.)
  let poseTick = null, poseWho = '', poseAt = 0;
  const strikes = () => { const secs = beat.secs(); let best = 4; for (const n of [4, 6, 8, 12, 16, 24]) if (n / secs <= 12.5) best = n; return best; };
  // Every figure in the picture, told what to do and pictured. Before the canvas is drawn.
  function pose(now, dt) {
    const b = band();
    if (!b) return;
    const acts = dance.frame(now), zoom = camera ? camera.z : 1, list = [];
    let top = 0;
    const one = (a, id) => {
      const pup = puppet(a);
      if (!pup) return;
      const h = (a.w.at(now) / RATIO) * STANDS;
      a.inShot = seen(a, now) || dance.busy(id);
      if (!a.seen) { a.seen = true; if (a.hopIn && started) { a.move = 'enter'; a.moveAt = now; } }
      let s = acts.get(id) ?? { move: 'idle', phase: 0, energy: 0.5, face: 1, lean: 0, hit: 99, look: { x: 0, y: 0 } };
      if (a.move === 'enter' || a.move === 'leave') {
        const u = (now - a.moveAt) / goMs(a.move);
        if (u >= 1 && a.move === 'enter') a.move = '';
        else if (b.MOVES?.[a.move]) s = { ...s, move: a.move, phase: clamp(u, 0, 0.999) };
      }
      if (wearsPhoto(a.inst)) { const pic = faceOf(a); if (pic !== a.photo) { a.photo = pic; pup.photo?.(pic ?? null); } }
      if (!a.inShot) return;
      pup.set(s);
      a.act = s;
      top = Math.max(top, h * zoom * scale);
      list.push(pup);
    };
    for (const a of leaving) one(a, a.inst.id);
    for (const id of order) { const a = actors.get(id); if (a) one(a, id); }
    let held = false;
    if (cool()) {
      const tick = Math.floor(beat.at(now) * strikes() + 0.02), who = list.map((p) => p.no ?? '-').join();
      held = tick === poseTick && who === poseWho;      // (somebody new in the picture has to be taken)
      if (!held) { poseTick = tick; poseWho = who; dt = Math.min(0.12, (now - poseAt) / 1000); poseAt = now; }
    }
    if (list.length && showCast && !held) b.render(list, { time: now / 1000, dt, all: cool(), px: Math.min(cfg().tall, Math.max(24, Math.round(top))), quality: quality.level() });
  }
  const goMs = (m) => (reduced() ? 200 : band()?.MOVES?.[m] ? clamp((band().MOVES[m].beats || 2) * 420, 420, 1300) : MOVES[m].ms);
  // Is any of it in the picture? (with room for a jump)
  function seen(a, now) {
    if (!camera) return true;
    const x = a.x.at(now), feet = a.feet.at(now), w = a.w.at(now), h = w / RATIO, reach = camera.r ? Math.hypot(geo.W, geo.H) / (2 * camera.z) : 0;
    return Math.abs(x - camera.x) <= (reach || geo.W / (2 * camera.z)) + h * 0.6 && Math.abs(feet - h * 0.5 - camera.y) <= (reach || geo.H / (2 * camera.z)) + h * 0.8;
  }

  raster.idleOnly(() => audio.isPlaying());

  let scale = 1;                 // canvas pixels per CSS pixel
  let showCast = true;           // testers can hide the cast

  // ---------- backdrops ----------
  // Each backdrop has a small bitmap (made when there is time, so a swipe always has something to
  // show) and a full-size one that is only kept for the backdrop on show.
  const backs = backdrops.map((b, i) => {
    const pip = document.createElement('button');
    pip.className = 'pip';
    pip.dataset.b = i;
    pip.setAttribute('aria-label', `Backdrop ${i + 1}`);
    pip.innerHTML = '<i></i>';
    pips.append(pip);
    return { url: '', lo: null, hi: null, was: null };
  });
  const backURL = (i) => (backs[i].url ||= backdrops[i].url);
  let backPx = 0;
  let shown = -1;          // the backdrop on show (the movie may wander away from the saved one)
  let swipeDir = 0;
  const move = { prev: -1, how: 'none', dir: 1, t0: 0, ms: 0 };       // the change of backdrop in progress
  const dim = tween(0, EASE_IO);
  const savedBack = () => Math.max(0, backdrops.findIndex((b) => b.id === store.get().backdrop));

  function sprite(src, w, h, prio) {
    const e = raster.sprite(src, w, h, prio);
    if (e.state !== 'ready' && e.state !== 'failed') raster.ready(e).then(wake);
    return e;
  }
  const usable = (e) => (e && e.state === 'ready' && e.bmp ? e : null);
  // A bitmap that would not come out is resting (js/ui/raster.js): ask for it again when it has rested,
  // and look in on it until then, so that nothing stays missing for good.
  let restTimer = 0;
  function nudge(e) {
    if (!e || e.state !== 'failed') return;
    if (raster.again(e)) raster.ready(e).then(wake);
    else if (!restTimer) restTimer = setTimeout(() => { restTimer = 0; wake(); }, 1500);
  }
  // The same for one the cache has let go: it is made again (at the size it came out at last time).
  function renew(e, prio = 4) {
    if (e && e.state === 'gone') return sprite(e.src, e.w, e.h, prio);
    nudge(e);
    return e;
  }

  function wantBack(i, full, prio) {
    const b = backs[i];
    if (!b || !backPx) return;
    const lo = Math.max(320, Math.ceil(backPx / 2 / 160) * 160);
    if (!near(b.lo, lo, 0.7, 2.1)) b.lo = sprite(backURL(i), lo, lo * 0.5625, full ? prio - 1 : prio);
    else raster.hurry(b.lo, full ? prio - 1 : prio);
    if (full && near(b.hi, backPx, 0.8, 1.6)) raster.hurry(b.hi, prio);
    if (full && !near(b.hi, backPx, 0.8, 1.6)) {
      if (usable(b.hi)) b.was = b.hi;
      b.hi = sprite(backURL(i), backPx, backPx * 0.5625, prio);
    }
  }
  function backBitmap(i) {
    const b = backs[i];
    if (!b) return null;
    const e = usable(b.hi) ?? usable(b.was) ?? usable(b.lo);
    if (e) raster.touch(e);
    if (usable(b.hi)) b.was = null;
    else if (i === shown) { b.hi = renew(b.hi, 5); if (!e) b.lo = renew(b.lo, 5); }      // the one on show is never left without a picture
    return e;
  }

  // A sharp piece of backdrop for a close shot. The whole backdrop is kept at the size of the widest
  // shot, which goes soft when the camera is four or five times closer. So when the director cuts to
  // a close shot, the part of the backdrop that shot will look at is drawn again at the size it is
  // shown (off the main thread where the browser can) and laid over the soft one when it is ready.
  // Only at full quality, and given up for good if this device takes too long over it.
  const patch = { cur: null, next: null, slow: 0, off: false };
  const svgOf = [];
  function planPatch(shot) {
    if (patch.next) { raster.release(patch.next.e); patch.next = null; }
    const budget = Math.min(cfg().patch, raster.LIMIT.patch), base = shown >= 0 ? backBitmap(shown) : null;
    if (!backURL(Math.max(0, shown)).startsWith('data:image/svg')) return;      // a scene that is a photograph of clay cannot be drawn again sharper
    if (!geo.movie || !shot || !budget || patch.off || !base || move.how !== 'none') return;
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9, zMax = 0;
    for (const u of [0, 0.5, 1]) {                         // where the shot looks, from its start to its end
      const p = shot.pose(u, u * shot.secs), hw = geo.W / (2 * p.z), hh = geo.H / (2 * p.z), r = Math.abs(p.r) > 1 ? Math.hypot(hw, hh) : 0;
      x0 = Math.min(x0, p.x - Math.max(hw, r)); x1 = Math.max(x1, p.x + Math.max(hw, r));
      y0 = Math.min(y0, p.y - Math.max(hh, r)); y1 = Math.max(y1, p.y + Math.max(hh, r));
      zMax = Math.max(zMax, p.z);
    }
    const mx = (x1 - x0) * 0.08, my = (y1 - y0) * 0.08, { set } = geo;
    x0 = Math.max(x0 - mx, set.x, back.x); x1 = Math.min(x1 + mx, set.x + set.w, back.x + back.w);
    y0 = Math.max(y0 - my, set.y, back.y); y1 = Math.min(y1 + my, geo.floorY + 2, back.y + back.h);
    if (x1 - x0 < 8 || y1 - y0 < 8 || (x1 - x0) * (y1 - y0) > set.w * set.h * 0.6) return;
    const has = base.w / back.w;                           // backdrop pixels per world pixel that the soft one has
    let k = zMax * scale;
    k = Math.min(k, Math.sqrt(budget / ((x1 - x0) * (y1 - y0))));
    if (k < has * 1.5) return;                             // not enough sharper to be worth it
    const pw = Math.max(16, Math.round((x1 - x0) * k)), ph = Math.max(16, Math.round((y1 - y0) * k));
    if (!svgOf[shown]) { const url = backURL(shown), at = url.indexOf(','); svgOf[shown] = [url.slice(0, at + 1), decodeURIComponent(url.slice(at + 1))]; }
    const [head, svg] = svgOf[shown], f = (n) => n.toFixed(2);
    const box = `viewBox="${f((x0 - back.x) / back.w * 1600)} ${f((y0 - back.y) / back.h * 900)} ${f((x1 - x0) / back.w * 1600)} ${f((y1 - y0) / back.h * 900)}" preserveAspectRatio="none"`;
    const cut = svg.replace(/viewBox="[^"]*"/, box).replace(/\spreserveAspectRatio="xMidYMid slice"/, '');
    if (cut === svg) return;
    patch.next = { e: sprite(head + encodeURIComponent(cut), pw, ph, 4), x: x0, y: y0, w: x1 - x0, h: y1 - y0, i: shown, asked: pageNow(), t0: 0 };
  }
  function dropPatches() {
    for (const k of ['cur', 'next']) { if (patch[k]) raster.release(patch[k].e); patch[k] = null; }
  }
  // Lay the sharp piece over the soft backdrop when it covers everything the camera sees of the set.
  function drawPatch(c, now) {
    const n = patch.next;
    if (n && n.e.state === 'ready') {
      const took = now - n.asked;
      patch.slow = took > 900 ? patch.slow + 1 : 0;
      if (patch.slow >= 3) patch.off = true;               // this device is too slow at it: soft backdrops from now on
      if (patch.cur) raster.release(patch.cur.e);
      patch.cur = n; patch.next = null; n.t0 = now;
    } else if (n && (n.e.state === 'failed' || n.e.state === 'gone')) patch.next = null;
    const p = patch.cur;
    if (!p || !camera) return;
    if (p.e.state === 'ready') raster.touch(p.e);
    if (p.i !== shown || p.e.state !== 'ready' || !p.e.bmp) { raster.release(p.e); patch.cur = null; return; }
    const hw = geo.W / (2 * camera.z), hh = geo.H / (2 * camera.z), r = Math.abs(camera.r) > 1 ? Math.hypot(hw, hh) : 0, { set } = geo;
    const vx0 = Math.max(camera.x - Math.max(hw, r), set.x), vx1 = Math.min(camera.x + Math.max(hw, r), set.x + set.w);
    const vy0 = Math.max(camera.y - Math.max(hh, r), set.y), vy1 = Math.min(camera.y + Math.max(hh, r), geo.floorY);
    if (vx0 < p.x - 0.5 || vx1 > p.x + p.w + 0.5 || vy0 < p.y - 0.5 || vy1 > p.y + p.h + 0.5) return;
    raster.touch(p.e);
    c.globalAlpha = Math.min(1, (now - p.t0) / 180);
    c.drawImage(p.e.bmp, p.x, p.y, p.w, p.h);
    c.globalAlpha = 1;
  }

  // how: 'none' | 'slide' (a swipe or a pip) | 'fade' (the movie changing scenery)
  function showBack(i, how = 'none', dir = 1) {
    if (i === shown || !backs[i]) return;
    const prev = shown;
    shown = i;
    [...pips.children].forEach((pip, k) => pip.classList.toggle('on', k === i));
    geo.night = !!backdrops[i].night;
    stage.classList.toggle('night', geo.night);
    particles.setNight(geo.night);
    wantBack(i, true, 6);
    dropPatches();
    const now = pageNow();
    if (prev < 0 || how === 'none') { move.how = 'none'; dim.set(geo.night ? 0.24 : 0); }
    else {
      Object.assign(move, { prev, how, dir, t0: now, ms: how === 'fade' ? (reduced() ? 2400 : 1500) : 480 });
      dim.go(geo.night ? 0.24 : 0, 0.9, now);
    }
    syncFireflies();
    wake(move.how === 'none' ? 0 : move.ms + 60);
  }
  function setBack(i, dir) {
    const n = backdrops.length, k = ((i % n) + n) % n;
    swipeDir = dir ?? (k > shown ? 1 : -1);
    if (!store.update((p) => { p.backdrop = backdrops[k].id; }, 'backdrop', { undo: false })) showBack(k, 'slide', swipeDir);
  }
  pips.addEventListener('click', (e) => {
    const pip = e.target.closest('.pip');
    if (pip) setBack(+pip.dataset.b);
  });
  let swipe = null;
  stage.addEventListener('pointerdown', (e) => { swipe = e.target.closest('.pip,.mx') ? null : { x: e.clientX, y: e.clientY, id: e.pointerId }; });
  stage.addEventListener('pointerup', (e) => {
    if (!swipe || swipe.id !== e.pointerId) return;
    const dx = e.clientX - swipe.x, dy = e.clientY - swipe.y;
    swipe = null;
    if (Math.abs(dx) > 36 && Math.abs(dx) > Math.abs(dy) * 1.2) setBack(shown + (dx < 0 ? 1 : -1), dx < 0 ? 1 : -1);
  });
  stage.addEventListener('pointercancel', () => { swipe = null; });

  // ---------- the cast ----------
  // An actor: { inst, sig, src: { pose: url }, spr: { pose: { wide: slot, close: slot } }, x, feet, w
  // (tweens), row, pose, flip, turns, timer, move, moveAt, tilt, swayT, swayD, calmAt, hopIn, seen, ghost }
  const actors = new Map();     // instrument id -> actor
  const guests = new Map();     // instrument id -> timeout
  const leaving = [];           // actors hopping off
  let order = [];               // instrument ids, left to right
  let wideZ = 1;                // zoom of the widest shot
  const warmed = new Set();     // instrument looks and sizes already handed to the raster cache

  // Everyone who makes a sound: the showing part, or every part of the current song while link play is on
  // (so nobody pops in and out between parts).
  function castOf(p) {
    const used = new Set(model.usedInstrumentIds(model.currentSong(p)));
    if (p.chainOn) {
      for (const id of new Set(currentLinks(p))) {
        const song = model.getSong(p, id);
        if (song) for (const inst of model.usedInstrumentIds(song)) used.add(inst);
      }
    }
    return p.instruments.filter((i) => used.has(i.id));
  }

  const poseSrc = (inst) => Object.fromEntries(POSES.map((name) => [name, art.poseURL(inst.character, name, artOpts(inst))]));

  function makeActor(inst, hopIn) {
    return {
      inst, sig: instSig(inst), srcs: null, get src() { return (this.srcs ??= poseSrc(inst)); },      // (asked for only when a bitmap is wanted: they may have to be made)
      spr: Object.fromEntries(POSES.map((name) => [name, { wide: { want: null, have: null }, close: { want: null, have: null } }])),
      x: tween(0, PLACE), feet: tween(0, PLACE), w: tween(0, PLACE), row: 0, placed: false,
      pose: 'idle', flip: chance(0.5), turns: 0, timer: 0,
      move: '', moveAt: 0, tilt: chance(0.5) ? -5 : 5, swayT: rand(2200, 3400), swayD: rand(3000), calmAt: 0,
      hopIn, seen: false, ghost: null, px: 0, pup: null, photo: undefined, inShot: true,
    };
  }

  // A slot shows one bitmap and may be waiting for a better one.
  // A bitmap that is already there (or on its way) is kept when it is near enough the size wanted: a
  // quality step or a small resize must not send the whole band back to be redrawn in the middle of a song.
  // (aw is the width that was asked for: a bitmap that had to be made smaller than that is not asked for again)
  const alive = (e) => !!e && e.state !== 'gone' && e.state !== 'failed';
  const near = (e, px, lo = 0.85, hi = 1.7) => alive(e) && e.aw >= px * lo && e.aw <= px * hi;
  function aim(a, name, kind, px, prio) {
    const slot = a.spr[name][kind], w = slot.want;
    if (near(w, px)) { raster.hurry(w, prio); return; }
    slot.want = sprite(a.src[name], px, Math.round(px / RATIO), prio);
  }
  function held(slot, always) {
    const w = slot.want;
    if (w && w.state === 'ready') slot.have = w;
    else if (w && w.state === 'gone') slot.want = always ? sprite(w.src, w.w, w.h, 4) : null;      // the cache let it go: a wide one is made again, a close-up when the camera next comes near
    else if (w && w.state === 'failed') { if (always) nudge(w); else slot.want = null; }           // it would not come out: a wide one is tried again after a rest
    if (slot.have && slot.have.state !== 'ready') slot.have = null;          // the cache let it go
    return slot.have;
  }
  // The bitmap for an actor's pose that is nearest to `px` wide on the canvas.
  function bitmap(a, name, px) {
    const s = a.spr[name], wide = held(s.wide, true), close = held(s.close, false);
    if (close && (!wide || px > wide.w * 1.15)) return close;
    return wide ?? close;
  }
  function closePx() {
    const need = Math.min(geo.W / 0.95, (geo.H / 0.8) * RATIO);        // as wide as a head-and-shoulders close-up shows it
    return Math.min(raster.posePx(need * 0.9, scale), raster.ladderBelow(Math.min(cfg().close, raster.LIMIT.close)));
  }
  // Has this character everything a close-up needs, in every pose? (What is missing is asked for again.)
  function closeReady(id) {
    const a = actors.get(id);
    if (!a) return false;
    if (band()) return true;
    if (closePx() <= a.px * 1.15) return POSES.every((name) => held(a.spr[name].wide, true));
    let ok = true;
    for (const name of POSES) {
      const w = a.spr[name].close.want;
      if (w && w.state === 'ready') { raster.touch(w); continue; }
      if (w && w.state === 'failed') continue;                         // it will not come out: the wide one has to do
      ok = false;
    }
    if (!ok) closeUp(id, 4);
    return ok;
  }
  // The camera is going close to this character: have its big bitmaps made (the pose on show first).
  // `only`: just that pose (someone at the edge of a shot gets the pose it is showing, not all three).
  function closeUp(id, prio = 3, only = '') {
    const a = actors.get(id), g = geo.actors.get(id);
    if (!a || !g || !geo.movie || band()) return;
    const px = closePx();
    if (px <= a.px * 1.15) return;
    for (const name of POSES) if (!only || name === only) aim(a, name, 'close', px, name === a.pose ? prio + 1 : prio);
  }

  function renderActors() {
    const p = store.get();
    const cast = castOf(p);
    const have = new Set(cast.map((i) => i.id));
    for (const id of guests.keys()) {
      const inst = model.getInstrument(p, id);
      if (inst && !have.has(id)) cast.push(inst);
    }
    const keep = new Map(cast.map((i) => [i.id, i]));
    const before = order.join();
    const now = pageNow();
    for (const [id, a] of actors) {
      const inst = keep.get(id);
      if (inst && a.sig === instSig(inst)) continue;
      actors.delete(id);
      clearTimeout(a.timer);
      if (inst) {                                           // new look: swapped in place, no fanfare
        const next = makeActor(inst, false);
        if (band()) letGo(a); else next.ghost = a;
        for (const k of ['x', 'feet', 'w']) next[k].set(a[k].target());
        next.row = a.row; next.placed = true; next.px = 0;
        actors.set(id, next);
      } else {                                              // left the song: a little hop off
        a.move = 'leave'; a.moveAt = now;
        leaving.push(a);
      }
    }
    for (const inst of cast) {
      let a = actors.get(inst.id);
      if (!a) {
        a = makeActor(inst, true);
        actors.set(inst.id, a);
      }
      a.inst = inst;
    }
    order = cast.map((i) => i.id);
    dance.cast(cast.map((i) => ({ id: i.id, character: i.character })));
    stage.classList.toggle('empty', !order.length);
    placeActors();
    if (geo.movie && order.join() !== before) director.reframe();
    // everybody else in the band box gets a bitmap made when there is time, so an audition pops straight on
    const px = actors.size && !band() ? Math.max(...[...actors.values()].map((a) => a.px)) : 0;
    if (px) {
      for (const inst of p.instruments) {
        const key = `${instSig(inst)}|${px}`;
        if (actors.has(inst.id) || warmed.has(key)) continue;
        warmed.add(key);
        const src = poseSrc(inst);
        for (const name of POSES) raster.sprite(src[name], px, Math.round(px / RATIO), 0);
      }
    }
    dropFaces(p);
    wake();
  }

  // Where everybody stands. One zig-zag line: neighbours alternate between the front and the back of
  // the floor, so a big cast can stand close together and every face still shows. With room to
  // spare they spread out; when it gets crowded the back row is lifted further and all shrink a bit.
  function arrange(n) {
    const { set, floorY, cw, vd, ah } = geo;
    if (!n || !set.w) return [];
    const depth = set.y + set.h - ah - floorY;                       // the visible floor, back to front
    const room = set.w - 2 * cw - Math.min(24, set.w * 0.03);
    const liftMax = depth * 0.58;
    const front = n < 3 ? floorY + depth * 0.5 : floorY + depth * 0.7;
    const head = (feet, k) => (feet - set.y - vd * 1.15) / (FEET * k);   // tallest that stays under the valance
    const hMax = Math.min(set.h * 0.6, head(front, 1));
    let w = Math.min(hMax * RATIO, room / (1 + (n - 1) * 0.5)), tight = false;
    if (n >= 4) {
      // packed: neighbours overlap by more than a head, so the back row must clear the front row's heads
      const w2 = Math.min(hMax * RATIO, (liftMax / 0.42) * RATIO, room / (1 + (n - 1) * 0.33));
      if (w2 > w * 1.08) { w = w2; tight = true; }
    }
    const h = w / RATIO;
    const pitch = n > 1 ? clamp((room - w) / (n - 1), w * 0.3, w * 0.82) : 0;
    const lift = n < 3 ? 0 : tight ? liftMax : depth * clamp(0.5 - (pitch / w - 0.5) * 1.3, 0.14, 0.5);
    const cx = set.x + set.w / 2;
    const out = [];
    for (let i = 0; i < n; i++) {
      const back = n >= 3 && i % 2 === 0, k = back ? 0.9 : 1;
      out.push({ x: cx + (i - (n - 1) / 2) * pitch, feet: back ? front - lift : front, w: w * k, h: h * k, row: back ? 1 : 0 });
    }
    return out;
  }

  // snap: jump to the new places (a resize, entering or leaving the film) instead of gliding
  function placeActors(snap = false) {
    const spots = arrange(order.length);
    const now = pageNow(), secs = reduced() ? 0.01 : 0.5;
    geo.actors.clear();
    // Live figures keep their different heights, but not quite: a duck next to an elephant would be a dot.
    const on = !!band() && order.every((id) => { const a = actors.get(id); return a && puppet(a); });
    const most = on ? Math.max(...order.map((id) => tall(actors.get(id)))) : 1;
    if (on) order.forEach((id, i) => { if (spots[i]) { const k = Math.pow(tall(actors.get(id)) / most, 0.62); spots[i].w *= k; spots[i].h *= k; } });
    order.forEach((id, i) => {
      const a = actors.get(id), g = spots[i];
      if (!a || !g) return;
      for (const k of ['x', 'feet', 'w']) { if (snap || !a.placed) a[k].set(g[k]); else a[k].go(g[k], secs, now); }
      a.placed = true;
      a.row = g.row;
      // bitmaps the size of the widest shot; the pose on show first
      const px = raster.posePx(g.w * wideZ, scale);
      a.px = px;
      if (!on) for (const name of POSES) aim(a, name, 'wide', px, name === a.pose ? 5 : 3);
      geo.actors.set(id, { ...g, character: a.inst.character });
    });
    lights.layout();
  }

  // One character plays one note: swap between the two playing poses, squash and hop, settle back.
  function hit(id, ms) {
    const a = actors.get(id);
    if (!a) return;
    a.flip = !a.flip;
    a.pose = a.flip ? 'play1' : 'play2';
    a.turns++;
    a.move = reduced() ? 'hopcalm' : 'hop';
    a.moveAt = pageNow();
    clearTimeout(a.timer);
    a.timer = setTimeout(() => { a.pose = 'idle'; wake(); }, clamp(ms * 0.95, 180, 640));
    if (a.pup && bodily(a.inst)) puffFrom(id);
    sparkle(id);
    wake();
  }

  // Notes float up from whoever plays; the witch's cauldron bubbles.
  function sparkle(id) {
    const g = geo.actors.get(id);
    if (!g || (document.hidden && !isHeld())) return;
    if (g.character === 'witch') particles.bubbles(g.x, g.feet - g.h * 0.24, g.h, geo.movie ? 4 : 2);
    else if (chance(cfg().note[geo.movie ? 1 : 0] * (band() && bodily(actors.get(id).inst) ? 0.4 : 1))) {
      const col = art.CHARACTERS[g.character]?.color;
      particles.note(g.x + rand(-0.2, 0.2) * g.w, g.feet - g.h * rand(0.78, 0.95), g.h, col && col !== PAPER && chance(0.6) ? col : pick(PALETTE.slice(0, 6)));
    }
  }

  // ---------- face photos (the cat) ----------
  // Each snapshot becomes one small round picture, made once; a hit picks another one.
  const faces = new Map();      // blob key -> { cv } once loaded, { cv: null } while loading or when it is gone
  function facePic(key) {
    let f = faces.get(key);
    if (f) return f.cv;
    f = { cv: null };
    faces.set(key, f);
    faceURL(app, key).then((url) => {
      if (!url || faces.get(key) !== f) return;
      const img = new Image();
      img.decoding = 'async';
      img.src = url;
      const done = () => {
        if (faces.get(key) !== f || !img.naturalWidth) return;
        const c = document.createElement('canvas'), n = 192, x = c.getContext('2d');
        c.width = c.height = n;
        x.beginPath(); x.arc(n / 2, n / 2, n / 2, 0, Math.PI * 2); x.clip();
        x.fillStyle = PAPER; x.fillRect(0, 0, n, n);
        const side = Math.min(img.naturalWidth, img.naturalHeight);         // cover: the middle square
        x.drawImage(img, (img.naturalWidth - side) / 2, (img.naturalHeight - side) / 2, side, side, 0, 0, n, n);
        f.cv = c;
        wake();
      };
      (img.decode ? img.decode() : Promise.reject()).then(done, () => { if (img.complete) done(); else img.onload = done; });
    });
    return null;
  }
  function dropFaces(p) {
    if (overHad.size > 48) overHad.clear();
    if (!faces.size) return;
    const live = new Set();
    for (const inst of p.instruments) for (const key of inst.faces ?? []) live.add(key);
    for (const [key, f] of [...faces]) if (!live.has(key)) { if (f.cv) f.cv.width = f.cv.height = 0; faces.delete(key); }      // (emptied, not just dropped: a phone counts a canvas until it is collected)
  }
  // The bit of a photo animal's head drawn over its photo (art.faceOverURL), as a small bitmap about as
  // sharp as the pose it goes on. Null until it is ready (the photo shows without it for a moment).
  // While a sharper one is being made, the last one that was ready stands in.
  const overHad = new Map();    // overlay src -> the last ready bitmap of it
  function overPic(inst, where, px) {
    const src = art.faceOverURL?.(inst.character, where, inst.hue == null ? {} : { hue: inst.hue });
    if (!src) return null;
    const side = raster.posePx(Math.max(24, px), 1);
    const en = raster.sprite(src, side, side, 4);
    if (en.state === 'ready' && en.bmp) { overHad.set(src, en); return en; }
    const old = overHad.get(src);
    if (old && old.state === 'ready' && old.bmp) return old;
    overHad.delete(src);
    return null;
  }
  // Which snapshot shows: idle the first; with two or more, the play poses cycle through the others.
  function faceIndex(a) {
    const n = a.inst.faces?.length ?? 0;
    if (!n) return -1;
    return a.pose !== 'idle' && n > 1 ? 1 + (Math.max(0, a.turns - 1) % (n - 1)) : 0;
  }
  function faceOf(a) {
    const i = faceIndex(a);
    if (i < 0) return null;
    // all of this cat's faces are made ready as soon as it is on stage, so the first hit after a
    // start does not have to wait for its photo (until then the first face stands in)
    const list = a.inst.faces;
    for (let k = 0; k < list.length; k++) if (!faces.has(list[k])) facePic(list[k]);
    // and so are the bits of its head that go over the photo, for every pose
    if (!a.overWarm && a.px) {
      a.overWarm = true;
      for (const name of POSES) { const sp = art.CHARACTERS[a.inst.character]?.face?.[name]; if (sp?.o) overPic(a.inst, name, (sp.o / 200) * a.px); }
    }
    return facePic(list[i]) ?? facePic(list[0]);
  }

  // ---------- layout ----------
  let floor = { want: null, have: null }, floorKey = '', floorTimer = 0, setsTimer = 0, sizeKey = '', geoKey = '', crowd = null;
  const back = { x: 0, y: 0, w: 0, h: 0 };        // where a whole backdrop lies, in world pixels (the set shows part of it)

  function canvasScale(W, H) {
    const c = geo.movie ? cfg().movie : cfg().normal;
    let s = Math.min(globalThis.devicePixelRatio || 1, c.dpr, Math.sqrt(c.px / (W * H)));
    if (c.long) s = Math.min(s, c.long / Math.max(W, H));
    return Math.max(0.5, s);
  }

  // A picture of one size for a recording: the shape of the screen, REC.long pixels on its long side (and at
  // most REC.px in all, both sides even, as video encoders want), however small or sharp the screen is.
  const REC = { long: 1280, px: 1280 * 800 };
  function holdPicture() {
    const W = view.clientWidth || 640, H = view.clientHeight || 360;
    const k = Math.min(REC.long / Math.max(W, H), Math.sqrt(REC.px / (W * H)));
    const even = (n) => Math.max(2, 2 * Math.floor(n / 2 + 0.01));
    const hold = holding = { W, H, k, pw: even(W * k), ph: even(H * k) };
    cv.style.objectFit = 'contain';                          // the window may still change: the picture is not stretched
    layout();
    return { canvas: cv, width: hold.pw, height: hold.ph, release() { if (holding !== hold) return; holding = null; cv.style.objectFit = ''; layout(); } };
  }

  function layout() {
    const W = holding ? holding.W : view.clientWidth, H = holding ? holding.H : view.clientHeight;
    if (!W || !H) return;
    const movie = geo.movie;
    const set = { x: 0, y: 0, w: W, h: H };
    if (movie) {
      const shape = clamp(W / H, SET_SHAPE[0], SET_SHAPE[1]);
      if (W / H < shape) { set.h = Math.round(W / shape); set.y = Math.round((H - set.h) / 2); }
      else if (W / H > shape) { set.w = Math.round(H * shape); set.x = Math.round((W - set.w) / 2); }
    }
    Object.assign(geo, { W, H, set });
    geo.cw = movie ? clamp(set.w * 0.07, 20, 110) : clamp(set.w * 0.07, 16, 64);
    geo.vd = movie ? clamp(set.h * 0.055, 20, 50) : 20;
    geo.ah = clamp(set.h * 0.05, 9, 40);
    geo.ext = movie ? Math.round(Math.max(W, H) * 0.4) : 0;
    wideZ = Math.min(W / set.w, H / set.h);

    // the canvas: a fixed number of pixels, whatever the camera does
    scale = holding ? holding.k : canvasScale(W, H);
    const pw = holding ? holding.pw : Math.max(1, Math.round(W * scale)), ph = holding ? holding.ph : Math.max(1, Math.round(H * scale));
    if (cv.width !== pw || cv.height !== ph) { cv.width = pw; cv.height = ph; }
    const px = scale * wideZ;

    // backdrop: cover the set, with the floor's top edge on FLOOR_AT
    const k = Math.max(set.w / 1600, set.h / 900), iw = 1600 * k, ih = 900 * k;
    const top = Math.min(0, Math.max(set.h - ih, set.h * FLOOR_AT - 640 * k));
    Object.assign(back, { x: set.x + (set.w - iw) / 2, y: set.y + top, w: iw, h: ih });
    backPx = clamp(Math.ceil(iw * px / 160) * 160, 480, Math.min(2080, raster.LIMIT.back));
    if (shown >= 0) wantBack(shown, true, 6);
    // The other sets are made one per idle moment (integrator, 2026-12-26): a set is modelled when its picture is first asked for,
    // and asking for all five at once was one stall of about a quarter of a second on a fast laptop, longer on a phone.
    clearTimeout(setsTimer); let rest = 0;
    const next = () => { if (movie) return; while (rest < backs.length && rest === shown) rest++; if (rest >= backs.length) return; wantBack(rest++, false, 0); setsTimer = setTimeout(next, 900); };
    setsTimer = setTimeout(next, 1500);
    const fy = top + 640 * k;
    geo.floorY = set.y + fy;
    const fw = Math.round(set.w), fh = Math.round(set.h - fy), key = `${fw}x${fh}`;
    if ((key !== floorKey || !near(floor.want, Math.min(2048, fw * px), 0.8, 1.7)) && fh > 0) {      // redraw the planks once the size has settled
      floorKey = key;
      clearTimeout(floorTimer);
      floorTimer = setTimeout(() => {
        if (usable(floor.want)) floor.have = floor.want;
        floor.want = sprite(floorImage(fw, fh), Math.min(2048, Math.round(fw * px)), Math.max(8, Math.round(fh * px * Math.min(1, 2048 / (fw * px)))), 5);
      }, floor.want ? 140 : 0);
    }

    // the audience below the apron, when there is room
    const below = H - (set.y + set.h);
    if (below > 60) {
      const ch = Math.min(below * 0.6, 120), cpx = clamp(Math.ceil(ch * px / 40) * 40, 40, 240);
      if (!near(crowd, cpx * 5, 0.8, 1.7)) crowd = sprite(crowdImage(), cpx * 5, cpx, 5);
    }
    theatre.layout(px);
    dropPatches();

    // a change of size (entering or leaving the film, turning the phone) must not glide
    const sk = `${movie}|${Math.round(W / 40)}|${Math.round(H / 40)}`;
    const snap = sk !== sizeKey;
    sizeKey = sk;
    placeActors(snap);
    particles.resize(W, H);
    syncFireflies();
    // a new shape needs a new framing; a mere change of quality keeps the shot it was on
    const gk = `${movie}|${W}|${H}`, reshaped = gk !== geoKey;
    geoKey = gk;
    if (movie && reshaped) director.reframe();
    else if (movie) planPatch(director.shot());
    quality.pause(16);
    last = 0;
    frame(pageNow(), true);          // the resized canvas is blank: paint it in the same task
    wake();
  }
  let layoutQueued = false;
  const queueLayout = () => {
    if (layoutQueued) return;
    layoutQueued = true;
    requestAnimationFrame(() => { layoutQueued = false; layout(); });
  };
  if (globalThis.ResizeObserver) new ResizeObserver(queueLayout).observe(view);
  addEventListener('resize', queueLayout);
  addEventListener('orientationchange', queueLayout);
  mq?.addEventListener?.('change', () => wake());

  // ---------- drawing ----------
  let camera = null;             // this frame's camera pose in the film, null otherwise
  const applyCamera = (c) => {
    c.setTransform(scale, 0, 0, scale, 0, 0);
    if (!camera) return;
    c.translate(geo.W / 2, geo.H / 2);
    if (camera.r) c.rotate(camera.r * RAD);
    c.scale(camera.z, camera.z);
    c.translate(-camera.x, -camera.y);
  };

  // One backdrop, slid sideways by dx set-widths. Only the part inside the set is drawn.
  function drawBack(c, i, dx, alpha) {
    const e = backBitmap(i), { set } = geo;
    if (!e || alpha <= 0.003) return !!e;
    const bx = back.x + dx * set.w;
    const x0 = Math.max(set.x, bx, set.x + dx * set.w), x1 = Math.min(set.x + set.w, bx + back.w, set.x + set.w + dx * set.w);
    const y0 = Math.max(set.y, back.y), y1 = Math.min(set.y + set.h, back.y + back.h);
    if (x1 <= x0 || y1 <= y0) return true;
    const kx = e.bmp.width / back.w, ky = e.bmp.height / back.h;      // (its own size: a photographed set is never made larger than it is)
    c.globalAlpha = alpha;
    c.drawImage(e.bmp, (x0 - bx) * kx, (y0 - back.y) * ky, (x1 - x0) * kx, (y1 - y0) * ky, x0, y0, x1 - x0, y1 - y0);
    c.globalAlpha = 1;
    return true;
  }
  // Magnified a lot, a bitmap looks better smoothed with care (and it is only two pictures a frame).
  function smooth(c, on) {
    const q = on && camera && camera.z * scale > 2.2 && cfg().lights > 0 ? 'high' : 'low';
    if (c.imageSmoothingQuality !== q) c.imageSmoothingQuality = q;
  }

  function keyframe(m, u, a) {
    const k = m.k;
    let i = 1;
    while (i < k.length - 1 && u > k[i][0]) i++;
    const p = k[i - 1], q = k[i], e = m.ease((u - p[0]) / (q[0] - p[0]));
    const turn = (v) => (m === MOVES.hop ? v * a.tilt : v);
    return [p[1] + (q[1] - p[1]) * e, p[2] + (q[2] - p[2]) * e, p[3] + (q[3] - p[3]) * e, turn(p[4]) + (turn(q[4]) - turn(p[4])) * e];
  }

  let frameNo = 0;               // counts frames drawn; each actor remembers the last one it was in (for testers)
  function anyPose(a, px) {
    for (const name of POSES) { const e = bitmap(a, name, px); if (e) return e; }
    return null;
  }
  function drawActor(c, a, now) {
    if (band() && a.pup) {
      if (!a.inShot) return;
      const k = ((a.w.at(now) / RATIO) * STANDS) / tall(a);
      a.pup.draw(c, a.x.at(now), a.feet.at(now), k);
      c.globalAlpha = 1;
      a.drawn = frameNo;
      return;
    }
    const x = a.x.at(now), feet = a.feet.at(now), w = a.w.at(now), h = w / RATIO;
    const zoom = camera ? camera.z : 1, px = w * zoom * scale;
    if ((frameNo & 15) === 0) for (const name of POSES) { const keep = held(a.spr[name].wide, true); if (keep) raster.touch(keep); }      // the wide-shot bitmaps of everyone on stage stay, whatever the camera is doing
    if (camera && !a.move) {                                  // out of the shot: nothing to draw, and its big bitmaps may go
      const reach = camera.r ? Math.hypot(geo.W, geo.H) / (2 * zoom) : 0, pad = h * 0.75;
      if (Math.abs(x - camera.x) > (reach || geo.W / (2 * zoom)) + pad || Math.abs(feet - h * 0.5 - camera.y) > (reach || geo.H / (2 * zoom)) + pad) return;
    }
    let from = a, e = bitmap(a, a.pose, px) ?? bitmap(a, 'idle', px);
    if (e) a.ghost = null;
    else if (a.ghost) { from = a.ghost; e = bitmap(from, a.pose, px) ?? bitmap(from, 'idle', px); }
    if (!e) { from = a; e = anyPose(a, px); }                 // neither has come out (yet): any picture of it is better than none
    if (!e) return;                                           // not drawn yet: it steps on when its picture is ready
    if (!a.seen) { a.seen = true; if (a.hopIn && started) { a.move = 'enter'; a.moveAt = now; } }
    // close to the camera with only a small bitmap: ask for the big one
    if (camera && from === a && px > e.w * 1.3 && a.spr[a.pose].close.want == null && Math.abs(x - camera.x) < geo.W / (2 * zoom) + w * 0.25 && Math.abs(feet - h * 0.5 - camera.y) < geo.H / (2 * zoom) + h * 0.25) closeUp(a.inst.id, 3, a.pose);

    let lift = 0, sx = 1, sy = 1, turn = 0;
    const m = MOVES[a.move];
    if (m) {
      const ms = reduced() && (a.move === 'enter' || a.move === 'leave') ? 200 : m.ms, u = (now - a.moveAt) / ms;
      if (u >= 1) { if (a.move === 'leave') return; a.move = ''; a.calmAt = now; }
      else [lift, sx, sy, turn] = keyframe(m, Math.max(0, u), a);
    }
    if (!a.move && cfg().sway) {                              // idle: a slow sway, eased back in after a hop
      const period = reduced() ? 5000 : a.swayT, u = ((now + a.swayD) / period) % 1, e2 = EASE_IO(u < 0.5 ? u * 2 : 2 - u * 2);
      const k = Math.min(1, (now - a.calmAt) / 260);
      turn = (-1.2 + 2.4 * e2) * k; sx = 1 + 0.015 * e2 * k; sy = 1 - 0.02 * e2 * k;
    }
    raster.touch(e);
    c.save();
    c.translate(x, feet - h * FEET + h * PIVOT + lift * h);
    if (sx !== 1 || sy !== 1) c.scale(sx, sy);
    if (turn) c.rotate(turn * RAD);
    c.drawImage(e.bmp, -w / 2, -h * PIVOT, w, h);
    const where = from === a ? a.pose : 'idle';
    const spec = wearsPhoto(from.inst) ? art.CHARACTERS[from.inst.character]?.face?.[where] : null;
    const photo = spec && faceOf(from);
    a.faceAt = null; a.overDrawn = false;
    if (photo) {
      const r = (spec.r / 200) * w, fx = (spec.cx / 200) * w - w / 2, fy = (spec.cy / 260) * h - h * PIVOT;
      c.drawImage(photo, fx - r, fy - r, r * 2, r * 2);
      c.strokeStyle = 'rgba(60,24,40,.5)'; c.lineWidth = clamp(w * 0.01, 1, 3);
      c.beginPath(); c.arc(fx, fy, r, 0, Math.PI * 2); c.stroke();
      // a photo animal's ears, horns, fringe or hat brim go back over the photo's edge
      const ov = spec.o ? overPic(from.inst, where, (spec.o / 200) * e.w) : null;
      a.overDrawn = !!ov;
      if (ov) { const o = (spec.o / 200) * w; raster.touch(ov); c.drawImage(ov.bmp, fx - o, fy - o, o * 2, o * 2); }
      if (watching) { const m = c.getTransform(); a.faceAt = { x: m.a * fx + m.c * fy + m.e, y: m.b * fx + m.d * fy + m.f, r: r * Math.hypot(m.a, m.b) }; }
    }
    if (watching) {                                           // where the pose box really went, hop and sway included
      const m = c.getTransform(), mx = 0, my = h / 2 - h * PIVOT, k = Math.hypot(m.a, m.b);
      a.at = { cx: m.a * mx + m.c * my + m.e, cy: m.b * mx + m.d * my + m.f, w: w * k, h: h * Math.hypot(m.c, m.d) };
    }
    c.restore();
    a.drawn = frameNo; a.bitmapPx = e.w;
  }

  let draws = 0, drawMs = 0, drawMax = 0, lastDraw = 0, watching = false;
  function draw(now) {
    const c = ctx, { set, W, H } = geo, t0 = performance.now();
    frameNo++;
    raster.beat(now);
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.globalAlpha = 1;
    c.globalCompositeOperation = 'source-over';
    c.fillStyle = VIO;
    c.fillRect(0, 0, cv.width, cv.height);
    applyCamera(c);

    // the set: backdrop, floor, house lights
    c.fillStyle = MID;
    c.fillRect(set.x, set.y, set.w, set.h);
    let moving = false;
    smooth(c, true);
    if (move.how !== 'none') {
      const u = (now - move.t0) / move.ms;
      if (u >= 1 || !backBitmap(shown)) { if (u >= 1) move.how = 'none'; drawBack(c, u >= 1 ? shown : move.prev, 0, 1); }
      else if (move.how === 'fade') { drawBack(c, move.prev, 0, 1); drawBack(c, shown, 0, EASE_IO(u)); moving = true; }
      else { const e = SLIDE(u); drawBack(c, move.prev, -move.dir * e, 1); drawBack(c, shown, move.dir * (1 - e), 1); moving = true; }
      if (u < 1) moving = true;
    } else { drawBack(c, shown, 0, 1); if (camera) drawPatch(c, now); }
    if (floor.want && !usable(floor.want)) floor.want = renew(floor.want, 5);
    const fl = usable(floor.want) ?? usable(floor.have), fy = geo.floorY, fh = set.y + set.h - fy;
    if (fl) { raster.touch(fl); c.drawImage(fl.bmp, set.x, fy, set.w, fh); }
    else { c.fillStyle = TAN; c.fillRect(set.x, fy, set.w, fh); }
    smooth(c, false);
    const d = dim.at(now);
    if (d > 0.003) { c.globalAlpha = d; c.fillStyle = '#1b0d4a'; c.fillRect(set.x, set.y, set.w, set.h); c.globalAlpha = 1; }

    c.save();
    c.translate(set.x, set.y);
    lights.drawBack(c, now);
    if (!order.length && !leaving.length) theatre.drawInvite(c, now);
    c.restore();
    poo.drawFloor(c);
    // What lies on the stage is one picture, cut where the rows stand: each row stands in it (line: their feet).
    if (goo.ok) goo.frame(c.getTransform(), cv.width, cv.height, frameDt);
    const wide = set.w * 0.2, line = [0, 0], hair = 1 / (scale * (camera ? camera.z : 1));      // (a hair of overlap: no seam)
    for (const a of geo.actors.values()) line[a.row] = a.feet + a.h * 0.012;
    line[1] ||= line[0] || set.y + set.h; line[0] ||= line[1];
    const lying = (y0, y1) => { c.save(); c.beginPath(); c.rect(set.x - wide, y0 - hair, set.w + wide * 2, y1 - y0 + hair); c.clip(); c.setTransform(1, 0, 0, 1, 0, 0); goo.put(c, -1); c.restore(); };
    const flying = (row) => { c.save(); c.setTransform(1, 0, 0, 1, 0, 0); goo.put(c, row); c.restore(); };
    const wet = goo.ok && goo.any();
    if (wet) { lying(set.y, line[1]); flying(2); }

    // the cast: back row, then front row; whoever is hopping off goes with their row
    if (showCast) {
      for (let row = 1; row >= 0; row--) {
        for (const a of leaving) if (a.row === row) drawActor(c, a, now);
        for (const id of order) { const a = actors.get(id); if (a && a.row === row) drawActor(c, a, now); }
        poo.draw(c, row);
        if (wet) { if (row) lying(line[1], line[0]); else lying(line[0], set.y + set.h); flying(row); }
      }
    }
    poo.drawOver(c);
    for (let i = leaving.length - 1; i >= 0; i--) if (now - leaving[i].moveAt >= goMs('leave')) letGo(leaving.splice(i, 1)[0]);

    c.save();
    c.translate(set.x, set.y);
    lights.drawFront(c, now);
    c.restore();

    // the theatre around the picture
    lights.drawBall(c, now, scale * (camera ? camera.z : 1));
    if (crowd && crowd.state === 'ready') raster.touch(crowd);
    else if (crowd) crowd = renew(crowd, 5);
    let pros = true;
    if (camera) {                                             // a close shot that sees no curtain, valance or footlight skips them
      const hw = geo.W / (2 * camera.z), hh = geo.H / (2 * camera.z), reach = camera.r ? Math.hypot(hw, hh) : 0, rx = reach || hw, ry = reach || hh;
      pros = !(camera.x - rx > set.x + geo.cw * 1.25 && camera.x + rx < set.x + set.w - geo.cw * 1.25 && camera.y - ry > set.y + geo.vd + 2 && camera.y + ry < set.y + set.h - geo.ah * 5.6);
    }
    if (pros) theatre.drawPros(c, { now, playing, bar: barMs / 1000, footMode: lights.footMode(), crowd: usable(crowd), calm: !cfg().chase });
    if (pros && wet) {                                        // what hit the curtains, and what runs down the front of the stage
      const cw = geo.cw * 0.97, edge = set.y + set.h - geo.ah;
      c.save(); c.beginPath(); c.rect(set.x, set.y + geo.vd, cw, set.h); c.rect(set.x + set.w - cw, set.y + geo.vd, cw, set.h); c.rect(set.x + cw, edge, set.w - cw * 2, geo.ah); c.clip(); c.setTransform(1, 0, 0, 1, 0, 0); goo.put(c, -1); c.restore();
    }

    // lights that stay put on the screen, then everything loose in the air
    c.setTransform(scale, 0, 0, scale, 0, 0);
    lights.drawScreen(c, now);
    if (particles.count()) {
      applyCamera(c);
      particles.draw(c, 'w', scale * (camera ? camera.z : 1));
      c.setTransform(scale, 0, 0, scale, 0, 0);
      particles.draw(c, 's', scale);
    }
    const ms = performance.now() - t0;
    draws++; drawMs += ms; lastDraw = ms; if (ms > drawMax) drawMax = ms;
    return moving;
  }

  // ---------- the frame loop ----------
  // Runs while something moves, ONE frame at a time. How often (2026-12-29, "my phone got pretty hot"):
  //                                   as it was, less than          in cool mode
  //   the film, things flying about   90 a second (a display        the film 30; the board's stage goes with the figures, so all of it is
  //                                   of 120 or 144: every other)   filmed on twos, and something the finger set going 30
  //   the band standing about         20                            5
  //   nobody has touched anything     after a minute it stands      after 20 s
  //   under a pop-up                  the same                      4: it is dim and half hidden
  // Between two pictures there is a timer, not a frame asked for and thrown away: a page that asks for frames is kept awake at the full rate of the display.
  // (Until then wake(), called while a frame was being drawn (every time somebody let one go), started a second loop beside the first, and those never ended:
  // after a minute of film the stage was drawn five to nine times for every frame of the display, and quality.js took the 0 ms between them for a fast device.)
  let raf = 0, nap = 0, inFrame = false, last = 0, due = 0, touched = pageNow(), playing = false, started = false, busyUntil = 0, fastBefore = false;
  function wake(ms = 0) {
    if (ms > 0) busyUntil = Math.max(busyUntil, pageNow() + ms);      // (as a promise's answer it is called with a picture: that is no number, and made busyUntil one no more)
    dirty = true;
    if (!inFrame) ask();
  }
  // The next frame, when it is due; sooner than was planned if it is wanted sooner.
  function ask() {
    if (raf || document.hidden || isHeld()) return;
    const t = performance.now();
    due = last ? last + gap(t) : t;
    clearTimeout(nap); nap = 0;
    if (due - t > 9) nap = setTimeout(() => { nap = 0; raf ||= requestAnimationFrame(frame); }, due - t - 5);
    else raf = requestAnimationFrame(frame);
  }
  const COVERS = '.veil.open,.tveil.open,.sd-veil.open,.cveil';
  // ms from the last picture to the next
  function gap(now) {
    const c = cool(), quick = c ? 1000 / 30 : 11;
    if (c && !geo.movie && document.querySelector(COVERS)) return 250;
    if (dirty && !playing || lively(now) < 2) return dirty ? quick : c ? 200 : 50;
    if (!c || geo.movie || !playing || rush(now)) return quick;
    const n = strikes();                                      // the board, playing: when the figures strike their next pose
    return clamp(beat.when((Math.floor(beat.at(last) * n + 0.02) + 1) / n, now) + 1 - last, 25, 140);
  }
  // On the way in or out, or hopping. (A clay figure does not hop, its dance is its own: the word stays on it after its first note, and kept the stage at full rate for good.)
  const going = (a) => a.move === 'enter' || a.move === 'leave' || !!a.move && !(a.pup && band());
  // Something the finger set going: it has to follow at once.
  const rush = (now) => now < busyUntil || dim.moving(now) || leaving.length > 0 || move.how !== 'none' || [...actors.values()].some((a) => going(a) || !a.seen || a.x.moving(now) || a.w.moving(now) || a.feet.moving(now));
  const asleep = (now) => !playing && !holding && now - touched > (cool() ? 20000 : 60000);
  // a hand on the screen (or a key, or a controller's made-up mouse) and the band breathes again
  for (const type of ['pointerdown', 'keydown', 'pointermove']) addEventListener(type, (e) => { const slept = asleep(pageNow()); if (type === 'pointermove' && e.pointerType !== 'mouse' && !slept) return; touched = pageNow(); if (slept) { last = 0; wake(); } }, { capture: true, passive: true });
  let dirty = true, drawFailed = false, poseFailed = false, poseMs = 0, frameDt = 0;
  function lively(now) {
    if (asleep(now) && now >= busyUntil && !particles.count() && !poo.active() && !leaving.length) return 0;
    if (geo.movie || playing || poo.active() || particles.count() || leaving.length || now < busyUntil || dim.moving(now)) return 2;
    let slow = 0;
    for (const a of actors.values()) {
      if (going(a) || a.x.moving(now) || a.w.moving(now) || a.feet.moving(now) || !a.seen) return 2;
      slow = 1;
    }
    if (!order.length) slow = reduced() ? 0 : 1;              // the invitation breathes
    else if (!cfg().sway && !band()) slow = 0;
    return slow;
  }
  function frame(now, once = false) {
    if (!once) raf = 0;
    inFrame = true;
    try { show1(now, once); } finally { inFrame = false; }
  }
  function show1(now, once) {
    if (!geo.W || (isHeld() ? !once : document.hidden)) return;
    if (!!band() !== liveWas) { liveWas = !liveWas; for (const a of [...actors.values(), ...leaving]) if (!liveWas) a.pup = null; placeActors(true); }      // the figures came or went: carry on with what there is
    const pace = lively(now);
    if (!once && last && now < due - 4) { ask(); return; }      // (a display of 120 or more: not yet)
    const raw = last ? now - last : 16.7, dt = frameDt = Math.min(cool() ? 0.25 : 0.05, raw / 1000), late = cool() ? 16.7 + Math.max(0, now - due) : raw;
    last = now;
    if (pace === 2 && fastBefore && !once) band() ? quality.feed(late, cool() ? 30 : 18, (lastDraw + poseMs) * 0.14) : quality.feed(late, 16.7, lastDraw);      // (2026-12-27: the film is meant to run at 60 with live figures too, now that they are taken in turns; before, a steady 30 was let be. Live figures cost more by nature, and a third of a frame is still roomy)
    fastBefore = pace === 2 && !once;
    if (geo.movie) {
      camera = director.tick(now, dt);
      lights.tick(dt);
      showtime(now);
    } else camera = null;
    const p0 = performance.now();
    try { pose(now, dt); } catch (err) { if (!poseFailed) { poseFailed = true; console.error('[stage] figures', err); } }
    poseMs = performance.now() - p0;
    if (geo.movie && playing) show.tick(beat.at(now), now, part01);
    for (let left = dt; left > 0.0005; left -= 0.017) poo.tick(Math.min(left, 0.017), now, beat.at(now));
    if (!geo.movie && poo.any()) poo.fade(dt);
    for (let left = dt; left > 0.0005; left -= 0.05) particles.tick(Math.min(left, 0.05));
    dirty = false;
    let moving = false;
    try { moving = draw(now); } catch (err) { if (!drawFailed) { drawFailed = true; console.error(err); } }      // one bad frame must not stop the show
    if (once || isHeld()) return;
    if (pace || moving || dirty || lively(now)) ask();
    else last = 0;
  }

  function syncFireflies() {
    const n = cfg().flies;
    if (geo.movie && geo.night && !reduced() && n) {
      const { set } = geo;
      particles.fireflies({ x: set.x + geo.cw, y: set.y + set.h * 0.2, w: set.w - geo.cw * 2, h: set.h * 0.62 }, n);
    } else particles.clear('fly');
  }

  // ---------- movie-only spectacle ----------
  let loops = 0, nextScene = 0, lastSong = null, lastBoom = 0, lastConfetti = 0, idleBoom = 0;
  function fireworks(n, now = pageNow()) {
    if (reduced()) n = Math.min(n, 1);
    const unit = Math.min(geo.W, geo.H) * (geo.W < geo.H ? 1.15 : 1);
    for (let i = 0; i < n; i++) setTimeout(() => { if (geo.movie) { particles.firework(geo.W * rand(0.14, 0.86), geo.H * rand(0.12, 0.4), unit); wake(); } }, i * rand(140, 260));
    setTimeout(() => { if (geo.movie) lights.flash(); }, 620);
    lastBoom = now;
  }
  function cannons(now = pageNow()) {
    if (reduced()) return;
    const unit = Math.min(geo.W, geo.H);
    particles.confetti(-10, geo.H * 0.92, 1, unit);
    particles.confetti(geo.W + 10, geo.H * 0.92, -1, unit);
    lastConfetti = now;
    wake();
  }
  function changeScenery() {
    if (backdrops.length < 2) return;
    let i = shown;
    while (i === shown) i = Math.floor(rand(backdrops.length));
    // the new scene fades in as soon as its picture is ready (it nearly always is within a moment)
    wantBack(i, true, 5);
    const from = shown, go = () => { if (geo.movie && shown === from) { showBack(i, 'fade'); lights.setLook(lights.randomLook(false), []); } };
    const e = backs[i].lo;
    if (backBitmap(i)) go();
    else Promise.race([raster.ready(e), new Promise((r) => setTimeout(r, 1500))]).then(go);
  }
  // now and then a firework all by itself, so a sparse song still gets a show
  function showtime(now) {
    if (!idleBoom) idleBoom = now + rand(5000, 9000);
    if (now > idleBoom) {
      idleBoom = now + rand(6000, 13000);
      if (audio.isPlaying() && now - lastBoom > 2500) fireworks(chance(0.3) ? 2 : 1, now);
    }
  }

  const movie = createMovie(app, {
    stage,
    onEnter() {
      geo.movie = true;
      stage.classList.add('mv');
      loops = 0; nextScene = Math.round(rand(3, 5)); lastSong = null; idleBoom = 0;
      poo.reset(); show.reset();
      director.reset();
      lights.enable(true);
      layout();
      wake();
    },
    onExit() {
      geo.movie = false;
      stage.classList.remove('mv');
      lights.enable(false);
      director.reset();
      camera = null;
      particles.clear();
      poo.clear();
      dropPatches();
      for (const a of actors.values()) for (const name of POSES) a.spr[name].close = { want: null, have: null };       // the cache lets the big ones go in time
      showBack(savedBack(), 'none');
      layout();
      queueLayout();                 // again once the browser has left fullscreen
    },
  });

  // ---------- events ----------
  let savedId = store.get().backdrop, barMs = 1600;
  bus.on('change', () => {
    const id = store.get().backdrop;
    if (id !== savedId) {                              // a swipe, a pip, or an old project loading
      savedId = id;
      const i = savedBack();
      showBack(i, 'slide', swipeDir || (i > shown ? 1 : -1));
    }
    swipeDir = 0;
    renderActors();
  });
  // The notes going round, for the rare players: read again when the project, the mode or the bar loop changes.
  let score = null, scoreKey = '', chained = false;
  function scoreNow(e) {
    const bar = audio.getLoop?.()?.bar ?? null, key = `${chained}|${bar}|${chained ? '' : e.songId}`;
    if (!score || key !== scoreKey) { score = readScore(store.get(), { chain: chained, bar }); scoreKey = key; }
    return score;
  }
  bus.on('change', () => { score = null; });
  bus.on('transport', (e) => { chained = e?.mode === 'chain'; score = null; });
  bus.on('step', (e) => {
    const ms = (e.dur || 0.3) * 1000, ids = [];
    for (const n of e.notes ?? []) if (actors.has(n.inst) && !ids.includes(n.inst)) ids.push(n.inst);
    for (const id of ids) hit(id, ms);
    if (band()) {
      const at = pageNow(), sc = scoreNow(e), song = model.getSong(store.get(), e.songId);
      const d = beat.step(e, song ? 60 / (song.tempo || 200) : e.dur, at);
      dance.setScore(sc);
      loudness = clamp(0.86 + ids.length * 0.05, 0.86, 1.25);
      const r = dance.step(e, ids, d, at);
      part01 = show.progress(sc, e);
      if (r.down) show.bar(e, sc, d, at);
      if (poo.any() && ids.some((id) => model.familyOf(actors.get(id).inst.character) === 'kick')) poo.thump(1);
    }
    barMs = clamp(ms * 4, 800, 4000);                // footlight chase: one sweep a bar, never faster than 0.8 s
    if (!geo.movie) return;
    const now = pageNow();
    const sc = scoreNow(e);
    director.expect(ahead(sc, e), sc.rare, now);
    director.onStep(e, ids, now);
    lights.onStep(ids);
    // big moments: lots of players at once
    if (ids.length >= 3 && now - lastBoom > 1400 && chance(0.28)) fireworks(1, now);
    if (ids.length >= 4 && now - lastConfetti > 6000 && chance(0.35)) cannons(now);
  });
  bus.on('songstart', (e) => {
    if (!geo.movie) return;
    const now = pageNow(), changed = lastSong !== null && e.songId !== lastSong;
    if (lastSong !== null) {                       // not the very first bar: a loop came round or the chain moved on
      loops++;
      fireworks(changed ? 3 : Math.round(rand(1, 2.4)), now);
      if ((changed && chance(0.6)) || (!changed && now - lastConfetti > 9000 && chance(0.3))) cannons(now);
      if (changed ? chance(0.6) : loops >= nextScene) { loops = 0; nextScene = Math.round(rand(3, 5)); changeScenery(); }
    }
    lastSong = e.songId;
  });
  bus.on('transport', (e) => {
    playing = !!e?.playing; touched = pageNow(); poseTick = null;
    wake(400);
    if (playing) return;
    for (const a of actors.values()) { clearTimeout(a.timer); a.pose = 'idle'; }
    beat.stop(); dance.stop(); show.stop();
  });
  bus.on('preview', ({ inst }) => {
    if (!actors.has(inst) || guests.has(inst)) {       // not in the song: pop on stage for a moment
      clearTimeout(guests.get(inst));
      guests.set(inst, setTimeout(() => { guests.delete(inst); renderActors(); }, GUEST_MS));
      renderActors();
    }
    hit(inst, 320);
    if (band()) dance.tap(inst, pageNow());
    wake(900);                     // (he answers at once, however slowly the band is breathing)
  });
  // Back on show. A phone short of memory may have emptied our pictures while we were away: look, and
  // have the empty ones made again (the frame that follows asks for whatever is missing).
  const back2 = () => { if (document.hidden) return; raster.verify(); last = 0; wake(); };
  document.addEventListener('visibilitychange', back2);
  addEventListener('pageshow', (e) => { if (e.persisted) back2(); });

  playing = !!audio.isPlaying?.();
  showBack(savedBack(), 'none');
  renderActors();
  layout();
  started = true;                // from here on, whoever joins hops on

  // for testers and the console
  app.stage = {
    geo, director, lights, particles, movie, layout, holdPicture, dance, beat, poo, goo, show, fireworks, cannons, changeScenery, quality,
    debug: {
      // Run the stage by hand: drive(ms) draws the frame of that moment (page time) and leaves the clock there;
      // drive(null) gives it back to the browser. For tests in a page whose frames and timers are throttled.
      drive(ms) { holdClock(ms); if (ms === null) { last = 0; wake(); } else frame(ms, true); },
      clock: (ms) => holdClock(ms),          // only set the clock
      now: () => pageNow(),
      live: () => !!band(),
      acts: () => Object.fromEntries(order.map((id) => [id, actors.get(id)?.act ?? null])),
      cast(on) { showCast = !!on; wake(); },
      // watch(true) makes every frame note where each pose box and face photo really landed on the canvas
      // (hop and sway included); sprites() then reports them as `at` and `faceAt`, in canvas pixels.
      watch(on) { watching = !!on; wake(); },
      // What the last frame drew of the cast, one entry per character on stage, left to right. rect is the
      // pose box on the canvas in canvas pixels where the character stands (before hop and sway), onCanvas
      // says whether any of it is inside the picture, drawn whether the last frame painted it, face is the
      // index of the snapshot on show (-1: this pose has no photo), bitmap the width of the bitmap used.
      sprites() {
        const now = pageNow(), z = camera ? camera.z : 1, out = [];
        for (const id of order) {
          const a = actors.get(id);
          if (!a) continue;
          const x = a.x.at(now), feet = a.feet.at(now), w = a.w.at(now), h = w / RATIO;
          let cx = x, cy = feet - h * FEET + h / 2;
          if (camera) {
            const dx = (cx - camera.x) * z, dy = (cy - camera.y) * z, r = camera.r * RAD;
            cx = geo.W / 2 + dx * Math.cos(r) - dy * Math.sin(r); cy = geo.H / 2 + dx * Math.sin(r) + dy * Math.cos(r);
          }
          const rect = { x: (cx - w * z / 2) * scale, y: (cy - h * z / 2) * scale, w: w * z * scale, h: h * z * scale };
          const i = faceIndex(a), hasHole = wearsPhoto(a.inst) && !!art.CHARACTERS[a.inst.character]?.face?.[a.pose];
          out.push({ id, character: a.inst.character, pose: a.pose, face: hasHole ? i : -1, faceReady: hasHole && i >= 0 ? !!facePic(a.inst.faces[i]) : false,
            rect, onCanvas: rect.x < cv.width && rect.y < cv.height && rect.x + rect.w > 0 && rect.y + rect.h > 0,
            drawn: showCast && a.drawn === frameNo, bitmap: a.bitmapPx ?? 0, row: a.row, hopping: !!a.move,
            at: watching && a.at ? { ...a.at } : null, faceAt: watching && a.faceAt ? { ...a.faceAt } : null,
            src: a.src[a.pose], over: !!a.overDrawn });
        }
        return out;
      },
      shot() { const s = director.shot(); return s ? { type: s.type, subjects: [...(s.subjects ?? [])], pinned: !!s.pinned, secs: s.secs } : null; },
      // rare players: { ids, cue, log, limit, steps }; log has one entry per rare note heard in the film:
      // { id, framed, how: 'stay' | 'cut' | 'luck', type, lead (ms from the cut to the note) }
      rare: () => ({ ...director.rare(), limit: score?.limit ?? 0, steps: score?.steps ?? 0 }),
      camera: () => (camera ? { ...camera } : null),
      level: () => quality.level(),
      canvas: () => ({ width: cv.width, height: cv.height, scale }),
      frame: () => frameNo,
      stats() {
        const out = { level: quality.level(), scale, canvas: [cv.width, cv.height], draws, drawMs: draws ? drawMs / draws : 0, drawMax, shown, raster: raster.stats(), quality: quality.debug(),
          backs: backs.map((b) => `${b.hi?.w ?? '-'}:${b.hi?.state ?? '-'} ${b.lo?.w ?? '-'}:${b.lo?.state ?? '-'}`), patch: { cur: patch.cur ? `${patch.cur.e.w}x${patch.cur.e.h}` : null, next: patch.next?.e.state ?? null, off: patch.off } };
        draws = 0; drawMs = 0; drawMax = 0;
        return out;
      },
    },
  };
}
