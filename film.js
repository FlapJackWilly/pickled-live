// Film Room: everyone with the link watches the same clip at the same moment, and draws on the same frozen frame.
(() => {
"use strict";
const SB = "https://lhqyeqlmogpqvdndotvh.supabase.co", KEY = "sb_publishable_CqwOb4vFyk22eywrsTlcaw_pn98UJFZ";
const $ = id => document.getElementById(id), esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const A = window.PB1Account, app = $("app"), clamp = (v, a, b) => Math.max(a, Math.min(b, v)), calm = matchMedia("(prefers-reduced-motion:reduce)").matches;
const store = { get: k => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} } };
const uid = () => crypto.randomUUID ? crypto.randomUUID() : "10000000-1000-4000-8000-100000000000".replace(/[018]/g, c => (+c ^ crypto.getRandomValues(new Uint8Array(1))[0] & 15 >> +c / 4).toString(16));
const toast = t => { document.querySelector(".toast")?.remove(); const d = document.createElement("div"); d.className = "toast"; d.setAttribute("role", "status"); d.textContent = t; document.body.appendChild(d); setTimeout(() => d.remove(), 2600); };
const clock = s => { s = Math.max(0, s || 0); return `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`; };
async function rpc(fn, args = {}) { try { const t = A?.on ? await A.token() : null, r = await fetch(`${SB}/rest/v1/rpc/${fn}`, { method: "POST", headers: { apikey: KEY, "Content-Type": "application/json", ...(t ? { Authorization: `Bearer ${t}` } : {}) }, body: JSON.stringify(args) }); return r.ok ? { v: await r.json() } : { bad: r.status }; } catch { return { bad: 0 }; } }
const COLORS = ["#d4f53d", "#ff7a3d", "#4db5ff", "#ff5fa8", "#ffd34d", "#9f7bff", "#3ddc97", "#ffffff"];
const params = new URLSearchParams(location.search), CODE = (params.get("r") || "").toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 12);
let me = store.get("pb1.film.me") || {}; if (!me.key) { me = { id: uid(), key: (uid() + uid()).replace(/-/g, "").slice(0, 40), name: store.get("pb1.run.name") || "", color: COLORS[Math.random() * 6 | 0] }; store.set("pb1.film.me", me); }
const TAB = uid().slice(0, 8);                                       // one person can have two tabs

// ── The lobby ───────────────────────────────────────────────────────────────
const signIn = () => { location.href = "account.html?next=film"; };
async function lobby() {
  document.body.className = "";
  app.innerHTML = `<div class="card"><h1 class="disp">Film Room</h1><p class="muted">Put up a clip, send one link, and watch it together. Anyone can stop it and draw on the frame.</p>
      ${A?.on ? `<button class="btn" id="new">New film room</button>` : `<button class="btn" id="in">Sign up to make a room</button><p class="small muted" style="margin:10px 0 0">It's free. Homies you invite don't need an account.</p>`}
      <form id="jf"><label for="jc">Got a link or code?</label><div class="row"><input id="jc" autocomplete="off" autocapitalize="none" spellcheck="false" placeholder="Paste it here" required><button class="btn sm">Join</button></div></form></div><div id="mine"></div>`;
  if ($("in")) $("in").onclick = signIn; if ($("new")) $("new").onclick = () => add(null);
  $("jf").onsubmit = e => { e.preventDefault(); const v = $("jc").value.trim(), c = (v.match(/[?&]r=([a-z0-9]{12})/i) || v.match(/^([a-z0-9]{12})$/i) || [])[1]; c ? location.href = `film.html?r=${c.toLowerCase()}` : toast("That isn't a Film Room link"); };
  if (!A?.on) return; const r = await rpc("film_mine"); if (!r.v) { $("mine").innerHTML = `<p class="muted">Couldn't get your rooms. ${r.bad ? "Try again in a moment." : "Check your connection."}</p>`; return; }
  tidy(r.v); const live = r.v.filter(x => !x.over);
  $("mine").innerHTML = live.length ? `<h2 class="disp">Your rooms</h2>${live.map(x => `<a class="room" href="film.html?r=${esc(x.code)}"><b class="disp">${esc(x.title || "Film room")}</b><span>${x.clips} clip${x.clips === 1 ? "" : "s"}, ${x.notes} note${x.notes === 1 ? "" : "s"}. Open until ${new Date(x.ends).toLocaleDateString([], { month: "short", day: "numeric" })}</span></a>`).join("")}` : "";
}
// Rooms last 14 days. Old videos are removed the next time their owner (or PB1's owner) stops by.
async function remove(paths) { if (!paths?.length) return true; const t = await A.token(); try { return (await fetch(`${SB}/storage/v1/object/film`, { method: "DELETE", headers: { apikey: KEY, Authorization: `Bearer ${t}`, "Content-Type": "application/json" }, body: JSON.stringify({ prefixes: paths }) })).ok; } catch { return false; } }
async function tidy(rooms) { for (const x of rooms.filter(x => x.over)) if (await remove(x.paths)) await rpc("film_room_off", { p_code: x.code }); const old = await rpc("film_old"); if (Array.isArray(old.v) && old.v.length) remove(old.v.slice(0, 100)); }

