#!/usr/bin/env python3
"""Quita del CSS las declaraciones que nunca pueden ganar (solo borra lo que es seguro).

Uso: python3 tools/limpiar_css.py [--aplicar]      (sin --aplicar solo cuenta)
Necesita tinycss2 (pip install tinycss2).

Los archivos se leen en el orden en que la página los carga (css/base.css y después
css/eclipse.css). Una declaración «propiedad: valor» de una regla se borra solo si, para
CADA selector de esa regla, hay otra declaración de la misma propiedad que siempre le gana,
pase lo que pase (cualquier página, estado o tamaño de pantalla):
  - con el mismo selector, más abajo, igual o más fuerte (!important), y sin @media o con
    el mismo @media; o
  - con el mismo selector precedido de html / body (más específico: gana aunque esté antes).
Un !important también le gana a una normal aunque esté antes.
No se toca nada dentro de @keyframes ni @font-face, ni se usa como «ganadora» una
declaración con algo que un navegador viejo podría no entender (svh, dvh, color-mix,
:has(), :is(), :where(), :focus-visible...), porque ahí la vieja hace de respaldo.
Las reglas que quedan vacías se borran enteras.
"""
import re, sys, os
import tinycss2

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
FILES = ["css/base.css", "css/eclipse.css"]
APLICAR = "--aplicar" in sys.argv

SH = {
    "font": {"font-family", "font-size", "font-weight", "font-style", "line-height", "font-variant", "font-stretch",
             "font-variant-caps", "font-variant-ligatures", "font-variant-numeric", "font-variant-east-asian", "font-kerning"},
    "margin": {"margin-top", "margin-right", "margin-bottom", "margin-left"},
    "padding": {"padding-top", "padding-right", "padding-bottom", "padding-left"},
    "inset": {"top", "right", "bottom", "left"},
    "gap": {"row-gap", "column-gap"},
    "overflow": {"overflow-x", "overflow-y"},
    "border-radius": {"border-top-left-radius", "border-top-right-radius", "border-bottom-right-radius", "border-bottom-left-radius"},
    "background": {"background-color", "background-image", "background-position", "background-size", "background-repeat",
                   "background-attachment", "background-origin", "background-clip"},
    "flex": {"flex-grow", "flex-shrink", "flex-basis"},
    "transition": {"transition-property", "transition-duration", "transition-timing-function", "transition-delay"},
    "animation": {"animation-name", "animation-duration", "animation-timing-function", "animation-delay",
                  "animation-iteration-count", "animation-direction", "animation-fill-mode", "animation-play-state"},
}
RIESGO_VAL = re.compile(r"\b\d*\.?\d+(svh|dvh|lvh|svw|dvw|lvw|cqw|cqh|cqi|cqb)\b|color-mix\(|oklch\(|oklab\(|\blch\(|\blab\(|light-dark\(|round\(", re.I)
RIESGO_SEL = re.compile(r":has\(|:is\(|:where\(|:focus-visible|::backdrop|:popover|@container", re.I)


def cubre(p_nueva, p_vieja):
    return p_nueva == p_vieja or p_vieja in SH.get(p_nueva, ())


def norm(s):
    return re.sub(r"\s+", " ", s.strip())


# Clases que el código pone en <html> y <body>. Un selector que podría apuntar a html o body
# no se compara con su versión «html …» / «body …», porque esa no los alcanza a ellos mismos.
EN = {"html": {"nointro"}, "body": {"agdon", "agon", "lock", "hascur", "hmon", "ixon"}}


def puede_ser(comp, tag):
    """¿Esta parte del selector (sin combinadores) podría coincidir con <html> o <body>?"""
    m = re.match(r"^([a-zA-Z][\w-]*|\*)?", comp)
    t = m.group(1) if m else None
    if t and t not in ("*", tag):
        return False
    if "#" in comp:
        return False
    cl = set(re.findall(r"\.([\w-]+)", re.sub(r":not\([^)]*\)", "", comp)))
    return cl <= EN[tag]


def equivalentes(s):
    """Selectores que siempre aplican cuando aplica s y son igual o más específicos."""
    eq = {(s, 0)}
    if re.match(r"^(html|body)\b", s):
        if s.startswith("body"):
            eq.add(("html " + s, 1))
        return eq
    comps = [c for c in re.split(r"\s*[ >+~]\s*", s) if c]
    html_ok = not any(puede_ser(c, "html") for c in comps)
    body_ok = html_ok and not any(puede_ser(c, "body") for c in comps)
    if html_ok:
        eq.add(("html " + s, 1))
    if body_ok:
        eq.add(("body " + s, 1))
        eq.add(("html body " + s, 1))
    return eq


