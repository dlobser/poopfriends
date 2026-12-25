// Gas: a stable-fluids Navier-Stokes solver on the shared WebGL2 context, moving two dyes.
//   wisp   ambient stink: always moving, rises, gone in a few seconds
//   paint  the fart painting: moves only while someone holds the Fart Brush, otherwise frozen exactly
//
// One step: splats -> curl -> advect velocity + forces -> project (coarse-to-fine Jacobi) -> fine flow
// field with sub-grid curl -> MacCormack for each dye that is awake -> small async copy for the CPU.
import { detect, createGL } from './glu.js';
import * as S from './shaders.js';
import { createWind } from './wind.js';
import { createCpuFlow } from './cpu.js';

const N = S.MAX_SPLATS, QUEUE = 64;
const VMAX = 2600;          // world units/s: nothing in the bathroom is faster than this
const WISP_TAU = 1.9;       // s
/** the look, in one place. confine: curl strength 1/s ; detail: sub-grid curl ; lift: rise, world units/s^2 ;
 *  stir: how hard a held Fart Brush rouses the rest of the painting ;
 *  clot: pull of thin haze back into wisps 1/s ; weight: paint gas rides the flow this much ; tau: seconds a swirl lasts */
const LOOK = { confine: 1.5, detail: 0.12, liftWisp: 230, liftPaint: 20, stir: 0.35, stirWisp: 0.9, tau: 1.0, tauLive: 0.8, clot: 0.4, weight: 0.8 };
const ITERS = [10, 12, 16]; // Jacobi sweeps, finest level first: the coarse levels cost almost nothing
const WISP_LIFE = 10, STIR_LIFE = 7; // s of solver time after the last splat before everything is put to sleep

const num = (v, d = 0) => (Number.isFinite(v) ? v : d);
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

/** fixed-size splat list: no allocation while painting */
function queue(withV) {
  return { n: 0, p: new Float32Array(QUEUE * 4), c: withV ? new Float32Array(QUEUE * 4) : null };
}

