/* Bodega · Efectos de cromo líquido para toda la página.
   Un solo motor WebGL (un solo contexto) dibuja todos los efectos y copia cada
   resultado a su propio lienzo 2D. Solo trabaja lo que está a la vista.
   Efectos: intro (el logo se forma de metal líquido), transición entre secciones,
   cursor (gota de cromo con imán), títulos (brillo y lente al pasar el cursor),
   pie (BODEGA se derrite bajo el cursor), galería (look de película) y la llave de
   la membresía. Sin WebGL, o con «reducir movimiento», la página queda como antes. */
(function () {
  "use strict";
  var FX = window.BDGAFx = { ok: false };
  var RM = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
  var FINE = window.matchMedia && matchMedia("(hover: hover) and (pointer: fine)").matches;
  var D = document, H = D.documentElement;
  function dpr(m) { return Math.min(window.devicePixelRatio || 1, m || 1.5) }
  function light() { return H.getAttribute("data-theme") !== "dark" }
  function el(tag, cls) { var e = D.createElement(tag); if (cls) e.className = cls; return e }
  function clamp(x, a, b) { return x < a ? a : x > b ? b : x }

  /* ---------- Motor ---------- */
  var cv = el("canvas"), g = null, gen = 0, progs = {}, buf = null, list = [], raf = 0, lastT = 0;
  function quad() { buf = g.createBuffer(); g.bindBuffer(g.ARRAY_BUFFER, buf); g.bufferData(g.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), g.STATIC_DRAW) }
  function boot() {
    if (RM) return false;
    try { g = cv.getContext("webgl", { alpha: true, premultipliedAlpha: false, antialias: false, preserveDrawingBuffer: false, powerPreference: "low-power" }) } catch (e) { g = null }
    if (!g) return false;
    cv.addEventListener("webglcontextlost", function (e) { e.preventDefault(); FX.lost = true; each("lost") }, false);
    cv.addEventListener("webglcontextrestored", function () { FX.lost = false; progs = {}; gen++; quad(); each("restored"); kick() }, false);
    quad(); return true;
  }
  FX.ok = boot();

  var VS = "attribute vec2 p;varying vec2 v;void main(){v=p*.5+.5;gl_Position=vec4(p,0.,1.);}";
  var LIB = [
    "precision highp float;varying vec2 v;uniform vec2 res;uniform float tm,lt;",
    "float h21(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}",
    "float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1.,0.)),f.x),mix(h21(i+vec2(0.,1.)),h21(i+1.),f.x),f.y);}",
    "float fbm(vec2 p){float s=0.,a=.5;for(int i=0;i<4;i++){s+=a*vn(p);p=p*2.03+7.1;a*=.5;}return s;}",
    // estudio de cromo neutro: cielo claro, horizonte oscuro, suelo medio y dos ventanas de luz
    "vec3 env(vec3 r){float y=r.y*.9+.22+.05*sin(r.x*5.+tm*.35);",
    " float sky=smoothstep(-.05,.75,y);float c=mix(.08,.97,sky);",
    " c=mix(c,.26+.12*sin(r.x*3.+1.),smoothstep(0.,-.55,y));",
    " c*=1.-.82*exp(-y*y*80.);",
    " c+=.85*exp(-pow((r.x-.42+.12*sin(tm*.23))*6.,2.))*smoothstep(-.1,.45,y);",
    " c+=.3*exp(-pow((r.x+.55)*9.,2.))*sky;",
    " c=mix(c,c*.62+.03,lt);return vec3(c)*vec3(1.,.992,.978);}",
    "vec3 chrome(vec3 n){return env(reflect(vec3(0.,0.,-1.),normalize(n)));}",
    ""
  ].join("\n");

  function prog(name, body) {
    var P = progs[name]; if (P) return P;
    function sh(t, s) { var o = g.createShader(t); g.shaderSource(o, s); g.compileShader(o); if (!g.getShaderParameter(o, g.COMPILE_STATUS)) throw new Error(name + ": " + g.getShaderInfoLog(o)); return o }
    var p = g.createProgram(); g.attachShader(p, sh(g.VERTEX_SHADER, VS)); g.attachShader(p, sh(g.FRAGMENT_SHADER, LIB + body)); g.linkProgram(p);
    if (!g.getProgramParameter(p, g.LINK_STATUS)) throw new Error(g.getProgramInfoLog(p));
    var L = {};
    P = progs[name] = { p: p, a: g.getAttribLocation(p, "p"), u: function (n) { return n in L ? L[n] : (L[n] = g.getUniformLocation(p, n)) } };
    return P;
  }
  /* Una textura vive en un objeto {src}; si el contexto se pierde, se vuelve a subir sola. */
  function tex(h) {
    if (!h.t || h.gen !== gen) { h.t = g.createTexture(); h.gen = gen; h.up = 1 }
    g.bindTexture(g.TEXTURE_2D, h.t);
    if (h.up && h.src) {
      g.pixelStorei(g.UNPACK_FLIP_Y_WEBGL, true);
      try { g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, g.RGBA, g.UNSIGNED_BYTE, h.src) } catch (e) { h.bad = 1 }
      g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE);
      g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, g.LINEAR); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MAG_FILTER, g.LINEAR);
      h.up = 0;
    }
    return h.t;
  }
  function bind(P, unit, name, h) { g.activeTexture(g.TEXTURE0 + unit); tex(h); g.uniform1i(P.u(name), unit) }
  /* Dibuja con el programa P en un área w×h y la copia al lienzo 2D c2. */
  function draw(c2, w, h, P, set) {
    if (!g || FX.lost || !w || !h) return false;
    if (cv.width < w) cv.width = w; if (cv.height < h) cv.height = h;
    g.viewport(0, 0, w, h); g.useProgram(P.p);
    g.bindBuffer(g.ARRAY_BUFFER, buf); g.enableVertexAttribArray(P.a); g.vertexAttribPointer(P.a, 2, g.FLOAT, false, 0, 0);
    g.uniform2f(P.u("res"), w, h); g.uniform1f(P.u("tm"), performance.now() / 1000 % 1000); g.uniform1f(P.u("lt"), light() ? 1 : 0);
    if (set) set(P.u);
    g.drawArrays(g.TRIANGLE_STRIP, 0, 4);
    c2.globalCompositeOperation = "copy"; c2.drawImage(cv, 0, cv.height - h, w, h, 0, 0, w, h); c2.globalCompositeOperation = "source-over";
    return true;
  }
  function each(k) { list.forEach(function (f) { try { if (f[k]) f[k]() } catch (e) {} }) }
  function loop(ts) {
    raf = 0; var dt = lastT ? Math.min(.05, (ts - lastT) / 1000) : 1 / 60; lastT = ts; var more = false;
    if (!FX.lost) list.forEach(function (f) {
      if (!f.on) return;
      try { if (f.frame(ts, dt)) more = true } catch (e) { f.on = false; try { f.fail && f.fail(e) } catch (x) {} if (window.console) console.warn("fx", e) }
    });
    if (more && !D.hidden) raf = requestAnimationFrame(loop); else lastT = 0;
  }
  function kick() { if (!raf && FX.ok) raf = requestAnimationFrame(loop) }
  function add(f) { list.push(f); return f }
  FX.kick = kick;
  D.addEventListener("visibilitychange", function () { if (!D.hidden) kick() });
  new MutationObserver(function () { each("theme"); kick() }).observe(H, { attributes: true, attributeFilter: ["data-theme"] });

  /* Texto o imagen → lienzo con la forma (alfa nítido) y su versión difuminada (para el relieve). */
  function blurOf(src, w, h, r) { var c = el("canvas"); c.width = w; c.height = h; var x = c.getContext("2d"); x.filter = "blur(" + r + "px)"; x.drawImage(src, 0, 0); return c }
  function bgc() { var s = getComputedStyle(D.body).backgroundColor; if (/rgba\(0, 0, 0, 0\)|transparent/.test(s)) s = getComputedStyle(H).backgroundColor; if (/rgba\(0, 0, 0, 0\)|transparent/.test(s)) return light() ? [.949, .949, .953] : [.051, .055, .063]; return rgb(s) }
  function rgb(s) { var m = String(s).match(/[\d.]+/g) || [0, 0, 0]; return [m[0] / 255, m[1] / 255, m[2] / 255] }
  function visible(e, cb) { if (!("IntersectionObserver" in window)) { cb(true); return } var o = new IntersectionObserver(function (es) { cb(es[es.length - 1].isIntersecting) }, { rootMargin: "80px" }); o.observe(e); return o }

  /* =====================================================================
     1) Intro: el logo BODEGA se forma de gotas de metal líquido mientras carga
     ===================================================================== */
  var INTRO_FS = [
    "uniform sampler2D A,B;uniform float p,asp;",
    "float field(vec2 q){",
    " float w=smoothstep(.12,.88,p);",
    " vec2 s=vec2((q.x-.5)*asp,q.y-.5);float b=0.;",
    " for(int i=0;i<7;i++){float fi=float(i);",
    "  float an=fi*.8976+tm*(.55+.07*fi)*(1.-w*.85);",
    "  float R=mix(.32+.05*sin(tm*.7+fi),.0,w);",
    "  vec2 c=vec2(cos(an)*R*1.6,sin(an)*R*.75)+vec2((fi/6.-.5)*asp*.72*w,0.);",
    "  float r=mix(.085+.02*sin(fi*2.3),.05,w);vec2 d=s-c;b+=r*r/(dot(d,d)+.0004);}",
    " float l=max(texture2D(B,q).a*1.9,texture2D(A,q).a*.95);",
    " return b*(1.-w)+l*w+b*w*(1.-w)*.5;}",
    "void main(){vec2 q=v;float w=smoothstep(.12,.88,p);",
    " q+=(vec2(fbm(q*5.+tm*.6),fbm(q*5.-tm*.5))-.5)*.035*(1.-w*.8);",
    " float f=field(q);vec2 e=vec2(1.5/res.x,1.5/res.y);",
    " float fx=field(q+vec2(e.x,0.))-field(q-vec2(e.x,0.)),fy=field(q+vec2(0.,e.y))-field(q-vec2(0.,e.y));",
    " float a=smoothstep(.46,.54,f);",
    " float sh=texture2D(A,v).a;a=mix(a,max(a*.0,sh),smoothstep(.9,1.,p));",
    " float hh=clamp((f-.5)*2.2,0.,1.);",
    " vec3 n=normalize(vec3(-fx*6.,-fy*6.,.25+hh));",
    " vec3 c=chrome(n);c+=pow(max(0.,1.-abs(f-.5)*7.),3.)*.25;",
    " gl_FragColor=vec4(c,a);}"
  ].join("\n");
  (function () {
    var I = D.getElementById("intro"), L = D.getElementById("iload"); if (!FX.ok || !I || !L) return;
    var mark = D.querySelector(".fmark"), c = el("canvas", "fxil"), x = c.getContext("2d"), TA = {}, TB = {}, W = 0, Hh = 0, ready = false;
    c.setAttribute("aria-hidden", "true"); L.insertBefore(c, L.firstChild);
    function build() {
      var r = c.getBoundingClientRect(); if (!r.width) return false;
      var k = dpr(1.5); W = Math.round(r.width * k); Hh = Math.round(r.height * k); c.width = W; c.height = Hh;
      var a = el("canvas"); a.width = W; a.height = Hh; var ax = a.getContext("2d");
      var iw = W * .78, ih = iw * mark.naturalHeight / mark.naturalWidth; ax.drawImage(mark, (W - iw) / 2, (Hh - ih) / 2, iw, ih);
      TA.src = a; TA.up = 1; TB.src = blurOf(a, W, Hh, 4 * k); TB.up = 1; ready = true; return true;
    }
    var fx = add({ on: false,
      frame: function () {
        if (I.style.display === "none" || I.classList.contains("out")) { fx.on = false; return false }
        if (!ready && !build()) return true;
        var p = parseFloat(I.style.getPropertyValue("--p")) / 100 || 0;
        var P = prog("intro", INTRO_FS);
        draw(x, W, Hh, P, function (u) { g.uniform1f(u("p"), p); g.uniform1f(u("asp"), W / Hh); bind(P, 0, "A", TA); bind(P, 1, "B", TB) });
        return !I.classList.contains("on") || p < 1;
      },
      fail: function () { I.classList.remove("fxi") },
      restored: function () { ready = false }
    });
    function start() { if (!mark || !mark.naturalWidth) { if (mark) mark.addEventListener("load", start, { once: true }); return } I.classList.add("fxi"); ready = false; fx.on = true; kick() }
    window.addEventListener("bcreset", start);
    if (I.style.display !== "none") start();
  })();

  /* =====================================================================
     2) Transición entre secciones: una lámina de cromo líquido cae y se retira
     ===================================================================== */
  var WIPE_FS = [
    "uniform float k,dir;uniform vec3 bg;",
    "float fld(vec2 uv){vec2 p=vec2(uv.x*res.x/res.y,uv.y);float y=dir>0.?uv.y:1.-uv.y;return fbm(p*2.2+vec2(0.,tm*.7))*.6+fbm(p*6.5-tm*.5)*.16+y*.62;}",
    "void main(){float f=fld(v);float d=f-mix(1.42,-.2,k);",
    " vec2 e=vec2(2.5/res.y,0.);float gx=fld(v+e.xy)-fld(v-e.xy),gy=fld(v+e.yx)-fld(v-e.yx);",
    " float m=smoothstep(-.003,.003,d);float rim=exp(-abs(d)*58.);",
    " vec3 c=chrome(normalize(vec3(-gx*60.,-gy*60.,1.)));",
    " gl_FragColor=vec4(mix(bg,c,clamp(rim*1.5,0.,1.)),max(m,rim*.95));}"
  ].join("\n");
  (function () {
    if (!FX.ok) return;
    var c = el("canvas", "fxwipe"), x = c.getContext("2d"), st = { ph: 0, k: 0, cb: null, t0: 0 }, W = 0, Hh = 0;
    c.setAttribute("aria-hidden", "true"); D.body.appendChild(c);
    function size() { var k = .5 * dpr(2); W = Math.round(innerWidth * k); Hh = Math.round(innerHeight * k); c.width = W; c.height = Hh }
    var fx = add({ on: false,
      frame: function (ts) {
        var e = (ts - st.t0) / 1000;
        if (st.ph === 1) { st.k = clamp(e / .36, 0, 1); if (st.k >= 1) { st.ph = 2; st.t0 = ts; var cb = st.cb; st.cb = null; try { cb && cb() } catch (x) {} } }
        else if (st.ph === 2) { st.k = 1 - clamp((e - .06) / .62, 0, 1); if (st.k <= 0) { st.ph = 0; c.classList.remove("on"); fx.on = false; return false } }
        var bg = bgc(), P = prog("wipe", WIPE_FS), kk = st.ph === 1 ? 1 - Math.pow(1 - st.k, 2) : st.k * st.k * (3 - 2 * st.k);
        draw(x, W, Hh, P, function (u) { g.uniform1f(u("k"), kk); g.uniform1f(u("dir"), st.ph === 1 ? 1 : -1); g.uniform3f(u("bg"), bg[0], bg[1], bg[2]) });
        return true;
      },
      fail: function (e) { c.classList.remove("on"); var cb = st.cb; st.cb = null; st.ph = 0; if (cb) cb() },
      lost: function () { if (st.cb) { var cb = st.cb; st.cb = null; cb() } st.ph = 0; c.classList.remove("on") }
    });
    FX.wipe = function (cb) {
      if (FX.lost || D.hidden) { cb(); return }
      if (st.ph === 1) { var o = st.cb; st.cb = function () { o && o(); cb() }; return }
      if (st.ph === 2) { cb(); return }
      size(); st.ph = 1; st.k = 0; st.cb = cb; st.t0 = performance.now(); c.classList.add("on"); fx.on = true; kick();
    };
  })();

  /* =====================================================================
     3) Cursor: una gota de cromo que sigue al mouse y se pega a los botones
     ===================================================================== */
  var CUR_FS = [
    "uniform vec2 vel;uniform float hov,dn,S,R;",
    "float smin(float a,float b,float k){float h=clamp(.5+.5*(b-a)/k,0.,1.);return mix(b,a,h)-k*h*(1.-h);}",
    "float sdf(vec2 p){vec2 tv=-vel;float r0=mix(7.,6.,dn);",
    " float b=smin(smin(length(p)-r0,length(p-tv*.5)-r0*.72,7.),length(p-tv)-r0*.45,6.);",
    " float ring=abs(length(p)-R)-mix(1.6,2.4,dn);return mix(b,ring,hov);}",
    "void main(){vec2 p=(v-.5)*S;float s=sdf(p);vec2 e=vec2(.6,0.);",
    " vec2 gr=vec2(sdf(p+e.xy)-sdf(p-e.xy),sdf(p+e.yx)-sdf(p-e.yx))/1.2;",
    " float rr=mix(7.,2.,hov);float hh=sqrt(clamp(-s/rr,0.,1.));",
    " vec3 n=normalize(vec3(gr*(1.-hh)*1.6,hh+.05));vec3 c=chrome(n);",
    " float px=S/res.x;float a=1.-smoothstep(-px*.8,px*.8,s);",
    " gl_FragColor=vec4(c,a*(1.-lt*.05));}"
  ].join("\n");
  (function () {
    if (!FX.ok || !FINE) return;
    var S = 120, c = el("canvas", "fxcur"), x = c.getContext("2d"), k = dpr(1.5), W = Math.round(S * k);
    c.width = W; c.height = W; c.setAttribute("aria-hidden", "true"); D.body.appendChild(c);
    var st = { x: -200, y: -200, px: -200, py: -200, vx: 0, vy: 0, hov: 0, dn: 0, R: 22, on: false, el: null, mx: 0, my: 0, rel: [] };
    var SEL = "a,button,[role=button],summary,label[for],select,.tile,.rcard,.ab-row,.agk,.bxtk i";
    function magnetOk(e) { if (!e || e.closest(".bx,.fxwipe,#intro,.lb")) return false; var r = e.getBoundingClientRect(); return r.width <= 340 && r.height <= 130 }
    D.addEventListener("pointermove", function (e) {
      if (e.pointerType && e.pointerType !== "mouse") return;
      st.px = e.clientX; st.py = e.clientY;
      if (!st.on) { st.on = true; st.x = st.px; st.y = st.py; H.classList.add("fxnc") }
      var t = e.target && e.target.closest ? e.target.closest(SEL) : null;
      if (t && (t.disabled || t.closest("input,textarea,[contenteditable]"))) t = null;
      if (t !== st.el) { if (st.el) st.rel.push({ e: st.el, x: st.mx, y: st.my }); st.el = t; st.mx = st.my = 0 }
      fx.on = true; kick();
    }, { passive: true });
    D.addEventListener("pointerout", function (e) { if (!e.relatedTarget) { st.on = false; fx.on = true; kick() } });
    D.addEventListener("pointerdown", function () { st.down = 1; kick() }); D.addEventListener("pointerup", function () { st.down = 0; kick() });
    window.addEventListener("blur", function () { st.on = false; kick() });
    var fx = add({ on: false,
      frame: function (ts, dt) {
        var tgtx = st.px, tgty = st.py, m = st.el && magnetOk(st.el), r = m ? st.el.getBoundingClientRect() : null;
        if (m) { var cx = r.left + r.width / 2, cy = r.top + r.height / 2; tgtx = st.px + (cx - st.px) * .35; tgty = st.py + (cy - st.py) * .35;
          var mx = (st.px - cx) * .16, my = (st.py - cy) * .22, a = 1 - Math.exp(-dt * 14); st.mx += (mx - st.mx) * a; st.my += (my - st.my) * a;
          st.el.style.translate = st.mx.toFixed(2) + "px " + st.my.toFixed(2) + "px" }
        st.rel = st.rel.filter(function (o) { var a = 1 - Math.exp(-dt * 12); o.x -= o.x * a; o.y -= o.y * a; if (Math.abs(o.x) + Math.abs(o.y) < .1) { o.e.style.translate = ""; return false } o.e.style.translate = o.x.toFixed(2) + "px " + o.y.toFixed(2) + "px"; return true });
        var a2 = 1 - Math.exp(-dt * 20), ox = st.x, oy = st.y; st.x += (tgtx - st.x) * a2; st.y += (tgty - st.y) * a2;
        st.vx += ((st.x - ox) / Math.max(dt, .001) * .045 - st.vx) * .3; st.vy += ((st.y - oy) / Math.max(dt, .001) * .045 - st.vy) * .3;
        var vl = Math.hypot(st.vx, st.vy); if (vl > 26) { st.vx *= 26 / vl; st.vy *= 26 / vl }
        var hv = st.el ? 1 : 0, hide = !st.on || D.body.classList.contains("hascur") || D.body.classList.contains("lock") && !D.querySelector(".lb:not([hidden])");
        st.hov += (hv - st.hov) * (1 - Math.exp(-dt * 12)); st.dn += ((st.down ? 1 : 0) - st.dn) * (1 - Math.exp(-dt * 18));
        st.R += ((m ? Math.min(28, Math.max(18, Math.min(r.width, r.height) * .45)) : 22) - st.R) * (1 - Math.exp(-dt * 10));
        c.style.opacity = hide ? 0 : 1; H.classList.toggle("fxnc", !hide || D.body.classList.contains("hascur"));
        c.style.transform = "translate3d(" + (st.x - S / 2).toFixed(1) + "px," + (st.y - S / 2).toFixed(1) + "px,0)";
        var P = prog("cur", CUR_FS);
        draw(x, W, W, P, function (u) { g.uniform2f(u("vel"), st.vx, -st.vy); g.uniform1f(u("hov"), st.hov); g.uniform1f(u("dn"), st.dn); g.uniform1f(u("S"), S); g.uniform1f(u("R"), st.R) });
        var moving = Math.abs(tgtx - st.x) + Math.abs(tgty - st.y) > .2 || vl > .05 || Math.abs(hv - st.hov) > .01 || st.rel.length || (m && Math.abs(mx - st.mx) + Math.abs(my - st.my) > .05) || Math.abs(st.dn - (st.down ? 1 : 0)) > .01 || Math.abs(st.R - (m ? Math.min(28, Math.max(18, Math.min(r.width, r.height) * .45)) : 22)) > .1;
        if (!moving) fx.on = false;
        return moving;
      },
      fail: function () { c.remove(); H.classList.remove("fxnc") },
      lost: function () { H.classList.remove("fxnc"); c.style.opacity = 0 }
    });
  })();

  /* =====================================================================
     4) Títulos: brillo que los recorre; al pasar el cursor, una lente de cromo
     ===================================================================== */
  var TITLE_FS = [
    "uniform sampler2D A,B;uniform vec2 m;uniform float k;uniform vec3 ink;",
    "void main(){vec2 uv=v;float as=res.x/res.y;vec2 d=uv-m;d.x*=as;float r=length(d);",
    " float fall=exp(-r*r*7.)*k;vec2 off=-d*fall*.16;off.x/=as;",
    " off.y+=sin(uv.x*as*9.-tm*4.)*.012*k*exp(-r*2.5);",
    " vec2 q=uv+off;float a=texture2D(A,q).a;",
    " vec2 e=vec2(1.5/res.x,1.5/res.y);",
    " float gx=texture2D(B,q+vec2(e.x,0.)).a-texture2D(B,q-vec2(e.x,0.)).a,gy=texture2D(B,q+vec2(0.,e.y)).a-texture2D(B,q-vec2(0.,e.y)).a;",
    " vec3 n=normalize(vec3(-gx*9.,-gy*9.,1.)+vec3(-d*fall*2.,0.));",
    " vec3 c=chrome(n);c+=exp(-r*r*40.)*.25*k;",
    " gl_FragColor=vec4(mix(ink,c,clamp(k*1.15,0.,1.)),a);}"
  ].join("\n");
  var TSEL = ".rhl p,.dhead h1,.dhead h2,.ab-rt,.agp-h,.e2h,.mvdear,.mvh1 .mva,.mvih";
  var TEX = "header,footer,#intro,.bx,.agk,.lb,.fxwipe";
  function scanTitles() {
    if (RM) return;
    D.querySelectorAll(TSEL).forEach(function (e) {
      if (e.classList.contains("fxt") || e.closest(TEX)) return;
      var cs = getComputedStyle(e); if (parseFloat(cs.fontSize) < 26) return;
      e.classList.add("fxt");
      // el brillo solo donde el título no trae ya su propio cromo o animación
      if ((cs.webkitBackgroundClip || cs.backgroundClip) !== "text" && cs.backgroundClip !== "text" && cs.animationName === "none") e.classList.add("fxsh");
    });
  }
  (function () {
    if (!FX.ok || !FINE) return;
    var T = null;
    function lines(e) { var r = D.createRange(); r.selectNodeContents(e); var rs = [].slice.call(r.getClientRects()).filter(function (x) { return x.width > 1 }), tops = {}; rs.forEach(function (x) { tops[Math.round(x.top / 6)] = 1 }); return { n: Object.keys(tops).length, b: r.getBoundingClientRect() } }
    function startT(e) {
      var L = lines(e); if (L.n !== 1 || !L.b.width) return null;
      var cs = getComputedStyle(e), er = e.getBoundingClientRect(), pad = Math.round(parseFloat(cs.fontSize) * .5), k = dpr(1.5);
      var cw = L.b.width + pad * 2, ch = L.b.height + pad * 2, W = Math.round(cw * k), Hh = Math.round(ch * k);
      var a = el("canvas"); a.width = W; a.height = Hh; var ax = a.getContext("2d"); ax.scale(k, k); ax.fillStyle = "#fff";
      var ox = L.b.left - pad, oy = L.b.top - pad, w = D.createTreeWalker(e, NodeFilter.SHOW_TEXT), n;
      while ((n = w.nextNode())) {
        if (!n.nodeValue.trim()) continue; var ps = getComputedStyle(n.parentNode), rr = D.createRange(); rr.selectNodeContents(n); var b = rr.getBoundingClientRect(); if (!b.width) continue;
        ax.font = ps.fontStyle + " " + ps.fontWeight + " " + ps.fontSize + " " + ps.fontFamily;
        try { ax.letterSpacing = ps.letterSpacing === "normal" ? "0px" : ps.letterSpacing } catch (x) {}
        var s = n.nodeValue.replace(/\s+/g, " "); if (ps.textTransform === "uppercase") s = s.toUpperCase();
        var mt = ax.measureText(s); ax.textBaseline = "alphabetic";
        var lead = /^\s/.test(s) ? ax.measureText(" ").width : 0;
        ax.fillText(s.replace(/^\s/, ""), b.left - ox + lead, b.top - oy + (mt.fontBoundingBoxAscent || parseFloat(ps.fontSize) * .8));
      }
      var c = el("canvas", "fxtc"); c.width = W; c.height = Hh; c.setAttribute("aria-hidden", "true");
      if (cs.position === "static") { e.style.position = "relative"; e.dataset.fxpos = "1" }
      c.style.left = (ox - er.left - e.clientLeft) + "px"; c.style.top = (oy - er.top - e.clientTop) + "px"; c.style.width = cw + "px"; c.style.height = ch + "px";
      e.appendChild(c);
      return { e: e, c: c, x: c.getContext("2d"), W: W, Hh: Hh, A: { src: a, up: 1 }, B: { src: blurOf(a, W, Hh, Math.max(2, parseFloat(cs.fontSize) * .06 * k)), up: 1 }, ink: rgb(cs.color), k: 0, h: true, mx: .5, my: .5, sm: .5, sn: .5 };
    }
    function end(t) { if (!t) return; t.c.remove(); t.e.classList.remove("fxtx"); if (t.e.dataset.fxpos) { t.e.style.position = ""; delete t.e.dataset.fxpos } }
    D.addEventListener("pointerover", function (ev) {
      var e = ev.target && ev.target.closest ? ev.target.closest(".fxt") : null;
      if (!e || (T && T.e === e)) { if (T && T.e === e) T.h = true; return }
      end(T); T = null; try { T = startT(e) } catch (x) { T = null } if (T) { fx.on = true; kick() }
    }, { passive: true });
    D.addEventListener("pointermove", function (ev) { if (!T) return; var r = T.c.getBoundingClientRect(); T.mx = (ev.clientX - r.left) / r.width; T.my = 1 - (ev.clientY - r.top) / r.height; var inn = ev.target && ev.target.closest && ev.target.closest(".fxt") === T.e; T.h = inn }, { passive: true });
    window.addEventListener("bcroute", function () { end(T); T = null });
    var fx = add({ on: false,
      frame: function (ts, dt) {
        if (!T) return false;
        if (!T.e.isConnected) { end(T); T = null; return false }
        T.k += ((T.h ? 1 : 0) - T.k) * (1 - Math.exp(-dt * (T.h ? 7 : 5)));
        var a = 1 - Math.exp(-dt * 10); T.sm += (T.mx - T.sm) * a; T.sn += (T.my - T.sn) * a;
        if (!T.h && T.k < .01) { end(T); T = null; return false }
        var P = prog("title", TITLE_FS), t = T;
        draw(t.x, t.W, t.Hh, P, function (u) { g.uniform2f(u("m"), t.sm, t.sn); g.uniform1f(u("k"), t.k); g.uniform3f(u("ink"), t.ink[0], t.ink[1], t.ink[2]); bind(P, 0, "A", t.A); bind(P, 1, "B", t.B) });
        if (!t.e.classList.contains("fxtx")) t.e.classList.add("fxtx");
        return true;
      },
      fail: function () { end(T); T = null },
      lost: function () { end(T); T = null }
    });
  })();

  /* =====================================================================
     5) Pie: BODEGA en cromo líquido que se derrite bajo el cursor
     ===================================================================== */
  var FOOT_FS = [
    "uniform sampler2D A,B,M;uniform float sw;",
    "void main(){vec2 uv=v;float ml=texture2D(M,uv).r;",
    " vec2 q=uv+vec2(sin(uv.y*14.+tm*2.)*.003*ml,ml*.05);",
    " float sa=texture2D(A,q).a,ba=texture2D(B,q).a;",
    " float a=mix(sa,smoothstep(.16,.42,ba),clamp(ml*1.5,0.,1.));",
    " vec2 e=vec2(2./res.x,2./res.y);",
    " float gx=texture2D(B,q+vec2(e.x,0.)).a-texture2D(B,q-vec2(e.x,0.)).a,gy=texture2D(B,q+vec2(0.,e.y)).a-texture2D(B,q-vec2(0.,e.y)).a;",
    " vec3 n=normalize(vec3(-gx*(5.+ml*10.),-gy*(5.+ml*10.),1.));vec3 c=chrome(n);",
    " float band=exp(-pow((uv.x-sw)*4.5-(uv.y-.5)*1.2,2.));c+=band*.45*(1.-lt*.5);",
    " c+=ml*.08;gl_FragColor=vec4(c,a);}"
  ].join("\n");
  (function () {
    var wm = D.querySelector(".ft-wm"), sp = wm && wm.querySelector("span"); if (!FX.ok || !sp) return;
    var c = el("canvas", "fxwm"), x = c.getContext("2d"), TA = {}, TB = {}, TM = {}, M = el("canvas"), mx = M.getContext("2d"), W = 0, Hh = 0, ready = false, vis = false, sw = -1, swT = 0, heat = 0, lastP = null;
    M.width = 192; M.height = 64; c.setAttribute("aria-hidden", "true"); wm.appendChild(c);
    function build() {
      var r = wm.getBoundingClientRect(); if (!r.width) return false; var k = dpr(1.25);
      W = Math.round(r.width * k); Hh = Math.round(r.height * k); c.width = W; c.height = Hh;
      var a = el("canvas"); a.width = W; a.height = Hh; var ax = a.getContext("2d"), ps = getComputedStyle(sp), rr = D.createRange(); rr.selectNodeContents(sp); var b = rr.getBoundingClientRect();
      ax.scale(k, k); ax.fillStyle = "#fff"; ax.font = ps.fontStyle + " " + ps.fontWeight + " " + ps.fontSize + " " + ps.fontFamily;
      try { ax.letterSpacing = ps.letterSpacing } catch (e) {}
      var s = sp.textContent.toUpperCase(), mt = ax.measureText(s);
      ax.fillText(s, b.left - r.left, b.top - r.top + (mt.fontBoundingBoxAscent || parseFloat(ps.fontSize) * .8));
      TA.src = a; TA.up = 1; TB.src = blurOf(a, W, Hh, 10 * k); TB.up = 1; TM.src = M; TM.up = 1; ready = true; wm.classList.add("fxon"); return true;
    }
    function paint(px, py) {
      var r = wm.getBoundingClientRect(); var u = (px - r.left) / r.width, w = (py - r.top) / r.height; if (u < 0 || u > 1 || w < -.1 || w > 1.1) return;
      var X = u * M.width, Y = w * M.height, from = lastP || [X, Y], steps = Math.max(1, Math.ceil(Math.hypot(X - from[0], Y - from[1]) / 4));
      for (var i = 1; i <= steps; i++) { var ix = from[0] + (X - from[0]) * i / steps, iy = from[1] + (Y - from[1]) * i / steps, gr = mx.createRadialGradient(ix, iy, 0, ix, iy, 13); gr.addColorStop(0, "rgba(255,255,255,.3)"); gr.addColorStop(1, "rgba(255,255,255,0)"); mx.fillStyle = gr; mx.fillRect(ix - 13, iy - 13, 26, 26) }
      lastP = [X, Y]; heat = 1; fx.on = true; kick();
    }
    D.querySelector("footer.ft").addEventListener("pointermove", function (e) { if (vis) paint(e.clientX, e.clientY) }, { passive: true });
    D.querySelector("footer.ft").addEventListener("pointerleave", function () { lastP = null });
    function sweep() { if (vis && !RM) { sw = -.3; swT = performance.now(); fx.on = true; kick() } }
    setInterval(sweep, 7000);
    visible(wm, function (v) { vis = v; if (v) { fx.on = true; kick() } });
    window.addEventListener("resize", function () { ready = false; if (vis) { fx.on = true; kick() } });
    var fx = add({ on: false,
      frame: function (ts, dt) {
        if (!vis) return false; if (!ready && !build()) return false;
        // las gotas bajan y el metal se vuelve a solidificar
        mx.globalCompositeOperation = "lighten"; mx.globalAlpha = .92; mx.drawImage(M, 0, .9); mx.globalAlpha = 1;
        mx.globalCompositeOperation = "destination-out"; mx.fillStyle = "rgba(0,0,0," + (.05 + dt * .9).toFixed(3) + ")"; mx.fillRect(0, 0, M.width, M.height); mx.globalCompositeOperation = "source-over";
        heat = Math.max(0, heat - dt * .4); if (!heat) mx.clearRect(0, 0, M.width, M.height); TM.up = 1;
        if (sw >= -.3 && sw < 1.6) sw = -.3 + (ts - swT) / 1000 * .75; var swing = sw > -.3 && sw < 1.6;
        var P = prog("foot", FOOT_FS);
        draw(x, W, Hh, P, function (u) { g.uniform1f(u("sw"), sw); bind(P, 0, "A", TA); bind(P, 1, "B", TB); bind(P, 2, "M", TM) });
        return heat > 0 || swing;
      },
      fail: function () { wm.classList.remove("fxon"); c.remove() },
      theme: function () { if (vis) fx.on = true },
      restored: function () { ready = false }
    });
  })();

  /* =====================================================================
     6) Galería: look de película (halo, grano, vaivén del cuadro y luz) al pasar
        el cursor y en el visor; las fotos se inclinan con la velocidad del scroll
     ===================================================================== */
  var FILM_FS = [
    "uniform sampler2D T;uniform vec2 m,sc,of;uniform float k,lp,hv;",
    "vec3 tx(vec2 q){return texture2D(T,clamp(q*sc+of,.001,.999)).rgb;}",
    "void main(){vec2 uv=v;float as=res.x/res.y;vec2 d=uv-m;d.x*=as;float r=length(d);",
    " vec2 q=uv;q=m+(q-m)*(1.-.1*hv*k*exp(-r*r*9.));",
    " q+=vec2(sin(tm*7.3)*.0012,cos(tm*5.1)*.0016+sin(tm*13.)*.0006)*k;",
    " vec2 cd=(uv-.5)*.006*k*(.4+length(uv-.5)*2.);",
    " vec3 c=vec3(tx(q+cd).r,tx(q).g,tx(q-cd).b);",
    " vec3 hb=vec3(0.);for(int i=0;i<8;i++){float a=float(i)*.785;vec2 o=vec2(cos(a),sin(a))*.012;hb+=max(tx(q+o)-.62,0.);}",
    " c+=hb/8.*vec3(1.,.32,.12)*2.4*k;",
    " float leak=smoothstep(.55,1.,sin(uv.x*2.2+uv.y*.8+tm*.45+lp)*.5+.5)*smoothstep(.35,0.,min(uv.y,1.-uv.y)+min(uv.x,1.-uv.x)*.6);",
    " c=1.-(1.-c)*(1.-vec3(1.,.42,.18)*leak*.38*k);",
    " float gr=h21(uv*res+fract(tm*24.)*91.)-.5;c+=gr*.075*k;",
    " c*=1.-.22*k*pow(length((uv-.5)*vec2(1.,1.2)),2.2);",
    " gl_FragColor=vec4(c,1.);}"
  ].join("\n");
  function isFilm(i) { var s = i.getAttribute("src") || ""; return /(^|\/)img\/r\d-\d+\.jpg$/.test(s) && !!i.closest("#collections,#gallery") }
  (function () {
    if (!FX.ok) return;
    var A = null, lbI = D.getElementById("lbi"), lb = D.getElementById("lb");
    function fit(img, W, Hh, contain) {
      var nw = img.naturalWidth, nh = img.naturalHeight, ba = W / Hh, ia = nw / nh, sx = 1, sy = 1;
      if (contain) return [1, 1, 0, 0];
      if (ia > ba) sx = ba / ia; else sy = ia / ba;
      return [sx, sy, (1 - sx) / 2, (1 - sy) / 2];
    }
    function start(img, isLb) {
      if (!img.complete || !img.naturalWidth) return null;
      var p = img.parentNode, cs = getComputedStyle(p); if (cs.position === "static") { p.style.position = "relative"; p.dataset.fxpos = "1" }
      var c = el("canvas", "fxfc"), k = dpr(1.25), w = img.offsetWidth, h = img.offsetHeight, W = Math.round(Math.min(w * k, 1600)), Hh = Math.round(W * h / w);
      c.width = W; c.height = Hh; c.setAttribute("aria-hidden", "true");
      c.style.left = img.offsetLeft + "px"; c.style.top = img.offsetTop + "px"; c.style.width = w + "px"; c.style.height = h + "px";
      c.style.borderRadius = getComputedStyle(img).borderRadius; p.insertBefore(c, img.nextSibling);
      var f = fit(img, w, h, isLb);
      return { img: img, c: c, x: c.getContext("2d"), W: W, Hh: Hh, T: { src: img, up: 1 }, f: f, k: 0, h: true, lb: isLb, mx: .5, my: .5, lp: Math.random() * 6, hv: isLb ? 0 : 1, src: img.currentSrc || img.src };
    }
    function end(a) { if (!a) return; a.c.remove(); var p = a.img.parentNode; if (p && p.dataset.fxpos) { p.style.position = ""; delete p.dataset.fxpos } }
    D.addEventListener("pointerover", function (e) {
      var w = e.target && e.target.closest ? e.target.closest(".rimg,.gph") : null, i = w && w.querySelector("img");
      if (!i || !isFilm(i) || (A && A.img === i)) { if (A && A.img === i) A.h = true; return }
      if (A && A.lb) return; end(A); A = start(i, false); if (A) { fx.on = true; kick() }
    }, { passive: true });
    D.addEventListener("pointermove", function (e) { if (!A) return; var r = A.c.getBoundingClientRect(); A.mx = (e.clientX - r.left) / r.width; A.my = 1 - (e.clientY - r.top) / r.height; if (!A.lb) { var w = e.target && e.target.closest ? e.target.closest(".rimg,.gph") : null; A.h = !!w && w.contains(A.img) } }, { passive: true });
    function lbCheck() {
      var open = lb && !lb.hidden;
      if (open && lbI && lbI.complete && lbI.naturalWidth && (!A || !A.lb || A.src !== (lbI.currentSrc || lbI.src))) { end(A); A = start(lbI, true); if (A) { A.k = .0; fx.on = true; kick() } }
      if (!open && A && A.lb) { end(A); A = null }
    }
    if (lb) { new MutationObserver(lbCheck).observe(lb, { attributes: true, attributeFilter: ["hidden"] }); if (lbI) { lbI.addEventListener("load", lbCheck); new MutationObserver(function () { if (A && A.lb) { end(A); A = null } setTimeout(lbCheck, 30) }).observe(lbI, { attributes: true, attributeFilter: ["src"] }) } }
    window.addEventListener("bcroute", function () { if (A && !A.lb) { end(A); A = null } });
    window.addEventListener("resize", function () { if (A) { var l = A.lb; end(A); A = null; if (l) lbCheck() } });
    var fx = add({ on: false,
      frame: function (ts, dt) {
        if (!A) return false; if (!A.c.isConnected || !A.img.isConnected) { end(A); A = null; return false }
        var tg = A.lb ? .7 : A.h ? 1 : 0; A.k += (tg - A.k) * (1 - Math.exp(-dt * 6));
        if (!A.lb && !A.h && A.k < .01) { end(A); A = null; return false }
        var a = A, P = prog("film", FILM_FS);
        draw(a.x, a.W, a.Hh, P, function (u) { g.uniform2f(u("m"), a.mx, a.my); g.uniform2f(u("sc"), a.f[0], a.f[1]); g.uniform2f(u("of"), a.f[2], a.f[3]); g.uniform1f(u("k"), a.k); g.uniform1f(u("lp"), a.lp); g.uniform1f(u("hv"), a.hv); bind(P, 0, "T", a.T) });
        return true;
      },
      fail: function () { end(A); A = null },
      lost: function () { end(A); A = null }
    });
  })();
  /* Inclinación con la velocidad del scroll (CSS, también sin WebGL) */
  (function () {
    if (RM) return;
    var y = scrollY, t = performance.now(), v = 0, r = 0;
    function tick(ts) { r = 0; v *= Math.pow(.86, (ts - t) / 16.7 || 1); t = ts; H.style.setProperty("--fxsk", (clamp(v, -1, 1) * 2.2).toFixed(3) + "deg"); H.style.setProperty("--fxss", (1 + Math.abs(clamp(v, -1, 1)) * .03).toFixed(4)); if (Math.abs(v) > .003) r = requestAnimationFrame(tick); else { H.style.setProperty("--fxsk", "0deg"); H.style.setProperty("--fxss", "1") } }
    window.addEventListener("scroll", function () { if (!D.querySelector("#collections:not([hidden]),#gallery:not([hidden])")) return; var n = performance.now(), dy = scrollY - y; y = scrollY; var iv = dy / Math.max(8, n - t) / 3; v += (iv - v) * .5; t = n; if (!r) r = requestAnimationFrame(tick) }, { passive: true });
  })();

  /* =====================================================================
     7) Membresía: una llave de cromo en 3D que gira y refleja según el cursor
     ===================================================================== */
  var KEY_FS = [
    "uniform vec2 m;uniform float ang;",
    "mat2 rot(float a){float c=cos(a),s=sin(a);return mat2(c,-s,s,c);}",
    "float smin(float a,float b,float k){float h=clamp(.5+.5*(b-a)/k,0.,1.);return mix(b,a,h)-k*h*(1.-h);}",
    "float sdTor(vec3 p,vec2 t){vec2 q=vec2(length(p.xy)-t.x,p.z);return length(q)-t.y;}",
    "float sdCap(vec3 p,vec3 a,vec3 b,float r){vec3 pa=p-a,ba=b-a;float h=clamp(dot(pa,ba)/dot(ba,ba),0.,1.);return length(pa-ba*h)-r;}",
    "float sdBox(vec3 p,vec3 b){vec3 q=abs(p)-b;return length(max(q,0.))+min(max(q.x,max(q.y,q.z)),0.)-.012;}",
    "float key(vec3 p){",
    " float bow=sdTor(p-vec3(-.62,0.,0.),vec2(.25,.072));",
    " float sh=sdCap(p,vec3(-.38,0.,0.),vec3(.66,0.,0.),.056);",
    " vec3 pc=p-vec3(-.31,0.,0.);float col=length(vec2(length(pc.yz)-.075,pc.x))-.03;",
    " vec3 pc2=p-vec3(-.25,0.,0.);float col2=length(vec2(length(pc2.yz)-.068,pc2.x))-.022;",
    " float b1=sdBox(p-vec3(.5,-.12,0.),vec3(.14,.075,.034));",
    " b1=max(b1,-sdBox(p-vec3(.45,-.18,0.),vec3(.028,.05,.06)));b1=max(b1,-sdBox(p-vec3(.58,-.185,0.),vec3(.022,.03,.06)));",
    " float b2=sdBox(p-vec3(.3,-.09,0.),vec3(.034,.045,.034));",
    " float d=smin(bow,sh,.04);d=smin(d,min(col,col2),.015);return smin(d,min(b1,b2),.012);}",
    "float map(vec3 p){p.yz=rot(.28*m.y+.12*sin(tm*.5))*p.yz;p.xz=rot(ang)*p.xz;p.xy=rot(-.62+.05*sin(tm*.37))*p.xy;return key(p);}",
    "vec3 nrm(vec3 p){vec2 e=vec2(.0015,-.0015);return normalize(e.xyy*map(p+e.xyy)+e.yyx*map(p+e.yyx)+e.yxy*map(p+e.yxy)+e.xxx*map(p+e.xxx));}",
    "void main(){vec2 uv=(v-.5)*vec2(res.x/res.y,1.);",
    " vec3 ro=vec3(0.,0.,3.2),rd=normalize(vec3(uv*.5,-1.));",
    " float t=1.6,dm=9.,hit=0.;for(int i=0;i<72;i++){float d=map(ro+rd*t);dm=min(dm,d);if(d<.0008){hit=1.;break;}t+=d;if(t>4.8)break;}",
    " float px=1.4/res.y;float a=hit>0.?1.:1.-smoothstep(0.,px*2.,dm);",
    " vec3 p=ro+rd*t,n=nrm(p);vec3 r=reflect(rd,n);",
    " vec3 c=env(r);float fr=pow(1.-max(dot(-rd,n),0.),3.);c=mix(c,vec3(1.)*(1.-lt*.35),fr*.35);",
    " gl_FragColor=vec4(c,a);}"
  ].join("\n");
  var KEY_SVG = '<svg viewBox="0 0 300 300" aria-hidden="true"><defs><linearGradient id="fxkg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff"/><stop offset=".42" stop-color="#c6c9ce"/><stop offset=".52" stop-color="#5e6167"/><stop offset=".64" stop-color="#b2b5ba"/><stop offset="1" stop-color="#eef0f2"/></linearGradient></defs>' +
    '<g transform="rotate(-36 150 150)" fill="none" stroke="url(#fxkg)" stroke-linecap="round"><circle cx="70" cy="150" r="34" stroke-width="14"/><path d="M104 150h150" stroke-width="12"/></g>' +
    '<g transform="rotate(-36 150 150)" fill="url(#fxkg)"><rect x="200" y="156" width="40" height="22" rx="2"/><rect x="175" y="156" width="11" height="14" rx="2"/></g></svg>';
  FX.key = function (box) {
    if (!box) return;
    if (!FX.ok) { box.innerHTML = KEY_SVG; box.classList.add("fxk-lite"); return }
    var c = el("canvas"), x = c.getContext("2d"), W = 0, Hh = 0, vis = false, ang = 0, m = [0, 0], tm = [0, 0], last = 0;
    box.innerHTML = ""; box.appendChild(c);
    function size() { var r = box.getBoundingClientRect(), k = dpr(1.25); W = Math.round(r.width * k); Hh = Math.round(r.height * k); c.width = W; c.height = Hh }
    function mv(e) { tm = [e.clientX / innerWidth - .5, e.clientY / innerHeight - .5]; if (vis) { fx.on = true; kick() } }
    D.addEventListener("pointermove", mv, { passive: true });
    visible(box, function (v) { vis = v; if (v) { size(); fx.on = true; kick() } });
    var fx = add({ on: false,
      frame: function (ts, dt) {
        if (!box.isConnected) { D.removeEventListener("pointermove", mv); list.splice(list.indexOf(fx), 1); return false }
        if (!vis) return false;
        if (ts - last < 30) return true; var d2 = last ? Math.min(.06, (ts - last) / 1000) : dt; last = ts;
        if (!W) size();
        var a = 1 - Math.exp(-d2 * 4); m[0] += (tm[0] - m[0]) * a; m[1] += (tm[1] - m[1]) * a;
        ang += d2; var P = prog("key", KEY_FS);
        draw(x, W, Hh, P, function (u) { g.uniform2f(u("m"), m[0], m[1]); g.uniform1f(u("ang"), Math.sin(ang * .5) * .55 + m[0] * 1.1) });
        return true;
      },
      fail: function () { box.innerHTML = KEY_SVG; box.classList.add("fxk-lite") }
    });
  };

  /* Revisa la página cuando cambia: marca los títulos grandes y las fotos de la galería */
  var sT = 0;
  function scan() { sT = 0; scanTitles(); D.querySelectorAll("#collections .rcard,#gallery .gph").forEach(function (e) { e.classList.add("fxsk") }) }
  new MutationObserver(function () { if (!sT) sT = setTimeout(scan, 120) }).observe(D.body, { childList: true, subtree: true });
  scan();
  if (FX.ok) H.classList.add("fxgl");
})();
