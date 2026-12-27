// Scraggle Band art kit: palette, a tiny SVG drawing kit, the ink-wobble filters and the
// data-URL wrapper. Pure string building: no DOM, no imports from the rest of the app.

export const INK = '#1A1023', PAPER = '#FFF8E7', VIO = '#2B1055', PUR = '#7C3AED', MID = '#5B2A9D',
  LIL = '#C4B5FD', PINK = '#FF4FA3', YEL = '#FFD23F', MINT = '#3DDC97', SKY = '#38BDF8', TAN = '#FF8A3D',
  W = '#fff', ROSE = '#E0257F';

// ---------- seeded scribble randomness (so every drawing is identical on every run) ----------
let _s = 7;
export const seed = (n) => { _s = n; };
export const rnd = () => { _s = (_s * 16807) % 2147483647; return _s / 2147483647; };
export const f1 = (n) => Math.round(n * 10) / 10;

// ---------- primitives ----------
export const p = (d, f, w = 3.2) => `<path d="${d}" fill="${f || 'none'}" stroke="${INK}" stroke-width="${w}"/>`;
export const ln = (d, w = 1.5, c = INK) => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}"/>`;
export const cl = (d, c, w = 3) => ln(d, w, c);
export const e = (cx, cy, rx, ry, f, w = 2.6) =>
  `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="${f}" stroke="${INK}" stroke-width="${w}"/>`;
export const dot = (cx, cy, r, f = INK) => `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${f}"/>`;
export const limb = (d, c, w = 8) => ln(d, w + 5.4) + ln(d, w, c);
export const g = (t, inner) => `<g transform="${t}">${inner}</g>`;
export const pick = (k, a, b, c) => (k === 1 ? b : k === 2 ? c : a);

export function hatch(x, y, n, step, len, ang = 65, w = 1.3, col = INK) {
  const a = ang * Math.PI / 180, cx = Math.cos(a), sy = Math.sin(a);
  let d = '';
  for (let i = 0; i < n; i++) {
    const l = len * (0.5 + 0.5 * rnd()), px = x + i * step + (rnd() - 0.5) * step * 0.5, py = y + (rnd() - 0.5) * 2.4;
    d += `M${f1(px)} ${f1(py)}l${f1(cx * l)} ${f1(sy * l)}`;
  }
  return ln(d, w, col);
}
export const xhatch = (x, y, n, step, len, w = 1.2, col = INK) =>
  hatch(x, y, n, step, len, 62, w, col) + hatch(x + len * 0.45, y, n, step, len, 118, w, col);

// lumpy closed blob path
export function blob(cx, cy, rx, ry, n, jit) {
  const pts = [];
  for (let i = 0; i < n; i++) {
    const a = i / n * 6.2832, r = 1 + (rnd() - 0.5) * jit;
    pts.push([cx + Math.cos(a) * rx * r, cy + Math.sin(a) * ry * r]);
  }
  let d = `M${f1(pts[0][0])} ${f1(pts[0][1])}`;
  for (let i = 1; i <= n; i++) {
    const a = pts[i - 1], b = pts[i % n], mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2;
    d += `Q${f1(mx + (mx - cx) * 0.36)} ${f1(my + (my - cy) * 0.36)} ${f1(b[0])} ${f1(b[1])}`;
  }
  return d + 'Z';
}

// spiky fur / quill outline. Angles in degrees, clockwise from 3 o'clock (screen coordinates).
// Goes from a0 to a1 with n tips; valleys on (rx1, ry1), tips on (rx2, ry2). Closed with a straight line.
export function spikes(cx, cy, rx1, ry1, rx2, ry2, n, a0 = 0, a1 = 360, jit = 0.12) {
  const full = Math.abs(a1 - a0) >= 360;
  const at = (deg, rx, ry) => {
    const a = deg * Math.PI / 180;
    return `${f1(cx + Math.cos(a) * rx)} ${f1(cy + Math.sin(a) * ry)}`;
  };
  const stepA = (a1 - a0) / n;
  let d = 'M' + at(a0, rx1, ry1);
  for (let i = 0; i < n; i++) {
    const k = 1 + (rnd() - 0.5) * jit * 2, lean = (rnd() - 0.5) * stepA * 0.5;
    d += 'L' + at(a0 + (i + 0.5) * stepA + lean, rx2 * k, ry2 * k);
    if (!(full && i === n - 1)) d += 'L' + at(a0 + (i + 1) * stepA, rx1, ry1);
  }
  return d + 'Z';
}

