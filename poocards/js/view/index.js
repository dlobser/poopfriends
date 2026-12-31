// The card floating in the air (CONTRACT.md section 3.7): createViewer({ render, io }) -> viewer. What was settled here: NOTES.md.
import { SOUND } from '../core/catalog.js';
import { aspect, faceList } from '../core/model.js';
import { createMotion } from './motion.js';
import { createScene } from './scene.js';
import { createFlat } from './flat.js';
import { createSpeaker, pcm } from './sounds.js';
import { needsEars, record } from './record.js';
import { makeLink } from './link.js';

const el = (tag, cls, props = {}, ...kids) => { const e = document.createElement(tag); if (cls) e.className = cls; for (const k in props) k.startsWith('on') ? (e[k] = props[k]) : k in e ? (e[k] = props[k]) : e.setAttribute(k, props[k]); e.append(...kids); return e; };
const btn = (words, cls, onclick) => el('button', 'pf-btn ' + cls, { type: 'button', onclick }, words);
const sizeFor = (card, long) => { const a = aspect(card); return a >= 1 ? [long, Math.round(long / a)] : [Math.round(long * a), long]; };
const wordsOn = (card, id) => card.faces[id].items.filter((i) => i.t === 'txt' && i.text.trim() && i.al > 0.05).sort((a, b) => a.y - b.y).map((i) => i.text.replace(/\s+/g, ' ').trim()).join('. ');
const save = (blob, name) => { const url = URL.createObjectURL(blob), a = el('a', '', { href: url, download: name }); a.style.display = 'none'; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 60000); };
const canSend = (file) => { try { return !!navigator.canShare?.({ files: [file] }); } catch { return false; } };
const SHAPES = [['Upright', 1080, 1920], ['Square', 1080, 1080], ['Wide', 1920, 1080]];

