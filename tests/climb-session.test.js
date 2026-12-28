// Sesiones de escalada (climb-session.js): cronómetro, pausas, metros, GPS, estadísticas y el ciclo completo
// con la cola de sincronización. Se carga el archivo tal cual en un contexto aislado, con Firebase simulado.
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const SRC = readFileSync(new URL('../climb-session.js', import.meta.url), 'utf8');
const RANK = ['5a', '5b', '6a', '6a+', '6b', '6c', '7a'];

// Mundo simulado: Firestore en memoria, logAscent con la misma semántica que user-features.js, localStorage y GPS
function world({ online = true, geo = null, cap = undefined } = {}) {
  const store = new Map();               // ruta → documento
  const ascents = new Map();             // id → payload recibido por logAscent
  const ls = new Map();
  let idSeq = 0;
  const w = { online, logCalls: 0, failLog: false, geo, watchers: [], remote: [], notified: [] };
  const ref = (path) => ({
    id: path.split('/').pop(),
    set: async (data, opts) => {
      if (!w.online) throw new Error('offline');
      if (w.gate && path.includes('/climb_sessions/')) await w.gate;   // subida lenta (mala cobertura)
      store.set(path, opts && opts.merge ? { ...(store.get(path) || {}), ...data } : data);
    },
    get: async () => ({ exists: store.has(path), data: () => store.get(path) }),
    delete: async () => { if (!w.online) throw new Error('offline'); store.delete(path); },
    update: async (data) => { if (!w.online) throw new Error('offline'); store.set(path, { ...(store.get(path) || {}), ...data }); },
    onSnapshot: () => () => {},
    collection: (n) => coll(`${path}/${n}`)
  });
  const coll = (path) => ({
    doc: (id) => ref(`${path}/${id || 'auto' + (++idSeq)}`),
    where: () => { const q = { limit: () => q, orderBy: () => q, where: () => q, get: async () => ({ docs: path.endsWith('/climb_sessions') ? w.remote.map(r => ({ id: r.id, data: () => r.data })) : [] }) }; return q; },
    orderBy: () => { const q = { limit: () => q, get: async () => { if (w.listGate) await w.listGate(); return { docs: [] }; } }; return q; }
  });
  const ctx = vm.createContext({
    console, setTimeout, clearTimeout, setInterval: () => 0, Date,
    db: { collection: (n) => (n === 'users' ? { doc: (u) => ref(`users/${u}`) } : coll(n)) },
    firebase: {
      auth: () => ({ currentUser: { uid: 'u1' }, onAuthStateChanged: () => {} }),
      firestore: { Timestamp: { fromMillis: (ms) => ({ toMillis: () => ms }) }, FieldValue: { serverTimestamp: () => 'SERVER_TS' } }
    },
    logAscent: async (payload) => {
      w.logCalls++;
      if (!w.online || w.failLog) return false;
      if (!ascents.has(payload.id)) ascents.set(payload.id, payload);   // id fijo: no se duplica
      return true;
    },
    kxGradeRank: (g) => RANK.indexOf(g),
    localStorage: { getItem: (k) => (ls.has(k) ? ls.get(k) : null), setItem: (k, v) => ls.set(k, v) },
    navigator: { get onLine() { return w.online; }, geolocation: {
      watchPosition: (ok, err) => { const id = w.watchers.length + 1; w.watchers.push({ ok, err, id, cleared: false }); return id; },
      clearWatch: (id) => { w.watchers.find(x => x.id === id).cleared = true; }
    } },
    window: { addEventListener() {}, Capacitor: cap },
    document: { addEventListener() {}, visibilityState: 'visible' },
    fetch: async () => ({ ok: false }),
    createNotification: async (to, type, text, extra) => { w.notified.push({ to, type, text, ...extra }); }
  });
  vm.runInContext(SRC, ctx, { filename: 'climb-session.js' });
  w.get = (name) => vm.runInContext(name, ctx);
  w.store = store; w.ascents = ascents; w.ls = ls;
  return w;
}
const flushAsync = () => new Promise(r => setTimeout(r, 15));
const fix = (lat, lng, extra = {}) => ({ coords: { latitude: lat, longitude: lng, accuracy: 8, ...extra }, timestamp: Date.now() });

describe('cronómetro', () => {
  const w = world();
  const { kxsActiveMs, kxsNewSession, kxsPause, kxsResume, kxsFinish, kxsFormatClock, kxsFormatDuration } = Object.fromEntries(
    ['kxsActiveMs', 'kxsNewSession', 'kxsPause', 'kxsResume', 'kxsFinish', 'kxsFormatClock', 'kxsFormatDuration'].map(n => [n, w.get(n)]));
  const T0 = 1_700_000_000_000;

  it('el tiempo se deriva de marcas de tiempo, sin contadores', () => {
    const s = kxsNewSession({ id: 'a', now: T0 });
    expect(kxsActiveMs(s, T0 + 90_000)).toBe(90_000);
    expect(kxsActiveMs(s, T0 + 5_000_000)).toBe(5_000_000);   // aunque la app haya estado en segundo plano
  });

  it('la pausa detiene el tiempo contabilizado y reanudar lo continúa', () => {
    let s = kxsNewSession({ id: 'a', now: T0 });
    s = kxsPause(s, T0 + 60_000);
    expect(s.status).toBe('paused');
    expect(kxsActiveMs(s, T0 + 60_000)).toBe(60_000);
    expect(kxsActiveMs(s, T0 + 600_000)).toBe(60_000);        // en pausa no corre
    s = kxsResume(s, T0 + 600_000);
    expect(s.status).toBe('active');
    expect(kxsActiveMs(s, T0 + 660_000)).toBe(120_000);
  });

  it('varias pausas se restan todas; pausar o reanudar dos veces no hace nada', () => {
    let s = kxsNewSession({ id: 'a', now: T0 });
    s = kxsPause(s, T0 + 10_000); s = kxsResume(s, T0 + 20_000);
    s = kxsPause(s, T0 + 30_000); s = kxsResume(s, T0 + 50_000);
    expect(kxsActiveMs(s, T0 + 60_000)).toBe(60_000 - 10_000 - 20_000);
    expect(kxsResume(s, T0 + 70_000)).toBe(s);
    const p = kxsPause(s, T0 + 70_000);
    expect(kxsPause(p, T0 + 80_000)).toBe(p);
  });

  it('finalizar en pausa cierra el intervalo y fija la duración', () => {
    let s = kxsNewSession({ id: 'a', now: T0 });
    s = kxsPause(s, T0 + 60_000);
    const done = kxsFinish(s, T0 + 300_000, { stats: { routes: 0 } });
    expect(done.status).toBe('finished');
    expect(done.endedAt).toBe(T0 + 300_000);
    expect(done.activeMs).toBe(60_000);
    expect(done.pauses[0].to).toBe(T0 + 300_000);
    expect(kxsActiveMs(done, T0 + 9_000_000)).toBe(60_000);   // finalizada: ya no cambia
  });

  it('un reloj que retrocede no produce tiempos negativos', () => {
    const s = kxsNewSession({ id: 'a', now: T0 });
    expect(kxsActiveMs(s, T0 - 5000)).toBe(0);
    expect(kxsPause(s, T0 - 5000).pauses[0].from).toBe(T0);
  });

  it('formatos de reloj y duración', () => {
    expect(kxsFormatClock(0)).toBe('00:00:00');
    expect(kxsFormatClock(5_076_000)).toBe('01:24:36');
    expect(kxsFormatDuration(30_000)).toBe('< 1 min');
    expect(kxsFormatDuration(42 * 60_000)).toBe('42 min');
    expect(kxsFormatDuration(204 * 60_000)).toBe('3 h 24 min');
  });
});