// ── Adding a clip ───────────────────────────────────────────────────────────
const MAX = 50 * 1024 * 1024;
function look(file) { return new Promise(ok => { const v = document.createElement("video"), u = URL.createObjectURL(file), end = r => { URL.revokeObjectURL(u); ok(r); }; v.muted = true; v.playsInline = true; v.preload = "metadata"; v.onloadedmetadata = () => end({ secs: isFinite(v.duration) ? v.duration : 0, seen: v.videoWidth > 0 }); v.onerror = () => end(null); setTimeout(() => end(null), 12000); v.src = u; }); }
function add(room) {
  const d = $("sheet"); d.innerHTML = `<form method="dialog" id="af"><h2 class="disp">${room ? "Add a clip" : "New film room"}</h2>${room ? "" : `<label for="rt">What are we watching?</label><input id="rt" maxlength="60" placeholder="Monday doubles" autocomplete="off">`}
      <label class="pick" id="pk"><input type="file" id="vf" accept="video/*"><b id="pn">Choose a video</b><span class="small" id="pd">Up to 50 MB. One rally or a short game works best.</span></label>
      <div class="bar" id="ub" hidden><i></i></div><p class="err" id="ue" role="alert" hidden></p><button class="btn" id="ug" disabled>${room ? "Add it" : "Open the room"}</button><button type="button" class="btn ghost" id="ux">Cancel</button>
      <p class="small muted">Anyone with the link can watch. Only put up video that everyone in it is OK with. Rooms and clips are deleted after 14 days.</p></form>`;
  d.showModal(); let file = null, info = null, xhr = null; const no = t => { $("ue").hidden = !t; $("ue").textContent = t || ""; };
  $("ux").onclick = () => { xhr?.abort(); d.close(); }; d.oncancel = () => xhr?.abort();
  $("vf").onchange = async () => { file = $("vf").files[0]; $("ug").disabled = true; no(""); if (!file) return; $("pn").textContent = file.name; $("pd").textContent = `${(file.size / 1048576).toFixed(0)} MB`;
    if (file.size > MAX) return no("That's over 50 MB. Trim it to one rally in Photos, then choose it again."); info = await look(file); if (!info?.seen) return no("This browser can't play that video, so homies might not be able to either. Try another, or save it as MP4."); $("pd").textContent = `${clock(info.secs)}, ${(file.size / 1048576).toFixed(0)} MB`; $("ug").disabled = false; };
  $("af").onsubmit = async e => { e.preventDefault(); if (!file || !info) return; $("ug").disabled = true; $("ug").textContent = "Uploading…"; no(""); $("ub").hidden = false;
    const back = t => { no(t); $("ug").disabled = false; $("ug").textContent = "Try again"; $("ub").hidden = true; }; const t = await A.token(); if (!t) return back("You're signed out. Sign in and try again.");
    const webm = /webm/.test(file.type), path = `${A.id}/${uid()}.${webm ? "webm" : "mp4"}`, up = await new Promise(ok => { xhr = new XMLHttpRequest(); xhr.open("POST", `${SB}/storage/v1/object/film/${path}`); xhr.setRequestHeader("apikey", KEY); xhr.setRequestHeader("Authorization", `Bearer ${t}`); xhr.setRequestHeader("Content-Type", webm ? "video/webm" : "video/mp4"); xhr.setRequestHeader("Cache-Control", "max-age=1209600"); xhr.upload.onprogress = p => { if (p.lengthComputable) $("ub") && ($("ub").firstChild.style.width = `${p.loaded / p.total * 100}%`); }; xhr.onload = () => ok(xhr.status); xhr.onerror = () => ok(0); xhr.onabort = () => ok(-1); xhr.send(file); });
    if (up === -1) return; if (up !== 200) return back(up === 0 ? "The upload stopped. Check your connection." : up === 413 ? "That video is too big. Keep it under 50 MB." : up === 403 || up === 400 ? "There's no room for more clips right now. Delete an old room first." : "The upload didn't work. Try again.");
    let code = room; if (!code) { code = (await rpc("film_new", { p_title: $("rt").value })).v; if (!code) { remove([path]); return back("You have 10 rooms open. Delete one first."); } }
    const c = await rpc("film_add_clip", { p_code: code, p_path: path, p_title: (room ? file.name.replace(/\.\w+$/, "") : $("rt").value || "Clip 1").slice(0, 60), p_secs: +info.secs.toFixed(2) }); if (!c.v) { remove([path]); return back("Couldn't add it. A room holds 8 clips."); }
    d.close(); if (room) { await reload(); tell("clips", {}); pickClip(c.v, true); toast("Clip added"); } else { me.name = me.name || ""; location.href = `film.html?r=${code}`; } };
}

