// What is in each drawer. A drawer is rebuilt when another thing is chosen or another tab is opened; between those its rows only read the
// card again. Pictures come from the modules a few at a time (dom.js createPump).
import { CAST, CAST_IDS, POSE_GROUPS, poseName, MOODS, STICKERS, STICKER_GROUPS, FACES, BACKDROPS, BACKDROP, FONT_GROUPS, FONTS, TEXT_BOXES, SIZES, OCCASIONS, PALETTE, POO_COLORS, SOUNDS, MM, inches } from '../core/catalog.js';
import { makeFigure, makeSticker, makeText, makePaint, makePic, ownPics, PIC_SIZE, faceUnits, faceList, aspect, bgColors, paintOf, clone, resize, FACE_IDS } from '../core/model.js';
import { el, icon, canvas, fitSprite, dpr, clamp, keep } from './dom.js';
import { fontStack, loadFont, nearestWeight } from './fonts.js';

export const TITLES = { friends: 'Friends', things: 'Poop and things', ground: 'Background', paint: 'Poo paint', words: 'Words', size: 'Size', share: 'Share', menu: 'Card' };
export const DRAWER_OF = { fig: 'friends', stk: 'things', pic: 'things', txt: 'words' };
const TABS = { friends: [['who', 'Who'], ['pose', 'Pose'], ['look', 'Look']], things: STICKER_GROUPS.map((g) => [g.id, g.name]).concat([['mine', 'Mine'], ['look', 'Change']]), words: [['say', 'Words'], ['font', 'Font'], ['look', 'Colour'], ['shape', 'Shape']] };
const BOX_NAMES = { none: 'None', say: 'Speech', think: 'Thought', shout: 'Shout', plate: 'Plate', ribbon: 'Ribbon', burst: 'Burst', strip: 'Strip' }, WEIGHTS = { 400: 'Plain', 600: 'Firm', 700: 'Bold', 800: 'Heavy', 900: 'Black' };
const rnd = () => 1 + Math.floor(Math.random() * 99999);

