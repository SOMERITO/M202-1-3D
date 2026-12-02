# Gemelo Digital M202-1 (B-202) · v3.1

Visor interactivo 3D de la autobomba **M202-1** (placa `EUD-536`) de la Compañía de Bomberos Voluntarios **Jesús María N.º 202** — chasis Spartan Metro Star LFD / carrocería Legend Series.

## Abrir el visor

https://somerito.github.io/M202-1-3D/

## Novedades de la versión v3.1 (Geometría real M202-1)

- **Corrección de textos 3D en Three.js r180:** se corrigió el parámetro `depth` en `TextGeometry` (que causaba extrusiones de 50 m) y las orientaciones de rotación (`SPARTAN`, `LEGEND SERIES`, `PERU`, `EUD-536`, `JESUS MARIA`, `202`, `CBP-1284`).
- **Cabina Spartan Metro Star fiel a las fotografías:** techo escalonado (cabina delantera baja con barra de luces Whelen translúcida y techo trasero elevado para tripulación), parabrisas panorámico dividido, barra LED central en la parrilla, placa frontal integrada y parachoques extendido con malacate, eslinga roja con gancho, bocina/sirena empotradas y reflectores laterales.
- **Distribución real de compartimentos (9 accesos interactivos):**
  - **2 persianas enrollables por costado** (`L1`/`R1` de media altura sobre el eje trasero y `L2`/`R2` de altura completa detrás de la rueda), más paño fijo delantero con escudo B-202 y rótulo `CBP-1284`.
  - **2 compartimentos bajos de cabina** (`LC` y `RC`, marcados `11` bajo la puerta de tripulación) con apertura abatible con bisagra.
  - **Conjunto posterior real:** persiana central `B1` (`202`), 2 gabinetes verticales diamantados (`BL` y `BR`) abatibles con bisagra, chevrones reflectantes en `^`, barra LED trasera, manguera guinda conectada desde la cama superior a la toma posterior, escalera izquierda y pila de conos naranjas.
- **Animación realista de apertura:** las persianas enrollables (`L1`, `L2`, `R1`, `R2`, `B1`) suben verticalmente lama por lama ocultándose en el tambor superior; los gabinetes diamantados y puertas bajas de cabina giran sobre sus bisagras.
- **Módulo de bomba Legend Series completo:** panel principal del lado conductor (lona roja, puerta diamantada `SPARTAN LEGEND SERIES / PERU`, gobernador digital, 6 manómetros, etiquetas de color, descargas, succión maestra de 6", palanca, 5 drenajes y mástil telescópico de iluminación) y cara del lado acompañante cerrada/detallada.

## Ejecutar localmente

Requiere Python 3 y conexión a Internet para Three.js y la fuente 3D. Desde esta carpeta ejecuta:

```bash
python3 -m http.server 8000
```

En Windows también funciona `python -m http.server 8000`. Luego abre `http://localhost:8000`.

## Despliegue

El workflow `.github/workflows/deploy-pages.yml` publica `main` mediante GitHub Pages. En **Settings → Pages**, la fuente debe ser **GitHub Actions**.

## Próxima fase: equipamiento interior y aprendizaje

Con la silueta exterior y los 9 accesos validados, la siguiente etapa incorporará herramientas 3D dentro de cada bandeja y un modo de práctica/autoevaluación para memorizar la ubicación exacta de cada equipo en la máquina M202-1.
