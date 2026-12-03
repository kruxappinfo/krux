# Prompts de producción — lote P1 (versión 2)

Versión revisada tras la prueba de 3 ejercicios. Sustituye a la primera. Se generan con ChatGPT, en 6 tandas. Material: `~/krux-media/ejercicios/lote-p1/<tanda>/referencias/` (lo que se adjunta) y `generadas/` (donde se guarda lo generado). Página con botones de copiar: artefacto «Prompts de fotos P1».

## Criterio de revisión (flexible)

Solo se mira: **1)** que sea la misma persona, **2)** que la escena y la ropa sean coherentes con la guía y **3)** que la técnica sea reconocible. Los detalles finos (talones, centímetros, un codo algo abierto) se dejan pasar. Se repite una imagen únicamente por un error importante: otra persona, una postura que no es el ejercicio, anatomía imposible o texto/logotipo.

## Qué se aplicó de la prueba

- Cada imagen deja al menos un 10 % de espacio libre sobre el sujeto y bajo sus pies.
- Cada tanda se adjunta con las referencias de identidad **y una foto ya aprobada del mismo modelo** (identidad, ropa y luz; la pose se ignora).
- Un mensaje de encabezado por tanda (modelo, ropa, luz y reglas) y después un bloque corto por imagen: menos texto y más consistencia.
- Las fases se piden como **edición de la principal** en el mismo chat.
- Las posturas con piernas en el suelo llevan la cámara elevada, para que se vean las dos piernas.
- ChatGPT no genera 4:3: principales en 3:2 (1536×1024) y fases en 1:1 (1024×1024); se recortan a 4:3 al integrar.

**Movilidad de caderas:** la foto representa la técnica de la ficha (cuadrupedia con la rodilla abierta hacia fuera, con control y sin forzar). El 90/90 de la prueba no se usa para esta ficha; sirve solo como referencia del modelo B.

**Calentamiento progresivo:** círculos de brazos, como dice la ficha (el prompt anterior usaba una goma).

**Flechas de movimiento:** en las fotos donde una sola imagen no explica el gesto (círculos de brazos, rotación torácica, cambio de cadera, cambio de apoyo, toque de presa y sacudida en el reposo) se dibuja **una** flecha blanca fina sobre la foto. Es lo único gráfico permitido y su estilo está en el bloque de cada imagen. Las fases no llevan flecha. Fotos con flecha: `calentamiento-progresivo`, `movilidad-toracica`, `cambios-centro-gravedad`, `cambios-apoyo`, `movimientos-contacto`, `control-hombro`, `practica-reposos`.

**Equilibrio en pared** ya está generada en la prueba (`equilibrio-pared.v2.png`) y no entra en las tandas.

## Tandas

| Tanda | Modelo | Fichas | Imágenes |
|---|---|---|---|
| T1 · Modelo B · suelo y de pie | B | 5 | 5 |
| T2 · Modelo B · barra y calentamiento | B | 2 | 4 |
| T3 · Modelo B · pared | B | 4 | 6 |
| T4 · Modelo A · suelo | A | 5 | 5 |
| T5 · Modelo A · hombro y multipresa | A | 2 | 4 |
| T6 · Modelo A · pared | A | 3 | 3 |

## T1 · Modelo B · suelo y de pie

Incluye la repetición de movilidad de caderas, ahora con la técnica de la ficha.

**Adjuntar en el chat, por este orden** (carpeta `~/krux-media/ejercicios/lote-p1/T1-modelo-B-suelo-y-de-pie/referencias/`):

1. `1-rostros-tres-vistas.png` — rostro en tres vistas
2. `2-cuerpo-frente-perfil-espalda.png` — cuerpo entero de frente, perfil y espalda
3. `3-foto-aprobada-movilidad-caderas.v2.png` — foto ya aprobada de la prueba (solo identidad, ropa y luz; se ignora la pose)

**Mensaje 1** = encabezado + primera imagen (o el «completo» de esa imagen). Las siguientes: solo el bloque de la imagen.

### Encabezado

```text
I am attaching 3 reference images of ONE person, "Model B": image 1 = three views of her face (front, three-quarter, profile), image 2 = full body from the front, the side and the back, image 3 = an already approved photograph of her in this training area: match her look, outfit, lighting and photographic style, but ignore its pose. This chat is a series of photographs of exactly this same woman: same face, same long dark-brown wavy hair tied in a neat high ponytail, same lean athletic build. She must be clearly recognizable as the same person in every image, not a lookalike. Use the references only for her identity and clothing; ignore their gray backgrounds and their layouts.

Outfit in every image: plain charcoal-gray fitted technical short-sleeve t-shirt with a round neck and plain black fitted athletic shorts above mid-thigh; no logos, text, stripes or prints; no jewelry or watch.

Lighting and finish in every image: soft natural window light from camera-left (about 5200 K) with a gentle fill from the other side, soft defined shadows, no flash, no backlight, no colored light. Hyper-realistic sports photography, natural slightly warm color, medium contrast, real skin texture with fine camera grain, no plastic skin, no filters, no vignette. Calm, focused expression, never posing for the camera.

Rules for every image: one image per message; the whole subject (including hands and feet) stays inside the frame with at least 10% empty space above the top of the subject and below the lowest part of it. Do not include: text, letters, numbers, logos, brand marks, watermarks, arrows (except the single movement arrow when a photo's block explicitly asks for it), icons, labels, captions, infographic layout, collage, other people, extra or missing fingers, deformed hands or feet, impossible joints, tattoos, jewelry, watch, colored clothing, illustration, 3D render.
```

### Movilidad de caderas — Movilidad

**`movilidad-caderas.png`** · principal · 3:2 · Tres cuartos frontal elevado, cuerpo entero en el suelo

- Qué debe verse: Cuadrupedia con una rodilla abierta hacia fuera; pelvis nivelada (técnica de la ficha).
- Revisión rápida: Cuadrupedia con una rodilla elevada hacia el lado (unos 90° de rodilla). Pelvis y tronco sin girar; gesto suave, sin forzar. Los dos pies descalzos.

```text
NEW PHOTOGRAPH (same person and style as defined above): a quadruped hip-opening drill: from all fours, one knee is opened out to the side with control.

Footwear: BAREFOOT: both feet completely bare, no shoes, no socks and no sneaker on either foot.
Setting: training area; warm-gray concrete-look wall, dark-gray rubber floor, a matte-black steel power rack with perforated uprights and a plain matte-black pull-up bar; uncluttered, softly out-of-focus background; no other people. A forest-green (#153E35) exercise mat on the floor whenever the exercise is done on the floor. Allowed props, always plain and unbranded: matte-black flat bench, low black parallettes.
Camera: three-quarter front view from her left, camera raised to about 1.3 m and tilted down about 25 degrees, 50 mm lens look, so that her pelvis, both thighs and the lifted knee are clearly visible. Her whole body and the whole mat are in frame, centered.
Execution (biomechanically exact; "right" and "left" are HER right and left):
- On the green exercise mat in a quadruped (all-fours) position: both hands flat on the mat directly under the shoulders with straight arms; the supporting right knee directly under the right hip, on the mat.
- Her LEFT hip is opened: the left knee is lifted out to the side to about hip height, bent at about 90 degrees, with the shin pointing straight back and parallel to the floor and the foot relaxed (a fire-hydrant style hip opening). The movement is controlled and gentle, not forced to the end of the range.
- The pelvis stays level and square to the mat: it does NOT tilt or rotate toward the lifted side. Back flat and neutral; the torso does not lean or twist.
- Head neutral, gaze on the mat a little ahead of her hands. Calm and relaxed.
- It must NOT look like a child's pose, a seated position, a lunge or a yoga pose.
Also avoid: child's pose, sitting, lunge, twisted torso, shoes or socks.

Format: landscape 3:2 (1536x1024). Keep the whole subject inside the central 4:3 area, because I will crop to 4:3, and leave at least 10% empty space above the top of the subject and below the lowest part of it.
```

