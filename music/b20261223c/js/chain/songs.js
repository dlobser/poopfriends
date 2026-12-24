// Song helpers for the strip and the connector view: limits, "what does a new song look like",
// and the song tile (a colour, an emblem and a little dot map of its pattern; songs have no names).

import { kick } from '../ui/dom.js';

export const MAX_SONGS = 12;
export const MAX_CHAIN = 16;

export function songHasNotes(song) {
  return !!song?.steps.some((s) => s.cells.some((cell) => cell.length > 0));
}

// One character per step: '1' where anything sounds.
export function patternBits(song) {
  return song.steps.map((s) => (s.cells.some((cell) => cell.length > 0) ? '1' : '0')).join('');
}

// Colour and emblem for the next new song: unused ones first, and never a pair that is already taken.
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

// The pips: one per song the band can hold, filled in the colour of the song that is in that place.
// (Counting dots, not numbers.) `el` gets .full when there is no room left.
export const pipsHTML = () => '<i></i>'.repeat(MAX_SONGS);
export function paintPips(app, el, p) {
  const sig = p.songs.map((s) => s.color).join(',');
  if (el.dataset.sig === sig) return;
  el.dataset.sig = sig;
  [...el.children].forEach((pip, i) => {
    const song = p.songs[i];
    pip.classList.toggle('f', !!song);
    if (song) pip.style.setProperty('--c', songColor(app.model, song)); else pip.style.removeProperty('--c');
  });
  el.classList.toggle('full', p.songs.length >= MAX_SONGS);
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

// Brings a tile up to date with its song; only touches what changed.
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

// The look for a copy of `song`: the same emblem in a colour no other song wears with it, so the two
// are clearly a pair but can be told apart; failing that, the next new-song look.
export function copyLook(model, p, song) {
  const taken = (c, e) => p.songs.some((s) => s.color === c && s.emblem === e);
  const color = model.SONG_COLORS.find((c) => c !== song.color && !taken(c, song.emblem));
  return color ? { color, emblem: song.emblem } : nextLook(model, p);
}

// "The band is full" as a picture: every pip filled, and a cross, popping up next to `anchor` for a
// moment. Used wherever a song cannot be added because there are MAX_SONGS already.
export function fullHint(app, anchor) {
  let el = document.querySelector('body > .sfull');
  if (!el) {
    el = document.createElement('div');
    el.className = 'sfull';
    el.setAttribute('role', 'alert');
    el.setAttribute('aria-label', 'There is no room for more songs');
    el.innerHTML = `<span class="spips">${pipsHTML()}</span><span class="sfx">${app.art.iconSVG('cross')}</span>`;
    document.body.append(el);
  }
  paintPips(app, el.firstChild, app.store.get());
  const r = anchor?.getBoundingClientRect?.();
  const w = 170, h = 64;
  const left = r ? Math.max(6, Math.min(innerWidth - w - 6, r.left + r.width / 2 - w / 2)) : (innerWidth - w) / 2;
  let top = r ? r.bottom + 8 : innerHeight / 2;
  if (top + h > innerHeight - 6 && r) top = Math.max(6, r.top - h - 8);
  el.style.left = `${Math.round(left)}px`;
  el.style.top = `${Math.round(top)}px`;
  kick(el, 'show', 1700);
  if (anchor) kick(anchor, 'no', 350);
}
