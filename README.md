# BDGA Studio

Estudio 3D de fotografía y cámara de Bodega, hecho con three.js. Funciona en el navegador, sin instalación.

## Abrirlo
- **GitHub Pages:** Settings → Pages → Branch `main` / `root`. Queda en `https://bodegacollective.github.io/BDGA-Studio/`.
- **En local:** el navegador no carga modelos desde `file://`, así que hay que servir la carpeta:
  `python -m http.server` y abrir `http://localhost:8000`.

## Estructura
- `index.html`: la app completa (HTML, CSS y JS en un solo archivo).
- `models/props/`: utilería, con 44 modelos `.glb` (texturas 2K) y una miniatura `.png` por modelo.

Los modelos 3D vienen de [Poly Haven](https://polyhaven.com) (CC0), salvo los personajes que se agregaron aparte.
