// INC-01 · La barrera DENTRO del motor de sesiones. Se carga el módulo real de la app con un DOM mínimo y un reloj controlado y se
// llaman directamente las funciones que ejecutan, cronometran y anotan: ninguna depende de la pantalla para negarse.
import { describe, it, expect } from 'vitest';
import { createRequire } from 'node:module';
import fs from 'node:fs';
import vm from 'node:vm';

const require = createRequire(import.meta.url);
const read = f => fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8').replace(/\r\n/g, '\n');
const GATE = read('train-age-gate.js');
const APP = read('app_3.js');
const START = APP.indexOf('// ================== ACTIVE SESSION MODULE ==================');
const END = APP.indexOf('// ================== PLAN EDITOR MODULE ==================');
const FUNCS = ['open', 'close', 'completeSet', 'toggleTimer', 'setMode', 'resumeSession', 'pauseSession', 'nextExercise', 'changeLoad', 'setRpe',
  'applySwap', 'openSwap', 'closePain', 'tickWork', 'tickReady', 'tickRest', 'tickElapsed', 'autoStartWork', 'showCompletion', 'requestFinish'];
const HOOK = `window.__engine = { ${FUNCS.join(', ')}, ex: () => EXERCISES()[exIdx],
    state: () => ({ mode, timerSec, elapsedSec, exIdx, setsDone, sets: record ? record.exercises.reduce((a, e) => a + e.sets.length, 0) : 0,
      weight: EXERCISES()[exIdx] ? EXERCISES()[exIdx].weight : null, rpe: record ? record.exercises.map(e => e.sets.map(s => s.rpe)) : [],
      names: EXERCISES().map(e => e.name), paused: !!paused }) };
  window.openActiveSession = open;`;
// El enganche solo existe en la prueba
const ENGINE = APP.slice(START, END).replace('  window.openActiveSession = open;', () => '  ' + HOOK);

const Y = new Date().getFullYear();
const ADULT = `${Y - 30}-01`, MINOR = `${Y - 16}-01`;
const item = (name, id, o) => Object.assign({ name, ...(id ? { exerciseId: id } : {}), sets: 3, reps: 0, workSec: 30, weight: 0, restSec: 20, rpeTarget: 6 }, o);
const HANG = item('Suspensión pasiva', 'suspension-pasiva');
const PULL = item('Dominada estricta', 'dominada-estricta', { workSec: 0, reps: 5 });
const PLANK = item('Plancha', 'plancha');

function fakeDom(missing) {
  const els = new Map();
  const make = id => {
    const classes = new Set(['session-modal', 'session-pause', 'session-pain', 'confirm-modal'].includes(id) ? ['hidden'] : []);
    const el = {
      id, style: { setProperty() {} }, dataset: {}, textContent: '', innerHTML: '', value: '', hidden: false, disabled: false, children: [],
      classList: {
        add: c => classes.add(c), remove: c => classes.delete(c), contains: c => classes.has(c),
        toggle: (c, on) => { const v = on === undefined ? !classes.has(c) : !!on; if (v) classes.add(c); else classes.delete(c); return v; }
      },
      setAttribute(k, v) { el['attr:' + k] = v; }, getAttribute: k => el['attr:' + k] ?? null, removeAttribute(k) { delete el['attr:' + k]; },
      addEventListener() {}, removeEventListener() {}, focus() {}, closest: () => null,
      querySelector: () => make('q'), querySelectorAll: () => [],
      appendChild(c) { el.children.push(c); c.parentNode = el; if (c.id) els.set(c.id, c); },
      remove() { els.delete(el.id); }
    };
    return el;
  };
  const listeners = {};
  return {
    body: make('body'), listeners, visibilityState: 'visible',
    createElement: () => make(''),
    getElementById: id => {
      if (missing.has(id)) return null;
      if (id === 'krux-age-lock') return els.get(id) || null;
      if (!els.has(id)) els.set(id, make(id));
      return els.get(id);
    },
    addEventListener: (t, fn) => { (listeners[t] = listeners[t] || []).push(fn); },
    querySelector: () => null, querySelectorAll: () => []
  };
}

