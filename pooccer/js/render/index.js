// Pooccer: the renderer (CONTRACT.md, "The look"). The bathroom is put together once a match (or a resize) into one picture a little larger than the canvas; a frame is
// that picture, the ball (ball.js) and one or two batches of sprites. One pass, no post-processing (HEAT).
// The stage writes the batch itself: stage.lay(match, alpha) fills stage.batch.B, 20 floats a sprite (SPRITE in stage/list.js), and says after how many of them the ball is drawn.
import { helpers } from './gl.js';
import { VIEW, LAY, PITCH, TEAMS } from '../core/catalog.js';
import { ROOM } from '../art/things.js';
import { WORDS } from './words.js';
import { createPaint } from './paint.js';
import { ARENAS } from '../core/arenas.js';
import { SOLID, setSolids } from './solid.js';
import { BALL_VS, BALL_FS } from './ball.js';

export const MAX = 1000, FLOATS = 20;
const EDGE = 70;      // sheet units of floor kept beyond every edge, so that a shake never shows the end of the picture
const QUAD_VS = `uniform vec4 uAt, uAx; uniform vec2 uView; out vec2 v,w; void main(){ vec2 q=vec2(float(gl_VertexID&1),float((gl_VertexID>>1)&1)); v=q; q=q*2.-1.; w=q; vec2 p=uAt.xy+uAx.xy*q.x+uAx.zw*q.y; gl_Position=vec4(p.x/uView.x*2.-1.,1.-p.y/uView.y*2.,0.,1.); }`;
const NOISE = `float h(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); } float n(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }`;
/* the outline of the wall and the two toilets, in pitch units from the middle: < 0 inside */
const SHAPE = `float rr(vec2 p,vec2 b,float r){ vec2 q=abs(p)-b+r; return length(max(q,0.))+min(max(q.x,q.y),0.)-r; }
float shape(vec2 p){ vec2 H=vec2(${PITCH.L / 2}.,${PITCH.W / 2}.); float d=rr(p,H+19.,${PITCH.corner + 19}.); vec2 a=vec2(abs(p.x)-H.x-2.,p.y), e=a/vec2(83.,${PITCH.mouth + 26}.); d=min(d,(length(e)-1.)*83.); return min(d,rr(a-vec2(99.,0.),vec2(22.,88.),6.)); }`;
/* round it: dark clay with thumb marks, and the soft shadow of the wall on it */
const GROUND_FS = `in vec2 v,w; uniform vec3 uGround; uniform vec2 uView; uniform vec4 uLay; out vec4 o; ${NOISE} ${SHAPE}
float dents(vec2 p){ vec2 i=floor(p),f=p-i; float s=0.; for(int y=-1;y<2;y++)for(int x=-1;x<2;x++){ vec2 g=vec2(x,y),c=i+g; vec2 q=g+.15+.7*vec2(h(c),h(c+7.))-f; float d=1.-dot(q,q); if(d>0.) s-=d*d*d*(.4+.6*h(c+3.)); } return s; }
float up(vec2 p){ return dents(p/58.)*5.+dents(p/23.+9.)*1.6+n(p/7.)*.8; }
void main(){ vec2 p=v*uView; float e=1.5,a=up(p+vec2(e,0.))-up(p-vec2(e,0.)),b=up(p+vec2(0.,e))-up(p-vec2(0.,e)); vec3 nn=normalize(vec3(-a/e*.5,-b/e*.5,1.)); float l=clamp(dot(nn,normalize(vec3(-.5,-.6,.75))),0.,1.);
  vec2 s=p-uLay.xy-vec2(9.,15.), q=(uLay.w>.5?vec2(-s.y,s.x):s)/uLay.z; float sh=smoothstep(34.,-10.,shape(q)); vec3 c=uGround*(.35+1.0*l)*(.94+.12*n(p/120.)); o=vec4(c*(1.-.62*sh),1.); }`;
