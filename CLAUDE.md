# Bodega Collective · notas para Claude

Respuestas en español. Claude mantiene la web y las apps.

## Dónde está cada cosa
- Este repo (`bodegacollective/BDGA-Collective`, **público**): la web (`index.html`) y la membresía
  (`js/bdga-membership.js`, `js/bdga-config.js`, `supabase/migrations/`). Sitio en Cloudflare Pages
  (dominio `bodegacollective.net`, comprado en Cloudflare; también `bodega-collective.pages.dev`, que redirige al dominio; proyecto `bodega-collective`) desde `main`, con `sh build.sh` → `dist/`;
  cada PR tiene vista previa. Se maneja por la API de Cloudflare (`api.cloudflare.com`, la llave la pone el proxy).
  Netlify quedó congelado solo para redirigir el link viejo.
- Antes de hacer push en este repo, revisar `git remote get-url origin`: debe ser `BDGA-Collective`.
  Al reanudar la sesión a veces vuelve a `BDGA-Studio`, que ahora es el repo privado de la app Studio.
- **Cada app tiene su repo privado** (`bdga-sampler`, `bdga-tee-studio`, `bdga-studio`, `bdga-master-bus`,
  `bdga-drawbook`, `bdga-blackbook`, `bdga-beat-vault`) con `app.html`, `assets/` y `deploy.sh`.
  Para cambiar una app se trabaja en su repo, no aquí. **Nunca subas código de apps a este repo.**
- Supabase, proyecto `yvhwadoirepjjolabmfb`: bucket privado `apps` (`<app>.html`), privado `apps-backup`,
  público `assets/<app>/`.

## Sesiones
- Usar el entorno **Bodega-Collective** (acceso a `api.supabase.com` y al proyecto; el proxy pone la llave).
  Si una llamada da 401, la llave venció: pedir una nueva con request_credential para `api.supabase.com`.

## Reglas
- La regla de acceso está en la base de datos (`can_open_app`, política de Storage).
  Sampler = cualquier cuenta; el resto = membresía activa o admin.
- Cuentas: una **cuenta maestra** (`admins.is_master`, `is_master()`): única que crea admins, da membresías, pone pagos y marca comisiones. Admins: apps gratis, suben productos/eventos y editan solo lo suyo (`owner`, lo pone un trigger).
- No imprimir ni guardar la llave secreta del proyecto.
- Cambios de base de datos: nueva migración numerada en `supabase/migrations/` y aplicarla con la
  Management API (`POST /v1/projects/<ref>/database/query`).
- Pagos con Wompi: `0005_wompi.sql` + Edge Function `wompi-webhook`. Llaves y precios desde la web (cuenta → Pagos), nunca por chat.
- Vendedores = admins (`0007_equipo.sql`, reemplaza la tabla `sellers` de 0006). Cada admin cobra sus productos con su propio Wompi (cuenta → Mi Wompi y datos; sin Wompi no sube productos); Bodega factura la comisión mensual (cuenta maestra → Comisiones).
- Correos de la cuenta: Supabase → SMTP de Resend (`smtp.resend.com`, remitente `accounts@bodegacollective.net`, dominio verificado con DNS en Cloudflare). Las respuestas a `accounts@` y `hola@` se reenvían al Gmail con Cloudflare Email Routing. La llave de Resend la pone el proxy (`api.resend.com`).
- Estilo: «Eclipse» (`css/eclipse.css` + `fonts/`), capa encima de `css/base.css`. Sin azul y sin cursiva en
  los subtítulos de las tarjetas. Tipografía única (bloque «Tipografía única» al final de `eclipse.css`): etiqueta Geist Mono
  10 px, título de página Geist 400 18→24 px (el de Eventos) igual en todas las páginas, frases grandes Geist 300.
  Sin serifas: Cormorant solo en el logo y la palabra grande del pie. Copia del estilo anterior en `docs/estilos-v1/`.
- Código de la web: `index.html` es solo el esqueleto; estilos en `css/base.css` + `css/eclipse.css`, lógica en
  `js/bdga-app.js` (+ `js/bdga-intro.js`). Ring, agenda, plans y faq se cargan bajo demanda con `lz()`.
  Vista previa al compartir: `functions/_middleware.js` (Cloudflare Pages Function, solo en las rutas de `_routes.json`).
- Antes de publicar un cambio de la web: `python3 tools/revisar.py` (debe decir «Todo limpio»). Para cambios grandes,
  `node tools/probar.js base <url-de-main>` y después `comparar <url-nueva>` (capturas de todas las páginas).
  Tras cambios de CSS: `python3 tools/limpiar_css.py` debe decir «0 de …» (si no, `--aplicar`; necesita tinycss2).
- CSS sin `!important`: para cambiar algo, una regla igual o más específica más abajo. Solo se permite en
  `[hidden]`, movimiento reducido, cambio de tema (`html.tt`), cursor propio (`html.fxnc`) y texto con efecto (`.fxtx`).
- Agregar una app nueva: tile en `COLL` de `index.html` (id, title, sub, cover), portada en `img/`,
  repo propio y, si no es gratis, nada más: `can_open_app` ya exige membresía.
