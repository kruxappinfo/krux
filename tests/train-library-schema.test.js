// Biblioteca de ejercicios: campos opcionales (subcategoría, músculos, tipo, posiciones, imágenes empaquetadas,
// compatibilidad de clasificación y autoSelect). Una ficha antigua sin estos campos debe seguir siendo válida.
import { describe, it, expect } from 'vitest';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const X = require('../train-exercises.js');
const data = require('../train-catalog-data.js');
const catalog = X.createCatalog(data);
const clone = o => JSON.parse(JSON.stringify(o));
const base = () => { const e = clone(data.exercises.find(x => x.id === 'dominada-estricta')); delete e._index; return e; };
const errs = e => X.validateExercise(e, catalog);

describe('campos opcionales de la ficha', () => {
  it('una ficha sin campos nuevos (formato anterior) es válida', () => {
    const e = base();
    ['subcategoryId', 'exerciseType', 'muscles', 'intensityNote', 'compat', 'autoSelect', 'source'].forEach(k => delete e[k]);
    delete e.instructions.startPosition; delete e.instructions.endPosition;
    expect(errs(e)).toEqual([]);
  });
  it('valida músculos, tipo, subcategoría, posiciones y nota de intensidad', () => {
    const ok = Object.assign(base(), { exerciseType: 'fuerza', muscles: { primary: ['dorsal'], secondary: ['biceps'] }, intensityNote: 'Deja 1-2 repeticiones en reserva.' });
    expect(errs(ok)).toEqual([]);
    expect(errs(Object.assign(base(), { exerciseType: 'cardio' })).join()).toMatch(/exerciseType/);
    expect(errs(Object.assign(base(), { muscles: { primary: [] } })).join()).toMatch(/muscles.primary/);
    expect(errs(Object.assign(base(), { muscles: { primary: ['dorsal'], secondary: ['dorsal'] } })).join()).toMatch(/repetido/);
    expect(errs(Object.assign(base(), { muscles: { primary: ['bicepsss'] } })).join()).toMatch(/desconocido/);
    expect(errs(Object.assign(base(), { subcategoryId: 'no-existe' })).join()).toMatch(/subcategoría/);
    const e = base(); e.instructions.startPosition = 'x'.repeat(401);
    expect(errs(e).join()).toMatch(/startPosition/);
    expect(errs(Object.assign(base(), { autoSelect: 'no' })).join()).toMatch(/autoSelect/);
    expect(errs(Object.assign(base(), { source: 'web' })).join()).toMatch(/source/);
    expect(errs(Object.assign(base(), { compat: { categoryIds: ['nada'] } })).join()).toMatch(/compat/);
  });
  it('imágenes: solo rutas empaquetadas dentro de assets/train/ex y fases conocidas', () => {
    const img = o => Object.assign(base(), { media: { primaryMediaId: 'a', items: [Object.assign({ id: 'a', type: 'image', reviewStatus: 'pending', attribution: 'KRUX' }, o)] } });
    expect(errs(img({ assetPath: 'assets/train/ex/dominada-estricta.jpg', phase: 'principal' }))).toEqual([]);
    expect(errs(img({ assetPath: 'assets/train/ex/dominada-estricta.inicio.webp', phase: 'inicio' }))).toEqual([]);
    expect(errs(img({ assetPath: '../secretos.jpg' })).join()).toMatch(/assetPath/);
    expect(errs(img({ assetPath: 'https://x.com/a.jpg' })).join()).toMatch(/assetPath/);
    expect(errs(img({ assetPath: 'assets/train/ex/a.jpg', phase: 'lado' })).join()).toMatch(/phase/);
    expect(errs(img({})).join()).toMatch(/sin storagePath/);
  });
  it('verifiedMedia muestra una imagen empaquetada solo si está verificada', () => {
    const m = (st) => ({ media: { primaryMediaId: 'a', items: [{ id: 'a', type: 'image', reviewStatus: st, attribution: 'KRUX', assetPath: 'assets/train/ex/x.jpg' }] } });
    expect(X.verifiedMedia(m('verified')).length).toBe(1);
    expect(X.verifiedMedia(m('pending')).length).toBe(0);
  });
});

