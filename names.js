// Turns whatever someone pastes (a spreadsheet, a numbered text, an export from another app) into clean names.
(() => {
"use strict";
const ID = /^(?=.*\d)(?=.*[A-Z])[A-Z0-9]{6}$/, HEAD = /^(#|no\.?|name|full name|player|players|player name|first|first name|last|last name|surname|email|e-mail|phone|mobile|cell|dupr|dupr id|rating|gender|status|partner|team)$/i;
const cap = s => s === s.toLowerCase() || (s === s.toUpperCase() && s.length > 3) ? s.toLowerCase().replace(/(^|[\s'-])(\p{L})/gu, (_, a, b) => a + b.toUpperCase()) : s;
// One person's name, without the numbers, marks, emails and ratings around it.
function tidy(s) {
  if (/^\s*(player|open|spot|guest|sub|team)\s+\d{1,3}\s*$/i.test(s)) return cap(String(s).trim());
  s = String(s).replace(/\S+@\S+\.\S+/g, " ").replace(/\([^)]*\)|\[[^\]]*\]/g, " ").replace(/\+?\d[\d\s().-]{6,}\d/g, " ").replace(/\b\d+(\.\d+)?\+?(?=\s|$)/g, " ")
    .replace(/[^\p{L}\p{M}\s.'’-]/gu, " ").replace(/\s+-+(\s+.*)?$/, "").replace(/^[\s.'’-]+|[\s'’-]+$/g, "").replace(/\s+/g, " ");
  return cap(s).slice(0, 40).trim();
}
function read(text) {
  let lines = String(text || "").replace(/\r/g, "").split("\n").map(l => l.replace(/^\s*(\d{1,3}\s*[).:-]+|[-*•·▪◦✓✔☑✅]+)\s*/u, "").trim()).filter(Boolean);
  if (lines.length === 1 && (lines[0].match(/[,;]/g) || []).length >= 2 && !/\d/.test(lines[0])) lines = lines[0].split(/[,;]/).map(s => s.trim()).filter(Boolean);
  const cells = l => (/\t/.test(l) ? l.split("\t") : l.split(/[,;|]/)).map(c => c.trim().replace(/^"|"$/g, "").trim());
  let head = null; const h = lines[0] ? cells(lines[0]) : [];
  if (h.length && h.filter(c => HEAD.test(c)).length >= Math.max(1, h.filter(Boolean).length / 2)) { head = h.map(c => c.toLowerCase()); lines.shift(); }
  const at = re => head ? head.findIndex(c => re.test(c)) : -1, F = at(/^first/), L = at(/^(last|surname)/), N = at(/^(full name|name|player|players|player name|team)$/), P = at(/^partner$/), seen = new Set(), out = [];
  for (const l of lines) {
    const c = cells(l), tab = /\t/.test(l); let name = "", partner = "";
    const dupr = c.flatMap(x => x.split(/[\s()#:]+/)).find(x => ID.test(x)) || "", strip = s => s.split(/\s+/).filter(x => !ID.test(x.replace(/[()#:]/g, ""))).join(" ");
    if (F >= 0 && L >= 0) name = `${c[F] || ""} ${c[L] || ""}`;
    else if (N >= 0) name = c[N] || "";
    else {
      const w = c.map(strip).filter(x => /\p{L}/u.test(x) && !/@/.test(x)), one = x => x && /^[\p{L}\p{M}'’.-]+$/u.test(x);
      // "Martinez, Ed" is last name first. Two columns from a spreadsheet are first, then last.
      name = c.length >= 2 && one(w[0]) && one(w[1]) && c[0] === w[0] && c[1] === w[1] && !/^(yes|no|paid|unpaid|in|out|m|f|male|female|maybe)$/i.test(w[1]) ? (tab ? `${w[0]} ${w[1]}` : `${w[1]} ${w[0]}`) : w[0] || "";
    }
    if (P >= 0) partner = tidy(c[P] || "");
    const two = strip(name).split(/\s*(?:&|\/|\s\+\s|\band\b)\s*/i).map(tidy).filter(Boolean);
    name = two[0] || ""; if (two[1]) partner = two[1];
    if (!name || HEAD.test(name) || seen.has(name.toLowerCase())) continue;
    seen.add(name.toLowerCase()); if (partner) seen.add(partner.toLowerCase());
    out.push({ name, partner, dupr: partner ? "" : dupr });
  }
  return out;
}
const text = list => list.map(p => p.partner ? `${p.name} & ${p.partner}` : p.name).join("\n");
window.PB1Names = { read, text, tidy, ID };
if (typeof module !== "undefined") module.exports = window.PB1Names;
})();
