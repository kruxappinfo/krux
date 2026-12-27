// Estadísticas de Actividad (activity-stats.js): sesiones, días, metros, flash rate, pirámides y rango de comodidad.
// La escala de grados, la regla de longitudes y los datos de sesión son los reales de map-ui.js y climb-session.js.
import { describe, it, expect } from 'vitest';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const S = createRequire(import.meta.url)('../activity-stats.js');
const read = f => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
const load = f => { const c = vm.createContext({ console, setInterval() {}, setTimeout() {}, clearTimeout() {} }); vm.runInContext(read(f), c); return n => vm.runInContext(n, c); };
const mapUi = load('map-ui.js');
const session = load('climb-session.js');
const gradeRank = mapUi('kxGradeRank');

const isGym = a => a.schoolId === 'roco' || a.climbType === 'indoor' || a.climbType === 'boulder';
const day = s => new Date(s);   // como lo guarda el formulario: medianoche UTC
let seq = 0;
const asc = o => ({ id: `a${++seq}`, schoolId: 'patones', schoolName: 'Patones', sector: 'Pontón', routeId: String(seq), routeName: `Vía ${seq}`, grade: '6a', style: 'redpoint', date: day('2026-12-07'), tries: 1, ...o });
const gym = o => asc({ schoolId: 'roco', schoolName: 'Roco', sector: '', climbType: 'indoor', ...o });
const N = list => S.normalize(list, { isGym, gradeRank });

describe('fechas', () => {
  it('el día del formulario no cambia con la zona horaria', () => {
    expect(S.dayOf({ date: day('2026-12-26') })).toBe('2026-12-26');
  });
  it('sesión de madrugada: el día es el de la hora real, no el UTC', () => {
    const at = new Date(2026, 11, 27, 0, 30).getTime();
    const payload = session('kxsAscentPayload')({ at, style: 'flash', grade: '6a' }, 's1');
    expect(S.dayOf({ date: new Date(payload.date), loggedAt: new Date(payload.loggedAt) })).toBe('2026-12-27');
  });
  it('si la persona cambió la fecha a mano, se respeta', () => {
    expect(S.dayOf({ date: day('2026-12-01'), loggedAt: new Date(2026, 11, 20, 12) })).toBe('2026-12-01');
  });
  it('acepta Timestamp de Firestore, texto y fechas ausentes o inválidas', () => {
    expect(S.dayOf({ date: { toDate: () => day('2026-03-01') } })).toBe('2026-03-01');
    expect(S.dayOf({ date: '2024-02-29' })).toBe('2024-02-29');
    expect(S.dayOf({})).toBeNull();
    expect(S.dayOf({ date: 'nada' })).toBeNull();
    expect(S.dayOf({ date: new Date('nada') })).toBeNull();
  });
  it('el periodo incluye sus extremos y deja fuera lo que no tiene fecha', () => {
    expect(['2025-12-31', '2026-01-01', '2026-12-31', '2027-01-01', null].map(d => S.inPeriod({ day: d }, '2026-01-01', '2026-12-31'))).toEqual([false, true, true, false, false]);
    expect(S.inPeriod({ day: null }, null, null)).toBe(true);
  });
});

