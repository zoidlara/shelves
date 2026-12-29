// Croatian bookshops: the best place to find a translated book by its Croatian title
// ("Četvrto krilo", "Kradljivica knjiga"…), with author, cover and price.
// VBZ, Mozaik knjiga and Stilus run WooCommerce, whose public product search answers
// JSONP. JSONP runs the shop's script, so it runs inside a sandboxed iframe with no
// access to this page, its storage or the signed-in session; only the data comes back.

let frame = null, ready = null, n = 0;
const waiting = new Map();

function sandbox() {
  if (ready) return ready;
  ready = new Promise(resolve => {
    frame = document.createElement("iframe");
    frame.setAttribute("sandbox", "allow-scripts");
    frame.setAttribute("aria-hidden", "true");
    frame.tabIndex = -1;
    frame.style.cssText = "position:absolute;width:0;height:0;border:0;visibility:hidden";
    frame.srcdoc = `<!doctype html><script>
      addEventListener("message", e => {
        const { id, url } = e.data || {}; if (!id || !/^https:\\/\\//.test(url)) return;
        const cb = "cb" + id; const s = document.createElement("script");
        const done = data => { delete window[cb]; s.remove(); parent.postMessage({ id, data }, "*"); };
        window[cb] = d => done(JSON.parse(JSON.stringify(d)));
        s.onerror = () => done(null);
        s.src = url + (url.includes("?") ? "&" : "?") + "_jsonp=" + cb;
        document.head.appendChild(s);
      });
      parent.postMessage({ ready: true }, "*");
    <\/script>`;
    addEventListener("message", e => {
      if (!frame || e.source !== frame.contentWindow) return;
      if (e.data && e.data.ready) return resolve();
      const w = e.data && waiting.get(e.data.id); if (!w) return;
      waiting.delete(e.data.id); clearTimeout(w.t); w.resolve(e.data.data);
    });
    document.body.appendChild(frame);
  });
  return ready;
}

async function jsonpSandboxed(url, ms = 8000) {
  await sandbox();
  return new Promise(resolve => {
    const id = String(++n);
    const t = setTimeout(() => { waiting.delete(id); resolve(null); }, ms);
    waiting.set(id, { resolve, t });
    frame.contentWindow.postMessage({ id, url }, "*");
  });
}

const decode = (html = "") => { const d = document.createElement("textarea"); d.innerHTML = String(html).replace(/<[^>]+>/g, " "); return d.value.replace(/\s+/g, " ").trim(); };
// "Četvrto krilo (meki uvez)" → "Četvrto krilo"
const cleanTitle = t => decode(t).replace(/\s*[-–—]\s*(novo\s+)?izdanje\b.*$/i, "").replace(/\s*[-–(,]\s*(meki|tvrdi|mekani)\s+uvez\)?\s*$/i, "").replace(/\s*\((meki|tvrdi) uvez\)/gi, "").trim();
const attr = (p, name) => { const a = (p.attributes || []).find(x => (x.name || "").toLowerCase() === name.toLowerCase()); return a && a.terms && a.terms[0] ? decode(a.terms[0].name) : ""; };
const price = p => (p.prices && p.prices.price ? Number(p.prices.price) / 10 ** (p.prices.currency_minor_unit ?? 2) : null);
const cover = p => (p.images && p.images[0] && (p.images[0].src || p.images[0].thumbnail)) || "";

function item(p, from, extra = {}) {
  const pages = parseInt(attr(p, "Broj stranica"), 10) || null;
  return {
    kind: "book", title: cleanTitle(p.name), creator: extra.creator || "", year: extra.year || "",
    description: decode(p.short_description || p.description || "").slice(0, 1200), cover: cover(p), genres: [],
    extra: { pages, isbn: attr(p, "ISBN") || null, original: extra.original || "", lang: "hr", shop: p.permalink || "", price: price(p) },
    from,
  };
}

const store = (host, q) => `https://${host}/wp-json/wc/store/v1/products?search=${encodeURIComponent(q)}&per_page=6`;

async function stilus(q) {
  const d = await jsonpSandboxed(store("stilus-knjiga.hr", q));
  return (Array.isArray(d) ? d : []).map(p => item(p, "Stilus", {
    creator: attr(p, "Autor"), year: (attr(p, "Godina izdanja").match(/\d{4}/) || [""])[0], original: attr(p, "Naslov izvornika"),
  }));
}

async function mozaik(q) {
  const d = await jsonpSandboxed(store("mozaik-knjiga.hr", q));
  return (Array.isArray(d) ? d : []).map(p => item(p, "Mozaik knjiga", {
    creator: decode((((p.extensions || {}).gtm4wp || {}).item || {}).item_brand || ""),
  }));
}

async function vbz(q) {
  // The store search has the price and cover; the WordPress search has the author.
  const [shop, wp] = await Promise.all([
    jsonpSandboxed(store("www.vbz.hr", q)),
    jsonpSandboxed(`https://www.vbz.hr/wp-json/wp/v2/product?search=${encodeURIComponent(q)}&per_page=6&_fields=id,autori`),
  ]);
  const authors = {};
  for (const w of Array.isArray(wp) ? wp : []) authors[w.id] = (w.autori || []).map(a => decode(a && a.name ? a.name : "")).filter(Boolean).join(", ");
  return (Array.isArray(shop) ? shop : []).map(p => item(p, "VBZ", { creator: authors[p.id] || "" }));
}

// Croatian-edition results from all three shops, keeping only real title matches.
export async function searchHrShops(q, norm) {
  // Stilus first: it has the cleanest author names and the original title.
  const res = await Promise.allSettled([stilus(q), mozaik(q), vbz(q)]);
  const all = res.flatMap(r => (r.status === "fulfilled" ? r.value : []));
  const words = norm(q).split(" ").filter(Boolean);
  const hits = all.filter(b => b.title && words.every(w => norm(b.title).split(" ").some(t => t.startsWith(w))));
  // One entry per book: same title and a shared author surname (shops order names differently).
  const out = [];
  const last = s => norm(s).split(" ").filter(w => w.length > 2);
  for (const b of hits) {
    const twin = out.find(x => norm(x.title) === norm(b.title) && (!x.creator || !b.creator || last(x.creator).some(w => last(b.creator).includes(w))));
    if (!twin) { out.push(b); continue; }
    for (const k of ["creator", "year", "description", "cover"]) if (!twin[k] && b[k]) twin[k] = b[k];
    for (const k of ["pages", "isbn", "original"]) if (!twin.extra[k] && b.extra[k]) twin.extra[k] = b.extra[k];
  }
  return out;
}
