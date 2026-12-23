# Bodega Collective

La web de **Bodega Collective** (tienda, galería, eventos y colectivo) y su sistema de cuentas y membresías. Es la puerta de entrada a todas las apps: cada una se abre desde **Interactive**.

Todo es HTML, CSS y JS sin framework (el build copia, versiona y achica con esbuild los archivos publicados; si esbuild no está, los publica tal cual). **El código de las apps no está aquí**: cada app tiene su propio repo privado y se publica en un almacenamiento privado de Supabase, que solo la entrega a quien tiene permiso.

- Sitio: `https://bodegacollective.net` (dominio comprado en Cloudflare; Cloudflare Pages, proyecto `bodega-collective`, publica `main`; cada pull request tiene su link de vista previa).
  Cloudflare corre `sh build.sh`, que arma `dist/` solo con lo público (sin README, CLAUDE.md, docs ni migraciones);
  cabeceras en `_headers`. Los links viejos (GitHub Pages y Netlify) mandan al sitio nuevo.
- En local: `python3 tools/servir.py` y abrir `http://localhost:8000` (sirve las direcciones limpias igual que Cloudflare).

## Apps

| # | App | Repo (privado) | Ruta en la web | Acceso |
|---|---|---|---|---|
| 01 | BDGA Sampler | `bodegacollective/bdga-sampler` | `/interactive/sampler` | Cuenta gratis |
| 02 | Tee Studio | `bodegacollective/bdga-tee-studio` | `/interactive/tee` | Membresía |
| 03 | BDGA Studio | `bodegacollective/bdga-studio` | `/interactive/studio` | Membresía |
| 04 | BDGA Master Bus | `bodegacollective/bdga-master-bus` | `/interactive/master` | Membresía |
| 05 | BDGA Drawbook | `bodegacollective/bdga-drawbook` | `/interactive/drawbook` | Membresía |
| 06 | BDGA Blackbook | `bodegacollective/bdga-blackbook` | `/interactive/blackbook` | Membresía |
| 07 | Beat Vault | `bodegacollective/bdga-beat-vault` | `/interactive/beatvault` | Membresía |

Cada repo de app tiene `app.html`, sus archivos públicos en `assets/` (modelos 3D, imágenes) y `deploy.sh`, que la publica con respaldo de la versión anterior. Un cambio en una app no toca las demás ni esta web.

## Cómo encaja todo

```
Esta web (repo público, Cloudflare Pages)
  └─ Interactive → la app pide su código a Supabase con la sesión de la persona
        Supabase (proyecto yvhwadoirepjjolabmfb)
          apps/<app>.html          privado: solo con permiso (regla can_open_app)
          apps-backup/<app>/…      privado: versiones anteriores
          assets/<app>/…           público: modelos e imágenes de cada app
```

La web abre cada app en un iframe con `<base href=".../object/public/assets/<app>/">`, así que las rutas relativas de la app (`models/…`, `p/…`) resuelven contra sus archivos públicos. También guarda una copia de cada app en el navegador (IndexedDB) y antes de usarla pregunta a Supabase la versión y el permiso.

## Membresía

| Quién | Qué puede abrir |
|---|---|
| Sin cuenta | Nada: ve la web y la vitrina de apps. |
| Cuenta gratis | BDGA Sampler. |
| Membresía Bodega (30.000 COP / mes) | Todas las apps. |
| Admin | Todas las apps gratis; sube productos y eventos y edita solo lo suyo. |
| Cuenta maestra (una sola) | Todo: equipo de admins, cuentas, membresías, pagos y comisiones. |

- **Cuentas:** correo y contraseña (Supabase Auth). El botón de cuenta del encabezado abre el panel: entrar, crear cuenta, recuperar contraseña y ver la membresía.
- **Pago:** la membresía se paga con Wompi y se activa sola por un mes (ver *Pagos*).
- **Activación manual:** solo la cuenta maestra, en *Tu cuenta → Cuentas y membresías*: ve todas las cuentas
  con su estado, busca por correo y suma un mes o quita la membresía.
- **Hacer admin a alguien:** la persona crea su cuenta gratis; la cuenta maestra abre *Tu cuenta → Equipo*,
  escribe su correo, el nombre que se verá en sus productos y el % de comisión. Ahí mismo se pausa o se quita.

## Tienda

- **Dónde vive:** productos, eventos y pedidos en la tabla `shop_docs` de Supabase (migración `0004_tienda.sql`);
  fotos en el bucket público `shop`. `js/bdga-shop.js` conecta la tienda de `index.html` con Supabase
  (antes usaba la base de datos del artifact de Claude).
- **Quién la maneja:** el equipo (tabla `admins`, migración `0007_equipo.sql`). En la web: botón de cuenta →
  *Administrar la tienda*. Todos ven todo el inventario, pero cada admin edita y borra solo lo que subió
  (la base pone el dueño, campo `owner`); la cuenta maestra edita todo y es la única que cambia el orden.
- **Pedidos:** el cliente necesita una cuenta. Cada cliente ve solo sus pedidos; cada admin ve y cambia de
  estado solo los pedidos de sus productos (`staff_orders`); la cuenta maestra ve todos.
  Se paga en línea con Wompi o se acuerda con el cliente.
- **Fotos:** se achican en el navegador antes de subir (máx. 1600 px, WebP).

## Archivos

