// Pruebas del recomendador de Entrena («Para ti»): seguridad, compatibilidad, recuperación e historial (lógica pura).
import { describe, it, expect } from 'vitest';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
// Barrera de edad (INC-01): estas pruebas describen a una persona adulta. Sin edad no se proponen suspensiones ni colgados.
require('../train-age-gate.js').setSource(() => '1990-05');
const X = require('../train-exercises.js');
const R = require('../train-recommender.js');
const P = require('../train-profile.js');
const catalog = X.createCatalog(require('../train-catalog-data.js'));
const MENTAL = [{ id: 'm05-respiracion-ante-el-miedo', title: 'Respiración ante el miedo', minutes: 3 }, { id: 'p01-inventario-de-fortalezas', title: 'Inventario de fortalezas', minutes: 8 }];

const prof = (o = {}) => P.normalizeProfile({
  status: 'completed', goalPrimary: 'grado', experience: '2-4', daysPerWeek: 3, minutesPerSession: 60, modality: 'ambas', environment: 'ambos',
  rockFrequency: 1, equipment: ['multipresa', 'gimnasio', 'bandas'], grades: { sport: { usualFrom: '6a', max: '6b', target: '6c' }, boulder: { usualFrom: '6A', max: '6B', target: '7A' } }, ...o
});
const rec = (o = {}) => {
  const profile = o.profile || prof();
  return R.recommend({ catalog, X, profile, limits: o.limits || null, history: o.history || [], today: '2026-11-02', equipment: P.catalogEquipment(profile), mental: o.mental, mentalItems: MENTAL });
};
const names = r => r.items.filter(i => i.kind === 'session').flatMap(i => i.session.exercises.map(e => e.name));
const exOf = name => catalog.exercises.find(e => e.name === name);
const entry = (dateKey, rpe, extra = {}) => ({ dateKey, sessionName: 'Sesión', rpe, exercises: [], ...extra });

describe('seguridad: las limitaciones son filtros obligatorios', () => {
  ['dedos', 'hombros', 'codos', 'munecas', 'espalda', 'rodillas'].forEach(zone => {
    it(`con «${zone}» no se recomienda nada que cargue esa zona (en ningún objetivo ni nivel)`, () => {
      ['grado', 'fuerza', 'resistencia', 'tecnica', 'competicion', 'forma'].forEach(goal => ['lt1', '2-4', 'gt4'].forEach(experience => {
        const r = rec({ profile: prof({ goalPrimary: goal, experience }), limits: { items: [zone] } });
        names(r).forEach(n => expect(R.loadsZone(zone, exOf(n)), `${zone}/${goal}/${experience}: ${n}`).toBe(false));
      }));
    });
  });
  it('varias limitaciones se suman', () => {
    const r = rec({ limits: { items: ['dedos', 'hombros', 'codos'] } });
    names(r).forEach(n => ['dedos', 'hombros', 'codos'].forEach(z => expect(R.loadsZone(z, exOf(n))).toBe(false)));
  });
  it('lo que se agarra con las manos (barra, pesas, gomas, poleas) cuenta como carga de dedos, codos y muñecas', () => {
    const jalon = exOf('Jalón en polea');
    ['dedos', 'codos', 'munecas'].forEach(z => expect(R.loadsZone(z, jalon), z).toBe(true));
    expect(names(rec({ limits: { items: ['dedos'] } }))).not.toContain('Jalón en polea');
  });
  it('un ejercicio sin datos de zona no se da por seguro', () => {
    expect(R.loadsZone('dedos', { bodyAreas: [], movementPatterns: [], equipment: { required: [] } })).toBe(true);
  });
  it('«otra» limitación no se puede comprobar: ninguna propuesta se presenta como segura', () => {
    const r = rec({ limits: { items: ['otra'], other: 'cuello' } });
    expect(r.items.length).toBeGreaterThan(0);
    r.items.filter(i => i.kind === 'session').forEach(i => { expect(i.safety.state).toBe('unverified'); expect(i.safety.text).toContain('cuello'); expect(i.safety.text).toContain('no podemos comprobar'); });
  });
  it('sin limitaciones se recuerda el botón «Me duele» (ya no hay formulario de lesiones)', () => {
    rec().items.forEach(i => expect(['unknown', 'mental']).toContain(i.safety.state));
    expect(rec().items.find(i => i.kind === 'session').safety.text).toContain('Me duele');
  });
  it('el dolor marcado en una sesión protege la zona 7 días (R16)', () => {
    const hist = [entry('2026-11-01', 7, { pain: [{ zone: 'dedos', name: 'Suspensiones' }] })];
    const r = rec({ history: hist });
    const sess = r.items.filter(i => i.kind === 'session');
    expect(sess.length).toBeGreaterThan(0);
    sess.forEach(i => {
      expect(i.safety.state).toBe('filtered');
      expect(i.safety.text).toMatch(/Marcaste dolor en dedos o poleas \(ayer\)/);
      i.session.exercises.forEach(e => { const ex = catalog.byId.get(e.exerciseId); if (ex) expect(R.loadsZone('dedos', ex)).toBe(false); });
    });
    // Pasados 7 días ya no se filtra
    const old = rec({ history: [entry('2026-10-25', 7, { pain: [{ zone: 'dedos' }] })] });
    old.items.filter(i => i.kind === 'session').forEach(i => expect(i.safety.state).toBe('unknown'));
  });
  it('si no queda nada compatible se dice y no se inventa una sesión', () => {
    const r = rec({ profile: prof({ environment: 'roca', equipment: ['ninguno'], experience: 'lt1' }), limits: { items: ['dedos', 'hombros', 'codos', 'munecas', 'espalda', 'rodillas'] } });
    expect(r.items.filter(i => i.kind === 'session')).toHaveLength(0);
    expect(r.empty).toContain('no hay entrenamientos compatibles');
  });
});

