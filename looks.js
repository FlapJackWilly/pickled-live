// The three looks from the app. Runs in the head, so a page never flashes the wrong one. Each person's pick stays in their browser.
(() => {
"use strict";
const KEY = "pb1.look", L = [["broadcast", "Prime Broadcast", "Like a TV sports network, dark with neon."], ["championship", "Championship Court", "White and court blue. Easy to read outside."], ["nextGen", "Next Gen", "Bold color, gradients and round, playful type."]], ok = v => L.some(l => l[0] === v);
const BAR = { broadcast: "#0b0b0e", championship: "#eef2f8", nextGen: "#140b33" }, root = document.documentElement, only = root.dataset.lookOn;     // the front page keeps its own colors and shows the look on its phone
let now = "broadcast"; try { const v = localStorage.getItem(KEY); if (ok(v)) now = v; } catch {} const asked = new URLSearchParams(location.search).get("look"); if (ok(asked)) now = asked;
const bar = document.querySelector('meta[name="theme-color"]'), bar0 = bar?.content;
function wear() {
  (only ? [...document.querySelectorAll(only)] : [root]).forEach(e => { e.dataset.look = now; }); if (!only && bar) bar.content = now === "broadcast" ? bar0 : BAR[now];
  if (now !== "broadcast" && !document.getElementById("lkf")) { const f = document.createElement("link"); f.id = "lkf"; f.rel = "stylesheet"; f.href = "https://fonts.googleapis.com/css2?family=Barlow+Semi+Condensed:wght@700;800&family=Barlow:wght@800&family=Nunito:wght@600;700;800;900&display=swap"; document.head.appendChild(f); }
  document.querySelectorAll(".lkc [data-lk]").forEach(b => { const on = b.dataset.lk === now; b.setAttribute("aria-checked", on); b.tabIndex = on ? 0 : -1; });
}
function set(v) { if (!ok(v)) return; now = v; try { localStorage.setItem(KEY, v); } catch {} wear(); dispatchEvent(new CustomEvent("pb1look", { detail: v })); }
const cards = () => `<div class="lkc" role="radiogroup" aria-label="Look">${L.map(l => `<button type="button" role="radio" data-lk="${l[0]}" aria-checked="${l[0] === now}" tabindex="${l[0] === now ? 0 : -1}"><span class="lkp ${l[0]}" aria-hidden="true">9 7</span><span><b>${l[1]}</b><small>${l[2]}</small></span></button>`).join("")}</div>`;
document.addEventListener("click", e => { const b = e.target.closest?.("[data-lk]"); if (b) set(b.dataset.lk); if (e.target.closest?.("[data-looks]")) open(); });
document.addEventListener("keydown", e => { const b = e.target.closest?.("[data-lk]"), d = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key]; if (!b || !d) return; e.preventDefault(); const n = (L.findIndex(l => l[0] === b.dataset.lk) + d + 3) % 3; set(L[n][0]); b.parentNode.children[n].focus(); });
function open() { let d = document.getElementById("looks"); if (!d) { d = document.createElement("dialog"); d.id = "looks"; d.setAttribute("aria-labelledby", "lkh"); d.innerHTML = `<h2 id="lkh">Pick a look</h2><p>The same three as the app. It's just for you, on this device.</p>${cards()}<button type="button">Done</button>`; document.body.appendChild(d); d.lastChild.onclick = () => d.close(); d.addEventListener("click", e => { if (e.target === d) d.close(); }); } d.showModal(); wear(); }
// Another tab, or the practice phone beside the organizer's page.
addEventListener("storage", e => { if (e.key === KEY && ok(e.newValue)) { now = e.newValue; wear(); dispatchEvent(new CustomEvent("pb1look", { detail: now })); } });
window.PB1Look = { get now() { return now; }, set, open, cards, wear };
if (asked && ok(asked)) set(asked); else wear();
const button = () => { if (only || window !== top || root.dataset.look0 === "no") return wear(); const b = document.createElement("button"); b.type = "button"; b.className = "lk-open"; b.dataset.looks = ""; b.innerHTML = "<i aria-hidden=\"true\"></i>Change the look"; (document.querySelector("main") || document.body).after(b); wear(); };
document.readyState === "loading" ? document.addEventListener("DOMContentLoaded", button) : button();
})();
