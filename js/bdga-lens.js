/* Bodega · Portada con lente de vidrio (homepage).
   Detrás de un vidrio esmerilado pasan productos, apps, fotos del archivo y eventos.
   El cursor es una lente que muestra nítido lo que hay detrás, y junto a la lente
   aparece la información de lo que se ve. Se cambia de cuadro arrastrando, con las
   flechas o solo (cada 7 s); el cambio se propaga como una ola desde la lente.
   Un contexto WebGL propio que solo dibuja mientras la portada está a la vista.
   Sin WebGL: la misma idea con CSS (desenfoque y un círculo nítido).
   Uso: var h = BDGALens.mount(heroEl, {slides, onOpen}); h.set(slides); h.destroy(). */
(function () {
  "use strict";
  var L = window.BDGALens = {};
  var RED = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
  var FINE = window.matchMedia && matchMedia("(hover: hover) and (pointer: fine)").matches;
  var AUTO = 7;

  var VS = "attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}";
  var FS = [
    "precision highp float;",
    "uniform sampler2D A,B;uniform vec2 res,lc,wc;uniform vec4 fa,fb;uniform float lr,tp,lt,dp,bb;",
    "float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}",
    "vec3 sA(vec2 u,float b){return texture2D(A,u*fa.xy+fa.zw,b).rgb;}",
    "vec3 sB(vec2 u,float b){return texture2D(B,u*fb.xy+fb.zw,b).rgb;}",
    "vec3 pic(vec2 u,float m,float b){return mix(sB(u,b),sA(u,b),m);}",
    "vec3 blur(vec2 u,float m){",
    "  vec2 e=vec2(.011,0.),f=vec2(0.,.011*res.x/res.y),g=(e+f)*.7,h=(e-f)*.7;",
    "  return (pic(u+e,m,bb)+pic(u-e,m,bb)+pic(u+f,m,bb)+pic(u-f,m,bb)+pic(u+g,m,bb)+pic(u-g,m,bb)+pic(u+h,m,bb)+pic(u-h,m,bb))*.125;}",
    "void main(){",
    "  vec2 px=gl_FragCoord.xy;",
    /* ola del cambio de cuadro, desde la lente */
    "  float dg=length(res),d=length(px-wc)/dg,f=tp*1.25;",
    "  float w=exp(-pow((d-f)*15.,2.))*(1.-tp)*step(.001,tp);",
    "  px+=normalize(px-wc+.001)*w*30.*dp;",
    "  float m=smoothstep(f-.045,f,d);",
    /* vidrio esmerilado */
    "  vec2 uv=px/res;float n=h21(gl_FragCoord.xy);",
    "  vec3 fr=blur(uv,m);",
    "  vec3 vc=mix(vec3(.05,.055,.063),vec3(.955,.955,.96),lt);",
    "  float lu=dot(fr,vec3(.299,.587,.114));",
    "  fr=mix(vec3(lu),fr,.88);",
    "  fr=mix(fr,vc,mix(.3+.5*smoothstep(.25,.85,lu),.42+.4*smoothstep(.55,.08,lu),lt));",
    "  fr+=(n-.5)*.014;",
    /* lente: aumenta al centro, comprime y separa el color en el borde */
    "  vec2 v=px-lc;float r=length(v)/lr;",
    "  float k=.8+.2*r*r;vec2 q=lc+v*k;vec2 u2=q/res;",
    "  vec2 cd=normalize(v+.001)*pow(min(r,1.),3.)*.0035;",
    "  vec3 sh=vec3(pic(u2+cd,m,0.).r,pic(u2,m,0.).g,pic(u2-cd,m,0.).b);",
    "  sh*=1.-smoothstep(.82,1.,r)*.14;",
    "  sh+=pow(max(0.,dot(normalize(v+.001),vec2(-.6,.8))),6.)*smoothstep(.72,.98,r)*.2;",
    "  float ins=1.-smoothstep(1.-1.6/lr,1.,r);",
    "  vec3 col=mix(fr,sh,ins);",
    "  col+=exp(-pow((r-.99)*lr/1.4,2.))*mix(.28,.5,lt)*vec3(1.);",
    "  float so=(1.-ins)*exp(-pow((r-1.)*lr/(22.*dp),2.));",
    "  col*=1.-so*mix(.35,.16,lt);",
    "  gl_FragColor=vec4(col,1.);}"
  ].join("\n");

  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c] }) }
  function pad(n) { return (n < 10 ? "0" : "") + n }
  function light() { return document.documentElement.getAttribute("data-theme") !== "dark" }

  L.mount = function (hero, o) {
    var slides = (o.slides || []).slice(), cur = 0, nxt = -1, tp = 0, inT = false, wc = [0, 0];
    var W = 0, H = 0, dpr = 1, R = 120, sc = 1, scT = 1;
    var lp = [0, 0], tl = [0, 0], inside = false, press = null, el = 0, hold = false, vis = true, raf = 0, last = 0, dead = false, t0 = performance.now();
    var cache = {}, gl = null, P = null, U = {}, buf = null, S = 1024, aspect = 1;

    /* --- DOM --- */
    var stage = document.createElement("div"); stage.className = "hl-st";
    var cv = document.createElement("canvas"); cv.className = "hl-cv"; cv.setAttribute("aria-hidden", "true");
    var info = document.createElement("div"); info.className = "hl-info"; info.setAttribute("aria-live", "polite");
    var nav = document.createElement("div"); nav.className = "hl-nav";
    stage.appendChild(cv); hero.insertBefore(stage, hero.firstChild); hero.appendChild(info); hero.appendChild(nav);

    /* --- WebGL (o respaldo con CSS) --- */
    try { gl = cv.getContext("webgl", { antialias: false, alpha: false, premultipliedAlpha: false }) } catch (e) { gl = null }
    function sh(t, s) { var x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(x)); return x }
    function initGL() {
      P = gl.createProgram(); gl.attachShader(P, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(P, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(P);
      if (!gl.getProgramParameter(P, gl.LINK_STATUS)) throw new Error("link");
      gl.useProgram(P); buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
      var a = gl.getAttribLocation(P, "p"); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
      ["A", "B", "res", "lc", "wc", "fa", "fb", "lr", "tp", "lt", "dp", "bb"].forEach(function (k) { U[k] = gl.getUniformLocation(P, k) });
      gl.uniform1i(U.A, 0); gl.uniform1i(U.B, 1);
    }
    var fb = null;
    function fallback() {
      gl = null; hero.classList.add("hl-lite"); cv.remove();
      fb = document.createElement("div"); fb.className = "hl-fb"; fb.innerHTML = '<img class="hl-fbb" alt="" draggable="false"><div class="hl-fbl"><img class="hl-fbs" alt="" draggable="false"></div>';
      stage.appendChild(fb); paint();
    }
    if (gl) { try { initGL() } catch (e) { gl = null } }
    if (!gl) fallback();
    else {
      cv.addEventListener("webglcontextlost", function (e) { e.preventDefault(); cache = {}; fallback() });
      hero.classList.add("hl-gl");
    }

    /* --- texturas: la foto se dibuja en un lienzo cuadrado (potencia de 2) para tener mipmaps (el desenfoque sale de ahí) --- */
    function load(s, cb) {
      var c = cache[s.src];
      if (c) { if (c.ok) cb && cb(c); else if (cb) c.q.push(cb); return }
      c = cache[s.src] = { ok: false, q: cb ? [cb] : [], ia: 1 };
      var im = new Image(); if (/^https?:/.test(s.src)) im.crossOrigin = "anonymous"; im.decoding = "async";
      im.onload = function () {
        if (dead) return;
        c.ia = im.naturalWidth / im.naturalHeight || 1; c.img = im;
        if (gl) {
          try {
            var k = document.createElement("canvas"); k.width = k.height = S; k.getContext("2d").drawImage(im, 0, 0, S, S);
            c.tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, c.tex);
            gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
            gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, k);
            gl.generateMipmap(gl.TEXTURE_2D);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
          } catch (e) { c.bad = true }
        }
        c.ok = !c.bad; if (c.bad) { delete cache[s.src]; drop(s); return }
        var q = c.q; c.q = []; q.forEach(function (f) { f(c) }); kick();
      };
      im.onerror = function () { delete cache[s.src]; drop(s) };
      im.src = s.src;
    }
    function drop(s) { var i = slides.indexOf(s); if (i < 0 || slides.length < 2) return; slides.splice(i, 1); if (cur >= slides.length) cur = 0; if (i < cur) cur--; drawNav(); if (i === cur) { drawInfo(); load(slides[cur], kick) } }
    function fit(ia) { var sa = W / H; return sa > ia ? [1, ia / sa, 0, .5 - .5 * ia / sa] : [sa / ia, 1, .5 - .5 * sa / ia, 0] }

    /* --- tamaño --- */
    function size() {
      var r = hero.getBoundingClientRect(); W = Math.max(1, r.width); H = Math.max(1, r.height);
      dpr = Math.min(window.devicePixelRatio || 1, 1.5); aspect = W / H;
      R = W < 700 ? Math.max(84, W * .27) : Math.max(104, Math.min(190, W * .12));
      if (gl) { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); S = W * dpr > 1300 ? 2048 : 1024 }
      if (!lp[0]) { var rs = rest(0); lp = rs.slice(); tl = rs.slice() }
      kick();
    }
    var hc = hero.querySelector(".hm-hc");
    function mfit() {
      if (W >= 700) return;
      var top = 76, bot = (hc ? hc.offsetTop : H * .6) - 14, room = bot - top, need = ih + 16;
      R = Math.max(56, Math.min(W * .27, (room - need) / 2 - 4));
      return top + Math.max(0, (room - need - 2 * R) / 2) + R;
    }
    function rest(t) {
      var m = W < 700, x = W * (m ? .5 : .66), y = m ? (mfit() || H * .34) : H * .42;
      if (!RED) { x += Math.sin(t * .23) * W * (m ? .05 : .035); y += Math.sin(t * .31 + 1) * (m ? 6 : H * .03) }
      return [x, y];
    }

    /* --- información junto a la lente --- */
    var iw = 0, ih = 0;
    function drawInfo() {
      var s = slides[cur]; if (!s) { info.innerHTML = ""; return }
      info.innerHTML = '<span class="hl-k">' + esc(s.label) + '</span><b class="hl-t">' + esc(s.title) + '</b>' +
        (s.meta ? '<span class="hl-m">' + esc(s.meta) + '</span>' : '') + (s.detail ? '<span class="hl-d">' + esc(s.detail) + '</span>' : '') +
        '<span class="hl-go">' + esc(s.cta) + ' <svg width="1em" height="1em" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="square" aria-hidden="true"><path d="M7 17 17 7"/><path d="M8 7h9v9"/></svg></span>';
      info.classList.remove("in"); void info.offsetWidth; info.classList.add("in");
      iw = info.offsetWidth; ih = info.offsetHeight; place();
      if (fb) paint();
      var cn = nav.querySelector(".hl-cnt"); if (cn) cn.textContent = pad(cur + 1) + " / " + pad(slides.length);
      nav.querySelectorAll(".hl-cats button").forEach(function (b) { b.classList.toggle("on", b.dataset.k === s.kind) });
    }
    function place() {
      var r = R * sc, m = W < 700, x, y, fl = false;
      if (m) { x = lp[0] - iw / 2; y = lp[1] + r + 16 }
      else {
        x = lp[0] + r + 30; y = lp[1] - ih / 2;
        if (x + iw > W - 28) { x = lp[0] - r - 30 - iw; fl = true }
      }
      x = Math.max(16, Math.min(W - iw - 16, x)); y = Math.max(16, Math.min(H - ih - 16, y));
      info.classList.toggle("fl", fl); info.classList.toggle("mb", m);
      info.style.transform = "translate3d(" + x.toFixed(1) + "px," + y.toFixed(1) + "px,0)";
    }
    function drawNav() {
      var ks = [], seen = {};
      slides.forEach(function (s) { if (!seen[s.kind]) { seen[s.kind] = 1; ks.push(s) } });
      nav.innerHTML = '<div class="hl-cats">' + ks.map(function (s) { return '<button type="button" data-k="' + esc(s.kind) + '">' + esc(s.kindLabel || s.kind) + '</button>' }).join("") + '</div>' +
        '<div class="hl-ctl"><button type="button" class="hl-pv" aria-label="' + esc(o.prev || "Previous") + '"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M15 5 8 12l7 7"/></svg></button>' +
        '<span class="hl-cnt"></span><button type="button" class="hl-nx" aria-label="' + esc(o.next || "Next") + '"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="m9 5 7 7-7 7"/></svg></button></div>' +
        '<i class="hl-bar"><i></i></i>';
      nav.querySelector(".hl-pv").onclick = function () { go(cur - 1) };
      nav.querySelector(".hl-nx").onclick = function () { go(cur + 1) };
      nav.querySelectorAll(".hl-cats button").forEach(function (b) { b.onclick = function () { for (var i = 0; i < slides.length; i++) if (slides[i].kind === b.dataset.k) { go(i); return } } });
    }

    /* --- respaldo sin WebGL --- */
    function paint() {
      if (!fb) return; var s = slides[cur]; if (!s) return;
      var b = fb.querySelector(".hl-fbb"), k = fb.querySelector(".hl-fbs");
      if (b.getAttribute("src") !== s.src) { b.src = s.src; k.src = s.src }
      var l = fb.querySelector(".hl-fbl"), r = R * sc;
      l.style.width = l.style.height = (2 * r) + "px";
      l.style.transform = "translate3d(" + (lp[0] - r) + "px," + (lp[1] - r) + "px,0)";
      k.style.width = W + "px"; k.style.height = H + "px";
      k.style.transform = "translate3d(" + (r - lp[0]) + "px," + (r - lp[1]) + "px,0)";
    }

    /* --- cambio de cuadro --- */
    function go(n, opts) {
      if (!slides.length) return; n = (n + slides.length) % slides.length; if (n === cur || inT) return;
      el = 0; restartBar();
      var s = slides[n];
      if (!gl) { cur = n; drawInfo(); return }
      load(s, function () {
        if (dead) return;
        nxt = n; inT = true; tp = 0; wc = [lp[0], lp[1]];
        setTimeout(function () { if (nxt === n) { cur = n; drawInfo() } }, RED ? 0 : 260);
        kick();
      });
      load(slides[(n + 1) % slides.length]);
    }
    function restartBar() { var b = nav.querySelector(".hl-bar i"); if (!b) return; b.style.animation = "none"; void b.offsetWidth; b.style.animation = "" }

    /* --- puntero --- */
    function loc(e) { var r = hero.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top] }
    function onUI(e) { return e.target.closest && e.target.closest("button,a,.hm-hc") }
    function mv(e) {
      if (e.pointerType === "mouse" || press) {
        tl = loc(e); inside = true;
        scT = e.pointerType === "mouse" && e.target.closest && e.target.closest("button,a") ? .42 : press ? 1.1 : 1;
        hero.classList.toggle("hl-ui", scT < 1);
      }
      if (e.pointerType === "mouse") { hold = true; nav.classList.add("hold"); document.body.classList.add("hmlens") }
      kick();
    }
    function lv(e) { if (e.pointerType !== "mouse") return; inside = false; hold = false; scT = 1; nav.classList.remove("hold"); hero.classList.remove("hl-ui"); document.body.classList.remove("hmlens"); kick() }
    function dn(e) { if (onUI(e)) return; press = { x: e.clientX, y: e.clientY, t: performance.now(), id: e.pointerId }; if (e.pointerType !== "mouse") { tl = loc(e); inside = true } scT = 1.1; kick() }
    function up(e) {
      if (!press) return; var dx = e.clientX - press.x, dy = e.clientY - press.y, p = press; press = null; scT = 1;
      if (e.pointerType !== "mouse") { inside = false }
      if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.2) { go(cur + (dx < 0 ? 1 : -1)); return }
      if (Math.abs(dx) < 8 && Math.abs(dy) < 8 && performance.now() - p.t < 600 && !onUI(e) && slides[cur] && o.onOpen) o.onOpen(slides[cur]);
      kick();
    }
    function cn() { press = null; scT = 1; kick() }
    function key(e) { if (e.key === "ArrowRight") { go(cur + 1); e.preventDefault() } else if (e.key === "ArrowLeft") { go(cur - 1); e.preventDefault() } }
    hero.addEventListener("pointermove", mv, { passive: true });
    hero.addEventListener("pointerleave", lv);
    hero.addEventListener("pointerdown", dn);
    window.addEventListener("pointerup", up);
    hero.addEventListener("pointercancel", cn);
    hero.addEventListener("keydown", key);

    /* --- visibilidad, tema y tamaño --- */
    var io = new IntersectionObserver(function (en) { vis = en[0].isIntersecting; if (vis) kick() }); io.observe(hero);
    var ro = window.ResizeObserver ? new ResizeObserver(size) : null; if (ro) ro.observe(hero); else window.addEventListener("resize", size);
    var mo = new MutationObserver(kick); mo.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
    document.addEventListener("visibilitychange", kick);

    /* --- dibujo --- */
    function kick() { if (!raf && !dead) { last = 0; raf = requestAnimationFrame(frame) } }
    function frame(ts) {
      raf = 0; if (dead || !hero.isConnected) return;
      if (!vis || document.hidden || hero.offsetParent === null) return;
      var dt = last ? Math.min(.05, (ts - last) / 1000) : .016; last = ts;
      var t = (ts - t0) / 1000, tg = inside ? tl : rest(t);
      var a = RED ? 1 : 1 - Math.exp(-dt * (inside ? 11 : 2.2));
      lp[0] += (tg[0] - lp[0]) * a; lp[1] += (tg[1] - lp[1]) * a;
      sc += (scT - sc) * (RED ? 1 : 1 - Math.exp(-dt * 10));
      if (inT) { tp += dt / (RED ? .01 : 1.15); if (tp >= 1) { tp = 0; inT = false; cur = nxt; nxt = -1 } }
      if (!hold && !RED && slides.length > 1) { el += dt; if (el > AUTO) { el = 0; go(cur + 1) } }
      place();
      if (gl) draw(); else paint();
      raf = requestAnimationFrame(frame);
    }
    function draw() {
      var A = slides[cur] && cache[slides[cur].src], B = nxt >= 0 && slides[nxt] && cache[slides[nxt].src];
      if (!A || !A.ok) { if (slides[cur]) load(slides[cur]); return }
      if (!B || !B.ok) B = A;
      gl.viewport(0, 0, cv.width, cv.height);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, A.tex);
      gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, B.tex);
      var fa = fit(A.ia), fbv = fit(B.ia);
      gl.uniform4f(U.fa, fa[0], fa[1], fa[2], fa[3]); gl.uniform4f(U.fb, fbv[0], fbv[1], fbv[2], fbv[3]);
      gl.uniform2f(U.res, cv.width, cv.height);
      gl.uniform2f(U.lc, lp[0] * dpr, (H - lp[1]) * dpr);
      gl.uniform2f(U.wc, wc[0] * dpr, (H - wc[1]) * dpr);
      gl.uniform1f(U.lr, R * sc * dpr); gl.uniform1f(U.tp, inT ? Math.min(1, tp * (2 - tp)) : 0);
      gl.uniform1f(U.lt, light() ? 1 : 0); gl.uniform1f(U.dp, dpr); gl.uniform1f(U.bb, S > 1024 ? 5.2 : 4.2);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }

    drawNav(); size();
    if (slides.length) { load(slides[0], function () { kick() }); if (slides[1]) load(slides[1]); drawInfo() }

    return {
      set: function (ns) {
        if (!ns || !ns.length) return;
        var id = slides[cur] && slides[cur].id, same = ns.length === slides.length && ns.every(function (s, i) { return s.id === slides[i].id && s.title === slides[i].title && s.detail === slides[i].detail && s.label === slides[i].label });
        if (same) return;
        slides = ns.slice(); cur = 0; for (var i = 0; i < slides.length; i++) if (slides[i].id === id) { cur = i; break }
        nxt = -1; inT = false; drawNav(); drawInfo(); load(slides[cur], kick);
      },
      destroy: function () {
        dead = true; cancelAnimationFrame(raf); io.disconnect(); if (ro) ro.disconnect(); mo.disconnect();
        window.removeEventListener("pointerup", up); document.removeEventListener("visibilitychange", kick); document.body.classList.remove("hmlens");
        if (gl) { var x = gl.getExtension("WEBGL_lose_context"); if (x) x.loseContext() }
      }
    };
  };
})();
