// PB1 on the web: the arena. The big moments and the live scoreboard, drawn on the graphics chip.
// It sits on top of show.js: if a phone can't do this, show.js plays its own version, and pages never notice.
// The stage: the arena with each group of lamps on its own dimmer, a big screen that lights and reflects in the court,
// and the court from above with heat, flames, spotlights and rings of light. Everything a moment needs, nothing about scores.
(() => {
"use strict";
if (!window.Show || window.PB1Arena) return;
const BASE = (document.currentScript?.src || "").replace(/[^/]*$/, "") + "arena/";
let Stage = null, failed = false;
// On a computer the court lies on its side: you on the left, them on the right.
const side = matchMedia("(min-width:1000px) and (min-height:521px) and (min-aspect-ratio:11/10)");
const build = () => {
const $ = q => document.querySelector(q), calm = false, clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), mix = (a, b, x) => a + (b - a) * x;
const st = document.createElement("div"); st.id = "pbstage"; st.hidden = true; st.innerHTML = `<canvas id="pbgl" aria-hidden="true"></canvas><div id="pbshow" role="status"></div><canvas id="pbfx" aria-hidden="true"></canvas>`; document.body.appendChild(st);
const cv = $("#pbgl"), fx = $("#pbfx"), words = $("#pbshow"), f2 = fx.getContext("2d"), scr = document.createElement("canvas"); scr.width = 768; scr.height = 432; const sg = scr.getContext("2d");
const PA = .46, PB = 1.42, FH = .5625, PH = PA + FH + PB;
const L = { court: 0, rig0: 0, rig1: 0, rig2: 0, edge: 0, crowd: 0, screen: 1, tint: [1, 1, 1], flash: 0, flashC: [.83, .96, .24], heatT: 0, heatU: 0, smokeT: 0, smokeU: 0, spot: 0, spotY: .75, beat: 0, shade: 0, dim: 0, gold: 0, winT: 0, winU: 0 };
const rings = []; let W = 1, H = 1, B = {}, t0 = performance.now(), paint = null, bits = [], shake = 0, slow = 0, q = 1.75, qw = 1, heavy = 0;        // a full-width court has four times the dots, so it starts softer and eases off if it has to
const VS = `#version 300 es
in vec2 p;out vec2 s;void main(){s=p*.5+.5;gl_Position=vec4(p,0,1);}`, FS = `#version 300 es
precision highp float;in vec2 s;out vec4 o;
uniform vec2 view;uniform vec4 box;uniform sampler2D c0,r0,r1,r2,ed,cr,sl,film;uniform float T,court,rig0,rig1,rig2,edge,crowd,screen,flash,dim,gold,spot,spotY,beat,shade;uniform vec3 tint,flashC;uniform vec4 heat;uniform vec2 win;uniform float wide;uniform vec4 ring[4];uniform vec3 ringC[4];
const float PA=.46,FH=.5625,PH=2.4425;
vec3 lin(vec3 c){return pow(c,vec3(2.2));}
vec3 tone(vec3 x){const float a=.44;return mix(x,a+(1.-a)*(1.-exp(-(x-a)/(1.-a))),step(a,x));}
vec3 gam(vec3 x){x=clamp(x,0.,1.);return mix(12.92*x,1.055*pow(x,vec3(1./2.4))-.055,step(.0031308,x));}
float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float a=.5,v=0.;for(int i=0;i<5;i++){v+=a*n(p);p=mat2(1.6,1.2,-1.2,1.6)*p;a*=.5;}return v;}
vec3 F(vec2 u,float l){return lin(textureLod(film,u,l).rgb);}
// x across 0..1, y up from the base, both in units of the stage's width
vec3 flames(float x,float y,float k){
  if(k<.01)return vec3(0);float e=abs(x-.5)*2.,rise=(.16+.5*k)*(.62+.62*e*e)+.06*sin(T*2.3+x*9.);
  vec2 p=vec2(x*3.4,y*2.5-T*1.55);float w=fbm(p*1.1+vec2(0,T*.25));float v=fbm(p*1.7+vec2(w*1.5-.7,w*.9));
  float d=v*1.55+.18-y/max(rise,.02);float i=smoothstep(.02,.95,d);float core=smoothstep(.55,1.35,d+.12*w);
  vec3 c=vec3(1.7,.34,.03)*i*i+vec3(1.5,.95,.18)*pow(i,4.)+vec3(1.1,1.,.7)*core*.8;return c*min(1.,k*1.5);
}
float sparks(vec2 u,float k){float a=0.;for(int j=0;j<3;j++){float z=7.+float(j)*4.;vec2 q=vec2(u.x*z+sin(u.y*5.+T+float(j)*2.)*.35,u.y*z-T*(1.6+float(j)*.7));vec2 c=floor(q);float r=h(c+float(j)*17.);vec2 f=fract(q)-.5-vec2(h(c+3.1)-.5,h(c+7.7)-.5)*.6;a+=step(1.-.16*k,r)*smoothstep(.085,.0,length(f*vec2(1.,.6)))*(.5+.5*sin(T*18.+r*90.));}return a;}
vec3 smoke(float x,float y,float k){if(k<.01)return vec3(0);float v=fbm(vec2(x*2.6+sin(y*3.+T)*.2,y*2.2-T*.7));return vec3(.55,.62,.8)*smoothstep(.35,.85,v+.35-y*.9)*k*.55;}
void main(){
  vec2 px=vec2(s.x,1.-s.y)*view;vec3 col=vec3(0);float a=view.x;
  if(court>0.){                                                       // from above
    float fx=px.x/a,y=px.y/view.y,top=wide>.5?step(.5,fx):step(y,.5),ht=top>.5?heat.x:heat.y,sm=top>.5?heat.z:heat.w;float hw=wide>.5?a*.5:a,lx=wide>.5?fract(fx*2.):fx,up=(wide>.5?1.-y:top>.5?.5-y:1.-y)*view.y/hw;
    vec2 u=vec2(px.x/a,y);if(ht>.01){float w=n(vec2(u.x*14.,up*12.-T*5.));u+=vec2(w-.5,0.)*.013*ht*exp(-up*1.5);}
    float iw=a*1.1128,ih=max(iw*1.947,view.y*1.01);iw=ih/1.947;float il=a*1.01,iv=max(view.y*1.01,il/1.947);vec3 c=lin(texture(c0,wide>.5?vec2(.5+(u.y-.5)*view.y/iv,.5-(u.x-.5)*a/il):vec2(.5+(u.x*a-a*.5)/iw,.5+(u.y-.5)*view.y/ih)).rgb);
    float g=dot(c,vec3(.3,.6,.1));c=mix(c,vec3(g*1.5,g*.22,g*.035)+vec3(.07,.008,.0),min(1.,ht*(1.35-.45*up)));
    vec2 q=wide>.5?vec2(fx-(.25+(.74-spotY)*1.064),(y-.5)*view.y/a)*1.7:vec2(px.x/a-.5,(px.y-view.y*spotY)/a);float sp=smoothstep(.62,.12,length(q*vec2(1.,1.15)));c*=mix(1.,.035+sp*(1.45+.35*beat),spot);
    float wn=top>.5?win.x:win.y;c=mix(c,vec3(.42,.6,.03)*(.55+g*3.),wn*.75);
    c+=flames(lx,up,ht)+vec3(2.2,.8,.15)*sparks(vec2(lx,up),ht)*ht+smoke(lx,up,sm);
    for(int i=0;i<4;i++){float r=ring[i].z;if(ring[i].w>0.){float d=length(px-ring[i].xy)/hw;c+=ringC[i]*ring[i].w*(smoothstep(.09,0.,abs(d-r))*.9+smoothstep(r,0.,d)*.18);}}
    col+=c*court;
  }
  if(court<1.){                                                       // the arena
    vec2 qf=(px-box.xy)/box.z,uv=vec2((qf.x+.5)/2.,(qf.y+PA)/PH);vec3 warm=mix(vec3(1),vec3(1.9,1.12,.32),gold);
    vec3 rm=4.*((lin(texture(r0,uv).rgb)*rig0+lin(texture(r1,uv).rgb)*rig1+lin(texture(r2,uv).rgb)*rig2)*tint*warm+lin(texture(ed,uv).rgb)*edge*mix(vec3(1),vec3(1.3,.72,.2),gold)+lin(texture(cr,uv).rgb)*crowd);
    vec2 f=vec2(qf.x,qf.y/FH);vec3 avg=F(vec2(.5),9.);vec2 m=vec2(qf.x,(1.3625-qf.y)/FH);float w=smoothstep(-.02,.02,m.x)*smoothstep(1.02,.98,m.x)*smoothstep(-.04,.05,m.y)*smoothstep(1.03,.98,m.y);vec2 j=vec2(.004,.012);
    vec3 tn=mix(avg,F(m,2.8)*.4+(F(m+j,2.8)+F(m-j,2.8))*.3,w*.92);vec3 sum=rm+lin(texture(sl,uv).rgb)*tn*screen*1.6;
    float e=length(max(max(-f,f-1.),0.)*vec2(1.,FH));bool inside=e==0.;if(!inside)sum+=F(clamp(f,.02,.98),6.)*exp(-e*9.)*.3*screen;
    vec3 c=inside?F(f,0.)*screen+tone(rm)*.55:tone(sum);c*=1.-shade*.8*smoothstep(1.34,1.44,qf.y);col+=c*(1.-court);
  }
  col+=flashC*flash;col*=1.-dim;col=gam(court>0.?tone(col):col);o=vec4(col+(h(px+T)-.5)*.014,1);
}`;
const gl = cv.getContext("webgl2", { alpha: false, antialias: false, powerPreference: "high-performance" }), U = {}, u = k => U[k] ||= gl.getUniformLocation(pr, k); let pr;
if (gl) { const sh = (t, s) => { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(x)); return x; }; pr = gl.createProgram(); gl.attachShader(pr, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(pr); gl.useProgram(pr); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); const a = gl.getAttribLocation(pr, "p"); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0); }
const names = ["court", "rig0", "rig1", "rig2", "edge", "crowd", "sl"], units = ["c0", "r0", "r1", "r2", "ed", "cr", "sl", "film"];
const tex = (i, src, mip) => { const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t); if (src) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src); for (const [k, v] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, mip ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, k, v); gl.uniform1i(u(units[i]), i); return t; };
const img = s => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = BASE + s; });
const ready = (async () => { if (!gl) throw Error("no webgl2"); const got = await Promise.all(names.map(n => img(`${n}.webp`))); { gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE); names.forEach((_, i) => tex(i, got[i])); tex(7, scr, true); } fit(); })();
function fit() { W = st.clientWidth; H = st.clientHeight; if (!W || !H) return; const d = Math.min(devicePixelRatio || 1, side.matches && st.classList.contains("under") ? qw : q); cv.width = W * d; cv.height = H * d; gl?.viewport(0, 0, cv.width, cv.height); const e = Math.min(devicePixelRatio || 1, 2); fx.width = W * e; fx.height = H * e; const sw = Math.max(W / 2, H / PH, W < H ? W * .887 : 0), y = Math.max(H - (FH + PB) * sw, Math.min(PA * sw, H * .19)); B = { x: (W - sw) / 2, y, w: sw, h: sw * FH }; }
new ResizeObserver(fit).observe(st); addEventListener("resize", fit);
// Paper, embers and steam: small things that move over everything.
function bit(o) { if (bits.length < 420) bits.push({ a: 1, r: Math.random() * 7, vr: (Math.random() - .5) * 9, p: Math.random() * 7, vp: 4 + Math.random() * 9, t: 0, ...o }); }
function confetti(n, cols, from) { if (calm) return; for (let i = 0; i < n; i++) { const side = i % 2 ? 1 : -1, s = W * (1.5 + Math.random() * 1.7), up = .9 + Math.random() * .75; bit(from ? { kind: "paper", x: from[0], y: from[1], vx: (Math.random() - .5) * s, vy: -s * up * .75, c: cols[i % cols.length], w: 7 + Math.random() * 7, h: 10 + Math.random() * 9, life: 4 } : { kind: "paper", x: side > 0 ? W + 8 : -8, y: H * .62, vx: -side * s * .62, vy: -s * up, c: cols[i % cols.length], w: 7 + Math.random() * 7, h: 10 + Math.random() * 9, life: 5 }); } }
function burst(x, y, n, cols, far = 1) { if (calm) return; for (let i = 0; i < n; i++) { const a = Math.random() * 7, v = W * far * (.3 + Math.random() * 1.2); bit({ kind: "spark", x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, c: cols[i % cols.length], w: 1.5 + Math.random() * 2.5, life: .35 + Math.random() * .5 }); } }
function flecks(n) { if (calm) return; for (let i = 0; i < n; i++) bit({ kind: "fleck", x: Math.random() * W, y: H * (.3 + Math.random() * .8), vx: (Math.random() - .5) * 14, vy: -14 - Math.random() * 34, c: "#ffe2a0", w: 1 + Math.random() * 1.7, life: 2 + Math.random() * 3 }); }
function draw(dt) {
  const d = fx.width / W, g = f2; g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, W, H);
  bits = bits.filter(b => { b.t += dt; if (b.t > b.life || b.y > H + 30) return false; const k = 1 - b.t / b.life; if (b.kind === "paper") { b.vy += H * .95 * dt; const drag = Math.exp(-dt * 1.5); b.vx *= drag; b.vy = b.vy > 0 ? Math.min(b.vy, H * .2 + b.w * 5) : b.vy * drag; b.x += (b.vx + Math.sin(b.t * 3 + b.p) * 24) * dt; b.y += b.vy * dt; b.r += b.vr * dt * .6; b.p += b.vp * dt; const f = Math.cos(b.p); g.save(); g.translate(b.x, b.y); g.rotate(b.r); g.scale(1, f); g.globalAlpha = Math.min(1, k * 3); g.fillStyle = b.c; g.fillRect(-b.w / 2, -b.h / 2, b.w, b.h); g.globalAlpha *= .42 * Math.abs(f); g.fillStyle = f > 0 ? "#fff" : "#000"; g.fillRect(-b.w / 2, -b.h / 2, b.w, b.h); g.restore(); }
    else { b.x += b.vx * dt; b.y += b.vy * dt; if (b.kind === "spark") { b.vx *= Math.exp(-dt * 4); b.vy *= Math.exp(-dt * 4); g.globalAlpha = k; g.strokeStyle = b.c; g.lineWidth = b.w; g.lineCap = "round"; g.beginPath(); g.moveTo(b.x, b.y); g.lineTo(b.x - b.vx * .035, b.y - b.vy * .035); g.stroke(); } else { g.globalAlpha = Math.sin(Math.min(1, b.t / b.life) * Math.PI) * .85; g.fillStyle = b.c; g.beginPath(); g.arc(b.x, b.y, b.w, 0, 7); g.fill(); } } g.globalAlpha = 1; return true; });
}
let last = 0, open = false, ticking = false;
function frame(now) {
  if (!open) { ticking = false; return; } requestAnimationFrame(frame); const dt = Math.min(.05, (now - last) / 1000 || .016); if (st.classList.contains("under")) { const busy = L.heatT + L.heatU + L.smokeT + L.smokeU > .01 || rings.length || bits.length || L.flash > .01 || L.spot > .01 || shake > .3; if (now - last < (busy ? 24 : 480)) return; if (busy && side.matches && now - last > 42 && now - last < 400 && ++heavy > 7 && qw > .5) { qw = Math.max(.5, qw - .2); heavy = 0; fit(); } } last = now; if (document.hidden) return; if (dt > .034 && !st.classList.contains("under") && ++slow > 40 && q > 1) { q = Math.max(1, q - .35); slow = 0; fit(); }
  const T = (now - t0) / 1000; if (L.court < 1) { sg.setTransform(1, 0, 0, 1, 0, 0); sg.globalAlpha = 1; sg.fillStyle = "#000"; sg.fillRect(0, 0, 768, 432); paint?.(sg, T); }
  shake *= Math.exp(-dt * 7); const sx = calm ? 0 : Math.sin(T * 71) * shake, sy = calm ? 0 : Math.cos(T * 83) * shake; for (const e of [cv, words]) e.style.transform = shake > .3 ? `translate(${sx}px,${sy}px) scale(${1 + shake * .002})` : "";
  if (gl) { if (L.court < 1) { gl.activeTexture(gl.TEXTURE7); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, scr); gl.generateMipmap(gl.TEXTURE_2D); }
    gl.uniform2f(u("view"), W, H); gl.uniform4f(u("box"), B.x, B.y, B.w, B.h); gl.uniform1f(u("T"), T % 500); for (const k of ["court", "rig0", "rig1", "rig2", "edge", "crowd", "screen", "flash", "dim", "gold", "spot", "spotY", "beat", "shade"]) gl.uniform1f(u(k), L[k]); gl.uniform1f(u("wide"), st.classList.contains("under") && side.matches ? 1 : 0); gl.uniform3f(u("tint"), ...L.tint); gl.uniform3f(u("flashC"), ...L.flashC); gl.uniform4f(u("heat"), L.heatT, L.heatU, L.smokeT, L.smokeU); gl.uniform2f(u("win"), L.winT, L.winU);
    const R = new Float32Array(16), C = new Float32Array(12); rings.splice(0, Math.max(0, rings.length - 4)); rings.forEach((r, i) => { r.t += dt; const k = r.t / r.life; R.set([r.x, r.y, (1 - (1 - Math.min(1, k)) ** 2) * r.far, Math.max(0, 1 - k) * r.a], i * 4); C.set(r.c, i * 3); }); gl.uniform4fv(u("ring"), R); gl.uniform3fv(u("ringC"), C); gl.drawArrays(gl.TRIANGLES, 0, 3); }
  draw(dt);
}
const EASE = { out: x => 1 - (1 - x) ** 3, in: x => x * x * x, io: x => x < .5 ? 4 * x ** 3 : 1 - (-2 * x + 2) ** 3 / 2, line: x => x, back: x => 1 + 2.7 * (x - 1) ** 3 + 1.7 * (x - 1) ** 2 };
let run = 0; const live = id => id === run;
function to(goal, ms, e = "out") { const from = {}, id = run; for (const k in goal) from[k] = Array.isArray(L[k]) ? [...L[k]] : L[k]; if (ms <= 0 || calm) { Object.assign(L, goal); return Promise.resolve(); } const a = performance.now(); return new Promise(ok => { const f = () => { if (!live(id)) return; const x = clamp((performance.now() - a) / ms), v = EASE[e](x); for (const k in goal) L[k] = Array.isArray(goal[k]) ? goal[k].map((g, i) => mix(from[k][i], g, v)) : mix(from[k], goal[k], v); x < 1 ? requestAnimationFrame(f) : ok(); }; f(); }); }
const wait = ms => { const id = run; return new Promise(ok => setTimeout(() => live(id) && ok(), ms)); };
const dark = { rig0: 0, rig1: 0, rig2: 0, edge: 0, crowd: 0, screen: 1, tint: [1, 1, 1], flash: 0, dim: 0, gold: 0, spot: 0, beat: 0, shade: 0, winT: 0, winU: 0, smokeT: 0, smokeU: 0 };
const see = v => { open = v; st.hidden = !v; if (v) { fit(); if (!ticking) { ticking = true; last = performance.now(); requestAnimationFrame(frame); } } };
cv.addEventListener("webglcontextlost", e => { e.preventDefault(); failed = true; see(false); });
return { L, to, wait, dark, rings, confetti, burst, flecks, calm, clamp, mix, EASE, ready, st, words, see, fit, get open() { return open; }, get W() { return W; }, get H() { return H; }, get B() { return B; }, shake: n => { shake = n; }, screen: f => { paint = f; }, clear: () => { bits = []; }, begin: () => ++run, live };
};
// ── Loading, turns and getting out of the way ────────────────────────────────
const Old = { ...window.Show }, on = () => Show.on(), warn = e => console.warn("arena:", e), LIME = "#d4f53d", GOLD = "#ffd36b", NAVY = "#0f2a86", F = "Barlow Condensed", now = () => performance.now();
const css = document.createElement("style"); css.textContent = `#pbstage{position:fixed;inset:0;z-index:60;overflow:hidden;background:#000;color:#fff;user-select:none;-webkit-user-select:none;touch-action:manipulation;-webkit-tap-highlight-color:transparent;font:600 16px/1.35 Barlow,system-ui,sans-serif}#pbstage[hidden]{display:none!important}#pbstage canvas{position:absolute;inset:0;width:100%;height:100%;display:block}#pbfx{pointer-events:none;z-index:2}#pbshow{position:absolute;inset:0;z-index:1;pointer-events:none}#pbshow>*{position:absolute}#pbshow .c{left:0;right:0;text-align:center;white-space:nowrap}#pbshow .c>span{display:inline-block;transform-origin:50% 50%}
#pbshow .big{font-family:"Barlow Condensed","Arial Narrow",sans-serif;font-style:italic;font-weight:900;line-height:.95}#pbshow .row{border-radius:16px;background:rgba(8,12,40,.92);display:grid;grid-template-columns:auto 1fr;gap:14px;align-items:center;padding:0 16px;font-weight:700;overflow:hidden}#pbshow .row .big{min-width:34px;text-align:center;color:${LIME}}#pbshow .row div{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
#pbstage.under{z-index:-1;left:50%;right:auto;width:min(100vw,max(62vh,360px));transform:translateX(-50%)}#pbstage.under{pointer-events:none}@media (min-width:1000px) and (min-height:521px) and (min-aspect-ratio:11/10){#pbstage.under{width:100vw}}`; document.head.appendChild(css);
let loading = null; const load = () => loading ||= (async () => { Stage = build(); await Stage.ready; return Stage; })().catch(e => { failed = true; warn(e); throw e; });
const soon = (p, ms) => Promise.race([p, new Promise((_, no) => setTimeout(() => no(Error("slow")), ms))]);
const seen = () => document.hidden ? new Promise(ok => { const f = () => { if (!document.hidden) { document.removeEventListener("visibilitychange", f); setTimeout(ok, 250); } }; document.addEventListener("visibilitychange", f); }) : Promise.resolve();
let chain = Promise.resolve(), waiting = 0, live = null;
// One moment at a time. A tap ends it, and it always ends by itself.
function full(name, play, args, cap = 9000) {
  if (!on()) return; if (failed) return Old[name]?.(...args); if (waiting > 2) return; waiting++;
  chain = chain.then(async () => {
    try { await soon(load(), 3000); } catch { Old[name]?.(...args); return; } if (!on()) return; await seen();
    const S = Stage, st = S.st; let tapped, timer; const over = new Promise(ok => { tapped = e => { e.preventDefault(); if (now() - t0 > 350) ok(); }; timer = setTimeout(ok, cap); }), t0 = now();
    live = name; st.classList.remove("under"); st.style.opacity = 1; reset(); S.L.court = 0; S.see(true); st.addEventListener("pointerdown", tapped);
    try { await Promise.race([play(...args), over]); } catch (e) { warn(e); }
    clearTimeout(timer); st.removeEventListener("pointerdown", tapped); await st.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 240, easing: "ease-in" }).finished.catch(() => {}); live = null; reset(); if (bd) court(); else S.see(false);
  }).catch(warn).finally(() => { waiting--; });
}
function reset() { const S = Stage; S.begin(); S.words.replaceChildren(); S.clear(); S.rings.length = 0; Object.assign(S.L, S.dark, { heatT: 0, heatU: 0 }); S.screen(null); }

