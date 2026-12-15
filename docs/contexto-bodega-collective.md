# Bodega Collective — contexto para replicar la página

Este documento acompaña a `index.html`, el archivo principal de la página **Bodega Collective**, exportado el 15 dic 2026 desde la versión `1796838911-76e4` del artifact `e7810a12-bcfa-4120-95c5-1d71f9d20429` en claude.ai (4.469.693 bytes). Responde en español.

## 1. Qué es
Bodega Collective es la tienda y el sitio del colectivo: música, cine y merch independientes, hechos por quienes los venden. Es una página de un solo archivo (HTML + CSS + JS en línea, sin build) con un tema claro y uno oscuro, idioma EN/ES (`var lang`, se guarda en localStorage) y diseño responsive para móvil y escritorio.

## 2. Flujo de entrada (intro)
1. **Loader:** el logo de la B carga hasta 100 % sobre negro.
2. **Manifiesto de Collective:** el texto se enciende palabra por palabra (clase `.wman`, `manPlay()`):
   - EN: "Bodega Collective is a platform that brings together the work of independent musicians, filmmakers and designers. Every record, film and piece of clothing here is made by the people who sell it."
   - ES: "Bodega Collective es una plataforma que reúne el trabajo de músicos, cineastas y diseñadores independientes. Cada disco, película y prenda de aquí está hecha por las personas que la venden."
   - Al tocar el texto se salta.
3. **Wallet stack:** caen en stack 5 cards tipo billetera (array `WALLET`, clases `.wl`, `.wc`). Cada una tiene foto, degradado negro abajo y arriba, título en itálica serif y subtítulo. Al elegir una se expande con un ticket (`.ws`: Section / Index / Type / Access, código de barras) y el botón "Enter …".

   | Card | Subtítulo | Imagen | Destino |
   |---|---|---|---|
   | Shop | Music · Film · Merch | `img/tool-tee.jpg` | tienda (grid) |
   | Gallery | Collections | `img/r1-20.jpg` | `#colllink` |
   | Interactive | Tools & apps | `img/tool-sampler.jpg` | `#intlink` |
   | Events | Live & on the calendar | `img/r2-12.jpg` | `#evlink` |
   | Collective | Who we are | `img/r2-38.jpg` | `#aboutlink` |
4. **Botón SKIP:** entra directo al sitio.
5. **Eventos del intro:** el JS emite `bcreveal`, `bcenter` y `bcreset` para coordinar el intro.

## 3. Secciones del sitio (ids principales)
- **Shop / tienda:** `#grid`, `#detail` (ficha de producto), `#cartpage`, `#checkout`, `#orderdone`. Productos de música, cine y merch con fotos, stock ("In stock", "Low stock", "Sold out") y filtros.
- **Account:** `#account`, con pedidos propios (`#mine`).
- **Gallery / Collections:** `#collections`, `#gallery` y lightbox `#lb`. Tres rollos de película:
  - CineStill 800T: 40 fotos `img/r1-01…40.jpg`, portada `r1-20`.
  - Fujifilm 200: 66 fotos `img/r2-01…66.jpg`, portada `r2-38`.
  - Kodak Vision 500T: 36 fotos `img/r3-01…36.jpg`, portada `r3-19`.
- **Interactive:** `#interactive`, con 4 tiles de 50vw × 42vw en escritorio y 1 columna en móvil:
  - **01 BDGA Sampler** (Sound): `apps/bdga-sampler.html`, portada `img/tool-sampler.jpg`.
  - **02 Tee Studio** (Apparel): diseñador 3D de prendas que vive dentro del index, en un iframe `srcdoc` con three.js. Portada `img/tool-tee.jpg`.
  - **03 BDGA Studio** (Photo): `apps/bdga-studio.html`, simulador 3D de estudio fotográfico. Portada `img/tool-studio.jpg`.
  - **04 BDGA Master Bus** (Sound): `apps/bdga-master-bus.html`, procesador de mastering. Portada `img/tool-master.jpg`.