export function createViewer({ render, io: ownIO = null, flat = false } = {}) {
  let ok = false; if (!flat) try { const g = document.createElement('canvas').getContext('webgl2'); ok = !!g; g?.getExtension('WEBGL_lose_context')?.loseContext(); } catch { /* it has none */ }
  const speaker = createSpeaker(); let current = null;

  /** every face's picture, one after the other */
  async function pictures(card, long, each) { const [w, h] = sizeFor(card, long), out = {}; for (const { id } of faceList(card)) { out[id] = await render(card, id, w, h); if (each && each(id, out[id]) === false) break; } return out; }

  async function video(card, o = {}) { const w = o.width || 1080, h = o.height || 1920; o.onprogress?.(0); const ears = needsEars(o.only); return record(card, await pictures(card, Math.min(1536, Math.max(512, Math.round(Math.max(w, h) * 0.8)))), { ...o, ears }); }

  function open(card, host, { shared = false, onMake, onEdit, onClose, io = ownIO } = {}) {
    current?.close(); const calm = matchMedia('(prefers-reduced-motion: reduce)').matches, fold = card.size.fold, inside = fold === 'none' ? ['back'] : ['inL', 'inR'], turns = fold === 'none';
    const ac = new AbortController(), on = (t, k, f, o = {}) => t.addEventListener(k, f, { signal: ac.signal, ...o });
    const root = el('div', 'cv-view'), hint = el('div', 'cv-hint pf-plate paper', { 'aria-hidden': 'true' }, turns ? 'Tap to turn it over' : 'Tap to open'), foot = el('div', 'cv-foot'), says = el('div', 'cv-says', { role: 'status' }), read = el('div', 'cv-read', { 'aria-live': 'polite' });
    if (host === document.body || getComputedStyle(host).position === 'static') root.classList.add('whole');
    const front = wordsOn(card, 'front'), label = (o) => (turns ? 'A greeting card floating in the air. ' : 'A folded greeting card floating in the air. ') + (o ? `It is ${turns ? 'turned over' : 'open'}. ` : `On the front: ${front || 'a picture, no words'}. `) + `Press Enter to ${turns ? 'turn it' : o ? 'shut it' : 'open it'}.`;
    let canvas = el('canvas', 'cv-air', { tabIndex: 0, role: 'button', ariaLabel: label(false) }), scene = null; canvas.setAttribute('aria-label', label(false));
    root.append(canvas, hint, foot, says, read); host.append(root);
    if (ok) try { scene = createScene(canvas); } catch (e) { console.log('Card Shop view: ' + e.message); } if (scene && !scene.ok) scene = null;
    if (!scene) { const box = el('div', 'cv-air cv-noair', { tabIndex: 0 }); box.setAttribute('role', 'button'); box.setAttribute('aria-label', label(false)); canvas.replaceWith(box); canvas = box; }
    const paper = scene ? null : createFlat(canvas, card, calm), k = Math.max(card.size.w, card.size.h), m = createMotion({ fold, w: card.size.w / k, h: card.size.h / k, calm, seed: (Date.now() % 9999) + 1 }); if (scene) scene.size(card.size);
    let closed = false, manual = false, raf = 0, last = 0, tick = 0, W = 0, H = 0, wantOpen = false, loaded = {}, dirty = true, filming = null, lateTimer = 0, saysTimer = 0;
    const say = (t, ms = 4200) => { says.textContent = t; says.classList.toggle('up', !!t); clearTimeout(saysTimer); if (t) saysTimer = setTimeout(() => say(''), ms); };

    /* ---------- the picture */
    const measure = () => { const r = root.getBoundingClientRect(); W = Math.max(1, r.width); H = Math.max(1, r.height); hint.style.bottom = foot.offsetHeight + 'px'; dirty = true; }, D = () => Math.min(devicePixelRatio || 1, 2);
    function draw() {
      if (!W) measure(); const d = D(), f = foot.offsetHeight, hh = hint.offsetHeight, wide = W > H;
      if (scene) scene.draw(m, { W: Math.round(W * d), H: Math.round(H * d), top: [(wide ? 26 : 58) * d, (wide ? 14 : 58) * d], bottom: [(f + hh + 22) * d, (f + 6) * d], side: [wide ? 0.6 : 0.74, wide ? 0.9 : 0.965], tall: [wide ? 0.94 : 0.82, 0.97] }); else paper.layout(W, H, f + 40);
      dirty = false;
    }
    function frame(t) {
      raf = 0; if (closed || manual) return; raf = requestAnimationFrame(frame); if (filming || document.hidden) { last = t; return; }
      if (!last) last = t; tick++; if (!scene) { if (dirty) draw(); return; } if (m.still && !dirty) { last = t; return; }        // nothing moves: nothing is drawn
      if (!m.busy && t - last < 1000 / 34) return;                     // merely floating: about thirty pictures a second are plenty, and a phone stays cool
      const dt = Math.min(0.1, (t - last) / 1000); last = t; m.step(dt); draw();
    }
    const ro = new ResizeObserver(() => { measure(); if (manual || !scene) draw(); }); ro.observe(root); ro.observe(foot);

    /* ---------- opening */
    const all = () => inside.every((i) => loaded[i]);
    function openCard() {
      if (closed || m.open) return; speaker.hush(); if (!all() && !wantOpen) { wantOpen = true; speaker.play('none'); lateTimer = setTimeout(() => { loaded = Object.fromEntries(inside.map((i) => [i, 1])); openCard(); }, 5000); return; }      // the inside is still being drawn: it opens as soon as it is there
      if (!all()) return; clearTimeout(lateTimer); wantOpen = false; m.openIt(); paper?.set(true); speaker.play(card.sound); hint.classList.add('gone'); canvas.setAttribute('aria-label', label(true)); read.textContent = inside.map((i) => wordsOn(card, i)).filter(Boolean).join('. ') || 'There are no words on this side.'; dirty = true; if (paper) draw();
    }
    function shutCard() { if (closed || !m.open) { wantOpen = false; return; } m.shutIt(); paper?.set(false); speaker.hush(); canvas.setAttribute('aria-label', label(false)); read.textContent = ''; dirty = true; if (paper) draw(); }
    const flip = () => (m.open ? shutCard() : openCard());

    /* ---------- hands */
    let hand = null; const at = (e) => { const r = root.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * 2 - 1, (e.clientY - r.top) / r.height * 2 - 1]; };
    on(canvas, 'pointerdown', (e) => { if (hand || e.button > 0) return; hand = { id: e.pointerId, x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, t: e.timeStamp, far: 0 }; try { canvas.setPointerCapture(e.pointerId); } catch { /* a made-up press */ } });
    on(root, 'pointermove', (e) => { if (e.pointerType === 'mouse') m.lean(...at(e)); if (!hand || e.pointerId !== hand.id) return; const dx = e.clientX - hand.x, dy = e.clientY - hand.y, was = hand.far; hand.far = Math.max(hand.far, Math.hypot(e.clientX - hand.x0, e.clientY - hand.y0)); const slack = e.pointerType === 'mouse' ? 6 : 11; if (hand.far < slack) return; if (was < slack) m.grab(); m.drag(dx * 0.0085, dy * 0.006, Math.max(0.004, (e.timeStamp - hand.t) / 1000)); hand.x = e.clientX; hand.y = e.clientY; hand.t = e.timeStamp; dirty = true; });
    const up = (e, tap) => { if (!hand || e.pointerId !== hand.id) return; const slack = e.pointerType === 'mouse' ? 6 : 11, still = hand.far < slack; hand = null; if (!still) m.drop(); else if (tap) flip(); };
    on(canvas, 'pointerup', (e) => up(e, true)); on(canvas, 'pointercancel', (e) => up(e, false)); on(root, 'pointerleave', () => m.lean(0, 0));
    // keys belong to this view while it is up; whatever is underneath (the editor bins things with Delete) must not hear them
    on(window, 'keydown', (e) => {
      const field = e.target.closest?.('button, input, a'); if (e.key === 'Escape') { if (panel) panel.shut(); else if (!shared) { e.preventDefault(); e.stopImmediatePropagation(); close(); return; } }
      else if ((e.key === 'Enter' || e.key === ' ' || e.code === 'Space') && !(field && root.contains(field)) && !panel) { e.preventDefault(); if (!e.repeat) flip(); }
      if (!shared || root.contains(e.target)) e.stopImmediatePropagation();
    }, { capture: true });

    /* ---------- the buttons */
    let panel = null;
    if (shared) { if (onMake) foot.append(btn('Make your own', 'pink lg', () => onMake())); if (onEdit) foot.append(btn('Change this one', 'sm paper', () => onEdit(card))); foot.classList.add('sent'); }
    else {
      if (io?.link) {
        const linked = async () => { const l = await makeLink(card, io); return l; }, note = (l) => [...l.dropped, ...l.softened].join(' ') + (l.dropped.length ? ' A video shows it all.' : '');
        foot.append(btn('Copy link', 'yel', async () => { let l; try { l = await linked(); } catch (e) { console.log(e); say('This card could not be put into a link. Save a video instead.'); return; } let done = false; try { await navigator.clipboard.writeText(l.url); done = true; } catch { const t = el('textarea', '', { value: l.url }); root.append(t); t.select(); try { done = document.execCommand('copy'); } catch { /* no way to copy */ } t.remove(); } const more = note(l); say(done ? 'The link is copied. ' + more : 'The browser would not copy the link.', more ? 9000 : 3500); }));
        if (navigator.share) foot.append(btn('Share', 'mint', async () => { try { const l = await linked(), more = note(l); if (more) say(more, 9000); await navigator.share({ title: card.name, text: 'A card for you. Tap it to open it.', url: l.url }); } catch (e) { if (e.name !== 'AbortError') { console.log(e); say('Sharing did not work here. Copy the link instead.'); } } }));
      }
      foot.append(btn('Save a video', 'sky', () => film())); root.append(btn('Close', 'cv-close sm paper', () => close()));
    }
    function film() {
      if (panel) return; let shape = 0, made = null; const seg = el('div', 'pf-seg', { role: 'group', ariaLabel: 'Shape' }), bar = el('u'), slot = el('i', 'cv-bar', { hidden: true }, bar), line = el('p', '', {}, 'The card floats in, opens with its sound, and shuts again.'), row = el('div', 'cv-row'), box = el('div', 'cv-panel pf-slab', { role: 'dialog' }, el('b', '', {}, 'Save a video'), seg, line, slot, row);
      box.setAttribute('aria-label', 'Save a video'); SHAPES.forEach(([name], i) => seg.append(btn(name, 'sm', () => { if (filming) return; shape = i; made = null; paint(); }))); const mark = () => [...seg.children].forEach((b, i) => { b.classList.toggle('on', i === shape); b.setAttribute('aria-pressed', i === shape); b.disabled = !!filming; });
      const shutPanel = () => { filming?.abort(); filming = null; box.remove(); panel = null; last = 0; dirty = true; canvas.focus({ preventScroll: true }); };
      const send = async () => { try { await navigator.share({ files: [new File([made.blob], made.name, { type: made.type })], title: card.name }); } catch (e) { if (e.name !== 'AbortError') { console.log(e); line.textContent = 'Sharing did not work here. Save it instead.'; } } };
      async function make() {
        speaker.hush(); const me = filming = new AbortController(), [, width, height] = SHAPES[shape]; slot.hidden = false; bar.style.width = '0'; line.textContent = 'Filming. This takes a few moments.'; paint();
        try { const r = await video(card, { width, height, signal: me.signal, onprogress: (p) => { bar.style.width = Math.round(p * 100) + '%'; } }); if (me.signal.aborted) return; made = r; line.textContent = `Done: ${r.seconds} seconds, ${(r.blob.size / 1048576).toFixed(1)} MB.`; } catch (e) { if (e.name === 'AbortError' || me.signal.aborted) return; console.log(e); line.textContent = e.message || 'The video did not work out.'; } finally { if (filming === me) filming = null; } slot.hidden = true; last = 0; paint();
      }
      function paint() { mark(); const kids = filming ? [btn('Stop', 'paper', shutPanel)] : made ? [btn('Save it', 'pink', () => save(made.blob, made.name)), ...(canSend(new File([made.blob], made.name, { type: made.type })) ? [btn('Share it', 'mint', send)] : []), btn('Done', 'paper', shutPanel)] : [btn('Make the video', 'pink', make), btn('Not now', 'paper', shutPanel)]; row.replaceChildren(...kids); kids[0].focus({ preventScroll: true }); }
      panel = { shut: shutPanel }; root.append(box); paint();
    }

    function close() { if (closed) return; closed = true; filming?.abort(); cancelAnimationFrame(raf); clearTimeout(lateTimer); clearTimeout(saysTimer); clearTimeout(warm); ac.abort(); ro.disconnect(); speaker.close(); scene?.lose(); paper?.remove(); root.remove(); if (current === me) current = null; onClose?.(); }

    /* ---------- the pictures come one by one, the front first */
    measure(); const long = scene ? (Math.min(W, H) < 600 ? 896 : D() > 1.4 && Math.max(W, H) > 1100 ? 1400 : 1024) : 900;
    const ready = pictures(card, long, (id, pic) => { if (closed) return false; (scene || paper).face(id, pic); loaded[id] = 1; dirty = true; if (id === 'front') { m.start(); root.classList.add('up'); } if (paper || manual) draw(); if (wantOpen && all()) openCard(); }).catch((e) => { console.error('Card Shop view: a picture did not come', e); if (!closed) say('Part of this card could not be drawn.'); for (const i of ['front', ...inside]) loaded[i] = 1; m.start(); root.classList.add('up'); if (wantOpen) openCard(); }).then(() => {});
    const warm = setTimeout(() => { if (!closed) pcm(card.sound); }, 500);          // worked out before the press, so that it starts with the card
    canvas.focus({ preventScroll: true }); raf = requestAnimationFrame(frame);
    const me = { close, openCard, shutCard, step(dt = 0) { manual = true; if (closed) return; m.step(dt); draw(); }, ready, motion: m, root, canvas, get opened() { return m.open; }, film: () => film() }; current = me; return me;
  }

  return { get ok() { return ok; }, open, sound: (id) => (SOUND[id] ? speaker.play(id) : false), hush: () => speaker.hush(), video, link: (card, io = ownIO) => makeLink(card, io) };
}
