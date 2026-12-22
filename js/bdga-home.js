/* Bodega · Homepage (/).
   Portada de mercurio (js/bdga-mercury.js): cromo líquido que refleja las fotos del
   archivo, con BODEGA en relieve; debajo, los productos de la tienda, el manifiesto, la
   galería (dos tiras de película) y el colectivo. Usa los datos vivos de la página.
   El esqueleto se arma una vez por idioma; los datos se vuelven a llenar cada vez
   que cambian, sin rehacer la página. */
(function () {
  "use strict";
  var H = window.BDGAHome = {};
  var ES = {
    "Records, films, clothing and the tools we build, made and sold by independent creators.": "Discos, películas, ropa y las herramientas que construimos, hechos y vendidos por creadores independientes.",
    "Shop": "Tienda", "Gallery": "Galería", "Collective": "Colectivo",
    "Made and sold by the people who made it.": "Hecho y vendido por quien lo hizo.",
    "See the whole shop": "Ver toda la tienda", "Loading the shelf…": "Cargando el estante…", "The shelf is being restocked.": "El estante se está surtiendo.",
    "is a store, an archive, a set of tools and a calendar.": "es una tienda, un archivo, un taller de herramientas y una agenda.",
    "Everything here was made by someone who also sells it: no middlemen, no algorithm, no warehouse. Just people who make things and a place to show them.": "Todo lo que hay aquí lo hizo alguien que también lo vende: sin intermediarios, sin algoritmo y sin bodega de verdad. Solo gente que crea y un lugar para mostrarlo.",
    "products": "productos", "rolls": "rollos", "photos": "fotos", "apps": "apps", "events": "eventos",
    "We shoot on film, and we show the whole roll.": "Disparamos en película y mostramos el rollo completo.",
    "Rolls of CineStill, Fujifilm and Kodak shot by the collective. No retouching and no best-of: every frame, in order, the way it came out of the lab.": "Rollos de CineStill, Fujifilm y Kodak disparados por el colectivo. Sin retoque y sin selección: cada cuadro, en orden, como salió del laboratorio.",
    "Open the archive": "Abrir el archivo",
    "Made by the people who sell it.": "Hecho por quienes lo venden.",
    "Bodega is run by musicians, filmmakers and designers who wanted a place of their own. If you make things and want a shelf, write to us.": "Bodega la llevan músicos, cineastas y diseñadores que querían un lugar propio. Si creas y quieres un espacio en el estante, escríbenos.",
    "About the collective": "Sobre el colectivo",
    "Music": "Música", "Film": "Film", "Merchandise": "Merch",
    "Records pressed, released and sold by the artists themselves.": "Discos prensados, lanzados y vendidos por los propios artistas.",
    "Prints, stills and screenings from our directors and photographers.": "Copias, fotogramas y proyecciones de nuestros directores y fotógrafos.",
    "Garments and objects, made in small runs by independent designers.": "Prendas y objetos, hechos en tirajes cortos por diseñadores independientes.",
    "Sound": "Sonido", "Apparel": "Prendas", "Photo": "Foto", "Art": "Arte"
  };
  function T(k) { try { if (window.Z && Z.es && !Z.es.__hm2) { Object.keys(ES).forEach(function (x) { if (!Z.es.hasOwnProperty(x)) Z.es[x] = ES[x] }); Z.es.__hm2 = 1 } } catch (e) {} return typeof t === "function" ? t(k) : k }
  function E(s) { return typeof esc === "function" ? esc(s) : String(s == null ? "" : s) }
  function pad(n) { return (n < 10 ? "0" : "") + n }
  var AR = '<svg class="ar" width="1em" height="1em" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="square" aria-hidden="true"><path d="M7 17 17 7"/><path d="M8 7h9v9"/></svg>';
  var ROW1 = ["r1-19.jpg", "r2-02.jpg", "r1-13.jpg", "r3-12.jpg", "r2-38.jpg", "r1-23.jpg", "r2-24.jpg", "r3-19.jpg", "r1-38.jpg", "r2-63.jpg", "r1-05.jpg", "r3-08.jpg"];
  var ROW2 = ["r2-60.jpg", "r1-21.jpg", "r2-10.jpg", "r3-25.jpg", "r1-33.jpg", "r2-51.jpg", "r1-28.jpg", "r2-47.jpg", "r1-11.jpg", "r2-34.jpg", "r1-20.jpg", "r1-29.jpg"];
  var ROLL = { r1: "cinestill-800", r2: "fujifilm-200", r3: "kodak-vision-500t" };
  var EDGE = { r1: "CINESTILL 800T", r2: "FUJIFILM 200", r3: "KODAK VISION 500T" };
  /* Fotos del archivo que refleja el mercurio */
  var ARCH = ["img/r1-29.jpg", "img/r3-19.jpg", "img/r2-60.jpg", "img/r1-38.jpg", "img/r1-13.jpg"];
  var merc = null;

  function chapter(n, id, label, title, lead, link, go, body) {
    return '<section class="hm-ch" id="hm-' + id + '"><div class="hm-chh hmr">' +
      '<span class="hm-n"><i>Nº ' + pad(n) + '</i>' + E(T(label)) + '</span>' +
      '<h2 class="hm-h">' + E(T(title)) + '</h2>' +
      '<div class="hm-chr"><p class="hm-p">' + E(T(lead)) + '</p>' + (link ? '<button type="button" class="hm-lk" data-go="' + go + '"><span>' + E(T(link)) + '</span>' + AR + '</button>' : '') + '</div>' +
      '</div>' + body + '</section>';
  }
  function strip(row, dir) {
    var one = row.map(function (n) { var r = n.slice(0, 2); return '<button type="button" class="hm-ph" data-go="c-' + ROLL[r] + '"><img alt="" loading="lazy" decoding="async" src="img/hm/' + n + '"><span>' + EDGE[r] + ' · ' + n.slice(3, 5) + 'A</span></button>' }).join("");
    return '<div class="hm-row' + (dir < 0 ? ' rev' : '') + '"><div class="hm-track">' + one + one.replace(/<button /g, '<button tabindex="-1" aria-hidden="true" ') + '</div></div>';
  }

  function build(C) {
    if (merc) { merc.destroy(); merc = null }
    C.innerHTML =
      '<div class="hm">' +
      /* Portada: mercurio con BODEGA en relieve; debajo, el título y un texto corto */
      '<section class="hm-hero">' +
      '<div class="hm-hc"><h1 class="hm-h1">tools 2 create</h1>' +
      '<p class="hm-lead">' + E(T("Records, films, clothing and the tools we build, made and sold by independent creators.")) + '</p></div>' +
      '</section>' +
      /* Tienda, justo debajo */
      '<section class="hm-shop" id="hm-shop"><div class="hm-sh hmr"><span class="hm-n"><i>Nº 01</i>' + E(T("Shop")) + '</span><p class="hm-p">' + E(T("Made and sold by the people who made it.")) + '</p><button type="button" class="hm-lk" data-go=""><span>' + E(T("See the whole shop")) + '</span>' + AR + '</button></div>' +
      '<div class="hm-grid"></div></section>' +
      /* Manifiesto */
      '<section class="hm-man"><p class="hm-big hmr"><b>Bodega Collective</b> ' + E(T("is a store, an archive, a set of tools and a calendar.")) + '</p>' +
      '<div class="hm-mr hmr"><p class="hm-p">' + E(T("Everything here was made by someone who also sells it: no middlemen, no algorithm, no warehouse. Just people who make things and a place to show them.")) + '</p><dl class="hm-st"></dl></div></section>' +
      chapter(2, "gallery", "Gallery", "We shoot on film, and we show the whole roll.", "Rolls of CineStill, Fujifilm and Kodak shot by the collective. No retouching and no best-of: every frame, in order, the way it came out of the lab.", "Open the archive", "collections",
        '<div class="hm-film">' + strip(ROW1, 1) + strip(ROW2, -1) + '</div>') +
      chapter(3, "coll", "Collective", "Made by the people who sell it.", "Bodega is run by musicians, filmmakers and designers who wanted a place of their own. If you make things and want a shelf, write to us.", "About the collective", "about",
        '<div class="hm-three">' + [["Music", "Records pressed, released and sold by the artists themselves.", "music"], ["Film", "Prints, stills and screenings from our directors and photographers.", "film"], ["Merchandise", "Garments and objects, made in small runs by independent designers.", "merch"]].map(function (r, i) {
          return '<button type="button" class="hm-tw hmr" data-cat="' + r[2] + '"><i>' + pad(i + 1) + '</i><b>' + E(T(r[0])) + '</b><p>' + E(T(r[1])) + '</p>' + AR + '</button>' }).join("") + '</div>') +
      '</div>';
    C.dataset.lang = typeof lang === "string" ? lang : "en";
    bind(C);
    var hero = C.querySelector(".hm-hero"), hd = document.querySelector("header.hd");
    if (hd) hero.style.setProperty("--hdh", hd.offsetHeight + "px");
    if (window.BDGAMercury) merc = BDGAMercury.mount(hero, { photos: ARCH, word: "Bodega" });
  }

  function bind(C) {
    C.onclick = function (e) {
      var b = e.target.closest("[data-go],[data-cat],[data-p]"); if (!b || !C.contains(b)) return;
      if (b.dataset.cat) { var c = b.dataset.cat; if (typeof goCat === "function") goCat(c === "music" ? "Music" : c === "film" ? "Film" : "Merchandise"); return }
      if (b.dataset.p) { if (e.target.closest(".add")) { if (typeof addItem === "function") addItem(b.dataset.p); return } bcGo("p-" + b.dataset.p); return }
      if (b.dataset.go === "") { var sn = document.getElementById("shopnow"); if (sn) sn.click(); return }
      bcGo(b.dataset.go);
    };
    C.onkeydown = function (e) { var a = e.target.closest && e.target.closest(".tile"); if (a && e.key === "Enter" && e.target === a) bcGo("p-" + a.dataset.p) };
  }

  function fill(C) {
    var prods = (typeof P !== "undefined" && P) || [], ready = typeof loaded !== "undefined" && loaded;
    var rolls = (typeof COLL !== "undefined" ? COLL : []).filter(function (c) { return !c.tool }), apps = (typeof COLL !== "undefined" ? COLL : []).filter(function (c) { return c.tool && !c.off });
    var evs = typeof EVENTS !== "undefined" ? EVENTS : [];
    var photos = rolls.reduce(function (a, c) { return a + (c.photos ? c.photos.length : c.n || 0) }, 0);
    /* cifras */
    C.querySelector(".hm-st").innerHTML = [[prods.length, "products"], [rolls.length, "rolls"], [photos, "photos"], [apps.length, "apps"], [evs.length, "events"]].map(function (x) { return '<div><dt>' + pad(x[0]) + '</dt><dd>' + E(T(x[1])) + '</dd></div>' }).join("");
    /* tienda */
    var L = prods.filter(function (p) { return p.stock > 0 }).concat(prods.filter(function (p) { return !(p.stock > 0) })).slice(0, 6);
    if (L.length > 3) L = L.slice(0, L.length - L.length % 3);
    var G = C.querySelector(".hm-grid");
    if (!L.length) { G.innerHTML = '<p class="empty">' + E(T(!ready ? "Loading the shelf…" : "The shelf is being restocked.")) + '</p>' }
    else {
      G.innerHTML = "";
      L.forEach(function (p) {
        var out = !(p.stock > 0), d = document.createElement("article");
        d.className = "tile link"; d.dataset.cur = "View"; d.tabIndex = 0; d.dataset.p = p.id;
        d.innerHTML = '<div class="pimg">' + (typeof cover === "function" ? cover(p) + cover2(p) : '') + '</div><span class="tag">' + E(T(p.cat)) + (out ? ' · ' + E(T("Sold out")) : '') + '</span><div class="info"><div><h2>' + E(p.name) + '</h2><span>' + E(p.artist) + ' · ' + (typeof fmt === "function" ? fmt(p.price) : p.price) + '</span></div><button class="add"' + (out ? ' disabled' : '') + ' aria-label="' + E(T("Add to cart")) + ': ' + E(p.name) + '">' + E(T("Add")) + '</button></div>';
        G.appendChild(d);
      });
    }
  }

  H.render = function (C) {
    if (!C) return;
    T("");
    if (!C.querySelector(".hm") || C.dataset.lang !== (typeof lang === "string" ? lang : "en")) build(C);
    fill(C);
  };
})();