describe('compatibilidad: nivel, material y tiempo', () => {
  it('un principiante no recibe ejercicios de nivel mínimo superior ni de exigencia alta', () => {
    const r = rec({ profile: prof({ experience: 'lt1', goalPrimary: 'fuerza' }) });
    names(r).forEach(n => { expect(exOf(n).safety.minLevel).toBe(1); expect(exOf(n).physicalDemand).toBeLessThanOrEqual(2); });
  });
  it('solo usa material que la persona tiene (peso corporal siempre cuenta)', () => {
    const profile = prof({ environment: 'roca', equipment: ['bandas'] });
    const have = P.catalogEquipment(profile).concat('peso-corporal');
    names(rec({ profile })).forEach(n => exOf(n).equipment.required.forEach(id => expect(have.includes(id) || exOf(n).equipment.alternatives.some(a => have.includes(a))).toBe(true)));
  });
  it('cabe en el tiempo disponible', () => {
    const r = rec({ profile: prof({ minutesPerSession: 30 }) });
    r.items.filter(i => i.kind === 'session').forEach(i => expect(i.minutes).toBeLessThanOrEqual(30));
  });
  it('el objetivo cambia el enfoque', () => {
    const focus = (goal, experience) => rec({ profile: prof({ goalPrimary: goal, experience }) }).items.find(i => i.kind === 'session').focus;
    expect(focus('tecnica', '2-4')).toBe('tecnica');
    expect(focus('resistencia', '2-4')).toBe('resistencia');
    expect(['dedos', 'traccion', 'general']).toContain(focus('fuerza', '2-4'));
    expect(focus('forma', '2-4')).toBe('general');
  });
  it('cada propuesta trae los datos que se muestran', () => {
    rec().items.forEach(i => ['title', 'objective', 'minutes', 'level', 'demand', 'equipment', 'reason', 'safety'].forEach(k => expect(i[k], k).toBeDefined()));
    expect(rec().items[0].session.exercises.every(e => e.name && e.sets >= 1)).toBe(true);
  });
  it('la explicación cita datos del perfil, no frases genéricas', () => {
    const t = rec({ profile: prof({ minutesPerSession: 45, goalPrimary: 'tecnica' }) }).items[0].reason;
    expect(t).toContain('mejorar tu técnica'); expect(t).toContain('45');
  });
});

