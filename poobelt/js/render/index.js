// The picture of a fight, about ten draws: stains stamped into a picture that stays for the match, the poop in the air as one soft field, the clay camera (js/clay/gpu.js) for the two
// fighters, and one last pass that puts room, stains, shadows, fighters and flying poop together.
import { createGL, FULL_VS } from './gl.js';
import { NOISE } from './glsl.js';
import { createCamera } from '../clay/gpu.js';
import { createLumps } from '../clay/lumps.js';
import { sculpt } from '../clay/figure.js';
import { rigOf } from '../art/anim.js';
import { bakeRoom, plainRoom, PIC } from '../look/dojo.js';
import { createBits, MAX } from '../sim/bits.js';
import { ROOM } from '../core/catalog.js';

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const DAB_VS = `layout(location=0) in vec4 aP; layout(location=1) in vec4 aQ; uniform vec4 uV; out vec2 q; flat out vec4 h;
void main(){ q=vec2(float(gl_VertexID&1),float(gl_VertexID>>1))*2.-1.; h=vec4(aQ.zw,0.,0.); float c=aQ.x,s=aQ.y; vec2 p=aP.xy+mat2(c,s,-s,c)*(q*aP.zw); gl_Position=vec4((p-uV.xy)*uV.zw*2.-1.,0.,1.); }`;
const DAB_FS = `in vec2 q; flat in vec4 h; layout(location=0) out vec4 o0; void main(){ float d=dot(q,q); if(d>1.) discard; float k=(1.-d)*(1.-d); int w=int(h.y+.5); o0=w==0?vec4(k*h.x,0.,0.,0.):w==1?vec4(0.,k*h.x,0.,0.):vec4(0.,0.,k*h.x,0.); }`;
const STAIN_FS = `${NOISE}
in vec2 q; flat in vec4 h; layout(location=0) out vec4 o0; void main(){ float a=atan(q.y,q.x),d=length(q); d+=(vn(vec2(a*1.6+h.y*40.,h.y*17.))-.5)*.42*smoothstep(.2,.9,d); if(d>1.) discard; float k=1.-d*d; o0=vec4(k*h.x,0.,0.,0.); }`;
const FINAL_FS = `${NOISE}
uniform sampler2D tRoom,tStain,tGoo,tMen; uniform vec4 uView; uniform vec2 uSize; uniform vec4 uPic; uniform vec4 uSh[2]; uniform vec4 uHit; uniform vec4 uMood; uniform vec4 uGlow[2];
layout(location=0) out vec4 o0;
const vec3 LD=vec3(-.492,.587,.643);
vec3 poop(vec2 n2,float hgt,vec2 w,float wet){ vec3 n=normalize(vec3(-n2,1.)); float f=vn(w*.55)*.6+vn(w*1.7+4.)*.4; vec3 al=vec3(.148,.056,.014)*(.62+.8*f); float nl=max(dot(n,LD)*.9+.1,0.),nh=max(dot(n,normalize(LD+vec3(0,0,1))),0.);
  vec3 c=al*(vec3(2.1,1.9,1.6)*nl+vec3(.44,.42,.46))+vec3(.95,.92,.85)*wet*(.45*pow(nh,50.)+.055*pow(nh,10.)); return pow(1.-exp(-1.32*c),vec3(.4545)); }
void main(){ vec2 uv=gl_FragCoord.xy/uSize, w=uView.xy+uv*uView.zw; vec2 r=vec2(w.x/uPic.x,1.-(w.y+uPic.z)/uPic.y);
  vec3 c=texture(tRoom,r).rgb; { float lu=dot(c,vec3(.3,.55,.15)); c=mix(vec3(lu),c,mix(.66,.86,smoothstep(60.,30.,w.y)))*mix(.74,.92,smoothstep(60.,30.,w.y)); } float fl=smoothstep(50.,44.,w.y);
  for(int i=0;i<2;i++){ vec2 d=(w-uSh[i].xy)/vec2(uSh[i].z,uSh[i].z*.20+3.); float s=exp(-dot(d,d)*1.5)*uSh[i].w; c*=1.-.62*s*vec3(1.,1.05,.95); }
  vec2 su=vec2(w.x/uPic.x,(w.y+uPic.z)/uPic.y), e=1.4/uPic.xy; float s0=tx(tStain,su).r; if(s0>.02||tx(tStain,su+vec2(0.,e.y*3.)).r>.1){ float rough=(vn(w*.35)-.5)*.16; vec2 g=vec2(tx(tStain,su+vec2(e.x,0.)).r-tx(tStain,su-vec2(e.x,0.)).r,tx(tStain,su+vec2(0.,e.y)).r-tx(tStain,su-vec2(0.,e.y)).r); float k=smoothstep(.13,.20,s0+rough), sh=smoothstep(.10,.35,tx(tStain,su+vec2(-e.x,e.y)*2.4).r); c*=1.-.30*sh*(1.-k); c=mix(c,poop(g*2.6+(vec2(vn(w*.085)+.35*vn(w*.21),vn(w*.085+9.)+.35*vn(w*.21+5.))-.67)*.6,s0,w,.16+.6*smoothstep(.01,.12,length(g))),k*.97); }
  c=mix(c,c*vec3(.80,.78,.88),uMood.y);
  vec4 f=tx(tGoo,uv);
  if(f.g>.01){ float a=smoothstep(.0,1.1,f.g*(.7+.6*vn(w*.05+vec2(0.,uMood.z*1.2)))); c=mix(c,mix(vec3(.62,.66,.26),vec3(.82,.84,.45),vn(w*.09+3.)),a*.7); }
  for(int i=0;i<2;i++) if(uGlow[i].w>.01){ vec2 d=(w-uGlow[i].xy)/uGlow[i].z; float l=length(d), a=atan(d.y,d.x), k=exp(-l*l*2.6)*(.86+.14*sin(a*7.+uMood.z*5.)); c=mix(c,mix(vec3(1.,.42,.16),vec3(1.,.90,.45),smoothstep(.45,1.,k)),clamp(k*uGlow[i].w,0.,.95)); }
  vec4 m=texture(tMen,uv); c=c*(1.-m.a)+m.rgb;
  if(f.b>.01){ float a=clamp(f.b*.9,0.,.55); c=mix(c,vec3(.87,.83,.74),a*(.6+.4*vn(w*.06))); }
  if(uHit.w>0.){ vec2 d=w-uHit.xy; float l=length(d)/uHit.z,a=atan(d.y,d.x),u=1.-uHit.w; float ray=abs(fract(a*1.273+.13*floor(uHit.x))-.5)*2., len=(.62+.5*h12(vec2(floor(a*1.273+.13*floor(uHit.x)),uHit.x)))*(.45+u*.9); float k=step(l,len)*smoothstep(.0,.06,(1.-l/len)*.85-ray)*step(u*.95,l); float core=smoothstep(.34*(1.-u),.20*(1.-u),l); if(uMood.w>.5){ float ring=smoothstep(.10*(1.-u)+.015,0.,abs(l-.25-u*.75)); k=max(k,ring); } c=mix(c,uMood.w>.5?vec3(.45,1.,.93):vec3(1.,.93,.70),k*.95); c=mix(c,vec3(1.,.98,.92),core); }
  float g0=f.r; if(g0>.1){ vec2 p=1.5/uSize; vec2 g=vec2(tx(tGoo,uv+vec2(p.x,0.)).r-tx(tGoo,uv-vec2(p.x,0.)).r,tx(tGoo,uv+vec2(0.,p.y)).r-tx(tGoo,uv-vec2(0.,p.y)).r); float k=smoothstep(.36,.46,g0); float th=clamp(1.75-g0*.5,.7,1.6); c=mix(c,poop(g*2.2*th,g0,w,1.),k); }
  float v=length((uv-.5)*vec2(1.,.85)); c*=1.-.32*smoothstep(.38,.80,v); c=mix(c,c*vec3(1.05,.86,.74),uMood.x*smoothstep(.25,.75,v));
  o0=vec4(c,1.); }`;

