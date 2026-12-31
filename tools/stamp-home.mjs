// node tools/stamp-home.mjs      RUN BEFORE A PUSH that changes menu/arcade.js, menu/games.js, menu/radio.js or menu/radio-tracks.js.
// Browsers keep the site's files for hours, so after a push a returning visitor can hold an old arcade.js with a new games.js, and they
// need not fit together. This writes a fingerprint of each of the main page's own modules into /index.html as an import map (a changed
// file gets a new address). Games have tools/stamp.mjs; this is the same thing for the main page, whose modules live in /menu/.
// It fingerprints the files as they are on disk: stamp after the last edit, and commit index.html with them.
import { readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
const SITE = fileURLToPath(new URL('..', import.meta.url)), FILES = ['menu/arcade.js', 'menu/games.js', 'menu/radio.js', 'menu/radio-tracks.js'];
// the fingerprint is of the text with plain line ends, so it is the same on Windows and in the repository
export const print = (text) => createHash('sha1').update(String(text).replace(/\r\n/g, '\n')).digest('hex').slice(0, 10);
export const stamp = (html, read) => {
  const imports = {}; for (const f of FILES) imports['/' + f] = '/' + f + '?v=' + print(read(f));
  const block = `<!--stamp--><script type="importmap">${JSON.stringify({ imports })}</script><!--/stamp-->`;
  if (/<!--stamp-->[\s\S]*?<!--\/stamp-->/.test(html)) return html.replace(/<!--stamp-->[\s\S]*?<!--\/stamp-->/, () => block);
  if (!/<script type="module">\s*import \{ arcade \}/.test(html)) throw new Error('index.html: the module that starts the arcade was not found');
  return html.replace(/<script type="module">(\s*import \{ arcade \})/, (m) => block + '\n' + m);
};
if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const page = join(SITE, 'index.html'), before = readFileSync(page, 'utf8'), after = stamp(before, (f) => readFileSync(join(SITE, f), 'utf8'));
  if (after !== before) writeFileSync(page, after); console.log('main page: ' + (after !== before ? 'stamped' : 'no change'));
}
