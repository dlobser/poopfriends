// The shaft's scenery: back walls, side slides, walls, pins, and what is painted beside the shaft on a wide screen. All of it is modelled as a height, lit once, and kept as pictures (tiles):
// a frame only lays down the one or two that are in view. A level says which rooms it goes through (floors: from what height, and which look); there are thirteen looks, each of its own stuff.
// A tile's alpha says what belongs to the front (walls, pins): it is laid down twice, whole, and once more only the front, with whatever slides behind the walls in between.
import { H as TALL, XL, XR, FLOOR, DECK, topOf } from '../shaft/layout.js';
import { NOISE, LIGHT, VIG } from './shaders.js';

const TOP = -200, ROW = 900, ROWS = Math.ceil((TALL + 140 - TOP) / ROW), COLS = [{ x: -10, w: 920, k: 1 }, { x: -650, w: 640, k: 0.5 }, { x: 910, w: 640, k: 0.5 }, { x: -1290, w: 640, k: 0.5 }, { x: 1550, w: 640, k: 0.5 }], PAD = 72;
const lookAt = (F, y) => { let i = 0; while (i < F.length - 1 && y >= F[i + 1].y) i++; return F[i].look; };
/* the looks: 0 white tiles, 1 teal bricks, 2 scales, 3 planks, 4 tank plates, 5 red bricks, 6 riveted plates, 7 mossy concrete, 8 cobbles, 9 earth with roots, 10 yellow mosaic, 11 corrugated iron, 12 sewer blocks */
/* what a thing is made of: see `stuff` in the shader */
const M = { china: 0, birch: 1, steel: 2, copper: 3, stone: 4, sponge: 5, cushion: 6, coil: 7, enamel: 8, side: 9, brass: 10, knob: 11, rivet: 12, pebble: 13 };
const WALL = [M.enamel, M.china, M.birch, M.copper, M.steel, M.brass, M.copper, M.stone, M.china, M.birch, M.enamel, M.china, M.brass], PIN = [M.knob, M.knob, M.brass, M.brass, M.rivet, M.brass, M.rivet, M.pebble, M.pebble, M.pebble, M.knob, M.rivet, M.pebble], PIPE = [M.china, M.china, M.steel, M.copper, M.steel, M.copper, M.brass, M.stone, M.stone, M.copper, M.china, M.steel, M.stone];
const LOOK = { gold: 6, bone: 8 };
/* round windows in the back walls, into the dark of the house: [x, y, r] */
const WINDOWS = [[704, 210, 70]];      // none on the tables: a round dark thing there is a way out

function prims(L) {
  const F = L.floors;
  const P = [], add = (kind, a, b, r, m, s = 0) => P.push({ kind, a, b, r, m, s, y0: Math.min(a[1], b[1]) - r - 90, y1: Math.max(a[1], b[1]) + r + 90, x0: Math.min(a[0], b[0]) - r - 90, x1: Math.max(a[0], b[0]) + r + 90 });
  for (const [x, y, r] of WINDOWS) add(3, [x, y], [x, y], r, 0);
  // beside the shaft: big pipes and windows
  for (let i = 0; i < F.length; i++) { const y0 = i ? F[i].y : TOP - 200, y1 = i < F.length - 1 ? F[i + 1].y : TALL + 300, m = PIPE[F[i].look], mid = (y0 + y1) / 2; add(5, [-96, y0], [-96, y1], 26, m); add(5, [1130, y0], [1130, y1], 30, m); add(5, [-520, y0 + 160], [-96, y0 + 160], 20, m); add(5, [1130, y1 - 170], [1540, y1 - 170], 22, m); add(5, [-520, y0 + 160], [-520, y1], 34, m); add(5, [-1290, y0 + 420], [-520, y0 + 420], 24, m); add(5, [-930, y0], [-930, y1], 40, m); add(5, [1540, y0 + 300], [2190, y0 + 300], 24, m); add(5, [1740, y0], [1740, y1], 40, m); if (y1 > y0) { add(3, [-1130, mid], [-1130, mid], 90, 0); add(3, [1950, mid], [1950, mid], 100, 0); } add(3, [-310, mid + 60], [-310, mid + 60], 112, 0); add(3, [1340, mid - 60], [1340, mid - 60], 122, 0); }
  for (let n = 0; n < 4; n++) add(7, [XL, topOf(n) + FLOOR + (DECK - FLOOR) / 2], [XR, topOf(n) + FLOOR + (DECK - FLOOR) / 2], (DECK - FLOOR) / 2, 0);      // the thick floors between the tables, with the pipes in them
  for (const kind of ['bottom', 'chute']) for (const r of L.exits) if (r.kind === kind) { let s = 0; for (let i = 1; i < r.path.length; i++) { const a = r.path[i - 1], b = r.path[i]; add(2, a, b, kind === 'chute' ? 12 : 27, kind === 'chute' ? LOOK.gold : LOOK.bone, s); s += Math.hypot(b[0] - a[0], b[1] - a[1]); } }
  for (const w of L.walls) if (w.kind !== 'belt') { let s = 0; for (let i = 1; i < w.p.length; i++) { const a = w.p[i - 1], b = w.p[i], q = lookAt(F, Math.min(TALL, (Math.max(a[1], TOP) + b[1]) / 2)); add(w.kind === 'side' ? 6 : 0, a, b, w.t / 2, w.kind === 'side' ? M.side : w.kind === 'soft' ? (q === 2 ? M.cushion : M.sponge) : w.kind === 'spring' ? M.coil : w.kind === 'ledge' ? M.enamel : w.kind === 'floor' ? M.stone : w.kind === 'post' ? M.china : WALL[q], s); s += Math.hypot(b[0] - a[0], b[1] - a[1]); } }
  for (const [x, y, r, o] of L.pins) add(1, [x, y], [x, y], r, o ? (o.gold ? M.brass : M.knob) : PIN[lookAt(F, y)]);
  return P;
}