// Una app con el motor y la barrera. birth: fecha declarada; se cambia con setBirth
function app({ birth = ADULT, gate = true } = {}) {
  const missing = new Set(), document = fakeDom(missing), timers = new Map(), saved = [], confirms = [];
  let next = 1, month = birth;
  const w = {
    document, console, navigator: {},
    localStorage: { getItem: () => null, setItem() {} },
    setInterval: fn => { timers.set(next, { fn, every: true }); return next++; },
    setTimeout: fn => { timers.set(next, { fn, every: false }); return next++; },
    clearInterval: id => timers.delete(id), clearTimeout: id => timers.delete(id),
    addEventListener() {},
    showToast() {},
    kruxConfirm: (t, m, fn) => confirms.push(fn),
    kruxTrainLog: [],
    KruxTrainStore: { currentUid: () => 'u', isSignedIn: () => true, saveSession: r => { saved.push(JSON.parse(JSON.stringify(r))); return Promise.resolve(true); }, updateSession: () => Promise.resolve(true), persistLog() {} }
  };
  w.window = w; w.self = w;
  vm.createContext(w);
  const X = require('../train-exercises.js');
  const catalog = X.createCatalog(require('../train-catalog-data.js'));
  w.KruxLibrary = { catalog: () => catalog, close() {}, open(o) { w.pick = o; } };
  w.KruxExercises = X;
  // La rama de desarrollo exige además su motor de elegibilidad: aquí lo deja pasar todo, para medir solo la barrera de edad
  w.KruxEligibility = { gate: { filterItems: items => ({ kept: items, removed: [] }), prescriptionIssues: () => [] } };
  if (gate) { vm.runInContext(GATE, w); w.KruxAgeGate.setSource(() => month); }
  vm.runInContext(ENGINE, w);
  return {
    w, document, missing, saved, confirms, timers,
    get e() { return w.__engine; },
    state: () => w.__engine.state(),
    running: () => w.KruxTrainSession.isRunning(),
    lock: () => w.KruxTrainSession.lockReason(),
    setBirth: v => { month = v; },
    panel: () => document.getElementById('krux-age-lock'),
    // n segundos: se ejecutan los intervalos vivos
    seconds: n => { for (let i = 0; i < n; i++) [...timers].forEach(([id, v]) => { if (v.every && timers.has(id)) v.fn(); }); },
    start: list => { w.kruxTrainData = { name: 'Sesión', demo: false, exercises: JSON.parse(JSON.stringify(list)) }; w.__engine.open(); return w.KruxTrainSession.isRunning(); }
  };
}

// Adulto trabajando: cronómetro en marcha y una serie registrada. Demuestra que el ejercicio llega de verdad a ejecutarse
function working(list = [HANG, PLANK]) {
  const t = app();
  expect(t.start(list)).toBe(true);
  t.seconds(8);
  t.e.completeSet();
  t.e.toggleTimer();   // salta el descanso
  t.seconds(8);
  const s = t.state();
  expect(s.names[0]).toBe(list[0].name);
  expect(s.sets).toBe(1);
  expect(s.mode).toBe('work');
  expect(s.elapsedSec).toBeGreaterThan(10);
  return t;
}

// Todo lo que ejecuta, cronometra, avanza, cambia o anota, llamado directamente
function attempt(t) {
  const e = t.e;
  for (let i = 0; i < 3; i++) {
    e.resumeSession(); e.toggleTimer(); e.setMode('work'); e.setMode('rest'); e.setMode('idle'); e.autoStartWork(e.ex());
    e.tickWork(); e.tickReady(); e.tickRest(); e.tickElapsed(); e.completeSet(); e.nextExercise();
    e.changeLoad(5); e.setRpe(9); e.applySwap(item('Plancha lateral', 'plancha')); e.openSwap(); e.closePain('skip'); e.closePain('cancel');
    t.seconds(60);
  }
}
const KEYS = ['sets', 'timerSec', 'elapsedSec', 'exIdx', 'setsDone', 'weight', 'rpe', 'names'];
const pick = s => KEYS.map(k => [k, s[k]]);
const frozen = t => {
  const before = t.state();
  attempt(t);
  expect(pick(t.state())).toEqual(pick(before));
  expect(t.saved).toEqual([]);
  expect(t.w.pick).toBeUndefined();
  expect(t.lock()).not.toBeNull();
};

