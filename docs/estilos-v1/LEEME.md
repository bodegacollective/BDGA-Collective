# Copia del estilo anterior (antes de «Eclipse»)

Copia exacta de la web tal como estaba el 2026-12-20, en el commit `b37bd83` de `main`.

## Volver al estilo anterior
- **Rápido (solo la web):** quitar de `index.html` las dos líneas que cargan `fonts/geist.woff2` y `css/eclipse.css`.
  El CSS anterior sigue completo dentro de `index.html`, Eclipse es solo una capa encima.
  Para que vuelva a abrir en modo claro, cambiar en la línea 7 `!=="light"` por `==="dark"`.
- **Completo (web + cuenta + pantallas de las apps):** copiar `index.html`, `404.html` y `bdga-membership.js` de esta carpeta
  sobre los originales (`bdga-membership.js` va en `js/`).
