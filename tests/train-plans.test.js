// Modelo de múltiples planes (lógica pura): validación, duplicado, migración, estados y listado.
import { describe, it, expect } from 'vitest';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const P = require('../train-plans.js');
const NOW = { seconds: 1000 };

const content = () => ({
  name: 'Plan antiguo', weeks: 6, activeDays: [true, false, true, true, true, false, false],
  sessions: [
    { day: 'L', name: 'Fuerza dedos', exercises: [{ name: 'Max hang · 20mm', sets: 4, workSec: 10, reps: 0, weight: 20, restSec: 180, rpeTarget: 8 }, { name: 'Ejercicio mío', sets: 3, workSec: 0, reps: 8, weight: 0, restSec: 90, rpeTarget: 0 }] },
    { day: 'X', name: 'Potencia', exercises: [] }
  ]
});

// Referencia: la normalización que hacía KruxTrainStore antes de los planes múltiples
const int = v => Math.max(0, Math.round(Number(v) || 0));
const str = (v, max) => String(v ?? '').slice(0, max);
function legacyExercisePayload(e) {
  const out = { name: str(e.name, 80), sets: Math.max(1, int(e.sets)), workSec: int(e.workSec), reps: int(e.reps), weight: Math.max(0, Number(e.weight) || 0), restSec: int(e.restSec), rpeTarget: Math.min(10, int(e.rpeTarget)) };
  if (e.exerciseId) { out.exerciseId = str(e.exerciseId, 80); out.exerciseContentVersion = Math.max(1, int(e.exerciseContentVersion) || 1); }
  if (e.notes) out.notes = str(e.notes, 300);
  if (Number(e.assistanceKg) > 0) out.assistanceKg = Math.min(80, Number(e.assistanceKg));
  if (Number(e.distanceM) > 0) out.distanceM = Math.min(5000, int(e.distanceM));
  if (Number(e.recoverySec) > 0) out.recoverySec = Math.min(1800, int(e.recoverySec));
  if (typeof e.tempo === 'string' && /^\d{1,2}(-\d{1,2}){1,3}$/.test(e.tempo)) out.tempo = e.tempo;
  return out;
}

describe('normalización', () => {
  it('la prescripción de un ejercicio es idéntica a la que ya guardaba Entrena', () => {
    const samples = [
      { name: 'x', sets: 0, workSec: -3, reps: '7', weight: '12.5', restSec: 1e9, rpeTarget: 15 },
      { name: 'y'.repeat(200), sets: 3, exerciseId: 'max-hang', exerciseContentVersion: 0, notes: 'n'.repeat(400), assistanceKg: 200, distanceM: 99999, recoverySec: 99999, tempo: '3-1-1' },
      { name: 'z', tempo: 'rápido', assistanceKg: 0, distanceM: -2 },
      { name: null, sets: null }
    ];
    samples.forEach(s => expect(P.normalizeExercise(s)).toEqual(legacyExercisePayload(s)));
  });

  it('respeta los límites del plan', () => {
    const big = { name: 'p', weeks: 99, activeDays: [true], sessions: Array(10).fill({ day: 'L', name: 's', exercises: Array(40).fill({ name: 'e', sets: 1 }) }), equipment: Array(20).fill('x'), level: 7, minutes: 5 };
    const n = P.normalizeContent(big);
    expect(n.weeks).toBe(16);
    expect(n.activeDays).toHaveLength(7);
    expect(n.sessions).toHaveLength(7);
    expect(n.sessions[0].exercises).toHaveLength(30);
    expect(n.equipment).toHaveLength(10);
    expect(n.level).toBeUndefined();
    expect(n.minutes).toBeUndefined();
    expect(P.normalizeContent({ name: '   ', sessions: [] }).name).toBe('Mi plan');
  });

  it('cada sesión tiene un id único y estable', () => {
    const n = P.normalizeContent({ name: 'p', sessions: [{ id: 's_a', name: 'a' }, { id: 's_a', name: 'b' }, { name: 'c' }] });
    const ids = n.sessions.map(s => s.id);
    expect(new Set(ids).size).toBe(3);
    expect(ids[0]).toBe('s_a');
    expect(P.normalizeContent(n).sessions.map(s => s.id)).toEqual(ids);   // normalizar dos veces no cambia ids
  });
});

