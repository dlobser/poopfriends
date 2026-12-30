// One draw call: the room, its things and the twenty friends are quads out of three pictures, back to front. createRenderer(canvas) ->
//   { gl, resize(w, h), setThings(art), setRoom(ImageData, edge), setSheet(sheet), draw(stage), stats, lost }
import { VIEW } from '../core/catalog.js';
import { helpers } from './gl.js';
import { ITEM, MOST } from '../stage/index.js';
const VS = `
layout(location=0) in vec4 aBox; layout(location=1) in vec4 aUv; layout(location=2) in vec4 aHow; layout(location=3) in vec4 aCol;
uniform vec4 uView; uniform vec2 uSize; out vec2 vUv; out vec2 vP; flat out vec4 vHow; flat out vec3 vCol;
void main(){ vec2 c=vec2(gl_VertexID&1,gl_VertexID>>1), p=aBox.xy+aBox.zw*c, m=aBox.xy+aBox.zw*.5;
  if(aHow.w!=0.){ vec2 d=p-m; float s=sin(aHow.w), k=cos(aHow.w); p=m+vec2(d.x*k-d.y*s,d.x*s+d.y*k); }
  p.x+=aCol.w*(1.-c.y)*aBox.w; p=uView.xy+p*uView.z; gl_Position=vec4(p/uSize*vec2(2.,-2.)+vec2(-1.,1.),0.,1.); vUv=mix(aUv.xy,aUv.zw,c); vP=c*2.-1.; vHow=aHow; vCol=aCol.rgb; }`;
const FS = `
in vec2 vUv, vP; flat in vec4 vHow; flat in vec3 vCol; uniform sampler2D uRoom, uThing, uFriend; uniform vec2 uTs, uFs; out vec4 o;
void main(){ int k=int(vHow.x+.5); vec4 c;
  if(k==0) c=vec4(texture(uRoom,vP*.5+.5).rgb,1.); else if(k==1) c=texture(uThing,vUv/uTs); else if(k==2) c=texture(uFriend,vUv/uFs);
  else if(k==3){ float d=dot(vP,vP), a=max(0.,1.-d); c=vec4(vec3(.17,.07,.13)*a*a,a*a); }
  else { float d=length(vP), w=fwidth(d)*1.2, a=smoothstep(.74-w,.74+w,d)*(1.-smoothstep(1.-w*2.,1.,d)), e=smoothstep(.68-w,.68+w,d)*(1.-smoothstep(1.-w,1.,d)); c=vec4(mix(vec3(1.),vCol,a),1.)*max(a,e); }
  c.rgb*=vHow.z; o=c*vHow.y; }`;

export function createRenderer(canvas) {
  const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: 'high-performance' }); if (!gl) throw new Error('This game needs WebGL2, which this browser does not offer.');
  let P, vao, buf, T = {}, size = {}, edge = [40, 60, 60], kept = {}; const H = helpers(gl), stats = { draws: 0, items: 0 };
  function build() {
    P = H.program('quads', FS, VS); vao = gl.createVertexArray(); gl.bindVertexArray(vao); buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, ITEM * MOST * 4, gl.DYNAMIC_DRAW);
    for (let i = 0; i < 4; i++) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 4, gl.FLOAT, false, ITEM * 4, i * 16); gl.vertexAttribDivisor(i, 1); } gl.bindVertexArray(null); T = {}; size = {};
  }
  function make(name, w, h, parts, mips) {
    const old = T[name]; if (old) gl.deleteTexture(old); H.tidy(); const t = H.tex(w, h, gl.RGBA8, { levels: mips ? 3 : 1 }); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    if (parts.length > 1) { const clear = new Uint8Array(w * 64 * 4); for (let y = 0; y < h; y += 64) gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, y, w, Math.min(64, h - y), gl.RGBA, gl.UNSIGNED_BYTE, clear); }
    for (const p of parts) gl.texSubImage2D(gl.TEXTURE_2D, 0, p.x, p.y, gl.RGBA, gl.UNSIGNED_BYTE, p.im); if (mips) gl.generateMipmap(gl.TEXTURE_2D); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); T[name] = t; size[name] = [w, h];
  }
  build();
  const api = { gl, stats, get lost() { return gl.isContextLost(); },
    resize(w, h) { if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; } },
    setThings(a) { kept.things = a; make('thing', a.im.width, a.im.height, [{ im: a.im, x: 0, y: 0 }], true); },
    setRoom(im, e) { kept.room = [im, e]; edge = e; make('room', im.width, im.height, [{ im, x: 0, y: 0 }], false); },
    setSheet(s) { if (kept.sheet === s && T.friend) return; kept.sheet = s; make('friend', s.W, Math.ceil(s.H / 4) * 4, s.pics, true); },
    draw(st) {
      if (!st || gl.isContextLost() || !T.room || !T.thing || !T.friend) return; H.tidy(); gl.viewport(0, 0, canvas.width, canvas.height); gl.clearColor(edge[0] / 420, edge[1] / 420, edge[2] / 420, 1); gl.clear(gl.COLOR_BUFFER_BIT);
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); P.use().tex('uRoom', T.room).tex('uThing', T.thing).tex('uFriend', T.friend).f2('uTs', size.thing[0], size.thing[1]).f2('uFs', size.friend[0], size.friend[1]).f2('uSize', VIEW.w, VIEW.h).f4('uView', st.view.x, st.view.y, st.view.s, 0);
      gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, st.items, 0, st.itemN * ITEM); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, st.itemN); gl.bindVertexArray(null); stats.draws++; stats.items = st.itemN;
    } };
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); T = {}; });
  canvas.addEventListener('webglcontextrestored', () => { build(); if (kept.things) api.setThings(kept.things); if (kept.room) api.setRoom(...kept.room); if (kept.sheet) { const s = kept.sheet; kept.sheet = null; api.setSheet(s); } api.back && api.back(); });
  return api;
}
