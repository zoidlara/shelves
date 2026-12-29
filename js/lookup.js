// Finding books, films and shows online. All sources are free and need no account.
import { TMDB_API_KEY } from "./config.js";
import { searchHrShops } from "./hrshops.js";

const strip = (html = "") => {
  const d = document.createElement("div"); d.innerHTML = html; return (d.textContent || "").replace(/\s+/g, " ").trim();
};
// Fold accents (č→c, š→s, đ→d…) instead of dropping them, so "Čarobnjak" still matches "Carobnjak".
const norm = s => (s || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/g, "d").replace(/ł/g, "l").replace(/[^a-z0-9]+/g, " ").trim();
// Croatian letters in the query, or a visitor who chose Croatian: look in Croatian catalogues too.
const croatian = q => /[čćšžđ]/i.test(q) || document.documentElement.lang === "hr";
const https = u => (u || "").replace(/^http:/, "https:");

async function getJSON(url, ms = 9000) {
  const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), ms);
  try {
    const r = await fetch(url, { signal: ctl.signal });
    if (!r.ok) throw new Error(r.status);
    return await r.json();
  } finally { clearTimeout(t); }
}

let jsonpN = 0;
function jsonp(url, ms = 9000) {
  return new Promise((resolve, reject) => {
    const cb = `__shelvesJsonp${++jsonpN}`;
    const s = document.createElement("script");
    const done = () => { delete window[cb]; s.remove(); clearTimeout(t); };
    const t = setTimeout(() => { done(); reject(new Error("timeout")); }, ms);
    window[cb] = data => { done(); resolve(data); };
    s.onerror = () => { done(); reject(new Error("jsonp failed")); };
    s.src = url + (url.includes("?") ? "&" : "?") + "callback=" + cb;
    document.head.appendChild(s);
  });
}

const tidyGenres = list => {
  const out = [];
  for (const g of list || []) {
    for (const part of String(g).split(/\s*[\/&,]\s*/)) {
      const p = part.trim().replace(/\bfiction\b/i, "").replace(/\s+/g, " ").trim();
      if (!p || p.length > 22 || /general|juvenile|accessible|large type|nyt|reading level|in library|protected|overdrive/i.test(p)) continue;
      const nice = p.replace(/\b\w/g, c => c.toUpperCase());
      if (!out.some(o => o.toLowerCase() === nice.toLowerCase())) out.push(nice);
    }
  }
  return out.slice(0, 5);
};

/* ───────────── Books ───────────── */
async function googleBooks(q, lang = "") {
  const d = await getJSON(`https://www.googleapis.com/books/v1/volumes?q=${encodeURIComponent(q)}&maxResults=10&printType=books${lang ? `&langRestrict=${lang}` : ""}`);
  return (d.items || []).map(v => {
    const i = v.volumeInfo || {};
    let cover = i.imageLinks && (i.imageLinks.extraLarge || i.imageLinks.large || i.imageLinks.medium || i.imageLinks.thumbnail);
    cover = cover ? https(cover).replace("&edge=curl", "").replace(/zoom=\d/, "zoom=1") : "";
    const isbn = (i.industryIdentifiers || []).find(x => x.type === "ISBN_13") || (i.industryIdentifiers || [])[0];
    return {
      kind: "book", title: i.title + (i.subtitle && i.subtitle.length < 40 ? `: ${i.subtitle}` : ""),
      creator: (i.authors || []).join(", "), year: (i.publishedDate || "").slice(0, 4),
      description: strip(i.description || ""), cover, genres: tidyGenres(i.categories),
      extra: { pages: i.pageCount || null, isbn: isbn ? isbn.identifier : null, lang: i.language || "" }, from: "Google Books",
    };
  });
}

