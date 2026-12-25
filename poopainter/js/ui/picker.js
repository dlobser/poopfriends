// The colour picker is a toilet seen from above: the seat is the hue ring, the bowl is
// saturation (across) and brightness (up). The square of colours is bent to fill the round bowl.
import { h, clamp, hsv2rgb, rgb2hsv, toHex, fromHex, css } from './dom.js';

const S = 208, C = S / 2, R1 = 100, R0 = 77, RB = 68; // seat outside, seat inside, bowl

const discToSq = (x, y) => {
  const a = 2 + x * x - y * y, b = 2 - x * x + y * y, k = 2 * Math.SQRT2, q = (v) => Math.sqrt(Math.max(0, v));
  return [clamp((q(a + k * x) - q(a - k * x)) / 2, -1, 1), clamp((q(b + k * y) - q(b - k * y)) / 2, -1, 1)];
};
const sqToDisc = (u, v) => [u * Math.sqrt(1 - v * v / 2), v * Math.sqrt(1 - u * u / 2)];

/** o: {get() -> rgb, set(rgb)} */
export function createPicker(ui, o) {
  let [H, SAT, V] = rgb2hsv(o.get());
  let mine = false, drawnHue = -1, drag = null;
  const cv = h('canvas', { width: S * 2, height: S * 2, class: 'pp-seatcv' });
  const hueDot = h('span', { class: 'pp-hdot', role: 'slider', tabindex: '0', 'aria-label': 'Hue', 'aria-valuemin': '0', 'aria-valuemax': '360' });
  const svDot = h('span', { class: 'pp-hdot', role: 'slider', tabindex: '0', 'aria-label': 'Richness and brightness', 'aria-valuemin': '0', 'aria-valuemax': '100' });
  const seat = h('div', { class: 'pp-seat' }, cv, hueDot, svDot);
  const chip = h('span', { class: 'pp-bigchip' });
  const hex = h('input', { class: 'pp-hex', type: 'text', maxlength: '7', spellcheck: 'false', autocomplete: 'off', 'aria-label': 'Colour code' });
  const el = h('div', { class: 'pp-picker' }, seat, h('div', { class: 'pp-hexrow' }, chip, hex));

  const ctx = cv.getContext('2d');
  const bowl = document.createElement('canvas'); bowl.width = bowl.height = RB * 2;
  const bctx = bowl.getContext('2d'), img = bctx.createImageData(RB * 2, RB * 2);

  function drawSeat() {
    ctx.setTransform(2, 0, 0, 2, 0, 0);
    ctx.clearRect(0, 0, S, S);
    ctx.fillStyle = '#2b160b'; ctx.beginPath(); ctx.arc(C, C, R1 + 3, 0, 7); ctx.fill();
    for (let i = 0; i < 180; i++) {
      ctx.beginPath(); ctx.moveTo(C, C); ctx.arc(C, C, R1, (i - 45.7) / 90 * Math.PI, (i - 44) / 90 * Math.PI); ctx.closePath();
      ctx.fillStyle = css(hsv2rgb(i / 180, 0.82, 0.96)); ctx.fill();
    }
    ctx.strokeStyle = 'rgba(255,255,255,.55)'; ctx.lineWidth = 3; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(C, C, R1 - 5, Math.PI * 1.08, Math.PI * 1.42); ctx.stroke();
    ctx.fillStyle = '#2b160b'; ctx.beginPath(); ctx.arc(C, C, R0, 0, 7); ctx.fill();
    ctx.fillStyle = '#fbf8ef'; ctx.beginPath(); ctx.arc(C, C, R0 - 3, 0, 7); ctx.fill();
  }
  function drawBowl() {
    if (Math.abs(drawnHue - H) < 1e-4) return;
    drawnHue = H;
    const pure = hsv2rgb(H, 1, 1), d = img.data, n = RB * 2;
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      let x = (i + 0.5 - RB) / RB, y = (j + 0.5 - RB) / RB;
      const l = Math.hypot(x, y), k = (j * n + i) * 4;
      if (l > 1.03) { d[k + 3] = 0; continue; }
      if (l > 1) { x /= l; y /= l; }
      const [u, v] = discToSq(x, y), s = (u + 1) / 2, br = (1 - v) / 2;
      for (let c = 0; c < 3; c++) d[k + c] = 255 * br * (1 - s + s * pure[c]);
      d[k + 3] = 255 * clamp((1.01 - l) * RB);
    }
    bctx.putImageData(img, 0, 0);
    ctx.setTransform(2, 0, 0, 2, 0, 0);
    ctx.fillStyle = '#fbf8ef'; ctx.beginPath(); ctx.arc(C, C, R0 - 3.5, 0, 7); ctx.fill();
    ctx.drawImage(bowl, C - RB, C - RB);
  }
  function show() {
    const rgb = hsv2rgb(H, SAT, V);
    drawBowl();
    const a = H * Math.PI * 2 - Math.PI / 2, rm = (R1 + R0) / 2;
    hueDot.style.left = (C + Math.cos(a) * rm) / S * 100 + '%'; hueDot.style.top = (C + Math.sin(a) * rm) / S * 100 + '%';
    hueDot.style.background = css(hsv2rgb(H, 0.82, 0.96));
    const [x, y] = sqToDisc(SAT * 2 - 1, 1 - V * 2);
    svDot.style.left = (C + x * RB * 0.97) / S * 100 + '%'; svDot.style.top = (C + y * RB * 0.97) / S * 100 + '%';
    svDot.style.background = chip.style.background = css(rgb);
    hueDot.setAttribute('aria-valuenow', Math.round(H * 360));
    svDot.setAttribute('aria-valuenow', Math.round(V * 100));
    svDot.setAttribute('aria-valuetext', `richness ${Math.round(SAT * 100)}, brightness ${Math.round(V * 100)}`);
    if (document.activeElement !== hex) hex.value = toHex(rgb);
  }
  function commit() { mine = true; o.set(hsv2rgb(H, SAT, V)); mine = false; show(); }
  function refresh() { // hue and saturation of a grey are unknowable from rgb: keep ours unless the colour really changed
    if (mine) return;
    const now = o.get(), cur = hsv2rgb(H, SAT, V);
    if (now.some((v, i) => Math.abs(v - cur[i]) > 0.004)) {
      const n = rgb2hsv(now);
      V = n[2]; if (V > 0.004) SAT = n[1]; if (n[1] > 0.004 && V > 0.004) H = n[0];
    }
    show();
  }
  function track(e) {
    const r = seat.getBoundingClientRect(), k = S / r.width, x = (e.clientX - r.left) * k - C, y = (e.clientY - r.top) * k - C;
    if (drag === 'hue') H = ((Math.atan2(y, x) + Math.PI / 2) / (Math.PI * 2) + 1) % 1;
    else {
      const l = Math.max(1, Math.hypot(x, y) / RB), [u, v] = discToSq(x / RB / l, y / RB / l);
      SAT = (u + 1) / 2; V = (1 - v) / 2;
    }
    commit();
  }
  seat.addEventListener('pointerdown', (e) => {
    const r = seat.getBoundingClientRect(), d = Math.hypot(e.clientX - r.left - r.width / 2, e.clientY - r.top - r.height / 2) * S / r.width;
    if (d > R1 + 8) return;
    e.preventDefault();
    drag = d > R0 - 4 ? 'hue' : 'sv';
    try { seat.setPointerCapture(e.pointerId); } catch { /* synthetic pointer */ }
    ui.sfx('tick'); track(e);
  });
  seat.addEventListener('pointermove', (e) => { if (drag) track(e); });
  for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) seat.addEventListener(t, () => { drag = null; });
  hueDot.addEventListener('keydown', (e) => {
    const d = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key];
    if (!d) return;
    e.preventDefault(); e.stopPropagation(); H = (H + d * (e.shiftKey ? 20 : 3) / 360 + 1) % 1; commit();
  });
  svDot.addEventListener('keydown', (e) => {
    const d = { ArrowRight: [1, 0], ArrowLeft: [-1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[e.key];
    if (!d) return;
    e.preventDefault(); e.stopPropagation(); const k = e.shiftKey ? 0.1 : 0.02; SAT = clamp(SAT + d[0] * k); V = clamp(V + d[1] * k); commit();
  });
  hex.addEventListener('input', () => {
    const c = fromHex(hex.value);
    hex.classList.toggle('bad', !c);
    if (c) { const n = rgb2hsv(c); H = n[1] > 0.004 ? n[0] : H; SAT = n[1]; V = n[2]; commit(); }
  });
  hex.addEventListener('blur', () => { hex.classList.remove('bad'); show(); });
  hex.addEventListener('keydown', (e) => { if (e.key === 'Enter') hex.blur(); });
  drawSeat(); show();
  return { el, refresh };
}
