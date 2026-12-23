// Tests de nivel (train-tests.js) y su efecto en el plan del asistente (train-recommender.js · recommendPlan con fingers).
import { describe, it, expect } from 'vitest';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
// Barrera de edad (INC-01): estas pruebas describen a una persona adulta. Sin edad no se proponen suspensiones ni colgados.
require('../train-age-gate.js').setSource(() => '1990-05');
const T = require('../train-tests.js');
const X = require('../train-exercises.js');
const R = require('../train-recommender.js');
const P = require('../train-profile.js');
const catalog = X.createCatalog(require('../train-catalog-data.js'));

const TODAY = '2026-12-02';
const okScreen = { birthMonth: '1990-05', experience: 'gt4', painNow: false, limits: null, today: TODAY };
const hang = (seconds, edgeMm = 10, dateKey = TODAY) => ({ kind: 'hang-time', dateKey, edgeMm, source: 'test', seconds });
const load = (loadKg, bodyKg = 70, dateKey = TODAY) => ({ kind: 'max-load', dateKey, edgeMm: 15, source: 'test', loadKg, bodyKg });

describe('edad', () => {
  it('calcula la edad con mes y año y es prudente en el mes del cumpleaños', () => {
    expect(T.ageFrom('2008-11', TODAY)).toBe(18);
    expect(T.ageFrom('2008-12', TODAY)).toBe(17);
    expect(T.ageFrom('2009-01', TODAY)).toBe(17);
    expect(T.ageFrom('nada', TODAY)).toBeNull();
    expect(T.ageFrom('2000-13', TODAY)).toBeNull();
  });
});

describe('comprobación previa', () => {
  it('adulto con experiencia y sin molestias puede hacer los tests', () => {
    expect(T.screen(okScreen)).toMatchObject({ ok: true, age: 36, blockers: [] });
  });
  it('ya no bloquea nada: ni edad, ni experiencia, ni molestias declaradas (R12, 2026-12-04)', () => {
    for (const o of [{ birthMonth: '2010-01' }, { birthMonth: null }, { experience: 'lt1' }, { experience: null }, { painNow: true }, { painNow: null }, { limits: { items: ['dedos'] } }]) {
      expect(T.screen({ ...okScreen, ...o })).toMatchObject({ ok: true, blockers: [] });
    }
  });
});

describe('tests de tracción y flexibilidad (R13, R14)', () => {
  const pull = reps => ({ kind: 'pullups', dateKey: TODAY, source: 'test', reps });
  const flex = (footCm, heightCm) => ({ kind: 'foot-raise', dateKey: TODAY, source: 'manual', footCm, heightCm });   // antiguo
  const split = (spreadCm, heightCm) => ({ kind: 'leg-split', dateKey: TODAY, source: 'manual', spreadCm, heightCm });
  it('valida con las mismas restricciones que las reglas', () => {
    expect(T.validResult(pull(0))).toBe(true);
    expect(T.validResult(pull(7.5))).toBe(false);
    expect(T.validResult({ ...pull(8), edgeMm: 20 })).toBe(false);
    expect(T.validResult(flex(90, 175))).toBe(true);
    expect(T.validResult(flex(90, null))).toBe(false);
    expect(T.validResult({ ...flex(90, 175), seconds: 3 })).toBe(false);
    expect(T.validResult({ ...hang(20), edgeMm: undefined })).toBe(false);
    expect(T.toDoc(flex(90.4, 175.2))).toEqual({ schemaVersion: 1, kind: 'foot-raise', dateKey: TODAY, source: 'manual', footCm: 90, heightCm: 175 });
    expect(T.validResult(split(110, 175))).toBe(true);
    expect(T.validResult(split(5, 175))).toBe(false);
    expect(T.validResult({ ...split(110, 175), footCm: 90 })).toBe(false);
    expect(T.validResult({ ...flex(90, 175), spreadCm: 90 })).toBe(false);
    expect(T.toDoc(split(110.4, 175.2))).toEqual({ schemaVersion: 1, kind: 'leg-split', dateKey: TODAY, source: 'manual', spreadCm: 110, heightCm: 175 });
    expect(T.toDoc(pull(9))).toEqual({ schemaVersion: 1, kind: 'pullups', dateKey: TODAY, source: 'test', reps: 9 });
  });
  it('niveles con cortes propios y resumen para el plan', () => {
    const lv = rs => T.assessment(T.latest(rs, TODAY));
    expect(lv([pull(4)]).pull).toBe('baja');
    expect(lv([pull(5)]).pull).toBe('media');
    expect(lv([pull(12)]).pull).toBe('alta');
    expect(lv([flex(80, 175)]).flex).toBe('baja');
    expect(lv([flex(90, 175)]).flex).toBe('media');
    expect(lv([flex(115, 175)]).flex).toBe('alta');
    expect(lv([split(90, 175)]).flex).toBe('baja');
    expect(lv([split(110, 175)]).flex).toBe('media');
    expect(lv([split(140, 175)]).flex).toBe('alta');
    // el resultado más reciente de flexibilidad manda, sea del test antiguo o del nuevo
    expect(lv([{ ...flex(80, 175), dateKey: '2026-11-01' }, split(140, 175)]).flex).toBe('alta');
    expect(lv([pull(8)])).toMatchObject({ fingerLevel: null, flex: null });
    expect(lv([hang(30), load(35, 70)]).fingerLevel).toBe(3);
    expect(lv([hang(30)]).fingerLevel).toBe(1);
  });
});

