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
  const push = (what, title, l, plan) => { l.forEach((m, i) => { m.court = nums[i % nums.length]; }); back(s, l); s.rounds.push({ id:id(...t, "r", what), title, sent:false, startedAt:null, extra:0, bracket:{ lv, left }, ...(plan ? { playoff:plan } : {}), matches:l }); };
  if (!po) { const parts = chunk([...list, ...extra], nums.length); parts.forEach((l, i) => push(i, parts.length > 1 ? `${nameOf(left)} · Part ${i + 1}` : nameOf(left), i ? l : [...l, ...byes], null)); return; }
  // Semifinals and the final: the big games go last. The others fill the free courts next to them, or play just before.
  const b3 = third ? G("t", 0, third[0], third[1], { bronze:true, game:"3rd place" }) : null, big = left === 4 ? list.map((m, i) => ({ ...m, game:`Semifinal ${i + 1}` })) : list, side = b3 && nums.length > 1 ? [b3] : [];
  const sets = chunk([...big, ...side], nums.length), free = nums.length - sets[sets.length - 1].length, near = extra.slice(0, free);
  chunk(extra.slice(free), nums.length).forEach((l, i) => push(`x${i}`, "Second games", l, null));
  if (b3 && !side.length) push("t", "3rd place", [b3], { ...po, game:0 });
  sets.forEach((l, i) => push(`p${i}`, left === 2 ? (po.best > 1 ? "Final · Game 1" : "Final") : sets.length > 1 ? `Semifinal ${i + 1}` : "Semifinals", i === sets.length - 1 ? [...l, ...near] : l, po));
}

// Scores put away by a fix (see redo), given back to the same game.
const tagOf = (y, g = 0) => [y.bronze ? "t" : y.extra ? "x" : "m", y.n || "", g, ...[key(y.a), key(y.b)].sort()].join("|");
function back(s, l) { const w = s.bracket?.was; if (w) l.forEach(y => { const o = !y.bye && w[tagOf(y)]; if (!o) return; const same = key(o.a) === key(y.a); Object.assign(y, o, { a:y.a, b:y.b, sa:same ? o.sa : o.sb, sb:same ? o.sb : o.sa }); }); }

function first(s, newID) {
  const n = s.teams.length; let size = 4; while (size < n) size *= 2;
  s.bracket = { best:1, bronze:false, again:false, ...(s.bracket || {}), key:newID(), redo:0 }; delete s.bracket.was; if (s.bracket.double) s.bracket.bronze = s.bracket.again = false; if (s.bracket.again) s.bracket.bronze = true; s.rounds = [];
  if (s.bracket.double) { grow2(s); return s.rounds; }
  const o = order(size).map(i => s.teams[i - 1] || null), pairs = []; for (let i = 0; i < size; i += 2) pairs.push(o[i] ? [o[i], o[i + 1]] : [o[i + 1], null]);
  draw(s, 1, pairs, null, []); return s.rounds;
}

