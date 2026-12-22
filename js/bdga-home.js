/* Bodega · Homepage (/).
   Cuenta todo lo que hace Bodega, capítulo por capítulo: tienda, galería,
   interactivo, eventos, membresía y el colectivo. Usa los datos vivos de la
   página (productos, rollos, apps, eventos, precio de la membresía).
   El esqueleto se arma una vez por idioma; los datos se vuelven a llenar cada
   vez que cambian, sin rehacer la página. */
(function () {
  "use strict";
  var H = window.BDGAHome = {};
  var ES = {
    "Bodega Collective — Bogotá, Colombia": "Bodega Collective — Bogotá, Colombia",
    "An all-night store": "Una bodega abierta toda la noche",
    "for people who make things.": "para quien crea.",
    "Records, films, clothing and tools made by independent creators, and sold by the same hands that made them.": "Discos, películas, ropa y herramientas hechas por creadores independientes, y vendidas por las mismas manos que las hicieron.",
    "Shop now": "Ir a la tienda", "Become a member": "Hazte miembro", "Scroll": "Desliza",
    "Index": "Índice",
    "is a store, an archive, a set of tools and a calendar.": "es una tienda, un archivo, un taller de herramientas y una agenda.",
    "Everything here was made by someone who also sells it: no middlemen, no algorithm, no warehouse. Just people who make things and a place to show them.": "Todo lo que hay aquí lo hizo alguien que también lo vende: sin intermediarios, sin algoritmo y sin bodega de verdad. Solo gente que crea y un lugar para mostrarlo.",
    "products": "productos", "rolls": "rollos", "photos": "fotos", "apps": "apps", "events": "eventos",
    "Shop": "Tienda", "Gallery": "Galería", "Interactive": "Interactivo", "Events": "Eventos", "Membership": "Membresía", "Collective": "Colectivo",
    "Everything on the shelf has an author.": "Todo lo que hay en el estante tiene autor.",
    "Each record, print and garment is uploaded by the artist who made it, and you pay them directly. Small runs, real names, nothing on repeat.": "Cada disco, copia y prenda la sube el artista que la hizo, y le pagas directamente a quien la creó. Tirajes cortos, nombres reales, nada en serie.",
    "See the whole shop": "Ver toda la tienda", "Loading the shelf…": "Cargando el estante…", "The shelf is being restocked.": "El estante se está surtiendo.",
    "We shoot on film, and we show the whole roll.": "Disparamos en película y mostramos el rollo completo.",
    "Rolls of CineStill, Fujifilm and Kodak shot by the collective. No retouching and no best-of: every frame, in order, the way it came out of the lab.": "Rollos de CineStill, Fujifilm y Kodak disparados por el colectivo. Sin retoque y sin selección: cada cuadro, en orden, como salió del laboratorio.",
    "Open the archive": "Abrir el archivo",
    "Tools we build in-house.": "Herramientas que hacemos en casa.",
    "A sampler, a mastering bus, a photo studio, a 3D apparel designer, two sketchbooks and a beat library. They run in the browser with nothing to install. The Sampler is free with an account.": "Un sampler, un procesador de mastering, un estudio de foto, un diseñador 3D de prendas, dos libretas de dibujo y una biblioteca de beats. Funcionan en el navegador, sin instalar nada. El Sampler es gratis con una cuenta.",
    "Start the engine": "Encender el motor", "Free with an account": "Gratis con cuenta", "Members only": "Solo miembros", "Open": "Abrir",
    "Where Bodega happens in person.": "Donde Bodega pasa en persona.",
    "Parties, screenings, graffiti jams and listening sessions. The calendar is made by the same people who fill the shop.": "Fiestas, proyecciones, jams de grafiti y sesiones de escucha. La agenda la arman las mismas personas que llenan la tienda.",
    "See the agenda": "Ver la agenda", "Next up": "Lo próximo", "Already happened": "Ya pasó", "Loading events…": "Cargando eventos…",
    "Nothing on the calendar right now.": "Nada en la agenda por ahora.", "View event": "Ver evento",
    "One key for every tool.": "Una llave para todas las herramientas.",
    "One payment opens every app for a month. No subscription and no auto-renewal: when you want another month, you simply pay it.": "Un pago abre todas las apps durante un mes. Sin suscripción y sin renovación automática: cuando quieras otro mes, simplemente lo pagas.",
    "One month": "Un mes", "Every app, for 30 days": "Todas las apps, por 30 días", "One payment, no auto-renewal": "Un solo pago, sin renovación automática",
    "The Sampler stays free": "El Sampler sigue gratis", "Paid on Wompi, never on this site": "Se paga en Wompi, nunca en esta página",
    "Made by the people who sell it.": "Hecho por quienes lo venden.",
    "Bodega is run by musicians, filmmakers and designers who wanted a place of their own. If you make things and want a shelf, write to us.": "Bodega la llevan músicos, cineastas y diseñadores que querían un lugar propio. Si creas y quieres un espacio en el estante, escríbenos.",
    "About the collective": "Sobre el colectivo", "Sell with Bodega": "Vende con Bodega", "Write to us": "Escríbenos",
    "Music": "Música", "Film": "Film", "Merchandise": "Merch",
    "Records pressed, released and sold by the artists themselves.": "Discos prensados, lanzados y vendidos por los propios artistas.",
    "Prints, stills and screenings from our directors and photographers.": "Copias, fotogramas y proyecciones de nuestros directores y fotógrafos.",
    "Garments and objects, made in small runs by independent designers.": "Prendas y objetos, hechos en tirajes cortos por diseñadores independientes.",
    "Sound": "Sonido", "Apparel": "Prendas", "Photo": "Foto", "Art": "Arte"
  };
  function T(k) { try { if (window.Z && Z.es && !Z.es.__hm) { Object.keys(ES).forEach(function (x) { if (!Z.es.hasOwnProperty(x)) Z.es[x] = ES[x] }); Z.es.__hm = 1 } } catch (e) {} return typeof t === "function" ? t(k) : k }
  function E(s) { return typeof esc === "function" ? esc(s) : String(s == null ? "" : s) }
  function pad(n) { return (n < 10 ? "0" : "") + n }
  var AR = '<svg class="ar" width="1em" height="1em" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="square" aria-hidden="true"><path d="M7 17 17 7"/><path d="M8 7h9v9"/></svg>';
  var HERO = ["img/r1-29.jpg", "img/r3-19.jpg", "img/r2-60.jpg", "img/r1-38.jpg", "img/r1-13.jpg"];
  var ROW1 = ["r1-19", "r2-02", "r1-13", "r3-12", "r2-38", "r1-23", "r2-24", "r3-19", "r1-38", "r2-63", "r1-05", "r3-08"];
  var ROW2 = ["r2-60", "r1-21", "r2-10", "r3-25", "r1-33", "r2-51", "r1-28", "r2-47", "r1-11", "r2-34", "r1-20", "r1-29"];
  var ROLL = { r1: "cinestill-800", r2: "fujifilm-200", r3: "kodak-vision-500t" };
  var EDGE = { r1: "CINESTILL 800T", r2: "FUJIFILM 200", r3: "KODAK VISION 500T" };
  var slide = 0, timer = 0;

  function chapter(n, id, label, title, lead, link, go, body) {
    return '<section class="hm-ch" id="hm-' + id + '"><div class="hm-chh hmr">' +
      '<span class="hm-n"><i>Nº ' + pad(n) + '</i>' + E(T(label)) + '</span>' +
      '<h2 class="hm-h">' + E(T(title)) + '</h2>' +
      '<div class="hm-chr"><p class="hm-p">' + E(T(lead)) + '</p>' + (link ? '<button type="button" class="hm-lk" data-go="' + go + '"><span>' + E(T(link)) + '</span>' + AR + '</button>' : '') + '</div>' +
      '</div>' + body + '</section>';
  }
  function strip(row, dir) {
    var one = row.map(function (n) { var r = n.slice(0, 2); return '<button type="button" class="hm-ph" data-go="c-' + ROLL[r] + '"><img alt="" loading="lazy" decoding="async" src="img/hm/' + n + '.jpg"><span>' + EDGE[r] + ' · ' + n.slice(3) + 'A</span></button>' }).join("");
    return '<div class="hm-row' + (dir < 0 ? ' rev' : '') + '"><div class="hm-track">' + one + one.replace(/<button /g, '<button tabindex="-1" aria-hidden="true" ') + '</div></div>';
  }

  function build(C) {
    var NAV = [["shop", "Shop"], ["gallery", "Gallery"], ["apps", "Interactive"], ["events", "Events"], ["member", "Membership"], ["coll", "Collective"]];
    C.innerHTML =
      '<div class="hm">' +
      /* Portada */
      '<section class="hm-hero"><div class="hm-bg" aria-hidden="true">' + HERO.map(function (s, i) { return '<img alt=""' + (i ? ' data-src="' + s + '"' : ' src="' + s + '" class="on"') + '>' }).join("") + '</div>' +
      '<div class="hm-hc"><p class="hm-k hmr">' + E(T("Bodega Collective — Bogotá, Colombia")) + '</p>' +
      '<h1 class="hm-h1 hmr">' + E(T("An all-night store")) + ' <em>' + E(T("for people who make things.")) + '</em></h1>' +
      '<p class="hm-lead hmr">' + E(T("Records, films, clothing and tools made by independent creators, and sold by the same hands that made them.")) + '</p>' +
      '<div class="hm-cta hmr"><button type="button" class="hm-b1" data-go="">' + E(T("Shop now")) + ' <i aria-hidden="true">→</i></button><button type="button" class="hm-b2" data-go="membership">' + E(T("Become a member")) + '</button></div></div>' +
      '<nav class="hm-idx" aria-label="' + E(T("Index")) + '">' + NAV.map(function (x, i) { return '<button type="button" data-to="hm-' + x[0] + '"><i>' + pad(i + 1) + '</i>' + E(T(x[1])) + '</button>' }).join("") + '</nav>' +
      '<span class="hm-sc" aria-hidden="true">' + E(T("Scroll")) + '<i></i></span></section>' +
      /* Manifiesto */
      '<section class="hm-man"><p class="hm-big hmr"><b>Bodega Collective</b> ' + E(T("is a store, an archive, a set of tools and a calendar.")) + '</p>' +
      '<div class="hm-mr hmr"><p class="hm-p">' + E(T("Everything here was made by someone who also sells it: no middlemen, no algorithm, no warehouse. Just people who make things and a place to show them.")) + '</p><dl class="hm-st"></dl></div></section>' +
      chapter(1, "shop", "Shop", "Everything on the shelf has an author.", "Each record, print and garment is uploaded by the artist who made it, and you pay them directly. Small runs, real names, nothing on repeat.", "See the whole shop", "",
        '<div class="hm-prs" data-cur="Drag"></div>') +
      chapter(2, "gallery", "Gallery", "We shoot on film, and we show the whole roll.", "Rolls of CineStill, Fujifilm and Kodak shot by the collective. No retouching and no best-of: every frame, in order, the way it came out of the lab.", "Open the archive", "collections",
        '<div class="hm-film">' + strip(ROW1, 1) + strip(ROW2, -1) + '</div><div class="hm-rolls hmr"></div>') +
      chapter(3, "apps", "Interactive", "Tools we build in-house.", "A sampler, a mastering bus, a photo studio, a 3D apparel designer, two sketchbooks and a beat library. They run in the browser with nothing to install. The Sampler is free with an account.", "Start the engine", "interactive",
        '<div class="hm-apps"></div>') +
      chapter(4, "events", "Events", "Where Bodega happens in person.", "Parties, screenings, graffiti jams and listening sessions. The calendar is made by the same people who fill the shop.", "See the agenda", "events",
        '<div class="hm-evs"></div>') +
      chapter(5, "member", "Membership", "One key for every tool.", "One payment opens every app for a month. No subscription and no auto-renewal: when you want another month, you simply pay it.", "", "",
        '<div class="hm-mb hmr"><div class="hm-key" aria-hidden="true"></div><div class="hm-mbc"><span class="hm-k">' + E(T("One month")) + '</span><b class="hm-price"></b>' +
        '<ul>' + ["Every app, for 30 days", "One payment, no auto-renewal", "The Sampler stays free", "Paid on Wompi, never on this site"].map(function (x) { return '<li>' + E(T(x)) + '</li>' }).join("") + '</ul>' +
        '<button type="button" class="hm-b1" data-go="membership">' + E(T("Become a member")) + ' <i aria-hidden="true">→</i></button></div></div>') +
      chapter(6, "coll", "Collective", "Made by the people who sell it.", "Bodega is run by musicians, filmmakers and designers who wanted a place of their own. If you make things and want a shelf, write to us.", "About the collective", "about",
        '<div class="hm-three">' + [["Music", "Records pressed, released and sold by the artists themselves.", "music"], ["Film", "Prints, stills and screenings from our directors and photographers.", "film"], ["Merchandise", "Garments and objects, made in small runs by independent designers.", "merch"]].map(function (r, i) {
          return '<button type="button" class="hm-tw hmr" data-cat="' + r[2] + '"><i>' + pad(i + 1) + '</i><b>' + E(T(r[0])) + '</b><p>' + E(T(r[1])) + '</p>' + AR + '</button>' }).join("") + '</div>' +
        '<div class="hm-mail hmr"><a href="mailto:hola@bodegacollective.net?subject=' + encodeURIComponent(T("Sell with Bodega")) + '"><span class="hm-k">' + E(T("Write to us")) + ' · ' + E(T("Sell with Bodega")) + '</span>hola@bodegacollective.net</a></div>') +
      '</div>';
    C.dataset.lang = typeof lang === "string" ? lang : "en";
    bind(C);
    if (window.BDGAFx && BDGAFx.key) BDGAFx.key(C.querySelector(".hm-key"));
  }

  function bind(C) {
    C.onclick = function (e) {
      var b = e.target.closest("[data-to],[data-go],[data-cat],[data-p],[data-app]"); if (!b || !C.contains(b)) return;
      if (b.dataset.to) { var s = document.getElementById(b.dataset.to); if (s) s.scrollIntoView({ behavior: "smooth", block: "start" }); return }
      if (b.dataset.cat) { var c = b.dataset.cat; if (typeof goCat === "function") goCat(c === "music" ? "Music" : c === "film" ? "Film" : "Merchandise"); return }
      if (b.dataset.p) { if (e.target.closest(".add")) { if (typeof addItem === "function") addItem(b.dataset.p); return } bcGo("p-" + b.dataset.p); return }
      if (b.dataset.app) { try { fsNext = true } catch (x) {} bcGo("c-" + b.dataset.app); return }
      if (b.dataset.go === "") { var sn = document.getElementById("shopnow"); if (sn) sn.click(); return }
      bcGo(b.dataset.go);
    };
    // la portada cambia de foto sola, con un fundido lento
    clearInterval(timer); slide = 0;
    timer = setInterval(function () {
      if (!C.isConnected || C.hidden || document.hidden) return;
      var I = C.querySelectorAll(".hm-bg img"); if (!I.length) return;
      var n = (slide + 1) % I.length, im = I[n];
      if (im.dataset.src) { im.src = im.dataset.src; im.removeAttribute("data-src") }
      if (!im.complete) { im.onload = function () { im.onload = null }; return }
      I[slide].classList.remove("on"); im.classList.add("on"); slide = n;
    }, 6500);
    // precarga la segunda foto cuando la portada ya está lista
    setTimeout(function () { var i = C.querySelectorAll(".hm-bg img")[1]; if (i && i.dataset.src) { i.src = i.dataset.src; i.removeAttribute("data-src") } }, 2500);
  }

  function fill(C) {
    var prods = (typeof P !== "undefined" && P) || [], ready = typeof loaded !== "undefined" && loaded;
    var rolls = (typeof COLL !== "undefined" ? COLL : []).filter(function (c) { return !c.tool }), apps = (typeof COLL !== "undefined" ? COLL : []).filter(function (c) { return c.tool && !c.off });
    var evs = typeof EVENTS !== "undefined" ? EVENTS : [], evOk = typeof evLoaded !== "undefined" && evLoaded;
    var photos = rolls.reduce(function (a, c) { return a + (c.photos ? c.photos.length : c.n || 0) }, 0);
    /* cifras */
    C.querySelector(".hm-st").innerHTML = [[prods.length, "products"], [rolls.length, "rolls"], [photos, "photos"], [apps.length, "apps"], [evs.length, "events"]].map(function (x) { return '<div><dt>' + pad(x[0]) + '</dt><dd>' + E(T(x[1])) + '</dd></div>' }).join("");
    /* tienda */
    var L = prods.filter(function (p) { return p.stock > 0 }).concat(prods.filter(function (p) { return !(p.stock > 0) })).slice(0, 10);
    C.querySelector(".hm-prs").innerHTML = !ready && !L.length ? '<p class="hm-empty">' + E(T("Loading the shelf…")) + '</p>' : !L.length ? '<p class="hm-empty">' + E(T("The shelf is being restocked.")) + '</p>' :
      L.map(function (p) {
        var im = p.images && p.images[0] ? '<img alt="" loading="lazy" decoding="async" src="' + (typeof img === "function" ? img(p.images[0]) : p.images[0]) + '">' : '';
        return '<article class="hm-pr" data-p="' + E(p.id) + '" tabindex="0"><div class="hm-pi">' + im + '<span class="hm-tag">' + E(T(p.cat)) + '</span></div><div class="hm-pt"><div><b>' + E(p.name) + '</b><span>' + E(p.artist) + ' · ' + (typeof fmt === "function" ? fmt(p.price) : p.price) + '</span></div>' +
          (p.stock > 0 ? '<button type="button" class="add" aria-label="' + E(T("Add to cart")) + ': ' + E(p.name) + '">' + E(T("Add")) + '</button>' : '<em>' + E(T("Sold out")) + '</em>') + '</div></article>' }).join("");
    /* rollos */
    C.querySelector(".hm-rolls").innerHTML = rolls.map(function (c, i) { return '<button type="button" data-go="c-' + c.id + '"><i>' + pad(i + 1) + '</i><b>' + E(c.film || c.title) + '</b><span>' + (c.photos ? c.photos.length : c.n) + ' ' + E(T("photos")) + (c.place ? ' · ' + E(c.place) : '') + '</span>' + AR + '</button>' }).join("");
    /* apps */
    var S = typeof mbState === "function" ? mbState() : { signed: false };
    var K = { sampler: "Sound", tee: "Apparel", studio: "Photo", master: "Sound" };
    C.querySelector(".hm-apps").innerHTML = apps.map(function (a, i) {
      var free = a.id === "sampler", lock = free ? (S.signed ? "" : T("Free with an account")) : (S.active || S.admin ? "" : T("Members only"));
      return '<button type="button" class="hm-app hmr' + (i === 0 ? ' big' : '') + '" data-app="' + a.id + '"><span class="hm-ai"><img alt="" loading="lazy" decoding="async" src="' + a.cover + '"></span>' +
        '<span class="hm-at"><i>' + pad(i + 1) + ' · ' + E(T(K[a.id] || a.tag || "")) + '</i>' + (lock ? '<em>' + E(lock) + '</em>' : '<em class="on">' + E(T("Open")) + '</em>') + '</span>' +
        '<span class="hm-ab"><b>' + E(typeof tcase === "function" ? tcase(a.title) : a.title) + '</b><small>' + E(T(a.sub)) + '</small></span></button>' }).join("");
    /* eventos */
    var up = evs.filter(function (e) { return !e.past }), past = evs.filter(function (e) { return e.past }), first = up[0] || past[0], rest = (up[0] ? up.slice(1).concat(past) : past.slice(1)).slice(0, 3);
    var EV = C.querySelector(".hm-evs");
    if (!evOk && !evs.length) EV.innerHTML = '<p class="hm-empty">' + E(T("Loading events…")) + '</p>';
    else if (!first) EV.innerHTML = '<p class="hm-empty">' + E(T("Nothing on the calendar right now.")) + '</p>';
    else {
      var v = typeof evVM === "function" ? evVM(first) : { title: first.title, day: "", mon: "", wd: "", venue: first.venue, time: "", price: "", cat: first.cat, bg: first.flyer };
      EV.innerHTML = '<button type="button" class="hm-ev1 hmr" data-go="e-' + E(first.id) + '">' + (v.bg ? '<span class="hm-evb"><img alt="" loading="lazy" decoding="async" src="' + E(v.bg) + '"></span>' : '') +
        '<span class="hm-evd"><i>' + E(T(first.past ? "Already happened" : "Next up")) + '</i><b>' + E(v.day) + '</b><span>' + E(v.mon) + '<br>' + E(v.wd) + '</span></span>' +
        '<span class="hm-evi"><small>' + E(v.cat) + '</small><strong>' + E(v.title) + '</strong>' + (v.sub ? '<em>' + E(v.sub) + '</em>' : '') +
        '<span class="hm-evm">' + [v.time, v.venue, v.price].filter(Boolean).map(E).join(' <i>·</i> ') + '</span><span class="hm-lk"><span>' + E(T("View event")) + '</span>' + AR + '</span></span></button>' +
        (rest.length ? '<div class="hm-evl">' + rest.map(function (e) { var w = typeof evVM === "function" ? evVM(e) : { day: "", mon: "", title: e.title, venue: e.venue }; return '<button type="button" class="hmr" data-go="e-' + E(e.id) + '"><b>' + E(w.day) + '</b><span>' + E(w.mon) + '</span><strong>' + E(w.title) + '</strong><small>' + E(w.venue || "") + (e.past ? ' · ' + E(T("Already happened")) : '') + '</small>' + AR + '</button>' }).join("") + '</div>' : '');
    }
    /* membresía */
    C.querySelector(".hm-price").innerHTML = (typeof mbCop === "function" ? mbCop(S.price || 30000) : "$30.000") + '<small>COP</small>';
  }

  H.render = function (C) {
    if (!C) return;
    T("");
    if (!C.querySelector(".hm") || C.dataset.lang !== (typeof lang === "string" ? lang : "en")) build(C);
    fill(C);
  };
})();
