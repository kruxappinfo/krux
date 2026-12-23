// INC-01 · Barrera de edad: suspensiones, tracciones y colgados solo con edad válida de 18 o más (criterio interno de KRUX).
// Se ejecuta igual en la rama publicada y en la de desarrollo.
import { describe, it, expect, afterAll } from 'vitest';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const require = createRequire(import.meta.url);
const G = require('../train-age-gate.js');
const X = require('../train-exercises.js');
const R = require('../train-recommender.js');
const P = require('../train-profile.js');
const DATA = require('../train-catalog-data.js');
const catalog = X.createCatalog(DATA);

const SUSPENSIONS = ['suspension-pasiva', 'suspension-regleta', 'suspension-asistida', 'agarres-especificos'];
const PULLS = ['dominada-estricta', 'dominada-lastrada', 'dominada-asistida', 'dominada-explosiva', 'bloqueo-isometrico', 'remo-invertido',
  'toes-to-bar', 'elevacion-piernas', 'trabajo-escapular'];
const LOADED = ['max-hang', 'repeaters', 'suspension-lastrada', 'block-pull', 'campus-board', 'calentamiento-especifico'];
const ALL = [...SUSPENSIONS, ...PULLS, ...LOADED];
const byId = id => catalog.byId.get(id);
const item = id => ({ name: byId(id).name, exerciseId: id });