describe('historial y recuperación', () => {
  it('sin historial usa el perfil y lo dice', () => {
    const r = rec();
    expect(r.note).toContain('Aún no tienes sesiones registradas'); expect(r.context.sessions).toBe(0);
  });
  it('tras una sesión intensa ayer propone una sesión suave, sin ejercicios de exigencia alta', () => {
    const r = rec({ history: [entry('2026-11-01', 9)] });
    const s = r.items.filter(i => i.kind === 'session');
    expect(s).toHaveLength(1); expect(s[0].soft).toBe(true); expect(s[0].title).toContain('suave');
    expect(s[0].reason).toContain('ayer'); expect(s[0].reason).toContain('RPE 9');
    names(r).forEach(n => expect(exOf(n).physicalDemand).toBe(1));
  });
  it('dos días seguidos entrenando también activa la recuperación', () => {
    expect(rec({ history: [entry('2026-11-01', 6), entry('2026-10-31', 6)] }).items[0].soft).toBe(true);
  });
  it('con la frecuencia semanal cumplida propone algo suave', () => {
    const r = rec({ history: [entry('2026-10-31', 5), entry('2026-10-29', 5), entry('2026-10-27', 5)] });
    expect(r.items[0].soft).toBe(true); expect(r.items[0].reason).toContain('3 sesiones');
  });
  it('si la última sesión fue hace días y cómoda no se fuerza la recuperación', () => {
    expect(rec({ history: [entry('2026-10-28', 5)] }).items[0].soft).toBe(false);
  });
  it('el enfoque va hacia lo menos trabajado en las dos últimas semanas', () => {
    const tecnica = catalog.exercises.find(e => e.primaryCategoryId === 'tecnica');
    const h = [entry('2026-10-27', 5, { exercises: [{ name: tecnica.name, exerciseId: tecnica.id, sets: [] }] })];
    expect(rec({ history: h }).items.find(i => i.kind === 'session').focus).not.toBe('tecnica');
  });
  it('no repite los ejercicios de los últimos días si hay alternativas', () => {
    const first = rec().items[0].session.exercises.map(e => e.name);
    const ex = first.map(n => ({ name: n, exerciseId: exOf(n).id, sets: [] }));
    const again = rec({ history: [entry('2026-10-30', 5, { exercises: ex })] }).items[0].session.exercises.map(e => e.name);
    expect(again.filter(n => !first.includes(n)).length).toBeGreaterThan(0);
  });
  it('nunca sube la intensidad: lastre, RPE y series de dedos no superan las del catálogo (el volumen solo rellena el tiempo)', () => {
    rec({ history: [entry('2026-10-25', 3), entry('2026-10-22', 3), entry('2026-10-20', 3)] }).items.filter(i => i.kind === 'session').forEach(i => i.session.exercises.forEach(it => {
      const ex = exOf(it.name), base = X.planItemFromExercise(ex);
      const maxSets = (ex.prescriptionSchema.find(p => p.param === 'sets') || {}).max || base.sets;
      expect(it.weight).toBeLessThanOrEqual(base.weight);
      expect(it.rpeTarget).toBeLessThanOrEqual(base.rpeTarget);
      expect(it.sets).toBeLessThanOrEqual(maxSets);
      if (X.inLogicCategory(ex, 'dedos')) expect(it.sets, it.name).toBeLessThanOrEqual(base.sets);
      else if (it.block === 'fisico') expect(it.sets, it.name).toBeLessThanOrEqual(base.sets + 1);
    }));
  });
  it('sesiones cómodas recientes: solo se sugiere, no se aplica', () => {
    const r = rec({ history: [entry('2026-10-25', 4), entry('2026-10-22', 5), entry('2026-10-20', 4)] });
    expect(r.note).toContain('Lumo no lo hace automáticamente');
  });
  it('ignora registros de ejemplo y fechas futuras o inválidas', () => {
    const r = rec({ history: [entry('2026-11-01', 9, { demo: true }), entry('2026-11-20', 9), entry('mal', 9)] });
    expect(r.context.sessions).toBe(0); expect(r.items[0].soft).toBe(false);
  });
});

describe('confianza y miedo a caer (evaluación mental)', () => {
  it('sin evaluación mental no se recomienda nada mental', () => {
    expect(rec().items.some(i => i.kind === 'mental')).toBe(false);
    expect(rec({ mental: { answers: { fear: 'skip', confidence: 'unknown' } } }).items.some(i => i.kind === 'mental')).toBe(false);
  });
  it('miedo alto → práctica de respiración, citando la respuesta', () => {
    const m = rec({ mental: { answers: { fear: 4 } } }).items.find(i => i.kind === 'mental');
    expect(m.mentalId).toBe('m05-respiracion-ante-el-miedo'); expect(m.reason).toContain('4 de 5'); expect(m.safety.text).toContain('no sustituye');
  });
  it('poca confianza → inventario de fortalezas', () => {
    expect(rec({ mental: { answers: { confidence: 2 } } }).items.find(i => i.kind === 'mental').mentalId).toBe('p01-inventario-de-fortalezas');
  });
  it('respuestas moderadas no generan recomendación', () => {
    expect(rec({ mental: { answers: { fear: 3, confidence: 3 } } }).items.some(i => i.kind === 'mental')).toBe(false);
  });
});

