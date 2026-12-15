# Bodega Collective · BDGA Studio

Monorepo de **Bodega Collective**: la web (tienda, galería, eventos y colectivo) y todas las apps interactivas del colectivo. La web es la entrada a todo: cada app se abre desde **Interactive** en `index.html`.

Todo es HTML, CSS y JS sin build. **El código de las apps no está en este repo**: vive en un almacenamiento privado de Supabase y solo se entrega a quien tiene permiso (ver *Membresía*).

## Abrirlo

- **GitHub Pages:** Settings → Pages → Branch `main` / `root`. Queda en `https://bodegacollective.github.io/BDGA-Studio/`.
- **En local:** hay que servir la carpeta (el navegador no hace `fetch` desde `file://`):

  ```sh
  python3 -m http.server 8000
  # abrir http://localhost:8000
  ```

Rutas directas a cada app: `#c-sampler`, `#c-tee`, `#c-studio`, `#c-master`, `#c-drawbook`, `#c-blackbook`, `#c-beatvault`.

## Membresía

| Quién | Qué puede abrir |
|---|---|
| Sin cuenta | Nada: ve la web y la vitrina de apps. |
| Cuenta gratis | BDGA Sampler. |
| Membresía Bodega (30.000 COP / mes) | Todas las apps. |
| Admin | Todas las apps y el panel de membresías. |

Cómo funciona:

1. **Cuentas** con correo y contraseña (Supabase Auth). El botón de cuenta del encabezado abre el panel: entrar, crear cuenta, recuperar contraseña y ver la membresía.
2. **Apps privadas:** cada app es un archivo en el bucket privado `apps` de Supabase (`sampler.html`, `tee.html`, `studio.html`, `master.html`, `drawbook.html`, `blackbook.html`, `beatvault.html`). La regla de quién puede descargarlo está en la base de datos (`can_open_app`), no en el navegador, así que no se salta desde la web.
3. **La web** pide la app a Supabase con la sesión de la persona y la abre en el iframe de Interactive. Sin permiso muestra "Crear cuenta" o la pantalla de membresía.
4. **Activación manual** (mientras no hay pasarela de pago): un admin abre *Tu cuenta → Panel de membresías*, busca por correo y suma un mes o quita la membresía.

Archivos:

```
js/bdga-config.js            URL del proyecto y llave pública (publishable). Es pública por diseño.
js/bdga-membership.js        Panel de cuenta, pantallas de acceso y carga de apps privadas.
js/supabase-2.119.2.js       Cliente oficial de Supabase (MIT), copiado para no depender de un CDN.
supabase/migrations/         Tablas, reglas y funciones de la base de datos.
```

### Hacer admin a alguien

La persona crea su cuenta en la web y confirma el correo. Luego, en Supabase → **SQL Editor**:

```sql
insert into public.admins (user_id)
select id from auth.users where email = 'correo@ejemplo.com';
```

### Actualizar una app

El código de las apps vive solo en Supabase (bucket privado `apps`). Con `supabase/apps.sh`:

```sh
supabase/apps.sh pull /tmp/apps          # baja las 7 apps
# … editar /tmp/apps/studio.html …
supabase/apps.sh push /tmp/apps/studio.html
```

`push` guarda antes la versión anterior en el bucket privado `apps-backup` (`<app>/<fecha>.html`), así que siempre se puede volver atrás. Las rutas relativas de la app resuelven contra `apps/` de este sitio (miniaturas `apps/p/`, modelos `apps/models/`).

### Límites que conviene saber

- Quien tiene permiso descarga el código para usarlo, así que una persona con conocimientos puede guardarlo. Lo valioso debe depender de la cuenta (guardar en la nube, exportes, actualizaciones).
- El historial de este repo (antes de este cambio) y cualquier copia hecha mientras fue público todavía contienen las apps.
- Supabase manda por defecto muy pocos correos por hora (confirmaciones y recuperación). Para el lanzamiento hay que configurar un SMTP propio (Supabase → Authentication → Emails → SMTP).

## Estructura

```
index.html                  Web Bodega Collective (portal de todo)
img/                        Fotos de los 3 rollos (r1-*, r2-*, r3-*), flyer de evento y portadas tool-*.jpg
apps/
  p/                        44 miniaturas PNG de los props del Studio
  models/garments/          Prendas 3D de Tee Studio (.glb)
  models/props/             Props 3D del Studio (.glb) → ver "Pendiente"
js/                         Cuentas y membresía (ver arriba)
supabase/                   Base de datos de membresías
docs/
  contexto-bodega-collective.md       Cómo funciona la web (intro, secciones, datos, estilo)
  sketchfab-personajes-modelos.csv    Tracker de personajes 3D gratuitos (Sketchfab)
  sketchfab-licencias.csv             Qué permite cada licencia
```

