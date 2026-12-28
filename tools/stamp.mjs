// node tools/stamp.mjs poorace [another-folder ...]      RUN BEFORE A PUSH that changes a game's modules.
// The site's files are kept by browsers for four hours each, so after a push somebody who played earlier holds old and new modules at
// once, and they need not fit together. This writes a fingerprint of every .js under <folder>/js into <folder>/index.html as an
// import map (a changed file gets a new address, an unchanged one stays cached) and onto its css links. The page's entry must be an
// inline `import './js/main.js'` (an import map does not reach a <script src>): the first run turns it into one.
// Flushed has its own (sketches/flushed/climb/dev/stamp.mjs); workers and fetched files are not covered.
import { readFileSync, writeFileSync, readdirSync, statSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join, posix } from 'node:path';
import { fileURLToPath } from 'node:url';
const SITE = fileURLToPath(new URL('..', import.meta.url)), print = (f) => createHash('sha1').update(readFileSync(f)).digest('hex').slice(0, 10);
const walk = (dir, rel, out = []) => { for (const n of readdirSync(dir).sort()) { const p = join(dir, n), r = posix.join(rel, n); if (statSync(p).isDirectory()) walk(p, r, out); else if (/\.js$/.test(n) && !/\.(next|tmp|old|bak)\./.test(n)) out.push(r); } return out; };
for (const folder of process.argv.slice(2)) {
  const root = join(SITE, folder), page = join(root, 'index.html'), files = walk(join(root, 'js'), 'js'), imports = {};
  for (const f of files) imports['./' + f] = './' + f + '?v=' + print(join(root, f));
  let html = readFileSync(page, 'utf8'); const before = html, block = `<!--stamp--><script type="importmap">${JSON.stringify({ imports })}</script><!--/stamp-->`;
  html = html.replace(/<script type="module" src="(?:\.\/)?js\/main\.js"><\/script>/, `<script type="module">import './js/main.js';</script>`);
  if (!/<script type="module">import '\.\/js\/main\.js';<\/script>/.test(html)) throw new Error(folder + "/index.html: no module entry for js/main.js found");
  if (/<!--stamp-->[\s\S]*?<!--\/stamp-->/.test(html)) html = html.replace(/<!--stamp-->[\s\S]*?<!--\/stamp-->/, () => block);
  else html = html.replace(/<script type="module">import '\.\/js\/main\.js';<\/script>/, (m) => block + '\n' + m);
  html = html.replace(/(<link rel="stylesheet" href=")(css\/[\w.-]+\.css)(?:\?v=\w+)?(")/g, (m, a, f, c) => a + f + '?v=' + print(join(root, f)) + c);
  if (html !== before) writeFileSync(page, html);
  console.log(`${folder}: ${html !== before ? 'stamped' : 'no change'}, ${files.length} modules`);
}