### Movilidad de tobillos — Movilidad

**`movilidad-tobillos.png`** · principal · 3:2 · Lateral, de la cintura a los pies (pierna delantera en el centro)

- Qué debe verse: Rodilla hacia la pared sin levantar el talón.
- Revisión rápida: Talón delantero apoyado en el suelo. Rodilla hacia la pared, sin caer hacia dentro. Tronco erguido.

```text
NEW PHOTOGRAPH (same person and style as defined above): knee-to-wall ankle mobility drill.

Footwear: BAREFOOT: both feet completely bare, no shoes, no socks and no sneaker on either foot.
Setting: training area; warm-gray concrete-look wall, dark-gray rubber floor, a matte-black steel power rack with perforated uprights and a plain matte-black pull-up bar; uncluttered, softly out-of-focus background; no other people. A forest-green (#153E35) exercise mat on the floor whenever the exercise is done on the floor. Allowed props, always plain and unbranded: matte-black flat bench, low black parallettes.
Camera: strict side view, camera at about knee height, about 3 m away, 50 mm lens look, framed from mid-torso to the feet so that the front leg fills the center of the frame.
Execution (biomechanically exact; "right" and "left" are HER right and left):
- She stands facing the warm-gray wall with the front foot flat on the floor, toes pointing straight at the wall and about one hand-width from it; the HEEL stays firmly on the floor.
- The front knee drives forward over the second toe until it almost touches the wall; it does not cave inward.
- The back foot is a step behind. Torso upright; both hands rest on the wall at chest height for balance only.
Also avoid: heel lifted, knee collapsing inward.

Format: landscape 3:2 (1536x1024). Keep the whole subject inside the central 4:3 area, because I will crop to 4:3, and leave at least 10% empty space above the top of the subject and below the lowest part of it.
```

### Hollow body — Core

**`hollow-body.png`** · principal · 3:2 · Lateral, cuerpo entero, tumbada en el suelo

- Qué debe verse: Hollow: lumbar pegada al suelo, hombros y piernas elevados.
- Revisión rápida: Zona lumbar pegada al suelo, sin hueco. Hombros y piernas elevados, piernas rectas. Cuello sin tensión.

```text
NEW PHOTOGRAPH (same person and style as defined above): hollow body hold.

Footwear: BAREFOOT: both feet completely bare, no shoes, no socks and no sneaker on either foot.
Setting: training area; warm-gray concrete-look wall, dark-gray rubber floor, a matte-black steel power rack with perforated uprights and a plain matte-black pull-up bar; uncluttered, softly out-of-focus background; no other people. A forest-green (#153E35) exercise mat on the floor whenever the exercise is done on the floor. Allowed props, always plain and unbranded: matte-black flat bench, low black parallettes.
Camera: strict side view, camera at about 0.5 m height, about 3 m away, 50 mm lens look. Her whole body and the whole mat are in frame, centered.
Execution (biomechanically exact; "right" and "left" are HER right and left):
- She lies on her back on the green exercise mat with the lower back pressed flat into the mat (no gap under it).
- Shoulders and legs are lifted off the floor; arms extended overhead beside the ears; legs straight and together, raised about 30 degrees from the floor, toes pointed.
- Ribs pulled down, chin slightly tucked; the body forms a shallow dish shape. No neck strain.
Also avoid: arched lower back with a gap, bent knees, legs too high.

Format: landscape 3:2 (1536x1024). Keep the whole subject inside the central 4:3 area, because I will crop to 4:3, and leave at least 10% empty space above the top of the subject and below the lowest part of it.
```

### Sentadilla búlgara — Piernas

**`sentadilla-bulgara.png`** · principal · 3:2 · Lateral, cuerpo entero

- Qué debe verse: Fase baja con el pie trasero sobre el banco, sin carga.
- Revisión rápida: Pie delantero lo bastante adelantado; talón apoyado. Rodilla alineada con el pie; tronco erguido.

```text
NEW PHOTOGRAPH (same person and style as defined above): Bulgarian split squat without weights, captured at the bottom.

Footwear: plain dark-gray training sneakers, no logos.
Setting: training area; warm-gray concrete-look wall, dark-gray rubber floor, a matte-black steel power rack with perforated uprights and a plain matte-black pull-up bar; uncluttered, softly out-of-focus background; no other people. A forest-green (#153E35) exercise mat on the floor whenever the exercise is done on the floor. Allowed props, always plain and unbranded: matte-black flat bench, low black parallettes.
Camera: strict side view, camera at standing chest height, about 3.5 m away, 50 mm lens look, whole body and the bench in frame, centered.
Execution (biomechanically exact; "right" and "left" are HER right and left):
- The rear foot rests with the laces on a plain matte-black flat bench behind her; the front foot is planted about two foot-lengths ahead of the bench with the heel flat.
- Front thigh approximately parallel to the floor; front knee in line with the second toe and not collapsing inward; torso upright with a slight forward lean; hips level; hands held at the chest. No weights.
Also avoid: front foot too close to the bench, knee collapsing inward, weights.

Format: landscape 3:2 (1536x1024). Keep the whole subject inside the central 4:3 area, because I will crop to 4:3, and leave at least 10% empty space above the top of the subject and below the lowest part of it.
```

### Acondicionamiento cardiovascular — Resistencia

**`acondicionamiento-cardio.png`** · principal · 3:2 · Lateral, cuerpo entero

- Qué debe verse: Carrera suave y relajada (imagen genérica del ejercicio).
- Revisión rápida: Tronco erguido y hombros relajados. Zancada corta, aspecto de ritmo suave.

```text
NEW PHOTOGRAPH (same person and style as defined above): an easy jog at a conversational pace, mid-stride.

Footwear: plain dark-gray training sneakers, no logos.
Setting: training area; warm-gray concrete-look wall, dark-gray rubber floor, a matte-black steel power rack with perforated uprights and a plain matte-black pull-up bar; uncluttered, softly out-of-focus background; no other people. A forest-green (#153E35) exercise mat on the floor whenever the exercise is done on the floor. Allowed props, always plain and unbranded: matte-black flat bench, low black parallettes.
Camera: strict side view, camera at standing chest height, about 4 m away, 50 mm lens look, her whole body mid-stride in the open training area (no treadmill).
Execution (biomechanically exact; "right" and "left" are HER right and left):
- Upright posture with a very slight forward lean, relaxed shoulders, arms bent about 90 degrees swinging close to the body, a short stride with the foot landing under the hips, gaze forward.
- Calm, breathing easily, no strain; it must look like an easy run, not a sprint.
Also avoid: overstriding, sprinting, treadmill display.

Format: landscape 3:2 (1536x1024). Keep the whole subject inside the central 4:3 area, because I will crop to 4:3, and leave at least 10% empty space above the top of the subject and below the lowest part of it.
```

## T2 · Modelo B · barra y calentamiento

El bloqueo lleva dos fases, que se piden como edición justo después de la principal.

**Adjuntar en el chat, por este orden** (carpeta `~/krux-media/ejercicios/lote-p1/T2-modelo-B-barra-y-calentamiento/referencias/`):