/** first pass: the model. o0: height (-80 .. 80) in 16 bits, how metallic, how much this is the front. o1: colour, gloss */
const MODEL_FS = `${NOISE}
uniform sampler2D uP; uniform int uN; uniform vec2 uO; uniform float uS; uniform float uB[10],uL[10]; layout(location=0) out vec4 o0; layout(location=1) out vec4 o1;
float bev(float d,float w){ d=1.-clamp(d/w,0.,1.); return sqrt(1.-d*d); }
float corner(vec2 e,float r){ return e.x<r&&e.y<r?r-length(r-e):min(e.x,e.y); }
/* one course after another of little slabs, each pressed on by hand. -> height, and its colour */
float slabs(vec2 p,vec2 z,float st,float gap,float r,float sd,out float k,out float d){ float j=floor(p.y/z.y); p.x+=st*z.x*mod(j,2.); vec2 n=vec2(floor(p.x/z.x),j),f=(fract(p/z)-.5)*z; k=h12(n+sd); vec2 t=h22(n+sd+4.)-.5; f+=t*2.; d=corner(z*.5-gap*.5-abs(f),r)+(vn(p*.11)-.5)*1.6; return d>0.?-2.+7.*bev(d,8.)+dot(f,t)*.05:-3.; }
float rivet(vec2 p,vec2 z,float in_,float r){ vec2 f=abs((fract(p/z)-.5)*z)-(z*.5-in_); float d=length(f); return bev(r-d,r)*step(d,r); }
void room(int i,vec2 p,out float h,out vec3 c,out float g,out float me){
  float k,d,n=fbm(p*.012+float(i)*7.),f=vn(p*.35); me=0.;
  if(i==0){ h=slabs(p,vec2(78.),0.,6.,9.,1.,k,d); c=mix(vec3(.80,.85,.83),vec3(.71,.79,.79),fract(k*7.)); if(k>.91)c=vec3(.42,.73,.64); else if(k<.06)c=vec3(.44,.66,.80); g=.86; c=mix(vec3(.45,.55,.56),c,smoothstep(0.,2.,d)); if(d<1.)g=.1; }
  else if(i==1){ h=slabs(p,vec2(104.,52.),.5,6.,10.,2.,k,d); c=mix(vec3(.17,.46,.49),vec3(.25,.57,.56),fract(k*7.)); if(k>.93)c=vec3(.60,.52,.76); else if(k<.05)c=vec3(.74,.82,.78); g=.86; c=mix(vec3(.10,.26,.30),c,smoothstep(0.,2.,d)); if(d<1.)g=.1; }
  else if(i==2){ const float W=92.; h=-8.; c=vec3(.30,.42,.54); g=.3; for(int q=0;q<3;q++){ float j=floor(p.y/(W*.5))-1.+float(q)-1.; float x=p.x+W*.5*mod(j,2.),a=floor(x/W); vec2 e=vec2((a+.5)*W-x,(j+1.)*W*.5-p.y); float l=W*.55-length(e); if(l>0.){ float s=h12(vec2(a,j)+3.); h=1.+6.*bev(l,9.)+e.y*.07; c=mix(vec3(.44,.60,.73),vec3(.55,.69,.79),s); if(s>.94)c=vec3(.52,.77,.68); else if(s<.05)c=vec3(.86,.82,.70); c*=.72+.28*smoothstep(0.,4.,l); g=.42; break; } } }
  else if(i==3){ float j=floor(p.y/54.),y=(fract(p.y/54.)-.5)*54.,s=h12(vec2(j,3.)); d=22.-abs(y+(vn(vec2(p.x*.012,j*5.))-.5)*5.); float gr=vn(vec2(p.x*.018+j*9.,p.y*.55)); h=d>0.?1.+6.*bev(d,6.)+gr*1.6:-22.; c=mix(vec3(.42,.27,.20),vec3(.54,.37,.26),s*.6+gr*.4); if(d<=0.)c=vec3(.13,.08,.10); g=.16;
    vec2 q=vec2(mod(p.x+s*150.,230.)-115.,y); float nl=6.-length(q); if(nl>0.){ h+=3.*bev(nl,5.); c=vec3(.55,.50,.50); g=.7; me=1.; }
    float pl=fbm(p*.0062+31.)-.53+.05*(vn(p*.07)-.5); if(pl>0.){ h=mix(h,13.+3.*n,smoothstep(0.,.018,pl)); c=mix(vec3(.80,.73,.62),vec3(.70,.60,.50),smoothstep(.02,.0,pl))*(.93+.12*n); g=.08; me=0.; } }
  else if(i==4){ vec2 z=vec2(212.,164.); float j=floor(p.y/z.y); vec2 q=p+vec2(z.x*.5*mod(j,2.),0.); k=h12(floor(q/z)+9.); vec2 e=z*.5-abs((fract(q/z)-.5)*z); d=corner(e-2.,12.); h=5.*bev(d,7.)+(vn(vec2(p.x*.5,p.y*.02))-.5)*1.2; c=mix(vec3(.27,.42,.43),vec3(.35,.50,.49),k)*(.90+.2*vn(vec2(p.x*.4,p.y*.01))); if(d<0.)c*=.35; float v=rivet(q,z,20.,8.); h+=5.*v; c=mix(c,vec3(.60,.70,.68),step(.01,v)*.7); g=.56; me=.6; float gz=smoothstep(.60,.66,vn(vec2(p.x*.05,p.y*.006)+20.)); c=mix(c,vec3(.42,.48,.28),gz*.6); h+=gz*2.; }
  else if(i==5){ h=slabs(p,vec2(98.,46.),.5,8.,9.,5.,k,d); h+=(n-.5)*7.; c=mix(vec3(.52,.25,.21),vec3(.64,.36,.26),fract(k*7.)); if(k>.94)c=vec3(.38,.22,.36); c*=.9+.2*f; g=.10; c=mix(vec3(.25,.15,.22),c,smoothstep(0.,2.5,d)); }
  else if(i==6){ vec2 z=vec2(270.,218.); vec2 q=p+vec2(z.x*.5*mod(floor(p.y/z.y),2.),0.); k=h12(floor(q/z)+2.); vec2 e=z*.5-abs((fract(q/z)-.5)*z); d=corner(e-1.,8.); h=4.*bev(d,6.); c=mix(vec3(.27,.21,.31),vec3(.33,.26,.36),k)*(.85+.3*n); g=.45; me=.6; float bd=26.-min(e.x,e.y); if(bd>0.){ h+=6.*bev(bd,5.); c=vec3(.47,.27,.21)*(.85+.3*n); g=.5; me=1.; } if(d<0.)c*=.4; vec2 w=vec2(z.x/4.,z.y/4.),fr=(fract(q/w+.5)-.5)*w; float v=7.-length(fr); if(v>0.&&min(e.x,e.y)<20.&&d>4.){ h+=5.*bev(v,7.); c=vec3(.68,.47,.32); } }
  else if(i==7){ h=(n-.5)*14.+(vn(p*.05)-.5)*4.; c=mix(vec3(.46,.55,.47),vec3(.37,.48,.45),n); g=.14; float cr=abs(fbm(p*.0052+60.)-.5+.02*(vn(p*.05)-.5)); h-=5.*smoothstep(.0045,.0,cr); c*=1.-.3*smoothstep(.0045,.0,cr); float bl=smoothstep(.55,.62,vn(p*vec2(.03,.007)+12.)); c=mix(c,vec3(.33,.44,.43),bl*.5);
    float mo=fbm(p*vec2(.011,.008)+9.)-.52+.06*(vn(p*.09)-.5); if(mo>0.){ h+=9.*smoothstep(0.,.05,mo)+3.*f; c=mix(vec3(.28,.40,.14),vec3(.45,.56,.20),f)*(.8+.4*n); g=.05; } }
  else if(i==9){ h=(n-.5)*20.+(vn(p*.06)-.5)*7.; c=mix(vec3(.36,.23,.17),vec3(.50,.34,.23),n)*(.86+.24*f); g=.06; vec2 q=p/118.,b=floor(q); for(int y=-1;y<2;y++)for(int x=-1;x<2;x++){ vec2 o=vec2(x,y),s=b+o; float k1=h12(s+21.); if(k1<.45)continue; vec2 e=(o+.2+.6*h22(s+5.)-(q-b))*118.; e.x*=.75+.5*k1; float l=15.+17.*h12(s+2.)-length(e)+(vn(p*.09)-.5)*7.; if(l>0.){ h+=9.*bev(l,13.); c=mix(vec3(.60,.55,.50),vec3(.46,.44,.48),k1)*(.9+.2*f); g=.25; } }
    for(int z=0;z<2;z++){ float o=float(z)*37.; vec2 w=vec2(p.x+34.*sin(p.y*.008+o)+16.*sin(p.y*.023+o*2.),p.y); float cl=floor(w.x/250.),x=abs(fract(w.x/250.)-.5)*250.,r=7.+5.*sin(p.y*.005+cl*2.+o); if(r>3.&&x<r){ float t=x/r; h=max(h,2.+9.*sqrt(1.-t*t))+vn(vec2(w.x*.4,p.y*.03))*2.; c=mix(vec3(.62,.47,.33),vec3(.74,.60,.43),vn(vec2(w.x*.3,p.y*.02))); g=.15; } } }
  else if(i==10){ h=slabs(p,vec2(38.),0.,4.,5.,7.,k,d); vec2 b=floor(p/38.); float s=mod(b.x+b.y,6.),z=mod(b.x-b.y,6.); c=mix(vec3(.90,.70,.30),vec3(.95,.80,.45),fract(k*7.)); if(s<1.||z<1.)c=mix(vec3(.80,.36,.24),vec3(.88,.46,.30),fract(k*9.)); if(s<1.&&z<1.)c=vec3(.95,.92,.82); g=.8; c=mix(vec3(.42,.30,.24),c,smoothstep(0.,1.6,d)); if(d<1.)g=.1; }
  else if(i==11){ float w=p.x*.128; h=7.*sin(w)+(n-.5)*3.; float j=floor(p.y/330.),y=fract(p.y/330.)*330.; h+=5.*smoothstep(9.,0.,y); k=h12(vec2(j,floor(p.x/245.))); c=mix(vec3(.46,.58,.62),vec3(.56,.66,.68),k); me=.8; g=.5; float ru=smoothstep(.50,.64,fbm(p*vec2(.013,.006)+40.)+.10*smoothstep(80.,0.,y)); c=mix(c,vec3(.60,.33,.19)*(.8+.4*f),ru); g=mix(g,.12,ru); me=mix(me,.2,ru); c*=.82+.18*smoothstep(0.,5.,y);
    vec2 q=vec2(mod(p.x,98.17)-24.54*.5,y-24.); float v=6.-length(q); if(v>0.){ h+=5.*bev(v,6.); c=vec3(.72,.74,.72); g=.7; me=1.; } }
  else if(i==12){ h=slabs(p,vec2(168.,112.),.5,11.,16.,8.,k,d); h+=(n-.5)*9.; c=mix(vec3(.36,.36,.46),vec3(.46,.44,.54),fract(k*7.))*(.86+.28*n); g=.22; c=mix(vec3(.16,.16,.20),c,smoothstep(0.,4.,d)); float sl=smoothstep(.50,.60,vn(p*vec2(.035,.005)+7.))*smoothstep(.35,.6,fbm(p*.006+3.)); c=mix(c,vec3(.34,.52,.22),sl*.8); g=mix(g,.8,sl); h+=sl*4.; }
  else { vec2 q=p/86.,b=floor(q),fr=q-b; float m1=9.,m2=9.,id=0.; for(int y=-1;y<2;y++)for(int x=-1;x<2;x++){ vec2 o=vec2(x,y),r=o+.18+.64*h22(b+o+3.)-fr; float l=length(r); if(l<m1){ m2=m1; m1=l; id=h12(b+o+8.); } else if(l<m2)m2=l; } d=(m2-m1)*43.; h=-4.+12.*bev(d,17.); c=mix(vec3(.28,.25,.38),vec3(.24,.38,.41),id)*(.9+.2*n); c=mix(vec3(.12,.11,.17),c,smoothstep(0.,5.,d)); g=.62; float mo=smoothstep(.55,.62,fbm(p*.014+3.)); c=mix(c,vec3(.33,.42,.17),mo*.8); g=mix(g,.08,mo); h+=mo*3.*f; }
}
/* stuff: v across (-1 .. 1), s along in units, z how round it is here (1 in the middle, 0 at the edge) */
void stuff(int m,vec2 p,float v,float s,float z,float r,inout float h,out vec3 c,out float g,out float me){
  me=0.; g=.9; c=vec3(.93,.91,.86); float n=vn(p*.05),f=vn(p*.3);
  if(m==1){ float gr=vn(vec2(s*.03,v*7.+3.)); c=mix(vec3(.72,.53,.34),vec3(.88,.71,.49),gr); h+=gr*1.4; g=.25; }
  else if(m==2){ c=vec3(.68,.75,.77); me=1.; g=.75; }
  else if(m==3){ c=vec3(.83,.48,.29)*(.92+.14*n); me=1.; g=.75; }
  else if(m==4){ c=mix(vec3(.58,.57,.50),vec3(.48,.48,.46),n); h+=(f-.5)*3.; g=.12; float mo=smoothstep(.45,.6,vn(p*.045+5.)); c=mix(c,vec3(.42,.54,.20),mo); h+=mo*2.; }
  else if(m==5){ c=vec3(.95,.84,.52); g=0.; vec2 q=p/9.,b=floor(q); float k=0.; for(int y=-1;y<2;y++)for(int x=-1;x<2;x++){ vec2 o=vec2(x,y); k=max(k,smoothstep(.42,.18,length(o+h22(b+o)-(q-b))*(1.1+h12(b+o)))); } h-=k*6.; c*=1.-.42*k; }
  else if(m==6){ float w=abs(fract(s/46.)-.5)*2.; h+=5.*sqrt(max(1.-w*w,0.))-3.; c=mix(vec3(.70,.60,.84),vec3(.80,.72,.90),step(.5,fract(s/92.))); c*=1.-.35*smoothstep(.90,1.,w); g=.03; h+=f; }
  else if(m==7){ float w=abs(fract(s/17.)-.5)*2.; h+=5.*(1.-w)-2.; c=mix(vec3(.66,.86,.30),vec3(.45,.62,.18),smoothstep(.6,.9,w)); g=.7; }
  else if(m==8){ c=vec3(.23,.56,.56); if(abs(v)>.72)c=vec3(.88,.88,.82); }
  else if(m==9){ c=vec3(.31,.16,.36)*(.92+.16*n); g=.7; float w=abs(mod(s,290.)-145.); if(w<17.){ h+=6.*bev(17.-w,5.); c=vec3(.47,.28,.52); } }
  else if(m==10){ c=vec3(.88,.68,.36); me=1.; g=.85; }
  else if(m==12){ c=vec3(.74,.80,.80); me=1.; g=.7; }
  else if(m==13){ c=mix(vec3(.72,.70,.66),vec3(.60,.62,.62),n); g=.35; h+=(f-.5)*2.; }
  if(m==2||m==3||m==10){ float w=abs(mod(s+60.,140.)-70.); if(w<11.&&r<30.&&s>=0.&&m!=10||m==10&&r<30.&&s>4.&&w<8.){ h+=4.*bev(11.-w,4.); c*=1.12; } }
}
void main(){
  vec2 p=uO+gl_FragCoord.xy/uS; int i=0; float wob=(vn(vec2(p.x*.018,3.))-.5)*30.+(vn(vec2(p.x*.09,8.))-.5)*7.,down=1e4; for(int k=1;k<9;k++){ float e=p.y-(uB[k]+wob); if(e>=0.)i=k; else { down=-e; break; } }
  float h,g,me; vec3 c; room(int(uL[i]+.5),p,h,c,g,me); float n1=fbm(p*.021); h+=(n1-.5)*5.+(vn(p*.38)-.5)*.6; h+=15.*smoothstep(70.,10.,down)*bev(down,6.); // where one room's wall ends it lies over the next
  c*=mix(1.10,1.,smoothstep(0.,14.,down));
  float cover=0.,dc=1e4,cr=1.,cs=0.,cv=0.,top=-1e4; int cl=0; vec2 cd=vec2(1.,0.);
  for(int k=0;k<uN;k++){ vec4 a=texelFetch(uP,ivec2(k,0),0),b=texelFetch(uP,ivec2(k,1),0); vec2 ab=a.zw-a.xy,ap=p-a.xy; float L=max(length(ab),1e-3),raw=dot(ap,ab)/L,s=clamp(raw,0.,L),d=length(ap-ab/L*s),r=b.x; int kind=int(b.y+.5),m=int(b.z+.5);
    if(kind==3){ if(d<r+13.){ if(d<r){ float u=(p.y-a.y)/r; h=-66.; c=mix(vec3(.08,.15,.20),vec3(.20,.36,.38),.5+.5*u); g=.0; me=0.; float q=abs(p.x-a.x-r*.34)-r*.13; if(q<0.){ h+=26.*bev(-q,r*.13); c=vec3(.50,.36,.22); g=.6; } q=abs(p.y-a.y+r*.30+.25*(p.x-a.x))-r*.10; if(q<0.){ h=-38.+16.*bev(-q,r*.1); c=vec3(.52,.56,.50); g=.5; } }
      else { float w=(d-r)/13.; h=6.+11.*sqrt(max(1.-(w*2.-1.)*(w*2.-1.),0.)); c=vec3(.80,.83,.80); g=.85; me=.6; float an=atan(p.y-a.y,p.x-a.x)*1.2732*2.; float v=length(vec2((fract(an)-.5)*r*.78,(w-.5)*13.)); if(v<3.6){ h+=2.5; c=vec3(.62,.66,.66); } } } }
    else if(kind==5){ if(d<r){ float z=sqrt(max(1.-d*d/(r*r),0.)),w=r*z*.9; float hh=6.+w; if(hh>h||true){ h=hh; stuff(m,p,d/r,mod(raw,1e4),z,20.,h,c,g,me); c*=.92; } } }
    else if(kind==7){ if(p.x>a.x&&p.x<a.z&&abs(p.y-a.y)<r){ float e=r-abs(p.y-a.y),nn=vn(p*.05); h=16.+8.*bev(e,12.)+(vn(p*.13)-.5)*3.; c=mix(vec3(.19,.14,.22),vec3(.25,.19,.28),nn); g=.12; me=0.; } }
    else if(kind==2){ float q=d-r; if(q<dc){ dc=q; cr=r; cs=b.w+s; cl=m; cv=(ap.x*ab.y-ap.y*ab.x)/L/r; } }
  }
  if(dc<10.){ if(dc>0.){ h=max(h*.3,0.)+3.+8.*sqrt(max(1.-(dc/5.-1.)*(dc/5.-1.),0.)); g=.7; me=.8; } float t=clamp(1.+dc/cr,0.,1.); if(dc<=0.){ h=-4.-min(cr,34.)*sqrt(max(1.-t*t,0.)); g=.6; me=.5; } float f=vn(p*.3);
    vec3 a=vec3(.50,.58,.61); if(cl==1)a=vec3(.25,.20,.30); else if(cl==2){ a=mix(vec3(.44,.27,.17),vec3(.58,.38,.24),vn(vec2(cs*.03,cv*6.))); g=.2; me=0.; float w=mod(cs,74.); if(w<4.&&dc<0.){ h-=3.; a*=.4; } } else if(cl==3){ a=vec3(.70,.38,.23); me=1.; g=.75; } else if(cl==4){ a=mix(vec3(.84,.84,.79),vec3(.40,.60,.78),step(.5,fract(cs/64.))); g=0.; me=0.; h+=2.5*sin(cs*.13+cv*2.)*step(dc,0.); } else if(cl==5){ a=vec3(.45,.70,.75); g=1.; } else if(cl==6){ a=vec3(.85,.60,.22); me=1.; g=.85; } else if(cl==8){ a=vec3(.80,.76,.66); g=.7; me=0.; }
    c=dc>0.?a*1.2:a*(cl==8||cl==6?.50:.86); if((cl==0||cl==3||cl==5)&&dc<=0.){ float w=abs(mod(cs,128.)-64.); if(w<5.){ h+=2.; c*=1.2; } } }
  for(int k=0;k<uN;k++){ vec4 b=texelFetch(uP,ivec2(k,1),0); int kind=int(b.y+.5); if(kind!=0&&kind!=1&&kind!=6)continue; vec4 a=texelFetch(uP,ivec2(k,0),0); vec2 ab=a.zw-a.xy,ap=p-a.xy; float L=max(length(ab),1e-3),raw=dot(ap,ab)/L,s=clamp(raw,0.,L),d=length(ap-ab/L*s),r=b.x,cc=smoothstep(r+.6/uS,r-.6/uS,d); if(cc<=0.)continue;
    float z=sqrt(max(1.-d*d/(r*r),0.)),hh=kind==6?46.+8.*bev(r-d,7.):kind==1?14.+r*1.05*z:14.+min(r,20.)*1.15*z; if(hh<top)continue; top=hh; float g2,m2; vec3 c2; stuff(int(b.z+.5),p,(ap.x*ab.y-ap.y*ab.x)/L/r,kind==1?-1.:b.w+raw,z,r,hh,c2,g2,m2); if(kind!=6)hh+=(vn(p*.12)-.5)*1.6; cover=max(cover,cc); if(cc>.5||cover<=cc){ h=hh; c=c2; g=g2; me=m2; } }
  float q=clamp((h+80.)/160.,0.,1.)*255.; o0=vec4(floor(q)/255.,fract(q),me,cover); o1=vec4(clamp(c,0.,1.),g); }`;

