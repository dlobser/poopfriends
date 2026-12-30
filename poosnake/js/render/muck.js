// The muck, drawn from the very cells feet read (game/field.js). It began as Poop Hockey's lit goo (poohockey/js/render/paint.js), with one difference: there the
// picture was the truth, here the field is. So the edge of the goo is where the field crosses TRIP, to within a fraction of a cell, whatever the lumps on it do.
// HEAT: rows that changed are sent up (two small textures of one texel a cell); squares of the floor that changed are lit again into a picture that is kept;
// a frame of play shows that picture as ONE sprite. Nothing else happens while nothing changes.
import { CELL } from '../core/catalog.js';
import { TRIP, TILE } from '../game/field.js';

const VS = `layout(location=0) in vec2 aT; uniform vec2 uCells; uniform vec2 uBox; void main(){ vec2 q=vec2(float(gl_VertexID&1),float((gl_VertexID>>1)&1)); vec2 p=clamp(aT*uBox.x+mix(vec2(-uBox.y),vec2(uBox.x+uBox.y),q),vec2(0.),uCells); gl_Position=vec4(p/uCells*2.-1.,0.,1.); }`;
/* uA: how much, wet x how much, shade x how much, runny x how much.   uB: paper (0/1), how soaked, scorch, bank */
const FS = `uniform sampler2D uA,uB; uniform vec2 uCells; uniform float uK,uShow; out vec4 o;
float h12(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
vec2 h22(vec2 p){ vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973)); q+=dot(q,q.yzx+33.33); return fract((q.xx+q.yz)*q.zy); }
float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h12(i),h12(i+vec2(1,0)),f.x),mix(h12(i+vec2(0,1)),h12(i+vec2(1,1)),f.x),f.y); }
vec3 lin(vec3 c){ return c*c*(c*.3+.7); }
/* smooth between the cells (a cubic B-spline out of four looks) */
vec4 cub(sampler2D t, vec2 p){ p-=.5; vec2 i=floor(p),f=p-i,g=1.-f; vec2 w0=g*g*g/6., w1=(4.-6.*f*f+3.*f*f*f)/6., w2=(4.-6.*g*g+3.*g*g*g)/6., w3=f*f*f/6.; vec2 a=w0+w1,b=w2+w3,u=i-.5+w1/a,v=i+1.5+w3/b; u/=uCells; v/=uCells;
  return (texture(t,u)*a.x+texture(t,vec2(v.x,u.y))*b.x)*a.y+(texture(t,vec2(u.x,v.y))*a.x+texture(t,v)*b.x)*b.y; }
const float TH=${(TRIP / 255).toFixed(4)};
float hgt(float r){ float t=clamp((r-TH)/(1.-TH),0.,1.); return sqrt(t)*.75+t*.5; }
float H(vec2 c){ return hgt(cub(uA,c).r); }
float Hq(vec2 c){ return hgt(texture(uA,c/uCells).r); }
vec3 room(vec3 r,vec3 L,float ro){ vec3 Tn=normalize(vec3(L.y,-L.x,0.)), B=cross(L,Tn); float f=dot(r,L); vec2 q=vec2(dot(r,Tn),dot(r,B))/max(f,.05); float e=.05+ro*.75;
  vec2 a=smoothstep(vec2(.36,.27)+e,vec2(.36,.27)-e*.7,abs(q)); float win=a.x*a.y*step(0.,f)*mix(1.-.75*smoothstep(.055,.02,abs(q.x)),1.,smoothstep(.05,.3,ro)); win*=mix(1.,.2,smoothstep(0.,.75,ro));
  float sky=.045+.1*smoothstep(-.3,1.,-r.y*.6+r.z*.5); return vec3(1.,.975,.93)*win*2.6+vec3(.95,.97,1.)*sky; }
void main(){
  vec2 c=gl_FragCoord.xy/uK, w=c*${CELL.toFixed(1)}; vec4 A=cub(uA,c), B=cub(uB,c); float r=A.r;
  float n1=vn(w/11.), n2=vn(w/4.5+17.), n3=vn(w/27.+5.); vec4 acc=vec4(0.);
  // scorched floor: soot with a ragged edge
  float n0=vn(w/19.+41.), bs=smoothstep(.12,.75,B.b*(.75+.5*n0)); if(bs>.004) acc=vec4(mix(vec3(.17,.085,.05),vec3(.07,.045,.05),bs),1.)*bs*(.36+.30*n0+.08*n1);
  float th=TH+.02*(n2-.5), aa=.05, cov=smoothstep(th-aa,th+aa,r); vec2 ld=normalize(vec2(-.52,-.62)); vec3 L=normalize(vec3(-.52,-.62,.68));
  float wet=clamp(A.g/max(r,.02),0.,1.), shade=clamp(A.b/max(r,.02),0.,1.), runny=clamp(A.a/max(r,.02),0.,1.);
  float stain=smoothstep(.02,TH,r)*(.42+.2*n1)*(1.-cov); vec4 u=vec4(vec3(.26,.13,.05),1.)*stain; acc=u+acc*(1.-u.a);
  float dp=smoothstep(TH*.8,TH+.2,texture(uA,(c+ld*1.15)/uCells).r)*.5*(1.-cov); acc=vec4(.06,.02,.05,1.)*dp+acc*(1.-dp);
  if(cov>.004){
    float e=.42, h0=hgt(r), hx=H(c+vec2(e,0.))-H(c-vec2(e,0.)), hy=H(c+vec2(0.,e))-H(c-vec2(0.,e)), dry=1.-wet, lump=mix(1.,.45,runny);
    hx+=((vn((w+vec2(1.6,0.))/4.5+17.)-n2)*.36+(vn((w+vec2(2.5,0.))/11.)-n1)*.7)*lump; hy+=((vn((w+vec2(0.,1.6))/4.5+17.)-n2)*.36+(vn((w+vec2(0.,2.5))/11.)-n1)*.7)*lump;
    // a crust, once it is dry: fine cracks
    float cr=abs(vn(w/6.+31.)-.5)+abs(vn(w/6.+77.)-.5), crack=smoothstep(.10,.02,cr)*dry*dry*(1.-runny*.6); hx+=(vn((w+vec2(1.,0.))/2.2)-vn(w/2.2))*.5*dry; hy+=(vn((w+vec2(0.,1.))/2.2)-vn(w/2.2))*.5*dry;
    vec2 cg=w/34., ci=floor(cg), rr=h22(ci), co=(cg-ci-.5-(rr-.5)*.55)*34.; float ca=rr.x*6.283, cs=cos(ca), sn=sin(ca); co=vec2(co.x*cs-co.y*sn,co.x*sn+co.y*cs); float cd=length(co/vec2(5.6,3.8)), kind=h12(ci+3.);
    float bit=smoothstep(1.,.7,cd)*smoothstep(TH+.25,TH+.45,r)*(1.-runny*.7), corn=step(.62,kind)*bit, seed=step(kind,.2)*bit; if(corn+seed>0.){ vec2 g=vec2(co.x*cs+co.y*sn,-co.x*sn+co.y*cs)/4.5; hx+=g.x*.5*bit; hy+=g.y*.5*bit; }
    vec3 N=normalize(vec3(-hx*1.5,-hy*1.5,1.));
    // shade: 0 the first friend's (warm milk brown), 1 the second's (nearly black plum brown); between them the robot's grey and the beetle's green
    vec3 k0=vec3(.56,.31,.115), k1=vec3(.30,.13,.10), k2=vec3(.42,.40,.22); vec3 base=shade<.5?mix(k0,k2,shade*2.):mix(k2,k1,shade*2.-1.); base=mix(base,vec3(.60,.42,.10),runny*.75*(1.-shade)); base=mix(base,vec3(.36,.27,.17)*(.8+.5*n1),B.a*.7);
    base*=(.78+.46*n3)*mix(.66,1.,wet); base=mix(base,base*vec3(.6,.52,.47),smoothstep(.35,1.15,h0)*.5*(1.-dry)); base=mix(base,vec3(.95,.76,.2)*(1.-.3*cd*cd)*mix(.75,1.,wet),corn); base=mix(base,vec3(.15,.08,.05),seed); base*=1.-.55*crack;
    float sh=max(smoothstep(.06,.5,Hq(c+ld*.95)-h0),smoothstep(.12,.75,Hq(c+ld*2.2)-h0)*.8);
    float nl=dot(N,L), wr=.32; vec3 wrap=clamp((vec3(nl)+vec3(wr*1.5,wr*.8,wr*.5))/(vec3(L.z)+vec3(wr*1.5,wr*.8,wr*.5)),0.,1.7), al=lin(base);
    vec3 col=al*(vec3(1.04,1.,.94)*wrap*mix(vec3(1.),vec3(.22,.16,.14),sh)*.86+vec3(.31,.3,.3)*.8); col+=al*al*vec3(.55,.3,.16)*exp(-h0*2.6)*.55*wet;
    vec3 R=reflect(vec3(0.,0.,-1.),N); float fr=.045+.955*pow(1.-clamp(N.z,0.,1.),5.), rough=mix(.06,.3,n3)+.25*seed+dry*.9, gw=smoothstep(0.,.62,wet), gl=mix(.10,1.,gw);
    vec3 spec=room(R,L,min(rough,1.))*(fr*2.4+.05)*1.25*(1.-sh*.75)*gl; float hl=max(dot(N,normalize(L+vec3(0.,0.,1.))),0.); spec+=vec3(1.,.96,.9)*pow(hl,mix(9.,70.,wet))*mix(.035,.5,gw)*(1.-sh);
    vec3 lit=col+spec; lit=mix(lit,1.-exp(-lit*1.15),smoothstep(.55,1.4,max(lit.r,max(lit.g,lit.b)))); vec3 P=pow(max(lit,0.),vec3(.4545)); acc=vec4(P,1.)*cov+acc*(1.-cov);
  }
  // paper: over everything, quilted, going brown as it soaks
  float ps=smoothstep(.3,.6,texture(uB,(c+ld*.9)/uCells).r)*.3; acc=vec4(.08,.03,.06,1.)*ps+acc*(1.-ps);
  float pc=smoothstep(.42,.58,B.r+.12*(n2-.5)); if(pc>.004){ float soak=clamp(B.g/max(B.r,.02),0.,1.), under=smoothstep(TH,.9,r); vec2 q=w/9.; float d=length(fract(q+vec2(.5*mod(floor(q.y),2.),0.))-.5), quilt=smoothstep(.16,.08,d), edge=smoothstep(.9,.55,B.r);
    float hx=hgt(texture(uA,(c+vec2(.5,0.))/uCells).r)-hgt(texture(uA,(c-vec2(.5,0.))/uCells).r), hy=hgt(texture(uA,(c+vec2(0.,.5))/uCells).r)-hgt(texture(uA,(c-vec2(0.,.5))/uCells).r); vec3 N=normalize(vec3(-hx*.5+(n2-.5)*.25,-hy*.5+(n1-.5)*.25,1.)); float s=.72+.36*dot(N,L);
    vec3 p=mix(vec3(1.,.985,.94),vec3(.62,.40,.18),smoothstep(.25,1.,soak+(.35*under+.25*(n1-.5))*smoothstep(0.,.3,soak))*.85)*s*(1.-.10*quilt)*(1.-.16*edge); acc=vec4(p,1.)*pc+acc*(1.-pc); }
  if(uShow>.5){ ivec2 i=ivec2(c); vec4 a=texelFetch(uA,i,0),b=texelFetch(uB,i,0); vec2 f=fract(c); float ln=step(.9,max(f.x,f.y)); vec3 k=a.r*255.>${(TRIP - 0.5).toFixed(1)}&&b.r<.5?vec3(1.,.1,.2):a.r>0.?vec3(1.,.9,.1):vec3(.2,.6,1.); float q=a.r*255.>${(TRIP - 0.5).toFixed(1)}&&b.r<.5?.45:a.r>0.?.25:.0; q=max(q,ln*.3); acc=vec4(k,1.)*q+acc*(1.-q); }
  o=acc; }`;

