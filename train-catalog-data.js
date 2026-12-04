// ================== ENTRENA — CATÁLOGO BASE DE EJERCICIOS ==================
// Datos empaquetados (funcionan sin conexión). Esquema documentado en train-exercises.js.
// Para añadir un ejercicio basta una entrada nueva en EXERCISES: la interfaz lee el catálogo.
//
// Contenido orientativo de carácter general. Todas las fichas están marcadas como
// «pendiente de revisión»: hasta que las revise una persona cualificada
// (review.status = 'reviewed' con reviewedBy y reviewedAt) la app lo indica.
// Multimedia: solo las fotografías propias del lote P1 (tabla MEDIA, al final); el resto queda con media.items vacío.
// Para añadir una imagen cuando EXISTA el archivo: ver design/IMAGENES-EJERCICIOS.md (assetPath en assets/train/ex/,
// fase y reviewStatus 'verified' solo tras revisarla). La biblioteca nunca deduce rutas a partir del id.
(function (root) {
  'use strict';

  // Categorías de la biblioteca. «planName» es el nombre anterior: lo usan los generadores de planes en sus textos
  // (la lógica de planes sigue la clasificación anterior, ver compat). «hidden»: no se muestra como filtro.
  const CATEGORIES = [
    { id: 'traccion', order: 1, name: 'Fuerza de tracción', icon: 'pull', description: 'Espalda, brazos y hombros al tirar.',
      subcategories: [{ id: 'dominadas', name: 'Dominadas' }, { id: 'remos', name: 'Remos' }, { id: 'jalones', name: 'Jalones y accesorios' }, { id: 'bloqueos', name: 'Bloqueos' }] },
    { id: 'dedos', order: 2, name: 'Fuerza de dedos', planName: 'Dedos y agarre', icon: 'finger', description: 'Fuerza y resistencia de los dedos y el antebrazo.',
      subcategories: [{ id: 'suspensiones', name: 'Suspensiones' }, { id: 'agarres', name: 'Agarres y tirones' }] },
    { id: 'antagonistas', order: 3, name: 'Antagonistas y empuje', planName: 'Antagonistas, hombros y prevención', icon: 'push', description: 'Empujes que equilibran todo lo que tiras al escalar.',
      subcategories: [{ id: 'empuje-horizontal', name: 'Empuje horizontal' }, { id: 'empuje-vertical', name: 'Empuje vertical' }, { id: 'triceps', name: 'Tríceps' }] },
    { id: 'core', order: 4, name: 'Core y tensión corporal', icon: 'core', description: 'Tronco estable para transmitir fuerza.',
      subcategories: [{ id: 'antiextension', name: 'Antiextensión' }, { id: 'flexion-cadera', name: 'Flexión de cadera' }, { id: 'lateral', name: 'Estabilidad lateral' }, { id: 'tension', name: 'Tensión en pared' }] },
    { id: 'piernas', order: 5, name: 'Fuerza de piernas', planName: 'Piernas y trabajo de pies', icon: 'foot', description: 'Fuerza de piernas y precisión al pisar.',
      subcategories: [{ id: 'bilateral', name: 'Sentadillas y bisagras' }, { id: 'unilateral', name: 'A una pierna' }, { id: 'pies', name: 'Trabajo de pies' }] },
    { id: 'prevencion', order: 6, name: 'Estabilidad y prevención', icon: 'shield', description: 'Hombro, escápulas y muñecas fuertes y estables.',
      subcategories: [{ id: 'manguito', name: 'Manguito rotador' }, { id: 'escapulas', name: 'Escápulas' }, { id: 'hombro', name: 'Control y movilidad de hombro' }, { id: 'muneca', name: 'Muñeca y antebrazo' }] },
    { id: 'potencia', order: 7, name: 'Potencia y explosividad', icon: 'bolt', description: 'Fuerza aplicada con rapidez.',
      subcategories: [{ id: 'traccion-explosiva', name: 'Tracción explosiva' }, { id: 'campus', name: 'Campus' }, { id: 'dinamicos', name: 'Dinámicos y coordinación' }, { id: 'cuerpo-entero', name: 'Saltos y lanzamientos' }] },
    { id: 'resistencia', order: 8, name: 'Resistencia específica', icon: 'wave', description: 'Aguantar escalando durante más tiempo.',
      subcategories: [{ id: 'continua', name: 'Continua' }, { id: 'intervalos', name: 'Intervalos y bloques' }, { id: 'acondicionamiento', name: 'Acondicionamiento general' }] },
    { id: 'tecnica', order: 9, name: 'Técnica y coordinación', icon: 'route', description: 'Mover mejor con menos esfuerzo.',
      subcategories: [{ id: 'pies-equilibrio', name: 'Pies y equilibrio' }, { id: 'tactica', name: 'Reposos y proyecto' }] },
    { id: 'movilidad', order: 10, name: 'Movilidad, calentamiento y recuperación', icon: 'flow', description: 'Preparar el cuerpo y recuperarlo.',
      subcategories: [{ id: 'calentamiento', name: 'Calentamiento' }, { id: 'movilidad', name: 'Movilidad' }, { id: 'recuperacion', name: 'Recuperación' }] },
    // Sin ejercicios propios desde la reorganización: se conserva por compatibilidad (planes antiguos y enfoque «Fuerza general»)
    { id: 'general', order: 11, name: 'Fuerza general y acondicionamiento', icon: 'dumbbell', description: 'Base de fuerza y forma física.', hidden: true }
  ];

  const EQUIPMENT = [
    { id: 'rocodromo', name: 'Rocódromo o pared', short: 'Pared' },
    { id: 'multipresa', name: 'Multipresa o regletas', short: 'Multipresa' },
    { id: 'campus', name: 'Campus board', short: 'Campus' },
    { id: 'barra', name: 'Barra de dominadas', short: 'Barra' },
    { id: 'gomas', name: 'Gomas elásticas', short: 'Gomas' },
    { id: 'pesas', name: 'Pesas y mancuernas', short: 'Pesas' },
    { id: 'maquinas', name: 'Máquinas y poleas', short: 'Máquinas' },
    { id: 'peso-corporal', name: 'Peso corporal', short: 'Sin material' },
    { id: 'balon-medicinal', name: 'Balón medicinal', short: 'Balón' }
  ];

  // ── Perfiles de prescripción ───────────────────────────────────────
  // [param, valor inicial, mínimo, máximo, paso, etiqueta]  (omitidos = límites del modelo)
  const P = (param, def, min, max, step, label) => {
    const o = { param, default: def };
    if (min != null) o.min = min;
    if (max != null) o.max = max;
    if (step != null) o.step = step;
    if (label) o.label = label;
    return o;
  };
  const RX = {
    hold: (sets, sec, rest, rpe, extra) => [P('sets', sets, 1, 10), P('holdDurationSeconds', sec, 3, 60, 1), P('restDurationSeconds', rest, 30, 300, 15), P('externalLoadKg', 0, 0, 80, 0.5)].concat(extra || [], [P('rpeTarget', rpe, 0, 10, 1)]),
    reps: (sets, reps, rest, rpe, extra) => [P('sets', sets, 1, 8), P('repetitions', reps, 1, 30), P('restDurationSeconds', rest, 30, 300, 15), P('externalLoadKg', 0, 0, 100, 0.5)].concat(extra || [], [P('rpeTarget', rpe, 0, 10, 1)]),
    bodyReps: (sets, reps, rest, rpe, extra) => [P('sets', sets, 1, 8), P('repetitions', reps, 1, 40), P('restDurationSeconds', rest, 15, 240), P('rpeTarget', rpe, 0, 10, 1)].concat(extra || []),
    timed: (sets, sec, rest, rpe) => [P('sets', sets, 1, 8), P('workDurationSeconds', sec, 10, 600, 5), P('restDurationSeconds', rest, 15, 240, 5), P('rpeTarget', rpe, 0, 10, 1)],
    endurance: (sets, sec, rest, rpe) => [P('sets', sets, 1, 6), P('workDurationSeconds', sec, 300, 3600, 60), P('restDurationSeconds', rest, 0, 600, 30), P('rpeTarget', rpe, 0, 10, 1)],
    attempts: (sets, att, rest, rpe) => [P('sets', sets, 1, 10), P('attempts', att, 1, 10, 1), P('restDurationSeconds', rest, 60, 600, 15), P('rpeTarget', rpe, 0, 10, 1)],
    mobility: (sets, sec, rest) => [P('sets', sets, 1, 4), P('workDurationSeconds', sec, 15, 120, 5), P('restDurationSeconds', rest, 0, 60, 5)]
  };

  const EXERCISES = [];
  // Constructor compacto → ficha completa del esquema
  function ex(id, name, cat, o) {
    const rel = (list) => (list || []).map((r, i) => ({ exerciseId: r[0], reason: r[1], order: i + 1 }));
    const r = o.rel || {};
    EXERCISES.push({
      id, slug: id, name, aliases: o.al || [], shortDescription: o.desc, purpose: o.purpose,
      primaryCategoryId: cat, categoryIds: [cat].concat(o.cats || []), status: 'published',
      schemaVersion: 1, contentVersion: 1,
      abilities: o.ab, bodyAreas: o.body, movementPatterns: o.pat, climbingDisciplines: o.disc || ['general'],
      trainingContexts: o.ctx, technicalLevel: o.tl, physicalDemand: o.pd, durationMin: o.min,
      ...(o.repSec ? { repSec: o.repSec } : {}),
      instructions: {
        setup: o.setup,
        executionSteps: o.steps.map((s, i) => ({ order: i + 1, title: s[0], description: s[1] })),
        breathing: o.br || '',
        keyCues: o.cues || [],
        commonMistakes: (o.mis || []).map(m => ({ name: m[0], correction: m[1] })),
        completionCriteria: o.done || [],
        stopCriteria: o.stop || [],
        coachingNotes: o.notes || ''
      },
      media: { primaryMediaId: null, items: [] },
      equipment: { required: o.eq || [], optional: o.eqo || [], alternatives: o.eqa || [], setupNotes: o.eqn || '' },
      prescriptionSchema: o.rx,
      relations: {
        variants: rel(r.var), regressions: rel(r.reg), progressions: rel(r.prog),
        alternatives: rel(r.alt), prerequisites: rel(r.pre), relatedExercises: rel(r.rel)
      },
      safety: {
        warnings: o.warn || [], stopCriteria: o.stop || [], prerequisites: o.prereq || [],
        supervisionRequired: !!o.sup, sourceReferences: [], minLevel: o.minLevel || 1
      },
      review: { status: 'pending', reviewedBy: null, reviewedAt: null, notes: '' }
    });
  }

  const DOLOR = 'Dolor agudo, punzante o que aumenta durante el ejercicio.';
  const DEDO_WARN = 'Los ejercicios de dedos cargan poleas y tendones: sube la intensidad poco a poco y descansa entre sesiones intensas.';

  // ═══ 1. DEDOS Y AGARRE ═══
  ex('suspension-pasiva', 'Suspensión pasiva en agarre amplio', 'dedos', {
    al: ['colgarse de la barra', 'suspensión pasiva', 'hang pasivo'],
    desc: 'Colgarte con los brazos estirados para acostumbrar dedos, antebrazos y hombros.',
    purpose: 'Introducir la carga sobre los dedos y los hombros con una intensidad baja y controlada.',
    ab: ['fuerza-maxima', 'resistencia'], body: ['dedos', 'antebrazo', 'hombros'], pat: ['isometrico', 'traccion'], ctx: ['principal', 'accesorio'],
    tl: 1, pd: 1, min: 8, eq: ['barra'], eqa: ['multipresa'],
    setup: 'Barra a una altura que permita colgarte sin tocar el suelo con los pies. Agarre amplio y cómodo.',
    steps: [['Agarra la barra', 'Manos algo más separadas que los hombros, pulgares rodeando la barra.'], ['Cuélgate', 'Deja que el peso del cuerpo estire los brazos, con los hombros activos y no encogidos hacia las orejas.'], ['Mantén y baja', 'Aguanta el tiempo marcado y baja los pies al suelo con control.']],
    br: 'Respira con normalidad; no aguantes el aire.',
    cues: ['Hombros alejados de las orejas', 'Cuerpo quieto, sin balanceo'],
    mis: [['Hombros encogidos', 'Empuja ligeramente la barra hacia arriba con los hombros hasta sentir la espalda activa.'], ['Soltarse de golpe', 'Termina la serie antes de que el agarre falle del todo.']],
    done: ['Brazos estirados', 'Tiempo completado sin balanceo'],
    stop: [DOLOR, 'Hormigueo o pérdida de fuerza en los brazos.', 'Dolor en el hombro.'],
    rx: RX.hold(3, 15, 90, 5),
    rel: { prog: [['suspension-regleta', 'Cuando la pasiva te resulte cómoda, pasa a un agarre más pequeño.']], alt: [['suspension-asistida', 'Si te cuesta aguantar el tiempo, reduce el peso con una goma.']], rel: [['trabajo-escapular', 'Mejora el control de los hombros colgado.']] },
    warn: ['Si tienes molestias en hombros o codos, consúltalo antes de colgarte.']
  });
  ex('suspension-regleta', 'Suspensión en regleta', 'dedos', {
    al: ['suspensiones en regleta', 'hang en regleta', 'colgarse de regleta', 'canto', 'crimp'],
    desc: 'Suspensión con los dedos sobre un canto en lugar de una barra.',
    purpose: 'Desarrollar la fuerza de los dedos con un agarre cercano al de la escalada.',
    ab: ['fuerza-maxima'], body: ['dedos', 'antebrazo'], pat: ['isometrico'], disc: ['bloque', 'deportiva'], ctx: ['principal'],
    tl: 2, pd: 2, min: 12, eq: ['multipresa'], eqn: 'Empieza con cantos profundos (≥20 mm) y avanza a otros más pequeños con el tiempo.',
    setup: 'Regleta fija, estable y a una altura que permita colgarte sin apoyar los pies.',
    steps: [['Coloca los dedos', 'Dedos sobre el canto, pulgar sin cruzarse por encima, muñecas neutras.'], ['Cuélgate sin saltar', 'Eleva los pies suavemente o pasa de un apoyo asistido a la suspensión completa.'], ['Aguanta con hombros activos', 'Mantén el tiempo marcado con los hombros estables.'], ['Suelta con control', 'Apoya los pies antes de que el agarre ceda.']],
    br: 'Respiración constante, sin bloquear.',
    cues: ['Dedos relajados pero firmes', 'Hombros activos'],
    mis: [['Colgarse de golpe', 'Carga de forma gradual: primero con los pies apoyados.'], ['Muñecas dobladas', 'Alinea antebrazo y mano.']],
    done: ['Tiempo completado con la técnica estable', 'Sin dolor en los dedos'],
    stop: [DOLOR, 'Dolor en las articulaciones o poleas de los dedos.'],
    rx: RX.hold(4, 10, 120, 7),
    rel: { reg: [['suspension-pasiva', 'Agarre más amplio y menos exigente.'], ['suspension-asistida', 'Reduce la carga con una goma.']], prog: [['max-hang', 'Trabajo de fuerza máxima con más carga.'], ['repeaters', 'Mayor volumen con intervalos.']] },
    warn: [DEDO_WARN], minLevel: 2
  });
  ex('max-hang', 'Max hang', 'dedos', {
    al: ['max hangs', 'suspensión máxima', 'hang máximo', 'colgarse al máximo', 'max hang media llave'],
    desc: 'Suspensiones cortas con carga alta para trabajar la fuerza máxima de dedos.',
    purpose: 'Aumentar la fuerza máxima de los dedos con series cortas y descansos largos.',
    ab: ['fuerza-maxima'], body: ['dedos', 'antebrazo'], pat: ['isometrico'], disc: ['bloque', 'deportiva', 'competicion'], ctx: ['principal'],
    tl: 2, pd: 3, min: 20, eq: ['multipresa'], eqo: ['pesas'], eqn: 'La carga se añade con un cinturón de lastre o se reduce con una goma.',
    setup: 'Calentamiento previo completo. Regleta de tamaño conocido. Controla el tiempo de cada suspensión.',
    steps: [['Prepara la carga', 'Ajusta lastre o asistencia para que la suspensión sea exigente pero técnicamente limpia.'], ['Cuélgate con control', 'Agarre fijo, hombros activos y cuerpo estable.'], ['Aguanta el tiempo marcado', 'Mantén la posición sin balanceo hasta completar el tiempo.'], ['Descansa por completo', 'Respeta el descanso largo: es parte del trabajo.']],
    br: 'Respira con calma; no contengas el aire.',
    cues: ['Calidad antes que carga', 'Termina con margen, no hasta el fallo'],
    mis: [['Subir la carga demasiado deprisa', 'Aumenta poco a poco y solo si la técnica se mantiene.'], ['Descansos cortos', 'Espera el tiempo recomendado entre series.'], ['Entrenar con los dedos cansados', 'Hazlo al principio de la sesión, con el cuerpo descansado.']],
    done: ['Todas las series con la técnica estable', 'Sin dolor articular'],
    stop: [DOLOR, 'Dolor en la polea o en una articulación del dedo.', 'La técnica se rompe: baja la carga o termina.'],
    rx: RX.hold(5, 10, 180, 8),
    rel: { reg: [['suspension-regleta', 'Misma idea con menos carga.'], ['suspension-asistida', 'Con goma para ir más ligero.']], prog: [['suspension-lastrada', 'Mayor carga externa.']], alt: [['repeaters', 'Más volumen y menos intensidad por serie.']] },
    warn: [DEDO_WARN, 'No lo hagas en días consecutivos.'], prereq: ['Experiencia previa con suspensiones en regleta.'], minLevel: 2
  });
  ex('repeaters', 'Repeaters', 'dedos', {
    al: ['repeaters en regleta', 'suspensiones repetidas', 'hangs repetidos'],
    desc: 'Suspensiones cortas con pausas muy breves entre ellas, repetidas varias veces.',
    purpose: 'Acumular volumen de trabajo de dedos con una intensidad moderada.',
    ab: ['fuerza-maxima', 'resistencia'], body: ['dedos', 'antebrazo'], pat: ['isometrico'], disc: ['bloque', 'deportiva'], ctx: ['principal'],
    tl: 2, pd: 3, min: 20, eq: ['multipresa'],
    setup: 'Calentamiento previo. Regleta cómoda y un temporizador de intervalos.',
    steps: [['Cuélgate', 'Agarre estable con hombros activos.'], ['Aguanta una suspensión', 'Mantén el tiempo marcado.'], ['Pausa breve', 'Apoya los pies o descuelga unos segundos y repite.'], ['Cierra la ronda', 'Tras todas las suspensiones de la ronda, descansa por completo antes de la siguiente.']],
    br: 'Respiración constante.', cues: ['Misma técnica de la primera a la última suspensión'],
    mis: [['Elegir un agarre demasiado difícil', 'Escoge uno con el que puedas completar toda la ronda.']],
    done: ['Ronda completa sin perder la técnica'],
    stop: [DOLOR, 'Pérdida de control del agarre.'],
    notes: 'En el plan, cada serie es una suspensión y el descanso es la pausa breve. Para hacer varias rondas, añade el ejercicio varias veces con el descanso largo entre ellas.',
    rx: [P('sets', 6, 1, 10, 1, 'Suspensiones por ronda'), P('holdDurationSeconds', 7, 3, 60, 1), P('restDurationSeconds', 3, 0, 60, 1, 'Pausa'), P('externalLoadKg', 0, 0, 80, 0.5), P('rpeTarget', 7, 0, 10, 1)],
    rel: { reg: [['suspension-regleta', 'Menos volumen y más sencillo.']], alt: [['max-hang', 'Más intensidad con menos volumen.']] },
    warn: [DEDO_WARN], minLevel: 2
  });
  ex('suspension-asistida', 'Suspensión asistida con goma', 'dedos', {
    al: ['hang asistido', 'suspensión con goma', 'colgarse con goma'],
    desc: 'Suspensión con una goma que reduce el peso que soportan los dedos.',
    purpose: 'Trabajar el agarre con una carga ajustable y más baja.',
    ab: ['fuerza-maxima'], body: ['dedos', 'antebrazo'], pat: ['isometrico'], ctx: ['principal', 'accesorio'],
    tl: 1, pd: 2, min: 12, eq: ['gomas', 'barra'], eqa: ['multipresa'],
    setup: 'Goma resistente anclada en un punto alto y estable, con un lazo donde apoyar el pie o la rodilla.',
    steps: [['Apoya en la goma', 'Pie o rodilla en el lazo; manos en el agarre.'], ['Suelta peso a la goma', 'Cuélgate dejando que la goma soporte parte del cuerpo.'], ['Aguanta', 'Mantén el tiempo marcado con los hombros activos.'], ['Baja con control', 'Apoya los pies antes de soltar el agarre.']],
    cues: ['Más goma = menos carga'], mis: [['Anclaje poco fiable', 'Comprueba el anclaje antes de cada serie.']],
    done: ['Tiempo completado con el agarre firme'],
    stop: [DOLOR, 'La goma o el anclaje parecen dañados.'],
    rx: [P('sets', 3, 1, 10), P('holdDurationSeconds', 10, 3, 60, 1), P('restDurationSeconds', 120, 30, 300, 15), P('assistanceKg', 10, 0, 40, 0.5), P('rpeTarget', 6, 0, 10, 1)],
    rel: { prog: [['suspension-regleta', 'Retira la goma y cuélgate con tu peso.']], alt: [['suspension-pasiva', 'Sin goma, con agarre amplio.']] }
  });
  ex('suspension-lastrada', 'Suspensión con lastre', 'dedos', {
    al: ['hang lastrado', 'suspensión lastrada', 'colgarse con peso'],
    desc: 'Suspensión en regleta añadiendo peso al cuerpo.',
    purpose: 'Seguir aumentando la carga de dedos cuando el peso corporal ya no es suficiente.',
    ab: ['fuerza-maxima'], body: ['dedos', 'antebrazo'], pat: ['isometrico'], disc: ['bloque', 'deportiva', 'competicion'], ctx: ['principal'],
    tl: 3, pd: 3, min: 20, eq: ['multipresa', 'pesas'],
    setup: 'Cinturón de lastre bien ajustado. Calentamiento previo. Superficie libre bajo los pies.',
    steps: [['Ajusta el lastre', 'Añade el peso en pasos pequeños.'], ['Cuélgate', 'Hombros activos y agarre firme.'], ['Aguanta', 'Mantén el tiempo marcado sin balanceo.'], ['Baja y descansa', 'Descuelga con control y descansa por completo.']],
    cues: ['Aumenta el lastre en pasos pequeños'], mis: [['Saltar con el lastre puesto', 'Apoya los pies para colgarte y para soltarte.']],
    done: ['Series completas con la técnica estable'],
    stop: [DOLOR, 'Pérdida de control del agarre.'],
    rx: RX.hold(5, 10, 180, 8),
    rel: { reg: [['max-hang', 'Versión con menos carga.']] },
    warn: [DEDO_WARN], prereq: ['Experiencia previa con max hangs.'], minLevel: 3
  });
  ex('agarres-especificos', 'Entrenamiento de agarres específicos', 'dedos', {
    al: ['agarres específicos', 'pinza', 'bolsillos', 'tipos de agarre', 'agarre en pinza'],
    desc: 'Trabajo de agarres distintos: pinza, bolsillos, regleta abierta o cerrada.',
    purpose: 'Preparar los dedos para los tipos de presa que aparecen en las vías.',
    ab: ['fuerza-maxima', 'coordinacion'], body: ['dedos', 'antebrazo'], pat: ['isometrico'], disc: ['bloque', 'deportiva'], ctx: ['accesorio', 'principal'],
    tl: 2, pd: 2, min: 15, eq: ['multipresa'],
    setup: 'Multipresa con distintos tipos de agarre. Empieza con los que te resulten más cómodos.',
    steps: [['Elige el agarre', 'Selecciona uno por serie y mantén los hombros activos.'], ['Cuélgate con apoyo', 'Cárgalo de forma gradual, con los pies en el suelo si lo necesitas.'], ['Aguanta', 'Mantén el tiempo marcado.'], ['Cambia de agarre', 'Descansa y pasa al siguiente.']],
    mis: [['Agarres demasiado pequeños', 'Elige agarres con los que puedas mantener la técnica.']],
    done: ['Todos los agarres trabajados con técnica estable'],
    stop: [DOLOR, 'Molestia en una articulación concreta del dedo.'],
    rx: RX.hold(3, 7, 120, 6),
    rel: { reg: [['suspension-pasiva', 'Agarre amplio y más seguro.']], alt: [['suspension-regleta', 'Un único tipo de agarre.']] },
    warn: [DEDO_WARN], minLevel: 2
  });
  ex('block-pull', 'Block pull', 'dedos', {
    al: ['block pull · máx', 'block pull', 'tirón de bloque', 'bloque con peso'],
    desc: 'Tirar con los dedos de un bloque cargado de peso sin levantar el cuerpo.',
    purpose: 'Trabajar la fuerza máxima de dedos con una carga externa muy precisa.',
    ab: ['fuerza-maxima'], body: ['dedos', 'antebrazo', 'espalda'], pat: ['isometrico', 'traccion'], disc: ['bloque', 'competicion'], ctx: ['principal'],
    tl: 3, pd: 3, min: 20, eq: ['multipresa', 'pesas'],
    setup: 'Bloque o canto con una cuerda y un sistema de carga estable. Calentamiento completo.',
    steps: [['Prepara la carga', 'Fija el peso y comprueba el sistema.'], ['Agarra el bloque', 'Dedos sobre el canto, espalda neutra.'], ['Tira con control', 'Eleva el peso de forma progresiva, sin tirones.'], ['Suelta con control', 'Baja el peso y descansa.']],
    mis: [['Tirones bruscos', 'Aplica la fuerza de forma progresiva.']],
    done: ['Series completas con la técnica estable'],
    stop: [DOLOR, 'Molestias en la espalda baja.'],
    rx: RX.hold(4, 7, 180, 8),
    rel: { reg: [['max-hang', 'Suspensión con peso corporal.']] },
    warn: [DEDO_WARN], prereq: ['Experiencia previa con trabajo intenso de dedos.'], sup: false, minLevel: 3
  });

  // ═══ 2. FUERZA DE TRACCIÓN ═══
  ex('dominada-estricta', 'Dominada estricta', 'traccion', {
    al: ['dominadas', 'dominadas estrictas', 'pull up', 'pull-up'],
    desc: 'Subir el cuerpo hasta pasar la barbilla de la barra, sin impulso.',
    purpose: 'Desarrollar fuerza de tracción de espalda y brazos.',
    ab: ['fuerza-maxima'], body: ['espalda', 'hombros'], pat: ['traccion'], ctx: ['principal'],
    tl: 1, pd: 2, min: 12, eq: ['barra'],
    setup: 'Barra estable. Agarre algo más ancho que los hombros, palmas hacia delante.',
    steps: [['Cuélgate con hombros activos', 'Brazos estirados y escápulas ligeramente bajas.'], ['Sube', 'Lleva el pecho hacia la barra tirando con codos y espalda.'], ['Pasa la barbilla', 'Sin balanceo ni impulso de piernas.'], ['Baja con control', 'Vuelve a la posición inicial con los brazos estirados.']],
    br: 'Expulsa el aire al subir y toma aire al bajar.',
    cues: ['Codos hacia el suelo', 'Cuerpo en bloque'],
    mis: [['Balancearse', 'Contrae el core y mantén el cuerpo recto.'], ['Recorrido incompleto', 'Baja hasta estirar los brazos y sube hasta pasar la barbilla.']],
    done: ['Barbilla sobre la barra', 'Brazos estirados abajo'],
    stop: [DOLOR, 'Dolor en el codo o en el hombro.'],
    rx: RX.reps(4, 5, 150, 7),
    rel: { reg: [['dominada-asistida', 'Con goma o apoyo.'], ['remo-invertido', 'Tracción horizontal más sencilla.']], prog: [['dominada-lastrada', 'Añade peso.'], ['dominada-explosiva', 'Tracción con velocidad.']], alt: [['jalon-polea', 'Movimiento similar en máquina.']] },
    warn: ['Si notas molestias en el codo, reduce el volumen y consulta con un profesional.']
  });
  ex('dominada-lastrada', 'Dominada lastrada', 'traccion', {
    al: ['dominadas lastradas', 'dominada con peso', 'weighted pull up', 'weighted pullup'],
    desc: 'Dominada añadiendo peso al cuerpo.',
    purpose: 'Seguir progresando en fuerza de tracción cuando la dominada con peso corporal ya es cómoda.',
    ab: ['fuerza-maxima'], body: ['espalda', 'hombros'], pat: ['traccion'], ctx: ['principal'],
    tl: 2, pd: 3, min: 15, eq: ['barra', 'pesas'],
    setup: 'Cinturón de lastre o mochila bien sujeta. Calentamiento previo.',
    steps: [['Ajusta el lastre', 'Empieza con poco peso y sube de forma gradual.'], ['Cuélgate con hombros activos', 'Sin balanceo.'], ['Sube con control', 'Barbilla sobre la barra sin impulso.'], ['Baja completo', 'Hasta estirar los brazos.']],
    mis: [['Demasiado peso', 'Si pierdes recorrido o técnica, reduce el lastre.']],
    done: ['Recorrido completo en todas las repeticiones'],
    stop: [DOLOR, 'Dolor en codos u hombros.'],
    rx: RX.reps(4, 4, 180, 8),
    rel: { reg: [['dominada-estricta', 'Sin peso adicional.']] },
    warn: ['Aumenta el peso poco a poco.'], prereq: ['Varias dominadas estrictas con buena técnica.'], minLevel: 2
  });
  ex('dominada-asistida', 'Dominada asistida', 'traccion', {
    al: ['dominadas asistidas', 'dominada con goma', 'dominada asistida con goma'],
    desc: 'Dominada con ayuda de una goma o una máquina que reduce el peso a levantar.',
    purpose: 'Aprender el movimiento y ganar fuerza hasta poder hacer dominadas con tu peso.',
    ab: ['fuerza-maxima'], body: ['espalda', 'hombros'], pat: ['traccion'], ctx: ['principal', 'accesorio'],
    tl: 1, pd: 1, min: 10, eq: ['barra', 'gomas'], eqa: ['maquinas'],
    setup: 'Goma resistente en la barra, con el pie o la rodilla en el lazo. También se puede usar una máquina asistida.',
    steps: [['Colócate en la goma', 'Pie o rodilla en el lazo y manos en la barra.'], ['Sube', 'Tira con los codos hacia el suelo hasta pasar la barbilla.'], ['Baja con control', 'Hasta estirar los brazos.']],
    mis: [['Rebotar con la goma', 'Controla la bajada.']],
    done: ['Recorrido completo'], stop: [DOLOR],
    rx: [P('sets', 3, 1, 8), P('repetitions', 6, 1, 30), P('restDurationSeconds', 120, 30, 300, 15), P('assistanceKg', 15, 0, 60, 0.5), P('rpeTarget', 6, 0, 10, 1)],
    rel: { reg: [['remo-invertido', 'Tracción horizontal más sencilla.'], ['jalon-polea', 'Movimiento similar en máquina.']], prog: [['dominada-estricta', 'Reduce la asistencia hasta quitarla.']] }
  });
  ex('bloqueo-isometrico', 'Bloqueo isométrico', 'traccion', {
    al: ['lock off', 'lock-off', 'bloqueos isométricos', 'bloqueo de brazo'],
    desc: 'Mantener el cuerpo en una posición fija con el brazo flexionado.',
    purpose: 'Ganar fuerza para sostener posiciones de bloqueo en pared.',
    ab: ['fuerza-maxima', 'control-corporal'], body: ['espalda', 'hombros'], pat: ['isometrico', 'traccion'], disc: ['bloque', 'deportiva'], ctx: ['principal', 'accesorio'],
    tl: 2, pd: 2, min: 10, eq: ['barra'], eqa: ['multipresa'],
    setup: 'Barra estable y espacio libre para subir y bajar.',
    steps: [['Sube a la posición', 'Lleva la barbilla sobre la barra o el codo a 90°.'], ['Mantén', 'Aguanta la posición sin balanceo.'], ['Baja con control', 'Hasta estirar los brazos.']],
    mis: [['Encoger los hombros', 'Mantén las escápulas activas.']],
    done: ['Posición mantenida el tiempo marcado'], stop: [DOLOR, 'Dolor en el codo.'],
    rx: RX.hold(3, 5, 120, 7),
    rel: { reg: [['dominada-asistida', 'Con asistencia.']], rel: [['dominada-lastrada', 'Con peso.']] }, minLevel: 1
  });
  ex('remo-invertido', 'Remo invertido', 'traccion', {
    al: ['remo horizontal', 'remo en barra baja', 'inverted row'],
    desc: 'Tracción horizontal tumbado bajo una barra baja.',
    purpose: 'Construir fuerza de espalda con un movimiento más accesible que la dominada.',
    ab: ['fuerza-maxima'], body: ['espalda', 'hombros'], pat: ['traccion'], ctx: ['principal', 'accesorio'],
    tl: 1, pd: 1, min: 10, eq: ['barra'], eqa: ['maquinas'],
    setup: 'Barra a la altura de la cadera. Cuerpo recto bajo la barra.',
    steps: [['Colócate bajo la barra', 'Agarre algo más ancho que los hombros, cuerpo recto.'], ['Tira', 'Lleva el pecho hacia la barra juntando las escápulas.'], ['Baja con control', 'Hasta estirar los brazos.']],
    mis: [['Caderas caídas', 'Aprieta glúteos y abdomen.']],
    done: ['Pecho cerca de la barra con el cuerpo recto'], stop: [DOLOR],
    rx: RX.reps(3, 8, 90, 6),
    rel: { prog: [['dominada-asistida', 'Tracción vertical asistida.']], alt: [['jalon-polea', 'Movimiento similar en máquina.']] }
  });
  ex('jalon-polea', 'Jalón en polea', 'traccion', {
    al: ['jalones', 'jalón al pecho', 'lat pulldown'],
    desc: 'Tirar de una barra desde arriba hacia el pecho en una máquina de poleas.',
    purpose: 'Trabajar la tracción vertical con una carga fácil de regular.',
    ab: ['fuerza-maxima'], body: ['espalda', 'hombros'], pat: ['traccion'], ctx: ['principal', 'accesorio'],
    tl: 1, pd: 1, min: 10, eq: ['maquinas'],
    setup: 'Ajusta el asiento para que los muslos queden fijos bajo el apoyo.',
    steps: [['Agarra la barra', 'Algo más ancho que los hombros.'], ['Tira hacia el pecho', 'Lleva los codos hacia abajo y atrás.'], ['Vuelve con control', 'Sin dejar que el peso tire de ti.']],
    mis: [['Echarse hacia atrás', 'Mantén el tronco casi vertical.']],
    done: ['Recorrido completo y controlado'], stop: [DOLOR],
    rx: RX.reps(3, 10, 90, 6),
    rel: { prog: [['dominada-asistida', 'Con tu peso corporal.']] }
  });
  ex('pullover-isometrico', 'Pullover isométrico', 'traccion', {
    al: ['pullover isométrico', 'pullover'],
    desc: 'Mantener una posición de pullover con tensión continua en dorsales y hombros.',
    purpose: 'Reforzar la zona dorsal y del hombro de forma controlada.',
    ab: ['fuerza-maxima', 'control-corporal'], body: ['espalda', 'hombros', 'core'], pat: ['isometrico', 'traccion'], ctx: ['accesorio'],
    tl: 1, pd: 1, min: 8, eq: ['gomas'], eqa: ['maquinas', 'pesas'],
    setup: 'Goma anclada en un punto alto o una polea. Postura estable.',
    steps: [['Colócate', 'Brazos extendidos agarrando la goma o la polea.'], ['Tira hacia abajo', 'Con los brazos casi estirados, lleva la resistencia hacia las caderas.'], ['Mantén', 'Aguanta la tensión el tiempo marcado.'], ['Vuelve con control', 'Sin perder la posición del tronco.']],
    mis: [['Arquear la espalda', 'Mantén el abdomen firme.']],
    done: ['Tensión mantenida sin compensar con el tronco'], stop: [DOLOR, 'Dolor en el hombro.'],
    rx: RX.hold(3, 7, 90, 6),
    rel: { rel: [['trabajo-escapular', 'Control de las escápulas.']] }
  });

  // ═══ 3. POTENCIA Y EXPLOSIVIDAD ═══
  ex('campus-board', 'Campus board', 'potencia', {
    al: ['campus board · 1-5-9', 'campus 1-5-9', 'campuseo', 'campusing', 'campus'],
    desc: 'Subir por peldaños con las manos y sin apoyo de pies para trabajar potencia de dedos y brazos.',
    purpose: 'Mejorar la capacidad de generar fuerza con rapidez en los dedos y los brazos.',
    ab: ['potencia'], body: ['dedos', 'antebrazo', 'espalda', 'hombros'], pat: ['dinamico', 'traccion'], disc: ['bloque', 'competicion'], ctx: ['principal'],
    tl: 3, pd: 3, min: 20, eq: ['campus'],
    setup: 'Calentamiento muy completo. Peldaños de tamaño cómodo. Colchoneta debajo.',
    steps: [['Cuélgate', 'Dedos en el peldaño inicial, cuerpo estable.'], ['Sube con control', 'Mueve una mano al siguiente peldaño con un tirón firme.'], ['Alterna', 'Continúa con la otra mano siguiendo el patrón de la serie.'], ['Baja con control', 'Suelta y cae sobre la colchoneta o baja con los pies.']],
    mis: [['Empezar sin calentar', 'Dedica antes tiempo al calentamiento.'], ['Peldaños demasiado pequeños', 'Elige peldaños con los que puedas mantener el control.']],
    done: ['Serie completa con movimientos controlados'],
    stop: [DOLOR, 'Dolor en los dedos o en los hombros.', 'Pérdida de coordinación por fatiga.'],
    rx: RX.reps(4, 5, 180, 8),
    rel: { reg: [['dino', 'Menos exigente para los dedos.'], ['dominada-explosiva', 'Potencia de tracción sin cargar los dedos al límite.']], pre: [['max-hang', 'Una base sólida de fuerza de dedos.'], ['dominada-estricta', 'Una base de tracción.']] },
    warn: ['Es de las prácticas más exigentes para los dedos y los hombros.', DEDO_WARN], prereq: ['Varios años de escalada y fuerza de dedos desarrollada.'], sup: true, minLevel: 3
  });
  ex('dino', 'Dino (lanzamiento dinámico)', 'potencia', {
    al: ['dynos a dedo', 'dynos', 'dyno', 'dinos', 'lanzamientos dinámicos', 'lanzamiento dinámico'],
    desc: 'Lanzarte de un agarre a otro con un impulso explosivo.',
    purpose: 'Entrenar la coordinación y la potencia de los movimientos dinámicos.',
    ab: ['potencia', 'coordinacion'], body: ['espalda', 'hombros', 'piernas', 'dedos'], pat: ['dinamico'], disc: ['bloque', 'competicion'], ctx: ['principal'],
    tl: 2, pd: 2, min: 15, eq: ['rocodromo'],
    setup: 'Pared con buena colchoneta y agarres fáciles de coger. Calentamiento previo.',
    steps: [['Elige el movimiento', 'Un agarre inicial cómodo y uno final alcanzable.'], ['Carga con las piernas', 'Flexiona y empuja desde los pies para ganar impulso.'], ['Lanza', 'Estira el brazo hacia el agarre final.'], ['Controla la caída', 'Cae sobre la colchoneta o frena el balanceo.']],
    mis: [['Tirar solo con los brazos', 'Empieza el movimiento desde las piernas.'], ['Agarre final muy pequeño', 'Elige agarres amplios.']],
    done: ['Agarre final alcanzado con control'],
    stop: [DOLOR, 'Caídas fuera de la colchoneta.'],
    rx: RX.attempts(4, 3, 120, 7),
    rel: { reg: [['movimientos-contacto', 'Misma coordinación con menos impacto.']], prog: [['campus-board', 'Potencia en peldaños.']] },
    warn: ['Asegura una zona de caída libre y colchonetas.'], minLevel: 2
  });
  ex('dominada-explosiva', 'Dominada explosiva', 'potencia', {
    al: ['dominadas explosivas', 'pull up explosivo'],
    desc: 'Dominada subiendo con la máxima velocidad posible.',
    purpose: 'Desarrollar potencia de tracción.',
    ab: ['potencia', 'fuerza-maxima'], body: ['espalda', 'hombros'], pat: ['traccion', 'dinamico'], ctx: ['principal'],
    tl: 2, pd: 3, min: 12, eq: ['barra'],
    setup: 'Barra estable. Calentamiento previo y buena técnica de dominada.',
    steps: [['Cuélgate', 'Brazos estirados y hombros activos.'], ['Sube con rapidez', 'Tira con fuerza buscando llevar el pecho a la barra.'], ['Baja con control', 'Vuelve sin caer de golpe.']],
    mis: [['Perder la técnica por la velocidad', 'Detén la serie si el movimiento se descontrola.']],
    done: ['Subida rápida con técnica limpia'], stop: [DOLOR, 'Dolor en codos u hombros.'],
    rx: RX.reps(4, 3, 150, 8),
    rel: { pre: [['dominada-estricta', 'Varias dominadas estrictas con control.']], alt: [['campus-board', 'Potencia en peldaños.']] },
    warn: ['Exige tendones y articulaciones preparados.'], prereq: ['Dominada estricta controlada.'], minLevel: 2
  });
  ex('movimientos-contacto', 'Movimientos de contacto', 'potencia', {
    al: ['coordinación y contacto', 'ejercicios de coordinación', 'tocar y soltar', 'contacto en pared'],
    desc: 'Ejercicios de coordinación en pared que trabajan la velocidad de movimiento con poco impacto.',
    purpose: 'Mejorar la coordinación entre manos y pies antes de pasar a movimientos más explosivos.',
    ab: ['coordinacion', 'potencia'], body: ['hombros', 'core', 'piernas'], pat: ['dinamico'], disc: ['bloque', 'deportiva'], ctx: ['tecnica', 'accesorio'],
    tl: 1, pd: 1, min: 10, eq: ['rocodromo'],
    setup: 'Pared con buenos agarres y una pendiente moderada.',
    steps: [['Colócate cómodo', 'Pies y manos en agarres amplios.'], ['Toca un punto', 'Toca otro agarre con una mano sin soltar el resto.'], ['Vuelve', 'Regresa a la posición inicial y repite alternando.']],
    mis: [['Ir demasiado rápido', 'Prioriza la precisión sobre la velocidad.']],
    done: ['Contactos precisos sin perder el equilibrio'], stop: [DOLOR],
    rx: RX.attempts(3, 6, 90, 5),
    rel: { prog: [['dino', 'Movimiento dinámico completo.']], rel: [['cambios-centro-gravedad', 'Cambios de peso.']] }
  });

  // ═══ 4. RESISTENCIA ESPECÍFICA ═══
  ex('arc', 'ARC (resistencia aeróbica)', 'resistencia', {
    al: ['arc en panel', 'arc · panel 45°', 'arc · panel 30°', 'arc panel', 'aerobic restoration and capillarity', 'resistencia aeróbica'],
    desc: 'Escalar de forma continua a baja intensidad durante mucho tiempo.',
    purpose: 'Mejorar la capacidad de aguantar escalando sin acumular fatiga excesiva.',
    ab: ['resistencia'], body: ['antebrazo', 'espalda', 'piernas'], pat: ['locomocion'], disc: ['deportiva', 'bloque'], ctx: ['principal'],
    tl: 1, pd: 2, min: 30, eq: ['rocodromo'],
    setup: 'Panel o pared con agarres cómodos y una inclinación moderada. Sin objetivos de dificultad.',
    steps: [['Elige un recorrido fácil', 'Que puedas escalar sin sentir el antebrazo muy cargado.'], ['Escala sin parar', 'Traversa o sube y baja de forma continua.'], ['Mantén la intensidad baja', 'Si notas bombeo excesivo, reduce la dificultad.'], ['Termina con calma', 'Acaba el tiempo y descansa.']],
    br: 'Respiración regular y calmada.', cues: ['Fluidez continua', 'Sin quedarte colgado'],
    mis: [['Ir demasiado fuerte', 'Debe ser cómodo: baja la dificultad.'], ['Parar a descansar a menudo', 'Busca reposos mientras sigues moviéndote.']],
    done: ['Tiempo completo sin parar', 'Sensación de esfuerzo moderado'], stop: [DOLOR, 'Mareo o malestar.'],
    rx: RX.endurance(2, 1200, 300, 5),
    rel: { prog: [['circuito-4x4', 'Intensidad mayor.']], alt: [['travesias-continuas', 'Mismo concepto en travesía.']] }
  });
  ex('travesias-continuas', 'Travesías continuas', 'resistencia', {
    al: ['travesías largas', 'travesías', 'traversar', 'travesía continua'],
    desc: 'Recorrer la pared lateralmente sin parar, a un ritmo constante.',
    purpose: 'Desarrollar la resistencia con un trabajo continuo en pared.',
    ab: ['resistencia', 'tecnica'], body: ['antebrazo', 'piernas', 'core'], pat: ['locomocion'], disc: ['bloque', 'deportiva'], ctx: ['principal', 'accesorio'],
    tl: 1, pd: 2, min: 20, eq: ['rocodromo'],
    setup: 'Zona de pared con espacio para traversar y agarres cómodos.',
    steps: [['Empieza cómodo', 'Elige una línea fácil y mantén los pies cerca del suelo si es posible.'], ['Traversa sin parar', 'Muévete con un ritmo estable.'], ['Cambia de sentido', 'Al llegar al final, vuelve sin detenerte.']],
    mis: [['Acelerar y fatigarse pronto', 'Mantén un ritmo constante.']],
    done: ['Tiempo marcado completado'], stop: [DOLOR, 'Malestar o mareo.'],
    rx: RX.endurance(3, 600, 240, 6),
    rel: { alt: [['arc', 'Mismo concepto con más intensidad baja.']] }
  });
  ex('circuito-4x4', 'Circuito 4×4', 'resistencia', {
    al: ['4×4 bloque', '4x4 bloque', '4x4', 'cuatro por cuatro', '4×4'],
    desc: 'Cuatro problemas de bloque encadenados, repetidos cuatro veces con descanso entre rondas.',
    purpose: 'Entrenar la resistencia de fuerza en pared con intensidad media-alta.',
    ab: ['resistencia', 'fuerza-maxima'], body: ['antebrazo', 'espalda', 'core'], pat: ['locomocion'], disc: ['bloque'], ctx: ['principal'],
    tl: 2, pd: 3, min: 30, eq: ['rocodromo'],
    setup: 'Cuatro problemas de bloque de dificultad moderada, que puedas completar con seguridad aunque estés cansado.',
    steps: [['Elige los problemas', 'Cuatro bloques de dificultad similar y por debajo de tu límite.'], ['Encadénalos', 'Escala los cuatro seguidos sin descanso.'], ['Descansa', 'Descansa lo indicado entre rondas.'], ['Repite', 'Completa las cuatro rondas.']],
    mis: [['Elegir bloques demasiado duros', 'Deben poder repetirse con control.']],
    done: ['Cuatro rondas completadas'], stop: [DOLOR, 'La técnica se deteriora con riesgo de caída.'],
    rx: RX.attempts(4, 4, 240, 7),
    rel: { reg: [['arc', 'Menor intensidad.'], ['travesias-continuas', 'Trabajo continuo más suave.']], prog: [['intervalos-pared', 'Intervalos específicos.']] }, minLevel: 2
  });
  ex('intervalos-pared', 'Intervalos en pared', 'resistencia', {
    al: ['intervalos en pared', 'intervalos de escalada'],
    desc: 'Bloques de escalada intensa alternados con descanso, siguiendo tiempos fijos.',
    purpose: 'Mejorar la capacidad de recuperar y volver a esforzarte durante la escalada.',
    ab: ['resistencia'], body: ['antebrazo', 'espalda', 'core'], pat: ['locomocion'], disc: ['deportiva', 'bloque'], ctx: ['principal'],
    tl: 2, pd: 3, min: 25, eq: ['rocodromo'],
    setup: 'Línea o circuito que puedas repetir. Cronómetro de intervalos.',
    steps: [['Prepárate', 'Colócate al inicio de la línea.'], ['Escala el intervalo', 'Escala de forma continua durante el tiempo marcado.'], ['Descansa', 'Descansa lo indicado.'], ['Repite', 'Completa las series previstas.']],
    mis: [['Intervalos demasiado largos', 'Ajusta el tiempo para mantener la calidad.']],
    done: ['Todos los intervalos completados'], stop: [DOLOR, 'Pérdida de control por fatiga.'],
    rx: RX.timed(4, 60, 120, 7),
    rel: { reg: [['circuito-4x4', 'Estructura más sencilla.']] }, minLevel: 2
  });
  ex('repeticion-secciones', 'Repetición de secciones', 'resistencia', {
    al: ['repetir secciones clave', 'repetir secciones', 'secciones clave'],
    desc: 'Repetir una parte concreta de una vía o problema para mejorarla.',
    purpose: 'Afinar los movimientos clave y acumular volumen específico.',
    ab: ['resistencia', 'tecnica'], body: ['antebrazo', 'espalda', 'piernas'], pat: ['locomocion'], disc: ['bloque', 'deportiva'], ctx: ['principal', 'tecnica'],
    tl: 2, pd: 2, min: 20, eq: ['rocodromo'],
    setup: 'Identifica la sección que quieres trabajar y asegura una caída segura.',
    steps: [['Elige la sección', 'Un tramo de pocos movimientos.'], ['Escala con calidad', 'Concéntrate en la forma de cada movimiento.'], ['Descansa y repite', 'Descansa lo suficiente para mantener la calidad.']],
    mis: [['Repetir sin pensar', 'Cambia algo en cada intento.']],
    done: ['Sección repetida con fluidez'], stop: [DOLOR],
    rx: RX.attempts(4, 3, 180, 7),
    rel: { alt: [['trabajo-proyecto', 'Trabajar un proyecto completo.']] }
  });

  // — Bloque de escalada de la sesión (fichas R: la segunda mitad de la sesión se escala) —
  // repSec = segundos que lleva cada intento o vuelta; sirve para calcular cuánto dura el ejercicio.
  ex('piramide-bloque', 'Pirámide de grados en bloque', 'resistencia', {
    al: ['pirámide de grados', 'pirámide de bloques', 'pirámide', 'escalera de grados', 'pyramid'],
    desc: 'Encadenar bloques subiendo de grado desde dos por debajo del tuyo hasta uno por encima.',
    purpose: 'Acumular intentos de calidad cerca de tu límite, con el volumen justo y una regla clara para cuando fallas.',
    ab: ['fuerza-maxima', 'tecnica'], body: ['dedos', 'antebrazo', 'espalda', 'core'], pat: ['locomocion'], disc: ['bloque'], ctx: ['principal'],
    tl: 1, pd: 2, min: 30, eq: ['rocodromo'], repSec: 90,
    setup: 'Elige los bloques antes de empezar: dos de dos grados por debajo del tuyo, dos de un grado por debajo, uno de tu grado y uno de un grado más.',
    steps: [['Empieza abajo', 'Escala los bloques de dos grados menos que el tuyo. Sirven para entrar en calor con calidad.'], ['Sube un escalón', 'Pasa a los de un grado menos y después a los de tu grado.'], ['Prueba el de arriba', 'Intenta el bloque de un grado más. Descansa entre intentos lo que marca la serie.'], ['Si fallas, baja', 'Si no encadenas un bloque, baja un grado y encadena dos de ese grado antes de volver a subir.']],
    br: 'Respira antes de cada intento y en los reposos.',
    cues: ['Cada intento, con intención', 'Descansa de verdad entre bloques'],
    mis: [['Intentar el bloque difícil sin descansar', 'Respeta el descanso: el objetivo es la calidad, no acumular caídas.'], ['Saltarse la regla de bajar', 'Si fallas, baja y encadena dos: así sumas volumen sin quemarte.']],
    done: ['Todos los escalones completados o bajados según la regla', 'Movimientos controlados hasta el final'],
    stop: [DOLOR, 'Dolor en dedos u hombros al tirar.', 'Caídas sin control por cansancio.'],
    notes: 'Cada serie es un escalón de la pirámide; los intentos son los bloques que encadenas en ese escalón.',
    rx: [P('sets', 5, 3, 8, 1, 'Escalones'), P('attempts', 2, 1, 4, 1, 'Bloques por escalón'), P('restDurationSeconds', 180, 60, 420, 15), P('rpeTarget', 8, 0, 10, 1)],
    rel: { alt: [['piramide-vias', 'La misma idea en vías.']], rel: [['trabajo-proyecto', 'Intentos al límite en un solo bloque.']] }
  });
  ex('piramide-vias', 'Pirámide de grados en vía', 'resistencia', {
    al: ['pirámide de vías', 'pirámide en vía', 'escalera de grados en vía'],
    desc: 'Escalar vías subiendo de grado desde dos por debajo del tuyo hasta uno por encima.',
    purpose: 'Sumar vías cerca de tu grado con una progresión clara y una regla para cuando fallas.',
    ab: ['resistencia', 'tecnica'], body: ['antebrazo', 'espalda', 'piernas'], pat: ['locomocion'], disc: ['deportiva'], ctx: ['principal'],
    tl: 1, pd: 2, min: 40, eq: ['rocodromo'], repSec: 360,
    setup: 'Elige las vías antes de empezar: una de dos grados menos que el tuyo, una de un grado menos, una de tu grado y una de un grado más.',
    steps: [['Empieza abajo', 'Escala la vía de dos grados menos para entrar con buena técnica.'], ['Sube un escalón', 'Sigue con la de un grado menos y después con la de tu grado.'], ['Intenta la de arriba', 'Prueba la vía de un grado más con todo el descanso.'], ['Si fallas, baja', 'Si caes, baja un grado y haz dos vías de ese grado antes de volver a subir.']],
    br: 'Respira en cada reposo de la vía y entre vías.',
    cues: ['Cada vía, a encadenar', 'Descanso completo entre vías'],
    mis: [['Ir directo a la vía difícil', 'Los escalones de abajo preparan la de arriba.']],
    done: ['Todos los escalones completados o bajados según la regla'],
    stop: [DOLOR, 'Mareo o cansancio que rompe la técnica de seguridad.'],
    notes: 'Cada serie es un escalón de la pirámide: una vía, o dos si tuviste que bajar.',
    rx: [P('sets', 4, 2, 6, 1, 'Escalones'), P('attempts', 1, 1, 3, 1, 'Vías por escalón'), P('restDurationSeconds', 300, 120, 600, 30), P('rpeTarget', 8, 0, 10, 1)],
    rel: { alt: [['piramide-bloque', 'La misma idea en bloque.']] }
  });
  ex('vueltas-encadenadas', 'Vueltas encadenadas en vía', 'resistencia', {
    al: ['doble vuelta', 'vueltas seguidas', 'subir y volver a subir', 'laps', 'vía doble'],
    desc: 'Escalar una vía, bajar y volver a subirla enseguida; después, descanso corto y otra ronda.',
    purpose: 'Entrenar la resistencia de fuerza: seguir escalando bien con el antebrazo cargado.',
    ab: ['resistencia'], body: ['antebrazo', 'espalda', 'core'], pat: ['locomocion'], disc: ['deportiva'], ctx: ['principal'],
    tl: 1, pd: 3, min: 30, eq: ['rocodromo'], repSec: 240,
    setup: 'Una vía que encadenes con seguridad, uno o dos grados por debajo del tuyo. Con autobloqueante o con alguien que te asegure atento.',
    steps: [['Primera vuelta', 'Escala la vía a buen ritmo, sin pararte en los reposos más de lo necesario.'], ['Bajas y vuelves a subir', 'Al llegar al suelo, vuelve a empezar enseguida, sin soltar la cuerda.'], ['Descansa', 'Al terminar las vueltas de la ronda, descansa lo indicado.'], ['Repite la ronda', 'Completa las rondas previstas.']],
    br: 'Respira largo en los reposos de la vía.',
    cues: ['Ritmo constante', 'Pies precisos aunque estés cargado'],
    mis: [['Elegir una vía demasiado dura', 'Debe salir también con el antebrazo cargado.'], ['Descansar en el suelo entre vueltas', 'La segunda vuelta empieza enseguida.']],
    done: ['Todas las rondas completadas sin caídas'],
    stop: [DOLOR, 'Pérdida de control que haga insegura la escalada.'],
    notes: 'Cada serie es una ronda; los intentos son las vueltas seguidas a la vía.',
    rx: [P('sets', 4, 2, 6, 1, 'Rondas'), P('attempts', 2, 2, 4, 1, 'Vueltas seguidas'), P('restDurationSeconds', 60, 60, 600, 15), P('rpeTarget', 8, 0, 10, 1)],
    rel: { reg: [['arc', 'Menos intensidad, más tiempo.']], alt: [['circuito-4x4', 'La misma idea en bloque.']] },
    minLevel: 2
  });

  // ═══ 5. PIERNAS Y TRABAJO DE PIES ═══
  ex('sentadilla-una-pierna-goma', 'Sentadilla a una pierna con goma', 'piernas', {
    al: ['sentadilla a una pierna', 'sentadilla unilateral con goma', 'sentadilla con goma'],
    desc: 'Sentadilla sobre una pierna con una goma que ayuda a controlar el movimiento.',
    purpose: 'Ganar fuerza y estabilidad unilateral de pierna.',
    ab: ['fuerza-maxima', 'control-corporal'], body: ['piernas', 'caderas', 'tobillos'], pat: ['unilateral', 'empuje'], ctx: ['principal', 'accesorio'],
    tl: 2, pd: 2, min: 10, eq: ['gomas'],
    setup: 'Goma anclada en un punto alto y estable, sujeta con las manos para ayudarte.',
    steps: [['Apoya en una pierna', 'La otra queda adelantada, sin apoyar.'], ['Baja con control', 'Flexiona la rodilla manteniendo el pie firme.'], ['Sube', 'Empuja con el pie y estira la pierna, usando la goma para ayudar.']],
    mis: [['Rodilla hacia dentro', 'Alinea la rodilla con la punta del pie.']],
    done: ['Recorrido controlado sin perder el equilibrio'], stop: [DOLOR, 'Dolor en la rodilla.'],
    rx: RX.bodyReps(3, 6, 90, 6),
    rel: { prog: [['pistol-asistida', 'Más recorrido con ayuda.']], alt: [['sentadilla-bulgara', 'Otra opción unilateral.']] }
  });
  ex('pistol-asistida', 'Pistol squat asistida', 'piernas', {
    al: ['pistol squat', 'pistol', 'sentadilla pistol'],
    desc: 'Sentadilla a una pierna con recorrido completo, con ayuda de agarre.',
    purpose: 'Trabajar la fuerza y la movilidad de cadera y tobillo en un solo ejercicio.',
    ab: ['fuerza-maxima', 'control-corporal', 'movilidad'], body: ['piernas', 'caderas', 'tobillos', 'core'], pat: ['unilateral', 'empuje'], ctx: ['principal'],
    tl: 3, pd: 3, min: 10, eq: ['gomas'], eqa: ['peso-corporal'],
    setup: 'Un punto de agarre estable (anilla, goma o poste) para ayudarte.',
    steps: [['Agárrate', 'Sujétate con las dos manos y apoya en una pierna.'], ['Baja', 'Flexiona hasta la mayor profundidad controlada, con la otra pierna estirada delante.'], ['Sube', 'Empuja con el pie reduciendo poco a poco la ayuda.']],
    mis: [['Talón que se levanta', 'Trabaja antes la movilidad de tobillo.']],
    done: ['Recorrido controlado'], stop: [DOLOR, 'Dolor en la rodilla.'],
    rx: RX.bodyReps(3, 4, 120, 7),
    rel: { reg: [['sentadilla-una-pierna-goma', 'Menos recorrido.'], ['sentadilla-bulgara', 'Unilateral con apoyo trasero.']], rel: [['movilidad-tobillos', 'Prepara el tobillo.']] },
    warn: ['Si tienes molestias de rodilla, consulta antes con un profesional.'], prereq: ['Buena movilidad de tobillo y cadera.'], minLevel: 2
  });
  ex('zancadas', 'Zancadas', 'piernas', {
    al: ['zancada', 'lunge', 'lunges', 'estocadas'],
    desc: 'Paso largo hacia delante o atrás flexionando ambas rodillas.',
    purpose: 'Fortalecer las piernas y mejorar el equilibrio.',
    ab: ['fuerza-maxima', 'control-corporal'], body: ['piernas', 'caderas'], pat: ['unilateral', 'empuje'], ctx: ['principal', 'accesorio'],
    tl: 1, pd: 2, min: 10, eq: ['peso-corporal'], eqo: ['pesas'],
    cats: ['general'],
    setup: 'Espacio libre. Postura erguida y pies a la anchura de la cadera.',
    steps: [['Da el paso', 'Avanza o retrocede con una pierna.'], ['Baja', 'Flexiona ambas rodillas con el tronco erguido.'], ['Vuelve', 'Empuja con la pierna adelantada para volver al inicio.']],
    mis: [['Rodilla delantera hacia dentro', 'Mantenla alineada con el pie.']],
    done: ['Repeticiones controladas en ambas piernas'], stop: [DOLOR, 'Dolor en la rodilla.'],
    rx: RX.bodyReps(3, 10, 60, 6, [P('externalLoadKg', 0, 0, 60, 0.5)]),
    rel: { prog: [['sentadilla-bulgara', 'Mayor exigencia unilateral.']], alt: [['sentadilla', 'Patrón de sentadilla.']] }
  });
  ex('elevaciones-gemelos', 'Elevaciones de gemelos', 'piernas', {
    al: ['elevaciones de talones', 'gemelos', 'calf raises'],
    desc: 'Subir sobre las puntas de los pies para fortalecer los gemelos.',
    purpose: 'Reforzar el tobillo y la pantorrilla, útiles para pisar con precisión.',
    ab: ['fuerza-maxima', 'control-corporal'], body: ['piernas', 'tobillos'], pat: ['empuje'], ctx: ['accesorio'],
    tl: 1, pd: 1, min: 6, eq: ['peso-corporal'], eqo: ['pesas'],
    setup: 'Un escalón o una superficie estable.',
    steps: [['Colócate', 'Puntas de los pies en el borde, talones fuera.'], ['Sube', 'Eleva los talones lo más alto posible.'], ['Baja con control', 'Hasta estirar los gemelos.']],
    mis: [['Rebotar', 'Haz el movimiento lento y controlado.']],
    done: ['Recorrido completo'], stop: [DOLOR, 'Calambres intensos.'],
    rx: RX.bodyReps(3, 15, 60, 6),
    rel: { rel: [['movilidad-tobillos', 'Tobillos móviles y fuertes.']] }
  });
  ex('precision-pies', 'Precisión de pies', 'piernas', {
    al: ['trabajo de pies', 'pisadas precisas', 'foot precision'],
    desc: 'Colocar el pie con exactitud sobre pequeños apoyos, sin tocar de más.',
    purpose: 'Mejorar la colocación del pie y reducir el esfuerzo en brazos y dedos.',
    ab: ['tecnica', 'coordinacion'], body: ['piernas', 'tobillos'], pat: ['locomocion', 'unilateral'], disc: ['bloque', 'deportiva'], ctx: ['tecnica', 'calentamiento'],
    tl: 1, pd: 1, min: 10, eq: ['rocodromo'],
    setup: 'Pared vertical con apoyos pequeños y bien visibles.',
    steps: [['Mira el apoyo', 'Fija la vista en el apoyo hasta que el pie lo toque.'], ['Coloca el pie', 'Pisa con la punta y con precisión, sin golpear.'], ['Carga con control', 'Transfiere el peso sin arrastrar el pie.']],
    mis: [['Mirar a las manos', 'Mira siempre el pie hasta posarlo.']],
    done: ['Pisadas silenciosas y exactas'], stop: [DOLOR],
    rx: RX.timed(3, 120, 60, 4),
    rel: { alt: [['escalada-silenciosa', 'Mismo objetivo con feedback sonoro.']], rel: [['cambios-apoyo', 'Cambios de pie sobre un mismo apoyo.']] }
  });
  ex('cambios-apoyo', 'Cambios de apoyo', 'piernas', {
    al: ['cambios de pie', 'cambio de pie', 'foot swap'],
    desc: 'Intercambiar un pie por otro sobre el mismo apoyo.',
    purpose: 'Aprender a reorganizar los pies cuando el apoyo es pequeño.',
    ab: ['tecnica', 'coordinacion'], body: ['piernas', 'tobillos'], pat: ['locomocion', 'unilateral'], disc: ['bloque', 'deportiva'], ctx: ['tecnica'],
    tl: 2, pd: 1, min: 10, eq: ['rocodromo'],
    setup: 'Pared vertical con apoyos amplios para empezar.',
    steps: [['Elige un apoyo', 'Uno amplio y cómodo.'], ['Cambia el pie', 'Pisa con el segundo pie mientras el primero se libera.'], ['Estabiliza', 'Comprueba el equilibrio antes de continuar.']],
    mis: [['Saltar el cambio', 'Hazlo con control y sin perder la tensión.']],
    done: ['Cambios limpios en ambos lados'], stop: [DOLOR],
    rx: RX.attempts(3, 6, 60, 4),
    rel: { reg: [['precision-pies', 'Más sencillo.']] }
  });

  // ═══ 6. CORE Y TENSIÓN CORPORAL ═══
  ex('plancha', 'Plancha', 'core', {
    al: ['core · plancha', 'plancha frontal', 'plank'],
    desc: 'Mantener el cuerpo recto apoyado en antebrazos y puntas de los pies.',
    purpose: 'Fortalecer el tronco para mantener el cuerpo estable al escalar.',
    ab: ['control-corporal', 'resistencia'], body: ['core', 'hombros'], pat: ['isometrico'], ctx: ['principal', 'accesorio', 'calentamiento'],
    tl: 1, pd: 1, min: 6, eq: ['peso-corporal'],
    setup: 'Superficie cómoda. Codos bajo los hombros.',
    steps: [['Colócate', 'Apoya antebrazos y puntas de los pies.'], ['Alinea el cuerpo', 'Cuerpo recto de la cabeza a los talones.'], ['Mantén', 'Aprieta abdomen y glúteos durante el tiempo marcado.']],
    br: 'Respira de forma regular.', cues: ['Cuerpo en línea', 'Abdomen firme'],
    mis: [['Caderas caídas', 'Aprieta abdomen y glúteos.'], ['Caderas muy altas', 'Alinea el cuerpo.']],
    done: ['Posición mantenida sin perder la alineación'], stop: [DOLOR, 'Dolor lumbar o en el hombro.'],
    rx: RX.timed(3, 30, 45, 5),
    rel: { prog: [['hollow-body', 'Mayor tensión abdominal.']], alt: [['tension-corporal-pared', 'Tensión específica de escalada.']] }
  });
  ex('hollow-body', 'Hollow body', 'core', {
    al: ['hollow', 'posición hollow', 'cuerpo hueco'],
    desc: 'Tumbado, elevar hombros y piernas manteniendo la espalda baja pegada al suelo.',
    purpose: 'Trabajar la tensión corporal necesaria para mantener los pies en la pared.',
    ab: ['control-corporal'], body: ['core'], pat: ['isometrico'], ctx: ['principal', 'accesorio'],
    tl: 2, pd: 2, min: 6, eq: ['peso-corporal'],
    setup: 'Superficie cómoda en el suelo.',
    steps: [['Túmbate', 'Boca arriba, brazos junto a las orejas.'], ['Eleva', 'Levanta hombros y piernas del suelo con la zona lumbar pegada.'], ['Mantén', 'Aguanta el tiempo marcado.']],
    mis: [['Arquear la zona lumbar', 'Baja las piernas hasta una altura que puedas controlar.']],
    done: ['Zona lumbar en contacto con el suelo'], stop: [DOLOR, 'Dolor lumbar.'],
    rx: RX.timed(3, 20, 45, 6),
    rel: { reg: [['plancha', 'Más sencillo.']], prog: [['l-sit', 'Más exigente.']] }
  });
  ex('elevacion-piernas', 'Elevaciones de piernas', 'core', {
    al: ['elevaciones de piernas', 'leg raises'],
    desc: 'Elevar las piernas rectas colgado o tumbado.',
    purpose: 'Fortalecer el abdomen inferior y la flexión de cadera.',
    ab: ['control-corporal', 'fuerza-maxima'], body: ['core', 'caderas'], pat: ['dinamico'], ctx: ['accesorio'],
    tl: 2, pd: 2, min: 6, eq: ['barra'], eqa: ['peso-corporal'],
    setup: 'Barra estable o superficie para tumbarte.',
    steps: [['Colócate', 'Colgado de la barra o tumbado, piernas estiradas.'], ['Eleva', 'Sube las piernas con control.'], ['Baja', 'Sin balanceo.']],
    mis: [['Balancearse', 'Controla el movimiento.']],
    done: ['Repeticiones sin balanceo'], stop: [DOLOR, 'Dolor lumbar.'],
    rx: RX.bodyReps(3, 8, 60, 6),
    rel: { prog: [['toes-to-bar', 'Recorrido completo.']] }
  });
  ex('toes-to-bar', 'Toes-to-bar', 'core', {
    al: ['pies a la barra', 'toes to bar'],
    desc: 'Colgado de la barra, llevar los pies hasta tocarla.',
    purpose: 'Combinar fuerza de agarre, core y control del cuerpo.',
    ab: ['control-corporal', 'fuerza-maxima'], body: ['core', 'hombros', 'antebrazo'], pat: ['dinamico'], ctx: ['principal'],
    tl: 3, pd: 3, min: 10, eq: ['barra'],
    setup: 'Barra estable, espacio libre y calentamiento de hombros.',
    steps: [['Cuélgate', 'Hombros activos y cuerpo estable.'], ['Eleva', 'Lleva los pies hacia la barra con las piernas casi rectas.'], ['Baja con control', 'Sin balanceo excesivo.']],
    mis: [['Balanceo descontrolado', 'Reduce la amplitud y controla el movimiento.']],
    done: ['Repeticiones controladas'], stop: [DOLOR, 'Dolor en hombro o en la zona lumbar.'],
    rx: RX.bodyReps(3, 5, 90, 7),
    rel: { reg: [['elevacion-piernas', 'Menor recorrido.']] }, minLevel: 2
  });
  ex('l-sit', 'L-sit', 'core', {
    al: ['l sit', 'lsit'],
    desc: 'Mantener el cuerpo en L con las manos apoyadas y las piernas extendidas.',
    purpose: 'Desarrollar fuerza de core y de hombros en posición compacta.',
    ab: ['control-corporal', 'fuerza-maxima'], body: ['core', 'hombros'], pat: ['isometrico'], ctx: ['principal', 'accesorio'],
    tl: 3, pd: 3, min: 8, eq: ['peso-corporal'],
    setup: 'Dos apoyos estables (paralelas o suelo).',
    steps: [['Apoya las manos', 'Brazos estirados y hombros hacia abajo.'], ['Eleva las piernas', 'Lleva las piernas al frente, rectas.'], ['Mantén', 'Aguanta el tiempo marcado.']],
    mis: [['Hombros encogidos', 'Empuja el suelo y baja los hombros.']],
    done: ['Posición mantenida con las piernas elevadas'], stop: [DOLOR, 'Dolor en muñecas u hombros.'],
    rx: RX.timed(3, 10, 60, 7),
    rel: { reg: [['hollow-body', 'Menos exigente.']] }, minLevel: 2
  });
  ex('tension-corporal-pared', 'Tensión corporal en pared', 'core', {
    al: ['tensión corporal', 'body tension', 'tensión en pared'],
    desc: 'Mantener el cuerpo tenso y los pies en la pared mientras te mueves por agarres.',
    purpose: 'Aprender a conservar el cuerpo cerca de la pared al escalar en desplome.',
    ab: ['control-corporal', 'tecnica'], body: ['core', 'hombros'], pat: ['isometrico', 'locomocion'], disc: ['bloque', 'deportiva'], ctx: ['tecnica', 'principal'],
    tl: 2, pd: 2, min: 12, eq: ['rocodromo'],
    setup: 'Pared con ligera inclinación y agarres cómodos.',
    steps: [['Colócate', 'Manos y pies en agarres cómodos, cuerpo cerca de la pared.'], ['Tensa', 'Aprieta abdomen y glúteos para mantener los pies pegados.'], ['Mueve', 'Cambia una mano o un pie sin perder la tensión.']],
    mis: [['Pies que se despegan', 'Aprieta el core y carga más los pies.']],
    done: ['Movimientos limpios con los pies en la pared'], stop: [DOLOR],
    rx: RX.timed(3, 45, 90, 6),
    rel: { alt: [['plancha', 'Versión en suelo.']] }
  });

  // ═══ 7. TÉCNICA Y COORDINACIÓN ═══
  ex('escalada-silenciosa', 'Escalada silenciosa', 'tecnica', {
    al: ['silent feet', 'pies silenciosos', 'escalada sin ruido'],
    desc: 'Escalar sin hacer ruido con los pies ni con el cuerpo.',
    purpose: 'Mejorar la precisión y el control del movimiento.',
    ab: ['tecnica', 'coordinacion'], body: ['piernas', 'core'], pat: ['locomocion'], disc: ['bloque', 'deportiva'], ctx: ['tecnica', 'calentamiento'],
    tl: 1, pd: 1, min: 12, eq: ['rocodromo'],
    setup: 'Recorridos fáciles con buenos agarres.',
    steps: [['Elige un recorrido fácil', 'Que no te exija esfuerzo.'], ['Escala sin ruido', 'Coloca los pies con suavidad y sin golpear.'], ['Repite', 'Repite el recorrido buscando más suavidad.']],
    mis: [['Ir deprisa', 'Reduce la velocidad.']],
    done: ['Recorrido completado sin ruido'], stop: [DOLOR],
    rx: RX.timed(3, 180, 60, 3),
    rel: { alt: [['precision-pies', 'Trabajo específico de pies.']] }
  });
  ex('equilibrio-pared', 'Equilibrio en pared', 'tecnica', {
    al: ['equilibrio', 'trabajo de equilibrio'],
    desc: 'Mantener posiciones de equilibrio con poco peso en las manos.',
    purpose: 'Aprender a cargar los pies y reducir la fatiga de los brazos.',
    ab: ['tecnica', 'control-corporal'], body: ['piernas', 'core'], pat: ['locomocion', 'isometrico'], disc: ['bloque', 'deportiva'], ctx: ['tecnica'],
    tl: 1, pd: 1, min: 10, eq: ['rocodromo'],
    setup: 'Pared vertical o con poca inclinación.',
    steps: [['Elige una postura', 'Con las manos en agarres amplios.'], ['Carga los pies', 'Lleva el peso del cuerpo sobre las piernas.'], ['Suelta una mano', 'Mantén el equilibrio unos segundos.']],
    mis: [['Colgarse de los brazos', 'Estira los brazos y carga las piernas.']],
    done: ['Equilibrio mantenido con una mano suelta'], stop: [DOLOR],
    rx: RX.attempts(3, 6, 60, 3),
    rel: { rel: [['cambios-centro-gravedad', 'Desplazar el peso.']] }
  });
  ex('cambios-centro-gravedad', 'Cambios de centro de gravedad', 'tecnica', {
    al: ['centro de gravedad', 'desplazamiento de cadera', 'cadera pegada'],
    desc: 'Mover la cadera para cambiar el reparto del peso entre manos y pies.',
    purpose: 'Mejorar la eficiencia de los movimientos.',
    ab: ['tecnica', 'coordinacion'], body: ['core', 'caderas', 'piernas'], pat: ['locomocion'], disc: ['bloque', 'deportiva'], ctx: ['tecnica'],
    tl: 2, pd: 1, min: 12, eq: ['rocodromo'],
    setup: 'Pared vertical con agarres amplios.',
    steps: [['Colócate', 'Manos y pies en agarres cómodos.'], ['Desplaza la cadera', 'Lleva la cadera hacia un lado o hacia la pared.'], ['Libera una mano', 'Comprueba cómo cambia el peso en los brazos.']],
    mis: [['Mover solo los brazos', 'Inicia el movimiento desde la cadera.']],
    done: ['Peso desplazado con control'], stop: [DOLOR],
    rx: RX.attempts(3, 8, 60, 3),
    rel: { rel: [['equilibrio-pared', 'Equilibrio en pared.']] }
  });
  ex('practica-reposos', 'Práctica de reposos', 'tecnica', {
    al: ['reposos', 'descansar en pared', 'rest'],
    desc: 'Buscar posiciones para soltar los brazos y recuperar durante la escalada.',
    purpose: 'Aprender a recuperarte escalando para aguantar más en las vías.',
    ab: ['tecnica', 'resistencia'], body: ['antebrazo', 'piernas'], pat: ['locomocion'], disc: ['deportiva'], ctx: ['tecnica', 'principal'],
    tl: 2, pd: 1, min: 15, eq: ['rocodromo'],
    setup: 'Vía o circuito con zonas de descanso posibles.',
    steps: [['Localiza el reposo', 'Busca un lugar con buenos agarres y apoyos.'], ['Colócate', 'Carga las piernas y relaja los brazos.'], ['Recupera', 'Sacude cada mano de forma alterna y respira.'], ['Continúa', 'Sigue cuando notes la recuperación.']],
    mis: [['No descansar de verdad', 'Estira los brazos y carga más las piernas.']],
    done: ['Recuperación notable antes de seguir'], stop: [DOLOR],
    rx: RX.attempts(3, 4, 120, 5),
    rel: { alt: [['arc', 'Resistencia continua.']] }
  });
  ex('trabajo-proyecto', 'Trabajo de proyecto', 'tecnica', {
    al: ['intentos al proyecto', 'pegues', 'trabajar un proyecto', 'proyecto'],
    desc: 'Intentos concentrados sobre una vía o bloque cercano a tu límite.',
    purpose: 'Resolver los movimientos de una vía difícil con descansos completos.',
    ab: ['tecnica', 'fuerza-maxima'], body: ['dedos', 'espalda', 'core'], pat: ['locomocion', 'dinamico'], disc: ['bloque', 'deportiva', 'competicion'], ctx: ['principal'],
    tl: 3, pd: 3, min: 40, eq: ['rocodromo'],
    setup: 'Calentamiento completo. Elige una vía o bloque con caída segura.',
    steps: [['Analiza', 'Observa la secuencia antes de intentar.'], ['Intenta', 'Realiza un intento con calidad.'], ['Descansa por completo', 'Espera entre intentos para recuperar.'], ['Ajusta', 'Cambia la secuencia según lo aprendido.']],
    mis: [['Intentos con poco descanso', 'Descansa lo suficiente para mantener la calidad.']],
    done: ['Intentos realizados con descansos completos'], stop: [DOLOR, 'Cansancio que compromete la seguridad.'],
    rx: RX.attempts(5, 1, 300, 9),
    rel: { alt: [['repeticion-secciones', 'Repetir tramos concretos.']] },
    warn: ['Intensidad alta: calienta bien y para si pierdes calidad.'], minLevel: 2
  });

  // ═══ 8. ANTAGONISTAS, HOMBROS Y PREVENCIÓN ═══
  ex('rotacion-externa-goma', 'Rotación externa con goma', 'antagonistas', {
    al: ['manguito rotador', 'rotación externa', 'external rotation'],
    desc: 'Rotar el antebrazo hacia fuera con una goma, con el codo pegado al cuerpo.',
    purpose: 'Reforzar el manguito rotador y proteger el hombro.',
    ab: ['control-corporal', 'fuerza-maxima'], body: ['hombros'], pat: ['isometrico'], ctx: ['accesorio', 'calentamiento'],
    tl: 1, pd: 1, min: 6, eq: ['gomas'],
    setup: 'Goma ligera anclada a la altura del codo.',
    steps: [['Colócate', 'Codo pegado al cuerpo, doblado a 90°.'], ['Rota hacia fuera', 'Abre el antebrazo sin separar el codo.'], ['Vuelve con control', 'Sin dejar que la goma te arrastre.']],
    mis: [['Separar el codo', 'Coloca una toalla bajo el codo para mantenerlo pegado.']],
    done: ['Repeticiones controladas'], stop: [DOLOR, 'Dolor en el hombro.'],
    rx: RX.bodyReps(3, 15, 45, 5),
    rel: { rel: [['face-pull', 'Trabajo complementario de hombro.']] }
  });
  ex('face-pull', 'Face pull', 'antagonistas', {
    al: ['face pulls', 'tirón a la cara'],
    desc: 'Tirar de una goma o polea hacia la cara con los codos altos.',
    purpose: 'Fortalecer la parte posterior del hombro y la espalda alta.',
    ab: ['control-corporal', 'fuerza-maxima'], body: ['hombros', 'espalda'], pat: ['traccion'], ctx: ['accesorio', 'calentamiento'],
    tl: 1, pd: 1, min: 8, eq: ['gomas'], eqa: ['maquinas'],
    setup: 'Goma o polea a la altura de la cara.',
    steps: [['Agarra la goma', 'Brazos estirados al frente.'], ['Tira hacia la cara', 'Codos altos y manos hacia las orejas.'], ['Vuelve con control', 'Sin perder la postura.']],
    mis: [['Encoger los hombros', 'Mantén los hombros bajos.']],
    done: ['Recorrido completo y controlado'], stop: [DOLOR, 'Dolor en el hombro.'],
    rx: RX.bodyReps(3, 15, 45, 5),
    rel: { rel: [['rotacion-externa-goma', 'Rotadores del hombro.']] }
  });
  ex('trabajo-escapular', 'Trabajo escapular', 'antagonistas', {
    al: ['escápulas', 'control escapular', 'retracción escapular', 'scapular pulls'],
    desc: 'Mover solo las escápulas, colgado o en el suelo, para controlar el hombro.',
    purpose: 'Mejorar el control de las escápulas y la salud del hombro.',
    ab: ['control-corporal'], body: ['hombros', 'espalda'], pat: ['traccion', 'isometrico'], ctx: ['accesorio', 'calentamiento'],
    tl: 1, pd: 1, min: 6, eq: ['barra'], eqa: ['peso-corporal'],
    setup: 'Barra estable o suelo.',
    steps: [['Cuélgate', 'Brazos estirados.'], ['Activa', 'Baja y junta las escápulas sin doblar los codos.'], ['Relaja', 'Vuelve despacio a la posición inicial.']],
    mis: [['Doblar los codos', 'Mueve solo las escápulas.']],
    done: ['Movimiento escapular controlado'], stop: [DOLOR, 'Dolor en el hombro.'],
    rx: RX.bodyReps(3, 10, 45, 4),
    rel: { rel: [['suspension-pasiva', 'Mejora la suspensión.']] }
  });
  ex('extensores-muneca', 'Extensores de muñeca', 'antagonistas', {
    al: ['extensión de muñeca', 'wrist extension', 'antebrazo antagonista'],
    desc: 'Extender la muñeca contra una resistencia ligera.',
    purpose: 'Equilibrar el antebrazo, que trabaja sobre todo en flexión al escalar.',
    ab: ['control-corporal', 'fuerza-maxima'], body: ['antebrazo'], pat: ['empuje'], ctx: ['accesorio', 'recuperacion'],
    tl: 1, pd: 1, min: 6, eq: ['gomas'], eqa: ['pesas'],
    setup: 'Goma ligera o una pesa pequeña. Antebrazo apoyado sobre una superficie.',
    steps: [['Apoya el antebrazo', 'Con la palma hacia abajo y la muñeca fuera del borde.'], ['Extiende', 'Sube la mano de forma lenta.'], ['Baja con control', 'Hasta la posición inicial.']],
    mis: [['Usar demasiada resistencia', 'Empieza con una carga muy ligera.']],
    done: ['Recorrido completo y controlado'], stop: [DOLOR, 'Molestias en el codo.'],
    rx: RX.bodyReps(3, 15, 45, 4),
    rel: { rel: [['estiramiento-muneca', 'Estiramiento posterior.']] }
  });
  ex('control-hombro', 'Control del hombro', 'antagonistas', {
    al: ['estabilidad de hombro', 'activación de hombro', 'ytw'],
    desc: 'Movimientos lentos de brazo que trabajan la estabilidad del hombro.',
    purpose: 'Preparar el hombro para el esfuerzo de escalar.',
    ab: ['control-corporal', 'movilidad'], body: ['hombros', 'espalda'], pat: ['isometrico'], ctx: ['calentamiento', 'accesorio'],
    tl: 1, pd: 1, min: 6, eq: ['peso-corporal'], eqo: ['gomas'],
    setup: 'De pie o tumbado boca abajo, con espacio libre.',
    steps: [['Colócate', 'Postura neutra.'], ['Mueve los brazos', 'Dibuja las letras Y, T y W con control.'], ['Mantén', 'Mantén cada posición un par de segundos.']],
    mis: [['Compensar con la espalda baja', 'Mantén el tronco estable.']],
    done: ['Movimientos controlados'], stop: [DOLOR, 'Dolor en el hombro.'],
    rx: RX.bodyReps(2, 8, 30, 3),
    rel: { rel: [['trabajo-escapular', 'Control de escápulas.']] }
  });

  // ═══ 9. MOVILIDAD, CALENTAMIENTO Y RECUPERACIÓN ═══
  ex('movilidad-tobillos', 'Movilidad de tobillos', 'movilidad', {
    al: ['tobillos', 'movilidad de tobillo', 'ankle mobility'],
    desc: 'Mover el tobillo en todo su rango para mejorar la flexión y la estabilidad.',
    purpose: 'Facilitar apoyos precisos y sentadillas profundas.',
    ab: ['movilidad'], body: ['tobillos', 'piernas'], pat: ['unilateral'], ctx: ['calentamiento', 'recuperacion'],
    tl: 1, pd: 1, min: 5, eq: ['peso-corporal'],
    setup: 'Una pared o apoyo para mantener el equilibrio.',
    steps: [['Colócate', 'Un pie adelantado, el talón en el suelo.'], ['Lleva la rodilla adelante', 'Sin levantar el talón.'], ['Vuelve', 'Repite con control.']],
    mis: [['Levantar el talón', 'Reduce el recorrido.']],
    done: ['Rango suave y sin dolor'], stop: [DOLOR],
    rx: RX.mobility(2, 30, 10),
    rel: { rel: [['pistol-asistida', 'Mejora la profundidad.']] }
  });
  ex('movilidad-caderas', 'Movilidad de caderas', 'movilidad', {
    al: ['caderas', 'apertura de cadera', 'hip mobility'],
    desc: 'Movimientos de apertura de cadera para ganar rango en los pasos altos.',
    purpose: 'Facilitar posiciones de pie alto y de rodilla hacia fuera.',
    ab: ['movilidad'], body: ['caderas'], pat: ['unilateral'], ctx: ['calentamiento', 'recuperacion'],
    tl: 1, pd: 1, min: 6, eq: ['peso-corporal'],
    setup: 'Superficie cómoda.',
    steps: [['Colócate', 'En cuadrupedia o de pie.'], ['Abre la cadera', 'Lleva la rodilla hacia fuera con control.'], ['Mantén suave', 'Sin forzar el final del rango.']],
    mis: [['Forzar el rango', 'Mueve hasta una tensión suave y sin dolor.']],
    done: ['Rango suave y sin dolor'], stop: [DOLOR],
    rx: RX.mobility(2, 30, 10),
    rel: { rel: [['zancadas', 'Fuerza en la cadera.']] }
  });
  ex('movilidad-toracica', 'Movilidad torácica', 'movilidad', {
    al: ['espalda alta', 'rotación torácica', 'thoracic mobility'],
    desc: 'Rotaciones y extensiones de la zona alta de la espalda.',
    purpose: 'Mejorar la postura de los hombros y la capacidad de girar el tronco.',
    ab: ['movilidad'], body: ['espalda', 'hombros'], pat: ['dinamico'], ctx: ['calentamiento', 'recuperacion'],
    tl: 1, pd: 1, min: 5, eq: ['peso-corporal'],
    setup: 'Suelo o colchoneta.',
    steps: [['Colócate', 'En cuadrupedia con una mano detrás de la cabeza.'], ['Gira', 'Abre el codo hacia el techo siguiendo con la mirada.'], ['Vuelve', 'Cierra el movimiento y repite.']],
    mis: [['Mover la zona lumbar', 'Gira desde la parte alta de la espalda.']],
    done: ['Giro suave en ambos lados'], stop: [DOLOR],
    rx: RX.mobility(2, 30, 10),
    rel: { rel: [['control-hombro', 'Prepara el hombro.']] }
  });
  ex('calentamiento-progresivo', 'Calentamiento progresivo', 'movilidad', {
    al: ['calentamiento', 'calentar', 'warm up', 'activación general'],
    desc: 'Activación gradual de todo el cuerpo antes de escalar o entrenar.',
    purpose: 'Elevar la temperatura corporal y preparar tendones y articulaciones.',
    ab: ['movilidad', 'coordinacion'], body: ['hombros', 'dedos', 'piernas', 'core'], pat: ['dinamico', 'locomocion'], disc: ['general'], ctx: ['calentamiento'],
    tl: 1, pd: 1, min: 12, eq: ['peso-corporal'], eqo: ['rocodromo', 'gomas'],
    setup: 'Un espacio libre. Empieza con intensidad muy baja.',
    steps: [['Activa', 'Cinco minutos de movimiento suave: marcha, círculos de brazos y sentadillas sin carga.'], ['Moviliza', 'Hombros, muñecas, caderas y tobillos en todo su rango.'], ['Prepara los dedos', 'Escalada muy fácil o suspensiones suaves, aumentando poco a poco.'], ['Sube la intensidad', 'Acércate poco a poco al esfuerzo de la sesión.']],
    mis: [['Calentar muy deprisa', 'Aumenta la intensidad de forma gradual.']],
    done: ['Cuerpo caliente y articulaciones móviles'], stop: [DOLOR],
    rx: RX.mobility(1, 120, 0),
    rel: { rel: [['vuelta-calma', 'Cierre de la sesión.']] }
  });
  // Calentamiento de la sesión por bloques (C: W3 dos fases; general y después específica)
  ex('calentamiento-articular', 'Calentamiento articular', 'movilidad', {
    al: ['movilidad articular', 'calentamiento general', 'rueda articular', 'activación de poleas', 'activación de dedos'],
    desc: 'Movilidad de todo el cuerpo de abajo arriba, terminando por manos, dedos y cuello.',
    purpose: 'Subir la temperatura y preparar las articulaciones y los tendones de los dedos antes de cargar.',
    ab: ['movilidad'], body: ['tobillos', 'piernas', 'caderas', 'hombros', 'antebrazo', 'dedos'], pat: ['dinamico'], disc: ['general'], ctx: ['calentamiento'],
    tl: 1, pd: 1, min: 10, eq: ['peso-corporal'],
    setup: 'Un espacio libre. Cada movimiento, unas 10 veces por lado, suave y sin rebotes.',
    steps: [
      ['Tobillos', 'Giros de tobillo hacia los dos lados y rodilla adelante sin levantar el talón.'],
      ['Piernas y cadera', 'Balanceos de pierna adelante y atrás y hacia los lados; círculos de cadera y aperturas de rodilla hacia fuera.'],
      ['Brazos y hombros', 'Círculos de brazos hacia delante y hacia atrás, y aperturas con los brazos estirados.'],
      ['Muñecas y manos', 'Círculos de muñeca y flexión y extensión suaves con la mano abierta.'],
      ['Poleas y falanges', 'Abre y cierra el puño, cierra solo las dos últimas falanges con la mano estirada y desliza cada dedo hacia la palma. Sin tirar de ellos.'],
      ['Cuello', 'Inclina la cabeza hacia cada hombro y gírala despacio a los dos lados, sin círculos bruscos.']
    ],
    br: 'Respiración tranquila y continua.',
    cues: ['De abajo arriba', 'Rango cómodo, sin forzar'],
    mis: [['Ir con prisa', 'Hazlo despacio: la idea es entrar en calor, no cansarse.'], ['Estirar los dedos tirando de ellos', 'Los dedos se activan moviéndolos, no estirándolos con la otra mano.']],
    done: ['Todo el cuerpo movido sin molestias', 'Manos y dedos calientes'],
    stop: [DOLOR],
    rx: [P('sets', 1, 1, 2), P('workDurationSeconds', 600, 180, 1200, 60), P('restDurationSeconds', 0, 0, 60, 5)],
    rel: { rel: [['calentamiento-especifico', 'Después, la parte específica.']] }
  });
  ex('calentamiento-especifico', 'Calentamiento específico de dedos', 'movilidad', {
    al: ['calentamiento de dedos', 'rampa de calentamiento', 'calentar dedos', 'subir carga'],
    desc: 'Cargar los dedos poco a poco antes de las suspensiones o de escalar duro.',
    purpose: 'Llegar al trabajo fuerte con los dedos preparados: la última serie del calentamiento marca la carga del día.',
    ab: ['movilidad', 'fuerza-maxima'], body: ['dedos', 'antebrazo'], pat: ['isometrico', 'locomocion'], disc: ['general'], ctx: ['calentamiento'],
    tl: 1, pd: 1, min: 5, eq: ['peso-corporal'], eqo: ['multipresa', 'rocodromo'],
    setup: 'En la multipresa, con un canto grande; o en la pared, con bloques muy fáciles.',
    steps: [
      ['Muy suave', 'Dos suspensiones cortas en un canto grande con los pies apoyados, o dos bloques muy fáciles.'],
      ['Algo más', 'Dos suspensiones de unos 10 segundos a la mitad de tu esfuerzo, o bloques algo más difíciles.'],
      ['Casi como el trabajo', 'Una o dos series parecidas a las del entrenamiento, pero sin llegar a su intensidad.'],
      ['Ajusta', 'Si notas los dedos fríos o con molestias, repite el paso anterior antes de seguir.']
    ],
    br: 'Respira con normalidad.',
    cues: ['Sube poco a poco', 'Sin llegar al fallo'],
    mis: [['Empezar fuerte', 'Las primeras series tienen que ser fáciles.'], ['Cansarse calentando', 'Es una rampa, no una serie más.']],
    done: ['Dedos calientes y sin molestias'],
    stop: [DOLOR, 'Molestia en una polea o en una articulación de los dedos.'],
    rx: [P('sets', 1, 1, 2), P('workDurationSeconds', 300, 120, 900, 60), P('restDurationSeconds', 0, 0, 60, 5)],
    rel: { rel: [['calentamiento-articular', 'Va después de la parte general.']] }
  });
  ex('vuelta-calma', 'Vuelta a la calma', 'movilidad', {
    al: ['enfriamiento', 'cool down', 'recuperación', 'estiramientos finales'],
    desc: 'Cierre suave de la sesión con movimientos tranquilos y respiración.',
    purpose: 'Bajar el ritmo de forma gradual y favorecer la recuperación.',
    ab: ['movilidad'], body: ['espalda', 'hombros', 'piernas', 'antebrazo'], pat: ['dinamico'], ctx: ['recuperacion'],
    tl: 1, pd: 1, min: 8, eq: ['peso-corporal'],
    setup: 'Un lugar tranquilo.',
    steps: [['Baja el ritmo', 'Camina o escala muy suave durante unos minutos.'], ['Estira con suavidad', 'Antebrazos, hombros y piernas sin forzar.'], ['Respira', 'Respiraciones profundas hasta recuperar el ritmo.']],
    mis: [['Estirar con dolor', 'Busca una tensión suave y mantenida.']],
    done: ['Ritmo cardíaco normalizado'], stop: [DOLOR],
    rx: [P('sets', 1, 1, 2), P('workDurationSeconds', 300, 60, 900, 60), P('restDurationSeconds', 0, 0, 60, 5)],
    rel: { rel: [['estiramiento-muneca', 'Estiramiento de antebrazo.']] }
  });
  ex('estiramiento-muneca', 'Estiramiento de muñecas', 'movilidad', {
    al: ['estiramiento muñecas', 'estiramiento de antebrazos', 'flexores y extensores'],
    desc: 'Estirar flexores y extensores de muñeca y antebrazo.',
    purpose: 'Aliviar la tensión del antebrazo y mantener el rango de muñeca.',
    ab: ['movilidad'], body: ['antebrazo'], pat: ['isometrico'], ctx: ['recuperacion', 'calentamiento'],
    tl: 1, pd: 1, min: 4, eq: ['peso-corporal'],
    setup: 'De pie o sentado.',
    steps: [['Extiende el brazo', 'Palma hacia arriba o hacia abajo.'], ['Tira con la otra mano', 'Lleva los dedos hacia atrás con suavidad.'], ['Mantén', 'Una tensión suave y sin dolor.']],
    mis: [['Estirar con fuerza', 'La tensión debe ser suave.']],
    done: ['Estiramiento mantenido sin dolor'], stop: [DOLOR, 'Hormigueo.'],
    rx: RX.mobility(2, 30, 10),
    rel: { rel: [['extensores-muneca', 'Fortalecimiento del antebrazo.']] }
  });

  // ═══ 10. FUERZA GENERAL Y ACONDICIONAMIENTO ═══
  ex('sentadilla', 'Sentadilla', 'general', {
    al: ['sentadillas', 'squat', 'sentadilla con barra'],
    desc: 'Flexionar cadera y rodillas para bajar y subir con control.',
    purpose: 'Desarrollar la fuerza de piernas y glúteos como base general.',
    ab: ['fuerza-maxima'], body: ['piernas', 'caderas', 'core'], pat: ['empuje'], ctx: ['principal'],
    tl: 1, pd: 2, min: 15, eq: ['peso-corporal'], eqo: ['pesas'],
    setup: 'Pies a la anchura de los hombros y puntas ligeramente abiertas.',
    steps: [['Colócate', 'Pecho alto y mirada al frente.'], ['Baja', 'Cadera atrás y rodillas alineadas con los pies.'], ['Sube', 'Empuja el suelo y estira cadera y rodillas.']],
    mis: [['Rodillas hacia dentro', 'Empújalas ligeramente hacia fuera.'], ['Espalda redondeada', 'Mantén el pecho alto.']],
    done: ['Profundidad cómoda con técnica estable'], stop: [DOLOR, 'Dolor en rodilla o espalda baja.'],
    rx: RX.reps(3, 8, 90, 6),
    rel: { alt: [['zancadas', 'Patrón unilateral.']], prog: [['sentadilla-bulgara', 'Mayor exigencia.']] }
  });
  ex('peso-muerto', 'Peso muerto', 'general', {
    al: ['deadlift'],
    desc: 'Levantar una carga del suelo extendiendo cadera y rodillas.',
    purpose: 'Fortalecer la cadena posterior: espalda, glúteos y piernas.',
    ab: ['fuerza-maxima'], body: ['espalda', 'caderas', 'piernas', 'core'], pat: ['traccion'], ctx: ['principal'],
    tl: 2, pd: 3, min: 15, eq: ['pesas'],
    setup: 'Barra o mancuernas en el suelo. Pies bajo la cadera.',
    steps: [['Colócate', 'Barra cerca de las espinillas, espalda neutra.'], ['Levanta', 'Empuja con las piernas y estira la cadera.'], ['Baja con control', 'Deja la carga en el suelo manteniendo la espalda recta.']],
    mis: [['Espalda redondeada', 'Mantén la espalda neutra y reduce la carga.']],
    done: ['Series con la espalda neutra'], stop: [DOLOR, 'Dolor lumbar.'],
    rx: RX.reps(3, 6, 120, 7),
    rel: { reg: [['sentadilla', 'Menos exigente técnicamente.']] },
    warn: ['La técnica es importante: empieza con poca carga.'], minLevel: 2
  });
  ex('flexiones', 'Flexiones', 'general', {
    al: ['flexión', 'push up', 'pushups', 'push-up'],
    desc: 'Empujar el suelo con los brazos, manteniendo el cuerpo recto.',
    purpose: 'Equilibrar la tracción con empuje de pecho, hombros y tríceps.',
    ab: ['fuerza-maxima', 'control-corporal'], body: ['hombros', 'core'], pat: ['empuje'], ctx: ['principal', 'accesorio'],
    tl: 1, pd: 2, min: 8, eq: ['peso-corporal'],
    setup: 'Manos algo más abiertas que los hombros.',
    steps: [['Colócate en plancha', 'Cuerpo recto de la cabeza a los pies.'], ['Baja', 'Pecho hacia el suelo con codos a unos 45°.'], ['Sube', 'Empuja el suelo hasta estirar los brazos.']],
    mis: [['Caderas caídas', 'Aprieta abdomen y glúteos.']],
    done: ['Recorrido completo con el cuerpo recto'], stop: [DOLOR, 'Dolor en muñecas u hombros.'],
    rx: RX.bodyReps(3, 10, 60, 6),
    rel: { prog: [['press-banca', 'Con carga.']] }
  });
  ex('press-banca', 'Press de empuje', 'general', {
    al: ['press', 'press de banca', 'press con mancuernas', 'bench press'],
    desc: 'Empujar una carga desde el pecho estando tumbado en un banco.',
    purpose: 'Trabajar el empuje con carga para equilibrar la fuerza de tracción.',
    ab: ['fuerza-maxima'], body: ['hombros', 'core'], pat: ['empuje'], ctx: ['principal', 'accesorio'],
    tl: 2, pd: 3, min: 15, eq: ['pesas'],
    setup: 'Banco estable y mancuernas o barra. Ayuda de una persona si usas carga alta.',
    steps: [['Colócate', 'Espalda apoyada y pies firmes en el suelo.'], ['Baja la carga', 'Hasta el pecho con control.'], ['Empuja', 'Estira los brazos sin bloquear con fuerza los codos.']],
    mis: [['Rebotar la carga', 'Controla la bajada.']],
    done: ['Series con recorrido controlado'], stop: [DOLOR, 'Dolor en el hombro.'],
    rx: RX.reps(3, 8, 120, 7),
    rel: { reg: [['flexiones', 'Sin carga externa.']] }, minLevel: 2
  });
  ex('sentadilla-bulgara', 'Sentadilla búlgara', 'general', {
    al: ['sentadilla unilateral', 'bulgarian split squat', 'ejercicios unilaterales'],
    desc: 'Sentadilla con el pie trasero elevado sobre un banco.',
    purpose: 'Fortalecer cada pierna por separado y mejorar el equilibrio.',
    ab: ['fuerza-maxima', 'control-corporal'], body: ['piernas', 'caderas'], pat: ['unilateral', 'empuje'], ctx: ['principal'],
    cats: ['piernas'],
    tl: 2, pd: 2, min: 12, eq: ['peso-corporal'], eqo: ['pesas'],
    setup: 'Un banco o escalón estable detrás de ti.',
    steps: [['Colócate', 'Apoya el empeine trasero en el banco.'], ['Baja', 'Flexiona la rodilla delantera con el tronco erguido.'], ['Sube', 'Empuja con el pie delantero.']],
    mis: [['Pie delantero muy cerca del banco', 'Da un paso más largo.']],
    done: ['Repeticiones controladas en ambas piernas'], stop: [DOLOR, 'Dolor en la rodilla.'],
    rx: RX.bodyReps(3, 8, 90, 6, [P('externalLoadKg', 0, 0, 60, 0.5)]),
    rel: { reg: [['zancadas', 'Más sencillo.'], ['sentadilla', 'Con las dos piernas.']], prog: [['pistol-asistida', 'A una pierna con recorrido completo.']] }
  });
  ex('acondicionamiento-cardio', 'Acondicionamiento cardiovascular', 'general', {
    al: ['cardio', 'correr', 'bici', 'trote', 'aeróbico'],
    desc: 'Actividad continua de intensidad moderada: correr, bicicleta, remo, etc.',
    purpose: 'Mejorar la base aeróbica y la recuperación entre esfuerzos.',
    ab: ['resistencia'], body: ['piernas', 'core'], pat: ['locomocion'], ctx: ['principal', 'recuperacion'],
    tl: 1, pd: 1, min: 30, eq: ['peso-corporal'],
    setup: 'Elige la actividad que prefieras y un ritmo con el que puedas hablar.',
    steps: [['Empieza suave', 'Cinco minutos de ritmo fácil.'], ['Mantén el ritmo', 'Intensidad moderada sostenida.'], ['Termina con calma', 'Reduce el ritmo los últimos minutos.']],
    mis: [['Ir demasiado fuerte', 'Debes poder mantener una conversación.']],
    done: ['Tiempo completado a ritmo cómodo'], stop: [DOLOR, 'Mareo o dolor en el pecho.'],
    rx: RX.endurance(1, 1800, 0, 4),
    rel: { alt: [['arc', 'Resistencia específica en pared.']] }
  });


  // Segundos por intento o repetición de los ejercicios en pared (para calcular su duración; sin dato se cuentan 3 s por repetición)
  const REP_SEC = {
    'circuito-4x4': 50, 'repeticion-secciones': 40, 'equilibrio-pared': 30, 'cambios-centro-gravedad': 30, 'practica-reposos': 120,
    'trabajo-proyecto': 60, 'movimientos-contacto': 20, 'dino': 20, 'cambios-apoyo': 20
  };

  // ═══ AMPLIACIÓN DE LA BIBLIOTECA (fichas nuevas) ═══
  // Entran con autoSelect: false — se ven en la biblioteca y se pueden añadir a un plan a mano, pero los generadores
  // de planes no las eligen solos hasta validarlas. Así los planes que se proponen hoy no cambian.
  const NEW_IDS = [];
  const exNew = (id, name, cat, o) => { ex(id, name, cat, o); NEW_IDS.push(id); };
  const HOMBRO_WARN = 'Si tienes molestias de hombro, empieza sin carga y con un recorrido que no moleste.';

  // — Tracción —
  exNew('remo-barra', 'Remo con barra', 'traccion', {
    al: ['remo con barra', 'barbell row', 'remo inclinado', 'remo pendlay'],
    desc: 'Tirar de una barra hacia el abdomen con el tronco inclinado.',
    purpose: 'Fortalecer la espalda media y alta con tracción horizontal y cargas medias, compensando el predominio de la tracción vertical.',
    ab: ['fuerza-maxima'], body: ['espalda', 'hombros', 'antebrazo'], pat: ['traccion'], ctx: ['principal', 'accesorio'],
    tl: 2, pd: 2, min: 12, eq: ['pesas'], eqn: 'Barra con discos. Empieza con la barra sola para aprender la postura.',
    setup: 'Barra en el suelo, pies a la anchura de las caderas y agarre algo más ancho que los hombros.',
    steps: [['Inclina el tronco', 'Rodillas algo flexionadas y cadera hacia atrás hasta que el tronco quede inclinado unos 45°, con la espalda neutra.'], ['Tira hacia el abdomen', 'Lleva la barra a la parte baja del pecho juntando las escápulas, con los codos cerca del cuerpo.'], ['Baja con control', 'Estira los brazos sin redondear la espalda ni levantar el tronco.']],
    br: 'Toma aire antes de tirar y suéltalo al bajar.',
    cues: ['Espalda neutra todo el recorrido', 'Primero escápulas, luego codos', 'El tronco no sube para ayudar'],
    mis: [['Redondear la espalda', 'Baja la carga y mantén el pecho abierto.'], ['Usar impulso del tronco', 'Fija el ángulo del tronco; si no puedes, la carga es excesiva.']],
    done: ['Barra hasta el abdomen sin impulso', 'Espalda neutra en todas las repeticiones'], stop: [DOLOR, 'Dolor en la zona lumbar.'],
    rx: RX.reps(3, 8, 120, 7),
    rel: { reg: [['remo-invertido', 'Con el peso del cuerpo y menos carga lumbar.'], ['remo-mancuerna', 'Un brazo cada vez y con apoyo.']], alt: [['remo-polea', 'Sentado y con carga regulable.']] },
    warn: ['Si tienes molestias lumbares, elige el remo con mancuerna con apoyo.']
  });
  exNew('remo-mancuerna', 'Remo con mancuerna', 'traccion', {
    al: ['remo a una mano', 'dumbbell row', 'remo unilateral'],
    desc: 'Remo a un brazo con la otra mano y la rodilla apoyadas en un banco.',
    purpose: 'Trabajar la espalda de cada lado por separado, con la zona lumbar apoyada y estable.',
    ab: ['fuerza-maxima'], body: ['espalda', 'hombros', 'antebrazo'], pat: ['traccion', 'unilateral'], ctx: ['principal', 'accesorio'],
    tl: 1, pd: 2, min: 10, eq: ['pesas'], eqn: 'Una mancuerna y un banco o superficie estable.',
    setup: 'Mano y rodilla del mismo lado sobre el banco; espalda paralela al suelo; mancuerna en la otra mano con el brazo estirado.',
    steps: [['Coloca la escápula', 'Antes de doblar el codo, lleva el hombro hacia atrás y lejos de la oreja.'], ['Tira hacia la cadera', 'Sube la mancuerna en arco hacia la cadera con el codo pegado.'], ['Baja despacio', 'Estira el brazo del todo sin girar el tronco.']],
    br: 'Suelta el aire al subir.',
    cues: ['Codo hacia la cadera, no hacia arriba', 'Tronco quieto, sin rotar'],
    mis: [['Girar el tronco para subir', 'Reduce el peso y mantén los hombros paralelos al suelo.'], ['Recorrido corto', 'Estira el brazo del todo abajo.']],
    done: ['Recorrido completo en las dos manos'], stop: [DOLOR, 'Dolor en el hombro o el codo.'],
    rx: RX.reps(3, 10, 90, 7),
    rel: { prog: [['remo-barra', 'Los dos brazos a la vez y más carga.']], alt: [['remo-polea', 'Sentado en máquina.'], ['remo-invertido', 'Sin pesas.']] }
  });
  exNew('remo-polea', 'Remo en polea', 'traccion', {
    al: ['remo sentado', 'seated row', 'remo en máquina', 'remo gironda'],
    desc: 'Remo sentado tirando de un agarre conectado a una polea.',
    purpose: 'Tracción horizontal con carga fácil de regular y la espalda apoyada en una postura estable.',
    ab: ['fuerza-maxima'], body: ['espalda', 'hombros', 'antebrazo'], pat: ['traccion'], ctx: ['principal', 'accesorio'],
    tl: 1, pd: 2, min: 10, eq: ['maquinas'], eqa: ['gomas'], eqn: 'Sin máquina, una goma anclada a la altura del pecho sirve como alternativa.',
    setup: 'Sentado con los pies apoyados, rodillas algo flexionadas y tronco erguido.',
    steps: [['Agarra con los brazos estirados', 'Tronco vertical y hombros relajados.'], ['Tira hacia el abdomen', 'Junta las escápulas y lleva los codos atrás, cerca del cuerpo.'], ['Vuelve controlando', 'Deja que los brazos se estiren sin que el peso te arrastre el tronco.']],
    cues: ['Pecho alto', 'El tronco no se balancea'],
    mis: [['Balancear el tronco', 'Baja el peso y fija el tronco vertical.'], ['Encoger los hombros', 'Mantén los hombros lejos de las orejas.']],
    done: ['Repeticiones completas sin balanceo'], stop: [DOLOR, 'Dolor en el hombro o la espalda.'],
    rx: RX.reps(3, 10, 90, 7),
    rel: { alt: [['remo-mancuerna', 'Con pesas libres.'], ['jalon-polea', 'Tracción vertical en máquina.']] }
  });

  // — Antagonistas y empuje —
  exNew('press-militar', 'Press militar', 'antagonistas', {
    al: ['press de hombros', 'overhead press', 'press por encima de la cabeza'],
    desc: 'Empujar una carga desde los hombros hasta estirar los brazos por encima de la cabeza.',
    purpose: 'Fortalecer el empuje vertical y los hombros, que la escalada apenas trabaja en esa dirección.',
    ab: ['fuerza-maxima'], body: ['hombros', 'core'], pat: ['empuje'], ctx: ['accesorio'],
    tl: 2, pd: 2, min: 10, eq: ['pesas'], eqn: 'Mancuernas o barra. Con mancuernas cada brazo sigue su recorrido natural.',
    setup: 'De pie, pies a la anchura de las caderas, glúteos y abdomen activos; la carga a la altura de los hombros.',
    steps: [['Prepara el tronco', 'Costillas abajo y glúteos activos para no arquear la espalda.'], ['Empuja hacia arriba', 'Estira los brazos por encima de la cabeza; la cabeza pasa "a través" de los brazos al final.'], ['Baja con control', 'Vuelve a la altura de los hombros sin perder la postura.']],
    br: 'Suelta el aire al empujar.',
    cues: ['Sin arquear la zona lumbar', 'Codos ligeramente por delante de la barra'],
    mis: [['Arquear la espalda', 'Reduce la carga y activa abdomen y glúteos.'], ['Recorrido incompleto', 'Estira los brazos del todo si el hombro lo permite.']],
    done: ['Brazos extendidos sin arquear la espalda'], stop: [DOLOR, 'Dolor en el hombro al subir el brazo.'],
    rx: RX.reps(3, 8, 120, 7),
    rel: { reg: [['flexiones', 'Empuje con el peso del cuerpo.']], alt: [['fondos', 'Empuje vertical hacia abajo.']] },
    warn: [HOMBRO_WARN]
  });
  exNew('fondos', 'Fondos', 'antagonistas', {
    al: ['fondos en paralelas', 'dips', 'fondos en banco'],
    desc: 'Bajar y subir el cuerpo entre dos apoyos estirando los brazos.',
    purpose: 'Fortalecer tríceps, pecho y hombro anterior; útil también para los «mantles» o restablecimientos.',
    ab: ['fuerza-maxima'], body: ['hombros'], pat: ['empuje'], ctx: ['accesorio'],
    tl: 2, pd: 2, min: 10, eq: ['barra'], eqa: ['peso-corporal'], eqn: 'Paralelas. Sin ellas, fondos con las manos en un banco y los pies en el suelo.',
    setup: 'Manos en las paralelas, brazos estirados y hombros bajos.',
    steps: [['Baja controlando', 'Dobla los codos hacia atrás con el tronco algo inclinado.'], ['Para a una profundidad cómoda', 'Hasta unos 90° de codo, sin que el hombro se vaya hacia delante.'], ['Sube', 'Empuja hasta estirar los brazos sin encoger los hombros.']],
    cues: ['Hombros lejos de las orejas', 'Profundidad que no moleste'],
    mis: [['Bajar demasiado', 'Limita la profundidad a 90° de codo.'], ['Encoger los hombros arriba', 'Empuja las paralelas hacia el suelo.']],
    done: ['Repeticiones completas sin dolor'], stop: [DOLOR, 'Dolor en la parte delantera del hombro o en el esternón.'],
    rx: RX.bodyReps(3, 8, 90, 7, [P('externalLoadKg', 0, 0, 40, 0.5)]),
    rel: { reg: [['flexiones', 'Empuje más asequible.']], alt: [['extension-triceps', 'Tríceps aislado.']] },
    warn: [HOMBRO_WARN], minLevel: 2
  });
  exNew('extension-triceps', 'Extensiones de tríceps', 'antagonistas', {
    al: ['extensión de tríceps', 'press francés', 'tríceps en polea', 'triceps pushdown'],
    desc: 'Estirar el codo contra resistencia con el brazo quieto.',
    purpose: 'Fortalecer el tríceps de forma aislada, el antagonista del bíceps y del bloqueo de brazo.',
    ab: ['fuerza-maxima'], body: ['hombros'], pat: ['empuje'], ctx: ['accesorio'],
    tl: 1, pd: 1, min: 8, eq: ['gomas'], eqa: ['maquinas', 'pesas'],
    setup: 'Goma o polea anclada en alto; codos pegados al cuerpo.',
    steps: [['Fija los codos', 'Brazos pegados al tronco, codos doblados.'], ['Estira', 'Lleva las manos hacia abajo hasta estirar el codo.'], ['Vuelve despacio', 'Sin que los codos se separen del cuerpo.']],
    cues: ['Solo se mueve el antebrazo'],
    mis: [['Mover los hombros', 'Mantén los codos fijos; baja la resistencia.']],
    done: ['Extensión completa y controlada'], stop: [DOLOR, 'Dolor en el codo.'],
    rx: RX.bodyReps(3, 12, 60, 6),
    rel: { alt: [['fondos', 'Empuje compuesto con más carga.']] }
  });

  // — Core —
  exNew('dragon-flag', 'Dragon flag', 'core', {
    al: ['dragon flags', 'bandera del dragón'],
    desc: 'Tumbado y agarrado por detrás de la cabeza, bajar el cuerpo recto apoyado solo en la espalda alta.',
    purpose: 'Desarrollar una tensión corporal muy alta, cercana a la que piden los techos y los talones.',
    ab: ['fuerza-maxima', 'control-corporal'], body: ['core'], pat: ['isometrico'], disc: ['bloque', 'deportiva'], ctx: ['principal', 'accesorio'],
    tl: 3, pd: 3, min: 8, eq: ['peso-corporal'], eqn: 'Banco firme o un poste al que agarrarse por detrás de la cabeza.',
    setup: 'Tumbado en un banco, agarrado por detrás de la cabeza, con el cuerpo subido en vertical sobre los hombros.',
    steps: [['Ponte en vela', 'Cuerpo recto desde los hombros hasta los pies.'], ['Baja despacio', 'Desciende como una tabla, sin doblar la cadera.'], ['Para antes de perder la línea', 'Sube o apoya en cuanto la cadera se doble o la zona lumbar se arquee.']],
    cues: ['Cuerpo como una tabla', 'Mejor recorrido corto que cadera doblada'],
    mis: [['Doblar la cadera', 'Haz solo la bajada o con las rodillas dobladas.'], ['Apoyar el peso en el cuello', 'El apoyo está en la espalda alta, nunca en la cabeza.']],
    done: ['Bajada controlada con el cuerpo recto'], stop: [DOLOR, 'Dolor lumbar o en el cuello.'],
    rx: RX.bodyReps(3, 4, 120, 8),
    rel: { reg: [['hollow-body', 'La misma tensión desde el suelo.'], ['rueda-abdominal', 'Antiextensión más asequible.']] },
    warn: ['Ejercicio avanzado: exige un hollow body sólido y una zona lumbar sin molestias.'], minLevel: 3
  });
  exNew('plancha-lateral', 'Plancha lateral', 'core', {
    al: ['side plank', 'plancha de lado'],
    desc: 'Mantener el cuerpo recto de lado, apoyado en un antebrazo y en los pies.',
    purpose: 'Fortalecer oblicuos y la estabilidad lateral del tronco, útil en posiciones de lado y en bavaresas.',
    ab: ['control-corporal'], body: ['core', 'caderas'], pat: ['isometrico'], ctx: ['accesorio', 'calentamiento'],
    tl: 1, pd: 1, min: 6, eq: ['peso-corporal'],
    setup: 'Tumbado de lado, codo bajo el hombro y piernas estiradas una encima de otra.',
    steps: [['Eleva la cadera', 'Forma una línea recta de la cabeza a los pies.'], ['Mantén', 'Respira sin dejar caer la cadera.'], ['Cambia de lado', 'Mismo tiempo en los dos lados.']],
    br: 'Respiración tranquila y constante.',
    cues: ['Cadera alta', 'Hombro activo, no colgado'],
    mis: [['Cadera caída', 'Reduce el tiempo o apoya la rodilla de abajo.'], ['Rotar el tronco', 'Pecho mirando al frente.']],
    done: ['Tiempo completado en los dos lados'], stop: [DOLOR, 'Dolor en el hombro de apoyo.'],
    rx: RX.timed(3, 30, 30, 6),
    rel: { rel: [['plancha', 'Antiextensión frontal.']] }
  });
  exNew('rueda-abdominal', 'Rueda abdominal', 'core', {
    al: ['ab wheel', 'rueda de abdominales', 'rollout'],
    desc: 'Rodar una rueda hacia delante desde las rodillas y volver sin arquear la espalda.',
    purpose: 'Fortalecer el core contra la extensión, la base de la tensión corporal en desplomes.',
    ab: ['fuerza-maxima', 'control-corporal'], body: ['core', 'hombros'], pat: ['isometrico'], ctx: ['principal', 'accesorio'],
    tl: 2, pd: 2, min: 8, eq: ['peso-corporal'], eqn: 'Rueda abdominal; una barra con discos redondos sirve igual.',
    setup: 'De rodillas sobre una superficie blanda, manos en la rueda bajo los hombros.',
    steps: [['Rueda hacia delante', 'Alarga el cuerpo manteniendo la pelvis metida.'], ['Para antes de arquear', 'El recorrido termina donde la zona lumbar empezaría a hundirse.'], ['Vuelve', 'Tira de la rueda hacia las rodillas con el abdomen.']],
    cues: ['Pelvis metida (retroversión)', 'Recorrido según control'],
    mis: [['Arquear la zona lumbar', 'Acorta el recorrido; empieza frente a una pared que frene la rueda.']],
    done: ['Ida y vuelta sin arquear'], stop: [DOLOR, 'Dolor lumbar.'],
    rx: RX.bodyReps(3, 8, 90, 7),
    rel: { reg: [['plancha', 'Antiextensión estática.']], prog: [['dragon-flag', 'Antiextensión avanzada.']] }
  });

  // — Piernas —
  exNew('peso-muerto-rumano', 'Peso muerto rumano', 'piernas', {
    al: ['rdl', 'romanian deadlift', 'peso muerto piernas semirrígidas'],
    desc: 'Bajar una carga deslizándola por los muslos llevando la cadera atrás, con las rodillas casi fijas.',
    purpose: 'Fortalecer isquiotibiales y glúteos, que intervienen en talones, enganches y en la estabilidad de la cadera.',
    ab: ['fuerza-maxima'], body: ['piernas', 'espalda', 'caderas'], pat: ['traccion'], ctx: ['principal', 'accesorio'],
    tl: 2, pd: 2, min: 12, eq: ['pesas'],
    setup: 'De pie con la carga en las manos delante de los muslos, rodillas ligeramente flexionadas.',
    steps: [['Lleva la cadera atrás', 'La carga baja pegada a las piernas; la espalda sigue neutra.'], ['Para al notar tensión', 'Cuando los isquiotibiales tiran o la espalda empezaría a redondearse.'], ['Sube empujando con la cadera', 'Vuelve a la posición erguida apretando glúteos.']],
    br: 'Toma aire arriba, mantenlo en la bajada y suéltalo al subir.',
    cues: ['Bisagra de cadera, no sentadilla', 'Carga pegada a las piernas'],
    mis: [['Redondear la espalda', 'Baja menos y reduce la carga.'], ['Doblar mucho las rodillas', 'Mantén el ángulo de rodilla casi fijo.']],
    done: ['Recorrido controlado con la espalda neutra'], stop: [DOLOR, 'Dolor lumbar.'],
    rx: RX.reps(3, 8, 120, 7),
    rel: { alt: [['peso-muerto', 'Desde el suelo, con más rodilla.']] },
    warn: ['Si tienes molestias lumbares, empieza con muy poca carga o sin ella.']
  });

  // — Estabilidad y prevención —
  exNew('protraccion-escapular', 'Protracciones escapulares', 'prevencion', {
    al: ['protracción escapular', 'push-up plus', 'flexión plus', 'serrato'],
    desc: 'En posición de flexión con los brazos estirados, separar las escápulas empujando el suelo.',
    purpose: 'Fortalecer el serrato anterior, que estabiliza la escápula y protege el hombro.',
    ab: ['control-corporal'], body: ['hombros'], pat: ['empuje', 'isometrico'], ctx: ['accesorio', 'calentamiento'],
    tl: 1, pd: 1, min: 6, eq: ['peso-corporal'],
    setup: 'Posición de plancha alta o de rodillas, manos bajo los hombros y brazos estirados.',
    steps: [['Junta las escápulas', 'Deja que el pecho baje un poco sin doblar los codos.'], ['Empuja el suelo', 'Separa las escápulas y redondea ligeramente la espalda alta.'], ['Vuelve despacio', 'Sin doblar los brazos en ningún momento.']],
    cues: ['Los codos no se doblan', 'Solo se mueven las escápulas'],
    mis: [['Doblar los codos', 'Hazlo de rodillas o contra una pared.']],
    done: ['Movimiento escapular completo'], stop: [DOLOR, 'Dolor en el hombro.'],
    rx: RX.bodyReps(3, 12, 45, 4),
    rel: { rel: [['trabajo-escapular', 'El movimiento contrario: retracción y depresión.']], reg: [['control-hombro', 'Control de hombro sin carga.']] }
  });
  exNew('movilidad-hombros', 'Movilidad de hombros', 'prevencion', {
    al: ['dislocaciones con pica', 'wall slides', 'deslizamientos en pared', 'movilidad de hombro'],
    desc: 'Movimientos amplios y lentos de los brazos para recorrer el rango del hombro.',
    purpose: 'Mantener la movilidad del hombro por encima de la cabeza y en rotación, que la escalada tiende a cerrar.',
    ab: ['movilidad'], body: ['hombros', 'espalda'], pat: ['isometrico'], ctx: ['calentamiento', 'recuperacion'],
    tl: 1, pd: 1, min: 6, eq: ['peso-corporal'], eqo: ['gomas'], eqn: 'Una pica, un palo o una goma larga.',
    setup: 'De pie, con la pica o la goma agarrada con las manos muy separadas.',
    steps: [['Sube los brazos', 'Llévalos por encima de la cabeza sin arquear la espalda.'], ['Pasa por detrás', 'Solo hasta donde puedas sin doblar los codos ni sentir dolor.'], ['Vuelve por delante', 'Despacio y con el mismo control.']],
    br: 'Respira con calma, sin forzar.',
    cues: ['Sin dolor', 'Agarre más ancho si cuesta'],
    mis: [['Forzar el rango', 'Abre más el agarre y reduce el recorrido.']],
    done: ['Recorrido cómodo y controlado'], stop: [DOLOR, 'Pinchazo o sensación de inestabilidad en el hombro.'],
    rx: RX.mobility(2, 45, 15),
    rel: { rel: [['movilidad-toracica', 'La espalda alta condiciona el hombro.'], ['control-hombro', 'Control activo en esos rangos.']] }
  });
  exNew('estabilidad-muneca', 'Estabilidad de muñeca', 'prevencion', {
    al: ['pronosupinación', 'rotaciones de muñeca', 'martillo de muñeca', 'desviación radial'],
    desc: 'Girar y balancear la muñeca contra una palanca ligera, como un martillo o una mancuerna sujeta por un extremo.',
    purpose: 'Fortalecer los músculos que estabilizan la muñeca en giros y laterales, frecuentes en romos, pinzas y bavaresas.',
    ab: ['control-corporal'], body: ['antebrazo'], pat: ['isometrico'], ctx: ['accesorio', 'calentamiento'],
    tl: 1, pd: 1, min: 6, eq: ['pesas'], eqn: 'Un martillo o una mancuerna cargada solo en un extremo. Cuanto más lejos agarras, más carga.',
    setup: 'Sentado con el antebrazo apoyado en el muslo y la muñeca fuera de la rodilla.',
    steps: [['Gira hacia fuera y hacia dentro', 'Palma arriba y palma abajo, despacio, con el antebrazo quieto.'], ['Balancea arriba y abajo', 'Con el pulgar hacia arriba, inclina la mano hacia el pulgar y hacia el meñique.'], ['Controla la vuelta', 'Sin dejar caer la carga.']],
    cues: ['Lento y sin rebotes', 'Antebrazo inmóvil'],
    mis: [['Agarrar demasiado lejos', 'Acorta la palanca acercando la mano a la carga.']],
    done: ['Movimientos controlados en ambas direcciones'], stop: [DOLOR, 'Dolor en la muñeca o en el borde del meñique.'],
    rx: RX.bodyReps(2, 12, 30, 4),
    rel: { rel: [['extensores-muneca', 'Extensión de muñeca.'], ['estiramiento-muneca', 'Estiramiento posterior.']] }
  });

  // — Potencia —
  exNew('lanzamiento-balon', 'Lanzamientos con balón medicinal', 'potencia', {
    al: ['balón medicinal', 'med ball', 'lanzamientos', 'slam ball'],
    desc: 'Lanzar un balón medicinal con la máxima velocidad: contra el suelo, la pared o hacia arriba.',
    purpose: 'Entrenar la producción rápida de fuerza de todo el cuerpo y la coordinación entre piernas, tronco y brazos.',
    ab: ['potencia', 'coordinacion'], body: ['core', 'hombros', 'piernas'], pat: ['dinamico'], ctx: ['principal', 'accesorio'],
    tl: 1, pd: 2, min: 10, eq: ['balon-medicinal'], eqn: 'Balón ligero (la velocidad importa más que el peso) y una pared o suelo resistentes.',
    setup: 'Espacio despejado y una pared o suelo donde el balón pueda rebotar con seguridad.',
    steps: [['Prepara', 'Balón sobre la cabeza o junto al pecho, piernas listas para impulsar.'], ['Lanza explosivo', 'Encadena piernas, tronco y brazos en un solo gesto rápido.'], ['Recupera', 'Recoge el balón y descansa hasta poder repetir igual de rápido.']],
    cues: ['Cada lanzamiento a máxima velocidad', 'Pocas repeticiones, mucho descanso'],
    mis: [['Hacerlo cansado', 'Para cuando la velocidad baje.'], ['Balón demasiado pesado', 'Si el gesto se vuelve lento, usa uno más ligero.']],
    done: ['Lanzamientos rápidos y sin pérdida de velocidad'], stop: [DOLOR, 'Dolor en hombros o espalda.'],
    rx: RX.bodyReps(4, 5, 90, 7),
    rel: { rel: [['saltos-pliometricos', 'Potencia de piernas.'], ['dominada-explosiva', 'Potencia de tracción.']] }
  });
  exNew('saltos-pliometricos', 'Saltos', 'potencia', {
    al: ['saltos al cajón', 'pliometría', 'box jump', 'saltos verticales'],
    desc: 'Saltos verticales o a un cajón buscando la máxima altura con un aterrizaje suave.',
    purpose: 'Mejorar la potencia de piernas para lanzamientos, dinámicos y salidas explosivas en bloque.',
    ab: ['potencia', 'coordinacion'], body: ['piernas', 'tobillos', 'caderas'], pat: ['dinamico'], disc: ['bloque', 'competicion'], ctx: ['principal', 'accesorio'],
    tl: 1, pd: 2, min: 10, eq: ['peso-corporal'], eqn: 'Suelo firme y antideslizante. Un cajón bajo y estable si saltas encima.',
    setup: 'Calentamiento de piernas previo. Pies a la anchura de las caderas.',
    steps: [['Contramovimiento', 'Baja rápido flexionando cadera y rodillas mientras los brazos van atrás.'], ['Salta', 'Extiende todo el cuerpo con fuerza y lleva los brazos arriba.'], ['Aterriza suave', 'Recibe con las rodillas flexionadas, alineadas con los pies, y estabiliza.']],
    cues: ['Calidad antes que cantidad', 'Aterrizaje silencioso'],
    mis: [['Rodillas hacia dentro al caer', 'Salta menos alto y aterriza con las rodillas hacia fuera.'], ['Bajar del cajón saltando', 'Baja andando para cuidar tendones.']],
    done: ['Saltos explosivos con aterrizaje estable'], stop: [DOLOR, 'Dolor en rodillas, tobillos o tendón de Aquiles.'],
    rx: RX.bodyReps(4, 5, 90, 7),
    rel: { rel: [['dino', 'Potencia aplicada en pared.']], reg: [['sentadilla', 'Fuerza base antes de saltar.']] }
  });

  // — Flexibilidad (día de flexibilidad de la semana; R7, R9). Entran con autoSelect: false: solo las elige el generador de semanas. —
  const FLEX_RX = () => [P('sets', 3, 1, 4), P('workDurationSeconds', 45, 15, 120, 5), P('restDurationSeconds', 15, 0, 60, 5)];
  const FLEX_WARN = 'Estira hasta una tensión suave y mantenida, nunca hasta el dolor, y sin rebotes.';
  exNew('flexibilidad-cadera', 'Flexibilidad de cadera (apertura)', 'movilidad', {
    al: ['rana', 'mariposa', 'apertura de piernas', 'estiramiento de aductores', 'frog'],
    desc: 'Abrir las rodillas hacia fuera y llevar la cadera atrás, manteniendo la postura unos segundos.',
    purpose: 'Ganar rango de apertura de cadera para pasos altos, laterales y para llevar el cuerpo cerca de la pared.',
    ab: ['movilidad'], body: ['caderas', 'piernas'], pat: ['isometrico'], disc: ['general'], ctx: ['recuperacion', 'principal'],
    tl: 1, pd: 1, min: 8, eq: ['peso-corporal'],
    setup: 'En cuadrupedia sobre una superficie blanda, con las rodillas separadas más que los hombros.',
    steps: [['Abre las rodillas', 'Separa las rodillas hasta notar el estiramiento por dentro del muslo.'], ['Lleva la cadera atrás', 'Manda la cadera hacia los talones sin arquear la zona lumbar.'], ['Mantén y respira', 'Aguanta el tiempo marcado con respiración lenta y suelta un poco más en cada espiración.']],
    br: 'Espira despacio para soltar la tensión.',
    cues: ['Espalda larga', 'Tensión suave, sin dolor'],
    mis: [['Forzar la apertura', 'Reduce el rango hasta que sea cómodo.'], ['Arquear la zona lumbar', 'Mantén la espalda larga y la pelvis neutra.']],
    done: ['Tiempo completo con tensión suave'], stop: [DOLOR, 'Pinchazo en la ingle o en la rodilla.'],
    warn: [FLEX_WARN], rx: FLEX_RX(),
    rel: { rel: [['movilidad-caderas', 'Versión dinámica, para el calentamiento.'], ['pie-alto-pared', 'Aplicación directa en pasos altos.']] }
  });
  exNew('flexibilidad-isquios', 'Flexibilidad de isquios y gemelos', 'movilidad', {
    al: ['estiramiento de isquiotibiales', 'estiramiento de gemelos', 'isquios', 'estiramiento de piernas'],
    desc: 'Estirar la parte de atrás de los muslos y las pantorrillas con la pierna extendida.',
    purpose: 'Mejorar la elevación de la pierna y la posición de talón, y aliviar la carga de las piernas tras entrenar.',
    ab: ['movilidad'], body: ['piernas', 'caderas'], pat: ['isometrico', 'unilateral'], disc: ['general'], ctx: ['recuperacion', 'principal'],
    tl: 1, pd: 1, min: 8, eq: ['peso-corporal'],
    setup: 'Sentado en el suelo con una pierna estirada y la otra doblada, o de pie con el talón apoyado en un escalón bajo.',
    steps: [['Estira la pierna', 'Mantén la rodilla casi extendida y el pie con los dedos hacia ti.'], ['Inclínate desde la cadera', 'Lleva el pecho hacia el muslo con la espalda larga, sin encorvarla.'], ['Mantén y cambia', 'Aguanta el tiempo marcado y repite con la otra pierna.']],
    br: 'Respira lento; espira al inclinarte un poco más.',
    cues: ['Espalda larga', 'Tensión suave en la parte de atrás del muslo'],
    mis: [['Encorvar la espalda', 'Inclínate desde la cadera, aunque llegues menos lejos.'], ['Rebotar', 'Mantén la posición quieta.']],
    done: ['Tiempo completo con tensión suave'], stop: [DOLOR, 'Dolor en la parte alta del muslo o formigueo en la pierna.'],
    warn: [FLEX_WARN], rx: FLEX_RX(),
    rel: { rel: [['flexibilidad-cadera', 'Apertura de cadera.'], ['pie-alto-pared', 'Aplicación directa en pasos altos.']] }
  });
  exNew('flexibilidad-pecho-hombros', 'Flexibilidad de pecho y hombros', 'movilidad', {
    al: ['estiramiento de pectoral', 'estiramiento de pecho', 'apertura de pecho', 'estiramiento en puerta', 'hombros cerrados'],
    desc: 'Abrir el pecho y la parte delantera del hombro apoyando el antebrazo en una pared o marco.',
    purpose: 'Compensar la postura de hombros cerrados que da tirar mucho, y mantener el rango por encima de la cabeza.',
    ab: ['movilidad'], body: ['hombros', 'espalda'], pat: ['isometrico'], disc: ['general'], ctx: ['recuperacion', 'principal'],
    tl: 1, pd: 1, min: 6, eq: ['peso-corporal'],
    setup: 'De pie junto a una pared o un marco de puerta, con el antebrazo apoyado a la altura del hombro o algo más alto.',
    steps: [['Apoya el brazo', 'Codo doblado a 90° y antebrazo apoyado en la pared.'], ['Gira el cuerpo', 'Da un paso adelante y gira el pecho hacia el lado contrario hasta notar el estiramiento delante del hombro.'], ['Mantén y cambia', 'Aguanta el tiempo marcado y repite con el otro brazo.']],
    br: 'Respiración lenta y profunda hacia el pecho.',
    cues: ['Hombro lejos de la oreja', 'Sin dolor en la parte delantera del hombro'],
    mis: [['Encoger el hombro', 'Mantén el hombro bajo y alejado de la oreja.']],
    done: ['Tiempo completo con tensión suave'], stop: [DOLOR, 'Pinchazo en el hombro o formigueo en el brazo.'],
    warn: [FLEX_WARN, 'Si tienes molestias de hombro, empieza con el brazo más bajo y un rango corto.'], rx: FLEX_RX(),
    rel: { rel: [['movilidad-hombros', 'Versión dinámica con pica o goma.'], ['movilidad-toracica', 'La espalda alta condiciona el hombro.']] }
  });
  exNew('pie-alto-pared', 'Pie alto en pared', 'movilidad', {
    al: ['elevación de pie', 'foot raise', 'pie alto', 'talón alto', 'subir el pie'],
    desc: 'Subir el pie a la pared lo más alto que puedas con el cuerpo cerca, sin perder el equilibrio ni la postura.',
    purpose: 'Entrenar y medir la movilidad de cadera que se usa en pasos altos y talones.',
    ab: ['movilidad', 'control-corporal'], body: ['caderas', 'piernas'], pat: ['unilateral', 'dinamico'], disc: ['bloque', 'deportiva'], ctx: ['principal', 'recuperacion'],
    tl: 1, pd: 1, min: 8, eq: ['peso-corporal'], eqo: ['rocodromo'], eqn: 'Una pared con marcas de altura, o un escalón y un rotulador.',
    setup: 'De cara a la pared, a unos 20 cm, con las manos apoyadas para el equilibrio.',
    steps: [['Sube el pie', 'Lleva un pie a la pared lo más alto que puedas, con la rodilla hacia fuera.'], ['Acerca la cadera', 'Sin perder el apoyo del otro pie, empuja la cadera hacia la pared.'], ['Mantén y baja', 'Aguanta el tiempo marcado, baja con control y cambia de pierna.']],
    br: 'Respira con normalidad, sin aguantar el aire.',
    cues: ['Cadera cerca de la pared', 'Anota hasta dónde llegas para ver tu evolución'],
    mis: [['Girar el tronco para llegar más alto', 'Mantén el pecho de cara a la pared.'], ['Forzar el rango', 'Sube solo hasta donde mantengas el control.']],
    done: ['Tiempo completo y con control en ambas piernas'], stop: [DOLOR, 'Pinchazo en la cadera o la ingle.'],
    warn: [FLEX_WARN], rx: [P('sets', 3, 1, 4), P('workDurationSeconds', 20, 10, 60, 5), P('restDurationSeconds', 15, 0, 60, 5)],
    rel: { rel: [['flexibilidad-cadera', 'Apertura de cadera.'], ['movilidad-caderas', 'Versión dinámica, para el calentamiento.']] }
  });

  // — Cabeza: miedo a caer (R15) —
  exNew('caidas-progresivas', 'Caídas progresivas', 'tecnica', {
    al: ['practicar caídas', 'falls practice', 'caídas controladas', 'perder el miedo a caer', 'saltar de bloque'],
    desc: 'Caerse a propósito, poco a poco más lejos del seguro o desde más alto, hasta que caer deje de bloquearte.',
    purpose: 'Reducir el miedo a caer con exposición gradual y controlada, para comprometerte en los pasos.',
    ab: ['control-corporal', 'tecnica'], body: ['core', 'piernas'], pat: ['dinamico'], disc: ['bloque', 'deportiva'], ctx: ['principal'],
    tl: 1, pd: 1, min: 15, eq: ['rocodromo'], repSec: 60,
    eqn: 'En vía: con alguien que asegure con experiencia en caídas dinámicas. En bloque: colchonetas en buen estado y sin huecos.',
    setup: 'Vía desplomada o vertical sin repisas debajo, o bloque bajo con buena colchoneta. Avisa a quien te asegura de lo que vas a hacer.',
    steps: [['Empieza corto', 'En vía: suéltate con la cinta a la altura de la cintura. En bloque: déjate caer desde poca altura, aterrizando con las dos piernas.'], ['Sube un poco cada vez', 'En vía: la siguiente caída con la cinta a la altura de las rodillas, luego de los pies. En bloque: un poco más alto.'], ['Cae bien', 'Mira hacia abajo, piernas algo flexionadas, brazos sueltos delante y sin agarrar la cuerda.'], ['Para en tu límite', 'Repite el escalón en el que notes nervios hasta que se vuelva cómodo; no subas más ese día.']],
    br: 'Suelta el aire al soltarte.',
    cues: ['Tú decides cuándo te sueltas', 'Pies separados de la pared al caer'],
    mis: [['Agarrar la cuerda o la cinta al caer', 'Brazos delante y sueltos.'], ['Subir de golpe la altura', 'Un escalón cada vez, solo cuando el anterior ya no da miedo.'], ['Caer con las piernas estiradas', 'Rodillas algo flexionadas para amortiguar.']],
    done: ['Rondas completadas sin bloqueo en el último escalón'],
    stop: [DOLOR, 'Mal aterrizaje o pie torcido.', 'Nervios que no bajan tras varios intentos: vuelve al escalón anterior.'],
    notes: 'Cada serie es una ronda; los intentos son las caídas de esa ronda.',
    rx: [P('sets', 3, 1, 5, 1, 'Rondas'), P('attempts', 4, 2, 8, 1, 'Caídas'), P('restDurationSeconds', 120, 60, 300, 15), P('rpeTarget', 4, 0, 10, 1)],
    rel: { rel: [['escalada-silenciosa', 'Bajar las pulsaciones antes de escalar.']] }
  });

  // ═══ DATOS DE BIBLIOTECA PARA TODAS LAS FICHAS ═══
  // id: [subcategoría, tipo, músculos principales, secundarios, nota de intensidad, posición inicial, posición final]
  // La intensidad nunca es una carga universal: se expresa con margen de esfuerzo (RPE o repeticiones en reserva).
  const RIR2 = 'Deja 1-2 repeticiones en reserva; sube la carga solo si todas las series salen limpias.';
  const HOLD = 'Elige la carga para acabar cada suspensión con margen (2-3 s de reserva), nunca al fallo.';
  const EASY = 'Esfuerzo bajo: debes terminar sin fatiga ni molestias.';
  const MAXV = 'Cada repetición a máxima velocidad; para cuando la velocidad o la calidad bajen.';
  const LIB = {
    'suspension-pasiva': ['suspensiones', 'fuerza', ['flexores-antebrazo'], ['dorsal', 'trapecio'], EASY, 'Colgado de la barra con los brazos estirados y los pies sin tocar el suelo.', 'Bajas los pies al suelo con control antes de soltar.'],
    'suspension-regleta': ['suspensiones', 'fuerza', ['flexores-antebrazo'], ['dorsal', 'trapecio'], HOLD, 'Dedos sobre el canto, brazos estirados y hombros activos.', 'Apoyas los pies antes de soltar el canto.'],
    'max-hang': ['suspensiones', 'fuerza', ['flexores-antebrazo'], ['dorsal', 'trapecio'], HOLD, 'Colgado del canto con la carga ajustada, brazos estirados y hombros activos.', 'Apoyas los pies al terminar el tiempo, sin soltar de golpe.'],
    'repeaters': ['suspensiones', 'resistencia', ['flexores-antebrazo'], ['dorsal'], 'Ajusta la carga para completar todas las repeticiones de la serie con la técnica intacta.', 'Colgado del canto, listo para la primera suspensión del ciclo.', 'Apoyas los pies tras la última suspensión de la serie.'],
    'suspension-asistida': ['suspensiones', 'fuerza', ['flexores-antebrazo'], ['dorsal'], HOLD, 'Colgado con la goma descargando parte del peso.', 'Apoyas los pies y sales de la goma con control.'],
    'suspension-lastrada': ['suspensiones', 'fuerza', ['flexores-antebrazo'], ['dorsal', 'trapecio'], HOLD, 'Colgado del canto con el lastre bien sujeto al cinturón.', 'Apoyas los pies y descargas el lastre.'],
    'agarres-especificos': ['agarres', 'fuerza', ['flexores-antebrazo'], ['extensores-antebrazo'], HOLD, 'Mano colocada en el agarre elegido (pinza, bolsillo, regleta abierta o cerrada).', 'Sueltas el agarre de forma controlada.'],
    'block-pull': ['agarres', 'fuerza', ['flexores-antebrazo'], ['trapecio'], HOLD, 'De pie, agarrando el bloque con el brazo estirado y la espalda neutra.', 'Apoyas el bloque en el suelo sin soltarlo de golpe.'],
    'dominada-estricta': ['dominadas', 'fuerza', ['dorsal', 'biceps'], ['trapecio', 'flexores-antebrazo', 'abdominales'], RIR2, 'Colgado con los brazos estirados y los hombros activos.', 'Barbilla por encima de la barra antes de bajar controlando.'],
    'dominada-lastrada': ['dominadas', 'fuerza', ['dorsal', 'biceps'], ['trapecio', 'flexores-antebrazo', 'abdominales'], RIR2, 'Colgado con el lastre sujeto y los brazos estirados.', 'Barbilla sobre la barra y bajada controlada.'],
    'dominada-asistida': ['dominadas', 'fuerza', ['dorsal', 'biceps'], ['trapecio', 'flexores-antebrazo'], RIR2, 'Colgado con la goma colocada bajo los pies o las rodillas.', 'Barbilla sobre la barra y bajada lenta.'],
    'bloqueo-isometrico': ['bloqueos', 'fuerza', ['biceps', 'dorsal'], ['flexores-antebrazo', 'trapecio'], 'Mantén cada bloqueo con 2-3 s de margen; trabaja varias aperturas de codo (completa, 90° y 120°).', 'Brazo flexionado en el ángulo elegido, hombro activo.', 'Bajas con control hasta estirar los brazos.'],
    'remo-invertido': ['remos', 'fuerza', ['dorsal', 'trapecio'], ['biceps', 'deltoides-posterior'], RIR2, 'Colgado bajo la barra con el cuerpo recto y los talones apoyados.', 'Pecho junto a la barra antes de bajar con control.'],
    'jalon-polea': ['jalones', 'fuerza', ['dorsal'], ['biceps', 'trapecio'], RIR2, 'Sentado con los muslos fijos y los brazos estirados hacia la barra.', 'Barra a la altura de la clavícula antes de volver despacio.'],
    'pullover-isometrico': ['jalones', 'estabilidad', ['dorsal'], ['abdominales', 'serrato'], EASY, 'Brazos estirados por encima de la cabeza con la goma en tensión.', 'Sueltas la tensión despacio.'],
    'campus-board': ['campus', 'potencia', ['flexores-antebrazo', 'dorsal'], ['biceps'], MAXV, 'Colgado del peldaño inicial con los brazos activos y los pies libres.', 'Te bajas con control a los pies; nunca caer con los brazos bloqueados.'],
    'dino': ['dinamicos', 'potencia', ['dorsal', 'flexores-antebrazo'], ['gluteos', 'cuadriceps', 'abdominales'], MAXV, 'Bien colocado en los agarres de salida con las piernas cargadas.', 'Agarrado a la presa de destino, controlando el péndulo.'],
    'dominada-explosiva': ['traccion-explosiva', 'potencia', ['dorsal', 'biceps'], ['trapecio', 'flexores-antebrazo'], MAXV, 'Colgado con los brazos estirados y el cuerpo quieto.', 'Bajas controlando para repetir desde parado.'],
    'movimientos-contacto': ['dinamicos', 'potencia', ['flexores-antebrazo', 'dorsal'], ['abdominales'], MAXV, 'Colocado en la pared con los pies apoyados y una mano preparada.', 'La mano atrapa la presa con precisión y el cuerpo queda estable.'],
    'arc': ['continua', 'resistencia', ['flexores-antebrazo'], ['dorsal', 'gemelos'], 'Intensidad baja: un ligero bombeo, nunca hasta el fallo.', 'En la pared con agarres cómodos.', 'Bajas al terminar el tiempo sin llegar a la congestión.'],
    'travesias-continuas': ['continua', 'resistencia', ['flexores-antebrazo'], ['dorsal', 'gemelos'], 'Ritmo que puedas mantener todo el bloque sin descansar.', 'En la pared, al inicio de la travesía.', 'Al final de la travesía, bajando con control.'],
    'circuito-4x4': ['intervalos', 'resistencia', ['flexores-antebrazo', 'dorsal'], ['abdominales'], 'Bloques que puedas encadenar en la primera ronda; la última debe costar.', 'Al pie del primer bloque, preparado.', 'Al terminar la cuarta ronda, descansa por completo.'],
    'piramide-bloque': ['intervalos', 'resistencia', ['flexores-antebrazo', 'dorsal'], ['abdominales', 'biceps'], 'Los escalones de abajo, cómodos; el de arriba, un reto que a veces sale y a veces no.', 'Al pie del primer bloque, con los bloques ya elegidos.', 'Tras el último escalón, descanso y vuelta a la calma.'],
    'piramide-vias': ['intervalos', 'resistencia', ['flexores-antebrazo', 'dorsal'], ['gemelos', 'abdominales'], 'Las vías de abajo, a vista o casi; la de arriba, al límite.', 'Encordado al pie de la primera vía, con las vías ya elegidas.', 'Tras la última vía, descanso y vuelta a la calma.'],
    'vueltas-encadenadas': ['intervalos', 'resistencia', ['flexores-antebrazo', 'dorsal'], ['abdominales'], 'Una vía que salga también cargado; la segunda vuelta debe costar.', 'Encordado al pie de la vía.', 'En el suelo tras la última vuelta de la ronda.'],
    'intervalos-pared': ['intervalos', 'resistencia', ['flexores-antebrazo', 'dorsal'], ['abdominales'], 'Esfuerzo alto en el trabajo y descanso completo según el tiempo marcado.', 'En la pared, listo para el intervalo.', 'Bajas al terminar el tiempo de trabajo.'],
    'repeticion-secciones': ['intervalos', 'resistencia', ['flexores-antebrazo'], ['dorsal'], 'Repite la sección mientras la ejecución siga siendo limpia.', 'Al inicio de la sección elegida.', 'Al final de la sección, bajando o descansando.'],
    'sentadilla-una-pierna-goma': ['unilateral', 'fuerza', ['cuadriceps', 'gluteos'], ['aductores', 'gemelos'], RIR2, 'De pie sobre una pierna con la goma sujeta.', 'De pie de nuevo con la rodilla estirada y estable.'],
    'pistol-asistida': ['unilateral', 'fuerza', ['cuadriceps', 'gluteos'], ['abdominales', 'gemelos'], RIR2, 'De pie sobre una pierna, agarrado a un apoyo.', 'De pie sobre la pierna de trabajo, estable.'],
    'zancadas': ['unilateral', 'fuerza', ['cuadriceps', 'gluteos'], ['isquiotibiales', 'aductores'], RIR2, 'De pie con los pies juntos.', 'De vuelta a pies juntos tras el paso.'],
    'elevaciones-gemelos': ['bilateral', 'fuerza', ['gemelos'], [], RIR2, 'De pie con los talones en el suelo o al borde de un escalón.', 'Talones abajo de nuevo, con control.'],
    'precision-pies': ['pies', 'tecnica', ['gemelos'], ['cuadriceps'], EASY, 'En la pared con agarres cómodos.', 'Pie quieto en el apoyo sin recolocar.'],
    'cambios-apoyo': ['pies', 'tecnica', ['gemelos'], ['cuadriceps'], EASY, 'Un pie bien colocado en el apoyo.', 'El otro pie ocupa el apoyo sin perder el equilibrio.'],
    'plancha': ['antiextension', 'estabilidad', ['abdominales'], ['oblicuos', 'deltoides-anterior', 'gluteos'], 'Mantén con la técnica perfecta y para 5 s antes de perderla.', 'Apoyado en antebrazos y puntas, cuerpo recto.', 'Apoyas las rodillas y descansas.'],
    'hollow-body': ['antiextension', 'estabilidad', ['abdominales'], ['flexores-cadera', 'oblicuos'], 'Mantén mientras la zona lumbar siga pegada al suelo.', 'Tumbado boca arriba, zona lumbar pegada al suelo.', 'Bajas hombros y piernas al suelo con control.'],
    'elevacion-piernas': ['flexion-cadera', 'fuerza', ['abdominales', 'flexores-cadera'], ['oblicuos', 'flexores-antebrazo'], RIR2, 'Colgado o tumbado con las piernas estiradas.', 'Piernas abajo sin balanceo.'],
    'toes-to-bar': ['flexion-cadera', 'fuerza', ['abdominales', 'flexores-cadera'], ['dorsal', 'flexores-antebrazo'], RIR2, 'Colgado de la barra con el cuerpo quieto.', 'Pies abajo de nuevo sin balanceo.'],
    'l-sit': ['flexion-cadera', 'estabilidad', ['abdominales', 'flexores-cadera'], ['triceps', 'cuadriceps'], 'Mantén mientras las piernas sigan estiradas y altas.', 'Manos apoyadas y piernas estiradas al frente.', 'Bajas los pies al suelo con control.'],
    'tension-corporal-pared': ['tension', 'estabilidad', ['abdominales'], ['dorsal', 'isquiotibiales'], 'Moverte sin despegar los pies; si se despegan, el desplome es excesivo.', 'En el desplome con pies y manos en presas.', 'Mismo control al bajar.'],
    'escalada-silenciosa': ['pies-equilibrio', 'tecnica', ['gemelos'], ['cuadriceps'], EASY, 'Al pie de una vía fácil.', 'Arriba de la vía sin haber hecho ruido.'],
    'equilibrio-pared': ['pies-equilibrio', 'tecnica', ['gemelos', 'abdominales'], ['gluteos'], EASY, 'En la pared con el peso sobre los pies.', 'Posición mantenida con poco peso en las manos.'],
    'cambios-centro-gravedad': ['pies-equilibrio', 'tecnica', ['abdominales', 'gluteos'], ['gemelos'], EASY, 'En la pared, cadera alejada.', 'Cadera colocada sobre el pie de apoyo.'],
    'practica-reposos': ['tactica', 'tecnica', ['flexores-antebrazo'], [], EASY, 'En la vía, al llegar a una zona de reposo.', 'Brazos recuperados antes de seguir.'],
    'trabajo-proyecto': ['tactica', 'tecnica', ['flexores-antebrazo', 'dorsal'], ['abdominales'], 'Intentos de calidad con descanso completo; para cuando la ejecución empeore.', 'Al pie del proyecto, calentado.', 'Bajas y descansas antes del siguiente intento.'],
    'rotacion-externa-goma': ['manguito', 'estabilidad', ['manguito-rotador'], ['deltoides-posterior'], EASY, 'Codo pegado al cuerpo y doblado a 90°, antebrazo al frente.', 'Antebrazo de vuelta al frente sin separar el codo.'],
    'face-pull': ['manguito', 'estabilidad', ['deltoides-posterior', 'trapecio'], ['manguito-rotador'], EASY, 'Brazos estirados al frente agarrando la goma o la cuerda.', 'Manos junto a las orejas y vuelta controlada.'],
    'trabajo-escapular': ['escapulas', 'estabilidad', ['trapecio'], ['dorsal', 'serrato'], EASY, 'Colgado con los brazos estirados y las escápulas relajadas.', 'Escápulas bajas y juntas antes de volver.'],
    'extensores-muneca': ['muneca', 'estabilidad', ['extensores-antebrazo'], [], EASY, 'Antebrazo apoyado, palma abajo y muñeca fuera del borde.', 'Muñeca extendida y bajada lenta.'],
    'control-hombro': ['hombro', 'estabilidad', ['trapecio', 'deltoides-posterior'], ['manguito-rotador'], EASY, 'Boca abajo o de pie inclinado, brazos colgando.', 'Brazos de nuevo abajo tras dibujar Y, T y W.'],
    'movilidad-tobillos': ['movilidad', 'movilidad', ['gemelos'], [], EASY, 'Pie delante de una pared, rodilla alineada.', 'Rodilla de nuevo atrás tras tocar la pared.'],
    'movilidad-caderas': ['movilidad', 'movilidad', ['aductores', 'gluteos'], ['flexores-cadera'], EASY, 'En el suelo o de pie, cadera relajada.', 'Posición neutra tras la apertura.'],
    'movilidad-toracica': ['movilidad', 'movilidad', ['trapecio'], ['oblicuos'], EASY, 'A cuatro patas o tumbado de lado.', 'Tronco neutro tras la rotación.'],
    'calentamiento-progresivo': ['calentamiento', 'movilidad', ['flexores-antebrazo', 'dorsal'], ['cuadriceps'], 'De muy suave a moderado; nunca llegues cansado al bloque principal.', 'En reposo, antes de empezar a moverte.', 'Listo para el ejercicio principal, sin fatiga.'],
    'calentamiento-articular': ['calentamiento', 'movilidad', ['flexores-antebrazo'], ['cuadriceps', 'gluteos'], EASY, 'De pie, con espacio para mover brazos y piernas.', 'Todo el cuerpo caliente, de los tobillos al cuello.'],
    'calentamiento-especifico': ['calentamiento', 'movilidad', ['flexores-antebrazo'], ['dorsal'], 'De muy fácil a casi la intensidad del entrenamiento, sin llegar al fallo.', 'Ante la multipresa o la pared, ya con el calentamiento general hecho.', 'Dedos calientes y listos para la primera serie.'],
    'vuelta-calma': ['recuperacion', 'movilidad', ['flexores-antebrazo'], [], EASY, 'Al terminar la parte intensa de la sesión.', 'Respiración tranquila y pulso bajo.'],
    'estiramiento-muneca': ['recuperacion', 'movilidad', ['flexores-antebrazo', 'extensores-antebrazo'], [], EASY, 'Brazo estirado al frente, palma arriba o abajo.', 'Brazo relajado tras mantener el estiramiento.'],
    'sentadilla': ['bilateral', 'fuerza', ['cuadriceps', 'gluteos'], ['aductores', 'lumbares'], RIR2, 'De pie, pies a la anchura de los hombros.', 'De pie de nuevo con caderas y rodillas extendidas.'],
    'peso-muerto': ['bilateral', 'fuerza', ['gluteos', 'isquiotibiales'], ['lumbares', 'cuadriceps', 'trapecio'], RIR2, 'Carga en el suelo, espalda neutra y brazos estirados.', 'De pie, cadera extendida, y vuelta al suelo con control.'],
    'flexiones': ['empuje-horizontal', 'fuerza', ['pectoral', 'triceps'], ['deltoides-anterior', 'abdominales', 'serrato'], RIR2, 'Manos bajo los hombros, cuerpo recto de la cabeza a los pies.', 'Brazos estirados de nuevo sin hundir la cadera.'],
    'press-banca': ['empuje-horizontal', 'fuerza', ['pectoral', 'triceps'], ['deltoides-anterior'], RIR2, 'Tumbado en el banco con la carga sobre el pecho y los pies apoyados.', 'Brazos estirados y bajada controlada.'],
    'sentadilla-bulgara': ['unilateral', 'fuerza', ['cuadriceps', 'gluteos'], ['aductores', 'isquiotibiales'], RIR2, 'Pie trasero sobre el banco, pie delantero adelantado.', 'De pie sobre la pierna delantera con la rodilla estirada.'],
    'acondicionamiento-cardio': ['acondicionamiento', 'resistencia', ['cuadriceps', 'gemelos'], ['gluteos'], 'Ritmo con el que puedas mantener una conversación.', 'Preparado para empezar a ritmo suave.', 'Ritmo reducido los últimos minutos hasta parar.'],
    // — nuevas —
    'remo-barra': ['remos', 'fuerza', ['dorsal', 'trapecio'], ['biceps', 'deltoides-posterior', 'lumbares'], RIR2, 'Tronco inclinado unos 45°, espalda neutra y barra colgando con los brazos estirados.', 'Barra junto al abdomen y bajada controlada hasta estirar.'],
    'remo-mancuerna': ['remos', 'fuerza', ['dorsal'], ['trapecio', 'biceps', 'deltoides-posterior'], RIR2, 'Mano y rodilla en el banco, brazo libre estirado con la mancuerna.', 'Mancuerna junto a la cadera y bajada hasta estirar.'],
    'remo-polea': ['remos', 'fuerza', ['dorsal', 'trapecio'], ['biceps', 'deltoides-posterior'], RIR2, 'Sentado, tronco vertical y brazos estirados hacia la polea.', 'Agarre junto al abdomen y vuelta controlada.'],
    'press-militar': ['empuje-vertical', 'fuerza', ['deltoides-anterior', 'triceps'], ['trapecio', 'abdominales', 'serrato'], RIR2, 'De pie, carga a la altura de los hombros, abdomen y glúteos activos.', 'Brazos extendidos por encima de la cabeza y bajada controlada.'],
    'fondos': ['empuje-vertical', 'fuerza', ['triceps', 'pectoral'], ['deltoides-anterior'], RIR2, 'Apoyado en las paralelas con los brazos estirados y los hombros bajos.', 'Brazos estirados de nuevo arriba, sin encoger los hombros.'],
    'extension-triceps': ['triceps', 'fuerza', ['triceps'], [], RIR2, 'Codos pegados al cuerpo y doblados, agarrando la goma o la polea.', 'Codos estirados y vuelta lenta.'],
    'dragon-flag': ['antiextension', 'fuerza', ['abdominales'], ['flexores-cadera', 'dorsal', 'oblicuos'], 'Pocas repeticiones de calidad; acaba antes de que la cadera se doble.', 'En vela sobre la espalda alta, cuerpo recto y agarrado tras la cabeza.', 'Cuerpo bajado en línea recta y subida o apoyo controlado.'],
    'plancha-lateral': ['lateral', 'estabilidad', ['oblicuos'], ['abdominales', 'gluteos', 'deltoides-anterior'], 'Mantén con la cadera alta y para 5 s antes de perderla.', 'De lado, codo bajo el hombro y cadera elevada.', 'Bajas la cadera y cambias de lado.'],
    'rueda-abdominal': ['antiextension', 'fuerza', ['abdominales'], ['dorsal', 'serrato', 'oblicuos'], RIR2, 'De rodillas, manos en la rueda bajo los hombros y pelvis metida.', 'De vuelta a las rodillas tras el recorrido controlado.'],
    'peso-muerto-rumano': ['bilateral', 'fuerza', ['isquiotibiales', 'gluteos'], ['lumbares', 'trapecio'], RIR2, 'De pie con la carga delante de los muslos y las rodillas algo flexionadas.', 'Erguido de nuevo, cadera extendida.'],
    'protraccion-escapular': ['escapulas', 'estabilidad', ['serrato'], ['pectoral', 'deltoides-anterior'], EASY, 'Plancha alta con los brazos estirados y las manos bajo los hombros.', 'Escápulas separadas y vuelta controlada.'],
    'flexibilidad-cadera': ['movilidad', 'movilidad', ['aductores', 'flexores-cadera'], ['gluteos'], EASY, 'En cuadrupedia con las rodillas separadas más que los hombros.', 'Cadera atrás y rodillas abiertas, con tensión suave.'],
    'flexibilidad-isquios': ['movilidad', 'movilidad', ['isquiotibiales', 'gemelos'], ['gluteos'], EASY, 'Sentado con una pierna estirada y el pie con los dedos hacia ti.', 'Pecho hacia el muslo con la espalda larga.'],
    'flexibilidad-pecho-hombros': ['movilidad', 'movilidad', ['pectoral', 'deltoides-anterior'], ['biceps'], EASY, 'De pie junto a una pared, con el antebrazo apoyado a la altura del hombro.', 'Pecho girado hacia fuera con tensión suave delante del hombro.'],
    'caidas-progresivas': ['tactica', 'tecnica', ['abdominales'], ['cuadriceps', 'gluteos'], 'Esfuerzo bajo: lo que cuesta es la cabeza, no el cuerpo.', 'En la pared, en el punto de partida del escalón.', 'En el suelo o colgado de la cuerda, estable.'],
    'pie-alto-pared': ['movilidad', 'movilidad', ['flexores-cadera', 'aductores'], ['gluteos', 'isquiotibiales'], EASY, 'De cara a la pared, a unos 20 cm, con las manos apoyadas.', 'Pie arriba en la pared con la cadera cerca y la pierna de apoyo estable.'],
    'movilidad-hombros': ['hombro', 'movilidad', ['deltoides-anterior', 'pectoral'], ['manguito-rotador', 'dorsal'], EASY, 'De pie con la pica o la goma agarrada muy ancha delante del cuerpo.', 'Pica de nuevo delante tras el recorrido completo.'],
    'estabilidad-muneca': ['muneca', 'estabilidad', ['flexores-antebrazo', 'extensores-antebrazo'], [], EASY, 'Antebrazo apoyado en el muslo y la muñeca libre con la palanca.', 'Muñeca en posición neutra tras cada giro.'],
    'lanzamiento-balon': ['cuerpo-entero', 'potencia', ['abdominales', 'dorsal'], ['gluteos', 'cuadriceps', 'triceps'], MAXV, 'Balón sobre la cabeza o al pecho, piernas preparadas.', 'Balón lanzado y cuerpo estable, listo para recogerlo.'],
    'saltos-pliometricos': ['cuerpo-entero', 'potencia', ['cuadriceps', 'gluteos'], ['gemelos', 'isquiotibiales'], MAXV, 'De pie, pies a la anchura de las caderas.', 'Aterrizado con las rodillas flexionadas y estable.']
  };

  // Recolocaciones de la biblioteca: los generadores de planes siguen usando la clasificación anterior (compat).
  const MOVES = {
    flexiones: ['antagonistas'], 'press-banca': ['antagonistas'],
    sentadilla: ['piernas'], 'peso-muerto': ['piernas'], 'sentadilla-bulgara': ['piernas'], 'acondicionamiento-cardio': ['resistencia'],
    'rotacion-externa-goma': ['prevencion'], 'face-pull': ['prevencion'], 'trabajo-escapular': ['prevencion'],
    'extensores-muneca': ['prevencion'], 'control-hombro': ['prevencion'],
    'dominada-explosiva': ['potencia', 'traccion'], zancadas: ['piernas'], 'bloqueo-isometrico': ['traccion']
  };
  // Alias nuevos para encontrar las fichas con los nombres de la clasificación propuesta (no cambian los nombres guardados)
  const EXTRA_ALIASES = {
    'suspension-regleta': ['suspensiones en multipresa', 'suspensión en multipresa', 'suspensiones en regleta'],
    'control-hombro': ['y-t-w', 'ytw', 'y t w'],
    'trabajo-escapular': ['retracciones escapulares', 'retracción de escápulas'],
    'rotacion-externa-goma': ['rotaciones externas de hombro', 'trabajo de manguito rotador'],
    'bloqueo-isometrico': ['bloqueos en diferentes aperturas', 'bloqueos', 'lock-off'],
    'elevaciones-gemelos': ['gemelos'],
    'movimientos-contacto': ['ejercicios de coordinación', 'coordinación'],
    'press-banca': ['press banca', 'press de banca']
  };

  EXERCISES.forEach(e => {
    const m = LIB[e.id];
    if (m) {
      e.subcategoryId = m[0];
      e.exerciseType = m[1];
      e.muscles = { primary: m[2], secondary: m[3] };
      e.intensityNote = m[4];
      e.instructions.startPosition = m[5];
      e.instructions.endPosition = m[6];
    }
    if (MOVES[e.id]) {
      e.compat = { categoryIds: e.categoryIds.slice() };
      e.primaryCategoryId = MOVES[e.id][0];
      e.categoryIds = MOVES[e.id].slice();
    }
    if (EXTRA_ALIASES[e.id]) e.aliases = e.aliases.concat(EXTRA_ALIASES[e.id].filter(a => !e.aliases.includes(a)));
    if (REP_SEC[e.id] && !e.repSec) e.repSec = REP_SEC[e.id];
    e.source = 'catalog';
    if (NEW_IDS.includes(e.id)) e.autoSelect = false;
  });

  // ═══ MULTIMEDIA PROPIA (lotes P1 y P2) ═══
  // Fotografías de KRUX empaquetadas en assets/train/ex/. Solo se registra lo que tiene archivo y fue aprobado;
  // la biblioteca no deduce rutas. Convención de nombres: <id>.webp (principal), <id>.<fase>.webp, <id>.thumb.webp (miniatura).
  // id → { from?: ficha cuya foto comparte, vertical?: true, fotos: [[fase, texto, focusY?]] }  (la primera es la principal; focusY = % de altura
  // donde está lo importante, para recortes anchos; vertical = la persona cabe en el recorte vertical de la sesión guiada,
  // que entonces muestra la foto a pantalla casi completa)
  const MEDIA_ATTRIBUTION = 'Imagen KRUX generada con IA';
  const MEDIA = {
    'movilidad-caderas': { fotos: [['principal', 'Cuadrupedia con una rodilla abierta hacia fuera', 45]] },
    'movilidad-tobillos': { fotos: [['principal', 'Rodilla hacia la pared con el talón en el suelo', 45]] },
    'hollow-body': { fotos: [['principal', 'Zona lumbar pegada al suelo, hombros y piernas elevados', 62]] },
    'sentadilla-bulgara': { fotos: [['principal', 'Fase baja con el pie trasero sobre el banco', 50]] },
    'acondicionamiento-cardio': { vertical: true, fotos: [['principal', 'Carrera suave y relajada', 45]] },
    'bloqueo-isometrico': { vertical: true, fotos: [['principal', 'Bloqueo a 90°', 32], ['medio', 'Bloqueo a 120°'], ['final', 'Bloqueo total: barbilla sobre la barra']] },
    'calentamiento-progresivo': { fotos: [['principal', 'Círculos de brazos', 30]] },
    'cambios-centro-gravedad': { vertical: true, fotos: [['principal', 'Después: cadera sobre el pie de apoyo', 40], ['inicio', 'Antes: cadera alejada de la pared']] },
    'cambios-apoyo': { vertical: true, fotos: [['principal', 'Final: el segundo pie ocupa la presa', 40], ['medio', 'Mitad del cambio: los dos pies en la presa']] },
    'movimientos-contacto': { vertical: true, fotos: [['principal', 'La mano toca la presa con suavidad', 40]] },
    'circuito-4x4': { vertical: true, fotos: [['principal', 'Escalada fluida y controlada en bloque', 45]] },
    'intervalos-pared': { vertical: true, from: 'circuito-4x4', fotos: [['principal', 'Escalada fluida y controlada en bloque', 45]] },
    'movilidad-toracica': { fotos: [['principal', 'Rotación con el codo hacia el techo', 50]] },
    'estiramiento-muneca': { fotos: [['principal', 'Dedos tirados hacia abajo con la otra mano', 50]] },
    'plancha': { fotos: [['principal', 'Plancha sobre antebrazos, cuerpo recto', 65]] },
    'l-sit': { fotos: [['principal', 'L-sit sobre paralelas bajas', 45]] },
    'flexiones': { fotos: [['principal', 'Posición baja con el cuerpo recto', 70]] },
    'control-hombro': { vertical: true, fotos: [['principal', 'Letra Y · brazos arriba', 28], ['medio', 'Letra T · brazos en cruz'], ['final', 'Letra W · codos doblados']] },
    'suspension-lastrada': { vertical: true, fotos: [['principal', 'Colgado de la multipresa con lastre en el cinturón', 30]] },
    'max-hang': { vertical: true, from: 'suspension-lastrada', fotos: [['principal', 'Colgado de la multipresa (en la foto, con lastre)', 30]] },
    'precision-pies': { vertical: true, fotos: [['principal', 'Pie de gato colocado con precisión', 40]] },
    'escalada-silenciosa': { vertical: true, from: 'precision-pies', fotos: [['principal', 'Pie de gato colocado con precisión', 40]] },
    'practica-reposos': { vertical: true, fotos: [['principal', 'Brazo estirado y mano sacudida', 40]] },
    'tension-corporal-pared': { fotos: [['principal', 'Cuerpo en línea con los pies pegados a la pared', 50]] },
    'dominada-estricta': { vertical: true, fotos: [['principal', 'Barbilla sobre la barra', 25], ['inicio', 'Colgado con los hombros activos']] },
    'equilibrio-pared': { vertical: true, fotos: [['principal', 'Poco peso en las manos', 40]] },
    // ── Lote P2 (29 fichas y 2 que comparten foto) ──
    'dominada-asistida': { vertical: true, fotos: [['principal', 'Barbilla sobre la barra con la goma bajo la rodilla', 35], ['detalle', 'Dónde va la goma: el lazo bajo la rodilla']] },
    'elevacion-piernas': { vertical: true, fotos: [['principal', 'Piernas estiradas elevadas a unos 90°, sin balanceo', 45]] },
    'trabajo-escapular': { vertical: true, fotos: [['principal', 'Escápulas bajas y juntas, brazos estirados', 35], ['inicio', 'Colgado pasivo: hombros subidos hacia las orejas']] },
    'sentadilla-una-pierna-goma': { vertical: true, fotos: [['principal', 'Fase baja a una pierna agarrado a la goma', 55]] },
    'zancadas': { vertical: true, fotos: [['principal', 'Fase baja de la zancada, tronco erguido', 55]] },
    'sentadilla': { vertical: true, fotos: [['principal', 'Fase baja con la cadera atrás y el pecho alto', 55]] },
    'rotacion-externa-goma': { vertical: true, fotos: [['principal', 'Antebrazo abierto hacia fuera con el codo pegado al cuerpo', 40], ['inicio', 'Antebrazo al frente, codo pegado al cuerpo']] },
    'jalon-polea': { vertical: true, fotos: [['principal', 'Barra a la altura de la clavícula con los codos abajo', 45], ['inicio', 'Brazos estirados hacia la barra']] },
    'press-banca': { fotos: [['principal', 'Brazos estirados con las mancuernas sobre el pecho', 40]] },
    'vuelta-calma': { vertical: true, fotos: [['principal', 'Estiramiento suave del hombro con respiración tranquila', 50]] },
    'suspension-regleta': { vertical: true, fotos: [['principal', 'Colgado del canto con brazos estirados y hombros activos', 35], ['detalle', 'Dedos sobre el canto, pulgar sin cruzarse por encima']] },
    'agarres-especificos': { fotos: [['principal', 'Regleta abierta: dedos relajados sobre el canto', 25], ['detalle', 'Pinza: el pulgar frente a los dedos sobre un bloque ancho'], ['detalle-2', 'Bolsillo: dos dedos dentro del hueco'], ['detalle-3', 'Regleta cerrada: dedos muy flexionados']] },
    'dino': { vertical: true, fotos: [['principal', 'En el aire, brazo estirado hacia la presa final', 40], ['inicio', 'Carga: manos en las presas de salida y piernas flexionadas'], ['final', 'Recepción: agarrado a la presa de destino']] },
    'arc': { fotos: [['principal', 'Escalada fácil y continua, relajada', 50]] },
    'travesias-continuas': { from: 'arc', fotos: [['principal', 'Escalada fácil y continua, relajada', 50]] },
    'suspension-pasiva': { vertical: true, fotos: [['principal', 'Colgada con los brazos estirados y los hombros activos', 35]] },
    'suspension-asistida': { vertical: true, fotos: [['principal', 'Colgada con la goma descargando parte del peso', 45], ['detalle', 'Dónde va la goma: el pie dentro del lazo']] },
    'dominada-lastrada': { vertical: true, fotos: [['principal', 'Barbilla sobre la barra con el lastre colgando del cinturón', 30]] },
    'dominada-explosiva': { vertical: true, fotos: [['principal', 'Momento de máxima altura: pecho hacia la barra', 30]] },
    'toes-to-bar': { vertical: true, fotos: [['principal', 'Pies tocando la barra con las piernas casi rectas', 40]] },
    'remo-invertido': { fotos: [['principal', 'Pecho junto a la barra con el cuerpo recto', 50], ['inicio', 'Brazos estirados, colgada bajo la barra']] },
    'pullover-isometrico': { vertical: true, fotos: [['principal', 'Brazos casi estirados tirando de la goma hacia las caderas', 50]] },
    'face-pull': { fotos: [['principal', 'Manos junto a las orejas con los codos altos', 30]] },
    'extensores-muneca': { fotos: [['principal', 'Antebrazo apoyado con la muñeca fuera del borde y la mano subida', 55]] },
    'pistol-asistida': { vertical: true, fotos: [['principal', 'Fase baja a una pierna agarrada a un apoyo', 55]] },
    'elevaciones-gemelos': { vertical: true, fotos: [['principal', 'Talones fuera del escalón, subiendo sobre las puntas', 65]] },
    'peso-muerto': { vertical: true, fotos: [['principal', 'Inicio con la barra en el suelo y la espalda neutra', 55], ['final', 'De pie con la cadera y las rodillas extendidas']] },
    'block-pull': { vertical: true, fotos: [['principal', 'De pie, agarrando el bloque con el brazo estirado', 50], ['detalle', 'Agarre del bloque con los dedos sobre el canto']] },
    'campus-board': { vertical: true, fotos: [['principal', 'Una mano sube al siguiente peldaño con los pies libres', 40], ['inicio', 'Colgada del peldaño bajo con las dos manos'], ['final', 'Las dos manos en un peldaño alto']] },
    'trabajo-proyecto': { vertical: true, fotos: [['principal', 'Al pie del bloque, observando la secuencia con concentración', 45]] },
    'repeticion-secciones': { vertical: true, from: 'trabajo-proyecto', fotos: [['principal', 'Al pie del bloque, observando la secuencia con concentración', 45]] },
    'repeaters': { vertical: true, from: 'suspension-regleta', fotos: [['principal', 'Colgado del canto con brazos estirados y hombros activos', 35]] }
  };
  const PHASE_ORDER = { principal: 1, inicio: 2, medio: 3, final: 4, detalle: 5, 'detalle-2': 6, 'detalle-3': 7 };
  EXERCISES.forEach(e => {
    const m = MEDIA[e.id];
    if (!m) return;
    const base = m.from || e.id;
    e.media = {
      primaryMediaId: `${e.id}-principal`,
      items: m.fotos.map(([phase, caption, focusY]) => {
        const it = {
          id: `${e.id}-${phase}`, type: 'image', phase, order: PHASE_ORDER[phase], caption,
          assetPath: `assets/train/ex/${base}${phase === 'principal' ? '' : '.' + phase}.webp`,
          attribution: MEDIA_ATTRIBUTION, reviewStatus: 'verified'
        };
        if (focusY != null) it.focusY = focusY;
        if (phase === 'principal') it.thumbPath = `assets/train/ex/${base}.thumb.webp`;
        if (phase === 'principal' && m.vertical) it.portraitCrop = true;
        return it;
      })
    };
  });

  const DATA = { schemaVersion: 1, categories: CATEGORIES, equipment: EQUIPMENT, exercises: EXERCISES };
  if (typeof module === 'object' && module.exports) module.exports = DATA;
  else root.KRUX_CATALOG_DATA = DATA;
}(typeof self !== 'undefined' ? self : this));