describe('clasificación lógica y autoSelect', () => {
  it('compat manda para los generadores; categoryIds para la biblioteca', () => {
    const e = { categoryIds: ['piernas'], primaryCategoryId: 'piernas', compat: { categoryIds: ['general'] } };
    expect(X.logicCategoryIds(e)).toEqual(['general']);
    expect(X.inLogicCategory(e, 'piernas')).toBe(false);
    expect(X.logicPrimaryCategory(e)).toBe('general');
    expect(X.logicCategoryIds({ categoryIds: ['core'] })).toEqual(['core']);
  });
  it('autoSelect: false excluye del generador del asistente', () => {
    const d = clone(data);
    const lowered = d.exercises.map(e => Object.assign(e, { autoSelect: false }));
    const cat = X.createCatalog(Object.assign(d, { exercises: lowered }));
    const p = X.recommendPlan(cat, { goal: 'general', level: 2, days: 3, minutes: 60, equipment: ['barra', 'multipresa'] });
    expect(p.sessions.length).toBe(0);
  });
  it('filtros por grupo muscular y tipo', () => {
    const d = clone(data);
    d.exercises.forEach(e => { delete e._index; });
    const t = d.exercises.find(e => e.id === 'dominada-estricta');
    Object.assign(t, { exerciseType: 'fuerza', muscles: { primary: ['dorsal'], secondary: ['biceps'] } });
    const cat = X.createCatalog(d);
    const ids = X.filterExercises(cat, { muscleGroups: ['espalda'] }).map(e => e.id);
    expect(ids).toContain('dominada-estricta');
    expect(X.filterExercises(cat, { exerciseTypes: ['fuerza'] }).map(e => e.id)).toContain('dominada-estricta');
    expect(X.muscleGroupsOf(t).sort()).toEqual(['brazos', 'espalda']);
  });
});

describe('datos de la biblioteca ampliada', () => {
  const NEW = ['remo-barra', 'remo-mancuerna', 'remo-polea', 'press-militar', 'fondos', 'extension-triceps', 'dragon-flag', 'plancha-lateral',
    'rueda-abdominal', 'peso-muerto-rumano', 'protraccion-escapular', 'movilidad-hombros', 'estabilidad-muneca', 'lanzamiento-balon', 'saltos-pliometricos',
    'flexibilidad-cadera', 'flexibilidad-isquios', 'flexibilidad-pecho-hombros', 'pie-alto-pared', 'caidas-progresivas'];
  it('todas las fichas tienen subcategoría, tipo, músculos, nota de intensidad y posiciones', () => {
    catalog.exercises.forEach(e => {
      expect(e.subcategoryId, e.id).toBeTruthy();
      expect(e.exerciseType, e.id).toBeTruthy();
      expect(e.muscles.primary.length, e.id).toBeGreaterThan(0);
      expect(e.intensityNote, e.id).toBeTruthy();
      expect(e.instructions.startPosition && e.instructions.endPosition, e.id).toBeTruthy();
    });
  });
  it('las fichas nuevas existen y no entran solas en los planes', () => {
    NEW.forEach(id => { expect(catalog.byId.get(id), id).toBeTruthy(); expect(catalog.byId.get(id).autoSelect, id).toBe(false); });
    catalog.exercises.filter(e => !NEW.includes(e.id)).forEach(e => expect(X.autoSelectable(e), e.id).toBe(true));
  });
  it('solo tienen imágenes registradas las fichas de los lotes P1 y P2; el resto queda vacío (se incorporan cuando existan)', () => {
    const con = catalog.exercises.filter(e => e.media.items.length);
    expect(con).toHaveLength(58);
    catalog.exercises.filter(e => !e.media.items.length).forEach(e => { expect(e.media.items, e.id).toEqual([]); expect(e.media.primaryMediaId, e.id).toBeNull(); });
    con.forEach(e => e.media.items.forEach(m => expect(m.assetPath, m.id).toMatch(/\.webp$/)));
  });
  it('las recolocadas conservan su clasificación anterior para los planes', () => {
    expect(catalog.byId.get('flexiones').primaryCategoryId).toBe('antagonistas');
    expect(X.logicCategoryIds(catalog.byId.get('flexiones'))).toEqual(['general']);
    expect(catalog.byId.get('face-pull').primaryCategoryId).toBe('prevencion');
    expect(X.logicCategoryIds(catalog.byId.get('face-pull'))).toEqual(['antagonistas']);
    expect(catalog.exercises.some(e => e.primaryCategoryId === 'general')).toBe(false);
  });
  it('los nombres de siempre siguen resolviendo a la misma ficha (planes guardados por nombre)', () => {
    ['Suspensión en regleta', 'Control del hombro', 'Trabajo escapular', 'Press de empuje', 'Peso muerto', 'Flexiones', 'Sentadilla']
      .forEach(n => expect(X.resolveByName(catalog, n), n).toBeTruthy());
    expect(X.resolveByName(catalog, 'Suspensiones en multipresa').id).toBe('suspension-regleta');
    expect(X.resolveByName(catalog, 'Y-T-W').id).toBe('control-hombro');
  });
});