describe('normalizar registros', () => {
  it('separa roca, vía indoor y boulder; el rocódromo antiguo sin tipo queda como desconocido', () => {
    const r = N([asc({}), gym({}), gym({ climbType: 'boulder' }), gym({ climbType: undefined })]);
    expect(r.map(x => [x.kind, x.type])).toEqual([['rock', 'route'], ['gym', 'route'], ['gym', 'boulder'], ['gym', 'unknown']]);
  });
  it('sin saber distinguir rocódromos no adivina la modalidad', () => {
    expect(S.normalize([asc({})], { gradeRank })[0]).toMatchObject({ kind: 'unknown', type: 'unknown', rank: null });
  });
  it('no repite un registro ni modifica los datos originales', () => {
    const a = Object.freeze(asc({ grade: ' 6A ' }));
    const r = N([a, a, null]);
    expect(r).toHaveLength(1);
    expect(r[0].grade).toBe('6a');
    expect(a.grade).toBe(' 6A ');
  });
  it('en rocódromo el número solo («5») es un grado y va antes de «5a»; el dudoso no', () => {
    const r = N(['5', '5a', '7?'].map(grade => gym({ grade }))).map(x => x.rank);
    expect(r[0]).toBeLessThan(r[1]);
    expect(r[2]).toBeNull();
  });
  it('un grado dudoso o vacío no cuenta como grado, y boulder no usa la escala de vías', () => {
    expect(N(['7?', '5', '', '6b+'].map(grade => asc({ grade }))).map(x => x.rank != null)).toEqual([false, false, false, true]);
    expect(N([gym({ climbType: 'boulder', grade: '6a' })])[0]).toMatchObject({ scale: 'font', rank: S.boulderRank('6A').rank });
  });
});

describe('sesiones', () => {
  const at = new Date(2026, 11, 7, 10).getTime();
  const clock = o => ({ id: 's1', type: 'rock', status: 'finished', startedAt: at, schoolId: 'patones', schoolName: 'Patones', ascentIds: [], ...o });

  it('une la sesión cronometrada con sus ascensos aunque sean de varios sectores', () => {
    const g = S.groupSessions(N([asc({ sessionId: 's1' }), asc({ sessionId: 's1', sector: 'Otro' })]), [clock()]);
    expect(g).toHaveLength(1);
    expect(g[0]).toMatchObject({ sessionId: 's1', sector: '', day: '2026-12-07' });
    expect(g[0].items).toHaveLength(2);
  });
  it('si el ascenso no trae sessionId, lo reconoce por ascentIds', () => {
    const a = asc({});
    expect(S.groupSessions(N([a]), [clock({ ascentIds: [a.id] })])).toHaveLength(1);
  });
  it('sin sesión: agrupa por día, lugar y sector', () => {
    const g = S.groupSessions(N([asc({}), asc({}), asc({ sector: 'Otro' }), asc({ date: day('2026-12-08') })]));
    expect(g.map(x => [x.day, x.items.length])).toEqual([['2026-12-08', 1], ['2026-12-07', 2], ['2026-12-07', 1]]);
  });
  it('sesión sin cargar: sigue junta. Sesión borrada: pasa a día y lugar', () => {
    const items = N([asc({ sessionId: 'x' }), asc({ sessionId: 'x', sector: 'Otro' })]);
    expect(S.groupSessions(items, [])).toHaveLength(1);
    expect(S.groupSessions(items, [], { clockComplete: true }).map(g => g.sessionId)).toEqual([null, null]);
  });
  it('conserva las sesiones vacías, y ni las activas ni las repetidas se cuentan', () => {
    const g = S.groupSessions([], [clock(), clock(), clock({ id: 's2', status: 'active' })]);
    expect(g.map(x => x.sessionId)).toEqual(['s1']);
  });
  it('no pierde ni duplica ningún ascenso, y lo que no tiene fecha va al final', () => {
    const items = N([asc({ sessionId: 's1' }), asc({}), asc({ date: null }), gym({}), asc({ sessionId: 'x' })]);
    const g = S.groupSessions(items, [clock()]);
    expect(g.flatMap(x => x.items.map(i => i.id)).sort()).toEqual(items.map(i => i.id).sort());
    expect(g[g.length - 1].day).toBeNull();
  });
  it('días activos: varias sesiones en una fecha son un solo día', () => {
    const g = S.groupSessions(N([asc({ sessionId: 's1' }), asc({}), gym({}), gym({ date: day('2026-12-09') }), asc({ date: null })]), [clock()]);
    const d = S.activeDays(g);
    expect(d.size).toBe(2);
    expect(d.get('2026-12-07')).toEqual({ sessions: 3, ascents: 3 });
    expect([...S.activeDays(g, { kind: 'gym' }).keys()].sort()).toEqual(['2026-12-07', '2026-12-09']);
    expect(S.activeDays(g, { from: '2026-12-08', to: '2026-12-31' }).size).toBe(1);
  });
  it('una sesión que pasa de medianoche es un solo día', () => {
    const start = new Date(2026, 11, 7, 23).getTime();
    const late = new Date(2026, 11, 8, 0, 20);
    const items = N([asc({ sessionId: 's1', loggedAt: late, date: day(late.toISOString().slice(0, 10)) })]);
    expect([...S.activeDays(S.groupSessions(items, [clock({ startedAt: start })])).keys()]).toEqual(['2026-12-07']);
  });
});