/** second pass: light from the upper left, shadows as long as things are high, corners darker, and each room its own air */
const LIT_FS = `${NOISE}${LIGHT}
uniform sampler2D u0,u1; uniform vec2 uO,uPadPx; uniform float uS; uniform float uB[10],uL[10]; out vec4 o;
float hh(ivec2 i){ vec4 t=texelFetch(u0,i,0); return (t.r*255.+t.g)*(160./255.)-80.; }
void main(){
  ivec2 i=ivec2(gl_FragCoord.xy+uPadPx); vec2 p=uO+(vec2(i)+.5)/uS; vec4 a=texelFetch(u0,i,0),c=vec4(0.); for(int k=0;k<4;k++)c+=texelFetch(u1,i+ivec2(k&1,k>>1),0)*.25;
  float h=hh(i); vec2 g=vec2(hh(i+ivec2(1,0))-hh(i-ivec2(1,0)),hh(i+ivec2(0,1))-hh(i-ivec2(0,1)))*.5*uS; g/=1.+length(g)*.22; vec3 N=normalize(vec3(-g,1.));
  float sh=0.; vec2 d=normalize(L.xy); for(int k=1;k<=16;k++){ float t=2.+float(k*k)*.27; float e=hh(i+ivec2(d*t*uS))-h-t*.80; sh=max(sh,clamp(e/(1.5+t*.14),0.,1.)); }
  float ao=0.; for(int k=0;k<8;k++){ float q=float(k)*.7854+.3; vec2 e=vec2(cos(q),sin(q)); ao+=clamp((hh(i+ivec2(e*7.*uS))-h)/9.,0.,1.)+clamp((hh(i+ivec2(e*22.*uS))-h)/26.,0.,1.); } ao=1.-ao/16.*.85;
  vec3 spc; float gl=c.a; vec3 al=lin(c.rgb); vec3 w=lit(al,N,vec4(mix(.78,.17,gl),mix(.14,.85,gl),gl*gl*.62,.22),1.-sh*.86,ao,spc); spc*=mix(vec3(1.),c.rgb*1.5,a.b*.8);
  int r=0; for(int k=1;k<9;k++)if(p.y>=uB[k])r=k; vec3 T[13]=vec3[13](vec3(1.02,1.02,1.),vec3(.96,1.02,1.02),vec3(.97,1.,1.05),vec3(1.02,.95,.88),vec3(.92,1.,.98),vec3(1.06,.94,.86),vec3(1.05,.93,.92),vec3(.93,1.,.90),vec3(.94,.96,1.04),vec3(1.05,.98,.90),vec3(1.05,1.,.90),vec3(.95,1.,1.04),vec3(.97,.97,1.06));
  float y0=uB[r],y1=r<8&&uB[r+1]<1e5?uB[r+1]:y0+900.,u=clamp((p.y-y0)/(y1-y0),0.,1.),x=(p.x-420.)/430.; float pool=.80+.36*exp(-x*x*1.1-(u-.38)*(u-.38)*3.2); if(p.x<9.||p.x>831.)pool=1.02;
  w*=T[int(uL[r]+.5)]*mix(pool,1.,a.a*.5); o=vec4(srgb(w+spc*.8),a.a); }`;