describe('grados por entorno y disponibilidad para escalar', () => {
  const practices = (profile) => P.practices(profile).map(pr => { const g = P.gradesFor(profile, pr.env, pr.scale) || {}; return { key: pr.key, label: pr.label, env: pr.env, scale: pr.scale, usual: g.usualFrom, max: g.max }; });
  const run = (profile, limits) => R.recommend({ catalog, X, profile, practices: practices(profile), limits: limits || null, history: [], today: '2026-11-02', equipment: P.catalogEquipment(profile), mentalItems: MENTAL });
  it('el grado se toma de la modalidad y entorno de la sesión, sin convertir entre roca y rocódromo', () => {
    expect(R.gradeLevel('sport', '5c')).toBe(1);
    expect(R.gradeLevel('sport', '6b')).toBe(2);
    expect(R.gradeLevel('boulder', '7A')).toBe(3);
    expect(R.gradeLevel('sport', 'unknown')).toBeNull();
    const p = prof({ experience: 'gt4', modality: 'deportiva', environment: 'ambos', grades: { sport: { usualFrom: '7b', max: '7c', target: '8a' } }, gradesGym: { sport: { usualFrom: '5c', max: '6a' } } });
    const r = run(p);
    const [first, second] = r.items.filter(i => i.kind === 'session');
    expect(first.practice).toBe('roca.sport');
    expect(second.practice).toBe('rocodromo.sport');
    expect(first.reason).toContain('deportiva en roca');
    expect(second.reason).toContain('deportiva en rocódromo');
    expect(second.level.toLowerCase()).not.toBe(first.level.toLowerCase());   // el nivel del rocódromo (5c) no hereda el de roca (7b)
  });
  it('un grado bajo nunca sube el nivel que da la experiencia', () => {
    const p = prof({ experience: 'lt1', modality: 'deportiva', environment: 'roca', grades: { sport: { usualFrom: '7b', max: '7c', target: '8a' } } });
    expect(run(p).context.level).toBe(1);
  });
  it('los días para escalar no se confunden con la frecuencia de entrenamiento', () => {
    expect([1, 2, 3, 4, 5, 6, 7].map(R.trainPerWeek)).toEqual([1, 1, 2, 2, 3, 3, 3]);
    const p = prof({ daysPerWeek: 6 });
    const hist = [entry('2026-11-01', 5), entry('2026-10-30', 5), entry('2026-10-29', 5)].map(e => ({ ...e, exercises: [] }));
    // 3 sesiones de entrenamiento = frecuencia complementaria de 6 días de escalada → sesión suave; antes 3 sesiones con 6 días no la activaban
    const r = R.recommend({ catalog, X, profile: p, practices: practices(p), limits: null, history: hist, today: '2026-11-03', equipment: P.catalogEquipment(p), mentalItems: MENTAL });
    expect(r.context.climbDays).toBe(6);
    expect(r.context.planned).toBe(3);
    expect(r.context.soft).toBe(true);
  });
  it('mantiene los filtros de seguridad con grados por entorno', () => {
    const p = prof({ modality: 'ambas', environment: 'ambos', gradesGym: { sport: { usualFrom: '6a', max: '6b' }, boulder: { usualFrom: '6A', max: '6B' } } });
    names(run(p, { items: ['dedos'] })).forEach(n => expect(R.loadsZone('dedos', exOf(n))).toBe(false));
  });
});

describe('plan semanal del asistente', () => {
  const plan = (o = {}) => {
    const profile = o.profile || prof();
    const practices = P.practices(profile).map(pr => { const g = P.gradesFor(profile, pr.env, pr.scale) || {}; return { key: pr.key, label: pr.label, env: pr.env, scale: pr.scale, usual: g.usualFrom, max: g.max }; });
    return R.recommendPlan({ catalog, X, profile, limits: o.limits || null, practices, equipment: P.catalogEquipment(profile) });
  };
  it('tantas sesiones como entrenamientos complementarios, nunca en días seguidos', () => {
    [1, 2, 3, 4, 5, 6, 7].forEach(daysPerWeek => {
      const p = plan({ profile: prof({ daysPerWeek }) });
      const strong = p.sessions.filter(s => s.kind === 'fuerte');
      expect(strong.length).toBe(R.trainPerWeek(daysPerWeek));
      const idx = strong.map(s => ['L', 'M', 'X', 'J', 'V', 'S', 'D'].indexOf(s.day));
      idx.forEach(i => expect(i).toBeGreaterThanOrEqual(0));
      idx.slice(1).forEach((d, i) => expect(d - idx[i]).toBeGreaterThan(1));
      expect(p.activeDays.filter(Boolean).length).toBe(p.sessions.length);
    });
  });
  it('enfoques distintos entre los días fuertes', () => {
    const strong = plan().sessions.filter(s => s.kind === 'fuerte');
    expect(new Set(strong.map(s => s.focus)).size).toBe(strong.length);
  });
  it('enfoques distintos según el objetivo y sin repetir ejercicios entre sesiones', () => {
    const p = plan();
    // El calentamiento y la vuelta a la calma se repiten en todas las sesiones; el trabajo, no
    const all = p.sessions.flatMap(s => s.exercises.filter(e => e.block === 'fisico' || e.block === 'escalada').map(e => e.exerciseId));
    expect(new Set(all).size).toBe(all.length);
    p.sessions.forEach(s => s.exercises.forEach(e => { expect(e.why).toBeTruthy(); expect(e._ex).toBeUndefined(); }));
  });
  it('respeta las limitaciones en todo el plan', () => {
    const p = plan({ limits: { items: ['dedos'] } });
    p.sessions.flatMap(s => s.exercises).forEach(e => expect(R.loadsZone('dedos', catalog.byId.get(e.exerciseId))).toBe(false));
    expect(p.notes.join(' ')).toMatch(/dedos o poleas/);
  });
  it('los años escalando ya no recortan el nivel: decide el grado (R12)', () => {
    expect(plan({ profile: prof({ experience: 'lt1' }) }).level).toBe(2);
  });
  it('principiante por grado: sin ejercicios de exigencia alta y lo avisa', () => {
    const p = plan({ profile: prof({ experience: 'gt4', grades: { sport: { usualFrom: '5c', max: '6a', target: '6b' }, boulder: { usualFrom: '5A', max: '5C', target: '6A' } } }) });
    expect(p.level).toBe(1);
    p.sessions.flatMap(s => s.exercises).forEach(e => expect(catalog.byId.get(e.exerciseId).physicalDemand).toBeLessThanOrEqual(2));
    expect(p.notes.join(' ')).toMatch(/Para tu nivel/);
  });
  it('el borrador tiene la forma que abre el editor de planes', () => {
    const p = plan();
    expect(Object.keys(X.GOALS)).toContain(p.goal);
    expect(p.name.length).toBeLessThanOrEqual(60);
    expect(p.weeks).toBeGreaterThan(0);
    expect(p.minutes).toBe(60);
  });
});