describe('metros', () => {
  const w = world();
  const len = w.get('kxsRouteLength'), pick = w.get('kxsPickMeters'), stats = w.get('kxsStats');

  it('un solo largo da su longitud; multilargo, la suma', () => {
    expect(len({ long1: 25 })).toBe(25);
    expect(len({ modalidad: 'Multilargo', long1: 10, long2: 25 })).toBe(35);
  });
  it('varias longitudes de una vía no multilargo son ambiguas: no se adivinan', () => {
    expect(len({ modalidad: 'Deportiva', long1: 10, long2: 25 })).toBeNull();
    expect(len({})).toBeNull();
    expect(len({ long1: 0 })).toBeNull();
  });
  it('mismo id con variantes: se elige por nombre, y si no coinciden no se inventa', () => {
    const cands = [{ nombre: 'Thor', long1: 30 }, { nombre: 'Thor bis', long1: 12 }];
    expect(pick(cands, 'thor bis')).toBe(12);
    expect(pick(cands, 'otro')).toBeNull();
    expect(pick([], 'x')).toBeNull();
    expect(pick([{ nombre: 'A', long1: 20 }, { nombre: 'A', long1: 20 }], 'A')).toBe(20);
  });
  it('los metros solo suman encadenadas con longitud; las demás se cuentan aparte', () => {
    const s = stats([
      { grade: '6a', style: 'redpoint', meters: 20 },
      { grade: '6b', style: 'flash', meters: 30 },
      { grade: '6c', style: 'onsight', meters: null },      // sin longitud: no suma ni se inventa
      { grade: '7a', style: 'project', meters: 40 }          // intento: no cuenta como metros escalados
    ]);
    expect(s.meters).toBe(50);
    expect(s.metersKnown).toBe(2);
    expect(s.metersUnknown).toBe(1);
    expect(s.routes).toBe(4); expect(s.sends).toBe(3); expect(s.attempts).toBe(1);
  });
  it('grados: recuento, sin grado aparte y máximo entre las encadenadas', () => {
    const s = stats([
      { grade: '6a', style: 'redpoint' }, { grade: '6a', style: 'flash' }, { grade: '', style: 'redpoint' },
      { grade: '?', style: 'redpoint' }, { grade: '7a', style: 'project' }, { grade: '6b', style: 'toprope' }
    ]);
    expect(s.gradeCounts).toEqual({ '6a': 2, '7a': 1, '6b': 1 });
    expect(s.ungraded).toBe(2);
    expect(s.maxGrade).toBe('6b');                            // el 7a fue un intento
    expect(stats([]).maxGrade).toBe('');
  });
});

describe('GPS: filtro, distancia y track', () => {
  const w = world();
  const accept = w.get('kxsAcceptFix'), hav = w.get('kxsHaversine'), pack = w.get('kxsPackTrack'), unpack = w.get('kxsUnpackTrack'), down = w.get('kxsDownsample');

  it('haversine: ~111 km por grado de latitud', () => {
    expect(Math.round(hav({ lat: 0, lng: 0 }, { lat: 1, lng: 0 }) / 1000)).toBe(111);
  });
  it('descarta fixes imprecisos, parados y saltos imposibles', () => {
    const last = { lat: 40, lng: -3, t: 0 };
    expect(accept(null, { lat: 40, lng: -3, acc: 10, t: 0 })).toBe(0);
    expect(accept(last, { lat: 40, lng: -3, acc: 90, t: 5000 })).toBeNull();              // impreciso
    expect(accept(last, { lat: 40.00001, lng: -3, acc: 10, t: 5000 })).toBeNull();        // ~1 m: parado
    expect(accept(last, { lat: 40.01, lng: -3, acc: 10, t: 5000 })).toBeNull();           // 1,1 km en 5 s
    expect(accept(last, { lat: 40.0003, lng: -3, acc: 10, t: 30000 })).toBeGreaterThan(30);
    expect(accept(last, { lat: NaN, lng: -3, t: 1 })).toBeNull();
  });
  it('el track se reduce uniformemente conservando extremos y se guarda sin arrays anidados', () => {
    const pts = Array.from({ length: 5000 }, (_, i) => ({ lng: -3 + i / 1e5, lat: 40, t: i }));
    const d = down(pts, 2000);
    expect(d).toHaveLength(2000);
    expect(d[0]).toBe(pts[0]); expect(d[1999]).toBe(pts[4999]);
    const packed = pack(pts);
    expect(packed.lng).toHaveLength(2000);
    expect(packed.lng.every(n => typeof n === 'number')).toBe(true);
    expect(unpack(packed)[10]).toMatchObject({ lat: 40 });
    expect(unpack(null)).toEqual([]);
  });
});