/* what is fine on a floor: pat(p) is multiplied into the baked picture, which has the light and the shadows. uKind as in core/arenas.js (look.pattern), uC its colours against the first one, uL where the light comes from.
   0 tiles: nothing. 1 wood: grain. 2 ice: scratches, clouds. 3 stone: slime. 4 sand: ripples, grains. 5 carpet: rings of the seventies, pile. 6 lawn: mown in stripes, daisies, puddles (uPud). 7 dust: craters */
const PATTERN = `uniform int uKind; uniform vec3 uC[4]; uniform vec2 uL; uniform vec4 uPud[2];
float fb(vec2 p){ return n(p)*.55+n(p*2.1+7.)*.3+n(p*4.3+3.)*.15; }
float pits(vec2 p,float s,float few){ vec2 g=p/s, i=floor(g); float z=0.; for(int y=-1;y<2;y++)for(int x=-1;x<2;x++){ vec2 c=i+vec2(x,y); if(h(c+5.)>few) continue; vec2 q=g-c-.3-.4*vec2(h(c),h(c+9.)); float r=.16+.26*h(c+3.), d=length(q)/r; z+=r*s*(d<1.?-.34*(1.-d*d):0.)+r*s*.11*exp(-pow((d-1.05)*4.5,2.)); } return z; }
float hg(vec2 p){ if(uKind==4){ float a=p.x*.09+p.y*.035+5.*n(p/140.)+1.6*n(p/40.); return sin(a*1.9)*.9*(.35+.65*n(p/190.+4.))+n(p/3.)*.9+fb(p/60.)*6.; } if(uKind==7) return pits(p,150.,.5)+pits(p+40.,56.,.35)+pits(p+11.,21.,.25)+fb(p/24.)*3.+n(p/3.)*.5; if(uKind==5) return n(p/2.2)*1.5+n(p/5.+3.)*.8; if(uKind==6) return n(p*vec2(.55,.16)+n(p/9.)*2.)*1.5+n(p/4.)*.9; return n(p/90.)*2.; }
vec3 pat(vec2 p,out float wet){ wet=0.; vec3 c=vec3(1.); if(uKind==0) return c;
  if(uKind==1){ float row=floor((p.y+426.)/39.), g=n(vec2(p.x/70.+row*9.,p.y*.55+3.*n(vec2(p.x/120.,row))))*.6+n(vec2(p.x/22.,p.y*1.3+row))*.4; return vec3(1.)*(.86+.26*g)*mix(vec3(1.),vec3(1.05,1.,.9),n(p/200.)); }
  if(uKind==2){ c=mix(vec3(1.06,1.05,1.03),uC[1],smoothstep(.3,.75,fb(p/95.))*.85); float s=0.; for(int i=0;i<3;i++){ float f=float(i); vec2 q=p/(150.+70.*f)+f*3.3, id=floor(q); for(int y=-1;y<2;y++)for(int x=-1;x<2;x++){ vec2 k=id+vec2(x,y); vec2 o=q-k-vec2(h(k),h(k+4.)); float r=.35+.6*h(k+8.), a=atan(o.y,o.x), w=smoothstep(.011,.0,abs(length(o)-r))*smoothstep(.0,.5,sin(a+h(k+2.)*6.28)-.35); s=max(s,w*(.5+.5*h(k+6.))); } } c=mix(c,uC[2]*1.16,s*.7); return c*(1.+.06*(n(p/3.)-.5)); }
  if(uKind==3){ float s=smoothstep(.5,.66,fb(p/85.+3.)); wet=s*.7; return mix(vec3(.96+.1*n(p/5.)),vec3(.78,1.05,.62)*(.9+.2*n(p/12.)),s*.62); }
  if(uKind==5){ vec2 T=vec2(120.,130.), q=p+T*.5; vec2 i=floor(q/T), f=q-(i+.5)*T; float r=max(length(f*vec2(1.,.92)),.01), odd=mod(i.x+i.y,2.); float e=length(T*.5-abs(f)); c=vec3(1.); c=mix(c,odd>.5?uC[1]:uC[2],smoothstep(1.5,-1.5,r-52.)); c=mix(c,odd>.5?uC[3]:uC[1],smoothstep(1.5,-1.5,r-37.)); c=mix(c,odd>.5?uC[2]:uC[3],smoothstep(1.5,-1.5,r-20.)); c=mix(c,uC[3],smoothstep(1.5,-1.5,e-15.)); c=mix(vec3(1.02),c,.62); }
  if(uKind==6){ float m=sin(p.x/92.*3.14159); c=mix(uC[1],vec3(1.04),smoothstep(-.12,.12,m)); c*=.9+.2*fb(p/50.); vec2 q=p/74., k=floor(q), o=(q-k-.2-.6*vec2(h(k),h(k+3.)))*74.; if(h(k+7.)<.42){ float a=atan(o.y,o.x), r=length(o); c=mix(c,uC[2]*1.1,smoothstep(1.,-.6,r-4.6-1.5*cos(a*6.))); c=mix(c,vec3(1.5,.95,.35),smoothstep(.8,-.6,r-2.)); } }
  if(uKind==7) c=vec3(.97+.1*fb(p/110.));
  float e=1.4; vec2 d=vec2(hg(p+vec2(e,0.))-hg(p-vec2(e,0.)),hg(p+vec2(0.,e))-hg(p-vec2(0.,e)))/(2.*e); c*=clamp(1.-dot(d,uL)*(uKind==7?.52:uKind==4?.5:.34),.55,1.4);
  for(int i=0;i<2;i++) if(uPud[i].z>0.){ vec2 o=p-uPud[i].xy; float a=atan(o.y,o.x), r=length(o)-uPud[i].z-4.*sin(a*3.+1.)-3.*sin(a*5.); c=mix(c,vec3(.66,.5,.42),smoothstep(13.,-2.,r)*.85); float w=smoothstep(1.5,-1.5,r+5.); vec3 b=uC[3]*(.94+.22*n(o/26.+2.))*(1.+.10*sin(length(o+9.)*.38)*smoothstep(20.,60.,length(o))); c=mix(c,b,w); wet=max(wet,w); }
  return c; }`;
