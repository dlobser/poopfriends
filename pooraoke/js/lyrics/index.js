// The words (CONTRACT.md section 8): reading .lrc and .cdg, telling the show when somebody sings and how wide the mouth is, and
// drawing the words and the cards over the picture. `load` and `at` need no DOM; `draw` and `card` do.
import { readLrc } from './lrc.js';
import { createCdg, CDG } from './cdg.js';
import { createTimeline, lastAt } from './timeline.js';
import { bead, sheet, INK } from './look.js';
import { CARD_KINDS, cardKey } from './cards.js';
import { createPress, free } from './press.js';

const REST = 3.5;            // s: a gap from here up is a rest: the old line goes, the new one comes early with dots
const EARLY = 3.2;           // s: how early
const AHEAD = 8;             // s: across a longer gap than this the coming line is not shown beneath the one being sung
const GLIDE = 0.32;          // s: the coming line moving up into its place
const SMALL = 0.6;           // the coming line against the one being sung
const PALE = 0.8;
const PATIENCE = 120;        // ms: how long a picture that was asked for may be late before it is made here and now
const CARDS = 5;             // how many cards are kept
const clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
const ease = (x) => { x = clamp(x); return x * x * (3 - 2 * x); };

/** when each line is on the screen: up (starts to move into the big place), gone (starts to fade), dots, ahead (shown small beneath the one before) */
export function stageLines(lines) {
  lines.forEach((l, i) => {
    const p = lines[i - 1], start = l.shown ?? l.time, gap = start - (p ? p.end : 0);
    l.dots = gap >= REST; l.ahead = !!p && gap < AHEAD;
    l.up = l.dots ? start - EARLY : p ? Math.max(Math.min(p.end + 0.15, start - 0.1), start - 0.7) : -1;
    if (p) { p.gone = l.dots ? Math.min(l.up - 0.5, Math.max(p.end + 1.2, Math.min(p.until, p.end + 2))) : l.up; if (p.gone < p.end) p.gone = Math.min(p.end, l.up); }
    l.gone = Math.max(l.end + 1.2, Math.min(l.until, l.end + 3));
  });
  return lines;
}

