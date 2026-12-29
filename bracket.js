// Bracket tournaments. Win and move on; the next round draws itself once every game in this one has a score.
//
// The early rounds are ordinary rounds with { bracket:{ lv, left } }. The last four teams go into the playoff rounds
// next.js already knows (semifinals, a final of 1, 3 or 5 games, the walkouts and the trophy).
// More games than courts? The round goes out in parts, one full set of courts at a time.
// Everything is worked out from the scores alone, ids included, so every phone draws the same bracket.
(() => {
"use strict";
const up = x => String(x || "").toUpperCase(), done = m => m.sa != null && m.sb != null, games = r => r.matches.filter(m => !m.bye && !m.skipped && (m.b || []).length);
const main = m => m.slot != null, key = t => [...t].map(up).sort().join("+"), won = m => m.bye ? m.a : +m.sa > +m.sb ? m.a : m.b, lost = m => m.bye ? null : +m.sa > +m.sb ? m.b : m.a;
const courts = s => { const h = (s.courtNums || []).slice(0, s.courts); for (let n = h.length ? Math.max(...h) + 1 : s.firstCourt || 1; h.length < s.courts; n++) h.push(n); return h; };
const nameOf = left => left === 2 ? "Final" : left === 4 ? "Semifinals" : left === 8 ? "Quarterfinals" : `Round of ${left}`;
// The same words always make the same id.
function id(...w) {
  const s = w.join("|"); let h = [1779033703, 3144134277, 1013904242, 2773480762];
  for (let i = 0; i < s.length; i++) { const k = s.charCodeAt(i); h = [h[1] ^ Math.imul(h[0] ^ k, 597399067), h[2] ^ Math.imul(h[1] ^ k, 2869860233), h[3] ^ Math.imul(h[2] ^ k, 951274213), h[0] ^ Math.imul(h[3] ^ k, 2716044179)]; }
  h = [Math.imul(h[2] ^ (h[0] >>> 18), 597399067), Math.imul(h[3] ^ (h[1] >>> 22), 2869860233), Math.imul(h[0] ^ (h[2] >>> 17), 951274213), Math.imul(h[1] ^ (h[3] >>> 19), 2716044179)];
  const x = h.map(n => (n >>> 0).toString(16).padStart(8, "0")).join("").toUpperCase(); return `${x.slice(0, 8)}-${x.slice(8, 12)}-4${x.slice(13, 16)}-A${x.slice(17, 20)}-${x.slice(20)}`;
}
// 1 plays the last seed, and 1 and 2 can only meet in the final.
function order(size) { let o = [1, 2]; while (o.length < size) { const n = o.length * 2 + 1; o = o.flatMap(x => [x, n - x]); } return o; }
const chunk = (l, n) => { const out = []; for (let i = 0; i < l.length; i += n) out.push(l.slice(i, i + n)); return out; };
const conf = s => s.bracket || (s.bracket = {}), level = (s, lv) => s.rounds.filter(r => r.bracket?.lv === lv), slots = (s, lv) => level(s, lv).flatMap(r => r.matches.filter(main)).sort((x, y) => x.slot - y.slot);

function draw(s, lv, pairs, third, again) {
  const c = conf(s), left = pairs.length * 2, nums = courts(s), t = [c.key, c.redo || 0, lv], G = (kind, i, a, b, x) => ({ id:id(...t, kind, i), court:0, a:[...a], b:[...b], sa:null, sb:null, ...x });
  const list = pairs.map(([a, b], i) => b ? G("m", i, a, b, { slot:i }) : null).filter(Boolean), byes = pairs.map(([a, b], i) => b ? null : { id:id(...t, "b", i), court:0, a:[...a], b:[], bye:true, slot:i }).filter(Boolean);
  const extra = again.map(([a, b], i) => G("x", i, a, b, { extra:true, game:"Second game" })), po = left <= 4 ? { stage:left === 4 ? "semi" : "final", best:c.best || 1, game:1, target:s.target || 11, winBy:s.winBy || 2, court:nums[0], bronze:!!c.bronze } : null;
  const push = (what, title, l, plan) => { l.forEach((m, i) => { m.court = nums[i % nums.length]; }); s.rounds.push({ id:id(...t, "r", what), title, sent:false, startedAt:null, extra:0, bracket:{ lv, left }, ...(plan ? { playoff:plan } : {}), matches:l }); };
  if (!po) { const parts = chunk([...list, ...extra], nums.length); parts.forEach((l, i) => push(i, parts.length > 1 ? `${nameOf(left)} · Part ${i + 1}` : nameOf(left), i ? l : [...l, ...byes], null)); return; }
  // Semifinals and the final: the big games go last. The others fill the free courts next to them, or play just before.
  const b3 = third ? G("t", 0, third[0], third[1], { bronze:true, game:"3rd place" }) : null, big = left === 4 ? list.map((m, i) => ({ ...m, game:`Semifinal ${i + 1}` })) : list, side = b3 && nums.length > 1 ? [b3] : [];
  const sets = chunk([...big, ...side], nums.length), free = nums.length - sets[sets.length - 1].length, near = extra.slice(0, free);
  chunk(extra.slice(free), nums.length).forEach((l, i) => push(`x${i}`, "Second games", l, null));
  if (b3 && !side.length) push("t", "3rd place", [b3], { ...po, game:0 });
  sets.forEach((l, i) => push(`p${i}`, left === 2 ? (po.best > 1 ? "Final · Game 1" : "Final") : sets.length > 1 ? `Semifinal ${i + 1}` : "Semifinals", i === sets.length - 1 ? [...l, ...near] : l, po));
}

function first(s, newID) {
  const n = s.teams.length; let size = 4; while (size < n) size *= 2;
  s.bracket = { best:1, bronze:false, again:false, ...(s.bracket || {}), key:newID(), redo:0 }; if (s.bracket.again) s.bracket.bronze = true; s.rounds = [];
  const o = order(size).map(i => s.teams[i - 1] || null), pairs = []; for (let i = 0; i < size; i += 2) pairs.push(o[i] ? [o[i], o[i + 1]] : [o[i + 1], null]);
  draw(s, 1, pairs, null, []); return s.rounds;
}

function grow(s) {
  const last = s.rounds[s.rounds.length - 1]; if (!last?.bracket || !s.rounds.every(r => games(r).every(done))) return null;
  const lv = last.bracket.lv, now = slots(s, lv); if (now.length < 2) return null;
  const w = now.map(won), pairs = []; for (let i = 0; i < w.length; i += 2) pairs.push([w[i], w[i + 1]]);
  const c = conf(s), end = pairs.length === 1, third = end && c.bronze ? now.map(lost) : null, at = s.rounds.length;
  draw(s, lv + 1, pairs, third, c.again ? second(s, w, third || [], end) : []);
  return s.rounds.slice(at).pop() || null;
}
// Lost your first game? You get another. Teams that lost early play each other, closest seeds first.
function second(s, still, third, end) {
  const n = {}, gone = new Set(), seed = t => s.teams.findIndex(x => key(x) === key(t)); s.rounds.forEach(r => games(r).forEach(m => { if (m.walkover) return gone.add(key(lost(m))); [m.a, m.b].forEach(t => { n[key(t)] = (n[key(t)] || 0) + 1; }); }));      // a no-show isn't here to play again
  const busy = new Set([...still, ...third].map(key)), out = s.teams.filter(t => !busy.has(key(t)) && !gone.has(key(t)) && n[key(t)]).sort((x, y) => seed(x) - seed(y)), need = out.filter(t => n[key(t)] === 1), pairs = [];
  while (need.length > 1) pairs.push([need.shift(), need.shift()]);
  // One left over waits for the next round's losers. In the last round, someone who's already out steps in.
  if (need.length && end) { const used = new Set(pairs.flat().map(key)), t = need[0], o = out.filter(x => x !== t && !used.has(key(x))).sort((x, y) => n[key(x)] - n[key(y)])[0]; if (o) pairs.push([t, o]); }
  return pairs;
}

// A score was fixed and the other team won. The games after it are drawn again; any with the same two teams keep their score.
function redo(s, mid, before) {
  const r = s.rounds.find(x => x.matches.some(m => m.id === mid)), m = r?.matches.find(x => x.id === mid); if (!r?.bracket || !m || !main(m) || before == null || before === (+m.sa > +m.sb)) return;
  const cut = s.rounds.reduce((k, x, i) => x.bracket?.lv === r.bracket.lv ? i : k, -1), old = s.rounds.slice(cut + 1); if (!old.length) return;
  const was = {}, tag = (x, y) => [y.bronze ? "t" : y.extra ? "x" : "m", x.playoff?.stage === "final" && !y.bronze && !y.extra ? x.playoff.game : 0, ...[key(y.a), key(y.b)].sort()].join("|"); old.forEach(x => games(x).forEach(y => { was[tag(x, y)] = [x, y]; }));
  const fin = s.finished; s.finished = false; s.rounds = s.rounds.slice(0, cut + 1); conf(s).redo = (conf(s).redo || 0) + 1;
  for (let k = 0; k < 20; k++) {
    const at = s.rounds.length; if (!window.Next.grow(s)) break;
    s.rounds.slice(at).forEach(x => games(x).forEach(y => {
      const [ox, oy] = was[tag(x, y)] || []; if (!oy) return; const same = key(oy.a) === key(y.a);
      Object.assign(y, { id:oy.id, court:oy.court, sa:same ? oy.sa : oy.sb, sb:same ? oy.sb : oy.sa }); ["by", "scored", "walkover"].forEach(q => { if (oy[q] != null) y[q] = oy[q]; });
      if (ox.sent) Object.assign(x, { sent:true, sentAt:ox.sentAt, startedAt:ox.startedAt, extra:ox.extra });
    }));
  }
  s.finished = fin;
}

// Who finished where. Teams still in come first, then the ones who got furthest.
function rank(s, rows) {
  const have = new Set(rows.map(r => key(r.ids))), all = [...rows, ...(s.teams || []).filter(t => !have.has(key(t))).map(t => ({ ids:[...t], w:0, l:0, pf:0, pa:0, gp:0, d:0 }))];
  const top = Math.max(0, ...s.rounds.map(r => r.bracket?.lv || 0)), se = window.Next.series(s), at = {}, out = {};
  for (let l = 1; l <= top; l++) slots(s, l).forEach(m => { [m.a, m.b].forEach(t => { if (t?.length) at[key(t)] = l; }); if (!m.bye && done(m) && level(s, l)[0].bracket.left > 2) out[key(lost(m))] = l; });
  const full = Math.log2(level(s, 1)[0]?.bracket.left || 4), is = (t, x) => t && x && key(t) === key(x);
  const place = t => se.winner ? (is(t, se.winner) ? 1 : is(t, se.loser) ? 2 : is(t, se.third) ? 3 : is(t, se.fourth) ? 4 : null) : null;
  const spot = r => { const p = place(r.ids); if (p) return p; const k = key(r.ids), l = out[k]; return l ? 2 ** (full - l) + 1 : at[k] && at[k] < top ? 2 ** (full - at[k]) + 1 : 1; };
  const list = all.map((r, i) => ({ r, i, p:spot(r) })).sort((x, y) => x.p - y.p || y.r.w - x.r.w || (y.r.pf - y.r.pa) - (x.r.pf - x.r.pa) || x.i - y.i), third = se.third || list.find(x => x.p === 3)?.r.ids;
  return { rows:list.map(x => x.r), places:list.map(x => x.p), podium:se.winner ? [se.winner, se.loser, ...(third ? [third] : [])] : list.slice(0, 3).map(x => x.r.ids), champs:se.winner, series:se, alive:r => !se.winner && spot(r) === 1 };
}

// Where one player stands, in words. `name` turns a team's ids into names.
function where(s, pid, name) {
  pid = up(pid); const has = t => (t || []).map(up).includes(pid), se = window.Next.series(s), mine = s.rounds.flatMap(r => games(r).filter(m => has(m.a) || has(m.b)).map(m => ({ r, m }))), next = mine.find(x => !done(x.m)), them = m => name(has(m.a) ? m.b : m.a);
  if (se.winner && has(se.winner)) return { t:"You won the whole thing", d:"" };
  if (next) return next.r.sent ? null : { t:"You're up soon", d:`${next.m.extra ? "Your second game" : next.r.title.replace(/ · Part \d+/, "")} against ${them(next.m)}, on court ${next.m.court}. It starts when the games on now are done.` };
  const top = Math.max(0, ...s.rounds.map(r => r.bracket?.lv || 0)), now = slots(s, top), i = now.findIndex(m => has(m.a) || has(m.b)), m = now[i], left = level(s, top)[0]?.bracket.left || 2;
  if (m && has(won(m)) && (m.bye || done(m)) && left > 2) { const o = now[i ^ 1], go = nameOf(left / 2) === "Final" ? "the final" : `the ${nameOf(left / 2).toLowerCase().replace("round of", "round of")}`; return { t:m.bye ? "You have a bye" : "You're moving on", d:`${m.bye ? `You go straight to ${go}` : `You're in ${go}`}${!o ? "." : o.bye || done(o) ? ` against ${name(won(o))}.` : ` against the winner of ${name(o.a)} and ${name(o.b)}.`}` }; }
  if (se.winner || !mine.length) return null;
  const lose = mine.filter(x => main(x.m)).pop(), semi = lose && level(s, top)[0]?.bracket.left === 4 && lose.r.bracket?.lv === top;
  if (semi && conf(s).bronze) return { t:"You play for 3rd place", d:"That game comes up with the final." };
  if (lose?.m.walkover) return { t:"You're out this time", d:"The other team moved on." };
  if (conf(s).again && mine.filter(x => !x.m.walkover).length === 1 && level(s, top)[0]?.bracket.left > 2) return { t:"You get another game", d:"It shows up here when the next round goes out. Stick around." };
  const k = rank(s, []), p = k.places[k.rows.findIndex(r => has(r.ids))]; return { t:"You're out this time", d:p > 1 && p !== 2 ? `You finished ${p}${p % 10 === 3 && p !== 13 ? "rd" : "th"} of ${s.teams.length}. Thanks for playing.` : "Thanks for playing." };
}

// ── The picture ──
// Opts: { name(ids), esc, me, live(match) → {a,b}, from } `from` skips the early rounds, for a TV.
function tree(s, { name, esc, me, live, from = 1 }) {
  css(); const all = slots(s, 1); if (!all.length) return ""; const lvs = Math.log2(all.length) + 1, se = window.Next.series(s), mine = t => me && (t || []).map(up).includes(up(me)), seed = t => { const i = (s.teams || []).findIndex(x => key(x) === key(t)); return i < 0 ? "" : i + 1; };
  const have = Array.from({ length:lvs }, (_, i) => { const l = slots(s, i + 1), o = {}; l.forEach(m => { o[m.slot] = m; }); return o; });
  const winner = (l, i) => { const m = have[l]?.[i]; return m && (m.bye || done(m)) ? won(m) : null; };
  const side = (t, v, w, l) => `<div class="bs ${w ? "w" : l ? "l" : ""} ${mine(t) ? "me" : ""}">${t ? `<i>${seed(t)}</i><span>${esc(name(t))}</span>` : `<i></i><span class="q">To be decided</span>`}<b>${v ?? ""}</b></div>`;
  const cell = (l, i) => {
    const m = have[l][i], fin = l === lvs - 1; if (!m) return `<div class="bc"><div class="bm wait">${side(l ? winner(l - 1, i * 2) : null)}${side(l ? winner(l - 1, i * 2 + 1) : null)}</div></div>`;
    if (m.bye) return `<div class="bc"><div class="bm bye">${side(m.a)}<div class="bs l"><i></i><span class="q">Bye</span><b></b></div></div></div>`;
    const d = done(m), p = d ? null : live?.(m), ser = fin && se.best > 1, a = ser ? se.wa : d ? m.sa : p?.a, b = ser ? se.wb : d ? m.sb : p?.b, w = ser ? (se.winner ? key(se.winner) === key(m.a) ? 1 : 2 : 0) : d ? +m.sa > +m.sb ? 1 : 2 : 0;
    return `<div class="bc"><div class="bm ${fin ? "cup" : ""} ${w ? "" : p ? "on" : ""}">${side(m.a, m.walkover ? (w === 1 ? "W/O" : "") : a, w === 1, w === 2)}${side(m.b, m.walkover ? (w === 2 ? "W/O" : "") : b, w === 2, w === 1)}</div></div>`;
  };
  const rest = s.rounds.flatMap(r => games(r).filter(m => m.bronze || m.extra)), small = m => { const d = done(m), p = d ? null : live?.(m); return `<div class="bm">${side(m.a, d ? m.sa : p?.a, d && +m.sa > +m.sb, d && +m.sa < +m.sb)}${side(m.b, d ? m.sb : p?.b, d && +m.sb > +m.sa, d && +m.sb < +m.sa)}</div>`; };
  const cols = Array.from({ length:lvs }, (_, l) => l).slice(from - 1).map(l => `<div class="bl"><h4 class="cond">${nameOf(2 ** (lvs - l))}</h4><div class="bg">${Array.from({ length:2 ** (lvs - 1 - l) }, (_, i) => cell(l, i)).join("")}</div></div>`).join("");
  return `<div class="brk" tabindex="0" role="region" aria-label="Bracket"><div class="bw">${cols}</div></div>${rest.some(m => m.bronze) ? `<h4 class="cond bh">3rd place</h4><div class="bx">${rest.filter(m => m.bronze).map(small).join("")}</div>` : ""}${rest.some(m => m.extra) ? `<h4 class="cond bh">Second games</h4><div class="bx">${rest.filter(m => m.extra).map(small).join("")}</div>` : ""}`;
}
// Slides the picture to the round being played, and keeps it where someone left it.
let kept = null;
function settle(root, s) { const el = root?.querySelector(".brk"); if (!el) return; const lv = Math.max(1, ...s.rounds.filter(r => r.sent).map(r => r.bracket?.lv || 0)), col = el.querySelectorAll(".bl")[lv - 1], k = s.id + lv; el.scrollLeft = kept?.k === k ? kept.x : Math.max(0, (col?.offsetLeft || 0) - 16); el.onscroll = () => { kept = { k, x:el.scrollLeft }; }; }
const CSS = `.brk { overflow-x:auto; margin:0 -14px; padding:0 14px 6px; scrollbar-width:thin; } .bw { display:flex; min-width:max-content; position:relative; } .bl { width:clamp(178px,46vw,230px); display:flex; flex-direction:column; flex:none; } .bl h4, .bh { margin:0 0 6px; font-size:15px; color:var(--dim); } .bh { margin-top:14px; }
.bg { flex:1; display:flex; flex-direction:column; } .bc { flex:1; display:flex; align-items:center; position:relative; padding:5px 22px 5px 0; } .bl:last-child .bc { padding-right:0; } .bm { width:100%; background:var(--p3,#101016); border:1px solid var(--line,#33333f); border-radius:var(--r6,6px); overflow:hidden; position:relative; } .bm.wait, .bm.bye { opacity:.62; } .bm.on { border-color:var(--red); } .bm.cup { border-color:#ffc933; border-width:2px; }
.bs { display:grid; grid-template-columns:20px minmax(0,1fr) auto; gap:5px; align-items:center; padding:6px 9px; font-weight:700; font-size:15px; line-height:1.2; min-height:32px; } .bs + .bs { border-top:1px solid var(--line,#26262f); } .bs i { font-style:normal; font-size:12px; color:var(--dim); font-weight:600; } .bs span { overflow:hidden; text-overflow:ellipsis; white-space:nowrap; } .bs b { font-variant-numeric:tabular-nums; } .bs .q { color:var(--dim); font-weight:500; } .bs.w span, .bs.w b { color:var(--lime); } .bs.l span:not(.q), .bs.l b { opacity:.6; } .bs.me { box-shadow:inset 4px 0 0 var(--lime); }
.bl:not(:last-child) .bc::after { content:""; position:absolute; right:10px; width:11px; border:2px solid var(--line2,#4a4a5a); border-left:0; } .bl:not(:last-child) .bc:nth-child(odd)::after { top:50%; bottom:0; border-bottom:0; } .bl:not(:last-child) .bc:nth-child(even)::after { bottom:50%; top:0; border-top:0; } .bl + .bl .bc::before { content:""; position:absolute; left:-11px; width:11px; top:50%; border-top:2px solid var(--line2,#4a4a5a); }
.bx { display:grid; grid-template-columns:repeat(auto-fill,minmax(200px,1fr)); gap:8px; }
html[data-look=championship] .brk { --line2:#a9b8cf; }
.tv .brk { flex:1; min-height:0; margin:1vmin 0 0; padding:0; overflow:hidden; } .tv .bw { height:100%; min-width:0; } .tv .bl { flex:1; width:auto; min-width:0; } .tv .bl h4 { font-size:2.6vmin; } .tv .bc { padding-top:.4vmin; padding-bottom:.4vmin; } .tv .bs { font-size:var(--bf,2.4vmin); min-height:0; padding:.55em .5em; grid-template-columns:1.3em minmax(0,1fr) auto; } .tv .bs i { font-size:.75em; } .tv .bh, .tv .bx { display:none; }`;
let styled = false; const css = () => { if (styled) return; styled = true; const el = document.createElement("style"); el.textContent = CSS; document.head.appendChild(el); };
const short = t => t.replace("Quarterfinals", "QF").replace("Semifinals", "Semis").replace("Semifinal ", "Semi ").replace("Round of ", "R").replace(" · Part ", " P").replace("Second games", "2nd games");
window.Bracket = { is:s => s?.format === "bracket", first, grow, redo, rank, where, tree, settle, short, order, name:nameOf, lastLevel:s => Math.max(1, ...s.rounds.map(r => r.bracket?.lv || 0)), levels:s => Math.log2(slots(s, 1).length) + 1, pool:(s, lv) => level(s, lv) };
})();
