#!/bin/sh
# Arma la carpeta pública de la web (dist/) solo con lo que se debe servir.
# Lo usa Cloudflare Pages (Build command: sh build.sh · Output: dist).
# No entran las notas internas (README, CLAUDE.md, docs/, supabase/). La carpeta functions/
# (vista previa al compartir) la toma Cloudflare aparte; _routes.json dice dónde corre.
set -e
rm -rf dist
mkdir -p dist
cp index.html 404.html _headers _redirects _routes.json dist/
cp -R img js css fonts dist/
# js/ y css/ de cada publicación viven en su propia carpeta, /v/<commit>/, y la página
# los pide de ahí. Así un servidor de Cloudflare que todavía tenga la publicación
# anterior responde 404 (que no se guarda) en vez de guardar por un año el archivo
# viejo con la dirección nueva, como pasaba con ?v=. En el CSS, ../fonts e ../img
# pasan a /fonts e /img.
V=$(printf %s "${CF_PAGES_COMMIT_SHA:-$(date +%s)}" | cut -c1-8)
mkdir -p "dist/v/$V"
cp -R js css "dist/v/$V/"
sed -i "s#url(\\.\\./#url(/#g" "dist/v/$V"/css/*.css
# Se achican (minifican) el JS y el CSS publicados con esbuild, versión fija. Si esbuild no está
# o falla con un archivo, ese archivo queda tal cual: la publicación nunca se cae por esto.
# El código del repo no cambia.
ES="npx --yes esbuild@0.24.2"
if $ES --version >/dev/null 2>&1; then
  for f in "dist/v/$V"/js/*.js "dist/v/$V"/css/*.css; do
    case "$f" in *supabase-*) continue ;; esac
    if $ES "$f" --minify --log-level=error --outfile="$f.min" 2>/dev/null; then mv "$f.min" "$f"; else rm -f "$f.min"; echo "sin minificar: $f"; fi
  done
else
  echo "esbuild no disponible: JS y CSS sin minificar"
fi
sed -i "s#\\(src\\|href\\)=\"\\(js\\|css\\)/\\([^\"?]*\\)\"#\\1=\"/v/$V/\\2/\\3\"#g" dist/index.html dist/404.html
echo "dist/ listo: $(find dist -type f | wc -l) archivos"
