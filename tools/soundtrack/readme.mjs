// soundtrack/README.md, written from the measurements after every track.
import { existsSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
const time = (s) => { s = Math.round(s); const h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60; return `${h ? h + ':' + String(m).padStart(2, '0') : m}:${String(s % 60).padStart(2, '0')}`; };
/** "intro: a (C > CB > DCB)", ... -> one short line */
const short = (w) => w.join('; ').replace(/(^|; )through: [^;]*(; through: [^;]*)*/, '$1once through as in the game');
export function writeReadme(album, out, nameOf, data) {
  const rows = [], sizes = []; let sum = 0, done = 0; const failed = [];
  album.forEach((t, i) => { const d = data[`${t.game} - ${t.title}`], there = d && existsSync(join(out, nameOf(t, i + 1))); if (!there) { rows.push(`| ${i + 1} | ${t.game} | ${t.title} | not made yet | ${t.where} | | |`); return; } sum += d.seconds; done++;
    rows.push(`| ${i + 1} | ${t.game} | ${t.title} | ${time(d.seconds)} | ${t.where} | ${short(d.arrangement)} | ${d.once ? 'plays once' : 'loop'} |`);
    sizes.push(`| ${i + 1} | ${time(d.seconds)} | ${d.lufs} | ${d.truePeak} | ${d.limited || '-'} | ${d.first2} | ${d.middle} | ${d.last5} | ${d.hole} | ${d.sameShare == null ? '-' : Math.round(d.sameShare * 100) + ' %'} | ${d.fails.length ? d.fails.join('; ') : 'passed'} |`); if (d.fails.length) failed.push(`${i + 1} ${t.game}, ${t.title}: ${d.fails.join('; ')}`); });
  writeFileSync(join(out, 'README.md'), `# Poop Friends: The Soundtrack

${done} of ${album.length} tracks, ${time(sum)} in all. MP3, stereo, 44.1 kHz, variable bit rate (LAME -q:a 1), tagged. Nobody has listened to these before they were handed over: they were made and checked by measurement.

The tunes that go round and round in the games are arranged here as songs of about four minutes, from their own notes and their own instruments: nothing is faded out, no track is a copied loop. The letters in the table say who is playing: D drums, B bass, C chords and plucked accompaniment, K bells, L the tune; "D > DB > DBC" is one part after another coming in. A name such as "b" or "lift" is a phrase of the song file. "Home" is the ending written for this album: the key chord, a bell, the chord again, left to ring.

| No. | Game | Title | Length | Where it plays | How it was arranged | In the game |
| --- | --- | --- | --- | --- | --- | --- |
${rows.join('\n')}

## Used in more than one game

Angry Poop, Angry Poop 2 and Poochinko have the same songs as Poo Golf; Stall Wars has The Duel and the same two stings; Poop Quest has five songs of Skid Marks; the Drip Waltz and its two stings are in six games. They are here once.

## Not here

/music/ (Scraggle Band) is its own thing, and PooToones' demo songs are copies of its demo songs. Poopainter, clayCraft and the main page have no tune. The bowls, drains and farts are sound effects. Poofighter's \`assets/poofighter-theme.scraggle\` is the same theme for opening in Scraggle Band.

## Measurements

Every finished file was decoded again and measured. Loudness is integrated (EBU R128), aimed at -16 LUFS; the true peak must stay under -1 dB. "Limited" is by how many dB the highest peaks were held down (never more than 4). The level columns are RMS in dB: the first two seconds, the middle (median second), the last five seconds. "Longest gap" is the longest silence before the tail, in seconds. "Same again" is how much of what comes after the first time through is the same as the first time. More in measurements.json, with the time each phrase starts.

| No. | Length | LUFS | True peak | Limited | First 2 s | Middle | Last 5 s | Longest gap | Same again | Checks |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
${sizes.join('\n')}

${failed.length ? `Checks that did not pass:\n\n${failed.map((f) => '- ' + f).join('\n')}` : 'All checks passed on the tracks made so far.'}

## Making them again

The dev server must be running at http://127.0.0.1:8377/ (repository root), and ffmpeg at C:/_Main/batch/ffmpeg.exe (or set FFMPEG).

    node tools/soundtrack/build.mjs              everything
    node tools/soundtrack/build.mjs Flushed      one game
    node tools/soundtrack/build.mjs --only=3,7   single tracks
    node tools/soundtrack/build.mjs --missing    only what is not there

tools/soundtrack/album.mjs is the list (order, titles, keys, which part starts, which phrase ends); scraggle.mjs arranges the .scraggle songs, tunes.mjs the small games' tunes, fighter.mjs and belt.mjs the two fighting games' own bands; encode.mjs sets the level and measures.
`);
}
