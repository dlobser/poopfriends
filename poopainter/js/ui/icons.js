// Every tool and button icon, one hand: 48 x 48, no ink outline: each piece has an edge in a darker shade of its own colour, and one light highlight.
export const INK = '#432536';
const C = {
  brown: '#9a5a2a', dark: '#643616', white: '#fffdf6', pink: '#f58fa8', rose: '#d9597c', mint: '#8ed6c5',
  brass: '#eab23f', blue: '#7cc9e6', deep: '#3f9cc4', green: '#a9d14f', red: '#e4472f', grey: '#c4bfb2', wood: '#e2b377',
  skin: '#f9c79b', black: '#4a3a30',
};
/** the edge of a lump of this colour: the same clay in the shade */
function edge(col) {
  const c = /^#[0-9a-f]{6}$/i.test(col) ? [1, 3, 5].map((i) => parseInt(col.slice(i, i + 2), 16)) : (/^rgb\(([\d.]+)[ ,]+([\d.]+)[ ,]+([\d.]+)/.exec(col) || []).slice(1).map(Number);
  if (c.length !== 3) return 'rgb(67 37 54 / .55)';
  return `rgb(${c.map((v, i) => Math.round(v * 0.56 + [67, 37, 54][i] * 0.12)).join(' ')})`;
}
/** white highlight stroke */
const hi = (d, w = 2.4) => `<path d="${d}" stroke="#fff" stroke-width="${w}" fill="none"/>`;
/** a fat coloured line with its edge around it */
const fat = (d, col, w = 5) => `<path d="${d}" stroke="${edge(col)}" stroke-width="${w + 4}" fill="none"/><path d="${d}" stroke="${col}" stroke-width="${w}" fill="none"/>`;
const dot = (x, y, r, col) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${col}"/>`;
const bead = (x, y, r = 1.8) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${INK}" stroke="none"/>`;

const SWIRL = 'M8 42C2 42 1 33 8 31.500C6 25 11 21.500 15 21.500C14 15 19 13 23 12C27 11 28 8 26 4.500C33 6 36 13 33 18.500C39 20 41 26 38.500 30.500C47 31 47 42 40 42Z';
const SWIRL_LINES = 'M15 21.500C20 24 28 23 33 18.500M8 31.500C16 35 31 35 38.500 30.500';
/** the classic pile, any fill (diet swatches use it with the diet's own colours) */
export const swirl = (fill, defs = '') => wrap(`${defs}<path d="${SWIRL}" fill="${fill}"/><path d="${SWIRL_LINES}" fill="none" stroke-width="2"/>${hi('M8.500 37c0-1.200.8-2 2-2.300M17 18.500c1-1.500 2.300-2 3.800-2.400')}`);

export function wrap(inner, vb = '0 0 48 48') {
  inner = inner.replace(/<(?:path|circle|ellipse|rect)\b[^>]*>/g, (m) => {
    const f = / stroke=/.test(m) ? null : / fill="([^"]+)"/.exec(m);
    return f && f[1] !== 'none' ? m.replace(' fill=', ` stroke="${edge(f[1])}" fill=`) : m;
  });
  return `<svg viewBox="${vb}" aria-hidden="true" focusable="false"><g stroke="${INK}" stroke-width="2.600" stroke-linejoin="round" stroke-linecap="round" fill="none">${inner}</g></svg>`;
}