describe('validación', () => {
  const plan = () => P.createPlan(content(), NOW);

  it('un plan creado es válido', () => { expect(P.validatePlan(plan())).toEqual([]); });

  it('detecta planes inválidos', () => {
    const bad = plan();
    bad.weeks = 17; bad.status = 'activo'; bad.revision = 0; bad.activeDays = [true];
    bad.sessions = Array(8).fill({ id: 'a', day: 'L', exercises: [] });
    const e = P.validatePlan(bad).join('|');
    ['semanas', 'estado', 'revisión', 'activeDays', 'máximo 7 sesiones'].forEach(t => expect(e).toContain(t));
    expect(P.validatePlan(null)).toHaveLength(1);
  });

  it('detecta ids de sesión repetidos y días inválidos', () => {
    const p = plan(); p.sessions[1].id = p.sessions[0].id; p.sessions[0].day = 'Z';
    const e = P.validatePlan(p).join('|');
    expect(e).toContain('id único'); expect(e).toContain('día inválido');
  });
});

describe('duplicar', () => {
  it('crea una copia independiente: ids nuevos, revisión 1, sin estado de archivo', () => {
    const src = Object.assign(P.createPlan(content(), NOW), { status: 'archived', archivedAt: NOW, revision: 9, migratedFrom: 'training_plan/active' });
    const copy = P.duplicatePlan(src, 'abc', { seconds: 2000 });
    expect(copy.name).toBe('Copia de Plan antiguo');
    expect(copy.status).toBe('ready'); expect(copy.revision).toBe(1);
    expect(copy.sourcePlanId).toBe('abc');
    expect(copy.archivedAt).toBeUndefined(); expect(copy.migratedFrom).toBeUndefined();
    expect(copy.sessions.map(s => s.id)).not.toEqual(src.sessions.map(s => s.id));
    expect(copy.sessions.map(s => s.name)).toEqual(src.sessions.map(s => s.name));
    expect(P.validatePlan(copy)).toEqual([]);
  });

  it('modificar la copia no toca el original', () => {
    const src = P.createPlan(content(), NOW);
    const before = JSON.stringify(src);
    const copy = P.duplicatePlan(src, 'x', NOW);
    copy.sessions[0].exercises[0].sets = 99; copy.sessions[0].name = 'Cambiada'; copy.weeks = 1;
    expect(JSON.stringify(src)).toBe(before);
  });

  it('respeta el nombre indicado y el máximo de 80 caracteres', () => {
    const src = P.createPlan(Object.assign(content(), { name: 'x'.repeat(80) }), NOW);
    expect(P.duplicatePlan(src, 'a', NOW).name).toHaveLength(80);
    expect(P.duplicatePlan(src, 'a', NOW, 'Mi copia').name).toBe('Mi copia');
  });
});

describe('migración desde training_plan/active', () => {
  const legacy = () => Object.assign(content(), { updatedAt: 'ignorado' });

  it('conserva nombre, semanas, días, sesiones y prescripciones', () => {
    const plan = P.fromLegacy(legacy(), NOW);
    const src = content();
    expect(plan.name).toBe(src.name); expect(plan.weeks).toBe(src.weeks); expect(plan.activeDays).toEqual(src.activeDays);
    expect(plan.sessions.map(s => ({ day: s.day, name: s.name, exercises: s.exercises }))).toEqual(src.sessions.map(s => ({ day: s.day, name: s.name, exercises: s.exercises.map(legacyExercisePayload) })));
    expect(plan.status).toBe('ready'); expect(plan.revision).toBe(1); expect(plan.migratedFrom).toBe('training_plan/active');
    expect(P.validatePlan(plan)).toEqual([]);
  });

  it('es determinista: migrar dos veces produce el mismo contenido', () => {
    const a = P.fromLegacy(legacy(), NOW), b = P.fromLegacy(legacy(), NOW);
    expect(a).toEqual(b);
    expect(a.sessions.map(s => s.id)).toEqual(['s_legacy1', 's_legacy2']);
  });

  it('no modifica el documento antiguo', () => {
    const src = legacy(); const before = JSON.stringify(src);
    P.fromLegacy(src, NOW);
    expect(JSON.stringify(src)).toBe(before);
  });

  it('conserva objetivo, nivel y material del asistente si los hay', () => {
    const plan = P.fromLegacy(Object.assign(legacy(), { goal: 'fuerza', level: 2, equipment: ['barra'] }), NOW);
    expect([plan.goal, plan.level, plan.equipment]).toEqual(['fuerza', 2, ['barra']]);
  });

  it('tolera documentos antiguos incompletos', () => {
    [{}, { name: 'solo nombre' }, { sessions: [{ name: 'x' }] }, { weeks: 'tres', activeDays: null, sessions: null }].forEach(l => {
      const p = P.fromLegacy(l, NOW);
      expect(P.validatePlan(Object.assign({}, p, { sessions: p.sessions.map(s => Object.assign({}, s, { day: s.day || '?' })) }))).toEqual([]);
    });
  });
  it('el id fijo de la migración está definido', () => { expect(P.LEGACY_PLAN_ID).toBe('legacy-active'); });
});