export async function createRenderer(canvas, { progress = () => {} } = {}) {
  const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: 'high-performance', preserveDrawingBuffer: false });
  if (!gl) throw new Error('This needs WebGL 2.');
  const doc = { pw: canvas.width || 1280, ph: canvas.height || 720 }, small = matchMedia?.('(pointer: coarse)').matches;
  let G, P = {}, room = null, stain, goo, buf, vao, empty, lost = false, roomPic = null; const SW = PIC.w, SH = PIC.h, inst = new Float32Array((MAX + 40) * 8), stains = new Float32Array(600 * 8); let sn = 0;
  progress(0.15);
  const px = small ? 1.25 : 1.6; roomPic = (await bakeRoom(px, small ? 1 : 2)) || plainRoom(); progress(0.7);
  const cam = createCamera(gl, doc); if (!cam) throw new Error('This graphics card cannot draw the clay.');
  function build() {
    G = createGL(gl); P = { dab: G.program('dab', DAB_VS, DAB_FS), stain: G.program('stain', DAB_VS, STAIN_FS), final: G.program('final', FULL_VS, FINAL_FS) };
    room = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, room); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, roomPic); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    stain = G.target(SW, SH, ['rgba8'], gl.LINEAR); buf = gl.createBuffer(); vao = gl.createVertexArray(); empty = gl.createVertexArray();
    gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, inst.byteLength, gl.DYNAMIC_DRAW); [0, 16].forEach((o, i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 32, o); gl.vertexAttribDivisor(i, 1); }); G.rest(); sized(); wipe();
  }
  function sized() { if (goo) goo.free(); goo = G.target(Math.ceil(doc.pw / 2), Math.ceil(doc.ph / 2), [G.float ? 'rgba16f' : 'rgba8'], gl.LINEAR); G.rest(); }
  function wipe() { gl.bindFramebuffer(gl.FRAMEBUFFER, stain.fbo); gl.viewport(0, 0, SW, SH); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.bindFramebuffer(gl.FRAMEBUFFER, null); sn = 0; }
  build(); progress(0.9);
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); lost = true; });
  canvas.addEventListener('webglcontextrestored', () => { try { goo = null; build(); lost = false; me.dirty = true; } catch (err) { console.error('[render]', err); } });

  /** a stain: middle in room units (y up from the line), half sizes, how thick 0..1 */
  const stamp = (x, y, rx, ry, a) => { if (sn >= 600) return; const o = sn++ * 8; stains[o] = x; stains[o + 1] = y; stains[o + 2] = rx; stains[o + 3] = ry; stains[o + 4] = 1; stains[o + 5] = 0; stains[o + 6] = a; stains[o + 7] = (x * 0.137 + y * 0.71) % 1; };
  const bits = createBits({ stamp }), men = [createLumps(), createLumps()], figs = [0, 1].map((i) => ({ k: men[i], f: 1, x: 0, y: 0, tint: [0, 0, 0, 0], wet: 0, flash: 0 })), spots = [spot(), spot()], order = [];
  function spot() { return { ok: false, hand: [0, 0], hand2: [0, 0], head: [0, 0], chest: [0, 0], rump: [0, 0], bum: [0, 0, 1, 0], stuck: [] }; }
  const look = (p) => spots[p], view = { x: 0, y: 0, k: 1, w: 800, h: 450 }, eye = { x: ROOM.w / 2, w: 780, ok: false };
  const shadow = new Float32Array(8), glow = new Float32Array(8), flare = [0, 0], star = { x: 0, y: 0, r: 0, t: 9, parry: 0, len: 0.15 }; let shakeT = 0, shakeA = 0, T = 0, punch = 0;
  const me = {
    gl, doc, cam, bits, view, spots, men, stats: cam.stats, dirty: true, draws: 0,
    get lost() { return lost; }, get T() { return T; },
    size(w, h) { w = Math.round(w / 2) * 2; h = Math.round(h / 2) * 2; if (w === doc.pw && h === doc.ph) return; canvas.width = doc.pw = w; canvas.height = doc.ph = h; if (!lost) { sized(); cam.resize(); } me.dirty = true; },
    /** a new match: the room is clean again */
    fresh() { if (!lost) wipe(); bits.clear(); eye.ok = false; star.t = 9; shakeA = 0; for (const s of spots) s.ok = false; },
    /** the camera jumps to its next place instead of gliding */
    cut() { eye.ok = false; }, budget(v) { cam.budget = v; },
    /** where a place in the room is in the picture now: shares of its width and height, from the top left */
    place(x, y) { return [(x - view.x) / view.w, 1 - (y - view.y) / view.h]; },
    /** what the rules said in one step */
    hear(events, b) { for (const e of events) { if (e.type === 'hit') { const m = e.amount; star.x = e.x; star.y = e.y; star.r = e.more ? 34 : 44 + m * 4.4; star.t = 0; star.parry = 0; star.len = 0.15; shake(e.move === 'brown' ? (e.more ? 7 : 16) : 2 + m * 0.95); if (m > 11) punch = 1; } else if (e.type === 'parry') { star.x = e.x; star.y = e.y; star.r = 130; star.t = 0; star.parry = 1; star.len = 0.34; shake(7); punch = 1; } else if (e.type === 'loaded') { flare[e.p] = 1; } else if (e.type === 'touch' && e.hard) shake(12); else if (e.type === 'act' && (e.move === 'jet' || e.move === 'gey')) shake(5); else if (e.type === 'thud') shake(6); else if (e.type === 'broken') shake(8); else if (e.type === 'act' && e.move === 'brown') shake(14); else if (e.type === 'act' && e.move === 'blast') shake(6); else if (e.type === 'over') punch = 1.6; } if (spots[0].ok) bits.hear(events, b, look); },
    bitsStep(dt, b) { if (spots[0].ok) bits.step(dt, b, look); },
    /** lets the bodies glide on towards their pose without drawing anything */
    pose(b, dt) { T += dt; for (const f of b.fighters) sculpt(men[f.i], f, rigOf(f, T), T); },
    /** dt: time on the wall, which goes on when the bout holds its breath. calm: no shaking (settings) */
    draw(b, dt, { calm = false, frame = null, glow: lit = !frame } = {}) {
      if (lost) return; T += dt; star.t += dt; shakeT += dt; shakeA *= Math.exp(-dt * 8); punch *= Math.exp(-dt * 5); for (let i = 0; i < 2; i++) flare[i] *= Math.exp(-dt * 4); aim(b, dt, frame); me.draws = 0;
      const f0 = b.fighters[0], f1 = b.fighters[1];
      for (const f of b.fighters) { const r = sculpt(men[f.i], f, rigOf(f, T), T), g = figs[f.i], s = spots[f.i], k = men[f.i]; g.f = r.f; g.y = f.y || 0; g.x = f.x + (f.state === 'hit' && b.freeze > 0 ? Math.sin(T * 130) * 3 : 0); g.flash = f.state === 'hit' && b.freeze > b.freezeMax * 0.6 && b.freezeMax > 0.06 ? 0.35 : 0;
        const at = (o, x, y) => { o[0] = g.x + x * r.f; o[1] = y + g.y; }, near = f.facing * r.f > 0; for (const [x, y, n] of k.spots) at(n === 'head' ? s.head : n === 'chest' ? s.chest : n === 'rump' ? s.rump : (n === 'hand1') === near ? s.hand : s.hand2, x, y); at(s.bum, k.bum[0], k.bum[1]); s.bum[2] = k.bum[2] * r.f; s.bum[3] = k.bum[3];
        s.stuck.length = 0; for (const p of k.stuck) s.stuck.push([g.x + p[0] * r.f, p[1] + g.y]); s.ok = true; const lift = Math.max(0, s.rump[1] - f.char.size[1] * 0.55); shadow[f.i * 4] = (s.rump[0] + s.chest[0]) / 2; shadow[f.i * 4 + 1] = -4; shadow[f.i * 4 + 2] = f.char.hw * (f.state === 'down' || f.state === 'fall' ? 2.1 : 1.55) * (1 + lift * 0.004); shadow[f.i * 4 + 3] = 1 / (1 + lift * 0.012); const o = f.i * 4, on = f.load >= 1 && f.state !== 'covered' && lit ? 0.74 + 0.2 * Math.sin(T * 6 + f.i) : 0; glow[o] = s.bum[0] - f.facing * 2; glow[o + 1] = s.bum[1]; glow[o + 2] = f.char.hw * (1.2 + flare[f.i] * 1.5); glow[o + 3] = Math.min(1, on + flare[f.i] * 0.9) * (lit ? 1 : 0); }
      // the one who is doing something is in front, and the one being sat on is behind
      const front = (f) => (f.state === 'held' ? (f.throwKind === 'sit' || f.throwKind === 'hat' ? -2 : 2) : f.state === 'move' && f.phase !== 'rec' ? 2 : f.state === 'move' || f.state === 'grab' ? 1 : f.state === 'down' ? -1 : f.y > 0 ? 0.5 : 0) + f.i * 0.1; const swap = front(f0) > front(f1); order[0] = figs[swap ? 1 : 0]; order[1] = figs[swap ? 0 : 1];
      field(b); const men2 = cam.layer(order, view); if (sn) stick();
      gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, doc.pw, doc.ph); gl.disable(gl.BLEND); gl.bindVertexArray(empty);
      const D = P.final.use().tex({ tRoom: room, tStain: stain.texs[0], tGoo: goo.texs[0], tMen: men2 }).f4('uView', view.x, view.y, view.w, view.h).f2('uSize', doc.pw, doc.ph).f4('uPic', PIC.w, PIC.h, PIC.below, 0); void calm;
      gl.uniform4fv(D.u.uSh, shadow); gl.uniform4fv(D.u.uGlow, glow); D.f4('uHit', star.x, star.y, star.r, star.t < star.len ? 1 - star.t / star.len : 0).f4('uMood', b.sudden ? 1 : 0, b.state === 'over' ? Math.min(0.8, b.t) : b.freeze > 0.08 ? 0.5 : 0, T % 100, star.parry); gl.drawArrays(gl.TRIANGLES, 0, 3); G.rest(); me.dirty = false;
    },
  };
  function shake(a) { shakeA = Math.max(shakeA, a); }
  function aim(b, dt, frame) {
    const [p, q] = b.fighters, asp = doc.pw / doc.ph, gap = Math.abs(p.x - q.x), most = Math.min(PIC.w, (PIC.h - 4) * asp); let w = clamp(gap * 1.12 + 300, 560, 900), x = (p.x + q.x) / 2; if (asp < 1.35) w = Math.max(gap + 250, 470); { const y = Math.max(p.state === 'squat' ? 60 : p.y, q.state === 'squat' ? 60 : q.y); if (y > 0) w = Math.max(w, (Math.max(p.char.size[1], q.char.size[1]) + 170) * 1.32 * asp); }      // room over their heads for a jump
    if (frame) { w = frame.w; x = frame.x ?? x; } w = Math.min(w, most); if (b.state === 'over' && !frame) w *= 0.86;
    const q2 = eye.ok ? 1 - Math.exp(-dt * (w > eye.w ? 7 : 3)) : 1; eye.w += (w - eye.w) * q2; eye.x += (x - eye.x) * (eye.ok ? 1 - Math.exp(-dt * 9) : 1); eye.ok = true;
    const vw = Math.min(most, eye.w * (1 - punch * 0.045)), vh = vw / asp, low = Math.min(PIC.below - 2, frame ? vh * (frame.low || 0.17) : Math.max(vh * 0.2, 60)), sh = me.steady ? 0 : shakeA; let cx = clamp(eye.x, vw / 2, PIC.w - vw / 2);
    view.w = vw; view.h = vh; view.k = doc.pw / vw; view.x = clamp(cx - vw / 2 + Math.sin(shakeT * 71) * sh * 0.5, 0, PIC.w - vw); view.y = clamp(-low + Math.sin(shakeT * 83 + 1) * sh * 0.5, -PIC.below, PIC.h - PIC.below - vh);
  }
  function dabs(prog, n, data, vx, vy, vw, vh) { prog.use().f4('uV', vx, vy, 1 / vw, 1 / vh); gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, data, 0, n * 8); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n); }
  function field(b) {
    let n = 0; const put = (x, y, rx, ry, c, s, a, kind) => { if (n >= MAX + 40 || x + rx + ry < view.x || x - rx - ry > view.x + view.w) return; const o = n++ * 8; inst[o] = x; inst[o + 1] = y; inst[o + 2] = rx; inst[o + 3] = ry; inst[o + 4] = c; inst[o + 5] = s; inst[o + 6] = a; inst[o + 7] = kind; };
    for (let i = 0; i < bits.n; i++) { const r = bits.R[i], k = bits.K[i]; if (k) { put(bits.X[i], bits.Y[i], r * 1.8, r * 1.8, 1, 0, Math.min(1, bits.L[i] * 2) * Math.min(1, bits.A[i] * 12) * (k === 1 ? 0.5 : 0.38), k); continue; } const v = Math.hypot(bits.VX[i], bits.VY[i]) || 1, st = Math.min(2.5, 1 + Math.max(0, v - 240) / 760); put(bits.X[i], bits.Y[i], r * 1.65 * st, r * 1.65 / Math.sqrt(st) * 1.1, bits.VX[i] / v, bits.VY[i] / v, 1, 0); }
    for (const s of b.shots) if (s.kind === 'lob') { const [x, y] = bits.lobAt(s), a = s.t * 9; put(x, y, 34, 30, Math.cos(a), Math.sin(a), 1, 0); for (let i = 0; i < 5; i++) put(x + Math.cos(a + i * 1.257) * 17, y + Math.sin(a + i * 1.257) * 15, 13 + i, 13 + i, 1, 0, 0.42, 0); }
    for (const s of b.shots) if (s.kind === 'crumb') { const a = s.t * 11 + s.spin, q = 0.75 + s.weak * 1.6; put(s.x, s.y, 25 * q, 21 * q, Math.cos(a), Math.sin(a), 1, 0); put(s.x + Math.cos(a) * 9, s.y + Math.sin(a) * 8, 13 * q, 12 * q, 1, 0, 0.6, 0); }
    gl.bindFramebuffer(gl.FRAMEBUFFER, goo.fbo); gl.viewport(0, 0, goo.w, goo.h); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); if (!n) return; gl.enable(gl.BLEND); gl.blendEquation(gl.FUNC_ADD); gl.blendFunc(gl.ONE, gl.ONE); dabs(P.dab, n, inst, view.x, view.y, view.w, view.h); gl.disable(gl.BLEND);
  }
  function stick() { gl.bindFramebuffer(gl.FRAMEBUFFER, stain.fbo); gl.viewport(0, 0, SW, SH); gl.enable(gl.BLEND); gl.blendEquation(gl.FUNC_ADD); gl.blendFunc(gl.ONE, gl.ONE); dabs(P.stain, sn, stains, 0, -PIC.below, SW, SH); gl.disable(gl.BLEND); sn = 0; }
  return me;
}
