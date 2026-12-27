// Monochrome 16 px line icons, drawn for clayCraft. They take the colour of the text around them.
const svg = (body, sw = 1.3) => `<svg viewBox="0 0 16 16" width="16" height="16" fill="none" stroke="currentColor" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;
const DROP = '<path d="M8 1.8c2.6 3.2 4.2 5.5 4.2 7.8a4.2 4.2 0 0 1-8.4 0c0-2.3 1.6-4.6 4.2-7.8z"/>';
const RING = '<path d="M8.4 2.4c3.6-.2 5.4 2.3 5.1 5.2-.3 3.3-2.8 6-6.2 5.9-3.2-.1-5.2-2.6-4.8-5.6.3-1.8 1.500-2.200 2.300-3.500.8-1.200 1.800-1.900 3.600-2z"/>';
export const ICONS = {
  select: svg('<path d="M4 1.800v11l2.900-2.700 1.900 4 1.700-.8-1.900-3.900h4z"/>'),
  node: svg('<path d="M3.500 11.500C4 6.500 7 3.800 11.500 3.500"/><rect x="1.800" y="11" width="3.200" height="3.200"/><rect x="11" y="1.800" width="3.200" height="3.200"/>'),
  outline: svg(RING),
  line: svg('<path d="M3 12.200C4.200 4.500 6.800 4.300 8 8s3.800 3.500 5-4.200"/>', 3.2),
  paint: svg(DROP),
  light: svg('<circle cx="8" cy="8" r="2.700"/><path d="M8 1.500v1.700M8 12.800v1.700M1.500 8h1.700M12.800 8h1.700M3.400 3.400l1.200 1.200M11.400 11.400l1.200 1.200M12.600 3.400l-1.200 1.200M4.600 11.400l-1.200 1.200"/>'),
  pan: svg('<path d="M8 1.800v12.400M1.800 8h12.400M6.200 3.600 8 1.800l1.800 1.800M6.200 12.400 8 14.200l1.800-1.800M3.600 6.200 1.800 8l1.800 1.800M12.400 6.200 14.200 8l-1.800 1.800"/>'),
  eye: svg('<path d="M1.500 8S4 3.800 8 3.800 14.500 8 14.500 8 12 12.200 8 12.200 1.500 8 1.500 8z"/><circle cx="8" cy="8" r="1.800"/>'),
  eyeOff: svg('<path d="M2 9.500C3.500 11.400 5.600 12.200 8 12.200s4.500-.8 6-2.700"/>'),
  lock: svg('<rect x="3.500" y="7" width="9" height="6.500" rx="1"/><path d="M5.500 7V5a2.500 2.500 0 0 1 5 0v2"/>'),
  unlock: svg('<rect x="3.500" y="7" width="9" height="6.500" rx="1"/><path d="M5.500 7V4.500a2.500 2.500 0 0 1 4.800-1"/>'),
  plus: svg('<path d="M8 3v10M3 8h10"/>'),
  sublayer: svg('<path d="M6 5c2 2.500 3.200 4.200 3.200 6a3.200 3.200 0 0 1-6.400 0c0-1.800 1.200-3.500 3.200-6z"/><path d="M12 1.800v4.400M9.800 4h4.400"/>'),
  copy: svg('<rect x="5.500" y="5.500" width="8" height="8" rx="1"/><path d="M10.500 3V2.500h-8v8H3"/>'),
  merge: svg('<path d="M8 2v7.500M5 6.800l3 3 3-3M3 13h10"/>'),
  trash: svg('<path d="M3 4.500h10M6.300 4.500V2.800h3.400v1.700M4.300 4.500l.6 8.700h6.200l.6-8.700M6.800 7v3.800M9.200 7v3.800"/>'),
  cog: svg('<circle cx="8" cy="8" r="2"/><path d="M6.900 1.800h2.200l.4 1.700 1.300.7 1.600-.6 1.100 1.900-1.200 1.200v1.500l1.200 1.200-1.100 1.900-1.600-.6-1.300.7-.4 1.800H6.900l-.4-1.800-1.300-.7-1.600.6-1.100-1.900 1.200-1.200V6.700L2.500 5.500l1.100-1.900 1.600.6 1.300-.7z"/>'),
  dropper: svg('<path d="M9 4.500 2.800 10.700v2.500h2.500L11.500 7M8 3.500l4.500 4.500M10 5.500l1.600-2.600a1.400 1.400 0 0 1 2 2L11 6.500"/>'),
  undo: svg('<path d="M5.500 3 2.500 6l3 3M2.500 6h6.800a3.700 3.700 0 0 1 0 7.400H6"/>'),
  redo: svg('<path d="m10.500 3 3 3-3 3M13.500 6H6.700a3.700 3.700 0 0 0 0 7.400H10"/>'),
  arrow: svg('<path d="m6 4 4 4-4 4"/>'),
  eyeSome: svg('<path d="M1.500 8S4 3.800 8 3.800 14.500 8 14.500 8 12 12.200 8 12.200 1.500 8 1.500 8z"/><path d="M6 8h4" stroke-width="1.800"/>'),
  lockSome: svg('<rect x="3.500" y="7" width="9" height="6.500" rx="1"/><path d="M5.500 7V4.500a2.500 2.500 0 0 1 4.800-1"/><path d="M6.200 10.200h3.600" stroke-width="1.800"/>'),
  group: svg('<path d="M1.800 4.300V1.800h2.500M11.700 1.800h2.500v2.500M14.200 11.700v2.500h-2.500M4.300 14.200H1.800v-2.500"/><rect x="4.300" y="4.300" width="4.800" height="4.800"/><path d="M11.700 7.200v4.500H7.200"/>'),
  // shape arithmetic: the bottom shape is the square at the top left; what is left is filled
  unite: svg('<path d="M2 2h8v4h4v8H6v-4H2z" fill="currentColor" fill-opacity=".75"/>', 1.2),
  subtract: svg('<path d="M2 2h8v4H6v4H2z" fill="currentColor" fill-opacity=".75"/><path d="M10 6h4v8H6v-4" stroke-dasharray="1.500 2"/>', 1.2),
  intersect: svg('<path d="M6 6h4v4H6z" fill="currentColor"/><path d="M6 10H2V2h8v4M10 6h4v8H6v-4" stroke-opacity=".75"/>', 1.2),
  exclude: svg('<path fill-rule="evenodd" d="M2 2h8v4h4v8H6v-4H2zM6 6v4h4V6z" fill="currentColor" fill-opacity=".75"/>', 1.2),
  apply: svg('<path d="m3 8.500 3.300 3.300L13 5"/>'),
  tube: svg('<path d="M3 11.500C4.500 5 6.800 5 8 8s3.500 3 5-3.500"/>', 2.6),
};
