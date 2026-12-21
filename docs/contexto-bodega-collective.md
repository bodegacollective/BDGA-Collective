# Bodega Collective · contexto de la web

Mapa de `index.html` para editarlo sin romperlo. Actualizado el 2026-12-20.
La infraestructura (Cloudflare, Supabase, apps, pagos, correos) está en `README.md` y `CLAUDE.md`.

## 1. Qué es
La tienda y el sitio del colectivo: música, cine y merch independientes, hechos por quienes los venden.
Es una sola página (HTML + CSS + JS en línea, sin build) con modo oscuro (por defecto) y claro,
idioma EN/ES (`var lang`, se guarda en localStorage) y diseño para móvil y escritorio.

## 2. Intro
1. **Carga:** el logo de la B llena hasta 100 %.
2. **Manifiesto:** el texto se enciende palabra por palabra (`.wman`, `manPlay()`); al tocarlo se salta.
3. **Billetera:** caen 5 tarjetas (`.wl`, `.wc`): Shop, Gallery, Interactive, Events y Collective.
   Al elegir una se abre su ticket (`.ws`) con el botón "Enter …".
4. **SKIP** entra directo. El intro avisa con los eventos `bcreveal`, `bcenter` y `bcreset`.

## 3. Secciones (direcciones limpias, ver `route()`, `h2p()` y `p2h()`)
Por dentro cada sección tiene una clave corta (`p-<id>`, `events`…). `bcH()` la saca de la dirección y
`bcGo(clave)` navega con `history.pushState` (evento `bcroute`). Los links viejos con `#` se pasan solos a
la dirección nueva. `_redirects` hace que Cloudflare sirva `index.html` en estas rutas (lo demás da 404), y
`<base href="/">` mantiene bien las rutas de `img/`, `js/`, `css/` y `fonts/`.
- **Tienda:** `/`, ficha `/shop/<id>` (`p-<id>`), `/cart`, `/checkout`, `/order`. Filtros Music / Film / Merchandise.
- **Gallery:** `/gallery` (`collections`), rollo `/gallery/<id>` (`c-<id>`) y visor `#lb`. Rollos en `COLL`:
  CineStill 800T (`img/r1-01…40`), Fujifilm 200 (`img/r2-01…66`), Kodak Vision 500T (`img/r3-01…36`).
- **Interactive:** `/interactive`. Cada app es una entrada de `COLL` con `tool:true`; se abre en
  `/interactive/<id>` (`c-<id>`) dentro de un iframe (`#smpf`); `js/bdga-membership.js` pinta ahí la
  pantalla de acceso, revisa el permiso y carga la app desde Supabase o desde la caché del navegador.
- **Events:** `/events`, evento `/events/<id>` (`e-<id>`), formularios admin `/inventory/new-event`
  (`upload-event`) y `/inventory/event/<id>` (`edit-event-<id>`).
- **Collective:** `/collective` (`about`; `/about` también sirve), manifiesto que se enciende con el scroll.
- **Membresía:** `/membership` (`renderMembership()`): qué incluye (cuenta gratis vs. miembro), pasos según el
  estado de la cuenta, calculadora de meses, formas de pago y preguntas. Usa `BDGA.access()` y `BDGA.joinMember()`.
- **Legal:** `/legal/<terms|privacy|shipping|contact>` (`legal-…`, textos todavía en borrador).
- **Cuenta y admin:** `/account`, `/inventory` (productos, eventos, pedidos). El panel de cuenta está en
  `js/bdga-membership.js`: la cuenta maestra ve Equipo, Cuentas y membresías, Pagos y Comisiones; un admin,
  Mi Wompi y datos y Mis ventas. En `index.html`, `canEdit` = admin, `isMaster`, `staffReady` (Wompi listo),
  `mine(d)` = puede editar ese producto/evento y `needWompi()` lleva al admin a conectar su Wompi.
- Sección nueva: agregarla en `route()`, en `h2p()`/`p2h()` si su dirección no es `/<clave>`, y en `_redirects`.

## 4. Datos
`js/bdga-shop.js` crea `window.claude.use("db" | "assets" | "user")` sobre Supabase, con la misma forma que
tenía el runtime de los artifacts de claude.ai. Por eso el código de la tienda en `index.html` habla con
`claude.use(...)`: no es código viejo, es el adaptador. Productos, eventos y pedidos viven en la tabla
`shop_docs`; las fotos, en el bucket público `shop`.
Cada producto y evento tiene `owner` (uid de quien lo subió; lo pone un trigger de `0007_equipo.sql`). En
productos, `seller` = uid del admin dueño (`""` = Bodega): el checkout agrupa por vendedor
(`totals().G`), crea un pedido por grupo y la cola de pagos va en `sessionStorage` `bc-payq`.

## 5. Estilo
- **Eclipse** (`css/eclipse.css`): capa encima del CSS que está dentro de `index.html`. Fuentes en `fonts/`
  (Geist, Geist Mono, Cormorant Italic). Los nombres viejos de fuente (Helvetica Neue, Arial Black,
  Courier New, Times) apuntan a las nuevas, así que el CSS de abajo también las usa.
- Sin azul. Cursiva solo como acento (Collective y pie), nunca en subtítulos de tarjetas.
- Copia del estilo anterior: `docs/estilos-v1/`.

## 6. Artifacts de claude.ai relacionados
- **BDGA sampler & sequencer:** `739c12f5-ee40-4c9f-9ce1-871241df61aa` (fuente original del Sampler).
- **BDGA Studio (Last Version):** `edea7177-865e-4876-8aca-98329c00f30f`.
- **BDGA Studio Original:** `7fe566c0-ccde-4672-b73e-59b774cb84ca`. **No modificar nunca.**
- **Bodega Collective · Wallet (prototipo del intro):** `c6bb03ca-7491-40b4-a346-248e284c0b81`.
- **Propuestas de estilo (lienzo):** `bd9d9e0a-df41-4042-9286-0f9d4cc56e19`.

## 7. Cómo editar sin romperlo
- `index.html` pesa ~650 KB: editar con reemplazos puntuales, no reescribirlo entero.
- Los textos pasan por `t("...")` con el diccionario `Z.es`: al agregar un texto, agregar su traducción.
- Antes de publicar: `python3 tools/revisar.py` (código muerto, clases CSS e imágenes sin uso).
- Probar en local con `python3 -m http.server 8000`.
