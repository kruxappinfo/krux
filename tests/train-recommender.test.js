// Pruebas del recomendador de Entrena («Para ti»): seguridad, compatibilidad, recuperación e historial (lógica pura).
import { describe, it, expect } from 'vitest';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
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
  it('sin limitaciones indicadas se avisa en lugar de dar por bueno el filtro', () => {
    rec().items.forEach(i => expect(['unknown', 'mental']).toContain(i.safety.state));
    expect(rec().items.find(i => i.kind === 'session').safety.text).toContain('No has indicado limitaciones');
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
    expect(r.note).toContain('Krux no lo hace automáticamente');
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
      expect(p.sessions.length).toBe(R.trainPerWeek(daysPerWeek));
      const idx = p.sessions.map(s => ['L', 'M', 'X', 'J', 'V', 'S', 'D'].indexOf(s.day));
      idx.forEach(i => expect(i).toBeGreaterThanOrEqual(0));
      idx.slice(1).forEach((d, i) => expect(d - idx[i]).toBeGreaterThan(1));
      expect(p.activeDays.filter(Boolean).length).toBe(p.sessions.length);
    });
  });
  it('enfoques distintos según el objetivo y sin repetir ejercicios entre sesiones', () => {
    const p = plan();
    expect(new Set(p.sessions.map(s => s.focus)).size).toBe(p.sessions.length);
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
  it('principiante: sin ejercicios de exigencia alta y lo avisa', () => {
    const p = plan({ profile: prof({ experience: 'lt1' }) });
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
      plan({ profile: prof({ goalPrimary, minutesPerSession }) }).sessions.forEach(s => {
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
    plan({ profile: prof({ goalPrimary: 'fuerza', minutesPerSession: 90 }), fingers }).sessions.slice(0, 2).forEach(s => {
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