export function createLyrics() {
  let kind = null, lines = [], time = createTimeline([]), cdg = null;
  let look = '', beads = null, ops = [], drawn = '', lastT = NaN, late = false;
  const made = new Map(), cards = new Map(), presses = createPress();      // line or card -> { m (pressed, or null while it is being made), asked (when), dead }
  let small = null, smallG = null, image = null, big = null, bigG = null, K = 0;

  const drop = (map, k) => { const e = map.get(k); if (e) { e.dead = true; free(e.m); map.delete(k); } };
  // a pressed thing, or null while it is not ready. `cold`: nobody could have known it would be wanted (a seek), so it is made at once
  function get(map, k, job, cold) {
    let e = map.get(k);
    if (!e) { e = { m: null, asked: presses.clock(), dead: false }; map.set(k, e); if (!cold) { const mine = e; presses.ask(job(), (m) => { if (mine.dead || mine.m) free(m); else mine.m = m; }); } }
    if (!e.m && (cold || presses.clock() - e.asked > PATIENCE)) try { e.m = presses.now(job()); } catch (err) { console.warn('lyrics: could not press', err); e.asked = Infinity; }
    return e.m;
  }
  function forget() { for (const k of [...made.keys()]) drop(made, k); if (beads) for (const b of Object.values(beads)) b.width = b.height = 0; beads = null; look = ''; drawn = ''; lastT = NaN; }

  function load(words) {
    forget(); kind = null; lines = []; cdg = null; time = createTimeline([]);
    try {
      if (words?.kind === 'lrc') { lines = stageLines(readLrc(words.text)); kind = 'lrc'; time = createTimeline(lines); }
      else if (words?.kind === 'cdg' && words.bytes) { cdg = createCdg(words.bytes); kind = 'cdg'; time = createTimeline(cdg.lines); }
    } catch (e) { console.warn('lyrics: could not read the words', e); kind = null; lines = []; cdg = null; time = createTimeline([]); }
  }

  /* ---------------------------------------------------------------- .lrc on the canvas */
  const sizeFor = (W, H, size) => Math.min(W, H) * 0.106 * size;
  const lineJob = (i, W, H, size) => () => ({ text: lines[i].text, words: lines[i].words, maxW: W * 0.93, size: sizeFor(W, H, size) });
  const lineAt = (i, W, H, size) => get(made, i, lineJob(i, W, H, size), late);
  function sungTo(m, t) {
    const a = m?.marks; if (!a?.length || t <= a[0][0]) return 0;
    if (t >= a[a.length - 1][0]) return Infinity;                // done: the whole line (and its translation with it)
    let k = 1; while (a[k][0] < t) k++;
    const [t0, x0] = a[k - 1], [t1, x1] = a[k]; return t1 > t0 ? x0 + (x1 - x0) * (t - t0) / (t1 - t0) : x1;
  }

  // what is on the screen at t, as a list of pictures: [line or -1, x, y, scale, alpha, sung px]
  function plan(W, H, t, opts) {
    const size = clamp(+opts?.size || 1, 0.3, 2.5), pos = clamp(opts?.pos ?? 0.06), key = `${W}x${H}x${size}`;
    if (key !== look) { forget(); look = key; }
    ops.length = 0;
    const n = lines.length, px = sizeFor(W, H, size), edge = Math.min(W, H) * 0.02, c = lastAt(lines, t, 'up'), one = px * 1.12;
    if (Number.isNaN(lastT) ? t > 0.5 : Math.abs(t - lastT) > 0.5) late = true;                // a seek
    const M1 = lines[c] ? lineAt(c, W, H, size) : null; late = false;                            // the line itself is made at once; its neighbours a few frames later
    const M0 = c > 0 && t < Math.max(lines[c - 1].gone + 0.3, lines[c].up + GLIDE) ? lineAt(c - 1, W, H, size) : null, M2 = lines[c + 1]?.ahead ? lineAt(c + 1, W, H, size) : null, M = (i) => (i === c ? M1 : i < c ? M0 : M2);
    const topOf = (i) => { const h = M(i)?.lay.h ?? one; return edge + pos * Math.max(0, H - edge * 2 - h - one * SMALL * 1.1); };
    const below = (i) => topOf(i) + (M(i)?.lay.h ?? one) + px * 0.05;
    const put = (i, y, s, al, sung) => { if (al > 0.004 && M(i)) ops.push([i, W / 2, y, s, al, sung]); };
    if (c > 0 && lines[c - 1].gone + 0.3 > t && lines[c - 1].gone >= lines[c].up - 0.01) { const q = ease((t - lines[c - 1].gone) / 0.26); put(c - 1, topOf(c - 1) - q * px * 0.35, 1, 1 - q, sungTo(M0, t)); }
    if (c >= 0) {
      const l = lines[c], q = ease((t - l.up) / GLIDE), from = l.ahead ? below(c - 1) : topOf(c) + px * 0.25, s0 = l.ahead ? SMALL : 0.92, a0 = l.ahead ? PALE : 0;
      put(c, from + (topOf(c) - from) * q, s0 + (1 - s0) * q, (a0 + (1 - a0) * q) * (1 - ease((t - l.gone) / 0.5)), sungTo(M1, t));
      const start = l.shown ?? l.time;
      if (l.dots && t < start + 0.25) {
        const y = below(c) + px * 0.42, left = start - t, out = 1 - ease((t - start) / 0.25);
        for (let k = 0; k < 3; k++) { const on = clamp((3 - k - left) / 0.16), pop = on > 0 && on < 1 ? 1 + 0.45 * Math.sin(on * Math.PI) : 1; ops.push([on > 0 ? -1 : -2, W / 2 + (k - 1) * px * 0.72, y, pop, q * out, 0]); }
      }
    }
    const f = c + 1;
    if (f < n && lines[f].ahead && c >= 0) { const l = lines[c], from = l.dots ? (l.shown ?? l.time) : l.up + GLIDE * 0.6; put(f, below(c), SMALL, PALE * ease((t - from) / 0.35), 0); }
    let sig = `${look}|${pos}|`; for (const o of ops) sig += `${o[0]},${o[2].toFixed(1)},${o[3].toFixed(3)},${o[4].toFixed(2)},${o[5] === Infinity ? 'all' : o[5].toFixed(1)};`;
    return sig;
  }

  function drawLrc(ctx, W, H, t, opts) {
    const sig = plan(W, H, t, opts), size = clamp(+opts?.size || 1, 0.3, 2.5), c = lastAt(lines, t, 'up');
    ctx.save(); ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'medium';
    for (const [i, x, y, s, al, sung] of ops) {
      ctx.globalAlpha = clamp(al);
      if (i < 0) { const r = sizeFor(W, H, size) * 0.15; beads ??= { on: bead(r, INK.yellow), off: bead(r, null) }; const b = i === -1 ? beads.on : beads.off, w = b.width * s; ctx.drawImage(b, x - w / 2, y - w / 2, w, w); continue; }
      const m = made.get(i)?.m, b = m?.base; if (!b) continue;
      const { lay, pad } = m, X = x - (lay.w / 2 + pad) * s, Y = y - pad * s;
      ctx.drawImage(b, X, Y, b.width * s, b.height * s);
      if (sung > 0) {
        const p = m.sung;
        if (sung === Infinity) ctx.drawImage(p, X, Y, p.width * s, p.height * s);
        else for (let r = 0; r < lay.rows.length; r++) {
          const row = lay.rows[r], w = Math.min(row.w, sung - m.before[r]); if (w <= 0) break;
          const full = w >= row.w, over = full ? pad * 0.5 : 0, x0 = pad + (lay.w - row.w) / 2, sx = lay.rtl ? x0 + row.w - w - over : x0 - pad * 0.5, sw = w + pad * 0.5 + (full ? over : 0);
          const sy = pad + lay.lead * r - (r ? 0 : pad * 0.5), sh = lay.lead + (r ? 0 : pad * 0.5) + (r === lay.rows.length - 1 ? pad * 0.5 : 0);
          ctx.drawImage(p, sx, sy, sw, sh, X + sx * s, Y + sy * s, sw * s, sh * s);
        }
      }
    }
    ctx.restore();
    // have what comes next made in good time, and let go of what is over
    for (const i of [c + 1, c + 2]) if (lines[i] && !made.has(i)) get(made, i, lineJob(i, W, H, size), false);
    for (const i of [...made.keys()]) if (i < c - 1 || i > c + 2) drop(made, i);
    lastT = t;
    drawn = sig;
  }

  /* ---------------------------------------------------------------- .cdg on the canvas */
  function cdgBox(W, H, opts) {
    const size = clamp(+opts?.size || 1, 0.3, 2.5), pos = clamp(opts?.pos ?? 0.06), w = CDG.x1 - CDG.x0, h = CDG.y1 - CDG.y0;
    const s = Math.min(W * 0.96 / w, H * 0.97 / h, Math.min(H * 0.6, W * 0.8) * size / h), edge = Math.min(W, H) * 0.015;
    return { s, x: (W - w * s) / 2, y: edge + pos * Math.max(0, H - edge * 2 - h * s) };
  }
  function drawCdg(ctx, W, H, t, opts) {
    const { s, x, y } = cdgBox(W, H, opts), k = clamp(Math.ceil(s), 1, 8);
    if (!small) { small = sheet(CDG.w, CDG.h); smallG = small.getContext('2d', { willReadFrequently: true }); }
    if (!image) image = smallG.createImageData(CDG.w, CDG.h);
    // whole pixels first, as many as the picture needs, then to size: crisp squares of one width at any size of canvas
    if (!big || K !== k) { if (big) big.width = big.height = 0; K = k; big = sheet(CDG.w * k, CDG.h * k); bigG = big.getContext('2d'); cdg.repaint(); }
    cdg.seek(t);
    const box = cdg.paint(image.data);
    if (box) {
      const [x0, y0, x1, y1] = box, w = x1 - x0, h = y1 - y0;
      smallG.putImageData(image, 0, 0, x0, y0, w, h);
      bigG.imageSmoothingEnabled = false; bigG.clearRect(x0 * k, y0 * k, w * k, h * k); bigG.drawImage(small, x0, y0, w, h, x0 * k, y0 * k, w * k, h * k);
    }
    const [ox, oy] = cdg.scroll;
    ctx.save(); ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'medium';
    ctx.drawImage(big, (CDG.x0 + ox) * k, (CDG.y0 + oy) * k, (CDG.x1 - CDG.x0) * k, (CDG.y1 - CDG.y0) * k, x, y, (CDG.x1 - CDG.x0) * s, (CDG.y1 - CDG.y0) * s);
    ctx.restore();
  }

  function drawCard(ctx, W, H, card) {
    const al = clamp(card?.al ?? 1);
    if (!card || !CARD_KINDS.includes(card.kind) || !(al > 0) || !(W > 0) || !(H > 0)) return;
    const key = cardKey(W, H, card), had = cards.get(key), { kind: k, title, artist, by, score, rating, next } = card;
    const m = get(cards, key, () => ({ W, H, card: JSON.parse(JSON.stringify({ kind: k, title, artist, by, score, rating, next: next?.slice(0, 3) })) }), !had && al > 0.5);      // one that fades in is made while it is still faint
    if (cards.size > CARDS) for (const old of cards.keys()) if (old !== key) { drop(cards, old); break; }
    if (!m) return;
    const e = ease(al), s = 0.94 + 0.06 * e;
    ctx.save(); ctx.globalAlpha = e; ctx.imageSmoothingEnabled = true;
    ctx.drawImage(m.s, m.x + m.w * (1 - s) / 2, m.y + m.h * (1 - s) / 2 + (1 - e) * m.rise, m.w * s, m.h * s);
    ctx.restore();
  }

  return {
    load,
    at: (t, out) => time.at(t, out),
    draw(ctx, W, H, t, opts) {
      if (!ctx || !kind || !(W > 0) || !(H > 0) || !Number.isFinite(t)) return;
      if (kind === 'cdg') drawCdg(ctx, W, H, t, opts); else if (lines.length) drawLrc(ctx, W, H, t, opts);
    },
    card: (ctx, W, H, card) => { if (ctx) drawCard(ctx, W, H, card); },
    /** extra: true if drawing the words for t now would give the picture the last draw gave (nothing is moving), so the caller may leave its canvas alone */
    still(W, H, t, opts) { if (!kind || (kind === 'lrc' && !lines.length)) return true; if (kind === 'cdg' || !Number.isFinite(t)) return false; return plan(W, H, t, opts) === drawn; },
  };
}
