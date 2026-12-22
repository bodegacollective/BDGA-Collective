/* Bodega · Portada de mercurio (homepage).
   Toda la portada es una superficie de cromo líquido que refleja las fotos del
   archivo (se turnan solas). El cursor deja ondas, un clic deja caer una gota y la
   palabra BODEGA queda en relieve dentro del metal, en la misma letra del pie.
   Un contexto WebGL propio que solo dibuja con la portada a la vista (más lento
   cuando el metal está quieto). Sin WebGL: foto en plata y BODEGA en cromo con CSS.
   Con «reducir movimiento»: un solo cuadro quieto, sin ondas.
   Uso: var m = BDGAMercury.mount(heroEl, {photos: [...], word: "Bodega"}); m.destroy(). */
(function () {
  "use strict";
  var M = window.BDGAMercury = {};
  var RED = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
  var N = 24, SWAP = 9;

  var VS = "attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}";
  var FS = [
    "precision highp float;",
    "uniform sampler2D A,B,TS,TB;uniform vec2 res;uniform vec4 fa,fb,rip[" + N + "];uniform float tm,lt,mx;uniform vec3 bg;",
    /* estudio de cromo neutro (igual que el pie) */
    "vec3 env(vec3 r){float y=r.y*.9+.22+.05*sin(r.x*5.+tm*.35);",
    " float sky=smoothstep(-.05,.75,y);float c=mix(.08,.97,sky);",
    " c=mix(c,.26+.12*sin(r.x*3.+1.),smoothstep(0.,-.55,y));",
    " c*=1.-.82*exp(-y*y*80.);",
    " c+=.85*exp(-pow((r.x-.42+.12*sin(tm*.23))*6.,2.))*smoothstep(-.1,.45,y);",
    " c+=.3*exp(-pow((r.x+.55)*9.,2.))*sky;",
    " return vec3(c)*vec3(1.,.992,.978);}",
    "vec3 pic(vec2 u){u=clamp(u,.002,.998);return mix(texture2D(B,u*fb.xy+fb.zw,1.5).rgb,texture2D(A,u*fa.xy+fa.zw,1.5).rgb,mx);}",
    "void main(){",
    "  vec2 px=gl_FragCoord.xy,p=px/res.y,uv=px/res;",
    "  float h=0.;vec2 g=vec2(0.);",
    /* oleaje lento: el metal nunca está del todo quieto */
    "  vec2 d1=vec2(.8,.6),d2=vec2(-.5,.86),d3=vec2(.97,-.24);",
    "  float a1=dot(p,d1)*5.+tm*.6,a2=dot(p,d2)*7.3-tm*.45,a3=dot(p,d3)*11.+tm*.8;",
    "  g+=d1*cos(a1)*5.*.004+d2*cos(a2)*7.3*.003+d3*cos(a3)*11.*.0015;",
    /* ondas del cursor y gotas */
    "  for(int i=0;i<" + N + ";i++){vec4 r=rip[i];if(r.w<=0.)continue;float ag=tm-r.z;if(ag<0.)continue;",
    "    vec2 dv=(px-r.xy)/res.y;float d=length(dv);float R=ag*.38,w=.035+ag*.05;",
    "    float e=exp(-pow((d-R)/w,2.))*exp(-ag*1.5)*r.w;float k=44.;",
    "    g+=dv/max(d,1e-4)*e*k*cos((d-R)*k);}",
    /* BODEGA en relieve dentro del metal */
    "  vec2 ex=vec2(1.5/res.x,0.),ey=vec2(0.,1.5/res.y);",
    "  float bx=texture2D(TB,uv+ex).a-texture2D(TB,uv-ex).a,by=texture2D(TB,uv+ey).a-texture2D(TB,uv-ey).a;",
    "  float sx=texture2D(TS,uv+ex).a-texture2D(TS,uv-ex).a,sy=texture2D(TS,uv+ey).a-texture2D(TS,uv-ey).a;",
    "  g+=vec2(bx,by)*3.+vec2(sx,sy)*2.2;",
    "  vec3 n=normalize(vec3(-g,1.));vec3 rv=reflect(vec3(0.,0.,-1.),n);",
    /* reflejo: la foto del archivo, deformada por el metal, en tonos de plata */
    "  vec3 ph=pic(vec2(1.-uv.x,uv.y)*.86+.07+rv.xy*.25);",
    "  float l=dot(ph,vec3(.299,.587,.114));",
    "  vec3 c=mix(vec3(l),ph,.22);c=pow(c,vec3(1.35))*1.15;",
    "  vec3 en=env(rv);c=mix(c,en,.5)+(en-.5)*.18;",
    "  float fr=pow(1.-n.z,1.6);c+=fr*.9;",
    "  c+=pow(max(dot(rv,normalize(vec3(-.35,.55,.76))),0.),90.)*.8;",
    "  float t=texture2D(TS,uv).a;c+=t*.04;",
    "  c=mix(c*.82,c*.72+.24,lt);",
    /* abajo se funde con el fondo para que el título se lea */
    "  c=mix(c,bg,smoothstep(.36,0.,uv.y)*.82);",
    "  float gr=fract(sin(dot(px,vec2(12.9898,78.233)))*43758.5453)-.5;c+=gr*.012;",
    "  gl_FragColor=vec4(c,1.);}"
  ].join("\n");

  function rgb(s) { var m = String(s).match(/[\d.]+/g) || [0, 0, 0]; return [m[0] / 255, m[1] / 255, m[2] / 255] }

  M.mount = function (hero, o) {
    var photos = (o.photos || []).slice(), word = (o.word || "Bodega").toUpperCase();
    var W = 0, H = 0, dpr = 1, raf = 0, last = 0, lastDraw = 0, vis = true, dead = false, t0 = performance.now(), tm = 0;
    var rip = new Float32Array(N * 4), ri = 0, lastP = null, lastAt = 0, busyUntil = 0;
    var cur = 0, mx = 1, nextSwap = SWAP, gl = null, P = null, U = {}, texA = null, texB = null, tex = {}, TS = null, TB = null, S = 1024;

    var cv = document.createElement("canvas"); cv.className = "mc-cv"; cv.setAttribute("aria-hidden", "true");
    hero.insertBefore(cv, hero.firstChild);
    try { gl = cv.getContext("webgl", { antialias: false, alpha: false, premultipliedAlpha: false }) } catch (e) { gl = null }

    function lite() {
      gl = null; cv.remove(); hero.classList.add("mc-lite");
      var f = document.createElement("div"); f.className = "mc-fb"; f.setAttribute("aria-hidden", "true");
      f.innerHTML = (photos[0] ? '<img alt="" draggable="false" src="' + photos[0] + '">' : '') + '<span class="mc-wm" translate="no">' + word + '</span>';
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
        ["A", "B", "TS", "TB", "res", "fa", "fb", "rip", "tm", "lt", "mx", "bg"].forEach(function (k) { U[k] = gl.getUniformLocation(P, k) });
        gl.uniform1i(U.A, 0); gl.uniform1i(U.B, 1); gl.uniform1i(U.TS, 2); gl.uniform1i(U.TB, 3);
        cv.addEventListener("webglcontextlost", function (e) { e.preventDefault(); lite() });
        hero.classList.add("mc-gl");
      } catch (e) { gl = null }
    }
    if (!gl) lite();

    function mkTex(src, mip) {
      var t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src);
      if (mip) gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mip ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      return t;
    }
    /* fotos: lienzo cuadrado (potencia de 2) para tener mipmaps */
    function photo(i, cb) {
      var src = photos[i]; if (!src || !gl) return;
      if (tex[src]) { if (tex[src].t) cb && cb(tex[src]); return }
      var rec = tex[src] = { t: null, ia: 1 }, im = new Image(); im.decoding = "async";
      im.onload = function () {
        if (dead || !gl) return;
        var k = document.createElement("canvas"); k.width = k.height = S; k.getContext("2d").drawImage(im, 0, 0, S, S);
        rec.t = mkTex(k, true); rec.ia = im.naturalWidth / im.naturalHeight || 1; cb && cb(rec); kick();
      };
      im.onerror = function () { photos.splice(i, 1) };
      im.src = src;
    }
    function fit(ia) { var sa = W / H; return sa > ia ? [1, ia / sa, 0, .5 - .5 * ia / sa] : [sa / ia, 1, .5 - .5 * sa / ia, 0] }

    /* BODEGA: el texto se dibuja nítido y desenfocado; de ahí sale el relieve */
    function words() {
      if (!gl || !W) return;
      var w = Math.round(W * dpr), h = Math.round(H * dpr), a = document.createElement("canvas"); a.width = w; a.height = h;
      var x = a.getContext("2d"), m = W < 700, fs = Math.min(W * (m ? .27 : .24), H * (m ? .3 : .42)) * dpr, cy = h * (m ? .4 : .42);
      x.fillStyle = "#fff"; x.textAlign = "center"; x.textBaseline = "middle";
      x.font = "italic 500 " + fs + "px Cormorant, 'Times New Roman', serif";
      try { x.letterSpacing = (-.02 * fs) + "px" } catch (e) {}
      x.fillText(word, w / 2, cy);
      function soft(r) {
        var bl = document.createElement("canvas"); bl.width = w; bl.height = h; var y = bl.getContext("2d");
        if ("filter" in y) { y.filter = "blur(" + r + "px)"; y.drawImage(a, 0, 0) }
        else { y.shadowColor = "#fff"; y.shadowBlur = r * 2; y.shadowOffsetX = w; y.drawImage(a, -w, 0) }
        return bl;
      }
      if (TS) gl.deleteTexture(TS); if (TB) gl.deleteTexture(TB);
      /* dos desenfoques: el borde redondeado de la letra y el bulto suave alrededor */
      TS = mkTex(soft(Math.max(2, fs * .014)), false); TB = mkTex(soft(Math.max(4, fs * .04)), false);
    }

    function size() {
      var r = hero.getBoundingClientRect(); W = Math.max(1, r.width); H = Math.max(1, r.height);
      dpr = Math.min(window.devicePixelRatio || 1, 1.25);
      if (gl) { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); S = W * dpr > 1300 ? 2048 : 1024; words() }
      kick();
    }

    /* ondas y gotas */
    function drop(x, y, amp, delay) {
      var j = ri * 4; rip[j] = x * dpr; rip[j + 1] = (H - y) * dpr; rip[j + 2] = tm + (delay || 0); rip[j + 3] = amp;
      ri = (ri + 1) % N; busyUntil = Math.max(busyUntil, tm + (delay || 0) + 3.2); kick();
    }
    function loc(e) { var r = hero.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top] }
    function mv(e) {
      if (RED || !gl) return; var p = loc(e), now = performance.now();
      if (lastP) { var d = Math.hypot(p[0] - lastP[0], p[1] - lastP[1]); if (d < 16 || now - lastAt < 34) return; drop(p[0], p[1], Math.min(.016, .004 + d * .00012)) }
      lastP = p; lastAt = now;
    }
    function lv() { lastP = null }
    function dn(e) {
      if (RED || !gl || (e.target.closest && e.target.closest("a,button"))) return;
      var p = loc(e); drop(p[0], p[1], .05); drop(p[0], p[1], .022, .22);
    }
    hero.addEventListener("pointermove", mv, { passive: true });
    hero.addEventListener("pointerleave", lv);
    hero.addEventListener("pointerdown", dn);

    var io = new IntersectionObserver(function (en) { vis = en[0].isIntersecting; if (vis) kick() }); io.observe(hero);
    var ro = window.ResizeObserver ? new ResizeObserver(size) : null; if (ro) ro.observe(hero); else window.addEventListener("resize", size);
    var mo = new MutationObserver(kick); mo.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
    document.addEventListener("visibilitychange", kick);
    if (document.fonts && document.fonts.load) document.fonts.load("italic 500 100px Cormorant").then(function () { if (!dead) { words(); kick() } }, function () {});

    function kick() { if (!raf && !dead && gl) { last = 0; raf = requestAnimationFrame(frame) } }
    function frame(ts) {
      raf = 0; if (dead || !gl || !hero.isConnected) return;
      if (!vis || document.hidden || hero.offsetParent === null) return;
      var dt = last ? Math.min(.05, (ts - last) / 1000) : .016; last = ts;
      if (!RED) tm = (ts - t0) / 1000;
      var A = tex[photos[cur]];
      if (!A || !A.t) { photo(cur, function () { kick() }); return }
      /* las fotos del archivo se turnan con un fundido lento */
      if (!RED && photos.length > 1) {
        if (mx >= 1 && tm > nextSwap) { var n = (cur + 1) % photos.length, B = tex[photos[n]]; if (B && B.t) { texB = A; cur = n; mx = 0 } else photo(n); nextSwap = tm + SWAP }
        if (mx < 1) mx = Math.min(1, mx + dt / 2.4);
      }
      /* quieto, el metal se dibuja a 30 cuadros por segundo */
      var calm = tm > busyUntil && mx >= 1;
      if (!(calm && ts - lastDraw < 32)) { draw(tex[photos[cur]], texB || tex[photos[cur]]); lastDraw = ts }
      if (!RED) raf = requestAnimationFrame(frame);
    }
    function draw(A, B) {
      if (!TS) words(); if (!TS) return;
      for (var i = 0; i < N; i++) if (rip[i * 4 + 3] > 0 && tm - rip[i * 4 + 2] > 3.6) rip[i * 4 + 3] = 0;
      var cs = getComputedStyle(document.body), bg = rgb(cs.backgroundColor), lt = document.documentElement.getAttribute("data-theme") !== "dark";
      if (bg[0] + bg[1] + bg[2] === 0 && !/rgb\(0, 0, 0\)/.test(cs.backgroundColor)) bg = lt ? [.95, .95, .953] : [.05, .055, .063];
      gl.viewport(0, 0, cv.width, cv.height);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, A.t);
      gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, B.t);
      gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, TS);
      gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, TB);
      var fa = fit(A.ia), fb = fit(B.ia);
      gl.uniform4f(U.fa, fa[0], fa[1], fa[2], fa[3]); gl.uniform4f(U.fb, fb[0], fb[1], fb[2], fb[3]);
      gl.uniform4fv(U.rip, rip); gl.uniform2f(U.res, cv.width, cv.height);
      gl.uniform1f(U.tm, tm); gl.uniform1f(U.lt, lt ? 1 : 0); gl.uniform1f(U.mx, mx); gl.uniform3f(U.bg, bg[0], bg[1], bg[2]);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }

    size();
    photo(0, function () { if (!RED) { var r = hero.getBoundingClientRect(); drop(r.width / 2, r.height * .42, .04, .3) } kick() });
    photo(1);

    return {
      destroy: function () {
        dead = true; cancelAnimationFrame(raf); io.disconnect(); if (ro) ro.disconnect(); mo.disconnect();
        document.removeEventListener("visibilitychange", kick);
        if (gl) { var x = gl.getExtension("WEBGL_lose_context"); if (x) x.loseContext() }
      }
    };
  };
})();
