// Groups of controls for one thing each: the wavy edge, the stroke of a shape, the brush, the texture of a material.
import { el, setTitle } from './util.js';
import { typed, slider, colorInput, selectInput, checkInput, segs, button, buttonRow, when } from './controls.js';
import { ICONS } from './icons.js';

/** get(field), set(patch or a function that makes one, opts). lines(): show what only lines have. */
export function edgeControls(D, get, set, lines = () => true) {
  const E = D.DEFAULT_EDGE, on = { enabled: () => get('kind') !== 'none' };
  return [
    segs('Kind', [{ value: 'none', label: 'Clean', title: 'The edge exactly as drawn' }, { value: 'sine', label: 'Sine', title: 'Even waves' }, { value: 'noise', label: 'Noise', title: 'Uneven waves, like something made by hand' }], () => get('kind'), v => set({ kind: v }), { title: 'What the edge does. The points of the shape or line stay clean' }),
    slider('Frequency', () => get('freq'), (v, x) => set({ freq: v }, x), { min: 0.05, max: 50, ...typed('edgeFreq'), step: 0.01, log: true, def: E.freq, title: 'Waves per 100 pixels along the edge', ...on }),
    slider('Size', () => get('amp'), (v, x) => set({ amp: v }, x), { min: 0, max: 40, ...typed('edgeAmp'), step: 0.5, pow: 1.5, def: E.amp, title: 'How far the edge moves in and out, in pixels. Up to 200 in the number field', ...on }),
    when(checkInput('Mirror', () => get('mirror'), v => set({ mirror: v }), { title: 'Lines only. Sine: off = both sides move the same way, so the line snakes; on = it swells and thins.\nNoise: off = each side has its own noise; on = both sides the same, so it swells and thins', ...on }), lines),
    when(buttonRow(button('New pattern', 'Another noise of the same frequency and size', () => set(() => ({ seed: Math.floor(Math.random() * 10000) })))), () => get('kind') === 'noise')];
}

/** The stroke of the selected shapes: shows the primary's, edits all of them. */
export function strokeControls(app, act) {
  const S = app.store, D = app.doc, cmd = app.cmd, St = D.DEFAULT_STROKE;
  const shape = () => { const p = S.primary()?.item; return p && p.type === 'outline' ? p : act.selected().filter(i => i.type === 'outline').at(-1); };
  const stroke = () => shape()?.stroke, has = () => !!stroke(), get = k => () => stroke()[k], set = k => (v, x = {}) => cmd.setStroke({ [k]: v }, S.ui.selection, { coalesce: x.coalesce });
  const rows = [
    slider('Width', get('width'), set('width'), { min: 0.5, max: 100, ...typed('width'), step: 0.5, pow: 2, def: St.width, title: 'Thickness of the stroke, in pixels' }),
    selectInput('Material', () => [{ value: '', label: 'Same as shape' }, ...act.materialOptions()], get('material'), set('material'), { title: 'What the stroke is made of' }),
    colorInput('Colour', get('color'), set('color'), { nullable: true, nullTitle: 'On: the stroke has a colour of its own. Off: the colour of its material', start: () => D.findMaterial(S.doc, stroke().material || shape().material).color, title: 'A colour of its own for the stroke' }),
    slider('Height', get('height'), set('height'), { min: 0, max: 200, ...typed('height'), step: 1, pow: 2, def: St.height, title: 'Height of the stroke at its highest point, in pixels' }),
    checkInput('Below', get('below'), set('below'), { title: 'On: the stroke lies under the shape, so only what sticks out shows. Off: on top of it' }),
    buttonRow(button('Edit material', 'Show the material of the stroke in the Material section below. Click again for that of the shape', () => act.editStrokeMaterial(shape()), { enabled: () => !!stroke().material && stroke().material !== shape().material, on: () => !!stroke().material && stroke().material !== shape().material && act.currentMaterial().id === stroke().material }),
      button('Separate', 'Make the stroke a line item of its own. It then no longer follows the shape', () => cmd.detachStroke()))];
  return [
    checkInput('Stroke', has, v => cmd.setStroke(v ? {} : null), { title: 'A line of clay along the outline of the shape. It follows the shape when its points are edited' }),
    when({ el: el('div', { class: 'note', text: 'Not drawn: a shape that cuts has no stroke.' }), refresh() {} }, () => has() && shape().op === 'subtract'), ...rows.map(r => when(r, has))];
}