async function openLibrary(q, lang = "") {
  // lang=hr makes Open Library show the Croatian edition's title where one exists.
  const d = await getJSON(`https://openlibrary.org/search.json?q=${encodeURIComponent(q)}&limit=10&fields=key,title,author_name,first_publish_year,cover_i,subject,number_of_pages_median${lang ? `&lang=${lang}` : ""}`);
  return (d.docs || []).map(b => ({
    kind: "book", title: b.title, creator: (b.author_name || []).slice(0, 2).join(", "), year: b.first_publish_year ? String(b.first_publish_year) : "",
    description: "", cover: b.cover_i ? `https://covers.openlibrary.org/b/id/${b.cover_i}-L.jpg` : "",
    genres: tidyGenres((b.subject || []).slice(0, 12)), extra: { pages: b.number_of_pages_median || null, olKey: b.key }, from: "Open Library",
  }));
}

async function olDescription(key) {
  try {
    const w = await getJSON(`https://openlibrary.org${key}.json`, 6000);
    const d = typeof w.description === "string" ? w.description : (w.description && w.description.value) || "";
    return d.replace(/\(\[source\].*$/s, "").replace(/-{3,}.*$/s, "").trim();
  } catch { return ""; }
}

async function appleBooks(q) {
  const d = await jsonp(`https://itunes.apple.com/search?term=${encodeURIComponent(q)}&media=ebook&entity=ebook&limit=10`);
  return (d.results || []).map(b => ({
    kind: "book", title: b.trackName, creator: (b.artistName || "").replace(/\s*&\s*/g, ", "), year: (b.releaseDate || "").slice(0, 4),
    description: strip(b.description || ""), cover: (b.artworkUrl100 || "").replace(/\/\d+x\d+bb\./, "/600x900bb."),
    genres: tidyGenres((b.genres || []).filter(g => !/^books$/i.test(g))), extra: { pages: null, isbn: null }, from: "Apple Books",
  }));
}

/* Croatian titles. Apple Books and Open Library mostly know a book by its original
   or English title, and Google Books often runs out of its free daily quota. Wikidata
   (the open catalogue behind Wikipedia) knows most books by their Croatian title too,
   with the author, the year and the original title. We use that original title to
   borrow a cover and blurb from the other catalogues, and keep the Croatian title. */
const WD = "https://www.wikidata.org/w/api.php";
const BOOKISH = /\b(roman|knjig|novel|book|zbirk|pripovijet|pripovijest|bajk|slikovnic|strip|ep\b|epsk|drama|poem|pjesm|priča|prica|serijal|series|novella|literary|written work|trilogi|memoar|biografij|esej)/i;
async function wdEntities(ids, props) {
  if (!ids.length) return {};
  const d = await getJSON(`${WD}?action=wbgetentities&ids=${ids.join("|")}&props=${props}&languages=hr|en|bs|sr&format=json&origin=*`, 7000);
  return d.entities || {};
}
const wdLabel = (e, langs = ["hr", "bs", "sr", "en"]) => { for (const l of langs) if (e && e.labels && e.labels[l]) return e.labels[l].value; return ""; };
const wdClaimIds = (e, p) => ((e.claims && e.claims[p]) || []).map(c => c.mainsnak && c.mainsnak.datavalue && c.mainsnak.datavalue.value && c.mainsnak.datavalue.value.id).filter(Boolean);
const wdYear = e => { const c = ((e.claims && e.claims.P577) || [])[0]; const t = c && c.mainsnak.datavalue && c.mainsnak.datavalue.value.time; return t ? t.slice(1, 5).replace(/^0+/, "") : ""; };

async function wikidataBooks(q) {
  // Two searches: by label (fast, but films often crowd out the book), and a full-text
  // search limited to items that have an author (P50), which finds the novel itself.
  const [lab, ful] = await Promise.allSettled([
    getJSON(`${WD}?action=wbsearchentities&search=${encodeURIComponent(q)}&language=hr&uselang=hr&type=item&limit=15&format=json&origin=*`, 7000),
    getJSON(`${WD}?action=query&list=search&srsearch=${encodeURIComponent(q + " haswbstatement:P50")}&srlimit=8&format=json&origin=*`, 7000),
  ]);
  const byAuthor = ful.status === "fulfilled" ? ((ful.value.query && ful.value.query.search) || []).map(h => ({ id: h.title, description: "" })) : [];
  const byLabel = lab.status === "fulfilled" ? (lab.value.search || []).filter(h => BOOKISH.test(h.description || "") || !h.description) : [];
  const hits = [];
  for (const h of [...byAuthor, ...byLabel]) if (/^Q\d+$/.test(h.id) && !hits.some(x => x.id === h.id)) hits.push(h);
  if (!hits.length) return [];
  const ents = await wdEntities(hits.slice(0, 20).map(h => h.id), "labels|descriptions|claims|sitelinks");
  const isFilm = e => /\b(film|serijal filmova|tv serij|television|video ?game|videoigr)/i.test((((e.descriptions || {}).hr || (e.descriptions || {}).en) || {}).value || "");
  const books = hits.map(h => ents[h.id]).filter(e => e && !isFilm(e) && (wdClaimIds(e, "P50").length || BOOKISH.test(((e.descriptions || {}).hr || (e.descriptions || {}).en || {}).value || "")));
  const authorIds = [...new Set(books.flatMap(e => wdClaimIds(e, "P50").slice(0, 2)))];
  const authors = await wdEntities(authorIds.slice(0, 40), "labels").catch(() => ({}));
  const nq = norm(q);
  return Promise.all(books.slice(0, 6).map(async e => {
    const hr = wdLabel(e);
    const en = (e.labels && e.labels.en && e.labels.en.value) || "";
    const title = norm(hr).includes(nq) || !en ? hr : (norm(en).includes(nq) ? en : hr);
    const creator = wdClaimIds(e, "P50").slice(0, 2).map(id => wdLabel(authors[id], ["hr", "en", "bs"])).filter(Boolean).join(", ");
    let description = "";
    const hrwiki = e.sitelinks && e.sitelinks.hrwiki && e.sitelinks.hrwiki.title;
    if (hrwiki) {
      try { const p = await getJSON(`https://hr.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(hrwiki.replace(/ /g, "_"))}`, 6000); description = p.extract || ""; } catch { /* no blurb */ }
    }
    return { kind: "book", title, creator, year: wdYear(e), description, cover: "", genres: [], extra: { pages: null, isbn: null, original: en && en !== title ? en : "", lang: "hr" }, from: "Wikidata" };
  }));
}

// Borrow a cover, blurb, pages and genres for a Croatian title from its original edition.
async function fillFromOriginal(b) {
  const name = b.extra.original || b.title;
  const author = (b.creator || "").split(",")[0];
  const [a, o] = await Promise.allSettled([appleBooks(`${name} ${author}`.trim()), openLibrary(`${name} ${author}`.trim())]);
  const pool = [...(a.status === "fulfilled" ? a.value : []), ...(o.status === "fulfilled" ? o.value : [])];
  const last = norm(author).split(" ").slice(-1)[0];
  const twin = pool.find(x => (norm(x.title).startsWith(norm(name)) || norm(name).startsWith(norm(x.title))) && (!last || norm(x.creator).includes(last)) && x.cover)
    || pool.find(x => last && norm(x.creator).includes(last) && x.cover && norm(x.title).split(" ")[0] === norm(name).split(" ")[0]);
  if (!twin) return b;
  if (!b.cover) b.cover = twin.cover;
  if (!b.description) b.description = twin.description;
  if (!b.genres.length) b.genres = twin.genres;
  if (!b.extra.pages) b.extra.pages = twin.extra.pages;
  if (!b.year) b.year = twin.year;
  if (!b.creator) b.creator = twin.creator;
  if (!b.description && twin.extra.olKey) b.extra.olKey = twin.extra.olKey;
  return b;
}

export async function searchBooks(q) {
  // Several free sources at once; whichever answers fills in the others' gaps.
  const hr = croatian(q);
  const jobs = [appleBooks(q), googleBooks(q), openLibrary(q, hr ? "hr" : "")];
  if (hr) jobs.push(wikidataBooks(q), googleBooks(q, "hr"), searchHrShops(q, norm));
  const [a, g, o, w, gh, sh] = await Promise.allSettled(jobs);
  const ok = r => (r && r.status === "fulfilled" ? r.value : []);
  let ab = ok(a), gb = ok(g), ol = ok(o);
  // Croatian editions first: Google's Croatian-only results, then Wikidata's.
  let wd = ok(w);
  if (hr && wd.length) wd = await Promise.all(wd.map(b => fillFromOriginal(b).catch(() => b)));
  gb = [...ok(gh), ...gb];
  // Croatian bookshops know translated books by their Croatian title; Stilus even gives the original title.
  let shops = ok(sh);
  if (shops.length) shops = await Promise.all(shops.map(b => (b.extra.original ? fillFromOriginal(b).catch(() => b) : b)));
  // Same book only when the titles match once edition notes are dropped ("Igre gladi – izdanje 2025.")
  // or one is the other plus a subtitle after a colon. "Igre gladi" and "Igre gladi – Svitanje nad
  // žetvom" are different books in one series and must stay apart.
  const base = t => norm(String(t || "").replace(/\s*[-–—(,]\s*(novo\s+)?(izdanje|edition|meki uvez|tvrdi uvez|paperback|hardcover)\b.*$/i, ""));
  const main = t => base(String(t || "").split(":")[0]);
  const same = (x, b) => base(x.title) === base(b.title) || (/:/.test(x.title) !== /:/.test(b.title)) && main(x.title) === main(b.title);
  const out = [];
  for (const b of hr ? [...shops, ...gb, ...wd, ...ab] : [...ab, ...gb]) {
    const names = c => norm(c).split(" ").filter(w => w.length > 2);
    const sameAuthor = (x, y) => !x.creator || !y.creator || names(x.creator).some(w => names(y.creator).includes(w));
    const twin = out.find(x => same(x, b) && sameAuthor(x, b));
    if (twin) { // already have it from another source: only fill what is missing
      if (!twin.description) twin.description = b.description;
      if (!twin.cover) twin.cover = b.cover;
      if (!twin.genres.length) twin.genres = b.genres;
      if (!twin.extra.pages) twin.extra.pages = b.extra.pages;
      if (!twin.extra.isbn) twin.extra.isbn = b.extra.isbn;
      if (!twin.year && b.creator) twin.year = b.year; // never take a year from a record with no author
      continue;
    }
    out.push(b);
  }
  // Open Library: earliest year, bigger cover when we have none, subjects as genres.
  for (const b of out) {
    const twin = ol.find(x => same(x, b));
    if (!twin) continue;
    if (twin.cover && !b.cover) b.cover = twin.cover;
    if (!b.genres.length) b.genres = twin.genres;
    // Open Library's year is the original's (or a stray record's): keep it off Croatian editions.
    if (twin.year && b.extra.lang !== "hr" && (!b.year || twin.year < b.year)) b.year = twin.year;
    if (!b.extra.pages) b.extra.pages = twin.extra.pages;
    if (!b.description) b.extra.olKey = twin.extra.olKey;
    twin._used = true;
  }
  for (const b of ol) if (!b._used) out.push(b);
  // de-duplicate same title+author
  const seen = new Set();
  let uniq = out.filter(b => { const k = norm(b.title) + "|" + norm(b.creator).split(" ")[0]; if (seen.has(k)) return false; seen.add(k); return true; });
  // Closest titles first, so the Croatian edition you typed isn't pushed off the list by translations.
  const nq = norm(q);
  const rank = b => { const t = base(b.title); return (t === nq ? 0 : t.startsWith(nq) ? 1 : t.includes(nq) || nq.includes(t) ? 2 : 3) - (hr && b.extra.lang === "hr" ? 0.5 : 0) + (b.cover ? 0 : 0.3); };
  uniq = uniq.map((b, i) => [b, i]).sort((x, y) => rank(x[0]) - rank(y[0]) || x[1] - y[1]).map(x => x[0]);
  // fill missing descriptions from Open Library for the top results
  await Promise.all(uniq.slice(0, 4).map(async b => {
    if (!b.description && b.extra.olKey) b.description = await olDescription(b.extra.olKey);
  }));
  return uniq.slice(0, 8);
}

/* ───────────── Films ───────────── */
async function tmdbFilms(q) {
  const d = await getJSON(`https://api.themoviedb.org/3/search/movie?api_key=${TMDB_API_KEY}&query=${encodeURIComponent(q)}`);
  return (d.results || []).slice(0, 8).map(m => ({
    kind: "film", title: m.title, creator: "", year: (m.release_date || "").slice(0, 4), description: m.overview || "",
    cover: m.poster_path ? `https://image.tmdb.org/t/p/w500${m.poster_path}` : "", genres: [], extra: { tmdb: m.id }, from: "TMDB",
  }));
}

async function itunes(q, media, entity) {
  const d = await jsonp(`https://itunes.apple.com/search?term=${encodeURIComponent(q)}&media=${media}&entity=${entity}&limit=10`);
  return d.results || [];
}

async function itunesFilms(q) {
  return (await itunes(q, "movie", "movie")).map(m => ({
    kind: "film", title: m.trackName, creator: m.artistName || "", year: (m.releaseDate || "").slice(0, 4),
    description: m.longDescription || m.shortDescription || "",
    cover: (m.artworkUrl100 || "").replace(/\/\d+x\d+bb\./, "/600x900bb."),
    genres: tidyGenres([m.primaryGenreName]), extra: { minutes: m.trackTimeMillis ? Math.round(m.trackTimeMillis / 60000) : null }, from: "iTunes",
  }));
}

async function wikiFilms(q) {
  const s = await getJSON(`https://en.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(q + " film")}&srlimit=5&format=json&origin=*`);
  const hits = (s.query && s.query.search) || [];
  const out = await Promise.all(hits.map(async h => {
    try {
      const p = await getJSON(`https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(h.title.replace(/ /g, "_"))}`);
      if (!/film|movie/i.test(p.description || "")) return null;
      return {
        kind: "film", title: p.title.replace(/\s*\((\d{4} )?film\)$/i, ""), creator: "", year: ((p.description || "").match(/\b(19|20)\d{2}\b/) || [""])[0],
        description: p.extract || "", cover: p.originalimage ? p.originalimage.source : (p.thumbnail ? p.thumbnail.source : ""),
        genres: [], extra: {}, from: "Wikipedia",
      };
    } catch { return null; }
  }));
  return out.filter(Boolean);
}

export async function searchFilms(q) {
  const sources = [itunesFilms(q), wikiFilms(q)];
  if (TMDB_API_KEY) sources.unshift(tmdbFilms(q));
  const res = await Promise.allSettled(sources);
  const lists = res.map(r => (r.status === "fulfilled" ? r.value : []));
  const out = [];
  for (const list of lists) {
    for (const f of list) {
      const twin = out.find(x => norm(x.title) === norm(f.title) && (!x.year || !f.year || x.year === f.year));
      if (twin) {
        if (!twin.description && f.description) twin.description = f.description;
        if (!twin.creator && f.creator) twin.creator = f.creator;
        if (!twin.cover && f.cover) twin.cover = f.cover;
        if (!twin.genres.length) twin.genres = f.genres;
      } else out.push(f);
    }
  }
  return out.slice(0, 8);
}

/* ───────────── TV shows ───────────── */
export async function searchShows(q) {
  const d = await getJSON(`https://api.tvmaze.com/search/shows?q=${encodeURIComponent(q)}`);
  return (d || []).slice(0, 8).map(({ show: s }) => ({
    kind: "show", title: s.name, creator: (s.network && s.network.name) || (s.webChannel && s.webChannel.name) || "",
    year: (s.premiered || "").slice(0, 4), description: strip(s.summary || ""),
    cover: s.image ? https(s.image.original || s.image.medium) : "", genres: tidyGenres(s.genres),
    extra: { tvmaze: s.id, ended: s.ended || null }, from: "TVmaze",
  }));
}

/* ───────────── Songs (preview, for later) ───────────── */
async function itunesSongs(q) {
  return (await itunes(q, "music", "song")).map(m => ({
    kind: "song", title: m.trackName, creator: m.artistName || "", year: (m.releaseDate || "").slice(0, 4),
    description: m.collectionName ? `From the album “${m.collectionName}”.` : "",
    cover: (m.artworkUrl100 || "").replace(/\/\d+x\d+bb\./, "/600x600bb."), genres: tidyGenres([m.primaryGenreName]),
    extra: { preview: m.previewUrl || null, seconds: m.trackTimeMillis ? Math.round(m.trackTimeMillis / 1000) : null }, from: "iTunes",
  }));
}

// Deezer's public search needs no key and answers JSONP when asked with output=jsonp.
async function deezerSongs(q) {
  const d = await jsonp(`https://api.deezer.com/search?q=${encodeURIComponent(q)}&limit=10&output=jsonp`);
  return (d.data || []).map(t => ({
    kind: "song", title: t.title_short || t.title, creator: (t.artist && t.artist.name) || "", year: "",
    description: t.album && t.album.title ? `From the album “${t.album.title}”.` : "",
    cover: (t.album && (t.album.cover_xl || t.album.cover_big)) || "", genres: [],
    extra: { preview: t.preview || null, seconds: t.duration || null }, from: "Deezer",
  }));
}

export async function searchSongs(q) {
  // Two free sources at once, so one being down or empty never leaves you with nothing.
  const [a, b] = await Promise.allSettled([itunesSongs(q), deezerSongs(q)]);
  const list = [...(a.status === "fulfilled" ? a.value : []), ...(b.status === "fulfilled" ? b.value : [])];
  if (!list.length && a.status === "rejected" && b.status === "rejected") throw a.reason;
  const seen = new Set();
  return list.filter(s => { const k = norm(s.title) + "|" + norm(s.creator); if (!s.title || seen.has(k)) return false; seen.add(k); return true; }).slice(0, 10);
}

export function search(kind, q) {
  return { book: searchBooks, film: searchFilms, show: searchShows, song: searchSongs }[kind](q);
}

// Best single match, used to fill in covers for the starter shelf.
export async function bestMatch(item) {
  try {
    const q = item.kind === "book" ? `${item.title} ${item.creator || ""}` : item.title;
    const list = await search(item.kind, q);
    const t = norm(item.title);
    return list.find(x => norm(x.title) === t && x.cover) || list.find(x => norm(x.title).startsWith(t) && x.cover) || list.find(x => x.cover) || null;
  } catch { return null; }
}

/* ───────────── "Find me something about…" (keyword search) ───────────── */
export async function suggestBooks(themes) {
  const d = await getJSON(`https://openlibrary.org/search.json?q=${encodeURIComponent(themes)}&limit=24&fields=key,title,author_name,first_publish_year,cover_i,subject,ratings_average,ratings_count`);
  return (d.docs || [])
    .filter(b => b.cover_i)
    .sort((a, b) => (b.ratings_count || 0) - (a.ratings_count || 0))
    .slice(0, 12)
    .map(b => ({
      kind: "book", title: b.title, creator: (b.author_name || []).slice(0, 2).join(", "), year: b.first_publish_year ? String(b.first_publish_year) : "",
      description: "", cover: `https://covers.openlibrary.org/b/id/${b.cover_i}-L.jpg`, genres: tidyGenres((b.subject || []).slice(0, 12)),
      extra: { olKey: b.key, rating: b.ratings_average || null }, from: "Open Library",
    }));
}
export { olDescription };

export function ficLinks(themes) {
  const q = encodeURIComponent(themes);
  const tag = encodeURIComponent(themes.split(/[,;]/)[0].trim());
  return [
    { site: "AO3", source: "ao3", label: "Archive of Our Own", url: `https://archiveofourown.org/works/search?work_search%5Bquery%5D=${q}&work_search%5Bsort_column%5D=kudos_count`, hint: "Sorted by most kudos" },
    { site: "Wattpad", source: "wattpad", label: "Wattpad", url: `https://www.wattpad.com/search/${q}`, hint: "Stories & serials" },
    { site: "Tumblr", source: "tumblr", label: "Tumblr", url: `https://www.tumblr.com/tagged/${tag}`, hint: "Fics, recs & moodboards" },
    { site: "Goodreads", source: "goodreads", label: "Goodreads", url: `https://www.goodreads.com/search?q=${q}`, hint: "Reviews & lists" },
  ];
}
