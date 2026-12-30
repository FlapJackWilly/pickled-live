// An event's finished games as a spreadsheet: names and scores, nothing else. PB1 keeps no rating IDs and sends this nowhere.
// No-shows, byes, ties and games that stopped early are left out, so everything in the file was really played.
window.PB1Results = ({ toast }) => {
const cell = v => { v = String(v ?? "").replace(/[\r\n]+/g, " ").replace(/^[=+\-@\t]+/, "").trim(); return /[",]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v; };
const scored = m => !m.bye && m.sa != null && m.sb != null, day = d => { d = new Date(d); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
function build(ev) {
  const nm = id => ev.players.find(p => p.id === id)?.name || "", rows = []; let left = 0;
  for (const r of ev.rounds) for (const m of r.matches.filter(scored)) {
    const to = r.playoff?.target || ev.target || 11, hi = Math.max(+m.sa, +m.sb), timed = ev.timed && !r.playoff;
    if (m.walkover || m.skipped || +m.sa === +m.sb || !timed && hi < to) { left++; continue; }
    rows.push([day(r.startedAt || r.sentAt || m.scored || ev.date), ev.name, ev.location || "", m.n && !r.playoff ? m.game : m.bronze ? "3rd place" : r.title, m.court, nm(m.a[0]), nm(m.a[1]), nm(m.b[0]), nm(m.b[1]), m.sa, m.sb].map(cell).join(","));
  }
  return { csv: ["Date,Event,Place,Round,Court,Team A player 1,Team A player 2,Team B player 1,Team B player 2,Team A score,Team B score", ...rows].join("\r\n") + "\r\n", n: rows.length, left };
}
async function save(ev) {
  const f = build(ev); if (!f.n) return toast("No finished games yet");
  const file = new File(["\ufeff" + f.csv], `${(ev.name || "Event").replace(/[^\p{L}\p{N} -]/gu, "").trim() || "Event"} results.csv`, { type: "text/csv" }), say = `${f.n} game${f.n === 1 ? "" : "s"} in the file${f.left ? `. ${f.left} left out` : ""}`;
  if (/iP(hone|ad|od)|Android/.test(navigator.userAgent) && navigator.canShare?.({ files: [file] })) { try { await navigator.share({ files: [file] }); toast(say); } catch {} return; }
  const a = document.createElement("a"); a.href = URL.createObjectURL(file); a.download = file.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); toast(say);
}
return { build, save };
};