describe('el motor localizado', () => {
  it('es el módulo real', () => {
    expect(START).toBeGreaterThan(0);
    expect(END).toBeGreaterThan(START);
    expect(ENGINE).toContain('window.__engine');
  });
});

describe('adulto con fecha válida', () => {
  it('cronometra, registra, avanza, cambia la carga y guarda como siempre', () => {
    const t = working();
    t.e.changeLoad(2); t.e.setRpe(7);
    expect(t.state().weight).toBe(2);
    t.e.nextExercise();
    expect(t.state().exIdx).toBe(1);
    expect(t.lock()).toBeNull();
    expect(t.panel()).toBeNull();
    t.e.requestFinish(); t.confirms.at(-1)();
    expect(t.saved).toHaveLength(1);
  });
});

const CASES = [['menor de 18', MINOR], ['sin fecha', null], ['fecha inválida', '2000-13'], ['fecha ilegible', 'ayer']];

describe('cambio de elegibilidad con la sesión activa', () => {
  it('reanudar, por sí solo, no quita la pausa ni arranca ningún cronómetro', () => {
    const t = working();
    t.setBirth(MINOR);
    t.seconds(1);
    const vivos = t.timers.size;
    t.e.resumeSession();
    expect(t.state().paused).toBe(true);
    expect(t.timers.size).toBe(vivos);
  });
  it('sin saber qué contiene la sesión, la barrera no la da por buena', () => {
    const t = app({ birth: null });
    for (const items of [[], undefined, null]) expect(t.w.KruxAgeGate.sessionCheck(items, t.w.KruxLibrary.catalog())).toBe('unknown');
  });
  for (const [label, birth] of CASES) {
    it(`${label}: ninguna llamada directa ejecuta nada`, () => {
      const t = working();
      t.setBirth(birth);
      t.e.completeSet();   // la primera acción tras el cambio ya se niega
      expect(t.state().sets).toBe(1);
      frozen(t);
      expect(t.panel()).not.toBeNull();
    });
  }
  it('sin tocar nada, la vigilancia del motor la detiene en un segundo', () => {
    const t = working();
    t.setBirth(MINOR);
    t.seconds(1);
    const s = t.state();
    t.seconds(120);
    expect(t.lock()).toBe('restricted');
    expect(pick(t.state())).toEqual(pick(s));
  });
  for (const fn of ['completeSet', 'toggleTimer', 'tickWork', 'tickElapsed', 'nextExercise']) {
    it(`llamar solo a ${fn} justo después del cambio no hace nada`, () => {
      const t = working();
      const s = t.state();
      t.setBirth(MINOR);
      t.e[fn]();
      expect(pick(t.state())).toEqual(pick(s));
    });
  }
  it('barrera que falla al comprobar: bloqueada', () => {
    const t = working();
    t.w.KruxAgeGate = { sessionCheck() { throw new Error('x'); } };
    frozen(t);
    expect(t.lock()).toBe('unavailable');
  });
  it('barrera ausente a mitad de sesión: bloqueada', () => {
    const t = working();
    t.w.KruxAgeGate = undefined;
    frozen(t);
  });
  it('respuesta inesperada de la barrera: bloqueada', () => {
    const t = working();
    t.w.KruxAgeGate = { sessionCheck: () => undefined, sessionPanel() {} };
    frozen(t);
  });
});

describe('la pantalla no impone nada: cambiarla no abre la sesión', () => {
  const UI = {
    'sin botón de pausa': ['session-pause-btn'],
    'sin ventana de sesión con ese nombre': ['session-modal'],
    'sin capa de pausa ni reanudar': ['session-pause', 'session-resume-btn'],
    'sin ningún control': ['session-modal', 'session-pause', 'session-pause-btn', 'session-resume-btn', 'session-swap-btn', 'session-btn-main', 'session-pain', 'confirm-ok', 'confirm-cancel']
  };
  for (const [label, ids] of Object.entries(UI)) {
    it(label, () => {
      const t = working();
      ids.forEach(i => t.missing.add(i));
      t.setBirth(MINOR);
      frozen(t);
    });
  }
  it('sin KruxTrainSession.isRunning (o sustituido entero)', () => {
    const t = working();
    t.w.KruxTrainSession = {};
    t.setBirth(MINOR);
    const s = t.state();
    attempt(t);
    expect(pick(t.state())).toEqual(pick(s));
  });
  it('si el aviso no se puede dibujar, sigue bloqueada', () => {
    const t = working();
    t.w.KruxAgeGate = Object.assign({}, t.w.KruxAgeGate, { sessionPanel() { throw new Error('sin DOM'); } });
    t.setBirth(MINOR);
    frozen(t);
  });
});

