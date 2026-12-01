# Gemelo Digital B-202

Proyecto de reconstrucción 3D interactiva de la unidad B-202 de la Compañía de Bomberos Jesús María N.º 202.

> Estado: prototipo exterior v0.5. La geometría es aproximada y debe validarse con medidas y nuevas fotografías de la unidad.

## Funciones
- Visor 3D con órbita, zoom y vistas predefinidas.
- Selección de compartimentos y apertura virtual.
- Fichas para registrar inventario, notas y fotografías.
- Galería de fotografías de referencia.
- Guardado local y exportación/importación JSON.
- Exportación GLB del modelo exterior provisional.

## Ejecutar localmente
Requiere Python 3 y conexión a Internet para cargar Three.js desde jsDelivr.

En Windows, ejecuta `ABRIR_B202_WEB.bat`. En macOS/Linux:
```bash
python3 server.py
```

## Publicar con GitHub Pages
En **Settings → Pages**, selecciona **Deploy from a branch**, rama `main`, carpeta `/(root)`.

## Estructura
```text
index.html
src/main.js
src/styles.css
assets/fotos-referencia/
assets/calcomanias/
server.py
ABRIR_B202_WEB.bat
CAMBIOS_v0.5.md
```

## Privacidad
El proyecto incluye fotografías y emblemas de la unidad. Publica el repositorio como público únicamente si cuentas con autorización. No se debe registrar información sensible de la dotación o de seguridad operativa.

Los datos de inventario y las fotografías agregadas a las fichas se almacenan localmente en el navegador; no se sincronizan automáticamente con GitHub.

## Base técnica
Three.js 0.180.0, OrbitControls, GLTFExporter y módulos auxiliares cargados mediante import map.
