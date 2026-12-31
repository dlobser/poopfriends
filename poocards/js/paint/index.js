// PAINT: poo painting on a card's face, by hand and by itself. The interface is CONTRACT.md section 3.3.
import { canPaint } from './host.js';
import { AUTOS as KINDS } from './autos.js';
import { createAuto } from './auto.js';

export const AUTOS = KINDS.map(({ id, name, needsText, hint }) => ({ id, name, needsText, hint }));

export function createPaint({ images } = {}) { // images: not needed so far; the caller keeps what comes back
  const auto = createAuto(); let open = null;
  return {
    get ok() { return canPaint(); },
    AUTOS,
    /** ({ kind, seed, color, text }, { w, h }) -> Promise<canvas>: transparent, the shape of w x h, at least 0.9 megapixels whatever is asked */
    auto: auto.auto,
    /** the same, small and quick, for a picker: Promise<canvas> with its long side px */
    thumb: auto.thumb,
    /** opens paint mode; Promise<canvas | null>. A second call while it is open answers null. */
    async edit(o = {}) {
      if (open || !canPaint()) return null;
      open = {};
      try { const { openPaintMode } = await import('./edit.js'); return await openPaintMode({ ...o, thumb: auto.thumb, hook: (m) => { open = m; } }); } finally { open = null; }
    },
    /** paint mode while it is open (tests drive it), else null */
    get mode() { return open; },
    release: auto.release,
  };
}
