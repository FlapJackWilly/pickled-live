// The Film Room's rooms: a theater, a pro film room and the PB1 arena. Each is a set of photographs of light, one per group of
// lamps and one for the film's own light. They're added up live, tinted by whatever the film is showing right now.
window.PB1Rooms = (() => {
"use strict";
const calm = matchMedia("(prefers-reduced-motion:reduce)").matches, clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), ramp = (t, a, b) => clamp((t - a) / (b - a)), soft = x => x * x * (3 - 2 * x), mix = (a, b, x) => a + (b - a) * x;
const PA = .46, PB = 1.42, FH = .5625, PH = PA + FH + PB, VER = "?v=1";
// low: lights while the film plays. up: while it's stopped. on: seconds the screen takes to wake after the walk in.
const ROOM = { pro: { name: "Pro room", low: [.11, .5, .6], up: [.75, 1, 1], on: 2.3, wake: .35, mirror: 0, h: 3 }, theater: { name: "Theater", low: [.11, .5, 0], up: [.62, 1, 0], on: 2.6, wake: 1, mirror: 0, h: 2 }, arena: { name: "PB1 arena", low: [.09, .1, .85], up: [.34, .75, 1.2], on: 1.5, wake: .1, mirror: 1, h: 3 } };
const VS = `#version 300 es
in vec2 p;out vec2 s;void main(){s=p*.5+.5;gl_Position=vec4(p,0,1);}`, FS = `#version 300 es
precision highp float;in vec2 s;out vec4 o;
uniform vec2 view;uniform vec4 box;uniform sampler2D walk,h0,h1,h2,sl,ra,rb,film;uniform vec3 k,z[6];uniform float useWalk,screenOn,mirror,time,lum;
const float PA=.46,FH=.5625,PH=2.4425;
vec3 L(vec3 c){return pow(c,vec3(2.2));}
vec3 tone(vec3 x){const float a=.44;return mix(x,a+(1.-a)*(1.-exp(-(x-a)/(1.-a))),step(a,x));}
vec3 G(vec3 x){x=clamp(x,0.,1.);return mix(12.92*x,1.055*pow(x,vec3(1./2.4))-.055,step(.0031308,x));}
vec3 F(vec2 u,float l){return pow(textureLod(film,u,l).rgb,vec3(2.2));}
float rnd(vec2 c){return fract(sin(dot(c,vec2(12.9898,78.233))+time)*43758.5453);}
void main(){
  vec2 px=vec2(s.x,1.-s.y)*view,q=(px-box.xy)/box.z,uv=vec2((q.x+.5)/2.,(q.y+PA)/PH);   // film-widths from the film's top left
  vec3 r0=texture(ra,uv).rgb,r1=texture(rb,uv).rgb,room=4.*(L(texture(h0,uv).rgb)*k.x+L(texture(h1,uv).rgb)*k.y+L(texture(h2,uv).rgb)*k.z);
  vec3 tint=z[0]*r0.r+z[1]*r0.g+z[2]*r0.b+z[3]*r1.r+z[4]*r1.g+z[5]*r1.b;vec2 f=vec2(q.x,q.y/FH);
  if(mirror>0.){vec2 m=vec2(q.x,(1.3625-q.y)/FH);float w=smoothstep(-.02,.02,m.x)*smoothstep(1.02,.98,m.x)*smoothstep(-.04,.05,m.y)*smoothstep(1.03,.98,m.y);vec2 j=vec2(.004,.012);tint=mix(tint,F(m,2.4)*.4+(F(m+j,2.4)+F(m-j,2.4))*.3,w*.92);}
  vec3 sum=room+L(texture(sl,uv).rgb)*tint*screenOn;float e=length(max(max(-f,f-1.),0.)*vec2(1.,FH));bool inside=e==0.;
  if(!inside)sum+=(F(clamp(f,.02,.98),5.)*.6+vec3(lum)*.1)*exp(-e*11.)*.07*screenOn;
  vec3 c=G(inside?tone(room)*.9:tone(sum));if(useWalk>0.)c=mix(c,texture(walk,uv).rgb,useWalk);
  o=vec4(c+(rnd(px)-.5)*.012,1);
}`;
let gl, cv, pr, T, blank, U = {}, tex = null, look = "pro", room = ROOM.pro, phase = "off", t0 = 0, now = 0, last = 0, lift = 0, cheer = 0, B = { x: 0, y: 0, w: 1, h: 1 }, done = null, token = 0, zones = new Float32Array(18), lum = 0, src = () => null, stopped = () => false, blind = false, skipIt = false;
const plates = {}, walks = {}, UNITS = ["walk", "h0", "h1", "h2", "sl", "ra", "rb", "film"];
const c2 = document.createElement("canvas"); c2.width = 400; c2.height = 225; const g2 = c2.getContext("2d"), eye = document.createElement("canvas"); eye.width = 24; eye.height = 16; const ge = eye.getContext("2d", { willReadFrequently: true });
function start(canvas) {
  cv = canvas; gl = cv.getContext("webgl2", { antialias: false, alpha: false }); if (!gl) return false;
  const sh = (t, s) => { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); return x; }; pr = gl.createProgram(); gl.attachShader(pr, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(pr); if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) return false; gl.useProgram(pr);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); const a = gl.getAttribLocation(pr, "p"); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
  U = {}; UNITS.forEach((n, i) => gl.uniform1i(u(n), i)); T = { walk: newTex(), film: newTex() }; blank = newTex(); gl.bindTexture(gl.TEXTURE_2D, T.film); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); cv.addEventListener("webglcontextlost", e => { e.preventDefault(); phase = "off"; for (const k in plates) delete plates[k]; }); cv.addEventListener("webglcontextrestored", () => { if (start(cv)) { load(look).then(p => { tex = p; phase = "room"; t0 = now - 9; }); } }); requestAnimationFrame(frame); return true;
}
const u = n => U[n] ||= gl.getUniformLocation(pr, n);
const newTex = () => { const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([0, 0, 0, 255])); for (const [a, b] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, a, b); return t; };
const put = (i, t, s) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t); if (s) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, s); };
const img = s => new Promise((ok, no) => { const i = new Image(); i.onload = () => (i.decode ? i.decode() : Promise.resolve()).then(() => ok(i), () => ok(i)); i.onerror = no; i.src = `rooms/${s}${VER}`; });
const load = n => plates[n] ||= (async () => { try { const names = [...["h0", "h1", "h2"].slice(0, ROOM[n].h), "sl", "ra", "rb"], got = await Promise.all(names.map(x => img(`${n}-${x}.webp`))), t = {}; gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE); names.forEach((x, i) => { t[x] = newTex(); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, got[i]); }); return t; } catch (e) { delete plates[n]; throw e; } })();
const walkOf = n => walks[n] ||= (() => { const v = document.createElement("video"); v.muted = v.playsInline = true; v.setAttribute("muted", ""); v.setAttribute("playsinline", ""); v.preload = "auto"; v.src = `rooms/${n}-walk.mp4${VER}`; return v; })();
// Walks in, wakes the screen, then resolves. `fast` changes the room around you without the walk.
async function enter(n, fast) {
  const me = ++token; done?.(false); done = null; if (!ROOM[n]) n = "pro"; skipIt = false; const w = fast || calm ? null : walkOf(n); w?.load(); let p; try { p = await load(n); } catch { if (me === token) { phase = "off"; } return false; } if (me !== token) return false;
  let walked = false; if (w) try { await Promise.race([w.play().then(() => { walked = true; }), new Promise((_, no) => setTimeout(no, 5000))]); } catch {} if (me !== token) return false;
  look = n; room = ROOM[n]; tex = p; phase = walked && !skipIt ? "walk" : "room"; t0 = now - (fast || calm || skipIt ? room.wake + room.on + .1 : 0); return new Promise(ok => { done = ok; });
}
function skip() { skipIt = true; if (!tex || phase === "off") return; walks[look]?.pause(); phase = "room"; t0 = now - room.wake - room.on - .1; }
// What the screen itself shows while it wakes. After that, the real video takes its place.
function picture(t, wake) {
  const W = 400, H = 225, v = src(), film = v && !blind && v.readyState >= 2; g2.globalAlpha = 1; g2.fillStyle = "#000"; g2.fillRect(0, 0, W, H); if (t < 0) return;
  const still = () => { if (film) { const r = (v.videoWidth || 16) / (v.videoHeight || 9), w = Math.min(W, H * r), h = w / r; try { g2.drawImage(v, (W - w) / 2, (H - h) / 2, w, h); } catch {} } };
  if (t >= room.on) { if (film) still(); else if (wake) { g2.fillStyle = "#5c6270"; g2.fillRect(0, 0, W, H); } return; }
  if (look === "pro") { still(); if (!film) { g2.fillStyle = "#07090b"; g2.fillRect(0, 0, W, H); } const nx = 8, ny = 5, w = W / nx, h = H / ny; for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) { const a = t - (.08 + Math.abs(x - 3.5) * .16 + Math.abs(y - 2) * .13 + ((x * 7 + y * 13) % 5) * .05); if (a < 0) g2.fillStyle = "#000"; else if (a < .32) g2.fillStyle = `rgba(226,238,255,${(1 - a / .32) * .95})`; else continue; g2.fillRect(x * w, y * h, w + 1, h + 1); } const e = 1 - ramp(t, 1.4, 2.2); if (e > 0) { g2.fillStyle = `rgba(0,0,0,${e * .9})`; for (let x = 1; x < nx; x++) g2.fillRect(x * w - .7, 0, 1.4, H); for (let y = 1; y < ny; y++) g2.fillRect(0, y * h - .7, W, 1.4); } }
  else if (look === "theater") { const x = mix(-100, W + 100, ramp(t, .1, 1.9)), l = g2.createLinearGradient(x - 130, 0, x + 60, 0); l.addColorStop(0, "#6d5a45"); l.addColorStop(.72, "#fff4e2"); l.addColorStop(1, "#231c15"); g2.globalAlpha = soft(ramp(t, .1, .7)) * (1 - soft(ramp(t, 1.75, 2.2))); g2.fillStyle = l; g2.font = "italic 900 85px 'Barlow Condensed','Arial Narrow',sans-serif"; g2.textAlign = "center"; g2.textBaseline = "middle"; g2.fillText("PB1", W / 2, H / 2 + 4); g2.globalAlpha = soft(ramp(t, 2.05, 2.6)); still(); g2.globalAlpha = 1; }
  else { const x = W * (1 - (1 - ramp(t, 0, .55)) ** 4) / 2, y = Math.max(1, H / 2 * (1 - (1 - ramp(t, .22, .8)) ** 4)); g2.save(); g2.beginPath(); g2.rect(W / 2 - x, H / 2 - y, x * 2, y * 2); g2.clip(); still(); g2.fillStyle = `rgba(232,255,140,${1 - soft(ramp(t, .25, 1.1))})`; g2.fillRect(0, 0, W, H); g2.restore(); }
}
let wakeOn = null;                                                       // a 2D canvas over the film, only while the screen wakes
function frame(ts) {
  requestAnimationFrame(frame); const dt = Math.min(.05, (ts - last) / 1000 || 0); last = ts; now += dt; if (document.hidden || !tex || phase === "off" || !cv.isConnected) return;
  const w = cv.clientWidth, h = cv.clientHeight, d = Math.min(devicePixelRatio || 1, 2), W = Math.round(w * d), H = Math.round(h * d); if (!W || !H) return; if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; gl.viewport(0, 0, W, H); }
  const wv = walks[look]; let useWalk = 0; if (phase === "walk") { useWalk = 1; if (wv.readyState >= 2) put(0, T.walk, wv); if (wv.ended || wv.currentTime >= wv.duration - .02) { phase = "room"; t0 = now; } }
  const t = phase === "room" ? now - t0 : -1, st = t - room.wake; if (phase === "room" && wv && (wv.ended || wv.currentTime >= wv.duration - .02)) useWalk = 1 - ramp(t, 0, .25);
  if (phase === "room" && st >= room.on && done) { const f = done; done = null; f(true); } const waking = phase === "room" && !!done; picture(phase === "room" ? st : -1, !waking); put(7, T.film, c2); gl.generateMipmap(gl.TEXTURE_2D); if (wakeOn) { const g = wakeOn.getContext("2d"); g.drawImage(c2, 0, 0, wakeOn.width, wakeOn.height); }
  let px = null; try { ge.drawImage(c2, 0, 0, 24, 16); px = ge.getImageData(0, 0, 24, 16).data; } catch { blind = true; c2.width = 400; }
  if (px) { const a = new Float32Array(18), m = [0, 0, 0]; for (let y = 0; y < 16; y++) for (let x = 0; x < 24; x++) { const z = (y >> 3) * 3 + (x >> 3), i = (y * 24 + x) * 4; for (let q = 0; q < 3; q++) a[z * 3 + q] += (px[i + q] / 255) ** 2.2 / 64; } for (let i = 0; i < 18; i++) m[i % 3] += a[i] / 6; for (let i = 0; i < 18; i++) zones[i] += (mix(a[i], m[i % 3], .3) - zones[i]) * .5; lum = (m[0] + m[1] + m[2]) / 3; }
  lift += ((!done && phase === "room" && stopped() ? 1 : 0) - lift) * Math.min(1, dt * 2.6); cheer = Math.max(0, cheer - dt / 1.6); const dim = soft(ramp(t, .1, look === "theater" ? 1.7 : 1.3)), k = [0, 1, 2].map(i => { const b = mix(1, room.low[i], dim); return mix(b, Math.max(b, room.up[i]), lift) + (i < 2 ? cheer * (.35 + .3 * Math.sin(cheer * 34 + i * 2.1)) * .8 : 0); });
  put(0, T.walk); put(1, tex.h0); put(2, tex.h1); put(3, tex.h2 || blank); put(4, tex.sl); put(5, tex.ra); put(6, tex.rb);
  gl.uniform2f(u("view"), w, h); gl.uniform4f(u("box"), B.x, B.y, B.w, B.h); gl.uniform3f(u("k"), ...k); gl.uniform3fv(u("z"), zones); gl.uniform1f(u("useWalk"), useWalk); gl.uniform1f(u("screenOn"), phase === "room" ? 1 : 0); gl.uniform1f(u("mirror"), room.mirror && !blind && src() ? 1 : 0); gl.uniform1f(u("time"), now % 7); gl.uniform1f(u("lum"), lum); gl.drawArrays(gl.TRIANGLES, 0, 3);
}
return { ROOM, PA, PB, FH, PH, start, enter, skip, box: b => { B = b; }, film: f => { src = f; }, stopped: f => { stopped = f; }, wake: c => { wakeOn = c; }, cheer: () => { cheer = 1; }, blind: b => { blind = b; }, get look() { return look; }, get phase() { return phase; }, get err() { return gl?.getError(); } };
})();
