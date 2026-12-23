/* Bodega Collective · tienda con Supabase
 *
 * La tienda de index.html se escribió como artifact de Claude y usa
 * claude.use("db" | "assets" | "user"). Fuera de Claude esas funciones no
 * existen, así que este archivo las ofrece con Supabase:
 *   db     → tabla public.shop_docs (colección + id + datos), ver migración 0004
 *   assets → bucket público "shop" (fotos de productos y eventos)
 *   user   → la cuenta de Supabase (js/bdga-membership.js); admin = public.admins (0007)
 * Debe cargarse ANTES del script principal de index.html.
 */
(function () {
  "use strict";
  if (window.claude) return; // dentro de Claude se usa lo propio del artifact
  window.BDGA_SHOP = "https://yvhwadoirepjjolabmfb.supabase.co/storage/v1/object/public/shop/"; // base de las fotos

  /* El cliente de Supabase lo crea bdga-membership.js (se carga al final). */
  var SB = null;
  function sb() {
    if (SB) return Promise.resolve(SB);
    return new Promise(function (ok) {
      (function w() { if (window.BDGA && window.BDGA.client) ok(SB = window.BDGA.client); else setTimeout(w, 40); })();
    });
  }
  function fail(code, msg) { var e = new Error(msg || code); e.code = code; return e; }
  function clone(v) { return v == null ? v : JSON.parse(JSON.stringify(v)); }
  function snap(id, data) {
    return { id: id, exists: data != null, data: function () { return data == null ? undefined : clone(data); } };
  }
  function check(r) { if (r.error) throw fail(r.error.code === "P0002" || /not_found/.test(r.error.message || "") ? "not_found" : (r.error.code || "unavailable"), r.error.message); return r; }

  async function getColl(coll) {
    var c = await sb();
    var r = check(await c.from("shop_docs").select("id,data").eq("coll", coll).limit(5000));
    var docs = r.data.map(function (x) { return snap(x.id, x.data); });
    return { docs: docs, size: docs.length, empty: !docs.length };
  }
  async function getDoc(coll, id) {
    var c = await sb();
    var r = check(await c.from("shop_docs").select("data").eq("coll", coll).eq("id", id).maybeSingle());
    return snap(id, r.data ? r.data.data : null);
  }

  /* "Tiempo real" por consulta periódica: 15 s con la pestaña visible, 60 s oculta,
     y enseguida después de cada cambio hecho desde esta página.
     Las colecciones vigiladas se piden juntas en una sola consulta por vuelta, y
     a cada una solo se le avisa si sus datos cambiaron. */
  var watchers = {};
  function bump(coll) { (watchers[coll] || []).slice().forEach(function (f) { f(); }); if (colls.some(function (w) { return w.coll === coll; })) pollSoon(); }
  var colls = [], pollT = null, polling = false, again = false;
  function pollSoon() { clearTimeout(pollT); pollT = setTimeout(poll, 0); }
  async function poll() {
    if (polling) { again = true; return; }
    if (!colls.length) return;
    polling = true; clearTimeout(pollT);
    var names = colls.map(function (w) { return w.coll; }).filter(function (c, i, a) { return a.indexOf(c) === i; });
    try {
      var c = await sb();
      var r = check(await c.from("shop_docs").select("coll,id,data").in("coll", names).limit(5000 * names.length));
      var by = {};
      names.forEach(function (n) { by[n] = []; });
      r.data.forEach(function (x) { if (by[x.coll]) by[x.coll].push(snap(x.id, x.data)); });
      colls.slice().forEach(function (w) {
        if (colls.indexOf(w) < 0) return;
        var docs = by[w.coll] || [], k = JSON.stringify(docs.map(function (d) { return [d.id, d.data()]; }));
        if (k !== w.last) { w.last = k; try { w.cb({ docs: docs, size: docs.length, empty: !docs.length }); } catch (e) { console.error(e); } }
      });
    } catch (e) { /* se reintenta en la próxima vuelta */ }
    polling = false;
    if (again) { again = false; pollSoon(); return; }
    if (colls.length) pollT = setTimeout(poll, document.hidden ? 60000 : 15000);
  }
  function watchColl(coll, cb) {
    var w = { coll: coll, cb: cb, last: null };
    colls.push(w); pollSoon();
    return function () { colls = colls.filter(function (x) { return x !== w; }); };
  }
  function watch(coll, fetch, cb) {
    var on = true, last = null, t = null, busy = false;
    async function run() {
      if (!on || busy) return;
      busy = true; clearTimeout(t);
      try {
        var s = await fetch();
        var k = JSON.stringify(s.docs ? s.docs.map(function (d) { return [d.id, d.data()]; }) : [s.exists, s.data()]);
        if (k !== last) { last = k; try { cb(s); } catch (e) { console.error(e); } }
      } catch (e) { /* se reintenta en la próxima vuelta */ }
      busy = false;
      if (on) t = setTimeout(run, document.hidden ? 60000 : 15000);
    }
    (watchers[coll] = watchers[coll] || []).push(run);
    run();
    return function () { on = false; clearTimeout(t); watchers[coll] = (watchers[coll] || []).filter(function (f) { return f !== run; }); };
  }

  function docRef(coll, id) {
    return {
      id: id,
      get: function () { return getDoc(coll, id); },
      onSnapshot: function (cb) { return watch(coll, function () { return getDoc(coll, id); }, cb); },
      set: async function (data) {
        var c = await sb();
        check(await c.from("shop_docs").upsert({ coll: coll, id: id, data: clone(data) || {}, updated_at: new Date().toISOString() }));
        bump(coll);
      },
      update: async function (patch) {
        var c = await sb();
        check(await c.rpc("shop_update", { c: coll, i: id, patch: clone(patch) || {} }));
        bump(coll);
      },
      delete: async function () {
        var c = await sb();
        check(await c.from("shop_docs").delete().eq("coll", coll).eq("id", id));
        bump(coll);
      }
    };
  }
  function split(path) { var i = String(path).indexOf("/"); return [path.slice(0, i), path.slice(i + 1)]; }

  var db = {
    collection: function (coll) {
      return {
        get: function () { return getColl(coll); },
        onSnapshot: function (cb) { return watchColl(coll, cb); },
        doc: function (id) { return docRef(coll, id); }
      };
    },
    doc: function (path) { var p = split(path); return docRef(p[0], p[1]); }
  };

  /* Fotos: se achican en el navegador (máx. 1600 px, WebP) antes de subirlas. Además se sube
     una copia chica (<id>_s, máx. 720 px) para las cuadrículas de la tienda. */
  async function shrink(f, max, q) {
    max = max || 1600; q = q || 0.85;
    if (!/^image\/(jpeg|png|webp)$/.test(f.type) || !window.createImageBitmap) return f;
    try {
      var bm = await createImageBitmap(f), s = Math.min(1, max / Math.max(bm.width, bm.height));
      if (s === 1 && f.size < (max < 1000 ? 250000 : 900000)) return f;
      var cv = document.createElement("canvas");
      cv.width = Math.round(bm.width * s); cv.height = Math.round(bm.height * s);
      cv.getContext("2d").drawImage(bm, 0, 0, cv.width, cv.height);
      var b = await new Promise(function (ok) { cv.toBlob(ok, "image/webp", q); });
      return b && b.size < f.size ? b : f;
    } catch (e) { return f; }
  }
  function rid() {
    var a = new Uint8Array(16); crypto.getRandomValues(a);
    return Array.prototype.map.call(a, function (x) { return ("0" + x.toString(16)).slice(-2); }).join("");
  }
  var assets = {
    upload: async function (f) {
      var c = await sb(), b = await shrink(f), id = rid();
      check(await c.storage.from("shop").upload(id, b, { contentType: b.type || f.type, cacheControl: "31536000", upsert: false }));
      try {
        var sm = await shrink(f, 720, 0.8);
        await c.storage.from("shop").upload(id + "_s", sm, { contentType: sm.type || f.type, cacheControl: "31536000", upsert: false });
      } catch (e) { /* sin copia chica la tienda usa la grande */ }
      return { id: id };
    }
  };

  /* Cuenta: la misma de la membresía. Los admins de Supabase manejan la tienda. */
  var meUid = null, meKnown = false;
  async function session() { var c = await sb(); var r = await c.auth.getSession(); return r.data.session; }
  /* Estado de la cuenta: is_admin (sube y edita lo suyo), is_master (todo), ready (Wompi conectado). */
  async function access() {
    var s = await session(); if (!s) return null;
    var c = await sb(), r = await c.rpc("my_access");
    return r.data || null;
  }
  async function isAdmin() { var a = await access(); return !!(a && a.is_admin); }
  var user = {
    me: async function () {
      var s = await session();
      meKnown = true; meUid = s ? s.user.id : null;
      if (!s) return null;
      var m = s.user.user_metadata || {};
      return { id: s.user.id, name: m.name || m.full_name || s.user.email || "", email: s.user.email || "" };
    },
    id: async function () {
      var s = await session();
      if (!s) { try { window.BDGA.account("signin"); } catch (e) {} return null; }
      return s.user.id;
    },
    access: access,
    canEdit: isAdmin,
    isOwner: isAdmin,
    profiles: async function () { return {}; }
  };

  window.claude = {
    __bdga: true,
    use: async function (what) { return what === "db" ? db : what === "assets" ? assets : what === "user" ? user : null; }
  };

  /* Si cambia la cuenta (entra o sale alguien), la tienda se recarga para
     mostrar lo que corresponde. No se recarga mientras hay una app abierta. */
  sb().then(function (c) {
    c.auth.onAuthStateChange(function (ev, s) {
      var u = s && s.user ? s.user.id : null;
      if (meKnown && (ev === "SIGNED_IN" || ev === "SIGNED_OUT") && u !== meUid && !/^#c-/.test(window.bcH ? window.bcH() : location.hash)) {
        setTimeout(function () { location.reload(); }, 300);
      }
    });
  });
})();