```
index.html                 La web: solo el esqueleto de las páginas (el código está en css/ y js/)
404.html                   Página de error
css/base.css               Estilo base de toda la web
css/eclipse.css            Estilo Eclipse (capa encima de base.css); al final, la «Tipografía única»
fonts/                     Geist, Geist Mono, Cormorant y Cormorant Italic (OFL)
img/                       Fotos de los rollos (r1-…, r2-…, r3-…), flyer, portadas de las apps (tool-*.jpg),
                           logos, loader e intro; img/hm/ (tiras de la homepage) e img/thumb/ (portadas chicas)
js/bdga-app.js             La web: rutas, tienda, carrito, galería, eventos, colectivo, idioma y tema.
                           Carga bajo demanda (función lz) ring, agenda, plans y faq: solo cuando
                           la página los necesita, y los demás en segundo plano después
js/bdga-intro.js           La intro (billetera de entrada)
js/bdga-home.js            Homepage (/): tienda, manifiesto, galería y colectivo
js/bdga-mercury.js         Portada de la homepage: cromo líquido (WebGL propio)
js/bdga-fx.js              Efectos de cromo líquido del resto de la web (cursor, títulos, pie, galería, llave)
js/bdga-ring.js            Interactive: la pantalla de apps
js/bdga-agenda.js          Eventos: la agenda de vidrio
js/bdga-faq.js             Ayuda y preguntas frecuentes
js/bdga-plans.js           Membresía: las tarjetas de los planes
js/bdga-config.js          URL de Supabase y llave pública (publishable): pública por diseño
js/bdga-membership.js      Panel de cuenta, membresías, pagos, pantallas de acceso y carga de apps
js/bdga-shop.js            Conecta la tienda con Supabase
js/supabase-2.119.2.js     Cliente oficial de Supabase (MIT)
supabase/migrations/       Base de datos: membresías, respaldos, archivos públicos, tienda y pagos
supabase/functions/        wompi-webhook (avisos de pago de Wompi)
build.sh, _headers         Arman y configuran lo que publica Cloudflare Pages (cabeceras de seguridad en _headers)
functions/_middleware.js   Cloudflare Pages Function: título, descripción e imagen de cada página para
                           la vista previa al compartir (eventos y productos desde Supabase)
_routes.json               En qué direcciones corre esa función (solo páginas, no archivos)
tools/revisar.py           Revisión de código muerto, CSS e imágenes sin uso (solo lee)
tools/limpiar_css.py       Borra del CSS las reglas que nunca pueden aplicarse (`--aplicar`; sin eso solo cuenta)
tools/servir.py            Servidor local con las direcciones de _redirects (`servir.py 8000 dist` sirve lo publicado)
tools/probar.js            Prueba de toda la web: 18 páginas × celular/escritorio × claro/oscuro; anota errores y
                           compara capturas (`node tools/probar.js base <url>`, cambiar, `… comparar <url>`)
docs/                      Mapa de la web y copia del estilo anterior (estilos-v1/)
```

## Límites que conviene saber

- Quien tiene permiso descarga el código de la app para usarla; una persona con conocimientos puede guardarlo. Lo valioso debe depender de la cuenta (guardar en la nube, exportes, actualizaciones).
- Lo que fue público antes (versiones viejas de este repo) puede haber sido copiado.
- Correos: salen por el SMTP de Resend desde `accounts@bodegacollective.net`, con un límite de 60 por hora.

## Pendiente

- Poner las llaves de Wompi en la web y hacer un pago de prueba.
- Textos legales (términos, privacidad, envíos, contacto): siguen en borrador.
- Beat Vault: conectar su biblioteca a Supabase (ver repo `bdga-beat-vault`).
- Peso de `img/` (~35 MB): los JPG ya están en calidad ~80 y progresivos; achicarlos más se notaría
  (el grano de la película pesa). Lo que queda es servir versiones más chicas en la cuadrícula de la galería.

## Créditos

- Props 3D del Studio: [Poly Haven](https://polyhaven.com) (CC0).
- Prendas 3D de Tee Studio: modelos de Sketchfab con licencia CC BY 4.0; créditos dentro de la app.

## Pagos (Wompi)
- Tienda y membresía se cobran con Wompi (tarjeta, Nequi, PSE…). Migración `supabase/migrations/0005_wompi.sql`
  y función `supabase/functions/wompi-webhook` (publicada sin verificación de JWT).
- Las llaves, el precio de la membresía y el envío se ponen en la web: cuenta → **Pagos (Wompi)** (solo la cuenta maestra).
  Los secretos quedan en la tabla privada `pay_settings` y no se pueden volver a leer.
- En Wompi → Desarrolladores, la **URL de eventos** es `https://yvhwadoirepjjolabmfb.supabase.co/functions/v1/wompi-webhook`.
- Pago aprobado: membresía +1 mes, o pedido en estado "paid". Rechazado: pedido "cancelled" (libera el inventario).

## Equipo, ventas y comisiones
- Migración `supabase/migrations/0007_equipo.sql` (reemplaza a los "vendedores" de `0006`). El dinero sigue
  al dueño del producto: lo que sube la cuenta maestra (y lo antiguo, sin dueño) entra al Wompi de Bodega;
  lo que sube un admin, a **su propio Wompi**. Las membresías siempre entran a Bodega.
- Cada admin conecta su Wompi en cuenta → **Mi Wompi y datos** (3 llaves + la URL de eventos de arriba).
  Sin Wompi no puede subir productos: la web lo lleva sola a esa sección (error `wompi_required`).
- Un carrito con productos de varios vendedores se parte en un pedido por vendedor (envío por pedido) y se
  pagan uno tras otro.
- La comisión (el % que la cuenta maestra pone a cada admin) se calcula sobre el subtotal, sin envío, al
  aprobarse el pago. Cuenta maestra → **Comisiones**: cuánto facturarle a cada admin y se marca
  pendiente → facturada → pagada. Cada admin ve lo suyo en **Mis ventas**.
