// Playoffs and hand-picked games for the organizer's page.
//   Playoff.open(api)            one last game, a best of 3 or 5, or semifinals and a final. You pick who's in it.
//   Playoff.swap(api, game, who) puts someone else in a game that hasn't been scored.
(() => {
"use strict";
const done = m => m.sa != null && m.sb != null, games = r => r.matches.filter(m => !m.bye && !m.skipped && (m.b || []).length), played = r => games(r).some(done);
let box = null;
function sheet(label) {
  Playoff.css(); box?.remove(); box = document.createElement("div"); box.className = "po"; box.innerHTML = `<div role="dialog" aria-modal="true" aria-label="${label}"></div>`; document.body.appendChild(box);
  const key = e => { if (e.key === "Escape") close(); }, close = () => { box?.remove(); box = null; document.removeEventListener("keydown", key); }; document.addEventListener("keydown", key); box.onclick = e => { if (e.target === box) close(); };
  return [box.firstChild, close];
}

function open(api) {
  const { esc } = api, ev = api.ev(), team = api.teams(), name = i => ev.players.find(p => p.id === i)?.name || "?", was = ev.rounds.filter(r => r.playoff), nums = api.courtList(ev);
  if (was.some(played)) return api.toast("The playoffs have started. Tap a name to swap a player.");
  const half = ev.rounds.find(r => !r.playoff && played(r) && !games(r).every(done)), left = ev.rounds.filter(r => !r.playoff && !played(r));
  const seeds = api.standings().map(r => r.ids), units = team ? seeds : seeds.map(x => x[0]);      // teams, or players, best first
  const old = was[0]?.playoff, s = { stage:old?.stage || "final", best:old?.best || 1, target:old?.target || ev.target || 11, winBy:old?.winBy || 2, court:old?.court || nums[0], bronze:old?.bronze || false, slots:[], at:null, moved:false };
  const canSemi = units.length >= (team ? 4 : 8);
  // 1 and 4 play 2 and 3, so the top players are split up. Semifinals: 1 & 8 v 4 & 5, 2 & 7 v 3 & 6.
  const seed = () => { const u = units; s.moved = false; s.at = null; s.slots = team ? (s.stage === "semi" ? [u[0], u[3], u[1], u[2]] : [u[0], u[1]]) : s.stage === "semi" ? [0, 7, 3, 4, 1, 6, 2, 5].map(i => u[i]) : [0, 3, 1, 2].map(i => u[i]); };
  if (was.length) s.slots = games(was[0]).flatMap(m => team ? [m.a, m.b] : [...m.a, ...m.b]); else seed(); if (was.length) s.moved = true;
  const id = u => team ? u.join() : u, say = u => team ? u.map(name).join(" & ") : name(u), rank = u => units.findIndex(x => id(x) === id(u)) + 1, rec = u => { const r = api.standings().find(x => x.ids.join() === (team ? u.join() : u)); return r ? `${r.w}–${r.l}` : ""; };
  const [el, close] = sheet("Playoffs"), q = x => el.querySelector(x);
  const seg = (k, l) => `<div class="seg" data-k="${k}">${l.map(([v, t, off]) => `<button data-v="${v}" class="${String(s[k]) === String(v) ? "on" : ""}" ${off ? "disabled" : ""} aria-pressed="${String(s[k]) === String(v)}">${t}</button>`).join("")}</div>`;
  function draw() {
    if (s.slots.some(x => x == null)) { el.innerHTML = `<div class="row"><h2 class="disp">Playoffs</h2><button class="x" id="cl">Close</button></div><p class="nt">Playoffs need at least ${team ? "2 teams" : "4 players"}.</p>`; q("#cl").onclick = close; return; }
    const per = team ? 1 : 2, slot = i => { const u = s.slots[i]; return `<button class="slot ${s.at === i ? "on" : ""}" data-s="${i}" aria-pressed="${s.at === i}"><i>#${rank(u) || "–"}</i><span>${esc(say(u))}</span><small>${rec(u)}</small></button>`; };
    const match = (k, t) => `<div class="vs">${t ? `<b class="cond">${t}</b>` : ""}${Array.from({ length:per }, (_, i) => slot(k * per * 2 + i)).join("")}<em class="disp">vs</em>${Array.from({ length:per }, (_, i) => slot(k * per * 2 + per + i)).join("")}</div>`;
    el.innerHTML = `<div class="row"><h2 class="disp">Playoffs</h2><button class="x" id="cl">Close</button></div>
      <label>What kind</label>${seg("stage", [["final", "One final"], ["semi", "Semifinals first", !canSemi]])}${canSemi ? "" : `<p class="nt">Semifinals need ${team ? "4 teams" : "8 players"}.</p>`}
      <label>The final is</label>${seg("best", [[1, "One game"], [3, "Best of 3"], [5, "Best of 5"]])}
      <label>Who's in it</label><p class="nt" style="margin:0 0 8px">${s.at == null ? "Picked from the standings. Tap anyone to change them." : `Tap who should take ${esc(say(s.slots[s.at]))}'s spot.`}</p>
      ${s.stage === "semi" ? match(0, "Semifinal 1") + match(1, "Semifinal 2") : match(0, "")}
      ${s.at != null ? `<div class="pick" style="margin-top:10px">${units.map((u, i) => id(u) === id(s.slots[s.at]) ? "" : `<button data-u="${i}">#${i + 1} ${esc(say(u))}</button>`).join("")}</div>` : s.moved ? `<button class="x" id="again" style="color:var(--lime)">Pick from the standings again</button>` : ""}
      <div class="grid3"><div><label for="pt">Games to</label><select id="pt">${[7, 9, 11, 15, 21].map(n => `<option ${n === s.target ? "selected" : ""}>${n}</option>`).join("")}</select></div><div><label for="pw">Win by</label><select id="pw">${[1, 2].map(n => `<option ${n === s.winBy ? "selected" : ""}>${n}</option>`).join("")}</select></div><div><label for="pc">Final court</label><select id="pc">${nums.map(n => `<option ${n === s.court ? "selected" : ""}>${n}</option>`).join("")}</select></div></div>
      ${s.stage === "semi" ? `<label class="chk"><input type="checkbox" id="pb" ${s.bronze ? "checked" : ""}><span>Play for 3rd place too</span></label>` : ""}
      ${half ? `<p class="nt w">${esc(half.title)} still has a game without a score. Add that score first.</p>` : left.length ? `<p class="nt w">${esc(left.map(r => r.title).join(", "))} ${left.length > 1 ? "haven't" : "hasn't"} been played, so ${left.length > 1 ? "they come" : "it comes"} off the schedule.</p>` : ""}
      <button class="btn" id="go" ${half ? "disabled" : ""}>${was.length ? "Save the playoffs" : "Start the playoffs"}</button>
      <p class="nt">${ev.auto === false ? "Then send it from Courts." : "It goes to every phone right away."} Standings stay as they are until there's a champion.</p>
      ${was.length ? `<button class="btn ghost" id="off">Take the playoffs off</button>` : ""}`;
    q("#cl").onclick = close; el.querySelectorAll("[data-k] button").forEach(b => b.onclick = () => { const k = b.parentNode.dataset.k, v = b.dataset.v; s[k] = k === "best" ? +v : v; if (k === "stage") seed(); redraw(); });
    el.querySelectorAll("[data-s]").forEach(b => b.onclick = () => { const i = +b.dataset.s; if (s.at != null && s.at !== i) { [s.slots[i], s.slots[s.at]] = [s.slots[s.at], s.slots[i]]; s.at = null; s.moved = true; } else s.at = s.at === i ? null : i; redraw(); });
    el.querySelectorAll("[data-u]").forEach(b => b.onclick = () => { const u = units[+b.dataset.u], j = s.slots.findIndex(x => id(x) === id(u)); if (j >= 0) s.slots[j] = s.slots[s.at]; s.slots[s.at] = u; s.at = null; s.moved = true; redraw(); });
    if (q("#again")) q("#again").onclick = () => { seed(); redraw(); }; q("#pt").onchange = e => s.target = +e.target.value; q("#pw").onchange = e => s.winBy = +e.target.value; q("#pc").onchange = e => s.court = +e.target.value; if (q("#pb")) q("#pb").onchange = e => s.bronze = e.target.checked;
    if (q("#off")) q("#off").onclick = async () => { if (await api.change(x => { if (!x.rounds.some(r => r.playoff && played(r))) x.rounds = x.rounds.filter(r => !r.playoff); }, "Playoffs taken off")) close(); };
    q("#go").onclick = async e => {
      e.target.disabled = true; const per = team ? 1 : 2, side = k => { const l = s.slots.slice(k * per, k * per + per); return team ? [...l[0]] : [...l]; }, other = nums.find(n => n !== s.court) ?? s.court, plan = { stage:s.stage, best:s.best, game:1, target:s.target, winBy:s.winBy, court:s.court, bronze:s.stage === "semi" && s.bronze };
      const game = (court, k, g) => ({ id:api.newID(), court, a:side(k * 2), b:side(k * 2 + 1), sa:null, sb:null, ...(g ? { game:g } : {}) });
      const ok = await api.change(x => {
        if (x.rounds.some(r => r.playoff && played(r))) return; x.rounds = x.rounds.filter(r => !r.playoff && played(r)); const last = x.rounds[x.rounds.length - 1];
        x.rounds.push({ id:api.newID(), title:s.stage === "semi" ? "Semifinals" : s.best > 1 ? "Final · Game 1" : "Final", sent:false, startedAt:null, extra:0, ...(last?.session ? { session:last.session } : {}), playoff:plan, matches:s.stage === "semi" ? [game(s.court, 0, "Semifinal 1"), game(other, 1, "Semifinal 2")] : [game(s.court, 0)] }); api.view();
      }, "Playoffs are set 🏆"); if (ok) close(); else e.target.disabled = false;
    };
  }
  const redraw = () => { const y = el.scrollTop; draw(); el.scrollTop = y; };
  draw();
}

// Someone else plays. If they're in another game this round, or sitting out, the two trade places.
function swap(api, gid, who) {
  const { esc } = api, ev = api.ev(), r = ev.rounds.find(x => x.matches.some(m => m.id === gid)), team = api.teams(), name = i => ev.players.find(p => p.id === i)?.name || "?", say = u => u.map(name).join(" & "); if (!r) return;
  // In a bracket, teams trade places anywhere in the same stage, byes too. Later on, a team that's out can step in.
  const lv = ev.format === "bracket" && r.bracket?.lv, stage = s => lv ? s.rounds.filter(x => x.bracket?.lv === lv) : s.rounds.filter(x => x.id === r.id);
  const all = team ? (ev.teams?.length ? ev.teams : api.standings().map(x => x.ids)) : ev.players.map(p => [p.id]), where = lv ? u => { const l = stage(ev).flatMap(x => x.matches).filter(m => [...m.a, ...(m.b || [])].includes(u[0])); return !l.length ? window.Bracket?.isDouble(ev) && !window.Bracket.out(ev, u) ? null : "already out" : l.some(m => !m.bye && done(m)) ? null : l[0].bye ? "has a bye" : `court ${l[0].court}`; } : u => { const m = r.matches.find(m => [...m.a, ...(m.b || [])].includes(u[0])); return !m ? "not in this round" : m.bye ? "sitting out" : done(m) ? null : `court ${m.court}`; };
  const [el, close] = sheet("Swap a player");
  el.innerHTML = `<div class="row"><h2 class="disp">Swap ${esc(say(who))}</h2><button class="x" id="cl">Close</button></div><p class="nt">${esc(r.title)}. Tap who plays instead. If they're in another game, they trade places.</p>
    ${all.filter(u => !u.some(i => who.includes(i)) && where(u)).map(u => `<button class="slot" data-u="${esc(u.join())}"><span>${esc(say(u))}</span><small>${where(u)}</small></button>`).join("")}`;
  el.querySelector("#cl").onclick = close;
  el.querySelectorAll("[data-u]").forEach(b => b.onclick = async () => {
    const to = b.dataset.u.split(","); b.disabled = true;
    const ok = await api.change(s => {
      const open = stage(s).flatMap(x => x.matches).filter(m => !done(m)), mine = open.find(m => m.id === gid); if (!mine) return;
      const map = {}; who.forEach((p, i) => { map[p] = to[i]; map[to[i]] = p; }); open.forEach(m => { m.a = m.a.map(p => map[p] || p); m.b = (m.b || []).map(p => map[p] || p); });
    }, `${to.map(name).join(" & ")} in for ${say(who)}`); if (ok) close(); else b.disabled = false;
  });
}
const CSS = `.po { position:fixed; inset:0; z-index:8; background:rgba(0,0,0,.72); display:flex; justify-content:center; align-items:flex-end; } .po > div { width:100%; max-width:600px; max-height:94dvh; overflow:auto; background:var(--p2,#121218); border-top:3px solid var(--lime); border-radius:14px 14px 0 0; padding:16px 16px calc(20px + env(safe-area-inset-bottom)); }
.po h2 { font-size:30px; margin:0; } .po .x { background:transparent; color:var(--tx,#fff); font-weight:700; min-height:44px; padding:0 4px; } .po .nt { font-size:15px; color:var(--dm2,#d5d5de); margin:10px 0 0; } .po .nt.w { color:var(--wn,#ffb08a); } .po .seg button { min-height:46px; } .po .seg button:disabled { opacity:.4; }
.po .vs { background:#1b2340; border-radius:var(--r8,10px); padding:10px; margin-top:8px; } .po .vs > b { font-size:14px; color:var(--lime); } .po .vs em { display:block; text-align:center; font-size:20px; color:#aeb6d8; padding:6px 0 0; }
.po .slot { display:flex; width:100%; align-items:center; gap:10px; min-height:50px; background:var(--p1,#1d1d26); color:var(--tx,#fff); border-radius:var(--r8,8px); padding:8px 14px; margin-top:6px; text-align:left; font-weight:700; font-size:17px; border:2px solid transparent; } .po .slot.on { border-color:var(--lime); } .po .slot i { font-style:normal; color:var(--lime); min-width:28px; } .po .slot span { flex:1; } .po .slot small { color:inherit; opacity:.8; font-weight:600; font-size:14px; }
.po .chk { display:flex; gap:12px; align-items:center; text-transform:none; letter-spacing:0; font-size:17px; color:var(--tx,#fff); margin-top:14px; } .po .chk input { width:24px; height:24px; }
@media (min-width:700px) { .po { align-items:center; } .po > div { border-radius:12px; } }`;
let styled = false;
window.Playoff = { open, swap, css() { if (styled) return; styled = true; const st = document.createElement("style"); st.textContent = CSS; document.head.appendChild(st); } };
})();
