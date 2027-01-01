// "Where do karaoke songs come from?": the sheet behind the round ? beside "Add songs". Closed by its button, Esc, or a tap outside it.
import { el, ICON } from './dom.js';

// One paragraph each. A later one may hold a link (<a href="..." target="_blank" rel="noopener">) and a button (<button type="button" class="pf-btn mint">): both are styled.
const SAYS = [
  'A karaoke song is two files with the same name: the music (<b>.mp3</b>) and the words (<b>.cdg</b>). Pooraoke also reads <b>.lrc</b> word files, and plays music with no words at all.',
  'Copy your own karaoke discs (CD+G) to the computer with a program that makes MP3+G files, or buy songs as MP3+G downloads from a karaoke shop.',
  'Keep them all in one folder; folders inside it are fine. Then press <b>Add songs</b> and choose that folder. Nothing is uploaded: the songs stay on your computer.',
  'The folder is read once and its list is kept. Use <b>Read the folder again</b> after adding songs, and <b>Save the list to a file</b> to carry it to another computer.',
  'Nothing to sing yet? The three Poop Friends originals are always there.',
  // the owner, 2026-12-31: "internet archive has a bunch of free and open source karaoke songs too"; "briefly explain how to install [ia-get] and
  // download because it works better - better yet - if you could set up a script they can click". No link to any one page of the Archive.
  'The <a href="https://archive.org/" target="_blank" rel="noopener">Internet Archive</a> also has karaoke songs that people have shared: search it for <b>karaoke</b>. Some are free to take and some are not, and each page says which. Take only what you are allowed to have.',
  'Every find there is a page with an address like <b>archive.org/details/its-name</b>. On Windows, this little helper fetches all the songs of one page, and unpacks them if they come in a .zip: <a class="pf-btn mint" href="tools/get-karaoke-songs.cmd" download>Get the song helper</a> Open it, paste the address of the page, and say where the songs should go. Windows may ask whether you trust a file from the internet; it is plain text, and Notepad shows all of it.',
];
// Folded away under the paragraphs: the same job with ia-get, as its own pages tell it (github.com/wimpysworld/ia-get, read 2026-12-31).
const MORE = `<details class="po-help-more"><summary>Quicker, and on a Mac too: ia-get</summary>
  <p><a href="https://github.com/wimpysworld/ia-get" target="_blank" rel="noopener">ia-get</a> is a free downloader made for the Internet Archive: several files at a time, it carries on after a break, and it checks every file. Once it is installed, the helper above uses it by itself.</p>
  <p><b>Windows</b>, with <a href="https://scoop.sh/" target="_blank" rel="noopener">Scoop</a>, in PowerShell:</p>
  <pre>scoop bucket add wimpysworld https://scoop.wimpys.world/wimpysworld/bucket.git
scoop install wimpysworld/ia-get</pre>
  <p><b>Mac</b>, with <a href="https://brew.sh/" target="_blank" rel="noopener">Homebrew</a>, in Terminal:</p>
  <pre>brew tap wimpysworld/tap https://brew.wimpys.world/tap.git
brew trust wimpysworld/tap
brew install --cask wimpysworld/tap/ia-get</pre>
  <p>Then, with the address of the page you found in place of the last part:</p>
  <pre>ia-get -o Karaoke https://archive.org/details/its-name</pre>
  <p>The songs land in a folder called Karaoke, where you ran it. Add <b>--list</b> to see what a page holds before taking it.</p>
</details>`;

export function createHelp() {
  const node = el(`<dialog class="po-help" aria-labelledby="po-help-t"><div class="pf-slab">
    <header><h2 id="po-help-t">Where do karaoke songs come from?</h2><button type="button" class="pf-btn icon paper" aria-label="Close">${ICON.close}</button></header>
    <div class="po-help-b" data-scrolls tabindex="-1" autofocus>${SAYS.map((s) => `<p>${s}</p>`).join('')}${MORE}</div></div></dialog>`);
  let down = null; const close = () => node.close();
  node.querySelector('header button').addEventListener('click', close);
  node.addEventListener('pointerdown', (e) => { down = e.target; });
  node.addEventListener('click', (e) => { if (e.target === node && down === node) close(); });      // the sheet fills the dialog, so this is the dark round it; a drag that began on the words does not count
  return { node, close, open() { if (!node.open) { node.showModal(); node.querySelector('.po-help-b').scrollTop = 0; } }, get isOpen() { return node.open; } };
}
