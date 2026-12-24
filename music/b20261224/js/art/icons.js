// Icons: 48×48, full-colour sticker style, readable at 28px, no words anywhere.
// These are inlined into the page, so they use no filters: the wobble is drawn into the paths.

import { INK, PAPER, VIO, PUR, MID, LIL, PINK, YEL, MINT, SKY, TAN, W, p, ln, e, dot, g, starPath } from './kit.js';

// a thick coloured line with an ink edge
const fat = (d, c, w = 4.4) => ln(d, w + 4.8) + ln(d, w, c);

const shackleShut = ln('M15 23 L15 15 Q15 6 24 6 Q33 6 33 15 L33 23', 6.4) + ln('M15 23 L15 15 Q15 6 24 6 Q33 6 33 15 L33 23', 2.2, LIL);
const shackleOpen = ln('M15 23 L15 12 Q15 3 24 3 Q32 3 33 10', 6.4) + ln('M15 23 L15 12 Q15 3 24 3 Q32 3 33 10', 2.2, LIL);
const lockBody = (c) => p('M9 22 Q24 19 39 22 Q41 32 39 42 Q24 45 9 42 Q7 32 9 22Z', c, 3.5) + dot(24, 30, 3.5) + ln('M24 31 L24 37', 3.5) + ln('M33 26 l-2 5 M36.5 27 l-2.5 7', 1.3);
// small padlock badge for the four group locks
const badge = g('translate(20.4 20.6) scale(.56)', `<path d="M9 22 Q24 19 39 22 Q41 32 39 42 Q24 45 9 42 Q7 32 9 22Z" fill="${PAPER}" stroke="${PAPER}" stroke-width="9"/>` +
  ln('M15 23 L15 15 Q15 6 24 6 Q33 6 33 15 L33 23', 6.6) + p('M9 22 Q24 19 39 22 Q41 32 39 42 Q24 45 9 42 Q7 32 9 22Z', YEL, 4.6) + dot(24, 30, 4) + ln('M24 31 L24 37', 4));
const clapper = p('M7 20 L41 20 L40 41 L8 41Z', PAPER, 3.5) + p('M5 12 L40 5 L41.5 12.5 L6.5 19.5Z', PAPER, 3.2) +
  p('M11 11 L17.5 9.7 L15 17.6 L8.5 19Z', INK, 1) + p('M23 8.6 L29.5 7.2 L27 15.2 L20.5 16.6Z', INK, 1) + p('M35 6.2 L40 5 L41.5 12.5 L32.5 14.2Z', INK, 1);
const noteBig = (x, y, c = INK) => g(`translate(${x} ${y})`, `<ellipse cx="0" cy="0" rx="5.4" ry="4.2" fill="${c}" stroke="${INK}" stroke-width="2.4" transform="rotate(-20)"/>` + ln('M4.6 -1.4 L4.6 -19', 3.2) + p('M4.6 -19 Q13 -17 13 -9 Q10 -13 4.6 -13Z', c, 2.2));
const flagPole = ln('M10 5 L11 44', 4.8) + e(10, 5, 2.6, 2.6, YEL, 2);

// shared by the demo and file icons
const gift = p('M9 24 L39 24 L37.5 43 Q24 45.5 10.5 43Z', PINK, 3.2) + p('M21 24 L27 24 L26.6 44.4 L21.4 44.4Z', YEL, 2) +
  p('M5.5 15.5 Q24 13 42.5 15.5 L43 24 Q24 25.5 5 24Z', TAN, 3.2) + p('M21 14.4 L27 14.4 L27 24.7 L21 24.7Z', YEL, 2) +
  p('M24 14 Q16 1 9.5 6 Q7 12 24 14Z', YEL, 2.6) + p('M24 14 Q32 1 38.5 6 Q41 12 24 14Z', YEL, 2.6) + e(24, 13.4, 3.2, 2.8, YEL, 2.2) +
  `<ellipse cx="14.4" cy="38" rx="3" ry="2.3" fill="${INK}" transform="rotate(-18 14.4 38)"/>` + ln('M17 37.2 L17 29.6', 2) + ln('M32 29 l-1.4 9 M35 30 l-1.2 7', 1.3);
const link = (cx, cy, c) => `<ellipse cx="${cx}" cy="${cy}" rx="10.5" ry="7.5" fill="none" stroke="${INK}" stroke-width="8.4" transform="rotate(-24 ${cx} ${cy})"/>` +
  `<ellipse cx="${cx}" cy="${cy}" rx="10.5" ry="7.5" fill="none" stroke="${c}" stroke-width="3.6" transform="rotate(-24 ${cx} ${cy})"/>`;
// the phone (or tablet) a band lives on, with a note on its screen
const phone = p('M4 9 Q4 5 8 5 L21 4.6 Q25.4 5 25.4 9 L25 40 Q25 44 21 44 L8 44.4 Q4 44 4 40Z', VIO, 3.2) + p('M7.6 10.4 L21.8 10.4 L21.6 36 L7.8 36Z', PAPER, 2) + dot(14.8, 40, 1.8, PAPER) +
  `<ellipse cx="11.6" cy="29.4" rx="2.8" ry="2.2" fill="${PINK}" stroke="${INK}" stroke-width="1.3" transform="rotate(-18 11.6 29.4)"/>` + ln('M14 28.8 L14 17.4 L18.6 19', 2.2);
