// Which level: every tool in here takes level=2 anywhere on its line (1 without it). What is left of the line is in ARGS.
import { levelNo } from '../js/shaft/levels.js';
const at = process.argv.findIndex((a) => /^level=/.test(a)); export const NO = at > 0 ? +process.argv[at].slice(6) : 1, LEVEL = levelNo(NO), ARGS = process.argv.slice(2).filter((a) => !/^level=/.test(a));