const now = new Date();
const ym = (years, monthShift = 0) => { const d = new Date(now.getFullYear() - years, now.getMonth() + monthShift, 1); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`; };
const as = v => G.setSource(() => v);
afterAll(() => G.setSource(null));

const UNKNOWN = [null, undefined, '', 'abc', '2000', '2000-13', '2000-00', 2000, {}, ym(-1), ym(3), ym(103)];
const MINORS = { '5 años': ym(5, -1), '16 años': ym(16, -1), '17 años': ym(17, -1), 'cumple 18 el mes que viene': ym(18, 1), 'cumple 18 este mes': ym(18, 0) };
const ADULTS = { '18 desde el mes pasado': ym(18, -1), '30 años': ym(30), '60 años': ym(60) };

describe('cálculo de la edad y fallo seguro', () => {
  it('fecha ausente, inválida, futura o imposible: edad desconocida y nada permitido', () => {
    UNKNOWN.forEach(v => { as(v); expect([v, G.age(), G.allowed()]).toEqual([v, null, false]); });
    G.setSource(() => { throw new Error('sin lectura'); });
    expect(G.allowed()).toBe(false);
    G.setSource(null);
    expect(G.allowed()).toBe(false);   // sin sesión ni fuente
  });
  it('en el mes del cumpleaños todavía no se cuentan los 18', () => {
    Object.entries(MINORS).forEach(([k, v]) => { as(v); expect([k, G.allowed()]).toEqual([k, false]); });
    Object.entries(ADULTS).forEach(([k, v]) => { as(v); expect([k, G.allowed()]).toEqual([k, true]); });
  });
  it('cambiar la fecha cambia el resultado en el acto, sin memoria', () => {
    as(ym(30)); expect(G.blocks(byId('dominada-estricta'))).toBe(false);
    as(ym(16)); expect(G.blocks(byId('dominada-estricta'))).toBe(true);
    as(null); expect(G.blocks(byId('dominada-estricta'))).toBe(true);
  });
});

describe('qué está restringido', () => {
  it('las 4 suspensiones, las 9 de tracción y colgado y las de dedos o campus; fondos no', () => {
    expect(SUSPENSIONS.length + PULLS.length).toBe(13);
    expect([...G.RESTRICTED_IDS].sort()).toEqual([...ALL].sort());
    ALL.forEach(id => { expect([id, G.isRestricted(byId(id))]).toEqual([id, true]); });
    expect(G.isRestricted(byId('fondos'))).toBe(false);
  });
  it('en todo el catálogo no hay más restringidas que esas, ni ninguna que pida barra o multipresa sin estarlo (salvo fondos)', () => {
    expect(catalog.exercises.filter(G.isRestricted).map(e => e.id).sort()).toEqual([...ALL].sort());
    catalog.exercises.filter(e => e.equipment.required.some(q => G.HANG_GEAR.includes(q))).forEach(e => {
      if (e.id !== 'fondos') expect(G.isRestricted(e)).toBe(true);
    });
  });
  it('ficha remota: nueva con barra, o una conocida que se quita el material, siguen restringidas', () => {
    as(ym(16));
    expect(G.blocks({ id: 'colgado-nuevo', equipment: { required: ['barra'] } })).toBe(true);
    expect(G.blocks({ id: 'regleta-nueva', equipment: { required: ['multipresa'] } })).toBe(true);
    const doc = Object.assign({}, byId('suspension-pasiva'), { contentVersion: 9, equipment: { required: ['peso-corporal'], optional: [], alternatives: [] } });
    expect(G.blocks(X.createCatalog({ ...DATA, exercises: DATA.exercises.map(e => (e.id === doc.id ? doc : e)) }).byId.get('suspension-pasiva'))).toBe(true);
  });
  it('planes antiguos en texto libre y nombres que apuntan a otra ficha', () => {
    ['Suspensiones en canto', 'Dominadas', 'Colgarse de la barra', 'Campus', 'Max hang 10 s', 'Toes to bar'].forEach(name => {
      expect([name, G.isRestrictedItem({ name }, catalog)]).toEqual([name, true]);
    });
    expect(G.isRestrictedItem({ name: 'Dominada estricta', exerciseId: 'plancha' }, catalog)).toBe(true);
    expect(G.isRestrictedItem({ name: 'Plancha', exerciseId: 'dominada-estricta' }, catalog)).toBe(true);
    ['Plancha', 'Trabajo escapular en suelo', 'Flexiones', 'Sentadilla'].forEach(name => expect([name, G.isRestrictedItem({ name }, catalog)]).toEqual([name, false]));
    expect(G.isRestrictedItem(item('fondos'), catalog)).toBe(false);
  });
});

describe('sesiones y generadores', () => {
  const items = [...ALL.map(item), item('plancha'), item('fondos')];
  it('filtrar una sesión o un borrador: menores y sin edad conservan solo lo permitido; adultos, todo', () => {
    [...Object.values(MINORS), null].forEach(v => { as(v); expect(G.filterItems(items, catalog).kept.map(i => i.exerciseId)).toEqual(['plancha', 'fondos']); });
    as(ym(30)); expect(G.filterItems(items, catalog).removed).toEqual([]);
  });
  it('el catálogo seguro no deja llegar a ellas por progresión, regresión ni alternativa', () => {
    as(ym(16));
    const safe = G.safeCatalog(catalog);
    ALL.forEach(id => { expect(safe.byId.get(id)).toBeUndefined(); expect(safe.exercises.some(e => e.id === id)).toBe(false); });
    catalog.exercises.forEach(e => ['progressions', 'regressions', 'alternatives', 'variants'].forEach(k => (e.relations[k] || []).forEach(r => {
      if (ALL.includes(r.exerciseId)) expect(safe.byId.get(r.exerciseId)).toBeUndefined();
    })));
    as(ym(30)); expect(G.safeCatalog(catalog)).toBe(catalog);
  });

  const EXPS = ['lt1', '1-2', '2-4', 'gt4'], FOCI = ['fuerza', 'potencia', 'resistencia', 'tecnica'];
  const equipment = ['multipresa', 'barra', 'pesas', 'maquinas', 'gomas', 'campus', 'rocodromo', 'anillas', 'peso-corporal', 'gimnasio'];
  const fingers = { mode: 'method', methodId: 'max', exerciseId: 'max-hang', items: [{ name: 'Suspensiones máximas', exerciseId: 'max-hang', sets: 3, workSec: 10, restSec: 180, weight: 0 }], notes: [] };
  const plans = () => {
    const out = [];
    EXPS.forEach(experience => FOCI.forEach(goalPrimary => [45, 90].forEach(minutesPerSession => {
      const profile = P.normalizeProfile({ status: 'completed', experience, goalPrimary, minutesPerSession, daysPerWeek: 4, modality: 'ambas', environment: 'roca',
        grades: { sport: { usualFrom: '6c', max: '7b', target: '7c' } } });
      const base = { catalog, X, profile, equipment, history: [], today: '2026-12-23', scales: P.SCALES, mentalItems: [],
        practices: [{ key: 'sport', label: 'Deportiva', env: 'roca', scale: 'sport', usual: '6c', max: '7b' }], assessment: { fingerLevel: 'alto' } };
      out.push(R.recommendPlan({ ...base, fingers }), R.recommend(base));
      out.push(X.recommendPlan(catalog, { level: 3, equipment, goal: goalPrimary, goals: [goalPrimary], days: 4, daysPerWeek: 4, minutes: minutesPerSession }));
    })));
    return JSON.stringify(out);
  };
  const found = text => ALL.filter(id => text.includes(`"exerciseId":"${id}"`));
  it('ningún plan ni recomendación incluye una restringida sin edad válida, con todo el material y nivel alto', () => {
    [...Object.values(MINORS), null].forEach(v => { as(v); expect(found(plans())).toEqual([]); });
  });
  it('la misma batería, con un adulto, sí las propone (la prueba anterior no pasa por vacía)', () => {
    as(ym(30)); const f = found(plans());
    expect(f).toContain('max-hang'); expect(f.length).toBeGreaterThan(2);
  });
});

describe('embudo de sesiones (openActiveSession)', () => {
  const SRC = readFileSync(new URL('../train-age-gate.js', import.meta.url), 'utf8');
  const world = birth => {
    const opened = [], toasts = [];
    const ctx = vm.createContext({ Date, Map, Set, Object, document: { addEventListener: () => {} }, addEventListener: () => {} });
    ctx.self = ctx;
    ctx.openActiveSession = () => opened.push(ctx.kruxTrainData.exercises.map(e => e.exerciseId));
    ctx.showToast = t => toasts.push(t);
    ctx.KruxLibrary = { catalog: () => catalog };
    vm.runInContext(SRC, ctx);
    ctx.KruxAgeGate.setSource(() => birth());
    return { ctx, opened, toasts, start: list => { ctx.kruxTrainData = { name: 's', exercises: list }; ctx.openActiveSession(); } };
  };
  it('quita lo restringido antes de abrir, no abre si no queda nada y no toca la lista original', () => {
    const w = world(() => ym(16));
    const list = [item('dominada-estricta'), item('plancha')];
    w.start(list); w.start([item('max-hang')]);
    expect(w.opened).toEqual([['plancha']]);
    expect(list).toHaveLength(2);
    expect(w.toasts.length).toBe(2);
  });
  it('un borrador o plan creado siendo adulto se vuelve a comprobar al abrirlo', () => {
    let birth = ym(30);
    const w = world(() => birth), draft = [item('dominada-estricta'), item('plancha')];
    w.start(draft); birth = ym(16); w.start(draft); birth = null; w.start(draft);
    expect(w.opened).toEqual([['dominada-estricta', 'plancha'], ['plancha'], ['plancha']]);
  });
  it('instalarlo dos veces no anida el filtro', () => {
    const w = world(() => ym(30));
    expect(w.ctx.KruxAgeGate.install()).toBe(false);
  });
});

describe('cableado (si se quita alguna conexión, falla)', () => {
  const read = f => readFileSync(new URL('../' + f, import.meta.url), 'utf8');
  it('index.html y el Service Worker cargan el módulo', () => {
    expect(read('index.html')).toMatch(/<script defer src="\.\/train-age-gate\.js\?v=\d+"><\/script>/);
    expect(read('sw.js')).toContain("'./train-age-gate.js'");
    expect(read('www/train-age-gate.js')).toBe(read('train-age-gate.js'));
  });
  // La rama de desarrollo lleva el motor de elegibilidad; la publicada filtra en los generadores y en la biblioteca
  const has = f => { try { read(f); return true; } catch (_) { return false; } };
  it('tests de dedos: la barrera se comprueba al pintar, al abrir, al empezar, al intentar y al guardar', () => {
    const s = read('train-coach-ui.js');
    ['if (testBlocked(kind)) { toast(ageMsg()', "function tkStart() {\n    if (!ageOk())", "function tkAttempt() {\n    if (!ageOk())",
      "['tk-hang', 'tk-load', 'tk-pull'].includes(view.type) && !ageOk()", '${testBlocked(kind) ?', "if (!ageOk()) return { mode: 'none'", 'KMD && ageOk()'].forEach(t => expect(s).toContain(t));
    expect(s.split('if (testBlocked(kind)) { toast(ageMsg()').length - 1).toBe(2);   // abrir y guardar
  });
  it('sesión libre: el borrador se marca al pintarlo y se filtra antes de empezar', () => {
    const s = read('train-free-ui.js');
    expect(s).toContain('draft.items.filter(it => !ageBlocked(it))');
    expect(s).toContain('JSON.stringify(exercises)');
    expect(s).toContain('ageBlocked(it) ? `<p class="fs-hint fs-blocked"');
  });
  it('selección y generación', () => {
    if (has('train-eligibility.js')) expect(read('train-eligibility.js')).toContain('cls.campus || AG.isRestricted(ex)');
    else {
      expect(read('train-library.js')).toContain('if (!AG || AG.blocks(ex))');
      expect(read('train-exercises.js')).toContain('!!AG && !AG.blocks(ex)');
      expect(read('train-recommender.js').split('const catalog = ageSafe(o.catalog);').length - 1).toBe(2);
    }
  });
});
