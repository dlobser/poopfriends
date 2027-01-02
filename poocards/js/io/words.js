// What the short form of a card in a link writes as a number: names from the catalog, and colours. FROZEN: links that are already out in the world
// count on the order, so only ever add at the end. A name that is not here still travels, written out.
export const NAMES = (
  'rabbit|wombat|penguin|goose|cow|hippo|bird|elephant|kengo|idle|wave|point|shrug|nod|bow|flex|hold|talk|shout|whisper|thinking|ponder|cheer|laugh|love|hug|jump|hop|spin|dance1|dance' +
  '2|dance3|dance4|dance5|tickle|cry|gasp|wince|angry|tremble|hide|hurt|shake|faint|down|slip|sleep|walk|run|sneak|waddle|fall|land|rise|getup|push|throw|kick|hit|shove|take|squat|str' +
  'ain|fart|relief|sniff|sit|eat|happy|sad|scared|smug|gross|manic|pile.0|pile.1|pile.2|pile.huge|pellet|cube|splat.0|splat.1|splat.2|splat.3|drop.0|drop.1|whiff|steam|puff.0|puff.1|p' +
  'uff.2|prop.toilet|prop.plunger|prop.roll|prop.chili|prop.donut|prop.beans|prop.cake|prop.duck|prop.bucket|prop.box|prop.flower|prop.fly|heart|star|spark.0|spark.1|tear|sweat|zzz|no' +
  'te|shock|ha|cut.balloon|cut.balloons|cut.bunting|cut.streamer|cut.gift|cut.hat|cut.candle|cut.crown|cut.heart|cut.star|cut.burst|cut.ribbon|cut.frame|cut.arrow|cut.confetti|cut.fli' +
  'es|cut.stink|cut.sun|cut.cloud|cut.moon|cut.flower|cut.leaf|cut.snow|cut.tree|cut.egg|cut.pumpkin|cut.ghost|cut.cap|cut.medal|cut.banner|cut.speech|cut.thought|none|color|fade|burs' +
  't|stripes|slant|dots|tiles|checks|confetti|hearts|stars|poops|roll|sky|hill|room|spot|border|paper|rainbow|snow|clay|scene.bathroom|scene.kitchen|scene.garden|scene.sewer|scene.tok' +
  'yo|scene.forest|scene.cave|scene.space|scene.stage|Fredoka|Baloo 2|Grandstander|Sniglet|Chewy|Luckiest Guy|Lilita One|Titan One|Bubblegum Sans|Henny Penny|Mouse Memoirs|Patrick Han' +
  'd|Schoolbell|Gaegu|Kalam|Caveat|Short Stack|Amatic SC|Andika|Atkinson Hyperlegible|Lexend|Nunito|Quicksand|Comic Neue|Mali|Literata|Lora|EB Garamond|Merriweather|Playfair Display|s' +
  'ay|think|plate|ribbon|strip|half-letter|half-letter-top|quarter-letter|a7|a7-top|a6|a2|square|a5|a5-top|a6-iso|dl|post-4x6|post-5x7|post-a6|custom|fanfare|birthday|plop|choir|party' +
  '|kiss|spooky|jingle|lullaby|drumroll|left|right' +
  // 2027-01-01: the poops of js/art/poops.js and their faces
  '|poo.classic|poo.tiny|poo.giant|poo.duo|poo.log|poo.nuggets|poo.corn|poo.sparkly|poo.gold|poo.rainbow|poo.melting|poo.dry|poo.flies|poo.splat|poo.wiggler|poo.heart|poo.nappy|poo.party|poo.royal|poo.iced|poo.cone|poo.gift|poo.wrapped|poo.poorly|poo.clever|poo.blooming|poo.woolly|poo.witchy|sleepy|cheeky|sick'
).split('|');
export const COLOURS = '#432536#f6ebd6#ffffff#f0307f#e07a93#f3b3bc#d93a32#e27b3a#f8bc34#a9c64c#6cc08c#5d9c52#1e9196#3d9dc8#7cc4e8#73397a#bc97cc#2b1e4a#6b3b26#96603c#c98f5c#dcc6a2#75808c#000000#683e22#4a2a16#8a5630#688434#e27896#ece8dc#1b1b1b'.match(/#[0-9a-f]{6}/g);