def leer():
    decls, reglas = [], []
    orden = 0
    for f in FILES:
        src = open(os.path.join(ROOT, f), encoding="utf-8").read()
        lines = src.split("\n")
        offs = [0]
        for l in lines:
            offs.append(offs[-1] + len(l) + 1)

        def walk(rs, ctx):
            nonlocal orden
            for r in rs:
                if r.type == "qualified-rule":
                    sels = [norm(x) for x in tinycss2.serialize(r.prelude).split(",")]
                    ds = [d for d in tinycss2.parse_declaration_list(r.content, skip_comments=True, skip_whitespace=True) if d.type == "declaration"]
                    rid = len(reglas)
                    start = offs[r.source_line - 1] + r.source_column - 1
                    reglas.append({"f": f, "start": start, "sels": sels, "ds": ds, "ctx": ctx, "kill": set()})
                    for j, d in enumerate(ds):
                        decls.append({"r": rid, "j": j, "p": d.lower_name, "imp": d.important, "ctx": ctx, "n": orden,
                                      "val": tinycss2.serialize(d.value), "sels": sels})
                        orden += 1
                elif r.type == "at-rule" and r.content is not None and r.lower_at_keyword in ("media", "supports"):
                    walk(tinycss2.parse_rule_list(r.content, skip_comments=True, skip_whitespace=True),
                         ctx + "@" + r.lower_at_keyword + norm(tinycss2.serialize(r.prelude)) + ";")
        walk(tinycss2.parse_stylesheet(src, skip_comments=True, skip_whitespace=True), "")
    return decls, reglas


def muertas(decls):
    por_sel = {}
    for d in decls:
        for s in d["sels"]:
            por_sel.setdefault(s, []).append(d)
    out = []
    for d in decls:
        vivo = False
        for s in d["sels"]:
            gana = False
            for s2, mas in equivalentes(s):
                for o in por_sel.get(s2, ()):
                    if o is d or o["r"] == d["r"] or not cubre(o["p"], d["p"]):  # dentro de la misma regla puede ser un respaldo
                        continue
                    if o["ctx"] and o["ctx"] != d["ctx"]:
                        continue
                    if RIESGO_VAL.search(o["val"]) or any(RIESGO_SEL.search(x) for x in o["sels"]):
                        continue
                    if d["imp"] and not o["imp"]:
                        continue
                    if (o["imp"] and not d["imp"]) or mas or o["n"] > d["n"]:
                        gana = True
                        break
                if gana:
                    break
            if not gana:
                vivo = True
                break
        if not vivo:
            out.append(d)
    return out


def bloque(src, i):
    """Desde el inicio de una regla, devuelve (pos de '{', pos de '}' que la cierra)."""
    a = src.index("{", i)
    k, q = a + 1, None
    while True:
        c = src[k]
        if q:
            if c == "\\":
                k += 1
            elif c == q:
                q = None
        elif c in "\"'":
            q = c
        elif c == "}":
            return a, k
        k += 1


def main():
    decls, reglas = leer()
    m = muertas(decls)
    for d in m:
        reglas[d["r"]]["kill"].add(d["j"])
    total = len(decls)
    imp = sum(1 for d in m if d["imp"])
    vacias = sum(1 for r in reglas if r["kill"] and len(r["kill"]) == len(r["ds"]))
    print(f"{len(m)} de {total} declaraciones nunca pueden ganar ({imp} con !important); {vacias} reglas quedan vacías.")
    if not APLICAR:
        return
    for f in FILES:
        path = os.path.join(ROOT, f)
        src = open(path, encoding="utf-8").read()
        rs = sorted((r for r in reglas if r["f"] == f and r["kill"]), key=lambda r: -r["start"])
        for r in rs:
            a, b = bloque(src, r["start"])
            if len(r["kill"]) == len(r["ds"]):
                # regla entera fuera (y el salto de línea si queda sola en su línea)
                s0, s1 = r["start"], b + 1
                if (s0 == 0 or src[s0 - 1] == "\n") and s1 < len(src) and src[s1] == "\n":
                    s1 += 1
                src = src[:s0] + src[s1:]
            else:
                keep = [d for j, d in enumerate(r["ds"]) if j not in r["kill"]]
                body = ";".join(d.name + ":" + tinycss2.serialize(d.value).strip() + ("!important" if d.important else "") for d in keep)
                src = src[:a + 1] + body + src[b:]
        open(path, "w", encoding="utf-8").write(src)
        print("escrito", f)


if __name__ == "__main__":
    main()
