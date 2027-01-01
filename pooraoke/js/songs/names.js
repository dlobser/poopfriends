// File names -> songs: who sings what, and which words belong to which sound (CONTRACT.md, section 7). Pure, no DOM.
//   readName('SF123-04 - Artist - Title.mp3') -> { title, artist }      pair([{ name, dir }]) -> [{ sound, words, kind }]
//   readTags(lrcText) -> { title, artist }                              plain(text): for searching (no accents, no capitals)

const SOUND = ['mp3', 'm4a', 'ogg', 'oga', 'opus', 'flac', 'wav', 'aac', 'webm'];      // of two sounds with one name, the earlier kind is taken
export const TYPES = { mp3: 'audio/mpeg', m4a: 'audio/mp4', aac: 'audio/aac', ogg: 'audio/ogg', oga: 'audio/ogg', opus: 'audio/ogg', wav: 'audio/wav', flac: 'audio/flac', webm: 'audio/webm' };
export const split = (name) => { const i = name.lastIndexOf('.'); return i > 0 ? [name.slice(0, i), name.slice(i + 1).toLowerCase()] : [name, '']; };
export const isSound = (name) => SOUND.includes(split(name)[1]) && !name.startsWith('._');
export const matters = (name) => isSound(name) || /\.(lrc|cdg)$/i.test(name) && !name.startsWith('._');
export const plain = (s) => String(s || '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/['’`]/g, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();

const NOISE = /\b(karaoke|kareoke|instrumental|backing track|sing[- ]?along|with lyrics|lyrics?|lyric video|official (music |lyric )?(video|audio)|no lead vocals?|vocals? removed|minus one|cd\+?g|mp3\+?g|hd|hq|4k)\b/i;
const CODE = /^(?=.*\d)([A-Z]{1,8}[ -]?\d{1,6}([ -]\d{1,3})?|\d{1,2}-\d{1,3}|\d{1,3}|0\d{3,4}|\d{3,6}[A-Z]{0,2}-\d{1,3})$/i;

/** aName_ThatIsWrittenLikeThis -> a Name That Is Written Like This */
function apart(s) {
  s = s.replace(/_/g, ' ').trim();
  if (/\s/.test(s) || !/[\p{Ll}\p{N}!?.,)]\p{Lu}|\p{Lu}\p{Lu}\p{Ll}|\p{L}\(|\)\p{L}|\p{Ll}\p{N}/u.test(s)) return s;
  return s
    .replace(/(?<!Mc)(?<=\p{Ll}['’]?)(?=\p{Lu})/gu, ' ')
    .replace(/(\p{Lu})(?=\p{Lu}\p{Ll})(?!\p{Lu}s(?!\p{Ll}))/gu, '$1 ')
    .replace(/(\p{Ll})(\p{N})/gu, '$1 $2').replace(/(\p{N})(\p{Lu}\p{Ll})/gu, '$1 $2')
    .replace(/([!?.,;)\]])([\p{L}\p{N}(])/gu, '$1 $2').replace(/([\p{L}\p{N}])([([])/gu, '$1 $2').replace(/&/g, ' & ')
    .replace(/\s+/g, ' ').trim();
}
const tidy = (s) => s.replace(/\s+/g, ' ').replace(/^[\s\-–,.]+(?=\S)|[\s\-–,]+$/g, '').trim();

export function readName(file) {
  const base = split(file)[1] && /^(mp3|m4a|ogg|oga|opus|flac|wav|aac|webm|lrc|cdg)$/.test(split(file)[1]) ? split(file)[0] : file, asIs = { title: base.trim() || file, artist: '' };
  let s = base.normalize('NFC').replace(/[–—]/g, '-'), style = '';
  s = s.replace(/(\p{L})_(s|t|m|re|ve|ll|d)(?=\p{Lu}|[)\]\s_-]|$)/gu, "$1'$2");                                              // Let_sGo, I_mHere: an apostrophe the disk would not take
  s = s.replace(/[([{]([^)\]}]*)[)\]}]/g, (m, t) => { const of = /(?:in the style of|made famous by|originally (?:performed )?by)\s+(.+)/i.exec(t.replace(/_/g, ' ')); if (of) { style = tidy(of[1].replace(/\bkaraoke.*$/i, '')); return ' '; } return NOISE.test(t.replace(/_/g, ' ')) ? ' ' : m; });
  s = s.replace(/\s+/g, ' ').trim();
  if (!/\s/.test(s) && /_-_/.test(s)) s = s.replace(/_-_/g, ' - ').replace(/_/g, ' ');                                          // spaces that were turned into underscores
  let parts, titleFirst = false;
  if (/ - |\s-|-\s/.test(s)) parts = s.split(/\s+-+\s*|\s*-+\s+/);
  else {
    const m = /^(\d{2,6}|[A-Z]{2,8}\d{2,6}(?:-\d{1,3})?)_(.+)$/i.exec(s), rest = m ? m[2] : s;
    if (rest.includes('_') && (m || !/\s/.test(rest.replace(/_[^_]*$/, '')))) {                                                        // 0001_TitleInCamelCase_Artist
      const bits = rest.split('_').filter(Boolean); titleFirst = true; parts = bits.length === 2 || (m && bits.length < 4) ? [bits.slice(0, -1).join(' '), bits[bits.length - 1]] : [bits.join(' ')];
    } else if (m && /^[^\s-]+-[^\s-]+$/.test(rest)) { parts = rest.split('-'); titleFirst = true; }                               // 0001_Title-Artist
    else parts = [rest];
  }
  parts = parts.map(tidy).filter((p) => p && !/^[-_.\s]*$/.test(p));
  while (parts.length > 1 && CODE.test(parts[0])) parts.shift();                                                                // disc codes and track numbers
  if (parts.length > 2 && CODE.test(parts[parts.length - 1])) parts.pop();
  const kept = parts.filter((p) => !(NOISE.test(p) && tidy(p.replace(new RegExp(NOISE, 'gi'), '').replace(/\b(version|video|zoom|sunfly|sound choice|party tyme|z|sf|the|audio|track)\b/gi, '')) === '')); if (kept.length) parts = kept;
  if (parts.length) parts[0] = parts[0].replace(/^(?:0\d{1,3}|\d{1,3}(?=[.)]))[.)]?\s+(?=\S)|^[A-Z]{2,8}\d{2,6}-\d{1,3}\s+(?=\S)|^\d{1,2}-\d{2}\s+(?=\S)/, '');         // "01 Name", "1. Name", "SC1234-05 Name"
  parts = parts.map((p) => tidy(apart(p).replace(/\s+(karaoke( version)?|instrumental)$/i, ''))).filter(Boolean);
  if (!parts.length) return asIs;
  if (parts.length === 1) return { title: parts[0], artist: style };
  if (style) return { title: parts.filter((p) => plain(p) !== plain(style)).join(' - ') || parts[0], artist: style };
  return titleFirst ? { title: parts[0], artist: parts[1] } : { title: parts.slice(1).join(' - '), artist: parts[0] };
}

export function readTags(text) {
  const get = (k) => { const m = new RegExp(`^\\s*\\[${k}:([^\\]\\r\\n]*)\\]`, 'im').exec(text); const v = m ? tidy(m[1].replace(/[([][^)\]]*karaoke[^)\]]*[)\]]?/gi, '')) : ''; return /^(unknown( artist)?|untitled|none|n\/a|artist|title|\?+)$/i.test(v) ? '' : v; };
  return { title: get('ti'), artist: get('ar') };
}

/** files of one group -> songs. A lyric file goes with the sound of the same name, first in its own folder, else anywhere */
export function pair(files) {
  const words = { cdg: [new Map(), new Map()], lrc: [new Map(), new Map()] }, sounds = new Map(), out = [];
  for (const f of files) {
    const [b, ext] = split(f.name), base = b.normalize('NFC').toLowerCase(), here = (f.dir || '') + '/' + base; if (f.name.startsWith('._')) continue;
    if (ext === 'cdg' || ext === 'lrc') { if (ext === 'lrc' && /\.prompts?$/.test(base)) continue; const [near, any] = words[ext]; near.set(here, f); if (!any.has(base)) any.set(base, f); }
    else if (SOUND.includes(ext)) { const old = sounds.get(here); if (!old || SOUND.indexOf(ext) < SOUND.indexOf(split(old.sound.name)[1])) sounds.set(here, { sound: f, base }); }
  }
  for (const [here, { sound, base }] of sounds) {
    const at = (k) => words[k][0].get(here) || words[k][1].get(base), cdg = at('cdg'), lrc = at('lrc');
    out.push({ sound, words: cdg || lrc || null, kind: cdg ? 'cdg' : lrc ? 'lrc' : 'none' });
  }
  return out;
}
