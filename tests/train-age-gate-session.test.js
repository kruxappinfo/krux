// INC-01 · Revalidación de la sesión EN CURSO, con la pantalla de sesión y el reloj simulados. Igual en las dos ramas.
import { describe, it, expect } from 'vitest';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const require = createRequire(import.meta.url);
const X = require('../train-exercises.js');
const DATA = require('../train-catalog-data.js');
const catalog = X.createCatalog(DATA);
const SRC = readFileSync(new URL('../train-age-gate.js', import.meta.url), 'utf8');

const PLANK = { name: 'Plancha', exerciseId: 'plancha' }, PULL = { name: 'Dominada estricta', exerciseId: 'dominada-estricta' };

function world({ birth = '1990-05', now = '2026-12-24T12:00:00' } = {}) {
  const clock = { t: new Date(now).getTime() };
  class FakeDate extends Date { constructor(...a) { if (a.length) super(...a); else super(clock.t); } static now() { return clock.t; } }
  const state = { birth, running: false, paused: false, plog: false, confirm: false };
  const presses = [], opened = [], listeners = {}, docListeners = {}, timers = [], elements = new Map();
  const rects = on => () => (on() ? [{}] : []);
  const button = (id, onClick, visible = () => state.running) => elements.set(id, { id, click: () => { presses.push(id); onClick(); }, getClientRects: rects(visible) });
  button('session-pause-btn', () => { state.paused = true; });
  button('session-pause-finish', () => { state.confirm = true; }, () => state.paused);
  button('session-finish-btn', () => { state.confirm = true; });
  button('session-pause-exit', () => { state.running = false; state.paused = false; }, () => state.paused);
  button('session-close-btn', () => { state.running = false; });
  elements.set('session-pause', { getClientRects: rects(() => state.paused) });
  elements.set('plog-save-btn', { getClientRects: rects(() => state.plog) });
  elements.set('confirm-ok', { getClientRects: rects(() => state.confirm) });
  elements.set('session-modal', { appendChild: p => elements.set(p.id, p) });
  const panelElement = () => {
    const attrs = {}, why = {}, clicks = [];
    const p = {
      id: '', style: {}, innerHTML: '', why, setAttribute: (k, v) => { attrs[k] = v; }, getAttribute: k => attrs[k] ?? null,
      addEventListener: (t, fn) => clicks.push(fn), querySelector: () => why, remove: () => elements.delete(p.id),
      press: kind => clicks.forEach(fn => fn({ target: { closest: () => ({ getAttribute: () => kind }) } }))
    };
    return p;
  };
  const ctx = vm.createContext({ Date: FakeDate, Map, Set, Object, Array, Promise, clearTimeout: () => {} });
  ctx.self = ctx;
  ctx.document = { getElementById: id => elements.get(id) || null, createElement: panelElement, addEventListener: (t, fn) => (docListeners[t] ||= []).push(fn) };
  ctx.addEventListener = (t, fn, opts) => (listeners[t] ||= []).push({ fn, opts });
  ctx.setInterval = fn => timers.push(fn);
  const libraryCalls = [];
  ctx.KruxLibrary = { catalog: () => catalog, open: o => libraryCalls.push(o), close: () => libraryCalls.push('close') };
  ctx.KruxTrainSession = { isRunning: () => state.running };
  const writes = [];
  ctx.KruxTrainStore = { saveSession: d => { writes.push(d); return 'ok'; }, updateSession: d => { writes.push(d); return 'ok'; }, persistLog: d => { writes.push(d); return 'ok'; } };
  ctx.showToast = () => {};
  ctx.openActiveSession = () => { opened.push((ctx.kruxTrainData.exercises || []).map(e => e.exerciseId)); state.running = true; state.paused = false; };
  vm.runInContext(SRC, ctx);
  const gate = ctx.KruxAgeGate;
  gate.setSource(() => state.birth);
  const panel = () => elements.get('krux-age-lock') || null;
  // Evento de la pantalla de sesión, como lo vería la app: ¿llega?
  const send = (type, target = 'session', extra = {}) => {
    let reached = true;
    const e = {
      type, key: extra.key,
      target: { closest: sel => (sel === '#session-modal' ? target === 'session' || target === 'panel' : sel === '#krux-age-lock' ? target === 'panel' : sel === '#confirm-ok' ? target === 'confirm' : false) ? {} : null },
      stopImmediatePropagation: () => { reached = false; }, preventDefault: () => {}
    };
    (listeners[type] || []).forEach(l => l.fn(e));
    return reached;
  };
  return {
    ctx, gate, state, presses, opened, listeners, docListeners, writes, libraryCalls, panel, send, clock,
    start(exercises) { ctx.kruxTrainData = { name: 's', exercises }; ctx.openActiveSession(); },
    tick: () => timers.forEach(fn => fn()),
    fire: (type) => { (docListeners[type] || []).forEach(fn => fn({})); (listeners[type] || []).forEach(l => l.fn({ type, target: {} })); },
    year: y => { clock.t = new Date(`${y}-12-24T12:00:00`).getTime(); }
  };
}
const CONTROLS = ['click', 'pointerdown', 'pointerup', 'mousedown', 'mouseup', 'touchstart', 'touchend'];
const running = (exercises = [PULL, PLANK], opts) => { const w = world(opts); w.start(exercises); return w; };
const allReach = w => CONTROLS.every(t => w.send(t)) && w.send('keydown', 'session', { key: ' ' });
const noneReach = w => CONTROLS.every(t => !w.send(t)) && !w.send('keydown', 'session', { key: ' ' }) && !w.send('keydown', 'other', { key: 'Enter' });

