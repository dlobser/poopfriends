// Poop Dig: the cake. The grid's cells (200 x 150) go to the card as they change; two small blurs make a soft field out of them, whose half-way line is the edge of the clay: round, whatever the cells are.
// The finished picture of the cake is kept in a texture (field units, `px` to a unit) and only the squares near a changed cell are shaded again, so the shading itself may be rich and a frame costs a copy.
//   createCake(gl, H) -> { size(px), begin(world), sync(world), tex, mask, BOX, cells, tiles }.   mask: rgba = filled, poop, nugget or sweet, crumbs, blurred (sprites that are being eaten are cut by it)
import { FIELD as F, MAT, FLAVOURS, LOOK, TINT, colorOf } from '../core/catalog.js';
import { NOISE } from './room.js';
import { FULL_VS } from './gl.js';
const NX = F.W / F.cell, NY = F.H / F.cell, N = NX * NY, T = 60, TX = F.W / T, TY = Math.ceil((F.H + 30) / T) + 1, REACH = 30;
/** how far the picture of the cake goes, in field units: x, y, w, h (a little more than the field on top, for what is piled on the icing) */
export const BOX = [0, -60, F.W, F.H + 60];
const clamp = (v) => (v < 0 ? 0 : v > 1 ? 1 : v), lin = (v) => Math.pow(v / 255, 2.2);
const BLUR_FS = `uniform sampler2D uA,uB; uniform vec2 uD; uniform float uWide; layout(location=0) out vec4 oA; layout(location=1) out vec4 oB;
void main(){ ivec2 p=ivec2(gl_FragCoord.xy), s=textureSize(uA,0)-1, d=ivec2(uD); vec4 a=vec4(0.),b=a; float t=0.; int R=uWide>0.?7:2; for(int i=-7;i<=7;i++){ if(abs(i)>R) continue; ivec2 q=clamp(p+d*i,ivec2(0),s); float x=float(i), w=exp(-x*x/(uWide>0.?16.:1.35)); a+=texelFetch(uA,q,0)*w; b+=texelFetch(uB,q,0)*w; t+=w; } oA=a/t; oB=b/t; }`;
const TILE_VS = `layout(location=0) in vec2 aT; uniform vec4 uBox; out vec2 f; void main(){ vec2 q=vec2(float(gl_VertexID&1),float((gl_VertexID>>1)&1)); f=min(uBox.xy+(aT+q)*${T}.,uBox.xy+uBox.zw); vec2 u=(f-uBox.xy)/uBox.zw; gl_Position=vec4(u.x*2.-1.,1.-u.y*2.,0.,1.); }`;
/* f: field units. S(): the soft field, cubic. uBand: the four layers; uE: where they meet, one texel a column */
const CAKE_FS = `in vec2 f; uniform sampler2D uS,uC,uW,uE; uniform sampler2D uD; uniform vec3 uBand[4],uIcing,uKind[8],uFleck; uniform float uPx,uChecks,uTop,uFlecks; out vec4 o; ${NOISE}
vec4 cub(sampler2D s, vec2 p){ vec2 z=vec2(${NX}.,${NY}.), u=p/${F.cell}.-.5, i=floor(u), f=u-i, g=1.-f; vec2 w0=g*g*g/6., w1=2./3.-.5*f*f*(2.-f), w2=2./3.-.5*g*g*(2.-g), w3=f*f*f/6., a=w0+w1, b=w2+w3, c=(i-.5+w1/a)/z, d=(i+1.5+w3/b)/z;
  return (texture(s,c)*a.x+texture(s,vec2(d.x,c.y))*b.x)*a.y+(texture(s,vec2(c.x,d.y))*a.x+texture(s,d)*b.x)*b.y; }
vec3 edges(float x){ float u=clamp(x/${F.cell}.-.5,0.,${NX - 1}.); int i=int(u); return mix(texelFetch(uE,ivec2(i,0),0).xyz,texelFetch(uE,ivec2(min(i+1,${NX - 1}),0),0).xyz,fract(u)); }
/* little holes with soft lips: x how deep, y how dark. s: size, k: how many of the places have one */
vec2 pores(vec2 p, float s, float k){ p/=s; vec2 i=floor(p),f=p-i,r=vec2(0.); for(int y=-1;y<2;y++)for(int x=-1;x<2;x++){ vec2 g=vec2(x,y),h=h2(i+g+s); float z=h1(i+g+s*3.); if(z>k) continue; vec2 q=(g+.2+.6*h-f)*vec2(.8+.5*h.y,1.15); float R=.16+.30*h1(i+g+9.), d=length(q)/R; r=max(r,vec2(smoothstep(1.25,.35,d)*R*2.,smoothstep(1.,.5,d))); } return r; }
/* poop: little coils of it squeezed out one beside the other, each wound up to a tip */
float coils(vec2 p, out float in_){ p+=(vec2(n2(p/13.),n2(p/13.+5.))-.5)*9.; p/=vec2(19.,16.); vec2 i=floor(p),f=p-i,c=vec2(0.); float a=9.,b=9.; for(int y=-1;y<2;y++)for(int x=-1;x<2;x++){ vec2 g=vec2(x,y),q=g+.2+.6*h2(i+g+6.)-f; float d=dot(q,q); if(d<a){ b=a; a=d; c=q; } else b=min(b,d); } a=sqrt(a); b=sqrt(b); float w=a*3.4+atan(c.y,c.x)/6.2832, k=fract(w)*2.-1.; in_=(.35+.65*smoothstep(0.,.20,b-a))*(.72+.28*sqrt(max(0.,1.-k*k))); return 8.*(1.-a*a)*smoothstep(-.1,.3,b-a)+1.5*sqrt(max(0.,1.-k*k)); }
/* rubble: x height, y the gap between */
vec2 rubble(vec2 p, float s){ p/=s; vec2 i=floor(p),f=p-i; float a=9.,b=9.; for(int y=-1;y<2;y++)for(int x=-1;x<2;x++){ vec2 g=vec2(x,y),q=g+.1+.8*h2(i+g+2.)-f; float d=dot(q,q); if(d<a){ b=a; a=d; } else b=min(b,d); } a=sqrt(a); b=sqrt(b); return vec2(1.-a*a,smoothstep(.02,.24,b-a)); }
/* the icing on top and the tongues that hang from it: < 0 inside */
float icing(vec2 p){ float y=p.y-${F.air}., d=y-${LOOK.icing.deep}.-3.*sin(p.x*.031)-2.*sin(p.x*.083); float w=38., k=floor(p.x/w); for(int i=-1;i<2;i++){ float j=k+float(i), r=h1(vec2(j,5.)), c=(j+.5+(h1(vec2(j,8.))-.5)*.5)*w, R=8.+7.*h1(vec2(j,2.)), L=${LOOK.icing.deep}.+r*r*${LOOK.icing.drip}.+2.; vec2 q=vec2(p.x-c,max(y-L,0.)); float e=length(q)-R, m=clamp(.5+.5*(d-e)/9.,0.,1.); d=mix(d,e,m)-9.*m*(1.-m); } return d; }
struct M { float h; vec3 c; float gloss; float ao; float s; vec3 b; };
/* what the inside is there (0 plain cake, 1 biscuit, 2 fondant, 3 cracked fondant, 4 mousse, 5 dough, 6 jam, 7 toffee): the kind most of the cells round a point are of, so the borders come out round. sure: 0 on the border .. 1 */
int kindAt(vec2 p, out float sure){ p+=(vec2(n2(p/12.+70.),n2(p/12.+90.))-.5)*5.; vec2 u=p/6.-.5; ivec2 o=ivec2(floor(u+.5)); float w[8]; for(int i=0;i<8;i++) w[i]=0.; float t=0.; for(int y=-2;y<3;y++)for(int x=-2;x<3;x++){ ivec2 c=o+ivec2(x,y); vec2 d=vec2(c)-u; float g=exp(-dot(d,d)*.85); w[clamp(int(texelFetch(uD,clamp(c,ivec2(0),ivec2(199,149)),0).r*255.+.5),0,7)]+=g; t+=g; } int k=0; float a=0.,b=0.; for(int i=0;i<8;i++){ if(w[i]>a){ b=a; a=w[i]; k=i; } else b=max(b,w[i]); } sure=(a-b)/t; return k; }
int layerAt(float b, float x){ int k=int(b); return uChecks>.5&&mod(floor(x/120.),2.)>.5?k^1:k; }
float bandOf(vec2 p, out vec3 e, out float gap){ e=edges(p.x)+(n2(p/11.)-.5)*3.2+(n2(vec2(p.x/37.,4.))-.5)*7.; vec3 d=abs(p.y-e); gap=min(d.x,min(d.y,d.z)); return dot(step(e,vec3(p.y)),vec3(1.)); }
/* what stands at a point: how high the clay is, and (want) its colour */
M at(vec2 p){
  M m; float sure; int kd=kindAt(p,sure); vec2 q=p+(vec2(n2(p/10.),n2(p/10.+31.))-.5)*4.600+(vec2(n2(p/4.),n2(p/4.+11.))-.5)*.700; vec4 s=cub(uS,q); m.s=s.r; float share=s.g/max(s.r,.02), cr=s.a/max(s.r,.02); vec3 e; float gap, b=bandOf(p,e,gap); int k=layerAt(b,p.x); if(uChecks>.5) gap=min(gap,abs(mod(p.x+60.,120.)-60.));
  float x=clamp((s.r-.40)/.57,0.,1.), lip=11.*sqrt(1.-(1.-x)*(1.-x)), tough=b/3.;
  vec2 po=pores(p,11.,mix(.62,.18,tough))+pores(p+40.,5.200,mix(.75,.30,tough))*.6; vec3 c=uBand[k]; float marks=dents(p/54.+b*3.)*4.200+dents(p/21.+7.)*1.8;
  float h=marks-po.x*3.8*(1.-.5*tough)+n2(p/3.4)*(.75-.5*tough)+n2(p/8.)*(1.3-.6*tough); c*=(1.-.34*min(po.y,1.))*(.90+.20*n2(p/34.)); c=mix(c,c*c*1.500+c*.1,.25*n2(p/90.+3.)); m.gloss=.04+.10*tough; m.ao=1.; m.b=uBand[k];
  if(uFlecks>0.){ vec2 g=p/19.; g.x+=h1(vec2(floor(g.y),3.))*7.+sin(p.y*.05)*.6; g.y+=sin(p.x*.043)*.45; vec2 i=floor(g); if(h1(i+4.)<uFlecks){ vec2 w=(g-i-.25-.5*h2(i+6.))*19.*vec2(1.,1.4); float d=length(w)-2.2-3.2*h1(i+2.), on=smoothstep(.6,-.6,d); c=mix(c*(1.-.35*smoothstep(2.5,0.,d)),uFleck,on); h+=on*2.2; m.gloss=mix(m.gloss,.5,on); } }
  float cream=kd==0?smoothstep(5.4,3.8,gap+n2(p/5.)*1.500)*smoothstep(.0,.3,sure):0.; h=mix(h,marks*.4+4.2-gap*gap*.12+n2(p/4.)*.6,cream); c=mix(c,uIcing*.93,cream); m.gloss=mix(m.gloss,.35,cream); m.ao*=1.-.35*smoothstep(10.,5.,gap)*(1.-cream);
  if(kd>0){ vec3 K=uKind[kd]; float H2=marks*.5, gl=.1, ed=smoothstep(.0,.55,sure); vec3 kc=K;
    if(kd==1){ vec2 g=(p+vec2(0.,2.))/11., z=fract(g)-.5; float d=length(z)*11.-1.7; H2+=4.+n2(p/2.5)*.8-2.6*smoothstep(1.2,-.4,d); kc=mix(K*(.86+.28*n2(p/24.)),K*K*.45,smoothstep(1.,-.3,d)); kc*=.9+.18*n2(p/2.); gl=.22; }
    else if(kd==2){ H2+=7.; kc=K*(.95+.1*n2(p/30.)); gl=.95; }
    else if(kd==3){ vec2 u=rubble(p,13.); H2+=1.+u.x*5.; kc=K*(.30+.70*u.y); gl=.7; }
    else if(kd==4){ vec2 o=pores(p,13.,.85)+pores(p+9.,6.,.9)*.6; H2+=1.5-o.x*4.5; kc=K*(1.-.20*min(o.y,1.)); gl=.25; }
    else if(kd==5){ float l=n2(p/19.)+.5*n2(p/9.+4.); H2+=2.+l*7.; kc=K*(.82+.22*l); vec2 i=floor(p/8.); if(h1(i+3.)<.14) kc=mix(kc,K*K*.35,smoothstep(1.9,1.,length(fract(p/8.)*8.-4.))); gl=.12; }
    else if(kd==6){ float l=n2(p/26.+2.)+.4*n2(p/12.); H2=3.+l*5.; kc=K*(.65+.5*l); vec2 i=floor(p/15.); if(h1(i+8.)<.5){ vec2 w=(fract(p/15.)-.3-.4*h2(i))*15.; kc=mix(kc,K*.22,smoothstep(1.9,1.1,length(w*vec2(1.5,1.)))); } gl=1.3; }
    else { float l=n2(vec2(p.x/40.,p.y/9.)); H2+=3.+l*4.; kc=K*(.7+.5*l); gl=1.1; }
    h=mix(h*.5,H2,ed); c=mix(K*K*.5,kc,ed); m.gloss=gl; m.ao=.60+.40*ed; m.b=K; }
  float ic=icing(p), iw=smoothstep(.6,-.6,ic); if(ic<9.){ float y=clamp(-ic/9.,0.,1.); h=mix(h,7.+6.*sqrt(1.-(1.-y)*(1.-y))+dents(p/26.)*2.,iw); m.ao*=1.-.55*(1.-iw)*smoothstep(9.,0.,ic); vec3 ice=uIcing; m.gloss=mix(m.gloss,.55,iw);
    vec2 g=p/15., i=floor(g); vec2 r=h2(i+3.); float a=r.x*6.3; vec2 w=(g-i-.5)*15.-(r-.5)*5.; w=mat2(cos(a),-sin(a),sin(a),cos(a))*w; float d=uTop>2.5?max(abs(w.x)*.8+abs(w.y)*.5,abs(w.y))-2.8-r.y*1.5:uTop>1.5?length(w)-3.3:length(vec2(max(abs(w.x)-3.,0.),w.y))-1.5; if(ic<-3.&&uTop!=1.&&h1(i+9.)<.62){ float on=smoothstep(.4,-.4,d); vec3 col=r.y<.25?vec3(.87,.03,.21):r.y<.5?vec3(.02,.36,.38):r.y<.75?vec3(.95,.52,.03):vec3(.33,.10,.55); if(uTop>2.5) col=mix(vec3(.62,.34,.12),vec3(.22,.09,.04),r.y); else if(uTop>1.5) col=r.y<.5?vec3(.95,.62,.16):vec3(.78,.80,.88); ice=mix(ice*(1.-.35*smoothstep(1.8,0.,d)),col,on); h+=on*iw*2.*sqrt(max(0.,-d/1.5)); } c=mix(c,ice,iw); }

  if(share>.02||cr>.02){ vec4 t=cub(uC,q); vec3 pc=t.rgb/max(t.a,.02); float w=smoothstep(.40,.60,share), in_, H=coils(p,in_); float rim=1.-abs(share-.5)*2.; h=mix(h,H+2.5,w); c=mix(c,mix(pc*pc*.75,pc*.88,in_),w); m.gloss=mix(m.gloss,1.,w); m.ao*=1.-.55*rim*rim;
    float v=smoothstep(.35,.6,cr); if(v>0.){ vec2 u=rubble(p,9.5); h=mix(h,u.x*6.,v); c=mix(c,pc*(.25+.75*u.y)*(.8+.4*h1(floor(p/9.5))),v); m.gloss=mix(m.gloss,.8,v); m.ao*=mix(1.,.5+.5*u.y,v); } }
  m.h=h+lip; m.c=c; return m; }
/* the hollow behind: the same cake further back, scooped with a mouth */
float back(vec2 p, float wide){ float bite=dents(p/17.)*4.500+dents(p/9.+13.)*1.5; return bite+wide*26.+n2(p/3.)*.8; }
void main(){
  float e=.9; vec2 p=f; M m=at(p), mx=at(p+vec2(e,0.)), my=at(p+vec2(0.,e)); float wide=cub(uW,p).r;
  float gr=max(length(vec2(mx.s-m.s,my.s-m.s))/e,.012), d=(m.s-.5)/gr, on=smoothstep(-.7,.7,d*uPx);      // d: roughly how many units inside the clay
  vec3 n=normalize(vec3(-(mx.h-m.h)/e,-(my.h-m.h)/e,1.)); float open=step(p.y,${F.air}.);
  vec3 solid=lit(m.c,n,m.ao*(.62+.38*smoothstep(.5,.85,m.s)),m.gloss,1.);
  vec2 out_=-vec2(mx.s-m.s,my.s-m.s)/e/gr; float rim=smoothstep(11.,1.,d)*dot(out_,vec2(-.64,-.77)); solid*=1.+rim*(rim>0.?.75:.50); solid+=m.b*max(rim,0.)*.35;      // the lip: lit where it looks at the light, dark where it looks away
  vec3 far=vec3(0.); float fa=0.; if(on<.999){ vec3 E; float gap,b=bandOf(p+vec2(4.,7.),E,gap); float h=back(p,wide), hx=back(p+vec2(e,0.),cub(uW,p+vec2(e,0.)).r), hy=back(p+vec2(0.,e),cub(uW,p+vec2(0.,e)).r); vec3 q=normalize(vec3(-(hx-h)/e,-(hy-h)/e,1.)); float sh=0.; for(int i=1;i<7;i++){ float l=float(i)*3.9-3.2; float s=cub(uS,p+vec2(-.62,-.78)*l).r*step(${F.air}.-2.,p.y-.78*l); sh=max(sh,smoothstep(.28,.52,s)*(1.15-float(i)*.14)); }
    float su; int kb=kindAt(p+vec2(3.,5.),su); vec3 c=kb==0||kb>5?uBand[layerAt(b,p.x+4.)]:uKind[kb]*.8; c=mix(c*c*.22+c*.085,vec3(.060,.016,.046),.36); far=lit(c,q,.45+.55*smoothstep(.75,.15,wide),.05,1.-.92*clamp(sh,0.,1.))*(1.-.32*clamp(sh,0.,1.)); fa=smoothstep(${F.air}.+1.,${F.air}.+5.,p.y+(n2(p/9.)-.5)*5.); }
  vec4 c=vec4(dev(far),1.)*fa; c=mix(c,vec4(dev(solid),1.),on); o=c; }`;

