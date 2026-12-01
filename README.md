# Gemelo Digital B-202

Explorador 3D de la unidad B-202 de la Compañía de Bomberos Voluntarios Jesús María N.º 202.

## Abrir el visor
https://somerito.github.io/M202-1-3D/

El archivo principal es `index.html`. Usa Three.js 0.180.0 desde jsDelivr.

## Modelo estructural + texturas fotográficas v2.0
- Base de chasis tipo escalera: dos largueros, travesaños, dos ejes, ballestas y amortiguadores representados como geometría 3D.
- Cabina Spartan Metro Star LFD de ancho nominal 94 pulgadas (2,39 m), con techo elevado; el perfil exterior se reconstruye mediante geometría extruida.
- Carrocería Legend Series con dos grandes persianas por costado, base, perfiles superiores y estribos metálicos.
- Fotografías originales rectificadas y proyectadas sobre las caras laterales de carrocería, ambos costados de la cabina, panel de bomba, frontal y parte posterior.
- El panel de bomba conserva los manómetros, controles, rótulos y salidas visibles en la fotografía original.
- La parrilla, los grupos ópticos, el registro frontal, el chevrón posterior, el número 202 y los detalles de las superficies visibles conservan la apariencia documentada en las imágenes.
- Cuatro ruedas visibles sobre dos ejes, con neumáticos, llantas, cubos, tuercas y guardabarros 3D.
- Mantiene órbita libre, vistas predefinidas, selección de zonas, captura y exportación GLB.
- La galería pública de referencia fue retirada: las fotos ahora se usan como texturas del propio modelo.

**Base de configuración:** Spartan Metro Star Legend Series, cabina LFD elevada 10 pulgadas según la documentación de referencia del proyecto. La batalla exacta y las cotas completas de la unidad todavía requieren medición directa.
## Ejecutar localmente
Requiere Python 3 y conexión a Internet para descargar Three.js.

```bash
python -m http.server 8000
```
En Windows también puedes ejecutar `python -m http.server 8000`. Luego abre http://localhost:8000.

## Publicación
El workflow `.github/workflows/deploy-pages.yml` publica el contenido de `main` mediante GitHub Pages. En **Settings → Pages → Build and deployment**, la fuente debe ser **GitHub Actions**.

## Estado y límites
Es una reconstrucción exterior basada en fotografías, no fotogrametría ni plano técnico. Las dimensiones y algunas formas siguen siendo aproximadas. No se debe asumir equipamiento interior, especificaciones ocultas o medidas no verificadas. El panel de bomba y ciertos detalles menores son aproximaciones que requieren fotografías más claras.

El inventario de casilleros se completará después de documentar sus interiores. Los registros del visor se guardan localmente en el navegador y pueden exportarse como JSON.

## Fotografías y privacidad
Publica las fotografías solo con autorización de la compañía. Evita incorporar datos personales, credenciales o información operativa sensible.
