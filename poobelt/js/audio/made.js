// The two kinds of recording that are asked for by name and kept one of each: the band's notes ('kit/<note>') and the battle cries ('cry/<word>/<part>/<animal>/<key>/<tired>').
import { KIT } from './kit.js';
import { cry } from './cries.js';
export function make(key, r) { const [kind, name, part, who, up, tired] = key.split('/'); return kind === 'kit' ? KIT[name](r) : cry(r, name, +part, +who, +up, +tired); }
