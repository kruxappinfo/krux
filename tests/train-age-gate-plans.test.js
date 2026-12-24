// INC-01 · Fecha de nacimiento (Firestore simulado) y planes guardados: solo identificadores, fallo seguro.
// Se ejecuta igual en la rama publicada y en la de desarrollo. La barrera se carga en un mundo aislado, como en la app.
import { describe, it, expect } from 'vitest';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const require = createRequire(import.meta.url);
const G = require('../train-age-gate.js');
const X = require('../train-exercises.js');
const DATA = require('../train-catalog-data.js');
const catalog = X.createCatalog(DATA);
const SRC = readFileSync(new URL('../train-age-gate.js', import.meta.url), 'utf8');

const now = new Date();
const ym = (years, shift = -1) => { const d = new Date(now.getFullYear() - years, now.getMonth() + shift, 1); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`; };
const it_ = (name, exerciseId) => ({ name, ...(exerciseId ? { exerciseId } : {}), sets: 3, reps: 5, workSec: 0, restSec: 30 });
const plan = (...exercises) => ({ name: 'P', sessions: [{ day: 'L', name: 'S', exercises }] });
const tick = () => new Promise(r => setTimeout(r, 0));

// Mundo con sesión, Firestore y almacén de planes simulados
function world({ uid = 'u1', stored = null, running = false } = {}) {
  const log = { opened: [], toasts: [], writes: [], listeners: [] };
  let auth = null, user = uid ? { uid } : null;
  const db = { value: stored, setError: null, setHangs: false };
  const snap = (meta = {}) => ({ exists: db.value != null, data: () => ({ birthMonth: db.value }), metadata: { hasPendingWrites: false, fromCache: false, ...meta } });
  const ref = {
    onSnapshot(opts, next, error) { expect(opts).toEqual({ includeMetadataChanges: true }); const l = { next, error, alive: true }; log.listeners.push(l); return () => { l.alive = false; }; },
    set(doc) { if (db.setHangs) return new Promise(() => {}); if (db.setError) return Promise.reject(db.setError); db.value = doc.birthMonth; return Promise.resolve(); },
    delete() { db.value = null; return Promise.resolve(); }
  };
  const firestore = () => ({ collection: () => ({ doc: () => ({ collection: () => ({ doc: () => ref }) }) }) });
  firestore.FieldValue = { serverTimestamp: () => 'ts' };
  const ctx = vm.createContext({ Date, Map, Set, Object, Array, Promise, document: { addEventListener: () => {} }, addEventListener: () => {} });
  ctx.self = ctx;
  ctx.firebase = { auth: () => ({ currentUser: user, onAuthStateChanged: fn => { auth = fn; } }), firestore };
  ctx.KruxLibrary = { catalog: () => catalog };
  ctx.KruxTrainSession = { isRunning: () => running };
  ctx.showToast = (t, _, o) => log.toasts.push(`${t} · ${(o && o.detail) || ''}`);
  ctx.openActiveSession = () => log.opened.push(((ctx.kruxTrainData || {}).exercises || []).map(e => e.exerciseId || e.name));
  ctx.openPlanEditor = () => 'abierto';
  const record = name => (...a) => { log.writes.push([name, ...a]); return Promise.resolve('escrito'); };
  ctx.KruxTrainStore = { savePlan: record('savePlan'), plans: { create: record('create'), update: record('update'), duplicate: record('duplicate') } };
  vm.runInContext(SRC, ctx);
  const gate = ctx.KruxAgeGate;
  const live = () => log.listeners.filter(l => l.alive);
  return {
    ctx, gate, log, db,
    login(id = uid) { user = id ? { uid: id } : null; auth(user); },
    emit(meta) { live().forEach(l => l.next(snap(meta))); },
    fail() { live().forEach(l => { l.alive = false; l.error(new Error('permission-denied')); }); },
    start(exercises) { ctx.kruxTrainData = exercises === undefined ? undefined : { name: 's', exercises }; ctx.openActiveSession(); }
  };
}
const ready = birth => { const w = world({ stored: birth }); w.login(); w.emit(); return w; };

describe('fecha de nacimiento: recuperación, fallos y falta de conexión', () => {
  it('antes de leerla, sin respuesta (sin conexión y sin caché) o sin documento: bloqueado', () => {
    const w = world({ stored: ym(30) });
    expect(w.gate.allowed()).toBe(false);
    w.login();
    expect(w.gate.allowed()).toBe(false);          // el oyente aún no ha respondido
    w.db.value = null; w.emit({ fromCache: true });
    expect([w.gate.age(), w.gate.allowed()]).toEqual([null, false]);
  });
  it('valor confirmado (del servidor o de la caché local): se aplica; un menor sigue bloqueado', () => {
    expect(ready(ym(30)).gate.allowed()).toBe(true);
    const w = world({ stored: ym(30) }); w.login(); w.emit({ fromCache: true });
    expect(w.gate.allowed()).toBe(true);
    expect(ready(ym(16)).gate.allowed()).toBe(false);
  });
  it('un dato corrupto guardado no se interpreta como mayoría de edad', () => {
    for (const bad of ['1990-13', '1990', '1990-05-01', 'abcd-ef', 199005, '', {}, ym(-2), '1800-05']) {
      expect([bad, ready(bad).gate.allowed()]).toEqual([bad, false]);
    }
  });
  it('escritura sin confirmar: nunca da acceso; el aviso dice que está pendiente', () => {
    const w = world(); w.login(); w.db.value = ym(30); w.emit({ hasPendingWrites: true });
    expect([w.gate.allowed(), w.gate.pendingMonth()]).toEqual([false, ym(30)]);
    expect(w.gate.message()).toContain('pendiente de confirmar');
    w.emit({ hasPendingWrites: false });
    expect([w.gate.allowed(), w.gate.pendingMonth()]).toEqual([true, null]);
  });
  it('escritura sin confirmar de un menor: quita el acceso al instante', () => {
    const w = ready(ym(30)); w.db.value = ym(16); w.emit({ hasPendingWrites: true });
    expect(w.gate.allowed()).toBe(false);
  });
  it('guardado rechazado: la promesa falla y no queda ninguna fecha', async () => {
    const w = world(); w.login(); w.emit();
    w.db.setError = new Error('permission-denied');
    await expect(w.gate.save(ym(30))).rejects.toThrow('permission-denied');
    expect(w.gate.allowed()).toBe(false);
  });
  it('guardado sin conexión: no responde y sigue bloqueado', async () => {
    const w = world(); w.login(); w.emit(); w.db.setHangs = true;
    let done = false; w.gate.save(ym(30)).then(() => { done = true; });
    await tick();
    expect([done, w.gate.allowed()]).toEqual([false, false]);
  });
  it('si la lectura falla se bloquea, y al volver a guardar se recupera el oyente', async () => {
    const w = ready(ym(30));
    w.fail();
    expect(w.gate.allowed()).toBe(false);
    await w.gate.save(ym(30)); w.emit();
    expect(w.gate.allowed()).toBe(true);
  });
  it('cerrar sesión o cambiar de cuenta borra la fecha; volver a entrar exige leerla otra vez', () => {
    const w = ready(ym(30));
    w.login(null); expect(w.gate.allowed()).toBe(false);
    w.login('u2'); expect(w.gate.allowed()).toBe(false);
    w.db.value = null; w.emit(); expect(w.gate.allowed()).toBe(false);
    w.login('u1'); expect(w.gate.allowed()).toBe(false);
    w.db.value = ym(30); w.emit(); expect(w.gate.allowed()).toBe(true);
  });
  it('fecha inválida o sin cuenta: no se escribe', async () => {
    const w = world(); w.login();
    for (const bad of ['', '2000', '2000-13', ym(3), ym(120), null]) expect(await w.gate.save(bad)).toBe(false);
    w.login(null);
    expect(await w.gate.save(ym(30))).toBe(false);
    expect(w.db.value).toBeNull();
  });
});

// Formatos de plan y contenido que se ha podido guardar en algún momento
const LEGACY = {
  'documento antiguo training_plan/active (solo nombres)': { sessions: [{ day: 'L', name: 'S', exercises: [{ name: 'Dominadas', sets: 3, reps: 5 }] }] },
  'nombres inocentes sin identificador': plan(it_('Plancha')),
  'identificador que no está en el catálogo': plan(it_('Plancha', 'ejercicio-borrado')),
  'identificador que no es texto': plan({ name: 'Plancha', exerciseId: 123 }),
  'ejercicio como cadena': plan('Plancha'),
  'ejercicio nulo': plan(null),
  'superserie agrupada': plan({ name: 'Superserie', exercises: [it_('Plancha', 'plancha')] }),
  'sesiones como mapa': { sessions: { L: { exercises: [] } } },
  'ejercicios como mapa': { sessions: [{ exercises: { 0: it_('Plancha', 'plancha') } }] },
  'sesión que no es un objeto': { sessions: ['lunes'] },
  'ejercicios en la raíz': { name: 'P', exercises: [it_('Plancha', 'plancha')] },
  'formato por días': { name: 'P', days: { L: [] } },
  'no es un plan': null
};

describe('planes antiguos y contenido que no se puede interpretar', () => {
  it('sin fecha o menor: ninguno pasa por válido; adulto: sin cambios', () => {
    for (const [label, p] of Object.entries(LEGACY)) {
      for (const birth of [null, ym(16)]) expect([label, ready(birth).gate.checkPlan(p, catalog).ok]).toEqual([label, false]);
      expect([label, ready(ym(30)).gate.checkPlan(p, catalog).ok]).toEqual([label, true]);
    }
  });
  it('los identificadores restringidos se encuentran en cualquier sesión, con el nombre que sea', () => {
    const w = ready(null);
    for (const id of G.RESTRICTED_IDS) {
      const p = { sessions: [{ exercises: [it_('Plancha', 'plancha')] }, { exercises: [it_('Estiramiento suave', id)] }] };
      expect([id, w.gate.checkPlan(p, catalog).restricted]).toEqual([id, 1]);
    }
  });
  it('nombres engañosos: el nombre no bloquea un identificador permitido ni libera uno restringido', () => {
    const w = ready(ym(16));
    expect(w.gate.checkPlan(plan(it_('Dominadas en regleta', 'plancha')), catalog).ok).toBe(true);
    expect(w.gate.checkPlan(plan(it_('Plancha', 'max-hang')), catalog).ok).toBe(false);
  });
  it('variantes, progresiones, regresiones y alternativas: lo restringido lo es por su propio identificador', () => {
    const w = ready(ym(16));
    let seen = 0;
    G.RESTRICTED_IDS.forEach(id => ['variants', 'progressions', 'regressions', 'alternatives'].forEach(k => (catalog.byId.get(id).relations[k] || []).forEach(r => {
      const target = catalog.byId.get(r.exerciseId);
      const hang = G.isRestricted(target);
      expect([r.exerciseId, w.gate.classify(it_('x', r.exerciseId), catalog)]).toEqual([r.exerciseId, hang ? 'restricted' : 'ok']);
      if (!hang) expect((target.equipment.required || []).some(g => G.HANG_GEAR.includes(g)) && r.exerciseId !== 'fondos').toBe(false);
      seen++;
    })));
    expect(seen).toBeGreaterThan(10);
  });
  it('sin catálogo cargado nada se da por comprobado, salvo fondos; lo restringido sigue siéndolo', () => {
    const w = ready(null);
    expect(w.gate.classify(it_('Plancha', 'plancha'), null)).toBe('unknown');
    expect(w.gate.classify(it_('x', 'max-hang'), null)).toBe('restricted');
    expect(w.gate.classify(it_('Fondos', 'fondos'), null)).toBe('ok');
  });
  it('una ficha sin declarar material no se da por segura', () => {
    const w = ready(null), odd = { byId: new Map([['raro', { id: 'raro' }]]) };
    expect(w.gate.classify(it_('x', 'raro'), odd)).toBe('unknown');
    expect(w.gate.blocks({ id: 'raro' })).toBe(true);
  });
});

describe('iniciar una sesión', () => {
  it('con un ejercicio sin identificar no empieza ninguna parte', () => {
    const w = ready(null);
    w.start([it_('Plancha', 'plancha'), it_('Dominadas')]);
    expect(w.log.opened).toEqual([]);
    expect(w.log.toasts[0]).toContain('no puede identificar');
  });
  it('contenido que no es una lista, o sin datos: no empieza', () => {
    const w = ready(ym(16));
    for (const bad of [undefined, null, {}, 'x', { 0: it_('x', 'max-hang') }]) w.start(bad);
    expect(w.log.opened).toEqual([]);
  });
  it('con una sesión ya en curso se puede volver a ella', () => {
    const w = world({ running: true }); w.login(); w.start(undefined);
    expect(w.log.opened).toEqual([[]]);
  });
  it('adulto: un plan antiguo solo con nombres se abre como siempre', () => {
    const w = ready(ym(30));
    w.start([it_('Dominadas'), it_('Plancha')]);
    expect(w.log.opened).toEqual([['Dominadas', 'Plancha']]);
  });
});

describe('guardar, duplicar y abrir en el editor', () => {
  const bad = plan(it_('Dominada estricta', 'dominada-estricta')), noId = plan(it_('Plancha')), good = plan(it_('Plancha', 'plancha'));
  it('no se escribe un plan bloqueado y cada operación devuelve su valor de fallo', async () => {
    const w = ready(null), S = w.ctx.KruxTrainStore;
    w.ctx.kruxPlans = [{ id: 'b', ...bad }, { id: 'n', ...noId }];
    for (const p of [bad, noId]) {
      expect(await S.savePlan(p)).toBe(false);
      expect(await S.plans.create(p)).toBeNull();
      expect(await S.plans.update('id', p, 1)).toBeNull();
    }
    for (const id of ['b', 'n', 'no-existe']) expect(await S.plans.duplicate(id)).toBeNull();
    expect(w.log.writes).toEqual([]);
    expect(w.log.toasts.every(t => t.startsWith('No se ha guardado el plan'))).toBe(true);
  });
  it('un plan comprobable, un cambio sin ejercicios o cualquier plan de un adulto se guardan', async () => {
    const w = ready(null), S = w.ctx.KruxTrainStore;
    await S.savePlan(good); await S.plans.create(good); await S.plans.update('id', { name: 'Otro nombre' }, 1);
    expect(w.log.writes.map(x => x[0])).toEqual(['savePlan', 'create', 'update']);
    const a = ready(ym(30));
    await a.ctx.KruxTrainStore.plans.update('id', bad, 1);
    expect(a.log.writes).toHaveLength(1);
  });
  it('abrir un plan bloqueado avisa sin impedir corregirlo ni modificarlo', () => {
    const w = ready(ym(16));
    const stored = { id: 'b', ...bad }, copy = JSON.stringify(stored);
    w.ctx.kruxPlans = [stored]; w.ctx.kruxActivePlan = stored;
    for (const opts of [{ planId: 'b' }, { edit: true }, { draft: bad }]) expect(w.ctx.openPlanEditor(opts)).toBe('abierto');
    expect(w.log.toasts).toHaveLength(3);
    expect(JSON.stringify(stored)).toBe(copy);
  });
  it('instalar otra vez no anida los controles', async () => {
    const w = ready(null);
    w.gate.install(); w.gate.install();
    await w.ctx.KruxTrainStore.plans.create(noId);
    expect(w.log.toasts).toHaveLength(1);
  });
});

describe('enlace de planes antiguos por nombre', () => {
  const run = birth => { G.setSource(() => birth); const item = { name: 'Plancha' }; X.linkPlanItem(catalog, item); G.setSource(null); return item.exerciseId; };
  it('no convierte en comprobable un plan si no consta la mayoría de edad', () => {
    for (const birth of [null, 'abc', ym(16)]) expect(run(birth)).toBeUndefined();
  });
  it('para un adulto el enlace sigue igual', () => { expect(run(ym(30))).toBe('plancha'); });
});

describe('cableado de la interfaz', () => {
  const read = f => readFileSync(new URL('../' + f, import.meta.url), 'utf8');
  it('sesión libre: un borrador con un ejercicio sin identificar no empieza', () => {
    expect(read('train-free-ui.js')).toContain('if (draft.items.some(noId)) {');
  });
  it('la barrera no lee nombres de ejercicio', () => {
    expect(SRC).not.toMatch(/item\.name|it\.name|byName\.get|TEXT\.test/);
  });
});