const I = {
  /* ── make ── */
  spray: `${dot(37, 9, 5.500, C.brown)}${dot(43, 21, 2.800, C.brown)}${dot(26, 5.500, 2.600, C.brown)}
    <g transform="rotate(-42 17 31)"><path d="M9 22H30L34 19.500V41L30 38.500H9A8.250 8.250 0 0 1 9 22Z" fill="${C.mint}"/><path d="M30 22v16.500M15 22v16.500"/>${hi('M7 27.500c1-1.500 2-2 4-2')}</g>
    ${dot(18, 38, 7, C.brass)}${dot(18, 38, 1.600, INK)}${hi('M35 7.500c.6-1 1.400-1.500 2.400-1.700')}`,
  tube: `<path d="M40 3L45 8L33 25L22 14.500Z" fill="${C.mint}"/><path d="M22 14.500L33 25L28 29.500L17.500 19.500Z" fill="${C.white}"/><path d="M41.500 1.500L46.500 6.500"  stroke-width="5"/>
    ${fat('M21 27C14 29 8 24 6 30C4 36 18 32 20 37C22 43 8 41 6 43', C.brown, 6)}${hi('M33 13.500l4.500-4.200M8 28.500c1.500-1.200 3-.8 4.500-.3')}`,
  pellets: `<path d="M6 21C9 10 17 8 22 19" stroke-dasharray="1 5.500"/>${dot(33, 13, 7.500, C.brown)}${dot(12, 36, 8.500, C.brown)}${dot(32, 37, 7.500, C.dark)}
    ${hi('M8 33.500c.8-1.600 2-2.400 3.600-2.600M29.500 11c.7-1.300 1.700-2 3-2.200M28.500 35c.7-1.300 1.700-2 3-2.200')}`,
  fling: `${fat('M24 45V31C24 26 12 26 11 13M24 31C24 26 36 26 37 13', C.wood, 5.500)}<path d="M10 12C14 20 19 22 24 22C29 22 34 20 38 12" stroke="${C.red}" stroke-width="3.600"/>
    <path d="M15 14C13 6 21 1 26 4C34 3 36 12 32 17C27 23 17 21 15 14Z" fill="${C.brown}"/>${hi('M18.500 11c0-2.400 1.600-4 4-4.400')}`,
  drip: `<path d="M24 3C27 13 38 19 38 30A14 13.500 0 0 1 10 30C10 19 21 13 24 3Z" fill="${C.brown}"/>${hi('M15.500 30c0 4 2.600 6.600 6 7.400', 3)}${dot(41.500, 42, 2.600, C.brown)}${dot(6, 40, 2, C.brown)}`,
  stamp: `<path d="${SWIRL}" fill="${C.brown}"/><path d="${SWIRL_LINES}" fill="none"/>${hi('M8.500 37.500c0-1.500.8-2.500 2.200-2.800M17 18.500c1-1.500 2.300-2 3.800-2.400')}`,
  fart: `<path d="M12 38C3 38 1 27 9 24.500C7 15 18 10 23 15C27 7 41 10 39 20C48 21 47 34 38 34C37 41 27 43 23 38C20 41 15 41 12 38Z" fill="${C.green}"/>
    <path d="M17 29C17 23 25 21 28 25C31 30 24 33 22 29"/><path d="M33 24c3-.5 4.500 1.500 4 4"/>${hi('M12.500 23.500c0-3.500 3-5.500 6-5')}`,
  /* ── mess ── */
  finger: `<path d="M3 40C10 34 17 43 26 38C33 34 39 37 45 41" stroke="${edge(C.brown)}" stroke-width="9"/><path d="M3 40C10 34 17 43 26 38C33 34 39 37 45 41" stroke="${C.brown}" stroke-width="5"/>
    <path d="M18 35C13 37 10 32 13 28L24 13L21 6L33 2L45 14L40 25L30 24Z" fill="${C.skin}"/><path d="M14.500 30.500l4 3M30 24l4-6"/>${hi('M20.500 23l5-6.800')}`,
  fan: `<path d="M20 12C30 8 44 14 44 27S28 45 19 38C14 35 14 32 9 32L4 34V18L9 20C14 20 14 15 20 12Z" fill="${C.pink}"/><path d="M14 18.500v14.800" stroke="${C.rose}"/>
    <path d="M30 20l3 3m0-3l-3 3M36 28c-3 4-8 4-11 1" stroke-width="2.400"/>${hi('M22 16c2.500-1 5-1.200 7-.8')}<path d="M2 11C5 8 7 11 10 8M2 42c3-3 5 0 8-3" stroke-width="2.400"/>`,
  plunger: `${fat('M24 4V24', C.wood, 5)}<path d="M10 40C9 28 15 22 24 22S39 28 38 40Z" fill="${C.rose}"/><path d="M6 39H42V44.500H6Z" fill="${C.pink}"/>${hi('M15 34c.5-4 2.200-6 5-7.200')}`,
  hose: `<path d="M12 46C12 38 13 34 15 30" stroke="${edge(C.green)}" stroke-width="11"/><path d="M12 46C12 38 13 34 15 30" stroke="${C.green}" stroke-width="6.500"/>
    <path d="M9 14L30 11V25L18 27L16 33L8 31Z" fill="${C.brass}"/><path d="M30 9L35 7.500V28L30 26.500Z" fill="${C.white}"/>${hi('M13 18l9-1.400')}
    <path d="M40 18H45M39.500 10L44 7M39.500 26L44 29" stroke="${edge(C.blue)}" stroke-width="5.500"/><path d="M40 18H45M39.500 10L44 7M39.500 26L44 29" stroke="${C.blue}" stroke-width="2.600"/>`,
  dryer: `<path d="M20 27H31L33 43C33 46 24 46 23.500 43Z" fill="${C.white}"/><path d="M14 12H4V25H14C17 30 34 33 40 26C46 18 41 6 31 6C24 6 18 8 14 12Z" fill="${C.pink}"/><circle cx="31" cy="18" r="6.500" fill="${C.white}"/><path d="M28 18h6M31 15v6M14 12v13"/>${hi('M20 13c2-1.600 3.600-2.300 5.500-2.600')}`,
  zap: `<path d="M3 9H45V40H3Z" fill="${C.white}"/><path d="M8 14H32V35H8Z" fill="#ffd766"/><path d="M12 32C10 32 10 28.500 13 28C12.500 25 16 24 17.500 23.500C19.500 22.500 20 21 19 19C23 20 25 23 23.500 25.500C26 26 26.500 27.500 26 28.500C29.500 28.500 29 32 27.500 32Z" fill="${C.brown}"/>
    <circle cx="38.500" cy="18" r="2.500" fill="${C.red}"/><path d="M36.500 27h4M36.500 33h4M9 40v3.500M39 40v3.500"/>${hi('M11.500 21v-3.500h4')}`,
  wipe: `<path d="M22 6H37C46 6 46 28 37 28H22Z" fill="${C.white}"/><path d="M12.500 17V43L17 40L22 43L27 40L32 43V24Z" fill="${C.white}"/><ellipse cx="22" cy="17" rx="9.500" ry="11" fill="${C.white}"/><ellipse cx="22" cy="17" rx="3.500" ry="4.500" fill="${C.wood}"/><path d="M12.500 32H32" stroke-dasharray="2 4" stroke-width="2"/>`,
  /* ── friends ── */
  eyes: `${dot(14, 25, 11.500, C.white)}${dot(35, 24, 10, C.white)}<circle cx="17" cy="29" r="5.500" fill="${INK}" stroke="none"/><circle cx="32" cy="20" r="5" fill="${INK}" stroke="none"/>${hi('M15 27.500l.01 0M30.500 18.500l.01 0', 3)}`,
  flies: `<path d="M16 22L6 17M15 28L5 29M17 33L9 40M32 22L42 17M33 28L43 29M31 33L39 40" stroke-width="2.200"/><path d="M22 20C12 20 6 34 11 39C17 43 24 32 24 24ZM26 20C36 20 42 34 37 39C31 43 24 32 24 24Z" fill="#dff1f4" fill-opacity=".95"/>
    <ellipse cx="24" cy="29" rx="6" ry="12" fill="${C.black}"/><path d="M18.500 29h11M19.500 35h9" stroke="#8c7a5e" stroke-width="1.800"/><circle cx="18.500" cy="12" r="5" fill="${C.red}"/><circle cx="29.500" cy="12" r="5" fill="${C.red}"/>${hi('M16.500 11l1.200-1.200M27.500 11l1.200-1.200')}`,
  stink: `${fat('M12 28C6 22 17 17 11 7', C.green, 3.500)}${fat('M24 24C18 18 29 13 23 3', C.green, 3.500)}${fat('M36 28C30 22 41 17 35 7', C.green, 3.500)}<path d="M9 45C4 45 5 37 11 37C11 32 18 30 24 30S37 32 37 37C43 37 44 45 39 45Z" fill="${C.brown}"/>${hi('M15 36.500c1-1.300 2.600-2 4.500-2.200')}`,
  dripper: `<path d="M4 13H16V11H27V13C38 13 41 18 41 28H31C31 24 29 23 26 23H4Z" fill="${C.grey}"/><path d="M14 4H29M21.500 5V11" stroke="${edge(C.red)}" stroke-width="5.500"/><path d="M15 4H28" stroke="${C.red}" stroke-width="2.200"/><path d="M36 32C37 36 41 38 41 42A5 4.500 0 0 1 31 42C31 38 35 36 36 32Z" fill="${C.brown}"/>${hi('M8 17h9')}`,
  well: `<path d="M7 33C-1 39 5 43 18 37" stroke-width="2.600"/>${dot(24, 24, 14, C.brown)}<ellipse cx="19" cy="20" rx="3.500" ry="2.800" fill="${C.dark}" stroke-width="1.800"/><circle cx="30" cy="29" r="2.600" fill="${C.dark}" stroke-width="1.800"/><circle cx="29" cy="17" r="1.500" fill="${INK}" stroke="none"/>
    <path d="M7 33C14 38 41 22 43 13C44 9 40 9 36 13.500" stroke="${edge(C.brass)}" stroke-width="7"/><path d="M7 33C14 38 41 22 43 13C44 9 40 9 36 13.500" stroke="${C.brass}" stroke-width="3"/>`,

  /* ── buttons ── */
  undo: fat('M10 18H29C44 18 44 38 29 38H17M18 9L9 18L18 27', C.pink, 5),
  redo: fat('M38 18H19C4 18 4 38 19 38H31M30 9L39 18L30 27', C.pink, 5),
  save: `<path d="M4 6H44V32H4Z" fill="${C.brass}"/><path d="M10 12H38V27H10Z" fill="${C.white}"/><path d="M16 27C14 22 20 21 21 19C22 16 27 16 28 20C32 20 32 24 31 27Z" fill="${C.brown}" stroke-width="2"/><path d="M24 23V34H16L26 45L36 34H28V23Z" transform="translate(-2 0)" fill="${C.mint}"/>`,
  'save-flat': `<path d="M5 8H43V40H5Z" fill="${C.white}"/><path d="M5 33L17 21L26 31L32 25L43 35V40H5Z" fill="${C.mint}"/>${dot(33, 16, 3.500, C.brass)}`,
  open: `<path d="M4 38V10H18L22 15H40V22" fill="${C.brass}"/><path d="M4 39L12 21H46L38 39Z" fill="#ffd87a"/>${hi('M15 25h9')}`,
  record: `<path d="M4 14H31V37H4Z" fill="${C.mint}"/><path d="M31 22L44 14V37L31 29Z" fill="${C.white}"/><circle cx="17.500" cy="25.500" r="6.500" fill="${C.red}"/>${hi('M14.800 24c.6-1.200 1.400-1.800 2.600-2')}`,
  gallery: `<path d="M12 9L24 2L36 9"/><path d="M4 9H44V43H4Z" fill="${C.brass}"/><path d="M11 16H37V36H11Z" fill="${C.white}"/><path d="M17 33C14 33 14 29 17.500 28.500C17 25 21 25 23 23.500C24.500 22.500 24.500 21 23.500 19.500C28 20.500 30 23.500 28.500 26C31.500 26 32 28 31 29C34 29 34 33 31.500 33Z" fill="${C.brown}" stroke-width="2"/>`,
  'new': `<path d="M9 4H29L39 14V44H9Z" fill="${C.white}"/><path d="M29 4V14H39"/>${fat('M24 21V37M16 29H32', C.green, 4)}`,
  shake: `<path d="M13 30C10 22 15 19 18 18C18 13 24 14 25 10C31 12 32 16 30 19C35 20 36 25 34 28C38 29 37 37 32 37H16C10 37 9 31 13 30Z" fill="${C.brown}"/>${hi('M16 32.500c.3-1 1-1.600 2-1.800')}<path d="M7 14C3 20 7 24 4 31M41 14C45 20 41 24 44 31M10 43C14 46 18 41 24 44C30 47 34 42 38 44" stroke-width="2.800"/>`,
  pause: `<path d="M9 6H20V37L17 43L14 38L12 41L9 36Z" fill="${C.blue}"/><path d="M28 6H39V35L36 39L34 44L31 38L28 40Z" fill="${C.blue}"/>${hi('M13 11v12M32 11v12')}`,
  play: `<path d="M12 6L41 24L12 42Z" fill="${C.green}"/>${hi('M17 15v10')}`,
  museum: `<path d="M4 17L24 4L44 17V20H4Z" fill="${C.white}"/><path d="M8 20H14V38H8ZM21 20H27V38H21ZM34 20H40V38H34Z" fill="${C.white}"/><path d="M4 38H44V44H4Z" fill="${C.brass}"/><circle cx="24" cy="13" r="2" fill="${C.brown}" stroke-width="2"/>`,
  fullscreen: fat('M6 17V6H17M31 6H42V17M42 31V42H31M17 42H6V31', C.brass, 4),
  sound: `<path d="M5 17H14L25 7V41L14 31H5Z" fill="${C.pink}"/><path d="M32 17C36 21 36 27 32 31M38 11C46 19 46 29 38 37" stroke-width="3.400"/>${hi('M9 21.500h5')}`,
  muted: `<path d="M5 17H14L25 7V41L14 31H5Z" fill="${C.grey}"/>${fat('M32 18L43 30M43 18L32 30', C.red, 3)}`,
  'hide-ui': `<path d="M4 21C14 35 34 35 44 21" fill="${C.white}"/><path d="M9 28L5 34M18 32L16 39M30 32L32 39M39 28L43 34" stroke-width="3"/>`,
  'show-ui': `<path d="M3 24C13 8 35 8 45 24C35 40 13 40 3 24Z" fill="${C.white}"/>${dot(24, 24, 8, C.brown)}${bead(24, 24, 3.500)}${hi('M20.500 21.500c.8-1.300 1.800-2 3-2.200')}`,
  pad: `<path d="M15 14H33C41 14 45 25 44 33C43 40 36 39 32 32H16C12 39 5 40 4 33C3 25 7 14 15 14Z" fill="${C.blue}"/>${fat('M11 23H19M15 19V27', C.brown, 4)}${fat('M31 26v.1M36 21v.1', C.brown, 5)}`,
  menu: `${fat('M10 11H38', C.brown, 6)}${fat('M9 24H39', C.brown, 6)}${fat('M11 37H37', C.brown, 6)}${hi('M11 9.800h8M11 22.800h5M13 35.800h9', 2)}`,
  room: `<path d="M11 3H29V20H11Z" fill="${C.white}"/><path d="M15 8h5" stroke-width="3"/><path d="M9 20H40C42 30 36 34 30 35L32 45H15L17 34C11 32 8 27 9 20Z" fill="${C.white}"/><path d="M7 20H42" stroke="${edge(C.mint)}" stroke-width="7"/><path d="M8 20H41" stroke="${C.mint}" stroke-width="2.600"/>${hi('M15 14h2')}`,
  close: fat('M12 12L36 36M36 12L12 36', C.white, 5),
  check: fat('M8 26L19 37L40 12', C.green, 5),
  trash: `<path d="M10 14H38L35 44H13Z" fill="${C.grey}"/><path d="M6 13H42M19 13V6H29V13M20 21L21 37M28 21L27 37" stroke-width="3"/>`,
  photo: `<path d="M8 4H40V44H8Z" fill="${C.white}"/><path d="M13 9H35V32H13Z" fill="${C.blue}"/><path d="M15 32C15 24 20 22 24 22S33 24 33 32Z" fill="${C.pink}"/>${dot(24, 17, 4.500, C.skin)}`,
  who: `<path d="M24 6C27 0 34 3 32 9M8 17C8 8 40 8 40 17V21H8Z" fill="${C.brass}"/><path d="M8 21H40V29C40 38 32 45 24 45S8 38 8 29Z" fill="${C.skin}"/><path d="M4 21H44" stroke-width="3.600"/>${fat('M15 29H21M28 29H34', C.white, 3)}<path d="M20 38C22 36 26 36 28 38"/>`,
  up: fat('M10 30L24 16L38 30', C.white, 5),
  mirror: `<path d="M24 4V44" stroke-dasharray="3 5"/><path d="M19 12V36L5 36Z" fill="${C.brown}"/><path d="M29 12V36L43 36Z" fill="${C.pink}"/>`,
  exit: `<path d="M8 4H32V44H8Z" fill="${C.wood}"/><circle cx="26" cy="25" r="2" fill="${C.brass}" stroke-width="2"/>${fat('M33 24H45M40 18L46 24L40 30', C.green, 3)}`,
  glow: `<path d="M24 2V8M24 40V46M2 24H8M40 24H46M8 8L12 12M36 36L40 40M40 8L36 12M12 36L8 40" stroke-width="3"/>${dot(24, 24, 11, '#c8ff3d')}${hi('M18.500 22c.8-2 2-3 4-3.400')}`,
  sparkle: `<path d="M20 5C22 17 25 20 37 22C25 24 22 27 20 39C18 27 15 24 3 22C15 20 18 17 20 5Z" fill="#ffd766"/><path d="M37 30C38 36 39 37 45 38C39 39 38 40 37 46C36 40 35 39 29 38C35 37 36 36 37 30Z" fill="${C.pink}"/>`,
  steam: `<path d="M13 45C6 45 6 36 13 35C14 30 34 30 35 35C42 36 42 45 35 45Z" fill="${C.brown}"/>${fat('M16 25C11 20 21 15 16 6', C.white, 3)}${fat('M31 25C26 20 36 15 31 6', C.white, 3)}`,
};

export const icon = (id) => wrap(I[id] || I.stamp);

/** Symmetry pictures: n petals around the middle. */
export function symIcon(n) {
  if (n === 1) return wrap(`<path d="M24 9C31 14 33 22 24 39C15 22 17 14 24 9Z" fill="${C.brown}"/>`);
  if (n === 2) return icon('mirror');
  let s = '';
  const w = n > 6 ? 3.200 : n > 4 ? 4.500 : 6;
  for (let i = 0; i < n; i++) {
    s += `<path transform="rotate(${(360 / n) * i} 24 24)" d="M24 21C${24 + w} 15 ${24 + w} 7 24 3C${24 - w} 7 ${24 - w} 15 24 21Z" fill="${i % 2 && n % 2 === 0 ? C.pink : C.brown}" stroke-width="${n > 6 ? 1.700 : 2.300}"/>`;
  }
  return wrap(s);
}
