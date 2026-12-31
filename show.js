// PB1 on the web: the show. Court reveals, fire, match point, finishes, standings that race.
//
// Nothing here is needed to run or play an event. Pages call Show?.something(), every call is guarded, and every
// full-screen moment ends by itself or with a tap. If this file never loads, everything else works the same.
(() => {
"use strict";
const KEY = "pb1.show", LIME = "#d4f53d", BLUE = "#2e6bff", ORANGE = "#ff5a1f", INK = "#0b0b0e";
const mm = window.matchMedia ? matchMedia("(prefers-reduced-motion: reduce)") : { matches: false };
const saved = { get: k => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} } };
const mem = window.PB1Try ? { get: k => (k === KEY ? saved : PB1Try.store).get(k), set: (k, v) => (k === KEY ? saved : PB1Try.store).set(k, v) } : saved;      // practice events leave nothing behind
const chosen = () => mem.get(KEY);                             // true, false, or null when nobody's picked
const on = () => { const c = chosen(); return c == null ? !mm.matches : c; };
const safe = fn => (...a) => { try { return fn(...a); } catch (e) { console.warn("show:", e); } };
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const part = (t, a, b) => clamp((t - a) / (b - a));            // how far through a..b
const out3 = x => 1 - Math.pow(1 - x, 3), in3 = x => x * x * x;
const back = x => { const c = 1.9; return 1 + (c + 1) * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2); };
const lerp = (a, b, x) => a + (b - a) * x;
const rnd = i => { const s = Math.sin(i * 127.1 + 11.7) * 43758.5453; return s - Math.floor(s); };
const buzz = p => { try { navigator.vibrate?.(p); } catch {} };
const DISP = '"Barlow Condensed", "Arial Narrow", sans-serif';

// ── Drawing ───────────────────────────────────────────────────────────────────
// A canvas over the whole page. Never sharper than 2x, and softer still on phones that can't keep up.
let sharp = Math.min(2, window.devicePixelRatio || 1);
function sheet(z, touch) {
  const c = document.createElement("canvas");
  c.className = "show-sheet"; c.setAttribute("aria-hidden", "true");
  c.style.cssText = `position:fixed;inset:0;width:100%;height:100%;z-index:${z};pointer-events:${touch ? "auto" : "none"}`;
  document.body.appendChild(c);
  const g = c.getContext("2d");
  const fit = () => {
    const w = innerWidth, h = innerHeight, W = Math.round(w * sharp), H = Math.round(h * sharp);
    if (c.width !== W || c.height !== H) { c.width = W; c.height = H; }
    g.setTransform(W / w, 0, 0, H / h, 0, 0); g.clearRect(0, 0, w, h);
    return [w, h];
  };
  return { c, g, fit };
}
function text(g, s, x, y, size, { color = "#fff", max = 1e9, align = "center", weight = 900, italic = true } = {}) {
  s = String(s ?? "");
  const font = n => `${italic ? "italic " : ""}${weight} ${n}px ${DISP}`;
  g.font = font(size);
  const w = g.measureText(s).width;
  if (w > max) { size = size * max / w; g.font = font(size); }
  g.textAlign = align; g.textBaseline = "middle"; g.fillStyle = color; g.fillText(s, x, y);
  return size;
}
// A pickleball: round, lit from the top left, with holes that turn as it rolls.
const HOLES = (() => { const o = [], n = 26; for (let i = 0; i < n; i++) { const y = 1 - 2 * (i + .5) / n, r = Math.sqrt(1 - y * y), a = i * 2.39996; o.push([Math.cos(a) * r, y, Math.sin(a) * r]); } return o; })();
function ball(g, x, y, r, turn = 0, alpha = 1) {
  if (!(r > .5)) return;
  g.save(); g.globalAlpha *= alpha; g.translate(x, y);
  const f = g.createRadialGradient(-r * .35, -r * .4, r * .1, 0, 0, r);
  f.addColorStop(0, "#f6ffb0"); f.addColorStop(.45, LIME); f.addColorStop(1, "#8fae12");
  g.fillStyle = f; g.beginPath(); g.arc(0, 0, r, 0, 7); g.fill();
  const c = Math.cos(turn), s = Math.sin(turn), c2 = Math.cos(turn * .6), s2 = Math.sin(turn * .6);
  g.fillStyle = "rgba(50,64,0,.82)";
  for (const [a, b, d] of HOLES) {
    const X = a * c - d * s, z0 = a * s + d * c, Y = b * c2 - z0 * s2, z = b * s2 + z0 * c2;
    if (z < .12) continue;
    g.save(); g.translate(X * r * .93, Y * r * .93); g.rotate(Math.atan2(Y, X)); g.beginPath(); g.ellipse(0, 0, r * .125 * z, r * .125, 0, 0, 7); g.fill(); g.restore();
  }
  g.restore();
}
function ring(g, x, y, r, w, a, color = LIME) { if (a <= 0 || r <= 0) return; g.save(); g.globalAlpha *= a; g.strokeStyle = color; g.lineWidth = w; g.beginPath(); g.arc(x, y, r, 0, 7); g.stroke(); g.restore(); }
function glow(g, x, y, r, color, a) { const f = g.createRadialGradient(x, y, 0, x, y, Math.max(1, r)); f.addColorStop(0, color); f.addColorStop(1, "transparent"); g.save(); g.globalAlpha *= a; g.fillStyle = f; g.fillRect(x - r, y - r, r * 2, r * 2); g.restore(); }
function dust(g, x, y, t, n, far, seed = 0, colors = [LIME, "#fff"]) {
  if (t <= 0 || t >= 1) return;
  g.save();
  for (let i = 0; i < n; i++) {
    const a = rnd(i + seed) * 6.283, v = .35 + rnd(i + seed + 50) * .65, d = far * v * out3(t), s = (2 + rnd(i + seed + 90) * 5) * (1 - t);
    g.globalAlpha = 1 - t; g.fillStyle = colors[i % colors.length];
    g.beginPath(); g.arc(x + Math.cos(a) * d, y + Math.sin(a) * d + far * .35 * t * t, Math.max(.3, s), 0, 7); g.fill();
  }
  g.restore();
}
function rain(g, w, h, t, n = 90) {
  const colors = [LIME, "#fff", BLUE, ORANGE, "#ffd34d"];
  g.save();
  for (let i = 0; i < n; i++) {
    const d = rnd(i) * 1.1, u = t - d; if (u < 0) continue;
    const y = -30 + u * h * (.34 + rnd(i + 200) * .3), x = rnd(i + 100) * w + Math.sin(u * 3 + i) * 22; if (y > h + 30) continue;
    g.save(); g.translate(x, y); g.rotate(u * (3 + rnd(i + 5) * 5)); g.scale(1, Math.cos(u * 7 + i)); g.fillStyle = colors[i % 5]; g.fillRect(-5, -8, 10, 16); g.restore();
  }
  g.restore();
}
// Slanted bars that cut the picture in and out, like a TV broadcast.
function slats(g, w, h, x, color = LIME, dark = INK) {
  const n = 7, H = h / n + 2, lean = 60;
  for (let i = 0; i < n; i++) {
    const p = clamp(x * 1.6 - (i % 2 ? .28 : 0) - i * .045), left = i % 2 === 0, W = (w + lean * 2) * out3(p); if (p <= 0) continue;
    for (const [c, inset] of [[color, 0], [dark, 26]]) {
      const len = Math.max(0, W - inset * (1 - p)); g.fillStyle = c; g.beginPath();
      const y = i * h / n - 1, a = left ? -lean : w + lean, b = left ? a + len : a - len;
      g.moveTo(a, y); g.lineTo(b + 24, y); g.lineTo(b - 24, y + H); g.lineTo(a, y + H); g.fill();
    }
  }
}