export function createDrawers({ store, io, ask, studio, picture, paint, viewer, templates, stage, C, pumpOf, tabs, again, say, acts, wide }) {
  const ch = store.change, on = (f, live) => ch((c, i) => { if (i) f(i, c); }, live), items = () => store.items;
  const tileCanvas = (w, h) => { const s = dpr(), c = canvas(w * s, h * s); c.style.aspectRatio = w + '/' + h; return c; };
  const tile = (name, w, h, act, words) => { const cv = tileCanvas(w, h), b = el('button.tile', { title: name, 'aria-label': name, onclick: act }, cv, words && el('span', {}, words)); return [b, cv]; };
  let adding = false; function put(it) { ch((c) => c.faces[store.face].items.push(it)); adding = true; store.select(it.id); adding = false; return it; }      // adding: the grid of stickers stays where it is, for the next one
  const shape = () => ({ a: aspect(store.card), ...faceUnits(store.card) });

  /* ------------------------------------------------------------ friends */
  function spot(n) { return [0.5, 0.26, 0.74, 0.38, 0.62, 0.16, 0.84][n % 7]; }
  function addFriend(who) { const f = shape(), n = items().filter((i) => i.t === 'fig').length; tabs.friends = 'pose'; put(makeFigure({ who, x: spot(n), y: 0.9, k: clamp(Math.min(f.h * 0.5, 560) / (171 * CAST[who].size), 1, 6), flip: n % 7 === 2 || n % 7 === 4, turn: 0.6 })); }
  const figPic = (b, cv, spec) => { const px = cv.height / 190; pumpOf().add(b, async () => { const s = await studio.figure(spec, px); if (s) { fitSprite(cv, s, studio.box?.(spec)); b.classList.add('done'); } }); };
  function whoRow(it) {
    const g = el('div.tiles.who');
    for (const id of CAST_IDS) { const [b, cv] = tile(CAST[id].name, 84, 92, () => (it ? (on((i) => { i.who = id; }), again()) : addFriend(id)), CAST[id].name); if (it?.who === id) b.classList.add('on'); figPic(b, cv, { who: id, pose: 'idle', pt: null, mood: 'happy', turn: 0.8, flip: false, mess: 0 }); g.append(b); }
    return g;
  }
  function friends(box) {
    const it = store.item?.t === 'fig' ? store.item : null, tab = it ? tabs.friends || 'pose' : 'who';
    if (tab === 'who') { box.append(el('p.hint', {}, it ? 'Swap ' + CAST[it.who].name + ' for:' : 'Who is on the card? Tap a friend to put them on.'), whoRow(it)); if (it) box.append(el('div.pf-row.foot', {}, el('button.pf-btn.sm.mint', { onclick: () => store.select(null) }, icon('plus'), 'Another friend'))); }
    if (tab === 'pose') for (const gr of POSE_GROUPS) {
      const g = el('div.tiles.poses');
      for (const p of gr.poses) { const [b, cv] = tile(poseName(p), 76, 84, () => { on((i) => { i.pose = p; i.pt = null; }); C.refresh(); }, poseName(p)); b.dataset.pose = p; C.watch(() => b.classList.toggle('on', store.item.pose === p)); figPic(b, cv, { who: it.who, pose: p, pt: null, mood: 'happy', turn: 0.6, flip: false, mess: 0 }); g.append(b); }
      box.append(el('h3', {}, gr.name), g);
    }
    if (tab === 'look') {
      box.append(C.slider('Moment', { min: 0, max: 3, step: 0.05, get: () => store.item.pt ?? studio.poseTime(store.item.pose), set: (v) => on((i) => { i.pt = v; }, true), done: store.commit, col: 'yel' }),
        C.slider('Turned', { min: -1, max: 1, step: 0.1, get: () => store.item.turn, set: (v) => on((i) => { i.turn = v; }, true), done: store.commit, col: 'yel' }),
        C.seg('Faces', [[true, 'Left'], [false, 'Right']], { get: () => store.item.flip, set: (v) => on((i) => { i.flip = v; }) }),
        el('div.colors', {}, el('span.pf-label', {}, 'Mood'), chips(MOODS.map((m) => [m, m[0].toUpperCase() + m.slice(1)]), () => store.item.mood, (v) => on((i) => { i.mood = v; }))),
        C.slider('Mucky', { min: 0, max: 1, step: 0.1, get: () => store.item.mess, set: (v) => on((i) => { i.mess = v; }, true), done: store.commit, col: 'tan' }),
        C.toggle('Shadow under the feet', { get: () => store.item.shadow, set: (v) => on((i) => { i.shadow = v; }) }), common());
    }
  }
  const chips = (opts, get, set) => { const bs = opts.map(([v, w]) => el('button.pf-btn.sm', { onclick: () => { set(v); C.refresh(); } }, w)); C.watch(() => bs.forEach((b, i) => { const is = opts[i][0] === get(); b.classList.toggle('yel', is); b.setAttribute('aria-pressed', String(is)); })); return el('div.pf-row.wrap.chips', {}, bs); };
  /** the same three for anything: also the way to do it without a mouse or two fingers */
  function common() {
    const it = store.item, big = it.t === 'txt' ? null : C.slider('Size', { min: -1.6, max: 2.8, step: 0.02, get: () => Math.log(store.item.k), set: (v) => on((i) => { i.k = Math.exp(v); }, true), done: store.commit });
    return el('div', {}, big, C.slider('Lean', { min: -180, max: 180, step: 1, get: () => store.item.rot, set: (v) => on((i) => { i.rot = Math.abs(v) < 3 ? 0 : v; }, true), done: store.commit }), C.slider('Solid', { min: 0.1, max: 1, step: 0.02, get: () => store.item.al, set: (v) => on((i) => { i.al = v; }, true), done: store.commit }));
  }

  /* ------------------------------------------------------------ poop and things */
  function addThing(s) {
    const d = STICKERS[s], f = shape(), n = items().filter((i) => i.t === 'stk').length, cut = s.startsWith('cut.'), foot = d.anchor === 'foot', high = clamp(d.size * (cut ? 1.2 : 3), 120, Math.min(420, f.h * 0.6));
    put(makeSticker({ s, x: 0.5 + ((n * 0.17) % 0.5) - (n % 2 ? 0.25 : 0), y: foot ? 0.86 : 0.42 + ((n * 0.11) % 0.2), k: high / d.size }));
  }
  function things(box) {
    const it = ['stk', 'pic'].includes(store.item?.t) ? store.item : null, tab = tabs.things === 'look' && !it ? 'poop' : tabs.things || 'poop'; faceBar = null;
    if (tab === 'mine') { mine(box); return; }
    if (tab === 'look' && it.t === 'pic') { box.append(el('p.hint', {}, it.name), el('p.hint', {}, STAYS), common()); return; }
    if (tab === 'look') { const d = STICKERS[it.s]; box.append(el('p.hint', {}, d.name)); if (d.face != null) box.append(el('h3', {}, 'Its face'), faceTiles(it, 'div.tiles.faces')); if (d.tint) box.append(C.colors('Colour', { get: () => store.item.tint, set: (v, live) => on((i) => { i.tint = v; }, live), done: store.commit, none: 'Its own colour', list: d.group === 'poop' ? [...POO_COLORS, ...PALETTE] : [...PALETTE, ...POO_COLORS] })); box.append(common()); return; }
    if (tab === 'poop') { faceBar = el('div.facebar'); box.append(faceBar); fillFaces(); }
    const g = el('div.tiles.stks');
    for (const d of STICKER_GROUPS.find((x) => x.id === tab).items) {
      const [b, cv] = tile(d.name, 76, 76, () => addThing(d.s), d.name); b.dataset.s = d.s; g.append(b);
      pumpOf().add(b, async () => { if (d.s.startsWith('cut.')) { const c = picture.cut(d.s, null, cv.width); if (c) { const k = Math.min(cv.width / c.width, cv.height / c.height) * 0.94; cv.getContext('2d').drawImage(c, (cv.width - c.width * k) / 2, (cv.height - c.height * k) / 2, c.width * k, c.height * k); } } else { const bx = studio.stickerBox?.(d.s), s = await studio.sticker(d.s, null, cv.height / (bx?.h || d.size)); if (s) fitSprite(cv, s, bx, 0.08); } b.classList.add('done'); });
    }
    box.append(g, tab === 'poop' ? '' : el('div.pf-row.foot', {}, el('button.pf-btn.sm.sky', { onclick: importPic }, icon('image'), 'Import a PNG')));
  }
  /** the faces this poop can pull, close up */
  function faceTiles(it, kind) {
    const d = STICKERS[it.s], g = el(kind), b = studio.faceBox?.(it.s), own = (d.face === '' ? [{ id: null, name: 'Its own' }] : []).concat(FACES);
    for (const f of own) {
      const [t, cv] = tile(f.name, 58, 58, () => { on((i) => { if (i.t === 'stk') i.face = f.id; }); C.refresh(); mark(); }, f.name); t.dataset.face = f.id || 'own'; t._f = f.id; g.append(t);
      pumpOf().add(t, async () => { const s = await studio.sticker(it.s, it.tint, cv.height / (b?.h || d.size), f.id); if (s) fitSprite(cv, s, b, 0); t.classList.add('done'); });
    }
    const mark = () => { const i = store.item, now = i?.t === 'stk' ? i.face ?? (STICKERS[i.s].face || null) : 0; for (const t of g.children) { t.classList.toggle('on', t._f === now); t.setAttribute('aria-pressed', String(t._f === now)); } }; mark(); C.watch(mark); return g;
  }
  /** over the poops, always in sight: the face of the one just put on (or chosen) */
  let faceBar = null;
  function fillFaces() {
    if (!faceBar) return; const it = store.item?.t === 'stk' && STICKERS[store.item.s].face != null ? store.item : null; faceBar.textContent = ''; faceBar.classList.toggle('full', !!it);
    faceBar.append(...(it ? [el('b', {}, 'Its face'), faceTiles(it, 'div.facerow')] : [el('p.hint', {}, 'Tap a poop to put it on, then choose its face.')]));
  }

  /* ------------------------------------------------------------ pictures of the maker's own */
  const STAYS = 'Your own pictures stay on this device. A card with one can be printed, or saved as a picture or a video, but it cannot be sent as a link.';
  function addPic(r) { const f = shape(), n = items().filter((i) => i.t === 'pic').length, high = Math.min(f.h * 0.6, 520); put(makePic({ key: r.key, name: r.name, w: r.w, h: r.h, x: 0.5 + [0, -0.14, 0.14, 0.07, -0.07][n % 5], y: 0.48 + [0, 0.08, -0.08, 0.12, -0.12][n % 5], k: high / PIC_SIZE })); }
  async function importPic() {
    if (!io?.own) { say('This browser cannot keep pictures.'); return; }
    if (!(await ask([el('b', {}, 'Import a picture of your own'), 'It stays on this device. Nothing is uploaded.', 'You can print a card that has it, or save it as a picture or a video.', el('b.warn', {}, 'You cannot share that card with a link.')], 'Choose a picture', 'Not now'))) return;
    const f = el('input', { type: 'file', accept: 'image/png,image/jpeg,image/webp,.png,.jpg,.jpeg,.webp', multiple: true, hidden: true, onchange: () => { takeIn([...f.files]); f.remove(); }, oncancel: () => f.remove() }); f.className = 'ownfile'; document.body.append(f); f.click();
  }
  async function takeIn(files) {
    const id = store.card.id; let n = 0; say('Getting it ready...', 15000);
    for (const f of files.slice(0, 12)) try { const r = await io.own.add(f); if (store.card?.id !== id) return; tabs.things = 'mine'; addPic(r); n++; } catch (e) { console.log('Card Shop: own picture', e); say(e.message || 'That picture would not come in.', 5000); }
    if (n) { say(n > 1 ? 'They are on the card, and kept under "Mine".' : 'It is on the card, and kept under "Mine".', 3500); again(); }
  }
  function mine(box) {
    const g = el('div.tiles.stks.minePics'), none = el('p.hint', { hidden: true }, 'Nothing here yet.'); box.append(el('button.pf-btn.pink', { onclick: importPic }, icon('image'), 'Import a PNG'), none, g, el('p.hint', {}, STAYS)); const P = pumpOf();
    Promise.resolve(io?.own?.list() || []).then((l) => { none.hidden = !!l.length; for (const r of l) {
      const [b, cv] = tile(r.name, 76, 76, () => addPic(r), r.name), off = el('button.offB', { title: 'Take it out of Mine', 'aria-label': 'Take ' + r.name + ' out of Mine', onclick: async () => { if (await ask('Take this picture out of "Mine"? Cards that have it keep it.', 'Take it out')) { await io.own.unlist(r.key); again(); } } }, icon('close')); b.dataset.key = r.key; g.append(el('div.ownT', {}, b, off));
      P.add(b, async () => { const p = await io.images.get(r.key); if (p) { const k = Math.min(cv.width / p.width, cv.height / p.height) * 0.92, x = cv.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(p, (cv.width - p.width * k) / 2, (cv.height - p.height * k) / 2, p.width * k, p.height * k); } b.classList.add('done'); });
    } }).catch((e) => { console.log(e); none.hidden = false; });
  }

  /* ------------------------------------------------------------ background */
  let bgSlot = 0, bgWait = 0, bgLast = null;      // a colour being dragged about: some backdrops are slow to draw, so they follow a moment later
  function ground(box) {
    const bg = () => store.card.faces[store.face].bg, a = shape().a, w = a >= 1 ? 96 : 76, h = Math.round(w / clamp(a, 0.55, 1.8)), g = el('div.tiles.bgs'), d = BACKDROP[bg().id];
    if (d.colors.length) {
      if (bgSlot >= d.colors.length) bgSlot = 0; const slots = d.colors.map((_, i) => { const b = el('button.bead.big', { title: 'Colour ' + (i + 1), 'aria-label': 'Colour ' + (i + 1), onclick: () => { bgSlot = i; C.refresh(); } }); C.watch(() => { b.style.setProperty('--c', bgColors(bg())[i]); b.classList.toggle('on', i === bgSlot && d.colors.length > 1); }); return b; });
      box.append(el('div.pf-row.slots', {}, slots, el('button.pf-btn.sm', { onclick: () => ch((c) => { c.faces[store.face].bg.seed = rnd(); }) }, icon('dice'), 'New pattern')),
        C.colors('', { get: () => bgColors(bg())[bgSlot], set: (v, live) => { clearTimeout(bgWait); const go = () => { bgWait = 0; ch((c) => { const b = c.faces[store.face].bg; b.colors = bgColors(b); b.colors[bgSlot] = v; }, live); }; bgLast = go; if (live) bgWait = setTimeout(go, 140); else go(); }, done: () => { if (bgWait) { clearTimeout(bgWait); bgLast(); } store.commit(); C.refresh(); } }));
    }
    for (const b0 of BACKDROPS) {
      const [b, cv] = tile(b0.name, w, h, () => { if (bg().id === b0.id) return; bgSlot = 0; ch((c) => { c.faces[store.face].bg = { id: b0.id, colors: [], seed: rnd() }; }); again(); }, b0.id === 'none' ? 'No background' : b0.name); b.dataset.bg = b0.id; if (b0.id === bg().id) b.classList.add('on');
      pumpOf().add(b, async () => { const c = b0.id.startsWith('scene.') ? await studio.scene(b0.id, cv.width, cv.height) : picture.swatch({ id: b0.id, colors: [], seed: 3 }, cv.width, cv.height); if (c) cv.getContext('2d').drawImage(c, 0, 0, cv.width, cv.height); b.classList.add('done'); }); g.append(b);
    }
    box.append(g, el('div.pf-row.foot', {}, el('button.pf-btn.sm', { onclick: () => { ch((c) => { for (const f of FACE_IDS) if (f !== store.face) c.faces[f].bg = clone(bg()); }); say('Every side has it now.'); } }, 'Use it on every side')));
  }

  /* ------------------------------------------------------------ poo paint */
  const auto = { kind: null, color: POO_COLORS[0], text: 'Pfft', seed: rnd() };
  function layPaint(o) { ch((c) => { const l = c.faces[store.face].items, i = l.findIndex((x) => x.t === 'pnt'), it = makePaint(i >= 0 ? { ...l[i], ...o } : o); if (i >= 0) l[i] = it; else { const n = l.findIndex((x) => x.t === 'fig'); l.splice(n < 0 ? 0 : n, 0, it); } }); again(); }
  function paints(box) {
    const p = paintOf(store.card, store.face), front = () => { const l = items(), i = l.findIndex((x) => x.t === 'pnt'); return i > 0 && l.slice(0, i).some((x) => x.t !== 'txt'); };
    if (!paint.ok) { box.append(el('p.hint', {}, 'Poo paint needs a newer browser or a better graphics chip than this one has. Everything else works.')); return; }
    box.append(el('div.pf-row.wrap', {}, el('button.pf-btn.pink', { onclick: acts.paintByHand }, icon('pencil'), p ? 'Paint some more' : 'Paint by hand'), p && el('button.pf-btn.sm', { onclick: () => { ch((c) => { c.faces[store.face].items = c.faces[store.face].items.filter((x) => x.t !== 'pnt'); }); again(); } }, icon('bin'), 'Take it off')));
    if (p) box.append(C.seg('It is', [[false, 'Behind everybody'], [true, 'In front']], { get: front, set: (v) => ch((c) => { const l = c.faces[store.face].items, [q] = l.splice(l.findIndex((x) => x.t === 'pnt'), 1); if (v) { const t = l.findIndex((x) => x.t === 'txt' && l.slice(l.indexOf(x)).every((y) => y.t === 'txt')); l.splice(t < 0 ? l.length : t, 0, q); } else l.unshift(q); }) }), C.slider('Solid', { min: 0.1, max: 1, step: 0.02, get: () => paintOf(store.card, store.face).al, set: (v) => ch((c) => { paintOf(c, store.face).al = v; }, true), done: store.commit }));
    box.append(el('h3', {}, 'Paint it for me'));
    if (p?.auto) Object.assign(auto, { ...p.auto, text: p.auto.text || auto.text }); const g = el('div.tiles.autos'), a = shape().a, words = el('input.txt', { value: auto.text || '', maxLength: 40, 'aria-label': 'Words to paint', placeholder: 'Words to paint', oninput: () => { auto.text = words.value; }, onchange: () => { const k = paint.AUTOS.find((x) => x.id === auto.kind); if (k?.needsText && paintOf(store.card, store.face)?.auto) go(k); } });
    const go = (k, seed) => { auto.kind = k.id; auto.seed = seed || auto.seed; if (k.needsText && !words.value.trim()) { words.focus(); say('Type the words to paint first.'); return; } say('Painting...', 900); layPaint({ key: null, auto: { kind: k.id, seed: auto.seed, color: auto.color, text: k.needsText ? words.value.trim() : '' } }); };
    box.append(C.colors('', { get: () => auto.color, set: (v, live) => { auto.color = v; const k = !live && paintOf(store.card, store.face)?.auto && paint.AUTOS.find((x) => x.id === auto.kind); if (k) go(k); }, list: POO_COLORS })); if (paint.AUTOS.find((x) => x.id === p?.auto?.kind)?.needsText) box.append(words);
    for (const k of paint.AUTOS) { const [b, cv] = tile(k.name, 76, Math.round(76 / clamp(a, 0.6, 1.6)), () => go(k, auto.kind === k.id && paintOf(store.card, store.face)?.auto ? rnd() : 0), k.name); b.title = k.hint || k.name; b.dataset.auto = k.id; if (p?.auto?.kind === k.id) b.classList.add('on'); g.append(b); pumpOf().add(b, async () => { const spec = { kind: k.id, seed: 7, color: POO_COLORS[0], text: k.needsText ? 'Pfft' : '' }, at = { w: cv.width * 2, h: cv.height * 2 }, c = paint.thumb ? await paint.thumb(spec, at, 160) : await paint.auto(spec, at); if (c) cv.getContext('2d').drawImage(c, 0, 0, cv.width, cv.height); b.classList.add('done'); }); }
    box.append(g, el('p.hint', {}, 'Tap one again for a different go at it.'));
  }

  /* ------------------------------------------------------------ words */
  const STYLES = [['Big words', { size: 130, wrap: 860, font: 'Luckiest Guy', weight: 400 }], ['Small words', { size: 60, wrap: 760, font: 'Patrick Hand', weight: 400 }], ['Speech', { size: 64, box: 'say', wrap: 420, font: 'Grandstander', weight: 700, text: 'It was me.' }], ['Sign it', { size: 90, font: 'Caveat', weight: 700, text: 'Love from me' }]];
  function tailFor(x, y) { const f = items().filter((i) => i.t === 'fig').sort((a, b) => Math.abs(a.x - x) - Math.abs(b.x - x))[0], h = shape().h; return f ? { x: f.x, y: clamp(f.y - 171 * CAST[f.who].size * f.k / h * 0.72, 0, 1) } : { x: x - 0.1, y: y + 0.22 }; }
  function addWords(o) { const p = stage.panes[0], taken = items().filter((i) => i.t === 'txt').map((i) => { const b = stage.bounds(i); return b ? [b.cy - b.h / 2, b.cy + b.h / 2].map((v) => v / p.h) : [i.y, i.y]; }), y = [0.17, 0.32, 0.48, 0.64, 0.85].find((v) => !taken.some(([a, b]) => v + 0.07 > a && v - 0.07 < b)) ?? 0.48, it = makeText({ text: 'Your words', x: 0.5, y, ...o }); if (it.box !== 'none') it.tail = tailFor(0.5, y); put(it); return it; }
  function words(box) {
    const it = store.item?.t === 'txt' ? store.item : null, tab = it ? tabs.words || 'say' : 'say';
    if (!it) {
      box.append(el('div.pf-row.wrap', {}, STYLES.map(([n, o], i) => el('button.pf-btn' + (i ? '.sm' : '.pink'), { onclick: () => { const t = addWords(o); if (!wide()) setTimeout(() => stage.type(t.id, true), 0); } }, !i && icon('plus'), n))));
      const l = items().filter((i) => i.t === 'txt'); if (l.length) box.append(el('h3', {}, 'On this side'), el('div.pf-list', {}, l.map((t) => el('button.pf-item', { onclick: () => store.select(t.id) }, el('span.one', {}, t.text.replace(/\n/g, ' '))))));
      suggest(box, null); return;
    }
    if (tab === 'say') {
      const area = el('textarea.txt', { rows: 2, value: it.text, 'aria-label': 'The words', oninput: () => on((i) => { i.text = area.value; }, true), onblur: () => store.commit() }); C.watch(() => { if (document.activeElement !== area) area.value = store.item.text; });
      box.append(area, el('div.pf-row.wrap', {}, el('button.pf-btn.sm.yel', { onclick: () => stage.type(it.id) }, icon('pencil'), 'Type on the card'), el('button.pf-btn.sm.mint', { onclick: () => store.select(null) }, icon('plus'), 'More words')), sizeRow()); suggest(box, it);
    }
    if (tab === 'font') {
      const f = FONTS[it.font]; if (f.w.length > 1) box.append(C.seg('Weight', f.w.map((w) => [w, WEIGHTS[w] || w]), { get: () => nearestWeight(store.item.font, store.item.weight), set: (v) => on((i) => { i.weight = v; }) }));
      const sample = it.text.replace(/\s+/g, ' ').trim().slice(0, 22) || 'Hello';
      for (const gr of FONT_GROUPS) { const g = el('div.fonts'); for (const x of gr.fonts) { const w = nearestWeight(x.name, 700), b = el('button.font', { title: x.name, onclick: () => { on((i) => { i.font = x.name; i.weight = nearestWeight(x.name, i.weight); }); again(); } }, el('b', {}, sample), el('small', {}, x.name)); b.dataset.font = x.name; if (it.font === x.name) b.classList.add('on'); g.append(b); pumpOf().add(b, async () => { await loadFont(x.name, w); Object.assign(b.firstChild.style, { fontFamily: fontStack(x.name), fontWeight: w }); b.classList.add('done'); }); } box.append(el('h3', {}, gr.name), g); }
    }
    if (tab === 'look') {
      box.append(C.colors('Words', { get: () => store.item.color, set: (v, live) => on((i) => { i.color = v; }, live), done: store.commit }),
        C.colors('Edge', { get: () => (store.item.outline ? store.item.outline.c : null), none: 'No edge', set: (v, live) => on((i) => { i.outline = v ? { c: v, w: i.outline?.w || 0.14 } : null; }, live), done: store.commit }),
        C.slider('Edge width', { min: 0, max: 0.4, step: 0.01, get: () => store.item.outline?.w || 0, set: (v) => on((i) => { i.outline = v ? { c: i.outline?.c || '#FFFFFF', w: v } : null; }, true), done: () => { store.commit(); C.refresh(); } }),
        C.toggle('Shadow', { get: () => store.item.shadow, set: (v) => on((i) => { i.shadow = v; }) }), sizeRow(), common());
    }
    if (tab === 'shape') {
      box.append(el('div.colors', {}, el('span.pf-label', {}, 'Behind the words'), chips(TEXT_BOXES.map((b) => [b, BOX_NAMES[b]]), () => store.item.box, (v) => { on((i) => { i.box = v; if (['say', 'think', 'shout'].includes(v)) i.tail ||= tailFor(i.x, i.y); }); again(); })));
      if (it.box !== 'none') box.append(C.colors('', { get: () => store.item.boxColor, set: (v, live) => on((i) => { i.boxColor = v; }, live), done: store.commit })); if (it.tail && ['say', 'think', 'shout'].includes(it.box)) box.append(el('p.hint', {}, 'Drag the pink bead to whoever is speaking.'));
      box.append(C.seg('Line up', [['left', 'Left'], ['center', 'Middle'], ['right', 'Right']], { get: () => store.item.align, set: (v) => on((i) => { i.align = v; }) }),
        C.slider('Bend', { min: -180, max: 180, step: 5, get: () => store.item.arc, set: (v) => on((i) => { i.arc = Math.abs(v) < 8 ? 0 : v; }, true), done: store.commit, col: 'yel' }),
        C.slider('Letters', { min: -0.1, max: 0.6, step: 0.01, get: () => store.item.ls, set: (v) => on((i) => { i.ls = Math.abs(v) < 0.015 ? 0 : v; }, true), done: store.commit, col: 'sky' }), C.slider('Lines', { min: 0.6, max: 2.5, step: 0.05, get: () => store.item.lh, set: (v) => on((i) => { i.lh = v; }, true), done: store.commit, col: 'sky' }),
        C.toggle('CAPITALS', { get: () => store.item.caps, set: (v) => on((i) => { i.caps = v; }) }));
    }
  }
  const sizeRow = () => C.slider('Size', { min: Math.log(16), max: Math.log(500), step: 0.01, get: () => Math.log(store.item.size), set: (v) => on((i) => { const s = Math.exp(v) / i.size; i.size *= s; if (i.wrap && s > 1) i.wrap = Math.max(i.wrap, Math.min(860, i.wrap * s)); }, true), done: store.commit });
  let occ = null;
  function suggest(box, it) {
    const has = OCCASIONS.filter((o) => templates.SAYINGS[o.id]?.length); if (!has.length) return;
    occ ||= templates.TEMPLATES.find((t) => t.id === store.card.from)?.occasion; if (!has.some((o) => o.id === occ)) occ = has[0].id;
    const list = el('div.pf-list'), inside = store.face === 'inL' || store.face === 'inR', pick = el('select.txt', { 'aria-label': 'What is it for?', onchange: () => { occ = pick.value; fill(); } }, has.map((o) => el('option', { value: o.id, selected: o.id === occ }, o.name)));
    const fill = () => { list.textContent = ''; for (const s of templates.SAYINGS[occ]) list.append(el('button.pf-item.saying', { onclick: () => use(s) }, el('span', {}, el('b', {}, s.front), el('i', {}, s.inside)))); };
    const use = (s) => {
      const here = inside ? s.inside : s.front, there = inside ? s.front : s.inside, other = inside || store.card.size.fold === 'none' ? (inside ? 'front' : 'back') : 'inR'; if (it) on((i) => { i.text = here; }); else addWords({ text: here, size: 100, wrap: 820 });
      if (there) say(inside ? 'And the front?' : 'And the other half?', 7000, inside ? 'Put it on the front' : other === 'inR' ? 'Put it inside' : 'Put it on the back', () => { ch((c) => { const l = c.faces[other].items, t = l.filter((x) => x.t === 'txt').sort((a, b) => b.size - a.size)[0]; if (t) t.text = there; else l.push(makeText({ text: there, y: other === 'front' ? 0.2 : 0.45, size: 100, wrap: 800 })); }); store.show(other); });
    };
    fill(); box.append(el('h3', {}, 'Stuck? Suggest something'), pick, list);
  }

  /* ------------------------------------------------------------ size: every one drawn to the same scale, beside a hand */
  const HAND = 'M30 188V126C20 112 6 96 3 86c-2-7 7-12 13-6l17 18V34c0-10 13-10 14 0l2 44V12c0-11 14-11 15 0l2 66 5-58c1-10 14-9 14 1l-2 60 8-42c2-9 14-7 13 3l-6 62c-1 18-4 30-12 42v38z';   // about 7.5 in tall, drawn 188 high
  function sizePic(s) { const w = inches(s.w, s.unit) * 10, h = inches(s.h, s.unit) * 10, fold = s.fold === 'none' ? '' : s.fold === 'top' ? `<path d="M0 3H${w}" stroke="#432536" stroke-opacity=".35" stroke-width="1.500"/>` : `<path d="M3 0V${h}" stroke="#432536" stroke-opacity=".35" stroke-width="1.500"/>`; return el('span.szpic', { html: `<svg viewBox="0 0 132 90" aria-hidden="true"><g transform="translate(88 14) scale(.4)"><path d="${HAND}" fill="#C98F5C" fill-opacity=".55"/></g><g transform="translate(${2 + (85 - Math.min(85, w)) / 2} ${88 - h})"><path d="M0 0h${w}v${h}H0z" fill="#fff"/><path d="M0 0h${w}v${h}H0z" fill="none" stroke="#F0307F" stroke-width="1.600"/>${fold}</g></svg>` }); }
  function size(box) {
    const now = store.card.size, g = el('div.sizes'), set = (id, custom) => { ch((c) => { if (store.pristine && templates.TEMPLATES.some((t) => t.id === c.from)) { const n = templates.fromTemplate(c.from, id, custom); if (n.size.id === resize(c, id, custom).size.id) { c.faces = n.faces; c.size = n.size; } } else resize(c, id, custom); }, false, true); keep.set('size', id); if (!faceList(store.card).some((f) => f.id === store.face)) store.show('front'); store.tell('swap'); };
    for (const s of SIZES) { if (s.id === 'custom') continue; const b = el('button.tile.sz', { onclick: () => set(s.id) }, sizePic(s), el('b', {}, s.name), el('small', {}, s.note)); b.dataset.size = s.id; if (now.id === s.id) b.classList.add('on'); g.append(b); }
    const own = now.id === 'custom' ? now : { ...now, id: 'custom' }, mm = own.unit === 'mm', num = (v) => +(+v).toFixed(mm ? 1 : 2), field = (k, label) => { const i = el('input.txt.num', { type: 'number', inputMode: 'decimal', step: mm ? 1 : 0.25, min: mm ? 40 : 1.5, max: mm ? 450 : 18, value: num(own[k]), 'aria-label': label, onchange: () => set('custom', { ...own, [k]: +i.value }) }); return el('label.numf', {}, el('span.pf-label', {}, label), i); };
    const conv = (u) => { const f = u === own.unit ? 1 : u === 'mm' ? MM : 1 / MM; set('custom', { ...own, unit: u, w: own.w * f, h: own.h * f }); };
    const mine = el('div.own', {}, el('h3', {}, 'My own size'), el('div.pf-row.wrap', {}, field('w', 'Wide'), field('h', 'Tall'), C.seg('', [['in', 'inches'], ['mm', 'mm']], { get: () => own.unit, set: conv })), C.seg('Fold', [['side', 'Like a book'], ['top', 'Upward'], ['none', 'Flat']], { get: () => own.fold, set: (v) => set('custom', { ...own, fold: v }) })); if (now.id === 'custom') mine.classList.add('on');
    box.append(el('p.hint', {}, 'The size of the finished, folded card, next to a grown-up hand. What is on it moves to fit.'), g, mine);
  }

  /* ------------------------------------------------------------ share: what it plays when it is opened, and the door to the floating card */
  function share(box) {
    const chosen = el('p.hint');
    box.append(el('button.pf-btn.lg.pink', { onclick: acts.float, disabled: !viewer }, icon('pair'), 'See it float'), el('p.hint', {}, viewer ? 'Your card hangs in the air; a tap opens it and it plays. From there: copy a link, share it, or save a video.' : 'The floating card did not load, so it cannot be shown or shared just now. Opening the page again may bring it. Printing and everything else works.'), el('h3', {}, 'What it plays when it opens'), chosen); C.watch(() => { chosen.textContent = 'Now: ' + (SOUNDS.find((s) => s.id === store.card.sound)?.name || 'nothing') + '.'; });
    if (ownPics(store.card)) box.insertBefore(el('p.hint.warn', {}, STAYS), box.querySelector('h3'));
    const g = el('div.sounds');
    for (const s of SOUNDS) { const b = el('button.pf-item', { onclick: () => { ch((c) => { c.sound = s.id; }); C.refresh(); hear(s.id); } }, s.name); b.dataset.sound = s.id; C.watch(() => { const is = store.card.sound === s.id; b.classList.toggle('on', is); b.setAttribute('aria-pressed', String(is)); }); g.append(el('div.sound', {}, b, el('button.pf-btn.icon.mint', { title: 'Hear it', 'aria-label': 'Hear ' + s.name, disabled: !viewer || s.id === 'none', onclick: () => hear(s.id) }, icon('play')))); }
    box.append(g);
  }
  const hear = (id) => { try { id === 'none' ? viewer?.hush?.() : viewer?.sound(id); } catch (e) { console.log('Card Shop: no sound', e); } };

  /* ------------------------------------------------------------ the card itself */
  function menu(box) {
    const name = el('input.txt', { value: store.card.name, maxLength: 80, 'aria-label': 'The name of this card', oninput: () => ch((c) => { c.name = name.value; }, true), onblur: () => store.commit() }), file = el('input', { type: 'file', accept: '.poocard,application/json', hidden: true, onchange: () => { if (file.files[0]) acts.openFile(file.files[0]); file.value = ''; } });
    const b = (ic, words, f, c = '') => el('button.pf-btn' + c, { onclick: f }, icon(ic), words);
    box.append(el('label.colors', {}, el('span.pf-label', {}, 'Its name'), name), el('div.acts', {}, b('plus', 'New card', acts.shop, '.pink'), b('cards', 'My cards', acts.shop), b('save', 'Save a file', acts.saveFile), b('open', 'Open a file', () => file.click()), b('image', 'Save a picture', acts.savePicture)), file,
      C.toggle('Show what a printer cannot reach', { get: () => stage.safe, set: (v) => stage.setSafe(v) }), el('p.hint', {}, 'Every change is kept on this device by itself.'));
  }
  return { get adding() { return adding; }, fillFaces, takeIn, draw: { friends, things, ground, paint: paints, words, size, share, menu }, tabsOf(id) { const it = store.item; if (id === 'friends') return it?.t === 'fig' ? TABS.friends : null; if (id === 'things') return it?.t === 'stk' || it?.t === 'pic' ? TABS.things : TABS.things.slice(0, -1); if (id === 'words') return it?.t === 'txt' ? TABS.words : null; return null; }, tabNow(id) { return tabs[id] || (id === 'friends' ? 'pose' : id === 'things' ? 'poop' : 'say'); } };
}
