/* Bodega Collective · la web: rutas, tienda, carrito, galería, eventos, cuenta e inventario
   (antes dentro de index.html). Se carga después de bdga-shop.js y antes de Supabase. */

/* Módulos que se cargan solo cuando su página los necesita (y en un momento libre, para que
   la siguiente visita sea instantánea): agenda de Eventos, anillo de Interactivo, planes de
   Membresía y ayuda de Colectivo. lz(g, cb): true si ya está; false si está cargando (cb corre
   al terminar); null si no se pudo cargar (la página usa su versión simple). */
var LZ={BDGAAgenda:"bdga-agenda.js",BDGARing:"bdga-ring.js",BDGAPlans:"bdga-plans.js",BDGAHelp:"bdga-faq.js"},lzS={},lzQ={};
function lz(g,cb){
  if(window[g])return true;
  if(lzS[g]===-1)return null;
  var q=lzQ[g]=lzQ[g]||[];if(cb&&q.indexOf(cb)<0)q.push(cb);
  if(!lzS[g]){lzS[g]=1;
    var ref=document.querySelector('script[src*="bdga-app.js"]'),sc=document.createElement("script");
    sc.src=(ref?ref.getAttribute("src"):"js/bdga-app.js").replace("bdga-app.js",LZ[g]);
    var done=function(ok){lzS[g]=ok&&window[g]?2:-1;var f=lzQ[g]||[];lzQ[g]=[];f.forEach(function(x){try{x()}catch(e){}})};
    sc.onload=function(){done(true)};sc.onerror=function(){done(false)};
    document.head.appendChild(sc)}
  return false;
}
function lzRoute(){route(true)}
window.addEventListener("load",function(){setTimeout(function(){var go=function(){Object.keys(LZ).forEach(function(g){lz(g)})};if(window.requestIdleCallback)requestIdleCallback(go,{timeout:4000});else go()},2500)});
/* Rutas: direcciones limpias (/shop/<id>, /events/<id>, /gallery/<id>…). Por dentro cada sección
   conserva su clave corta ("p-<id>", "events"…): bcH() la lee de la dirección y bcGo() navega.
   Los links viejos con # se pasan solos a la dirección nueva. El servidor los sirve con _redirects. */
