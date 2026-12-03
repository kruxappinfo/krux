# Prueba visual de 3 ejercicios — prompts definitivos para ChatGPT

Sustituyen a los de `PROMPTS-FOTOS-P1.md` para estas tres fichas. Referencias en
`~/krux-media/ejercicios/prueba-3/<ejercicio>/referencias/`; guardar lo generado en la carpeta `generadas/` de cada uno.

| Ejercicio | Modelo | Fotos | Formato | Referencias que se adjuntan |
|---|---|---|---|---|
| Dominada estricta | A (masculino) | principal (final) + fase inicio | 3:2 (1536×1024) + 1:1 (1024×1024) | `1-rostro-frente`, `2-rostro-perfiles`, `3-cuerpo-frente-espalda` |
| Movilidad de caderas 90/90 | B (femenino) | principal | 3:2 (1536×1024) | `1-rostros-tres-vistas`, `2-cuerpo-frente-perfil-espalda` |
| Equilibrio en pared | A (masculino) | principal | 3:2 (1536×1024) | `1-rostro-frente`, `2-rostro-perfiles`, `3-cuerpo-frente-espalda` |

Flujo: un chat nuevo por ejercicio; adjuntar las referencias, pegar el prompt y pedir una sola imagen. La fase se pide en el
mismo chat, como edición de la principal. ChatGPT no genera 4:3 ni 2048 px: se piden 3:2 y 1:1 y se recortan a 4:3 al integrar
(el sujeto queda dentro del área central 4:3). Las fases se entregan a 1024×1024.

## 1. Dominada estricta — modelo A

### 1a. Principal: `dominada-estricta.png` (posición final)

```text
I am attaching 3 reference images of ONE person, "Model A": image 1 = front portrait, image 2 = two head profiles, image 3 = full body seen from the front and from behind. Generate the new photograph with exactly this same man: same face, same dark-brown defined curls (medium-short, with volume on top), same short groomed beard, same lean athletic climber's build. He must be clearly recognizable as the same person, not a lookalike. Use the references only for his identity and clothing; ignore their gray backgrounds and their layout.

PHOTOGRAPH TO CREATE: a strict pull-up at the TOP position, shot from directly in FRONT.

Outfit: plain charcoal-gray fitted technical short-sleeve t-shirt and plain black athletic shorts above the knee; no logos, text, stripes or prints; no jewelry or watch. Footwear: plain dark-gray training sneakers, no logos.

Setting: training area. Warm-gray concrete-look wall, dark-gray rubber floor, a matte-black steel power rack with perforated uprights and a plain matte-black pull-up bar. Uncluttered, softly out-of-focus background. No other people and nothing on the floor.

Camera: directly in front of him, at standing chest height (about 1.3 m), about 3.5 m away, 50 mm lens look, no wide-angle distortion, perfectly level. The pull-up bar and his whole body from the bar down to the shoes are visible with generous margin. He is centered.

Execution (biomechanically exact):
- Overhand (pronated) grip, palms facing away from him, hands slightly wider than shoulder width, thumbs wrapped around the bar (full grip).
- Top of the repetition: chin clearly ABOVE the bar. From this angle the bar passes in front of his upper chest or collarbone, below his chin.
- Elbows fully bent, pointing down and slightly forward, close to his ribs, not flared out to the sides.
- Shoulders pulled down and back, away from his ears (not shrugged); chest lifted toward the bar.
- Neck neutral, head in line with the spine, gaze straight ahead at the wall; do not crane the head up or push the chin forward.
- Body vertical and still: legs together and straight with a slight hollow-body line (ribs down, glutes tight), toes pointed down, feet clearly off the floor with visible space beneath them. No kipping, no swing, no bent knees.
- Calm, focused expression, not posing for the camera.

Lighting and finish: soft natural window light from camera-left (about 5200 K) with a gentle fill from the other side, soft defined shadows, no flash, no backlight, no colored light. Hyper-realistic sports photography, natural slightly warm color, medium contrast, real skin texture with fine camera grain, no plastic skin, no filters, no vignette.

Format: landscape 3:2 (1536x1024). Keep the whole body and the bar inside the central 4:3 area, because I will crop to 4:3.

Do not include: text, letters, numbers, logos, brand marks, watermarks, arrows, icons, labels, captions, infographic layout, collage, other people, extra or missing fingers, deformed hands, impossible joints, tattoos, jewelry, watch, colored clothing, illustration, 3D render.
```

