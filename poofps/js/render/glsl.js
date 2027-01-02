// The shaders. Everything that is lit goes through shade(): sector light in soft bands, the point lights, haze. Names of ours start with r_ where
// SPLAT's code is put beside them.
const HEAD = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D; precision highp sampler2DArray;
`;
// ---- corners
const CAM = `
uniform sampler2D uSec; uniform vec3 uEye; uniform vec4 uCam; uniform vec2 uZ;      // uCam: cos, sin of the view, 1 / tan of half the picture across and up
vec4 r_sec(int i) { return texelFetch(uSec, ivec2(i & 255, i >> 8), 0); }            // floor, ceiling, light, which lights
float r_depth(float w) { return uZ.x + uZ.y / w; }
// left-right and depth do not depend on the height at all: upright edges stay exactly upright, so walls cut into pieces leave no cracks
vec4 r_project(vec3 p) { vec2 d = p.xy - uEye.xy; float w = d.x * uCam.x + d.y * uCam.y; return vec4((d.x * uCam.y - d.y * uCam.x) * uCam.z, (p.z - uEye.z) * uCam.w, uZ.x * w + uZ.y, w); }
`;
export const WORLD_VS = HEAD + CAM + `
layout(location=0) in vec2 aPos; layout(location=1) in vec2 aUV; layout(location=2) in vec2 aCor; layout(location=3) in uvec3 aRef; layout(location=4) in uvec2 aKind; layout(location=5) in vec2 aN; layout(location=6) in uint aRoom;
uniform sampler2D uInfo; uniform float uTime;
out vec3 vP; out vec2 vT; out vec2 vCor; flat out vec4 vSec; flat out vec3 vN; flat out ivec4 vTex;
invariant gl_Position;
void main() {
  vec4 A = r_sec(int(aRef.x)), B = r_sec(int(aRef.y)), I = texelFetch(uInfo, ivec2(int(aRef.z) * 2, 0), 0), J = texelFetch(uInfo, ivec2(int(aRef.z) * 2 + 1, 0), 0);
  int kind = int(aKind.x), flags = int(J.y); bool up = aKind.y == 1u; float H = J.x, z, v, lo, hi; vN = vec3(aN, 0.);
  if (kind < 2) { z = kind == 0 ? A.x : A.y; vT = vec2(aPos.x, -aPos.y); vN = vec3(0., 0., kind == 0 ? 1. : -1.); }
  else {
    if (kind == 2 && (flags & 2) != 0) kind = 3;                                                        // a plate stands on the floor
    if (kind == 2) { z = up ? A.y : A.x; v = A.y - z; }                                               // row 0 at the ceiling
    else if (kind == 3) { z = up ? A.y : A.x; v = H - (z - A.x); }                                      // last row at the floor
    else if (kind == 4) { lo = clamp(B.y, A.x, max(A.x, A.y)); z = up ? max(A.y, lo) : lo; v = H - (z - B.y); }      // last row at the ceiling behind: a door's face rides with it
    else if (kind == 5) { hi = clamp(B.x, A.x, max(A.x, A.y)); z = up ? hi : A.x; v = B.x - z; }        // row 0 at the floor behind: a lift's side rides with it
    else { lo = max(A.x, B.x); hi = max(lo, min(A.y, B.y)); if (kind == 6) { z = up ? hi : max(lo, hi - H); v = hi - z; } else { z = up ? min(hi, lo + H) : lo; v = H - (z - lo); } }
    vT = vec2(aUV.x, v + aUV.y);
  }
  int f = I.y > 1.5 ? int(mod(floor(uTime * I.z), I.y)) : 0; vTex = ivec4(int(I.x) + f, I.w < 0. ? -1 : int(I.w) + f, flags, kind);
  vP = vec3(aPos, z); vSec = vec4(A.xyz, r_sec(int(aRoom)).w); vCor = aCor; gl_Position = r_project(vP);
}`;
export const EMPTY_FS = HEAD + `void main() {}`;

// ---- light
const LIGHT = `
uniform vec3 uEyeF; uniform int uLights; uniform vec4 uLightP[24]; uniform vec3 uLightC[24]; uniform vec3 uHaze;
float r_bayer(vec2 p) { ivec2 i = ivec2(p) & 3; int a = i.x ^ i.y; return (float(((a & 1) << 3) | ((i.y & 1) << 2) | (a & 2) | ((i.y & 2) >> 1)) + .5) / 16.; }
float r_band(float v, float n, float d) { return floor(v * n + .5 + (d - .5) * .4) / n; }
// the point lights that reach this sector. soft: 0 a hard surface (weak from the side, nothing from behind), 1 a round thing
vec3 r_points(vec3 P, vec3 N, uint mask, float soft) {
  vec3 s = vec3(0.);
  for (int i = 0; i < uLights; i++) { if ((mask >> uint(i) & 1u) == 0u) continue; vec3 d = uLightP[i].xyz - P; float r = uLightP[i].w, q = dot(d, d), a = 1. - q / (r * r); if (a <= 0.) continue; float k = dot(N, d) * inversesqrt(q + 1.); s += uLightC[i] * (a * a * mix((.25 + .75 * k) * smoothstep(-.02, .12, k), .6 + .4 * k, soft)); }
  return s;
}
// light: 0..255 of the sector; face: how the surface lies and what shades it
vec3 r_shade(vec3 col, vec3 P, vec3 N, float light, uint mask, float face, float soft, vec3 shine, float own) {
  float b = r_bayer(gl_FragCoord.xy), L = light / 255., d = length(P.xy - uEyeF.xy);
  float far = r_band(1. - exp(-max(0., d - 64.) / 1000.), 20., b);                                     // soft bands going away
  float amb = (.11 + L * .98) * face * (1. - .35 * far * (1. - L * .7));
  vec3 lit = r_band(amb, 26., b) * mix(vec3(.93, .95, 1.06), vec3(1.), L) + r_points(P, N, mask, soft) * .95;
  lit = mix(lit, min(lit, vec3(1.)) + (1. - exp(-max(lit - 1., 0.) * 2.)) * .28, step(1., max(lit.r, max(lit.g, lit.b))));      // over full light it rolls off instead of burning out
  col = mix(col * lit, col * 1.04, own) + shine;
  return mix(col, uHaze * (.3 + .7 * L), far * .62 * (1. - own * .6));
}
`;
export const worldFS = (holes) => HEAD + LIGHT + `
in vec3 vP; in vec2 vT; in vec2 vCor; flat in vec4 vSec; flat in vec3 vN; flat in ivec4 vTex;
uniform sampler2DArray uArr; uniform sampler2D uShade, uSky; uniform vec4 uShadeAt; uniform vec4 uView;      // uView: the picture's size, 1 / (1 / tan)
uniform vec2 uDir; out vec4 o;
vec3 sky() {
  vec2 p = (gl_FragCoord.xy / uView.xy * 2. - 1.) * uView.zw; vec2 d = uDir + p.x * vec2(uDir.y, -uDir.x);      // twice round the horizon, its foot a little under eye height
  float a = atan(d.y, d.x), row = 116. - p.y / length(d) * 162.97; return texelFetch(uSky, ivec2(int(floor(-a * 162.97 + 1024.)) & 511, int(clamp(row, 0., 127.))), 0).rgb;
}
vec4 tex(vec2 t, vec2 dx, vec2 dy, int layer, bool near) { return near ? texelFetch(uArr, ivec3(ivec2(floor(t)) & 127, layer), 0) : textureGrad(uArr, vec3(t / 128., float(layer)), dx, dy); }
void main() {
  vec2 dx = dFdx(vT), dy = dFdy(vT), t = vT; if ((vTex.z & 1) != 0) { o = vec4(sky(), 1.); return; }
  if ((vTex.z & 2) != 0 && (t.y < 0. || t.y >= 128.)) t.y = mod(t.y, 16.);
  // far away the smaller copies are used, a little sharper than the card would choose (180, not 128)
  bool near = max(dot(dx, dx), dot(dy, dy)) < 1.7; dx /= 180.; dy /= 180.; vec4 c = tex(t, dx, dy, vTex.x, near);
` + (holes ? `if (c.a < (near ? .5 : .38)) discard; c.rgb /= c.a;` : '') + `
  vec3 N = vN, P = vP; float face, ao;
  if (N.z != 0.) { P.xy = floor(P.xy) + .5; vec2 s = texture(uShade, (vP.xy - uShadeAt.xy) * uShadeAt.zw).rg; ao = N.z > 0. ? s.r : s.g; face = N.z > 0. ? 1. : .93; }
  else {
    vec2 g = vec2(-N.y, N.x); float a = dot(P.xy, g); P.xy += g * (floor(a) + .5 - a); P.z = floor(P.z) + .5;      // light falls a texel at a time
    face = .92 + .12 * dot(N.xy, vec2(.5, .866)) + .03 * N.x; ao = min(min(vP.z - vSec.x, vSec.y - vP.z), min(vCor.x, vCor.y)) / 30.;
` + (holes ? 'ao = 1.;' : '') + `
  }
  ao = clamp(ao, 0., 1.); face *= 1. - .34 * (1. - ao) * (1. - ao);
  vec3 shine = vec3(0.); if (vTex.y >= 0) { vec4 g = tex(t, dx, dy, vTex.y, near); c.rgb *= 1. - g.a; shine = g.rgb * 1.04; }
  o = vec4(r_shade(c.rgb, P, N, vSec.z, uint(vSec.w), face, 0., shine, 0.), 1.);
}`;

// ---- what stays on the walls (CONTRACT.md section 10)
export const SPLAT_VS = HEAD + CAM + `
layout(location=0) in vec4 a0; layout(location=1) in vec4 a1; layout(location=2) in vec4 a2; layout(location=3) in vec4 a3;      // x y zoff ref | u v seed born | kind size tint sector | nx ny nz grow
uniform vec3 uTint[8]; out vec3 vP; out vec2 vUV; out vec2 vS; flat out vec4 vD; flat out vec3 vN; flat out vec3 vC; flat out vec2 vL;
void main() {
  int ref = int(a0.w + .5), how = ref & 3; vec4 A = r_sec(ref >> 2); vec4 S = r_sec(int(a2.w + .5)); float z = how == 1 ? A.x + a0.z : how == 2 ? A.y - a0.z : a0.z;
  vP = vec3(a0.xy, z); vUV = a1.xy; vN = a3.xyz; vD = vec4(a1.z, a1.w, a2.x, a3.w); vC = uTint[clamp(int(a2.z + .5), 0, 7)]; vL = S.zw;
  vS = abs(a3.z) > .5 ? a0.xy : vec2(dot(a0.xy, normalize(vec2(-a3.y, a3.x))), how == 2 ? -a0.z : a0.z); gl_Position = r_project(vP);
}`;
export const splatFS = (code) => HEAD + LIGHT + code + `
in vec3 vP; in vec2 vUV; in vec2 vS; flat in vec4 vD; flat in vec3 vN; flat in vec3 vC; flat in vec2 vL; uniform float uTime; out vec4 o;
void main() {
  // the splat's pixels are the wall's texels: move to the middle of the texel we are in
  vec2 uv = vUV, ux = dFdx(vUV), uy = dFdy(vUV), sx = dFdx(vS), sy = dFdy(vS), d = floor(vS) + .5 - vS; float det = sx.x * sy.y - sx.y * sy.x;
  if (max(dot(sx, sx), dot(sy, sy)) < 1. && abs(det) > 1e-5) { vec2 e = vec2(d.x * sy.y - d.y * sy.x, sx.x * d.y - sx.y * d.x) / det; uv += ux * e.x + uy * e.y; }
  vec4 c = splatColor(uv, vD.x, vD.z, uTime - vD.y, vD.w, vC); if (c.a < .5) discard;
  float face = vN.z > .5 ? 1. : vN.z < -.5 ? .93 : .92 + .12 * dot(vN.xy, vec2(.5, .866)) + .03 * vN.x;
  o = vec4(r_shade(c.rgb, vP, vN, vL.x, uint(vL.y), face, 0., vec3(0.), 0.), 1.);
}`;

// ---- boards
const INST = `
layout(location=0) in vec4 a0; layout(location=1) in vec4 a1; layout(location=2) in vec4 a2; layout(location=3) in vec4 a3; layout(location=4) in vec4 a4;
// x y z sector | frame x y w h | anchor x y, units a pixel, sheet | flip cover bright seed | tint r g b, shadow
`;
export const SPRITE_VS = HEAD + CAM + INST + `
uniform float uPix; out vec2 vT; out vec3 vP; out vec2 vU; out float vX; flat out vec4 vF; flat out vec4 vI; flat out vec4 vC; flat out vec2 vL;
void main() {
  vec2 q = vec2(gl_VertexID & 1, gl_VertexID >> 1); float s = a2.z; vec4 S = r_sec(int(a0.w)); vec2 d = a0.xy - uEye.xy; float w = d.x * uCam.x + d.y * uCam.y;
  if (w < 5.) { gl_Position = vec4(0., 0., 2., 1.); return; }
  float px = q.x * a1.z, ax = a3.x > .5 ? a1.z - a2.x : a2.x; vU = vec2(px - ax, q.y * a1.w - (a1.w - a2.y)) * s; vX = q.x * 2. - 1.;
  vT = a1.xy + vec2(a3.x > .5 ? a1.z - px : px, (1. - q.y) * a1.w); vF = a1; vP = vec3(a0.xy + vec2(uCam.y, -uCam.x) * vU.x, a0.z + vU.y);
  float texels = w * uPix / s; vI = vec4(a2.w, clamp(log2(texels) - .4, 0., 3.), a3.yz); vC = vec4(a4.rgb, a3.w); vL = S.zw;
  // Its depth is taken a little nearer than it stands: an arm is not cut off by the wall beside it, nor the toes by the floor they stand on.
  float under = (a1.w - a2.y) * s, h = uEye.z - a0.z, bias = 14.; if (q.y < .5 && under > 0. && h > 0.) bias += min(w * under / (h + under), 26.); float n = max(w - bias, 4.1);
  gl_Position = vec4((d.x * uCam.y - d.y * uCam.x + vU.x) * uCam.z, (vP.z - uEye.z) * uCam.w, r_depth(n) * w, w);
}`;
export const spriteFS = (n) => HEAD + LIGHT + `
in vec2 vT; in vec3 vP; in vec2 vU; in float vX; flat in vec4 vF; flat in vec4 vI; flat in vec4 vC; flat in vec2 vL; uniform sampler2D uS[${n}]; uniform vec2 uDir; uniform float uBoxes; out vec4 o;
vec4 pick(int s, vec2 t, float lod) { switch (s) { ${Array.from({ length: n }, (_, i) => `case ${i}: return textureLod(uS[${i}], t / vec2(textureSize(uS[${i}], 0)), lod);`).join(' ')} } return vec4(0.); }
float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float noise(vec2 p) { vec2 i = floor(p), f = p - i; f *= f * (3. - 2. * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
void main() {
  int s = int(vI.x); vec2 m = vec2(.5 * exp2(ceil(vI.y))), t = clamp(vT, vF.xy + min(m, vF.zw * .5), vF.xy + vF.zw - min(m, vF.zw * .5)); vec4 c;
  if (uBoxes > .5) { vec2 e = min(vT - vF.xy, vF.xy + vF.zw - vT) / max(fwidth(vT), vec2(1e-4)); if (min(e.x, e.y) < 1.) { o = vec4(1., .2, .9, 1.); return; } }
  if (s < 0) { c = vec4(mod(floor(vT.x / 4.) + floor(vT.y / 4.), 2.) < 1. ? vec3(1., 0., 1.) : vec3(.06), 1.); } else c = pick(s, t, vI.y);
  if (c.a < .42) discard; c.rgb /= c.a;
  if (vI.z < 0.) { ivec2 g = ivec2(gl_FragCoord.xy); if ((g.x & 1) + (g.y & 1) != 0 || noise(vU * .12 + vC.w * 9.) < .35) discard; }      // hidden in steam: a few dots of him
  vec3 right = vec3(uDir.y, -uDir.x, 0.), N = normalize(right * vX * .9 - vec3(uDir, 0.) * .7 + vec3(0., 0., .25)); float cover = vI.z, face = 1.02 - .1 * vX * vX * step(-.5, vI.x);
  if (cover > 0.) {                                                                                     // blotches in the friend's own units: they stay where they are while it walks
    vec2 q = floor(vU / 1.2) * 1.2, k = q * vec2(.15, .11) + vC.w * vec2(91.7, 37.3); float a = noise(k) * .62 + noise(k * 2.3 + 7.) * .28 + noise(k * 5.1 + 3.) * .1; a = smoothstep(.2, .8, a); float e = cover * 1.03 - a;
    if (e > 0.) { float y = dot(c.rgb, vec3(.3, .55, .15)); c.rgb = vC.rgb * (.62 + .72 * y) * (e < .05 && cover < .97 ? .68 : 1.) + step(.8, noise(k * 3.1 + 19.)) * .1; }
  }
  o = vec4(r_shade(c.rgb, vP, N, vL.x, uint(vL.y), face, 1., vec3(0.), vI.w), 1.);
}`;
export const SHADOW_VS = HEAD + CAM + INST + `
out vec2 vU; flat out float vA;
void main() { vec2 q = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2. - 1.; vec4 S = r_sec(int(a0.w)); float up = a0.z - S.x; vA = a4.w * clamp(1. - up / 90., 0., 1.); vU = q; if (vA <= 0. || up < -2.) { gl_Position = vec4(0., 0., 2., 1.); return; } gl_Position = r_project(vec3(a0.xy + q * min(a1.z * a2.z * .36, 34.) * (1. - up / 260.), S.x)); }`;
export const SHADOW_FS = HEAD + `in vec2 vU; flat in float vA; out vec4 o; void main() { float d = dot(vU, vU); if (d > 1.) discard; o = vec4(mix(vec3(1.), vec3(.66, .64, .72), vA * (d > .55 ? .5 : 1.)), 1.); }`;
export const DROP_VS = HEAD + CAM + `
layout(location=0) in vec4 a0; layout(location=1) in vec2 a1; uniform float uPix; uniform vec3 uTint[8]; out vec3 vP; flat out vec3 vC; flat out vec2 vL; flat out float vR;      // x y z size | tint sector
void main() { vP = a0.xyz; vec4 S = r_sec(int(a1.y)); vL = S.zw; vC = uTint[clamp(int(a1.x), 0, 7)]; gl_Position = r_project(vP); vR = clamp(a0.w / (max(gl_Position.w, 4.) * uPix), 1., 48.); gl_PointSize = vR; }`;
export const DROP_FS = HEAD + LIGHT + `
in vec3 vP; flat in vec3 vC; flat in vec2 vL; flat in float vR; out vec4 o;
void main() { vec2 p = gl_PointCoord * 2. - 1.; if (vR > 2.5 && dot(p, p) > 1.05) discard; vec3 c = vC * (vR > 2.5 ? (p.y > .35 ? .72 : dot(p + .4, p + .4) < .12 ? 1.9 : 1.06) : 1.); o = vec4(r_shade(c, vP, vec3(0., 0., 1.), vL.x, uint(vL.y), 1., 1., vec3(0.), 0.), 1.); }`;

// ---- on top
export const WEAPON_VS = HEAD + `uniform vec4 uBox, uFrame; out vec2 vT; void main() { vec2 q = vec2(gl_VertexID & 1, gl_VertexID >> 1); vT = uFrame.xy + vec2(q.x, 1. - q.y) * uFrame.zw; gl_Position = vec4(mix(uBox.xy, uBox.zw, q), 0., 1.); }`;
export const WEAPON_FS = HEAD + `in vec2 vT; uniform sampler2D uS0; uniform vec4 uFrame; uniform vec3 uLit; uniform float uGrow; out vec4 o;
void main() { vec2 i = floor(vT), f = vT - i, t = i + clamp(f * uGrow, 0., .5) + clamp((f - 1.) * uGrow + .5, 0., .5); t = clamp(t, uFrame.xy + .5, uFrame.xy + uFrame.zw - .5); vec4 c = texture(uS0, t / vec2(textureSize(uS0, 0))); if (c.a < .5) discard; o = vec4(c.rgb / c.a * uLit, 1.); }`;
export const FULL_VS = HEAD + `out vec2 vQ; void main() { vQ = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2.; gl_Position = vec4(vQ * 2. - 1., 0., 1.); }`;
/** tint, then a small ordered dither into few levels: the picture's last word, still small */
export const POST_FS = HEAD + `in vec2 vQ; uniform sampler2D uS0; uniform vec4 uTintA; out vec4 o;
void main() { ivec2 p = ivec2(gl_FragCoord.xy); vec3 c = texelFetch(uS0, p, 0).rgb; c = mix(c, uTintA.rgb, uTintA.a); ivec2 i = p & 3; int a = i.x ^ i.y; float b = (float(((a & 1) << 3) | ((i.y & 1) << 2) | (a & 2) | ((i.y & 2) >> 1)) + .5) / 16.; o = vec4(floor(c * 36. + .5 + (b - .5) * .5) / 36., 1.); }`;
/** scaled up: nearest, except that a picture pixel's edge that falls inside a screen pixel is shared out, so all pixels look the same size at 4.5 times too */
export const SCALE_FS = HEAD + `in vec2 vQ; uniform sampler2D uS0; uniform vec2 uGrow2; out vec4 o; void main() { vec2 n = vec2(textureSize(uS0, 0)), p = vQ * n, i = floor(p), f = p - i; p = i + clamp(f * uGrow2, 0., .5) + clamp((f - 1.) * uGrow2 + .5, 0., .5); o = vec4(texture(uS0, p / n).rgb, 1.); }`;
export const EDGE_VS = HEAD + CAM + `layout(location=0) in vec2 aPos; layout(location=1) in vec3 aR; flat out vec3 vC; void main() { vec4 A = r_sec(int(aR.x)); int c = int(aR.z); vC = c == 0 ? vec3(1., .95, .2) : c == 1 ? vec3(.2, .9, 1.) : c == 2 ? vec3(1., .3, .3) : vec3(.5, 1., .3); gl_Position = r_project(vec3(aPos, aR.y > .5 ? A.y : A.x)); gl_Position.z -= .002 * gl_Position.w; }`;
export const EDGE_FS = HEAD + `flat in vec3 vC; out vec4 o; void main() { o = vec4(vC, 1.); }`;
/** until SPLAT is there: a plain blot */
export const PLAIN_SPLAT = `vec4 splatColor(vec2 uv, float seed, float kind, float age, float grow, vec3 tint) { vec2 p = uv * 2. - 1.; float a = atan(p.y, p.x), r = .68 + .12 * sin(a * 5. + seed * 40.) + .1 * sin(a * 9. - seed * 77.), d = length(p); return vec4(tint * (d > r - .14 ? .75 : 1.05), d < r ? 1. : 0.); }`;
