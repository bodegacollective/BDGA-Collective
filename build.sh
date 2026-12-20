#!/bin/sh
# Arma la carpeta pública de la web (dist/) solo con lo que se debe servir.
# Lo usa Cloudflare Pages (Build command: sh build.sh · Output: dist).
# No entran las notas internas (README, CLAUDE.md, docs/, supabase/).
set -e
rm -rf dist
mkdir -p dist
cp index.html 404.html _headers _redirects dist/
cp -R img js css fonts dist/
# Versión en los enlaces a js/ y css/: cada publicación obliga al navegador a bajar los archivos nuevos.
V=$(printf %s "${CF_PAGES_COMMIT_SHA:-$(date +%s)}" | cut -c1-8)
sed -i "s#\\(src\\|href\\)=\"\\(js\\|css\\)/\\([^\"?]*\\)\"#\\1=\"\\2/\\3?v=$V\"#g" dist/index.html dist/404.html
echo "dist/ listo: $(find dist -type f | wc -l) archivos"