// a little eighth note (a drawing, not a glyph)
export const note = (x, y, s = 1, c = INK) => g(`translate(${x} ${y}) scale(${s})`,
  `<ellipse cx="0" cy="0" rx="3.6" ry="2.8" fill="${c}" transform="rotate(-20)"/>` + ln('M3 -1 L3 -13 Q8 -11 8 -6', 1.8, c));

// 5-point star path centred on (x, y)
export function starPath(x, y, r, r2 = r * 0.45, rot = -90) {
  let d = '';
  for (let i = 0; i < 10; i++) {
    const a = (rot + i * 36) * Math.PI / 180, rr = i % 2 ? r2 : r;
    d += (i ? 'L' : 'M') + f1(x + Math.cos(a) * rr) + ' ' + f1(y + Math.sin(a) * rr);
  }
  return d + 'Z';
}

// ---------- faces: every one happy, sleepy, dopey or silly ----------
// open eye: white ball, pupil pushed (px, py) off centre, a shine dot on big pupils
export const eye = (cx, cy, rx, ry, px = 0, py = 0, pr = 3) =>
  e(cx, cy, rx, ry, W, 2.6) + dot(f1(cx + px), f1(cy + py), pr) +
  (pr >= 3 ? dot(f1(cx + px - pr * 0.32), f1(cy + py - pr * 0.36), f1(pr * 0.3), W) : '');

// heavy sleepy eyelid: covers the top `frac` of an eye
export function lid(cx, cy, rx, ry, col, frac = 0.5, sag = 1.8) {
  rx += 0.7; ry += 0.7;
  const yl = cy - ry + 2 * ry * frac, xw = rx * Math.sqrt(Math.max(0, 1 - ((yl - cy) / ry) ** 2));
  return p(`M${f1(cx - xw)} ${f1(yl)}A${f1(rx)} ${f1(ry)} 0 ${frac > 0.5 ? 1 : 0} 1 ${f1(cx + xw)} ${f1(yl)}Q${cx} ${f1(yl + sag)} ${f1(cx - xw)} ${f1(yl)}Z`, col, 2.4);
}
export const sleepy = (cx, cy, rx, ry, px, py, pr, col, frac = 0.52, sag = 1.8) =>
  eye(cx, cy, rx, ry, px, py, pr) + lid(cx, cy, rx, ry, col, frac, sag);

// "^" eye, squeezed shut with joy
export const joy = (cx, cy, w, sw = 2.8, c = INK) =>
  ln(`M${f1(cx - w)} ${f1(cy + w * 0.4)}Q${cx} ${f1(cy - w * 1.1)} ${f1(cx + w)} ${f1(cy + w * 0.4)}`, sw, c);
// "u" eye, peacefully asleep, with two lashes
export const snooze = (cx, cy, w, sw = 2.6, c = INK) =>
  ln(`M${f1(cx - w)} ${f1(cy - w * 0.25)}Q${cx} ${f1(cy + w * 0.9)} ${f1(cx + w)} ${f1(cy - w * 0.25)}`, sw, c) +
  ln(`M${f1(cx - w * 0.55)} ${f1(cy + w * 0.28)}l${f1(-w * 0.25)} ${f1(w * 0.4)}M${f1(cx + w * 0.55)} ${f1(cy + w * 0.28)}l${f1(w * 0.25)} ${f1(w * 0.4)}`, 1.3, c);

export const blush = (cx, cy, rx = 5.5, ry = 3.6, c = PINK, o = 0.6) =>
  `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="${c}" opacity="${o}"/>` +
  ln(`M${f1(cx - rx * 0.45)} ${f1(cy - ry * 0.5)}l-1.2 ${f1(ry)}M${f1(cx + rx * 0.2)} ${f1(cy - ry * 0.5)}l-1.2 ${f1(ry)}`, 0.9);

const quad = (x1, y1, cx, cy, x2, y2) => (u) =>
  [(1 - u) * (1 - u) * x1 + 2 * u * (1 - u) * cx + u * u * x2, (1 - u) * (1 - u) * y1 + 2 * u * (1 - u) * cy + u * u * y2];

// closed smile from corner to corner, sagging by d, with little cheek ticks
export function grin(x1, y1, x2, y2, d, w = 2.6) {
  const mx = (x1 + x2) / 2, my = (y1 + y2) / 2;
  return ln(`M${x1} ${y1}Q${f1(mx)} ${f1(my + 2 * d)} ${x2} ${y2}`, w) +
    ln(`M${f1(x1 - 1.6)} ${f1(y1 - 2.4)}q-1.6 2.2 0.6 4.2M${f1(x2 + 1.6)} ${f1(y2 - 2.4)}q1.6 2.2 -0.6 4.2`, 1.3);
}

