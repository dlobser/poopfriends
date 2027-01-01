// The library: a search box; groups (a folder each); in a big group a folder for every artist, closed until it is tapped; in a search every song
// that matches, flat. Only the rows in view exist: a library is one tall empty box and about twenty rows that are moved and written again as it scrolls.
import { el, esc, safely, later, setText, setHtml, setOn, setHidden, setAttr, coarse, juke, ICON } from './dom.js';

const WHAT = 'A song is a sound file (.mp3) with its words beside it: an .lrc or .cdg with the same name.', ONCE = 'A folder is read once; its list is kept.', FEW = 12;      // a group this small needs no artist folders
const count = (n) => n.toLocaleString('en-US'), songsN = (n) => (n === 1 ? '1 song' : `${count(n)} songs`);
/** "today 14:05", "yesterday 9:30", "12 Dec" */
function when(ms) {
  const d = new Date(ms), day = (x) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime(), ago = Math.round((day(new Date()) - day(d)) / 864e5), t = `${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`;
  return ago === 0 ? `today ${t}` : ago === 1 ? `yesterday ${t}` : d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', ...(ago > 300 ? { year: 'numeric' } : {}) });
}

export function createSongs({ app, toast, onAsk, onHelp }) {
  const S = () => app.songs || {};
  const node = el(`<section class="pf-slab po-page po-songs" aria-label="Songs">
    <div class="po-find"><label class="po-box">${ICON.find}<input type="text" inputmode="search" enterkeyhint="search" autocomplete="off" autocorrect="off" spellcheck="false" placeholder="Find a song" aria-label="Find a song"></label><button type="button" class="po-bare po-clear" aria-label="Clear" hidden>${ICON.close}</button>
      <div class="po-ways"><button type="button" class="pf-btn yel po-add" aria-label="Add a folder of songs">${ICON.folder}<span>Add songs</span></button><button type="button" class="pf-btn po-quiet po-open" aria-label="Open a saved list">${ICON.list}<span>Open a saved list</span></button><button type="button" class="pf-btn icon sky po-ask4" aria-label="Where do karaoke songs come from?" title="Where do karaoke songs come from?" aria-haspopup="dialog">${ICON.help}</button></div><input type="file" accept=".json,application/json" hidden></div>
    <p class="po-say po-tip" hidden></p>
    <div class="po-list" data-scrolls><div class="po-tall"></div></div></section>`);
  const input = node.querySelector('input'), openB = node.querySelector('.po-open'), fileIn = node.querySelector('input[type=file]'), clear = node.querySelector('.po-clear'), addB = node.querySelector('.po-add'), tip = node.querySelector('.po-tip'), list = node.querySelector('.po-list'), tall = node.querySelector('.po-tall');

  /* ---------------------------------------------------------------- what there is to show: a flat list of rows and where each begins */
  let rows = [], tops = new Float64Array(1), text = '', ask = null, asked = null, H = { song: 54, sub: 46, art: 48, head: 54, tool: 48, ask: 150, note: 60 }, names = [], built = 0, cost = 0, menu = null, canSave = false, place = 0;
  const artsOpen = new Set();      // the artists that are open, for this visit
  const open = (g) => { const o = app.save && app.save.groupsOpen; return !o || o[g.id] === undefined ? true : !!o[g.id]; };
  const song = (id) => safely(() => S().get(id), null) || { id, title: String(id), artist: '', kind: 'none' };
  const has = (f) => typeof S()[f] === 'function';
  /** the artists of a group, from the songs module; made here if it has none yet */
  let made = null, madeOf = null;
  function artists(g, all) {
    if (has('artists')) return safely(() => S().artists(g.id), null) || [];
    if (madeOf !== all) { madeOf = all; made = new Map(); for (const s of all) { let m = made.get(s.group); if (!m) made.set(s.group, m = new Map()); const k = (s.artist || '').toLowerCase(); let a = m.get(k); if (!a) m.set(k, a = { key: k, name: s.artist || '', ids: [] }); a.ids.push(s.id); } }
    const m = made.get(g.id); return m ? [...m.values()].sort((a, b) => !a.key - !b.key || a.name.localeCompare(b.name)) : [];
  }
  /** what can be done with a group: behind its three dots */
  const tools = (g) => [...(!g.needsFolder && !g.locked && !g.missing && g.saved && has('refresh') ? [['again', g.busy ? 'Reading the folder ...' : 'Read the folder again']] : []), ...(canSave ? [['save', 'Save the list to a file']] : []), ['drop', sure === g.id ? 'Sure? No file is deleted' : 'Take it off the list']];
  const keyOf = (r) => `${r.k === 'ask' || r.k === 'sub' ? 'song' : r.k}|${r.id || r.t}|${r.act || ''}`;
  /** keep: stay at the row that is at the top of the list now, whatever has come in above it */
  function build(keep) {
    const t0 = performance.now(), top = keep === true && !text && rows.length ? at(list.scrollTop) : -1, mark = top > 0 && rows[top] ? [keyOf(rows[top]), list.scrollTop - tops[top]] : null;
    built = t0; rows = []; let reading = false;
    const push = (id, k = 'song') => rows.push(ask === id ? { k: 'ask', id } : { k, id });
    const groups = safely(() => S().groups, []) || [], all = safely(() => S().list, []) || [];
    if (text) {
      const ids = safely(() => S().search(text), null) || plainSearch(all, text);
      rows.push({ k: 'note', t: ids.length ? `${songsN(ids.length)} found` : `Nothing here is called "${text}"` }); for (const id of ids) push(id);
    } else {
      for (const g of groups) {
        if (g.busy) reading = true;
        rows.push({ k: 'head', g, id: g.id });
        if (g.needsFolder || g.locked || g.missing) rows.push({ k: 'tool', g, id: g.id, act: 'unlock', t: g.needsFolder ? 'Choose its folder' : g.missing ? 'Look for the folder again' : 'Allow the folder again' });
        if (menu === g.id && !g.builtin) for (const [act, t] of tools(g)) rows.push({ k: 'tool', g, id: g.id, act, t });
        if (!open(g)) continue;
        const A = artists(g, all); let n = 0; for (const a of A) n += a.ids.length;
        if (A.length < 2 || n <= FEW) { for (const a of A) for (const id of a.ids) push(id); continue; }
        for (const a of A) { const key = `${g.id}|${a.key}`, o = artsOpen.has(key); rows.push({ k: 'art', id: key, a, o }); if (o) for (const id of a.ids) push(id, 'sub'); }
      }
      if (!all.length && !groups.length) rows.push({ k: 'note', t: 'No songs yet. Add a folder, or drop songs anywhere on this page.' });
    }
    if (ask && !rows.some((r) => r.k === 'ask')) ask = null;
    measure();
    if (mark) { const i = rows.findIndex((r) => keyOf(r) === mark[0]), y = i < 0 ? -1 : Math.round(tops[i] + mark[1]); if (y >= 0 && Math.abs(y - list.scrollTop) > 1) { list.scrollTop = y; paint(true); } }
    const own = groups.some((g) => !g.builtin), first = all.length > 0 && !(app.save && app.save.seen && app.save.seen.sang);
    if (reading && adding) busy(false);      // it is on the list and counting: another may be added
    setText(tip, reading ? ONCE + ' You can sing while it is read.' : (first ? 'Tap a song and the friends will sing it. ' : '') + (own ? '' : (first ? 'Then bring your own. ' : '') + WHAT + ' ' + ONCE)); setHidden(tip, !!text || (own && !first && !reading));
    cost = performance.now() - t0;
  }
  function plainSearch(all, q) { const w = q.toLowerCase().split(/\s+/); return all.filter((s) => { const t = `${s.title} ${s.artist}`.toLowerCase(); return w.every((x) => t.includes(x)); }).map((s) => s.id); }
  function measure() {
    tops = new Float64Array(rows.length + 1); for (let i = 0, y = 0; i < rows.length; i++) { tops[i] = y; y += H[rows[i].k]; tops[i + 1] = y; }
    tall.style.height = tops[rows.length] + 4 + 'px'; asked = null; paint(true);
  }

  /* ---------------------------------------------------------------- the rows in view */
  const pool = { song: [], sub: [], art: [], head: [], tool: [], note: [] }, live = new Map();       // row number -> its node
  const make = {
    song: () => { const n = el(`<div class="po-row"><button type="button" class="pf-item po-song"><span><b></b><small></small></span></button><button type="button" class="pf-btn icon mint po-plus"></button></div>`); n.main = n.firstChild; n.b = n.querySelector('b'); n.s = n.querySelector('small'); n.plus = n.lastChild; return n; },
    head: () => { const n = el(`<div class="po-row po-ghead"><button type="button" class="po-bare po-gname"><i></i><span><b></b><small></small></span></button><button type="button" class="po-bare po-gmore">${ICON.wait}</button></div>`); n.main = n.firstChild; n.i = n.querySelector('i'); n.b = n.querySelector('b'); n.s = n.querySelector('small'); n.x = n.lastChild; return n; },
    sub: () => { const n = make.song(); n.classList.add('is-sub'); return n; },
    art: () => { const n = el(`<div class="po-row"><button type="button" class="pf-item po-quiet po-art"><i></i><b></b><small></small></button></div>`); n.main = n.firstChild; n.i = n.querySelector('i'); n.b = n.querySelector('b'); n.s = n.querySelector('small'); return n; },
    tool: () => { const n = el(`<div class="po-row"><button type="button" class="pf-btn sm po-tool"></button></div>`); n.main = n.firstChild; return n; },
    note: () => el('<p class="po-row po-note"></p>'),
  };
  const fill = {
    sub(n, r, on, queued) { fill.song(n, r, on, queued, true); },
    song(n, r, on, queued, sub) {
      if (n._id !== r.id || n._b !== built) {
        const s = song(r.id); n._id = r.id; n._b = built; setText(n.b, s.title || 'A song'); const none = s.kind === 'none' ? 'no words' : ''; setText(n.s, sub ? none : [s.artist, none].filter(Boolean).join(' - ') || ' '); setHidden(n.s, sub && !none);
        setAttr(n.main, 'aria-label', `Sing ${s.title}${s.artist ? ', ' + s.artist : ''} now`); setAttr(n.plus, 'aria-label', `Put ${s.title} in the queue`); setAttr(n.plus, 'title', 'Put it in the queue');
      }
      setOn(n.main, 'on', on === r.id); setHtml(n.plus, queued.has(r.id) ? ICON.tick : ICON.plus); setOn(n.plus, 'is-in', queued.has(r.id));
    },
    head(n, r) {
      const g = r.g, o = open(g), N = g.count || 0; setText(n.b, g.name || 'Songs'); setHtml(n.i, o ? ICON.down : ICON.right); setOn(n, 'is-busy', g.busy);
      setText(n.s, g.busy ? `reading the folder: ${g.found ? count(g.found) + ' found' : 'looking'}${N ? `, ${count(N)} ready` : ''}` : [songsN(N), g.missing ? 'the folder is not there now' : g.needsFolder ? 'from a saved list' : g.saved ? `saved ${when(g.saved)}` : ''].filter(Boolean).join(', '));
      setAttr(n.main, 'aria-expanded', o); setAttr(n.main, 'title', g.saved ? `${g.name}: list saved ${when(g.saved)}` : g.name || 'Songs'); setHidden(n.x, g.builtin); setAttr(n.x, 'aria-expanded', menu === g.id); setOn(n.x, 'is-open', menu === g.id); setAttr(n.x, 'aria-label', `More for ${g.name}`);
    },
    art(n, r) { setText(n.b, r.a.name || 'No artist named'); setText(n.s, String(r.a.ids.length)); setHtml(n.i, r.o ? ICON.down : ICON.right); setAttr(n.main, 'aria-expanded', r.o); setAttr(n.main, 'aria-label', `${r.a.name || 'Songs with no artist'}: ${songsN(r.a.ids.length)}`); setOn(n.main, 'is-open', r.o); },
    tool(n, r) { const b = n.main; setText(b, r.t); setOn(b, 'yel', r.act === 'unlock'); setOn(b, 'teal', r.act !== 'unlock' && !(r.act === 'drop' && sure === r.id)); setOn(b, 'pink', r.act === 'drop' && sure === r.id); b.disabled = r.act === 'again' && !!r.g.busy; },
    note(n, r) { setText(n, r.t); },
  };
  let from = 0, to = 0, view = 0;
  const at = (y) => { let a = 0, b = rows.length; while (a < b) { const m = (a + b) >> 1; if (tops[m + 1] <= y) a = m + 1; else b = m; } return a; };
  function paint(all) {
    const y = list.scrollTop, h = view || (view = list.clientHeight) || 400, a = Math.max(0, at(y) - 5), b = Math.min(rows.length, at(y + h) + 6);
    if (!all && a === from && b === to) return; from = a; to = b;
    const on = app.now && app.now.song ? app.now.song.id : null, queued = new Set((app.queue || []).map((q) => q.id));
    for (const [i, n] of live) if (i < a || i >= b || !rows[i] || n._k !== rows[i].k) { live.delete(i); if (n._k === 'ask') n.remove(); else { n.style.display = 'none'; pool[n._k].push(n); } }
    for (let i = a; i < b; i++) {
      const r = rows[i]; let n = live.get(i);
      if (!n) { n = r.k === 'ask' ? askNode : pool[r.k].pop(); if (!n) { n = make[r.k](); } n._k = r.k; if (n.parentNode !== tall) tall.append(n); n.style.display = ''; live.set(i, n); }
      n._r = r; const top = tops[i]; if (n._y !== top) { n._y = top; n.style.transform = `translateY(${top}px)`; } if (n._hh !== H[r.k]) { n._hh = H[r.k]; n.style.height = H[r.k] + 'px'; }
      if (r.k === 'ask') fillAsk(r.id); else fill[r.k](n, r, on, queued);
    }
    clearTimeout(tidyT); tidyT = setTimeout(tidy, 160);
  }
  // the rows are reused, so they lie in the page in any order: put them right once it is quiet, for the Tab key and for screen readers
  let tidyT = 0;
  const tidy = () => { if (tall.contains(document.activeElement)) return; let k = 0; for (const i of [...live.keys()].sort((a, b) => a - b)) { const n = live.get(i); if (tall.children[k] !== n) tall.insertBefore(n, tall.children[k] || null); k++; } };
  list.addEventListener('scroll', () => paint(false), { passive: true });

  /* ---------------------------------------------------------------- who is singing? asked in the song's own place */
  const askNode = el(`<form class="po-row po-ask"><div class="po-askin"><p><b></b></p><div class="po-askrow"><input type="text" maxlength="40" autocomplete="off" enterkeyhint="done" placeholder="Who is singing?" aria-label="Who is singing?"><button class="pf-btn mint">Queue it</button><button type="button" class="po-bare po-no" aria-label="Never mind">${ICON.close}</button></div><div class="po-names"></div></div></form>`);
  const askIn = askNode.querySelector('input');
  function fillAsk(id) { if (asked === id) return; asked = id; setText(askNode.querySelector('b'), song(id).title); setHtml(askNode.querySelector('.po-names'), names.map((n) => `<button type="button" class="po-bare">${esc(n)}</button>`).join('') || '<small>No name needed: just press Queue it.</small>'); }
  function startAsk(id) {
    ask = id; askIn.value = ''; build(); keepAsk(); if (!coarse()) askIn.focus({ preventScroll: true }); if (onAsk) onAsk();      // under a finger the keyboard waits until the box is tapped: a name is a choice
  }
  function keepAsk() { const i = rows.findIndex((r) => r.k === 'ask'); if (i < 0) return; const y = list.scrollTop, h = list.clientHeight; if (tops[i + 1] > y + h) list.scrollTop = tops[i + 1] - h + 6; if (tops[i] < list.scrollTop) list.scrollTop = tops[i]; paint(true); }
  function endAsk() { if (!ask) return; ask = null; build(); }
  function put(by) {
    const id = ask; by = String(by || '').trim(); endAsk(); if (!id) return;
    if (by) names = [by, ...names.filter((n) => n.toLowerCase() !== by.toLowerCase())].slice(0, 4);
    const had = (app.queue || []).length; safely(() => app.enqueue(id, by)); const n = (app.queue || []).length;
    toast(n > had ? `${by ? by + ' is' : 'It is'} number ${n} in the queue` : by ? `${by} is on now` : 'Nobody was waiting: on it goes');      // with an empty stage main starts it at once
  }
  askNode.addEventListener('submit', (e) => { e.preventDefault(); askIn.blur(); put(askIn.value); });
  askNode.addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; if (b.classList.contains('po-no')) endAsk(); else if (b.closest('.po-names')) put(b.textContent); });
  askIn.addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.stopPropagation(); endAsk(); } });

  /* ---------------------------------------------------------------- presses */
  let sure = null, sureT = 0, held = null;
  // A song that arrives while a finger is down would move the rows under it: what was pressed is what counts, and the list waits for the finger.
  const rowOf = (e) => { const n = e.target.closest('.po-row'); return n ? n._r : null; };
  tall.addEventListener('pointerdown', (e) => { held = rowOf(e); });
  for (const t of ['pointerup', 'pointercancel']) window.addEventListener(t, () => setTimeout(() => { held = null; }, 60), true);
  tall.addEventListener('click', (e) => {
    const b = e.target.closest('button'), n = b && b.closest('.po-row'), r = (e.detail && held) || (n && n._r); held = null; if (!n || !r) return;
    if (r.k === 'song' || r.k === 'sub') { if (b === n.plus) startAsk(r.id); else sing(r.id); }
    if (r.k === 'art') { if (!artsOpen.delete(r.id)) artsOpen.add(r.id); build(); }
    if (r.k === 'head') {
      if (b === n.x) { menu = menu === r.id ? null : r.id; sure = null; canSave = !!menu && has('exportList') && !!safely(() => S().exportList(r.id), null); build(); const i = rows.findIndex((q) => q.k === 'head' && q.id === r.id); if (menu) show(i, i + 4); return; }
      if (app.save) { (app.save.groupsOpen = app.save.groupsOpen || {})[r.id] = !open(r.g); safely(() => app.saveSoon()); } build();
    }
    if (r.k === 'tool') tool(r.act, r.g);
  });
  /** scroll just far enough that rows a to b can be seen */
  function show(a, b) { if (a < 0) return; b = Math.min(b, rows.length); const y = list.scrollTop, h = list.clientHeight; if (tops[b] > y + h) list.scrollTop = Math.min(tops[a], tops[b] - h + 6); else if (tops[a] < y) list.scrollTop = tops[a]; paint(true); }
  function tool(act, g) {
    if (act === 'unlock') later(() => S().unlock(g.id), false).then((ok) => { const v = (safely(() => S().groups, []) || []).find((q) => q.id === g.id) || g; if (!ok) toast(v.wrongFolder ? `That folder does not hold these songs. Choose the folder called ${v.name}.` : g.needsFolder ? 'No folder was chosen. The list stays' : g.missing ? 'The folder is still not there. Is the drive on?' : 'The browser still keeps that folder shut', null, 5000); build(true); });
    if (act === 'again') {
      menu = null; later(() => S().refresh(g.id), false).then((ok) => { const v = (safely(() => S().groups, []) || []).find((q) => q.id === g.id); toast(ok ? `${g.name} was read again: ${songsN((v && v.count) || 0)}` : 'The folder could not be read. The old list stays', null, 5000); build(true); });
      toast('Reading it again. The old list stays up meanwhile', null, 4000); build(true);
    }
    if (act === 'save') {
      const f = safely(() => S().exportList(g.id), null); if (!f || !f.text) { toast('There is no list to save yet'); return; }
      const u = URL.createObjectURL(new Blob([f.text], { type: 'application/json' })), a = el('<a hidden></a>'); a.href = u; a.download = f.name || 'songs.pooraoke.json'; node.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 20000);
      menu = null; build(true); toast(`Saved as ${a.download}`, null, 5000);
    }
    if (act === 'drop') {
      if (sure !== g.id) { sure = g.id; clearTimeout(sureT); sureT = setTimeout(() => { sure = null; build(true); }, 3500); build(true); return; }
      sure = menu = null; safely(() => S().remove(g.id)); build(true);
    }
  }
  /** a list somebody saved: its songs show at once, the folder is asked for when one is sung */
  async function openList(file) {
    if (!has('importList')) { toast('Saved lists cannot be opened yet'); return; }
    try {
      const g = await S().importList(await file.text()); input.value = ''; find(); build();
      if (g) { toast(`${songsN(g.count || 0)} from ${g.name}`, null, 4000); const i = rows.findIndex((r) => r.k === 'head' && r.id === g.id); if (i >= 0) { list.scrollTop = tops[i]; paint(true); } }
    } catch (e) { toast((e && e.message) || 'That file could not be read', null, 7000); }
  }
  node.querySelector('.po-ask4').addEventListener('click', () => onHelp && onHelp());
  openB.addEventListener('click', () => fileIn.click());
  fileIn.addEventListener('change', () => { const f = fileIn.files[0]; fileIn.value = ''; if (f) openList(f); });
  /** Sings it now. Somebody who was in the middle of a song can have the stage back: a thumb slips easily at a party. */
  function sing(id) {
    const w = app.now || {}, was = w.song && w.playing && !juke(w) && w.t > 8 && w.song.id !== id ? { id: w.song.id, by: w.song.by, title: w.song.title, t: w.t } : null;
    if (app.save && !(app.save.seen || {}).sang) { (app.save.seen = app.save.seen || {}).sang = 1; safely(() => app.saveSoon()); build(); }
    safely(() => app.sing(id)); if (was) toast(`${was.title} was stopped`, { label: 'Go back to it', run() { back = was; safely(() => app.sing(was.id, was.by)); } });
  }
  let back = null;
  /** main says a song is running: if it is the one we went back to, carry on from where it was */
  function started() { const n = app.now || {}; if (back && n.song && n.song.id === back.id && n.playing) { const t = back.t; back = null; safely(() => app.seek(t)); } }

  let findT = 0;
  const find = () => {
    const t = input.value.trim(), was = text; setHidden(clear, !input.value); if (t === was) return; if (!was) place = list.scrollTop;
    text = t; ask = null; if (t) list.scrollTop = 0; build(); if (!t) { list.scrollTop = place; paint(true); }      // the folders come back as they were, and where they were
  };
  input.addEventListener('input', () => { clearTimeout(findT); findT = setTimeout(find, 70); });
  input.addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.stopPropagation(); if (input.value) { input.value = ''; find(); } else input.blur(); } if (e.key === 'Enter') { clearTimeout(findT); find(); input.blur(); } });
  clear.addEventListener('click', () => { input.value = ''; find(); if (!coarse()) input.focus(); });

  let adding = false;
  const busy = (on) => { adding = on; addB.disabled = on; setText(addB.lastElementChild, on ? 'Looking ...' : 'Add songs'); };
  async function add(how) {
    if (adding) { toast('Still looking in the last folder'); return; } if (!S().addFolder) { toast('The song library is not here yet'); return; } busy(true);
    try { const g = await how(); if (g) toast(g.count ? `${songsN(g.count)} from ${g.name}` : `No songs in there. ${WHAT}`, null, g.count ? 3000 : 8000); } catch (e) { if (!e || e.name !== 'AbortError') toast('That folder could not be read', null, 5000); }
    busy(false); build();
  }
  addB.addEventListener('click', () => add(() => S().addFolder()));

  let libT = 0;
  return {
    node, input, started, endAsk, get rows() { return rows.length; }, get drawn() { return live.size; },
    /** the library changed. While a folder is being read this comes many times a second */
    library() { if (libT) return; const go = () => { libT = 0; if (held) libT = setTimeout(go, 120); else build(true); }; libT = setTimeout(go, Math.min(1500, 90 + cost * 8)); },
    refresh: () => paint(true),
    drop(d) {
      const F = [...(d.files || [])], lists = F.filter((f) => /\.json$/i.test(f.name)); for (const f of lists) openList(f);
      if (!lists.length || F.length > lists.length) add(() => S().addFiles(d.items && d.items.length ? d.items : d.files));
    },
    layout(fs, roomy) { const k = roomy ? 1.06 : 1; H = { song: Math.round(fs * 3.4 * k), sub: Math.round(fs * 2.95 * k), art: Math.round(fs * 3 * k), head: Math.round(fs * 3.5), tool: Math.round(fs * 2.9 * k), ask: Math.round(fs * 9.4), note: Math.round(fs * 3) }; view = 0; measure(); if (ask) keepAsk(); },
    build,
  };
}