- **Events:** `#events` y `#evup`. Evento destacado "Muros Vivos — Graffiti Jam", sáb 12 dic, Bodega Yard, Bogotá, flyer `img/ev-muros-vivos.jpg`. Tiene enlace a Google Calendar.
- **Collective / About:** `#about`. Manifiesto con efecto de palabras que se encienden al hacer scroll.
- **Legal:** `#legal`.
- **Admin:**
  - `#inventory` (stats, formulario de producto `#iform` con fotos arrastrables y campos por categoría Music/Film/Merchandise).
  - `#xadm` y `#olist` (pedidos), `#ilist`.

## 4. Datos y capacidades (runtime de artifacts de claude.ai)
La página usa `claude.use()` para cuatro capacidades:
- **db:** datos compartidos.
- **assets:** sube y sirve fotos de productos en `/_blob/<id>`.
- **user:** identidad, con scope `profile`.
- **downloads:** descargas.

Si se replica fuera de claude.ai, esto hay que sustituirlo por un backend propio (por ejemplo Firestore + storage).

**Colecciones db y reglas declaradas:**
| Ruta | read | write |
|---|---|---|
| products | view | admin |
| events | view | admin |
| sales | view | admin |
| sales/{self} | view | interact |
| orderstatus | view | admin |
| orders | admin | self |
| orders/{self} | interact | interact |
| adminlist | admin | owner |
| claims | owner | owner |
| claims/{self} | admin | admin |

Los productos, eventos y pedidos viven en la base de datos, **no en el HTML**. Un `index.html` copiado a otro lugar arranca con la tienda vacía hasta conectar datos.

## 5. Archivos que el index necesita a su lado
Las rutas son relativas al index:
- `img/`: las fotos de los rollos (`r1-*`, `r2-*`, `r3-*`), `ev-muros-vivos.jpg` y `tool-sampler.jpg`, `tool-tee.jpg`, `tool-studio.jpg`, `tool-master.jpg`.
- `apps/bdga-sampler.html` (~1,3 MB), `apps/bdga-studio.html` (~2,8 MB), `apps/bdga-master-bus.html` (~90 KB).
- `apps/p/*.png`: 44 miniaturas de props del Studio.
- **Assets `/_blob/<id>`:** no son archivos, viven en el almacén de assets del artifact. Son de dos tipos:
  - 7 modelos GLB de Tee Studio (oversized tee, crewneck, cap y otros), con créditos de Sketchfab dentro del código.
  - 44 GLB de props de Poly Haven que usa `apps/bdga-studio.html`.
  - Fuera de claude.ai hay que volver a alojarlos y cambiar las rutas `/_blob/...`.
- **Fuentes externas:** Google Fonts.

## 6. Estilo visual
- **Tipografía y color:** Helvetica Neue / Arial para la interfaz, "Arial Black" para h1, y Times New Roman itálica para títulos editoriales y la B. Paleta en blanco y negro (`--bg`, `--ink`, `--line`).
- **Intro y wallet:** sobre negro.
- **Banners de Interactive:**
  - Sampler y Master Bus: foto cenital de la máquina sobre negro puro.
  - Studio: toma cinematográfica tras cámaras.
  - Tee: camiseta B bajo un haz de luz con bruma.

## 7. Artifacts relacionados en claude.ai
- **BDGA sampler & sequencer:** `739c12f5-ee40-4c9f-9ce1-871241df61aa`. Es público y es la fuente de `apps/bdga-sampler.html`.
- **BDGA Studio (Last Version):** `edea7177-865e-4876-8aca-98329c00f30f`. Es la fuente de `apps/bdga-studio.html`.
- **BDGA Studio Original:** `7fe566c0-ccde-4672-b73e-59b774cb84ca`. **No modificar nunca.**
- **Bodega Collective · Wallet (prototipo del intro):** `c6bb03ca-7491-40b4-a346-248e284c0b81`.

## 8. Cómo editar sin romperlo
- **Tamaño:** el archivo pesa ~4,5 MB, sobre todo por three.js y los iframes `srcdoc` incrustados. Edita con reemplazos de texto puntuales; no lo reescribas entero.
- **Cambios en paralelo:** si otra sesión cambió la página, parte siempre de la última versión antes de publicar, para no deshacer cambios ajenos.
- **Textos traducidos:** pasan por `t("...")` con el diccionario `Z.es`. Al agregar textos, agrega también su traducción.