// big open laughing mouth: dark inside, a pink tongue, and at most a couple of square gap teeth
export function laugh(x1, y1, x2, y2, d, o = {}) {
  const { t = d * 0.14, tongue = true, teeth = [], fill = VIO, w = 2.4, tc = PINK } = o;
  const mx = (x1 + x2) / 2, my = (y1 + y2) / 2, cbx = mx, cby = my + 2 * d, cty = my + 2 * t;
  const B = quad(x1, y1, cbx, cby, x2, y2), T = quad(x1, y1, mx, cty, x2, y2);
  const out = `M${x1} ${y1}Q${f1(cbx)} ${f1(cby)} ${x2} ${y2}Q${f1(mx)} ${f1(cty)} ${x1} ${y1}Z`;
  let s = p(out, fill, w);
  if (tongue) {
    const u0 = 0.22, u1 = 0.78, a = B(u0), b = B(u1);
    // control point of the sub-curve (the quadratic's blossom)
    const bl = (v0, c, v1) => (1 - u0) * (1 - u1) * v0 + ((1 - u0) * u1 + u0 * (1 - u1)) * c + u0 * u1 * v1;
    s += p(`M${f1(a[0])} ${f1(a[1])}Q${f1(bl(x1, cbx, x2))} ${f1(bl(y1, cby, y2))} ${f1(b[0])} ${f1(b[1])}Q${f1(mx)} ${f1(my + d * 0.22)} ${f1(a[0])} ${f1(a[1])}Z`, tc, 1.3);
    s += ln(`M${f1(mx)} ${f1(my + d * 0.62)}v${f1(d * 0.22)}`, 1);
    s += ln(out, w);
  }
  const tw = Math.abs(x2 - x1) * 0.15, th = d * 0.4;
  for (const u of teeth) {
    const l = T(u - 0.075), r = T(u + 0.075);
    s += p(`M${f1(l[0])} ${f1(l[1] - 0.4)}v${f1(th)}q${f1(tw / 2)} ${f1(th * 0.3)} ${f1(r[0] - l[0])} ${f1(r[1] - l[1])}V${f1(r[1] - 0.4)}Z`, W, 1.3);
  }
  return s;
}

// closed smile with the tongue poking out (a "blep") at position u along the smile
export function blep(x1, y1, x2, y2, d, u = 0.5, tw = 8, th = 8, w = 2.6) {
  const mx = (x1 + x2) / 2, my = (y1 + y2) / 2, B = quad(x1, y1, mx, my + 2 * d, x2, y2);
  const du = tw / 2 / Math.abs(x2 - x1), a = B(u - du), b = B(u + du), cx = (a[0] + b[0]) / 2, cy = (a[1] + b[1]) / 2;
  return p(`M${f1(a[0])} ${f1(a[1])}Q${f1(a[0] - 0.6)} ${f1(cy + th)} ${f1(cx)} ${f1(cy + th)}Q${f1(b[0] + 0.6)} ${f1(cy + th)} ${f1(b[0])} ${f1(b[1])}Z`, PINK, 1.6) +
    ln(`M${f1(cx)} ${f1(cy + 1)}v${f1(th * 0.55)}`, 1) + grin(x1, y1, x2, y2, d, w);
}

// one or two square buck teeth hanging from a point
export const tooth = (x, y, tw = 5, th = 5) => p(`M${x} ${y}v${th}q${f1(tw / 2)} ${f1(th * 0.32)} ${tw} 0v${-th}Z`, W, 1.3);

// ---------- filters (live inside each image, rasterised once by the browser) ----------
// wobbly double-printed ink line for full-body poses (pose units)
export const F_INK = `<filter id="ink" x="-15%" y="-15%" width="130%" height="130%" color-interpolation-filters="sRGB">
<feTurbulence type="fractalNoise" baseFrequency="0.03" numOctaves="2" seed="3" result="n1"/>
<feDisplacementMap in="SourceGraphic" in2="n1" scale="5.6" xChannelSelector="R" yChannelSelector="G" result="a"/>
<feTurbulence type="fractalNoise" baseFrequency="0.06" numOctaves="1" seed="12" result="n2"/>
<feDisplacementMap in="SourceGraphic" in2="n2" scale="3.8" xChannelSelector="G" yChannelSelector="B" result="b"/>
<feMerge><feMergeNode in="b"/><feMergeNode in="a"/></feMerge></filter>`;