describe('sesión completa', () => {
  const info = (over) => ({ schoolId: 'valeria', schoolName: 'Valeria', routeId: 1, routeName: 'Thor', grade: '6b', sector: 'Puente', style: 'redpoint', ...over });

  it('iniciar sin GPS: sesión activa, sin pedir ubicación ni registrar coordenadas', async () => {
    const w = world();
    const K = w.get('KruxSession');
    await K.init({ uid: 'u1' });
    const s = await K.start({ gps: false });
    expect(s.status).toBe('active');
    expect(s.gps).toMatchObject({ enabled: false, status: 'off' });
    expect(w.watchers).toHaveLength(0);
    await flushAsync();
    expect(w.store.get(`users/u1/climb_sessions/${s.id}`).status).toBe('active');
    expect(w.store.get(`users/u1/climb_sessions/${s.id}`).userId).toBe('u1');
  });

  it('no se puede iniciar una segunda sesión mientras hay una activa', async () => {
    const w = world(); const K = w.get('KruxSession');
    await K.init({ uid: 'u1' });
    await K.start({});
    await expect(K.start({})).rejects.toMatchObject({ code: 'exists' });
  });

  it('iniciar con GPS: escucha la ubicación, acumula distancia y pausa/finaliza la detienen', async () => {
    const w = world(); const K = w.get('KruxSession');
    await K.init({ uid: 'u1' });
    await K.start({ gps: true });
    expect(w.watchers).toHaveLength(1);
    const t0 = Date.now();
    w.watchers[0].ok({ coords: { latitude: 40, longitude: -3, accuracy: 6 }, timestamp: t0 });
    w.watchers[0].ok({ coords: { latitude: 40.0004, longitude: -3, accuracy: 6 }, timestamp: t0 + 30000 });
    expect(K.get().session.gps.distanceM).toBeGreaterThan(40);
    expect(K.get().session.gps.status).toBe('ok');
    K.pause();
    expect(w.watchers[0].cleared).toBe(true);                 // en pausa no hay actualizaciones de ubicación
    K.resume();
    expect(w.watchers).toHaveLength(2);
    w.watchers[1].ok({ coords: { latitude: 40.0008, longitude: -3, accuracy: 6 }, timestamp: t0 + 60000 });
    const done = await K.finish();
    expect(w.watchers[1].cleared).toBe(true);
    expect(done.session.gps.distanceM).toBeGreaterThan(80);
    await flushAsync();
    const saved = w.store.get(`users/u1/climb_sessions/${done.session.id}`);
    expect(saved.track.lng.length).toBe(3);
    expect(saved.gps.distanceM).toBeGreaterThan(80);
  });

  it('GPS denegado: la sesión funciona igual y queda anotado', async () => {
    const w = world(); const K = w.get('KruxSession');
    await K.init({ uid: 'u1' });
    await K.start({ gps: true });
    w.watchers[0].err({ code: 1 });
    expect(K.isActive()).toBe(true);
    expect(K.get().session.gps.status).toBe('denied');
    K.pause(); K.resume();
    expect(w.watchers).toHaveLength(1);                       // no se vuelve a pedir tras denegar
    await K.addAscent(info());
    expect(K.stats().routes).toBe(1);
  });

  it('sin GPS activado no se guarda track aunque lleguen fixes', async () => {
    const w = world(); const K = w.get('KruxSession');
    await K.init({ uid: 'u1' });
    await K.start({ gps: false });
    const done = await K.finish();
    await flushAsync();
    expect(w.store.get(`users/u1/climb_sessions/${done.session.id}`).track).toBeUndefined();
    expect(done.session.gps.distanceM).toBe(0);
  });

  it('el registro en sesión guarda intentos, valoración y notas como el formulario normal', async () => {
    const w = world(); const K = w.get('KruxSession');
    await K.init({ uid: 'u1' });
    await K.start();
    await K.addAscent(info({ tries: '3', rating: 4, notes: 'Paso clave en el techo' }));
    await K.addAscent(info({ routeId: 2, tries: 'x', rating: 9, notes: '' }));
    await K.flush();
    const [a, b] = [...w.ascents.values()];
    expect([a.tries, a.rating, a.notes]).toEqual([3, 4, 'Paso clave en el techo']);
    expect([b.tries, b.rating, b.notes]).toEqual([1, 0, '']);   // valores no válidos → por defecto
  });

  it('al finalizar guarda el desglose de calorías en las estadísticas', async () => {
    const w = world(); const K = w.get('KruxSession');
    await K.init({ uid: 'u1' });
    await K.start();
    await K.addAscent(info());
    const done = await K.finish();
    expect(done.session.stats.kcal).toBeDefined();
    const k = done.session.stats.kcal;
    expect(k.total).toBe(k.climb + k.walk + k.rest);
  });

  it('registrar varias vías: cada ascenso usa logAscent con sessionId y hora real, sin duplicados', async () => {
    const w = world(); const K = w.get('KruxSession');
    await K.init({ uid: 'u1' });
    const s = await K.start({});
    await K.addAscent(info());
    await K.addAscent(info({ routeId: 2, routeName: 'Otra', grade: '6a', style: 'flash', companions: ['u2'] }));
    await K.addAscent(info({ routeId: 3, routeName: 'Intento', grade: '7a', style: 'project' }));
    expect(K.stats()).toMatchObject({ routes: 3, sends: 2, attempts: 1 });
    await K.flush(); await K.flush(); await K.flush();         // reintentos: el id fijo evita duplicar
    expect(w.ascents.size).toBe(3);
    const payloads = [...w.ascents.values()];
    expect(payloads.every(p => p.sessionId === s.id)).toBe(true);
    expect(payloads.every(p => typeof p.loggedAt === 'number' && p.id)).toBe(true);
    expect(payloads.find(p => p.routeId === 2).companions).toEqual(['u2']);
    expect(payloads.find(p => p.routeId === 3).style).toBe('project');
    expect(new Set(payloads.map(p => p.id)).size).toBe(3);
    expect(w.store.get(`users/u1/climb_sessions/${s.id}`).ascentIds).toHaveLength(3);
  });

  it('un estilo desconocido cae en redpoint (el resto de valores no se inventa)', async () => {
    const w = world(); const K = w.get('KruxSession');
    await K.init({ uid: 'u1' });
    await K.start({});
    const e = await K.addAscent(info({ style: 'raro' }));
    expect(e.style).toBe('redpoint');
  });

  it('finalizar calcula estadísticas, escuela principal y deja la sesión cerrada sin duplicar ascensos', async () => {
    const w = world(); const K = w.get('KruxSession');
    await K.init({ uid: 'u1' });
    await K.start({});
    await K.addAscent(info());
    await K.addAscent(info({ routeId: 2, grade: '6a' }));
    await K.addAscent(info({ routeId: 9, schoolId: 'mora', schoolName: 'Mora' }));
    const done = await K.finish();
    expect(K.isActive()).toBe(false);
    expect(done.session.status).toBe('finished');
    expect(done.session.schoolName).toBe('Valeria');
    expect(done.session.stats).toMatchObject({ routes: 3, maxGrade: '6b' });
    await flushAsync();
    expect(w.ascents.size).toBe(3);                            // finalizar no crea ascensos nuevos
    const saved = w.store.get(`users/u1/climb_sessions/${done.session.id}`);
    expect(saved.status).toBe('finished');
    expect(saved.stats.routes).toBe(3);
    expect(saved.endedAt.toMillis()).toBeGreaterThanOrEqual(saved.startedAt.toMillis());
  });

  it('sin conexión: la sesión y los ascensos quedan locales y se suben al volver la red', async () => {
    const w = world({ online: false }); const K = w.get('KruxSession');
    await K.init({ uid: 'u1' });
    const s = await K.start({});
    await K.addAscent(info());
    await K.addAscent(info({ routeId: 2 }));
    expect(K.stats().routes).toBe(2);                          // el contador no espera a la red
    expect(K.pendingCount()).toBe(2);
    await K.flush();
    expect(w.ascents.size).toBe(0);
    const done = await K.finish();                                   // también se puede finalizar sin red
    expect(done.session.status).toBe('finished');
    w.online = true;
    await K.flush();
    expect(w.ascents.size).toBe(2);
    expect(w.store.get(`users/u1/climb_sessions/${s.id}`).status).toBe('finished');
    expect(K.pendingCount()).toBe(0);
  });

  it('un fallo de logAscent no pierde el ascenso: se reintenta sin duplicar', async () => {
    const w = world(); const K = w.get('KruxSession');
    await K.init({ uid: 'u1' });
    await K.start({});
    w.failLog = true;
    await K.addAscent(info());
    await K.flush();
    expect(w.ascents.size).toBe(0);
    expect(K.pendingCount()).toBe(1);
    w.failLog = false;
    await K.flush();
    expect(w.ascents.size).toBe(1);
    expect(K.pendingCount()).toBe(0);
  });

  it('recuperar una sesión activa tras reiniciar la app (misma marca de inicio y pausas)', async () => {
    const w = world(); const K = w.get('KruxSession');
    await K.init({ uid: 'u1' });
    const s = await K.start({});
    await K.addAscent(info());
    K.pause();
    const raw = w.ls.get('krux_climb_u1');
    expect(raw).toBeTruthy();

    const w2 = world(); w2.ls.set('krux_climb_u1', raw);        // «nuevo arranque»: solo queda el almacenamiento local
    const K2 = w2.get('KruxSession');
    await K2.init({ uid: 'u1' });
    expect(K2.isActive()).toBe(true);
    expect(K2.isPaused()).toBe(true);
    expect(K2.get().session.id).toBe(s.id);
    expect(K2.get().session.startedAt).toBe(s.startedAt);
    expect(K2.stats().routes).toBe(1);
    K2.resume();
    expect(K2.isPaused()).toBe(false);
  });

  it('la sesión de un usuario no aparece al entrar con otro', async () => {
    const w = world(); const K = w.get('KruxSession');
    await K.init({ uid: 'u1' });
    await K.start({});
    await K.init({ uid: 'u2' });
    expect(K.isActive()).toBe(false);
    await K.init(null);
    expect(K.isActive()).toBe(false);
    await K.init({ uid: 'u1' });
    expect(K.isActive()).toBe(true);
  });

  it('sin sesión iniciada no se puede registrar en ella (el registro convencional no se toca)', async () => {
    const w = world(); const K = w.get('KruxSession');
    await K.init({ uid: 'u1' });
    expect(await K.addAscent(info())).toBeNull();
    expect(w.logCalls).toBe(0);
  });

  it('las rutas de Firestore usan la subcolección del usuario y la carga del historial incluye lo pendiente', async () => {
    const w = world({ online: false }); const K = w.get('KruxSession');
    await K.init({ uid: 'u1' });
    await K.start({});
    await K.finish();
    const list = await K.list();
    expect(list).toHaveLength(1);
    expect(list[0].status).toBe('finished');
  });
});

