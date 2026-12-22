/* Bodega · Agenda de eventos.
   Una tarjeta de vidrio de cromo líquido sobre la imagen de fondo de cada evento.
   El cursor derrite el vidrio y deja ver la imagen nítida; al irse, el vidrio vuelve
   a cerrarse desde los bordes. Las tarjetas vecinas asoman a los lados, como en el
   anillo de Interactivo: se cambia arrastrando, con la rueda, las flechas o el teclado.
   Todo el fondo y el vidrio se dibujan con WebGL; el texto va encima, nítido. */
(function () {
  "use strict";
  var A = {}, S = null;
  var RM = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
  function ctx(cv) { try { return cv.getContext("webgl", { antialias: false, alpha: false, premultipliedAlpha: false }) || cv.getContext("experimental-webgl") } catch (e) { return null } }
  A.ok = function () { if (A._ok == null) A._ok = !!ctx(document.createElement("canvas")); return A._ok };

  var FS = [
    "precision highp float;varying vec2 v;",
    "uniform sampler2D tA,tB,tM;uniform vec2 res,aA,aB;uniform vec4 card;uniform float mixT,tm,ag,rad,hasM;",
    "float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}",
    "float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}",
    "float fb(vec2 p){float s=0.,a=.5;for(int i=0;i<4;i++){s+=a*n(p);p=p*2.03+1.7;a*=.5;}return s;}",
    // imagen de fondo en modo "cover"; aX = proporción imagen/pantalla
    "vec2 cov(vec2 u,vec2 a){float r=a.x/a.y;vec2 s=r>1.?vec2(1./r,1.):vec2(1.,r);return (u-.5)*s+.5;}",
    "vec3 bgc(vec2 u){u.y=1.-u.y;vec2 z=(u-.5)*(1.-.04*mixT)+.5;vec3 b=texture2D(tB,cov(z,aB)).rgb;vec3 a=texture2D(tA,cov((u-.5)*(1.04-.04*mixT)+.5,aA)).rgb;return mix(b,a,smoothstep(0.,1.,mixT));}",
    "float sdr(vec2 p,vec2 b,float r){vec2 d=abs(p)-b+r;return length(max(d,0.))+min(max(d.x,d.y),0.)-r;}",
    "vec3 env(float e){vec3 sky=vec3(.80,.81,.83),hor=vec3(.10,.105,.12),gnd=vec3(.48,.49,.52);return e>0.?mix(hor,sky,smoothstep(0.,.55,e)):mix(hor,gnd,smoothstep(0.,-.7,e));}",
    "void main(){",
    " vec2 px=v*res;vec2 u=v;",
    " vec3 col=bgc(u);",
    // degradado negro dramático: radial + abajo
    " vec2 q=(u-vec2(.5,.48))*vec2(res.x/res.y,1.);float r=length(q);",
    " float dim=mix(.62,.12,smoothstep(.15,1.05,r));dim*=mix(.55,1.,smoothstep(0.,.35,u.y));",
    " vec3 outc=col*dim;",
    // la tarjeta (en píxeles, origen abajo a la izquierda)
    " vec2 c=card.xy+card.zw*.5;vec2 lp=px-c;float sd=sdr(lp,card.zw*.5,rad);",
    " float sh=(1.-smoothstep(0.,60.,sdr(lp+vec2(0.,18.),card.zw*.5,rad)))*.55;",
    " outc*=1.-sh*step(0.,sd);",
    " if(sd>1.5){gl_FragColor=vec4(outc,1.);return;}",
    " vec2 cu=lp/card.zw+.5;",                      // 0..1 dentro de la tarjeta (y hacia arriba)
    " float t=tm*.06*(1.+ag*3.);",
    " vec2 w=cu*vec2(2.6,3.4);w+=vec2(fb(w+vec2(t,0.)),fb(w-vec2(0.,t)+4.))*(1.1+ag*.8);",
    " float f=fb(w*1.15+vec2(t*.7,-t*.4));",
    " vec2 off=(vec2(fb(w+9.),fb(w+13.))-.5)*(.05+ag*.04);",
    // vidrio esmerilado: varias muestras alrededor
    " vec3 fr=vec3(0.);for(int i=0;i<8;i++){float a=float(i)*2.39996;vec2 o=vec2(cos(a),sin(a))*(4.+float(i)*2.2)/res;fr+=bgc(u+off+o);}fr/=8.;",
    " float l=dot(fr,vec3(.299,.587,.114));",
    " vec3 ch=env((cu.y-.45)*1.1+(f-.5)*1.3+l*.35);",
    " vec3 gl=mix(fr,ch,.32)*.74+.04;",
    " gl+=pow(max(0.,sin(f*15.+cu.x*2.+tm*.35)),24.)*.09;",
    // el cursor derrite el vidrio: máscara con borde de cristales
    " float m=hasM>.5?texture2D(tM,vec2(cu.x,1.-cu.y)).r:0.;",
    " float fz=fb(cu*vec2(9.,12.)+3.)-.5;",
    " float cl=smoothstep(.42,.58,m+fz*.42);",
    " vec3 sharp=bgc(u)*1.02;",
    " vec3 cc=mix(gl,sharp,cl);",
    " cc+=cl*(1.-cl)*4.*vec3(.22,.23,.25);",         // borde húmedo del agujero
    // legibilidad: más oscuro donde va el texto (arriba un poco, abajo bastante)
    " float lg=mix(1.,.34,smoothstep(.62,.14,cu.y))*mix(1.,.52,smoothstep(.52,.9,cu.y));",
    " cc*=lg;cc=cc/(1.+cc*.4)*1.25;",
    // canto de cromo
    " float rim=1.-smoothstep(0.,2.2,abs(sd));cc+=rim*mix(.14,.38,smoothstep(.2,1.,cu.y));",
    " float a=1.-smoothstep(-1.,1.,sd);",
    " gl_FragColor=vec4(mix(outc,cc,a),1.);}"
  ].join("\n");

  function program(g) {
    function sh(type, src) { var o = g.createShader(type); g.shaderSource(o, src); g.compileShader(o); if (!g.getShaderParameter(o, g.COMPILE_STATUS)) throw new Error(g.getShaderInfoLog(o)); return o }
    var p = g.createProgram();
    g.attachShader(p, sh(g.VERTEX_SHADER, "attribute vec2 p;varying vec2 v;void main(){v=p*.5+.5;gl_Position=vec4(p,0.,1.);}"));
    g.attachShader(p, sh(g.FRAGMENT_SHADER, FS)); g.linkProgram(p);
    if (!g.getProgramParameter(p, g.LINK_STATUS)) throw new Error(g.getProgramInfoLog(p));
    g.useProgram(p);
    var b = g.createBuffer(); g.bindBuffer(g.ARRAY_BUFFER, b); g.bufferData(g.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), g.STATIC_DRAW);
    var l = g.getAttribLocation(p, "p"); g.enableVertexAttribArray(l); g.vertexAttribPointer(l, 2, g.FLOAT, false, 0, 0);
    var U = {}; return function (k) { return U[k] || (U[k] = g.getUniformLocation(p, k)) };
  }
  function tex(g, unit) {
    var t = g.createTexture(); g.activeTexture(g.TEXTURE0 + unit); g.bindTexture(g.TEXTURE_2D, t);
    g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, 1, 1, 0, g.RGBA, g.UNSIGNED_BYTE, new Uint8Array([12, 12, 14, 255]));
    [g.TEXTURE_WRAP_S, g.TEXTURE_WRAP_T].forEach(function (k) { g.texParameteri(g.TEXTURE_2D, k, g.CLAMP_TO_EDGE) });
    g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, g.LINEAR); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MAG_FILTER, g.LINEAR);
    return t;
  }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c] }) }
  function pad(n) { return (n < 9 ? "0" : "") + (n + 1) }

  /* Fotos para cuando un evento no tiene imagen de fondo ni flyer */
  var FALLBACK = ["img/r1-29.jpg", "img/r3-19.jpg", "img/r1-09.jpg", "img/r2-38.jpg", "img/r3-25.jpg", "img/r1-13.jpg"];
  var CACHE = {};
  function load(src, cb) {
    if (CACHE[src]) { if (CACHE[src].done) cb(CACHE[src].im); else CACHE[src].q.push(cb); return }
    var im = new Image(), o = CACHE[src] = { im: im, q: [cb], done: false };
    if (!/^img\//.test(src)) im.crossOrigin = "anonymous";
    im.decoding = "async";
    im.onload = function () { o.done = true; o.q.forEach(function (f) { f(im) }); o.q = [] };
    im.onerror = function () { o.done = true; o.im = null; o.q.forEach(function (f) { f(null) }); o.q = [] };
    im.src = src;
  }

  function cardHtml(e, i, N, t) {
    return '<article class="agk" data-i="' + i + '" tabindex="-1" aria-label="' + esc(e.title) + '">' +
      '<div class="agk-top"><span class="agk-st' + (e.past ? '' : ' up') + '"><i></i>' + esc(e.past ? t("Past") : t("Upcoming")) + '</span><span class="agk-n">' + pad(i) + ' / ' + pad(N - 1) + '</span></div>' +
      '<div class="agk-dt">' + (e.day ? '<b>' + esc(e.day) + '</b><span>' + esc(e.mon) + '<br>' + esc(e.wd) + '</span>' : '<b>—</b>') + '</div>' +
      (e.cat ? '<span class="agk-cat">' + esc(e.cat) + '</span>' : '') +
      '<div class="agk-bot"><h2>' + esc(e.title) + '</h2>' + (e.sub ? '<span class="agk-sub">' + esc(e.sub) + '</span>' : '') +
      '<ul class="agk-meta">' + (e.time ? '<li><span>' + esc(t("Time")) + '</span>' + esc(e.time) + '</li>' : '') + (e.venue ? '<li><span>' + esc(t("Venue")) + '</span>' + esc(e.venue) + '</li>' : '') + (e.price ? '<li><span>' + esc(t("Entry")) + '</span>' + esc(e.price) + '</li>' : '') + '</ul>' +
      '<span class="agk-go">' + esc(t("View event")) + ' <b aria-hidden="true">→</b></span></div></article>';
  }

  function build(C, o) {
    var st = { C: C, o: o, list: [], cur: 0, raf: 0, mixT: 1, ag: 0, last: 0, wheel: 0, lock: 0, filter: "" };
    var X = document.createElement("div"); X.className = "ag";
    X.innerHTML = '<canvas class="agc" aria-hidden="true"></canvas>' +
      '<div class="aghd"><div><span class="aglab"></span><span class="agtt"></span></div><div class="agr"><span class="agct"></span><div class="agflt" role="group"></div></div></div>' +
      '<div class="agdeck"><div class="agslot" aria-hidden="true"></div></div>' +
      '<div class="agft"><div class="agtk"></div><span class="aghint"></span></div>' +
      '<p class="agnone" hidden></p>';
    C.innerHTML = ""; C.appendChild(X);
    var q = function (s) { return X.querySelector(s) };
    st.X = X; var cv = q(".agc"), deck = q(".agdeck"), slot = q(".agslot");
    var g = ctx(cv); if (!g) throw new Error("no webgl");
    var U = program(g);
    var TA = tex(g, 0), TB = tex(g, 1), TM = tex(g, 2);
    g.uniform1i(U("tA"), 0); g.uniform1i(U("tB"), 1); g.uniform1i(U("tM"), 2);
    var aA = [1, 1], aB = [1, 1];

    /* Máscara del derretido: un lienzo pequeño que se pinta donde pasa el cursor y se vuelve a congelar */
    var M = document.createElement("canvas"); M.width = 160; M.height = 220; var mx = M.getContext("2d");
    mx.fillStyle = "#000"; mx.fillRect(0, 0, M.width, M.height); st.melt = 0;
    function meltAt(x, y, s) {
      var r = M.width * (.2 + .06 * s), gr = mx.createRadialGradient(x, y, 0, x, y, r);
      gr.addColorStop(0, "rgba(255,255,255,.55)"); gr.addColorStop(.55, "rgba(255,255,255,.22)"); gr.addColorStop(1, "rgba(255,255,255,0)");
      mx.globalCompositeOperation = "lighter"; mx.fillStyle = gr; mx.beginPath(); mx.arc(x, y, r, 0, 6.2832); mx.fill(); mx.globalCompositeOperation = "source-over";
      st.melt = 1; kick();
    }
    function refreeze(k) { mx.fillStyle = "rgba(0,0,0," + k + ")"; mx.fillRect(0, 0, M.width, M.height) }

    var dpr = 1, W = 0, Hh = 0, slotR = null;
    function size() {
      var hd = document.querySelector(".hd"); X.style.setProperty("--hdh", (hd ? hd.getBoundingClientRect().height : 68) + "px");
      W = cv.clientWidth; Hh = cv.clientHeight; if (!W || !Hh) return;
      dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      cv.width = Math.round(W * dpr); cv.height = Math.round(Hh * dpr); g.viewport(0, 0, cv.width, cv.height);
      var r = slot.getBoundingClientRect(), c = cv.getBoundingClientRect();
      slotR = { x: r.left - c.left, y: r.top - c.top, w: r.width, h: r.height };
      M.height = Math.round(M.width * r.height / Math.max(1, r.width)); mx.fillStyle = "#000"; mx.fillRect(0, 0, M.width, M.height);
      layout(true); kick();
    }

    function kick() { if (!st.raf && X.isConnected) { st.last = 0; st.raf = requestAnimationFrame(frame) } }
    st.kick = kick;
    function frame(ts) {
      st.raf = 0; if (!X.isConnected || C.hidden || !slotR) return;
      var dt = st.last ? Math.min((ts - st.last) / 1000, .05) : 1 / 60; st.last = ts;
      if (st.mixT < 1) st.mixT = Math.min(1, st.mixT + dt * 1.1);
      st.ag += ((st.agT || 0) - st.ag) * Math.min(1, dt * 3); st.agT = Math.max(0, (st.agT || 0) - dt * .8);
      if (st.melt) { refreeze(Math.min(.2, dt * (RM ? 3 : .9))); st.meltT = (st.meltT || 0) + dt; if (st.meltT > 5) { st.melt = 0; st.meltT = 0 } }
      g.activeTexture(g.TEXTURE2); g.bindTexture(g.TEXTURE_2D, TM); g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, g.RGBA, g.UNSIGNED_BYTE, M);
      g.uniform2f(U("res"), cv.width, cv.height);
      g.uniform4f(U("card"), slotR.x * dpr, (Hh - slotR.y - slotR.h) * dpr, slotR.w * dpr, slotR.h * dpr);
      g.uniform1f(U("rad"), 22 * dpr); g.uniform1f(U("hasM"), 1);
      g.uniform2f(U("aA"), aA[0] / (W / Hh), 1); g.uniform2f(U("aB"), aB[0] / (W / Hh), 1);
      g.uniform1f(U("mixT"), st.mixT); g.uniform1f(U("tm"), RM ? 7 : ts / 1000); g.uniform1f(U("ag"), RM ? 0 : st.ag);
      g.drawArrays(g.TRIANGLE_STRIP, 0, 4);
      if (!RM || st.mixT < 1 || st.melt) st.raf = requestAnimationFrame(frame);
    }

    function setBg(e) {
      var src = e.bg || FALLBACK[st.cur % FALLBACK.length], my = ++st.bgv;
      load(src, function (im) {
        if (my !== st.bgv) return;
        if (!im) { if (src !== FALLBACK[0]) { e.bg = FALLBACK[st.cur % FALLBACK.length]; setBg(e) } return }
        // la imagen actual pasa a ser la anterior, y la nueva entra encima con un fundido
        g.activeTexture(g.TEXTURE1); g.bindTexture(g.TEXTURE_2D, TB);
        if (st.curIm) { try { g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, g.RGBA, g.UNSIGNED_BYTE, st.curIm) } catch (x) {} aB = aA.slice() }
        g.activeTexture(g.TEXTURE0); g.bindTexture(g.TEXTURE_2D, TA);
        try { g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, g.RGBA, g.UNSIGNED_BYTE, im) }
        catch (x) { if (src !== FALLBACK[0]) { e.bg = FALLBACK[st.cur % FALLBACK.length]; setBg(e) } return }
        st.curIm = im; aA = [im.naturalWidth / im.naturalHeight, 1];
        st.mixT = 0; kick();
      });
    }
    st.bgv = 0;

    /* Las tarjetas: la del centro va sobre el vidrio del lienzo; las vecinas son vidrio esmerilado */
    function layout(now) {
      if (!slotR) return;
      var cw = slotR.w, step = cw * (W < 760 ? 1.1 : 1.04);
      [].forEach.call(deck.querySelectorAll(".agk"), function (k) {
        var i = +k.dataset.i, d = i - st.cur, a = Math.abs(d);
        k.classList.toggle("on", d === 0); k.classList.toggle("side", d !== 0);
        k.classList.toggle("now", !!now);
        k.style.transform = "translate(-50%,-50%) translate3d(" + (d * step) + "px,0," + (-a * 120) + "px) rotateY(" + (-Math.max(-2, Math.min(2, d)) * 16) + "deg) scale(" + (1 - Math.min(a, 2) * .1) + ")";
        k.style.opacity = a > 2 ? 0 : a === 2 ? .32 : 1;
        k.style.zIndex = 10 - a; k.style.visibility = a > 2 ? "hidden" : "visible";
        if (d === 0) k.dataset.cur = "View"; else k.dataset.cur = d > 0 ? "Next" : "Previous";
        k.setAttribute("aria-hidden", d === 0 ? "false" : "true");
      });
      if (now) requestAnimationFrame(function () { [].forEach.call(deck.querySelectorAll(".agk.now"), function (k) { k.classList.remove("now") }) });
    }
    function go(i, quiet) {
      var N = st.list.length; if (!N) return;
      i = Math.max(0, Math.min(N - 1, i)); if (i === st.cur && !quiet) return;
      st.cur = i; layout(); setBg(st.list[i]); st.agT = 1.2; refreeze(1); st.melt = 0;
      [].forEach.call(q(".agtk").children, function (b, j) { b.className = j === i ? "on" : "" });
      try { sessionStorage.setItem("bc-ag", st.list[i].id) } catch (x) {}
      kick();
    }
    st.go = go;

    function fill() {
      var t = st.o.t, all = st.o.events, U2 = all.filter(function (e) { return !e.past }), P2 = all.filter(function (e) { return e.past });
      st.list = st.filter === "" ? all : all.filter(function (e) { return (st.filter === "1") === !!e.past });
      var N = st.list.length;
      q(".aglab").textContent = t("Agenda"); q(".agtt").textContent = t("Where Bodega happens in person.");
      q(".agct").textContent = (U2.length < 10 ? "0" : "") + U2.length + " " + t("upcoming") + " · " + (P2.length < 10 ? "0" : "") + P2.length + " " + t("past");
      q(".agflt").setAttribute("aria-label", t("Filter"));
      q(".agflt").innerHTML = (U2.length && P2.length) ? [["", t("All"), all.length], ["0", t("Upcoming"), U2.length], ["1", t("Past events"), P2.length]].map(function (b) { return '<button type="button" data-k="' + b[0] + '"' + (st.filter === b[0] ? ' class="on"' : '') + '>' + esc(b[1]) + '<sup>' + (b[2] < 10 ? "0" : "") + b[2] + '</sup></button>' }).join("") : "";
      q(".aghint").textContent = t("Move over the card to clear the glass · scroll or use the arrows");
      [].forEach.call(deck.querySelectorAll(".agk"), function (k) { k.remove() });
      deck.insertAdjacentHTML("beforeend", st.list.map(function (e, i) { return cardHtml(e, i, N, t) }).join(""));
      q(".agtk").innerHTML = st.list.map(function (e) { return '<i title="' + esc(e.title) + '"></i>' }).join("");
      q(".agnone").hidden = !!N; q(".agnone").textContent = st.o.empty || "";
      var keep = null; try { keep = sessionStorage.getItem("bc-ag") } catch (x) {}
      var j = st.list.map(function (e) { return e.id }).indexOf(keep);
      if (j < 0) { j = st.list.map(function (e) { return !!e.past }).indexOf(false); if (j < 0) j = 0 }
      st.cur = -1; if (N) { st.cur = j; layout(true); setBg(st.list[j]); [].forEach.call(q(".agtk").children, function (b, k) { b.className = k === j ? "on" : "" }) }
    }
    st.fill = fill;

    /* Interacción */
    var drag = null;
    function local(e) { var r = slot.getBoundingClientRect(); return { x: (e.clientX - r.left) / r.width, y: (e.clientY - r.top) / r.height, r: r } }
    X.addEventListener("pointermove", function (e) {
      var p = local(e);
      if (p.x > 0 && p.x < 1 && p.y > 0 && p.y < 1 && (e.pointerType === "mouse" || drag)) {
        var sp = st.lp ? Math.min(1, Math.hypot(e.clientX - st.lp[0], e.clientY - st.lp[1]) / 40) : 0;
        meltAt(p.x * M.width, p.y * M.height, sp); st.meltT = 0;
      }
      st.lp = [e.clientX, e.clientY];
      if (drag) { drag.dx = e.clientX - drag.x; if (Math.abs(drag.dx) > 8) drag.mv = true }
    }, { passive: true });
    X.addEventListener("pointerdown", function (e) { if (e.button || e.target.closest(".agflt,.agtk")) return; drag = { x: e.clientX, dx: 0, mv: false } });
    function up(e) {
      var d = drag; drag = null; if (!d) return;
      if (d.mv && Math.abs(d.dx) > 50) { go(st.cur + (d.dx < 0 ? 1 : -1)); return }
      if (d.mv) return;
      var k = e.target.closest && e.target.closest(".agk"); if (!k) return;
      var i = +k.dataset.i; if (i === st.cur) st.o.open(st.list[i].id); else go(i);
    }
    X.addEventListener("pointerup", up); X.addEventListener("pointercancel", function () { drag = null });
    X.addEventListener("wheel", function (e) {
      e.preventDefault(); var d = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY; if (e.deltaMode === 1) d *= 30;
      var now = performance.now(); if (now < st.lock) return;
      st.wheel += d; if (Math.abs(st.wheel) > 70) { go(st.cur + (st.wheel > 0 ? 1 : -1)); st.wheel = 0; st.lock = now + 520 }
      clearTimeout(st.wt); st.wt = setTimeout(function () { st.wheel = 0 }, 200);
    }, { passive: false });
    st.key = function (e) {
      if (C.hidden || !X.isConnected || /^(INPUT|TEXTAREA|SELECT)$/.test((e.target || {}).tagName || "")) return;
      if (e.key === "ArrowRight") { go(st.cur + 1); e.preventDefault() } else if (e.key === "ArrowLeft") { go(st.cur - 1); e.preventDefault() }
      else if (e.key === "Enter" && (e.target === document.body || e.target.closest && e.target.closest(".ag"))) { if (st.list[st.cur]) st.o.open(st.list[st.cur].id) }
    };
    document.addEventListener("keydown", st.key);
    q(".agflt").onclick = function (e) { var b = e.target.closest("button"); if (!b) return; st.filter = b.dataset.k; try { sessionStorage.removeItem("bc-ag") } catch (x) {} fill(); kick() };
    q(".agtk").onclick = function (e) { var b = e.target.closest("i"); if (b) go([].indexOf.call(this.children, b)) };
    if (window.ResizeObserver) { st.ro = new ResizeObserver(size); st.ro.observe(X) } else window.addEventListener("resize", size);
    fill(); size(); kick();
    return st;
  }

  /* Se llama al entrar a Eventos y cada vez que cambian los eventos o el idioma. */
  A.mount = function (C, o) {
    if (S && S.C === C) { if (!S.X.isConnected) { C.innerHTML = ""; C.appendChild(S.X) } S.o = o; S.fill(); S.kick(); return true }
    if (S) { if (S.ro) S.ro.disconnect(); document.removeEventListener("keydown", S.key); S = null }
    try { S = build(C, o); return true } catch (e) { try { console.warn("BDGA agenda", e) } catch (_) {} S = null; return false }
  };
  window.BDGAAgenda = A;
})();
