// Down the Hatch: how the rings of the tube look (CONTRACT.md section 6). Each ring is one fat raised ridge with a soft valley on either side, on a tube that is worked
// out in three dimensions and lit by one lamp on its middle line, a little way ahead of the rim. Everything that differs between the looks is a number in RINGS.
//   ?rings=d | e | a | b | c | old, or Settings. `old`: the flat ragged layers of before, which have a shader of their own in render/index.js
// pitch: from ridge to ridge, in rim radii (not under 0.45: MAX_RINGS). high: how far a ridge stands out. flat: 0 round as a wave .. 1 a wide back and a narrow valley.
// relief: how much steeper it is lit than it is. grain: thumb marks. lobe: how much of a place's own shape stays. amb, sun, fall: the light everywhere, the lamp, how fast it
// fades. ao: how light a valley is. gloss, tight: the shine, and how narrow. rim: light along the edge of a ridge. warm, cool: what the lamp and the shade do to a colour
export const RINGS = {
  a: { name: 'Soft', pitch: 0.62, high: 0.060, flat: 0.45, relief: 1.25, grain: 0.34, lobe: 0.85, amb: 0.34, sun: 1.02, fall: 0.10, ao: 0.64, gloss: 0.13, tight: 9, rim: 0, warm: [1.03, 1, 0.97], cool: [0.97, 0.97, 1.03] },
  b: { name: 'Wet', pitch: 0.54, high: 0.064, flat: 0.5, relief: 1.35, grain: 0.24, lobe: 0.85, amb: 0.30, sun: 1.0, fall: 0.11, ao: 0.66, gloss: 0.42, tight: 34, rim: 0.16, warm: [1.04, 1, 0.97], cool: [0.95, 0.93, 1.06] },
  c: { name: 'Fat', pitch: 0.94, high: 0.120, flat: 0.75, relief: 1.2, grain: 0.30, lobe: 0.9, amb: 0.30, sun: 1.06, fall: 0.10, ao: 0.52, gloss: 0.24, tight: 16, rim: 0.05, warm: [1.11, 1.01, 0.90], cool: [0.86, 0.84, 1.14] },
  // the coils (COIL_VS, COIL_FS): ropes of clay, half round, with a sharp dark crease between them. turn: 1 one rope wound round and round, 0 separate hoops. wander: how far a crease strays, pinch: how
  // far some ropes are squeezed thin somewhere (both in pitches; 2 * wander + pinch stays under 0.85 or creases cross). uneven: how much the ropes differ in height. round: how fully they are lit as round. streak, dent, blot: the skin
  d: { name: 'Coils', coil: true, turn: 0, pitch: 1.1, high: 0.27, wander: 0.21, pinch: 0.34, uneven: 0.45, round: 1.5, lobe: 0.7, amb: 0.22, sun: 1.18, fall: 0.07, ao: 0.05, sheen: 0.05, lamp: -0.3, streak: 0.34, dent: 0.34, blot: 0.6 },
  e: { name: 'Spiral', coil: true, turn: 1, pitch: 1.1, high: 0.27, wander: 0.21, pinch: 0.34, uneven: 0.45, round: 1.5, lobe: 0.7, amb: 0.22, sun: 1.18, fall: 0.07, ao: 0.05, sheen: 0.05, lamp: -0.3, streak: 0.34, dent: 0.34, blot: 0.6 },
};
export const RING_IDS = [...Object.keys(RINGS), 'old'], RING_DEFAULT = 'd';
/** LIVE: the look in use; null is the old one. The stage reads its pitch, the renderer the rest */
export const look = { id: RING_DEFAULT, k: RINGS[RING_DEFAULT] };
export function setRings(id) { if (!RING_IDS.includes(id)) id = RING_DEFAULT; look.id = id; look.k = RINGS[id] || null; return id; }

