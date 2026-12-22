// The stage: a little theatre above the sequencer, and the music video that grows out of it.
// Owns everything inside els.stage, css/stage.css and js/stage/*.
//
//   index.js      (this file) scenery, backdrops, the cast and where everybody stands, playing poses,
//                 the one animation loop
//   set.js        the wooden floor and audience drawings, small maths helpers
//   movie.js      movie button, fullscreen, the fading exit button, play state
//   director.js   the never-repeating camera
//   lights.js     follow-spot, washes, beams, mirror ball, level glow
//   particles.js  fireworks, confetti, notes, bubbles, fireflies on one canvas
//
// Coordinates. The "world" is one element the size of the visible stage (the view); the camera moves
// it with a single transform. The picture of the stage itself (the "set": backdrop, floor, cast) is a
// rectangle in the world: the whole view in normal mode, a sensibly shaped rectangle in movie mode so
// a tall phone gets a letterboxed theatre instead of a stretched one. Backdrops are 1600x900 with
// the floor's top edge at y = 640 (PLAN.md section 7) and are placed so that edge lands on FLOOR_AT.
//
// Performance (PLAN.md section 1): everything that moves is its own compositor layer animated with
// transform and opacity only. The three frames of a pose are three stacked <img> layers and a pose
// swap is an opacity change, so no SVG is ever rasterised again while the band plays.

import { poseBox, setPose, instSig } from '../ui/sticker.js';
import { clamp, rand, pick, chance, floorImage, crowdImage, PALETTE } from './set.js';
import { createParticles } from './particles.js';
import { createLights } from './lights.js';
import { createDirector } from './director.js';
import { createMovie } from './movie.js';

const FLOOR_AT = 0.72;         // floor line, as a fraction of the set's height
const GUEST_MS = 1600;         // how long an auditioned character who is not in the song stays on stage
const RATIO = 200 / 260;       // pose box, width / height
const FEET = 250 / 260;        // where the feet are in the pose box
const TEX_BUDGET = 12e6;       // device pixels of character texture the movie may use in total
const SET_SHAPE = [0.75, 2.2]; // narrowest and widest set (width / height) in movie mode

