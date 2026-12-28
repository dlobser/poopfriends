// Clay for a web page (main-page mockups, round 2: "they should feel like clay - and things should be not on a grid so much, more irregular").
// Flat shapes are turned into clay by an SVG filter: the edge is pushed about a little (lumps), the shape's own outline is blurred into a
// height (a pressed slab with soft edges), thumb dents and a fine grain are added, and it is lit from the top left. Anything with
// `filter:url(#clay)` gets it: divs, letters, stripes painted on a div.
// What is filtered must not hold a picture or small print (they would be lit and bent too): put a `<i class="m">` layer behind the content.

const light = '<feDistantLight azimuth="232" elevation="52"/>';
function filter(id, o) {
  const { lump, lumpF, blur, scale, seed, spec = 0.55, grain = 0.1, dent = 0.14 } = o;
  return `<filter id="${id}" x="-25%" y="-25%" width="150%" height="150%" color-interpolation-filters="sRGB">
    <feTurbulence type="fractalNoise" baseFrequency="${lumpF}" numOctaves="2" seed="${seed}" result="n"/>
    <feDisplacementMap in="SourceGraphic" in2="n" scale="${lump}" xChannelSelector="R" yChannelSelector="G" result="shape"/>
    <feGaussianBlur in="shape" stdDeviation="${blur}" result="soft"/>
    <feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves="2" seed="${seed + 5}" result="g0"/>
    <feColorMatrix in="g0" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  1 0 0 0 0" result="g"/>
    <feTurbulence type="fractalNoise" baseFrequency="0.035" numOctaves="2" seed="${seed + 9}" result="d0"/>
    <feColorMatrix in="d0" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 1 0 0 0" result="d"/>
    <feComposite in="soft" in2="g" operator="arithmetic" k1="0" k2="0.72" k3="${grain}" k4="0" result="h1"/>
    <feComposite in="h1" in2="d" operator="arithmetic" k1="0" k2="1" k3="${dent}" k4="0" result="h"/>
    <feDiffuseLighting in="h" surfaceScale="${scale}" diffuseConstant="1.27" lighting-color="#fff" result="dif">${light}</feDiffuseLighting>
    <feSpecularLighting in="h" surfaceScale="${scale}" specularConstant="${spec}" specularExponent="26" lighting-color="#fff" result="sp0">${light}</feSpecularLighting>
    <feComposite in="shape" in2="dif" operator="arithmetic" k1="1" k2="0" k3="0" k4="0" result="lit"/>
    <feComposite in="sp0" in2="shape" operator="in" result="sp"/>
    <feComposite in="lit" in2="sp" operator="arithmetic" k1="0" k2="1" k3="1" k4="0"/>
  </filter>`;
}