/** how finely a ring is cut, [round it, from back to front]: the near ones, and the small ones far down (the first stage.ringFar of them) */
export const CUT = [[108, 6], [52, 4]], cutVerts = (c) => c[1] * (c[0] * 2 + 4);
/* f: 0 at the front edge of a ring, 1 at its back edge, even in depth; both are the bottom of a valley. inv: one over the size of the tube there, which is even in depth too, so it
   is also the w of the corner and everything is right in perspective. Rows go from the back to the front and rings from far to near, so a ridge hides the valley behind it without a depth buffer */
export const RIDGE_VS = `layout(location=0) in vec4 aIn; layout(location=1) in vec4 aOut; layout(location=2) in vec4 aShIn; layout(location=3) in vec4 aShOut; layout(location=4) in vec4 aCol; layout(location=5) in vec2 aEx;
uniform vec2 uView; uniform vec3 uMid; uniform vec4 uForm; uniform float uLobe; uniform vec2 uCut; /* uMid: the middle of the rim, its size. uForm: pitch, high, flat, eye */
out vec3 vW; out vec2 vE,vT; out vec2 vU; out vec2 vS; flat out vec4 vC;
vec2 hole(float a, float s, vec4 h){ float y=uLobe*h.y*.5*min(1.,3./max(h.x,1.)), w=h.w*.24*uLobe, p=h.x*a+s, q=floor(h.z*.5)*a+s*3.; return vec2(1.+y*(1.+sin(p))+w*(1.+sin(q)),y*h.x*cos(p)+w*floor(h.z*.5)*cos(q)); }
float high(float f){ float c=cos(3.14159265*f); c*=c; return 1.-c*mix(1.,c,uForm.z); }
void main(){ int N=int(uCut.x)*2+4, row=gl_VertexID/N, j=clamp(gl_VertexID-row*N-1,0,N-3); float a=float(j>>1)/uCut.x*6.2831853, u=float(row+(j&1))/uCut.y; vec2 e=vec2(-sin(a),cos(a)); vE=e; vC=aCol; vU=vec2(a*.63661977,0.); vT=vec2(0.); vS=vec2(0.); vW=vec3(0.);
  if(aCol.a>.5){ vec2 p=aOut.xy+e*aOut.z*1.25*(1.-u); gl_Position=vec4(p.x/uView.x*2.-1.,1.-p.y/uView.y*2.,0.,1.); return; } /* the far end: a flat round patch */
  float iIn=1./aIn.z, f0=(aEx.x<1./2100.?(1./2100.-aEx.x)/(iIn-aEx.x):0.)-.03, f=mix(1.,f0,u), inv=mix(aEx.x,iIn,f); vec2 cI=(aIn.xy-uMid.xy)*iIn, cO=(aOut.xy-uMid.xy)*aEx.x, hI=hole(a,aIn.w,aShIn), hO=hole(a,aOut.w,aShOut), h=mix(hO,hI,f);
  float r=h.x+uForm.y*(1.-high(f)); vec2 P=mix(cO,cI,f)+e*r; vW=vec3(P,uForm.w*(uMid.z*inv-1.)); vU.y=aEx.y+f*uForm.x*.62; vT=vec2(h.y,(hI.x-hO.x+dot(e,cI-cO))/uForm.x); vS=vec2(f,aCol.a);
  vec2 p=uMid.xy+P/inv; float w=inv*uMid.z; gl_Position=vec4(vec2(p.x/uView.x*2.-1.,1.-p.y/uView.y*2.)*w,0.,w); }`;
/* The slope of the wall is kept as two numbers, round the tube (m.x) and along it (m.y), and the normal is -e + round * m.x + along * m.y. The shine compares that with the slope that would throw
   the lamp into the eye, held back (q) so that even a far ridge, which is never steep enough, has its line of light on the shoulder that faces us */
