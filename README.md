# Gemelo Digital B-202 · v3.0 Geometría pura

Visor interactivo para el modelado tridimensional detallado de la unidad B-202 de la Compañía de Bomberos Voluntarios Jesús María N.º 202.

## Abrir el visor

https://somerito.github.io/M202-1-3D/

## Etapa actual: construir el vehículo en 3D

- Cabina Spartan Metro Star LFD de cuatro puertas, ancho nominal de cabina de 94 pulgadas (2,39 m), techo elevado, parabrisas dividido, puertas, vidrios, espejos y habitáculo.
- Bastidor tipo escalera con dos largueros galvanizados, travesaños, ejes, paquete de ballestas, amortiguadores, diferencial, árbol cardán, transmisión y bloque motor representados con geometría.
- Carrocería de equipos con tres accesos laterales de distinto ancho por costado, lamas 3D, guías, marcos, bisagras, bandejas interiores y apertura virtual.
- Arcos recortados para las ruedas traseras y delanteras, neumáticos radiales con banda de rodadura, llantas, cubos, pernos y labios de guardabarros.
- Panel de bomba construido pieza por pieza: carcasa de acero, cubierta superior, cortina de lona, controlador, manómetros, volantes, aspiración, descargas, palanca, drenajes y plataforma diamantada.
- Parte posterior con fondo de señalización, chevrones hechos con piezas 3D, dos cajas de acceso diamantadas, portón central, escalera en el extremo, luces, conexiones y plataforma.
- Letras y números del vehículo con geometría extruida; no se han aplicado fotografías ni calcomanías en esta etapa.
- Vistas frontal, posterior, superior, ambos laterales y órbita libre; inventario editable por acceso, guardado local, importación/exportación JSON y exportación GLB.

Las fotografías aportadas se utilizan solo como referencia visual en esta etapa. La fase de aplicación de calcomanías y texturas fotográficas se realizará después de aprobar la forma tridimensional.

## Corrección visual v3.0.1
- Las franjas reflectantes laterales y de cabina ahora son cintas planas, no cilindros.
- Retirados los pasamanos largos exteriores que no estaban justificados por las fotografías.
- Reducidos los diámetros de los perfiles posteriores, la escalera y los brazos de los espejos.
- Se mantiene el modelado detallado 3D de chasis, cabina, seis accesos laterales, panel de bomba, ruedas y conjunto posterior.

## Ejecutar localmente

Requiere Python 3 y conexión a Internet para Three.js y la fuente 3D. Desde esta carpeta ejecuta:

```bash
python3 -m http.server 8000
```

En Windows también funciona `python -m http.server 8000`. Luego abre `http://localhost:8000`.

## Base de referencia y precisión

El modelo parte del chasis Spartan Metro Star LFD y las referencias fotográficas de B-202. La cabina de 94 pulgadas (2,39 m) corresponde a la especificación de la familia Metro Star. La batalla y las cotas completas de esta unidad no se han medido, por lo que la escala longitudinal y algunas posiciones siguen siendo aproximadas. No es fotogrametría ni escaneo 3D.

Los interiores visibles son geometría de referencia, no un inventario confirmado. Las claves L1/L2/L3, R1/R2/R3 y B1 son etiquetas de trabajo para el registro, no una codificación oficial de la compañía.

## Despliegue

El workflow `.github/workflows/deploy-pages.yml` publica `main` mediante GitHub Pages. En **Settings → Pages**, la fuente debe ser **GitHub Actions**.

## Fase posterior de texturas

Solo después de validar la silueta, proporciones y ubicación de cada pieza se prepararán las calcomanías y las texturas fotográficas, rectificadas a sus superficies correspondientes.