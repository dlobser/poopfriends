// The script box: a real <textarea> with a mirror of its lines behind it (the lit line, the wavy underlines, the ghost hint, and where the caret
// is on screen), the completion list (at the caret with a mouse, a row of chips with fingers) and the strip that says what is wrong with a line.
//
// The text area grows with its text and a box around it scrolls, so mirror and text can never slide apart.
// Every change made for the typist goes through execCommand('insertText'), which is what keeps the browser's own undo working;
// setRangeText is only the fallback where that is refused (there undo loses that one step).
import { el, esc, clamp, coarse, safely, setText, setOn, setHidden, ICON } from './dom.js';

const NO = Object.freeze({ from: 0, to: 0, options: [], expects: '', whole: false });
const KINDS = { friend: 'Friends', verb: 'Does', act: 'Does', poop: 'Poops', place: 'Where', edge: 'Where', prop: 'Things', camera: 'Camera', line: 'Lines' }, MANY = 9, BEST = 7;
const headOf = (q) => KINDS[q.kind] || 'More';
/** Choices as they are shown: [{ head, items: [option] }]. A finished line has what may be added, then what could stand there instead; a long list is
 *  grouped by kind, in the order the kinds turn up; the best few guesses stay on top of it when they are of several kinds. */
function grouped(options, whole) {
  const parts = whole ? [['You can add', options.filter((q) => q.optional)], ['Or instead', options.filter((q) => !q.optional)]] : [['', options]], out = [];
  for (const [title, list] of parts) {
    if (!list.length) continue; const by = new Map(), kinds = new Set(list.map(headOf)).size; let top = list.slice(0, BEST), mixed = list.length > MANY * 2 && new Set(top.map(headOf)).size > 1;
    if (whole && list.length > MANY && kinds > 1) { const n = {}, each = Math.max(1, Math.floor(BEST / kinds)); top = list.filter((q) => (n[headOf(q)] = (n[headOf(q)] || 0) + 1) <= each); mixed = true; }      // where, how fast and how long all show at once
    if (mixed) by.set('', top);
    if (list.length > MANY) for (const q of mixed ? list.filter((o) => !top.includes(o)) : list) { const h = headOf(q); by.set(h, [...(by.get(h) || []), q]); } else by.set('', list);
    let first = true; for (const [h, items] of by) { out.push({ head: by.size > 1 ? h : '', title: first ? title : '', items }); first = false; }
  }
  return out;
}

