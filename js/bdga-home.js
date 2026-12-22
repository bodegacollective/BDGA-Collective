/* Bodega · Homepage (/).
   Arriba, la portada de mercurio (js/bdga-mercury.js): fondo puro y BODEGA en cromo con
   las letras del logo; el cursor o el dedo dejan ondas. Sigue el manifiesto (título de la página y las cifras vivas de la tienda, el
   archivo, las apps y la agenda); siguen la galería (dos tiras de película) y el colectivo.
   El esqueleto se arma una vez por idioma; los datos se vuelven a llenar cada vez
   que cambian, sin rehacer la página. */
(function () {
  "use strict";
  var H = window.BDGAHome = {};
  var ES = {
    "Gallery": "Galería", "Collective": "Colectivo",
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
    "Records · Film · Merch · Apps": "Discos · Film · Merch · Apps", "Made by independent creators": "Hecho por creadores independientes",
    "Play with the mercury": "Juega con el mercurio", "Scroll": "Desliza", "Bogotá, Colombia": "Bogotá, Colombia",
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
  var merc = null, clk = 0;
  var DN = '<svg width="1em" height="1em" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="square" aria-hidden="true"><path d="M12 5v14"/><path d="m6 13 6 6 6-6"/></svg>';
  /* hora de Bogotá para la esquina de la portada */
  function now() { try { return new Intl.DateTimeFormat("en-GB", { timeZone: "America/Bogota", hour: "2-digit", minute: "2-digit", hour12: false }).format(new Date()) } catch (e) { return "" } }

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
    clearInterval(clk);
    C.innerHTML =
      '<div class="hm">' +
      /* Portada: mercurio con BODEGA en cromo y, en las esquinas, datos cortos */
      '<section class="hm-hero" aria-label="Bodega Collective">' +
      '<div class="hm-cn tl"><b>Bodega Collective</b><span>' + E(T("Est. 2026 · Independent")) + '</span></div>' +
      '<div class="hm-cn tr"><b>' + E(T("Bogotá, Colombia")) + '</b><span><i class="hm-geo">4°42′N 74°04′W ·</i><time class="hm-clk">' + now() + '</time> COT</span></div>' +
      '<div class="hm-cn bl"><b>' + E(T("Records · Film · Merch · Apps")) + '</b><span>' + E(T("Made by independent creators")) + '</span></div>' +
      '<button type="button" class="hm-cn br" data-go="#hm-man"><b>' + E(T("Play with the mercury")) + '</b><span>' + E(T("Scroll")) + ' ' + DN + '</span></button>' +
      '</section>' +
      /* Manifiesto */
      '<section class="hm-man" id="hm-man"><h1 class="hm-big hmr"><b>Bodega Collective</b> ' + E(T("is a store, an archive, a set of tools and a calendar.")) + '</h1>' +
      '<div class="hm-mr hmr"><p class="hm-p">' + E(T("Everything here was made by someone who also sells it: no middlemen, no algorithm, no warehouse. Just people who make things and a place to show them.")) + '</p><dl class="hm-st"></dl></div></section>' +
      chapter(1, "gallery", "Gallery", "We shoot on film, and we show the whole roll.", "Rolls of CineStill, Fujifilm and Kodak shot by the collective. No retouching and no best-of: every frame, in order, the way it came out of the lab.", "Open the archive", "collections",
        '<div class="hm-film">' + strip(ROW1, 1) + strip(ROW2, -1) + '</div>') +
      chapter(2, "coll", "Collective", "Made by the people who sell it.", "Bodega is run by musicians, filmmakers and designers who wanted a place of their own. If you make things and want a shelf, write to us.", "About the collective", "about",
        '<div class="hm-three">' + [["Music", "Records pressed, released and sold by the artists themselves.", "music"], ["Film", "Prints, stills and screenings from our directors and photographers.", "film"], ["Merchandise", "Garments and objects, made in small runs by independent designers.", "merch"]].map(function (r, i) {
          return '<button type="button" class="hm-tw hmr" data-cat="' + r[2] + '"><i>' + pad(i + 1) + '</i><b>' + E(T(r[0])) + '</b><p>' + E(T(r[1])) + '</p>' + AR + '</button>' }).join("") + '</div>') +
      '</div>';
    C.dataset.lang = typeof lang === "string" ? lang : "en";
    bind(C);
    var hero = C.querySelector(".hm-hero"), hd = document.querySelector("header.hd");
    if (hd) hero.style.setProperty("--hdh", hd.offsetHeight + "px");
    if (window.BDGAMercury) merc = BDGAMercury.mount(hero);
    var ck = C.querySelector(".hm-clk");
    clk = setInterval(function () { if (!ck.isConnected) { clearInterval(clk); return } ck.textContent = now() }, 20000);
  }

  function bind(C) {
    C.onclick = function (e) {
      var b = e.target.closest("[data-go],[data-cat]"); if (!b || !C.contains(b)) return;
      if ((b.dataset.go || "").charAt(0) === "#") { var to = C.querySelector(b.dataset.go); if (to) to.scrollIntoView({ behavior: "smooth", block: "start" }); return }
      if (b.dataset.cat) { var c = b.dataset.cat; if (typeof goCat === "function") goCat(c === "music" ? "Music" : c === "film" ? "Film" : "Merchandise"); return }
      bcGo(b.dataset.go);
    };
  }

  function fill(C) {
    var prods = (typeof P !== "undefined" && P) || [];
    var rolls = (typeof COLL !== "undefined" ? COLL : []).filter(function (c) { return !c.tool }), apps = (typeof COLL !== "undefined" ? COLL : []).filter(function (c) { return c.tool && !c.off });
    var evs = typeof EVENTS !== "undefined" ? EVENTS : [];
    var photos = rolls.reduce(function (a, c) { return a + (c.photos ? c.photos.length : c.n || 0) }, 0);
    /* cifras */
    C.querySelector(".hm-st").innerHTML = [[prods.length, "products"], [rolls.length, "rolls"], [photos, "photos"], [apps.length, "apps"], [evs.length, "events"]].map(function (x) { return '<div><dt>' + pad(x[0]) + '</dt><dd>' + E(T(x[1])) + '</dd></div>' }).join("");
  }

  H.render = function (C) {
    if (!C) return;
    T("");
    if (!C.querySelector(".hm") || C.dataset.lang !== (typeof lang === "string" ? lang : "en")) build(C);
    fill(C);
  };
})();
