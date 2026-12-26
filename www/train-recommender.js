// ================== ENTRENA — RECOMENDADOR DE ENTRENAMIENTO («PARA TI») ==================
// Módulo puro (sin DOM ni Firebase). Propone sesiones concretas con los ejercicios del catálogo (train-exercises.js) y, si la evaluación
// mental lo justifica, una práctica de la biblioteca mental. Es determinista y por reglas: no usa IA ni inventa datos.
//
//   recommend({ catalog, X, profile, mental, limits, history, today, mentalItems }) → { items, context }
//     catalog      createCatalog(...) de train-exercises.js        X  el módulo KruxExercises
//     profile      perfil normalizado (train-profile.js)           mental  evaluación mental ({answers})
//     limits       limitaciones (solo en el dispositivo) o null    history  registros de sesiones (kruxTrainLog)
//     mentalItems  [{ id, title, minutes, categoryId }]            today  'YYYY-MM-DD'
//     practices    [{ key, label, env, scale, usual?, max? }]  modalidades que practica (train-profile.js · practices + gradesFor).
//                  Cada sesión se piensa para UNA modalidad y entorno y usa el grado de esa modalidad y entorno; los grados de roca y de
//                  rocódromo no se convierten ni se mezclan.
//
// Criterios, por orden de prioridad:
//  1. SEGURIDAD. Las limitaciones son filtros obligatorios: se excluye todo ejercicio que cargue la zona indicada (LOAD_RULES) o cuya
//     carga no se pueda determinar. «Otra» limitación no se puede comprobar: ninguna recomendación se presenta como segura.
//  2. COMPATIBILIDAD. Nivel (experiencia y, si se conoce, grado habitual de la modalidad y entorno de la sesión: se usa el menor),
//     material disponible y tiempo por sesión. Los días «para escalar» son disponibilidad de escalada, no frecuencia de entrenamiento:
//     el entrenamiento complementario se calcula aparte (TRAIN_PER_WEEK).
//  3. RECUPERACIÓN. Tras una sesión intensa reciente (RPE ≥ 8, ejercicios de exigencia alta) o con la frecuencia semanal ya cumplida,
//     la propuesta es una sesión suave. Nunca dos sesiones intensas seguidas.
//  4. UTILIDAD. El enfoque sale del objetivo principal (y del secundario) y de lo menos trabajado en las últimas dos semanas.
// Nunca se sube la carga: la prescripción es la base del catálogo (o menor), y la persona decide si progresa.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.KruxRecommender = factory();
}(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  // ── Tablas ──────────────────────────────────────────────────────────
  const LEVEL_OF_EXPERIENCE = { lt1: 1, '1-2': 1, '2-4': 2, gt4: 3 };      // conservador: hasta 2 años se parte de principiante
  // Enfoques por objetivo del perfil (claves de FOCUS de train-exercises.js, en orden de preferencia)
  const PREFERENCE = {
    grado: ['tecnica', 'resistencia', 'traccion', 'dedos'],
    fuerza: ['dedos', 'traccion', 'general'],
    resistencia: ['resistencia', 'tecnica', 'piernas'],
    tecnica: ['tecnica', 'piernas', 'resistencia'],
    competicion: ['potencia', 'resistencia', 'tecnica', 'dedos'],
    forma: ['general', 'resistencia', 'tecnica']
  };
  // Disponibilidad para escalar (días/semana) → sesiones de entrenamiento complementario por semana: como mucho la mitad de los días, entre 1 y 3
  const trainPerWeek = climbDays => Math.min(3, Math.max(1, Math.round((climbDays || 3) / 2)));
  // Nivel por grado habitual: deportiva < 6a / < 7a; bloque < 6A / < 7A (escalas independientes). «No lo sé» no cuenta.
  function gradeLevel(scale, g) {
    const m = /^(\d)([abcABC]?)/.exec(g || '');
    if (!m) return null;
    const n = +m[1];
    return n < 6 ? 1 : n < 7 ? 2 : 3;
  }
  const SECONDARY_FOCUS = { grado: 'tecnica', fuerza: 'traccion', resistencia: 'resistencia', tecnica: 'tecnica', competicion: 'potencia', forma: 'general' };
  const GOAL_TEXT = { grado: 'mejorar tu grado', fuerza: 'ganar fuerza', resistencia: 'mejorar tu resistencia', tecnica: 'mejorar tu técnica', competicion: 'prepararte para competir', forma: 'mantenerte en forma' };
  const OBJECTIVE = {
    tecnica: 'Técnica', resistencia: 'Resistencia y continuidad', dedos: 'Fuerza de dedos', traccion: 'Fuerza de tracción',
    general: 'Fuerza general', potencia: 'Potencia', piernas: 'Piernas y pies', recuperacion: 'Recuperación', mental: 'Confianza y miedo a caer'
  };
  const HARD_FOCUS = ['dedos', 'traccion', 'potencia', 'general'];            // enfoques que no se proponen en modo suave
  const RECOVERY = { name: 'Sesión suave', slots: [{ cat: 'movilidad', ctx: 'recuperacion', n: 2 }, { cat: 'tecnica', n: 1 }, { cat: 'antagonistas', n: 1 }] };
  const ZONE_NAME = { dedos: 'dedos o poleas', hombros: 'hombros', codos: 'codos', munecas: 'muñecas', espalda: 'espalda', rodillas: 'rodillas' };

  // Qué cargan los ejercicios. Un ejercicio carga una zona si coincide en áreas corporales, patrones de movimiento o material de agarre.
  // La taxonomía del catálogo no tiene «codos» ni «muñecas»: se infiere de lo que las carga (tracción, empuje, agarre, apoyo de manos),
  // siempre del lado conservador.
  const GRIP_EQUIPMENT = ['barra', 'multipresa', 'campus', 'pesas', 'gomas', 'maquinas'];   // todo lo que se agarra con las manos, poleas y máquinas incluidas
  const LOAD_RULES = {
    dedos:    { areas: ['dedos', 'antebrazo'], patterns: [], equipment: GRIP_EQUIPMENT },
    hombros:  { areas: ['hombros'], patterns: ['traccion', 'empuje'], equipment: ['barra', 'multipresa', 'campus'] },
    codos:    { areas: ['antebrazo', 'dedos'], patterns: ['traccion', 'empuje'], equipment: GRIP_EQUIPMENT },
    munecas:  { areas: ['antebrazo', 'dedos'], patterns: ['empuje'], equipment: GRIP_EQUIPMENT, coreIsometric: true },
    espalda:  { areas: ['espalda'], patterns: ['traccion'], equipment: [] },
    rodillas: { areas: ['piernas'], patterns: [], equipment: [] }
  };

  const PAIN_DAYS = 7;                                                         // R16: días que se protege una zona tras marcar dolor
  const arr = v => (Array.isArray(v) ? v : []);
  const parseDay = k => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(k || ''); return m ? Date.UTC(+m[1], +m[2] - 1, +m[3]) : null; };
  const daysBetween = (a, b) => { const x = parseDay(a), y = parseDay(b); return x == null || y == null ? null : Math.round((y - x) / 86400000); };
  const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;

  // ── Limitaciones ────────────────────────────────────────────────────
  function limitZones(limits) { return arr(limits && limits.items).filter(z => LOAD_RULES[z]); }
  const hasOtherLimit = limits => arr(limits && limits.items).includes('otra');

  // true = carga la zona o no se puede descartar
  function loadsZone(zone, ex) {
    const r = LOAD_RULES[zone];
    if (!r) return true;
    const areas = arr(ex.bodyAreas), pats = arr(ex.movementPatterns), req = arr(ex.equipment && ex.equipment.required);
    if (!areas.length && !pats.length) return true;                          // sin datos: no se puede determinar → no es seguro
    if (areas.some(a => r.areas.includes(a)) || pats.some(p => r.patterns.includes(p))) return true;
    if (req.some(e => r.equipment.includes(e))) return true;
    if (r.coreIsometric && areas.includes('core') && pats.includes('isometrico')) return true;
    return false;
  }
  const blockedZones = (ex, zones) => zones.filter(z => loadsZone(z, ex));

  // ── Historial ───────────────────────────────────────────────────────
  function entryRpe(e) {
    if (Number.isFinite(Number(e.rpe)) && Number(e.rpe) > 0) return Number(e.rpe);
    const rp = arr(e.exercises).flatMap(x => arr(x.sets).map(s => Number(s.rpe))).filter(n => n > 0);
    return rp.length ? rp.reduce((a, b) => a + b, 0) / rp.length : null;
  }

  function analyzeHistory(history, catalog, today, X) {
    const real = arr(history).filter(e => e && !e.demo && e.dateKey && daysBetween(e.dateKey, today) != null && daysBetween(e.dateKey, today) >= 0)
      .map(e => {
        const ago = daysBetween(e.dateKey, today);
        const exs = arr(e.exercises).map(x => (x.exerciseId && catalog.byId.get(x.exerciseId)) || catalog.byName.get(X.normalize(String(x.name || '')))).filter(Boolean);
        const rpe = entryRpe(e);
        const heavy = (rpe != null && rpe >= 8) || exsHeavy(exs);
        const pain = arr(e.pain).map(p => p && p.zone).filter(z => LOAD_RULES[z]);
        return { ago, rpe, heavy, exs, pain, name: e.sessionName || '' };
      })
      .sort((a, b) => a.ago - b.ago);
    const last14 = real.filter(e => e.ago <= 13);
    const week = real.filter(e => e.ago <= 6);
    const catCount = {};
    last14.forEach(e => new Set(e.exs.map(x => X.logicPrimaryCategory(x))).forEach(c => { catCount[c] = (catCount[c] || 0) + 1; }));
    const recentIds = new Set(real.filter(e => e.ago <= 3).flatMap(e => e.exs.map(x => x.id)));
    const rated = real.slice(0, 3).filter(e => e.rpe != null);
    // Dolor marcado en la sesión («me duele», R16): la zona se protege PAIN_DAYS días (la vez más reciente de cada zona)
    const painZones = [];
    real.filter(e => e.ago < PAIN_DAYS).forEach(e => e.pain.forEach(z => { if (!painZones.some(p => p.zone === z)) painZones.push({ zone: z, ago: e.ago }); }));
    return {
      painZones,
      count: real.length, last: real[0] || null, week: week.length, catCount, recentIds,
      avgRpe: rated.length >= 3 ? rated.reduce((a, e) => a + e.rpe, 0) / rated.length : null,
      heavyRecently: real.some(e => e.ago <= 1 && e.heavy) || real.filter(e => e.ago <= 2).length >= 2
    };
  }
  const exsHeavy = exs => exs.filter(x => x.physicalDemand >= 3).length >= 2;
  const agoText = n => (n === 0 ? 'hoy' : n === 1 ? 'ayer' : `hace ${n} días`);

  // ── Construcción de una sesión ──────────────────────────────────────
  function buildSession(focus, ctx) {
    const { catalog, X, level, minutes, equipment, modality, hist, zones, cap } = ctx;
    const items = [];
    const picked = new Set();
    const excluded = new Set();
    const eligible = catalog.exercises.filter(ex => {
      if (!X.autoSelectable(ex)) return false;                                  // fichas nuevas: solo se añaden a mano
      if (ex.safety.minLevel > level || ex.technicalLevel > Math.min(3, level + 1) || ex.physicalDemand > cap) return false;
      if (!X.equipmentOk(ex, equipment)) return false;
      if (zones.length && blockedZones(ex, zones).length) { excluded.add(ex.id); return false; }
      return true;
    });
    const score = ex => {
      let s = 0;
      if (modality === 'bloque' || modality === 'deportiva') s += ex.climbingDisciplines.includes(modality) ? 2 : (ex.climbingDisciplines.includes('general') ? 1 : -2);
      else s += ex.climbingDisciplines.includes('bloque') || ex.climbingDisciplines.includes('deportiva') ? 1 : 0;
      s -= Math.abs(ex.technicalLevel - level);
      if (hist.recentIds.has(ex.id)) s -= 3;                                  // no repetir lo hecho hace pocos días
      return s;
    };
    focus.slots.forEach(slot => {
      const pool = eligible.filter(ex => X.inLogicCategory(ex, slot.cat) && !picked.has(ex.id) && (!slot.ctx || ex.trainingContexts.includes(slot.ctx)));
      pool.map(ex => ({ ex, s: score(ex) })).sort((a, b) => b.s - a.s || a.ex.id.localeCompare(b.ex.id)).slice(0, slot.n)
        .forEach(({ ex }) => { picked.add(ex.id); const it = X.planItemFromExercise(ex); it._ex = ex; items.push(it); });
    });
    // Ajuste al tiempo: se quitan accesorios del final
    while (items.length > 1 && X.estimateMinutes(items) > minutes) items.pop();
    return { items, excluded: excluded.size };
  }

  // ── Sesión por bloques (fichas R1–R6 de la base de entrenamiento) ───
  // Calentamiento (general y específico) → bloque físico (los dedos siempre primero, después potencia, tracción, core y
  // antagonistas, a 3 series aprox.) → bloque de escalada en pared → vuelta a la calma. La sesión llena el tiempo que la persona
  // tiene: el bloque de escalada es el que se estira o se encoge. Sin rocódromo, el tiempo de pared pasa al bloque físico.
  const BLOCKS = ['calentamiento', 'fisico', 'escalada', 'calma'];
  const WARM_GENERAL = 'calentamiento-articular', WARM_SPECIFIC = 'calentamiento-especifico', COOL_DOWN = 'vuelta-calma';
  const SPECIFIC_WARM_MIN = 5;      // W1, W9: rampa de dedos antes de cargar
  const PHYS_MAX_MIN = 40;          // R2: media hora o 40 min de bloque físico como mucho
  const PHYS_TECH_MIN = 15;         // R2: en técnica, físico corto y el resto en la pared
  const MIN_WALL_REST_MIN = 30;     // con menos de 30 min para físico + pared no se hace bloque de escalada
  const PHYS_MAX_ITEMS = 5;         // R2: suspensiones + 3-4 ejercicios
  const PHYS_MAX_ITEMS_NO_WALL = 7; // sin pared, todo el tiempo es bloque físico (gimnasio)
  const WALL_MAX_ITEMS = 3;
  const WALL_DRILL_MAX_MIN = 35;    // ningún ejercicio de pared ocupa más de 35 min: con más tiempo entra otro
  const PHYS_EXTRA_SETS = 1;        // al rellenar, cada ejercicio sube como mucho una serie sobre la de su ficha (nunca los de dedos)
  const FILL_SLACK_SEC = 150;       // margen para dar por lleno un bloque
  // Orden de ejecución del bloque físico por enfoque: de lo más exigente para el sistema nervioso a lo más suave (S10, R3)
  const PHYS_SLOTS = {
    dedos:       ['dedos', 'dedos', 'traccion', 'core', 'antagonistas'],
    traccion:    ['dedos', 'traccion', 'traccion', 'core', 'antagonistas'],
    potencia:    ['dedos', 'potencia', 'traccion', 'core', 'antagonistas'],
    resistencia: ['dedos', 'traccion', 'core', 'antagonistas'],
    gimnasio:    ['general', 'general', 'antagonistas', 'antagonistas', 'core'],
    general:     ['dedos', 'general', 'general', 'core', 'antagonistas'],
    piernas:     ['piernas', 'piernas', 'core', 'antagonistas'],
    tecnica:     ['core', 'antagonistas', 'piernas']
  };
  const FOCUS_ABILITY = { gimnasio: 'fuerza-maxima', dedos: 'fuerza-maxima', traccion: 'fuerza-maxima', general: 'fuerza-maxima', potencia: 'potencia', resistencia: 'resistencia', piernas: 'fuerza-maxima', tecnica: 'tecnica' };
  // Ejercicios del bloque de escalada por tipo de sesión, en orden de preferencia (R4, R5)
  const WALL_DRILLS = {
    fuerza:      ['piramide-bloque', 'piramide-vias', 'trabajo-proyecto', 'movimientos-contacto'],
    potencia:    ['piramide-bloque', 'dino', 'movimientos-contacto', 'piramide-vias', 'trabajo-proyecto'],
    resistencia: ['vueltas-encadenadas', 'circuito-4x4', 'intervalos-pared', 'piramide-vias', 'arc', 'travesias-continuas'],
    tecnica:     ['escalada-silenciosa', 'cambios-centro-gravedad', 'equilibrio-pared', 'repeticion-secciones', 'practica-reposos', 'piramide-bloque'],
    piernas:     ['precision-pies', 'cambios-apoyo', 'escalada-silenciosa', 'piramide-bloque']
  };
  const WALL_OF = { dedos: 'fuerza', traccion: 'fuerza', general: 'fuerza', potencia: 'potencia', resistencia: 'resistencia', tecnica: 'tecnica', piernas: 'piernas' };
  // Escalones de la pirámide respecto al grado de la persona: sube de −2 a +1 y baja (R4)
  const PYRAMID_STEPS = [-2, -1, 0, 1, 0, -1, -2, -1];
  const ceil5 = n => Math.ceil(n / 5) * 5;
  const isWallEx = ex => arr(ex.equipment && ex.equipment.required).includes('rocodromo');

  function sessionBudget(minutes, focusKey, hasWall) {
    const warm = minutes < 40 ? 5 : minutes >= 75 ? 15 : 10;
    const cool = minutes >= 110 ? 10 : 5;
    const rest = Math.max(10, minutes - warm - cool);
    if (!hasWall || rest < MIN_WALL_REST_MIN) return { warm, physical: rest, wall: 0, cool };
    const physical = Math.min(focusKey === 'tecnica' ? PHYS_TECH_MIN : PHYS_MAX_MIN, ceil5(rest / 2));
    return { warm, physical, wall: rest - physical, cool };
  }

  // Ajusta las series (y, en los continuos, la duración) para acercarse a targetSec sin salirse de los límites de la ficha
  function fitItem(it, ex, targetSec, catalog, X) {
    const schema = arr(ex.prescriptionSchema);
    const sets = schema.find(p => p.param === 'sets') || {};
    const work = schema.find(p => X.PARAMS[p.param] && X.PARAMS[p.param].key === 'workSec');
    const lo = sets.min || 1, hi = Math.max(lo, sets.max || it.sets);
    const one = X.estimateSeconds([{ ...it, sets: 1 }], catalog) + (it.restSec || 0);
    const want = Math.round((targetSec + (it.restSec || 0)) / Math.max(1, one));
    it.sets = Math.min(hi, Math.max(lo, want));
    // La duración de cada serie solo se toca si las series no bastan (continuos largos o muy cortos)
    if (it.workSec > 0 && work && (want > hi || want < lo)) {
      const per = (targetSec - (it.sets - 1) * (it.restSec || 0)) / it.sets;
      const step = work.step || 60;
      it.workSec = Math.min(work.max || it.workSec, Math.max(work.min || step, Math.floor(per / step) * step));
    }
    return it;
  }

  function gradeShift(scales, scale, grade, d) {
    const L = scales && scales[scale];
    const i = L ? L.indexOf(grade) : -1;
    return i < 0 ? null : L[Math.min(L.length - 1, Math.max(0, i + d))];
  }
  // Nota del ejercicio de pared con los grados concretos de la persona (si se conocen)
  function wallNote(ex, it, practice, scales) {
    const usual = practice && practice.usual && practice.usual !== 'unknown' ? practice.usual : null;
    const g = d => (usual ? gradeShift(scales, practice.scale, usual, d) : null);
    const rel = d => (d === 0 ? 'tu grado' : d < 0 ? `${-d} ${d === -1 ? 'grado' : 'grados'} menos` : `${d} ${d === 1 ? 'grado' : 'grados'} más`);
    const what = ex.id === 'piramide-vias' ? 'vía' : 'bloque';
    if (/^piramide-/.test(ex.id)) {
      const steps = PYRAMID_STEPS.slice(0, it.sets).map(d => g(d) || rel(d));
      return `Escalones: ${steps.join(' → ')}. Si fallas un ${what}, baja un grado y encadena dos de ese grado antes de volver a subir.`;
    }
    if (ex.id === 'vueltas-encadenadas') return `Una vía de ${g(-2) || 'dos grados menos que el tuyo'} o ${g(-1) || 'uno menos'}. Al bajar, vuelve a subirla enseguida; después descansa.`;
    if (ex.id === 'circuito-4x4') return `Cuatro bloques de ${g(-2) || 'dos grados menos que el tuyo'} a ${g(-1) || 'uno menos'}, seguidos, sin descanso entre ellos.`;
    return '';
  }

  function buildBlockSession(focusKey, ctx) {
    const { catalog, X, level, minutes, equipment, modality, hist, zones, cap, practice, scales } = ctx;
    const excluded = new Set();
    const ok = (ex, o) => {
      if (!X.autoSelectable(ex)) return false;
      if (ex.safety.minLevel > level || ex.technicalLevel > Math.min(3, level + 1) || (!o.anyDemand && ex.physicalDemand > cap)) return false;
      if (!X.equipmentOk(ex, equipment)) return false;
      if (zones.length && blockedZones(ex, zones).length) { excluded.add(ex.id); return false; }
      return true;
    };
    const hasWall = arr(equipment).includes('rocodromo') && !ctx.noWall;
    const budget = sessionBudget(minutes, focusKey, hasWall);
    const picked = new Set();
    const make = (ex, block) => { picked.add(ex.id); const it = X.planItemFromExercise(ex); it._ex = ex; it.block = block; return it; };
    const secs = items => X.estimateSeconds(items.map(({ _ex, ...r }) => r), catalog);
    const ab = FOCUS_ABILITY[focusKey];
    const score = ex => {
      let s = ex.abilities.includes(ab) ? 2 : 0;
      if (modality === 'bloque' || modality === 'deportiva') s += ex.climbingDisciplines.includes(modality) ? 2 : (ex.climbingDisciplines.includes('general') ? 1 : -2);
      s -= Math.abs(ex.technicalLevel - level);
      if (hist.recentIds.has(ex.id)) s -= 3;
      return s;
    };
    const best = pool => pool.map(ex => ({ ex, s: score(ex) })).sort((a, b) => b.s - a.s || a.ex.id.localeCompare(b.ex.id)).map(x => x.ex);

    // Bloque físico
    const physical = [];
    const physPool = catalog.exercises.filter(ex => !isWallEx(ex) && !ex.categoryIds.includes('movilidad') && ok(ex, {}));
    const slots = PHYS_SLOTS[focusKey] || PHYS_SLOTS.general;
    const physTarget = budget.physical * 60;
    const maxItems = budget.wall > 0 ? PHYS_MAX_ITEMS : PHYS_MAX_ITEMS_NO_WALL;
    for (let pass = 0; pass < 2 && physical.length < maxItems; pass++) {
      for (const cat of slots) {
        if (pass && cat === 'dedos') continue;            // un solo ejercicio de dedos de más: la segunda vuelta no suma dedos
        if (physical.length >= maxItems || secs(physical) >= physTarget - FILL_SLACK_SEC) break;
        const ex = best(physPool.filter(e => !picked.has(e.id) && X.inLogicCategory(e, cat)))[0];
        if (!ex) continue;
        const it = make(ex, 'fisico');
        if (physical.length && secs(physical.concat(it)) > physTarget + FILL_SLACK_SEC) { picked.delete(ex.id); continue; }
        physical.push(it);
      }
    }
    // Si sobra, cada ejercicio (salvo los de dedos) puede sumar una serie; lo que siga sobrando pasa al bloque de escalada
    const baseSets = new Map(physical.map(it => [it, it.sets]));
    for (let guard = 0; guard < 20 && physical.length && secs(physical) < physTarget - FILL_SLACK_SEC; guard++) {
      const grow = physical.find(it => {
        if (X.inLogicCategory(it._ex, 'dedos')) return false;
        const max = (arr(it._ex.prescriptionSchema).find(p => p.param === 'sets') || {}).max || it.sets;
        return it.sets < Math.min(max, baseSets.get(it) + PHYS_EXTRA_SETS)
          && secs(physical) + X.estimateSeconds([{ ...it, _ex: undefined, sets: 1 }], catalog) + (it.restSec || 0) <= physTarget + FILL_SLACK_SEC;
      });
      if (!grow) break;
      grow.sets += 1;
    }
    while (physical.length > 1 && secs(physical) > physTarget + FILL_SLACK_SEC) { const out = physical.pop(); picked.delete(out.exerciseId); }

    // Bloque de escalada
    const wall = [];
    if (budget.wall > 0) {
      const ids = WALL_DRILLS[WALL_OF[focusKey]] || WALL_DRILLS.fuerza;
      let pool = ids.map(id => catalog.byId.get(id)).filter(ex => ex && !picked.has(ex.id) && ok(ex, {}));
      if (modality === 'bloque' || modality === 'deportiva') pool = pool.filter(ex => ex.climbingDisciplines.includes(modality)).concat(pool.filter(ex => !ex.climbingDisciplines.includes(modality)));
      let left = budget.wall * 60 + Math.max(0, physTarget - secs(physical));
      for (const ex of pool) {
        if (wall.length >= WALL_MAX_ITEMS || left < 5 * 60) break;
        const it = fitItem(make(ex, 'escalada'), ex, Math.min(left, WALL_DRILL_MAX_MIN * 60), catalog, X);
        const note = wallNote(ex, it, practice, scales);
        if (note) it.notes = note.slice(0, X.MAX_PLAN_NOTES);
        wall.push(it);
        left -= secs([it]);
      }
    }

    // Calentamiento y vuelta a la calma
    const warm = [];
    const general = catalog.byId.get(WARM_GENERAL), specific = catalog.byId.get(WARM_SPECIFIC), cool = catalog.byId.get(COOL_DOWN);
    const intense = wall.length || physical.some(it => ['dedos', 'potencia'].some(c => X.inLogicCategory(it._ex, c)));
    const useSpecific = !!(specific && intense && budget.warm >= 10 && ok(specific, {}));
    if (general && ok(general, {})) { const it = make(general, 'calentamiento'); it.sets = 1; it.workSec = (budget.warm - (useSpecific ? SPECIFIC_WARM_MIN : 0)) * 60; warm.push(it); }
    if (useSpecific) { const it = make(specific, 'calentamiento'); it.sets = 1; it.workSec = SPECIFIC_WARM_MIN * 60; warm.push(it); }
    const calm = [];
    if (cool && ok(cool, {})) { const it = make(cool, 'calma'); it.sets = 1; it.workSec = budget.cool * 60; calm.push(it); }

    const work = physical.concat(wall);
    return { items: work.length ? warm.concat(work, calm) : [], excluded: excluded.size, budget };
  }

  // Barrera de edad (INC-01, train-age-gate.js): se elige de un catálogo sin suspensiones ni colgados si no consta que puede.
  function ageSafe(catalog) {
    const g = typeof self !== 'undefined' ? self : globalThis;
    const G = g.KruxAgeGate || (typeof module === 'object' && module.exports && typeof require === 'function' ? require('./train-age-gate.js') : null);
    if (!G) throw new Error('KruxAgeGate no está disponible');
    return G.safeCatalog(catalog);
  }

  // ── Recomendaciones ─────────────────────────────────────────────────
  function recommend(o) {
    const { X } = o;
    const catalog = ageSafe(o.catalog);
    const profile = o.profile || {};
    const limits = o.limits || null;
    const today = o.today;
    const expLevel = LEVEL_OF_EXPERIENCE[profile.experience] || 1;
    const fingerLevel = o.assessment && o.assessment.fingerLevel;
    const level = levelFrom([], fingerLevel, expLevel);
    const minutes = Math.min(180, Math.max(20, profile.minutesPerSession || 45));
    const climbDays = profile.daysPerWeek || 3;
    const planned = trainPerWeek(climbDays);
    const practices = arr(o.practices);
    const hist = analyzeHistory(o.history, catalog, today, X);
    const pain = hist.painZones;
    const zones = [...new Set(limitZones(limits).concat(pain.map(p => p.zone)))];
    const other = hasOtherLimit(limits);
    const equipment = o.equipment || [];
    const modality = profile.modality || null;

    const soft = hist.heavyRecently || hist.week >= planned;
    const softWhy = hist.last && hist.last.heavy && hist.last.ago <= 1
      ? `Tu última sesión (${agoText(hist.last.ago)}) fue intensa${hist.last.rpe != null ? ` (RPE ${Math.round(hist.last.rpe)})` : ''}, así que hoy toca recuperar en lugar de encadenar otra sesión exigente`
      : hist.heavyRecently
        ? 'Has entrenado varios días seguidos, así que hoy toca una sesión suave para recuperar'
        : `Esta semana ya llevas ${plural(hist.week, 'sesión', 'sesiones')} de entrenamiento complementario, suficiente para tus ${plural(climbDays, 'día', 'días')} de escalada, así que hoy te proponemos algo suave`;

    const items = [];
    const ctx = { catalog, X, level, minutes, equipment, modality, hist, zones, cap: soft ? 1 : (level === 1 ? 2 : 3) };
    let excludedTotal = 0;

    // — Sesiones físicas —
    const prefs = (PREFERENCE[profile.goalPrimary] || PREFERENCE.forma).slice();
    const sec = arr(profile.goalsSecondary)[0];
    if (sec && SECONDARY_FOCUS[sec] && !prefs.includes(SECONDARY_FOCUS[sec])) prefs.push(SECONDARY_FOCUS[sec]);
    const order = prefs.map((f, i) => ({ f, i })).sort((a, b) => (hist.catCount[a.f] || 0) - (hist.catCount[b.f] || 0) || a.i - b.i).map(x => x.f);

    const candidates = soft ? [{ key: 'recuperacion', focus: RECOVERY }] : order.map(f => ({ key: f, focus: X.FOCUS[f] })).filter(c => c.focus);
    for (const c of candidates) {
      if (items.length >= 2) break;
      // Cada sesión se piensa para una modalidad y entorno concretos, con el grado habitual de esa modalidad y entorno
      const pr = practices.length ? practices[items.length % practices.length] : null;
      const gl = pr ? gradeLevel(pr.scale, pr.usual) : null;
      const sctx = pr ? { ...ctx, level: levelFrom(gl ? [gl] : [], fingerLevel, expLevel), modality: pr.scale === 'boulder' ? 'bloque' : 'deportiva' } : ctx;
      if (pr) sctx.cap = soft ? 1 : (sctx.level === 1 ? 2 : 3);
      const b = c.key === 'recuperacion' ? buildSession(c.focus, sctx) : buildBlockSession(c.key, { ...sctx, practice: pr, scales: o.scales });
      excludedTotal = Math.max(excludedTotal, b.excluded);
      const onFocus = c.key === 'recuperacion' || b.items.some(it => X.inLogicCategory(it._ex, c.key));   // al menos un ejercicio del enfoque (no solo calentamiento)
      if (b.items.length < 2 || !onFocus) continue;
      items.push(sessionCard(c, b.items, { ...sctx, practice: pr, profile, limits, zones, other, pain, soft, softWhy, hist, planned, primary: items.length === 0, isSecondary: items.length > 0, climbDays }));
    }

    // — Práctica mental (solo si la evaluación lo indica) —
    const m = mentalCard(o.mental, o.mentalItems, hist);
    if (m) items.push(m);

    let note;
    if (!hist.count) note = 'Aún no tienes sesiones registradas: estas propuestas se basan solo en tu perfil. Mejorarán a medida que registres entrenamientos.';
    else if (hist.avgRpe != null && hist.avgRpe <= 5 && !soft) note = `Tus últimas sesiones han sido cómodas (RPE medio ${hist.avgRpe.toFixed(1)}). Subir la carga es decisión tuya: Lumo no lo hace automáticamente.`;
    else note = `Basado en tu perfil y en tus ${plural(hist.count, 'sesión registrada', 'sesiones registradas')}.`;

    let empty = null;
    if (!items.filter(i => i.kind === 'session').length) {
      empty = zones.length && excludedTotal
        ? 'Con el dolor que marcaste, tu material y tu nivel no hay entrenamientos compatibles que podamos proponerte con seguridad estos días. Puedes revisar el material en tu perfil.'
        : 'Con tu material y tu nivel no hay entrenamientos compatibles ahora mismo. Puedes revisar el material en tu perfil.';
    }
    return { items, note, empty, context: { level, minutes, planned, climbDays, soft, sessions: hist.count, weekSessions: hist.week } };
  }

  // ── Plan semanal del asistente ──────────────────────────────────────
  // Misma lógica que recommend (nivel por experiencia y grado, limitaciones, material, modalidad) pero para una semana tipo: tantas
  // sesiones como entrenamientos complementarios le tocan (trainPerWeek), con los enfoques de su objetivo repartidos por la semana y
  // nunca en días seguidos. Devuelve un borrador con la forma de KruxExercises.recommendPlan: lo abre el editor para revisarlo y guardarlo.
  const PLAN_GOAL = { grado: 'general', fuerza: 'fuerza', resistencia: 'resistencia', tecnica: 'tecnica', competicion: 'potencia', forma: 'general' };
  const PLAN_NAME = { grado: 'Mejorar mi grado', fuerza: 'Ganar fuerza', resistencia: 'Resistencia', tecnica: 'Técnica', competicion: 'Competición', forma: 'En forma' };
  const WEEK_DAYS = ['L', 'M', 'X', 'J', 'V', 'S', 'D'];
  const SPREAD = { 1: [2], 2: [1, 4], 3: [0, 2, 4] };                         // índices de día: nunca dos sesiones seguidas

  // ── Semana completa (R7, R8) ────────────────────────────────────────
  // Los días fuertes son los de siempre (separados 48 h, S1). Los días libres entre semana se rellenan con sesiones de apoyo que no
  // suman fatiga de dedos: gimnasio (fuerza general y antagonistas, solo con material de gimnasio), movilidad y flexibilidad. El fin
  // de semana queda para escalar en roca. Un ciclo son 4 semanas con los mismos ejercicios y 1 de descarga (S6, H12).
  const SUPPORT_NAME = { movilidad: 'Movilidad', flexibilidad: 'Flexibilidad', gimnasio: 'Gimnasio y antagonistas' };
  const SUPPORT_MAX_MIN = { movilidad: 30, flexibilidad: 30, gimnasio: 75 };
  const SUPPORT_WHY = {
    movilidad: 'Día de movilidad: recuperas y mantienes el rango sin sumar fatiga',
    flexibilidad: 'Día de flexibilidad: apoyo para pasos altos y talones (no promete subir de grado)',
    gimnasio: 'Día de gimnasio: fuerza general y antagonistas, lejos de los días de dedos'
  };
  const SUPPORT_DRILLS = {
    movilidad: ['movilidad-tobillos', 'movilidad-caderas', 'movilidad-toracica', 'movilidad-hombros', 'estiramiento-muneca'],
    flexibilidad: ['flexibilidad-cadera', 'flexibilidad-isquios', 'flexibilidad-pecho-hombros', 'pie-alto-pared', 'estiramiento-muneca']
  };
  const SUPPORT_SETS = 3, SUPPORT_HOLD_S = 45, SUPPORT_REST_S = 15;     // 3 × 45 s con 15 s de pausa por ejercicio
  const GYM_EQUIPMENT = ['pesas', 'maquinas'];
  const CYCLE_LOAD_WEEKS = 4, CYCLE_WEEKS = CYCLE_LOAD_WEEKS + 1;
  const GYM_WARM_S = 8 * 60;
  const WEEKDAYS = 5;                                                     // L–V; el fin de semana se deja para la roca

  function placeSupport(strongIdx, kinds) {
    const taken = new Set(strongIdx), out = {};
    kinds.forEach(kind => {
      let best = -1, bestScore = -Infinity;
      for (let d = 0; d < WEEKDAYS; d++) {
        if (taken.has(d)) continue;
        const dist = Math.min(7, ...[...taken].map(t => Math.abs(t - d)));
        let score = dist * 10;
        if (kind === 'gimnasio' && strongIdx.includes(d + 1)) score -= 5;   // nada de gimnasio el día antes de un día fuerte
        if (kind === 'movilidad' && strongIdx.includes(d - 1)) score += 3;  // la movilidad va bien el día después
        if (score > bestScore) { bestScore = score; best = d; }
      }
      if (best >= 0) { taken.add(best); out[kind] = best; }
    });
    return out;
  }

  function buildSupportDay(kind, ctx) {
    const { catalog, X, level, minutes, equipment, zones, cap, hist } = ctx;
    if (kind === 'gimnasio') {
      const g = buildBlockSession('gimnasio', { ...ctx, minutes: Math.min(minutes, SUPPORT_MAX_MIN.gimnasio), noWall: true, practice: null });
      g.items.forEach(it => { if (it.block === 'calentamiento') it.workSec = Math.min(it.workSec, GYM_WARM_S); });   // sin dedos ni pared: calentamiento corto
      return g;
    }
    const excluded = new Set();
    const pick = id => { const ex = catalog.byId.get(id); if (!ex) return null; if (zones.length && blockedZones(ex, zones).length) { excluded.add(id); return null; } return X.equipmentOk(ex, equipment) ? ex : null; };
    const make = (ex, block) => { const it = X.planItemFromExercise(ex); it._ex = ex; it.block = block; return it; };
    const items = [];
    const general = pick(WARM_GENERAL), cool = pick(COOL_DOWN);
    if (general) { const it = make(general, 'calentamiento'); it.sets = 1; it.workSec = 5 * 60; items.push(it); }
    SUPPORT_DRILLS[kind].map(pick).filter(Boolean).forEach(ex => {
      const it = make(ex, 'fisico');
      const schema = arr(ex.prescriptionSchema), rng = k => schema.find(p => X.PARAMS[p.param] && X.PARAMS[p.param].key === k) || {};
      it.sets = Math.min(rng('sets').max || SUPPORT_SETS, SUPPORT_SETS);
      it.workSec = Math.min(rng('workSec').max || SUPPORT_HOLD_S, Math.max(rng('workSec').min || 0, ex.id === 'pie-alto-pared' ? 20 : SUPPORT_HOLD_S));
      it.restSec = SUPPORT_REST_S;
      items.push(it);
    });
    if (cool) { const it = make(cool, 'calma'); it.sets = 1; it.workSec = 5 * 60; items.push(it); }
    return { items: items.length > 2 ? items : [], excluded: excluded.size };
  }
  function recommendPlan(o) {
    const { X } = o;
    const catalog = ageSafe(o.catalog);
    const profile = o.profile || {};
    const limits = o.limits || null;
    const zones = limitZones(limits), other = hasOtherLimit(limits);
    const practices = arr(o.practices);
    const expLevel = LEVEL_OF_EXPERIENCE[profile.experience] || 1;
    const as = o.assessment || {};
    const gradeLevels = practices.map(pr => gradeLevel(pr.scale, pr.usual)).filter(Boolean);
    const level = levelFrom(gradeLevels, as.fingerLevel, expLevel);
    const minutes = Math.min(180, Math.max(20, profile.minutesPerSession || 45));
    const climbDays = profile.daysPerWeek || 3;
    const count = trainPerWeek(climbDays);
    const equipment = o.equipment || [];
    const prefs = (PREFERENCE[profile.goalPrimary] || PREFERENCE.forma).slice();
    const sec = arr(profile.goalsSecondary)[0];
    if (sec && SECONDARY_FOCUS[sec] && !prefs.includes(SECONDARY_FOCUS[sec])) prefs.splice(1, 0, SECONDARY_FOCUS[sec]);
    // Tracción baja en el test (R13): la tracción pasa a ser el segundo enfoque de la semana
    const pullFirst = as.pull === 'baja' && prefs.indexOf('traccion') !== 1 && prefs[0] !== 'traccion';
    if (pullFirst) { const at = prefs.indexOf('traccion'); if (at >= 0) prefs.splice(at, 1); prefs.splice(1, 0, 'traccion'); }
    const used = new Set();                                                   // ejercicios ya puestos: se evita repetirlos entre sesiones
    const ctx = { catalog, X, level, minutes, equipment, modality: profile.modality || null, hist: { recentIds: used }, zones, cap: level === 1 ? 2 : 3 };
    const sessions = [];
    let excluded = 0;
    for (let i = 0; sessions.length < count && i < prefs.length * 2; i++) {
      const key = prefs[i % prefs.length], focus = X.FOCUS[key];
      if (!focus || (i < prefs.length && sessions.some(s => s.focus === key))) continue;
      const pr = practices.length ? practices[sessions.length % practices.length] : null;
      const sctx = pr ? { ...ctx, modality: pr.scale === 'boulder' ? 'bloque' : 'deportiva' } : ctx;
      const b = buildBlockSession(key, { ...sctx, practice: pr, scales: o.scales });
      excluded = Math.max(excluded, b.excluded);
      if (b.items.length < 2 || !b.items.some(it => it.block !== 'calentamiento' && it.block !== 'calma' && X.inLogicCategory(it._ex, key))) continue;
      const exercises = b.items.map(({ _ex, ...it }) => {
        if (it.block === 'fisico' || it.block === 'escalada') used.add(_ex.id);
        const eq = arr(_ex.equipment.required).filter(id => id !== 'peso-corporal').map(id => (catalog.eqById.get(id) || { name: id }).name.toLowerCase());
        const cat = catalog.catById.get(X.logicPrimaryCategory(_ex));
        const role = it.block === 'calentamiento' ? 'Calentamiento'
          : it.block === 'calma' ? 'Vuelta a la calma'
          : it.block === 'escalada' ? `Bloque de escalada · ${OBJECTIVE[key].toLowerCase()}`
          : X.inLogicCategory(_ex, key) ? OBJECTIVE[key]
          : `Complemento (${(cat ? cat.planName || cat.name : 'general').toLowerCase()})`;
        return { ...it, why: `${role}${pr ? ` · pensado para ${pr.label.toLowerCase()}` : ''} · ${eq.length ? 'usa ' + eq.join(' y ') : 'sin material'}` };
      });
      sessions.push({ day: '?', name: focus.name, exercises, focus: key });
    }
    const fingerNotes = applyFingerBlock(sessions, o.fingers, { catalog, X, equipment });
    const dayIdx = SPREAD[sessions.length] || [];
    sessions.forEach((s, i) => { s.day = WEEK_DAYS[dayIdx[i]] || '?'; s.kind = 'fuerte'; });

    // Días de apoyo (R7): entre semana, en los días libres
    const hasGym = GYM_EQUIPMENT.some(id => arr(equipment).includes(id));
    const strongCount = sessions.length;
    let supportKinds = (hasGym ? ['gimnasio', 'movilidad', 'flexibilidad'] : ['movilidad', 'flexibilidad']);
    // Flexibilidad baja en el test de pie alto (R14): el día de flexibilidad entra siempre
    if (as.flex === 'baja') supportKinds = ['flexibilidad'].concat(supportKinds.filter(k => k !== 'flexibilidad'));
    // Siempre queda un día entre semana libre para descansar: con 2 días fuertes, 2 de apoyo; con 3, solo 1
    const supportMax = Math.max(1, WEEKDAYS - 1 - strongCount);
    const placed = strongCount ? placeSupport(dayIdx.slice(0, strongCount), supportKinds.slice(0, supportMax)) : {};
    const supportAdded = [];
    supportKinds.forEach(kind => {
      if (placed[kind] == null) return;
      const b = buildSupportDay(kind, ctx);
      excluded = Math.max(excluded, b.excluded);
      if (!b.items.length) return;
      const exercises = b.items.map(({ _ex, ...it }) => {
        const eq = arr(_ex.equipment.required).filter(id => id !== 'peso-corporal').map(id => (catalog.eqById.get(id) || { name: id }).name.toLowerCase());
        const role = it.block === 'calentamiento' ? 'Calentamiento' : it.block === 'calma' ? 'Vuelta a la calma' : SUPPORT_WHY[kind];
        return { ...it, why: `${role} · ${eq.length ? 'usa ' + eq.join(' y ') : 'sin material'}` };
      });
      sessions.push({ day: WEEK_DAYS[placed[kind]], name: SUPPORT_NAME[kind], exercises, focus: kind, kind });
      supportAdded.push(kind);
    });
    sessions.sort((a, b) => WEEK_DAYS.indexOf(a.day) - WEEK_DAYS.indexOf(b.day));
    const fallsAdded = as.fear ? addFallsPractice(sessions, { catalog, X, equipment }) : false;
    const activeDays = WEEK_DAYS.map(d => sessions.some(s => s.day === d));

    // Notas cortas, lo más importante primero (la pantalla enseña dos y pliega el resto)
    const notes = [];
    notes.push(`${plural(strongCount, 'día fuerte', 'días fuertes')} a la semana${supportAdded.length ? ` y ${supportAdded.length === 1 ? 'un día' : plural(supportAdded.length, 'día', 'días')} de apoyo (${supportAdded.map(k => SUPPORT_NAME[k].toLowerCase()).join(', ')})` : ''}, aparte de tus ${plural(climbDays, 'día', 'días')} de escalada.`);
    notes.push(`Ciclos de ${CYCLE_LOAD_WEEKS} semanas y 1 de descarga con la mitad de series. Cada sesión ajusta la carga según la anterior; en la descarga, repite tus tests.`);
    if (pullFirst && sessions.some(s => s.focus === 'traccion')) notes.push('Dominadas bajas: un día fuerte trabaja la tracción.');
    if (as.flex === 'baja' && supportAdded.includes('flexibilidad')) notes.push('Piernas abiertas bajo: el día de flexibilidad va siempre, centrado en la cadera.');
    if (fallsAdded) notes.push('Miedo a caer: un día fuerte incluye caídas progresivas.');
    notes.push(...fingerNotes);
    if (!hasGym) notes.push('Si entrenas en un gimnasio, márcalo en tu material y añadiremos un día de gimnasio.');
    if (level === 1) notes.push('Para tu nivel no hay dedos intensos, campus ni cargas altas.');
    if (zones.length || other) notes.push(safetyNote(limits, zones, other).text);
    if (!sessions.length) {
      notes.push(zones.length && excluded
        ? 'Con tu material y tu nivel no hay ejercicios compatibles que podamos proponerte con seguridad. Revisa el material en tu perfil.'
        : 'Con tu material y tu nivel no hay ejercicios compatibles. Revisa el material en tu perfil.');
    }
    notes.push('Empieza la primera semana por debajo de tu límite y anota el RPE de cada serie: así se ajustan las cargas.');
    const goal = PLAN_GOAL[profile.goalPrimary] || 'general';
    return {
      name: `${PLAN_NAME[profile.goalPrimary] || 'Mi plan'} · ${strongCount} ${strongCount === 1 ? 'día fuerte' : 'días fuertes'}`,
      goal, level, weeks: CYCLE_WEEKS * (o.fingers && o.fingers.mode === 'method' ? 2 : 1), activeDays, sessions, notes, equipment, minutes
    };
  }

  // Nivel para elegir ejercicios (1-3): lo deciden el grado habitual y el test de dedos (R12); la experiencia solo cuenta si no hay
  // ni grado ni test. Ya no recorta: escalar pocos años no baja el nivel que muestran los tests.
  function levelFrom(gradeLevels, fingerLevel, expLevel) {
    const known = arr(gradeLevels).concat(fingerLevel ? [fingerLevel] : []);
    return known.length ? Math.max(...known) : expLevel;
  }

  // Caídas progresivas (R15) al principio del bloque de escalada del primer día fuerte con pared. Para no alargar la sesión, sustituye
  // al último ejercicio de pared si hay más de uno.
  const FALLS_ID = 'caidas-progresivas';
  function addFallsPractice(sessions, ctx) {
    const { catalog, X, equipment } = ctx;
    const ex = catalog.byId.get(FALLS_ID);
    if (!ex || !X.equipmentOk(ex, equipment)) return false;
    const s = sessions.find(x => x.kind === 'fuerte' && x.exercises.some(e => e.block === 'escalada'));
    if (!s) return false;
    const wall = s.exercises.filter(e => e.block === 'escalada');
    if (wall.length > 1) s.exercises.splice(s.exercises.lastIndexOf(wall[wall.length - 1]), 1);
    const at = s.exercises.findIndex(e => e.block === 'escalada');
    s.exercises.splice(at, 0, Object.assign(X.planItemFromExercise(ex), { exerciseId: ex.id, block: 'escalada', why: 'Miedo a caer · según tu test psicológico' }));
    return true;
  }

  // ── Bloque de dedos a partir de los tests de nivel (train-tests.js · fingerBlock) ──
  // fingers.mode 'none'    → sin ejercicios de dedos: se quitan de todas las sesiones (ya no lo produce ningún filtro; se mantiene por compatibilidad).
  // fingers.mode 'method'  → el método que salió de los tests, con su prescripción, en hasta FINGER_SESSIONS sesiones (Q14: 2 por
  //                          semana); el resto de ejercicios de dedos se quita para no sumar carga. Sin multipresa no se añade.
  // otro / ausente         → sin cambios (comportamiento anterior).
  const FINGER_SESSIONS = 2;
  const isFingerEx = (catalog, it) => { const ex = it.exerciseId && catalog.byId.get(it.exerciseId); return !!ex && ex.primaryCategoryId === 'dedos'; };
  function applyFingerBlock(sessions, fingers, ctx) {
    const { catalog, X, equipment } = ctx;
    if (!fingers || (fingers.mode !== 'none' && fingers.mode !== 'method')) return [];
    const strip = s => { s.exercises = s.exercises.filter(it => !isFingerEx(catalog, it)); };
    if (fingers.mode === 'none') {
      sessions.forEach(strip);
      for (let i = sessions.length - 1; i >= 0; i--) if (!sessions[i].exercises.length) sessions.splice(i, 1);
      return ['No incluimos suspensiones ni trabajo específico de dedos: ' + (fingers.text || 'según tu comprobación previa.')];
    }
    const ex = catalog.byId.get(fingers.exerciseId);
    if (!ex || !X.equipmentOk(ex, equipment)) {
      return ['Tus tests recomiendan un bloque de dedos, pero necesitas una multipresa. Márcala en tu material si la tienes.'];
    }
    const items = (fingers.items || []).map(it => Object.assign(X.planItemFromExercise(ex), it, { exerciseId: ex.id, why: fingers.why || 'Bloque de dedos según tus tests' }));
    if (!items.length) return [];
    sessions.forEach(strip);
    const targets = sessions.filter(s => s.focus === 'dedos').concat(sessions.filter(s => s.focus !== 'dedos')).slice(0, FINGER_SESSIONS);
    targets.forEach(s => {
      // Después del calentamiento: los dedos se trabajan descansados, al principio de la parte principal
      let at = 0;
      while (at < s.exercises.length && (s.exercises[at].block === 'calentamiento' || /^Calentamiento/.test(s.exercises[at].why || ''))) at++;
      const blocked = s.exercises.some(e => e.block);
      s.exercises.splice(at, 0, ...items.map(it => (blocked ? { ...it, block: 'fisico' } : { ...it })));
    });
    return (fingers.notes || []).slice();
  }

  function sessionCard(c, items, k) {
    const { X, catalog, profile, limits, zones, other, pain, soft, softWhy, hist, planned } = k;
    const exs = items.map(it => it._ex);
    const minutes = X.estimateMinutes(items.map(({ _ex, ...rest }) => rest), catalog);
    const lvl = Math.max(...exs.map(e => e.technicalLevel));
    const dem = Math.max(...exs.map(e => e.physicalDemand));
    const eqIds = [...new Set(exs.flatMap(e => arr(e.equipment.required)))].filter(id => id !== 'peso-corporal');
    const equipmentNames = eqIds.map(id => (catalog.eqById.get(id) || { name: id }).name.toLowerCase());
    // Prescripción: la del catálogo. En modo suave, una serie menos como máximo (nunca más carga).
    const clean = items.map(({ _ex, ...rest }) => { const it = { ...rest }; if (soft && it.sets > 1) it.sets -= 1; return it; });

    const parts = [];
    const goal = GOAL_TEXT[profile.goalPrimary] || 'entrenar con constancia';
    const done = hist.catCount[c.key] || 0;
    const secMatch = arr(profile.goalsSecondary).find(g => SECONDARY_FOCUS[g] === c.key);
    if (soft) parts.push(softWhy + '.');
    else if (k.primary) {
      parts.push(`Tu objetivo principal es ${goal}: hoy toca ${OBJECTIVE[c.key].toLowerCase()}${!hist.count ? ', un buen punto de partida' : done ? `, que has trabajado ${plural(done, 'vez', 'veces')} en las últimas dos semanas` : ', que no aparece en tus sesiones de las últimas dos semanas'}.`);
    } else {
      parts.push(secMatch ? `Marcaste ${GOAL_TEXT[secMatch]} como objetivo secundario y ${OBJECTIVE[c.key].toLowerCase()} es la forma de trabajarlo.` : `Complementa tu objetivo (${goal}) con ${OBJECTIVE[c.key].toLowerCase()}${done ? ` (${plural(done, 'vez', 'veces')} en las últimas dos semanas)` : ''}.`);
    }
    if (k.practice) parts.push(`Orientado a tu escalada: ${k.practice.label.toLowerCase()}${k.practice.usual && k.practice.usual !== 'unknown' ? ` (tu grado habitual allí: ${k.practice.usual})` : ''}.`);
    parts.push(`Dura unos ${minutes} min, dentro de tus ${profile.minutesPerSession || 45}${equipmentNames.length ? `, y usa ${equipmentNames.join(' y ')}` : ' y no necesita material'}.`);

    const safety = safetyNote(limits, zones, other, pain);
    return {
      kind: 'session', id: 'rec-' + c.key, focus: c.key, title: soft ? 'Sesión suave de recuperación' : c.focus.name,
      objective: OBJECTIVE[c.key], minutes, level: X.LEVEL_LABELS[lvl], demand: X.DEMAND_LABELS[dem],
      equipment: equipmentNames, reason: parts.join(' '), safety, soft, practice: k.practice ? k.practice.key : null,
      session: { name: soft ? 'Sesión suave' : c.focus.name, exercises: clean }
    };
  }

  function safetyNote(limits, zones, other, pain) {
    if (arr(pain).length) return { state: 'filtered', text: `Marcaste dolor en ${arr(pain).map(p => `${ZONE_NAME[p.zone]} (${agoText(p.ago)})`).join(', ')}: estos días no te proponemos ejercicios que lo carguen. Si no se pasa, consulta a un profesional sanitario.` };
    if (other) return { state: 'unverified', text: `Indicaste otra limitación${limits.other ? ` («${limits.other}»)` : ''}: no podemos comprobar si estos ejercicios la cargan. ${zones.length ? `Sí hemos excluido los que cargan ${zones.map(z => ZONE_NAME[z]).join(', ')}. ` : ''}Si tienes dudas, consúltalo con un profesional.` };
    if (zones.length) return { state: 'filtered', text: `Excluye los ejercicios que cargan ${zones.map(z => ZONE_NAME[z]).join(', ')}, según lo que indicaste. Es orientación deportiva, no médica.` };
    if (limits && limits.none) return { state: 'declared', text: 'Indicaste que no tienes limitaciones. Escucha a tu cuerpo: es orientación deportiva, no médica.' };
    return { state: 'unknown', text: 'Si algo te duele durante la sesión, pulsa «Me duele»: paramos y lo tenemos en cuenta en las próximas propuestas. Es orientación deportiva, no médica.' };
  }

  function mentalCard(mental, items, hist) {
    const a = (mental && mental.answers) || {};
    const byId = id => arr(items).find(i => i.id === id);
    let pick = null, why = '';
    if (Number.isInteger(a.fear) && a.fear >= 4 && byId('m05-respiracion-ante-el-miedo')) { pick = byId('m05-respiracion-ante-el-miedo'); why = `En la evaluación mental indicaste que caerte te preocupa bastante (${a.fear} de 5). Esta práctica de respiración sirve para gestionarlo antes de escalar.`; }
    else if (Number.isInteger(a.confidence) && a.confidence <= 2 && byId('p01-inventario-de-fortalezas')) { pick = byId('p01-inventario-de-fortalezas'); why = `En la evaluación mental indicaste poca confianza ante vías difíciles (${a.confidence} de 5). Este ejercicio te ayuda a apoyarte en lo que ya haces bien.`; }
    if (!pick) return null;
    return {
      kind: 'mental', id: 'rec-mental', mentalId: pick.id, title: pick.title, objective: OBJECTIVE.mental, minutes: pick.minutes,
      level: 'Suave', demand: 'Sin carga física', equipment: [], reason: why,
      safety: { state: 'mental', text: 'Práctica de entrenamiento mental: no sustituye apoyo psicológico profesional.' }
    };
  }

  return { LEVEL_OF_EXPERIENCE, PREFERENCE, trainPerWeek, gradeLevel, LOAD_RULES, OBJECTIVE, BLOCKS, loadsZone, blockedZones, analyzeHistory, sessionBudget, recommend, recommendPlan };
}));