/* the baked room: cut out round the wall and the toilets; the halves told apart by a breath of colour, and a little shine where the window falls on the floor */
const ROOM_FS = `in vec2 v,w; uniform sampler2D uTex; uniform vec2 uHalf, uShine; uniform vec3 uA,uB,uBase; out vec4 o; ${NOISE} ${SHAPE} ${SOLID} ${PATTERN}
void main(){ vec3 c=texture(uTex,v).rgb; vec2 p=w*uHalf; float d=shape(p), al=smoothstep(.6,-.6,d), f=smoothstep(0.,-8.,rr(p,vec2(${PITCH.L / 2}.,${PITCH.W / 2}.),${PITCH.corner}.));
  vec3 t=mix(uA,uB,smoothstep(-2.,2.,p.x)); float g=dot(c,vec3(.3,.59,.11)); c=mix(c,c*t*(1.-.10*n(p/170.)-.05*n(p/60.+5.)),f*smoothstep(-1.,1.,field(p))); if(uKind>0){ float wet, in_=f*smoothstep(-1.,1.,field(p)), lum=vec3(.3,.59,.11).x*c.r+.59*c.g+.11*c.b; vec3 nb=uBase/dot(uBase,vec3(.3,.59,.11)), q=pat(p,wet); if(uKind!=1&&uKind!=3) in_*=1.-smoothstep(.14,.34,length(c/max(lum,.02)-nb)); c=mix(c,c*q,in_); float shn=smoothstep(.62,.8,n(p/vec2(34.,15.)+uL*2.))*wet; c+=in_*shn*.14; } vec2 s=mat2(.86,.5,-.5,.86)*(p-uShine); vec2 k=smoothstep(vec2(190.,120.),vec2(60.,40.),abs(s)); float win=k.x*k.y*(1.-.8*smoothstep(26.,10.,abs(s.x))); c+=f*win*.055*smoothstep(.5,.9,g); o=vec4(c,1.)*al; }`;
