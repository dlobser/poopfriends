// The editor's frame: the top bar, the sides, the card on the table, the strip under it, the drawer and the bar of drawers. On a phone these
// stand on top of each other and the drawer pushes the card up; on a wide screen the drawer stands at the left (css/app.css does that).
import { faceList, faceInches, paintOf, clone, newCard, normalize, uid } from '../core/model.js';
import { CAST, STICKERS, SIZE } from '../core/catalog.js';
import { el, icon, picto, createPump, clamp, download, keep } from './dom.js';
import { createStage } from './stage.js';
import { createControls } from './controls.js';
import { createDrawers, TITLES, DRAWER_OF } from './drawers.js';
import { createShop } from './shop.js';

export function createUI({ app, shopHost, over, says, store, studio, picture, paint, print, viewer, io, templates }) {
  const C = createControls(), tabs = {}; let drawer = null, pump = null, busy = false;
  const wide = () => matchMedia('(min-width:860px),(orientation:landscape) and (max-height:520px)').matches;
  const btn = (ic, title, f, c = '') => el('button.pf-btn.icon' + c, { title, 'aria-label': title, onclick: f }, icon(ic));

  /* ---------- small messages, and a question ---------- */
  let sayT = 0;
  function say(words, ms = 2600, act, f) { clearTimeout(sayT); says.textContent = ''; const t = el('div.pf-toast' + (act ? '' : '.still'), {}, words, act && el('button.pf-btn.sm.pink', { onclick: () => { says.textContent = ''; f(); } }, act)); says.append(t); sayT = setTimeout(() => { if (says.contains(t)) says.textContent = ''; }, ms); }
  const ask = (words, yes, nope = 'No') => new Promise((ok) => { const done = (v) => { w.remove(); ok(v); }, no = el('button.pf-btn', { onclick: () => done(false) }, nope), w = el('div.ask', { role: 'dialog', 'aria-modal': 'true', onclick: (e) => { if (e.target === w) done(false); }, onkeydown: (e) => { e.stopPropagation(); if (e.key === 'Escape') done(false); } }, el('div.pf-slab', {}, [].concat(words).map((x) => el('p', {}, x)), el('div.pf-row', {}, no, el('button.pf-btn.pink', { onclick: () => done(true) }, yes)))); document.body.append(w); no.focus(); });

  /* ---------- the frame ---------- */
  const undoB = btn('undo', 'Undo (Ctrl+Z)', () => store.undo()), redoB = btn('redo', 'Redo (Ctrl+Y)', () => store.redo()), faces = el('nav.pf-seg', { id: 'faces', role: 'tablist', 'aria-label': 'The sides of the card' }), stageBox = el('main', { id: 'stage' }), strip = el('div', { id: 'strip' }), bar = el('nav', { id: 'bar', 'aria-label': 'Drawers' });
  const grab = el('div.grab', { 'aria-hidden': 'true' }), head = el('div.sheethead'), body = el('div.sheetbody.pf-scroll'), sheet = el('section.pf-slab', { id: 'sheet', hidden: true }, grab, head, body);
  app.append(el('header', { id: 'top' }, window.pfClay ? window.pfClay.home() : el('a.pf-btn', { href: '/' }, 'Poop Friends'), el('span.gap'), undoB, redoB, btn('menu', 'New, My cards, files, picture', () => toggle('menu'), '.menuB')), faces, stageBox, strip, sheet, bar);
  const BAR = [['friends', 'Friends'], ['things', 'Things'], ['ground', 'Scene'], ['paint', 'Paint'], ['words', 'Words'], ['size', 'Size'], ['share', 'Share'], ['print', 'Print']], barB = {};
  for (const [id, w] of BAR) { barB[id] = el('button.barB', { title: TITLES[id] || w, onclick: () => (id === 'print' ? openPrint() : toggle(id)) }, picto(id), el('span', {}, w)); barB[id].dataset.d = id; bar.append(barB[id]); }
  const stage = createStage({ host: stageBox, store, picture, onEdit: (it) => open(DRAWER_OF[it.t]) });

  /* ---------- the drawer ---------- */
  const drawers = createDrawers({ store, io, ask, studio, picture, paint, viewer, templates, stage, C, pumpOf: () => pump, tabs, again: () => build(true), say, wide, acts: { paintByHand, shop: toShop, saveFile, openFile, float, savePicture } });
  function build(stay) {
    if (!drawer) return; const y = stay ? body.scrollTop : 0, t = drawers.tabsOf(drawer), now = drawers.tabNow(drawer); C.clear(); pump?.end(); head.textContent = '';
    headOf(t, now); const next = document.createDocumentFragment(), box = el('div.sheetin'); next.append(box); body.textContent = ''; body.append(next); pump = createPump(body, 2); drawers.draw[drawer](box); body.scrollTop = y; pump.soon();
    for (const [id, b] of Object.entries(barB)) b.classList.toggle('on', id === drawer);
  }
  function headOf(t, now) { head.textContent = ''; head.append(t ? el('div.pf-seg', { role: 'tablist' }, t.map(([id, w]) => el('button.pf-btn', { role: 'tab', 'aria-selected': String(id === (now === 'look' && !t.some((x) => x[0] === 'look') ? t[0][0] : now)), onclick: () => { tabs[drawer] = id; build(); } }, w))) : el('b.sheettitle', {}, TITLES[drawer]), btn('close', 'Close this drawer', () => open(null), '.x')); head.querySelectorAll('[role=tab]').forEach((b, i) => { b.dataset.tab = t[i][0]; }); }
  function open(id) {
    if (id === 'print') return openPrint(); if (id && !drawers.draw[id]) return; if (drawer === 'share' && id !== 'share') try { viewer?.hush?.(); } catch { /* no sound */ } store.commit(); drawer = id; sheet.hidden = !id; app.classList.toggle('drawn', !!id); app.dataset.drawer = id || '';
    if (id) build(); else { C.clear(); pump?.end(); body.textContent = ''; head.textContent = ''; for (const b of Object.values(barB)) b.classList.remove('on'); } stage.layout();
  }
  const toggle = (id) => open(drawer === id ? null : id);
  // the handle on top of it (a phone): drag it taller, shorter, or down and away
  let hold = null; const setH = (h) => { app.style.setProperty('--sheet', Math.round(h) + 'px'); };
  for (const zone of [grab, head]) { zone.addEventListener('pointerdown', (e) => { if (wide() || e.target.closest('button')) return; hold = { y: e.clientY, h: sheet.offsetHeight, m: false }; zone.setPointerCapture(e.pointerId); }); zone.addEventListener('pointermove', (e) => { if (!hold) return; const d = hold.y - e.clientY; if (Math.abs(d) > 4) hold.m = true; if (hold.m) { setH(clamp(hold.h + d, 60, innerHeight * 0.72)); stage.layout(); } });
    const end = () => { if (!hold) return; const h = sheet.offsetHeight, m = hold.m; hold = null; if (!m) return; if (h < 170) { app.style.removeProperty('--sheet'); open(null); } else pump?.soon(); stage.layout(); }; zone.addEventListener('pointerup', end); zone.addEventListener('pointercancel', end); }

  /* ---------- the sides, and the strip under the card ---------- */
  function drawFaces() {
    faces.textContent = ''; const l = faceList(store.card);
    for (const f of l) { const [a, b] = f.name.split(', '), t = el('button.pf-btn', { role: 'tab', 'aria-selected': String(f.id === store.face), 'aria-label': f.name, onclick: () => store.show(f.id) }, el('span', {}, a), b && el('small', {}, b)); t.dataset.f = f.id; faces.append(t); }
    if (l.length > 2) { const inside = store.face === 'inL' || store.face === 'inR'; faces.append(el('button.pf-btn.pairB' + (store.pair ? '.lit' : ''), { title: store.pair ? 'One side at a time' : inside ? 'See the whole inside' : 'See the whole outside', 'aria-label': 'Two sides together', 'aria-pressed': 'false', onclick: () => { store.pair = !store.pair; drawFaces(); stage.layout(); } }, icon('pair'))); }
  }
  const order = (d) => store.change((c) => { const l = c.faces[store.face].items, i = l.findIndex((x) => x.id === store.sel), j = clamp(i + d, 0, l.length - 1); if (i >= 0 && i !== j) l.splice(j, 0, l.splice(i, 1)[0]); });
  const bin = () => { const id = store.sel; if (!id) return; store.change((c) => { c.faces[store.face].items = c.faces[store.face].items.filter((x) => x.id !== id); }); store.select(null); };
  const twin = () => { const it = store.item; if (!it || it.t === 'pnt') return; const n = { ...clone(it), id: uid(), x: clamp(it.x + 0.06, -0.1, 1.05), y: clamp(it.y + 0.03, -0.1, 1.05) }; store.change((c) => c.faces[store.face].items.push(n)); store.select(n.id); };
  const flip = () => store.change((_, i) => { if (i && 'flip' in i) i.flip = !i.flip; });
  function drawStrip() {
    strip.textContent = ''; const add = (...l) => strip.append(...l.filter(Boolean)), it = store.item;
    if (!it) { strip.append(el('span.tip', {}, store.items.some((i) => i.t !== 'pnt') ? 'Tap anything on the card to move it' : 'Nothing here yet: open a drawer')); return; }
    const words = it.t === 'fig' ? 'Pose' : it.t === 'stk' || it.t === 'pic' ? 'Change' : 'Type';
    add(el('button.pf-btn.sm.yel.main', { title: it.t === 'fig' ? CAST[it.who].name : it.t === 'stk' ? STICKERS[it.s].name : it.t === 'pic' ? it.name : 'Type on the card', onclick: () => { if (it.t === 'txt') { if (!wide()) open('words'); stage.type(it.id); } else { tabs[DRAWER_OF[it.t]] = it.t === 'fig' ? 'pose' : 'look'; open(DRAWER_OF[it.t]); } } }, icon('pencil'), words),
      it.t === 'txt' && el('button.pf-btn.sm.yel.main', { title: 'Choose another font', onclick: () => { tabs.words = 'font'; open('words'); } }, 'Font'), 'flip' in it && btn('flip', 'Turn it the other way', flip), btn('up', 'Bring it forward', () => order(1)), btn('down', 'Send it back', () => order(-1)), btn('copy', 'Another like it (Ctrl+D)', twin), btn('bin', 'Throw it away (Delete)', bin, '.binB'));
  }

  store.on((w) => {
    if (w === 'card') C.refresh();
    if (w === 'card' || w === 'hist' || w === 'swap') { undoB.disabled = !store.canUndo; redoB.disabled = !store.canRedo; }
    if (w === 'sel' || w === 'face' || w === 'swap') {
      drawStrip(); if (w !== 'sel') drawFaces();
      if (drawer) { const it = store.item, want = it && DRAWER_OF[it.t]; if (drawers.adding) { if (drawer === want && drawer === 'things') { headOf(drawers.tabsOf(drawer), drawers.tabNow(drawer)); drawers.fillFaces(); return; } } else if (want === 'things' && w === 'sel') tabs.things = 'look'; if (want && want !== drawer && ['friends', 'things', 'words'].includes(drawer)) drawer = want; app.dataset.drawer = drawer; build(w === 'swap'); }
    }
    if (w === 'typed' && drawer === 'words') build(true);
  });

  /* ---------- keys ---------- */
  addEventListener('keydown', (e) => {
    if (app.hidden || busy || !over.hidden || !store.card || stage.typing || document.querySelector('.ask')) return; const t = e.target, field = t.matches?.('input:not([type=range]):not([type=color]),textarea,select'), k = e.key.toLowerCase(), mod = e.ctrlKey || e.metaKey;
    if (field) return; if (mod && k === 'z') { e.preventDefault(); e.shiftKey ? store.redo() : store.undo(); return; } if (mod && k === 'y') { e.preventDefault(); store.redo(); return; } if (mod && k === 'd') { e.preventDefault(); twin(); return; } if (mod && k === 's') { e.preventDefault(); store.flush(); say('It is kept already, by itself.'); return; } if (mod && k === 'p') { e.preventDefault(); openPrint(); return; }
    if (mod) return; if (k === 'escape') { if (store.sel) store.select(null); else open(null); return; } const it = store.item; if (!it) return;
    if (k === 'delete' || k === 'backspace') { e.preventDefault(); bin(); } else if (k === 'enter' && it.t === 'txt' && (t === document.body || t === stageBox)) { e.preventDefault(); stage.type(it.id); } else if (k === ']') order(1); else if (k === '[') order(-1);
    else if (k.startsWith('arrow') && !(t.matches?.('input[type=range]'))) { e.preventDefault(); const s = e.shiftKey ? 0.03 : 0.004, p = stage.panes[0], r = p ? p.w / p.h : 1, dx = k === 'arrowleft' ? -s : k === 'arrowright' ? s : 0, dy = k === 'arrowup' ? -s : k === 'arrowdown' ? s : 0; store.change((_, i) => { i.x = clamp(i.x + dx, -0.2, 1.2); i.y = clamp(i.y + dy * r, -0.2, 1.2); }, true); }
  });

  /* ---------- the doors to the other rooms ---------- */
  const facePx = (long) => { const a = faceInches(store.card), m = Math.max(a.w, a.h); return [Math.round(a.w / m * long), Math.round(a.h / m * long)]; };
  async function paintByHand() {
    if (busy) return; busy = true; const face = store.face, card = clone(store.card), id = card.id, p = paintOf(card, face), [w, h] = facePx(wide() ? 1400 : 1000);
    try {
      say('Getting the paint out...', 6000); const bare = clone(card); bare.faces[face].items = bare.faces[face].items.filter((i) => i.t !== 'pnt'); const under = await picture.render(bare, face, w, h), existing = p ? (p.key ? await io.images.get(p.key) : p.auto ? await paint.auto(p.auto, { w, h }) : null) : null; says.textContent = '';
      studio.rest?.(); const out = await paint.edit({ aspect: card.size.w / card.size.h, under, existing, title: faceList(card).find((f) => f.id === face)?.name || 'Front' });
      if (out?.empty && store.card.id === id) { if (p) { store.show(face); store.change((c) => { c.faces[face].items = c.faces[face].items.filter((i) => i.t !== 'pnt'); }); } } else if (out && store.card.id === id) { const key = await io.images.put(out); store.show(face); store.change((c) => { const l = c.faces[face].items, i = l.findIndex((x) => x.t === 'pnt'); if (i >= 0) l[i] = { ...l[i], key, auto: null }; else l.push({ t: 'pnt', id: uid(), key, auto: null, al: 1 }); });      // it was painted over everything, so that is where it goes
        if (p && store.items.findIndex((i) => i.t === 'pnt') < store.items.findIndex((i) => i.t === 'fig')) say('The paint is behind the friends. "In front" in the Paint drawer brings it over them.', 5000); }
    } catch (e) { console.error('Card Shop: paint', e); say('The paint would not come out. ' + (e.message || ''), 5000); } finally { busy = false; } stage.layout(); if (drawer) build(true);
  }
  async function openPrint() { if (busy) return; store.flush(); store.select(null); over.hidden = false; try { await print.open(clone(store.card), over); } catch (e) { console.error('Card Shop: print', e); over.hidden = true; say('The print panel would not open.'); } }
  // the panel closes itself: when its host is empty again, the host goes too
  new MutationObserver(() => { if (!over.childElementCount) over.hidden = true; }).observe(over, { childList: true });
  const fileName = (ext, more = '') => (store.card.name || 'card').replace(/[^\w\- ]+/g, '').trim().replace(/\s+/g, '-').toLowerCase().slice(0, 40).replace(/^$/, 'card') + more + '.' + ext;
  async function saveFile() { try { store.commit(); download(await io.file.save(clone(store.card)), fileName('poocard')); say('Saved to your downloads.'); } catch (e) { console.error(e); say('That did not work. ' + (e.message || ''), 5000); } }
  async function openFile(f) { try { const c = await io.file.open(f); if (!c) throw new Error('not a card'); edit(normalize({ ...c, id: uid('c') })); say('Here it is.'); } catch (e) { console.log(e); say('That file is not a card from this shop.', 5000); } }
  /** the card in the air, over the whole window */
  let air = null;
  function land() { const a = air; if (!a) return; air = null; try { a.close(); } catch { /* it has gone already */ } try { viewer?.hush?.(); } catch { /* no sound */ } over.hidden = true; over.textContent = ''; stage.layout(); }
  function float() {
    if (!viewer) { say('The floating card did not load. Open the page again to try once more.', 5000); return null; } if (air || busy) return air; store.flush(); store.select(null); over.textContent = ''; over.hidden = false;
    try { air = viewer.open(clone(store.card), over, { shared: false, io, onClose: land, onPrint: () => { land(); openPrint(); }, onPicture: saveWhole }); return air; } catch (e) { console.error('Card Shop: the floating card', e); over.hidden = true; air = null; say('The card would not take off.'); return null; }
  }
  /** every side in one picture, the inside opened out: what somebody can be sent instead of a link */
  async function saveWhole() {
    try {
      const card = clone(store.card), [w, h] = facePx(1400), g = 50, top = card.size.fold === 'top', rows = card.size.fold === 'none' ? [['front'], ['back']] : [['front'], ['inL', 'inR'], ['back']], c = document.createElement('canvas'); c.width = g + rows.reduce((n, r) => n + g + w * (top ? 1 : r.length), 0); c.height = g * 2 + h * (top && rows.length > 2 ? 2 : 1); const x = c.getContext('2d'); x.fillStyle = '#F6EBD6'; x.fillRect(0, 0, c.width, c.height); let X = g;
      for (const r of rows) { const W = w * (top ? 1 : r.length), H = h * (top ? r.length : 1), Y = (c.height - H) / 2; x.save(); x.shadowColor = 'rgba(40,10,34,.4)'; x.shadowBlur = 22; x.shadowOffsetY = 8; x.fillStyle = '#fff'; x.fillRect(X, Y, W, H); x.restore(); for (const [i, f] of r.entries()) x.drawImage(await picture.render(card, f, w, h), X + (top ? 0 : i * w), Y + (top ? i * h : 0)); X += W + g; }
      const b = await new Promise((ok) => c.toBlob(ok, 'image/png')); if (!b) throw new Error('no picture'); download(b, fileName('png')); return true;
    } catch (e) { console.error('Card Shop: the whole card', e); return false; }
  }
  async function savePicture() { say('Drawing it big...', 20000); try { const [w, h] = facePx(Math.min(2550, Math.max(...Object.values(faceInches(store.card))) * 300)), f = store.face, bare = store.card.faces[f].bg.id === 'none', c = await picture.render(clone(store.card), f, w, h, { bare }), b = await new Promise((ok) => c.toBlob(ok, 'image/png')); if (!b) throw new Error('no picture'); download(b, fileName('png', '-' + f)); say(bare ? 'Saved, with nothing behind it.' : 'Saved to your downloads.'); } catch (e) { console.error(e); say('The picture did not come out.', 5000); } }

  /* ---------- coming and going ---------- */
  const shop = createShop({ host: shopHost, templates, picture, io, ask, say, openFile, drop: (id) => store.drop(id), pick: (id, size) => edit(templates.fromTemplate(id, size || keepSize()), 'front', { fresh: true }), blank: (size) => { edit(newCard(size), 'front', { fresh: true }); open('friends'); }, openMine: async (id) => { try { const c = await io.cards.load(id); if (!c) throw new Error('gone'); edit(c); } catch (e) { console.log(e); say('That card could not be opened.'); } } });
  const keepSize = () => { const s = keep.get('size', null); return SIZE[s] && s !== 'custom' ? s : undefined; };
  function edit(card, face, how) { shop.hide(); app.hidden = false; says.textContent = ''; keep.set('open', true); if (drawer) open(null); store.pair = false; store.open(card, face, how); stage.layout(); try { history.replaceState(null, '', location.pathname + location.search.replace(/([?&])t=[^&]*&?/, '$1').replace(/[?&]$/, '')); } catch { /* a file page */ } }
  async function toShop() { stage.endType(); open(null); keep.set('open', false); try { await store.forget(); } catch (e) { console.log(e); } app.hidden = true; shop.show(); }

  /* ---------- the window: a keyboard on a phone takes half of it ---------- */
  const fit = () => { const v = window.visualViewport; app.style.height = v && v.height < innerHeight - 40 ? v.height + 'px' : ''; if (v && v.offsetTop) scrollTo(0, 0); if (!app.hidden) stage.layout(); };
  addEventListener('resize', fit); window.visualViewport?.addEventListener('resize', fit); app.addEventListener('focusin', (e) => { if (e.target.matches('#sheet .txt') && matchMedia('(pointer:coarse)').matches) { app.classList.add('kb'); fit(); } }); app.addEventListener('focusout', () => setTimeout(() => { if (!app.querySelector('#sheet .txt:focus')) { app.classList.remove('kb'); if (!app.hidden) stage.layout(); } }, 60));
  return { stage, shop, edit, toShop, open, float, takeIn: drawers.takeIn, saveWhole, say, ask, build, get drawer() { return drawer; }, get pump() { return pump; }, loaded() { stage.redraw(); if (drawer) pump?.soon(); } };
}