// the jar the band lives in, with its lid off so things can go out and come in
const jarOpen = p('M11 21 Q5 25 5.5 32 Q5.5 43 12 45 L27 45 Q33.5 43 33.5 32 Q34 25 28 21Z', PAPER, 3) + ln('M9 21 L30 21', 5) + ln('M9 21 L30 21', 1.7, LIL) +
  `<ellipse cx="14.5" cy="38.5" rx="3.8" ry="3" fill="${PUR}" stroke="${INK}" stroke-width="1.5" transform="rotate(-18 14.5 38.5)"/>` + ln('M17.8 37.6 L17.8 28.6 L24.4 30.6', 2.6) + ln('M9.6 28 q-1.6 5 0 9', 1.4);
const arrowOut = fat('M22 25 Q27 14 36 10', MINT, 4) + p('M45.5 2.5 L32.5 5.5 L40.5 15.5Z', MINT, 3);
const arrowIn = fat('M44.5 3 Q40 9.5 32 13.2', SKY, 4) + p('M21.5 21.5 L36 19.3 L27 7.8Z', SKY, 3);

const IC = {
  play: p('M15 8 Q13 24 15 40 Q31 33 41 24 Q30 14 15 8Z', PINK, 4) + ln('M20 17 q-1 7 0 13', 1.6),
  stop: p('M11 12 Q24 9 37 12 Q39 24 37 37 Q24 39 11 36 Q9 24 11 12Z', PINK, 4) + ln('M27 27 l-2 6 M30.5 26 l-2 8 M34 27 l-1.5 5', 1.4),
  mic: p('M17 9 Q24 2 31 9 L31 23 Q24 31 17 23Z', PINK, 3.5) + ln('M20.5 11.5 h7 M20 16.5 h8 M20.5 21.5 h7', 1.8, PAPER) +
    ln('M10 21 Q11 36 24 36 Q37 36 38 21', 3.6) + ln('M24 36 L24 43', 3.6) + fat('M15 44 L33 44', YEL, 2),
  // my animals: a dopey cat with a microphone and a camera (make your own animal)
  myAnimals: p('M10 14 L6 3 Q14 3 18.5 7.5 Q24 6 29.5 7.5 Q34 3 42 3 L38 14 Q42 25 35 31 Q24 37 13 31 Q6 25 10 14Z', YEL, 3.2) +
    e(18, 17, 3.4, 3.4, W, 2) + e(30.5, 16.4, 2.9, 2.9, W, 2) + dot(18.6, 18, 1.4) + dot(30.2, 17.4, 1.2) + ln('M20 23.6 Q24.5 27.4 29 23.4', 2) + p('M23 25.6 Q23 30 25.4 29.8 Q27.4 29.4 26.6 25.2Z', PINK, 1.4) +
    g('translate(-3.4 22.6) scale(.54)', p('M17 9 Q24 2 31 9 L31 23 Q24 31 17 23Z', PINK, 5) + ln('M10 21 Q11 36 24 36 Q37 36 38 21', 5) + ln('M24 36 L24 44 M15 45 L33 45', 5.4)) +
    g('translate(23.6 21.6) scale(.54)', p('M5 16 L15 16 L18 9 L30 9 L33 16 L43 16 Q44 28 43 39 L5 39 Q4 27 5 16Z', PAPER, 5) + e(24, 27, 8.4, 8.4, SKY, 5)),
  camera: p('M5 16 L15 16 L18 9 L30 9 L33 16 L43 16 Q44 28 43 39 L5 39 Q4 27 5 16Z', PAPER, 3.5) + e(24, 27, 8.4, 8.4, SKY, 3.5) + dot(21.5, 24.5, 2.2, W) +
    e(38, 21, 2, 2, PINK, 1.4) + ln('M9 34 l3 -5 M13 35 l2 -4', 1.3),
  movie: clapper + p('M20 25 L20 36 L31 30.5Z', PINK, 2.6),
  movieExit: g('translate(-1 -1) scale(.8)', clapper + p('M20 25 L20 36 L31 30.5Z', PINK, 2.6)) +
    e(35, 35, 10.5, 10.5, PINK, 3.4) + ln('M30.4 30.4 L39.6 39.6 M39.6 30.4 L30.4 39.6', 3.6, PAPER),
  lock: shackleShut + lockBody(YEL),
  unlock: shackleOpen + lockBody(YEL) + ln('M37 4 l3 -3 M40 9 l4 -1 M38 14 l4 2', 1.8),
  lockSong: `<ellipse cx="9" cy="27" rx="5.6" ry="4.4" fill="${PINK}" stroke="${INK}" stroke-width="2.6" transform="rotate(-18 9 27)"/><ellipse cx="25" cy="22" rx="5.6" ry="4.4" fill="${PINK}" stroke="${INK}" stroke-width="2.6" transform="rotate(-18 25 22)"/>` +
    ln('M13.6 26 L13.6 7 L29.6 3 L29.6 21', 3.4) + ln('M13.6 11.5 L29.6 7.5', 3.4) + badge,
  lockSound: fat('M3 9 q4 -7 8 0 t8 0 t8 0 t8 0', SKY, 3.4) + fat('M3 20 q4 -7 8 0 t8 0 t8 0', SKY, 3.4) + fat('M3 31 q4 -7 8 0 t8 0', SKY, 3.4) + badge,
  lockGrid: p('M3 4 Q9 3 15 4 L15.5 15 Q9 16 3.5 15Z', PINK, 2.8) + p('M19 4 Q25 3 31 4 L31.5 15 Q25 16 19.5 15Z', YEL, 2.8) +
    p('M3 19 Q9 18 15 19 L15.5 30 Q9 31 3.5 30Z', MINT, 2.8) + p('M19 19 Q25 18 31 19 L31.5 30 Q25 31 19.5 30Z', SKY, 2.8) + badge,
  plus: fat('M24 9 L24 39 M9 24 L39 24', MINT, 5),
  minus: fat('M9 24 L39 24', PINK, 5),
  trash: p('M12 16 L36 16 L33 43 Q24 45 15 43Z', LIL, 3.2) + ln('M19.5 22 L20.5 38 M24 22 L24 39 M28.5 22 L27.5 38', 2) +
    p('M8 11 Q24 8.5 40 11 L40 16 L8 16Z', PINK, 3) + ln('M19 10 Q19 5 24 5 Q29 5 29 10', 3),
  undo: fat('M37 38 Q46 19 30 14 Q22 12 15 17', YEL, 4.6) + p('M19 6 L5 18 L21 26Z', YEL, 3),
  check: fat('M9 25 L20 37 L40 11', MINT, 5),
  cross: fat('M11 11 L37 37 M37 11 L11 37', PINK, 5),
  ear: p('M20 31 Q11 10 27 6 Q43 6 41 22 Q40 30 33 34 Q31 44 23 42 Q19 38 20 31Z', PINK, 3.2) + ln('M26 27 Q21 14 30 13 Q36 15 33 23 Q31 27 28 31', 2.4) +
    ln('M12 16 q-4 7 0 14 M6 11 q-7 12 0 24', 2.6),
  turtle: ln('M15 31 l-2 8 M33 31 l2 8', 4.4) + ln('M9 30 l-5 2', 3) + p('M38 27 Q46 20 47 27 Q46 32 39 32Z', YEL, 2.6) + dot(43.8, 25.4, 1.2) + ln('M42 29.4 q2 1.4 3.6 -0.4', 1) +
    p('M9 31 Q11 14 25 14 Q38 15 40 31Z', MINT, 3) + ln('M17 30 L21 18 M26 30 L26 15 M34 30 L31 18 M13 24 q12 -5 24 0', 1.6),
  rabbit: ln('M2 20 h8 M0 27 h6 M3 39 h7', 2.2) + ln('M16 40 l-5 4 M30 40 l6 3', 3.6) + e(22, 32, 13, 9, PAPER, 3) + e(9, 29, 4, 4, PINK, 2.4) +
    p('M33 19 Q28 4 34 4 Q38 8 37 18Z', PAPER, 2.6) + p('M38 18 Q40 5 45 7 Q46 12 41 20Z', PAPER, 2.6) + ln('M34 8 q1 5 1 8', 1.4, PINK) +
    e(37, 24, 7.5, 6.5, PAPER, 3) + dot(39, 23, 1.5) + dot(44, 25, 1.3, PINK) + ln('M39.5 27 q2 1.6 4 0', 1),
  echo: p('M3 42 L15 16 L22 28 L30 11 L45 42Z', LIL, 3) + p('M15 16 L11.4 24 L14.6 22.4 L17 25.6 L19.6 23.6Z', PAPER, 1.6) + p('M30 11 L26 20 L29.4 18.4 L32 22 L35 19Z', PAPER, 1.6) +
    ln('M34 30 l-2 8 M38 31 l-2 8', 1.3) + ln('M37 8 q5 4 2 10 M42 4 q8 8 3 17', 2.6),
  reverb: p('M4 43 Q3 7 24 7 Q45 7 44 43Z', PUR, 3.4) + p('M14 43 Q14 21 24 21 Q34 21 34 43Z', VIO, 2.6) + e(20.5, 32, 3, 3.2, YEL, 1.2) + e(28.5, 31, 2.4, 2.6, YEL, 1.2) + dot(21, 32.4, 1.2) + dot(28.4, 31.4, 1) +
    ln('M10 17 l3 4 M37 15 l-2 5 M24 10 v4', 1.6),
  crunch: p('M27 3 L9 27 L21 27 L17 45 L39 19 L26 19Z', YEL, 3.2) + ln('M38 6 l4 -3 M41 12 l5 0 M7 38 l-4 2 M5 12 l-3 -3', 1.8),
  underwater: p('M5 28 C11 16 27 16 34 26 L43 18 L42 38 L34 30 C27 40 11 40 5 28Z', SKY, 3.4) + e(14, 26, 3.2, 3.2, PAPER, 2) + dot(14.5, 26, 1.2) + ln('M22 23 q3 5 0 10 M8 31 q2 1.6 4 0', 1.4) +
    e(9, 10, 3.4, 3.4, PAPER, 2) + e(18, 5, 2.2, 2.2, PAPER, 1.8) + e(26, 9, 1.6, 1.6, PAPER, 1.6),
  wobble: p('M6 37 Q24 34 42 37 L41 42 Q24 44 7 42Z', PAPER, 2.8) + p('M10 37 Q10 13 22 11 Q24 6 27 11 Q39 14 38 37 Q24 35 10 37Z', PINK, 3.2) +
    ln('M17 19 q-3 6 -2 12 M23 16 q-1 3 -1 6', 1.4, PAPER) + ln('M4 14 q-3 5 0 10 q3 5 0 10 M44 13 q3 5 0 10 q-3 5 0 10', 2.4),
  pitchUp: noteBig(11, 37) + p('M34 4 L46 19 L39 19 L39 41 L29 41 L29 19 L22 19Z', MINT, 3.2),
  pitchDown: noteBig(11, 27) + p('M34 44 L46 29 L39 29 L39 7 L29 7 L29 29 L22 29Z', TAN, 3.2),
  volume: p('M5 18 L14 18 L25 8 L26 40 L14 30 L5 30Z', PAPER, 3.2) + ln('M14 19 v10', 1.4) + ln('M32 17 q5 7 0 14 M37 11 q10 13 0 26', 3.2),
  split: p('M20 9 Q5 12 5 25 Q5 38 20 41Z', PAPER, 3) + p('M28 9 Q43 12 43 25 Q43 38 28 41Z', PAPER, 3) + ln('M24 3 l-2 6 l4 5 l-4 6 l4 6 l-4 6 l4 6 l-2 6', 2) + e(13, 25, 3.6, 3.6, PINK, 1.6) + e(35, 25, 3.6, 3.6, SKY, 1.6),
  addBar: p('M4 12 Q16 9 27 11 L28 39 Q15 41 5 39Z', PINK, 3) + e(11, 19, 3.4, 3.4, PAPER, 1.6) + e(21, 19, 3.4, 3.4, PAPER, 1.6) + e(11, 31, 3.4, 3.4, PAPER, 1.6) + e(21, 31, 3.4, 3.4, PAPER, 1.6) +
    fat('M39 16 L39 34 M30.5 25 L47 25', YEL, 3),
  zoom: fat('M30 30 L42 42', TAN, 4.4) + e(20, 20, 14, 14, SKY, 3.6) + ln('M13 16 q3 -5 8 -5', 2, W) + ln('M14 21 h12 M20 15 v12', 3.2),
  save: p('M12 14 Q5 19 6 29 Q6 43 14 45 L34 45 Q42 43 42 29 Q43 19 36 14Z', PAPER, 3) + p('M12 5 L36 5 L36 14 L12 14Z', PINK, 3) +
    `<ellipse cx="20" cy="37" rx="4.6" ry="3.6" fill="${PUR}" stroke="${INK}" stroke-width="1.6" transform="rotate(-18 20 37)"/>` + ln('M23.8 36 L23.8 22 L32 25', 3) + ln('M11 22 q-2 6 0 12', 1.5),
  newSong: p('M10 5 L29 5 L39 15 L38 43 L10 43Z', PAPER, 3) + p('M29 5 L29 15 L39 15Z', LIL, 2.4) +
    p('M23 18 L25.6 25 L33 27 L25.6 29.4 L23 37 L20.4 29.4 L13 27 L20.4 25Z', YEL, 2) + ln('M41 30 l5 0 M43.5 27.5 l0 5 M3 12 l4 0 M5 10 l0 4', 1.8),
  chain: `<ellipse cx="15" cy="27" rx="10.5" ry="7.5" fill="none" stroke="${INK}" stroke-width="8.4" transform="rotate(-24 15 27)"/><ellipse cx="15" cy="27" rx="10.5" ry="7.5" fill="none" stroke="${YEL}" stroke-width="3.6" transform="rotate(-24 15 27)"/>` +
    `<ellipse cx="33" cy="21" rx="10.5" ry="7.5" fill="none" stroke="${INK}" stroke-width="8.4" transform="rotate(-24 33 21)"/><ellipse cx="33" cy="21" rx="10.5" ry="7.5" fill="none" stroke="${PINK}" stroke-width="3.6" transform="rotate(-24 33 21)"/>` +
    ln('M19.5 19.6 q3 -3 7 -3.4', 8.4) + ln('M19.5 19.6 q3 -3 7 -3.4', 3.6, YEL),
  chainStart: flagPole + p('M12 7 Q24 4 30 9 Q36 13 44 9 L43 27 Q36 31 30 27 Q24 22 12 26Z', MINT, 3.2) + p('M22 11 L22 22 L32 17Z', PAPER, 2),
  chainEnd: flagPole + p('M12 7 Q24 4 30 9 Q36 13 44 9 L43 27 Q36 31 30 27 Q24 22 12 26Z', PAPER, 3.2) +
    `<path d="M12.4 7.4 Q17 6 21 6.4 L21 12.6 Q16 12 12.4 13.2Z M21 12.6 Q26 13 30 15.6 L30 21.6 Q26 18.8 21 18.6Z M30 9 Q34 11.6 37 11.4 L37 17.6 Q34 18 30 15.6Z M12.4 19.4 Q17 18.2 21 18.6 L21 24.2 Q17 23.8 12.4 25.4Z M37 17.6 Q41 17.2 43.4 15.6 L43.2 21.6 Q41 23 37 23.6Z M30 21.6 Q34 24 37 23.6 L37 29 Q33 29.4 30 27Z" fill="${INK}"/>`,
  bug: p('M17 19 C6 6 1 14 4 21 C7 26 14 24 19 22Z', SKY, 2.4) + p('M31 19 C42 5 48 14 44 21 C40 26 34 24 29 22Z', SKY, 2.4) +
    ln('M19 17 C16 11 18 6 13 4 M29 17 C32 11 30 6 35 3', 2.2) + dot(13, 4, 2.1) + dot(35, 3, 2.1) +
    ln('M13 36 l-6 4 M15 41 l-5 5 M35 36 l6 4 M33 41 l5 5', 1.9) +
    p('M11 29 C11 17 37 16 37 29 C37 40 31 45 24 45 C16 45 11 39 11 29Z', YEL, 2.8) + ln('M18 41 q6 3 12 0', 1.5) +
    e(19, 27, 5.4, 5.8, W, 2) + dot(20.2, 28, 2.5) + dot(19.4, 27, 0.8, W) + e(29.6, 26, 4, 4.4, W, 2) + dot(29.2, 27.2, 1.9) +
    ln('M18.5 35 Q24.5 39.5 30.5 34.4', 1.9) + `<ellipse cx="14.6" cy="33.4" rx="2.2" ry="1.5" fill="${PINK}" opacity=".7"/><ellipse cx="33.8" cy="32.4" rx="2.2" ry="1.5" fill="${PINK}" opacity=".7"/>`,
  sack: p('M12 20 C10 14 12 10 14 7 L20 12 L25 6 L30 12 L36 7 C38 12 38 16 36 20Z', TAN, 3.2) + p('M12 20 C3 30 4 42 14 45 C22 47 32 47 38 44 C46 40 45 28 36 20Z', TAN, 3.2) +
    ln('M10 20 C20 24 30 24 38 20', 3.4) + e(20, 8, 4.8, 4.8, PAPER, 2) + dot(21, 8.6, 1.7) + e(30, 7, 3.6, 3.6, PAPER, 2) + dot(29.6, 7.4, 1.2) +
    g('rotate(8 21 33)', p('M16 29 h10 v9 h-10Z', PINK, 2)) + ln('M13 32 l3 1 M26 35 l3 1 M20 26 l1 3 M33 27 l-2 8 M36.5 29 l-2 9', 1.3),
  recordDot: e(24, 24, 18, 18, PAPER, 3.4) + e(24, 24, 11.5, 11.5, PINK, 3.2) + dot(20, 20, 2.6, W),
  faceGuide: `<path d="M24 4 Q39 4 40 22 Q40 43 24 44 Q8 43 8 22 Q9 4 24 4Z" fill="${PAPER}" stroke="${INK}" stroke-width="3.2" stroke-dasharray="5.4 4.6"/>` +
    e(18, 22, 2.6, 3, INK, 0) + e(30, 22, 2.6, 3, INK, 0) + ln('M17 31 Q24 38 31 31', 2.8) + ln('M2 9 v-6 h6 M40 3 h6 v6 M46 39 v6 h-6 M8 45 h-6 v-6', 2.2, MID),
  arrowLeft: p('M4 24 Q13 14 23 7 Q24 12 24 17 Q33 15 43 17 Q44 24 43 31 Q33 33 24 31 Q24 36 23 41 Q13 34 4 24Z', YEL, 3.4) + ln('M30 21 q5 -1 9 0', 1.4),
  arrowRight: p('M44 24 Q35 14 25 7 Q24 12 24 17 Q15 15 5 17 Q4 24 5 31 Q15 33 24 31 Q24 36 25 41 Q35 34 44 24Z', YEL, 3.4) + ln('M9 21 q5 -1 9 0', 1.4),
  // demo songs: a present with a tune in it; the demo set: a present and a chain
  demos: gift + ln('M42 31 l4 -1 M43 36 l4 1 M3 30 l-2.6 -1', 1.8),
  demoSet: g('translate(-3 -4) scale(.74)', gift) + g('translate(15.4 22.6) scale(.6)', link(15, 27, YEL) + link(33, 21, PINK) + ln('M19.5 19.6 q3 -3 7 -3.4', 8.4) + ln('M19.5 19.6 q3 -3 7 -3.4', 3.6, YEL)),
  // files: the whole band (the jar) goes out to a file or comes in from one; one song goes out
  saveFile: jarOpen + arrowOut,
  loadFile: jarOpen + arrowIn,
  saveSong: p('M6 21 Q17 18.5 29 21 Q31 32 29 43 Q17 45.5 6 43 Q4 32 6 21Z', PINK, 3.2) +
    `<ellipse cx="13.6" cy="37.4" rx="3.8" ry="3" fill="${PAPER}" stroke="${INK}" stroke-width="1.5" transform="rotate(-18 13.6 37.4)"/>` + ln('M16.9 36.5 L16.9 27.2 L23.4 29.2', 2.6) + ln('M24 36 l-1.2 5 M26.6 35 l-1 5', 1.2) + arrowOut,
  // songs and the library (js/chain): a fresh empty page, a copy, the treasure chest of kept songs
  newBlank: p('M9 4 L29 4 L39 14 L39 44 L9 44Z', PAPER, 3) + p('M29 4 L29 14 L39 14Z', LIL, 2.4) +
    `<g fill="none" stroke="${LIL}" stroke-width="1.8" stroke-dasharray="2.2 2">` +
    [15, 22, 29].map((y) => [15, 22, 29].map((x) => `<circle cx="${x}" cy="${y}" r="2.6"/>`).join('')).join('') + '</g>' +
    e(35, 36, 9.5, 9.5, MINT, 3) + ln('M35 30.5 L35 41.5 M29.5 36 L40.5 36', 3.4, PAPER),
  copySong: p('M4 9 Q15 7 26 9 L27 31 Q16 33 5 31Z', SKY, 3) + e(10, 15, 2, 2, PAPER, 1.2) + e(16, 15, 2, 2, PAPER, 1.2) +
    p('M17 15 Q29 13 42 15 L42 41 Q29 43 18 41Z', PINK, 3.2) +
    `<ellipse cx="25.6" cy="34" rx="3.8" ry="3" fill="${PAPER}" stroke="${INK}" stroke-width="1.5" transform="rotate(-18 25.6 34)"/>` + ln('M28.9 33 L28.9 22.6 L35.4 24.6', 2.6) +
    fat('M41 2.5 L41 10.5 M37 6.5 L45 6.5', MINT, 2.2),
  keepSong: p('M7 25 Q6 15 10 12 Q25 8 39 11 Q43 15 42 25Z', YEL, 2.8) +
    g('rotate(-10 22 12)', p('M15 2 Q22 1 29 2 L29.6 17 Q22 18 15.4 17Z', PINK, 2.6) + `<ellipse cx="20" cy="13.4" rx="2.8" ry="2.2" fill="${PAPER}" stroke="${INK}" stroke-width="1.3"/>` + ln('M22.5 12.8 L22.5 5.6 L26.8 7', 2)) +
    p('M5 25 Q24 22 43 25 L41 44 Q24 46 7 44Z', TAN, 3.2) + ln('M6.5 32 Q24 30 41.5 32', 2) + p('M20 28 Q24 27.4 28 28 L28 37 Q24 37.6 20 37Z', YEL, 2.2) + dot(24, 32, 1.5) +
    fat('M39 1.5 L39 11', MINT, 2.6) + p('M34 10 L44 10 L39 17Z', MINT, 2.4),
  mine: p('M5 21 Q4 9 24 8 Q44 9 43 21Z', YEL, 3) + p('M5 21 Q24 18 43 21 L41 43 Q24 45 7 43Z', TAN, 3.2) + ln('M6.5 28 Q24 26 41.5 28', 2) +
    p('M24 41 C15 35 13 30 16.4 27.4 C19 25.6 22 26.6 24 29.4 C26 26.6 29 25.6 31.6 27.4 C35 30 33 35 24 41Z', PINK, 2.4) + ln('M12 13 q3 -2 6 -2', 1.6, PAPER),
  binYes: g('translate(-4 2) scale(.86)', p('M12 16 L36 16 L33 43 Q24 45 15 43Z', LIL, 3.2) + ln('M19.5 22 L20.5 38 M24 22 L24 39 M28.5 22 L27.5 38', 2) +
    p('M8 11 Q24 8.5 40 11 L40 16 L8 16Z', PINK, 3) + ln('M19 10 Q19 5 24 5 Q29 5 29 10', 3)) +
    e(36, 35, 10, 10, MINT, 3) + ln('M31 35 L35 39.5 L41.5 30.5', 3.4, PAPER),
  arrowUp: g('rotate(90 24 24)', p('M4 24 Q13 14 23 7 Q24 12 24 17 Q33 15 43 17 Q44 24 43 31 Q33 33 24 31 Q24 36 23 41 Q13 34 4 24Z', YEL, 3.4)),
  arrowDown: g('rotate(-90 24 24)', p('M4 24 Q13 14 23 7 Q24 12 24 17 Q33 15 43 17 Q44 24 43 31 Q33 33 24 31 Q24 36 23 41 Q13 34 4 24Z', YEL, 3.4)),
  // songs, saving and band files (js/chain): a floppy disk saves; a phone with an arrow out or in is the
  // whole band leaving or arriving; two links under a cross clear a song; a dashed record with a plus is a new song
  saveDisk: p('M6 8 Q6 5 9 5 L35 4.6 L43.4 13 L43 41 Q43 44 40 44 L9 44.4 Q6 44 6 41Z', SKY, 3.4) + p('M14 5 L33.6 5 L33 18.4 L14.6 18Z', PAPER, 2.8) + p('M25.4 7.4 L29.6 7.4 L29.4 15.4 L25.6 15.4Z', INK, 1) +
    p('M11.6 26.4 Q24 24.8 37 26.4 L36.8 44 L12 44Z', PAPER, 2.8) + `<ellipse cx="21.6" cy="39" rx="3.4" ry="2.7" fill="${PUR}" stroke="${INK}" stroke-width="1.4" transform="rotate(-18 21.6 39)"/>` + ln('M24.6 38.2 L24.6 29.6 L30 31.4', 2.4),
  bandOut: phone + fat('M19 25 L33 25', MINT, 5) + p('M31.4 14.4 L46 25 L31.4 35.6Z', MINT, 3.2),
  // send the music out: a sound file (a pair of notes), the same one going round and round, a film; "off it goes"; one time round
  soundOut: `<ellipse cx="9.4" cy="36.6" rx="6.4" ry="5" fill="${PINK}" stroke="${INK}" stroke-width="2.8" transform="rotate(-18 9.4 36.6)"/><ellipse cx="27" cy="31.6" rx="6.4" ry="5" fill="${PINK}" stroke="${INK}" stroke-width="2.8" transform="rotate(-18 27 31.6)"/>` +
    ln('M14.6 35.4 L14.6 12 L32.2 7 L32.2 30', 3.6) + ln('M14.6 17 L32.2 12', 3.6) + g('translate(17.5 16) scale(.66)', fat('M8 25 L27 25', MINT, 6) + p('M25 12.4 L44 25 L25 37.6Z', MINT, 4.4)),
  soundLoop: fat('M6.6 27 Q4.6 6.6 24 6.6 L33 6.6', MINT, 3.6) + p('M32 0.8 L43.4 7 L32 13.4Z', MINT, 2.8) + fat('M41.4 21 Q43.4 41.4 24 41.4 L15 41.4', MINT, 3.6) + p('M16 34.6 L4.6 41 L16 47.2Z', MINT, 2.8) + g('translate(-1 1)', noteBig(21.4, 32, PINK)),
  soundBar: p('M5 6 Q24 3.6 43 6 L43.4 42 Q24 44.4 4.6 42Z', YEL, 3.4) + noteBig(19.6, 34, PINK),
  filmOut: g('translate(-1.5 -1) scale(.86)', clapper) + g('translate(15.5 15) scale(.7)', fat('M8 25 L27 25', MINT, 6) + p('M25 12.4 L44 25 L25 37.6Z', MINT, 4.4)),
  sendOut: fat('M7 24 L27 24', PAPER, 7) + p('M25 9 L44 24 L25 39Z', PAPER, 4),
  loopRing: fat('M37 14.6 Q31 7 22 8.2 Q8.6 11 8.6 24.6 Q10 39.6 24.4 40 Q38 39.4 39.6 27', PINK, 5) + p('M44.4 6 L42.6 22 L29.4 14.6Z', PINK, 3),
  bandIn: phone + fat('M44 25 L36 25', SKY, 5) + p('M37 14.4 L22 25 L37 35.6Z', SKY, 3.2),
  clearLinks: g('translate(-1 8) scale(.94)', link(15, 25, LIL) + link(33, 19, LIL) + ln('M19.5 17.6 q3 -3 7 -3.4', 8.4) + ln('M19.5 17.6 q3 -3 7 -3.4', 3.6, LIL)) +
    fat('M12 9 L36 40 M36 8 L12 40', PINK, 5.6),
  newTune: `<circle cx="22" cy="22" r="18" fill="${PAPER}" stroke="${INK}" stroke-width="3.2" stroke-dasharray="5.6 4.4"/><circle cx="22" cy="22" r="9.6" fill="none" stroke="${LIL}" stroke-width="2.4"/>` + dot(22, 22, 2.6) +
    e(35.6, 35.6, 10, 10, MINT, 3) + ln('M35.6 29.8 L35.6 41.4 M29.8 35.6 L41.4 35.6', 3.6, PAPER),
  // the pictures songs wear: rocket, crown, ice cream, umbrella, fish, balloon, cupcake, sun
  tune0: p('M16 32 Q8 34 7 43 Q14 42 19 37Z', YEL, 2.6) + p('M17 20 L6 25 L14 31Z', PINK, 2.8) + p('M28 31 L23 42 L17 34Z', PINK, 2.8) + p('M42 5 Q24 6 14 29 L20 35 Q42 25 42 5Z', PAPER, 3.2) + e(29, 18, 4.4, 4.4, SKY, 2.4) + ln('M20 26 l3 3', 1.4),
  tune1: p('M7 38 L4 14 L15 24 L23 7 L32 24 L44 13 L41 38 Q24 42 7 38Z', YEL, 3.2) + e(4.6, 13, 2.6, 2.6, PINK, 2) + e(23, 6.6, 2.8, 2.8, SKY, 2) + e(43.4, 12.6, 2.6, 2.6, MINT, 2) + ln('M8 33 Q24 36.6 41 33', 2) + e(24, 29, 2.8, 3.2, PINK, 1.8),
  tune2: p('M13 23 L25 45 L36 23Z', TAN, 3) + ln('M18 25 L29 37 M31 25 L21 37', 1.5) + p('M10 24 Q6 12 17 11 Q18 3 26 4 Q34 4 34 12 Q43 14 38 24 Q31 28 28 24 Q24 29 20 24 Q15 28 10 24Z', PINK, 3.2) + ln('M18 14 l2 2 M28 10 l2 -1 M31 18 l2 1', 2.2, YEL),
  tune3: ln('M24 8 L25 39 Q26 45 32 43 Q35 41 34 37', 4.4) + ln('M24 8 L25 39 Q26 45 32 43 Q35 41 34 37', 1.6, TAN) + p('M4 27 Q6 8 24 7 Q42 8 44 26 Q39 21 34 26 Q29 21 24 26 Q18 21 14 27 Q9 22 4 27Z', SKY, 3.2) + p('M14 27 Q15 12 24 7 Q32 12 34 26 Q29 21 24 26 Q18 21 14 27Z', PAPER, 2.4),
  tune4: p('M32 24 L45 13 L43 36Z', TAN, 3) + p('M4 25 Q13 9 29 15 Q37 20 37 25 Q36 31 28 35 Q13 40 4 25Z', MINT, 3.2) + ln('M20 14 Q25 24 19 36', 2) + e(12.4, 22, 3.4, 3.6, W, 2) + dot(13, 22.4, 1.6) + ln('M7 29 Q10 31.4 13 30', 1.8) + ln('M27 21 l4 1 M27 27 l4 0', 1.6),
  tune5: ln('M25 33 Q20 37 25 40 Q30 43 24 46', 2.2) + p('M21 36 L25 30 L29 36Z', PINK, 2.4) + p('M25 3 Q39 4 38 18 Q36 29 25 32 Q12 28 11 17 Q12 3 25 3Z', PINK, 3.2) + ln('M18 11 Q20 8 23 8', 2.8, W) + ln('M31 24 l3 -4', 1.4),
  tune6: p('M11 27 L37 27 L33.6 44 Q24 46 14.4 44Z', SKY, 3.2) + ln('M18 29 L19.4 43 M24 29 L24 43.6 M30 29 L28.6 43', 1.8) + p('M8 28 Q5 19 13 18 Q13 10 21 11 Q31 7 34 17 Q44 19 40 28 Q24 31 8 28Z', PAPER, 3.2) + e(25, 7.6, 3.8, 3.8, PINK, 2.4) + ln('M17 21 l3 1 M26 18 l2 -2 M31 23 l3 0', 2.2, TAN),
  tune7: p('M24 1.5 L28.6 9.6 L37 5.4 L37 14.6 L46.4 17.6 L40 24.4 L46 32.4 L36.8 34 L36.4 43 L28 39 L23.4 46.6 L18.8 38.8 L10 42.4 L10.4 33.4 L1.6 30.4 L8 23.6 L2.4 15.6 L11.6 14 L12 5 L20 9.4Z', TAN, 2.8) + e(24, 24, 11.4, 11.4, YEL, 2.8) + ln('M19.6 20.4 l0 2 M28.4 20 l0 2', 2.4) + ln('M18.4 26.6 Q24 32 29.6 26.2', 2.2),
  // song emblems: mushroom, bone, moon, leaf, star, egg, boot, snail shell
  emblem0: p('M19 26 Q17 36 18 43 Q24 45 30 43 Q31 36 29 26Z', PAPER, 3) + p('M5 27 Q7 6 24 6 Q41 6 43 27 Q24 31 5 27Z', PINK, 3.2) + e(16, 17, 3.4, 3, PAPER, 1.4) + e(30, 14, 4, 3.4, PAPER, 1.4) + e(34, 23, 2.2, 1.8, PAPER, 1.2) + ln('M22 31 l-1 8', 1.3),
  emblem1: p('M8 12 Q3 6 9 5 Q15 4 15 10 L36 30 Q43 29 43 36 Q43 42 37 41 Q36 46 31 43 Q28 40 31 36 L11 17 Q5 18 8 12Z', PAPER, 3.2) + ln('M18 18 l4 4 M24 24 l3 3', 1.3),
  emblem2: p('M31 4 Q11 7 11 25 Q11 43 33 44 Q21 37 21 24 Q21 11 31 4Z', YEL, 3.2) + p(starPath(36, 15, 5, 2.2), PAPER, 1.4) + p(starPath(41, 30, 3.6, 1.6), PAPER, 1.2) + ln('M15 20 q-1 6 1 11', 1.3),
  emblem3: p('M7 41 Q5 12 41 7 Q43 38 7 41Z', MINT, 3.2) + ln('M7 41 L35 13 M17 31 L17 21 M17 31 L27 32 M25 23 L25 15 M25 23 L33 24', 2),
  emblem4: p(starPath(24, 25, 20, 9, -86), YEL, 3.2) + ln('M19 20 q-2 4 -1 8', 1.4),
  emblem5: p('M24 4 Q38 14 39 30 Q38 44 24 44 Q10 44 9 30 Q10 14 24 4Z', PAPER, 3.2) + e(19, 22, 3.4, 3.4, SKY, 1.4) + e(29, 30, 4, 4, PINK, 1.4) + e(20, 35, 2.8, 2.8, MINT, 1.4) + e(27, 14, 2.2, 2.2, YEL, 1.2),
  emblem6: p('M14 5 Q21 3 28 5 L28 25 Q42 27 44 37 L44 42 Q28 44 11 42 Q8 24 14 5Z', TAN, 3.2) + ln('M11 37 Q28 39 44 37', 2.4) + ln('M17 12 h8 M17 18 h8 M17 24 h8', 2, PAPER) + ln('M14 5 Q21 8 28 5', 2),
  emblem7: p('M5 39 Q3 9 26 7 Q45 7 44 26 Q43 41 28 41Z', LIL, 3.2) + ln('M28 41 Q15 39 16 26 Q17 15 27 16 Q35 17 34 26 Q33 32 27 31 Q23 30 24 25', 2.8) + ln('M9 32 l4 -2 M10 22 l4 0', 1.3),
};

export const ICONS = Object.keys(IC);

export function iconSVG(name) {
  const inner = IC[name] ?? e(24, 24, 15, 15, LIL, 3.2);
  return `<svg viewBox="0 0 48 48" aria-hidden="true" focusable="false"><g stroke-linecap="round" stroke-linejoin="round">${inner}</g></svg>`;
}