describe('estados', () => {
  const plan = status => Object.assign(P.createPlan(content(), NOW), { status });

  it('transiciones permitidas', () => {
    expect(P.canDo(plan('ready'), 'archive')).toBe(true);
    expect(P.canDo(plan('ready'), 'trash')).toBe(true);
    expect(P.canDo(plan('ready'), 'restore')).toBe(false);
    expect(P.canDo(plan('ready'), 'purge')).toBe(false);          // el borrado definitivo solo desde la papelera
    expect(P.canDo(plan('archived'), 'restore')).toBe(true);
    expect(P.canDo(plan('archived'), 'purge')).toBe(false);
    expect(P.canDo(plan('trashed'), 'restore')).toBe(true);
    expect(P.canDo(plan('trashed'), 'purge')).toBe(true);
    expect(P.canDo(plan('trashed'), 'archive')).toBe(false);
    expect(P.canDo(null, 'archive')).toBe(false);
  });

  it('solo un plan disponible puede activarse', () => {
    expect(P.canActivate(plan('ready'))).toBe(true);
    expect(P.canActivate(plan('archived'))).toBe(false);
    expect(P.canActivate(plan('trashed'))).toBe(false);
    expect(P.canActivate(null)).toBe(false);
  });

  it('transition devuelve los campos a escribir y rechaza lo no permitido', () => {
    expect(P.transition(plan('ready'), 'archive', NOW)).toEqual({ status: 'archived', archivedAt: NOW, trashedAt: null, trashedFrom: null });
    expect(P.transition(plan('archived'), 'trash', NOW)).toEqual({ status: 'trashed', archivedAt: null, trashedAt: NOW, trashedFrom: 'archived' });
    expect(P.transition(plan('trashed'), 'restore', NOW)).toEqual({ status: 'ready', archivedAt: null, trashedAt: null, trashedFrom: null });
    expect(() => P.transition(plan('ready'), 'purge', NOW)).toThrow();
    expect(() => P.transition(plan('ready'), 'restore', NOW)).toThrow();
  });
});

describe('listado y plan activo', () => {
  const mk = (id, status, seconds, name) => Object.assign(P.createPlan(content(), { seconds }), { id, status, name: name || id, updatedAt: { seconds } });
  const plans = [mk('a', 'ready', 10), mk('b', 'ready', 30), mk('c', 'archived', 20), mk('d', 'trashed', 5), mk('e', 'ready', 20)];

  it('el plan activo va primero y el resto por fecha', () => {
    const g = P.groupPlans(plans, { activePlanId: 'a' });
    expect(g.ready.map(p => p.id)).toEqual(['a', 'b', 'e']);
    expect(g.archived.map(p => p.id)).toEqual(['c']);
    expect(g.trashed.map(p => p.id)).toEqual(['d']);
    expect(P.groupPlans(plans, null).ready.map(p => p.id)).toEqual(['b', 'e', 'a']);
  });

  it('cada plan está en un único grupo', () => {
    const g = P.groupPlans(plans, { activePlanId: 'b' });
    expect(g.ready.length + g.archived.length + g.trashed.length).toBe(plans.length);
  });

  it('resolveActive tolera punteros colgando', () => {
    expect(P.resolveActive(plans, { activePlanId: 'b' }).id).toBe('b');
    expect(P.resolveActive(plans, { activePlanId: 'c' })).toBeNull();      // archivado
    expect(P.resolveActive(plans, { activePlanId: 'd' })).toBeNull();      // en la papelera
    expect(P.resolveActive(plans, { activePlanId: 'zzz' })).toBeNull();    // inexistente
    expect(P.resolveActive(plans, { activePlanId: null })).toBeNull();
    expect(P.resolveActive(plans, null)).toBeNull();
    expect(P.resolveActive([], { activePlanId: 'a' })).toBeNull();
  });

  it('resumen de un plan', () => {
    const s = P.summarize(plans[0], items => items.length * 10);
    expect(s).toMatchObject({ sessions: 2, exercises: 2, days: 4, weeks: 6 });
    expect(s.avgMinutes).toBe(10);
    expect(P.summarize({ sessions: [], activeDays: [] }).avgMinutes).toBeNull();
  });
});