// die-cut sticker: wobbly ink, paper border, ink edge, hard offset shadow (head-sticker units)
export const F_STK = `<filter id="stk" x="-25%" y="-25%" width="150%" height="150%" color-interpolation-filters="sRGB">
<feTurbulence type="fractalNoise" baseFrequency="0.048" numOctaves="2" seed="7" result="n1"/>
<feDisplacementMap in="SourceGraphic" in2="n1" scale="4.2" xChannelSelector="R" yChannelSelector="G" result="a"/>
<feTurbulence type="fractalNoise" baseFrequency="0.095" numOctaves="1" seed="21" result="n2"/>
<feDisplacementMap in="SourceGraphic" in2="n2" scale="2.5" xChannelSelector="G" yChannelSelector="B" result="b"/>
<feMerge result="g"><feMergeNode in="b"/><feMergeNode in="a"/></feMerge>
<feColorMatrix in="g" type="matrix" values="0 0 0 0 1  0 0 0 0 .973  0 0 0 0 .906  0 0 0 1 0" result="w"/>
<feMorphology in="w" operator="dilate" radius="2.9" result="border"/>
<feColorMatrix in="border" type="matrix" values="0 0 0 0 .102  0 0 0 0 .063  0 0 0 0 .137  0 0 0 1 0" result="k"/>
<feMorphology in="k" operator="dilate" radius="1.2" result="cut"/>
<feOffset in="cut" dx="1.9" dy="2.4" result="sh"/>
<feMerge><feMergeNode in="sh"/><feMergeNode in="cut"/><feMergeNode in="border"/><feMergeNode in="g"/></feMerge></filter>`;

// gentle wobble for the big backdrops (backdrop units)
export const F_WOB = `<filter id="wob" x="-3%" y="-3%" width="106%" height="106%" color-interpolation-filters="sRGB">
<feTurbulence type="fractalNoise" baseFrequency="0.013" numOctaves="2" seed="3"/>
<feDisplacementMap in="SourceGraphic" scale="13" xChannelSelector="R" yChannelSelector="G"/></filter>`;

// ---------- output ----------
export const svgDoc = (vb, inner, attrs = '') => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vb}"${attrs}>${inner}</svg>`;
export const toURL = (svg) => 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg.replace(/\n\s*/g, ''));

const memo = new Map();
export function cached(key, make) {
  if (!memo.has(key)) memo.set(key, make());
  return memo.get(key);
}

// ================================================================ CLAY (PooToones)
// A little relief press. A picture is a list of pieces, each a flat shape cut from clay; they are laid one
// on another, every piece with thumb-rounded edges, and the pile is lit once from the upper left. It is a
// heightfield, not a scene: WebGL2, one small draw per piece, a few milliseconds for an icon.
//
//   press({ w, h, x, y, px, pieces, ... }) -> <canvas>, or null where WebGL2 (or half-float targets) is missing
//     w, h     size of the picture in its own units; x, y: where its left top corner is; px: pixels per unit
//     pieces   [{ d: path data, m: [a,b,c,d,e,f] | undefined, c: '#rrggbb', w: 0 | line width, t, r, ... }]
//         w      0: the shape is filled. Otherwise the path is a rolled coil this wide.
//         grow   a filled shape is this much fatter all round (its line width), which also rounds its corners
//         t      how thick the piece is; r: how round its edge is (both in units)
//         cut    pressed INTO what lies under it instead of laid on top (t is the depth)
//         gloss  0..1 glaze; glow 0..1 shines by itself; lump 0..1 how uneven the thumb left it; o: opacity of its colour
//         parts  instead of d, m, w, grow: several shapes pressed into one piece
//         box    [x0, y0, x1, y1] what it covers, if known (saves work on a big picture)
//     clear    transparent where there is no clay, with a soft contact shadow (icons). Otherwise the
//              pieces must cover the picture.
//     light    { key, sky, ground: [r,g,b], lamps: [{ x, y, z, c: [r,g,b], reach }] }
//   A piece always lies level: how high it lies is measured once under it, so nothing underneath shows
//   through it as a lump.
export const CLAY = {
  ink: '#432536', paper: '#F6EBD6', oat: '#DCC6A2', white: '#FBF5E9', teal: '#1E9196', tealD: '#0F5F69', mint: '#6CC08C', sky: '#3D9DC8', leaf: '#5D9C52', lime: '#A9C64C',
  pink: '#F0307F', rose: '#E07A93', blush: '#F3B3BC', plum: '#73397A', aub: '#472149', lil: '#BC97CC', choc: '#6B3B26', wal: '#96603C', caramel: '#C98F5C', gold: '#F8BC34', tan: '#E27B3A', red: '#D93A32', iron: '#75808C',
};
const VERT = `#version 300 es
precision highp float; uniform sampler2D tM,tB,tH; uniform vec4 uBox; uniform vec2 uRes; uniform float uLay; flat out float vBase;
void main(){ vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2); gl_Position=vec4(p*2.-1.,0.,1.); vBase=0.;
 if(uLay>.5){ float s=0.,n=0.,hi=0.; for(int j=0;j<7;j++)for(int i=0;i<7;i++){ vec2 q=(vec2(i,j)+.5)/7.; if(textureLod(tM,q,0.).a>.5){ float h=textureLod(tH,(uBox.xy+q*uBox.zw)/uRes,0.).r; s+=h; n+=1.; hi=max(hi,h);} } vBase=n>0.?mix(s/n,hi,.7):0.; } }`;
