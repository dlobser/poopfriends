# lamejs (vendored, unmodified)

An MP3 encoder in plain JavaScript, a port of LAME. Used only by `js/export/mp3-worker.js`.

- Name and version: lamejs 1.2.1
- Source: npm registry, https://registry.npmjs.org/lamejs/-/lamejs-1.2.1.tgz (project: https://github.com/zhuker/lamejs)
- Tarball integrity: `sha512-s7bxvjvYthw6oPLCm5pFxvA84wUROODB8jEO2+CE1adhKgrIvVOlmMgY8zyugxGrvRaDHNJanOiS21/emty6dQ==`
- `lame.min.js`: 156,043 bytes, SHA-256 `15d285e2587b3bdbfd18a68de6ce07cc074f7480a82c3815da2dc1c348ec6df4`
- Licence: LGPL-3.0 according to the package's `package.json`. `LICENSE` is the package's own short notice; `COPYING` is
  the licence text the package carries (from its `src/main/java`), which is the older GNU Library GPL, version 2.
  The package does not include the text of version 3.
- This app uses LAME: https://lame.sourceforge.net

Keep `lame.min.js` as a separate file, exactly as published: not edited, bundled or inlined. That is what the LGPL asks
for (anyone can swap in their own build of the library), and it lets the hash above be checked. To change versions,
replace the file and update this page.