describe('sesión por bloques (calentamiento → físico → escalada → vuelta a la calma)', () => {
  const plan = (o = {}) => {
    const profile = o.profile || prof();
    const practices = P.practices(profile).map(pr => { const g = P.gradesFor(profile, pr.env, pr.scale) || {}; return { key: pr.key, label: pr.label, env: pr.env, scale: pr.scale, usual: g.usualFrom, max: g.max }; });
    return R.recommendPlan({ catalog, X, profile, limits: o.limits || null, practices, equipment: P.catalogEquipment(profile), scales: P.SCALES, fingers: o.fingers });
  };
  const ORDER = R.BLOCKS;
  it('las partes van siempre en orden y cada ejercicio dice a cuál pertenece', () => {
    ['grado', 'fuerza', 'resistencia', 'tecnica', 'competicion', 'forma'].forEach(goalPrimary => [45, 60, 90, 120].forEach(minutesPerSession => {
      plan({ profile: prof({ goalPrimary, minutesPerSession }) }).sessions.forEach(s => {
        const idx = s.exercises.map(e => ORDER.indexOf(e.block));
        idx.forEach(i => expect(i, `${goalPrimary}/${minutesPerSession}`).toBeGreaterThanOrEqual(0));
        idx.slice(1).forEach((v, i) => expect(v).toBeGreaterThanOrEqual(idx[i]));
        expect(s.exercises[0].exerciseId).toBe('calentamiento-articular');
        expect(s.exercises[s.exercises.length - 1].exerciseId).toBe('vuelta-calma');
      });
    }));
  });
  it('con rocódromo la sesión llena el tiempo que la persona tiene (±10 min), también en técnica', () => {
    ['grado', 'fuerza', 'resistencia', 'tecnica', 'competicion'].forEach(goalPrimary => [60, 90, 120].forEach(minutesPerSession => {
      plan({ profile: prof({ goalPrimary, minutesPerSession }) }).sessions.filter(s => s.kind === 'fuerte').forEach(s => {
        const m = X.estimateMinutes(s.exercises, catalog);
        expect(Math.abs(m - minutesPerSession), `${goalPrimary}/${minutesPerSession}: ${s.name} ${m} min`).toBeLessThanOrEqual(10);
        expect(s.exercises.some(e => e.block === 'escalada')).toBe(true);
      });
    }));
  });
  it('en el bloque físico, si hay dedos, van primero (R3)', () => {
    plan({ profile: prof({ goalPrimary: 'fuerza', minutesPerSession: 90 }) }).sessions.forEach(s => {
      const phys = s.exercises.filter(e => e.block === 'fisico');
      const firstOther = phys.findIndex(e => !X.inLogicCategory(catalog.byId.get(e.exerciseId), 'dedos'));
      const lastFinger = phys.map(e => X.inLogicCategory(catalog.byId.get(e.exerciseId), 'dedos')).lastIndexOf(true);
      if (lastFinger >= 0) expect(lastFinger).toBeLessThan(firstOther < 0 ? Infinity : firstOther);
    });
  });
  it('la pirámide de grados usa los grados de la persona y la regla de bajar si falla', () => {
    const s = plan({ profile: prof({ goalPrimary: 'fuerza', minutesPerSession: 90, modality: 'bloque', environment: 'rocodromo' }) }).sessions;
    const pyr = s.flatMap(x => x.exercises).find(e => e.exerciseId === 'piramide-bloque');
    expect(pyr).toBeTruthy();
    expect(pyr.notes).toMatch(/6A → 6A\+|5\+ → 6A/);
    expect(pyr.notes).toMatch(/baja un grado y encadena dos/);
  });
  it('sin rocódromo no hay bloque de escalada: el tiempo es de gimnasio', () => {
    plan({ profile: prof({ environment: 'roca', minutesPerSession: 90 }) }).sessions.forEach(s => {
      expect(s.exercises.some(e => e.block === 'escalada')).toBe(false);
      s.exercises.forEach(e => expect(catalog.byId.get(e.exerciseId).equipment.required).not.toContain('rocodromo'));
    });
  });
  it('el bloque de dedos de los tests entra en el bloque físico, después del calentamiento', () => {
    const fingers = { mode: 'method', exerciseId: 'max-hang', items: [{ name: 'Max hang · 15 mm', sets: 4, workSec: 10, restSec: 180, weight: 10 }], why: 'Máximas · según tus tests', notes: [] };
    plan({ profile: prof({ goalPrimary: 'fuerza', minutesPerSession: 90 }), fingers }).sessions.filter(s => s.kind === 'fuerte').slice(0, 2).forEach(s => {
      const i = s.exercises.findIndex(e => e.name === 'Max hang · 15 mm');
      expect(i).toBeGreaterThan(0);
      expect(s.exercises[i].block).toBe('fisico');
      expect(s.exercises.slice(0, i).every(e => e.block === 'calentamiento')).toBe(true);
    });
  });
  it('el presupuesto reparte el tiempo como en las clases: 15 de calentamiento y la mitad del resto para el físico (máx. 40)', () => {
    expect(R.sessionBudget(90, 'fuerza', true)).toEqual({ warm: 15, physical: 35, wall: 35, cool: 5 });
    expect(R.sessionBudget(60, 'fuerza', true)).toEqual({ warm: 10, physical: 25, wall: 20, cool: 5 });
    expect(R.sessionBudget(120, 'fuerza', true)).toEqual({ warm: 15, physical: 40, wall: 55, cool: 10 });
    expect(R.sessionBudget(90, 'tecnica', true).physical).toBe(15);
    expect(R.sessionBudget(90, 'fuerza', false)).toMatchObject({ wall: 0, physical: 70 });
  });
});

