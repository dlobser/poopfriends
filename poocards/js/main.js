// Card Shop: brings the modules together (CONTRACT.md section 3) and opens the first screen, or the card that was being worked on.
// Each module is asked for on its own; one that does not come is stood in for (js/ui/standins.js), so the page always opens.
// ?t=<template> ?size=<size> ?face=inR ?fresh (ignore what was saved) ?standins (use none of the real modules) ?mute (nothing to mute)
import { SIZE, SIZE_DEFAULT } from './core/catalog.js';
import { newCard, normalize, clone, uid } from './core/model.js';
import * as stand from './ui/standins.js';
import { useFonts } from './ui/fonts.js';
import { createStore } from './ui/store.js';
import { createUI } from './ui/index.js';
import { keep } from './ui/dom.js';

const q = new URLSearchParams(location.search), $ = (id) => document.getElementById(id), missing = [], fallen = [];
const bar = (p, words) => { $('veilbar').style.width = Math.round(p * 100) + '%'; if (words) $('veilline').textContent = words; };
let got = 0; const real = async (name, ask) => { if (q.has('standins')) return {}; try { try { return await ask(); } catch (e) { await new Promise((r) => setTimeout(r, 700)); return await ask(); } } catch (e) { missing.push(name); console.log('Card Shop: no ' + name + ' (' + e.message + ')'); return {}; } finally { bar(0.05 + 0.07 * ++got); } };

