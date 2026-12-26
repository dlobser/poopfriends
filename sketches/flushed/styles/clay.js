/* "Clay cut-outs": a styleframe for Flushed.
   Every element is a little plasticine sculpture (a list of soft primitives), photographed on its own
   by one ray-marching shader with its own camera, softbox and backdrop. Each photograph is then cut out
   with straight scissor snips and glued onto a flat paper layout in 2D.
   Sculptures are written in picture pixels round an anchor: x right, y UP, z toward the camera. */
(function () {
  'use strict';
  const W = 1600, H = 900, SS = 2, MAXN = 64, TW = 1500, TH = 1060;

  /* ------------------------------------------------------------------ colour */
  const C = {
    white: [244, 238, 224], bone: [233, 221, 198], oat: [213, 196, 168], putty: [184, 166, 144], grey: [146, 138, 130], char: [56, 49, 52], ink: [47, 33, 43],
    teal: [16, 152, 152], tealD: [10, 82, 92], tealL: [122, 192, 184], choc: [98, 54, 35], cocoa: [70, 38, 28], wal: [140, 86, 54], caramel: [186, 128, 86],
    aub: [70, 30, 68], plum: [106, 42, 100], mauve: [164, 122, 156], pink: [240, 34, 122], pinkL: [247, 142, 176], rose: [208, 124, 132]
  };

  /* ------------------------------------------------------------------ the camera and the clay */
  const VS = `#version 300 es
void main(){ vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2); gl_Position=vec4(p*2.-1.,0.,1.); }`;
  const HEAD = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D;
uniform int uN; uniform vec4 uP[${MAXN * 6}];
uniform vec2 uOrg; uniform float uPx, uLump, uSeed, uBack, uFront, uSoft; uniform mat3 uCam;   /* uCam: right, up, toward the camera */
const float DIST=17.;
float h13(vec3 p){ p=fract(p*.1031); p+=dot(p,p.zyx+31.32); return fract((p.x+p.y)*p.z); }
vec3 h33(vec3 p){ p=fract(p*vec3(.1031,.1030,.0973)); p+=dot(p,p.yxz+33.33); return fract((p.xxy+p.yxx)*p.zyx); }
float vn(vec3 p){ vec3 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(mix(h13(i),h13(i+vec3(1,0,0)),f.x),mix(h13(i+vec3(0,1,0)),h13(i+vec3(1,1,0)),f.x),f.y),
             mix(mix(h13(i+vec3(0,0,1)),h13(i+vec3(1,0,1)),f.x),mix(h13(i+vec3(0,1,1)),h13(i+vec3(1,1,1)),f.x),f.y),f.z); }
vec3 qrot(vec4 q, vec3 v){ return v+2.*cross(q.xyz,cross(q.xyz,v)+q.w*v); }
float bez(vec3 p, vec3 B, vec3 K, out float t){
  vec3 a=B, b=K-2.*B, c=a*2., d=-p; float kk=1./dot(b,b), kx=kk*dot(a,b), ky=kk*(2.*dot(a,a)+dot(d,b))/3., kz=kk*dot(d,a);
  float P=ky-kx*kx, q=kx*(2.*kx*kx-3.*ky)+kz, h=q*q+4.*P*P*P;
  if(h>=0.){ h=sqrt(h); vec2 x=(vec2(h,-h)-q)*.5; vec2 u=sign(x)*pow(abs(x),vec2(1./3.)); t=clamp(u.x+u.y-kx,0.,1.); return length(d+(c+b*t)*t); }
  float z=sqrt(-P), v=acos(clamp(q/(P*z*2.),-1.,1.))/3., m=cos(v), n=sin(v)*1.7320508; vec2 s=clamp(vec2(m+m,-n-m)*z-kx,0.,1.);
  float d1=length(d+(c+b*s.x)*s.x), d2=length(d+(c+b*s.y)*s.y); t=d1<d2?s.x:s.y; return min(d1,d2); }
int gId; float gDep;
float map(vec3 p){
  float d=1e3, whole=1e3; gId=0; gDep=0.;
  for(int i=0;i<uN;i++){
    vec4 M=uP[i*6+5], K=uP[i*6+4]; float lb=length(p-M.xyz)-M.w; bool cut=K.y>.5;
    if(lb>.4+K.x+(cut?0.:uSoft)){ if(!cut) whole=d=min(d,lb); continue; }
    vec4 A=uP[i*6], Q=uP[i*6+1], S=uP[i*6+2]; vec3 q=p-A.xyz; float e, t; int ty=int(A.w+.5);
    if(ty==2){ e=bez(q,S.xyz,Q.xyz,t); e-=mix(S.w,Q.w,t); }
    else if(ty==6){ t=clamp(dot(q,Q.xyz)/dot(Q.xyz,Q.xyz),0.,1.); e=length(q-Q.xyz*t)-mix(S.w,Q.w,t); }
    else { q=qrot(Q,q);
      if(ty==0){ float k0=length(q/S.xyz), k1=length(q/(S.xyz*S.xyz)); e=k0*(k0-1.)/max(k1,1e-4); }
      else if(ty==1){ vec3 w=abs(q)-S.xyz+S.w; e=length(max(w,0.))+min(max(w.x,max(w.y,w.z)),0.)-S.w; }
      else if(ty==3){ e=length(vec2(length(q.xy)-S.x,q.z*S.z))-S.y; }
      else if(ty==4){ vec2 w=vec2(length(q.xy)-S.x,abs(q.z)-S.y)+S.w; e=length(max(w,0.))+min(max(w.x,w.y),0.)-S.w; }
      else { float rr=length(q.xy), an=atan(q.y,q.x)/6.2832+.5, k=clamp(floor(rr/S.x-an+.5),0.,S.y); e=(length(vec2(rr-(k+an)*S.x,q.z))-S.w*(.55+.45*min(1.,(k+an)/S.y*1.5)))*.85; }
    }
    float k=max(K.x,.0005);
    if(cut){ float g=max(k-abs(d+e),0.)/k, n=max(d,-e)+g*g*k*.25; if(-e>d-k*.25){ gId=i; gDep=-whole; } d=n; }
    else { e=max(e,lb); if(e<d) gId=i; float g=max(k-abs(d-e),0.)/k; d=min(d,e)-g*g*k*.25; whole=d; }
  }
  if(d<.3) d-=uLump*(vn(p*1.7+uSeed)-.5+.5*(vn(p*4.3+uSeed*1.7)-.5)+.16*(vn(p*11.+uSeed)-.5));
  return d; }
`;
  const TRACE = HEAD + `
layout(location=0) out vec4 oP; layout(location=1) out vec4 oN;
void main(){
  vec2 u=uOrg+gl_FragCoord.xy*vec2(uPx,-uPx);
  vec3 ro=uCam[2]*DIST, rd=normalize(uCam[0]*u.x+uCam[1]*u.y-ro); float cz=-dot(rd,uCam[2]);
  float t=(DIST-uFront)/cz, tb=(DIST+uBack)/cz, e=.0035, dep=0., near=9.; int st=0, id=0; vec3 p=vec3(0.), k=vec3(0.), n=vec3(0.);
  for(int i=0;i<130;i++){
    float d=map(st==0?ro+rd*t:p+k*e);
    if(st==0){ near=min(near,d); if(d<.0012){ p=ro+rd*t; id=gId; dep=gDep; } else { t+=max(d*.8,.0012); if(t>tb||i>=124) break; continue; } }
    else n+=k*d;
    if(st==4) break;
    k=.5773*(2.*vec3(float(((st+3)>>1)&1),float((st>>1)&1),float(st&1))-1.); st++;
  }
  if(st==0||t>tb){ oP=vec4(ro+rd*tb,-1.); oN=vec4(uCam[2],near); return; }
  oP=vec4(p,float(id)); oN=vec4(normalize(n),dep); }`;

  const SHADE = HEAD + `
uniform sampler2D gP,gN; uniform vec3 uL, uKey, uFill, uBg; uniform float uCell, uDent, uExpo, uSliver; out vec4 o;
/* what hands leave behind: pressed facets, thumb dents, ridges of a print inside some of them, drag marks, pits */
float hgt(vec3 p){
  vec3 g=p/uCell+uSeed, i0=floor(g), f=fract(g); float h=0., b1=9.; vec3 bq=vec3(0.), br=vec3(0.);
  for(int z=-1;z<=1;z++) for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){
    vec3 c=vec3(x,y,z), r=h33(i0+c), q=c+r*.8+.1-f; float d2=dot(q,q); vec3 s=fract(r*7.31);
    h-=(s.x>.45?.075:.02)*s.y*pow(max(1.-d2*.826,0.),6.);
    if(d2<b1){ b1=d2; bq=q; br=s; } }
  { vec3 u=p/uCell*2.1+uSeed*3.; h-=.045*vn(u)+.02*vn(u*2.3); }                /* smaller presses */
  h*=uCell*uDent;
  float ridge=0.; if(br.z>.42){ vec3 q=bq*uCell; q+=.03*sin(q.yzx*17.+br*9.); q*=mix(vec3(1.,1.55,1.),vec3(1.5,1.,1.),br.x); q.x+=.09; ridge=sin(length(q)*(190.))*smoothstep(.20,.05,b1); }
  h+=ridge*.0017*smoothstep(.35,.6,vn(p*3.1+uSeed*3.));
  float dr=vn(vec3(p.x*5.,p.y*46.+p.x*9.,p.z*5.)+uSeed); h+=.0035*dr*smoothstep(.52,.75,vn(p*2.1+9.+uSeed));
  h+=.0050*vn(p*21.)+.0032*vn(p*47.);
  float pit=vn(p*15.+4.*uSeed); h-=.006*smoothstep(.84,.95,pit);
  return h; }