1. `1-rostros-tres-vistas.png` — rostro en tres vistas
2. `2-cuerpo-frente-perfil-espalda.png` — cuerpo entero de frente, perfil y espalda
3. `3-foto-aprobada-movilidad-caderas.v2.png` — foto ya aprobada de la prueba (solo identidad, ropa y luz; se ignora la pose)

**Mensaje 1** = encabezado + primera imagen (o el «completo» de esa imagen). Las siguientes: solo el bloque de la imagen.

### Encabezado

```text
I am attaching 3 reference images of ONE person, "Model B": image 1 = three views of her face (front, three-quarter, profile), image 2 = full body from the front, the side and the back, image 3 = an already approved photograph of her in this training area: match her look, outfit, lighting and photographic style, but ignore its pose. This chat is a series of photographs of exactly this same woman: same face, same long dark-brown wavy hair tied in a neat high ponytail, same lean athletic build. She must be clearly recognizable as the same person in every image, not a lookalike. Use the references only for her identity and clothing; ignore their gray backgrounds and their layouts.

Outfit in every image: plain charcoal-gray fitted technical short-sleeve t-shirt with a round neck and plain black fitted athletic shorts above mid-thigh; no logos, text, stripes or prints; no jewelry or watch.

Lighting and finish in every image: soft natural window light from camera-left (about 5200 K) with a gentle fill from the other side, soft defined shadows, no flash, no backlight, no colored light. Hyper-realistic sports photography, natural slightly warm color, medium contrast, real skin texture with fine camera grain, no plastic skin, no filters, no vignette. Calm, focused expression, never posing for the camera.

Rules for every image: one image per message; the whole subject (including hands and feet) stays inside the frame with at least 10% empty space above the top of the subject and below the lowest part of it. Do not include: text, letters, numbers, logos, brand marks, watermarks, arrows (except the single movement arrow when a photo's block explicitly asks for it), icons, labels, captions, infographic layout, collage, other people, extra or missing fingers, deformed hands or feet, impossible joints, tattoos, jewelry, watch, colored clothing, illustration, 3D render.
```

### Bloqueo isométrico — Tracción

**`bloqueo-isometrico.png`** · principal · 3:2 · Lateral, cuerpo entero, colgada de la barra

- Qué debe verse: Bloqueo con el codo a 90°.
- Revisión rápida: Codo a unos 90°, visible de lado. Hombros bajos; cuerpo quieto, pies sin tocar el suelo.

```text
NEW PHOTOGRAPH (same person and style as defined above): an isometric pull-up lock-off with the elbows at 90 degrees.

Footwear: plain dark-gray training sneakers, no logos.
Setting: training area; warm-gray concrete-look wall, dark-gray rubber floor, a matte-black steel power rack with perforated uprights and a plain matte-black pull-up bar; uncluttered, softly out-of-focus background; no other people. A forest-green (#153E35) exercise mat on the floor whenever the exercise is done on the floor. Allowed props, always plain and unbranded: matte-black flat bench, low black parallettes.
Camera: strict side view, camera at standing chest height, about 3.5 m away, 50 mm lens look. The matte-black pull-up bar and her whole body from the bar down to the shoes are visible, centered.
Execution (biomechanically exact; "right" and "left" are HER right and left):
- Hanging from the pull-up bar with an overhand (pronated) shoulder-width grip, thumbs wrapped around the bar.
- The elbows are bent at 90 degrees with the forearms vertical and the head below the bar; shoulders pulled down and back, away from the ears (not shrugged).
- Legs together and slightly forward, feet clearly off the floor; the body is still, with no swing.
Also avoid: shrugged shoulders, swinging, kipping, feet on the floor.

Format: landscape 3:2 (1536x1024). Keep the whole subject inside the central 4:3 area, because I will crop to 4:3, and leave at least 10% empty space above the top of the subject and below the lowest part of it.
```

**`bloqueo-isometrico.medio.png`** · fase «medio» (edición en el mismo chat) · 1:1 · Misma cámara y plano que la principal

- Qué debe verse: Bloqueo con el codo a unos 120° (más abierto).
- Revisión rápida: Codo claramente más abierto que el de 90°. Misma persona y escena.

```text
Using the image you just generated as the base, keep EXACTLY the same woman, clothing, sneakers, rack, bar, wall, floor, lighting, camera angle and bar position. Change ONLY her body position: the elbows are now bent at about 120 degrees (arms more open than in the 90 degree lock-off), head well below the bar, shoulders pulled down and away from the ears, feet off the floor, body still.

Format: square 1:1 (1024x1024). Zoom out slightly if needed so the whole subject is visible with margin. No text, logos, arrows or labels anywhere.
```

**`bloqueo-isometrico.final.png`** · fase «final» (edición en el mismo chat) · 1:1 · Misma cámara y plano que la principal

- Qué debe verse: Bloqueo completo: barbilla por encima de la barra.
- Revisión rápida: Barbilla sobre la barra, codos abajo. Misma persona y escena.

```text
Using the 90-degree image as the base, keep EXACTLY the same woman, clothing, sneakers, rack, bar, wall, floor, lighting, camera angle and bar position. Change ONLY her body position to the top lock-off: chin clearly above the bar, elbows fully bent and pointing down and slightly forward, chest toward the bar, shoulders pulled down and away from the ears, legs together, feet off the floor, body still.

Format: square 1:1 (1024x1024). Zoom out slightly if needed so the whole subject is visible with margin. No text, logos, arrows or labels anywhere.
```

### Calentamiento progresivo — Movilidad

**`calentamiento-progresivo.png`** · principal · 3:2 · Frontal, cuerpo entero junto a la pared

- Qué debe verse: Círculos de brazos junto a la pared (como dice la ficha).
- Revisión rápida: Brazos extendidos a los lados, a la altura de los hombros. Hombros bajos; aspecto suave y relajado.

```text
NEW PHOTOGRAPH (same person and style as defined above): a progressive warm-up: arm circles beside the climbing wall.

Footwear: plain dark-gray training sneakers, no logos.
Setting: indoor climbing gym; a wall of light warm-gray panels with a regular grid of small perforated bolt holes and a few resin holds in muted-saturated colors (purple, green, yellow, teal, pink); dark-gray floor padding; uncluttered, softly out-of-focus background; no other people.
Camera: front view, camera at chest height, about 3.5 m away, 35 mm lens look. Her whole body and the climbing wall behind her are in frame, centered.
Execution (biomechanically exact; "right" and "left" are HER right and left):
- She stands with her feet hip-width apart and knees soft, doing gentle arm circles: both arms extended out to the sides at about shoulder height, captured mid-circle with the arms slightly in front of the shoulder line.
- Shoulders low and relaxed, chest tall, ribs down, neutral spine. Easy, loose, low intensity; relaxed expression.
Also avoid: stiff posture, shrugged shoulders, resistance band.

Draw two circular arrows, one beside each hand, each tracing a clear circle in the plane of the arm to show the arm-circle motion (same clockwise direction on both). Movement arrow (the ONLY graphic allowed in this image): a flat 2D overlay drawn on top of the photograph, thin white line (about 4 px at 1024 px wide) at about 85% opacity with a simple arrowhead, no text, no numbers, no shadow, no glow. It must not cover the face, the hands or the feet.

Format: landscape 3:2 (1536x1024). Keep the whole subject inside the central 4:3 area, because I will crop to 4:3, and leave at least 10% empty space above the top of the subject and below the lowest part of it.
```

## T3 · Modelo B · pared

Cuando apruebes la foto de calentamiento (T2), puedes añadirla como imagen 4: es la referencia de la pared para B.

**Adjuntar en el chat, por este orden** (carpeta `~/krux-media/ejercicios/lote-p1/T3-modelo-B-pared/referencias/`):

