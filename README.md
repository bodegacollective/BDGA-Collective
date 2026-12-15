# Bodega Collective · BDGA Studio

Monorepo de **Bodega Collective**: la web (tienda, galería, eventos y colectivo) y todas las apps interactivas del colectivo. La web es la entrada a todo: cada app se abre desde **Interactive** en `index.html`.

Todo es HTML, CSS y JS sin build. Cada app es un solo archivo `.html` (three.js y demás librerías vienen dentro del archivo).

## Abrirlo

- **GitHub Pages:** Settings → Pages → Branch `main` / `root`. Queda en `https://bodegacollective.github.io/BDGA-Studio/`.
- **En local:** el navegador no carga modelos ni hace `fetch` desde `file://`, así que hay que servir la carpeta:

  ```sh
  python3 -m http.server 8000
  # abrir http://localhost:8000
  ```

Rutas directas a cada app: `#c-sampler`, `#c-tee`, `#c-studio`, `#c-master`, `#c-drawbook`, `#c-blackbook`, `#c-beatvault`, o la página de cada una en `apps/`.

## Estructura

```
index.html                  Web Bodega Collective (portal de todo). Incluye Tee Studio incrustado.
img/                        Fotos de los 3 rollos (r1-*, r2-*, r3-*), flyer de evento y portadas tool-*.jpg
apps/
  bdga-sampler.html         BDGA Sampler & Sequencer
  bdga-master-bus.html      BDGA Master Bus (mastering)
  bdga-studio.html          BDGA Studio (simulador 3D de estudio fotográfico)
  tee-studio.html           Tee Studio standalone (diseñador 3D de prendas)
  bdga-drawbook.html        BDGA Drawbook (atelier de dibujo)
  bdga-blackbook.html       BDGA Blackbook (libreta de bocetos)
  beat-vault.html           Beat Vault (biblioteca y reproductor de beats)
  p/                        44 miniaturas PNG de los props del Studio
  models/garments/          Prendas 3D de Tee Studio (.glb)
  models/props/             Props 3D del Studio (.glb) → ver "Pendiente"
docs/
  contexto-bodega-collective.md       Cómo funciona la web (intro, secciones, datos, estilo)
  sketchfab-personajes-modelos.csv    Tracker de personajes 3D gratuitos (Sketchfab)
  sketchfab-licencias.csv             Qué permite cada licencia
```

## Apps

| # | App | Archivo | Qué hace |
|---|---|---|---|
| 01 | BDGA Sampler | `apps/bdga-sampler.html` | Sampler y secuenciador de pads. POWER ON para iniciar el audio; mantener presionado para verlo en 3D. |
| 02 | Tee Studio | dentro de `index.html` · `apps/tee-studio.html` | Diseñador 3D de prendas: gira la prenda, pon arte PNG por zona y exporta un render. |
| 03 | BDGA Studio | `apps/bdga-studio.html` | Simulador 3D de estudio: tamaño del set, luces, cámaras, props y exposición. |
| 04 | BDGA Master Bus | `apps/bdga-master-bus.html` | Procesador de mastering: carga una canción, ajusta el rack y exporta. |
| 05 | BDGA Drawbook | `apps/bdga-drawbook.html` | Atelier de dibujo con archivo de piezas. |
| 06 | BDGA Blackbook | `apps/bdga-blackbook.html` | Libreta de bocetos 3D. |
| 07 | Beat Vault | `apps/beat-vault.html` | Biblioteca y reproductor de beats. |

Las apps 05–07 se agregaron a **Interactive** en esta versión (antes solo existían como artefactos separados). Las apps se abren dentro de la web en un iframe; la web les inyecta `<base href=".../apps/">` para que sus rutas relativas (`p/`, `models/`) funcionen igual que si se abrieran solas.

## Qué cambió respecto a claude.ai

En claude.ai los archivos binarios viven en el almacén de assets del artefacto (`/_blob/<id>`). Aquí se cambiaron por archivos del repo:

- Prendas de Tee Studio (en `index.html` y en `apps/tee-studio.html`) → `apps/models/garments/{tshirt,classic,hoodie,coat,crewneck,tee,cap}.glb`.
- Props del Studio → `apps/models/props/<nombre>.glb`.

**Lo que depende del runtime de claude.ai** (`window.claude.use(...)`: db, assets, user, downloads) no funciona fuera de claude.ai:

- **Web:** productos, eventos y pedidos viven en la base de datos del artefacto, no en el HTML. Fuera de claude.ai la tienda arranca vacía hasta conectar un backend propio (ver `docs/contexto-bodega-collective.md` §4).
- **Drawbook / Blackbook:** pasan a modo local (guardan en el navegador).
- **Beat Vault:** necesita un backend para listar y subir pistas; hoy muestra "Open this page from its Claude link". Para exportar MP3 carga `lamejs` desde `cdn.jsdelivr.net`.

## Pendiente

- **44 modelos `.glb` de props del Studio (~140 MB)** en `apps/models/props/`. No se pudieron exportar del artefacto: el servidor no deja descargar archivos copiados de otro artefacto. Sin ellos el Studio funciona, pero los props no aparecen al agregarlos. Hay que subirlos con estos nombres exactos (Poly Haven, CC0):

  `dining_table`, `ClassicConsole_01`, `Sofa_01`, `rollershutter_window_03_graffiti`, `trashbag`, `boombox`, `metal_trash_can`, `fancy_picture_frame_02`, `dining_chair_02`, `rubber_boots_dirty`, `plastic_monobloc_chair_01`, `marble_bust_01`, `rubber_boots`, `tea_set_01`, `covered_car`, `rollershutter_window_01`, `vintage_stapler`, `concrete_road_barrier`, `vintage_video_camera`, `rollershutter_door_graffiti`, `rollershutter_window_03`, `vintage_telephone_wall_clock`, `spray_paint_bottles_02`, `propane_tank`, `plastic_crate_03`, `rollershutter_window_01_graffiti`, `cardboard_box_01`, `wine_bottles_01`, `lion_head`, `rollershutter_door`, `planter_pot_clay`, `oil_tin`, `plastic_jerrycan`, `mid_century_lounge_chair`, `metal_trash_can_rust`, `antique_ceramic_vase_01`, `plastic_crate_01`, `vintage_binocular`, `cigarette_pack`, `dennis`, `old_tyre`, `alarm_clock_01`, `skeleton`, `sofa_03` (cada uno como `<nombre>.glb`).

  Los cargan con `MeshoptDecoder`, así que deben ser los mismos GLB comprimidos que usa el artefacto.
- Optimizar peso: `img/` pesa ~35 MB y `index.html` ~4,3 MB (three.js y Tee Studio incrustados).

## Créditos

- Props 3D: [Poly Haven](https://polyhaven.com) (CC0).
- Prendas 3D: modelos de Sketchfab con licencia CC BY 4.0; los créditos de cada uno están dentro del código de Tee Studio y se muestran en la app.
