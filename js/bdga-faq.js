/* Bodega · Centro de ayuda: preguntas frecuentes y chat.
   La base de conocimiento está aquí abajo (KB): para cambiar o agregar una respuesta,
   edita una entrada. Cada una tiene categoría, pregunta y respuesta en es/en, y
   palabras clave (k) que ayudan al chat a encontrarla.
   El chat responde al instante buscando en esta base; no usa servicios externos.
   Marcas en las respuestas: {price} = precio de la membresía, {status} = estado de la
   membresía de quien pregunta. */
(function () {
  "use strict";
  var CATS = [
    ["all", "Todo", "All"], ["apps", "Apps", "Apps"], ["member", "Membresía", "Membership"],
    ["account", "Cuenta", "Account"], ["shop", "Tienda", "Shop"], ["site", "La web", "The site"]
  ];
  var KB = [
    /* ---------- Apps ---------- */
    { id: "apps-list", c: "apps", go: "interactive",
      q: ["¿Qué apps tiene Bodega?", "Which apps does Bodega have?"],
      a: ["Siete: BDGA Sampler (sampler y secuenciador), Tee Studio (diseñador 3D de prendas), BDGA Studio (simulador de estudio fotográfico), BDGA Master Bus (procesador de mastering), BDGA Drawbook (atelier privado de dibujo), BDGA Blackbook (sketchbook) y Beat Vault (biblioteca y reproductor de beats). Todas están en Interactivo.",
          "Seven: BDGA Sampler (sampler & sequencer), Tee Studio (3D apparel designer), BDGA Studio (photo studio simulator), BDGA Master Bus (mastering processor), BDGA Drawbook (private drawing atelier), BDGA Blackbook (sketchbook) and Beat Vault (beat library & player). They all live in Interactive."],
      k: "apps aplicaciones herramientas cuales lista todas tools which list interactivo interactive" },
    { id: "apps-open", c: "apps", go: "interactive",
      q: ["¿Cómo abro una app?", "How do I open an app?"],
      a: ["Entra a Interactivo y enciende el motor deslizando el interruptor de cromo. Gira el anillo arrastrando, con la rueda del mouse o con las flechas, y haz clic en la pantalla del centro. La app se abre a pantalla completa; con «← Volver a Bodega» regresas al anillo, en la misma app.",
          "Go to Interactive and start the engine by sliding the chrome switch. Turn the ring by dragging, scrolling or with the arrows, then click the screen in the middle. The app opens full screen; «← Back to Bodega» takes you back to the ring, on the same app."],
      k: "abrir entrar usar iniciar abro ingresar open launch start use enter motor engine anillo ring carrusel" },
    { id: "apps-free", c: "apps", go: "interactive",
      q: ["¿Qué apps son gratis?", "Which apps are free?"],
      a: ["El BDGA Sampler es gratis con cualquier cuenta. Las otras seis (Tee Studio, BDGA Studio, Master Bus, Drawbook, Blackbook y Beat Vault) se abren con la membresía.",
          "The BDGA Sampler is free with any account. The other six (Tee Studio, BDGA Studio, Master Bus, Drawbook, Blackbook and Beat Vault) open with the membership."],
      k: "gratis gratuita free sin pagar costo cero bloqueada locked candado" },
    { id: "app-sampler", c: "apps", go: "c-sampler",
      q: ["¿Cómo funciona el BDGA Sampler?", "How does the BDGA Sampler work?"],
      a: ["Presiona POWER ON para que empiece a sonar. Toca los pads, graba secuencias y ajusta cada sonido en la pantalla. Mantén presionada cualquier zona vacía de la máquina para verla en 3D, y con el botón de la paleta la personalizas.",
          "Press POWER ON to start the sound. Play the pads, record sequences and shape each sound on the screen. Hold any empty part of the machine to see it in 3D, and use the palette button to customize it."],
      k: "sampler secuenciador sequencer pads beats sonido sound power 3d personalizar customize" },
    { id: "app-tee", c: "apps", go: "c-tee",
      q: ["¿Cómo funciona Tee Studio?", "How does Tee Studio work?"],
      a: ["Arrastra para girar la prenda. Agrega tu arte en PNG y exporta un render para mostrar tu diseño.",
          "Drag to turn the garment. Add your PNG art and export a render to show your design."],
      k: "tee studio camiseta prenda ropa diseno 3d png render garment shirt apparel merch" },
    { id: "app-studio", c: "apps", go: "c-studio",
      q: ["¿Cómo funciona BDGA Studio?", "How does BDGA Studio work?"],
      a: ["Es un simulador de estudio fotográfico: ingresa el tamaño de tu estudio, ubica luces y cámaras, y revisa la exposición antes de la sesión real.",
          "It's a photo studio simulator: enter your studio size, place lights and cameras, and check the exposure before the real shoot."],
      k: "studio estudio foto fotografia luces camaras exposicion simulador photo lights camera exposure audiovisual" },
    { id: "app-master", c: "apps", go: "c-master",
      q: ["¿Cómo funciona Master Bus?", "How does Master Bus work?"],
      a: ["Carga una canción, dale forma en el rack de procesadores y exporta el master.",
          "Load a song, shape it on the processor rack and export the master."],
      k: "master bus mastering masterizar cancion mezcla rack exportar song mix export audio" },
    { id: "app-draw", c: "apps", go: "c-drawbook",
      q: ["¿Qué son Drawbook y Blackbook?", "What are Drawbook and Blackbook?"],
      a: ["Dos apps de dibujo. En Drawbook empiezas un lienzo y dibujas; tus piezas se guardan en su archivo. Blackbook es un cuaderno de bocetos: lo abres y llenas sus páginas.",
          "Two drawing apps. In Drawbook you start a canvas and draw; your pieces are kept in its archive. Blackbook is a sketchbook: open it and fill its pages."],
      k: "drawbook blackbook dibujo dibujar lienzo boceto cuaderno sketch draw drawing canvas graffiti arte art" },
    { id: "app-vault", c: "apps", go: "c-beatvault",
      q: ["¿Qué es Beat Vault?", "What is Beat Vault?"],
      a: ["Una biblioteca de beats: explórala, reproduce los beats y guarda tus favoritos.",
          "A beat library: browse it, play the beats and keep your favourites."],
      k: "beat vault beats biblioteca favoritos reproducir library play favourites favorites" },
    { id: "apps-fs", c: "apps",
      q: ["¿Cómo salgo de una app o de la pantalla completa?", "How do I leave an app or full screen?"],
      a: ["Las apps se abren a pantalla completa. Con Esc o con la × sales de la pantalla completa, y con «← Volver a Bodega» vuelves al anillo de apps.",
          "Apps open full screen. Esc or × leaves full screen, and «← Back to Bodega» takes you back to the app ring."],
      k: "salir cerrar pantalla completa fullscreen esc volver exit close leave back" },
    { id: "apps-save", c: "apps",
      q: ["¿Se guarda lo que hago en las apps?", "Is my work in the apps saved?"],
      a: ["Depende de la app. Drawbook guarda tus piezas en su archivo. En Tee Studio exportas un render y en Master Bus exportas el master, que quedan en tu dispositivo.",
          "It depends on the app. Drawbook keeps your pieces in its archive. Tee Studio exports a render and Master Bus exports the master, saved to your device."],
      k: "guardar guarda guardado archivo exportar descargar save saved export download keep" },
    { id: "apps-device", c: "apps",
      q: ["¿Funcionan en el celular?", "Do they work on a phone?"],
      a: ["Las apps corren en el navegador, sin instalar nada, en computador o celular. Las de producción, como Master Bus o BDGA Studio, se aprovechan mejor en una pantalla grande.",
          "The apps run in the browser, nothing to install, on a computer or a phone. Production apps such as Master Bus or BDGA Studio work best on a large screen."],
      k: "celular movil telefono iphone android tablet ipad computador navegador instalar descargar phone mobile browser install" },
    { id: "apps-trouble", c: "apps",
      q: ["Una app no carga, ¿qué hago?", "An app won't load, what do I do?"],
      a: ["Revisa que hayas iniciado sesión y, si no es el Sampler, que tu membresía esté activa. Luego recarga la página. Si sigue sin abrir, escríbenos a hola@bodegacollective.net con el nombre de la app y tu navegador.",
          "Make sure you're signed in and, unless it's the Sampler, that your membership is active. Then reload the page. If it still won't open, write to hola@bodegacollective.net with the app name and your browser."],
      k: "no carga error falla negro pantalla bloqueada problema funciona abre lento sonido audio wont load broken black problem blocked" },
    { id: "apps-engine", c: "apps", go: "interactive",
      q: ["¿Qué es el motor de apps?", "What is the app engine?"],
      a: ["Es la entrada a las apps en Interactivo. Lo enciendes una vez por sesión deslizando el interruptor; mientras tanto se cargan las apps. El botón de apagado, arriba, te devuelve a esa pantalla.",
          "It's the doorway to the apps in Interactive. You start it once per session by sliding the switch, while the apps load. The power button at the top takes you back to that screen."],
      k: "motor encender interruptor deslizar apagar engine switch slide power" },

    /* ---------- Membresía ---------- */
    { id: "mem-what", c: "member", go: "membership",
      q: ["¿Qué incluye la membresía?", "What does the membership include?"],
      a: ["Abre todas las apps de Bodega por un mes: las seis de miembros más el Sampler, que siempre es gratis. No incluye las compras de la tienda.",
          "It opens every Bodega app for one month: the six member apps plus the Sampler, which is always free. Shop purchases are not included."],
      k: "membresia incluye beneficios que trae plan suscripcion miembro membership include benefits member subscription" },
    { id: "mem-price", c: "member", go: "membership",
      q: ["¿Cuánto cuesta la membresía?", "How much is the membership?"],
      a: ["{price} por un mes, en un solo pago y sin renovación automática.",
          "{price} for one month, a single payment with no auto-renewal."],
      k: "cuanto cuesta precio valor costo vale tarifa plata pesos price cost how much fee" },
    { id: "mem-renew", c: "member", go: "membership",
      q: ["¿Se renueva sola?", "Does it renew automatically?"],
      a: ["No. Nada se cobra solo: cada pago abre un mes y, cuando quieras otro, lo pagas tú.",
          "No. Nothing is charged on its own: each payment opens one month and, when you want another, you pay it yourself."],
      k: "renueva renovacion automatica cobro recurrente suscripcion cancelar renew auto renewal recurring cancel subscription" },
    { id: "mem-end", c: "member",
      q: ["¿Qué pasa cuando se acaba mi mes?", "What happens when my month ends?"],
      a: ["Las apps de miembros se vuelven a cerrar. Tu cuenta sigue, y el BDGA Sampler gratis también. Cuando quieras, pagas otro mes.",
          "The member apps lock again. Your account stays, and so does the free BDGA Sampler. Pay another month whenever you like."],
      k: "acaba termina vence vencimiento expira fin mes ends expire expired end" },
    { id: "mem-early", c: "member",
      q: ["¿Y si pago antes de que se acabe?", "And if I pay before it ends?"],
      a: ["El mes nuevo se suma después de la fecha que ya tienes. No pierdes ni un día.",
          "The new month is added after the date you already have. You don't lose a single day."],
      k: "antes adelantado sumar acumular dias early stack days before" },
    { id: "mem-pay", c: "member", go: "membership",
      q: ["¿Cómo pago la membresía?", "How do I pay for the membership?"],
      a: ["En Membresía, con «Hazte miembro». El pago se hace en Wompi, de Bancolombia: tarjeta, Nequi, PSE o Bancolombia. Los datos de tu tarjeta nunca pasan por esta página. PSE y Nequi pueden tardar unos minutos en confirmar; tu cuenta se actualiza sola.",
          "In Membership, with «Become a member». Payment is made on Wompi, by Bancolombia: card, Nequi, PSE or Bancolombia. Your card details never touch this site. PSE and Nequi can take a few minutes to confirm; your account updates on its own."],
      k: "pagar pago pague tarjeta credito debito nequi pse bancolombia wompi medios metodo pay payment card method" },
    { id: "mem-who", c: "member",
      q: ["¿A qué cuenta queda la membresía?", "Which account gets the membership?"],
      a: ["A la cuenta con la que hayas iniciado sesión al pagar. Si no tienes cuenta, primero la creas y luego pagas.",
          "The account that is signed in when you pay. If you don't have one, you create it first and then pay."],
      k: "cuenta queda asignada otra persona regalar compartir account which gift share someone" },
    { id: "mem-status", c: "member", go: "account",
      q: ["¿Hasta cuándo va mi membresía?", "Until when is my membership active?"],
      a: ["{status} También lo ves en tu cuenta, con el ícono de persona arriba a la derecha.",
          "{status} You can also see it in your account, with the person icon at the top right."],
      k: "hasta cuando fecha activa estado dias quedan vence mi membresia until date active status left" },
    { id: "mem-invoice", c: "member",
      q: ["Necesito factura o tuve un problema con un pago", "I need an invoice or had a problem with a payment"],
      a: ["Escríbenos a accounts@bodegacollective.net con el correo de tu cuenta y, si la tienes, la referencia del pago de Wompi. Lo revisamos y te respondemos.",
          "Write to accounts@bodegacollective.net with your account email and, if you have it, the Wompi payment reference. We'll look into it and reply."],
      k: "factura recibo comprobante problema pago fallo rechazado cobro cobraron cobrado doble dos veces reembolso devolucion dinero plata invoice receipt refund failed declined charged twice" },

    /* ---------- Cuenta ---------- */
    { id: "acc-create", c: "account",
      q: ["¿Cómo creo una cuenta?", "How do I create an account?"],
      a: ["Con el ícono de persona arriba a la derecha: elige crear cuenta, escribe tu correo y una contraseña, y confirma el correo con el link que te llega de accounts@bodegacollective.net. Crear la cuenta es gratis y ya te abre el Sampler.",
          "With the person icon at the top right: choose create account, enter your email and a password, and confirm your email with the link sent from accounts@bodegacollective.net. The account is free and already opens the Sampler."],
      k: "crear cuenta registrarme registro inscribirme abrir nueva sign up register create account join" },
    { id: "acc-mail", c: "account",
      q: ["No me llega el correo de confirmación", "The confirmation email doesn't arrive"],
      a: ["Revisa spam y promociones: llega de accounts@bodegacollective.net. Si pediste varios correos seguidos, espera una hora antes de intentar de nuevo. Si no aparece, escríbenos a accounts@bodegacollective.net.",
          "Check spam and promotions: it comes from accounts@bodegacollective.net. If you asked for several emails in a row, wait an hour before trying again. If it never shows up, write to accounts@bodegacollective.net."],
      k: "correo email confirmacion confirmar link llega spam verificar verification arrive inbox" },
    { id: "acc-pass", c: "account",
      q: ["Olvidé mi contraseña", "I forgot my password"],
      a: ["En la ventana para iniciar sesión, toca «¿Olvidaste tu contraseña?». Te enviamos un link al correo para elegir una nueva.",
          "In the sign-in window, tap «Forgot your password?». We'll email you a link to choose a new one."],
      k: "contrasena clave olvide olvido recuperar cambiar restablecer password forgot reset change login iniciar sesion" },
    { id: "acc-delete", c: "account",
      q: ["¿Cómo borro mi cuenta o mis datos?", "How do I delete my account or my data?"],
      a: ["Escríbenos a hola@bodegacollective.net desde el correo de tu cuenta. Puedes pedir conocer, corregir o borrar tus datos (Ley 1581 de 2012, habeas data).",
          "Write to hola@bodegacollective.net from your account email. You can ask to see, correct or delete your data (Colombian Law 1581 of 2012, habeas data)."],
      k: "borrar eliminar cuenta datos privacidad habeas data delete remove account data privacy" },
    { id: "acc-privacy", c: "account", go: "legal-privacy",
      q: ["¿Qué hacen con mis datos?", "What do you do with my data?"],
      a: ["Usamos tu nombre, correo y los datos del pedido solo para tu cuenta y tus compras. No vendemos tus datos y en esta página no se piden datos de tarjeta: los pagos van por Wompi.",
          "We use your name, email and order details only for your account and your purchases. We don't sell your data and this site never asks for card details: payments go through Wompi."],
      k: "datos privacidad seguridad seguro tarjeta informacion personal data privacy secure safe card personal" },

    /* ---------- Tienda ---------- */
    { id: "shop-what", c: "shop", go: "",
      q: ["¿Qué se vende en la tienda?", "What does the shop sell?"],
      a: ["Música, film y ropa independientes, hechos por quienes los venden. Encuentras todo en Comprar, con filtros por categoría.",
          "Independent music, film and clothing, made by the people who sell them. Everything is in Shop, with filters by category."],
      k: "tienda comprar productos venden ropa discos musica film merch catalogo shop buy products sell clothing records" },
    { id: "shop-pay", c: "shop",
      q: ["¿Cómo pago una compra?", "How do I pay for an order?"],
      a: ["Al finalizar el pedido eliges pagar en línea con Wompi (tarjeta, Nequi, PSE) o contra entrega. El pago le llega directo al vendedor; si tu carrito tiene productos de varios vendedores, cada uno envía y cobra por separado. Si no pagas en el momento, puedes hacerlo luego desde Mis pedidos.",
          "At checkout you choose to pay online with Wompi (card, Nequi, PSE) or on delivery. Payment goes straight to the seller; if your cart has items from several sellers, each one ships and charges separately. If you don't pay right away, you can do it later from My orders."],
      k: "pagar compra pedido carrito checkout contra entrega efectivo pay order cart cash delivery" },
    { id: "shop-ship", c: "shop", go: "legal-shipping",
      q: ["¿Cómo funcionan los envíos?", "How does shipping work?"],
      a: ["El costo de envío se calcula al pagar y cada vendedor envía su parte del pedido. Para tiempos y zonas de entrega en tu ciudad, escríbenos a hola@bodegacollective.net.",
          "Shipping cost is calculated at checkout and each seller ships their part of the order. For delivery times and areas in your city, write to hola@bodegacollective.net."],
      k: "envio envios domicilio entrega llega tiempo ciudad costo transportadora shipping delivery ship time city" },
    { id: "shop-return", c: "shop", go: "legal-shipping",
      q: ["¿Puedo devolver un producto?", "Can I return a product?"],
      a: ["Sí: puedes retractarte de una compra a distancia dentro de los 5 días hábiles siguientes a recibirla, si está sin usar y en su empaque original (Ley 1480 de 2011). Si llegó dañado o equivocado, escríbenos con fotos y tu número de pedido.",
          "Yes: you can withdraw from a distance purchase within 5 business days of receiving it, if it's unused and in its original packaging (Colombian Law 1480 of 2011). If it arrived damaged or wrong, write to us with photos and your order number."],
      k: "devolver devolucion retracto cambio reembolso danado equivocado garantia return refund exchange damaged wrong warranty" },
    { id: "shop-orders", c: "shop", go: "account",
      q: ["¿Dónde veo mis pedidos?", "Where do I see my orders?"],
      a: ["En tu cuenta (ícono de persona arriba a la derecha) → Mis pedidos. Desde ahí también puedes pagar un pedido pendiente.",
          "In your account (person icon at the top right) → My orders. You can also pay a pending order from there."],
      k: "pedidos mis pedidos orden estado seguimiento compra orders my orders status tracking" },
    { id: "shop-sell", c: "shop",
      q: ["¿Cómo vendo con Bodega?", "How do I sell with Bodega?"],
      a: ["Quienes venden son parte del equipo de Bodega: suben sus productos y eventos, cobran con su propia cuenta Wompi y Bodega les factura una comisión cada mes. Escríbenos a hola@bodegacollective.net con el asunto «Vender con Bodega» y cuéntanos qué haces.",
          "Sellers are part of the Bodega team: they upload their products and events, get paid on their own Wompi account and Bodega invoices them a commission each month. Write to hola@bodegacollective.net with the subject «Sell with Bodega» and tell us what you make."],
      k: "vender vendedor subir productos tienda mi trabajo exponer comision equipo artista sell seller upload commission artist team work" },

    /* ---------- La web ---------- */
    { id: "site-about", c: "site", go: "about",
      q: ["¿Qué es Bodega Collective?", "What is Bodega Collective?"],
      a: ["Una plataforma que reúne el trabajo de músicos, cineastas y diseñadores independientes. La tienda es la puerta; detrás, Bodega es un taller donde hacemos herramientas para quienes crean.",
          "A platform that brings together the work of independent musicians, filmmakers and designers. The shop is the doorway; behind it, Bodega is a workshop where we make tools for those who create."],
      k: "bodega collective colectivo quienes son que es about who nosotros" },
    { id: "site-gallery", c: "site", go: "collections",
      q: ["¿Qué hay en la Galería?", "What's in the Gallery?"],
      a: ["Rollos de película fotografiados por el colectivo. Puedes filtrarlos por marca de película y abrir cada rollo para ver todas sus fotos.",
          "Film rolls shot by the collective. You can filter them by film stock and open each roll to see all its photos."],
      k: "galeria fotos rollos pelicula analogo film rolls gallery photos analog kodak fuji cinestill" },
    { id: "site-events", c: "site", go: "events",
      q: ["¿Dónde veo los eventos?", "Where do I see the events?"],
      a: ["En Eventos está la agenda, con los próximos y los pasados. Cada evento muestra fecha, lugar y entrada; el más cercano aparece destacado arriba.",
          "Events has the agenda, upcoming and past. Each event shows its date, venue and entry; the next one is featured at the top."],
      k: "eventos agenda fiesta concierto proyeccion fecha lugar entrada boletas events agenda party concert date venue tickets" },
    { id: "site-lang", c: "site",
      q: ["¿Cómo cambio el idioma o el tema?", "How do I change the language or theme?"],
      a: ["Arriba a la derecha: EN / ES cambia el idioma, y el ícono de sol o luna cambia entre tema claro y oscuro.",
          "At the top right: EN / ES switches the language, and the sun or moon icon switches between light and dark theme."],
      k: "idioma ingles espanol tema claro oscuro modo noche language english spanish theme light dark mode" },
    { id: "site-contact", c: "site",
      q: ["¿Cómo los contacto?", "How do I contact you?"],
      a: ["Para lo general y para vender con Bodega: hola@bodegacollective.net. Para cuentas, membresía y pagos: accounts@bodegacollective.net. Leemos todo.",
          "For general questions and selling with Bodega: hola@bodegacollective.net. For accounts, membership and payments: accounts@bodegacollective.net. We read everything."],
      k: "contacto contactar correo email escribir hablar persona humano whatsapp telefono soporte ayuda contact write talk human support help phone" }
  ];

  var STOP = ("a al algo alguna como con cual cuales de del donde el en es esta este esto hay la las le lo los me mi mis o para pero por puedo puede que se si sin su sus te tengo tu un una uno y yo ya hacer hago hacen tienen tiene quiero quisiera necesito saber favor ustedes alguien " +
    "the an and are can do does how i is it my of on or to what where which with you your me am be get have want need please").split(" ");
  var STOPS = {}; STOP.forEach(function (w) { STOPS[w] = 1 });
  function norm(s) { return String(s || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9ñ]+/g, " ").trim() }
  function toks(s) { return norm(s).split(" ").filter(function (w) { return w.length > 1 && !STOPS[w] }) }
  function same(a, b) {
    if (a === b) return 1;
    var n = Math.min(a.length, b.length);
    if (n >= 4 && (a.indexOf(b) === 0 || b.indexOf(a) === 0)) return .85;
    if (n >= 5 && a.slice(0, 5) === b.slice(0, 5)) return .7;
    return 0;
  }
  var IDX = KB.map(function (e) {
    return { e: e, q: toks(e.q[0] + " " + e.q[1]), k: toks(e.k), a: toks(e.a[0] + " " + e.a[1]) };
  });
  function search(text) {
    var qt = toks(text); if (!qt.length) return [];
    return IDX.map(function (x) {
      var s = 0;
      qt.forEach(function (w) {
        var b = 0;
        x.q.forEach(function (v) { b = Math.max(b, same(w, v) * 3) });
        x.k.forEach(function (v) { b = Math.max(b, same(w, v) * 3) });
        if (b < 1) x.a.forEach(function (v) { b = Math.max(b, same(w, v)) });
        s += b;
      });
      return { e: x.e, s: s / Math.sqrt(qt.length) };
    }).filter(function (r) { return r.s > 0 }).sort(function (a, b) { return b.s - a.s || KB.indexOf(a.e) - KB.indexOf(b.e) });
  }

  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c] }) }
  function linkify(h) { return h.replace(/([a-z0-9._-]+@bodegacollective\.net)/gi, '<a href="mailto:$1">$1</a>') }

  /* Monta el centro de ayuda dentro de `root`. o = {lang, ctx(), go(route)} */
  function mount(root, o) {
    var L = o.lang === "es" ? 0 : 1, T = function (es, en) { return L ? en : es };
    function fill(s) {
      var c = o.ctx ? o.ctx() : {};
      return s.replace("{price}", c.price || "").replace("{status}", c.status || "");
    }
    var cat = "all", qv = "";
    root.innerHTML =
      '<div class="hlp">' +
      '<div class="hlp-faq">' +
      '<div class="hlp-hd"><span class="mbk">' + T("Preguntas frecuentes", "Frequently asked") + '</span><span class="hlp-n">' + KB.length + '</span></div>' +
      '<label class="hlp-sr"><svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><circle cx="11" cy="11" r="6.5" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M16 16l4.5 4.5" stroke="currentColor" stroke-width="1.6"/></svg>' +
      '<input type="search" autocomplete="off" placeholder="' + T("Busca: membresía, Sampler, envíos…", "Search: membership, Sampler, shipping…") + '" aria-label="' + T("Buscar en las preguntas", "Search the questions") + '"></label>' +
      '<div class="hlp-cats" role="tablist">' + CATS.map(function (c) { var n = c[0] === "all" ? KB.length : KB.filter(function (e) { return e.c === c[0] }).length; return '<button type="button" role="tab" data-c="' + c[0] + '"' + (c[0] === "all" ? ' class="on" aria-selected="true"' : ' aria-selected="false"') + '>' + esc(c[L + 1]) + '<sup>' + (n < 10 ? "0" : "") + n + '</sup></button>' }).join("") + '</div>' +
      '<div class="hlp-list"></div><div class="hlp-none" hidden></div>' +
      '</div>' +
      '<aside class="hlp-chat" aria-label="' + T("Chat de ayuda", "Help chat") + '">' +
      '<div class="hlp-ch"><span class="hlp-av" aria-hidden="true"><i></i></span><div><b>' + T("Asistente Bodega", "Bodega assistant") + '</b><em><i></i>' + T("En línea · responde al instante", "Online · answers instantly") + '</em></div></div>' +
      '<div class="hlp-log" role="log" aria-live="polite"></div>' +
      '<div class="hlp-sug"></div>' +
      '<form class="hlp-in"><input type="text" autocomplete="off" maxlength="300" placeholder="' + T("Escribe tu pregunta…", "Type your question…") + '" aria-label="' + T("Tu pregunta", "Your question") + '"><button type="submit" aria-label="' + T("Enviar", "Send") + '"><svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="M5 12h13M13 6l6 6-6 6" fill="none" stroke="currentColor" stroke-width="1.8"/></svg></button></form>' +
      '<div class="hlp-ft">' + T("Respuestas automáticas desde nuestra base. ¿Prefieres a una persona? ", "Automatic answers from our knowledge base. Rather talk to a person? ") + '<a href="mailto:hola@bodegacollective.net">hola@bodegacollective.net</a></div>' +
      '</aside></div>';
    var q = function (s) { return root.querySelector(s) };
    var list = q(".hlp-list"), none = q(".hlp-none"), log = q(".hlp-log"), sug = q(".hlp-sug"), inp = q(".hlp-in input");

    /* Preguntas frecuentes */
    function renderList() {
      var R = qv ? search(qv).filter(function (r) { return r.s >= 1 }).map(function (r) { return r.e }) : KB;
      if (cat !== "all") R = R.filter(function (e) { return e.c === cat });
      list.scrollTop = 0;
      list.innerHTML = R.map(function (e) {
        return '<details class="hlp-it" data-id="' + e.id + '"><summary><span class="hlp-qq">' + esc(e.q[L]) + '</span><i aria-hidden="true"></i></summary>' +
          '<div class="hlp-a"><div>' + linkify(esc(fill(e.a[L]))) + (e.go != null ? ' <button type="button" class="hlp-go" data-go="' + e.go + '">' + T("Ir", "Go") + ' →</button>' : '') + '</div></div></details>';
      }).join("");
      none.hidden = !!R.length;
      if (!R.length) none.innerHTML = T("Nada con eso en las preguntas. ", "Nothing like that in the questions. ") + '<button type="button" class="hlp-ask">' + T("Pregúntale al chat →", "Ask the chat →") + '</button>';
    }
    q(".hlp-cats").onclick = function (e) {
      var b = e.target.closest("button[data-c]"); if (!b) return; cat = b.dataset.c;
      [].forEach.call(this.children, function (x) { var on = x === b; x.classList.toggle("on", on); x.setAttribute("aria-selected", on) });
      renderList();
    };
    var st = 0;
    q(".hlp-sr input").addEventListener("input", function () { var v = this.value; clearTimeout(st); st = setTimeout(function () { qv = v.trim(); renderList() }, 120) });
    root.addEventListener("click", function (e) {
      var g = e.target.closest(".hlp-go"); if (g) { o.go(g.dataset.go); return }
      if (e.target.closest(".hlp-ask")) { inp.value = q(".hlp-sr input").value; inp.focus(); return }
      var s = e.target.closest(".hlp-sug button"); if (s) { ask(s.dataset.q || s.textContent); return }
    });
    list.addEventListener("toggle", function (e) {
      var d = e.target; if (!d.open) return;
      [].forEach.call(list.querySelectorAll("details[open]"), function (x) { if (x !== d) x.open = false });
      // que la respuesta abierta quede completa a la vista dentro de la lista
      setTimeout(function () {
        var r = d.getBoundingClientRect(), b = list.getBoundingClientRect(), over = r.bottom - (b.bottom - 36);
        if (r.top < b.top) list.scrollTop -= b.top - r.top + 8; else if (over > 0) list.scrollTop += Math.min(over, r.top - b.top);
      }, 30);
    }, true);

    /* Chat */
    function bubble(who, html) {
      var m = document.createElement("div"); m.className = "hlp-m " + who; m.innerHTML = html; log.appendChild(m);
      log.scrollTop = log.scrollHeight; return m;
    }
    function chips(arr) {
      sug.innerHTML = arr.map(function (e) { return '<button type="button" data-q="' + esc(e.q[L]) + '">' + esc(e.q[L]) + '</button>' }).join("");
    }
    var RM = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches, busy = 0;
    function type(m, text, after) {
      var words = text.split(" "), i = 0, body = m.querySelector(".hlp-tx");
      if (RM) { body.innerHTML = linkify(esc(text)); after(); return }
      (function tick() {
        i = Math.min(words.length, i + 2); body.innerHTML = linkify(esc(words.slice(0, i).join(" ")));
        log.scrollTop = log.scrollHeight;
        if (i < words.length) setTimeout(tick, 28); else after();
      })();
    }
    function reply(text, extra, rel) {
      var m = bubble("bot", '<span class="hlp-dots"><i></i><i></i><i></i></span>');
      busy++;
      setTimeout(function () {
        m.innerHTML = '<span class="hlp-tx"></span>';
        type(m, text, function () {
          if (extra) m.insertAdjacentHTML("beforeend", extra);
          busy--; log.scrollTop = log.scrollHeight;
          if (rel) chips(rel);
        });
      }, RM ? 0 : 420 + Math.min(500, text.length * 2));
    }
    function ask(text) {
      text = String(text || "").trim(); if (!text) return;
      bubble("me", esc(text)); inp.value = ""; sug.innerHTML = "";
      var n = norm(text), R = search(text);
      if (/^(hola|buenas|buenos dias|buenas tardes|buenas noches|hey|hi|hello|ola|que tal)( .*)?$/.test(n) && (!R.length || R[0].s < 2)) {
        reply(T("¡Hola! Soy el asistente de Bodega. Pregúntame por las apps, la membresía, tu cuenta, la tienda o la web.", "Hi! I'm the Bodega assistant. Ask me about the apps, the membership, your account, the shop or the site."), "", KB.filter(function (e) { return /^(apps-open|mem-price|apps-free|acc-create)$/.test(e.id) }));
        return;
      }
      if (/^(gracias|muchas gracias|thanks|thank you|listo|ok|vale|perfecto|genial)( .*)?$/.test(n) && (!R.length || R[0].s < 2)) {
        reply(T("¡Con gusto! Si te queda otra duda, aquí estoy.", "You're welcome! If anything else comes up, I'm here."), "", null);
        return;
      }
      if (!R.length || R[0].s < 1.6) {
        var mail = "mailto:hola@bodegacollective.net?subject=" + encodeURIComponent(T("Pregunta desde la web", "Question from the site")) + "&body=" + encodeURIComponent(text);
        reply(T("No tengo esa respuesta en mi base todavía. Escríbenos y te responde una persona del equipo.", "I don't have that answer in my knowledge base yet. Write to us and someone from the team will reply."),
          '<a class="hlp-mail" href="' + mail + '">' + T("Escribir a hola@bodegacollective.net", "Write to hola@bodegacollective.net") + ' →</a>',
          R.slice(0, 3).map(function (r) { return r.e }));
        return;
      }
      var e = R[0].e, rel = R.slice(1, 4).filter(function (r) { return r.s >= 1.2 }).map(function (r) { return r.e });
      reply(fill(e.a[L]), e.go != null ? '<button type="button" class="hlp-go" data-go="' + e.go + '">' + T("Ir allí", "Take me there") + ' →</button>' : "", rel);
    }
    q(".hlp-in").onsubmit = function (e) { e.preventDefault(); if (!busy) ask(inp.value) };
    bubble("bot", '<span class="hlp-tx">' + esc(T("¡Hola! Pregúntame lo que quieras sobre las apps, la membresía, tu cuenta o la tienda.", "Hi! Ask me anything about the apps, the membership, your account or the shop.")) + '</span>');
    chips(KB.filter(function (e) { return /^(apps-open|mem-price|mem-renew|shop-ship)$/.test(e.id) }));
    renderList();
  }

  window.BDGAHelp = { kb: KB, search: search, mount: mount };
})();
