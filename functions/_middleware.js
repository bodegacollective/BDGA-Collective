/* Bodega Collective · vista previa al compartir (Cloudflare Pages Functions).
   WhatsApp, Instagram, Facebook o X no ejecutan el JavaScript de la página: leen el <title> y
   las etiquetas og: del HTML tal como llega. Como toda la web es un solo index.html, sin esto
   cualquier link compartido mostraba «Bodega Collective» con la misma foto.

   Aquí, antes de entregar el HTML de una página, se cambian el título, la descripción y la
   imagen por los de esa página: un evento o un producto (se leen de Supabase con la llave
   pública, la misma que usa la web), un rollo de la galería, una app o una sección.
   Si algo falla, se entrega la página tal cual: nunca rompe la web.

   Solo corre en las direcciones de páginas (_routes.json, que copia build.sh), no en imágenes ni JS.
   Al agregar un rollo o una app nueva (COLL en index.html), súmalo también en ROLLS / APPS. */

const SITE = "https://bodegacollective.net";
const SB = "https://yvhwadoirepjjolabmfb.supabase.co";
const SB_KEY = "sb_publishable_LUhKtrqwviK_Jg811tARuA_twxkHRju"; // pública, igual que js/bdga-config.js
const NAME = "Bodega Collective";
const DESC = "Bodega Collective — independent music, film and merchandise, made by the people who sell it.";

const PAGES = {
  "shop": ["Shop", "Records, film and merch made and sold by independent creators."],
  "cart": ["Cart", DESC],
  "checkout": ["Checkout", DESC],
  "order": ["Order", DESC],
  "account": ["Account", "Sign in to see your orders and your membership."],
  "membership": ["Membership", "Every Bodega app for one monthly payment. No auto-renewal."],
  "collective": ["Collective", "Bodega Collective brings together the work of independent musicians, filmmakers and designers."],
  "about": ["Collective", "Bodega Collective brings together the work of independent musicians, filmmakers and designers."],
  "gallery": ["Gallery", "Film rolls shot by the collective.", "/img/r1-20.jpg"],
  "interactive": ["Interactive", "Tools and apps made by Bodega: sampler, 3D apparel, photo studio, mastering and more.", "/img/tool-sampler.jpg"],
  "events": ["Events", "Where Bodega happens in person: concerts, screenings and markets in Bogotá.", "/img/r2-12.jpg"],
  "inventory": ["Inventory", DESC],
};
const LEGAL = { terms: "Terms of use", privacy: "Privacy policy", shipping: "Shipping & returns", contact: "Contact" };
const ROLLS = {
  "cinestill-800": ["CineStill 800 · Solaris", "40 photos shot on CineStill 800T in New York City.", "/img/r1-20.jpg"],
  "fujifilm-200": ["Fujifilm 200 · Solaris", "66 photos shot on Fujifilm 200.", "/img/r2-38.jpg"],
  "kodak-vision-500t": ["Kodak Vision 500T · Solaris", "36 photos shot on Kodak Vision 500T.", "/img/r3-19.jpg"],
};
const APPS = {
  sampler: ["BDGA Sampler", "Sampler & sequencer.", "/img/tool-sampler.jpg"],
  tee: ["Tee Studio", "3D apparel designer.", "/img/tool-tee.jpg"],
  studio: ["BDGA Studio", "Photo studio simulator.", "/img/tool-studio.jpg"],
  master: ["BDGA Master Bus", "Mastering processor.", "/img/tool-master.jpg"],
  drawbook: ["BDGA Drawbook", "Private drawing atelier.", "/img/tool-drawbook.jpg"],
  blackbook: ["BDGA Blackbook", "Sketchbook.", "/img/tool-blackbook.jpg"],
  beatvault: ["Beat Vault", "Beat library & player.", "/img/tool-beatvault.jpg"],
};
const MON = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

