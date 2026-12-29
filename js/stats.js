// "Calculate my shelf": what the books you've read cost, and how long you've spent
// watching and listening. Prices and running times come from free sources with no key
// (Croatian bookshops, Apple Books, iTunes, TVmaze, Wikidata). When nothing is found we make a sensible estimate and say so.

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

// ── Croatian bookshops ──
// These run WooCommerce, whose public product search answers JSONP. The reply is a script, so
// it runs in a sandboxed frame with an origin of its own: it can't touch this page or a sign-in.
const HR_SHOPS = ["www.vbz.hr", "mozaik-knjiga.hr", "stilus-knjiga.hr"];
let frame = null, asked = 0;
const waiting = new Map();
function shopFrame() {
  return frame || (frame = new Promise((resolve, reject) => {
    const f = document.createElement("iframe");
    f.setAttribute("sandbox", "allow-scripts"); f.hidden = true; f.title = "prices";
    f.srcdoc = `<script>addEventListener("message", e => {
      const { id, url } = e.data, cb = "cb" + id, s = document.createElement("script");
      const end = (ok, data) => { delete window[cb]; s.remove(); parent.postMessage({ id, ok, data }, "*"); };
      window[cb] = d => end(true, d); s.onerror = () => end(false);
      s.src = url + "&_jsonp=" + cb; document.head.appendChild(s);
    });<\/script>`;
    addEventListener("message", e => {
      if (e.source !== f.contentWindow || !e.data) return;
      const w = waiting.get(e.data.id); if (w) { waiting.delete(e.data.id); w(e.data); }
    });
    f.onload = () => resolve(f.contentWindow); f.onerror = reject;
    document.body.appendChild(f);
  }));
}
async function shopSearch(shop, q, ms = 10000) {
  const win = await shopFrame(); const id = ++asked;
  return new Promise((resolve, reject) => {
    const t = setTimeout(() => { waiting.delete(id); reject(new Error("timeout")); }, ms);
    waiting.set(id, m => { clearTimeout(t); m.ok && Array.isArray(m.data) ? resolve(m.data) : reject(new Error("shop failed")); });
    win.postMessage({ id, url: `https://${shop}/wp-json/wc/store/v1/products?per_page=10&search=${encodeURIComponent(q)}` }, "*");
  });
}
const plain = h => new DOMParser().parseFromString(String(h || ""), "text/html").body.textContent;

// Does this text name the author? Croatian bends and respells names (Tolstoy, Tolstoja), so the
// start of the surname is enough; a very short surname needs the first name too.
function namesAuthor(text, creator) {
  const who = norm((creator || "").split(",")[0]).split(" ").filter(w => w.length > 1); if (!who.length) return false;
  const words = norm(text).split(" "), last = who[who.length - 1];
  const has = w => words.some(x => x.startsWith(w.slice(0, 5)));
  return last.length >= 4 ? has(last) : who.every(w => has(w.length > 3 ? w : w.slice(0, 2)));
}

// The euro price of exactly this book in one shop's results, or null.
function shopPrice(products, titles, creators) {
  const want = titles.map(norm).filter(Boolean); const found = [];
  for (const p of products) {
    const attr = n => (p.attributes || []).filter(a => n.test(a.name)).flatMap(a => a.terms || []).map(x => plain(x.name)).join(" ");
    if (![plain(p.name), attr(/izvornik/i)].some(n => want.includes(norm(n)))) continue;
    if ((p.categories || []).some(c => /^(strip|stripovi|manga|igre|igračke|film|glazba)$/i.test(plain(c.name)))) continue;
    const text = [attr(/autor/i), p.short_description, p.description, ...(p.tags || []).map(x => x.name)].map(plain).join(" ");
    if (!creators.some(c => namesAuthor(text, c))) continue;
    const m = p.prices || {}, value = parseInt(m.price, 10) / 10 ** (m.currency_minor_unit ?? 2);
    if (m.currency_code === "EUR" && value > 0) found.push({ value, stock: p.is_in_stock });
  }
  found.sort((a, b) => (b.stock - a.stock) || (a.value - b.value));
  return found[0] || null;
}

// The Croatian title of a book known by another one, from Wikidata, checked against its author.
async function croatianTitle(title, creator) {
  const s = await wdJSON(`https://www.wikidata.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(`${title} haswbstatement:P50`)}&srlimit=8&format=json&origin=*`);
  const ids = ((s.query && s.query.search) || []).map(h => h.title).filter(id => /^Q\d+$/.test(id)); if (!ids.length) return "";
  const sparql = `SELECT ?b ?hr ?name ?by WHERE {
    VALUES ?b { ${ids.map(id => "wd:" + id).join(" ")} }
    ?b rdfs:label ?hr. FILTER(LANG(?hr) = "hr")
    ?b wdt:P50/rdfs:label ?by. FILTER(LANG(?by) IN ("en", "mul", "hr"))
    { ?b rdfs:label ?name } UNION { ?b skos:altLabel ?name } FILTER(LANG(?name) IN ("en", "mul"))
  }`;
  const d = await wdJSON(`https://query.wikidata.org/sparql?format=json&query=${encodeURIComponent(sparql)}`, 15000);
  const hit = d.results.bindings.find(r => norm(r.name.value) === norm(title) && namesAuthor(r.by.value, creator));
  return hit ? hit.hr.value.replace(/\s*\([^)]*\)$/, "") : "";
}