describe('semana completa: días fuertes, de apoyo y ciclos 4+1', () => {
  const PL = require('../train-plans.js');
  const IDX = d => ['L', 'M', 'X', 'J', 'V', 'S', 'D'].indexOf(d);
  const plan = (o = {}) => {
    const profile = o.profile || prof();
    const practices = P.practices(profile).map(pr => { const g = P.gradesFor(profile, pr.env, pr.scale) || {}; return { key: pr.key, label: pr.label, env: pr.env, scale: pr.scale, usual: g.usualFrom, max: g.max }; });
    return R.recommendPlan({ catalog, X, profile, limits: o.limits || null, practices, equipment: P.catalogEquipment(profile), scales: P.SCALES, fingers: o.fingers });
  };
  it('cada sesión lleva su tipo de día y todas caben en la semana laboral sin mezclarse con el fin de semana', () => {
    [1, 2, 3, 4, 5, 6, 7].forEach(daysPerWeek => {
      const p = plan({ profile: prof({ daysPerWeek }) });
      p.sessions.forEach(s => { expect(PL.SESSION_KINDS).toContain(s.kind); expect(IDX(s.day)).toBeLessThan(5); });
      const days = p.sessions.map(s => s.day);
      expect(new Set(days).size).toBe(days.length);
      expect(p.sessions.length).toBeLessThanOrEqual(5);
    });
  });
  it('siempre queda un día entre semana para descansar', () => {
    [1, 2, 3, 4, 5, 6, 7].forEach(daysPerWeek => expect(plan({ profile: prof({ daysPerWeek }) }).sessions.length).toBeLessThanOrEqual(4));
  });
  it('los días fuertes siguen separados 48 h y el de gimnasio no cae justo antes de uno fuerte', () => {
    [2, 4, 6].forEach(daysPerWeek => {
      const p = plan({ profile: prof({ daysPerWeek }) });
      const strong = p.sessions.filter(s => s.kind === 'fuerte').map(s => IDX(s.day));
      strong.slice(1).forEach((d, i) => expect(d - strong[i]).toBeGreaterThan(1));
      const gym = p.sessions.find(s => s.kind === 'gimnasio');
      // Con 3 días fuertes (L, X, V) todos los huecos preceden a uno: ahí no hay alternativa
      if (gym && strong.length < 3) expect(strong).not.toContain(IDX(gym.day) + 1);
    });
  });
  it('los días de movilidad y flexibilidad no llevan dedos, pared ni cargas y tienen su propio contenido', () => {
    const p = plan({ profile: prof({ equipment: [], daysPerWeek: 4 }) });
    const kinds = p.sessions.map(s => s.kind);
    expect(kinds).toContain('movilidad'); expect(kinds).toContain('flexibilidad'); expect(kinds).not.toContain('gimnasio');
    p.sessions.filter(s => ['movilidad', 'flexibilidad'].includes(s.kind)).forEach(s => {
      s.exercises.forEach(e => {
        const ex = catalog.byId.get(e.exerciseId);
        expect(ex.categoryIds, ex.id).not.toContain('dedos');
        expect(ex.equipment.required, ex.id).not.toContain('rocodromo');
        expect(e.weight || 0).toBe(0);
      });
      expect(X.estimateMinutes(s.exercises, catalog)).toBeLessThanOrEqual(35);
    });
    expect(p.sessions.find(s => s.kind === 'flexibilidad').exercises.some(e => e.exerciseId === 'pie-alto-pared')).toBe(true);
  });
  it('con material de gimnasio hay un día de gimnasio con antagonistas y sin dedos', () => {
    const p = plan({ profile: prof({ equipment: ['gimnasio', 'multipresa'], daysPerWeek: 4 }) });
    const gym = p.sessions.find(s => s.kind === 'gimnasio');
    expect(gym).toBeTruthy();
    const cats = gym.exercises.map(e => catalog.byId.get(e.exerciseId));
    expect(cats.some(c => X.inLogicCategory(c, 'antagonistas'))).toBe(true);
    cats.forEach(c => expect(X.inLogicCategory(c, 'dedos'), c.id).toBe(false));
  });
  it('las limitaciones también filtran los días de apoyo', () => {
    ['dedos', 'hombros', 'codos', 'munecas', 'espalda', 'rodillas'].forEach(zone => {
      plan({ profile: prof({ equipment: ['gimnasio', 'multipresa'], daysPerWeek: 4 }), limits: { items: [zone] } }).sessions.flatMap(s => s.exercises)
        .forEach(e => expect(R.loadsZone(zone, catalog.byId.get(e.exerciseId)), `${zone}: ${e.name}`).toBe(false));
    });
  });
  it('el plan es un ciclo de 4 semanas de carga + 1 de descarga (dos ciclos con dedos) y el tipo de día se conserva al guardarlo', () => {
    const p = plan();
    expect(p.weeks).toBe(5);
    expect(PL.hasCycles(p)).toBe(true);
    expect(p.notes.join(' ')).toMatch(/1 de descarga/);
    const saved = PL.normalizeContent(p);
    expect(saved.sessions.map(s => s.kind)).toEqual(p.sessions.map(s => s.kind));
    expect(saved.sessions.flatMap(s => s.exercises).every(e => e.block)).toBe(true);
    const fingers = { mode: 'method', exerciseId: 'max-hang', items: [{ name: 'Max hang', sets: 3, workSec: 10, restSec: 180 }], why: 'x', notes: [] };
    expect(plan({ fingers }).weeks).toBe(10);
  });
});

