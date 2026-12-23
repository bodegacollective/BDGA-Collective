#!/usr/bin/env python3
"""Revisión rápida del repo (solo lee, no cambia nada).

Uso:  python3 tools/revisar.py

Busca:
  - funciones JS declaradas que nadie llama,
  - clases CSS que no aparecen en ningún HTML/JS,
  - animaciones (@keyframes) sin uso,
  - imágenes de img/ que no se usan y referencias a imágenes que faltan.
Es una ayuda: antes de borrar algo, confirmar que no se arma con texto
dinámico (por ejemplo "st-"+estado o "pat"+n).
"""
import os, re, subprocess, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
os.chdir(ROOT)
JS = ["js/bdga-app.js", "js/bdga-intro.js", "js/bdga-membership.js", "js/bdga-shop.js", "js/bdga-config.js", "js/bdga-ring.js", "js/bdga-faq.js", "js/bdga-agenda.js", "js/bdga-plans.js", "js/bdga-fx.js", "js/bdga-mercury.js", "js/bdga-home.js"]
CSS = ["css/base.css", "css/eclipse.css"]
# Clases que se arman con texto dinámico en el JS.
DINAMICAS = re.compile(r"^(st-|pat\d)")
# Galerías: img/rN-XX.jpg se generan con un bucle (ver COLL en index.html).
GALERIAS = {"r1": 40, "r2": 66, "r3": 36}

def read(p):
    with open(p, encoding="utf-8") as f:
        return f.read()

html = read("index.html")
styles = "".join(re.findall(r"<style>(.*?)</style>", html, re.S)) + "".join(read(p) for p in CSS)
code = re.sub(r"<style>.*?</style>", "", html, flags=re.S)
code = re.sub(r"base64,[A-Za-z0-9+/=]+", "", code)
code_sin_scan = re.sub(r'var SCAN_SEL="[^"]*"', "", code)
js = "".join(read(p) for p in JS)
todo = code_sin_scan + js + read("404.html")
problemas = 0

def usado(token, texto):
    return re.search(r"(?<![\w$-])" + re.escape(token) + r"(?![\w$-])", texto) is not None

# 1. Funciones sin uso
for nombre, src in [("index.html", code)] + [(p, read(p)) for p in JS]:
    fns = set(re.findall(r"function\s+([A-Za-z_$][\w$]*)\s*\(", src))
    # se cuenta en todo el código: una función de un archivo puede usarse desde otro
    muertas = sorted(f for f in fns if len(re.findall(r"(?<![\w$.])" + re.escape(f) + r"(?![\w$])", code + js)) <= 1)
    if muertas:
        problemas += len(muertas)
        print(f"[funciones sin uso] {nombre}: {', '.join(muertas)}")

# 2. Clases CSS sin uso
limpio = re.sub(r"/\*.*?\*/", "", styles, flags=re.S)
limpio = re.sub(r"url\([^)]*\)", "", limpio)
limpio = re.sub(r"\d*\.\d+", "", limpio)
clases = set(re.findall(r"\.(-?[A-Za-z_][\w-]*)", limpio))
muertas = sorted(c for c in clases if not DINAMICAS.match(c) and not usado(c, todo))
if muertas:
    problemas += len(muertas)
    print("[clases CSS sin uso] " + " ".join(muertas))

# 3. Animaciones sin uso
for k in re.findall(r"@keyframes\s+([\w-]+)", styles + js):
    if len(re.findall(r"(?<![\w-])" + re.escape(k) + r"(?![\w-])", styles + js)) <= 1:
        problemas += 1
        print(f"[animación sin uso] {k}")

# 4. Imágenes
imgs = subprocess.check_output(["git", "ls-files", "img"], text=True).split()
dinamicas = {f"img/{k}-{i:02d}.jpg" for k, n in GALERIAS.items() for i in range(1, n + 1)}
texto_img = html + js + read("404.html") + "".join(read(p) for p in CSS)
sin_uso = [f for f in imgs if f not in dinamicas and os.path.basename(f) not in texto_img]
faltan = sorted({m for m in re.findall(r"img/[\w.-]+\.(?:jpg|png|webp|svg)", texto_img) if not os.path.exists(m)}
                | {f for f in dinamicas if not os.path.exists(f)})
if sin_uso:
    problemas += len(sin_uso)
    print("[imágenes sin uso] " + " ".join(sin_uso))
if faltan:
    problemas += len(faltan)
    print("[imágenes que faltan] " + " ".join(faltan))

print("Todo limpio." if not problemas else f"{problemas} cosa(s) para revisar.")
sys.exit(1 if problemas else 0)