describe('resultados', () => {
  it('valida y prepara documentos con las mismas restricciones que las reglas', () => {
    expect(T.validResult(hang(25))).toBe(true);
    expect(T.validResult(load(12.5))).toBe(true);
    expect(T.validResult({ ...hang(25), loadKg: 3 })).toBe(false);
    expect(T.validResult({ ...load(10), seconds: 5 })).toBe(false);
    expect(T.validResult(hang(0))).toBe(false);
    expect(T.validResult({ ...hang(20), edgeMm: 3 })).toBe(false);
    expect(T.validResult({ ...load(10), bodyKg: 10 })).toBe(false);
    expect(T.toDoc(load(12.3, 70.2))).toEqual({ schemaVersion: 1, kind: 'max-load', dateKey: TODAY, edgeMm: 15, source: 'test', loadKg: 12.5, bodyKg: 70 });
  });
  it('se queda con el último de cada tipo y marca si toca repetir (8 semanas)', () => {
    const l = T.latest([hang(20, 10, '2026-10-01'), hang(30, 10, '2026-11-20'), load(10, 70, '2026-11-20')], TODAY);
    expect(l.hang.seconds).toBe(30);
    expect(l.current).toBe(true);
    expect(T.latest([hang(20, 10, '2026-09-01')], TODAY).due).toBe(true);
  });
  it('el test de lastre solo se ofrece con un mínimo de tiempo colgado', () => {
    expect(T.canLoadTest(hang(8))).toBe(false);
    expect(T.canLoadTest(hang(12))).toBe(true);
  });
});

describe('diagnóstico y nivel', () => {
  const L = rs => T.latest(rs, TODAY);
  it('poco lastre → falta fuerza', () => {
    expect(T.diagnose(L([hang(50), load(10)])).need).toBe('fuerza');
  });
  it('poco tiempo en 10 mm → falta fuerza aunque no haya lastre', () => {
    expect(T.diagnose(L([hang(12)])).need).toBe('fuerza');
  });
  it('mucho lastre pero poco tiempo → falta resistencia', () => {
    expect(T.diagnose(L([hang(30), load(35)])).need).toBe('resistencia');
  });
  it('mucho lastre y mucho tiempo → equilibrio', () => {
    expect(T.diagnose(L([hang(60), load(35)])).need).toBe('equilibrio');
  });
  it('nivel por porcentaje de lastre; nunca «muy alto» automático', () => {
    expect(T.level(L([hang(20)]))).toBe('inicial');
    expect(T.level(L([load(5)]))).toBe('inicial');
    expect(T.level(L([load(14)]))).toBe('medio');
    expect(T.level(L([load(60)]))).toBe('alto');
  });
});