export function createCake(gl, H) {
  const float = !!(gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float')), FMT = float ? gl.RGBA16F : gl.RGBA8, blur = H.program('blur', BLUR_FS, FULL_VS), shade = H.program('cake', CAKE_FS, TILE_VS);
  const A = new Uint8Array(N * 4), B = new Uint8Array(N * 4), D = new Uint8Array(N * 4), kinds = new Float32Array(24), fleck = [0, 0, 0], KIND = { [MAT.BISCUIT]: 1, [MAT.FONDANT]: 2, [MAT.BITTEN]: 3, [MAT.MOUSSE]: 4, [MAT.DOUGH]: 5, [MAT.GOO]: 6, [MAT.TOFFEE]: 7 }, kindTex = H.tex(NX, NY, gl.RGBA8), raw = [H.tex(NX, NY, gl.RGBA8), H.tex(NX, NY, gl.RGBA8)], pair = () => { const t = [H.tex(NX, NY, FMT), H.tex(NX, NY, FMT)], f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); t.forEach((x, i) => gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, x, 0)); gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]); return { t, f }; };
  const mid = pair(), soft = pair(), wide = pair(), edge = H.tex(NX, 1, gl.RGBA32F, { filter: gl.NEAREST }), E = new Float32Array(NX * 4), mark = new Uint8Array(TX * TY), list = new Float32Array(TX * TY * 2), band = new Float32Array(12), icing = [1, 1, 1];
  const vao = gl.createVertexArray(), buf = gl.createBuffer(); gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, list.byteLength, gl.DYNAMIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); gl.vertexAttribDivisor(0, 1); gl.bindVertexArray(null);
  let px = 0, w = 0, h = 0, fb = null, all = true, left = false, y0 = NY, y1 = -1, flavour = -1, look = [0, 0, 0]; const api = { tex: null, mask: soft.t[0], BOX, cells: 0, tiles: 0 };
  /** the numbers of one cell. A sweet and a nugget are pictures of their own that lie in a hollow of their size: not filled here */
  function cell(g, i) {
    const m = g.mat[i], q = i * 4, k = m === MAT.POOP || m === MAT.CRUMB || m === MAT.NUGGET; A[q] = m && m !== MAT.NUGGET && m !== MAT.SWEET ? 255 : 0; A[q + 1] = m === MAT.POOP ? 255 : 0; A[q + 2] = m === MAT.NUGGET || m === MAT.SWEET ? 255 : 0; A[q + 3] = m === MAT.CRUMB ? 255 : 0;
    if (k) { const c = colorOf(g.tint[i]); B[q] = lin(c[0]) * 255; B[q + 1] = lin(c[1]) * 255; B[q + 2] = lin(c[2]) * 255; B[q + 3] = 255; } else B[q] = B[q + 1] = B[q + 2] = B[q + 3] = 0;
    D[q] = KIND[m] || (m >= 1 && m <= 4 ? 0 : KIND[g.base[i]] || 0);
    const x = i % NX, y = (i / NX) | 0; if (y < y0) y0 = y; if (y > y1) y1 = y; if (all) return; const X = (x + 0.5) * F.cell - BOX[0], Y = (y + 0.5) * F.cell - BOX[1], a = Math.max(0, Math.floor((X - REACH) / T)), b = Math.min(TX - 1, Math.floor((X + REACH) / T)), c = Math.max(0, Math.floor((Y - REACH) / T)), d = Math.min(TY - 1, Math.floor((Y + REACH) / T)); for (let j = c; j <= d; j++) for (let n = a; n <= b; n++) mark[j * TX + n] = 1;
  }
  const upload = (t, d) => { gl.bindTexture(gl.TEXTURE_2D, t); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, y0, NX, y1 - y0 + 1, gl.RGBA, gl.UNSIGNED_BYTE, d, y0 * NX * 4); };
  const pass = (from, to, x, y, k) => { gl.bindFramebuffer(gl.FRAMEBUFFER, to.f); blur.use().tex('uA', from[0]).tex('uB', from[1]).f2('uD', x, y).f1('uWide', k); gl.drawArrays(gl.TRIANGLES, 0, 3); };
  return Object.assign(api, {
    /** the picture's own size: px to a field unit */
    size(k) { k = Math.min(k, 1.9); if (Math.abs(k - px) < 1e-4 && api.tex) return; px = k; if (api.tex) { gl.deleteTexture(api.tex); gl.deleteFramebuffer(fb); } w = Math.round(BOX[2] * k); h = Math.round(BOX[3] * k); api.tex = H.tex(w, h, gl.RGBA8); fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, api.tex, 0); all = true; },
    /** a new cake (or a new game): its colours, and where its layers meet (the cake itself knows) */
    begin(world) {
      const g = world.grid, f = FLAVOURS[world.cake.flavour]; ['biscuit', 'biscuit', 'fondant', 'fondant', 'mousse', 'dough', 'goo', 'toffee'].forEach((n, i) => colorOf(TINT[n]).forEach((v, j) => { kinds[i * 3 + j] = lin(v); })); look = [f.checks ? 1 : 0, f.top || 0, f.flecks || 0]; for (let j = 0; j < 3; j++) fleck[j] = lin((f.fleck || [0, 0, 0])[j]); flavour = world.cake.flavour; f.bands.forEach((c, i) => { for (let j = 0; j < 3; j++) band[i * 3 + j] = lin(c[j]); }); for (let j = 0; j < 3; j++) icing[j] = lin(f.icing[j]);
      E.set(world.cake.edges);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, edge); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, NX, 1, gl.RGBA, gl.FLOAT, E); all = true; y0 = 0; y1 = NY - 1; for (let i = 0; i < g.N; i++) cell(g, i); g.take();
    },
    get flavour() { return flavour; },
    /** whatever has changed since the last picture */
    /** slow: a new cake is still on its way down; it is shaded from the bottom up, two rows of squares a picture */
    sync(world, slow) {
      const g = world.grid; if (all && slow) { mark.fill(1); all = false; left = true; } api.cells = g.take((i) => cell(g, i)); api.tiles = 0; if (!api.cells && !all && !left) return 0; gl.disable(gl.BLEND);
      if (y1 >= y0) { gl.activeTexture(gl.TEXTURE0); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4); upload(raw[0], A); upload(raw[1], B); upload(kindTex, D); y0 = NY; y1 = -1; gl.viewport(0, 0, NX, NY); pass(raw, mid, 1, 0, 0); pass(mid.t, soft, 0, 1, 0); pass(raw, mid, 1, 0, 1); pass(mid.t, wide, 0, 1, 1); }
      let n = 0; left = false; for (let j = TY; j--;) for (let i = 0; i < TX; i++) { const k = j * TX + i; if (!all && !mark[k]) continue; if (j * T >= BOX[3]) { mark[k] = 0; continue; } if (slow && n >= 2 * TX) { left = true; continue; } mark[k] = 0; list[n * 2] = i; list[n * 2 + 1] = j; n++; } all = false;
      gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.viewport(0, 0, w, h); gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, list, 0, n * 2);
      shade.use().tex('uS', soft.t[0]).tex('uC', soft.t[1]).tex('uW', wide.t[0]).tex('uE', edge).tex('uD', kindTex).f3('uFleck', ...fleck).f1('uChecks', look[0]).f1('uTop', look[1]).f1('uFlecks', look[2]).f4('uBox', ...BOX).f3('uIcing', ...icing).f1('uPx', px); gl.uniform3fv(shade.u.uBand, band); gl.uniform3fv(shade.u.uKind, kinds); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n); gl.bindVertexArray(null); api.tiles = n; return n;
    },
  });
}

