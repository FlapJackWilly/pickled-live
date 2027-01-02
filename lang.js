// English, Spanish, or "español bien mexa" (Spanish with slang on top: mx.js over es.js). It starts with the browser's language, and anyone can switch in Settings or at the bottom of a page.
// Each person sees their own language, whoever runs the event. Names, chats, notes and event names stay as they were typed (translate="no").
(() => {
"use strict";
const KEY = "pb1.lang", root = document.documentElement, asked = new URLSearchParams(location.search).get("lang"), ok = v => v === "en" || v === "es" || v === "mx"; let saved = null;
try { if (ok(asked)) localStorage.setItem(KEY, asked); saved = localStorage.getItem(KEY); } catch {}
const now = ok(asked) ? asked : ok(saved) ? saved : /^es\b/i.test(navigator.language || "") ? "es" : "en";
const set = v => { if (!ok(v)) return; try { localStorage.setItem(KEY, v); } catch {} if (v === now) return; const u = new URL(location.href); u.searchParams.delete("lang"); history.replaceState(history.state, "", u); location.reload(); };
// Going to Spanish asks which one.
const which = () => { const d = document.createElement("dialog"); d.setAttribute("translate", "no"); d.lang = "es"; d.setAttribute("aria-label", "¿Cuál español?"); d.style.cssText = "width:min(420px,calc(100vw - 28px));border:0;border-radius:22px;padding:20px;background:#0d1548;color:#fff;font:500 17px/1.35 Barlow,system-ui,sans-serif";
  const o = (v, t, s, x) => `<button type="button" data-v="${v}" style="display:block;width:100%;margin:12px 0 0;padding:14px 16px;border:2px solid #4657b8;border-radius:16px;background:#16226b;color:#fff;text-align:left;font:inherit;cursor:pointer"><b style="display:block;font-size:21px">${t}</b><span style="display:block;color:#c9d0f2">${s}</span><i style="display:inline-block;margin-top:9px;padding:4px 11px;border-radius:9px;background:#d4f53d;color:#0b0d1c;font-style:normal;font-weight:700">${x}</i></button>`;
  d.innerHTML = `<b style="font-size:25px">¿Cuál español?</b>${o("es", "Español", "Claro y sencillo.", "Te toca. Cancha 2")}${o("mx", "Español bien mexa", "Como hablas con la banda.", "Vas tú, güey. Cancha 2")}<button type="button" data-v="" style="width:100%;min-height:46px;margin-top:10px;border:0;background:none;color:#fff;font:700 17px Barlow,system-ui,sans-serif;cursor:pointer">Cancel</button>`;
  d.onclick = e => { const b = e.target.closest("[data-v]"); if (e.target === d || b) d.close(); if (b?.dataset.v) set(b.dataset.v); }; d.onclose = () => d.remove(); document.body.append(d); d.showModal(); };
window.PB1Lang = { now, set, which, t: s => s };
// The other language, at the bottom of every page next to the look.
addEventListener("DOMContentLoaded", () => { if (window !== top || root.dataset.look0 === "no") return; const had = document.querySelector("[data-lang]"), b = had || document.createElement("button"), pill = document.querySelector(".lk-open"); b.type = "button"; if (!had) b.className = "lk-open lk-lang"; b.setAttribute("translate", "no"); b.lang = now === "en" ? "es" : "en"; b.textContent = now === "en" ? "Español" : "English"; b.onclick = () => now === "en" ? which() : set("en"); if (had) return; if (pill) pill.after(b); else (document.querySelector("main") || document.body).after(b); });
if (now === "en") return;
root.lang = now === "mx" ? "es-MX" : "es"; document.write('<script src="es.js?v=4"><\/script>' + (now === "mx" ? '<script src="mx.js?v=4"><\/script>' : ""));

let D = null, low = null, up = null, pats = null; const memo = new Map(), done = new Set(), typed = new Set(), UP = /^[^a-z]*$/, LET = /[A-Za-z]/;
function ready() {
  if (D) return true; if (!window.PB1ES) return false; if (now === "mx" && !window.PB1MX && document.readyState === "loading") return false; D = new Map(Object.entries({ ...PB1ES, ...(window.PB1MX || {}) })); up = new Map(); low = new Map(); pats = [];
  for (const [k, v] of D) { if (!k.includes("{}")) { up.set(k.toUpperCase(), v); low.set(k[0].toLowerCase() + k.slice(1), v); continue; }
    const bits = k.split("{}"), lit = bits.join("").replace(/[^A-Za-z]/g, "").length, big = bits.reduce((a, b) => b.length > a.length ? b : a, ""); pats.push({ k, v, lit, big, BIG: big.toUpperCase(), re: null }); }
  pats.sort((a, b) => b.lit - a.lit); return true;
}
const ONCE = { semanas: "semana", juegos: "juego", jugadores: "jugador", eventos: "evento", rondas: "ronda", canchas: "cancha", puntos: "punto", equipos: "equipo", minutos: "minuto", segundos: "segundo", victorias: "victoria", notas: "nota", lugares: "lugar", fotos: "foto", compas: "compa", personas: "persona" }, ONE = new RegExp("(^|[^\\d.,–-])1 (" + Object.keys(ONCE).join("|") + ")(?![a-záéíóú])", "g");
const fill = (v, m, d) => { let n = 0; return v.replace(/\{(\d?)\}/g, (_, i, at, all) => { const g = m[i ? +i : ++n] ?? ""; if (g === "s") { const c = /\d/.test(i) || true ? all.slice(0, at).match(/([a-záéíóúñ])(?:\{\d?\})?$/i)?.[1] : ""; return /[rnld]/i.test(c || "") ? "es" : "s"; } return d > 3 ? g : piece(g, d + 1); }); };
function find(s, d) {
  let v = D.get(s); if (v != null) return v;
  const caps = UP.test(s) && /[A-Z]{2}/.test(s); if (caps) { v = up.get(s); if (v != null) return v.toUpperCase(); }
  v = low.get(s); if (v != null) return v[0].toLowerCase() + v.slice(1);
  const se = s.split(/(?<=[.!?…✓])\s+/); if (se.length > 1) { const out = []; let i = 0; for (; i < se.length;) { let j = se.length, t = null; for (; j > i; j--) { const x = se.slice(i, j).join(" "); t = D.get(x) ?? (x.endsWith(".") ? D.get(x.slice(0, -1)) : null); if (t != null) break; } if (t == null) break; out.push(/[.!?…✓]$/.test(t) ? t : t + "."); i = j; } if (i >= se.length) return out.join(" "); }
  if (/^[WL] \d+[–-]\d+/.test(s)) return (s[0] === "W" ? "G" : "P") + s.slice(1);
  if (/^(won|lost)(, (won|lost))*$/.test(s)) return s.replace(/won/g, "ganado").replace(/lost/g, "perdido");
  for (const p of pats) { if (!(caps ? s.includes(p.BIG) : s.includes(p.big))) continue;
    p.re ||= new RegExp("^" + p.k.split("{}").map(x => x.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("([\\s\\S]*?)") + "$", "i");
    const m = s.match(p.re); if (!m) continue; if (p.lit < 6 && m.slice(1).some(g => g.split(" ").length > 7)) continue; const r = fill(p.v, m, d); const q = r.replace(ONE, (_, a, w) => a + "1 " + ONCE[w]); return caps ? q.toUpperCase() : q; }
  return null;
}
// A piece of text: whole, then sentence by sentence. Spaces around it stay.
function piece(s, d = 0) {
  const c = s.trim(); if (c.length < 2 || !LET.test(c) || done.has(c)) return s; if (typed.has(c)) { if (window.PB1LangMiss && D.has(c)) PB1LangMiss.add("TYPED " + c); return s; } const key = d + "|" + c; let r = memo.get(key);
  if (r === undefined) { const flat = c.replace(/\s+/g, " "); r = find(c, d) ?? (flat !== c ? find(flat, d) : null); if (r == null) { const parts = c.split(/(?<=[.!?…✓])\s+|\s+(?=· )/); if (parts.length > 1) { const t = parts.map(x => find(x, d)); if (t.some(x => x != null)) r = parts.map((x, i) => t[i] ?? x).join(" "); } } if (r == null) { const lead = c.match(/^[^\p{L}\d{¿¡("$#@]+/u)?.[0] || "", rest = c.slice(lead.length), bits = rest.split(" · "); if (lead || bits.length > 1) { const t = bits.map(x => piece(x, d)); if (t.join() !== bits.join()) r = lead + t.join(" · "); } }
  if (r == null && window.PB1LangMiss && (d ? /^[a-z]{2}|[a-z]{2} [a-z]/.test(c) : /[a-z]{2}/i.test(c))) PB1LangMiss.add((d ? "PART " : "") + c); r ??= null; if (memo.size > 6000) { memo.clear(); done.clear(); } memo.set(key, r); if (r != null && !d && r.length > 3) done.add(r); }
  return r == null ? s : s.slice(0, s.length - s.trimStart().length) + r + s.slice(s.trimEnd().length);
}
const T = s => typeof s === "string" && ready() ? piece(s) : s; PB1Lang.t = T;

// What people typed stays as they typed it: names, notes and titles that came from storage are remembered and left alone.
const OWN = /^(name|names|who|by|title|text|note|notes|place|location|host|players|p1|p2|a|b|team|teamA|teamB|members|msg|body|label)$/i, APP = /^(Organizer|Co-host|(Week \d+ · )?(Round|Court|Team) \d+|Third place|Bye|BYE|(Semi|Quarter)?finals?( \d+)?|TBD)$|^(Winner|Loser) of /i, learn = (v, k, d) => { if (typeof v === "string") { if (k && !APP.test(v) && v.length > 1 && v.length < 400 && typed.size < 8000) typed.add(v.trim()); return; } if (!v || typeof v !== "object" || d > 9) return; if (Array.isArray(v)) { for (const x of v) learn(x, k, d + 1); return; } for (const q in v) learn(v[q], OWN.test(q), d + 1); };
const parse = JSON.parse; JSON.parse = function (s, r) { const v = parse(s, r); try { learn(v, false, 0); } catch {} return v; };
const rj = Response.prototype.json; Response.prototype.json = function () { return rj.call(this).then(v => { try { learn(v, false, 0); } catch {} return v; }); };

// The page itself. Text and labels change as they're added, before they're drawn.
const ATT = ["aria-label", "placeholder", "title", "alt"], mine = new WeakMap(), SKIP = "script,style,textarea,[translate=no],[contenteditable]";
const text = n => { const s = n.data; if (!s || mine.get(n) === s || s.length > 1200 || !LET.test(s)) return; const p = n.parentElement; if (!p || p.closest(SKIP)) return; const r = T(s); if (r !== s) { mine.set(n, r); n.data = r; } };
const atts = e => { for (const a of ATT) { const s = e.getAttribute(a); if (!s || e.closest("[translate=no]")) continue; const r = T(s); if (r !== s && e.getAttribute(a) === s) { e.setAttribute(a, r); } } };
const walk = n => { if (n.nodeType === 3) return text(n); if (n.nodeType !== 1 || n.matches("script,style")) return; atts(n); const w = document.createTreeWalker(n, 5); let x; while (x = w.nextNode()) x.nodeType === 3 ? text(x) : atts(x); };
const obs = new MutationObserver(l => { for (const m of l) { if (m.type === "characterData") text(m.target); else if (m.type === "attributes") atts(m.target); else m.addedNodes.forEach(walk); } });
obs.observe(root, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATT });
addEventListener("DOMContentLoaded", () => walk(root));

// The big screen is drawn, not written, so its words go through here. So do dates, pop-ups and what gets shared.
for (const C of [window.CanvasRenderingContext2D, window.OffscreenCanvasRenderingContext2D]) if (C) for (const f of ["fillText", "strokeText", "measureText"]) { const was = C.prototype[f]; C.prototype[f] = function (s, ...a) { return was.call(this, T(s), ...a); }; }
const LOC = "es-MX", none = l => l == null || Array.isArray(l) && !l.length; for (const f of ["toLocaleDateString", "toLocaleTimeString", "toLocaleString"]) { const was = Date.prototype[f]; Date.prototype[f] = function (l, o) { return was.call(this, none(l) ? LOC : l, o); }; }
for (const f of ["alert", "confirm", "prompt"]) { const was = window[f]; window[f] = (s, ...a) => was.call(window, T(s), ...a); }
if (navigator.share) { const was = navigator.share.bind(navigator); try { navigator.share = o => was({ ...o, ...(o?.text ? { text: o.text.split("\n").map(T).join("\n") } : {}), ...(o?.title ? { title: T(o.title) } : {}) }); } catch {} }
})();
