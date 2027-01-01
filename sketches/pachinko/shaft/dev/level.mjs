// Which level: every tool in here takes level=1..5 anywhere on its line (1 without it), or lab=<name> for a try-out table (js/shaft/lab/<name>.js). What is left of the line is in ARGS.
import { levelNo } from '../js/shaft/levels.js';
const opt = (k) => (process.argv.find((a) => a.startsWith(k + '=')) || '').slice(k.length + 1), LAB = opt('lab').replace(/[^a-z0-9-]/gi, '');
export const NO = +opt('level') || 1, LEVEL = LAB ? (await import(`../js/shaft/lab/${LAB}.js`)).default : levelNo(NO), ARGS = process.argv.slice(2).filter((a) => !/^(level|lab|pace)=/.test(a));
/** for pictures and links in the page */
export const QUERY = LAB ? `&lab=${LAB}` : `&level=${NO}`, NAME = LAB ? 'lab-' + LAB : 'l' + NO;
/** pace=0.8 anywhere on the line: the pace of rounds 5 to 7, for comparing with old numbers. Without it 1, which is what the settings call 100% since round 8. */
export const PACE = +opt('pace') || 1;
