// node tools/stamp.mjs pooraoke && node pooraoke/dev/stamp-stage.mjs      RUN BOTH BEFORE A PUSH.
// tools/stamp.mjs writes the modules' fingerprints into index.html only. The stage window (stage.html) loads the same modules and talks to the
// control window, so it must get the same addresses: this copies index.html's import map and css fingerprints into stage.html.
import { readFileSync, writeFileSync } from 'node:fs';
const at = (n) => new URL('../' + n, import.meta.url), page = readFileSync(at('index.html'), 'utf8'); let stage = readFileSync(at('stage.html'), 'utf8'); const before = stage;
const block = /<!--stamp-->[\s\S]*?<!--\/stamp-->/.exec(page); if (!block) throw new Error('index.html has no stamp: run tools/stamp.mjs pooraoke first');
const entry = `<script type="module">import './js/display.js';</script>`; if (!stage.includes(entry)) throw new Error('stage.html: no module entry for js/display.js found');
stage = /<!--stamp-->[\s\S]*?<!--\/stamp-->/.test(stage) ? stage.replace(/<!--stamp-->[\s\S]*?<!--\/stamp-->/, () => block[0]) : stage.replace(entry, () => block[0] + '\n' + entry);
stage = stage.replace(/(<link rel="stylesheet" href=")(css\/[\w.-]+\.css)(?:\?v=\w+)?(")/g, (m, a, f, c) => { const v = new RegExp(f.replace(/[.\/]/g, '\\$&') + '\\?v=(\\w+)').exec(page); return a + f + (v ? '?v=' + v[1] : '') + c; });
if (stage !== before) writeFileSync(at('stage.html'), stage); console.log('stage.html: ' + (stage !== before ? 'stamped' : 'no change'));