export function init(app, opts = {}) {
  const gl = app.gl;
  if (!gl) throw new Error('[gas] no WebGL2 context');
  const coarse = opts.low ?? (typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches);
  const doc = app.doc;

  let lost = false, gen = 0;
  let caps, G, P, R = null;      // capabilities, helpers, programs, size-dependent resources
  let windM = null, cpu = null, timer = null;
  const zeroWind = { w: 48, h: 27, data: new Float32Array(48 * 27 * 2) };

  // splats waiting for the next step, in GL orientation
  const qVel = queue(true), qPaint = queue(true), qWisp = queue(true), qErase = queue(true);
  const pB = new Float32Array(N * 4), cB = new Float32Array(N * 4);

  let time = 0, acc = 0, live = 0, wispFor = 0, stirFor = 0, asleep = true;
  let paintEmpty = true, version = 0, shared = null, stepped = false;
  const stats = { tier: coarse ? 'low' : 'high', backend: '', grid: '', paint: '', wisp: '', awake: false, gpuMs: 0, steps: 0 };

  /* ───────────── resources ───────────── */
  function build() {
    caps = opts.forceCpu ? { ...detect(gl), gpu: false } : detect(gl);
    if (!caps.gpu) caps.dye = caps.rgba8;
    G = createGL(gl);
    P = {
      advect: G.program('advect', S.ADVECT), correct: G.program('correct', S.CORRECT),
      dye: G.program('dye', S.DYE, S.DYE_VERT), copy: G.program('copy', S.COPY),
    };
    if (caps.gpu) {
      Object.assign(P, {
        curl: G.program('curl', S.CURL), velocity: G.program('velocity', S.VELOCITY), splat: G.program('splat', S.SPLAT_VEL),
        div: G.program('divergence', S.DIVERGENCE), restrict: G.program('restrict', S.RESTRICT), prolong: G.program('prolong', S.PROLONG),
        jacobi: G.program('jacobi', S.JACOBI), project: G.program('project', S.PROJECT), flow: G.program('flow', S.FLOW), wind: G.program('wind', S.WIND),
      });
    }
    timer = opts.timer ? gl.getExtension('EXT_disjoint_timer_query_webgl2') : null;
    stats.backend = caps.gpu ? 'gpu' : 'cpu';
  }

  const pair = (w, h, f) => ({ a: G.target(w, h, f), b: G.target(w, h, f) });
  const flip = (d) => { const t = d.a; d.a = d.b; d.b = t; };
  function freeRes() {
    if (!R) return;
    for (const d of [R.vel, R.paint, R.wisp]) if (d) { G.free(d.a); G.free(d.b); }
    for (const t of [R.curl, R.flow, R.wind, R.guessP, R.guessW]) G.free(t);
    for (const l of R.levels || []) { G.free(l.pa); G.free(l.pb); G.free(l.div); }
    if (windM) windM.dispose();
    R = null; windM = null;
  }

  /** width/height for a texture whose longer side is `long`, shaped like the sheet */
  function fit(long, mult = 1) {
    const a = doc.w / doc.h, w = a >= 1 ? long : long * a, h = a >= 1 ? long / a : long;
    return [Math.max(mult * 2, Math.round(w / mult) * mult), Math.max(mult * 2, Math.round(h / mult) * mult)];
  }

  function alloc() {
    freeRes();
    const cap = Math.min(gl.getParameter(gl.MAX_TEXTURE_SIZE), coarse ? 1024 : 1440);
    const pxLong = Math.max(doc.pw, doc.ph) * (coarse ? 0.5 : 0.64);
    const [pw, ph] = fit(Math.round(clamp(pxLong, coarse ? 640 : 960, cap)));
    const [ww, wh] = fit(coarse ? 352 : 560);
    R = { paint: pair(pw, ph, caps.dye), wisp: pair(ww, wh, caps.dye), guessP: G.target(pw, ph, caps.dye), guessW: G.target(ww, wh, caps.dye) };
    if (caps.gpu) {
      const [vw, vh] = fit(coarse ? 176 : 256, 8), [fw, fh] = fit(coarse ? 320 : 512);
      R.vw = vw; R.vh = vh;
      R.vel = pair(vw, vh, caps.vel);
      R.curl = G.target(vw, vh, caps.vel);
      R.flow = G.target(fw, fh, caps.vel);
      R.levels = [];
      for (let w = vw, h = vh, i = 0; i < 3; i++) {
        R.levels.push({ w, h, pa: G.target(w, h, caps.scalar, gl.NEAREST), pb: G.target(w, h, caps.scalar, gl.NEAREST), div: G.target(w, h, caps.scalar, gl.NEAREST) });
        w = Math.max(4, Math.round(w / 4)); h = Math.max(4, Math.round(h / 4));
      }
      windM = createWind(gl, G, doc.w, doc.h);
      R.wind = G.target(windM.wind.w, windM.wind.h, caps.wind, gl.NEAREST);
      cpu = null;
    } else {
      const [vw, vh] = fit(64);
      R.vw = vw; R.vh = vh;
      cpu = createCpuFlow(vw, vh, doc.w / vw);
      R.flow = G.target(vw, vh, { internal: gl.RGBA16F, format: gl.RGBA, type: gl.FLOAT }, gl.LINEAR, false);
    }
    zeroWind.h = Math.max(8, Math.min(120, Math.round(48 * doc.h / doc.w)));
    zeroWind.data = new Float32Array(48 * zeroWind.h * 2);
    stats.grid = `${R.vw}x${R.vh}`; stats.paint = `${pw}x${ph}`; stats.wisp = `${ww}x${wh}`;
    G.end();
    for (const q of [qVel, qPaint, qWisp, qErase]) q.n = 0;
    paintEmpty = true; version++; shared = null;
    wispFor = stirFor = acc = live = 0; asleep = true;
  }

  build(); alloc();

  const canvas = gl.canvas;
  if (canvas && canvas.addEventListener) {
    // preventDefault is what makes a restore possible at all
    canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); lost = true; gen++; });
    canvas.addEventListener('webglcontextrestored', () => {
      try { R = null; windM = null; shared = null; query = null; build(); alloc(); lost = false; } catch (err) { console.error('[gas] could not come back after a lost context', err); }
    });
  }

  /* ───────────── input ───────────── */
  function push(q, x, y, r, s, a, b, c, d) {
    if (q.n >= QUEUE) return;
    const o = q.n++ * 4;
    q.p[o] = x; q.p[o + 1] = y; q.p[o + 2] = r; q.p[o + 3] = s;
    q.c[o] = a; q.c[o + 1] = b; q.c[o + 2] = c; q.c[o + 3] = d;
  }
  const chan = (c, i) => clamp(num(c[i]), 0, 1);

  function splat(x, y, vx, vy, radius, dye) {
    if (lost || !Number.isFinite(x) || !Number.isFinite(y)) return;
    const r = clamp(num(radius, 20), 2, 2000), gy = doc.h - y;
    let src = 0;
    if (dye) {
      const p = dye.paint, w = dye.wisp;
      if (p) {
        const a = p.length > 3 ? chan(p, 3) : 1;
        if (a > 0) {
          if (qErase.n || qPaint.n >= QUEUE) flush(); // keep the order things were asked for
          push(qPaint, x, gy, r, 0, chan(p, 0), chan(p, 1), chan(p, 2), a);
          src = 4 * Math.min(1, a * 6);
          paintEmpty = false;
        }
      }
      if (w) {
        const a = w.length > 3 ? chan(w, 3) : 1;
        if (a > 0) {
          if (qWisp.n >= QUEUE) flush();
          push(qWisp, x, gy, r, 0, chan(w, 0), chan(w, 1), chan(w, 2), a);
          src = Math.max(src, 1.2 * Math.min(1, a * 6));
        }
      }
    }
    const cell = doc.w / R.vw;
    vx = num(vx); vy = -num(vy);
    const sp = Math.hypot(vx, vy);
    if (sp > 0.01 || src > 0) {
      push(qVel, x / doc.w * R.vw, gy / doc.h * R.vh, Math.max(r / cell, 2), src, sp ? vx / sp : 0, sp ? vy / sp : 0, Math.min(sp, VMAX) / cell, 0);
    }
  }

  function erase(x, y, radius, strength = 1) {
    if (lost || paintEmpty || !Number.isFinite(x) || !Number.isFinite(y)) return;
    if (qPaint.n || qErase.n >= QUEUE) flush();
    push(qErase, x, doc.h - y, clamp(num(radius, 20), 1, 4000), 0, 0, 0, 0, clamp(num(strength, 1), 0, 1));
  }

  /* ───────────── dye deposits ───────────── */
  function quads(q, t, wipeOut) {
    if (!q.n) return;
    G.use(P.dye); G.into(t);
    gl.enable(gl.BLEND); gl.blendEquation(gl.FUNC_ADD);
    if (wipeOut) gl.blendFunc(gl.ZERO, gl.ONE_MINUS_SRC_ALPHA); else gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.uniform2f(G.u.uDoc, doc.w, doc.h);
    gl.uniform1f(G.u.uTime, time); gl.uniform1f(G.u.uErase, wipeOut ? 1 : 0);
    for (let i = 0; i < q.n; i += N) {
      const m = Math.min(N, q.n - i);
      pB.set(q.p.subarray(i * 4, (i + m) * 4)); cB.set(q.c.subarray(i * 4, (i + m) * 4));
      gl.uniform4fv(G.u.uP, pB); gl.uniform4fv(G.u.uC, cB);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, m);
    }
    gl.disable(gl.BLEND);
    q.n = 0;
  }
  /** put queued dye down (and take erased dye up) without moving anything. Inside begin/end. */
  function deposit() {
    if (qPaint.n || qErase.n) version++;
    quads(qPaint, R.paint.a, false);
    quads(qErase, R.paint.a, true);
    if (qWisp.n) { wispFor = WISP_LIFE; quads(qWisp, R.wisp.a, false); }
  }
  function flush() {
    if (lost || !(qPaint.n || qErase.n || qWisp.n)) return;
    G.begin(); deposit(); G.end();
  }

  /* ───────────── the solver ───────────── */
  function jacobi(l, iters) {
    G.use(P.jacobi); G.tex('uDiv', 1, l.div);
    for (let i = 0; i < iters; i++) { G.tex('uP', 0, l.pa); G.draw(l.pb); const t = l.pa; l.pa = l.pb; l.pb = t; }
  }

  function solve(dt) {
    const { vel, levels, vw, vh } = R, cx = doc.w / vw, cy = doc.h / vh;
    for (let i = 0; i < qVel.n; i += N) {
      const m = Math.min(N, qVel.n - i);
      pB.set(qVel.p.subarray(i * 4, (i + m) * 4)); cB.set(qVel.c.subarray(i * 4, (i + m) * 4));
      G.use(P.splat); G.tex('uVel', 0, vel.a); gl.uniform1i(G.u.uCount, m);
      gl.uniform4fv(G.u.uP, pB); gl.uniform4fv(G.u.uV, cB); G.draw(vel.b); flip(vel);
    }
    G.use(P.curl); G.tex('uVel', 0, vel.a); G.draw(R.curl);

    const st = app.store && app.store.state, env = st && st.env;
    const up = env && env.nbodyG > 0 ? 0 : 1; // nothing rises in space
    G.use(P.velocity);
    G.tex('uVel', 0, vel.a); G.tex('uCurl', 1, R.curl); G.tex('uWisp', 2, R.wisp.a); G.tex('uPaint', 3, R.paint.a);
    gl.uniform2f(G.u.uN, vw, vh); gl.uniform1f(G.u.uDt, dt); gl.uniform1f(G.u.uTime, time);
    gl.uniform1f(G.u.uDecay, Math.exp(-dt / (live > 0 ? LOOK.tauLive : LOOK.tau)));
    gl.uniform1f(G.u.uEps, LOOK.confine); gl.uniform1f(G.u.uLive, live); gl.uniform2f(G.u.uAmb, LOOK.stirWisp, LOOK.stir); gl.uniform1f(G.u.uMax, VMAX / cx);
    gl.uniform3f(G.u.uBuoy, LOOK.liftWisp * up, LOOK.liftPaint * up, cx);
    G.draw(vel.b); flip(vel);

    // the newest splats are the ones that push gas aside
    const m = Math.min(N, qVel.n), from = (qVel.n - m) * 4;
    pB.set(qVel.p.subarray(from, from + m * 4));
    G.use(P.div); G.tex('uVel', 0, vel.a); gl.uniform2f(G.u.uN, vw, vh); gl.uniform1i(G.u.uCount, m);
    gl.uniform4fv(G.u.uP, pB); G.draw(levels[0].div);
    qVel.n = 0;
    for (let i = 1; i < levels.length; i++) {
      G.use(P.restrict); G.tex('uSrc', 0, levels[i - 1].div);
      gl.uniform2f(G.u.uRatio, levels[i - 1].w / levels[i].w, levels[i - 1].h / levels[i].h); G.draw(levels[i].div);
    }
    for (let i = levels.length - 1; i >= 0; i--) {
      const l = levels[i], c = levels[i + 1];
      if (c) { G.use(P.prolong); G.tex('uSrc', 0, c.pa); gl.uniform2f(G.u.uRatio, l.w / c.w, l.h / c.h); G.draw(l.pa); } else G.wipe(l.pa);
      jacobi(l, ITERS[i]);
    }
    G.use(P.project); G.tex('uVel', 0, vel.a); G.tex('uP', 1, levels[0].pa); G.draw(vel.b); flip(vel);

    G.use(P.flow); G.tex('uVel', 0, vel.a); G.tex('uCurl', 1, R.curl);
    gl.uniform2f(G.u.uN, vw, vh); gl.uniform2f(G.u.uCell, cx, cy); gl.uniform2f(G.u.uSize, R.flow.w, R.flow.h);
    gl.uniform1f(G.u.uTime, time); gl.uniform1f(G.u.uDetail, LOOK.detail); G.draw(R.flow);
    windM.update(P.wind, R.flow, R.wind);
  }

  function solveCpu(dt) {
    cpu.step(dt, Math.exp(-dt / (live > 0 ? LOOK.tauLive : LOOK.tau)), qVel.n, qVel.p, qVel.c, time, live, VMAX * R.vw / doc.w);
    qVel.n = 0;
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, R.flow.tex);
    unpackDefaults();
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, R.vw, R.vh, gl.RGBA, gl.FLOAT, cpu.pack());
    cpu.toWind(zeroWind);
  }
  function unpackDefaults() {
    gl.bindBuffer(gl.PIXEL_UNPACK_BUFFER, null);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4); gl.pixelStorei(gl.UNPACK_ROW_LENGTH, 0);
    gl.pixelStorei(gl.UNPACK_SKIP_PIXELS, 0); gl.pixelStorei(gl.UNPACK_SKIP_ROWS, 0);
  }

  function advect(d, guess, dt, keep, bleed, clot) {
    G.use(P.advect); G.tex('uSrc', 0, d.a); G.tex('uFlow', 1, R.flow); gl.uniform2f(G.u.uDtInv, dt / doc.w, dt / doc.h); G.draw(guess);
    G.use(P.correct); G.tex('uSrc', 0, d.a); G.tex('uFlow', 1, R.flow); G.tex('uGuess', 2, guess);
    gl.uniform2f(G.u.uDtInv, dt / doc.w, dt / doc.h);
    gl.uniform1f(G.u.uKeep, keep); gl.uniform1f(G.u.uBleed, bleed); gl.uniform2f(G.u.uClot, clot * dt, clot ? 0.007 * dt : 0);
    G.draw(d.b); flip(d);
  }

  function sleep() {
    if (asleep) return;
    asleep = true;
    if (R.vel) { G.wipe(R.vel.a); G.wipe(R.vel.b); G.wipe(R.flow); }
    if (cpu) { cpu.clear(); zeroWind.data.fill(0); }
    if (windM) windM.still();
    G.wipe(R.wisp.a);
  }

  let query = null;
  function step(dt, o) {
    stepped = true;
    if (lost || !R) return;
    dt = num(dt);
    if (dt <= 0) return;
    const paintLive = !!(o && o.paintLive);
    if (!paintLive) live = 0;
    // above ~100 Hz, solve every other frame: half the work and half the resampling blur
    acc += dt;
    if (acc < 0.0095) return;
    dt = Math.min(acc, 0.05); acc = 0;
    time = (time + dt) % 3600;
    if (paintLive) { live = Math.min(1, live + dt * 4); stirFor = STIR_LIFE; }
    if (qVel.n) stirFor = STIR_LIFE;
    if (!qVel.n && !qPaint.n && !qErase.n && !qWisp.n && stirFor <= 0 && wispFor <= 0 && asleep) return;

    if (timer && query && gl.getQueryParameter(query, gl.QUERY_RESULT_AVAILABLE)) {
      if (!gl.getParameter(timer.GPU_DISJOINT_EXT)) stats.gpuMs += (gl.getQueryParameter(query, gl.QUERY_RESULT) / 1e6 - stats.gpuMs) * 0.1;
      gl.deleteQuery(query); query = null;
    }
    const timing = timer && !query && !gl.getQuery(timer.TIME_ELAPSED_EXT, gl.CURRENT_QUERY);
    if (timing) { query = gl.createQuery(); gl.beginQuery(timer.TIME_ELAPSED_EXT, query); }

    G.begin();
    deposit();
    if (stirFor > 0 || wispFor > 0) {
      asleep = false;
      if (cpu) solveCpu(dt); else solve(dt);
      if (paintLive && !paintEmpty) { advect(R.paint, R.guessP, dt * LOOK.weight, 1, 0, caps.gpu ? LOOK.clot : 0); version++; }
      if (wispFor > 0) advect(R.wisp, R.guessW, dt, Math.exp(-dt / WISP_TAU), dt * 0.02 + (caps.gpu ? 0 : 0.002), 0);
      stirFor -= dt; wispFor -= dt;
      if (wispFor <= 0 && stirFor > 0) G.wipe(R.wisp.a);
    }
    if (stirFor <= 0 && wispFor <= 0) sleep();
    G.end();
    if (timing) gl.endQuery(timer.TIME_ELAPSED_EXT);
    stats.awake = !asleep; stats.steps++;
  }

  // While time is frozen main does not call step(): dye that was painted must still show up.
  if (app.bus && app.bus.on) app.bus.on('frame', () => { if (!stepped) { flush(); qVel.n = 0; } stepped = false; });

  /* ───────────── whole-painting operations ───────────── */
  function clear(which) {
    if (lost || !R) return;
    G.begin();
    if (which !== 'wisp') { G.wipe(R.paint.a); G.wipe(R.paint.b); qPaint.n = qErase.n = 0; paintEmpty = true; version++; shared = null; }
    if (which !== 'paint') { G.wipe(R.wisp.a); G.wipe(R.wisp.b); qWisp.n = 0; wispFor = 0; }
    qVel.n = 0; stirFor = 0;
    if (R.vel) { G.wipe(R.vel.a); G.wipe(R.vel.b); G.wipe(R.flow); }
    if (cpu) { cpu.clear(); zeroWind.data.fill(0); }
    if (windM) windM.still();
    G.end();
  }

  function copy(src, dst, mode) {
    G.use(P.copy); G.tex('uSrc', 0, src); gl.uniform2f(G.u.uSize, dst.w, dst.h); gl.uniform1i(G.u.uMode, mode); G.draw(dst);
  }

  /** Most strokes are not farts, so undo steps that share the same gas painting share one 8-bit copy. */
  function snapshot() {
    if (lost || !R) return null;
    flush();
    if (paintEmpty) return { gen, img: null };
    if (!shared || shared.version !== version) {
      G.begin();
      const t = G.target(R.paint.a.w, R.paint.a.h, caps.rgba8);
      copy(R.paint.a, t, 0);
      G.end();
      shared = { t, version, refs: 0 };
    }
    shared.refs++;
    return { gen, img: shared };
  }
  function restore(h) {
    if (!h || lost || !R) return;
    qPaint.n = qErase.n = 0;
    if (!h.img || h.gen !== gen) {
      if (!paintEmpty) { G.begin(); G.wipe(R.paint.a); G.end(); version++; }
      paintEmpty = true;
      return;
    }
    if (h.img.version === version) return;
    G.begin(); copy(h.img.t, R.paint.a, 0); G.end();
    h.img.version = ++version; shared = h.img; paintEmpty = false;
  }
  function release(h) {
    if (!h || !h.img || h.done) return;
    h.done = true;
    if (--h.img.refs > 0) return;
    if (shared === h.img) shared = null;
    if (h.gen === gen && !lost) G.free(h.img.t);
  }

  function exportPaint() {
    if (lost || !R) return null;
    flush();
    if (paintEmpty) return null;
    const { w, h } = R.paint.a, data = new Uint8Array(w * h * 4);
    G.begin();
    const t = G.target(w, h, caps.rgba8);
    copy(R.paint.a, t, 1);
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
    gl.pixelStorei(gl.PACK_ALIGNMENT, 4); gl.pixelStorei(gl.PACK_ROW_LENGTH, 0);
    gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, data);
    G.free(t); G.end();
    for (let i = 3; i < data.length; i += 4) if (data[i]) return { w, h, data };
    return null; // it had all been wiped off
  }

  function importPaint(o) {
    if (lost || !R) return false;
    clear('paint');
    if (!o) return false;
    const w = o.w | 0, h = o.h | 0, max = Math.min(8192, gl.getParameter(gl.MAX_TEXTURE_SIZE));
    if (w < 1 || h < 1 || w > max || h > max || !o.data || o.data.length !== w * h * 4) { console.warn('[gas] importPaint: bad data ignored'); return false; }
    const px = o.data instanceof Uint8Array ? o.data : new Uint8Array(o.data.buffer || o.data, o.data.byteOffset || 0, w * h * 4);
    G.begin();
    const raw = G.target(w, h, caps.rgba8, gl.NEAREST, false), pre = G.target(w, h, caps.dye);
    gl.bindTexture(gl.TEXTURE_2D, raw.tex);
    unpackDefaults();
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, px);
    // premultiply at its own size first: resizing straight alpha would draw dark fringes
    copy(raw, pre, 2); copy(pre, R.paint.a, 0);
    G.free(raw); G.free(pre); G.end();
    paintEmpty = false; version++;
    return true;
  }

  function velocityAt(x, y, out = [0, 0]) {
    const f = windM ? windM.wind : zeroWind, { w, h, data } = f;
    const u = clamp(num(x) / doc.w * w - 0.5, 0, w - 1.001), v = clamp(num(y) / doc.h * h - 0.5, 0, h - 1.001);
    const i = u | 0, j = v | 0, a = u - i, b = v - j, o = (j * w + i) * 2, q = o + w * 2;
    for (let k = 0; k < 2; k++) {
      out[k] = (data[o + k] * (1 - a) + data[o + 2 + k] * a) * (1 - b) + (data[q + k] * (1 - a) + data[q + 2 + k] * a) * b;
    }
    return out;
  }

  return {
    splat, step, erase, clear, snapshot, restore, release, exportPaint, importPaint, velocityAt, stats,
    setDoc() { if (!lost) alloc(); },
    get wispTex() { return R ? R.wisp.a.tex : null; },
    get paintTex() { return R ? R.paint.a.tex : null; },
    get wind() { return windM ? windM.wind : zeroWind; },
    /** for the dev harness only */
    _dev: { LOOK, ITERS, get R() { return R; }, get P() { return P; }, get G() { return G; } },
  };
}
