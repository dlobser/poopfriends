// A made-up song for the show's test and its view: what `now` (CONTRACT.md 3.1) would be at any moment. Sections of 8 bars: intro (4 bars), verse, chorus, verse,
// chorus, a solo with nothing to sing, chorus, and an ending. No DOM.
export const NOW = () => ({ t: 0, phase: 'idle', phaseT: 0, playing: false, left: 0, beat: 0, bpm: 120, level: 0, bass: 0, energy: 1, hit: 0, measured: true, singing: false, mouth: 0, wordsIn: Infinity, idleFor: 0, line: -1, hasWords: true, dj: false, jumped: false });
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export function createSong({ bpm = 120, seconds = 240, words = true, energy = null, measuredAt = 0, offset = 0, dj = false } = {}) {
  const spb = 60 / bpm, bar = 4 * spb, ORDER = ['verse', 'chorus', 'verse', 'chorus', 'solo', 'chorus'], E = { intro: 0.35, verse: 0.55, chorus: 1.75, solo: 1.2, end: 1.8 };
  const part = (t) => { const b = Math.floor(t / bar); return b < 4 ? 'intro' : t > seconds - 6 ? 'end' : ORDER[Math.floor((b - 4) / 8) % ORDER.length]; };
  const sings = (t) => { if (!words || dj) return false; const p = part(t), b = t / bar; return (p === 'verse' || p === 'chorus') && b % 2 < 1.6; };
  let e = 0.35, first = 4 * bar, last = 0; for (let t = 0; t < seconds; t += 0.1) if (sings(t)) last = t;
  let prev = -1, phase = '', phaseT = 0, idle = 0, line = -1, was = false;
  return { seconds, first, last, part,
    at(t, out, dt = 1 / 60) {
      const ended = t >= seconds, q = Math.min(t, seconds), p = ended ? 'ended' : !words || dj ? 'song' : q < first ? 'intro' : q > last + 0.5 ? 'outro' : 'song'; if (p !== phase) { phase = p; phaseT = 0; } else phaseT += dt; out.phase = p; out.phaseT = phaseT; out.t = q; out.playing = !ended; out.left = seconds - q; out.jumped = prev < 0 || Math.abs(t - prev - dt) > 0.35;
      out.measured = t >= measuredAt; out.bpm = out.measured ? bpm : 120; out.beat = out.measured ? q / spb + offset : q * 2; e += (E[part(q)] - e) * (out.jumped ? 1 : Math.min(1, dt / bar * 1.5)); out.energy = energy == null ? e : energy; const ph = (q / spb) % 1; out.level = ended ? 0 : clamp(0.35 + 0.25 * e + 0.15 * Math.exp(-ph * 6), 0, 1); out.bass = ended ? 0 : clamp(0.2 + 0.7 * Math.exp(-ph * 7), 0, 1); out.hit = Math.floor(q / spb) !== Math.floor(prev / spb) && Math.floor(q / spb) % 2 === 0 ? 0.8 : 0;
      const s = !ended && sings(q); if (s && !was) line++; was = s; idle = s ? 0 : idle + dt; out.singing = s; out.line = line; out.idleFor = idle; out.hasWords = words && !dj; out.dj = dj; out.mouth = s ? Math.max(0, Math.sin(q * 15)) * 0.9 : 0; let w = Infinity; if (s) w = 0; else if (!ended) for (let x = q; x < Math.min(seconds, q + 60); x += 0.1) if (sings(x)) { w = x - q; break; } out.wordsIn = w; prev = t; return out;
    } };
}