describe('concurrencia y ids', () => {
  it('la edición solo vale con la revisión con la que se abrió', () => {
    expect(P.checkRevision(3, 3)).toBe(true);
    expect(P.checkRevision(3, 4)).toBe(false);
    expect(P.checkRevision(undefined, 1)).toBe(false);
  });
  it('los ids generados no se repiten', () => {
    const ids = new Set(Array.from({ length: 2000 }, () => P.newSessionId()));
    expect(ids.size).toBe(2000);
    [...ids].forEach(id => expect(id).toMatch(/^s_[a-z0-9]{8}$/));
  });
});

describe('inicio programado', () => {
  const rd = (id, startDate, extra) => ({ id, status: 'ready', startDate, ...(extra || {}) });
  it('valida el formato de la fecha y que exista en el calendario', () => {
    expect(P.isDateKey('2026-11-02')).toBe(true);
    ['2026-02-30', '2/11/2026', '2026-1-2', '', null, 20261102].forEach(v => expect(P.isDateKey(v)).toBe(false));
  });
  it('normalizeContent conserva una fecha válida y descarta una inválida', () => {
    const base = { name: 'X', weeks: 4, activeDays: [true, false, false, false, false, false, false], sessions: [] };
    expect(P.normalizeContent({ ...base, startDate: '2026-11-02' }).startDate).toBe('2026-11-02');
    expect('startDate' in P.normalizeContent({ ...base, startDate: 'mañana' })).toBe(false);
    expect('startDate' in P.normalizeContent({ ...base, startDate: null })).toBe(false);
  });
  it('un duplicado no hereda la programación', () => {
    const src = { ...P.createPlan({ name: 'X', weeks: 4, activeDays: [true, false, false, false, false, false, false], sessions: [], startDate: '2026-11-02' }, 1) };
    expect(src.startDate).toBe('2026-11-02');
    expect('startDate' in P.duplicatePlan(src, 'src', 2)).toBe(false);
  });
  it('archivar o enviar a la papelera un plan programado quita la programación', () => {
    const NOW = 123, plain = { status: 'ready' };
    const scheduledPlan = { ...plain, startDate: '2026-11-02' };
    expect(P.transition(scheduledPlan, 'archive', NOW).startDate).toBeNull();
    expect(P.transition(scheduledPlan, 'trash', NOW).startDate).toBeNull();
    expect('startDate' in P.transition(plain, 'archive', NOW)).toBe(false);
  });
  it('validatePlan rechaza una fecha mal formada', () => {
    const ok = P.createPlan({ name: 'X', weeks: 4, activeDays: [true, false, false, false, false, false, false], sessions: [] }, 1);
    expect(P.validatePlan({ ...ok, startDate: '2026-11-02' })).toEqual([]);
    expect(P.validatePlan({ ...ok, startDate: null })).toEqual([]);
    expect(P.validatePlan({ ...ok, startDate: '02-11-2026' }).length).toBe(1);
  });
  it('dueSchedule: antes de la fecha no hace nada; el día de inicio activa el plan', () => {
    const plans = [rd('a', undefined), rd('b', '2026-11-02')];
    expect(P.dueSchedule(plans, { activePlanId: 'a' }, '2026-11-01')).toEqual({ apply: null, clear: [] });
    const r = P.dueSchedule(plans, { activePlanId: 'a' }, '2026-11-02');
    expect(r.apply.id).toBe('b'); expect(r.clear).toEqual([]);
  });
  it('dueSchedule: pasadas varias fechas gana la más reciente y consume las demás', () => {
    const plans = [rd('a', undefined), rd('b', '2026-11-02'), rd('c', '2026-11-09'), rd('d', '2026-12-01')];
    const r = P.dueSchedule(plans, { activePlanId: 'a' }, '2026-11-20');
    expect(r.apply.id).toBe('c'); expect(r.clear.map(p => p.id)).toEqual(['b']);
  });
  it('dueSchedule: si el plan ya es el activo solo se consume la programación', () => {
    const plans = [rd('a', '2026-11-02'), rd('b', undefined)];
    const r = P.dueSchedule(plans, { activePlanId: 'a' }, '2026-11-05');
    expect(r.apply).toBeNull(); expect(r.clear.map(p => p.id)).toEqual(['a']);
  });
  it('dueSchedule: si el activo tiene una fecha posterior a la del otro, no se cambia de plan', () => {
    const plans = [rd('a', '2026-11-09'), rd('b', '2026-11-02')];
    const r = P.dueSchedule(plans, { activePlanId: 'a' }, '2026-11-20');
    expect(r.apply).toBeNull(); expect(r.clear.map(p => p.id).sort()).toEqual(['a', 'b']);
  });
  it('dueSchedule ignora planes archivados o en la papelera', () => {
    const plans = [rd('a', undefined), rd('b', '2026-11-02', { status: 'archived' }), rd('c', '2026-11-02', { status: 'trashed' })];
    expect(P.dueSchedule(plans, { activePlanId: 'a' }, '2026-11-05')).toEqual({ apply: null, clear: [] });
  });
  it('planOnDate: rige el programado cuya fecha de inicio ya habrá llegado', () => {
    const plans = [rd('a', undefined), rd('b', '2026-11-02'), rd('c', '2026-12-01')];
    expect(P.planOnDate(plans, '2026-11-01')).toBeNull();
    expect(P.planOnDate(plans, '2026-11-02').id).toBe('b');
    expect(P.planOnDate(plans, '2026-12-15').id).toBe('c');
  });
});


