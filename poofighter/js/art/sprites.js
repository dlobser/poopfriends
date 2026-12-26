// The drop-in layer for the owner's rendered characters: assets/characters/manifest.json + images.
// Anything it does not have, the placeholder draws. See assets/characters/README.md.
import { num } from './util.js';

const BASE = new URL('../../assets/characters/', import.meta.url);

export function createSprites() {
  const table = {};
  let ready = false;
  async function load() {
    try {
      const res = await fetch(new URL('manifest.json', BASE), { cache: 'no-cache' });
      if (!res.ok) return;
      const man = await res.json();
      for (const id of Object.keys(man || {})) {
        for (const pose of Object.keys(man[id] || {})) {
          const d = man[id][pose];
          if (!d || typeof d.src !== 'string' || !(d.w > 0) || !(d.h > 0)) continue;
          const img = new Image();
          img.onload = () => { (table[id] || (table[id] = {}))[pose] = { ...d, img, n: Math.max(1, Math.floor(num(d.frames, 1))), iw: img.naturalWidth, ih: img.naturalHeight }; ready = true; };
          img.src = new URL(d.src, BASE).href;
        }
      }
    } catch { /* no manifest: placeholders */ }
  }
  /** True if it drew p. */
  function draw(c, p, T) {
    if (!ready) return false;
    const set = table[p.char.id], s = set && set[p.pose];
    if (!s || !s.iw) return false;
    const f = p.facing < 0 ? -1 : 1, fw = s.iw / s.n, t = num(p.poseT);
    const fps = num(s.fps, 10); let i = s.n > 1 ? Math.floor(t * fps) : 0; i = s.loop === false ? Math.min(i, s.n - 1) : i % s.n;
    // nudge the picture so its painted bum meets the real one, but never far enough to look adrift
    let nx = 0, ny = 0;
    if (p.butt && Number.isFinite(s.buttX) && Number.isFinite(s.buttY) && Number.isFinite(p.butt.x + p.butt.y)) {
      const m = 0.15 * p.char.size[1];
      nx = Math.max(-m, Math.min(m, (p.butt.x - p.x) * f - s.buttX)); ny = Math.max(-m, Math.min(m, p.butt.y - p.y - s.buttY));
    }
    c.save(); c.translate(p.x, p.y); c.scale(f, 1);
    if ((num(p.invuln) > 0 || num(p.hitFlash) > 0) && Math.sin(T * 40) > 0) c.globalAlpha = 0.45;
    c.drawImage(s.img, i * fw, 0, fw, s.ih, nx - num(s.ox, s.w / 2), ny - num(s.oy, s.h), s.w, s.h);
    c.restore();
    return true;
  }
  const has = (p) => { const s = ready && table[p.char.id]; return !!(s && s[p.pose] && s[p.pose].iw); };
  return { load, draw, has };
}