export const RIDGE_FS = `in vec3 vW; in vec2 vE,vT; in vec2 vU; in vec2 vS; flat in vec4 vC; uniform sampler2D uTile; uniform float uCount; uniform vec4 uForm,uLight,uShine; uniform vec3 uLamp,uWarm,uCool; uniform vec2 uSkin; out vec4 o; /* uLight: amb, sun, fall, ao. uShine: gloss, tight, rim, how far q may go. uSkin: relief, grain */
void main(){ if(uCount>.5){ o=vec4(1./32.); return; } if(vC.a>.5){ o=vec4(vC.rgb,1.); return; }
  vec3 t=texture(uTile,vU).rgb; vec2 e=normalize(vE), tg=vec2(-e.y,e.x), g=(t.rg-.5)*uSkin.y; float x=3.14159265*vS.x, s=sin(x), c=cos(x), c2=c*c, up=1.-c2*mix(1.,c2,uForm.z), dp=6.2831853*s*c*mix(1.,2.*c2,uForm.z), wet=vS.y;
  float body=-uForm.y*dp/uForm.x*uSkin.x; float tilt=vT.y*up; tilt=tilt/(1.+1.6*abs(tilt)); vec2 m=vec2(vT.x,body+tilt), ms=m+g*.22; m+=g;
  vec3 n=normalize(vec3(-e+tg*m.x,m.y)), l=uLamp-vW, v=normalize(vec3(-vW.xy,-uForm.w-vW.z)); float far=dot(l,l), side=dot(e,uLamp.xy), lit=(1.+.45*side)/(1.+uLight.z*far); l*=inversesqrt(far); float d=clamp(dot(n,l)*.76+.24,0.,1.)*lit;
  float cave=mix(uLight.w,1.,smoothstep(0.,.75,up)); vec3 col=vC.rgb*mix(uCool,uWarm,smoothstep(.05,.62,d*cave))*(uLight.x+uLight.y*d)*cave*(.93+.14*t.b);
  vec3 h=l+v; float hr=max(dot(h.xy,-e),.12); vec2 q=vec2(dot(h.xy,tg),h.z)/hr; q=q*uShine.w/(uShine.w+abs(q)); vec2 k=ms-q; k.x*=.55; float gl=exp(-uShine.y*dot(k,k))*up*lit*(uShine.x+wet*.10)*clamp(1.+1.7*side,.3,1.9); /* side: the wall the lamp leans to shines most */
  col+=mix(vC.rgb,vec3(1.,.93,.86),.55)*gl; float ed=1.-clamp(dot(n,v),0.,1.); ed*=ed; col+=vC.rgb*(uShine.z*ed*ed*up*3.); col/=max(1.,max(col.r,col.g)); /* too bright: keep the colour, or orange turns to the yellow of acid */ o=vec4(col,1.); }`;

/* ---- the coils. A rope lies between two creases. Where a crease runs, and how deep it is, is a curve round the tube made from the crease's own random number, the same for the rope on either side of it, so
   it belongs to the clay and only comes nearer. Across a rope its height is abs(sin), which is a half circle: round on top, and straight down into the crease. The middle of the tube and its width are looked
   up by depth (uBend, every half rim radius from 1 in front of the rim), so ropes that stray still meet. Corners in the order of the ridges above */
