// Start an event over: same players, courts and links, none of the scores or check-ins. Asks twice.
// Every game gets a new id, and the time is marked, so a score or check-in from before can't come back from anyone's phone.
window.PB1Restart = (() => {
const strip = r => { const { startedAt, sentAt, redo, playoff, ...k } = r; return k; };
// The rounds as they were at the start. Hand-made changes to who plays with who are kept, as long as everybody's still in them.
function rounds(s, t) {
  const count = Math.max(1, s.rounds.filter(r => !r.playoff && (r.session || 1) === 1).length), ids = s.players.map(p => p.id);
  if (s.format === "bracket") return t.bracket(s);
  if (t.ladder(s)) return [t.ladderFirst(s)];
  const plan = s.rounds.filter(r => !r.playoff && (r.session || 1) === 1), first = new Set((plan[0]?.matches || []).flatMap(m => [...m.a, ...(m.b || [])]));
  if (plan.length && ids.every(i => first.has(i)) && plan.every(r => r.matches.every(m => [...m.a, ...(m.b || [])].every(i => ids.includes(i)))))
    return plan.map(r => ({ ...strip(r), id: t.uid(), sent: false, startedAt: null, extra: 0, matches: r.matches.map(m => ({ id: t.uid(), court: m.court, a: [...m.a], b: [...(m.b || [])], ...(m.bye ? { bye: true } : { sa: null, sb: null }) })) }));
  return s.format === "league" ? t.week({ ...s, rounds: [] }, ids, count) : t.build({ format: s.format, ids, teams: s.teams, courts: s.courts, firstCourt: s.firstCourt, courtNums: s.courtNums, rounds: count });
}
function apply(s, mark, t) { s.rounds = rounds(s, t); s.finished = false; s.restarted = mark; delete s.table; delete s.here; return s; }

function ask({ ev, esc, checked, onYes, onCopy }) {
  const games = ev.rounds.flatMap(r => r.matches.filter(m => !m.bye && m.sa != null && m.sb != null)).length, n = (k, w) => `${k} ${w}${k === 1 ? "" : "s"}`;
  const gone = [games ? n(games, "score") : "", checked ? n(checked, "check-in") : "", ev.format !== "bracket" && ev.rounds.some(r => r.playoff) ? "the playoffs" : "", ev.finished ? "the recap" : ""].filter(Boolean);
  const list = gone.length > 1 ? `${gone.slice(0, -1).join(", ")} and ${gone[gone.length - 1]}` : gone[0] || "anything already sent to players";
  const d = document.createElement("dialog"); d.className = "sheetd"; d.setAttribute("aria-labelledby", "rsh"); document.body.appendChild(d); let step = 1, at = 0;
  const close = () => { d.close?.(); d.remove(); };
  const draw = () => {
    at = Date.now();
    d.innerHTML = step === 1 ? `<h2 class="disp" id="rsh">Restart ${esc(ev.name)}?</h2>
        <p style="margin:0 0 10px"><b>Clears:</b> ${esc(list)}.</p><p style="margin:0"><b>Keeps:</b> players, courts, settings, your PIN, and the same check-in code and links.</p>
        <p class="muted small" style="margin:12px 0 0">Everyone checks in again.</p>
        <button class="btn" id="rsn">Restart this event</button>${games ? `<button class="btn ghost" id="rsc">Keep it and make a new one</button><p class="small muted" style="margin:8px 0 0">Same players in a new event. These scores stay.</p>` : ""}<button class="btn ghost" id="rsx">Cancel</button>`
      : `<h2 class="disp" id="rsh">Are you sure?</h2><p style="margin:0">This clears ${esc(list)} for everyone.</p>
        <button class="btn ghost" id="rsx">No, go back</button><button class="btn red" id="rsy">Yes, clear it and restart</button>`;
    const q = s => d.querySelector(s); q("#rsx").onclick = close;
    if (q("#rsn")) q("#rsn").onclick = () => { step = 2; draw(); q("#rsx").focus(); }; if (q("#rsc")) q("#rsc").onclick = () => { close(); onCopy(); };
    // A fast double tap on the first screen can't answer the second one.
    if (q("#rsy")) q("#rsy").onclick = async () => { if (Date.now() - at < 700) return; q("#rsy").disabled = true; q("#rsy").textContent = "Restarting…"; if (await onYes()) close(); else { q("#rsy").disabled = false; q("#rsy").textContent = "Yes, clear it and restart"; } };
  };
  d.addEventListener("cancel", e => { e.preventDefault(); close(); }); draw(); d.showModal?.(); d.querySelector("#rsx").focus();
}
return { ask, apply, rounds };
})();
