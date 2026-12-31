// The card being worked on: the only copy of it. Everything that changes it goes through change(), which keeps the undo list and the saving
// going. The card is also written, as plain words, to localStorage ('now') with every step: that is instant, so a page closed in a hurry, or a
// store that was too slow, loses nothing (js/main.js takes whichever is newer). tell(what): 'card' something on it changed, 'sel' another thing is chosen, 'face' another side is shown, 'swap' it is another card
// altogether (or an older state of it).
import { clone, normalize, faceList, face as faceOf, FACE_IDS } from '../core/model.js';
import { canvas, keep } from './dom.js';

export function createStore({ io, createHistory, picture, trouble }) {
  const subs = new Set(), hist = createHistory(80); let pending = false, commitT = 0, saveT = 0, saving = null, touched = false, isNew = false, edited = false;
  const tell = (what) => { for (const f of subs) f(what); };
  const S = {
    card: null, face: 'front', sel: null, pair: false, on(f) { subs.add(f); }, tell,
    get item() { return S.sel && S.card ? faceOf(S.card, S.face).items.find((i) => i.id === S.sel) || null : null; },
    get items() { return S.card ? faceOf(S.card, S.face).items : []; },
    get canUndo() { return pending || !!hist.canUndo; }, get canRedo() { return !pending && !!hist.canRedo; }, get touched() { return touched; },
    /** a template exactly as it came, apart from its size: it can be laid out again for another one */
    get pristine() { return isNew && !edited && !!S.card?.from; },
    /** live: one of many small changes (a slider, a drag); they become one step of undo when commit() is called or things go quiet */
    change(fn, live = false, sizeOnly = false) { if (!sizeOnly) edited = true; fn(S.card, S.item); S.card.changed = Date.now(); touched = pending = true; clearTimeout(commitT); if (live) commitT = setTimeout(S.commit, 600); else S.commit(); tell('card'); },
    commit() { clearTimeout(commitT); if (!pending) return; pending = false; hist.push(clone(S.card)); keep.set('now', S.card); saveSoon(); tell('hist'); },
    select(id) { if (id === S.sel) return; S.commit(); S.sel = id; tell('sel'); },
    show(id, sel = null) { if (!S.card) return; if (!faceList(S.card).some((f) => f.id === id)) id = 'front'; if (id === S.face && sel === S.sel) return; S.commit(); S.face = id; S.sel = sel; tell('face'); },
    open(raw, face = 'front', { fresh = false } = {}) { S.close(); S.card = normalize(clone(raw)); touched = edited = false; isNew = fresh; S.sel = null; S.face = faceList(S.card).some((f) => f.id === face) ? face : 'front'; hist.clear(); hist.push(clone(S.card)); keep.set('now', S.card); if (fresh) saveSoon(50); io.cards.setLast?.(S.card.id); tell('swap'); },
    undo() { S.commit(); back(hist.undo()); }, redo() { if (!pending) back(hist.redo()); },
    /** leave this card. forget(): a template (or blank card) just taken and never changed is not kept; anything else is */
    close() { if (!S.card) return; S.commit(); clearTimeout(saveT); if (saveT) { saveT = 0; if (touched) save(); } },
    async forget() { keep.set('now', null); const c = S.card, drop = isNew && !touched; S.close(); isNew = false; if (c && drop) { await S.drop(c.id); } },
    /** throw a kept card away, and see that no late small picture brings it back */
    async drop(id) { todo.delete(id); await saving; last.delete(id); await io.cards.remove(id); },
    save, flush() { S.commit(); if (saveT) { clearTimeout(saveT); saveT = 0; return save(); } return saving; },
  };
  function back(c) {
    if (!c) return; const was = S.card, card = normalize(clone(c)); card.changed = Date.now(); S.card = card; touched = edited = true;      // undoing is a change too: it must win over what was kept before it
   
    const differs = (f) => JSON.stringify(was.faces[f]) !== JSON.stringify(card.faces[f]);
    if (!differs(S.face)) { const f = FACE_IDS.find(differs); if (f && faceList(card).some((x) => x.id === f)) { S.face = f; S.sel = null; } }     // show the side that changed
    if (!faceList(card).some((x) => x.id === S.face)) S.face = 'front';
    if (!S.item) S.sel = null; keep.set('now', S.card); saveSoon(); tell('swap');
  }
  const saveSoon = (ms = 700) => { clearTimeout(saveT); saveT = setTimeout(() => { saveT = 0; save(); }, ms); };
  function thumb(card) { const a = card.size.w / card.size.h, W = a >= 1 ? 280 : Math.round(280 * a), H = a >= 1 ? Math.round(280 / a) : 280, c = canvas(W, H); try { picture.draw(c.getContext('2d'), card, 'front', { w: W, h: H }); } catch (e) { console.log('Card Shop: no small picture', e); } return onPaper(c); }
  const onPaper = (c) => { const g = c.getContext('2d'); g.globalCompositeOperation = 'destination-over'; g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.globalCompositeOperation = 'source-over'; return c; };      // bare paper is see-through
  // the small picture is drawn with what is there, and once more when everything on it has arrived
  const better = async (card) => { const p = thumb(card), c = onPaper(await picture.render(card, 'front', p.width, p.height)); if (!todo.has(card.id) && last.get(card.id) === card.changed) await io.cards.save(card, c); };
  const last = new Map();
  const todo = new Map();                                                                 // cards waiting to be written, by id: a card left behind is still written
  function save() {
    todo.set(S.card.id, [clone(S.card), thumb(S.card)]);
    return saving ||= (async () => {
      while (todo.size) { const [id, [card, pic]] = todo.entries().next().value; todo.delete(id); try { await io.cards.save(card, pic); S.saved = card.changed; last.set(id, card.changed); clearTimeout(better.t); better.t = setTimeout(() => better(card).catch(() => {}), 900); } catch (e) { console.log('Card Shop: not saved', e); trouble?.(e); } }
      saving = null;
    })();
  }
  addEventListener('pagehide', () => { if (S.card) S.flush(); }); document.addEventListener('visibilitychange', () => { if (document.hidden && S.card) S.flush(); });
  return S;
}
