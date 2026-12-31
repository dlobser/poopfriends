// What each ready-made card plays when it is opened: its occasion's sound, unless the joke wants another.
const BY = { birthday: 'birthday', thanks: 'fanfare', love: 'kiss', getwell: 'lullaby', congrats: 'cheer', sorry: 'sad', thinking: 'lullaby', baby: 'lullaby', home: 'fanfare', luck: 'fanfare', bye: 'sad', school: 'cheer', work: 'fanfare', parents: 'kiss', winter: 'jingle', spooky: 'spooky', spring: 'choir', newyear: 'party', invite: 'party', any: 'plop' };
const OWN = {
  'bday-wrong-end': 'drumroll', 'bday-came-out-fine': 'plop', 'bday-poo-ray': 'party', 'bday-held-it': 'drumroll', 'bday-belated': 'sad', 'bday-big-one': 'choir',
  'thanks-a-load': 'plop', 'thanks-honk': 'party', 'thanks-wiped-away': 'choir', 'thanks-good-egg': 'lullaby', 'thanks-teacher': 'cheer', 'congrats-huge': 'fanfare', 'congrats-in-you': 'plop', 'congrats-potty': 'fanfare', 'congrats-on-a-roll': 'drumroll',
  'love-quiet-poo': 'plop', 'love-or-beans': 'choir', 'love-hold-it': 'drumroll', 'love-flies-know': 'choir', 'getwell-going-through': 'plop', 'getwell-doctor': 'sad', 'getwell-broken': 'sad', 'getwell-comes-out': 'choir',
  'sorry-mess': 'plop', 'sorry-bit-of-a': 'drumroll', 'sorry-this-big': 'lullaby', 'sorry-flushed': 'plop', 'thinking-best-thinking': 'plop', 'thinking-lucky-pigeon': 'drumroll', 'thinking-warm-air': 'choir', 'thinking-not-the-same': 'sad',
  'baby-tiny-bottom': 'drumroll', 'baby-its-a': 'drumroll', 'home-pipes': 'choir', 'home-windows': 'plop', 'luck-lift-a-leg': 'drumroll', 'luck-deep-breath': 'choir', 'luck-spare-pants': 'cheer', 'bye-out-to-sea': 'plop', 'bye-hard-to-pass': 'drumroll',
  'school-sitting-down': 'fanfare', 'school-one-paper': 'choir', 'work-paid-breaks': 'cheer', 'work-retired': 'party', 'work-like-corn': 'choir', 'dad-throne': 'fanfare', 'dad-straight-face': 'drumroll', 'mum-four-thousand': 'choir', 'parents-made-me': 'sad',
  'winter-chimney': 'drumroll', 'spring-easter': 'plop', 'newyear-countdown': 'drumroll', 'invite-sleepover': 'lullaby', 'invite-drop-in': 'fanfare', 'invite-beans': 'fanfare', 'any-warning': 'drumroll', 'any-pull-trunk': 'fanfare', 'any-keep-going': 'cheer', 'any-come-closer': 'spooky',
};
export const soundFor = (id, occasion) => OWN[id] || BY[occasion] || 'fanfare';
export const SOUND_IDS = Object.keys(OWN);