// ── Full-screen moments, one at a time ────────────────────────────────────────
const line = []; let playing = null;
// draw(t, g, w, h) from 0 to `secs`. A tap jumps to `skip`. It always ends, even if the page was hidden for a while.
function scene(secs, draw, { skip = secs, touch = true, cues = [], label = "" } = {}) {
  if (!on()) return Promise.resolve();
  return new Promise(done => { line.push({ secs, draw, skip, touch, cues: [...cues], label, done }); if (line.length > 3) line.shift().done(); next(); });
}
const shown = fn => document.hidden ? document.addEventListener("visibilitychange", function f() { if (!document.hidden) { document.removeEventListener("visibilitychange", f); setTimeout(fn, 250); } }) : fn();
function next() {
  if (playing || !line.length) return;
  const s = playing = line.shift();
  shown(() => {
    const p = sheet(60, s.touch), done = () => { if (playing !== s) return; playing = null; p.c.remove(); clearTimeout(s.end); s.done(); next(); };
    let t0 = performance.now(), slow = 0, last = t0;
    s.end = setTimeout(done, s.secs * 1000 + 2500);            // whatever happens, it's gone by now
    p.c.addEventListener("pointerdown", e => { e.preventDefault(); const t = (performance.now() - t0) / 1000; if (t > .25 && t < s.skip) t0 -= (s.skip - t) * 1000; });
    const frame = now => {
      if (playing !== s) return;
      const t = (now - t0) / 1000;
      if (now - last > 40 && ++slow > 12 && sharp > 1) { sharp = 1; slow = 0; }
      last = now;
      if (t >= s.secs) return done();
      while (s.cues.length && s.cues[0][0] <= t) buzz(s.cues.shift()[1]);
      try { const [w, h] = p.fit(); s.draw(Math.max(0, t), p.g, w, h); } catch (e) { console.warn("show:", e); return done(); }
      requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  });
}
const ready = fn => { try { Promise.race([document.fonts.load(`italic 900 80px "Barlow Condensed"`), new Promise(r => setTimeout(r, 500))]).then(fn, fn); } catch { fn(); } };

// A new round: the ball flies in, smacks the middle, and your court number is what's left.
function reveal(o) {
  ready(safe(() => {
    if (o.bye) return bench(o);
    const END = 4.6, OUT = 4.15, us = o.us.join(" & "), them = o.them.join(" & ");
    scene(END, (t, g, w, h) => {
      const x = part(t, 0, .5), gone = part(t, OUT, END), cx = w / 2, cy = h * .36, B = Math.min(w * .56, h * .3, 280);
      g.save();
      if (gone > 0) { g.globalAlpha = 1 - gone; g.translate(cx, cy); g.scale(1 + gone * .35, 1 + gone * .35); g.translate(-cx, -cy); }
      slats(g, w, h, x);
      if (x >= .99) { g.fillStyle = INK; g.fillRect(-w, -h, w * 3, h * 3); }
      const HIT = .95, hit = t - HIT, kick = hit > 0 ? Math.exp(-hit * 9) * 13 : 0;
      g.translate(Math.sin(t * 71) * kick, Math.cos(t * 63) * kick);
      // The lights and the court.
      const up = part(t, .4, 1.1);
      if (up > 0) {
        for (const [px, tx] of [[.08, .5], [.92, .5], [.35, .2], [.65, .8]]) {
          const f = g.createLinearGradient(0, 0, 0, h * .8); f.addColorStop(0, `rgba(190,215,255,${.2 * up})`); f.addColorStop(1, "transparent"); g.fillStyle = f;
          const s = Math.sin(t * .8 + px * 9) * w * .06; g.beginPath(); g.moveTo(px * w - 8, -10); g.lineTo(px * w + 8, -10); g.lineTo(tx * w + w * .2 + s, h * .85); g.lineTo(tx * w - w * .2 + s, h * .85); g.fill();
        }
        g.save(); g.globalAlpha *= up * .5; g.strokeStyle = "#5d7fc4"; g.lineWidth = 2;
        const P = (u, v) => [cx + (u - .5) * w * lerp(.7, 2.1, v), lerp(h * .62, h * 1.06, v * v * .6 + v * .4)];
        for (const [a, b] of [[[0, 0], [1, 0]], [[0, 0], [0, 1]], [[1, 0], [1, 1]], [[0, .38], [1, .38]], [[.5, .38], [.5, 1]]]) { g.beginPath(); g.moveTo(...P(...a)); g.lineTo(...P(...b)); g.stroke(); }
        g.restore();
      }
      text(g, o.round || "", cx, h * .11, Math.min(34, w * .08), { color: `rgba(255,255,255,${part(t, .5, .8)})`, max: w * .86 });
      if (hit < 0) {
        const u = part(t, .3, HIT), bx = lerp(-60, cx, u), by = lerp(h * 1.05, cy, u) - Math.sin(u * Math.PI) * h * .24, r = lerp(24, B * .4, in3(u));
        for (let i = 5; i > 0; i--) { const q = clamp(u - i * .035); ball(g, lerp(-60, cx, q), lerp(h * 1.05, cy, q) - Math.sin(q * Math.PI) * h * .24, lerp(24, B * .4, in3(q)), t * 14, .09); }
        if (u > 0) ball(g, bx, by, r, t * 14);
      } else {
        glow(g, cx, cy, B * 1.7, "rgba(212,245,61,.55)", Math.max(.35, 1 - hit * 1.4));
        ring(g, cx, cy, B * .5 + hit * w * 1.3, 14 * (1 - part(hit, 0, .6)), 1 - part(hit, 0, .6)); ring(g, cx, cy, B * .4 + hit * w * .8, 6, .7 - hit, "#fff");
        const s = back(part(hit, 0, .34)) * (1 + Math.sin(t * 3) * .008);
        g.save(); g.translate(cx, cy); g.scale(s, s); g.rotate((1 - part(hit, 0, .34)) * -.25);
        g.fillStyle = LIME; g.beginPath(); g.roundRect ? g.roundRect(-B / 2, -B / 2, B, B, B * .09) : g.rect(-B / 2, -B / 2, B, B); g.fill();
        text(g, "COURT", 0, -B * .34, B * .15, { color: "#000", italic: false, weight: 800 });
        text(g, o.court, -B * .02, B * .1, B * .74, { color: "#000", max: B * .84 });
        g.restore();
        dust(g, cx, cy, part(hit, 0, .8), 34, w * .62, o.court * 7);
        if (hit < .12) { g.fillStyle = `rgba(255,255,255,${.75 * (1 - hit / .12)})`; g.fillRect(-w, -h, w * 3, h * 3); }
      }
      // The two sides slide in and meet.
      const bar = (y, s, color, at, from) => {
        const p = part(t, at, at + .4); if (p <= 0) return; const X = (1 - out3(p)) * from * (w + 80), H = Math.min(74, h * .1);
        g.save(); g.translate(X, y); g.fillStyle = color; g.beginPath(); g.moveTo(w * .05 + 14, 0); g.lineTo(w * .95 + 6, 0); g.lineTo(w * .95 - 14, H); g.lineTo(w * .05 - 6, H); g.fill();
        text(g, s, cx, H / 2 + 2, H * .58, { max: w * .78 }); g.restore();
      };
      const y1 = Math.max(h * .6, cy + B * .66), H = Math.min(74, h * .1);
      bar(y1, us, BLUE, 1.45, -1); bar(y1 + H + 44, them, ORANGE, 1.75, 1);
      const v = part(t, 2.05, 2.3); if (v > 0) { g.save(); g.translate(cx, y1 + H + 22); g.scale(lerp(3, 1, out3(v)), lerp(3, 1, out3(v))); g.globalAlpha *= v; text(g, "VS", 0, 1, 32); g.restore(); dust(g, cx, y1 + H + 22, part(t, 2.3, 2.8), 14, 90, 3); }
      g.restore();
    }, { skip: OUT, cues: [[.95, [70]], [2.3, 25]], label: "reveal" });
  }));
}
// Sitting out: the ball rolls in and takes a seat.
function bench(o) {
  const END = 3.4, OUT = 3;
  scene(END, (t, g, w, h) => {
    const gone = part(t, OUT, END), y = h * .56, r = Math.min(46, w * .11); g.save(); g.globalAlpha = 1 - gone;
    slats(g, w, h, part(t, 0, .5), "#5c5c6c"); if (t > .5) { g.fillStyle = INK; g.fillRect(0, 0, w, h); }
    const a = part(t, .45, .75); g.globalAlpha *= a;
    g.fillStyle = "#3a3a48"; g.fillRect(w * .14, y, w * .72, 14); g.fillRect(w * .2, y + 14, 12, h * .1); g.fillRect(w * .8 - 12, y + 14, 12, h * .1);
    const u = out3(part(t, .6, 1.9)), sit = part(t, 1.9, 2.15); ball(g, lerp(-r, w / 2, u), y - r + Math.sin(sit * Math.PI) * 5, r, u * 9);
    text(g, o.round || "", w / 2, h * .16, Math.min(32, w * .08), { color: "#b9b9c6", max: w * .86 });
    text(g, "Take a breather", w / 2, h * .28, Math.min(64, w * .15), { max: w * .88 });
    text(g, "You sit out this round", w / 2, h * .35, Math.min(26, w * .062), { color: "#c9c9d4", italic: false, weight: 700, max: w * .88 });
    g.restore();
  }, { skip: OUT, cues: [[1.9, 20]], label: "bench" });
}

// A word that slams across the page and is gone. The page underneath keeps working.
function slam(word, { color = LIME, ink = "#000", secs = 1.5, small = "", red = false } = {}) {
  ready(safe(() => scene(secs, (t, g, w, h) => {
    const into = 1 - Math.pow(1 - part(t, 0, .3), 3), away = part(t, secs - .35, secs), mid = document.getElementById("call"), H = Math.min(130, w * .29, h * (mid ? .13 : .24)), y = mid ? h * .5 - H / 2 : h * .36, X = (into - 1) * (w + 160) + away * away * (w + 180);
    if (red) { const b = Math.exp(-((t * 2) % 1) * 5) * (1 - away), f = g.createRadialGradient(w / 2, h / 2, Math.min(w, h) * .3, w / 2, h / 2, Math.max(w, h) * .65); f.addColorStop(0, "transparent"); f.addColorStop(1, `rgba(255,35,20,${.6 * b})`); g.fillStyle = f; g.fillRect(0, 0, w, h); }
    g.save(); g.translate(X, y); g.fillStyle = "rgba(0,0,0,.5)"; g.fillRect(-w, 8, w * 3, H); g.fillStyle = color; g.beginPath(); g.moveTo(-60, 0); g.lineTo(w + 70, -8); g.lineTo(w + 60, H); g.lineTo(-70, H + 8); g.fill();
    text(g, word, w / 2, H * (small ? .42 : .53), H * (small ? .62 : .8), { color: ink, max: w * .9 }); if (small) text(g, small, w / 2, H * .82, H * .2, { color: ink, italic: false, weight: 800, max: w * .9 });
    g.restore();
  }, { touch: false, cues: [[.2, 60]], label: word })));
}

// You're checked in: smack.
function checkedIn(name) {
  ready(safe(() => scene(2, (t, g, w, h) => {
    const gone = part(t, 1.65, 2), cx = w / 2, cy = h * .4, hit = t - .5, R = Math.min(96, w * .22); g.save(); g.globalAlpha = 1 - gone;
    g.fillStyle = `rgba(6,8,14,${.93 * part(t, 0, .2)})`; g.fillRect(0, 0, w, h);
    if (hit < 0) ball(g, cx, lerp(-90, cy, in3(part(t, .1, .5))), R, t * 9);
    else {
      const s = 1 - Math.exp(-hit * 10) * Math.cos(hit * 24) * .28; ring(g, cx, cy, R + hit * w, 10 * (1 - part(hit, 0, .6)), 1 - part(hit, 0, .6)); dust(g, cx, cy, part(hit, 0, .8), 26, w * .5, 4);
      g.save(); g.translate(cx, cy); g.scale(2 - s, s); ball(g, 0, 0, R, 4.2 + hit * .4); g.restore();
      const k = part(hit, .12, .45); g.save(); g.strokeStyle = "#0b0b0e"; g.lineWidth = R * .2; g.lineCap = "round"; g.lineJoin = "round"; g.beginPath(); g.moveTo(cx - R * .42, cy + R * .02);
      const a = part(k, 0, .4), b = part(k, .4, 1); g.lineTo(cx - R * .42 + a * R * .3, cy + R * .02 + a * R * .32); if (b > 0) g.lineTo(cx - R * .12 + b * R * .58, cy + R * .34 - b * R * .68); if (k > 0) g.stroke(); g.restore();
      const n = part(hit, .2, .5); g.globalAlpha *= n; text(g, "You're in", cx, cy + R + 56 + (1 - out3(n)) * 30, Math.min(66, w * .16)); text(g, name || "", cx, cy + R + 104, Math.min(28, w * .07), { color: LIME, max: w * .85 });
    }
    g.restore();
  }, { skip: 1.65, cues: [[.5, 60]], label: "in" })));
}

// The event is made: everyone's name is dealt out to their court.
function deal(courts, title) {
  ready(safe(() => {
    const list = courts.slice(0, 8), n = list.length; if (!n) return; const END = 2.5 + n * .12, OUT = END - .4;
    scene(END, (t, g, w, h) => {
      const gone = part(t, OUT, END); g.save(); g.globalAlpha = 1 - gone; slats(g, w, h, part(t, 0, .5)); if (t > .5) { g.fillStyle = INK; g.fillRect(0, 0, w, h); }
      const cols = w > 620 || n > 4 ? 2 : 1, rows = Math.ceil(n / cols), W = Math.min(300, (w - 32 - (cols - 1) * 12) / cols), H = Math.min(112, (h * .74 - (rows - 1) * 12) / rows), L = (w - cols * W - (cols - 1) * 12) / 2, T = Math.max(h * .17, (h - rows * (H + 12)) / 2 - h * .04);
      text(g, title || "", w / 2, T - h * .07, Math.min(44, w * .1), { max: w * .88, color: `rgba(255,255,255,${part(t, .4, .7)})` });
      list.forEach((c, i) => {
        const p = part(t, .5 + i * .1, .95 + i * .1); if (p <= 0) return; const X = L + (i % cols) * (W + 12), Y = T + Math.floor(i / cols) * (H + 12);
        g.save(); g.translate(lerp(w / 2, X + W / 2, out3(p)), lerp(h * 1.1, Y + H / 2, out3(p))); g.rotate((1 - p) * (i % 2 ? .7 : -.7));
        g.fillStyle = "#1d1d27"; g.fillRect(-W / 2, -H / 2, W, H); g.fillStyle = LIME; g.fillRect(-W / 2, -H / 2, H * .62, H); text(g, "COURT", -W / 2 + H * .31, -H * .28, H * .13, { color: "#000", italic: false, weight: 800 }); text(g, c.court, -W / 2 + H * .3, H * .08, H * .56, { color: "#000", max: H * .54 });
        [[c.a, -H * .22, "#8fb3ff"], [c.b, H * .24, "#ffab85"]].forEach(([s, y, col], k) => { const q = part(t, .95 + i * .1 + k * .1, 1.2 + i * .1 + k * .1); if (q > 0) { g.save(); g.globalAlpha *= q; text(g, s, -W / 2 + H * .62 + 12 + (1 - out3(q)) * 40, y, Math.min(24, H * .27), { align: "left", max: W - H * .62 - 22, color: col, italic: false, weight: 800 }); g.restore(); } });
        g.restore();
      });
      g.restore();
    }, { skip: OUT, label: "deal" });
  }));
}
// Pairings go out: a serve across the page.
function served(word = "Sent to every phone") {
  ready(safe(() => scene(1.5, (t, g, w, h) => {
    const u = part(t, 0, .75), X = q => lerp(-40, w + 60, q), Y = q => h * .62 - Math.sin(q * Math.PI) * h * .34;
    for (let i = 9; i > 0; i--) { const q = u - i * .025; if (q > 0 && u < 1) ball(g, X(q), Y(q), 24 - i, t * 16, .12); } if (u < 1) ball(g, X(u), Y(u), 26, t * 16);
    const p = part(t, .3, .55), a = 1 - part(t, 1.2, 1.5); if (p > 0) { g.save(); g.globalAlpha = a; const H = 58, W = Math.min(w - 40, 380); g.translate(w / 2, h * .4); g.scale(back(p), back(p)); g.fillStyle = LIME; g.beginPath(); g.moveTo(-W / 2 + 12, -H / 2); g.lineTo(W / 2 + 6, -H / 2); g.lineTo(W / 2 - 12, H / 2); g.lineTo(-W / 2 - 6, H / 2); g.fill(); text(g, word, 0, 2, 32, { color: "#000", max: W - 40 }); g.restore(); }
  }, { touch: false, label: "served" })));
}

// The score is in. Winning gets the lights; losing gets a handshake.
function finish({ won, mine, theirs, us, them, note }) {
  ready(safe(() => {
    const END = won ? 4 : 2.8, OUT = END - .4;
    scene(END, (t, g, w, h) => {
      const gone = part(t, OUT, END), cx = w / 2, HIT = .9, hit = t - HIT; g.save(); g.globalAlpha = 1 - gone; slats(g, w, h, part(t, 0, .45), won ? LIME : "#5c5c6c"); if (t > .45) { g.fillStyle = INK; g.fillRect(0, 0, w, h); }
      const kick = won && hit > 0 ? Math.exp(-hit * 8) * 12 : 0; g.translate(Math.sin(t * 70) * kick, Math.cos(t * 60) * kick);
      if (won && hit > 0) { g.save(); g.translate(cx, h * .4); g.rotate(t * .18); g.globalAlpha *= .16 * part(hit, 0, .5); for (let i = 0; i < 12; i++) { g.rotate(Math.PI / 6); g.fillStyle = LIME; g.beginPath(); g.moveTo(0, 0); g.lineTo(-w * .13, -h); g.lineTo(w * .13, -h); g.fill(); } g.restore(); glow(g, cx, h * .4, w * .8, "rgba(212,245,61,.4)", 1); }
      // The score counts up, then the result lands on it.
      const u = out3(part(t, .3, HIT)), a = Math.round(mine * u), b = Math.round(theirs * u), S = Math.min(150, w * .34);
      const s = hit > 0 ? 1 + Math.exp(-hit * 7) * .25 : 1; g.save(); g.translate(cx, h * .44); g.scale(s, s); text(g, a, -S * .62, 0, S, { color: won ? LIME : "#fff" }); text(g, "–", 0, -S * .05, S * .5, { color: "#77778a" }); text(g, b, S * .62, 0, S, { color: won ? "#fff" : "#b9b9c6" }); g.restore();
      if (hit > 0) { const p = part(hit, 0, .28); g.save(); g.globalAlpha *= p; g.translate(cx, h * .24); g.scale(lerp(2.4, 1, out3(p)), lerp(2.4, 1, out3(p))); text(g, won ? "Winners!" : "Good game", 0, 0, Math.min(92, w * .2), { max: w * .9, color: won ? "#fff" : "#d7d7e0" }); g.restore();
        if (won) { ring(g, cx, h * .44, hit * w * 1.2, 12 * (1 - part(hit, 0, .7)), 1 - part(hit, 0, .7)); dust(g, cx, h * .44, part(hit, 0, .9), 40, w * .7, 9); }
        const q = part(hit, .3, .6); g.globalAlpha *= q; text(g, us, cx, h * .6, Math.min(34, w * .08), { max: w * .88 }); text(g, `vs ${them}`, cx, h * .6 + 38, Math.min(24, w * .058), { max: w * .88, color: "#a8a8b6", italic: false, weight: 700 }); text(g, note ?? "Sent to the organizer ✓", cx, h * .74, Math.min(22, w * .055), { color: LIME, italic: false, weight: 700, max: w * .88 }); }
      if (won && hit > 0) { g.globalAlpha = 1 - gone; rain(g, w, h, hit); }
      g.restore();
    }, { skip: OUT, cues: won ? [[.9, [60, 40, 120]]] : [[.9, 40]], label: "finish" });
  }));
}

// The podium: third, second, then the champion.
function podium(names, title = "", you = "") {
  ready(safe(() => {
    const p3 = (names || []).slice(0, 3); if (!p3.length) return; const END = 5.6, OUT = 5.1, when = [2.1, 1.35, .7], col = ["#e8b923", "#c3c7cc", "#d0884a"], tall = [.34, .25, .18], at = [1, 0, 2];
    scene(END, (t, g, w, h) => {
      const gone = part(t, OUT, END), W = Math.min(w * .29, 190), cx = w / 2, base = h * .84; g.save(); g.globalAlpha = 1 - gone; slats(g, w, h, part(t, 0, .5)); if (t > .5) { g.fillStyle = INK; g.fillRect(0, 0, w, h); }
      const win = t - when[0] - .4; if (win > 0) { glow(g, cx, h * .4, w * .9, "rgba(232,185,35,.35)", part(win, 0, .4)); g.save(); g.globalAlpha *= .3 * part(win, 0, .4); const f = g.createLinearGradient(0, 0, 0, base); f.addColorStop(0, "#fff"); f.addColorStop(1, "transparent"); g.fillStyle = f; g.beginPath(); g.moveTo(cx - 14, 0); g.lineTo(cx + 14, 0); g.lineTo(cx + W * .8, base); g.lineTo(cx - W * .8, base); g.fill(); g.restore(); }
      text(g, title, cx, h * .08, Math.min(40, w * .095), { max: w * .88, color: `rgba(255,255,255,${part(t, .4, .7)})` });
      p3.forEach((n, i) => {
        const p = part(t, when[i], when[i] + .45); if (p <= 0) return; const X = cx + (at[i] - 1) * (W + 6), H = h * tall[i] * back(p);
        g.fillStyle = col[i]; g.fillRect(X - W / 2, base - H, W, H); g.fillStyle = "rgba(0,0,0,.18)"; g.fillRect(X - W / 2, base - H, W, 8); text(g, i + 1, X, base - H * .5, Math.min(H * .7, W * .8), { color: "rgba(0,0,0,.72)" });
        const q = part(t, when[i] + .3, when[i] + .6), parts = String(n).split(" & "), size = Math.min(i ? 24 : 32, W * .24); g.save(); g.globalAlpha *= q; parts.forEach((s, k) => text(g, s, X, base - h * tall[i] - 24 - (parts.length - 1 - k) * size * 1.05 - (1 - out3(q)) * 40, size, { max: W * 1.06, color: i ? "#fff" : LIME })); g.restore();
        dust(g, X, base - h * tall[i], part(t, when[i] + .35, when[i] + 1), i ? 12 : 34, i ? 90 : w * .5, i * 9, [col[i], "#fff"]);
      });
      if (win > 0) { ball(g, cx, base - h * tall[0] - 88 - Math.abs(Math.sin(win * 4)) * 40 * Math.exp(-win * .7) - (p3[0].includes(" & ") ? 26 : 0), 24, win * 3, part(win, 0, .2)); rain(g, w, h, win, 110); if (you) text(g, you, cx, h * .91, Math.min(30, w * .07), { max: w * .88, color: `rgba(212,245,61,${part(win, .5, .9)})` }); }
      g.restore();
    }, { skip: OUT, cues: [[1.1, 30], [1.75, 40], [2.5, [80, 50, 160]]], label: "podium" });
  }));
}

// ── Playoffs: the lights go down and everything turns gold ────────────────────
const GOLD = "#ffd34d", GOLDS = [GOLD, "#fff4c2", "#d99a12", "#fff"];
function cup(g, x, y, s, shine = 0) {                          // a trophy, `s` tall, standing on (x, y)
  const f = g.createLinearGradient(-s * .4, 0, s * .4, 0); f.addColorStop(0, "#9a6206"); f.addColorStop(.28, "#ffe48a"); f.addColorStop(.5, "#e8a91d"); f.addColorStop(.75, "#fff0b0"); f.addColorStop(1, "#8a5505");
  g.save(); g.translate(x, y); g.strokeStyle = f; g.lineWidth = s * .055; for (const k of [-1, 1]) { g.beginPath(); g.moveTo(k * s * .27, -s * .9); g.bezierCurveTo(k * s * .56, -s * .94, k * s * .52, -s * .52, k * s * .17, -s * .5); g.stroke(); }
  const body = () => { g.beginPath(); g.moveTo(-s * .31, -s); g.lineTo(s * .31, -s); g.bezierCurveTo(s * .3, -s * .6, s * .2, -s * .43, s * .055, -s * .38); g.lineTo(s * .055, -s * .24); g.lineTo(s * .19, -s * .17); g.lineTo(-s * .19, -s * .17); g.lineTo(-s * .055, -s * .24); g.lineTo(-s * .055, -s * .38); g.bezierCurveTo(-s * .2, -s * .43, -s * .3, -s * .6, -s * .31, -s); g.closePath(); };
  g.fillStyle = f; body(); g.fill(); g.fillStyle = "#7a4a03"; g.beginPath(); g.ellipse(0, -s, s * .31, s * .045, 0, 0, 7); g.fill(); g.fillStyle = "#1b1408"; g.fillRect(-s * .25, -s * .17, s * .5, s * .17); g.fillStyle = f; g.fillRect(-s * .15, -s * .125, s * .3, s * .075);
  ball(g, 0, -s * .72, s * .115, 2.2); g.save(); body(); g.clip(); g.globalCompositeOperation = "lighter"; const X = lerp(-s, s, (shine * .45) % 1); const b = g.createLinearGradient(X - s * .16, 0, X + s * .16, 0); b.addColorStop(0, "transparent"); b.addColorStop(.5, "rgba(255,255,255,.75)"); b.addColorStop(1, "transparent"); g.fillStyle = b; g.fillRect(-s, -s * 1.1, s * 2, s * 1.2); g.restore(); g.restore();
}
function rays(g, x, y, r, turn, a, color = GOLD) { g.save(); g.translate(x, y); g.rotate(turn); g.globalAlpha *= a; const f = g.createRadialGradient(0, 0, 0, 0, 0, r); f.addColorStop(0, color); f.addColorStop(1, "transparent"); g.fillStyle = f; for (let i = 0; i < 14; i++) { g.rotate(Math.PI / 7); g.beginPath(); g.moveTo(0, 0); g.lineTo(-r * .1, -r); g.lineTo(r * .1, -r); g.fill(); } g.restore(); }
function flecks(g, w, h, t, n = 46) { g.save(); for (let i = 0; i < n; i++) { const u = (rnd(i) + t * (.05 + rnd(i + 40) * .09)) % 1, x = (rnd(i + 80) + Math.sin(t * .7 + i) * .02) * w, y = h * (1.04 - u * 1.1); g.globalAlpha = Math.sin(u * Math.PI) * (.35 + .5 * Math.abs(Math.sin(t * 2.4 + i))); g.fillStyle = GOLDS[i % 3]; g.beginPath(); g.arc(x, y, 1 + rnd(i + 120) * 2.4, 0, 7); g.fill(); } g.restore(); }
const plate = (g, w, H, color) => { g.fillStyle = color; g.beginPath(); g.moveTo(w * .05 + 14, 0); g.lineTo(w * .95 + 6, 0); g.lineTo(w * .95 - 14, H); g.lineTo(w * .05 - 6, H); g.closePath(); g.fill(); g.strokeStyle = GOLD; g.lineWidth = 3; g.stroke(); };

// The walkout: dark arena, two gold spotlights find the trophy, then both teams are called out.
// { title, sub, us, them, court, small }
function final(o) {
  ready(safe(() => {
    const END = 7, OUT = 6.5;
    scene(END, (t, g, w, h) => {
      const gone = part(t, OUT, END), cx = w / 2, HIT = 1.55, hit = t - HIT, up = out3(part(t, 2.5, 3.05)), S = Math.min(h * .27, w * .56, 250), base = lerp(h * .55, h * .35, up), size = S * lerp(1, .74, up);
      g.save(); g.globalAlpha = 1 - gone; g.fillStyle = `rgba(4,3,2,${part(t, 0, .35)})`; g.fillRect(0, 0, w, h);
      const kick = hit > 0 ? Math.exp(-hit * 7) * 12 : 0; g.translate(Math.sin(t * 70) * kick, Math.cos(t * 62) * kick);
      // The spotlights hunt, then lock on.
      const lock = out3(part(t, .35, 1.4)), lit = part(t, .3, .6); g.save(); g.globalCompositeOperation = "lighter"; g.globalAlpha *= lit;
      for (const k of [-1, 1]) { const x = lerp(cx - k * w * .42 + Math.sin(t * 5 + k) * w * .12, cx, lock), y = base; const f = g.createLinearGradient(cx + k * w * .55, 0, x, y); f.addColorStop(0, "rgba(255,225,140,.55)"); f.addColorStop(1, "rgba(255,205,90,.12)"); g.fillStyle = f; g.beginPath(); g.moveTo(cx + k * w * .55 - 8, -20); g.lineTo(cx + k * w * .55 + 8, -20); g.lineTo(x + S * .62, y); g.lineTo(x - S * .62, y); g.fill(); }
      g.restore(); g.save(); g.globalAlpha *= lit * .8; g.translate(cx, base); g.scale(1, .2); glow(g, 0, 0, w * .55, "rgba(255,205,90,.6)", 1); g.restore();
      if (hit > 0) { rays(g, cx, base - size * .6, Math.max(w, h) * .8, t * .16, .26 * part(hit, 0, .5)); glow(g, cx, base - size * .6, w * .7, "rgba(255,205,90,.5)", 1); }
      // The trophy rises out of the dark.
      const r = part(t, .95, HIT); if (r > 0) { g.save(); g.globalAlpha *= part(r, 0, .4); cup(g, cx, base + (1 - back(r)) * S * .55, size, hit); g.restore(); }
      if (hit > 0) { ring(g, cx, base - size * .6, 30 + hit * w * 1.2, 12 * (1 - part(hit, 0, .7)), 1 - part(hit, 0, .7), GOLD); dust(g, cx, base - size * .6, part(hit, 0, 1), 44, w * .75, 6, GOLDS); if (hit < .12) { g.fillStyle = `rgba(255,240,200,${.7 * (1 - hit / .12)})`; g.fillRect(-w, -h, w * 3, h * 3); } flecks(g, w, h, t); }
      // What this is.
      const ti = part(hit, .05, .38); if (ti > 0) { const y = lerp(h * .7, h * .43, up), z = lerp(3.2, 1, out3(ti)); g.save(); g.globalAlpha *= ti; g.translate(cx, y); g.scale(z, z); text(g, o.title || "The final", 0, 0, Math.min(86, w * .19), { color: GOLD, max: w * .9 }); g.restore(); const q = part(hit, .4, .7); if (q > 0) { g.save(); g.globalAlpha *= q; text(g, o.sub || "", cx, y + Math.min(58, w * .13), Math.min(28, w * .066), { max: w * .88 }); g.restore(); } }
      // The walkout.
      const H = Math.min(78, h * .1), y1 = h * .56, side = (y, s, color, at, from) => { const p = part(t, at, at + .5); if (p <= 0) return; g.save(); g.translate((1 - out3(p)) * from * (w + 90), y); plate(g, w, H, color); const x = lerp(-w * .3, w * 1.3, part(t, at + .4, at + 1.3)); g.save(); g.clip(); const b = g.createLinearGradient(x - 60, 0, x + 60, 0); b.addColorStop(0, "transparent"); b.addColorStop(.5, "rgba(255,255,255,.45)"); b.addColorStop(1, "transparent"); g.fillStyle = b; g.fillRect(0, 0, w, H); g.restore(); text(g, s, cx, H / 2 + 2, H * .56, { max: w * .78 }); g.restore(); };
      side(y1, o.us, "#1f4fd0", 3, -1); side(y1 + H + 48, o.them, "#d9470f", 3.65, 1);
      const v = part(t, 4.2, 4.45); if (v > 0) { g.save(); g.translate(cx, y1 + H + 24); g.scale(lerp(4, 1, out3(v)), lerp(4, 1, out3(v))); g.globalAlpha *= v; text(g, "VS", 0, 1, 36, { color: GOLD }); g.restore(); dust(g, cx, y1 + H + 24, part(t, 4.42, 5.1), 22, 130, 3, GOLDS); }
      const c = part(t, 4.6, 4.95); if (c > 0) { g.save(); g.globalAlpha *= c; const y = y1 + H * 2 + 48 + Math.min(54, h * .06); text(g, `Court ${o.court}`, cx, y + (1 - out3(c)) * 30, Math.min(48, w * .11), { color: "#fff" }); if (o.small) text(g, o.small, cx, y + Math.min(40, h * .045), Math.min(22, w * .055), { color: "#e9dcb4", italic: false, weight: 700, max: w * .88 }); g.restore(); }
      g.restore();
    }, { skip: OUT, cues: [[.35, 40], [.9, 40], [1.55, [90, 40, 140]], [3.2, 30], [3.85, 30], [4.42, 70]], label: "final" });
  }));
}
// It's over: gold bursts, the trophy goes up, and the winners' names fill the screen. { names, sub, head }
function champion(o) {
  ready(safe(() => {
    const END = 7.4, OUT = 6.9, HIT = 1.1, who = String(o.names || "").split(" & ");
    scene(END, (t, g, w, h) => {
      const gone = part(t, OUT, END), cx = w / 2, hit = t - HIT, S = Math.min(h * .33, w * .66, 300), base = h * .47; g.save(); g.globalAlpha = 1 - gone; g.fillStyle = `rgba(4,3,2,${part(t, 0, .3)})`; g.fillRect(0, 0, w, h);
      const kick = hit > 0 ? Math.exp(-hit * 6) * 16 : 0; g.translate(Math.sin(t * 72) * kick, Math.cos(t * 64) * kick);
      if (hit < 0) { const u = part(t, .2, HIT), R = 60 * (1 - u) + 4; glow(g, cx, base - S * .55, R * 5, "rgba(255,215,110,.9)", u); for (let i = 0; i < 26; i++) { const a = rnd(i) * 6.28, d = (1 - in3(u)) * w * (.4 + rnd(i + 9) * .5); g.save(); g.globalAlpha *= u; g.fillStyle = GOLDS[i % 4]; g.beginPath(); g.arc(cx + Math.cos(a + u * 2) * d, base - S * .55 + Math.sin(a + u * 2) * d, 2.5, 0, 7); g.fill(); g.restore(); } }
      else {
        const on = part(hit, 0, .5); rays(g, cx, base - S * .55, Math.max(w, h), t * .22, .42 * on); rays(g, cx, base - S * .55, Math.max(w, h) * .8, -t * .13, .22 * on, "#fff4c2"); glow(g, cx, base - S * .55, w * .85, "rgba(255,200,70,.6)", on);
        cup(g, cx, base - Math.sin(hit * 1.7) * 5, S * back(part(hit, 0, .4)), hit);
        ring(g, cx, base - S * .55, 30 + hit * w * 1.4, 16 * (1 - part(hit, 0, .8)), 1 - part(hit, 0, .8), GOLD); ring(g, cx, base - S * .55, hit * w * .9, 7, .8 - hit, "#fff");
        // Fireworks, left and right.
        [[.18, .16, .5], [.82, .2, .95], [.28, .34, 1.6], [.76, .1, 2.2], [.14, .28, 3], [.86, .33, 3.7]].forEach(([x, y, at], i) => { const f = part(hit, at, at + 1.1); if (f > 0 && f < 1) { dust(g, x * w, y * h, f, 30, w * .27, i * 31, [GOLDS[i % 3], "#fff", i % 2 ? BLUE : LIME]); if (f < .12) glow(g, x * w, y * h, 90, "rgba(255,240,190,.9)", 1 - f / .12); } });
        const p = part(hit, .3, .62), y = h * .56; if (p > 0) { g.save(); g.globalAlpha *= p; g.translate(cx, y); const z = lerp(3, 1, out3(p)); g.scale(z, z); text(g, o.head || "Champions", 0, 0, Math.min(92, w * .2), { color: GOLD, max: w * .92 }); g.restore(); }
        const N = Math.min(66, w * .15); who.forEach((s, i) => { const q = part(hit, .75 + i * .22, 1.1 + i * .22); if (q > 0) { g.save(); g.globalAlpha *= q; text(g, s, cx + (1 - out3(q)) * (i % 2 ? 1 : -1) * w * .5, y + Math.min(92, w * .21) + i * N * 1.08, N, { max: w * .9 }); g.restore(); } });
        const q = part(hit, 1.5, 1.9); if (q > 0 && o.sub) { g.save(); g.globalAlpha *= q; text(g, o.sub, cx, y + Math.min(92, w * .21) + who.length * N * 1.08 + 8, Math.min(28, w * .066), { color: "#e9dcb4", max: w * .88 }); g.restore(); }
        rain(g, w, h, hit, 130); if (hit < .16) { g.fillStyle = `rgba(255,240,200,${.9 * (1 - hit / .16)})`; g.fillRect(-w, -h, w * 3, h * 3); }
      }
      g.restore();
    }, { skip: OUT, cues: [[.3, 30], [.6, 30], [.85, 30], [1.1, [160, 60, 90, 60, 260]]], label: "champion" });
  }));
}
// The whole page dresses up while a playoff game is on.
const gold = v => { air(); document.body.classList.toggle("gold", !!v); };

// ── While a game is being scored ──────────────────────────────────────────────
// Fire for a run of points, and match point with the lights down. It sits over the board but never takes a tap.
const heart = (() => { const o = []; let t = .6; for (let i = 0; i < 24; i++) { o.push(t); t += Math.max(.8, 1.6 - .06 * i); } return o; })();
const pulse = t => { let b = null; for (const x of heart) if (x <= t) b = x; if (b == null) return 0; const s = t - b; return Math.exp(-s * 13) + (s > .17 ? .7 * Math.exp(-(s - .17) * 13) : 0); };
// Soft tongues of flame, drawn once and stamped from then on.
const flames = [];
function flame(i) {
  if (flames[i]) return flames[i];
  const c = document.createElement("canvas"), g = c.getContext("2d"), rgb = ["255,170,60", "255,96,18", "190,34,12"][i]; c.width = c.height = 64;
  const f = g.createRadialGradient(32, 36, 0, 32, 34, 30); f.addColorStop(0, `rgba(${rgb},1)`); f.addColorStop(.35, `rgba(${rgb},.6)`); f.addColorStop(1, `rgba(${rgb},0)`); g.fillStyle = f; g.fillRect(0, 0, 64, 64);
  return flames[i] = c;
}
let arena = null, mood = { fire: null, heat: 0, point: null, since: 0, down: 0, up: 0 }, sparks = [];
function board(state) {                                       // { fire: selector, heat, point: selector, word }
  const now = performance.now(), was = mood;
  if (!on() || !state) { mood = { fire: null, heat: 0, point: null, since: 0, down: 0, up: 0 }; return; }
  mood = { fire: state.heat >= 3 ? state.fire : null, heat: state.heat, point: state.point || null, since: now, down: was.point && state.point ? was.down : now, up: was.point && !state.point ? now : 0 };
  if (mood.point && !was.point && state.word) state.gold ? slam(state.word, { color: GOLD, small: state.small || "", secs: 1.9 }) : slam(state.word);
  mood.gold = !!state.gold;
  if (mood.fire && !was.fire) { const r = document.querySelector(mood.fire)?.getBoundingClientRect(); if (r) burst(r.left + r.width / 2, r.bottom - 30, ["#ff7a1e", "#ffd04a", "#fff"], 30); buzz([30, 40, 60]); }
  if ((mood.fire || mood.point || mood.up) && !arena) startArena();
}
function startArena() {
  const p = arena = sheet(4, false); let last = performance.now(), slow = 0, most = 120;
  const frame = safe(now => {
    if (arena !== p) return;
    const fire = mood.fire && document.querySelector(mood.fire), point = mood.point && document.querySelector(mood.point), flash = mood.up ? 1 - part(now - mood.up, 0, 450) : 0;
    if (!on() || !document.querySelector("[data-board]") || (!fire && !point && !flash && !sparks.length)) { arena = null; sparks = []; p.c.remove(); return; }
    // About 40 frames a second is plenty, and kinder to the battery through a long game.
    if (now - last < 22) return requestAnimationFrame(frame);
    if (now - last > 45 && ++slow > 8) { sharp = 1; most = 45; }      // a phone that's struggling gets a lighter fire
    const dt = Math.min(.06, (now - last) / 1000); last = now; const [w, h] = p.fit(), g = p.g;
    if (point && !document.querySelector(".sheet")) {
      const r = point.getBoundingClientRect(), dim = part(now - mood.down, 0, 700), beat = now - mood.since < 26000 ? pulse((now - mood.since) / 1000) : 0, x = r.left + r.width / 2 + Math.sin(now / 1100) * 6, y = r.top + r.height / 2, R = (Math.max(r.width, r.height) * .75 + 24 + beat * 22) * (2.4 - 1.4 * dim) * 1.5;
      const f = g.createRadialGradient(x, y, R * .42, x, y, R); f.addColorStop(0, "transparent"); f.addColorStop(1, `rgba(0,0,0,${.56 * dim})`); g.fillStyle = f; g.fillRect(0, 0, w, h);
      g.save(); g.globalCompositeOperation = "lighter"; const b = g.createLinearGradient(0, 0, 0, y + R * .3); b.addColorStop(0, mood.gold ? `rgba(255,215,110,${.42 * dim})` : `rgba(190,210,255,${.24 * dim})`); b.addColorStop(1, "transparent"); g.fillStyle = b; g.beginPath(); g.moveTo(x + 40, 0); g.lineTo(x + 76, 0); g.lineTo(x + R * .62, y + R * .3); g.lineTo(x - R * .62, y + R * .3); g.fill(); g.restore();
      if (beat > .02) { const e = g.createRadialGradient(w / 2, h / 2, Math.max(w, h) * .3, w / 2, h / 2, Math.max(w, h) * .62); e.addColorStop(0, "transparent"); e.addColorStop(1, `rgba(255,40,20,${Math.min(.7, .6 * beat) * dim})`); g.fillStyle = e; g.fillRect(0, 0, w, h); }
    }
    if (fire) {
      const r = fire.getBoundingClientRect(), heat = clamp((mood.heat - 2) / 4, .3, 1), n = Math.round((2 + heat * 4) * dt * 40);
      for (let i = 0; i < n && sparks.length < most; i++) sparks.push({ x: r.left + 8 + Math.random() * (r.width - 16), y: r.bottom - 8, v: 70 + Math.random() * 130 * (.6 + heat), s: 16 + Math.random() * 22 * (.6 + heat), l: 0, m: .5 + Math.random() * .55, w: Math.random() * 6 });
      glow(g, r.left + r.width / 2, r.bottom, r.width * .8, "rgba(255,110,20,.5)", .5 + heat * .4 + Math.sin(now / 90) * .06);
    }
    if (sparks.length) {
      g.save(); g.globalCompositeOperation = "lighter";
      sparks = sparks.filter(s => { s.l += dt / s.m; if (s.l >= 1) return false; s.y -= s.v * dt; s.x += Math.sin(now / 160 + s.w) * 14 * dt; const a = (1 - s.l), z = s.s * (1 - s.l * .75); g.globalAlpha = Math.sin(Math.min(1, s.l * 2.2) * Math.PI / 2) * a * .43; g.drawImage(flame(s.l < .22 ? 0 : s.l < .55 ? 1 : 2), s.x - z, s.y - z * 1.7, z * 2, z * 3); return true; });
      g.restore();
    }
    if (flash > 0) { g.fillStyle = `rgba(255,255,255,${.5 * flash * flash})`; g.fillRect(0, 0, w, h); }
    requestAnimationFrame(frame);
  });
  requestAnimationFrame(frame);
}
// Something bursts at a spot on the page.
function burst(x, y, colors = [LIME, "#fff"], n = 16, far = 80) {
  const p = sheet(5, false), t0 = performance.now(), seed = Math.random() * 99;
  const f = now => { const t = (now - t0) / 550; if (t >= 1) return p.c.remove(); p.fit(); dust(p.g, x, y, Math.max(.001, t), n, far, seed, colors); requestAnimationFrame(f); };
  requestAnimationFrame(f); setTimeout(() => p.c.remove(), 1500);
}
// A point: the ball flies off the button and smacks the number.
function hit(from, to) {
  if (!on() || !to) return; const b = to.getBoundingClientRect(), x1 = b.left + b.width / 2, y1 = b.top + b.height / 2, a = from?.getBoundingClientRect?.() || b, x0 = a.left + a.width / 2, y0 = a.top + a.height / 2;
  to.animate?.([{ transform: "scale(1)" }, { transform: "scale(.9)", offset: .3 }, { transform: "scale(1.28) rotate(-3deg)", offset: .5 }, { transform: "scale(.96)", offset: .75 }, { transform: "scale(1)" }], { duration: 480, easing: "ease-out" });
  const p = sheet(5, false), t0 = performance.now(), seed = Math.random() * 99;
  const f = now => { const t = (now - t0) / 1000; if (t > .8) return p.c.remove(); p.fit(); const u = part(t, 0, .2); if (u < 1) ball(p.g, lerp(x0, x1, u), lerp(y0, y1, u) - Math.sin(u * Math.PI) * 60, 17, t * 20); else { ring(p.g, x1, y1, 20 + (t - .2) * 220, 5, .8 - (t - .2) * 2.4); dust(p.g, x1, y1, part(t, .2, .8), 14, 95, seed); } requestAnimationFrame(f); };
  requestAnimationFrame(f); setTimeout(() => p.c.remove(), 1800);
}
const pop = el => { if (on()) el?.animate?.([{ transform: "scale(.6)", opacity: .2 }, { transform: "scale(1.18)", opacity: 1, offset: .55 }, { transform: "scale(1)" }], { duration: 420, easing: "ease-out" }); };
const flip = el => { if (on()) el?.animate?.([{ transform: "perspective(300px) rotateX(90deg)" }, { transform: "perspective(300px) rotateX(-18deg)", offset: .6 }, { transform: "perspective(300px) rotateX(0)" }], { duration: 460, easing: "ease-out" }); };

// ── Standings that race ───────────────────────────────────────────────────────
// Rows start where they were the last time you saw them, then slide past each other to where they are now.
const places = {};
function race(id, rows) {
  rows = [...rows].filter(r => r.dataset.k); if (!rows.length) return;
  const was = places[id] || mem.get("pb1.race." + id), is = rows.map(r => r.dataset.k); places[id] = is; mem.set("pb1.race." + id, is);
  if (!on() || !was || was.join() === is.join()) return;
  const tops = rows.map(r => r.offsetTop);
  rows.forEach((r, i) => {
    const o = was.indexOf(r.dataset.k); if (o < 0 || o === i) return;
    const dy = (tops[Math.min(o, tops.length - 1)] ?? 0) - tops[i], up = o > i;
    r.animate?.([{ transform: `translateY(${dy}px)`, background: up ? "rgba(212,245,61,.3)" : "transparent" }, { transform: `translateY(${dy}px)`, background: up ? "rgba(212,245,61,.3)" : "transparent", offset: .25 }, { transform: "translateY(0)", background: up ? "rgba(212,245,61,.22)" : "transparent", offset: .8 }, { transform: "translateY(0)", background: "transparent" }], { duration: 1500, easing: "cubic-bezier(.3,0,.2,1)" });
  });
}
// Numbers that count up when they come on screen.
function count(els) { if (!on()) return; [...els].forEach(el => { const m = el.textContent.match(/^([+]?)(\d+)$/); if (!m || +m[2] < 2) return; const t0 = performance.now(), n = +m[2], end = el.textContent; const f = now => { const t = part(now - t0, 0, 800); if (!el.isConnected) return; el.textContent = t < 1 ? m[1] + Math.round(n * out3(t)) : end; if (t < 1) requestAnimationFrame(f); }; requestAnimationFrame(f); }); }
// Cards settle in one after another when a new page opens.
function enter(root) { if (!on() || !root) return; [...root.children].slice(0, 7).forEach((el, i) => el.animate?.([{ transform: "translateY(26px)", opacity: 0 }, { transform: "translateY(0)", opacity: 1 }], { duration: 380, delay: i * 55, easing: "cubic-bezier(.2,.8,.2,1)", fill: "backwards" })); }
function wipe() { if (!on()) return; const d = document.createElement("div"); d.className = "show-wipe"; document.body.appendChild(d); const a = d.animate?.([{ transform: "translateX(-130%) skewX(-14deg)" }, { transform: "translateX(130%) skewX(-14deg)" }], { duration: 420, easing: "cubic-bezier(.6,0,.3,1)" }); if (a) a.onfinish = () => d.remove(); setTimeout(() => d.remove(), 900); }

// ── The lights behind the page ────────────────────────────────────────────────
const css = document.createElement("style");
css.textContent = `
.show-air{position:fixed;inset:0;z-index:-1;overflow:hidden;pointer-events:none;background:radial-gradient(120% 60% at 50% 0,#14244c,#0b0b0e 70%)}
.show-air i{position:absolute;top:-12%;width:46vmax;height:120%;margin-left:-23vmax;transform-origin:50% 0;background:linear-gradient(180deg,rgba(185,210,255,.26),transparent 72%);clip-path:polygon(47% 0,53% 0,100% 100%,0 100%);-webkit-mask-image:linear-gradient(90deg,transparent,#000 50%,transparent);mask-image:linear-gradient(90deg,transparent,#000 50%,transparent);will-change:transform;animation:showsway 13s ease-in-out infinite alternate}
.show-air i:nth-child(1){left:8%;animation-duration:15s}.show-air i:nth-child(2){left:50%;opacity:.6;animation-duration:19s;animation-delay:-7s}.show-air i:nth-child(3){left:92%;animation-duration:17s;animation-delay:-4s}
@keyframes showsway{from{transform:rotate(-15deg)}to{transform:rotate(15deg)}}
body{--gold:#ffd34d}
.show-air::after{content:"";position:absolute;inset:0;background:radial-gradient(130% 70% at 50% 0,#6b4a08,#1c1303 48%,#0b0b0e 78%);opacity:0;transition:opacity 1.2s}
.show-air i{z-index:1}body.gold .show-air::after{opacity:1}body.gold .show-air i{background:linear-gradient(180deg,rgba(255,213,110,.34),transparent 72%)}
body.gold .card:not(.plain),body.gold .panel{border-top-color:var(--gold)}
.cup{position:relative;overflow:hidden;background:linear-gradient(180deg,#3b2a07,#17120a)!important;box-shadow:0 0 0 1.5px rgba(255,211,77,.65),0 10px 40px rgba(255,190,50,.18)}
.cup>.ct,.cup>.n,.cup .num{background:linear-gradient(135deg,#ffe99a,#ffc933 45%,#d9930c)!important;color:#000!important}
body.show-on .cup::after{content:"";position:absolute;inset:-20% auto -20% 0;width:36%;background:linear-gradient(100deg,transparent,rgba(255,240,190,.26),transparent);transform:translateX(-140%) skewX(-14deg);animation:cupshine 4.6s ease-in-out infinite;pointer-events:none}@keyframes cupshine{55%,100%{transform:translateX(420%) skewX(-14deg)}}
.pips{display:inline-flex;gap:5px;margin-left:9px;vertical-align:middle}.pips i{width:11px;height:11px;border-radius:50%;border:2px solid var(--gold,#ffd34d);display:inline-block;animation:none!important;background:transparent}.pips i.on{background:var(--gold,#ffd34d);box-shadow:0 0 9px rgba(255,211,77,.8)}
.goldtext{color:var(--gold,#ffd34d)!important}
@media(prefers-reduced-motion:reduce){body:not(.show-on) .cup::after{animation:none}}
body.show-on{background:transparent!important}
body.show-on button:active,body.show-on .btn:active{transform:scale(.96)}
body.show-on button,body.show-on .btn{transition:transform .12s}
.show-wipe{position:fixed;inset:-10% -20%;z-index:4;pointer-events:none;background:linear-gradient(90deg,transparent,rgba(212,245,61,.0) 20%,#d4f53d 45%,#d4f53d 55%,rgba(212,245,61,0) 80%,transparent);opacity:.5}
body.show-on .show-ready{animation:showready 1s ease-in-out infinite}@keyframes showready{50%{box-shadow:0 0 0 6px rgba(212,245,61,.35),0 0 34px rgba(212,245,61,.6)}}
`;
function air() {
  document.head.contains(css) || document.head.appendChild(css);
  document.body.classList.toggle("show-on", on());
  const have = document.querySelector(".show-air");
  if (on() && !have) { const d = document.createElement("div"); d.className = "show-air"; d.innerHTML = "<i></i><i></i><i></i>"; document.body.appendChild(d); } else if (!on()) { have?.remove(); arena?.c.remove(); arena = null; }
}
// Each of these only once per phone, however often the page is opened.
const once = k => { const l = mem.get("pb1.show.seen") || []; if (l.includes(k)) return false; l.push(k); mem.set("pb1.show.seen", l.slice(-80)); return true; };

const api = { final, champion, gold, reveal, slam, checkedIn, deal, served, finish, podium, board, hit, pop, flip, race, count, enter, wipe, air, burst };
const Show = {}; for (const k in api) Show[k] = safe(api[k]);
Show.on = on; Show.once = k => { try { return once(k); } catch { return false; } };
Show.set = safe(v => { mem.set(KEY, v); air(); });
Show.busy = () => !!playing;
window.Show = Show;
document.body ? Show.air() : document.addEventListener("DOMContentLoaded", Show.air);
})();