// ── Words and lights ─────────────────────────────────────────────────────────
const esc = s => String(s ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c])), and = v => (Array.isArray(v) ? v.join(" and ") : String(v ?? "")).replace(/ & /g, " and "), K = () => Math.max(.62, Math.min(1.7, Stage.W / 390, Stage.H / 700));
const el = (html, style, cls = "") => { const d = document.createElement("div"); d.className = cls; d.style.cssText = style; d.innerHTML = html; Stage.words.append(d); return d; };
// A centred line of words that always fits the screen.
const say = (t, y, size, color = "#fff", big = true) => { const e = el(`<span>${esc((window.PB1Lang ? s => PB1Lang.t(s) : String)(t ?? ""))}</span>`, `top:${y}px;font-size:${size * K()}px;color:${color}`, big ? "c big" : "c"), w = e.firstChild.offsetWidth, m = Stage.W - 36; if (w > m) e.style.fontSize = `${size * K() * m / w}px`; return e; };
const an = (e, k, ms, o = {}) => e.animate(k, { duration: ms, easing: "cubic-bezier(.16,1,.3,1)", fill: "both", ...o }), slam = (e, delay = 0) => an(e, [{ transform: "scale(2.6)", opacity: 0 }, { transform: "scale(.93)", opacity: 1, offset: .55 }, { transform: "scale(1)", opacity: 1 }], 480, { delay }), fade = (e, ms = 300, delay = 0) => an(e, [{ opacity: 0 }, { opacity: 1 }], ms, { delay, easing: "ease-out" }), gone = (e, ms = 260) => an(e, [{ opacity: 1 }, { opacity: 0 }], ms, { easing: "ease-in" });
function word(g, t, x, y, size, c, a = 1, k = 1) { if (a <= 0) return; g.save(); g.globalAlpha = a; g.textAlign = "center"; g.textBaseline = "middle"; g.font = `italic 900 ${size}px "${F}","Arial Narrow",sans-serif`; const m = Math.min(1, 690 / g.measureText(t).width); g.translate(x, y); g.scale(k * m, k * m); g.fillStyle = c; g.fillText(t, 0, 0); g.restore(); }
const ease = (t, from, ms) => Stage.EASE.out(Stage.clamp((t - from) / ms)), bg = (g, c) => { g.fillStyle = c; g.fillRect(0, 0, 768, 432); }, lower = () => Stage.B.y + Stage.B.h, to = (...a) => Stage.to(...a), wait = ms => Stage.wait(ms), buzz = p => { try { navigator.vibrate?.(p); } catch {} };
const floor = n => { to({ shade: 1 }, 350); return Math.min(Stage.H - n * K() - 16, Stage.B.y + Stage.B.w * 1.38); };
const lamp = (n, shake = 6) => { const L = Stage.L; L["rig" + n] = 2.2; L.edge = Math.min(.9, L.edge + .3); Stage.shake(shake); buzz(18); to({ ["rig" + n]: 1 }, 420); }, blink = (a, c, ms = 420) => { Stage.L.flash = a; Stage.L.flashC = c; to({ flash: 0 }, ms); };
// The gold cup. A short film with its own see-through layer beside the picture, so it turns smoothly.
function trophy(w, h, css) {
  const box = el("", `width:${w}px;height:${h}px;${css};background:url(${BASE}trophy.webp) center/contain no-repeat`), c = document.createElement("canvas"), v = document.createElement("video"); c.width = 448; c.height = 560; c.style.cssText = "position:absolute;inset:0;width:100%;height:100%;opacity:0"; v.muted = v.playsInline = v.loop = true; v.setAttribute("muted", ""); v.setAttribute("playsinline", ""); v.preload = "auto"; v.src = BASE + "trophy.mp4"; v.style.cssText = "position:absolute;width:2px;height:2px;opacity:.01;pointer-events:none"; box.append(v, c);
  const g = c.getContext("webgl", { premultipliedAlpha: true, antialias: false }); if (!g) return box; const sh = (t, s) => { const x = g.createShader(t); g.shaderSource(x, s); g.compileShader(x); return x; }, p = g.createProgram(); g.attachShader(p, sh(g.VERTEX_SHADER, "attribute vec2 p;varying vec2 s;void main(){s=vec2(p.x*.5+.5,.5-p.y*.5);gl_Position=vec4(p,0,1);}")); g.attachShader(p, sh(g.FRAGMENT_SHADER, "precision mediump float;varying vec2 s;uniform sampler2D t;void main(){float x=clamp(s.x*.5,.001,.499);float a=smoothstep(.04,.96,texture2D(t,vec2(x+.5,s.y)).g);gl_FragColor=vec4(texture2D(t,vec2(x,s.y)).rgb*a,a);}")); g.linkProgram(p); g.useProgram(p); g.bindBuffer(g.ARRAY_BUFFER, g.createBuffer()); g.bufferData(g.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), g.STATIC_DRAW); const a = g.getAttribLocation(p, "p"); g.enableVertexAttribArray(a); g.vertexAttribPointer(a, 2, g.FLOAT, false, 0, 0); g.bindTexture(g.TEXTURE_2D, g.createTexture()); for (const [k, x] of [[g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE], [g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE], [g.TEXTURE_MIN_FILTER, g.LINEAR]]) g.texParameteri(g.TEXTURE_2D, k, x);
  let ok = false; const draw = () => { if (!c.isConnected) { v.pause(); v.removeAttribute("src"); g.getExtension("WEBGL_lose_context")?.loseContext(); return; } requestAnimationFrame(draw); if (v.readyState < 2 || v.paused || !(v.currentTime > 0)) return; try { g.texImage2D(g.TEXTURE_2D, 0, g.RGB, g.RGB, g.UNSIGNED_BYTE, v); g.drawArrays(g.TRIANGLES, 0, 3); if (!ok) { ok = true; c.style.opacity = 1; box.style.background = "none"; } } catch {} }; draw(); v.play().catch(() => {}); return box;
}