export const COIL_CUT = [[104, 9], [56, 5]], BENDS = 36;
export const COIL_VS = `layout(location=0) in vec4 aIn; layout(location=1) in vec4 aOut; layout(location=2) in vec4 aShIn; layout(location=3) in vec4 aShOut; layout(location=4) in vec4 aCol; layout(location=5) in vec2 aEx; layout(location=6) in vec3 aRope;
uniform vec2 uView,uCut; uniform vec3 uMid,uBend[${BENDS}]; uniform vec4 uForm,uWild; uniform float uLobe; /* uForm: pitch, high, turn, eye. uWild: wander, pinch, uneven. aEx: how far down its back crease is, where its front is on the skin. aRope: the random numbers of the crease in front, its own, the next. aOut.xyz: its colour far down */
out vec3 vW,vD,vS; out vec2 vE,vT,vU; flat out vec4 vC;
float hole(float a, float s, vec4 h){ return 1.+uLobe*(h.y*.5*min(1.,3./max(h.x,1.))*(1.+sin(h.x*a+s))+h.w*.12*(1.+sin(floor(h.z*.5)*a+s*3.))); }
vec3 crease(float a, float r){ vec3 p=vec3(a+r*6.2832,2.*a+r*41.,3.*a+r*97.); float k=uWild.y*step(.45,fract(r*13.7)), b=.5+.5*cos(a+r*29.), b2=b*b; return vec3(uWild.x*dot(sin(p),vec3(.5,.32,.18))+k*b2*b2*b,uWild.x*dot(cos(p),vec3(.5,.64,.54))-k*2.5*b2*b2*sin(a+r*29.),uForm.y*(1.-uWild.z*.5+uWild.z*fract(r*7.3))); } /* where, its slope round the tube, how deep */
vec3 bend(float d){ float i=clamp((d+1.)*2.,0.,${BENDS - 1}.-.001); int k=int(i); return mix(uBend[k],uBend[k+1],i-float(k)); }
void main(){ int N=int(uCut.x)*2+4, row=gl_VertexID/N, j=clamp(gl_VertexID-row*N-1,0,N-3); float t=float(j>>1)/uCut.x, a=t*6.2831853, u=1.-float(row+(j&1))/uCut.y; vec2 e=vec2(-sin(a),cos(a)); vE=e; vC=aCol; vU=vT=vec2(0.); vS=vW=vD=vec3(0.);
  if(aCol.a>.5){ vec2 p=aOut.xy+e*aOut.z*1.4*u; gl_Position=vec4(p.x/uView.x*2.-1.,1.-p.y/uView.y*2.,0.,1.); return; }
  float T=uForm.z*t, pit=uForm.x; vec3 w0=crease(a,aRope.x), w1=crease(a,aRope.y); if(uForm.z>.5){ w0=mix(w0,w1,t); w1=mix(w1,crease(a,aRope.z),t); }
  float c0=aEx.x+pit*(w0.x+T-1.), th=pit*(1.+w1.x-w0.x), dm=c0+th*.5; vec3 M=bend(dm), M2=bend(dm+.5)-bend(dm-.5); float sn=th/(w0.z+w1.z)*((dot(M.xy,e)+M.z)/max(uForm.w+dm,.15)-dot(M2.xy,e)), fe=min(1.03,.57+.5*sn/sqrt(1.+sn*sn)); /* fe: where the back of the rope drops out of sight; nothing past it is drawn, or it would show through at the join of a spiral */
  float f=mix(-.03,fe,.5-.5*cos(3.14159265*u)), d=max(c0+f*th,-.95); f=(d-c0)/th;
  float up=sqrt(max(0.,4.*f*(1.-f))), hi=mix(w0.z,w1.z,f), g=clamp((d-aEx.x)/pit+1.,-1.,3.), rr=mix(fract(aRope.y*31.7),fract(aRope.z*31.7),T);
  vec3 B=bend(d), B2=(bend(d+.25)-bend(d-.25))*2.; float r=B.z*(g>0.&&aShOut!=aShIn?mix(hole(a,aOut.w,aShOut),hole(a,aIn.w,aShIn),min(g,1.)):hole(a,mix(aOut.w,aIn.w,g),aShIn))+hi*(1.-up)+((rr-.5)*.05+.035*sin(2.*a+rr*19.)+.02*sin(5.*a+rr*47.))*up; vec2 P=B.xy+e*r; float nr=uForm.w+c0-th*.5; vec3 Bn=bend(c0-th*.5); float seen=(dot(Bn.xy,e)+Bn.z)/max(nr,.05)*(uForm.w+d)-dot(B.xy,e)-B.z-hi*(1.-up);
  vW=vec3(P,d); vT=vec2(mix(w0.y,w1.y,f)*pit,dot(e,B2.xy)+B2.z); vU=vec2(t,aEx.y+(d-aEx.x+pit)*.5); vS=vec3(f,min(2.*hi/th,1.),nr>.12?clamp(seen*nr/th,-1.,1.)+smoothstep(.5,.12,nr):1.); vD=aOut.xyz;
  float w=(uForm.w+d)/uForm.w; vec2 p=uMid.xy+P*uMid.z/w; gl_Position=vec4(vec2(p.x/uView.x*2.-1.,1.-p.y/uView.y*2.)*w,0.,w); }`;