// ── The live line between everyone in the room ──────────────────────────────
// Supabase's realtime channel, spoken directly: join, heartbeat, broadcast.
let ws, ref = 1, joined = false, beat, tries = 0, bye = false; const people = new Map();
function connect() {
  if (bye) return; const topic = `realtime:film:${CODE}`; try { ws = new WebSocket(`${SB.replace("https", "wss")}/realtime/v1/websocket?apikey=${KEY}&vsn=1.0.0`); } catch { return retry(); }
  ws.onopen = () => { ws.send(JSON.stringify({ topic, event: "phx_join", payload: { config: { broadcast: { ack: false, self: false }, presence: { key: "" }, postgres_changes: [], private: false } }, ref: String(ref++), join_ref: "1" })); clearInterval(beat); beat = setInterval(() => { if (ws.readyState === 1) ws.send(JSON.stringify({ topic: "phoenix", event: "heartbeat", payload: {}, ref: String(ref++) })); hello(); }, 9000); };
  ws.onmessage = e => { let m; try { m = JSON.parse(e.data); } catch { return; } if (m.topic !== topic) return; if (m.event === "phx_reply" && !joined && m.payload?.status === "ok") { joined = true; tries = 0; hello(); tell("ask", {}); link(); setTimeout(() => { if (joined && Date.now() - lead.at > 4000) lead = { id: TAB, at: Date.now() }; }, 1500); } if (m.event === "phx_error" || m.event === "phx_close") ws.close(); if (m.event === "broadcast" && m.payload) { try { hear(m.payload.event, m.payload.payload || {}); } catch (err) { console.warn("film:", err); } } };
  ws.onclose = () => { joined = false; clearInterval(beat); link(); retry(); };
}
const retry = () => { if (!bye) setTimeout(connect, Math.min(15000, 700 * 2 ** tries++)); };
function tell(event, p) { if (ws?.readyState === 1 && joined) ws.send(JSON.stringify({ topic: `realtime:film:${CODE}`, event: "broadcast", payload: { type: "broadcast", event, payload: { ...p, by: TAB, who: me.name, color: me.color } }, ref: String(ref++), join_ref: "1" })); }
const hello = () => tell("hi", {}); const link = () => { const e = $("live"); if (e) { e.textContent = joined ? "Together" : "Reconnecting…"; e.classList.toggle("off", !joined); } crowd(); };
addEventListener("pagehide", () => { tell("bye", {}); bye = true; }); addEventListener("pageshow", e => { if (e.persisted) { bye = false; connect(); } }); document.addEventListener("visibilitychange", () => { if (!document.hidden && CODE && $("v")) { if (ws?.readyState > 1) { tries = 0; } tell("ask", {}); } });

