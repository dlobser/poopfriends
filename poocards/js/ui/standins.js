// Stand-ins for the modules other people build, so that the page can be worked on (and still opens) without them. Plain labelled shapes with
// the right anchors and sizes. ?standins forces them. Nothing here is meant to be pretty.
import { CAST, STICKERS, BACKDROP, poseName, FONTS } from '../core/catalog.js';
import { face as faceOf, unit, bgColors, normalize, clone, uid, resize, makeFigure, makeText, makeSticker, faceInches } from '../core/model.js';
const cv = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; };
const SKIN = { rabbit: '#F3B3BC', wombat: '#C98F5C', penguin: '#5b6b8c', goose: '#F6EBD6', cow: '#e9e2da', hippo: '#BC97CC', bird: '#9aa6b4', elephant: '#9fb2c4', kengo: '#96603C' };

export function createStudio() {
  const box = (sp) => { const h = 171 * CAST[sp.who].size; return { w: h * 0.62, h, ax: h * 0.31, ay: h }; };
  const stickerBox = (s) => { const h = STICKERS[s].size; return { w: h * 1.05, h, ax: h * 0.525, ay: STICKERS[s].anchor === 'foot' ? h : h / 2 }; };
  const cache = new Map(), once = (k, f) => { if (!cache.has(k)) cache.set(k, f()); return cache.get(k); };
  function figure(sp, ppu) {
    ppu = Math.max(0.5, Math.round(ppu * 2) / 2);
    return once(['f', sp.who, sp.pose, sp.mood, sp.flip, ppu].join(), () => {
      const b = box(sp), c = cv(b.w * ppu, b.h * ppu), g = c.getContext('2d'), W = c.width, H = c.height; g.fillStyle = SKIN[sp.who];
      g.beginPath(); g.ellipse(W / 2, H * 0.28, W * 0.36, H * 0.25, 0, 0, 7); g.fill(); g.beginPath(); g.ellipse(W / 2, H * 0.7, W * 0.33, H * 0.28, 0, 0, 7); g.fill();
      g.save(); g.translate(W / 2, H * 0.6); g.rotate(sp.pose.length * 0.5); g.fillRect(-W * 0.48, -H * 0.035, W * 0.96, H * 0.07); g.restore();
      g.fillStyle = '#432536'; for (const x of [-0.11, 0.13]) { g.beginPath(); g.arc(W * (0.5 + (sp.flip ? -x : x)), H * 0.25, W * 0.04, 0, 7); g.fill(); }
      g.textAlign = 'center'; g.font = `700 ${H * 0.07}px sans-serif`; g.fillText(CAST[sp.who].name, W / 2, H * 0.72); g.fillText(poseName(sp.pose), W / 2, H * 0.81);
      return { img: c, ax: b.ax * ppu, ay: b.ay * ppu, ppu };
    });
  }
  const sticker = (s, tint, ppu) => STICKERS[s] && !s.startsWith('cut.') ? once(['s', s, tint, Math.round(ppu * 2)].join(), () => {
    const b = stickerBox(s), c = cv(b.w * ppu, b.h * ppu), g = c.getContext('2d'); g.fillStyle = tint || '#96603C'; g.beginPath(); g.ellipse(c.width / 2, c.height / 2, c.width * 0.48, c.height * 0.48, 0, 0, 7); g.fill();
    g.fillStyle = '#fff'; g.textAlign = 'center'; g.font = `700 ${c.height * 0.2}px sans-serif`; g.fillText(STICKERS[s].name, c.width / 2, c.height * 0.56, c.width * 0.9); return { img: c, ax: b.ax * ppu, ay: b.ay * ppu, ppu }; }) : null;
  const scene = (id, w, h) => once(['b', id, w, h].join(), () => { const c = cv(w, h), g = c.getContext('2d'); g.fillStyle = '#73397A'; g.fillRect(0, 0, w, h); g.fillStyle = '#6CC08C'; g.fillRect(0, h * 0.7, w, h); g.fillStyle = '#fff'; g.textAlign = 'center'; g.font = `${w * 0.09}px sans-serif`; g.fillText(BACKDROP[id].name, w / 2, h / 3); return c; });
  return { ready: Promise.resolve(), ok: true, standin: true, figure: async (s, p) => figure(s, p), figureNow: figure, sticker: async (...a) => sticker(...a), stickerNow: sticker, scene: async (...a) => scene(...a), sceneNow: scene, poseTime: () => 0.6, box, stickerBox };
}

