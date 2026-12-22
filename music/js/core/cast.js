// The cast table from PLAN.md §6, as data. Character ids are fixed.
// `color` is a palette key (see PALETTE); `family` is the sound family the audio engine knows.

export const PALETTE = {
  violet: '#2B1055', purple: '#7C3AED', mid: '#5B2A9D', lilac: '#C4B5FD', pink: '#FF4FA3',
  yellow: '#FFD23F', mint: '#3DDC97', sky: '#38BDF8', tangerine: '#FF8A3D', ink: '#1A1023',
  paper: '#FFF8E7',
};

export const CAST = {
  fox:      { holds: 'snare drum',              family: 'snare',    color: 'tangerine' },
  trike:    { holds: 'big bass drum',           family: 'kick',     color: 'mint' },
  raccoon:  { holds: 'cymbals',                 family: 'hat',      color: 'lilac' },
  hedgehog: { holds: 'maracas',                 family: 'shaker',   color: 'yellow' },
  bear:     { holds: 'tuba',                    family: 'bass',     color: 'sky' },
  frog:     { holds: 'banjo',                   family: 'pluck',    color: 'mint' },
  owl:      { holds: 'flute',                   family: 'flute',    color: 'yellow' },
  trex:     { holds: 'keytar',                  family: 'keytar',   color: 'pink' },
  witch:    { holds: 'bubbling cauldron-synth', family: 'bubble',   color: 'purple' },
  bat:      { holds: 'theremin',                family: 'theremin', color: 'lilac' },
  snail:    { holds: 'xylophone',               family: 'bell',     color: 'tangerine' },
  moose:    { holds: 'accordion',               family: 'organ',    color: 'sky' },
  cat:      { holds: null,                      family: 'meow',     color: 'paper' },
};

// Library order: drums first, then tunes, the voice cat last.
export const CAST_ORDER = Object.keys(CAST);

export const familyOf = (characterId) => CAST[characterId]?.family ?? null;