async function start() {
  const link = /[#&]c=([^&]+)/.exec(location.hash); bar(0.05, link ? 'A card is on its way' : 'Baking the friends');
  const [studioM, pictureM, fontsM, paintM, printM, templatesM, ioM, viewM] = await Promise.all([real('studio', () => import('./studio/index.js')), real('picture', () => import('./picture/index.js')), real('fonts', () => import('./picture/fonts.js')), real('paint', () => import('./paint/index.js')), real('print', () => import('./print/index.js')), real('templates', () => import('./templates/index.js')), real('io', () => import('./io/index.js')), real('view', () => import('./view/index.js'))]);
  const make = (name, m, fn, arg) => { try { if (m[fn]) return m[fn](arg); if (!q.has('standins') && !missing.includes(name)) missing.push(name); } catch (e) { fallen.push(name); console.error('Card Shop: ' + name + ' did not start', e); } return stand[fn](arg); };
  if (fontsM.fontStack) useFonts(fontsM); else if (pictureM.fontStack) useFonts(pictureM);
  let ui = null; const loaded = () => ui?.loaded();
  const studio = make('studio', studioM, 'createStudio', { onload: loaded }), io = make('io', ioM, 'createIO'), paint = make('paint', paintM, 'createPaint', { images: io.images }), picture = make('picture', pictureM, 'createPicture', { studio, images: io.images, paint });
  io.images.onload = loaded; const render = (card, faceId, w, h) => picture.render(card, faceId, w, h), print = make('print', printM, 'createPrint', { render }), templates = templatesM.TEMPLATES && templatesM.fromTemplate ? { TEMPLATES: templatesM.TEMPLATES, fromTemplate: templatesM.fromTemplate, SAYINGS: templatesM.SAYINGS || {} } : stand;
  let viewer = null; if (viewM.createViewer) try { viewer = viewM.createViewer({ render, io }); } catch (e) { fallen.push('view'); console.error('Card Shop: view did not start', e); }        // no stand-in: the Share drawer says so
  const store = createStore({ io, picture, createHistory: ioM.createHistory || stand.createHistory, trouble: (e) => ui.say(e?.message || 'This card could not be kept on this device. Save a file, so that it is not lost.', 9000, 'Save a file', async () => { const b = await io.file.save(store.card), { download } = await import('./ui/dom.js'); download(b, 'card.poocard'); }) });
  ui = createUI({ app: $('editor'), shopHost: $('shop'), over: $('over'), says: $('says'), store, studio, picture, paint, print, viewer, io, templates });
  io.onproblem = (m) => ui.say(m, 8000);

  // a slow clay oven does not keep the door shut for ever
  let p = 0.5; const creep = setInterval(() => { p += (0.96 - p) * 0.09; bar(p); }, 150); bar(p, link ? 'A card is on its way' : 'Baking the friends');
  try { await Promise.race([studio.ready, new Promise((r) => setTimeout(r, 25000))]); } catch (e) { fallen.push('studio'); console.error('Card Shop: the studio', e); } clearInterval(creep); bar(1);

  const size = SIZE[q.get('size')] ? q.get('size') : null, face = q.get('face') || 'front', last = q.has('fresh') || !keep.get('open', false) ? null : await io.cards.last?.();
  try { await io.tidy?.(); } catch (e) { console.log('Card Shop: old pictures were not cleared', e); }        // pictures no kept card uses; before any card is opened
  let card = null; if (link) try { card = await io.link.unpack(link[1]); } catch (e) { console.log('Card Shop: the link', e); }
  const got1 = !!card;                                     // it really came by a link; a broken link is not a reason to show the maker's own last card as somebody's
  if (!card && q.has('t')) { const t = q.get('t'); card = t === 'blank' ? newCard(size || SIZE_DEFAULT) : templates.TEMPLATES.some((x) => x.id === t) ? templates.fromTemplate(t, size || SIZE_DEFAULT) : null; }
  if (!card && last) try { card = await io.cards.load(last); } catch (e) { console.log('Card Shop: the last card could not be read', e); }
  const now = keep.get('now', null), hurried = !link && !q.has('t') && !q.has('fresh') && keep.get('open', false) && now?.faces && (!card || (now.id === card.id && now.changed > card.changed)); if (hurried) card = normalize(now);      // the page was closed before the last step was kept
  // somebody was sent this: the floating card is the whole page. Without the viewer it opens in the editor, so that it can still be read.
  let sent = null; const clean = () => { try { sent?.close(); } catch { /* gone */ } sent = null; try { viewer?.hush?.(); } catch { /* no sound */ } try { history.replaceState(null, '', location.pathname + location.search); } catch { /* a file page */ } };
  const mine = (c) => normalize({ ...clone(c), id: uid('c'), made: Date.now(), from: undefined });
  if (got1 && viewer) try { sent = viewer.open(card, document.body, { shared: true, io, onMake: () => { clean(); keep.set('open', false); ui.shop.show(); }, onEdit: () => { clean(); ui.edit(mine(card)); } }); } catch (e) { sent = null; fallen.push('view'); console.error('Card Shop: the sent card', e); }
  if (!sent && card) { ui.edit(got1 ? mine(card) : card, face, { fresh: !got1 && !hurried && card.id !== last }); if (hurried) store.save(); } else if (!sent) ui.shop.show();
  if (link && !got1) { clean(); ui.say('That link has no card in it.', 6000); }
  addEventListener('hashchange', () => { if (/[#&]c=/.test(location.hash)) location.reload(); });
  $('veil').classList.add('gone'); setTimeout(() => { $('veil').hidden = true; }, 400);
  if (!studio.ok && !studio.standin) ui.say('This browser cannot draw the clay friends (it has no WebGL 2). Words, paper cut-outs and backdrops still work.', 9000); else if ([...missing, ...fallen].some((m) => m !== 'view') && !q.has('standins')) ui.say('Part of the shop did not load. Open the page again to try once more.', 6000);

  window.app = {
    get card() { return store.card; }, get face() { return store.face; }, get sel() { return store.sel; }, get item() { return store.item; }, get drawer() { return ui.drawer; }, get missing() { return [...missing, ...fallen]; },
    select: (id) => store.select(id), setCard: (c, f) => ui.edit(c, f), open: (d) => ui.open(d), show: (f) => store.show(f), render: () => { ui.stage.layout(); ui.stage.now(); }, shop: () => ui.toShop(), float: () => ui.float(), viewer, get sent() { return sent; }, undo: () => store.undo(), redo: () => store.redo(), studio, picture, paint, print, io, templates, store, ui,
  };
}
start().catch((e) => { console.error(e); $('veilline').textContent = 'Something broke while opening. Try opening the page again.'; });
