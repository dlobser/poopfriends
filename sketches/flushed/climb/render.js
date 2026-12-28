// The renderer of the climb: layers of flat clay relief, lit live by lamps that swing. See CONTRACT.md for the shapes.
//
// Three frames of reference:
//   level    level px. The tall images live in rolling windows: CH rows of the level round the view, level row y in
//            texture row y mod CH. Scrolling only fills the rows that come in, so nothing on the card is level-sized.
//   region   W x RH px round the view: the whole width of the level, so that light does not know where the camera is sideways (rows above and below it included, so that light arrives from things that are just
//            out of sight). Its top row, `org`, moves in steps of 64 px: the light grids stay nailed to the level and do
//            not shimmer while the camera moves, and last frame's bounce is carried over by a whole number of texels.
//   view     VIEW.w x VIEW.h px at the rounded camera (consts.VIEW changes while the page is open: resize()): only the full-size surface and
//            the final shading. RH and CH follow its height. The shaders get all of that in one uniform, uVw; x is level px everywhere but in it.
//
// One frame:
//   window   rows that scrolled in: wall and set images copied up, terrain drawn: the baked art where its cells still stand,
//            modelled clay and set poop for the rest, flesh where something was bitten. Bites redraw only what changed.
//   chunks   loose lumps summed as soft kernels, so they fuse with each other and with the clay.
//   surface  (view) colour + cover, normal + height, material of everything in the play layer; cords, sprites on top.
//   coarse   the play layer at quarter size (region), without the lamps -> signed distance to the nearest edge (jump flood).
//   sight    how much of each lamp every coarse pixel can see, marched through the distance field; lamp shades aim it down.
//   glow     light leaving each coarse pixel; cascades carry it through the picture plane: coloured bounce, occlusion.
//   far      the finished far layers, straight to the picture.
//   shade    (view) wall and play layer against all of that; liquid; haze round the lamps; tone.
//   water    streams, blasts and glowing chunks over the finished picture.
//   front    blurred cut-outs, then the hearts and the gut.
// Textures have y pointing down (row 0 = top); only passes that write to the picture flip.
//
// TEXTURES PER PASS. Phones allow fewer than desktops (a Pixel's 13, vertex and fragment shader each), so no program here samples more than 8;
// dev/render-test.js checks it. Pictures of one size that are read at one place are layers of one array texture:
//   uG   surface (view): 0 colour + cover, 1 normal + height, 2 material     uS   the rolling window: 0..2 the play layer, the same three; 3..5 the wall
//   uSet the slice of the baked set that is being drawn (its rows start at uSy)      uV   sight: 0 open air, 1 front of the matter; 2, 3 the same for lamps 5 to 8
//
// TWO LOOKS (round 7). A level whose stage asks for it (stage.look, an oil pool, a material with `glow`) is "lush": seven programs exist a second time,
// compiled with LUSH 1, and three small ones are added; a plain level (the wall stage) runs exactly the code, and the numbers, it had before. In a lush level:
//   glow     material.glow = [r, g, b] (sRGB) or frame.glow = 0..1. The surface keeps it in the material's second channel: under .5 shine, .5 to .75 a soft glow of
//            its own colour, over .75 lamp glass or a flash. `lum` is the same light at quarter size; it goes into the glow pass, so the cascades carry it on to
//            what stands near, shadows and all. No lamp is spent on it.
//   oil      POOLS[kind].look 'oil': black, marbled in tint2 (shade), a sluggish skin with a thin bright rim and blisters (gel, milk = -1)
//   boil     POOLS[kind].look 'boil': as water, but it heaves faster, is full of small bubbles (fizz over 1.5 says so to the shaders), swells into domes that burst (gel, a1.z = 1),
//            and has bubble streams in it and wisps of steam over it (BOIL, on its own box only)
//   hot      material.hot: clay that glows is also PAINTED in its glow colour (palette row 4) when it goes into the rolling window, so that swapping its cells for the same clay
//            without `hot` and `glow` makes it go dark with the next frame. Both materials must have `art`, or the swap looks like a bite
//   vapour   frames whose first word is in VAPOUR (steam, jet, soapjet, torrent, whirl, shadow): not in the surface at all (no height, no shadow, nothing behind them changes); a film over the finished picture, lit by lamps and bounce
//   look     haze: the colour of the air (or a number: how much lamp light it catches), exposure, motes: { n, color, rise, bubbles } specks adrift between wall and play; rise: sparks, small and flickering, on their way up; bubbles: soap bubbles instead, some of them popping
//   stain    frames whose first word is in STAIN (grime, smear): paint on whatever is behind them. They change its colour and nothing else: not its shape, gloss or shadow
//
// LIVE FIGURES (R5.10). What live.js has to put into its textures, texel for texel what the sprite atlas holds:
//   color    RGBA8. rgb = the surface's own colour as sRGB bytes (NOT linear), with contact shading but no lamp light; a = cover.
//            STRAIGHT alpha, not premultiplied: blending is SRC_ALPHA, 1-SRC_ALPHA. Because it is filtered, texels with a = 0 next to
//            the figure must still carry the colour (and relief) of its edge, two texels out or more, or it gets a dark rim.
//   relief   RGBA8, same size and place. rg = the normal's x and y as n*.5+.5, x to the right, y DOWN the picture (a face that looks up
//            has g < .5), unit length, for the figure as drawn facing right and not turned: the shader mirrors and turns it. b = z the
//            same way (sprites do not read it: z is worked out from x and y). a = height toward the viewer, 0..1 = 0..40 px of the
//            screen (RELIEF) whatever `s` is; .5 = the plane of play: exactly high(z) of sprites.js. It takes part in the little shadows.
//   both     row 0 of the texture = TOP of the figure, so in a pass that renders into it gl_FragCoord.y counts down from the head.
//            MIN and MAG filter LINEAR, wrap CLAMP_TO_EDGE; no mip levels needed (with them, LINEAR_MIPMAP_LINEAR is fine). Any size: it is
//            asked of the texture itself. Leave one clear texel or more all round.
//   frame()  x y w h = the piece of the texture to draw, in texels; ax ay = the anchor in texels from that piece's top left corner (not
//            from the texture's); s = px of the world per texel. The anchor lands on the sprite's x, y; flip mirrors about it, then rot
//            (radians, clockwise on the screen) turns about it. Material (rough, shine, coat, light through thin parts) comes from the
//            still's name (SPRITE_MAT), so the still must exist. Asked for twice a frame: once to draw, once for the shadow.
//   size     one texel per px of the 1280 x 720 view is all that can be seen: the hero at s = 1 (about 160 x 180 with room for a stretch and
//            a swing), the monkey at s = 1.5 to 2 (the light is worked out per screen px, so a soft figure still gets crisp highlights).
//            Finer than s = .5 aliases, unless there are mip levels.
//   calls    update(world, t, dt) comes first in the frame, outside my timer query, so live.js may run its own. Optional: setQuality(0..2).
//            Blend, scissor, depth, cull, stencil, colour mask, unpack settings and bindings are put right again after it all the same.
import { VW, VH, VIEW, GW, CELL, GUT, HEARTS, POOLS, POO } from './consts.js';

// ---------------------------------------------------------------- numbers to retune when the art changes
const ART = {
  BAKED_NORMAL: 1.0,        // strength of the baked normals of set and sprites (1 = as baked)
  WALL_NORMAL: 1.0,
  // highlights
  SPEC_SHARP: 2.6,          // peak of the highlight at rough 0
  SPEC_CHALK: 0.06,         // and at rough 1
  COAT: 4.4,                // peak of the clear coat's highlight
  COAT_ROUGH: 0.19,         // its size
  COAT_DIM: 0.22,           // colour under the coat is this much darker, so that highlights stand out on white
  COAT_ROOM: 0.55,           // the surroundings mirrored in the coat
  WRAP: 0.55,               // how far light creeps round an edge at subsurface 1
  THIN_GLOW: 1.9,           // light through thin edges at subsurface 1
  // live clay
  CLAY_HEIGHT: 31,          // px, thickness in the middle of a mass
  LUMPS: 2.6,               // px, slow lumps and thumb dents
  FINE: 0.34,               // px, small roughness
  POO_TOP: 0.75,            // how much paler the top edge of set poo is
  POO_FOLDS: 0.55,          // px, soft folds in set poo
  PRINTS: 0.20,             // px, depth of fingerprint ridges
  TUNNEL_BACK: 0.62,        // brightness of the clay left at the back of a tunnel
  POOP_DARK: 0.68, POOP_BROWN: 0.30, // set poop and chunks: how dark, and how far pulled to brown, against what was eaten
  BITE: 0.075,              // where a bite's flesh ends in the art: smaller = deeper
  WET_DARK: 0.62,           // colour of wet chunks (1 = as dry)
  WET_RIPPLE: 0.45,         // ripples that break up their highlights
  // lamps
  EXPOSURE: 1.0,
  LIGHT_GAIN: 2.7,          // all lamps
  LIGHT_REACH: 175,         // px, where a lamp has fallen to half
  LIGHT_Z: 52,              // px in front of the back plane
  LIGHT_LIFT: 0.42,         // lamps lean toward the viewer with distance, so flat faces are not lost
  LAMP_UP: 0.36,            // light that still goes up past a hanging lamp's shade (1 = the shade does nothing)
  WALL_FLOOR: 0.07,         // lamp light that reaches the wall even in full shadow
  FACE_FLOOR: 0.40,         // and a front face behind a lot of matter
  FACE_DEPTH: 120,          // px of matter that takes most of it
  HAZE: 0.050,              // lamp light caught by the air (shadows show in it as shafts)
  HALO: 0.30,               // glare round the glass
  SUN: 0.42, AMBIENT: 0.42,   // on top of level.sun and level.ambient
  BOUNCE: 2.1,              // strength of bounced light when shading
  BOUNCE_COLOUR: 1.12,      // saturation of what matter sends back (1 = physical)
  WALL_GAP: 9,              // px between the wall and the back of the play layer (shadow offset)
  WALL_DIM: 0.72,           // the wall sits back a little
  VIGNETTE: 0.55,
  // liquid
  LIQ_FRONT: 46,            // px, how far forward the liquid reaches: what stands proud of it is only filmed over
  LIQ_HUE: 0.55,            // how much of the lamps' colour the liquid ignores, so that water stays teal in warm light
  SWIMMER: 0.55,            // how much clearer sprites and chunks under the surface are than the rest, 0..1
  LIQ_LIP: 11,              // px, height of the visible top surface
  // lush levels only
  GLOW_SELF: 0.62,          // what glows, as seen
  GLOW_OUT: 4.5,            // and as light on what is next to it
  VEIL: 0.11,               // how much of the air's colour lies over the wall and the distance
  SWIM_OIL: 0.45,           // how clear whoever wades in oil still is
  STEAM_THIN: 0.62,         // how much of a puff of steam is left where someone is in it
};
// how each liquid takes light. murk: how fast things in it fade; milk: 0 clear, 1 cloudy; fizz: rising bubbles, foam; glow: of its own
const LIQUID = { water: { murk: 1.15, milk: .10, fizz: .12, glow: 0 }, bleach: { murk: 1.55, milk: .75, fizz: 1, glow: .035 }, oil: { murk: 5, milk: 1, fizz: 0, glow: 0 }, boil: { murk: .95, milk: .12, fizz: 1.7, glow: 0 } }; // by POOLS[kind].look
const AMBER = 4.6;   // an oil with a bright warm tint (grease) shines a little by itself, as fat does with light coming through it; a black one does not
const OWNLOOK = new Set(['oil', 'boil']);   // looks that only a lush level can draw
const lookOf = kind => { const p = POOLS[kind]; return p && LIQUID[p.look || kind] ? p.look || kind : 'water'; }, tintOf = (look, kinds = []) => (kinds.map(k => POOLS[k]).find(p => p && p.look === look) || Object.values(POOLS).find(p => p.look === look) || POOLS[look] || POOLS.water).tint;   // of the kind that is there: grease is an oil, blue is a bleach
// sprites have no material image. By the first word of the frame name: rough, shine, coat, subsurface
const SPRITE_MAT = { '': [.62, .34, 0, .30], kengo: [.55, .42, 0, .30], lamp: [.14, .8, .85, 0], soap: [.30, .65, .45, .1], bubble: [.08, 1, 1, 0], exit: [.20, .8, .7, 0], flag: [.8, .15, 0, .3], heart: [.25, .7, .5, .1], sponge: [.92, .10, 0, .40], tap: [.10, 1, 1, 0], drip: [.05, 1, 1, .1], duck: [.22, .8, .7, .15], brush: [.35, .6, .4, .1], warn: [.3, .6, .4, .1], helmet: [.16, .95, .7, 0], shield: [.05, 1, 1, 0], spout: [.25, .7, .6, .05], pu: [.22, .8, .7, .1], monkey: [.66, .34, .04, .36], dung: [.18, .9, .25, .05], suds: [.14, .8, .7, .2], toss: [.34, .62, .4, .12],
  shroomling: [.42, .6, .3, .3], slimer: [.08, 1, .9, .35], puff: [.9, .12, 0, .5], spore: [.85, .15, 0, .45], pod: [.4, .6, .35, .15], lift: [.05, 1, 1, 0], grate: [.35, .75, .45, 0], shroom: [.30, .72, .45, .35], cloud: [.95, .05, 0, .6], jar: [.06, 1, 1, 0], friend: [.5, .45, .1, .3],
  cinder: [.62, .5, .15, 0], ember: [.45, .4, .1, .55], wisp: [.7, .25, .1, .5], spark: [.6, .3, 0, .3], scald: [.05, 1, 1, .1], clinker: [.55, .55, .15, 0], vent: [.4, .7, .25, 0], valve: [.2, .85, .7, 0], coal: [.5, .6, .2, 0], fire: [.7, .2, 0, .3], flue: [.4, .7, .3, 0], stoker: [.30, .65, .35, .1],
  sock: [.92, .08, 0, .45], iron: [.16, .9, .6, 0], moth: [.95, .06, 0, .55], button: [.25, .8, .6, .05], peg: [.62, .35, .1, .15], powder: [.95, .06, 0, .5], pegpost: [.2, .85, .6, 0], rope: [.85, .12, 0, .3], wash: [.93, .07, 0, .5], belt: [.6, .35, .1, .05], door: [.10, 1, .9, 0], ball: [.72, .35, .15, .45], sudspatch: [.5, .4, .3, .6], shock: [.8, .2, .1, .5], washer: [.22, .8, .7, .05], bag: [.85, .15, 0, .35],
  roach: [.12, .95, .85, .1], meatball: [.35, .7, .5, .2], fly: [.35, .6, .4, .15], pip: [.25, .75, .5, .1], fork: [.12, 1, .5, 0], grease: [.08, 1, .9, .4], peel: [.5, .4, .15, .3], noodle: [.28, .7, .5, .45], tooth: [.18, .9, .7, .3], trash: [.4, .6, .3, .1], wave: [.08, 1, .8, .4], splash: [.10, 1, .7, .45], shark: [.20, .85, .65, .1],
  roll: [.95, .06, 0, .5], plunger: [.35, .65, .4, .1], spray: [.9, .12, 0, .5], tab: [.3, .7, .5, .2], paste: [.2, .85, .7, .35], comb: [.18, .85, .7, .15], lever: [.10, 1, .7, 0], toy: [.22, .8, .7, .15], hand: [.24, .75, .6, .3],
  grime: [-1, 0, 0, 0], smear: [-1, 0, 0, 0] };   // (under 0: a stain)
const NO_SHADOW = ['exit', 'shield', 'warn', 'lift.0', 'lift.1', 'lift.pop', 'cloud.0', 'cloud.1', 'wisp.0', 'wisp.1', 'wisp.pop', 'fire.0', 'fire.1', 'fire.low', 'fire.out', 'vent', 'moth.pop', 'spray.pop', 'shock', 'sudspatch', 'splash.0', 'splash.1', 'grime.1', 'grime.2', 'grime.3', 'smear'];   // frames (besides the lamps' own) that cast no lamp shadow: the daylight sits inside the pipe
const VAPOUR = new Set(['steam', 'jet', 'soapjet', 'torrent', 'whirl', 'shadow']);   // first words of the frames that are drawn as a film over the picture (lush levels)
const GLASSY = { shield: .45 };   // cover of frames that must be see-through even if they were baked solid
const SEE_THROUGH = .42;      // cover of see-through frames in the shadow grid: under .5 they block no lamp, only darken what is close behind

const QUALITY = [ // scale: surface and shading; sight: size of the shadow field; probe: spacing of light probes, px; lamps: with exact shadows
  { scale: 0.75, sight: 1, probe: 16, levels: 3, contact: 0, chunk: 2, lamps: 4 },
  { scale: 1, sight: 1, probe: 8, levels: 4, contact: 6, chunk: 2, lamps: 6 },
  { scale: 1, sight: 2, probe: 4, levels: 5, contact: 12, chunk: 1, lamps: 8 },
];
const W = VW, STEP = 64, AROUND = 152;                    // the level's width; the region's step; rows of light above and below the view, at least
const UNDER = 400;                                        // px of floor that carry on below the level's last row for an upright view (world.under: up to .28 of the view), a whole number of cells
const NEAR = 640, FINE = 2;                               // upright: canvas px across the glass that the picture is drawn with at least, and the most canvas px to a level px for it
const CW = W / CELL;                                      // the coarse grids: CW x CR
const MAXL = 8, MAXX = 4, MAXS = 256, MAXPOOL = 4, MAXRIP = 32, RELIEF = 40;
const SLICE = 256, PAD = 48, SH = SLICE + 2 * PAD;        // clay is drawn through a scratch strip of this many rows

const num = (v, d) => Number.isFinite(v) ? v : d, f = v => { const s = String(v); return /[.e]/.test(s) ? s : s + '.'; };

