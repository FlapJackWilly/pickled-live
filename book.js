// The organizer's book: everyone who's played in their events, every result, and what it all adds up to.
//
// It fills itself in as events are run. A copy stays in this browser, and one is kept online behind a private link, so
// it can be opened on another phone or brought into the PB1 app. run.html works without this file.
window.PB1Book = ({ $, esc, uid, store, sbGet, rpc, toast, first, openEvent, startScreen, setTabs, standings, recent, sign, show, ask }) => {
  const APP_READY = false;      // true once the build that opens pickled://webbook is out
  const KEY = "pb1.book", EV = id => "pb1.ev." + id, up = x => String(x).toUpperCase(), low = s => String(s).trim().toLowerCase();
  const fresh = () => ({ id: uid(), key: Array.from(crypto.getRandomValues(new Uint8Array(8)), n => n % 10).join(""), people: [], events: [], gone: [], dirty: false });
  let b = store.get(KEY); if (!b?.id) b = fresh();
  const keep = () => store.set(KEY, b);
  const person = name => b.people.find(p => low(p.name) === low(name));
  const done = m => !m.bye && !m.walkover && !m.skipped && m.sa != null && m.sb != null;

  // ── Filling it in ───────────────────────────────────────────────────────────
  function addPerson(name, id) {
    name = String(name).trim().slice(0, 40); if (!name) return null;
    let p = person(name); if (p) return p;
    p = { id: id || uid(), name }; b.people.push(p); b.gone = b.gone.filter(n => n !== low(name)); b.dirty = true; return p;
  }
  // DUPR IDs, for the file a DUPR club uploads. They stay in this private list.
  const duprOf = name => person(name)?.dupr || "";
  function setDupr(name, id) { const p = addPerson(name); if (!p || (p.dupr || "") === id) return; if (id) p.dupr = id; else delete p.dupr; b.dirty = true; keep(); }
  // Called whenever an event is saved or opened. Small and quick: it only writes to this browser.
  function file(ev) {
    if (!ev || ev.source !== "web" || !ev.rounds) return;
    store.set(EV(up(ev.id)), ev);
    const at = b.events.find(e => e.id === up(ev.id)), row = { id: up(ev.id), name: ev.name, date: ev.date };
    if (!at) { b.events.push(row); b.dirty = true; } else if (at.name !== row.name) { Object.assign(at, row); b.dirty = true; }
    ev.players.forEach(p => { if (!b.gone.includes(low(p.name))) addPerson(p.name, up(p.id)); });
    keep();
  }

  // ── The copy online ─────────────────────────────────────────────────────────
  // The list itself needs its key. (The direct read is for a database that hasn't had update 4.)
  const readBook = async (id, key) => (await ask?.("pb1_book", { p_event: id.toLowerCase(), p_pin: key })) || read(id);
  const read = async id => { const s = (await sbGet(`event=eq.${id.toLowerCase()}&kind=eq.event&select=payload&order=created_at.desc&limit=1`))[0]?.payload; return s || null; };
  function merge(o) {
    if (!o) return;
    const gone = new Set([...(b.gone || []), ...(o.gone || [])]); (o.people || []).forEach(p => { const have = person(p.name); if (have) { if (p.dupr && !have.dupr) have.dupr = p.dupr; } else if (!gone.has(low(p.name))) b.people.push({ id: up(p.id), name: p.name, ...(p.dupr ? { dupr: p.dupr } : {}) }); });
    (o.events || []).forEach(e => { if (!b.events.some(x => x.id === up(e.id))) b.events.push({ ...e, id: up(e.id) }); }); b.gone = [...gone];
  }
  let busy = null;
  function sync() {
    if (busy || !b.dirty || !b.events.length && !b.people.length) return busy || Promise.resolve(!b.dirty);
    return busy = (async () => {
      const ev = b.id.toLowerCase(); if (!(await rpc("pb1_claim", { p_event: ev, p_pin: b.key }))) return false;
      merge(await readBook(b.id, b.key));                                  // another phone may have added some
      const sent = JSON.stringify([b.people, b.events, b.gone]);
      const ok = await rpc("pb1_org_post", { p_event: ev, p_pin: b.key, p_kind: "event", p_player: null, p_match: null,
        p_payload: { v: 1, source: "book", id: b.id, name: "PB1 events", players: [], rounds: [], people: b.people, events: b.events, gone: b.gone } });
      if (ok && sent === JSON.stringify([b.people, b.events, b.gone])) b.dirty = false;
      keep(); return ok;
    })().catch(() => false).finally(() => { busy = null; });
  }
  // Events on the list that this browser doesn't have yet, or that were still going last time.
  async function fetchAll(say) {
    const want = b.events.filter(e => { const s = store.get(EV(e.id)); return !s || !s.finished; }); let n = 0;
    for (let i = 0; i < want.length; i += 5) await Promise.all(want.slice(i, i + 5).map(async e => { const s = await read(e.id); if (s?.source === "web") file(s); say?.(++n, want.length); }));
  }
  const link = () => location.href.replace(/[^/]*([?#].*)?$/, "") + `run.html?book=${b.id.toLowerCase()}&key=${b.key}`;
  async function open(id, key) {
    $("app").innerHTML = `<div class="card"><span class="spin"></span> <span class="muted" id="bk">Getting your events…</span></div>`; setTabs(false);
    id = up(id);
    if (!(await rpc("pb1_check", { p_event: id.toLowerCase(), p_pin: key }))) {
      $("app").innerHTML = `<div class="card"><p>This link didn't open. Check your connection, or copy the link again from the other phone.</p><a class="btn ghost" href="run.html">Back</a></div>`; return;
    }
    const had = b.events.length || b.people.length; b.id = id; b.key = key; merge(await readBook(id, key)); b.dirty = !!had; keep();
    await fetchAll((n, of) => { const el = $("bk"); if (el) el.textContent = `Getting your events… ${n} of ${of}`; });
    sync(); screen("people");
  }

  // ── What it adds up to ──────────────────────────────────────────────────────
  const events = () => b.events.map(e => ({ ...e, s: store.get(EV(e.id)) })).sort((x, y) => new Date(y.date || 0) - new Date(x.date || 0));
  function totals() {
    const all = {}; const row = name => all[low(name)] = all[low(name)] || { name, w: 0, l: 0, pf: 0, pa: 0, games: [], events: new Set(), partners: {} };
    b.people.forEach(p => row(p.name));
    events().forEach(e => {
      if (!e.s) return; const nm = id => e.s.players.find(p => up(p.id) === up(id))?.name || "?";
      e.s.rounds.forEach(r => r.matches.filter(done).forEach(m => [[m.a, m.b, +m.sa, +m.sb], [m.b, m.a, +m.sb, +m.sa]].forEach(([us, them, mine, theirs]) => us.forEach(id => {
        const x = row(nm(id)), won = mine > theirs, withs = us.filter(q => q !== id).map(nm);
        won ? x.w++ : x.l++; x.pf += mine; x.pa += theirs; x.events.add(e.id); x.games.push({ e, r: r.title, withs, vs: them.map(nm), mine, theirs, won });
        withs.forEach(q => { const p = x.partners[q] = x.partners[q] || { w: 0, n: 0 }; p.n++; if (won) p.w++; });
      }))));
    });
    return Object.values(all).filter(x => !b.gone.includes(low(x.name)) || x.games.length);
  }
  const pct = x => x.w + x.l ? Math.round(100 * x.w / (x.w + x.l)) : 0;
  const day = d => d ? new Date(d).toLocaleDateString([], { month: "short", day: "numeric", year: "numeric" }) : "";
  const ios = /iP(hone|ad|od)/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);

  // ── Screens ─────────────────────────────────────────────────────────────────
  const page = (tag, html) => { setTabs(false); $("tag").textContent = tag; $("app").innerHTML = html; window.scrollTo(0, 0); };
  const backTo = fn => { $("bback").onclick = e => { e.preventDefault(); fn(); }; };
  const top = (title, sub = "") => `<div class="row" style="margin:4px 0 10px"><div><h1 class="disp" style="font-size:30px">${esc(title)}</h1>${sub ? `<div class="small muted">${esc(sub)}</div>` : ""}</div><a href="#" id="bback">Back</a></div>`;
  function screen(which = "people") {
    if (window.PB1Account?.last?.locked && !/[?&]try=1/.test(location.search)) { location.href = "account.html?next=plan"; return; }
    const list = totals().sort((x, y) => (y.w + y.l > 0) - (x.w + x.l > 0) || pct(y) - pct(x) || y.w - x.w || x.name.localeCompare(y.name)), evs = events(), games = evs.reduce((n, e) => n + (e.s ? e.s.rounds.flatMap(r => r.matches).filter(done).length : 0), 0);
    page("Your book", `${top("Players and results", `${list.length} player${list.length === 1 ? "" : "s"} · ${evs.length} event${evs.length === 1 ? "" : "s"} · ${games} game${games === 1 ? "" : "s"}`)}
      <div class="seg" id="bseg"><button data-w="people" class="${which === "people" ? "on" : ""}">Players</button><button data-w="events" class="${which === "events" ? "on" : ""}">Events</button><button data-w="move" class="${which === "move" ? "on" : ""}">Move</button></div>
      ${which === "people" ? `<div class="card plain"><label style="margin-top:0">Add a player</label><div class="row"><input id="bnew" placeholder="Name" maxlength="40" autocomplete="off"><button class="btn sm" id="badd">Add</button></div>
          ${canPick() ? `<button class="btn ghost sm" id="bpick" style="margin-top:10px">Choose from contacts</button>` : ""}<p class="small muted" style="margin:8px 0 0">Everyone who plays in your events is added for you.</p></div>
          <div class="list">${list.map(x => `<button data-p="${esc(x.name)}"><span>${esc(x.name)}<br><span class="small muted">${x.w + x.l ? `${x.events.size} event${x.events.size === 1 ? "" : "s"} · ${pct(x)}% wins` : "No games yet"}</span></span><span class="cond" style="font-size:20px;white-space:nowrap">${x.w + x.l ? `${x.w}–${x.l}` : "›"}</span></button>`).join("") || `<p class="muted">Nobody yet. Run an event and its players show up here.</p>`}</div>`
        : which === "events" ? `<div class="list" style="margin-top:12px">${evs.map(e => { const n = e.s ? e.s.rounds.flatMap(r => r.matches).filter(done).length : 0, w = n ? standings(e.s)[0] : null; return `<button data-e="${esc(e.id)}"><span>${esc(e.name)}<br><span class="small muted">${esc(day(e.date))} · ${n} game${n === 1 ? "" : "s"}${w && e.s.finished ? " · Won by " + esc(w.ids.map(i => e.s.players.find(p => p.id === i)?.name || "?").join(" & ")) : e.s && !e.s.finished ? " · Not finished" : ""}</span></span><span>›</span></button>`; }).join("") || `<p class="muted">No events yet.</p>`}</div>`
        : move()}`);
    backTo(startScreen);
    $("bseg").onclick = e => { const x = e.target.closest("button"); if (x) screen(x.dataset.w); };
    document.querySelectorAll("[data-p]").forEach(x => x.onclick = () => player(x.dataset.p)); document.querySelectorAll("[data-e]").forEach(x => x.onclick = () => event(x.dataset.e));
    if ($("badd")) { const add = () => { const n = $("bnew").value.trim(); if (!n) return; if (person(n)) return toast("Already on the list"); addPerson(n); keep(); sync(); screen("people"); toast(`Added ${n}`); }; $("badd").onclick = add; $("bnew").onkeydown = e => { if (e.key === "Enter") add(); }; }
    if ($("bpick")) $("bpick").onclick = async () => { const n = await pick(); if (n.length) { n.forEach(x => addPerson(x)); keep(); sync(); screen("people"); toast(`Added ${n.length}`); } };
    if ($("bcopy")) wireMove();
  }
  function move() {
    let qr = ""; try { const q = qrcode(0, "M"); q.addData(link()); q.make(); qr = q.createSvgTag({ cellSize: 5, margin: 2, scalable: true }); } catch {}
    return `${ios ? `<div class="card"><div class="cond" style="font-size:20px">Bring it into the PB1 app</div><p class="muted small" style="margin:4px 0 0">Every event, player and result goes into the app on this phone.</p>${APP_READY ? `<a class="btn" href="pickled://webbook/${esc(b.id)}?key=${esc(b.key)}">Open in PB1</a><p class="small muted" style="margin:8px 0 0">Don't have it? <a href="https://testflight.apple.com/join/75KEvdhB" target="_blank" rel="noopener">Get the app</a>, then come back and tap this.</p>` : `<p style="margin:10px 0 0">This comes with the next PB1 update. Everything stays saved here until then.</p>`}</div>` : ""}
      <div class="card" style="text-align:center"><div class="cond" style="font-size:20px">${ios ? "Or open it on another phone" : "Move to an iPhone, or any other phone"}</div>
      ${qr ? `<div class="qr">${qr}</div>` : ""}<p class="small muted" style="margin:4px 0 0">Scan this with the other phone's camera. It opens your players, events and results there too.</p>
      <div class="grid2" style="margin-top:12px"><button class="btn ghost sm" id="bcopy">Copy link</button><button class="btn ghost sm" id="bshare">Share</button></div></div>
      <p class="small muted" id="bstate">This is your private link. Anyone who has it can see and add to your list, so keep it to yourself. Save it somewhere: it also brings everything back if you lose this phone or clear your browser.</p>`;
  }
  function wireMove() {
    // The link only works once the online copy is up to date.
    const ready = async () => { if (!b.dirty || await sync()) return true; toast("Couldn't save online. Check your connection."); return false; };
    ready();
    $("bcopy").onclick = async () => { const ok = ready(); try { await navigator.clipboard.writeText(link()); if (await ok) toast("Link copied"); } catch { prompt("Copy this link:", link()); } };
    $("bshare").onclick = () => { ready(); navigator.share ? navigator.share({ url: link(), title: "My PB1 events" }).catch(() => {}) : $("bcopy").onclick(); };
  }
  function player(name) {
    const x = totals().find(t => low(t.name) === low(name)); if (!x) return screen("people");
    const n = x.w + x.l, best = Object.entries(x.partners).filter(([, p]) => p.n >= 2).sort((a, c) => c[1].w / c[1].n - a[1].w / a[1].n || c[1].n - a[1].n)[0];
    const tile = (v, l) => `<div style="background:var(--wash,rgba(255,255,255,.07));border-radius:var(--r6,6px);padding:10px 2px;text-align:center"><b class="disp" style="display:block;font-size:28px">${esc(v)}</b><span class="small muted">${l}</span></div>`;
    page("Player", `${top(x.name, n ? `${x.events.size} event${x.events.size === 1 ? "" : "s"} · ${n} game${n === 1 ? "" : "s"}` : "No games yet")}
      ${n ? `<div class="card"><div style="display:grid;grid-template-columns:repeat(4,1fr);gap:6px">${tile(`${x.w}–${x.l}`, "Record")}${tile(pct(x) + "%", "Wins")}${tile(sign(x.pf - x.pa), "Points +/−")}${tile((x.pf / n).toFixed(1), "Per game")}</div>
        ${best ? `<p style="margin:12px 0 0"><span class="muted">Best with</span> <b>${esc(best[0])}</b> <span class="muted">${best[1].w}–${best[1].n - best[1].w}</span></p>` : ""}</div>
      <div class="card plain"><div class="cond">Games</div><table>${x.games.map(g => `<tr><td class="small muted" style="width:92px">${esc(day(g.e.date).replace(/, \d+$/, ""))}<br>${esc(g.r)}</td><td>${g.withs.length ? "w/ " + esc(g.withs.join(" & ")) + "<br>" : ""}<span class="muted small">vs ${esc(g.vs.join(" & "))}</span></td><td class="r"><b class="${g.won ? "pos" : "neg"}">${g.won ? "W" : "L"}</b> ${g.mine}–${g.theirs}</td></tr>`).join("")}</table></div>` : ""}
      <p style="text-align:center"><a href="#" id="bgone" class="small">Remove from my list</a></p>`);
    backTo(() => screen("people")); show?.count(document.querySelectorAll("#app .card b.disp"));
    $("bgone").onclick = e => { e.preventDefault(); if ($("bgone").dataset.sure) { b.people = b.people.filter(p => low(p.name) !== low(x.name)); if (!b.gone.includes(low(x.name))) b.gone.push(low(x.name)); b.dirty = true; keep(); sync(); toast(n ? "Off your list. Their results stay in your events." : "Removed"); screen("people"); } else { $("bgone").dataset.sure = 1; $("bgone").textContent = "Tap again to remove"; } };
  }
  function event(id) {
    const e = events().find(x => x.id === id); if (!e?.s) { toast("This one isn't on this phone yet. Check your connection."); fetchAll().then(() => { if (store.get(EV(id))) event(id); }); return; }
    const s = e.s, nm = i => s.players.find(p => p.id === i)?.name || "?", pin = recent().find(x => up(x.id) === id)?.pin;
    page("Event", `${top(e.name, [day(e.date), s.location].filter(Boolean).join(" · "))}
      <div class="card"><div class="cond" style="color:var(--lime)">${s.finished ? "Final standings" : "Standings so far"}</div><table>${standings(s).map((x, i) => `<tr><td class="n">${i + 1}</td><td>${esc(x.ids.map(nm).join(" & "))}</td><td class="r">${x.w}–${x.l}</td><td class="r ${x.pf - x.pa >= 0 ? "pos" : "neg"}">${sign(x.pf - x.pa)}</td></tr>`).join("")}</table></div>
      ${s.rounds.filter(r => r.matches.some(done)).map(r => `<div class="card plain"><div class="cond">${esc(r.title)}</div><table>${r.matches.filter(done).map(m => `<tr><td class="${m.sa > m.sb ? "pos" : ""}">${esc(m.a.map(nm).join(" & "))}</td><td style="text-align:center;white-space:nowrap"><b>${m.sa}–${m.sb}</b></td><td class="r ${m.sb > m.sa ? "pos" : ""}" style="white-space:normal">${esc(m.b.map(nm).join(" & "))}</td></tr>`).join("")}</table></div>`).join("")}
      <button class="btn ghost" id="bopen">${s.finished ? "Open the organizer page" : "Keep running this event"}</button>`);
    backTo(() => screen("events")); $("bopen").onclick = () => openEvent(id, pin);
  }

  // ── Picking people for an event ─────────────────────────────────────────────
  const canPick = () => "contacts" in navigator && !!navigator.contacts?.select;
  async function pick() { try { return (await navigator.contacts.select(["name"], { multiple: true })).map(c => (c.name || [])[0]).filter(Boolean).map(s => s.trim()); } catch { return []; } }
  // Chips above the names box: tap someone to put them in, tap again to take them out.
  function picker(box, area, teams) {
    const played = Object.fromEntries(totals().map(x => [low(x.name), x.events.size])), people = [...b.people].sort((x, y) => (played[low(y.name)] || 0) - (played[low(x.name)] || 0) || x.name.localeCompare(y.name)); let all = false;
    if (!people.length && !canPick()) return;
    const lines = () => area.value.split("\n").map(s => s.trim()).filter(Boolean), names = () => lines().flatMap(l => teams() ? l.split(/\s*(?:&|\/|,|\band\b)\s*/i) : [l]).map(low);
    const put = l => { area.value = l.join("\n"); area.oninput?.(); };
    const toggle = n => {
      const has = names().includes(low(n));
      if (!teams()) return put(has ? lines().filter(l => low(l) !== low(n)) : [...lines(), n]);
      if (has) return put(lines().map(l => l.split(/\s*(?:&|\/|,|\band\b)\s*/i).filter(q => q && low(q) !== low(n)).join(" & ")).filter(Boolean));
      const l = lines(), end = l[l.length - 1]; if (end && end.split(/\s*(?:&|\/|,|\band\b)\s*/i).filter(Boolean).length === 1) l[l.length - 1] = `${end.replace(/\s*&\s*$/, "")} & ${n}`; else l.push(n); put(l);
    };
    const draw = () => {
      const on = new Set(names()), some = all ? people : people.slice(0, 18);
      box.innerHTML = `${people.length ? `<label>Your players: tap to add</label>` : ""}<div class="pick">${some.map(p => `<button type="button" data-n="${esc(p.name)}" class="${on.has(low(p.name)) ? "on" : ""}">${esc(p.name)}</button>`).join("")}${people.length > some.length ? `<button type="button" data-all="1" class="alt">Show all ${people.length}</button>` : ""}${canPick() ? `<button type="button" data-c="1" class="alt">Choose from contacts</button>` : ""}</div>`;
    };
    box.onclick = async e => { const t = e.target.closest("button"); if (!t) return; if (t.dataset.all) all = true; else if (t.dataset.c) (await pick()).forEach(n => { if (!names().includes(low(n))) toggle(n); }); else toggle(t.dataset.n); draw(); };
    area.addEventListener("input", draw); draw(); return draw;
  }

  // Events run before there was a book: bring them in once, quietly.
  const old = recent().filter(x => !b.events.some(e => e.id === up(x.id)));
  if (old.length) (async () => { for (const x of old) { const s = await read(up(x.id)); if (s?.source === "web") file(s); } sync(); })().catch(() => {}); else sync();
  // Signed in: use the list from the account, with whatever was already here added to it (unless it was someone else's).
  async function adopt(id, key, alone) {
    id = up(id); if (alone) b = fresh(); if (b.id !== id) { if (!(await rpc("pb1_check", { p_event: id.toLowerCase(), p_pin: key }))) return false; b.dirty = b.events.length + b.people.length > 0; b.id = id; b.key = key; }
    const n = b.events.length + b.people.length; merge(await readBook(id, key)); keep(); if (b.events.length + b.people.length !== n || b.dirty) await sync(); return true;
  }
  return { duprOf, setDupr, adopt, where: () => ({ id: b.id, key: b.key }), fresh: () => { b = fresh(); keep(); }, file, sync, open, screen, picker, idFor: n => person(n)?.id, size: () => b.events.length + b.people.length };
};
