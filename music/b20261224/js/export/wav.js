// Sound to a WAV file (16-bit PCM), no library needed: the fallback for ./mp3.js, and the one to use when
// a file must loop without a gap (it is exactly as long as the sound). About 10 MB a minute in stereo.

// channels: one Float32Array (mono) or two of the same length (left, right), -1..1; louder is clipped.
// They are only read. Runs at once, on the calling thread. Returns a Blob of type audio/wav.
export function encodeWav({ channels, sampleRate } = {}) {
  check(channels, sampleRate);
  return new Blob([header(channels, sampleRate), block(channels, 0, channels[0].length)], { type: 'audio/wav' });
}

// The same file, made a second of sound at a time with a pause for the page after each: for a long song.
// onProgress: called with 0..1. signal: an AbortSignal; the promise rejects with its reason.
export async function encodeWavGently({ channels, sampleRate, onProgress = null, signal = null } = {}) {
  check(channels, sampleRate);
  const frames = channels[0].length, parts = [header(channels, sampleRate)];
  for (let at = 0; at < frames; at += sampleRate) {
    if (signal?.aborted) throw signal.reason ?? new DOMException('The WAV was cancelled', 'AbortError');
    parts.push(block(channels, at, Math.min(frames, at + sampleRate)));
    onProgress?.(Math.min(1, (at + sampleRate) / frames));
    await new Promise((r) => setTimeout(r, 0));
  }
  return new Blob(parts, { type: 'audio/wav' });
}

function check(channels, sampleRate) {
  if (!Array.isArray(channels) || channels.length < 1 || channels.length > 2 || !channels.every((c) => c instanceof Float32Array)) {
    throw new TypeError('encodeWav: channels must be one or two Float32Arrays');
  }
  if (channels.some((c) => c.length !== channels[0].length)) throw new RangeError('encodeWav: left and right differ in length');
  if (!Number.isInteger(sampleRate) || sampleRate <= 0) throw new RangeError(`encodeWav: sampleRate must be a whole number of samples a second, not ${sampleRate}`);
}

function header(channels, sampleRate) {
  const count = channels.length, frames = channels[0].length, frameBytes = count * 2, size = frames * frameBytes;
  const view = new DataView(new ArrayBuffer(44));
  const text = (at, s) => { for (let i = 0; i < s.length; i++) view.setUint8(at + i, s.charCodeAt(i)); };
  text(0, 'RIFF'); view.setUint32(4, 36 + size, true); text(8, 'WAVE');
  text(12, 'fmt '); view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);                              // plain PCM
  view.setUint16(22, count, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * frameBytes, true);
  view.setUint16(32, frameBytes, true);
  view.setUint16(34, 16, true);
  text(36, 'data'); view.setUint32(40, size, true);
  return view.buffer;
}

// Samples `start` to `end` as 16-bit little-endian, left and right by turns.
function block(channels, start, end) {
  const frameBytes = channels.length * 2, view = new DataView(new ArrayBuffer((end - start) * frameBytes));
  channels.forEach((from, c) => {
    for (let i = start, at = c * 2; i < end; i++, at += frameBytes) {
      const v = from[i];
      view.setInt16(at, v >= 1 ? 32767 : v <= -1 ? -32767 : Math.round(v * 32767), true);
    }
  });
  return view.buffer;
}
