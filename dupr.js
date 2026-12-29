// A file of an event's games in DUPR's own "Import Matches" layout, for a DUPR club's organizer to upload.
// PB1 sends nothing to DUPR. IDs are kept in the organizer's private player list, never on the event itself.
window.PB1Dupr = ({ esc, toast, book }) => {
const COLS = "matchType,event,date,playerA1,playerA1DuprId,playerA1ExternalId,playerA2,playerA2DuprId,playerA2ExternalId,playerB1,playerB1DuprId,playerB1ExternalId,playerB2,playerB2DuprId,playerB2ExternalId,teamAGame1,teamBGame1,teamAGame2,teamBGame2,teamAGame3,teamBGame3,teamAGame4,teamBGame4,teamAGame5,teamBGame5,location,scoreType";
const ID = /^[A-Z0-9]{6}$/, done = m => !m.bye && !m.walkover && !m.skipped && m.sa != null && m.sb != null && +m.sa !== +m.sb;
const day = d => { d = new Date(d); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
// Quotes where they're needed, and nothing a spreadsheet could take for a formula.
const cell = v => { v = String(v ?? "").replace(/[\r\n]+/g, " ").replace(/^[=+\-@\t]+/, "").trim(); return /[",]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v; };
function build(ev, idOf) {
  const nm = id => ev.players.find(p => p.id === id)?.name || "", rows = [], skipped = []; let all = 0;
  for (const r of ev.rounds) for (const m of r.matches.filter(done)) {
    all++; const four = [...m.a, ...m.b], ids = four.map(id => idOf(nm(id)));
    if (m.a.length !== m.b.length || m.a.length > 2 || ids.some(x => !ID.test(x)) || new Set(ids).size < ids.length) { skipped.push(m); continue; }
    const who = t => [0, 1].flatMap(i => t[i] ? [nm(t[i]), idOf(nm(t[i])), ""] : ["", "", ""]);
    rows.push([m.a.length === 2 ? "D" : "S", ev.name, day(r.startedAt || r.sentAt || m.scored || ev.date), ...who(m.a), ...who(m.b), m.sa, m.sb, "", "", "", "", "", "", "", "", ev.location || "", "SIDEOUT"].map(cell).join(","));
  }
  return { csv: [COLS, ...rows].join("\r\n") + "\r\n", ready: rows.length, all, skipped };
}
function open(ev) {
  const played = new Set(ev.rounds.flatMap(r => r.matches.filter(done).flatMap(m => [...m.a, ...m.b]))), people = ev.players.filter(p => played.has(p.id));
  const ids = Object.fromEntries(people.map(p => [p.name, book?.duprOf?.(p.name) || ""])), of = n => ids[n] || "";
  const box = document.createElement("dialog"); box.className = "sheetd"; box.setAttribute("aria-label", "DUPR file");
  box.innerHTML = `<h2 class="disp">DUPR file</h2>
    <p class="muted" style="margin:0">Every scored game, laid out the way DUPR's club import wants it. A DUPR club organizer uploads it.</p>
    ${people.length ? `<p class="cond" id="dn" style="margin:14px 0 0" role="status"></p>
    <p class="small muted" style="margin:2px 0 6px">Each player's ID is 6 letters and numbers, on their DUPR profile. PB1 remembers them for next time.</p>
    <div id="dl">${people.map((p, i) => `<div class="row" style="padding:5px 0"><label for="du${i}" style="margin:0;flex:1;text-transform:none;letter-spacing:0;font-size:16px;color:inherit">${esc(p.name)}</label><input id="du${i}" data-n="${esc(p.name)}" value="${esc(ids[p.name])}" maxlength="6" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="AB12CD" style="width:118px;flex:none;text-transform:uppercase"></div>`).join("")}</div>
    <button class="btn" id="dg">Download the file</button>
    <div class="card plain" style="margin-bottom:0"><div class="cond">Then, in DUPR</div><ol class="small" style="margin:6px 0 0;padding-left:20px;line-height:1.6"><li>On a computer, sign in at dashboard.dupr.com as a club organizer.</li><li>Open your club, then Matches, Add Matches, Import Matches via CSV.</li><li>Upload the file as it is. Opening it in Excel first can change the dates.</li></ol>
    <p class="small muted" style="margin:8px 0 0">Games are marked as side-out scoring. Only upload games everyone agreed would count. A game sent twice counts twice.</p></div>` : `<p>No finished games yet.</p>`}
    <button class="btn ghost" id="dx">Close</button>`;
  document.body.appendChild(box); box.showModal?.(); const q = s => box.querySelector(s);
  const close = () => { box.close?.(); box.remove(); }; q("#dx").onclick = close; box.addEventListener("cancel", e => { e.preventDefault(); close(); }); if (!people.length) return;
  const draw = () => {
    const f = build(ev, of), bad = new Set(), seen = {}; Object.entries(ids).forEach(([n, v]) => { if (v && !ID.test(v)) bad.add(n); if (v && seen[v]) { bad.add(n); bad.add(seen[v]); } else if (v) seen[v] = n; });
    q("#dn").textContent = `${f.ready} of ${f.all} games ready`; q("#dg").disabled = !f.ready; q("#dg").textContent = f.ready < f.all && f.ready ? `Download ${f.ready} games` : "Download the file";
    box.querySelectorAll("[data-n]").forEach(i => { i.style.borderColor = bad.has(i.dataset.n) && document.activeElement !== i ? "var(--wn,#ff8a65)" : ""; i.setAttribute("aria-invalid", bad.has(i.dataset.n)); });
  };
  box.oninput = e => { const n = e.target.dataset?.n; if (n == null) return; ids[n] = e.target.value = e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ""); if (!ids[n] || ID.test(ids[n])) book?.setDupr?.(n, ids[n]); draw(); };
  box.onfocusout = draw; draw();
  q("#dg").onclick = async () => {
    const f = build(ev, of), name = `${(ev.name || "Event").replace(/[^\p{L}\p{N} -]/gu, "").trim() || "Event"} DUPR.csv`, file = new File([f.csv], name, { type: "text/csv" }); book?.sync?.();
    if (/iP(hone|ad|od)|Android/.test(navigator.userAgent) && navigator.canShare?.({ files: [file] })) { try { await navigator.share({ files: [file] }); } catch {} return; }
    const a = document.createElement("a"); a.href = URL.createObjectURL(file); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); toast(`${f.ready} game${f.ready === 1 ? "" : "s"} in the file`);
  };
}
return { open, build };
};