1. `1-rostros-tres-vistas.png` — rostro en tres vistas
2. `2-cuerpo-frente-perfil-espalda.png` — cuerpo entero de frente, perfil y espalda
3. `3-foto-aprobada-movilidad-caderas.v2.png` — foto ya aprobada de la prueba (solo identidad, ropa y luz; se ignora la pose)

**Mensaje 1** = encabezado + primera imagen (o el «completo» de esa imagen). Las siguientes: solo el bloque de la imagen.

### Encabezado

```text
I am attaching 3 reference images of ONE person, "Model B": image 1 = three views of her face (front, three-quarter, profile), image 2 = full body from the front, the side and the back, image 3 = an already approved photograph of her in this training area: match her look, outfit, lighting and photographic style, but ignore its pose. This chat is a series of photographs of exactly this same woman: same face, same long dark-brown wavy hair tied in a neat high ponytail, same lean athletic build. She must be clearly recognizable as the same person in every image, not a lookalike. Use the references only for her identity and clothing; ignore their gray backgrounds and their layouts.

Outfit in every image: plain charcoal-gray fitted technical short-sleeve t-shirt with a round neck and plain black fitted athletic shorts above mid-thigh; no logos, text, stripes or prints; no jewelry or watch.

Lighting and finish in every image: soft natural window light from camera-left (about 5200 K) with a gentle fill from the other side, soft defined shadows, no flash, no backlight, no colored light. Hyper-realistic sports photography, natural slightly warm color, medium contrast, real skin texture with fine camera grain, no plastic skin, no filters, no vignette. Calm, focused expression, never posing for the camera.

Rules for every image: one image per message; the whole subject (including hands and feet) stays inside the frame with at least 10% empty space above the top of the subject and below the lowest part of it. Do not include: text, letters, numbers, logos, brand marks, watermarks, arrows (except the single movement arrow when a photo's block explicitly asks for it), icons, labels, captions, infographic layout, collage, other people, extra or missing fingers, deformed hands or feet, impossible joints, tattoos, jewelry, watch, colored clothing, illustration, 3D render.
```

### Cambios de centro de gravedad — Técnica

**`cambios-centro-gravedad.png`** · principal · 3:2 · Plano general, frontal-lateral

- Qué debe verse: Después: cadera desplazada sobre el pie de apoyo, una mano liberada.
- Revisión rápida: Cadera sobre el pie de apoyo (no solo se mueven los brazos). Brazo de agarre casi estirado; mano libre relajada.

```text
NEW PHOTOGRAPH (same person and style as defined above): a center-of-gravity shift on a vertical climbing wall.

Footwear: black climbing shoes with a small yellow rand, no brand marks.
Setting: indoor climbing gym; a wall of light warm-gray panels with a regular grid of small perforated bolt holes and a few resin holds in muted-saturated colors (purple, green, yellow, teal, pink); dark-gray floor padding; uncluttered, softly out-of-focus background; no other people.
Camera: front view with a slight side angle, camera at chest height, about 3.5 m away, 35 mm lens look. Her whole body and the wall around her are in frame, centered.
Execution (biomechanically exact; "right" and "left" are HER right and left):
- Vertical (not overhanging) wall. Her right foot stands on a foothold and her hips have moved sideways directly over that foot, close to the wall, with the body turned slightly side-on.
- The right arm is nearly straight holding a large hold; the left hand is released and hangs free at about hip height; the left foot touches the wall lightly for balance.
- Her weight is clearly over the supporting foot. Both feet are clearly above the floor padding.
Also avoid: moving only the arms, bent pulling arms.

Draw ONE short horizontal arrow beside her hips pointing toward the supporting foot, showing how the hips shifted over it. Movement arrow (the ONLY graphic allowed in this image): a flat 2D overlay drawn on top of the photograph, thin white line (about 4 px at 1024 px wide) at about 85% opacity with a simple arrowhead, no text, no numbers, no shadow, no glow. It must not cover the face, the hands or the feet.

Format: landscape 3:2 (1536x1024). Keep the whole subject inside the central 4:3 area, because I will crop to 4:3, and leave at least 10% empty space above the top of the subject and below the lowest part of it.
```

**`cambios-centro-gravedad.inicio.png`** · fase «inicio» (edición en el mismo chat) · 1:1 · Misma cámara y plano que la principal

- Qué debe verse: Antes: cadera alejada de la pared, ambas manos agarradas.
- Revisión rápida: Cadera alejada y centrada; ambas manos en presas. Contraste claro con la principal.

```text
Using the image you just generated as the base, keep EXACTLY the same woman, clothing, climbing shoes, wall, holds, lighting and camera. Change ONLY her position: both hands now grip large holds at head height, both feet on footholds, the hips hanging back away from the wall and centered between the feet, with more weight on the arms and the torso further from the wall.

Format: square 1:1 (1024x1024). Zoom out slightly if needed so the whole subject is visible with margin. No text, logos, arrows or labels anywhere. Remove the movement arrow from the base image: this photo has no arrow or graphic of any kind.
```

### Cambios de apoyo — Piernas

**`cambios-apoyo.png`** · principal · 3:2 · Tres cuartos, de la cadera a los pies

- Qué debe verse: Final: el segundo pie ocupa el apoyo y el primero queda libre.
- Revisión rápida: El pie de apoyo pisa con la punta; el otro queda libre. Sin saltos; manos en presas.

```text
NEW PHOTOGRAPH (same person and style as defined above): a foot swap on a single foothold.

Footwear: black climbing shoes with a small yellow rand, no brand marks.
Setting: indoor climbing gym; a wall of light warm-gray panels with a regular grid of small perforated bolt holes and a few resin holds in muted-saturated colors (purple, green, yellow, teal, pink); dark-gray floor padding; uncluttered, softly out-of-focus background; no other people.
Camera: three-quarter view framed from the hips down with both hands visible on holds above, camera at hip height, about 3 m away, 35 mm lens look.
Execution (biomechanically exact; "right" and "left" are HER right and left):
- Vertical wall. One climbing shoe now stands on the foothold with the toe on its edge and the weight over it, hips close to the wall; the other foot has just left and hangs free beside the hold.
- Stable and controlled: no jump, no foot in mid-air.
Also avoid: jumping, mid-air feet.

Draw ONE curved arrow that runs from the foot that just left the foothold to the foothold itself, showing the swap. Movement arrow (the ONLY graphic allowed in this image): a flat 2D overlay drawn on top of the photograph, thin white line (about 4 px at 1024 px wide) at about 85% opacity with a simple arrowhead, no text, no numbers, no shadow, no glow. It must not cover the face, the hands or the feet.

Format: landscape 3:2 (1536x1024). Keep the whole subject inside the central 4:3 area, because I will crop to 4:3, and leave at least 10% empty space above the top of the subject and below the lowest part of it.
```

**`cambios-apoyo.medio.png`** · fase «medio» (edición en el mismo chat) · 1:1 · Misma cámara y plano que la principal

- Qué debe verse: Mitad del cambio: los dos pies comparten la misma presa.
- Revisión rápida: Los dos pies en contacto con la misma presa. Sin salto.

```text
Using the image you just generated as the base, keep EXACTLY the same woman, clothing, climbing shoes, wall, holds, lighting and camera. Change ONLY the feet: both climbing shoes now touch the same small foothold at the instant of the swap, one shoe sliding off the edge while the other toe moves onto it, her weight shifting over the incoming foot, hands on holds above. Controlled, no jump.

Format: square 1:1 (1024x1024). Zoom out slightly if needed so the whole subject is visible with margin. No text, logos, arrows or labels anywhere. Remove the movement arrow from the base image: this photo has no arrow or graphic of any kind.
```

