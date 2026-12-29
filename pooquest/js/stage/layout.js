// For the UI, in sheet units: where your head is, the words that belong to places, and arrows to what is out of the picture.
import { VIEW, AREAS, PLAYER, THINGS } from '../core/catalog.js';
import { num, clamp } from './parts.js';
import { STRETCH } from './things.js';

const NAME = 3.4, NEAR = 230, HINT = 1100;      // NAME: how long an area's name shows. NEAR: a sign can be read. HINT: a lost friend this near gets an arrow

export class Layout {
  constructor(C) { this.C = C; this.layout = { player: { x: 0, y: 0 }, labels: [], off: [] }; this.pool = [[], []]; }
  put(which, kind, text, x, y, extra) { const L = which ? this.layout.off : this.layout.labels, P = this.pool[which], o = P[L.length] || (P[L.length] = { kind: '', text: '', x: 0, y: 0, a: 0, al: 1 }); o.kind = kind; o.text = text; o.x = x; o.y = y; o.a = which ? extra : 0; o.al = which ? 1 : extra; L.push(o); }
  /** in the part of the picture the UI leaves free? If not: an arrow at its edge */
  shown(x, y, kind, text) {
    const C = this.C, I = C.camera.inset, [sx, sy] = C.toSheet(x, y), x0 = I.left, x1 = VIEW.w - I.right, y0 = I.top, y1 = VIEW.h - I.bottom; if (sx > x0 && sx < x1 && sy > y0 && sy < y1) return true;
    const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, dx = sx - cx, dy = sy - cy, m = 70, k = Math.min((cx - x0 - m) / (Math.abs(dx) || 1e-6), (cy - y0 - m) / (Math.abs(dy) || 1e-6)); this.put(1, kind, text, cx + dx * k, cy + dy * k, Math.atan2(dy, dx)); return false;
  }
  /** over a teacher in the picture: what it says while you are with it, or a mark until you have heard it */
  teacher(t, tip) {
    const says = !!tip && tip.uid === t.uid, T = THINGS[t.kind]; if (!T || (!says && t.heard)) return; const [x, y] = this.C.toSheet(num(t.x), num(t.y) - T.size[1] * (says ? 1 + STRETCH : 1) - 10);
    if (x > 0 && x < VIEW.w && y > 0 && y < VIEW.h) this.put(0, says ? 'say' : 'ask', says ? tip.text || t.text : '!', x, y, 1);
  }
  step() {
    const C = this.C, g = C.game, L = this.layout, you = C.you, I = C.camera.inset, A = AREAS[g.area]; L.labels.length = L.off.length = 0;
    const [px, py] = C.toSheet(you.x, you.y - PLAYER.tall - 14 - num(g.player.z)); L.player.x = px; L.player.y = py;
    for (const e of C.exits) if (this.shown(e.ax, e.ay, 'exit', e.name)) { const [x, y] = C.toSheet(e.ax, e.ay - 44); this.put(0, 'exit', e.name, x, y, 1); }
    for (const t of g.things || []) if (t && t.tip) this.teacher(t, g.player.tip); else if (t && t.text && Math.hypot(t.x - you.x, t.y - you.y) < NEAR && !L.labels.some((l) => l.text === t.text)) { const [x, y] = C.toSheet(t.x, t.y - 132); this.put(0, 'sign', t.text, x, y, 1); }      // (a sign beside the exit it names would only say it twice)
    for (const f of g.friends || []) if (f && f.state === 'lost' && Math.hypot(f.x - you.x, f.y - you.y) < HINT) this.shown(f.x, f.y - 40, 'friend', 'A friend?');
    if (A && C.areaT < NAME) { const al = clamp(Math.min(C.areaT * 4, (NAME - C.areaT) * 2), 0, 1), x = (I.left + VIEW.w - I.right) / 2, y = I.top + (VIEW.h - I.top - I.bottom) * 0.2 + (VIEW.h > VIEW.w ? 100 : 0); this.put(0, 'name', A.name, x, y, al); if (A.wants) this.put(0, 'need', A.wants, x, y + 54, al); }
  }
}