/** shade of a cell by whose it is (game/catalog WHO, the low three bits): first friend, second, robot, beetle, the mop's bank, soaked paper */
const SHADE = [0, 255, 128, 150, 60, 40, 0, 0];
export function createMuck(gl, H, canvas) {
  const P = H.program('muck', FS, VS), vao = gl.createVertexArray(), buf = gl.createBuffer(), api = { tex: null, draws: 0, tiles: 0, rows: 0, show: false, k: 6 }; let F = null, A = null, B = null, a = null, b = null, lit = null, list = null, was = false;
  gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 8, 0); gl.vertexAttribDivisor(0, 1); gl.bindVertexArray(null);
  const drop = () => { if (lit) { gl.deleteTexture(lit.tex); gl.deleteFramebuffer(lit.fb); lit = null; } };
  function size() {
    if (!F) return; const w = canvas.width, k = w < 700 ? 4 : w < 1500 ? 6 : 8; if (lit && lit.k === k && lit.F === F) return; drop(); const W = F.cols * k, Hh = F.rows * k, tex = H.tex(W, Hh, gl.RGBA8), fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); lit = { tex, fb, w: W, h: Hh, k, F }; api.tex = tex; api.k = k; F.markAll();
  }
  Object.assign(api, {
    set(field) {
      if (F !== field) { F = field; for (const t of [A, B]) if (t) gl.deleteTexture(t); A = H.tex(F.cols, F.rows, gl.RGBA8); B = H.tex(F.cols, F.rows, gl.RGBA8); a = new Uint8Array(F.cols * F.rows * 4); b = new Uint8Array(F.cols * F.rows * 4); list = new Float32Array(F.tile.length * 2); gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, list.byteLength, gl.DYNAMIC_DRAW); gl.bindVertexArray(null); drop(); }
      size(); F.markAll();
    },
    resize() { size(); },
    /** send up what changed and light it again. Leaves its own target bound: the caller puts the screen back */
    flush() {
      api.draws = api.tiles = api.rows = 0; if (!F) return; if (api.show !== was) { was = api.show; F.markAll(); } const { cols, rows, dirty, tile, amt, wet, who, paper, burn, hard } = F; let n = 0; for (let t = 0; t < tile.length; t++) if (tile[t]) { list[n * 2] = t % F.tileCols; list[n * 2 + 1] = (t / F.tileCols) | 0; n++; tile[t] = 0; } if (!n) return;
      gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
      for (let y = 0; y < rows;) {
        if (!dirty[y]) { y++; continue; } const y0 = y; while (y < rows && dirty[y]) {
          dirty[y] = 0; for (let i = y * cols, e = i + cols, o = i * 4; i < e; i++, o += 4) { const v = amt[i], q = who[i], p = paper[i]; a[o] = v; if (v) { a[o + 1] = v * wet[i] / 255; a[o + 2] = v * SHADE[q & 7] / 255; a[o + 3] = q & 16 ? v : 0; } else a[o + 1] = a[o + 2] = a[o + 3] = 0; b[o] = p ? 255 : 0; b[o + 1] = p ? 255 - p : 0; b[o + 2] = burn[i]; b[o + 3] = hard[i] ? 255 : 0; } y++;
        }
        gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, A); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, y0, cols, y - y0, gl.RGBA, gl.UNSIGNED_BYTE, a, y0 * cols * 4); gl.bindTexture(gl.TEXTURE_2D, B); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, y0, cols, y - y0, gl.RGBA, gl.UNSIGNED_BYTE, b, y0 * cols * 4); api.rows += y - y0;
      }
      gl.bindFramebuffer(gl.FRAMEBUFFER, lit.fb); gl.viewport(0, 0, lit.w, lit.h); gl.disable(gl.BLEND); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, list, 0, n * 2);
      P.use().tex('uA', A).tex('uB', B).f2('uCells', cols, rows).f2('uBox', TILE, 3).f1('uK', lit.k).f1('uShow', api.show ? 1 : 0); gl.bindVertexArray(vao); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n); gl.bindVertexArray(null); api.draws = 1; api.tiles = n;
    },
  });
  return api;
}
