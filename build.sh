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
sed -i "s#\\(src\\|href\\)=\"\\(js\\|css\\)/\\([^\"?]*\\)\"#\\1=\"/v/$V/\\2/\\3\"#g" dist/index.html dist/404.html
echo "dist/ listo: $(find dist -type f | wc -l) archivos"
