// The studio's camera: the live viewfinder with the face inside the chosen animal's head, and the
// square photo cut out of it. Used by js/record/studio.js. Pictures never leave the device.
//
//   const cam = createCamera({ video, onState })     onState('wait' | 'on' | 'none'); 'none': refused, missing or taken away
//   cam.start()   ask for the camera (only ever called from a tap)      cam.stop()   let go of it
//   cam.isOn()    cam.grab() -> Promise<Blob | null>    the face circle as a SIZE x SIZE JPEG, mirrored as the kid saw it
//   placeGuide(app, { guide, over, tint }, inst)        lays that animal's head round the face circle
//   PROMPTS                                             four expressions to try, one picture per empty photo place

const SIZE = 256;                              // saved snapshots are SIZE x SIZE
const HOLE = { x: 0.5, y: 0.54, r: 0.29 };     // the face circle, as fractions of the viewfinder's side

const INK = '#1A1023', PAPER = '#FFF8E7', PINK = '#FF4FA3', VIO = '#2B1055';

// Big grin, mouth wide open, tongue out, eyes shut. The first photo is the face the animal wears when
// it is resting, so it gets the grin.
const HEAD = `<path d="M24 4.5 Q41 4 42.5 23 Q43 43 24 43.5 Q5.5 43 5.5 24 Q6 5.5 24 4.5Z" fill="${PAPER}" stroke="${INK}" stroke-width="2.6"/>`;
const blush = (x, y) => `<ellipse cx="${x}" cy="${y}" rx="3.4" ry="2.2" fill="${PINK}" opacity=".6"/>`;
const eyeDot = (x, y, r = 2.2) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${INK}"/>`;
const line = (d, w = 2.4) => `<path d="${d}" fill="none" stroke="${INK}" stroke-width="${w}"/>`;
export const PROMPTS = [
  HEAD + eyeDot(16.5, 19) + eyeDot(31.5, 18, 2) + blush(11.5, 26) + blush(37, 25) +
    `<path d="M12.5 26.5 Q24 30 35.5 25.5 Q35 39.5 24 39.5 Q13 39 12.5 26.5Z" fill="#fff" stroke="${INK}" stroke-width="2.4"/>` +
    line('M19.5 28.4 v9 M28.5 28 v9.6', 1.6),
  HEAD + `<ellipse cx="16.5" cy="17" rx="4" ry="4.4" fill="#fff" stroke="${INK}" stroke-width="2"/>` +
    `<ellipse cx="31.5" cy="16" rx="3.4" ry="3.8" fill="#fff" stroke="${INK}" stroke-width="2"/>` + eyeDot(17, 18, 1.6) + eyeDot(31, 17, 1.4) +
    `<ellipse cx="24" cy="32" rx="7.6" ry="8.2" fill="${VIO}" stroke="${INK}" stroke-width="2.4"/>` +
    `<path d="M18.6 35.5 Q24 30 29.4 35.5 Q24 41 18.6 35.5Z" fill="${PINK}"/>`,
  HEAD + line('M12 20 q4.5 -5 9 0') + eyeDot(31.5, 18.5) + blush(11.5, 26.5) +
    line('M13 26.5 Q24 35 35 25.5') +
    `<path d="M20.5 31 Q19.5 42.5 25.6 42 Q30.6 41.4 28.6 30.4Z" fill="${PINK}" stroke="${INK}" stroke-width="2"/>` + line('M24.6 33 l.6 5', 1.4),
  HEAD + line('M11.5 19 q4.6 4.6 9.2 0') + line('M27 18 q4.4 4.6 8.8 0') + blush(12, 27) + blush(36.5, 26) +
    line('M17 30 Q24 37.5 31.5 29'),
].map((inner) => `<svg viewBox="0 0 48 48" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${inner}</svg>`);

