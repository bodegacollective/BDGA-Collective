/* Bodega Collective · cuentas y membresía (Supabase)
 *
 * - Las apps NO están en este sitio público: viven en el bucket privado "apps"
 *   de Supabase y solo se descargan con sesión iniciada y permiso:
 *     sampler  → cualquier cuenta (gratis)
 *     el resto → membresía activa (30.000 COP / mes) o admin
 *   La regla vive en la base de datos (storage policy + can_open_app), no aquí.
 * - El botón de cuenta del encabezado abre este panel: entrar, crear cuenta,
 *   recuperar contraseña, ver la membresía y, para admins, el panel de membresías.
 */
(function () {
  "use strict";
  var C = window.BDGA_CONFIG || {};
  if (!window.supabase || !C.supabaseUrl) { console.warn("BDGA: falta Supabase"); return; }

  var sb = window.supabase.createClient(C.supabaseUrl, C.supabaseKey, {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, flowType: "pkce" }
  });

  var session = null, access = null, cache = {}, pending = null, shown = null, opening = null, view = "signin", msg = null, busy = false, adminQ = "", adminRows = null, armed = null;
  /* Vendedores (cada uno con su cuenta Wompi) y comisiones de Bodega. */
  var sellers = null, sellersP = null, sellerRows = null, sellerEd = null, commMonth = null, commRows = null, commOpen = null;

  /* ── Idioma ── */
  function es() { try { return String(window.lang || document.documentElement.lang || "en").slice(0, 2) === "es"; } catch (e) { return false; } }
  function T(en, sp) { return es() ? sp : en; }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function fmtDate(d) { try { return new Date(d).toLocaleDateString(es() ? "es-CO" : "en-US", { year: "numeric", month: "long", day: "numeric" }); } catch (e) { return String(d); } }
  var PRICE = C.price || "30.000 COP";
  /* Pagos con Wompi: precio y estado vienen de la base (pay_public_info). */
  var pay = null, payCfg = null, payRef = null, payTries = 0;
  var WEBHOOK = C.supabaseUrl + "/functions/v1/wompi-webhook";
  function cop(n) { return Number(n || 0).toLocaleString("es-CO") + " COP"; }
  async function loadPay() {
    var r = await sb.rpc("pay_public_info");
    if (!r.error && r.data) { pay = r.data; PRICE = cop(pay.membership_price); }
    return pay;
  }
  function payOn() { return !!(pay && pay.enabled); }
  function loadSellers() {
    if (!sellersP) sellersP = sb.rpc("shop_sellers_public").then(function (r) { sellers = r.error ? [] : (r.data || []); return sellers; }, function () { sellers = []; return sellers; });
    return sellersP;
  }
  /* Lleva al checkout de Wompi con lo que devolvió la base (monto y firma). */
  function goWompi(d) {
    var back = location.origin + "/?pago=" + encodeURIComponent(d.reference);
    var q = [["public-key", d.public_key], ["currency", d.currency], ["amount-in-cents", d.amount_cents], ["reference", d.reference],
             ["signature:integrity", d.signature], ["redirect-url", back]];
    var em = session && session.user && session.user.email; if (em) q.push(["customer-data:email", em]);
    location.href = "https://checkout.wompi.co/p/?" + q.map(function (x) { return encodeURIComponent(x[0]) + "=" + encodeURIComponent(x[1]); }).join("&");
  }
  async function payStart(fn, args) {
    if (!session) await refresh();
    if (!session) { show("signin"); throw new Error("sign_in_required"); }
    var r = await sb.rpc(fn, args || {});
    if (r.error) throw r.error;
    goWompi(r.data);
  }

  /* ── Estilos ── */
  var css = document.createElement("style");
  css.textContent = ".bm-ov{position:fixed;inset:0;z-index:2147483000;background:rgba(0,0,0,.55);-webkit-backdrop-filter:blur(8px);backdrop-filter:blur(8px);display:flex;align-items:center;justify-content:center;padding:16px;animation:bmFade .35s ease}.bm-ov[hidden]{display:none}.bm-p{--b:var(--bg,#fff);--i:var(--ink,#000);--l:var(--line,#dcdcdc);position:relative;width:min(470px,100%);max-height:calc(100vh - 32px);overflow:auto;background:var(--b);color:var(--i);border:1px solid var(--i);font:15px/1.5 \"Helvetica Neue\",Helvetica,Arial,sans-serif;animation:bmIn .7s cubic-bezier(.16,1,.3,1);box-shadow:0 40px 80px -30px rgba(0,0,0,.6)}.bm-p.art{width:min(960px,100%)}.bm-p.wide{width:min(820px,100%)}.bm-g{display:grid;grid-template-columns:1.05fr 1fr;min-height:min(620px,calc(100vh - 34px))}.bm-art{position:relative;overflow:hidden;background:#000;color:#fff;isolation:isolate;min-height:220px}.bm-art img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;object-position:50% 46%;z-index:-2}.bm-art:after{content:\"\";position:absolute;inset:0;z-index:-1;background:radial-gradient(ellipse at 50% 46%,rgba(0,0,0,0) 34%,rgba(0,0,0,.62) 100%),linear-gradient(0deg,rgba(0,0,0,.72),rgba(0,0,0,0) 46%)}.bm-top{position:absolute;left:clamp(16px,2vw,26px);right:clamp(16px,2vw,26px);top:clamp(14px,2vw,22px);display:flex;justify-content:space-between;gap:12px;font-size:13px;font-weight:700;letter-spacing:.04em}.bm-bot{position:absolute;left:clamp(16px,2vw,26px);right:clamp(16px,2vw,26px);bottom:clamp(16px,2vw,24px)}.bm-bot h3{font:800 clamp(24px,3vw,38px)/1 \"Arial Black\",\"Helvetica Neue\",Arial,sans-serif;letter-spacing:-.01em;margin:0}.bm-bot em{display:block;margin-top:6px;font:italic 400 clamp(16px,1.6vw,21px)/1.15 \"Times New Roman\",Times,serif;letter-spacing:.03em}.bm-body{padding:clamp(26px,3.6vw,46px);display:flex;flex-direction:column;justify-content:center;min-width:0}.bm-k{font-size:12px;font-weight:700;letter-spacing:.1em;text-transform:uppercase;opacity:.55;margin:0 0 14px}.bm-p h2{font:800 clamp(30px,3.8vw,46px)/.95 \"Arial Black\",\"Helvetica Neue\",Arial,sans-serif;letter-spacing:-.02em;text-transform:uppercase;margin:0 0 10px;overflow-wrap:anywhere}.bm-sub{font:italic 400 clamp(18px,1.9vw,23px)/1.2 \"Times New Roman\",Times,serif;letter-spacing:.02em;margin:0 0 6px;overflow-wrap:anywhere}.bm-p p{margin:8px 0;opacity:.72}.bm-p p b{font-weight:700}.bm-tabs{display:flex;gap:24px;border-bottom:1px solid var(--l);margin:18px 0 4px}.bm-tabs button{background:none;border:0;border-bottom:2px solid transparent;margin-bottom:-1px;padding:0 0 10px;color:var(--i);font:700 12px/1 \"Helvetica Neue\",Helvetica,Arial,sans-serif;letter-spacing:.1em;text-transform:uppercase;opacity:.4;cursor:pointer;transition:opacity .25s,border-color .25s}.bm-tabs button:hover{opacity:.8}.bm-tabs button.on{opacity:1;border-color:var(--i)}.bm-p label{display:block;font-size:11px;font-weight:700;letter-spacing:.1em;text-transform:uppercase;margin:20px 0 2px;opacity:.55}.bm-p input{display:block;width:100%;box-sizing:border-box;height:44px;padding:0;font:17px \"Helvetica Neue\",Helvetica,Arial,sans-serif;background:transparent;color:var(--i);border:0;border-bottom:1px solid var(--l);border-radius:0;transition:border-color .25s}.bm-p input:focus{outline:none;border-bottom-color:var(--i)}.bm-p input::placeholder{color:var(--i);opacity:.35}.bm-b{display:flex;align-items:center;justify-content:space-between;gap:14px;width:100%;min-height:54px;padding:0 20px;margin:24px 0 0;border:1px solid var(--i);background:var(--i);color:var(--b);font:700 13px/1 \"Helvetica Neue\",Helvetica,Arial,sans-serif;letter-spacing:.12em;text-transform:uppercase;text-align:left;cursor:pointer;transition:background .25s,color .25s}.bm-b:hover:not(:disabled){background:var(--b);color:var(--i)}.bm-b svg{flex:none;transition:transform .3s}.bm-b:hover svg{transform:translate(3px,-3px)}.bm-b.o{background:transparent;color:var(--i)}.bm-b.o:hover:not(:disabled){background:var(--i);color:var(--b)}.bm-b.s{display:inline-flex;width:auto;min-height:34px;padding:0 12px;margin:0 0 0 6px;font-size:11px}.bm-b.r{border-color:#e5484d;color:#e5484d;background:transparent}.bm-b:disabled{opacity:.45;cursor:wait}.bm-b:focus-visible,.bm-l:focus-visible,.bm-x:focus-visible,.bm-tabs button:focus-visible,.bm-menu button:focus-visible{outline:2px solid var(--i);outline-offset:3px}.bm-l{background:none;border:0;color:var(--i);text-decoration:underline;text-underline-offset:4px;cursor:pointer;font:14px \"Helvetica Neue\",Helvetica,Arial,sans-serif;text-transform:none;padding:12px 0 0;margin-right:18px;opacity:.6;transition:opacity .2s}.bm-l:hover{opacity:1}.bm-x{position:absolute;top:10px;right:10px;z-index:3;width:44px;height:44px;background:none;border:0;color:var(--i);font-size:28px;line-height:1;cursor:pointer;transition:transform .35s cubic-bezier(.16,1,.3,1)}.bm-x:hover{transform:rotate(90deg)}.bm-m{margin-top:16px;padding:12px 14px;border:1px solid var(--l);font-size:14px}.bm-m.e{border-color:#e5484d;color:#e5484d}.bm-m.k{border-color:#2f9e5a;color:#2f9e5a}.bm-card{position:relative;overflow:hidden;isolation:isolate;border:1px solid var(--l);background:#000;color:#fff;margin:20px 0 4px;padding:18px 20px;aspect-ratio:1.75;display:flex;flex-direction:column;justify-content:space-between}.bm-card img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;z-index:-2;filter:grayscale(1) contrast(1.1);opacity:.55;transition:transform 1.2s cubic-bezier(.16,1,.3,1)}.bm-card:hover img{transform:scale(1.05)}.bm-card:after{content:\"\";position:absolute;inset:0;z-index:-1;background:linear-gradient(0deg,rgba(0,0,0,.8),rgba(0,0,0,.05) 70%)}.bm-card .t{display:flex;justify-content:space-between;font-size:12px;font-weight:700;letter-spacing:.1em;text-transform:uppercase}.bm-card h3{font:800 clamp(24px,3.2vw,32px)/1 \"Arial Black\",\"Helvetica Neue\",Arial,sans-serif;letter-spacing:-.01em;text-transform:uppercase;margin:0}.bm-card em{display:block;margin-top:4px;font:italic 400 18px/1.2 \"Times New Roman\",Times,serif}.bm-pill{display:inline-flex;align-items:center;gap:8px;font-size:11px;font-weight:700;letter-spacing:.1em;text-transform:uppercase}.bm-dot{width:8px;height:8px;border-radius:50%;background:#8a8a8a;flex:none}.bm-dot.on{background:#3ecf6e;box-shadow:0 0 0 4px rgba(62,207,110,.22)}.bm-menu{margin-top:22px;border-top:1px solid var(--l)}.bm-menu button{display:flex;align-items:center;justify-content:space-between;gap:12px;width:100%;background:none;border:0;border-bottom:1px solid var(--l);color:var(--i);padding:17px 0;font:800 15px/1 \"Arial Black\",\"Helvetica Neue\",Arial,sans-serif;letter-spacing:-.005em;text-transform:uppercase;text-align:left;cursor:pointer}.bm-menu button span{transition:transform .4s cubic-bezier(.16,1,.3,1)}.bm-menu button:hover span{transform:translateX(8px)}.bm-menu button svg{flex:none;transition:transform .3s}.bm-menu button:hover svg{transform:translate(3px,-3px)}.bm-menu button.q{font:700 12px/1 \"Helvetica Neue\",Helvetica,Arial,sans-serif;letter-spacing:.1em;opacity:.55}.bm-menu button.q:hover{opacity:1}.bm-st{display:flex;align-items:center;gap:12px;margin:16px 0 4px;padding:14px 16px;border:1px solid var(--l)}.bm-rows{margin-top:14px;border-top:1px solid var(--l)}.bm-row{display:flex;flex-wrap:wrap;align-items:center;gap:6px 10px;padding:12px 0;border-bottom:1px solid var(--l)}.bm-row .em{flex:1 1 220px;overflow-wrap:anywhere}.bm-row small{display:block;opacity:.6}.bm-tag{font-size:11px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;padding:3px 8px;border:1px solid var(--l)}.bm-tag.on{border-color:#2f9e5a;color:#2f9e5a}.bm-a .bm-art img{animation:bmZoom 1.8s cubic-bezier(.16,1,.3,1) both}.bm-a .bm-bot>*,.bm-a .bm-body>*{animation:bmUp .9s cubic-bezier(.16,1,.3,1) both}.bm-a .bm-body>*:nth-child(2){animation-delay:.06s}.bm-a .bm-body>*:nth-child(3){animation-delay:.12s}.bm-a .bm-body>*:nth-child(4){animation-delay:.18s}.bm-a .bm-body>*:nth-child(5){animation-delay:.24s}.bm-a .bm-body>*:nth-child(n+6){animation-delay:.3s}.bm-a .bm-bot>*:nth-child(2){animation-delay:.12s}@keyframes bmFade{from{opacity:0}}@keyframes bmIn{from{opacity:0;transform:translateY(34px) scale(.98);filter:blur(8px)}}@keyframes bmUp{from{opacity:0;transform:translateY(22px);filter:blur(6px)}}@keyframes bmZoom{from{transform:scale(1.14)}}@media (max-width:760px){.bm-ov{padding:0;align-items:flex-end}.bm-p,.bm-p.art,.bm-p.wide{width:100%;max-height:100vh;border-width:1px 0 0}.bm-g{grid-template-columns:1fr;min-height:0}.bm-art{height:34vh;min-height:200px}.bm-p.art .bm-x{color:#fff}.bm-art .bm-top{right:56px}}@media (prefers-reduced-motion:reduce){.bm-ov,.bm-p,.bm-p *{animation:none!important;transition:none!important}}#acct.bm-on{position:relative}#acct.bm-on::after{content:'';position:absolute;top:4px;right:2px;width:7px;height:7px;border-radius:50%;background:#3ecf6e}";
  css.textContent += ".bm-p label.bm-ck{display:flex;align-items:center;gap:10px;text-transform:none;letter-spacing:0;font-size:14px;font-weight:400;opacity:.85;margin-top:18px}" +
    ".bm-p label.bm-ck input{width:18px;height:18px;margin:0;flex:none}" +
    ".bm-det{flex:1 1 100%;margin-top:6px;font-size:13px}.bm-det div{display:flex;flex-wrap:wrap;justify-content:space-between;gap:4px 16px;padding:8px 0;border-top:1px dashed var(--l)}.bm-det span:first-child{opacity:.6}" +
    ".bm-row>.bm-dot{flex:none}";
  document.head.appendChild(css);

  var ov = document.createElement("div");
  ov.className = "bm-ov"; ov.hidden = true;
  ov.setAttribute("role", "dialog"); ov.setAttribute("aria-modal", "true");
  ov.innerHTML = '<div class="bm-p" id="bm-p"></div>';
  document.body.appendChild(ov);
  var P = ov.firstChild;

  /* ── Estado ── */
  async function refresh() {
    var r = await sb.auth.getSession();
    session = r.data.session;
    access = null;
    try { await loadPay(); } catch (e) {}
    if (session) {
      var a = await sb.rpc("my_access");
      if (!a.error) access = a.data;
    }
    var b = document.getElementById("acct");
    if (b) b.classList.toggle("bm-on", !!session);
    try { window.dispatchEvent(new Event("bdgaaccess")); } catch (e) {}
  }

  function errText(e) {
    var m = String((e && (e.message || e.error_description)) || e || "");
    if (/invalid login/i.test(m)) return T("Wrong email or password.", "Correo o contraseña incorrectos.");
    if (/not confirmed/i.test(m)) return T("Confirm your email first: we sent you a link.", "Primero confirma tu correo: te enviamos un link.");
    if (/already registered|already been registered/i.test(m)) return T("That email already has an account. Sign in instead.", "Ese correo ya tiene cuenta. Inicia sesión.");
    if (/rate limit|too many/i.test(m)) return T("Too many emails sent. Try again in an hour.", "Se enviaron demasiados correos. Intenta de nuevo en una hora.");
    if (/password/i.test(m) && /least|short|characters/i.test(m)) return T("Use at least 8 characters.", "Usa al menos 8 caracteres.");
    if (/fetch|network/i.test(m)) return T("No connection. Try again.", "Sin conexión. Inténtalo de nuevo.");
    if (/bad_public_key/.test(m)) return T("The public key must start with pub_test_ or pub_prod_.", "La llave pública debe empezar por pub_test_ o pub_prod_.");
    if (/bad_integrity_secret/.test(m)) return T("The integrity secret must start with test_integrity_ or prod_integrity_.", "El secreto de integridad debe empezar por test_integrity_ o prod_integrity_.");
    if (/bad_events_secret/.test(m)) return T("The events secret must start with test_events_ or prod_events_.", "El secreto de eventos debe empezar por test_events_ o prod_events_.");
    if (/keys_mixed_environments/.test(m)) return T("All three keys must be from the same mode (test or production). Paste the three again.", "Las tres llaves deben ser del mismo modo (pruebas o producción). Pega las tres de nuevo.");
    if (/mixed_sellers/.test(m)) return T("This order mixes products from different sellers. Each seller is paid separately.", "Este pedido mezcla productos de distintos vendedores. Cada vendedor se paga por separado.");
    if (/seller_not_ready/.test(m)) return T("This seller can’t take online payments yet.", "Este vendedor todavía no puede recibir pagos en línea.");
    if (/seller_has_products/.test(m)) return T("This seller still has products. Move or delete them first, or pause the seller.", "Este vendedor todavía tiene productos. Muévelos o bórralos primero, o pon al vendedor en pausa.");
    if (/bad_seller_id/.test(m)) return T("Write a name with letters or numbers.", "Escribe un nombre con letras o números.");
    if (/bad_commission/.test(m)) return T("The commission must be between 0 and 100%.", "La comisión debe estar entre 0 y 100 %.");
    if (/payments_not_configured/.test(m)) return T("Online payment isn’t available yet.", "El pago en línea todavía no está disponible.");
    if (/order_already_paid/.test(m)) return T("This order is already paid.", "Este pedido ya está pagado.");
    if (/order_cancelled/.test(m)) return T("This order was cancelled.", "Este pedido fue cancelado.");
    if (/product_unavailable/.test(m)) return T("A product in your order is no longer available.", "Un producto de tu pedido ya no está disponible.");
    if (/check constraint|membership_price/.test(m)) return T("Check the numbers: the price must be at least 1.500 COP.", "Revisa los números: el precio debe ser de al menos 1.500 COP.");
    return m || T("Something went wrong.", "Algo salió mal.");
  }

  /* ── Panel ── */
  function show(v, m) {
    var opening = ov.hidden; view = v || view; msg = m || null; ov.hidden = false;
    if (opening) { P.classList.add("bm-a"); clearTimeout(show.t); show.t = setTimeout(function () { P.classList.remove("bm-a"); }, 1400); }
    render(); var f = P.querySelector("input,button.bm-b"); if (f) try { f.focus(); } catch (e) {} }
  function hide() { ov.hidden = true; msg = null; armed = null; }

  /* Vuelve a pintar el panel sin perder lo que la persona escribió en los campos. */
  function render0() {
    var keep = {}; P.querySelectorAll("input[id]").forEach(function (i) { keep[i.id] = i.value; });
    render();
    for (var k in keep) { var i = P.querySelector("#" + k); if (i && !i.readOnly) i.value = keep[k]; }
  }
  function msgHtml() { return msg ? '<div class="bm-m ' + (msg.k || "") + '" role="status">' + esc(msg.t) + "</div>" : ""; }
  var ctxApp = null; /* app desde la que se abrió el panel (para la imagen y el texto) */
  function appName() { return ctxApp ? tc(ctxApp.title) : ""; }
  var ARR = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="square" aria-hidden="true"><path d="M7 17 17 7"/><path d="M8 7h9v9"/></svg>';
  function tc(x) { try { return typeof window.tcase === "function" ? window.tcase(x) : x; } catch (e) { return x; } }
  function tx(x) { try { return typeof window.t === "function" ? window.t(x) : x; } catch (e) { return x; } }
  function abs(u) { try { return new URL(u, document.baseURI).href; } catch (e) { return u; } }
  function btn(a, label, cls, extra) { return '<button class="bm-b' + (cls ? " " + cls : "") + '"' + (a ? ' data-a="' + a + '"' : ' type="submit"') + (extra || "") + (busy ? " disabled" : "") + "><span>" + label + "</span>" + ARR + "</button>"; }
  function artHtml() {
    var c = ctxApp, free = c && c.id === "sampler";
    return '<aside class="bm-art"><img alt="" src="' + esc(abs(c && c.cover ? c.cover : "img/r2-01.jpg")) + '"><div class="bm-top"><span>Bodega Collective</span><span>' +
      (c ? (free ? T("Free with an account", "Gratis con cuenta") : T("Membership", "Membresía")) : T("Account", "Cuenta")) + '</span></div><div class="bm-bot"><h3>' +
      esc(c ? tc(c.title) : "Bodega Collective") + "</h3><em>" + esc(c ? tx(c.sub || "") : T("Every app, one membership", "Todas las apps, una membresía")) + "</em></div></aside>";
  }

  function render() {
    var h = "", art = view === "signin" || view === "signup" || view === "forgot" || view === "recovery";
    P.classList.toggle("wide", view === "admin" || view === "paycfg" || view === "sellers" || view === "seller" || view === "comm");
    P.classList.toggle("art", art);
    if (view === "signin" || view === "signup") {
      var up = view === "signup", c = ctxApp;
      h += '<p class="bm-k">Bodega Collective · ' + T("Account", "Cuenta") + "</p><h2>" + (up ? T("Join Bodega", "Únete a Bodega") : T("Welcome back", "De vuelta en Bodega")) + '</h2><p class="bm-sub">' +
        (c ? (c.id === "sampler" ? T("BDGA Sampler is free with an account.", "El BDGA Sampler es gratis con una cuenta.")
               : esc(appName()) + " " + T("is part of the membership: every app for " + esc(PRICE) + " a month.", "es parte de la membresía: todas las apps por " + esc(PRICE) + " al mes."))
           : (up ? T("Free account with BDGA Sampler. Every app for " + esc(PRICE) + " a month.", "Cuenta gratis con el BDGA Sampler. Todas las apps por " + esc(PRICE) + " al mes.")
                 : T("Sign in to open the apps and see your orders.", "Inicia sesión para abrir las apps y ver tus pedidos."))) + "</p>" +
        '<div class="bm-tabs" role="tablist"><button type="button" role="tab" data-a="signin" aria-selected="' + !up + '"' + (up ? "" : ' class="on"') + ">" + T("Sign in", "Entrar") +
        '</button><button type="button" role="tab" data-a="signup" aria-selected="' + up + '"' + (up ? ' class="on"' : "") + ">" + T("Create account", "Crear cuenta") + "</button></div>" +
        '<form data-f="' + view + '"><label for="bm-em">' + T("Email", "Correo") + '</label><input id="bm-em" type="email" autocomplete="email" placeholder="' + T("you@email.com", "tu@correo.com") + '" required>' +
        '<label for="bm-pw">' + T("Password", "Contraseña") + '</label><input id="bm-pw" type="password" minlength="8" autocomplete="' + (up ? "new-password" : "current-password") + '"' + (up ? ' placeholder="' + T("At least 8 characters", "Mínimo 8 caracteres") + '"' : "") + " required>" +
        btn(null, up ? T("Create account", "Crear cuenta") : T("Sign in", "Entrar")) + "</form>" + msgHtml() +
        (up ? "" : '<div><button class="bm-l" data-a="forgot">' + T("Forgot your password?", "¿Olvidaste tu contraseña?") + "</button></div>");
    } else if (view === "forgot") {
      h += '<p class="bm-k">Bodega Collective · ' + T("Account", "Cuenta") + "</p><h2>" + T("Reset password", "Recuperar contraseña") + '</h2><p class="bm-sub">' + T("We’ll email you a link to choose a new one.", "Te enviamos un link al correo para elegir una nueva.") + "</p>" +
        '<form data-f="forgot"><label for="bm-em">' + T("Email", "Correo") + '</label><input id="bm-em" type="email" autocomplete="email" placeholder="' + T("you@email.com", "tu@correo.com") + '" required>' + btn(null, T("Send link", "Enviar link")) + "</form>" + msgHtml() +
        '<div><button class="bm-l" data-a="signin">' + T("Back to sign in", "Volver a iniciar sesión") + "</button></div>";
    } else if (view === "recovery") {
      h += '<p class="bm-k">Bodega Collective · ' + T("Account", "Cuenta") + "</p><h2>" + T("New password", "Contraseña nueva") + '</h2><p class="bm-sub">' + T("Choose it and you’re in.", "Elígela y listo.") + "</p>" +
        '<form data-f="recovery"><label for="bm-pw">' + T("New password", "Contraseña nueva") + '</label><input id="bm-pw" type="password" minlength="8" autocomplete="new-password" placeholder="' + T("At least 8 characters", "Mínimo 8 caracteres") + '" required>' + btn(null, T("Save", "Guardar")) + "</form>" + msgHtml();
    } else if (view === "account") {
      var on = access && access.active, adm = access && access.is_admin, uidS = uid() ? uid().replace(/-/g, "").slice(0, 6).toUpperCase() : "";
      h += '<p class="bm-k">Bodega Collective · ' + T("Account", "Cuenta") + "</p><h2>" + T("Your account", "Tu cuenta") + '</h2><p class="bm-sub">' + esc(session && session.user && session.user.email) + "</p>" +
        '<div class="bm-card"><img alt="" src="' + esc(abs("img/r1-12.jpg")) + '"><div class="t"><span>Bodega</span><span>N° ' + esc(uidS) + "</span></div><div><h3>" + T("Membership", "Membresía") + "</h3><em>" +
        (on ? T("Every app, until ", "Todas las apps, hasta el ") + esc(fmtDate(access.period_end)) : adm ? T("Admin: every app", "Admin: todas las apps") : T("Free account · BDGA Sampler", "Cuenta gratis · BDGA Sampler")) +
        '</em></div><span class="bm-pill"><span class="bm-dot' + (on || adm ? " on" : "") + '"></span>' + (on ? T("Active", "Activa") : adm ? "Admin" : T("Inactive", "Inactiva")) + "</span></div>";
      if (payOn()) {
        h += btn("paymem", (on ? T("Add a month", "Sumar un mes") : T("Become a member", "Hazte miembro")) + " · " + esc(PRICE));
        if (!on) h += "<p>" + T("Card, Nequi, PSE and more, through Wompi.", "Tarjeta, Nequi, PSE y más, con Wompi.") + "</p>";
        if (pay.test) h += "<p><small>" + T("Test mode: no real money is charged.", "Modo de pruebas: no se cobra dinero de verdad.") + "</small></p>";
      } else if (!on && !adm) h += "<p>" + T("Every app for <b>" + esc(PRICE) + " a month</b>. Online payment is coming soon; for now the Bodega team activates it.",
                                "Todas las apps por <b>" + esc(PRICE) + " al mes</b>. Pronto podrás pagar aquí; por ahora el equipo de Bodega la activa.") + "</p>";
      var row = function (a, label, hh, cls) { return '<button type="button"' + (cls ? ' class="' + cls + '"' : "") + ' data-a="' + a + '"' + (hh ? ' data-h="' + hh + '"' : "") + "><span>" + label + "</span>" + ARR + "</button>"; };
      h += '<div class="bm-menu">' + row("go", T("My orders", "Mis pedidos"), "account") + row("go", T("How membership works", "Cómo funciona la membresía"), "membership") +
        (adm ? row("go", T("Manage the shop", "Administrar la tienda"), "inventory") + row("admin", T("Memberships", "Membresías")) + row("paycfg", T("Payments (Wompi)", "Pagos (Wompi)")) + row("sellers", T("Sellers & commissions", "Vendedores y comisiones")) : "") +
        row("signout", T("Sign out", "Cerrar sesión"), null, "q") + "</div>" + msgHtml();
    } else if (view === "paying") {
      var st = payRef && payRef.status, kd = payRef && payRef.kind;
      if (!st || st === "PENDING") h += "<h2>" + T("Checking your payment", "Verificando tu pago") + "</h2><p>" + (payTries > 45
          ? T("Wompi hasn’t confirmed it yet. If you paid with PSE or Nequi it can take a few minutes: you’ll see it in your account.", "Wompi todavía no lo confirma. Con PSE o Nequi puede tardar unos minutos: lo verás en tu cuenta.")
          : T("One moment, Wompi is confirming it…", "Un momento, Wompi lo está confirmando…")) + "</p>";
      else if (st === "APPROVED") h += "<h2>" + T("Payment approved", "Pago aprobado") + "</h2><p>" + (kd === "membership"
          ? T("Your membership is active until ", "Tu membresía está activa hasta el ") + esc(fmtDate(access && access.period_end)) + "."
          : T("Your order is paid. We’ll contact you about delivery.", "Tu pedido quedó pagado. Te contactamos para la entrega.")) + "</p>";
      else h += "<h2>" + T("Payment not completed", "El pago no se completó") + "</h2><p>" + (kd === "order"
          ? T("Wompi didn’t approve it, so the order was cancelled and nothing was charged. You can order again.", "Wompi no lo aprobó, así que el pedido se canceló y no se cobró nada. Puedes pedir de nuevo.")
          : T("Wompi didn’t approve it and nothing was charged. You can try again.", "Wompi no lo aprobó y no se cobró nada. Puedes intentarlo de nuevo.")) + "</p>";
      var nx = kd === "order" ? payQueue()[0] : null;
      if (nx && st && st !== "PENDING") h += "<p>" + T("Your cart had products from more than one seller, so each one is paid separately. Next: ", "Tu carrito tenía productos de más de un vendedor, así que cada uno se paga por separado. Sigue: ") + "<b>" + esc(nx.label) + "</b> (" + esc(cop(nx.total)) + ").</p>" +
        '<button class="bm-b" data-a="paynext"' + (busy ? " disabled" : "") + ">" + T("Pay the next order", "Pagar el siguiente pedido") + ARR + "</button>";
      h += (kd === "order" ? '<button class="bm-b' + (nx ? " o" : "") + '" data-a="go" data-h="account">' + T("My orders", "Mis pedidos") + "</button>" : '<button class="bm-b" data-a="account">' + T("My account", "Mi cuenta") + "</button>") + msgHtml();
    } else if (view === "paycfg") {
      var c = payCfg;
      h += "<h2>" + T("Payments (Wompi)", "Pagos (Wompi)") + "</h2>";
      if (!c) h += "<p>" + T("Loading…", "Cargando…") + "</p>" + msgHtml();
      else {
        var ok = c.public_key && c.has_integrity && c.has_events, test = /^pub_test_/.test(c.public_key || "");
        h += '<div class="bm-st"><span class="bm-dot' + (ok ? " on" : "") + '"></span><div><b>' + (ok ? (test ? T("Connected · test mode", "Conectado · modo de pruebas") : T("Connected · charging real money", "Conectado · cobrando de verdad")) : T("Not connected yet", "Todavía sin conectar")) + "</b><br><small>" +
          T("Wompi → Developers. Keys stay in the database; nobody can read the secrets back.", "Wompi → Desarrolladores. Las llaves quedan en la base; nadie puede volver a leer los secretos.") + "</small></div></div>" +
          '<form data-f="paycfg"><label for="bm-pk">' + T("Public key", "Llave pública") + ' (pub_test_… / pub_prod_…)</label><input id="bm-pk" autocomplete="off" spellcheck="false" value="' + esc(c.public_key || "") + '">' +
          '<label for="bm-is">' + T("Integrity secret", "Secreto de integridad") + '</label><input id="bm-is" type="password" autocomplete="off" placeholder="' + (c.has_integrity ? T("Saved ✓ (leave empty to keep)", "Guardado ✓ (déjalo vacío para no cambiarlo)") : "test_integrity_…") + '">' +
          '<label for="bm-es">' + T("Events secret", "Secreto de eventos") + '</label><input id="bm-es" type="password" autocomplete="off" placeholder="' + (c.has_events ? T("Saved ✓ (leave empty to keep)", "Guardado ✓ (déjalo vacío para no cambiarlo)") : "test_events_…") + '">' +
          '<label for="bm-mp">' + T("Membership price (COP per month)", "Precio de la membresía (COP al mes)") + '</label><input id="bm-mp" type="number" min="1500" step="100" value="' + esc(c.membership_price) + '">' +
          '<label for="bm-sh">' + T("Shop shipping (COP)", "Envío de la tienda (COP)") + '</label><input id="bm-sh" type="number" min="0" step="100" value="' + esc(c.shipping) + '">' +
          '<label for="bm-ff">' + T("Free shipping from (COP)", "Envío gratis desde (COP)") + '</label><input id="bm-ff" type="number" min="0" step="1000" value="' + esc(c.free_shipping_from) + '">' +
          '<button class="bm-b" type="submit"' + (busy ? " disabled" : "") + ">" + T("Save", "Guardar") + "</button></form>" + msgHtml() +
          '<label for="bm-wh">' + T("Events URL (paste it in Wompi → Developers → Events URL)", "URL de eventos (pégala en Wompi → Desarrolladores → URL de eventos)") + '</label><input id="bm-wh" readonly value="' + esc(WEBHOOK) + '" onclick="this.select()">';
      }
      h += '<button class="bm-b o" data-a="account">' + T("Back", "Volver") + "</button>";
    } else if (view === "sellers") {
      h += "<h2>" + T("Sellers & commissions", "Vendedores y comisiones") + "</h2><p>" +
        T("Each seller has their own Wompi account: their sales go straight to them. Bodega keeps the memberships and its own products, and invoices each seller its commission.",
          "Cada vendedor tiene su propia cuenta Wompi: sus ventas le llegan directo. Bodega se queda con las membresías y sus propios productos, y le factura a cada vendedor su comisión.") + "</p>" +
        '<div class="bm-rows">' + (sellerRows == null ? "<p>" + T("Loading…", "Cargando…") + "</p>" : sellerRows.length ? sellerRows.map(function (r) {
          return '<div class="bm-row"><span class="bm-dot' + (r.ready ? " on" : "") + '"></span><div class="em"><b>' + esc(r.name) + "</b><small>" +
            esc(Number(r.commission_pct)) + "% " + T("commission", "de comisión") + " · " + r.products + " " + T("products", "productos") + " · " +
            (r.ready ? (/^pub_test_/.test(r.public_key || "") ? T("Wompi test mode", "Wompi en modo de pruebas") : T("Wompi connected", "Wompi conectado")) : r.active ? T("Wompi keys missing", "Faltan las llaves de Wompi") : T("Paused", "En pausa")) +
            "</small></div>" + '<button class="bm-b s" data-a="selled" data-id="' + esc(r.id) + '">' + T("Edit", "Editar") + "</button></div>";
        }).join("") : "<p>" + T("No sellers yet. Products without a seller are Bodega’s.", "Todavía no hay vendedores. Los productos sin vendedor son de Bodega.") + "</p>") + "</div>" + msgHtml() +
        '<button class="bm-b" data-a="selnew">' + T("Add seller", "Agregar vendedor") + ARR + "</button>" +
        '<button class="bm-b o" data-a="comm">' + T("Commissions by month", "Comisiones por mes") + ARR + "</button>" +
        '<button class="bm-b o" data-a="account">' + T("Back", "Volver") + "</button>";
    } else if (view === "seller") {
      var e0 = sellerEd || {}, nw = !e0.id;
      h += "<h2>" + (nw ? T("New seller", "Nuevo vendedor") : esc(e0.name)) + "</h2>" +
        '<form data-f="seller"><label for="bm-sn">' + T("Name (shown on their products)", "Nombre (se muestra en sus productos)") + '</label><input id="bm-sn" maxlength="80" required value="' + esc(e0.name || "") + '">' +
        '<label for="bm-se">' + T("Email", "Correo") + '</label><input id="bm-se" type="email" value="' + esc(e0.email || "") + '">' +
        '<label for="bm-sl">' + T("ID or NIT (for your commission invoices)", "Cédula o NIT (para tus facturas de comisión)") + '</label><input id="bm-sl" maxlength="40" value="' + esc(e0.legal_id || "") + '">' +
        '<label for="bm-sc">' + T("Bodega commission (% of the subtotal, shipping excluded)", "Comisión de Bodega (% del subtotal, sin envío)") + '</label><input id="bm-sc" type="number" min="0" max="100" step="0.5" value="' + esc(e0.commission_pct != null ? Number(e0.commission_pct) : 0) + '">' +
        '<div class="bm-st"><span class="bm-dot' + (e0.ready ? " on" : "") + '"></span><div><b>' + T("Seller’s Wompi keys", "Llaves Wompi del vendedor") + "</b><br><small>" +
          T("From the seller’s own Wompi account (Developers). Secrets stay in the database and can’t be read back.", "De la cuenta Wompi del vendedor (Desarrolladores). Los secretos quedan en la base y no se pueden volver a leer.") + "</small></div></div>" +
        '<label for="bm-pk">' + T("Public key", "Llave pública") + ' (pub_test_… / pub_prod_…)</label><input id="bm-pk" autocomplete="off" spellcheck="false" value="' + esc(e0.public_key || "") + '">' +
        '<label for="bm-is">' + T("Integrity secret", "Secreto de integridad") + '</label><input id="bm-is" type="password" autocomplete="off" placeholder="' + (e0.has_integrity ? T("Saved ✓ (leave empty to keep)", "Guardado ✓ (déjalo vacío para no cambiarlo)") : "test_integrity_…") + '">' +
        '<label for="bm-es">' + T("Events secret", "Secreto de eventos") + '</label><input id="bm-es" type="password" autocomplete="off" placeholder="' + (e0.has_events ? T("Saved ✓ (leave empty to keep)", "Guardado ✓ (déjalo vacío para no cambiarlo)") : "test_events_…") + '">' +
        '<label class="bm-ck"><input id="bm-sa" type="checkbox"' + (e0.active === false ? "" : " checked") + "> " + T("Active (their products can be paid online)", "Activo (sus productos se pueden pagar en línea)") + "</label>" +
        '<button class="bm-b" type="submit"' + (busy ? " disabled" : "") + ">" + T("Save", "Guardar") + "</button></form>" + msgHtml() +
        '<label for="bm-wh">' + T("Events URL (the seller pastes it in their Wompi → Developers → Events URL)", "URL de eventos (el vendedor la pega en su Wompi → Desarrolladores → URL de eventos)") + '</label><input id="bm-wh" readonly value="' + esc(WEBHOOK) + '" onclick="this.select()">' +
        (!nw ? '<button class="bm-b o r" data-a="seldel" data-id="' + esc(e0.id) + '">' + (armed === e0.id ? T("Confirm: delete seller", "Confirmar: borrar vendedor") : T("Delete seller", "Borrar vendedor")) + "</button>" : "") +
        '<button class="bm-b o" data-a="sellers">' + T("Back", "Volver") + "</button>";
    } else if (view === "comm") {
      var stl = { pending: T("To invoice", "Por facturar"), invoiced: T("Invoiced", "Facturada"), paid: T("Paid", "Pagada") };
      h += "<h2>" + T("Commissions", "Comisiones") + "</h2><p>" + T("Approved sales of each seller in the month, and the commission you invoice them.", "Ventas aprobadas de cada vendedor en el mes y la comisión que le facturas.") + "</p>" +
        '<form data-f="comm"><label for="bm-cm">' + T("Month", "Mes") + '</label><input id="bm-cm" type="month" value="' + esc(commMonth) + '"></form>' +
        '<div class="bm-rows">' + (commRows == null ? "<p>" + T("Loading…", "Cargando…") + "</p>" : commRows.length ? commRows.map(function (r) {
          var nxt = r.pending > 0 ? "invoiced" : r.invoiced > 0 ? "paid" : null;
          return '<div class="bm-row"><div class="em"><b>' + esc(r.name) + "</b><small>" + r.orders + " " + T("orders", "pedidos") + " · " + T("sales ", "ventas ") + esc(cop(r.sales)) +
            (r.legal_id ? " · " + esc(r.legal_id) : "") + "</small></div>" +
            '<div class="em" style="flex:0 1 auto;text-align:right"><b>' + esc(cop(r.commission)) + "</b><small>" +
            [["pending", r.pending], ["invoiced", r.invoiced], ["paid", r.paid]].filter(function (x) { return x[1] > 0; }).map(function (x) { return stl[x[0]] + " " + cop(x[1]); }).join(" · ") + "</small></div>" +
            (nxt ? '<button class="bm-b s" data-a="cmark" data-id="' + esc(r.id) + '" data-s="' + nxt + '">' + (nxt === "invoiced" ? T("Mark invoiced", "Marcar facturada") : T("Mark paid", "Marcar pagada")) + "</button>" : '<span class="bm-tag on">' + T("Settled", "Al día") + "</span>") +
            '<button class="bm-b s o" data-a="cdet" data-id="' + esc(r.id) + '">' + (commOpen === r.id ? T("Hide", "Ocultar") : T("Orders", "Pedidos")) + "</button>" +
            (commOpen === r.id ? '<div class="bm-det">' + (r.detail || []).map(function (d) {
              return "<div><span>" + esc(String(d.order || "").toUpperCase()) + " · " + esc(fmtDate(d.at)) + "</span><span>" + esc(cop(d.sales)) + " × " + esc(Number(d.pct)) + "% = <b>" + esc(cop(d.commission)) + "</b> · " + esc(stl[d.status] || "—") + "</span></div>";
            }).join("") + "</div>" : "") + "</div>";
        }).join("") : "<p>" + T("No seller sales this month.", "No hay ventas de vendedores este mes.") + "</p>") + "</div>" + msgHtml() +
        '<button class="bm-b o" data-a="sellers">' + T("Back", "Volver") + "</button>";
    } else if (view === "admin") {
      h += "<h2>" + T("Memberships", "Membresías") + "</h2><p>" + T("Find a person by email and add a month, or remove their membership.", "Busca a alguien por correo y súmale un mes, o quítale la membresía.") + "</p>" +
        '<form data-f="adminq"><label for="bm-q">' + T("Search by email", "Buscar por correo") + '</label><input id="bm-q" type="search" value="' + esc(adminQ) + '"></form>' + msgHtml() +
        '<div class="bm-rows">' + (adminRows == null ? "<p>" + T("Loading…", "Cargando…") + "</p>" : adminRows.length ? adminRows.map(function (r) {
          var on = r.active;
          return '<div class="bm-row"><div class="em">' + esc(r.email) + (r.is_admin ? ' <span class="bm-tag">admin</span>' : "") +
            "<small>" + (on ? T("Active until ", "Activa hasta el ") + esc(fmtDate(r.current_period_end)) : r.status === "canceled" ? T("Canceled", "Cancelada") : T("No membership", "Sin membresía")) + "</small></div>" +
            '<span class="bm-tag' + (on ? " on" : "") + '">' + (on ? T("Active", "Activa") : T("Free", "Gratis")) + "</span>" +
            '<button class="bm-b s" data-a="grant" data-id="' + esc(r.user_id) + '">' + T("+1 month", "+1 mes") + "</button>" +
            (on ? '<button class="bm-b s r" data-a="revoke" data-id="' + esc(r.user_id) + '">' + (armed === r.user_id ? T("Confirm", "Confirmar") : T("Remove", "Quitar")) + "</button>" : "") + "</div>";
        }).join("") : "<p>" + T("No accounts found.", "No hay cuentas.") + "</p>") + "</div>" +
        '<button class="bm-b o" data-a="account">' + T("Back", "Volver") + "</button>";
    }
    var x = '<button class="bm-x" data-a="close" aria-label="' + T("Close", "Cerrar") + '">×</button>';
    P.innerHTML = x + (art ? '<div class="bm-g">' + artHtml() + '<div class="bm-body">' + h + "</div></div>" : '<div class="bm-body">' + h + "</div>");
  }

  async function loadSellerRows() {
    sellerRows = null; render();
    var r = await sb.rpc("admin_sellers_list");
    if (r.error) { sellerRows = []; msg = { k: "e", t: errText(r.error) }; } else sellerRows = r.data || [];
    render();
  }
  async function loadComm() {
    commRows = null; render();
    var r = await sb.rpc("admin_commissions", { month: commMonth + "-01" });
    if (r.error) { commRows = []; msg = { k: "e", t: errText(r.error) }; } else commRows = r.data || [];
    render();
  }
  /* Pedidos que faltan por pagar cuando el carrito tenía varios vendedores (los deja index.html). */
  function payQueue() { try { return JSON.parse(sessionStorage.getItem("bc-payq") || "[]"); } catch (e) { return []; } }
  function payQueueSet(q) { try { if (q.length) sessionStorage.setItem("bc-payq", JSON.stringify(q)); else sessionStorage.removeItem("bc-payq"); } catch (e) {} }

  async function loadAdmin() {
    adminRows = null; render();
    var r = await sb.rpc("admin_list_members", { q: adminQ });
    if (r.error) { adminRows = []; msg = { k: "e", t: errText(r.error) }; } else adminRows = r.data || [];
    render();
  }

  ov.addEventListener("click", async function (e) {
    if (e.target === ov) { hide(); return; }
    var b = e.target.closest("button[data-a]"); if (!b) return;
    var a = b.dataset.a, id = b.dataset.id;
    if (a === "close") return hide();
    if (a === "signin" || a === "signup" || a === "forgot" || a === "account") return show(a);
    if (a === "admin") { view = "admin"; msg = null; return loadAdmin(); }
    if (a === "paycfg") { view = "paycfg"; msg = null; payCfg = null; render(); var g0 = await sb.rpc("admin_pay_settings_get"); if (g0.error) msg = { k: "e", t: errText(g0.error) }; else payCfg = g0.data; return render(); }
    if (a === "sellers") { view = "sellers"; msg = null; armed = null; sellersP = null; return loadSellerRows(); }
    if (a === "selnew") { sellerEd = {}; armed = null; return show("seller"); }
    if (a === "selled") { sellerEd = (sellerRows || []).filter(function (r) { return r.id === id; })[0] || {}; armed = null; return show("seller"); }
    if (a === "seldel") {
      if (armed !== id) { armed = id; return render0(); }
      b.disabled = true;
      var dr = await sb.rpc("admin_seller_delete", { seller_id: id }); armed = null;
      if (dr.error) { msg = { k: "e", t: errText(dr.error) }; return render0(); }
      sellerRows = dr.data || []; sellersP = null; view = "sellers"; msg = { k: "k", t: T("Seller deleted.", "Vendedor borrado.") }; return render();
    }
    if (a === "comm") {
      if (!commMonth) { var d0 = new Date(); commMonth = d0.getFullYear() + "-" + String(d0.getMonth() + 1).padStart(2, "0"); }
      view = "comm"; msg = null; commOpen = null; return loadComm();
    }
    if (a === "cdet") { commOpen = commOpen === id ? null : id; return render(); }
    if (a === "cmark") {
      b.disabled = true;
      var cm = await sb.rpc("admin_commissions_mark", { seller_id: id, month: commMonth + "-01", status: b.dataset.s });
      if (cm.error) msg = { k: "e", t: errText(cm.error) }; else { commRows = cm.data || []; msg = { k: "k", t: T("Saved.", "Guardado.") }; }
      return render();
    }
    if (a === "paynext") {
      var q = payQueue(), n = q.shift(); if (!n) return render();
      busy = true; msg = null; render(); payQueueSet(q);
      try { await payStart("pay_order_start", { oid: n.oid }); } catch (x) { q.unshift(n); payQueueSet(q); busy = false; msg = { k: "e", t: errText(x) }; render(); }
      return;
    }
    if (a === "paymem") {
      busy = true; msg = null; render();
      try { await payStart("pay_membership_start"); } catch (x) { busy = false; msg = { k: "e", t: errText(x) }; render(); }
      return;
    }
    if (a === "go") { hide(); if (window.bcGo) window.bcGo(b.dataset.h); else location.hash = b.dataset.h; return; }
    if (a === "signout") { await sb.auth.signOut(); return; }
    if (a === "grant") {
      b.disabled = true;
      var g = await sb.rpc("admin_grant_membership", { target: id, months: 1 });
      msg = g.error ? { k: "e", t: errText(g.error) } : { k: "k", t: T("Membership active until ", "Membresía activa hasta el ") + fmtDate(g.data) };
      armed = null; return loadAdmin();
    }
    if (a === "revoke") {
      if (armed !== id) { armed = id; return render(); }
      b.disabled = true;
      var rv = await sb.rpc("admin_revoke_membership", { target: id });
      msg = rv.error ? { k: "e", t: errText(rv.error) } : { k: "k", t: T("Membership removed.", "Membresía quitada.") };
      armed = null; return loadAdmin();
    }
  });

  ov.addEventListener("submit", async function (e) {
    e.preventDefault();
    var f = e.target.dataset.f, em = P.querySelector("#bm-em"), pw = P.querySelector("#bm-pw");
    if (f === "adminq") { adminQ = P.querySelector("#bm-q").value.trim(); return loadAdmin(); }
    if (f === "comm") { var mv = P.querySelector("#bm-cm").value; if (/^\d{4}-\d{2}$/.test(mv)) { commMonth = mv; commOpen = null; msg = null; return loadComm(); } return; }
    if (f === "seller") {
      var sv0 = function (i) { return P.querySelector(i).value.trim(); }, nm = sv0("#bm-sn");
      var sid = sellerEd && sellerEd.id || nm.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 32);
      if (!sellerEd || !sellerEd.id) { var taken = (sellerRows || []).map(function (r) { return r.id; }), base = sid || "vendedor", k = 2; sid = base; while (taken.indexOf(sid) >= 0) sid = base + "-" + k++; }
      busy = true; msg = null; render0();
      var ss = await sb.rpc("admin_seller_set", { seller_id: sid, name: nm, email: sv0("#bm-se") || null, legal_id: sv0("#bm-sl") || null,
        commission_pct: sv0("#bm-sc") === "" ? null : Number(sv0("#bm-sc")), public_key: sv0("#bm-pk") || null, integrity_secret: sv0("#bm-is") || null,
        events_secret: sv0("#bm-es") || null, active: P.querySelector("#bm-sa").checked });
      busy = false;
      if (ss.error) { msg = { k: "e", t: errText(ss.error) }; return render0(); }
      sellerRows = ss.data || []; sellersP = null;
      sellerEd = sellerRows.filter(function (r) { return r.id === sid; })[0] || sellerEd;
      msg = { k: "k", t: T("Saved.", "Guardado.") }; return render();
    }
    if (f === "paycfg") {
      var v = function (i) { return P.querySelector(i).value.trim(); }, n = function (i) { var x = v(i); return x === "" ? null : Math.round(Number(x)); };
      busy = true; msg = null; render0();
      var sv = await sb.rpc("admin_pay_settings_set", { public_key: v("#bm-pk") || null, integrity_secret: v("#bm-is") || null, events_secret: v("#bm-es") || null,
        membership_price: n("#bm-mp"), shipping: n("#bm-sh"), free_shipping_from: n("#bm-ff") });
      busy = false;
      if (sv.error) { msg = { k: "e", t: errText(sv.error) }; return render0(); }
      payCfg = sv.data; await loadPay(); msg = { k: "k", t: T("Saved.", "Guardado.") }; return render();
    }
    busy = true; msg = null; render();
    var emv = em ? em.value.trim() : "", pwv = pw ? pw.value : "";
    var back = location.origin + "/";
    try {
      var r;
      if (f === "signin") r = await sb.auth.signInWithPassword({ email: emv, password: pwv });
      else if (f === "signup") r = await sb.auth.signUp({ email: emv, password: pwv, options: { emailRedirectTo: back } });
      else if (f === "forgot") r = await sb.auth.resetPasswordForEmail(emv, { redirectTo: back });
      else if (f === "recovery") r = await sb.auth.updateUser({ password: pwv });
      busy = false;
      if (r.error) { msg = { k: "e", t: errText(r.error) }; render(); if (em) P.querySelector("#bm-em").value = emv; return; }
      if (f === "signup" && !(r.data && r.data.session)) { msg = { k: "k", t: T("Check your inbox: open the link we sent to " + emv + " to confirm your account.", "Revisa tu correo: abre el link que enviamos a " + emv + " para confirmar tu cuenta.") }; return render(); }
      if (f === "forgot") { msg = { k: "k", t: T("If that email has an account, the link is on its way.", "Si ese correo tiene cuenta, el link ya va en camino.") }; return render(); }
      if (f === "recovery") { await refresh(); return show("account", { k: "k", t: T("Password updated.", "Contraseña actualizada.") }); }
    } catch (x) { busy = false; msg = { k: "e", t: errText(x) }; render(); }
  });

  document.addEventListener("keydown", function (e) { if (e.key === "Escape" && !ov.hidden) hide(); });

  /* El botón de cuenta del encabezado abre este panel (fuera de claude.ai). */
  document.addEventListener("click", function (e) {
    var b = e.target.closest && e.target.closest("#acct");
    if (!b || (window.claude && !window.claude.__bdga)) return; // en claude.ai, la cuenta del artifact
    e.preventDefault(); e.stopImmediatePropagation();
    ctxApp = null; show(session ? "account" : "signin");
  }, true);

  sb.auth.onAuthStateChange(function (ev, s) {
    session = s;
    setTimeout(async function () {
      if (ev === "PASSWORD_RECOVERY") { show("recovery"); return; }
      if (ev === "SIGNED_IN" || ev === "SIGNED_OUT" || ev === "USER_UPDATED") {
        await refresh();
        if (ev === "SIGNED_OUT") { cache = {}; idbClear(); adminRows = null; if (!ov.hidden) show("signin"); }
        if (ev === "SIGNED_IN" && !ov.hidden && (view === "signin" || view === "signup")) {
          if (pending) hide(); else show("account");
        }
        if (pending && pending.F && pending.F.isConnected) openApp(pending.c, pending.F);
      }
    }, 0);
  });

  /* ── Pantallas dentro del marco de la app ── */
  function gate(kind, c) {
    var title = esc(tc(c.title || "")), sub = esc(tx(c.sub || "")), free = c.id === "sampler", p = "", btns = "", bar = "";
    var A = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="square" aria-hidden="true"><path d="M7 17 17 7"/><path d="M8 7h9v9"/></svg>';
    var B = function (js, label, o) { return '<button' + (o ? ' class="o"' : "") + ' onclick="' + js + '"><span>' + label + "</span>" + A + "</button>"; };
    if (kind === "loading") { p = T("Opening…", "Abriendo…"); bar = '<div class="bar"></div>'; }
    else if (kind === "login") {
      p = free ? T("Free with an account. Create one or sign in to play.", "Gratis con una cuenta. Crea una o inicia sesión para usarlo.")
               : T("Part of the Bodega membership: every app for " + esc(PRICE) + " a month.", "Parte de la membresía Bodega: todas las apps por " + esc(PRICE) + " al mes.");
      btns = B("parent.BDGA.account('signup')", T("Create account", "Crear cuenta")) + B("parent.BDGA.account('signin')", T("Sign in", "Iniciar sesión"), 1);
    } else if (kind === "member") {
      p = payOn() ? T("This app is part of the Bodega membership: every app for " + esc(PRICE) + " a month.", "Esta app es parte de la membresía Bodega: todas las apps por " + esc(PRICE) + " al mes.")
        : T("Part of the Bodega membership: every app for " + esc(PRICE) + " a month. Online payment is coming soon; for now the Bodega team activates it.",
            "Parte de la membresía Bodega: todas las apps por " + esc(PRICE) + " al mes. Pronto podrás pagar aquí; por ahora el equipo de Bodega la activa.");
      btns = B("parent.BDGA.account('account')", payOn() ? T("Become a member", "Hazte miembro") : T("My account", "Mi cuenta"));
    } else {
      p = T("We couldn’t open the app. Check your connection and try again.", "No pudimos abrir la app. Revisa tu conexión e inténtalo de nuevo.");
      btns = B("parent.BDGA.retry()", T("Try again", "Reintentar"));
    }
    var cover = c.cover ? abs(c.cover) : "";
    var F = "Geist,'Helvetica Neue',Helvetica,Arial,sans-serif", M = "'Geist Mono',ui-monospace,Menlo,monospace";
    return '<!DOCTYPE html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>' +
      "@font-face{font-family:Geist;src:url(" + abs("fonts/geist.woff2") + ") format('woff2');font-weight:100 900;font-display:swap}" +
      "@font-face{font-family:'Geist Mono';src:url(" + abs("fonts/geist-mono.woff2") + ") format('woff2');font-weight:100 900;font-display:swap}" +
      "html,body{height:100%;margin:0;background:#0D0E10;color:#DADCDF;font:16px/1.5 " + F + ";-webkit-font-smoothing:antialiased;overflow:hidden}" +
      ".bg{position:fixed;inset:0;background:#0D0E10" + (cover ? ' url("' + esc(cover) + '") 50% 46%/cover no-repeat' : "") + ";animation:z 2.4s cubic-bezier(.16,1,.3,1) both}" +
      ".bg:after{content:'';position:absolute;inset:0;background:radial-gradient(ellipse at 50% 46%,rgba(0,0,0,.1) 28%,rgba(13,14,16,.76) 100%),linear-gradient(0deg,rgba(13,14,16,.92),rgba(13,14,16,.15) 62%)}" +
      ".top{position:fixed;left:clamp(16px,3vw,36px);right:clamp(16px,3vw,36px);top:clamp(14px,2.4vw,28px);display:flex;justify-content:space-between;gap:12px;font:400 11px/1 " + M + ";letter-spacing:.16em;text-transform:uppercase;color:rgba(218,220,223,.78);animation:f 1s ease both}" +
      "main{position:fixed;left:clamp(16px,3vw,36px);right:clamp(16px,3vw,36px);bottom:clamp(22px,4.5vw,56px);max-width:760px}" +
      "h1{font:600 clamp(40px,6.6vw,88px)/.95 " + F + ";letter-spacing:-.045em;margin:0;color:#ECEDEF}" +
      "em{display:block;font:400 clamp(16px,1.7vw,20px)/1.3 " + F + ";font-style:normal;letter-spacing:-.005em;color:#8B8E94;margin:10px 0 16px}" +
      "p{max-width:470px;color:rgba(218,220,223,.78);margin:0 0 24px}" +
      ".b{display:flex;flex-wrap:wrap;gap:10px}" +
      "button{display:inline-flex;align-items:center;gap:16px;min-height:50px;padding:0 20px;border:1px solid #DADCDF;border-radius:12px;background:#DADCDF;color:#0D0E10;font:500 12px/1 " + M + ";letter-spacing:.14em;text-transform:uppercase;cursor:pointer;transition:background .25s,color .25s,border-color .25s}" +
      "button:hover{background:transparent;color:#DADCDF}button.o{background:rgba(21,23,26,.55);border-color:rgba(218,220,223,.22);color:#DADCDF;-webkit-backdrop-filter:blur(8px);backdrop-filter:blur(8px)}button.o:hover{background:#DADCDF;color:#0D0E10;border-color:#DADCDF}" +
      "button:focus-visible{outline:2px solid #DADCDF;outline-offset:3px}button svg{transition:transform .3s}button:hover svg{transform:translate(3px,-3px)}" +
      "main>*{animation:u .95s cubic-bezier(.16,1,.3,1) both}main>:nth-child(2){animation-delay:.08s}main>:nth-child(3){animation-delay:.16s}main>:nth-child(4){animation-delay:.24s}" +
      ".bar{position:fixed;left:0;right:0;bottom:0;height:2px;background:rgba(218,220,223,.12);overflow:hidden}.bar:after{content:'';position:absolute;top:0;bottom:0;width:32%;background:#DADCDF;animation:l 1.3s cubic-bezier(.6,0,.4,1) infinite}" +
      "@keyframes z{from{opacity:0;transform:scale(1.08)}}@keyframes f{from{opacity:0}}@keyframes u{from{opacity:0;transform:translateY(26px);filter:blur(6px)}}@keyframes l{from{left:-32%}to{left:100%}}" +
      "@media (prefers-reduced-motion:reduce){*{animation:none!important;transition:none!important}}" +
      '</style></head><body><div class="bg"></div><div class="top"><span>Bodega Collective</span><span>' + (free ? T("Free with an account", "Gratis con cuenta") : T("Bodega membership", "Membresía Bodega")) +
      "</span></div><main><h1>" + title + "</h1>" + (sub ? "<em>" + sub + "</em>" : "") + "<p>" + p + "</p>" + (btns ? '<div class="b">' + btns + "</div>" : "") + "</main>" + bar + "</body></html>";
  }


  /* Abre una app en el iframe F de la web. c = {id, title}. */
  /* Copia local de cada app (IndexedDB), para no descargarla en cada visita.
     Antes de usarla siempre se pregunta a Supabase (object/info, que respeta los
     permisos) qué versión hay: si la persona ya no tiene permiso, no se abre y se borra. */
  var IDB = null;
  function idb() {
    if (!IDB) IDB = new Promise(function (ok) {
      try {
        var q = indexedDB.open("bdga-apps", 1);
        q.onupgradeneeded = function () { q.result.createObjectStore("apps"); };
        q.onsuccess = function () { ok(q.result); };
        q.onerror = q.onblocked = function () { ok(null); };
      } catch (e) { ok(null); }
    });
    return IDB;
  }
  async function idbDo(mode, fn) {
    var db = await idb(); if (!db) return null;
    return new Promise(function (ok) {
      try {
        var tx = db.transaction("apps", mode), r = fn(tx.objectStore("apps"));
        tx.oncomplete = function () { ok(r && r.result); };
        tx.onerror = tx.onabort = function () { ok(null); };
      } catch (e) { ok(null); }
    });
  }
  function idbGet(k) { return idbDo("readonly", function (s) { return s.get(k); }); }
  function idbPut(k, v) { return idbDo("readwrite", function (s) { return s.put(v, k); }); }
  function idbDel(k) { return idbDo("readwrite", function (s) { return s.delete(k); }); }
  function idbClear() { return idbDo("readwrite", function (s) { return s.clear(); }); }

  async function denied(c, F) {
    delete cache[c.id]; idbDel(c.id);
    await refresh();
    var allowed = c.id === "sampler" || (access && (access.active || access.is_admin));
    if (pending && pending.F === F) put(F, c, session ? (allowed ? "error" : "member") : "login");
  }

  function uid() { return session && session.user ? session.user.id : null; }
  /* Pone en el marco una pantalla (gate) o la app, y recuerda qué quedó. */
  function put(F, c, kind, html) {
    F.srcdoc = html != null ? html : gate(kind, c);
    shown = { F: F, id: c.id, uid: uid(), kind: kind };
  }
  /* Pide algo a Supabase; si falla, renueva la sesión y lo intenta una vez más
     (p. ej. cuando la llave de sesión venció con la pestaña en segundo plano). */
  async function twice(fn) {
    var r = await fn();
    if (r.error || !r.data) {
      try { await sb.auth.refreshSession(); } catch (e) {}
      r = await fn();
    }
    return r;
  }

  /* Abre una app en el iframe F de la web. c = {id, title}.
     Si la app ya está abierta en ese marco para la misma cuenta, no la recarga:
     Supabase avisa "SIGNED_IN" cada vez que la pestaña vuelve a estar visible,
     y recargar borraría lo que la persona estaba haciendo. force = recargar igual. */
  function openApp(c, F, force) {
    pending = { c: c, F: F };
    if (!force && shown && shown.F === F && shown.id === c.id && shown.kind === "app" && shown.uid && shown.uid === uid()) return Promise.resolve();
    if (opening && opening.F === F && opening.id === c.id) return opening.p;
    var p = load(c, F).finally(function () { if (opening && opening.p === p) opening = null; });
    opening = { F: F, id: c.id, p: p };
    return p;
  }

  async function load(c, F) {
    pending = { c: c, F: F };
    if (!session) await refresh();
    if (!session) { put(F, c, "login"); return; }
    var path = c.id + ".html", mem = cache[c.id], x = null;
    if (mem && Date.now() - mem.at < 300000) x = mem.html;
    else {
      if (!(shown && shown.F === F && shown.id === c.id && shown.kind === "app")) put(F, c, "loading");
      var inf = await twice(function () { return sb.storage.from("apps").info(path); });
      if (inf.error || !inf.data) return denied(c, F);
      var d = inf.data, ver = [d.etag || d.eTag || "", d.version || "", d.lastModified || d.last_modified || "", d.size || ""].join("|");
      var st = await idbGet(c.id);
      if (st && st.ver === ver && st.html) x = st.html;
      else {
        var r = await twice(function () { return sb.storage.from("apps").download(path); });
        if (r.error || !r.data) return denied(c, F);
        x = await r.data.text();
        idbPut(c.id, { ver: ver, html: x });
      }
      cache[c.id] = { html: x, at: Date.now() };
    }
    if (pending && pending.F !== F) return;
    put(F, c, "app", x.replace(/<head>/i, '<head><base href="' + C.supabaseUrl + "/storage/v1/object/public/assets/" + c.id + "/" + '">'));
  }

  window.BDGA = {
    client: sb,
    openApp: openApp,
    account: function (v) { ctxApp = pending && pending.c || null; show(v === "account" && !session ? "signin" : v || (session ? "account" : "signin")); },
    payInfo: function () { return payOn() ? pay : null; },
    payReady: function () { return pay ? Promise.resolve(pay) : loadPay(); },
    payPublic: function () { return pay; },
    sellers: function () { return loadSellers(); },
    sellersNow: function () { return sellers; },
    payQueue: function (q) { payQueueSet(q || []); },
    /* Página de membresía: estado de la cuenta y botón de pago. */
    access: function () { return { signed: !!session, a: access, email: session && session.user && session.user.email || "" }; },
    joinMember: async function () {
      if (!session) { ctxApp = null; return show("signup"); }
      show("account"); busy = true; msg = null; render();
      try { await payStart("pay_membership_start"); } catch (x) { busy = false; msg = { k: "e", t: errText(x) }; render(); }
    },
    payOrder: function (oid) { return payStart("pay_order_start", { oid: oid }); },
    retry: function () { if (pending && pending.F && pending.F.isConnected) { delete cache[pending.c.id]; openApp(pending.c, pending.F, true); } }
  };

  (window.BDGA_Q || []).forEach(function (q) { if (q[1] && q[1].isConnected) openApp(q[0], q[1]); });
  window.BDGA_Q = [];

  refresh().then(function () {
    var pm = /[?&]pago=([A-Za-z0-9-]+)/.exec(location.search);
    if (/[?&](code|pago)=/.test(location.search)) try { history.replaceState(null, "", location.pathname + location.hash); } catch (e) {}
    if (pm && session) checkPay(pm[1]);
  });

  /* Al volver de Wompi (?pago=<referencia>): espera el aviso y muestra el resultado. */
  async function checkPay(ref) {
    payRef = { reference: ref }; payTries = 0; show("paying");
    while (payTries++ < 90) {
      var r = await sb.from("payments").select("status,kind,order_id").eq("reference", ref).maybeSingle();
      if (!r.error && r.data) {
        if (r.data.order_id) payQueueSet(payQueue().filter(function (x) { return x.oid !== r.data.order_id; }));
        payRef = { reference: ref, status: r.data.status, kind: r.data.kind };
        if (r.data.status !== "PENDING") { await refresh(); break; }
      }
      if (view === "paying" && !ov.hidden) render(); else return;
      await new Promise(function (ok) { setTimeout(ok, payTries < 20 ? 2000 : 5000); });
    }
    if (view === "paying" && !ov.hidden) render();
  }
})();