describe('ciclos 4+1: semana de descarga (modelo de planes)', () => {
  const PL = require('../train-plans.js');
  const ex = (sets, block) => ({ name: 'E', sets, workSec: 10, restSec: 60, weight: 5, rpeTarget: 8, block });
  const cyc = { weeks: 10, startDate: '2026-11-02', sessions: [{ kind: 'fuerte', exercises: [] }] };
  it('la quinta semana de cada ciclo es de descarga y solo con fecha de inicio', () => {
    expect(PL.cycleInfo(cyc, '2026-11-02')).toMatchObject({ n: 1, week: 1, cycle: 1, cycles: 2, deload: false });
    expect(PL.cycleInfo(cyc, '2026-11-30')).toMatchObject({ n: 5, week: 5, deload: true });
    expect(PL.cycleInfo(cyc, '2026-12-07')).toMatchObject({ n: 6, week: 1, cycle: 2, deload: false });
    expect(PL.cycleInfo(cyc, '2027-01-04')).toMatchObject({ n: 10, deload: true });
    expect(PL.cycleInfo(cyc, '2027-01-11')).toBeNull();                          // programa terminado
    expect(PL.cycleInfo(cyc, '2026-10-26')).toBeNull();                          // aún no empieza
    expect(PL.cycleInfo({ ...cyc, startDate: null }, '2026-11-30')).toBeNull();  // sin fecha no se inventa
  });
  it('un plan hecho a mano no es por ciclos aunque tenga 5 o 10 semanas', () => {
    expect(PL.hasCycles({ weeks: 10, sessions: [{ exercises: [] }] })).toBe(false);
    expect(PL.hasCycles({ weeks: 6, sessions: [{ kind: 'fuerte', exercises: [] }] })).toBe(false);
    expect(PL.isDeloadWeek({ weeks: 6, sessions: [{ kind: 'fuerte' }] }, 5)).toBe(false);
  });
  it('la descarga reduce las series a la mitad con la misma intensidad y no toca calentamiento ni vuelta a la calma', () => {
    const out = PL.deloadExercises([ex(5, 'fisico'), ex(4, 'escalada'), ex(1, 'fisico'), ex(1, 'calentamiento'), ex(3, 'calma'), ex(3)]);
    expect(out.map(e => e.sets)).toEqual([3, 2, 1, 1, 3, 2]);
    out.forEach(e => expect(e).toMatchObject({ weight: 5, rpeTarget: 8, workSec: 10, restSec: 60 }));
  });
});

