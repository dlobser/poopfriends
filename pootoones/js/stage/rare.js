// Who plays only now and then, and when they will next be heard.
//
// The film makes sure that a character with a note or two in the whole loop is on camera for it some of
// the time (director.js decides when, and cuts). This file only reads the project: what is going round
// (the showing part, the links of the current song in link play, or the one bar that is looped), who has
// very few notes in it, and, from the step that has just sounded, how long until each of those notes.
// In here a `song` is one part, as in project.songs[]. No drawing, no state.

import { currentLinks } from '../ui/transport.js';

const TOGETHER = 0.35;         // seconds: rare notes this close count as one moment

// How many notes still count as "now and then" in a loop of so many steps: one in a bar, two in
// anything from two bars up, and about one in 24 steps when the loop is long.
export const rareLimit = (steps) => (steps < 8 ? 1 : Math.max(2, Math.round(steps / 24)));

const stepCount = (song) => Math.min(song.steps.length, song.bars > 0 ? song.bars * 4 : Infinity);

/**
 * p: the project; chain: link play is what is sounding; bar: the bar being looped, or null.
 * -> { seq, chain, looped, steps, limit, counts: Map id -> notes, rare: Set of ids }
 * seq has one entry per link (null for a missing part): { id, from, to, dur, notes: [step -> [{ at, ids }]] }
 */
export function readScore(p, { chain = false, bar = null } = {}) {
  const part = (id) => p.songs.find((s) => s.id === id);
  const looped = bar != null;
  const songs = chain && !looped ? currentLinks(p).map(part) : [part(p.currentSongId) ?? p.songs[0]];
  const counts = new Map();
  let steps = 0;
  const seq = songs.map((song) => {
    if (!song || !song.steps?.length) return null;
    const n = stepCount(song), from = looped ? Math.min(bar * 4, n - 1) : 0, to = looped ? Math.min(from + 4, n) : n;
    const notes = [];
    for (let s = from; s < to; s++) {
      const cells = song.steps[s].cells ?? [];
      notes[s] = [];
      cells.forEach((cell, c) => {
        const ids = [...new Set((cell ?? []).map((note) => note.inst))];
        if (!ids.length) return;
        for (const id of ids) counts.set(id, (counts.get(id) ?? 0) + 1);
        notes[s].push({ at: c / cells.length, len: 1 / cells.length, ids });
      });
    }
    steps += to - from;
    return { id: song.id, from, to, dur: 60 / (Number(song.tempo) || 200), notes };
  });
  const limit = rareLimit(steps), rare = new Set();
  for (const [id, n] of counts) if (n <= limit) rare.add(id);
  return { seq, chain: chain && !looped, looped, steps, limit, counts, rare };
}

/**
 * The rare notes of the next `horizon` seconds after a step event e ({ songId, chainIndex, step, cell }),
 * soonest first: [{ ids (one or two), in, last, beat, len }], in seconds. `in` and `last` are the first and
 * last note of the moment, beat the length of a step, len that of the note.
 */
export function ahead(score, e, horizon = 2.6) {
  const out = [];
  if (!score.rare.size) return out;
  let k = score.chain ? (score.seq[e.chainIndex]?.id === e.songId ? e.chainIndex : -1) : score.seq[0]?.id === e.songId ? 0 : -1;
  if (k < 0) return out;                          // playing out a part of another song: what follows is not known here
  let part = score.seq[k], s = e.step;
  if (s < part.from || s >= part.to) return out;  // the bar loop has only just been set
  let t = -(e.cell ?? 0) * (e.dur || 0);
  for (let n = 0; n < 96 && t < horizon; n++) {
    for (const hit of part.notes[s]) {
      const at = t + hit.at * part.dur;
      if (at < 0.03 || at > horizon) continue;
      for (const id of hit.ids) {
        if (!score.rare.has(id)) continue;
        const near = out[out.length - 1];
        if (near && at - near.in <= TOGETHER) {
          if (near.ids.includes(id) || near.ids.length < 2) { if (!near.ids.includes(id)) near.ids.push(id); near.last = at; }
        } else out.push({ ids: [id], in: at, last: at, beat: part.dur, len: hit.len * part.dur });
      }
    }
    t += part.dur;
    s++;
    if (s >= part.to) {
      for (let j = 0; j < score.seq.length; j++) { k = (k + 1) % score.seq.length; if (score.seq[k]) break; }
      part = score.seq[k];
      s = part.from;
    }
  }
  return out;
}
