// Weak signal. A request that never answers gives up, so a page can try again, and a page that was waiting looks the moment
// the phone wakes up or gets its signal back.
(() => {
  const send = window.fetch.bind(window), OURS = /supabase\.co|apple-cloudkit\.com/;
  window.fetch = (u, o = {}) => {
    if (o.signal || typeof AbortController === "undefined" || !OURS.test(String(u?.url || u))) return send(u, o);
    // Twelve seconds, plus time for anything big to go up on slow Wi-Fi. Once it starts answering, it gets forty more.
    const c = new AbortController(), size = typeof o.body === "string" ? o.body.length : o.body?.size || 0; let t = setTimeout(() => c.abort(), 12000 + size / 15);
    return send(u, { ...o, signal: c.signal }).then(r => { clearTimeout(t); t = setTimeout(() => c.abort(), 40000); return r; }, e => { clearTimeout(t); throw e; });
  };
  window.PB1Nap = ms => new Promise(done => {
    const end = () => { clearTimeout(t); document.removeEventListener("visibilitychange", up); removeEventListener("online", end); done(); }, up = () => { if (!document.hidden) end(); }, t = setTimeout(end, ms);
    document.addEventListener("visibilitychange", up); addEventListener("online", end);
  });
})();
