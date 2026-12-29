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