export const fontStack = (n) => `"${n}", ${FONTS[n]?.fallback || 'sans-serif'}`;
export const loadFont = async () => {};
export function createPicture({ studio, images, paint }) {
  const g0 = cv(1, 1).getContext('2d');
  function lines(it, U) {
    g0.font = `${it.weight} ${it.size * U}px ${fontStack(it.font)}`; const out = [], wrap = it.wrap * U;
    for (const p of (it.caps ? it.text.toUpperCase() : it.text).split('\n')) { let l = ''; for (const w of p.split(' ')) { const t = l ? l + ' ' + w : w; if (wrap && l && g0.measureText(t).width > wrap) { out.push(l); l = w; } else l = t; } out.push(l); }
    return { out, w: Math.max(it.size * U * 0.4, ...out.map((l) => g0.measureText(l).width)), h: out.length * it.size * U * it.lh, font: g0.font };
  }
  function bounds(card, f, it, { w, h }) {
    const U = unit(w, h), x = it.x * w, y = it.y * h; if (it.t === 'pnt') return null;
    if (it.t === 'txt') { const m = lines(it, U), p = it.box === 'none' ? 0 : it.size * U * 0.8; return { cx: x, cy: y, w: m.w + p, h: m.h + p, rot: it.rot }; }
    const b = it.t === 'fig' ? studio.box(it) : studio.stickerBox(it.s), k = it.k * U, r = it.rot * Math.PI / 180, dx = (b.w / 2 - b.ax) * k, dy = (b.h / 2 - b.ay) * k;
    return { cx: x + dx * Math.cos(r) - dy * Math.sin(r), cy: y + dx * Math.sin(r) + dy * Math.cos(r), w: b.w * k, h: b.h * k, rot: it.rot };
  }
  function back(g, bg, w, h) { const c = bgColors(bg); if (bg.id.startsWith('scene.')) { g.drawImage(studio.sceneNow(bg.id, Math.round(w), Math.round(h)), 0, 0); return; } g.fillStyle = c[0] || '#fff'; g.fillRect(0, 0, w, h); if (c[1]) { g.fillStyle = c[1]; for (let i = 0; i < 12; i++) { g.beginPath(); g.arc(((i * 0.37 + bg.seed * 0.13) % 1) * w, ((i * 0.61) % 1) * h, w * 0.05, 0, 7); g.fill(); } } }
  function draw(g, card, f, { w, h, guides, hide = [], bare }) {
    const U = unit(w, h), fc = faceOf(card, f); g.clearRect(0, 0, w, h); if (!bare) back(g, fc.bg, w, h);
    for (const it of fc.items) {
      if (hide.includes(it.id)) continue; g.save(); g.globalAlpha = it.al;
      if (it.t === 'pnt') { const im = it.key && images.now(it.key); if (im) g.drawImage(im, 0, 0, w, h); }
      else {
        g.translate(it.x * w, it.y * h); g.rotate(it.rot * Math.PI / 180);
        if (it.t === 'txt') { const m = lines(it, U); if (it.box !== 'none') { g.fillStyle = it.boxColor; g.fillRect(-m.w / 2 - 12, -m.h / 2 - 8, m.w + 24, m.h + 16); } g.fillStyle = it.color; g.font = m.font; g.textAlign = 'center'; g.textBaseline = 'middle'; m.out.forEach((l, i) => g.fillText(l, 0, -m.h / 2 + (i + 0.5) * it.size * U * it.lh)); }
        else { const s = it.t === 'fig' ? studio.figureNow(it, it.k * U) : it.s.startsWith('cut.') ? cutSp(it) : studio.stickerNow(it.s, it.tint, it.k * U); if (s) { const k = it.k * U / s.ppu; g.drawImage(s.img, -s.ax * k, -s.ay * k, s.img.width * k, s.img.height * k); } }
      }
      g.restore();
    }
    if (guides?.safe) { const m = guides.safe * w / faceInches(card).w; g.setLineDash([6, 6]); g.strokeStyle = '#43253666'; g.strokeRect(m, m, w - 2 * m, h - 2 * m); g.setLineDash([]); }
    return { pending: 0 };
  }
  const cut = (s, tint, px) => { const c = cv(px, px), g = c.getContext('2d'); g.fillStyle = tint || '#F0307F'; g.fillRect(px * 0.1, px * 0.1, px * 0.8, px * 0.8); g.fillStyle = '#fff'; g.textAlign = 'center'; g.font = `${px * 0.16}px sans-serif`; g.fillText(STICKERS[s].name, px / 2, px / 2, px * 0.78); return c; };
  const cutSp = (it) => ({ img: cut(it.s, it.tint, 200), ax: 100, ay: 100, ppu: 200 / STICKERS[it.s].size });
  return {
    draw, bounds, cut, ready: async () => {}, async render(card, f, w, h, o = {}) { const c = cv(w, h); draw(c.getContext('2d'), card, f, { w: c.width, h: c.height, ...o }); return c; }, swatch(bg, w, h) { const c = cv(w, h); back(c.getContext('2d'), bg, w, h); return c; },
    hit(card, f, px, py, o) { return [...faceOf(card, f).items].reverse().find((it) => { const b = bounds(card, f, it, o); if (!b) return false; const r = -b.rot * Math.PI / 180, x = px - b.cx, y = py - b.cy; return Math.abs(x * Math.cos(r) - y * Math.sin(r)) < b.w / 2 && Math.abs(x * Math.sin(r) + y * Math.cos(r)) < b.h / 2; }) || null; },
  };
}
export const createPaint = () => ({ ok: true, standin: true, AUTOS: [{ id: 'pile', name: 'A swirl pile', needsText: false, hint: '' }, { id: 'words', name: 'Words', needsText: true, hint: 'Say it in poo' }], auto: async (a, { w, h }) => { const c = cv(w, h), g = c.getContext('2d'); g.fillStyle = a.color || '#683E22'; g.beginPath(); g.arc(w / 2, h / 2, Math.min(w, h) * 0.3, 0, 7); g.fill(); return c; }, edit: async () => { alert('Poo paint is not built yet.'); return null; } });
export const createPrint = () => ({ standin: true, open(card, host) { host.hidden = false; host.innerHTML = '<div class="pf-slab" style="margin:auto">Printing is not built yet.<br><br><button type="button" class="pf-btn">Close</button></div>'; host.querySelector('button').onclick = () => { host.hidden = true; host.textContent = ''; }; } });