describe('metros', () => {
  it('suma solo encadenadas con longitud verificada, con la regla real de longitudes', () => {
    const props = { 1: [{ id: 1, long1: 20 }], 2: [{ id: 2, long1: 25, long2: 30, modalidad: 'Multilargo' }], 3: [{ id: 3, long1: 20, long2: 25 }], 4: [{ id: 4, long1: 30 }] };
    const metersOf = it => session('kxsPickMeters')(props[it.a.routeId], it.a.routeName);
    const items = N([asc({ routeId: '1' }), asc({ routeId: '2', style: 'toprope' }), asc({ routeId: '3' }), asc({ routeId: '4', style: 'project' }), asc({ routeId: '99' })]);
    expect(S.meters(items, metersOf)).toEqual({ total: 75, known: 2, unknown: 2 });
  });
  it('sin longitudes o con valores no válidos no inventa metros', () => {
    const items = N([asc({}), gym({}), gym({ climbType: 'boulder' })]);
    expect(S.meters(items)).toEqual({ total: 0, known: 0, unknown: 2 });
    [NaN, -5, 0, Infinity, '20', null].forEach(v => expect(S.meters(items, () => v).total).toBe(0));
  });
});

describe('flash rate', () => {
  it('flash y a vista entre encadenadas, sin top rope ni intentos', () => {
    const items = N(['flash', 'onsight', 'redpoint', 'redpoint', 'toprope', 'project'].map(style => asc({ style })));
    expect(S.flashRate(items)).toMatchObject({ first: 2, sends: 4, pct: 50 });
  });
  it('sin encadenadas no hay porcentaje; los registros sin estilo quedan fuera', () => {
    expect(S.flashRate(N([asc({ style: 'project' })])).pct).toBeNull();
    expect(S.flashRate(N([asc({ style: undefined }), asc({ style: 'flash', tries: 3 })]))).toEqual({ first: 1, sends: 1, noStyle: 1, doubtful: 1, pct: 100 });
  });
});

describe('resumen', () => {
  it('grado máximo: solo vías encadenadas con grado exacto, sin boulder', () => {
    const items = N([asc({ grade: '6b' }), gym({ grade: '6c' }), asc({ grade: '7a', style: 'project' }), asc({ grade: '8?' }), gym({ grade: '8a', climbType: 'boulder' })]);
    expect(S.maxGrade(items)).toBe('6c');
    expect(S.maxGrade([])).toBeNull();
  });
  it('intentos: suma los anotados, también los no encadenados; sin dato cuenta uno', () => {
    expect(S.attempts(N([asc({ tries: 3 }), asc({ tries: '2', style: 'project' }), asc({ tries: undefined }), asc({ tries: 0 })]))).toBe(7);
    expect(S.attempts([])).toBe(0);
  });
  it('sesiones por semana', () => {
    expect(S.perWeek(4, '2026-12-01', '2026-12-28')).toBe(1);
    expect(S.perWeek(2, '2026-12-28', '2026-12-28')).toBe(2);
    expect(S.perWeek(1, null, null)).toBeNull();
  });
});

