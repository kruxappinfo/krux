// ================== ENTRENA — BARRERA DE EDAD (INC-01) ==================
// Suspensiones, tracciones y colgados: solo para mayores de 18 años con fecha de nacimiento válida.
// Es un CRITERIO PREVENTIVO INTERNO DE KRUX, no una norma médica ni una edad establecida por la ciencia.
// La fecha la declara la propia persona: KRUX no puede comprobar la edad real.
//
// Fallo seguro: sin fecha, con una fecha inválida, sin sesión o sin haber podido leerla, se trata como «no permitido».
// Una sola fuente para todos los puntos de entrada: el motor de elegibilidad, el recomendador, la biblioteca, la sesión libre,
// los tests de dedos y el embudo de sesiones (openActiveSession).
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(root);
  else root.KruxAgeGate = factory(root);
}(typeof self !== 'undefined' ? self : this, function (root) {
  'use strict';

  const MIN_AGE = 18;

  // Lista fija: una ficha remota no puede salir de ella reescribiendo su contenido.
  const RESTRICTED_IDS = Object.freeze([
    // Suspensiones
    'suspension-pasiva', 'suspension-regleta', 'suspension-asistida', 'agarres-especificos',
    // Tracciones y colgados
    'dominada-estricta', 'dominada-lastrada', 'dominada-asistida', 'dominada-explosiva', 'bloqueo-isometrico', 'remo-invertido',
    'toes-to-bar', 'elevacion-piernas', 'trabajo-escapular',
    // Dedos con carga, campus y calentamiento con suspensiones (el motor de elegibilidad ya los limitaba a 18)
    'max-hang', 'repeaters', 'suspension-lastrada', 'block-pull', 'campus-board', 'calentamiento-especifico'
  ]);
  // Excluida a propósito: es un apoyo, no un colgado. Su revisión es independiente (docs/entrena, INC-01).
  const EXEMPT_IDS = Object.freeze(['fondos']);
  // Respaldo para fichas nuevas o remotas: lo que exige uno de estos materiales es un colgado o una suspensión.
  const HANG_GEAR = Object.freeze(['barra', 'multipresa', 'campus']);
  // Los planes, borradores y sesiones se juzgan SOLO por identificadores (exerciseId). El nombre no decide nada: un ítem sin
  // identificador, o con uno que no está en el catálogo, no se puede comprobar y queda bloqueado si no consta la mayoría de edad.
  const MSG_UNDER = 'KRUX reserva las suspensiones, tracciones y colgados para mayores de 18 años. Es una precaución interna de la app, no una norma médica.';
  const MSG_UNKNOWN = 'Para suspensiones, tracciones y colgados indica tu mes y año de nacimiento en Entrena › Tests de nivel. KRUX los reserva a mayores de 18 años como precaución interna.';

  // ── Edad ────────────────────────────────────────────────────────────
  // 'AAAA-MM'. En el mes del cumpleaños todavía no se cuenta como cumplido (prudente). Fuera de 5-100 años: no válida.
  function ageFrom(birthMonth, today) {
    const m = /^(\d{4})-(\d{2})$/.exec(typeof birthMonth === 'string' ? birthMonth : '');
    const t = /^(\d{4})-(\d{2})/.exec(String(today || ''));
    if (!m || !t) return null;
    const by = +m[1], bm = +m[2], ty = +t[1], tm = +t[2];
    if (bm < 1 || bm > 12) return null;
    const age = ty - by - (tm <= bm ? 1 : 0);
    return age >= 5 && age <= 100 ? age : null;
  }
  const todayKey = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };

  const MSG_PENDING = 'Tu fecha de nacimiento está pendiente de confirmar: se necesita conexión. Hasta entonces, suspensiones, tracciones y colgados siguen bloqueados.';
  const MSG_NOID = 'Hay ejercicios que KRUX no puede identificar porque no están enlazados a una ficha. Sustitúyelos por ejercicios de la biblioteca';

  // ── Fuente de la fecha ──────────────────────────────────────────────
  // En la app: users/{uid}/training_check/current, en vivo y solo de la cuenta actual. En las pruebas: setSource().
  let stored = { uid: null, birthMonth: null, pending: null };
  let source = null, stop = null;
  const listeners = new Set();
  const currentUid = () => { try { const u = root.firebase && root.firebase.auth().currentUser; return u ? u.uid : null; } catch (_) { return null; } };
  const notify = () => listeners.forEach(fn => { try { fn(); } catch (_) { /* un oyente no afecta a la barrera */ } });

  function birthMonth() {
    try {
      if (source) return source();
      return stored.uid && stored.uid === currentUid() ? stored.birthMonth : null;
    } catch (_) { return null; }
  }
  const age = today => ageFrom(birthMonth(), today || todayKey());
  const allowed = today => { const a = age(today); return Number.isInteger(a) && a >= MIN_AGE; };
  // Fecha escrita en este dispositivo que el servidor aún no ha confirmado (no concede nada)
  const pendingMonth = () => (stored.uid && stored.uid === currentUid() ? stored.pending : null);
  const message = () => (age() != null ? MSG_UNDER : pendingMonth() ? MSG_PENDING : MSG_UNKNOWN);
  const noIdMessage = () => MSG_NOID + (age() == null ? ' o indica tu fecha de nacimiento en Entrena › Tests de nivel.' : '.');

  const doc = uid => root.firebase.firestore().collection('users').doc(uid).collection('training_check').doc('current');
  function watch(user) {
    if (stop) { stop(); stop = null; }
    stored = { uid: user ? user.uid : null, birthMonth: null, pending: null };
    notify();
    if (!user) return;
    try {
      // includeMetadataChanges: hace falta para saber cuándo el servidor confirma una escritura local
      stop = doc(user.uid).onSnapshot({ includeMetadataChanges: true }, s => {
        if (stored.uid !== user.uid) return;
        const v = s.exists ? s.data().birthMonth : null, a = ageFrom(v, todayKey());
        // Una escritura sin confirmar puede quitar acceso al instante, pero nunca darlo
        const unconfirmed = !!(s.metadata && s.metadata.hasPendingWrites) && a != null && a >= MIN_AGE;
        stored.pending = unconfirmed ? v : null;
        stored.birthMonth = a == null || unconfirmed ? null : v;
        notify();
      }, () => {
        stop = null;   // el oyente ha muerto: save() lo vuelve a abrir
        if (stored.uid === user.uid) { stored.birthMonth = null; stored.pending = null; notify(); }
      });
    } catch (_) { stop = null; stored.birthMonth = null; }
  }
  // Guarda o borra la fecha. Devuelve false si no es válida o no hay cuenta.
  async function save(value) {
    const uid = currentUid();
    if (!uid || ageFrom(value, todayKey()) == null) return false;
    if (!stop) watch(root.firebase.auth().currentUser);
    await doc(uid).set({ schemaVersion: 1, birthMonth: value, updatedAt: root.firebase.firestore.FieldValue.serverTimestamp() });
    return true;
  }
  async function clear() {
    const uid = currentUid();
    if (!uid) return false;
    await doc(uid).delete();
    return true;
  }

  // ── Qué está restringido ────────────────────────────────────────────
  const list = v => (Array.isArray(v) ? v : []);
  const isRestricted = ex => !!ex && !EXEMPT_IDS.includes(ex.id)
    && (RESTRICTED_IDS.includes(ex.id) || list(ex.equipment && ex.equipment.required).some(g => HANG_GEAR.includes(g)));
  const gearKnown = ex => !!(ex && ex.equipment && Array.isArray(ex.equipment.required));
  // → 'ok' | 'restricted' | 'unknown'. Solo identificadores: el nombre del ítem no se lee.
  function classify(item, catalog) {
    if (!item || typeof item !== 'object' || Array.isArray(item)) return 'unknown';
    if (Array.isArray(item.exercises) || Array.isArray(item.items)) return 'unknown';   // bloque agrupado: formato no reconocido
    const id = typeof item.exerciseId === 'string' ? item.exerciseId : '';
    if (!id) return 'unknown';
    if (RESTRICTED_IDS.includes(id)) return 'restricted';
    if (EXEMPT_IDS.includes(id)) return 'ok';
    const ex = catalog && catalog.byId ? catalog.byId.get(id) : null;
    if (!gearKnown(ex)) return 'unknown';
    return isRestricted(ex) ? 'restricted' : 'ok';
  }
  const blocks = ex => !!ex && (isRestricted(ex) || (!gearKnown(ex) && !EXEMPT_IDS.includes(ex.id))) && !allowed();
  const blocksItem = (item, catalog) => !allowed() && classify(item, catalog) !== 'ok';
  // → { kept, removed, unknown } sin modificar los ítems ni la lista (unknown: los de removed que no se pueden identificar)
  function filterItems(items, catalog) {
    const ok = allowed(), kept = [], removed = [], unknown = [];
    list(items).forEach(it => {
      const c = ok ? 'ok' : classify(it, catalog);
      (c === 'ok' ? kept : removed).push(it);
      if (c === 'unknown') unknown.push(it);
    });
    return { kept, removed, unknown };
  }
  // Revisa un plan entero, también en formatos antiguos. opaque: su estructura no se entiende. Sin fecha válida de adulto,
  // un plan solo es válido (ok) si cada ejercicio se identifica y ninguno está restringido.
  function checkPlan(plan, catalog) {
    const out = { ok: true, restricted: 0, unknown: 0, opaque: false };
    if (allowed()) return out;
    if (!plan || typeof plan !== 'object') out.opaque = true;
    else {
      if (plan.sessions !== undefined && !Array.isArray(plan.sessions)) out.opaque = true;
      if (plan.sessions === undefined && (plan.exercises !== undefined || plan.days !== undefined)) out.opaque = true;
      list(plan.sessions).forEach(s => {
        if (!s || typeof s !== 'object' || (s.exercises !== undefined && !Array.isArray(s.exercises))) { out.opaque = true; return; }
        list(s.exercises).forEach(it => { const c = classify(it, catalog); if (c !== 'ok') out[c]++; });
      });
    }
    out.ok = !out.opaque && !out.restricted && !out.unknown;
    return out;
  }
  // Catálogo del que un generador puede elegir: sin las fichas restringidas si la persona no puede hacerlas
  function safeCatalog(catalog) {
    if (!catalog || allowed()) return catalog;
    const exercises = list(catalog.exercises).filter(e => !isRestricted(e));
    const ids = new Set(exercises.map(e => e.id));
    const only = map => (map ? new Map([...map].filter(([, e]) => ids.has(e && e.id))) : map);
    return Object.assign({}, catalog, { exercises, byId: only(catalog.byId), byName: only(catalog.byName) });
  }

  // ── Puntos de control sobre app_3.js (sin modificarlo) ──────────────
  const catalogNow = () => (root.KruxLibrary && root.KruxLibrary.catalog ? root.KruxLibrary.catalog() : null);
  // El editor de planes y los tests van por encima de los avisos (z-index 60000): mientras dura uno de la barrera, se suben
  const TOAST_MS = 7000;
  let lowerTimer = null;
  function toast(title, detail) {
    if (typeof root.showToast !== 'function') return;
    root.showToast(title, 'info', { detail, duration: TOAST_MS });
    const host = root.document && root.document.getElementById && root.document.getElementById('toast-container');
    if (!host) return;
    host.style.zIndex = '100000';
    clearTimeout(lowerTimer);
    lowerTimer = setTimeout(() => { host.style.zIndex = ''; }, TOAST_MS + 500);
  }
  const planMessage = r => (r.opaque ? 'Este plan tiene un formato que KRUX no puede comprobar.' : r.unknown ? noIdMessage() : message());
  // Sustituye obj[name] una sola vez
  function wrap(obj, name, make) {
    if (!obj || typeof obj[name] !== 'function' || obj[name].kruxAgeGate) return false;
    const wrapped = make(obj[name]);
    wrapped.kruxAgeGate = true;
    obj[name] = wrapped;
    return true;
  }
  // Todo entrenamiento (Hoy, calendario, plan, sesión libre, recomendación, repetición) se abre con window.openActiveSession a
  // partir de window.kruxTrainData. Aquí se vuelve a comprobar justo antes de empezar.
  const gateSession = open => function () {
    if (!allowed()) {
      const data = root.kruxTrainData, items = data && data.exercises;
      const running = !!(root.KruxTrainSession && root.KruxTrainSession.isRunning && root.KruxTrainSession.isRunning());
      if (!Array.isArray(items)) {
        if (!running) { toast('No se puede empezar esta sesión', 'No se ha podido comprobar su contenido.'); return undefined; }
      } else {
        const { kept, removed, unknown } = filterItems(items, catalogNow());
        // Con un solo ejercicio sin identificar no se sabe qué contiene la sesión: no empieza ninguna parte
        if (unknown.length) { toast('No se puede empezar esta sesión', noIdMessage()); return undefined; }
        if (removed.length) {
          toast(kept.length ? (removed.length === 1 ? 'Se ha dejado fuera 1 ejercicio' : `Se han dejado fuera ${removed.length} ejercicios`) : 'No se puede empezar esta sesión', message());
          if (!kept.length) return undefined;
          root.kruxTrainData = Object.assign({}, data, { exercises: kept });
        }
      }
    }
    return open.apply(this, arguments);
  };
  // Guardar: no se escribe un plan que la persona no puede usar. Lo ya guardado no se toca.
  const gateWrite = (pick, refusal) => write => function () {
    if (!allowed()) {
      const r = checkPlan(pick.apply(null, arguments), catalogNow());
      if (!r.ok) { toast('No se ha guardado el plan', planMessage(r)); return Promise.resolve(refusal); }
    }
    return write.apply(this, arguments);
  };
  const storedPlan = id => list(root.kruxPlans).find(p => p && p.id === id) || null;
  // Abrir: se puede editar (para quitar lo que no vale), pero se avisa de que así no se guarda ni se entrena
  const gateEditor = open => function (opts) {
    const result = open.apply(this, arguments);
    if (!allowed()) {
      const o = opts || {};
      const plan = o.planId ? storedPlan(o.planId) : o.draft || (o.edit ? root.kruxActivePlan : null);
      const r = plan ? checkPlan(plan, catalogNow()) : null;
      if (r && !r.ok) toast('Este plan tiene ejercicios bloqueados', planMessage(r));
    }
    return result;
  };
  function install() {
    const store = root.KruxTrainStore, plans = store && store.plans;
    return [
      wrap(root, 'openActiveSession', gateSession),
      wrap(root, 'openPlanEditor', gateEditor),
      wrap(store, 'savePlan', gateWrite(plan => plan, false)),
      wrap(plans, 'create', gateWrite(content => content, null)),
      wrap(plans, 'update', gateWrite((id, content) => content, null)),
      wrap(plans, 'duplicate', gateWrite(id => storedPlan(id), null))
    ].some(Boolean);
  }

  if (root && root.document) {
    if (root.firebase && root.firebase.auth) root.firebase.auth().onAuthStateChanged(watch);
    install();
    root.document.addEventListener('DOMContentLoaded', install);
    if (root.addEventListener) root.addEventListener('load', install);
  }

  return Object.freeze({
    MIN_AGE, RESTRICTED_IDS, EXEMPT_IDS, HANG_GEAR, ageFrom, age, allowed, message, noIdMessage, birthMonth, pendingMonth, save, clear,
    notify: toast, isRestricted, classify, blocks, blocksItem, filterItems, checkPlan, safeCatalog, install,
    onChange(fn) { listeners.add(fn); return () => listeners.delete(fn); },
    setSource(fn) { source = typeof fn === 'function' ? fn : null; }   // solo para las pruebas
  });
}));