### Movimientos de contacto — Técnica

**`movimientos-contacto.png`** · principal · 3:2 · Plano general, tres cuartos frontal

- Qué debe verse: Tres puntos fijos y una mano que toca otra presa con suavidad.
- Revisión rápida: Dos pies y una mano fijos; la otra mano solo toca. Sin salto ni impulso.

```text
NEW PHOTOGRAPH (same person and style as defined above): a contact movement: a hand lightly touches another hold.

Footwear: black climbing shoes with a small yellow rand, no brand marks.
Setting: indoor climbing gym; a wall of light warm-gray panels with a regular grid of small perforated bolt holes and a few resin holds in muted-saturated colors (purple, green, yellow, teal, pink); dark-gray floor padding; uncluttered, softly out-of-focus background; no other people.
Camera: three-quarter front view, camera at chest height, about 3.5 m away, 35 mm lens look. Her whole body and the wall around her are in frame, centered.
Execution (biomechanically exact; "right" and "left" are HER right and left):
- Vertical or slightly overhanging wall with good holds. Both feet are on footholds and her left hand holds a large hold with the arm nearly straight.
- The right arm extends across to lightly touch another hold with open fingertips; hips close to the wall and stable. Controlled and slow, with the gaze on the target hold. No jump or lunge.
Also avoid: jumping, dynamic lunge, feet off the wall.

Draw ONE arrow from her right hand to the target hold, showing the reach. Movement arrow (the ONLY graphic allowed in this image): a flat 2D overlay drawn on top of the photograph, thin white line (about 4 px at 1024 px wide) at about 85% opacity with a simple arrowhead, no text, no numbers, no shadow, no glow. It must not cover the face, the hands or the feet.

Format: landscape 3:2 (1536x1024). Keep the whole subject inside the central 4:3 area, because I will crop to 4:3, and leave at least 10% empty space above the top of the subject and below the lowest part of it.
```

### Circuito 4×4 — Resistencia

_Esta foto también la usa `intervalos-pared`._

**`circuito-4x4.png`** · principal · 3:2 · Plano general, tres cuartos

- Qué debe verse: Bloque moderado en pared ligeramente desplomada, escalada fluida.
- Revisión rápida: Movimiento fluido, no al límite. Presas de un solo color; colchoneta debajo.

```text
NEW PHOTOGRAPH (same person and style as defined above): bouldering on an easy-moderate problem, fluid and controlled.

Footwear: black climbing shoes with a small yellow rand, no brand marks.
Setting: indoor climbing gym; a wall of light warm-gray panels with a regular grid of small perforated bolt holes and a few resin holds in muted-saturated colors (purple, green, yellow, teal, pink); dark-gray floor padding; uncluttered, softly out-of-focus background; no other people.
Camera: three-quarter view, camera at chest height, about 4 m away, 35 mm lens look. Her whole body, the wall around her and the crash pad below are in frame, centered.
Execution (biomechanically exact; "right" and "left" are HER right and left):
- A slightly overhanging wall with a dark-gray crash pad on the floor below, at a low height. The route uses holds of ONE single color (teal).
- Mid-move: both feet on footholds, one hand on a hold and the other reaching smoothly to the next, arms mostly straight, hips close to the wall. Fluid, controlled climbing, clearly not at her limit.
Also avoid: multicolor chaotic holds, strained face, high wall, dyno.

Format: landscape 3:2 (1536x1024). Keep the whole subject inside the central 4:3 area, because I will crop to 4:3, and leave at least 10% empty space above the top of the subject and below the lowest part of it.
```

## T4 · Modelo A · suelo

**Adjuntar en el chat, por este orden** (carpeta `~/krux-media/ejercicios/lote-p1/T4-modelo-A-suelo/referencias/`):

1. `1-rostro-frente.png` — rostro de frente
2. `2-rostro-perfiles.png` — dos perfiles de la cabeza
3. `3-cuerpo-frente-espalda.png` — cuerpo entero de frente y de espalda
4. `4-foto-aprobada-dominada-estricta.png` — foto ya aprobada de la prueba (solo identidad, ropa y luz; se ignora la pose)

**Mensaje 1** = encabezado + primera imagen (o el «completo» de esa imagen). Las siguientes: solo el bloque de la imagen.

### Encabezado

```text
I am attaching 4 reference images of ONE person, "Model A": image 1 = front portrait, image 2 = two head profiles, image 3 = full body seen from the front and from behind, image 4 = an already approved photograph of him in this training area: match his look, outfit, lighting and photographic style, but ignore its pose. This chat is a series of photographs of exactly this same man: same face, same dark-brown defined curls (medium-short, with volume on top), same short groomed beard, same lean athletic climber's build. He must be clearly recognizable as the same person in every image, not a lookalike. Use the references only for his identity and clothing; ignore their gray backgrounds and their layouts.

Outfit in every image: plain charcoal-gray fitted technical short-sleeve t-shirt with a round neck and plain black athletic shorts above the knee; no logos, text, stripes or prints; no jewelry or watch.

Lighting and finish in every image: soft natural window light from camera-left (about 5200 K) with a gentle fill from the other side, soft defined shadows, no flash, no backlight, no colored light. Hyper-realistic sports photography, natural slightly warm color, medium contrast, real skin texture with fine camera grain, no plastic skin, no filters, no vignette. Calm, focused expression, never posing for the camera.

Rules for every image: one image per message; the whole subject (including hands and feet) stays inside the frame with at least 10% empty space above the top of the subject and below the lowest part of it. Do not include: text, letters, numbers, logos, brand marks, watermarks, arrows (except the single movement arrow when a photo's block explicitly asks for it), icons, labels, captions, infographic layout, collage, other people, extra or missing fingers, deformed hands or feet, impossible joints, tattoos, jewelry, watch, colored clothing, illustration, 3D render.
```

### Movilidad torácica — Movilidad

**`movilidad-toracica.png`** · principal · 3:2 · Tres cuartos lateral, cuerpo entero, en el suelo

- Qué debe verse: Rotación de la zona dorsal con el codo hacia el techo; pelvis quieta.
- Revisión rápida: La rotación sale de la espalda alta; pelvis quieta. Mano de apoyo bajo el hombro; mirada sigue al codo.

```text
NEW PHOTOGRAPH (same person and style as defined above): a quadruped thoracic rotation.

Footwear: BAREFOOT: both feet completely bare, no shoes, no socks and no sneaker on either foot.
Setting: training area; warm-gray concrete-look wall, dark-gray rubber floor, a matte-black steel power rack with perforated uprights and a plain matte-black pull-up bar; uncluttered, softly out-of-focus background; no other people. A forest-green (#153E35) exercise mat on the floor whenever the exercise is done on the floor. Allowed props, always plain and unbranded: matte-black flat bench, low black parallettes.
Camera: side view with a slight three-quarter angle, camera at about 0.8 m height, about 3 m away, 50 mm lens look. His whole body and the whole mat are in frame, centered.
Execution (biomechanically exact; "right" and "left" are HIS right and left):
- On the green exercise mat in a quadruped position: knees directly under the hips, one hand flat on the mat directly under the shoulder with the arm straight.
- The other hand rests behind his head with the elbow rotated open toward the ceiling, the upper back rotating, head and eyes following the elbow.
- Pelvis and lower back stay still and level; the hips have not shifted backward.
Also avoid: sitting back on heels, arched lower back, twisted lumbar spine.

Draw ONE curved arrow that starts at his raised elbow and arcs up and back toward the ceiling, showing the direction of the rotation. Movement arrow (the ONLY graphic allowed in this image): a flat 2D overlay drawn on top of the photograph, thin white line (about 4 px at 1024 px wide) at about 85% opacity with a simple arrowhead, no text, no numbers, no shadow, no glow. It must not cover the face, the hands or the feet.

Format: landscape 3:2 (1536x1024). Keep the whole subject inside the central 4:3 area, because I will crop to 4:3, and leave at least 10% empty space above the top of the subject and below the lowest part of it.
```