// ── The moments ──────────────────────────────────────────────────────────────
const M = {
async reveal(o) {
  const S = Stage, L = S.L; if (o.bye) return M.bench(o); L.crowd = .5; let a = now(), b = Infinity; const round = o.round || ""; S.screen(g => { const t = now(); bg(g, b < t ? NAVY : "#04060f"); word(g, round, 384, b < t ? 62 : 216, b < t ? 62 : 120, b < t ? "#cfe0ff" : "#fff", ease(t, a, 300)); if (b < t) { const k = ease(t, b, 420); word(g, `Court ${o.court}`, 384, 246, 250, "#fff", k, 1 + (1 - k) * 1.8); } });
  await wait(620); lamp(0); await wait(300); lamp(1); await wait(300); lamp(2, 9); await wait(240); b = now(); blink(.4, [.75, .85, 1], 380); S.shake(16); buzz([70, 40, 60]); await wait(480);
  const k = K(), y = floor(134), A = say(and(o.us), y, 54), v = say("against", y + 54 * k, 19, "#fff", false), Z = say(and(o.them), y + 80 * k, 54, LIME); an(A, [{ transform: "translateX(-100%)" }, { transform: "none" }], 520); fade(v, 250, 260); an(Z, [{ transform: "translateX(100%)" }, { transform: "none" }], 520, { delay: 160 }); await wait(2700);
},
async bench(o) {
  const S = Stage; Object.assign(S.L, { rig1: .5, tint: [.62, .8, 1.5], edge: .5, crowd: .35, dim: 1 }); to({ dim: 0 }, 700); S.screen((g, t) => { bg(g, "#12308f"); for (let i = 0; i < 3; i++) { g.strokeStyle = `rgba(190,215,255,${.34 - i * .09})`; g.lineWidth = 9; g.beginPath(); for (let x = -20; x < 800; x += 14) g.lineTo(x, 330 + i * 34 + Math.sin(x * .012 + t * .9 + i) * 17); g.stroke(); } word(g, o.round || "", 384, 62, 56, "#cfe0ff"); word(g, "Take five", 384, 190, 180, "#fff"); });
  const y = floor(100); fade(say("You sit out this round", y, 46), 600, 400); fade(say("Your next court shows up here", y + 62 * K(), 20, "#fff", false), 600, 700); await wait(3300);
},
async checkedIn(name) {
  const S = Stage; S.L.crowd = .4; const s = now() + 420; S.screen(g => { const t = now(); bg(g, t > s ? NAVY : "#04060f"); word(g, "You're in", 384, 200, 230, LIME, ease(t, s, 260), 1 + (1 - ease(t, s, 420)) * 1.4); word(g, name || "", 384, 350, 92, "#fff", ease(t, s + 250, 300)); }); lamp(0); await wait(200); lamp(2); await wait(220); lamp(1, 14); blink(.4, [.83, .96, .24]); buzz([60]); S.confetti(60, [LIME, "#fff", "#2f6bff"]); await wait(1750);
},
async deal(list, title) {
  const S = Stage, L = S.L, k = K(), top = lower() + 14 * k, wide = S.W > 700, n = Math.min(wide ? 10 : 8, list.length), cols = wide && n > 3 ? 2 : 1, rows = Math.ceil(n / cols), h = Math.min(64 * k, (S.H - top - 20) / rows - 8), w = Math.min(cols * 440, S.W - 36), x0 = (S.W - w) / 2, cw = (w - (cols - 1) * 12) / cols; Object.assign(L, { crowd: .5, edge: .4 }); const s = now(); S.screen(g => { bg(g, NAVY); word(g, title || "Tonight", 384, 170, 150, "#fff", 1, 1 + (1 - ease(now(), s, 420)) * .8); word(g, `${list.length} court${list.length === 1 ? "" : "s"}`, 384, 320, 90, LIME, ease(now(), s + 300, 300)); }); lamp(0); await wait(180); lamp(2); await wait(180); lamp(1);
  list.slice(0, n).forEach((c, i) => { const e = el(`<span class="big" style="font-size:${h * .62}px">${esc(c.court)}</span><div style="font-size:${Math.max(13, Math.min(17 * k, h * .3))}px;line-height:1.25">${esc(and(c.a))}<br>${esc(and(c.b))}</div>`, `left:${x0 + (i % cols) * (cw + 12)}px;top:${top + (i / cols | 0) * (h + 8)}px;width:${cw}px;height:${h}px`, "row"); an(e, [{ transform: `translateY(${S.H * .6}px) rotate(${i % 2 ? 14 : -14}deg)`, opacity: 0 }, { transform: "none", opacity: 1 }], 560, { delay: 260 + i * 110 }); }); await wait(2300 + n * 150);
},
async served(text = "Sent to every phone") {
  const S = Stage, L = S.L; L.rig0 = L.rig1 = L.rig2 = .5; L.edge = .6; L.crowd = .5; const s = now(); S.screen(g => { const t = now(); bg(g, NAVY); word(g, "Round sent", 384, 200, 200, "#fff", 1, 1 + (1 - ease(t, s, 380)) * .8); word(g, "It's on every phone", 384, 348, 76, LIME, ease(t, s + 480, 240)); }); for (const i of [0, 1, 2]) { lamp(i, 4); await wait(170); } blink(.25, [.83, .96, .24]); await wait(1150);
},
async finish({ won, mine, theirs, us, them, head = "You win", note }) {
  const S = Stage, L = S.L, s = now(), k = K(); if (won) { S.screen(g => { const t = now(); bg(g, "#2450d8"); word(g, head, 384, 172, 220, "#fff", 1, 1 + (1 - ease(t, s, 450)) * 1.2); word(g, `${mine} to ${theirs}`, 384, 344, 104, LIME, ease(t, s + 350, 300)); }); Object.assign(L, { rig0: 1, rig1: 1, rig2: 1, edge: .9, crowd: 1.6 }); blink(.6, [.8, .9, 1], 700); to({ crowd: 1 }, 700); S.shake(12); buzz([60, 40, 120]); const C = [LIME, "#fff", "#2f6bff", GOLD]; S.confetti(150, C); const y = floor(100); slam(say(and(us), y, 62), 250); fade(say(note ?? `Beat ${and(them)}. Score sent`, y + 70 * k, 20, "#fff", false), 300, 600); await wait(1400); S.confetti(70, C); await wait(1900); return; }
  S.screen(g => { bg(g, "#0a1640"); word(g, "Good game", 384, 160, 150, "#fff"); word(g, `${mine} to ${theirs}`, 384, 310, 110, "#cfe0ff"); }); Object.assign(L, { rig0: 1, rig1: 1, rig2: 1, edge: .8, crowd: .6 }); await wait(700); for (const n of [0, 2]) { L["rig" + n] = 0; L.edge -= .25; S.shake(3); await wait(330); } const y = floor(100); fade(say("Get the next one", y, 58), 400); fade(say(note ?? "Score sent to the organizer", y + 66 * k, 20, "#fff", false), 400, 200); await wait(1500);
},
async podium(names, title, you) {
  const p = (names || []).slice(0, 3).map(and), S = Stage, L = S.L, k = K(); if (!p.length) return; L.crowd = .4; let s = Infinity; S.screen(g => { const t = now(); bg(g, s < t ? "#7a4c08" : "#0a1640"); word(g, s < t ? "1st" : title || "That's a wrap", 384, s < t ? 74 : 216, s < t ? 90 : 130, s < t ? GOLD : "#fff"); if (s < t) word(g, p[0], 384, 250, 200, "#fff", ease(t, s, 300), 1 + (1 - ease(t, s, 460)) * 1.5); }); lamp(0); await wait(900);
  const y = floor(150), row = (i, dy, at) => { if (!p[i]) return; const e = say(`${i === 1 ? "2nd" : "3rd"}  ${p[i]}`, y + dy * k, 40, i === 1 ? "#dfe5f2" : "#e8b083"); an(e, [{ transform: `translateX(${at * 100}%)` }, { transform: "none" }], 460); lamp(i === 1 ? 0 : 2, 5); }; row(2, 50, 1); await wait(800); row(1, 0, -1); await wait(850); L.gold = 1; s = now(); for (const n of [0, 1, 2]) lamp(n, 16); blink(.7, [1, .8, .35], 700); to({ crowd: 1.3 }, 500); buzz([80, 50, 160]); S.confetti(170, [GOLD, "#fff3d0", "#c98a1b", LIME]); if (you) fade(say(you, y + 106 * k, 26, LIME), 300, 500); await wait(1500); S.confetti(80, [GOLD, "#fff3d0", LIME]); await wait(2300);
},
async final(o) {
  const S = Stage, L = S.L, us = and(o.us), them = and(o.them); L.crowd = .6; let act = 0, s = now(); const go = n => { act = n; s = now(); }, two = t => { const w = t.split(" and "); return w.length > 1 ? [w[0], ((!window.PB1Lang || PB1Lang.now === "en") ? "and " : /^h?i(?![aeo])/i.test(w[1]) ? "e " : "y ") + w.slice(1).join(" and ")] : [t, ""]; }, A = two(us), Z = two(them); const pair = (g, [a, b], d, k) => { word(g, a, 384 - d * (1 - k) * 500, b ? 134 : 216, 190, "#fff"); if (b) word(g, b, 384 + d * (1 - k) * 500, 300, 170, "#fff"); };
  S.screen(g => { const t = now(), k = ease(t, s, 420); if (act === 0) { bg(g, "#020308"); word(g, o.title || "The final", 384, 180, 180, GOLD, ease(t, s, 900)); word(g, o.sub || "", 384, 320, 66, "#fff3d0", ease(t, s + 500, 500)); } if (act === 1) { bg(g, "#1c40b8"); pair(g, A, 1, k); } if (act === 2) { bg(g, "#7d9512"); pair(g, Z, -1, k); } if (act === 3) { bg(g, "#0b1a56"); word(g, us, 384, 92, 116, "#fff", 1, 1 + (1 - k)); word(g, them, 384, 340, 116, LIME, 1, 1 + (1 - k)); word(g, `Court ${o.court}`, 384, 216, 70, GOLD, k); } });
  await wait(1700); go(1); L.tint = [.6, .8, 1.7]; L.edge = .35; lamp(0, 12); blink(.3, [.3, .5, 1.4]); await wait(1500); L.rig0 = 0; L.edge = .1; await wait(260); go(2); L.tint = [1, 1.25, .45]; lamp(2, 12); blink(.3, [.7, .95, .1]); await wait(1500); L.rig2 = 0; L.crowd = .2; await wait(480);
  L.tint = [1, 1, 1]; go(3); L.crowd = 1.4; for (const n of [0, 1, 2]) lamp(n, 18); L.edge = 1; blink(.75, [1, 1, 1], 650); to({ crowd: 1 }, 650); buzz([90, 40, 140]); S.flecks(40); const y = floor(100); slam(say("Let's go", y, 80)); if (o.small) fade(say(o.small, y + 84 * K(), 20, "#fff", false), 300, 350); await wait(2400);
},
async champion(o) {
  const S = Stage, L = S.L; L.crowd = .35; let s = Infinity; const head = o.head || "Champions"; S.screen(g => { const t = now(); bg(g, s < t ? "#7a4c08" : "#020308"); word(g, head, 384, 104, 150, "#fff3d0", ease(t, s, 300), 1 + (1 - ease(t, s, 420)) * 1.4); });
  const h = Math.min(S.H * .5, 420 * Math.max(1, K())), w = h * .8, y = Math.min(S.H - 100 * K(), lower() + h * .7 + 2), c = trophy(w, h, `left:${(S.W - w) / 2}px;top:${y - h - 2}px`); L.gold = 1; an(c, [{ transform: "translateY(60%)", opacity: 0, filter: "brightness(.1)" }, { transform: "none", opacity: 1, filter: "brightness(.25)", offset: .75 }, { transform: "none", opacity: 1, filter: "brightness(1)" }], 1800); to({ rig1: .35, edge: .3 }, 1400, "in"); S.flecks(40); await wait(1450); s = now(); for (const n of [0, 1, 2]) lamp(n, 14); L.edge = 1; blink(.7, [1, .8, .35], 700); to({ crowd: 1.3 }, 700); buzz([160, 60, 90, 60, 260]); S.confetti(170, [GOLD, "#fff3d0", "#c98a1b", "#ffe9a3"]);
  floor(0); const N = say(and(o.names), y, 64); N.style.textShadow = "0 4px 22px #000"; slam(N, 200); if (o.sub) fade(say(o.sub, y + 68 * K(), 20, "#fff3d0", false), 300, 600); for (let i = 0; i < 4; i++) { await wait(1000); S.flecks(24); if (i === 1) S.confetti(90, [GOLD, "#fff3d0", "#c98a1b"]); }
}
};

