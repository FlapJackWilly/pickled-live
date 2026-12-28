// "Try it first": a practice event that never leaves this browser.
// The organizer page (run.html?try=1) and the player page inside it (play.html?try=1) are the real pages. They just
// read and write this list instead of the web database, so nothing is saved, sent or seen by anyone.
(() => {
  if (new URLSearchParams(location.search).get("try") !== "1") return;
  const inside = window.parent !== window && /play\.html/.test(location.pathname);
  let host = window; if (inside) { try { if (parent.PB1TryRows) host = parent; } catch {} }
  const rows = host.PB1TryRows = host.PB1TryRows || [], copy = v => v == null ? v : JSON.parse(JSON.stringify(v)), kept = {};
  let clock = 0;
  const add = r => { clock = Math.max(clock + 1, Date.now()); rows.push(copy({ player: null, match: null, ...r, created_at: new Date(clock).toISOString() })); return true; };
  window.PB1Try = {
    rows, add, inside,
    get(query) {
      const q = new URLSearchParams(query), is = (k, v) => { const f = q.get(k); return !f || !f.startsWith("eq.") || String(v ?? "").toLowerCase() === f.slice(3).toLowerCase(); };
      let out = rows.filter(r => is("kind", r.kind) && is("player", r.player));
      if (/desc/.test(q.get("order") || "")) out = [...out].reverse();
      return copy(out.slice(0, +q.get("limit") || out.length));
    },
    rpc(fn, a) { if (fn === "pb1_org_post") add({ event: a.p_event, kind: a.p_kind, payload: a.p_payload, player: a.p_player, match: a.p_match }); return true; },
    // Kept only until the page closes, so a practice name or PIN never mixes with real ones.
    store: { get: k => copy(kept[k] ?? null), set: (k, v) => { kept[k] = copy(v); } },
    // The phone only moves along while someone's looking at it, so nothing plays to an empty room.
    seen: () => { try { return !window.frameElement || window.frameElement.getClientRects().length > 0; } catch { return true; } },
  };
})();
