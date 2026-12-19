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
  /* Lleva al checkout de Wompi con lo que devolvió la base (monto y firma). */
  function goWompi(d) {
    var back = location.origin + location.pathname + "?pago=" + encodeURIComponent(d.reference);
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
  css.textContent =
    ".bm-ov{position:fixed;inset:0;z-index:2147483000;background:rgba(0,0,0,.72);display:flex;align-items:center;justify-content:center;padding:16px}" +
    ".bm-ov[hidden]{display:none}" +
    ".bm-p{width:min(440px,100%);max-height:calc(100vh - 32px);overflow:auto;background:#0b0b0b;color:#f2f2f0;border:1px solid #2a2a2a;padding:28px 24px 24px;font:15px/1.5 'Helvetica Neue',Helvetica,Arial,sans-serif;position:relative}" +
    ".bm-p.wide{width:min(760px,100%)}" +
    ".bm-p h2{font:italic 400 34px/1.05 'Times New Roman',Times,serif;margin:0 0 6px}" +
    ".bm-p p{margin:8px 0;color:#bdbdb8}.bm-p p b{color:#f2f2f0}" +
    ".bm-p label{display:block;font-size:13px;color:#9a9a95;margin:14px 0 6px}" +
    ".bm-p input{width:100%;box-sizing:border-box;height:46px;padding:0 12px;font-size:16px;background:#141414;color:#fff;border:1px solid #333;border-radius:0}" +
    ".bm-p input:focus{outline:2px solid #fff;outline-offset:1px}" +
    ".bm-b{display:inline-flex;align-items:center;justify-content:center;min-height:44px;padding:0 18px;border:1px solid #f2f2f0;background:#f2f2f0;color:#0b0b0b;font:600 14px 'Helvetica Neue',Helvetica,Arial,sans-serif;cursor:pointer;margin:16px 8px 0 0}" +
    ".bm-b.o{background:transparent;color:#f2f2f0}.bm-b.s{min-height:36px;padding:0 12px;margin:0 0 0 6px;font-size:13px}.bm-b.r{border-color:#e5484d;color:#e5484d;background:transparent}" +
    ".bm-b:disabled{opacity:.5;cursor:wait}.bm-b:focus-visible,.bm-l:focus-visible,.bm-x:focus-visible{outline:2px solid #fff;outline-offset:2px}" +
    ".bm-l{background:none;border:0;color:#f2f2f0;text-decoration:underline;cursor:pointer;font:inherit;padding:10px 0;margin-right:16px}" +
    ".bm-x{position:absolute;top:8px;right:8px;width:44px;height:44px;background:none;border:0;color:#f2f2f0;font-size:24px;cursor:pointer}" +
    ".bm-m{margin-top:14px;padding:10px 12px;border:1px solid #333;font-size:14px}.bm-m.e{border-color:#e5484d;color:#ffb3b5}.bm-m.k{border-color:#3e9b5f;color:#b5f0c8}" +
    ".bm-st{display:flex;align-items:center;gap:10px;margin:16px 0 4px;padding:14px;border:1px solid #2a2a2a}.bm-dot{width:10px;height:10px;border-radius:50%;background:#555;flex:none}.bm-dot.on{background:#3e9b5f}" +
    ".bm-rows{margin-top:14px;border-top:1px solid #2a2a2a}.bm-row{display:flex;flex-wrap:wrap;align-items:center;gap:6px 10px;padding:10px 0;border-bottom:1px solid #2a2a2a}" +
    ".bm-row .em{flex:1 1 220px;overflow-wrap:anywhere}.bm-row small{display:block;color:#9a9a95}" +
    ".bm-tag{font-size:12px;padding:2px 8px;border:1px solid #444;color:#bdbdb8}.bm-tag.on{border-color:#3e9b5f;color:#b5f0c8}" +
    "#acct.bm-on{position:relative}#acct.bm-on::after{content:'';position:absolute;top:4px;right:2px;width:7px;height:7px;border-radius:50%;background:#3e9b5f}";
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
    if (/payments_not_configured/.test(m)) return T("Online payment isn’t available yet.", "El pago en línea todavía no está disponible.");
    if (/order_already_paid/.test(m)) return T("This order is already paid.", "Este pedido ya está pagado.");
    if (/order_cancelled/.test(m)) return T("This order was cancelled.", "Este pedido fue cancelado.");
    if (/product_unavailable/.test(m)) return T("A product in your order is no longer available.", "Un producto de tu pedido ya no está disponible.");
    if (/check constraint|membership_price/.test(m)) return T("Check the numbers: the price must be at least 1.500 COP.", "Revisa los números: el precio debe ser de al menos 1.500 COP.");
    return m || T("Something went wrong.", "Algo salió mal.");
  }

  /* ── Panel ── */
  function show(v, m) { view = v || view; msg = m || null; ov.hidden = false; render(); var f = P.querySelector("input,button.bm-b"); if (f) try { f.focus(); } catch (e) {} }
  function hide() { ov.hidden = true; msg = null; armed = null; }

  /* Vuelve a pintar el panel sin perder lo que la persona escribió en los campos. */
  function render0() {
    var keep = {}; P.querySelectorAll("input[id]").forEach(function (i) { keep[i.id] = i.value; });
    render();
    for (var k in keep) { var i = P.querySelector("#" + k); if (i && !i.readOnly) i.value = keep[k]; }
  }
  function msgHtml() { return msg ? '<div class="bm-m ' + (msg.k || "") + '" role="status">' + esc(msg.t) + "</div>" : ""; }
  function appName() { return pending && pending.c ? pending.c.title : ""; }

  function render() {
    var h = '<button class="bm-x" data-a="close" aria-label="' + T("Close", "Cerrar") + '">×</button>';
    P.classList.toggle("wide", view === "admin" || view === "paycfg");
    if (view === "signin" || view === "signup") {
      var up = view === "signup";
      h += "<h2>" + (up ? T("Create account", "Crear cuenta") : T("Sign in", "Iniciar sesión")) + "</h2>";
      if (pending && pending.c) h += "<p>" + (pending.c.id === "sampler"
        ? T("BDGA Sampler is free with an account.", "El BDGA Sampler es gratis con una cuenta.")
        : esc(appName()) + " " + T("is part of the Bodega membership: every app for " + PRICE + " a month.", "es parte de la membresía Bodega: todas las apps por " + PRICE + " al mes.")) + "</p>";
      h += '<form data-f="' + view + '"><label for="bm-em">' + T("Email", "Correo") + '</label><input id="bm-em" type="email" autocomplete="email" required>' +
        '<label for="bm-pw">' + T("Password", "Contraseña") + '</label><input id="bm-pw" type="password" minlength="8" autocomplete="' + (up ? "new-password" : "current-password") + '" required>' +
        '<button class="bm-b" type="submit"' + (busy ? " disabled" : "") + ">" + (up ? T("Create account", "Crear cuenta") : T("Sign in", "Entrar")) + "</button></form>" + msgHtml() +
        '<div style="margin-top:12px">' + (up ? '<button class="bm-l" data-a="signin">' + T("I already have an account", "Ya tengo cuenta") + "</button>"
          : '<button class="bm-l" data-a="signup">' + T("Create an account", "Crear una cuenta") + '</button><button class="bm-l" data-a="forgot">' + T("Forgot your password?", "¿Olvidaste tu contraseña?") + "</button>") + "</div>";
    } else if (view === "forgot") {
      h += "<h2>" + T("Reset password", "Recuperar contraseña") + "</h2><p>" + T("We’ll email you a link to choose a new password.", "Te enviamos un link al correo para elegir una contraseña nueva.") + "</p>" +
        '<form data-f="forgot"><label for="bm-em">' + T("Email", "Correo") + '</label><input id="bm-em" type="email" autocomplete="email" required><button class="bm-b" type="submit"' + (busy ? " disabled" : "") + ">" + T("Send link", "Enviar link") + "</button></form>" + msgHtml() +
        '<button class="bm-l" data-a="signin">' + T("Back to sign in", "Volver a iniciar sesión") + "</button>";
    } else if (view === "recovery") {
      h += "<h2>" + T("New password", "Contraseña nueva") + '</h2><form data-f="recovery"><label for="bm-pw">' + T("New password", "Contraseña nueva") + '</label><input id="bm-pw" type="password" minlength="8" autocomplete="new-password" required><button class="bm-b" type="submit"' + (busy ? " disabled" : "") + ">" + T("Save", "Guardar") + "</button></form>" + msgHtml();
    } else if (view === "account") {
      var on = access && access.active;
      h += "<h2>" + T("Your account", "Tu cuenta") + "</h2><p><b>" + esc(session && session.user && session.user.email) + "</b></p>" +
        '<div class="bm-st"><span class="bm-dot' + (on ? " on" : "") + '"></span><div>' +
        (on ? "<b>" + T("Membership active", "Membresía activa") + "</b><br><small>" + T("Until ", "Hasta el ") + esc(fmtDate(access.period_end)) + "</small>"
            : "<b>" + T("No membership", "Sin membresía") + "</b><br><small>" + T("Free account: BDGA Sampler", "Cuenta gratis: BDGA Sampler") + "</small>") + "</div></div>";
      if (payOn()) {
        if (!on) h += "<p>" + T("The Bodega membership opens every app for <b>" + esc(PRICE) + " a month</b>. Pay with card, Nequi, PSE and more.",
                                  "La membresía Bodega abre todas las apps por <b>" + esc(PRICE) + " al mes</b>. Paga con tarjeta, Nequi, PSE y más.") + "</p>";
        h += '<button class="bm-b" data-a="paymem"' + (busy ? " disabled" : "") + ">" + (on ? T("Add a month", "Sumar un mes") : T("Pay membership", "Pagar membresía")) + " · " + esc(PRICE) + "</button>";
        if (pay.test) h += '<p><small>' + T("Test mode: no real money is charged.", "Modo de pruebas: no se cobra dinero de verdad.") + "</small></p>";
      } else if (!on) h += "<p>" + T("The Bodega membership opens every app for <b>" + esc(PRICE) + " a month</b>. Online payment is coming soon; for now the Bodega team activates it.",
                                "La membresía Bodega abre todas las apps por <b>" + esc(PRICE) + " al mes</b>. Pronto podrás pagar aquí; por ahora el equipo de Bodega la activa.") + "</p>";
      h += '<button class="bm-b o" data-a="go" data-h="account">' + T("My orders", "Mis pedidos") + "</button>";
      if (access && access.is_admin) h += '<button class="bm-b" data-a="go" data-h="inventory">' + T("Manage the shop", "Administrar la tienda") + "</button>" +
        '<button class="bm-b" data-a="admin">' + T("Membership panel", "Panel de membresías") + "</button>" +
        '<button class="bm-b" data-a="paycfg">' + T("Payments (Wompi)", "Pagos (Wompi)") + "</button>";
      h += '<button class="bm-b o" data-a="signout">' + T("Sign out", "Cerrar sesión") + "</button>" + msgHtml();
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
      h += (kd === "order" ? '<button class="bm-b" data-a="go" data-h="account">' + T("My orders", "Mis pedidos") + "</button>" : '<button class="bm-b" data-a="account">' + T("My account", "Mi cuenta") + "</button>") + msgHtml();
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
    P.innerHTML = h;
  }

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
    if (a === "paymem") {
      busy = true; msg = null; render();
      try { await payStart("pay_membership_start"); } catch (x) { busy = false; msg = { k: "e", t: errText(x) }; render(); }
      return;
    }
    if (a === "go") { hide(); location.hash = b.dataset.h; return; }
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
    var back = location.origin + location.pathname;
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
    show(session ? "account" : "signin");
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
    var title = esc(c.title || ""), t, p, btns;
    if (kind === "loading") { t = title; p = T("Opening…", "Abriendo…"); btns = ""; }
    else if (kind === "login") {
      t = title;
      p = c.id === "sampler" ? T("Free with an account. Create one or sign in to play.", "Gratis con una cuenta. Crea una o inicia sesión para usarlo.")
                             : T("Part of the Bodega membership: every app for " + esc(PRICE) + " a month.", "Parte de la membresía Bodega: todas las apps por " + esc(PRICE) + " al mes.");
      btns = '<button onclick="parent.BDGA.account(\'signup\')">' + T("Create account", "Crear cuenta") + '</button><button class="o" onclick="parent.BDGA.account(\'signin\')">' + T("Sign in", "Iniciar sesión") + "</button>";
    } else if (kind === "member") {
      t = title;
      p = payOn() ? T("This app is part of the Bodega membership: every app for " + esc(PRICE) + " a month.", "Esta app es parte de la membresía Bodega: todas las apps por " + esc(PRICE) + " al mes.")
        : T("This app is part of the Bodega membership: every app for " + esc(PRICE) + " a month. Online payment is coming soon; for now the Bodega team activates it.",
            "Esta app es parte de la membresía Bodega: todas las apps por " + esc(PRICE) + " al mes. Pronto podrás pagar aquí; por ahora el equipo de Bodega la activa.");
      btns = '<button onclick="parent.BDGA.account(\'account\')">' + (payOn() ? T("Become a member", "Hazte miembro") : T("My account", "Mi cuenta")) + "</button>";
    } else {
      t = title; p = T("We couldn’t open the app. Check your connection and try again.", "No pudimos abrir la app. Revisa tu conexión e inténtalo de nuevo.");
      btns = '<button onclick="parent.BDGA.retry()">' + T("Try again", "Reintentar") + "</button>";
    }
    return '<!DOCTYPE html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>' +
      "html,body{height:100%;margin:0;background:#050505;color:#f2f2f0;font:16px/1.5 'Helvetica Neue',Helvetica,Arial,sans-serif}" +
      "main{min-height:100%;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;padding:24px;box-sizing:border-box}" +
      "h1{font:italic 400 clamp(32px,6vw,52px)/1.05 'Times New Roman',Times,serif;margin:0 0 12px}p{max-width:460px;color:#bdbdb8;margin:0 0 20px}" +
      "button{min-height:44px;padding:0 20px;margin:4px;border:1px solid #f2f2f0;background:#f2f2f0;color:#050505;font:600 14px 'Helvetica Neue',Helvetica,Arial,sans-serif;cursor:pointer}button.o{background:transparent;color:#f2f2f0}" +
      "</style></head><body><main><h1>" + t + "</h1><p>" + p + "</p><div>" + btns + "</div></main></body></html>";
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
    account: function (v) { show(v === "account" && !session ? "signin" : v || (session ? "account" : "signin")); },
    payInfo: function () { return payOn() ? pay : null; },
    payReady: function () { return pay ? Promise.resolve(pay) : loadPay(); },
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
      var r = await sb.from("payments").select("status,kind").eq("reference", ref).maybeSingle();
      if (!r.error && r.data) {
        payRef = { reference: ref, status: r.data.status, kind: r.data.kind };
        if (r.data.status !== "PENDING") { await refresh(); break; }
      }
      if (view === "paying" && !ov.hidden) render(); else return;
      await new Promise(function (ok) { setTimeout(ok, payTries < 20 ? 2000 : 5000); });
    }
    if (view === "paying" && !ov.hidden) render();
  }
})();