const T = [['birthday', 'Happy birthday', 'Have a good one.', 'burst', 'cheer', 'rabbit'], ['birthday', 'Another year', 'Older and browner.', 'stripes', 'dance1', 'elephant'], ['thanks', 'Thank you', 'You are the best.', 'dots', 'hug', 'penguin'], ['love', 'I love you', 'Even your farts.', 'hearts', 'love', 'hippo'], ['sorry', 'Sorry', 'It was me.', 'tiles', 'cry', 'goose']];
export const TEMPLATES = T.map(([occasion, name, inside, bg, pose, who], i) => ({ id: 'stand-' + i, name, occasion, tags: [], build: () => ({ name, faces: {
  front: { bg: { id: bg, colors: [], seed: 1 }, items: [makeFigure({ who, pose, y: 0.88 }), makeSticker({ s: 'pile.1', x: 0.2, y: 0.9 }), makeText({ text: name, wrap: 800 })] }, inR: { bg: { id: 'none', colors: [], seed: 1 }, items: [makeText({ text: inside, y: 0.5, wrap: 800 })] } } }) }));
export const SAYINGS = { birthday: [{ front: 'Happy birthday', inside: 'Older and browner.' }] };
export function fromTemplate(id, size) { const t = TEMPLATES.find((x) => x.id === id) || TEMPLATES[0], c = normalize({ ...t.build(), id: uid('c'), from: t.id }); return resize(c, size); }
export function createIO() {
  const pics = new Map(), cards = new Map(); let last = null;
  return { standin: true, images: { async put(c) { const k = uid('p'); pics.set(k, c); return k; }, get: async (k) => pics.get(k) || null, now: (k) => pics.get(k) || null, async remove(k) { pics.delete(k); } },
    cards: { list: async () => [...cards.values()].map(({ card, thumb }) => ({ id: card.id, name: card.name, changed: card.changed, thumb })), load: async (id) => cards.get(id)?.card || null, async save(card, thumb) { cards.set(card.id, { card: clone(card), thumb }); try { localStorage.setItem('poocards.standin', JSON.stringify(card)); } catch { /* full */ } }, async remove(id) { cards.delete(id); }, last: () => last, setLast(id) { last = id; } },
    file: { save: async (c) => new Blob([JSON.stringify(c)], { type: 'application/json' }), open: async (f) => normalize(JSON.parse(await f.text())) }, link: { pack: (c) => encodeURIComponent(JSON.stringify(c)), unpack: (s) => { try { return normalize(JSON.parse(decodeURIComponent(s))); } catch { return null; } } } };
}
export function createHistory(limit = 50) { let l = [], i = -1; return { push(c) { l = l.slice(0, i + 1); l.push(clone(c)); if (l.length > limit) l.shift(); i = l.length - 1; }, undo: () => (i > 0 ? clone(l[--i]) : null), redo: () => (i < l.length - 1 ? clone(l[++i]) : null), get canUndo() { return i > 0; }, get canRedo() { return i < l.length - 1; }, clear() { l = []; i = -1; } }; }
