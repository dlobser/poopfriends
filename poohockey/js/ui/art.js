// The menus' own drawings: a plunger from above in a friend's colour and the cake. Plain SVG, all still.
import { ANIMALS, PLAYER_COLORS } from '../core/catalog.js';
import { rgb } from './dom.js';
export const friendName = (id) => (ANIMALS[id] ? ANIMALS[id].name : 'Someone');
const colour = (id) => (ANIMALS[id] || ANIMALS.rabbit).poo.color;
/** the same lift the game gives it on the table (js/stage), so that menu and table agree */
export const rubber = (id) => { const c = colour(id), k = Math.max(1, 172 / Math.max(...c)); return c.map((v) => Math.min(255, v * k)); };
/** the insides of a plunger round 0, 0, 60 across its half */
export const plunger = (id, p) => { const c = rubber(id); return `<ellipse cx="7" cy="12" rx="62" ry="60" fill="#1c0b20" opacity=".35"/><circle r="60" fill="${rgb(PLAYER_COLORS[p], 0.8)}"/><circle r="56" cx="-1" cy="-2" fill="${rgb(PLAYER_COLORS[p], 1.12)}"/><circle r="51" fill="${rgb(c, 0.62)}"/><circle r="48" cx="-1.500" cy="-2" fill="${rgb(c)}"/><circle r="37" fill="none" stroke="${rgb(c, 0.72)}" stroke-width="4"/><circle r="27" cx="2" cy="3" fill="${rgb(c, 0.6)}"/><circle r="25" fill="${rgb(c, 1.12)}"/><path d="M-41-14A44 44 0 0 1-16-40" stroke="#fff6e0" stroke-width="7" stroke-linecap="round" fill="none" opacity=".6"/><circle r="16" cx="2" cy="4" fill="#5b3018" opacity=".5"/><circle r="15.500" cx="-2" cy="-3" fill="#d69c5c"/><circle r="9" cx="-2" cy="-3" fill="none" stroke="#a86c3a" stroke-width="2"/><circle r="4" cx="-2" cy="-3" fill="none" stroke="#a86c3a" stroke-width="2"/>`; };
export const plungerSVG = (id, p) => `<svg viewBox="-72 -72 150 154" aria-hidden="true">${plunger(id, p)}</svg>`;
/** the cake, 35 across its half */
export const cake = (c = [255, 236, 130]) => `<circle cx="4" cy="7" r="36" fill="#1c0b20" opacity=".35"/><circle r="35" fill="${rgb(c, 0.8)}"/><circle r="33" cx="-1.500" cy="-2" fill="${rgb(c)}"/><circle r="24" fill="none" stroke="${rgb(c, 0.82)}" stroke-width="4"/>${[0, 1, 2, 3, 4, 5].map((i) => `<circle cx="${(Math.cos(i * 1.047) * 14).toFixed(1)}" cy="${(Math.sin(i * 1.047) * 14).toFixed(1)}" r="4" fill="${rgb(c, 0.55)}"/>`).join('')}<circle r="5" fill="${rgb(c, 0.55)}"/><path d="M-25-9A27 27 0 0 1-9-25" stroke="#fff" stroke-width="5" stroke-linecap="round" fill="none" opacity=".85"/>`;
/** puts a plunger in host; cheap to call again with the same one */
export function setPic(host, id, p) { const k = id + p; if (host._pic === k) return; host._pic = k; host.innerHTML = plungerSVG(id, p); }