describe('sessions[].mental[] (fase 2)', () => {
  const base = { name: 'P', weeks: 4, activeDays: [true, false, false, false, false, false, false], sessions: [{ id: 's_a', day: 'L', name: 'A', exercises: [] }] };
  it('una sesión antigua sin mental sigue igual y no gana el campo', () => {
    const out = P.normalizeContent(base);
    expect('mental' in out.sessions[0]).toBe(false);
    expect(P.validatePlan(P.createPlan(base, 0))).toEqual([]);
  });
  it('conserva mental aparte de exercises, sin duplicados ni ids inválidos, máximo 5', () => {
    const mental = [{ id: 'm05-x', contentVersion: 2 }, { id: 'm05-x' }, { id: 'a b' }, null, ...['c1', 'c2', 'c3', 'c4', 'c5', 'c6'].map(id => ({ id }))];
    const out = P.normalizeContent({ ...base, sessions: [{ ...base.sessions[0], mental }] });
    expect(out.sessions[0].mental.map(m => m.id)).toEqual(['m05-x', 'c1', 'c2', 'c3', 'c4']);
    expect(out.sessions[0].mental[0].contentVersion).toBe(2);
    expect(out.sessions[0].exercises).toEqual([]);
  });
  it('la validación rechaza más de 5 ejercicios mentales', () => {
    const plan = P.createPlan(base, 0);
    plan.sessions[0].mental = Array.from({ length: 6 }, (_, i) => ({ id: 'x' + i, contentVersion: 1 }));
    expect(P.validatePlan(plan).join()).toMatch(/mentales/);
  });
});