Comprobar: es el mismo hombre; barbilla sobre la barra; codos abajo y algo adelantados; hombros bajos; cuello neutro (no mira hacia
arriba, como en la hoja); pies sin tocar el suelo; cinco dedos por mano con el pulgar rodeando la barra; sin texto.

### 1b. Fase: `dominada-estricta.inicio.png` (en el mismo chat, tras la principal)

```text
Using the image you just generated as the base, create the START position of the same pull-up. Keep EXACTLY the same man (face, curls, beard, build), the same clothing and sneakers, the same rack, bar, wall and floor, the same lighting, the same camera angle and the same position of the bar in the frame. Change ONLY his body position to an ACTIVE DEAD HANG:
- Arms fully straight (elbows extended, not hyperextended), hands in the same overhand, shoulder-width grip with the thumbs wrapped around the bar.
- Shoulder blades pulled down: his shoulders are visibly depressed and away from his ears and his neck looks long. NOT a passive shrugged hang with the shoulders up around the ears.
- Chest slightly open, ribs down, legs together and straight with a slight hollow-body line, toes pointed, feet clearly off the floor with space beneath them, body perfectly still and vertical, no swing.
- Head neutral, gaze straight ahead.

Format: square 1:1 (1024x1024). Zoom out slightly if needed so the bar and his whole body down to the shoes are visible with margin. No text, logos, arrows or labels anywhere.
```

Comprobar: mismo hombre y misma escena que la principal; brazos estirados; hombros lejos de las orejas (colgado activo); pies sin tocar
el suelo.

## 2. Movilidad de caderas 90/90 — modelo B

### 2a. Principal: `movilidad-caderas.png`

```text
I am attaching 2 reference images of ONE person, "Model B": image 1 = three views of her face (front, three-quarter, profile), image 2 = full body from the front, the side and the back. Generate the new photograph with exactly this same woman: same face, same long dark-brown wavy hair tied in a neat high ponytail, same lean athletic build. She must be clearly recognizable as the same person, not a lookalike. Use the references only for her identity and clothing; ignore their gray backgrounds and their layout.

PHOTOGRAPH TO CREATE: a seated hip mobility exercise, the 90/90 position, in a three-quarter front view.

Outfit: plain charcoal-gray fitted technical short-sleeve t-shirt and plain black fitted athletic shorts above mid-thigh; no logos, text, stripes or prints; no jewelry or watch. Footwear: she is BAREFOOT. Both feet are completely bare: no shoes, no socks, and no sneaker on either foot.

Setting: training area. A warm-gray concrete-look wall in the background, a dark-gray rubber floor, and a forest-green (#153E35) exercise mat about 1 x 2 m under her. Uncluttered, softly out-of-focus background. No other people and no other equipment.

Camera: three-quarter front view from her left side, camera at about 0.9 m height (the height of her seated chest), about 3 m away, 50 mm lens look, no wide-angle distortion. Her whole body and the whole mat are visible with margin. She is centered.

Execution (biomechanically exact; "right" and "left" are HER right and left):
- She sits on the mat facing the camera at a three-quarter angle, torso upright.
- FRONT leg (her right): hip externally rotated; the thigh points forward and slightly out to the right; the knee is bent at 90 degrees; the shin lies on the mat across the front of her body, parallel to her shoulder line and pointing toward her left; the outer side of the shin, the ankle and the foot rest on the mat.
- BACK leg (her left): hip internally rotated; the thigh points straight out to her left side; the knee is bent at 90 degrees; the shin points straight back behind her along the mat; the inner side of the thigh and shin rest on the mat.
- The two thighs form a right angle and both knees are at about 90 degrees.
- Both sit bones are on the mat and the pelvis is level; neither hip is lifted.
- Torso tall with a neutral spine (not rounded), chest open, shoulders relaxed and low, head neutral, gaze forward.
- Hands rest lightly on the mat beside her hips; she is not pushing up or leaning on her hands.
- Calm, relaxed expression, no strain.
- It must NOT look like criss-cross sitting, butterfly pose, sitting on the heels, or a loose cross-legged sit.

Lighting and finish: soft natural window light from camera-left (about 5200 K) with a gentle fill from the other side, soft defined shadows, no flash, no backlight, no colored light. Hyper-realistic sports photography, natural slightly warm color, medium contrast, real skin texture with fine camera grain, no plastic skin, no filters, no vignette.

Format: landscape 3:2 (1536x1024). Keep her whole body and the mat inside the central 4:3 area, because I will crop to 4:3.

Do not include: text, letters, numbers, logos, brand marks, watermarks, arrows, icons, labels, captions, infographic layout, collage, other people, extra or missing fingers, deformed hands or feet, impossible joints, tattoos, jewelry, watch, colored clothing, shoes or socks, illustration, 3D render.
```

