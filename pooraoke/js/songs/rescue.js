// Saves the song list of a page that is ALREADY OPEN and has read its folders with the older code, which kept the list only in memory
// (the owner, 2026-12-31: a remote drive took a very long time to read, "it would be great if you could use the index that's loading up
// from the current session i have"). Run it in that page, without reloading it, from the browser's console:
//     import('/pooraoke/js/songs/rescue.js')
// It reads nothing from the drive: every song is "opened" with a stand-in for the file, which tells us which file the page would have
// fetched, and the browser says where that file is inside the folder. The list goes into the same record as the folder (`list`), in the
// form js/songs/index.js reads when the page is next loaded: [[sound path, words path or '', title, artist], ...].
import * as store from './store.js';

export async function rescue(app = window.app) {
  const box = document.createElement('div');
  box.style.cssText = 'position:fixed;left:50%;top:18px;transform:translateX(-50%);z-index:99999;background:#3a1d49;color:#f6ecd6;font:600 17px/1.4 system-ui,sans-serif;padding:14px 20px;border-radius:14px;box-shadow:0 6px 24px #0008;max-width:80vw;text-align:center';
  document.body.append(box);
  const say = (t) => { box.textContent = t; console.log('[pooraoke] ' + t); };
  const out = { folders: 0, songs: 0, lost: 0, skipped: [] };
  try {
    const songs = app && app.songs; if (!songs || !songs.list) throw new Error('this page has no song library');
    if (!('FileSystemFileHandle' in window)) throw new Error('this browser has no folder handles: there is nothing to save');
    const real = FileSystemFileHandle.prototype.getFile; let seen = [];
    for (const v of songs.groups) {
      if (v.builtin) continue;
      if (v.busy) { out.skipped.push('still being read'); continue; }
      const rec = await store.get('folders', v.id);
      if (!rec || !rec.handle || !rec.handle.resolve) { out.skipped.push('not a remembered folder'); continue; }
      const mine = songs.list.filter((s) => s.group === v.id), rows = [];
      FileSystemFileHandle.prototype.getFile = async function () { seen.push(this); return new File([], this.name); };
      try {
        for (let i = 0; i < mine.length; i++) {
          const s = mine[i]; seen = [];
          try { const o = await songs.open(s.id); if (o && o.release) o.release(); } catch { /* counted below */ }
          const a = seen[0] && await rec.handle.resolve(seen[0]), b = seen[1] && await rec.handle.resolve(seen[1]);
          if (!a) { out.lost++; continue; }
          rows.push([a.join('/'), b ? b.join('/') : '', s.title || '', s.artist || '']);
          if (i % 100 === 0) { say(`Saving the list: ${i} of ${mine.length}`); await new Promise((r) => setTimeout(r, 0)); }
        }
      } finally { FileSystemFileHandle.prototype.getFile = real; }
      await store.put('folders', v.id, { ...rec, count: rows.length, list: { v: 1, at: Date.now(), songs: rows } });
      const back = await store.get('folders', v.id), kept = back && back.list && back.list.songs ? back.list.songs.length : 0;
      if (kept !== rows.length) throw new Error('the browser did not keep the list');
      out.folders++; out.songs += kept;
    }
    say(out.folders ? `Saved: ${out.songs.toLocaleString()} songs in ${out.folders} folder${out.folders > 1 ? 's' : ''}${out.lost ? ` (${out.lost} could not be placed)` : ''}. Nothing was read from the drive.` : `Nothing to save${out.skipped.length ? ': ' + out.skipped.join(', ') : ''}.`);
  } catch (err) { say('The list was not saved: ' + (err && err.message || err)); out.error = String(err && err.message || err); }
  setTimeout(() => box.remove(), 20000);
  return out;
}

if (typeof window !== 'undefined' && !window.__pooraokeRescue) { window.__pooraokeRescue = true; window.__pooraokeRescued = rescue().finally(() => { window.__pooraokeRescue = false; }); }
