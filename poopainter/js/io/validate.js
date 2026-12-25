// A painting file can come from anybody. Everything io itself puts into the app from one is rebuilt here
// from checked values; what belongs to a module (sim, layers, gas, props) is only checked for shape and is
// handed to that module's own importer.
import { WORLD_AREA } from '../core/consts.js';
import { ENVS, SURFACES, DIETS, ANIMALS } from '../core/catalog.js';
import { defaultState } from '../core/store.js';
import { PoopFileError } from './errors.js';

export const STATE_VERSION = 1;
const MAX_SIDE = 4096, MAX_PIXELS = 6e6;

const isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v) && !ArrayBuffer.isView(v) && !(v instanceof ArrayBuffer);
const num = (v, lo, hi, dflt) => (typeof v === 'number' && Number.isFinite(v) ? Math.max(lo, Math.min(hi, v)) : dflt);
const rgb = (v, dflt) => (Array.isArray(v) && v.length === 3 ? v.map((c, i) => num(c, 0, 1, dflt[i])) : [...dflt]);
const oneOf = (v, list, dflt) => (list.includes(v) ? v : dflt);

export function cleanDoc(d, maxSide = MAX_SIDE) {
  const bad = (m) => new PoopFileError('corrupt', m);
  if (!isObj(d)) throw bad('no document');
  const { w, h, pw, ph } = d;
  if (![w, h].every((v) => typeof v === 'number' && Number.isFinite(v) && v > 0)) throw bad('bad sheet size');
  if (Math.abs((w * h) / WORLD_AREA - 1) > 0.05 || w / h < 0.28 || w / h > 3.6) throw bad('odd sheet shape');
  if (![pw, ph].every((v) => Number.isInteger(v) && v >= 64)) throw bad('bad picture size');
  if (pw > Math.min(MAX_SIDE, maxSide) || ph > Math.min(MAX_SIDE, maxSide) || pw * ph > MAX_PIXELS) {
    throw new PoopFileError('too-big', `${pw} x ${ph}`);
  }
  if (Math.abs(pw / w / (ph / h) - 1) > 0.02) throw bad('picture and sheet differ in shape');
  const k = pw / w;
  return { w, h, pw, ph, aspect: w / h, pxPerUnit: Math.abs(num(d.pxPerUnit, 0, 100, k) / k - 1) < 0.01 ? d.pxPerUnit || k : k };
}

export function cleanEnv(e) {
  if (!isObj(e)) return { ...ENVS.wall };
  // names and blurbs always come from the catalog: no text from a file ever reaches the page
  const base = Object.hasOwn(ENVS, String(e.id)) ? ENVS[e.id] : ENVS.wall;
  const g = Array.isArray(e.gravity) ? e.gravity : base.gravity;
  return {
    ...base,
    gravity: [num(g[0], -5000, 5000, base.gravity[0]), num(g[1], -5000, 5000, base.gravity[1])],
    grip: num(e.grip, 0, 2, base.grip),
    nbodyG: num(e.nbodyG, 0, 10, base.nbodyG),
    bounds: oneOf(e.bounds, ['open', 'box', 'wrap'], base.bounds),
    autoDry: typeof e.autoDry === 'boolean' ? e.autoDry : base.autoDry,
    dryTime: num(e.dryTime, 0.05, 3600, base.dryTime),
    timeScale: num(e.timeScale, 0, 4, base.timeScale),
  };
}

export function cleanBrush(b) {
  const d = defaultState().brush;
  if (!isObj(b)) return d;
  const m = typeof b.preset === 'string' ? b.preset.split(':') : [];
  const known = (m[0] === 'diet' && DIETS.some((x) => x.id === m[1])) || (m[0] === 'animal' && ANIMALS.some((x) => x.id === m[1]));
  return {
    color: rgb(b.color, d.color),
    colorMode: oneOf(b.colorMode, ['solid', 'rainbow', 'mix'], d.colorMode),
    color2: rgb(b.color2, d.color2),
    consistency: Math.round(num(b.consistency, 1, 7, d.consistency)),
    size: num(b.size, 0, 1, d.size),
    flow: num(b.flow, 0, 1, d.flow),
    corn: num(b.corn, 0, 1, d.corn),
    glow: b.glow === true, sparkle: b.sparkle === true, steam: b.steam === true,
    symmetry: Math.round(num(b.symmetry, 1, 12, 1)),
    preset: known ? `${m[0]}:${m[1]}` : null,
  };
}

/** Check and rebuild a decoded state. Throws PoopFileError when it cannot be a painting. */
export function cleanState(s, maxSide) {
  if (!isObj(s)) throw new PoopFileError('corrupt', 'no state');
  if (typeof s.v !== 'number' || !(s.v >= 1)) throw new PoopFileError('corrupt', 'no state version');
  if (s.v > STATE_VERSION) throw new PoopFileError('version', `state version ${s.v}`);
  const doc = cleanDoc(s.doc, maxSide);
  const gas = isObj(s.gas) ? s.gas : null;
  const gasOk = gas && Number.isInteger(gas.w) && Number.isInteger(gas.h) && gas.w > 0 && gas.h > 0
    && gas.w <= MAX_SIDE && gas.h <= MAX_SIDE && ArrayBuffer.isView(gas.data) && gas.data.length === gas.w * gas.h * 4;
  if (gas && !gasOk) throw new PoopFileError('corrupt', 'gas has the wrong size');
  return {
    doc,
    env: cleanEnv(s.env),
    brush: cleanBrush(s.brush),
    surface: typeof s.surface === 'string' && (Object.hasOwn(SURFACES, s.surface) || s.surface === 'color' || s.surface === 'image') ? s.surface : 'tile',
    surfaceColor: rgb(s.surfaceColor, defaultState().surfaceColor),
    surfaceImage: s.surfaceImage instanceof Uint8Array && s.surfaceImage.length ? s.surfaceImage : null,
    time: num(s.time, 0, 1e8, 0),
    sim: isObj(s.sim) ? s.sim : null,
    layers: isObj(s.layers) ? s.layers : null,
    gas,
    life: isObj(s.life) ? s.life : null,
    smell: s.smell instanceof Float32Array ? s.smell : null,
  };
}