const NOISE = `
float hash(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y); }
float fbm(vec2 p){ return vn(p)*.55+vn(p*2.03+7.1)*.28+vn(p*4.1+3.7)*.17; }`;
const HEAD = '#version 300 es\nprecision highp float; precision highp sampler2D;\n';
const PASS = {
  blur: HEAD + `uniform sampler2D tM; uniform vec2 uStep,uSize,uIn; uniform float uOne; out vec4 o; void main(){ vec2 u=gl_FragCoord.xy/uSize; float s=0.,w=0.;
 for(int i=-20;i<=20;i++){ float g=exp(-float(i*i)/128.); vec2 q=(gl_FragCoord.xy+uStep*float(i)); vec4 t=vec4(0.); if(uOne>.5||(q.x>0.&&q.y>0.&&q.x<uSize.x&&q.y<uSize.y)) t=texture(tM,q/uIn); s+=(uOne>.5?t.r:t.a)*g; w+=g; } o=vec4(s/w); }`,
  lay: HEAD + NOISE + `uniform sampler2D tM,tB,tC,tH; uniform vec4 uBox; uniform vec2 uRes,uBs; uniform vec3 uCol; uniform float uT,uCut,uGloss,uGlow,uLump,uPx,uO,uSeed; flat in float vBase; layout(location=0) out vec4 oC; layout(location=1) out vec4 oH;
void main(){ vec2 q=gl_FragCoord.xy-uBox.xy; float m=texture(tM,q/uBox.zw).a, b=texture(tB,q/uBs).r; ivec2 ip=ivec2(gl_FragCoord.xy); vec4 C=texelFetch(tC,ip,0), H=texelFetch(tH,ip,0);
 float k=clamp((b-.44)*1.95,0.,1.), pr=sqrt(max(0.,1.-(1.-k)*(1.-k))); vec2 u=gl_FragCoord.xy/uPx; float n=fbm(u*.11+uSeed)-.5, n2=fbm(u*.035+uSeed*1.7)-.5;
 float h=uCut>.5?H.r-uT*pr:vBase+uT*pr*(1.+uLump*n*.55); vec3 col=uCol*(1.+n*.10+n2*.12);
 float a=m*uO; oC=vec4(mix(C.rgb,col,a),max(C.a,m)); oH=vec4(mix(H.r,h,m),mix(H.g,uGloss,m),mix(H.b,uGlow,m),1.); }`,
  light: HEAD + NOISE + `uniform sampler2D tC,tH,tB1,tB2; uniform vec2 uRes,uOrg; uniform float uPx,uClear,uPrint,uDeep; uniform vec3 uKey,uSky,uGround; uniform int uLn; uniform vec4 uLp[8]; uniform vec3 uLc[8]; out vec4 o;
float hh(vec2 p){ return texture(tH,p/uRes).r; }
// fingerprints: patches of whorls, here and there, and a fine grain
float mark(vec2 u){ vec2 c=floor(u/17.),f=u-c*17.; float r=hash(c+3.1); vec2 at=vec2(hash(c+1.7),hash(c+9.2))*17.; vec2 d=f-at; float an=r*6.28; d=mat2(cos(an),sin(an),-sin(an),cos(an))*d; d.x*=.62; float L=length(d+vec2(0.,3.)); float rid=sin(L*4.4+vn(u*.5)*2.2); float win=smoothstep(8.5,2.,length(f-8.5))*step(.35,r); return rid*win*.062+(fbm(u*1.2)-.5)*.17+(vn(u*5.2)-.5)*.045; }
void main(){ vec2 p=gl_FragCoord.xy; vec4 C=texelFetch(tC,ivec2(p),0),H=texelFetch(tH,ivec2(p),0); vec2 u=vec2(p.x,uRes.y-p.y)/uPx+uOrg; float e=max(1.,uPx*.16);
 float hx=(hh(p+vec2(e,0.))-hh(p-vec2(e,0.)))/(2.*e/uPx), hy=(hh(p+vec2(0.,e))-hh(p-vec2(0.,e)))/(2.*e/uPx); vec2 ms=u/uDeep; float q=.30; float mx=mark(ms+vec2(q,0.))-mark(ms-vec2(q,0.)), my=mark(ms-vec2(0.,q))-mark(ms+vec2(0.,q)); vec2 mk=vec2(mx,my)/(2.*q)*uPrint*C.a;
 float sm=1.-H.g*.75; vec3 N=normalize(vec3(-hx-mk.x*sm,-hy-mk.y*sm,1.)); vec3 L=normalize(vec3(-.55,.62,.72)); float h0=H.r;
 float occ=0.; vec2 dir=normalize(L.xy); float sl=L.z/length(L.xy); float far=uDeep*9.; float jit=hash(p)*.6+.4; for(int i=0;i<16;i++){ float s=far*pow((float(i)+jit)/16.,1.6)+.25; float d=hh(p+dir*s*uPx)-(h0+s*sl); occ=max(occ,smoothstep(-.10*uDeep,.9*uDeep,d)*(1.-s/far*.55)); }
 float b1=texture(tB1,p/uRes).r,b2=texture(tB2,p/uRes).r; float ao=1./(1.+max(0.,b1-h0)*.62/uDeep+max(0.,b2-h0)*.34/uDeep); float ridge=clamp((h0-b1)*.10/uDeep,-.1,.14);
 if(uClear>.5&&C.a<.004){ float s=clamp(max(occ*.55,(1.-ao)*.75),0.,.62); o=vec4(vec3(.16,.06,.13)*s,s); return; }
 float nl=dot(N,L); float dif=clamp(nl*.86+.14,0.,1.); vec3 A=pow(max(C.rgb,0.),vec3(2.2)); vec3 li=uKey*dif*(1.-occ*.80)+mix(uGround,uSky,clamp(N.y*.5+.5,0.,1.))*ao; vec3 pos=vec3(u,h0);
 for(int i=0;i<uLn;i++){ vec3 d=vec3(uLp[i].xy,uLp[i].z+h0*.0)-pos; d.y=-d.y; float D=length(d); float at=1./(1.+pow(D/uLp[i].w,2.)*4.); li+=uLc[i]*at*clamp(dot(N,d/max(D,.01))*.75+.25,0.,1.)*mix(1.,ao,.6); }
 vec3 Hf=normalize(L+vec3(0.,0.,1.)); float ns=max(dot(N,Hf),0.); float sp=pow(ns,mix(14.,90.,H.g))*mix(.055,.75,H.g)*(1.-occ); vec3 col=A*li*(1.+ridge)+uKey*sp*.8; col+=A*pow(1.-max(N.z,0.),2.)*.25*uSky; col=mix(col,A*1.9+A*A*1.2,H.b);
 col=col/(1.+max(vec3(0.),col-.75)*.55); col=pow(clamp(col,0.,1.),vec3(1./2.2)); float al=C.a; if(uClear>.5){ float s=clamp(max(occ*.55,(1.-ao)*.75),0.,.62)*(1.-al); o=vec4(col*al+vec3(.16,.06,.13)*s,al+s); } else o=vec4(col,1.); }`,
};
let G = null, noGL = false;
function openPress() {
  if (G || noGL || typeof document === 'undefined') return G;
  const cv = document.createElement('canvas'), gl = cv.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, preserveDrawingBuffer: true });
  if (!gl || !(gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'))) { noGL = true; return null; }
  try {
    const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; };
    const progs = {};
    for (const k of Object.keys(PASS)) {
      const P = gl.createProgram(); gl.attachShader(P, sh(gl.VERTEX_SHADER, VERT)); gl.attachShader(P, sh(gl.FRAGMENT_SHADER, PASS[k])); gl.linkProgram(P);
      if (!gl.getProgramParameter(P, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(P));
      const at = new Map(); progs[k] = { P, u: (n) => { if (!at.has(n)) at.set(n, gl.getUniformLocation(P, n)); return at.get(n); } };
    }
    G = { cv, gl, progs, size: '', mask: document.createElement('canvas') };
    cv.addEventListener('webglcontextlost', () => { G = null; });
  } catch (err) { console.warn('[clay] no press:', err?.message); noGL = true; }
  return G;
}
/** The press takes a graphics context; close it when a batch is done (the next press() opens a new one). */
export function closePress() { if (!G) return; const { gl } = G; G = null; gl.getExtension('WEBGL_lose_context')?.loseContext(); }
const hex3 = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16) / 255);

