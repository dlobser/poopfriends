// Reuse the site's muted Edge test harness and loopback server.
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { open, sleep } from '../../poopigeon/dev/browser.mjs';

export async function browser(test) {
  const port = 10000 + process.pid % 40000;
  const server = spawn(process.execPath, [fileURLToPath(new URL('../../poohorde/dev/serve.mjs',import.meta.url)), String(port)], {windowsHide:true});
  const base = 'http://127.0.0.1:' + port + '/pooperboy/';
  let b;
  try {
    b = await open({base});
    await sleep(150);
    await test(b, base);
    if (b.errors.length) throw Error(b.errors.join('\n'));
  } finally {
    server.kill();
    await b?.close();
  }
}
