// What is drawn over the picture by hand, on the 2D canvas (sheet units): the gauge (stage.layout.gauge) and the floating words (stage.texts).
// HEAT: both are pressed once into small canvases and only copied each frame; no text is set and no path is built while a race runs.
import { PLAYER_COLORS, ANIMALS } from '../core/catalog.js';
import { num, clamp, clamp01, rgb } from './dom.js';

const FONT = '"Arial Rounded MT Bold","Trebuchet MS","Segoe UI",system-ui,sans-serif', INK = '#2a1026', BONE = '#fbf5e8', GOLD = '#ffc93c', RED = '#ff6a52', MINT = '#a8efb4';
/** each zone's own pipe, as a colour on the gauge */
const ZONE = { bowl: '#e9e4d6', wall: '#c9803f', cellar: '#8b939b', street: '#c05f3a', sewer: '#6f4a57' };
/** kind: [size, colour] ('p': the player's own) */
const LOOK = { count: [170, BONE], go: [150, GOLD], zone: [44, BONE], hit: [54, RED], pick: [44, MINT], lead: [44, 'p'], stuck: [64, RED], out: [76, GOLD] };
const PLAYER = PLAYER_COLORS.map((c) => rgb(c, 1.25)), KEEP = 48;

export function createOverlay() {
  const words = new Map(); let wordScale = 0, strip = null, stripKey = [], pips = [null, null], pipKey = '';
  const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.ceil(w)); c.height = Math.max(1, Math.ceil(h)); return c; };

  /** a word in clay: the letters fattened with their own colour, standing on their own shadow; no ink line round them. cx, cy: its middle in the canvas */
  function press(s, size, fill, k) {
    const w = size * 0.07, d = size * 0.055, probe = canvas(1, 1).getContext('2d'); probe.font = `900 ${size}px ${FONT}`;
    const half = probe.measureText(s).width / 2 + size * 0.2, tall = size * 0.75, c = canvas(half * 2 * k, tall * 2 * k), g = c.getContext('2d');
    g.setTransform(k, 0, 0, k, half * k, tall * k); g.font = `900 ${size}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
    g.globalAlpha = 0.75; g.strokeStyle = g.fillStyle = INK; g.lineWidth = w * 2; g.strokeText(s, d * 0.7, d * 1.3); g.fillText(s, d * 0.7, d * 1.3);
    g.globalAlpha = 1; g.lineWidth = w; g.strokeStyle = g.fillStyle = fill; g.strokeText(s, 0, 0); g.fillText(s, 0, 0);
    return { c, half, tall };
  }
  function word(t, k) {
    const s = String(t.text), L = LOOK[t.kind] || LOOK.pick, size = Math.round(num(t.size, 0) || L[0]), p = t.player === 1 ? 1 : 0; let of = words.get(s);
    if (!of) { if (words.size >= KEEP) words.clear(); words.set(s, of = []); }
    for (const w of of) if (w.kind === t.kind && w.size === size && w.p === p) return w;
    const w = press(s, size, L[1] === 'p' ? PLAYER[p] : L[1], k); w.kind = t.kind; w.size = size; w.p = p; of.push(w); return w;
  }
  const pop = (t) => (t < 0.09 ? 0.4 + (t / 0.09) * 0.75 : t < 0.2 ? 1.15 - ((t - 0.09) / 0.11) * 0.15 : 1);

  /** the drain as a straight strip: a groove with the zones in it, the start at one end and the way out at the other */
  function pressStrip(G, k) {
    const pad = 10, c = canvas((G.w + 2 * pad) * k, (G.h + 2 * pad) * k), g = c.getContext('2d'), up = G.upright, r = Math.min(G.w, G.h) / 2;
    const box = (x, y, w, h, q) => { g.beginPath(); if (g.roundRect) g.roundRect(x, y, w, h, q); else g.rect(x, y, w, h); };
    g.setTransform(k, 0, 0, k, pad * k, pad * k);
    g.fillStyle = 'rgba(30,10,28,.45)'; box(-2, 1, G.w + 8, G.h + 8, r + 4); g.fill(); g.fillStyle = '#cdb7a4'; box(-4, -4, G.w + 8, G.h + 8, r + 4); g.fill();
    g.save(); box(0, 0, G.w, G.h, r); g.clip(); g.fillStyle = '#5a3450'; g.fillRect(0, 0, G.w, G.h);
    for (const z of G.zones || []) {
      const a = num(z.from), b = num(z.to, 1); g.fillStyle = ZONE[z.id] || '#8b7a86'; if (up) g.fillRect(0, a * G.h, G.w, (b - a) * G.h); else g.fillRect(a * G.w, 0, (b - a) * G.w, G.h);
      if (a > 0) { g.fillStyle = 'rgba(42,16,38,.6)'; if (up) g.fillRect(0, a * G.h - 1.5, G.w, 3); else g.fillRect(a * G.w - 1.5, 0, 3, G.h); }
    }
    g.fillStyle = 'rgba(42,16,38,.32)'; if (up) g.fillRect(0, 0, G.w * 0.22, G.h); else g.fillRect(0, 0, G.w, G.h * 0.22);
    g.fillStyle = 'rgba(255,250,232,.28)'; if (up) g.fillRect(G.w * 0.8, 0, G.w * 0.12, G.h); else g.fillRect(0, G.h * 0.8, G.w, G.h * 0.12);
    g.restore(); return { c, pad };
  }
  /** a small poop in its friend's colour on a disc of the player's */
  function pressPip(p, friend, k) {
    const R = 19, c = canvas(2 * (R + 4) * k, 2 * (R + 4) * k), g = c.getContext('2d'), col = ((ANIMALS[friend] || ANIMALS.rabbit).poo || {}).color || [104, 62, 34]; g.setTransform(k, 0, 0, k, (R + 4) * k, (R + 4) * k);
    const disc = (r, f, x = 0, y = 0) => { g.fillStyle = f; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); };
    disc(R, 'rgba(30,10,28,.5)', 1.5, 3); disc(R, rgb(PLAYER_COLORS[p] || PLAYER_COLORS[0])); disc(R - 5, rgb(col, 1.1)); disc(4, '#17100f', -5, -1); disc(4, '#17100f', 5, -1); disc(1.3, '#fff', -6, -2.5); disc(1.3, '#fff', 4, -2.5); return c;
  }

  function gauge(g, G, race, k) {
    const K = stripKey; if (!strip || K[0] !== G.w || K[1] !== G.h || K[2] !== k || K[3] !== G.zones) { strip = pressStrip(G, k); stripKey = [G.w, G.h, k, G.zones]; pipKey = ''; }
    g.drawImage(strip.c, G.x - strip.pad, G.y - strip.pad, strip.c.width / k, strip.c.height / k);
    const Q = race.poops || [], a = Q[0] && Q[0].friend, b = Q[1] && Q[1].friend; if (pips[0] === null || pipKey !== a + b) { pipKey = a + b; pips = [pressPip(0, a, k), pressPip(1, b, k)]; }
    const lead = race.state && race.state.leader === 1 ? 1 : 0, P = G.pips || [];
    for (let n = 0; n < 2; n++) {      // the one in front is drawn last; side by side across the strip, so that neither hides the other
      const p = n === 1 ? lead : 1 - lead; let q = null; for (const o of P) if (o.player === p) q = o; if (!q) continue;
      const f = clamp01(num(q.f)), off = p ? 9 : -9, x = G.upright ? G.x + G.w / 2 + off : G.x + f * G.w, y = G.upright ? G.y + f * G.h : G.y + G.h / 2 + off, s = pips[p].width / k;
      if (q.stuck) g.globalAlpha = 0.55; g.drawImage(pips[p], x - s / 2, y - s / 2, s, s); g.globalAlpha = 1;
    }
  }

  return {
    draw(g, race, stage, view, withWords) {
      const k = Math.max(0.2, num(view && view.scale, 1) * num(view && view.dpr, 1)); if (k !== wordScale) { wordScale = k; words.clear(); strip = null; pips[0] = null; }
      const L = stage && stage.layout; if (L && L.gauge) gauge(g, L.gauge, race, k);
      const T = withWords && stage && stage.texts; if (!T) return; const n = num(stage.textN, T.length), V = stage.views;
      for (let i = 0; i < n; i++) {
        const t = T[i]; if (!t || t.text == null || t.text === '') continue; const a = clamp01(num(t.t)), w = word(t, k), v = (V && V[t.view]) || null, vx = v ? v.x : 0, vw = v ? v.w : num(g.canvas.width) / k;
        const fit = Math.min(1, (vw - 12) / (w.half * 2)), z = pop(a) * fit, x = clamp(num(t.x), vx + w.half * fit, vx + vw - w.half * fit), y = num(t.y);
        g.globalAlpha = a > 0.75 ? (1 - a) / 0.25 : 1; g.drawImage(w.c, x - w.half * z, y - w.tall * z, w.half * 2 * z, w.tall * 2 * z);
      }
      g.globalAlpha = 1;
    },
    forget() { words.clear(); },
  };
}