// { value } from a Croatian shop, null when none has it. Throws when we couldn't ask properly,
// so "not sold here" is only ever remembered when it's true. Answers are kept for a week.
const SHOP_KEY = "shelves.hrPrices", WEEK = 7 * 864e5;
async function croatianPrice(it) {
  const creator = (it.creator || "").split(",").find(c => norm(c) && norm(c) !== norm(it.title)) || ""; // some entries repeat the title there
  if (!norm(it.title) || !norm(creator)) return null; // can't be sure whose book it is
  const key = norm(it.title) + "|" + norm(creator);
  const memo = () => { try { return JSON.parse(localStorage.getItem(SHOP_KEY)) || {}; } catch { return {}; } };
  const old = memo()[key]; if (old && Date.now() - old.at < WEEK) return old.value ? { value: old.value } : null;
  let failed = 0;
  const ask = async titles => {
    const got = await Promise.all(HR_SHOPS.map(shop => shopSearch(shop, titles[0]).then(r => shopPrice(r, titles, [creator]), () => { failed++; return null; })));
    return got.filter(Boolean).sort((a, b) => (b.stock - a.stock) || (a.value - b.value))[0] || null;
  };
  let hit = await ask([it.title]);
  if (!hit) {
    let hr = "";
    try { hr = await croatianTitle((it.extra && it.extra.original) || it.title, creator); } catch { failed++; }
    if (hr && norm(hr) !== norm(it.title)) hit = await ask([hr]);
  }
  if (!hit && failed) throw new Error("a shop didn't answer");
  try { const m = memo(); m[key] = { value: hit ? hit.value : 0, at: Date.now() }; localStorage.setItem(SHOP_KEY, JSON.stringify(m)); } catch { /* full or blocked: ask again next time */ }
  return hit;
}