/** The panel behind the cog of the paint tool: { controls, lit() }. */
export function brushPanel(app, act) {
  const S = app.store, D = app.doc, B = S.ui.brush;
  const SETS = { lay: D.DEFAULT_LAY, splat: D.DEFAULT_SPLAT, vary: D.DEFAULT_VARY, varyStart: D.DEFAULT_VARY_START }, away = k => Object.keys(SETS[k]).some(f => B[k][f] !== SETS[k][f]);
  const group = (key, title, tip, fields, inUse) => {
    const ctls = fields.map(([f, label, t]) => slider(label, () => B[key][f], v => act.setBrushSet(key, { [f]: v }), { def: SETS[key][f], title: t })), h = el('h3', { text: title, title: tip });
    const reset = button('Reset', `Set "${title}" back to its defaults`, () => act.setBrush({ [key]: { ...SETS[key] } }), { enabled: () => away(key), cls: 'small' });
    return { el: el('section', { 'data-set': key }, [el('div', { class: 'pop-head' }, [h, reset.el]), ...ctls.map(c => c.el)]), refresh() { if (inUse) h.classList.toggle('in-use', inUse()); reset.refresh(); ctls.forEach(c => c.refresh()); } };
  };
  const colour = who => [['hue', 'Hue', `How far the hue of ${who} may wander from the brush colour. 1: up to half the colour wheel either way`], ['sat', 'Saturation', `How far the saturation of ${who} may wander, toward grey or toward full colour`], ['val', 'Value', `How much lighter or darker than the brush colour ${who} may be`]];
  const jitter = ['jitter', 'Jitter', 'How uneven the spacing along the stroke is. 0: evenly spaced'];
  const left = [
    group('lay', 'Paint', 'How the Paint brush lays its blobs', [
      ['rate', 'Density', 'How many blobs along the stroke. 0.5: normal, 0: about a quarter as many, 1: about four times as many'], ['spread', 'Spread', 'How far blobs land from the line of the stroke'], ['grain', 'Grain', 'How uneven the blob sizes are'],
      ['stray', 'Strays', 'How often a blob lands far from the line. 0: never'], jitter], () => B.mode === 'paint'),
    group('splat', 'Splatter', 'How the Splatter brush flings its droplets', [
      ['rate', 'Density', 'How many droplets along the stroke. 0.5: normal'], ['reach', 'Reach', 'How far the droplets fly'], ['grain', 'Grain', 'How uneven the droplet sizes are'], ['size', 'Size', 'How big the droplets are for the brush size. 0.5: normal'],
      ['tails', 'Tails', 'How often a droplet drags smaller ones behind it. 0: never'], ['carry', 'Carry', 'How much the speed of the hand throws the droplets on. 0: not at all'], jitter], () => B.mode === 'splatter')];
  const right = [
    group('vary', 'Colour along the stroke', 'How the colour wanders from blob to blob within one stroke', [...colour('each blob'), ['freq', 'Frequency', 'How fast the colour changes across the canvas. 0: broad patches of colour. 1: every blob its own colour']]),
    group('varyStart', 'Colour of each new stroke', 'What each stroke picks once, at random, when it begins, and keeps to its end', [...colour('each stroke'), ['size', 'Size', 'How much the brush size differs from stroke to stroke. 1: anything from half to one and a half times the size']])];
  const all = [...left, ...right];
  return { controls: [{ el: el('div', { class: 'brush-cols' }, [el('div', {}, left.map(g => g.el)), el('div', {}, right.map(g => g.el))]), refresh: () => all.forEach(g => g.refresh()) }], lit: () => Object.keys(SETS).some(away) };
}

