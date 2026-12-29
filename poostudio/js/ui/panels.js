// Everything around the typing: cast, set, music, shape, build a line by tapping, my films, video / picture / link, how-to.
// One panel is open at a time: beside the script on a wide window, over it (never over the film) on a phone.
import { el, esc, coarse, safely, setText, setHidden, setOn, btn, round, face, clock, ICON } from './dom.js';
import { createSetPictures } from './sets.js';
import { names, valueOf, withValue, renamed } from './lines.js';
import { padHelp } from './pad.js';

/** u: the pieces from index.js: { app, ed, root, flush(), toast(text, action), layout(), showFilm(), playHere() } */
export function createPanels(u) {
  const { app, ed } = u, C = app.catalog, films = () => (app.save && app.save.films) || [], current = () => films().find((f) => f.id === app.save.current) || null;
  const node = el('<section class="pf-slab ps-panel" hidden><header><h2 class="pf-plate yel"></h2></header><div class="pf-scroll ps-body" data-scrolls></div></section>');
  node.querySelector('header').append(el(round('close', 'close', 'Close')));
  const head = node.querySelector('h2'), body = node.querySelector('.ps-body');
  let name = '', dock = false, renaming = '';
  const save = () => safely(() => app.saveNow && app.saveNow());

  /* ------------------------------------------------------------ set-up lines */
  const change = (key, v) => { u.flush(); ed.setAll(withValue(ed.text, key, v)); refresh(); };

  const people = () => { const p = ed.fresh(); return names(ed.text, C.ANIMALS, p && p.cast); };

  const P = {};
  P.cast = { title: 'Cast', draw() {
    const by = people(), used = new Set(((app.program && app.program.cast) || []).map((c) => c.id));
    return `<p class="ps-say">${coarse() ? 'Tap' : 'Click'} a friend to put their name in the script.</p><div class="ps-cast">` + C.ANIMAL_IDS.map((id) => {
      const n = by[id].name, a = C.ANIMALS[id];
      return renaming === id
        ? `<form class="ps-friend is-edit" data-id="${id}">${face(app, id)}<input name="n" maxlength="20" value="${esc(n)}" aria-label="A new name for the ${esc(a.animal.toLowerCase())}" autocomplete="off" autocapitalize="words" enterkeyhint="done">${btn('nameok', 'OK', 'pink', 'data-id="' + id + '"')}</form>`
        : `<div class="ps-friend"><button type="button" class="pf-item ps-who ${used.has(id) ? 'on' : ''}" data-act="who" data-id="${id}">${face(app, id)}<b>${esc(n)}</b><small>${esc(a.animal)}</small></button><button type="button" class="ps-bare ps-pen" data-act="rename" data-id="${id}" aria-label="Rename ${esc(n)}" title="Rename">${ICON.pen}</button></div>`;
    }).join('') + '</div>';
  } };
  const css = (c) => `rgb(${c.join(',')})`;
  const pictures = createSetPictures(app, C.THEME_IDS);
  const develop = () => pictures.fill(() => name === 'set', (id, src) => { const i = body.querySelector(`.ps-set[data-id="${id}"] i`); if (i && !i.firstChild) i.append(el(`<img alt="" src="${src}">`)); });
  P.set = { title: 'Set', draw() {
    setTimeout(develop, 60);
    const on = (app.program && app.program.set) || 'bathroom';
    return '<div class="ps-sets">' + C.THEME_IDS.map((id) => { const t = C.THEMES[id];
      return `<button type="button" class="pf-item ps-set ${on === id ? 'on' : ''}" data-act="set" data-id="${id}" aria-pressed="${on === id}"><i style="background:linear-gradient(${css(t.sky[0])},${css(t.sky[1])} 72%,${css(t.crust)} 72% 77%,${css(t.dirt)} 77%)">${pictures.of(id) ? `<img alt="" src="${pictures.of(id)}">` : ''}</i><b>${esc(t.name)}</b></button>`; }).join('') + `</div>
      <label class="ps-field"><span>Title card</span><input data-in="title" maxlength="60" placeholder="No title" value="${esc(valueOf(ed.text, 'title') || '')}" autocomplete="off" enterkeyhint="done"></label>`;
  } };
  P.music = { title: 'Music and sound', draw() {
    const on = (app.program && app.program.music) || 'none', vol = (app.save && app.save.vol) || {};
    const bar = (bus, label) => { const v = Math.round((vol[bus] == null ? 0.8 : vol[bus]) * 100); return `<label class="ps-field"><span>${label}</span><input class="pf-slider yel" type="range" min="0" max="100" value="${v}" style="--p:${v}%" data-vol="${bus}"></label>`; };
    return '<div class="ps-tunes">' + [['none', 'No music'], ...C.TUNE_IDS.map((id) => [id, C.TUNES[id].name])].map(([id, n]) => `<button type="button" class="pf-btn ps-tune ${on === id ? 'yel on' : ''}" data-act="tune" data-id="${id}" aria-pressed="${on === id}">${esc(n)}</button>`).join('')
      + `</div><h3>How loud</h3>${bar('music', 'Music')}${bar('fx', 'Noises')}${bar('voice', 'Voices')}`;
  } };
  const FOR = { upright: 'for phones', square: 'for anywhere', wide: 'for big screens' };
  P.shape = { title: 'Shape of the film', draw: () => '<div class="ps-shapes">' + C.FORMAT_IDS.map((id) => { const f = C.FORMATS[id], on = app.format === id, k = 60 / Math.max(f.w, f.h);
    return `<button type="button" class="pf-item ps-shape ${on ? 'on' : ''}" data-act="shape" data-id="${id}" aria-pressed="${on}"><span><i style="width:${Math.round(f.w * k)}px;height:${Math.round(f.h * k)}px"></i></span><b>${esc(f.name)}</b><small>${FOR[id] || ''}</small></button>`; }).join('') + '</div>' };

  /* ------------------------------------------------------------ build a line by tapping: the same choices as the completion, as big buttons */
  let steps = [], began = false;
  function startLine() {
    steps = []; began = false; u.flush();
    if (ed.line.trim() && (ed.lineOk(ed.caretLine) || ed.state().options.length === 0)) { ed.newLine(); began = true; }
    else if (ed.line.trim()) { const p = ed.startOf(ed.caretLine) + ed.line.length; ed.ta.setSelectionRange(p, p); }
  }
  P.build = { title: 'Make a line', draw() {
    const l = ed.line, s = ed.state(), ok = !!l.trim() && ed.lineOk(ed.caretLine), by = people();
    const who = (q) => { const t = q.text.trim().toLowerCase(); return q.kind === 'friend' ? C.ANIMAL_IDS.find((id) => by[id].name.toLowerCase() === t || C.ANIMALS[id].words.some((w) => t === 'the ' + w || t === w)) : ''; };
    return `<div class="ps-made ${ok ? 'is-ok' : ''}" aria-live="polite"><span>${esc(l) || 'Who, or what?'}</span>${steps.length ? `<button type="button" class="pf-btn icon ps-round ps-quiet" data-act="stepback" aria-label="Take the last bit away">${ICON.back}</button>` : ''}</div>
      <div class="ps-row">${ok ? btn('buildnext', 'Next line', 'pink') + btn('buildsee', 'See it', 'teal') : ''}${btn('buildtype', 'Type it', 'plain')}</div>
      <div class="ps-big">` + ed.listed(s, (q, i) => { const w = who(q); return `<button type="button" class="pf-item ps-bigone k-${esc(q.kind || 'word')} ${q.optional ? 'is-extra' : ''}" data-act="pick" data-i="${i}">${w ? face(app, w) : ''}<b>${esc(q.show)}</b>${q.hint ? `<small>${esc(q.hint)}</small>` : ''}</button>`; }, (h, c) => `<h3 class="${c}">${esc(h)}</h3>`)
      + (s.options.length ? '' : `<p class="ps-say">${ok ? 'That line is ready.' : 'Nothing to choose here: type the words.'}</p>`) + '</div>';
  }, close() { if (began && !ed.line.trim() && ed.caretLine > 0) { const a = ed.startOf(ed.caretLine) - 1; ed.replace(a, a + 1 + ed.line.length, ''); } began = false; steps = []; } };

  /* ------------------------------------------------------------ films */
  const canned = () => (app.save.seen = app.save.seen || {});
  const untouched = (f) => !!f && (!f.text.trim() || canned().canned && canned().canned.id === f.id && canned().canned.text === f.text || (app.script.starters || []).some((s) => s.text === f.text));
  /** A ready-made script: over the open film if nobody has written in it, otherwise as a film of its own. */
  function openReady(title, text) {
    u.flush(); const f = current();
    if (untouched(f)) { f.name = title; safely(() => app.setText(text, { keep: false })); f.text = text; } else safely(() => app.newFilm(title, text, app.format));
    canned().canned = { id: app.save.current, text }; save(); u.showFilm(); safely(() => app.play(0));
  }
  const free = (base) => { let n = 1; while (films().some((f) => f.name === `${base} ${n}`)) n++; return `${base} ${n}`; };
  function surprise() {
    const was = current(), wasText = was && was.text, wasName = was && was.name, over = untouched(was) && !!wasText.trim();
    const text = safely(() => app.script.surprise(), ''); if (!text) { u.toast('No surprises today'); return; }
    openReady(valueOf(text, 'title') || free('Surprise'), text);
    if (over) { const id = was.id; u.toast('A new one', { label: 'Bring the last one back', run() { if (safely(() => app.openFilm(id))) { was.name = wasName; was.text = wasText; safely(() => app.setText(wasText, { keep: false })); canned().canned = { id, text: wasText }; save(); u.showFilm(); } } }); }
  }
  P.films = { title: 'My films', draw() {
    const cur = app.save && app.save.current, st = app.script.starters || [];
    return `<div class="ps-row">${btn('filmnew', ICON.plus + 'New film', 'pink')}${btn('surprise', ICON.dice + 'Surprise me', 'teal')}</div><ul class="ps-films">` + films().map((f) => (renaming === f.id
      ? `<li><form class="is-edit" data-id="${esc(f.id)}"><input name="n" maxlength="60" value="${esc(f.name)}" aria-label="A new name for this film" autocomplete="off" enterkeyhint="done">${btn('nameok', 'OK', 'pink')}</form></li>`
      : `<li><button type="button" class="pf-item ps-filmname ${f.id === cur ? 'on' : ''}" data-act="film" data-id="${esc(f.id)}"><b>${esc(f.name)}</b><small>${esc((f.text.split('\n').find((l) => l.trim() && !/^\s*(set|music|title)\s*:|^\s*(#|\/\/)|\sis\s(the|a)\s/i.test(l)) || 'Nothing in it yet').slice(0, 60))}</small></button>`
        + [['rename', 'pen', 'Rename'], ['filmcopy', 'copy', 'Make a copy of'], ['filmdel', 'bin', 'Delete']].map(([a, i, w]) => `<button type="button" class="pf-btn icon ps-quiet ps-mini" data-act="${a}" data-id="${esc(f.id)}" aria-label="${w} ${esc(f.name)}" title="${w}">${ICON[i]}</button>`).join('') + '</li>')).join('')
      + `</ul>${st.length ? '<h3>Start from one of these</h3><div class="ps-starters">' + st.map((s, i) => `<button type="button" class="pf-btn ps-tune" data-act="starter" data-i="${i}">${esc(s.name)}</button>`).join('') + '</div>' : ''}<p class="ps-say">Films are kept in this browser only. A link keeps one anywhere.</p>`;
  } };
  function remove(id) {
    u.flush(); const at = films().findIndex((f) => f.id === id), wasOpen = app.save.current === id; if (at < 0) return;
    const f = safely(() => app.deleteFilm(id), null); if (!f) return;
    let blank = null; if (!films().length) blank = safely(() => app.newFilm('My film', '', app.format), null);
    save(); u.showFilm(); refresh();
    u.toast(`Deleted "${f.name}"`, { label: 'Undo', run() {
      if (films().some((q) => q.id === f.id)) return;
      u.flush(); if (app.restoreFilm) safely(() => app.restoreFilm(f, wasOpen)); else { films().splice(Math.min(at, films().length), 0, f); if (wasOpen) safely(() => app.openFilm(f.id)); }
      if (blank && !blank.text.trim()) { const i = films().indexOf(blank); if (i >= 0 && app.save.current !== blank.id) films().splice(i, 1); }
      save(); u.showFilm(); refresh();
    } });
  }

  /* ------------------------------------------------------------ what comes out */
  let rec = { on: 'idle', f: 0, out: null, error: '', off: false }, link = '';
  const fileName = () => (current() && current().name) || 'Poop Friends film';
  const canShare = (r) => safely(() => app.film && app.film.canShare ? !!(app.film.share && app.film.canShare(r)) : !!(app.film && app.film.share && navigator.canShare && navigator.canShare({ files: [new File([r.blob], 'film.' + (r.ext || 'mp4'), { type: r.mime || r.blob.type })] })), false);
  P.share = { title: 'Get your film', draw() {
    const secs = clock(app.duration || (app.program && app.program.duration));
    if (rec.on === 'busy') return `<div class="ps-rec"><h3>Recording</h3><p>This takes about as long as the film (${secs}), sometimes twice. Leave this page open and in front.</p><div class="ps-meter" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-label="Recording"><i></i></div><p class="ps-pct"></p><p class="ps-say ps-now" role="status"></p>${btn('reccancel', 'Cancel', 'plain')}</div>`;
    let top;
    if (rec.on === 'done' && rec.film !== app.save.current) rec = { on: 'idle' };      // another film is open: that video is not of this one
    if (rec.on === 'done') { const r = rec.out, rough = r.fps < 24 || r.late > 0.5 || r.gap > 700, size = r.width && r.height ? `${r.width} x ${r.height}${r.fps ? `, ${Math.round(r.fps)} pictures a second` : ''}` : '', mb = r.blob && r.blob.size / 1048576;
      top = `<div class="ps-rec is-done"><h3>Your video is ready</h3><p>${clock(r.seconds)} long${mb ? `, ${mb < 10 ? mb.toFixed(1) : Math.round(mb)} MB` : ''}, ${esc(String(r.ext || '').toUpperCase())}${/webm/i.test(r.ext || r.mime || '') ? '. This browser cannot make MP4, and some phones will not play this kind' : ''}</p>${size ? `<p class="ps-small">${size}</p>` : ''}${rough ? '<p class="pf-toast yel ps-rough">The computer was busy, so this film may stutter. Close other things and record it again, or keep it as it is.</p>' : ''}<div class="ps-row">${btn('recsave', 'Save it', 'pink')}${btn('record', 'Record again', rough ? 'teal' : 'plain')}${canShare(r) ? btn('recshare', 'Share it', rough ? 'plain' : 'teal') : ''}</div></div>`; }
    else { const no = !app.film || typeof app.film.record !== 'function' || Array.isArray(app.film.types) && !app.film.types.length;
      top = `<div class="ps-out">${btn('record', ICON.film + '<span>Make the video<small>' + (no ? 'this browser cannot record' : `picture and sound, ${secs} long`) + '</small></span>', 'pink', no ? 'disabled' : '')}${no ? '' : `<p class="ps-say">The film plays through while it is recorded. That takes about as long as the film, sometimes twice: if this machine cannot keep up, it starts over once at a smaller size.</p>`}${rec.error ? `<p class="ps-bad">${esc(rec.error)}</p>` : ''}</div>`; }
    return top + `<div class="ps-out">${btn('link', ICON.link + '<span>Copy a link<small>anybody can watch it and change it</small></span>', 'teal')}${link ? `<input class="ps-link" readonly aria-label="The link" value="${esc(link)}">` : ''}
      ${btn('picture', ICON.camera + '<span>Save a picture<small>the film as it looks right now</small></span>', 'plain')}</div>`;
  } };
  async function record() {
    if (rec.on === 'busy' || !app.film) return; u.flush(); safely(() => app.pause());
    if (!((app.program && app.program.cues) || []).length) { rec.error = 'There is nothing to record yet: write a line first.'; refresh(true); return; }
    const mine = rec = { on: 'busy', f: 0, out: null, error: '', off: false }; refresh(true); u.busy(true);
    try {
      const out = await app.film.record({ onProgress: (f, label) => { mine.f = f || 0; if (label != null) mine.label = String(label); meter(); } });
      if (mine.off || !out || !out.blob) rec = { on: 'idle' }; else rec = { on: 'done', out, film: app.save.current };
    } catch (err) { if (!mine.off) console.warn('ui: recording', err); rec = { on: 'idle', error: mine.off ? '' : err && err.name === 'AbortError' ? 'The recording was stopped before the end.' : 'The recording did not work. ' + ((err && err.message) || '') }; }
    u.busy(false); if (name === 'share') refresh(true); else if (rec.on === 'done') open('share');
  }
  function meter() { const i = body.querySelector('.ps-meter i'), p = Math.round(Math.min(1, rec.f) * 100); if (!i) return; i.style.width = p + '%'; i.parentNode.setAttribute('aria-valuenow', p); body.querySelector('.ps-pct').textContent = p + '%'; setText(body.querySelector('.ps-now'), rec.label || ''); }
  async function copyLink() {
    u.flush(); link = ''; let done = false; const url = Promise.resolve().then(() => app.link());
    // Safari only lets a page copy while the tap is still "warm", so it is handed the promise; the others get the plain way if that is refused
    try { await navigator.clipboard.write([new ClipboardItem({ 'text/plain': url.then((s) => new Blob([s], { type: 'text/plain' })) })]); done = true; } catch { /* next way */ }
    try { link = String(await url); } catch (err) { console.warn('ui: link', err); u.toast('The link could not be made'); return; }
    if (!done) try { await navigator.clipboard.writeText(link); done = true; } catch { /* the box below */ }
    if (name === 'share') refresh(true); const q = body.querySelector('.ps-link');
    if (!done && q) { q.focus(); q.select(); try { done = document.execCommand('copy'); } catch { /* by hand then */ } }
    u.toast(done ? 'Copied' : 'Press and hold the link to copy it');
  }
  function download(blob, file) { const a = document.createElement('a'), href = URL.createObjectURL(blob); a.href = href; a.download = file; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(href), 20000); }
  const slug = (s) => s.replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '').toLowerCase() || 'film';

  /* ------------------------------------------------------------ how to */
  /** Lines to tap into the script: each with the first friends it would work for at the end of the script as it is now (nobody can come in twice). */
  let tried = [];      // worked out when the panel opens and after each one taken, not at every letter typed beside it
  function tries() {
    const by = people(), n = C.ANIMAL_IDS.map((id) => by[id].name).sort((p, q) => (q === by.rabbit.name) - (p === by.rabbit.name)), text = ed.text.replace(/\s+$/, ''), at = text ? text.split('\n').length : 0;
    const works = (s) => safely(() => { const l = app.script.compile((text ? text + '\n' : '') + s).lines[at]; return !l || !l.error; }, true);
    const pairs = n.map((a, i) => [a, n[(i + 1) % n.length]]).concat(n.map((a, i) => [a, n[(i + 2) % n.length]]));
    return tried = [(a) => `${a} enters from the left`, (a) => `${a} poops to the right`, () => 'a toilet appears on the right', (a) => `${a} drops in from the top`, (a) => `${a} says: not again`, (a) => `meanwhile ${a} laughs`, (a) => `${a} dances for 3 seconds`,
      (a, b) => `${a} walks to ${b} slowly`, (a) => `camera pushes in on ${a}`, () => 'caption: later that day', () => 'sound: thunder', () => 'wait a beat'].map((f) => { const p = pairs.find((q) => works(f(...q))); return p ? f(...p) : ''; }).filter(Boolean);
  }
  const TITLES = { acts: 'Things a friend can do', poops: 'Pooping', gaits: 'Getting about', places: 'Where', edges: 'In and out by', props: 'Things', camera: 'Camera', sounds: 'Sounds, as in  sound: thunder', touches: 'To each other', speech: 'Talking', sets: 'Places, as in  set: tokyo', tunes: 'Music, as in  music: sneaky', timing: 'When, and how fast' };
  const ELSEWHERE = new Set(['friends', 'groups']);      // they have panels of their own
  function flat(v) { if (Array.isArray(v)) return v.map((q) => (typeof q === 'string' ? q : q && (q.label || q.text || q.name))).filter(Boolean).slice(0, 60); if (v && typeof v === 'object') return Object.values(v).map((q) => (Array.isArray(q) ? q[0] : typeof q === 'string' ? q : '')).filter((q) => typeof q === 'string' && q).slice(0, 90); return typeof v === 'string' ? [v] : []; }
  P.help = { title: 'How to', draw() {
    const w = { ...(app.script.words || {}) }, snd = safely(() => app.audio && app.audio.names, null); if (snd && snd.length && !w.sounds) w.sounds = [...snd];
    return `<ol class="ps-how"><li>One line, one thing that happens. They play from top to bottom.</li><li>Start with <b>who</b>, then <b>what</b>: the row under the script shows what can come next, and what you can add to a line that already works.</li><li>Begin a line with <b>meanwhile</b> and it happens together with the line above.</li><li>Give a friend a new name with the pencil in <b>Cast</b>, or write it: <b>Unko is the rabbit</b>.</li></ol>
      <h3>Add one of these</h3><div class="ps-starters">${(tried.length ? tried : tries()).map((t, i) => `<button type="button" class="pf-btn ps-chip is-try" data-act="try" data-i="${i}">${esc(t)}</button>`).join('')}</div>`
      + Object.keys(w).filter((k) => !ELSEWHERE.has(k)).map((k) => { const l = flat(w[k]); return l.length ? `<h3>${esc(TITLES[k] || k[0].toUpperCase() + k.slice(1))}</h3><p class="ps-vocab">${l.map((q) => `<span>${esc(q)}</span>`).join('')}</p>` : ''; }).join('')
      + (coarse() ? '' : '<h3>Keys</h3><p class="ps-keys"><span><kbd class="pf-key">Tab</kbd> take the first choice</span><span><kbd class="pf-key">Ctrl</kbd> <kbd class="pf-key">Space</kbd> show the choices</span><span><kbd class="pf-key">Ctrl</kbd> <kbd class="pf-key">Enter</kbd> play or pause</span><span><kbd class="pf-key">Ctrl</kbd> <kbd class="pf-key">Shift</kbd> <kbd class="pf-key">Enter</kbd> play from this line</span></p>') + padHelp();
  }, close() { tried = []; } };

  /* ------------------------------------------------------------ open, close, draw */
  function open(n) {
    if (rec.on === 'busy' && n !== 'share') return; if (name && name !== n) leave();
    renaming = ''; if (n === 'share' && name !== 'share') link = '';
    name = n; if (n === 'build') { startLine(); if (coarse()) ed.ta.blur(); } else if (!dock) ed.ta.blur();
    refresh(true); body.scrollTop = 0; u.layout();
  }
  function leave() { const p = P[name]; if (p && p.close) p.close(); }
  function close() { if (!name || rec.on === 'busy') return; leave(); name = ''; renaming = ''; if (dock) open('cast'); else { refresh(true); u.layout(); } }
  let shown = '';
  function refresh(force) {
    setHidden(node, !name); u.tools(name); if (!name) { shown = ''; return; }
    if (!force && node.contains(document.activeElement) && /INPUT/.test(document.activeElement.tagName)) return;
    if (!force && rec.on === 'busy') return;
    head.textContent = P[name].title; setHidden(node.querySelector('[data-act=close]'), rec.on === 'busy' || dock && name === 'cast');
    const html = safely(() => P[name].draw(), '<p class="ps-say">This did not open.</p>'); if (html !== shown || force) {
      const at = document.activeElement, act = body.contains(at) && at.dataset ? [at.dataset.act, at.dataset.id, at.dataset.i] : null; body.innerHTML = shown = html;
      if (act && act[0]) { const q = [...body.querySelectorAll(`[data-act="${act[0]}"]`)].find((b) => b.dataset.id === act[1] && b.dataset.i === act[2]); if (q) q.focus({ preventScroll: true }); }      // redrawing must not lose a keyboard's place
    }
    if (renaming) { const i = body.querySelector('.is-edit input'); if (i) { i.focus(); i.select(); } }
    meter();
  }
  const nextPick = () => { refresh(true); body.scrollTop = 0; };

  const ACT = {
    close, who(b) { ed.insertWord(people()[b.dataset.id].name); if (!dock) { close(); } },
    rename(b) { renaming = b.dataset.id; refresh(true); }, nameok(b) { rename(b.closest('form')); },
    set(b) { change('set', b.dataset.id); }, tune(b) { change('music', b.dataset.id); },
    shape(b) { safely(() => app.setFormat(b.dataset.id)); refresh(true); u.layout(); },
    pick(b) { steps.push(ed.line); ed.take(+b.dataset.i); ed.shut(); nextPick(); },
    stepback() { const was = steps.pop() || '', s = ed.startOf(ed.caretLine); ed.replace(s, s + ed.line.length, was); ed.shut(); nextPick(); },
    buildnext() { steps = []; ed.newLine(); began = true; nextPick(); }, buildsee() { u.playHere(); },
    buildtype() { began = false; steps = []; name = ''; if (dock) name = 'cast'; refresh(true); u.layout(); ed.ta.inputMode = 'text'; ed.ta.focus({ preventScroll: true }); },
    film(b) { u.flush(); safely(() => app.openFilm(b.dataset.id)); u.showFilm(); if (dock) refresh(true); else close(); },
    filmnew() { u.flush(); safely(() => app.newFilm(free('Film'), '', app.format)); save(); u.showFilm(); if (dock) refresh(true); else close(); if (!coarse()) ed.ta.focus(); },
    filmcopy(b) { u.flush(); const f = films().find((q) => q.id === b.dataset.id); if (f) { safely(() => app.newFilm(('Copy of ' + f.name).slice(0, 60), f.text, f.format)); save(); u.showFilm(); refresh(true); } },
    filmdel(b) { remove(b.dataset.id); }, starter(b) { const s = app.script.starters[+b.dataset.i]; if (s) { openReady(s.name, s.text); if (dock) refresh(true); else close(); } },
    surprise() { surprise(); if (!dock) close(); else refresh(true); },
    try(b) { const t = tried[+b.dataset.i], n = ed.lines.length - 1, end = ed.text.length; ed.replace(end, end, (ed.lines[n].trim() ? '\n' : '') + t); ed.shut(); u.toast('Added at the end'); tries(); refresh(); },
    record, reccancel() { rec.off = true; safely(() => app.film.cancel()); },
    async recsave() { try { await app.film.save(rec.out, fileName()); } catch { download(rec.out.blob, slug(fileName()) + '.' + (rec.out.ext || 'mp4')); } },
    async recshare() { try { await app.film.share(rec.out, fileName()); } catch (err) { if (!err || err.name !== 'AbortError') u.toast('Sharing did not work here. Save it instead'); } },
    link: copyLink,
    async picture() { u.flush(); try { const p = await app.picture(); if (!p) throw new Error('no picture'); download(p, slug(fileName()) + '.png'); u.toast('Picture saved'); } catch (err) { console.warn('ui: picture', err); u.toast('The picture could not be made'); } },
  };
  function rename(form) {
    if (!form || !renaming) return; const id = form.dataset.id, v = form.querySelector('input').value; renaming = '';
    if (C.ANIMALS[id]) { const r = renamed(ed.text, id, v, C.ANIMALS, (ed.fresh() || {}).cast); if (r.error) u.toast(r.error); else if (r.text !== ed.text) { u.flush(); ed.setAll(r.text); } }
    else { const f = films().find((q) => q.id === id); if (f && v.trim()) { f.name = v.trim().slice(0, 60); save(); u.showName(); } }
    refresh(true);
  }
  node.addEventListener('click', (e) => { const b = e.target.closest('[data-act]'); if (b && !b.disabled && ACT[b.dataset.act]) { e.preventDefault(); ACT[b.dataset.act](b); } });
  node.addEventListener('submit', (e) => { e.preventDefault(); rename(e.target); });
  node.addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.stopPropagation(); if (renaming) { renaming = ''; refresh(true); } else close(); } else if (e.key === 'Enter' && e.target.dataset.in) { e.preventDefault(); e.target.blur(); } });
  node.addEventListener('input', (e) => { const d = e.target.dataset; if (d.vol) e.target.style.setProperty('--p', e.target.value + '%'), safely(() => app.setVolume(d.vol, e.target.value / 100)); });
  node.addEventListener('change', (e) => { if (e.target.dataset.in === 'title') change('title', e.target.value.replace(/\n/g, ' ').trim()); });
  node.addEventListener('mousedown', (e) => { if (dock && e.target.closest('button')) e.preventDefault(); });      // a click beside the text does not take the caret away from it

  return {
    node, open, close, refresh, surprise,
    /** For a controller, in "make a line": the line before or after this one (an empty one is not left behind). */
    toLine(by) {
      if (name !== 'build') return; u.flush(); let n = ed.caretLine;
      if (!ed.line.trim() && ed.lines.length > 1) { const s = ed.startOf(n), e = s + ed.line.length; if (n) ed.replace(s - 1, e, ''); else ed.replace(0, e + 1, ''); if (by > 0) n--; }
      steps = []; began = false; ed.goTo(Math.max(0, Math.min(ed.lines.length - 1, n + by))); nextPick();
    },
    /** And its last bit away: the last choice, or in a line that was there already the last word; an empty line goes. */
    lessLine() {
      if (name !== 'build') return; if (steps.length) { ACT.stepback(); return; }
      const s = ed.startOf(ed.caretLine), l = ed.line, e = s + l.length;
      if (l.trim()) ed.replace(s, e, l.replace(/\s*\S+\s*$/, '')); else if (ed.caretLine > 0) { ed.replace(s - 1, e, ''); began = false; } else if (ed.lines.length > 1) ed.replace(0, e + 1, '');
      ed.shut(); nextPick();
    }, get name() { return name; }, get busy() { return rec.on === 'busy'; },
    toggle(n) { if (name === n && !(dock && n === 'cast')) close(); else open(n); },
    setDock(d) { if (d === dock) return; dock = d; if (d && !name) open('cast'); else if (!d && name === 'cast') { name = ''; refresh(true); } else refresh(true); },
  };
}