describe('pirámide', () => {
  const counts = p => Object.fromEntries(p.rows.map(r => [r.grade, r.count]));

  it('cada vía cuenta una vez, del grado más difícil al más fácil', () => {
    const items = N([asc({ routeId: 'r1', grade: '6a' }), asc({ routeId: 'r1', grade: '6a' }), asc({ grade: '7a' }), asc({ grade: '6a+' }), asc({ grade: '7?' })]);
    const p = S.pyramid(items, { type: 'route' });
    expect(p.rows.map(r => r.grade)).toEqual(['7a', '6a+', '6a']);
    expect(p).toMatchObject({ total: 4, ungraded: 1, ordered: true });
  });
  it('el mismo id en dos escuelas son dos vías', () => {
    expect(S.uniqueRoutes(N([asc({ routeId: '5' }), asc({ routeId: '5', schoolId: 'cuenca' })]))).toHaveLength(2);
  });
  it('sin id fiable nunca se fusionan registros por nombre y grado', () => {
    const twice = (f, o) => S.uniqueRoutes(N([f(o), f(o)]));
    expect(twice(gym, { routeId: 'Roja', routeName: 'Roja', grade: '6a' })).toHaveLength(2);      // rocódromo: id = nombre escrito
    expect(twice(gym, { climbType: 'boulder', routeId: 'Techo', routeName: 'Techo' })).toHaveLength(2);
    expect(twice(asc, { routeId: undefined, routeName: 'Eclipse' })).toHaveLength(2);             // roca antigua sin id
    expect(twice(asc, { routeId: 'Eclipse', routeName: 'Eclipse' })).toHaveLength(2);             // nombre guardado como id
    expect(twice(asc, { routeId: '5', schoolId: '' })).toHaveLength(2);                           // id sin escuela
    expect(S.pyramid(N([gym({}), gym({}), asc({})]), { type: 'route' })).toMatchObject({ total: 3, unidentified: 2 });
  });
  it('intentada solo si nunca se encadenó, aunque fuera en otra fecha', () => {
    const all = N([asc({ routeId: 'x', style: 'project', date: day('2026-01-05') }), asc({ routeId: 'x', date: day('2025-06-01') }), asc({ routeId: 'y', style: 'project', grade: '7a' })]);
    const year = all.filter(i => S.inPeriod(i, '2026-01-01', '2026-12-31'));
    expect(counts(S.pyramid(year, { type: 'route', state: 'tried', history: all }))).toEqual({ '7a': 1 });
  });
  it('la modalidad filtra las encadenadas', () => {
    const items = N([asc({ routeId: 'x', style: 'flash' }), asc({ routeId: 'x', style: 'redpoint' }), asc({ grade: '6b', style: 'toprope' })]);
    expect(counts(S.pyramid(items, { type: 'route', style: 'flash' }))).toEqual({ '6a': 1 });
    expect(counts(S.pyramid(items, { type: 'route', style: 'toprope' }))).toEqual({ '6b': 1 });
  });
  it('proyectos: quita los encadenados y no confunde ids repetidos entre escuelas', () => {
    const items = N([asc({ routeId: '7', routeName: 'Hecha' }), asc({ routeId: '8', routeName: 'De otra escuela' })]);
    const projects = [{ id: 7, name: 'Hecha', grade: '6a' }, { id: 8, name: 'Mi proyecto', grade: '7b' }, { id: 9, name: 'Sin probar', grade: '7a' }];
    const p = S.pyramid(items, { type: 'route', state: 'project', projects, gradeRank });
    expect(p.rows.map(r => [r.grade, r.count])).toEqual([['7b', 1], ['7a', 1]]);
  });
  it('boulder y vías nunca se mezclan', () => {
    const items = N([gym({ grade: '6a' }), gym({ grade: '6A', climbType: 'boulder' }), gym({ grade: '5+', climbType: 'boulder' }), gym({ grade: '7A', climbType: 'boulder' }), gym({ climbType: undefined })]);
    expect(S.pyramid(items, { type: 'route' }).total).toBe(1);
    const p = S.pyramid(items, { type: 'boulder' });
    expect(p).toMatchObject({ total: 3, ordered: true });
    expect(p.rows.map(r => r.label)).toEqual(['7A', '6A', '5+']);
    expect(() => S.pyramid(items, {})).toThrow(/no se mezclan/);
  });
  it('boulder con dos notaciones o un grado desconocido: no pierde ninguno y avisa de que no hay un orden único', () => {
    const p = S.pyramid(N(['V4', '6A', 'rosa', 'V5'].map(grade => gym({ grade, climbType: 'boulder' }))), { type: 'boulder' });
    expect(p.rows.map(r => r.label)).toEqual(['6A', 'V5', 'V4', 'rosa']);
    expect(p.ordered).toBe(false);
  });
});