var RT_OLD=/^(shop|cart|checkout|order|about|account|collections|interactive|events|inventory|upload-event|edit-event-.+|legal-.+|[pec]-.+)$/;
function h2p(h){h=String(h||"").replace(/^#/,"");var m,c;
  if(h==="home")return "/";
  if(!h||h==="shop")return "/shop";
  if(m=/^p-(.+)$/.exec(h))return "/shop/"+m[1];
  if(m=/^e-(.+)$/.exec(h))return "/events/"+m[1];
  if(m=/^c-(.+)$/.exec(h)){try{c=collById(m[1])}catch(e){}return (c&&c.tool?"/interactive/":"/gallery/")+m[1]}
  if(m=/^legal-(.+)$/.exec(h))return "/legal/"+m[1];
  if(m=/^edit-event-(.+)$/.exec(h))return "/inventory/event/"+m[1];
  if(h==="upload-event")return "/inventory/new-event";
  if(h==="collections")return "/gallery";
  if(h==="about")return "/collective";
  return "/"+h}
function p2h(p){try{p=decodeURIComponent(p||"/")}catch(e){}p=p.replace(/\/+$/,"");var m;
  if(!p)return "home";
  if(p==="/shop")return "";
  if(m=/^\/shop\/(.+)$/.exec(p))return "p-"+m[1];
  if(m=/^\/events\/(.+)$/.exec(p))return "e-"+m[1];
  if(m=/^\/(?:gallery|interactive)\/(.+)$/.exec(p))return "c-"+m[1];
  if(m=/^\/legal\/(.+)$/.exec(p))return "legal-"+m[1];
  if(m=/^\/inventory\/event\/(.+)$/.exec(p))return "edit-event-"+m[1];
  if(p==="/inventory/new-event")return "upload-event";
  if(p==="/gallery")return "collections";
  if(p==="/collective"||p==="/about")return "about";
  return p.slice(1)}
function bcH(){var h=p2h(location.pathname);return h?"#"+h:""}
function bcGo(h,rep){var p=h2p(h);if(p===location.pathname)return;try{history[rep?"replaceState":"pushState"](null,"",p)}catch(e){location.href=p;return}window.dispatchEvent(new Event("bcroute"))}
window.bcH=bcH;window.bcGo=bcGo;
/* Al cambiar de sección, la página se desvanece y la nueva aparece (css/eclipse.css: pgOut/pgIn) */
(function(){var go=bcGo,b=document.body,red=window.matchMedia&&matchMedia("(prefers-reduced-motion: reduce)").matches,sec=function(p){return String(p||"/").split("/")[1]||""},t1=0,t2=0;
  /* Una orden nueva reemplaza la que esperaba al desvanecido: antes la vieja llegaba después y ganaba */
  window.bcGo=bcGo=function(h,rep){var p=h2p(h);if(t1){clearTimeout(t1);t1=0;b.classList.remove("pgo")}if(p===location.pathname)return;
    if(red||sec(p)===sec(location.pathname)||b.classList.contains("lock"))return go(h,rep);
    clearTimeout(t2);b.classList.remove("pgi");b.classList.add("pgo");
    t1=setTimeout(function(){t1=0;go(h,rep);b.classList.remove("pgo");b.classList.add("pgi");t2=setTimeout(function(){b.classList.remove("pgi")},500)},180)}})();
window.addEventListener("popstate",function(){window.dispatchEvent(new Event("bcroute"))});
document.addEventListener("click",function(e){var a=e.target.closest&&e.target.closest('a[href^="/"]');if(!a||a.target||e.defaultPrevented||e.button||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return;var u=a.getAttribute("href");if(u.indexOf("//")===0||/^\/(img|js|css|fonts)\//.test(u))return;e.preventDefault();bcGo(p2h(u))});
var $=function(i){return document.getElementById(i)};
var grid=$("grid"),main=document.querySelector("main"),det=$("detail"),cartv=$("cartpage"),inv=$("inventory"),fl=$("filters"),cl=$("coltools");
var salesDocs=[],ost={},salesOk=false,myOrders=[],placing=false,pendingOid=null,P=[],loaded=false,db=null,assets=null,canEdit=false,f="all",tm,cart=(function(){try{var c=JSON.parse(localStorage.getItem("bc-cart")||"{}"),o={};for(var k in c){var q=Math.floor(Number(c[k]));if(q>0&&q<=99)o[k]=q}return o}catch(e){return{}}})(),eid=null,fm=[],sold={},orders=[],lastOrder=null,user=null,qs="";
function norm(s){return String(s==null?"":s).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"")}
var lang="en";try{lang=localStorage.getItem("bc-lang")||"en"}catch(e){}
var Z={es:{"All":"Todo","Filter":"Filtrar","Collective":"Colectivo","Strip":"Tira","View":"Ver","Open":"Abrir","Drag":"Arrastra","View mode":"Modo de vista","Music":"Música","Film":"Film","Merchandise":"Merch","Cart":"Carrito","Continue shopping":"Seguir comprando","Your cart":"Tu carrito","Back to cart":"Volver al carrito","Checkout":"Pagar","Full name":"Nombre completo","Email":"Correo electrónico","Phone":"Teléfono","City":"Ciudad","Address":"Dirección","Notes (optional)":"Notas (opcional)","Payment":"Pago","Pay on delivery":"Pago contra entrega","Bank transfer":"Transferencia bancaria","No card details are collected here. We’ll contact you to confirm payment.":"Aquí no se piden datos de tarjeta. Te contactaremos para confirmar el pago.","Place order":"Hacer pedido","Back to store":"Volver a la tienda","Inventory":"Inventario","New product":"Nuevo producto","Title":"Título","Artist or brand":"Artista o marca","Category":"Categoría","Price (COP)":"Precio (COP)","Available stock":"Stock disponible","Images (up to 9, first is the cover)":"Imágenes (hasta 9, la primera es la portada)","Save product":"Guardar producto","Cancel":"Cancelar","Shop":"Tienda","About":"Nosotros","Shipping":"Envío","Contact":"Contacto","Follow":"Síguenos","Music, film and merchandise made by independent creators.":"Música, Film y merch hechos por creadores independientes.","© 2026 Bodega Collective. All rights reserved.":"© 2026 Bodega Collective. Todos los derechos reservados.","Columns":"Columnas","columns":"columnas","Categories":"Categorías","Change layout":"Cambiar distribución","Language":"Idioma","Toggle dark mode":"Alternar modo oscuro","Account":"Cuenta","Not signed in":"Sin sesión","Visitor":"Visitante","Activation needed":"Falta activar","Blocked":"Bloqueada","Administrator":"Administrador","Master account":"Cuenta maestra","Sign in to see your orders. Admins manage the shop from here.":"Inicia sesión para ver tus pedidos. Los administradores manejan la tienda desde aquí.","This account has no admin access.":"Esta cuenta no tiene acceso de administrador.","This account is blocked. Contact the master account.":"Esta cuenta está bloqueada. Contacta a la cuenta maestra.","That code isn’t active. Check it and try again.":"Ese código no está activo. Revísalo e inténtalo de nuevo.","Enter the access code you received from the master account.":"Ingresa el código de acceso que te dio la cuenta maestra.","Activate":"Activar","Open inventory":"Abrir inventario","Administrator accounts":"Cuentas de administración","Access code":"Código de acceso","Linked to":"Vinculada a","Active":"Activa","Block":"Bloquear","Unblock":"Desbloquear","New provisional account":"Nueva cuenta provisional","No administrator accounts yet.":"Aún no hay cuentas de administración.","Someone":"Alguien","Sign in with an administrator account to manage the inventory.":"Inicia sesión con una cuenta de administración para gestionar el inventario.","Go to account":"Ir a la cuenta","Blocking or deleting an account here cuts off its access to the inventory. To remove someone from the site entirely, also remove them in Claude’s Share menu.":"Bloquear o eliminar una cuenta aquí le quita el acceso al inventario. Para sacar a alguien del sitio por completo, quítalo también en el menú Share de Claude.","Loading":"Cargando","Enter the shop":"Entrar a la tienda","Enter":"Entrar","Music, film and merchandise by independent creators":"Música, Film y merch de creadores independientes","Drag to reorder":"Arrastrar para ordenar","First":"Primero","Move up":"Subir","Move down":"Bajar","Order updated":"Orden actualizado","Couldn’t update order":"No se pudo cambiar el orden","Artist":"Artista","Photo":"Foto","Brand":"Marca","Direction":"Dirección","Runtime":"Duración","Edition":"Edición","Materials":"Materiales","Sizes":"Tallas","Color":"Color","Care":"Cuidado","Made in":"Hecho en","Description coming soon.":"Descripción próximamente.","Release date":"Fecha de publicación","Production":"Producción","Mixing":"Mezcla","Mastering":"Masterización","Label":"Sello","Format":"Formato","Genre":"Género","Description":"Descripción","Fabric":"Tela","Fit":"Calce","Styled":"Estilismo","Shop Now":"Comprar","About Bodega":"Sobre Bodega","Bodega Collective is a platform that brings together the work of independent musicians, filmmakers and designers.":"Bodega Collective es una plataforma que reúne el trabajo de músicos, cineastas y diseñadores independientes.","Every record, film and piece of clothing here is made by the people who sell it. We keep the shop small, the catalog curated and the artists in charge.":"Cada disco, película y prenda de aquí la hacen quienes la venden. Mantenemos la tienda pequeña, el catálogo curado y a los artistas al mando.","Questions, collaborations or want to join the collective? Write to us.":"¿Preguntas, colaboraciones o quieres unirte al colectivo? Escríbenos.","Search by title or artist":"Buscar por título o artista","No matching products.":"No hay productos que coincidan.","Add":"Agregar","Back":"Volver","Loading…":"Cargando…","Sign in to view the collection.":"Inicia sesión para ver la colección.","No products yet.":"Aún no hay productos.","Product not found.":"Producto no encontrado.","Sold out":"Agotado","sold out":"agotados","Low stock":"Poco stock","In stock":"En stock","in stock":"en stock","Your cart is empty.":"Tu carrito está vacío.","Browse the collection":"Explorar la colección","Subtotal":"Subtotal","Calculated at checkout":"Se calcula al pagar","Free":"Gratis","Remove":"Quitar","Remove one":"Quitar uno","Add one":"Agregar uno","Add to cart":"Agregar al carrito","Stock for":"Stock de","No more stock available":"No hay más stock disponible","Added":"Agregado","Saved":"Guardado","Deleted":"Borrado","Couldn’t delete":"No se pudo borrar","Stock updated":"Stock actualizado","Couldn’t update stock":"No se pudo actualizar el stock","Only editors can manage the inventory.":"Solo los editores pueden gestionar el inventario.","products":"productos","units in stock":"unidades en stock","stock value":"valor del stock","low":"con poco stock","No products yet. Add the first one.":"Aún no hay productos. Agrega el primero.","Product":"Producto","Price":"Precio","Stock":"Stock","Status":"Estado","Edit":"Editar","Delete":"Borrar","Confirm delete":"Confirmar borrado","Cover":"Portada","Image upload needs editor access.":"Subir imágenes requiere acceso de editor.","Uploading":"Subiendo","Upload failed":"Falló la carga","Add a title.":"Agrega un título.","Add a price.":"Agrega un precio.","Couldn’t save":"No se pudo guardar","Fill in your name, phone, address and city.":"Completa tu nombre, teléfono, dirección y ciudad.","Enter a valid email.":"Ingresa un correo válido.","Not enough stock for":"No hay stock suficiente de","Update your cart.":"Actualiza tu carrito.","Orders can’t be placed right now.":"No se pueden hacer pedidos en este momento.","Placing your order…":"Haciendo tu pedido…","Couldn’t place the order":"No se pudo hacer el pedido","Try again.":"Intenta de nuevo.","Thank you":"Gracias","Order":"Pedido","Delivery to":"Entrega en","You’ll pay on delivery.":"Pagarás contra entrega.","You chose bank transfer.":"Elegiste transferencia bancaria.","We’ll contact you at":"Te contactaremos en","to confirm.":"para confirmar.","No recent order.":"No hay pedidos recientes.","Orders":"Pedidos","No orders yet.":"Aún no hay pedidos.","Total":"Total","Front":"Frente","Rear":"Reverso","Side":"Lateral","Detail":"Detalle","Close-up":"Primer plano","Top":"Superior","Open":"Abierto","Edge":"Borde","In hand":"En mano"}};
Object.assign(Z.es,{"One payment, no auto-renewal":"Un solo pago, sin renovación automática"});
Object.assign(Z.es,{"Membership":"Membresía","Every Bodega app, one key.":"Todas las apps de Bodega, una llave.","Join the collective":"Únete al colectivo","Write to us":"Escríbenos","Studio":"Estudio","Next up":"Lo próximo","See the agenda":"Ver la agenda","Edition":"Edición","Est. 2026 · Independent":"Desde 2026 · Independiente","Terms":"Términos","Privacy":"Privacidad","Shipping & returns":"Envíos y devoluciones","Back to top ↑":"Volver arriba ↑"});
Object.assign(Z.es,{"Event":"Evento","Directions":"Cómo llegar","Share":"Compartir","Add to calendar":"Agregar al calendario","Members only":"Solo miembros","Dear creator,":"Para quien crea:","One membership opens":"Una membresía abre","every tool we make,":"todo lo que hacemos,","for a month at a time.":"un mes a la vez.","Seven private apps for sound, image and drawing. No subscription and no auto-renewal: when you want another month, you simply pay it.":"Siete apps privadas de sonido, imagen y dibujo. Sin suscripción y sin renovación automática: cuando quieras otro mes, simplemente lo pagas.","One month":"Un mes","Accept the invitation":"Aceptar la invitación","Become a member":"Hazte miembro","Good to know":"Para saber","Everything about the membership,":"Todo sobre la membresía,","in six lines.":"en seis renglones.","What’s included":"Qué incluye","Seven apps:":"Siete apps:","The Sampler is free with any account; the other six open with the membership.":"El Sampler es gratis con cualquier cuenta; las otras seis se abren con la membresía.","How you pay":"Cómo se paga","On Wompi, never on this site: card, Nequi, PSE or Bancolombia. We never see your card details.":"En Wompi, nunca en esta web: tarjeta, Nequi, PSE o Bancolombia. Nunca vemos los datos de tu tarjeta.","No auto-renewal":"Sin renovación automática","Each payment opens one month. Nothing is charged again: when it ends, the apps lock until you pay another month.":"Cada pago abre un mes. No se vuelve a cobrar nada: cuando termina, las apps se cierran hasta que pagues otro mes.","Paying early":"Pagar antes","If you pay before it ends, the new month is added on top of the days you have left.":"Si pagas antes de que termine, el mes nuevo se suma a los días que te quedan.","The shop is separate":"La tienda va aparte","The membership covers the apps. Records, films and clothing in the shop are paid on their own.":"La membresía cubre las apps. Los discos, películas y prendas de la tienda se pagan aparte.","Help with a payment":"Ayuda con un pago","Invoices or a problem with a charge:":"Facturas o un problema con un cobro:","Not ready?":"¿Aún no?","The Sampler is free":"El Sampler es gratis","with an account.":"con una cuenta.","Enclosed":"Incluye","Settled privately":"Se paga en privado","Paid on Wompi, never on this site. Card, Nequi, PSE or Bancolombia. Paying early stacks months; the Sampler stays free and shop purchases are paid separately.":"Se paga en Wompi, nunca en esta página. Tarjeta, Nequi, PSE o Bancolombia. Pagar antes suma meses; el Sampler sigue gratis y las compras de la tienda se pagan aparte."});
Object.assign(Z.es,{"Not signed in · you’ll create your account first":"Sin sesión · primero creas tu cuenta","a month.":"al mes.","Every Bodega app, one month at a time.":"Todas las apps de Bodega, un mes a la vez.","Or try the Sampler free":"O prueba el Sampler gratis","Paid on":"Se paga en","Card · Nequi · PSE · Bancolombia":"Tarjeta · Nequi · PSE · Bancolombia","No automatic charges":"Sin cobros automáticos","Test mode":"Modo de pruebas","What it opens":"Lo que abre","Nothing renews on its own":"Nada se renueva solo","Paying early never loses days":"Pagar antes no quita días","When you want another month, you pay it yourself.":"Cuando quieras otro mes, lo pagas tú.","The new month starts when the current one ends.":"El mes nuevo empieza cuando termina el actual.","The Sampler stays free":"El Sampler sigue gratis","When a month ends, your account and the Sampler stay.":"Cuando termina un mes, tu cuenta y el Sampler se quedan."});
Object.assign(Z.es,{"Every app":"Todas las apps","Members":"Miembros","Renews automatically":"Se renueva solo","Never":"Nunca","Shop purchases":"Compras de la tienda","Paid separately":"Se pagan aparte","Seven apps.":"Siete apps.","One key.":"Una llave.","open for you":"abiertas para ti","Free":"Gratis","How it works":"Cómo funciona","Pay a month.":"Pagas un mes.","Nothing renews.":"Nada se renueva solo.","Create your account":"Crea tu cuenta","Free · email":"Gratis · correo","Pay one month":"Paga un mes","Every app opens":"Se abren todas las apps","Right away":"Al instante","When the month ends the member apps lock again; your account and the Sampler stay. It goes to the account signed in when you pay.":"Cuando termina el mes, las apps de miembros se cierran; tu cuenta y el Sampler se quedan. La membresía es para la cuenta con la que pagas.","Plan your months":"Planea tus meses","One month less":"Un mes menos","One month more":"Un mes más","Paying early never loses days: the new month starts when the current one ends.":"Pagar antes no te quita días: el mes nuevo empieza cuando termina el actual.","Invoice or a problem with a payment?":"¿Factura o un problema con un pago?","Write to us":"Escríbenos","Payment":"Pago"});
Object.assign(Z.es,{"Only mine":"Solo lo mío","By":"De","View only":"Solo lectura","Only the person who uploaded this event can edit it.":"Solo quien subió este evento puede editarlo.","Connect your Wompi account first: the money from your products goes straight to it.":"Primero conecta tu cuenta Wompi: el dinero de tus productos llega directo a ella.","Master account":"Cuenta maestra"});
Object.assign(Z.es,{"per month":"al mes","Included":"Incluida","Members only":"Solo miembros","Steps":"Pasos","Done":"Listo","You are here":"Estás aquí","Calculator":"Calculadora","Months":"Meses","Paid on Wompi.":"Se paga en Wompi.","Never on this site.":"Nunca en esta página.","Your card details never touch this site: you type them on Wompi, by Bancolombia.":"Los datos de tu tarjeta nunca pasan por esta página: los escribes en Wompi, de Bancolombia.","From your phone":"Desde tu celular","Any Colombian bank":"Cualquier banco de Colombia","Straight from your account":"Directo desde tu cuenta","Membership":"Membresía","Every tool.":"Todas las herramientas.","One month at a time.":"Un mes a la vez.","Seven apps for sound, image and design. The Sampler is free with an account; the membership opens everything else.":"Siete apps de sonido, imagen y diseño. El Sampler es gratis con una cuenta; la membresía abre todo lo demás.","Create your free account":"Crea tu cuenta gratis","Add a month":"Sumar un mes","Open the apps":"Abrir las apps","Become a member":"Hazte miembro","Member until":"Miembro hasta el","Admin: every app":"Admin: todas las apps","Free account · BDGA Sampler":"Cuenta gratis · BDGA Sampler","How paying works":"Cómo se paga","month":"mes","months":"meses","Active until":"Activa hasta el","Free account":"Cuenta gratis","Visitor":"Visitante","Apps":"Apps","What’s included":"Qué incluye","Switch between a free account and a membership to see what opens.":"Cambia entre cuenta gratis y membresía para ver qué se abre.","Member":"Miembro","Free with an account":"Gratis con cuenta","Members":"Miembros","of":"de","apps open":"apps abiertas","Three steps, and nothing is charged automatically.":"Tres pasos, y nada se cobra solo.","Create your account":"Crea tu cuenta","Free, with your email. It already opens the BDGA Sampler.":"Gratis, con tu correo. Ya te abre el BDGA Sampler.","Pay one month":"Paga un mes","With Wompi: card, Nequi, PSE and more. You’re back here as soon as it’s done.":"Con Wompi: tarjeta, Nequi, PSE y más. Vuelves aquí apenas termines.","Everything opens":"Se abre todo","Your account unlocks every app right away, for one month from the payment.":"Tu cuenta abre todas las apps de inmediato, por un mes desde el pago.","Plan your months":"Calcula tus meses","Each payment adds one month. If you still have days left, the new month starts when they end: you never lose time.":"Cada pago suma un mes. Si aún te quedan días, el mes nuevo empieza cuando terminan: nunca pierdes tiempo.","Fewer months":"Menos meses","More months":"Más meses","You pay":"Pagas","Now":"Ahora","One payment.":"Un solo pago.","payments of":"pagos de","one per month, whenever you want.":"uno por mes, cuando quieras.","Counted from the end of your current month.":"Contados desde el final de tu mes actual.","Ways to pay":"Formas de pago","The payment is made on Wompi, by Bancolombia. Choose what suits you there.":"El pago se hace en Wompi, de Bancolombia. Allí eliges lo que te sirva.","Credit or debit card":"Tarjeta crédito o débito","Bancolombia button":"Botón Bancolombia","And more":"Y más","Your card details never touch this site: you type them on Wompi.":"Los datos de tu tarjeta nunca pasan por esta página: los escribes en Wompi.","PSE and Nequi can take a few minutes to confirm. Your account updates on its own.":"PSE y Nequi pueden tardar unos minutos en confirmar. Tu cuenta se actualiza sola.","Test mode: no real money is charged.":"Modo de pruebas: no se cobra dinero de verdad.","Questions":"Preguntas","Does it renew automatically?":"¿Se renueva sola?","No. Nothing is charged on its own: when you want another month, you pay it yourself.":"No. Nada se cobra solo: cuando quieras otro mes, lo pagas tú.","What happens when my month ends?":"¿Qué pasa cuando se acaba mi mes?","The member apps lock again. Your account stays, and so does the free BDGA Sampler.":"Las apps de miembros se vuelven a cerrar. Tu cuenta sigue, y el BDGA Sampler gratis también.","And if I pay before it ends?":"¿Y si pago antes de que se acabe?","The new month is added after the date you already have. You don’t lose a single day.":"El mes nuevo se suma después de la fecha que ya tienes. No pierdes ni un día.","Is the shop included?":"¿Incluye la tienda?","No. Records, films and merch are paid separately at checkout.":"No. Discos, películas y merch se pagan aparte al comprar.","Who gets the membership?":"¿A quién le queda la membresía?","The account that is signed in when you pay.":"A la cuenta con la que hayas iniciado sesión al pagar.","I need an invoice or have a problem with a payment":"Necesito factura o tuve un problema con un pago","Write to us and we’ll sort it out.":"Escríbenos y lo resolvemos.","Keep the tools open.":"Mantén las herramientas abiertas.","Open every tool.":"Abre todas las herramientas.","no automatic charges":"sin cobros automáticos","View flyer":"Ver flyer","Directions":"Cómo llegar","Share":"Compartir","Link copied":"Enlace copiado","days":"días","hrs":"horas","sec":"seg","Starts in":"Empieza en","Happening now":"Está pasando ahora","until":"hasta las","This event has ended":"Este evento ya pasó","Today":"Hoy","Tomorrow":"Mañana","In":"En","Ended":"Terminó","Live now":"En vivo","Seller":"Vendedor","Sold by":"Vendido por","Sold and shipped by":"Lo vende y lo envía","Payment goes directly to the seller.":"El pago le llega directo al vendedor.","Each seller ships and charges separately: this becomes":"Cada vendedor envía y cobra por separado: esto queda en","orders.":"pedidos.","You can pay it from My orders.":"Puedes pagarlo desde Mis pedidos.","Pay":"Pagar","Couldn’t start the payment":"No se pudo iniciar el pago","Part":"Parte","Free":"Gratis","Your order was split into":"Tu pedido se dividió en","one per seller.":"uno por vendedor.","Pay online (card, Nequi, PSE)":"Pagar en línea (tarjeta, Nequi, PSE)","Online (Wompi)":"En línea (Wompi)","Taking you to Wompi…":"Te llevamos a Wompi…","Online payments go through Wompi; card details never touch this site. Or pay on delivery.":"El pago en línea pasa por Wompi; los datos de tu tarjeta nunca tocan esta página. O paga contra entrega.","Your order was saved, but the payment couldn’t start":"Tu pedido quedó guardado, pero el pago no pudo empezar","We’ll contact you to confirm.":"Te contactamos para confirmarlo.","Art":"Arte","Private drawing atelier":"Atelier privado de dibujo","Sketchbook":"Libreta de bocetos","Beat library & player":"Biblioteca y reproductor de beats","Begin a canvas and draw. Your pieces are kept in the archive.":"Empieza un lienzo y dibuja. Tus piezas se guardan en el archivo.","Open the blackbook and fill its pages.":"Abre el blackbook y llena sus páginas.","Browse the library, play beats and keep your favourites.":"Explora la biblioteca, reproduce beats y guarda tus favoritos.","The shop is only the doorway. Behind it, Bodega is a workshop where we forge tools for those who create, in our own streets and in every corner of the world.":"La tienda es solo la puerta. Detrás, Bodega es un taller donde forjamos herramientas para quienes crean, en nuestras propias calles y en cada rincón del mundo.","Choose an app":"Elige una app","Back to Bodega":"Volver a Bodega","Exit full screen":"Salir de pantalla completa","apps":"apps","Choose an app to launch. Each one opens right here.":"Elige una app para abrir. Cada una se abre aquí mismo.","Launch":"Abrir","Next app":"Próxima app","Coming soon":"Próximamente","Made to be played":"Hecho para jugar","BDGA Interactive":"BDGA Interactivo","Sampler":"Sampler","Tee Studio":"Tee Studio","Sound":"Sonido","Apparel":"Prendas","Photo":"Foto","Photo studio simulator":"Simulador de estudio fotográfico","Enter your studio size, place lights and cameras, and check the exposure before the shoot.":"Ingresa las medidas de tu estudio, ubica luces y cámaras, y revisa la exposición antes de la sesión.","3D apparel designer":"Diseñador 3D de prendas","Sampler & sequencer":"Sampler y secuenciador","Mastering processor":"Procesador de mastering","Load a song, shape it on the rack and export the master.":"Carga una canción, dale forma en el rack y exporta el master.","Sixteen-step sampler & sequencer. Load sounds, build a beat, play it live.":"Sampler y secuenciador de 16 pasos. Carga sonidos, arma un beat y tócalo en vivo.","Design a tee, crewneck or cap in 3D. Drop your artwork, spin it, export a render.":"Diseña una camiseta, buzo o gorra en 3D. Sube tu arte, gíralo y exporta un render.","Drag to turn the garment. Add your PNG art, then export a render.":"Arrastra para girar la prenda. Agrega tu arte PNG y luego exporta un render.","Film Collections":"Colecciones de Film","Interactive":"Interactivo","Interactive instrument":"Instrumento interactivo","Full screen":"Pantalla completa","Close":"Cerrar","Press ENCENDER to start the sound. Works best with the phone sideways.":"Pulsa ENCENDER para activar el sonido. Funciona mejor con el teléfono horizontal.","Who is this admin?":"¿Quién es este admin?","e.g. Laura Gómez":"p. ej. Laura Gómez","Create code":"Crear código","The name helps you know who each code belongs to.":"El nombre te ayuda a saber a quién pertenece cada código.","People who can manage products and events.":"Personas que pueden gestionar productos y eventos.","Add admin":"Agregar admin","Add an admin to get a code":"Agrega un admin para obtener un código","Send them the code":"Envíale el código","They enter it in their Account":"Lo ingresa en su cuenta","Copy":"Copiar","Copied":"Copiado","Not activated yet":"Aún no activado","Products":"Productos","Units in stock":"Unidades en stock","Stock value":"Valor del stock","Low":"Bajo","Low · Sold out":"Bajo · Agotado","Upcoming":"Próximos","Upload an event":"Subir un evento","Edit event":"Editar evento","Publish event":"Publicar evento","Save changes":"Guardar cambios","Delete event":"Eliminar evento","Cancel":"Cancelar","required":"obligatorio","optional":"opcional","Event name":"Nombre del evento","Short subtitle":"Subtítulo corto","Type of event":"Tipo de evento","Write the type":"Escribe el tipo","What is it?":"¿Qué es?","When?":"¿Cuándo?","Where?":"¿Dónde?","Entry":"Entrada","More details":"Más detalles","Starts at":"Empieza a las","Ends at":"Termina a las","With a ticket or price":"Con boleta o precio","Free entry":"Entrada libre","Price or ticket info":"Precio o info de boleta","Description":"Descripción","Program in one line":"Programa en una línea","Type a name and press Enter":"Escribe un nombre y pulsa Enter","Add":"Agregar","Preview":"Vista previa","Card":"Card","On hover":"Al pasar el cursor","This is how it will look on the Events page.":"Así se verá en la página de Eventos.","Add the flyer":"Agrega el flyer","Click or drop an image here":"Haz clic o suelta una imagen aquí","Vertical image, 1080 × 1350 px (4:5). It’s the main picture of your event.":"Imagen vertical, 1080 × 1350 px (4:5). Es la foto principal de tu evento.","This image isn’t 4:5, so it will be cropped on the card.":"Esta imagen no es 4:5, se recortará en la card.","Sign in with an administrator account to upload events.":"Inicia sesión con una cuenta de administrador para subir eventos.","Go to account":"Ir a la cuenta","Missing":"Falta","The end time must be after the start":"La hora de fin debe ser después de la de inicio","Publishing…":"Publicando…","Event published":"Evento publicado","Uploading…":"Subiendo…","e.g. Muros Vivos":"p. ej. Muros Vivos","e.g. Graffiti Jam":"p. ej. Graffiti Jam","e.g. Bodega Yard":"p. ej. Bodega Yard","e.g. Bogotá, Colombia":"p. ej. Bogotá, Colombia","e.g. $30.000":"p. ej. $30.000","e.g. Live painting, DJ sets, food & drinks":"p. ej. Pintura en vivo, DJ sets, comida y bebidas","What will happen? Who is it for?":"¿Qué va a pasar? ¿Para quién es?","Event title":"Título del evento","Other":"Otro","Graffiti":"Graffiti","Music":"Música","Film":"Film","Party":"Fiesta","Market":"Mercado","Workshop":"Taller","Exhibition":"Exposición","View event":"Ver evento","Past":"Pasado","No upcoming events yet.":"Aún no hay eventos próximos.","New event":"Nuevo evento","Save event":"Guardar evento","Subtitle":"Subtítulo","Starts":"Empieza","Ends":"Termina","Flyer":"Flyer","Add flyer":"Agregar flyer","Program (one line)":"Programa (una línea)","Lineup (one per line)":"Line-up (uno por línea)","Vertical flyer, 1080 × 1350 px (4:5), as in the event card.":"Flyer vertical, 1080 × 1350 px (4:5), como en la card del evento.","Pick a date.":"Elige una fecha.","Add a flyer.":"Agrega un flyer.","Products":"Productos","Edit":"Editar","Remove":"Quitar","More events":"Más eventos","My orders":"Mis pedidos","You haven’t placed any orders yet.":"Aún no has hecho pedidos.","New":"Nuevo","Confirmed":"Confirmado","Paid":"Pagado","Shipped":"Enviado","Delivered":"Entregado","Cancelled":"Cancelado","Status":"Estado","Check stock":"Revisar stock","Total doesn’t match the lines":"El total no coincide con las líneas","Cancel this order and release its stock?":"¿Cancelar este pedido y liberar su stock?","Not enough stock for":"No hay stock suficiente de","Update your cart.":"Actualiza tu carrito.","Couldn’t place the order":"No se pudo hacer el pedido","Try again.":"Inténtalo de nuevo.","Some items may no longer be available. We’ll contact you to confirm your order.":"Algunos artículos podrían no estar disponibles. Te contactaremos para confirmar tu pedido.","Fill in your name, phone, address and city.":"Completa nombre, teléfono, dirección y ciudad.","Enter a valid email.":"Ingresa un correo válido.","Enter a valid phone number.":"Ingresa un teléfono válido.","Your cart is empty.":"Tu carrito está vacío.","Orders can’t be placed right now.":"No se pueden hacer pedidos ahora.","Placing your order…":"Haciendo tu pedido…","Add at least one photo.":"Agrega al menos una foto.","You don’t have permission to do this.":"No tienes permiso para hacer esto.","Events":"Eventos","Graffiti":"Graffiti","Details":"Detalles","Event not found.":"Evento no encontrado.","Date":"Fecha","Time":"Hora","Venue":"Lugar","City":"Ciudad","Entry":"Entrada","Program":"Programa","Presented by":"Presenta","Lineup":"Line-up","About the event":"Sobre el evento","RSVP":"Reservar","Upcoming events":"Próximos eventos","Add to calendar":"Agregar al calendario"});
function t(k){return lang==="es"&&Z.es.hasOwnProperty(k)?Z.es[k]:k}
var SCAN_SEL=".ab-con .ab-mk,.tile,.dhead,.line,.sum,.v,.slider,.mtext>*,.acard,#account .oh,.irow,.orow,.iform,.empty,#about p,.cont,.pay,.ft-top,.ft-nav button,.rcard,.gph,.gmeta,.spec,.cartwrap>*,#cartpage .line,.evsec,#interactive .itile,#homepage .hmr",seen={},rvIO=null,rvL=[],redM=window.matchMedia("(prefers-reduced-motion: reduce)").matches;
function scan(){
  if(redM||!("IntersectionObserver" in window))return;
  var iv=document.getElementById("intro");if(iv&&iv.style.display!=="none"&&!iv.classList.contains("out"))return;
  if(!rvIO)rvIO=new IntersectionObserver(function(es){es.forEach(function(en){
    if(!en.isIntersecting)return;var el=en.target;rvIO.unobserve(el);rvL.splice(rvL.indexOf(el)>>>0,1);
    requestAnimationFrame(function(){el.classList.add("in");if(el.dataset.rk)seen[el.dataset.rk]=1;setTimeout(function(){el.classList.remove("rv","in");el.style.removeProperty("--d")},3000)});
  })},{threshold:.1,rootMargin:"0px 0px -8% 0px"});
  /* lo que salió de la página deja de vigilarse (si no, se queda en memoria) */
  rvL=rvL.filter(function(e){if(e.isConnected)return true;rvIO.unobserve(e);return false});
  var vk=bcH()||"#shop",cnt={},n=0;
  document.querySelectorAll(SCAN_SEL).forEach(function(el){
    if(el.classList.contains("rv")||el.rvDone||el.closest(".slider")&&el!==el.closest(".slider")||el.closest("#intro")||el.closest("header,.banner,.sub,.langbar"))return;
    var c=(el.className||el.tagName).toString().split(" ")[0],k=vk+"|"+(el.dataset.id||c+(cnt[c]=(cnt[c]||0)+1));
    el.dataset.rk=k;el.rvDone=1;
    if(seen[k])return;
    el.style.setProperty("--d",(Math.min(n++,6)*0.13).toFixed(2)+"s");
    el.classList.add("rv");rvIO.observe(el);rvL.push(el);
  });
}
function tr(){
  var w=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT),n,L=[];
  while(n=w.nextNode()){var pn=n.parentNode.nodeName;if(pn!=="SCRIPT"&&pn!=="STYLE"&&!(n.parentNode.closest&&n.parentNode.closest('[translate="no"]')))L.push(n)}
  L.forEach(function(n){var o=n.__o!==undefined?n.__o:n.nodeValue,k=o.trim();if(!Z.es.hasOwnProperty(k))return;if(n.__o===undefined)n.__o=o;n.nodeValue=lang==="es"?o.replace(k,Z.es[k]):o});
  $("q").placeholder=t("Search by title or artist");
  document.querySelectorAll("[aria-label]").forEach(function(e){var o=e.getAttribute("data-ol");if(o===null){o=e.getAttribute("aria-label");e.setAttribute("data-ol",o)}e.setAttribute("aria-label",lang==="es"&&Z.es.hasOwnProperty(o)?Z.es[o]:o)});
  scan();
}
function setLang(l){lang=l;try{localStorage.setItem("bc-lang",l)}catch(e){}document.documentElement.lang=l;buildMenu();badge();refresh()}
var LOGO="";
function esc(s){return String(s==null?"":s).replace(/[&<>"']/g,function(c){return{"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]})}
function fmt(p){return "$"+Number(p).toLocaleString(lang==="es"?"es-CO":"en-US")}
function img(id){id=String(id||"");return /[\/.]/.test(id)?id:window.BDGA_SHOP?window.BDGA_SHOP+id:"/_blob/"+id}
function byId(i){return P.filter(function(p){return p.id===i})[0]}
function cover2(p){return p.images&&p.images[1]?'<img class="cover cover2" alt="" loading="lazy" decoding="async" src="'+imgS(p.images[1])+'" data-full="'+img(p.images[1])+'" onerror="if(this.dataset.full&&this.src!==this.dataset.full)this.src=this.dataset.full">':''}
/* En las cuadrículas va la copia chica de la foto (<id>_s, la sube bdga-shop.js); si no existe, la grande. */
function imgS(id){var u=img(id);return /[\/.]/.test(String(id||""))?u:u+"_s"}
function cover(p){return p.images&&p.images[0]?'<img class="cover" alt="" loading="lazy" decoding="async" src="'+imgS(p.images[0])+'" data-full="'+img(p.images[0])+'" onerror="if(this.dataset.full&&this.src!==this.dataset.full)this.src=this.dataset.full">':''}
function st(p){return p.stock<=0?"Sold out":p.stock<=3?"Low stock":"In stock"}
function pruneCart(){if(!P.length)return;var ch=false;for(var k in cart){var p=byId(k);if(!p||p.stock<=0){delete cart[k];ch=true}else if(cart[k]>p.stock){cart[k]=p.stock;ch=true}}if(ch)badge()}
function calc(){P.forEach(function(p){p.stock=Math.max(0,(p.raw||0)-(sold[p.id]||0))})}
function toast(m){var e=$("cartmsg");e.textContent=t(m);e.classList.add("on");clearTimeout(tm);tm=setTimeout(function(){e.classList.remove("on")},1800)}
function saveCart(){try{localStorage.setItem("bc-cart",JSON.stringify(cart))}catch(e){}}
function badge(){saveCart();var c=0;for(var k in cart)c+=cart[k];var cb=$("cart");cb.innerHTML='<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 4h2.5l2.2 10.2a1 1 0 0 0 1 .8h8.6a1 1 0 0 0 1-.8L20 8H6.3"/><circle cx="9.5" cy="19.5" r="1.3"/><circle cx="17" cy="19.5" r="1.3"/></svg><span class="cn">'+c+'</span>';cb.setAttribute("aria-label",t("Cart")+" ("+c+")")}
function addItem(id){var p=byId(id);if(!p)return;var q=cart[id]||0;if(q>=p.stock){toast("No more stock available");return}cart[id]=q+1;badge();toast(t("Added")+": "+p.name)}
function group(id,fn){var g=$(id);g.onclick=function(e){var b=e.target.closest("button");if(!b)return;g.querySelectorAll("button").forEach(function(x){x.setAttribute("aria-pressed",x===b)});fn(b)}}
function render(){
  grid.innerHTML="";
  var L=P.filter(function(p){return (f==="all"||p.cat===f)&&(!qs||norm(p.name).indexOf(qs)>-1||norm(p.artist).indexOf(qs)>-1)});
  if(!L.length){grid.innerHTML='<p class="empty">'+(!loaded?"Loading…":!db?"Sign in to view the collection.":(qs||f!=="all")&&P.length?"No matching products.":"No products yet.")+'</p>';return}
  L.forEach(function(p){
    var d=document.createElement("article"),out=p.stock<=0;d.className="tile link";d.dataset.cur="View";d.tabIndex=0;d.dataset.id=p.id;
    d.innerHTML='<div class="pimg">'+cover(p)+cover2(p)+'</div><span class="tag">'+esc(t(p.cat))+(out?' · '+t("Sold out"):'')+'</span><div class="info"><div><h2>'+esc(p.name)+'</h2><span>'+esc(p.artist)+' · '+fmt(p.price)+'</span></div><button class="add"'+(out?' disabled':'')+' aria-label="'+t("Add to cart")+': '+esc(p.name)+'">Add</button></div>';
    d.querySelector(".add").onclick=function(){addItem(p.id)};
    d.onclick=function(e){if(!e.target.closest(".add"))bcGo("p-"+p.id)};
    d.onkeydown=function(e){if(e.key==="Enter"&&e.target===d)bcGo("p-"+p.id)};
    grid.appendChild(d);
  });
}
var ARR='<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M19 12H5"/><path d="M12 19l-7-7 7-7"/></svg>';
function backBtn(){return '<button id="back" class="back" aria-label="Back">'+ARR+'</button>'}
function vbox(p,i,l,cls){var im=(p.images||[])[i];return '<div class="v '+(cls||"")+'">'+(im?'<img class="cover" alt="'+esc(p.name+" – "+l)+'" src="'+img(im)+'">':'<span>'+l+'</span>')+'</div>'}
function infoBlock(p,who,rows){return '<div class="mtext"><div><h3>'+t(who)+'</h3><p class="aname">'+esc(p.artist)+'</p>'+(p.desc?'<p>'+esc(p.desc)+'</p>':'<p class="dim">'+t("Description coming soon.")+'</p>')+'</div><dl class="spec">'+rows.map(function(r){return '<dt>'+t(r[0])+'</dt><dd>'+(p[r[1]]?esc(p[r[1]]):"—")+'</dd>'}).join("")+'</dl></div>'}
var SL={Music:["Front","Rear","Booklet","Disc","Detail","In hand"],Film:["Front","Rear","Detail","Close-up","Edge","In hand"],Merchandise:["Front","Rear","Detail","Fabric","Fit","Styled"]};
function slider(p){
  var lb=SL[p.cat]||SL.Film,n=(p.images||[]).length,N=n?Math.max(n,2):6,a=[],i;
  for(i=0;i<N;i++)a.push(vbox(p,i,lb[i]||("Photo "+(i+1)),"sl"));
  var loop=N>2,h=a.join(""),cl=function(x){return x.replace('<div class="v','<div aria-hidden="true" class="v')};
  if(loop)h=a.slice(-2).map(cl).join("")+h+a.slice(0,2).map(cl).join("");
  return '<div class="slider" id="slider" data-n="'+N+'" data-loop="'+(loop?1:0)+'">'+h+'</div>';
}
var slR=null;
function initSlider(){
  var s=$("slider");if(!s)return;
  var N=+s.dataset.n,loop=s.dataset.loop==="1",B=loop?2:0,paused=false,drag=false,sx=0,sl=0,tm2;
  var auto=!window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  function step(){var c=s.children;return c.length>1?c[1].offsetLeft-c[0].offsetLeft:s.clientWidth}
  var ls=step();
  function jump(x){s.style.scrollSnapType="none";s.scrollLeft=x;requestAnimationFrame(function(){s.style.scrollSnapType=""})}
  function norm(){if(!loop||drag)return;var st=step(),k=Math.round(s.scrollLeft/st);if(k<B)jump(s.scrollLeft+N*st);else if(k>=B+N)jump(s.scrollLeft-N*st)}
  if(loop)s.scrollLeft=B*ls;
  s.addEventListener("scroll",function(){clearTimeout(tm2);tm2=setTimeout(norm,140)});
  function onR(){if(!document.body.contains(s)){window.removeEventListener("resize",onR);return}var st=step();s.scrollLeft=Math.round(s.scrollLeft/ls)*st;ls=st}
  if(slR)window.removeEventListener("resize",slR);slR=onR;window.addEventListener("resize",onR);
  s.addEventListener("pointerenter",function(){paused=true});
  s.addEventListener("pointerleave",function(){paused=false});
  s.addEventListener("pointerdown",function(e){if(e.pointerType!=="mouse")return;drag=true;sx=e.clientX;sl=s.scrollLeft;s.classList.add("drag");s.setPointerCapture(e.pointerId)});
  s.addEventListener("pointermove",function(e){if(drag)s.scrollLeft=sl-(e.clientX-sx)});
  function end(){if(!drag)return;drag=false;s.classList.remove("drag");clearTimeout(tm2);tm2=setTimeout(norm,250)}
  s.addEventListener("pointerup",end);s.addEventListener("pointercancel",end);
  if(auto){var tmr=setInterval(function(){
    if(!document.body.contains(s)){clearInterval(tmr);return}
    if(paused||drag)return;
    var mx=s.scrollWidth-s.clientWidth;if(mx<=4)return;
    if(!loop&&s.scrollLeft>=mx-4)s.scrollTo({left:0,behavior:"smooth"});else s.scrollBy({left:step(),behavior:"smooth"});
  },4000)}
}
function renderDetail(id){
  var p=byId(id),D=det;
  if(!p){D.innerHTML='<div class="dhead">'+backBtn()+'</div><p class="empty">'+(loaded?"Product not found.":"Loading…")+'</p>';$("back").onclick=function(){bcGo("")};return}
  var head='<div class="dhead">'+backBtn()+'<div><h2>'+esc(p.name)+'</h2><span>'+esc(p.artist)+' · '+fmt(p.price)+' · '+(p.stock>0?p.stock+' '+t("in stock"):t("Sold out"))+'</span></div><button class="add" id="dadd"'+(p.stock<=0?' disabled':'')+'>Add</button></div>',info;
  if(p.cat==="Music")info=infoBlock(p,"Artist",[["Release date","released"],["Production","producer"],["Mixing","mixing"],["Mastering","mastering"],["Label","label"],["Format","format"],["Genre","genre"]]);
  else if(p.cat==="Merchandise")info=infoBlock(p,"Brand",[["Materials","materials"],["Sizes","sizes"],["Color","color"],["Care","care"],["Made in","origin"]]);
  else info=infoBlock(p,"Artist",[["Release date","released"],["Direction","director"],["Runtime","runtime"],["Format","format"],["Language","language"],["Edition","edition"]]);
  if(p.seller)info+='<p class="soldby">'+t("Sold and shipped by")+' <b>'+esc(sellerName(p.seller))+'</b>. '+t("Payment goes directly to the seller.")+'</p>';
  D.innerHTML=head+slider(p)+info;
  $("back").onclick=function(){bcGo("")};
  $("dadd").onclick=function(){addItem(id)};
  initSlider();
}
function renderCart(){
  var B=$("cartbody"),ks=Object.keys(cart).filter(function(k){return byId(k)&&cart[k]>0}),tot=0;
  $("cont").hidden=!ks.length;if(!ks.length){B.innerHTML='<p class="empty">Your cart is empty.</p><button class="add" data-a="shop">Browse the collection</button>';return}
  var rows=ks.map(function(k){var p=byId(k),q=Math.min(cart[k],p.stock);tot+=p.price*q;
    return '<div class="line"><div class="thumb">'+cover(p)+'</div><div><h2>'+esc(p.name)+'</h2><span>'+esc(p.artist)+' · '+esc(t(p.cat))+'</span><br><span>'+fmt(p.price)+'</span></div><div class="ctl"><div class="qty"><button data-a="dec" data-i="'+k+'" aria-label="Remove one">−</button><span>'+q+'</span><button data-a="inc" data-i="'+k+'" aria-label="Add one">+</button></div><div class="lt">'+fmt(p.price*q)+'</div><button data-a="rm" data-i="'+k+'">Remove</button></div></div>'});
  B.innerHTML='<div class="cartwrap"><div>'+rows.join("")+'</div><aside class="sum"><div class="srow"><span>Subtotal</span><b>'+fmt(tot)+'</b></div><div class="srow"><span>Shipping</span><span>Calculated at checkout</span></div><button class="add" data-a="checkout">Checkout</button></aside></div>';
}
$("cartbody").onclick=function(e){
  var b=e.target.closest("button");if(!b)return;var a=b.dataset.a,i=b.dataset.i;
  if(a==="shop"){bcGo("");return}
  if(a==="checkout"){bcGo("checkout");return}
  if(a==="inc"){if(cart[i]<byId(i).stock)cart[i]++;else toast("No more stock available")}
  if(a==="dec")cart[i]--;
  if(a==="rm")cart[i]=0;
  if(cart[i]<=0)delete cart[i];
  badge();renderCart();
};
var syncP=function(){};
/* Solo se vuelve a pintar si los productos cambiaron. */
var lastPK=null;
function applyP(docs){
  var k=JSON.stringify(docs.map(function(d){return [d.id,d.data()]}));if(loaded&&k===lastPK)return;lastPK=k;
  P=docs.map(function(d){return Object.assign({id:d.id,images:[],stock:0,price:0},d.data())});P.forEach(function(p){p.raw=p.stock});calc();pruneCart();
  P.sort(function(a,b){return (b.order||0)-(a.order||0)});
  loaded=true;refresh();
}
function parsePrice(v){v=String(v).replace(/[^\d.,]/g,"");if(!v)return NaN;if(/^\d{1,3}([.,]\d{3})+$/.test(v))v=v.replace(/[.,]/g,"");else v=v.replace(",",".");return Number(v)}
function msg(m){$("fmsg").textContent=t(m)}
function xMin(x){var m=evTm(x);if(m==null)return"";var h=Math.floor(m/60),n=m%60;return (h<10?"0":"")+h+":"+(n<10?"0":"")+n}
var uS=null,uMode="card";
var UCATS=["Graffiti","Music","Film","Party","Market","Workshop","Exhibition"];
function uDoc(){
  var d=uS;return{title:d.title.trim(),sub:d.sub.trim(),cat:d.cat.trim(),date:d.date,start:d.start,end:d.end,venue:d.venue.trim(),city:d.city.trim(),price:d.free?"Free entry":d.price.trim(),flyer:d.flyer,bg:d.bg||"",fmt:d.fmt.trim(),desc:d.desc.trim(),lineup:d.lineup.slice()}
}
function uEvent(){var d=uDoc(),e=evNorm(uS.id||"preview",d);if(!d.date)e.nodate=true;if(!e.title)e.title=t("Event title");return e}
function uPreview(){var P=$("upcard");if(!P)return;P.innerHTML=evCardHtml(uEvent(),uMode==="hover"?"evforce":"");P.firstChild.removeAttribute("tabindex");tr()}
function uCats(){var cs=UCATS.slice(),cur=uS.cat,other=cur&&UCATS.indexOf(cur)<0;$("uecats").innerHTML=cs.map(function(c){return '<button type="button" class="chip" data-c="'+c+'" aria-pressed="'+(cur===c)+'">'+t(c)+'</button>'}).join("")+'<button type="button" class="chip" data-c="__o" aria-pressed="'+(other||uS.catOther)+'">'+t("Other")+'</button>';$("ueco").hidden=!(other||uS.catOther)}
function uLine(){$("uelc").innerHTML=uS.lineup.map(function(n,i){return '<span class="chip on">'+esc(n)+'<button type="button" data-i="'+i+'" aria-label="'+t("Remove")+'">×</button></span>'}).join("")}
function uFly(){
  var F=$("upfly");
  F.innerHTML=uS.busy?'<div class="updz"><span>'+t("Uploading…")+'</span></div>':uS.flyer?'<div class="upimg"><img src="'+esc(evFly(uS.flyer))+'" alt=""></div><div class="upact"><button type="button" data-a="rep">'+t("Replace")+'</button><button type="button" data-a="rm">'+t("Remove")+'</button></div>'+(uS.warn?'<p class="uphint upwarn">'+t("This image isn’t 4:5, so it will be cropped on the card.")+'</p>':''):'<button type="button" class="updz" data-a="rep"><b>+</b><span>'+t("Add the flyer")+'</span><small>'+t("Click or drop an image here")+'</small></button>';
}
function uBg(){
  var F=$("upbg");if(!F)return;
  F.innerHTML=uS.bgBusy?'<div class="updz"><span>'+t("Uploading…")+'</span></div>':uS.bg?'<div class="upbgi"><img src="'+esc(evFly(uS.bg))+'" alt=""></div><div class="upact"><button type="button" data-a="rep">'+t("Replace")+'</button><button type="button" data-a="rm">'+t("Remove")+'</button></div>':'<button type="button" class="updz" data-a="rep"><b>+</b><span>'+t("Add a background")+'</span></button>';
}
function renderEvUp(h){
  var V=$("evup"),id=h.indexOf("edit-event-")===0?h.slice(11):null,ex=id?EVENTS.filter(function(x){return x.id===id})[0]:null;
  var head='<div class="dhead">'+backBtn()+'<div><h2>'+t(id?"Edit event":"Upload an event")+'</h2></div></div>',back=function(){$("back").onclick=function(){bcGo("account")}};
  V.dataset.built="";
  if(!canEdit){V.innerHTML=head+'<p class="empty">'+t("Sign in with an administrator account to upload events.")+'</p><button class="add" id="togo2">'+t("Go to account")+'</button>';back();$("togo2").onclick=function(){bcGo("account")};tr();return}
  if(id&&!ex){V.innerHTML=head+(evLoaded?'<p class="empty">'+t("Event not found.")+'</p>':'');back();tr();return}
  if(ex&&!mine(ex.raw)){V.innerHTML=head+'<p class="empty">'+t("Only the person who uploaded this event can edit it.")+'</p>';back();tr();return}
  var r=ex?ex.raw:{},pr=typeof r.price==="string"?r.price:"";
  uS={id:id,flyer:r.flyer||"",bg:r.bg||"",title:r.title||"",sub:r.sub||"",cat:r.cat||"",catOther:false,date:r.date||"",start:xMin(r.start),end:xMin(r.end),venue:r.venue||"",city:typeof r.city==="string"?r.city:"",free:!pr||/^free/i.test(pr),price:/^free/i.test(pr)?"":pr,fmt:typeof r.fmt==="string"?r.fmt:"",desc:typeof r.desc==="string"?r.desc:"",lineup:(r.lineup||[]).slice(),busy:false,warn:false};
  uMode="card";
  var req='<em class="req">'+t("required")+'</em>',opt='<em class="opt">'+t("optional")+'</em>';
  V.innerHTML=head+'<div class="up"><div class="upf" id="upf">'+
   '<section class="ups"><h3><i>1</i>'+t("Flyer")+req+'</h3><div id="upfly" class="upfly" tabindex="0"></div><input id="upfi" type="file" accept="image/*" hidden><p class="uphint">'+t("Vertical image, 1080 × 1350 px (4:5). It’s the main picture of your event.")+'</p><div class="upl upbgw"><span>'+t("Background image")+opt+'</span><div id="upbg" class="upbg"></div><input id="upbi" type="file" accept="image/*" hidden><p class="uphint">'+t("Horizontal, 1920 × 1080 px. It fills the screen behind your card on the Events page. Without it, the flyer is used.")+'</p></div></section>'+
   '<section class="ups"><h3><i>2</i>'+t("What is it?")+'</h3><div class="upg"><label><span>'+t("Event name")+req+'</span><input id="uet" type="text" maxlength="80" placeholder="'+t("e.g. Muros Vivos")+'"></label><label><span>'+t("Short subtitle")+opt+'</span><input id="ues" type="text" maxlength="80" placeholder="'+t("e.g. Graffiti Jam")+'"></label></div><div class="upl"><span>'+t("Type of event")+req+'</span><div id="uecats" class="chips"></div><input id="ueco" type="text" maxlength="30" hidden placeholder="'+t("Write the type")+'"></div></section>'+
   '<section class="ups"><h3><i>3</i>'+t("When?")+'</h3><div class="upg upg3"><label><span>'+t("Date")+req+'</span><input id="ued" type="date"></label><label><span>'+t("Starts at")+opt+'</span><input id="uest" type="time"></label><label><span>'+t("Ends at")+opt+'</span><input id="ueen" type="time"></label></div></section>'+
   '<section class="ups"><h3><i>4</i>'+t("Where?")+'</h3><div class="upg"><label><span>'+t("Venue")+req+'</span><input id="uev" type="text" maxlength="80" placeholder="'+t("e.g. Bodega Yard")+'"></label><label><span>'+t("City")+opt+'</span><input id="ueci" type="text" maxlength="60" placeholder="'+t("e.g. Bogotá, Colombia")+'"></label></div></section>'+
   '<section class="ups"><h3><i>5</i>'+t("Entry")+'</h3><div class="chips" id="ueent"></div><label id="uepw" class="upg1" hidden>'+t("Price or ticket info")+'<input id="uep" type="text" maxlength="40" placeholder="'+t("e.g. $30.000")+'"></label></section>'+
   '<section class="ups"><h3><i>6</i>'+t("More details")+opt+'</h3><label class="upg1">'+t("Description")+'<textarea id="uedsc" rows="4" maxlength="1500" placeholder="'+t("What will happen? Who is it for?")+'"></textarea></label><label class="upg1">'+t("Program in one line")+'<input id="uefm" type="text" maxlength="120" placeholder="'+t("e.g. Live painting, DJ sets, food & drinks")+'"></label><div class="upl"><span>'+t("Lineup")+'</span><div class="upadd"><input id="uel" type="text" maxlength="60" placeholder="'+t("Type a name and press Enter")+'"><button type="button" id="ueladd">'+t("Add")+'</button></div><div id="uelc" class="chips"></div></div></section>'+
   '</div><aside class="upv"><div class="upvt"><span>'+t("Preview")+'</span><div class="upseg" id="upseg"><button type="button" data-m="card" aria-pressed="true">'+t("Card")+'</button><button type="button" data-m="hover" aria-pressed="false">'+t("On hover")+'</button></div></div><div id="upcard" class="upcard"></div><p class="uphint">'+t("This is how it will look on the Events page.")+'</p></aside></div>'+
   '<div class="upbar"><span id="upmsg" class="upmsg" role="status"></span>'+(id?'<button type="button" id="updel">'+t("Delete event")+'</button>':'')+'<button type="button" id="upcancel">'+t("Cancel")+'</button><button type="button" class="add" id="uppub">'+t(id?"Save changes":"Publish event")+'</button></div>';
  back();
  var set=function(k,v){var el=$(k);if(el)el.value=v};
  set("uet",uS.title);set("ues",uS.sub);set("ued",uS.date);set("uest",uS.start);set("ueen",uS.end);set("uev",uS.venue);set("ueci",uS.city);set("uep",uS.price);set("uedsc",uS.desc);set("uefm",uS.fmt);set("ueco",uS.cat&&UCATS.indexOf(uS.cat)<0?uS.cat:"");
  var ent=function(){$("ueent").innerHTML='<button type="button" class="chip" data-f="1" aria-pressed="'+uS.free+'">'+t("Free entry")+'</button><button type="button" class="chip" data-f="0" aria-pressed="'+!uS.free+'">'+t("With a ticket or price")+'</button>';$("uepw").hidden=uS.free};
  uFly();uBg();uCats();ent();uLine();uPreview();
  $("upbg").onclick=function(e){var b=e.target.closest("button");if(!b)return;if(b.dataset.a==="rep")$("upbi").click();if(b.dataset.a==="rm"){uS.bg="";uBg()}};
  $("upbi").onchange=async function(){var f=this.files&&this.files[0];this.value="";if(!f)return;
    if(!/^image\//.test(f.type)){$("upmsg").textContent=t("Choose image files.");return}
    if(!assets){$("upmsg").textContent=t("Image upload needs editor access.");return}
    uS.bgBusy=true;uBg();$("upmsg").textContent="";
    try{var r=await withTO(assets.upload(f),60000);uS.bg=r.id}catch(er){$("upmsg").textContent=t("Upload failed")+": "+(er&&(er.message||er.code)||"error")}
    uS.bgBusy=false;uBg()};
  var P=V.querySelector(".up"),bad=function(el){if(el)el.classList.remove("bad")};
  var map={uet:"title",ues:"sub",ued:"date",uest:"start",ueen:"end",uev:"venue",ueci:"city",uep:"price",uedsc:"desc",uefm:"fmt"};
  P.addEventListener("input",function(e){var k=map[e.target.id];if(k){uS[k]=e.target.value;bad(e.target);uPreview()}if(e.target.id==="ueco"){uS.cat=e.target.value;uPreview()}});
  $("uecats").onclick=function(e){var b=e.target.closest("button");if(!b)return;var c=b.dataset.c;if(c==="__o"){uS.catOther=true;uS.cat=$("ueco").value;uCats();$("ueco").focus()}else{uS.catOther=false;uS.cat=c;$("ueco").value="";uCats()}$("uecats").classList.remove("bad");uPreview()};
  $("ueent").onclick=function(e){var b=e.target.closest("button");if(!b)return;uS.free=b.dataset.f==="1";ent();if(!uS.free)$("uep").focus();uPreview()};
  var addL=function(){var el=$("uel"),v=el.value.trim();if(!v)return;if(uS.lineup.length<30&&uS.lineup.indexOf(v)<0)uS.lineup.push(v);el.value="";uLine()};
  $("ueladd").onclick=addL;$("uel").onkeydown=function(e){if(e.key==="Enter"){e.preventDefault();addL()}};
  $("uelc").onclick=function(e){var b=e.target.closest("button");if(b){uS.lineup.splice(+b.dataset.i,1);uLine()}};
  $("upseg").onclick=function(e){var b=e.target.closest("button");if(!b)return;uMode=b.dataset.m;[].forEach.call($("upseg").children,function(x){x.setAttribute("aria-pressed",x===b)});uPreview()};
  var pick=function(){$("upfi").click()};
  $("upfly").onclick=function(e){var b=e.target.closest("button");if(!b)return;if(b.dataset.a==="rep")pick();if(b.dataset.a==="rm"){uS.flyer="";uS.warn=false;uFly();uPreview()}};
  $("upfly").onkeydown=function(e){if((e.key==="Enter"||e.key===" ")&&!uS.flyer&&e.target===this){e.preventDefault();pick()}};
  var up1=async function(f){
    if(!f)return;if(!/^image\//.test(f.type)){$("upmsg").textContent=t("Choose image files.");return}
    if(!assets){$("upmsg").textContent=t("Image upload needs editor access.");return}
    uS.busy=true;uFly();$("upmsg").textContent="";
    try{
      var r=await withTO(assets.upload(f),60000);uS.flyer=r.id;$("upfly").classList.remove("bad");
      await new Promise(function(ok){var im=new Image();im.onload=function(){uS.warn=Math.abs(im.naturalWidth/im.naturalHeight-0.8)>0.06;ok()};im.onerror=ok;im.src=URL.createObjectURL(f)});
    }catch(er){$("upmsg").textContent=t("Upload failed")+": "+(er&&(er.message||er.code)||"error")}
    uS.busy=false;uFly();uPreview();
  };
  $("upfi").onchange=function(){var f=this.files&&this.files[0];this.value="";up1(f)};
  var fl=$("upfly");["dragenter","dragover"].forEach(function(n){fl.addEventListener(n,function(e){e.preventDefault();fl.classList.add("drag")})});["dragleave","drop"].forEach(function(n){fl.addEventListener(n,function(e){e.preventDefault();fl.classList.remove("drag")})});
  fl.addEventListener("drop",function(e){var f=e.dataTransfer&&e.dataTransfer.files&&e.dataTransfer.files[0];up1(f)});
  $("upcancel").onclick=function(){bcGo("account")};
  if($("updel"))$("updel").onclick=function(){var b=this;if(b.dataset.arm){withTO(db.doc("events/"+uS.id).delete()).then(function(){toast("Deleted");bcGo("events")}).catch(function(){$("upmsg").textContent=t("Couldn’t delete")})}else{b.dataset.arm="1";b.textContent=t("Confirm delete");setTimeout(function(){if(b.dataset.arm){delete b.dataset.arm;b.textContent=t("Delete event")}},4000)}};
  $("uppub").onclick=async function(){
    if(!canEdit||!db){$("upmsg").textContent=t("You don’t have permission to do this.");return}
    if(uS.busy)return;
    var d=uDoc(),miss=[];
    var chk=function(ok,el,name){if(!ok){miss.push(name);if(el)el.classList.add("bad")}};
    chk(!!d.flyer,$("upfly"),t("Flyer"));chk(!!d.title,$("uet"),t("Event name"));chk(!!d.cat,$("uecats"),t("Type of event"));chk(/^\d{4}-\d{2}-\d{2}$/.test(d.date),$("ued"),t("Date"));chk(!!d.venue,$("uev"),t("Venue"));
    if(!uS.free)chk(!!d.price,$("uep"),t("Price or ticket info"));
    if(d.start&&d.end&&d.end<=d.start)miss.push(t("The end time must be after the start"));
    if(miss.length){$("upmsg").textContent=t("Missing")+": "+miss.join(", ");var f=V.querySelector(".bad");if(f)f.scrollIntoView({block:"center",behavior:"smooth"});return}
    var id2=uS.id;if(!id2){var base=d.title.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g,"").replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"").slice(0,30)||"event";do{id2=base+"-"+Math.random().toString(36).slice(2,7)}while(EVENTS.some(function(x){return x.id===id2}))}
    var old=EVENTS.filter(function(x){return x.id===id2})[0];d.createdAt=old&&old.raw.createdAt||Date.now();if(old&&typeof old.raw.order==="number")d.order=old.raw.order;else if(!old&&EVENTS.length&&EVENTS.every(function(x){return typeof x.raw.order==="number"}))d.order=Math.max.apply(null,EVENTS.map(function(x){return x.raw.order}))+1;
    this.disabled=true;$("upmsg").textContent=t("Publishing…");
    try{await withTO(db.doc("events/"+id2).set(d));toast(uS.id?"Saved":"Event published");bcGo("events")}
    catch(er){$("upmsg").textContent=t("Couldn’t save")+": "+(er&&(er.code||er.message)||"error");this.disabled=false}
  };
  V.dataset.built=h;tr();
}
function iStats(a){$("istats").className="istats n"+a.length;$("istats").innerHTML=a.map(function(x){return '<div class="ist'+(x[2]?' '+x[2]:'')+'"><span>'+t(x[1])+'</span><b>'+esc(String(x[0]))+'</b></div>'}).join("")}
function iTabs(){var b=$("itabs").children;b[0].innerHTML='<span>'+t("Products")+'</span><em>'+P.length+'</em>';b[1].innerHTML='<span>'+t("Events")+'</span><em>'+EVENTS.length+'</em>'}
function renderXAdm(){
  var L=$("xlist");if(!L)return;
  if(!canEdit){L.innerHTML="";return}
  var q=norm($("iq").value.trim()),F=EVENTS.filter(function(e){return (!iMine||ownedBy(e.raw))&&(!q||norm([e.title,e.sub,e.venue,e.cat,evL(e.city)].join(" ")).indexOf(q)>-1)});
  var up=EVENTS.filter(function(e){return !e.past}).length;
  iStats([[EVENTS.length,"Events"],[up,"Upcoming"],[EVENTS.length-up,"Past"]]);iTabs();
  if(!EVENTS.length){L.innerHTML='<p class="empty">'+t("No events yet. Add the first one.")+'</p>';return}
  if(!F.length){L.innerHTML='<p class="empty">'+t("No matching events.")+'</p>';return}
  L.innerHTML='<div class="irow ev ih"><span></span><span></span><span>'+t("Event")+'</span><span>'+t("Category")+'</span><span>'+t("Date")+'</span><span>'+t("Venue")+'</span><span>'+t("Entry")+'</span><span></span></div>'+F.map(function(e){
    var own=mine(e.raw);return '<div class="irow ev" data-id="'+esc(e.id)+'">'+(q||iMine||!isMaster?'<div></div>':'<div class="grip" role="img" aria-label="'+t("Drag to reorder")+'" title="'+t("Drag to reorder")+'">⋮⋮</div>')+'<div class="ith">'+(e.raw.flyer?'<img class="cover" alt="" loading="lazy" src="'+esc(evFlyAdm(e.raw.flyer))+'">':'')+'</div><div><b>'+esc(e.title)+'</b><br><span>'+esc(e.sub||"")+'</span><span class="iby">'+t("By")+' '+esc(ownerName(e.raw))+'</span></div><div>'+esc(e.cat?t(e.cat):"—")+'</div><div>'+esc(evDate(e))+(e.past?' <span class="mst">'+t("Past")+'</span>':'')+'</div><div>'+esc(e.venue||"—")+'</div><div>'+esc(e.price?evL(e.price):"—")+'</div><div class="bar">'+(own?'<button data-a="xedit" data-id="'+esc(e.id)+'">'+t("Edit")+'</button><button data-a="xdel" data-id="'+esc(e.id)+'">'+t("Delete")+'</button>':'<span class="ro">'+t("View only")+'</span>')+'</div></div>'}).join("");
}

$("itabs").onclick=function(e){var b=e.target.closest("button");if(!b)return;$("inventory").dataset.tab=b.dataset.t;[].forEach.call($("itabs").children,function(x){x.setAttribute("aria-pressed",x===b)});renderInv();tr()};
var xg=null;
function xOthers(){return [].slice.call($("xlist").querySelectorAll(".irow[data-id]")).filter(function(r){return r!==xg.row})}
function xMark(k){var rs=xOthers();rs.forEach(function(r){r.classList.remove("ins-top","ins-bot")});if(k<rs.length)rs[k].classList.add("ins-top");else if(rs.length)rs[rs.length-1].classList.add("ins-bot")}
$("xlist").addEventListener("pointerdown",function(e){var g=e.target.closest(".grip");if(!g||!isMaster||!db)return;var row=g.closest(".irow");xg={id:row.dataset.id,row:row,idx:null};row.classList.add("dragging");g.setPointerCapture(e.pointerId);e.preventDefault()});
$("xlist").addEventListener("pointermove",function(e){if(!xg)return;var y=e.clientY,k=0;xOthers().forEach(function(r){var b=r.getBoundingClientRect();if(y>b.top+b.height/2)k++});xg.idx=k;xMark(k);if(y<70)window.scrollBy(0,-14);else if(y>window.innerHeight-70)window.scrollBy(0,14)});
function xEnd(e){
  if(!xg)return;var d=xg;xg=null;d.row.classList.remove("dragging");
  [].forEach.call($("xlist").querySelectorAll(".ins-top,.ins-bot"),function(r){r.classList.remove("ins-top","ins-bot")});
  if(d.idx===null||e.type==="pointercancel")return;
  var m=EVENTS.filter(function(x){return x.id===d.id})[0],L=EVENTS.filter(function(x){return x.id!==d.id});if(!m)return;L.splice(d.idx,0,m);
  var N=L.length,w=[];L.forEach(function(x,i){var o=N-i;if((x.raw.order||0)!==o)w.push(db.doc("events/"+x.id).update({order:o}))});
  if(!w.length)return;
  Promise.all(w).then(function(){toast("Order updated")}).catch(function(){toast("Couldn’t update order")});
}
$("xlist").addEventListener("pointerup",xEnd);$("xlist").addEventListener("pointercancel",xEnd);
$("xlist").onclick=function(e){
  var b=e.target.closest("button");if(!b)return;var id=b.dataset.id,a=b.dataset.a,xe=EVENTS.filter(function(x){return x.id===id})[0];
  if(!xe||!mine(xe.raw))return;
  if(a==="xedit")bcGo("edit-event-"+id);
  if(a==="xdel"){if(b.dataset.arm){withTO(db.doc("events/"+id).delete()).then(function(){toast("Deleted")}).catch(function(){toast("Couldn’t delete")})}else{b.dataset.arm="1";b.textContent=t("Confirm delete");setTimeout(function(){if(b.dataset.arm){delete b.dataset.arm;renderXAdm()}},4000)}}
};
function renderInv(){
  var L=$("ilist");$("itabs").hidden=!canEdit;if(!canEdit)$("inventory").dataset.tab="p";else if($("inventory").dataset.tab==="e"){$("inew").hidden=false;$("iq").hidden=false;$("inew").textContent=t("New event");$("iq").placeholder=t("Search by title or venue");renderXAdm();return}$("inew").textContent=t("New product");
  if(!canEdit){$("iform").hidden=true;$("inew").hidden=true;$("istats").textContent="";$("iq").hidden=true;$("olist").innerHTML="";L.innerHTML='<p class="empty">Sign in with an administrator account to manage the inventory.</p><button class="add" id="togo">Go to account</button>';$("togo").onclick=function(){bcGo("account")};return}
  $("inew").hidden=false;$("iq").hidden=false;renderOrders();$("iq").placeholder=t("Search by title or artist");var iq=norm($("iq").value.trim()),F=P.filter(function(p){return (!iMine||ownedBy(p))&&(!iq||norm(p.name).indexOf(iq)>-1||norm(p.artist).indexOf(iq)>-1)});
  var u=0,v=0,lo=0,out=0;
  P.forEach(function(p){u+=p.stock;v+=p.stock*p.price;if(p.stock<=0)out++;else if(p.stock<=3)lo++});
  iStats([[P.length,"Products"],[u,"Units in stock"],[fmt(v),"Stock value"],[lo+(out?" · "+out:""),out?"Low · Sold out":"Low",lo||out?"warn":""]]);iTabs();
  if(!P.length){L.innerHTML='<p class="empty">No products yet. Add the first one.</p>';return}
  if(!F.length){L.innerHTML='<p class="empty">No matching products.</p>';return}
  L.innerHTML='<div class="irow ih"><span></span><span></span><span>Product</span><span>Category</span><span>Price</span><span>Stock</span><span>Status</span><span></span></div>'+F.map(function(p){var own=mine(p);return '<div class="irow" data-id="'+p.id+'">'+(iq||iMine||!isMaster?'<div></div>':'<div class="grip" role="img" aria-label="Drag to reorder" title="Drag to reorder">⋮⋮</div>')+'<div class="ith">'+cover(p)+'</div><div><b>'+esc(p.name)+'</b><br><span>'+esc(p.artist)+'</span><span class="iby">'+t("By")+' '+esc(ownerName(p))+'</span></div><div>'+esc(t(p.cat))+'</div><div>'+fmt(p.price)+'</div><div>'+(own?'<input class="stk" type="number" min="0" step="1" data-id="'+p.id+'" value="'+p.stock+'" aria-label="'+t("Stock for")+' '+esc(p.name)+'">':esc(String(p.stock)))+'</div><div>'+st(p)+'</div><div class="bar">'+(own?'<button data-a="edit" data-id="'+p.id+'">Edit</button><button data-a="del" data-id="'+p.id+'">Delete</button>':'<span class="ro">'+t("View only")+'</span>')+'</div></div>'}).join("");
}
$("ilist").onclick=function(e){
  var b=e.target.closest("button");if(!b)return;var id=b.dataset.id,a=b.dataset.a;
  if(!mine(byId(id)))return;
  if(a==="edit")openForm(id);
  if(a==="del"){if(b.dataset.arm){db.doc("products/"+id).delete().then(function(){toast("Deleted");syncP()}).catch(function(){toast("Couldn’t delete")})}else{b.dataset.arm="1";b.textContent=t("Confirm delete");setTimeout(function(){if(b.dataset.arm){delete b.dataset.arm;if(!$("inventory").hidden)renderInv()}},4000)}}
};
$("ilist").onchange=function(e){
  var i=e.target;if(!i.classList.contains("stk"))return;
  var v=Math.max(0,Math.floor(Number(i.value)||0));
  db.doc("products/"+i.dataset.id).update({stock:v+(sold[i.dataset.id]||0)}).then(function(){toast("Stock updated");syncP()}).catch(function(){toast("Couldn’t update stock")});
};
var fiAt=null,fbz=-1,fdk=null;
function slotLbl(k){var lb=SL[$("fc").value]||SL.Film;return lb[k]||("Photo "+(k+1))}
function slotUse(k){return k===0?"Cover in the shop":k===1?"Shows on hover in the shop":"Product page"}
function drawImgs(){
  var h="",n=fm.length;
  for(var k=0;k<9;k++){
    var L=esc(t(slotLbl(k))),U=esc(t(slotUse(k))),top='<div class="fst"><b>'+(k+1)+" · "+L+'</b><span>'+U+'</span></div>';
    if(k<n){
      h+='<div class="fs on'+(k===0?' cv':'')+(k===fbz?' bz':'')+'" draggable="true" data-k="'+k+'"><div class="fsb"><img src="'+img(fm[k])+'" alt="" draggable="false"><i>'+(k+1)+'</i>'+(k===fbz?'<em>'+t("Uploading")+'…</em>':'')+'</div>'+top+
        '<div class="fsa"><button type="button" data-a="l" aria-label="'+t("Move earlier")+'"'+(k?'':' disabled')+'>←</button><button type="button" data-a="r" aria-label="'+t("Move later")+'"'+(k<n-1?'':' disabled')+'>→</button><button type="button" data-a="rep">'+t("Replace")+'</button><button type="button" data-a="rem">'+t("Remove")+'</button></div></div>';
    }else{
      h+='<div class="fs '+(k===n?'nx':'gh')+'" data-k="'+k+'"><button type="button" class="fsb" data-a="add" aria-label="'+t("Add photo")+' '+(k+1)+'"><i>'+(k+1)+'</i>'+(k===fbz?'<em>'+t("Uploading")+'…</em>':'<span class="pl">+</span>')+'</button>'+top+'</div>';
    }
  }
  $("fimgs").innerHTML=h;
  $("fcount").textContent=n+" / 9 "+t("photos")+(n<2?" · "+t("Add at least 2"):"");
}
function fmove(a,b){if(a===b||b<0||b>=fm.length)return;fm.splice(b,0,fm.splice(a,1)[0]);drawImgs()}
$("fimgs").onclick=function(e){var b=e.target.closest("button");if(!b||b.disabled)return;var f=b.closest(".fs"),k=+f.dataset.k,a=b.dataset.a;
  if(a==="rem"){fm.splice(k,1);drawImgs()}
  else if(a==="l")fmove(k,k-1);else if(a==="r")fmove(k,k+1);
  else if(a==="add"){fiAt=null;$("fi").click()}
  else if(a==="rep"){fiAt=k;$("fi").click()}};
$("fimgs").addEventListener("dragstart",function(e){var f=e.target.closest&&e.target.closest(".fs.on");if(!f)return;fdk=+f.dataset.k;try{e.dataTransfer.setData("text/plain","slot");e.dataTransfer.effectAllowed="move"}catch(x){}});
$("fimgs").addEventListener("dragend",function(){fdk=null;[].forEach.call($("fimgs").querySelectorAll(".ov"),function(x){x.classList.remove("ov")})});
$("fimgs").addEventListener("dragover",function(e){e.preventDefault();var f=e.target.closest(".fs");[].forEach.call($("fimgs").querySelectorAll(".ov"),function(x){x.classList.remove("ov")});if(f&&(fdk===null||f.classList.contains("on")))f.classList.add("ov")});
$("fimgs").addEventListener("drop",function(e){e.preventDefault();[].forEach.call($("fimgs").querySelectorAll(".ov"),function(x){x.classList.remove("ov")});
  if(fdk!==null){var f=e.target.closest(".fs.on");if(f)fmove(fdk,+f.dataset.k);fdk=null;return}
  var fs=[].slice.call(e.dataTransfer.files||[]);if(fs.length)upFiles(fs,null)});
async function upFiles(fs,at){
  if(!assets){msg("Image upload needs editor access.");return}
  fs=fs.filter(function(f){return /^image\//.test(f.type)});
  if(!fs.length){msg(t("Choose image files."));return}
  if(at!==null)fs=fs.slice(0,1);
  for(var i=0;i<fs.length;i++){
    if(at===null&&fm.length>=9){msg(t("Maximum 9 photos."));break}
    fbz=at!==null?at:fm.length;drawImgs();
    msg(t("Uploading")+" "+(i+1)+"/"+fs.length+"…");
    try{var r=await assets.upload(fs[i]);if(at!==null)fm[at]=r.id;else fm.push(r.id)}catch(er){fbz=-1;drawImgs();msg(t("Upload failed")+": "+(er&&(er.message||er.code)||"error"));return}
  }
  fbz=-1;msg("");drawImgs();
}
var dg=null;
function dOthers(){return [].slice.call($("ilist").querySelectorAll(".irow[data-id]")).filter(function(r){return r!==dg.row})}
function dMark(k){var rs=dOthers();rs.forEach(function(r){r.classList.remove("ins-top","ins-bot")});if(k<rs.length)rs[k].classList.add("ins-top");else if(rs.length)rs[rs.length-1].classList.add("ins-bot")}
$("ilist").addEventListener("pointerdown",function(e){var g=e.target.closest(".grip");if(!g||!isMaster||!db)return;var row=g.closest(".irow");dg={id:row.dataset.id,row:row,idx:null};row.classList.add("dragging");g.setPointerCapture(e.pointerId);e.preventDefault()});
$("ilist").addEventListener("pointermove",function(e){if(!dg)return;var y=e.clientY,k=0;dOthers().forEach(function(r){var b=r.getBoundingClientRect();if(y>b.top+b.height/2)k++});dg.idx=k;dMark(k);if(y<70)window.scrollBy(0,-14);else if(y>window.innerHeight-70)window.scrollBy(0,14)});
function dEnd(e){
  if(!dg)return;var d=dg;dg=null;d.row.classList.remove("dragging");
  [].forEach.call($("ilist").querySelectorAll(".ins-top,.ins-bot"),function(r){r.classList.remove("ins-top","ins-bot")});
  if(d.idx===null||e.type==="pointercancel")return;
  var m=byId(d.id),L=P.filter(function(p){return p.id!==d.id});L.splice(d.idx,0,m);
  var N=L.length,w=[];L.forEach(function(p,i){var o=N-i;if((p.order||0)!==o)w.push(db.doc("products/"+p.id).update({order:o}))});
  if(!w.length)return;
  Promise.all(w).then(function(){toast("Order updated");syncP()}).catch(function(){toast("Couldn’t update order")});
}
$("ilist").addEventListener("pointerup",dEnd);$("ilist").addEventListener("pointercancel",dEnd);
function openForm(id){
  eid=id||null;var p=id?byId(id):null;fm=p&&p.images?p.images.slice():[];
  $("fn").value=p?p.name:"";$("fa").value=p?p.artist:"";$("fc").value=p?p.cat:"Music";$("fp").value=p?p.price:"";$("fs").value=p?p.stock:"";
  var X=p||{};$("mr").value=X.released||"";$("mp").value=X.producer||"";$("mm").value=X.mixing||"";$("ma").value=X.mastering||"";$("ml").value=X.label||"";$("mf").value=X.format||"";$("mg").value=X.genre||"";$("md").value=X.desc||"";$("kr").value=X.released||"";$("kd").value=X.director||"";$("kt").value=X.runtime||"";$("kf").value=X.format||"";$("kl").value=X.language||"";$("ke").value=X.edition||"";$("gm").value=X.materials||"";$("gs").value=X.sizes||"";$("gc").value=X.color||"";$("gk").value=X.care||"";$("go").value=X.origin||"";mtog();
  fbz=-1;fiAt=null;msg("");drawImgs();$("iform").hidden=false;$("fn").focus();$("iform").scrollIntoView({block:"nearest"});
}
function mtog(){var c=$("fc").value;drawImgs();$("mfields").hidden=c!=="Music";$("kfields").hidden=c!=="Film";$("gfields").hidden=c!=="Merchandise"}
$("fc").onchange=mtog;
function closeForm(){$("iform").hidden=true;eid=null;fm=[]}
$("inew").onclick=function(){if($("inventory").dataset.tab==="e")bcGo("upload-event");else if(!needWompi())openForm()};
$("imine").onclick=function(){iMine=!iMine;this.setAttribute("aria-pressed",iMine);renderInv();tr()};
$("iq").oninput=function(){renderInv();tr()};
$("fcancel").onclick=closeForm;
$("fi").onchange=function(e){var fs=[].slice.call(e.target.files),at=fiAt;e.target.value="";fiAt=null;if(fs.length)upFiles(fs,at)};
$("fsave").onclick=async function(){
  var name=$("fn").value.trim(),price=parsePrice($("fp").value),stock=Math.max(0,Math.floor(Number($("fs").value)||0));
  if(!name){msg("Add a title.");return}
  if($("fp").value===""||!(price>0)||price>100000000){msg("Add a price.");return}
  if(!fm.length){msg("Add at least one photo.");return}
  if(!canEdit){msg("You don’t have permission to do this.");return}
  var old=eid?byId(eid):null;
  var id=eid;
  if(!id){var base=(name.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"").slice(0,30)||"item");do{id=base+"-"+Math.random().toString(36).slice(2,8)}while(byId(id))}
  $("fsave").disabled=true;
  try{
    var C=$("fc").value,v=function(i){return $(i).value.trim().slice(0,200)},ex={desc:$("md").value.trim().slice(0,2000)};
    if(C==="Music"){ex.released=v("mr");ex.producer=v("mp");ex.mixing=v("mm");ex.mastering=v("ma");ex.label=v("ml");ex.format=v("mf");ex.genre=v("mg")}
    else if(C==="Film"){ex.released=v("kr");ex.director=v("kd");ex.runtime=v("kt");ex.format=v("kf");ex.language=v("kl");ex.edition=v("ke")}
    else{ex.materials=v("gm");ex.sizes=v("gs");ex.color=v("gc");ex.care=v("gk");ex.origin=v("go")}
    await withTO(db.doc("products/"+id).set(Object.assign({cat:C,name:name.slice(0,120),artist:v("fa").slice(0,120),price:Math.round(price),stock:Math.min(stock,100000)+(eid?(sold[eid]||0):0),images:fm.slice(),order:old&&old.order||Date.now()},ex)));
    closeForm();toast(t("Saved")+": "+name);syncP();
  }catch(er){if(/wompi_required/.test(er&&er.message||"")){staffReady=false;needWompi()}else msg(t("Couldn’t save")+": "+(er&&(er.code||er.message)||"error"))}
  $("fsave").disabled=false;
};

/* ---- backend helpers ---- */
function withTO(p,ms){return new Promise(function(res,rej){var t0=setTimeout(function(){rej({code:"timeout"})},ms||15000);p.then(function(v){clearTimeout(t0);res(v)},function(e){clearTimeout(t0);rej(e)})})}
function buildSold(docs,st){var o={};(docs||[]).forEach(function(d){var x=d.data()||{};var add=function(oid,it){if((st||{})[oid]==="cancelled")return;for(var k in it){var n=Math.floor(Number(it[k]));if(n>0)o[k]=(o[k]||0)+n}};if(x.items)add(d.id,x.items);var l=x.list||{};for(var oid in l)add(oid,(l[oid]||{}).items||{})});return o}
function recalcSold(){sold=buildSold(salesDocs,ost);calc();pruneCart();refresh()}
async function upsertKey(ref,key,val){var d={list:{}};d.list[key]=val;try{await withTO(ref.update(d))}catch(e){if(e&&(e.code==="invalid_argument"||e.code==="not_found"))await withTO(ref.set(d));else throw e}}
var OST=["new","confirmed","paid","shipped","delivered","cancelled"];
function ostOf(id){return ost[id]||"new"}
function overOf(){var o={};P.forEach(function(p){if((sold[p.id]||0)>(p.raw||0))o[p.id]=1});return o}
var SHIP=10000,FREE=200000;
/* Quién vende: cada admin cobra con su propia cuenta Wompi (migración 0007). La base pone
   en cada producto "owner" (quien lo subió) y "seller" (= owner si es admin; "" si es la
   cuenta maestra o un producto antiguo = Bodega). Un pedido = un vendedor. */
function sellersLoad(){return window.BDGA&&BDGA.sellers?BDGA.sellers():Promise.resolve([])}
function sellerOf(id){return id?((window.BDGA&&BDGA.sellersNow&&BDGA.sellersNow())||[]).filter(function(x){return x.id===id})[0]||null:null}
function sellerName(id){var v=sellerOf(id);return v?v.name:"Bodega Collective"}
function totals(){var L=Object.keys(cart).filter(function(k){return byId(k)&&cart[k]>0}).map(function(k){var p=byId(k);return{p:p,q:Math.min(cart[k],p.stock)}}),s=0,sh=0,G=[],gi={};
  L.forEach(function(l){var v=l.p.seller||"";if(!(v in gi)){gi[v]=G.length;G.push({seller:v,L:[],s:0,sh:0})}var g=G[gi[v]];g.L.push(l);g.s+=l.p.price*l.q;s+=l.p.price*l.q});
  G.forEach(function(g){g.sh=g.s===0||g.s>=FREE?0:SHIP;g.t=g.s+g.sh;sh+=g.sh});
  return{L:L,G:G,s:s,sh:sh,t:s+sh}}
/* ¿Se puede pagar todo en línea? Bodega necesita sus llaves; cada vendedor, las suyas. */
function payAllOnline(T){var bod=!!payInfo();return T.G.length>0&&T.G.every(function(g){if(!g.seller)return bod;var v=sellerOf(g.seller);return !!(v&&v.ready)})}
function cmsg(m){$("cmsg").textContent=t(m)}
/* Pago en línea con Wompi (js/bdga-membership.js): solo si las llaves ya están puestas. */
function payInfo(){return window.BDGA&&BDGA.payInfo?BDGA.payInfo():null}
function payPrep(){var pp=window.BDGA&&BDGA.payPublic&&BDGA.payPublic(),w=$("paywompi");if(pp){SHIP=pp.shipping;FREE=pp.free_shipping_from}
  var pi=payAllOnline(totals());
  if(w.hidden===!pi)return;w.hidden=!pi;var r=w.querySelector("input");if(pi)r.checked=true;else if(r.checked)document.querySelector('input[name="pay"][value="cod"]').checked=true;
  $("paynote").textContent=t(pi?"Online payments go through Wompi; card details never touch this site. Or pay on delivery.":"No card details are collected here. We’ll contact you to confirm payment.")}
function renderCheckout(){
  payPrep();if(window.BDGA&&BDGA.payReady&&!(BDGA.payPublic&&BDGA.payPublic()&&BDGA.sellersNow&&BDGA.sellersNow()))Promise.all([BDGA.payReady(),sellersLoad()]).then(function(){if(bcH()==="#checkout"){payPrep();renderCheckout()}},function(){});
  var T=totals(),S=$("csum");
  if(!T.L.length){S.innerHTML='<p class="empty">Your cart is empty.</p>';$("cplace").disabled=true;return}
  $("cplace").disabled=false;
  var lines=function(L){return L.map(function(l){return '<div class="srow"><span>'+l.q+' × '+esc(l.p.name)+'</span><span>'+fmt(l.p.price*l.q)+'</span></div>'}).join("")};
  if(T.G.length>1)S.innerHTML=T.G.map(function(g){return '<div class="sgrp"><p class="sgh">'+t("Sold by")+' <b>'+esc(sellerName(g.seller))+'</b></p>'+lines(g.L)+'<div class="srow"><span>'+t("Shipping")+'</span><span>'+(g.sh?fmt(g.sh):t("Free"))+'</span></div></div>'}).join("")+
    '<div class="srow"><span>Subtotal</span><span>'+fmt(T.s)+'</span></div><div class="srow"><span>Shipping</span><span>'+(T.sh?fmt(T.sh):"Free")+'</span></div><div class="srow"><b>Total</b><b>'+fmt(T.t)+'</b></div>'+
    '<p class="snote">'+t("Each seller ships and charges separately: this becomes")+' '+T.G.length+' '+t("orders.")+'</p>';
  else S.innerHTML=(T.G[0]&&T.G[0].seller?'<p class="sgh">'+t("Sold by")+' <b>'+esc(sellerName(T.G[0].seller))+'</b></p>':'')+lines(T.L)+'<div class="srow"><span>Subtotal</span><span>'+fmt(T.s)+'</span></div><div class="srow"><span>Shipping</span><span>'+(T.sh?fmt(T.sh):"Free")+'</span></div><div class="srow"><b>Total</b><b>'+fmt(T.t)+'</b></div>';
}
$("cplace").onclick=async function(){
  if(placing)return;
  var T=totals(),g=function(i){return $(i).value.trim()};
  var name=g("cn"),email=g("ce"),phone=g("cp"),addr=g("ca"),city=g("cc");
  if(!T.L.length){cmsg("Your cart is empty.");return}
  if(!name||!phone||!addr||!city){cmsg("Fill in your name, phone, address and city.");return}
  if(!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)){cmsg("Enter a valid email.");return}
  if(phone.replace(/\D/g,"").length<7){cmsg("Enter a valid phone number.");return}
  if(!db){cmsg("Orders can’t be placed right now.");return}
  placing=true;$("cplace").disabled=true;cmsg("Placing your order…");
  try{
    var u=user&&(await user.id());if(!u)throw{code:"sign in required"};
    /* fresh stock check right before writing (client-side only; see notes) */
    var f=await Promise.all([withTO(db.collection("products").get()),withTO(db.collection("sales").get()),withTO(db.collection("orderstatus").get())]);
    applyP(f[0].docs);var st={};f[2].docs.forEach(function(d){st[d.id]=(d.data()||{}).status});ost=st;salesDocs=f[1].docs;salesOk=true;recalcSold();
    T=totals();
    if(!T.L.length){cmsg("Your cart is empty.");placing=false;$("cplace").disabled=false;return}
    for(var j=0;j<T.L.length;j++){if(cart[T.L[j].p.id]>T.L[j].p.stock){cmsg(t("Not enough stock for")+" "+T.L[j].p.name+". "+t("Update your cart."));placing=false;$("cplace").disabled=false;return}}
    var base=pendingOid||(pendingOid="bc-"+Date.now().toString(36)+Math.random().toString(36).slice(2,6)),pm=document.querySelector('input[name="pay"]:checked').value,now=Date.now();
    if(pm==="wompi"&&!payAllOnline(T))pm="cod";
    /* Un pedido por vendedor (cada uno cobra y envía lo suyo). Con un solo vendedor, el id es el de siempre. */
    var OS=T.G.map(function(gr,i){var items={};gr.L.forEach(function(l){items[l.p.id]=l.q});
      var o={id:T.G.length>1?base+"-"+(i+1):base,createdAt:now,name:name,email:email,phone:phone,address:addr,city:city,notes:g("cx"),payment:pm,seller:gr.seller,sellerName:sellerName(gr.seller),lines:gr.L.map(function(l){return{id:l.p.id,name:l.p.name,price:l.p.price,qty:l.q}}),subtotal:gr.s,shipping:gr.sh,total:gr.t};
      if(T.G.length>1){o.group=base;o.part=(i+1)+"/"+T.G.length}
      return{o:o,items:items}});
    /* 1) order first (admins see it), 2) stock reservation. Same id on retry => idempotent. */
    for(var k=0;k<OS.length;k++){await upsertKey(db.doc("orders/"+u),OS[k].o.id,OS[k].o);await upsertKey(db.doc("sales/"+u),OS[k].o.id,{items:OS[k].items,createdAt:now})}
    /* re-check after writing: flag if someone else took the last units meanwhile */
    try{var s2=await withTO(db.collection("sales").get(),8000);salesDocs=s2.docs;recalcSold();var ov=overOf();OS.forEach(function(x){x.o.review=x.o.lines.some(function(l){return ov[l.id]})})}catch(e){}
    if(pm==="wompi"){pendingOid=null;cart={};badge();cmsg("Taking you to Wompi…");
      if(BDGA.payQueue)BDGA.payQueue(OS.slice(1).map(function(x){return{oid:x.o.id,label:x.o.sellerName,total:x.o.total}}));
      try{await BDGA.payOrder(OS[0].o.id)}catch(pe){placing=false;cmsg(t("Your order was saved, but the payment couldn’t start")+" ("+(pe&&(pe.message||pe.code)||"error")+"). "+t("You can pay it from My orders."));}
      return}
    var o0=OS[0].o;lastOrder=OS.length>1?Object.assign({},o0,{id:base,lines:[].concat.apply([],OS.map(function(x){return x.o.lines})),subtotal:T.s,shipping:T.sh,total:T.t,review:OS.some(function(x){return x.o.review}),parts:OS.length}):o0;
    pendingOid=null;cart={};badge();cmsg("");placing=false;bcGo("order");
  }catch(er){placing=false;cmsg(t("Couldn’t place the order")+" ("+(er&&(er.code||er.message)||"error")+"). "+t("Try again."));$("cplace").disabled=false}
};
function renderDone(){
  var o=lastOrder,C=$("orderdone");
  if(!o){C.innerHTML='<div class="dhead"><button id="cb2">Back to store</button></div><p class="empty">No recent order.</p>';$("cb2").onclick=function(){bcGo("")};return}
  C.innerHTML='<div class="dhead"><div><h2>'+t("Thank you")+', '+esc(o.name)+'</h2><span>'+t("Order")+' '+esc(o.id.toUpperCase())+'</span></div></div><div class="cartwrap"><div>'+o.lines.map(function(l){return '<div class="srow"><span>'+l.qty+' × '+esc(l.name)+'</span><span>'+fmt(l.price*l.qty)+'</span></div>'}).join("")+'<p style="margin-top:20px">'+t("Delivery to")+' '+esc(o.address)+', '+esc(o.city)+'.</p><p>'+(o.parts>1?t("Your order was split into")+' '+o.parts+' '+t("orders.")+' '+t("one per seller.")+'<br>':'')+(o.review?'<b>'+t("Some items may no longer be available. We’ll contact you to confirm your order.")+'</b><br>':'')+t(o.payment==="cod"?"You’ll pay on delivery.":"You chose bank transfer.")+' '+t("We’ll contact you at")+' '+esc(o.email)+' '+t("to confirm.")+'</p></div><aside class="sum"><div class="srow"><span>Subtotal</span><span>'+fmt(o.subtotal)+'</span></div><div class="srow"><span>Shipping</span><span>'+(o.shipping?fmt(o.shipping):"Free")+'</span></div><div class="srow"><b>Total</b><b>'+fmt(o.total)+'</b></div><button class="add" id="cb2">Continue shopping</button></aside></div>';
  $("cb2").onclick=function(){bcGo("")};
}
var OSL={new:"New",confirmed:"Confirmed",paid:"Paid",shipped:"Shipped",delivered:"Delivered",cancelled:"Cancelled"};
function renderOrders(){
  var ov=overOf();
  $("olist").innerHTML='<h2 class="oh">Orders</h2>'+(orders.length?orders.map(function(o){var stt=ostOf(o.id),warn=stt!=="cancelled"&&(o.lines||[]).some(function(l){return ov[l.id]}),calc2=(o.lines||[]).reduce(function(a,l){return a+(Number(l.price)||0)*(Number(l.qty)||0)},0)+(Number(o.shipping)||0),bad=Math.abs(calc2-(Number(o.total)||0))>1;
    return '<div class="orow'+(stt==="cancelled"?' ocx':'')+'"><div><b>'+esc(o.id.toUpperCase())+'</b><br><span>'+esc(new Date(o.createdAt).toLocaleString(lang==="es"?"es-CO":"en-US"))+'</span></div><div>'+esc(o.name)+'<br><span>'+esc(o.email)+' · '+esc(o.phone)+'</span></div><div>'+esc(o.address)+', '+esc(o.city)+(o.notes?'<br><span>'+esc(o.notes)+'</span>':'')+'</div><div>'+(o.lines||[]).map(function(l){return l.qty+' × '+esc(l.name)}).join("<br>")+'</div><div><b>'+fmt(o.total)+'</b><br><span>'+(o.payment==="cod"?"Pay on delivery":o.payment==="wompi"?"Online (Wompi)":"Bank transfer")+'</span>'+(o.seller?'<br><span>'+t("Seller")+': '+esc(o.sellerName||sellerName(o.seller))+'</span>':'')+(o.part?'<br><span>'+t("Part")+' '+esc(o.part)+'</span>':'')+(bad?'<br><span class="owarn">⚠ '+t("Total doesn’t match the lines")+'</span>':'')+'</div><div class="ost"><select data-oid="'+esc(o.id)+'" aria-label="'+t("Status")+'">'+OST.map(function(x){return '<option value="'+x+'"'+(x===stt?' selected':'')+'>'+t(OSL[x])+'</option>'}).join("")+'</select>'+(warn?'<span class="owarn">⚠ '+t("Check stock")+'</span>':'')+'</div></div>'}).join(""):'<p>No orders yet.</p>');
}
$("olist").onchange=function(e){var s2=e.target;if(!s2.dataset||!s2.dataset.oid)return;var id=s2.dataset.oid,v=s2.value;
  if(v==="cancelled"&&!confirm(t("Cancel this order and release its stock?"))){s2.value=ostOf(id);return}
  withTO(db.doc("orderstatus/"+id).set({status:v,at:Date.now(),by:uid||""})).then(function(){toast("Saved")}).catch(function(){toast("Couldn’t save");s2.value=ostOf(id)})};
/* Cuentas: cuenta maestra (todo), admins (suben y editan solo lo suyo) y visitantes.
   La regla real vive en la base (migración 0007); aquí solo se muestra lo que corresponde. */
var me=null,uid=null,isMaster=false,staffReady=false,orders=[];
function role(){return !uid?"guest":isMaster?"master":canEdit?"admin":"visitor"}
/* ¿Lo subió esta cuenta? (la maestra edita todo; lo antiguo, sin dueño, es de la maestra) */
function mine(d){return isMaster||!!(uid&&d&&d.owner===uid)}
/* Lo que subió esta cuenta (filtro "Solo lo mío"; para la maestra, también lo antiguo sin dueño). */
function ownedBy(d){return !!(uid&&d&&(d.owner===uid||(isMaster&&!d.owner)))}
function ownerName(d){return sellerName(d&&(d.seller||d.owner))}
var iMine=false;
/* Un admin sin Wompi conectado no puede subir productos: lo llevamos a conectarlo. */
function needWompi(){if(isMaster||staffReady)return false;if(window.BDGA&&BDGA.account)BDGA.account("mywompi",{k:"e",t:t("Connect your Wompi account first: the money from your products goes straight to it.")});return true}
function loadStaffOrders(){if(!canEdit||!window.BDGA||!BDGA.client)return;BDGA.client.rpc("staff_orders").then(function(r){if(r.error)return;orders=r.data||[];if(!$("inventory").hidden)renderOrders()},function(){})}
function renderMine(){var m=$("mine");if(!m)return;
  m.innerHTML='<h2 class="oh">'+t("My orders")+'</h2>'+(myOrders.length?myOrders.map(function(o){var stt=ostOf(o.id);return '<div class="morow"><div><b>'+esc(String(o.id).toUpperCase())+'</b><br><span>'+esc(new Date(o.createdAt).toLocaleDateString(lang==="es"?"es-CO":"en-US"))+'</span></div><div>'+(o.lines||[]).map(function(l){return esc(l.qty+' × '+l.name)}).join("<br>")+'</div><div><b>'+fmt(o.total)+'</b><br><span class="mst st-'+stt+'">'+t(OSL[stt]||"New")+'</span>'+(o.payment==="wompi"&&stt==="new"?'<br><button class="add mpay" data-oid="'+esc(o.id)+'">'+t("Pay")+'</button>':'')+(o.seller?'<br><span>'+esc(o.sellerName||sellerName(o.seller))+'</span>':'')+'</div></div>'}).join(""):'<p>'+t("You haven’t placed any orders yet.")+'</p>')
  m.querySelectorAll(".mpay").forEach(function(b){b.onclick=function(){b.disabled=true;BDGA.payOrder(b.dataset.oid).catch(function(e){b.disabled=false;toast(t("Couldn’t start the payment")+" ("+(e&&(e.message||e.code)||"error")+")")})}})}
function renderAccount(){
  var A=$("account"),r=role();
  var lb={guest:"Not signed in",visitor:"Account",admin:"Administrator",master:"Master account"};
  var h='<div class="dhead"><button id="abk" class="back" aria-label="Back">'+ARR+'</button><div><h2>Account</h2></div></div>';
  if(r==="guest")h+='<p>'+t("Sign in to see your orders. Admins manage the shop from here.")+'</p>';
  else{
    h+='<div class="acard"><img alt="" src="'+esc(me&&me.avatarUrl||"")+'"><div><b>'+esc((me&&me.name)||"—")+'</b><br><span class="arole">'+t(lb[r])+'</span></div>'+((r==="admin"||r==="master")?'<button class="add acinv" data-a="inv">Open inventory</button>':'')+'</div>';
    h+='<div id="mine"></div>';
  }
  A.innerHTML=h;renderMine();
}
$("account").onclick=function(e){
  var b=e.target.closest("button");if(!b)return;var a=b.dataset.a;
  if(b.id==="abk"){bcGo("");return}
  if(a==="inv"){bcGo("inventory");return}
};

var LEGAL={
terms:{en:["Terms of use",[["Draft","This page is a draft pending legal review. Replace it with the final text before launch."],["Who we are","Bodega Collective is an independent collective that sells music, film and merchandise made by its members. Legal name and tax ID: [to be completed]."],["Orders","An order is confirmed once we contact you and agree on payment and delivery. Prices are shown in Colombian pesos (COP) and may change without notice. Stock is limited."],["Returns and withdrawal","Customers in Colombia may exercise their right of withdrawal within the period set by the Consumer Statute (Ley 1480 de 2011), as detailed in Shipping & returns."],["Intellectual property","Photographs, music, texts and designs belong to their authors and may not be reused without written permission."],["Contact","Questions about these terms: [email to be completed]."]]],
 es:["Términos de uso",[["Borrador","Esta página es un borrador pendiente de revisión legal. Reemplázala por el texto final antes del lanzamiento."],["Quiénes somos","Bodega Collective es un colectivo independiente que vende música, Film y mercancía creada por sus integrantes. Razón social y NIT: [por completar]."],["Pedidos","Un pedido queda confirmado cuando nos comunicamos contigo y acordamos el pago y la entrega. Los precios se muestran en pesos colombianos (COP) y pueden cambiar sin aviso. El stock es limitado."],["Devoluciones y retracto","Los clientes en Colombia pueden ejercer el derecho de retracto dentro del plazo del Estatuto del Consumidor (Ley 1480 de 2011), como se detalla en Envíos y devoluciones."],["Propiedad intelectual","Las fotografías, la música, los textos y los diseños pertenecen a sus autores y no pueden reutilizarse sin permiso escrito."],["Contacto","Preguntas sobre estos términos: [correo por completar]."]]]},
privacy:{en:["Privacy policy",[["Draft","This page is a draft pending legal review. Replace it with the final text before launch."],["Data we collect","Name, email, phone, delivery address and order details, only to process your purchase. We do not collect card details on this site."],["How we use it","To confirm and deliver your order, contact you about it, and keep our sales records. We do not sell your data."],["Your rights","Under Ley 1581 de 2012 (habeas data) you can access, update, correct or delete your data, and revoke your consent, by writing to [email to be completed]."],["Responsible party","[Legal name, tax ID and address to be completed]."]]],
 es:["Política de privacidad",[["Borrador","Esta página es un borrador pendiente de revisión legal. Reemplázala por el texto final antes del lanzamiento."],["Datos que recolectamos","Nombre, correo, teléfono, dirección de entrega y detalle del pedido, solo para procesar tu compra. En este sitio no recolectamos datos de tarjetas."],["Cómo los usamos","Para confirmar y entregar tu pedido, contactarte sobre él y llevar nuestros registros de ventas. No vendemos tus datos."],["Tus derechos","Según la Ley 1581 de 2012 (habeas data) puedes conocer, actualizar, rectificar o suprimir tus datos y revocar tu autorización escribiendo a [correo por completar]."],["Responsable","[Razón social, NIT y dirección por completar]."]]]},
shipping:{en:["Shipping & returns",[["Draft","This page is a draft pending final policies. Replace it before launch."],["Shipping","Delivery areas, carriers, costs and times: [to be completed]. Shipping cost is calculated at checkout."],["Payment","Currently payment is agreed with you after the order is placed. Online payment (PSE) is coming."],["Withdrawal and returns","You may withdraw from a distance purchase within 5 business days after receiving the product (Ley 1480 de 2011), as long as it is unused and in its original packaging. Conditions and refund process: [to be completed]."],["Damaged or wrong items","Write to us within [to be completed] days with photos and your order number."]]],
 es:["Envíos y devoluciones",[["Borrador","Esta página es un borrador pendiente de las políticas finales. Reemplázala antes del lanzamiento."],["Envíos","Zonas de entrega, transportadoras, costos y tiempos: [por completar]. El costo de envío se calcula al pagar."],["Pago","Por ahora el pago se acuerda contigo después de hacer el pedido. El pago en línea (PSE) llegará pronto."],["Retracto y devoluciones","Puedes retractarte de una compra a distancia dentro de los 5 días hábiles siguientes a recibir el producto (Ley 1480 de 2011), siempre que esté sin usar y en su empaque original. Condiciones y proceso de reembolso: [por completar]."],["Productos dañados o equivocados","Escríbenos dentro de [por completar] días con fotos y tu número de pedido."]]]},
contact:{en:["Contact",[["Draft","Contact details pending. Add them here before launch."],["Email","[to be completed]"],["Instagram","[to be completed]"],["Location","[to be completed]"]]],
 es:["Contacto",[["Borrador","Datos de contacto pendientes. Agrégalos aquí antes del lanzamiento."],["Correo","[por completar]"],["Instagram","[por completar]"],["Ubicación","[por completar]"]]]}
};
function renderLegal(k){
  var D=LEGAL[k]||LEGAL.terms,X=D[lang==="es"?"es":"en"],A=$("legal");
  A.innerHTML='<article class="lg"><div class="lgn">'+LEGAL_NAV.map(function(n){return '<a href="/legal/'+n+'"'+(n===k?' class="on"':'')+'>'+esc(LEGAL[n][lang==="es"?"es":"en"][0])+'</a>'}).join("")+'</div><h1>'+esc(X[0])+'</h1>'+X[1].map(function(r,i){return '<section class="lgs'+(i===0?' lgd':'')+'"><h3>'+esc(r[0])+'</h3><p>'+esc(r[1])+'</p></section>'}).join("")+'</article>';
}
var LEGAL_NAV=["terms","privacy","shipping","contact"];
function route(keep){
  var h=bcH().slice(1),pd=h.indexOf("p-")===0,c=h==="cart",iv=h==="inventory",co=h==="checkout",cf=h==="order",ab=h==="about",mb=h==="membership",lg=h.indexOf("legal-")===0,ac=h==="account",cs=h==="collections",ix=h==="interactive",cg=h.indexOf("c-")===0,ev=h==="events",ed=h.indexOf("e-")===0,up=h==="upload-event"||h.indexOf("edit-event-")===0,hm=h==="home",o=hm||up||ev||ed||pd||c||iv||co||cf||ab||lg||ac||cs||ix||cg||mb;
  $("shopnow").classList.toggle("on",h===""||pd);var ct=cg&&(collById(h.slice(2))||{}).tool;$("colllink").classList.toggle("on",cs||(cg&&!ct));$("intlink").classList.toggle("on",ix||!!ct);$("evlink").classList.toggle("on",ev||ed);$("mblink").classList.toggle("on",mb);$("aboutlink").classList.toggle("on",ab);
  var bn=document.querySelector(".banner");if(bn)bn.hidden=iv;var sb=$("sub"),sr=document.querySelector(".srow");if(sb)sb.hidden=!(!o||pd);if(sr)sr.hidden=o&&!pd;
  main.hidden=o;fl.hidden=cl.hidden=o;det.hidden=!pd;cartv.hidden=!c;inv.hidden=!iv;$("checkout").hidden=!co;$("orderdone").hidden=!cf;$("about").hidden=!ab;$("homepage").hidden=!hm;document.body.classList.toggle("hmon",hm);$("membership").hidden=!mb;$("legal").hidden=!lg;$("account").hidden=!ac;$("collections").hidden=!cs;$("interactive").hidden=!ix;document.body.classList.toggle("ixon",ix);$("gallery").hidden=!cg;$("events").hidden=!(ev||ed);$("evup").hidden=!up;
  if(pd)renderDetail(h.slice(2));
  if(c)renderCart();
  if(iv)renderInv();
  if(ab)renderAbout();
  if(hm&&window.BDGAHome)BDGAHome.render($("homepage"));
  if(mb)renderMembership();
  if(lg)renderLegal(h.slice(6));
  if(cs)renderColl();
  if(ix)renderInteractive();
  if(ev)renderEvents();
  if(!ev)document.body.classList.remove("agon");if(!ed)document.body.classList.remove("agdon");
  if(ed)renderEvent(h.slice(2));
  if(up){if(!keep||$("evup").dataset.built!==h)renderEvUp(h)}else $("evup").dataset.built="";
  if($("smpwrap")&&h!=="c-"+$("gallery").dataset.tool){smpFs(false);$("gallery").innerHTML="";$("gallery").dataset.tool=""}
  if(cg)renderGal(h.slice(2));
  if(co)renderCheckout();
  if(ac)renderAccount();
  if(cf)renderDone();
  if(!keep){window.scrollTo(0,0);requestAnimationFrame(function(){window.scrollTo(0,0)});seen={}}
  bcTitle(h);
  tr();
}
/* Título de la pestaña según la página (el de compartir lo pone functions/_middleware.js en el servidor). */
function bcTitle(h){
  var B="Bodega Collective",x="",o;
  try{
    if(h.indexOf("p-")===0){o=byId(h.slice(2));x=o?o.name+(o.artist?" · "+o.artist:""):t("Shop")}
    else if(h.indexOf("e-")===0){o=EVENTS.filter(function(e){return e.id===h.slice(2)})[0];x=o?o.title:t("Events")}
    else if(h.indexOf("c-")===0){o=collById(h.slice(2));x=o?(typeof tcase==="function"?tcase(o.title):o.title):t("Gallery")}
    else if(h.indexOf("legal-")===0){o=LEGAL[h.slice(6)];x=o?o[lang==="es"?"es":"en"][0]:""}
    else x={"":t("Shop"),cart:t("Cart"),checkout:t("Checkout"),order:t("Order"),account:t("Account"),membership:t("Membership"),about:t("Collective"),collections:t("Gallery"),interactive:t("Interactive"),events:t("Events"),inventory:t("Inventory"),"upload-event":t("Events")}[h]||"";
  }catch(e){x=""}
  x=String(x||"").replace(/\s+/g," ").trim();
  document.title=x?x+" · "+B:B;
}

var COLL=[
 {id:"cinestill-800",title:"CINESTILL 800",sub:"Solaris",film:"CineStill 800T",camera:"Canon F-1",place:"New York City",n:40,cover:"img/r1-20.jpg",photos:(function(){var a=[];for(var i=1;i<=40;i++)a.push("img/r1-"+(i<10?"0":"")+i+".jpg");return a})()}
 ,{id:"fujifilm-200",title:"FUJIFILM 200",sub:"Solaris",film:"Fujifilm 200",camera:"—",place:"",n:66,cover:"img/r2-38.jpg",ratios:[0.705, 0.6943, 0.705, 0.705, 0.705, 0.705, 0.705, 0.705, 0.705, 0.705, 0.705, 0.705, 0.705, 0.705, 0.705, 0.705, 1.4184, 0.705, 0.705, 0.6929, 0.705, 0.705, 0.705, 0.705, 0.705, 0.705, 0.705, 0.705, 0.705, 0.705, 0.705, 0.705, 0.705, 0.705, 0.705, 0.705, 0.705, 1.4184, 0.705, 0.6929, 0.705, 0.705, 1.4184, 0.705, 0.705, 0.705, 1.4184, 0.705, 0.705, 0.705, 0.705, 1.4184, 0.705, 0.705, 0.705, 1.4184, 0.705, 1.4184, 1.4184, 1.4184, 1.4184, 1.4184, 0.705, 1.4184, 0.705, 0.705],photos:(function(){var a=[];for(var i=1;i<=66;i++)a.push("img/r2-"+(i<10?"0":"")+i+".jpg");return a})()},{id:"kodak-vision-500t",title:"KODAK VISION 500T",sub:"Solaris",film:"Kodak Vision 500T",camera:"—",place:"",n:36,cover:"img/r3-19.jpg",ratios:[1.5106, 1.5106, 0.662, 1.5106, 1.5106, 1.5106, 1.5106, 1.5106, 1.5106, 1.5106, 0.662, 1.5106, 1.5106, 1.5106, 1.5106, 1.5106, 1.5106, 1.5106, 1.5106, 1.5106, 1.5106, 1.5106, 1.5106, 1.5106, 1.5106, 1.5106, 1.5106, 1.5106, 1.5106, 1.5106, 0.662, 1.5106, 1.5106, 1.5106, 1.5106, 1.5106],photos:(function(){var a=[];for(var i=1;i<=36;i++)a.push("img/r3-"+(i<10?"0":"")+i+".jpg");return a})()}
 ,{id:"sampler",tool:true,title:"BDGA SAMPLER",sub:"Sampler & sequencer",n:0,cover:"img/tool-sampler.jpg",photos:[]}
 ,{id:"tee",tool:true,title:"TEE STUDIO",sub:"3D apparel designer",n:0,cover:"img/tool-tee.jpg",photos:[]}
 ,{id:"studio",tool:true,title:"BDGA STUDIO",sub:"Photo studio simulator",n:0,cover:"img/tool-studio.jpg",photos:[]}
 ,{id:"master",tool:true,title:"BDGA MASTER BUS",sub:"Mastering processor",n:0,cover:"img/tool-master.jpg",photos:[]},
 {id:"drawbook",tool:true,tag:"Art",title:"BDGA DRAWBOOK",sub:"Private drawing atelier",note:"Begin a canvas and draw. Your pieces are kept in the archive.",n:0,cover:"img/tool-drawbook.jpg",photos:[]},
 {id:"blackbook",tool:true,tag:"Art",title:"BDGA BLACKBOOK",sub:"Sketchbook",note:"Open the blackbook and fill its pages.",n:0,cover:"img/tool-blackbook.jpg",photos:[]},
 {id:"beatvault",tool:true,tag:"Sound",title:"BEAT VAULT",sub:"Beat library & player",note:"Browse the library, play beats and keep your favourites.",n:0,cover:"img/tool-beatvault.jpg",photos:[]}
];
function collById(id){return COLL.filter(function(c){return c.id===id})[0]}
/* Links viejos con # (bodegacollective.net/#events): pasan a la dirección nueva. */
function rtOld(){var h=location.hash.slice(1);if(!RT_OLD.test(h))return false;try{history.replaceState(null,"",h2p(h)+location.search)}catch(e){}return true}
rtOld();window.addEventListener("hashchange",function(){if(rtOld())window.dispatchEvent(new Event("bcroute"))});
/* Archivo de rollos: cuadrícula de fichas tipo hoja de contactos. Escala a muchas colecciones;
   filtros por marca de película (salen solos de c.film). La tira de fotogramas carga al primer hover. */
try{Object.assign(Z.es,{"Engine on":"Motor encendido","Turn off":"Apagar","Next":"Siguiente","Previous":"Anterior","Drag, scroll or use the arrows":"Arrastra, desliza o usa las flechas","App engine":"Motor de apps","Start the engine.":"Enciende el motor.","Slide to start":"Desliza para encender","Loading apps":"Cargando apps"})}catch(e){}
try{Object.assign(Z.es,{"Archive":"Archivo","rolls":"rollos","roll":"rollo","All":"Todo","Film rolls shot by the collective.":"Rollos de película hechos por el colectivo."})}catch(e){}
function rBrand(c){return String(c.film||c.title||"").split(" ")[0]}
function rName(x){return String(x).split(" ").map(function(w){return /\d/.test(w)?w.toUpperCase():w.charAt(0).toUpperCase()+w.slice(1).toLowerCase()}).join(" ")}
function rollGrid(L){
  var tot=L.reduce(function(a,c){return a+(c.n||0)},0),pad=function(n){return(n<10?"0":"")+n},B=[];
  L.forEach(function(c){var b=rBrand(c);if(B.indexOf(b)<0)B.push(b)});
  var chips=B.length>1?'<div class="rflt" role="group" aria-label="'+t("Filter")+'"><button type="button" class="on" data-k="">'+t("All")+'<sup>'+pad(L.length)+'</sup></button>'+B.map(function(b){return '<button type="button" data-k="'+esc(b)+'">'+esc(b)+'<sup>'+pad(L.filter(function(c){return rBrand(c)===b}).length)+'</sup></button>'}).join("")+'</div>':'';
  return '<div class="rarc"><div class="rhd"><div class="rhl"><span class="rlab">'+t("Archive")+'</span><p>'+t("Film rolls shot by the collective.")+'</p></div><span class="rcount">'+pad(L.length)+' '+t(L.length===1?"roll":"rolls")+' · '+tot+' '+t("photos")+'</span></div>'+chips+
  '<div class="rgrid">'+L.map(function(c,i){
    var live=c.photos.length>0,P=c.photos,fr=[];
    for(var k=0;k<4&&P.length;k++)fr.push(P[Math.min(P.length-1,Math.floor((k+.5)*P.length/4))]);
    var edge='<span>'+esc((c.film||c.title).toUpperCase())+'</span><span>▸ '+pad(i+1)+'A</span>';
    return '<button type="button" data-cur="View" class="rcard'+(live?'':' soon')+'" data-id="'+c.id+'" data-k="'+esc(rBrand(c))+'" aria-label="'+esc(c.title)+' — '+esc(c.sub)+'">'+
     '<span class="rimg">'+(c.cover?'<img alt="" loading="lazy" decoding="async" src="'+c.cover+'">':'')+'<span class="redge" aria-hidden="true">'+edge+'</span>'+
      (fr.length?'<span class="rstrip" aria-hidden="true">'+fr.map(function(f){return '<i><img alt="" decoding="async" data-src="'+f+'"></i>'}).join("")+'</span>':'')+'</span>'+
     '<span class="rinfo"><span class="rtop"><span>'+pad(i+1)+'</span><span>'+(live?c.n+' EXP':t("Coming soon"))+'</span></span>'+
      '<span class="rt">'+esc(rName(c.title))+'<span class="rar" aria-hidden="true">'+ARR_UR+'</span></span><span class="rs">'+esc(c.sub)+(c.place?' · '+esc(c.place):'')+'</span></span></button>'}).join("")+'</div></div>'}
function renderColl(){
  var C=$("collections");
  C.innerHTML=rollGrid(COLL.filter(function(c){return !c.tool}));
  C.querySelector(".rgrid").onclick=function(e){var b=e.target.closest(".rcard");if(b)bcGo("c-"+b.dataset.id)};
  C.querySelector(".rgrid").addEventListener("pointerover",function(e){var b=e.target.closest(".rcard");if(b&&!b.dataset.ld){b.dataset.ld=1;b.querySelectorAll(".rstrip img").forEach(function(m){m.src=m.dataset.src})}});
  var F=C.querySelector(".rflt");if(F)F.onclick=function(e){var b=e.target.closest("button");if(!b)return;F.querySelectorAll("button").forEach(function(x){x.classList.toggle("on",x===b)});
    C.querySelectorAll(".rcard").forEach(function(r){r.hidden=!!b.dataset.k&&r.dataset.k!==b.dataset.k})};
}
var fsNext=false;
function tcase(x){return String(x).toLowerCase().replace(/(^|[\s-])([a-zà-ÿ0-9])/g,function(m,a,b){return a+b.toUpperCase()}).replace(/Bdga/g,"BDGA").replace(/\b3d\b/gi,"3D")}
function intTiles(){
  var T=COLL.filter(function(c){return c.tool&&!c.off}),K={sampler:{tag:"Sound"},tee:{tag:"Apparel"},studio:{tag:"Photo"},master:{tag:"Sound"}};
  return '<div class="igrid">'+T.map(function(c,i){var k=K[c.id]||{tag:c.tag||""};return '<button type="button" data-cur="Launch" class="itile dark" data-id="'+c.id+'" aria-label="'+esc(c.title)+'"><span class="iimg"><img alt="" loading="lazy" decoding="async" src="'+c.cover+'"></span><span class="itop"><span>'+(i<9?"0":"")+(i+1)+'</span><span>'+esc(tcase(t(k.tag)))+'</span></span><span class="ibot"><span class="itx"><h2>'+esc(tcase(c.title))+'</h2><em>'+esc(tcase(t(c.sub)))+'</em></span><span class="iar">'+ARR_UR+'</span></span></button>'}).join("")+'</div>';
}
function intBind(root){var g=root.querySelector(".igrid");if(g)g.onclick=function(e){var b=e.target.closest(".itile[data-id]");if(b){fsNext=true;bcGo("c-"+b.dataset.id)}}}
/* Interactivo = el motor de apps (js/bdga-ring.js). Sin WebGL queda la cuadrícula. */
function renderInteractive(){
  var C=$("interactive");
  window.scrollTo(0,0);setTimeout(function(){if(bcH()==="#interactive")window.scrollTo(0,0)},120);
  var S=mbState(),K={sampler:"Sound",tee:"Apparel",studio:"Photo",master:"Sound"},
    BG={sampler:"img/r2-60.jpg",tee:"img/r3-12.jpg",studio:"img/r2-47.jpg",master:"img/r1-19.jpg",drawbook:"img/r1-01.jpg",blackbook:"img/r1-38.jpg",beatvault:"img/r1-13.jpg"};
  var A=COLL.filter(function(c){return c.tool&&!c.off}).map(function(c){var free=c.id==="sampler";
    return{id:c.id,title:tcase(c.title),sub:tcase(t(c.sub)),tag:t(K[c.id]||c.tag||""),cover:c.cover,bg:c.bg||BG[c.id]||"",
      lock:free?(S.signed?"":t("Free with an account")):(S.active||S.admin?"":t("Members only"))}});
  if(lz("BDGARing",lzRoute)===false){C.innerHTML="";return}
  if(window.BDGARing&&BDGARing.ok()&&BDGARing.mount(C,{apps:A,t:t,open:function(id){fsNext=true;bcGo("c-"+id)}}))return;
  C.innerHTML='<div class="ihub">'+intTiles()+'</div>';intBind(C);
}

/* ---- Events (fictional sample data; replace with real events / backend) ---- */
var EVENTS=[],evLoaded=false;
function evTm(x){if(typeof x==="number")return Math.round(x*60);var m=/^(\d{1,2}):(\d{2})/.exec(x||"");return m?(+m[1])*60+(+m[2]):null}
function evFlyAdm(f){return !f?"":(/^(img\/|https:|\/|data:)/.test(f)?f:img(f))}
function evFly(f){return !f||f==="img/ev-muros-vivos.jpg"?"":(/^(img\/|https:|\/|data:)/.test(f)?f:img(f))}
function evNorm(id,d){var dt=String(d.date||"").split("-").map(Number);return{id:id,title:d.title||"",sub:d.sub||"",cat:d.cat||"",date:dt.length===3&&dt[0]?dt:[2099,1,1],start:evTm(d.start),end:evTm(d.end),venue:d.venue||"",city:d.city||"",price:d.price||"",flyer:evFly(d.flyer),bg:evFly(d.bg),fmt:d.fmt||"",desc:d.desc||"",lineup:Array.isArray(d.lineup)?d.lineup:[],raw:d}}
function evL(o){if(!o)return"";return typeof o==="string"?o:(o[lang==="es"?"es":"en"]||o.en||"")}
function evDate(e){var d=new Date(e.date[0],e.date[1]-1,e.date[2]);return d.toLocaleDateString(lang==="es"?"es-CO":"en-US",{weekday:"short",month:"short",day:"numeric",year:"numeric"})}
function evHr(m){if(m==null)return"";var h=Math.floor(m/60),n=m%60,z=(n<10?"0":"")+n;if(lang==="es")return h+":"+z;var a=h>=12?"PM":"AM",x=h%12||12;return x+(n?":"+z:"")+" "+a}
function evTime(e){return e.start==null?"":evHr(e.start)+(e.end!=null?" – "+evHr(e.end):"")}
function evP(e,o){return new Date(e.date[0],e.date[1]-1,e.date[2]).toLocaleDateString(lang==="es"?"es-CO":"en-US",o)}
var EI={cal:'<path d="M5 5h14a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1z"/><path d="M4 10h16M8 3v4M16 3v4"/>',clock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',pin:'<path d="M12 21s-7-6.2-7-11a7 7 0 0 1 14 0c0 4.8-7 11-7 11z"/><circle cx="12" cy="10" r="2.5"/>',share:'<circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="m8.6 13.5 6.8 4M15.4 6.5l-6.8 4"/>',tix:'<path d="M3 9a2 2 0 0 0 0 6v3h18v-3a2 2 0 0 1 0-6V6H3z"/><path d="M14 6v12" stroke-dasharray="2 3"/>'};
function evIc(k){return '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+EI[k]+'</svg>'}
function evCal(e){var d=e.date,p=function(n){return (n<10?"0":"")+n},day=d[0]+p(d[1])+p(d[2]),tm=function(m){m=Math.min(m,1439);return p(Math.floor(m/60))+p(m%60)+"00"},a=e.start==null?0:e.start,b=e.end==null?a+120:e.end;
  return "https://calendar.google.com/calendar/render?action=TEMPLATE&text="+encodeURIComponent(e.title+(e.sub?" — "+e.sub:""))+"&dates="+day+"T"+tm(a)+"/"+day+"T"+tm(b)+"&ctz=America%2FBogota&location="+encodeURIComponent(e.venue+", "+evL(e.city))+"&details="+encodeURIComponent(evL(e.desc))}
function evCardHtml(e,cls){
  var mt=(e.start!=null?'<li>'+evIc("clock")+'<span>'+esc(evTime(e))+'</span></li>':'')+(e.venue?'<li>'+evIc("pin")+'<span>'+esc(e.venue)+(e.city?' · '+esc(evL(e.city)):'')+'</span></li>':'')+(e.price?'<li>'+evIc("tix")+'<span>'+esc(evL(e.price))+'</span></li>':'');
  return '<article class="evc'+(e.past?' evpast':'')+(cls?' '+cls:'')+'" data-cur="View" tabindex="0" data-id="'+esc(e.id)+'" aria-label="'+esc(e.title)+'">'+
    '<div class="evci">'+(e.flyer?'<img class="cover" alt="'+esc(e.title+(e.sub?" – "+e.sub:""))+'" loading="lazy" src="'+esc(e.flyer)+'">':'')+
    '<span class="evcdate">'+(e.nodate?'<b>--</b><i>---</i>':'<b>'+evP(e,{day:"numeric"})+'</b><i>'+esc(evP(e,{month:"short"}).replace(".",""))+'</i>')+'</span><span class="evcplus" aria-hidden="true">+</span>'+
    '<div class="evco">'+(e.cat?'<span class="evcat">'+esc(t(e.cat))+'</span>':'')+(e.sub?'<p class="evcs">'+esc(e.sub)+'</p>':'')+(mt?'<ul class="evmeta">'+mt+'</ul>':'')+(e.desc?'<p class="evcd">'+esc(evL(e.desc))+'</p>':'')+'<span class="evcv">'+t("View event")+' →</span></div></div>'+
    '<div class="evcb"><h2>'+esc(e.title)+'</h2><p>'+(e.nodate?'':esc(evP(e,{weekday:"short",month:"short",day:"numeric"}).replace(/\./g,"")))+(e.venue?(e.nodate?'':' · ')+esc(e.venue):'')+(e.past?' · '+t("Past"):'')+'</p></div></article>'}
/* Agenda: encabezado con filtros, el próximo evento destacado y filas tipo programa de sala
   (el flyer aparece al pasar el cursor). Escala a muchos eventos. evCardHtml queda para la vista previa del panel. */
try{Object.assign(Z.es,{"Agenda":"Agenda","Where Bodega happens in person.":"Donde Bodega pasa en persona.","Next up":"Lo próximo","Past events":"Pasados","upcoming":"próximos","past":"pasados","Nothing on the calendar right now. Here's what already happened.":"Por ahora no hay nada en el calendario. Esto es lo que ya pasó.","More events":"Más eventos","Back to events":"Volver a eventos","Loading events…":"Cargando eventos…","Background image":"Imagen de fondo","Add a background":"Agregar un fondo","Horizontal, 1920 × 1080 px. It fills the screen behind your card on the Events page. Without it, the flyer is used.":"Horizontal, 1920 × 1080 px. Llena la pantalla detrás de tu tarjeta en la página de Eventos. Si no la subes, se usa el flyer.","Move over the card to clear the glass · scroll or use the arrows":"Pasa el cursor por la tarjeta para aclarar el vidrio · desliza o usa las flechas","Upcoming":"Próximos","Next":"Siguiente","Previous":"Anterior"})}catch(e){}
function evPad(n){return(n<10?"0":"")+n}
function evPh(e){return '<span class="evphb" aria-hidden="true"></span><span class="evpht"><span class="evcat">'+esc(t(e.cat||"Event"))+'</span><span>Nº '+evPad(Math.max(1,EVENTS.indexOf(e)+1))+'</span></span><b>'+esc(e.title)+'</b>'+
  '<span class="evphd">'+(e.nodate?'':'<strong>'+evP(e,{day:"numeric"})+'</strong><span>'+esc(evP(e,{month:"long"}))+'<br>'+e.date[0]+'</span>')+'<em>'+esc(e.venue||"")+(e.city?'<br>'+esc(evL(e.city)):'')+'</em></span>'}
function evRow(e){
  var fl=e.flyer?'<span class="evrf" aria-hidden="true"><img alt="" decoding="async" data-src="'+esc(e.flyer)+'"></span>':'';
  return '<article class="evr'+(e.past?' evpast':'')+'" data-cur="View" tabindex="0" data-id="'+esc(e.id)+'" data-p="'+(e.past?1:0)+'" aria-label="'+esc(e.title)+'">'+
   '<div class="evrd">'+(e.nodate?'<b>—</b>':'<b>'+evP(e,{day:"numeric"})+'</b><span>'+esc(evP(e,{month:"short"}).replace(".",""))+' <br>'+esc(evP(e,{weekday:"short"}).replace(".",""))+'</span>')+'</div>'+
   '<div class="evrm"><span class="evrk">'+esc(t(e.cat||"Event"))+(e.past?' · '+t("Past"):'')+'</span><h2>'+esc(e.title)+'</h2>'+(e.sub?'<p>'+esc(e.sub)+'</p>':'')+'</div>'+
   '<div class="evrx">'+(e.venue?'<span>'+esc(e.venue)+(e.city?'<small>'+esc(evL(e.city))+'</small>':'')+'</span>':'')+'<span>'+(e.start!=null?esc(evTime(e)):'')+(e.price?'<small>'+esc(evL(e.price))+'</small>':'')+'</span></div>'+
   '<span class="evra" aria-hidden="true">'+ARR_UR+'</span>'+fl+'</article>'}
function evVM(e){var nd=e.nodate||e.date[0]===2099;return{id:e.id,title:e.title,sub:e.sub,cat:t(e.cat||"Event"),past:!!e.past,
    day:nd?"":String(evP(e,{day:"numeric"})),mon:nd?"":evP(e,{month:"long"}).replace(".",""),wd:nd?"":evP(e,{weekday:"long"}).replace(".","")+" · "+e.date[0],
    time:evTime(e),venue:e.venue?e.venue+(e.city?" · "+evL(e.city):""):"",price:e.price?t(evL(e.price)):"",bg:e.bg||e.flyer||""}}
function evAgenda(){
  var C=$("events");
  if(!window.BDGAAgenda||!BDGAAgenda.ok()||!EVENTS.length)return false;
  return BDGAAgenda.mount(C,{events:EVENTS.map(evVM),t:t,open:function(id){bcGo("e-"+id)}});
}
/* Mientras llegan los eventos se muestra el escenario oscuro (y no el diseño de lista viejo). */
function evWait(cls){var a=lz("BDGAAgenda",lzRoute);if(a===null||(a&&(evLoaded||!BDGAAgenda.ok())))return false;
  var C=$("events");if(!C.querySelector(".agwait"))C.innerHTML='<div class="ag agwait" role="status"><i></i><span>'+t("Loading events…")+'</span></div>';
  document.body.classList.add(cls);return true}
function renderEvents(){
  document.body.classList.toggle("agon",false);
  if(evAgenda()){document.body.classList.add("agon");window.scrollTo(0,0);return}
  if(evWait("agon"))return;
  var C=$("events"),U=EVENTS.filter(function(e){return !e.past}),P=EVENTS.filter(function(e){return e.past}),nx=U[0];
  var feat=nx?'<article class="evfeat mbx" data-cur="View" tabindex="0" data-id="'+esc(nx.id)+'">'+
    '<div class="evfp">'+(nx.flyer?'<img alt="'+esc(nx.title)+'" src="'+esc(nx.flyer)+'">':'<div class="evposter evph">'+evPh(nx)+'</div>')+'</div>'+
    '<div class="evfi"><p class="evfk"><span>'+t("Next up")+'</span><span>'+esc(t(nx.cat||"Event"))+'</span></p><h2>'+esc(nx.title)+'</h2>'+(nx.sub?'<p class="evfs">'+esc(nx.sub)+'</p>':'')+
    '<dl class="evfl"><div><dt>'+t("Date")+'</dt><dd>'+esc(evDate(nx))+'</dd></div>'+(nx.start!=null?'<div><dt>'+t("Time")+'</dt><dd>'+esc(evTime(nx))+'</dd></div>':'')+(nx.venue?'<div><dt>'+t("Venue")+'</dt><dd>'+esc(nx.venue)+'</dd></div>':'')+(nx.price?'<div><dt>'+t("Entry")+'</dt><dd>'+esc(evL(nx.price))+'</dd></div>':'')+'</dl>'+
    '<span class="mvbtn evfgo"><span>'+t("View event")+'</span><i aria-hidden="true">→</i></span></div></article>':'';
  var rest=U.slice(1).concat(P);
  var chips=(U.length&&P.length)?'<div class="rflt evflt" role="group" aria-label="'+t("Filter")+'"><button type="button" class="on" data-k="">'+t("All")+'<sup>'+evPad(EVENTS.length)+'</sup></button><button type="button" data-k="0">'+t("Upcoming")+'<sup>'+evPad(U.length)+'</sup></button><button type="button" data-k="1">'+t("Past events")+'<sup>'+evPad(P.length)+'</sup></button></div>':'';
  C.innerHTML='<div class="evag"><div class="rhd"><div class="rhl"><span class="rlab">'+t("Agenda")+'</span><p>'+t("Where Bodega happens in person.")+'</p></div><span class="rcount">'+evPad(U.length)+' '+t("upcoming")+' · '+evPad(P.length)+' '+t("past")+'</span></div>'+chips+
    (EVENTS.length?feat+(!nx?'<p class="evnone">'+t("Nothing on the calendar right now. Here's what already happened.")+'</p>':'')+(rest.length?'<div class="evrows">'+rest.map(evRow).join("")+'</div>':''):(evLoaded?'<p class="empty">'+t("No upcoming events yet.")+'</p>':''))+'</div>';
  var L=C.querySelector(".evag");
  L.onclick=function(ev){var a=ev.target.closest(".evr,.evfeat");if(a)bcGo("e-"+a.dataset.id)};
  L.onkeydown=function(ev){var a=ev.target.closest(".evr,.evfeat");if(a&&ev.key==="Enter")bcGo("e-"+a.dataset.id)};
  L.addEventListener("pointerover",function(ev){var r=ev.target.closest(".evr");if(r&&!r.dataset.ld){r.dataset.ld=1;var m=r.querySelector(".evrf img");if(m)m.src=m.dataset.src}});
  L.addEventListener("pointermove",function(ev){var r=ev.target.closest(".evr");if(r){var b=r.getBoundingClientRect();r.style.setProperty("--fx",(ev.clientX-b.left)+"px")}},{passive:true});
  var F=L.querySelector(".evflt");if(F)F.onclick=function(ev){var b=ev.target.closest("button");if(!b)return;F.querySelectorAll("button").forEach(function(x){x.classList.toggle("on",x===b)});
    var k=b.dataset.k,f=L.querySelector(".evfeat");if(f)f.hidden=k==="1";L.querySelectorAll(".evr").forEach(function(r){r.hidden=!!k&&r.dataset.p!==k})};
}
/* Detalle con la tarjeta de cromo: a la izquierda la tarjeta sobre el fondo del evento (el cursor aclara
   el vidrio); a la derecha toda la información. ← → o los botones pasan al evento anterior o siguiente. */
function evStatus(e,cd,st){var W=evWhen(e),p2=function(n){return (n<10?"0":"")+n};
  function tick(){if(!document.body.contains(cd)){clearInterval(evTick);return}
    var now=Date.now(),s=W[0].getTime(),en=W[1].getTime();
    if(now<s){var x=Math.floor((s-now)/1000),dd=Math.floor(x/86400),hh=Math.floor(x%86400/3600),mm=Math.floor(x%3600/60),ss=x%60,t0=new Date();t0.setHours(0,0,0,0);var days=Math.round((new Date(W[0]).setHours(0,0,0,0)-t0)/86400000);
      cd.innerHTML=[[dd,"days"],[p2(hh),"hrs"],[p2(mm),"min"],[p2(ss),"sec"]].map(function(v){return '<div><b>'+v[0]+'</b><small>'+t(v[1])+'</small></div>'}).join("");
      st.className="evst";st.textContent=days<=0?t("Today"):days===1?t("Tomorrow"):t("In")+" "+days+" "+t("days")}
    else if(now<en){cd.innerHTML='<p>'+t("Happening now")+(e.end!=null?' · '+t("until")+' '+esc(evHr(e.end)):'')+'</p>';st.className="evst live";st.textContent=t("Live now")}
    else{cd.innerHTML='<p>'+t("This event has ended")+'</p>';st.className="evst";st.textContent=t("Ended");clearInterval(evTick)}}
  tick();evTick=setInterval(tick,1000)}
function evDetail(e){
  var D=$("events");if(!window.BDGAAgenda||!BDGAAgenda.ok())return false;
  var L=EVENTS,i=L.indexOf(e),fl=e.flyer,
   row=function(l,v,s2,href){var tg=href?'a href="'+esc(href)+'" target="_blank" rel="noopener"':'div';return '<'+tg+' class="agp-row"><span>'+t(l)+'</span><b>'+v+(s2?'<small>'+esc(s2)+'</small>':'')+'</b>'+(href?'<i aria-hidden="true">'+ARR_UR+'</i>':'')+'</'+tg.split(" ")[0]+'>'},
   sec=function(h,b){return '<section class="agp-sec"><h3>'+t(h)+'</h3>'+b+'</section>'},
   O=L.filter(function(x){return x!==e}),M=O.filter(function(x){return !x.past}).concat(O.filter(function(x){return x.past})).slice(0,4);
  var panel='<div class="agp-in">'+
   '<div class="agp-hd"><p class="agp-k"><span>'+t("Event")+(e.cat?' — '+esc(t(e.cat)):'')+'</span><span class="evst" id="evst"></span></p>'+
   '<h1 class="agp-h">'+esc(e.title)+'</h1>'+(e.sub?'<p class="agp-sub">'+esc(e.sub)+'</p>':'')+'</div>'+
   '<div class="evcnt agp-cnt" id="evcnt" aria-live="off"></div>'+
   '<div class="agp-rows">'+row("Date",esc(evDate(e)))+(e.start!=null?row("Time",esc(evTime(e))):'')+(e.venue?row("Venue",esc(e.venue),evL(e.city),evMap(e)):'')+row("Entry",esc(evL(e.price)?t(evL(e.price)):"—"))+'</div>'+
   '<div class="agp-acts"><button type="button" class="agp-rsvp"><span>'+t("RSVP")+'</span><b aria-hidden="true">→</b></button>'+
    '<a target="_blank" rel="noopener" href="'+evCal(e)+'">'+t("Add to calendar")+'</a>'+(e.venue?'<a target="_blank" rel="noopener" href="'+esc(evMap(e))+'">'+t("Directions")+'</a>':'')+'<button type="button" class="agp-share">'+t("Share")+'</button>'+(fl?'<button type="button" class="agp-fl"><img alt="" src="'+esc(fl)+'"><span>'+t("View flyer")+'</span></button>':'')+'</div>'+
   (e.desc?sec("About the event",'<p class="agp-lead">'+esc(evL(e.desc))+'</p>'):'')+
   (e.fmt?sec("Program",'<p>'+esc(evL(e.fmt))+'</p>'):'')+
   (e.lineup.length?sec("Lineup",'<ol class="agp-lu">'+e.lineup.map(function(n,k){return '<li><i>'+(k<9?"0":"")+(k+1)+'</i><span>'+esc(n)+'</span></li>'}).join("")+'</ol>'):'')+
   sec("Presented by",'<p>Bodega Collective</p>')+
   (M.length?sec("More events",'<div class="agp-more">'+M.map(function(x){return '<button type="button" data-id="'+esc(x.id)+'"><b>'+(x.nodate?'—':evP(x,{day:"numeric"}))+'<small>'+(x.nodate?'':esc(evP(x,{month:"short"}).replace(".","")))+'</small></b><span>'+esc(x.title)+(x.venue?'<small>'+esc(x.venue)+(x.past?' · '+t("Past"):'')+'</small>':'')+'</span><i aria-hidden="true">'+ARR_UR+'</i></button>'}).join("")+'</div>'):'')+
   '</div>';
  var rsvp=function(){bcGo("legal-contact")};
  return BDGAAgenda.detail(D,{events:L.map(evVM),cur:i,t:t,panel:panel,rsvpLabel:t("RSVP"),rsvp:rsvp,go:function(x){bcGo("e-"+x)},back:function(){bcGo("events")},
   ready:function(P){
    evStatus(e,P.querySelector("#evcnt"),P.querySelector("#evst"));
    P.querySelector(".agp-rsvp").onclick=rsvp;
    P.querySelector(".agp-share").onclick=function(){var u=location.href;if(navigator.share)navigator.share({title:e.title,text:e.sub,url:u}).catch(function(){});else if(navigator.clipboard)navigator.clipboard.writeText(u).then(function(){toast("Link copied")},function(){})};
    var fb=P.querySelector(".agp-fl");if(fb)fb.onclick=function(){var z=document.createElement("div");z.className="evzoom";z.setAttribute("role","dialog");z.setAttribute("aria-label",t("View flyer"));z.innerHTML='<img alt="" src="'+esc(fl)+'">';
      var close=function(){z.remove();document.removeEventListener("keydown",k,true);window.removeEventListener("bcroute",close)},k=function(ev){if(ev.key==="Escape"){ev.stopPropagation();close()}};
      z.onclick=close;document.addEventListener("keydown",k,true);window.addEventListener("bcroute",close);document.body.appendChild(z)};
    var mo=P.querySelector(".agp-more");if(mo)mo.onclick=function(ev){var b=ev.target.closest("button");if(b)bcGo("e-"+b.dataset.id)};
   }});
}
/* Detalle del evento: flyer 4:5 que se inclina con el cursor (clic = verlo grande), cuenta regresiva,
   boleta con Reservar, y atajos (calendario, cómo llegar, compartir). */
var evTick=null;
function evWhen(e){var d=e.date,a=e.start==null?0:e.start,s=new Date(d[0],d[1]-1,d[2],0,a),b=e.end!=null?(e.end>a?e.end:e.end+1440):(e.start==null?1440:a+120);return[s,new Date(d[0],d[1]-1,d[2],0,b)]}
function evMap(e){return "https://www.google.com/maps/search/?api=1&query="+encodeURIComponent([e.venue,evL(e.city)].filter(Boolean).join(", "))}
function renderEvent(id){
  clearInterval(evTick);
  var e=EVENTS.filter(function(x){return x.id===id})[0],D=$("events");
  document.body.classList.remove("agon");
  if(!e&&evWait("agdon"))return;
  if(e&&lz("BDGAAgenda",lzRoute)===false){evWait("agdon");return}
  if(!e){D.innerHTML='<div class="dhead">'+backBtn()+'</div><p class="empty">'+t("Event not found.")+'</p>';$("back").onclick=function(){bcGo("events")};return}
  document.body.classList.remove("agdon");
  if(evDetail(e)){document.body.classList.add("agdon");window.scrollTo(0,0);return}
  var row=function(l,v,s2,href,cls){var tg=href?'a href="'+esc(href)+'" target="_blank" rel="noopener"':'div';return '<'+tg+' class="e2row'+(cls?' '+cls:'')+'"><span class="mbk">'+t(l)+'</span><i></i><b>'+v+(s2?'<small>'+esc(s2)+'</small>':'')+'</b></'+tg.split(" ")[0]+'>'},
   price=esc(evL(e.price)||"—"),fl=e.flyer,D2=function(x){return ' style="--d:'+x+'s"'},
   poster=fl?'<button class="evposter" aria-label="'+t("View flyer")+'"><img alt="'+esc(e.title+" – "+e.sub)+'" src="'+esc(fl)+'"><span class="evglare"></span></button>'
     :'<div class="evposter evph">'+evPh(e)+'</div>',
   go='<button class="mvbtn evrsvp"><span>'+t("RSVP")+'</span><i aria-hidden="true">→</i></button>';
  D.innerHTML='<div class="evtop">'+backBtn()+'<span>'+t("Events")+'</span></div>'+
   '<article class="e2 mbx"><div class="e2stage"><div class="evpw">'+poster+'</div><div class="e2head">'+
   '<p class="mbk e2k mvf"'+D2(.15)+'><span>'+t("Event")+(e.cat?' — '+esc(t(e.cat)):'')+'</span><span class="evst" id="evst"></span></p>'+
   '<h1 class="e2h mva"'+D2(.3)+'>'+esc(e.title)+'</h1>'+(e.sub?'<p class="e2sub mva"'+D2(.45)+'>'+esc(e.sub)+'</p>':'')+
   '<div class="evcnt mva" id="evcnt" aria-live="off"'+D2(.6)+'></div>'+
   '<div class="mvrule e2top"'+D2(.75)+'></div><div class="e2rows mva"'+D2(.85)+'>'+
    row("Date",esc(evDate(e)))+(e.start!=null?row("Time",esc(evTime(e))):'')+(e.venue?row("Venue",esc(e.venue),evL(e.city),evMap(e)):'')+row("Entry",price,'','','e2pr')+
   '</div><div class="mvrule"'+D2(.95)+'></div>'+
   '<div class="mvgo mva"'+D2(1.1)+'>'+go+mvLogo()+'</div>'+
   '<div class="e2acts mvf"'+D2(1.4)+'><a target="_blank" rel="noopener" href="'+evCal(e)+'">'+t("Add to calendar")+'</a>'+(e.venue?'<a target="_blank" rel="noopener" href="'+esc(evMap(e))+'">'+t("Directions")+'</a>':'')+'<button class="evshare">'+t("Share")+'</button></div>'+
   '</div></div>'+
   ((e.desc||e.fmt||e.lineup.length)?'<section class="e2body"><span class="bcsheen" aria-hidden="true"></span><div><div>'+
   (e.desc?'<section class="evsec"><h3>'+t("About the event")+'</h3><p class="e2lead">'+esc(evL(e.desc))+'</p></section>':'')+
   (e.fmt?'<section class="evsec"><h3>'+t("Program")+'</h3><p>'+esc(evL(e.fmt))+'</p></section>':'')+
   '</div><div>'+
   (e.lineup.length?'<section class="evsec"><h3>'+t("Lineup")+'</h3><ol class="evlu">'+e.lineup.map(function(n,i){return '<li><i>'+(i<9?"0":"")+(i+1)+'</i><span>'+esc(n)+'</span></li>'}).join("")+'</ol></section>':'')+
   '<section class="evsec"><h3>'+t("Presented by")+'</h3><p class="e2lead">Bodega Collective</p></section></div></div></section>':'')+
   (function(){var O=EVENTS.filter(function(x){return x!==e}),M=O.filter(function(x){return !x.past}).concat(O.filter(function(x){return x.past})).slice(0,4);return M.length?'<section class="e2more"><div class="rhd"><div class="rhl"><span class="rlab">'+t("More events")+'</span></div><button type="button" class="rcount e2all">'+t("Agenda")+' →</button></div><div class="evrows">'+M.map(evRow).join("")+'</div></section>':''})()+
   '<div class="evbar"><div><small id="evbs">'+t("Entry")+'</small><b>'+price+'</b></div>'+go+'</div></article>';
  $("back").onclick=function(){bcGo("events")};
  var MO=D.querySelector(".e2more");if(MO){MO.onclick=function(ev){if(ev.target.closest(".e2all")){bcGo("events");return}var r=ev.target.closest(".evr");if(r)bcGo("e-"+r.dataset.id)};
   MO.addEventListener("pointerover",function(ev){var r=ev.target.closest(".evr");if(r&&!r.dataset.ld){r.dataset.ld=1;var m=r.querySelector(".evrf img");if(m)m.src=m.dataset.src}});
   MO.addEventListener("pointermove",function(ev){var r=ev.target.closest(".evr");if(r){var b=r.getBoundingClientRect();r.style.setProperty("--fx",(ev.clientX-b.left)+"px")}},{passive:true})}
  D.querySelectorAll(".evrsvp").forEach(function(b){b.onclick=function(){bcGo("legal-contact")}});
  D.querySelector(".evshare").onclick=function(){var u=location.href;if(navigator.share)navigator.share({title:e.title,text:e.sub,url:u}).catch(function(){});else if(navigator.clipboard)navigator.clipboard.writeText(u).then(function(){toast("Link copied")},function(){});};
  var W=evWhen(e),cd=$("evcnt"),st=$("evst"),bs=$("evbs"),p2=function(n){return (n<10?"0":"")+n};
  function tick(){if(!document.body.contains(cd)){clearInterval(evTick);return}
    var now=Date.now(),s=W[0].getTime(),en=W[1].getTime();
    if(now<s){var x=Math.floor((s-now)/1000),dd=Math.floor(x/86400),hh=Math.floor(x%86400/3600),mm=Math.floor(x%3600/60),ss=x%60,
        t0=new Date();t0.setHours(0,0,0,0);var days=Math.round((new Date(W[0]).setHours(0,0,0,0)-t0)/86400000);
      cd.innerHTML=[[dd,"days"],[p2(hh),"hrs"],[p2(mm),"min"],[p2(ss),"sec"]].map(function(v){return '<div><b>'+v[0]+'</b><small>'+t(v[1])+'</small></div>'}).join("");
      st.className="evst";st.textContent=days<=0?t("Today"):days===1?t("Tomorrow"):t("In")+" "+days+" "+t("days");
      if(bs)bs.textContent=t("Starts in")+" "+(dd?dd+"d ":"")+p2(hh)+":"+p2(mm)+":"+p2(ss)}
    else if(now<en){cd.innerHTML='<p>'+t("Happening now")+(e.end!=null?' · '+t("until")+' '+esc(evHr(e.end)):'')+'</p>';st.className="evst live";st.textContent=t("Live now");if(bs)bs.textContent=t("Live now")}
    else{cd.innerHTML='<p>'+t("This event has ended")+'</p>';st.className="evst";st.textContent=t("Ended");if(bs)bs.textContent=t("Ended");clearInterval(evTick)}}
  tick();evTick=setInterval(tick,1000);
  var pw=D.querySelector(".evpw"),po=D.querySelector("button.evposter");
  if(po){
    if(!redM&&window.matchMedia("(hover:hover) and (pointer:fine)").matches){
      pw.onpointermove=function(ev){var r=pw.getBoundingClientRect(),x=(ev.clientX-r.left)/r.width,y=(ev.clientY-r.top)/r.height;pw.classList.add("tilt");po.style.setProperty("--ry",((x-.5)*14).toFixed(2)+"deg");po.style.setProperty("--rx",((.5-y)*10).toFixed(2)+"deg");po.style.setProperty("--gx",(x*100).toFixed(1)+"%");po.style.setProperty("--gy",(y*100).toFixed(1)+"%")};
      pw.onpointerleave=function(){pw.classList.remove("tilt");po.style.setProperty("--rx","0deg");po.style.setProperty("--ry","0deg")}}
    po.onclick=function(){var z=document.createElement("div");z.className="evzoom";z.setAttribute("role","dialog");z.setAttribute("aria-label",t("View flyer"));z.innerHTML='<img alt="" src="'+esc(fl)+'">';
      var close=function(){z.remove();document.removeEventListener("keydown",k);window.removeEventListener("bcroute",close)},k=function(ev){if(ev.key==="Escape")close()};
      z.onclick=close;document.addEventListener("keydown",k);window.addEventListener("bcroute",close);document.body.appendChild(z)}}
}
var gcur=null;
var MQ_PHRASES=["The bodega never closes","Light leaks in, memories stay","Someone left the film running","Developed in the dark","Nothing here is for sale, everything is","The cashier knows your name","Open all night inside your head","Frames from a dream you almost had"];
(function(){var h=MQ_PHRASES.map(function(p){return "<span>"+p+"</span>"}).join(""),g='<div class="grp">'+h+'</div>';$("mq").innerHTML=g+g+g+g})();


var gmode="2";
function stripIcon(){return '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="2" y="5" width="20" height="14"/><path d="M2 8.5h20M2 15.5h20" stroke-dasharray="2 2"/><rect x="7" y="10" width="10" height="4" fill="currentColor" stroke="none"/></svg>'}
function gOpts(){return window.matchMedia("(max-width:700px)").matches?["1","2","strip"]:["1","2","3","strip"]}
function gIcon(o){return o==="strip"?stripIcon():gi(+o)}
function gMenu(){return gOpts().map(function(o){return '<button data-g="'+o+'" aria-pressed="'+(o===gmode)+'">'+gIcon(o)+'<span>'+(o==="strip"?t("Strip"):o)+'</span></button>'}).join("")}
function gBody(c){
  if(!c.photos.length)return '<p class="empty">'+t("This roll is still being developed. Check back soon.")+'</p>';
  if(gmode==="strip"){
    return '<div class="strip" id="strip" data-cur="Drag"><div class="strip-in">'+c.photos.map(function(u,i){var r=(c.ratios&&c.ratios[i])||1.509;return '<figure class="sf"><span class="sp"></span><img loading="lazy" decoding="async" draggable="false" style="aspect-ratio:'+r+'" alt="'+esc(c.title)+' · '+(i+1)+'" src="'+u+'" data-i="'+i+'"><span class="sp"></span><figcaption><i>▸</i> '+(i<9?"0":"")+(i+1)+'<em>'+(i<9?"0":"")+(i+1)+'A</em></figcaption></figure>'}).join("")+'</div></div><div class="sprog"><span id="sprog"></span></div>';
  }
  var n=+gmode,cols=[],hs=[];for(var q=0;q<n;q++){cols.push("");hs.push(0)}
  c.photos.forEach(function(u,i){var r=(c.ratios&&c.ratios[i])||1.509,k=0;for(var j=1;j<n;j++)if(hs[j]<hs[k])k=j;hs[k]+=1/r+.05;cols[k]+='<figure class="gph"><img loading="lazy" decoding="async" style="aspect-ratio:'+r+'" alt="'+esc(c.title)+' · '+(i+1)+'" src="'+u+'" data-i="'+i+'"><figcaption>'+(i<9?"0":"")+(i+1)+' / '+c.photos.length+'</figcaption></figure>'});
  return '<div class="gal">'+cols.map(function(h){return '<div class="gcol">'+h+'</div>'}).join("")+'</div>';
}
function gBind(G){
  var gb=$("gvbtn"),gm=$("gvmenu");
  if(gb){gb.onclick=function(e){e.stopPropagation();var o=gm.hidden;gm.hidden=!o;gb.setAttribute("aria-expanded",o)};
    gm.onclick=function(e){var b=e.target.closest("button");if(!b)return;gmode=b.dataset.g;renderGal(gcur.id)}}
  var gl=G.querySelector(".gal");if(gl)gl.onclick=function(e){var im=e.target.closest("img");if(im)lbOpen(+im.dataset.i)};
  var st=$("strip");if(st){
    var pr=$("sprog"),dn=false,sx=0,sl=0,mv=0,pid=0;
    function pg(){if(!st.isConnected){window.removeEventListener("resize",pg);return}var m=st.scrollWidth-st.clientWidth;pr.style.width=(m>0?Math.max(6,st.clientWidth/st.scrollWidth*100):100)+"%";pr.style.left=(m>0?st.scrollLeft/m*(100-parseFloat(pr.style.width)):0)+"%"}
    st.addEventListener("scroll",pg,{passive:true});window.addEventListener("resize",pg);setTimeout(pg,60);
    st.addEventListener("pointerdown",function(e){if(e.pointerType!=="mouse")return;dn=true;mv=0;sx=e.clientX;sl=st.scrollLeft;pid=e.pointerId});
    st.addEventListener("pointermove",function(e){if(!dn)return;var d=e.clientX-sx;mv=Math.max(mv,Math.abs(d));if(mv>6&&!st.classList.contains("drag")){st.classList.add("drag");try{st.setPointerCapture(pid)}catch(_){}}if(mv>6)st.scrollLeft=sl-d});
    function up(){if(!dn)return;dn=false;st.classList.remove("drag")}
    st.addEventListener("pointerup",up);st.addEventListener("pointercancel",up);
    st.addEventListener("click",function(e){if(mv>6){mv=0;return}var im=e.target.closest("img");if(im)lbOpen(+im.dataset.i)});
    st.addEventListener("wheel",function(e){if(Math.abs(e.deltaY)>Math.abs(e.deltaX)&&st.scrollWidth>st.clientWidth){var m=st.scrollWidth-st.clientWidth;if((e.deltaY>0&&st.scrollLeft<m-1)||(e.deltaY<0&&st.scrollLeft>1)){e.preventDefault();st.scrollLeft+=e.deltaY}}},{passive:false});
  }
}
document.addEventListener("click",function(e){var m=$("gvmenu");if(m&&!m.hidden&&!e.target.closest("#gview")){m.hidden=true;var b=$("gvbtn");if(b)b.setAttribute("aria-expanded","false")}});

(function(){
  var fine=window.matchMedia("(hover:hover) and (pointer:fine)").matches;if(!fine)return;
  var el=$("cur"),tx=$("curt"),x=-200,y=-200,cx=-200,cy=-200,on=false,raf=0,lab="";
  function loop(){cx+=(x-cx)*.22;cy+=(y-cy)*.22;el.style.transform="translate3d("+cx+"px,"+cy+"px,0)";raf=on||Math.abs(x-cx)>.5||Math.abs(y-cy)>.5?requestAnimationFrame(loop):0}
  function set(v,l){if(l&&l!==lab){lab=l;tx.textContent=t(l)}if(v===on)return;on=v;el.classList.toggle("on",v);document.body.classList.toggle("hascur",v);if(!raf)raf=requestAnimationFrame(loop)}
  document.addEventListener("mousemove",function(e){x=e.clientX;y=e.clientY;if(!raf)raf=requestAnimationFrame(loop);
    var t0=e.target&&e.target.closest?e.target.closest("[data-cur],.gph img"):null;
    if(t0&&!e.target.closest("button:not(.rcard):not(.ab-row),a,input,select,textarea,.lbn,.lbx,.menu")&&$("lb").hidden)set(true,t0.dataset.cur||"View");else set(false)},{passive:true});
  document.addEventListener("mouseleave",function(){set(false)});
  document.addEventListener("mousedown",function(){el.classList.add("dn")});document.addEventListener("mouseup",function(){el.classList.remove("dn")});
})();


function smpFs(on){var w=$("smpwrap");if(!w)return;w.classList.toggle("fs",on);document.body.classList.toggle("lock",on);var b=$("smpfs");if(b)b.setAttribute("aria-pressed",on);var f=$("smpf");if(f&&on)try{f.focus()}catch(_){}}
function renderTool(c,G){
  if(G.dataset.tool===c.id&&$("smpf")){return}
  G.dataset.tool=c.id;
  G.innerHTML='<div class="dhead smphead">'+backBtn()+'<div><h1>'+esc(c.title)+'</h1><h2>'+esc(c.sub)+'</h2></div><button type="button" class="add smpfs" id="smpfs" aria-pressed="false">'+t("Full screen")+'</button></div>'+
   '<p class="smpnote">'+t(c.note||(c.id==="master"?"Load a song, shape it on the rack and export the master.":c.id==="studio"?"Enter your studio size, place lights and cameras, and check the exposure before the shoot.":c.id==="tee"?"Drag to turn the garment. Add your PNG art, then export a render.":"Press POWER ON to start the sound. Hold any empty part of the machine to see it in 3D."))+'</p>'+
   '<div id="smpwrap" class="smpwrap'+(/^(tee|drawbook|blackbook|beatvault)$/.test(c.id)?' tee':c.id==="studio"?' tee studio':'')+'"><div class="smpbar"><button type="button" id="smph">← '+t("Back to Bodega")+'</button><b>'+esc(c.title)+'</b>'+(c.id!=="sampler"?'<button type="button" id="smpx" aria-label="'+t("Exit full screen")+'">×</button>':'<button type="button" id="smpx" class="smpcz" style="display:inline-flex;align-items:center;justify-content:center;padding:0;line-height:0" aria-label="'+t("Customize")+'" title="'+t("Customize")+'"><svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" style="display:block;margin:auto"><path d="M12 3a9 9 0 100 18c1 0 1.6-.8 1.6-1.6 0-.5-.2-.9-.5-1.2-.3-.3-.5-.7-.5-1.2 0-.9.7-1.6 1.6-1.6H16a5 5 0 005-5C21 6.4 17 3 12 3z" fill="none" stroke="currentColor" stroke-width="1.7"/><circle cx="7.5" cy="11" r="1.3" fill="currentColor"/><circle cx="10" cy="7" r="1.3" fill="currentColor"/><circle cx="14.5" cy="7" r="1.3" fill="currentColor"/><circle cx="17" cy="11" r="1.3" fill="currentColor"/></svg></button>')+'</div><iframe id="smpf" title="'+esc(c.title)+'" allow="autoplay; fullscreen; clipboard-write; microphone; display-capture"></iframe></div>';
  var F=$("smpf"),hc=function(){try{document.dispatchEvent(new Event("mouseleave"))}catch(_){}};
  hc();F.addEventListener("mouseenter",hc);
  F.addEventListener("load",function(){try{F.contentWindow.addEventListener("keydown",function(e){if(e.key==="Escape"&&$("smpwrap")&&$("smpwrap").classList.contains("fs"))smpFs(false)})}catch(_){}});
  if(window.BDGA)BDGA.openApp(c,F);else(window.BDGA_Q=window.BDGA_Q||[]).push([c,F]);
  $("back").onclick=function(){bcGo("interactive")};
  $("smpfs").onclick=function(){smpFs(true)};
  $("smpx").onclick=function(){if(this.classList.contains("smpcz")){try{$("smpf").contentWindow.postMessage({bdga:"customize"},"*")}catch(_){}}else smpFs(false)};
  F.addEventListener("load",function(){try{if(c.id!=="tee"&&c.id!=="studio")F.contentWindow.postMessage({bdga:"host"},"*")}catch(_){}});
  $("smph").onclick=function(){smpFs(false);bcGo("interactive")};
  fsNext=false;smpFs(true);
}
document.addEventListener("keydown",function(e){if(e.key==="Escape"&&$("smpwrap")&&$("smpwrap").classList.contains("fs"))smpFs(false)});
function renderGal(id){
  var c=collById(id),G=$("gallery");
  if(!c){G.innerHTML='<div class="dhead">'+backBtn()+'</div><p class="empty">'+t("Gallery not found.")+'</p>';$("back").onclick=function(){bcGo("collections")};return}
  if(c.tool){renderTool(c,G);return}
  G.dataset.tool="";
  gcur=c;
  var h='<div class="dhead">'+backBtn()+'<div><h1>'+esc(c.title)+'</h1><h2>'+esc(c.sub)+'</h2></div>'+(c.photos.length?'<div id="gview" class="gview"><button id="gvbtn" aria-haspopup="true" aria-expanded="false" aria-label="'+t("View mode")+'">'+gIcon(gmode)+'</button><div id="gvmenu" class="menu" role="group" hidden>'+gMenu()+'</div></div>':'')+'</div>';
  h+='<dl class="gmeta"><div><dt>'+t("Film")+'</dt><dd>'+esc(c.film)+'</dd></div><div><dt>'+t("Camera")+'</dt><dd>'+esc(c.camera)+'</dd></div><div><dt>'+t("Location")+'</dt><dd>'+(esc(c.place)||"—")+'</dd></div><div><dt>'+t("Frames")+'</dt><dd>'+(c.photos.length||"—")+'</dd></div></dl>';
  h+=gBody(c);
  G.innerHTML=h;$("back").onclick=function(){bcGo("collections")};gBind(G);
}
var lbi=0;
function lbShow(){var c=gcur;if(!c)return;$("lbi").src=c.photos[lbi];$("lbc").textContent=(lbi+1)+" / "+c.photos.length}
function lbOpen(i){lbi=i;$("lb").hidden=false;document.body.classList.add("lock");lbShow()}
function lbClose(){$("lb").hidden=true;document.body.classList.remove("lock")}
function lbGo(d){var n=gcur.photos.length;lbi=(lbi+d+n)%n;lbShow()}
$("lbx").onclick=lbClose;$("lbp").onclick=function(e){e.stopPropagation();lbGo(-1)};$("lbn").onclick=function(e){e.stopPropagation();lbGo(1)};
$("lb").onclick=function(e){if(e.target===$("lb")||e.target===$("lbi"))lbClose()};
document.addEventListener("keydown",function(e){if($("lb").hidden)return;if(e.key==="Escape")lbClose();else if(e.key==="ArrowRight")lbGo(1);else if(e.key==="ArrowLeft")lbGo(-1)});
window.addEventListener("bcroute",function(){if(!$("lb").hidden)lbClose()});
(function(){var x0=null,y0=0,lb=$("lb");
lb.addEventListener("touchstart",function(e){if(e.touches.length!==1){x0=null;return}x0=e.touches[0].clientX;y0=e.touches[0].clientY},{passive:true});
lb.addEventListener("touchend",function(e){if(x0===null||!gcur)return;var t0=e.changedTouches[0],dx=t0.clientX-x0,dy=t0.clientY-y0;x0=null;if(Math.abs(dx)>40&&Math.abs(dx)>Math.abs(dy)*1.2)lbGo(dx<0?1:-1);else if(dy>90&&Math.abs(dy)>Math.abs(dx)*1.5)lbClose()},{passive:true})})();
try{Object.assign(Z.es,{"Photos":"Fotos","photos":"fotos","Add at least 2":"Agrega mínimo 2","Fill the template in order. Square photos work best. You can also drop several files here at once.":"Llena la plantilla en orden. Las fotos cuadradas se ven mejor. También puedes soltar varios archivos aquí.","Cover in the shop":"Portada en la tienda","Shows on hover in the shop":"Se ve al pasar el cursor","Product page":"Página del producto","Move earlier":"Mover antes","Move later":"Mover después","Replace":"Reemplazar","Add photo":"Agregar foto","Choose image files.":"Elige archivos de imagen.","Maximum 9 photos.":"Máximo 9 fotos.","Gallery":"Galería","Film rolls shot by the photographers of the collective. Open a roll to see every frame.":"Rollos fotográficos de los fotógrafos del colectivo. Abre un rollo para ver cada fotograma.","photos":"fotos","Coming soon":"Próximamente","Gallery not found.":"Galería no encontrada.","Camera":"Cámara","Location":"Lugar","Frames":"Fotogramas","This roll is still being developed. Check back soon.":"Este rollo aún se está revelando. Vuelve pronto."})}catch(e){}

var abObs=null,abOn=false;
/* Membresía (/membership). El estado y el pago vienen de js/bdga-membership.js (BDGA.access, BDGA.joinMember). */
function mbState(){var A=window.BDGA&&BDGA.access?BDGA.access():{signed:false,a:null},a=A.a||{},P=window.BDGA&&BDGA.payPublic&&BDGA.payPublic();
  return{signed:A.signed,active:!!a.active,admin:!!a.is_admin,end:a.period_end?new Date(a.period_end):null,price:P&&P.membership_price||30000,payOn:!!(P&&P.enabled),test:!!(P&&P.test)}}
function mbCop(n){return "$"+Math.round(n).toLocaleString("es-CO")}
function mbDate(d){return d.toLocaleDateString(lang==="es"?"es-CO":"en-US",{day:"numeric",month:"short",year:"numeric"})}
/* El logo (el mismo del encabezado) firma la carta de la membresía y la ficha del evento. */
function mvLogo(){var im=document.querySelector("#hlogo img");return im?'<img class="mvlogo" alt="Bodega Collective" src="'+im.getAttribute("src")+'">':""}
/* Membresía (/membership). Arriba, los planes como cartas con un líquido de cromo de su color
   (js/bdga-plans.js) y, a la derecha del título, cuántas apps tiene abiertas tu cuenta.
   Cada carta dice su precio, tu estado en ese plan y tiene su botón. Debajo: cómo funciona,
   la comparación de los planes, tu acceso app por app y las seis preguntas. */
var PL=null,PLI=null;
var PLANS=[
  {id:"free",name:"Free account",of:"COP · always free",n:1,ch:["No payment","BDGA Sampler only"],tint:"0.93,0.94,0.95",
   ic:'<circle cx="12" cy="8.5" r="3.6"/><path d="M4.8 20c.8-3.8 3.6-5.6 7.2-5.6s6.4 1.8 7.2 5.6"/>'},
  {id:"member",name:"Membership",of:"COP · one month, one payment",n:7,ch:["No auto-renewal","Paid on Wompi"],tint:"0.7,0.71,0.73",
   ic:'<rect x="4" y="4" width="6.5" height="6.5" rx="1.6"/><rect x="13.5" y="4" width="6.5" height="6.5" rx="1.6"/><rect x="4" y="13.5" width="6.5" height="6.5" rx="1.6"/><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.6"/>'},
  {id:"team",name:"Team",of:"COP · for the Bodega team",n:7,ch:["By invitation","Shop and events"],tint:"0.48,0.49,0.52",
   ic:'<circle cx="9" cy="8.5" r="3.1"/><circle cx="16.6" cy="9.6" r="2.5"/><path d="M3.4 19.6c.7-3.4 2.9-5 5.6-5s4.9 1.6 5.6 5M15.2 14.9c2.6-.2 4.6 1.1 5.4 4.2"/>'}
];
function plGo(id){
  var S=mbState();
  if(id==="free"){if(!S.signed){if(window.BDGA)BDGA.account("signup");return}bcGo("c-sampler");return}
  if(id==="team"){if(S.admin){bcGo("interactive");return}location.href="mailto:hola@bodegacollective.net?subject="+encodeURIComponent(t("Bodega team"));return}
  if(S.admin&&!S.active){bcGo("interactive");return}
  if(!window.BDGA)return;if(S.signed&&!S.payOn){BDGA.account("account");return}BDGA.joinMember();
}
function renderMembership(){
  try{Object.assign(Z.es,{"Apps open on your account":"Apps abiertas en tu cuenta","Plans":"Planes","Free account":"Cuenta gratis","Team":"Equipo",
    "COP · always free":"COP · gratis siempre","COP · one month, one payment":"COP · un mes, un solo pago","COP · for the Bodega team":"COP · para el equipo de Bodega",
    "No payment":"Sin pago","BDGA Sampler only":"Solo BDGA Sampler","Paid on Wompi":"Pago en Wompi","By invitation":"Por invitación","Shop and events":"Tienda y eventos",
    "Create account":"Crear cuenta","Open the Sampler":"Abrir Sampler","Write to us":"Escríbenos","Bodega team":"Equipo Bodega",
    "Not signed in":"Sin sesión","Your current plan":"Tu plan actual","Included in your plan":"Incluido en tu plan","Active until":"Activa hasta el",
    "Included for the team":"Incluida para el equipo","Not active":"No activa","Create your account first":"Primero creas tu cuenta","Team · every app":"Equipo · todas las apps",
    "of":"de","Previous plan":"Plan anterior","Next plan":"Plan siguiente",
    "How it works":"Cómo funciona","Four steps, no subscription.":"Cuatro pasos, sin suscripción.",
    "Create your account":"Crea tu cuenta","It’s free. With it, the BDGA Sampler opens.":"Es gratis. Con ella se abre el BDGA Sampler.",
    "Pay one month":"Paga un mes","On Wompi: card, Nequi, PSE or Bancolombia. We never see your card details.":"En Wompi: tarjeta, Nequi, PSE o Bancolombia. Nunca vemos los datos de tu tarjeta.",
    "All seven apps open":"Se abren las siete apps","As soon as Wompi confirms the payment, your account is active for one month.":"Apenas Wompi confirma el pago, tu cuenta queda activa por un mes.",
    "Nothing renews":"Nada se renueva","When the month ends the apps lock until you pay another. Paying early adds the month on top of the days you have left.":"Cuando termina el mes, las apps se cierran hasta que pagues otro. Si pagas antes, el mes se suma a los días que te quedan.",
    "Compare the plans":"Compara los planes","What each one opens and how you get it.":"Qué abre cada uno y cómo se consigue.",
    "Price":"Precio","Duration":"Duración","Always":"Siempre","One month per payment":"Un mes por pago","While you’re on the team":"Mientras seas del equipo",
    "The other six apps":"Las otras seis apps","Auto-renewal":"Renovación automática","Never":"Nunca","Sell in the shop and post events":"Vender en la tienda y publicar eventos",
    "How you get it":"Cómo se consigue","Pay on Wompi":"Pagar en Wompi","Your access":"Tu acceso","Each app and whether it’s open for you.":"Cada app y si está abierta para ti.",
    "Open for you":"Abierta","With an account":"Con cuenta","With the membership":"Con la membresía","Six answers before you pay.":"Seis respuestas antes de pagar.","Plan":"Plan"})}catch(e){}
  if(lz("BDGAPlans",lzRoute)===false)return;
  var M=$("membership"),tools=COLL.filter(function(c){return c.tool}),S=mbState(),
    nm=function(c){return esc(tcase(c.title).replace(/^BDGA /,""))},
    AR='<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M7 17 17 7M8 7h9v9"/></svg>',
    OK='<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg>',
    NO='<span class="pl-no" aria-label="—">—</span>',
    row=function(k,v,cls){return '<tr'+(cls?' class="'+cls+'"':'')+'><th scope="row">'+t(k)+'</th>'+v.map(function(x){return '<td>'+x+'</td>'}).join("")+'</tr>'},
    sec=function(n,k,lead,body){return '<section class="pl-row"><div class="pl-rh"><p class="pl-k">'+n+' — '+t(k)+'</p><h2 class="pl-h2">'+t(lead)+'</h2></div><div class="pl-rb">'+body+'</div></section>'};
  if(PLI==null)PLI=S.admin?2:1;
  M.innerHTML='<div class="pl">'+
  '<section class="pl-hero">'+
   '<div class="pl-top"><div class="pl-tl"><p class="pl-k">Bodega Collective · '+t("Apps")+'</p><h1 class="pl-h1">'+t("Membership")+'</h1></div>'+
    '<div class="pl-tr"><p class="pl-k">'+t("Apps open on your account")+'</p><div class="pl-sum"><span class="pl-pill"></span><b class="pl-num"></b></div></div></div>'+
   '<div class="pl-stage" role="region" aria-roledescription="carousel" aria-label="'+t("Plans")+'">'+PLANS.map(function(p,i){
    return '<article class="pl-card" data-i="'+i+'" data-id="'+p.id+'" data-tint="'+p.tint+'" data-lv="'+(p.n/7).toFixed(4)+'" aria-roledescription="slide" aria-label="'+t(p.name)+' · '+(i+1)+' '+t("of")+' '+PLANS.length+'">'+
     '<div class="pl-fb" aria-hidden="true"></div><canvas class="pl-liq" aria-hidden="true"></canvas>'+
     '<div class="pl-in">'+
      '<div class="pl-hd"><span class="pl-ic"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true">'+p.ic+'</svg></span>'+
       '<h2 class="pl-nm">'+t(p.name)+'</h2><button type="button" class="pl-cta"><span></span>'+AR+'</button></div>'+
      '<p class="pl-pr"></p><p class="pl-of">'+t(p.of)+'</p><p class="pl-st"><i></i><span></span></p>'+
      '<div class="pl-ft"><p class="pl-big"><b>'+p.n+'/7</b><small>'+t("Apps").toLowerCase()+'</small></p>'+
       '<div class="pl-ch">'+p.ch.map(function(c){return '<span>'+t(c)+'</span>'}).join("")+'</div></div>'+
     '</div></article>'}).join("")+'</div>'+
   '<div class="pl-nav"><button type="button" class="pl-ar" data-d="-1" aria-label="'+t("Previous plan")+'"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg></button>'+
    '<div class="pl-dots">'+PLANS.map(function(p,i){return '<button type="button" data-i="'+i+'" aria-label="'+t(p.name)+'"></button>'}).join("")+'</div>'+
    '<button type="button" class="pl-ar" data-d="1" aria-label="'+t("Next plan")+'"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg></button></div>'+
   '<p class="pl-cap" aria-live="polite"></p>'+
  '</section>'+
  '<div class="pl-info">'+
   sec("01","How it works","Four steps, no subscription.",'<ol class="pl-steps">'+[
     ["Create your account","It’s free. With it, the BDGA Sampler opens."],
     ["Pay one month","On Wompi: card, Nequi, PSE or Bancolombia. We never see your card details."],
     ["All seven apps open","As soon as Wompi confirms the payment, your account is active for one month."],
     ["Nothing renews","When the month ends the apps lock until you pay another. Paying early adds the month on top of the days you have left."]
    ].map(function(x,i){return '<li><span class="pl-sn">0'+(i+1)+'</span><b>'+t(x[0])+'</b><p>'+t(x[1])+'</p></li>'}).join("")+'</ol>')+
   sec("02","Compare the plans","What each one opens and how you get it.",'<div class="pl-tw"><table class="pl-tb"><thead><tr><th scope="col"><span class="pl-vh">'+t("Plan")+'</span></th>'+PLANS.map(function(p){return '<th scope="col" data-id="'+p.id+'"><i></i>'+t(p.name)+'</th>'}).join("")+'</tr></thead><tbody>'+
     row("Price",['$0','<span class="pl-tpr"></span>','$0'])+
     row("Duration",[t("Always"),t("One month per payment"),t("While you’re on the team")])+
     row("BDGA Sampler",[OK,OK,OK])+
     row("The other six apps",[NO,OK,OK])+
     row("Auto-renewal",[NO,t("Never"),NO])+
     row("Sell in the shop and post events",[NO,NO,OK])+
     row("How you get it",[t("Create your account"),t("Pay on Wompi"),t("By invitation")])+
    '</tbody></table></div>')+
   sec("03","Your access","Each app and whether it’s open for you.",'<nav class="pl-apps" aria-label="'+t("Apps")+'">'+tools.map(function(c,i){
     return '<button type="button" data-id="'+c.id+'"><span class="pl-th"><img alt="" loading="lazy" decoding="async" src="'+c.cover.replace("img/","img/thumb/")+'"></span><b>0'+(i+1)+' · '+nm(c)+'</b><small><i></i><span></span></small></button>'}).join("")+'</nav>')+
   sec("04","Good to know","Six answers before you pay.",'<ol class="pl-fq">'+
    [["What’s included",t("Seven apps:")+' '+tools.map(nm).join(", ")+'. '+t("The Sampler is free with any account; the other six open with the membership.")],
     ["How you pay",t("On Wompi, never on this site: card, Nequi, PSE or Bancolombia. We never see your card details.")],
     ["No auto-renewal",t("Each payment opens one month. Nothing is charged again: when it ends, the apps lock until you pay another month.")],
     ["Paying early",t("If you pay before it ends, the new month is added on top of the days you have left.")],
     ["The shop is separate",t("The membership covers the apps. Records, films and clothing in the shop are paid on their own.")],
     ["Help with a payment",t("Invoices or a problem with a charge:")+' <a href="mailto:accounts@bodegacollective.net">accounts@bodegacollective.net</a>']
    ].map(function(x){return '<li><b>'+t(x[0])+'</b><p>'+x[1]+'</p></li>'}).join("")+'</ol>')+
  '</div></div>';
  M.querySelectorAll(".pl-cta").forEach(function(b){b.onclick=function(){plGo(b.closest(".pl-card").dataset.id)}});
  M.querySelectorAll(".pl-apps button").forEach(function(b){b.onclick=function(){bcGo("c-"+b.dataset.id)}});
  var dots=[].slice.call(M.querySelectorAll(".pl-dots button")),cap=M.querySelector(".pl-cap");
  function onChange(i){PLI=i;dots.forEach(function(d,k){d.classList.toggle("on",k===i);d.setAttribute("aria-current",k===i?"true":"false")});
    cap.textContent=t(PLANS[i].name)+" · "+(i+1)+" "+t("of")+" "+PLANS.length;
    M.querySelectorAll(".pl-ar").forEach(function(a){a.disabled=(+a.dataset.d<0&&i===0)||(+a.dataset.d>0&&i===PLANS.length-1)})}
  mbSync();
  PL=window.BDGAPlans?BDGAPlans.mount(M.querySelector(".pl-stage"),{start:PLI,onChange:onChange}):null;
  if(!PL){M.querySelector(".pl-stage").classList.add("pl-flat");onChange(PLI)}
  dots.forEach(function(d){d.onclick=function(){if(PL)PL.go(+d.dataset.i)}});
  M.querySelectorAll(".pl-ar").forEach(function(a){a.onclick=function(){if(PL)PL.go(PL.index()+ +a.dataset.d)}});
}
/* Lo que cambia con la sesión (precio, botones, estados y apps abiertas) se actualiza en su sitio. */
function mbSync(){
  var M=$("membership");if(!M||!M.querySelector(".pl"))return;
  var S=mbState(),all=S.active||S.admin,open=all?7:S.signed?1:0,price=mbCop(S.price);
  M.querySelector(".pl-num").textContent=open+"/7";
  M.querySelector(".pl-pill").textContent=!S.signed?t("Not signed in"):S.active?t("Member until")+" "+mbDate(S.end):S.admin?t("Team · every app"):t("Free account");
  var st=function(on,txt){return '<i'+(on?' class="on"':'')+'></i><span>'+esc(txt)+'</span>'};
  M.querySelectorAll(".pl-card").forEach(function(c){
    var id=c.dataset.id,cta,s;
    if(id==="free"){c.querySelector(".pl-pr").textContent="$0";cta=S.signed?t("Open the Sampler"):t("Create account");
      s=!S.signed?st(0,t("Not signed in")):all?st(1,t("Included in your plan")):st(1,t("Your current plan"))}
    else if(id==="member"){c.querySelector(".pl-pr").textContent=price;cta=S.active?t("Add a month"):S.admin?t("Open the apps"):t("Become a member");
      s=(S.active?st(1,t("Active until")+" "+mbDate(S.end)):S.admin?st(1,t("Included for the team")):S.signed?st(0,t("Not active")):st(0,t("Create your account first")));
      if(S.test)s=s.replace("</span>"," · "+esc(t("Test mode"))+"</span>")}
    else{c.querySelector(".pl-pr").textContent="$0";cta=S.admin?t("Open the apps"):t("Write to us");s=S.admin?st(1,t("Your current plan")):st(0,t("By invitation"))}
    c.querySelector(".pl-cta span").textContent=cta;c.querySelector(".pl-st").innerHTML=s;
    c.classList.toggle("mine",id==="team"?S.admin:id==="member"?S.active:S.signed&&!all);
  });
  var tp=M.querySelector(".pl-tpr");if(tp)tp.textContent=price+" COP";
  M.querySelectorAll(".pl-apps button").forEach(function(b){
    var ok=all||(S.signed&&b.dataset.id==="sampler");b.classList.toggle("lk",!ok);
    b.querySelector("small").innerHTML='<i'+(ok?' class="on"':'')+'></i><span>'+esc(ok?t("Open for you"):b.dataset.id==="sampler"?t("With an account"):t("With the membership"))+'</span>'});
  if(PL)PL.levels();
}
/* Luz tenue que sigue el cursor: en los manifiestos de Collective, y detrás del contenido en el resto de la web (solo con mouse). */
(function(){if(!window.matchMedia||!matchMedia("(hover:hover) and (pointer:fine)").matches||matchMedia("(prefers-reduced-motion: reduce)").matches)return;
  var cur=null,raf=0,ev=null;
  /* en el resto de la web: una sola luz fija detrás del contenido */
  var G=document.createElement("div");G.id="bcglow";G.setAttribute("aria-hidden","true");document.body.appendChild(G);
  document.addEventListener("pointermove",function(e){ev=e;if(raf)return;raf=requestAnimationFrame(function(){raf=0;var el=ev.target&&ev.target.closest?ev.target.closest(".ab-man"):null;
    G.style.transform="translate3d("+ev.clientX+"px,"+ev.clientY+"px,0)";G.classList.toggle("on",!el&&!document.body.classList.contains("lock"));
    if(cur&&cur!==el)cur.classList.remove("bc-glow");cur=el;if(!el)return;var r=el.getBoundingClientRect();el.style.setProperty("--mx",(ev.clientX-r.left)+"px");el.style.setProperty("--my",(ev.clientY-r.top)+"px");el.classList.add("bc-glow")})},{passive:true});
  document.addEventListener("pointerleave",function(){if(cur)cur.classList.remove("bc-glow");cur=null;G.classList.remove("on")});
})();
window.addEventListener("bdgaaccess",function(){if(bcH()==="#membership")mbSync()});

/* Ayuda (preguntas y chat) dentro de Colectivo; bdga-faq.js se carga aparte */
function abHelp(hb){if(!window.BDGAHelp||hb.dataset.on)return;hb.dataset.on="1";
  BDGAHelp.mount(hb,{lang:lang,go:function(r){bcGo(r)},ctx:function(){var S=mbState();return{price:mbCop(S.price)+" COP",status:S.active&&S.end?(lang==="es"?"Tu membresía está activa hasta el ":"Your membership is active until ")+mbDate(S.end)+".":S.signed?(lang==="es"?"Ahora no tienes una membresía activa.":"You don't have an active membership right now."):(lang==="es"?"Inicia sesión para ver el estado de tu membresía.":"Sign in to see your membership status.")}}});
}
function renderAbout(){
  var A=$("about");
  try{Object.assign(Z.es,{"Upload your work":"Sube tu trabajo","Contact & help":"Contacto y ayuda","Learn how to showcase your work through Bodega":"Aprende cómo exponer tu trabajo a través de Bodega","Learn how":"Cómo hacerlo","Nº 001 — About Bodega":"Nº 001 — Sobre Bodega","Contact":"Contacto","Write to us.":"Escríbenos.","We read everything.":"Leemos todo.","General":"General","Sell with Bodega":"Vender con Bodega","Accounts & payments":"Cuentas y pagos","About Bodega":"Sobre Bodega","The workshop":"El taller","the people who sell it.":"las personas que la venden.","for those who create,":"para quienes crean,","Collective":"Colectivo","Independent music, film and fashion. Made by the people who sell it.":"Música, Film y moda independientes. Hechos por quienes los venden.","Bodega Collective is a platform that brings together the work of independent musicians, filmmakers and designers.":"Bodega Collective es una plataforma que reúne el trabajo de músicos, cineastas y diseñadores independientes.","Every record, film and piece of clothing here is made by the people who sell it.":"Cada disco, película y prenda de aquí está hecha por las personas que la venden.","Three ways in":"Tres formas de entrar","Records pressed, released and sold by the artists themselves.":"Discos prensados, lanzados y vendidos por los propios artistas.","Prints, stills and screenings from our directors and photographers.":"Copias, fotogramas y proyecciones de nuestros directores y fotógrafos.","Garments and objects, made in small runs by independent designers.":"Prendas y objetos hechos en tiradas pequeñas por diseñadores independientes.","Products":"Productos","Gallery":"Galería","Photographs":"Fotografías","From the rolls":"De los rollos","Small by design":"Pequeña por diseño","We keep the shop small.":"Mantenemos la tienda pequeña.","Curated, not crowded":"Curada, no saturada","The catalog is curated, piece by piece.":"El catálogo se cura pieza por pieza.","Artists in charge":"Artistas al mando","The people who make the work run the show.":"Quienes hacen el trabajo dirigen el show.","Questions, collaborations or want to join the collective? Write to us.":"¿Preguntas, colaboraciones o quieres unirte al colectivo? Escríbenos.","Join the collective":"Únete al colectivo","Explore collections":"Explorar colecciones","Visit the shop":"Visitar la tienda","Music":"Música","Film":"Film","Merchandise":"Merch","Scroll":"Desliza"})}catch(e){}
  var arr='<svg class="ar" width="1em" height="1em" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="square" aria-hidden="true"><path d="M7 17 17 7"/><path d="M8 7h9v9"/></svg>';
  var man=t("Bodega Collective is a platform that brings together the work of independent musicians, filmmakers and designers.")+" "+t("Every record, film and piece of clothing here is made by the people who sell it.");
  /* recta; la frase que se resalta va en cursiva (como «for a month at a time.» en la membresía) */
  var wrd=function(txt,hi){var i=hi?txt.indexOf(hi):-1,pre=i<0?txt:txt.slice(0,i),mid=i<0?"":hi,post=i<0?"":txt.slice(i+hi.length);
    var f=function(x,c){return x.split(" ").filter(Boolean).map(function(w){return '<span class="w'+c+'">'+esc(w)+'</span>'})};
    return f(pre,"").concat(f(mid," i"),f(post,"")).join(" ")};
  var words=wrd(man,t("the people who sell it."));
  var words2=wrd(t("The shop is only the doorway. Behind it, Bodega is a workshop where we forge tools for those who create, in our own streets and in every corner of the world."),t("for those who create,"));
  A.innerHTML=
  '<div class="ab-man" id="abman"><span class="ab-wm" aria-hidden="true">001</span><div class="ab-mk"><span>Nº 001</span><span>'+t("About Bodega")+'</span></div><p translate="no">'+words+'</p></div>'+
  '<div class="ab-rows"><div class="ab-lab abr">'+t("Three ways in")+'</div>'+
    [["Music","music","Records pressed, released and sold by the artists themselves."],["Film","film","Prints, stills and screenings from our directors and photographers."],["Merchandise","merch","Garments and objects, made in small runs by independent designers."]].map(function(r,i){return '<button class="ab-row abr" data-go="'+r[1]+'"><i>0'+(i+1)+'</i><span class="ab-rt">'+t(r[0])+'</span><span class="ab-rd">'+t(r[2])+'</span><b>'+arr+'</b></button>'}).join("")+'</div>'+
  '<div class="ab-man ab-man2" id="abman2"><span class="ab-wm" aria-hidden="true">002</span><div class="ab-mk"><span>Nº 002</span><span>'+t("The workshop")+'</span></div><p translate="no">'+words2+'</p></div>'+
  '<div class="ab-man ab-con"><span class="bcsheen" aria-hidden="true"></span><span class="ab-wm" aria-hidden="true">003</span><div class="ab-mk"><span>Nº 003</span><span>'+t("Contact & help")+'</span></div><div class="ab-cb"><p class="ab-ch abr">'+t("Write to us.")+' <em>'+t("We read everything.")+'</em></p><div class="ab-cl">'+
    [["General","hola@bodegacollective.net",""],["Sell with Bodega","hola@bodegacollective.net","?subject="+encodeURIComponent(t("Sell with Bodega"))],["Accounts & payments","accounts@bodegacollective.net",""]].map(function(r){return '<a class="ab-cr abr" href="mailto:'+r[1]+r[2]+'"><span class="mbk">'+t(r[0])+'</span><i></i><b>'+r[1]+'</b>'+arr+'</a>'}).join("")+'</div></div><div class="ab-help"></div></div>';
  A.querySelector(".ab-rows").onclick=function(e){var b=e.target.closest(".ab-row");if(!b)return;var g=b.dataset.go;if(g==="music")goCat("Music");else if(g==="film")goCat("Film");else goCat("Merchandise")};
  var hb=A.querySelector(".ab-help");if(hb&&lz("BDGAHelp",function(){if(hb.isConnected)abHelp(hb)}))abHelp(hb);
  // reveal + counters
  if(abObs)abObs.disconnect();
  var red=window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  abObs=new IntersectionObserver(function(es){es.forEach(function(en){if(!en.isIntersecting)return;var el=en.target;abObs.unobserve(el);el.classList.add("on");var n=el.querySelector&&el.querySelector("b[data-n]");if(n){var to=+n.dataset.n,t0=null;function st(ts){if(t0===null)t0=ts;var k=Math.min(1,(ts-t0)/1400),e2=1-Math.pow(1-k,3);n.textContent=Math.round(to*e2);if(k<1)requestAnimationFrame(st)}if(red)n.textContent=to;else requestAnimationFrame(st)}})},{threshold:.15});
  A.querySelectorAll(".abr").forEach(function(el,i){if(red){el.classList.add("on");var n=el.querySelector("b[data-n]");if(n)n.textContent=n.dataset.n;return}abObs.observe(el)});
  abScroll();
}
function abScroll(){
  var A=$("about");if(!A||A.hidden)return;
  var vh=window.innerHeight,big=$("abbig"),m=$("abman");
  if(big){var y=Math.min(window.scrollY,vh*1.2);big.style.transform="translate3d(0,"+(y*.28)+"px,0)";big.style.opacity=Math.max(0,1-y/(vh*1.1))}
  A.querySelectorAll(".ab-man").forEach(function(m){var r=m.getBoundingClientRect(),p=(vh*.78-r.top)/(r.height*.85),ws=m.querySelectorAll(".w"),k=Math.round(Math.max(0,Math.min(1,p))*ws.length);for(var i=0;i<ws.length;i++)ws[i].classList.toggle("lit",i<k)})
}
window.addEventListener("scroll",function(){if(!abOn&&!$("about").hidden)abOn=true;abScroll()},{passive:true});window.addEventListener("resize",abScroll);
function fcounts(){document.querySelectorAll("[data-cnt]").forEach(function(e){var c=e.dataset.cnt,n=P.filter(function(p){return p.cat===c}).length;e.textContent=P.length?"("+n+")":""})}
function refresh(){render();route(true);fcounts();ftFill()}
window.addEventListener("bcroute",function(){route()});
window.addEventListener("load",function(){sellersLoad().then(function(L){if(L&&L.length&&/^#p-/.test(bcH()))renderDetail(bcH().slice(3))})});
function gi(n){var c=(24-(n-1)*2)/n,r="";for(var y=0;y<n;y++)for(var x=0;x<n;x++)r+='<rect x="'+(x*(c+2))+'" y="'+(y*(c+2))+'" width="'+c+'" height="'+c+'"/>';return '<svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">'+r+'</svg>'}
var lb=$("laybtn"),lm=$("cols");
var mq=window.matchMedia("(max-width:700px)");function colOpts(){return mq.matches?[1,2]:[2,3,4]}
function defCols(){return mq.matches?2:3}/* 3 columnas en escritorio, 2 en celular */
var ncols=defCols();lb.innerHTML=gi(ncols);grid.style.setProperty("--cols",ncols);function buildMenu(){lm.innerHTML=colOpts().map(function(n){return '<button data-c="'+n+'" aria-pressed="'+(n===ncols)+'" aria-label="'+n+' '+t("columns")+'">'+gi(n)+'<span>'+n+'</span></button>'}).join("")}
function menu(o){lm.hidden=!o;lb.setAttribute("aria-expanded",o)}
lb.onclick=function(e){e.stopPropagation();menu(lm.hidden)};
document.addEventListener("click",function(e){if(!lm.contains(e.target))menu(false)});
document.addEventListener("keydown",function(e){if(e.key==="Escape")menu(false)});
group("cols",function(b){ncols=+b.dataset.c;grid.style.setProperty("--cols",b.dataset.c);lb.innerHTML=gi(ncols);menu(false)});
function mqChange(){ncols=defCols();grid.style.setProperty("--cols",ncols);lb.innerHTML=gi(ncols);buildMenu()}
if(mq.addEventListener)mq.addEventListener("change",mqChange);else if(mq.addListener)mq.addListener(mqChange);
group("filters",function(b){f=b.dataset.f;if(bcH())bcGo("");render();tr()});
$("cback").onclick=function(){bcGo("")};
$("ibak").onclick=function(){bcGo("")};
$("kback").onclick=function(){bcGo("cart")};
$("cart").onclick=function(){bcGo("cart")};
$("q").oninput=function(){qs=norm(this.value.trim());if(bcH())bcGo("");render();tr()};
(function(){var h=document.documentElement,b=$("theme");function sync(){b.setAttribute("aria-pressed",h.getAttribute("data-theme")==="dark")}sync();
  b.onclick=function(){var d=h.getAttribute("data-theme")==="dark";h.classList.add("tt");if(d)h.removeAttribute("data-theme");else h.setAttribute("data-theme","dark");try{localStorage.setItem("bc-theme",d?"light":"dark")}catch(e){}sync();setTimeout(function(){h.classList.remove("tt")},450)}})();
$("acct").onclick=function(){bcGo("account")};

$("flogo").onclick=function(){window.showIntro&&window.showIntro()};
function goCat(c){qs="";$("q").value="";f=c;document.querySelectorAll("#filters button").forEach(function(b){b.setAttribute("aria-pressed",b.dataset.f===c)});if(bcH())bcGo("");refresh();window.scrollTo(0,0)}
document.querySelector(".ft-nav").onclick=function(e){var b=e.target.closest("button");if(!b)return;if(b.dataset.acc){var o=b.getAttribute("aria-expanded")!=="true";b.setAttribute("aria-expanded",o);$(b.dataset.acc).hidden=!o;return}var g=b.dataset.go;
  if(g==="shop")$("shopnow").click();
  else if(g==="music")goCat("Music");else if(g==="film")goCat("Film");else if(g==="merch")goCat("Merchandise");
  else bcGo(g)};

(function(){var mqS=window.matchMedia("(max-width:700px)");function place(){var h=document.querySelector(".hsearch"),sub=$("sub"),row=document.querySelector(".srow");if(!h||!sub||!row)return;
  if(mqS.matches){if(h.parentNode!==sub)sub.insertBefore(h,$("cart"))}else if(h.parentNode!==row)row.appendChild(h)}
place();(mqS.addEventListener?mqS.addEventListener("change",place):mqS.addListener(place))})();
$("ftop").onclick=function(){window.scrollTo({top:0,behavior:"smooth"})};
/* Pie: hora de Bogotá, próximo evento y acceso a la membresía */
$("ftjoin").onclick=function(){bcGo("membership")};
(function(){var c=$("ftclock");function tick(){try{c.textContent=new Date().toLocaleTimeString("en-GB",{timeZone:"America/Bogota",hour:"2-digit",minute:"2-digit"})}catch(e){}}tick();setInterval(tick,15000)})();
function ftFill(){var b=$("ftev");if(!b)return;var n=EVENTS.filter(function(e){return !e.past})[0];
  b.innerHTML=n?'<b>'+esc(n.title)+'</b><small>'+esc(evDate(n))+(n.venue?' · '+esc(n.venue):'')+'</small>':'<b>'+esc(t("Events"))+'</b><small>'+esc(t("See the agenda"))+'</small>';
  b.onclick=function(){bcGo(n?"e-"+n.id:"events")}}
$("aboutlink").onclick=function(){bcGo("about")};
var ARR_UR='<b><svg class="ar" width="1em" height="1em" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="square" aria-hidden="true"><path d="M7 17 17 7"/><path d="M8 7h9v9"/></svg></b>';
$("colllink").onclick=function(){bcGo("collections")};
$("intlink").onclick=function(){bcGo("interactive")};
$("evlink").onclick=function(){bcGo("events")};
$("mblink").onclick=function(){bcGo("membership")};
$("hlogo").onclick=function(){if(bcH()==="#home")window.scrollTo({top:0,behavior:"smooth"});else bcGo("home")};
$("shopnow").onclick=function(){qs="";$("q").value="";f="all";document.querySelectorAll("#filters button").forEach(function(b){b.setAttribute("aria-pressed",b.dataset.f==="all")});bcGo("");refresh();window.scrollTo(0,0)};
document.querySelectorAll(".logo").forEach(function(i){i.src=LOGO});
document.documentElement.lang=lang;
document.querySelectorAll("#lang button").forEach(function(b){b.setAttribute("aria-pressed",b.dataset.l===lang)});
group("lang",function(b){setLang(b.dataset.l)});
buildMenu();badge();
(function(){
  var I=$("intro"),pc=$("ipc"),done=true,raf=0,tms=[],red=window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  function clr(){cancelAnimationFrame(raf);tms.forEach(clearTimeout);tms=[]}
  function enter(){if(done)return;done=true;clr();window.dispatchEvent(new Event("bcenter"));I.classList.add("out");document.body.classList.remove("lock");if(bcH()!=="#home")bcGo("home");else window.scrollTo(0,0);tms.push(setTimeout(function(){I.style.display="none"},700))}
  function reveal(){pc.textContent="100%";I.style.setProperty("--p","100%");tms.push(setTimeout(function(){I.classList.add("on");window.dispatchEvent(new Event("bcreveal"))},350))}
  function play(){
    document.documentElement.classList.remove("nointro");clr();done=false;window.dispatchEvent(new Event("bcreset"));pc.textContent="0%";I.style.setProperty("--p","0%");I.style.display="";I.classList.remove("on","out");document.body.classList.add("lock");window.scrollTo(0,0);
    if(red){reveal();return}
    var T=2600,t0=null;
    function f(ts){if(t0===null)t0=ts;var x=Math.min(1,(ts-t0)/T),e=x<.5?2*x*x:1-Math.pow(-2*x+2,2)/2;pc.textContent=Math.floor(e*100)+"%";I.style.setProperty("--p",(e*100)+"%");if(x<1)raf=requestAnimationFrame(f);else reveal()}
    raf=requestAnimationFrame(f);
  }
  $("ienter").onclick=enter;
  window.showIntro=play;window.introEnter=enter;
  if(bcH()!=="#home"){I.style.display="none";return}
  play();
})();
refresh();
setTimeout(function(){if(!loaded){loaded=true;refresh()}},10000);
(async function(){
  try{
    user=await claude.use("user");assets=await claude.use("assets");db=await claude.use("db");
    me=user?await user.me():null;uid=me&&me.id||null;
    var ac=user&&user.access?await user.access():null;
    if(ac){canEdit=!!ac.is_admin;isMaster=!!ac.is_master;staffReady=!!ac.ready}else{canEdit=user?await user.isOwner():false;isMaster=canEdit;staffReady=canEdit}
  }catch(e){}
  
  if(!db){
    P=[];    loaded=true;evLoaded=true;refresh();return}
  syncP=function(){db.collection("products").get().then(function(sn){applyP(sn.docs)}).catch(function(){})};
  (function subP(){db.collection("products").onSnapshot(function(sn){applyP(sn.docs)},function(e){loaded=true;refresh();if(!e||e.code!=="revoked")setTimeout(subP,4000)})})();
  db.collection("sales").onSnapshot(function(sn){salesDocs=sn.docs;salesOk=true;recalcSold()},function(){salesOk=false});
  db.collection("events").onSnapshot(function(sn){var m=sn.docs.map(function(d){return evNorm(d.id,d.data()||{})}),t0=new Date();t0.setHours(0,0,0,0);var k=function(e){return new Date(e.date[0],e.date[1]-1,e.date[2]).getTime()},up=m.filter(function(e){return k(e)>=t0.getTime()}).sort(function(a,b){return k(a)-k(b)}),ps=m.filter(function(e){return k(e)<t0.getTime()}).sort(function(a,b){return k(b)-k(a)});ps.forEach(function(e){e.past=true});EVENTS=up.concat(ps);if(m.length&&m.every(function(e){return typeof e.raw.order==="number"}))EVENTS=m.slice().sort(function(a,b){return b.raw.order-a.raw.order});evLoaded=true;refresh();renderXAdm()},function(){evLoaded=true;refresh()});
  db.collection("orderstatus").onSnapshot(function(sn){var m={};sn.docs.forEach(function(d){m[d.id]=(d.data()||{}).status});ost=m;recalcSold();if(uid)renderMine()},function(){});
  var offMine=null;
  function subMine(){if(offMine){offMine();offMine=null}myOrders=[];if(uid)offMine=db.doc("orders/"+uid).onSnapshot(function(sn){var l=(sn.exists&&(sn.data()||{}).list)||{};myOrders=Object.keys(l).map(function(k){return Object.assign({id:k},l[k])}).sort(function(a,b){return b.createdAt-a.createdAt});renderMine()},function(){})}
  subMine();
  if(canEdit)loadStaffOrders();
  setInterval(function(){if(canEdit&&!document.hidden&&!$("inventory").hidden)loadStaffOrders()},20000);
  /* Si cambia la cuenta (inicia o cierra sesión, se renueva la sesión, un admin conecta su
     Wompi o la cuenta maestra le cambia el rol), la tienda vuelve a saber quién es y qué
     puede hacer, sin recargar la página: inventario, eventos, pedidos y botones. */
  window.addEventListener("bdgaaccess",async function(){
    var st=window.BDGA&&BDGA.access?BDGA.access():null,x=st&&st.a,u0=uid,before=[uid,canEdit,isMaster,staffReady].join("|");
    try{me=st&&st.signed&&user?await user.me():null}catch(e){me=null}
    uid=me&&me.id||null;
    if(!uid){canEdit=isMaster=staffReady=false}else if(x){canEdit=!!x.is_admin;isMaster=!!x.is_master;staffReady=!!x.ready}
    if(before===[uid,canEdit,isMaster,staffReady].join("|"))return;
    if(u0!==uid)subMine();
    orders=[];if(canEdit)loadStaffOrders();
    refresh();
  });
})();

/* Descargas que piden las apps (BDGA Studio) desde su iframe */
window.addEventListener("message",async function(ev){var d=ev.data;if(!d||d.bdgaDl!==1||typeof d.filename!=="string"||typeof d.url!=="string"||!d.url)return;var name=d.filename.replace(/[^\w.\-]+/g,"_").slice(0,80)||"bdga-shot.jpg";function ok(){try{ev.source&&ev.source.postMessage({bdgaDlOk:1},"*")}catch(x){}}function toBlob(u){try{var p=u.split(","),m=(p[0].match(/:(.*?);/)||[])[1]||"image/jpeg",b=atob(p[1]),n=b.length,a=new Uint8Array(n);for(var i=0;i<n;i++)a[i]=b.charCodeAt(i);return new Blob([a],{type:m})}catch(x){return null}}try{var dl=window.claude&&window.claude.use?await window.claude.use("downloads"):null;if(dl){var bl=toBlob(d.url);if(bl){await dl.save({filename:name,data:bl});ok();return}}}catch(e){if(!(e&&e.code==="unavailable")){ok();return}}try{var a=document.createElement("a");a.href=d.url;a.download=name;document.body.appendChild(a);a.click();setTimeout(function(){a.remove()},900);ok()}catch(e){}});
