// The front page: a live rally you can join, and a round you can deal.
(() => {
"use strict";
const $ = s => document.querySelector(s), calm = matchMedia("(prefers-reduced-motion:reduce)").matches;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), lerp = (a, b, t) => a + (b - a) * t, rand = (a, b) => a + Math.random() * (b - a);

// ── The court ───────────────────────────────────────────────────────────────
// Real court, in feet: 20 wide, 44 long, net at 22, kitchen 7 each side. z runs away from you, y is up.
const cv = $("#court"), g = cv.getContext("2d"), hero = $("#hero");
let W = 0, H = 0, D = 1, cam, back, lit;
const P = (x, y, z) => { const dz = z - cam.z, s = cam.f / dz; return [cam.cx + x * s, cam.hy + (cam.y - y) * s, s]; };
function size() {
  const r = cv.getBoundingClientRect(); if (!r.width) return; W = r.width; H = r.height; D = Math.min(2, devicePixelRatio || 1); cv.width = W * D; cv.height = H * D;
  // The far end sits under the words and the near end runs off the bottom of the screen.
  const wide = W > 820, z0 = wide ? -13 : -15, far = wide ? H * .47 : Math.max(H * .5, Math.min(400, H * .56)), near = H * (wide ? 1.02 : .93);
  const y = 13, k1 = 1 / (0 - z0), k2 = 1 / (44 - z0), f = (near - far) / (y * (k1 - k2)); cam = { z: z0, y, f, hy: near - y * f * k1, cx: wide ? W * .64 : W / 2 };
  // Never wider than the screen on a phone.
  const fw = (W * (wide ? .8 : 1.16)) / (20 * k1); cam.sx = Math.min(1, fw / f); paint();
}
const X = x => x * cam.sx, Q = (x, y, z) => P(X(x), y, z);
const quad = (c, pts, col) => { c.fillStyle = col; c.beginPath(); pts.forEach((p, i) => { const q = Q(p[0], p[1] || 0, p[2]); i ? c.lineTo(q[0], q[1]) : c.moveTo(q[0], q[1]); }); c.closePath(); c.fill(); };
const flat = (c, x1, z1, x2, z2, col) => quad(c, [[x1, 0, z1], [x2, 0, z1], [x2, 0, z2], [x1, 0, z2]], col);
const layer = () => { const c = document.createElement("canvas"); c.width = W * D; c.height = H * D; const x = c.getContext("2d"); x.scale(D, D); return [c, x]; };
function paint() {
  let c; [back, c] = layer(); const horizon = Q(0, 0, 70)[1];
  const sky = c.createLinearGradient(0, 0, 0, horizon); sky.addColorStop(0, "#061233"); sky.addColorStop(.75, "#0f2a68"); sky.addColorStop(1, "#1d469a"); c.fillStyle = sky; c.fillRect(0, 0, W, H);
  // Stands, with people in them.
  const top = horizon - Math.max(34, H * .06); c.fillStyle = "#0a1a45"; c.beginPath(); c.moveTo(0, top + 10); c.quadraticCurveTo(cam.cx, top - 12, W, top + 10); c.lineTo(W, horizon); c.lineTo(0, horizon); c.fill();
  for (let row = 0; row < 5; row++) for (let x = (row % 2) * 4; x < W; x += 8) { if (Math.random() < .22) continue; const u = (x - cam.cx) / W, y = top + 3 + row * (horizon - top - 4) / 5 + u * u * 34 * (1 - row / 6); if (y > horizon - 2) continue; c.fillStyle = ["#2c4a92", "#23407f", "#38589f", "#4d6bb0", "#8a5d6e", "#1c3570"][Math.random() * 6 | 0]; c.beginPath(); c.arc(x + Math.random() * 3, y, 2.5, 0, 7); c.fill(); }
  // Green surround, then the blue court and the kitchen.
  const gr = c.createLinearGradient(0, horizon, 0, H); gr.addColorStop(0, "#0b4a45"); gr.addColorStop(1, "#0f7a63"); c.fillStyle = gr; c.fillRect(0, horizon, W, H - horizon);
  c.fillStyle = "#07302f"; c.fillRect(0, horizon - 1, W, Math.max(5, H * .012));
  flat(c, -10, 0, 10, 44, "#1c57cf"); flat(c, -10, 15, 10, 29, "#123f9f");
  const L = .17; for (const z of [0, 15, 29, 44]) flat(c, -10 - L, z - L * 1.3, 10 + L, z + L * 1.3, "#fff"); for (const x of [-10, 10]) flat(c, x - L, 0, x + L, 44, "#fff"); flat(c, -L, 0, L, 15, "#fff"); flat(c, -L, 29, L, 44, "#fff");
  // Light pooled on the court, and the edges falling away.
  const m = Q(0, 0, 14); let r = c.createRadialGradient(m[0], m[1], 0, m[0], m[1], Math.max(W, H) * .6); r.addColorStop(0, "rgba(190,220,255,.22)"); r.addColorStop(.6, "rgba(120,170,255,0)"); c.fillStyle = r; c.fillRect(0, horizon, W, H);
  r = c.createLinearGradient(0, H * .72, 0, H); r.addColorStop(0, "rgba(6,18,51,0)"); r.addColorStop(1, "rgba(6,18,51,.8)"); c.fillStyle = r; c.fillRect(0, H * .72, W, H);
  // The lights and their beams, on their own so they can come on.
  lit = [-1, 1].map(k => { const [cc, x] = layer(), wide = W > 820, lx = wide ? cam.cx + k * W * .3 : k < 0 ? 6 : W - 6, ly = wide ? H * .11 : -16, b = Math.min(1, W / 700) * 7 + 5; x.fillStyle = "#0a1a45"; x.fillRect(lx - 2, ly, 4, horizon - ly);
    x.globalCompositeOperation = "lighter"; const t = Q(k * -3, 0, 16), f = x.createLinearGradient(0, ly, 0, t[1]); f.addColorStop(0, "rgba(200,222,255,.34)"); f.addColorStop(.6, "rgba(165,200,255,.13)"); f.addColorStop(.97, "rgba(150,190,255,0)"); x.fillStyle = f; x.beginPath(); x.moveTo(lx - b, ly); x.lineTo(lx + b, ly); x.lineTo(t[0] + W * .42, t[1]); x.lineTo(t[0] - W * .42, t[1]); x.fill();
    const h = x.createRadialGradient(lx, ly, 0, lx, ly, b * 7); h.addColorStop(0, "rgba(225,236,255,.75)"); h.addColorStop(.25, "rgba(170,200,255,.25)"); h.addColorStop(1, "transparent"); x.fillStyle = h; x.fillRect(lx - b * 7, ly - b * 7, b * 14, b * 14);
    x.globalCompositeOperation = "source-over"; for (let i = 0; i < 6; i++) { x.fillStyle = "#f7faff"; x.beginPath(); x.arc(lx + (i % 3 - 1) * b * .85, ly + ((i / 3 | 0) - .5) * b * .85, b * .33, 0, 7); x.fill(); } return cc; });
}

// ── The ball ────────────────────────────────────────────────────────────────
const LIME = "#d4f53d", holes = []; for (let i = 0; i < 26; i++) { const y = 1 - (i + .5) * 2 / 26, a = i * 2.39996, r = Math.sqrt(1 - y * y); holes.push([Math.cos(a) * r, y, Math.sin(a) * r]); }
function ball(x, y, r, spin, tilt = .5) {
  g.save(); g.translate(x, y); const f = g.createRadialGradient(-r * .35, -r * .45, r * .1, 0, 0, r * 1.05); f.addColorStop(0, "#f7ffb4"); f.addColorStop(.42, LIME); f.addColorStop(1, "#86a512"); g.fillStyle = f; g.beginPath(); g.arc(0, 0, r, 0, 7); g.fill();
  if (r > 4) { const ca = Math.cos(spin), sa = Math.sin(spin), ct = Math.cos(tilt), st = Math.sin(tilt); g.fillStyle = "#3d5208"; for (const [a, b, c] of holes) { const y1 = b * ca - c * sa, z1 = b * sa + c * ca, x2 = a * ct - y1 * st, y2 = a * st + y1 * ct; if (z1 < .12) continue; g.globalAlpha = Math.min(1, z1 * 1.8); g.save(); g.translate(x2 * r * .95, y2 * r * .95); g.rotate(Math.atan2(y2, x2)); g.beginPath(); g.ellipse(0, 0, r * .12 * z1, r * .12, 0, 0, 7); g.fill(); g.restore(); } }
  g.restore();
}
function paddle(x, y, s, swing, face, edge) {
  g.save(); g.translate(x, y); g.rotate(swing); const w = s * .5, h = s * .68; g.fillStyle = "#10182e"; g.fillRect(-s * .075, h * .6, s * .15, s * .62); g.fillStyle = edge; g.beginPath(); g.roundRect(-w, -h, w * 2, h * 1.75, w * .55); g.fill(); g.fillStyle = face; g.beginPath(); g.roundRect(-w * .9, -h * .93, w * 1.8, h * 1.75 - h * .14, w * .5); g.fill();
  g.globalAlpha = .18; g.fillStyle = "#fff"; g.beginPath(); g.moveTo(-w * .5, -h * .93); g.lineTo(w * .1, -h * .93); g.lineTo(-w * .5, h * .5); g.lineTo(-w * .9, h * .5); g.lineTo(-w * .9, -h * .1); g.fill(); g.restore();
}

// ── The rally ───────────────────────────────────────────────────────────────
// Each shot is two arcs: over the net to a bounce, then up to whoever hits it next.
const S = { shot: null, near: 0, far: 0, swN: 0, swF: 0, hits: 0, mine: false, over: 0, best: 0, bits: [], rings: [], shake: 0, flash: 0, trail: [], cool: 0, t: 0, t0: 0, done: false };
try { S.best = +localStorage.getItem("pb1.rally") || 0; } catch {}
const pace = () => (S.mine ? Math.max(.62, 1 - S.hits * .035) : 1);
function shoot(toNear, from) { const bx = rand(-6.5, 6.5), a = from || [toNear ? S.far : S.near, 3, toNear ? 43 : 3]; const bz = toNear ? rand(10, 13) : rand(33, 38), end = [clamp(bx * 1.25, -8, 8), 3.1, toNear ? 1.5 : 43]; S.shot = { toNear, a, b: [bx, .12, bz], c: end, t: 0, d1: .82 * pace(), d2: .5 * pace(), leg: 0 }; }
function spot(s) { const one = s.t < s.d1, p = one ? s.t / s.d1 : (s.t - s.d1) / s.d2, A = one ? s.a : s.b, B = one ? s.b : s.c, h = one ? 5.2 : 3.2; return [lerp(A[0], B[0], p), Math.max(.12, lerp(A[1], B[1], p) + 4 * h * p * (1 - p)), lerp(A[2], B[2], p), p, one]; }
const burst = (x, y, z, n, col, v) => { for (let i = 0; i < n; i++) S.bits.push({ x, y, z, vx: rand(-v, v), vy: rand(v * .2, v * 1.5), vz: rand(-v, v) * .6, l: rand(.35, .8), t: 0, col: Array.isArray(col) ? col[i % col.length] : col }); };
const say = (t, big) => { const e = $("#say"); if (e.textContent !== t) { e.textContent = t; e.className = big ? "big" : ""; } };
const num = $("#hits"); let shown = -1;
function count() { if (shown === S.hits && num.dataset.on === String(S.mine)) return; shown = S.hits; num.dataset.on = S.mine; num.textContent = S.mine && S.hits ? S.hits : ""; if (S.mine && S.hits && !calm) { num.animate([{ transform: "rotateX(58deg) scale(1.5)" }, { transform: "rotateX(58deg) scale(1)" }], { duration: 260, easing: "cubic-bezier(.2,.9,.3,1)" }); } }
function near() { const s = S.shot, p = spot(s); S.near = p[0]; S.swN = 1; S.shake = .25; burst(p[0], p[1], p[2], 10, ["#fff", LIME], 9); if (S.mine) { S.hits++; navigator.vibrate?.(12); if (S.hits > S.best) { S.best = S.hits; try { localStorage.setItem("pb1.rally", S.best); } catch {} } } count(); shoot(false, [p[0], Math.max(1.5, p[1]), Math.max(1, p[2])]); if (S.mine) say(S.hits < 11 ? "Nice. Keep it going" : "Last one. They can't reach it"); }
function tap() {
  if (S.t < S.t0 + 1.2 && !S.mine) return;
  if (S.over) { if (S.t - S.over < .45) return; S.over = 0; S.hits = 0; S.mine = true; S.shot = null; count(); say("Tap when the ball gets to you"); shoot(true); return; }
  if (S.cool > 0 || !S.shot) return; S.cool = .22; const s = S.shot, left = s.d1 + s.d2 - s.t; if (!S.mine) { S.mine = true; S.hits = 0; say("Tap when the ball gets to you"); if (!(s.toNear && left < .36)) return; }
  S.swN = 1; if (s.toNear && left < .36) near();
}
function step(dt) {
  S.t += dt; S.cool -= dt; S.swN *= Math.exp(-dt * 9); S.swF *= Math.exp(-dt * 9); S.shake *= Math.exp(-dt * 11); S.flash *= Math.exp(-dt * 3);
  for (const b of S.bits) { b.t += dt; b.vy -= 32 * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; if (b.y < 0) { b.y = 0; b.vy *= -.4; } } S.bits = S.bits.filter(b => b.t < b.l * (b.long || 1)); for (const r of S.rings) r.t += dt; S.rings = S.rings.filter(r => r.t < .45);
  if (S.t < S.t0) return; const s = S.shot; if (!s) return;
  const was = s.t < s.d1; s.t += dt; if (was && s.t >= s.d1) { S.rings.push({ x: s.b[0], z: s.b[2], t: 0 }); if (s.first) { S.shake = .7; document.body.classList.add("go"); } }
  const p = spot(s); S.trail.push([p[0], p[1], p[2]]); if (S.trail.length > 9) S.trail.shift();
  const go = (k, x) => S[k] = lerp(S[k], x, 1 - Math.exp(-dt * 6)); if (s.toNear) { go("near", s.c[0]); go("far", 0); } else { go("far", s.win ? s.c[0] * .2 : s.c[0]); go("near", 0); }
  if (s.toNear) { if (!S.mine && s.t >= s.d1 + s.d2 * .93) near(); else if (S.mine && s.t > s.d1 + s.d2 + .13) { S.over = S.t; S.gone = p; S.shot = null; S.trail = []; const n = S.hits; say(n ? `${n} hit${n === 1 ? "" : "s"}. Best: ${S.best}. Tap to serve again` : "Missed it. Tap to serve again", true); } }
  else if (s.t >= s.d1 + s.d2) { if (S.mine && S.hits >= 11) { S.over = S.t; S.won = true; S.shot = null; S.trail = []; S.flash = 1; for (let i = 0; i < 90; i++) S.bits.push({ x: rand(-9, 9), y: rand(6, 16), z: rand(4, 30), vx: rand(-6, 6), vy: rand(2, 16), vz: rand(-4, 4), l: rand(1.2, 2.4), t: 0, col: [LIME, "#fff", "#ff7a3d", "#7db4ff"][i % 4], s: 1.6 }); navigator.vibrate?.([60, 40, 120]); say("11 hits. That's your point! Tap to play again", true); } else { S.swF = 1; S.far = s.c[0]; burst(s.c[0], 3, 43, 5, "#fff", 7); shoot(true); } }
}
// A little generous: past your paddle still counts for a moment.
function shadow(p) { const q = Q(p[0], 0, p[2]), r = q[2] * .5 * (1 + p[1] * .05); g.globalAlpha = clamp(.5 - p[1] * .03, .12, .5); g.fillStyle = "#04102e"; g.beginPath(); g.ellipse(q[0], q[1], r, r * .34, 0, 0, 7); g.fill(); g.globalAlpha = 1; }
function net() {
  const a = Q(-11, 0, 22), b = Q(11, 0, 22), a1 = Q(-11, 3, 22), b1 = Q(11, 3, 22), m = Q(0, 2.83, 22); g.fillStyle = "rgba(8,20,52,.42)"; g.beginPath(); g.moveTo(...a.slice(0, 2)); g.lineTo(a1[0], a1[1]); g.quadraticCurveTo(m[0], m[1] + 1, b1[0], b1[1]); g.lineTo(b[0], b[1]); g.fill(); g.strokeStyle = "rgba(255,255,255,.13)"; g.lineWidth = 1; g.beginPath(); for (let i = 1; i < 34; i++) { const x = lerp(a[0], b[0], i / 34); g.moveTo(x, a1[1] + 2); g.lineTo(x, a[1]); } for (let i = 1; i < 5; i++) { const y = lerp(a1[1], a[1], i / 5); g.moveTo(a[0], y); g.lineTo(b[0], y); } g.stroke();
  g.strokeStyle = "#fff"; g.lineWidth = Math.max(2.5, a[2] * .22); g.beginPath(); g.moveTo(a1[0], a1[1]); g.quadraticCurveTo(m[0], m[1] + 1, b1[0], b1[1]); g.stroke(); g.fillStyle = "#0a1a45"; for (const p of [[a, a1], [b, b1]]) g.fillRect(p[0][0] - 2.5, p[1][1] - 3, 5, p[0][1] - p[1][1] + 3);
}
function draw() {
  g.setTransform(D, 0, 0, D, 0, 0); const t = S.t, on = [t > .28 ? 1 : 0, t > .62 ? 1 : 0].map((v, i) => { const q = t - (i ? .62 : .28); return v * (q < .2 && !calm ? (Math.sin(q * 90) > -.2 ? 1 : .25) : 1); }), k = S.shake * 9; g.translate(Math.sin(t * 75) * k, Math.cos(t * 63) * k);
  g.drawImage(back, 0, 0, W, H); const dark = 1 - (on[0] + on[1]) / 2; if (dark) { g.fillStyle = `rgba(3,8,26,${dark * .86})`; g.fillRect(-20, -20, W + 40, H + 40); }
  lit.forEach((l, i) => { if (on[i]) { g.globalAlpha = on[i] * (.93 + .07 * Math.sin(t * 1.7 + i * 2)) + S.flash * .07; g.drawImage(l, 0, 0, W, H); } }); g.globalAlpha = 1;
  if (S.flash > .02) { g.fillStyle = `rgba(212,245,61,${S.flash * .22})`; g.fillRect(-20, -20, W + 40, H + 40); }
  for (const r of S.rings) { const q = Q(r.x, 0, r.z), p = r.t / .45, R = q[2] * (.5 + p * 2.2); g.strokeStyle = `rgba(255,255,255,${(1 - p) * .8})`; g.lineWidth = q[2] * .16 * (1 - p); g.beginPath(); g.ellipse(q[0], q[1], R, R * .34, 0, 0, 7); g.stroke(); }
  const s = S.shot, live = s && t >= S.t0, p = live ? spot(s) : null, f = Q(S.far, 3.2, 43.4), n = Q(S.near, 2.7, 1.2), ps = clamp(n[2] * 2.1, 60, 120);
  paddle(f[0] + f[2] * .8, f[1], f[2] * 2.5, .25 - S.swF * 1.3, "#ff7a3d", "#fff");
  if (p) shadow(p); const drawBall = () => { if (!p) return; S.trail.forEach((q, i) => { const c = Q(...q); g.globalAlpha = i / S.trail.length * .22; g.fillStyle = LIME; g.beginPath(); g.arc(c[0], c[1], c[2] * .52 * (i / S.trail.length), 0, 7); g.fill(); }); g.globalAlpha = 1; const q = Q(p[0], p[1], p[2]); ball(q[0], q[1], Math.max(4, q[2] * .56), t * (s.toNear ? 9 : -9)); };
  const behind = p && p[2] > 22; if (behind) drawBall(); net(); if (p && !behind) drawBall();
  for (const b of S.bits) { const q = Q(b.x, b.y, Math.max(-6, b.z)); g.globalAlpha = clamp(1.6 * (1 - b.t / b.l), 0, 1); g.fillStyle = b.col; const z = q[2] * .1 * (b.s || 1); g.save(); g.translate(q[0], q[1]); g.rotate(b.t * 9); g.fillRect(-z, -z * .6, z * 2, z * 1.2); g.restore(); } g.globalAlpha = 1;
  if (t > .9) { const hot = S.mine && s?.toNear && s.d1 + s.d2 - s.t < .36; if (hot) { g.globalAlpha = .35; g.fillStyle = LIME; g.beginPath(); g.arc(n[0] + ps * .1, n[1] + ps * .1, ps * 1.05, 0, 7); g.fill(); g.globalAlpha = 1; } paddle(n[0] + ps * .12, n[1] + ps * .16, ps, -.22 + S.swN * 1.15, "#123f9f", "#fff"); }
  // Missed: it goes right past you.
  if (S.over && !S.won && S.gone) { const q = (t - S.over) / .3; if (q < 1) { const c = Q(S.gone[0], S.gone[1] + q * 2, Math.max(cam.z + 2, S.gone[2] - q * 14)); ball(c[0], c[1], c[2] * .56, t * 9); } } if (!S.over) S.won = false;
}
let last = 0, seen = true, raf = 0;
function frame(now) { raf = 0; const dt = Math.min(.034, (now - last) / 1000 || 0); last = now; step(dt); draw(); if (seen && !document.hidden && !calm) raf = requestAnimationFrame(frame); }
const wake = () => { if (!raf && seen && !document.hidden && !calm) { last = performance.now(); raf = requestAnimationFrame(frame); } };
function start() {
  size(); let back2 = false; try { back2 = sessionStorage.getItem("pb1.home"); sessionStorage.setItem("pb1.home", 1); } catch {}
  if (calm) { S.t = 9; S.t0 = 0; shoot(true); S.shot.t = S.shot.d1 * .5; document.body.classList.add("go"); draw(); $("#say").hidden = true; return; }
  // The first ball drops out of the lights and bounces up to you.
  S.t = back2 ? 1 : 0; S.t0 = back2 ? 1 : .8; if (back2) document.body.classList.add("go"); S.shot = { toNear: true, a: [1.5, 26, 15], b: [-2.2, .12, 9], c: [-3.5, 3.1, 1.5], t: 0, d1: .5, d2: .52, first: true }; wake();
  setTimeout(() => document.body.classList.add("go"), 1500);
}
new IntersectionObserver(e => { seen = e[0].isIntersecting; wake(); }).observe(hero); document.addEventListener("visibilitychange", wake);
let w0 = innerWidth; addEventListener("resize", () => { if (innerWidth === w0 && matchMedia("(pointer:coarse)").matches) return; w0 = innerWidth; size(); if (calm) draw(); });
if (!calm) { cv.addEventListener("pointerdown", e => { if (e.button) return; tap(); }); cv.addEventListener("keydown", e => { if (e.key === " " || e.key === "Enter") { e.preventDefault(); if (!e.repeat) tap(); } }); } else cv.removeAttribute("tabindex");
start();

// ── Join with a code ────────────────────────────────────────────────────────
const dlg = $("#join"); $("#joinb").onclick = () => { dlg.showModal(); $("#jc").focus(); }; $("#jx").onclick = () => dlg.close(); dlg.onclick = e => { if (e.target === dlg) dlg.close(); };
$("#jf").onsubmit = e => { e.preventDefault(); const v = $("#jc").value.trim(), m = v.match(/(?:^|[^0-9a-f])([0-9a-f]{8})(?![0-9a-f])/i); if (m) { location.href = `play.html?e=${m[1].toLowerCase()}`; return; } $("#je").hidden = false; $("#je").textContent = "That doesn't look like an event code. It's the 8 letters and numbers at the end of the organizer's link."; };

// ── Deal a round ────────────────────────────────────────────────────────────
const NAMES = ["You", "Maya", "Chris", "Rosa", "Dev", "Tina", "Luis", "Kim", "Omar", "Jess"], floor = $("#floor"), seats = [...floor.querySelectorAll("[data-s]")], chips = NAMES.map((n, i) => { const c = document.createElement("span"); c.className = "chip" + (i ? "" : " me"); c.textContent = n; return c; });
let order = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9], round = 1, benched = {}, played = {}; const pair = (a, b) => [a, b].sort().join("-");
const card = () => { const i = order.indexOf(0), court = i < 4 ? 1 : 2, base = i < 4 ? 0 : 4, mate = NAMES[order[base + ((i - base) ^ 1)]], o = i - base < 2 ? 2 : 0; $("#pcourt").textContent = court; $("#pteam").textContent = `You & ${mate}`; $("#pvs").textContent = `${NAMES[order[base + o]]} & ${NAMES[order[base + o + 1]]}`; $("#pround").textContent = `Round ${round}`; };
const seat = () => order.forEach((p, i) => seats[i].appendChild(chips[p]));
const mark = () => { for (const i of [0, 2, 4, 6]) played[pair(order[i], order[i + 1])] = 1; for (const i of [8, 9]) benched[order[i]] = (benched[order[i]] || 0) + 1; };
seat(); mark(); card();
// Fair, like the real thing: whoever sat out plays, and nobody gets the same partner until they have to.
function next() {
  if (Object.keys(played).length > 28) played = {}; let best, low = 1e9; for (let k = 0; k < 400; k++) { const o = order.slice(); for (let i = 9; i; i--) { const j = Math.random() * (i + 1) | 0; [o[i], o[j]] = [o[j], o[i]]; } let c = 0; for (const i of [0, 2, 4, 6]) if (played[pair(o[i], o[i + 1])]) c += 3; for (const i of [8, 9]) c += (benched[o[i]] || 0) * 5 + (o[i] === 0 ? 99 : 0); if (c < low) { low = c; best = o; } if (!c) break; }
  const from = chips.map(c => c.getBoundingClientRect()); order = best; round++; seat(); mark(); const phone = $("#phone"); $("#deal").textContent = "Send another round"; floor.dataset.r = round;
  if (calm) return card();
  chips.forEach((c, i) => { const a = from[i], b = c.getBoundingClientRect(), dx = a.left - b.left, dy = a.top - b.top, at = order.indexOf(i) * 45; c.animate([{ transform: `translate(${dx}px,${dy}px)` }, { transform: `translate(${dx * .4}px,${dy * .4 - 34}px) scale(1.18)`, offset: .55 }, { transform: "none" }], { duration: 620, delay: at, easing: "cubic-bezier(.3,.8,.3,1)", fill: "backwards" }); });
  phone.animate([{ transform: "rotate(-3deg)" }, { transform: "rotate(-5deg) translateX(-5px)" }, { transform: "rotate(-1deg) translateX(5px)" }, { transform: "rotate(-4deg) translateX(-3px)" }, { transform: "rotate(-3deg)" }], { duration: 420, delay: 760 }); setTimeout(() => { card(); $("#pcard").animate([{ transform: "rotateX(88deg)" }, { transform: "none" }], { duration: 380, easing: "cubic-bezier(.2,1.4,.4,1)" }); }, 780);
}
let busy = false; const deal = () => { if (busy) return; busy = true; next(); setTimeout(() => busy = false, calm ? 50 : 1000); }; $("#deal").onclick = deal;
const io = new IntersectionObserver(e => { if (e[0].isIntersecting) { io.disconnect(); if (!calm) setTimeout(() => { if (round === 1) deal(); }, 500); } }, { threshold: .55 }); io.observe(floor);

// ── The real final entrance, from the live pages ────────────────────────────
$("#walk").onclick = async e => { const b = e.currentTarget, go = () => window.Show.final({ title: "The final", sub: "Winner takes the day", us: "You & Maya", them: "Luis & Kim", court: 1, small: "To 11, win by 2" }); if (window.Show) return go(); b.disabled = true; const s = document.createElement("script"); s.src = "show.js?v=3"; s.onload = () => { b.disabled = false; go(); }; s.onerror = () => { b.disabled = false; b.textContent = "That didn't load. Try again"; s.remove(); }; document.head.appendChild(s); };
if (calm) $("#walk").hidden = true;
try { if ((JSON.parse(localStorage.getItem("pb1.run.events")) || []).length) $("#run").textContent = "Open my events"; if (localStorage.getItem("pb1.account")) { const READY = false; $("#acct").textContent = READY ? "My PB1" : "My account"; if (READY) $("#acct").href = "my.html"; }; } catch {}
})();