describe('conflicto entre dispositivos', () => {
  const other = () => ({ id: 'otra', data: { type: 'rock', status: 'active', startedAt: { toMillis: () => 1000 }, pauses: [], rev: 3, updatedAt: { toMillis: () => 2000 }, ascentIds: [], gps: { enabled: false, status: 'off' } } });

  it('no se crea una segunda sesión si hay una activa en otro dispositivo: se retoma esa', async () => {
    const w = world(); const K = w.get('KruxSession');
    w.remote = [other()];
    await K.init({ uid: 'u1' });
    expect(K.isActive()).toBe(true);                           // sin sesión local, init ya la adopta
    expect(K.get().session.id).toBe('otra');
    await expect(K.start({})).rejects.toMatchObject({ code: 'exists' });
  });

  it('start() con una sesión remota activa y sin local lanza remote-active', async () => {
    const w = world(); const K = w.get('KruxSession');
    await K.init({ uid: 'u1' });
    w.remote = [other()];                                      // aparece después de iniciar la app
    await expect(K.start({})).rejects.toMatchObject({ code: 'remote-active' });
    expect(K.isActive()).toBe(false);
    const s = await K.adopt();
    expect(s.session.id).toBe('otra');
  });

  it('con sesión local y otra activa en otro dispositivo se avisa del conflicto (una vez)', async () => {
    const w = world(); const K = w.get('KruxSession');
    await K.init({ uid: 'u1' });
    await K.start({});
    const seen = [];
    K.on((t, api) => { if (t === 'conflict') seen.push(t); });
    w.remote = [other()];
    await K.checkConflict(true);
    await K.checkConflict(true);
    expect(seen).toHaveLength(1);
  });

  it('sin conexión se puede iniciar (no se puede comprobar) y no hay aviso falso', async () => {
    const w = world({ online: false }); const K = w.get('KruxSession');
    await K.init({ uid: 'u1' });
    w.remote = [other()];
    const s = await K.start({});
    expect(s.status).toBe('active');
  });
});

describe('borrar una sesión', () => {
  const info = (over) => ({ schoolId: 'valeria', schoolName: 'Valeria', routeId: 1, routeName: 'Thor', grade: '6b', sector: 'Puente', style: 'redpoint', ...over });
  it('borra el documento de la sesión y conserva los ascensos', async () => {
    const w = world(); const K = w.get('KruxSession');
    await K.init({ uid: 'u1' });
    await K.start();
    await K.addAscent(info());
    const done = await K.finish();
    await K.flush();
    const path = `users/u1/climb_sessions/${done.session.id}`;
    expect(w.store.has(path)).toBe(true);
    expect(await K.remove(done.session.id)).toBe(true);
    expect(w.store.has(path)).toBe(false);
    expect(w.ascents.size).toBe(1);                               // la vía sigue en el registro de ascensos
  });

  it('no deja borrar la sesión en curso ni borrar sin conexión', async () => {
    const w = world(); const K = w.get('KruxSession');
    await K.init({ uid: 'u1' });
    const s = await K.start();
    await expect(K.remove(s.id)).rejects.toMatchObject({ code: 'active' });
    const done = await K.finish();
    await K.flush();
    w.online = false;
    await expect(K.remove(done.session.id)).rejects.toMatchObject({ code: 'offline' });
  });

  it('recuerda la publicación del feed de la sesión', async () => {
    const w = world(); const K = w.get('KruxSession');
    await K.init({ uid: 'u1' });
    await K.start();
    const done = await K.finish();
    await K.flush();
    await K.setPost(done.session.id, 'post1');
    expect(w.store.get(`users/u1/climb_sessions/${done.session.id}`).postId).toBe('post1');
  });
});

describe('peso del usuario para las calorías', () => {
  it('solo acepta pesos razonables y cambia las calorías', () => {
    const w = world();
    const valid = w.get('kxsValidWeight'), kcal = w.get('kxsEstimateKcal');
    expect([valid(68), valid('72.5'), valid(20), valid(300), valid('')]).toEqual([68, 72.5, null, null, null]);
    const ref = kcal({ activeMs: 3600000 }), mine = kcal({ activeMs: 3600000, kg: 84 });
    expect(ref.kg).toBe(70); expect(ref.ownKg).toBe(false);
    expect(mine.kg).toBe(84); expect(mine.ownKg).toBe(true);
    expect(mine.total).toBe(Math.round(1.8 * 84));
  });

  it('se guarda en users/{uid}/private/settings y en el móvil, nunca en el perfil público', async () => {
    const w = world(); const W = w.get('KruxWeight');
    expect(await W.save('u1', '71,0'.replace(',', '.'))).toBe(true);
    expect(w.store.get('users/u1/private/settings')).toEqual({ weightKg: 71 });
    expect(w.store.has('users/u1')).toBe(false);
    expect(w.ls.get('krux_weight_u1')).toBe('71');
    await expect(W.save('u1', 400)).rejects.toMatchObject({ code: 'weight' });
    w.online = false;
    expect(await W.save('u1', 69)).toBe('local');               // sin red: queda en el móvil
    expect(W.get()).toBe(69);
  });
});

