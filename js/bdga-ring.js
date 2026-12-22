/* Bodega · Motor de apps.
   1) Pantalla de encendido: un interruptor de cromo líquido que se desliza.
   2) El anillo: las apps son pantallas en un anillo que te rodea, vistas por un
      lente que se abomba, separa el color y se arrastra cuando el anillo gira.
   Todo se dibuja con WebGL. Sin WebGL, la página usa la cuadrícula de siempre. */
(function () {
  "use strict";
  var R = {}, S = null;
  var RM = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;

  function ctx(cv, o) { try { return cv.getContext("webgl", o) || cv.getContext("experimental-webgl", o) } catch (e) { return null } }
  R.ok = function () { if (R._ok == null) R._ok = !!ctx(document.createElement("canvas")); return R._ok };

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
    "uniform float rot,vel,N,P,W,H,tx,cy,dark,intro,lens,tm;uniform int taps;",
    "vec3 scene(vec2 s,float r){",
    " float dx=s.x*tx,y=(s.y+cy)*tx/sqrt(1.+dx*dx);",
    " float a=atan(dx)/P+r,k=floor(a+.5),f=a-k;",
    " vec2 q=vec2(f*P,y),hs=vec2(W*.5,H);float rd=.03;",
    " vec2 d=abs(q)-hs+rd;float sd=length(max(d,0.))+min(max(d.x,d.y),0.)-rd;",
    " float px=2.2*tx/res.x;float m=1.-smoothstep(-px,px,sd);",
    // sombra muy suave debajo de cada pantalla (se nota en claro)
    " vec2 d2=abs(q-vec2(0.,-.035))-hs+rd;float s2=length(max(d2,0.))+min(max(d2.x,d2.y),0.)-rd;",
    " float shd=(1.-smoothstep(0.,.16,s2))*mix(.16,.0,dark);",
    " vec3 b=bg*(1.-shd);",
    " if(m<=0.)return b;",
    " float id=mod(k,N);",
    " vec2 cl=vec2(mod(id,cells.x),floor(id/cells.x));",
    " vec2 uv=vec2(clamp(f*P/W+.5,.002,.998),clamp(.5-y/(2.*H),.002,.998));",
    " vec3 c=texture2D(T,(cl+uv)/cells).rgb;",
    // las pantallas de los lados se apagan un poco: el foco queda en la del centro
    " float fo=smoothstep(.15,1.2,abs(k-r));",
    " c=mix(c,mix(mix(c,bg,.32),c*.6,dark),fo);",
    // borde de vidrio
    " c+=(1.-smoothstep(0.,px*3.,abs(sd)))*.10;",
    " return mix(b,c,m);}",
    "float hs(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}",
    "void main(){",
    " vec2 s=v*2.-1.;s.y*=res.y/res.x;",
    " float av=min(abs(vel),1.),r2=dot(s,s);",
    " vec2 sb=s*(1.+(lens+av*.32)*r2);",
    " float ca=(.003+av*.05)*(.35+r2);",
    " vec3 col=vec3(0.);float n=0.;float j=hs(v*res)-.5;",
    " for(int i=0;i<7;i++){if(i>=taps)break;",
    "  float o=taps>1?((float(i)+j)/float(taps-1)-.5)*vel*.3:0.;",
    "  col.r+=scene(sb*(1.+ca),rot+o).r;col.g+=scene(sb,rot+o).g;col.b+=scene(sb*(1.-ca),rot+o).b;n+=1.;}",
    " col/=n;",
    " col*=1.-dark*.28*r2;",
    " col+=(hs(v*res+tm)-.5)*.035;",
    " gl_FragColor=vec4(mix(bg,col,intro),1.);}"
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
    X.innerHTML =
      '<canvas class="bxc" aria-hidden="true"></canvas>' +
      '<div class="bxhud"><span class="bxst"><i></i><span class="bxstt"></span></span>' +
      '<span class="bxnm"><b></b><em></em><s></s></span>' +
      '<button type="button" class="bxpw">' + PW + '</button></div>' +
      '<button type="button" class="bxar bxpv">' + CH(-1) + '</button><button type="button" class="bxar bxnx">' + CH(1) + '</button>' +
      '<div class="bxinfo"><div class="bxtk">' + A.map(function () { return "<i></i>" }).join("") + '</div>' +
      '<div class="bxti"></div><p class="bxmeta"><span><span class="bxsub"></span><span class="bxtag"></span></span><span class="bxlk"></span><button type="button" class="bxgo"><span></span>' + ARR + '</button></p>' +
      '<p class="bxhint"></p></div>' +
      '<ul class="bxsr"></ul>' +
      '<div class="bxeng"><img class="bxebg" alt="" src="img/r1-29.jpg" decoding="async"><div class="bxesh"></div>' +
      '<div class="bxein"><p class="bxek"></p><h2 class="bxeh"></h2>' +
      '<div class="bxsw"><span class="bxsf"></span><span class="bxsl"></span>' +
      '<button type="button" class="bxkn"><canvas></canvas><i class="bxb"><i></i></i></button></div>' +
      '<p class="bxes"><i></i><span></span><b></b></p></div></div>';
    C.innerHTML = ""; C.appendChild(X);
    var q = function (s) { return X.querySelector(s) };
    st.X = X; st.cv = q(".bxc");

    /* WebGL del anillo */
    var g = ctx(st.cv, { antialias: false, alpha: false, premultipliedAlpha: false, preserveDrawingBuffer: false });
    var U = program(g, RING_FS);
    var tex = g.createTexture(); g.bindTexture(g.TEXTURE_2D, tex);
    g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, 1, 1, 0, g.RGBA, g.UNSIGNED_BYTE, new Uint8Array([20, 20, 22, 255]));
    [g.TEXTURE_WRAP_S, g.TEXTURE_WRAP_T].forEach(function (k) { g.texParameteri(g.TEXTURE_2D, k, g.CLAMP_TO_EDGE) });
    g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, g.LINEAR); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MAG_FILTER, g.LINEAR);
    st.g = g; st.U = U;
    var P = Math.PI * 2 / 10, Wd = P * .9; st.P = P; st.W = Wd;

    /* Portadas: se cargan una vez y se arman en una sola textura */
    var imgs = A.map(function (a) { var im = new Image(); im.decoding = "async"; im.src = a.cover; return im }), done = 0;
    function prog() {
      done = imgs.filter(function (im) { return im.complete }).length;
      var b = q(".bxes b"); if (b) b.textContent = Math.round(done / N * 100) + "%";
      if (done === N && !st.ready) { st.ready = true; X.classList.add("ld"); atlas(); kick(); if (st.wantOn) power(true) }
    }
    imgs.forEach(function (im) { if (im.complete) return; im.onload = im.onerror = prog }); setTimeout(prog, 0);

    function atlas() {
      if (!st.ready || !st.pa) return;
      var cols = 2, rows = Math.ceil(N / cols), cw = 1024, chh = Math.round(cw / st.pa);
      var c = document.createElement("canvas"); c.width = cw * cols; c.height = chh * rows;
      var x = c.getContext("2d"); x.fillStyle = "#141416"; x.fillRect(0, 0, c.width, c.height);
      imgs.forEach(function (im, i) {
        if (!im.naturalWidth) return;
        var ox = (i % cols) * cw, oy = Math.floor(i / cols) * chh, s = Math.max(cw / im.naturalWidth, chh / im.naturalHeight);
        var w = im.naturalWidth * s, h = im.naturalHeight * s;
        x.save(); x.beginPath(); x.rect(ox, oy, cw, chh); x.clip(); x.drawImage(im, ox + (cw - w) / 2, oy + (chh - h) / 2, w, h); x.restore();
      });
      g.bindTexture(g.TEXTURE_2D, tex); g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, g.RGBA, g.UNSIGNED_BYTE, c);
      g.uniform2f(U("cells"), cols, rows); kick();
    }

    /* Tamaño: el escenario llena la pantalla debajo del encabezado */
    function size() {
      var hd = document.querySelector(".hd"), hb = hd ? Math.max(0, hd.getBoundingClientRect().height) : 68;
      X.style.setProperty("--hdh", hb + "px");
      var w = st.cv.clientWidth, h = st.cv.clientHeight; if (!w || !h) return;
      var dpr = Math.min(window.devicePixelRatio || 1, 1.75);
      st.cv.width = Math.round(w * dpr); st.cv.height = Math.round(h * dpr);
      g.viewport(0, 0, st.cv.width, st.cv.height);
      var asp = w / h, wide = asp > 1.05, pa = wide ? 1.5 : 1.25;
      var Hh = Wd / (2 * pa), half = Math.tan(Wd / 2);
      var tx = half / (wide ? .5 : .78);
      var maxY = (h / w) * (wide ? .58 : .5); if (Hh / tx > maxY) tx = Hh / maxY;
      st.tx = tx; st.H = Hh; st.cy = -(h / w) * (wide ? .15 : .15);
      if (pa !== st.pa) { st.pa = pa; atlas() }
      g.uniform2f(U("res"), st.cv.width, st.cv.height);
      kick();
    }
    st.size = size;
    if (window.MutationObserver) { st.mo = new MutationObserver(kick); st.mo.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] }) }
    if (window.ResizeObserver) { st.ro = new ResizeObserver(size); st.ro.observe(X) } else window.addEventListener("resize", size);

    /* Qué pantalla hay debajo del puntero (la misma cuenta del shader) */
    function hit(cx, cy) {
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
      var bg = rgb(getComputedStyle(document.body).backgroundColor), dark = document.documentElement.getAttribute("data-theme") === "dark" ? 1 : 0;
      var vel = RM ? 0 : Math.max(-1, Math.min(1, st.vs * 4.5)), taps = Math.abs(vel) < .02 ? 1 : Math.abs(vel) < .25 ? 4 : 7;
      g.uniform1f(U("rot"), st.rot); g.uniform1f(U("vel"), vel); g.uniform1i(U("taps"), taps);
      g.uniform1f(U("N"), N); g.uniform1f(U("P"), P); g.uniform1f(U("W"), Wd); g.uniform1f(U("H"), st.H || .25);
      g.uniform1f(U("tx"), st.tx || .7); g.uniform1f(U("cy"), st.cy || 0); g.uniform3f(U("bg"), bg[0], bg[1], bg[2]);
      g.uniform1f(U("dark"), dark); g.uniform1f(U("intro"), 1 - Math.pow(1 - st.intro, 3)); g.uniform1f(U("lens"), RM ? 0 : .1);
      g.uniform1f(U("tm"), (ts % 1000) * .37); g.uniform1i(U("T"), 0);
      g.drawArrays(g.TRIANGLE_STRIP, 0, 4);
      var i = md(Math.round(st.rot), N); if (i !== st.idx) show(i, st.idx < 0 ? 0 : (Math.round(st.rot) > st.lastK ? 1 : -1));
      st.lastK = Math.round(st.rot);
      var moving = st.drag || Math.abs(st.tgt - st.rot) > 1e-4 || Math.abs(st.vs) > 1e-4 || st.intro < 1;
      if (moving) st.raf = requestAnimationFrame(frame);
    }
    function go(k) { st.tgt = k; kick() }
    function step(d) { go(Math.round(st.tgt) + d) }

    /* Textos de abajo: el título rueda hacia arriba o hacia abajo */
    function show(i, dir) {
      st.idx = i; var a = st.o.apps[i]; ss("bc-ring", a.id);
      var ti = q(".bxti"), h = el("h2", "bxt" + (dir ? (dir > 0 ? " in1" : " in0") : ""), esc(a.title));
      [].forEach.call(ti.children, function (o) { o.className = "bxt " + (dir > 0 ? "out1" : "out0"); setTimeout(function () { if (o.parentNode) o.parentNode.removeChild(o) }, 700) });
      ti.appendChild(h);
      q(".bxsub").textContent = pad(i) + " / " + pad(N - 1) + " · " + a.sub; q(".bxtag").textContent = a.tag ? " · " + a.tag : "";
      q(".bxlk").textContent = a.lock || ""; q(".bxlk").hidden = !a.lock;
      q(".bxnm b").textContent = a.title; q(".bxnm em").textContent = pad(i) + "/" + pad(N - 1);
      q(".bxnm s").style.setProperty("--p", ((i + 1) / N).toFixed(3));
      [].forEach.call(q(".bxtk").children, function (b, j) { b.className = j === i ? "on" : "" });
      q(".bxgo").setAttribute("aria-label", st.o.t("Launch") + ": " + a.title);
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
    q(".bxgo").onclick = function () { open(Math.round(st.rot)) };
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
    q(".bxgo span").textContent = t("Launch");
    q(".bxhint").textContent = t("Drag, scroll or use the arrows");
    q(".bxek").textContent = "Bodega Collective — " + t("App engine");
    q(".bxeh").textContent = t("Start the engine.");
    q(".bxsl").textContent = t("Slide to start");
    q(".bxkn").setAttribute("aria-label", t("Slide to start"));
    q(".bxes span").textContent = t("Loading apps") + " · " + A.length;
    q(".bxsr").innerHTML = A.map(function (a, i) { return '<li><button type="button" data-i="' + i + '">' + esc(t("Launch") + ": " + a.title) + (a.lock ? " (" + esc(a.lock) + ")" : "") + '</button></li>' }).join("");
    var tk = q(".bxtk"); [].forEach.call(tk.children, function (b, i) { b.title = A[i].title });
    if (st.idx >= 0) { st.idx = -1; q(".bxti").innerHTML = ""; st.kick() }
  }

  /* Se llama cada vez que se entra a Interactivo (y al cambiar idioma o sesión). */
  R.mount = function (C, o) {
    if (S && S.C === C && S.X.isConnected && S.o.apps.length === o.apps.length && S.o.apps.every(function (a, i) { return a.id === o.apps[i].id })) {
      S.o = o; labels(S); S.size(); S.kick(); if (!S.on) S.X.classList.add("eng");
      return true;
    }
    if (S) { if (S.ro) S.ro.disconnect(); if (S.mo) S.mo.disconnect(); document.removeEventListener("keydown", S.key); S = null }
    try { S = build(C, o); return true } catch (e) { try { console.warn("BDGA ring", e) } catch (_) {} S = null; return false }
  };
  window.BDGARing = R;
})();