describe('ajuste semana a semana con el registro (fase 4)', () => {
  const C = require('../train-catalog-data.js');
  const X = require('../train-exercises.js');
  const catalog = X.createCatalog(C);
  const ctxBase = (plan, history, today, extra) => Object.assign({
    plan, sessionId: 's1', history, today,
    paramsFor: it => X.paramsForPlanItem(catalog, it),
    categoryOf: it => { const ex = catalog.byId.get(it.exerciseId); return ex ? ex.primaryCategoryId : null; }
  }, extra || {});
  const items = [
    { name: 'Calentamiento', exerciseId: 'calentamiento-articular', block: 'calentamiento', sets: 1, workSec: 600 },
    { name: 'Suspensiones', exerciseId: 'max-hang', block: 'fisico', sets: 5, workSec: 10, restSec: 180, weight: 10, rpeTarget: 8 },
    { name: 'Dominadas', exerciseId: 'dominada-estricta', block: 'fisico', sets: 3, reps: 5, restSec: 120, rpeTarget: 8 },
    { name: 'Pirámide', exerciseId: 'piramide-bloque', block: 'escalada', sets: 6, reps: 2, restSec: 180 }
  ];
  const plan = { id: 'p1', revision: 3, weeks: 5, startDate: '2026-11-02', sessions: [{ id: 's1', day: 'L', kind: 'fuerte', exercises: items }] };
  const sets = (n, o) => Array.from({ length: n }, (_, i) => Object.assign({ n: i + 1, rpe: 7, reps: 5, workSec: 10, weight: 0 }, o || {}));
  const log = (dateKey, ex, extra) => Object.assign({ dateKey, planId: 'p1', planRevision: 3, planSessionId: 's1', rpe: 7, feel: 'great', exercises: ex }, extra || {});
  const hangLog = (target, s) => ({ exerciseId: 'max-hang', target: Object.assign({ sets: 5, workSec: 10, weight: 10, rpeTarget: 8 }, target), sets: s });
  const pullLog = (target, s) => ({ exerciseId: 'dominada-estricta', target: Object.assign({ sets: 3, reps: 5, rpeTarget: 8 }, target), sets: s });
  const run = (history, today = '2026-11-09', extra) => P.progressSession(items, ctxBase(plan, history, today, extra));
  const by = (r, id) => r.items.find(i => i.exerciseId === id);

  it('sin registro de esa sesión no cambia nada', () => {
    const r = run([]);
    expect(r.changes).toHaveLength(0);
    expect(r.items).toEqual(items);
  });
  it('todo completado con margen: dedos +1 kg y una repetición más; calentamiento y pared no se tocan', () => {
    const r = run([log('2026-11-02', [hangLog({}, sets(5)), pullLog({}, sets(3))])]);
    expect(by(r, 'max-hang').weight).toBe(11);
    expect(by(r, 'dominada-estricta').reps).toBe(6);
    expect(by(r, 'calentamiento-articular')).toEqual(items[0]);
    expect(by(r, 'piramide-bloque')).toEqual(items[3]);
    expect(by(r, 'max-hang').adjust).toMatchObject({ dir: 'up' });
    expect(by(r, 'max-hang').adjust.text).toMatch(/^Sube 1 kg: la última vez completaste las 5 series con RPE 7\.$/);
  });
  it('se encadena: parte de lo registrado la última vez, no del plan', () => {
    const r = run([log('2026-11-02', [hangLog({}, sets(5))]), log('2026-11-09', [hangLog({ weight: 11 }, sets(5))])], '2026-11-16');
    expect(by(r, 'max-hang').weight).toBe(12);
  });
  it('RPE por encima del objetivo o «cansado»: se mantiene con lo de la última vez', () => {
    const r = run([log('2026-11-02', [hangLog({ weight: 11 }, sets(5, { rpe: 9 })), pullLog({ reps: 6 }, sets(3, { reps: 6 }))], { feel: 'bad' })]);
    expect(by(r, 'max-hang')).toMatchObject({ weight: 11, adjust: { dir: 'hold' } });
    expect(by(r, 'max-hang').adjust.text).toMatch(/RPE 9, por encima del objetivo \(8\)/);
    expect(by(r, 'dominada-estricta')).toMatchObject({ reps: 6, adjust: { dir: 'hold' } });
  });
  it('series sin completar, RPE 10 o dolor marcado: baja', () => {
    expect(by(run([log('2026-11-02', [hangLog({}, sets(3))])]), 'max-hang')).toMatchObject({ weight: 8, adjust: { dir: 'down' } });
    expect(by(run([log('2026-11-02', [pullLog({}, sets(3, { rpe: 10 }))])]), 'dominada-estricta')).toMatchObject({ reps: 4, adjust: { dir: 'down' } });
    const pain = run([log('2026-11-02', [hangLog({}, sets(5))], { pain: [{ zone: 'dedos', exerciseId: 'max-hang' }] })]);
    expect(by(pain, 'max-hang')).toMatchObject({ weight: 8 });
    expect(by(pain, 'max-hang').adjust.text).toMatch(/marcaste dolor/);
  });
  it('doble progresión: al máximo de repeticiones de la ficha sube carga y vuelve a las del plan', () => {
    const max = X.paramsForPlanItem(catalog, items[2]).find(p => p.key === 'reps').max;
    const r = run([log('2026-11-02', [pullLog({ reps: max }, sets(3, { reps: max }))])]);
    expect(by(r, 'dominada-estricta')).toMatchObject({ reps: 5, weight: 2.5 });
  });
  it('otro plan, otra revisión, un registro de hoy o de la semana de descarga no cuentan', () => {
    expect(run([log('2026-11-02', [hangLog({}, sets(5))], { planRevision: 2 })]).changes).toHaveLength(0);
    expect(run([log('2026-11-02', [hangLog({}, sets(5))], { planId: 'otro' })]).changes).toHaveLength(0);
    expect(run([log('2026-11-09', [hangLog({}, sets(5))])]).changes).toHaveLength(0);
    // semana 5 (2026-11-30) = descarga: al empezar la semana 6 se usa la de la semana 4
    const r = run([log('2026-11-23', [hangLog({ weight: 13 }, sets(5))]), log('2026-11-30', [hangLog({ weight: 13, sets: 3 }, sets(3))])], '2026-12-07');
    expect(by(r, 'max-hang')).toMatchObject({ weight: 14, adjust: { dir: 'up' } });
  });
  it('en la semana de descarga se parte de lo registrado pero no se sube', () => {
    const r = run([log('2026-11-23', [hangLog({ weight: 13 }, sets(5))])], '2026-11-30', { deload: true });
    expect(by(r, 'max-hang')).toMatchObject({ weight: 13, sets: 5, adjust: { dir: 'hold' } });
    expect(by(r, 'max-hang').adjust.text).toMatch(/descarga/);
  });
  it('tras más de 3 semanas sin hacerla: mismo nivel, sin subir', () => {
    const r = run([log('2026-11-02', [hangLog({ weight: 12 }, sets(5))])], '2026-12-07');
    expect(by(r, 'max-hang')).toMatchObject({ weight: 12, adjust: { dir: 'hold' } });
  });
  it('RPE 7 cuenta como margen aunque el objetivo de la ficha sea menor; sostenidos cortos de 1 en 1 s', () => {
    const its = [{ name: 'Extensores', exerciseId: 'extensores-muneca', block: 'fisico', sets: 4, reps: 15, rpeTarget: 4 }, { name: 'Bloqueo', exerciseId: 'bloqueo-isometrico', block: 'fisico', sets: 4, workSec: 5, rpeTarget: 7 }];
    const p2 = { ...plan, sessions: [{ id: 's1', day: 'L', kind: 'fuerte', exercises: its }] };
    const hist = [log('2026-11-02', [{ exerciseId: 'extensores-muneca', target: { sets: 4, reps: 15, rpeTarget: 4 }, sets: sets(4, { reps: 15 }) }, { exerciseId: 'bloqueo-isometrico', target: { sets: 4, workSec: 5 }, sets: sets(4, { workSec: 5 }) }])];
    const r = P.progressSession(its, ctxBase(p2, hist, '2026-11-09'));
    expect(r.items[0].adjust.dir).toBe('up');
    expect(r.items[1]).toMatchObject({ workSec: 6, adjust: { dir: 'up' } });
    const r8 = P.progressSession(its, ctxBase(p2, [log('2026-11-02', [{ exerciseId: 'extensores-muneca', target: { sets: 4, reps: 15, rpeTarget: 4 }, sets: sets(4, { reps: 15, rpe: 8 }) }])], '2026-11-09'));
    expect(r8.items[0].adjust.dir).toBe('hold');
  });
  it('los días de movilidad y flexibilidad no se ajustan', () => {
    const p2 = { ...plan, sessions: [{ ...plan.sessions[0], kind: 'movilidad' }] };
    expect(P.progressSession(items, ctxBase(p2, [log('2026-11-02', [hangLog({}, sets(5))])], '2026-11-09')).changes).toHaveLength(0);
  });
});
