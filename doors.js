// Settings, as doors: one short list, and each row opens its own page. On a computer the page opens beside the list.
// Also the drop-down used in Settings: tap a row and every choice shows, with the current one checked.
(() => {
"use strict";
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c])), WIDE = matchMedia("(min-width:1000px) and (min-height:521px)");
const I = { plan: '<path d="M4 7h16v11H4zM4 11h16M8 15h4"/>', code: '<path d="M3 8h18v3a2 2 0 000 4v3H3v-3a2 2 0 000-4zM14 8v10"/>', look: '<path d="M12 3a9 9 0 100 18c2 0 2-2 1-3s0-3 2-3h2a4 4 0 004-4c0-4-4-8-9-8z"/><path d="M7.5 11h.01M10 7.5h.01M14.5 7.5h.01"/>', score: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M12 5v14M7 10v4M17 10v4"/>', help: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9.500a2.500 2.500 0 114 2c-1 .8-1.500 1.300-1.500 2.500M12 17.500h.01"/>', me: '<circle cx="12" cy="8" r="4"/><path d="M4 21c0-5 4-7 8-7s8 2 8 7"/>', events: '<path d="M5 3h14v18H5zM5 9h14M5 15h14M12 3v6M12 15v6"/>' };
const drops = {};

// One setting with choices. o: { label, note, options:[[value, title, detail]], get, set, after }
function drop(id, o) { drops[id] = o; const v = String(o.get()), x = o.options.find(a => String(a[0]) === v) || o.options[0]; return `<div class="dr" data-dr="${id}"><button type="button" class="drb" aria-haspopup="listbox" aria-expanded="false"><span>${esc(o.label)}${o.note ? `<small>${esc(o.note)}</small>` : ""}</span><b>${esc(x[1])}</b><i aria-hidden="true"></i></button><div class="drl" role="listbox" aria-label="${esc(o.label)}" hidden>${o.options.map(a => `<button type="button" role="option" aria-selected="${a === x}" data-v="${esc(a[0])}"><span>${esc(a[1])}${a[2] ? `<small>${esc(a[2])}</small>` : ""}</span></button>`).join("")}</div></div>`; }
// One on/off switch. o: { label, note, get, set }
function flip(id, o) { drops[id] = o; return `<button type="button" class="drb fl" role="switch" aria-checked="${!!o.get()}" data-fl="${id}"><span>${esc(o.label)}${o.note ? `<small>${esc(o.note)}</small>` : ""}</span><em aria-hidden="true"></em></button>`; }
const link = (href, t, note) => `<a class="drb ln" href="${href}"><span>${esc(t)}${note ? `<small>${esc(note)}</small>` : ""}</span><i aria-hidden="true"></i></a>`;

const shut = (focus) => document.querySelectorAll(".dr.op").forEach(d => { d.classList.remove("op", "up"); d.querySelector(".drl").hidden = true; const b = d.querySelector(".drb"); b.setAttribute("aria-expanded", "false"); if (focus) b.focus(); });
function open(d) { shut(); const l = d.querySelector(".drl"), b = d.querySelector(".drb"); d.classList.add("op"); l.hidden = false; b.setAttribute("aria-expanded", "true"); const r = b.getBoundingClientRect(), h = l.offsetHeight, foot = document.querySelector(".dock") && innerWidth < 900 ? 90 : 10; if (r.bottom + h > innerHeight - foot && r.top - h > 10) d.classList.add("up"); else if (r.bottom + h > innerHeight - foot) l.scrollIntoView({ block: "nearest" }); l.querySelector("[aria-selected=true]")?.focus({ preventScroll: true }); }
document.addEventListener("click", e => {
  const o = e.target.closest?.(".drl [data-v]"), d = e.target.closest?.(".dr"), f = e.target.closest?.("[data-fl]");
  if (o) { const x = drops[d.dataset.dr], a = x.options.find(a => String(a[0]) === o.dataset.v); d.querySelectorAll("[data-v]").forEach(q => q.setAttribute("aria-selected", q === o)); d.querySelector(".drb b").textContent = a[1]; shut(true); x.set(a[0]); lines(); return; }
  if (d && e.target.closest(".drb")) return d.classList.contains("op") ? shut() : open(d);
  shut(); if (f) { const x = drops[f.dataset.fl], v = !x.get(); x.set(v); f.setAttribute("aria-checked", v); lines(); }
});
document.addEventListener("keydown", e => { const d = document.querySelector(".dr.op"); if (!d) return; if (e.key === "Escape") { e.preventDefault(); return shut(true); } if (e.key === "Tab") return shut(); const s = { ArrowDown: 1, ArrowUp: -1 }[e.key]; if (!s) return; e.preventDefault(); const l = [...d.querySelectorAll("[data-v]")], i = l.indexOf(document.activeElement); l[(i + s + l.length) % l.length].focus(); });

// The list and its pages. rooms: [{ id, title, line, html }] or [{ id, title, line, href }]. Every page is in the document from the start, so what's in it works as usual.
let box = null, now = null, rooms = [];
const lines = () => rooms.forEach(r => { const e = box?.querySelector(`[data-door="${r.id}"] small`); if (e && typeof r.line === "function") e.textContent = r.line(); });
const html = list => { rooms = list; const say = r => typeof r.line === "function" ? r.line() : r.line || ""; return `<div class="dw"><nav class="doors card" aria-label="Settings">${list.map(r => `<${r.href ? `a href="${r.href}"` : `button type="button"`} class="door" data-door="${r.id}"><i class="dic" aria-hidden="true"><svg viewBox="0 0 24 24">${I[r.icon || r.id] || I.help}</svg></i><span><b>${esc(r.title)}</b><small>${esc(say(r))}</small></span></${r.href ? "a" : "button"}>`).join("")}</nav><div class="rooms">${list.filter(r => !r.href).map(r => `<section class="rm" data-room="${r.id}" aria-label="${esc(r.title)}" hidden><button type="button" class="bk">Back to Settings</button><h1 class="disp">${esc(r.title)}</h1>${r.html}</section>`).join("")}</div></div>`; };
function show(id, quiet) { now = id; if (!box) return; box.classList.toggle("in", !!id); box.querySelectorAll("[data-room]").forEach(s => s.hidden = s.dataset.room !== id); box.querySelectorAll("[data-door]").forEach(b => b.dataset.door === id ? b.setAttribute("aria-current", "true") : b.removeAttribute("aria-current")); document.body.classList.toggle("room", !!id && !WIDE.matches); if (!quiet && id) { scrollTo(0, 0); box.querySelector(`[data-room="${id}"] ${WIDE.matches ? "h1" : ".bk"}`)?.focus?.({ preventScroll: true }); } }
function go(id) { if (now === id) return; if (!WIDE.matches && id && !now) history.pushState({ door: id }, ""); show(id); }
const back = () => { const was = now; if (history.state?.door) history.back(); else show(null); setTimeout(() => box?.querySelector(`[data-door="${was}"]`)?.focus({ preventScroll: true }), 60); };
function mount(el, first) { box = el.querySelector(".dw"); now = null; if (!box) return; box.onclick = e => { const d = e.target.closest("[data-door]"); if (d && d.tagName === "BUTTON") go(d.dataset.door); if (e.target.closest(".bk")) back(); }; if (first) show(first, true); else if (WIDE.matches) show(rooms.find(r => !r.href)?.id, true); else show(null, true); }
addEventListener("popstate", () => { if (box && !WIDE.matches) show(null); });
WIDE.addEventListener("change", () => { if (box?.isConnected) show(WIDE.matches ? now || rooms.find(r => !r.href)?.id : null, true); });
window.PB1Doors = { html, mount, go, drop, flip, link, lines };
})();
