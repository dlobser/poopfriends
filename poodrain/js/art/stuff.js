// Round the Bend: what the pipes and the ground are made of. No pictures: a height, a tone and a shade for every spot, written once by the renderer into two
// small texture arrays (render/index.js `stuff`), five grounds and the sea, five walls, five insides and the running water. Each tile joins itself end to end.
// A tile holds: r the tone (0..1 through three colours of the zone), g the shade (1 plain, less in cracks and hollows), ba the slope (x along, y across).
export const GROUND = { size: 512, units: 512, layers: 6 };                 // 512 px for 512 units, layer = zone, 5 = the sea at the outfall
export const PIPE = { w: 512, h: 128, units: 512, wall: 24, layers: 11 };    // along x across. 0..4 the cut edge of a zone's pipe (its `wall` units over the tile's height), 5..9 the inside from side to side, 10 the water
/* colours, sRGB: three tones each. The insides are all cool and dark, whatever the pipe: every poop but the pale ones is some brown */
export const COLOURS = {
  ground: [
    [[76, 128, 126], [88, 142, 138], [46, 88, 96]],        // tile: sea green, darker joints
    [[118, 90, 88], [140, 108, 100], [92, 86, 108]],        // lath: dull slats on lilac plaster
    [[92, 92, 108], [116, 112, 126], [46, 42, 58]],         // stone
    [[96, 62, 48], [112, 74, 54], [164, 130, 100]],         // earth, pale pebbles
    [[56, 44, 66], [70, 54, 78], [28, 22, 36]],             // the dark
    [[34, 124, 146], [58, 156, 170], [206, 236, 236]]],     // the sea
  wall: [
    [[246, 240, 226], [234, 226, 212], [184, 192, 196]],    // porcelain
    [[222, 128, 74], [238, 152, 94], [92, 176, 156]],       // copper, going green
    [[142, 154, 170], [122, 134, 152], [176, 92, 56]],      // iron, going brown
    [[218, 106, 66], [232, 128, 84], [156, 66, 46]],        // terracotta
    [[186, 78, 66], [206, 100, 80], [226, 202, 178]]],      // brick and mortar
  inside: [
    [[52, 92, 108], [60, 104, 118], [30, 60, 76]],
    [[28, 72, 76], [36, 86, 86], [18, 46, 54]],
    [[42, 50, 78], [50, 60, 90], [26, 30, 50]],
    [[72, 44, 74], [84, 54, 84], [46, 26, 50]],
    [[34, 62, 52], [42, 74, 60], [20, 38, 36]]],
  water: [[150, 214, 224], [120, 214, 200], [150, 180, 230], [214, 170, 214], [160, 214, 130]],      // the light on it
};
export const GLOSS = [0.9, 0.7, 0.45, 0.25, 0.12];           // how the cut edge of each pipe shines