// The same book on Apple Books, not a study guide, a box set or another author's book.
const NOT_THE_BOOK = /\b(summary|study guide|sparknotes|cliffsnotes|analysis|workbook|companion|box(ed)? set|collection|trilogy|omnibus|zusammenfassung|lekture|interpretation|sammelband)\b/;
function appleBook(results, it) {
  const t = norm(it.title), base = s => norm((s || "").split(/[:(]|\s[–—-]\s/)[0]); let top = null, score = 0;
  for (const r of results || []) {
    const rt = norm(r.trackName); if (!(r.price > 0) || (NOT_THE_BOOK.test(rt) && !NOT_THE_BOOK.test(t))) continue;
    if (norm(it.creator) && !namesAuthor(r.artistName, it.creator)) continue;
    const p = rt === t ? 2 : base(r.trackName) === t || rt === base(it.title) ? 1 : 0;
    if (p > score) { score = p; top = r; }
  }
  return top;
}

// Price of one book, in euros: a Croatian shop first, then online, then an estimate.
// { value, how: "hr" | "online" | "estimate" | "yours", save }, save being what to remember on
// your own item. "apple" is what older versions saved for an online price.
export async function bookPrice(it) {
  const x = it.extra || {}, had = typeof x.price === "number";
  const how = had ? (x.priceHow === "apple" ? "online" : x.priceHow || "yours") : "";
  if (had && (how !== "online" || x.hrChecked)) return { value: x.price, how };
  let checked = true;
  try {
    const hr = await croatianPrice(it);
    if (hr) return { value: hr.value, how: "hr", save: { price: hr.value, priceHow: "hr" } };
  } catch { checked = false; }
  if (had) return { value: x.price, how, save: checked ? { priceHow: "online", hrChecked: true } : null };
  try {
    const q = `${it.title} ${(it.creator || "").split(",")[0]}`.trim();
    const d = await jsonp(`https://itunes.apple.com/search?term=${encodeURIComponent(q)}&media=ebook&entity=ebook&country=de&limit=12`);
    const m = appleBook(d.results, it);
    if (m) return { value: m.price, how: "online", save: { price: m.price, priceHow: "online", ...(checked ? { hrChecked: true } : {}) } };
  } catch { /* fall through to an estimate */ }
  const pages = x.pages;
  return { value: pages ? Math.min(28, Math.max(9, Math.round(7 + pages * 0.02))) : 15, how: "estimate" };
}

// A film's running time or genres from Wikidata. Films sharing a title are
// told apart by year and director; a film whose title doesn't match is never used.
const WD_FILMS = ["Q11424", "Q202866", "Q506240", "Q24862", "Q93204", "Q29168811", "Q20650540"]; // film, animated, TV, short, documentary, animated feature, anime
const WD_UNIT = { Q7727: 1, Q11574: 1 / 60, Q25235: 60 };
// Wikidata answers 429 when asked too fast: wait a little and ask again.
async function wdJSON(url, ms = 9000) {
  for (let go = 0; ; go++) {
    try { return await getJSON(url, ms); }
    catch (e) { if (e.message !== "429" || go >= 2) throw e; await new Promise(r => setTimeout(r, 4000 * (go + 1))); }
  }
}
async function wikidataFilm(it, want) {
  const title = (it.title || "").replace(/["\\]/g, " ").trim(); if (!norm(title)) return null;
  const year = parseInt(it.year, 10) || 0;
  const find = async words => {
    const q = `${words} haswbstatement:${WD_FILMS.map(c => "P31=" + c).join("|")}`;
    const s = await wdJSON(`https://www.wikidata.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(q)}&srlimit=20&format=json&origin=*`);
    return ((s.query && s.query.search) || []).map(h => h.title).filter(id => /^Q\d+$/.test(id));
  };
  // Descriptions read "2010 film by …", so the year finds the right one among many namesakes.
  let ids = year ? await find(`${title} ${year}`) : [];
  if (!ids.length) ids = await find(title);
  if (!ids.length) return null;
  // Genres (P136), and animated films by what they are (P31).
  const wanted = want === "genres"
    ? `{ ?f wdt:P136/rdfs:label ?genre } UNION { ?f wdt:P31/rdfs:label ?genre. FILTER(CONTAINS(?genre, "anim")) } FILTER(LANG(?genre) IN ("en", "mul"))`
    : `?f p:P2047/psv:P2047 [ wikibase:quantityAmount ?amount; wikibase:quantityUnit ?unit ].`;
  const sparql = `SELECT ?f ?amount ?unit ?genre ?date ?name ?dir WHERE {
    VALUES ?f { ${ids.map(id => "wd:" + id).join(" ")} }
    ${wanted}
    OPTIONAL { ?f wdt:P577 ?date }
    OPTIONAL { ?f wdt:P57/rdfs:label ?dir. FILTER(LANG(?dir) IN ("en", "mul")) }
    { ?f rdfs:label ?name } UNION { ?f skos:altLabel ?name } UNION { ?f wdt:P1476 ?name }
    FILTER(LANG(?name) IN ("en", "hr", "mul") || EXISTS { ?f wdt:P1476 ?name })
  }`;
  const d = await wdJSON(`https://query.wikidata.org/sparql?format=json&query=${encodeURIComponent(sparql)}`, 15000);
  const films = new Map();
  for (const r of d.results.bindings) {
    const rate = r.unit && WD_UNIT[r.unit.value.split("/").pop()]; if (!rate && !r.genre) continue;
    const f = films.get(r.f.value) || { mins: new Set(), genres: new Set(), years: new Set(), names: new Set(), dirs: new Set() };
    if (rate) f.mins.add(Math.round(parseFloat(r.amount.value) * rate));
    if (r.genre) f.genres.add(r.genre.value);
    f.names.add(norm(r.name.value));
    if (r.date) f.years.add(+r.date.value.slice(0, 4));
    if (r.dir) f.dirs.add(norm(r.dir.value));
    films.set(r.f.value, f);
  }
  const t = norm(title), by = norm((it.creator || "").split(",")[0]).split(" ").pop();
  let top = null, score = 0;
  for (const id of ids) { // in search order, so the best-known film wins a tie
    const f = films.get("http://www.wikidata.org/entity/" + id);
    if (!f || !f.names.has(t)) continue;
    let p = 1;
    if (year) { // a namesake from another year is worse than an honest estimate
      if (f.years.has(year)) p += 3; else if ([...f.years].some(y => Math.abs(y - year) <= 1)) p += 2; else continue;
    }
    if (by && [...f.dirs].some(n => n.split(" ").includes(by))) p += 3;
    if (p > score) { score = p; top = f; }
  }
  return top;
}
async function wikidataMinutes(it) {
  const top = await wikidataFilm(it, "minutes");
  const mins = top ? [...top.mins].filter(m => m > 0) : [];
  return mins.length ? Math.min(...mins) : null; // several cuts listed: the shortest is usually the cinema one
}

// "science fiction film" → "Science Fiction". Throws when Wikidata couldn't be asked.
export async function filmGenres(it) {
  const top = await wikidataFilm(it, "genres"); if (!top) return [];
  return [...new Set([...top.genres].map(g => g.replace(/\b(feature |television )?films?\b/gi, "").replace(/\s+/g, " ").trim().replace(/(^|[\s-])\w/g, c => c.toUpperCase())))].filter(Boolean).sort();
}

// Minutes spent on one film, show or song. { minutes, how, note }
export async function itemMinutes(it) {
  const x = it.extra || {};
  if (typeof x.totalMinutes === "number") return { minutes: x.totalMinutes, how: "saved", note: x.timeNote || "" };
  if (it.kind === "film") {
    if (x.minutes) return { minutes: x.minutes, how: "found" };
    // Not iTunes: its film search comes back empty, and asking uses up the limit book prices need.
    try {
      const minutes = await wikidataMinutes(it);
      if (minutes) return { minutes, how: "found" };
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