describe('el plan usa los tests (fase 3: R13, R14, R15)', () => {
  const plan = (o = {}) => {
    const profile = o.profile || prof();
    const practices = P.practices(profile).map(pr => { const g = P.gradesFor(profile, pr.env, pr.scale) || {}; return { key: pr.key, label: pr.label, env: pr.env, scale: pr.scale, usual: g.usualFrom, max: g.max }; });
    return R.recommendPlan({ catalog, X, profile, practices, equipment: P.catalogEquipment(profile), scales: P.SCALES, assessment: o.assessment });
  };
  const strong = p => p.sessions.filter(s => s.kind === 'fuerte');
  it('tracción baja: uno de los días fuertes es de tracción', () => {
    const base = plan({ profile: prof({ goalPrimary: 'resistencia', daysPerWeek: 4 }) });
    const low = plan({ profile: prof({ goalPrimary: 'resistencia', daysPerWeek: 4 }), assessment: { pull: 'baja' } });
    expect(strong(low).some(s => s.focus === 'traccion')).toBe(true);
    expect(low.notes.join(' ')).toMatch(/Dominadas bajas/);
    expect(base.notes.join(' ')).not.toMatch(/Dominadas bajas/);
  });
  it('flexibilidad baja: el día de flexibilidad entra aunque haya gimnasio', () => {
    const gym = prof({ equipment: ['multipresa', 'gimnasio', 'bandas', 'pesas'], daysPerWeek: 6 });
    const base = plan({ profile: gym });
    const low = plan({ profile: gym, assessment: { flex: 'baja' } });
    expect(strong(base)).toHaveLength(3);
    expect(base.sessions.some(s => s.kind === 'flexibilidad')).toBe(false);
    expect(low.sessions.some(s => s.kind === 'flexibilidad')).toBe(true);
    expect(low.notes.join(' ')).toMatch(/Piernas abiertas bajo/);
  });
  it('miedo a caer: caídas progresivas al principio del bloque de escalada de un día fuerte, sin alargar la sesión', () => {
    const base = plan();
    const p = plan({ assessment: { fear: true } });
    const withFalls = strong(p).filter(s => s.exercises.some(e => e.exerciseId === 'caidas-progresivas'));
    expect(withFalls).toHaveLength(1);
    const s = withFalls[0];
    const firstWall = s.exercises.find(e => e.block === 'escalada');
    expect(firstWall.exerciseId).toBe('caidas-progresivas');
    const before = base.sessions.find(x => x.day === s.day);
    expect(s.exercises.length).toBeLessThanOrEqual(before.exercises.length + 1);
    expect(p.notes.join(' ')).toMatch(/Miedo a caer/);
  });
  it('el nivel lo sube el test de dedos aunque el grado sea bajo, y la experiencia solo cuenta sin grado ni test', () => {
    const low = prof({ grades: { sport: { usualFrom: '5c', max: '6a', target: '6b' }, boulder: { usualFrom: '5A', max: '5C', target: '6A' } } });
    expect(plan({ profile: low }).level).toBe(1);
    expect(plan({ profile: low, assessment: { fingerLevel: 3 } }).level).toBe(3);
    expect(R.recommendPlan({ catalog, X, profile: prof({ experience: 'gt4' }), practices: [], equipment: P.catalogEquipment(prof()) }).level).toBe(3);
  });
});