/* vS.z: how far a spot is, as we see it, from the edge of the rope in front, 0 there and 1 on the back of its own rope: that rope hides the crease itself, so its shadow is laid on here.
   q: 1 at the front crease, 0 on the back of the rope, -1 at the rear crease. The normal of a half circle needs no steep slope: -e * up, and q along the tube */
export const COIL_FS = `in vec3 vW,vD,vS; in vec2 vE,vT,vU; flat in vec4 vC; uniform sampler2D uTile; uniform float uCount,uSheen; uniform vec4 uForm,uLight,uSkin; uniform vec3 uLamp; out vec4 o; /* uLight: amb, sun, fall, ao. uSkin: streak, dent, blot, round */
void main(){ if(uCount>.5){ o=vec4(1./32.); return; } if(vC.a>.5){ o=vec4(vC.rgb,1.); return; }
  if(uForm.z>.5&&vU.x>.9&&vS.z<-.02) discard; /* where a spiral meets itself a bend pushes what is hidden across the join; cut, it still leaves a small dark nick */
  float q=clamp(1.-2.*vS.x,-1.,1.), up=sqrt(1.-q*q), calm=mix(.6,1.,smoothstep(0.,1.2,abs(vW.z))); vec2 e=normalize(vE), tg=vec2(-e.y,e.x);
  vec3 s=texture(uTile,vec2(vU.x*5.,vU.y*11.+vU.x*2.+.45*sin(vU.x*12.5663706+vU.y*6.2831853))).rgb, t=texture(uTile,vec2(vU.x*3.,vU.y)).rgb; /* s: drawn out round the tube, the strokes of a brush; t: dents and blotches */
  float k=vS.y*uSkin.w*q; vec3 n=normalize(vec3(-e*(up+.04)+tg*(k*vT.x+((t.r-.5)*uSkin.y+(s.r-.5)*uSkin.x*.3)*calm),-k+vT.y*up*.6+((s.g-.5)*uSkin.x+(t.g-.5)*uSkin.y)*calm));
  vec3 l=uLamp-vW, v=normalize(vec3(-vW.xy,-uForm.w-vW.z)); float far=dot(l,l), lit=(1.+.22*dot(e,uLamp.xy))/(1.+uLight.z*far); l*=inversesqrt(far);
  float d=clamp(dot(n,l)*.72+.28,0.,1.); d*=d*lit; float turn=smoothstep(-.05,.6,dot(n,v)), near=smoothstep(.2,-.7,vW.z), cave=mix(uLight.w,1.,.7*smoothstep(0.,mix(.5,.3,near),up)+.3*smoothstep(.2,mix(1.,.6,near),up))*mix(.38,1.,max(turn,near*.8))*mix(.10,1.,smoothstep(-.03,.45,vS.z));
  vec3 c=mix(vD,vC.rgb,exp(-.2*max(vW.z,0.))); c*=mix(vec3(1.),mix(vec3(.84,.80,.86),vec3(1.10,1.06,.98),smoothstep(.25,.8,t.b)),uSkin.z); c*=1.+((s.b-.5)*uSkin.x*.7-uSkin.y*.5*smoothstep(.30,.12,t.b))*calm;
  float gl=clamp(dot(n,normalize(l+v)),0.,1.); gl*=gl; gl*=gl; gl*=gl; c=(c*(uLight.x+uLight.y*d)+vC.rgb*gl*lit*uSheen)*cave; float top=max(c.r,max(c.g,c.b)); if(top>.65) c*=(1.-.35*exp((.65-top)/.35))/top; /* never flat where it is brightest */ o=vec4(c,1.); }`;
