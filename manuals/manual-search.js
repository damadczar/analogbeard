/* Search in a manual (owner, 2026-11-29: "simple text search"): the manual's generator (tools/manualkit.py) writes
   search-index.js beside the pages, every section's page, heading, anchor and text, from the pages it just wrote. The
   index loads the first time a search box is used; a section matches when it holds every word typed, its heading
   counting most. No server: it works from a local copy too.

   The landing pages search every manual: a <meta name="manual-search"> per manual, with data-base (its folder, from
   this page) and data-manual (its part, written before each result). */
(() => {
  let index = null;
  /* every index sets the same window.MANUAL_SEARCH, so one at a time; a manual that isn't there is skipped */
  function one(meta) {
    return new Promise(res => {
      const el = document.createElement("script"), d = meta ? meta.dataset : {};
      /* another manual's index has no version in its address: a new address each hour, so no cache holds an old one */
      el.src = ((meta && meta.content) || "search-index.js") + (d.base ? "?h=" + Math.floor(Date.now() / 36e5) : "");
      el.onload = () => res((window.MANUAL_SEARCH || []).map(e => d.base ? { ...e, u: d.base + e.u, m: d.manual } : e));
      el.onerror = () => res([]);
      document.head.appendChild(el);
    });
  }
  let loading = null;
  function load() {
    if (loading) return loading;
    const metas = [...document.querySelectorAll('meta[name="manual-search"]')];
    return loading = (async () => {
      let all = [];
      for (const m of metas.length ? metas : [null]) all = all.concat(await one(m));
      return index = all;
    })();
  }
  /* the pages write a true minus (−12V) and en dashes (1980–83); a keyboard types a hyphen: the same here */
  const fold = t => t.toLowerCase().replace(/[\u2212\u2013\u2014]/g, "-");
  const esc = t => t.replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
  function find(q) {
    const words = fold(q).split(/\s+/).filter(Boolean);
    const out = [];
    for (const e of index) {
      const head = fold(e.h), all = head + " " + fold((e.m || "") + " " + e.t);
      if (!words.every(w => all.includes(w))) continue;
      let score = 0;
      for (const w of words) score += (head.includes(w) ? 20 : 0) + all.split(w).length - 1;
      out.push([score, e]);
    }
    return out.sort((a, b) => b[0] - a[0]).slice(0, 12).map(x => x[1]);
  }
  /* the words around the first match, each typed word marked */
  function snippet(text, words) {
    const low = fold(text);
    const at = words.map(w => low.indexOf(w)).filter(n => n >= 0), i = at.length ? Math.min(...at) : 0;
    const from = Math.max(0, i - 60), to = Math.min(text.length, i + 110);
    let s = esc((from ? "…" : "") + text.slice(from, to) + (to < text.length ? "…" : ""));
    for (const w of words) s = s.replace(new RegExp("(" + esc(w).replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + ")", "gi"), "<mark>$1</mark>");
    return s;
  }
  document.querySelectorAll("form.search").forEach(f => {
    const input = f.querySelector("input"), list = f.querySelector(".hits");
    f.addEventListener("submit", e => { e.preventDefault(); const a = list.querySelector("a"); if (a) location.href = a.href; });
    input.addEventListener("focus", load);
    input.addEventListener("input", async () => {
      await load();
      const q = input.value.trim();
      if (q.length < 2) { list.hidden = true; list.innerHTML = ""; return; }
      const words = fold(q).split(/\s+/).filter(Boolean), hits = find(q);
      list.innerHTML = hits.length ? hits.map(e => `<li><a href="${esc(e.u)}"><b>${e.m ? esc(e.m) + " · " : ""}${esc(e.p)}${e.h && e.h !== e.p ? " › " +
        esc(e.h) : ""}</b><span>${snippet(e.t, words)}</span></a></li>`).join("") : '<li class="none">Nothing found</li>';
      list.hidden = false;
    });
    input.addEventListener("keydown", e => { if (e.key === "Escape") { input.value = ""; list.hidden = true; } });
    document.addEventListener("click", e => { if (!f.contains(e.target)) list.hidden = true; });
  });
})();