### Estiramiento de muñecas — Movilidad

**`estiramiento-muneca.png`** · principal · 3:2 · Frontal-lateral, de medio pecho a las manos

- Qué debe verse: Estiramiento suave de flexores: palma arriba, dedos tirados hacia abajo.
- Revisión rápida: Codo estirado y palma hacia arriba. La otra mano tira de los dedos con suavidad.

```text
NEW PHOTOGRAPH (same person and style as defined above): a standing wrist flexor stretch.

Footwear: BAREFOOT: both feet completely bare, no shoes, no socks and no sneaker on either foot.
Setting: training area; warm-gray concrete-look wall, dark-gray rubber floor, a matte-black steel power rack with perforated uprights and a plain matte-black pull-up bar; uncluttered, softly out-of-focus background; no other people. A forest-green (#153E35) exercise mat on the floor whenever the exercise is done on the floor. Allowed props, always plain and unbranded: matte-black flat bench, low black parallettes.
Camera: three-quarter view, camera at chest height, about 1.5 m away, 50 mm lens look, framed from mid-chest to the hands. The hands and forearms fill the central square; the face may be cropped out.
Execution (biomechanically exact; "right" and "left" are HIS right and left):
- The right arm is extended straight forward at chest height, elbow fully straight, palm facing up, fingers pointing down.
- The left hand gently draws the fingers of the right hand down and back, with the wrist extended. Shoulders relaxed and low. Five well-formed fingers on each hand.
Also avoid: bent elbow, forcing the wrist, deformed fingers.

Format: landscape 3:2 (1536x1024). Keep the whole subject inside the central 4:3 area, because I will crop to 4:3, and leave at least 10% empty space above the top of the subject and below the lowest part of it.
```

### Plancha — Core

**`plancha.png`** · principal · 3:2 · Lateral, cuerpo entero

- Qué debe verse: Plancha sobre antebrazos, cuerpo recto de la cabeza a los talones.
- Revisión rápida: Línea recta cabeza-talones; caderas ni caídas ni altas. Codos bajo los hombros.

```text
NEW PHOTOGRAPH (same person and style as defined above): a forearm plank.

Footwear: BAREFOOT: both feet completely bare, no shoes, no socks and no sneaker on either foot.
Setting: training area; warm-gray concrete-look wall, dark-gray rubber floor, a matte-black steel power rack with perforated uprights and a plain matte-black pull-up bar; uncluttered, softly out-of-focus background; no other people. A forest-green (#153E35) exercise mat on the floor whenever the exercise is done on the floor. Allowed props, always plain and unbranded: matte-black flat bench, low black parallettes.
Camera: strict side view, camera at about 0.5 m height, about 3 m away, 50 mm lens look. His whole body and the whole mat are in frame, centered.
Execution (biomechanically exact; "right" and "left" are HIS right and left):
- On the green exercise mat: elbows directly under the shoulders, forearms parallel and flat on the mat, toes tucked on the mat.
- One straight line from the head to the heels; hips neither sagging nor piked; glutes and abs tight; neck neutral with the gaze on the mat a hand's length ahead of the hands.
Also avoid: sagging hips, piked hips, head dropped.

Format: landscape 3:2 (1536x1024). Keep the whole subject inside the central 4:3 area, because I will crop to 4:3, and leave at least 10% empty space above the top of the subject and below the lowest part of it.
```

### L-sit — Core

**`l-sit.png`** · principal · 3:2 · Lateral, cuerpo entero

- Qué debe verse: L-sit sobre paralelas bajas, piernas rectas y horizontales.
- Revisión rápida: Brazos estirados, hombros hacia abajo. Piernas rectas a la horizontal, glúteos en el aire.

```text
NEW PHOTOGRAPH (same person and style as defined above): an L-sit hold on low parallettes.

Footwear: BAREFOOT: both feet completely bare, no shoes, no socks and no sneaker on either foot.
Setting: training area; warm-gray concrete-look wall, dark-gray rubber floor, a matte-black steel power rack with perforated uprights and a plain matte-black pull-up bar; uncluttered, softly out-of-focus background; no other people. A forest-green (#153E35) exercise mat on the floor whenever the exercise is done on the floor. Allowed props, always plain and unbranded: matte-black flat bench, low black parallettes.
Camera: strict side view, camera at about 0.6 m height, about 3 m away, 50 mm lens look. His whole body, the parallettes and the mat are in frame, centered.
Execution (biomechanically exact; "right" and "left" are HIS right and left):
- On two low matte-black parallettes placed on the green exercise mat: hands pressed down beside the hips, arms straight and locked, shoulders pushed down away from the ears.
- Torso upright with a straight back; legs straight and together lifted to horizontal in front, toes pointed; glutes clearly off the floor.
Also avoid: shrugged shoulders, bent knees, hips on the floor.

Format: landscape 3:2 (1536x1024). Keep the whole subject inside the central 4:3 area, because I will crop to 4:3, and leave at least 10% empty space above the top of the subject and below the lowest part of it.
```

### Flexiones — Antagonistas

**`flexiones.png`** · principal · 3:2 · Lateral, cuerpo entero

- Qué debe verse: Fase baja: cuerpo recto, codos a unos 45°, pecho cerca del suelo.
- Revisión rápida: Línea recta; caderas ni caídas ni altas. Codos a unos 45°; pecho cerca del suelo.

```text
NEW PHOTOGRAPH (same person and style as defined above): a push-up captured at the bottom of the repetition.

Footwear: BAREFOOT: both feet completely bare, no shoes, no socks and no sneaker on either foot.
Setting: training area; warm-gray concrete-look wall, dark-gray rubber floor, a matte-black steel power rack with perforated uprights and a plain matte-black pull-up bar; uncluttered, softly out-of-focus background; no other people. A forest-green (#153E35) exercise mat on the floor whenever the exercise is done on the floor. Allowed props, always plain and unbranded: matte-black flat bench, low black parallettes.
Camera: strict side view, camera at about 0.4 m height, about 3 m away, 50 mm lens look. His whole body and the whole mat are in frame, centered.
Execution (biomechanically exact; "right" and "left" are HIS right and left):
- On the green exercise mat: hands directly under the shoulders, body in one straight line from the head to the heels with hips level, toes on the mat.
- Chest about a hand's width above the mat; elbows pointing back at about 45 degrees from the torso; neck neutral with the gaze on the mat ahead of the hands.
Also avoid: sagging hips, elbows flared at 90 degrees, head dropped.

Format: landscape 3:2 (1536x1024). Keep the whole subject inside the central 4:3 area, because I will crop to 4:3, and leave at least 10% empty space above the top of the subject and below the lowest part of it.
```

## T5 · Modelo A · hombro y multipresa

Control del hombro lleva dos fases (T y W) como edición de la principal (Y).

**Adjuntar en el chat, por este orden** (carpeta `~/krux-media/ejercicios/lote-p1/T5-modelo-A-hombro-y-multipresa/referencias/`):

1. `1-rostro-frente.png` — rostro de frente
2. `2-rostro-perfiles.png` — dos perfiles de la cabeza
3. `3-cuerpo-frente-espalda.png` — cuerpo entero de frente y de espalda
4. `4-foto-aprobada-dominada-estricta.png` — foto ya aprobada de la prueba (solo identidad, ropa y luz; se ignora la pose)