float box2(vec3 r, float ru){                                              /* the softbox, as seen by a mirror of this roughness */
  vec3 U=normalize(cross(vec3(0,1,0),uL)), V=cross(uL,U); float z=dot(r,uL); if(z<=.02) return 0.;
  vec2 s=abs(vec2(dot(r,U),dot(r,V))/z); vec2 e=smoothstep(vec2(.34,.46)+ru,vec2(.34,.46)-ru,s); return e.x*e.y; }
vec3 env(vec3 r){ float v=dot(r,uCam[1]); vec3 c=mix(vec3(.10,.085,.08),vec3(.34,.34,.35),smoothstep(-.5,.9,v)); return c+uFill*.5*smoothstep(.75,.95,dot(r,normalize(uCam[0]*.9+uCam[1]*.1+uCam[2]*.5))); }
void main(){
  ivec2 ip=ivec2(gl_FragCoord.xy); vec4 a=texelFetch(gP,ip,0), b=texelFetch(gN,ip,0); vec3 p=a.xyz, n0=b.xyz, n=n0; bool bg=a.w<-.5;
  if(bg&&b.w>uSliver){ o=vec4(pow(uBg,vec3(1./2.2)),0.); return; }                      /* never survives the scissors */
  vec3 v=normalize(uCam[2]*DIST-p); vec3 al=uBg; float mat=0., cav=0.; float dep=b.w;
  if(!bg){
    vec4 c=uP[int(a.w+.5)*6+3]; al=c.rgb; mat=c.w;
    float w=.035*(vn(p*9.+uSeed)-.5);
    if(mat>1.5&&mat<2.5){                                                 /* bitten: rind, cream, a plum seam, then the dark inside */
      float z=dep+w*1.6; vec3 rind=al, cream=vec3(.80,.67,.49), rose=vec3(.60,.20,.32), dark=vec3(.105,.022,.085);
      al=mix(rind,cream,smoothstep(.055,.075,z)); al=mix(al,rose,smoothstep(.27,.29,z)*.9); al=mix(al,cream*.86,smoothstep(.35,.37,z)); al=mix(al,dark*1.25,smoothstep(.52,.55,z)); al=mix(al,dark*.7,smoothstep(.7,1.4,z)); }
    if(mat<.5||mat>1.5&&mat<2.5){
      float e=.0055, h0=hgt(p); vec3 g=vec3(0.); for(int i=0;i<4;i++){ vec3 k=.5773*(2.*vec3(float(((i+3)>>1)&1),float((i>>1)&1),float(i&1))-1.); g+=k*hgt(p+k*e); }
      g=g*.75/e; g-=n0*dot(g,n0); n=normalize(n0-g); cav=h0;
      al*=.90+.20*vn(p*2.3+uSeed*2.);                                      /* uneven kneading */
      al=mix(al,al*al*1.15+al*.12,.45*smoothstep(.55,.8,vn(vec3(p.x*3.,p.y*8.,p.z*3.)+uSeed*5.)));
      vec3 cg=floor(p*8.5+uSeed), cr=h33(cg); if(cr.x>.955){ float s=length((fract(p*8.5+uSeed)-.25-.5*cr.zxy)*vec3(1.,.7+.6*cr.y,1.)); al=mix(al,cr.y>.55?vec3(.74,.66,.54):cr.y>.3?vec3(.10,.03,.05):vec3(.02,.26,.28),.8*smoothstep(.17,.11,s)); }
    } else if(mat>2.5) { vec3 q=p*vec3(2.2,9.,3.); float e=.05, h0=vn(q+uSeed); n=normalize(n0+.10*uCam[0]*(vn(q+uSeed+vec3(e*8.,0,0))-h0)+.16*uCam[1]*(vn(q+uSeed+vec3(0,e*8.,0))-h0)); al*=.75+.5*vn(p*vec3(.9,3.,1.)+uSeed); }
  } else { al*=.95+.10*vn(p*26.); }
  /* one walk: to the softbox for the shadow, then out along the normal for occlusion, then inward for thickness */
  float sh=1., oc=0., wt=1., thin=0., t=.03; int j=-1; vec3 q0=p+n0*.014;
  for(int i=0;i<44;i++){
    float r=.03+.045*float(j*j)+.03*float(j); vec3 q=j<0?q0+uL*t:j<5?p+n0*r:p-n0*.13+uL*.05;
    float d=map(q); if(!bg) d=min(d,dot(q,uCam[2])+uBack);
    if(j<0){ sh=min(sh,.5+.5*d/(.17*t+.004)); t+=clamp(d*.8,.022,.4); if(sh<=.02||t>3.2||i>32) j=0; }
    else if(j<5){ oc+=max(r-d,0.)*wt/r; wt*=.72; j++; }
    else { thin=smoothstep(-.115,.0,d); break; } }
  sh=clamp(sh,0.,1.); sh=sh*sh*(3.-2.*sh); float ao=clamp(1.-oc*.34,0.,1.); ao*=ao*.35+.65;
  float nl=dot(n,uL), nv=max(dot(n,v),0.);
  if(bg){ o=vec4(pow(al*(uKey*max(nl,0.)*(.12+.88*sh)*.72+uFill*.5*ao)*uExpo,vec3(1./2.2)),0.); return; }
  bool wax=mat<.5||(mat>1.5&&mat<2.5);
  vec3 bleed=wax?pow(al,vec3(.72)):al;                                    /* light that has been inside the clay comes out more saturated */
  float df=max(nl,0.), wr=max((nl+.38)/1.38,0.);
  vec3 dif=al*df+bleed*(wr*wr-df*wr)*.55; dif=mix(dif*sh,bleed*wr*.42,.13);
  vec3 aoC=mix(vec3(ao),pow(vec3(ao),1.-.45*al/(max(al.r,max(al.g,al.b))+.02)),.7);
  float up=dot(n,uCam[1])*.5+.5; vec3 amb=mix(vec3(.40,.31,.27),uFill,up)*.62*aoC*(1.+.35*max(dot(n,uCam[0]),0.));
  vec3 c=uKey*dif+al*amb;
  c+=bleed*bleed*uKey*thin*(.10+.16*wr);
  vec3 r=reflect(-v,n); float F=.04+.96*pow(1.-nv,5.);
  if(wax){ float oil=.35+.9*smoothstep(.3,.75,vn(p*3.7+uSeed*4.)); vec3 hv=normalize(uL+v); float nh=max(dot(n,hv),0.);
    float s=(pow(nh,9.)*.085+pow(nh,42.)*.20*oil)*sh*max(nl*1.4,0.); c+=uKey*s*mix(vec3(1.),bleed,.22); c+=env(r)*F*.55*ao;
    c*=1.+clamp(cav*5./max(uCell*uDent,.02),-.2,.08); }
  else { float ru=mat>2.5?.10:.05; float sb=box2(r,ru); vec3 rr=env(r)*(F*1.6+.02); c=mix(c,rr,clamp(F,0.,.7))+rr*.7*ao; c+=uKey*sb*(mat>2.5?.55:.62)*mix(.35,1.,sh);
    if(mat>2.5){ c+=al*vec3(.5,1.,1.)*.35*pow(1.-nv,2.); } }
  if(mat>2.5&&dot(n0,uCam[2])>.75){ float x=p.x+p.y*.42+.05*(vn(p*3.+uSeed)-.5), w1=smoothstep(.03,.0,abs(x+.98)-.15), w2=smoothstep(.03,.0,abs(x+.66)-.045), w3=smoothstep(.03,.0,abs(x-.52)-.07); c+=uKey*(w1*.34+w2*.28+w3*.24)*smoothstep(-1.2,-.25,p.y)*smoothstep(-.10,-.16,p.y); }   /* the window, in the resin */
  c*=uExpo; c=mix(c,1.-.34*exp(-(c-.66)/.34),step(.66,c));
  o=vec4(pow(clamp(c,0.,1.),vec3(1./2.2)),1.); }`;

  const LENS = `#version 300 es
