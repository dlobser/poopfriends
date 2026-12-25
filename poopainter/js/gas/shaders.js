// GLSL for the gas. Conventions used throughout:
//   - GL orientation: v = 0 is the BOTTOM of the sheet, y velocity is positive UP.
//   - The solver velocity lives on a staggered (MAC) grid in CELLS per second: texel (i,j).x is the speed
//     through the left face of cell (i,j), .y the speed through its bottom face. A compact Laplacian then
//     gives an exact projection, and a closed wall is simply a face whose speed is zero.
//   - uFlow is the smooth, finer, cell-centred copy of it in WORLD units per second that moves the dye.

const HEAD = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D;
`;

export const MAX_SPLATS = 16;

const NOISE = `
uint hsh(uvec2 q){ q = q * uvec2(1597334673u, 3812015801u); uint n = (q.x ^ q.y) * 1597334673u; n ^= n >> 15; return n * 2654435769u; }
// gradient noise whose gradients turn with time: it boils in place instead of sliding
float grd(ivec2 i, vec2 f, float t){
  uint h = hsh(uvec2(i + 32768));
  float a = float(h & 65535u) * 9.58738e-5 + t * (float(h >> 16) * 1.5259e-5 * 1.2 + .4);
  return dot(vec2(cos(a), sin(a)), f);
}
float noise(vec2 p, float t){
  ivec2 i = ivec2(floor(p)); vec2 f = fract(p), u = f*f*f*(f*(f*6.-15.)+10.);
  return mix(mix(grd(i, f, t), grd(i + ivec2(1,0), f - vec2(1,0), t), u.x),
             mix(grd(i + ivec2(0,1), f - vec2(0,1), t), grd(i + ivec2(1,1), f - vec2(1,1), t), u.x), u.y);
}`;

const MACV = `
uniform sampler2D uVel; uniform vec2 uN;      // cells
vec2 velAt(vec2 p){                            // p in cells
  float u = texture(uVel, (p + vec2(.5, 0.)) / uN).x * clamp(uN.x - p.x, 0., 1.);
  float v = texture(uVel, (p + vec2(0., .5)) / uN).y * clamp(uN.y - p.y, 0., 1.);
  return vec2(u, v);
}`;

/** curl at the cell corners: (w, |w|) in 1/s */
export const CURL = HEAD + `uniform sampler2D uVel; out vec4 o;
void main(){
  ivec2 c = ivec2(gl_FragCoord.xy);
  if (c.x == 0 || c.y == 0) { o = vec4(0); return; }
  vec2 a = texelFetch(uVel, c, 0).xy;
  float l = texelFetch(uVel, c - ivec2(1,0), 0).y, b = texelFetch(uVel, c - ivec2(0,1), 0).x;
  float w = (a.y - l) - (a.x - b);
  o = vec4(w, abs(w), 0., 0.);
}`;

/** self-advection (Catmull-Rom, limited) + every force that acts on the gas */
export const VELOCITY = HEAD + MACV + NOISE + `
uniform sampler2D uCurl, uWisp, uPaint;
uniform float uDt, uDecay, uEps, uTime, uLive, uMax;
uniform vec2 uAmb;                             // stir on wisps, on paint
uniform vec3 uBuoy;                            // wisp lift, paint lift, world units per cell
out vec4 o;
vec4 cr(sampler2D s, vec2 p){                  // p in texels
  vec2 b = floor(p - .5) + .5, f = p - b;
  vec2 w0 = f*(-.5+f*(1.-.5*f)), w1 = 1.+f*f*(-2.5+1.5*f), w2 = f*(.5+f*(2.-1.5*f)), w3 = f*f*(-.5+.5*f);
  vec2 w12 = w1 + w2, t0 = (b-1.)/uN, t3 = (b+2.)/uN, t12 = (b + w2/w12)/uN;
  vec4 r = texture(s, vec2(t12.x,t0.y))*w12.x*w0.y + texture(s, vec2(t0.x,t12.y))*w0.x*w12.y
         + texture(s, t12)*w12.x*w12.y + texture(s, vec2(t3.x,t12.y))*w3.x*w12.y + texture(s, vec2(t12.x,t3.y))*w12.x*w3.y;
  r /= w12.x*w0.y + w0.x*w12.y + w12.x*w12.y + w3.x*w12.y + w12.x*w3.y;
  ivec2 i = ivec2(b), m = ivec2(uN) - 1;
  vec4 a = texelFetch(s, clamp(i, ivec2(0), m), 0), c = texelFetch(s, clamp(i+ivec2(1,0), ivec2(0), m), 0),
       d = texelFetch(s, clamp(i+ivec2(0,1), ivec2(0), m), 0), e = texelFetch(s, clamp(i+ivec2(1,1), ivec2(0), m), 0);
  return clamp(r, min(min(a,c),min(d,e)), max(max(a,c),max(d,e)));
}
vec2 back(vec2 p){ vec2 m = p - .5 * uDt * velAt(p); return clamp(p - uDt * velAt(m), vec2(0), uN); }
// vorticity confinement: push along the curl's ridges so small eddies are not eaten by the grid
vec2 confine(vec2 p){
  vec2 q = p + .5;
  float w = texture(uCurl, q/uN).x;
  vec2 g = vec2(texture(uCurl,(q+vec2(1,0))/uN).y - texture(uCurl,(q-vec2(1,0))/uN).y,
                texture(uCurl,(q+vec2(0,1))/uN).y - texture(uCurl,(q-vec2(0,1))/uN).y);
  g /= length(g) + 1e-3 + .02 * abs(w);
  return uEps * w * vec2(g.y, -g.x);
}
// the stir that wakes a frozen painting: big slow swirls, only where there is gas
vec2 stir(vec2 p){
  vec2 q = p * uBuoy.z;
  const float e = 4.;
  #define PSI(a) (noise((a)*.0052, uTime*.45) + .42*noise((a)*.0135+17., uTime*.8))
  float x1 = PSI(q+vec2(e,0)), x0 = PSI(q-vec2(e,0)), y1 = PSI(q+vec2(0,e)), y0 = PSI(q-vec2(0,e));
  return vec2(y1-y0, x0-x1) * 3000.;
}
void main(){
  vec2 f = gl_FragCoord.xy, pu = f - vec2(.5,0), pv = f - vec2(0,.5);
  vec2 v = vec2(cr(uVel, back(pu) + vec2(.5,0)).x, cr(uVel, back(pv) + vec2(0,.5)).y);
  v.x += uDt * confine(pu).x; v.y += uDt * confine(pv).y;
  vec2 q = 1.2 / uN, c = pv / uN;
  float wa = texture(uWisp, c).a, pa = 0.;
  if (uLive > 0.) pa = .25 * (texture(uPaint, c+q*vec2(.3,.3)).a + texture(uPaint, c+q*vec2(-.3,.3)).a
                            + texture(uPaint, c+q*vec2(.3,-.3)).a + texture(uPaint, c+q*vec2(-.3,-.3)).a);
  float wq = min(1., wa * 5.);
  v.y += uDt / uBuoy.z * (uBuoy.x * wq + uBuoy.y * pa * uLive);
  float amb = uAmb.x * wq + uAmb.y * uLive * smoothstep(0., .25, pa);
  if (amb > .001) v += uDt / uBuoy.z * amb * stir(f - .5);
  v *= uDecay;
  v *= min(1., uMax / (length(v) + 1e-4));
  if (f.x < 1.) v.x = 0.;
  if (f.y < 1.) v.y = 0.;
  o = vec4(v, 0., 0.);
}`;

/** Splats behave like a soft paddle: they bring the gas up to their speed but never past it, so sixty
 *  calls a second (or a hundred and twenty) cannot pump the field up without limit. */
export const SPLAT_VEL = HEAD + `
uniform sampler2D uVel; uniform int uCount; uniform vec4 uP[${MAX_SPLATS}], uV[${MAX_SPLATS}]; out vec4 o;
float fall(vec2 d, float r){ float k = clamp(1. - dot(d,d)/(r*r), 0., 1.); return k*k; }
void main(){
  vec2 f = gl_FragCoord.xy, v = texelFetch(uVel, ivec2(f), 0).xy;
  for (int i = 0; i < uCount; i++) {
    vec4 s = uP[i]; vec4 w = uV[i];          // s: x,y,r cells ; w: direction, speed
    if (w.z <= 0.) continue;
    float add = clamp(w.z - dot(v, w.xy), 0., w.z);
    v.x += w.x * add * fall(f - vec2(.5,0) - s.xy, s.z);
    v.y += w.y * add * fall(f - vec2(0,.5) - s.xy, s.z);
  }
  if (f.x < 1.) v.x = 0.;
  if (f.y < 1.) v.y = 0.;
  o = vec4(v, 0., 0.);
}`;

/** Divergence, minus what fresh gas is allowed to add: gas that comes out takes up room, so a puff
 *  shoulders what is already there aside instead of just appearing on top of it. */
export const DIVERGENCE = HEAD + `
uniform sampler2D uVel; uniform vec2 uN; uniform int uCount; uniform vec4 uP[${MAX_SPLATS}]; out vec4 o;
void main(){
  ivec2 c = ivec2(gl_FragCoord.xy), n = ivec2(uN);
  vec2 a = texelFetch(uVel, c, 0).xy;
  float r = c.x + 1 < n.x ? texelFetch(uVel, c + ivec2(1,0), 0).x : 0.;
  float t = c.y + 1 < n.y ? texelFetch(uVel, c + ivec2(0,1), 0).y : 0.;
  float d = r - a.x + t - a.y;
  for (int i = 0; i < uCount; i++) {
    vec4 s = uP[i]; vec2 e = gl_FragCoord.xy - s.xy;
    float k = clamp(1. - dot(e,e)/(s.z*s.z), 0., 1.);
    d -= s.w * k * k;
  }
  o = vec4(d);
}`;

/** halve-and-halve-again: average of the 4x4 finer cells under each coarse one, times h^2 (16) */
export const RESTRICT = HEAD + `uniform sampler2D uSrc; uniform vec2 uRatio; out vec4 o;
void main(){
  vec2 b = floor(gl_FragCoord.xy) * uRatio; ivec2 m = textureSize(uSrc, 0) - 1; float s = 0.;
  for (int y = 0; y < 4; y++) for (int x = 0; x < 4; x++)
    s += texelFetch(uSrc, min(ivec2(b + (vec2(x,y) + .5) * uRatio * .25), m), 0).x;
  o = vec4(s / 16. * uRatio.x * uRatio.y);
}`;

/** Coarse pressure as the first guess for the finer level. Bilinear by hand: 32-bit textures may not filter. */
export const PROLONG = HEAD + `uniform sampler2D uSrc; uniform vec2 uRatio; out vec4 o;
void main(){
  ivec2 m = textureSize(uSrc, 0) - 1;
  vec2 p = gl_FragCoord.xy / uRatio - .5, f = fract(p); ivec2 i = ivec2(floor(p));
  #define T(a,b) texelFetch(uSrc, clamp(i + ivec2(a,b), ivec2(0), m), 0).x
  o = vec4(mix(mix(T(0,0), T(1,0), f.x), mix(T(0,1), T(1,1), f.x), f.y));
}`;

/** damped Jacobi; clamped fetches are the closed (Neumann) walls */
export const JACOBI = HEAD + `uniform sampler2D uP, uDiv; out vec4 o;
void main(){
  ivec2 c = ivec2(gl_FragCoord.xy), m = textureSize(uP, 0) - 1;
  float p = texelFetch(uP, c, 0).x;
  float s = texelFetch(uP, ivec2(max(c.x-1,0), c.y), 0).x + texelFetch(uP, ivec2(min(c.x+1,m.x), c.y), 0).x
          + texelFetch(uP, ivec2(c.x, max(c.y-1,0)), 0).x + texelFetch(uP, ivec2(c.x, min(c.y+1,m.y)), 0).x;
  o = vec4(mix(p, .25 * (s - texelFetch(uDiv, c, 0).x), .86));
}`;

export const PROJECT = HEAD + `uniform sampler2D uVel, uP; out vec4 o;
void main(){
  ivec2 c = ivec2(gl_FragCoord.xy);
  vec2 v = texelFetch(uVel, c, 0).xy; float p = texelFetch(uP, c, 0).x;
  v.x = c.x == 0 ? 0. : v.x - p + texelFetch(uP, c - ivec2(1,0), 0).x;
  v.y = c.y == 0 ? 0. : v.y - p + texelFetch(uP, c - ivec2(0,1), 0).x;
  o = vec4(v, 0., 0.);
}`;

/** The flow the dye sees: solver velocity through a smooth B-spline, plus curl noise at scales the solver
 *  grid cannot hold, strongest where the gas is already shearing. This is where the fine filaments start. */
export const FLOW = HEAD + MACV + NOISE + `
uniform sampler2D uCurl; uniform vec2 uCell, uSize; uniform float uTime, uDetail; out vec4 o;
vec2 bs(vec2 p){                               // cubic B-spline of velAt, 4 taps
  vec2 b = floor(p - .5) + .5, f = p - b, f2 = f*f, f3 = f2*f;
  vec2 w0 = (1.-3.*f+3.*f2-f3)/6., w1 = (4.-6.*f2+3.*f3)/6., w3 = f3/6., w2 = 1.-w0-w1-w3;
  vec2 g0 = w0+w1, g1 = w2+w3, h0 = b-1.+w1/g0, h1 = b+1.+w3/g1;
  return (velAt(vec2(h0.x,h0.y))*g0.x + velAt(vec2(h1.x,h0.y))*g1.x)*g0.y
       + (velAt(vec2(h0.x,h1.y))*g0.x + velAt(vec2(h1.x,h1.y))*g1.x)*g1.y;
}
float psi(vec2 p){                             // p in cells ; amplitude inside, so the result stays curl-only
  float w = texture(uCurl, (p + .5)/uN).y;
  float a = min(90., w * uCell.x * .9);        // world units/s
  vec2 q = p * uCell.x;
  return a * (noise(q * .034, uTime * 1.3) * 7. + noise(q * .079 + 31., uTime * 2.1) * 2.6);
}
void main(){
  vec2 uv = gl_FragCoord.xy / uSize, p = uv * uN;
  vec2 v = bs(p) * uCell;
  if (uDetail > 0. && texture(uCurl, (p + .5)/uN).y > .02) {   // still air needs no detail
    const float e = .35; float k = uDetail / (2. * e * uCell.x);
    vec2 wall = min(p, uN - p);
    v += k * vec2(psi(p+vec2(0,e)) - psi(p-vec2(0,e)), psi(p-vec2(e,0)) - psi(p+vec2(e,0))) * clamp(min(wall.x, wall.y) - .5, 0., 1.);
  }
  o = vec4(v, 0., 0.);
}`;

const TRACE = `
uniform sampler2D uSrc, uFlow; uniform vec2 uDtInv; // dt / sheet size
vec2 go(vec2 uv, float s){ vec2 m = uv + .5*s*uDtInv*texture(uFlow, uv).xy; return clamp(uv + s*uDtInv*texture(uFlow, m).xy, vec2(0), vec2(1)); }
`;

/** MacCormack, first half: plain semi-Lagrangian guess */
export const ADVECT = HEAD + TRACE + `out vec4 o;
void main(){ o = texture(uSrc, go(gl_FragCoord.xy / vec2(textureSize(uSrc,0)), -1.)); }`;

/** MacCormack, second half: measure the guess's error by going back, remove it, and stay inside the range of
 *  the texels it came from, so there is no ringing. Gas that is not moving is copied bit for bit. */
export const CORRECT = HEAD + TRACE + `
uniform sampler2D uGuess; uniform float uKeep, uBleed; uniform vec2 uClot; out vec4 o;
void main(){
  ivec2 c = ivec2(gl_FragCoord.xy), m = textureSize(uSrc, 0) - 1; vec2 n = vec2(m + 1), uv = gl_FragCoord.xy / n;
  vec2 b = go(uv, -1.), d = (b - uv) * n;
  vec4 r;
  if (dot(d,d) < 1e-4) r = texelFetch(uSrc, c, 0);
  else {
    ivec2 i = ivec2(floor(b * n - .5));
    #define S(x,y) texelFetch(uSrc, clamp(i + ivec2(x,y), ivec2(0), m), 0)
    vec4 e = S(0,0), f = S(1,0), g = S(0,1), h = S(1,1);
    // most of a sheet is clean air: nothing came here, so nothing is here
    if (max(max(e.a,f.a),max(g.a,h.a)) <= 0.) { o = vec4(0); return; }
    r = texelFetch(uGuess, c, 0) + .5 * (texelFetch(uSrc, c, 0) - texture(uGuess, go(uv, 1.)));
    r = clamp(r, min(min(e,f),min(g,h)), max(max(e,f),max(g,h)));
    if (uClot.x > 0.) {
      // Stirring for long enough folds any dye down past the last pixel and leaves an even haze. A weak pull
      // back toward contrast at the scale of a small puff keeps wisps in the haze. It is bounded by what is
      // around it (so it cannot run away) and scales all four channels together (so it cannot invent colour).
      vec2 q = 4.5 / n;
      float bl = .25 * (texture(uSrc, b+q).a + texture(uSrc, b-q).a + texture(uSrc, b+vec2(q.x,-q.y)).a + texture(uSrc, b+vec2(-q.x,q.y)).a);
      float a = r.a, x = a + uClot.x * min(1., length(d)) * (a - bl);
      x = a > bl ? max(a, min(x, 1.7 * bl)) : min(a, max(x, .45 * bl));
      r *= x / max(a, 1e-4);
      // mixed light goes grey; lean very slightly back toward the hue that is left
      float hi = max(r.r, max(r.g, r.b)), lo = min(r.r, min(r.g, r.b)), mid = (r.r + r.g + r.b) / 3.;
      r.rgb = max(vec3(0), mid + (r.rgb - mid) * (1. + uClot.y * max(0., 1. - 2. * (hi - lo) / max(r.a, 1e-4))));
    }
  }
  r *= uKeep;
  if (uBleed > 0.) r *= max(0., r.a - uBleed) / max(r.a, 1e-5);
  // premultiplied stays premultiplied: no channel may outshine its own coverage
  r = vec4(clamp(r.rgb, 0., clamp(r.a, 0., 1.)), clamp(r.a, 0., 1.));
  // Some GPUs truncate when they store a half float. Sixty times a second that alone fades a painting by a
  // fifth every ten seconds, so round to half precision here, where the hardware has nothing left to cut.
  o = uintBitsToFloat((floatBitsToUint(r) + 0x1000u) & 0xffffe000u);
}`;

/** Dye goes straight into the front texture as instanced quads with "over" blending: no full-size copy. */
export const DYE_VERT = `#version 300 es
precision highp float;
uniform vec4 uP[${MAX_SPLATS}], uC[${MAX_SPLATS}]; uniform vec2 uDoc; out vec2 vD, vW; flat out vec4 vC; flat out float vR;
void main(){
  vec2 q = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2. - 1.; vec4 s = uP[gl_InstanceID];
  vD = q; vC = uC[gl_InstanceID]; vR = s.z; vW = s.xy + q * s.z;
  gl_Position = vec4(vW / uDoc * 2. - 1., 0., 1.);
}`;
export const DYE = HEAD + NOISE + `
in vec2 vD, vW; flat in vec4 vC; flat in float vR; uniform float uTime, uErase; out vec4 o;
void main(){
  float d = dot(vD, vD); if (d >= 1.) discard;
  if (uErase > 0.) { o = vec4(0., 0., 0., vC.a * (1. - smoothstep(.45, 1., sqrt(d)))); return; }
  // gas does not leave as an even disc: ragged streaks here become the filaments a moment later
  float f = 3.2 / max(vR, 24.);
  vec2 q = vW * f; float t = uTime * 1.7;
  q += 1.1 * vec2(noise(q * .7 + 9., t), noise(q * .7 - 5., t));
  float n = noise(q, t) + .6 * noise(q * 2.3 + 4., t * 1.5) + .4 * noise(q * 5.1, t * 2.);
  float k = (1. - d) * (1. - d) * clamp(.75 + 2.1 * n, .04, 2.2);
  k = clamp(k * vC.a, 0., 1.);
  o = vec4(vC.rgb * k, k);
}`;

/** uMode 0 copy ; 1 straight alpha, top row first (export) ; 2 the reverse (import) */
export const COPY = HEAD + `uniform sampler2D uSrc; uniform vec2 uSize; uniform int uMode; out vec4 o;
void main(){
  vec2 uv = gl_FragCoord.xy / uSize; if (uMode > 0) uv.y = 1. - uv.y;
  vec4 c = texture(uSrc, uv);
  if (uMode == 1) c.rgb = c.a > .0005 ? min(c.rgb / c.a, 1.) : vec3(0);
  if (uMode == 2) c.rgb *= c.a;
  o = c;
}`;

/** coarse copy for the CPU, already in world orientation (row 0 = top, y down) */
export const WIND = HEAD + `uniform sampler2D uFlow; uniform vec2 uSize; out vec4 o;
void main(){
  vec2 uv = gl_FragCoord.xy / uSize; uv.y = 1. - uv.y; vec2 q = .25 / uSize;
  vec2 v = .25 * (texture(uFlow, uv+q).xy + texture(uFlow, uv-q).xy + texture(uFlow, uv+q*vec2(1,-1)).xy + texture(uFlow, uv+q*vec2(-1,1)).xy);
  o = vec4(v.x, -v.y, 0., 1.);
}`;
