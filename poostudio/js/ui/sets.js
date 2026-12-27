// A small picture of every set for the Set panel, made by the art module (art.thumb). One at a time, only while the panel is open, never started while a
// film plays or is being recorded. Until a picture is there, or if there never is one, the panel shows the set's colours.
const wait = (ms) => new Promise((ok) => setTimeout(ok, ms));

/** `ids` in the order wanted. -> { of(id): a picture's address or '', fill(open(), done(id, src)) } */
export function createSetPictures(app, ids) {
  const got = new Map(), failed = new Set(); let busy = false;
  return {
    of: (id) => got.get(id) || '',
    async fill(open, done) {
      if (busy) return; busy = true;
      try {
        for (const id of ids) {
          if (got.has(id) || failed.has(id)) continue;
          while (open() && (!app.art || app.playing || (app.film && app.film.busy))) await wait(400);
          if (!open() || typeof app.art.thumb !== 'function') return;
          try {
            const src = (await app.art.thumb(id, 240)).toDataURL('image/jpeg', 0.86); got.set(id, src); done(id, src);
          } catch { failed.add(id); }
          await wait(30);
        }
      } finally { busy = false; }
    },
  };
}
