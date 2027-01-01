// The colours the tables are drawn in, for whatever draws a part of one (js/game/world.js has the same list as INK; the toys in js/shaft/toys/ take theirs from here).
// Hot pink (press, press2) is a flipper and nothing else. Bone white is a way out at the bottom, gold a chute.
export const INK = { press: 0xf0227a, press2: 0xff6fae, rest: 0x8d7f8c, wall: 0xefe3cc, side: 0x5c2666, pin: 0xfffaf0, gold: 0xfabc34, bone: 0xf3ead6, teal: 0x2fb5b2, dark: 0x2a1826, wood: 0xb07a4a,
  lamp: 0xfff0a0, lampOff: 0x6a5a68, cream: 0xf6ebd6, orange: 0xe8663a, green: 0x4f8f3c, slime: 0x9ccf4a, hair: 0x3a2a34, gunk: 0x5f7d4a, blue: 0x5a7fc0, violet: 0x8a5fc0, hot: 0xe23b22, pearl: 0xd6f6ff, tile: 0x86cdb0 };
export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v), lerp = (a, b, u) => a + (b - a) * u;
/** a colour, lighter (k > 1) or darker */
export const shade = (c, k) => (clamp(((c >> 16) & 255) * k, 0, 255) << 16) | (clamp(((c >> 8) & 255) * k, 0, 255) << 8) | clamp((c & 255) * k, 0, 255);
/** how far (x, y) is from the line a to b */
export const segD = (x, y, a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1], u = clamp(((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy || 1), 0, 1); return Math.hypot(x - a[0] - dx * u, y - a[1] - dy * u); };