// ── While a game is being scored ─────────────────────────────────────────────
// The court is the page. A run of three warms a side up, five sets it on fire, and one point from winning the lights go down.
let bd = null, beating = false; const heatOf = n => n >= 5 ? 1 : n === 4 ? .56 : n === 3 ? .4 : 0, sideOf = s => /\.me\b|mine/.test(s || "") ? "U" : /them|theirs/.test(s || "") ? "T" : "";
const tint = () => { for (const [k, sel] of [["U", ".side.me"], ["T", ".side.them"]]) { const e = document.querySelector(sel); e?.classList.toggle("warm", bd?.k === k && bd.n >= 3 && bd.n < 5); e?.classList.toggle("hot", bd?.k === k && bd.n >= 5); } };
async function court() { try { await soon(load(), 4000); } catch { document.body.classList.remove("on-court"); return; } if (!bd || live || !document.querySelector("[data-board]")) return; const S = Stage; if (!S.st.classList.contains("under") || !S.open) { reset(); S.st.classList.add("under"); S.st.style.opacity = 1; S.L.court = 1; S.see(true); document.body.classList.add("on-court"); } const L = S.L; L["heat" + bd.k] = heatOf(bd.n); if (bd.p) { L.spot = 1; L.spotY = bd.p === "T" ? .27 : .74; beat(); } }
async function beat() { if (beating) return; beating = true; while (bd?.p && !live && Stage.open) { Stage.L.beat = 1; to({ beat: 0 }, 260); await new Promise(r => setTimeout(r, 270)); if (!bd?.p) break; Stage.L.beat = .6; to({ beat: 0 }, 420); await new Promise(r => setTimeout(r, 760)); } beating = false; }
function board(state) {
  const flat = innerWidth > innerHeight && innerHeight <= 520; if (flat && state && bd) { bd = null; Stage?.see(false); }
  if (!on() || failed || flat) { document.body.classList.remove("on-court"); return Old.board(state); }
  const was = bd; if (!state) { bd = null; document.body.classList.remove("on-court"); if (Stage && !live) { Stage.see(false); reset(); } return; }
  bd = { k: sideOf(state.fire) || "U", n: state.fire ? state.heat : 0, p: sideOf(state.point) }; tint(); if (!Stage?.open || live) { court(); if (!was) return; } const S = Stage, L = S?.L; if (!S || live) return;
  const other = bd.k === "U" ? "T" : "U", H = "heat" + bd.k;
  if (was && was.n >= 3 && (was.k !== bd.k || bd.n < 3)) { const o = was.k; to({ ["heat" + o]: 0 }, 420); L["smoke" + o] = 1; to({ ["smoke" + o]: 0 }, 2100, "line"); if (was.k !== bd.k && bd.n) Old.slam("Cooled off", { color: "#cfe0ff", secs: 1.2 }); } else if (L["heat" + other] > 0) to({ ["heat" + other]: 0 }, 300);
  if (bd.n >= 3 && (!was || was.k !== bd.k || was.n < bd.n)) { if (bd.n === 3) { L[H] = .75; to({ [H]: heatOf(3) }, 700); Old.slam("Heating up", { color: "#ffb02e", secs: 1.2 }); buzz([30, 40, 60]); } else if (bd.n === 5) { blink(.55, [1, .62, .2]); L[H] = 1.35; to({ [H]: 1 }, 900); S.shake(15); Old.slam("On fire", { color: "#ff5a1f", ink: "#fff", secs: 1.4 }); buzz([40, 40, 90]); } else if (bd.n > 5) { L[H] = 1.25; to({ [H]: 1 }, 600); } else to({ [H]: heatOf(bd.n) }, 300); }
  if (bd.p && !was?.p) { to({ spot: 1, spotY: bd.p === "T" ? .27 : .74 }, 520, "io"); setTimeout(() => bd?.p && Old.slam(state.word || "Game point", { color: state.gold ? GOLD : "#fff", small: state.small || "", secs: 1.6 }), bd.n === 3 || bd.n === 5 ? 1300 : 0); beat(); } else if (bd.p) to({ spot: 1, spotY: bd.p === "T" ? .27 : .74 }, 300); else if (was?.p) to({ spot: 0, beat: 0 }, 400);
}
function hit(from, target) {
  if (!on() || !target) return; target.animate?.([{ transform: "translateY(26%) scale(.7)", opacity: .2 }, { transform: "scale(1.2)", opacity: 1, offset: .5 }, { transform: "none" }], { duration: 420, easing: "cubic-bezier(.16,1,.3,1)" });
  if (!bd || !Stage?.open || live) { const r = target.getBoundingClientRect(); return Old.burst(r.left + r.width / 2, r.top + r.height / 2); }
  const S = Stage, k = from?.dataset.t === "mine" ? "U" : "T", x = side.matches ? S.W * (k === "T" ? .75 : .25) : S.W / 2, y = S.H * (side.matches ? .48 : k === "T" ? .27 : .74), hot = bd.k === k && bd.n >= 3; S.rings.push({ x, y, t: 0, life: hot ? .95 : .7, far: hot ? 1.5 : .95, a: hot ? 1.1 : .75, c: hot ? [1.9, .62, .08] : [.62, .92, .1] }); S.burst(x, y, hot ? 40 : 16, hot ? ["#fff1c2", "#ffb02e", "#ff6a1f"] : ["#fff", LIME], hot ? 1.4 : 1); S.shake(hot ? 6 : 3);
}
const caps = { final: 11000, champion: 9500, podium: 9000 };
for (const k of ["reveal", "checkedIn", "deal", "served", "finish", "podium", "final", "champion"]) Show[k] = (...a) => { try { full(k, M[k], a, caps[k] || 7500); } catch (e) { warn(e); } };
Show.board = s => { try { board(s); } catch (e) { warn(e); } }; Show.hit = (a, b) => { try { hit(a, b); } catch (e) { warn(e); } }; const busy = Old.busy; Show.busy = () => !!live || waiting > 0 || !!busy?.();
window.PB1Arena = { get stage() { return Stage; }, get live() { return live; }, load, get failed() { return failed; } };
// Fetch the pictures while nothing else is going on, so the first moment starts at once.
const warm = () => on() && load().catch(() => {}); (window.requestIdleCallback || (f => setTimeout(f, 1200)))(warm, { timeout: 4000 });

})();
