// ================== ENTRENA — MÉTODOS DE SUSPENSIONES (DATOS) ==================
// Módulo puro (sin DOM ni Firebase). Pasa a datos la base de conocimiento de entrenamiento (skill krux-entrenamiento, fichas.md):
// cada método lleva sus rangos de parámetros, configuraciones de inicio, reglas de progresión, requisitos, evidencia y las fichas de
// las que sale (códigos como «N12» o «Q3»). Nada de números sueltos: el recomendador y las pantallas leerán de aquí.
//
// Criterio de fiabilidad (bloque Q, contraste con estudios):
//   - Los rangos que solo vienen de una fuente se marcan evidence 'practica' y son parámetros ajustables, nunca norma.
//   - Lo confirmado por ensayos (lastre como modalidad por defecto para fuerza, 7:3 en intermitentes, ciclos de 8 semanas,
//     2 sesiones por semana, intensidad alta para fuerza y media para resistencia) va como valor por defecto.
//   - Seguridad: ya no hay filtros de edad, experiencia ni lesiones (decisión del usuario, 2026-12-04); decide el test y el dolor se
//     marca en la sesión, donde la app recomienda parar y consultar a un profesional.
//
//   KruxMethods.METHODS                      lista de métodos
//   KruxMethods.get(id)                      método por id o null
//   KruxMethods.eligibility(method, ctx)     { ok, blockers[] }  ctx = { level, hasSensor, done }
//   KruxMethods.clampParams(id, variant, p)  ajusta p a los rangos de la variante (no inventa valores que falten)
//   KruxMethods.TESTS                        tests de nivel con su protocolo
// Aún no se carga en index.html: es la capa de datos para el siguiente paso (recomendador y pantallas de Entrena).
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.KruxMethods = factory();
}(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const VERSION = 1;

  // Niveles de evidencia (SKILL.md, regla 2). Solo 'solida' y 'moderada' pueden presentarse como pauta;
  // 'practica' y 'floja' siempre como orientación.
  const EVIDENCE = {
    solida: { label: 'Evidencia sólida', normative: true },
    moderada: { label: 'Evidencia moderada', normative: true },
    practica: { label: 'Práctica de entrenadores', normative: false },
    floja: { label: 'Evidencia floja', normative: false }
  };

  // ── Seguridad común (K, Q10, A) ─────────────────────────────────────
  const MIN_AGE = 18;                          // Q10: dedos sin terminar de crecer hasta ~17; guía BMC/UIAA para menores de 18.
  const EXPERIENCE_ORDER = ['lt1', '1-2', '2-4', 'gt4'];   // ids de train-profile.js
  const MIN_EXPERIENCE = '2-4';                // C1 (referencia; ya no bloquea desde 2026-12-04)
  const LEVEL_ORDER = ['inicial', 'medio', 'alto', 'muy-alto'];

  // ── Métodos ─────────────────────────────────────────────────────────
  // params: [mín, máx] por parámetro. Unidades: s (segundos), mm, kg relativos no se fijan (dependen del test).
  //   sets series · reps repeticiones por serie · hangS tiempo colgado · restRepS pausa entre repeticiones · restSetS pausa entre
  //   series · edgeMm canto · marginS margen al fallo · weeks duración del ciclo · perWeek sesiones por semana
  const METHODS = [
    {
      id: 'max',
      name: 'Suspensiones máximas',
      short: 'Máximas',
      goal: 'fuerza',
      summary: 'Pocas series muy intensas con pausa completa para ganar fuerza máxima de dedos.',
      adaptation: 'neural',            // N5, N8
      failure: 'margen',               // K35: no hace falta llegar al fallo
      defaultVariant: 'maxl',          // Q2: lastre mejoró más que bajar canto (Mundry 2021; López-Rivera 2012)
      minLevel: 'inicial',
      variants: {
        maxl: {
          name: 'Con lastre (canto fijo)',
          params: { sets: [2, 8], reps: [1, 1], hangS: [3, 12], restSetS: [180, 300], edgeMm: [10, 20], marginS: [1, 5], weeks: [4, 8], perWeek: [2, 3] },
          evidence: 'moderada', fichas: ['N4', 'N12', 'Q1', 'Q2', 'Q4']
        },
        minreg: {
          name: 'Sin lastre (mínimo canto)',
          params: { sets: [2, 8], reps: [1, 1], hangS: [3, 12], restSetS: [180, 300], edgeMm: [6, 20], marginS: [1, 5], weeks: [4, 8], perWeek: [2, 3] },
          evidence: 'practica', fichas: ['N2', 'N3', 'Q2']
        }
      },
      start: {
        inicial: { variant: 'maxl', sets: 2, hangS: 10, restSetS: 180, edgeMm: 20, marginS: 3, fichas: ['N13', 'F4'] },
        alto: { variant: 'maxl', sets: 3, hangS: 10, restSetS: 180, edgeMm: 18, marginS: 3, maxSetsOneGrip: 8, maxSetsTwoGrips: 10, fichas: ['N14'] }
      },
      progression: [
        { id: 'mas-series', text: 'Sube una serie cada 1–2 semanas hasta el tope de tu nivel.', fichas: ['F4', 'N14'] },
        { id: 'menos-tiempo-mas-carga', text: 'Cada 4–5 semanas, baja el tiempo y sube el lastre.', fichas: ['O14', 'H11'] }
      ],
      overload: { first: 'bajar-volumen', fichas: ['N14', 'J8'] },
      warmup: 'escalera', // N16–N17: tantear la carga en las últimas series del calentamiento
      evidence: 'moderada',
      sources: ['Mundry 2021 (PMC8241953)', 'Hermans 2022 (PMC9092147)', 'Devise 2022 (PMC9039162)', 'López-Rivera y González-Badillo 2012']
    },
    {
      id: 'int',
      name: 'Suspensiones intermitentes',
      short: 'Intermitentes',
      goal: 'resistencia',
      summary: 'Repeticiones cortas con pausas breves para mantener la fuerza durante varios movimientos intensos.',
      adaptation: 'estructural',       // O4, O5
      failure: 'cerca',                // O1, K35: última repetición de la última serie al fallo
      defaultVariant: 'minreg',        // O12: con lastre solo para nivel muy alto
      defaultRatio: [7, 3],            // Q9: proporción más usada y estudiada
      minLevel: 'medio',
      variants: {
        minreg: {
          name: 'Sin lastre (canto ajustado)',
          params: { sets: [3, 8], reps: [4, 6], hangS: [5, 15], restRepS: [2, 30], restSetS: [60, 180], edgeMm: [10, 25], weeks: [6, 8], perWeek: [2, 2] },
          evidence: 'practica', fichas: ['O7', 'O8', 'O9']
        },
        maxl: {
          name: 'Con lastre (canto fijo)',
          minLevel: 'muy-alto',
          params: { sets: [3, 8], reps: [4, 6], hangS: [5, 15], restRepS: [3, 15], restSetS: [60, 240], edgeMm: [10, 20], weeks: [6, 8], perWeek: [2, 2] },
          evidence: 'practica', fichas: ['O12', 'O13']
        }
      },
      start: {
        inicial: { variant: 'minreg', sets: 3, reps: 4, hangS: 7, restRepS: 3, restSetS: 120, fichas: ['F15', 'O10', 'Q9'] },
        alto: { variant: 'minreg', sets: 3, reps: 4, hangS: 10, restRepS: 5, restSetS: 60, maxSetsOneGrip: 8, maxSetsTwoGrips: 10, fichas: ['O11'] }
      },
      progression: [
        { id: 'mas-series', text: 'De 3 a 5 series a lo largo del ciclo.', fichas: ['F15', 'O10'] },
        { id: 'menos-pausa-rep', text: 'Baja la pausa entre repeticiones a mitad de ciclo.', fichas: ['F15', 'O14'] },
        { id: 'menos-pausa-serie', text: 'Solo en nivel alto: baja la pausa entre series.', minLevel: 'alto', fichas: ['O15', 'F16'] }
      ],
      overload: { first: 'subir-pausa', fichas: ['O15'] },
      warmup: 'misma-proporcion-suave', // W10
      afterBlock: 'max',                // I3, Q3: mejor tras un bloque de fuerza
      evidence: 'moderada',
      sources: ['López-Rivera y González-Badillo (tres programas de 8 semanas)', 'Medernach 2015 (PubMed 26203738)']
    },
    {
      id: 'sub',
      name: 'Suspensiones submáximas',
      short: 'Submáximas',
      goal: 'resistencia',
      summary: 'Suspensiones largas a intensidad media con pausa incompleta para alargar el tiempo de agarre.',
      adaptation: 'estructural',
      failure: 'cerca',                // M8, K35
      defaultVariant: 'maxl',
      intensityPct: [60, 80],          // M2, Q4: por debajo del 80 % y la resistencia mejora al 60–80 %
      minLevel: 'alto',                // M9, F19: requiere nivel alto de fuerza de dedos
      variants: {
        maxl: {
          name: 'Con lastre (canto fijo)',
          params: { sets: [3, 8], reps: [1, 1], hangS: [20, 50], restSetS: [30, 120], edgeMm: [10, 20], weeks: [6, 8], perWeek: [2, 2] },
          evidence: 'practica', fichas: ['M7', 'M8']
        },
        minreg: {
          name: 'Sin lastre (canto ajustado)',
          params: { sets: [3, 8], reps: [1, 1], hangS: [20, 50], restSetS: [30, 120], edgeMm: [10, 25], weeks: [6, 8], perWeek: [2, 2] },
          evidence: 'practica', fichas: ['M5', 'M6']
        }
      },
      start: {
        inicial: { variant: 'maxl', sets: 3, hangS: 20, restSetS: 120, edgeMm: 20, fichas: ['M9'] },
        alto: { variant: 'maxl', sets: 3, hangS: 30, restSetS: 90, edgeMm: 20, maxSetsOneGrip: 8, maxSetsTwoGrips: 10, fichas: ['M10'] }
      },
      progression: [
        { id: 'recuperacion', goal: 'recuperacion', text: 'Mismo tiempo, canto y lastre; baja la pausa.', fichas: ['M11'] },
        { id: 'presa-concreta', goal: 'presa', text: 'Misma pausa y lastre; sube el tiempo en esa presa.', fichas: ['M11'] },
        { id: 'hipertrofia', goal: 'hipertrofia', text: 'Pausa de 90 s o más, hasta 6–8 series de 30 s o más.', fichas: ['M11'] }
      ],
      overload: { first: 'subir-pausa', fichas: ['M12'] },
      warmup: 'rampa',
      evidence: 'moderada',
      sources: ['Devise 2022 (PMC9039162)']
    },
    {
      id: 'low',
      name: 'Suspensiones suaves de baja intensidad',
      short: 'Suaves',
      goal: 'fuerza',
      summary: 'Suspensiones largas y suaves, frecuentes, para sumar carga en los dedos sin cansarlos.',
      adaptation: 'mixta',
      failure: 'lejos',
      defaultVariant: 'pies',
      minLevel: 'inicial',
      variants: {
        pies: {
          name: 'Con apoyo de pies o polea (descarga)',
          params: { sets: [1, 1], reps: [1, 1], hangS: [300, 600], edgeMm: [15, 25], weeks: [4, 12], perWeek: [3, 7] },
          evidence: 'floja', fichas: ['Q5']
        }
      },
      start: {
        inicial: { variant: 'pies', hangS: 300, edgeMm: 20, fichas: ['Q5'] }
      },
      progression: [
        { id: 'mas-tiempo', text: 'Alarga el tiempo antes de subir la carga; debe seguir siendo cómodo.', fichas: ['Q5'] }
      ],
      overload: { first: 'parar', fichas: ['K', 'J8'] },
      warmup: 'ninguno-extra',
      useFor: ['no-tolera-carga', 'master', 'vuelta-tras-descanso'],   // L7, K Máster; nunca para rehabilitar una lesión (KRUX no trata)
      evidence: 'floja',
      sources: ['Gilmore 2024 (PMC11576708), retrospectivo y con conflicto de interés declarado']
    },
    {
      id: 'exp',
      name: 'Suspensiones explosivas',
      short: 'Explosivas',
      goal: 'potencia',
      summary: 'Contracciones cortas y rápidas para generar fuerza nada más agarrar la presa.',
      adaptation: 'neural',
      failure: 'margen',               // K37: la mitad de las repeticiones posibles
      defaultVariant: 'iso-rapida',
      minLevel: 'alto',                // P2, P11
      requiresMethods: ['max'],        // I4: primero un bloque con cargas altas
      variants: {
        'iso-rapida': {
          name: 'Contracción isométrica rápida',
          params: { sets: [2, 5], reps: [2, 3], hangS: [1, 3], restSetS: [180, 300], edgeMm: [15, 25], marginS: [1, 3], weeks: [3, 6], perWeek: [1, 2] },
          evidence: 'practica', fichas: ['P10', 'I11', 'K37']
        }
      },
      start: {
        alto: { variant: 'iso-rapida', sets: 3, reps: 2, hangS: 2, restSetS: 180, edgeMm: 20, fichas: ['P10', 'K22'] }
      },
      progression: [],
      overload: { first: 'parar', fichas: ['P11'] },
      warmup: 'escalera',
      noCampus: true,                  // P11, Q10: sin campus por defecto
      evidence: 'moderada',
      sources: ['Levernier y Laffaye 2019 (PubMed 28945641)', 'Fanchini 2013']
    }
  ];

  // ── Tests de nivel (E, L, Q7, Q8) ───────────────────────────────────
  const TESTS = [
    {
      id: 'max-lastre-15',
      name: 'Lastre máximo 5 s en 15 mm',
      measures: 'fuerza',
      protocol: { edgeMm: 15, hangS: 5, attemptsMax: 5, restS: 300, grip: 'semiarqueo', elbows: 'extendidos' },
      endIf: 'cambia la postura o se sale de la regleta',
      result: 'lastre (kg) y porcentaje del peso corporal',
      evidence: 'moderada', fichas: ['L', 'Q7']
    },
    {
      id: 'tiempo-max',
      name: 'Tiempo máximo colgado',
      measures: 'resistencia',
      protocol: { edgeMm: 15, grip: 'semiarqueo', load: 'peso corporal' },
      result: 'segundos hasta el fallo',
      evidence: 'practica', fichas: ['L', 'Q8']
    },
    {
      id: 'fuerza-critica',
      name: 'Fuerza crítica (4 min, 7:3)',
      measures: 'resistencia',
      requiresSensor: true,
      protocol: { edgeMm: 20, ratio: [7, 3], durationS: 240, effort: 'máximo en cada repetición' },
      result: 'fuerza sostenible (kg) a partir de la media de las últimas repeticiones',
      evidence: 'moderada', fichas: ['Q8']
    },
    {
      id: 'dominadas-max',
      name: 'Dominadas máximas seguidas',
      measures: 'traccion',
      protocol: { grip: 'prono, a la anchura de hombros', range: 'brazos estirados → barbilla sobre la barra', pauseMaxS: 2 },
      result: 'repeticiones completas',
      evidence: 'moderada', fichas: ['E3', 'R13']
    },
    {
      id: 'pie-alto',
      name: 'Pie alto en pared',
      measures: 'flexibilidad',
      protocol: { stance: 'de cara a la pared, pie de apoyo a un palmo', attempts: 2, side: 'la pierna que peor sube' },
      result: 'altura del pie (cm) y porcentaje de la estatura',
      evidence: 'moderada', fichas: ['R9', 'R14']
    },
    {
      id: 'psicologico',
      name: 'Test psicológico (preguntas propias)',
      measures: 'mental',
      protocol: { questions: 8, scale: [1, 5], areas: ['miedo', 'confianza', 'nervios', 'concentracion'] },
      result: 'estado por área (trabajar, medio, fuerte); sin puntuación global ni diagnóstico',
      evidence: 'moderada', fichas: ['R10', 'R15']
    }
  ];

  // ── Utilidades ──────────────────────────────────────────────────────
  const byId = new Map(METHODS.map(m => [m.id, m]));
  const get = id => byId.get(id) || null;
  const rank = (order, v) => order.indexOf(v);

  // ctx: { level?, hasSensor?, done?[] (métodos ya trabajados) }
  // Desde 2026-12-04 (decisión del usuario, R12) decide el nivel que sale de los tests: ni la edad, ni los años escalando ni las
  // limitaciones declaradas bloquean un método. El dolor se marca en la sesión.
  function eligibility(method, ctx) {
    const m = typeof method === 'string' ? get(method) : method;
    if (!m) return { ok: false, blockers: ['metodo-desconocido'] };
    const c = ctx || {};
    const blockers = [];
    const level = c.level || 'inicial';
    if (rank(LEVEL_ORDER, level) < rank(LEVEL_ORDER, m.minLevel)) blockers.push('nivel');
    if (m.requiresMethods && !m.requiresMethods.every(id => (c.done || []).includes(id))) blockers.push('falta-bloque-previo');
    return { ok: blockers.length === 0, blockers };
  }

  // Variantes que admite el nivel (p. ej. intermitentes con lastre solo en 'muy-alto').
  function variantsFor(method, level) {
    const m = typeof method === 'string' ? get(method) : method;
    if (!m) return [];
    const lv = rank(LEVEL_ORDER, level || 'inicial');
    return Object.keys(m.variants).filter(k => rank(LEVEL_ORDER, m.variants[k].minLevel || m.minLevel) <= lv);
  }

  function clampParams(id, variant, p) {
    const m = get(id);
    const v = m && m.variants[variant];
    if (!v) return null;
    const out = {};
    Object.keys(p || {}).forEach(k => {
      const val = p[k];
      const r = v.params[k];
      out[k] = (r && typeof val === 'number') ? Math.min(r[1], Math.max(r[0], val)) : val;
    });
    return out;
  }

  return { VERSION, EVIDENCE, MIN_AGE, MIN_EXPERIENCE, EXPERIENCE_ORDER, LEVEL_ORDER, METHODS, TESTS, get, eligibility, variantsFor, clampParams };
}));
