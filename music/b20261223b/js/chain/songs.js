// Song helpers for the strip and the connector view: limits, "what does a new song look like",
// and the song tile (a colour, an emblem and a little dot map of its pattern; songs have no names).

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
