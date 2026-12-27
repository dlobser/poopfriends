// Sound to an MP3 file, in a worker so the page stays lively. Nothing is fetched or started until
// encodeMp3 is called: then ./mp3-worker.js and ../vendor/lamejs/lame.min.js, and both go when it ends.
//
//   const blob = await encodeMp3({ channels: [left, right], sampleRate: 44100, onProgress, signal });
//
// MP3 adds silence round the sound: decoded, it starts MP3_DELAY samples late (at the file's own sample
// rate), and the end is filled up to a whole frame of 1152 samples. A file that has to loop without a
// gap should be a WAV (./wav.js), or be cut to size after decoding.

export const MP3_DELAY = 1105;
export const MP3_RATES = [44100, 48000];
export const MP3_KBPS = [128, 160, 192, 224, 256, 320];

// channels    one Float32Array (mono) or two of the same length (left, right), -1..1; louder is clipped.
//             They are copied, and the copies are handed to the worker: yours stay whole and usable, and
//             may be changed as soon as this returns. The copy needs as much memory again.
// giveUp      true: no copies; the arrays go to the worker themselves and are empty afterwards (a long song on a
//             phone). Only for arrays that nothing else needs.
// sampleRate  one of MP3_RATES.   kbps  one of MP3_KBPS (constant bitrate).
// onProgress  called with 0..1, never going down, ending with 1.
// signal      AbortSignal: stops the worker at once; the promise rejects with signal.reason (an AbortError
//             unless you gave abort() something else).
// Resolves to a Blob of type audio/mpeg; rejects with an Error that says what went wrong.
export async function encodeMp3({ channels, sampleRate, kbps = 160, onProgress = null, signal = null, giveUp = false } = {}) {
  if (!Array.isArray(channels) || channels.length < 1 || channels.length > 2 || !channels.every((c) => c instanceof Float32Array)) {
    throw new TypeError('encodeMp3: channels must be one or two Float32Arrays');
  }
  if (!channels[0].length) throw new RangeError('encodeMp3: there is no sound to encode');
  if (channels.some((c) => c.length !== channels[0].length)) throw new RangeError('encodeMp3: left and right differ in length');
  if (!MP3_RATES.includes(sampleRate)) throw new RangeError(`encodeMp3: sampleRate must be one of ${MP3_RATES.join(', ')}, not ${sampleRate}`);
  if (!MP3_KBPS.includes(kbps)) throw new RangeError(`encodeMp3: kbps must be one of ${MP3_KBPS.join(', ')}, not ${kbps}`);
  const aborted = () => signal.reason ?? new DOMException('The MP3 was cancelled', 'AbortError');
  if (signal?.aborted) throw aborted();

  let worker = null, stop = null;
  try {
    return await new Promise((resolve, reject) => {
      const fail = (why) => reject(new Error(`Could not make the MP3: ${why}`));
      stop = () => reject(aborted());
      signal?.addEventListener('abort', stop);
      worker = new Worker(new URL('./mp3-worker.js', import.meta.url));
      worker.onerror = (e) => { e.preventDefault?.(); fail(e.message || 'the encoder did not start'); };
      worker.onmessageerror = () => fail('the encoder sent something unreadable');
      worker.onmessage = ({ data }) => {
        if (signal?.aborted) return;
        try {
          if (data.error) fail(data.error);
          else if (data.done) { onProgress?.(1); resolve(new Blob([data.done], { type: 'audio/mpeg' })); }
          else onProgress?.(data.progress);
        } catch (err) { reject(err); }                                    // onProgress threw
      };
      const copies = giveUp ? channels : channels.map((c) => c.slice());
      worker.postMessage({ channels: copies, sampleRate, kbps }, [...new Set(copies.map((c) => c.buffer))]);
    });
  } finally {
    worker?.terminate();
    signal?.removeEventListener('abort', stop);
  }
}
