// Someone didn't show up, or left early. Their games stop counting, and nobody they were paired with pays for it.
//
// s.out = { PLAYER: { why:"noshow"|"left", games:"void"|"keep"|"hide" } }
//   void: every game they were down for counts for nobody.   keep: everything stands.   hide: only they leave the standings.
// A game that doesn't count is a walkover (every page and the app already leave those out) that remembers who was missing
// (m.out) and the score it had (m.was), so it can all be put back.
(() => {
"use strict";
const up = x => String(x || "").toUpperCase(), done = m => m.sa != null && m.sb != null, real = m => !m.bye && !m.skipped && (m.b || []).length;
const has = (m, id) => [...m.a, ...(m.b || [])].map(up).includes(up(id));
function strike(m, id, by) {
  if (m.walkover && m.out?.map(up).includes(up(id))) return false;
  if (!m.walkover && done(m)) m.was = { sa:m.sa, sb:m.sb, by:m.by, scored:m.scored };
  if (!m.walkover) { const onA = m.a.map(up).includes(up(id)); m.sa = onA ? 0 : 1; m.sb = onA ? 1 : 0; m.scored = new Date().toISOString(); m.by = by || "Organizer"; }
  m.walkover = true; m.out = [...(m.out || []), id]; return true;
}
function restore(m) { const w = m.was; ["walkover", "out", "was", "by", "scored", "sure"].forEach(k => delete m[k]); m.sa = m.sb = null; if (w) Object.assign(m, w); }
// Only games that are over, or on people's phones already. The rounds after that are drawn again without them.
// In a league that's this week's; the weeks before stand.
const week = s => s.format === "league" ? Math.max(1, ...s.rounds.map(r => r.session || 1)) : 0;
const theirs = (s, id) => s.rounds.filter(r => !r.playoff && !r.bracket && (!week(s) || (r.session || 1) === week(s))).flatMap(r => r.matches.filter(m => real(m) && has(m, id)).map(m => ({ r, m })));
function mark(s, id, why, games, by) {
  if (s.out?.[id]) clear(s, id);
  s.out = { ...(s.out || {}), [id]:{ why, games } }; let n = 0;
  theirs(s, id).forEach(({ r, m }) => { if (games === "void" ? r.sent || done(m) : r.sent && !done(m)) n += strike(m, id, by) ? 1 : 0; });
  return n;
}
function clear(s, id) {
  if (s.out) { delete s.out[id]; if (!Object.keys(s.out).length) delete s.out; }
  theirs(s, id).forEach(({ m }) => { if (!m.walkover || !m.out?.map(up).includes(up(id))) return; m.out = m.out.filter(x => up(x) !== up(id)); if (!m.out.length) restore(m); });
}

const CSS = `.osheet .who { display:grid; grid-template-columns:1fr 1fr; gap:8px; margin-top:14px; } .osheet .who button, .osheet .opt { background:var(--steel,#26263a); color:var(--tx,#fff); border-radius:var(--r12,12px); min-height:56px; padding:10px 14px; font:inherit; font-size:18px; font-weight:700; text-align:left; } .osheet .opt { display:block; width:100%; margin-top:10px; } .osheet .opt small { display:block; font-weight:500; font-size:15px; line-height:1.35; margin-top:3px; color:var(--dm2,#d5d5de); }
.osheet .opt.on { background:var(--lime); color:var(--ol,#0a0a0f); } .osheet .opt.on small { color:inherit; } .osheet ul { margin:12px 0 0; padding:0; list-style:none; } .osheet li { padding:8px 0; border-top:1px solid rgba(255,255,255,.14); font-size:16px; } .osheet li b { font-weight:700; }`;
let css = false;
// api: { ev(), change(fn, note), esc, toast, by(), assist }
function sheet(api, html, label) {
  if (!css) { css = true; const st = document.createElement("style"); st.textContent = CSS; document.head.append(st); }
  document.querySelector(".osheet")?.remove(); const d = document.createElement("dialog"); d.className = "sheetd osheet"; d.setAttribute("aria-label", label); d.innerHTML = html; document.body.append(d);
  d.shut = () => { d.close?.(); d.remove(); }; d.addEventListener("cancel", e => { e.preventDefault(); d.shut(); }); d.querySelectorAll("[data-shut]").forEach(b => b.onclick = d.shut); d.showModal?.(); return d;
}
const CANCEL = `<button class="btn ghost" data-shut style="background:transparent">Cancel</button>`, first = n => n.split(" ")[0], many = (n, w) => `${n} ${w}${n === 1 ? "" : "s"}`;
const P = (s, id) => s.players.find(p => up(p.id) === up(id))?.name || "?";

// From a game: who's missing?
function game(api, id) {
  const s = api.ev(), m = s.rounds.flatMap(r => r.matches).find(m => m.id === id); if (!m) return;
  const d = sheet(api, `<h2 class="disp">Who didn't show?</h2><p class="muted" style="margin:0">Tap the player who's missing. The others in this game don't get a loss.</p><div class="who">${[...m.a, ...m.b].map(i => `<button data-p="${api.esc(i)}">${api.esc(P(s, i))}</button>`).join("")}</div>${CANCEL}`, "Who didn't show?");
  d.querySelectorAll("[data-p]").forEach(b => b.onclick = () => { d.shut(); after(api, b.dataset.p, id); });
}
function after(api, pid, mid) {
  const { esc } = api, s = api.ev(), n = first(P(s, pid)), old = theirs(s, pid).filter(x => done(x.m) && !x.m.out?.includes(pid) && x.m.id !== mid).length;
  const d = sheet(api, `<h2 class="disp">Is ${esc(n)} still coming?</h2>
    <button class="opt" data-w="one">Maybe, skip just this game<small>It won't count for anyone. ${esc(n)} stays in the next rounds.</small></button>
    <button class="opt" data-w="all">No, take ${esc(n)} out<small>None of ${esc(n)}'s games count for anyone${old ? `, including ${many(old, "earlier one")}` : ""}. ${api.draws() ? "The rounds left are drawn again without them." : ""}</small></button>${CANCEL}`, "Is the player still coming?");
  d.querySelectorAll("[data-w]").forEach(b => b.onclick = () => { d.shut(); b.dataset.w === "all" ? take(api, pid, "noshow", "void") : api.change(x => { const m = x.rounds.flatMap(r => r.matches).find(m => m.id === mid); if (m && !m.walkover) strike(m, pid, api.by()); }, "This game won't count for anyone"); });
}
// From the player list: didn't show, left early, or back again.
function player(api, pid) {
  const { esc } = api, s = api.ev(), n = first(P(s, pid)), now = s.out?.[pid], played = theirs(s, pid).filter(x => done(x.m) && !x.m.walkover || x.m.was);
  const list = played.length ? `<ul>${played.map(({ r, m }) => { const w = m.was || m; return `<li><b>${esc(r.title)}</b> ${esc(m.a.map(i => first(P(s, i))).join(" & "))} ${w.sa}–${w.sb} ${esc(m.b.map(i => first(P(s, i))).join(" & "))}</li>`; }).join("")}</ul>` : "";
  const opt = (k, t, x) => `<button class="opt ${now && now.why + now.games === k.replace(".", "") ? "on" : ""}" data-w="${k}">${t}<small>${x}</small></button>`;
  const d = sheet(api, `<h2 class="disp">${esc(P(s, pid))}</h2>
    ${opt("noshow.void", "Didn't show up", `None of ${esc(n)}'s games count for anyone, so partners don't get a loss.`)}
    ${opt("left.keep", "Left early, keep the scores", `Games already played still count for everyone.`)}
    ${opt("left.hide", "Left early, take them off the standings", `Only ${esc(n)} comes off. Everyone else keeps their wins and losses.`)}
    ${opt("left.void", "Left early, erase their games", `Every game ${esc(n)} played stops counting, for everyone in it. Partners lose those wins too.`)}
    ${now ? `<button class="opt" data-w="back">Put ${esc(n)} back in<small>Their scores come back${api.draws() ? ", and they're in the rounds left" : ""}.</small></button>` : ""}
    ${list ? `<p class="muted" style="margin:18px 0 0">${esc(n)}'s games so far</p>${list}` : ""}${CANCEL}`, P(s, pid));
  d.querySelectorAll("[data-w]").forEach(b => b.onclick = () => { d.shut(); const [w, g] = b.dataset.w.split("."); w === "back" ? back(api, pid) : take(api, pid, w, g); });
}
async function take(api, pid, why, games) {
  // The rounds left come first: striking a round's last game sends the next one, and it has to go out without them.
  let n = 0; const f = first(P(api.ev(), pid)); if (api.draws() && !api.ev().finished) await api.sit(pid);
  const ok = await api.change(s => { n = mark(s, pid, why, games, api.by()); }, why === "noshow" ? `${f} is out. ${n ? many(n, "game") + " won't count." : ""}` : games === "keep" ? `${f} is out. Their scores stay.` : games === "hide" ? `${f} is off the standings` : `${f}'s games are erased`);
  if (ok && api.ev().finished) api.toast("Standings fixed. Send the recap again so everyone sees it."); return ok;
}
async function back(api, pid) { const ok = await api.change(s => clear(s, pid), `${first(P(api.ev(), pid))} is back in`); if (ok && api.draws()) await api.unsit(pid); return ok; }

window.PB1Out = { mark, clear, strike, restore, game, player, take, back,
  // Who's missing from a game that didn't count, in words.
  why: (m, name) => m.out?.length ? `Not played. ${m.out.map(name).join(" and ")} ${m.out.length > 1 ? "weren't" : "wasn't"} here` : "Not played" };
})();
