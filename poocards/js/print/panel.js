// Card Shop, PRINT: the print panel. Three questions (what paper, what can the printer do, how should it look), a picture of what comes
// out, the steps for exactly that, and the buttons. The look is the clay kit's (/menu/clay-ui.css) and css/print.css.
import { PAPERS } from '../core/catalog.js';
import { faceList } from '../core/model.js';
import { plan, methods, refusal, paperOf, edgeWords, measure } from './layout.js';
import { drawSide } from './sheet.js';
import { foldable } from './fold.js';

const KEY = 'poocards.print';
const FRESH = () => ({ paper: /^en-(US|CA)|^es-MX|^fr-CA/i.test(navigator.language || '') ? 'letter' : 'a4', method: null, single: null, edge: 'margin', marks: true, flip: {}, tested: {} });
function recall() { const p = FRESH(); try { const s = JSON.parse(localStorage.getItem(KEY)); if (s && typeof s === 'object') { Object.assign(p, s); if (!PAPERS.some((q) => q.id === p.paper)) p.paper = 'letter'; for (const k of ['flip', 'tested']) if (!p[k] || typeof p[k] !== 'object') p[k] = {}; } } catch { /* nothing kept */ } return p; }
const keep = (p) => { try { localStorage.setItem(KEY, JSON.stringify(p)); } catch { /* full or shut: it is only a convenience */ } };
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

