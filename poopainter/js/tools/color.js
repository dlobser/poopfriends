// What colour the next bit is. Real paint (and real poo) is never one flat colour: value drifts in
// streaks along the stroke, hue wanders a little warmer and cooler, and every bit has its own grain.
import { clamp, noise1, sat, smooth01 } from './util.js';

const hsv = new Float32Array(3);

export function rgbToHsv(r, g, b, out) {
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn;
  let h = 0;
  if (d > 1e-6) {
    if (mx === r) h = ((g - b) / d + 6) % 6;
    else if (mx === g) h = (b - r) / d + 2;
    else h = (r - g) / d + 4;
  }
  out[0] = h / 6; out[1] = mx > 1e-6 ? d / mx : 0; out[2] = mx;
  return out;
}
export function hsvToRgb(h, s, v, out) {
  h = (h - Math.floor(h)) * 6;
  const i = Math.floor(h), f = h - i, p = v * (1 - s), q = v * (1 - s * f), t = v * (1 - s * (1 - f));
  switch (i) {
    case 0: out[0] = v; out[1] = t; out[2] = p; break;
    case 1: out[0] = q; out[1] = v; out[2] = p; break;
    case 2: out[0] = p; out[1] = v; out[2] = t; break;
    case 3: out[0] = p; out[1] = q; out[2] = v; break;
    case 4: out[0] = t; out[1] = p; out[2] = v; break;
    default: out[0] = v; out[1] = p; out[2] = q;
  }
  return out;
}

/**
 * @param {object} brush  store brush
 * @param {number[]} out  receives sRGB 0..1
 * @param {number} along  how far along the stroke (world units): streaks and the rainbow run with it
 * @param {number} lane   where across the brush, about -2..2: neighbouring lanes get their own streak
 * @param {number} grain  -1..1 per-particle randomness
 * @param {number} amount how strong the variation is (1 = paint, about 0.3 = gas)
 * @param {number} shade  extra value offset, -1..1 (The Classic paints its own creases)
 */
export function pickColor(brush, out, along, lane, grain, amount = 1, shade = 0) {
  const c = brush.color;
  let r = c[0], g = c[1], b = c[2];
  if (brush.colorMode === 'rainbow') {
    rgbToHsv(r, g, b, hsv);
    // a grey or very dark base would give a grey rainbow, which is nobody's idea of a rainbow
    hsvToRgb(hsv[0] + along / 1150 + lane * 0.018, Math.max(0.62, hsv[1]), Math.max(0.82, hsv[2]), out);
    r = out[0]; g = out[1]; b = out[2];
  } else if (brush.colorMode === 'mix' && brush.color2) {
    const n = noise1(along / 95 + lane * 1.5 + 11) * 0.85 + noise1(along / 24 + lane * 2.6) * 0.2 + grain * 0.06;
    const t = smooth01(0.5 + n * 1.35), c2 = brush.color2;
    // mixing squares is close enough to linear light: no muddy middle
    r = Math.sqrt(r * r * (1 - t) + c2[0] * c2[0] * t);
    g = Math.sqrt(g * g * (1 - t) + c2[1] * c2[1] * t);
    b = Math.sqrt(b * b * (1 - t) + c2[2] * c2[2] * t);
  }
  const v = (noise1(along / 64 + lane * 3.1 + 40) * 0.11 + noise1(along / 9 + lane * 7.7) * 0.05 + grain * 0.075) * amount;
  const h = noise1(along / 130 + lane * 1.3 + 90) * 0.055 * amount + grain * 0.018 * amount;
  const k = 1 + v + shade, lift = v * 0.03;
  out[0] = sat(r * (k + h * 0.7) + lift);
  out[1] = sat(g * k + lift);
  out[2] = sat(b * (k - h) + lift);
  return out;
}

/** corn: golden, from pale to roasted */
export function cornColor(out, rnd) {
  out[0] = clamp(0.93 + rnd * 0.07, 0, 1);
  out[1] = clamp(0.69 + rnd * 0.13, 0, 1);
  out[2] = clamp(0.17 + rnd * 0.12, 0, 1);
  return out;
}
/** seeds: mostly dark husks, some pale peanut bits */
export function seedColor(out, rnd) {
  if (rnd > 0.55) { out[0] = 0.72; out[1] = 0.56; out[2] = 0.34; } else {
    out[0] = 0.17 + rnd * 0.05; out[1] = 0.11 + rnd * 0.04; out[2] = 0.06;
  }
  return out;
}

const SICK = [0.63, 0.7, 0.24];
/** what the gas coming off paint of this colour looks like */
export function gasTint(color, out) {
  const t = 0.58;
  for (let i = 0; i < 3; i++) out[i] = sat(color[i] * (1 - t) + SICK[i] * t + 0.05);
  return out;
}
