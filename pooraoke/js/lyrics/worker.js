// The worker of press.js: { id, job } in, { id, m } out, with the pictures as ImageBitmaps.
import { press, PICTURES } from './press.js';
onmessage = ({ data: { id, job } }) => {
  try { const m = press(job), give = []; for (const k of PICTURES) if (m[k]) { m[k] = m[k].transferToImageBitmap(); give.push(m[k]); } postMessage({ id, m }, give); } catch { postMessage({ id, failed: true }); }
};