describe('bloque de dedos', () => {
  it('poca experiencia o molestias declaradas ya no quitan el bloque de dedos: decide el test', () => {
    expect(T.fingerBlock({ ...okScreen, experience: 'lt1', painNow: true, results: [hang(40)] }).mode).toBe('method');
  });
  it('sin tests queda pendiente', () => {
    expect(T.fingerBlock({ ...okScreen, results: [] }).mode).toBe('pending');
  });
  it('falta fuerza → máximas con carga de partida orientativa', () => {
    const b = T.fingerBlock({ ...okScreen, results: [hang(30), load(10)] });
    expect(b).toMatchObject({ mode: 'method', methodId: 'max', exerciseId: 'max-hang', weeks: 8, level: 'inicial' });
    expect(b.loadKg).toBe(-6);              // (70 + 10) × 0,8 − 70
    expect(b.notes.join(' ')).toMatch(/quitando unos 6 kg/);
  });
  it('falta resistencia con fuerza alta → intermitentes 7:3 y aviso de pérdida de fuerza', () => {
    const b = T.fingerBlock({ ...okScreen, results: [hang(30), load(35)] });
    expect(b).toMatchObject({ methodId: 'int', exerciseId: 'repeaters', level: 'alto' });
    expect(b.notes.join(' ')).toMatch(/perder algo de fuerza/);
    const items = T.planItems(b);
    expect(items.length).toBe(b.start.sets);
    expect(items[0]).toMatchObject({ workSec: 10, restSec: 5, sets: 4 });
  });
  it('equilibrio con objetivo resistencia → intermitentes; con otro objetivo → máximas', () => {
    expect(T.fingerBlock({ ...okScreen, goal: 'resistencia', results: [hang(60), load(35)] }).methodId).toBe('int');
    expect(T.fingerBlock({ ...okScreen, goal: 'grado', results: [hang(60), load(35)] }).methodId).toBe('max');
  });
  it('intermitentes exigen nivel medio: si no llega, fuerza primero', () => {
    // tiempo bajo en otro canto y lastre de nivel inicial: necesita fuerza
    expect(T.fingerBlock({ ...okScreen, goal: 'resistencia', results: [hang(60, 20), load(5)] }).methodId).toBe('max');
  });
});

describe('plan del asistente con el bloque de dedos', () => {
  const profile = P.normalizeProfile({
    status: 'completed', goalPrimary: 'fuerza', experience: 'gt4', daysPerWeek: 3, minutesPerSession: 75, modality: 'bloque', environment: 'rocodromo',
    equipment: ['multipresa', 'gimnasio'], grades: { boulder: { usualFrom: '6B', max: '7A', target: '7A' } }
  });
  const plan = fingers => R.recommendPlan({ catalog, X, profile, limits: null, equipment: P.catalogEquipment(profile), practices: [], fingers });
  const fingerIds = p => p.sessions.flatMap(s => s.exercises.filter(e => catalog.byId.get(e.exerciseId) && catalog.byId.get(e.exerciseId).primaryCategoryId === 'dedos').map(e => e.exerciseId));

  it('sin datos de tests el plan no cambia', () => {
    expect(plan(undefined)).toEqual(plan({ mode: 'pending' }));
  });
  it('«none» quita todo el trabajo de dedos', () => {
    const p = plan({ mode: 'none', text: 'menor de edad.' });
    expect(fingerIds(p)).toEqual([]);
    expect(p.notes.join(' ')).toMatch(/No incluimos suspensiones/);
  });
  it('«method» pone el método de los tests en 2 sesiones y nada más de dedos', () => {
    const b = T.fingerBlock({ ...okScreen, results: [hang(30), load(10)] });
    const p = plan({ ...b, items: T.planItems(b) });
    expect(fingerIds(p)).toEqual(['max-hang', 'max-hang']);
    expect(p.weeks).toBe(10);   // 2 ciclos de 4 semanas de carga + 1 de descarga
    const it = p.sessions.flatMap(s => s.exercises).find(e => e.exerciseId === 'max-hang');
    expect(it).toMatchObject({ sets: 2, workSec: 10, restSec: 180 });
    expect(p.notes.join(' ')).toMatch(/Repite los tests/);
  });
  it('sin multipresa avisa y no lo añade', () => {
    const b = T.fingerBlock({ ...okScreen, results: [hang(30), load(10)] });
    const p = R.recommendPlan({ catalog, X, profile, limits: null, equipment: ['barra'], practices: [], fingers: { ...b, items: T.planItems(b) } });
    expect(fingerIds(p)).not.toContain('max-hang');   // en barra puede quedar la suspensión pasiva, que no carga cantos
    expect(p.notes.join(' ')).toMatch(/multipresa/);
  });
});
