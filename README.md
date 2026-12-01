# Gemelo Digital B-202

Explorador 3D de la unidad B-202 de la Compañía de Bomberos Voluntarios Jesús María N.º 202.

## Abrir el visor
Cuando GitHub Pages esté habilitado, abre:

**https://somerito.github.io/M202-1-3D/**

El archivo principal es `index.html`. El visor usa Three.js 0.180.0 y carga el motor desde jsDelivr.

## Ejecutar localmente
Requiere Python 3 y conexión a Internet para cargar Three.js.

**Windows**
```bat
python -m http.server 8000
```

**macOS / Linux**
```bash
python3 -m http.server 8000
```

Luego visita http://localhost:8000.

## Controles
- Arrastrar con el mouse: girar la unidad.
- Rueda: acercar o alejar.
- Puntos de vista: frontal, laterales, posterior y superior.
- Selección de zonas: cabina, casilleros, panel de bomba, parte posterior y techo.
- Captura de vista, giro automático y exportación GLB del modelo provisional.
- Galería con 11 fotografías de referencia de B-202.

## Publicar en GitHub Pages
1. Entra en **Settings → Pages**.
2. En **Build and deployment**, selecciona **GitHub Actions** como fuente.
3. El workflow `.github/workflows/deploy-pages.yml` publicará el contenido de la rama `main` automáticamente al recibir un push.

El flujo requiere los permisos `pages: write` e `id-token: write` definidos en el archivo de workflow.

## Estado y límites
Esta es una **reconstrucción exterior alpha**, no un modelo fotogramétrico ni un plano técnico. La geometría, proporciones y distribución de algunos elementos son aproximadas. No se deben asumir dimensiones, configuración de chasis ni equipamiento interior no confirmado por fotografías o mediciones.

El inventario real de casilleros se incorporará cuando se documenten sus interiores. La aplicación no sincroniza inventarios con un servidor: las fichas exportadas son archivos locales.

## Fotografías
El directorio `assets/fotos-referencia/` contiene 11 imágenes WebP optimizadas para la galería de la aplicación.

Publica el repositorio y las imágenes solamente si cuentas con autorización de la compañía. Evita agregar datos personales, códigos de acceso o detalles operativos sensibles.

## Versiones
- v1.1-alpha: visor exterior autónomo, panel de inspección, vistas, galería y exportación GLB.
- v0.5: prototipo anterior de geometría exterior.
