// The way from one hole to the next: water swirls in from the edges and goes round a drain until it covers the sheet; then the drain opens
// and it all goes down. ui.wipe() promises by the clock, so it works in a hidden tab too, where nothing on the page is drawn.
import { el, clamp01 } from './dom.js';

const IN = 600, OUT = 620, TAU = Math.PI * 2;
const TONES = ['#1c8587', '#2ba3a2', '#4cc0ba', '#2ba3a2', '#187679'], ARMS = 5;
const ease = (t) => t * t * (3 - 2 * t);

export function createWipe() {
  const node = el('<canvas class="bu-wipe" hidden></canvas>'), g = node.getContext('2d');
  let on = false, t0 = 0, dir = 1, raf = 0, timer = 0, settle = null, w = 0, h = 0;

  /** f: how much is covered, 0..1; a: how far it has turned */
  function draw(f, a) {
    const cx = w / 2, cy = h / 2, R = Math.hypot(cx, cy) * 1.06;
    g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'source-over'; g.fillStyle = TONES[0]; g.fillRect(0, 0, w, h); g.translate(cx, cy);
    // the water: bands that wind inward, a little foam on every other edge
    const bands = ARMS * 2, turn = 2.3;
    for (let k = 0; k < bands; k++) {
      const at = (s, off) => { const r = R * s * s, q = a + (k + off) / bands * TAU + turn * (1 - s) * (1 - s) * 2.4; return [Math.cos(q) * r, Math.sin(q) * r]; };
      g.beginPath(); for (let i = 0; i <= 26; i++) { const [x, y] = at(i / 26, 0); if (i) g.lineTo(x, y); else g.moveTo(x, y); } for (let i = 26; i >= 0; i--) g.lineTo(...at(i / 26, 0.62)); g.closePath();
      g.fillStyle = TONES[1 + k % 4]; g.fill();
      if (k % 2) { g.beginPath(); for (let i = 3; i <= 26; i++) { const [x, y] = at(i / 26, 0.62); if (i > 3) g.lineTo(x, y); else g.moveTo(x, y); } g.strokeStyle = 'rgba(244,250,244,.75)'; g.lineWidth = h * 0.007 + 1; g.lineCap = 'round'; g.setLineDash([h * 0.09, h * 0.035, h * 0.02, h * 0.05]); g.stroke(); g.setLineDash([]); }
    }
    // what is not covered yet: a hole with curling arms, that shrinks to the drain
    const hole = R * 1.25 * (1 - f), n = 260;
    if (hole > 1) {
      const edge = (k) => { g.beginPath(); for (let i = 0; i <= n; i++) { const q = i / n * TAU, s = ((q - a * 1.3) / TAU * ARMS % 1 + 1) % 1, r = hole * k * (0.72 + 0.28 * (s < 0.84 ? Math.sin(s / 0.84 * Math.PI / 2) : 0.5 + 0.5 * Math.cos((s - 0.84) / 0.16 * Math.PI))); const x = Math.cos(q) * r, y = Math.sin(q) * r; if (i) g.lineTo(x, y); else g.moveTo(x, y); } g.closePath(); };
      edge(1.03); g.lineWidth = h * 0.018; g.strokeStyle = '#eef7ee'; g.lineJoin = 'round'; g.stroke();
      g.globalCompositeOperation = 'destination-out'; edge(1); g.fill(); g.globalCompositeOperation = 'source-over';
    }
    if (f > 0.86) {      // the drain
      const k = clamp01((f - 0.86) / 0.14), r = Math.min(w, h) * 0.075 * k;
      g.fillStyle = '#c9d6cf'; g.beginPath(); g.arc(0, 0, r * 1.3, 0, TAU); g.fill(); g.fillStyle = '#12363c'; g.beginPath(); g.arc(0, 0, r, 0, TAU); g.fill();
      g.strokeStyle = '#c9d6cf'; g.lineWidth = r * 0.2; g.beginPath(); for (let i = 0; i < 2; i++) { const q = a + i * Math.PI / 2; g.moveTo(-Math.cos(q) * r, -Math.sin(q) * r); g.lineTo(Math.cos(q) * r, Math.sin(q) * r); } g.stroke();
    }
  }
  const spin = (t) => t / 1000 * 5.2;
  function frame() {
    if (!on) return; const t = performance.now(), q = clamp01((t - t0) / (dir > 0 ? IN : OUT)); draw(dir > 0 ? ease(q) : 1 - q * q, spin(t)); raf = requestAnimationFrame(frame);
  }
  function size() { const r = node.parentNode ? node.parentNode.getBoundingClientRect() : { width: 960, height: 540 }, k = Math.min(1.5, 900 / Math.max(1, r.width, r.height)) || 1; w = node.width = Math.max(2, Math.round(r.width * k)); h = node.height = Math.max(2, Math.round(r.height * k)); }
  function end() { clearTimeout(timer); cancelAnimationFrame(raf); const s = settle; settle = null; if (s) s(); }

  return {
    node, get on() { return on; },
    run(cover) {
      if (!cover && !on) return Promise.resolve();
      end(); size(); on = true; node.hidden = false; dir = cover ? 1 : -1; t0 = performance.now(); raf = requestAnimationFrame(frame); draw(cover ? 0 : 1, spin(t0));
      return new Promise((ok) => { settle = ok; timer = setTimeout(() => { if (cover) draw(1, spin(performance.now())); else { on = false; node.hidden = true; cancelAnimationFrame(raf); } settle = null; ok(); }, cover ? IN : OUT); });
    },
    /** Gone, now (somebody left for the menu). */
    drop() { end(); on = false; node.hidden = true; },
    /** For the test page: hold it still at f. */
    still(f, a = 1) { size(); node.hidden = false; draw(f, a); },
  };
}