// ---- the texture of a material ----
const thumbs = new WeakMap();
/** A small copy of a picture: a texture may be 8192 px wide, far too much to decode again for a preview. */
function thumb(a) {
  let u = thumbs.get(a); if (u) return u;
  u = a.dataURL;
  try { const c = document.createElement('canvas'), k = Math.min(1, 160 / Math.min(a.w, a.h)); c.width = Math.max(1, Math.round(a.w * k)); c.height = Math.max(1, Math.round(a.h * k)); const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(a.bitmap, 0, 0, c.width, c.height); u = c.toDataURL(); } catch { /* no decoded picture: show the file itself */ }
  thumbs.set(a, u); return u;
}
export function textureControls(app, act, mat) {
  const S = app.store, cmd = app.cmd, D = app.doc, DEF = D.DEFAULT_TEXTURE, T = () => mat().texture || DEF;
  const slot = (k, label, what) => {
    const pick = el('button', { class: 'tex-pic', onclick: () => act.pickTexture(mat().id, k) }), plus = el('span', { class: 'tex-plus', html: ICONS.plus }), off = button('', `Remove the ${what} picture`, () => cmd.setTexture(mat().id, { [k]: null }), { icon: 'trash', cls: 'mini' });
    const box = el('div', { class: 'tex-slot', 'data-slot': k }, [pick, el('div', { class: 'tex-cap' }, [el('span', { text: label }), off.el])]); pick.append(plus); let shown;
    const files = e => e.dataTransfer && [...e.dataTransfer.types].includes('Files'), over = v => box.classList.toggle('drop-into', v);
    box.addEventListener('dragover', e => { if (!files(e)) return; e.preventDefault(); e.stopPropagation(); e.dataTransfer.dropEffect = 'copy'; over(true); });
    box.addEventListener('dragleave', () => over(false));
    box.addEventListener('drop', e => { if (!files(e)) return; e.preventDefault(); e.stopPropagation(); over(false); act.loadTexture(mat().id, k, e.dataTransfer.files[0]); });
    return { el: box, refresh() {
      const id = T()[k], a = id && S.assets.get(id); off.el.hidden = !id; plus.hidden = !!id; pick.classList.toggle('wait', !!id && !a);
      if (shown !== (a || null)) { shown = a || null; pick.style.backgroundImage = a ? `url("${thumb(a)}")` : ''; }
      const t = `${a ? `${a.name}, ${a.w} x ${a.h}. Click to choose another` : id ? 'The picture is not loaded. Click to choose another' : `Load a ${what} picture`} (png, jpg or webp), or drop one here`; setTitle(pick, t); pick.setAttribute('aria-label', `${label}: ${t}`);
    } };
  };
  const slots = [slot('color', 'Colour', 'colour'), slot('normal', 'Normal', 'normal'), slot('height', 'Height', 'height')];
  const set = k => (v, x = {}) => cmd.setTexture(mat().id, { [k]: v }, { coalesce: x.coalesce }), any = { enabled: () => !!mat().texture }, col = { enabled: () => !!T().color }, rough = { enabled: () => !!(T().normal || T().height) };
  return [
    { el: el('div', { class: 'tex-slots' }, slots.map(s => s.el)), refresh: () => slots.forEach(s => s.refresh()) },
    slider('Tile size', () => T().size, set('size'), { min: 4, max: 8192, ...typed('texSize'), step: 1, log: true, def: DEF.size, title: 'Width of one tile on the canvas, in pixels. The picture repeats from the corner of the canvas', ...any }),
    slider('Turn', () => T().rot, set('rot'), { min: -180, max: 180, lo: -360, hi: 360, step: 1, def: 0, title: 'Turns the tiling, in degrees, clockwise', ...any }),
    slider('Amount', () => T().amount, set('amount'), { def: DEF.amount, title: "How much the colour picture replaces the material's own colour. Needs a colour picture", ...col }),
    checkInput('Tint', () => T().tint, set('tint'), { title: "On: the colour picture is multiplied by the colour of the material or the item. Off: it replaces it. Needs a colour picture", ...col }),
    slider('Bump', () => T().bump, set('bump'), { min: 0, max: 4, ...typed('bump'), step: 0.05, def: DEF.bump, title: 'Strength of the bumps from the normal picture, or from the height picture when there is no normal picture', ...rough }),
    checkInput('Green down', () => T().flip, set('flip'), { title: 'For normal maps exported in the DirectX way, with green pointing down. If bumps look like dents, switch this. Needs a normal picture', enabled: () => !!T().normal }),
    when(buttonRow(button('Remove texture', 'Take all three pictures off this material', () => cmd.setTexture(mat().id, null), { cls: 'danger' })), any.enabled)];
}
