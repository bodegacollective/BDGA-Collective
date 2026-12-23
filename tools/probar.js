#!/usr/bin/env node
/* Prueba de la web completa: recorre todas las páginas en celular y escritorio, en modo claro
   y oscuro, anota los errores de JavaScript y toma una captura de cada una.

   Uso:
     python3 tools/servir.py 8000 &                 (o la carpeta dist: python3 tools/servir.py 8000 dist)
     node tools/probar.js base  http://localhost:8000 [carpeta]   guarda las capturas de referencia
     node tools/probar.js comparar http://localhost:8000 [carpeta] compara contra la referencia

   La carpeta por defecto es .pruebas/ (no se sube al repo). «comparar» termina con error si una
   página da errores de JavaScript o si su captura cambió más de lo tolerado, y deja la
   diferencia marcada en rojo en .pruebas/dif/.

   Para que dos pasadas den la misma imagen: animaciones y transiciones en cero, los lienzos
   WebGL ocultos (cambian con el tiempo), la hora fija y movimiento reducido.
   Necesita Playwright (npm i -D playwright, o el que ya trae el entorno). */
"use strict";
const { chromium } = require("playwright");
const fs = require("fs"), path = require("path");

const [modo, BASE = "http://localhost:8000", DIR0] = process.argv.slice(2);
if (!/^(base|comparar)$/.test(modo || "")) { console.log("Uso: node tools/probar.js base|comparar <url> [carpeta]"); process.exit(2) }
const DIR = path.resolve(DIR0 || ".pruebas");
const REF = path.join(DIR, "ref"), NUEVA = path.join(DIR, "nueva"), DIF = path.join(DIR, "dif");
const OUT = modo === "base" ? REF : NUEVA;
for (const d of [OUT].concat(modo === "comparar" ? [DIF] : [])) { fs.rmSync(d, { recursive: true, force: true }); fs.mkdirSync(d, { recursive: true }) }

/* Páginas. Las de un producto, rollo o evento se buscan en la propia web (las primeras). */
const FIJAS = ["", "shop", "cart", "checkout", "order", "account", "membership", "collective", "gallery", "interactive", "events", "legal/terms", "legal/privacy", "inventory", "no-existe"];
const VISTAS = [["cel", { width: 390, height: 844 }], ["esc", { width: 1440, height: 900 }]];
const TEMAS = ["light", "dark"];
const QUIETO = "*,*::before,*::after{animation-duration:0s!important;animation-delay:0s!important;transition-duration:0s!important;transition-delay:0s!important;caret-color:transparent!important}canvas{visibility:hidden!important}";

async function preparar(ctx, tema) {
  await ctx.addInitScript(t => {
    try { localStorage.setItem("bc-lang", "es"); localStorage.setItem("bc-theme", t); sessionStorage.setItem("bc-engine", "1") } catch (e) {}
  }, tema);
  await ctx.route(/cloudflareinsights|google-analytics/, r => r.abort());
}
async function quieta(p) {
  await p.addStyleTag({ content: QUIETO }).catch(() => {});
  await p.evaluate(async () => {
    if (window.introEnter) try { introEnter() } catch (e) {}
    await document.fonts.ready;
    const H = () => document.documentElement.scrollHeight;
    for (let y = 0; y < H(); y += 400) { scrollTo(0, y); await new Promise(r => setTimeout(r, 70)) }
    /* todas las fotos (también las diferidas, que ya empezaron a cargar al bajar) */
    await Promise.all([...document.images].filter(i => !i.complete).map(i => new Promise(r => { i.addEventListener("load", r); i.addEventListener("error", r); setTimeout(r, 8000) })));
    scrollTo(0, 0);
  });
  await p.waitForTimeout(700);
}