describe('inicio', () => {
  const LISTS = [['suspensión', [HANG]], ['dominada tras un ejercicio libre', [PLANK, PULL]], ['ejercicio sin identificar', [item('Suspensiones en canto', null)]]];
  for (const [label, birth] of CASES) {
    for (const [name, list] of LISTS) {
      it(`${label}: llamar al motor directamente no abre ${name}`, () => {
        const t = app({ birth });
        expect(t.start(list)).toBe(false);
        expect(t.state().sets).toBe(0);
        expect(t.timers.size).toBe(0);
      });
    }
  }
  it('sin barrera no se abre ninguna sesión', () => {
    expect(app({ gate: false }).start([PLANK])).toBe(false);
  });
  it('sin fecha, una sesión sin ejercicios protegidos funciona', () => {
    const t = app({ birth: null });
    expect(t.start([PLANK])).toBe(true);
    t.seconds(8);
    t.e.completeSet();
    expect(t.state().sets).toBe(1);
  });
  it('un ejercicio sin identificar deja de poder ejecutarse al perder la fecha', () => {
    const t = app();
    expect(t.start([item('Plancha', null)])).toBe(true);
    t.setBirth(null);
    frozen(t);
    expect(t.lock()).toBe('unknown');
  });
});

describe('cambiar de ejercicio', () => {
  it('menor: no puede cambiar a uno protegido y la sesión libre de ellos sigue', () => {
    const t = app({ birth: MINOR });
    expect(t.start([PLANK])).toBe(true);
    expect(t.e.applySwap(HANG)).toBe(false);
    expect(t.state().names).toEqual(['Plancha']);
    expect(t.lock()).toBeNull();
  });
  it('adulto: cambia a una dominada y, al dejar de serlo, se detiene', () => {
    const t = app();
    t.start([PLANK]);
    expect(t.e.applySwap(PULL)).toBe(true);
    t.setBirth(MINOR);
    frozen(t);
  });
});

describe('salida segura y recuperación', () => {
  it('finalizar guarda solo lo hecho', () => {
    const t = working();
    t.setBirth(MINOR);
    attempt(t);
    t.e.requestFinish(); t.confirms.at(-1)();
    expect(t.saved).toHaveLength(1);
    expect(t.saved[0].exercises.map(x => x.sets.length)).toEqual([1, 0]);
    expect(t.lock()).toBeNull();
  });
  it('cerrar deja el motor limpio y los registros anteriores intactos', () => {
    const t = working();
    t.w.kruxTrainLog.push({ previo: true });
    t.setBirth(MINOR);
    t.seconds(1);
    t.e.close();
    expect(t.running()).toBe(false);
    expect(t.lock()).toBeNull();
    expect(t.panel()).toBeNull();
    expect(t.w.kruxTrainLog).toEqual([{ previo: true }]);
  });
  it('al recuperar la fecha queda en pausa y reanudar vuelve a cronometrar', () => {
    const t = working();
    t.setBirth(null);
    t.seconds(2);
    t.setBirth(ADULT);
    t.seconds(1);
    expect(t.lock()).toBeNull();
    expect(t.state().paused).toBe(true);
    const s = t.state();
    t.e.resumeSession();
    t.seconds(3);
    expect(t.state().elapsedSec).toBeGreaterThan(s.elapsedSec);
  });
  it('volver a primer plano comprueba antes de seguir', () => {
    const t = working();
    t.setBirth(MINOR);
    t.document.listeners.visibilitychange.forEach(fn => fn());
    expect(t.lock()).toBe('restricted');
  });
});
