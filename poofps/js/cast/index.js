// The friends as sprites. CONTRACT.md section 6. The pictures and data.js are made by dev/cast-bake.mjs: do not edit them by hand.
//   await loadCast() -> { rabbit: sheet, ..., kengo: sheet }     sheet: { who, img, frames: { name: { x, y, w, h, ax, ay } }, scale, moves }
//   castFrame(sheet, move, f, view) -> a frame's name: 'walk3_r2', 'flop1', 'down'
// castSheets() is the same without the pictures, at once: for node, and for rules that only need the names.
// view: the angle from where the friend faces to where the viewer is, radians, anticlockwise from above.
//   r0 its front   r1, r2, r3 the viewer is on its LEFT: it looks to the left of the picture   r4 its back   r5, r6, r7 on its RIGHT: it looks to the right
import { VERSION, CAST } from './data.js';

const EIGHTH = 4 / Math.PI, LOOPS = { walk: true };

function build(who, img) {
  const d = CAST[who], frames = {}, moves = {};
  for (const name in d.frames) {
    const [x, y, w, h, ax, ay] = d.frames[name]; frames[name] = { x, y, w, h, ax, ay };
    const m = /^([a-z]+?)(\d*)(?:_r(\d))?$/.exec(name); if (!m || name.startsWith('face_')) continue;
    const mv = moves[m[1]] || (moves[m[1]] = { n: 0, loop: !!LOOPS[m[1]], names: [] }), i = +(m[2] || 0); mv.n = Math.max(mv.n, i + 1);
    if (m[3] === undefined) for (let v = 0; v < 8; v++) mv.names[i * 8 + v] = name; else mv.names[i * 8 + +m[3]] = name;
  }
  for (const k in moves) { const a = moves[k].names; for (let i = 0; i < moves[k].n * 8; i++) if (!a[i]) a[i] = a[i & ~7]; }      // Kengo was only drawn from the front
  return { who, img, frames, scale: d.scale, moves };
}

export function castSheets() { const out = {}; for (const who in CAST) out[who] = build(who, null); return out; }

export async function loadCast() {
  const out = {};
  await Promise.all(Object.keys(CAST).map(async (who) => {
    // a busy machine now and then refuses to decode one of them: ask again before giving up, or a friend would be invisible
    for (let n = 0; ; n++) { const img = new Image(); img.src = new URL(`../../assets/cast/${who}.png?v=${VERSION}`, import.meta.url).href; try { await img.decode(); out[who] = build(who, img); return; } catch (e) { if (n > 2) throw e; await new Promise((r) => setTimeout(r, 300 + n * 500)); } }
  }));
  return out;
}

/** f: 0..1 through the move (walk goes round). A move this friend does not have gives its stand. */
export function castFrame(sheet, move, f, view) {
  const m = sheet.moves[move] || sheet.moves.stand; let i = Math.floor((m.loop ? f - Math.floor(f) : f) * m.n);
  i = i > 0 ? (i < m.n ? i : m.n - 1) : 0;
  return m.names[i * 8 + (Math.round(view * EIGHTH) & 7)];
}
