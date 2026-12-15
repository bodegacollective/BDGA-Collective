# Bodega Collective · notas para Claude

Respuestas en español. Claude es quien mantiene y actualiza las apps.

## Dónde está cada cosa
- `index.html`: la web (portal). Sitio en GitHub Pages desde `main`.
- **El código de las apps NO está en el repo** (el repo es público). Vive en Supabase,
  proyecto `yvhwadoirepjjolabmfb`, bucket privado `apps`: `sampler`, `tee`, `studio`,
  `master`, `drawbook`, `blackbook`, `beatvault` (`.html`). Nunca subas código de apps al repo.
- Assets que sí son públicos: `apps/p/` (miniaturas), `apps/models/` (GLB), `img/`.
- Membresía: `supabase/migrations/`, `js/bdga-membership.js`, `js/bdga-config.js`.

## Actualizar una app
1. La sesión debe correr en el entorno **Bodega-Collective** (permite `api.supabase.com` y el
   proyecto, y el proxy inyecta la llave de acceso). Si `supabase/apps.sh list` da 401,
   la llave venció: pide una nueva con request_credential para `api.supabase.com`.
2. `supabase/apps.sh pull <carpeta-temporal>` (fuera del repo, p. ej. el scratchpad).
3. Editar o reemplazar el `.html`. Si la fuente es un artefacto de claude.ai, bajarlo con
   read_file y cambiar rutas `/_blob/...` por rutas relativas a `apps/` (ver README).
4. `supabase/apps.sh push <archivo>`: respalda la versión anterior en `apps-backup` y sube.
5. Probar en local: `python3 -m http.server` y abrir `#c-<app>` con sesión de una cuenta con permiso.

## Reglas
- La regla de acceso está en la base de datos (`can_open_app`, política de Storage).
  Sampler = cualquier cuenta; el resto = membresía activa o admin.
- No imprimir ni guardar la llave secreta del proyecto; `apps.sh` la pide en cada uso.
- Cambios de base de datos: nueva migración numerada en `supabase/migrations/` y aplicarla
  con la Management API (`POST /v1/projects/<ref>/database/query`).