describe('adulto con fecha válida: nada cambia', () => {
  it('ni panel, ni pausa, ni controles retenidos, con cualquier disparador', () => {
    const w = running();
    w.tick(); w.fire('visibilitychange'); w.fire('focus'); w.fire('pageshow'); w.fire('resume');
    expect(allReach(w)).toBe(true);
    expect([w.gate.isSessionLocked(), w.panel(), w.presses]).toEqual([false, null, []]);
  });
});

describe('la fecha deja de valer con la sesión en curso', () => {
  for (const [label, birth] of [['pasa a menor', '2012-01'], ['se borra', null], ['es inválida', '2000-13'], ['no se puede leer', undefined]]) {
    it(`${label}: se pausa, se tapa y ningún control llega a la app`, () => {
      const w = running();
      w.state.birth = birth; w.tick();
      expect(w.gate.isSessionLocked()).toBe(true);
      expect(w.state.paused).toBe(true);
      expect(w.panel()).not.toBeNull();
      expect(noneReach(w)).toBe(true);
      expect(w.send('keydown', 'session', { key: 'Tab' })).toBe(true);
      expect(w.send('click', 'panel')).toBe(true);
      expect(w.send('keydown', 'confirm', { key: 'Enter' })).toBe(true);
    });
  }
  it('el primer toque ya se retiene, sin esperar al temporizador', () => {
    const w = running();
    w.state.birth = '2012-01';
    expect(w.send('click')).toBe(false);
  });
  it('también si la sesión solo llegará más tarde a lo protegido, o contiene algo sin identificar', () => {
    for (const list of [[PLANK, PULL], [PLANK, { name: 'Dominadas' }]]) {
      const w = running(list);
      w.state.birth = null; w.tick();
      expect(w.gate.isSessionLocked()).toBe(true);
    }
  });
  it('una sesión sin nada protegido sigue adelante', () => {
    const w = running([PLANK]);
    w.state.birth = null; w.tick();
    expect(allReach(w)).toBe(true);
    expect(w.gate.isSessionLocked()).toBe(false);
  });
  it('una sesión abierta sin pasar por la barrera (recuperada) con edad desconocida: bloqueada', () => {
    const w = world({ birth: null });
    w.state.running = true; w.tick();
    expect(w.gate.isSessionLocked()).toBe(true);
  });
  it('al volver a primer plano, a enfocar o al restaurar la página se revalida', () => {
    for (const type of ['visibilitychange', 'resume', 'focus', 'pageshow']) {
      const w = running();
      w.state.birth = '2012-01'; w.fire(type);
      expect([type, w.gate.isSessionLocked()]).toEqual([type, true]);
    }
  });
  it('reanudar la app mientras sigue bloqueada la vuelve a pausar', () => {
    const w = running();
    w.state.birth = null; w.tick();
    w.state.paused = false; w.tick();
    expect(w.state.paused).toBe(true);
  });
  it('al recuperar una fecha de adulto se quita el panel', () => {
    const w = running();
    w.state.birth = null; w.tick();
    w.state.birth = '1990-05'; w.tick();
    expect([w.gate.isSessionLocked(), w.panel(), allReach(w)]).toEqual([false, null, true]);
  });
});

