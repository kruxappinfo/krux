// ================== ENTRENA — TESTS DE NIVEL (MODELO) ==================
// Módulo puro (sin DOM ni Firebase). El plan se basa en los tests, no en filtros de formulario: desde 2026-12-04 (decisión del
// usuario, R12) no se bloquea por edad, años escalando ni lesiones declaradas; el dolor se marca en la sesión («me duele»).
// Tests:
//   · Tiempo máximo colgado a peso corporal (resistencia de dedos).
//   · Lastre máximo 5 s en regleta de 15 mm (fuerza de dedos). Solo si el primero supera un mínimo.
//   · Dominadas máximas seguidas (tracción; E3).
//   · Apertura de piernas sentado (flexibilidad de cadera; R14). El pie alto en pared (Draper) se retiró de la pantalla el 2026-12-04, pero
//     los resultados ya guardados se siguen leyendo.
//   · El test psicológico es la evaluación mental de train-profile.js (mentalAreas).
// Con los resultados: nivel de dedos, diagnóstico (¿falta fuerza o resistencia?), bloque de dedos para el plan (método,
// configuración de inicio y carga orientativa), nivel de tracción y de flexibilidad. Los métodos salen de train-methods-data.js.
//
// Fuente de cada regla: skill krux-entrenamiento (fichas.md). Las cifras de corte vienen de una sola fuente (L2, L3) y son
// orientación ajustable, nunca un umbral clínico: el texto de la app lo dice.
//
// Datos (solo el propietario):
//   users/{uid}/training_check/current  { schemaVersion: 1, birthMonth: 'YYYY-MM', updatedAt }
//   users/{uid}/training_tests/{id}     { schemaVersion: 1, kind, dateKey, source: 'test'|'manual', createdAt, y según kind:
//                                         'hang-time' edgeMm + seconds · 'max-load' edgeMm + loadKg + bodyKg · 'pullups' reps ·
//                                         'leg-split' spreadCm + heightCm · 'foot-raise' (antiguo) footCm + heightCm }
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(root.KruxMethods || (typeof require === 'function' ? require('./train-methods-data.js') : null));
  else root.KruxTests = factory(root.KruxMethods);
}(typeof self !== 'undefined' ? self : this, function (KM) {
  'use strict';

  const SCHEMA_VERSION = 1;
  const KINDS = ['hang-time', 'max-load', 'pullups', 'foot-raise', 'leg-split'];

  // ── Parámetros (con su ficha) ───────────────────────────────────────
  const MIN_AGE = KM ? KM.MIN_AGE : 18;          // Q10, K2 (ya no bloquea; se conserva como dato de referencia)
  const HANG_EDGES = [10, 15, 20];               // el tiempo se puede medir en estos cantos; los cortes de L2–L3 son para 10 mm
  const HANG_EDGE_DEFAULT = 20;                  // se empieza por el canto más fácil: la persona baja a 15 o 10 mm si le sobra (decisión del usuario, 2026-12-04)
  const LOAD_EDGE = 15;                          // Q7, L16–L18: protocolo de los estudios
  const MIN_HANG_FOR_LOAD_S = 10;                // C5: mínimo para añadir lastre positivo. Ya no bloquea el test 2: con menos se hace con ayuda (lastre negativo).
  // Cortes de diagnóstico (L2, L3; evidencia floja). La fuente da 25 kg (mujeres) y 30 kg (hombres) de lastre en 15 mm; con pesos
  // típicos equivale a ~40 % del peso corporal, que es lo que usamos para no tener que preguntar el sexo.
  const CUT_LOAD_PCT = 40;                       // lastre / peso corporal × 100 por debajo → falta fuerza
  const CUT_HANG10_STRENGTH_S = 15;              // < 15 s en 10 mm → falta fuerza (L2)
  const CUT_HANG10_ENDURANCE_S = 40;             // < 40 s en 10 mm → falta resistencia a alta intensidad (L3)
  // Nivel de dedos a partir del lastre (orientación propia derivada de L2; ajustable)
  const LEVEL_LOAD_PCT = { medio: 15, alto: 40 };
  const RETEST_WEEKS = 8;                        // Q13: ciclos de 8 semanas; repetir al terminar el bloque
  const START_LOAD_FRACTION = 0.8;               // N15–N17: punto de partida ≈ 80 % de la carga total del test; se ajusta al tantear
  // Tracción: dominadas seguidas a peso corporal (E3; PeerJ 2023: el máximo de dominadas se relaciona con el nivel). Cortes propios.
  const PULL_LEVEL = { media: 5, alta: 12 };
  // Apertura de piernas sentado: distancia entre talones / estatura × 100 (R14). Sin cortes publicados: orientación propia (una
  // apertura completa ronda el 90 % de la estatura). El pie alto en pared (antiguo) usa los suyos: altura del pie / estatura.
  const FLEX_LEVEL_PCT = { media: 55, alta: 75 };
  const FOOT_LEVEL_PCT = { media: 50, alta: 65 };

  const arr = v => (Array.isArray(v) ? v : []);
  const num = v => (typeof v === 'number' && isFinite(v) ? v : null);
  const round05 = n => Math.round(n * 2) / 2;

  // ── Edad ────────────────────────────────────────────────────────────
  // birthMonth 'YYYY-MM'. Si este es el mes del cumpleaños, se cuenta como no cumplido (prudente).
  function ageFrom(birthMonth, today) {
    const m = /^(\d{4})-(\d{2})$/.exec(String(birthMonth || ''));
    const t = /^(\d{4})-(\d{2})/.exec(String(today || ''));
    if (!m || !t) return null;
    const by = +m[1], bm = +m[2], ty = +t[1], tm = +t[2];
    if (bm < 1 || bm > 12) return null;
    let age = ty - by;
    if (tm <= bm) age -= 1;
    return age >= 0 && age < 120 ? age : null;
  }
  function validBirthMonth(s, today) {
    const a = ageFrom(s, today);
    return a != null && a >= 5 && a <= 100;
  }

  // ── Comprobación previa ─────────────────────────────────────────────
  // Desde 2026-12-04 no bloquea nada (decisión del usuario): ni edad, ni años escalando, ni molestias declaradas. Se mantiene la
  // función para no romper llamadas antiguas; el dolor se marca durante la sesión y la app recomienda parar y consultar.
  function screen(o) {
    const c = o || {};
    return { ok: true, age: ageFrom(c.birthMonth, c.today), blockers: [] };
  }
  const blockerText = () => '';

  // ── Resultados ──────────────────────────────────────────────────────
  const isDate = v => /^\d{4}-\d{2}-\d{2}$/.test(String(v || ''));
  const absent = (r, keys) => keys.every(k => r[k] == null);
  function validResult(r) {
    if (!r || typeof r !== 'object' || !KINDS.includes(r.kind)) return false;
    if (!isDate(r.dateKey) || !['test', 'manual'].includes(r.source)) return false;
    if (r.kind === 'pullups') return Number.isInteger(r.reps) && r.reps >= 0 && r.reps <= 100 && absent(r, ['edgeMm', 'seconds', 'loadKg', 'bodyKg', 'footCm', 'heightCm', 'spreadCm']);
    if (r.kind === 'foot-raise') return num(r.footCm) != null && r.footCm >= 10 && r.footCm <= 250 && num(r.heightCm) != null && r.heightCm >= 100 && r.heightCm <= 230
      && absent(r, ['edgeMm', 'seconds', 'loadKg', 'bodyKg', 'reps', 'spreadCm']);
    if (r.kind === 'leg-split') return num(r.spreadCm) != null && r.spreadCm >= 20 && r.spreadCm <= 250 && num(r.heightCm) != null && r.heightCm >= 100 && r.heightCm <= 230
      && absent(r, ['edgeMm', 'seconds', 'loadKg', 'bodyKg', 'reps', 'footCm']);
    if (!Number.isInteger(r.edgeMm) || r.edgeMm < 6 || r.edgeMm > 40) return false;
    if (!absent(r, ['reps', 'footCm', 'heightCm', 'spreadCm'])) return false;
    if (r.kind === 'hang-time') return num(r.seconds) != null && r.seconds > 0 && r.seconds <= 600 && r.loadKg == null;
    return num(r.loadKg) != null && r.loadKg >= -60 && r.loadKg <= 150 && num(r.bodyKg) != null && r.bodyKg >= 25 && r.bodyKg <= 250 && r.seconds == null;
  }
  // Documento listo para guardar (sin createdAt: lo pone el servidor)
  function toDoc(r) {
    const d = { schemaVersion: SCHEMA_VERSION, kind: r.kind, dateKey: r.dateKey, source: r.source };
    if (r.kind === 'pullups') d.reps = r.reps;
    else if (r.kind === 'foot-raise') { d.footCm = Math.round(r.footCm); d.heightCm = Math.round(r.heightCm); }
    else if (r.kind === 'leg-split') { d.spreadCm = Math.round(r.spreadCm); d.heightCm = Math.round(r.heightCm); }
    else {
      d.edgeMm = r.edgeMm;
      if (r.kind === 'hang-time') d.seconds = Math.round(r.seconds * 10) / 10;
      else { d.loadKg = round05(r.loadKg); d.bodyKg = round05(r.bodyKg); }
    }
    return d;
  }

  const daysBetween = (a, b) => Math.round((Date.parse(b + 'T00:00:00Z') - Date.parse(a + 'T00:00:00Z')) / 86400000);
  // Últimos resultados de cada tipo; «vigente» si tiene menos de RETEST_WEEKS semanas
  function latest(results, today) {
    const sorted = arr(results).filter(validResult).slice().sort((a, b) => (b.dateKey + (b._order || '')).localeCompare(a.dateKey + (a._order || '')));
    const out = { hang: null, load: null, pull: null, flex: null, current: false, due: false };
    out.hang = sorted.find(r => r.kind === 'hang-time') || null;
    out.load = sorted.find(r => r.kind === 'max-load') || null;
    out.pull = sorted.find(r => r.kind === 'pullups') || null;
    out.flex = sorted.find(r => r.kind === 'leg-split' || r.kind === 'foot-raise') || null;   // el más reciente de los dos
    const newest = [out.hang, out.load, out.pull, out.flex].filter(Boolean).map(r => r.dateKey).sort().pop();
    if (newest && today) {
      const age = daysBetween(newest, today);
      out.current = age <= RETEST_WEEKS * 7;
      out.due = !out.current;
    }
    return out;
  }

  const loadPct = r => (r && r.bodyKg ? (r.loadKg / r.bodyKg) * 100 : null);
  const canLoadTest = hang => !!hang && hang.seconds >= MIN_HANG_FOR_LOAD_S;

  // Nivel de dedos: 'inicial' | 'medio' | 'alto'. 'muy-alto' nunca se asigna solo (lo decide la persona con un entrenador).
  function level(l) {
    const pct = loadPct(l.load);
    if (pct == null) return 'inicial';
    if (pct >= LEVEL_LOAD_PCT.alto) return 'alto';
    if (pct >= LEVEL_LOAD_PCT.medio) return 'medio';
    return 'inicial';
  }

  // ¿Falta fuerza o resistencia? (L1–L3, L6, L9, L12). 'fuerza' | 'resistencia' | 'equilibrio' | null (sin datos)
  function diagnose(l) {
    const pct = loadPct(l.load);
    const h10 = l.hang && l.hang.edgeMm === 10 ? l.hang.seconds : null;
    if (pct == null && h10 == null) return l.hang ? { need: 'fuerza', reasons: ['sin-lastre'] } : { need: null, reasons: [] };
    const reasons = [];
    if (pct != null && pct < CUT_LOAD_PCT) reasons.push('lastre-bajo');
    if (h10 != null && h10 < CUT_HANG10_STRENGTH_S) reasons.push('tiempo-muy-bajo');
    if (!l.load) reasons.push('sin-lastre');
    if (reasons.length) return { need: 'fuerza', reasons };
    if (h10 != null && h10 < CUT_HANG10_ENDURANCE_S) return { need: 'resistencia', reasons: ['tiempo-bajo'] };
    return { need: 'equilibrio', reasons: h10 == null ? ['tiempo-otro-canto'] : [] };
  }

  // Tracción y flexibilidad: 'baja' | 'media' | 'alta' | null (sin test)
  const pullLevel = l => (!l || !l.pull ? null : l.pull.reps >= PULL_LEVEL.alta ? 'alta' : l.pull.reps >= PULL_LEVEL.media ? 'media' : 'baja');
  const flexPct = r => (r && r.heightCm ? ((r.kind === 'foot-raise' ? r.footCm : r.spreadCm) / r.heightCm) * 100 : null);
  function flexLevel(l) {
    const r = l && l.flex, p = flexPct(r);
    const cut = r && r.kind === 'foot-raise' ? FOOT_LEVEL_PCT : FLEX_LEVEL_PCT;
    return p == null ? null : p >= cut.alta ? 'alta' : p >= cut.media ? 'media' : 'baja';
  }
  // Nivel de dedos para el plan (1-3) o null si no hay tests de dedos
  const fingerPlanLevel = l => (!l || (!l.hang && !l.load) ? null : ({ inicial: 1, medio: 2, alto: 3 })[level(l)]);
  // Resumen para el recomendador (recommendPlan · assessment)
  const assessment = l => ({ fingerLevel: fingerPlanLevel(l), pull: pullLevel(l), flex: flexLevel(l) });

  const NEED_TEXT = {
    fuerza: 'Te falta fuerza de dedos: empezamos por fuerza máxima.',
    resistencia: 'Tienes fuerza; te falta mantenerla en varios movimientos seguidos.',
    equilibrio: 'Fuerza y resistencia equilibradas: elegimos según tu objetivo.'
  };

  // ── Bloque de dedos para el plan ────────────────────────────────────
  // → { mode: 'none', reason } | { mode: 'method', methodId, variant, start, exerciseId, loadKg, level, need, weeks, notes[] }
  // goal: objetivo principal del perfil (train-profile.js)
  function fingerBlock(o) {
    const c = o || {};
    const l = c.latest || latest(c.results, c.today);
    if (!l.hang && !l.load) return { mode: 'pending' };
    const lv = level(l);
    const dx = diagnose(l);
    let methodId = 'max';
    if (dx.need === 'resistencia' || (dx.need === 'equilibrio' && c.goal === 'resistencia')) methodId = 'int';
    const m = KM && KM.get(methodId);
    // Intermitentes piden nivel 'medio'; si no llega, fuerza primero (L12)
    if (m && KM.LEVEL_ORDER.indexOf(lv) < KM.LEVEL_ORDER.indexOf(m.minLevel)) methodId = 'max';
    const method = KM && KM.get(methodId);
    const startKey = lv === 'alto' && method && method.start.alto ? 'alto' : 'inicial';
    const start = method ? Object.assign({}, method.start[startKey]) : null;
    const notes = [];
    let loadKg = null;
    if (methodId === 'max' && l.load) {
      // Carga de partida orientativa: ~80 % de la carga total del test, en un canto algo mayor (N15–N17). Nunca negativa por debajo
      // de lo que permite la asistencia del test; se ajusta en el calentamiento.
      loadKg = round05((l.load.bodyKg + l.load.loadKg) * START_LOAD_FRACTION - l.load.bodyKg);
      notes.push(loadKg >= 0
        ? `Empieza con unos ${loadKg} kg de lastre y ajústalo al calentar.`
        : `Empieza quitando unos ${Math.abs(loadKg)} kg (goma o polea) y ajústalo al calentar.`);
    } else if (methodId === 'max') {
      notes.push('Empieza a peso corporal y añade lastre poco a poco si te sobra.');
    }
    if (methodId === 'int' && lv === 'alto') notes.push('Con fuerza alta, puedes perder algo de fuerza las primeras semanas de resistencia: es normal.'); // L10
    notes.push(`Repite los tests en ${RETEST_WEEKS} semanas.`);
    return {
      mode: 'method', methodId, variant: start ? start.variant : null, start, level: lv, need: dx.need, reasons: dx.reasons,
      exerciseId: methodId === 'int' ? 'repeaters' : 'max-hang',
      loadKg, weeks: RETEST_WEEKS, notes
    };
  }

  // Ítems de plan (forma de train-exercises.js · planItemFromExercise) con la prescripción del bloque de dedos.
  // Intermitentes: en el catálogo cada serie de «repeaters» es una suspensión y una ronda es un ítem, así que van tantos ítems como rondas.
  function planItems(block, baseItem) {
    if (!block || block.mode !== 'method' || !block.start) return [];
    const s = block.start;
    const base = Object.assign({}, baseItem || {}, { reps: 0 });
    if (block.loadKg != null && block.loadKg > 0) base.weight = block.loadKg;
    if (block.methodId === 'int') {
      const rounds = s.sets || 3, restMin = Math.round((s.restSetS || 120) / 60);
      return Array.from({ length: rounds }, (_, i) => Object.assign({}, base, {
        sets: s.reps || 4, workSec: s.hangS, restSec: s.restRepS,
        notes: `Ronda ${i + 1} de ${rounds}: ${s.reps} × ${s.hangS} s colgado y ${s.restRepS} s de pausa.${i < rounds - 1 ? ` Descansa ${restMin} min antes de la siguiente.` : ''}`
      }));
    }
    return [Object.assign({}, base, {
      sets: s.sets, workSec: s.hangS, restSec: s.restSetS,
      notes: `Regleta de ${s.edgeMm} mm; termina cada serie con unos ${s.marginS} s de margen.`
    })];
  }

  return {
    SCHEMA_VERSION, KINDS, MIN_AGE, HANG_EDGES, HANG_EDGE_DEFAULT, LOAD_EDGE, MIN_HANG_FOR_LOAD_S, RETEST_WEEKS,
    CUT_LOAD_PCT, CUT_HANG10_STRENGTH_S, CUT_HANG10_ENDURANCE_S, NEED_TEXT, PULL_LEVEL, FLEX_LEVEL_PCT, FOOT_LEVEL_PCT,
    ageFrom, validBirthMonth, screen, blockerText, validResult, toDoc, latest, loadPct, canLoadTest, level, diagnose, fingerBlock, planItems,
    pullLevel, flexPct, flexLevel, fingerPlanLevel, assessment
  };
}));
