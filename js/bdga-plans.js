/* Bodega · Planes de la membresía (/membership).
   Las cartas de los planes van en fila con perspectiva: la del centro al frente y las vecinas
   atrás, más chicas y difuminadas. Se cambian arrastrando, con la rueda (de lado), las flechas
   del teclado, los puntos o con un clic en una vecina.
   Dentro de cada carta hay un líquido de cromo (el mismo metal del interruptor de Interactivo),
   en un gris distinto por plan (plata clara, acero y grafito). Su nivel es la parte de las apps que abre el plan: sube al entrar,
   se mece al pasar de una carta a otra y se levanta un poco bajo el cursor.
   Un solo contexto WebGL dibuja los líquidos y copia cada uno al lienzo de su carta.
   Sin WebGL el líquido es un degradado con CSS. Con «reducir movimiento» queda quieto.
   Uso: var p = BDGAPlans.mount(stage, {start: 1, onChange: function (i) {}});
        p.go(i); p.levels() (relee data-lv de cada carta); p.index(). */
(function () {
  "use strict";
  var P = window.BDGAPlans = {};
  var MM = function (q) { return !!(window.matchMedia && matchMedia(q).matches) };
  var RM = MM("(prefers-reduced-motion: reduce)");
  var FINE = MM("(hover: hover) and (pointer: fine)");
  var D = document;

  /* nivel visible del líquido: la superficie nunca tapa el texto de arriba */
  function vis(f) { return .26 + .24 * Math.max(0, Math.min(1, f)) }
  function clamp(x, a, b) { return x < a ? a : x > b ? b : x }

  /* ---------- WebGL: un contexto para todas las cartas ---------- */
  var VS = "attribute vec2 p;varying vec2 v;void main(){v=p*.5+.5;gl_Position=vec4(p,0.,1.);}";
  var FS = [
    "precision highp float;varying vec2 v;",
    "uniform vec2 res;uniform float tm,lvl,tilt,wob,seed,hp,hx;uniform vec3 tint;",
    "float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}",
    "float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}",
    "float fb(vec2 p){float s=0.,a=.5;for(int i=0;i<4;i++){s+=a*n(p);p=p*2.03+1.7;a*=.5;}return s;}",
    // superficie de adelante: olas lentas, inclinación al mecerse y una loma bajo el cursor
    "float sf(float x){float a=.011+.024*wob;",
    " return lvl+tilt*(x-.5)+a*sin(x*5.3+tm*1.1+seed)+a*.55*sin(x*11.7-tm*1.7+seed*2.3)+.007*sin(x*2.2-tm*.6+seed*.7)",
    "  +hp*.03*exp(-pow((x-hx)*5.5,2.));}",
    // capa de atrás, translúcida y un poco más alta (como en el referente)
    "float sb(float x){return lvl+.03-tilt*(x-.5)*.6+(.013+.018*wob)*sin(x*4.1-tm*.8+seed*3.1)+.009*sin(x*8.3+tm*1.3+seed);}",
    "void main(){",
    " vec2 u=v;float px=1./res.y;float as=res.x/res.y;",
    " float s=sf(u.x),d=s-u.y,dB=sb(u.x)-u.y;",
    // el metal: un relieve suave que fluye despacio; cada punto refleja el estudio de cromo
    " float tt=tm*.11+seed*7.;vec2 p=vec2(u.x*as,u.y)*2.1;",
    " vec2 w=p+.6*vec2(fb(p*.8+vec2(tt,0.)),fb(p*.8-vec2(0.,tt)+3.1))*(1.+wob*.5);",
    " vec2 o=vec2(tt*.5,-tt*.3);float h0=fb(w+o),hx=fb(w+o+vec2(.03,0.)),hy=fb(w+o+vec2(0.,.03));",
    " vec2 gr=vec2(hx-h0,hy-h0)/.03;",
    " float fac=exp(-max(d,0.)*res.y/34.);",
    " float sl=(sf(u.x+.01)-sf(u.x-.01))/.02;",
    " vec3 N=normalize(vec3(-gr*.3+vec2(-sl*fac*.9,0.),1.)+vec3(0.,fac*.85,0.));",
    " vec3 r=reflect(vec3(0.,0.,-1.),N);",
    " float dep=clamp(d/max(s,.05),0.,1.);",
    " float y=r.y*1.15+.16-dep*.42;",
    " float sky=smoothstep(.0,.4,y);float c0=mix(.1,.96,sky);",
    " c0=mix(c0,.34,smoothstep(0.,-.5,y));c0*=1.-.62*exp(-y*y*70.);",
    " c0+=.55*exp(-pow((r.x-.32+.1*sin(tm*.2+seed))*5.,2.))*smoothstep(-.1,.4,y);",
    " vec3 c=c0*tint;",
    " c+=pow(max(dot(N,normalize(vec3(-.4,.6,1.))),0.),60.)*.5;",
    " c+=fac*.16*mix(vec3(1.),tint,.3);",
    // más oscuro hacia el fondo: el texto blanco de abajo siempre se lee
    " c*=mix(.34,1.,smoothstep(0.,.66,u.y/max(s,.05)))*mix(.4,1.,smoothstep(.04,.34,u.y));",
    // gotas que suben
    " float bub=0.;",
    " for(int i=0;i<5;i++){float fi=float(i);float r1=h(vec2(fi,seed)),r2=h(vec2(seed,fi+.5)),r3=h(vec2(fi*.7,seed+3.));",
    "  float yy=fract(r3+tm*(.02+.03*r2))*(s-.03);float xx=.1+.8*r1+.015*sin(tm*1.3+fi);",
    "  float rr=(2.+4.5*r2)*px;float dd=length((u-vec2(xx,yy))*vec2(as,1.));",
    "  bub+=smoothstep(1.2*px,0.,abs(dd-rr))*.38*smoothstep(0.,.1,yy)*smoothstep(0.,.05,s-.03-yy);}",
    " c+=bub;",
    " float A=smoothstep(-px,px,d);",
    " vec3 cb=mix(tint,vec3(1.),.35)*(.6+.2*h0);",
    " float AB=smoothstep(-px,px,dB)*(1.-A)*.3;",
    " float al=A+AB;vec3 col=al>0.?(c*A+cb*AB)/al:vec3(0.);",
    // filo de luz en la superficie y uno más tenue en la capa de atrás
    " float rim=exp(-pow(d/(1.3*px),2.));float rb=exp(-pow(dB/(1.1*px),2.))*(1.-A)*.38;",
    " col=mix(col,vec3(1.),max(rim*.92,rb));al=max(al,max(rim*.92,rb));",
    " gl_FragColor=vec4(min(col,vec3(1.)),al);}"
  ].join("\n");

  var G = { cv: null, g: null, U: null, buf: null, lost: false, tried: false };
  function glUp() {
    if (G.tried) return !!G.g && !G.lost;
    G.tried = true;
    var cv = G.cv = D.createElement("canvas");
    try { G.g = cv.getContext("webgl", { alpha: true, premultipliedAlpha: false, antialias: false, preserveDrawingBuffer: false }) } catch (e) { G.g = null }
    if (!G.g) return false;
    cv.addEventListener("webglcontextlost", function (e) { e.preventDefault(); G.lost = true }, false);
    cv.addEventListener("webglcontextrestored", function () { G.lost = false; try { build() } catch (e) { G.g = null } live.forEach(function (s) { s.kick() }) }, false);
    try { build() } catch (e) { if (window.console) console.warn("plans", e); G.g = null; return false }
    return true;
  }
  function build() {
    var g = G.g;
    function sh(t, s) { var o = g.createShader(t); g.shaderSource(o, s); g.compileShader(o); if (!g.getShaderParameter(o, g.COMPILE_STATUS)) throw new Error(g.getShaderInfoLog(o)); return o }
    var p = g.createProgram(); g.attachShader(p, sh(g.VERTEX_SHADER, VS)); g.attachShader(p, sh(g.FRAGMENT_SHADER, FS)); g.linkProgram(p);
    if (!g.getProgramParameter(p, g.LINK_STATUS)) throw new Error(g.getProgramInfoLog(p));
    var L = {};
    G.U = { p: p, a: g.getAttribLocation(p, "p"), u: function (n) { return n in L ? L[n] : (L[n] = g.getUniformLocation(p, n)) } };
    G.buf = g.createBuffer(); g.bindBuffer(g.ARRAY_BUFFER, G.buf); g.bufferData(g.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), g.STATIC_DRAW);
  }
  /* dibuja el líquido de una carta y lo copia a su lienzo 2D */
  function paint(k, tm) {
    var g = G.g, U = G.U, w = k.cv.width, h = k.cv.height;
    if (!g || G.lost || !w || !h) return false;
    if (G.cv.width < w) G.cv.width = w; if (G.cv.height < h) G.cv.height = h;
    g.viewport(0, 0, w, h); g.useProgram(U.p);
    g.bindBuffer(g.ARRAY_BUFFER, G.buf); g.enableVertexAttribArray(U.a); g.vertexAttribPointer(U.a, 2, g.FLOAT, false, 0, 0);
    g.uniform2f(U.u("res"), w, h); g.uniform1f(U.u("tm"), tm); g.uniform1f(U.u("lvl"), k.lvl);
    g.uniform1f(U.u("tilt"), k.tilt); g.uniform1f(U.u("wob"), k.wob); g.uniform1f(U.u("seed"), k.seed);
    g.uniform1f(U.u("hp"), k.hp); g.uniform1f(U.u("hx"), k.hx); g.uniform3f(U.u("tint"), k.tint[0], k.tint[1], k.tint[2]);
    g.clearColor(0, 0, 0, 0); g.clear(g.COLOR_BUFFER_BIT);
    g.drawArrays(g.TRIANGLE_STRIP, 0, 4);
    var c = k.c2; c.globalCompositeOperation = "copy"; c.drawImage(G.cv, 0, G.cv.height - h, w, h, 0, 0, w, h); c.globalCompositeOperation = "source-over";
    return true;
  }

  var live = [];

  P.mount = function (stage, o) {
    o = o || {};
    live = live.filter(function (s) { if (s.stage.isConnected && s.stage !== stage) return true; s.dispose(); return false });
    var cards = [].slice.call(stage.querySelectorAll(".pl-card")), N = cards.length;
    var gl = glUp();
    var st = {
      stage: stage, pos: clamp(o.start || 0, 0, N - 1), tgt: clamp(o.start || 0, 0, N - 1), vel: 0, drag: null, raf: 0, last: 0,
      idx: -1, W: 0, H: 0, frame: 0, seen: false, hov: null, moved: false, wheel: 0, wlock: 0, t0: performance.now(), offs: [], dead: false
    };
    /* escuchas fuera de la carta: se quitan cuando la página se vuelve a dibujar */
    function on(t, ev, fn, op) { t.addEventListener(ev, fn, op); st.offs.push(function () { t.removeEventListener(ev, fn, op) }) }
    st.dispose = function () { if (st.dead) return; st.dead = true; if (st.raf) cancelAnimationFrame(st.raf); st.raf = 0; st.offs.forEach(function (f) { f() }); st.offs = [] };
    var K = cards.map(function (el, i) {
      var t = (el.dataset.tint || "1,1,1").split(",").map(parseFloat), cv = el.querySelector(".pl-liq");
      return { el: el, i: i, cv: cv, c2: gl && cv ? cv.getContext("2d") : null, tint: t, seed: 1.7 + i * 2.31, lvl: RM ? vis(+el.dataset.lv || 0) : .02, lv: 0,
        tg: vis(+el.dataset.lv || 0), tilt: 0, tv: 0, wob: RM ? 0 : .8, hp: 0, hx: .5, tx: 0, ty: 0, sig: "" };
    });
    stage.classList.toggle("pl-gl", !!gl);
    K.forEach(function (k) { k.el.style.setProperty("--lv", (k.tg * 100).toFixed(1) + "%") });

    function size() {
      var r = cards[0] && cards[0].getBoundingClientRect(), dp = Math.min(window.devicePixelRatio || 1, 1.5);
      st.W = cards[0] ? cards[0].offsetWidth : 0; st.H = cards[0] ? cards[0].offsetHeight : 0;
      if (gl) K.forEach(function (k) { var w = Math.round(st.W * dp), h = Math.round(st.H * dp); if (k.cv.width !== w || k.cv.height !== h) { k.cv.width = w; k.cv.height = h } });
      return r;
    }
    size();

    /* coloca cada carta según su distancia al centro */
    function place() {
      var light = D.documentElement.getAttribute("data-theme") !== "dark", gap = st.W * (FINE ? .96 : .9);
      K.forEach(function (k) {
        var d = k.i - st.pos, ad = Math.abs(d), near = Math.max(0, 1 - ad * 2);
        var x = d * gap, z = -Math.min(ad, 2) * 140, ry = clamp(-d * 9, -14, 14), sc = 1 - Math.min(ad, 1.6) * .1;
        var op = ad <= 1 ? 1 - ad * (light ? .3 : .12) : Math.max(0, (light ? .7 : .88) - (ad - 1) * 1.4);
        var bl = Math.min(ad, 1.3) * 5.5, br = light ? 1 : 1 - Math.min(ad, 1) * .38;
        var rx = k.ty * near, ryh = k.tx * near;
        var sig = [x.toFixed(1), z.toFixed(1), (ry + ryh).toFixed(2), rx.toFixed(2), sc.toFixed(3), op.toFixed(3), bl.toFixed(2), br.toFixed(3)].join();
        if (sig === k.sig) return; k.sig = sig;
        k.el.style.transform = "translate3d(" + x.toFixed(1) + "px,0," + z.toFixed(1) + "px) rotateY(" + (ry + ryh).toFixed(2) + "deg) rotateX(" + rx.toFixed(2) + "deg) scale(" + sc.toFixed(3) + ")";
        k.el.style.opacity = op.toFixed(3);
        k.el.style.filter = bl > .05 || br < .999 ? "blur(" + bl.toFixed(2) + "px) brightness(" + br.toFixed(3) + ")" : "none";
        k.el.style.zIndex = String(100 - Math.round(ad * 10));
        k.el.style.visibility = op < .01 ? "hidden" : "visible";
      });
      var i = Math.round(clamp(st.pos, 0, N - 1));
      if (i !== st.idx) {
        st.idx = i;
        K.forEach(function (k) {
          var on = k.i === i; k.el.classList.toggle("on", on); k.el.setAttribute("aria-hidden", on ? "false" : "true");
          k.el.querySelectorAll("button,a").forEach(function (b) { b.tabIndex = on ? 0 : -1 });
        });
        if (o.onChange) try { o.onChange(i) } catch (e) {}
      }
    }

    function visible() { return stage.isConnected && stage.offsetParent !== null && !D.hidden && st.seen }
    function frame(ts) {
      st.raf = 0; if (!visible()) { st.last = 0; return }
      var dt = st.last ? Math.min(.05, (ts - st.last) / 1000) : 1 / 60; st.last = ts; st.frame++;
      var pp = st.pos;
      if (!st.drag) {
        if (RM) { st.pos = st.tgt; st.vel = 0 }
        else { st.vel += ((st.tgt - st.pos) * 90 - st.vel * 17) * dt; st.pos += st.vel * dt; if (Math.abs(st.tgt - st.pos) < .0005 && Math.abs(st.vel) < .002) { st.pos = st.tgt; st.vel = 0 } }
      }
      var vp = (st.pos - pp) / dt, busy = !RM;
      K.forEach(function (k) {
        if (RM) { k.lvl = k.tg; k.tilt = 0; k.wob = 0; k.hp = 0; return }
        k.lv += ((k.tg - k.lvl) * 26 - k.lv * 6) * dt; k.lvl += k.lv * dt;
        var tt = clamp(-vp * .05, -.1, .1);
        k.tv += ((tt - k.tilt) * 70 - k.tv * 4.2) * dt; k.tilt += k.tv * dt;
        k.wob += (Math.min(1, Math.abs(vp) * .5 + (k.el.classList.contains("on") && st.hov ? .35 : 0)) - k.wob) * Math.min(1, dt * 2.2);
        var hot = st.hov && k.i === st.idx;
        k.hp += ((hot ? 1 : 0) - k.hp) * Math.min(1, dt * 4); if (hot) k.hx += (st.hov.x - k.hx) * Math.min(1, dt * 8);
        var tx = hot && !st.drag ? (st.hov.x - .5) * 7 : 0, ty = hot && !st.drag ? -(st.hov.y - .5) * 6 : 0;
        k.tx += (tx - k.tx) * Math.min(1, dt * 6); k.ty += (ty - k.ty) * Math.min(1, dt * 6);
      });
      place();
      if (gl) {
        var tm = RM ? 3 : (performance.now() - st.t0) / 1000;
        K.forEach(function (k) {
          var ad = Math.abs(k.i - st.pos); if (ad > 1.6) return;
          if (!RM && ad > .5 && st.frame % 2) return; // las vecinas, a medio ritmo
          paint(k, tm);
        });
      }
      if (busy) st.raf = requestAnimationFrame(frame);
    }
    function kick() { if (!st.raf && !st.dead) st.raf = requestAnimationFrame(frame) }
    st.kick = kick;

    function go(i) { st.tgt = clamp(Math.round(i), 0, N - 1); kick() }

    /* arrastrar */
    stage.addEventListener("pointerdown", function (e) {
      if (e.button !== 0 || e.target.closest(".pl-cta") && e.target.closest(".pl-card.on")) return;
      st.drag = { x: e.clientX, y: e.clientY, p: st.pos, t: performance.now(), lx: e.clientX, lt: performance.now(), v: 0, id: e.pointerId, live: false };
      st.moved = false;
    });
    on(window, "pointermove", function (e) {
      var g = st.drag;
      if (g && e.pointerId === g.id) {
        var dx = e.clientX - g.x;
        if (!g.live) { if (Math.abs(dx) < 6) return; if (Math.abs(e.clientY - g.y) > Math.abs(dx)) { st.drag = null; return } g.live = true; st.moved = true; stage.classList.add("drag"); try { stage.setPointerCapture(e.pointerId) } catch (x) {} }
        var p = g.p - dx / (st.W * .96 || 1);
        if (p < 0) p = p * .3; if (p > N - 1) p = N - 1 + (p - N + 1) * .3; // resistencia en los bordes
        var now = performance.now(), dtt = Math.max(1, now - g.lt);
        g.v = g.v * .6 + (-(e.clientX - g.lx) / (st.W * .96 || 1)) / (dtt / 1000) * .4; g.lx = e.clientX; g.lt = now;
        st.pos = p; kick();
      }
      if (FINE && !st.drag) {
        var c = K[st.idx] && K[st.idx].el, r = c && c.getBoundingClientRect();
        if (r && e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom) { st.hov = { x: (e.clientX - r.left) / r.width, y: (e.clientY - r.top) / r.height }; kick() }
        else if (st.hov) { st.hov = null; kick() }
      }
    });
    function up(e) {
      var g = st.drag; if (!g || e.pointerId !== g.id) return; st.drag = null; stage.classList.remove("drag");
      if (!g.live) return;
      st.vel = 0; go(st.pos + clamp(g.v * .18, -1, 1));
    }
    on(window, "pointerup", up); on(window, "pointercancel", up);
    stage.addEventListener("pointerleave", function () { if (st.hov) { st.hov = null; kick() } });
    /* un clic en una vecina la trae al centro; tras arrastrar, el clic no cuenta */
    stage.addEventListener("click", function (e) {
      if (st.moved) { e.preventDefault(); e.stopPropagation(); st.moved = false; return }
      var c = e.target.closest(".pl-card"); if (!c) return;
      var i = +c.dataset.i; if (i !== st.idx) { e.preventDefault(); e.stopPropagation(); go(i) }
    }, true);
    /* rueda de lado (trackpad): una carta por gesto */
    stage.addEventListener("wheel", function (e) {
      if (Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return;
      e.preventDefault(); var now = performance.now(); if (now < st.wlock) return;
      st.wheel += e.deltaX; if (Math.abs(st.wheel) > 40) { go(st.idx + (st.wheel > 0 ? 1 : -1)); st.wheel = 0; st.wlock = now + 420 }
    }, { passive: false });
    /* teclado: flechas con la página a la vista, salvo en campos o con un panel abierto */
    function key(e) {
      if (stage.offsetParent === null || e.altKey || e.ctrlKey || e.metaKey) return;
      if (/^(INPUT|TEXTAREA|SELECT)$/.test((e.target || {}).tagName || "") || (e.target && e.target.isContentEditable)) return;
      if (D.querySelector(".bm-ov:not([hidden])") || D.body.classList.contains("lock")) return;
      if (e.key === "ArrowLeft") { e.preventDefault(); go(st.idx - 1) } else if (e.key === "ArrowRight") { e.preventDefault(); go(st.idx + 1) }
    }
    on(window, "keydown", key);

    var obs = [];
    if (window.ResizeObserver) { obs.push(new ResizeObserver(function () { size(); K.forEach(function (k) { k.sig = "" }); kick() })); obs[0].observe(stage) }
    else on(window, "resize", function () { size(); kick() });
    if ("IntersectionObserver" in window) { var io = new IntersectionObserver(function (es) { st.seen = es[es.length - 1].isIntersecting; if (st.seen) kick() }); io.observe(stage); obs.push(io) }
    else st.seen = true;
    on(D, "visibilitychange", function () { if (!D.hidden) kick() });
    var mo = new MutationObserver(function () { K.forEach(function (k) { k.sig = "" }); kick() }); mo.observe(D.documentElement, { attributes: true, attributeFilter: ["data-theme"] }); obs.push(mo);
    st.offs.push(function () { obs.forEach(function (x) { x.disconnect() }) });

    st.idx = -1; place(); kick();
    var api = {
      go: go,
      index: function () { return st.idx },
      levels: function () { K.forEach(function (k) { k.tg = vis(+k.el.dataset.lv || 0); k.el.style.setProperty("--lv", (k.tg * 100).toFixed(1) + "%") }); kick() },
      kick: kick
    };
    live.push(st);
    return api;
  };
})();
