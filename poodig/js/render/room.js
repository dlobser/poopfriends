// Poop Dig: what stands still round the cake, drawn once a size: the wall and the table (in sheet units, the whole canvas), and the plate with its two sugar-stick posts (field units, moves with the camera).
// Pressed clay by the same recipe everywhere: a height for every point, its slope by differences, one light.
import { LOOK, FIELD as F } from '../core/catalog.js';
const lin = (c) => c.map((v) => Math.pow(v / 255, 2.2).toFixed(4)).join(','), R = LOOK.room;
export const NOISE = `float h1(vec2 p){ p=fract(p*vec2(.1031,.1030)); p+=dot(p,p.yx+33.33); return fract((p.x+p.y)*p.x*7.13+p.y*3.7); }
vec2 h2(vec2 p){ vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973)); q+=dot(q,q.yzx+33.33); return fract((q.xx+q.yz)*q.zy); }
float n2(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y); }
/* thumb marks: shallow round dents that overlap */
float dents(vec2 p){ vec2 i=floor(p),f=p-i; float s=0.; for(int y=-1;y<2;y++)for(int x=-1;x<2;x++){ vec2 g=vec2(x,y),r=h2(i+g),q=g+.15+.7*r-f; float d=1.-dot(q,q); if(d>0.) s-=d*d*d*(.4+.6*h1(i+g+3.)); } return s; }
vec3 lit(vec3 al, vec3 n, float ao, float gloss, float sh){ const vec3 L=vec3(${LOOK.sun.join(',')}); float nl=dot(n,L); vec3 wr=clamp((vec3(nl)+vec3(.20,.12,.10))/vec3(1.16),0.,1.)*mix(vec3(.24,.19,.22),vec3(1.),sh);
  vec3 e=vec3(2.,1.84,1.62)*wr+mix(vec3(.37,.31,.30),vec3(.48,.48,.55),.5-.5*n.y)*(.55+.45*n.z)*ao; float nh=max(dot(n,normalize(L+vec3(0,0,1))),0.);
  return al*e+vec3(2.,1.84,1.62)*sh*mix(.03*pow(nh,12.),.34*pow(nh,70.)+.08*pow(nh,14.),gloss); }
vec3 dev(vec3 c){ return pow(1.-exp(-1.35*c),vec3(.4545)); }
`;
/** the wall: broad pressed stripes like old wallpaper, a rail, and the table the plate stands on */
export const WALL_FS = `in vec2 v; uniform vec2 uView; uniform vec4 uWin; uniform float uTable; out vec4 o; ${NOISE}
float up(vec2 p, out vec3 c){ float t=uTable; if(p.y>t){ float e=clamp((p.y-t)/16.,0.,1.); c=vec3(${lin(R.table)}); return 14.*sqrt(1.-(1.-e)*(1.-e))+dents(p/vec2(74.,46.))*5.+dents(p/27.+4.)*1.7+n2(p/vec2(70.,9.))*1.1; }
  float w=92., x=p.x+(n2(p/70.)-.5)*5.-uView.x*.5+w*.5, k=floor(x/w), u=abs(fract(x/w)-.5)*w, b=clamp((w*.5-1.500-u)/8.,0.,1.); c=mix(vec3(${lin(R.wall)}),vec3(${lin(R.stripe)}),mod(k,2.));
  return 4.500*sqrt(1.-(1.-b)*(1.-b))+dents(p/62.)*5.+dents(p/24.+9.)*1.6+n2(p/6.)*.7; }
void main(){ vec2 p=v*uView; vec3 c,_; float e=1.4,h=up(p,c),a=up(p+vec2(e,0.),_)-up(p-vec2(e,0.),_),b=up(p+vec2(0.,e),_)-up(p-vec2(0.,e),_); vec3 n=normalize(vec3(-a/e*.5,-b/e*.5,1.));
  vec2 q=max(max(uWin.xy-p,p-uWin.zw),0.); float near=length(q-vec2(8.,-8.)*0.), sh=1.-.55*exp(-near/46.); float under=p.y<uTable?1.-.45*smoothstep(60.,0.,uTable-p.y):1.;
  vec2 g=p/uView-vec2(.34,.10); float glow=1.05-.55*dot(g,g); o=vec4(dev(lit(c*(.92+.16*n2(p/150.)),n,1.,0.12,1.)*sh*under*glow*.60),1.); }`;