const TILE_VS = `uniform vec4 uV,uBox,uUv; out vec2 vW; out vec2 vU; void main(){ vec2 q=vec2(gl_VertexID&1,gl_VertexID>>1); vW=mix(uBox.xy,uBox.zw,q); vU=mix(uUv.xy,uUv.zw,q); gl_Position=vec4((vW-uV.xy)*uV.zw,0.,1.); }`;
const TILE_FS = `in vec2 vW; in vec2 vU; ${VIG} uniform sampler2D uT,uMask; uniform vec4 uMk,uK; uniform vec2 uRes; out vec4 o; // uK: front only, how far out of focus, brightness
void main(){ vec4 c=textureLod(uT,vU,uK.y); vec2 s=vec2(gl_FragCoord.x,uRes.y-gl_FragCoord.y)/uRes; 
  if(uK.x>.5){ float a=smoothstep(.35,.8,c.a); if(a<=0.)discard; float g=tx(uMask,(vW-vec2(5.,8.)-uMk.xy)*uMk.zw+.5).g; o=vec4(c.rgb*mix(vec3(1.),vec3(.52,.46,.52),g*.85)*vig(s)*a,a); return; }
  float out_=(vW.x<9.||vW.x>831.)?mix(.72,.60,uK.w):1.; float a=tx(uMask,(vW-vec2(16.,24.)-uMk.xy)*uMk.zw+.5).a,b=tx(uMask,(vW-vec2(6.,9.)-uMk.xy)*uMk.zw+.5).r; o=vec4(c.rgb*out_*mix(vec3(1.),vec3(.50,.43,.49),max(a*.85,b*.8))*vig(s),1.); }`;