function abs(u) { return !u ? "" : /^https?:/.test(u) ? u : SITE + (u.charAt(0) === "/" ? "" : "/") + u; }
function shopImg(f) { return !f ? "" : /^(img\/|https:|\/)/.test(f) ? abs(f) : SB + "/storage/v1/object/public/shop/" + f; }
function clip(s, n) { s = String(s || "").replace(/\s+/g, " ").trim(); return s.length > n ? s.slice(0, n - 1).trim() + "…" : s; }
function cop(n) { n = Number(n); return isFinite(n) && n > 0 ? "$" + Math.round(n).toLocaleString("es-CO") + " COP" : ""; }

async function doc(coll, id) {
  const u = SB + "/rest/v1/shop_docs?select=data&coll=eq." + coll + "&id=eq." + encodeURIComponent(id);
  const r = await fetch(u, { headers: { apikey: SB_KEY }, cf: { cacheTtl: 120, cacheEverything: true } });
  if (!r.ok) return null;
  const a = await r.json();
  return a && a[0] && a[0].data || null;
}

async function meta(path) {
  const p = path.replace(/\/+$/, "").replace(/^\//, ""), seg = p.split("/"), k = seg[0] || "";
  if (!k) return null; // la portada ya trae sus etiquetas
  if (k === "events" && seg[1]) {
    const e = await doc("events", decodeURIComponent(seg[1])); if (!e) return null;
    const d = String(e.date || "").split("-").map(Number);
    const when = d.length === 3 && d[0] ? d[2] + " " + MON[d[1] - 1] + " " + d[0] : "";
    const where = [e.venue, e.city].filter(Boolean).join(" · ");
    return { t: e.title, d: clip([when, where, e.sub || e.desc].filter(Boolean).join(" — "), 200), i: shopImg(e.flyer || e.bg) || abs("/img/r2-12.jpg") };
  }
  if (k === "shop" && seg[1]) {
    const x = await doc("products", decodeURIComponent(seg[1])); if (!x) return null;
    const im = Array.isArray(x.images) ? x.images[0] : "";
    return { t: x.name + (x.artist ? " · " + x.artist : ""), d: clip([x.cat, x.format, cop(x.price)].filter(Boolean).join(" · ") + (x.desc ? " — " + x.desc : ""), 200), i: shopImg(im) };
  }
  if (k === "gallery" && seg[1] && ROLLS[seg[1]]) { const r = ROLLS[seg[1]]; return { t: r[0], d: r[1], i: abs(r[2]) }; }
  if (k === "interactive" && seg[1] && APPS[seg[1]]) { const r = APPS[seg[1]]; return { t: r[0], d: r[1], i: abs(r[2]) }; }
  if (k === "legal" && LEGAL[seg[1]]) return { t: LEGAL[seg[1]], d: DESC };
  if (PAGES[k]) { const r = PAGES[k]; return { t: r[0], d: r[1], i: r[2] ? abs(r[2]) : "" }; }
  return null;
}

function rewrite(res, m, url) {
  const title = clip(m.t, 90) + " · " + NAME, desc = m.d || DESC;
  const set = (attr, v) => ({ element(el) { if (v) el.setAttribute(attr, v); } });
  let rw = new HTMLRewriter()
    .on("title", { element(el) { el.setInnerContent(title); } })
    .on('meta[name="description"]', set("content", desc))
    .on('meta[property="og:title"]', set("content", title))
    .on('meta[property="og:description"]', set("content", desc))
    .on('meta[property="og:url"]', set("content", SITE + url.pathname))
    .on('meta[property="og:type"]', set("content", "website"));
  if (m.i) rw = rw.on('meta[property="og:image"]', set("content", m.i));
  return rw.transform(res);
}

export async function onRequest(ctx) {
  const res = await ctx.next();
  try {
    const url = new URL(ctx.request.url);
    if (ctx.request.method !== "GET" || res.status !== 200) return res;
    if (/\.[a-z0-9]+$/i.test(url.pathname) || url.pathname.startsWith("/v/")) return res;
    if (!(res.headers.get("content-type") || "").includes("text/html")) return res;
    const m = await meta(url.pathname);
    return m && m.t ? rewrite(res, m, url) : res;
  } catch (e) {
    return res;
  }
}
