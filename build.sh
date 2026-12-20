#!/bin/sh
# Arma la carpeta pública de la web (dist/) solo con lo que se debe servir.
# Lo usa Cloudflare Pages (Build command: sh build.sh · Output: dist).
# No entran las notas internas (README, CLAUDE.md, docs/, supabase/).
set -e
rm -rf dist
mkdir -p dist
cp index.html 404.html .nojekyll _headers dist/
cp -R img js css fonts dist/
echo "dist/ listo: $(find dist -type f | wc -l) archivos"
