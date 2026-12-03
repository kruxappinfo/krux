# Guía visual cerrada — fotografías de ejercicios de KRUX

Se aplica sin excepciones a todas las fotografías de la biblioteca de Entrena. Cada generación usa los bloques fijos de
esta guía (modelo, ropa, calzado, escenario, luz y exclusiones) y solo cambia el bloque «Ejercicio».
Inventario y nomenclatura: artefacto «Fotografías de Entrena» y `design/IMAGENES-EJERCICIOS.md`.
Prompts del lote P1: `design/PROMPTS-FOTOS-P1.md`.

## 1. Modelos de referencia (dos, alternando en el catálogo)
Las hojas oficiales son la fuente de verdad. Están en `~/krux-media/ejercicios/referencia-modelo/` (fuera del
repositorio): `originales/hoja-masculino.png` y `hoja-femenino.png`, y los recortes de identidad sin texto
(`masculino/` y `femenino/`) que se adjuntan a cada generación. Las infografías completas no se usan como imagen de la app.

**Modelo A (masculino)**
- Hombre mediterráneo de unos 30 años, piel clara-oliva, complexión atlética de escalador (espalda ancha y definida,
  antebrazos marcados, cintura estrecha, piernas delgadas y fuertes; no culturista).
- Pelo castaño oscuro con rizos definidos, medio-corto y con volumen arriba. Barba corta y cuidada (unos 5 mm), cejas
  pobladas, ojos marrones.

**Modelo B (femenino)**
- Mujer de unos 28 años, piel clara-oliva, complexión atlética y delgada (hombros y brazos definidos, cintura estrecha,
  piernas fuertes).
- Pelo castaño oscuro, largo y ondulado, siempre recogido en una coleta alta y ordenada, en la misma posición en todas
  las fotos. Cejas oscuras pobladas, ojos marrones, sin maquillaje visible.

**Reglas comunes**
- Expresión de concentración tranquila, nunca posando. Sin tatuajes, joyas ni reloj.
- **Una ficha, un modelo**: todas las fotos de una ficha (principal y fases) llevan el mismo.
- Reparto equilibrado entre A y B en todo el catálogo y en cada categoría. Los ejercicios que suelen ir seguidos en una
  sesión alternan entre ambos.
- La asignación de cada ficha la decide el equipo de KRUX (propuesta en `PROMPTS-FOTOS-P1.md`).

## 2. Ropa (igual en los dos modelos)
- Camiseta técnica **gris carbón** de manga corta, lisa y ajustada.
- Pantalón corto deportivo **negro**, liso: por encima de la rodilla (A) o ajustado por encima de la mitad del muslo (B).
- Calzado según el ejercicio:
  - pared y multipresa: pies de gato negros con un pequeño ribete amarillo, sin marca;
  - zona de entrenamiento: zapatillas gris oscuro sin logotipo;
  - movilidad y ejercicios de suelo: descalzo/a, **los dos pies** (sin zapatilla en uno solo).
- Sin marcas, logotipos, textos, rayas ni estampados.

## 3. Escenarios (dos, siempre los mismos)
- **A · Rocódromo**: pared de paneles gris claro con cuadrícula de tacos, presas de resina repartidas con colores
  saturados moderados (morado, verde, amarillo, azul turquesa y rosa) y suelo acolchado gris oscuro. Para pared,
  bloque y multipresa.