// ── The room ────────────────────────────────────────────────────────────────
let R = null, clip = null, solo = false, lead = { id: "", at: 0 }, remoteT = 0, notes = [], open = null, stops = store.get("pb1.film.stops") !== false, stopped = new Set(), typing = new Map();
const V = () => $("v");
async function enter() {
  app.innerHTML = `<div class="card"><p class="muted">Opening the room…</p></div>`; const r = await rpc("film_open", { p_code: CODE });
  if (!r.v) { app.innerHTML = `<div class="card"><h1 class="disp">${r.bad === undefined ? "This room is closed" : "Couldn't open the room"}</h1><p class="muted">${r.bad === undefined ? "Rooms close after 14 days, or when their owner deletes them. Check the link, too." : "Check your connection and try again."}</p><button class="btn" id="re">Try again</button><a class="btn ghost" href="film.html">Film Room</a></div>`; $("re").onclick = enter; return; }
  R = r.v; notes = R.notes;
  app.innerHTML = `<div class="card door"><h1 class="disp">${esc(R.title || "Film room")}</h1><p class="muted">${R.clips.length} clip${R.clips.length === 1 ? "" : "s"} and ${notes.length} note${notes.length === 1 ? "" : "s"} so far.</p><form id="nf"><label for="nm">Your name</label><input id="nm" maxlength="24" autocomplete="given-name" required value="${esc(me.name)}"><label id="cl">Your pen</label><div class="dots" role="radiogroup" aria-labelledby="cl">${COLORS.map(c => `<button type="button" role="radio" aria-checked="${c === me.color}" aria-label="${["Lime", "Orange", "Blue", "Pink", "Gold", "Purple", "Green", "White"][COLORS.indexOf(c)]}" data-c="${c}" style="--c:${c}"></button>`).join("")}</div><button class="btn">Come in</button></form><p class="small muted">Everyone in the room sees what you draw and write.</p></div>`;
  app.querySelector(".dots").onclick = e => { const b = e.target.closest("[data-c]"); if (!b) return; me.color = b.dataset.c; app.querySelectorAll("[data-c]").forEach(x => x.setAttribute("aria-checked", x === b)); };
  $("nf").onsubmit = e => { e.preventDefault(); me.name = $("nm").value.trim(); if (!me.name) return; store.set("pb1.film.me", me); theater(); };
}
const IC = { play: `<path d="M7 4l14 8-14 8z"/>`, pause: `<path d="M6 4h4v16H6zM14 4h4v16h-4z"/>`, back: `<path d="M16 4L6 12l10 8zM4 4h2v16H4z"/>`, fwd: `<path d="M8 4l10 8-10 8zM18 4h2v16h-2z"/>`, pen: `<path d="M3 17.2V21h3.8L18 9.800l-3.800-3.800zM20.700 7a1 1 0 000-1.400l-2.300-2.300a1 1 0 00-1.400 0l-1.800 1.800 3.700 3.700z"/>`, sound: `<path d="M3 9v6h4l5 5V4L7 9zM15 8.500v7a4 4 0 000-7z"/>`, mute: `<path d="M3 9v6h4l5 5V4L7 9zM21 9.400L19.600 8 17.500 10.100 15.400 8 14 9.400l2.100 2.100L14 13.600l1.400 1.400 2.100-2.100 2.100 2.100 1.400-1.400-2.100-2.100z"/>`, undo: `<path d="M12 5V1L6 7l6 6V9a5 5 0 11-5 5H5a7 7 0 107-9z"/>`, arrow: `<path d="M5 19L15.500 8.500V15H18V4H7v2.500h6.500L3.200 17.200z"/>`, circle: `<path d="M12 4a8 8 0 100 16 8 8 0 000-16zm0 2.500a5.500 5.500 0 110 11 5.500 5.500 0 010-11z"/>` };
const ic = n => `<svg viewBox="0 0 24 24" aria-hidden="true">${IC[n]}</svg>`;
function theater() {
  document.body.className = "in";
  app.innerHTML = `<div class="th"><div class="left">
      <div class="top"><b class="disp">${esc(R.title || "Film room")}</b><span id="live" class="pill">Connecting…</span><span id="crowd"></span><button class="btn sm" id="inv">Invite</button></div>
      <div class="stage" id="stage"><video id="v" playsinline webkit-playsinline preload="auto" muted></video><canvas id="ink" aria-label="Drawing over the video"></canvas><div id="big" aria-hidden="true"></div><div id="fly" aria-hidden="true"></div><div id="cap" hidden></div><button id="snd" class="btn sm">Tap for sound</button></div>
      <div class="tools" id="tools" hidden><button data-k="pen" class="on" aria-label="Pen">${ic("pen")}</button><button data-k="arrow" aria-label="Arrow">${ic("arrow")}</button><button data-k="circle" aria-label="Circle">${ic("circle")}</button><button id="undo" aria-label="Undo my last mark">${ic("undo")}</button><button id="wipe" class="t" aria-label="Clear my marks">Clear</button><button id="save" class="t go" aria-label="Save to the video">Save</button></div>
      <div class="tl" id="tl" role="slider" tabindex="0" aria-label="Time in the clip" aria-valuemin="0"><i id="fill"></i><span id="pins"></span><b id="knob"></b></div>
      <div class="ctl"><button id="bk" aria-label="Back one frame">${ic("back")}</button><button id="pp" class="main" aria-label="Play">${ic("play")}</button><button id="fw" aria-label="Forward one frame">${ic("fwd")}</button><span id="tm">0:00</span><button id="sp" class="t" aria-label="Speed">1x</button><button id="dr" class="t draw">${ic("pen")} Draw</button></div>
      <div class="emo">${["🔥", "👏", "😂", "🤯"].map(x => `<button data-e="${x}" aria-label="Send ${x}">${x}</button>`).join("")}<button id="solo" class="t">Watch on my own</button></div>
      <div id="clips"></div></div>
    <div class="right"><div class="nh"><h2 class="disp">Notes</h2><button id="stp" class="t" aria-pressed="${stops}">Stop at notes: ${stops ? "on" : "off"}</button></div><div id="notes"></div>
      <form id="say"><input id="sx" maxlength="500" autocomplete="off" aria-label="Add a note" placeholder="Say something about this moment"><button class="btn sm">Send</button></form>
      <p class="small muted" id="foot">Open until ${new Date(R.ends).toLocaleDateString([], { weekday: "long", month: "long", day: "numeric" })}.${R.mine ? ` <button id="del" class="lk">Delete this room</button>` : ""}</p></div></div>`;
  const v = V(); v.play().then(() => v.pause()).catch(() => {});                       // the tap that got them in lets the video play by itself later
  wire(); drawNotes(); clips(); connect(); if (R.clips.length) pickClip(R.clips[0].id, false); else if (R.mine) add(CODE); requestAnimationFrame(tick);
}
async function reload() { const r = await rpc("film_open", { p_code: CODE }); if (r.v) { R = r.v; const seen = new Set(R.notes.map(n => n.id)); notes = [...R.notes, ...notes.filter(n => n.wait && !seen.has(n.id))]; clips(); drawNotes(); } }
function clips() { const e = $("clips"); if (!e) return; e.innerHTML = R.clips.length > 1 || R.mine ? `<div class="cl">${R.clips.map((c, i) => `<button data-id="${c.id}" class="${c.id === clip?.id ? "on" : ""}"><b>${esc(c.title || `Clip ${i + 1}`)}</b><span>${clock(c.secs)}</span></button>`).join("")}${R.mine && R.clips.length < 8 ? `<button id="ac"><b>Add a clip</b><span>Up to 50 MB</span></button>` : ""}</div>` : ""; e.onclick = x => { const b = x.target.closest("button"); if (!b) return; if (b.id === "ac") return add(CODE); pickClip(b.dataset.id, true); }; }
function pickClip(id, share, at = 0) { const c = R.clips.find(x => x.id === id); if (!c) return; if (clip?.id !== id) { clip = c; const v = V(); v.src = `${SB}/storage/v1/object/public/film/${c.path}`; v.load(); wipeAll(); open = null; stopped.clear(); clips(); drawNotes(); } if (at) seekTo(at); if (share) push(); }