**Mensaje 1** = encabezado + primera imagen (o el «completo» de esa imagen). Las siguientes: solo el bloque de la imagen.

### Encabezado

```text
I am attaching 4 reference images of ONE person, "Model A": image 1 = front portrait, image 2 = two head profiles, image 3 = full body seen from the front and from behind, image 4 = an already approved photograph of him in this training area: match his look, outfit, lighting and photographic style, but ignore its pose. This chat is a series of photographs of exactly this same man: same face, same dark-brown defined curls (medium-short, with volume on top), same short groomed beard, same lean athletic climber's build. He must be clearly recognizable as the same person in every image, not a lookalike. Use the references only for his identity and clothing; ignore their gray backgrounds and their layouts.

Outfit in every image: plain charcoal-gray fitted technical short-sleeve t-shirt with a round neck and plain black athletic shorts above the knee; no logos, text, stripes or prints; no jewelry or watch.

Lighting and finish in every image: soft natural window light from camera-left (about 5200 K) with a gentle fill from the other side, soft defined shadows, no flash, no backlight, no colored light. Hyper-realistic sports photography, natural slightly warm color, medium contrast, real skin texture with fine camera grain, no plastic skin, no filters, no vignette. Calm, focused expression, never posing for the camera.

Rules for every image: one image per message; the whole subject (including hands and feet) stays inside the frame with at least 10% empty space above the top of the subject and below the lowest part of it. Do not include: text, letters, numbers, logos, brand marks, watermarks, arrows (except the single movement arrow when a photo's block explicitly asks for it), icons, labels, captions, infographic layout, collage, other people, extra or missing fingers, deformed hands or feet, impossible joints, tattoos, jewelry, watch, colored clothing, illustration, 3D render.
```

### Control del hombro — Prevención

**`control-hombro.png`** · principal · 3:2 · Frontal, cuerpo entero, de pie y erguido

- Qué debe verse: De pie en postura neutra, brazos en Y: la letra se ve con claridad (técnica de la ficha: «dibuja las letras Y, T y W»).
- Revisión rápida: De pie y erguido; los brazos dibujan una Y clara. Hombros bajos, sin encoger; pulgares arriba.

```text
NEW PHOTOGRAPH (same person and style as defined above): a standing shoulder-control drill: arms drawing the letter Y, seen from the front.

Footwear: plain dark-gray training sneakers, no logos.
Setting: training area; warm-gray concrete-look wall, dark-gray rubber floor, a matte-black steel power rack with perforated uprights and a plain matte-black pull-up bar; uncluttered, softly out-of-focus background; no other people. A forest-green (#153E35) exercise mat on the floor whenever the exercise is done on the floor. Allowed props, always plain and unbranded: matte-black flat bench, low black parallettes.
Camera: strict front view, camera at chest height, about 3.5 m away, 50 mm lens look. His whole body is in frame, centered, with clear empty space above the raised hands. Seen like this, the letter formed by the arms is immediately readable.
Execution (biomechanically exact; "right" and "left" are HIS right and left):
- He stands upright and relaxed in a neutral posture: feet hip-width apart, knees soft, ribs down, spine neutral, neck neutral, gaze straight ahead at the camera lens.
- Both arms are raised overhead forming a clear letter Y: arms straight, about 30 degrees either side of the line of the head, thumbs pointing up, shoulder blades drawn down and back (shoulders not shrugged toward the ears). No weights.
Also avoid: bending forward, arched lower back, shrugged shoulders, weights, resistance band.

Draw ONE curved arrow beside his right hand, starting low next to the hip and sweeping up and out along the path the arm follows to reach the Y, showing the raise. Movement arrow (the ONLY graphic allowed in this image): a flat 2D overlay drawn on top of the photograph, thin white line (about 4 px at 1024 px wide) at about 85% opacity with a simple arrowhead, no text, no numbers, no shadow, no glow. It must not cover the face, the hands or the feet.

Format: landscape 3:2 (1536x1024). Keep the whole subject inside the central 4:3 area, because I will crop to 4:3, and leave at least 10% empty space above the top of the subject and below the lowest part of it.
```

**`control-hombro.medio.png`** · fase «medio» (edición en el mismo chat) · 1:1 · Misma cámara y plano que la principal

- Qué debe verse: Letra T: brazos en cruz a la altura de los hombros.
- Revisión rápida: Brazos en cruz, perpendiculares al tronco. Mismo cuerpo y misma postura erguida.

```text
Using the image you just generated as the base, keep EXACTLY the same man, clothing, sneakers, scene, lighting, camera position and framing. Change ONLY the arms: now held straight out to the sides at shoulder height forming a clear letter T, elbows straight, thumbs pointing up, shoulder blades gently squeezed together. Body upright and neutral as before, no weights.

Format: square 1:1 (1024x1024). Zoom out slightly if needed so the whole subject is visible with margin. No text, logos, arrows or labels anywhere. Remove the movement arrow from the base image: this photo has no arrow or graphic of any kind.
```

**`control-hombro.final.png`** · fase «final» (edición en el mismo chat) · 1:1 · Misma cámara y plano que la principal

- Qué debe verse: Letra W: codos flexionados junto al cuerpo, antebrazos hacia arriba y fuera.
- Revisión rápida: Codos a unos 90° pegados al tronco. Mismo cuerpo y misma postura erguida.

```text
Using the Y image as the base, keep EXACTLY the same man, clothing, sneakers, scene, lighting, camera position and framing. Change ONLY the arms into a clear letter W: elbows bent about 90 degrees and held close to the torso, upper arms about 45 degrees from the body, forearms pointing up and slightly out, thumbs pointing back, shoulder blades drawn back and down. Body upright and neutral as before, no weights.

Format: square 1:1 (1024x1024). Zoom out slightly if needed so the whole subject is visible with margin. No text, logos, arrows or labels anywhere. Remove the movement arrow from the base image: this photo has no arrow or graphic of any kind.
```

### Suspensión con lastre — Dedos

_Esta foto también la usa `max-hang`._

**`suspension-lastrada.png`** · principal · 3:2 · Tres cuartos lateral, cuerpo entero

- Qué debe verse: Colgado de la multipresa con un lastre pequeño en el cinturón.
- Revisión rápida: Hombros activos, brazos estirados. Dedos sobre un canto; lastre pequeño y quieto.

```text
NEW PHOTOGRAPH (same person and style as defined above): a weighted hang from a hangboard.

Footwear: black climbing shoes with a small yellow rand, no brand marks.
Setting: indoor climbing gym; a wall of light warm-gray panels with a regular grid of small perforated bolt holes and a few resin holds in muted-saturated colors (purple, green, yellow, teal, pink); dark-gray floor padding; uncluttered, softly out-of-focus background; no other people.
Camera: three-quarter side view, camera at chest height, about 3.5 m away, 50 mm lens look. His whole body, the hangboard and the wall around it are in frame, centered.
Execution (biomechanically exact; "right" and "left" are HIS right and left):
- He hangs from a light-wood hangboard mounted on the wall, with a half-crimp grip on a shallow edge (four fingers on the edge, thumb free), arms straight but not locked, shoulders engaged and pulled down away from the ears.
- A small plain weight plate hangs from a dip belt at his waist between his legs, hanging still. Feet clearly off the floor, legs together and slightly bent, body perfectly still.
Also avoid: shrugged shoulders, bent elbows, swinging weight, barbell plates.

Format: landscape 3:2 (1536x1024). Keep the whole subject inside the central 4:3 area, because I will crop to 4:3, and leave at least 10% empty space above the top of the subject and below the lowest part of it.
```