async function buscarDetalles(b) {
  const ctx = await b.newContext({ viewport: { width: 1440, height: 900 } }); await preparar(ctx, "dark");
  const p = await ctx.newPage(), out = [];
  await p.addInitScript(() => { try { sessionStorage.removeItem("bc-ag") } catch (e) {} });
  /* se abre el primer producto, rollo y evento como lo haría una persona, y se anota la dirección */
  for (const [ruta, sel] of [["shop", ".tile[data-id] >> visible=true"], ["gallery", "#collections [data-id] >> visible=true"], ["events", null]]) {
    try {
      await p.goto(BASE + "/" + ruta, { waitUntil: "networkidle" }); await p.waitForTimeout(1500);
      await p.evaluate(() => { if (window.introEnter) try { introEnter() } catch (e) {} }); await p.waitForTimeout(600);
      if (sel) { const l = p.locator(sel).first(); await l.scrollIntoViewIfNeeded({ timeout: 5000 }); await l.click({ timeout: 5000 }) } else await p.keyboard.press("Enter");
      await p.waitForTimeout(1200);
      const h = await p.evaluate(() => location.pathname.replace(/^\//, ""));
      if (h && h !== ruta) out.push(h);
    } catch (e) { console.log("(no se encontró un detalle en /" + ruta + ")") }
  }
  await ctx.close(); return out;
}

async function comparar(b, a, n) {
  const p = await b.newPage();
  const r = await p.evaluate(async ([a, n]) => {
    const im = src => new Promise(r => { const i = new Image(); i.onload = () => r(i); i.src = src });
    const A = await im(a), B = await im(n);
    if (A.width !== B.width || A.height !== B.height) return { tam: [A.width, A.height, B.width, B.height] };
    const c = document.createElement("canvas"); c.width = A.width; c.height = A.height; const g = c.getContext("2d", { willReadFrequently: true });
    g.drawImage(A, 0, 0); const da = g.getImageData(0, 0, c.width, c.height);
    g.drawImage(B, 0, 0); const db = g.getImageData(0, 0, c.width, c.height);
    let mal = 0; const o = g.createImageData(c.width, c.height);
    for (let i = 0; i < da.data.length; i += 4) {
      const d = Math.abs(da.data[i] - db.data[i]) + Math.abs(da.data[i + 1] - db.data[i + 1]) + Math.abs(da.data[i + 2] - db.data[i + 2]);
      const v = (db.data[i] + db.data[i + 1] + db.data[i + 2]) / 9;
      if (d > 60) { mal++; o.data[i] = 255; o.data[i + 1] = 0; o.data[i + 2] = 0 } else { o.data[i] = o.data[i + 1] = o.data[i + 2] = v }
      o.data[i + 3] = 255;
    }
    g.putImageData(o, 0, 0);
    return { mal, frac: mal / (c.width * c.height), dif: mal ? c.toDataURL("image/png") : null };
  }, ["data:image/png;base64," + fs.readFileSync(a).toString("base64"), "data:image/png;base64," + fs.readFileSync(n).toString("base64")]);
  await p.close(); return r;
}

(async () => {
  const b = await chromium.launch();
  const rutas = FIJAS.concat(await buscarDetalles(b));
  console.log("Páginas: " + rutas.map(r => "/" + r).join(" "));
  let fallas = 0;
  for (const [vn, vp] of VISTAS) for (const tema of TEMAS) {
    const ctx = await b.newContext({ viewport: vp, reducedMotion: "reduce", isMobile: vn === "cel", hasTouch: vn === "cel" });
    await preparar(ctx, tema);
    const p = await ctx.newPage();
    await p.clock.setFixedTime(new Date("2026-12-20T15:00:00-05:00"));
    let err = [];
    p.on("pageerror", e => err.push(e.message));
    p.on("console", m => { if (m.type() === "error" && !/Failed to load resource|net::ERR|status of 40[14]/.test(m.text())) err.push(m.text()) });
    /* archivos propios que no cargan (una imagen o un JS con la ruta mal) */
    p.on("response", r => { const u = r.url(); if (r.status() >= 400 && u.startsWith(BASE) && !/\/no-existe$/.test(u)) err.push(r.status() + " " + u.slice(BASE.length)) });
    for (const r of rutas) {
      err = [];
      const nombre = [vn, tema, (r || "home").replace(/[\/]/g, "_")].join("-") + ".png";
      try {
        await p.goto(BASE + "/" + r, { waitUntil: "networkidle", timeout: 30000 });
        await p.waitForTimeout(900); await quieta(p);
        await p.screenshot({ path: path.join(OUT, nombre), fullPage: true });
      } catch (e) { err.push("no cargó: " + e.message.split("\n")[0]) }
      let nota = "";
      if (modo === "comparar" && fs.existsSync(path.join(REF, nombre)) && fs.existsSync(path.join(OUT, nombre))) {
        const c = await comparar(b, path.join(REF, nombre), path.join(OUT, nombre));
        if (c.tam) { nota = "cambió el tamaño " + c.tam[0] + "×" + c.tam[1] + " → " + c.tam[2] + "×" + c.tam[3]; fallas++ }
        else if (c.frac > .002) { nota = "cambió " + (c.frac * 100).toFixed(2) + " % de la imagen"; fallas++; fs.writeFileSync(path.join(DIF, nombre), Buffer.from(c.dif.split(",")[1], "base64")) }
      }
      if (err.length) { fallas++; nota += (nota ? " · " : "") + "errores: " + [...new Set(err)].join(" | ").slice(0, 300) }
      console.log((nota ? "✗ " : "✓ ") + nombre + (nota ? "  " + nota : ""));
    }
    await ctx.close();
  }
  await b.close();
  if (modo === "base") console.log("Referencia guardada en " + REF);
  else console.log(fallas ? fallas + " problemas (diferencias en " + DIF + ")" : "Todo igual y sin errores.");
  process.exit(modo === "comparar" && fallas ? 1 : 0);
})();