function grow(s) {
  const last = s.rounds[s.rounds.length - 1]; if (!last?.bracket || !s.rounds.every(r => games(r).every(done))) return null;
  if (conf(s).double) return grow2(s);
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
  const r = s.rounds.find(x => x.matches.some(m => m.id === mid)), m = r?.matches.find(x => x.id === mid); if (!r?.bracket || !m || !(main(m) || m.n) || before == null || before === (+m.sa > +m.sb)) return;
  const cut = s.rounds.reduce((k, x, i) => x.bracket?.lv === r.bracket.lv ? i : k, -1), old = s.rounds.slice(cut + 1); if (!old.length) return;
  const was = {}, tag = (x, y) => tagOf(y, x.playoff?.stage === "final" && !y.bronze && !y.extra ? x.playoff.game : 0), c = conf(s); old.forEach(x => games(x).forEach(y => { was[tag(x, y)] = [x, y]; if (done(y)) { const { id:i, court, a, sa, sb, by, scored, walkover } = y; (c.was = c.was || {})[tagOf(y, x.playoff?.stage === "final" && !y.bronze ? x.playoff.game : 0)] = JSON.parse(JSON.stringify({ id:i, court, a, sa, sb, by, scored, walkover })); } }));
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
  if (conf(s).double) return rank2(s, rows);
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
  if (next) return next.r.sent ? null : { t:"You're up soon", d:`${next.m.extra ? "Your second game" : next.m.n && !next.r.playoff ? next.m.game : next.r.title.replace(/ · Part \d+/, "")} against ${them(next.m)}, on court ${next.m.court}. It starts when the games on now are done.` };
  if (conf(s).double) return where2(s, pid, name, mine);
  const top = Math.max(0, ...s.rounds.map(r => r.bracket?.lv || 0)), now = slots(s, top), i = now.findIndex(m => has(m.a) || has(m.b)), m = now[i], left = level(s, top)[0]?.bracket.left || 2;
  if (m && has(won(m)) && (m.bye || done(m)) && left > 2) { const o = now[i ^ 1], go = nameOf(left / 2) === "Final" ? "the final" : `the ${nameOf(left / 2).toLowerCase().replace("round of", "round of")}`; return { t:m.bye ? "You have a bye" : "You're moving on", d:`${m.bye ? `You go straight to ${go}` : `You're in ${go}`}${!o ? "." : o.bye || done(o) ? ` against ${name(won(o))}.` : ` against the winner of ${name(o.a)} and ${name(o.b)}.`}` }; }
  if (se.winner || !mine.length) return null;
  const lose = mine.filter(x => main(x.m)).pop(), semi = lose && level(s, top)[0]?.bracket.left === 4 && lose.r.bracket?.lv === top;
  if (semi && conf(s).bronze) return { t:"You play for 3rd place", d:"That game comes up with the final." };
  if (lose?.m.walkover) return { t:"You're out this time", d:"The other team moved on." };
  if (conf(s).again && mine.filter(x => !x.m.walkover).length === 1 && level(s, top)[0]?.bracket.left > 2) return { t:"You get another game", d:"It shows up here when the next round goes out. Stick around." };
  const k = rank(s, []), p = k.places[k.rows.findIndex(r => has(r.ids))]; return { t:"You're out this time", d:p > 1 && p !== 2 ? `You finished ${p}${p % 10 === 3 && p !== 13 ? "rd" : "th"} of ${s.teams.length}. Thanks for playing.` : "Thanks for playing." };
}

// ── Double elimination ──
// Lose once and you drop into the losers bracket. Lose twice and you're out. The last team in each one plays the final,
// and if the undefeated team loses that, there's one deciding game.
// Every spot has a name: W2-0 is the winners bracket, round 2, first game. L is the losers bracket. F is the final.
function plan(s) {
  const n = (s.teams || []).length; let size = 4; while (size < n) size *= 2; const k = Math.log2(size), from = {}, W = [], L = [];
  const row = (c, r, count, f) => Array.from({ length:count }, (_, i) => { const x = `${c}${r}-${i}`; from[x] = f(i); return x; });
  for (let l = 1; l <= k; l++) W.push(row("W", l, size / 2 ** l, i => l === 1 ? [["s", i * 2], ["s", i * 2 + 1]] : [["w", `W${l - 1}-${i * 2}`], ["w", `W${l - 1}-${i * 2 + 1}`]]));
  L.push(row("L", 1, size / 4, i => [["l", `W1-${i * 2}`], ["l", `W1-${i * 2 + 1}`]]));
  for (let d = 2; d <= k; d++) {
    const c = size / 2 ** d, r = 2 * (d - 1), at = i => d % 2 ? (i + c / 2) % Math.max(1, c) | 0 : c - 1 - i;      // dropped in from the far side, so teams don't meet again right away
    L.push(row("L", r, c, i => [["w", `L${r - 1}-${i}`], ["l", `W${d}-${at(i)}`]]));
    if (d < k) L.push(row("L", r + 1, c / 2, i => [["w", `L${r}-${i * 2}`], ["w", `L${r}-${i * 2 + 1}`]]));
  }
  from.F = [["w", W[k - 1][0]], ["w", L[L.length - 1][0]]]; return { size, k, from, W, L, order:[...W.flat(), ...L.flat()] };
}
// Who's in every spot so far: a team, null (nobody) or undefined (not known yet). w and l are who won and who dropped.
function solve(s) {
  const p = plan(s), seeds = order(p.size).map(i => s.teams[i - 1] || null), at = {}, g = { W:p.W, L:p.L, from:p.from, list:p.order }; s.rounds.forEach(r => r.matches.forEach(m => { if (m.n) at[m.n] = m; }));
  const get = k => g[k] || (g[k] = (() => {
    const m = at[k], [a, b] = m ? [m.a, m.bye ? null : m.b] : p.from[k].map(([t, x]) => t === "s" ? seeds[x] : get(x)[t]), o = { a, b, m };
    if (a === undefined || b === undefined) return o; if (!a || !b) return { ...o, w:a || b || null, l:null }; if (!m || !done(m)) return o;
    return { ...o, w:won(m), l:m.walkover ? null : lost(m), gone:m.walkover ? lost(m) : null };      // a no-show doesn't get a second chance
  })()); p.order.forEach(get); get("F"); return g;
}
function nodeName(s, k) { const p = plan(s), c = k[0], r = +k.slice(1).split("-")[0], n = c === "W" ? p.k : p.L.length; return c === "F" ? "Final" : r === n ? `${c === "W" ? "Winners" : "Losers"} final` : c === "W" && r === n - 1 && n > 2 ? "Winners semifinal" : `${c === "W" ? "Winners" : "Losers"} round ${r}`; }
const head = (s, k) => { const n = nodeName(s, k); return n.endsWith(" final") ? n : n.replace(/^(Winners|Losers) /, ""); };
function grow2(s) {
  const c = conf(s), g = solve(s), lv = Math.max(0, ...s.rounds.map(r => r.bracket?.lv || 0)) + 1, nums = courts(s), t = [c.key, c.redo || 0, lv], go = g.list.filter(k => { const o = g[k]; return !o.m && o.a && o.b; });
  const push = (what, title, l, x) => { l.forEach((m, i) => { m.court = m.bye ? 0 : nums[i % nums.length]; }); back(s, l); const r = { id:id(...t, "r", what), title, sent:false, startedAt:null, extra:0, bracket:{ lv, left:0 }, ...x, matches:l }; s.rounds.push(r); return r; };
  if (go.length) {
    const l = go.map(k => ({ id:id(...t, "n", k), court:0, a:[...g[k].a], b:[...g[k].b], sa:null, sb:null, n:k, game:nodeName(s, k) })), byes = lv > 1 ? [] : g.W[0].filter(k => !g[k].b || !g[k].a).map(k => ({ id:id(...t, "b", k), court:0, a:[...(g[k].a || g[k].b)], b:[], bye:true, n:k }));
    const parts = chunk(l, nums.length); let r; parts.forEach((x, i) => { r = push(i, parts.length > 1 ? `Round ${lv} · Part ${i + 1}` : `Round ${lv}`, i ? x : [...x, ...byes]); }); return r;
  }
  const f = g.F; if (f.m || f.a === undefined || f.b === undefined || !(f.a || f.b)) return null;
  const a = f.a || f.b, spare = !f.a || !f.b ? s.teams.find(x => key(x) !== key(a)) : null, best = spare ? 1 : c.best || 1;      // everyone else went home: the last team standing wins
  return push("f", best > 1 ? "Final · Game 1" : "Final", [{ id:id(...t, "f"), court:0, a:[...a], b:[...(spare || f.b)], sa:spare ? 1 : null, sb:spare ? 0 : null, ...(spare ? { walkover:true } : {}), n:"F" }], { playoff:{ stage:"final", best, game:1, target:s.target || 11, winBy:s.winBy || 2, court:nums[0], bronze:false, double:!spare } });
}
function rank2(s, rows) {
  const have = new Set(rows.map(r => key(r.ids))), all = [...rows, ...(s.teams || []).filter(t => !have.has(key(t))).map(t => ({ ids:[...t], w:0, l:0, pf:0, pa:0, gp:0, d:0 }))], g = solve(s), se = window.Next.series(s), at = {}, live = new Set();
  g.list.forEach(k => { const o = g[k], r = +k.slice(1).split("-")[0], v = k[0] === "L" ? r : Math.max(.5, 2 * (r - 1) - .5); if (o.w === undefined) [o.a, o.b].forEach(t => t && live.add(key(t))); if (k[0] === "L" && o.l) at[key(o.l)] = v; if (o.gone) at[key(o.gone)] = v; else [o.a, o.b].forEach(t => { if (t && at[key(t)] == null) at[key(t)] = 0; }); });
  if (!se.winner) [g.F.a, g.F.b].forEach(t => t && live.add(key(t)));
  const val = t => { const k = key(t); return se.winner && k === key(se.winner) ? 1e4 : se.winner && k === key(se.loser) ? 1e3 : !se.winner && live.has(k) ? 1e4 : at[k] || 0; }, vals = all.map(r => val(r.ids)), list = all.map((r, i) => ({ r, i, v:vals[i], p:vals.filter(x => x > vals[i]).length + 1 })).sort((x, y) => x.p - y.p || y.r.w - x.r.w || (y.r.pf - y.r.pa) - (x.r.pf - x.r.pa) || x.i - y.i);
  return { rows:list.map(x => x.r), places:list.map(x => x.p), podium:list.slice(0, 3).map(x => x.r.ids), champs:se.winner, series:se, alive:r => !se.winner && live.has(key(r.ids)) };
}
function where2(s, pid, name, mine) {
  const g = solve(s), has = t => (t || []).map(up).includes(pid), se = window.Next.series(s), k = [...g.list, "F"].filter(x => has(g[x].a) || has(g[x].b)).pop(), o = k && g[k], l = mine.filter(x => done(x.m) && !has(won(x.m))).length;
  if (se.winner || !k) return null;
  if (o.w === undefined && !o.m) {
    const [t, x] = g.from[k][has(o.a) ? 1 : 0], q = t === "s" ? null : g[x], who = q?.a && q?.b ? `the ${t === "w" ? "winner" : "loser"} of ${name(q.a)} and ${name(q.b)}` : t === "l" ? "a team coming over from the winners bracket" : k === "F" ? "the team that wins the losers bracket" : "the winner of an earlier game", first = !mine.length;
    return { t:first ? "You have a bye" : l ? "You're still in it" : "You're moving on", d:`${k === "F" ? "You're in the final" : `Next is ${nodeName(s, k).toLowerCase()}`}, against ${who}.${l ? " You have one loss, so the next one ends your day." : first ? "" : " You haven't lost yet."}` };
  }
  const r = rank2(s, []), p = r.places[r.rows.findIndex(x => has(x.ids))]; return { t:"You're out this time", d:p > 2 ? `You finished ${p}${p === 3 || p > 20 && p % 10 === 3 ? "rd" : p > 20 && p % 10 === 1 ? "st" : p > 20 && p % 10 === 2 ? "nd" : "th"} of ${s.teams.length}. Thanks for playing.` : "Thanks for playing." };
}

// ── The picture ──
// Opts: { name(ids), esc, me, live(match) → {a,b}, tv, part } `tv` keeps to what fits a TV; `part` is "w" or "l" of a double.
function picture(s, { name, esc, me, live, tv, part }) {
  const all = s.rounds.flatMap(r => r.matches), se = window.Next.series(s), mine = t => me && (t || []).map(up).includes(up(me)), seed = t => { const i = (s.teams || []).findIndex(x => key(x) === key(t)); return i < 0 ? "" : i + 1; };
  const side = (t, v, w, l, q = "To be decided") => `<div class="bs ${w ? "w" : l ? "l" : ""} ${mine(t) ? "me" : ""}">${t ? `<i>${seed(t)}</i><span>${esc(name(t))}</span>` : `<i></i><span class="q">${q}</span>`}<b>${v ?? ""}</b></div>`;
  // One box. a, b: a team, null (nobody: a bye) or undefined (not known yet).
  const box = ({ a, b, m, fin }) => {
    if (a === null && b === null) return "";
    if (a === null || b === null) return `<div class="bm bye">${side(a || b || null)}<div class="bs l"><i></i><span class="q">Bye</span><b></b></div></div>`;
    if (!m) return `<div class="bm wait">${side(a)}${side(b)}</div>`;
    const d = done(m), p = d ? null : live?.(m), ser = fin && se.best > 1, x = ser ? se.wa : d ? m.sa : p?.a, y = ser ? se.wb : d ? m.sb : p?.b, w = fin ? (se.winner ? key(se.winner) === key(m.a) ? 1 : 2 : 0) : d ? +m.sa > +m.sb ? 1 : 2 : 0;
    return `<div class="bm ${fin ? "cup" : ""} ${w ? "" : p ? "on" : ""}">${side(m.a, m.walkover ? (w === 1 ? "W/O" : "") : x, w === 1, w === 2)}${side(m.b, m.walkover ? (w === 2 ? "W/O" : "") : y, w === 2, w === 1)}${fin && se.reset ? `<div class="bs"><i></i><span class="q">Deciding game</span><b>${se.reset === true ? "" : esc(se.reset)}</b></div>` : ""}</div>`;
  };
  const show = cols => {
    let c = cols.map((x, i) => ({ ...x, i, live:x.cells.some(o => o.m && !o.m.bye && !done(o.m)), over:x.cells.every(o => (o.a === null || o.b === null) || o.m && done(o.m)) })); if (tv) while (c.length > 2 && (c[0].cells.length > 8 || c.length > 4 && c[0].over)) c.shift();
    const now = Math.max(0, c.findIndex(x => x.live) >= 0 ? c.findIndex(x => x.live) : c.findIndex(x => !x.over) >= 0 ? c.findIndex(x => !x.over) : c.length - 1);
    return { rows:c[0].cells.length, html:`<div class="brk" tabindex="0" role="region" aria-label="Bracket" data-now="${now}"><div class="bw">${c.map((x, k) => `<div class="bl ${c[k + 1] && c[k + 1].cells.length === x.cells.length ? "st" : ""}"><h4 class="cond">${x.t}</h4><div class="bg">${x.cells.map(o => { const h = box(o); return `<div class="bc ${h ? "" : "no"}">${h}</div>`; }).join("")}</div></div>`).join("")}</div></div>` };
  };
  const last = all.find(m => s.rounds.some(r => r.playoff?.stage === "final" && r.playoff.game === 1 && r.matches.includes(m)) && !m.bronze && !m.extra);
  if (conf(s).double) {
    const g = solve(s), col = (t, ks) => ({ t, cells:ks.map(k => g[k]) }), end = { t:"Final", cells:[{ a:last?.a ?? (g.F.a || undefined), b:last?.b ?? (g.F.b || undefined), m:last, fin:true }] };
    return { w:show([...g.W.map((ks, l) => col(head(s, ks[0]).replace(/^./, x => x.toUpperCase()), ks)), end]), l:show(g.L.map(ks => col(head(s, ks[0]).replace(/^./, x => x.toUpperCase()), ks))), rest:[] };
  }
  const one = slots(s, 1), lvs = Math.log2(one.length) + 1, have = Array.from({ length:lvs }, (_, i) => { const o = {}; slots(s, i + 1).forEach(m => { o[m.slot] = m; }); return o; }), winner = (l, i) => { const m = have[l]?.[i]; return m && (m.bye || done(m)) ? won(m) : undefined; };
  const cell = (l, i) => { const m = have[l][i]; return m ? { a:m.a, b:m.bye ? null : m.b, m, fin:l === lvs - 1 } : { a:winner(l - 1, i * 2), b:winner(l - 1, i * 2 + 1) }; };
  return { w:show(Array.from({ length:lvs }, (_, l) => ({ t:nameOf(2 ** (lvs - l)), cells:Array.from({ length:2 ** (lvs - 1 - l) }, (_, i) => cell(l, i)) }))), rest:s.rounds.flatMap(r => games(r).filter(m => m.bronze || m.extra)).map(m => ({ m, h:box({ a:m.a, b:m.b, m }) })) };
}
// ── In 3D ──
// Stadium lights or Road to the trophy, drawn by bracket3d.js. The organizer picks one (s.bracket.look) and everyone sees it.
// The flat picture stays underneath for screen readers, and for anyone who wants it or whose phone can't draw the big one.
const LOOKS = [["stadium", "Stadium lights"], ["road", "Road to the trophy"], ["flat", "Simple"]], look = s => LOOKS.some(l => l[0] === s.bracket?.look) ? s.bracket.look : "stadium";
const SRC = (document.currentScript?.src || "").replace(/[^/]*$/, "") + "bracket3d.js?v=1", mem = { get:k => { try { return localStorage.getItem(k); } catch { return null; } }, set:(k, v) => { try { v ? localStorage.setItem(k, v) : localStorage.removeItem(k); } catch {} } };
let broke = false, loading = null; const pickd = {}, told = {};
const can = (() => { let y; return () => y ??= (() => { try { const g = document.createElement("canvas").getContext("webgl2"); g?.getExtension("WEBGL_lose_context")?.loseContext(); return !!g; } catch { return false; } })(); })();
const calm = () => window.Show?.on ? !Show.on() : !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
const three = s => !broke && !calm() && can() && (s.big ? s.big.look !== "flat" && s.big.cols?.[0]?.length >= 2 : look(s) !== "flat" && !!s.rounds[0]?.bracket && (s.teams || []).length >= 4);
const load3 = () => loading || (loading = new Promise((ok, no) => { if (window.PB1Bracket3D) return ok(); const e = document.createElement("script"); e.src = SRC; e.onload = () => ok(); e.onerror = no; document.head.appendChild(e); }).then(() => PB1Bracket3D.ready));
// The winners side of a bracket, round by round: { a, b, m, fin }, with null for nobody and undefined for not yet.
function grid(s) {
  if (conf(s).double) { const g = solve(s); return g.W.map(ks => ks.map(k => g[k])); }
  const one = slots(s, 1), lvs = Math.log2(one.length) + 1, have = Array.from({ length:lvs }, (_, i) => { const o = {}; slots(s, i + 1).forEach(m => { o[m.slot] = m; }); return o; }), winner = (l, i) => { const m = have[l]?.[i]; return m && (m.bye || done(m)) ? won(m) : undefined; };
  return have.map((_, l) => Array.from({ length:2 ** (lvs - 1 - l) }, (_, i) => { const m = have[l][i]; return m ? { a:m.a, b:m.bye ? null : m.b, m, fin:l === lvs - 1 } : { a:winner(l - 1, i * 2), b:winner(l - 1, i * 2 + 1) }; }));
}
// More than 16 teams? One part at a time: 16 teams to a section, and the last 16 on their own.
function parts(s, g) { const lvs = g.length; if (lvs <= 4) return null; const n = g[3].length; return { n, list:[...Array.from({ length:n }, (_, i) => [i, `Section ${i + 1}`]), ["end", "Final 16"]] }; }
function partOf(s, g, me) {
  const p = parts(s, g); if (!p) return null; const k = pickd[s.id]; if (k != null) return k; const end = g[g.length - 4]; if (end.every(o => o.a !== undefined && o.b !== undefined)) return "end";
  const has = t => me && (t || []).map(up).includes(up(me)), i = me ? g[0].findIndex(o => has(o.a) || has(o.b)) : -1; return i >= 0 ? i >> 3 : 0;
}
// An event run from the iPhone app sends its bracket ready to draw.
function dataApp(s, me) {
  const b = s.big, end = b.cols[b.cols.length - 4], at = b.cols.length <= 4 ? null : pickd[s.id] ?? (end.every(g => g.a != null && g.b != null) ? "end" : 0), cols = at == null ? b.cols : at === "end" ? b.cols.slice(-4) : [0, 1, 2, 3].map(l => b.cols[l].slice(at * (8 >> l), (at + 1) * (8 >> l)));
  const { cols:_, ids, ...rest } = b; return { ...rest, key:`${b.key}|${at ?? ""}`, title:at != null && at !== "end" ? `Section ${at + 1}` : b.title, labels:at == null ? b.labels : at === "end" ? b.labels.slice(-4) : b.labels.slice(0, 4), crown:b.crown && (at == null || at === "end"), me:me ? (ids || []).findIndex(t => t.map(up).includes(up(me))) : -1, games:cols.flat() };
}
function data3(s, { name, me, live }) {
  if (s.big) return dataApp(s, me);
  const all = grid(s), at = partOf(s, all, me), cut = at == null ? all : at === "end" ? all.slice(-4) : [0, 1, 2, 3].map(l => all[l].slice(at * (8 >> l), (at + 1) * (8 >> l))), dbl = !!conf(s).double, se = window.Next.series(s), names = [], ix = {}, sent = new Set(s.rounds.filter(r => r.sent || r.startedAt).flatMap(r => r.matches.map(m => m.id)));
  const idx = t => { if (t === null) return -1; if (!t) return null; const k = key(t); if (!(k in ix)) { ix[k] = names.length; names.push(name(t)); } return ix[k]; };
  (s.teams || []).forEach(idx);
  const games = cut.flat().map(o => {
    const a = idx(o.a), b = idx(o.b), bye = a === -1 || b === -1, m = bye ? null : o.m; if (!m) return { id:null, a, b, sa:null, sb:null, w:bye && (a >= 0 || b >= 0) ? (a === -1 ? 1 : 0) : null, live:false, wo:false, bye };
    const d = done(m), ser = o.fin && se.best > 1, p = d ? null : live?.(m), w = o.fin ? (se.winner ? (key(se.winner) === key(m.a) ? 0 : 1) : null) : d ? (+m.sa > +m.sb ? 0 : 1) : null;
    return { id:m.id, a, b, sa:ser ? se.wa : d ? +m.sa : p ? p.a : null, sb:ser ? se.wb : d ? +m.sb : p ? p.b : null, w, live:w == null && sent.has(m.id), wo:!!m.walkover, bye:false };
  });
  const own = me ? (s.teams || []).find(t => t.map(up).includes(up(me))) : null;
  return { key:`${s.id || ""}|${s.bracket?.key || ""}|${s.bracket?.redo || 0}|${at ?? ""}`, title:at != null && at !== "end" ? `Section ${at + 1}` : s.name || "Bracket", look:look(s), labels:dbl ? cut.map(c => head(s, all.flat().length ? plan(s).W[all.findIndex(x => x.includes(c[0]))][0] : "W1-0").replace(/^./, x => x.toUpperCase())) : cut.map(c => nameOf(2 * all[all.findIndex(x => x.includes(c[0]))].length).replace(/^Final$/, "The final")), names, me:own ? idx(own) : -1, crown:!dbl && (at == null || at === "end"), soft:dbl, games };
}
function tree(s, o) {
  css(); if (s.big) { told[s.id] = o; if (!three(s)) return ""; const n = s.big.cols.length > 4 ? s.big.cols[3].length : 0, at = n ? pickd[s.id] ?? (s.big.cols[s.big.cols.length - 4].every(g => g.a != null && g.b != null) ? "end" : 0) : null, say = t => t == null ? "To be decided" : t < 0 ? "Bye" : s.big.names[t]; return `<div class="b3w">${s.big.soft ? `<p class="b3n">Winners bracket. Lose here and you drop to the losers bracket.</p>` : ""}${n ? `<div class="b3p" role="group" aria-label="Part of the bracket">${[...Array.from({ length:n }, (_, i) => [i, `Section ${i + 1}`]), ["end", "Final 16"]].map(([k, t]) => `<button type="button" data-b3p="${k}" aria-pressed="${k === at}">${t}</button>`).join("")}</div>` : ""}<div class="b3" data-b3><span>Turning on the lights</span></div><div class="b3f">${s.big.cols.map((c, i) => `<h4>${o.esc(s.big.labels[i])}</h4><ul>${c.map(g => `<li>${o.esc(say(g.a))} ${g.sa ?? ""}, ${o.esc(say(g.b))} ${g.sb ?? ""}</li>`).join("")}</ul>`).join("")}</div></div>`; }
  if (!s.rounds[0]?.bracket) return ""; const p = picture(s, o), h = t => `<h4 class="cond bh">${t}</h4>`, small = (t, l) => l.length ? `${h(t)}<div class="bx">${l.map(x => x.h).join("")}</div>` : "";
  const more = `${small("3rd place", p.rest.filter(x => x.m.bronze))}${small("Second games", p.rest.filter(x => x.m.extra))}`, flat = p.l ? `${h("Winners bracket")}${p.w.html}${h("Losers bracket")}${p.l.html}` : `${p.w.html}${more}`; told[s.id] = o;
  if (!three(s)) return flat;
  const g = grid(s), ps = parts(s, g), at = partOf(s, g, o.me), simple = mem.get("pb1.brk") === "flat";
  return `<div class="b3w ${simple ? "flat" : ""}">${p.l ? `<p class="b3n">Winners bracket. Lose here and you drop to the losers bracket below.</p>` : ""}${ps ? `<div class="b3p" role="group" aria-label="Part of the bracket">${ps.list.map(([k, t]) => `<button type="button" data-b3p="${k}" aria-pressed="${k === at}">${t}</button>`).join("")}</div>` : ""}<div class="b3" data-b3><span>Turning on the lights</span></div>${p.l ? `<div class="b3x" aria-hidden="true">${h("Losers bracket")}${p.l.html}${p.w.html.includes("cup") ? "" : ""}</div>` : more ? `<div class="b3x" aria-hidden="true">${more}</div>` : ""}<div class="b3f">${flat}</div><button type="button" class="b3b" data-b3f>${simple ? "Show the big bracket" : "Show the simple bracket"}</button></div>`;
}
document.addEventListener("click", e => {
  const f = e.target.closest?.("[data-b3f]"), p = e.target.closest?.("[data-b3p]"); if (f) { const w = f.closest(".b3w"), on = !w.classList.contains("flat"); w.classList.toggle("flat", on); mem.set("pb1.brk", on ? "flat" : ""); f.textContent = on ? "Show the big bracket" : "Show the simple bracket"; if (now3) on ? settle(now3.root, now3.s) : show3(now3.root, now3.s); }
  if (p && now3) { pickd[now3.s.id] = p.dataset.b3p === "end" ? "end" : +p.dataset.b3p; p.parentNode.querySelectorAll("button").forEach(b => b.setAttribute("aria-pressed", b === p)); show3(now3.root, now3.s); }
});
let now3 = null;
function show3(root, s, tv) {
  const host = root?.querySelector("[data-b3]"); if (!host || host.closest(".flat")) return; now3 = { root, s };
  const go = () => { if (!host.isConnected) return; try { PB1Bracket3D.mount(host, { slow:() => { broke = true; fall(); } }); PB1Bracket3D.set(data3(s, told[s.id] || {})); } catch (e) { console.warn("bracket:", e); broke = true; fall(); } }, fall = () => { document.querySelectorAll(".b3w").forEach(w => { w.classList.add("flat", "only"); }); if (now3?.root?.isConnected && !now3.s.big) settle(now3.root, now3.s); };
  window.PB1Bracket3D ? go() : load3().then(go, () => { broke = true; fall(); });
}
// Something finished that the big bracket hasn't shown yet, or it's showing it right now.
const busy3 = () => !!window.PB1Bracket3D?.busy, count = s => s.rounds.reduce((n, r) => n + games(r).filter(done).length, 0); let counted = {};
const news = s => { const n = count(s), was = counted[s.id]; counted[s.id] = n; return three(s) && was != null && n > was; };
// For a TV: one picture at a time, with how many rows it has.
const tv = (s, o) => { css(); told[s.id] = o; if (s.big && !three(s)) return []; if (three(s)) { const l = !s.big && conf(s).double ? picture(s, { ...o, tv:true }).l : null; return [{ t:l ? "Winners bracket" : "Bracket", rows:8, html:`<div class="b3w tv3"><div class="b3" data-b3></div></div>`, big:true }, ...(l ? [{ t:"Losers bracket", ...l }] : [])]; } const p = picture(s, { ...o, tv:true }); return p.l ? [{ t:"Winners bracket", ...p.w }, { t:"Losers bracket", ...p.l }] : [{ t:"Bracket", ...p.w }]; };
// Slides each picture to the round being played, and keeps it where someone left it.
const kept = {};
function settle(root, s) { show3(root, s); root?.querySelectorAll(".brk").forEach((el, i) => { const n = +el.dataset.now, k = `${s.id}${i}`, col = el.querySelectorAll(".bl")[n]; el.scrollLeft = kept[k]?.n === n ? kept[k].x : Math.max(0, (col?.offsetLeft || 0) - 16); el.onscroll = () => { kept[k] = { n, x:el.scrollLeft }; }; }); }
const CSS = `.brk { overflow-x:auto; margin:0 -14px; padding:0 14px 6px; scrollbar-width:thin; } .bw { display:flex; min-width:max-content; position:relative; } .bl { width:clamp(178px,46vw,230px); display:flex; flex-direction:column; flex:none; } .bl h4, .bh { margin:0 0 6px; font-size:15px; color:var(--dim); } .bh { margin-top:14px; }
.bg { flex:1; display:flex; flex-direction:column; } .bc { flex:1; display:flex; align-items:center; position:relative; padding:5px 22px 5px 0; } .bl:last-child .bc { padding-right:0; } .bm { width:100%; background:var(--p3,#101016); border:1px solid var(--line,#33333f); border-radius:var(--r6,6px); overflow:hidden; position:relative; } .bm.wait, .bm.bye { opacity:.62; } .bm.on { border-color:var(--red); } .bm.cup { border-color:#ffc933; border-width:2px; }
.bs { display:grid; grid-template-columns:20px minmax(0,1fr) auto; gap:5px; align-items:center; padding:6px 9px; font-weight:700; font-size:15px; line-height:1.2; min-height:32px; } .bs + .bs { border-top:1px solid var(--line,#26262f); } .bs i { font-style:normal; font-size:12px; color:var(--dim); font-weight:600; } .bs span { overflow:hidden; text-overflow:ellipsis; white-space:nowrap; } .bs b { font-variant-numeric:tabular-nums; } .bs .q { color:var(--dim); font-weight:500; } .bs.w span, .bs.w b { color:var(--lime); } .bs.l span:not(.q), .bs.l b { opacity:.6; } .bs.me { box-shadow:inset 4px 0 0 var(--lime); }
.bl:not(:last-child) .bc::after { content:""; position:absolute; right:10px; width:11px; border:2px solid var(--line2,#4a4a5a); border-left:0; } .bl:not(:last-child) .bc:nth-child(odd)::after { top:50%; bottom:0; border-bottom:0; } .bl:not(:last-child) .bc:nth-child(even)::after { bottom:50%; top:0; border-top:0; } .bl + .bl .bc::before { content:""; position:absolute; left:-11px; width:11px; top:50%; border-top:2px solid var(--line2,#4a4a5a); }
.bl.st .bc::after { width:22px !important; right:-1px !important; top:50% !important; bottom:auto !important; border:0 !important; border-top:2px solid var(--line2,#4a4a5a) !important; } .bl.st + .bl .bc::before { display:none; } .bc.no::after, .bc.no::before { visibility:hidden; }
.bx { display:grid; grid-template-columns:repeat(auto-fill,minmax(200px,1fr)); gap:8px; }
html[data-look=championship] .brk { --line2:#a9b8cf; }
.tv .brk { flex:1; min-height:0; margin:1vmin 0 0; padding:0; overflow:hidden; } .tv .bw { height:100%; min-width:0; } .tv .bl { flex:1; width:auto; min-width:0; } .tv .bl h4 { font-size:2.6vmin; } .tv .bc { padding-top:.4vmin; padding-bottom:.4vmin; } .tv .bs { font-size:var(--bf,2.4vmin); min-height:0; padding:.55em .5em; grid-template-columns:1.3em minmax(0,1fr) auto; } .tv .bs i { font-size:.75em; } .tv .bh, .tv .bx { display:none; }`;
const CSS3 = `.b3w { position:relative; } .b3 { position:relative; width:100%; aspect-ratio:9/16; max-height:86vh; max-height:86svh; border-radius:18px; overflow:hidden; background:radial-gradient(90% 50% at 50% 45%,#2a1d0c,#050506 70%); } .b3 > span { position:absolute; inset:46% 0 auto; text-align:center; color:#ffd58a; font-weight:600; font-size:16px; } .b3s { position:absolute; inset:0; touch-action:pan-y; } .b3s canvas { position:absolute; inset:0; width:100%; height:100%; display:block; touch-action:pan-y; }
.b3w { container-type:inline-size; } @container (min-width:560px) { .b3 { aspect-ratio:16/10; } } .b3f { position:absolute; width:1px; height:1px; overflow:hidden; clip-path:inset(50%); } .b3w.flat .b3, .b3w.flat .b3x, .b3w.flat .b3n, .b3w.flat .b3p, .b3w.only .b3b { display:none; } .b3w.flat .b3f { position:static; width:auto; height:auto; overflow:visible; clip-path:none; }
.b3b { display:block; margin:10px auto 0; background:none; border:0; color:var(--dim,#b9bed0); font:600 15px Barlow,sans-serif; text-decoration:underline; text-underline-offset:3px; min-height:44px; padding:0 14px; cursor:pointer; } .b3n { margin:0 0 10px; font-size:15px; color:var(--dim); } .b3p { display:flex; gap:8px; overflow-x:auto; margin:0 0 10px; } .b3p button { flex:none; min-height:44px; padding:0 14px; border-radius:12px; border:2px solid var(--line2,#4a4a5a); background:none; color:inherit; font:700 15px Barlow,sans-serif; cursor:pointer; } .b3p button[aria-pressed=true] { border-color:#ffd58a; color:#ffd58a; } html[data-look=championship] .b3p button[aria-pressed=true] { border-color:#1c4fd6; color:#1c4fd6; }
.tv3 { flex:1; min-height:0; display:flex; container-type:normal; } .tv3 .b3 { aspect-ratio:auto; flex:1; max-height:none; height:auto; border-radius:2vmin; }`;
let styled = false; const css = () => { if (styled) return; styled = true; const el = document.createElement("style"); el.textContent = CSS + CSS3; document.head.appendChild(el); };
const short = t => t.replace(/^Round (\d+)/, "R$1").replace("Quarterfinals", "QF").replace("Semifinals", "Semis").replace("Semifinal ", "Semi ").replace("Round of ", "R").replace(" · Part ", " P").replace("Second games", "2nd games");
window.Bracket = { LOOKS, look, three, news, data3, tvsettle:show3, get busy3() { return busy3(); }, is:s => s?.format === "bracket", first, grow, redo, rank, where, tree, tv, settle, short, order, name:nameOf,
  isDouble:s => s?.format === "bracket" && !!s.bracket?.double, out:(s, t) => { const k = rank(s, []), i = k.rows.findIndex(r => key(r.ids) === key(t)); return i >= 0 && k.places[i] > 1; } };
})();
