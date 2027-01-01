// House lights: the arena is switched on. Slow light over the court, panels that catch it, and a wide layout on a computer.
//
// Nothing here is needed to use a page. It adds light behind what's there and never touches names, scores or buttons' work.
// It rests on a slow device, and stays still for anyone who asked for less motion.
(() => {
"use strict";
const root = document.documentElement, page = (location.pathname.split("/").pop() || "index").replace(".html", "") || "index", calm = matchMedia("(prefers-reduced-motion:reduce)"), mouse = matchMedia("(hover:hover) and (pointer:fine)"), WIDE = matchMedia("(min-width:1000px) and (min-height:521px) and (min-aspect-ratio:11/10)");
root.dataset.p = page;
const look = () => root.classList.toggle("lux", !/championship|nextGen/.test(root.dataset.look || "") || page === "index"); look(); addEventListener("pb1look", look);
const weak = (navigator.hardwareConcurrency || 8) < 4 || navigator.connection?.saveData; if (weak) root.classList.add("still");
addEventListener("DOMContentLoaded", () => {
  const b = document.body, n = document.createElement("div"); n.id = "lux"; n.setAttribute("aria-hidden", "true"); n.innerHTML = "<i></i><i></i><i></i><i></i><i></i><i></i>";
  const home = page === "index" && document.querySelector("#me picture"); home ? home.after(n) : b.prepend(n);
  // If the device can't keep the lights moving smoothly, they hold still.
  if (!weak && !calm.matches) setTimeout(() => { let k = 0, t0 = 0, slow = 0, was = 0; const f = t => { if (document.hidden) return; if (!k) t0 = t; else if (t - was > 34) slow++; was = t; if (++k < 70) return requestAnimationFrame(f); if (slow > 24 || (t - t0) / k > 30) root.classList.add("still"); }; requestAnimationFrame(f); }, 2200);

  // The panel under the mouse catches the light.
  let lit = null, px = 0, py = 0, due = 0; const P = ".card,.panel,.court,.room,.evc,.lcard > span,.card1,.tiles a,#line,#l details,.rms.show span,.wk";
  const shine = () => { due = 0; if (lit?.isConnected) { const r = lit.getBoundingClientRect(); lit.style.setProperty("--mx", `${px - r.left}px`); lit.style.setProperty("--my", `${py - r.top}px`); } if (page === "index" && WIDE.matches && !calm.matches) { root.style.setProperty("--sx", (px / innerWidth * 2 - 1).toFixed(3)); root.style.setProperty("--sy", (py / innerHeight * 2 - 1).toFixed(3)); } };
  if (mouse.matches) addEventListener("pointermove", e => { if (e.pointerType !== "mouse" || !root.classList.contains("lux")) return; px = e.clientX; py = e.clientY; const p = e.target.closest?.(P) || null; if (p !== lit) { if (lit) { lit.style.removeProperty("--mx"); lit.style.removeProperty("--my"); } lit = p; if (page === "watch") who(p); } if (!due) due = requestAnimationFrame(shine); }, { passive: true });

  // Watching: point at a court and its players light up in the standings, and a new score glows as it lands.
  const names = c => c ? [...c.querySelectorAll(".side > span")].flatMap(s => s.textContent.split(" & ")).map(s => s.trim()).filter(Boolean) : [];
  const who = c => { const on = c?.matches(".court") ? names(c) : []; document.querySelectorAll(".grid table tr").forEach(r => r.classList.toggle("lit", !!on.length && on.some(x => (r.cells[1]?.textContent || "").trim().startsWith(x)))); };
  if (page === "watch") { const was = {}; new MutationObserver(() => { const seen = document.querySelectorAll(".court .side"); seen.forEach(s => { const k = s.querySelector("span")?.textContent, e = s.querySelector("b"), v = e?.textContent.trim(); if (!k || !e) return; if (was[k] != null && was[k] !== v && /\d/.test(v)) e.classList.add("bloom"); was[k] = v; }); }).observe(document.getElementById("app") || b, { childList: true, subtree: true }); }

  // Keeping score on a computer: left arrow is your side, right arrow is theirs, Z takes one back.
  let last = "";
  if (page === "play" || page === "quick") addEventListener("keydown", e => {
    if (e.metaKey || e.ctrlKey || e.altKey || e.repeat || document.querySelector("dialog[open],.sheet,#pbstage:not([hidden]):not(.under)") || /INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName || "")) return;
    const k = { ArrowLeft: "L", ArrowRight: "R", z: "Z", Z: "Z" }[e.key]; if (!k || !WIDE.matches) return; let el;
    if (document.querySelector(".sc")) { if (k !== "Z") last = k === "L" ? "mine" : "theirs"; el = k === "Z" ? last && document.querySelector(`.sc [data-m="${last}"]`) : document.querySelector(`.sc .plus[data-t="${last}"]`); if (k === "Z") last = ""; }
    else el = document.querySelector(k === "Z" ? "#un:not(:disabled)" : `.bd button.half.${k === "L" ? "a" : "b"}`);
    if (el) { e.preventDefault(); el.click(); }
  });
});
})();
