// Sign-up pages: people put themselves on the list before the event, with a waitlist. This is the organizer's side; join.html is the players'.
// It switches itself on once the database has update 11. run.html works without this file.
window.PB1Signup = ({ $, esc, uid, toast, ask, rpc, store, base, keep, setTabs, home, create, book, formats }) => {
let on = null, at = null, timer = 0;
const TEAM = f => f === "fixed" || f === "drop" || f === "bracket", link = id => `${base}join.html?e=${id.slice(0, 8).toLowerCase()}`;
const ready = async () => on ??= !!(await ask("pb1_join_page", { p_code: "00000000" }))?.none;
const local = d => { d = new Date(d); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 16); };
const when = d => new Date(d).toLocaleString([], { weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
const args = () => ({ p_event: at.id.toLowerCase(), p_pin: at.pin });
const WHY = { pin: "That PIN isn't right.", details: "Check the name, date and spots.", pay: "The pay link has to be from Venmo, Cash App, PayPal or Stripe.", account: "Sign in first.", many: "You have 30 sign-up pages open. Close an old one first." };
const go = () => { clearTimeout(timer); document.getElementById("tag").textContent = "Sign-ups"; setTabs(false); window.scrollTo(0, 0); };

function form(j) {
  go(); const d = new Date(Date.now() + 2 * 864e5); d.setHours(18, 0, 0, 0); let f = j?.format || "rotating";
  $("app").innerHTML = `<div class="card"><h2 class="disp">${j ? "Change the details" : "Take sign-ups"}</h2>
    <p class="muted" style="margin:0">${j ? "The page updates for everyone right away." : "Share one link. People add themselves, and when it's full they join a waitlist. They don't need an account."}</p>${j ? "" : `<p class="small" style="margin:6px 0 0"><a href="guide.html?c=8">Show me how it works</a></p>`}
    <label for="sn">Event name</label><input id="sn" maxlength="60" placeholder="Thursday Round Robin" value="${esc(j?.name || "")}">
    <div><label for="sd">Date & time</label><input id="sd" type="datetime-local" value="${local(j?.starts_at || d)}"></div><div><label for="sl">Where</label><input id="sl" maxlength="80" placeholder="Pecos Park" value="${esc(j?.location || "")}"></div>
    <label>Format</label><div class="seg" id="sf" style="flex-wrap:wrap">${Object.entries(formats).map(([k, x]) => `<button type="button" data-f="${k}" class="${k === f ? "on" : ""}" style="flex:1 1 30%">${x.label}</button>`).join("")}</div>
    <div class="grid2"><div><label for="ss" id="ssl"></label><input id="ss" type="text" inputmode="numeric" maxlength="3" value="${j?.spots || 16}"></div><div><label for="sh">Your name</label><input id="sh" maxlength="40" placeholder="Organizer" value="${esc(j?.host || store.get("pb1.run.name") || "")}"></div></div>
    <label for="sa">Anything they should know</label><textarea id="sa" maxlength="600" style="min-height:84px" placeholder="Levels 3.0 to 3.5. Bring water.">${esc(j?.about || "")}</textarea>
    <div class="grid2"><div><label for="sp">Cost</label><input id="sp" maxlength="30" placeholder="Free, or $10" value="${esc(j?.price || "")}"></div><div><label for="sy">Your pay link</label><input id="sy" maxlength="180" inputmode="url" autocapitalize="none" placeholder="Venmo, Cash App…" value="${esc(j?.pay || "")}"></div></div>
    <p class="small muted" style="margin:6px 0 0">Money goes straight to you. PB1 doesn't touch it or take a cut. You tick off who's paid.</p>
    <label style="display:flex;gap:10px;align-items:center;text-transform:none;letter-spacing:0;font-size:16px;color:inherit;margin-top:14px"><input type="checkbox" id="sr" ${j?.dupr ? "checked" : ""} style="width:24px;height:24px;flex:none"> Everyone needs a DUPR ID</label>
    ${j ? "" : `<label for="sk">Organizer PIN (4–8 digits)</label><input id="sk" type="password" inputmode="numeric" maxlength="8" placeholder="Only organizers use this">`}
    <button class="btn" id="sgo">${j ? "Save" : "Make the sign-up page"}</button><p class="small" id="se" role="alert" style="margin:8px 0 0"></p><p class="small" style="text-align:center"><a href="#" id="sx">Cancel</a></p></div>`;
  const lab = () => { $("ssl").textContent = TEAM(f) ? "Teams" : "Spots"; }; lab();
  $("sf").onclick = e => { const b = e.target.closest("button"); if (!b) return; f = b.dataset.f; [...$("sf").children].forEach(x => x.classList.toggle("on", x === b)); lab(); };
  $("sx").onclick = e => { e.preventDefault(); j ? screen() : home(); };
  $("sgo").onclick = async () => {
    const say = t => { $("se").innerHTML = `<span class="warn">${esc(t)}</span>`; $("sgo").disabled = false; }, pin = j ? at.pin : $("sk").value.trim();
    if (!$("sn").value.trim()) return say("Give it a name."); if (!$("sd").value) return say("Pick a date and time."); if (!(+$("ss").value >= 2 && +$("ss").value <= 200)) return say("Spots can be 2 to 200."); if (!/^\d{4,8}$/.test(pin)) return say("Pick a PIN of 4 to 8 digits.");
    let pay = $("sy").value.trim(); if (pay && !/^https:/i.test(pay)) pay = "https://" + pay.replace(/^http:\/\//i, "");
    $("sgo").disabled = true; if (!j) at = { id: uid(), pin };
    if (!j && !(await rpc("pb1_claim", args()))) return say("Couldn't make it. Check your connection.");
    const p = { name: $("sn").value.trim(), starts_at: new Date($("sd").value).toISOString(), location: $("sl").value.trim(), format: f, spots: +$("ss").value, host: $("sh").value.trim(), about: $("sa").value.trim(), price: $("sp").value.trim(), pay, dupr: $("sr").checked };
    const A = window.PB1Account, r = A?.on ? await A.rpc("pb1_join_set", { ...args(), p }) : await ask("pb1_join_set", { ...args(), p });
    if (r !== "ok") return say(WHY[r] || "Couldn't save. Check your connection."); store.set("pb1.run.name", p.host); keep(at.id, at.pin, p.name); toast(j ? "Saved" : "Your page is ready"); screen();
  };
}

const reach = (p, j, text) => { const v = p.reach.trim(); if (/^\S+@\S+\.\S+$/.test(v)) return `mailto:${encodeURIComponent(v).replace("%40", "@")}?subject=${encodeURIComponent(j.name)}&body=${encodeURIComponent(text)}`; const n = v.replace(/[^\d+]/g, ""); return n.replace(/\D/g, "").length >= 7 ? `sms:${n}${/iP(hone|ad|od)|Mac/.test(navigator.userAgent) ? "&" : "?"}body=${encodeURIComponent(text)}` : ""; };
async function screen(fresh) {
  if (!fresh) go(); const j = await ask("pb1_join_list", args()); if (!at) return;
  if (fresh && !$("sgn")) return; if (!j) { if (!fresh) $("app").innerHTML = `<div class="card"><p>Couldn't open these sign-ups. Check your connection.</p><a class="btn ghost" href="run.html">Back</a></div>`; else later(); return; }
  if (fresh && (document.querySelector("dialog[open]") || $("sgn").dataset.v === JSON.stringify(j))) return later();
  const ins = j.people.filter(p => p.status === "in"), wait = j.people.filter(p => p.status === "wait"), team = TEAM(j.format), url = link(at.id), solo = team ? ins.filter(p => !p.partner).length : 0, paid = ins.filter(p => p.paid).length, costs = !!j.price && !/^\s*(free|\$?0+(\.0+)?)\s*$/i.test(j.price);
  let qr = ""; try { const q = qrcode(0, "M"); q.addData(url); q.make(); qr = q.createSvgTag({ cellSize: 6, margin: 2, scalable: true }); } catch {}
  const line = (p, i) => { const t = p.status === "in" ? `You're in for ${j.name}, ${when(j.starts_at)}${j.location ? ` at ${j.location}` : ""}. Details: ${url}` : `You're number ${i + 1} on the waitlist for ${j.name}. ${url}`, r = reach(p, j, t);
    return `<div style="padding:10px 0;border-bottom:1px solid var(--line,#24242e)"><div class="row"><div style="min-width:0"><b>${i + 1}. ${esc(p.name)}${p.partner ? ` & ${esc(p.partner)}` : ""}</b>${team && !p.partner ? ` <span class="warn small">Needs a partner</span>` : ""}${p.moved_at && p.status === "in" ? ` <span class="ok small">Moved up</span>` : ""}${p.note ? `<div class="small muted" style="overflow-wrap:anywhere">${esc(p.note)}</div>` : ""}</div>
      ${p.status === "wait" ? `<button class="btn ghost sm" data-do="in" data-id="${esc(p.id)}">Let in</button>` : costs ? `<button class="btn sm ${p.paid ? "" : "ghost"}" data-do="${p.paid ? "unpaid" : "paid"}" data-id="${esc(p.id)}" aria-pressed="${p.paid}">${p.paid ? "Paid ✓" : "Paid?"}</button>` : ""}</div>
      <div class="small" style="display:flex;gap:18px;margin-top:4px">${r ? `<a href="${esc(r)}" style="padding:6px 0">${r.startsWith("sms") ? "Text" : "Email"} ${esc(p.name.split(" ")[0])}</a>` : `<span class="muted" style="padding:6px 0;overflow-wrap:anywhere">${esc(p.reach || "No contact")}</span>`}<a href="#" data-do="out" data-id="${esc(p.id)}" style="padding:6px 0" class="muted">Take off</a></div></div>`; };
  $("app").innerHTML = `<div id="sgn"><h1 class="disp" style="font-size:30px;margin-top:4px">${esc(j.name)}</h1><div class="small muted">${esc(when(j.starts_at))}${j.location ? " · " + esc(j.location) : ""}</div>
    <div class="card"><div class="row"><div><span class="disp" style="font-size:44px">${ins.length}</span> <b>of ${j.spots} ${team ? "teams" : "spots"}</b></div><span class="pill ${j.open && !j.made ? "lime" : ""}">${j.made ? "Event made" : j.open ? "Open" : "Closed"}</span></div>
      <p class="small muted" style="margin:2px 0 0">${[wait.length ? `${wait.length} on the waitlist` : "", costs ? `${paid} paid` : "", solo ? `${solo} need${solo === 1 ? "s" : ""} a partner` : ""].filter(Boolean).join(" · ") || "New names show up here by themselves."}</p>
      ${j.made ? `<a class="btn" href="run.html?e=${at.id.slice(0, 8).toLowerCase()}">Open the event</a>` : `<button class="btn" id="smake" ${ins.length * (team ? 2 : 1) < 4 ? "disabled" : ""}>Make the event</button><p class="small muted" style="margin:8px 0 0">${ins.length * (team ? 2 : 1) < 4 ? `You need at least ${team ? "2 teams" : "4 players"}.` : `Puts everyone who's in on the new event page${solo ? ". Pair up the ones without a partner there" : ""}. Sign-ups close, and this link takes players to check-in.`}</p>`}</div>
    ${j.made ? "" : `<div class="card plain" style="text-align:center"><div class="cond">Share this link</div>${qr ? `<div class="qr">${qr}</div>` : ""}<p class="small muted" style="word-break:break-all;margin:4px 0 10px">${esc(url)}</p><div class="grid2"><button class="btn ghost sm" id="scopy">Copy link</button><button class="btn ghost sm" id="sshare">Share</button></div></div>`}
    <div class="card plain"><div class="cond">In</div>${ins.map(line).join("") || `<p class="muted" style="margin:6px 0 0">Nobody yet. Share the link to fill it up.</p>`}</div>
    ${wait.length ? `<div class="card plain"><div class="cond">Waitlist</div><p class="small muted" style="margin:2px 0 0">When someone drops out, the first person here moves up by itself. Let them know with Text or Email.</p>${wait.map(line).join("")}</div>` : ""}
    ${j.made ? "" : `<div class="grid2"><button class="btn ghost sm" id="sedit">Change details</button><button class="btn ghost sm" id="sopen">${j.open ? "Close sign-ups" : "Open sign-ups"}</button></div>`}
    <p class="small muted" style="text-align:center;margin-top:20px">Phone numbers and emails are only for you. They're erased about 30 days after the event.<br><a href="run.html" style="display:inline-block;padding:10px">All events</a></p></div>`;
  $("sgn").dataset.v = JSON.stringify(j);
  const copy = async () => { try { await navigator.clipboard.writeText(url); toast("Link copied"); } catch { prompt("Copy this link:", url); } };
  if ($("scopy")) { $("scopy").onclick = copy; $("sshare").onclick = () => navigator.share ? navigator.share({ url, title: `Sign up: ${j.name}` }).catch(() => {}) : copy(); }
  if ($("sedit")) $("sedit").onclick = () => form(j);
  if ($("sopen")) $("sopen").onclick = async () => { if (await rpc("pb1_join_flag", { ...args(), p_open: !j.open, p_made: null })) { toast(j.open ? "Sign-ups closed" : "Sign-ups are open"); screen(); } else toast("Couldn't change it. Check your connection."); };
  $("sgn").onclick = async e => { const b = e.target.closest("[data-do]"); if (!b) return; e.preventDefault(); if (b.dataset.do === "out" && !b.dataset.sure) { b.dataset.sure = 1; b.textContent = "Tap again to take off"; return; } if (await rpc("pb1_join_edit", { ...args(), p_id: b.dataset.id, p_what: b.dataset.do })) screen(); else toast("Couldn't change it. Check your connection."); };
  if ($("smake")) $("smake").onclick = () => {
    clearTimeout(timer); ins.forEach(p => { if (p.dupr) book?.setDupr?.(p.name, p.dupr); if (p.partner && p.dupr2) book?.setDupr?.(p.partner, p.dupr2); });
    create({ id: at.id, pin: at.pin, name: j.name, date: local(j.starts_at), loc: j.location, host: j.host, format: j.format, players: ins.map(p => p.partner ? `${p.name} & ${p.partner}` : p.name).join("\n"), back: () => screen(), after: () => rpc("pb1_join_flag", { ...args(), p_open: false, p_made: true }) });
  };
  later();
}
const later = () => { clearTimeout(timer); timer = setTimeout(() => { if ($("sgn")) document.hidden ? later() : screen(true); }, 12000); };
// An event link with no event behind it yet may be a sign-up page.
async function find(id, pin) {
  if (!(await ready())) return false; const page = await ask("pb1_join_page", { p_code: id.slice(0, 8) }); if (!page?.event || page.event.toUpperCase() !== id.toUpperCase()) return false;
  at = { id, pin }; if (pin && await rpc("pb1_check", args())) { keep(id, pin, page.name); await screen(); return true; }
  go(); $("app").innerHTML = `<div class="card"><h2 class="disp">Organizer PIN</h2><p class="muted">Enter the PIN for ${esc(page.name)}.</p><label for="spin">PIN</label><input id="spin" type="password" inputmode="numeric" maxlength="8"><button class="btn" id="sgo">Open sign-ups</button><p class="small" style="text-align:center"><a href="${esc(link(id))}">I'm a player</a></p></div>`;
  $("sgo").onclick = async () => { at.pin = $("spin").value.trim(); if (await rpc("pb1_check", args())) { keep(id, at.pin, page.name); screen(); } else toast("That PIN isn't right"); }; return true;
}
return { ready, form, find };
};