// ── Staying together ────────────────────────────────────────────────────────
// Whoever last touched the remote leads. The leader says where they are every two seconds, and everyone else keeps up.
const state = () => ({ clip: clip?.id, t: +V().currentTime.toFixed(3), on: !V().paused, sp: rate });
let rate = 1, applying = 0;
function push(note) { if (solo) return; lead = { id: TAB, at: Date.now() }; tell("at", { ...state(), touch: true, note: note || null }); }
function follow(p) {
  if (solo || !clip && !R.clips.length) return; if (p.clip && p.clip !== clip?.id) { if (!R.clips.some(c => c.id === p.clip)) { reload().then(() => R.clips.some(c => c.id === p.clip) && follow(p)); return; } pickClip(p.clip, false); }
  const v = V(); rate = p.sp || 1; $("sp").textContent = `${rate}x`; const want = p.t + (p.on ? .08 * rate : 0), off = want - v.currentTime; applying = Date.now();
  if (v.readyState === 0) { v.addEventListener("loadedmetadata", () => follow({ ...p, t: p.t + (p.on ? (Date.now() - applying) / 1000 * rate : 0) }), { once: true }); return; }
  if (!p.on) { if (!v.paused) v.pause(); if (Math.abs(p.t - v.currentTime) > .012) v.currentTime = p.t; v.playbackRate = rate; } else { if (Math.abs(off) > .45 || p.touch && Math.abs(off) > .15) v.currentTime = want; v.playbackRate = Math.abs(off) > .06 && Math.abs(off) <= .45 ? rate * (off > 0 ? 1.06 : .94) : rate; if (v.paused) go(); }
  if (p.touch) showNote(p.note ? notes.find(n => n.id === p.note) : null); face();
}
function go() { const v = V(); v.play().catch(() => { v.muted = true; v.play().catch(() => big("Tap play")); }); }
setInterval(() => { if (!V() || solo || !joined) return; if (lead.id === TAB) tell("at", state()); else if (Date.now() - lead.at > 7000 && [...people.keys(), TAB].sort()[0] === TAB) lead = { id: TAB, at: Date.now() }; for (const [k, p] of people) if (Date.now() - p.at > 24000) { people.delete(k); live.delete(k); crowd(); paint(); } }, 2000);
function hear(ev, p) {
  if (!p.by || p.by === TAB || !$("v")) return; if (ev === "bye") { people.delete(p.by); live.delete(p.by); crowd(); paint(); return; }
  const fresh = !people.has(p.by); people.set(p.by, { name: String(p.who || "Someone").slice(0, 24), color: /^#[0-9a-f]{6}$/.test(p.color) ? p.color : COLORS[0], at: Date.now() }); if (fresh) { crowd(); hello(); if (joined && ev !== "at") toast(`${people.get(p.by).name} is here`); if (strokes.length) tell("ink", { all: strokes }); }
  const w = people.get(p.by);
  if (ev === "ask" && lead.id === TAB) tell("at", { ...state(), touch: true, note: open?.id || null });
  if (ev === "at") { if (!p.touch && lead.id && lead.id !== p.by && Date.now() - lead.at < 5000) return; if (p.touch && !solo) { const was = V().paused; if (p.said) toast(`${w.name} ${p.said}`); if (was && p.on) wipeAll(true); } lead = { id: p.by, at: Date.now() }; follow(p); }
  if (ev === "ink" && !solo) { if (p.all) live.set(p.by, p.all.slice(0, 200).filter(okStroke)); else { const l = live.get(p.by) || []; if (p.s && okStroke(p.s)) { const i = l.findIndex(x => x.id === p.s.id); if (i < 0) l.push(p.s); else if (p.more) l[i].p.push(...p.s.p); else l[i] = p.s; } live.set(p.by, l); } paint(); if (!drawing && !typing.get(p.by)) { typing.set(p.by, 1); toast(`${w.name} is drawing`); setTimeout(() => typing.delete(p.by), 15000); } }
  if (ev === "note" && p.n) { if (!notes.some(n => n.id === p.n.id)) { notes.push(p.n); drawNotes(); if (!solo) toast(p.n.re ? `${w.name} replied` : `${w.name} added a note at ${clock(p.n.t)}`); } if (p.n.draw) { live.delete(p.by); paint(); } }
  if (ev === "gone") { notes = notes.filter(n => n.id !== p.id && n.re !== p.id); if (open?.id === p.id) showNote(null); drawNotes(); } if (ev === "clips") reload(); if (ev === "emo" && ["🔥", "👏", "😂", "🤯"].includes(p.e)) fly(p.e, w.name); if (ev === "closed") { bye = true; ws?.close(); enter(); }
}
function crowd() { const e = $("crowd"); if (!e) return; const all = [{ name: `${me.name} (you)`, color: me.color }, ...people.values()]; e.innerHTML = all.slice(0, 6).map(p => `<i style="--c:${p.color}" title="${esc(p.name)}">${esc([...p.name][0]?.toUpperCase() || "?")}</i>`).join("") + (all.length > 6 ? `<i style="--c:#444">+${all.length - 6}</i>` : ""); e.setAttribute("aria-label", `${all.length} here: ${all.map(p => p.name).join(", ")}`); }

// ── Drawing ─────────────────────────────────────────────────────────────────
// Marks are kept as fractions of the picture, so they land on the same spot on every screen.
let drawing = false, tool = "pen", strokes = [], now = null, sentN = 0, sentAt = 0; const live = new Map();
const okStroke = s => s && ["pen", "arrow", "circle"].includes(s.k) && /^#[0-9a-f]{6}$/.test(s.c) && Array.isArray(s.p) && s.p.length < 900 && s.p.every(q => Array.isArray(q) && isFinite(q[0]) && isFinite(q[1]));
function box() { const v = V(), s = $("stage"), W = s.clientWidth, H = s.clientHeight, r = (v.videoWidth || 16) / (v.videoHeight || 9), w = Math.min(W, H * r), h = w / r; return { x: (W - w) / 2, y: (H - h) / 2, w, h, W, H }; }
function mark(g, s, b) { if (!s.p.length) return; const X = q => b.x + q[0] * b.w, Y = q => b.y + q[1] * b.h, lw = Math.max(3, b.w * .0075), path = () => { g.beginPath(); const p = s.p, a = p[0], z = p[p.length - 1]; if (s.k === "circle") g.ellipse((X(a) + X(z)) / 2, (Y(a) + Y(z)) / 2, Math.abs(X(z) - X(a)) / 2, Math.abs(Y(z) - Y(a)) / 2, 0, 0, 7); else if (s.k === "arrow") { const an = Math.atan2(Y(z) - Y(a), X(z) - X(a)), h = Math.max(14, lw * 4); g.moveTo(X(a), Y(a)); g.lineTo(X(z), Y(z)); for (const d of [2.6, -2.6]) { g.moveTo(X(z), Y(z)); g.lineTo(X(z) + Math.cos(an + d) * h, Y(z) + Math.sin(an + d) * h); } } else { g.moveTo(X(a), Y(a)); for (let i = 1; i < p.length - 1; i++) g.quadraticCurveTo(X(p[i]), Y(p[i]), (X(p[i]) + X(p[i + 1])) / 2, (Y(p[i]) + Y(p[i + 1])) / 2); g.lineTo(X(z) + .1, Y(z)); } }; g.lineCap = g.lineJoin = "round"; g.strokeStyle = "rgba(0,0,0,.55)"; g.lineWidth = lw + 3; path(); g.stroke(); g.strokeStyle = s.c; g.lineWidth = lw; path(); g.stroke(); }
function paint() { const c = $("ink"); if (!c) return; const b = box(), D = Math.min(2, devicePixelRatio || 1); if (c.width !== Math.round(b.W * D) || c.height !== Math.round(b.H * D)) { c.width = Math.round(b.W * D); c.height = Math.round(b.H * D); } const g = c.getContext("2d"); g.setTransform(D, 0, 0, D, 0, 0); g.clearRect(0, 0, b.W, b.H); if (open?.draw) open.draw.filter(okStroke).forEach(s => mark(g, s, b)); for (const l of live.values()) l.forEach(s => mark(g, s, b)); strokes.forEach(s => mark(g, s, b)); if (now) mark(g, now, b); }
function wipeAll(quiet) { strokes = []; now = null; live.clear(); if (drawing) pen(false); if (!quiet) open = null; paint(); }
function pen(on) { drawing = on; $("tools").hidden = !on; $("stage").classList.toggle("pen", on); $("dr").classList.toggle("on", on); $("dr").innerHTML = on ? "Done" : `${ic("pen")} Draw`; if (on) { const v = V(); if (!v.paused) { v.pause(); push(); tell("at", { ...state(), touch: true, said: "stopped it to draw" }); } } }
function inkWire() {
  const c = $("ink"), at = e => { const r = c.getBoundingClientRect(), b = box(); return [+clamp((e.clientX - r.left - b.x) / b.w, 0, 1).toFixed(4), +clamp((e.clientY - r.top - b.y) / b.h, 0, 1).toFixed(4)]; };
  c.onpointerdown = e => { if (!drawing) return toggle(); if (e.button || now) return; e.preventDefault(); c.setPointerCapture(e.pointerId); now = { id: uid().slice(0, 8), k: tool, c: me.color, p: [at(e)] }; sentN = 0; paint(); };
  c.onpointermove = e => { if (!now) return; if (now.k === "pen") { for (const x of e.getCoalescedEvents?.() || [e]) { const q = at(x), z = now.p[now.p.length - 1]; if (Math.hypot(q[0] - z[0], q[1] - z[1]) > .004 && now.p.length < 600) now.p.push(q); } } else now.p[1] = at(e); paint(); if (Date.now() - sentAt > 90) { sentAt = Date.now(); if (now.k === "pen" && sentN) { tell("ink", { s: { ...now, p: now.p.slice(sentN) }, more: true }); } else tell("ink", { s: now }); sentN = now.p.length; } };
  const up = () => { if (!now) return; if (now.k === "pen" || now.p.length > 1 && Math.hypot(now.p[1][0] - now.p[0][0], now.p[1][1] - now.p[0][1]) > .01) strokes.push(now); now = null; tell("ink", { all: strokes }); paint(); }; c.onpointerup = up; c.onpointercancel = up;
}

// ── Notes on the timeline ───────────────────────────────────────────────────
const here = () => notes.filter(n => n.clip === clip?.id && !n.re).sort((a, b) => a.t - b.t || String(a.at).localeCompare(String(b.at)));
const mineToDelete = n => R.mine || (store.get("pb1.film.notes") || []).includes(n.id);
function drawNotes() {
  const e = $("notes"); if (!e) return; const l = here(), d = clip?.secs || V()?.duration || 1;
  e.innerHTML = l.map(n => `<div class="note ${open?.id === n.id ? "on" : ""}" style="--c:${/^#[0-9a-f]{6}$/.test(n.color) ? n.color : COLORS[0]}"><button class="jump" data-j="${esc(n.id)}"><b>${clock(n.t)}</b><span><i>${esc(n.who)}</i>${n.draw ? ` <u>drew this</u>` : ""}${n.text ? `<br>${esc(n.text)}` : ""}</span></button>${notes.filter(x => x.re === n.id).map(x => `<p class="re"><i>${esc(x.who)}</i> ${esc(x.text)}${mineToDelete(x) ? ` <button class="lk" data-x="${esc(x.id)}">Delete</button>` : ""}</p>`).join("")}<div class="na"><button class="lk" data-r="${esc(n.id)}">Reply</button>${mineToDelete(n) ? `<button class="lk" data-x="${esc(n.id)}">Delete</button>` : ""}</div></div>`).join("") || `<p class="muted">Stop the video where something happens, then draw on it or write a note. It stays on the timeline for everyone.</p>`;
  $("pins").innerHTML = l.map(n => `<button tabindex="-1" data-j="${esc(n.id)}" class="${n.draw ? "dw" : ""}" style="left:${clamp(n.t / d * 100, 0, 100)}%;--c:${/^#[0-9a-f]{6}$/.test(n.color) ? n.color : COLORS[0]}" aria-label="Note at ${clock(n.t)} by ${esc(n.who)}"></button>`).join("");
}
function showNote(n) { if (!n && !open) return; open = n || null; strokes = strokes.length && n ? [] : strokes; const c = $("cap"); c.hidden = !n; if (n) { c.style.setProperty("--c", n.color); c.innerHTML = `<b>${esc(n.who)}</b> ${esc(n.text)}`; c.hidden = !n.text; stopped.add(n.id); } paint(); drawNotes(); if (n) { const x = document.querySelector(".note.on"), box = $("notes"); if (x && box.scrollHeight > box.clientHeight) box.scrollTo({ top: x.offsetTop - box.offsetTop - 20, behavior: calm ? "auto" : "smooth" }); } }
function jump(id, share = true) { const n = notes.find(x => x.id === id); if (!n) return; if (n.clip !== clip?.id) pickClip(n.clip, false); V().pause(); wipeAll(true); seekTo(n.t); showNote(n); face(); if (share) push(n.id); }
async function note(text, draw, re) {
  const n = { id: uid(), clip: clip.id, t: +(re ? notes.find(x => x.id === re)?.t ?? V().currentTime : V().currentTime).toFixed(3), who: me.name, color: me.color, text, draw: draw || null, re: re || null, at: new Date().toISOString(), wait: true }; notes.push(n); store.set("pb1.film.notes", [...(store.get("pb1.film.notes") || []), n.id].slice(-400)); drawNotes(); const { wait, ...out } = n;
  let r; for (let i = 0; i < 3; i++) { r = await rpc("film_note", { p_code: CODE, p_note: out, p_key: me.key }); if (r.v !== undefined) break; await new Promise(x => setTimeout(x, 900 * (i + 1))); }
  if (r.v === true) { delete n.wait; tell("note", { n: out }); return n; } notes = notes.filter(x => x !== n); drawNotes(); toast(r.v === false ? "That note is too big, or the room is full" : "Couldn't save it. Check your connection"); return null;
}

// ── Controls ────────────────────────────────────────────────────────────────
const seekTo = t => { const v = V(), d = clip?.secs || v.duration || 0, set = () => { v.currentTime = clamp(t, 0, Math.max(0, (v.duration || d) - .02)); }; v.readyState ? set() : v.addEventListener("loadedmetadata", set, { once: true }); };
const face = () => { const p = V().paused; if ($("pp").dataset.p !== String(p)) { $("pp").dataset.p = p; $("pp").innerHTML = ic(p ? "play" : "pause"); $("pp").setAttribute("aria-label", p ? "Play" : "Pause"); } };
const big = t => { const b = $("big"); b.innerHTML = t; b.className = ""; void b.offsetWidth; b.className = "go"; };
function toggle() { const v = V(); if (!clip) return; if (v.paused) { wipeAll(); showNote(null); if (v.duration && v.currentTime > v.duration - .1) v.currentTime = 0; stopped = new Set(here().filter(n => n.t < v.currentTime + .05).map(n => n.id)); go(); big(ic("play")); push(); setTimeout(push, 250); } else { v.pause(); big(ic("pause")); push(); } face(); }
function stepBy(s) { const v = V(); v.pause(); wipeAll(); showNote(null); seekTo(v.currentTime + s); face(); setTimeout(push, 40); }
function fly(e, who) { const d = document.createElement("span"); d.innerHTML = `${e}<small>${esc(who)}</small>`; d.style.left = `${12 + Math.random() * 70}%`; $("fly").appendChild(d); setTimeout(() => d.remove(), 2300); }
function wire() {
  const v = V(); inkWire(); link(); v.onplay = v.onpause = face; v.onloadedmetadata = () => { v.playbackRate = rate; paint(); drawNotes(); }; v.onerror = () => { if (v.src) toast("This phone can't play that clip"); }; v.onended = () => { if (lead.id === TAB) push(); };
  $("pp").onclick = toggle; $("bk").onclick = () => stepBy(-1 / 30); $("fw").onclick = () => stepBy(1 / 30); $("snd").onclick = () => { v.muted = !v.muted; $("snd").textContent = v.muted ? "Tap for sound" : "Mute"; }; $("sp").onclick = () => { rate = { 1: .5, .5: .25, .25: 1 }[rate] || 1; v.playbackRate = rate; $("sp").textContent = `${rate}x`; push(); };
  $("dr").onclick = () => pen(!drawing); $("tools").onclick = e => { const b = e.target.closest("[data-k]"); if (b) { tool = b.dataset.k; $("tools").querySelectorAll("[data-k]").forEach(x => x.classList.toggle("on", x === b)); } }; $("undo").onclick = () => { strokes.pop(); tell("ink", { all: strokes }); paint(); }; $("wipe").onclick = () => { strokes = []; tell("ink", { all: [] }); paint(); };
  $("save").onclick = async () => { if (!strokes.length) return toast("Draw something first"); const d = strokes.slice(-60).map(s => ({ k: s.k, c: s.c, p: s.p })), x = $("sx").value.trim(), t = $("save"); t.disabled = true; const n = await note(x, d); t.disabled = false; if (!n) return; $("sx").value = ""; strokes = []; pen(false); showNote(n); push(n.id); toast("Saved on the timeline"); };
  let re = null; $("say").onsubmit = async e => { e.preventDefault(); const x = $("sx").value.trim(); if (!x || !clip) return; if (strokes.length && !re) return $("save").onclick(); $("sx").value = ""; const to = re; re = null; $("sx").placeholder = "Say something about this moment"; if (!to && !V().paused) { /* the moment they hit send */ } await note(x, null, to); };
  $("sx").onfocus = () => { if (!V().paused && !re) { V().pause(); push(); } }; const nav = e => { const j = e.target.closest("[data-j]"), r = e.target.closest("[data-r]"), x = e.target.closest("[data-x]"); if (r) { re = r.dataset.r; const n = notes.find(q => q.id === re); $("sx").placeholder = `Reply to ${n?.who || "them"}`; $("sx").focus(); } else if (x) off(x); else if (j) jump(j.dataset.j); };
  const off = async b => { if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = "Tap again to delete"; return; } const id = b.dataset.x, r = await rpc("film_note_off", { p_code: CODE, p_id: id, p_key: me.key }); if (r.v) { notes = notes.filter(n => n.id !== id && n.re !== id); if (open?.id === id) showNote(null); drawNotes(); tell("gone", { id }); } else toast("Couldn't delete it"); };
  $("notes").onclick = nav; $("pins").onclick = e => { e.stopPropagation(); nav(e); }; $("stp").onclick = () => { stops = !stops; store.set("pb1.film.stops", stops); $("stp").textContent = `Stop at notes: ${stops ? "on" : "off"}`; $("stp").setAttribute("aria-pressed", stops); };
  document.querySelector(".emo").onclick = e => { const b = e.target.closest("[data-e]"); if (b) { fly(b.dataset.e, me.name); tell("emo", { e: b.dataset.e }); } }; $("solo").onclick = () => { solo = !solo; $("solo").textContent = solo ? "Back to the group" : "Watch on my own"; $("solo").classList.toggle("on", solo); live.clear(); paint(); if (solo) toast("Only you see this playback now"); else { lead = { id: "", at: 0 }; tell("ask", {}); } };
  $("inv").onclick = async () => { const url = `${location.origin}${location.pathname}?r=${CODE}`, text = `Watch film with me: ${R.title || "Film Room"}`; if (navigator.share) { try { await navigator.share({ text, url }); return; } catch (e) { if (e?.name === "AbortError") return; } } try { await navigator.clipboard.writeText(url); toast("Link copied"); } catch { prompt("Copy this link:", url); } };
  if ($("del")) $("del").onclick = async e => { const b = e.target; if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = "Tap again. The clips and notes go for good"; return; } const paths = R.clips.map(c => c.path); if (!(await remove(paths))) return toast("Couldn't delete it. Try again"); await rpc("film_room_off", { p_code: CODE }); tell("closed", {}); bye = true; location.href = "film.html"; };
  const tl = $("tl"); let drag = false, last = 0; const at = e => { const r = tl.getBoundingClientRect(); return clamp((e.clientX - r.left) / r.width, 0, 1) * (v.duration || clip?.secs || 0); }; tl.onpointerdown = e => { if (e.target.closest("[data-j]") || !clip) return; drag = true; tl.setPointerCapture(e.pointerId); wipeAll(); showNote(null); seekTo(at(e)); }; tl.onpointermove = e => { if (!drag) return; seekTo(at(e)); if (Date.now() - last > 150) { last = Date.now(); push(); } }; tl.onpointerup = tl.onpointercancel = () => { if (drag) { drag = false; stopped = new Set(here().filter(n => n.t < v.currentTime + .05).map(n => n.id)); setTimeout(push, 40); } };
  addEventListener("keydown", e => { if (/INPUT|TEXTAREA/.test(e.target.tagName) || $("sheet").open) return; const k = { " ": toggle, k: toggle, ArrowLeft: () => stepBy(-1 / 30), ArrowRight: () => stepBy(1 / 30), d: () => pen(!drawing) }[e.key]; if (k && !(e.key === " " && e.target.tagName === "BUTTON")) { e.preventDefault(); k(); } }); addEventListener("resize", paint); new ResizeObserver(paint).observe($("stage"));
}
function tick() {
  const v = V(); if (!v) return; const d = v.duration || clip?.secs || 0, p = d ? v.currentTime / d * 100 : 0; $("fill").style.width = $("knob").style.left = `${p}%`; const s = `${clock(v.currentTime)} / ${clock(d)}`; if ($("tm").textContent !== s) { $("tm").textContent = s; $("tl").setAttribute("aria-valuemax", Math.round(d)); $("tl").setAttribute("aria-valuenow", Math.round(v.currentTime)); $("tl").setAttribute("aria-valuetext", s); }
  // Whoever is leading stops at each note, and the room stops with them.
  if (stops && !v.paused && (solo || lead.id === TAB)) { const n = here().find(n => !stopped.has(n.id) && n.t <= v.currentTime + .02 && n.t > v.currentTime - .6); if (n) jump(n.id); }
  requestAnimationFrame(tick);
}
CODE.length === 12 ? enter() : lobby();
if (params.has("test")) window.__film = { get s() { return { solo, lead, people: [...people.values()], live: [...live.values()], strokes, notes, open, clip, joined, drawing }; } };
})();
