// Helpers for the strip, the link menu and the chest: limits, what a new part looks like, the part tile
// (a colour, an emblem and a little dot map of its pattern) and the song disc (a record with the song's
// own picture on it), and the "full" picture. Parts and songs have no names. A part is a `song` in the
// data and a song is a `chain` (js/core/model.js).

import { kick } from '../ui/dom.js';
import { MAX_CHAINS, MAX_LINKS } from '../core/model.js';

export const MAX_SONGS = 12;         // parts in a band
export { MAX_CHAINS, MAX_LINKS as MAX_CHAIN } from '../core/model.js';       // songs in a band, links in a song

export function songHasNotes(song) {
  return !!song?.steps.some((s) => s.cells.some((cell) => cell.length > 0));
}

// One character per step: '1' where anything sounds.
export function patternBits(song) {
  return song.steps.map((s) => (s.cells.some((cell) => cell.length > 0) ? '1' : '0')).join('');
}

// Colour and emblem for the next new part: unused ones first, and never a pair that is already taken.
export function nextLook(model, p) {
  const { SONG_COLORS: colors, EMBLEMS: emblems } = model;
  const count = (key, v) => p.songs.filter((s) => s[key] === v).length;
  const fewest = (list, key) => list.reduce((best, v) => (count(key, v) < count(key, best) ? v : best), list[0]);
  const taken = (c, e) => p.songs.some((s) => s.color === c && s.emblem === e);
  let color = fewest(colors, 'color'), emblem = fewest(emblems, 'emblem');
  for (let k = 0; taken(color, emblem) && k < colors.length * emblems.length; k++) {
    color = colors[k % colors.length];
    emblem = emblems[k % emblems.length];
  }
  return { color, emblem };
}

export const songColor = (model, song) => model.PALETTE[song?.color] ?? model.PALETTE.pink;

export const tuneColor = (model, chain) => model.PALETTE[model.chainColor(chain)] ?? model.PALETTE.yellow;

// A song: a record in its colour with its picture on the label. `tag`: 'button', or 'span' for just the picture.
export function tuneDisc(app, chain, tag = 'button') {
  const el = document.createElement(tag);
  el.className = 'tune';
  el.innerHTML = '<span class="tlabel"></span>';
  paintDisc(app, el, chain);
  return el;
}
export function paintDisc(app, el, chain) {
  if (el.dataset.chain !== chain.id) el.dataset.chain = chain.id;
  if (el.dataset.look === chain.emblem) return;
  el.dataset.look = chain.emblem;
  el.style.setProperty('--c', tuneColor(app.model, chain));
  el.querySelector('.tlabel').innerHTML = app.art.iconSVG(chain.emblem);
}

// The pips: one per part the band can hold, filled in the colour of the part that is in that place.
// (Counting dots, not numbers.)
function pips(app, p, kind) {
  const { model } = app;
  const [max, colors] = kind === 'songs' ? [MAX_CHAINS, p.chains.map((c) => tuneColor(model, c))]
    : kind === 'links' ? [MAX_LINKS, model.chainLinks(p).map((id) => songColor(model, model.getSong(p, id)))]
      : [MAX_SONGS, p.songs.map((s) => songColor(model, s))];
  return Array.from({ length: max }, (_, i) => (colors[i] ? `<i class="f" style="--c:${colors[i]}"></i>` : '<i></i>')).join('');
}

// <button class="stile" data-song> with the emblem and the dot map. `extra` is appended markup.
export function songTile(app, song, cls = '', extra = '') {
  const b = document.createElement('button');
  b.className = `stile${cls ? ` ${cls}` : ''}`;
  b.dataset.song = song.id;
  b.innerHTML = `<span class="em"></span><span class="dots"></span>${extra}`;
  paintTile(app, b, song);
  return b;
}

// Brings a tile up to date with its part; only touches what changed.
export function paintTile(app, tile, song) {
  const look = `${song.color}|${song.emblem}`;
  if (tile.dataset.look !== look) {
    tile.dataset.look = look;
    tile.style.setProperty('--c', songColor(app.model, song));
    tile.querySelector('.em').innerHTML = app.art.iconSVG(song.emblem);
  }
  const bits = patternBits(song);
  if (tile.dataset.bits !== bits) {
    tile.dataset.bits = bits;
    tile.querySelector('.dots').innerHTML = [...bits].map((b) => (b === '1' ? '<i class="f"></i>' : '<i></i>')).join('');
  }
}

// The look for a copy of `song`: the same emblem in a colour no other part wears with it, so the two
// are clearly a pair but can be told apart; failing that, the next new-part look.
export function copyLook(model, p, song) {
  const taken = (c, e) => p.songs.some((s) => s.color === c && s.emblem === e);
  const color = model.SONG_COLORS.find((c) => c !== song.color && !taken(c, song.emblem));
  return color ? { color, emblem: song.emblem } : nextLook(model, p);
}

// "There is no room for more" as a picture: every pip filled, and a cross, popping up next to `anchor`
// for a moment. what: 'parts' (the band has MAX_SONGS), 'songs' (MAX_CHAINS) or 'links' (this song has MAX_CHAIN).
const FULL = { parts: 'There is no room for more parts', songs: 'There is no room for more songs', links: 'This song has no room for more links' };
export function fullHint(app, anchor, what = 'parts') {
  let el = document.querySelector('body > .sfull');
  if (!el) {
    el = document.createElement('div');
    el.className = 'sfull';
    el.setAttribute('role', 'alert');
    el.innerHTML = `<span class="spips"></span><span class="sfx">${app.art.iconSVG('cross')}</span>`;
    document.body.append(el);
  }
  el.dataset.what = what;
  el.setAttribute('aria-label', FULL[what]);
  el.firstChild.innerHTML = pips(app, app.store.get(), what);
  const r = anchor?.getBoundingClientRect?.();
  const w = 210, h = 64;
  const left = r ? Math.max(6, Math.min(innerWidth - w - 6, r.left + r.width / 2 - w / 2)) : (innerWidth - w) / 2;
  let top = r ? r.bottom + 8 : innerHeight / 2;
  if (top + h > innerHeight - 6 && r) top = Math.max(6, r.top - h - 8);
  el.style.left = `${Math.round(left)}px`;
  el.style.top = `${Math.round(top)}px`;
  kick(el, 'show', 1700);
  if (anchor) kick(anchor, 'no', 350);
}
