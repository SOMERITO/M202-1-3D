# Gemelo Digital B-202

Explorador 3D de la unidad B-202 de la Compañía de Bomberos Voluntarios Jesús María N.º 202.

## Abrir el visor
https://somerito.github.io/M202-1-3D/

El archivo principal es `index.html`. Usa Three.js 0.180.0 desde jsDelivr.

## Reconstrucción fotográfica v1.3
- Cabina de cuatro puertas con frente inclinado, parabrisas dividido, marcadores superiores, espejos y rotulación lateral.
- Tres persianas laterales por costado, con lamas finas y divisiones del cuerpo ajustadas a las fotos.
- Escudo y emblema del oso colocados en las persianas correspondientes del lado documentado.
- Panel de bomba proyectado desde la fotografía real del panel, con su marco y bordes de acero/diamante.
- Franja diamantada superior y escalón lateral corrido.
- Parrilla frontal perforada, conjuntos ópticos, matrícula roja, peldaño y parachoques cromado.
- Parte posterior con toldo, portón central, doble franja blanca, luces verticales, placas diamantadas y escalera lateral.
- Ruedas con llantas claras, orificios, tuercas y banda de rodadura.
- Conserva órbita, vistas predefinidas, selección de zonas, apertura visual de paneles, captura y exportación GLB.
- Galería con las 11 fotografías originales de referencia.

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