export const STUFF_FS = `uniform int uL, uPipe; uniform vec2 uSz; out vec4 o;
float h1(vec2 i,float s){ vec3 q=fract(vec3(i.xyx)*.1031+s*.137); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float pn(vec2 p,vec2 e,float s){ vec2 i=floor(p),f=p-i; f=f*f*(3.-2.*f); return mix(mix(h1(mod(i,e),s),h1(mod(i+vec2(1,0),e),s),f.x),mix(h1(mod(i+vec2(0,1),e),s),h1(mod(i+vec2(1,1),e),s),f.x),f.y); }
/* thumb marks: shallow round dents, n to a tile */
float dents(vec2 u,vec2 n,float s){ vec2 p=u*n,i=floor(p),f=p-i; float h=0.; for(int y=-1;y<2;y++)for(int x=-1;x<2;x++){ vec2 c=mod(i+vec2(x,y),n),q=vec2(x,y)+.15+.7*vec2(h1(c,s),h1(c,s+5.))-f; float d=1.-dot(q,q)*.95; if(d>0.) h-=d*d*d*(.35+.65*h1(c,s+9.)); } return h; }
/* cells: distance to the border, and which */
vec2 cells(vec2 u,vec2 n,float s){ vec2 p=u*n,i=floor(p),f=p-i,mr=vec2(0.),mg=vec2(0.); float md=9.,b=9.;
  for(int y=-1;y<2;y++)for(int x=-1;x<2;x++){ vec2 g=vec2(x,y),c=mod(i+g,n),r=g+.15+.7*vec2(h1(c,s),h1(c,s+5.))-f; float d=dot(r,r); if(d<md){ md=d; mr=r; mg=g; } }
  for(int y=-2;y<3;y++)for(int x=-2;x<3;x++){ vec2 g=mg+vec2(x,y),c=mod(i+g,n),r=g+.15+.7*vec2(h1(c,s),h1(c,s+5.))-f,e=r-mr; if(dot(e,e)>1e-5) b=min(b,dot(.5*(mr+r),normalize(e))); }
  return vec2(b,h1(mod(i+mg,n),s+21.)); }
float dome(float d,float r){ float s=clamp(-d/r,0.,1.); return sqrt(max(0.,1.-(1.-s)*(1.-s))); }
float rbox(vec2 p,vec2 b,float r){ vec2 q=abs(p)-b+r; return length(max(q,0.))+min(max(q.x,q.y),0.)-r; }
/* -> height (units), tone, shade */
vec3 ground(int z,vec2 u){ float th=dents(u,vec2(14.),1.)*2.2+dents(u,vec2(33.),2.)*.8+pn(u*90.,vec2(90.),3.)*.35,big=pn(u*5.,vec2(5.),4.),h=0.,t=0.,s=1.;
  if(z==0){ vec2 q=u*8.,id=floor(q),f=(fract(q)-.5)*64.; float d=rbox(f,vec2(28.),9.),r=h1(id,7.); h=7.*dome(d,8.)+dot(f/64.,vec2(r,h1(id,8.))-.5)*4.+th*.6; t=mix(1.,.42*r,smoothstep(.8,-.8,d)); s=mix(.8,.92+.12*h1(id,9.),smoothstep(3.,-6.,d)); }
  else if(z==1){ float w=(pn(vec2(u.x*6.,u.y*8.),vec2(6.,8.),5.)-.5)*9.; float y=u.y*8.+w/64.,j=floor(y),fy=(fract(y)-.5)*64.,x=u.x*2.+h1(vec2(mod(j,8.),0.),6.),i=floor(x),fx=(fract(x)-.5)*256.; vec2 id=vec2(mod(i,2.),mod(j,8.)); float d=rbox(vec2(fx,fy),vec2(125.,21.),7.),r=h1(id,7.);
    float pl=5.*pn(u*vec2(26.,24.),vec2(26.,24.),8.)+th; float g=pn(vec2(u.x*20.,u.y*150.),vec2(20.,150.),9.); h=mix(pl,8.+7.*dome(d,8.)+th*.7+g*.7,smoothstep(.8,-.8,d)); t=mix(1.,.45*r,smoothstep(.8,-.8,d)); s=mix(.74+.2*big,.86+.12*r+.08*g,smoothstep(4.,-3.,d)); s*=1.-.3*smoothstep(.0,5.,d)*smoothstep(13.,5.,d); 
    vec2 nq=vec2(abs(fx)-112.,fy); float nd=length(nq); if(nd<5.){ h+=3.*sqrt(1.-nd*nd/25.); s*=.8; } }
  else if(z==2){ vec2 q=u+(vec2(pn(u*12.,vec2(12.),5.),pn(u*12.,vec2(12.),6.))-.5)*.02; vec2 c=cells(q,vec2(7.),7.); float d=(.055-c.x)*73.; h=11.*dome(d,17.)+th; t=mix(1.,.45*c.y,smoothstep(.8,-.8,d)); s=mix(.8,.84+.24*c.y,smoothstep(3.,-8.,d)); }
  else if(z==3){ h=9.*pn(u*9.,vec2(9.),5.)+4.*pn(u*21.,vec2(21.),6.)+th*1.7; t=.45*big; s=.84+.22*pn(u*7.,vec2(7.),11.); vec2 p=u*11.,i=floor(p); vec2 q=(fract(p)-.5-.46*(vec2(h1(i,12.),h1(i,13.))-.5))*46.5; float r=h1(i,14.); if(r>.62){ float R=4.+9.*(r-.62)*2.6,a=6.28*h1(i,15.); q=vec2(cos(a)*q.x+sin(a)*q.y,(cos(a)*q.y-sin(a)*q.x)*1.35); float d=length(q)-R; h+=5.*dome(d,R*.8); t=mix(t,.7+.3*h1(i,16.),smoothstep(.8,-.8,d)*.8); s*=1.-.3*smoothstep(4.,0.,d)*step(0.,d); } }
  else if(z==4){ float y=u.y*8.,j=floor(y),x=u.x*4.+.5*mod(j,2.),i=mod(floor(x),4.); vec2 f=vec2((fract(x)-.5)*128.,(fract(y)-.5)*64.); float d=rbox(f,vec2(59.,27.),9.),r=h1(vec2(i,j),7.); h=8.*dome(d,8.)+th+(r-.5)*3.; t=mix(1.,.45*r,smoothstep(.8,-.8,d)); s=mix(.8,.8+.3*h1(vec2(i,j),8.),smoothstep(3.,-6.,d)); }
  else { float a=pn(u*vec2(7.)+pn(u*5.,vec2(5.),3.)*1.5,vec2(7.),5.),b=pn(u*17.+a*2.,vec2(17.),6.); h=10.*a+4.*b; float c=abs(a-.5); t=.5*b*a*1.6+.5*smoothstep(.022,.0,c)*smoothstep(.5,.8,b); s=.9+.2*b; }
  return vec3(h,t,s); }
vec3 wall(int z,vec2 u){ float th=dents(u,vec2(20.,2.),1.)*1.3+pn(u*vec2(120.,8.),vec2(120.,8.),3.)*.3,h=0.,t=.4*pn(u*vec2(9.,1.),vec2(9.,1.),4.),s=1.,x=u.x*512.;
  if(z==0){ float j=abs(fract(u.x*2.)-.5)*256.; j=128.-j; h=th*.5-3.*smoothstep(3.5,0.,j); t+=.9*smoothstep(3.,1.,j); s=1.-.35*smoothstep(4.,0.,j); }
  else if(z==1){ float j=128.-abs(fract(u.x*2.)-.5)*256.; h=th*1.5+5.*smoothstep(15.,12.,j)-3.*smoothstep(2.,0.,j); t=.45*h1(vec2(floor(u.x*24.),0.),5.)*.6+.62*smoothstep(.60,.80,pn(u*vec2(22.,3.),vec2(22.,3.),6.)); s=1.-.4*smoothstep(4.,0.,abs(j-16.))+.08*smoothstep(13.,10.,j); }
  else if(z==2){ float j=128.-abs(fract(u.x*2.)-.5)*256.; h=th+6.*smoothstep(20.,17.,j)-4.*smoothstep(2.,0.,j); s=1.-.45*smoothstep(4.,0.,abs(j-21.))-.4*smoothstep(2.5,0.,j); t=.5*pn(u*vec2(30.,4.),vec2(30.,4.),6.)+.5*smoothstep(.66,.84,pn(u*vec2(26.,3.),vec2(26.,3.),7.)); vec2 q=vec2(j-10.5,(u.y-.5)*24.); float d=length(q); if(d<5.){ h+=4.*sqrt(1.-d*d/25.); s*=1.12; } else s*=1.-.4*smoothstep(8.,5.,d); }
  else if(z==3){ float j=fract(u.x*4.)*128.; h=th*1.3+6.*smoothstep(0.,3.,j)*smoothstep(26.,22.,j); s=(1.-.5*smoothstep(3.,0.,j)-.5*smoothstep(27.,24.,j)*step(24.,j)*0.)*(.93+.12*pn(u*vec2(40.,3.),vec2(40.,3.),8.)); s*=1.-.4*smoothstep(4.,0.,abs(j-27.)); t=.5*pn(u*vec2(14.,2.),vec2(14.,2.),6.)+.4*smoothstep(3.,0.,j); }
  else { float k=u.x*16.,i=floor(k); vec2 f=vec2((fract(k)-.5)*32.,(u.y-.5)*24.); float d=rbox(f,vec2(13.8,11.6),3.5),r=h1(vec2(i,0.),7.); h=5.*dome(d,4.)+th+(r-.5)*2.; t=mix(1.,.46*r,smoothstep(.7,-.7,d)); s=mix(.86,.82+.3*h1(vec2(i,0.),8.),smoothstep(2.,-2.,d)); }
  return vec3(h,t,s); }
vec3 inside(int z,vec2 u){ float th=dents(u,vec2(13.,4.),1.)*2.+pn(u*vec2(60.,18.),vec2(60.,18.),3.)*.5,h=th,s=.93+.12*pn(u*vec2(8.,3.),vec2(8.,3.),5.),t=.45*pn(u*vec2(11.,4.),vec2(11.,4.),4.);
  float j=128.-abs(fract(u.x*2.)-.5)*256.; if(z==3) j=min(fract(u.x*4.),1.-fract(u.x*4.))*128.;
  if(z<4){ float w=z==0?2.:3.; h-=2.5*smoothstep(w+2.,0.,j); t=mix(t,1.,.75*smoothstep(w+1.,w-1.,j)); }
  else { float y=u.y*5.,k=floor(y),x=u.x*8.+.5*mod(k,2.); vec2 f=vec2((fract(x)-.5)*64.,(fract(y)-.5)*36.); float d=rbox(f,vec2(29.5,15.5),6.),r=h1(vec2(mod(floor(x),8.),k),7.); h=3.*dome(d,6.)+th*.6; t=mix(.85,.45*r,smoothstep(1.,-1.,d)); s=.92+.12*r; }
  return vec3(h,t,s); }
/* long streaks along the pipe: tone = the light on them, shade = flecks of foam */
vec3 flow(vec2 u){ float m=pn(u*vec2(6.,4.),vec2(6.,4.),2.); vec2 q=vec2(u.x*7.,u.y*13.+m*3.); float a=pn(q,vec2(7.,999.),3.),b=pn(vec2(u.x*15.,u.y*30.+m*5.),vec2(15.,999.),5.); float l=smoothstep(.10,.0,abs(a-.5))*smoothstep(.35,.75,b);
  vec2 p=u*vec2(22.,7.),i=floor(p),f=(fract(p)-.5-.5*(vec2(h1(i,6.),h1(i,7.))-.5))*vec2(23.,18.); float r=h1(i,8.),c=r>.74?smoothstep(1.,-1.,length(f*vec2(.7,1.))-(1.2+5.*(r-.74))):0.; return vec3(5.*a+2.5*b,l,c); }
vec3 at(vec2 u){ return uPipe==0?ground(uL,u):uL<5?wall(uL,u):uL<10?inside(uL-5,u):flow(u); }
void main(){ vec2 u=gl_FragCoord.xy/uSz,e=1./uSz,k=uPipe==0?vec2(1.):uL<5?vec2(1.,24./128.):vec2(1.,150./128.); vec3 c=at(u); float hx=at(u+vec2(e.x,0.)).x-at(u-vec2(e.x,0.)).x,hy=at(u+vec2(0.,e.y)).x-at(u-vec2(0.,e.y)).x;
  vec2 n=-vec2(hx/k.x,hy/k.y)*.5; n/=sqrt(1.+dot(n,n)); o=vec4(clamp(c.y,0.,1.),clamp(c.z*.75,0.,1.),n*.5+.5); }`;
