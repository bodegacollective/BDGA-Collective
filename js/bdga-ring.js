/* Bodega · Motor de apps.
   1) Pantalla de encendido: un interruptor de cromo líquido que se desliza.
   2) El anillo: las apps son pantallas en un anillo que te rodea, vistas por un
      lente que se abomba, separa el color y se arrastra cuando el anillo gira.
   Se dibuja con WebGL. Si el navegador no deja usar WebGL (o lo bloqueó), el mismo anillo
   se arma con CSS 3D: mismas pantallas, barra, puntos y pantalla de encendido. */
(function () {
  "use strict";
  var R = {}, S = null;
  var RM = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;

  function ctx(cv, o) { try { return cv.getContext("webgl", o) || cv.getContext("experimental-webgl", o) } catch (e) { return null } }
  R.ok = function () { return true };
  function free(g) { try { var x = g && g.getExtension("WEBGL_lose_context"); if (x) x.loseContext() } catch (e) {} }

  function program(g, fs) {
    function sh(type, src) { var o = g.createShader(type); g.shaderSource(o, src); g.compileShader(o); if (!g.getShaderParameter(o, g.COMPILE_STATUS)) throw new Error(g.getShaderInfoLog(o)); return o }
    var p = g.createProgram();
    g.attachShader(p, sh(g.VERTEX_SHADER, "attribute vec2 p;varying vec2 v;void main(){v=p*.5+.5;gl_Position=vec4(p,0.,1.);}"));
    g.attachShader(p, sh(g.FRAGMENT_SHADER, fs)); g.linkProgram(p);
    if (!g.getProgramParameter(p, g.LINK_STATUS)) throw new Error(g.getProgramInfoLog(p));
    g.useProgram(p);
    var b = g.createBuffer(); g.bindBuffer(g.ARRAY_BUFFER, b);
    g.bufferData(g.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), g.STATIC_DRAW);
    var l = g.getAttribLocation(p, "p"); g.enableVertexAttribArray(l); g.vertexAttribPointer(l, 2, g.FLOAT, false, 0, 0);
    var U = {}; return function (n) { return U[n] || (U[n] = g.getUniformLocation(p, n)) };
  }

  /* ---------- El anillo ---------- */
  var RING_FS = [
    "precision highp float;varying vec2 v;",
    "uniform sampler2D T;uniform vec2 res,cells;uniform vec3 bg;",
    "uniform float rot,vel,N,P,W,H,tx,cy,dark,intro,lens,tm,ov,pxu;uniform int taps;",
    // qué app va en la pantalla k: (k mod N) sin depender de una división exacta
    // (en algunas tarjetas mod(7.,7.) da 7 y la pantalla de la app 0 salía vacía)
    "float app(float k){return clamp(k-N*floor((k+.5)/N),0.,N-1.);}",
    // sombra como la de las tarjetas de Eventos: 0 40px 80px -36px rgba(0,0,0,.85)
    "float shadow(vec2 q){vec2 d=abs(q-vec2(0.,-40.*pxu))-(vec2(W*.5,H)-36.*pxu)+.03;float s=length(max(d,0.))+min(max(d.x,d.y),0.)-.03;",
    " return (1.-smoothstep(-40.*pxu,40.*pxu,s))*.85;}",
    // cuánto cubre la pantalla en este punto (el resto deja ver el fondo de la app)
    "float mk(vec2 s,float r){float dx=s.x*tx,y=(s.y+cy)*tx/sqrt(1.+dx*dx);float a=atan(dx)/P+r,f=a-floor(a+.5);",
    " vec2 d=abs(vec2(f*P,y))-vec2(W*.5,H)+.03;float sd=length(max(d,0.))+min(max(d.x,d.y),0.)-.03;return max(1.-smoothstep(-2.2*tx/res.x,2.2*tx/res.x,sd),shadow(vec2(f*P,y)));}",
    "vec3 scene(vec2 s,float r){",
    " float dx=s.x*tx,y=(s.y+cy)*tx/sqrt(1.+dx*dx);",
    " float a=atan(dx)/P+r,k=floor(a+.5),f=a-k;",
    " vec2 q=vec2(f*P,y),hs=vec2(W*.5,H);float rd=.03;",
    " vec2 d=abs(q)-hs+rd;float sd=length(max(d,0.))+min(max(d.x,d.y),0.)-rd;",
    " float px=2.2*tx/res.x;float m=1.-smoothstep(-px,px,sd);",
    " vec3 b=bg*(1.-shadow(q));",
    " if(m<=0.)return b;",
    " float id=app(k);",
    " float row=floor((id+.5)/cells.x);vec2 cl=vec2(id-row*cells.x,row);",
    " vec2 uv=vec2(clamp(f*P/W+.5,.002,.998),clamp(.5-y/(2.*H),.002,.998));",
    " vec3 c=texture2D(T,(cl+uv)/cells).rgb;",
    // las pantallas de los lados se apagan un poco: el foco queda en la del centro
    " float fo=smoothstep(.15,1.2,abs(k-r));",
    " c=mix(c,mix(mix(c,bg,.32),c*.6,dark),fo);",
    // borde de vidrio
    " c+=(1.-smoothstep(0.,px*3.,abs(sd)))*(.10+.2*smoothstep(H*.6,H,q.y));",
    " return mix(b,c,m);}",
    "float hs(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}",
    "void main(){",
    " vec2 s=v*2.-1.;s.y*=res.y/res.x;",
    " float av=min(abs(vel),1.),r2=dot(s,s);",
    " vec2 sb=s*(1.+(lens+av*.32)*r2);",
    " float ca=(.003+av*.05)*(.35+r2);",
    " vec3 col=vec3(0.);float n=0.,al=0.;float j=hs(v*res)-.5;",
    " for(int i=0;i<7;i++){if(i>=taps)break;",
    "  float o=taps>1?((float(i)+j)/float(taps-1)-.5)*vel*.3:0.;",
    "  col.r+=scene(sb*(1.+ca),rot+o).r;col.g+=scene(sb,rot+o).g;col.b+=scene(sb*(1.-ca),rot+o).b;al+=mk(sb,rot+o);n+=1.;}",
    " col/=n;al/=n;",
    " col*=1.-dark*.28*r2;",
    " col+=(hs(v*res+tm)-.5)*.035;",
    " gl_FragColor=vec4(mix(bg,col,intro),mix(1.,max(ov,al),intro));}"
  ].join("\n");

  /* ---------- El interruptor de cromo líquido ---------- */
  var KNOB_FS = [
    "precision highp float;varying vec2 v;uniform float t,ag;uniform vec2 res;",
    "float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}",
    "float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}",
    "float fb(vec2 p){float s=0.,a=.5;for(int i=0;i<4;i++){s+=a*n(p);p=p*2.03+1.7;a*=.5;}return s;}",
    "void main(){",
    " float as=res.x/res.y;vec2 p=(v-.5)*vec2(as,1.);float L=max(as-1.,0.)*.5;",
    " vec2 q=vec2(sign(p.x)*max(abs(p.x)-L,0.),p.y);float r=min(length(q)/.5,1.);",
    " float z=sqrt(max(1.-r*r,0.));vec3 Nn=normalize(vec3(q/.5*.92,z+.08));",
    " float tt=t*(.16+ag*.9);",
    " vec2 w=p*2.4;w+=vec2(fb(w+vec2(tt,0.)),fb(w-vec2(0.,tt)+3.1))*(1.+ag*.9);",
    " float f=fb(w*1.25+vec2(tt*.7,-tt*.3));",
    " float e=Nn.y*1.15+(f-.5)*1.05;",
    " vec3 sky=vec3(.97,.975,.99),hor=vec3(.07,.075,.085),gnd=vec3(.58,.585,.6);",
    " vec3 c=e>0.?mix(hor,sky,smoothstep(.0,.32,e)):mix(hor,gnd,smoothstep(0.,-.55,e));",
    " c+=pow(max(0.,sin(f*10.+Nn.x*3.+tt*2.)),22.)*.55;",
    " c*=mix(.5,1.,z);c+=(1.-z)*vec3(.12,.125,.14);",
    " c+=pow(max(dot(Nn,normalize(vec3(-.45,.65,1.))),0.),48.)*.9;",
    " gl_FragColor=vec4(c,1.);}"
  ].join("\n");

  function rgb(css) { var m = /rgba?\(([^)]+)\)/.exec(css || ""); if (!m) return [0.05, 0.055, 0.063]; var a = m[1].split(",").map(parseFloat); return [a[0] / 255, a[1] / 255, a[2] / 255] }
  function el(tag, cls, html) { var e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c] }) }
  function pad(n) { return (n < 9 ? "0" : "") + (n + 1) }
  function md(a, n) { return ((a % n) + n) % n }
  function ss(k, v) { try { if (v === undefined) return sessionStorage.getItem(k); sessionStorage.setItem(k, v) } catch (e) { return null } }

  var ARR = '<svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true"><path d="M7 17L17 7M9 7h8v8" fill="none" stroke="currentColor" stroke-width="1.6"/></svg>';
  var PW = '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="M12 3v8M7.1 6.3a7 7 0 109.8 0" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/></svg>';
  var CH = function (d) { return '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="' + (d < 0 ? "M15 5l-7 7 7 7" : "M9 5l7 7-7 7") + '" fill="none" stroke="currentColor" stroke-width="1.6"/></svg>' };

  function build(C, o) {
    var t = o.t, A = o.apps, N = A.length;
    var st = { C: C, o: o, rot: 0, tgt: 0, vs: 0, drag: null, intro: 1, raf: 0, last: 0, idx: -1, pa: 0, atlas: null, ready: false, on: ss("bc-engine") === "1" };
    var start = Math.max(0, A.map(function (a) { return a.id }).indexOf(ss("bc-ring")));
    st.rot = st.tgt = start;

    var X = el("div", "bx");
    var ESC = function (x) { return String(x == null ? "" : x).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c] }) };
    X.innerHTML =
      '<div class="bxbg" aria-hidden="true"><img alt=""><img alt=""></div>' +
      '<canvas class="bxc" aria-hidden="true"></canvas><div class="bxlt" aria-hidden="true"></div>' +
      '<div class="bxhud"><span class="bxst"><i></i><span class="bxstt"></span></span>' +
      '<span class="bxnm"><b></b><em></em><s></s></span>' +
      '<button type="button" class="bxpw">' + PW + '</button></div>' +
      '<button type="button" class="bxar bxpv">' + CH(-1) + '</button><button type="button" class="bxar bxnx">' + CH(1) + '</button>' +
      '<div class="bxinfo"><div class="bxtk">' + A.map(function () { return "<i></i>" }).join("") + '</div>' +
      '<p class="bxhint"></p></div>' +
      '<ul class="bxsr"></ul>' +
      '<div class="bxeng"><img class="bxebg" alt="" src="img/r1-29.jpg" decoding="async"><div class="bxesh"></div>' +
      '<div class="bxein"><p class="bxek"></p>' +
      '<div class="bxsw"><span class="bxsf"></span><span class="bxsl"></span>' +
      '<button type="button" class="bxkn"><canvas></canvas><i class="bxb"><i></i></i></button></div>' +
      '<p class="bxes"><i></i><span></span><b></b></p></div></div>';
    C.innerHTML = ""; C.appendChild(X);
    var q = function (s) { return X.querySelector(s) };
    st.X = X; st.cv = q(".bxc");

    /* WebGL del anillo */
    var g = ctx(st.cv, { antialias: false, alpha: true, premultipliedAlpha: false, preserveDrawingBuffer: false }), U = null, tex = null;
    if (g) { try { U = program(g, RING_FS) } catch (e) { free(g); g = null } }
    var LITE = !g; st.lite = LITE; if (LITE) X.classList.add("lite");
    if (g) {
    tex = g.createTexture(); g.bindTexture(g.TEXTURE_2D, tex);
    g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, 1, 1, 0, g.RGBA, g.UNSIGNED_BYTE, new Uint8Array([20, 20, 22, 255]));
    [g.TEXTURE_WRAP_S, g.TEXTURE_WRAP_T].forEach(function (k) { g.texParameteri(g.TEXTURE_2D, k, g.CLAMP_TO_EDGE) });
    g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, g.LINEAR); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MAG_FILTER, g.LINEAR);
    }
    st.g = g; st.U = U;
    /* Versión CSS: una tarjeta por app con la portada y su ficha encima */
    var LT = q(".bxlt");
    if (LITE) LT.innerHTML = A.map(function (a, i) {
      return '<div class="bxlc"><img alt="" src="' + ESC(a.cover) + '" decoding="async" draggable="false"><div class="bxlf">' +
        '<div class="bxlh"><span>' + pad(i) + ' / ' + pad(N - 1) + (a.tag ? ' · ' + ESC(a.tag) : '') + '</span>' + (a.lock ? '<em>' + ESC(a.lock) + '</em>' : '') + '</div>' +
        '<div class="bxlb"><div><b>' + ESC(a.title) + '</b><small>' + ESC(a.sub) + '</small></div><span>' + ESC(t("Launch")) + ' ↗</span></div></div></div>' }).join("");
    var LC = LT.children;
    if (g) st.cv.addEventListener("webglcontextlost", function (e) { e.preventDefault(); if (st.dead) return; st.lost = true; cancelAnimationFrame(st.raf); st.raf = 0 });
    if (g) st.cv.addEventListener("webglcontextrestored", function () { if (!st.dead && S === st && X.isConnected) R.mount(C, st.o) });
    var P = Math.PI * 2 / 10, Wd = P * .9; st.P = P; st.W = Wd;

    /* Portadas: se cargan una vez y se arman en una sola textura */
    var imgs = A.map(function (a) { var im = new Image(); im.decoding = "async"; im.src = a.cover; return im }), done = 0;
    function prog() {
      done = imgs.filter(function (im) { return im.complete }).length;
      var b = q(".bxes b"); if (b) b.textContent = Math.round(done / N * 100) + "%";
      if (done === N && !st.ready) { st.ready = true; X.classList.add("ld"); atlas(); kick(); if (st.wantOn) power(true) }
    }
    imgs.forEach(function (im, i) {
      if (im.complete && im.naturalWidth) return;
      im.onload = prog;
      // si una portada falla (red), se reintenta una vez; si no, su pantalla quedaría vacía
      im.onerror = function () { if (im.dataset.retry) { prog(); return } im.dataset.retry = "1"; setTimeout(function () { im.src = A[i].cover + (A[i].cover.indexOf("?") < 0 ? "?r=1" : "&r=1") }, 600) };
    }); setTimeout(prog, 0);

    function atlas() {
      if (!st.ready || !st.pa || LITE) return;
      var mx = g.getParameter(g.MAX_TEXTURE_SIZE) || 4096, cols = 2, rows = Math.ceil(N / cols), cw = st.wide ? 1536 : 1024, chh = Math.round(cw / st.pa);
      if (cw * cols > mx || chh * rows > mx) { cw = 1024; chh = Math.round(cw / st.pa) }
      var c = document.createElement("canvas"); c.width = cw * cols; c.height = chh * rows;
      var x = c.getContext("2d"); x.fillStyle = "#141416"; x.fillRect(0, 0, c.width, c.height);
      imgs.forEach(function (im, i) {
        if (!im.naturalWidth) return;
        var ox = (i % cols) * cw, oy = Math.floor(i / cols) * chh, s = Math.max(cw / im.naturalWidth, chh / im.naturalHeight);
        var w = im.naturalWidth * s, h = im.naturalHeight * s;
        x.save(); x.beginPath(); x.rect(ox, oy, cw, chh); x.clip(); x.drawImage(im, ox + (cw - w) / 2, oy + (chh - h) / 2, w, h);
        card(x, st.o.apps[i], i, ox, oy, cw, chh); x.restore();
      });
      g.bindTexture(g.TEXTURE_2D, tex); g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, g.RGBA, g.UNSIGNED_BYTE, c);
      g.uniform2f(U("cells"), cols, rows); kick();
    }

    /* La ficha de la app va dentro de su pantalla: degradado oscuro abajo y el texto encima.
       Los tamaños se piensan en píxeles de pantalla y se pasan a la textura (k). */
    function card(x, a, i, ox, oy, cw, chh) {
      var k = cw / Math.max(200, st.dispW || 800), sm = (st.dispW || 800) < 560;
      var pd = (sm ? 16 : 28) * k, tsz = (sm ? 22 : 32) * k, msz = (sm ? 9 : 10.5) * k;
      var gr = x.createLinearGradient(0, oy + chh, 0, oy + chh * .4);
      gr.addColorStop(0, "rgba(5,5,6,.9)"); gr.addColorStop(.45, "rgba(5,5,6,.55)"); gr.addColorStop(1, "rgba(5,5,6,0)");
      x.fillStyle = gr; x.fillRect(ox, oy, cw, chh);
      var gt = x.createLinearGradient(0, oy, 0, oy + chh * .22);
      gt.addColorStop(0, "rgba(5,5,6,.5)"); gt.addColorStop(1, "rgba(5,5,6,0)");
      x.fillStyle = gt; x.fillRect(ox, oy, cw, chh * .22);
      function ls(v) { if ("letterSpacing" in x) x.letterSpacing = v + "px" }
      function mono() { x.font = "500 " + msz + 'px "Geist Mono",ui-monospace,monospace'; ls(msz * .16) }
      x.textBaseline = "alphabetic"; x.textAlign = "left";
      // arriba: número y categoría, y si hace falta, el acceso
      mono(); x.fillStyle = "rgba(218,220,223,.78)";
      var top = (pad(i) + " / " + pad(N - 1) + (a.tag ? "  ·  " + a.tag : "")).toUpperCase();
      x.fillText(top, ox + pd, oy + pd + msz);
      if (a.lock) {
        var lk = a.lock.toUpperCase(), lw = x.measureText(lk).width + msz * 1.8, lh = msz * 2.3, lx = ox + cw - pd - lw, ly = oy + pd - msz * .35;
        x.strokeStyle = "rgba(218,220,223,.45)"; x.lineWidth = Math.max(1, k); x.beginPath();
        if (x.roundRect) x.roundRect(lx, ly, lw, lh, lh / 2); else x.rect(lx, ly, lw, lh); x.stroke();
        x.fillStyle = "#DADCDF"; x.fillText(lk, lx + msz * .9, ly + lh / 2 + msz * .36);
      }
      // abajo: título, descripción y "Abrir"
      var go = st.o.t("Launch").toUpperCase(), gw = x.measureText(go).width, aw = msz * 1.3;
      var by = oy + chh - pd;
      x.fillStyle = "#f4f5f6"; x.fillText(go, ox + cw - pd - gw - aw - msz * .5, by);
      x.strokeStyle = "#f4f5f6"; x.lineWidth = Math.max(1, k * 1.1); x.beginPath();
      var ax = ox + cw - pd - aw, ay = by - msz * .1;
      x.moveTo(ax, ay); x.lineTo(ax + aw * .8, ay - aw * .8); x.moveTo(ax + aw * .2, ay - aw * .8); x.lineTo(ax + aw * .8, ay - aw * .8); x.lineTo(ax + aw * .8, ay - aw * .2);
      x.moveTo(ox + cw - pd - gw - aw - msz * .5, by + msz * .55); x.lineTo(ox + cw - pd, by + msz * .55); x.stroke();
      var sub = a.sub.toUpperCase(), room = cw - pd * 2 - gw - aw - msz * 3;
      x.fillStyle = "rgba(218,220,223,.72)";
      while (sub.length > 4 && x.measureText(sub).width > room) sub = sub.slice(0, -2).replace(/\s+$/, "") + "…";
      x.fillText(sub, ox + pd, by);
      x.font = "600 " + tsz + 'px "Geist","Helvetica Neue",Arial,sans-serif'; ls(-tsz * .03); x.fillStyle = "#f4f5f6";
      x.fillText(a.title.toUpperCase(), ox + pd - tsz * .04, by - msz * 1.9);
      ls(0);
    }
    st.atlas = atlas;
    if (document.fonts && document.fonts.load) Promise.all([document.fonts.load('600 32px "Geist"'), document.fonts.load('500 11px "Geist Mono"')]).then(atlas, atlas);

    /* Tamaño: el escenario llena la pantalla debajo del encabezado */
    function size() {
      var hd = document.querySelector(".hd"), hb = hd ? Math.max(0, hd.getBoundingClientRect().height) : 68;
      X.style.setProperty("--hdh", hb + "px");
      var w = st.cv.clientWidth, h = st.cv.clientHeight; if (!w || !h) return;
      if (LITE) { var asp0 = w / h, wd0 = asp0 > 1.05, cwl = Math.min(w * (wd0 ? .62 : .84), (h - 150) * (wd0 ? 1.5 : asp0 < .8 ? 1 : 1.25)), lh = cwl / (wd0 ? 1.5 : asp0 < .8 ? 1 : 1.25); st.lw = cwl; X.style.setProperty("--lw", cwl + "px"); X.style.setProperty("--lh", lh + "px"); X.style.setProperty("--tky", Math.max(14, (h / 2 - (w <= 760 ? 40 : 28) - lh / 2) / 2) + "px"); kick(); return }
      var dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      st.cv.width = Math.round(w * dpr); st.cv.height = Math.round(h * dpr);
      g.viewport(0, 0, st.cv.width, st.cv.height);
      var asp = w / h, wide = asp > 1.05, pa = wide ? 1.5 : asp < .8 ? 1 : 1.25;
      var Hh = Wd / (2 * pa), half = Math.tan(Wd / 2);
      var tx = half / (wide ? .64 : .86);
      var maxY = (h / w) * (wide ? .76 : .62); if (Hh / tx > maxY) tx = Hh / maxY;
      st.tx = tx; st.H = Hh; st.cy = -(h / w) * (wide ? .025 : .05); st.pxu = 2 * tx / w;
      var Y = Hh / tx - st.cy, sy = Y; for (var it = 0; it < 6; it++) sy = Y / (1 + (RM ? 0 : .1) * sy * sy);
      X.style.setProperty("--tky", Math.max(14, (1 - (sy * w / h + 1) / 2) * h / 2) + "px");
      var dw = half / tx * w;
      if (pa !== st.pa || wide !== st.wide || Math.abs(dw - (st.dispW || 0)) > (st.dispW || 1) * .1) { st.pa = pa; st.wide = wide; st.dispW = dw; clearTimeout(st.at); st.at = setTimeout(atlas, st.atlasOnce ? 120 : 0); st.atlasOnce = 1 }
      g.uniform2f(U("res"), st.cv.width, st.cv.height);
      kick();
    }
    st.size = size;
    if (window.MutationObserver) { st.mo = new MutationObserver(function () { st.until = performance.now() + 900; kick() }); st.mo.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] }) }
    if (window.ResizeObserver) { st.ro = new ResizeObserver(size); st.ro.observe(X) } else window.addEventListener("resize", size);

    /* Qué pantalla hay debajo del puntero (la misma cuenta del shader) */
    function hit(cx, cy) {
      if (LITE) { var best = null, bd = 9; [].forEach.call(LC, function (c, i) { var r = c.getBoundingClientRect(), d = Math.abs(+c.dataset.d); if (c.style.visibility !== "hidden" && cx >= r.left && cx <= r.right && cy >= r.top && cy <= r.bottom && d < bd) { bd = d; best = Math.round(st.rot) + Math.round(+c.dataset.d) } }); return best }
      var r = st.cv.getBoundingClientRect(), sx = (cx - r.left) / r.width * 2 - 1, sy = (1 - (cy - r.top) / r.height * 2) * r.height / r.width;
      var r2 = sx * sx + sy * sy, k0 = (.1 + Math.min(Math.abs(st.vs * 4.5), 1) * .32) * r2;
      sx *= 1 + k0; sy *= 1 + k0;
      var dx = sx * st.tx, y = (sy + st.cy) * st.tx / Math.sqrt(1 + dx * dx), a = Math.atan(dx) / P + st.rot, k = Math.floor(a + .5), f = a - k;
      return Math.abs(f * P) < Wd / 2 && Math.abs(y) < st.H ? k : null;
    }

    /* Movimiento */
    function kick() { if (!st.raf && st.X.isConnected) { st.last = 0; st.raf = requestAnimationFrame(frame) } }
    st.kick = kick;
    function frame(ts) {
      st.raf = 0;
      if (!st.X.isConnected || C.hidden) return;
      var dt = st.last ? Math.min((ts - st.last) / 1000, .05) : 1 / 60; st.last = ts;
      var prev = st.rot;
      if (!st.drag) st.rot += (st.tgt - st.rot) * (1 - Math.exp(-dt * (RM ? 30 : 7.5)));
      var inst = (st.rot - prev) / (dt * 60);
      st.vs += (inst - st.vs) * Math.min(1, dt * 14);
      if (st.intro < 1) st.intro = Math.min(1, st.intro + dt * 1.3);
      if (LITE) {
        var it = 1 - Math.pow(1 - st.intro, 3), stp = (st.lw || 600) * .86;
        [].forEach.call(LC, function (c, i) {
          var d = i - st.rot; d = ((d % N) + N + N / 2) % N - N / 2; var a = Math.abs(d);
          c.dataset.d = d.toFixed(3);
          c.style.transform = "translate(-50%,-50%) translate3d(" + (d * stp) + "px,0," + (-a * a * 60 - (1 - it) * 300) + "px) rotateY(" + (-d * 28) + "deg)";
          c.style.opacity = (a > 2.2 ? 0 : Math.max(0, 1 - Math.max(0, a - .6) * .55)) * it;
          c.style.visibility = a > 2.2 ? "hidden" : "visible"; c.style.zIndex = 100 - Math.round(a * 10);
          c.classList.toggle("on", a < .5);
        });
        var i0 = md(Math.round(st.rot), N); if (i0 !== st.idx) show(i0);
        if (st.drag || Math.abs(st.tgt - st.rot) > 1e-4 || st.intro < 1) st.raf = requestAnimationFrame(frame);
        return;
      }
      var bg = rgb(getComputedStyle(document.body).backgroundColor), dark = document.documentElement.getAttribute("data-theme") === "dark" ? 1 : 0;
      var vel = RM ? 0 : Math.max(-1, Math.min(1, st.vs * 4.5)), taps = Math.abs(vel) < .02 ? 1 : Math.abs(vel) < .25 ? 4 : 7;
      g.uniform1f(U("rot"), st.rot); g.uniform1f(U("vel"), vel); g.uniform1i(U("taps"), taps);
      g.uniform1f(U("N"), N); g.uniform1f(U("P"), P); g.uniform1f(U("W"), Wd); g.uniform1f(U("H"), st.H || .25);
      g.uniform1f(U("tx"), st.tx || .7); g.uniform1f(U("cy"), st.cy || 0); g.uniform1f(U("pxu"), st.pxu || .002); g.uniform3f(U("bg"), bg[0], bg[1], bg[2]);
      g.uniform1f(U("dark"), dark); g.uniform1f(U("intro"), 1 - Math.pow(1 - st.intro, 3)); g.uniform1f(U("lens"), RM ? 0 : .1); g.uniform1f(U("ov"), dark > .5 ? .46 : .6);
      g.uniform1f(U("tm"), (ts % 1000) * .37); g.uniform1i(U("T"), 0);
      g.drawArrays(g.TRIANGLE_STRIP, 0, 4);
      var i = md(Math.round(st.rot), N); if (i !== st.idx) show(i);
      var moving = st.drag || Math.abs(st.tgt - st.rot) > 1e-4 || Math.abs(st.vs) > 1e-4 || st.intro < 1 || ts < (st.until || 0);
      if (moving) st.raf = requestAnimationFrame(frame);
    }
    function go(k) { st.tgt = k; kick() }
    function step(d) { go(Math.round(st.tgt) + d) }

    /* Textos de abajo: el título rueda hacia arriba o hacia abajo */
    var BGI = X.querySelectorAll(".bxbg img"), bgi = 0, bgv = 0;
    function setBg(src) {
      if (!src || BGI[bgi].getAttribute("src") === src) return; var my = ++bgv, im = new Image();
      im.onload = function () { if (my !== bgv) return; bgi ^= 1; BGI[bgi].src = src; BGI[bgi].classList.add("on"); BGI[bgi ^ 1].classList.remove("on") };
      im.src = src;
    }
    function show(i) {
      st.idx = i; var a = st.o.apps[i]; ss("bc-ring", a.id);
      clearTimeout(st.bgt); st.bgt = setTimeout(function () { setBg(a.bg || a.cover) }, st.drag ? 260 : 60);
      q(".bxnm b").textContent = a.title; q(".bxnm em").textContent = pad(i) + "/" + pad(N - 1);
      q(".bxnm s").style.setProperty("--p", ((i + 1) / N).toFixed(3));
      [].forEach.call(q(".bxtk").children, function (b, j) { b.className = j === i ? "on" : "" });
    }
    function open(i) { var a = st.o.apps[md(i, N)]; ss("bc-ring", a.id); st.o.open(a.id) }

    /* Arrastrar, rueda, teclado, clic */
    var cv = st.cv;
    cv.addEventListener("pointerdown", function (e) {
      if (e.button) return; cv.setPointerCapture && cv.setPointerCapture(e.pointerId);
      st.drag = { x: e.clientX, y: e.clientY, r: st.rot, h: [[e.clientX, performance.now()]], mv: false }; X.classList.add("grab"); kick();
    });
    cv.addEventListener("pointermove", function (e) {
      var d = st.drag;
      if (d) {
        var dx = e.clientX - d.x; if (Math.abs(dx) > 6) d.mv = true;
        st.rot = d.r - dx / (cv.clientWidth * (cv.clientWidth > cv.clientHeight ? .5 : .8));
        d.h.push([e.clientX, performance.now()]); if (d.h.length > 6) d.h.shift(); kick();
      }
      var k = hit(e.clientX, e.clientY), c0 = Math.round(st.rot);
      if (k == null) delete cv.dataset.cur; else cv.dataset.cur = k === c0 ? "Launch" : k > c0 ? "Next" : "Previous";
    });
    function up(e) {
      var d = st.drag; if (!d) return; st.drag = null; X.classList.remove("grab");
      if (!d.mv) { var k = hit(e.clientX, e.clientY); if (k != null) { if (k === Math.round(st.rot)) open(k); else go(k) } else go(Math.round(st.rot)); return }
      var h = d.h, a = h[0], b = h[h.length - 1], v = (b[0] - a[0]) / Math.max(16, b[1] - a[1]);
      var w = cv.clientWidth * (cv.clientWidth > cv.clientHeight ? .5 : .8);
      go(Math.round(st.rot - v * 220 / w));
    }
    cv.addEventListener("pointerup", up); cv.addEventListener("pointercancel", up);
    cv.addEventListener("pointerleave", function () { delete cv.dataset.cur });
    var wt = 0;
    X.addEventListener("wheel", function (e) {
      if (!st.on) return; e.preventDefault();
      var d = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY; if (e.deltaMode === 1) d *= 30;
      st.tgt += Math.max(-.6, Math.min(.6, d / 320)); st.tgt = Math.max(st.rot - 2.5, Math.min(st.rot + 2.5, st.tgt));
      clearTimeout(wt); wt = setTimeout(function () { go(Math.round(st.tgt)) }, 140); kick();
    }, { passive: false });
    st.key = function (e) {
      if (!st.on || C.hidden || !X.isConnected || /^(INPUT|TEXTAREA|SELECT)$/.test((e.target || {}).tagName || "")) return;
      if (e.key === "ArrowRight") { step(1); e.preventDefault() } else if (e.key === "ArrowLeft") { step(-1); e.preventDefault() }
      else if (e.key === "Enter" && e.target === document.body) open(Math.round(st.rot));
    };
    document.addEventListener("keydown", st.key);
    q(".bxpv").onclick = function () { step(-1) }; q(".bxnx").onclick = function () { step(1) };
    q(".bxtk").onclick = function (e) { var b = e.target.closest("i"); if (!b) return; var j = [].indexOf.call(this.children, b), c0 = Math.round(st.rot), dd = j - md(c0, N); if (dd > N / 2) dd -= N; if (dd < -N / 2) dd += N; go(c0 + dd) };
    q(".bxsr").onclick = function (e) { var b = e.target.closest("button[data-i]"); if (b) open(+b.dataset.i) };
    q(".bxpw").onclick = function () { power(false) };

    /* Pantalla de encendido */
    var sw = q(".bxsw"), kn = q(".bxkn"), kc = kn.querySelector("canvas"), kg = ctx(kc, { alpha: false, antialias: true }), KU = kg && program(kg, KNOB_FS);
    st.ag = 0; st.kx = 0;
    function kmax() { return sw.clientWidth - kn.offsetWidth - 12 }
    function kset(x, anim) { st.kx = Math.max(0, Math.min(kmax(), x)); kn.classList.toggle("an", !!anim); kn.style.transform = "translate3d(" + st.kx + "px,0,0)"; sw.style.setProperty("--k", (st.kx / Math.max(1, kmax())).toFixed(3)) }
    function kframe(ts) {
      st.kraf = 0; if (!X.isConnected || C.hidden || st.on && !X.classList.contains("eng")) return;
      if (KU) {
        var w = kc.clientWidth, h = kc.clientHeight, d = Math.min(devicePixelRatio || 1, 2);
        if (kc.width !== Math.round(w * d)) { kc.width = Math.round(w * d); kc.height = Math.round(h * d); kg.viewport(0, 0, kc.width, kc.height) }
        st.ag += ((st.kd ? 1 : 0) - st.ag) * .06;
        kg.uniform1f(KU("t"), RM ? 3 : ts / 1000); kg.uniform1f(KU("ag"), st.ag); kg.uniform2f(KU("res"), kc.width, kc.height);
        kg.drawArrays(kg.TRIANGLE_STRIP, 0, 4);
      }
      if (!RM || st.kd) st.kraf = requestAnimationFrame(kframe);
    }
    function kkick() { if (!st.kraf) st.kraf = requestAnimationFrame(kframe) }
    st.kkick = kkick; st.kg = kg;
    if (kg) kc.addEventListener("webglcontextlost", function (e) { e.preventDefault(); if (!st.dead) st.lost = true });
    kn.addEventListener("pointerdown", function (e) { if (st.on) return; kn.setPointerCapture && kn.setPointerCapture(e.pointerId); st.kd = { x: e.clientX - st.kx }; sw.classList.add("hold"); kset(st.kx); kkick() });
    kn.addEventListener("pointermove", function (e) { if (st.kd) kset(e.clientX - st.kd.x) });
    function kup() { if (!st.kd) return; st.kd = null; sw.classList.remove("hold"); if (st.kx > kmax() * .82) power(true); else kset(0, true) }
    kn.addEventListener("pointerup", kup); kn.addEventListener("pointercancel", kup);
    kn.addEventListener("keydown", function (e) { if (/^(Enter| |ArrowRight)$/.test(e.key)) { e.preventDefault(); power(true) } });
    kn.addEventListener("click", function (e) { if (e.detail === 0) power(true) });

    function power(on) {
      if (on) {
        if (st.on && !X.classList.contains("eng")) return;
        kset(kmax(), true); sw.classList.add("lit");
        if (!st.ready) { st.wantOn = true; return }
        st.wantOn = false; st.on = true; ss("bc-engine", "1");
        setTimeout(function () {
          X.classList.remove("eng"); X.classList.add("boot");
          st.intro = 0; st.rot = st.tgt - (RM ? 0 : 2.6); kick();
          setTimeout(function () { X.classList.remove("boot") }, 1400);
        }, RM ? 0 : 520);
      } else {
        st.on = false; ss("bc-engine", "0"); sw.classList.remove("lit"); kset(0); X.classList.add("eng"); kkick();
        setTimeout(function () { try { kn.focus({ preventScroll: true }) } catch (e) {} }, 60);
      }
    }
    st.power = power;
    if (!st.on) X.classList.add("eng");
    labels(st);
    size(); kkick(); kick();
    return st;
  }

  function labels(st) {
    var o = st.o, t = o.t, A = o.apps, X = st.X, q = function (s) { return X.querySelector(s) };
    q(".bxstt").textContent = t("Engine on");
    q(".bxpw").setAttribute("aria-label", t("Turn off")); q(".bxpw").title = t("Turn off");
    q(".bxpv").setAttribute("aria-label", t("Previous")); q(".bxnx").setAttribute("aria-label", t("Next"));
    q(".bxhint").textContent = t("Drag, scroll or use the arrows");
    q(".bxek").textContent = "Bodega Collective — " + t("App engine");
    q(".bxsl").textContent = t("Slide to start");
    q(".bxkn").setAttribute("aria-label", t("Slide to start"));
    q(".bxes span").textContent = t("Loading apps") + " · " + A.length;
    q(".bxsr").innerHTML = A.map(function (a, i) { return '<li><button type="button" data-i="' + i + '">' + esc(t("Launch") + ": " + a.title) + (a.lock ? " (" + esc(a.lock) + ")" : "") + '</button></li>' }).join("");
    var tk = q(".bxtk"); [].forEach.call(tk.children, function (b, i) { b.title = A[i].title });
    if (st.atlas && st.atlasOnce) st.atlas();
  }

  /* Se llama cada vez que se entra a Interactivo (y al cambiar idioma o sesión). */
  function gone(s) { return s.lost || !!(s.g && s.g.isContextLost()) }
  function dispose(s) { s.dead = true; if (s.ro) s.ro.disconnect(); if (s.mo) s.mo.disconnect(); document.removeEventListener("keydown", s.key); cancelAnimationFrame(s.raf); cancelAnimationFrame(s.kraf); free(s.g); free(s.kg) }
  function wake() { if (!S || !S.X.isConnected) return; if (gone(S)) { R.mount(S.C, S.o); return } S.until = performance.now() + 600; S.size(); S.kick() }
  document.addEventListener("visibilitychange", function () { if (!document.hidden) wake() });
  window.addEventListener("pageshow", wake);
  R.mount = function (C, o) {
    if (S && S.C === C && S.X.isConnected && !gone(S) && S.o.apps.length === o.apps.length && S.o.apps.every(function (a, i) { return a.id === o.apps[i].id })) {
      S.o = o; labels(S); S.until = performance.now() + 800; S.size(); S.kick(); if (!S.on) { S.X.classList.add("eng"); S.kkick() }
      return true;
    }
    if (S) { dispose(S); S = null }
    try { S = build(C, o); return true } catch (e) { try { console.warn("BDGA ring", e) } catch (_) {} S = null; return false }
  };
  window.BDGARing = R;
})();