describe('escala de boulder', () => {
  const order = list => list.map(g => S.boulderRank(g).rank);
  const rising = list => order(list).every((r, i, a) => !i || r > a[i - 1]);
  it('ordena cada notación por sí misma', () => {
    expect(rising(['3', '4', '5', '5A', '5A+', '5B', '5C', '5C+', '5+', '6A', '6A+', '6B', '6B+', '6C', '6C+', '7A', '8C+', '9A'])).toBe(true);
    expect(rising(['VB', 'V0-', 'V0', 'V0+', 'V1', 'V2', 'V10', 'V17'])).toBe(true);
    expect(S.boulderRank('6a+')).toEqual(S.boulderRank(' 6A+ '));
  });
  it('lo que no reconoce no se inventa', () => {
    ['', '?', '7?', '6A/B', 'V4-5', 'rosa', '10', null, undefined].forEach(g => expect(S.boulderRank(g)).toBeNull());
  });
});

describe('rango de comodidad', () => {
  const range = (grades, o = {}) => S.comfortRange(N(grades.map(grade => asc({ grade, ...o }))), { type: 'route' });

  it('cuartiles, mínimo y máximo son grados escalados', () => {
    expect(range(['7a', '5c', '6a', '6b', '6a', '6a+', '6b', '6b+'])).toEqual({ n: 8, enough: true, min: '5c', max: '7a', q1: '6a', q2: '6a+', q3: '6b' });
  });
  it('con menos de 4 vías distintas no da cuartiles', () => {
    expect(range(['6a', '6b', '6c'])).toMatchObject({ enough: false, reason: 'pocas-vias', min: '6a', max: '6c' });
    expect(range(['6a', '6a', '6a', '6a'], { routeId: 'misma' })).toMatchObject({ n: 1, enough: false });
    expect(range([])).toMatchObject({ n: 0, min: null, max: null });
  });
  it('boulder: su propio rango, con los grados tal como se guardaron', () => {
    const b = (grades, o) => N(grades.map(grade => gym({ grade, climbType: 'boulder', ...o })));
    const r = S.comfortRange([...b(['5', '6A', '5+', '6A+', '6A', '6B', '7A', '5A']), ...N([gym({ grade: '8a' })])], { type: 'boulder' });
    expect(r).toEqual({ n: 8, enough: true, min: '5', max: '7A', q1: '5A', q2: '6A', q3: '6A+' });
    expect(S.comfortRange(b(['6A', '6B', '6C']), { type: 'boulder' })).toMatchObject({ n: 3, enough: false, reason: 'pocas-vias', min: '6A', max: '6C' });
  });
  it('boulder: dos bloques con el mismo nombre y grado cuentan los dos', () => {
    expect(S.comfortRange(N([1, 2, 3, 4].map(() => gym({ grade: '6A', climbType: 'boulder', routeId: 'Techo', routeName: 'Techo' }))), { type: 'boulder' })).toMatchObject({ n: 4, enough: true, q2: '6A' });
  });
  it('boulder con dos notaciones: usa la mayoritaria y dice cuántos deja fuera', () => {
    const r = S.comfortRange(N(['V2', 'V3', 'V4', 'V5', '6A', 'rosa'].map(grade => gym({ grade, climbType: 'boulder' }))), { type: 'boulder' });
    expect(r).toMatchObject({ n: 4, other: 1, min: 'V2', max: 'V5' });
  });
  it('los intentos no cuentan', () => {
    expect(range(['8a', '8a', '8a', '8a'], { style: 'project' }).n).toBe(0);
  });
});
