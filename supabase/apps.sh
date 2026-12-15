#!/usr/bin/env bash
# Bajar y subir el código de las apps al almacenamiento privado de Supabase.
#
#   supabase/apps.sh list                      # apps y respaldos
#   supabase/apps.sh pull <carpeta>            # baja las 7 apps a <carpeta>
#   supabase/apps.sh push <archivo.html>...    # sube apps (respalda la versión anterior)
#
# Cada archivo se llama como la app: sampler, tee, studio, master, drawbook,
# blackbook, beatvault (.html). Antes de reemplazar una app, la versión que
# estaba se guarda en el bucket privado "apps-backup" como <app>/<fecha>.html.
#
# Necesita la llave de acceso de Supabase (Account → Access Tokens):
#   - en una sesión de Claude con el entorno Bodega-Collective, el proxy la pone sola;
#   - en otro lado: export SUPABASE_ACCESS_TOKEN=... antes de correrlo.
# La llave secreta del proyecto se pide en cada uso y nunca se guarda ni se imprime.
set -euo pipefail

REF="yvhwadoirepjjolabmfb"
API="https://api.supabase.com/v1/projects/$REF"
STO="https://$REF.supabase.co/storage/v1"
APPS="sampler tee studio master drawbook blackbook beatvault"

secret() {
  curl -fsS "$API/api-keys?reveal=true" -H "Authorization: Bearer ${SUPABASE_ACCESS_TOKEN:-proxy-injected}" |
    python3 -c 'import sys,json;print([k["api_key"] for k in json.load(sys.stdin) if k.get("type")=="secret"][0])'
}

cmd="${1:-}"; shift || true
SK="$(secret)"
H=(-H "apikey: $SK" -H "Authorization: Bearer $SK")

case "$cmd" in
  list)
    for b in apps apps-backup; do
      echo "== $b"
      curl -fsS "${H[@]}" -H 'Content-Type: application/json' -X POST "$STO/object/list/$b" \
        -d '{"prefix":"","limit":1000,"sortBy":{"column":"name","order":"asc"}}' |
        python3 -c 'import sys,json;[print(" ",o["name"],(o.get("metadata") or {}).get("size","(carpeta)")) for o in json.load(sys.stdin)]'
    done ;;
  pull)
    dir="${1:?carpeta de destino}"; mkdir -p "$dir"
    for a in $APPS; do
      curl -fsS "${H[@]}" "$STO/object/authenticated/apps/$a.html" -o "$dir/$a.html" && echo "bajada $a.html"
    done ;;
  push)
    [ $# -gt 0 ] || { echo "indica los archivos .html"; exit 1; }
    ts="$(date -u +%Y%m%dT%H%M%SZ)"
    for f in "$@"; do
      a="$(basename "$f" .html)"
      case " $APPS " in *" $a "*) ;; *) echo "nombre no válido: $f (usa: $APPS)"; exit 1 ;; esac
      head -c 200 "$f" | grep -qi '<!doctype html\|<html' || { echo "$f no parece HTML"; exit 1; }
      tmp="$(mktemp)"
      if curl -fsS "${H[@]}" "$STO/object/authenticated/apps/$a.html" -o "$tmp"; then
        curl -fsS "${H[@]}" -X POST "$STO/object/apps-backup/$a/$ts.html" \
          -H 'Content-Type: text/html; charset=utf-8' --data-binary @"$tmp" >/dev/null && echo "respaldo apps-backup/$a/$ts.html"
      fi
      rm -f "$tmp"
      curl -fsS "${H[@]}" -X POST "$STO/object/apps/$a.html" -H 'x-upsert: true' -H 'cache-control: no-store' \
        -H 'Content-Type: text/html; charset=utf-8' --data-binary @"$f" >/dev/null && echo "subida $a.html"
    done ;;
  *)
    sed -n '2,8p' "$0"; exit 1 ;;
esac
