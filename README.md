# Bodega Collective

La web de **Bodega Collective** (tienda, galería, eventos y colectivo) y su sistema de cuentas y membresías. Es la puerta de entrada a todas las apps: cada una se abre desde **Interactive**.

Todo es HTML, CSS y JS sin build. **El código de las apps no está aquí**: cada app tiene su propio repo privado y se publica en un almacenamiento privado de Supabase, que solo la entrega a quien tiene permiso.

- Sitio: `https://bodegacollective.net` (dominio comprado en Cloudflare; Cloudflare Pages, proyecto `bodega-collective`, publica `main`; cada pull request tiene su link de vista previa).
  Cloudflare corre `sh build.sh`, que arma `dist/` solo con lo público (sin README, CLAUDE.md, docs ni migraciones);
  cabeceras en `_headers`. Los links viejos (GitHub Pages y Netlify) mandan al sitio nuevo.
- En local: `python3 -m http.server 8000` y abrir `http://localhost:8000`.

## Apps

| # | App | Repo (privado) | Ruta en la web | Acceso |
|---|---|---|---|---|
| 01 | BDGA Sampler | `bodegacollective/bdga-sampler` | `#c-sampler` | Cuenta gratis |
| 02 | Tee Studio | `bodegacollective/bdga-tee-studio` | `#c-tee` | Membresía |
| 03 | BDGA Studio | `bodegacollective/bdga-studio` | `#c-studio` | Membresía |
| 04 | BDGA Master Bus | `bodegacollective/bdga-master-bus` | `#c-master` | Membresía |
| 05 | BDGA Drawbook | `bodegacollective/bdga-drawbook` | `#c-drawbook` | Membresía |
| 06 | BDGA Blackbook | `bodegacollective/bdga-blackbook` | `#c-blackbook` | Membresía |
| 07 | Beat Vault | `bodegacollective/bdga-beat-vault` | `#c-beatvault` | Membresía |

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
| Admin | Todas las apps y el panel de membresías. |

- **Cuentas:** correo y contraseña (Supabase Auth). El botón de cuenta del encabezado abre el panel: entrar, crear cuenta, recuperar contraseña y ver la membresía.
- **Pago:** la membresía se paga con Wompi y se activa sola por un mes (ver *Pagos*).
- **Activación manual:** un admin abre *Tu cuenta → Membresías*, busca por correo y suma un mes o quita la membresía.
- **Hacer admin a alguien** (Supabase → SQL Editor):

  ```sql
  insert into public.admins (user_id)
  select id from auth.users where email = 'correo@ejemplo.com';
  ```

## Tienda

- **Dónde vive:** productos, eventos y pedidos en la tabla `shop_docs` de Supabase (migración `0004_tienda.sql`);
  fotos en el bucket público `shop`. `js/bdga-shop.js` conecta la tienda de `index.html` con Supabase
  (antes usaba la base de datos del artifact de Claude).
- **Quién la maneja:** las cuentas admin (tabla `admins`). En la web: botón de cuenta → *Administrar la tienda*.
  Desde ahí se crean y editan productos y eventos (fotos incluidas), se cambia el stock y el orden,
  y se ven los pedidos y su estado.
- **Pedidos:** el cliente necesita una cuenta. Cada cliente ve solo sus pedidos; los admins ven todos.
  Se paga en línea con Wompi o se acuerda con el cliente.
- **Fotos:** se achican en el navegador antes de subir (máx. 1600 px, WebP).

## Archivos

```
index.html                 La web
404.html                   Página de error
css/eclipse.css            Estilo Eclipse (capa encima del CSS de index.html)
fonts/                     Geist, Geist Mono y Cormorant Italic (OFL)
img/                       Fotos de los rollos, flyer y portadas de las apps (tool-*.jpg)
js/bdga-config.js          URL de Supabase y llave pública (publishable): pública por diseño
js/bdga-membership.js      Panel de cuenta, membresías, pagos, pantallas de acceso y carga de apps
js/bdga-shop.js            Conecta la tienda con Supabase
js/supabase-2.119.2.js     Cliente oficial de Supabase (MIT)
supabase/migrations/       Base de datos: membresías, respaldos, archivos públicos, tienda y pagos
supabase/functions/        wompi-webhook (avisos de pago de Wompi)
build.sh, _headers         Arman y configuran lo que publica Cloudflare Pages
tools/revisar.py           Revisión de código muerto, CSS e imágenes sin uso (solo lee)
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
- Optimizar peso de `img/` (~35 MB).

## Créditos

- Props 3D del Studio: [Poly Haven](https://polyhaven.com) (CC0).
- Prendas 3D de Tee Studio: modelos de Sketchfab con licencia CC BY 4.0; créditos dentro de la app.

## Pagos (Wompi)
- Tienda y membresía se cobran con Wompi (tarjeta, Nequi, PSE…). Migración `supabase/migrations/0005_wompi.sql`
  y función `supabase/functions/wompi-webhook` (publicada sin verificación de JWT).
- Las llaves, el precio de la membresía y el envío se ponen en la web: cuenta → **Pagos (Wompi)** (solo admins).
  Los secretos quedan en la tabla privada `pay_settings` y no se pueden volver a leer.
- En Wompi → Desarrolladores, la **URL de eventos** es `https://yvhwadoirepjjolabmfb.supabase.co/functions/v1/wompi-webhook`.
- Pago aprobado: membresía +1 mes, o pedido en estado "paid". Rechazado: pedido "cancelled" (libera el inventario).

## Vendedores y comisiones
- Migración `supabase/migrations/0006_vendedores.sql`. Cada vendedor tiene su propia cuenta de Wompi:
  sus ventas le llegan directo. Membresías y productos de Bodega siguen entrando a la cuenta de Bodega.
- Alta: cuenta → **Vendedores y comisiones** → Agregar vendedor (nombre, correo, NIT/cédula, % de comisión
  y sus 3 llaves de Wompi). El vendedor pone en su Wompi la misma URL de eventos de arriba.
- En el inventario, cada producto tiene el campo **Vendedor** (vacío = Bodega Collective).
- Un carrito con productos de varios vendedores se parte en un pedido por vendedor (envío por pedido) y se
  pagan uno tras otro.
- La comisión se calcula sobre el subtotal (sin envío) al aprobarse el pago. En **Comisiones por mes** se ve
  cuánto facturarle a cada vendedor y se marca: pendiente → facturada → pagada.
