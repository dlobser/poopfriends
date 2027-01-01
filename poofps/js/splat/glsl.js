// What a splat looks like: one GLSL function, and the few numbers of it that the JavaScript side must know too (where the drips run).
// The hash is whole-number arithmetic, so both sides get exactly the same answer.
//   uv: 0..1 over the splat's square, v up. Drips (kind 1) run on below it: v goes down to DRIP_LOW. A print (kind 3) walks towards +v.
//   kind 0 splat, 1 the same splat with drips, 2 pool, 3 print. For a print `grow` is not a time but how much is left on the sole, 1..0.
//   seed: the whole part is the shape; the fraction is the square's size / 512, so that no drip gets thinner than a texel. Pass it on as it is.
// Every splat is turned and shaped by its seed in here, the squares themselves lie straight: so its pixels line up with the texture under it.
export const DRIP_LOW = -1.3;
const TOP = 0.42;      // where drips start, hidden in the body

/** the shader's spH, to the bit */
export function splatHash(s, i) {
  let h = Math.imul(s + 1, 1597334677) ^ Math.imul(i + 1, 3812015801); h ^= h >>> 15; h = Math.imul(h, 2246822519); h ^= h >>> 13; h = Math.imul(h, 3266489917); h ^= h >>> 16;
  return (h >>> 8) / 16777216;
}
export const dripCount = (seed) => 2 + Math.floor(splatHash(seed, 90) * 3.999);
/** drip i of a seed into out: u (its column), w (half its width), end (the v it stops at) */
export function drip(seed, i, out) {
  const n = dripCount(seed), h = splatHash(seed, 92 + i * 3), k = splatHash(seed, 93 + i * 3);
  out.u = 0.5 + ((i + 0.15 + 0.7 * splatHash(seed, 91 + i * 3)) / n - 0.5) * 0.4; out.w = 0.026 + 0.034 * h * h; out.end = Math.max(DRIP_LOW + 0.1, TOP - 0.35 - 1.3 * k * Math.sqrt(k)); return out;
}
/** how much of a drip's way is done after x = age / grow, and the other way round */
export const dripAt = (x) => (x >= 1 ? 1 : 1 - (1 - x) * (1 - x));
export const dripWhen = (part) => 1 - Math.sqrt(Math.max(0, 1 - part));
export const dripTop = TOP;