## Apps

| # | App | Archivo en Supabase | Acceso | Qué hace |
|---|---|---|---|---|
| 01 | BDGA Sampler | `sampler.html` | Cuenta gratis | Sampler y secuenciador de pads. POWER ON para iniciar el audio; mantener presionado para verlo en 3D. |
| 02 | Tee Studio | `tee.html` | Membresía | Diseñador 3D de prendas: gira la prenda, pon arte PNG por zona y exporta un render. |
| 03 | BDGA Studio | `studio.html` | Membresía | Simulador 3D de estudio: tamaño del set, luces, cámaras, props y exposición. |
| 04 | BDGA Master Bus | `master.html` | Membresía | Procesador de mastering: carga una canción, ajusta el rack y exporta. |
| 05 | BDGA Drawbook | `drawbook.html` | Membresía | Atelier de dibujo con archivo de piezas. |
| 06 | BDGA Blackbook | `blackbook.html` | Membresía | Libreta de bocetos 3D. |
| 07 | Beat Vault | `beatvault.html` | Membresía | Biblioteca y reproductor de beats. |

## Qué cambió respecto a claude.ai

En claude.ai los archivos binarios viven en el almacén de assets del artefacto (`/_blob/<id>`). Aquí se cambiaron por archivos del repo:

- Prendas de Tee Studio → `apps/models/garments/{tshirt,classic,hoodie,coat,crewneck,tee,cap}.glb`.
- Props del Studio → `apps/models/props/<nombre>.glb`.

**Lo que depende del runtime de claude.ai** (`window.claude.use(...)`: db, assets, user, downloads) no funciona fuera de claude.ai (las cuentas de la web ya usan Supabase):

- **Web:** productos, eventos y pedidos viven en la base de datos del artefacto, no en el HTML. Fuera de claude.ai la tienda arranca vacía hasta conectar un backend propio (ver `docs/contexto-bodega-collective.md` §4).
- **Drawbook / Blackbook:** pasan a modo local (guardan en el navegador).
- **Beat Vault:** necesita un backend para listar y subir pistas; hoy muestra "Open this page from its Claude link". Para exportar MP3 carga `lamejs` desde `cdn.jsdelivr.net`.

## Pendiente

- **44 modelos `.glb` de props del Studio (~140 MB)** en `apps/models/props/`. No se pudieron exportar del artefacto: el servidor no deja descargar archivos copiados de otro artefacto. Sin ellos el Studio funciona, pero los props no aparecen al agregarlos. Hay que subirlos con estos nombres exactos (Poly Haven, CC0):

  `dining_table`, `ClassicConsole_01`, `Sofa_01`, `rollershutter_window_03_graffiti`, `trashbag`, `boombox`, `metal_trash_can`, `fancy_picture_frame_02`, `dining_chair_02`, `rubber_boots_dirty`, `plastic_monobloc_chair_01`, `marble_bust_01`, `rubber_boots`, `tea_set_01`, `covered_car`, `rollershutter_window_01`, `vintage_stapler`, `concrete_road_barrier`, `vintage_video_camera`, `rollershutter_door_graffiti`, `rollershutter_window_03`, `vintage_telephone_wall_clock`, `spray_paint_bottles_02`, `propane_tank`, `plastic_crate_03`, `rollershutter_window_01_graffiti`, `cardboard_box_01`, `wine_bottles_01`, `lion_head`, `rollershutter_door`, `planter_pot_clay`, `oil_tin`, `plastic_jerrycan`, `mid_century_lounge_chair`, `metal_trash_can_rust`, `antique_ceramic_vase_01`, `plastic_crate_01`, `vintage_binocular`, `cigarette_pack`, `dennis`, `old_tyre`, `alarm_clock_01`, `skeleton`, `sofa_03` (cada uno como `<nombre>.glb`).

  Los cargan con `MeshoptDecoder`, así que deben ser los mismos GLB comprimidos que usa el artefacto.
- Optimizar peso: `img/` pesa ~35 MB.
- Conectar la pasarela de pago para que la membresía se active sola al pagar.

## Créditos

- Props 3D: [Poly Haven](https://polyhaven.com) (CC0).
- Prendas 3D: modelos de Sketchfab con licencia CC BY 4.0; los créditos de cada uno están dentro del código de Tee Studio y se muestran en la app.
