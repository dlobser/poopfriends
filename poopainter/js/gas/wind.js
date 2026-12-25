// The CPU's coarse copy of the velocity field. Read through a pixel buffer and a fence so the GPU is never
// waited for; if fences misbehave it falls back to a small blocking read every few frames.

export function createWind(gl, G, docW, docH) {
  const w = 48, h = Math.max(8, Math.min(120, Math.round(48 * docH / docW)));
  /** what the contract promises the sim */
  const wind = { w, h, data: new Float32Array(w * h * 2) };
  const raw = new Float32Array(w * h * 4);
  let pbo = null, fence = null, waited = 0, since = 99, sync = false;

  function take() {
    const d = wind.data;
    for (let i = 0, a = 0, b = 0; i < w * h; i++, a += 4, b += 2) {
      // a NaN from a dying context must never reach the particles
      d[b] = Number.isFinite(raw[a]) ? raw[a] : 0;
      d[b + 1] = Number.isFinite(raw[a + 1]) ? raw[a + 1] : 0;
    }
  }

  /** call inside begin()/end(), once per solver step */
  function update(prog, flow, target) {
    since++;
    if (fence) {
      const s = gl.clientWaitSync(fence, 0, 0);
      if (s === gl.ALREADY_SIGNALED || s === gl.CONDITION_SATISFIED) {
        gl.bindBuffer(gl.PIXEL_PACK_BUFFER, pbo);
        gl.getBufferSubData(gl.PIXEL_PACK_BUFFER, 0, raw);
        gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
        gl.deleteSync(fence); fence = null;
        take();
      } else if (s === gl.WAIT_FAILED || ++waited > 40) {
        gl.deleteSync(fence); fence = null; sync = true;
      }
    }
    if (fence || since < (sync ? 5 : 3)) return;
    since = 0;
    G.use(prog); G.tex('uFlow', 0, flow); gl.uniform2f(G.u.uSize, w, h); G.draw(target);
    if (sync) {
      gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
      gl.readPixels(0, 0, w, h, gl.RGBA, gl.FLOAT, raw);
      take();
      return;
    }
    if (!pbo) {
      pbo = gl.createBuffer();
      gl.bindBuffer(gl.PIXEL_PACK_BUFFER, pbo);
      gl.bufferData(gl.PIXEL_PACK_BUFFER, raw.byteLength, gl.STREAM_READ);
    } else gl.bindBuffer(gl.PIXEL_PACK_BUFFER, pbo);
    gl.readPixels(0, 0, w, h, gl.RGBA, gl.FLOAT, 0);
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
    fence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    waited = 0;
  }

  function still() {
    if (fence) { gl.deleteSync(fence); fence = null; }
    since = 99;
    wind.data.fill(0);
  }
  function dispose() { still(); if (pbo) gl.deleteBuffer(pbo); pbo = null; }
  return { wind, update, still, dispose };
}
