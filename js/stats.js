// "Calculate my shelf": what the books you've read cost, and how long you've spent
// watching and listening. Prices and running times come from free sources with no key
// (Apple Books, iTunes, TVmaze). When nothing is found we make a sensible estimate and say so.

const norm = s => (s || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/g, "d").replace(/[^a-z0-9]+/g, " ").trim();

let n = 0;
function jsonp(url, ms = 9000) {
  return new Promise((resolve, reject) => {
    const cb = `__shelvesCalc${++n}`;
    const s = document.createElement("script");
    const done = () => { delete window[cb]; s.remove(); clearTimeout(t); };
    const t = setTimeout(() => { done(); reject(new Error("timeout")); }, ms);
    window[cb] = d => { done(); resolve(d); };
    s.onerror = () => { done(); reject(new Error("jsonp failed")); };
    s.src = url + "&callback=" + cb;
    document.head.appendChild(s);
  });
}
async function getJSON(url, ms = 9000) {
  const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), ms);
  try { const r = await fetch(url, { signal: ctl.signal }); if (!r.ok) throw new Error(r.status); return await r.json(); }
  finally { clearTimeout(t); }
}

// The closest result by title (and author/artist when we have one).
function best(results, it, titleKey, byKey) {
  const t = norm(it.title), by = norm((it.creator || "").split(",")[0]);
  let top = null, score = 0;
  for (const r of results || []) {
    const rt = norm(r[titleKey]); let s = 0;
    if (rt === t) s += 3; else if (rt.startsWith(t) || t.startsWith(rt)) s += 2; else if (rt.includes(t)) s += 1; else continue;
    if (by && norm(r[byKey]).includes(by.split(" ").slice(-1)[0])) s += 2;
    if (s > score) { score = s; top = r; }
  }
  return top;
}

export const CURRENCY = "EUR";
const fmtMoney = v => new Intl.NumberFormat(undefined, { style: "currency", currency: CURRENCY, maximumFractionDigits: 2 }).format(v);
export { fmtMoney };

// Price of one book, in euros. { value, how: "apple" | "estimate" | "yours" }
export async function bookPrice(it) {
  const x = it.extra || {};
  if (typeof x.price === "number") return { value: x.price, how: x.priceHow || "yours" };
  try {
    const q = `${it.title} ${(it.creator || "").split(",")[0]}`.trim();
    const d = await jsonp(`https://itunes.apple.com/search?term=${encodeURIComponent(q)}&media=ebook&entity=ebook&country=de&limit=8`);
    const m = best(d.results, it, "trackName", "artistName");
    if (m && typeof m.price === "number" && m.price > 0) return { value: m.price, how: "apple" };
  } catch { /* fall through to an estimate */ }
  const pages = x.pages;
  return { value: pages ? Math.min(28, Math.max(9, Math.round(7 + pages * 0.02))) : 15, how: "estimate" };
}

// Minutes spent on one film, show or song. { minutes, how, note }
export async function itemMinutes(it) {
  const x = it.extra || {};
  if (typeof x.totalMinutes === "number") return { minutes: x.totalMinutes, how: "saved", note: x.timeNote || "" };
  if (it.kind === "film") {
    if (x.minutes) return { minutes: x.minutes, how: "found" };
    try {
      const d = await jsonp(`https://itunes.apple.com/search?term=${encodeURIComponent(it.title)}&media=movie&entity=movie&limit=8`);
      const m = best(d.results, it, "trackName", "artistName");
      if (m && m.trackTimeMillis) return { minutes: Math.round(m.trackTimeMillis / 60000), how: "found" };
    } catch { /* estimate */ }
    return { minutes: 105, how: "estimate" };
  }
  if (it.kind === "show") {
    try {
      const show = x.tvmaze
        ? await getJSON(`https://api.tvmaze.com/shows/${x.tvmaze}?embed=episodes`)
        : await getJSON(`https://api.tvmaze.com/singlesearch/shows?q=${encodeURIComponent(it.title)}&embed=episodes`);
      const eps = (show._embedded && show._embedded.episodes) || [];
      const fallback = show.averageRuntime || show.runtime || 30;
      const minutes = eps.reduce((a, e) => a + (e.runtime || fallback), 0);
      if (minutes) return { minutes, how: "found", note: document.documentElement.lang === "hr" ? `${eps.length} epizoda` : `${eps.length} episodes` };
    } catch { /* estimate */ }
    return { minutes: 600, how: "estimate" };
  }
  if (it.kind === "song") {
    if (x.seconds) return { minutes: x.seconds / 60, how: "found" };
    try {
      const d = await jsonp(`https://itunes.apple.com/search?term=${encodeURIComponent(`${it.title} ${it.creator || ""}`)}&media=music&entity=song&limit=8`);
      const m = best(d.results, it, "trackName", "artistName");
      if (m && m.trackTimeMillis) return { minutes: m.trackTimeMillis / 60000, how: "found" };
    } catch { /* estimate */ }
    return { minutes: 3.5, how: "estimate" };
  }
  return { minutes: 0, how: "estimate" };
}

export function fmtTime(min) {
  const m = Math.round(min);
  if (m < 60) return `${m} min`;
  const d = Math.floor(m / 1440), h = Math.floor((m % 1440) / 60), r = m % 60;
  return [d ? `${d} d` : "", h ? `${h} h` : "", !d && r ? `${r} min` : ""].filter(Boolean).join(" ");
}

// Run lookups a few at a time so we don't flood the free services.
export async function mapLimit(list, limit, fn, onEach) {
  const out = new Array(list.length); let i = 0, done = 0;
  const worker = async () => { while (i < list.length) { const k = i++; out[k] = await fn(list[k]); onEach && onEach(++done, list.length); } };
  await Promise.all(Array.from({ length: Math.min(limit, list.length) }, worker));
  return out;
}
