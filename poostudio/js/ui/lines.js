// The script is the single source of truth: these read and rewrite its own lines (`Unko is the rabbit`, `set: kitchen`, `music: sneaky`, `title: ...`).
// Pure text in, text out.
const IS = /^\s*(.+?)\s+is\s+(?:the|a|an)\s+([\p{L}-]+)\s*\.?\s*$/iu;
const ORDER = ['set', 'music', 'title'];
const keyOf = (l) => { const m = /^\s*(set|music|title)\s*:/i.exec(l); return m ? m[1].toLowerCase() : ''; };

/** What a script calls everybody: { id: { name, line } }, line -1 when no `is the` line says so. cast: the compiled program's, which also knows
 *  somebody named in passing ("Bob the wombat enters"). As in the script module, the first `is the` line counts, and it beats a passing name. */
export function names(text, ANIMALS, cast) {
  const by = {}; for (const id in ANIMALS) by[id] = { name: ANIMALS[id].name, line: -1 };
  String(text).split('\n').forEach((l, n) => {
    const m = IS.exec(l); if (!m) return; const w = m[2].toLowerCase();
    for (const id in ANIMALS) if (ANIMALS[id].words.includes(w)) { if (by[id].line < 0) by[id] = { name: m[1], line: n }; break; }
  });
  for (const c of cast || []) if (c && by[c.id] && by[c.id].line < 0 && c.name) by[c.id].name = c.name;
  return by;
}
/** The value of a `set:` / `music:` / `title:` line, or null. */
export function valueOf(text, key) { for (const l of String(text).split('\n')) if (keyOf(l) === key) return l.slice(l.indexOf(':') + 1).trim(); return null; }
/** The text with that line changed, added near the top, or (value '') taken out. */
export function withValue(text, key, value) {
  const L = String(text).split('\n'), at = L.findIndex((l) => keyOf(l) === key);
  if (!value) { if (at >= 0) L.splice(at, 1); return L.join('\n'); }
  const s = `${key}: ${value}`; if (at >= 0) { L[at] = s; return L.join('\n'); }
  let i = 0; L.forEach((l, n) => { const k = keyOf(l); if (k && ORDER.indexOf(k) < ORDER.indexOf(key)) i = n + 1; });
  L.splice(i, 0, s); return L.join('\n');
}
/** Rename a friend: their `is the` line, and their name everywhere else in the script. Returns { text } or { error }. */
export function renamed(text, id, name, ANIMALS, cast) {
  name = String(name).replace(/[\n:.,!?#]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 20);
  const by = names(text, ANIMALS, cast), was = by[id].name, low = name.toLowerCase(); if (!name) return { error: 'A name needs a letter or two' };
  if (name === was) return { text };
  for (const k in by) if (k !== id && (by[k].name.toLowerCase() === low || ANIMALS[k].words.includes(low))) return { error: `${by[k].name} is somebody else already` };
  const L = String(text).split('\n'), q = was.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  // Some names are words too ("Squirt does a squirt", "sound: splat"): after a, an, the or does it is not a name, and set-up lines are left alone.
  let re = null; try { re = new RegExp(`(^|[^\\p{L}\\p{N}])(${q})(?![\\p{L}\\p{N}])`, 'giu'); } catch { /* an odd name */ }
  const out = L.map((l, n) => (n === by[id].line || !re || /^\s*(sound|set|music|#|\/\/)/i.test(l) ? l : l.replace(re, (all, pre, w, off) => (/(^|\s)(a|an|the|does)$/i.test(l.slice(0, off)) ? all : pre + name))));
  const own = `${name} is the ${ANIMALS[id].words[0]}`;
  if (by[id].line >= 0) out[by[id].line] = own;
  else { let i = 0; L.forEach((l, n) => { if (keyOf(l) || IS.test(l)) i = n + 1; }); out.splice(i, 0, own); }
  return { text: out.join('\n'), name };
}