/* the picture on the screen, moved by the camera; one half of the floor may flash. uFlash.a how much; uSide -1 left, 1 right, 0 all of it */
const BACK_FS = `in vec2 v; uniform sampler2D uTex; uniform vec4 uFlash, uBox; uniform vec3 uCam; uniform vec2 uView, uGrow; uniform float uSide; out vec4 o;
void main(){ vec2 p=(v*uView-uCam.xy)/uCam.z; vec3 c=textureLod(uTex,vec2((p.x+${EDGE}.)/uGrow.x,1.-(p.y+${EDGE}.)/uGrow.y),0.).rgb;
  if(uFlash.a>0.){ vec2 s=p-uBox.xy, q=(uBox.w>.5?vec2(-s.y,s.x):s)/uBox.z, H=vec2(${PITCH.L / 2}.,${PITCH.W / 2}.), b=abs(q)-H+${PITCH.corner}.; float d=length(max(b,0.))+min(max(b.x,b.y),0.)-${PITCH.corner}., on=smoothstep(0.,-6.,d)*(uSide==0.?1.:smoothstep(-3.,3.,q.x*uSide)); c=mix(c,mix(c*uFlash.rgb*1.25,uFlash.rgb,.45),uFlash.a*on); }
  o=vec4(c,1.); }`;
/* aAt: x, y, kind, e.   aAx: the two half axes.   aUv.   aTint.   aMore: four numbers for the kind */
const BATCH_VS = `layout(location=0) in vec4 aAt; layout(location=1) in vec4 aAx; layout(location=2) in vec4 aUv; layout(location=3) in vec4 aTint; layout(location=4) in vec4 aMore; uniform vec2 uView; uniform vec3 uCam; out vec2 v,q; flat out vec4 t,m; flat out vec2 k; flat out vec3 L; flat out vec2 U; flat out vec4 S;
const vec3 SUN=vec3(-.492,-.586,.643);
void main(){ q=vec2(float(gl_VertexID&1),float((gl_VertexID>>1)&1)); v=aUv.xy+q*aUv.zw; q=q*2.-1.; t=aTint; m=aMore; k=aAt.zw; vec2 ex=aAx.xy/max(length(aAx.xy),1e-4), ey=aAx.zw/max(length(aAx.zw),1e-4); L=normalize(vec3(dot(SUN.xy,ex),dot(SUN.xy,ey),SUN.z)); U=vec2(-ex.y,-ey.y); S=vec4(aUv.xy,aUv.xy+aUv.zw);
  vec2 p=(aAt.xy+aAx.xy*q.x+aAx.zw*q.y)*uCam.z+uCam.xy; gl_Position=vec4(p.x/uView.x*2.-1.,1.-p.y/uView.y*2.,0.,1.); }`;
/* kinds. 0 a clay sprite, lit here (e: how much it glows by itself). 8 the same, and what stands high on it throws a shadow on the rest. 11 only its silhouette, soft: a shadow. 1 a word. 2 a soft blob (e: where it
   starts to fade). 3 a ring (e: how thick). 4 a line with soft ends (e: its length over its width). 5 the floor's muck. 6 water in a bowl (more: how far round, how hard it is flushed). 7 a gauge: a ring that is
   full so far (e: 0..1; more: thickness, colour of the empty part). 9 a glint: four points */