export function createCamera({ video, onState }) {
  let stream = null, token = 0;
  video.muted = true;                          // set as properties too: iOS only plays inline when it is sure
  video.playsInline = true;

  function stop() {
    token++;
    if (stream) { stream.getTracks().forEach((t) => t.stop()); stream = null; }
    video.srcObject = null;
  }

  async function start() {
    if (stream) return;
    const mine = ++token;
    onState('wait');
    try {
      const s = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } },
      });
      if (mine !== token || document.visibilityState === 'hidden') { s.getTracks().forEach((t) => t.stop()); return; }
      stream = s;
      video.srcObject = s;
      for (const t of s.getVideoTracks()) {    // unplugged, or taken away by the browser
        t.addEventListener('ended', () => { if (stream === s) { console.warn('[studio] camera ended'); stop(); onState('none'); } });
      }
      await video.play().catch(() => {});
      if (stream === s) onState('on');
    } catch (err) {                            // refused, missing, or not allowed on this page
      console.warn('[studio] no camera:', err?.name ?? err);
      if (mine === token) onState('none');
    }
  }

  function grab() {
    const vw = video.videoWidth, vh = video.videoHeight;
    if (!stream || !vw || !vh) return Promise.resolve(null);
    const short = Math.min(vw, vh);            // the viewfinder is square and the video covers it
    const side = 2 * HOLE.r * short;
    const cx = vw / 2 - (HOLE.x - 0.5) * short;   // on screen the picture is flipped left to right
    const cy = vh / 2 + (HOLE.y - 0.5) * short;
    const sx = Math.max(0, Math.min(vw - side, cx - side / 2));
    const sy = Math.max(0, Math.min(vh - side, cy - side / 2));
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = SIZE;
    const g = canvas.getContext('2d');
    g.translate(SIZE, 0);
    g.scale(-1, 1);
    g.drawImage(video, sx, sy, side, side, 0, 0, SIZE, SIZE);
    return new Promise((done) => canvas.toBlob(done, 'image/jpeg', 0.86));
  }

  return { start, stop, grab, isOn: () => !!stream };
}

// The guide is the animal's own head sticker, blown up so its face circle sits on HOLE, with that
// circle cut out so the camera shows through it, and the bits of the head that go over the photo
// (a fringe, horns, a hat brim) laid on top of the camera.
export function placeGuide(app, { guide, over, tint }, inst) {
  const { art } = app;
  const opts = inst.hue == null ? {} : { hue: inst.hue };
  if (inst.character !== 'cat') opts.bare = true;
  const spec = art.CHARACTERS[inst.character]?.face?.head ?? art.CHARACTERS.cat.face.head;
  const s = (HOLE.r * 100) / spec.r;
  // (x, y): the element's top left corner in head units; size: its side in head units
  const put = (el, x, y, size) => {
    el.style.width = `${size * s}%`;
    el.style.left = `${(HOLE.x - ((spec.cx - x) / 100) * s) * 100}%`;
    el.style.top = `${(HOLE.y - ((spec.cy - y) / 100) * s) * 100}%`;
  };
  put(guide, 0, 0, 100);
  guide.src = art.headURL(inst.character, opts);
  const cr = spec.r + 0.9;                      // just inside the inked ring round the face
  const cut = `radial-gradient(${cr}% ${cr}% at ${spec.cx}% ${spec.cy}%,transparent 0 97.5%,#000 100%)`;
  guide.style.webkitMaskImage = cut;
  guide.style.maskImage = cut;
  const overSrc = spec.o && art.faceOverURL ? art.faceOverURL(inst.character, 'head', opts) : null;
  over.hidden = !overSrc;
  if (overSrc) { put(over, spec.cx - spec.o, spec.cy - spec.o, spec.o * 2); over.src = overSrc; }
  tint.style.background =
    `radial-gradient(${HOLE.r * 100}% ${HOLE.r * 100}% at ${HOLE.x * 100}% ${HOLE.y * 100}%,transparent 0 99%,rgba(43,16,85,.5) 100%)`;
}
