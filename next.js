// The next round goes out by itself. When every game in a round has a score, everyone gets their next court.
//
// The organizer's page writes it down. Players' and watchers' pages work out the same thing from the same scores,
// so nobody's left waiting while the organizer's phone is in a pocket.
(() => {
"use strict";
const up = x => String(x || "").toUpperCase(), done = m => m.sa != null && m.sb != null;
const games = r => r.matches.filter(m => !m.bye && !m.skipped && (m.b || []).length);
const on = st => !!st && st.source === "web" && !st.finished && st.auto !== false;
window.Next = {
  on,
  // Formats where partners stay together all event, so teams are ranked, not players.
  teams: f => f === "fixed" || f === "drop" || f === "bracket",
  // The standings leave out the playoffs. In a bracket, every game is one.
  counts: st => st.format === "bracket" ? st.rounds : st.rounds.filter(r => !r.playoff),
  // Everything the scores so far lead to, even if the organizer's phone has been asleep for a few rounds.
  catchUp(st, rows) { for (let i = 0; i < 40; i++) { Next.fill(st, rows); if (!Next.grow(st)) break; } st.rounds.forEach((r, i) => { if (on(st) && i && !r.sent && games(r).some(done)) { r.sent = true; r.sentAt = games(st.rounds[i - 1]).map(m => m.scored).filter(Boolean).sort().pop() || st.updated; } }); for (let i = 0; i < 40 && Next.send(st); i++); return st; },
  // Players' scores fill games that don't have one yet. The first score in wins, and the organizer's always stays.
  fill(st, rows) {
    if (!st || st.source !== "web" || st.finished) return st;
    const all = {}; st.rounds.forEach(r => r.matches.forEach(m => all[up(m.id)] = m));
    (rows || []).forEach(row => {
      const m = all[up(row.match)], p = row.payload, who = up(row.player); if (!m || done(m) || !p || p.mine == null || p.theirs == null) return;
      const onA = m.a.map(up).includes(who); m.sa = +(onA ? p.mine : p.theirs); m.sb = +(onA ? p.theirs : p.mine); m.by = p.by; m.scored = row.created_at;
    });
    return st;
  },
  // ── Playoffs ──
  // A playoff round carries its own rules: { stage:"semi"|"final", best, game, target, winBy, court, bronze }.
  // The next game of a series, or the final after the semifinals, makes itself. Its ids come from the game before,
  // so every phone that works it out gets the same ones.
  grow(st) {
    if (!st || st.source !== "web" || st.finished) return null;
    if (st.format === "bracket" && st.rounds[st.rounds.length - 1]?.playoff?.stage !== "final") return window.Bracket ? Bracket.grow(st) : null;
    const last = st.rounds[st.rounds.length - 1], p = last?.playoff; if (!p || !games(last).length || !games(last).every(done)) return null;
    const win = m => (+m.sa > +m.sb ? m.a : m.b), lose = m => (+m.sa > +m.sb ? m.b : m.a), step = (id, n) => id.slice(0, -2) + ((parseInt(id.slice(-2), 16) + n) % 256).toString(16).padStart(2, "0").toUpperCase();
    const redo = (last.redo || 0) * 16, make = (title, plan, list) => { const r = { id:step(last.id, 1 + redo), title, sent:false, startedAt:null, extra:0, playoff:plan, matches:list.map(([court, a, b, x], i) => ({ id:step(games(last)[0].id, 3 + i + redo), court, a:[...a], b:[...b], sa:null, sb:null, ...(x || {}) })) }; if (last.session) r.session = last.session; st.rounds.push(r); return r; };
    if (p.stage === "semi") {
      const [x, y] = games(last).filter(m => !m.bronze); if (!y) return null; const other = [x.court, y.court].find(c => c !== p.court) ?? p.court;
      return make(p.best > 1 ? "Final · Game 1" : "Final", { ...p, stage:"final", game:1 }, [[p.court, win(x), win(y)], ...(p.bronze ? [[other, lose(x), lose(y), { bronze:true, game:"3rd place" }]] : [])]);
    }
    const s = Next.series(st); if (s.winner) return null;
    // Double elimination: the undefeated team lost the final, so each has one loss. One more game settles it.
    if (p.double && s.reset) { if (p.reset) return null; const m = games(last).find(m => !m.bronze); return make("Final · Deciding game", { ...p, game:p.game + 1, reset:true }, [[m.court, m.a, m.b, { n:"F2" }]]); }
    if (p.best < 2) return null;
    const m = games(last).find(m => !m.bronze); return make(`Final · Game ${p.game + 1}`, { ...p, game:p.game + 1, bronze:false }, [[m.court, m.a, m.b]]);
  },
  // A score was fixed and someone else won: the playoff games after it are set up again.
  redo(st, id, before) {
    if (st.format === "bracket" && !st.rounds.some(r => r.playoff?.stage === "final" && r.matches.some(m => m.id === id))) return window.Bracket?.redo(st, id, before);
    const i = st.rounds.findIndex(r => r.playoff && r.matches.some(m => m.id === id)), m = i >= 0 && st.rounds[i].matches.find(m => m.id === id); if (!m || before == null || i === st.rounds.length - 1 || before === (+m.sa > +m.sb)) return;
    st.rounds = st.rounds.slice(0, i + 1); st.rounds[i].redo = (st.rounds[i].redo || 0) + 1;
  },
  // Where the final stands: games won by each side, and who took it.
  series(st) {
    const l = st.rounds.filter(r => r.playoff?.stage === "final"), dbl = !!l[0]?.playoff.double, out = { best:l[0]?.playoff.best || 1, a:null, b:null, wa:0, wb:0, winner:null, loser:null, third:null, fourth:null, scores:[] };
    l.forEach(r => games(r).forEach(m => { if (m.extra) return; if (r.playoff.reset) { out.decider = m; return; } if (m.bronze) { if (done(m)) { const w = +m.sa > +m.sb; out.third = w ? m.a : m.b; out.fourth = w ? m.b : m.a; } return; } out.a = out.a || m.a; out.b = out.b || m.b; if (!done(m)) return; out.scores.push(`${m.sa}–${m.sb}`); +m.sa > +m.sb ? out.wa++ : out.wb++; }));
    const need = Math.ceil(out.best / 2); if (out.wa >= need) [out.winner, out.loser] = [out.a, out.b]; else if (out.wb >= need) [out.winner, out.loser] = [out.b, out.a];
    if (dbl && out.winner === out.b && out.b) { const m = out.decider; out.winner = out.loser = null; out.reset = true; if (m && done(m)) { [out.winner, out.loser] = +m.sa > +m.sb ? [m.a, m.b] : [m.b, m.a]; out.reset = `${m.sa}–${m.sb}`; out.scores.push(out.reset); } }
    return out;
  },
  // Dots for games won in a best of 3 or 5, for the team `ids`.
  pips(st, r, ids) {
    if (!r?.playoff || r.playoff.reset || r.playoff.stage !== "final" || r.playoff.best < 2) return ""; const s = Next.series(st), key = l => [...(l || [])].map(up).sort().join(), n = key(ids) === key(s.a) ? s.wa : key(ids) === key(s.b) ? s.wb : -1;
    return n < 0 ? "" : `<span class="pips" aria-label="${n} won">${Array.from({ length:Math.ceil(s.best / 2) }, (_, i) => `<i class="${i < n ? "on" : ""}"></i>`).join("")}</span>`;
  },
  // Words for the walkout. `name` turns ids into a name.
  walkout(st, r, m, name) {
    const s = Next.series(st), p = r.playoff, team = l => l.map(name).join(" & "), need = Math.ceil(p.best / 2), last = p.stage === "final" && !m.bronze && p.best > 1 && s.wa === need - 1 && s.wb === need - 1;
    return { title:p.reset ? "One more game" : m.bronze ? "For third" : p.stage === "semi" ? "Semifinal" : p.best > 1 && p.game > 1 ? `Game ${p.game}` : "The final", us:team(m.a), them:team(m.b), court:m.court, small:`To ${p.target}, win by ${p.winBy}`,
      sub:p.reset ? "One loss each. Winner takes it all" : p.double && (p.best < 2 || p.game === 1) ? `${team(m.a)} haven't lost yet` : p.double && last ? "The big one" : m.bronze ? "One game for the podium" : p.stage === "semi" ? "Win and you're in the final" : last ? "Winner takes it all" : p.best > 1 ? (p.game > 1 ? `Series ${Math.max(s.wa, s.wb)}–${Math.min(s.wa, s.wb)}` : `Best of ${p.best}`) : "Winner takes it all" };
  },
  // Does the next point win the whole thing for the side holding `ids`?
  clinch(st, r, m, ids) { if (r?.playoff?.stage !== "final" || m.bronze) return false; if (r.playoff.reset) return true; const s = Next.series(st), need = Math.ceil(r.playoff.best / 2), onA = m.a.map(up).includes(up(ids)); return (onA || !r.playoff.double) && (onA ? s.wa : s.wb) === need - 1; },
  // Standings with the playoff teams on top, in the order they finished. `rows` have ids.
  rank(st, rows) {
    if (st.format === "bracket" && window.Bracket) return Bracket.rank(st, rows);
    const s = st.rounds.some(r => r.playoff) ? Next.series(st) : null; if (!s?.winner) return { rows, places:rows.map((_, i) => i + 1), podium:rows.slice(0, 3).map(r => r.ids), champs:null };
    const semi = st.rounds.filter(r => r.playoff?.stage === "semi").flatMap(r => games(r).filter(done).map(m => (+m.sa > +m.sb ? m.b : m.a))).sort((x, y) => { const at = t => Math.min(...t.map(i => rows.findIndex(r => r.ids.includes(i)))); return at(x) - at(y); });
    const order = [s.winner, s.loser, ...(s.third ? [s.third, s.fourth] : semi)], of = r => order.findIndex(t => r.ids.some(i => t.includes(i))), top = [], places = [];
    order.forEach((t, k) => rows.filter(r => of(r) === k).forEach(r => { top.push(r); places.push(k + 1); }));
    const rest = rows.filter(r => of(r) < 0); rest.forEach((_, i) => places.push(top.length + i + 1));
    const third = order[2] || rest[0]?.ids; return { rows:[...top, ...rest], places, podium:[s.winner, s.loser, ...(third ? [third] : [])], champs:s.winner, series:s };
  },
  // People who are out (out.js) leave the table: anyone who never showed, or whose results the organizer took off.
  shown(st, rows) { const off = new Set(Object.entries(st.out || {}).filter(([, x]) => x.why === "noshow" || x.games !== "keep").map(([i]) => up(i))); return off.size ? rows.filter(r => r.ids.length > 1 ? r.w + r.l > 0 || !r.ids.some(i => off.has(up(i))) : !off.has(up(r.ids[0]))) : rows; },
  // Two phones in the same game say different scores: every version, newest from each player, until the organizer picks one.
  // null when there's nothing to settle. The first score stays in the standings meanwhile.
  clash(st, rows, m) {
    if (!st || st.finished || !done(m) || m.walkover || m.sure) return null; const last = {}, a = m.a.map(up), b = (m.b || []).map(up);
    (rows || []).forEach(r => { const p = r.payload, who = up(r.player), onA = a.includes(who); if (up(r.match) !== up(m.id) || !p || p.mine == null || p.theirs == null || !onA && !b.includes(who)) return; last[who] = { a:+(onA ? p.mine : p.theirs), b:+(onA ? p.theirs : p.mine), by:p.by || "A player" }; });
    const said = {}; [{ a:+m.sa, b:+m.sb, by:null }, ...Object.values(last)].forEach(x => { const k = x.a + "-" + x.b; (said[k] = said[k] || { a:x.a, b:x.b, by:[] }); if (x.by) said[k].by.push(x.by); }); const l = Object.values(said); l.forEach(x => { if (!x.by.length && m.by) x.by.push(m.by); });
    return l.length > 1 ? l : null;
  },
  clashes(st, rows) { return !st || st.source !== "web" ? [] : st.rounds.flatMap((r, i) => games(r).map(m => ({ i, r, m, said:Next.clash(st, rows, m) })).filter(x => x.said)); },
  // Sends the next round if the one before it just finished. The first round, and each new week, still waits for a tap.
  send(st) {
    if (!on(st)) return null;
    const i = st.rounds.findIndex(r => games(r).some(m => !done(m))), r = st.rounds[i], last = st.rounds[i - 1];
    if (!r || !last || r.sent || (r.session || 1) !== (last.session || 1)) return null;
    r.sent = true; r.sentAt = games(last).map(m => m.scored).filter(Boolean).sort().pop() || st.updated || new Date().toISOString();
    return r;
  },
};
})();