describe('salida segura y registros', () => {
  const locked = () => { const w = running(); w.state.birth = null; w.tick(); w.presses.length = 0; return w; };
  it('«Finalizar y guardar» usa el final de la app; con el registro a la vista el panel desaparece', () => {
    const w = locked();
    w.panel().press('finish');
    expect(w.presses).toEqual(['session-pause-finish']);
    w.state.confirm = false; w.state.plog = true; w.tick();
    expect([w.gate.isSessionLocked(), w.panel()]).toEqual([false, null]);
  });
  it('«Salir sin guardar» cierra la sesión', () => {
    const w = locked();
    w.panel().press('exit');
    expect([w.presses, w.state.running]).toEqual([['session-pause-exit'], false]);
    w.tick();
    expect(w.panel()).toBeNull();
  });
  it('guardar nunca se impide ni altera los datos, y revalida', () => {
    const w = running();
    const S = w.ctx.KruxTrainStore, data = { exercises: [{ exerciseId: 'dominada-estricta', sets: [{ n: 1 }] }] }, copy = JSON.stringify(data);
    w.state.birth = '2012-01';
    expect([S.saveSession(data), S.updateSession(data), S.persistLog(data)]).toEqual(['ok', 'ok', 'ok']);
    expect(w.writes).toHaveLength(3);
    expect(JSON.stringify(data)).toBe(copy);
    expect(w.gate.isSessionLocked()).toBe(true);
  });
});

describe('cambiar de ejercicio en plena sesión', () => {
  it('lo elegido en la biblioteca queda vigilado', () => {
    const w = running([PLANK]);
    w.ctx.KruxLibrary.open({ mode: 'pick', onPick: () => true });
    w.libraryCalls[0].onPick(PULL);
    w.state.birth = null; w.tick();
    expect(w.gate.isSessionLocked()).toBe(true);
    expect(w.libraryCalls).toContain('close');
  });
  it('una elección rechazada no cuenta', () => {
    const w = running([PLANK]);
    w.ctx.KruxLibrary.open({ mode: 'pick', onPick: () => false });
    w.libraryCalls[0].onPick(PULL);
    w.state.birth = null; w.tick();
    expect(w.gate.isSessionLocked()).toBe(false);
  });
});

describe('reloj del dispositivo', () => {
  it('atrasarlo convierte en menor y bloquea; corregirlo desbloquea', () => {
    const w = running();
    w.year(2004); w.tick();
    expect([w.gate.age(), w.gate.isSessionLocked()]).toEqual([14, true]);
    w.year(2026); w.tick();
    expect(w.gate.isSessionLocked()).toBe(false);
  });
  it('fechas de reloj disparatadas: edad desconocida y bloqueado, sin errores', () => {
    for (const t of [new Date('1900-01-01').getTime(), new Date('2200-01-01').getTime(), 8.64e15, -8.64e15, NaN]) {
      const w = running();
      w.clock.t = t;
      expect(() => w.tick()).not.toThrow();
      expect([t, w.gate.age(), w.gate.allowed(), w.gate.isSessionLocked()]).toEqual([t, null, false, true]);
    }
  });
  it('adelantarlo hace pasar por adulto a quien declaró ser menor: límite conocido y documentado', () => {
    const w = world({ birth: '2012-01' });
    w.year(2031);
    expect(w.gate.allowed()).toBe(true);
  });
});

describe('cableado', () => {
  it('los toques se escuchan en captura y los táctiles en pasivo (no frenan el desplazamiento)', () => {
    const w = world();
    for (const t of [...CONTROLS, 'keydown', 'keyup']) expect([t, w.listeners[t].map(l => [l.opts.capture, l.opts.passive])]).toEqual([t, [[true, t.startsWith('touch')]]]);
  });
});
