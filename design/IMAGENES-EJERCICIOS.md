# Imágenes de los ejercicios de Entrena

Guía para incorporar poco a poco las fotografías generadas con IA a la biblioteca de ejercicios
(`train-catalog-data.js`, `train-library.js`). Las fichas sin foto muestran el icono de la categoría.

> **Estado (4-dic-2026): lotes P1 y P2 integrados en el código, sin publicar el P2.** 57 fichas con foto (52 propias y 5 que
> comparten la de otra; 16 fichas siguen con el icono de la categoría). P2: 29 fichas y 45 fotos; las fases admiten también
> `detalle-2` y `detalle-3` (agarres específicos). Copia previa al P2: `~/krux-backups/p2-imagenes-20261204-0155/` y etiqueta
> local `pre-imagenes-p2`. Fotos de origen: `~/krux-media/ejercicios/lote-p2/`. Convenciones vigentes, que sustituyen a lo que sigue sobre 480×480 y JPG:
> - Archivos en `assets/train/ex/`: `<id>.webp` (principal, 4:3, 1200×900), `<id>.<fase>.webp` (fases; 1:1 de 1024 o 4:3 según
>   la original) y `<id>.thumb.webp` (miniatura cuadrada de 360×360, solo de la principal).
> - El registro está en la tabla `MEDIA` al final de `train-catalog-data.js`: texto de cada foto, `focusY` (altura en % de lo
>   importante, para el banner de la sesión) y `from` cuando una ficha usa la foto de otra.
> - La atribución visible es «Imagen KRUX generada con IA».
> - Originales y versiones descartadas: `~/krux-media/ejercicios/` (no se tocan). Copia previa a la integración:
>   `~/krux-backups/p1-imagenes-20261203-1458/` y etiqueta local `pre-imagenes-p1`.
> - Las 11 fotos antiguas `assets/train/ex/*.jpg` siguen ahí sin registrar: solo las usa el modo entrenador, que deduce la ruta.

## Cómo se muestra una imagen

La app solo muestra una imagen si está **registrada en la ficha** y **verificada**. Nunca deduce una
ruta a partir del id del ejercicio, así que subir un archivo no basta: hay que registrarlo.

```js
media: {
  primaryMediaId: 'principal',
  items: [
    { id: 'principal', type: 'image', phase: 'principal', assetPath: 'assets/train/ex/remo-barra.webp',
      reviewStatus: 'verified', attribution: 'KRUX · imagen generada con IA', caption: '' },
    { id: 'inicio', type: 'image', phase: 'inicio', assetPath: 'assets/train/ex/remo-barra.inicio.webp',
      reviewStatus: 'verified', attribution: 'KRUX · imagen generada con IA', caption: 'Tronco a 45°, brazos estirados' },
    { id: 'final', type: 'image', phase: 'final', assetPath: 'assets/train/ex/remo-barra.final.webp',
      reviewStatus: 'verified', attribution: 'KRUX · imagen generada con IA', caption: 'Barra junto al abdomen' }
  ]
}
```

- `assetPath`: archivo empaquetado con la app, **solo** dentro de `assets/train/ex/`
  (`<id>.webp` para la principal, `<id>.<fase>.webp` para las fases). Se puede usar también
  `storagePath` (Firebase Storage) o `externalUrl` (https).
- `phase`: `principal` (tarjeta y cabecera de la ficha), `inicio`, `medio`, `final`, `detalle`
  (galería «Fases del movimiento» en la pestaña Técnica).
- `reviewStatus`: `pending` mientras no se haya revisado la ejecución; `verified` solo cuando una
  persona haya comprobado que la técnica que se ve es correcta. `rejected` la descarta.
- `attribution` es obligatoria para mostrarla.
- Si un archivo registrado no carga, la app lo retira y vuelve al icono: nunca rompe la ficha.
- Al cambiar una imagen, sube `contentVersion` de la ficha.

## Formato

- **Principal:** 4:3 horizontal, 1600 × 1200, WebP (calidad ~80) o JPG. La tarjeta la recorta en
  cuadrado al centro: deja el cuerpo completo dentro del cuadrado central, con margen.
- **Fases:** 1:1, 1200 × 1200.
- Peso orientativo: < 200 KB por imagen (la app funciona sin conexión y se empaqueta en el móvil).

## Dirección visual (todas las imágenes)

- El mismo modelo en todo el catálogo: hombre adulto, complexión atlética de escalador entrenado,
  pelo oscuro y rizado, ropa deportiva sencilla en tonos neutros (camiseta gris oscuro, pantalón
  corto negro), pies de gato o zapatillas según el ejercicio.
- Fotografía realista, no ilustración ni dibujo anatómico. Proporciones anatómicas reales.
- Mismo entorno: rocódromo interior con pared gris claro, suelo de caucho oscuro, luz suave y difusa
  lateral, sin logotipos ni marcas visibles.
- Cámara a la altura del pecho y en el ángulo que deje ver la técnica clave (de lado en remos,
  bisagras y fondos; de frente en dominadas; de tres cuartos en suspensiones).
- Cada imagen debe mostrar la ejecución correcta: hombros activos, espalda neutra, rodillas
  alineadas… según los «Errores frecuentes» de su ficha. Una imagen con técnica dudosa no se verifica.

## Imágenes que ya existen en `assets/train/ex/`

Hay 11 fotos anteriores (8 de Dedos y agarre y 3 de dominadas) que usa la vista por pestañas de
Entrena como fondo decorativo. **No están registradas en la biblioteca.** Revisión visual:

- Encajan con el modelo (hombre de pelo oscuro rizado) o son primeros planos de manos: block-pull,
  repeaters, suspension-lastrada, suspension-pasiva, dominada-estricta, dominada-lastrada,
  dominada-asistida, agarres-especificos y suspension-regleta.
- Muestran a otra persona (una mujer): **max-hang** y **suspension-asistida** → regenerar.
- **agarres-especificos.jpg y suspension-regleta.jpg son el mismo archivo** → hace falta una
  imagen propia para cada ficha.
- Son 480 × 480: sirven de referencia, pero conviene regenerarlas en el formato de arriba.
