// Before Round 1: a pop-up with the first pairings and one button that sends them. It comes up when everyone has checked in,
// and again at start time if nothing has gone out (plenty of groups never check in). "Not yet" leaves a reminder on every tab.
// Sending never starts the clock.
window.PB1Ready = api => {
"use strict";
const { $, esc, store, toast } = api, KEY = "pb1.run.ready", MIN = 60000; let box = null, bar = 0;
const redoes = s => (s.format === "rotating" || s.format === "league") && !s.rounds.some(r => r.sent || r.playoff || r.matches.some(m => m.sa != null)), inGames = s => new Set(s.rounds.flatMap(r => r.matches).flatMap(m => [...m.a, ...(m.b || [])]));
const waiting = () => { const ev = api.ev(); return !!ev && api.mine() && !ev.finished && ev.rounds.length > 0 && !ev.rounds.some(r => r.sent || api.playable(r).some(m => m.sa != null)) && api.playable(ev.rounds[0]).length > 0; };
const left = () => { const ev = api.ev(), g = inGames(ev); return ev.players.filter(p => !g.has(p.id)); };
const said = () => { const v = store.get(KEY); return v?.id === api.ev().id && v.restarted === (api.ev().restarted || null) ? v : { id: api.ev().id, restarted: api.ev().restarted || null }; }, tell = o => store.set(KEY, { ...said(), ...o });
const start = () => +new Date(api.ev().date), late = () => { const d = Date.now() - start(); return d >= 0 && d < 12 * 3600e3; };
const fresh = () => Date.now() - Math.max(said().made || 0, +new Date(api.ev().restarted || 0)) < 5 * MIN;        // just made or restarted: let people check in first
function close() { box?.remove(); box = null; document.removeEventListener("keydown", key); } const key = e => { if (e.key === "Escape") no(); };
function no() { close(); tell({ later: Date.now() }); api.render(); }
function open(why) {
  if (!waiting()) return; close(); document.querySelectorAll(".toast").forEach(x => x.remove()); window.Playoff?.css?.(); const ev = api.ev(), r = ev.rounds[0], ids = api.here(), out = ev.players.filter(p => !ids.has(p.id)), nm = i => ev.players.find(p => p.id === i)?.name || "?", all = !out.length, some = ids.size > 0, bye = r.matches.filter(m => m.bye).flatMap(m => m.a), extra = left(), can = redoes(ev);
  box = document.createElement("div"); box.className = "po rdy"; box.innerHTML = `<div role="dialog" aria-modal="true" aria-label="Send ${esc(r.title)}"><h2 class="disp" tabindex="-1">${all ? "Everyone's here" : why === "time" ? "It's game time" : `Send ${esc(r.title)}?`}</h2>
    <p class="nt">${all ? "Send the first pairings so players can find their courts." : why === "time" ? `${esc(r.title)} hasn't been sent, so players can't see their courts yet.` : "Players see their court, partner and opponents on their phones."}</p>
    <div class="rl">${api.playable(r).slice().sort((a, b) => a.court - b.court).map(m => `<div class="rc"><b class="disp"><small>Court</small>${esc(m.court)}</b><span><i>${esc(m.a.map(nm).join(" & "))}</i><em>vs</em><i>${esc(m.b.map(nm).join(" & "))}</i></span></div>`).join("")}</div>
    ${bye.length ? `<p class="nt">Sitting out first: ${esc(bye.map(nm).join(", "))}</p>` : ""}
    ${some && !all ? `<p class="nt">Not checked in yet: <b>${esc(out.map(p => p.name).join(", "))}</b></p>` : ""}
    ${api.noPhone().length ? `<p class="nt">Tell in person, not on a phone: <b>${esc(api.noPhone().map(p => { const m = api.playable(r).find(m => [...m.a, ...m.b].includes(p.id)); return p.name + (m ? ` (court ${m.court})` : ""); }).join(", "))}</b></p>` : ""}
    ${extra.length ? `<div class="rx"><p class="nt"><b>${esc(extra.map(p => p.name).join(", "))}</b> ${extra.length > 1 ? "aren't" : "isn't"} in any game yet.</p>${can ? `<button class="btn ghost" data-r="redo">Redo the pairings with everyone</button>` : ""}</div>` : ""}
    <button class="btn" data-r="send">Send to everyone's phones</button>
    <p class="nt c">${ev.timed ? `This doesn't start the ${ev.timed} minute clock. You start that when people are on their courts.` : "This only shows people where to go. Play starts when you say so."}</p>
    <div class="grid2"><button class="btn ghost" data-r="edit">Change pairings</button><button class="btn ghost" data-r="no">Not yet</button></div></div>`;
  document.body.append(box); document.addEventListener("keydown", key); tell({ [why || "asked"]: Date.now() }); box.querySelector("h2").focus({ preventScroll: true });
  box.onclick = async e => { const b = e.target.closest("[data-r]"), k = b?.dataset.r; if (!k) return; if (k === "no") return no(); if (k === "edit") { close(); tell({ later: Date.now() }); api.courts(); return toast("Tap a name to swap that player"); }
    if (k === "redo") { b.disabled = true; await redo(); return open(why); }
    if (k === "send") { b.disabled = true; b.textContent = "Sending…"; const ok = await api.send(); if (ok) { close(); api.courts(); } else if (box) { b.disabled = false; b.textContent = "Send to everyone's phones"; } } };
}
const redo = () => api.change(s => { if (!redoes(s)) return; const n = s.rounds.length, ids = s.players.map(p => p.id); s.rounds = []; s.rounds = s.format === "league" ? api.week(s, ids, n) : api.build({ format: s.format, ids, teams: s.teams, courts: Math.max(1, Math.min(s.courts, Math.floor(ids.length / 4))), firstCourt: s.firstCourt, courtNums: s.courtNums, rounds: n }); }, "New pairings, with everyone in");
return {
  open, redo, waiting, made: () => tell({ made: Date.now() }), canRedo: () => waiting() && redoes(api.ev()),
  // After every refresh.
  check() {
    if (api.practice) return;                                          // the practice event has its own guide
    if (!waiting()) { if (box) close(); return; } if (box || document.querySelector(".po") || document.hidden || window.Show?.busy?.() || /^(INPUT|SELECT|TEXTAREA)$/.test(document.activeElement?.tagName)) return;
    const s = said(), n = api.here(), all = api.ev().players.every(p => n.has(p.id)); if (all && !s.all) return open("all"); if (late() && !fresh() && !s.time && !(s.all && Date.now() - s.all < 5 * MIN)) return open("time");
    const now = late() ? 1 : 0; if (now !== bar) { bar = now; api.render(); }
  },
  // The reminder on every tab but Courts, which has its own Send button.
  bar(tab) { if (api.practice || !waiting() || tab === "courts") return ""; const s = said(), n = api.here().size; bar = late() ? 1 : 0; return s.later || late() || n >= api.ev().players.length / 2 ? `<button class="rbar" id="rbar"><span><b>${esc(api.ev().rounds[0].title)} hasn't been sent</b><small>Players can't see their courts yet</small></span><i class="disp">Review and send</i></button>` : ""; }
};
};
