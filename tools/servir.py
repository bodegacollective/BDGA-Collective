#!/usr/bin/env python3
"""Servidor local de la web, con las mismas reglas que Cloudflare Pages.

Uso: python3 tools/servir.py [puerto] [carpeta]   (por defecto 8000 y la raíz del repo) y abrir http://localhost:8000
     Con carpeta = dist sirve lo que arma build.sh, igual que Cloudflare.

Las direcciones de _redirects (/shop, /events/..., /gallery/...) se sirven con index.html,
igual que en el sitio publicado; lo que no existe da 404.html.
"""
import http.server, os, sys

REPO = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ROOT = os.path.join(REPO, sys.argv[2]) if len(sys.argv) > 2 else REPO
PORT = int(sys.argv[1]) if len(sys.argv) > 1 else 8000
RULES = [l.split()[0] for l in open(os.path.join(ROOT, "_redirects")) if l.strip() and not l.startswith("#")]


def es_ruta(p):
    for r in RULES:
        if (r.endswith("/*") and p.startswith(r[:-1])) or p == r:
            return True
    return False


class Web(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *a, **k):
        super().__init__(*a, directory=ROOT, **k)

    def log_message(self, *a):
        pass

    def do_GET(self):
        p = self.path.split("?")[0]
        if es_ruta(p):
            self.path = "/index.html"
        elif p != "/" and not os.path.exists(os.path.join(ROOT, p.lstrip("/"))):
            self.send_response(404)
            self.send_header("Content-Type", "text/html; charset=utf-8")
            self.end_headers()
            with open(os.path.join(ROOT, "404.html"), "rb") as f:
                self.wfile.write(f.read())
            return
        return super().do_GET()


if __name__ == "__main__":
    print("Bodega en http://localhost:%d" % PORT)
    http.server.ThreadingHTTPServer(("", PORT), Web).serve_forever()