describe('GPS en segundo plano (app nativa)', () => {
  it('usa BackgroundGeolocation, graba los fixes y quita el watcher al pausar', async () => {
    const bg = { watchers: [], removed: [] };
    const cap = { isNativePlatform: () => true, getPlatform: () => 'ios', Plugins: {
      Geolocation: {},
      BackgroundGeolocation: {
        addWatcher: async (opts, cb) => { bg.watchers.push({ opts, cb }); return 'w1'; },
        removeWatcher: ({ id }) => { bg.removed.push(id); }
      }
    } };
    const w = world({ cap }); const K = w.get('KruxSession');
    await K.init({ uid: 'u1' });
    await K.start({ gps: true });
    expect(bg.watchers).toHaveLength(1);
    expect(bg.watchers[0].opts.backgroundMessage).toBeTruthy();
    const fix = (dLat, t) => bg.watchers[0].cb({ latitude: 40 + dLat, longitude: -3.7, accuracy: 8, time: t, simulated: false });
    fix(0, 1000); fix(0.0002, 21000);                           // ~22 m en 20 s
    expect(K.get().track).toHaveLength(2);
    expect(K.get().session.gps.status).toBe('ok');
    bg.watchers[0].cb({ latitude: 41, longitude: -3.7, accuracy: 5, time: 22000, simulated: true });   // simulada: se ignora
    expect(K.get().track).toHaveLength(2);
    K.pause();
    expect(bg.removed).toEqual(['w1']);
  });

  it('sin permiso queda anotado como denegado y la sesión sigue', async () => {
    let cb;
    const cap = { isNativePlatform: () => true, Plugins: { Geolocation: {}, BackgroundGeolocation: { addWatcher: async (o, c) => { cb = c; return 'w'; }, removeWatcher() {} } } };
    const w = world({ cap }); const K = w.get('KruxSession');
    await K.init({ uid: 'u1' });
    await K.start({ gps: true });
    cb(null, { code: 'NOT_AUTHORIZED' });
    expect(K.get().session.gps.status).toBe('denied');
    expect(K.isActive()).toBe(true);
  });
});

describe('permisos nativos', () => {
  const root = new URL('../', import.meta.url);
  const sh = readFileSync(new URL('../scripts/native-permissions.sh', import.meta.url), 'utf8');

  it('el script es idempotente y configura la ubicación en segundo plano de las sesiones (iOS y Android)', () => {
    expect(sh).toContain('NSLocationWhenInUseUsageDescription');
    expect(sh).toContain('NSLocationAlwaysAndWhenInUseUsageDescription');
    expect(sh).toMatch(/UIBackgroundModes: string location/);          // añade «location» sin borrar otros modos
    expect(sh).toMatch(/grep -qx '\[\[:space:\]\]\*location'/);   // y solo si no estaba
    for (const p of ['ACCESS_FINE_LOCATION', 'ACCESS_COARSE_LOCATION', 'FOREGROUND_SERVICE', 'FOREGROUND_SERVICE_LOCATION', 'POST_NOTIFICATIONS']) expect(sh).toContain(p);
    expect(sh).not.toMatch(/ACCESS_BACKGROUND_LOCATION/);             // Android usa el servicio en primer plano, no ubicación «siempre»
    expect(sh).toMatch(/if f'android.permission.\{perm\}"' not in s/);   // solo añade si falta
  });
  it('el GPS de la sesión usa el plugin de segundo plano en la app nativa y lo detiene al pausar o finalizar', () => {
    const src = readFileSync(new URL('../climb-session.js', import.meta.url), 'utf8');
    expect(src).toMatch(/cap\.Plugins\.BackgroundGeolocation/);
    expect(src).toMatch(/BackgroundGeolocation\.removeWatcher\(\{ id \}\)/);
    expect(src).toMatch(/backgroundMessage:/);
  });
  it('cap:sync aplica los permisos tras sincronizar', () => {
    const pkg = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
    expect(pkg.scripts['cap:sync']).toMatch(/cap sync.*native-permissions\.sh/);
  });
});

