// Change an event in plain words, like the assistant in the PB1 app:
//   "Keep Maria and Ben as partners." "Sam has to leave after round 5." "12 minute games."
//
// It reads the sentence right here in the browser. Nothing is sent to an AI service. It shows what it understood
// before anything changes, games already played never change, and there's an Undo.
(() => {
"use strict";
const END = 999, lc = s => String(s).toLowerCase(), uniq = l => [...new Set(l)], list = l => l.length < 3 ? l.join(" and ") : l.slice(0, -1).join(", ") + " and " + l[l.length - 1];
const NUM = { one:1, two:2, three:3, four:4, five:5, six:6, seven:7, eight:8, nine:9, ten:10, eleven:11, twelve:12, fifteen:15, twenty:20 };
const KINDS = {
  apart:["Never share a court", 2], together:["Always partners", 2], notPartners:["Never partners", 2], notOpponents:["Never play against each other", 2],
  sameCourt:["Always on the same court", 2], court:["Stay on one court", 1], sitOut:["Sit out", 1],
};
const OPPOSITE = { together:["notPartners", "together"], notPartners:["together", "notPartners"], apart:["sameCourt", "apart", "together"], sameCourt:["apart", "sameCourt"], court:["court"], notOpponents:["notOpponents"], sitOut:[] };
const done = m => m.sa != null && m.sb != null, games = r => r.matches.filter(m => !m.bye && !m.skipped && (m.b || []).length);
const roundNo = r => +(String(r.title).match(/(\d+)\s*$/) || [])[1] || 1, played = r => games(r).some(done);
const every = r => !r.from && !r.to, applies = (r, n) => every(r) || (n >= (r.from || 1) && n <= (r.to || END));

function span(r) {
  if (every(r)) return "";
  const a = r.from || 1, b = r.to || END;
  return b >= END ? ` from round ${a} on` : a === b ? ` in round ${a}` : ` in rounds ${a} to ${b}`;
}
function say(r, name) {
  const n = list(r.players.map(name)), one = r.players.length === 1, e = every(r);
  return { apart:`${n} never share a court`, together:e ? `${n} always partner up` : `${n} partner up`, notPartners:`${n} are never partners`, notOpponents:`${n} never play against each other`,
    sameCourt:`${n} play on the same court`, court:`${n} ${one ? "plays" : "play"} on court ${r.court}`, sitOut:`${n} ${one ? "sits" : "sit"} out` }[r.kind] + (r.kind === "sitOut" && e ? " every round" : span(r));
}

// ── Reading the sentence ──────────────────────────────────────────────────────
function near(a, b) {
  if (!a || !b) return 0; let prev = [...Array(b.length + 1).keys()];
  for (let i = 1; i <= a.length; i++) { const cur = [i]; for (let j = 1; j <= b.length; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); prev = cur; }
  return 1 - prev[b.length] / Math.max(a.length, b.length);
}
// Words that are never a misspelled name, and first names that are also everyday words.
const PLAIN = new Set("a about add added after again against all always an and another any apart are arent around arrive arrives as at away back be been before both but by call can cant change clock come comes coming court courts different do doesnt dont down during each early either end ends event every everyone extra first for from game games get gets give go goes going gone got has have he her here hers him his home hour hurt i if in injured into is isnt it its join joining joins just keep keeps last late later leave leaves leaving left less let lets make makes match matches may me min mins minute minutes more must my name need needs never new next no not now of off on once one only opponent opponents opposite or other others our out over pair paired pairs partner partners partnered per place play player players playing plays please put remove rename replace replaced rest round rounds same score separate she should shouldnt side sit sits sitting so some split spot start starting starts stay stays stop sub subbing substitute swap switch take takes team teams than that the their them then there they this those through thru till time timed timer to together until untimed up use wait want wants we when will win wins with without wont work would you your".split(" "));

function findNames(text, people) {
  const out = [], unsure = []; let rest = ` ${text} `;
  const hit = (id, i) => { const o = out.find(x => x.id === id); if (o) { o.i = Math.min(o.i, i); o.all.push(i); } else out.push({ id, i, all:[i] }); };
  const wipe = (i, n) => rest = rest.slice(0, i) + "\u0001".repeat(n) + rest.slice(i + n);
  [...people].sort((a, b) => b.name.length - a.name.length).forEach(p => { const re = new RegExp(`(?<![\\p{L}])${p.name.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/\s+/g, "\\s+")}(?:'s|’s)?(?![\\p{L}])`, "giu"); let m; while ((m = re.exec(rest))) { hit(p.id, m.index); wipe(m.index, m[0].length); re.lastIndex = m.index + 1; } });
  const firsts = {}; people.forEach(p => { const f = lc(p.name.trim().split(/\s+/)[0]); (firsts[f] = firsts[f] || []).push(p); });
  const words = [...rest.matchAll(/[\p{L}][\p{L}'’.-]*/gu)].map(m => ({ w:m[0].replace(/['’]s$/i, "").replace(/[.'’-]+$/, ""), i:m.index }));
  for (let k = 0; k < words.length; k++) {
    const { w, i } = words[k], l = lc(w), cap = /^\p{Lu}/u.test(w), plain = PLAIN.has(l.replace(/['’]/g, "")), next = words[k + 1];
    if (l.length < 2 && !firsts[l]) continue;
    // "John S" or a full name with a typo
    if (next && !PLAIN.has(lc(next.w).replace(/['’]/g, ""))) {
      const two = `${l} ${lc(next.w)}`, init = (firsts[l] || []).filter(p => lc(p.name.trim().split(/\s+/).slice(-1)[0]).startsWith(lc(next.w)) && next.w.length <= 3);
      const best = init.length === 1 ? { p:init[0], s:1 } : people.map(p => ({ p, s:near(two, lc(p.name)) })).sort((a, b) => b.s - a.s)[0];
      if (best && best.s >= .78 && !plain) { hit(best.p.id, i); k++; continue; }
    }
    if (firsts[l] && (!plain || cap && (k > 0 || words.length === 1 || next && !firsts[lc(next.w)] && !/^(i|it|we|you|they|he|she|the|everyone|this|that|there)$/i.test(next.w)))) { if (firsts[l].length === 1) hit(firsts[l][0].id, i); else unsure.push({ said:w, who:firsts[l], i }); continue; }
    if (plain) continue;
    const last = people.filter(p => { const n = lc(p.name.trim()).split(/\s+/); return n.length > 1 && n[n.length - 1] === l; });
    if (last.length === 1) { hit(last[0].id, i); continue; }
    if (l.length >= 4) { const c = Object.keys(firsts).filter(f => f.length >= 3).map(f => ({ f, s:near(l, f) })).sort((a, b) => b.s - a.s); if (c[0]?.s >= .75 && (c[1]?.s || 0) < c[0].s && firsts[c[0].f].length === 1) { hit(firsts[c[0].f][0].id, i); continue; } }
    if (cap) unsure.push({ said:w, who:[], i });
  }
  return { ids:out.sort((a, b) => a.i - b.i), unsure };
}

const WHAT = [
  ["sitOut", /\b(leav(?:e|es|ing)|left|sits?(?:ting)?\s+out|sit\s+\w+\s+out|go(?:es|ing)?\s+home|went\s+home|is\s+out|are\s+out|be\s+out|hurt|injured|remove|can'?t\s+(?:make|play|stay)|(?:arriv|com|show)(?:e|es|ing)\s*(?:up\s+)?late|(?:is|are|be|running)\s+late|(?:won'?t|not)\s+be\s+here|(?:joins?|joining|arrives?|arriving|starts?|starting|gets?\s+here|comes?|coming|here)\s+(?:in|at|by|for|from|on|until|till)?\s*round)\b/i],
  ["apart", /\b(different\s+courts?|apart|separat\w*|split\s+up|off\s+the\s+same\s+court)\b|(?:\b(?:not|never|no)|n't)\b[^.]*\bsame\s+court\b/i],
  ["sameCourt", /\bsame\s+court\b/i],
  ["notOpponents", /(?:(?:\b(?:never|not|no)|n't)\b[^.]*\b(?:against|opponents?|versus|vs|play\s+each\s+other|face)|\bavoid\s+playing\s+(?:each\s+other|against))\b/i],
  ["partners", /\b(partner\w*|same\s+team|together|teammates?|pair(?:ed)?(?:\s+up)?|team\s+up|play(?:s|ing)?\s+with)\b/i],
  ["court", /\bcourt\s+\d{1,2}\b/i],
];
const whatOf = t => { const w = WHAT.find(([, re]) => re.test(t)); return w && { kind:w[0], at:t.search(w[1]) }; };
const num = (t, re) => { const m = t.match(re); return m ? +m[1] : 0; };

function when(t, next) {
  let m;
  if ((m = t.match(/rounds?\s+(\d{1,2})\s*(?:-|–|—|to|through|thru|and)\s*(?:round\s+)?(\d{1,2})/i))) return [Math.min(+m[1], +m[2]), Math.max(+m[1], +m[2])];
  if ((m = num(t, /first\s+(\d{1,2})\s+rounds?/i))) return [1, m];
  if ((m = num(t, /(?:until|till|til|up\s+to|through|thru)\s+(?:the\s+end\s+of\s+)?round\s+(\d{1,2})/i))) return [1, m];
  if ((m = num(t, /after\s+round\s+(\d{1,2})/i))) return [m + 1, END];
  if ((m = num(t, /(?:from|starting(?:\s+(?:in|with|at))?)\s+round\s+(\d{1,2})/i))) return [m, END];
  if ((m = num(t, /\bround\s+(\d{1,2})/i))) return [m, m];
  if (/\bnext\s+round\b/i.test(t)) return [next, next];
  if (/\b(from\s+now\s+on|the\s+rest)\b/i.test(t)) return [next, END];
  return null;
}
const cap = s => s.trim().split(/\s+/).map(w => w === lc(w) ? w.replace(/^\p{L}/u, c => c.toUpperCase()) : w).join(" ");
// "Mike Jones, Jo and Lee" → three names. Anything that doesn't look like a name is dropped.
const newNames = s => s.replace(/\b(?:a\s+)?(?:new\s+)?(?:players?|named|called|as\s+well|too|please|to\s+the\s+(?:event|list))\b/gi, " ").split(/,|\band\b|&/i).map(x => x.trim().replace(/[.!?]+$/, "")).filter(x => /^[\p{L}][\p{L}'’. -]{0,38}$/u.test(x) && x.split(/\s+/).length <= 3 && !x.split(/\s+/).every(w => PLAIN.has(lc(w)))).map(cap);

function read(text, s) {
  const c = { rules:[], add:[], subs:[], notes:[], unsure:[] }, open = s.rounds.filter(r => !played(r) && !r.playoff), next = open.length ? roundNo(open[0]) : roundNo(s.rounds[s.rounds.length - 1]) + 1;
  let t = ` ${text} `.replace(/[’‘]/g, "'").replace(/\b(should|do|does|ca|wo|is|are|did|would|could)nt\b/gi, "$1n't").replace(/\s+/g, " ").replace(new RegExp(`\\b(${Object.keys(NUM).join("|")})\\b(?=\\s+(?:more|courts?|rounds?|min|points?))`, "gi"), m => NUM[lc(m)]).replace(/\b(rounds?|court|to) (one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|fifteen)\b/gi, (_, a, b) => `${a} ${NUM[lc(b)]}`);
  const inRange = (n, a, b, what) => n >= a && n <= b ? n : (c.notes.push(`${what} can be ${a} to ${b}.`), null);

  // Settings
  let m = num(t, /(?:play|games?|go|up|first|score)\s*(?:are\s+|should\s+be\s+)?to\s+(\d{1,2})\b(?!\s*(?:courts?|rounds?|min))/i); if (m && !/rounds?\s+\d+\s+to/i.test(t)) { m = inRange(m, 5, 25, "Games"); if (m) c.target = m; }
  if ((m = num(t, /win\s+by\s+(\d)/i))) { m = inRange(m, 1, 2, "Win by"); if (m) c.winBy = m; }
  if (/\b(no|without\s+an?|remove\s+the|turn\s+off\s+the|stop\s+the)\s+(clock|timer|time\s+limit)|\buntimed\b|\bstop\s+timing\b|\b(?:clock|timer)\s+off\b/i.test(t)) c.timed = 0;
  else if ((m = num(t, /(\d{1,2})\s*-?\s*min(?:ute)?s?\b/i)) && !/add\s+\d+\s*min/i.test(t)) { m = inRange(m, 5, 40, "Timed games"); if (m) c.timed = m; }
  let mm = t.match(/\b(?:use\s+)?courts\s+((?:\d{1,2}[\s,&]*(?:and\s+)?)+)/i), nums = mm ? mm[1].match(/\d+/g).map(Number) : [];
  if (nums.length > 1) { c.courtNums = uniq(nums); c.courts = c.courtNums.length; }
  else if ((m = num(t, /\b(\d{1,2})\s+(?:more\s+|extra\s+)?courts?\b/i))) { m = inRange(/\d+\s+(more|extra)\s+court/i.test(t) ? s.courts + m : m, 1, 12, "Courts"); if (m) c.courts = m; }
  else if (/\b(lost|lose|losing)\s+(a|one|1)\s+court/i.test(t)) c.courts = Math.max(1, s.courts - 1);
  else if (/\b(got|have|add|get|found)\s+(another|an\s+extra|one\s+more|1\s+more)\s+court/i.test(t)) c.courts = s.courts + 1;
  if ((m = num(t, /add\s+(\d{1,2})\s+(?:more\s+|extra\s+)?rounds?/i) || num(t, /(\d{1,2})\s+(?:more|extra)\s+rounds?/i) || (/\b(add\s+(?:a|another|an\s+extra)|one\s+more|another|1\s+more)\s+round\b/i.test(t) ? 1 : 0))) { m = inRange(m, 1, 15, "Rounds to add"); if (m) c.addRounds = m; }
  else if ((m = num(t, /(?:make\s+it|only|just|do|play|total\s+of|have)\s+(\d{1,2})\s+rounds?\b/i) || num(t, /(\d{1,2})\s+rounds?\s+(?:total|instead|in\s+all|only)/i))) { const now = s.rounds.length; if (m > now) c.addRounds = m - now; else if (m < now) c.dropTo = Math.max(m, s.rounds.length - open.length); else c.notes.push(`It already has ${now} rounds.`); }
  if ((mm = t.match(/(?:rename\s+(?:it|the\s+event)\s+(?:to\s+)?|call\s+(?:it|the\s+event)\s+|change\s+the\s+name\s+to\s+)["“]?([^"”.]+)/i))) { c.name = mm[1].trim().slice(0, 60); t = t.replace(mm[0], " "); }

  // Someone takes someone's spot
  for (const [re, a, b] of [[/(?:replace|swap(?:\s+out)?|switch(?:\s+out)?|sub(?:stitute)?(?:\s+out)?)\s+([^.;]+?)\s+(?:with|for|by)\s+([^.;,]+?)(?=[.;,]|\s+(?:from|after|starting)\b|\s*$)/i, 1, 2], [/([\p{L}'. -]+?)\s+(?:is|will\s+be|are)?\s*(?:subbing(?:\s+in)?|filling\s+in|taking\s+over|playing)\s+(?:for|instead\s+of)\s+([^.;,]+?)(?=[.;,]|\s+(?:from|after|starting)\b|\s*$)/iu, 2, 1], [/([\p{L}'. -]+?)\s+(?:takes?|is\s+taking)\s+([^.;,]+?)(?:'s|')?\s+(?:place|spot)/iu, 2, 1]]) {
    const x = t.match(re); if (!x) continue;
    const out = findNames(x[a], s.players).ids.map(z => z.id), inn = newNames(x[b]);
    if (out.length === 1 && inn.length === 1) { const here = s.players.find(p => lc(p.name) === lc(inn[0])) || (inn[0].includes(" ") ? null : s.players.find(p => lc(p.name.split(" ")[0]) === lc(inn[0]))); if (here) c.notes.push(`${here.name} is already playing, so they can't take someone's spot.`); else { const f = when(t.slice(x.index + x[0].length), next); c.subs.push({ out:out[0], name:inn[0], from:f && f[0] > next ? f[0] : 0 }); } t = t.replace(x[0], " . ").replace(/^(\s*\.\s*)(?:from|after|starting)[^.;,]*/i, "$1"); break; }
  }
  // Someone new
  for (const re of [/\badd\s+(?!(?:a|an|another|\d+|one)\s+(?:more\s+|extra\s+)?(?:round|court|minute))(?!\d)([^.;]+?)(?=[.;]|\s+(?:to|as|in|for|from)\b|\s*$)/i, /(?:^|[.;,]\s*)\s*([\p{L}' -]+?)\s+(?:just\s+)?(?:showed\s+up|joins?(?=\s*(?:us|them|in|too|now|the\b|[.;,]|$))|is\s+joining|are\s+joining|joined|wants?\s+to\s+(?:play|join))/iu]) {
    const x = t.match(re); if (!x) continue;
    const fresh = newNames(x[1]).filter(n => !s.players.some(p => lc(p.name) === lc(n) || (!n.includes(" ") && lc(p.name.split(" ")[0]) === lc(n))));
    if (fresh.length) { c.add.push(...fresh); t = t.replace(x[0], " . "); }
  }

  // Rules, one idea at a time
  const people = s.players, ideas = [];
  const cut = part => {
    const hits = WHAT.filter(([k, re]) => re.test(part)).length;
    if (hits) for (const j of part.matchAll(/,?\s+(?:and|but|then|also)\s+|,\s+|\s+while\s+/gi)) {
      const a = part.slice(0, j.index), b = part.slice(j.index + j[0].length);
      if (whatOf(a) && whatOf(b) && findNames(a, people).ids.length && findNames(b, people).ids.length) { cut(a); cut(b); return; }
    }
    ideas.push(part);
  };
  t.split(/[.;!?\n]+(?=\s|$)/).forEach(p => p.trim() && cut(p));
  let lastWho = [];
  for (const p of ideas) {
    const w = whatOf(p), f = findNames(p, people); let ids = f.ids.map(x => x.id);
    if (!ids.length && w && /\b(they|them|both)\b/i.test(p)) ids = lastWho;
    if (ids.length) lastWho = ids;
    if (!w) { if (!ids.length && /\p{L}{2}.*\p{L}{2}/u.test(p) && !/\d|clock|timer|time\b|court|round|untimed|timing/i.test(p)) c.notes.push(`Skipped "${p.trim()}". I couldn't turn that part into a change.`); if (ids.length) c.notes.push(`What should change for ${list(ids.map(i => people.find(x => x.id === i).name))}?`); continue; }
    if (w.kind === "court" && !ids.length) continue;
    f.unsure.forEach(u => c.unsure.push(u));
    if (!ids.length) { if (!f.unsure.length && w.kind !== "partners") c.notes.push("Say who, using their name."); continue; }
    const at = when(p, next), no = /\b(never|not|no|avoid|stop|separate)\b|n't\b/i.test(p); let r = { kind:w.kind, players:ids, court:0, from:at?.[0] || 0, to:at?.[1] || 0 };
    if (w.kind === "partners") r.kind = no ? "notPartners" : "together";
    if (w.kind === "sameCourt" && no) r.kind = "apart";
    if (w.kind === "court") { r.court = num(p, /court\s+(\d{1,2})/i); }
    if (w.kind === "sitOut") {
      const late = /\b(late|join\w*|arriv\w*|here|start\w*|com(?:e|es|ing))\b/i.test(p) && !/\b(leav\w*|left|out|remove)\b/i.test(p);
      if (late) { const n = num(p, /round\s+(\d{1,2})/i); r.from = 1; r.to = n ? n - 1 : next; if (n && n <= next) { c.notes.push(`Round ${n} is ${n < next ? "over" : "next"}, so ${list(ids.map(i => people.find(x => x.id === i).name))} can play from here on.`); continue; } }
      else if (/\b(leav\w*|left|home|remove|hurt|injured|can't|won't)\b/i.test(p)) { const m2 = p.match(/(?:after|until|till|through)\s+round\s+(\d{1,2})/i), m3 = p.match(/(?:before|in|at)\s+round\s+(\d{1,2})/i); r.from = m2 ? +m2[1] + 1 : m3 ? +m3[1] : next; r.to = END; }
      else if (!at) { r.from = next; r.to = /\bis\s+out|are\s+out|be\s+out\b/i.test(p) ? END : next; }
    }
    if (r.kind === "together" && ids.length > 2) { r.kind = "sameCourt"; c.notes.push(`Partners come in twos, so ${ids.length} people share a court instead.`); }
    if (ids.length < KINDS[r.kind][1]) { if (!f.unsure.length) c.notes.push(`${people.find(x => x.id === ids[0]).name} and who else?`); continue; }
    c.rules.push(r);
  }
  // Names that aren't in the event, once each.
  c.unsure = c.unsure.filter((u, i, l) => l.findIndex(x => x.said === u.said) === i);
  return c;
}
const isEmpty = c => !(c.rules.length || c.add.length || c.subs.length || c.target || c.winBy || c.timed != null || c.courts || c.addRounds || c.dropTo || c.name);

// ── Drawing the rounds that are left ──────────────────────────────────────────
// Tries lots of draws for each round and keeps the best: rules first, then fair sit-outs, then new partners and opponents.
async function draw(s, rules, pick, tell = () => {}) {
  const out = { problems:[], changed:0, rounds:0 }, teams = s.format === "fixed", idx = {}, ids = s.players.map(p => p.id); ids.forEach((id, i) => idx[id] = i);
  const n = ids.length, P = new Int16Array(n * n), O = new Int16Array(n * n), sat = new Int16Array(n), name = id => s.players.find(p => p.id === id)?.name || "Someone"; let lastSat = new Set();
  const all = teams ? [...rules, ...s.teams.filter(t => t.length === 2).map(t => ({ kind:"together", players:t }))] : rules;
  const note = r => { games(r).forEach(m => { [m.a, m.b].forEach(t => { if (t.length === 2) { const [x, y] = t.map(i => idx[i]); P[x * n + y]++; P[y * n + x]++; } }); m.a.forEach(x => m.b.forEach(y => { O[idx[x] * n + idx[y]]++; O[idx[y] * n + idx[x]]++; })); }); lastSat = new Set(); r.matches.filter(m => m.bye).forEach(m => m.a.forEach(i => { if (idx[i] != null) { sat[idx[i]]++; lastSat.add(idx[i]); } })); };
  const todo = s.rounds.filter(pick).length;
  for (const r of s.rounds) {
    if (!pick(r)) { note(r); continue; }
    out.rounds++; tell(out.rounds, todo, r.title); await new Promise(f => setTimeout(f, 0));
    const no = roundNo(r), live = all.filter(x => x.kind !== "sitOut" && applies(x, no)).map(x => ({ k:x.kind, ps:x.players.map(i => idx[i]).filter(i => i != null), court:x.court })).filter(x => x.ps.length);
    const away = new Set(rules.filter(x => x.kind === "sitOut" && applies(x, no)).flatMap(x => x.players).map(i => idx[i]));
    const here = (s.format === "league" ? uniq(r.matches.flatMap(m => [...m.a, ...(m.b || [])]).concat(s.players.filter(p => p.fresh).map(p => p.id))) : ids).filter(i => !rules.some(x => x.quiet && applies(x, no) && x.players.includes(i))).map(i => idx[i]);
    const can = here.filter(i => !away.has(i)), nums = courtNums(s), g = Math.min(s.courts, Math.floor(can.length / 4)), seats = g * 4;
    if (!g) { out.problems.push(`${r.title}: only ${can.length} player${can.length === 1 ? "" : "s"} left, and a game needs 4. It stays as it was.`); note(r); continue; }
    // Rules that name a court get that court if it's one of ours.
    const used = nums.slice(0, g); live.filter(x => x.k === "court" && nums.includes(x.court) && !used.includes(x.court)).forEach(x => { used[used.length - 1] = x.court; });
    const where = new Int16Array(n), count = live.map(x => x.ps.filter(i => !away.has(i)).length);
    const cost = (a, b, x, y, court) => {
      let c = 0; const four = [a, b, x, y];
      live.forEach((q, k) => {
        const on = four.filter(z => q.ps.includes(z)); if (!on.length) return; const A = (q.ps.includes(a) ? 1 : 0) + (q.ps.includes(b) ? 1 : 0), B = on.length - A;
        if (q.k === "apart") c += 1000 * (on.length - 1); else if (q.k === "sameCourt") { if (on.length < Math.min(4, count[k])) c += 1000; } else if (q.k === "court") { if (court !== q.court) c += 1000; }
        else if (q.k === "together") { if (count[k] > 1) { if (A === 1) c += 1000; if (B === 1) c += 1000; } } else if (q.k === "notPartners") { if (A > 1) c += 1000; if (B > 1) c += 1000; } else if (q.k === "notOpponents") { if (A && B) c += 1000; }
      });
      if (!teams) c += 12 * (P[a * n + b] + P[x * n + y]);
      return c + (teams ? 14 : 3) * (O[a * n + x] + O[a * n + y] + O[b * n + x] + O[b * n + y]);
    };
    const split = (o, k, court) => { const [p, q, u, v] = [o[k], o[k + 1], o[k + 2], o[k + 3]], l = [[p, q, u, v], [p, u, q, v], [p, v, q, u]]; let best = null, bc = Infinity; l.forEach(z => { const c = cost(...z, court); if (c < bc) { bc = c; best = z; } }); return [bc, best]; };
    const total = o => { let c = 0; for (let k = 0; k < g; k++) c += split(o, k * 4, used[k])[0]; for (let k = seats; k < o.length; k++) c += 45 * sat[o[k]] + (lastSat.has(o[k]) ? 30 : 0);
      if (o.length > seats) { const out = o.slice(seats); live.forEach((q, k) => { if (q.k === "together" || q.k === "sameCourt") { const w = out.filter(z => q.ps.includes(z)).length; if (w && w < count[k]) c += 700; } }); } return c; };
    const mix = l => { l = [...l]; for (let i = l.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [l[i], l[j]] = [l[j], l[i]]; } return l; };
    let best = null, bc = Infinity; const stop = performance.now() + Math.min(320, 2600 / Math.max(1, todo));
    do {
      let o = mix(can), c = total(o), better = true;
      while (better && performance.now() < stop + 60) { better = false; for (let i = 0; i < seats && !better; i++) for (let j = i + 1; j < o.length; j++) { if (j < seats && (i >> 2) === (j >> 2)) continue; [o[i], o[j]] = [o[j], o[i]]; const d = total(o); if (d < c) { c = d; better = true; break; } [o[i], o[j]] = [o[j], o[i]]; } }
      if (c < bc) { bc = c; best = o; } if (!bc) break;
    } while (performance.now() < stop);
    const old = games(r), key = m => [m.court, ...[[...m.a].sort().join(), [...m.b].sort().join()].sort()].join("|"), before = new Map(old.map(m => [key(m), m])); let broke = false;
    const made = used.map((court, k) => { const [c, z] = split(best, k * 4, court); if (c >= 1000) broke = true; const m = { court, a:[ids[z[0]], ids[z[1]]], b:[ids[z[2]], ids[z[3]]], sa:null, sb:null }, was = before.get(key(m)); if (was) return was; out.changed++; return { id:s.newID(), ...m }; }).sort((a, b) => a.court - b.court);
    const sit = here.filter(i => !best.slice(0, seats).includes(i)).map(i => ids[i]);
    live.forEach((q, k) => { if ((q.k === "together") && count[k] > 1 && best.slice(seats).some(z => q.ps.includes(z)) && !q.ps.every(z => best.slice(seats).includes(z))) broke = true; });
    r.matches = [...made, ...(sit.length ? [{ id:s.newID(), court:0, a:sit, b:[], bye:true }] : [])];
    if (broke) out.problems.push(`${r.title}: every rule wouldn't fit, so this is the closest.`);
    note(r);
  }
  rules.filter(x => x.kind === "court" && !courtNums(s).includes(x.court)).forEach(x => out.problems.push(`Court ${x.court} isn't one of your courts (${courtNums(s).join(", ")}).`));
  return out;
}
const courtNums = s => { const h = (s.courtNums || []).slice(0, s.courts); for (let k = h.length ? Math.max(...h) + 1 : s.firstCourt || 1; h.length < s.courts; k++) h.push(k); return h; };

const freeDraw = s => ["rotating", "league", "fixed"].includes(s.format);
// Works on a copy. `also` = redraw the round that's already on people's phones too.
async function plan(ev, c, saved, { also = false, newID, tell } = {}) {
  const s = JSON.parse(JSON.stringify(ev)); s.newID = newID; let rules = saved.map(r => ({ ...r })); const notes = [], name = i => s.players.find(p => p.id === i)?.name || "Someone";
  const free = r => !r.playoff && !played(r) && !r.startedAt && (!r.sent || also), swapAll = (map, from) => s.rounds.filter(r => roundNo(r) >= from).forEach(r => r.matches.forEach(m => { if (done(m) || m.bye && played(r)) return; const f = x => map[x] || x; m.a = m.a.map(f); m.b = (m.b || []).map(f); }));
  let redraw = !!c.again;
  if (c.target) s.target = c.target; if (c.winBy) s.winBy = c.winBy; if (c.timed != null) s.timed = c.timed || null; if (c.name) s.name = c.name;
  for (const x of c.subs) { const p = { id:newID(), name:x.name }; s.players.push(p); swapAll({ [x.out]:p.id }, x.from); s.teams = (s.teams || []).map(t => t.map(i => i === x.out ? p.id : i)); rules.push({ kind:"sitOut", players:[x.out], court:0, from:x.from || 1, to:END, quiet:true }, ...(x.from ? [{ kind:"sitOut", players:[p.id], court:0, from:1, to:x.from - 1, quiet:true }] : [])); rules.forEach(r => { if (!r.quiet) r.players = r.players.map(i => i === x.out ? p.id : i); }); notes.push(`${x.name} takes ${name(x.out)}'s spot ${x.from ? `from round ${x.from} on` : "in every game left"}. ${name(x.out)}'s results stay.`); }
  if (c.add.length) {
    const fresh = c.add.map(x => ({ id:newID(), name:x }));
    if (s.format === "fixed" && fresh.length !== 2) notes.push("Set teams need two new players at a time, so no one was added.");
    else if (s.format === "bracket") notes.push("The bracket is drawn, so no one was added. You can put someone in for a player who can't make it.");
    else if (s.format === "drop") notes.push("A drop ladder's teams are set at the start, so no one was added.");
    else { s.players.push(...fresh.map(p => ({ ...p, fresh:true }))); if (s.format === "fixed") s.teams.push(fresh.map(p => p.id)); redraw = true; if (s.format === "split") notes.push("New players come in on the bottom court when a spot opens."); }
  }
  if (c.courts && s.format === "bracket") { s.courts = c.courts; s.courtNums = c.courtNums || courtNums(s); s.firstCourt = Math.min(...s.courtNums); notes.push("This starts with the next round of the bracket. Games already set keep their courts."); }
  else if (c.courts) { if (!freeDraw(s)) notes.push("Ladders move people between courts, so the number of courts stays the same."); else { s.courts = c.courts; if (c.courtNums) s.courtNums = c.courtNums; else s.courtNums = courtNums(s); s.firstCourt = Math.min(...s.courtNums); redraw = true; } }
  if (c.rules.length) {
    if (s.format === "bracket") notes.push("In a bracket, results decide who plays who. If a team can't play, tap No-show on their game. You can also replace a player.");
    else if (!freeDraw(s)) notes.push("In a ladder, results decide who plays who, so player rules don't work here. You can still replace a player.");
    else for (const r of c.rules) {
      const k = [...r.players].sort().join(); rules = rules.filter(x => !([...x.players].sort().join() === k && (OPPOSITE[r.kind] || []).includes(x.kind) && (every(r) || x.kind === r.kind)));
      if (s.format === "fixed" && ["together", "notPartners"].includes(r.kind)) {
        const [a, b] = r.players, ia = s.teams.findIndex(t => t.includes(a)), ib = s.teams.findIndex(t => t.includes(b));
        if (r.kind === "together" && ia !== ib && ia >= 0 && ib >= 0) { const x = s.teams[ia].find(i => i !== a), y = s.teams[ib].find(i => i !== b); s.teams[ia] = [a, b]; s.teams[ib] = [x, y]; notes.push(`${name(a)} and ${name(b)} are a team now. ${name(x)} and ${name(y)} team up.`); redraw = true; }
        else if (r.kind === "notPartners" && ia === ib && s.teams.length > 1) { const o = s.teams.findIndex((t, i) => i !== ia && t.length === 2), [x, y] = s.teams[o]; s.teams[ia] = [a, x]; s.teams[o] = [b, y]; notes.push(`${name(a)} now plays with ${name(x)}, and ${name(b)} with ${name(y)}.`); redraw = true; }
        if (!every(r)) notes.push("Set teams stay the same all event, so this covers every round left."); continue;
      }
      if (s.format === "fixed" && r.kind === "sitOut") { const mates = s.teams.filter(t => t.some(i => r.players.includes(i))).flat(); if (mates.length > r.players.length) notes.push(`${list(mates.filter(i => !r.players.includes(i)).map(name))} sits out too, since teams are set. To keep them in, say who's taking the spot.`); r.players = uniq([...r.players, ...mates]); }
      rules.push(r); redraw = true;
    }
  }
  if (c.dropTo) { while (s.rounds.length > c.dropTo && free(s.rounds[s.rounds.length - 1])) s.rounds.pop(); if (s.rounds.length > c.dropTo) notes.push(`${s.rounds[s.rounds.length - 1].title} is already out, so it stays.`); }
  const added = [];
  if (c.addRounds) { if (s.rounds.some(r => r.playoff)) notes.push("The playoffs are set, so no rounds were added."); else if (s.format === "bracket") notes.push("The bracket makes its own next round, so there's nothing to add."); else if (!freeDraw(s)) notes.push("Ladders make the next round from the results, so there's no need to add rounds."); else { const last = s.rounds[s.rounds.length - 1], n0 = roundNo(last), ref = last; for (let k = 1; k <= c.addRounds; k++) { const r = { id:newID(), title:last.title.replace(/\d+\s*$/, n0 + k), sent:false, startedAt:null, extra:0, matches:[{ id:newID(), court:0, bye:true, b:[], a:uniq(ref.matches.flatMap(m => [...m.a, ...(m.b || [])])) }], ...(last.session ? { session:last.session } : {}) }; s.rounds.push(r); added.push(r.id); } } }
  const held = redraw && s.rounds.filter(r => !r.playoff && !played(r) && !free(r)).map(r => r.title);
  let rep = { problems:[], changed:0, rounds:0 };
  if (freeDraw(s) && (redraw || added.length)) rep = await draw(s, rules, r => free(r) && (redraw || added.includes(r.id)), tell);
  if (held?.length) notes.push(`${list(held)} ${s.rounds.some(r => held.includes(r.title) && r.startedAt) ? "is being played" : "is already on everyone's phone"}, so it stays as it is.`);
  s.players.forEach(p => delete p.fresh); delete s.newID;
  return { s, rules, notes, ...rep, redraw:redraw || added.length > 0 };
}

// ── The sheet ─────────────────────────────────────────────────────────────────
// `api` comes from the organizer's page: { ev(), change(fn, note), store, esc, toast, newID }.
const CSS = `.as { position:fixed; inset:0; z-index:8; background:rgba(0,0,0,.72); display:flex; justify-content:center; align-items:flex-end; } .as > div { width:100%; max-width:600px; max-height:94dvh; overflow:auto; background:var(--p2,#121218); border-top:3px solid var(--lime); border-radius:14px 14px 0 0; padding:16px 16px calc(20px + env(safe-area-inset-bottom)); }
.as h2 { font-size:30px; margin:0; } .as textarea { min-height:84px; margin-top:12px; } .as .eg { display:flex; gap:8px; overflow-x:auto; padding:10px 0 2px; scrollbar-width:none; } .as .eg button { flex:none; max-width:250px; text-align:left; background:var(--steel); color:var(--tx,#fff); border-radius:14px; padding:9px 13px; font-size:15px; font-weight:600; line-height:1.25; }
.as .it { display:flex; align-items:center; gap:10px; background:var(--p1,#1d1d26); border-radius:var(--r8,8px); padding:6px 6px 6px 14px; margin-top:8px; font-weight:600; min-height:48px; } .as .it span { flex:1; } .as .it button { background:transparent; color:var(--dm2,#d5d5de); min-width:44px; min-height:44px; font-weight:700; }
.as .nt { margin:10px 0 0; font-size:15px; color:var(--dm2,#d5d5de); } .as .nt.w { color:var(--wn,#ffb08a); } .as .bar { height:8px; border-radius:var(--r4,4px); background:var(--steel); overflow:hidden; margin-top:12px; } .as .bar i { display:block; height:100%; background:var(--lime); width:0; transition:width .25s; } .as .x { background:transparent; color:var(--tx,#fff); font-weight:700; min-height:44px; padding:0 4px; } .as h3 { margin:22px 0 0; font-size:17px; color:var(--lime); }
@media (min-width:700px) { .as { align-items:center; } .as > div { border-radius:12px; } }`;
let api = null, box = null, css = false;
const key = () => `pb1.rules.${api.ev().id}`, savedRules = () => api.store.get(key()) || [], keepRules = l => api.store.set(key(), l.length ? l : null);
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

// Puts a plan into the event. A round that moved on while we were working (a score came in, it went out) is left alone.
async function apply(c, opts) {
  const base = JSON.parse(JSON.stringify(api.ev())), was = savedRules(), p = await plan(base, c, was, { ...opts, newID:api.newID }), skipped = [], undo = { rules:was, rounds:{}, added:[], people:[], set:{} };
  const ok = await api.change(s => {
    ["target", "winBy", "timed", "name", "courts", "courtNums", "firstCourt", "teams"].forEach(k => { if (!same(p.s[k], base[k])) { undo.set[k] = [s[k], p.s[k]]; s[k] = p.s[k]; } });
    p.s.players.forEach(x => { if (!s.players.some(y => y.id === x.id)) { s.players.push(x); undo.people.push(x.id); } });
    p.s.rounds.forEach(r => {
      const now = s.rounds.find(x => x.id === r.id), old = base.rounds.find(x => x.id === r.id);
      if (!now) { if (!old) { s.rounds.push(r); undo.added.push(r.id); } return; }
      if (same(r.matches, old.matches)) return;
      if (!same(now.matches, old.matches) || now.sent !== old.sent || now.startedAt !== old.startedAt) { skipped.push(r.title); return; }
      undo.rounds[r.id] = [old.matches, r.matches]; now.matches = r.matches; if (now.sent) now.sentAt = new Date().toISOString();
    });
    s.rounds = s.rounds.filter(r => { const gone = !p.s.rounds.some(x => x.id === r.id) && base.rounds.some(x => x.id === r.id) && !played(r) && !r.sent; if (gone) (undo.gone = undo.gone || []).push(r); return !gone; });
  }, "Event updated ✓");
  if (ok) keepRules(p.rules); if (skipped.length) p.notes.push(`${list(skipped)} started while this was working, so it stays as it was.`);
  return { ...p, ok, undo };
}
async function revert(u) {
  const ok = await api.change(s => {
    for (const k in u.set) if (same(s[k], u.set[k][1])) s[k] = u.set[k][0];
    s.rounds.forEach(r => { const w = u.rounds[r.id]; if (w && same(r.matches, w[1])) { r.matches = w[0]; if (r.sent) r.sentAt = new Date().toISOString(); } });
    s.rounds = s.rounds.filter(r => !(u.added.includes(r.id) && !played(r))); if (u.gone) s.rounds.push(...u.gone);
    const used = new Set(s.rounds.flatMap(r => r.matches.flatMap(m => [...m.a, ...(m.b || [])]))); s.players = s.players.filter(x => !u.people.includes(x.id) || used.has(x.id));
  }, "Put back the way it was");
  if (ok) keepRules(u.rules); return ok;
}

function open(a) {
  api = a; const { esc } = api; if (!css) { css = true; const st = document.createElement("style"); st.textContent = CSS; document.head.appendChild(st); }
  box?.remove(); box = document.createElement("div"); box.className = "as"; box.innerHTML = `<div role="dialog" aria-modal="true" aria-label="Change the event"></div>`; document.body.appendChild(box);
  let text = "", c = null, busy = null, result = null, edit = null, also = false; const el = box.firstChild, q = s => el.querySelector(s), close = () => { box?.remove(); box = null; document.removeEventListener("keydown", esck); }, esck = e => { if (e.key === "Escape") close(); };
  document.addEventListener("keydown", esck); box.onclick = e => { if (e.target === box && !busy) close(); };
  const name = i => api.ev().players.find(p => p.id === i)?.name || "Someone", first = i => { const n = name(i).split(" ")[0]; return api.ev().players.filter(p => lc(p.name.split(" ")[0]) === lc(n)).length > 1 ? name(i) : n; };
  const ps = api.ev().players.map(p => first(p.id)), lastRound = api.ev().rounds.length, teams = api.ev().format === "fixed", free = freeDraw(api.ev());
  const eg = [...(free ? [`${ps[0]} and ${ps[1]} always partner up`, ...(ps[2] ? [`${ps[2]} has to leave after round ${Math.max(1, lastRound - 1)}`] : []), ...(teams ? [] : [`Keep ${ps[0]} and ${ps[3] || ps[1]} on different courts`])] : []), "12 minute games", `Replace ${ps[ps.length - 1]} with Mike Jones`, "Play to 15", ...(free ? ["Add 1 more round"] : [])];
  const go = async f => { busy = { n:0, of:1, t:"Working on it" }; draw(); try { result = await f((n, of, t) => { busy = { n, of, t:`Drawing ${t}` }; const b = q(".bar i"), l = q("#wt"); if (b) { b.style.width = n / (of + 1) * 100 + "%"; l.textContent = busy.t; } }); } catch (e) { console.warn("assist:", e); result = { ok:false }; } busy = null; if (result.ok) { c = null; text = ""; also = false; } draw(); el.scrollTop = 0; };
  const settings = c => [c.name && ["name", `Name: ${c.name}`], c.target && ["target", `Games to ${c.target}`], c.winBy && ["winBy", `Win by ${c.winBy}`], c.timed != null && ["timed", c.timed ? `${c.timed} minute games` : "No clock"], c.courts && ["courts", `${c.courts} court${c.courts === 1 ? "" : "s"}${c.courtNums ? `: ${c.courtNums.join(", ")}` : ""}`], c.addRounds && ["addRounds", `Add ${c.addRounds} round${c.addRounds === 1 ? "" : "s"}`], c.dropTo && ["dropTo", `Stop after round ${c.dropTo}`]].filter(Boolean);

  function draw() {
    const ev = api.ev(), rules = savedRules().map((r, i) => ({ r, i })).filter(x => !x.r.quiet), out = ev.rounds.find(r => !r.playoff && !played(r) && r.sent && !r.startedAt), moves = c && (c.rules.length || c.courts || c.add.length);
    if (busy) { el.innerHTML = `<h2 class="disp">Change the event</h2><p class="nt" id="wt" role="status">${esc(busy.t)}</p><div class="bar"><i></i></div><p class="nt">Trying lots of pairings to find the best fit.</p>`; return; }
    if (edit) return editor();
    el.innerHTML = `<div class="row"><h2 class="disp">Change the event</h2><button class="x" id="cl">Close</button></div>
      ${result ? `<div class="banner" role="status">${result.ok ? `<b>${result.undone ? "Put back the way it was." : "Done."}</b> ${result.undone ? "" : result.rounds ? `${result.rounds} round${result.rounds === 1 ? "" : "s"} drawn again, ${result.changed} game${result.changed === 1 ? "" : "s"} changed.` : "The event is updated."}` : "<b>That didn't save.</b> Check your connection and try again."}
        ${(result.notes || []).map(n => `<p class="nt">${esc(n)}</p>`).join("")}${(result.problems || []).map(n => `<p class="nt w">${esc(n)}</p>`).join("")}${result.undo ? `<button class="btn ghost sm" id="undo" style="margin-top:12px">Undo</button>` : ""}</div>` : ""}
      <textarea id="ask" maxlength="400" aria-label="What should change?" placeholder="Say what should change, like: ${esc(eg[0])}">${esc(text)}</textarea>
      <div class="eg">${eg.map(e => `<button data-e="${esc(e)}">${esc(e)}</button>`).join("")}</div>
      <button class="btn" id="read">See what will change</button>
      ${c ? `<h3 class="cond">What will change</h3>
        ${c.rules.map((r, i) => `<div class="it"><span>${esc(say(r, name))}</span><button data-er="${i}">Edit</button><button data-xr="${i}" aria-label="Remove">✕</button></div>`).join("")}
        ${settings(c).map(([k, t]) => `<div class="it"><span>${esc(t)}</span><button data-xs="${k}" aria-label="Remove">✕</button></div>`).join("")}
        ${c.add.map((n, i) => `<div class="it"><span>${esc(n)} joins the event</span><button data-xa="${i}" aria-label="Remove">✕</button></div>`).join("")}
        ${c.subs.map((x, i) => `<div class="it"><span>${esc(x.name)} takes ${esc(name(x.out))}'s spot${x.from ? ` from round ${x.from} on` : ""}</span><button data-xb="${i}" aria-label="Remove">✕</button></div>`).join("")}
        ${c.unsure.map((u, i) => u.who.length ? `<p class="nt w">Which ${esc(u.said)}?</p><div class="pick" style="margin-top:8px">${u.who.map(p => `<button data-w="${i}" data-n="${esc(p.name)}">${esc(p.name)}</button>`).join("")}</div>` : `<p class="nt w">${esc(u.said)} isn't in this event. Check the spelling, or say "add ${esc(u.said)}".</p>`).join("")}
        ${c.notes.map(n => `<p class="nt w">${esc(n)}</p>`).join("")}
        ${isEmpty(c) && !c.notes.length && !c.unsure.length ? `<p class="nt">I couldn't turn that into a change. Name the players and what should happen, or tap an example.</p>` : ""}
        ${!isEmpty(c) ? `${moves && out ? `<label class="it" style="text-transform:none;letter-spacing:0;font-size:16px;color:var(--tx,#fff);margin-top:14px"><input type="checkbox" id="also" ${also ? "checked" : ""} style="width:24px;height:24px;flex:none"><span>Change ${esc(out.title)} too. It's already on everyone's phone.</span></label>` : ""}
          <button class="btn" id="make">Make the change</button><p class="nt">Games already played never change.</p>` : ""}` : ""}
      ${rules.length ? `<h3 class="cond">Rules for this event</h3>${rules.map(({ r, i }) => `<div class="it"><span>${esc(say(r, name))}</span><button data-es="${i}">Edit</button><button data-xx="${i}" aria-label="Remove">✕</button></div>`).join("")}` : ""}
      ${free ? `<button class="btn ghost" id="self">Pick from a list instead</button>` : ""}
      <p class="nt">Reads your words on this phone. Nothing goes to an AI service.</p>`;
    const on = (s, f) => el.querySelectorAll(s).forEach(b => b.onclick = () => f(b.dataset, b)), look = () => { result = null; text = q("#ask").value; if (!text.trim()) return q("#ask").focus(); const gone = api.gone && GONE.test(text) && api.ev().players.filter(p => new RegExp(`(?<![\\p{L}])${(first(p.id)).replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?![\\p{L}])`, "iu").test(text)); if (gone?.length === 1) { close(); return api.gone(gone[0].id); } if (api.playoff && /\b(play-?offs?|championship|semi-?finals?|finals?|best\s+of\s+(?:3|5|three|five))\b/i.test(text)) { close(); return api.playoff(); } c = read(text, api.ev()); draw(); q("h3")?.scrollIntoView({ block:"start", behavior:"smooth" }); };
    q("#ask").oninput = e => text = e.target.value; q("#cl").onclick = close; q("#read").onclick = look; on("[data-e]", d => { q("#ask").value = d.e; look(); });
    on("[data-er]", d => { edit = { r:{ ...c.rules[+d.er] }, at:+d.er }; draw(); }); on("[data-xr]", d => { c.rules.splice(+d.xr, 1); draw(); }); on("[data-xs]", d => { delete c[d.xs]; if (d.xs === "courts") delete c.courtNums; draw(); }); on("[data-xa]", d => { c.add.splice(+d.xa, 1); draw(); }); on("[data-xb]", d => { c.subs.splice(+d.xb, 1); draw(); });
    on("[data-w]", d => { const u = c.unsure[+d.w]; text = text.replace(new RegExp(`(?<![\\p{L}])${u.said}(?![\\p{L}])`, "iu"), d.n); q("#ask").value = text; look(); });
    if (q("#also")) q("#also").onchange = e => also = e.target.checked; if (q("#make")) q("#make").onclick = () => go(tell => apply(c, { also, tell }));
    if (q("#undo")) q("#undo").onclick = () => { const u = result.undo; go(async () => ({ ok:await revert(u), undone:true })); };
    if (q("#self")) q("#self").onclick = () => { edit = { r:{ kind:"together", players:[], court:courtNums(api.ev())[0], from:0, to:0 }, at:-1 }; draw(); };
    on("[data-es]", d => { edit = { r:{ ...savedRules()[+d.es] }, saved:+d.es }; draw(); }); on("[data-xx]", d => { const l = savedRules(); l.splice(+d.xx, 1); go(tell => redo(l, tell)); });
  }
  // The same thing without typing: what, who and which rounds.
  function editor() {
    const r = edit.r, ev = api.ev(), last = Math.max(...ev.rounds.map(roundNo)), opts = (v, any) => `<option value="0">${any}</option>` + Array.from({ length:last }, (_, i) => `<option value="${i + 1}" ${v === i + 1 ? "selected" : ""}>Round ${i + 1}</option>`).join("");
    el.innerHTML = `<div class="row"><h2 class="disp">Set a rule</h2><button class="x" id="cl">Back</button></div>
      <label for="rk">What</label><select id="rk">${Object.entries(KINDS).map(([k, [t]]) => `<option value="${k}" ${k === r.kind ? "selected" : ""}>${t}</option>`).join("")}</select>
      ${r.kind === "court" ? `<label for="rc">Court</label><select id="rc">${courtNums(ev).map(n => `<option ${n === r.court ? "selected" : ""}>${n}</option>`).join("")}</select>` : ""}
      <label>Who</label><div class="pick">${ev.players.map(p => `<button data-p="${esc(p.id)}" class="${r.players.includes(p.id) ? "on" : ""}" aria-pressed="${r.players.includes(p.id)}">${esc(p.name)}</button>`).join("")}</div>
      <div class="grid2"><div><label for="rf">From</label><select id="rf">${opts(r.from, "The start")}</select></div><div><label for="rt">To</label><select id="rt">${opts(r.to === END ? 0 : r.to, "The end")}</select></div></div>
      <button class="btn" id="ok" ${r.players.length < KINDS[r.kind][1] ? "disabled" : ""}>${edit.saved != null ? "Save and draw the rounds again" : "Add this"}</button>`;
    q("#cl").onclick = () => { edit = null; draw(); }; q("#rk").onchange = e => { r.kind = e.target.value; if (r.kind === "court" && !courtNums(ev).includes(r.court)) r.court = courtNums(ev)[0]; draw(); }; if (q("#rc")) q("#rc").onchange = e => r.court = +e.target.value;
    el.querySelectorAll("[data-p]").forEach(b => b.onclick = () => { const i = b.dataset.p; r.players = r.players.includes(i) ? r.players.filter(x => x !== i) : r.kind === "together" && r.players.length > 1 ? [r.players[1], i] : [...r.players, i]; const y = el.scrollTop; draw(); el.scrollTop = y; });
    const range = () => { let f = +q("#rf").value, t = +q("#rt").value; if (t && f > t) [f, t] = [t, f]; r.from = f || (t ? 1 : 0); r.to = t || (f ? END : 0); }; q("#rf").onchange = q("#rt").onchange = range;
    q("#ok").onclick = () => { range(); const e = edit; edit = null; result = null; if (e.saved != null) { const l = savedRules(); l[e.saved] = r; return go(tell => redo(l, tell)); } c = c || read("", ev); if (e.at >= 0) c.rules[e.at] = r; else c.rules.push(r); draw(); };
  }
  const redo = async (l, tell) => { const before = savedRules(); keepRules(l); const x = await apply({ ...read("", api.ev()), again:true }, { tell }); if (!x.ok) keepRules(before); else x.undo.rules = before; return x; };
  draw();
}
// Add a round, or start a league week, and keep following the rules.
const GONE = /\b(no[\s-]?show(ed)?|(didn'?t|did not|never|hasn'?t|not) (show|come|came|shown|make it|made it|showing|coming)|(erase|remove|clear|delete|take off)\b.*\b(scores?|games?|results?|losses))\b/i;
const hasRules = a => { api = a; return savedRules().length > 0; };
const quick = async (a, c) => { api = a; return apply({ ...read("", api.ev()), ...c }, {}); };
const newWeek = async a => { api = a; const l = savedRules().filter(every); keepRules(l); if (l.length) await apply({ ...read("", api.ev()), again:true }, {}); };

// Someone's gone (out.js): draw the rounds left without them. Or they're back.
const sit = async (a, id) => { api = a; const wk = Math.max(1, ...a.ev().rounds.map(r => r.session || 1)), from = Math.max(1, ...a.ev().rounds.filter(r => !r.playoff && (r.session || 1) === wk && (played(r) || r.sent)).map(roundNo)); return apply({ ...read("", a.ev()), rules:[{ kind:"sitOut", players:[id], court:0, from, to:END, gone:true }] }, {}); };
const unsit = async (a, id) => { api = a; const l = savedRules(), left = l.filter(r => !(r.kind === "sitOut" && r.players.length === 1 && r.players[0] === id && r.to === END)); keepRules(left); return apply({ ...read("", a.ev()), again:true }, {}); };

window.Assist = { read, plan, isEmpty, say, open, hasRules, quick, newWeek, sit, unsit };
})();
