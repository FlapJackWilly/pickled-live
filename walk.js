// "Show me around": a tour of the real pages. One part is lit at a time, and you tap it yourself.
// It only runs when the address says so (?walk=…). While it does, the page gets made-up players and games, and nothing it
// saves or sends goes anywhere: what's kept in this browser and the database are both swapped for a pretend one.
(() => {
"use strict";
const at = new URLSearchParams(location.search).get("walk"); if (at === null || window.PB1App) return;
const real = { get: Storage.prototype.getItem, set: Storage.prototype.setItem, del: Storage.prototype.removeItem }, OURS = /^(pb1\.(?!look|show)|pickled\.)/, box = k => "walk:" + k, LS = (() => { try { return localStorage; } catch { return null; } })(), SS = (() => { try { return sessionStorage; } catch { return null; } })(); if (!LS || !SS) return;
const signed = !!real.get.call(LS, "pb1.account"), ORDER = ["home", "run", "score", "film", "locker"], ch = ORDER.includes(at) ? at : "home", first = new URLSearchParams(location.search).get("from") !== "1";

// Home only knows the Home part. A link to another part goes to its own page.
if (/\/(index\.html)?$/.test(location.pathname) && ch !== "home") return location.replace("tour.html?" + ch);

// ── The pretend world ───────────────────────────────────────────────────────
Storage.prototype.getItem = function (k) { return this === LS && OURS.test(k) ? real.get.call(SS, box(k)) : real.get.call(this, k); };
Storage.prototype.setItem = function (k, v) { return this === LS && OURS.test(k) ? real.set.call(SS, box(k), v) : real.set.call(this, k, v); };
Storage.prototype.removeItem = function (k) { return this === LS && OURS.test(k) ? real.del.call(SS, box(k)) : real.del.call(this, k); };
if (first) Object.keys(SS).filter(k => k.startsWith("walk:")).forEach(k => real.del.call(SS, k));
if (!real.get.call(SS, box("pb1.items"))) {
  const id = n => `00000000-0000-4000-8000-0000000000${String(n).padStart(2, "0")}`, P = ["Alex", "Maya", "Dev", "Sam", "Rosa", "Kim"], all = {}, put = i => { all[`${i.kind}.${i.id}`] = i; }, who = n => ({ id: id(n), name: P[n] }), now = Date.now() / 1000;
  put({ kind: "me", id: id(0), src: "app", data: { name: "Alex Rivera", rating: 3.5 } }); ["Maya Lee", "Dev Shah", "Sam Ortiz", "Rosa Diaz", "Kim Vo"].forEach((n, i) => put({ kind: "homie", id: id(i + 1), data: { name: n, rating: 3 + i * .25 } }));
  [[1, 2, 3, 11, 8], [1, 3, 4, 11, 6], [2, 4, 5, 7, 11], [1, 4, 5, 12, 10], [3, 2, 5, 11, 9], [1, 2, 4, 9, 11], [1, 3, 5, 11, 4], [4, 3, 2, 8, 11], [1, 2, 5, 11, 7], [2, 3, 4, 11, 9], [1, 4, 3, 11, 5], [5, 2, 3, 6, 11]].forEach(([m, a, b, x, y], i) => put({ kind: "game", id: id(20 + i), src: "app", data: { date: now - 3600 * 5 - i * 1.7 * 86400, a: [who(0), who(m)], b: [who(a), who(b)], s: [[x, y]], type: "rec", court: "Pecos Park" } }));
  const d = new Date(Date.now() + 2 * 864e5); d.setHours(18, 0, 0, 0); put({ kind: "event", id: id(50), data: { name: "Thursday ladder".replace("Thursday", d.toLocaleDateString([], { weekday: "long" })), date: d / 1000, loc: "Pecos Park", kind: "Ladder" } });
  for (const [k, v] of [["pb1.items", { who: "walk", seq: 1, all }], ["pb1.account", { at: "x", rt: "x", exp: Date.now() + 9e8, id: "walk", email: "you@example.com" }], ["pb1.quick.last", { a: ["Alex"], to: 11, rally: false, type: "rec" }]]) real.set.call(SS, box(k), JSON.stringify(v));
}
const net = window.fetch, say = v => Promise.resolve(new Response(JSON.stringify(v), { status: 200, headers: { "Content-Type": "application/json" } }));
window.fetch = (u, o) => { const s = String(u?.url || u); if (!/supabase\.co|icloud\.com|apple-cloudkit/.test(s)) return net(u, o); const f = s.match(/\/rpc\/(\w+)/)?.[1]; return say(f === "pb1_items_since" ? { items: [], seq: 1, more: false } : f === "pb1_me" ? { id: "walk", email: "you@example.com", plan: "free", free: 2, used: 0, month_used: 0, can_run: true, passes: 0, events: [] } : f === "pb1_push" || f === "pb1_save_me" ? true : []); };
const WS = window.WebSocket; window.WebSocket = function (u, p) { if (!/supabase\.co/.test(u)) return new WS(u, p); this.readyState = 0; this.send = this.close = () => {}; }; window.WebSocket.OPEN = 1;

// ── What the tour says ──────────────────────────────────────────────────────
// on: what's lit. tap: you tap it (a number means that many times). in: "phone" is the player's phone in the practice event.
const coach = () => window.PB1Coach, val = (id, v) => { const e = document.getElementById(id); if (e && !e.value) e.value = v; }, F = () => document.querySelector("#phone iframe")?.contentWindow;
const NAME = { home: "Home", run: "Run an event", score: "Keep score", film: "Film Room", locker: "Your locker" }, URLS = { home: "./?walk=home", run: "run.html?try=1&walk=run", score: "quick.html?walk=score", film: "film.html?walk=film", locker: "my.html?walk=locker" };
const STEPS = {
home: [
  { on: ".scn", t: "The big screen", d: "What's next, how your week went and the Film Room. Swipe it to see more." },
  { on: "#line", t: "Your people", d: "Your homies show here. On event day it's the lineup, and you can see who has checked in." },
  { on: "#wx", t: "Weather for your game", d: "Tap it once and it shows the temperature when you play." },
  { on: ".tiles", t: "Start anything from here", d: "Run an event, keep score, open the Film Room or look at your locker." },
  { on: "[data-join].sec", t: "Going to someone's event?", d: "Scan their code with your camera, or type it in here." },
  { on: ".dock", t: "It's all in this bar", d: "Home, Events, Film and your Locker are on every page. The plus keeps score." },
  { on: '.dock a[href="run.html"]', tap: 1, to: "run", t: "Tap Events", d: "Let's run a pretend one together." }],
run: [
  { on: ".pick, [data-pane='0'] [data-f]", box: "[data-f]", t: "Pick how you'll play", d: "Round robin is the easy one: everyone gets a new partner every round." },
  { on: "[data-pane='0'] .btn[data-step='1']", tap: 1, t: "Tap Next", d: "Setup has three short steps." },
  { on: "#players", t: "Add your players", d: "One name on each line. You can paste a whole list from a text or a spreadsheet." },
  { on: "[data-pane='1'] .btn[data-step='2']", tap: 1, t: "Now the courts", d: "We filled in the names for you." },
  { on: "[data-pane='2'] input[data-i]", all: "[data-pane='2'] label:has(input[data-i]), [data-pane='2'] .num:has(input[data-i])", t: "Your real court numbers", d: "Tap a number and type the one painted on the court." },
  { on: "#potform .potseg", t: "Bragging rights or money", d: "Playing for money? Set the buy-in here. PB1 keeps count of who's in and who gets what. You handle the money yourself." },
  { on: "#pin", t: "Your PIN", d: "It lets you, or a helper, run the event from another phone. Pick one you'll remember." },
  { on: "#go", tap: 1, t: "Create the event", d: "That's all the setup there is." },
  { on: ".qr", t: "Players scan this", d: "It opens in their browser. They don't need an app or an account." },
  { in: "phone", on: "button[data-id]", tap: 1, t: "This is a player's phone", d: "You scanned the code. Tap your name." },
  { in: "phone", on: "#go", tap: 1, t: "Check in", d: "The organizer sees it right away." },
  { in: "org", go: () => coach()?.players(), on: ".here", t: "Back to your phone", d: "You're the organizer again. Names light up as people check in." },
  { in: "org", on: ".here [data-in]:not(.in)", tap: 1, t: "No phone? Check them in", d: "Tap a name to check someone in yourself. PB1 reminds you to tell them their court, and someone else in their game keeps score." },
  { in: "org", on: ".here:has([data-gone])", t: "Didn't show, or left early?", d: "Tap their name here. Nobody else takes a loss for them, and the rounds left are drawn again without them." },
  { in: "org", go: () => coach()?.ready(), on: ".rdy [data-r=send]", tap: 1, t: "Send Round 1", d: "The most important tap. PB1 asks when everyone's in, and again at start time. It doesn't start the clock. You can also send it from Courts." },
  { in: "phone", on: "#score", tap: 1, wait: 9000, t: "Every phone shows a court", d: "Court, partner and opponents. One player on each court taps Keep score." },
  { in: "phone", on: ".plus[data-t=mine]", box: ".plus[data-t=mine]", tap: 3, t: "Tap a side when it scores", d: "Tap your half three times. Win three in a row and see what happens.", after: async () => { const w = F(); for (let i = 0; i < 8; i++) { w.document.querySelector(i === 2 || i === 5 ? ".plus[data-t=theirs]" : ".plus[data-t=mine]")?.click(); await new Promise(r => setTimeout(r, 170)); } } },
  { in: "phone", on: "#save", tap: 1, t: "Save the score", d: "We played a few more points for you." },
  { in: "phone", on: "#yes", tap: 1, t: "Then send it", d: "Check the numbers, then it goes straight to the organizer." },
  { in: "org", go: () => coach()?.look(), on: ".match.done", wait: 5000, t: "It's in by itself", d: "The player's score is here. You can also type scores, tap a name to swap players, or change a court number." },
  { in: "org", on: "[data-k=standings]", tap: 1, before: () => coach()?.fill(), wait: 9000, t: "The rounds send themselves", d: "After the last score, the next round goes out by itself. We finished the other games for you. Tap Standings." },
  { in: "org", on: "#app table", t: "Who's winning", d: "It updates with every score. Friends can follow along with the live link in More, or you can put it on a TV." },
  { in: "org", on: "[data-k=courts]", tap: 1, t: "One last thing", d: "Tap Courts to finish up." },
  { in: "org", on: "#finish2, #finish", tap: 1, t: "Mark it finished", d: "Everyone gets a recap with their games and the standings." }],
score: [
  { before: () => { val("n1", "Alex"); val("n2", "Maya"); val("n3", "Dev"); val("n4", "Sam"); }, on: "#n1", t: "Just playing a game?", d: "Type who's playing. Leave the partners empty for singles." },
  { on: "#sr", t: "Side-out or rally", d: "Side-out is the usual way: only the serving side scores. In rally, every rally is a point." },
  { on: "#qf .btn", tap: 1, t: "Tap Start", d: "The whole screen turns into the scoreboard." },
  { on: ".half.a", tap: 3, t: "Tap whoever won the rally", d: "PB1 keeps track of the serve. Tap your half three times. Win three in a row and it heats up." },
  { on: ".half .sv i", up: ".sv", t: "Who serves", d: "It always shows who's serving, and first or second server." },
  { on: "#call", t: "The score to call out", d: "Say these numbers before you serve." },
  { on: "#sh", t: "Let people watch", d: "Share live gives you a link. Anyone who opens it sees every point." },
  { on: "#un", tap: 1, t: "Wrong tap? Undo", d: "Go back as many points as you like. Try it." }],
film: [
  { on: ".rms span", all: ".rms span", t: "Three rooms to watch in", d: "The Film Room is in beta. Put up a clip and everyone with the link sees the same moment." },
  { on: "#new", t: "Start one here", d: "Pick a clip from your phone or paste a YouTube link, then send the link to your homies." },
  { on: "#jc", t: "Got a link?", d: "Paste it here to join. Anyone in the room can stop the film and draw. You don't need an account to join." }],
locker: [
  { on: "#lc", tap: 1, t: "Your card", d: "Your record, and your last ten games. Tap it to turn it over." },
  { on: "#lc", t: "The other side", d: "Your best partner, your toughest opponent and your closest win." },
  { on: ".wk", t: "Your streak", d: "Three games a week keeps it alive." },
  { on: "#add", t: "Played without PB1?", d: "Type the result in and it counts." },
  { on: "#hom", t: "Your homies", d: "Tap anyone to see how you do with them and against them." },
  { on: "#gl", t: "Your games", d: "Every game you score or type in lands here, from the web and from the app." }],
};
const steps = STEPS[ch];

// ── How it looks ────────────────────────────────────────────────────────────
const css = document.createElement("style"); css.textContent = `html.walking #coach,html.walking .toast{display:none!important} #pbwalk{font:600 17px/1.4 Barlow,system-ui,sans-serif;color:#fff} #pbwalk *{box-sizing:border-box} #pbwalk .bl{position:fixed;z-index:89} #pbwalk .ring{position:fixed;z-index:88;pointer-events:none;border-radius:16px;box-shadow:0 0 0 3px #d4f53d,0 0 22px 4px rgba(212,245,61,.5),0 0 0 4000px rgba(3,5,14,.72);transition:left .32s cubic-bezier(.2,.8,.3,1),top .32s cubic-bezier(.2,.8,.3,1),width .32s cubic-bezier(.2,.8,.3,1),height .32s cubic-bezier(.2,.8,.3,1)} #pbwalk .ring.off{box-shadow:0 0 0 4000px rgba(3,5,14,.8)} #pbwalk .ring.tap::after{content:"";position:absolute;inset:-3px;border-radius:18px;border:3px solid #d4f53d;animation:wkp 1.5s infinite} @keyframes wkp{to{inset:-17px;opacity:0}}
#pbwalk .b{position:fixed;z-index:91;left:50%;width:min(calc(100vw - 24px),440px);transform:translateX(-50%);background:#16235f;border-radius:24px;padding:16px 18px 16px;box-shadow:0 18px 50px rgba(0,0,0,.6);outline:none} #pbwalk .b.free{transform:none} #pbwalk .hd{display:flex;align-items:center;justify-content:space-between;gap:12px;font-size:15px;color:#cfd9ff} #pbwalk .bars{display:flex;gap:4px;margin:9px 0 12px} #pbwalk .bars i{flex:1;height:4px;border-radius:2px;background:rgba(255,255,255,.2)} #pbwalk .bars i.on{background:#d4f53d} #pbwalk h2{margin:0 0 4px;font:italic 900 31px/1 "Barlow Condensed","Arial Narrow",sans-serif;color:#fff;text-transform:none;letter-spacing:0} #pbwalk p{margin:0;color:#e6ecff;font-size:17px} #pbwalk button,#pbwalk a.g{font:700 17px/1.1 Barlow,system-ui,sans-serif;cursor:pointer;border:0;border-radius:15px;min-height:50px;padding:8px 18px;background:#2a3a86;color:#fff;text-decoration:none;display:flex;align-items:center;justify-content:center;text-align:center} #pbwalk button:focus-visible,#pbwalk a:focus-visible{outline:3px solid #fff;outline-offset:2px} #pbwalk button.x{background:none;min-height:44px;padding:0 4px;text-decoration:underline;font-size:16px;margin:-8px 0 -8px auto} #pbwalk .go,#pbwalk a.go{background:#d4f53d;color:#0a0c02;font:italic 900 25px/1 "Barlow Condensed","Arial Narrow",sans-serif;flex:1} #pbwalk .ac{display:flex;gap:9px;margin-top:14px} #pbwalk .hint{flex:1;display:flex;align-items:center;gap:9px;color:#d4f53d;font-weight:700} #pbwalk .hint svg{width:26px;height:32px;flex:none;animation:wkt 1.2s infinite} @keyframes wkt{40%{transform:translateY(-6px)}}
#pbwalk .full{position:fixed;inset:0;z-index:92;overflow:auto;background:linear-gradient(rgba(4,6,22,.35),rgba(4,6,15,.95) 60%),url(arena/bg-arena.webp) 50% 0/cover #04060f;display:grid;padding:calc(24px + env(safe-area-inset-top)) 20px calc(22px + env(safe-area-inset-bottom))} #pbwalk .full>div{width:100%;max-width:460px;margin:auto auto 0} @media(min-width:900px){#pbwalk .full{background-image:linear-gradient(rgba(4,6,22,.4),rgba(4,6,15,.94)),url(arena/bg-arenaw.webp)} #pbwalk .full>div{margin:auto}} #pbwalk .full h1{margin:0 0 8px;font:italic 900 52px/.95 "Barlow Condensed","Arial Narrow",sans-serif;color:#fff;text-transform:none;letter-spacing:0} #pbwalk .full .go{width:100%;min-height:60px;font-size:28px;margin:20px 0 10px} #pbwalk .lgs{font:700 24px/1.2 Barlow,system-ui,sans-serif!important;color:#fff!important;margin:0 0 18px!important} #pbwalk .lgo{display:block;width:100%;min-height:64px;margin:0 0 12px;padding:14px 18px;border:2px solid rgba(255,255,255,.28);border-radius:18px;background:#16226b;color:#fff;text-align:left;font:500 17px/1.35 Barlow,system-ui,sans-serif;cursor:pointer} #pbwalk .lgo:hover,#pbwalk .lgo:focus-visible{border-color:#d4f53d;outline:0} #pbwalk .lgo b{display:block;font-size:22px} #pbwalk .lgo span{display:block;color:#c9d0f2} #pbwalk .lgo i{display:inline-block;margin-top:10px;padding:5px 12px;border-radius:9px;background:#d4f53d;color:#0b0d1c;font:700 17px Barlow,system-ui,sans-serif} #pbwalk .full .pt{display:grid;grid-template-columns:1fr 1fr;gap:9px} #pbwalk .full .pt>:last-child:nth-child(odd){grid-column:1/-1} #pbwalk .full .note{font-size:15px;color:#c6d0f5;margin:14px 0 0;text-align:center}
@media(prefers-reduced-motion:reduce){#pbwalk .ring{transition:none} #pbwalk .ring.tap::after,#pbwalk .hint svg{animation:none}}`;
const HAND = `<svg viewBox="0 0 74 92" aria-hidden="true"><path d="M26 4c5 0 8 4 8 9v25l3-1c3-1 7 0 9 3l1 1c3-1 7 0 9 3l1 1c6-1 11 3 11 9v14c0 13-8 21-20 21h-6c-8 0-13-3-18-10L9 63c-3-5-1-9 3-11 3-1 6 0 8 2V13c0-5 2-9 6-9z" fill="#fff" stroke="#111" stroke-width="4" stroke-linejoin="round"/></svg>`;
let i = -1, taps = 0, since = 0, busy = false, root, ring, bub, bl = [], heard = new WeakSet(), drawn = "", moved = 0, off = false;
const link = (c, from = 1) => `${URLS[c]}${from ? "&from=1" : ""}`, end = to => { off = true; location.href = to; }, nextCh = () => ORDER[ORDER.indexOf(ch) + 1];
function frame(s) { if (s.in !== "phone") return null; const f = document.querySelector("#phone iframe"); return f?.contentDocument?.body ? f : null; }
function look(s) {                                                    // the lit part and where it is on the screen
  const f = frame(s); if (s.in === "phone" && !f) return null; const D = f ? f.contentDocument : document, vis = e => e.getClientRects().length > 0, list = [...D.querySelectorAll(s.on)].filter(vis); if (!list.length) return null; let e = list[0]; if (s.up) e = e.closest(s.up.split(",")[0]) || (s.up.includes(",") ? e.parentElement : e);
  const many = s.all || s.box === "[data-f]" ? [...D.querySelectorAll(s.all || s.box)].filter(vis) : [e]; let l = 1e9, t = 1e9, r = -1e9, b = -1e9; for (const x of many) { const q = x.getBoundingClientRect(); l = Math.min(l, q.left); t = Math.min(t, q.top); r = Math.max(r, q.right); b = Math.max(b, q.bottom); }
  const o = f ? f.getBoundingClientRect() : { left: 0, top: 0 }; return { e, D, f, l: l + o.left, t: t + o.top, r: r + o.left, b: b + o.top, win: f ? f.contentWindow : window };
}
const showing = () => { try { return !!(window.Show?.busy?.() || F()?.Show?.busy?.()); } catch { return false; } };
function draw(s) {
  const last = i === steps.length - 1, tap = !!s.tap; root.querySelector(".full")?.remove(); bub.hidden = false;
  bub.innerHTML = `<div class="hd"><span>${NAME[ch]}</span><button class="x" data-w="out">End tour</button></div><div class="bars" role="img" aria-label="Step ${i + 1} of ${steps.length}">${steps.map((_, j) => `<i class="${j <= i ? "on" : ""}"></i>`).join("")}</div><h2>${s.t}</h2><p>${s.d}</p><div class="ac">${tap ? `<span class="hint">${HAND}<span>${s.tap > 1 ? `Tap it ${s.tap} times` : "Tap the lit part"}</span></span><button data-w="do">Do it for me</button>` : `<button class="go" data-w="next">${last ? "Got it" : "Next"}</button>`}</div>`;
  bub.setAttribute("aria-label", `${s.t}. ${s.d}`); bub.focus({ preventScroll: true });
}
function place(s, a) {
  const W = innerWidth, H = innerHeight, pad = 7, wide = W >= 900, bh = bub.offsetHeight, low = 12, fits = () => a.b + pad < H - bh - low - 8 && a.t - pad > 4;
  // Bring the lit part somewhere the words don't cover it. Only right after the step starts, so the page never fights your thumb.
  if (moved < 2 && performance.now() - since > moved * 260) { moved++; const room = H - bh - 40, h = a.b - a.t, want = h < room ? Math.max(16, (room - h) / 2) : 70; if (a.t < 8 || a.b > H - bh - 30) a.win.scrollBy({ top: a.t - want, behavior: "auto" }); a = look(s) || a; }
  const l = Math.max(3, a.l - pad), t = Math.max(3, a.t - pad), r = Math.min(W - 3, a.r + pad), b = Math.min(H - 3, a.b + pad), R = { left: l, top: t, width: Math.max(0, r - l), height: Math.max(0, b - t) }; for (const k in R) ring.style[k] = R[k] + "px"; ring.className = `ring${s.tap ? " tap" : ""}`;
  bub.classList.toggle("free", wide); if (wide) { const bw = bub.offsetWidth, x = r + 24 + bw < W ? r + 24 : l - 24 - bw > 0 ? l - 24 - bw : Math.max(16, Math.min(W - bw - 16, (l + r) / 2 - bw / 2)), side = x >= r || x + bw <= l, y = side ? Math.max(16, Math.min(H - bh - 16, (t + b) / 2 - bh / 2)) : b + 20 + bh < H ? b + 20 : t - bh - 20 > 0 ? t - bh - 20 : b - (H - bh - 16) < 16 + bh - t ? H - bh - 16 : 16; Object.assign(bub.style, { left: x + "px", top: y + "px", bottom: "auto" }); }
  else { const top = !fits() && t > H - b; Object.assign(bub.style, { left: "50%", top: top ? "calc(10px + env(safe-area-inset-top))" : "auto", bottom: top ? "auto" : `calc(${low}px + env(safe-area-inset-bottom))` }); }
  const hole = s.tap ? [[0, 0, W, t], [0, b, W, H - b], [0, t, l, b - t], [r, t, W - r, b - t]] : [[0, 0, W, H], [0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0]]; hole.forEach((q, n) => Object.assign(bl[n].style, { left: q[0] + "px", top: q[1] + "px", width: Math.max(0, q[2]) + "px", height: Math.max(0, q[3]) + "px" }));
  if (!heard.has(a.D)) { heard.add(a.D); a.D.addEventListener("click", onTap, true); }
}
function onTap(e) { const s = steps[i]; if (!s?.tap || busy || off || root.contains(e.target)) return; const a = look(s); if (!a || !(a.e.contains(e.target) || e.target.closest?.(s.on))) return; if (s.to) { e.preventDefault(); e.stopPropagation(); return end(link(s.to)); } if (++taps >= s.tap) { busy = true; bub.hidden = true; setTimeout(async () => { try { await s.after?.(); } catch {} go(i + 1); }, 380); } else { const h = bub.querySelector(".hint span"); if (h) h.textContent = `${s.tap - taps} more`; } }
async function go(n) {
  if (off) return; if (n >= steps.length) return done(); i = n; taps = 0; moved = 0; busy = false; drawn = ""; const s = steps[i]; since = performance.now(); if (s.in) coach()?.go(s.in === "phone" ? "phone" : "org"); try { s.go?.(); await s.before?.(); } catch (e) { console.warn("walk:", e); } since = performance.now();
}
function tick() {
  if (off) return; requestAnimationFrame(tick); if (i < 0 || busy) { if (busy) { ring.className = "ring off"; ring.style.opacity = 0; } return; } const s = steps[i]; if (!s) return;
  if (showing()) { root.style.visibility = "hidden"; since = performance.now(); return; } root.style.visibility = ""; ring.style.opacity = 1; const a = look(s);
  if (!a) { bub.hidden = true; ring.className = "ring off"; if (performance.now() - since > (s.wait || 4500)) { console.warn("walk: couldn't find", s.on); go(i + 1); } return; }
  if (drawn !== s) { drawn = s; since = performance.now(); draw(s); } place(s, a);
}
const over = h => { bub.hidden = true; ring.style.opacity = 0; bl.forEach(x => x.style.width = 0); root.querySelector(".full")?.remove(); const d = document.createElement("div"); d.className = "full"; d.setAttribute("role", "dialog"); d.setAttribute("aria-modal", "true"); d.innerHTML = `<div>${h}</div>`; root.append(d); d.querySelector("h1").tabIndex = -1; d.querySelector("h1").style.outline = "none"; d.querySelector("h1").focus(); };
const parts = skip => `<div class="pt">${ORDER.filter(c => c !== skip).map(c => `<a class="g" href="${link(c)}">${NAME[c]}</a>`).join("")}</div>`;
// First visit: the language, and which Spanish. It's asked once, before anything else.
const LG = { es: ["Español", "Claro y sencillo.", "Te toca. Cancha 2"], mx: ["Español bien mexa", "Como hablas con la banda.", "Vas tú, güey. Cancha 2"] };
function language(fresh, two) {
  const go2 = v => { try { real.set.call(LS, "pb1.lang", v); } catch {} if (v !== PB1Lang.now) return location.replace(fresh === "3" ? "./" : `./?walk=home&new=${fresh}`); fresh === "3" ? location.replace("./") : hello(); };
  const o = (v, t, s, x) => `<button class="lgo" data-lg="${v}"><b>${t}</b>${s ? `<span>${s}</span>` : ""}${x ? `<i>${x}</i>` : ""}</button>`;
  over(two ? `<div translate="no" lang="es"><h1>¿Cuál español?</h1><p>Lo puedes cambiar cuando quieras en Ajustes.</p>${o("es", ...LG.es)}${o("mx", ...LG.mx)}<button class="g" data-lg="back">Atrás / Back</button></div>`
    : `<div translate="no"><h1>Choose your language</h1><p lang="es" class="lgs">Elige tu idioma</p>${PB1Lang.now === "en" ? o("en", "English") + o("sp", "Español") : o("sp", "Español") + o("en", "English")}</div>`);
  root.querySelectorAll("[data-lg]").forEach(b => b.onclick = () => { const v = b.dataset.lg; v === "sp" ? language(fresh, true) : v === "back" ? language(fresh) : go2(v); });
}
function hello() {
  const fresh = new URLSearchParams(location.search).get("new"); let chose = null; try { chose = real.get.call(LS, "pb1.lang"); } catch {} if (fresh && window.PB1Lang && !chose) return language(fresh);
  if (fresh) { history.replaceState(null, "", "./"); return over(`<h1>${fresh === "2" ? "See what PB1 can do" : "Welcome to PB1"}</h1><p>${fresh === "2" ? "There's a tour now, on the real pages." : "First time here? Try it on the real pages."} We light up one thing at a time, and you tap it. It takes about four minutes, and you can stop anytime.</p><button class="go" data-w="start">Show me around</button><a class="g" href="./">Skip, I'll look around myself</a><p style="margin:16px 0 9px;text-align:center">Or go straight to a part</p>${parts("home")}<p class="note">The players and games are made up. Nothing you do here is saved or sent. Tour is always at the top of the home page.</p>`); }
  over(`<h1>Learn PB1 by using it</h1><p>About four minutes on the real pages. We light up one thing at a time, and you tap it.</p><button class="go" data-w="start">Show me around</button><p style="margin:0 0 9px;text-align:center">Or go straight to a part</p>${parts("home")}<p class="note">The players and games are made up. Nothing you do here is saved or sent. <a href="./" style="color:#d4f53d">Not now</a></p>`); }
function done() {
  i = -2; const n = nextCh(); try { real.set.call(LS, "pb1.walked", "1"); } catch {}
  if (n) return over(`<h1>${{ home: "That's Home", run: "You ran an event", score: "That's keeping score", film: "That's the Film Room" }[ch]}</h1><p>${{ home: "", run: "Send Round 1, get the scores, and PB1 does the rest.", score: "Finish a game and you can save it to your record.", film: "On a phone the controls fade while the film plays. Tap the dark part below it to bring them back." }[ch]}</p><a class="g go" href="${link(n)}">Next: ${NAME[n]}</a><a class="g" href="./" data-w="home">I'm done</a>`);
  over(`<h1>You know PB1 now</h1><p>Your turn, for real this time.</p><a class="g go" href="run.html${signed ? "?new=1" : ""}">Run an event</a><div class="pt"><a class="g" href="quick.html">Keep score</a><a class="g" href="${signed ? "my.html" : "account.html?next=my"}">${signed ? "My locker" : "Sign up free"}</a><a class="g" href="guide.html">Guide with pictures</a><a class="g" href="./">Home</a></div><p class="note">Want to see this again? It's in your locker, under More from PB1.</p>`);
}
function start() {
  document.head.append(css); document.documentElement.classList.add("walking"); root = document.createElement("div"); root.id = "pbwalk"; root.innerHTML = `<div class="ring off"></div>${`<div class="bl"></div>`.repeat(4)}<div class="b" role="dialog" tabindex="-1" hidden></div>`; document.body.append(root); ring = root.querySelector(".ring"); bub = root.querySelector(".b"); bl = [...root.querySelectorAll(".bl")];
  root.addEventListener("click", e => { const b = e.target.closest("[data-w]"), w = b?.dataset.w; if (w === "out") { try { real.set.call(LS, "pb1.walked", "1"); } catch {} end("./"); } if (w === "next" && !busy) go(i + 1); if (w === "start") { root.querySelector(".full").remove(); go(0); } if (w === "do") { const s = steps[i], n = s.tap - taps; for (let k = 0; k < n; k++) setTimeout(() => look(s)?.e.click(), k * 240); b.disabled = true; } });
  requestAnimationFrame(tick); if (ch === "home") steps.splice(0, steps.length, ...steps.filter(look)); ch === "home" && first ? hello() : go(0);
}
document.readyState === "loading" ? addEventListener("DOMContentLoaded", () => setTimeout(start, 350)) : setTimeout(start, 350);
})();
