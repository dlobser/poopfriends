// node poocards/dev/templates-test.mjs            every ready-made card against the catalog, on a tall, a wide, a square and a few other faces
// node poocards/dev/templates-test.mjs list       every card by occasion, with its words
import assert from 'node:assert/strict';
import { OCCASIONS, CAST, POSES, MOODS, STICKERS, BACKDROP, FONTS, TEXT_BOXES, SOUND } from '../js/core/catalog.js';
import { normalize, faceUnits, FACE_IDS, clone } from '../js/core/model.js';
import { TEMPLATES, fromTemplate, SAYINGS } from '../js/templates/index.js';
import { SOUND_IDS } from '../js/templates/sounds.js';
import { boxOf } from '../js/templates/fit.js';
const bad = [], no = (id, why) => bad.push(id + ': ' + why), AUTOS = ['swirl', 'heart', 'ring', 'border', 'splatter', 'smear', 'star', 'face', 'footprints', 'rainbow', 'words', 'scribble', 'balloon'];
const flat = (s) => s.replace(/[\s\n]+/g, ' ').trim().toLowerCase(), key = (s) => flat(s).replace(/[^a-z0-9 ]/g, '').trim();
const words = (f) => f.items.filter((i) => i.t === 'txt').map((i) => i.text);
if (process.argv[2] === 'list') { for (const o of OCCASIONS) { console.log('\n' + o.name); for (const t of TEMPLATES.filter((x) => x.occasion === o.id)) { const c = t.build().faces; console.log(`  ${t.id} (${t.build().sound}): ${words(c.front).join(' / ').replace(/\n/g, ' ')}  ->  ${words(c.inR).join(' / ').replace(/\n/g, ' ')}`); } } process.exit(); }