export const SPLAT_GLSL = `
float spH(int s,int i){ uint h=(uint(s+1)*1597334677u)^(uint(i+1)*3812015801u); h^=h>>15; h*=2246822519u; h^=h>>13; h*=3266489917u; h^=h>>16; return float(h>>8)/16777216.; }
float spN(vec2 p,int s){ vec2 b=floor(p),f=p-b; f=f*f*(3.-2.*f); int x=int(b.x)+64,y=(int(b.y)+64)*131+s*7; return mix(mix(spH(x,y),spH(x+1,y),f.x),mix(spH(x,y+131),spH(x+1,y+131),f.x),f.y); }
/* a lump of radius r at c, run together with its neighbours: f.x how thick, f.yz which way it gets thicker */
void spB(inout vec3 f,vec2 p,vec2 c,float r){ vec2 d=p-c; float k=1./(3.61*r*r),q=1.-dot(d,d)*k; if(q>0.){ f.x+=q*q; f.yz-=4.*q*k*d; } }
/* the middle of the texel, for whoever has no better way to find it */
vec2 splatPixel(vec2 uv,float size){ return (floor(uv*size+1e-3)+.5)/size; }
vec4 splatColor(vec2 uv,float seed,float kind,float age,float grow,vec3 tint){
  const float T=.52; int s=int(floor(seed+1e-3)),K=int(kind+.5); age=max(age,0.); float spPx=fract(seed+1e-3)>.01?1./(512.*fract(seed)):.01;
  float wet=1.-smoothstep(2.,7.,age),x=clamp(age/max(grow,.01),0.,1.),ez=1.-(1.-x)*(1.-x); vec2 L=vec2(-.6,.8);
  vec3 lite=min(tint*1.34+.05,1.),dark=tint*.66,rim=tint*.47,spec=mix(tint,vec3(1.,.97,.9),.72);
  if(K==3){ /* Kengo's bare foot: a round sole and four spread toes */
    vec2 p=uv-.5; float worn=clamp(1.-grow,0.,1.); vec3 f=vec3(0.);
    spB(f,p,vec2(0.,-.24),.115); spB(f,p,vec2(0.,-.08),.15);
    for(int i=0;i<4;i++){ float a=(float(i)-1.5)*.52; spB(f,p,vec2(sin(a)*.39,cos(a)*.39-.07),.068); spB(f,p,vec2(sin(a)*.27,cos(a)*.27-.07),.045); }
    if(f.x<T+worn*.25||spN(uv*11.,s)<worn*.72) return vec4(0.);
    return vec4(f.x<T+.3?dark:tint,1.);
  }
  vec2 p=(uv-.5)/mix(.5,1.,clamp(age/.1,0.,1.)); vec3 f=vec3(0.); float turn=spH(s,1)*6.2832;
  if(K==2){ float g=mix(.8,1.06,ez);
    spB(f,p,vec2(0.),.235*g);
    for(int i=0;i<6;i++){ float a=turn+(float(i)+.7*spH(s,10+i*3))*1.0472,d=(.12+.13*spH(s,11+i*3))*g; spB(f,p,vec2(cos(a),sin(a))*d,(.08+.07*spH(s,12+i*3))*g); }
    for(int i=0;i<4;i++){ float a=turn+(float(i)+spH(s,40+i*3))*1.5708,d=.36+.09*spH(s,41+i*3); spB(f,p,vec2(cos(a),sin(a))*d,.018+.03*spH(s,42+i*3)); }
  } else {
    spB(f,p,vec2(0.),.16+.05*spH(s,2));
    for(int i=0;i<7;i++){ float a=turn+(float(i)+.8*spH(s,10+i*3))*.8976,h=spH(s,11+i*3),d=.13+.17*h; vec2 c=vec2(cos(a),sin(a)); float r=(.05+.065*spH(s,12+i*3));
      spB(f,p,c*d,r); if(h>.45) spB(f,p,c*(d+r*1.1),r*.62); }
    /* what flew off: dots, and the nearer ones pulled long */
    for(int i=0;i<8;i++){ float a=turn+(float(i)+spH(s,40+i*3))*.7854,d=.35+.12*spH(s,41+i*3); vec2 c=vec2(cos(a),sin(a)),q=vec2(dot(p,c)-d,dot(p,vec2(-c.y,c.x))); q.x*=mix(1.,.5,step(.5,spH(s,70+i))); spB(f,q,vec2(0.),.014+.03*spH(s,42+i*3)*spH(s,42+i*3)); }
  }
  float n=spN(uv*8.,s),t=f.x-T-(n-.5)*.3*step(f.x,1.4); vec3 c; bool hit=t>0.;
  if(hit){
    float lit=dot(-f.yz/max(length(f.yz),1e-4),L); c=tint; float steep=1.-smoothstep(.9,K==2?1.5:2.1,t);
    if(t<.13) c=lit>.5?dark:rim; else if(lit*steep>.38) c=lite; else if(lit*steep<-.34) c=dark;
    else { float m=spN(uv*6.+9.,s+3); if(m>.7) c=lite; else if(m<.27) c=dark; }
    /* the wet light: a bright edge on the lit side and a glint in the middle, gone as it dries */
    if(wet>0.&&t>.2){ if(lit>mix(1.02,.8,wet)&&t<mix(.3,.85,wet)) c=spec; vec2 g=p-vec2(-.07,.09)-(vec2(spH(s,5),spH(s,6))-.5)*.08; if(dot(g*vec2(1.,1.7),g*vec2(1.,1.7))<.0016*wet) c=spec; }
    /* sweetcorn, now and then */
    if(spH(s,7)>.6){ vec2 g=p-(vec2(spH(s,8),spH(s,9))-.5)*.26; float d=dot(g*vec2(1.,1.4),g*vec2(1.,1.4)); if(d<.0017) c=g.y-g.x>.012?vec3(1.,.9,.5):vec3(.93,.71,.2); else if(d<.0032) c=dark; }
  }
  if(K==1){ int m=2+int(spH(s,90)*3.999);
    for(int i=0;i<m;i++){ float h=spH(s,92+i*3),k=spH(s,93+i*3),u=.5+((float(i)+.15+.7*spH(s,91+i*3))/float(m)-.5)*.4,w=.026+.034*h*h,end=max(${(DRIP_LOW + 0.1).toFixed(3)},${TOP}-.35-1.3*k*sqrt(k));
      float y=mix(${TOP},end,ez); if(uv.y>${TOP}) continue; u+=(spN(vec2(uv.y*5.,float(i)*9.),s+5)-.5)*.03*smoothstep(${TOP},.1,uv.y);
      float q=uv.x-u,b=w*1.5,far=uv.y-y,ww=w*(1.+1.3*smoothstep(.05,${TOP},uv.y)-.22*smoothstep(0.,.3,far)*(1.-smoothstep(.0,.2,uv.y))); ww=max(ww*sqrt(clamp((${TOP}-uv.y)/.05,0.,1.)),.52*spPx); b=max(b,1.05*spPx);
      bool bead=dot(vec2(q,far),vec2(q,far))<b*b,run=far>0.&&abs(q)<ww; if(!(bead||run)||(hit&&t>.16)) continue;
      float e=q/(bead?b:ww); c=e>.42?rim:e<-.3?lite:tint; if(bead){ if(far<-b*.45) c=rim; else if(wet>0.&&e<.1&&e>-.6&&far>0.) c=spec; } else if(hit) c=tint; hit=true; }
  }
  return hit?vec4(c,1.):vec4(0.);
}
`;
