// A card as a short string for the address bar: only what differs from a plain item, written as letter + number, then squeezed where the browser
// can. The result is letters, digits, - and _ only, so it stands in a URL fragment as it is. Automatic paint travels (it is a few words);
// hand-painted pictures only when the caller hands small copies along.
import { normalize, makeFigure, makeSticker, makeText, FACE_IDS } from '../core/model.js';
import { NAMES, COLOURS } from './words.js';

// field: [letter, what one step is worth] for numbers; no step: a name or colour or yes/no
const FIELDS = { x: ['x', 1e3], y: ['y', 1e3], k: ['k', 100], rot: ['r', 10], al: ['a', 100], who: ['w'], pose: ['p'], pt: ['m', 100], mood: ['o'], turn: ['t', 100], flip: ['f'], mess: ['e', 100], shadow: ['h'], s: ['s'], tint: ['c'], face: ['F'], font: ['n'], weight: ['g', 1], size: ['z', 10], color: ['c'],
  align: ['l'], lh: ['i', 100], ls: ['j', 100], wrap: ['v', 1], caps: ['d'], arc: ['b', 10], box: ['B'], boxColor: ['C'] };
const KINDS = [['fig', makeFigure], ['stk', makeSticker], ['txt', makeText]], HEX = /^#[0-9a-f]{6}$/i;
const nameNo = new Map(NAMES.map((n, i) => [n, i])), colNo = new Map(COLOURS.map((n, i) => [n, i]));
const colour = (c) => { const n = colNo.get(String(c).toLowerCase()); return n === undefined ? String(c).toLowerCase() : n; };
const word = (v, isCol) => (typeof v === 'boolean' ? +v : v == null ? '~' : isCol ? colour(v) : nameNo.has(v) ? nameNo.get(v) : `<${String(v).replace(/[<>]/g, '')}>`);
const PART = /([A-Za-z])(-?\d+|#[0-9a-f]{6}|<[^>]*>|~)/g;
const parts = (s) => Object.fromEntries([...String(s).matchAll(PART)].map((m) => [m[1], m[2]]));
const unword = (v, isCol) => (v === undefined || v === '~' ? null : v[0] === '<' ? v.slice(1, -1) : v[0] === '#' ? v : isCol ? COLOURS[+v] : NAMES[+v]);
const isCol = (f) => f === 'tint' || f === 'color' || f === 'boxColor';

function thin(card, pictures) {
  const faces = FACE_IDS.map((id) => {
    const f = card.faces[id], items = [];
    for (const it of f.items) {
      if (it.t === 'pnt') {
        const al = `a${Math.round(it.al * 100)}`;
        if (it.key && pictures[it.key]) items.push(['4' + al, pictures[it.key]]);
        else if (it.auto) items.push([`3${al}s${Math.round(it.auto.seed) || 0}c${word(it.auto.color, true)}`, it.auto.kind, ...(it.auto.text ? [it.auto.text] : [])]);
        continue;
      }
      const n = KINDS.findIndex((q) => q[0] === it.t); if (n < 0) continue;
      const base = KINDS[n][1](); let s = '' + n;
      for (const k in FIELDS) { if (!(k in base) || it[k] === base[k]) continue; const [c, step] = FIELDS[k]; s += c + (step ? it[k] == null ? '~' : Math.round(it[k] * step) : word(it[k], isCol(k))); }
      if (it.outline) s += `O${colour(it.outline.c)}W${Math.round(it.outline.w * 100)}`;
      if (it.tail) s += `X${Math.round(it.tail.x * 1e3)}Y${Math.round(it.tail.y * 1e3)}`;
      items.push(n === 2 ? [s, it.text] : s);
    }
    return [`b${word(f.bg.id)}s${Math.round(f.bg.seed)}`, f.bg.colors.map(colour).join(), ...items];
  });
  const s = card.size; return [card.name === card.from ? 0 : card.name, s.id === 'custom' ? [s.unit, s.w, s.h, s.fold] : word(s.id), word(card.sound), card.from || 0, ...faces];
}
function fat(d) {
  if (!Array.isArray(d) || d.length < 5 || !Array.isArray(d[4])) return null;
  const [name, s, sound, from, ...faces] = d, out = {}, pictures = [], short = (v) => (typeof v === 'number' ? NAMES[v] : String(v).replace(/[<>]/g, ''));
  FACE_IDS.forEach((id, i) => {
    const f = faces[i]; if (!Array.isArray(f)) return;
    const bg = parts(f[0]);
    out[id] = { bg: { id: unword(bg.b), seed: +bg.s, colors: String(f[1]).split(',').filter(Boolean).map((c) => unword(c, true)) }, items: f.slice(2, 82).map((q) => {
      const code = String(Array.isArray(q) ? q[0] : q), p = parts(code.slice(1)), n = +code[0];
      if (n === 3) return { t: 'pnt', al: +p.a / 100, auto: { kind: String(q[1]).slice(0, 20), seed: +p.s || 0, color: unword(p.c, true) || '#683E22', text: String(q[2] || '').slice(0, 200) } };
      if (n === 4) { pictures.push([id, String(q[1])]); return { t: 'pnt', al: +p.a / 100, key: 'link:' + (pictures.length - 1) }; }
      if (!KINDS[n]) return null;
      const it = KINDS[n][1]();
      for (const k in FIELDS) { const [c, step] = FIELDS[k]; if (!(k in it) || p[c] === undefined) continue; it[k] = step ? (p[c] === '~' ? null : +p[c] / step) : typeof it[k] === 'boolean' ? p[c] === '1' : unword(p[c], isCol(k)); }
      if (p.O !== undefined) it.outline = { c: unword(p.O, true), w: +p.W / 100 };
      if (p.X !== undefined) it.tail = { x: +p.X / 1e3, y: +p.Y / 1e3 };
      if (n === 2) it.text = String(Array.isArray(q) ? q[1] : '');
      return it;
    }) };
  });
  return { card: normalize({ name: name || from || undefined, from: from || undefined, sound: short(sound), size: Array.isArray(s) ? { id: 'custom', unit: s[0], w: s[1], h: s[2], fold: s[3] } : { id: short(s) }, faces: out }), pictures: pictures.map((p) => p[1]) };
}

const b64 = (u8) => { let s = ''; for (let i = 0; i < u8.length; i += 8192) s += String.fromCharCode(...u8.subarray(i, i + 8192)); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
const unb64 = (s) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
async function pour(u8, stream, most = 4e5) {      // most: a link from a stranger must not unfold into something huge
  const parts = [], rd = new Blob([u8]).stream().pipeThrough(stream).getReader(); let n = 0;
  for (;;) { const { done, value } = await rd.read(); if (done) break; n += value.length; if (n > most) { rd.cancel().catch(() => {}); throw new Error('too big'); } parts.push(value); }
  const out = new Uint8Array(n); let at = 0; for (const p of parts) { out.set(p, at); at += p.length; } return out;
}
/** a card -> a Promise of a string for an address ('1...' squeezed, '0...' not). pictures: { [key]: 'data:image/webp;base64,...' }, small copies of
    hand-painted layers to take along; a layer without one is left out. */
export async function pack(card, { pictures = {} } = {}) {
  const u8 = new TextEncoder().encode(JSON.stringify(thin(card, pictures)));
  if (typeof CompressionStream !== 'undefined') { try { return '1' + b64(await pour(u8, new CompressionStream('deflate-raw'), 1e8)); } catch { /* an old browser without deflate-raw */ } }
  return '0' + b64(u8);
}
/** the string back into { card, pictures } (new ids; paint keys 'link:0'... point into pictures), or null when it is not one of ours */
export async function unpackRaw(str) {
  try {
    const s = String(str || '').trim(); if (!/^[01][\w-]+$/.test(s) || s.length > 4e5) return null;
    let u8 = unb64(s.slice(1)); if (s[0] === '1') u8 = await pour(u8, new DecompressionStream('deflate-raw'));
    return fat(JSON.parse(new TextDecoder().decode(u8)));
  } catch { return null; }
}
