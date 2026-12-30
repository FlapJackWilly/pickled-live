// Signing in: an email, then the 6-digit code sent to it. No password.
// Everything here is optional. Pages work the same signed out, and if this file never loads.
(() => {
"use strict";
const URL_ = "https://lhqyeqlmogpqvdndotvh.supabase.co", KEY = "sb_publishable_CqwOb4vFyk22eywrsTlcaw_pn98UJFZ", SLOT = "pb1.account";
const mem = { get: k => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } }, set: (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, JSON.stringify(v)); } catch {} } };
// Inside the PB1 app, the app does the signing in and hands this page a short pass when it needs one.
const APP = window.PB1App?.on && window.PB1App.token ? window.PB1App : null; let appID = "";
const appPass = async () => { try { const t = await APP.token(); if (!t) return null; appID = JSON.parse(atob(t.split(".")[1].replace(/-/g, "+").replace(/_/g, "/"))).sub || ""; return t; } catch { return null; } };
let ses = mem.get(SLOT), why = "", renewing = null;
const keep = v => { ses = v; mem.set(SLOT, v); };
async function call(path, body, token) {
  try {
    const r = await fetch(URL_ + path, { method: "POST", headers: { apikey: KEY, "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) }, body: JSON.stringify(body || {}) });
    const j = await r.json().catch(() => null); return { ok: r.ok, status: r.status, j };
  } catch { return { ok: false, status: 0, j: null }; }
}
const take = j => keep({ at: j.access_token, rt: j.refresh_token, exp: Date.now() + (j.expires_in || 3600) * 1000, id: j.user?.id || ses?.id, email: j.user?.email || ses?.email });
// A pass lasts about an hour, then it's swapped for a new one. Two tabs can't swap it at the same time.
async function pass() {
  if (APP) return appPass();
  if (!ses) return null; if (ses.exp - Date.now() > 60000) return ses.at;
  return renewing = renewing || (async () => {
    const swap = async () => { const now = mem.get(SLOT); if (now && now.rt !== ses?.rt) ses = now; if (!ses) return null; if (ses.exp - Date.now() > 60000) return ses.at;
      const r = await call("/auth/v1/token?grant_type=refresh_token", { refresh_token: ses.rt }); if (r.ok && r.j?.access_token) { take(r.j); return ses.at; } if (r.status === 400 || r.status === 401 || r.status === 403) keep(null); return null; };
    return navigator.locks?.request ? navigator.locks.request("pb1.account", swap) : swap();
  })().finally(() => { renewing = null; });
}
const A = window.PB1Account = {
  open: true,       // shows "Sign in" on the events page
  get on() { return !!APP || !!ses; }, get email() { return ses?.email || ""; }, get why() { return why; },
  async send(email) {
    const r = await call("/auth/v1/otp", { email, create_user: true }); if (r.ok) return true;
    const m = String(r.j?.msg || r.j?.message || r.j?.error_description || ""), c = r.j?.error_code || "";
    why = !r.status ? "No connection. Try again." : r.status === 429 || /rate|limit/i.test(c + m) ? "Too many codes were sent. Wait a few minutes, then try again." : /not authorized|not_authorized/i.test(c + m) ? "Sign-in is still being set up. Try again soon." : /invalid|validate/i.test(c + m) ? "That email doesn't look right." : "The code didn't send. Try again in a minute."; return false;
  },
  async verify(email, token) {
    const r = await call("/auth/v1/verify", { type: "email", email, token }); if (r.ok && r.j?.access_token) { take(r.j); return true; }
    why = !r.status ? "No connection. Try again." : r.status === 429 ? "Too many tries. Wait a few minutes." : "That code didn't work. Check the newest email, or send another."; return false;
  },
  // Asks the database something as this person. Gives back null when it can't.
  async rpc(fn, args) { const t = await pass(); if (!t) return null; const r = await call("/rest/v1/rpc/" + fn, args, t); if (r.status === 401) { if (ses) ses.exp = 0; } why = r.ok ? "" : !r.status ? "No connection. Try again." : r.status === 404 ? "Accounts aren't switched on yet." : "Something went wrong. Try again."; return r.ok ? r.j : null; },
  // Asks something anyone may ask, signed in or not.
  async ask(fn, args) { const r = await call("/rest/v1/rpc/" + fn, args); return r.ok ? r.j : null; },
  // What they can do, remembered so the page can show it right away.
  get last() { const m = ses && mem.get("pb1.plan"); return m && m.id === ses.id ? m : null; },
  async me() { const m = await A.rpc("pb1_me"); if (m?.id) mem.set("pb1.plan", { id: m.id, plan: m.plan, used: m.used, free: m.free, can_run: m.can_run, locked: m.locked, locks_at: m.locks_at, charging: m.charging, monthly: m.monthly, month_used: m.month_used, passes: m.passes, resets: m.resets }); return m; }, save(p) { return A.rpc("pb1_save_me", { p }); },
  // Signing out also clears the events and players kept in this browser, once they're safe in the account.
  token: () => pass(), get id() { return appID || ses?.id || ""; },
  async out(clear = true) {
    if (APP) return;
    const t = await pass(); if (t) await call("/auth/v1/logout?scope=local", {}, t); keep(null); mem.set("pb1.mine", null); mem.set("pb1.plan", null);
    if (clear) { try { Object.keys(localStorage).filter(k => k === "pb1.book" || k === "pb1.run.events" || k.startsWith("pb1.ev.") || k.startsWith("pb1.rules.")).forEach(k => localStorage.removeItem(k)); } catch {} }
  },
};
addEventListener("storage", e => { if (e.key === SLOT) ses = mem.get(SLOT); });
// Their events and player list, the same on every phone. `d` comes from the organizer's page.
A.together = async d => {
  if (!A.on) return null; const me = await A.me(); if (!me?.id) return null;
  const mine = mem.get("pb1.mine"), stranger = mine && mine !== me.id;                 // someone else was signed in here
  const here = stranger ? [] : d.recent(), all = [...here]; (me.events || []).forEach(e => { const x = all.find(y => y.id === e.id); if (!x) all.push(e); else if ((e.at || 0) > (x.at || 0)) Object.assign(x, e); });
  all.sort((a, b) => (b.at || 0) - (a.at || 0)); const list = all.slice(0, 200).map(({ id, name, pin, at }) => ({ id, name, pin, at }));
  d.setRecent(list); if (d.book) { if (me.book_id && me.book_key) await d.book.adopt(me.book_id, me.book_key, stranger); else if (stranger) d.book.fresh(); }
  mem.set("pb1.mine", me.id); const b = d.book?.where(), p = {};
  if (JSON.stringify(list) !== JSON.stringify(me.events || [])) p.events = list; if (b && String(b.id).toLowerCase() !== String(me.book_id || "").toLowerCase()) { p.book_id = b.id.toLowerCase(); p.book_key = b.key; }
  if (Object.keys(p).length) await A.save(p); return me;
};
A.note = list => { if (A.on && mem.get("pb1.mine")) { clearTimeout(A.t); A.t = setTimeout(() => A.save({ events: list.slice(0, 200).map(({ id, name, pin, at }) => ({ id, name, pin, at })) }), 1500); } };
})();