/** a tile of clay ground to repeat as a background (drawn once by the browser, so a tall page costs nothing) */
export function clayTile(colour, size = 360, seed = 4, spots = '') {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}"><filter id="f" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB">
    <feTurbulence type="fractalNoise" baseFrequency="0.02" numOctaves="3" seed="${seed}" stitchTiles="stitch" result="a"/>
    <feTurbulence type="fractalNoise" baseFrequency="0.7" numOctaves="2" seed="${seed + 3}" stitchTiles="stitch" result="b"/>
    <feComposite in="a" in2="b" operator="arithmetic" k1="0" k2="0.85" k3="0.15" k4="0" result="n"/>
    <feColorMatrix in="n" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0.6 0.4 0 0 0" result="h"/>
    <feDiffuseLighting in="h" surfaceScale="4.5" diffuseConstant="1.27" lighting-color="#fff" result="dif">${light}</feDiffuseLighting>
    <feComposite in="SourceGraphic" in2="dif" operator="arithmetic" k1="1" k2="0" k3="0" k4="0"/>
  </filter><g filter="url(#f)"><rect width="100%" height="100%" fill="${colour}"/>${spots}</g></svg>`;
  return `url("data:image/svg+xml,${encodeURIComponent(svg.replace(/\s+/g, ' '))}")`;
}

const CSS = `
.m{position:absolute;inset:0;display:block;filter:url(#clay) drop-shadow(0 7px 5px rgba(20,5,30,.5))}
.m.b{filter:url(#clayB) drop-shadow(0 12px 8px rgba(20,5,30,.5))}
.m.s{filter:url(#clayS) drop-shadow(0 3px 2px rgba(20,5,30,.5))}
.m.flat{filter:url(#clay)}
.ct{display:inline-block;filter:url(#clayT) drop-shadow(0 3px 1.5px rgba(20,5,30,.55));font-weight:900;font-family:"Arial Rounded MT Bold","Baloo 2","Fredoka","Nunito","Trebuchet MS","Segoe UI",system-ui,sans-serif;
  -webkit-text-stroke:.085em currentColor;paint-order:stroke fill;letter-spacing:.07em;line-height:1.05}
.ct.big{filter:url(#clayTB) drop-shadow(0 5px 3px rgba(20,5,30,.55))}
.scr{position:relative;display:block;overflow:hidden;background:#000}
.scr img{display:block;width:100%;height:100%;object-fit:cover}
.scr::after{content:"";position:absolute;inset:0;border-radius:inherit;box-shadow:inset 0 4px 7px rgba(0,0,0,.75), inset 0 -2px 3px rgba(255,255,255,.25)}
`;

/** put the filters and the few shared rules into the page (call once) */
export function clayInit() {
  const box = document.createElement('div');
  box.innerHTML = `<svg width="0" height="0" style="position:absolute" aria-hidden="true">
    ${filter('clay', { lump: 9, lumpF: 0.017, blur: 3.6, scale: 9, seed: 3 })}
    ${filter('clayB', { lump: 18, lumpF: 0.008, blur: 6.5, scale: 13, seed: 11, dent: 0.2 })}
    ${filter('clayS', { lump: 4, lumpF: 0.05, blur: 2.2, scale: 6, seed: 7, spec: 0.8 })}
    ${filter('clayT', { lump: 3.2, lumpF: 0.05, blur: 1.5, scale: 4.5, seed: 21, spec: 0.7, dent: 0.06 })}
    ${filter('clayTB', { lump: 6, lumpF: 0.03, blur: 2.6, scale: 7, seed: 15, spec: 0.7, dent: 0.08 })}
  </svg>`;
  document.body.appendChild(box.firstElementChild);
  const st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);
}

/** the same "random" numbers every time: jit(i, k) in -1..1 */
export const jit = (i, k = 0) => { const x = Math.sin((i + 1) * 127.1 + (k + 1) * 311.7) * 43758.5453; return (x - Math.floor(x)) * 2 - 1; };
/** a blobby outline for border-radius, different for each i */
export const blob = (i, a = 12) => { const r = (k) => Math.round(50 + jit(i, k) * a); return `${r(1)}% ${100 - r(1)}% ${r(2)}% ${100 - r(2)}% / ${r(3)}% ${r(4)}% ${100 - r(4)}% ${100 - r(3)}%`; };

/** loose sprinkles for a ground tile: dots and little worms at uneven places (kept off the tile's edge so nothing is cut) */
export function sprinkles(n, size, colours, seed = 0, r = 8) {
  let out = '';
  for (let i = 0; i < n; i++) {
    const x = Math.round((jit(i + seed, 11) * .42 + .5) * size), y = Math.round((jit(i + seed, 12) * .42 + .5) * size), c = colours[i % colours.length], q = r * (0.6 + (jit(i + seed, 13) + 1) * .4);
    if (i % 4 === 3) { const a = Math.round(jit(i + seed, 14) * 180); out += `<path transform="translate(${x} ${y}) rotate(${a})" d="M-${q * 2} 0q${q} -${q * 1.6} ${q * 2} 0t${q * 2} 0" stroke="${c}" stroke-width="${(q * .7).toFixed(1)}" fill="none" stroke-linecap="round"/>`; }
    else out += `<circle cx="${x}" cy="${y}" r="${q.toFixed(1)}" fill="${c}"/>`;
  }
  return out;
}