/** the plate under the cake and the posts at its sides. uBox: the texture's corner and size in field units */
export const STAND_FS = `in vec2 v; uniform vec4 uBox; out vec4 o; ${NOISE}
float rr(vec2 p, vec2 b, float r){ vec2 q=abs(p)-b+r; return length(max(q,0.))+min(max(q.x,q.y),0.)-r; }
/* 0 nothing, 1 plate, 2 its rim, 3 a post; d: the outline */
float up(vec2 p, out vec3 c, out float d){ const float W=${F.W}.,H=${F.H}.,w=${F.wall}.,A=${F.air}.; p+=(vec2(n2(p/19.),n2(p/19.+7.))-.5)*1.600; float side=p.x<W*.5?-1.:1., x=side<0.?-p.x:p.x-W;      // x: how far outside the field
  float h=-9.; d=1e3; c=vec3(0.);
  float dp=rr(p-vec2(side<0.?-w*.5:W+w*.5,(A+H)*.5+14.),vec2(w*.5+1.,(H-A)*.5+30.),7.), u=(x-w*.5)/(w*.5+1.);
  float knob=length(p-vec2(side<0.?-w*.5+1.:W+w*.5-1.,A-26.))-12.; float s=(p.y+u*7.*side)/26.; float st=smoothstep(.02,.07,abs(fract(s)-.5)-.22);
  if(dp<0.){ d=dp; float m=clamp(-dp/8.,0.,1.); h=6.*sqrt(1.-(1.-m)*(1.-m))+1.4*sqrt(max(0.,1.-u*u))+1.200*abs(st-.5); c=mix(vec3(${lin(R.twist)}),vec3(${lin(R.post)}),st); }
  if(knob<min(dp,0.)||(knob<0.&&dp>=0.)){ d=knob; float m=clamp(-knob/12.,0.,1.); h=12.*sqrt(1.-(1.-m)*(1.-m)); c=vec3(${lin([255, 200, 70])}); }
  float pl=rr(p-vec2(W*.5,H+${F.plate}.*.5+4.),vec2(W*.5+w+30.,${F.plate}.*.5+3.),13.); if(pl<0.){ d=pl; float m=clamp(-pl/11.,0.,1.); h=9.*sqrt(1.-(1.-m)*(1.-m)); float y=p.y-H; float sc=abs(fract((p.x)/44.)-.5)*44.; float bead=length(vec2(sc-22.,y-19.))-8.; float b2=clamp(-bead/8.,0.,1.); h+=5.*sqrt(1.-(1.-b2)*(1.-b2)); c=bead<0.?vec3(${lin(R.rim)}):vec3(${lin(R.plate)}); }
  return h+dents(p/38.)*1.700+dents(p/13.+5.)*.5+n2(p/4.)*.3; }
void main(){ vec2 p=uBox.xy+v*uBox.zw; vec3 c,_; float d,D,e=.8,h=up(p,c,d),a=up(p+vec2(e,0.),_,D)-up(p-vec2(e,0.),_,D),b=up(p+vec2(0.,e),_,D)-up(p-vec2(0.,e),_,D); vec3 n=normalize(vec3(-a/e*.5,-b/e*.5,1.));
  float al=smoothstep(.5,-.5,d); float ao=1.; if(p.x>0.&&p.x<${F.W}.) ao=.55+.45*smoothstep(${F.H}.,${F.H}.+14.,p.y); o=vec4(dev(lit(c,n,ao,.55,ao)),1.)*al; }`;
