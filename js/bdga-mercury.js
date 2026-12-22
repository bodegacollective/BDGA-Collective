/* Bodega · Portada de mercurio (homepage).
   Fondo con un degradado radial suave (claro: blanco al centro y gris perla en los bordes;
   oscuro: un halo grafito que se apaga a negro; colores en --mc0/--mc1 del CSS) y, en el centro, la palabra
   BODEGA con las letras exactas del logo (img/bodega-word.svg, trazada del logo) en
   cromo, con la misma paleta del resto del sitio. La superficie es mercurio quieto:
   plana, refleja el degradado y no se ve; el cursor (o el dedo) deja ondas que solo
   aparecen como cromo donde el metal se inclina, y un toque deja caer una gota que
   también mueve las letras.
   Un contexto WebGL propio que solo dibuja con la portada a la vista (más lento con el
   metal quieto). Sin WebGL: la palabra en cromo con CSS. Con «reducir movimiento»: un
   cuadro quieto, sin ondas.
   Uso: var m = BDGAMercury.mount(heroEl); m.destroy(). */
(function () {
  "use strict";
  var M = window.BDGAMercury = {};
  var RED = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
  var N = 28, SVG = "img/bodega-word.svg", VW = 916, VH = 152, PAD = 8; /* letras: 900 × 136 dentro del SVG */

  var VS = "attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}";
  var FS = [
    "precision highp float;",
    "uniform sampler2D TS,TB;uniform vec2 res;uniform vec4 rip[" + N + "],wr;uniform float tm,lt,sc;uniform vec3 b0,b1;",
    /* paleta del cromo del sitio (--chv): claro = acero, oscuro = plata */
    "float chv(float f){f=clamp(f,0.,1.);",
    " float a=mix(.494,.98,1.-lt),b=mix(.29,.78,1.-lt),c=mix(.078,.40,1.-lt),d=mix(.333,.70,1.-lt),e=mix(.557,.945,1.-lt);",
    " if(f<.4)return mix(a,b,f/.4);if(f<.52)return mix(b,c,smoothstep(0.,1.,(f-.4)/.12));if(f<.64)return mix(c,d,smoothstep(0.,1.,(f-.52)/.12));return mix(d,e,(f-.64)/.36);}",
    /* estudio que refleja el metal inclinado: arriba claro, abajo oscuro, una línea de horizonte */
    "vec3 studio(vec2 r){float t=length(r);vec2 q=r/max(t,1e-4);float v=.5+.5*q.y;",
    /* el metal muy inclinado refleja más lejos: bandas más marcadas */
    " v=mix(.5,v,smoothstep(.05,.9,t));",
    " float c=mix(mix(.16,.22,1.-lt),mix(.93,1.,1.-lt),smoothstep(.2,.8,v));",
    " c*=1.-.82*exp(-pow((v-.5)/.05,2.));",
    " c+=.85*pow(max(dot(q,normalize(vec2(-.45,.89))),0.),30.)*smoothstep(.2,.8,t);",
    " return vec3(c)*vec3(1.,.995,.985);}",
    "void main(){",
    "  vec2 px=gl_FragCoord.xy,uv=px/res;",
    "  vec2 g=vec2(0.);",
    /* ondas del cursor y gotas: anillos que se abren y se apagan */
    "  for(int i=0;i<" + N + ";i++){vec4 r=rip[i];if(r.w<=0.)continue;float ag=tm-r.z;if(ag<0.)continue;",
    "    vec2 dv=(px-r.xy)/sc;float d=length(dv);float R=ag*.24,w=.016+ag*.034;",
    "    float e=exp(-pow((d-R)/w,2.))*exp(-ag*1.15)*r.w;float k=96.;",
    "    g+=dv/max(d,1e-4)*e*k*cos((d-R)*k);}",
    "  float tilt=length(g);",
    /* fondo: plano refleja el fondo puro; inclinado, el estudio (cromo) */
    /* degradado radial centrado en la palabra; un grano mínimo evita las bandas */
    "  vec2 qd=(px-wr.xy)/res.y;float rd=length(qd*vec2(.78,1.));",
    "  vec3 bg=mix(b0,b1,smoothstep(.02,.95,rd));",
    "  bg+=(fract(sin(dot(px,vec2(12.9898,78.233)))*43758.5453)-.5)/255.;",
    "  vec3 c=mix(bg,studio(g),smoothstep(.05,.3,tilt));",
    /* letras: el metal las desplaza un poco (refracción) y tienen biselado propio */
    "  vec2 o=-g*.0045*vec2(res.y/res.x,1.);",
    "  float ms=texture2D(TS,uv+o).a;",
    "  if(ms>.002){",
    "    vec2 ex=vec2(1.5/res.x,0.),ey=vec2(0.,1.5/res.y);",
    "    vec2 bv=vec2(texture2D(TB,uv+o+ex).a-texture2D(TB,uv+o-ex).a,texture2D(TB,uv+o+ey).a-texture2D(TB,uv+o-ey).a);",
    "    float ly=clamp((wr.y+wr.w*.5-px.y)/wr.w,0.,1.);",
    "    float f=ly-bv.y*1.6-g.y*.22+bv.x*.25;",
    "    float l=chv(f);",
    /* el brillo que cruza las letras, como en los títulos cromados del sitio */
    "    float sx=(px.x-wr.x)/wr.z+(ly-.5)*.36,sp=mix(1.3,-.3,smoothstep(.18,.82,fract(tm/7.)));",
    "    l+=exp(-pow((sx-sp)/.07,2.))*mix(.42,.6,1.-lt);",
    "    l+=length(bv)*mix(.25,.55,1.-lt)*step(0.,bv.y);",
    "    vec3 lc=vec3(clamp(l,0.,1.))*vec3(1.,.995,.985);",
    "    c=mix(c,lc,ms);}",
    "  gl_FragColor=vec4(c,1.);}"
  ].join("\n");

  /* color del CSS (#rgb o #rrggbb) a [0..1] */
  function col(s, d) {
    var h = String(s || "").trim().replace(/^#/, "");
    if (h.length === 3) h = h.replace(/./g, "$&$&");
    if (!/^[0-9a-f]{6}$/i.test(h)) return d;
    return [parseInt(h.slice(0, 2), 16) / 255, parseInt(h.slice(2, 4), 16) / 255, parseInt(h.slice(4, 6), 16) / 255];
  }
  function introOpen() {
    if (document.documentElement.classList.contains("nointro")) return false;
    var iv = document.getElementById("intro");
    return !!(iv && getComputedStyle(iv).display !== "none" && !iv.classList.contains("out"));
  }

  M.mount = function (hero) {
    var W = 0, H = 0, dpr = 1, raf = 0, lastDraw = 0, vis = true, dead = false, t0 = performance.now(), tm = 0;
    var rip = new Float32Array(N * 4), ri = 0, lastP = null, lastAt = 0, busyUntil = 0, hello = false;
    var gl = null, P = null, U = {}, TS = null, TB = null, img = null, rect = [0, 0, 1, 1];

    var cv = document.createElement("canvas"); cv.className = "mc-cv"; cv.setAttribute("aria-hidden", "true");
    hero.insertBefore(cv, hero.firstChild);
    try { gl = cv.getContext("webgl", { antialias: false, alpha: false, premultipliedAlpha: false }) } catch (e) { gl = null }

    function lite() {
      gl = null; cv.remove(); hero.classList.remove("mc-gl"); hero.classList.add("mc-lite");
      if (hero.querySelector(".mc-wm")) return;
      var f = document.createElement("div"); f.className = "mc-wm"; f.setAttribute("aria-hidden", "true");
      hero.insertBefore(f, hero.firstChild);
    }
    function sh(t, s) { var x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(x)); return x }
    if (gl) {
      try {
        P = gl.createProgram(); gl.attachShader(P, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(P, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(P);
        if (!gl.getProgramParameter(P, gl.LINK_STATUS)) throw new Error("link");
        gl.useProgram(P); var b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b);
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
        var a = gl.getAttribLocation(P, "p"); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
        ["TS", "TB", "res", "rip", "wr", "tm", "lt", "sc", "b0", "b1"].forEach(function (k) { U[k] = gl.getUniformLocation(P, k) });
        gl.uniform1i(U.TS, 0); gl.uniform1i(U.TB, 1);
        cv.addEventListener("webglcontextlost", function (e) { e.preventDefault(); lite() });
        hero.classList.add("mc-gl");
      } catch (e) { gl = null }
    }
    if (!gl) lite();

    function mkTex(src) {
      var t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      return t;
    }
    /* tamaño de la palabra: más pequeña que el ancho de la pantalla, centrada */
    function wordRect() {
      var m = W < 700, ww = Math.min(W * (m ? .74 : .44), m ? 520 : 720, H * 2.4), wh = ww * 136 / 900;
      return [W / 2, H * .5, ww, wh];
    }
    function letters() {
      if (!gl || !W || !img) return;
      var w = cv.width, h = cv.height, r = wordRect(), s = r[2] / 900 * dpr;
      var a = document.createElement("canvas"); a.width = w; a.height = h;
      var x = a.getContext("2d");
      x.drawImage(img, r[0] * dpr - r[2] * dpr / 2 - PAD * s, r[1] * dpr - r[3] * dpr / 2 - PAD * s, VW * s, VH * s);
      function soft(rad) {
        var bl = document.createElement("canvas"); bl.width = w; bl.height = h; var y = bl.getContext("2d");
        if ("filter" in y) { y.filter = "blur(" + rad + "px)"; y.drawImage(a, 0, 0) }
        else { y.shadowColor = "#fff"; y.shadowBlur = rad * 2; y.shadowOffsetX = w; y.drawImage(a, -w, 0) }
        return bl;
      }
      if (TS) gl.deleteTexture(TS); if (TB) gl.deleteTexture(TB);
      TS = mkTex(a); TB = mkTex(soft(Math.max(1.5, r[3] * dpr * .035)));
      rect = [r[0] * dpr, (H - r[1]) * dpr, r[2] * dpr, r[3] * dpr];
    }

    function size() {
      var r = hero.getBoundingClientRect(); W = Math.max(1, r.width); H = Math.max(1, r.height);
      /* nítido en pantallas retina sin pasar de ~3,5 millones de píxeles */
      dpr = Math.max(1, Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(3.5e6 / (W * H))));
      if (gl) { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); letters() }
      kick();
    }

    /* ondas y gotas */
    function drop(x, y, amp, delay) {
      var j = ri * 4; rip[j] = x * dpr; rip[j + 1] = (H - y) * dpr; rip[j + 2] = tm + (delay || 0); rip[j + 3] = amp;
      ri = (ri + 1) % N; busyUntil = Math.max(busyUntil, tm + (delay || 0) + 4.4); kick();
    }
    function loc(e) { var r = hero.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top] }
    function mv(e) {
      if (RED || !gl) return; var p = loc(e), now = performance.now();
      if (lastP) { var d = Math.hypot(p[0] - lastP[0], p[1] - lastP[1]); if (d < 14 || now - lastAt < 30) return; drop(p[0], p[1], Math.min(.007, .002 + d * .00006)) }
      lastP = p; lastAt = now;
    }
    function lv() { lastP = null }
    function dn(e) {
      if (RED || !gl) return;
      var p = loc(e); lastP = p; lastAt = performance.now(); drop(p[0], p[1], .016); drop(p[0], p[1], .007, .26);
    }
    hero.addEventListener("pointermove", mv, { passive: true });
    hero.addEventListener("pointerleave", lv);
    hero.addEventListener("pointercancel", lv);
    hero.addEventListener("pointerdown", dn);

    var io = new IntersectionObserver(function (en) { vis = en[0].isIntersecting; if (vis) kick() }); io.observe(hero);
    var ro = window.ResizeObserver ? new ResizeObserver(size) : null; if (ro) ro.observe(hero); else window.addEventListener("resize", size);
    var mo = new MutationObserver(kick); mo.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme", "class"] });
    document.addEventListener("visibilitychange", kick);

    function kick() { if (!raf && !dead && gl) raf = requestAnimationFrame(frame) }
    function frame(ts) {
      raf = 0; if (dead || !gl || !hero.isConnected) return;
      if (!vis || document.hidden || hero.offsetParent === null) return;
      if (!RED) tm = (ts - t0) / 1000;
      if (!TS) return;
      /* al aparecer la portada (ya sin la intro), una gota en el centro avisa que se puede tocar */
      if (!hello && !RED && !introOpen()) { hello = true; drop(W / 2, H * .5, .014, .35) }
      /* quieto, el metal se dibuja a 30 cuadros por segundo */
      var calm = tm > busyUntil;
      if (!(calm && ts - lastDraw < 32)) { draw(); lastDraw = ts }
      if (!RED) raf = requestAnimationFrame(frame);
    }
    function draw() {
      for (var i = 0; i < N; i++) if (rip[i * 4 + 3] > 0 && tm - rip[i * 4 + 2] > 4.6) rip[i * 4 + 3] = 0;
      var cs = getComputedStyle(hero), lt = document.documentElement.getAttribute("data-theme") !== "dark";
      var c0 = col(cs.getPropertyValue("--mc0"), lt ? [1, 1, 1] : [.11, .114, .13]), c1 = col(cs.getPropertyValue("--mc1"), lt ? [.9, .9, .91] : [0, 0, 0]);
      gl.viewport(0, 0, cv.width, cv.height);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, TS);
      gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, TB);
      gl.uniform4fv(U.rip, rip); gl.uniform2f(U.res, cv.width, cv.height);
      gl.uniform4f(U.wr, rect[0], rect[1], rect[2], rect[3]);
      gl.uniform1f(U.sc, Math.min(cv.width, cv.height * 1.6));
      gl.uniform1f(U.tm, tm); gl.uniform1f(U.lt, lt ? 1 : 0); gl.uniform3f(U.b0, c0[0], c0[1], c0[2]); gl.uniform3f(U.b1, c1[0], c1[1], c1[2]);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }

    size();
    if (gl) {
      img = new Image(); img.decoding = "async";
      img.onload = function () { if (!dead && gl) { letters(); kick() } };
      img.onerror = function () { lite() };
      img.src = SVG;
    }

    return {
      destroy: function () {
        dead = true; cancelAnimationFrame(raf); io.disconnect(); if (ro) ro.disconnect(); else window.removeEventListener("resize", size); mo.disconnect();
        document.removeEventListener("visibilitychange", kick);
        if (gl) { var x = gl.getExtension("WEBGL_lose_context"); if (x) x.loseContext() }
      }
    };
  };
})();
