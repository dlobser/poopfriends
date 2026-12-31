// What is drawn over the picture by hand, in sheet units (VIEW.w x VIEW.h, live): the stage's labels (an area's name and what it wants, exits, signs),
// a small ring over a thing that is ready, the "!" over a worm with something to say and its speech bubble, arrows to what is off the screen, and the stick under a finger. Words are kept as little pictures: outlined text is slow.
import { VIEW, AREAS } from '../core/catalog.js';
import { num, clamp } from './dom.js';
import { DEAD, FULL } from './input.js';

const FONT = '"Arial Rounded MT Bold","Trebuchet MS","Segoe UI",system-ui,sans-serif', INK = '#2a1026', BONE = '#fbf5e8', GOLD = '#ffc93c', PINK = '#ff5fa2', PAPER = '#f6ebd6', LIP = '#cdb592';
const LOOK = { name: [60, BONE], need: [27, GOLD], exit: [25, BONE], sign: [25, GOLD] };

const LINE = 26, WORM = 80;          // letters a line in a speech bubble; how tall a talking worm is, more or less

/** solid() -> what the HUD covers now, as [left, top, right, bottom] in sheet units: a speech bubble keeps clear of it */
export function createOverlay(app, input, solid = () => []) {
  const kept = new Map(); let px = 0;
  function word(s, size, fill) {          // the word as a picture: { c, w, h } in sheet units
    const key = s + '|' + size + '|' + fill; let r = kept.get(key); if (r) return r; if (kept.size > 200) kept.clear();
    const c = document.createElement('canvas'), g = c.getContext('2d'), f = `900 ${size}px ${FONT}`, edge = Math.max(5, size * 0.2); g.font = f; const w = g.measureText(s).width + edge * 2 + 4, h = size * 1.35 + edge;
    c.width = Math.max(1, Math.ceil(w * px)); c.height = Math.max(1, Math.ceil(h * px)); g.scale(px, px); g.font = f; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
    g.strokeStyle = INK; g.lineWidth = edge; g.strokeText(s, w / 2, h / 2 + size * 0.05); g.fillStyle = fill; g.fillText(s, w / 2, h / 2); r = { c, w, h }; kept.set(key, r); return r;
  }
  const put = (g, s, x, y, size, fill) => { const r = word(s, size, fill), k = Math.min(1, (VIEW.w - 20) / r.w), w = r.w * k, h = r.h * k; g.drawImage(r.c, clamp(x, w / 2 + 6, VIEW.w - w / 2 - 6) - w / 2, y - h / 2, w, h); return h; };

  function bubble(s, size) {          // a speech bubble without its tail, as a picture
    const key = 'say|' + s + '|' + size; let r = kept.get(key); if (r) return r;
    const lines = ['']; for (const t of s.split(/\s+/)) { const i = lines.length - 1; if (lines[i] && lines[i].length + 1 + t.length > LINE) lines.push(t); else lines[i] += (lines[i] ? ' ' : '') + t; }
    const c = document.createElement('canvas'), g = c.getContext('2d'), f = `700 ${size}px ${FONT}`, lh = size * 1.22, pad = size * 0.7, lip = size * 0.2; g.font = f;
    const w = Math.max(...lines.map((t) => g.measureText(t).width)) + pad * 2, h = lines.length * lh + pad * 1.5 + lip, box = (y, b, fill) => { g.fillStyle = fill; g.beginPath(); g.roundRect(0, y, w, b - y, size * 0.8); g.fill(); };
    c.width = Math.ceil(w * px); c.height = Math.ceil(h * px); g.scale(px, px); box(lip, h, LIP); box(0, h - lip, PAPER);
    g.font = f; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = INK; lines.forEach((t, i) => g.fillText(t, w / 2, pad * 0.75 + (i + 0.5) * lh)); r = { c, w, h, lip }; kept.set(key, r); return r;
  }
  /** The place nearest to right above (x, y) where a w x h bubble is in the picture and covers neither the HUD nor the worm */
  function place(w, h, x, y, gap) {
    const m = 12, X = x - w / 2, Y = y - gap - h, boxes = [...solid(), [x - 34, y, x + 34, y + WORM]], inX = (v) => clamp(v, m, Math.max(m, VIEW.w - w - m)), inY = (v) => clamp(v, m, Math.max(m, VIEW.h - h - m));
    const xs = [X, ...boxes.flatMap((b) => [b[2] + m, b[0] - w - m])].map(inX), ys = [Y, ...boxes.flatMap((b) => [b[3] + m, b[1] - h - m])].map(inY); let best = [xs[0], ys[0]], far = Infinity;
    for (const a of xs) for (const b of ys) { const d = Math.hypot(a - X, b - Y); if (d < far && !boxes.some((o) => a < o[2] && a + w > o[0] && b < o[3] && b + h > o[1])) { far = d; best = [a, b]; } }
    return best;
  }
  function say(g, l, size) {
    const r = bubble(String(l.text), size), x = num(l.x), y = num(l.y), [X, Y] = place(r.w, r.h, x, y, size * 0.8), t = size * 0.45, bx = clamp(x, X + size * 1.4, X + r.w - size * 1.4);
    g.drawImage(r.c, X, Y, r.w, r.h); const up = Y > y, by = up ? Y + 2 : Y + r.h - r.lip - 2; if (!up && Y + r.h > y || Math.abs((up ? y + WORM : y) - by) > size * 4) return;          // (pushed beside the worm or far from it: no tail)
    g.fillStyle = PAPER; g.beginPath(); g.moveTo(bx - t, by); g.lineTo(x, up ? y + WORM : y); g.lineTo(bx + t, by); g.fill();
  }

  /* The dark side of the Moon: a black sheet over the picture, a quarter of its size, with holes where there is light */
  const veil = document.createElement('canvas'), Q = 4;
  function dark(g, game, stage) {
    const at = (AREAS[game.area] || {}).dark; if (!at || !stage || !stage.toSheet) return; const xy = (x, y) => { const p = stage.toSheet(x, y); return Array.isArray(p) ? p : [p.x, p.y]; }, p = game.player, x0 = xy(at - 150, 0)[0], x1 = xy(at + 170, 0)[0]; if (x0 >= VIEW.w) return;
    const w = Math.ceil(VIEW.w / Q), h = Math.ceil(VIEW.h / Q), z = (x1 - x0) / 320; if (veil.width !== w || veil.height !== h) { veil.width = w; veil.height = h; } const c = veil.getContext('2d'); c.setTransform(1, 0, 0, 1, 0, 0); c.globalCompositeOperation = 'source-over'; c.clearRect(0, 0, w, h); c.scale(1 / Q, 1 / Q);
    const night = c.createLinearGradient(x0, 0, x1, 0); night.addColorStop(0, 'rgba(12,9,28,0)'); night.addColorStop(1, 'rgba(12,9,28,.96)'); c.fillStyle = night; c.fillRect(Math.max(0, x0), 0, VIEW.w, VIEW.h); c.globalCompositeOperation = 'destination-out';
    const hole = (x, y, r, a = 1) => { const [X, Y] = xy(x, y), R = r * z; if (X < -R || Y < -R || X > VIEW.w + R || Y > VIEW.h + R) return; const q = c.createRadialGradient(X, Y, 0, X, Y, R); q.addColorStop(0, `rgba(0,0,0,${a})`); q.addColorStop(0.6, `rgba(0,0,0,${a * 0.8})`); q.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = q; c.fillRect(X - R, Y - R, R * 2, R * 2); };
    hole(p.x, p.y - 40, 150, 0.8); for (const o of game.zones || []) if (o.kind === 'glow') hole(o.x, o.y, num(o.r, 190) * 1.5, clamp((num(o.life) - num(o.t)) / 6, 0, 1)); for (const s of game.shots || []) if (s.kind === 'glow') hole(s.x, s.y - num(s.z), 130);
    g.drawImage(veil, 0, 0, w * Q, h * Q);
  }

  return Object.assign(draw, { dark });
  function draw(g, game, stage, view) {
    const v = view || app.view || {}, k = num(v.scale, 1), q = Math.min(3, k * num(v.dpr, 1)), big = k < 0.6 ? 1.45 : 1, L = (stage && stage.layout) || {}; if (Math.abs(q - px) > 0.001) { px = q; kept.clear(); }
    g.lineJoin = g.lineCap = 'round';

    if (stage && stage.toSheet && !game.scene && !(AREAS[game.area] || {}).indoors) for (const t of game.things || []) {
      if (t.state !== 2) continue; const p = stage.toSheet(t.x, t.y), x = Array.isArray(p) ? p[0] : p.x, y = Array.isArray(p) ? p[1] : p.y; if (!(x > -60 && x < VIEW.w + 60 && y > -60 && y < VIEW.h + 60)) continue;
      const r = 40 + 4 * Math.sin(num(game.time) * 4 + num(t.uid)); g.globalAlpha = 0.75; g.strokeStyle = GOLD; g.lineWidth = 4; g.beginPath(); g.ellipse(x, y - 12, r, r * 0.55, 0, 0, 7); g.stroke(); g.globalAlpha = 1;
    }

    let nameY = null, nameH = 0, talk = null; const quiet = !!game.scene;          // (nothing is said while the bus is in the air)
    for (const l of quiet ? [] : L.labels || []) {
      if (!l || !l.text) continue; if (l.kind === 'say') { talk = l; continue; }
      if (l.kind === 'ask') {
        const r = 20 * big, x = num(l.x), y = num(l.y) - r - 4 + 5 * Math.sin(num(game.time) * 4 + x * 0.01); g.fillStyle = INK; g.beginPath(); g.arc(x, y + 3, r + 3, 0, 7); g.fill(); g.fillStyle = GOLD; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
        g.fillStyle = INK; g.font = `900 ${r * 1.5}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('!', x, y + r * 0.08); continue;
      }
      const [size, fill] = LOOK[l.kind] || LOOK.exit; let y = num(l.y); if (l.kind === 'need' && nameY !== null) y = Math.max(y, nameY + nameH * 0.72);          // never on top of the name
      g.globalAlpha = l.al == null ? 1 : clamp(num(l.al, 1), 0, 1); const h = put(g, String(l.text), num(l.x), y, Math.round(size * big), fill); g.globalAlpha = 1; if (l.kind === 'name') { nameY = y; nameH = h; }
    }

    for (const a of quiet ? [] : L.off || []) {
      if (!a) continue; const m = 46 * big, x = clamp(num(a.x), m, VIEW.w - m), y = clamp(num(a.y), m, VIEW.h - 130 * big), r = 16 * big;
      g.save(); g.translate(x, y); g.rotate(num(a.a)); g.beginPath(); g.moveTo(r * 1.3, 0); g.lineTo(-r * 0.7, -r); g.lineTo(-r * 0.7, r); g.closePath(); g.lineWidth = 9 * big; g.strokeStyle = INK; g.stroke(); g.fillStyle = a.kind === 'friend' ? PINK : GOLD; g.fill(); g.restore();
      if (a.text) put(g, String(a.text), x, y + (y > VIEW.h / 2 ? -34 : 34) * big, Math.round(20 * big), BONE);
    }

    if (talk) say(g, talk, Math.round(30 * big));

    const f = input.stick; if (f && k > 0) {
      const x = (f.x0 - num(v.left)) / k, y = (f.y0 - num(v.top)) / k, dx = f.x - f.x0, dy = f.y - f.y0, d = Math.hypot(dx, dy) || 1, R = FULL / k, m = Math.min(1, FULL / d);
      g.globalAlpha = 0.24; g.fillStyle = INK; g.beginPath(); g.arc(x, y, R, 0, 7); g.fill(); g.globalAlpha = 0.45; g.lineWidth = 2.5 / k; g.strokeStyle = BONE; g.stroke();
      g.globalAlpha = d >= DEAD ? 0.6 : 0.35; g.fillStyle = BONE; g.beginPath(); g.arc(x + dx * m / k, y + dy * m / k, R * 0.4, 0, 7); g.fill(); g.globalAlpha = 1;
    }
  };
}