precision highp float; uniform sampler2D t; uniform ivec2 sz; uniform float uSeed; out vec4 o;
float h(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
void main(){ ivec2 b=ivec2(gl_FragCoord.xy)*${SS}; vec4 s=vec4(0.); float w=0.;
  for(int y=-1;y<=2;y++) for(int x=-1;x<=2;x++){ vec2 d=vec2(x,y)-.5; float k=exp(-dot(d,d)*.62); s+=k*texelFetch(t,clamp(b+ivec2(x,y),ivec2(0),sz-1),0); w+=k; }
  s/=w; float g=h(gl_FragCoord.xy+uSeed*17.)+h(gl_FragCoord.xy*1.3+uSeed*31.)-1.; s.rgb+=g*.020; o=vec4(clamp(s.rgb,0.,1.),s.a); }`;

  let studio = null;
  function getStudio() {
    if (studio && !studio.gl.isContextLost()) return studio;
    const cv = document.createElement('canvas'); cv.width = cv.height = 4;
    const gl = cv.getContext('webgl2', { alpha: true, antialias: false });
    if (!gl || !gl.getExtension('EXT_color_buffer_float')) return null;
    const mk = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; };
    const vs = mk(gl.VERTEX_SHADER, VS);
    const progs = [TRACE, SHADE, LENS].map(src => { const p = gl.createProgram(), f = mk(gl.FRAGMENT_SHADER, src); gl.attachShader(p, vs); gl.attachShader(p, f); gl.linkProgram(p); p.f = f; p.u = {}; return p; });
    for (const p of progs) if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getShaderInfoLog(p.f) || gl.getProgramInfoLog(p));
    const tex = (f, w, h) => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, f, w, h); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST); return t; };
    const fbo = (...ts) => { const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); ts.forEach((t, i) => gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, t, 0)); gl.drawBuffers(ts.map((_, i) => gl.COLOR_ATTACHMENT0 + i)); return f; };
    const P = tex(gl.RGBA32F, TW, TH), N = tex(gl.RGBA32F, TW, TH), S = tex(gl.RGBA8, TW, TH), O = tex(gl.RGBA8, TW / SS, TH / SS);
    gl.bindVertexArray(gl.createVertexArray());
    return studio = { gl, progs, P, N, S, fg: fbo(P, N), fs: fbo(S), fo: fbo(O) };
  }

  /* ------------------------------------------------------------------ modelling tools */
  const lin = c => c.map(v => Math.pow(v / 255, 2.2));
  const rng = s => () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  function quat(r) {                     // inverse of Rz*Ry*Rx, degrees
    if (!r) return [0, 0, 0, 1];
    const [x, y, z] = r.map(v => v * Math.PI / 360), m = (a, b) => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
    const q = m(m([0, 0, Math.sin(z), Math.cos(z)], [0, Math.sin(y), 0, Math.cos(y)]), [Math.sin(x), 0, 0, Math.cos(x)]);
    return [-q[0], -q[1], -q[2], q[3]];
  }
  function Clay() {
    const L = [];
    const add = (ty, c, q, s, col, o, bc, br) => {
      o = o || {};
      if (L.length >= MAXN * 24) throw new Error('too many lumps in one sculpture');
      const cl = lin(col);
      L.push(c[0] / 100, c[1] / 100, c[2] / 100, ty, ...q, ...s, cl[0], cl[1], cl[2], o.mat || 0, (o.k || 0) / 100, o.cut ? 1 : 0, 0, 0, bc[0] / 100, bc[1] / 100, bc[2] / 100, br / 100 + .06);
    };
    const S = (a, r) => [a[0] / 100, a[1] / 100, a[2] / 100, (r || 0) / 100];
    const k = {
      L,
      ball: (c, r, col, o) => { const s = Array.isArray(r) ? r : [r, r, r]; add(0, c, quat(o && o.rot), S(s), col, o, c, Math.max(...s)); return k; },
      box: (c, s, r, col, o) => { add(1, c, quat(o && o.rot), S(s, r), col, o, c, Math.hypot(...s)); return k; },
      ring: (c, R, r, col, o) => { add(3, c, quat(o && o.rot), [R / 100, r / 100, (o && o.sq) || 1, 0], col, o, c, R + r); return k; },
      disc: (c, R, h, r, col, o) => { add(4, c, quat(o && o.rot), [R / 100, h / 100, 0, r / 100], col, o, c, Math.hypot(R, h)); return k; },
      swirl: (c, pitch, turns, r, col, o) => { add(5, c, quat(o && o.rot), [pitch / 100, turns, 0, r / 100], col, o, c, pitch * (turns + 1) + r); return k; },
      coil: (a, b, c, r0, r1, col, o) => {
        const d = i => [i[0] - a[0], i[1] - a[1], i[2] - a[2]], B = d(b), K = d(c), bend = Math.hypot(K[0] - 2 * B[0], K[1] - 2 * B[1], K[2] - 2 * B[2]);
        const m = [0, 1, 2].map(i => (Math.min(a[i], b[i], c[i]) + Math.max(a[i], b[i], c[i])) / 2), R = Math.max(...[a, b, c].map(p => Math.hypot(p[0] - m[0], p[1] - m[1], p[2] - m[2]))) + Math.max(r0, r1);
        const q = [...K.map(v => v / 100), r1 / 100];
        add(bend < Math.hypot(...K) * .04 ? 6 : 2, a, q, S(B, r0), col, o, m, R); return k;
      },
      rod: (a, c, r0, r1, col, o) => k.coil(a, [(a[0] + c[0]) / 2, (a[1] + c[1]) / 2, (a[2] + c[2]) / 2], c, r0, r1, col, o),
      // a rolled coil through several points
      rope: (pts, r, col, o) => {
        for (let i = 0; i < pts.length - 2; i++) { const p = i ? pts[i].map((v, j) => (v + pts[i + 1][j]) / 2) : pts[0], q = i === pts.length - 3 ? pts[i + 2] : pts[i + 1].map((v, j) => (v + pts[i + 2][j]) / 2); const s = Math.sin(i * 2.7 + pts[0][0]); k.coil(p, pts[i + 1], q, r * (1 + .10 * s), r * (1 - .10 * s), col, o); }
        return k;
      }
    };
    return k;
  }

  /* ------------------------------------------------------------------ take the photograph */
  // o: box [left, top, right, bottom] px round the anchor; s = shot scale; pitch, yaw; light [az, el]; expo; warm; bg; cell, dent, lump
  function shoot(build, o) {
    const st = getStudio(), gl = st.gl, clay = Clay(); build(clay);
    const s = o.s || 1, [l, t, r, b] = o.box, w = Math.round((r - l) * s), h = Math.round((b - t) * s), px = .01 / s / SS, w2 = w * SS, h2 = h * SS;
    if (w2 > TW || h2 > TH) throw new Error('photograph too large: ' + w + 'x' + h);
    const D = Math.PI / 180, pi = (o.pitch == null ? 9 : o.pitch) * D, ya = (o.yaw || 0) * D, cp = Math.cos(pi), sp = Math.sin(pi), cy = Math.cos(ya), sy = Math.sin(ya);
    const cam = [cy, 0, -sy, -sy * sp, cp, -cy * sp, sy * cp, sp, cy * cp];
    const li = o.light || [-42, 46], az = li[0] * D, el = li[1] * D, lc = [Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)];
    const Lw = [0, 1, 2].map(i => cam[i] * lc[0] + cam[3 + i] * lc[1] + cam[6 + i] * lc[2]);
    const wm = o.warm || 0, seed = o.seed || 1.3;
    const uni = (p, U) => { gl.useProgram(p); for (const k in U) { const l = k in p.u ? p.u[k] : (p.u[k] = gl.getUniformLocation(p, k)); if (l) U[k](l); } };
    const f1 = v => l => gl.uniform1f(l, v), f2 = (a, c) => l => gl.uniform2f(l, a, c), f3 = v => l => gl.uniform3fv(l, v), i1 = v => l => gl.uniform1i(l, v);
    const common = { uN: i1(clay.L.length / 24), 'uP[0]': l => gl.uniform4fv(l, clay.L), uOrg: f2(l / 100, -t / 100), uPx: f1(px), uLump: f1((o.lump == null ? 5 : o.lump) / 100), uSeed: f1(seed), uSoft: f1(Math.max(...clay.L.filter((_, i) => i % 24 === 16))), uBack: f1((o.back == null ? 30 : o.back) / 100), uFront: f1((o.front || 160) / 100), uCam: l => gl.uniformMatrix3fv(l, false, cam) };
    const bind = (i, tx) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, tx); };
    const go = (f, w, h) => { gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.viewport(0, 0, w, h); gl.drawArrays(gl.TRIANGLES, 0, 3); };
    bind(0, null); bind(1, null);
    uni(st.progs[0], common); go(st.fg, w2, h2);
    bind(0, st.P); bind(1, st.N);
    uni(st.progs[1], Object.assign({ gP: i1(0), gN: i1(1), uL: f3(Lw), uKey: f3([1.62 + wm * .16, 1.55, 1.44 - wm * .2]), uFill: f3([.54 - wm * .03, .56, .60 - wm * .02]), uBg: f3(lin(o.bg || C.oat)), uCell: f1((o.cell || 34) / 100), uSliver: f1(o.cut ? 99 : .3 / s), uDent: f1(o.dent == null ? 1 : o.dent), uExpo: f1(o.expo || 1) }, common)); go(st.fs, w2, h2);
    bind(1, null); bind(0, st.S);
    uni(st.progs[2], { t: i1(0), sz: l => gl.uniform2i(l, w2, h2), uSeed: f1(seed) }); go(st.fo, w, h);
    const img = new ImageData(w, h); gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(img.data.buffer));
    const mask = new Uint8Array(w * h), d = img.data; for (let i = 0; i < mask.length; i++) { mask[i] = d[i * 4 + 3] > 100 ? 1 : 0; d[i * 4 + 3] = 255; }
    const cv = document.createElement('canvas'); cv.width = w; cv.height = h; cv.getContext('2d').putImageData(img, 0, 0);
    return { cv, mask, w, h, ox: l * s, oy: t * s };
  }

  /* ------------------------------------------------------------------ scissors */
  function distance(m, w, h, inside) {   // chamfer distance to the nearest pixel whose mask value is `inside`
    const d = new Float32Array(w * h); for (let i = 0; i < d.length; i++) d[i] = m[i] === inside ? 0 : 1e4;
    const D = 1.41;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * w + x; let v = d[i]; if (x) v = Math.min(v, d[i - 1] + 1); if (y) { v = Math.min(v, d[i - w] + 1); if (x) v = Math.min(v, d[i - w - 1] + D); if (x < w - 1) v = Math.min(v, d[i - w + 1] + D); } d[i] = v; }
    for (let y = h - 1; y >= 0; y--) for (let x = w - 1; x >= 0; x--) { const i = y * w + x; let v = d[i]; if (x < w - 1) v = Math.min(v, d[i + 1] + 1); if (y < h - 1) { v = Math.min(v, d[i + w] + 1); if (x) v = Math.min(v, d[i + w - 1] + D); if (x < w - 1) v = Math.min(v, d[i + w + 1] + D); } d[i] = v; }
    return d;
  }
  function snip(ph, out, close, eps, R) {
    // work on a padded copy so the cut can leave the frame of the photograph
    const pad = Math.ceil(out + close) + 3, w = ph.w + pad * 2, h = ph.h + pad * 2, m = new Uint8Array(w * h);
    for (let y = 0; y < ph.h; y++) m.set(ph.mask.subarray(y * ph.w, (y + 1) * ph.w), (y + pad) * w + pad);
    const a = distance(m, w, h, 1); for (let i = 0; i < m.length; i++) m[i] = a[i] < out + close ? 1 : 0;
    if (close) { const b = distance(m, w, h, 0); for (let i = 0; i < m.length; i++) m[i] = b[i] > close ? 1 : 0; }
    const at = (x, y) => x >= 0 && y >= 0 && x < w && y < h && m[y * w + x], seen = new Uint8Array(w * h), polys = [];
    const DX = [1, 0, -1, 0], DY = [0, 1, 0, -1];
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      if (!at(x, y) || at(x, y - 1) || seen[y * w + x]) continue;
      let cx = x, cy = y, dir = 0; const p = [];        // walk the cracks between pixels, paper on the right hand
      do {
        if (dir === 0) seen[cy * w + cx] = 1;
        p.push([cx, cy]); cx += DX[dir]; cy += DY[dir];
        const R1 = dir === 0 ? at(cx, cy) : dir === 1 ? at(cx - 1, cy) : dir === 2 ? at(cx - 1, cy - 1) : at(cx, cy - 1);
        const L1 = dir === 0 ? at(cx, cy - 1) : dir === 1 ? at(cx, cy) : dir === 2 ? at(cx - 1, cy) : at(cx - 1, cy - 1);
        if (L1) dir = (dir + 3) & 3; else if (!R1) dir = (dir + 1) & 3;
      } while ((cx !== x || cy !== y || dir !== 0) && p.length < 40000);
      let ar = 0; for (let i = 0; i < p.length; i++) { const q = p[(i + 1) % p.length]; ar += p[i][0] * q[1] - q[0] * p[i][1]; }
      if (ar < 120) continue;
      const n = p.length, sm = p.map((_, i) => { let sx = 0, sy = 0; for (let k = -3; k <= 3; k++) { const q = p[(i + k + n) % n]; sx += q[0]; sy += q[1]; } return [sx / 7, sy / 7]; });
      const keep = new Uint8Array(n), far = sm.reduce((b, q, i) => { const d = Math.hypot(q[0] - sm[0][0], q[1] - sm[0][1]); return d > b[1] ? [i, d] : b; }, [0, 0])[0];
      const dp = (i, j) => { let bd = 0, bk = -1; const A = sm[i], B = sm[j % n], dx = B[0] - A[0], dy = B[1] - A[1], l = Math.hypot(dx, dy) || 1; for (let k = i + 1; k < j; k++) { const d = Math.abs((sm[k][0] - A[0]) * dy - (sm[k][1] - A[1]) * dx) / l; if (d > bd) { bd = d; bk = k; } } if (bd > eps) { keep[bk] = 1; dp(i, bk); dp(bk, j); } };
      keep[0] = keep[far] = 1; dp(0, far); dp(far, n);
      const poly = []; for (let i = 0; i < n; i++) if (keep[i]) poly.push([sm[i][0] - pad + ph.ox + (R() - .5) * 1.6, sm[i][1] - pad + ph.oy + (R() - .5) * 1.6]);
      if (poly.length > 2) polys.push(poly);
    }
    return polys;
  }
  const trace = (g, polys) => { for (const p of polys) { p.forEach((q, i) => i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1])); g.closePath(); } };

  /* ------------------------------------------------------------------ glue it down */
  // tilt (deg), out = sliver width, close, eps, lift = how far the paper stands off the board
  function glue(g, name, x, y, build, o) {
    const R = rng(Math.floor((o.seed || 1) * 977) + 5), ph = o.reuse || shoot(build, o);
    const polys = o.cut ? [o.cut.map(p => [p[0] * (o.s || 1), p[1] * (o.s || 1)])] : snip(ph, o.out == null ? 5 : o.out, o.close == null ? 7 : o.close, o.eps || 1.5, R);
    if (o.gel) { g.save(); g.translate(x, y); g.beginPath(); g.rect(...o.clip); g.clip(); g.beginPath(); trace(g, polys); g.clip(); g.globalAlpha = o.gel; g.drawImage(ph.cv, ph.ox, ph.oy); g.restore(); return; }
    const lift = o.lift == null ? 1 : o.lift, path = () => { g.beginPath(); trace(g, polys); };
    g.save(); g.translate(x, y); g.rotate((o.tilt || 0) * Math.PI / 180);
    g.fillStyle = '#efe8d8'; g.save();
    g.shadowColor = 'rgba(38,22,30,.34)'; g.shadowBlur = 11 * lift; g.shadowOffsetX = 4.5 * lift; g.shadowOffsetY = 7 * lift; path(); g.fill();
    g.shadowColor = 'rgba(38,22,30,.42)'; g.shadowBlur = 2.6; g.shadowOffsetX = 1.2; g.shadowOffsetY = 1.8; path(); g.fill(); g.restore();
    g.save(); path(); g.clip(); g.fillStyle = '#c9bca6'; g.fill();
    g.imageSmoothingQuality = 'high'; g.drawImage(ph.cv, ph.ox, ph.oy);
    // the white core of the paper where the blades went through: brightest toward the light
    g.lineJoin = 'miter'; g.lineWidth = 2.6; g.strokeStyle = 'rgba(250,246,236,.92)'; g.stroke(); g.restore();
    g.save(); path(); g.clip(); g.translate(-1.1, -1.4); g.lineWidth = 1.3; g.strokeStyle = 'rgba(96,74,70,.40)'; path(); g.stroke(); g.restore();
    g.restore();
    return ph;
  }

  /* ------------------------------------------------------------------ the sculptures */
  const S = {};
  S.hero = k => {
    // the heavy eyelid first, so that the slice through it touches nothing else
    k.ball([30, 122, 42], [55, 53, 51], [214, 22, 104]).box([42, 86, 50], [90, 48, 90], 4, C.pink, { cut: 1, k: 3, rot: [6, 0, 9] });
    k.ball([-10, 62, 0], [94, 68, 70], C.pink).ball([18, 104, -4], [72, 56, 58], C.pink, { k: 40 }).ball([-52, 46, 8], [56, 48, 58], C.pink, { k: 6 });
    k.ball([-44, 147, -4], [13, 17, 9], C.pink, { k: 5, rot: [0, 0, 38] }).ball([-19, 162, -12], [12, 16, 9], C.pink, { k: 5, rot: [0, 0, 14] });
    k.ball([80, 66, 36], [42, 33, 42], C.pinkL, { k: 3 }).ball([100, 85, 60], [23, 15, 19], C.ink, { mat: 1 });
    k.coil([64, 46, 76], [86, 60, 84], [112, 48, 62], 3, 2.6, C.aub).box([84, 45, 79], [6, 9, 3], 2.5, C.white, { rot: [10, 4, 3] }).box([97, 45, 74], [6, 8, 3], 2.5, C.white, { rot: [10, 20, -4] });
    k.ball([32, 120, 46], 47, [255, 252, 242], { mat: 1 }).ball([57, 113, 80], [17, 19, 12], C.ink, { mat: 1, rot: [6, 28, 0] }).ball([50, 121, 92], [4.5, 5, 3], C.white, { mat: 1 });
    k.ball([-46, 12, 36], [36, 16, 38], C.pinkL, { rot: [0, -12, 0] }).ball([36, 10, 42], [38, 15, 38], C.pinkL, { rot: [0, 16, 0] });
    k.coil([-2, 66, 62], [2, 40, 86], [30, 32, 82], 14, 12, C.pink, { k: 4 });
    k.coil([-96, 44, 0], [-114, 46, 4], [-112, 60, 8], 10, 7, C.pink, { k: 6 });
    for (const [x, y, z] of [[-78, 92, 38], [-62, 108, 42], [-44, 122, 44]]) k.coil([x - 6, y - 4, z], [x + 6, y, z + 8], [x + 10, y - 14, z + 14], 2.8, 2.4, C.pink, { cut: 1, k: 3 });
  };
  // a fat hand-squared block with a coil pressed into its face
  const cube = (n, col, col2) => k => {
    col = col || C.choc;
    const a = Math.sin(n * 2.3), b = Math.cos(n * 3.1);
    k.box([0, 46, 0], [49 + a * 2, 46 + b * 2, 47], 13, col, { rot: [0, 0, a * 1.8] });
    k.box([a * 5, 88, b * 4], [40, 9, 38], 8, col, { k: 14, rot: [2 * a, 0, 3 * b] });
    k.swirl([a * 4, 46 + b * 3, 44], 10.5, 2, 6.6, col2 || C.wal, { k: 1.5, rot: [0, 0, n * 77] });
    k.ball([-30 * a, 98, 18 * b], [18, 8, 16], col, { cut: 1, k: 8 });
    k.ball([54, 40 + 20 * b, 10], [8, 20, 18], col, { cut: 1, k: 8 });
    k.ball([-54, 60 * Math.abs(a), 20], [9, 16, 20], col, { cut: 1, k: 8 });
  };
  S.mound = k => {
    k.ball([-90, 130, -20], [220, 226, 130], C.teal).ball([86, 150, -10], [112, 210, 112], C.teal, { k: 60 }).ball([10, 318, -10], [112, 100, 86], C.teal, { k: 60 });
    k.ball([-150, 60, 0], [160, 150, 128], C.teal, { k: 40 }).ball([110, 34, 0], [100, 80, 104], C.teal, { k: 30 });
    // pressed-on tufts
    [[-60, 330, 74, 1], [20, 372, 66, 0], [64, 300, 94, 0], [-10, 292, 100, 1], [-110, 290, 86, 0], [-168, 250, 84, 1], [90, 236, 100, 1], [36, 226, 116, 0], [-70, 250, 110, 0], [-40, 40, 126, 1], [-150, 36, 128, 0], [60, 24, 112, 0]].forEach(([x, y, z, t], i) => k.ball([x, y, z], [25 + 5 * Math.sin(i * 3), 13, 12], t ? C.tealL : C.tealD, { rot: [-20, 0, 26 * Math.sin(i * 2.1)] }));
    // teeth marks are set just at the skin, the tunnel behind them runs deep
    const skin = (x, y) => Math.max(...[[-90, 130, -20, 220, 226, 130], [86, 150, -10, 112, 210, 112], [10, 318, -10, 112, 100, 86], [-150, 60, 0, 160, 150, 128], [110, 34, 0, 100, 80, 104]].map(e => { const q = 1 - ((x - e[0]) / e[3]) ** 2 - ((y - e[1]) / e[4]) ** 2; return q > 0 ? e[2] + e[5] * Math.sqrt(q) : -60; }));
    const bite = (x, y, z, r) => k.ball([x, y, z], [r, r * .97, r], C.teal, { cut: 1, k: 2.5, mat: 2 });
    const run = [[-230, 176], [-188, 178], [-146, 172], [-104, 164], [-62, 152], [-20, 138], [22, 124], [64, 108], [106, 92], [148, 78]];
    for (const [x, y] of run) bite(x, y, skin(x, y) - 30, 62);
    for (const [x, y, z] of [[-60, 150, 30], [30, 118, 20], [120, 86, 0], [178, 70, 40], [190, 66, -40], [226, 64, 0]]) bite(x, y, z, 58);
    run.forEach(([x, y], i) => { const u = y + 57 + 7 * Math.sin(i * 2.6), v = y - 55 + 6 * Math.sin(i * 3.9); bite(x + 6, u, skin(x, u) - 6, 35 + 4 * Math.sin(i * 1.7)); if (i < 8) bite(x + 22, v, skin(x, v) - 4, 33 + 4 * Math.cos(i * 2.2)); });
    // somebody has had a go at the shoulder as well
    for (const [x, y, q] of [[104, 402, 40], [158, 352, 42], [196, 284, 37]]) k.disc([x, y, 0], q, 190, 6, C.teal, { cut: 1, k: 3, mat: 2 });
    k.box([0, -60, 0], [420, 60, 260], 2, C.teal, { cut: 1, k: 6 });
  };
  S.culvert = k => {
    // heavy lids: two domes sliced once
    k.ball([-42, -4, 4], [40, 38, 34], C.mauve).ball([32, 4, 4], [44, 42, 36], C.mauve).box([0, -52, 40], [120, 50, 80], 4, C.mauve, { cut: 1, k: 3, rot: [0, 0, 5] });
    k.disc([0, 0, -34], 173, 14, 6, C.ink);
    const cols = [C.plum, C.bone, C.plum, C.mauve, C.plum, C.putty, C.plum, C.plum, C.bone, C.plum, C.mauve, C.plum, C.plum, C.putty, C.plum];
    for (let i = 0; i < 15; i++) { const a = i * 24 + 4 + 2.2 * Math.sin(i * 5), r = a * Math.PI / 180, q = 142 + 3 * Math.sin(i * 2.4); k.box([Math.cos(r) * q, Math.sin(r) * q, 8 + 4 * Math.sin(i * 3.3)], [23, 26.5, 26], 9, cols[i], { rot: [4 * Math.sin(i), 5 * Math.cos(i * 2), a] }); }
    k.ring([0, 0, 22], 114, 9, C.ink).ring([1, -1, 14], 172, 9.5, C.ink);
    k.ball([-41, -8, 4], [34, 32, 29], C.white, { mat: 1 }).ball([33, 0, 4], [37, 35, 31], C.white, { mat: 1 });
    k.ball([-26, -14, 30], [13, 14, 8], C.ink, { mat: 1 }).ball([52, -7, 30], [14, 15, 8], C.ink, { mat: 1 }).ball([-31, -8, 38], [3.4, 3.8, 2.4], C.white, { mat: 1 }).ball([46, -1, 38], [3.6, 4, 2.4], C.white, { mat: 1 });
    k.coil([-72, -34, 26], [-44, -52, 32], [-14, -36, 28], 4.5, 3.6, C.mauve).coil([2, -30, 28], [34, -50, 34], [66, -28, 26], 4.5, 3.6, C.mauve);
    k.coil([-52, -150, 30], [-56, -190, 38], [-52, -226, 32], 10, 8, C.teal, { mat: 1 }).ball([-52, -230, 32], [11, 14, 11], C.teal, { mat: 1, k: 6 });
    k.coil([48, -146, 30], [54, -200, 38], [48, -262, 32], 12, 8, C.teal, { mat: 1 }).ball([48, -266, 32], [13, 17, 12], C.teal, { mat: 1, k: 6 });
    k.coil([-14, -168, 30], [-10, -186, 34], [-14, -196, 32], 9, 8, C.teal, { mat: 1 });
  };
  S.clock = k => {
    k.disc([0, 0, 0], 56, 12, 9, C.bone).ring([0, 0, 8], 56, 8.5, C.ink);
    k.rod([0, 0, 17], [-27, 27, 17], 5, 4, C.ink).rod([0, 0, 19], [34, -9, 18], 5.4, 4.4, C.ink).ball([0, 0, 22], [8, 8, 6], C.plum);
    for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; k.ball([Math.cos(a) * 43, Math.sin(a) * 43, 13], [2.6, 2.6, 3], C.ink, { cut: 1, k: 2 }); }
  };
  S.rail = k => { k.rod([-120, 4, 0], [96, 0, 0], 23, 22, C.putty).ring([88, 0, 0], 20, 9, C.plum, { rot: [0, 90, 0] }).ring([-40, 2, 0], 21, 6, C.grey, { rot: [0, 86, 0] }).ball([100, 0, 0], [8, 15, 15], C.ink); };
  const bat = (sx) => k => {
    k.coil([-7, 14, 0], [-9, 0, 0], [-6, -14, 0], 4, 5, C.ink).coil([8, 14, 0], [9, 0, 0], [6, -14, 0], 4, 5, C.ink);
    k.ball([0, -46, -4], [18, 34, 14], C.plum);
    k.ball([-15 * sx, -44, 6], [14, 38, 12], C.aub, { rot: [0, -20, -7] }).ball([15 * sx, -42, 8], [15, 39, 12], C.aub, { rot: [0, 20, 8] });
    for (const x of [-20, -11, 12, 21]) k.coil([x, -16, 17], [x * 1.15, -44, 25], [x * .8, -74, 16], 1.7, 1.4, C.ink, { cut: 1, k: 2 });
    k.ball([0, -88, 6], [17, 16, 15], C.mauve).ball([-13, -106, 4], [6, 12, 4], C.aub, { rot: [0, 0, -14] }).ball([13, -106, 4], [6, 12, 4], C.aub, { rot: [0, 0, 14] });
    k.ball([-7, -88, 19], 5.6, C.white, { mat: 1 }).ball([7, -88, 19], 5.6, C.white, { mat: 1 }).ball([-6, -89, 24], 2.6, C.ink, { mat: 1 }).ball([8, -89, 24], 2.6, C.ink, { mat: 1 });
    k.ball([0, -80, 21], [4, 3, 3], C.plum).coil([-6, -98, 17], [0, -94, 20], [6, -98, 17], 1.4, 1.4, C.ink);
  };
  S.bulb = k => {
    k.rope([[-2, 210, 0], [3, 150, 0], [-3, 100, 0], [1, 60, 0]], 4.4, C.ink);
    k.disc([0, 50, 0], 17, 15, 5, C.plum, { rot: [90, 0, 0] }).ring([0, 38, 0], 17, 4.5, C.char, { rot: [90, 0, 0] });
    k.ball([0, 14, 0], [22, 28, 22], C.white, { mat: 1 }).ball([0, -14, 0], [37, 34, 34], C.white, { mat: 1, k: 18 });
    k.rope([[-9, 24, 22], [-15, -6, 35], [-7, -16, 36], [-2, 4, 34], [4, -16, 36], [9, 4, 33], [14, -8, 34], [9, 24, 22]], 2.6, C.caramel);
    k.coil([15, 48, 12], [44, 52, 14], [46, 30, 14], 2.6, 2.4, C.ink); for (let i = 0; i < 6; i++) k.ball([46 + Math.sin(i * 2) * 1.5, 22 - i * 11, 14], 4, C.char, { mat: 1 }); k.ball([46, -48, 14], [8, 10, 8], C.teal);
  };
  S.pipe = k => {
    k.coil([-118, 88, 46], [40, 76, -10], [18, 236, 0], 76, 74, C.plum).rod([18, 230, 0], [16, 460, 0], 74, 74, C.plum, { k: 10 });
    // slice the end square, then bore it out
    k.disc([-169, 88, 86], 112, 60, 4, C.plum, { cut: 1, k: 3, rot: [0, -52, 0] }).disc([-80, 88, 16], 55, 64, 6, [34, 20, 32], { cut: 1, k: 4, rot: [0, -52, 0] });
    k.ring([-122, 88, 49], 70, 19, C.mauve, { rot: [0, -52, 0] }).ring([-132, 88, 57], 60, 6, C.ink, { rot: [0, -52, 0] });
    // the ladder waits just inside
    k.rod([-143, 34, 38], [-143, 140, 38], 6, 6, C.bone).rod([-113, 34, 76], [-113, 140, 76], 6, 6, C.bone); for (let i = 0; i < 4; i++) k.rod([-146, 46 + i * 27, 38], [-111, 45 + i * 27, 80], 5.4, 5.4, C.bone);
    k.box([17, 236, 0], [90, 17, 86], 12, C.mauve).box([17, 216, 0], [84, 5, 82], 5, C.ink); for (const x of [-52, -6, 40, 84]) k.ball([x, 236, 80 - Math.abs(x - 17) * .18], [7, 7, 6], C.ink, { mat: 1 });
    // UP
    k.coil([22, 62, 72], [26, 104, 84], [20, 172, 80], 10, 9, C.bone).coil([20, 180, 82], [4, 158, 82], [-14, 140, 78], 9.5, 8.5, C.bone).coil([20, 180, 82], [38, 160, 82], [56, 142, 74], 9.5, 8.5, C.bone);
    
  };
  S.ledge = k => {
    k.box([10, -52, 0], [212, 24, 60], 8, C.putty).box([4, -16, 8], [216, 14, 72], 9, C.bone, { rot: [0, 0, .5] });
    k.coil([-206, -31, 62], [0, -34, 68], [226, -30, 62], 5.5, 6, C.ink).coil([-204, -78, 50], [0, -80, 54], [226, -76, 50], 6.5, 6, C.ink).coil([-206, -32, 54], [-214, -56, 50], [-204, -78, 48], 6, 6.5, C.ink);
    for (let i = 0; i < 8; i++) k.ball([-176 + i * 48 + 5 * Math.sin(i * 4), -54 + 5 * Math.sin(i * 7), 60], [6.5, 6.5, 6], C.ink, { mat: 1 });
  };
  S.pillar = k => {
    k.box([10, 0, -20], [96, 146, 30], 8, C.grey);
    const cols = [C.bone, C.oat, C.bone, C.putty, C.teal, C.bone, C.oat, C.bone, C.bone, C.plum, C.oat, C.bone, C.putty, C.bone, C.caramel, C.oat, C.bone, C.bone];
    let n = 0; for (let r = 0; r < 6; r++) for (let c = 0; c < 3; c++) { const x0 = Math.max(-88, -88 + c * 80 - (r % 2) * 40), x1 = -88 + (c + 1) * 80 - (r % 2) * 40 - 7; if (x0 > 104) continue; k.box([(x0 + x1) / 2, 118 - r * 47.5, 10 + 3 * Math.sin(n * 2.2)], [(x1 - x0) / 2, 19.5, 18], 8, cols[n], { rot: [3 * Math.sin(n * 3), 3 * Math.cos(n * 5), 1.6 * Math.sin(n * 1.7)] }); n++; }
    k.coil([-96, 140, 12], [-90, 0, 16], [-97, -140, 12], 6.5, 6, C.ink);
  };
  const slab = (hw) => k => {
    k.box([0, -15, 0], [hw, 15, 60], 10, C.bone, { rot: [0, 0, .25] });
    const n = Math.round(hw / 90); for (let i = 0; i < n; i++) { const a = -hw + i * 2 * hw / n, b = a + 2 * hw / n + 6; k.coil([a, -31 + 2 * Math.sin(i * 3), 52], [(a + b) / 2, -34 + 3 * Math.sin(i * 5), 56], [b, -31 + 2 * Math.cos(i * 4), 52], 6.6, 5.6, C.ink); }
    for (let i = 0; i < n * 2; i++) k.ball([-hw + (i + .5) * hw / n + 14 * Math.sin(i * 5), 4, 26 + 20 * Math.sin(i * 3)], [26, 7, 22], C.bone, { cut: 1, k: 6 });
  };
  const brick = (n, col) => k => { k.box([0, 0, 0], [58 + 5 * Math.sin(n * 3), 19, 20], 9, col, { rot: [2, 3 * Math.sin(n), 1.5 * Math.cos(n * 2)] }).ball([30 * Math.sin(n * 7), 4, 24], [20, 11, 8], col, { cut: 1, k: 5 }).coil([-44, -9, 21], [-10, -12, 24], [30, -8, 21], 1.7, 1.4, col, { cut: 1, k: 2 }); };
  S.water = k => { k.box([0, -64, 0], [224, 64, 60], 12, C.teal, { mat: 3 }); };
  S.rim = k => {
    k.rope([[-236, 4, 20], [-233, -60, 22], [-237, -120, 20], [-232, -162, 20], [-196, -168, 20], [0, -170, 24], [196, -168, 20], [232, -162, 20], [237, -120, 20], [233, -60, 22], [236, 4, 20]], 13, C.putty);
    k.ball([-236, 8, 20], [18, 10, 18], C.putty, { k: 5 }).ball([236, 8, 20], [18, 10, 18], C.putty, { k: 5 });
  };
  S.frog = k => {
    k.ball([0, 26, 0], [46, 30, 40], C.tealL).ball([0, 44, 12], [38, 22, 30], C.tealL, { k: 10 });
    k.ball([-20, 68, 16], 17, C.tealL, { k: 6 }).ball([20, 68, 16], 17, C.tealL, { k: 6 });
    k.ball([-18, 71, 26], 12.5, C.white, { mat: 1 }).ball([22, 71, 26], 12.5, C.white, { mat: 1 }).ball([-13, 71, 37], [5, 7, 4], C.ink, { mat: 1 }).ball([27, 71, 37], [5, 7, 4], C.ink, { mat: 1 });
    k.coil([-30, 40, 34], [0, 26, 52], [31, 42, 33], 2.8, 2.6, C.aub); k.ball([0, 18, 30], [28, 16, 16], C.bone, { k: 4 });
    k.ball([-42, 12, 10], [22, 13, 26], C.teal).ball([43, 12, 10], [22, 13, 26], C.teal).ball([-30, 4, 36], [16, 6, 12], C.tealL).ball([32, 4, 36], [16, 6, 12], C.tealL);
    for (const [x, y, z] of [[-8, 60, 6], [6, 62, 0], [-36, 40, 14], [38, 36, 14]]) k.ball([x, y, z], [6, 4, 5], C.tealD);
  };
  S.snail = k => {
    k.coil([-64, 6, 0], [0, 6, 4], [44, 10, 4], 6, 14, C.oat).coil([40, 12, 4], [66, 14, 6], [62, 46, 8], 14, 11, C.oat, { k: 8 }).ball([64, 50, 10], [14, 13, 13], C.oat, { k: 6 });
    k.coil([58, 58, 12], [54, 74, 14], [48, 82, 14], 3.2, 2.6, C.oat).coil([70, 58, 10], [80, 72, 12], [82, 80, 12], 3.2, 2.6, C.oat).ball([47, 85, 15], 6.5, C.ink, { mat: 1 }).ball([84, 83, 13], 6.5, C.ink, { mat: 1 });
    k.ball([-10, 46, 0], [42, 40, 22], C.plum).swirl([-10, 46, 17], 12, 2.5, 7.4, C.rose, { k: 1.5, rot: [0, 0, 200] });
    k.coil([64, 43, 22], [70, 39, 23], [76, 45, 18], 1.5, 1.4, C.aub);
  };
  S.ball = k => { k.ball([0, 0, 0], [44, 42, 42], C.choc).ball([-14, 12, 36], [15, 11, 8], C.wal, { k: 3 }).ball([22, -8, 33], [13, 9, 9], C.cocoa, { k: 3 }).ball([-4, -24, 32], [14, 8, 8], C.wal, { k: 3 }).ball([14, 26, 30], [9, 7, 6], C.bone).ball([-32, -10, 26], [7, 6, 6], C.teal); };
  S.beetle = k => {
    for (const [a, b, c, d] of [[-20, 16, -30, 0], [0, 14, -4, -1], [20, 14, 26, -1]]) k.coil([a, b, 24], [a - 4, b + 8, 40], [c, d, 38], 4, 3.2, C.ink);
    k.coil([24, 34, 14], [40, 58, 16], [58, 50, 14], 4.2, 3.2, C.ink).coil([28, 26, 22], [46, 40, 26], [60, 30, 20], 4.2, 3.2, C.ink);
    k.ball([-2, 28, 0], [38, 25, 28], C.tealD, { mat: 1 }).coil([-36, 32, 14], [0, 60, 14], [32, 34, 14], 1.8, 1.8, C.ink, { cut: 1, k: 1 }).ball([-38, 20, 4], [16, 15, 17], C.ink).ball([-45, 26, 18], 5.5, C.white, { mat: 1 }).ball([-48, 26, 23], 2.6, C.ink, { mat: 1 });
    k.coil([-48, 30, 8], [-60, 42, 8], [-68, 36, 8], 2.4, 2, C.ink);
  };
  S.fish = k => {
    k.coil([-34, 0, 0], [-56, 6, 0], [-70, 26, 0], 8, 9, C.caramel).coil([-34, 0, 0], [-56, -6, 0], [-68, -26, 0], 8, 9, C.caramel);
    k.ball([2, 0, 0], [44, 26, 20], C.rose).ball([4, 26, 0], [17, 11, 5], C.caramel, { k: 5, rot: [0, 0, -14] }).ball([2, -8, 18], [12, 6, 4], C.caramel, { rot: [0, 0, -20] });
    for (const x of [-20, -8]) k.coil([x, 18, 12], [x + 8, 0, 23], [x, -18, 12], 1.6, 1.6, C.plum, { cut: 1, k: 2 });
    k.ball([28, 6, 15], 9, C.white, { mat: 1 }).ball([31, 6, 22], 4.4, C.ink, { mat: 1 }).coil([42, -8, 8], [36, -10, 14], [32, -7, 17], 1.6, 1.4, C.aub, { cut: 1, k: 1 });
  };
  const fly = n => k => {
    k.ball([-22, 20, -4], [27, 11, 4], C.white, { rot: [20, 0, -30 - 6 * n] }).ball([24, 20, -4], [27, 11, 4], C.white, { rot: [20, 0, 28 + 5 * n] });
    k.ball([0, 0, 0], [19, 15, 15], C.char).ball([17, 5, 4], [11, 11, 11], C.ink).ball([22, 9, 11], 5, C.plum, { mat: 1 });
    for (const x of [-9, 0, 9]) k.coil([x, -8, 8], [x - 4, -20, 12], [x - 2, -26, 8], 2.4, 1.8, C.ink);
  };
  S.vine = k => {
    cube(3, C.putty, C.grey)({ box: (c, s, r, col, o) => k.box(c.map(v => v * .46), s.map(v => v * .46), r * .46, col, { rot: o.rot, k: (o.k || 0) * .46 }), swirl: (c, a, b, r, col, o) => k.swirl(c.map(v => v * .46), a * .46, b, r * .46, col, o), ball() { } });
    k.rope([[0, 40, 0], [14, 84, 4], [-14, 134, 0], [12, 186, 4], [-4, 240, 0]], 6, C.tealD);
    for (const [x, y, s, z] of [[7, 74, 1, 0], [-4, 112, -1, 1], [-4, 150, 1, 2], [4, 184, -1, 3], [4, 214, 1, 4]]) { const w = 23 - z * 2; k.ball([x + s * w, y + 9, 8], [w, 10, 5], z % 2 ? C.tealL : C.teal, { rot: [-18, 0, s * 26] }).rod([x + s * 5, y + 1, 14], [x + s * w * 1.6, y + 14, 15], 1.4, 1.1, C.tealD, { cut: 1, k: 1.5 }); }
    for (let i = 0; i < 5; i++) { const a = i * 1.2566 + .3; k.ball([-4 + Math.cos(a) * 13, 252 + Math.sin(a) * 13, 4], [10, 7, 5], C.mauve, { rot: [0, 0, a * 57.3] }); } k.ball([-4, 252, 10], [7, 7, 6], C.bone);
  };
  S.heart = k => { k.coil([0, -30, 0], [-24, -8, 0], [-19, 14, 0], 9, 21, C.pink).coil([0, -30, 0], [24, -8, 0], [19, 14, 0], 9, 21, C.pink, { k: 5 }).ball([0, -2, 0], [15, 16, 13], C.pink, { k: 6 }).ball([-20, 20, 21], [9, 7, 4], C.pinkL); };
  S.gut = k => {
    k.rod([-172, 0, 0], [172, 0, 0], 25, 25, C.mauve).coil([176, 4, 0], [212, 6, 0], [204, 34, 0], 13, 9, C.mauve, { k: 6 });
    for (let i = 0; i < 8; i++) k.ball([-164 + i * 47, 0, 25], [19.5, 17.5, 17], C.aub, { cut: 1, k: 4 });
    for (let i = 3; i < 8; i++) k.box([-164 + i * 47, 0, 19], [12.5, 12.5, 11], 5, C.choc, { rot: [8, -10, 9 * Math.sin(i * 4)] }).ball([-164 + i * 47, 0, 31], [5, 5, 3], C.wal);
  };

  /* ------------------------------------------------------------------ paper */
  function grainTile(seed, amp, scale) {
    const c = document.createElement('canvas'), n = 256; c.width = c.height = n; const g = c.getContext('2d'), im = g.createImageData(n, n), R = rng(seed), v = new Float32Array(n * n);
    for (let i = 0; i < v.length; i++) v[i] = R() - .5;
    for (let q = 0; q < 900; q++) { let x = R() * n, y = R() * n, a = R() * 6.3, s = (R() - .5) * 2.2; for (let i = 0; i < 16; i++) { v[((y | 0) & 255) * n + ((x | 0) & 255)] += s * .5; x += Math.cos(a); y += Math.sin(a); a += (R() - .5) * .5; } }
    for (let i = 0; i < v.length; i++) { const t = 128 + (v[i] + v[(i + 1) & 65535] * .5 + v[(i + n) & 65535] * .5) * amp; im.data[i * 4] = im.data[i * 4 + 1] = im.data[i * 4 + 2] = t; im.data[i * 4 + 3] = 255; }
    g.putImageData(im, 0, 0); return c;
  }
  function board(g) {
    const R = rng(41), css = c => `rgb(${c.join()})`;
    const paper = (col, path, lift) => { g.save(); g.fillStyle = css(col); if (lift) { g.shadowColor = 'rgba(50,34,34,.30)'; g.shadowBlur = 5 * lift; g.shadowOffsetX = 1.6 * lift; g.shadowOffsetY = 2.6 * lift; } g.beginPath(); path(); g.fill(); g.restore(); g.save(); g.beginPath(); path(); g.clip(); g.lineWidth = 1.8; g.strokeStyle = 'rgba(255,250,238,.38)'; g.beginPath(); path(); g.stroke(); g.restore(); };
    const quad = (x, y, w, h, j) => () => { const q = rng(x * 7 + y * 3 + w); const e = () => (q() - .5) * (j || 4); g.moveTo(x + e(), y + e()); g.lineTo(x + w * .5, y + e() * .6); g.lineTo(x + w + e(), y + e()); g.lineTo(x + w + e() * .6, y + h * .5); g.lineTo(x + w + e(), y + h + e()); g.lineTo(x + w * .45, y + h + e() * .6); g.lineTo(x + e(), y + h + e()); g.closePath(); };
    const disc = (x, y, r) => () => { for (let i = 0; i < 64; i++) { const a = i / 64 * 6.2832, k = r + 1.2 * Math.sin(i * 7.3); g[i ? 'lineTo' : 'moveTo'](x + Math.cos(a) * k, y + Math.sin(a) * k); } g.closePath(); };
    g.fillStyle = css([219, 205, 181]); g.fillRect(0, 0, W, H);
    paper([198, 184, 163], quad(-10, -10, 492, 760), 1);                      // left field
    paper([174, 158, 148], quad(482, -10, 482, 760), 1);                      // the middle field, behind the culvert
    paper([112, 66, 46], quad(482, 250, 482, 372), 1);                        // a walnut band through it
    // an arc of record-sleeve stripes behind the mound
    const arc = (cx, cy, r0, r1, a0, a1) => () => { for (let i = 0; i <= 48; i++) { const a = a0 + (a1 - a0) * i / 48; g[i ? 'lineTo' : 'moveTo'](cx + Math.cos(a) * r1, cy + Math.sin(a) * r1); } for (let i = 48; i >= 0; i--) { const a = a0 + (a1 - a0) * i / 48; g.lineTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0); } g.closePath(); };
    g.save(); g.beginPath(); g.rect(0, 0, 481, 740); g.clip();
    paper([233, 222, 201], arc(150, 730, 0, 545, Math.PI, 6.2832), 1); paper([92, 48, 88], arc(150, 730, 0, 497, Math.PI, 6.2832), .7); paper([214, 199, 174], arc(150, 730, 0, 466, Math.PI, 6.2832), .7);
    g.restore();
    paper([240, 231, 213], disc(1082, 318, 246), 1.3);                        // the calm place where the hero sits
    paper([152, 140, 132], quad(1330, -10, 290, 752), 1);                     // behind the way out
    paper([66, 52, 54], quad(-10, 742, 1620, 170), 1);                        // the ground
    // pencil: centre lines, a compass circle, ticks
    g.save(); g.strokeStyle = 'rgba(72,60,66,.42)'; g.lineWidth = .9; const ln = (a, b, c, d) => { g.beginPath(); g.moveTo(a, b); g.quadraticCurveTo((a + c) / 2 + (R() - .5) * 2, (b + d) / 2 + (R() - .5) * 2, c, d); g.stroke(); };
    ln(1082, 20, 1082, 650); ln(790, 318, 1400, 318); ln(482, 430, 964, 430); ln(150, 170, 150, 420); g.beginPath(); g.arc(1082, 318, 262, 2.2, 5.1); g.stroke(); g.beginPath(); g.arc(725, 430, 205, -2.9, -.3); g.stroke(); ln(990, 700, 990, 120); ln(1172, 700, 1172, 180);
    g.restore();
    return { paper, quad, disc };
  }
  // a corner that has come unstuck: P is the corner, A and B lie along its two edges
  function curl(g, P, A, B, bg) {
    const dx = B[0] - A[0], dy = B[1] - A[1], t = ((P[0] - A[0]) * dx + (P[1] - A[1]) * dy) / (dx * dx + dy * dy), F = [A[0] + dx * t, A[1] + dy * t], Q = [F[0] + (F[0] - P[0]) * .82, F[1] + (F[1] - P[1]) * .82];
    g.save(); g.fillStyle = bg; g.beginPath(); g.moveTo(A[0] - 2, A[1] + 1); g.lineTo(P[0] + 12, P[1] + 16); g.lineTo(B[0] + 14, B[1] + 2); g.lineTo(B[0], B[1]); g.lineTo(A[0], A[1]); g.fill();
    g.beginPath(); g.moveTo(...A); g.lineTo(...P); g.lineTo(...B); g.clip(); const s = g.createLinearGradient(...F, ...P); s.addColorStop(0, 'rgba(40,24,30,.5)'); s.addColorStop(.8, 'rgba(40,24,30,0)'); g.fillStyle = s; g.fillRect(P[0] - 60, P[1] - 60, 90, 90); g.restore();
    g.save(); g.shadowColor = 'rgba(30,16,28,.5)'; g.shadowBlur = 8; g.shadowOffsetX = -2; g.shadowOffsetY = 1; const l = g.createLinearGradient(...F, ...Q); l.addColorStop(0, '#b9ab96'); l.addColorStop(.25, '#fffaf0'); l.addColorStop(1, '#e2d6c0'); g.fillStyle = l; g.beginPath(); g.moveTo(...A); g.quadraticCurveTo(F[0], F[1], B[0], B[1]); g.lineTo(...Q); g.closePath(); g.fill(); g.restore();
  }
  function tape(g, x, y, w, h, a) {
    const R = rng(x * 3 + y); g.save(); g.translate(x, y); g.rotate(a * Math.PI / 180); g.beginPath(); g.moveTo(-w / 2, -h / 2); g.lineTo(w / 2, -h / 2); for (let i = 1; i <= 7; i++) g.lineTo(w / 2 + (i % 2 ? -2.6 : 1) + R(), -h / 2 + h * i / 7); g.lineTo(-w / 2, h / 2); for (let i = 6; i >= 0; i--) g.lineTo(-w / 2 + (i % 2 ? 2.6 : -1) - R(), -h / 2 + h * i / 7); g.closePath();
    g.shadowColor = 'rgba(40,26,30,.25)'; g.shadowBlur = 3; g.shadowOffsetY = 1.5; g.fillStyle = 'rgba(236,222,186,.62)'; g.fill(); g.shadowColor = 'transparent';
    g.clip(); g.fillStyle = 'rgba(255,252,238,.28)'; g.fillRect(-w / 2, -h / 2 + 2, w, h * .22); g.fillStyle = 'rgba(120,96,70,.10)'; for (let i = 0; i < 5; i++) g.fillRect(-w / 2 + R() * w, -h, 1.4, h * 2); g.restore();
  }

  /* ------------------------------------------------------------------ the picture */
  function scene(g) {
    const B = board(g);
    glue(g, 'culvert', 725, 424, S.culvert, { box: [-196, -196, 196, 292], pitch: 5, yaw: -5, seed: 2.1, cell: 38, back: 40, warm: .1, light: [-46, 42], tilt: -1, eps: 1.8 });
    // the clock kept its whole photograph
    glue(g, 'clock', 566, 116, S.clock, { box: [-86, -86, 86, 86], cut: [[-78, -76], [70, -80], [79, 72], [-73, 79]], pitch: 6, yaw: 8, seed: 3.7, cell: 30, bg: [128, 86, 124], back: 14, warm: .5, tilt: 5 });
    curl(g, [638.5, 195], [604, 196.5], [641, 160], '#ae9e94');
    tape(g, 566, 40, 58, 20, -4);
    glue(g, 'rail', 858, 8, S.rail, { box: [-150, -40, 130, 46], pitch: 4, seed: 4.4, cell: 30, expo: .96, warm: -.3 });
    glue(g, 'bat', 812, 40, bat(1), { box: [-50, -24, 50, 130], pitch: 2, yaw: 6, seed: 5.2, cell: 22, tilt: 2, warm: -.2, bg: C.bone, back: 14 });
    glue(g, 'bat', 892, 38, bat(.95), { box: [-50, -24, 50, 130], s: .88, pitch: 2, yaw: -14, seed: 6.9, cell: 22, tilt: -4, expo: 1.12, warm: .3, bg: C.bone, back: 14 });

    glue(g, 'pillar', 1512, 582, S.pillar, { box: [-120, -160, 120, 160], pitch: 5, yaw: -4, seed: 7.7, cell: 28, warm: .2, close: 10 });
    glue(g, 'slab', 236, 722, slab(262), { box: [-280, -30, 280, 52], pitch: 9, seed: 8.2, cell: 30, eps: 1.3 });
    glue(g, 'slab', 1290, 722, slab(338), { box: [-352, -30, 352, 52], pitch: 10, seed: 9.4, cell: 32, expo: .97, warm: .2, tilt: .2, eps: 1.3 });
    [[108, 806, C.bone, -1], [262, 800, C.oat, 1.5], [188, 858, C.plum, -.6], [372, 860, C.bone, 1], [1094, 806, C.oat, 1], [1246, 852, C.bone, -1.4], [1392, 804, C.teal, 1.2], [1530, 854, C.oat, -.8]].forEach(([x, y, c, a], i) => glue(g, 'brick', x, y, brick(i + 1, c), { box: [-76, -36, 76, 36], pitch: 6, yaw: 5 * Math.sin(i * 2), seed: 10.3 + i * 1.7, cell: 26, expo: 1 + .08 * Math.sin(i * 3), warm: .4 * Math.cos(i * 2), tilt: a, bg: C.putty, back: 16 }));

    // the pool
    B.paper([40, 34, 40], B.quad(486, 728, 476, 180), 0);
    const wt = { box: [-244, -24, 244, 146], pitch: 9, seed: 12.6, cell: 60, lump: 5, out: 2, light: [-34, 52] };
    const resin = glue(g, 'water', 724, 754, S.water, wt);
    const CB = (x, y, n, s, a, o) => glue(g, 'cube', x, y, cube(n), Object.assign({ box: [-78, -122, 78, 28], s: s / 98, pitch: 15 + 5 * Math.sin(n * 3), yaw: 22 * Math.sin(n * 1.9 + .6), seed: 13 + n * 2.37, cell: 40, dent: 1.2, lump: 7, warm: .5 * Math.sin(n * 2.2), expo: 1.12 + .10 * Math.cos(n * 1.3), tilt: a, bg: C.oat, back: 30, out: 3.4, close: 5, eps: 1.3 }, o));
    CB(566, 882, 1, 66, 1); CB(636, 884, 2, 64, -2); CB(810, 884, 3, 66, -1); CB(880, 882, 4, 66, 2);
    CB(563, 822, 5, 66, -2); CB(632, 823, 6, 64, 1.5); CB(816, 822, 7, 64, 2); CB(884, 821, 8, 64, -2);
    glue(g, 'water', 724, 754, S.water, Object.assign({ reuse: resin, clip: [-240, 24, 480, 140], gel: .52 }, wt));
    glue(g, 'fish', 724, 826, S.fish, { box: [-90, -46, 58, 46], s: .72, pitch: 4, yaw: -16, seed: 14.4, cell: 24, tilt: -5, lift: .6 });
    CB(598, 764, 9, 68, 3); CB(850, 764, 10, 70, -3);
    glue(g, 'rim', 724, 716, S.rim, { box: [-266, -30, 266, 196], pitch: 5, seed: 15.1, cell: 26, close: 0, out: 4 });

    glue(g, 'mound', 200, 727, S.mound, { box: [-232, -440, 244, 20], pitch: 6, yaw: 3, seed: 16.8, cell: 52, dent: 1.1, lump: 9, front: 220, back: 60, light: [-40, 48], warm: .1, eps: 2, close: 12, out: 6 });
    glue(g, 'snail', 216, 308, S.snail, { box: [-86, -104, 104, 16], s: .82, pitch: 5, yaw: 10, seed: 17.7, cell: 24, tilt: -4, warm: .4 });
    glue(g, 'vine', 444, 726, S.vine, { box: [-72, -286, 72, 14], pitch: 7, seed: 18.3, cell: 22, tilt: 1.5, close: 9 });

    glue(g, 'pipe', 1494, 372, S.pipe, { box: [-240, -400, 140, 20], pitch: 6, yaw: 0, seed: 19.9, cell: 42, dent: 1.1, lump: 8, front: 220, back: 70, light: [-50, 40], warm: -.2, expo: 1.08, tilt: 0, eps: 1.9 });
    glue(g, 'ledge', 1412, 380, S.ledge, { box: [-232, -34, 246, 102], pitch: 10, yaw: 2, seed: 20.6, cell: 32, warm: .3, tilt: -.6 });

    // the tower
    CB(1000, 724, 11, 80, 1.2); CB(1158, 724, 13, 76, 2); CB(1080, 726, 12, 82, -1);
    CB(1044, 650, 14, 78, -2.2); CB(1122, 651, 15, 77, 2.4);
    CB(1068, 578, 16, 80, 2); CB(1142, 580, 17, 62, 7);
    CB(1088, 505, 18, 78, -3); CB(1076, 434, 19, 76, 2.4);

    glue(g, 'bulb', 1074, 172, S.bulb, { box: [-62, -200, 72, 72], pitch: 3, seed: 21.2, cell: 24, lump: 3, tilt: -.8, warm: .6 });
    glue(g, 'beetle', 1262, 728, S.beetle, { box: [-86, -78, 78, 16], s: .86, pitch: 7, yaw: 8, seed: 22.8, cell: 22, tilt: 2, bg: C.bone });
    glue(g, 'ball', 1334, 692, S.ball, { box: [-60, -60, 60, 60], s: .88, pitch: 6, seed: 23.9, cell: 26, tilt: -6, lump: 8 });
    glue(g, 'frog', 852, 696, S.frog, { box: [-80, -100, 80, 18], s: .8, pitch: 8, yaw: -10, seed: 24.1, cell: 26, tilt: -2, warm: .2 });
    [[962, 392, .3, 1], [1000, 470, -.3, 2], [1184, 478, 0, 0], [1200, 330, .5, 1], [968, 290, .2, -1]].forEach(([x, y, a, n], i) => glue(g, 'fly', x, y, fly(n), { box: [-62, -54, 62, 44], s: .42, pitch: 6, yaw: i % 2 ? 160 : 10, seed: 25 + i * 1.3, cell: 24, tilt: a * 40, out: 3, close: 3, eps: 1, bg: C.white }));
    glue(g, 'hero', 1078, 366, S.hero, { box: [-146, -206, 154, 24], s: .64, pitch: 7, yaw: 4, seed: 27.5, cell: 38, dent: .9, lump: 6, front: 180, back: 60, expo: 1.06, warm: .1, bg: C.bone, out: 4.5, close: 5, lift: 1.3, eps: 1.3 });

    // HUD: a card, three hearts, a gut
    B.paper([236, 226, 206], B.quad(24, 22, 446, 122, 7), 2.2);
    for (let i = 0; i < 3; i++) glue(g, 'heart', 78 + i * 56, 58, S.heart, { box: [-54, -50, 54, 52], s: .54, pitch: 4, yaw: [8, -6, 2][i], seed: 29 + i * 2.1, cell: 30, tilt: [-6, 3, 8][i], out: 3, close: 3, eps: 1, expo: [1, 1.1, .96][i] });
    glue(g, 'gut', 236, 112, S.gut, { box: [-212, -58, 232, 42], s: .9, pitch: 5, seed: 33.3, cell: 30, tilt: -.6, out: 3.5 });
    tape(g, 452, 30, 62, 20, 38);
  }

  function finish(g) {
    for (const [seed, a, amp] of [[7, .30, 70], [19, .16, 120]]) { g.save(); g.globalCompositeOperation = 'soft-light'; g.globalAlpha = a; g.fillStyle = g.createPattern(grainTile(seed, amp), 'repeat'); if (seed === 19) g.scale(2.3, 2.3); g.fillRect(0, 0, W, H); g.restore(); }
  }

  const Frames = window.Frames = window.Frames || {};
  Frames.clay = {
    draw(canvas) {
      canvas.width = W; canvas.height = H; const g = canvas.getContext('2d');
      if (!getStudio()) { g.fillStyle = '#e9ddc6'; g.fillRect(0, 0, W, H); g.fillStyle = '#46324a'; g.font = '28px sans-serif'; g.fillText('This frame needs WebGL2 with float render targets.', 80, 120); return; }
      scene(g); finish(g);
    }
  };
})();
