# Gemelo Digital M202-1 (B-202) · v3.2

Visor interactivo 3D de la autobomba **M202-1** (placa `EUD-536`) de la Compañía de Bomberos Voluntarios **Jesús María N.º 202** — chasis Spartan Metro Star LFD / carrocería Legend Series.

## Abrir el visor

https://somerito.github.io/M202-1-3D/

## Novedades de la versión v3.2

- **Cierre directo e intuitivo de puertas y persianas:**
  - Hacer clic nuevamente en una puerta abierta en **3D** o en su botón de la **lista izquierda** la cierra de inmediato (*toggle*).
  - Botón rápido de **Abrir/Cerrar persiana o puerta** visible arriba en la ficha derecha sin necesidad de hacer scroll (footer sticky que no tapa controles).
  - Botón **Cerrar puertas** en la barra superior para cerrar todos los accesos y plegar la escalera de una sola vez.
  - Indicador visual verde (`is-open`) en la lista izquierda mostrando qué puertas están abiertas.
- **Ruedas reales sin metal sobresaliente:**
  - Eje delantero con aro blanco convexo, 10 orificios de ventilación y tuercas cromadas **contenidas dentro de la cabina**.
  - Eje trasero con **doble neumático real** y aro blanco **cóncavo profundo (*deep-dish*)** contenido dentro de la carrocería.
  - Guardabarros cromados (*fenderettes*) ajustados al ras de cabina y carrocería.
- **Sin recortes ni superposiciones (clipping):**
  - Compartimentos `LC`/`RC` (`11`) separados limpiamente del rótulo `JESÚS MARÍA 202`.
  - Franja reflectante blanca **100 % horizontal y recta** (integrada en puertas `LC`/`RC` y lamas bajas de `L2`/`R2`).
  - Estribo delantero separado de la rueda delantera y escalón del panel de bomba ajustado.
  - Parrilla frontal sin ranuras detrás de la placa `EUD-536` y eslinga roja del malacate pegada al parachoques con gancho metálico.
  - Zona posterior limpia: `BL`/`BR`, manguera guinda, soportes cromados y placa `EUD-536` sin cruzar los pilotos ni los marcos.
  - Ocultamiento direccional automático de etiquetas 3D según el ángulo de cámara.
- **Stickers vectoriales HD y mascota del Oso `JM 202`:**
  - **Oso `JM 202`** en alta resolución en ambas persianas traseras (`L2` y `R2`), mapeado UV **lama por lama** para que suba y se enrolle con la persiana.
  - **Escudo heráldico B-202** en los paños fijos delanteros, **escudo circular CGBVP** en las puertas delanteras, rótulos **`JESÚS MARÍA` / `202`** con tramado panal reflectante dorado, número **`202`** reflectante en `B1` (enrollable por lamas), placas oficiales **`PERÚ / EUD-536`**, stickers **`SPARTAN LEGEND SERIES`** y **`PERÚ — PROGRESO PARA TODOS`** en el panel de bomba, `CBP-1284`, `11`, `MAQ 202-1` y `202` frontal/parabrisas.
- **6 conos de seguridad apilados** en la esquina posterior izquierda con doble banda reflectante.
- **Escalera trasera plegable interactiva:** tramo superior fijo, bisagras laterales y tramo inferior plegado que se despliega suavemente hasta el suelo al hacer clic sobre ella o mediante el botón **Desplegar escalera**.

## Ejecutar localmente

Requiere Python 3 y conexión a Internet para Three.js y la fuente 3D. Desde esta carpeta ejecuta:

```bash
python3 -m http.server 8000
```

En Windows también funciona `python -m http.server 8000`. Luego abre `http://localhost:8000`.

## Despliegue

El workflow `.github/workflows/deploy-pages.yml` publica `main` mediante GitHub Pages. En **Settings → Pages**, la fuente debe ser **GitHub Actions**.