const BATCH_FS = `in vec2 v,q; flat in vec4 t,m; flat in vec2 k; flat in vec3 L; flat in vec2 U; flat in vec4 S; uniform sampler2D uArt,uRel,uWord,uPaint; out vec4 o;
void main(){ float bias=k.x>10.5?2.6:0.; vec4 a=texture(uArt,v,bias), r=texture(uRel,v), w=texture(uWord,v); float al, d=length(q), fw=fwidth(d)*1.2;
  if(k.x>10.5){ o=vec4(t.rgb,1.)*(a.a*t.a); return; }
  if(k.x<.5||k.x>7.5&&k.x<8.5){ if(a.a<.004) discard; vec3 n=r.xyz*2.-1.; float ln=length(n), gl=clamp((1.-ln)/.3,0.,1.), sh=0.; n/=max(ln,.01);
    if(k.x>1.){ for(int i=1;i<5;i++){ float s=float(i)*.075; vec2 u=clamp(v+L.xy*s*.5*(S.zw-S.xy),S.xy,S.zw); sh=max(sh,smoothstep(.03,.12,textureLod(uRel,u,1.).a-r.a-s*.62)*(1.-float(i)*.12)); } }
    vec3 al3=pow(a.rgb,vec3(2.2))*t.rgb; float nl=dot(n,L); vec3 wr=clamp((vec3(nl)+vec3(.20,.12,.10))/vec3(1.16),0.,1.)*mix(vec3(1.),vec3(.22,.18,.2),sh);
    vec3 e=vec3(2.,1.84,1.62)*wr+mix(vec3(.37,.31,.30),vec3(.48,.48,.55),.5+.5*dot(n.xy,U))*(.55+.45*n.z); float nh=max(dot(n,normalize(L+vec3(0,0,1))),0.);
    vec3 c=al3*e+vec3(2.,1.84,1.62)*(1.-sh)*mix(.035*pow(nh,12.),.40*pow(nh,80.)+.07*pow(nh,14.),gl); c=pow(1.-exp(-1.35*c),vec3(.4545)); c=mix(c,a.rgb*t.rgb*1.12,k.y); o=vec4(c,1.)*(a.a*t.a); return; }
  if(k.x<1.5){ o=vec4(w.rgb*t.rgb,w.a)*t.a; return; }
  if(k.x>4.5&&k.x<5.5){ o=texture(uPaint,q*.5+.5)*t.a; return; }
  float an=atan(q.y,q.x);
  if(k.x>5.5&&k.x<6.5){ if(d>1.) discard; float f=m.y, sp=log(d+.08)*(3.+5.*f), s=sin(an*3.+sp+m.x)+.6*sin(an*2.-sp*.7+m.x*1.6+2.)+.5*sin(q.x*9.+m.x)*(1.-f), c=smoothstep(.55,1.6,abs(s)); vec3 b=mix(t.rgb,t.rgb*.42,smoothstep(.75,.0,d)*(.35+.65*f)); b=mix(b,vec3(.95,1.,1.),c*(.32+.45*f)*smoothstep(.04,.35,d)); o=vec4(b,1.)*(t.a*smoothstep(1.,.86,d)); return; }
  if(k.x>6.5&&k.x<7.5){ float g=fract(atan(q.x,-q.y)/6.2832), T=m.x, on=1.-smoothstep(k.y-.004,k.y+.004,g); al=smoothstep(T+fw,T-fw,abs(d-1.+T+fw)); vec4 em=vec4(m.y,m.z,m.w,.42); vec4 c=mix(em,vec4(t.rgb,1.),on); o=vec4(c.rgb,1.)*(al*c.a*t.a); return; }
  if(k.x>8.5){ vec2 z=abs(q); al=smoothstep(.11,.0,z.x*z.y*3.)*smoothstep(1.,.2,d); al=max(al,smoothstep(.42,.0,d)); o=vec4(t.rgb,1.)*(al*t.a); return; }
  if(k.x<2.5) al=smoothstep(1.,k.y,d); else if(k.x<3.5) al=smoothstep(k.y,k.y*.4,abs(d-1.+k.y)); else { vec2 p=vec2(max(abs(q.x)*k.y-k.y+1.,0.),q.y); al=smoothstep(1.,.25,length(p)); }
  o=vec4(t.rgb,1.)*(al*t.a); }`;