/** o: { app, root, chipsMode(), onText(text), fresh(), onPlay(how), onFocus(on) }. fresh(): the program, up to date with the text. */
export function createEditor(o) {
  const { app, root } = o;
  const box = el(`<section class="pf-slab sunk ps-box" aria-label="The script">
    <p class="pf-toast yel ps-note" hidden></p>
    <div class="ps-scroll" data-scrolls><div class="ps-paper"><div class="ps-mirror" aria-hidden="true"></div>
      <textarea class="ps-text" aria-label="The script, one direction a line" aria-autocomplete="list" aria-controls="ps-list" spellcheck="false" autocomplete="off" autocorrect="off" autocapitalize="sentences" data-gramm="false" enterkeyhint="enter"></textarea></div></div>
    <div class="ps-next"><span></span><div class="ps-nextrow" data-scrolls></div><button type="button" class="ps-bare ps-all" data-all hidden>All of them</button></div>
    <div class="ps-err" data-scrolls role="status" hidden></div></section>`);
  const list = el('<div class="pf-scroll ps-list" id="ps-list" role="listbox" aria-label="What can come next" data-scrolls hidden></div>');
  const chips = el(`<div class="ps-chips" hidden><div class="ps-chiprow" data-scrolls></div><button type="button" class="pf-btn icon ps-round ps-quiet" data-chip="hide" aria-label="Put the keyboard away">${ICON.down}</button></div>`);
  const row = chips.firstElementChild;
  root.append(list);
  const ta = box.querySelector('textarea'), mirror = box.querySelector('.ps-mirror'), scroll = box.querySelector('.ps-scroll'), strip = box.querySelector('.ps-err'), nextN = box.querySelector('.ps-next'), nextRow = box.querySelector('.ps-nextrow');

  let text = '', lines = [''], divs = [], st = NO, stFor = null;
  let open = false, onPurpose = false, chain = false, sel = -1, hushed = -1;          // chain: a choice was just taken, so Tab goes on, over the end of the line too. hushed: the line on which Escape closed the list, until the next space or line
  let own = false, known = [0, 0], tookAt = 0, typing = -1, typingT = 0, program = null, litLine = -1, touched = 0;

  /* ------------------------------------------------------------ where things are */
  const lineAt = (pos) => { let n = 0, i = -1; while ((i = text.indexOf('\n', i + 1)) !== -1 && i < pos) n++; return n; };
  const startOf = (n) => { let p = 0; for (let i = 0; i < n && i < lines.length; i++) p += lines[i].length + 1; return Math.min(p, text.length); };
  const caret = () => ta.selectionEnd;
  const focused = () => document.activeElement === ta;
  /** The caret's rectangle on screen at a position in the text, measured on the mirror. */
  function rectAt(pos) {
    const n = lineAt(pos), d = divs[n]; if (!d) return ta.getBoundingClientRect();
    const col = pos - startOf(n), node = d.firstChild;
    if (node && node.nodeType === 3 && col > 0) {
      const r = document.createRange(), c = Math.min(col, node.length); r.setStart(node, c - 1); r.setEnd(node, c);
      const rs = r.getClientRects(), q = rs[rs.length - 1]; if (q) return { left: q.right, top: q.top, bottom: q.bottom };
    }
    const q = d.getBoundingClientRect(), lh = parseFloat(getComputedStyle(d).lineHeight) || q.height;
    return { left: q.left + parseFloat(getComputedStyle(d).paddingLeft || 0), top: q.top, bottom: q.top + lh };
  }
  function showPos(pos, pad = 10) {
    const r = rectAt(pos), b = scroll.getBoundingClientRect();
    if (r.bottom > b.bottom - pad) scroll.scrollTop += r.bottom - b.bottom + pad; else if (r.top < b.top + pad) scroll.scrollTop -= b.top + pad - r.top;
  }

  /* ------------------------------------------------------------ the mirror */
  function paint() {
    text = ta.value; lines = text.split('\n');
    while (divs.length > lines.length) divs.pop().remove();
    while (divs.length < lines.length) { const d = document.createElement('div'); d._s = null; divs.push(d); mirror.append(d); }
    for (let i = 0; i < lines.length; i++) { const d = divs[i]; if (d._s !== lines[i]) { d._s = lines[i]; if (lines[i]) d.textContent = lines[i]; else d.innerHTML = '<br>'; } }
    marks();
  }
  function marks() {
    const cl = lineAt(caret()), P = program && program.lines, f = focused();
    for (let i = 0; i < divs.length; i++) {
      const l = P && P[i], bad = !!l && l.text === lines[i] && isBad(l) && i !== typing;
      setOn(divs[i], 'is-bad', bad); setOn(divs[i], 'is-lit', i === litLine); setOn(divs[i], 'is-here', i === cl && f);
      const ghost = !lines[i].trim() && (i === cl && f || !text.trim() && i === 0) ? st.expects || 'a friend, camera, a thing, wait ...' : '';
      if (divs[i]._g !== ghost) { divs[i]._g = ghost; if (ghost) divs[i].dataset.ghost = ghost + (o.chipsMode() || !f ? '' : '   (Ctrl + Space)'); else delete divs[i].dataset.ghost; }
    }
  }
  const isBad = (l) => l.kind === 'error' || !!l.error;

  /* ------------------------------------------------------------ changing the text without upsetting undo or the caret */
  function replace(from, to, s) {
    const before = ta.value, want = before.slice(0, from) + s + before.slice(to), had = focused(), prev = document.activeElement;
    if (want === before) { ta.setSelectionRange(from + s.length, from + s.length); known = [from + s.length, from + s.length]; return; }
    own = true;
    try {
      if (!had) { ta.inputMode = coarse() ? 'none' : 'text'; ta.focus({ preventScroll: true }); }      // 'none': fingers get no keyboard they did not ask for
      ta.setSelectionRange(from, to);
      try { if (s) document.execCommand('insertText', false, s); else document.execCommand('delete'); } catch { /* the fallback below */ }
      if (ta.value === before) ta.setRangeText(s, from, to, 'end'); else if (ta.value !== want) ta.value = want;
      const p = from + s.length; ta.setSelectionRange(p, p); known = [p, p];
      if (!had && coarse()) { ta.blur(); ta.inputMode = 'text'; if (prev && prev !== document.body && prev.isConnected) prev.focus({ preventScroll: true }); }
    } finally { own = false; }
    typing = -1; touched = performance.now(); paint(); showPos(caret()); o.onText(text); strips();
  }
  /** A whole new text for the same film (a panel changed a line of it): only what differs is replaced, as one step of undo; the caret stays with its words. */
  function setAll(next, caretTo) {
    const a = ta.value, b = String(next); if (a === b) return;
    let i = 0, e = 0; const m = Math.min(a.length, b.length), low = (c) => c >= 0xdc00 && c <= 0xdfff;
    while (i < m && a.charCodeAt(i) === b.charCodeAt(i)) i++;
    if (i && (low(a.charCodeAt(i)) || low(b.charCodeAt(i)))) i--;
    while (e < m - i && a.charCodeAt(a.length - 1 - e) === b.charCodeAt(b.length - 1 - e)) e++;
    if (e && low(a.charCodeAt(a.length - e))) e--;
    const c = caret(), end = a.length - e, scr = scroll.scrollTop;
    replace(i, end, b.slice(i, b.length - e));
    const p = caretTo != null ? caretTo : c <= i ? c : c >= end ? c + b.length - a.length : Math.min(b.length - e, c);
    ta.setSelectionRange(p, p); known = [p, p]; if (caretTo == null) scroll.scrollTop = scr;
    shut(); ask(); marks();
  }
  function load(t) {
    ta.value = String(t == null ? '' : t); const p = ta.value.length; ta.setSelectionRange(p, p); known = [p, p];
    typing = -1; litLine = -1; program = null; shut(); paint(); ask(); marks(); scroll.scrollTop = 0; strips();
  }

  /* ------------------------------------------------------------ completion */
  /** What the script module offers at a place in the text, in the order it is shown. Its own "next line" choice is left out: Enter and the buttons do that. */
  function query(c) {
    const r = safely(() => app.script.complete(text, c), null); if (!r || !Array.isArray(r.options)) return { ...NO, from: c, to: c, groups: [] };
    const from = clamp(r.from | 0, 0, c), to = clamp(r.to == null ? c : r.to | 0, c, text.length), span = text.slice(from, to), whole = r.whole === true;
    let list = r.options.filter((q) => q && typeof q.text === 'string' && q.text.trim() && q.text !== span && !q.text.endsWith('\n')).slice(0, 200);
    if (whole && from < c && /anything you like/.test(r.expects)) list = [];      // somebody's own words are not half of a choice
    list = list.map((q) => { const label = String(q.label || q.text), adds = whole && !!span && label.toLowerCase().startsWith(span.toLowerCase() + ' '); return { ...q, optional: whole && !!q.optional, show: adds ? label.slice(span.length + 1) : label }; });
    const groups = grouped(list, whole);
    return { from, to, whole, expects: String(r.expects || ''), groups, options: groups.flatMap((g) => g.items) };
  }
  /** The same at the caret. Kept in st; asked again whenever the text or the caret moved. */
  function ask() {
    const c = caret(), key = c + '|' + text; if (key === stFor) return st; stFor = key;
    st = ta.selectionStart !== c ? { ...NO, from: c, to: c, groups: [] } : query(c); return st;
  }
  const line = () => lines[lineAt(caret())] || '';
  const lineOk = (n) => { const p = o.fresh(), l = p && p.lines && p.lines[n]; return !!l && !isBad(l) && l.kind !== 'blank'; };
  function shut() { open = false; onPurpose = false; chain = false; sel = -1; setHidden(list, true); ta.removeAttribute('aria-activedescendant'); hints(); }
  /** One list as HTML: headings between the groups, `item(q, i)` for each choice. */
  const listed = (S, item, heading) => { let i = 0; return (S.groups || []).map((g) => (g.title ? heading(g.title, 'is-title') : '') + (g.head ? heading(g.head, '') : '') + g.items.map((q) => item(q, i++)).join('')).join(''); };
  const optionRow = (q, i) => `<div role="option" id="ps-o${i}" data-i="${i}" class="ps-opt k-${esc(q.kind || 'word')} ${q.optional ? 'is-extra' : ''}"><i></i><b>${esc(q.show)}</b>${q.hint ? `<small>${esc(q.hint)}</small>` : ''}${i === 0 ? '<kbd class="pf-key">Tab</kbd>' : ''}</div>`;
  const chip = (q, i) => `<button type="button" class="pf-btn ps-chip k-${esc(q.kind || 'word')} ${q.optional ? 'is-extra' : ''}" data-i="${i}" ${q.hint ? `title="${esc(q.hint)}"` : ''}>${esc(q.show)}</button>`;
  const small = (h, c) => `<span class="ps-sub ${c}">${esc(h)}</span>`;
  function draw() {
    if (o.chipsMode()) { setHidden(list, true); drawChips(); return; }
    setHidden(list, !open); hints(); if (!open) return;
    list.innerHTML = (st.whole ? '<div class="ps-done">This line works<span><kbd class="pf-key">Enter</kbd> next line</span></div>' : '') + listed(st, optionRow, (h, c) => `<div class="ps-lhead ${c}" role="presentation">${esc(h)}</div>`); list.scrollTop = 0; aim(sel); place();
  }
  function place() {
    if (!open || list.hidden) return;
    const r = rectAt(st.from), R = root.getBoundingClientRect(), w = list.offsetWidth, h = list.offsetHeight, below = R.bottom - r.bottom - 10;
    list.style.left = clamp(r.left - R.left - 14, 6, Math.max(6, R.width - w - 6)) + 'px';
    list.style.top = (below >= h || below > r.top - R.top ? r.bottom - R.top + 6 : r.top - R.top - h - 6) + 'px';
  }
  function aim(i) {
    sel = i; const at = i < 0 && st.whole ? -1 : Math.max(0, i), all = list.querySelectorAll('[data-i]');      // nothing is lit under a finished line: Enter takes nothing there
    all.forEach((d, k) => { d.classList.toggle('is-on', k === at); d.setAttribute('aria-selected', k === at); });
    const d = all[at]; if (!d) { ta.removeAttribute('aria-activedescendant'); return; } ta.setAttribute('aria-activedescendant', d.id);
    const top = at === 0 ? 0 : d.offsetTop - 6, end = d.offsetTop + d.offsetHeight + 6;
    if (top < list.scrollTop) list.scrollTop = top; else if (end > list.scrollTop + list.clientHeight) list.scrollTop = end - list.clientHeight;
  }
  let chipKey = '';
  function drawChips() {
    const n = lineAt(caret()), ready = !!line().trim() && lineOk(n), key = st.options.map((q) => q.text + q.show).join('|') + st.whole + ready + !!line().trim();
    if (key === chipKey) return; chipKey = key;
    const next = line().trim() ? `<button type="button" class="pf-btn teal ps-chip is-next" data-chip="next" aria-label="New line">${ICON.enter}<span>New line</span></button>` : '';
    row.innerHTML = (ready ? next : '') + listed(st, chip, small) + (ready ? '' : next);
    row.scrollLeft = 0;
  }
  /** The row under the script, with a mouse: what can come next, or be added to a finished line, without typing a letter. It keeps its place while the list
   *  at the caret is open (that says the same), so nothing jumps. */
  let hint = NO, hintKey = '';
  function hints() {
    const on = !o.chipsMode(); setHidden(nextN, !on); if (!on) return; setOn(nextN, 'is-away', open); if (open) return;
    const n = lineAt(caret()), blank = !line().trim(), end = startOf(n) + lines[n].length; hint = caret() === end ? ask() : query(end);
    if (!hint.whole && caret() !== end) hint = ask();      // in the middle of a line that does not work: what belongs right there
    const free = !hint.whole && !blank && lineOk(n); if (free) hint = { ...NO, whole: true, from: end, to: end, groups: [] };      // a note to oneself (#): nothing to add, nothing missing
    const title = hint.whole ? hint.options.length ? 'You can add' : 'This line works. Enter starts the next one.' : !hint.options.length ? blank ? '' : 'In your own words' : blank ? 'Start with' : 'Next', key = title + hint.from + '|' + hint.options.map((q) => q.text + q.show).join('|');
    if (key === hintKey) return; hintKey = key; setText(nextN.firstElementChild, title);
    let i = 0; nextRow.innerHTML = (hint.groups || []).map((g) => (g.title === 'Or instead' ? small('or', '') : '') + g.items.map((q) => chip(q, i++)).join('')).join(''); nextRow.scrollLeft = 0; setHidden(nextN.lastElementChild, hint.options.length < 6);
  }
  nextN.addEventListener('mousedown', (e) => e.preventDefault());
  nextRow.addEventListener('wheel', (e) => { if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) { nextRow.scrollLeft += e.deltaY; e.preventDefault(); } }, { passive: false });
  nextN.addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return; ta.focus({ preventScroll: true });
    if (b.dataset.all != null) { const n = lineAt(caret()), end = startOf(n) + lines[n].length; if (hint.whole && caret() !== end) { ta.setSelectionRange(end, end); known = [end, end]; } suggest('purpose'); } else take(+b.dataset.i, hint);
  });
  /** Look again and show it. why: 'type' (opens the list), 'purpose' (Ctrl + Space), 'took', 'quiet' (never opens it). */
  function suggest(why) {
    ask();
    const n = lineAt(caret()), has = st.options.length > 0;
    if (why === 'purpose') { hushed = -1; onPurpose = true; open = has; } else if (why === 'took') { onPurpose = false; chain = true; open = has; } else if (why === 'type') open = has && !!line().trim() && hushed !== n;
    else open = open && has;
    sel = -1; draw(); if (!open) { shut(); if (o.chipsMode()) drawChips(); }
    marks();
  }
  /** Take a choice: ordinary text, inserted as if typed. */
  function take(i, from) {
    const S = from || ask(), q = S.options[i]; if (!q) return;
    let to = S.to, s = q.text; if (s.endsWith(' ') && text[to] === ' ') to++;
    replace(S.from, to, s); tookAt = performance.now(); typing = lineAt(caret()); later(); strips(); suggest('took');
  }
  function newLine() {
    const n = lineAt(caret()), end = startOf(n) + lines[n].length;
    replace(end, end, '\n'); suggest('quiet');
  }
  const canTake = () => st.options.length > 0 && (o.chipsMode() ? !!line().trim() : open && (onPurpose || chain || sel >= 0 || !!line().trim()));
  // On a finished line Enter only ever starts the next one, unless an addition was picked with the arrows.
  // Enter is also how a line ends. It takes a choice when one was picked, when the list was asked for, or when a word is half typed in a line that
  // does not work yet; a line that already is a direction ("Unko poops") gets its new line even though more could be added to it.
  const enterTakes = () => !o.chipsMode() && canTake() && (sel >= 0 || !st.whole && (onPurpose || st.from < caret() && !lineOk(lineAt(caret()))));

  ta.addEventListener('keydown', (e) => {
    if (e.isComposing || e.keyCode === 229) return;
    const mod = e.ctrlKey || e.metaKey, stop = () => { e.preventDefault(); e.stopPropagation(); };
    if (mod && e.key === 'Enter') { stop(); shut(); o.onPlay(e.shiftKey ? 'here' : 'toggle'); return; }
    if (e.ctrlKey && e.code === 'Space') { stop(); suggest('purpose'); return; }
    if (mod || e.altKey) return;
    if (e.key === 'Tab' && !e.shiftKey) {
      if (canTake()) { stop(); take(Math.max(0, sel)); } else if (performance.now() - tookAt < 700) { stop(); tookAt = performance.now(); }      // one Tab too many while building a line: stay in the box
      return;
    }
    if (!open || o.chipsMode()) return;
    if (e.key === 'ArrowDown') { stop(); const s = sel < 0 && !st.whole ? 0 : sel; aim(s + 1 >= st.options.length ? 0 : s + 1); }
    else if (e.key === 'ArrowUp') { stop(); aim(sel <= 0 ? st.options.length - 1 : sel - 1); }
    else if (e.key === 'Escape') { stop(); hushed = lineAt(caret()); shut(); }
    else if (e.key === 'Enter' && !e.shiftKey && enterTakes()) { stop(); take(Math.max(0, sel)); }
  });
  const later = () => { clearTimeout(typingT); typingT = setTimeout(() => { typing = -1; marks(); strips(); }, 2500); };
  ta.addEventListener('input', (e) => {
    if (own) return;
    const was = lines.length; known = [ta.selectionStart, ta.selectionEnd]; touched = performance.now(); paint();
    const n = lineAt(caret()); if (lines.length !== was || /\s/.test(e.data || '')) hushed = -1;
    typing = n; later(); o.onText(text);
    const t = e.inputType || ''; suggest(t === 'insertText' || t === 'insertCompositionText' ? 'type' : t.startsWith('delete') ? 'quiet' : 'shut');
    if (t && !/^(insertText|insertCompositionText|delete)/.test(t)) { shut(); if (o.chipsMode()) drawChips(); }
    showPos(caret()); strips();
  });
  function moved() {
    if (own || !focused()) return; const a = ta.selectionStart, b = ta.selectionEnd; if (a === known[0] && b === known[1]) return;
    known = [a, b]; if (typing !== lineAt(b)) typing = -1; shut(); ask(); if (o.chipsMode()) drawChips(); marks(); strips();
  }
  document.addEventListener('selectionchange', moved); ta.addEventListener('keyup', moved); ta.addEventListener('pointerup', () => setTimeout(moved, 0));
  ta.addEventListener('pointerdown', () => { ta.inputMode = 'text'; });
  ta.addEventListener('focus', () => { if (own) return; ask(); marks(); if (o.chipsMode()) drawChips(); o.onFocus(true); });
  ta.addEventListener('blur', () => { if (own) return; typing = -1; shut(); marks(); strips(); o.onFocus(false); });
  scroll.addEventListener('scroll', () => { place(); }, { passive: true });
  scroll.addEventListener('wheel', () => { touched = performance.now(); }, { passive: true }); scroll.addEventListener('touchmove', () => { touched = performance.now(); }, { passive: true });
  list.addEventListener('mousedown', (e) => e.preventDefault());
  list.addEventListener('click', (e) => { const d = e.target.closest('[data-i]'); if (d) take(+d.dataset.i); });
  chips.addEventListener('mousedown', (e) => e.preventDefault());       // the box keeps the focus, so the keyboard stays up
  chips.addEventListener('click', (e) => {
    const d = e.target.closest('button'); if (!d) return;
    if (d.dataset.i != null) take(+d.dataset.i); else if (d.dataset.chip === 'next') newLine(); else if (d.dataset.chip === 'hide') ta.blur();
  });

  /* ------------------------------------------------------------ what is wrong, and what would work */
  let stripKey = '', stripLine = -1;
  function strips() {
    const P = program && program.lines ? program.lines : [], bad = P.filter((l) => isBad(l) && lines[l.n] === l.text && l.n !== typing), at = lineAt(caret());
    const l = bad.find((q) => q.n === at) || bad.find((q) => q.n === stripLine) || bad[0];
    const key = l ? `${l.n}|${l.text}|${l.error}|${(l.fix || []).join('|')}|${bad.length}` : program && program.tooLong ? 'long' + Math.round(program.duration) : '';
    stripLine = l ? l.n : -1; if (key === stripKey) return; stripKey = key; setHidden(strip, !key);
    if (!key) return;
    if (!l) { strip.innerHTML = `<p><b>${Math.round(program.duration)} seconds</b> is a long film. Shorter ones are funnier, and easier to save.</p>`; return; }
    const fix = (Array.isArray(l.fix) ? l.fix : []).slice(0, 4);
    strip.innerHTML = `<button type="button" class="ps-bare ps-err-go" data-go="${l.n}"><b>Line ${l.n + 1}</b> ${esc(l.error || 'This line does not work yet')}</button>`
      + fix.map((f, i) => `<button type="button" class="pf-btn ps-chip is-fix" data-fix="${i}">${esc(f)}</button>`).join('')
      + (bad.length > 1 ? `<button type="button" class="ps-bare ps-err-more" data-more>${bad.length - 1} more</button>` : '');
    strip.scrollLeft = 0; strip._fix = fix; strip._bad = bad.map((q) => q.n);
  }
  strip.addEventListener('mousedown', (e) => e.preventDefault());
  strip.addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.fix != null) { const n = stripLine, f = strip._fix[+b.dataset.fix], s = startOf(n); replace(s, s + lines[n].length, f.replace(/\n/g, ' ')); shut(); ask(); marks(); return; }
    let n = stripLine; if (b.dataset.more != null) { const k = strip._bad; n = k[(k.indexOf(n) + 1) % k.length]; }
    goTo(n);
  });
  function goTo(n) {
    const p = startOf(n) + (lines[n] || '').length; typing = -1; ta.setSelectionRange(p, p); known = [p, p]; if (!coarse()) ta.focus({ preventScroll: true });
    shut(); ask(); showPos(p, 40); marks(); stripLine = n; strips();
  }

  const ed = {
    box, chips, ta, list, note: box.querySelector('.ps-note'),
    get text() { return text; }, get lines() { return lines; }, get caretLine() { return lineAt(caret()); }, get caret() { return caret(); }, get line() { return line(); },
    fresh: o.fresh, load, replace, setAll, take, newLine, goTo, focused, lineOk, startOf,
    state: () => ask(), shut, place, reveal: () => showPos(caret()),
    listed, setProgram(p) { program = p; marks(); strips(); hints(); if (o.chipsMode() && focused()) drawChips(); },
    /** The line being played: lit, and kept in sight unless somebody is busy in the text. */
    lit(n) { if (n === litLine) return; litLine = n; marks(); if (n >= 0 && divs[n] && performance.now() - touched > 3000) showPos(startOf(n), 30); },
    /** A friend's name at the caret, with the spaces it needs; after a finished line it starts the next one. */
    insertWord(w) {
      const a = ta.selectionStart, b = ta.selectionEnd, n = lineAt(b), atEnd = b === startOf(n) + lines[n].length, prev = text[a - 1], full = a === b && atEnd && !!lines[n].trim() && !/\s$/.test(lines[n]) && lineOk(n);
      const s = (full ? '\n' : a && !/\s/.test(prev) ? ' ' : '') + w + (/\s/.test(text[b] || '') && text[b] !== '\n' ? '' : ' ');
      replace(a, b, s); tookAt = performance.now(); typing = lineAt(caret()); later(); if (focused()) suggest('took'); else { ask(); marks(); }
    },
    mode() { shut(); ask(); if (o.chipsMode()) drawChips(); marks(); },
  };
  paint();
  return ed;
}