// ---------------------------------------------------------------- shaders
const head = (half, lush) => `#version 300 es
precision highp float; precision highp int; precision highp sampler2D; precision highp sampler2DArray;
#define HALF ${half ? 1 : 0}
#define LUSH ${lush ? 1 : 0}
#define tx(s,u) textureLod(s,u,0.)
#define ta(s,u,l) textureLod(s,vec3(u,l),0.)
uniform vec4 uVw; // the view: width, height, its left edge in the level | rows in the region
#define VS uVw.xy
#define CX uVw.z
#define WH vec2(LW,uVw.w)
#define CH (uVw.w+${2 * STEP}.)
const float LW=${W}.,RELIEF=${RELIEF}.; // LW: the level's width
${Object.entries(ART).filter(([k]) => !lush || k !== 'EXPOSURE' && k !== 'HAZE').map(([k, v]) => `const float ${k}=${f(v)};`).join('\n')}
${lush ? `uniform vec4 uAir; uniform float uHz; // the air: its colour, exposure | lamp light it catches
#define EXPOSURE uAir.a
#define HAZE uHz` : ''}
const vec3 GUM=vec3(1.,.32,.62);
vec3 lin(vec3 c){ return c*(c*(c*.3053+.6822)+.0125); }
#if HALF
vec4 encR(vec3 c,float a){ return vec4(c,a); }
vec3 decR(vec3 c){ return c; }
float encD(float d){ return d; }
float decD(float d){ return d; }
#else
vec4 encR(vec3 c,float a){ return vec4(sqrt(clamp(c*.25,0.,1.)),a); }
vec3 decR(vec3 c){ return c*c*4.; }
float encD(float d){ return clamp(d/256.+.5,0.,1.); }
float decD(float d){ return (d-.5)*256.; }
#endif
// material in three channels: rough | shine, over .5 = glows by itself | clear coat up, subsurface down
vec3 packM(vec4 m){ return vec3(m.x,m.y*.5,.5+.5*(m.z-m.w*(1.-m.z))); }
`;
const NOISE = `
float h12(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float vn(vec2 p){ vec2 i=floor(p),u=p-i; u=u*u*u*(u*(u*6.-15.)+10.); return mix(mix(h12(i),h12(i+vec2(1,0)),u.x),mix(h12(i+vec2(0,1)),h12(i+vec2(1,1)),u.x),u.y); }
float fbm(vec2 p){ float s=0.,a=.5; for(int i=0;i<4;i++){ s+=a*vn(p); p=mat2(1.6,1.2,-1.2,1.6)*p+17.; a*=.5; } return s/.9375; }
`;
const SPLINE = ` // smooth (cubic B-spline) lookup from four linear ones
vec4 spline(sampler2D s,vec2 uv,vec2 size){
  vec2 p=uv*size-.5,i=floor(p),u=p-i,w0=(1.-u)*(1.-u)*(1.-u)/6.,w1=(4.-6.*u*u+3.*u*u*u)/6.,w3=u*u*u/6.,w2=1.-w0-w1-w3,g0=w0+w1,g1=w2+w3;
  vec2 a=(i-.5+w1/g0)/size,b=(i+1.5+w3/g1)/size;
  return (tx(s,a)*g0.x+tx(s,vec2(b.x,a.y))*g1.x)*g0.y+(tx(s,vec2(a.x,b.y))*g0.x+tx(s,b)*g1.x)*g1.y; }
`;
const LIGHTS = `
uniform vec4 uL[${MAXL}];   // x y (region px) radius power
uniform vec3 uLc[${MAXL}];
uniform int uLn;
const float LAMP_FAR=720.; // px. In a narrow view (many lamps above one another) a lamp fades out before this, and no shadow is traced beyond it
float fall(float d){ float l=LIGHT_GAIN/(1.+d*d/(LIGHT_REACH*LIGHT_REACH)); return VS.x<LW?l*(1.-smoothstep(LAMP_FAR*.55,LAMP_FAR,d)):l; }
`;
const TONE = `
vec3 tone(vec3 c){ c*=EXPOSURE; c=c*(2.2*c+.05)/(c*(2.0*c+.66)+.10); return pow(clamp(c,0.,1.),vec3(.4545)); }
float vig(vec2 uv){ vec2 v=(uv-.5)*vec2(1.,.85); return 1.-VIGNETTE*dot(v,v)*smoothstep(.1,.75,length(v)); }
`;
const FULL_VS = `void main(){ gl_Position=vec4(float((gl_VertexID<<1)&2)*2.-1.,float(gl_VertexID&2)*2.-1.,0.,1.); }`;

// --- terrain, in a scratch strip whose first row is level row uO. Fields: r = anything solid (art too, so that clay meets a ledge
// flat and not with a rolled, bright edge), g = freshly cut, b = poo, a = art that has been eaten away. Blurred wide later: r and a
const HS = `const vec2 HS=vec2(${W / 2}.,${SH / 2}.); uniform float uO;`;
const CLAY_FIELD = `uniform sampler2D uField; uniform vec2 uG; out vec4 o; ${HS}${SPLINE}
void main(){ vec2 uv=(gl_FragCoord.xy*2.+vec2(0.,uO))/${CELL}./uG; o=vec4(0.); // a little wider than one cell, or the cells show as teeth along the edge
  for(int i=0;i<4;i++){ vec2 q=vec2(i&1,i>>1)*2.-1.; o+=.25*spline(uField,uv+vec2(q.x*.9+q.y*.45,q.y*.9-q.x*.45)/uG,uG); } }`;
const CLAY_BLUR = `uniform sampler2D uT; uniform vec2 uD; out vec4 o; ${HS}
void main(){ vec2 px=1./HS,uv=gl_FragCoord.xy*px,s=tx(uT,uv).ra; float w=1.;
  for(int i=1;i<9;i++){ float x=float(i)*1.5,k=exp(-x*x/36.); s+=k*(tx(uT,uv+uD*px*x).ra+tx(uT,uv-uD*px*x).ra); w+=2.*k; } s/=w; o=vec4(s.x,0.,0.,s.y); }`;
const CLAY_HEIGHT = `uniform sampler2D uF,uB,uGrid; out vec4 o; ${HS}${NOISE}${SPLINE} // height (px) | cover | cut | depth inside the mass
float prof(float t){ t=1.-clamp(t,0.,1.); return sqrt(1.-t*t); }
void main(){
  vec2 p=gl_FragCoord.xy+vec2(0.,uO),uv=gl_FragCoord.xy*.5/HS; vec4 F=spline(uF,uv,HS); float b=spline(uB,uv,HS).r;
  vec2 dg=vec2(dFdx(b),dFdy(b)); float db=dg==vec2(0.)?0.:atan(dg.y,dg.x); if(F.r<.02){ o=vec4(0.); return; }
  float cut=clamp(F.g*1.25/max(F.r,.25),0.,1.),n1=fbm(p*.021),n2=fbm(p*.075+40.),poo=smoothstep(.3,.7,F.b/max(F.r,.05));
  float gum=0.,puff=0.,dung=0.; if(poo>0.){ ivec2 gm=textureSize(uGrid,0)-1,b0=ivec2(floor(p/${CELL}.)); float ws=1e-5; // springy pads are smooth and fat, marshmallow is puffy
    for(int y=-2;y<3;y++)for(int x=-2;x<3;x++){ ivec2 j=b0+ivec2(x,y); vec4 e=texelFetch(uGrid,clamp(j,ivec2(0),gm),0); if(e.r<.02||e.a>.5)continue; vec2 n=(vec2(j)+.5)*${CELL}.-p; float w=exp(-dot(n,n)*.03)*e.r; int k=int(e.a*15.94+.5); ws+=w; if(k==4)gum+=w; if(k==5)puff+=w; if(k==7)dung+=w; } gum=smoothstep(.35,.65,gum/ws)*poo; puff=puff/ws*poo; dung=dung/ws*poo; }
  float e=F.r-.5+(n2-.5)*.22*(1.-cut*.6)*(1.-gum);                         // hand-made outline
  float in1=e*2.2,in2=(b-.44)*1.9;
  // rounded shoulders where it is old, a crisper bevel with a squeezed-up lip where it was cut
  float body=mix(.30*prof(in1)+.70*prof(in2),.62*prof(in1*1.25)+.38*prof(in2),cut);
  body=mix(body,.72*prof(in1*1.5)+.28*prof(in2),poo*(1.-cut)*(1.-gum)*(1.-puff));  // set poo: a crisp shoulder, so that its top reads as ground
  body=mix(body,.35*prof(in1*.8)+.65*prof(in2*.9),gum); float h=CLAY_HEIGHT*body*(1.+.25*gum);
  h+=cut*2.6*smoothstep(.1,.5,in1)*smoothstep(.62,.2,in2);
  h+=cut*sin(db*14.+n1*18.)*.5*smoothstep(.65,.1,in2);
  // lumps, thumb dents, roughness
  float inner=smoothstep(.0,.5,in1)*(1.-gum);
  h+=((n1-.5)*2.*LUMPS+(n2-.5)*2.*FINE*1.6+(vn(p*.38)-.5)*FINE)*inner;
  vec2 c=floor(p/74.); float dent=0.;
  for(int y=-1;y<2;y++)for(int x=-1;x<2;x++){ vec2 g=c+vec2(x,y); float k=h12(g+3.7); if(k<.5)continue;
    vec2 q=p-(g+.2+.6*vec2(h12(g+11.),h12(g+23.)))*74.; float a=k*40.; q=mat2(cos(a),-sin(a),sin(a),cos(a))*q; float r=length(q*vec2(1.,1.5))/(15.+13.*h12(g+5.)); dent+=smoothstep(1.,.35,r)-.45*smoothstep(.35,.0,abs(r-1.12)); }
  h-=dent*LUMPS*.75*inner*(1.-cut);
  h+=puff*(1.-abs(2.*vn(p*.07+20.)-1.))*8.*smoothstep(.0,.5,in1); h+=dung*(vn(p*.045+60.)*8.+vn(p*.10+vec2(3.,9.))*1.6-4.)*smoothstep(.0,.5,in1); h+=poo*(1.-gum)*(1.-puff)*(1.-dung)*POO_FOLDS*sin(p.y*.52+n1*15.+2.2*sin(p.x*.045+n2*3.))*smoothstep(.15,.7,in1)*(1.-cut); // laid down in folds
  // fingerprints: whorled ridges in patches
  float patchy=smoothstep(.52,.66,vn(p*.017+90.))*(1.-cut)*(1.-poo)*inner; vec2 w=p+vec2(fbm(p*.012+7.),fbm(p*.012+70.))*150.;
  h+=patchy*PRINTS*sin(length(fract(w/210.)*210.-105.)*1.75);
  o=vec4(h,smoothstep(-.035,.035,e),cut,clamp(in2,-1.,2.));
#if !HALF
  o=vec4(h/RELIEF,o.g,cut,clamp(in2,0.,1.));
#endif
}`;
// what shows at the back of a tunnel: where there was clay at the start and there is still clay around it. rgb = its colour x a
const BACK = `uniform sampler2D uGrid,uWas; uniform vec2 uG; out vec4 o;
void main(){ vec2 uv=gl_FragCoord.xy/uG,L=uG*${CELL}.; float s=0.; vec4 z=vec4(0.); for(int i=0;i<28;i++){ float r=sqrt((float(i)+.5)/28.)*58.,a=float(i)*2.39996; vec2 u=vec2(cos(a),sin(a))*r/L; s+=tx(uGrid,uv+u).r; z+=tx(uWas,uv+u*.24); }
  float k=smoothstep(.12,.34,s/28.)*smoothstep(.45,1.,z.a/28.); o=vec4(z.rgb/max(z.a,.01)*k,k); }`;
// terrain into the rolling window. uO0 = level row of texture row 0 in this piece of it. Art shows its baked picture as far as its cells
// stand; along a bite it shows flesh, modelled like cut clay. Everything else is modelled clay.
const CLAY_FINAL = `uniform sampler2D uHt,uF,uB,uPal,uGrid; uniform sampler2DArray uSet; uniform float uO0,uSy; layout(location=0) out vec4 o0; layout(location=1) out vec4 o1; layout(location=2) out vec4 o2; ${HS}${NOISE}
#if HALF
#define HU 1.
#else
#define HU RELIEF
#endif
#if LUSH
float glowAt(vec2 p){ ivec2 gm=textureSize(uGrid,0)-1,b=ivec2(floor(p/${CELL}.)); float s=0.,w=1e-5; for(int y=-2;y<3;y++)for(int x=-2;x<3;x++){ ivec2 j=clamp(b+ivec2(x,y),ivec2(0),gm); vec4 e=texelFetch(uGrid,j,0); if(e.r<.02)continue; vec2 n=(vec2(b+ivec2(x,y))+.5)*${CELL}.-p; float k=exp(-dot(n,n)*.07)*e.r; w+=k; s+=k*texelFetch(uPal,ivec2(int(e.b*255.+.5),2),0).a; } return s/w; }
void heat(vec2 p){ ivec2 gm=textureSize(uGrid,0)-1,b=ivec2(floor(p/${CELL}.)); vec4 s=vec4(0.); float w=1e-5; for(int y=-2;y<3;y++)for(int x=-2;x<3;x++){ vec4 e=texelFetch(uGrid,clamp(b+ivec2(x,y),ivec2(0),gm),0); if(e.r<.02)continue; vec2 n=(vec2(b+ivec2(x,y))+.5)*${CELL}.-p; float k=exp(-dot(n,n)*.07)*e.r; vec4 c=texelFetch(uPal,ivec2(int(e.b*255.+.5),4),0); w+=k; s+=k*vec4(c.rgb*c.a,c.a); }
  if(s.a<=0.)return; float k=smoothstep(.12,.7,s.a/w),l=dot(o0.rgb,vec3(.35,.45,.2)),h=smoothstep(.15,.65,o1.b); o0.rgb=mix(o0.rgb,min(s.rgb/s.a*(.40+.75*l)*vec3(1.,.72,.6)+vec3(.05,.10,.02)*h,1.),k*.9); } // red-hot: its own shades in the colour of the glow, yellower where it stands proud
#define LIT(m) { float gw=glowAt(p); if(gw>.02){ m.g=.5+.24*min(gw,1.); heat(p); } }
#else
#define LIT(m)
#endif
void main(){
  ivec2 t=ivec2(gl_FragCoord.xy)+ivec2(0,int(uO0-uSy)); vec4 a=texelFetch(uSet,ivec3(t,0),0),r=texelFetch(uSet,ivec3(t,1),0),sm=texelFetch(uSet,ivec3(t,2),0);
  o0=vec4(0.); o1=vec4(.5,.5,0.,0.); o2=vec4(packM(vec4(.66,.32,0.,.42)),1.); vec2 p=gl_FragCoord.xy+vec2(0.,uO0),fu=(p-vec2(0.,uO))*.5/HS; ivec2 i=ivec2(p-vec2(0.,uO)),m=ivec2(${W - 1},${SH - 1});
  vec4 c=texelFetch(uHt,i,0),F=tx(uF,fu); float gone=a.a>0.?tx(uB,fu).a:0.; if(a.a<=0.&&c.g<=0.)return;
  if(a.a>.996&&gone<.012){ o0=a; o1=vec4(r.rg,r.a,0.); o2=vec4(packM(sm),1.); LIT(o2) return; }       // whole art
  float art=a.a; if(gone>.005)art*=smoothstep(-.04,.04,.5-F.a+(fbm(p*.075+40.)-.5)*.13);        // the bite's edge
  float gx=texelFetch(uHt,min(i+ivec2(1,0),m),0).r-texelFetch(uHt,max(i-ivec2(1,0),ivec2(0)),0).r,gy=texelFetch(uHt,min(i+ivec2(0,1),m),0).r-texelFetch(uHt,max(i-ivec2(0,1),ivec2(0)),0).r;
  vec2 g=vec2(gx,gy)*.5*HU; g/=1.+length(g)*.25; vec3 N=normalize(vec3(-g,1.)); float in2=c.a;
  // which material: the cells around, looked up through a wobble so that a seam between two clays wanders. s: clay, f: the flesh of the art
  vec2 q=(p+vec2(fbm(p*.045)-.5,fbm(p*.045+30.)-.5)*22.)/${CELL}.,q0=p/${CELL}.; ivec2 gm=textureSize(uGrid,0)-1,b=ivec2(floor(q)),b0=ivec2(floor(q0)); vec3 skin=vec3(0.),fl=vec3(0.),fl2=vec3(0.),af=vec3(0.),af2=vec3(0.); float ws=0.,aw=0.,tough=0.,shine=0.,poo=0.,sc=0.,sa=0.;
  for(int y=-2;y<3;y++)for(int x=-2;x<3;x++){ // how much of what stands right here is art: without the wobble, or clay would creep round a ledge
    vec4 e=texelFetch(uGrid,clamp(b0+ivec2(x,y),ivec2(0),gm),0); vec2 n=(vec2(b0+ivec2(x,y))+.5)*${CELL}.-p; float w=exp(-dot(n,n)*.05)*e.r; if(e.a>.5){ sa+=w; if(gone>.005&&w>0.){ int k=int(e.b*255.+.5); w+=1e-5; af+=texelFetch(uPal,ivec2(k,1),0).rgb*w; af2+=texelFetch(uPal,ivec2(k,2),0).rgb*w; aw+=w; } } else sc+=w; }
  float share=sc/max(sc+sa,1e-5),k=c.g*smoothstep(.12,.34,share); o1.a=clamp(F.r,0.,1.)*share;
  vec3 kd=vec3(0.),col=vec3(0.); float dung=0.; vec4 cm=vec4(.66,.32,0.,.42); float n=fbm(p*.05+9.),fine=vn(p*.6)*.5+vn(p*.27)*.5,wob=(vn(p*.13)-.5)*.16+(vn(p*.4)-.5)*.06;
  if(k>0.&&art<.996){
    for(int y=-2;y<3;y++)for(int x=-2;x<3;x++){ ivec2 j=clamp(b+ivec2(x,y),ivec2(0),gm); vec4 e=texelFetch(uGrid,j,0); if(e.r<.02||e.a>.5)continue; vec2 d=vec2(j)+.5-q; float w=exp(-dot(d,d)*1.1)*e.r+1e-5; int k=int(e.b*255.+.5); if(int(e.a*15.94+.5)==7)dung+=w; if(k==1||k>127){ poo+=w; int g=int(e.a*15.94+.5); if(g>2&&g<6)kd[g==4?0:g==3?1:2]+=w; }
      vec4 s=texelFetch(uPal,ivec2(k,0),0),u=texelFetch(uPal,ivec2(k,1),0); skin+=s.rgb*w; tough+=s.a*w; fl+=u.rgb*w; shine+=u.a*w; fl2+=texelFetch(uPal,ivec2(k,2),0).rgb*w; ws+=w; }
    if(ws<=0.)k=0.; else { poo/=ws; kd/=ws; dung/=ws; kd.x=smoothstep(.35,.65,kd.x); skin/=ws; fl/=ws; fl2/=ws; tough/=ws; shine/=ws; 
    skin*=mix(.86+.30*n,.95+.1*n,tough); skin=mix(skin,min(skin*(.82+.42*skin/max(skin.r,max(skin.g,skin.b))),1.),smoothstep(.55,.8,vn(p*.02+50.))*.5*(1.-tough));
    skin=mix(skin,GUM*(.94+.10*n),max(kd.x*.92,kd.y*.34)); fl=mix(fl,GUM*.6+.4,max(kd.x*.8,kd.y*.3)); skin=mix(skin,skin*.45+vec3(.53,.51,.48),kd.z*.8);
    if(dung>0.){ vec2 z=mat2(.8,.6,-.6,.8)*p; float a=smoothstep(.36,.66,fbm(z*.045+33.)),b=smoothstep(.70,.92,vn(z*.17+5.)); vec3 c=mix(vec3(.15,.11,.055),vec3(.25,.27,.06),a*.8); c=mix(c,vec3(.42,.36,.13),b*.55); skin=mix(skin,c*(.75+.25*skin/max(skin.r,max(skin.g,skin.b))),dung*.9); fl=mix(fl,c*1.5,dung*.9); fl2=mix(fl2,c*.7,dung*.9); } // the monkey's: near black, slick, with olive patches and bits in it
    // the cut: pale rim, then a wavering vein, then skin
    float d=in2+wob,cut=smoothstep(.16,.36,c.b+wob*.4);
    float vein=smoothstep(.34,.40,d)*smoothstep(.70,.60,d);
    vec3 cc=mix(fl*(.88+.2*fine),fl2*(.9+.2*n),max(vein,smoothstep(.62,.72,d)*.55)); cc=mix(cc,fl2*.8,smoothstep(.10,-.06,in2)*.5);
    col=min(mix(skin*(.93+.14*fine),cc,cut*smoothstep(1.02,.84,d)),1.);
    col=mix(col,min(fl*1.12,1.),poo*(1.-cut)*POO_TOP*smoothstep(.22,.75,-N.y));  // a paler crust along the top edge
    cm=mix(vec4(.66,.32,0.,.42),vec4(.24,.72,.55,.12),shine); cm=mix(cm,vec4(.30,.78,.24,.12),poo); cm=mix(cm,vec4(.26,1.,.85,.10),max(kd.x,kd.y*.5)); cm=mix(cm,vec4(.92,.10,0.,.45),kd.z); cm=mix(cm,vec4(.20,.85,.15,.06),dung); cm.x=mix(cm.x,.8,cut*.6); } }
  else k=0.;
  vec3 ac=a.rgb; vec2 an=r.rg; float ah=r.a; vec3 am=packM(sm);
  if(gone>.005&&aw>0.&&art>0.){ // flesh along the bite: a pale rim, a wavering vein, a thin dark line where the glaze broke
    af/=aw; af2/=aw; float x=gone+wob*.16,fm=smoothstep(BITE,BITE+.018,x),v=smoothstep(.16,.19,x)*smoothstep(.31,.27,x); vec3 fc=mix(af*(.90+.16*fine),af2*(.92+.16*n),v);
    ac=mix(ac*(1.-.35*smoothstep(BITE-.035,BITE,x)),min(fc,1.),fm); an=mix(an,N.xy*.5+.5,fm); ah=mix(ah,min(clamp(c.r*HU/RELIEF,0.,1.),max(ah,.12)),fm); am=mix(am,packM(vec4(.74,.26,0.,.34)),fm); }
  float A=art+(1.-art)*k,x=A>0.?art/A:0.; if(A<=0.)return;
  o0=vec4(mix(col,ac,x),A); o1.rgb=vec3(mix(N.xy*.5+.5,an,x),mix(clamp(c.r*HU/RELIEF,0.,1.),ah,x)); o2=vec4(mix(packM(cm),am,x),1.); LIT(o2) }`;

// --- chunks: rgb = colour x weight, a = weight | wetness, radius / 16, x weight. Wet ones spread wider and smoother, so they run together
const CHUNK_VS = `layout(location=0) in vec4 a0; layout(location=1) in vec4 a1; uniform sampler2D uPal; uniform float uCam; // x y r seed | vx vy mat+256*fx wet
out vec2 q; flat out vec4 vC; flat out vec3 vS;
void main(){ q=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.; float sp=length(a1.xy),st=1.+min(max(sp-160.,0.)*.0012,.9); vec2 ax=sp>1.?a1.xy/sp:vec2(1,0);
  int mf=int(a1.z+.5),m=mf&255,fx=mf>>8; float wt=a1.w; if((fx&21)!=0)wt=max(wt,.75); if((fx&8)!=0)wt=0.; if((fx&64)!=0)wt=max(wt,texelFetch(uPal,ivec2(m,1),0).a*.5); // acid, gum and iron shine; marshmallow does not
  float R=a0.z*mix(1.95,2.5,a1.w)*((fx&8)!=0?1.25:1.); vec2 w=a0.xy+ax*q.x*R*st+vec2(-ax.y,ax.x)*q.y*R/sqrt(st); w.y-=uCam; vS=vec3(a0.w*83.,wt,a0.z/16.); // x stays in LEVEL px: this picture is as wide as the level, whatever the camera shows of it
  vec3 c=texelFetch(uPal,ivec2(m,fract(a0.w*7.7)<.3?2:(fx&64)!=0&&fract(a0.w*7.7)<.5?1:0),0).rgb*(1.02+.16*fract(a0.w*3.1));
  if((fx&1)!=0)c=mix(c,vec3(.72,.95,.10),.62); if((fx&2)!=0)c=mix(c,vec3(.95,.34,.05),.45); if((fx&4)!=0)c=mix(c,vec3(1.,.42,.68),.5); if((fx&8)!=0)c=mix(c,vec3(.97,.93,.88),.6); if((fx&16)!=0)c=mix(c,vec3(.20,.21,.25),.65); vC=vec4(min(c,1.),1.);
  gl_Position=vec4(w/vec2(LW,VS.y)*2.-1.,0.,1.); }`;
const CHUNK_FS = `in vec2 q; flat in vec4 vC; flat in vec3 vS; layout(location=0) out vec4 o; layout(location=1) out vec4 o1; ${NOISE}
void main(){ float d=1.-dot(q,q); if(d<=0.)discard; float w=d*d*mix(.72+.56*vn(q*2.3+vS.x),.8,vS.y);
#if !HALF
  w*=.4;
#endif
  o=vC*w; o1=vec4(vS.yz*w,0.,0.); }`;
const CG = `
#if HALF
const float CG=1.;
#else
const float CG=2.5;
#endif
`;
// --- what is baked at one texel to a level px, seen from close by: Catmull-Rom in five linear lookups instead of plain linear, so that edges and grain stay crisp
const CRISP = `
struct Cr { vec2 a,b,c,s0,s1,g; vec4 w; float m; }; // columns and rows before, at and after the point | the same for a smooth cubic (two linear lookups a way), and how they are mixed | weights
Cr crisp(vec2 uv,vec2 sz){ vec2 p=uv*sz,c=floor(p-.5)+.5,f=p-c,w0=f*(-.5+f*(1.-.5*f)),w1=1.+f*f*(-2.5+1.5*f),w2=f*(.5+f*(2.-1.5*f)),w3=f*f*(-.5+.5*f),w=w1+w2; Cr k; k.a=(c-1.)/sz; k.b=(c+w2/w)/sz; k.c=(c+2.)/sz; k.w=vec4(w.x*w0.y,w0.x*w.y,w3.x*w.y,w.x*w3.y); k.m=w.x*w.y;
  vec2 h=1.-f,v0=h*h*h/6.,v1=2./3.-f*f*(1.-.5*f),v3=f*f*f/6.,g1=1.-v0-v1,g0=v0+v1; k.g=g1; k.s0=(c-1.+v1/g0)/sz; k.s1=(c+1.+v3/g1)/sz; return k; }
#define CR5(f) clamp((f(k.b)*k.m+f(vec2(k.b.x,k.a.y))*k.w.x+f(vec2(k.a.x,k.b.y))*k.w.y+f(vec2(k.c.x,k.b.y))*k.w.z+f(vec2(k.b.x,k.c.y))*k.w.w)/(k.m+k.w.x+k.w.y+k.w.z+k.w.w),0.,1.)
#define SMOOTH(f) mix(mix(f(k.s0).a,f(vec2(k.s1.x,k.s0.y)).a,k.g.x),mix(f(vec2(k.s0.x,k.s1.y)).a,f(k.s1).a,k.g.x),k.g.y)
float edge(float a,float g){ return clamp((a-.5)*g+.5,0.,1.); } // an outline: SMOOTH first, or the steps of its texels show, then as narrow as the canvas can draw it
`;
// --- full-size surface: the window, plus the chunk field. All three targets hold value x cover; cover in every alpha
const SURF = `uniform sampler2D uC,uCw; uniform sampler2DArray uS; uniform float uCs,uCam,uMag; uniform vec2 uRes; layout(location=0) out vec4 o0; layout(location=1) out vec4 o1; layout(location=2) out vec4 o2; ${CG} ${NOISE} ${CRISP}
#define S0(u) ta(uS,u,0.)
#define S1(u) ta(uS,u,1.)
#define S2(u) ta(uS,u,2.)
float sk(vec2 uv,float b,float h){ float x=max(tx(uC,uv).a*CG+b-.30,0.),t=x/(x+.32); return h*(.82*sqrt(t*(2.-t))+.24*sqrt(x)); } // height of the chunk skin, px; b = help from the clay next to it, h = full height
void main(){
  vec2 uv=gl_FragCoord.xy/uRes,l=vec2((uv.x*VS.x+CX)/LW,(uv.y*VS.y+uCam)/CH),cu=vec2(l.x,uv.y); vec4 a=ta(uS,l,0.),s=ta(uS,l,1.),m=ta(uS,l,2.),c=tx(uC,cu)*CG; float w=c.a;
  if(uMag>1.){ Cr k=crisp(l,vec2(LW,CH)); a=CR5(S0); s=CR5(S1); m=CR5(S2); a.a=edge(SMOOTH(S0),uMag*1.2); } // uMag: canvas px to a level px
  s.rg=(s.rg-.5)*BAKED_NORMAL+.5; o0=a; o1=vec4(s.rgb,a.a); o2=vec4(m.rgb,a.a);
  if(w>.03){
    float b=s.a*.35*smoothstep(.03,.2,w),k=smoothstep(.29,.37,w+b);
    if(k>0.){
      float e=max(1.,uCs*.75); vec2 dx=vec2(e/LW,0.),dy=vec2(0.,e/VS.y);
      vec2 wr=tx(uCw,cu).rg*CG/w; float wet=clamp(wr.x,0.,1.),h=wr.y*16.*mix(1.75,1.55,wet);
      vec2 g=vec2(sk(cu+dx,b,h)-sk(cu-dx,b,h),sk(cu+dy,b,h)-sk(cu-dy,b,h))*.5/e; if(wet>.05){ vec2 lp=(uv*VS+vec2(CX,uCam))*.07; g+=wet*WET_RIPPLE*(vec2(vn(lp),vn(lp+37.))+.5*vec2(vn(lp*2.3+11.),vn(lp*2.3+71.))-.75); } g/=1.+length(g)*.35; vec3 N=normalize(vec3(-g,1.));
      vec3 col=c.rgb/w*mix(.72+.28*smoothstep(.3,.75,w),WET_DARK,wet); float kk=uMag>1.?k/max(a.a+k-a.a*k,.001):a.a>0.?k:1.;
      o0=vec4(mix(a.rgb,col,kk),max(a.a,k)); float hh=min(s.b*.55*a.a+sk(cu,b,h)/RELIEF,1.);
      o1=vec4(mix(s.rg,N.xy*.5+.5,kk),mix(s.b*a.a,hh,k),o0.a); o2=vec4(mix(m.rgb,packM(mix(vec4(.80,.22,0.,.30),vec4(.22,1.,.16,.04),smoothstep(.05,.9,wet))),kk),o0.a); } }
  o0.rgb*=o0.a; o1.rgb*=o0.a; o2.rgb*=o0.a; }`;

// --- sprites. uV = what the target shows, in level px: left, top, width, height. mask: the quarter-size copy that casts the shadows
const SPR_VS = `layout(location=0) in vec4 a0; layout(location=1) in vec4 a1; layout(location=2) in vec4 a2; layout(location=3) in vec4 a3; // x y rot flip*scale | frame x y w h | ax ay glow flash | mat, alpha
uniform sampler2D uA; uniform vec4 uV; uniform float uMag; out vec2 uv; out vec2 vL; flat out vec4 vR; flat out vec4 vB; flat out vec4 vM; flat out vec2 vG;
void main(){ vec2 q=vec2(gl_VertexID&1,gl_VertexID>>1),l=(q*a1.zw-a2.xy)*abs(a0.w); vL=l; l.x*=sign(a0.w); float c=cos(a0.z),s=sin(a0.z); vM=a3; vG=a2.zw; vec2 uAt=vec2(textureSize(uA,0));
  uv=(a1.xy+q*a1.zw)/uAt; vB=vec4(a1.xy+.5,a1.xy+a1.zw-.5)/uAt.xyxy; vR=vec4(c,s,sign(a0.w),uMag>1.?abs(a0.w)*uMag:0.); // .. | canvas px to a texel, when seen from close by
  gl_Position=vec4((a0.xy+vec2(c*l.x-s*l.y,s*l.x+c*l.y)-uV.xy)/uV.zw*2.-1.,0.,1.); }`;
const SPR_FS = mask => `in vec2 uv; in vec2 vL; flat in vec4 vR; flat in vec4 vB; flat in vec4 vM; flat in vec2 vG; uniform sampler2D uA,uR; ${mask ? '' : CRISP}
#define A0(u) tx(uA,clamp(u,vB.xy,vB.zw))
#define A1(u) tx(uR,clamp(u,vB.xy,vB.zw))
layout(location=0) out vec4 o0; layout(location=1) out vec4 o1; ${mask ? '' : 'layout(location=2) out vec4 o2;'}
void main(){ vec2 u=clamp(uv,vB.xy,vB.zw);
${mask ? `vec4 a=textureLod(uA,u,1.5); a.a*=vM.a; if(a.a<.02)discard; o0=a; o1=vec4(textureLod(uR,u,1.5).a,0.,0.,a.a); }` : `
  vec4 a=tx(uA,u); if(a.a<.01)discard; vec4 r=tx(uR,u); if(vR.w>1.3){ Cr k=crisp(u,vec2(textureSize(uA,0))); a=CR5(A0); r=CR5(A1); a.a=edge(SMOOTH(A0),1.+(vR.w-1.)*.8); } vec2 n=(r.rg*2.-1.)*BAKED_NORMAL; n.x*=vR.z; n=vec2(vR.x*n.x-vR.y*n.y,vR.y*n.x+vR.x*n.y); a.a*=vM.a;
  float e=vG.y*.45; vec3 m=vM.xyz; if(vG.x>0.){ float d=length(vL)/vG.x,k=smoothstep(1.35,.95,d)*smoothstep(.35,.7,dot(a.rgb,vec3(.4,.4,.2))); e=max(e,k*(.72+.28*smoothstep(1.,0.,d))); }
#if LUSH
  if(e>0.)m.y=.75+.25*e; else if(vG.x<0.)m.y=mix(m.y,.74,-vG.x*smoothstep(.08,.5,dot(a.rgb,vec3(.4,.4,.2)))*(.3+.7*smoothstep(.2,.55,1.-min(a.r,min(a.g,a.b))/max(max(a.r,max(a.g,a.b)),.05)))); // (pale paint shines less: a cap, not its stalk)
#else
  if(e>0.)m.y=max(.5+.5*e,m.y);
#endif
  o0=vec4(mix(a.rgb,vec3(1.),vG.y),a.a); o1=vec4(n*.5+.5,r.a,a.a); o2=vec4(m,a.a);
#if LUSH
  if(vM.x<0.)o1.a=o2.a=0.; // a stain: colour only
#endif
  }`}`;
// the light of what glows, at quarter size: clay from the grid (palette row 3 = its glow), then the sprites
const LUM = `uniform sampler2D uGrid,uPal; uniform float uO; out vec4 o; void main(){ ivec2 i=ivec2(gl_FragCoord.xy)+ivec2(0,int(uO)); o=vec4(0.); if(i.y>=textureSize(uGrid,0).y)return; vec4 e=texelFetch(uGrid,i,0); o=vec4(texelFetch(uPal,ivec2(int(e.b*255.+.5),3),0).rgb*e.r,1.); }`;
const LUM_FS = `in vec2 uv; in vec2 vL; flat in vec4 vR; flat in vec4 vB; flat in vec4 vM; flat in vec2 vG; uniform sampler2D uA; out vec4 o;
void main(){ vec4 a=textureLod(uA,clamp(uv,vB.xy,vB.zw),1.5); a.a*=vM.a; vec3 c=lin(a.rgb); float pale=.3+.7*smoothstep(.2,.55,1.-min(a.r,min(a.g,a.b))/max(max(a.r,max(a.g,a.b)),.05)); c*=pale; c=c*c/max(max(c.r,max(c.g,c.b)),.05); c=max(c,c.r*vec3(0.,.32,.16)); o=vec4(c*-vG.x*a.a,a.a); }`;
// what turns in an oil pool: pale skeins, and fat slow bubbles. Screened over the black that SHADE leaves there (in SHADE itself this cost 2 ms, wherever there was any oil or none)
const OIL_VS = `uniform vec4 uB,uR; out vec2 P0; out vec2 uv; void main(){ P0=mix(uB.xz,uB.yw,vec2(gl_VertexID&1,gl_VertexID>>1)); uv=(P0-vec2(CX,uR.z))/VS; gl_Position=vec4(uv.x*2.-1.,1.-uv.y*2.,0.,1.); }`;
const OIL = `in vec2 P0; in vec2 uv; uniform sampler2DArray uG; uniform vec4 uB,uR; uniform vec3 uTint,uAmb; uniform float uT; out vec4 o; ${LIGHTS}${NOISE}
float two(vec2 p){ return (vn(p)*2.+vn(mat2(1.6,1.2,-1.2,1.6)*p+17.))/3.; }
void main(){ float dp=P0.y-uB.z,air=1.-ta(uG,uv,0.).a,lip=LIQ_LIP; if(dp<0.||air<.02){ o=vec4(0.); return; } float y=P0.y+uR.x,seed=uB.x*.13; vec3 I=uAmb*AMBIENT; for(int j=0;j<uLn;j++)I+=uLc[j]*uL[j].w*fall(length(uL[j].xy-P0))*.7;
  vec2 w=vec2(P0.x*.0075,y*.017)+seed; float z=uT*.016,a=vn(w*1.2+vec2(z,-z*.6)),b=vn(w*1.3+vec2(7.3-z*.7,3.1+z)),v=two(w*1.25+2.4*vec2(a,b))+.09*vn(w*6.+9.*a);
  float s=abs(fract(v*4.2+a)-.5)*2.,l=pow(smoothstep(.45,1.,s),2.2)*.6+.5*smoothstep(.90,.97,s),e=smoothstep(.34,.58,b)*exp(-dp*.005)*smoothstep(lip-2.,lip+10.,dp);
  vec3 c=uTint*(.8+.2*cos(6.283*(v*2.2+vec3(0.,.33,.67))))*l*e*(I*.75+.04);
  vec2 q=vec2(P0.x,y+uT*8.),n=floor(q/70.); float g=h12(n+seed); q-=(n+.25+.5*vec2(h12(n+seed+3.),h12(n+seed+7.)))*70.; q.x+=sin(uT*.7+g*40.)*2.;
  if(g<.30){ float r=4.+g*22.,d=length(q); c+=uTint*dot(I,vec3(.33))*smoothstep(lip+13.,lip+30.,dp)*(smoothstep(1.7,.2,abs(d-r))*(.20+.30*smoothstep(.3,-.9,q.y/r))+.8*smoothstep(2.2,.4,length(q+vec2(.38,.42)*r))); }
  o=vec4(pow(clamp(c,0.,1.),vec3(.4545))*smoothstep(0.,.06,dot(c,vec3(.33)))*air,0.); }`;
// what rises in a boiling pool and off it: streams of bubbles, and wisps of steam above the surface. Screened over the picture, like the oil's skeins
const BOIL_VS = OIL_VS.replace('mix(uB.xz,', 'mix(uB.xz-vec2(0.,140.),');
const BOIL = `in vec2 P0; in vec2 uv; uniform sampler2DArray uG; uniform vec4 uB,uR; uniform vec3 uTint,uAmb; uniform float uT; out vec4 o; ${LIGHTS}${NOISE}
float pearls(vec2 p,float cell,float v,float seed,float share){ p.y+=uT*v; vec2 n=floor(p/cell); float g=h12(n+seed); if(g>share)return 0.; vec2 q=p-(n+.25+.5*vec2(h12(n+seed+3.),h12(n+seed+7.)))*cell; q.x+=sin(uT*5.+g*90.)*1.6; float r=cell*(.07+.13*g/share),d=length(q); return smoothstep(1.3,.2,abs(d-r))*(.35+.4*smoothstep(.4,-.9,q.y/r))+.8*smoothstep(1.7,.3,length(q+vec2(.38,.42)*r)); }
void main(){ float dp=P0.y-uB.z,cov=ta(uG,uv,0.).a,seed=uB.x*.13,side=smoothstep(uB.x+20.,uB.x+80.,P0.x)*smoothstep(uB.y-20.,uB.y-80.,P0.x); if(dp>0.&&cov>.97){ o=vec4(0.); return; } vec3 I=uAmb*AMBIENT; for(int j=0;j<uLn;j++)I+=uLc[j]*uL[j].w*fall(length(uL[j].xy-P0))*.7;
  float m=dot(I,vec3(.35,.45,.2)),y=P0.y+uR.x; vec3 c=vec3(0.);
  if(dp>LIQ_LIP){ float k=pearls(vec2(P0.x,y),26.,120.,seed,.75)+pearls(vec2(P0.x+9.,y),48.,165.,seed+5.,.5); c=(uTint*.6+.35)*m*k*smoothstep(LIQ_LIP,LIQ_LIP+12.,dp)*(1.-cov)*.7; }
  else if(dp<2.){ float h=max(-dp,0.),x=P0.x+18.*sin(h*.028-uT*.9+P0.x*.012)*smoothstep(0.,60.,h); float n=vn(vec2(x*.022+seed,h*.017-uT*.62))*.62+vn(vec2(x*.055-3.,h*.034-uT*1.05+9.))*.38; n=smoothstep(.34+h*.0020,.98,n)*exp(-h*.013)*smoothstep(-2.,10.,h)*smoothstep(138.,90.,h)*side; c=mix(vec3(m),I,.45)*vec3(.96,1.,1.)*n*.34*(1.-.55*cov); }
  o=vec4(pow(clamp(c,0.,1.),vec3(.4545))*smoothstep(0.,.03,dot(c,vec3(.33))),0.); }`;
// steam: sprites that are only a film over the finished picture. Lit softly from all round, thinner where someone stands in it
const VAP_VS = SPR_VS.slice(0, -1) + ' gl_Position.y=-gl_Position.y; }';
const VAP = `in vec2 uv; in vec2 vL; flat in vec4 vR; flat in vec4 vB; flat in vec4 vM; flat in vec2 vG; uniform sampler2D uA,uR,uP; uniform sampler2DArray uSi,uG,uS; uniform vec4 uW; uniform vec2 uPs,uRes; uniform vec3 uAmb; out vec4 o; ${LIGHTS}${TONE}
void main(){ vec2 u=clamp(uv,vB.xy,vB.zw); vec4 a=tx(uA,u); a.a*=vM.a; if(a.a<.006)discard; vec2 n=tx(uR,u).rg*2.-1.; n.x*=vR.z; n=vec2(vR.x*n.x-vR.y*n.y,vR.y*n.x+vR.x*n.y);
  vec2 s=vec2(gl_FragCoord.x,uRes.y-gl_FragCoord.y)/uRes,P=s*VS+vec2(CX,uW.z),rv=P/WH,q=clamp(rv*uPs,vec2(.5),uPs-.5),S=uPs*2.; vec3 I=uAmb*AMBIENT+.11+(decR(tx(uP,q/S).rgb)+decR(tx(uP,(q+vec2(uPs.x,0.))/S).rgb)+decR(tx(uP,(q+vec2(0.,uPs.y))/S).rgb)+decR(tx(uP,(q+uPs)/S).rgb))*.35*BOUNCE;
  vec4 va=ta(uSi,rv,0.),vb=uLn>4?ta(uSi,rv,2.):vec4(0.); for(int j=0;j<${MAXL};j++){ if(j>=uLn)break; vec2 v=uL[j].xy-P; float d=length(v); I+=uLc[j]*(uL[j].w*fall(d)*(j<4?va[j]:vb[j-4])*(1.0+.5*dot(n,v/max(d,1.)))); }
  float me=smoothstep(.2,.8,ta(uG,s,0.).a-ta(uS,vec2(rv.x,(P.y+uW.x)/CH),0.).a); a.a*=mix(1.,STEAM_THIN,me);
  o=vec4(mix(tone(lin(a.rgb)*I),a.rgb,.42)*vig(s)*a.a,a.a); // (partly its own white: a blast that hurts must be seen in a dark corner too)
  }`;
// motes: discs of light far out of focus, behind whatever is in the play layer
const MOTE_VS = `layout(location=0) in vec4 a0; out vec2 q; out vec2 uv; flat out vec2 vA; // x y (view px) r light
void main(){ q=(vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.)*(a0.z+1.); vA=a0.zw; vec2 p=a0.xy+q; uv=p/VS; gl_Position=vec4(uv.x*2.-1.,1.-uv.y*2.,0.,1.); }`;
const MOTE = `in vec2 q; in vec2 uv; flat in vec2 vA; uniform sampler2DArray uG; uniform vec3 uTint; out vec4 o;
void main(){ float d=length(q)/vA.x,k=smoothstep(1.,.62,d)*(.62+.38*smoothstep(.2,.8,d))*vA.y*(1.-ta(uG,uv,0.).a); o=vec4(uTint*k,0.); }`;
// soap bubbles: a thin rim with the colours of an oil film, a window in the upper left. light over 1: how far it has burst
const BUB = `in vec2 q; in vec2 uv; flat in vec2 vA; uniform sampler2DArray uG; uniform vec3 uTint; out vec4 o;
void main(){ float burst=max(vA.y-1.,0.),r=vA.x,d=length(q)/r,px=1.3/r,an=atan(q.y,q.x),air=1.-ta(uG,uv,0.).a; if(d>1.||air<.02)discard; float w=.055+1.1/r,rim=smoothstep(1.-w-px*1.5,1.-w*.5,d)*smoothstep(1.,1.-px,d);
  if(burst>0.){ float k=smoothstep(.25,.75,sin(an*9.+r)*.5+.5)*(1.-burst); o=vec4(vec3(.95)*rim*k,rim*k)*air; return; }
  vec3 hue=.72+.28*cos(6.283*(an*.17+q.y/r*.35+r*.13+vec3(.0,.33,.67))); float body=.05+.10*d*d*d,wn=length((q-vec2(-.40,-.44)*r)*mat2(.8,.6,-.6,.8)/vec2(.30,.17)/r),lo=length((q-vec2(.42,.46)*r)/r)/.16;
  float hi=smoothstep(1.,.55,wn),h2=smoothstep(1.,.3,lo)*.45,sh=smoothstep(.62,.95,d)*smoothstep(-.2,.7,q.y/r)*.22; vec3 c=hue*uTint; float a=max(rim*.62,body);
  o=vec4(c*rim*.62+hue*uTint*body*(1.-rim)+(hi+h2),a+hi+h2); o=mix(o,vec4(vec3(.32,.42,.55)*sh,sh)+o*(1.-sh),1.-hi); o*=vA.y*air; o=min(o,1.); }`;
const CORD_VS = `uniform vec4 uE,uV; out vec2 q; flat out vec2 vN;
void main(){ vec2 d=uE.zw-uE.xy; float L=max(length(d),1.); d/=L; vN=vec2(-d.y,d.x); q=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.; q.y=(q.y*.5+.5)*L; gl_Position=vec4((uE.xy+d*q.y+vN*q.x*3.4-uV.xy)/uV.zw*2.-1.,0.,1.); }`;
const CORD_FS = `in vec2 q; flat in vec2 vN; layout(location=0) out vec4 o0; layout(location=1) out vec4 o1; layout(location=2) out vec4 o2;
void main(){ float x=q.x*3.4/2.4,k=clamp((1.-abs(x))*2.4+.5,0.,1.); x=clamp(x,-1.,1.); float tw=.12*sin(q.y*.9+x*2.); o0=vec4(vec3(.17,.10,.16)*(1.+tw),k); o1=vec4(vN*x*.8*.5+.5,.72+.1*sqrt(1.-x*x),k); o2=vec4(packM(vec4(.4,.5,.1,0.)),k); }`;

// --- coarse copy of the region, distance field
const COARSE = `uniform sampler2D uC; uniform sampler2DArray uS; uniform vec4 uR; layout(location=0) out vec4 o0; layout(location=1) out vec4 o1; ${CG} // uR: org, last level row, camera in the region
void main(){ vec2 p=gl_FragCoord.xy*${CELL}.; vec4 s=vec4(0.); float h=0.;
  for(int i=0;i<4;i++){ vec2 u=p+vec2(i&1,i>>1)*2.-1.; u=vec2(u.x/WH.x,min(u.y+uR.x,uR.y-1.)/CH); vec4 a=ta(uS,u,0.); s+=vec4(a.rgb*a.a,a.a); h+=ta(uS,u,1.).b*a.a; }
  s*=.25; h*=.25; s.rgb/=max(s.a,.01); float v=(p.y-uR.z)/VS.y;
  if(v>0.&&v<1.){ vec4 c=tx(uC,vec2(p.x/WH.x,v))*CG; float k=smoothstep(.29,.45,c.a); if(k>0.){ s.rgb=mix(s.rgb,c.rgb/c.a,k); h=mix(h,max(h,.3),k); s.a=max(s.a,k); } }
  o0=vec4(s.rgb,s.a*smoothstep(.04,.14,h/max(s.a,.05))); o1=vec4(h,0.,0.,1.); }`;
const PACK = `
vec4 pack(vec2 p){ vec2 v=floor(p*64.+.5),h=floor(v/256.); return vec4(h.x,v.x-h.x*256.,h.y,v.y-h.y*256.)/255.; }
vec2 unpack(vec4 c){ c=floor(c*255.+.5); return vec2(c.x*256.+c.y,c.z*256.+c.w)/64.; }
`; // coarse pixels, up to 1024; 1000 = none
const SEED = `uniform sampler2D uT; out vec4 o; ${PACK}
float c(ivec2 i){ return texelFetch(uT,clamp(i,ivec2(0),textureSize(uT,0)-1),0).a-.5; }
void main(){ ivec2 i=ivec2(gl_FragCoord.xy); float m=c(i),l=c(i-ivec2(1,0)),r=c(i+ivec2(1,0)),u=c(i-ivec2(0,1)),d=c(i+ivec2(0,1));
  o=pack(vec2(1000.)); bool s=m>0.;
  if(s!=(l>0.)||s!=(r>0.)||s!=(u>0.)||s!=(d>0.)){ vec2 g=vec2(r-l,d-u)*.5; float q=max(dot(g,g),.02); vec2 k=-g*m/q; o=pack(max(gl_FragCoord.xy+clamp(k,-1.,1.),0.)); } }`;
const FLOOD = `uniform sampler2D uT; uniform int uJ; out vec4 o; ${PACK}
void main(){ ivec2 i=ivec2(gl_FragCoord.xy),m=textureSize(uT,0)-1; float b=1e9;
  for(int y=-1;y<2;y++)for(int x=-1;x<2;x++){ ivec2 j=i+ivec2(x,y)*uJ; if(j.x<0||j.y<0||j.x>m.x||j.y>m.y)continue; vec4 t=texelFetch(uT,j,0); vec2 d=unpack(t)-gl_FragCoord.xy; float k=dot(d,d); if(k<b){ b=k; o=t; } } }`;
const DIST = `uniform sampler2D uT,uC; out vec4 o; ${PACK}
void main(){ ivec2 i=ivec2(gl_FragCoord.xy); float d=min(length(unpack(texelFetch(uT,i,0))-gl_FragCoord.xy)*${CELL}.,120.); o=vec4(encD(texelFetch(uC,i,0).a>.5?-d:d)); }`;

// --- how much of each lamp can be seen, four lamps a pass. o0: from the open air / the wall; o1: from the front of the matter
const SIGHT = `uniform sampler2D uD; uniform vec2 uSz; uniform int uAt; uniform vec3 uLa[${MAXL}]; layout(location=0) out vec4 o0; layout(location=1) out vec4 o1; ${LIGHTS}
void main(){ vec2 p=gl_FragCoord.xy/uSz*WH; vec4 a0=vec4(0.),a1=vec4(0.);
  for(int k=0;k<4;k++){ int j=k+uAt; if(j>=uLn)break;
    vec2 v=uL[j].xy-p; float R=uL[j].z,D=length(v); if(VS.x<LW&&D>LAMP_FAR+24.){ a0[k]=a1[k]=0.; continue; } float end=D-R*1.15,t=2.,vis=1.,path=0.; vec2 u=v/max(D,1.);
    for(int n=0;n<40;n++){ if(t>end)break; vec2 q=(p+u*t)/WH; if(q.y<0.||q.y>1.)break; float d=decD(tx(uD,q).r),w=max(R*t/D,3.);
      vis=min(vis,mix(1.,smoothstep(-min(w,3.5),w,d),smoothstep(WALL_GAP*.4,WALL_GAP*1.3,t)));
      float s=max(abs(d)*.92,3.4); path+=min(s,end-t)*smoothstep(2.5,-2.5,d); t+=s; if(vis<.004&&path>FACE_DEPTH*2.5)break; }
    float up=mix(1.,mix(LAMP_UP,1.,smoothstep(-.6,.3,-dot(u,uLa[j].xy))),uLa[j].z*smoothstep(R,R*3.,D)); // the shade throws the light down
    a0[k]=mix(WALL_FLOOR,1.,vis)*up; a1[k]=mix(FACE_FLOOR,1.,exp(-path*path/(FACE_DEPTH*(FACE_DEPTH*.55+path))))*mix(1.,up,.75); }
  o0=a0; o1=a1; }`;

// --- light leaving every coarse pixel; a = signed distance. uSh: how far the region moved since last frame (region heights)
const GLOW = `uniform sampler2D uD,uC,uWall,uP,uBk,uWet; \n#if LUSH\nuniform sampler2D uLum;\n#endif\n uniform sampler2DArray uV; uniform vec4 uX[${MAXX}]; uniform vec3 uXc[${MAXX}],uFar,uSun; uniform int uXn; uniform float uSh; uniform vec2 uRg; uniform vec4 uPl[${MAXPOOL}],uPt[${MAXPOOL}]; uniform int uPn; uniform vec2 uPs; out vec4 o; ${LIGHTS} // uRg: org, level height
void main(){ vec2 uv=gl_FragCoord.xy*${CELL}./WH,p=uv*WH,l=vec2(uv.x,(p.y+uRg.x)/uRg.y); vec4 c=texelFetch(uC,ivec2(gl_FragCoord.xy),0),w=tx(uWall,l),va=ta(uV,uv,0.),vb=uLn>4?ta(uV,uv,2.):vec4(0.); w.rgb/=max(w.a,.01);
  vec3 L=uSun; for(int j=0;j<${MAXL};j++){ if(j>=uLn)break; L+=uLc[j]*uL[j].w*fall(length(uL[j].xy-p))*(j<4?va[j]:vb[j-4]); }
  vec2 q=clamp((uv+vec2(0.,uSh))*uPs,vec2(.5),uPs-.5)/uPs*.5; vec3 b=decR(tx(uP,q).rgb)+decR(tx(uP,q+vec2(.5,0.)).rgb)+decR(tx(uP,q+vec2(0.,.5)).rgb)+decR(tx(uP,q+.5).rgb);
  vec3 D=L*.62,B=b*.25; vec3 I=D+B*.7; vec4 k=tx(uBk,l); vec3 air=mix(uFar*.5,lin(w.rgb)*I*WALL_DIM,w.a); air=mix(air,lin(k.rgb/max(k.a,.01))*TUNNEL_BACK*I,k.a);
  for(int j=0;j<uPn;j++){ vec4 r=uPl[j]; if(p.x>r.x&&p.x<r.y&&p.y>r.z&&p.y<r.w)air=mix(air,uPt[j].rgb*(I+uPt[j].a),.7*tx(uWet,l).r); }
  vec3 a=lin(c.rgb); float m=dot(a,vec3(.33)); a=max(mix(vec3(m),a,BOUNCE_COLOUR),0.);     // matter in a corner lights itself again and again: richer colour
  vec3 e=mix(air,a*D*1.6+lin(c.rgb)*B*.6, // what comes back must stay well under what went out, or the loop runs away
    smoothstep(.2,.7,c.a));
  for(int j=0;j<${MAXX};j++){ if(j>=uXn)break; e+=uXc[j]*uX[j].w*4.*smoothstep(uX[j].z,uX[j].z*.7,length(uX[j].xy-p)); }
#if LUSH
  e+=tx(uLum,uv).rgb*GLOW_OUT;
#endif
  o=encR(e,tx(uD,uv).r); }`;

// --- the lamps' light where there is nothing to give it a shape, one sample a coarse cell. o0: what the air catches, and the glare round each glass; o1: what reaches a liquid
const AIRL = `uniform sampler2DArray uV; layout(location=0) out vec4 o0; layout(location=1) out vec4 o1; ${LIGHTS}
void main(){ vec2 uv=gl_FragCoord.xy*${CELL}./WH,p=uv*WH; vec4 va=ta(uV,uv,0.),vb=uLn>4?ta(uV,uv,2.):vec4(0.); vec3 hz=vec3(0.),I=vec3(0.);
  for(int j=0;j<${MAXL};j++){ if(j>=uLn)break; float d=length(uL[j].xy-p),r=d/uL[j].z,a=1./(1.+d*d/(LIGHT_REACH*LIGHT_REACH)),v=j<4?va[j]:vb[j-4]; vec3 c=uLc[j]*uL[j].w; I+=c*(fall(d)*v*.8); hz+=c*(HAZE*a*a*v*LIGHT_GAIN*.5+HALO*min(18./uL[j].z,1.)*(exp(-r*r*.42)+.34/(1.+r*r*.4))); }
  o0=encR(hz,1.); o1=encR(I,1.); }`;

// --- one radiance cascade: 4^(i+1) directions, each a small picture of probes; merged with the next one up
const CASCADE = `uniform sampler2D uE,uN; uniform vec4 uK; uniform ivec4 uI; uniform vec3 uAmb; out vec4 o;
// uK: probe spacing, ray start, ray length .. uI: probes x, probes y, tiles per side, 1 = last
void main(){
  ivec2 f=ivec2(gl_FragCoord.xy),n=uI.xy,tile=f/n; vec2 pr=vec2(f-tile*n)+.5,p=pr*uK.x; int k=uI.z,di=tile.y*k+tile.x; float D=float(k*k),an=(float(di)+.5)/D*6.2831853; vec2 u=vec2(cos(an),sin(an));
  float t=uK.y,end=uK.y+uK.z,mn=max(3.,uK.z*.03),T=1.; vec3 L=vec3(0.);
  for(int s=0;s<16;s++){ vec2 q=(p+u*t)/WH; if(q.x<0.||q.y<0.||q.x>1.||q.y>1.){ L+=T*uAmb; T=0.; break; }
    vec4 e=tx(uE,q); float d=decD(e.a),st=min(max(abs(d),mn),end-t),a=1.-exp(-st*mix(.0022,.11,clamp(.5-d*.25,0.,1.))); L+=T*a*decR(e.rgb); T*=1.-a; t+=st; if(t>=end-.01||T<.02)break; }
  if(T>=.02){ if(uI.w==1)L+=T*uAmb; else { ivec2 m=n/2; vec2 c=clamp(pr*.5,vec2(.5),vec2(m)-.5),S=vec2(n*k); int k2=k*2; vec3 a=vec3(0.);
    for(int s=0;s<4;s++){ int d=di*4+s; a+=decR(tx(uN,(c+vec2(d%k2,d/k2)*vec2(m))/S).rgb); } L+=T*a*.25; } }
  o=encR(L,1.); }`;

// --- finished pictures: far layers (whole view) and front cut-outs (a box). Premultiplied
const FAR = `uniform sampler2D uT; uniform vec4 uK; uniform vec2 uRes,uO; out vec4 o; ${TONE} // uK: 1/width, 1/height of the picture in level px, -, 1 = opaque; uO: where in it the view begins
void main(){ vec2 uv=vec2(gl_FragCoord.x,uRes.y-gl_FragCoord.y)/uRes; o=tx(uT,(uv*VS+uO)*uK.xy); if(uK.w>.5)o.a=1.; o.rgb*=vig(uv); }`;
const PIC_VS = `uniform vec4 uB; out vec2 uv; void main(){ uv=vec2(gl_VertexID&1,gl_VertexID>>1); vec2 p=uB.xy+uv*uB.zw; gl_Position=vec4(p.x/VS.x*2.-1.,1.-p.y/VS.y*2.,0.,1.); }`;
const PIC = `in vec2 uv; uniform sampler2D uT; out vec4 o; void main(){ o=tx(uT,uv); }`;

// --- final. Writes colour x cover over the far layers
const SHADE = `uniform sampler2DArray uG,uS,uV; uniform sampler2D uP,uE,uH,uBk,uWet; uniform vec2 uPs,uRes; uniform int uCn; uniform vec3 uAmb,uSunC,uSunD; uniform float uT; uniform vec4 uR; // uR: org, level height, camera in the region
uniform vec4 uPl[${MAXPOOL}],uPt[${MAXPOOL}]; uniform vec3 uPk[${MAXPOOL}]; uniform int uPn; uniform vec4 uRp[${MAXRIP}]; uniform int uRn; // pools: box | linear tint, own glow | murk milk fizz. rings: x y age power
out vec4 o; ${LIGHTS}${TONE}${NOISE}${CRISP}
#if LUSH
#define RISE (K.z>1.5?82.:K.z>.5?26.:16.)
#else
#define RISE (K.z>.5?26.:16.)
#endif
#define W0(u) ta(uS,u,3.)
#define W1(u) ta(uS,u,4.)
uniform sampler2D uAi,uIl; uniform vec4 uNo[2]; // the lamps' light in the air, and what of it reaches a liquid (AIRL) | boxes (middle, half size) round what casts no lamp shadow, so that the distance field does not know it
vec2 P; float clr=0.; vec3 b0,b1,b2,b3; // clr: px round here in which nothing stands proud of the wall
vec3 bounce(vec2 n){ n*=.95; return .25*(b0*max(.55+n.x+n.y,0.)+b1*max(.55-n.x+n.y,0.)+b2*max(.55-n.x-n.y,0.)+b3*max(.55+n.x-n.y,0.)); } // tiles run 45, 135, 225, 315 degrees
float lobe(float nh,float a){ a*=a; float d=nh*nh*(a-1.)+1.; d=a/d; return d*d; } // GGX, peak 1
vec2 vw(vec2 p){ return (p-vec2(CX,uR.z))/VS; }
vec3 lit(vec3 al,vec3 N,float z,vec4 va,vec4 vb,vec4 m,float occ,float sun){ // m: rough shine coat subsurface
  vec3 dif=vec3(0.),spc=vec3(0.),ct=vec3(0.),bL=vec3(0.,0.,1.),bd=vec3(0.),bs=vec3(0.),bc=vec3(0.); float bw=-1.,far=0.;
  float ra=.03+m.x*m.x*.75,wr=m.w*WRAP,pk=mix(SPEC_SHARP,SPEC_CHALK,pow(m.x,.32))*m.y;
  for(int j=0;j<${MAXL};j++){ if(j>=uLn)break; vec2 v=uL[j].xy-P; float d=length(v); vec3 L=normalize(vec3(v,LIGHT_Z+LIGHT_LIFT*d-z)),I; float I0=uL[j].w*fall(d)*(j<4?va[j]:vb[j-4]); if(I0<.012)continue; I=uLc[j]*I0;
    float nl=dot(N,L),nh=max((nl+N.z)*inversesqrt(2.+2.*L.z),0.),on=smoothstep(-.02,.12,nl),sz=uL[j].z/(d+60.);
    vec3 cd=I*max((nl+wr)/(1.+wr),0.),cs=I*(on*lobe(nh,min(ra+sz*.35,1.))*pk),cc=m.z>.02?I*(on*lobe(nh,COAT_ROUGH+sz*.12)):vec3(0.);
    dif+=cd; spc+=cs; ct+=cc; float a=I.x+I.y+I.z; if(a>bw){ bw=a; far=d-uL[j].z*3.6; bL=L; bd=cd; bs=cs; bc=cc; } }
  if(uCn>0&&clr<(uCn>8?58.:21.)){ // small shadows cast by the relief itself, toward the strongest lamp
    float l=length(bL.xy),sl=bL.z/max(l,.05),t=1.8,s=0.,gr=uCn>8?1.28:1.62; vec2 u=bL.xy/max(l,.05);
    for(int i=0;i<16;i++){ if(i>=uCn||t>far)break; vec4 g=ta(uG,vw(P+u*t),1.); s=max(s,smoothstep(.3,2.+t*.22,g.b*RELIEF-24.*(1.-g.a)-z-t*sl)*(1.-t*.012)); t*=gr; if(uCn>8)t+=.6; }
    dif-=bd*s*.85; spc-=bs*s; ct-=bc*s; }
  { float nl=dot(N,uSunD),nh=max(dot(N,normalize(uSunD+vec3(0.,0.,1.))),0.); vec3 I=uSunC*sun; dif+=I*max((nl+wr)/(1.+wr),0.); spc+=I*lobe(nh,ra)*pk; ct+=I*lobe(nh,COAT_ROUGH)*step(0.,nl); }
  vec3 amb=uAmb*AMBIENT*(.75+.25*N.z-.2*N.y),bn=bounce(N.xy)*BOUNCE;
  vec3 c=al*(dif+(bn+amb)*occ)+al*al*dif*.35*(1.-m.z)+spc*mix(vec3(1.),al/max(max(al.r,max(al.g,al.b)),.05),.15*m.x);
  if(m.z>.02){ float F=.05+.95*pow(max(1.-N.z,0.),3.); vec2 r=N.xy*N.z*2.; vec3 room=(bounce(r)*BOUNCE*1.3+uAmb)*(.35+.65*smoothstep(.7,-.7,r.y)); c*=1.-(.4*F+COAT_DIM)*m.z; c+=m.z*(ct*COAT+room*(F*1.6)*COAT_ROOM*occ); }
  return c; }
float pebble(vec2 p,float cell,float t,float seed,out vec2 q){ p.y+=t; vec2 c=floor(p/cell); float a=h12(c+seed); q=p-(c+.25+.5*vec2(h12(c+seed+3.),h12(c+seed+7.)))*cell; q.x+=sin(t*.09+a*40.)*2.; return a; }
float swim(vec2 q){ return smoothstep(.25,.8,ta(uG,vw(q),0.).a-ta(uS,vec2(q.x/LW,(q.y+uR.x)/CH),0.).a); } // sprites and chunks only, not the set
void main(){
  vec2 uv=vec2(gl_FragCoord.x,uRes.y-gl_FragCoord.y)/uRes,P0=uv*VS+vec2(CX,uR.z); float ux=P0.x/LW; P=P0;
  // liquid: where is its surface here, and what does it bend
  int pj=-1; float dp=0.,wet=0.,slope=0.,stand=0.,lip=LIQ_LIP; for(int j=0;j<uPn;j++){ vec4 r=uPl[j]; if(P.x<r.x||P.x>r.y||P.y<r.z-14.||P.y>r.w)continue;
#if LUSH
    float uT=uPk[j].y>.9?uT*.35:uPk[j].z>1.5?uT*1.9:uT; // oil heaves, it does not ripple; boiling water is in a hurry
#endif
    float x=P.x,q=0.; q=1.3*sin(x*.041+uT*1.7)+.8*sin(x*.093-uT*2.3); slope=.053*cos(x*.041+uT*1.7)+.074*cos(x*.093-uT*2.3);
    if(P.y<r.z+24.)for(int i=0;i<uRn;i++){ vec4 k=uRp[i]; if(abs(k.y-r.z)>12.)continue; float d=abs(x-k.x),R=k.z*95.,e=(d-R)/9.,a=k.w*exp(-k.z*2.2)*exp(-e*e*.5); q-=a*7.*cos(e*2.2)*smoothstep(0.,.08,k.z); slope+=a*.55*sin(e*2.2)*sign(x-k.x); }
    q*=smoothstep(r.x,r.x+22.,x)*smoothstep(r.y,r.y-22.,x); dp=P.y-r.z-q; if(dp>-1.){ pj=j; vec2 k=tx(uWet,vec2(ux,(max(P.y,r.z+3.)+uR.x)/uR.y)).rg; stand=ta(uS,vec2(ux,(P.y+uR.x)/CH),0.).a; // the set's own outline cuts the liquid; what stands in it gets a film
      wet=clamp(dp+1.,0.,1.)*mix(k.r,k.g*smoothstep(0.,14.,dp),stand);
#if LUSH
      if(uPk[j].y>.9)wet*=1.-.7*smoothstep(.3,.8,stand); // black oil lies behind what stands in it
#endif
    } }
  if(wet>0.&&dp>lip&&stand<.5){ float a=min((dp-lip)*.12,1.)*wet; P+=a*vec2(2.1*sin(P0.y*.11+uT*2.1)+1.2*sin(P0.x*.05+P0.y*.21-uT*1.6),1.1*sin(P0.x*.09+uT*1.8)); if(ta(uS,vec2(ux,(P.y+uR.x)/CH),0.).a>.2)P=P0; }
  vec2 gv=vw(P),rv=P/WH,lv=vec2(rv.x,(P.y+uR.x)/CH),fv=vec2(rv.x,(P.y+uR.x)/uR.y);
  vec4 g0=ta(uG,gv,0.),g1=ta(uG,gv,1.),V0=ta(uV,rv,0.),V2=uLn>4?ta(uV,rv,2.):vec4(0.);
  vec2 q=clamp(rv*uPs,vec2(.5),uPs-.5),S=uPs*2.; b0=decR(tx(uP,q/S).rgb); b1=decR(tx(uP,(q+vec2(uPs.x,0.))/S).rgb); b2=decR(tx(uP,(q+vec2(0.,uPs.y))/S).rgb); b3=decR(tx(uP,(q+uPs)/S).rgb);
  float hb=tx(uH,rv).r*RELIEF; vec2 e=vec2(9.,0.)/WH; float hw=(tx(uH,rv+e).r+tx(uH,rv-e).r+tx(uH,rv+vec2(0.,9.)/WH).r+tx(uH,rv-vec2(0.,9.)/WH).r)*.25*RELIEF; hw=mix(hb,hw,.6);
  if(g0.a<.003&&!all(lessThan(abs(P-uNo[0].xy),uNo[0].zw))&&!all(lessThan(abs(P-uNo[1].xy),uNo[1].zw)))clr=decD(tx(uE,rv).a)-8.;
  vec2 su=uSunD.xy/max(uSunD.z,.2); vec3 O=vec3(0.); float A=0.,zf=-WALL_GAP-6.;
  if(g0.a<.997){ vec4 w=ta(uS,lv,3.),bk=tx(uBk,fv); bool close=uRes.x>VS.x*1.01; Cr k_; if(close){ Cr k=crisp(lv,vec2(LW,CH)); k_=k; float a=edge(SMOOTH(W0),uRes.x/VS.x*1.2); w=CR5(W0); w.a=a; }
    float k=smoothstep(.42,.56,bk.a+.05*(sin(P.y*.31+2.*sin(P.x*.13))+sin(P.x*.27+(P.y+uR.x)*.11))*step(.01,bk.a)); // a torn edge, not smoke
    if(w.a>0.||k>.01){ vec4 r=ta(uS,lv,4.),m=ta(uS,lv,5.); if(close){ Cr k=k_; r=CR5(W1); } vec3 N=normalize(vec3((r.rg*2.-1.)*WALL_NORMAL,max(r.b*2.-1.,.05))),al=lin(w.rgb)*WALL_DIM; float cv=w.a;
      if(k>.01){ float y=P.y+uR.x,a=P.x*.16+1.6*sin(y*.045)+.8*sin(P.x*.05+y*.021); N=normalize(mix(N,vec3(-cos(a)*.55,.12*sin(y*.21+P.x*.07),1.),k)); al=mix(al,lin(bk.rgb/max(bk.a,.01))*TUNNEL_BACK*(.8+.3*sin(a)),k); m=mix(m,vec4(.8,.2,0.,.4),k); cv=max(cv,k); }
      float sh=smoothstep(6.,24.,tx(uH,rv+su*20./WH).r*RELIEF)*.75; // drop shadow of the fill light
      vec3 c=lit(al,N,r.a*RELIEF*.4-WALL_GAP,V0,V2,m,1./(1.+hw*.05),1.-sh)/(1.+hw*.02); O=tone(c)*cv; A=cv; } }
  if(g0.a>.003){ vec3 g2=ta(uG,gv,2.).rgb/g0.a; g0.rgb/=g0.a; g1.rgb/=g0.a; vec2 n=g1.rg*2.-1.; float z=g1.b*RELIEF,bb=g2.b*2.-1.,\n#if LUSH\n em=max(g2.g*4.-3.,0.),gw=g2.g<.75?clamp(g2.g*4.17-2.1,0.,1.):0.; g2.g*=1.-.45*gw;\n#else\n em=max(g2.g*2.-1.,0.);\n#endif\n vec4 m=vec4(g2.r,min(g2.g*2.,1.),max(bb,0.),max(-bb,0.)); vec3 N=vec3(n,sqrt(max(1.-dot(n,n),.02))),al=lin(g0.rgb);
    if(em>.02)m=vec4(.5,.2,0.,.3); vec4 v1=ta(uV,rv,1.),v3=uLn>4?ta(uV,rv,3.):vec4(0.); zf=mix(zf,z,g0.a);
    float occ=1./(1.+max(hw-z,0.)*.075),sh=smoothstep(5.,20.,tx(uH,rv+su*12./WH).r*RELIEF-z)*.6; vec3 c=lit(al,N,z,v1,v3,m,occ,1.-sh)*mix(1.,occ,.6);
    float d=decD(tx(uE,rv).a); if(d>-26.&&m.w>.02){ vec3 thr=vec3(0.); // light coming through thin edges
      for(int j=0;j<${MAXL};j++){ if(j>=uLn)break; vec2 v=uL[j].xy-P; float D=length(v); thr+=uLc[j]*uL[j].w*fall(D)*(j<4?V0[j]:V2[j-4])*max(0.,.35+.65*dot(n,v/max(D,1.))); }
      c+=thr*al*sqrt(al/max(max(al.r,max(al.g,al.b)),.02))*THIN_GLOW*m.w*exp(min(d,0.)*.16); }
#if LUSH
    if(gw>0.){ c+=max(al,al.r*vec3(0.,.24,.12))*gw*GLOW_SELF*(.70+.3*n.y+.12*sin(P.x*.011+uT*.8)); } // lit from inside: brighter underneath, breathing a little
#endif
    if(em>.02){ vec3 lc=vec3(1.); float best=70.; for(int j=0;j<uLn;j++){ float D=length(uL[j].xy-P); if(D<best){ best=D; lc=uLc[j]; } } c=mix(c,(best<70.?lc*(1.2+7.*em*em):vec3(1.4)),smoothstep(0.,.6,em)); } // glowing glass, or a flash
    O=mix(O,tone(c),g0.a); A=mix(A,1.,g0.a); }
#if LUSH
  { vec3 I=(b0+b1+b2+b3)*.25*BOUNCE+uAmb; float v=VEIL*(1.-.85*g0.a)*(1.+.2*sin(P0.x*.006+(P0.y+uR.x)*.009+uT*.09)); O=mix(O,uAir.rgb*sqrt(min(dot(I,vec3(.35,.45,.2))*1.2,1.)),v); A=1.-(1.-A)*(1.-v); } // the air itself, as bright as the place
#endif
  // liquid over all of that
  if(wet>0.){ vec4 T=uPt[pj]; vec3 K=uPk[pj]; vec3 I=uAmb*AMBIENT+uSunC*.5+(b0+b1+b2+b3)*.25*BOUNCE; float y=P0.y+uR.x; vec4 va=V0,vb=V2;
    I+=decR(tx(uIl,P0/WH).rgb);
    I=mix(I,vec3(dot(I,vec3(.35,.45,.2))),LIQ_HUE);
    float thick=max(LIQ_FRONT-zf,0.)/(LIQ_FRONT+WALL_GAP),deep=max(dp-lip,0.),k=1.-exp(-(thick*K.x+deep*.010*K.x+.10)); k=mix(k,1.,(1.-A)*.6);
    float me=g0.a*(1.-ta(uS,vec2(ux,(P.y+uR.x)/CH),0.).a),rim=0.; if(dp>lip*.6&&clr<6.){ vec2 e=vec2(2.2,0.); rim=max(max(swim(P+e),swim(P-e)),max(swim(P+e.yx),swim(P-e.yx))); rim=max(rim-g0.a,0.)*(1.-stand); } // whoever swims: clearer, with a pale line of light round him
#if LUSH
    bool oil=K.y>.9; if(oil)T.rgb*=.6; k*=1.-(oil?SWIM_OIL:SWIMMER)*me;
#else
    k*=1.-SWIMMER*me;
#endif
    float ca=sin(P0.x*.052+1.7*sin(y*.043+uT*.9)+uT*.6)+sin(y*.071+1.9*sin(P0.x*.037-uT*.7)); ca=pow(1.-min(abs(ca)*.55,1.),3.); // light nets on what is under water
    vec3 li=lin(clamp(O/max(A,.01),0.,1.)); li*=mix(vec3(1.),T.rgb/max(max(T.r,T.g),T.b),(.62+.13*K.y)*(1.-.5*me)); li*=1.+ca*(1.-K.y)*1.5*min(dot(I,vec3(.33)),1.5)*exp(-deep*.02);
    vec3 body=T.rgb*(I*mix(.95,1.,K.y)*exp(-deep*.009*(1.-K.y))+T.a);
    vec3 c=mix(li,body,k)+rim*SWIMMER*(I*.5+T.rgb*I*.6); // both roughly in the units the eye sees
    vec2 bq; float cell=K.z>.5?21.:44.,a=pebble(vec2(P0.x,y),cell,uT*RISE,float(pj)*9.,bq); if(a<K.z*.55&&dp>lip+3.){ float r=1.2+a*4.2,d=length(bq); c+=(T.rgb*.6+.12)*dot(I,vec3(.33))*(smoothstep(1.2,.2,abs(d-r))*.55+smoothstep(1.4,.3,length(bq+r*.35))*.8); }
    c=pow(clamp(c/(1.+max(c-.75,0.)*.55),0.,1.),vec3(.4545)); O=mix(O,c,wet); A=mix(A,1.,wet*max(k,.8));
#if LUSH
    if(oil)wet=-wet*(1.-.7*me); // (what is left of it only says how black the air in front is)
#endif
    }
  // air: lamp light hanging in it, and glare round the glass
  vec3 hz=decR(tx(uAi,P0/WH).rgb);
#if LUSH
  hz*=(1.+.65*min(wet,0.))*uAir.rgb;
#endif
  vec3 ex=exp(-hz); float eg=dot(ex,vec3(.3333)); O=O*ex+(1.-ex); A=1.-(1.-A)*eg;
  O=O*vig(uv)+(h12(gl_FragCoord.xy+fract(uT*7.13)*311.)-.5)*.014*A;
  o=vec4(max(O,0.),A); }`;

// --- running water, and the skin of every pool: a thick glossy gel, poured over the clay. All pieces add exp(distance to their edge) into one
// small field, so they melt into one body wherever they meet: run into lip, lip into fall, fall into foot or pool. A second pass gives that
// body a rounded surface, bends and stains the picture behind it, and lights it with the same lamps as the clay
const GELK = .35, GEL_R = 8.5; // how sharply pieces join (1/px), px of rounding at the edge
const GEL_VS = `layout(location=0) in vec4 a0; layout(location=1) in vec4 a1; uniform vec4 uR; out vec2 p; flat out vec4 vB; flat out vec4 vK; // box in region px | kind and its three numbers
void main(){ vec2 q=vec2(gl_VertexID&1,gl_VertexID>>1); float k=a1.x; vec4 b=a0; vB=a0; vK=a1;
  if(k==6.){ float m=a0.z*3.4+8.; b=vec4(a0.xy-m,a0.xy+m); } else if(k==5.)b=vec4(a0.x-a0.z-46.,a0.y-22.,a0.x+a0.z+46.,a0.y+86.); else if(k==4.)b=vec4(a0.x-a0.z-40.,a0.y-34.,a0.x+a0.z+40.,a0.y+14.); else if(k==3.)b=vec4(a0.x,a0.y-22.,a0.z,a0.w+24.); else if(k==2.)b=vec4(min(a0.x,a0.z)-34.,a0.y-24.,max(a0.x,a0.z)+34.,a0.w+20.);
  else if(k==0.)b+=vec4(-22.,-6.,22.,14.); else { float m=max(abs(a1.y),abs(a1.z)); b+=vec4(-22.,-14.-m,22.,34.+m); }
  p=mix(b.xy,b.zw,q); gl_Position=vec4((p-vec2(CX,uR.z))/VS*2.-1.,0.,1.); }`;
const GEL = `in vec2 p; flat in vec4 vB; flat in vec4 vK; uniform sampler2DArray uG,uS; uniform sampler2D uWet; uniform vec4 uR,uRp[${MAXRIP}]; uniform int uRn; uniform float uT; out vec4 o; ${NOISE}
float clay(vec2 q){ return ta(uS,vec2(q.x/LW,(q.y+uR.x)/CH),0.).a; }
float past(float x,float y,float s){ for(int i=1;i<5;i++){ vec2 q=vec2(x+s*float(i)*4.,y); if(max(clay(q),tx(uWet,vec2(q.x/LW,(q.y+4.+uR.x)/uR.y)).r)>.45)return float(i)*4.+3.; } return 6.; } // how far a run goes on past its last piece: up to a wall or a pool, if one is near
float both(float a,float b){ return -log(exp(-.45*a)+exp(-.45*b))/.45; } // inside a and inside b, with a round corner
void main(){ vec2 l=p+vec2(0.,uR.x); float k=vK.x,d=-30.,rip=0.,foam=0.,milk=0.,m=1.;
  if(k==0.){ // a fall. y: 1 = it comes over a lip, 0 = out of a spout (so behind it). z: 0 whole, 1 broken on something, up to 2 running down again
    float cx=(vB.x+vB.z)*.5,hw=(vB.z-vB.x)*.5,dy=p.y-vB.y,left=vB.w-p.y,u=p.x-cx,e=hw*(1.-.12*smoothstep(0.,90.,dy))+1.+1.6*sin(l.y*.030-uT*4.6+cx)+.8*sin(l.y*.068-uT*7.7)+6.*exp(-max(left,0.)*.10)*(1.-min(vK.z,1.));
    float run=max(vK.z-1.,0.); if(vK.z<.5)d=both(e-abs(u),left+7.); else { float R=hw+1.+3.*run,j=left-R; d=both(e+4.*run*exp(-max(j,0.)*.045)-abs(u),max(j,-20.)+R*.6); d=max(d,R-length(vec2(u*mix(1.,1.+.1*sin(uT*31.),run),j*.8))); } // the end of it: round, and fat while it runs
    m=vK.y>.5?smoothstep(-3.,16.,dy):smoothstep(-2.,1.,dy); rip=vn(vec2(u*.17+cx,l.y*.011-uT*2.3))*1.25+vn(vec2(u*.37+3.,l.y*.019-uT*3.9))*.75-1.; foam=smoothstep(.72,.95,vn(vec2(u*.40+9.,l.y*.026-uT*5.2)))*.45;
    if(vK.y<.5&&dy<44.)m*=1.-clamp((ta(uG,(p-vec2(CX,uR.z))/VS,0.).a-ta(uS,vec2(p.x/LW,l.y/CH),0.).a)*1.4,0.,1.)*smoothstep(44.,28.,dy); }
  else if(k==2.){ // the lip: a bend from the run at x0 to the middle of the fall at x1. y: the way it runs, z: half the fall's width
    vec2 a=vec2(vB.x-vK.y*18.,vB.y-2.),b=vec2(vB.z,vB.y-5.),c=vec2(vB.z,vB.w),q0=a; float h=0.; for(int i=1;i<=9;i++){ float t=float(i)/9.; vec2 q1=mix(mix(a,b,t),mix(b,c,t),t),v=q1-q0; float g=clamp(dot(p-q0,v)/dot(v,v),0.,1.),r=mix(6.5,vK.z-.5,smoothstep(.1,.75,t-(1.-g)/9.)),e=r-length(p-q0-v*g); if(e>d){ d=e; h=t-(1.-g)/9.; } q0=q1; }
    float len=h*50.-uT*110.; rip=vn(vec2(d*.30+vB.x,len*.05))*1.2+vn(vec2(d*.5,len*.09))*.5-.8; m=smoothstep(0.,.16,h)*smoothstep(1.02,.6,h); foam=smoothstep(.75,.95,vn(vec2(d*.4,len*.1+4.)))*.3; }
  else if(k==6.){ // a flying drop, drawn out the way it goes. y z: its velocity, w: age 0..1
    float v=length(vK.yz),r=vB.z*(1.-.65*vK.w*vK.w); vec2 a=v>1.?vK.yz/v:vec2(0.,1.),q=p-vB.xy; float L=min(v*.016,r*2.2),h=clamp(dot(q,a),-L,L*.5); d=r*(1.-.45*max(-h,0.)/max(L,.1))-length(q-a*h)-.6; if(d>0.)d*=1.8; foam=.22; }
  else if(k==5.){ // the crown on whatever breaks a fall: a cap that spreads, bends over both sides and drips. z: half the fall's width, w: how much of it is there
    float g=vB.w,W=(max(vB.z,9.)+17.)*(.45+.55*g),u=p.x-vB.x,au=abs(u)/W,sd=u<0.?-1.:1.,wb=1.6*sin(uT*13.+sd*2.)+1.1*sin(uT*21.+sd),yc=vB.y-3.+(25.+wb)*pow(au,2.4),sl=60.*pow(au,1.4)/W,th=mix(8.,4.6,min(au,1.))*g;
    d=both(th-abs(p.y-yc)/sqrt(1.+sl*sl),(1.-au)*W+2.); d=max(d,(7.+max(vB.z-6.,0.)*.5)*g-length((p-vec2(vB.x,vB.y-4.))*vec2(.62,1.)));
    for(int i=0;i<8;i++){ float f=float(i),b=h12(vec2(f,vB.z+3.)),t=uT*(1.5+.7*b)+b*9.,n=floor(t); t-=n; float c=h12(vec2(n,f*7.)),e=i%2==0?1.:-1.,x=e*W*(.72+.26*c); float y=vB.y+25.*pow(abs(x)/W,2.4)+62.*t*t; vec2 q=p-vec2(vB.x+x+e*10.*t,y); d=max(d,(mix(4.6,2.,t)-length(q*vec2(1.,.72)))*g-(1.-g)*4.); } // drips off its rim
    float fl=abs(u)*.16-uT*9.; rip=vn(vec2(fl,sd*4.))*1.2-.6+.3*sin(u*.5+uT*11.); foam=smoothstep(.40,.72,vn(vec2(fl*1.4,p.y*.12+7.+sd)))*.85*smoothstep(8.,-4.,p.y-yc)*smoothstep(.12,.4,au); }
  else if(k==3.){ // the skin of a pool. y: 1 = cloudy
#if LUSH
    bool oil=vK.y<-.5,boil=vK.z>.5; float uT=oil?uT*.35:boil?uT*1.9:uT;
#endif
    float x=p.x,q=0.; q=1.3*sin(x*.041+uT*1.7)+.8*sin(x*.093-uT*2.3); for(int i=0;i<uRn;i++){ vec4 g=uRp[i]; if(abs(g.y-vB.y)>12.)continue; float e=(abs(x-g.x)-g.z*95.)/9.; q-=g.w*exp(-g.z*2.2)*exp(-e*e*.5)*7.*cos(e*2.2)*smoothstep(0.,.08,g.z); }
    float dp=p.y-vB.y-q,wall=0.; vec2 sz=vec2(LW,CH); for(int i=0;i<8;i++){ float a=float(i)*.7854; wall+=ta(uS,(vec2(x,l.y)+vec2(cos(a),sin(a))*(i%2==0?6.5:3.5))/sz,0.).a*.125; } wall=(.66-max(wall,smoothstep(.3,.8,ta(uS,vec2(x,l.y)/sz,0.).a)*.6))*17.; // rounded where it meets the basin, as a drop is
    d=both(dp+2.5,wall); \n#if LUSH\n if(!oil)\n#endif\n rip=(vn(vec2(x*.045-uT*.35,dp*.09))*1.3-.65)*smoothstep(26.,4.,dp)+(fbm(vec2(x*.011+uT*.05,dp*.03-uT*.07))-.5)*1.1; milk=vK.y; m=smoothstep(.04,.5,tx(uWet,vec2(x/LW,(max(p.y,vB.y+3.)+uR.x)/uR.y)).r);
    foam=milk*smoothstep(.48,.66,vn(vec2(x*.15+uT*.4,dp*.16+uT*.2))+.12*sin(x*.03))*smoothstep(13.,5.,dp)*.8;
#if LUSH
    if(oil){ foam=0.; rip=(vn(vec2(x*.015+uT*.10,dp*.034-uT*.08))*.7+vn(vec2(x*.034-uT*.06,dp*.07+3.))*.3-.5)*1.4+.25*sin(x*.021+dp*.05+uT*.5)*smoothstep(40.,8.,dp);
      float c0=floor(x/92.); if(dp<16.)for(float i=-1.;i<2.;i++){ float a=h12(vec2(c0+i,vB.y+3.)),t=uT*(.32+.22*a)+a*9.,n=floor(t); t-=n; float bx=(c0+i+.25+.5*h12(vec2(n+c0+i,a*31.)))*92.,g=smoothstep(0.,.72,t)*smoothstep(1.,.93,t),r=(6.+7.*a)*g; if(bx<vB.x+44.||bx>vB.z-44.||clay(vec2(bx,p.y-dp+4.))>.3)continue; d=max(d,r-length(vec2(p.x-bx,(dp+1.5-r*.12)*1.15))-.5); } } // blisters that swell on it and sink back
    if(boil&&dp<14.){ float c0=floor(x/27.); for(float i=-1.;i<2.;i++){ float a=h12(vec2(c0+i,vB.y+5.)),t=uT*(.75+.55*a)+a*9.,n=floor(t); t-=n; float b=h12(vec2(n+c0+i,a*31.)),bx=(c0+i+.15+.7*b)*27.,g=smoothstep(0.,.6,t)*smoothstep(1.,.90,t),r=(3.+7.*b*a+2.5*b)*g; if(bx<vB.x+36.||bx>vB.z-36.||clay(vec2(bx,p.y-dp+4.))>.3)continue; d=max(d,r-length(vec2(p.x-bx,dp+1.-r*.35))-.4); } rip+=.35*sin(x*.13+uT*3.1)*smoothstep(14.,2.,dp); } // it boils: small domes that swell and burst
#endif
    }
  else if(k==4.){ // the foot of a fall: beads of froth that hop out and shrink. z: half the fall's width, vK.z: how much of it there is
    for(int i=0;i<16;i++){ float f=float(i),a=h12(vec2(f,vB.x)),t=uT*(.75+.6*a)+a*7.,n=floor(t); t-=n; float b=h12(vec2(f+n*3.,vB.x+9.)),c=h12(vec2(n+f*5.,vB.x+31.)),sd=b<.5?-1.:1.; vec2 q=vec2(vB.x+sd*(vB.z*c+(8.+24.*b)*t),vB.y-1.-sin(t*3.14159)*(3.+22.*c*c)); d=max(d,mix(3.2+4.5*a*a,1.4,t*t)*smoothstep(0.,.12,t)*vK.z-(1.-vK.z)*3.-length(p-q)); }
    vec2 ab=vec2(vB.z+12.,8.)*max(vK.z,.05),bq=p-vec2(vB.x,vB.y-1.); float bf=length(bq/ab),bed=min((1.-bf)*bf/max(length(bq/ab/ab),.01),5.); foam=1.; rip=clamp(d*.36,-.3,1.)*1.6-.6; d=max(d,bed)-1.5; m=4.; milk=vK.y;
#if LUSH
    if(vK.y<-.5){ foam=.38; m=2.; }
#endif
    }
  else { // a run along the ground. y z: how far its joints lie from its own height, w: ends that go on (1 left, 2 right, 4 the far end is a lip)
    float len=vB.z-vB.x,e=min(len*.5,18.),y=p.y-vK.y*clamp(1.-(p.x-vB.x)/e,0.,1.)-vK.z*clamp(1.-(vB.z-p.x)/e,0.,1.),jl=mod(vK.w,2.),jr=mod(floor(vK.w*.5),2.),lip_=step(3.5,vK.w),far=k>0.?vB.z-p.x:p.x-vB.x; bool go=(k>0.?jr:jl)+lip_>.5;
    float ph=l.x*k-uT*80.,thin=go?0.:5.*smoothstep(34.,0.,far),top=vB.y+.5+1.5*sin(ph*.071)+.9*sin(ph*.163+2.)+thin,run=vn(vec2(l.x*.058,7.)),sag=p.y-y,base=vB.w+sag,bot=vB.w+3.+9.*smoothstep(.52,.86,run)*(1.-thin*.1)+.7*sin(uT*1.3+l.x*.05); // it hangs over the front of the ledge in fat drips
    if(p.y>base-6.){ float H=0.; for(int c=-1;c<2;c++){ float w=1.,h=0.,x=(p.x+float(c)*3.)/LW; for(int i=0;i<9;i++){ vec4 g=ta(uS,vec2(x,(base+1.+float(i)*2.5+uR.x)/CH),0.); w*=max(1.-smoothstep(.3,.6,g.a),smoothstep(.36,.52,min(g.r,min(g.g,g.b)))); h+=w*2.5; } H+=h*(1.-w); } bot=max(bot,vB.w+3.5+H/3.); } // the ground is not made of boxes: the water reaches down to where the clay really is, and over the icing, of which a strip in the shade would look like a gap. Pale ground, or air, all the way down is left alone
    d=both(y-top,bot-y); if(jl<.5)d=both(d,p.x-vB.x+(lip_>.5&&k<0.?2.:past(vB.x,vB.y+5.,-1.))); else m*=smoothstep(-3.,3.,p.x-vB.x); if(jr<.5)d=both(d,vB.z-p.x+(lip_>.5&&k>0.?2.:past(vB.z,vB.y+5.,1.))); else m*=smoothstep(-3.,3.,vB.z-p.x);
    rip=(vn(vec2(ph*.034,l.y*.16))*1.2+vn(vec2(ph*.085,l.y*.3+3.))*.7-.95)*smoothstep(12.,2.,y-vB.w)+(vn(vec2(l.x*.24,l.y*.035-uT*1.3))*1.5-.75)*smoothstep(2.,9.,y-vB.w); foam=smoothstep(.70,.95,vn(vec2(ph*.075,l.y*.22+3.)))*.35*smoothstep(4.,-2.,y-vB.w); }
  float w=exp(${GELK}*(min(d,14.)-6.))*m; if(w<.003)discard; o=w*vec4(1.,clamp(rip*.5+.5,0.,1.),foam,milk); }`;
const GELSHADE = `uniform sampler2D uGl,uBg,uP,uWet; uniform sampler2DArray uG,uS,uV; uniform vec2 uPs,uRes,uBs; uniform vec4 uR; uniform vec3 uAmb,uTint,uTint2; uniform float uT; \n#if LUSH\nuniform vec3 uTint3;\n#endif\n out vec4 o; ${LIGHTS}${TONE}${NOISE}
float dist(vec2 p){ return 6.+log(max(tx(uGl,p/VS).r,1e-4))/${GELK}; }
float up(vec2 p){ vec4 g=tx(uGl,p/VS); float d=6.+log(max(g.r,1e-4))/${GELK},t=1.-clamp(d/${GEL_R},0.,1.); return ${GEL_R}*sqrt(max(1.-t*t,0.))+(g.g/max(g.r,1e-4)*2.-1.)*4.2*smoothstep(0.,7.,d); }
float lobe(float nh,float a){ a*=a; float d=nh*nh*(a-1.)+1.; d=a/d; return d*d; }
void main(){ vec2 uv=vec2(gl_FragCoord.x,uRes.y-gl_FragCoord.y)/uRes,p=uv*VS,P=p+vec2(CX,uR.z),rv=P/WH; float d=dist(p),k=smoothstep(-.5,.8,d);
  float ds=max(dist(p+vec2(-4.,-7.)),dist(p+vec2(-2.,-3.5))),sh=smoothstep(-5.,5.,ds)*.46*(1.-k)*max(ta(uG,uv,0.).a,ta(uS,vec2(rv.x,(P.y+uR.x)/CH),3.).a)*(1.-tx(uWet,vec2(rv.x,(P.y+uR.x)/uR.y)).r); if(k+sh<.004)discard; // what it runs over lies in its shadow (a pool is sunk in, so it casts none)
  vec3 c=vec3(0.); if(k>0.){ vec4 g=tx(uGl,uv); g/=max(g.r,1e-4); float h=up(p),foam=clamp(g.b,0.,1.),e=1.8; vec3 N=normalize(vec3(up(p-vec2(e,0.))-up(p+vec2(e,0.)),up(p-vec2(0.,e))-up(p+vec2(0.,e)),3.4)),T;
#if LUSH
    float ol=clamp(-g.a,0.,1.); g.a=max(g.a,0.); T=mix(mix(uTint,uTint2,g.a),uTint3,ol);
#else
    T=mix(uTint,uTint2,g.a);
#endif

    vec2 q=clamp(rv*uPs,vec2(.5),uPs-.5),S=uPs*2.; vec3 b0=decR(tx(uP,q/S).rgb),b1=decR(tx(uP,(q+vec2(uPs.x,0.))/S).rgb),b2=decR(tx(uP,(q+vec2(0.,uPs.y))/S).rgb),b3=decR(tx(uP,(q+uPs)/S).rgb);
    vec3 I=uAmb*AMBIENT+(b0+b1+b2+b3)*.25*BOUNCE,sp=vec3(0.),df=I; vec4 va=ta(uV,rv,0.),vb=uLn>4?ta(uV,rv,2.):vec4(0.);
    for(int j=0;j<${MAXL};j++){ if(j>=uLn)break; vec2 v=uL[j].xy-P; float D=length(v),a=uL[j].w*fall(D)*(j<4?va[j]:vb[j-4]); if(a<.01)continue; vec3 L=normalize(vec3(v,LIGHT_Z+LIGHT_LIFT*D)),C=uLc[j]*a; float nl=dot(N,L),nh=max((nl+N.z)*inversesqrt(2.+2.*L.z),0.); I+=C*.8; df+=C*max((nl+.45)/1.45,0.); \n#if LUSH\n sp+=C*(lobe(nh,.12+uL[j].z/(D+60.)*.10)*4.2+lobe(nh,.34)*.42*(1.-ol)); }\n#else\n sp+=C*(lobe(nh,.12+uL[j].z/(D+60.)*.10)*4.2+lobe(nh,.34)*.42); }\n#endif\n
    float li=dot(I,vec3(.35,.45,.2)); I=mix(I,vec3(li),LIQ_HUE); df=mix(df,vec3(dot(df,vec3(.35,.45,.2))),LIQ_HUE)+.03;
    float me=smoothstep(.15,.8,ta(uG,uv,0.).a-ta(uS,vec2(rv.x,(P.y+uR.x)/CH),0.).a); // who is in it shows clearly
    vec2 bu=clamp(uv-N.xy*(9.-7.*me)/VS,.001,.999); vec3 bg=lin(tx(uBg,vec2(bu.x,1.-bu.y)*uBs).rgb),hue=T/max(max(T.r,T.g),T.b);
    float deep=smoothstep(9.,13.5,d),th=clamp(h/${GEL_R},0.,1.3),F=.04+.96*pow(max(1.-N.z,0.),3.);
    c=mix(bg*pow(hue,vec3((.55+.75*th)*(1.-.75*deep)*(1.-.75*me)))*(.95+.05*deep),T*df*mix(1.45,.80,g.a),(.36+.16*th+.10*g.a)*(1.-.72*deep)*(1.-.72*me)); c*=1.-.38*smoothstep(.55,.15,N.z)*(1.-g.a*.5); // seen through its edge there is more of it: darker
#if LUSH
    if(ol>0.){ c=mix(c,mix(bg,T*df,(1.-.55*deep)*(1.-.6*me)*(1.-deep*.5)),ol); sp*=1.+.9*ol; c+=ol*(I*.62+.03)*(.35+.65*smoothstep(.5,-.7,N.y))*smoothstep(.1,1.1,d)*smoothstep(4.2,1.4,d)*vec3(.95,.92,1.); } // black to the edge, and there a bright line
#endif
    c+=T*I*(.55*smoothstep(-.1,.8,N.y)); // light that came in at the top gathers along the bottom edge
    vec3 room=((N.y<0.?b2+b3:b0+b1)*.5*BOUNCE+uAmb+I*.35); c+=room*F*.55+(I+.02)*smoothstep(.36,.66,-N.y)*.55*(1.-foam); // a pale rim, and the sky lying along the top
    c=mix(c,vec3(.88,.97,1.)*(df*.95+.02)*(.72+.28*N.z),foam*.92); c+=sp*(1.-.65*foam); c=pow(clamp(c/(1.+max(c-.75,0.)*.55),0.,1.),vec3(.4545)); }
  o=vec4(c*vig(uv)*k,k+(1.-k)*sh); }`;
// --- THE FLUSH (world.torrents): a great sheet of falling water over everything but what lies under a roof. First where it reaches, coarsely: dry for uD px under what stands in the level
const RAINED = `uniform sampler2DArray uS; uniform vec4 uR; out vec4 o; // uR: org
void main(){ vec2 p=gl_FragCoord.xy*${CELL}.; float dry=0.; for(int i=0;i<22;i++){ float d=float(i)*8.; dry=max(dry,smoothstep(.35,.65,ta(uS,vec2(p.x/LW,(p.y-d+uR.x)/CH),0.).a)*smoothstep(172.,96.,d)); } o=vec4(1.-dry); }`;
// ropes of water falling at three speeds, bent light behind them, froth where it lands and along the edges of what is dry. uQ: box in level px (left, right, top, its front), uK: strength, 1 = only the first trickles
const TORRENT = `uniform sampler2D uBg,uP,uIl,uCv; uniform sampler2DArray uG,uS; uniform vec2 uPs,uRes,uBs,uK; uniform vec4 uR,uQ; uniform vec3 uAmb,uTint; uniform float uT; out vec4 o; ${TONE}${NOISE}
float rope(vec2 p){ float w=vn(vec2(p.x*.013,(p.y-uT*900.)*.0016))-.5; p.x+=w*46.; return .44*vn(vec2(p.x*.021,(p.y-uT*1300.)*.0026))+.36*vn(vec2(p.x*.058+7.,(p.y-uT*1750.)*.0042))+.20*vn(vec2(p.x*.15+31.,(p.y-uT*2150.)*.0075)); }
float wall(vec2 P){ return ta(uS,vec2(P.x/LW,(P.y+uR.x)/CH),0.).a; }
void main(){ vec2 uv=vec2(gl_FragCoord.x,uRes.y-gl_FragCoord.y)/uRes,P=uv*VS+vec2(CX,uR.z),p=vec2(P.x,P.y+uR.x),rv=P/WH;
  float rag=vn(vec2(p.x*.017,uT*2.1)),f=uQ.w+90.*rag+34.*vn(vec2(p.x*.07,uT*5.)),d=f-p.y,in_=smoothstep(uQ.x-2.,uQ.x+10.,p.x)*smoothstep(uQ.y+2.,uQ.y-10.,p.x)*smoothstep(uQ.z-4.,uQ.z+10.,p.y); if(d<0.||in_<=0.)discard;
  float open=tx(uCv,rv+vec2((vn(vec2(p.y*.03-uT*30.,p.x*.02))-.5)*10.,0.)/WH).r; open=smoothstep(.0,.55,open+.5*(vn(vec2(p.x*.045,uT*3.7+p.y*.004))-.5)*smoothstep(0.,.1,open)*smoothstep(1.,.8,open)-.08); if(open<.01)discard;
  float h=rope(p),hx=rope(p+vec2(3.,0.))-h,hy=rope(p+vec2(0.,9.))-h,th=mix(.80,.12,uK.x),body=smoothstep(th-.10,th+.12,h);
  float solid=wall(P),edge=smoothstep(.02,.4,open)*smoothstep(1.,.55,open)*(1.-solid)*uK.x,lip=smoothstep(85.,0.,d)*uK.x; vec2 q=p*.052+vec2(0.,uT*2.6); float fr=fbm(q+vec2(uT*2.,0.)),hop=smoothstep(.22,.78,fr),land=wall(P+vec2(8.*(hop-.5),2.+44.*hop*hop))*(1.-solid)*uK.x; // froth: how high it jumps here off what is below
  float me=smoothstep(.15,.8,ta(uG,uv,0.).a-solid),foam=clamp(smoothstep(.60,.80,h+.10*uK.x)*.55+land*(.62+.38*hop)+edge*.55*smoothstep(.25,.7,fr)+lip*smoothstep(.2,.55,fr+lip*.35),0.,1.);
  float a=max(body*mix(.86,.46,solid),foam*.9)*open*in_*min(uK.x*6.,1.)*(1.-.55*me); vec3 N=normalize(vec3(-hx*5.5,-hy*2.2,1.));
  vec2 g=clamp(rv*uPs,vec2(.5),uPs-.5),S=uPs*2.; vec3 I=uAmb*AMBIENT+(decR(tx(uP,g/S).rgb)+decR(tx(uP,(g+vec2(uPs.x,0.))/S).rgb)+decR(tx(uP,(g+vec2(0.,uPs.y))/S).rgb)+decR(tx(uP,(g+uPs)/S).rgb))*.25*BOUNCE+decR(tx(uIl,rv).rgb); I=mix(I,vec3(dot(I,vec3(.35,.45,.2))),LIQ_HUE)+.05; I/=1.+.55*dot(I,vec3(.33));
  vec2 bu=clamp(uv-N.xy*vec2(26.,30.)*(1.-.8*me)/VS,.001,.999); vec3 bg=lin(tx(uBg,vec2(bu.x,1.-bu.y)*uBs).rgb),hue=uTint/max(max(uTint.r,uTint.g),uTint.b);
  vec3 c=mix(bg*pow(hue,vec3(.9)),uTint*I*1.2,.40+.18*h); float li=N.x*-.55+N.y*-.35; c*=1.+1.3*li; c+=(I+.04)*(smoothstep(.12,.55,li)*.34+pow(max(dot(N,vec3(-.42,-.30,.857)),0.),26.)*.55); c=mix(c,vec3(.88,.97,1.)*(I*1.15+.06),foam*.85);
  c=pow(clamp(c/(1.+max(c-.75,0.)*.55),0.,1.),vec3(.4545)); o=vec4(c*vig(uv)*a,a); }`;
// --- glows, sparks, glints and blasts. Adds light where alpha is 0
const FX_VS = `layout(location=0) in vec4 a0; layout(location=1) in vec4 a1; uniform float uCam; out vec2 q; flat out vec4 vA; flat out vec4 vI; // x y r seed | kind age size -
void main(){ q=(vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.)*a1.z; vA=a0; vI=a1; vec2 p=a0.xy+q-vec2(CX,uCam); gl_Position=vec4(p.x/VS.x*2.-1.,1.-p.y/VS.y*2.,0.,1.); }`;
const FX = `in vec2 q; flat in vec4 vA; flat in vec4 vI; uniform float uT; out vec4 o; ${NOISE}
float star(vec2 p,float r){ p=abs(p)/r; return max(0.,1.-(p.x+p.y+8.*p.x*p.y*r*.3)); }
void main(){ float d=length(q),r=vA.z,s=vA.w; vec3 c=vec3(0.); float a=0.;
  if(vI.x<.5){ float g=max(1.-d/vI.z,0.); c=vec3(.42,.62,.04)*g*g*(.42+.12*sin(uT*9.+s*40.)); }                                                           // acid
  else if(vI.x<1.5){ float g=max(1.-d/vI.z,0.); c=vec3(.95,.34,.05)*g*g*(.42+.2*sin(uT*23.+s*40.)); float f=uT*7.+s*9.; vec2 k=vec2(h12(vec2(floor(f),s*91.)),h12(vec2(s*57.,floor(f))))*2.-1.; c+=vec3(1.,.85,.5)*star(q-k*r*1.1,6.)*(1.-fract(f)); } // explosive: a spark that hops about
  else if(vI.x<2.5){ c=vec3(.75,.88,1.)*star(q-vec2(-.35,-.45)*r,7.)*(.5+.5*sin(uT*8.+s*30.)); }                                                       // homing
  else if(vI.x>3.5){ bool gas=vI.x>4.5; float t=vI.y*(gas?.42:1.),g=min(t*4.,1.); vec2 z=q/r; float n=fbm(z*1.6+vec2(s*31.,t*1.1))*.65+fbm(z*3.4-vec2(t*.9,s*17.))*.35; a=smoothstep(0.,.75,1.-length(z)/(.7+.5*g)+(n-.5)*1.1)*smoothstep(0.,.06,t)*smoothstep(.5,.12,t)*(gas?.95:.62); c=(gas?mix(vec3(.16,.36,.07),vec3(.55,.78,.22),smoothstep(.32,.72,n-z.y*.10)):mix(vec3(.50,.66,.10),vec3(.86,.94,.38),smoothstep(.35,.7,n)))*a; } // acid mist
  else { float t=vI.y,an=atan(q.y,q.x); vec2 w=q/r;                                                                                                                 // a blast
    float R=r*(.45+1.15*(1.-exp(-t*9.))),grow=min(t*2.6,1.); vec2 z=(q+vec2(0.,t*46.))/r; // smoke rises
    float lump=fbm(w*2.2/(1.+t*3.)+s*31.),fire=smoothstep(.0,.30,1.-d/(r*(.72+.5*min(t*6.,1.)))+(lump-.5)*1.7)*smoothstep(.27,.09,t); vec3 fc=mix(vec3(.82,.17,.03),vec3(1.,.88,.45),smoothstep(.30,.72,lump+.42-t*2.6-d/r*.28));
    float puff=fbm(z*1.7/(.7+grow)+s*11.),sm=smoothstep(-.05,.55,1.-length(z)/(.75+1.15*grow)+(puff-.5)*1.5)*smoothstep(.03,.14,t)*smoothstep(.6,.26,t)*.66;
    a=sm; c=mix(vec3(.24,.19,.18),vec3(.66,.58,.52),smoothstep(.3,.75,puff-z.y*.22+.05))*sm; c=mix(c,fc,fire); a=mix(a,1.,fire*.92);
    float ring=smoothstep(2.4+t*22.,0.,abs(d-R*1.25+(fbm(vec2(an*1.6+s*9.,t*4.))-.5)*r*.22))*smoothstep(.24,.03,t); c+=vec3(1.,.80,.56)*ring*.42;
    c+=vec3(1.,.80,.50)*exp(-d*d/(r*r*.8))*max(1.-t/.10,0.)*1.1; }
  o=vec4(c,a); }`;

// --- a sprite that is its own light (the warning at the top edge). uF: its box in the atlas
const MARK = `in vec2 uv; uniform sampler2D uA,uR; uniform vec4 uF; uniform float uK; out vec4 o;
void main(){ vec2 u=uF.xy+uv*uF.zw; vec4 a=tx(uA,u); vec2 n=tx(uR,u).rg*2.-1.; float l=dot(n,vec2(-.35,-.75)); o=vec4(min(a.rgb*(1.06+.32*l)+vec3(.35)*smoothstep(.35,.9,l),1.),1.)*a.a*uK; }`;

// --- hearts and gut, drawn into a small picture when they change
const HUDW = 340, HUDH = 118;
const HUD_FS = `out vec4 o; uniform vec4 uGut[${GUT}]; uniform float uHearts; ${NOISE}
float heart(vec2 q){ q.x=abs(q.x); q.y=-q.y+4.; float a=length(q-vec2(6.2,6.))-7.; float b=max(dot(q-vec2(0.,-9.),vec2(.76,-.65)),q.y-6.); return min(a,b-1.); }
float caps(vec2 q,float l,float r){ q.x-=clamp(q.x,0.,l); return length(q)-r; }
float H0; vec3 C; float cov;
void put(float d,float r,float h,vec3 c){ float k=clamp(.5-d,0.,1.); if(k<=0.)return; float t=clamp(-d/r,0.,1.); H0=mix(H0,h*sqrt(t*(2.-t)),k); C=mix(C,c,k); cov=max(cov,k); }
void scene(vec2 q){ H0=0.; C=vec3(0.); cov=0.; vec2 w=q+(vec2(vn(q*.11),vn(q*.11+9.))-.5)*2.2;
  for(int i=0;i<${HEARTS};i++){ vec2 c=w-vec2(47.+float(i)*42.,42.); float n=clamp(uHearts-float(i),0.,1.),d=heart(c); put(d,7.,3.,vec3(.24,.15,.22)); if(n>.05)put(n>.95?d:max(d,c.x+1.2*sin(c.y*.7)-(n-.5)*26.),n>.95?7.:5.,7.,vec3(.93,.16,.42)); }
  put(caps(w-vec2(46.,86.),226.,14.),9.,8.,vec3(.62,.47,.74)); put(caps((w-vec2(276.,82.))*mat2(.55,-.83,.83,.55),17.,7.5),6.,8.,vec3(.62,.47,.74));
  for(int i=0;i<${GUT};i++){ vec2 c=w-vec2(50.+float(i)*31.,86.); float d=length(c*vec2(.92,1.))-10.5,k=clamp(.5-d,0.,1.); H0=mix(H0,-5.*clamp(-d/4.,0.,1.)+4.,k); C=mix(C,vec3(.20,.11,.24),k);
    vec4 m=uGut[i]; if(m.a>.05){ d=length(c+vec2(0.,.4))-8.8; put(d,7.,10.,min(m.rgb*1.35+.04,1.)); if(m.a>.7)H0+=1.1*sin(length(c)*1.5+atan(c.y,c.x))*smoothstep(0.,-3.,d); } } }
void main(){ vec2 p=gl_FragCoord.xy; scene(p+vec2(.7,0.)); float hx=H0; scene(p+vec2(0.,.7)); float hy=H0; scene(p-vec2(5.,6.)); float sh=cov; scene(p-vec2(3.,8.)); sh+=cov; scene(p);
  vec3 N=normalize(vec3(-(hx-H0)/.7,-(hy-H0)/.7,1.25)),L=normalize(vec3(.45,-.6,.75)); float nl=max(dot(N,L),0.);
  vec3 c=lin(C)*(.35+1.25*nl)*(.9+.2*vn(p*.4))+pow(max(dot(N,normalize(L+vec3(0,0,1))),0.),26.)*.22; c=pow(clamp(c,0.,1.),vec3(.4545));
  o=vec4(c*cov,cov+(1.-cov)*sh*.19); }`;

// ----------------------------------------------------------------
export function createRenderer(canvas, first) {
  let level = first, live = null, makeLive = null, liveT = 0, liveN = 0; const isLive = new Map(), runs = []; // live figures (see the top): what draws them, and the stretches of one kind in the list of sprites
  const cuts = new Map(); // falls that are broken or mending: how far down they were, and what is left of their foot
  const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: 'high-performance' });
  if (!gl) throw new Error('This game needs WebGL2');
  const half = !!(gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'));
  gl.getExtension('KHR_parallel_shader_compile'); const timer = gl.getExtension('EXT_disjoint_timer_query_webgl2');
  const HEADS = [head(half, false), head(half, true)], T2 = gl.TEXTURE_2D, TA = gl.TEXTURE_2D_ARRAY, clamp = (v, a, b) => v < a ? a : v > b ? b : v, lin = c => c * (c * (c * .3053 + .6822) + .0125);
  let H = level.H, GH = H / CELL;
  let under = 0, RH = 0, CH = 0, CR = 0, vw = 0, vh = 0, cx = 0, fine = 1, chunkPx = 1; // rows of the region, of a rolling window, of a coarse grid; the view; its left edge in this frame

  // programs: start every compile first, then collect, so the driver can work on them side by side
  let lush = false; // the level that is shown is a lush one (see the top)
  const sh = (type, src, k = 0) => { const s = gl.createShader(type); gl.shaderSource(s, HEADS[k] + src); gl.compileShader(s); return s; };
  const fullVs = sh(gl.VERTEX_SHADER, FULL_VS), pending = [];
  const prog = (name, fs, vs, k = 0) => { const p = gl.createProgram(), a = vs ? sh(gl.VERTEX_SHADER, vs, k) : fullVs, b = sh(gl.FRAGMENT_SHADER, fs, k); gl.attachShader(p, a); gl.attachShader(p, b); gl.linkProgram(p); const o = { p, u: {}, kind: {} }; pending.push([name, o, a, b]); return o; };
  const P = {
    field: prog('field', CLAY_FIELD), blur: prog('blur', CLAY_BLUR), height: prog('height', CLAY_HEIGHT), back: prog('back', BACK),
    chunk: prog('chunk', CHUNK_FS, CHUNK_VS), surf: prog('surf', SURF), sprC: prog('sprC', SPR_FS(true), SPR_VS), cord: prog('cord', CORD_FS, CORD_VS),
    coarse: prog('coarse', COARSE), seed: prog('seed', SEED), flood: prog('flood', FLOOD), dist: prog('dist', DIST),
    sight: prog('sight', SIGHT), casc: prog('casc', CASCADE), far: prog('far', FAR), pic: prog('pic', PIC, PIC_VS), hud: prog('hud', HUD_FS), fx: prog('fx', FX, FX_VS), mark: prog('mark', MARK, PIC_VS),
  };
  const looks = [null, null], LOOKS = { clay: [CLAY_FINAL], spr: [SPR_FS(false), SPR_VS], glow: [GLOW], airl: [AIRL], shade: [SHADE], gel: [GEL, GEL_VS], gelShade: [GELSHADE] }, MORE = { lum: [LUM], sprL: [LUM_FS, SPR_VS], mote: [MOTE, MOTE_VS], bub: [BUB, MOTE_VS], oil: [OIL, OIL_VS], boil: [BOIL, BOIL_VS], vap: [VAP, VAP_VS], rained: [RAINED], torrent: [TORRENT] };
  /** the programs that exist in two looks: the ones this level needs, compiled the first time a level needs them */
  function dress(k) { if (looks[k]) return; const o = looks[k] = {}; for (const [n, [fs, vs]] of Object.entries(k ? { ...LOOKS, ...MORE } : LOOKS)) o[n] = prog(n + (k ? '+' : ''), fs, vs, k); }
  const wantsLush = l => { const s = l.stage && l.stage.look; return !!(s && (s.haze != null || s.exposure != null || s.motes) || (l.materials || []).some(m => m && m.glow) || (l.pools || []).some(p => OWNLOOK.has(lookOf(p.kind)))); };
  function link() { for (const [name, o, a, b] of pending) {
    if (!gl.getProgramParameter(o.p, gl.LINK_STATUS)) throw new Error('render.js shader "' + name + '": ' + (gl.getShaderInfoLog(a) || '') + (gl.getShaderInfoLog(b) || '') + gl.getProgramInfoLog(o.p));
    gl.useProgram(o.p); let unit = 0;
    for (let i = 0, n = gl.getProgramParameter(o.p, gl.ACTIVE_UNIFORMS); i < n; i++) {
      const info = gl.getActiveUniform(o.p, i), k = info.name.replace('[0]', ''), loc = gl.getUniformLocation(o.p, info.name);
      if (info.type === gl.SAMPLER_2D || info.type === gl.SAMPLER_2D_ARRAY) { gl.uniform1i(loc, unit); o.kind[k] = info.type === gl.SAMPLER_2D ? T2 : TA; o.u[k] = unit++; } else o.u[k] = loc; // samplers: fixed texture unit
    }
  } pending.length = 0; }
  lush = wantsLush(first); dress(lush ? 1 : 0); link(); Object.assign(P, looks[lush ? 1 : 0]);

  // textures and targets; `bytes` adds up what is asked of the card
  let bytes = 0;
  const size = (fm, w, h) => w * h * (fm === gl.RGBA16F ? 8 : fm === gl.R16F ? 2 : 4);
  const setTex = (filter, wrap, T = T2) => { gl.texParameteri(T, gl.TEXTURE_MIN_FILTER, filter); gl.texParameteri(T, gl.TEXTURE_MAG_FILTER, filter === gl.NEAREST ? gl.NEAREST : gl.LINEAR); gl.texParameteri(T, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(T, gl.TEXTURE_WRAP_T, wrap || gl.CLAMP_TO_EDGE); };
  const fresh = (w, h, fm = gl.RGBA8, levels = 1) => { const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(T2, t); gl.texStorage2D(T2, levels, fm, w, h); bytes += size(fm, w, h) * (levels > 1 ? 1.33 : 1); return t; };
  const image = (img, mip) => { const t = fresh(img.width, img.height, gl.RGBA8, mip ? 3 : 1); gl.texSubImage2D(T2, 0, 0, 0, img.width, img.height, gl.RGBA, gl.UNSIGNED_BYTE, img.data); if (mip) gl.generateMipmap(T2); setTex(mip ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR); return t; };
  const HF = half ? gl.RGBA16F : gl.RGBA8, HR = half ? gl.R16F : gl.RGBA8;
  const whole = () => { const s = gl.checkFramebufferStatus(gl.FRAMEBUFFER); if (s !== gl.FRAMEBUFFER_COMPLETE) throw new Error('render.js: this card cannot draw into a picture it needs (' + s + ')'); }; // or everything would stay black without a word
  const target = (w, h, fmts, filter = gl.LINEAR, wrap) => {
    const tex = fmts.map(fm => { const t = fresh(w, h, fm); setTex(filter, wrap); return t; });
    const fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); tex.forEach((t, i) => gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, T2, t, 0)); gl.drawBuffers(tex.map((_, i) => gl.COLOR_ATTACHMENT0 + i)); whole();
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    return { w, h, tex, t: tex[0], fb, bytes: fmts.reduce((s, fm) => s + size(fm, w, h), 0) };
  };
  // n RGBA8 pictures of one size as the layers of one array texture, `per` of them to a framebuffer: fbs[0] draws into layers 0..per-1, and so on (of `drawn` layers; the rest are filled from memory)
  const layers = (w, h, n, per, drawn = n, wrap) => {
    const t = gl.createTexture(), size_ = size(gl.RGBA8, w, h) * n, fbs = []; gl.activeTexture(gl.TEXTURE0); gl.bindTexture(TA, t); gl.texStorage3D(TA, 1, gl.RGBA8, w, h, n); setTex(gl.LINEAR, wrap, TA); bytes += size_;
    for (let a = 0; a < drawn; a += per) { const fb = gl.createFramebuffer(), at = []; gl.bindFramebuffer(gl.FRAMEBUFFER, fb); for (let i = 0; i < per; i++) { gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, t, 0, a + i); at.push(gl.COLOR_ATTACHMENT0 + i); } gl.drawBuffers(at); whole(); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); fbs.push({ w, h, fb }); }
    return { w, h, tex: [t], t, fb: fbs[0] && fbs[0].fb, fbs, bytes: size_ };
  };
  const drop = t => { if (t) { bytes -= t.bytes; t.tex.forEach(x => gl.deleteTexture(x)); for (const f of t.fbs || [t]) gl.deleteFramebuffer(f.fb); } };
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);

  // finished pictures are blended premultiplied, or their soft edges would go dark
  const premul = img => { const d = new Uint8Array(img.data); for (let i = 0; i < d.length; i += 4) { const a = d[i + 3]; if (a < 255) { d[i] = d[i] * a / 255 + .5; d[i + 1] = d[i + 1] * a / 255 + .5; d[i + 2] = d[i + 2] * a / 255 + .5; } } return { width: img.width, height: img.height, data: d }; };
  // sprites are drawn turned and between pixels, so spread edge colours outward into the empty border first
  const spread = (alb, rel) => {
    const w = alb.width, h = alb.height, a = new Uint8Array(alb.data), r = new Uint8Array(rel.data); let on = new Uint8Array(w * h); for (let i = 0; i < w * h; i++) on[i] = a[i * 4 + 3] > 0 ? 1 : 0;
    for (let pass = 0; pass < 2; pass++) { const nx = on.slice(); for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) { const i = y * w + x; if (on[i]) continue; const j = on[i - 1] ? i - 1 : on[i + 1] ? i + 1 : on[i - w] ? i - w : on[i + w] ? i + w : -1; if (j < 0) continue; for (let k = 0; k < 3; k++) { a[i * 4 + k] = a[j * 4 + k]; r[i * 4 + k] = r[j * 4 + k]; } r[i * 4 + 3] = r[j * 4 + 3]; nx[i] = 1; } on = nx; }
    return [{ width: w, height: h, data: a }, { width: w, height: h, data: r }];
  };
  const tex = { atA: null, atR: null, wallS: null, pal: null, grid: null, field: null, was: null, wet: null }, win = {};
  let atlas = null, frames = {}, atW = 1, atH = 1, atBytes = 0, far = [], front = [], farMean = [0, 0, 0], gridBytes, fieldBytes, owner, reach = 0, amb, sunC, sunD, lampNames, matOf = {}, clear = {}, vapours = {}, levelBytes = 0;
  const isArt = new Uint8Array(256), foul = new Uint8Array(256), lose = t => { if (t) gl.deleteTexture(t); }; // `bytes` is put right by whoever calls
  const POOP = m => { const c = [0, 1, 2].map(k => m.skin[k] * .8 + m.flesh[k] * .2), g = (c[0] + c[1] + c[2]) / 3; return c.map((v, k) => clamp((g + (v - g) * 1.2) * ART.POOP_DARK * (1 - ART.POOP_BROWN) + POO.skin[k] * ART.POOP_BROWN, 0, 1)); };

  function loadSprites() {
    if (level.sprites.atlas === atlas) return; atlas = level.sprites.atlas; frames = level.sprites.frames; lose(tex.atA); lose(tex.atR); bytes -= atBytes; const b0 = bytes;
    const [a, b] = spread(atlas.albedo, atlas.relief); atW = a.width; atH = a.height; tex.atA = image(a, true); tex.atR = image(b, true); atBytes = bytes - b0; matOf = {}; clear = {}; vapours = {}; // clear: frames you can see through (mean cover under .85) hardly block light
    for (const n in frames) {
      const w = n.split('.')[0], m = SPRITE_MAT[w] || SPRITE_MAT['']; if (VAPOUR.has(w)) vapours[n] = true; matOf[n] = [m[0], m[1] * .5, .5 + .5 * (m[2] - m[3] * (1 - m[2])), 1];
      const fr = frames[n], d = atlas.albedo.data; let s = 0, c = 0; for (let y = fr.y; y < fr.y + fr.h; y += 2) for (let x = fr.x; x < fr.x + fr.w; x += 2) { const a = d[(y * atW + x) * 4 + 3]; if (a > 24) { s += a; c++; } } clear[n] = c > 0 && s / c < 217;
      if (GLASSY[w] && !clear[n]) { clear[n] = true; matOf[n][3] = GLASSY[w]; }
    }
  }
  let look = { air: [1, 1, 1, 1], haze: ART.HAZE, motes: null };
  /** stage.look over the numbers of ART */
  function air() { const s = level.stage && level.stage.look || {}, h = s.haze, m = s.motes; look = { air: [...(Array.isArray(h) ? h : [1, 1, 1]), num(s.exposure, ART.EXPOSURE)], haze: typeof h === 'number' ? h : ART.HAZE, motes: m && m.n > 0 ? { n: Math.min(m.n | 0, 150), rise: !!m.rise, bubbles: !!m.bubbles, color: (m.color || [1, 1, 1]).map(lin) } : null };
    if (RH > 0 && !lush !== !R.lum) renew({ lum: () => lush ? target(CW, CR, [gl.RGBA8]) : null }); }
  /** everything that belongs to one level. The rolling windows and targets stay; the first draw fills them. */
  function loadLevel() {
    loadSprites(); bytes -= levelBytes; const b0 = bytes; lush = wantsLush(level); dress(lush ? 1 : 0); link(); Object.assign(P, looks[lush ? 1 : 0]); air(); H = level.H + under; GH = H / CELL; const G0 = level.H / CELL; // the clay of the last row goes on down
    for (const k of ['wallS', 'pal', 'grid', 'field', 'was', 'wet']) lose(tex[k]); for (const l of [...far, ...front]) lose(l.t); if (R.back) { R.back.tex.forEach(lose); gl.deleteFramebuffer(R.back.fb); }
    far = level.far.map((l, i) => ({ t: image(i ? premul(l.image) : l.image), w: l.image.width * l.scale, h: l.image.height * l.scale, par: l.parallax, opaque: i === 0 }));
    front = level.front.map(l => ({ t: image(premul(l.image)), w: l.image.width, h: l.image.height, x: l.x, y: l.y, par: l.parallax }));
    farMean = [0, 0, 0]; { const d = level.far[0] && level.far[0].image.data; if (d) { let n = 0; for (let i = 0; i < d.length; i += 4 * 97) { for (let k = 0; k < 3; k++) farMean[k] += lin(d[i + k] / 255); n++; } for (let k = 0; k < 3; k++) farMean[k] /= n; } }
    // the wall at quarter size (colour x cover), for the light it sends back
    { const s = level.wall.albedo.data, d = new Uint8Array(GW * GH * 4); for (let y = 0; y < GH; y++) for (let x = 0; x < GW; x++) { let r = 0, g = 0, b = 0, a = 0; for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) { const k = ((Math.min(y, G0 - 1) * CELL + 1 + j * 2) * W + x * CELL + 1 + i * 2) * 4, q = s[k + 3]; r += s[k] * q; g += s[k + 1] * q; b += s[k + 2] * q; a += q; } const o = (y * GW + x) * 4; d[o] = r / 1020; d[o + 1] = g / 1020; d[o + 2] = b / 1020; d[o + 3] = a / 4; } tex.wallS = image({ width: GW, height: GH, data: d }); }
    // materials: rows skin (a = toughness 0..1), flesh (a = shine), flesh2; 128 | m = poop made from m
    const pal = new Uint8Array(256 * 5 * 4), set = (i, r, c, a) => { const k = (r * 256 + i) * 4; for (let j = 0; j < 3; j++) pal[k + j] = clamp(c[j], 0, 1) * 255 + .5; pal[k + 3] = clamp(a, 0, 1) * 255; };
    isArt.fill(0); foul.fill(0); level.materials.forEach((m, i) => { if (!m || i > 127) return; const t = clamp((m.tough - 1) / 2, 0, 1), c = i === 1 ? m.skin : POOP(m), light = c.map(v => v * 1.3 + .02), dark = c.map(v => v * .72);
      if (i === 1) { set(i, 0, c, 0); set(i, 1, m.flesh, 0); set(i, 2, m.flesh2, 0); } else { isArt[i] = m.art ? 1 : 0; foul[i] = m.inedible ? 1 : 0; set(i, 0, m.skin, m.art ? .5 : t); set(i, 1, m.flesh, m.shine == null ? t : m.shine); set(i, 2, m.flesh2, 0); }
      set(128 | i, 0, c, 0); set(128 | i, 1, light, 0); set(128 | i, 2, dark, 0); });
    if (lush) level.materials.forEach((m, i) => { if (!m || !m.glow || i > 127) return; const s = Math.max(...m.glow, .001), c = m.glow.map(lin); c[1] = Math.max(c[1], c[0] * .32); c[2] = Math.max(c[2], c[0] * .16); /* red light turns to peach */ for (const [j, k] of [[i, 1], [128 | i, .22]]) { set(j, 3, c.map(v => v * k), 1); pal[(2 * 256 + j) * 4 + 3] = clamp(s * k, 0, 1) * 255; } if (m.hot) set(i, 4, m.glow, 1); }); // what was eaten of it still glows a little
    tex.pal = image({ width: 256, height: 5, data: pal });
    gridBytes = new Uint8Array(GW * GH * 4); fieldBytes = new Uint8Array(GW * GH * 4); tex.grid = fresh(GW, GH); setTex(gl.LINEAR); tex.field = fresh(GW, GH); setTex(gl.LINEAR); R.back = target(GW, GH, [gl.RGBA8]);
    const N = GW * GH, cells = under ? new Uint8Array(N) : level.cells, sa = level.set.albedo.data;
    if (under) { cells.set(level.cells); for (let y = G0; y < GH; y++) cells.copyWithin(y * GW, (G0 - 1) * GW, G0 * GW); }
    // who owns the art over a cell: the art cell nearest to it at the start. When that one is eaten its art goes, overhang and all,
    // so no sliver is left in the air. Reaches 3 cells round the art, and on wherever there is still something painted
    owner = new Int32Array(N).fill(-1); reach = 0; { let edge = []; for (let i = 0; i < N; i++) if (isArt[cells[i]]) { owner[i] = i; const x = i % GW; if ((x && !isArt[cells[i - 1]]) || (x < GW - 1 && !isArt[cells[i + 1]]) || (i >= GW && !isArt[cells[i - GW]]) || (i < N - GW && !isArt[cells[i + GW]])) edge.push(i); }
      const painted = i => { const x = i % GW, y = i / GW | 0; for (let v = 0; v < CELL; v++) for (let u = 0; u < CELL; u++) if (sa[((y * CELL + v) * W + x * CELL + u) * 4 + 3]) return true; return false; };
      for (let step = 1; step <= 16 && edge.length; step++) { const next = []; for (const i of edge) { const x = i % GW, o = owner[i]; for (const j of [x ? i - 1 : -1, x < GW - 1 ? i + 1 : -1, i - GW, i + GW < N ? i + GW : -1]) if (j >= 0 && owner[j] < 0 && (step <= 3 || painted(j))) { owner[j] = o; next.push(j); } } if (next.length) reach = step; edge = next; } }
    // what was clay at the start, in the colour its remains have at the back of a tunnel. Behind art there is only the wall
    { const d = new Uint8Array(N * 4); for (let i = 0; i < N; i++) { const m = cells[i] && !isArt[cells[i]] && level.materials[cells[i]]; if (m) { for (let j = 0; j < 3; j++) d[i * 4 + j] = (m.skin[j] * .55 + m.flesh2[j] * .35) * 255; d[i * 4 + 3] = 255; } } tex.was = image({ width: GW, height: GH, data: d }); }
    // where the pools are, in cells, as the basins were at the start: whatever can be reached from the surface without leaving the box.
    // r: may be wet (that, and a margin of the solid round it, whose own outline cuts the liquid), g: how much of a film the liquid lays
    // over what is in it: full, but none within a cell of the basin's walls, some over solid things that stand in it
    { const d = new Uint8Array(N * 4), M = 6; for (const p of level.pools) { const a0 = clamp(p.x0 / CELL | 0, 0, GW), a1 = clamp(Math.ceil(p.x1 / CELL), 0, GW), b0 = clamp(p.y0 / CELL | 0, 0, GH), b1 = clamp(Math.ceil(p.y1 / CELL), 0, GH), x0 = Math.max(0, a0 - M), x1 = Math.min(GW, a1 + M), y1 = Math.min(GH, b1 + M), wet = new Set(), todo = [];
      const at = (x, y) => { const i = y * GW + x; if (x >= a0 && x < a1 && y >= b0 && y < b1 && !cells[i] && !wet.has(i)) { wet.add(i); todo.push(i); } }; for (let x = a0; x < a1; x++) { at(x, b0); at(x, b0 + 1); } while (todo.length) { const i = todo.pop(), x = i % GW, y = i / GW | 0; at(x - 1, y); at(x + 1, y); at(x, y + 1); at(x, y - 1); }
      const island = new Set(); for (let y = b0; y < b1; y++) for (let x = a0; x < a1; x++) if (cells[y * GW + x]) { let e = x; while (e < a1 && cells[y * GW + e]) e++; if (x > a0 && e < a1 && wet.has(y * GW + x - 1) && wet.has(y * GW + e)) for (let i = x; i < e; i++) island.add(y * GW + i); x = e; }
      for (let y = b0; y < y1; y++) for (let x = x0; x < x1; x++) { const i = y * GW + x; if (wet.has(i) || cells[i]) d[i * 4] = 255; if (island.has(i)) d[i * 4 + 1] = 107; else if (wet.has(i) && (wet.has(i - 1) || island.has(i - 1)) && (wet.has(i + 1) || island.has(i + 1))) d[i * 4 + 1] = 255; } }
    tex.wet = image({ width: GW, height: GH, data: d }); }
    const raw = d => new Uint8Array(d.data.buffer, d.data.byteOffset, d.data.byteLength), none = level.wall.mat && level.set.mat ? null : { data: new Uint8Array(W * H * 4).fill(128) };
    win.wallA.src = raw(level.wall.albedo); win.wallR.src = raw(level.wall.relief); win.wallM.src = raw(level.wall.mat || none); win.setA.src = raw(level.set.albedo); win.setR.src = raw(level.set.relief); win.setM.src = raw(level.set.mat || none);
    amb = level.ambient || [.07, .06, .08]; const sun = level.sun; sunC = sun ? sun.color.map(c => c * sun.power * ART.SUN) : [0, 0, 0]; sunD = sun ? sun.dir : [0, 0, 1];
    lampNames = new Set(level.lamps.map(l => l.sprite).filter(Boolean)); lastGrid = null; cuts.clear(); hudKey = ''; org = moved = 0; levelBytes = bytes - b0; stats.gpuMB = Math.round(bytes / 1048576);
  }

  const hud = { x: 0, y: 0, s: 1 }; // where the hearts and the gut are drawn (px of the view) and how large: the page may move them
  const R = {
    field: target(W / 2, SH / 2, [HF]), blurA: target(W / 2, SH / 2, [HF]), blurB: target(W / 2, SH / 2, [HF]), height: target(W, SH, [HF], gl.NEAREST),
    stat: null, set: layers(W, SLICE, 3, 3, 0), back: null, g: null, out: null, coarse: null, lum: null, jA: null, jB: null, dist: null, glow: null,
    sight: null, chunk: null, casc: null, casc0: null, casc1: null, hud: target(HUDW, HUDH, [gl.RGBA8]),
    gel: null, under: null, // the gel's thickness, and the picture behind it
  };

  // geometry that changes every frame
  const MAXP = 4096, emptyVao = gl.createVertexArray();
  const inst = (n, sizes) => { const stride = sizes.reduce((a, b) => a + b), data = new Float32Array(n * stride), buf = gl.createBuffer(), vao = gl.createVertexArray(); gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, data.byteLength, gl.DYNAMIC_DRAW); let o = 0; sizes.forEach((s, i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, s, gl.FLOAT, false, stride * 4, o * 4); gl.vertexAttribDivisor(i, 1); o += s; }); gl.bindVertexArray(null); return { data, buf, vao, stride, max: n }; };
  const chunks = inst(MAXP, [4, 4]), sprites = inst(MAXS, [4, 4, 4, 4]), casters = inst(MAXS, [4, 4, 4, 4]), waters = inst(480, [4, 4]), glows = inst(400, [4, 4]), motes = inst(300, [4]);

  let org = 0, moved = 0, lastGrid = null, hudKey = '';
  const stats = { quality: 1, gpuMs: 0, gpu: '', gpuMB: 0 };
  { const d = gl.getExtension('WEBGL_debug_renderer_info'); stats.gpu = d ? gl.getParameter(d.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER); stats.halfFloat = half; }
  ['wallA', 'wallR', 'wallM', 'setA', 'setR', 'setM'].forEach((k, i) => { win[k] = { src: null, at: i < 3 ? 3 + i : i - 3 }; }); // at: its layer, of the rolling window or of the strip
  let Q = QUALITY[1], lampN = 6, warm = 0; // warm: after a cold start or a jump, run the light loop a few extra times so the bounce is there at once
  const renew = make => { for (const k in make) drop(R[k]); for (const k in make) R[k] = make[k](); }; // what goes, goes before the new is asked for
  /** what has the size of the view, and what has that of the region round it. all: the quality changed as well */
  function build(all) {
    const w = Math.round(VIEW.w), h = Math.round(VIEW.h), rows_ = Math.ceil((h + 2 * AROUND) / STEP) * STEP, tall = rows_ !== RH, seen = w !== vw || h !== vh; if (!all && !seen) return;
    vw = w; vh = h; fine = w < W ? clamp(NEAR / w, 1, FINE) : 1; chunkPx = fine > 1 ? 1 : Q.chunk; // fine: canvas px to a level px
    const pw = Math.round(w * fine), ph = Math.round(h * fine); if (canvas.width !== pw) canvas.width = pw; if (canvas.height !== ph) canvas.height = ph;
    if (tall) { RH = rows_; CH = RH + 2 * STEP; CR = RH / CELL; lastGrid = null;
      renew({ stat: () => layers(W, CH, 6, 3, 3, gl.REPEAT), // the rolling windows: play layer + wall
        coarse: () => target(CW, CR, [gl.RGBA8, gl.RGBA8]), jA: () => target(CW, CR, [gl.RGBA8], gl.NEAREST), jB: () => target(CW, CR, [gl.RGBA8], gl.NEAREST), dist: () => target(CW, CR, [HR]), glow: () => target(CW, CR, [HF]), air: () => target(CW, CR, [HF, HF]), wetted: () => target(CW, CR, [gl.RGBA8]) });
      }
    if (!lush !== !R.lum || (lush && tall)) renew({ lum: () => lush ? target(CW, CR, [gl.RGBA8]) : null });
    const n = vw < W ? MAXL : Q.lamps; if (tall || all || n !== lampN) { const pw = W / Q.probe * 2, ph = RH / Q.probe * 2; lampN = n; // a tall view meets more lamps, and one left out would go dark as the camera pans: a slot that stays empty costs nothing
      renew({ sight: () => layers(CW * Q.sight, CR * Q.sight, lampN > 4 ? 4 : 2, 2), casc0: () => target(pw, ph, [HF]), casc1: () => target(pw, ph, [HF]) }); R.casc = [R.casc0, R.casc1]; }
    const gw = Math.round(pw * Q.scale), gh = Math.round(ph * Q.scale);
    renew({ g: () => layers(gw, gh, 3, 3), out: () => target(gw, gh, [gl.RGBA8]), // at full size only used while the view shakes
      chunk: () => target(W / chunkPx, Math.ceil(h / chunkPx), [HF, half ? gl.RG16F : gl.RGBA8]), // as wide as the level: what is off to the side still throws its shadow
      gel: () => target(Math.ceil(pw / 2), Math.ceil(ph / 2), [HF]), under: () => { const t = fresh(pw, ph, gl.RGB8); setTex(gl.LINEAR); return { t, tex: [t], fbs: [], bytes: size(gl.RGB8, pw, ph) }; } });
    warm = 4; const u = vw < W ? UNDER : 0; if (u !== under) { under = u; if (owner) loadLevel(); } // the first time the level is still to come
    stats.gpuMB = Math.round(bytes / 1048576);
  }
  function setQuality(q) {
    q = clamp(q | 0, 0, 2); if (R.sight && stats.quality === q) return; stats.quality = q; Q = QUALITY[q]; build(true);
    if (live && live.setQuality) try { live.setQuality(q); } catch (e) { sulk(e); }
  }
  setQuality(1); loadLevel();
  if (typeof location === 'undefined' || !new URLSearchParams(location.search).has('stills')) import('./live.js' + (globalThis.__stamp ? '' : new URL(import.meta.url).search)).then(m => { if (!makeLive) setLive(m.createLive); }, e => { stats.live = 'stills'; if (!/fetch|404|load/i.test(e.message)) console.warn('live.js did not load, stills only:', e); });

  let cur = null;
  const use = p => { cur = p; gl.useProgram(p.p); if (p.u.uVw) gl.uniform4f(p.u.uVw, vw, vh, cx, RH); if (p.u.uAir) gl.uniform4f(p.u.uAir, ...look.air); if (p.u.uHz) gl.uniform1f(p.u.uHz, look.haze); };
  const bind = (name, t) => { if (cur.u[name] == null) return; gl.activeTexture(gl.TEXTURE0 + cur.u[name]); gl.bindTexture(cur.kind[name], t); };
  const into = t => { gl.bindFramebuffer(gl.FRAMEBUFFER, t ? t.fb : null); gl.viewport(0, 0, t ? t.w : canvas.width, t ? t.h : canvas.height); };
  const tri = () => { gl.bindVertexArray(emptyVao); gl.drawArrays(gl.TRIANGLES, 0, 3); };
  const quad = () => { gl.bindVertexArray(emptyVao); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); };

  // ---- the rolling window: level rows v0..v1 are in it
  let v0 = 0, v1 = 0; const nothing = new Uint8Array(W * SLICE * 4);
  function lay({ src, at }, x, w, y, n, row) { // level rows y..y+n of a baked picture into its layer of the texture that is bound, from `row` on; below the level there is nothing
    const m = clamp(level.H - y, 0, n), put = (row, n, d) => gl.texSubImage3D(TA, 0, x, row, at, w, n, 1, gl.RGBA, gl.UNSIGNED_BYTE, d);
    gl.pixelStorei(gl.UNPACK_ROW_LENGTH, W); if (m) put(row, m, src.subarray((y * W + x) * 4)); for (let k = m; k < n; k += SLICE) put(row + k, Math.min(SLICE, n - k), nothing); gl.pixelStorei(gl.UNPACK_ROW_LENGTH, 0); }
  function rows(y0, y1) { // copy the baked images for these rows up, then draw the clay over the set
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(TA, R.stat.t);
    for (const k of ['wallA', 'wallR', 'wallM']) for (let y = y0; y < y1;) { const r = y % CH, n = Math.min(y1 - y, CH - r); lay(win[k], 0, W, y, n, r); y += n; }
    drawClay(0, y0, W, y1);
  }
  function drawClay(x0, y0, x1, y1) { // level px
    gl.disable(gl.BLEND);
    for (let y = y0; y < y1; y += SLICE) {
      const e = Math.min(y1, y + SLICE), o = (y - PAD) & ~1, sx = Math.max(0, x0 - PAD), sw = Math.min(W, x1 + PAD) - sx;
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(TA, R.set.t);
      for (const k of ['setA', 'setR', 'setM']) lay(win[k], x0, x1 - x0, y, e - y, 0);
      gl.enable(gl.SCISSOR_TEST);
      const box = s => gl.scissor(sx / s | 0, 0, Math.ceil(sw / s) + 1, Math.ceil((e - o + PAD) / s));
      box(2); into(R.field); use(P.field); bind('uField', tex.field); gl.uniform2f(cur.u.uG, GW, GH); gl.uniform1f(cur.u.uO, o); tri();
      into(R.blurA); use(P.blur); bind('uT', R.field.t); gl.uniform2f(cur.u.uD, 1, 0); tri();
      into(R.blurB); bind('uT', R.blurA.t); gl.uniform2f(cur.u.uD, 0, 1); tri();
      gl.scissor(sx, y - o - 2, sw, e - y + 4); into(R.height); use(P.height); bind('uF', R.field.t); bind('uB', R.blurB.t); bind('uGrid', tex.grid); gl.uniform1f(cur.u.uO, o); tri();
      into(R.stat); use(P.clay); bind('uHt', R.height.t); bind('uSet', R.set.t); gl.uniform1f(cur.u.uSy, y); bind('uF', R.field.t); bind('uB', R.blurB.t); bind('uPal', tex.pal); bind('uGrid', tex.grid); gl.uniform1f(cur.u.uO, o);
      for (let a = y; a < e;) { const r = a % CH, n = Math.min(e - a, CH - r); gl.scissor(x0, r, x1 - x0, n); gl.uniform1f(cur.u.uO0, a - r); tri(); a += n; }
    }
    gl.disable(gl.SCISSOR_TEST);
  }
  function scroll(org) {
    const need0 = clamp(org, 0, H), need1 = clamp(org + RH, 0, H), want0 = clamp(org - STEP, 0, H), want1 = clamp(org + RH + STEP, 0, H);
    if (v1 <= need0 || v0 >= need1) { v0 = need0; v1 = need1; rows(v0, v1); return; }
    // rows that must be there now, or a few ahead of the camera so that no single frame has much to do
    const up = v0 - want0, dn = want1 - v1, up1 = Math.max(v0 - need0, Math.min(up, 24)), dn1 = Math.max(need1 - v1, Math.min(dn, 24));
    if (up1 > 0) { rows(v0 - up1, v0); v0 -= up1; v1 = Math.min(v1, v0 + CH); }
    if (dn1 > 0) { rows(v1, v1 + dn1); v1 += dn1; v0 = Math.max(v0, v1 - CH); }
  }
  // ---- cells that changed. `dirty` may be a box round two far-apart things, so look at what really differs, in bands of 8 rows
  function updateGrid(grid, d, all) {
    const x0 = Math.max(0, d.x0 | 0), y0 = Math.max(0, d.y0 | 0), x1 = Math.min(GW, Math.ceil(d.x1)), y1 = Math.min(GH, Math.ceil(d.y1)); if (x1 <= x0 || y1 <= y0) return;
    const { mat, amt, cut, kind } = grid, boxes = [], G0 = level.H / CELL;
    for (let b = y0; b < y1; b += 8) { const e = Math.min(y1, b + 8); let u0 = all ? 0 : GW, u1 = all ? GW : 0;
      for (let y = b; y < e; y++) for (let x = x0; x < x1; x++) { const i = y * GW + x, k = i * 4, j = y < G0 ? i : (G0 - 1) * GW + x, m = mat[j], a = m ? amt[j] : 0, c = a ? cut[j] * a / 255 | 0 : 0, art = isArt[m] && owner[i] === i ? 255 : kind && (m === 1 || m > 127) ? Math.min(kind[j] & 7, 6) << 4 : foul[m] ? 112 : 0; // art, or what kind of poop (7 = the monkey's)
        if (gridBytes[k] !== a || gridBytes[k + 1] !== c || gridBytes[k + 2] !== m || gridBytes[k + 3] !== art) { gridBytes[k] = a; gridBytes[k + 1] = c; gridBytes[k + 2] = m; gridBytes[k + 3] = art; if (x < u0) u0 = x; if (x >= u1) u1 = x + 1; } }
      if (u1 <= u0) continue; const l = boxes[boxes.length - 1]; if (l && b - l.y1 < 24) { l.y1 = e; l.x0 = Math.min(l.x0, u0); l.x1 = Math.max(l.x1, u1); } else boxes.push({ x0: u0, x1: u1, y0: b, y1: e }); }
    if (!boxes.length) return; const up = (t, d, b) => { gl.activeTexture(gl.TEXTURE0); gl.bindTexture(T2, t); gl.texSubImage2D(T2, 0, b.x0, b.y0, b.x1 - b.x0, b.y1 - b.y0, gl.RGBA, gl.UNSIGNED_BYTE, d.subarray((b.y0 * GW + b.x0) * 4)); };
    for (const b of boxes) { // the field: anything solid | cut | poo | art that is gone (asked of the cell that owns the art here)
      const g = all ? b : { x0: Math.max(0, b.x0 - reach), y0: Math.max(0, b.y0 - reach), x1: Math.min(GW, b.x1 + reach), y1: Math.min(GH, b.y1 + reach) };
      for (let y = g.y0; y < g.y1; y++) for (let x = g.x0; x < g.x1; x++) { const i = y * GW + x, k = i * 4, a = gridBytes[k], m = gridBytes[k + 2], o = owner[i] * 4; fieldBytes[k] = a; fieldBytes[k + 1] = gridBytes[k + 1]; fieldBytes[k + 2] = m === 1 || m > 127 || foul[m] ? a : 0; fieldBytes[k + 3] = o < 0 ? 0 : gridBytes[o + 3] === 255 ? 255 - gridBytes[o] : 255; }
      gl.pixelStorei(gl.UNPACK_ROW_LENGTH, GW); up(tex.grid, gridBytes, b); up(tex.field, fieldBytes, g); gl.pixelStorei(gl.UNPACK_ROW_LENGTH, 0); }
    for (const b of boxes) {
      gl.disable(gl.BLEND); gl.enable(gl.SCISSOR_TEST); gl.scissor(Math.max(0, b.x0 - 16), Math.max(0, b.y0 - 16), b.x1 - b.x0 + 32, b.y1 - b.y0 + 32);
      into(R.back); use(P.back); bind('uGrid', tex.grid); bind('uWas', tex.was); gl.uniform2f(cur.u.uG, GW, GH); tri(); gl.disable(gl.SCISSOR_TEST);
      const M = 48 + (all ? 0 : reach * CELL), a = Math.max(v0, b.y0 * CELL - M), e = Math.min(v1, b.y1 * CELL + M); if (e > a) drawClay(Math.max(0, b.x0 * CELL - M), a, Math.min(W, b.x1 * CELL + M), e); }
  }

  // ---- sprites
  const sulk = e => { if (live) { try { if (live.dispose) live.dispose(); } catch {} } live = null; stats.live = 'off: ' + (e && e.message || e); console.warn('live figures are off, the stills carry on:', e); };
  /** create = createLive(gl, sprites) of live.js, or null for the stills */
  function setLive(create) {
    try { if (live && live.dispose) live.dispose(); } catch {} live = null; makeLive = create; isLive.clear(); liveN = 0; stats.live = 'stills'; if (!create) return;
    try { while (gl.getError()); const l = create(gl, level.sprites); if (!l) return; if (!Array.isArray(l.names) || !l.update || !l.frame) throw new Error('not a live renderer'); live = l; stats.live = 'on'; const e = gl.getError(); if (e) throw new Error('GL error ' + e + ' while starting'); if (l.setQuality) l.setQuality(stats.quality); } catch (e) { sulk(e); }
    tidy();
  }
  function tidy() { for (const k of [gl.BLEND, gl.SCISSOR_TEST, gl.DEPTH_TEST, gl.CULL_FACE, gl.STENCIL_TEST]) gl.disable(k); gl.colorMask(true, true, true, true); gl.blendEquation(gl.FUNC_ADD); gl.bindBuffer(gl.PIXEL_UNPACK_BUFFER, null); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.pixelStorei(gl.UNPACK_ROW_LENGTH, 0); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); }
  const STATE = ['BLEND', 'SCISSOR_TEST', 'DEPTH_TEST', 'CULL_FACE', 'STENCIL_TEST', 'CURRENT_PROGRAM', 'VERTEX_ARRAY_BINDING', 'ARRAY_BUFFER_BINDING', 'FRAMEBUFFER_BINDING', 'ACTIVE_TEXTURE', 'VIEWPORT', 'COLOR_WRITEMASK', 'BLEND_SRC_RGB', 'BLEND_DST_RGB', 'BLEND_EQUATION_RGB', 'UNPACK_ALIGNMENT', 'UNPACK_FLIP_Y_WEBGL', 'UNPACK_PREMULTIPLY_ALPHA_WEBGL'], state = () => STATE.map(k => { const v = gl.getParameter(gl[k]); return v && v.length ? [...v].join() : v; });
  function stepLive(world, t) { // errors are asked for in its first frames and then every few seconds: asking makes the page wait for the card
    const dt = clamp(t - liveT, 0, .1), ask = liveN < 3 || liveN % 400 === 0, was = liveN === 0 ? state() : null; liveT = t; liveN++;
    try { if (ask) while (gl.getError()); live.update(world, t, dt); if (was) { const now = state(), off = STATE.filter((k, i) => now[i] !== was[i]); if (off.length) console.info('live.js left GL state changed (put right here):', off.join(', ')); } if (ask) { const e = gl.getError(); if (e) throw new Error('GL error ' + e); } } catch (e) { sulk(e); }
    tidy();
  }
  function liveFrame(name) { // its picture instead of the still, or nothing
    let k = isLive.get(name); if (k == null) isLive.set(name, k = live.names.some(p => name.startsWith(p))); if (!k) return null;
    try { const f = live.frame(name); if (!f) return null; if (!f.tex || !f.tex.color || !f.tex.relief || !(f.w > 0 && f.h > 0) || !isFinite(f.ax + f.ay + f.x + f.y)) throw new Error('live.frame("' + name + '") is not a frame'); return f; } catch (e) { sulk(e); return null; }
  }

  function gather(world, set, cast, left, width, top, height, shining = false, vapour = false) { // which sprites touch that box; cast: only those that throw shadows; shining: only those that glow; vapour: only steam (in a lush level all the other lists are without it)
    const s = world.sprites, d = set.data; let n = 0, last; runs.length = 0;
    for (let i = 0; i < s.n && n < set.max; i++) {
      const name = s.frame[i]; let fr = frames[name]; if (!fr || s.alpha[i] <= 0 || name === 'warn' || (lush && !!vapours[name] !== vapour)) continue; const lamp = lampNames.has(name); if (cast && (lamp || NO_SHADOW.includes(name))) continue;
      const own = lush && !lamp ? num(fr.glow, 0) : 0; if (shining && !(own > 0)) continue;
      const lf = live && liveFrame(name), pic = lf ? lf.tex : null; if (lf) fr = lf;
      const x = s.x[i], y = s.y[i], sc = (fr.s || 1) * (s.scale ? s.scale[i] : 1), far = sc * Math.hypot(Math.max(fr.ax, fr.w - fr.ax), Math.max(fr.ay, fr.h - fr.ay)); if (y + far < top || y - far > top + height || x + far < left || x - far > left + width) continue;
      if (!cast && !shining && !vapour && !lamp && (s.alpha[i] <= .15 || clear[name] || NO_SHADOW.includes(name))) unknown(x, y, far + (Q.contact > 8 ? 60 : 24));
      let glow = own > 0 ? -Math.min(own, 1) : 0; if (lamp) { for (const l of world.lamps) if (!l.dead && Math.abs(l.x - x) + Math.abs(l.y - y) < 40) { glow = l.radius; break; } }
      const al = !cast ? s.alpha[i] * matOf[name][3] : clear[name] ? s.alpha[i] * SEE_THROUGH : s.alpha[i] > .15 ? 1 : 0; // a blinking hero keeps his shadow
      if (!runs.length || pic !== last) runs.push({ at: n, pic }); last = pic;
      let k = n++ * 16; const m = matOf[name]; d[k++] = x; d[k++] = y; d[k++] = s.rot[i]; d[k++] = s.flip[i] < 0 ? -sc : sc; d[k++] = fr.x; d[k++] = fr.y; d[k++] = fr.w; d[k++] = fr.h; d[k++] = fr.ax; d[k++] = fr.ay; d[k++] = glow; d[k++] = s.flash[i]; d[k++] = m[0]; d[k++] = m[1]; d[k++] = m[2]; d[k] = al;
    }
    return n;
  }
  function drawSprites(p, set, n, left, width, top, height) {
    if (!n) return; use(p); gl.uniform4f(cur.u.uV, left, top, width, height); if (cur.u.uMag) gl.uniform1f(cur.u.uMag, fine); gl.bindVertexArray(set.vao); gl.bindBuffer(gl.ARRAY_BUFFER, set.buf);
    for (let i = 0; i < runs.length; i++) { const { at, pic } = runs[i], m = (i + 1 < runs.length ? runs[i + 1].at : n) - at; // in the world's order: stills from the atlas, live figures from their own textures
      bind('uA', pic ? pic.color : tex.atA); bind('uR', pic ? pic.relief : tex.atR); gl.bufferSubData(gl.ARRAY_BUFFER, 0, set.data, at * set.stride, m * set.stride); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, m); }
  }

  // ---- lamps. The nearest get exact shadows; one that is about to be replaced has faded to nothing, so nothing pops
  const F = n => new Float32Array(n), Lp = F(MAXL * 4), Lc = F(MAXL * 3), La = F(MAXL * 3), Xp = F(MAXX * 4), Xc = F(MAXX * 3), Pl = F(MAXPOOL * 4), Pt = F(MAXPOOL * 4), Pk = F(MAXPOOL * 3), Po = F(MAXPOOL * 4), Rp = F(MAXRIP * 4), gut = F(GUT * 4); let ln = 0, xn = 0, pn = 0, rn = 0;
  const put = (p, c, n, l, w, org) => { p[n * 4] = l.x; p[n * 4 + 1] = l.y - org; p[n * 4 + 2] = Math.max(l.radius, 4); p[n * 4 + 3] = l.power * w; for (let k = 0; k < 3; k++) c[n * 3 + k] = l.color[k]; };
  let door = 1, doorN = 999; // the lamp in the way out: nearly dark while it is locked, a flare and then full light once it opens
  const atDoor = l => !l.sprite && !l.anchor && level.exit && Math.abs(l.x - level.exit.x) < 40 && Math.abs(l.y - level.exit.y) < 90;
  function pickLamps(world, cam, org) {
    ln = xn = 0; const near = []; if (level.exit && level.exit.locked) { door = .1; doorN = 0; } else door = 1 + .8 * Math.exp(-doorN++ / 25);
    for (const l of world.lamps) { if (l.dead) continue; const dy = Math.abs(l.y - cam - vh / 2), w = 1 - clamp((dy - vh / 2 - 70) / 280, 0, 1), d = dy + 2 * Math.max(0, cx - l.x, l.x - cx - vw); if (w > 0) near.push({ l, d, /* off to the side it keeps its full light, but gives way first when there are too many */ w: w * w * (3 - 2 * w) * (door !== 1 && atDoor(l) ? door : 1) }); }
    near.sort((a, b) => a.d - b.d); const next = near[lampN] ? near[lampN].d : 1e9;
    near.forEach((n, i) => {
      const e = i < lampN ? clamp((next - n.d) / 90, 0, 1) : 0, l = n.l;
      if (e > 0) { const a = l.anchor && l.sprite, dx = a ? l.x - l.anchor.x : 0, dy = a ? l.y - l.anchor.y : 0, m = Math.hypot(dx, dy) || 1; La[ln * 3] = dx / m; La[ln * 3 + 1] = dy / m; La[ln * 3 + 2] = a ? 1 : 0; put(Lp, Lc, ln++, l, n.w * e, org); }
      if (e < 1 && xn < MAXX && l.y > org && l.y < org + RH) put(Xp, Xc, xn++, l, n.w * (1 - e), org);
    });
    // a blast is a lamp for a fifth of a second, after the real ones so that none of them is pushed out
    const b = world.blasts, room = lampN > 4 ? MAXL : 4; if (b) for (let i = b.n - 1; i >= 0; i--) { const a = b.age[i], w = 1 - a / .22; if (w <= 0 || b.y[i] < cam - 200 || b.y[i] > cam + vh + 200) continue; const l = { x: b.x[i], y: b.y[i], radius: b.r[i] * .45, power: 1.1 + b.r[i] * .022, color: [1, .66, .32] }; if (ln < room) { La[ln * 3 + 2] = 0; put(Lp, Lc, ln++, l, w * w, org); } else if (xn < MAXX) put(Xp, Xc, xn++, l, w * w * .4, org); }
    // and glowing chunks light their surroundings a little, each kind as one soft lamp in their middle
    const p = world.parts; if (p.fx) for (const [bit, color] of [[1, [.55, .85, .1]], [2, [1, .45, .1]]]) { let n = 0, x = 0, y = 0; for (let i = 0; i < p.n; i++) if (p.fx[i] & bit && p.y[i] > cam - 60 && p.y[i] < cam + vh + 60) { n++; x += p.x[i]; y += p.y[i]; } if (n && xn < MAXX) put(Xp, Xc, xn++, { x: x / n, y: y / n, radius: 14, power: .5, color }, Math.min(n / 14, 1), org); }
  }
  // where something is that throws no lamp shadow, so that the distance field does not know it, and as far round it as a small shadow reaches: two boxes at most (region px: middle, half size)
  const No = new Float32Array(8), noB = [null, null];
  function unknown(x, y, m) { y -= org; const k = !noB[0] || Math.abs(x - (noB[0][0] + noB[0][2]) / 2) < m + (noB[0][2] - noB[0][0]) / 2 && Math.abs(y - (noB[0][1] + noB[0][3]) / 2) < m + (noB[0][3] - noB[0][1]) / 2 ? 0 : 1, b = noB[k] ||= [1e9, 1e9, -1e9, -1e9]; b[0] = Math.min(b[0], x - m); b[1] = Math.min(b[1], y - m); b[2] = Math.max(b[2], x + m); b[3] = Math.max(b[3], y + m); No.set([(b[0] + b[2]) / 2, (b[1] + b[3]) / 2, (b[2] - b[0]) / 2, (b[3] - b[1]) / 2], k * 4); }
  const setLights = () => { gl.uniform4fv(cur.u.uL, Lp); if (cur.u.uLc) gl.uniform3fv(cur.u.uLc, Lc); gl.uniform1i(cur.u.uLn, ln); };
  const setPools = () => { gl.uniform1i(cur.u.uPn, pn); if (pn) { gl.uniform4fv(cur.u.uPl, Pl); gl.uniform4fv(cur.u.uPt, Pt); if (cur.u.uPk) gl.uniform3fv(cur.u.uPk, Pk); } };
  function pickPools(world, cam, org) {
    pn = rn = 0; const r = world.ripples;
    for (const p of world.pools || level.pools) { if (pn >= MAXPOOL || p.y1 < org || p.y0 > org + RH || p.y1 - p.y0 < 1) continue; const q = POOLS[p.kind] || POOLS.water, look = LIQUID[lookOf(p.kind)], t = q.tint, m = 6 * CELL; if (lush) { const l = lookOf(p.kind), c = q.tint2 || q.tint; Po.set([lin(c[0]), lin(c[1]), lin(c[2]), l === 'oil' ? 1 : l === 'boil' ? 2 : 0], pn * 4); } Pl.set([p.x0 - m, p.x1 + m, p.y0 - org, p.y1 + m - org], pn * 4); Pt.set([lin(t[0]), lin(t[1]), lin(t[2]), look.glow + (look === LIQUID.oil ? AMBER * clamp(lin(t[0]) - .1, 0, .3) : 0)], pn * 4); Pk.set([look.murk, look.milk, look.fizz], pn * 3); pn++; }
    if (r) for (let i = 0; i < r.n && rn < MAXRIP; i++) if (r.age[i] < 2.6 && r.y[i] > cam - 40 && r.y[i] < cam + vh + 40) Rp.set([r.x[i], r.y[i] - org, r.age[i], r.power[i]], rn++ * 4);
  }

  // ---- gpu timing
  const queries = timer ? [0, 1, 2, 3].map(() => ({ q: gl.createQuery(), busy: false })) : [];
  let timed = 0; // the first few frames include driver warm-up
  const beginTimer = () => {
    for (const s of queries) if (s.busy && gl.getQueryParameter(s.q, gl.QUERY_RESULT_AVAILABLE)) { s.busy = false; if (!gl.getParameter(timer.GPU_DISJOINT_EXT)) { const ms = gl.getQueryParameter(s.q, gl.QUERY_RESULT) / 1e6; if (++timed > 6) stats.gpuMs += (ms - stats.gpuMs) * (stats.gpuMs ? .1 : 1); } }
    for (const s of queries) if (!s.busy) { gl.beginQuery(timer.TIME_ELAPSED_EXT, s.q); s.busy = true; return true; }
    return false;
  };

  function bounce() {
    into(R.glow); use(P.glow); bind('uD', R.dist.t); bind('uC', R.coarse.t); bind('uV', R.sight.t); bind('uWall', tex.wallS); bind('uP', R.casc[0].t); bind('uBk', R.back.t); bind('uWet', tex.wet); if (lush) bind('uLum', R.lum.t); setLights(); setPools();
    gl.uniform3fv(cur.u.uFar, farMean); gl.uniform3f(cur.u.uSun, sunC[0] * .5, sunC[1] * .5, sunC[2] * .5); gl.uniform1f(cur.u.uSh, moved / RH); gl.uniform2f(cur.u.uRg, org, H); gl.uniform2f(cur.u.uPs, W / Q.probe, RH / Q.probe); moved = 0;
    gl.uniform1i(cur.u.uXn, xn); if (xn) { gl.uniform4fv(cur.u.uX, Xp); gl.uniform3fv(cur.u.uXc, Xc); } tri();
    use(P.casc); bind('uE', R.glow.t); gl.uniform3f(cur.u.uAmb, amb[0], amb[1], amb[2]);
    const len = Q.probe * 1.15;
    for (let i = Q.levels - 1; i >= 0; i--) {
      const k = 1 << i, g = 1 << (2 * i); into(R.casc[i & 1]); bind('uN', R.casc[(i + 1) & 1].t);
      gl.uniform4f(cur.u.uK, Q.probe * k, len * (g - 1) / 3, len * g, 0); gl.uniform4i(cur.u.uI, W / Q.probe / k, RH / Q.probe / k, k * 2, i === Q.levels - 1 ? 1 : 0); tri();
    }
  }

  /** the extra pass over the pools of one look: oil (1) or boiling water (2) */
  function drawPools(look, prog, cam, org, t) {
    let first = true; for (let i = 0; i < pn; i++) { if (Po[i * 4 + 3] !== look || Pl[i * 4 + 2] + org > cam + vh + (look === 2 ? 140 : 0) || Pl[i * 4 + 3] + org < cam || Pl[i * 4] > cx + vw || Pl[i * 4 + 1] < cx) continue;
      if (first) { first = false; gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_COLOR); use(prog); bind('uG', R.g.t); setLights(); gl.uniform4f(cur.u.uR, org, H, cam - org, 0); gl.uniform3f(cur.u.uAmb, amb[0], amb[1], amb[2]); gl.uniform1f(cur.u.uT, t % 1000); gl.bindVertexArray(emptyVao); }
      gl.uniform4f(cur.u.uB, Pl[i * 4], Pl[i * 4 + 1], Pl[i * 4 + 2], Pl[i * 4 + 3]); gl.uniform3f(cur.u.uTint, Po[i * 4], Po[i * 4 + 1], Po[i * 4 + 2]); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); }
    if (!first) gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  }
  /** sparks: small, quick to flicker, on their way up; each glows up and dies in turn. The same tile as the motes */
  function drawSparks(cam, t) {
    const { n, color } = look.motes, TX = VW + 120, TY = VH + 120, d = motes.data, wrap = (v, m) => ((v % m) + m) % m, h = i => { const s = Math.sin(i * 127.1 + 11.7) * 43758.5453; return s - Math.floor(s); }; let k = 0;
    for (let i = 0; i < n * 2; i++) { const a = h(i), b = h(i + 311), c = h(i + 733), e = h(i + 977), far = .82 + .14 * c, big = i % 7 === 0, r = big ? 5 + 4 * e : 1.9 + 1.9 * e, x = wrap(a * TX + 26 * Math.sin(t * (.5 + .5 * b) + a * 40) + 7 * Math.sin(t * 1.7 + c * 50) - cx * far, TX) - 60; if (x > vw + 60) continue;
      const life = Math.sin(t * (.55 + .5 * c) + b * 60), glow = Math.max(0, .35 + .65 * life) * (big ? .4 : 1.7) * (.72 + .18 * Math.sin(t * (9 + 8 * b) + a * 70) + .10 * Math.sin(t * 27 + e * 90)); if (glow < .02) continue;
      for (let y = wrap(b * TY - t * (24 + 46 * c) + 10 * Math.sin(t * (.6 + .4 * a) + e * 40) - cam * far, TY) - 60; y < vh + 60 && k < motes.max; y += TY) {
        const lx = x + cx, ly = y + cam; if ((level.pools || []).some(p => lx > p.x0 && lx < p.x1 && ly > p.y0 - 6 && ly < p.y1)) continue; d.set([x, y, r, glow], k++ * 4); } }
    sendMotes(k, color);
  }
  /** soap bubbles on their way up, small ones quicker to shake; two in five burst and are blown again */
  function drawBubbles(cam, t) {
    const { n, color } = look.motes, TX = VW + 120, TY = VH + 120, d = motes.data, wrap = (v, m) => ((v % m) + m) % m, h = i => { const s = Math.sin(i * 127.1 + 11.7) * 43758.5453; return s - Math.floor(s); }; let k = 0;
    for (let i = 0; i < n; i++) { const a = h(i), b = h(i + 311), c = h(i + 733), e = h(i + 977), far = .84 + .12 * c, r0 = 4.5 + 6 * e + 13 * e * e * e, x = wrap(a * TX + 30 * Math.sin(t * (.21 + .2 * b) + a * 40) + (9 - 6 * e) * Math.sin(t * (.9 + .5 * c) + c * 50) - cx * far, TX) - 60; if (x > vw + 60) continue;
      let r = r0, l = .9; if (i % 5 < 2) { const u = wrap(t / (7 + 6 * c) + b, 1); if (u < .06) { r *= Math.sin(u / .06 * 1.571); l *= u / .06; } else if (u > .985) { const v = (u - .985) / .015; r *= 1 + .35 * v; l = 1 + Math.max(.001, v); } } if (r < 1) continue;
      for (let y = wrap(b * TY - t * (11 + 15 * c + 10 * (1 - e)) + 6 * Math.sin(t * (.5 + .4 * a) + e * 40) - cam * far, TY) - 60; y < vh + 60 && k < motes.max; y += TY) {
        const lx = x + cx, ly = y + cam; if ((level.pools || []).some(p => lx > p.x0 && lx < p.x1 && ly > p.y0 - 6 && ly < p.y1)) continue; d.set([x, y, r, l], k++ * 4); } }
    sendMotes(k, color, P.bub);
  }
  /** specks of light adrift in the air. Each has its place in a tile a little larger than the lying view, which repeats: a taller view has more of them, none comes or goes in sight */
  function drawMotes(cam, t) {
    if (look.motes.bubbles) return drawBubbles(cam, t); if (look.motes.rise) return drawSparks(cam, t); const { n, color } = look.motes, TX = VW + 120, TY = VH + 120, d = motes.data, wrap = (v, m) => ((v % m) + m) % m, h = i => { const s = Math.sin(i * 127.1 + 11.7) * 43758.5453; return s - Math.floor(s); }; let k = 0;
    for (let i = 0; i < n; i++) { const a = h(i), b = h(i + 311), c = h(i + 733), e = h(i + 977), far = .80 + .16 * c, r = 2.2 + 11 * e * e * e + 3 * c; // the big ones are the ones furthest out of focus
      const x = wrap(a * TX + 34 * Math.sin(t * (.07 + .09 * b) + a * 40) + 12 * Math.sin(t * .31 + c * 50) - cx * far, TX) - 60, tw = .55 + .45 * Math.sin(t * (.25 + .5 * c) + b * 60); if (x > vw + 60) continue;
      for (let y = wrap(b * TY - t * (3 + 7 * c) + 22 * Math.sin(t * (.09 + .08 * a) + e * 40) - cam * far, TY) - 60; y < vh + 60 && k < motes.max; y += TY) {
        const lx = x + cx, ly = y + cam; if ((level.pools || []).some(p => lx > p.x0 && lx < p.x1 && ly > p.y0 - 6 && ly < p.y1)) continue;
        let l = .55; for (let j = 0; j < ln; j++) { const D = Math.hypot(Lp[j * 4] - lx, Lp[j * 4 + 1] + org - ly); l += .55 * Math.max(0, 1 - D / 300) * Math.min(Lp[j * 4 + 3], 1.5); }
        d.set([x, y, r, Math.min(l, 1.1) * tw * (.95 - .55 * e * e)], k++ * 4); } }
    sendMotes(k, color);
  }
  function sendMotes(k, color, prog = P.mote) { const d = motes.data;
    if (!k) return; gl.blendFunc(gl.ONE, prog === P.mote ? gl.ONE_MINUS_SRC_COLOR : gl.ONE_MINUS_SRC_ALPHA); use(prog); bind('uG', R.g.t); gl.uniform3f(cur.u.uTint, color[0], color[1], color[2]); gl.bindBuffer(gl.ARRAY_BUFFER, motes.buf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, d, 0, k * 4); gl.bindVertexArray(motes.vao); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, k); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  }

  /** steam: over the finished picture, under the water and the glows */
  function drawVapour(world, cam, org) {
    const n = gather(world, sprites, false, cx, vw, cam, vh, false, true); if (!n) return; gl.bindBuffer(gl.ARRAY_BUFFER, sprites.buf); use(P.vap); bind('uP', R.casc[0].t); bind('uSi', R.sight.t); bind('uG', R.g.t); bind('uS', R.stat.t);
    gl.uniform4f(cur.u.uW, org, H, cam - org, 0); gl.uniform2f(cur.u.uPs, W / Q.probe, RH / Q.probe); gl.uniform2f(cur.u.uRes, R.g.w, R.g.h); gl.uniform3f(cur.u.uAmb, amb[0], amb[1], amb[2]); setLights(); drawSprites(P.vap, sprites, n, cx, vw, cam, vh);
  }

  /** THE FLUSH: every sheet in world.torrents, and in the seconds before it the first trickles, which already stay out of what will be dry */
  function drawTorrents(world, cam, t, out) {
    if (!world.drawsTorrents) world.drawsTorrents = true;                 // (the world leaves off its own stand-in)
    const list = world.torrents || [], F = world.flush, soon = F && F.state === 'warn' && !list.length ? clamp(1 - F.left / (F.warn || 3), 0, 1) : 0; if (!(soon > .05) && !list.some(q => q.strength > .01 && q.bottom > cam - 10 && q.top < cam + vh)) return;
    gl.disable(gl.BLEND); into(R.wetted); use(P.rained); bind('uS', R.stat.t); gl.uniform4f(cur.u.uR, org, H, cam - org, 0); tri(); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    into(out); const rw = R.g.w, rh = R.g.h; gl.activeTexture(gl.TEXTURE0); gl.bindTexture(T2, R.under.t); gl.copyTexSubImage2D(T2, 0, 0, 0, 0, 0, rw, rh);
    use(P.torrent); bind('uBg', R.under.t); bind('uP', R.casc[0].t); bind('uIl', R.air.tex[1]); bind('uCv', R.wetted.t); bind('uG', R.g.t); bind('uS', R.stat.t); const c = POOLS.water.tint;
    gl.uniform2f(cur.u.uPs, W / Q.probe, RH / Q.probe); gl.uniform2f(cur.u.uRes, rw, rh); gl.uniform2f(cur.u.uBs, rw / canvas.width, rh / canvas.height); gl.uniform4f(cur.u.uR, org, H, cam - org, 0); gl.uniform3f(cur.u.uAmb, amb[0], amb[1], amb[2]); gl.uniform3f(cur.u.uTint, lin(c[0] + .06), lin(c[1] + .08), lin(c[2] + .10)); gl.uniform1f(cur.u.uT, t % 100);
    const one = (x0, x1, top, bottom, k) => { gl.uniform4f(cur.u.uQ, x0, x1, top, bottom); gl.uniform2f(cur.u.uK, k, 0); tri(); };
    if (soon > .05) one(0, W, -99, 1e5, .34 * soon); for (const q of list) if (q.strength > .01) one(q.x0, q.x1, q.top, q.bottom, q.strength);
  }

  function drawOver(world, cam, t, out) { // water, glows and blasts, warnings: onto the picture
    const send = (set, n) => { gl.bindBuffer(gl.ARRAY_BUFFER, set.buf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, set.data, 0, n * 8); gl.bindVertexArray(set.vao); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n); };
    { const d = waters.data, c = POOLS.water.tint, kinds = (world.pools || level.pools).map(p => p.kind), own = kinds.map(lookOf), c2 = tintOf(own.includes('boil') && !own.includes('bleach') ? 'boil' : 'bleach', kinds), w = world.water, oily = lush ? (world.pools || level.pools).filter(p => lookOf(p.kind) === 'oil' && p.y1 - p.y0 >= 6) : [], seen = (y0, y1) => y1 > cam - 40 && y0 < cam + vh + 40; let n = 0, lo = vh, hi = 0;
      const add = (x0, y0, x1, y1, kind, a, b, e, t0 = y0 - 24, t1 = y1 + 36) => { if (n >= waters.max || !seen(t0, t1)) return; d.set([x0, y0 - org, x1, y1 - org, kind, a, b, e], n++ * 8); lo = Math.min(lo, t0 - cam); hi = Math.max(hi, t1 - cam); };
      for (const p of world.pools || level.pools) if (p.y1 - p.y0 >= 6) add(p.x0 - 6 * CELL, p.y0, p.x1 + 6 * CELL, p.y1, 3, lookOf(p.kind) === 'bleach' ? 1 : lookOf(p.kind) === 'oil' ? -1 : lookOf(p.kind) === 'boil' ? .6 : 0, lookOf(p.kind) === 'boil' ? 1 : 0, 0, p.y0 - 24, p.y1 + 30);
      if (w) for (let i = 0; i < w.n; i++) { let x0 = w.x0[i], x1 = w.x1[i]; const y0 = w.y0[i], y1 = w.y1[i], dir = w.dir[i]; if (!seen(y0, y1)) continue;
        if (dir) { let l = 0, rr = 0, on = 0, lip = -1; // where it goes on: in the next piece, or over an edge into a fall
          for (let j = 0; j < w.n; j++) { if (j === i) continue; const e = dir > 0 ? x1 : x0; if (!w.dir[j]) { if (Math.abs((dir > 0 ? w.x0[j] : w.x1[j]) - e) < 7 && Math.abs(w.y0[j] - y1) < 10) lip = j; continue; } if (w.dir[j] !== dir) { if (Math.abs((dir > 0 ? w.x1[j] : w.x0[j]) - (dir > 0 ? x0 : x1)) < 1 && Math.abs(w.y1[j] - y1) < 10) on |= dir > 0 ? 1 : 2; continue; } // the other half of the same water, back to back
            const dy = (w.y0[j] + w.y1[j] - y0 - y1) / 4; if (Math.abs(dy) > 8) continue; if (Math.abs(w.x1[j] - x0) < 1 && !(on & 1)) { l = dy; on |= 1; } else if (Math.abs(w.x0[j] - x1) < 1 && !(on & 2)) { rr = dy; on |= 2; } }
          const g = w.grow ? w.grow[i] : 0; if (g && (dir > 0 ? g < x1 - 1 : g > x0 + 1)) { if ((g - (dir > 0 ? x0 : x1)) * dir < 2) continue; lip = -1; if (dir > 0) { x1 = g; on &= 1; rr = 0; } else { x0 = g; on &= 2; l = 0; } } // still on its way: up to where it has got
          add(x0, y0, x1, y1, dir, l, rr, on + (lip >= 0 ? 4 : 0)); if (lip >= 0) add(dir > 0 ? x1 : x0, y1, (w.x0[lip] + w.x1[lip]) / 2, Math.min(y1 + 30, w.y1[lip]), 2, dir, (w.x1[lip] - w.x0[lip]) / 2, 0); }
        else { let over = 0; for (let j = 0; j < w.n; j++) if (w.dir[j] && Math.abs((w.dir[j] > 0 ? w.x1[j] : w.x0[j]) - (w.dir[j] > 0 ? x0 : x1)) < 7 && Math.abs(w.y1[j] - y0) < 10) over = 1;
          let up = y0; if (!over) for (let j = 0; j < w.n; j++) if (j !== i && !w.dir[j] && w.x0[j] < x1 - 2 && w.x1[j] > x0 + 2 && y0 - w.y1[j] >= -2 && y0 - w.y1[j] < 26) { up = w.y1[j] - 12; over = 1; } // a fall that half lands on something and goes on past it: one stream

          const key = x0 + ' ' + y0, c = w.cut ? w.cut[i] : 0, broken = c > 0 && c < y1 - 1; let q = cuts.get(key); if (broken && !q) cuts.set(key, q = { c, t, run: 0, foot: 1 });
          if (q) { const dt = clamp(t - q.t, 0, .1); if (dt > 0) { const down = broken && (c - q.c) / dt > 700; q.run = clamp(q.run + (down ? 30 : -10) * dt, 0, 1); q.foot = clamp(q.foot + (broken ? -7 : 4) * dt, 0, 1); q.c = c; q.t = t; } if (!broken && q.foot >= 1) { cuts.delete(key); q = null; } }
          const foot = q ? q.foot : 1, cx = (x0 + x1) / 2, hw = (x1 - x0) / 2; // a fall that something stands in stops there, under a crown; let go, it runs down again
          if (!broken) add(x0, up, x1, y1, 0, over, 0, 0); else { if (c > y0 + 3) add(x0, up, x1, c, 0, over, 1 + q.run, 0); if (q.run < .98) add(cx, c, hw, org + 1 - q.run, 5, 0, 0, 0, c - 22, c + 86); }
          if (y1 < level.H && foot > .04) add(cx, y1, hw, 0, 4, oily.some(p => cx > p.x0 - 8 && cx < p.x1 + 8 && y1 > p.y0 - 14 && y1 < p.y1 + 20) ? -1 : 0, foot, 0, y1 - 36, y1 + 16); } }
      const sp = world.spray; if (sp) for (let i = 0; i < sp.n; i++) { const m = sp.r[i] * 3.4 + 8; add(sp.x[i], sp.y[i], sp.r[i], 0, 6, sp.vx[i], sp.vy[i], clamp(sp.age[i] / (sp.life[i] || 1), 0, 1), sp.y[i] - m, sp.y[i] + m); }
      lo = clamp(Math.floor(lo), 0, vh); hi = clamp(Math.ceil(hi), 0, vh);
      if (n && hi > lo) {
        into(R.gel); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.blendFunc(gl.ONE, gl.ONE); use(P.gel); bind('uG', R.g.t); bind('uS', R.stat.t); bind('uWet', tex.wet); gl.uniform4f(cur.u.uR, org, H, cam - org, 0); gl.uniform1f(cur.u.uT, t % 1000); gl.uniform1i(cur.u.uRn, rn); if (rn) gl.uniform4fv(cur.u.uRp, Rp); send(waters, n);
        into(out); const rw = R.g.w, rh = R.g.h, k = rh / vh, y = Math.floor((vh - hi) * k), hh = Math.ceil((hi - lo) * k); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(T2, R.under.t); gl.copyTexSubImage2D(T2, 0, 0, y, 0, y, rw, Math.min(hh, rh - y));
        gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.enable(gl.SCISSOR_TEST); gl.scissor(0, y, rw, hh); use(P.gelShade); bind('uGl', R.gel.t); bind('uBg', R.under.t); bind('uV', R.sight.t); bind('uP', R.casc[0].t); bind('uG', R.g.t); bind('uS', R.stat.t); bind('uWet', tex.wet);
        gl.uniform2f(cur.u.uPs, W / Q.probe, RH / Q.probe); gl.uniform2f(cur.u.uRes, rw, rh); gl.uniform2f(cur.u.uBs, rw / canvas.width, rh / canvas.height); gl.uniform4f(cur.u.uR, org, H, cam - org, 0); gl.uniform3f(cur.u.uAmb, amb[0], amb[1], amb[2]); gl.uniform3f(cur.u.uTint, lin(c[0] + .06), lin(c[1] + .08), lin(c[2] + .10)); gl.uniform3f(cur.u.uTint2, lin(c2[0]), lin(c2[1]), lin(c2[2])); if (cur.u.uTint3) { const c3 = tintOf('oil', kinds); gl.uniform3f(cur.u.uTint3, lin(c3[0]), lin(c3[1]), lin(c3[2])); } setLights(); tri(); gl.disable(gl.SCISSOR_TEST); } }
    if (lush) drawTorrents(world, cam, t, out);
    const p = world.parts, b = world.blasts, d = glows.data; let n = 0; const add = (x, y, r, seed, kind, age, size) => { if (n < glows.max && y > cam - size && y < cam + vh + size) d.set([x, y, r, seed, kind, age, size, 0], n++ * 8); };
    if (b) for (let i = 0; i < b.n; i++) add(b.x[i], b.y[i], b.r[i], (b.x[i] * .137 + b.r[i]) % 1, 3, b.age[i], b.r[i] * 2.4 + 24);
    const m = world.puffs; if (m) for (let i = 0; i < m.n; i++) { const gas = m.kind && m.kind[i] === 1; add(m.x[i], m.y[i], m.r[i], gas ? .37 : (m.x[i] * .137 + m.r[i]) % 1, gas ? 5 : 4, m.age[i], m.r[i] * 1.9 + 4); }
    if (p.fx) for (let i = 0; i < p.n; i++) { const f = p.fx[i]; if (!(f & 35)) continue; const r = p.r[i]; if (f & 1) add(p.x[i], p.y[i], r, p.seed[i], 0, 0, r * 2.6 + 6); if (f & 2) add(p.x[i], p.y[i], r, p.seed[i], 1, 0, r * 2.6 + 9); if (f & 32) add(p.x[i], p.y[i], r, p.seed[i], 2, 0, r + 8); }
    if (n) { use(P.fx); gl.uniform1f(cur.u.uCam, cam); gl.uniform1f(cur.u.uT, t % 1000); send(glows, n); }
    const s = world.sprites, fr = frames.warn, sc = fr && fr.s || 1; if (fr) for (let i = 0; i < s.n; i++) if (s.frame[i] === 'warn' && s.alpha[i] > 0) { use(P.mark); bind('uA', tex.atA); bind('uR', tex.atR); gl.uniform4f(cur.u.uB, s.x[i] - fr.ax * sc - cx, s.y[i] - fr.ay * sc - cam, fr.w * sc, fr.h * sc); gl.uniform4f(cur.u.uF, fr.x / atW, fr.y / atH, fr.w / atW, fr.h / atH); gl.uniform1f(cur.u.uK, s.alpha[i]); quad(); }
  }

  function draw(world, t) {
    if (live) stepLive(world, t);
    const timing = timer && beginTimer();
    gl.disable(gl.BLEND); gl.disable(gl.SCISSOR_TEST);
    const { grid, parts, hero } = world, snap = fine > 1 ? fine * Q.scale : 1, cam = clamp(Math.round(world.cam.y * snap) / snap, 0, Math.max(0, H - vh)); cx = clamp(Math.round((world.cam.x || 0) * snap) / snap, 0, W - vw); // the camera stands on whole px of the canvas
    { // where the light grids are now
      const o = clamp(Math.floor((cam - (RH - vh) / 2 + STEP / 2) / STEP) * STEP, 0, Math.max(0, Math.ceil((H - RH) / STEP) * STEP)); moved = o - org; if (Math.abs(moved) > RH / 2 || !lastGrid) warm = Math.max(warm, 4); org = o; }
    if (grid !== lastGrid) { lastGrid = grid; v0 = v1 = -1; updateGrid(grid, { x0: 0, y0: 0, x1: GW, y1: GH }, true); } else if (grid.dirty) updateGrid(grid, grid.dirty);
    grid.dirty = null; scroll(org); pickLamps(world, cam, org); pickPools(world, cam, org);

    // chunks
    into(R.chunk); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    { const d = chunks.data; let n = 0; for (let i = 0; i < parts.n && n < MAXP; i++) { const y = parts.y[i]; if (y < cam - 40 || y > cam + vh + 40) continue; let k = n++ * 8; d[k++] = parts.x[i]; d[k++] = y; d[k++] = parts.r[i]; d[k++] = parts.seed[i]; d[k++] = parts.vx[i]; d[k++] = parts.vy[i]; const fx = parts.fx ? parts.fx[i] : 0; d[k++] = (fx & 64 ? parts.mat[i] & 127 : parts.mat[i] | 128) + fx * 256; /* 64: a crumb of the material itself, not poop */ d[k] = parts.wet ? parts.wet[i] : 0; }
      if (n) { gl.bindBuffer(gl.ARRAY_BUFFER, chunks.buf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, d, 0, n * 8);
        gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); use(P.chunk); bind('uPal', tex.pal); gl.uniform1f(cur.u.uCam, cam); gl.bindVertexArray(chunks.vao); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n); gl.disable(gl.BLEND); } }

    // full-size surface
    into(R.g); use(P.surf); bind('uS', R.stat.t); bind('uC', R.chunk.t); bind('uCw', R.chunk.tex[1]); gl.uniform1f(cur.u.uMag, fine > 1 ? R.g.w / vw : 1); gl.uniform1f(cur.u.uCs, chunkPx); gl.uniform1f(cur.u.uCam, cam); gl.uniform2f(cur.u.uRes, R.g.w, R.g.h); tri();
    gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    const c = world.cords; if (c && c.n) { use(P.cord); gl.uniform4f(cur.u.uV, cx, cam, vw, vh); for (let i = 0; i < c.n; i++) { if (Math.max(c.y0[i], c.y1[i]) < cam || Math.min(c.y0[i], c.y1[i]) > cam + vh) continue; gl.uniform4f(cur.u.uE, c.x0[i], c.y0[i], c.x1[i], c.y1[i]); quad(); } }
    noB[0] = noB[1] = null; No.fill(-1);
    drawSprites(P.spr, sprites, gather(world, sprites, false, cx, vw, cam, vh), cx, vw, cam, vh);

    // coarse copy (lamps and cords are left out: they must not shadow their own light) and distance field
    gl.disable(gl.BLEND);
    into(R.coarse); use(P.coarse); bind('uS', R.stat.t); bind('uC', R.chunk.t); gl.uniform4f(cur.u.uR, org, H, cam - org, 0); tri();
    gl.enable(gl.BLEND); drawSprites(P.sprC, casters, gather(world, casters, true, 0, W, org, RH), 0, W, org, RH); gl.disable(gl.BLEND);
    if (lush) { into(R.lum); use(P.lum); bind('uGrid', tex.grid); bind('uPal', tex.pal); gl.uniform1f(cur.u.uO, org / CELL); tri(); const n = gather(world, casters, false, 0, W, org, RH, true); if (n) { gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); drawSprites(P.sprL, casters, n, 0, W, org, RH); gl.disable(gl.BLEND); } }
    into(R.jA); use(P.seed); bind('uT', R.coarse.t); tri();
    use(P.flood); let a = R.jA, b = R.jB; for (let j = 32; j >= 1; j >>= 1) { into(b); bind('uT', a.t); gl.uniform1i(cur.u.uJ, j); tri(); const s = a; a = b; b = s; }
    into(R.dist); use(P.dist); bind('uT', a.t); bind('uC', R.coarse.t); tri();

    // light
    use(P.sight); bind('uD', R.dist.t); gl.uniform2f(cur.u.uSz, R.sight.w, R.sight.h); gl.uniform3fv(cur.u.uLa, La); setLights();
    into(R.sight); gl.uniform1i(cur.u.uAt, 0); tri(); if (ln > 4) { into(R.sight.fbs[1]); gl.uniform1i(cur.u.uAt, 4); tri(); }
    into(R.air); use(P.airl); bind('uV', R.sight.t); setLights(); tri();
    bounce(); while (warm > 0) { bounce(); warm--; }

    // the picture
    const shake = Math.min(world.cam.shake || 0, 26), out = Q.scale < 1 || shake > .4 ? R.out : null;
    into(out); const rw = R.g.w, rh = R.g.h, pre = () => { gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); };
    if (!far.length) { gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT); }
    use(P.far); gl.uniform2f(cur.u.uRes, rw, rh); for (const l of far) { if (l.opaque) gl.disable(gl.BLEND); else pre(); bind('uT', l.t);
      // the layers are painted for the lying view: one 720 px tall reaches their end at the end of the level. A taller one has less to scroll through, so it scrolls slower; what is still too short is drawn larger
      const z = Math.max(1, vh / l.h, vw / l.w), lh = l.h * z, y = vh === VH ? cam * l.par : H > vh ? cam / (H - vh) * (lh - vh) : 0, x = Math.min(cx * l.par, l.w * z - vw); gl.uniform4f(cur.u.uK, 1 / (l.w * z), 1 / lh, 0, l.opaque ? 1 : 0); gl.uniform2f(cur.u.uO, x, y); tri(); }
    pre(); use(P.shade); gl.uniform2f(cur.u.uRes, rw, rh); bind('uG', R.g.t); bind('uS', R.stat.t);
    bind('uV', R.sight.t); bind('uP', R.casc[0].t); bind('uE', R.glow.t); bind('uH', R.coarse.tex[1]); bind('uBk', R.back.t); bind('uWet', tex.wet); bind('uAi', R.air.tex[0]); bind('uIl', R.air.tex[1]); gl.uniform4fv(cur.u.uNo, No);
    gl.uniform2f(cur.u.uPs, W / Q.probe, RH / Q.probe); gl.uniform1i(cur.u.uCn, Q.contact); gl.uniform3f(cur.u.uAmb, amb[0], amb[1], amb[2]); gl.uniform3f(cur.u.uSunC, sunC[0], sunC[1], sunC[2]); gl.uniform3f(cur.u.uSunD, sunD[0], sunD[1], sunD[2]); gl.uniform1f(cur.u.uT, t % 1000); gl.uniform4f(cur.u.uR, org, H, cam - org, 0);
    setLights(); setPools(); gl.uniform1i(cur.u.uRn, rn); if (rn) gl.uniform4fv(cur.u.uRp, Rp); tri(); if (lush) { drawPools(1, P.oil, cam, org, t); drawPools(2, P.boil, cam, org, t); } if (look.motes && lush) drawMotes(cam, t); if (lush) drawVapour(world, cam, org);
    drawOver(world, cam, t, out);
    if (out) { const k = rw / vw, m = shake * k, x = m * (1 + Math.sin(t * 97)) * .5, y = m * (1 + Math.cos(t * 81)) * .5; // shaking: a slightly smaller piece of the picture, moved about
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, out.fb); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, null); gl.blitFramebuffer(x, y, rw - m + x, rh - m + y, 0, 0, canvas.width, canvas.height, gl.COLOR_BUFFER_BIT, gl.LINEAR); }

    // in front
    const key = hero.hearts.toFixed(2) + '|' + hero.gut.join();
    if (key !== hudKey) { hudKey = key; gl.disable(gl.BLEND); into(R.hud); use(P.hud); for (let i = 0; i < GUT; i++) { const m = hero.gut[i] & 127, s = m && level.materials[m]; gut.set(s ? [...s.skin, m === 1 ? .5 : 1] : [0, 0, 0, 0], i * 4); } gl.uniform4fv(cur.u.uGut, gut); gl.uniform1f(cur.u.uHearts, hero.hearts); tri(); pre(); }
    into(null); use(P.pic);
    for (const l of front) { // each belongs to one side of the level, stands where it was put when the view is at that side, and leaves faster than the level does
      const y = vh / 2 + (l.y - (cam + vh / 2)) * l.par - l.h / 2, x = (l.x < W / 2 ? l.x - cx * l.par : l.x - W + vw + (W - vw - cx) * l.par) - l.w / 2; if (y > vh || y + l.h < 0 || x > vw || x + l.w < 0) continue; bind('uT', l.t); gl.uniform4f(cur.u.uB, x, y, l.w, l.h); quad(); }
    bind('uT', R.hud.t); gl.uniform4f(cur.u.uB, hud.x, hud.y, HUDW * hud.s, HUDH * hud.s); quad();
    gl.disable(gl.BLEND);
    if (timing) gl.endQuery(timer.TIME_ELAPSED_EXT);
  }

  const one = new Uint8Array(4);
  return { flex: true, resize() { build(false); }, hud, draw, finish() { gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, one); gl.finish(); }, setQuality, setLevel(l) { const same = level.sprites === l.sprites; level = l; loadLevel(); if (!same && makeLive) setLive(makeLive); }, setLive, /** Say which stage comes next, while nothing much is happening (the win card): if it needs the other set of programs their compiling starts now, in the background, instead of holding up setLevel for a second or more. */ prepare(stage) { if (stage) dress(wantsLush({ stage, pools: (stage.gen && stage.gen.pools || []).map(kind => ({ kind })) }) ? 1 : 0); }, waterMap() { // for the tests: how deep inside the gel every second px of the view is, and what is solid there
    const w = R.gel.w, h = R.gel.h, f = new Float32Array(w * h * 4), c = new Uint8Array(R.g.w * R.g.h * 4), gel = new Float32Array(w * h), solid = new Uint8Array(w * h), kx = R.g.w / w, ky = R.g.h / h; gl.bindFramebuffer(gl.FRAMEBUFFER, R.gel.fb); gl.readPixels(0, 0, w, h, gl.RGBA, gl.FLOAT, f); gl.bindFramebuffer(gl.FRAMEBUFFER, R.g.fb); gl.readPixels(0, 0, R.g.w, R.g.h, gl.RGBA, gl.UNSIGNED_BYTE, c);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * w + x; gel[i] = 6 + Math.log(Math.max(f[i * 4], 1e-4)) / GELK; solid[i] = c[((y * ky | 0) * R.g.w + (x * kx | 0)) * 4 + 3]; } return { w, h, gel, solid }; }, get live() { return live; }, get makeLive() { return makeLive; }, stats, gl, get lush() { return lush; }, get programs() { return Object.fromEntries([P, ...looks.map((l, k) => l && Object.fromEntries(Object.entries(l).map(([n, o]) => [n + (k ? '+' : ''), o])))].filter(Boolean).flatMap(l => Object.entries(l).map(([k, o]) => [k, o.p]))); } }; // programs: for the tests
}