Comprobar: la misma mujer (coleta alta, ondas); los dos pies descalzos; rodillas a 90° con la tibia delantera cruzada ante el cuerpo
y la trasera hacia atrás; los dos isquiones en la esterilla; espalda neutra; no postura cruzada ni mariposa.

## 3. Equilibrio en pared — modelo A

### 3a. Principal: `equilibrio-pared.png`

```text
I am attaching 3 reference images of ONE person, "Model A": image 1 = front portrait, image 2 = two head profiles, image 3 = full body seen from the front and from behind. Generate the new photograph with exactly this same man: same dark-brown defined curls (medium-short, with volume on top), same short groomed beard, same lean athletic climber's build. He must be clearly recognizable as the same person, not a lookalike. In this photograph he is seen from behind, so his curly hair, neck, shoulders, back and build must match the "from behind" view in image 3. Use the references only for his identity and clothing; ignore their gray backgrounds and their layout.

PHOTOGRAPH TO CREATE: slab-style balance on a vertical climbing wall. HE IS FACING THE WALL (his chest toward the wall, his back toward the camera).

Outfit: plain charcoal-gray fitted technical short-sleeve t-shirt and plain black athletic shorts above the knee; no logos, text, stripes or prints; no jewelry or watch. Footwear: black climbing shoes with a small yellow rand, no brand marks.

Setting: indoor climbing gym. A vertical (not overhanging) wall made of light warm-gray panels with a regular grid of small perforated bolt holes, with a few resin holds in muted-saturated colors (purple, green, yellow, teal, pink) sparsely placed, and dark-gray floor padding at the bottom. Uncluttered, softly out-of-focus background. No other people.

Camera: behind him, at about 30 degrees off the axis (a rear three-quarter view), at his chest height, about 3 m away, 35 mm lens look, no wide-angle distortion. His whole body, the wall above his head and the floor padding at the bottom are visible with margin. He is centered.

Execution (biomechanically exact; "right" and "left" are HIS right and left):
- He stands on the wall with BOTH FEET on two small footholds, about 50 cm above the floor padding. The toes of the climbing shoes rest on the edges of the footholds, the heels slightly lower, ankles firm, knees almost straight.
- Hips directly over the feet and close to the wall (about 20 cm gap), torso upright. His weight is on his legs.
- His LEFT hand rests lightly on a large hold at chest-to-shoulder height, with the arm nearly straight and the elbow soft. He is NOT pulling on it and NOT hanging from it.
- His RIGHT hand is released from the wall and hangs relaxed at his side.
- Head slightly down, looking toward his feet over his left shoulder.
- Calm, balanced, controlled. It must NOT look like hanging from the arms, crouching, hugging the wall, a high knee step, or palms flat on the wall above the head.

Lighting and finish: soft natural window light from camera-left (about 5200 K) with a gentle fill from the other side, soft defined shadows, no flash, no backlight, no colored light. Hyper-realistic sports photography, natural slightly warm color, medium contrast, real skin texture with fine camera grain, no plastic skin, no filters, no vignette.

Format: landscape 3:2 (1536x1024). Keep his whole body and the wall area around him inside the central 4:3 area, because I will crop to 4:3.

Do not include: text, letters, numbers, logos, brand marks, watermarks, arrows, icons, labels, captions, infographic layout, collage, other people, extra or missing fingers, deformed hands, impossible joints, tattoos, jewelry, watch, colored clothing, illustration, 3D render.
```

Comprobar: de espaldas y mirando a la pared; el mismo hombre (rizos y complexión vistos por detrás); los dos pies sobre presas con los
talones algo bajos; cadera sobre los pies y cerca de la pared; una mano apoyada sin tirar y la otra suelta; sin texto.

## Si la persona no coincide
Responder en el mismo chat: «The person does not match the references. Regenerate the same photograph, matching the face, hair,
beard and build of the attached references more closely. Keep everything else identical.»