- **B · Zona de entrenamiento**: pared de hormigón gris cálido, suelo de caucho gris oscuro, rack negro mate con barra de
  dominadas lisa y esterilla **verde bosque** (#153E35) cuando se trabaja en el suelo. Para fuerza, core, movilidad y
  prevención.
- Accesorios permitidos, siempre lisos y sin marca: banco plano negro mate, paralelas bajas negras, goma elástica fina
  verde salvia, disco de lastre pequeño.
- Fondo despejado y algo desenfocado. Una sola persona. Sin espejos, pantallas, carteles ni marcas en el material.

## 4. Luz
- Luz natural suave desde un ventanal a la izquierda de la cámara (unos 5200 K), con relleno tenue en el lado contrario.
- Sombras suaves y definidas. Sin flash duro, contraluces, luces de colores ni humo.

## 5. Cámara y encuadre
- Equivalente a 50 mm (35 mm en planos generales de pared), f/4, a la altura del pecho, sin angulares que deformen.
- Ángulo según lo que haya que entender: **lateral** cuando importa la línea del cuerpo, **frontal** en dominadas y
  **tres cuartos** en suspensiones y movimientos en el suelo.
- Cuerpo entero dentro del **cuadrado central**, con aire alrededor (la miniatura recorta en cuadrado).
- Principal en 4:3 horizontal (se genera a 2048×1536); fases en 1:1 (2048×2048).
- Las fases de una ficha usan exactamente la misma cámara, escena y modelo que su principal.

## 6. Tratamiento
- Fotografía deportiva hiperrealista, sin aspecto de render ni de ilustración.
- Color natural ligeramente cálido, contraste medio, piel con textura real y grano fino de cámara. Sin viñeta ni filtros.

## 7. Exclusiones (en todas las generaciones)
Texto, letras, números, logotipos, marcas de agua, flechas (salvo la flecha de movimiento, ver más abajo), iconos, etiquetas, marcas de verificación, composiciones
tipo infografía o collage, otras personas, dedos de más o de menos, manos deformes, articulaciones imposibles, material
flotando, tatuajes, joyas, ropa de colores, estilo ilustración, 3D o anime.

**Excepción: flecha de movimiento (decisión del 3-dic-2026).** En las fotos donde una sola imagen no explica el gesto se
dibuja **una** flecha sobre la foto (en el calentamiento, dos, una por mano). Es lo único gráfico permitido: línea blanca fina
(unos 4 px a 1024 px de ancho), opacidad cercana al 85 %, punta simple, sin texto, números, sombra ni brillo, y sin cubrir
cara, manos ni pies. Solo en la imagen principal; las fases no la llevan. Fotos con flecha: calentamiento progresivo, movilidad
torácica, cambios de centro de gravedad, cambios de apoyo, movimientos de contacto y práctica de reposos. Cada una trae su
instrucción en `PROMPTS-FOTOS-P1.md`. Sin flecha en el resto salvo decisión expresa.

## 8. Control de cada imagen (revisión flexible, acordada tras la prueba)
Basta con una orientación: son muchas imágenes. Se miran tres cosas:
1. **Misma persona:** es el modelo asignado y se parece a su referencia (rizos y barba en A, coleta en B).
2. **Escena coherente:** ropa, calzado, escenario y luz son los de esta guía, y no hay texto ni logotipo.
3. **Técnica reconocible:** la imagen representa el ejercicio **tal como lo describe su ficha**. La ficha manda: nunca se
   cambia su técnica ni su texto para adaptarlos a una foto.

Los detalles finos (talones, centímetros, un codo algo abierto) se dejan pasar. Solo se repite una imagen por un error
importante: otra persona, una postura que no es el ejercicio, anatomía imposible o texto/logotipo. En las fases, además,
la persona, la escena y la cámara deben ser las de la principal. Si falla la identidad en varias imágenes de una tanda,
se ajustan las referencias antes de seguir.

## 9. Producción (con ChatGPT, por tandas)
- Un chat por tanda (`design/PROMPTS-FOTOS-P1.md`, material en `~/krux-media/ejercicios/lote-p1/`). Se adjuntan los
  recortes de identidad del modelo **y una foto ya aprobada del mismo modelo** (fija persona, ropa y luz; se ignora su pose).
- Primer mensaje: encabezado de la tanda (modelo, ropa, luz y reglas) más la primera imagen. Después, un bloque corto por
  imagen. Una imagen por mensaje.
- Las fases se piden como **edición de la principal en el mismo chat**, no generando desde cero.
- ChatGPT no genera 4:3: principales en 3:2 (1536×1024) y fases en 1:1 (1024×1024); se recortan a 4:3 al integrar.
- Cada imagen deja al menos un 10 % de espacio libre sobre el sujeto y bajo sus pies.
- Si las piernas están en el suelo, la cámara va elevada para que se vean las dos.
- Los originales se guardan en la carpeta `generadas/` de cada tanda con el nombre de destino.

## 10. Observaciones sobre las hojas de referencia (revisión del 3-dic-2026)
Lo que las hojas muestran y los prompts corrigen o vigilan:
- **Hoja femenina, movilidad de caderas:** un pie lleva zapatilla y el otro va descalzo. Los prompts exigen los dos pies descalzos.
- **Posición 90/90 (ambas hojas):** parece más una postura sentada con las piernas dobladas que un 90/90 limpio. Los
  prompts describen la dirección de cada tibia y se comprueba en cada candidata.
- **Equilibrio en pared (ambas hojas):** palmas planas sobre la pared por encima de la cabeza y rodilla alta. No coincide
  con el inventario (poco peso en las manos, una mano suelta); los prompts siguen el inventario.
- **Dominada, inicio (ambas hojas):** los hombros parecen subidos (colgado pasivo). Se pide colgado activo.
- **Resolución:** los recortes de identidad miden entre 225 y 488 píxeles de ancho. Convendría la hoja en mayor
  resolución si existe.
- **Hoja masculina:** solo tiene cuerpo de frente y de espalda, sin perfil; en los planos laterales del modelo A hay más
  riesgo de variación.