describe('contrato con el resto de la app', () => {
  const uf = readFileSync(new URL('../user-features.js', import.meta.url), 'utf8');
  const rules = readFileSync(new URL('../firestore.rules', import.meta.url), 'utf8');

  it('logAscent solo añade sessionId/loggedAt/companions cuando existen (registro convencional intacto)', () => {
    expect(uf).toMatch(/\.\.\.\(ascentData\.sessionId \? \{ sessionId: ascentData\.sessionId \} : \{\}\)/);
    expect(uf).toMatch(/\.\.\.\(ascentData\.loggedAt \?/);
    // Todo ascenso lleva id fijo (la cola sin conexión reintenta sin duplicar); solo se comprueba si ya existe
    // cuando el id viene de fuera (sesiones), así el registro convencional no hace una lectura de más
    expect(uf).toMatch(/id: ascentData\.id \|\| db\.collection\('ascents'\)\.doc\(\)\.id/);
    expect(uf).toMatch(/kxWriteAscent\(payload, !!ascentData\.id\)/);
    expect(uf).toMatch(/if \(checkExisting && \(await ref\.get\(\)\)\.exists\) return;/);
  });

  it('las reglas protegen las sesiones: solo el propietario y sin cambiar nada más', () => {
    const block = rules.match(/match \/climb_sessions\/\{sessionId\} \{[\s\S]*?\n      \}/)[0];
    expect(block).toContain('allow read, delete: if isOwner(userId)');
    expect(block).toContain("request.resource.data.type in ['rock', 'gym']");
    expect(block).not.toMatch(/isAuthenticated\(\)\s*;/);
  });

  it('el permiso de ubicación de iOS está declarado y explica el uso', () => {
    const plist = readFileSync(new URL('../ios/App/App/Info.plist', import.meta.url), 'utf8');
    expect(plist).toMatch(/NSLocationWhenInUseUsageDescription<\/key>\s*<string>[^<]*sesión de escalada[^<]*<\/string>/);
  });
});

describe('calorías estimadas', () => {
  const w = world();
  const kcal = w.get('kxsEstimateKcal'), walk = w.get('kxsWalkMs');
  const H = 3600000;
  // Track recto hacia el norte: n puntos separados `step` metros y `dt` segundos
  const line = (n, step, dt) => Array.from({ length: n }, (_, i) => ({ lat: 40 + (i * step) / 111195, lng: -3.7, t: i * dt * 1000 }));

  it('sin tiempo, vías ni recorrido es 0', () => {
    expect(kcal({}).total).toBe(0);
    expect(kcal({ activeMs: -5 }).total).toBe(0);
  });

  it('el tiempo parado cuenta como descanso (1,8 MET), no como escalada', () => {
    const r = kcal({ activeMs: 3 * H });
    expect(r.climb).toBe(0); expect(r.walk).toBe(0);
    expect(r.rest).toBe(378);                                 // 1,8 MET × 70 kg × 3 h
    expect(r.total).toBe(378);
  });

  it('cada vía cuenta su tiempo de escalada según sus metros y el MET de su grado', () => {
    // 25 m a 2,5 m/min = 10 min. 6a: 5,8 MET → 67,7 kcal; 7a (desde 6c): 7,5 MET → 87,5 kcal
    const easy = kcal({ activeMs: H, entries: [{ grade: '6a', meters: 25, style: 'redpoint' }] });
    const hard = kcal({ activeMs: H, entries: [{ grade: '7a', meters: 25, style: 'redpoint' }] });
    expect(easy.climbMs).toBe(10 * 60000);
    expect(easy.climb).toBe(68);
    expect(hard.climb).toBe(88);
    expect(easy.restMs).toBe(50 * 60000);                     // el resto de la hora, parado
    // sin longitud: 20 m (8 min); los intentos también cuentan
    expect(kcal({ activeMs: H, entries: [{ grade: '6a', meters: null, style: 'project' }] }).climbMs).toBe(8 * 60000);
  });

  it('3 h de sesión con 4 vías gastan mucho menos que 3 h escalando sin parar', () => {
    const entries = [25, 30, 20, 25].map(m => ({ grade: '6b', meters: m, style: 'redpoint' }));
    const r = kcal({ activeMs: 3 * H, entries });
    expect(r.climbMs).toBe(40 * 60000);
    expect(r.total).toBeLessThan(Math.round(5.8 * 70 * 3));   // el cálculo anterior daba 1218 kcal
    expect(r.total).toBe(r.climb + r.walk + r.rest);
  });

  it('el recorrido a pie sale del GPS; un hueco largo sin puntos no cuenta entero como marcha', () => {
    expect(walk(line(11, 10, 10))).toBe(100000);              // 100 m a 1 m/s → 100 s andando
    // 700 m en un solo tramo de 20 min (pantalla bloqueada): se cuenta a 0,7 m/s → 1000 s, no 1200 s
    expect(walk([{ lat: 40, lng: -3.7, t: 0 }, { lat: 40 + 700 / 111195, lng: -3.7, t: 1200000 }])).toBeCloseTo(1000000, -3);
    // parado con ruido del GPS (5 m en 60 s): no es andar
    expect(walk(line(2, 5, 60))).toBe(0);
    const r = kcal({ activeMs: H, track: line(11, 10, 10) });
    expect(r.walk).toBeGreaterThan(0);
    expect(r.walkMs + r.restMs).toBe(H);
  });

  it('nunca cuenta más tiempo del que duró la sesión', () => {
    const entries = Array.from({ length: 10 }, () => ({ grade: '6a', meters: 30, style: 'redpoint' }));   // 120 min de vías
    const r = kcal({ activeMs: H, entries });
    expect(r.climbMs + r.walkMs + r.restMs).toBe(H);
    expect(r.restMs).toBe(0);
  });
});

describe('sesión de rocódromo en tiempo real', () => {
  const gymInfo = (over) => ({ schoolId: 'roco-1', schoolName: 'Sharma', routeId: 'gym_1', routeName: 'Boulder azul', grade: '6C', style: 'flash', climbType: 'boulder', ...over });

  it('empieza sin GPS aunque se pida, con el rocódromo y los compañeros', async () => {
    const w = world(); const K = w.get('KruxSession');
    await K.init({ uid: 'u1' });
    const s = await K.start({ type: 'gym', gps: true, schoolId: 'roco-1', schoolName: 'Sharma', companions: ['p1'] });
    expect(s).toMatchObject({ type: 'gym', schoolId: 'roco-1', companions: ['p1'] });
    expect(s.gps).toMatchObject({ enabled: false, status: 'off' });
    expect(w.watchers).toHaveLength(0);
    await flushAsync();
    expect(w.store.get(`users/u1/climb_sessions/${s.id}`)).toMatchObject({ type: 'gym', companions: ['p1'] });
  });

  it('un registro sin foto se sube por la cola con su tipo; uno con foto ya subido solo se anota', async () => {
    const w = world(); const K = w.get('KruxSession');
    await K.init({ uid: 'u1' });
    const s = await K.start({ type: 'gym', schoolId: 'roco-1', schoolName: 'Sharma' });
    const a = await K.addAscent(gymInfo());
    const b = await K.addAscent(gymInfo({ ascentId: 'asc-foto', synced: true, thumbUrl: 'blob:t', blockId: 'blk', grade: '7A' }));
    await new Promise(r => setTimeout(r, 700));
    expect(w.ascents.get(a.ascentId)).toMatchObject({ climbType: 'boulder', sessionId: s.id, schoolId: 'roco-1' });
    expect(w.ascents.has('asc-foto')).toBe(false);          // su ascenso lo subió el formulario del bloque
    expect(b).toMatchObject({ ascentId: 'asc-foto', thumbUrl: 'blob:t', synced: true });
    expect(K.get().session.ascentIds).toEqual([a.ascentId, 'asc-foto']);
  });

  it('cambiar los compañeros durante la sesión los guarda en la sesión', async () => {
    const w = world(); const K = w.get('KruxSession');
    await K.init({ uid: 'u1' });
    await K.start({ type: 'gym', schoolId: 'roco-1', schoolName: 'Sharma' });
    K.setCompanions(['p1', 'p2']);
    expect(K.get().session.companions).toEqual(['p1', 'p2']);
  });

  it('calorías: un bloque cuenta 1,5 min por intento; una vía de rocódromo, 15 m', () => {
    const w = world();
    const effort = w.get('kxsRouteEffort');
    expect(effort({ climbType: 'boulder', tries: 4, grade: '6a' }).ms).toBe(6 * 60000);
    expect(effort({ climbType: 'boulder', tries: 100 }).ms).toBe(20 * 60000);
    expect(effort({ climbType: 'indoor', grade: '6a' }).ms).toBe(6 * 60000);   // 15 m a 2,5 m/min
  });
});

describe('boulder o vía en la sesión de rocódromo', () => {
  it('se elige al empezar (boulder por defecto), se puede cambiar y no se sube a Firestore', async () => {
    const w = world(); const K = w.get('KruxSession');
    await K.init({ uid: 'u1' });
    const s = await K.start({ type: 'gym', schoolId: 'roco-1', schoolName: 'Sharma', climb: 'via' });
    expect(s.climb).toBe('via');
    K.setClimb('boulder');
    expect(K.get().session.climb).toBe('boulder');
    K.setClimb('otra');
    expect(K.get().session.climb).toBe('boulder');
    await flushAsync();
    expect(w.store.get(`users/u1/climb_sessions/${s.id}`)).not.toHaveProperty('climb');
    expect(w.get("kxsNewSession({ id: 'x', now: 1, type: 'gym' })").climb).toBe('boulder');
    expect(w.get("kxsNewSession({ id: 'x', now: 1 })")).not.toHaveProperty('climb');   // roca: no aplica
  });
});

describe('editar los ascensos de una sesión', () => {
  const gymInfo = (over) => ({ schoolId: 'roco-1', schoolName: 'Sharma', routeId: 'gym_1', routeName: 'Boulder azul', grade: '6C', style: 'flash', climbType: 'boulder', ...over });

  it('solo se aceptan campos conocidos y con su forma', () => {
    const w = world(); const clean = w.get('kxsCleanEdit');
    expect(clean({ style: 'volando', grade: '6A', tries: '0', notes: 'x'.repeat(2000), routeName: '   ', secreto: 1 }, {}))
      .toEqual({ grade: '6A', tries: 1, notes: 'x'.repeat(1000) });
    expect(clean({ style: 'onsight', rating: 9 }, { style: 'flash' })).toEqual({ style: 'onsight', rating: 0 });
    expect(clean({ style: 'flash', grade: '6C' }, { style: 'flash', grade: '6C' })).toEqual({});   // sin cambios
  });

  it('en curso: un ascenso aún sin subir se sube ya corregido; uno subido se corrige en Firestore', async () => {
    const w = world(); const K = w.get('KruxSession');
    await K.init({ uid: 'u1' });
    await K.start({ type: 'gym', schoolId: 'roco-1', schoolName: 'Sharma' });
    w.online = false;
    const a = await K.addAscent(gymInfo());
    const b = await K.addAscent(gymInfo({ ascentId: 'asc-b', synced: true, routeName: 'Boulder rojo' }));
    await K.editEntry(K.get(), a.ascentId, { style: 'project', grade: '6B' });
    await K.editEntry(K.get(), 'asc-b', { style: 'onsight', routeName: 'Boulder rojo largo', tries: 3 });
    expect(K.stats().sends).toBe(1);
    expect(K.get().entries.find(e => e.ascentId === 'asc-b').edited).toBe(true);   // sin red: pendiente
    w.online = true;
    await K.flush();
    expect(w.ascents.get(a.ascentId)).toMatchObject({ style: 'project', grade: '6B' });
    expect(w.store.get('ascents/asc-b')).toMatchObject({ style: 'onsight', routeName: 'Boulder rojo largo', tries: 3 });
    expect(K.get().entries.find(e => e.ascentId === 'asc-b').edited).toBe(false);
    expect(b.style).toBe('onsight');
  });

  it('cerrada en este móvil: recalcula las estadísticas y conserva las calorías', async () => {
    const w = world(); const K = w.get('KruxSession');
    await K.init({ uid: 'u1' });
    await K.start({ type: 'gym', schoolId: 'roco-1', schoolName: 'Sharma' });
    await K.addAscent(gymInfo({ ascentId: 'a1', synced: true }));
    await K.addAscent(gymInfo({ ascentId: 'a2', synced: true, grade: '6A' }));
    const item = await K.finish();
    const kcal = item.session.stats.kcal;
    expect(item.session.stats.sends).toBe(2);
    await K.editEntry(item, 'a1', { style: 'project' });
    expect(item.session.stats).toMatchObject({ sends: 1, maxGrade: '6A' });
    expect(item.session.stats.kcal).toEqual(kcal);
  });

  it('del historial (no está en el móvil): escribe el ascenso y las estadísticas de la sesión', async () => {
    const w = world(); const K = w.get('KruxSession');
    await K.init({ uid: 'u1' });
    const item = { session: { id: 'old', status: 'finished', stats: { sends: 1, meters: 120, metersKnown: 1, metersUnknown: 0, kcal: { total: 300 } } },
      entries: [{ ascentId: 'x1', style: 'flash', grade: '6a', meters: null, synced: true }] };
    expect(await K.editEntry(item, 'x1', { style: 'project' })).toBe(true);
    expect(w.store.get('ascents/x1')).toMatchObject({ style: 'project' });
    expect(w.store.get('users/u1/climb_sessions/old').stats).toMatchObject({ sends: 0, meters: 120, kcal: { total: 300 } });
    expect(await K.editEntry(item, 'nope', { style: 'flash' })).toBe(false);
  });

  it('al finalizar avisa una vez a cada compañero (de la sesión y de cada vía), no a uno mismo', async () => {
    const w = world(); const K = w.get('KruxSession');
    await K.init({ uid: 'u1' });
    await K.start({ type: 'gym', schoolId: 'roco-1', schoolName: 'Sharma', companions: ['p1'] });
    await K.addAscent(gymInfo({ ascentId: 'a1', synced: true, companions: ['p1', 'p2', 'u1'] }));
    const item = await K.finish();
    await flushAsync();
    expect(w.notified.map(n => n.to).sort()).toEqual(['p1', 'p2']);
    expect(w.notified[0]).toMatchObject({ type: 'session_shared', sessionId: item.session.id, schoolName: 'Sharma' });
    expect(w.notified[0].text).toContain('Sharma');
  });

  it('sin compañeros no avisa a nadie', async () => {
    const w = world(); const K = w.get('KruxSession');
    await K.init({ uid: 'u1' });
    await K.start({ type: 'gym', schoolId: 'roco-1', schoolName: 'Sharma' });
    await K.addAscent(gymInfo({ ascentId: 'a1', synced: true }));
    await K.finish();
    await flushAsync();
    expect(w.notified).toHaveLength(0);
  });
});

describe('cómo te has sentido (registro psicológico de la sesión)', () => {
  it('solo guarda campos conocidos; vacío equivale a no responder', () => {
    const w = world(); const clean = w.get('kxsCleanMood');
    expect(clean({}, 5)).toBeNull();
    expect(clean({ overall: 0, tags: ['inventada'], note: '   ' }, 5)).toBeNull();
    expect(clean({ overall: 4, fear: 9, energy: '3', tags: ['miedo', 'miedo', 'x', 'calma'], note: 'y'.repeat(800), secreto: 1 }, 7))
      .toEqual({ v: 1, overall: 4, energy: 3, confidence: 0, fear: 0, focus: 0, tags: ['miedo', 'calma'], note: 'y'.repeat(500), at: 7 });
  });

  it('tendencia: medias de las últimas sesiones con registro, emociones más repetidas y serie en orden', () => {
    const w = world(); const trend = w.get('kxsMoodTrend');
    const m = (overall, fear, tags) => ({ v: 1, overall, energy: 0, confidence: 0, fear, focus: 0, tags, note: '' });
    const t = trend([
      { id: 'c', startedAt: 3, mood: m(5, 1, ['disfrute', 'calma']) },
      { id: 'x', startedAt: 2.5, mood: null },
      { id: 'b', startedAt: 2, mood: m(2, 4, ['miedo', 'disfrute']) },
      { id: 'a', startedAt: 1, mood: m(4, 0, ['disfrute']) }
    ]);
    expect(t.count).toBe(3);
    expect(t.avg).toMatchObject({ overall: 3.7, fear: 2.5, energy: null });
    expect(t.tags[0]).toEqual(['disfrute', 3]);
    expect(t.series.map(p => p.id)).toEqual(['a', 'b', 'c']);
  });

  it('sugiere un contenido de Entrena › Mental según lo anotado', () => {
    const w = world(); const sug = w.get('kxsMoodSuggestion');
    expect(sug({ tags: ['bloqueo', 'miedo'] })).toBe('m08-protocolo-ante-un-bloqueo');
    expect(sug({ tags: [], fear: 5 })).toBe('m05-respiracion-ante-el-miedo');
    expect(sug({ tags: ['frustracion'] })).toBe('f02-ficha-de-analisis-de-un-intento');
    expect(sug({ tags: ['disfrute'], focus: 4, confidence: 4 })).toBeNull();
  });

  it('al cerrar la sesión sin conexión se guarda en el móvil y se sube con la sesión', async () => {
    const w = world(); const K = w.get('KruxSession');
    await K.init({ uid: 'u1' });
    await K.start({ type: 'gym', schoolId: 'roco-1', schoolName: 'Sharma' });
    w.online = false;
    const item = await K.finish();
    expect(K.setMood(item, { overall: 4, tags: ['calma'] })).toMatchObject({ overall: 4, tags: ['calma'] });
    expect((await K.list())[0].mood).toMatchObject({ overall: 4 });
    w.online = true;
    await K.flush();
    expect(w.store.get(`users/u1/climb_sessions/${item.session.id}`).mood).toMatchObject({ overall: 4, tags: ['calma'] });
  });

  it('desde el historial (ya subida): se anota, se corrige y se borra con la cola', async () => {
    const w = world(); const K = w.get('KruxSession');
    await K.init({ uid: 'u1' });
    const item = { session: { id: 'old', status: 'finished', startedAt: 1 }, entries: [] };
    w.online = false;
    K.setMood(item, { overall: 2, fear: 5 });
    w.online = true;
    await K.flush();
    expect(w.store.get('users/u1/climb_sessions/old').mood).toMatchObject({ overall: 2, fear: 5 });
    K.setMood(item, {});
    await K.flush();
    expect(w.store.get('users/u1/climb_sessions/old').mood).toBeNull();
    expect(K.setMood({ session: { id: 'act', status: 'active' } }, { overall: 3 })).toBeNull();   // solo sesiones cerradas
  });
});

describe('apuntes y exportación del entrenamiento', () => {
  const load = () => {
    const ctx = vm.createContext({ console, setTimeout, clearTimeout, setInterval: () => 0, Date });
    vm.runInContext(SRC + '\nthis.kxsExportText = kxsExportText; this.kxsCleanEdit = kxsCleanEdit;', ctx);
    return ctx;
  };
  const t0 = Date.UTC(2026, 11, 22, 17, 0);
  const session = { id: 's1', type: 'gym', startedAt: t0, endedAt: t0 + 3600000, activeMs: 3600000, pauses: [], schoolName: 'Roco Test', companions: ['uid-secreto'], ascentIds: ['a', 'b'],
    stats: { kcal: { total: 300 } }, mood: { overall: 4, energy: 2, tags: ['calma'], note: 'Cansado\nal final' }, gps: { enabled: false } };
  const entries = [
    { ascentId: 'a', routeName: 'Azul', grade: '6a', style: 'flash', climbType: 'boulder', at: t0 + 60000, tries: 1, rating: 4, notes: 'Talón arriba\n## no es un título' },
    { ascentId: 'b', routeName: 'Roja', grade: '6b', style: 'project', climbType: 'indoor', at: t0 + 120000, tries: 3, rating: 0, notes: '' }
  ];

  it('incluye cada vía con su grado, resultado, intentos y apuntes, sin identificar a compañeros', () => {
    const text = load().kxsExportText([{ session, entries }], t0);
    for (const s of ['Roco Test', 'Azul (bloque, 6a)', 'Talón arriba', 'Roja (vía, 6b)', 'Intentos: 3', 'Proyecto (no encadenada)', 'Valoración: 4/5', 'Calorías estimadas: 300', 'Compañeros: 1', 'En general: Bien (4/5)', 'al final']) expect(text).toContain(s);
    expect(text).not.toContain('uid-secreto');
    expect(text.split('\n').filter(l => l.startsWith('## '))).toHaveLength(1);   // las notas van sangradas
  });

  it('avisa si faltan registros que no se pudieron leer', () => {
    expect(load().kxsExportText([{ session, entries: [] }], t0)).toContain('2 registros de esta sesión no se han podido leer');
  });

  it('guardar sin tocar las notas de un ascenso leído no las cambia', () => {
    const e = { notes: 'Talón arriba', rating: 4, tries: 1, style: 'flash' };
    expect(load().kxsCleanEdit({ notes: 'Talón arriba', tries: '1', style: 'flash' }, e)).toEqual({});
  });

  it('las sesiones leídas de Firestore conservan notas y valoración', () => {
    expect(SRC).toMatch(/notes: a\.notes \|\| '', rating: a\.rating \|\| 0/);
  });
});

describe('cómo te has sentido, con la subida a medias', () => {
  it('lo anotado mientras la sesión se está subiendo no se pierde', async () => {
    const w = world(); const K = w.get('KruxSession');
    await K.init({ uid: 'u1' });
    await K.start({ type: 'gym', schoolId: 'r1', schoolName: 'Roco' });
    let release; w.gate = new Promise(r => { release = r; });
    const done = await K.finish();
    await flushAsync();                                        // la subida queda en el aire
    K.setMood(done, { overall: 4, note: 'bien' });
    expect((await K.list())[0].mood.overall).toBe(4);          // ya se ve antes de terminar de subir
    w.gate = null; release();
    await flushAsync(); await K.flush(); await flushAsync();
    expect(w.store.get(`users/u1/climb_sessions/${done.session.id}`).mood).toMatchObject({ overall: 4, note: 'bien' });
  });
});

describe('historial mientras la sesión termina de subir', () => {
  it('no desaparece si la subida acaba mientras se está leyendo del servidor', async () => {
    const w = world(); const K = w.get('KruxSession');
    await K.init({ uid: 'u1' });
    await K.start({ type: 'gym', schoolId: 'r1', schoolName: 'Roco' });
    let release; w.gate = new Promise(r => { release = r; });
    const done = await K.finish();
    await flushAsync();
    // La consulta sale antes de que el servidor tenga la sesión terminada y vuelve después de subirla
    w.listGate = async () => { w.gate = null; release(); await flushAsync(); };
    const list = await K.list();
    expect(list.map(s => s.id)).toContain(done.session.id);
  });
});