export function createRooms(H, gl) {
  const P = { model: H.program('model', MODEL_FS), lit: H.program('lit', LIT_FS), tile: H.program('tile', TILE_FS, TILE_VS) }, tiles = new Map(), B = new Float32Array(10), K = new Float32Array(10); let all = [], of = null;
  let scale = 0, wide = false; const key = (c, r) => c * 100 + r;
  function bake(ci, ri, light) {
    const C = COLS[ci], s = Math.round(scale * C.k * 20) / 20, x0 = C.x - 4, y0 = TOP + ri * ROW - 4, w = C.w + 8, h = ROW + 8, pad = Math.ceil(PAD * s), W = Math.ceil(w * s) + 2 * pad, Hh = Math.ceil(h * s) + 2 * pad, ox = x0 - pad / s, oy = y0 - pad / s;
    const L = all.filter((p) => p.x1 > ox && p.x0 < x0 + w + PAD && p.y1 > oy && p.y0 < y0 + h + PAD), n = Math.max(1, L.length), d = new Float32Array(n * 8); L.forEach((p, i) => { d.set([p.a[0], p.a[1], p.b[0], p.b[1]], i * 4); d.set([p.r, p.kind, p.m, p.s], (n + i) * 4); });
    const data = H.tex(n, 2, gl.RGBA32F, { filter: gl.NEAREST }); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, n, 2, gl.RGBA, gl.FLOAT, d);
    const m = H.target(W, Hh, [gl.RGBA8, gl.RGBA8], { filter: gl.NEAREST }); gl.disable(gl.BLEND); gl.bindFramebuffer(gl.FRAMEBUFFER, m.fbo); gl.viewport(0, 0, W, Hh); P.model.use().tex('uP', data).i1('uN', L.length).f2('uO', ox, oy).f1('uS', s); gl.uniform1fv(P.model.u.uB, B); gl.uniform1fv(P.model.u.uL, K); gl.drawArrays(gl.TRIANGLES, 0, 3);
    const tw = W - 2 * pad, th = Hh - 2 * pad, t = H.target(tw, th, [gl.RGBA8], { levels: 3 }); gl.bindFramebuffer(gl.FRAMEBUFFER, t.fbo); gl.viewport(0, 0, tw, th); light(P.lit.use()).tex('u0', m.texs[0]).tex('u1', m.texs[1]).f2('uO', ox, oy).f2('uPadPx', pad, pad).f1('uS', s); gl.uniform1fv(P.lit.u.uB, B); gl.uniform1fv(P.lit.u.uL, K); gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, t.t); gl.generateMipmap(gl.TEXTURE_2D); m.free(); gl.deleteTexture(data); t.box = [x0 + 4, y0 + 4, x0 + 4 + C.w, y0 + 4 + ROW]; t.uv = [4 * s / tw, 4 * s / th, (4 + C.w) * s / tw, (4 + ROW) * s / th]; t.side = ci > 0; tiles.set(key(ci, ri), t); return t;
  }
  return {
    /** Another level: other walls, other rooms */
    setLevel(L) { if (of === L) return; of = L; for (const t of tiles.values()) t.free(); tiles.clear(); all = prims(L); B.fill(1e6); K.fill(0); L.floors.forEach((f, i) => { B[i] = f.y; K[i] = f.look; }); },
    /** Make what is in view, and one more a frame until there is nothing left to make. px: screen pixels to a unit. */
    ready(vx0, vx1, vy0, vy1, px, light) {
      const s = px > 0.9 ? 1 : px > 0.62 ? 0.85 : 0.7; if (s !== scale) { for (const t of tiles.values()) t.free(); tiles.clear(); scale = s; } wide = vx0 < COLS[0].x - 4; let more = 1;
      const now = (ri) => TOP + ri * ROW < vy1 && TOP + (ri + 1) * ROW > vy0; for (let pass = 0; pass < 2; pass++) for (let ri = 0; ri < ROWS; ri++) for (let ci = 0; ci < (wide ? COLS.length : 1); ci++) if (!tiles.has(key(ci, ri)) && (now(ri) || pass && more-- > 0)) bake(ci, ri, light);
    },
    draw(front, v, mk, mask, res, vy0, vy1) {
      P.tile.use().tex('uMask', mask).f4('uV', ...v).f4('uMk', ...mk).f2('uRes', ...res);
      for (const t of tiles.values()) if (t.box[1] < vy1 && t.box[3] > vy0 && !(t.side && (front || !wide))) { P.tile.tex('uT', t.t).f4('uBox', ...t.box).f4('uUv', ...t.uv).f4('uK', front ? 1 : 0, t.side ? 1.3 : 0, 1, wide ? 0 : 1); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); }
    },
    get count() { return tiles.size; },
  };
}