export function press(o) {
  const g = openPress();
  if (!g) return null;
  const { gl, progs, cv, mask } = g, px = o.px, ox = o.x ?? 0, oy = o.y ?? 0, W = Math.round(o.w * px), Hh = Math.round(o.h * px), tex = (w, h, f = gl.RGBA8, n) => {
    const t = n ?? gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, f, w, h);
    for (const q of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, q, gl.LINEAR);
    for (const q of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, q, gl.CLAMP_TO_EDGE);
    return t;
  };
  const fbo = (...ts) => { const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); ts.forEach((t, i) => gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, t, 0)); gl.drawBuffers(ts.map((_, i) => gl.COLOR_ATTACHMENT0 + i)); return f; };
  if (g.size !== `${W}x${Hh}`) {
    for (const t of g.texs ?? []) gl.deleteTexture(t);
    for (const f of g.fbos ?? []) gl.deleteFramebuffer(f);
    const HF = gl.RGBA16F, C = tex(W, Hh), H = tex(W, Hh, HF), C0 = tex(W, Hh), H0 = tex(W, Hh, HF), a = tex(W, Hh, HF), b = tex(W, Hh, HF), a1 = tex(W, Hh, HF), a2 = tex(W, Hh, HF);
    g.texs = [C, H, C0, H0, a, b, a1, a2]; g.t = { C, H, C0, H0, a, b, a1, a2 };
    g.f = { pile: fbo(C, H), a: fbo(a), b: fbo(b), a1: fbo(a1), a2: fbo(a2) }; g.fbos = Object.values(g.f);
    gl.bindFramebuffer(gl.FRAMEBUFFER, g.f.pile);
    if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) { noGL = true; G = null; return null; }
    g.size = `${W}x${Hh}`; cv.width = W; cv.height = Hh;
  }
  const { t, f } = g, bind = (i, x) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, x); }, use = (k, maps) => { const p = progs[k]; gl.useProgram(p.P); gl.uniform1f(p.u('uLay'), k === 'lay' ? 1 : 0); let i = 0; for (const [n, x] of Object.entries(maps)) { bind(i, x); gl.uniform1i(p.u(n), i++); } return p; };
  const tri = () => gl.drawArrays(gl.TRIANGLES, 0, 3);
  gl.disable(gl.BLEND); gl.disable(gl.SCISSOR_TEST);
  gl.bindFramebuffer(gl.FRAMEBUFFER, f.pile); gl.viewport(0, 0, W, Hh); gl.clearBufferfv(gl.COLOR, 0, [0, 0, 0, 0]); gl.clearBufferfv(gl.COLOR, 1, [0, 0, 0, 0]);
  const tM = gl.createTexture(), ctx = mask.getContext('2d');
  let n = 0;
  for (const q of o.pieces) {
    n++;
    const r = Math.max(0.02, q.r), pad = (q.w || q.grow || 0) / 2 + r + 2 / px, bx = q.box ?? [ox, oy, ox + o.w, oy + o.h];
    const x0 = Math.max(0, Math.floor((bx[0] - pad - ox) * px)), y0 = Math.max(0, Math.floor((bx[1] - pad - oy) * px)), x1 = Math.min(W, Math.ceil((bx[2] + pad - ox) * px)), y1 = Math.min(Hh, Math.ceil((bx[3] + pad - oy) * px)), bw = x1 - x0, bh = y1 - y0;
    if (bw < 1 || bh < 1) continue;
    if (mask.width !== bw || mask.height !== bh) { mask.width = bw; mask.height = bh; } else { ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, bw, bh); }
    for (const z of q.parts ?? [q]) {
      ctx.setTransform(px, 0, 0, px, -ox * px - x0, -oy * px - y0); if (z.m) ctx.transform(...z.m);
      ctx.lineCap = z.cap ?? 'round'; ctx.lineJoin = 'round'; ctx.fillStyle = ctx.strokeStyle = '#fff';
      const P = new Path2D(z.d);
      if (z.w) { ctx.lineWidth = z.w; ctx.stroke(P); } else { ctx.fill(P); if (z.grow) { ctx.lineWidth = z.grow; ctx.stroke(P); } }
    }
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tM); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, mask);
    for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.LINEAR);
    for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    const st = Math.max(r * px * 0.065, 0.06);
    gl.viewport(0, 0, bw, bh);
    let p = use('blur', { tM }); gl.uniform2f(p.u('uSize'), bw, bh); gl.uniform2f(p.u('uIn'), bw, bh); gl.uniform1f(p.u('uOne'), 0); gl.uniform2f(p.u('uStep'), st, 0); gl.bindFramebuffer(gl.FRAMEBUFFER, f.a); tri();
    p = use('blur', { tM: t.a }); gl.uniform2f(p.u('uSize'), bw, bh); gl.uniform2f(p.u('uIn'), W, Hh); gl.uniform2f(p.u('uStep'), 0, st); gl.bindFramebuffer(gl.FRAMEBUFFER, f.b); tri();
    const by = Hh - y1;
    gl.bindFramebuffer(gl.FRAMEBUFFER, f.pile); gl.activeTexture(gl.TEXTURE0);
    gl.readBuffer(gl.COLOR_ATTACHMENT0); gl.bindTexture(gl.TEXTURE_2D, t.C0); gl.copyTexSubImage2D(gl.TEXTURE_2D, 0, x0, by, x0, by, bw, bh);
    gl.readBuffer(gl.COLOR_ATTACHMENT1); gl.bindTexture(gl.TEXTURE_2D, t.H0); gl.copyTexSubImage2D(gl.TEXTURE_2D, 0, x0, by, x0, by, bw, bh);
    p = use('lay', { tM, tB: t.b, tC: t.C0, tH: t.H0 }); const u = p.u;
    gl.uniform4f(u('uBox'), x0, by, bw, bh); gl.uniform2f(u('uRes'), W, Hh); gl.uniform2f(u('uBs'), W, Hh); gl.uniform3f(u('uCol'), ...hex3(q.c)); gl.uniform1f(u('uT'), q.t); gl.uniform1f(u('uCut'), q.cut ? 1 : 0);
    gl.uniform1f(u('uGloss'), q.gloss ?? 0.12); gl.uniform1f(u('uGlow'), q.glow ?? 0); gl.uniform1f(u('uLump'), q.lump ?? 0.5); gl.uniform1f(u('uPx'), px * (o.deep ?? 1)); gl.uniform1f(u('uO'), q.o ?? 1); gl.uniform1f(u('uSeed'), n * 3.17);
    gl.viewport(x0, by, bw, bh); tri();
  }
  gl.deleteTexture(tM);
  // how high it is round about: two soft copies of the relief, for the dark in the corners
  const deep = o.deep ?? 1;
  gl.viewport(0, 0, W, Hh);
  for (const [rad, out] of [[1.5, f.a1], [5, f.a2]]) {
    const st = Math.max(0.1, rad * deep * px * 0.065);
    let p = use('blur', { tM: t.H }); gl.uniform1f(p.u('uOne'), 1); gl.uniform2f(p.u('uSize'), W, Hh); gl.uniform2f(p.u('uIn'), W, Hh); gl.uniform2f(p.u('uStep'), st, 0); gl.bindFramebuffer(gl.FRAMEBUFFER, f.a); tri();
    p = use('blur', { tM: t.a }); gl.uniform2f(p.u('uStep'), 0, st); gl.bindFramebuffer(gl.FRAMEBUFFER, out); tri();
  }
  const p = use('light', { tC: t.C, tH: t.H, tB1: t.a1, tB2: t.a2 }), u = p.u, l = o.light ?? {}, lamps = (l.lamps ?? []).slice(0, 8);
  gl.uniform2f(u('uRes'), W, Hh); gl.uniform2f(u('uOrg'), ox, oy); gl.uniform1f(u('uPx'), px); gl.uniform1f(u('uClear'), o.clear ? 1 : 0); gl.uniform1f(u('uPrint'), o.print ?? 1); gl.uniform1f(u('uDeep'), deep);
  gl.uniform3f(u('uKey'), ...(l.key ?? [1.02, 0.97, 0.88])); gl.uniform3f(u('uSky'), ...(l.sky ?? [0.40, 0.42, 0.50])); gl.uniform3f(u('uGround'), ...(l.ground ?? [0.26, 0.17, 0.20]));
  gl.uniform1i(u('uLn'), lamps.length); lamps.forEach((q, i) => { gl.uniform4f(u(`uLp[${i}]`), q.x, q.y, q.z, q.reach); gl.uniform3f(u(`uLc[${i}]`), ...q.c); });
  gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, W, Hh); tri();
  if (gl.isContextLost()) { G = null; return null; }
  const out = document.createElement('canvas'); out.width = W; out.height = Hh; out.getContext('2d').drawImage(cv, 0, 0);
  return out;
}