/* ---------- little pictures (paper, ink, arrows) ---------- */
const INK = '#432536', PAP = '#FFFDF6', PINK = '#F0307F', SKY = '#3D9DC8';
const svg = (w, h, s) => `<svg class="prt-pic" viewBox="0 0 ${w} ${h}" aria-hidden="true">${s}</svg>`, sheet = (x, y, w, h, fill = PAP, extra = '') => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="1.5" fill="${fill}" ${extra}/>`;
const arrow = (d, tip) => `<path d="${d}" fill="none" stroke="${INK}" stroke-width="3" stroke-linecap="round"/><path d="${tip}" fill="${INK}"/>`;
const PIC = {
  duplex: svg(64, 48, sheet(6, 6, 24, 34, SKY) + sheet(34, 6, 24, 34, PINK) + arrow('M18 22 C24 12 40 12 45 20', 'M49 26 L40 21 L48 16 Z')),
  manual: svg(64, 48, sheet(4, 10, 20, 28, SKY) + sheet(40, 10, 20, 28, PINK) + `<path d="M27 30 C27 20 37 20 37 28 V34 H29 Z" fill="#E9B98F"/><path d="M27 18 H36" stroke="${INK}" stroke-width="3" stroke-linecap="round"/><path d="M41 18 L34 13 V23 Z" fill="${INK}"/>`),
  single: svg(64, 48, sheet(6, 6, 24, 34, SKY) + sheet(34, 6, 24, 34, PAP)),
  four: svg(64, 48, sheet(17, 2, 30, 44) + `<rect x="17" y="24" width="15" height="22" fill="${SKY}"/><rect x="32" y="24" width="15" height="22" fill="${PINK}"/><path d="M17 24 H47 M32 2 V46" stroke="${INK}" stroke-width="1.6" stroke-dasharray="3 2.4"/>`),
  outside: svg(64, 48, `<path d="M32 8 L10 12 V44 L32 40 Z" fill="${PINK}"/><path d="M32 8 L54 12 V44 L32 40 Z" fill="${PAP}"/><path d="M38 20 L49 22 M38 26 L49 28 M38 32 L45 33" stroke="${INK}" stroke-width="1.8" stroke-linecap="round"/>`),
  glue: svg(64, 48, sheet(8, 6, 22, 32, SKY) + sheet(34, 10, 22, 32, PINK) + `<path d="M30 14 h4 M30 22 h4 M30 30 h4" stroke="#F8BC34" stroke-width="4" stroke-linecap="round"/>`),
  long: svg(72, 48, sheet(8, 6, 26, 38) + `<path d="M34 6 V44" stroke="${PINK}" stroke-width="4"/>` + `<path d="M34 6 L58 11 V39 L34 44 Z" fill="${SKY}" opacity=".85"/>` + arrow('M20 24 C26 16 40 16 46 22', 'M51 27 L42 24 L49 18 Z')),
  short: svg(72, 48, sheet(22, 22, 28, 24) + `<path d="M22 22 L26 3 H46 L50 22 Z" fill="${SKY}" opacity=".85"/><path d="M22 22 H50" stroke="${PINK}" stroke-width="4"/>` + arrow('M36 38 C44 32 44 22 38 15', 'M34 11 L42 12 L36 19 Z')),
  up: svg(40, 40, `<path d="M20 4 L34 20 H26 V36 H14 V20 H6 Z" fill="#C2185B"/>`), down: svg(40, 40, `<path d="M20 36 L34 20 H26 V4 H14 V20 H6 Z" fill="#C2185B"/>`),
};

export function openPanel({ card, host, print, render, phone }) {
  const prefs = recall(), inApp = !!window.IN_APP, canPrint = !inApp && typeof window.print === 'function'; let copies = 1, busy = false, more = false, alive = true, folding = null, foldAt = 0, testing = false;
  const faces = {}, names = Object.fromEntries(faceList(card).map((f) => [f.id, f.name]));
  const root = document.createElement('div'); root.className = 'prt pf-table' + (phone ? ' phone' : ''); root.setAttribute('role', 'dialog'); root.setAttribute('aria-modal', 'true'); root.setAttribute('aria-label', 'Print this card'); root.tabIndex = -1;
  root.innerHTML = `<header class="prt-top"><h2 class="pf-plate big">Print your card</h2><button class="pf-btn icon" data-do="close" aria-label="Close">${svg(24, 24, `<path d="M6 6 L18 18 M18 6 L6 18" stroke="${INK}" stroke-width="4" stroke-linecap="round"/>`)}</button></header>
    <div class="prt-body"><div class="prt-ask"></div><div class="prt-show"></div></div><footer class="prt-foot"></footer><div class="prt-over" hidden></div>`;
  const $ = (s) => root.querySelector(s), before = document.activeElement; host.append(root); root.focus({ preventScroll: true });
  let finish; const closed = new Promise((r) => { finish = r; });

  /* ---------- what is chosen ---------- */
  let p, opts;
  function choose() {
    const list = methods(card, prefs.paper), m = list.find((x) => x.id === prefs.method) || list[0], method = m ? m.id : 'duplex';
    opts = { paper: prefs.paper, method, single: prefs.single, edge: prefs.edge, marks: prefs.marks, copies, flip: prefs.flip[method] };
    p = plan(card, opts); const k = testKey(); if (k && prefs.tested[k] === 'crossed') { opts.crossed = true; p = plan(card, opts); }
  }
  // a printer may turn upright and sideways pages differently, so what a test sheet found is kept for each
  const testKey = () => (p && p.flip ? `${p.method}-${p.landscape ? 'sideways' : 'upright'}` : null);

  /* ---------- drawing it all ---------- */
  const pick = (k, on, pic, name, why, off) => `<button class="pf-item prt-pick${on ? ' on' : ''}${off ? ' prt-no' : ''}" data-k="${k}" aria-pressed="${!!on}">${pic}<span><b>${esc(name)}</b>${why ? `<small>${esc(why)}</small>` : ''}</span></button>`;
  function draw() {
    choose(); const at = document.activeElement?.dataset?.k, list = methods(card, prefs.paper), u = card.size.unit, single = list.find((m) => m.id === 'single'), tall = Math.max(...PAPERS.map((q) => paperOf(q.id, card).h));
    const papers = PAPERS.map((q) => { const s = paperOf(q.id, card), k = 40 / tall, no = !!refusal(card, q.id); return pick('paper:' + q.id, q.id === prefs.paper, svg(34, 42, sheet(17 - (s.w * k) / 2, 41 - s.h * k, s.w * k, s.h * k)), q.name, no ? 'too small for this card' : measure(s.w, s.h, q.id === 'exact' ? u : q.unit), no); }).join('');
    $('.prt-ask').innerHTML = `<section class="pf-slab"><h3><i>1</i> What paper have you got?</h3><div class="prt-papers">${papers}</div></section>` + (p.refused ? `<section class="pf-slab yel"><p class="prt-big">${esc(p.refused)}</p></section>` : `
      <section class="pf-slab"><h3><i>2</i> What can your printer do?</h3><div class="pf-list">${list.map((m) => pick('method:' + m.id, m.id === p.method, PIC[m.id], m.name, m.why)).join('')}</div>
      ${p.method === 'single' && single.ways.length > 1 ? `<h4>With one side only, make it like this:</h4><div class="pf-list">${single.ways.map((w) => pick('single:' + w.id, w.id === p.single, PIC[w.id], w.name, w.why)).join('')}</div>` : ''}
      ${p.flip ? `<button class="pf-btn sky prt-wide" data-do="test">${prefs.tested[testKey()] ? 'Test sheet done. Test again?' : 'First time? Print a test sheet'}</button><small class="prt-hint">${prefs.tested[testKey()] ? 'Your card is laid out for the way your printer turns paper.' : 'It costs one sheet of plain paper, and shows whether the inside comes out the right way up.'}</small>` : ''}</section>
      <section class="pf-slab"><div class="pf-field"><span class="pf-label">How many cards?</span><span class="prt-count"><button class="pf-btn icon sm" data-do="less" data-k="less" aria-label="One less"${copies < 2 ? ' disabled' : ''}>&minus;</button><b aria-live="polite">${copies}</b><button class="pf-btn icon sm" data-do="plus" data-k="plus" aria-label="One more"${copies > 49 ? ' disabled' : ''}>+</button></span></div>
      <h4>To the edge of the paper?</h4><div class="pf-seg prt-seg"><button class="pf-btn" data-k="edge:margin" aria-pressed="${prefs.edge !== 'bleed'}">Keep clear of it</button><button class="pf-btn" data-k="edge:bleed" aria-pressed="${prefs.edge === 'bleed'}">Right to the edge</button></div>
      <small class="prt-hint">${prefs.edge === 'bleed' ? 'Only for printers that can print "borderless".' : 'Right for nearly every home printer.'}</small>
      <button class="pf-btn sm prt-wide" data-do="more" data-k="more" aria-expanded="${more}">${more ? 'Fewer choices' : 'More choices'}</button>
      ${more ? `<div class="pf-field"><span class="pf-label">Small lines that show where to cut and fold</span><button class="pf-toggle" data-do="marks" data-k="marks" aria-label="Cut and fold lines" aria-pressed="${prefs.marks}"></button></div>
      ${p.flip ? `<h4>${p.method === 'manual' ? 'How will you turn the paper over?' : 'Which way is your printer set to turn the paper?'}</h4><div class="pf-list">${['long', 'short'].map((f) => pick('flip:' + f, p.flip === f, PIC[f], p.method === 'manual' ? (f === 'long' ? 'Sideways' : 'End for end') : `Flip on ${f} edge`, edgeWords(f)[0].toUpperCase() + edgeWords(f).slice(1) + '.')).join('')}</div>` : ''}` : ''}</section>`);

    $('.prt-show').innerHTML = p.refused ? '' : `<section class="pf-slab"><h3><i>3</i> What comes out</h3><div class="prt-sheets${p.landscape ? '' : ' tall'}">${p.sheets.map((s, i) => `<figure><div class="prt-sheet" data-i="${i}" style="aspect-ratio:${s.w}/${s.h}">${s.places.map((q) => `<span style="left:${((q.x + q.w / 2) / s.w) * 100}%;top:${((q.y + q.h) / s.h) * 100}%">${esc(names[q.face])}${q.rot ? ' <em>upside down on purpose</em>' : ''}</span>`).join('')}</div><figcaption>${p.sheets.length > 1 ? `${p.single === 'glue' ? 'Sheet' : 'Side'} ${i + 1}: ${esc(s.title)}` : 'One side of one sheet'}</figcaption></figure>`).join('')}</div>
      ${p.warnings.map((w) => `<p class="prt-note">${esc(w)}</p>`).join('')}
      <div class="prt-foldbox">${folding ? '' : `<button class="pf-btn yel" data-do="fold">${card.size.fold === 'none' ? 'See it turn over' : 'See how it folds'}</button>`}</div></section>
      <section class="pf-slab"><h3><i>4</i> What to do</h3><ol class="prt-steps">${p.steps.map((s) => `<li>${esc(s)}</li>`).join('')}</ol></section>`;
    const pdf = `<button class="pf-btn ${phone || !canPrint ? 'pink' : 'yel'}" data-do="pdf">Save a PDF</button>`, pics = '<button class="pf-btn" data-do="pics">Save pictures</button>', go = phone ? '' : ' pink';
    const now = !canPrint ? '' : p.method === 'manual' && p.sheets.length > 1 ? p.sheets.map((s, i) => `<button class="pf-btn${go}" data-do="print:${i ? 'second' : 'first'}">${i + 1}. Print the ${esc(s.title.toLowerCase())}</button>`).join('') : `<button class="pf-btn${go}" data-do="print">Print</button>`;
    $('.prt-foot').innerHTML = p.refused ? '' : phone || !canPrint ? `<small>On a phone, save the PDF and print it from there: it comes out the right size.</small><div class="pf-row">${pdf}${pics}${now}</div>` : `<div class="pf-row">${now}${pdf}${pics}</div>`;
    if (!phone) { const s = $('.prt-foot small'); if (s) s.textContent = 'Save the PDF and print it from there: it comes out the right size.'; }
    paint(); if (at) root.querySelector(`[data-k="${CSS.escape(at)}"]`)?.focus({ preventScroll: true });
  }
  const sideCanvas = (s) => { const long = 760; return drawSide(s, faces, long / Math.max(s.w, s.h)); };
  function paint() {
    if (p.refused || !alive) return; for (const e of root.querySelectorAll('.prt-sheet')) { e.querySelector('canvas')?.remove(); e.prepend(sideCanvas(p.sheets[+e.dataset.i])); }
    if (folding) showFold();
  }
  function showFold() {
    const box = $('.prt-foldbox'); folding = foldable(p, p.sheets.map(sideCanvas), 190); const max = folding.max, r = document.createElement('input'); r.type = 'range'; r.className = 'pf-slider'; r.min = 0; r.max = max; r.step = 0.01; r.value = foldAt = Math.min(foldAt, max); r.setAttribute('aria-label', 'Fold the card');
    r.oninput = () => { r.dataset.held = '1'; foldAt = +r.value; folding.set(foldAt); }; const l = document.createElement('div'); l.className = 'prt-ends'; l.innerHTML = (max > 1 ? ['Flat', 'Folded', 'Open'] : ['Front', 'Back']).map((t) => `<span>${t}</span>`).join(''); box.replaceChildren(folding.el, r, l); folding.set(foldAt); box.dataset.at = p.single === 'four' ? 'tall' : 'up';
  }
  // the faces, small, one after another; the sheet pictures fill in as they arrive
  (async () => { for (const f of faceList(card)) { if (!alive) return; const k = 560 / Math.max(card.size.w, card.size.h); try { faces[f.id] = await render(card, f.id, Math.round(card.size.w * k), Math.round(card.size.h * k)); } catch (e) { console.warn('print preview', f.id, e); } if (alive) paint(); } root.dataset.ready = '1'; })();

  /* ---------- over the top: working, done, the test ---------- */
  const over = (html) => { const o = $('.prt-over'); o.hidden = !html; o.innerHTML = html ? `<div class="pf-slab">${html}</div>` : ''; if (html) (o.querySelector('button,a') || root).focus({ preventScroll: true }); return o; };
  const urls = []; const urlOf = (b) => { const u = URL.createObjectURL(b); urls.push(u); return u; };
  async function work(word, job, after) {
    if (busy) return; busy = true; const o = over(`<h3>${word}</h3><div class="prt-bar"><i></i></div>`), step = (a, b) => { const i = o.querySelector('.prt-bar i'); if (i) i.style.width = Math.round((a / b) * 100) + '%'; };
    try { const r = await job(step); if (!alive) return; over(''); busy = false; window.focus(); root.focus({ preventScroll: true }); after?.(r); } catch (e) { console.warn('print', e); if (alive) over(`<h3>That did not work</h3><p>${esc(e.message || e)}</p><div class="pf-row"><button class="pf-btn pink" data-do="shut">OK</button></div>`); } finally { busy = false; }
  }
  const press = (name, url) => { const a = document.createElement('a'); a.href = url; a.download = name; root.append(a); a.click(); a.remove(); };
  function ready(files, what) {
    const list = files.map((f) => ({ ...f, url: urlOf(f.blob) })), share = (() => { try { return !!navigator.canShare?.({ files: files.map((f) => new File([f.blob], f.name, { type: f.blob.type })) }); } catch { return false; } })(), one = list.length === 1;
    if (one && !phone) press(list[0].name, list[0].url);      // on a computer it simply saves; a phone is asked what to do with it
    const o = over(`<h3>${one && !phone ? 'Saved' : what}</h3>${one ? '' : `<div class="prt-files">${list.map((f) => `<a href="${f.url}" download="${esc(f.name)}"><img src="${f.url}" alt=""><span>${esc(f.title)}</span></a>`).join('')}</div>`}
      <div class="pf-col">${one ? `<a class="pf-btn pink" href="${list[0].url}" download="${esc(list[0].name)}">${phone ? 'Save it' : 'Save it again'}</a>` : '<button class="pf-btn pink" data-do="all">Save them all</button>'}${share ? `<button class="pf-btn mint" data-do="share">${one ? 'Share or print it' : 'Share them'}</button>` : ''}${one && !inApp ? `<a class="pf-btn" href="${list[0].url}" target="_blank" rel="noopener">Open it</a>` : ''}<button class="pf-btn" data-do="shut">Done</button></div>
      ${one ? '<small>When you print it, choose "Actual size" or 100%, not "Fit". ' + (p.method === 'manual' ? (copies > 1 && !testing ? `Print pages 1 to ${copies} first, put the paper back in, then print pages ${copies + 1} to ${2 * copies}.` : 'Print page 1 first, put the paper back in, then print page 2.') : 'The other steps stay the same.') + '</small>' : ''}`);
    o.onclick = async (e) => { const d = e.target.closest('[data-do]')?.dataset.do; if (d === 'all') for (const f of list) { press(f.name, f.url); await new Promise((r) => setTimeout(r, 350)); } if (d === 'share') try { await navigator.share({ files: files.map((f) => new File([f.blob], f.name, { type: f.blob.type })), title: card.name }); } catch { /* put away */ } };
  }
  function askTest() {
    testing = true; const hand = p.method === 'manual', out = (part, label, pink) => `<button class="pf-btn ${pink}" data-do="test${canPrint && !phone ? 'print' : 'pdf'}:${part}">${label}</button>`;
    over(`<div class="pf-scroll prt-test"><h3>Test sheet</h3><ol class="prt-steps"><li>${hand ? `Print side 1. Then draw a small pencil arrow on it, pointing into the printer, and put it back in ${p.flip === 'long' ? 'turned over sideways, the same end first' : 'turned over end for end, the other end first'}. Print side 2.` : `Print it on plain paper with the same settings as your card: ${esc(paperOf(prefs.paper, card).name)}, ${p.landscape ? 'Landscape' : 'Portrait'}, 100%, both sides, "flip on ${p.flip} edge".`}</li><li>Hold side 1 with the arrow up. Turn the sheet over <b>sideways</b>, like the page of a book.</li><li>Which way does the arrow on side 2 point?</li></ol>
      <div class="pf-row wrap">${hand && canPrint && !phone ? out('first', 'Print side 1', 'sky') + out('second', 'Print side 2', 'sky') : out('', canPrint && !phone ? 'Print the test sheet' : 'Get the test sheet (PDF)', 'sky')}</div>
      <div class="prt-answers"><button class="pf-item" data-do="saw:up">${PIC.up}<span><b>Up</b></span></button><button class="pf-item" data-do="saw:down">${PIC.down}<span><b>Down</b></span></button>${hand ? `<button class="pf-item" data-do="saw:same">${svg(40, 40, sheet(8, 4, 24, 32) + `<path d="M20 9 L29 20 H24 V31 H16 V20 H11 Z" fill="#C2185B" opacity=".75"/><path d="M20 31 L29 20 H24 V9 H16 V20 H11 Z" fill="#0B6E78" opacity=".6"/>`)}<span><b>Both on the same side</b></span></button>` : ''}</div><div class="pf-row"><button class="pf-btn" data-do="shut">Not now</button></div></div>`);
  }
  function saw(what) {
    if (what === 'same') return over('<h3>Other way up</h3><p>The printer printed on the side that was already printed. Put the paper in with the other face up, the same end first as before, and print side 2 again.</p><div class="pf-row"><button class="pf-btn pink" data-do="test">Back to the test</button></div>');
    // arrow up after turning over a side edge: the sheet was turned over that edge. On an upright page that is the long edge, on a sideways one the short.
    const did = (what === 'up') === !p.landscape ? 'long' : 'short', fine = did === p.flip; prefs.tested[testKey()] = fine ? 'fine' : 'crossed'; keep(prefs); testing = false; draw();
    over(`<h3>${fine ? 'Good: just as expected' : 'Good to know'}</h3><p>${fine ? 'Your card will come out right with the settings in the steps.' : (p.method === 'manual' ? 'The second side comes out the other way round from what we expected. Your card is now laid out for that. Put the paper back in exactly as you did for the test.' : 'Your printer turns paper the other way from what its setting says. Your card is now laid out for that. Use the same settings as for the test.')}</p><div class="pf-row"><button class="pf-btn pink" data-do="shut">OK</button></div>`);
  }

  /* ---------- pressing things ---------- */
  function close() { if (busy) return; alive = false; document.removeEventListener('keydown', keys, true); root.remove(); setTimeout(() => urls.forEach((u) => URL.revokeObjectURL(u)), 60000); before?.focus?.({ preventScroll: true }); finish(); }
  const keys = (e) => {
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); if (busy) return; if (!$('.prt-over').hidden) { testing = false; over(''); } else close(); return; }
    if (e.key === 'Tab') { const box = $('.prt-over').hidden ? root : $('.prt-over'), all = [...box.querySelectorAll('button:not(:disabled),a[href],input')].filter((x) => x.offsetParent), a = all[0], z = all[all.length - 1]; if (a && (!box.contains(document.activeElement) || document.activeElement === (e.shiftKey ? a : z) || document.activeElement === root)) { e.preventDefault(); (e.shiftKey ? z : a).focus(); } }
    e.stopPropagation();      // the editor's own keys (Delete, arrows, undo) must not work on the card behind
  };
  document.addEventListener('keydown', keys, true);
  root.addEventListener('click', (e) => {
    const b = e.target.closest('[data-k],[data-do]'); if (!b || b.disabled || busy) return; const [k, v] = (b.dataset.do || b.dataset.k).split(':');
    if (!b.dataset.do) {
      if (k === 'flip') prefs.flip[p.method] = v; else prefs[k] = v; keep(prefs); draw(); return;
    }
    const name = print.fileName(card);
    if (k === 'close') close(); else if (k === 'shut') { testing = false; over(''); }
    else if (k === 'less' || k === 'plus') { copies = Math.min(50, Math.max(1, copies + (k === 'plus' ? 1 : -1))); draw(); }
    else if (k === 'marks') { prefs.marks = !prefs.marks; keep(prefs); draw(); } else if (k === 'more') { more = !more; draw(); }
    else if (k === 'fold') { foldAt = 0; showFold(); const t0 = performance.now(), go = (t) => { if (!alive || !folding) return; const r = $('.prt-foldbox input'), x = Math.min(folding.max, Math.max(0, t - t0 - 300) / 1500); if (!r || r.dataset.held) return; r.value = foldAt = x; folding.set(x); if (x < folding.max) requestAnimationFrame(go); }; requestAnimationFrame(go); }
    else if (k === 'print') work('Getting the pages ready', (s) => print.print(card, { ...opts, part: v }, s));
    else if (k === 'pdf') work('Making the PDF', (s) => print.pdf(card, opts, s), (blob) => ready([{ name: name + '.pdf', title: 'PDF', blob }], 'Your PDF is ready'));
    else if (k === 'pics') work('Making the pictures', (s) => print.pngs(card, opts, s), (l) => ready(l, 'Your pictures are ready'));
    else if (k === 'test') askTest(); else if (k === 'saw') saw(v);
    else if (k === 'testprint') work('Getting the test sheet ready', () => print.test(card, { ...opts, part: v || undefined }), askTest);
    else if (k === 'testpdf') work('Making the test sheet', () => print.test(card, opts, 'pdf'), (blob) => ready([{ name: 'card-shop-test-sheet.pdf', title: 'PDF', blob }], 'Your test sheet is ready'));
  });
  draw(); return closed;
}