const ids = new Set(), lines = new Map(), used = { font: new Map(), pose: new Map(), who: new Map(), bg: new Map(), s: new Map(), auto: new Map() }, use = (k, v) => used[k].set(v, (used[k].get(v) || 0) + 1);
const stock = new Set(['made at poopfriendscom', 'happy birthday', 'congratulations', 'happy new year', 'merry christmas', 'get well soon', 'thank you', 'closer', 'good luck', 'i love you']);      // the plain greetings may come twice
const heard = new Map();
const once = (id, s) => { const k = key(s); if (!k || stock.has(k)) return; if (lines.has(k)) no(id, `says "${flat(s)}", so does ${lines.get(k)}`); lines.set(k, id); };
for (const t of TEMPLATES) {
  if (ids.has(t.id)) no(t.id, 'the id is used twice'); ids.add(t.id);
  if (!OCCASIONS.some((o) => o.id === t.occasion)) no(t.id, 'no such occasion ' + t.occasion);
  if (!t.name || !Array.isArray(t.tags) || !t.tags.length) no(t.id, 'name or tags missing');
  if (!SOUND[t.build().sound] || fromTemplate(t.id).sound !== t.build().sound) no(t.id, 'its sound'); heard.set(t.build().sound, (heard.get(t.build().sound) || 0) + 1);
  const raw = t.build(), before = clone(raw.faces), after = normalize(raw).faces;
  try { assert.deepEqual(clone(after), before); } catch (e) { no(t.id, 'normalize changes it: ' + e.message.split('\n').slice(0, 12).join(' ')); }
  for (const f of FACE_IDS) {
    const F = raw.faces[f]; if (!BACKDROP[F.bg.id]) no(t.id, 'backdrop ' + F.bg.id); else if (F.bg.colors.length > BACKDROP[F.bg.id].colors.length) no(t.id, `${f}: too many colours for ${F.bg.id}`); use('bg', F.bg.id);
    if (F.items.filter((i) => i.t === 'pnt').length > 1) no(t.id, f + ': two paint layers');
    for (const i of F.items) {
      if ('of' in i) no(t.id, 'a bubble without a speaker');
      if (i.t === 'fig') { if (!CAST[i.who] || !POSES.includes(i.pose) || !MOODS.includes(i.mood)) no(t.id, `friend ${i.who} ${i.pose} ${i.mood}`); use('who', i.who); use('pose', i.pose); }
      else if (i.t === 'stk') { if (!STICKERS[i.s]) no(t.id, 'sticker ' + i.s); else if (i.tint && !STICKERS[i.s].tint) no(t.id, i.s + ' takes no colour'); use('s', i.s); }
      else if (i.t === 'txt') { if (!FONTS[i.font]) no(t.id, 'font ' + i.font); else if (!FONTS[i.font].w.includes(i.weight)) no(t.id, `${i.font} has no weight ${i.weight}`); if (!TEXT_BOXES.includes(i.box)) no(t.id, 'box ' + i.box); use('font', i.font); once(t.id, i.text); if (/[‐-―]/.test(i.text)) no(t.id, 'dash in the words'); }
      else { if (!AUTOS.includes(i.auto?.kind)) no(t.id, 'paint ' + i.auto?.kind); use('auto', i.auto?.kind); }
    }
  }
  if (!words(raw.faces.front).length || !words(raw.faces.inR).length) no(t.id, 'no words');
}
// where things are, on faces of every shape
let tight = 0;
for (const t of TEMPLATES) for (const size of ['half-letter', 'half-letter-top', 'square', 'a7', 'a2', 'dl', 'post-4x6']) {
  const c = fromTemplate(t.id, size), { w: W, h: H } = faceUnits(c), at = (f) => `${t.id} on ${size}, ${f}`;
  assert.deepEqual(clone(normalize(c)), clone(c)); assert.equal(c.size.id, size); assert.equal(c.from, t.id);
  for (const f of ['front', 'inR', 'back']) {
    const it = c.faces[f].items, B = it.map((i) => boxOf(i, W, H));
    it.forEach((i, n) => {
      const b = B[n]; if (i.t !== 'txt') return;
      if (b.x0 < W * 0.03 || b.x1 > W * 0.97 || b.y0 < H * 0.02 || b.y1 > H * 0.98) no(at(f), `"${flat(i.text)}" leaves the face: ${[b.x0 / W, b.y0 / H, b.x1 / W, b.y1 / H].map((v) => v.toFixed(2))}`);
      if (f !== 'back' && i.size < 34) no(at(f), `"${flat(i.text)}" is only ${i.size} units`);
      for (let m = n + 1; m < it.length; m++) if (it[m].t === 'txt') { const o = B[m]; if (Math.min(b.x1, o.x1) - Math.max(b.x0, o.x0) > 8 && Math.min(b.y1, o.y1) - Math.max(b.y0, o.y0) > 14) no(at(f), `"${flat(i.text)}" and "${flat(it[m].text)}" overlap`); }
      it.forEach((o, m) => { if (o.t === 'fig') { const q = B[m], dx = Math.min(b.x1, q.x1 - 40) - Math.max(b.x0, q.x0 + 40), dy = Math.min(b.y1, q.y1) - Math.max(b.y0, q.y0); if (dx > 20 && dy > H * 0.05) { tight++; if (process.argv[2] === 'tight') console.log(`  tight: ${at(f)}: "${flat(i.text)}" over ${o.who} ${o.pose} by ${(dy / H).toFixed(2)}`); } } });
    });
    it.forEach((i, n) => { if (i.t === 'fig') { const b = B[n]; if (b.x1 < W * 0.1 || b.x0 > W * 0.9 || b.y1 > H * 1.02 || b.y0 < -H * 0.02) no(at(f), `${i.who} is off the card`); } });
  }
}
for (const o of OCCASIONS) {
  const n = TEMPLATES.filter((t) => t.occasion === o.id).length; if (n < 3) no(o.id, 'only ' + n + ' cards'); if ((SAYINGS[o.id] || []).length < 8) no(o.id, 'too few sayings');
  for (const s of SAYINGS[o.id] || []) { once('sayings ' + o.id, s.front); once('sayings ' + o.id, s.inside); }
}
if (TEMPLATES.length < 60) no('all', 'only ' + TEMPLATES.length); if (used.font.size < 20) no('all', 'only ' + used.font.size + ' fonts'); for (const w of Object.keys(CAST)) if ((used.who.get(w) || 0) < 8) no('all', w + ' is hardly seen');
const a = fromTemplate(TEMPLATES[0].id), b = fromTemplate(TEMPLATES[0].id); assert.notEqual(a.id, b.id); assert.notEqual(a.faces.front.items[0].id, b.faces.front.items[0].id); assert.equal(fromTemplate('nothing').faces.front.items.length, 0);
console.log(`${TEMPLATES.length} cards; ${used.font.size}/30 fonts, ${used.pose.size}/${POSES.length} poses, ${used.bg.size}/${Object.keys(BACKDROP).length} backdrops, ${used.s.size}/${Object.keys(STICKERS).length} stickers, paint on ${[...used.auto.values()].reduce((p, c) => p + c, 0)} faces; ${Object.values(SAYINGS).flat().length} sayings; ${tight} places where words stand over a friend (run with "tight")`);
for (const i of SOUND_IDS) if (!ids.has(i)) no(i, 'has a sound but is no card');
console.log('sounds: ' + [...heard].map((q) => q.join(' ')).join(', '));
console.log('friends: ' + [...used.who].map(([k, v]) => k + ' ' + v).join(', '), '\nposes not used: ' + POSES.filter((p) => !used.pose.has(p)).join(' '), '\nfonts not used: ' + Object.keys(FONTS).filter((p) => !used.font.has(p)).join(', '));
if (bad.length) { console.log(bad.length + ' faults\n' + bad.join('\n')); process.exit(1); }
console.log('templates: all good');