## T6 · Modelo A · pared

**Adjuntar en el chat, por este orden** (carpeta `~/krux-media/ejercicios/lote-p1/T6-modelo-A-pared/referencias/`):

1. `1-rostro-frente.png` — rostro de frente
2. `2-rostro-perfiles.png` — dos perfiles de la cabeza
3. `3-cuerpo-frente-espalda.png` — cuerpo entero de frente y de espalda
4. `4-foto-aprobada-equilibrio-pared.v2.png` — foto ya aprobada de la prueba (solo identidad, ropa y luz; se ignora la pose)

**Mensaje 1** = encabezado + primera imagen (o el «completo» de esa imagen). Las siguientes: solo el bloque de la imagen.

### Encabezado

```text
I am attaching 4 reference images of ONE person, "Model A": image 1 = front portrait, image 2 = two head profiles, image 3 = full body seen from the front and from behind, image 4 = an already approved photograph of him at the climbing wall: match his look, outfit, lighting and photographic style, but ignore its pose. This chat is a series of photographs of exactly this same man: same face, same dark-brown defined curls (medium-short, with volume on top), same short groomed beard, same lean athletic climber's build. He must be clearly recognizable as the same person in every image, not a lookalike. Use the references only for his identity and clothing; ignore their gray backgrounds and their layouts.

Outfit in every image: plain charcoal-gray fitted technical short-sleeve t-shirt with a round neck and plain black athletic shorts above the knee; no logos, text, stripes or prints; no jewelry or watch.

Lighting and finish in every image: soft natural window light from camera-left (about 5200 K) with a gentle fill from the other side, soft defined shadows, no flash, no backlight, no colored light. Hyper-realistic sports photography, natural slightly warm color, medium contrast, real skin texture with fine camera grain, no plastic skin, no filters, no vignette. Calm, focused expression, never posing for the camera.

Rules for every image: one image per message; the whole subject (including hands and feet) stays inside the frame with at least 10% empty space above the top of the subject and below the lowest part of it. Do not include: text, letters, numbers, logos, brand marks, watermarks, arrows (except the single movement arrow when a photo's block explicitly asks for it), icons, labels, captions, infographic layout, collage, other people, extra or missing fingers, deformed hands or feet, impossible joints, tattoos, jewelry, watch, colored clothing, illustration, 3D render.
```

### Precisión de pies — Piernas

_Esta foto también la usa `escalada-silenciosa`._

**`precision-pies.png`** · principal · 3:2 · Tres cuartos, de la cadera a los pies (pierna de apoyo en el centro)

- Qué debe verse: Pie de gato colocado con precisión sobre una presa pequeña.
- Revisión rápida: Punta del pie sobre el borde de la presa. Talón algo bajo; sin arrastre.

```text
NEW PHOTOGRAPH (same person and style as defined above): precise foot placement on a small foothold.

Footwear: black climbing shoes with a small yellow rand, no brand marks.
Setting: indoor climbing gym; a wall of light warm-gray panels with a regular grid of small perforated bolt holes and a few resin holds in muted-saturated colors (purple, green, yellow, teal, pink); dark-gray floor padding; uncluttered, softly out-of-focus background; no other people.
Camera: three-quarter view framed from the hips down with the hands visible on holds above, camera at hip height, about 3 m away, 35 mm lens look.
Execution (biomechanically exact; "right" and "left" are HIS right and left):
- Vertical wall. The toe of the climbing shoe is placed squarely on the edge of a small foothold, the heel slightly lower than the toe, the ankle firm, the foot perpendicular to the wall, the leg nearly straight with the weight loaded on that foot.
- The other foot is on a lower foothold. Calm, controlled placement with no sliding.
Also avoid: foot sliding, heel high, toe scraping.

Format: landscape 3:2 (1536x1024). Keep the whole subject inside the central 4:3 area, because I will crop to 4:3, and leave at least 10% empty space above the top of the subject and below the lowest part of it.
```

### Práctica de reposos — Técnica

**`practica-reposos.png`** · principal · 3:2 · Plano general, tres cuartos lateral

- Qué debe verse: Reposo en vía: brazo estirado, otra mano sacudida, peso en las piernas.
- Revisión rápida: Un brazo colgado estirado; la otra mano sacudida. Peso en las piernas; cara tranquila.

```text
NEW PHOTOGRAPH (same person and style as defined above): a resting position on a route.

Footwear: black climbing shoes with a small yellow rand, no brand marks.
Setting: indoor climbing gym; a wall of light warm-gray panels with a regular grid of small perforated bolt holes and a few resin holds in muted-saturated colors (purple, green, yellow, teal, pink); dark-gray floor padding; uncluttered, softly out-of-focus background; no other people.
Camera: three-quarter side view, camera at chest height, about 3.5 m away, 35 mm lens look. His whole body and the wall around him are in frame, centered.
Execution (biomechanically exact; "right" and "left" are HIS right and left):
- Vertical wall. Both feet are on good footholds with the legs loaded and the knees slightly bent, hips close to the wall.
- One arm hangs straight from a large hold with the shoulder engaged; the other hand is shaken out loosely at hip height. Relaxed face, calm breathing.
Also avoid: both hands gripping, bent pulling arm, tense face.

Draw ONE small curved double-headed arrow beside the hand that is being shaken out, showing the shake-out. Movement arrow (the ONLY graphic allowed in this image): a flat 2D overlay drawn on top of the photograph, thin white line (about 4 px at 1024 px wide) at about 85% opacity with a simple arrowhead, no text, no numbers, no shadow, no glow. It must not cover the face, the hands or the feet.

Format: landscape 3:2 (1536x1024). Keep the whole subject inside the central 4:3 area, because I will crop to 4:3, and leave at least 10% empty space above the top of the subject and below the lowest part of it.
```

### Tensión corporal en pared — Core

**`tension-corporal-pared.png`** · principal · 3:2 · Lateral estricto, cuerpo entero, en desplome

- Qué debe verse: Cuerpo en línea, pies pegados a la pared, cadera cerca.
- Revisión rápida: Pies pegados a la pared en apoyos. Cadera cerca; cuerpo en línea; brazos estirados.

```text
NEW PHOTOGRAPH (same person and style as defined above): body tension on an overhanging climbing wall.

Footwear: black climbing shoes with a small yellow rand, no brand marks.
Setting: indoor climbing gym; a wall of light warm-gray panels with a regular grid of small perforated bolt holes and a few resin holds in muted-saturated colors (purple, green, yellow, teal, pink); dark-gray floor padding; uncluttered, softly out-of-focus background; no other people.
Camera: strict side view, camera at chest height, about 3.5 m away, 35 mm lens look. His whole body and the wall are in frame, centered.
Execution (biomechanically exact; "right" and "left" are HIS right and left):
- The wall overhangs at about 25 degrees. Both hands are on large holds with the arms straight, both feet pressed firmly on footholds against the wall, hips close to the wall.
- Glutes and abs tight; the body forms one tight line from the shoulders to the feet; head neutral looking at the wall. The feet are not swinging free.
Also avoid: feet cut loose, hips sagging away from the wall, arched back.

Format: landscape 3:2 (1536x1024). Keep the whole subject inside the central 4:3 area, because I will crop to 4:3, and leave at least 10% empty space above the top of the subject and below the lowest part of it.
```

## Si la persona no coincide

Responder en el mismo chat: «The person does not match the references. Regenerate the same photograph, matching the face, hair, beard and build of the attached references more closely. Keep everything else identical.»
