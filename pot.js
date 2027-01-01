// Playing for money. PB1 only keeps count: who's paid in, what the pot is, and who gets what.
// The money itself goes straight between people (cash, Venmo or Cash App). It never touches PB1.
//
// s.pot = { buy, split:[70,30], cash, venmo, cashapp }     s.paid = [player ids]     s.settled = [player ids already paid out]
(() => {
"use strict";
const SPLITS = [["100", "Winner takes all"], ["70,30", "Top 2: 70/30"], ["50,30,20", "Top 3: 50/30/20"]];
const usd = n => "$" + (Number.isInteger(+n) ? +n : (+n).toFixed(2)), ord = n => ["1st", "2nd", "3rd"][n - 1] || n + "th";
const tag = s => String(s || "").trim().replace(/^https?:\/\/(www\.)?(venmo\.com\/(u\/)?|cash\.app\/)/i, "").replace(/^[@$]/, "").replace(/[^\w-]/g, "").slice(0, 30);
const total = s => s.pot ? +(s.pot.buy * (s.paid || []).length).toFixed(2) : 0;
// podium: [[ids], [ids], [ids]] best first. Partners split their share. Whole cents, and what's left over goes to 1st.
function payouts(s, podium) {
  const pot = Math.round(total(s) * 100); if (!pot) return []; const at = s.pot.split.slice(0, podium.length), sum = at.reduce((a, b) => a + b, 0), out = []; let used = 0;
  at.forEach((pc, i) => { const each = Math.floor(pot * pc / sum / podium[i].length); podium[i].forEach(id => { out.push({ id, place:i + 1, cents:each }); used += each; }); });
  for (let k = 0; used < pot && out.length; k = (k + 1) % podium[0].length, used++) out[k].cents++;
  return out.map(x => ({ id:x.id, place:x.place, amount:x.cents / 100 }));
}
const links = (s, amount) => { const p = s.pot, note = encodeURIComponent(`${s.name} buy-in`); return [
  p.venmo && { app:"Venmo", to:"@" + p.venmo, url:`https://venmo.com/${encodeURIComponent(p.venmo)}?txn=pay&amount=${amount}&note=${note}` },
  p.cashapp && { app:"Cash App", to:"$" + p.cashapp, url:`https://cash.app/$${encodeURIComponent(p.cashapp)}/${amount}` }].filter(Boolean); };
const FINE = `PB1 keeps count but never holds or moves the money. All of it goes to the players. For adults, and only where it's allowed.`;

const CSS = `.potseg { display:grid; grid-template-columns:1fr 1fr; gap:8px; } .potseg button { background:var(--steel,#26263a); color:var(--tx,#fff); border-radius:var(--r12,12px); min-height:58px; padding:8px 12px; font:inherit; font-size:18px; font-weight:700; } .potseg button.on { background:var(--lime); color:var(--ol,#0a0a0f); } .potbig { font-size:58px; line-height:1; color:#ffd76a; margin:4px 0; }
.potway { display:flex; align-items:center; gap:12px; font-size:17px; font-weight:600; margin:10px 0 0; text-transform:none; letter-spacing:0; color:var(--tx,#fff); } .potway input[type=checkbox] { width:24px; height:24px; flex:none; } .potrow { display:flex; align-items:center; justify-content:space-between; gap:12px; min-height:52px; border-top:1px solid rgba(255,255,255,.14); font-size:17px; font-weight:600; } .potrow .btn { flex:none; margin:0; }`;
// The winner's screen. The 3D file is big, so it only loads when it's needed.
const WINS = [["case", "The case"], ["vault", "The vault"], ["coin", "The coin"]]; let file = null;
const load = () => file ||= new Promise(ok => { if (window.PB1Cash) return ok(true); const s = document.createElement("script"); s.src = "cash.js?v=2"; s.onload = () => ok(!!window.PB1Cash); s.onerror = () => { file = null; ok(false); }; document.head.append(s); setTimeout(() => ok(!!window.PB1Cash), 9000); });
const win = async (kind, name, amount, you) => { try { return (await load()) && await PB1Cash.play(kind || "case", { name, amount, line:you ? "You win" : `${name} ${/ & /.test(name) ? "win" : "wins"}` }); } catch { return false; } };
// Who won and how much, to show on every screen. null when nobody paid in.
function won(s, podium, first) { const l = s.pot ? payouts(s, podium).filter(x => x.place === 1) : []; return l.length ? { ids:l.map(x => x.id), name:l.map(x => first(x.id)).join(" & "), amount:+l.reduce((a, x) => a + x.amount, 0).toFixed(2), kind:s.pot.win || "case" } : null; }
let css = false; const style = () => { if (css) return; css = true; const st = document.createElement("style"); st.textContent = CSS; document.head.append(st); };

// The part of a form that sets it. read() gives s.pot, null for bragging rights, or { error }.
function form(box, pot, esc) {
  style(); let on = !!pot; const p = pot || { buy:10, split:[100], cash:true };
  const draw = () => { box.innerHTML = `<label>Playing for</label><div class="potseg" role="group" aria-label="Playing for"><button type="button" data-m="0" class="${on ? "" : "on"}" aria-pressed="${!on}">Bragging rights</button><button type="button" data-m="1" class="${on ? "on" : ""}" aria-pressed="${on}">Money</button></div>
    ${on ? `<div class="grid2"><div><label for="potbuy">Buy-in per player ($)</label><input id="potbuy" inputmode="decimal" maxlength="6" value="${esc(p.buy)}"></div><div><label for="potsplit">Who gets paid</label><select id="potsplit">${SPLITS.map(([v, t]) => `<option value="${v}" ${v === p.split.join() ? "selected" : ""}>${v === "100" ? "1st only" : t}</option>`).join("")}</select></div></div>
      <label for="potwin">Winner's animation</label><div style="display:flex;gap:8px"><select id="potwin" style="flex:1">${WINS.map(([v, t]) => `<option value="${v}" ${v === (p.win || "case") ? "selected" : ""}>${t}</option>`).join("")}</select><button type="button" class="btn ghost sm" id="potsee" style="flex:none;margin:0">See it</button></div>
      <label>How players can pay you</label><label class="potway"><input type="checkbox" id="potcash" ${p.cash !== false ? "checked" : ""}> Cash at the courts</label>
      <div class="grid2"><div><label for="potvenmo">Your Venmo (optional)</label><input id="potvenmo" placeholder="@name" maxlength="60" autocapitalize="off" autocorrect="off" spellcheck="false" value="${p.venmo ? "@" + esc(p.venmo) : ""}"></div><div><label for="potcapp">Your Cash App (optional)</label><input id="potcapp" placeholder="$name" maxlength="60" autocapitalize="off" autocorrect="off" spellcheck="false" value="${p.cashapp ? "$" + esc(p.cashapp) : ""}"></div></div>
      <p class="small muted" style="margin:10px 0 0">${FINE}</p>` : ""}`;
    box.querySelectorAll("[data-m]").forEach(b => b.onclick = () => { on = b.dataset.m === "1"; draw(); }); const see = box.querySelector("#potsee"); if (see) see.onclick = async () => { see.disabled = true; see.textContent = "Loading…"; const ok = await win(box.querySelector("#potwin").value, "Your winner", 120); see.disabled = false; see.textContent = ok ? "See it" : "Couldn't play it"; }; };
  draw(); const q = i => box.querySelector("#" + i);
  return { read() { if (!on) return null; const buy = Math.round(+q("potbuy").value.replace(/[$,\s]/g, "") * 100) / 100, r = { buy, split:q("potsplit").value.split(",").map(Number), cash:q("potcash").checked, win:q("potwin").value }, v = tag(q("potvenmo").value), c = tag(q("potcapp").value);
    if (!(buy > 0) || buy > 1000) return { error:"Type a buy-in between $1 and $1,000." }; if (v) r.venmo = v; if (c) r.cashapp = c; if (!r.cash && !v && !c) return { error:"Pick at least one way for players to pay you." }; return r; } };
}
// Organizer: who's paid.
function collect(s, name, esc) {
  style(); const paid = new Set(s.paid || []), list = s.players.filter(p => !s.out?.[p.id] || paid.has(p.id)), n = list.filter(p => paid.has(p.id)).length;
  return `<div class="card"><div class="row"><div class="cond" style="color:#ffd76a">The pot</div><span class="pill">${n} of ${list.length} paid</span></div><div class="disp potbig">${usd(total(s))}</div>
    <p class="small muted" style="margin:0 0 10px">${usd(s.pot.buy)} each. ${esc(SPLITS.find(x => x[0] === s.pot.split.join())?.[1] || "")}. Tap a name when they've paid you.</p>
    <div class="here">${list.map(p => `<button data-paid="${esc(p.id)}" aria-pressed="${paid.has(p.id)}" class="${paid.has(p.id) ? "in" : ""}"><span>${esc(p.name)}${s.out?.[p.id] ? `<small>out</small>` : ""}</span>${paid.has(p.id) ? `<b aria-label="paid">$</b>` : ""}</button>`).join("")}</div></div>`;
}
// Organizer, once it's over: who to pay.
function settle(s, podium, name, esc) {
  style(); const l = payouts(s, podium), ok = new Set(s.settled || []); if (!l.length) return "";
  return `<div class="card"><div class="cond" style="color:#ffd76a">Pay the winners</div>${l.map(x => `<div class="potrow"><span>${ord(x.place)}: ${esc(name(x.id))}, <b>${usd(x.amount)}</b></span><button class="btn ${ok.has(x.id) ? "ghost" : ""} sm" data-settle="${esc(x.id)}" aria-pressed="${ok.has(x.id)}">${ok.has(x.id) ? "Paid ✓" : "Mark paid"}</button></div>`).join("")}<p class="small muted" style="margin:10px 0 0">You pay them yourself, the way they'd like it. ${FINE}</p></div>`;
}
// Player: what they owe, and how to pay it.
function card(s, me, esc) {
  if (!s?.pot) return ""; style(); const host = esc(s.host || "the organizer"), paid = (s.paid || []).includes(me), w = links(s, s.pot.buy);
  return `<div class="card"><div class="row"><div class="cond" style="color:#ffd76a">Playing for money</div>${paid ? `<span class="pill lime">You're paid in</span>` : ""}</div><div class="disp potbig">${usd(total(s))}</div>
    <p class="small muted" style="margin:0">${esc(SPLITS.find(x => x[0] === s.pot.split.join())?.[1] || "")}. ${(s.paid || []).length} paid in so far.</p>
    ${paid || s.finished ? "" : `<p style="margin:12px 0 0"><b>Your buy-in is ${usd(s.pot.buy)}.</b> ${s.pot.cash ? `Give ${host} cash${w.length ? ", or:" : "."}` : ""}</p>${w.map(x => `<a class="btn ghost" href="${esc(x.url)}" target="_blank" rel="noopener">Open ${x.app} to pay ${esc(x.to)}</a>`).join("")}<p class="small muted" style="margin:10px 0 0">${host} marks you as paid. ${FINE}</p>`}</div>`;
}
window.PB1Pot = { win, won, load, form, collect, settle, card, payouts, total, usd, line:s => s?.pot ? `Playing for ${usd(total(s))}` : "" };
})();