export function createRenderer(canvas, { art }) {
  let gl, H, P, tArt, tRel, tWord, tRoom = null, roomUp = null, roomOf = '', tBack = null, fBack = null, bw = 0, bh = 0, buf, vao, dirty = true, paint = null, lost = false, match = null; const stats = { items: 0, draws: 0, cells: 0 };
  function picTex(im, mips = true) {
    const w = im.width, h = im.height, t = H.tex(w, h, gl.RGBA8, { levels: mips ? Math.floor(Math.log2(Math.max(w, h))) + 1 : 1 }); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, im); if (mips) gl.generateMipmap(gl.TEXTURE_2D); return t;
  }
  function init() {
    gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: 'low-power' }); if (!gl) throw new Error('no WebGL2'); H = helpers(gl); H.tidy();
    P = { ground: H.program('ground', GROUND_FS, QUAD_VS), room: H.program('room', ROOM_FS, QUAD_VS), back: H.program('back', BACK_FS, QUAD_VS), batch: H.program('batch', BATCH_FS, BATCH_VS), ball: H.program('ball', BALL_FS, BALL_VS) };
    tArt = picTex(art.sheet.albedo); tRel = picTex(art.sheet.relief); tWord = picTex(WORDS.im);
    vao = gl.createVertexArray(); gl.bindVertexArray(vao); buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, MAX * FLOATS * 4, gl.DYNAMIC_DRAW);
    for (let i = 0; i < 5; i++) { gl.enableVertexAttribArray(i); gl.vertexAttribDivisor(i, 1); } gl.bindVertexArray(null);
    tRoom = tBack = fBack = null; roomUp = null; dirty = true; paint = createPaint(gl, H, canvas); if (match) paint.at(match.arena);
  }
  init(); const api = { stats, onReady: null, get gl() { return gl; }, get lost() { return lost; }, get paint() { return paint; }, get ready() { return roomUp === LAY.upright && roomOf === place(); } };
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); lost = true; });
  canvas.addEventListener('webglcontextrestored', () => { lost = false; try { init(); want(); } catch (e) { console.error('[pooccer] the picture did not come back', e); } if (api.onReady) api.onReady(); });
  const place = () => (match && match.arena) || 'washroom';
  /** the room's picture for the way the pitch lies now; until it is there the other one does */
  function want() { const up = LAY.upright, id = place(); if (!match || (roomUp === up && roomOf === id)) return; art.room(id, up).then((im) => { if (lost || LAY.upright !== up || place() !== id || (roomUp === up && roomOf === id)) return; if (tRoom) gl.deleteTexture(tRoom); tRoom = picTex(im); roomUp = up; roomOf = id; dirty = true; if (api.onReady) api.onReady(); }, (e) => console.error('[pooccer] the room was not made', e)); }
  const mid = () => [LAY.upright ? LAY.x + PITCH.W / 2 * LAY.z : LAY.x + PITCH.L / 2 * LAY.z, LAY.upright ? LAY.y - PITCH.L / 2 * LAY.z : LAY.y + PITCH.W / 2 * LAY.z];
  function compose() {
    const s = canvas.width / VIEW.w, GW = VIEW.w + 2 * EDGE, GH = VIEW.h + 2 * EDGE, w = Math.round(GW * s), h = Math.round(GH * s); if (!tBack || bw !== w || bh !== h) { if (tBack) { gl.deleteTexture(tBack); gl.deleteFramebuffer(fBack); } tBack = H.tex(w, h, gl.RGBA8); fBack = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fBack); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tBack, 0); bw = w; bh = h; }
    dirty = false; gl.bindFramebuffer(gl.FRAMEBUFFER, fBack); gl.viewport(0, 0, w, h); gl.disable(gl.BLEND); const [cx, cy] = mid(), x = cx + EDGE, y = cy + EDGE, z = LAY.z, hw = (PITCH.L / 2 + ROOM.x) * z, hh = (PITCH.W / 2 + ROOM.y) * z, up = LAY.upright;
    const A = ARENAS[match && match.arena] || ARENAS.washroom, T = A.look; P.ground.use().f3('uGround', ...T.ground).f2('uView', GW, GH).f4('uAt', GW / 2, GH / 2, 0, 0).f4('uAx', GW / 2, 0, 0, GH / 2).f4('uLay', x, y, z, up ? 1 : 0); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); if (!tRoom) return;
    { const b = T.colors[0], c = new Float32Array(12), q = new Float32Array(8); T.colors.forEach((v, i) => { for (let j = 0; j < 3; j++) c[i * 3 + j] = v[j] / b[j]; }); A.patches.slice(0, 2).forEach((v, i) => q.set([v.x - PITCH.L / 2, v.y - PITCH.W / 2, v.r, 0], i * 4)); setSolids(P.room.use(), A.id).i1('uKind', T.pattern).v3('uC', c).v4('uPud', q).f2('uL', up ? 0.62 : -0.52, up ? -0.52 : -0.62).f3('uBase', b[0] / 255, b[1] / 255, b[2] / 255); }
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); P.room.use().tex('uTex', tRoom).f2('uView', GW, GH).f4('uAt', x, y, 0, 0).f2('uHalf', hw / z, hh / z).f2('uShine', -380, -150).f3('uA', 1.0, 0.945, 0.965).f3('uB', 0.935, 0.985, 1.0);
    if (up) P.room.f4('uAx', 0, -hw, hh, 0); else P.room.f4('uAx', hw, 0, 0, hh); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);      // standing up, the pitch's +x is the top
  }
  function sprites(from, to) {
    if (to <= from) return 0; gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, buf); for (let i = 0; i < 5; i++) gl.vertexAttribPointer(i, 4, gl.FLOAT, false, FLOATS * 4, i * 16 + from * FLOATS * 4);
    P.batch.use().tex('uArt', tArt).tex('uRel', tRel).tex('uWord', tWord).tex('uPaint', paint.tex).f2('uView', VIEW.w, VIEW.h).f3('uCam', cam[0], cam[1], cam[2]); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, to - from); gl.bindVertexArray(null); return 1;
  }
  const cam = [0, 0, 1];
  Object.assign(api, {
    setMatch(m) { match = m; dirty = true; paint.at(m.arena); paint.clear(); want(); }, resize() { dirty = true; paint.resize(); paint.turn(); want(); },
    draw(stage, m, al = 1) {
      if (lost || !stage) return; void match; paint.flush(stage); if (dirty) compose(); const b = stage.lay(m, al), n = Math.min(MAX, b.n), C = stage.cam; cam[0] = C.x; cam[1] = C.y; cam[2] = C.z;
      gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, canvas.width, canvas.height); gl.disable(gl.BLEND); const f = stage.flash, [cx, cy] = mid();
      P.back.use().tex('uTex', tBack).f2('uView', VIEW.w, VIEW.h).f2('uGrow', VIEW.w + 2 * EDGE, VIEW.h + 2 * EDGE).f3('uCam', C.x, C.y, C.z).f4('uAt', VIEW.w / 2, VIEW.h / 2, 0, 0).f4('uAx', VIEW.w / 2, 0, 0, VIEW.h / 2).f4('uFlash', f.r, f.g, f.b, f.a).f1('uSide', f.side).f4('uBox', cx, cy, LAY.z, LAY.upright ? 1 : 0); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      gl.enable(gl.BLEND); gl.blendEquation(gl.FUNC_ADD); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.bindBuffer(gl.ARRAY_BUFFER, buf); if (n) gl.bufferSubData(gl.ARRAY_BUFFER, 0, b.B, 0, n * FLOATS);
      const B = stage.ball, at = B.on ? Math.min(n, b.ball) : n; let d = 1 + sprites(0, at);
      if (B.on) { P.ball.use().f2('uView', VIEW.w, VIEW.h).f3('uCam', C.x, C.y, C.z).f4('uAt', B.x, B.y, 0, 0).f4('uAx', B.a, B.b, B.c, B.d).i1('uN', B.n).v4('uL', B.L).v4('uC', B.C).f4('uK', B.base, B.skin, B.dark, B.glow).f3('uSun', -0.492, -0.586, 0.643).f1('uPx', VIEW.w / canvas.width / Math.max(4, B.r)).f1('uAl', B.al); gl.uniformMatrix3fv(P.ball.u.uRot, true, B.R); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); d += 1 + sprites(at, n); }
      stats.items = n; stats.draws = d; stats.cells = paint.cells;
    },
  });
  void TEAMS; want(); return api;
}
