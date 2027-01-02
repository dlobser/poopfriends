// The card floating in the air (CONTRACT.md section 3.7): createViewer({ render, io }) -> viewer. What was settled here: NOTES.md.
import { SOUND } from '../core/catalog.js';
import { aspect, faceList, ownPics } from '../core/model.js';
import { createMotion } from './motion.js';
import { createScene } from './scene.js';
import { createFlat } from './flat.js';
import { createSpeaker, pcm } from './sounds.js';
import { needsEars, record } from './record.js';
import { makeLink } from './link.js';
import { createZoom } from './zoom.js';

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

  function open(card, host, { shared = false, onMake, onEdit, onClose, onPrint, onPicture, io = ownIO } = {}) {
    current?.close(); const calm = matchMedia('(prefers-reduced-motion: reduce)').matches, fold = card.size.fold, inside = fold === 'none' ? ['back'] : ['inL', 'inR'], turns = fold === 'none';
    const ac = new AbortController(), on = (t, k, f, o = {}) => t.addEventListener(k, f, { signal: ac.signal, ...o });
    const root = el('div', 'cv-view'), hint = el('div', 'cv-hint pf-plate paper', { 'aria-hidden': 'true' }, (turns ? 'Tap to turn it over. ' : 'Tap to open. ') + (matchMedia('(pointer:coarse)').matches ? 'Pinch to zoom.' : 'Scroll to zoom.')), foot = el('div', 'cv-foot'), says = el('div', 'cv-says', { role: 'status' }), read = el('div', 'cv-read', { 'aria-live': 'polite' });
    if (host === document.body || getComputedStyle(host).position === 'static') root.classList.add('whole');
    const front = wordsOn(card, 'front'), label = (o) => (turns ? 'A greeting card floating in the air. ' : 'A folded greeting card floating in the air. ') + (o ? `It is ${turns ? 'turned over' : 'open'}. ` : `On the front: ${front || 'a picture, no words'}. `) + `Press Enter to ${turns ? 'turn it' : o ? 'shut it' : 'open it'}.`;
    let canvas = el('canvas', 'cv-air', { tabIndex: 0, role: 'button', ariaLabel: label(false) }), scene = null; canvas.setAttribute('aria-label', label(false));
    root.append(canvas, hint, foot, says, read); host.append(root);
    if (ok) try { scene = createScene(canvas); } catch (e) { console.log('Card Shop view: ' + e.message); } if (scene && !scene.ok) scene = null;
    if (!scene) { const box = el('div', 'cv-air cv-noair', { tabIndex: 0 }); box.setAttribute('role', 'button'); box.setAttribute('aria-label', label(false)); canvas.replaceWith(box); canvas = box; }
    const paper = scene ? null : createFlat(canvas, card, calm), k = Math.max(card.size.w, card.size.h), m = createMotion({ fold, w: card.size.w / k, h: card.size.h / k, calm, seed: (Date.now() % 9999) + 1 }), zoom = createZoom({ calm }); if (scene) scene.size(card.size);
    let closed = false, manual = false, raf = 0, last = 0, tick = 0, W = 0, H = 0, wantOpen = false, loaded = {}, dirty = true, filming = null, lateTimer = 0, saysTimer = 0;
    const say = (t, ms = 4200) => { says.textContent = t; says.classList.toggle('up', !!t); clearTimeout(saysTimer); if (t) saysTimer = setTimeout(() => say(''), ms); };

    /* ---------- the picture */
    const measure = () => { const r = root.getBoundingClientRect(); W = Math.max(1, r.width); H = Math.max(1, r.height); hint.style.bottom = foot.offsetHeight + 'px'; dirty = true; }, D = () => Math.min(devicePixelRatio || 1, 2);
    function draw() {
      if (!W) measure(); homeB.hidden = !zoom.on; root.classList.toggle('near', zoom.on); m.near = Math.min(1, Math.max(0, (zoom.z - 1) / 0.5)); let b = null; const d = D(), f = foot.offsetHeight, hh = hint.offsetHeight, wide = W > H;
      if (scene) { b = scene.draw(m, { zoom: zoom.on ? { z: zoom.z, x: zoom.x * d, y: zoom.y * d } : null, W: Math.round(W * d), H: Math.round(H * d), top: [(wide ? 26 : 58) * d, (wide ? 14 : 58) * d], bottom: [(f + hh + 22) * d, (f + 6) * d], side: [wide ? 0.6 : 0.74, wide ? 0.9 : 0.965], tall: [wide ? 0.94 : 0.82, 0.97] }); if (b) b = { cx: b.cx / d, cy: b.cy / d, hw: b.hw / d, hh: b.hh / d }; } else b = paper.layout(W, H, f + 40, zoom);
      dirty = false; if (b) zoom.card(b); if (zoom.z > 1.6 && !zoom.busy && !sharpT && (m.open ? inside : ['front']).some((i) => !sharp.has(i) && loaded[i])) sharpT = setTimeout(sharper, 400);
    }
    function frame(t) {
      raf = 0; if (closed || manual) return; raf = requestAnimationFrame(frame); if (filming || document.hidden) { last = t; return; }
      if (!last) last = t; tick++; if (!scene) { if (zoom.busy) zoom.step(Math.min(0.1, (t - last) / 1000)); last = t; if (dirty || zoom.busy || zoom.on === homeB.hidden) draw(); return; } if (m.still && !dirty && !zoom.busy) { last = t; return; }        // nothing moves: nothing is drawn
      if (!m.busy && !zoom.busy && !pinch && !pan && t - last < 1000 / 34) return;                     // merely floating: about thirty pictures a second are plenty, and a phone stays cool
      const dt = Math.min(0.1, (t - last) / 1000); last = t; zoom.step(dt); m.step(dt); draw();
    }
    const ro = new ResizeObserver(() => { measure(); if (manual || !scene) draw(); }); ro.observe(root); ro.observe(foot);

    /* ---------- opening */
    const all = () => inside.every((i) => loaded[i]);
    function openCard() {
      if (closed || m.open) return; speaker.hush(); if (!all() && !wantOpen) { wantOpen = true; speaker.play('none'); lateTimer = setTimeout(() => { loaded = Object.fromEntries(inside.map((i) => [i, 1])); openCard(); }, 5000); return; }      // the inside is still being drawn: it opens as soon as it is there
      if (!all()) return; clearTimeout(lateTimer); wantOpen = false; zoom.home(); m.openIt(); paper?.set(true); speaker.play(card.sound); hint.classList.add('gone'); canvas.setAttribute('aria-label', label(true)); read.textContent = inside.map((i) => wordsOn(card, i)).filter(Boolean).join('. ') || 'There are no words on this side.'; dirty = true; if (paper) draw();
    }
    function shutCard() { if (closed || !m.open) { wantOpen = false; return; } zoom.home(); m.shutIt(); paper?.set(false); speaker.hush(); canvas.setAttribute('aria-label', label(false)); read.textContent = ''; dirty = true; if (paper) draw(); }
    const flip = () => (m.open ? shutCard() : openCard());

    /* ---------- a closer look (zoom.js). The pictures were drawn for the card at its usual size: close by, the sides on show are drawn again, larger, once */
    let sharpT = 0; const sharp = new Set(), homeB = btn('Reset view', 'cv-home sm paper', () => { zoom.home(); dirty = true; canvas.focus({ preventScroll: true }); }); homeB.hidden = true; root.append(homeB);
    async function sharper() {
      try { const [w, h] = sizeFor(card, Math.min(W, H) < 600 ? 1800 : 2600); for (const id of m.open ? inside : ['front']) { if (closed || sharp.has(id) || zoom.z < 1.5 || filming || !loaded[id]) continue; if (pinch || pan || hand) break; sharp.add(id); const p = await render(card, id, w, h); if (closed) return; (scene || paper).face(id, p); dirty = true; if (manual) draw(); } } catch (e) { console.log('Card Shop view: no sharper picture', e); } finally { sharpT = closed ? 1 : 0; }
    }
    const mid = (x, y) => { const r = root.getBoundingClientRect(); return [x - r.left - r.width / 2, y - r.top - r.height / 2]; };

    /* ---------- hands: one turns the card and taps it; two (or the wheel, or the right button, or Shift) look closer and move it about */
    let hand = null, pinch = null, pan = null, spent = false, tapped = null; const fingers = new Map(); const at = (e) => { const r = root.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * 2 - 1, (e.clientY - r.top) / r.height * 2 - 1]; };
    const twoOf = () => { const [a, b] = [...fingers.values()]; return { x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2, d: Math.max(12, Math.hypot(a[0] - b[0], a[1] - b[1])) }; };
    on(canvas, 'pointerdown', (e) => {
      if (e.pointerType === 'mouse') { if (!hand && !pan && (e.button === 1 || e.button === 2 || (e.button === 0 && e.shiftKey))) { e.preventDefault(); pan = { id: e.pointerId, x: e.clientX, y: e.clientY }; canvas.classList.add('pan'); try { canvas.setPointerCapture(e.pointerId); } catch { /* a made-up press */ } return; } }
      else { fingers.set(e.pointerId, [e.clientX, e.clientY]); if (fingers.size > 1) { if (hand) { if (hand.far >= 11) m.drop(); hand = null; } try { canvas.setPointerCapture(e.pointerId); } catch { /* a made-up press */ } spent = true; pinch = twoOf(); return; } }
      if (hand || pan || spent || e.button > 0) return; hand = { id: e.pointerId, x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, t: e.timeStamp, far: 0 }; try { canvas.setPointerCapture(e.pointerId); } catch { /* a made-up press */ } });
    on(root, 'pointermove', (e) => {
      if (fingers.has(e.pointerId)) { fingers.set(e.pointerId, [e.clientX, e.clientY]); if (pinch && fingers.size > 1) { const n = twoOf(); zoom.by(n.d / pinch.d, ...mid(pinch.x, pinch.y)); zoom.pan(n.x - pinch.x, n.y - pinch.y); pinch = n; dirty = true; return; } }
      if (pan && e.pointerId === pan.id) { zoom.pan(e.clientX - pan.x, e.clientY - pan.y); pan.x = e.clientX; pan.y = e.clientY; dirty = true; return; }
      if (e.pointerType === 'mouse') m.lean(...at(e)); if (!hand || e.pointerId !== hand.id) return; const dx = e.clientX - hand.x, dy = e.clientY - hand.y, was = hand.far; hand.far = Math.max(hand.far, Math.hypot(e.clientX - hand.x0, e.clientY - hand.y0)); const slack = e.pointerType === 'mouse' ? 6 : 11; if (hand.far < slack) return; if (was < slack) m.grab(); m.drag(dx * 0.0085, dy * 0.006, Math.max(0.004, (e.timeStamp - hand.t) / 1000)); hand.x = e.clientX; hand.y = e.clientY; hand.t = e.timeStamp; dirty = true;
    });
    // a tap opens it at once, as ever; only when the card is close does a tap wait a moment, because two of them put the view back
    const tapAt = (e) => { if (!zoom.on) { flip(); return; } if (tapped && Math.hypot(e.clientX - tapped.x, e.clientY - tapped.y) < 40) { clearTimeout(tapped.t); tapped = null; zoom.home(); dirty = true; return; } clearTimeout(tapped?.t); tapped = { x: e.clientX, y: e.clientY, t: setTimeout(() => { tapped = null; if (!closed) flip(); }, 290) }; };
    const up = (e, tap) => {
      if (pan && e.pointerId === pan.id) { pan = null; canvas.classList.remove('pan'); return; }
      if (fingers.delete(e.pointerId)) { if (pinch) { if (fingers.size > 1) pinch = twoOf(); else { pinch = null; if (zoom.z < 1.06) zoom.home(); } dirty = true; } if (!fingers.size && spent) { spent = false; return; } }
      if (!hand || e.pointerId !== hand.id) return; const slack = e.pointerType === 'mouse' ? 6 : 11, still = hand.far < slack; hand = null; if (!still) m.drop(); else if (tap) tapAt(e);
    };
    on(canvas, 'pointerup', (e) => up(e, true)); on(canvas, 'pointercancel', (e) => up(e, false)); on(root, 'pointerleave', () => m.lean(0, 0));
    // the wheel (a trackpad's pinch comes as one with Ctrl) is ours here, or the browser would zoom the whole page; so is Safari's own pinch
    on(root, 'wheel', (e) => { if (e.target.closest?.('.cv-panel')) return; e.preventDefault(); if (panel) return; const d = Math.max(-150, Math.min(150, e.deltaY * (e.deltaMode === 1 ? 33 : e.deltaMode === 2 ? 400 : 1))); zoom.by(Math.exp(-d * (e.ctrlKey ? 0.01 : 0.0022)), ...mid(e.clientX, e.clientY)); if (zoom.z < 1.03) zoom.home(); dirty = true; }, { passive: false });
    for (const k of ['gesturestart', 'gesturechange']) on(root, k, (e) => e.preventDefault(), { passive: false }); on(root, 'touchmove', (e) => { if (e.touches.length > 1 && e.cancelable) e.preventDefault(); }, { passive: false }); on(canvas, 'contextmenu', (e) => e.preventDefault());
    // keys belong to this view while it is up; whatever is underneath (the editor bins things with Delete) must not hear them
    on(window, 'keydown', (e) => {
      const field = e.target.closest?.('button, input, a'), step = { ArrowLeft: [60, 0], ArrowRight: [-60, 0], ArrowUp: [0, 60], ArrowDown: [0, -60] }[e.key]; if (e.key === 'Escape') { if (panel) panel.shut(); else if (!shared) { e.preventDefault(); e.stopImmediatePropagation(); close(); return; } }
      else if ((e.key === 'Enter' || e.key === ' ' || e.code === 'Space') && !(field && root.contains(field)) && !panel) { e.preventDefault(); if (!e.repeat) flip(); }
      else if (!panel && !e.ctrlKey && !e.metaKey && !e.altKey && (/^[-+=_0]$/.test(e.key) || (step && zoom.on))) { e.preventDefault(); if (step) zoom.pan(...step); else if (e.key === '0') zoom.home(); else { zoom.by(/[+=]/.test(e.key) ? 1.3 : 1 / 1.3); if (zoom.z < 1.06) zoom.home(); } dirty = true; }
      if (!shared || root.contains(e.target)) e.stopImmediatePropagation();
    }, { capture: true });

    /* ---------- the buttons */
    let panel = null;
    if (shared) { if (onMake) foot.append(btn('Make your own', 'pink lg', () => onMake())); if (onEdit) foot.append(btn('Change this one', 'sm paper', () => onEdit(card))); foot.classList.add('sent'); }
    else {
      if (io?.link) {
        const linked = async () => { const l = await makeLink(card, io); return l; }, note = (l) => [...l.dropped, ...l.softened].join(' ') + (l.dropped.length ? ' A video shows it all.' : '');
        // a picture of their own cannot go in a link: said before anything is sent, with the other ways out
        const go = (words, f) => () => { if (!ownPics(card)) return f(); return ask('Your own pictures cannot go in a link', 'They stay on this device and are never sent anywhere. Send the card another way, or send the link without them.', [['Save a video', 'pink', () => film()], onPicture && ['Save a picture', 'sky', async () => { say('Drawing it...', 20000); say((await onPicture()) ? 'Saved to your downloads.' : 'The picture did not come out.'); }], onPrint && ['Print it', 'mint', () => onPrint()], [words, 'yel', f]]); };
        foot.append(btn('Copy link', 'yel', go('Copy the link without them', async () => { let l; try { l = await linked(); } catch (e) { console.log(e); say('This card could not be put into a link. Save a video instead.'); return; } let done = false; try { await navigator.clipboard.writeText(l.url); done = true; } catch { const t = el('textarea', '', { value: l.url }); root.append(t); t.select(); try { done = document.execCommand('copy'); } catch { /* no way to copy */ } t.remove(); } const more = note(l); say(done ? 'The link is copied. ' + more : 'The browser would not copy the link.', more ? 9000 : 3500); })));
        if (navigator.share) foot.append(btn('Share', 'mint', go('Share the link without them', async () => { try { const l = await linked(), more = note(l); if (more) say(more, 9000); await navigator.share({ title: card.name, text: 'A card for you. Tap it to open it.', url: l.url }); } catch (e) { if (e.name !== 'AbortError') { console.log(e); say('Sharing did not work here. Copy the link instead.'); } } })));
      }
      foot.append(btn('Save a video', 'sky', () => film())); root.append(btn('Close', 'cv-close sm paper', () => close()));
    }
    /** a question over the card: acts = [words, colour, what it does] */
    function ask(title, words, acts) {
      if (panel) return; const shutIt = () => { box.remove(); panel = null; canvas.focus({ preventScroll: true }); }, kids = acts.filter(Boolean).map(([w, c, f]) => btn(w, c, () => { shutIt(); f(); })), box = el('div', 'cv-panel pf-slab', { role: 'dialog', 'aria-label': title }, el('b', '', {}, title), el('p', '', {}, words), el('div', 'cv-row', {}, ...kids, btn('Not now', 'paper', shutIt)));
      panel = { shut: shutIt }; root.append(box); kids[0].focus({ preventScroll: true });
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

    function close() { if (closed) return; closed = true; filming?.abort(); cancelAnimationFrame(raf); clearTimeout(lateTimer); clearTimeout(saysTimer); clearTimeout(warm); clearTimeout(sharpT); clearTimeout(tapped?.t); ac.abort(); ro.disconnect(); speaker.close(); scene?.lose(); paper?.remove(); root.remove(); if (current === me) current = null; onClose?.(); }

    /* ---------- the pictures come one by one, the front first */
    measure(); const long = scene ? (Math.min(W, H) < 600 ? 896 : D() > 1.4 && Math.max(W, H) > 1100 ? 1400 : 1024) : 900;
    const ready = pictures(card, long, (id, pic) => { if (closed) return false; (scene || paper).face(id, pic); loaded[id] = 1; dirty = true; if (id === 'front') { m.start(); root.classList.add('up'); } if (paper || manual) draw(); if (wantOpen && all()) openCard(); }).catch((e) => { console.error('Card Shop view: a picture did not come', e); if (!closed) say('Part of this card could not be drawn.'); for (const i of ['front', ...inside]) loaded[i] = 1; m.start(); root.classList.add('up'); if (wantOpen) openCard(); }).then(() => {});
    const warm = setTimeout(() => { if (!closed) pcm(card.sound); }, 500);          // worked out before the press, so that it starts with the card
    canvas.focus({ preventScroll: true }); raf = requestAnimationFrame(frame);
    const me = { close, openCard, shutCard, step(dt = 0) { manual = true; if (closed) return; zoom.step(dt); m.step(dt); draw(); }, ready, motion: m, zoom, sharp, root, canvas, get opened() { return m.open; }, film: () => film() }; current = me; return me;
  }

  return { get ok() { return ok; }, open, sound: (id) => (SOUND[id] ? speaker.play(id) : false), hush: () => speaker.hush(), video, link: (card, io = ownIO) => makeLink(card, io) };
}