export function init(app) {
  const { els, art, store, bus, model, audio } = app;
  const stage = els.stage;
  const backdrops = art.BACKDROPS;
  const mq = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)');
  const reduced = () => !!mq?.matches;

  stage.innerHTML =
    '<div class="view"><div class="world">' +
      '<div class="set"><div class="backs"></div><div class="floor"></div><div class="dim"></div><div class="lt-back"></div>' +
        '<div class="invite"><i></i></div><div class="actors"></div><div class="lt-front"></div></div>' +
      '<div class="pros"><div class="curt L"><b></b></div><div class="curt R"><b></b></div>' +
        '<div class="apron"><div class="crowd"></div></div><div class="foot"></div><div class="val"></div></div>' +
    '</div><div class="lt-screen"></div><canvas class="fx" aria-hidden="true"></canvas></div>' +
    '<div class="pips"></div>';
  const $ = (sel) => stage.querySelector(sel);
  const view = $('.view'), world = $('.world'), setEl = $('.set'), backs = $('.backs'), floor = $('.floor');
  const box = $('.actors'), invite = $('.invite'), pips = $('.pips'), foot = $('.foot'), crowd = $('.crowd');
  const curtL = $('.curt.L'), curtR = $('.curt.R'), val = $('.val'), apron = $('.apron');

  // Shared with the director, lights and particles; layout() keeps it current.
  const geo = { W: 0, H: 0, set: { x: 0, y: 0, w: 0, h: 0 }, floorY: 0, cw: 0, vd: 0, ah: 0, ext: 0, actors: new Map(), night: false, movie: false };

  const particles = createParticles($('.fx'), { reduced });
  const lights = createLights({ stage, back: $('.lt-back'), front: $('.lt-front'), screen: $('.lt-screen'), pros: $('.pros'), geo, audio, reduced });
  const director = createDirector({ geo, lights, reduced });

  // ---------- backdrops ----------
  const backImgs = backdrops.map((b, i) => {
    const img = new Image();
    img.alt = '';
    img.draggable = false;
    img.className = 'back';
    img.decoding = 'async';
    img.src = b.url;
    backs.append(img);
    const pip = document.createElement('button');
    pip.className = 'pip';
    pip.dataset.b = i;
    pip.setAttribute('aria-label', `Backdrop ${i + 1}`);
    pip.innerHTML = '<i></i>';
    pips.append(pip);
    return img;
  });
  crowd.style.backgroundImage = crowdImage();

  let shown = -1;          // the backdrop on show (the movie may wander away from the saved one)
  let swipeDir = 0;
  const savedBack = () => Math.max(0, backdrops.findIndex((b) => b.id === store.get().backdrop));

  // how: 'none' | 'slide' (a swipe or a pip) | 'fade' (the movie changing scenery)
  function showBack(i, how = 'none', dir = 1) {
    if (i === shown || !backImgs[i]) return;
    const prev = backImgs[shown], next = backImgs[i];
    shown = i;
    backImgs.forEach((img, k) => img.classList.toggle('on', k === i));
    next.classList.remove('out');
    [...pips.children].forEach((pip, k) => pip.classList.toggle('on', k === i));
    geo.night = !!backdrops[i].night;
    stage.classList.toggle('night', geo.night);
    particles.setNight(geo.night);
    syncFireflies();
    if (!prev || how === 'none' || !next.animate) return;
    prev.classList.add('out');
    const done = () => { if (backImgs[shown] !== prev) prev.classList.remove('out'); };
    if (how === 'fade') {
      next.animate([{ opacity: 0 }, { opacity: 1 }], { duration: reduced() ? 2400 : 1500, easing: 'ease-in-out' }).onfinish = done;
    } else {
      const opts = { duration: 480, easing: 'cubic-bezier(.3,.9,.3,1)' };
      next.animate([{ transform: `translateX(${dir * 100}%)` }, { transform: 'none' }], opts);
      prev.animate([{ transform: 'none' }, { transform: `translateX(${-dir * 100}%)` }], opts).onfinish = done;
    }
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
  const actors = new Map();     // instrument id -> { el, jig, pose, inst, sig, flip, frame, timer, fresh }
  const guests = new Map();     // instrument id -> timeout
  let order = [];               // instrument ids, left to right

  // Everyone who makes a sound: the current song, or every chained song while the chain is switched on
  // (so nobody pops in and out between songs).
  function castOf(p) {
    const used = new Set(model.usedInstrumentIds(model.currentSong(p)));
    if (p.chainOn && p.chain?.length) {
      for (const id of new Set(p.chain)) {
        const song = model.getSong(p, id);
        if (song) for (const inst of model.usedInstrumentIds(song)) used.add(inst);
      }
    }
    return p.instruments.filter((i) => used.has(i.id));
  }

  function makeActor(inst, hopIn) {
    const el = document.createElement('div');
    el.className = 'actor new';
    const jig = document.createElement('div');
    jig.className = hopIn ? 'jig enter' : 'jig';
    jig.style.setProperty('--d', `${(-rand(3)).toFixed(2)}s`);
    jig.style.setProperty('--t', `${rand(2.2, 3.4).toFixed(2)}s`);
    jig.style.setProperty('--tilt', `${chance(0.5) ? -5 : 5}deg`);
    jig.addEventListener('animationend', (e) => { if (e.target === jig) jig.classList.remove('hop', 'enter'); });
    const pose = poseBox(app, inst, 'idle');
    jig.append(pose);
    el.append(jig);
    return { el, jig, pose, inst, sig: instSig(inst), flip: chance(0.5), frame: 0, timer: 0, fresh: true };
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
    for (const [id, a] of actors) {
      const inst = keep.get(id);
      if (inst && a.sig === instSig(inst)) continue;
      actors.delete(id);
      clearTimeout(a.timer);
      if (inst) { a.el.remove(); keep.set(id, { ...inst, _swap: true }); }      // new look: swapped in place, no fanfare
      else {                                                                     // left the song: a little hop off
        a.jig.classList.remove('hop', 'enter');
        a.jig.classList.add('leave');
        setTimeout(() => a.el.remove(), 380);
      }
    }
    for (const inst of cast) {
      let a = actors.get(inst.id);
      if (!a) {
        a = makeActor(inst, !keep.get(inst.id)._swap);
        actors.set(inst.id, a);
        box.append(a.el);
      }
      a.inst = inst;
    }
    order = cast.map((i) => i.id);
    stage.classList.toggle('empty', !order.length);
    placeActors();
    if (geo.movie && order.join() !== before) director.reframe();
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

  // How wide the pose box is laid out. In normal mode it is the size on screen. In movie mode it is
  // bigger, so a close-up finds a sharp texture, within a fixed budget of texture memory.
  function textureWidth(w, n) {
    const base = Math.ceil(w / 16) * 16;
    if (!geo.movie) return base;
    const dpr = globalThis.devicePixelRatio || 1;
    const need = Math.min(geo.W / 0.95, (geo.H / 0.8) * RATIO);        // as wide as a head-and-shoulders close-up shows it
    const cap = Math.sqrt((TEX_BUDGET / (3 * Math.max(1, n))) * RATIO) / dpr;
    return Math.max(base, Math.round(Math.min(need, cap) / 16) * 16);
  }

  function placeActors() {
    const spots = arrange(order.length);
    geo.actors.clear();
    order.forEach((id, i) => {
      const a = actors.get(id), g = spots[i];
      if (!a || !g) return;
      const tw = textureWidth(g.w, order.length), s = g.w / tw;
      a.el.style.width = `${tw}px`;
      a.el.style.height = `${(tw / RATIO).toFixed(1)}px`;
      a.el.style.zIndex = g.row ? 2 : 3;
      a.el.style.transform = `translate(${(g.x - geo.set.x - g.w / 2).toFixed(1)}px,${(g.feet - geo.set.y - g.h * FEET).toFixed(1)}px) scale(${s.toFixed(4)})`;
      if (a.fresh) { a.fresh = false; void a.el.offsetWidth; a.el.classList.remove('new'); }
      geo.actors.set(id, { ...g, character: a.inst.character });
    });
    // the invitation on an empty stage: a pool of light where the first player will stand
    const depth = geo.set.h - geo.ah - (geo.floorY - geo.set.y), iw = Math.min(geo.set.w * 0.42, depth * 3.4), ih = Math.min(depth * 0.56, iw * 0.34);
    invite.style.width = `${iw.toFixed(1)}px`;
    invite.style.height = `${ih.toFixed(1)}px`;
    invite.style.left = `${((geo.set.w - iw) / 2).toFixed(1)}px`;
    invite.style.top = `${(geo.floorY - geo.set.y + depth * 0.5 - ih / 2).toFixed(1)}px`;
    lights.layout();
  }

  // One character plays one note: swap between the two playing poses, squash and hop, settle back.
  function hit(id, ms) {
    const a = actors.get(id);
    if (!a) return;
    a.flip = !a.flip;
    a.frame++;
    setPose(app, a.pose, a.inst, a.flip ? 'play1' : 'play2', a.frame);
    a.jig.classList.remove('hop');
    void a.jig.offsetWidth;
    a.jig.classList.add('hop');
    clearTimeout(a.timer);
    a.timer = setTimeout(() => setPose(app, a.pose, a.inst, 'idle', a.frame), clamp(ms * 0.95, 180, 640));
    sparkle(id);
  }

  // Notes float up from whoever plays; the witch's cauldron bubbles.
  function sparkle(id) {
    const g = geo.actors.get(id);
    if (!g || document.hidden) return;
    if (g.character === 'witch') particles.bubbles(g.x, g.feet - g.h * 0.24, g.h, geo.movie ? 4 : 2);
    else if (chance(geo.movie ? 0.6 : 0.4)) {
      const col = art.CHARACTERS[g.character]?.color;
      particles.note(g.x + rand(-0.2, 0.2) * g.w, g.feet - g.h * rand(0.78, 0.95), g.h, col && col !== '#FFF8E7' && chance(0.6) ? col : pick(PALETTE.slice(0, 6)));
    }
    startLoop();
  }

  // ---------- layout ----------
  let floorKey = '', floorTimer = 0, texKey = '';
  function layout() {
    const W = view.clientWidth, H = view.clientHeight;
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
    const { cw, vd, ah, ext } = geo, bw = clamp(Math.round(set.h / 90), 3, 6);
    stage.style.setProperty('--cw', `${cw.toFixed(1)}px`);
    stage.style.setProperty('--vd', `${vd.toFixed(1)}px`);
    stage.style.setProperty('--bw', `${bw}px`);
    stage.style.setProperty('--ex', `${ext}px`);
    stage.style.setProperty('--fh', `${(ah * 0.95).toFixed(1)}px`);

    world.style.width = `${W}px`;
    world.style.height = `${H}px`;
    const px = (el, x, y, w, h) => { el.style.left = `${x.toFixed(1)}px`; el.style.top = `${y.toFixed(1)}px`; el.style.width = `${w.toFixed(1)}px`; el.style.height = `${h.toFixed(1)}px`; };
    px(setEl, set.x, set.y, set.w, set.h);

    // backdrop: cover the set, with the floor's top edge on FLOOR_AT
    const k = Math.max(set.w / 1600, set.h / 900), iw = 1600 * k, ih = 900 * k;
    const top = Math.min(0, Math.max(set.h - ih, set.h * FLOOR_AT - 640 * k));
    for (const img of backImgs) px(img, (set.w - iw) / 2, top, iw, ih);
    const fy = top + 640 * k;
    geo.floorY = set.y + fy;
    floor.style.top = `${fy.toFixed(1)}px`;
    const key = `${Math.round(set.w)}x${Math.round(set.h - fy)}`;
    if (key !== floorKey) {                     // redraw the planks once the size has settled
      floorKey = key;
      clearTimeout(floorTimer);
      floorTimer = setTimeout(() => { floor.style.backgroundImage = floorImage(set.w, set.h - fy); }, floor.style.backgroundImage ? 140 : 0);
    }

    // proscenium: curtains, valance, the apron with its footlights (and the audience when there is room below)
    px(curtL, set.x, set.y, cw, set.h - ah);
    px(curtR, set.x + set.w - cw, set.y, cw, set.h - ah);
    px(val, set.x - ext, set.y - ext, set.w + ext * 2, vd + ext);
    px(apron, set.x - ext, set.y + set.h - ah, set.w + ext * 2, ah + ext);
    px(foot, set.x + cw * 0.9, set.y + set.h - ah - ah * 0.95 + bw, set.w - cw * 1.8, ah * 0.95);
    const below = H - (set.y + set.h);
    crowd.style.display = below > 60 ? 'block' : 'none';
    if (below > 60) { const ch = Math.min(below * 0.6, 120); crowd.style.top = `${(ah + below - ch).toFixed(1)}px`; crowd.style.height = `${ch.toFixed(1)}px`; }
    const bulbs = clamp(Math.round((set.w - cw * 1.8) / (ah * 4.2)), 5, 15);
    if (foot.children.length !== bulbs) {
      foot.innerHTML = '';
      for (let i = 0; i < bulbs; i++) {
        const b = document.createElement('i');
        b.style.setProperty('--k', (i / bulbs).toFixed(3));
        b.innerHTML = '<b></b>';
        foot.append(b);
      }
    }

    // a change of texture size (entering or leaving the movie) must not glide
    const tk = `${movie}|${Math.round(W / 40)}|${Math.round(H / 40)}`;
    const snap = tk !== texKey;
    texKey = tk;
    if (snap) box.classList.add('snap');
    placeActors();
    if (snap) { void box.offsetWidth; box.classList.remove('snap'); }
    particles.resize(W, H);
    syncFireflies();
    if (movie) director.reframe();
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

  // ---------- the animation loop (runs only in movie mode or while particles are in the air) ----------
  let raf = 0, last = 0;
  const needLoop = () => geo.movie || particles.count() > 0;
  function startLoop() {
    if (raf || !needLoop()) return;
    last = performance.now();
    raf = requestAnimationFrame(frame);
  }
  function frame(now) {
    raf = 0;
    const raw = now - last, dt = Math.min(0.05, raw / 1000);
    last = now;
    let cam = null;
    if (geo.movie) {
      cam = director.tick(now, dt);
      world.style.transform = `translate(${(geo.W / 2).toFixed(1)}px,${(geo.H / 2).toFixed(1)}px) rotate(${cam.r.toFixed(3)}deg) scale(${cam.z.toFixed(4)}) translate(${(-cam.x).toFixed(2)}px,${(-cam.y).toFixed(2)}px)`;
      lights.tick(dt);
      showtime(now);
    }
    particles.tick(dt, cam, raw);
    if (needLoop()) raf = requestAnimationFrame(frame);
    else particles.tick(0, null, 16);          // leave the canvas clean
  }

  function syncFireflies() {
    if (geo.movie && geo.night && !reduced()) {
      const { set } = geo;
      particles.fireflies({ x: set.x + geo.cw, y: set.y + set.h * 0.2, w: set.w - geo.cw * 2, h: set.h * 0.62 }, 14);
    } else particles.clear('fly');
  }

  // ---------- movie-only spectacle ----------
  let loops = 0, nextScene = 0, lastSong = null, lastBoom = 0, lastConfetti = 0, idleBoom = 0;
  function fireworks(n, now = performance.now()) {
    if (reduced()) n = Math.min(n, 1);
    const unit = Math.min(geo.W, geo.H) * (geo.W < geo.H ? 1.15 : 1);
    for (let i = 0; i < n; i++) setTimeout(() => { if (geo.movie) particles.firework(geo.W * rand(0.14, 0.86), geo.H * rand(0.12, 0.4), unit); }, i * rand(140, 260));
    setTimeout(() => { if (geo.movie) lights.flash(); }, 620);
    lastBoom = now;
  }
  function cannons(now = performance.now()) {
    if (reduced()) return;
    const unit = Math.min(geo.W, geo.H);
    particles.confetti(-10, geo.H * 0.92, 1, unit);
    particles.confetti(geo.W + 10, geo.H * 0.92, -1, unit);
    lastConfetti = now;
  }
  function changeScenery() {
    if (backdrops.length < 2) return;
    let i = shown;
    while (i === shown) i = Math.floor(rand(backdrops.length));
    showBack(i, 'fade');
    lights.setLook(lights.randomLook(false), []);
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
      director.reset();
      lights.enable(true);
      layout();
      startLoop();
    },
    onExit() {
      geo.movie = false;
      stage.classList.remove('mv');
      lights.enable(false);
      director.reset();
      world.style.transform = '';
      particles.clear();
      showBack(savedBack(), 'none');
      layout();
      queueLayout();                 // again once the browser has left fullscreen
    },
  });

  // ---------- events ----------
  let savedId = store.get().backdrop, barMs = 0;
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
  bus.on('step', (e) => {
    const ms = (e.dur || 0.3) * 1000, ids = [];
    for (const n of e.notes ?? []) if (actors.has(n.inst) && !ids.includes(n.inst)) ids.push(n.inst);
    for (const id of ids) hit(id, ms);
    const bar = clamp(ms * 4, 800, 4000);            // footlight chase: one sweep a bar, never faster than 0.8 s
    if (Math.abs(bar - barMs) > 40) { barMs = bar; stage.style.setProperty('--bar', `${(bar / 1000).toFixed(2)}s`); }
    if (!geo.movie) return;
    const now = performance.now();
    director.onStep(e, ids, now);
    lights.onStep(ids);
    // big moments: lots of players at once
    if (ids.length >= 3 && now - lastBoom > 1400 && chance(0.28)) fireworks(1, now);
    if (ids.length >= 4 && now - lastConfetti > 6000 && chance(0.35)) cannons(now);
  });
  bus.on('songstart', (e) => {
    if (!geo.movie) return;
    const now = performance.now(), changed = lastSong !== null && e.songId !== lastSong;
    if (lastSong !== null) {                       // not the very first bar: a loop came round or the chain moved on
      loops++;
      fireworks(changed ? 3 : Math.round(rand(1, 2.4)), now);
      if ((changed && chance(0.6)) || (!changed && now - lastConfetti > 9000 && chance(0.3))) cannons(now);
      if (changed ? chance(0.6) : loops >= nextScene) { loops = 0; nextScene = Math.round(rand(3, 5)); changeScenery(); }
    }
    lastSong = e.songId;
  });
  bus.on('transport', (e) => {
    if (e?.playing) return;
    for (const a of actors.values()) { clearTimeout(a.timer); setPose(app, a.pose, a.inst, 'idle', a.frame); }
  });
  bus.on('preview', ({ inst }) => {
    if (!actors.has(inst) || guests.has(inst)) {       // not in the song: pop on stage for a moment
      clearTimeout(guests.get(inst));
      guests.set(inst, setTimeout(() => { guests.delete(inst); renderActors(); }, GUEST_MS));
      renderActors();
    }
    hit(inst, 320);
  });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) startLoop(); });

  showBack(savedBack(), 'none');
  renderActors();
  layout();

  // for testers and the console
  app.stage = { geo, director, lights, particles, movie, layout, fireworks, cannons, changeScenery };
}
