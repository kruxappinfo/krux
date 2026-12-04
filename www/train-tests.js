// ================== ENTRENA — TESTS DE NIVEL (MODELO) ==================
// Módulo puro (sin DOM ni Firebase). Antes de proponer un plan con trabajo de dedos se comprueba si la persona puede hacer
// suspensiones (edad, experiencia, molestias) y se mide con dos tests:
//   · Tiempo máximo colgado a peso corporal (resistencia).
//   · Lastre máximo 5 s en regleta de 15 mm (fuerza). Solo si el primero supera un mínimo.
// Con los resultados: nivel de dedos, diagnóstico (¿falta fuerza o resistencia?) y bloque de dedos para el plan (método,
// configuración de inicio y carga orientativa). Los métodos y sus rangos salen de train-methods-data.js (KruxMethods).
//
// Fuente de cada regla: skill krux-entrenamiento (fichas.md). Las cifras de corte vienen de una sola fuente (L2, L3) y son
// orientación ajustable, nunca un umbral clínico: el texto de la app lo dice.
//
// Datos (solo el propietario):
//   users/{uid}/training_check/current  { schemaVersion: 1, birthMonth: 'YYYY-MM', updatedAt }
//   users/{uid}/training_tests/{id}     { schemaVersion: 1, kind: 'hang-time'|'max-load', dateKey, edgeMm, source: 'test'|'manual',
//                                         seconds (hang-time) | loadKg + bodyKg (max-load), createdAt }
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(root.KruxMethods || (typeof require === 'function' ? require('./train-methods-data.js') : null));
  else root.KruxTests = factory(root.KruxMethods);
}(typeof self !== 'undefined' ? self : this, function (KM) {
  'use strict';

  const SCHEMA_VERSION = 1;
  const KINDS = ['hang-time', 'max-load'];

  // ── Parámetros (con su ficha) ───────────────────────────────────────
  const MIN_AGE = KM ? KM.MIN_AGE : 18;          // Q10, K2
  const EXPERIENCE_OK = ['2-4', 'gt4'];          // C1: más de 2 años escalando
  const HANG_EDGES = [10, 15, 20];               // el tiempo se puede medir en estos cantos; los cortes de L2–L3 son para 10 mm
  const HANG_EDGE_DEFAULT = 10;
  const LOAD_EDGE = 15;                          // Q7, L16–L18: protocolo de los estudios
  const MIN_HANG_FOR_LOAD_S = 10;                // C5: un mínimo de fuerza antes de añadir lastre. Orientación propia.
  // Cortes de diagnóstico (L2, L3; evidencia floja). La fuente da 25 kg (mujeres) y 30 kg (hombres) de lastre en 15 mm; con pesos
  // típicos equivale a ~40 % del peso corporal, que es lo que usamos para no tener que preguntar el sexo.
  const CUT_LOAD_PCT = 40;                       // lastre / peso corporal × 100 por debajo → falta fuerza
  const CUT_HANG10_STRENGTH_S = 15;              // < 15 s en 10 mm → falta fuerza (L2)
  const CUT_HANG10_ENDURANCE_S = 40;             // < 40 s en 10 mm → falta resistencia a alta intensidad (L3)
  // Nivel de dedos a partir del lastre (orientación propia derivada de L2; ajustable)
  const LEVEL_LOAD_PCT = { medio: 15, alto: 40 };
  const RETEST_WEEKS = 8;                        // Q13: ciclos de 8 semanas; repetir al terminar el bloque
  const START_LOAD_FRACTION = 0.8;               // N15–N17: punto de partida ≈ 80 % de la carga total del test; se ajusta al tantear
  const LIMITS_BLOCK = ['dedos', 'munecas', 'codos'];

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

  // ── Comprobación previa (bloque A, K, Q10) ──────────────────────────
  // { birthMonth, experience, painNow (true/false/null), limits, today } → { ok, age, blockers[] }
  function screen(o) {
    const c = o || {};
    // La edad ya no bloquea (decisión del usuario, 2026-12-04): se conserva ageFrom por si se vuelve a usar.
    const age = ageFrom(c.birthMonth, c.today);
    const blockers = [];
    if (!c.experience) blockers.push('falta-experiencia');
    else if (!EXPERIENCE_OK.includes(c.experience)) blockers.push('poca-experiencia');
    if (c.painNow === true) blockers.push('molestias');
    else if (c.painNow == null) blockers.push('falta-molestias');
    const items = arr(c.limits && c.limits.items);
    if (items.some(z => LIMITS_BLOCK.includes(z))) blockers.push('limitacion');
    return { ok: blockers.length === 0, age, blockers };
  }

  const BLOCKER_TEXT = {
    'menor': 'Hasta los 18 años los dedos siguen creciendo y las suspensiones pueden dañar las placas de crecimiento. Tu plan se centra en escalar, técnica y fuerza general.',
    'poca-experiencia': 'Con menos de 2 años escalando, lo que más te hace mejorar es escalar y la técnica. Las suspensiones llegarán más adelante.',
    'molestias': 'Con molestias en los dedos no conviene hacer tests ni suspensiones. Si persisten, consulta a un profesional sanitario.',
    'limitacion': 'Has indicado molestias en dedos, muñecas o codos. Sin suspensiones hasta que eso esté resuelto; si persiste, consulta a un profesional.',
    'falta-edad': 'Necesitamos tu mes y año de nacimiento para saber si las suspensiones son adecuadas para ti.',
    'falta-experiencia': 'Indica cuánto tiempo llevas escalando en tu perfil.',
    'falta-molestias': 'Dinos si ahora tienes molestias en los dedos.'
  };
  const blockerText = id => BLOCKER_TEXT[id] || '';

  // ── Resultados ──────────────────────────────────────────────────────
  function validResult(r) {
    if (!r || typeof r !== 'object' || !KINDS.includes(r.kind)) return false;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(r.dateKey || ''))) return false;
    if (!Number.isInteger(r.edgeMm) || r.edgeMm < 6 || r.edgeMm > 40) return false;
    if (!['test', 'manual'].includes(r.source)) return false;
    if (r.kind === 'hang-time') return num(r.seconds) != null && r.seconds > 0 && r.seconds <= 600 && r.loadKg == null;
    return num(r.loadKg) != null && r.loadKg >= -60 && r.loadKg <= 150 && num(r.bodyKg) != null && r.bodyKg >= 25 && r.bodyKg <= 250 && r.seconds == null;
  }
  // Documento listo para guardar (sin createdAt: lo pone el servidor)
  function toDoc(r) {
    const d = { schemaVersion: SCHEMA_VERSION, kind: r.kind, dateKey: r.dateKey, edgeMm: r.edgeMm, source: r.source };
    if (r.kind === 'hang-time') d.seconds = Math.round(r.seconds * 10) / 10;
    else { d.loadKg = round05(r.loadKg); d.bodyKg = round05(r.bodyKg); }
    return d;
  }

  const daysBetween = (a, b) => Math.round((Date.parse(b + 'T00:00:00Z') - Date.parse(a + 'T00:00:00Z')) / 86400000);
  // Últimos resultados de cada tipo; «vigente» si tiene menos de RETEST_WEEKS semanas
  function latest(results, today) {
    const sorted = arr(results).filter(validResult).slice().sort((a, b) => (b.dateKey + (b._order || '')).localeCompare(a.dateKey + (a._order || '')));
    const out = { hang: null, load: null, current: false, due: false };
    out.hang = sorted.find(r => r.kind === 'hang-time') || null;
    out.load = sorted.find(r => r.kind === 'max-load') || null;
    const newest = [out.hang, out.load].filter(Boolean).map(r => r.dateKey).sort().pop();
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

  const NEED_TEXT = {
    fuerza: 'Te falta sobre todo fuerza de dedos. Empezar por fuerza máxima también mejora tu resistencia en cantos pequeños.',
    resistencia: 'Tienes buena fuerza; lo que más te limita es mantenerla durante varios movimientos seguidos.',
    equilibrio: 'Fuerza y resistencia están equilibradas: elegimos según tu objetivo.'
  };

  // ── Bloque de dedos para el plan ────────────────────────────────────
  // → { mode: 'none', reason } | { mode: 'method', methodId, variant, start, exerciseId, loadKg, level, need, weeks, notes[] }
  // goal: objetivo principal del perfil (train-profile.js)
  function fingerBlock(o) {
    const c = o || {};
    const sc = c.screen || screen(c);
    if (!sc.ok) return { mode: 'none', reasons: sc.blockers };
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
        ? `Punto de partida: unos ${loadKg} kg de lastre. Ajústalo en las últimas series del calentamiento.`
        : `Punto de partida: quita unos ${Math.abs(loadKg)} kg (goma o polea). Ajústalo en las últimas series del calentamiento.`);
    } else if (methodId === 'max') {
      notes.push('Sin lastre al principio: a peso corporal en el canto indicado y, si te sobra, añade poco a poco.');
    }
    if (methodId === 'int' && lv === 'alto') notes.push('Con fuerza alta, al empezar un bloque de resistencia puedes perder algo de fuerza las primeras semanas: es normal.'); // L10
    notes.push(`Repite los tests en ${RETEST_WEEKS} semanas para ver cuánto has mejorado.`);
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
    CUT_LOAD_PCT, CUT_HANG10_STRENGTH_S, CUT_HANG10_ENDURANCE_S, NEED_TEXT,
    ageFrom, validBirthMonth, screen, blockerText, validResult, toDoc, latest, loadPct, canLoadTest, level, diagnose, fingerBlock, planItems
  };
}));
