// A player's side of a sign-up page: put your name in, see where you stand, drop out. No account.
(() => {
"use strict";
const URL_ = "https://lhqyeqlmogpqvdndotvh.supabase.co", KEY = "sb_publishable_CqwOb4vFyk22eywrsTlcaw_pn98UJFZ", $ = s => document.getElementById(s), app = $("app");
const code = (new URLSearchParams(location.search).get("e") || "").toLowerCase().match(/^[0-9a-f]{8}$/)?.[0], SLOT = "pb1.join." + code;
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
let mine = []; try { mine = JSON.parse(localStorage.getItem(SLOT)) || []; } catch {} const keep = () => { try { localStorage.setItem(SLOT, JSON.stringify(mine)); } catch {} };
let page = null, me = [], adding = false, drawn = "";
async function rpc(fn, args) { try { const r = await fetch(`${URL_}/rest/v1/rpc/${fn}`, { method: "POST", headers: { apikey: KEY, "Content-Type": "application/json" }, body: JSON.stringify(args) }); return r.ok ? await r.json() : undefined; } catch { return undefined; } }
const box = (h, p, more = "") => { app.innerHTML = `<div class="card"><h2 class="disp">${h}</h2><p class="muted" style="margin:0">${p}</p>${more}</div>`; };
const team = () => ["fixed", "drop", "bracket"].includes(page.format);
async function load() {
  const p = await rpc("pb1_join_page", { p_code: code }); if (p === undefined) { if (!page) box("No connection", "Check your internet, then try again.", `<button class="btn" onclick="location.reload()">Try again</button>`); return; }
  if (!p || p.none) return box("Can't find this one", "The link may be old, or missing a letter. Ask the organizer to send it again.");
  const st = await Promise.all(mine.map(x => rpc("pb1_join_me", { p_id: x.id, p_key: x.key }))); me = mine.map((x, i) => st[i] ? { ...x, ...st[i] } : null).filter(x => x && x.status !== "out");
  if (st.every(x => x !== undefined)) { mine = mine.filter(x => me.some(y => y.id === x.id)); keep(); } page = p; draw();
}
function draw(force) {
  const now = JSON.stringify([page, me, adding]); if (!force && now === drawn) return; if (!force && app.querySelector("form input:focus, form textarea:focus")) return; drawn = now;
  const old = {}; app.querySelectorAll("form input, form textarea").forEach(i => { old[i.id] = i.value; });
  const n = page.going.length, left = Math.max(0, page.spots - n), what = team() ? "team" : "spot", d = new Date(page.starts_at), free = !page.price || /^\s*(free|\$?0+(\.0+)?)\s*$/i.test(page.price);
  const chk = `<a class="btn" href="play.html?e=${esc(code)}">Check in</a>`, form = page.open && !page.made && (!me.length || adding);
  document.title = `${page.name} · PB1`;
  app.innerHTML = `<h1 class="disp" style="overflow-wrap:anywhere">${esc(page.name)}</h1>
    <p style="margin:6px 0 0;font-size:18px;font-weight:600">${esc(d.toLocaleString([], { weekday: "long", month: "long", day: "numeric", hour: "numeric", minute: "2-digit" }))}</p>
    <p class="muted" style="margin:2px 0 0">${[page.location && `<a href="https://maps.apple.com/?q=${encodeURIComponent(page.location)}">${esc(page.location)}</a>`, page.host && `Run by ${esc(page.host)}`].filter(Boolean).join(" · ")}</p>
    ${page.about ? `<p style="white-space:pre-line;overflow-wrap:anywhere">${esc(page.about)}</p>` : ""}
    ${me.map(m => `<div class="card"><h2 class="disp big" style="margin:0">${m.status === "in" ? "You're in!" : `Number ${m.place} on the waitlist`}</h2><p style="margin:6px 0 0"><b>${esc(m.name)}${m.partner ? ` & ${esc(m.partner)}` : ""}</b>. ${m.status === "in" ? (m.moved ? "A spot opened and you moved up." : page.made ? "The event's ready. Check in when you get there." : "Come back to this page on the day. It turns into your check-in.") : "If someone drops out, you move up by yourself. Check back here, or watch for a message from the organizer."}</p>
      ${m.status === "in" && !free && !m.paid ? `<div class="banner"><b>${esc(page.price)}</b> to the organizer${page.pay ? "" : ". Ask them how to pay"}</div>${page.pay ? `<a class="btn" href="${esc(page.pay)}" target="_blank" rel="noopener noreferrer">Pay ${esc(page.price)} on ${/venmo/i.test(page.pay) ? "Venmo" : /cash\.app/i.test(page.pay) ? "Cash App" : /paypal/i.test(page.pay) ? "PayPal" : "Stripe"}</a><p class="small muted" style="margin:8px 0 0">This goes straight to the organizer, not PB1. For a refund, ask them.</p>` : ""}` : m.paid ? `<p class="ok" style="margin:6px 0 0"><b>Paid ✓</b></p>` : ""}
      ${page.made && m.status === "in" ? chk : ""}<div class="links small" style="margin-top:12px">${m.status === "in" ? `<a href="#" data-cal="1">Add to calendar</a>` : ""}${page.made ? "" : `<a href="#" data-out="${esc(m.id)}">${m.status === "in" ? "I can't make it" : "Leave the waitlist"}</a>`}</div></div>`).join("")}
    ${!me.length && !page.open ? `<div class="card"><h2 class="disp">${page.made ? "It's game day" : "Sign-ups are closed"}</h2><p class="muted" style="margin:0">${page.made ? "The list is set. If you're on it, check in here." : "Ask the organizer if there's still room."}</p>${page.made ? chk : ""}</div>` : ""}
    ${form ? `<form class="card" id="f" novalidate><h2 class="disp">${left ? (team() ? "Save your team's spot" : "Save your spot") : "Join the waitlist"}</h2>
      ${!free ? `<p class="muted" style="margin:0">${esc(page.price)}, paid to the organizer.</p>` : ""}
      <label for="nm">Your name</label><input id="nm" maxlength="40" autocomplete="name" placeholder="First and last">
      ${page.dupr ? `<label for="d1">Your DUPR ID</label><input id="d1" maxlength="6" autocapitalize="characters" autocomplete="off" spellcheck="false" placeholder="AB12CD" style="text-transform:uppercase">` : ""}
      ${team() ? `<label for="pt">Your partner's name</label><input id="pt" maxlength="40" autocomplete="off" placeholder="Leave empty if you need one">${page.dupr ? `<label for="d2">Your partner's DUPR ID</label><input id="d2" maxlength="6" autocapitalize="characters" autocomplete="off" spellcheck="false" placeholder="EF34GH" style="text-transform:uppercase">` : ""}` : ""}
      <label for="rc">Mobile or email</label><input id="rc" maxlength="80" autocomplete="tel" placeholder="So the organizer can reach you"><label for="nt">Note to the organizer</label><input id="nt" maxlength="200" autocomplete="off" placeholder="Optional">
      <p class="small muted" style="margin:10px 0 0">Everyone sees your first name and last initial. Only the organizer sees the rest, and it's erased about 30 days after the event. <a href="privacy.html">Privacy</a></p>
      <button class="btn" id="go">${left ? "I'm in" : "Join the waitlist"}</button><p id="er" class="warn" role="alert" style="margin:8px 0 0"></p></form>` : ""}
    <div class="card plain"><div class="row"><b>${n} of ${page.spots} ${what}s taken</b><span class="small muted">${left ? `${left} left` : page.waiting ? `${page.waiting} waiting` : "Full"}</span></div><div class="bar"><i style="width:${Math.min(100, 100 * n / page.spots)}%"></i></div>${n ? `<ul class="names">${page.going.map(x => `<li>${esc(x)}</li>`).join("")}</ul>` : `<p class="muted" style="margin:10px 0 0">You'd be the first one in.</p>`}</div>
    ${me.length && page.open && !adding ? `<button class="btn ghost" id="more">Sign up someone else</button>` : ""}`;
  Object.entries(old).forEach(([k, v]) => { if ($(k)) $(k).value = v; });
  if ($("more")) $("more").onclick = () => { adding = true; draw(true); $("nm").focus(); }; if ($("f")) $("f").onsubmit = send;
}
async function send(e) {
  e.preventDefault(); const v = k => $(k)?.value.trim() || "", say = t => { $("er").textContent = t; $("go").disabled = false; }; if (!v("nm")) return say("Put your name in."); if (page.dupr && (!/^[a-z0-9]{6}$/i.test(v("d1")) || (v("pt") && !/^[a-z0-9]{6}$/i.test(v("d2"))))) return say("A DUPR ID is 6 letters and numbers. It's on your DUPR profile.");
  $("go").disabled = true; const r = await rpc("pb1_join", { p_code: code, p: { name: v("nm"), partner: v("pt"), dupr: v("d1"), dupr2: v("d2"), reach: v("rc"), note: v("nt") } });
  if (!r?.id) return say({ name: "Use letters in the name, without symbols.", already: "That name is already on the list. Add your last name if it isn't you.", closed: "Sign-ups just closed.", busy: "Lots of people are signing up. Try again in a minute.", dupr: "Check the DUPR ID.", none: "This page is gone." }[r?.error] || "That didn't go through. Check your connection and try again.");
  mine.push({ id: r.id, key: r.key }); keep(); adding = false; $("f").remove(); await load(); window.scrollTo({ top: 0, behavior: "smooth" });
}
app.onclick = async e => {
  const out = e.target.closest("[data-out]"), cal = e.target.closest("[data-cal]"); if (out || cal) e.preventDefault();
  if (cal) { const z = t => new Date(t).toISOString().replace(/[-:]|\.\d+/g, ""), t = s => String(s || "").replace(/([\\;,])/g, "\\$1").replace(/\n/g, "\\n"), s = new Date(page.starts_at).getTime(), a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//PB1//EN", "BEGIN:VEVENT", `UID:${code}@playpb1.com`, `DTSTAMP:${z(Date.now())}`, `DTSTART:${z(s)}`, `DTEND:${z(s + 72e5)}`, `SUMMARY:${t(page.name)}`, `LOCATION:${t(page.location)}`, `URL:${location.origin}${location.pathname}?e=${code}`, "END:VEVENT", "END:VCALENDAR"].join("\r\n")], { type: "text/calendar" })); a.download = "event.ics"; a.click(); }
  if (out) { if (!out.dataset.sure) { out.dataset.sure = 1; out.textContent = "Tap again to give up your spot"; return; } const x = mine.find(m => m.id === out.dataset.out); if (await rpc("pb1_join_out", { p_id: x.id, p_key: x.key })) load(); else out.textContent = "That didn't work. Try again."; }
};
if (!code) box("This link is missing its code", "Ask the organizer to send it again."); else { load(); setInterval(() => { if (!document.hidden) load(); }, 20000); document.addEventListener("visibilitychange", () => { if (!document.hidden) load(); }); }
})();
