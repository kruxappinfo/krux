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
  // Ítems en texto libre (planes antiguos), sin ficha que consultar
  const TEXT = /suspensi[oó]n|suspensiones|dominada|colgad|colgar|campus|regleta|multipresa|hangboard|fingerboard|max[\s-]*hang|toes[\s-]*to[\s-]*bar|block[\s-]*pull|bloqueo isom|remo invertido/i;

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

  // ── Fuente de la fecha ──────────────────────────────────────────────
  // En la app: users/{uid}/training_check/current, en vivo y solo de la cuenta actual. En las pruebas: setSource().
  let stored = { uid: null, birthMonth: null };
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
  const message = () => (age() == null ? MSG_UNKNOWN : MSG_UNDER);

  const doc = uid => root.firebase.firestore().collection('users').doc(uid).collection('training_check').doc('current');
  function watch(user) {
    if (stop) { stop(); stop = null; }
    stored = { uid: user ? user.uid : null, birthMonth: null };
    notify();
    if (!user) return;
    try {
      stop = doc(user.uid).onSnapshot(s => {
        if (stored.uid !== user.uid) return;
        const v = s.exists ? s.data().birthMonth : null;
        stored.birthMonth = ageFrom(v, todayKey()) == null ? null : v;
        notify();
      }, () => { if (stored.uid === user.uid) { stored.birthMonth = null; notify(); } });
    } catch (_) { stored.birthMonth = null; }
  }
  // Guarda o borra la fecha. Devuelve false si no es válida o no hay cuenta.
  async function save(value) {
    const uid = currentUid();
    if (!uid || ageFrom(value, todayKey()) == null) return false;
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
  const norm = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
  function isRestricted(ex) {
    if (!ex || EXEMPT_IDS.includes(ex.id)) return false;
    return RESTRICTED_IDS.includes(ex.id) || list(ex.equipment && ex.equipment.required).some(g => HANG_GEAR.includes(g));
  }
  function isRestrictedItem(item, catalog) {
    if (!item) return false;
    if (item.exerciseId && RESTRICTED_IDS.includes(item.exerciseId)) return true;
    const ex = item.exerciseId && catalog && catalog.byId ? catalog.byId.get(item.exerciseId) : null;
    if (!ex) return TEXT.test(String(item.name || ''));
    if (isRestricted(ex)) return true;
    // Un ítem que se llama como un ejercicio restringido no se cuela apuntando a otra ficha
    const n = norm(item.name);
    return !!n && list(catalog.exercises).some(e => norm(e.name) === n && isRestricted(e));
  }
  const blocks = ex => isRestricted(ex) && !allowed();
  const blocksItem = (item, catalog) => isRestrictedItem(item, catalog) && !allowed();
  // → { kept, removed } sin modificar los ítems ni la lista
  function filterItems(items, catalog) {
    const ok = allowed(), kept = [], removed = [];
    list(items).forEach(it => (!ok && isRestrictedItem(it, catalog) ? removed : kept).push(it));
    return { kept, removed };
  }
  // Catálogo del que un generador puede elegir: sin las fichas restringidas si la persona no puede hacerlas
  function safeCatalog(catalog) {
    if (!catalog || allowed()) return catalog;
    const exercises = list(catalog.exercises).filter(e => !isRestricted(e));
    const ids = new Set(exercises.map(e => e.id));
    const only = map => (map ? new Map([...map].filter(([, e]) => ids.has(e && e.id))) : map);
    return Object.assign({}, catalog, { exercises, byId: only(catalog.byId), byName: only(catalog.byName) });
  }

  // ── Embudo de sesiones ──────────────────────────────────────────────
  // Todo entrenamiento (Hoy, calendario, plan, sesión libre, recomendación, repetición) se abre con window.openActiveSession a
  // partir de window.kruxTrainData. Aquí se vuelve a comprobar justo antes de empezar.
  function install() {
    const open = root.openActiveSession;
    if (typeof open !== 'function' || open.kruxAgeGate) return false;
    const gated = function () {
      const data = root.kruxTrainData;
      if (data && Array.isArray(data.exercises)) {
        const cat = root.KruxLibrary && root.KruxLibrary.catalog ? root.KruxLibrary.catalog() : null;
        const { kept, removed } = filterItems(data.exercises, cat);
        if (removed.length) {
          if (typeof root.showToast === 'function') {
            root.showToast(kept.length ? `${removed.length === 1 ? 'Se ha dejado fuera 1 ejercicio' : `Se han dejado fuera ${removed.length} ejercicios`}` : 'No se puede empezar esta sesión', 'info', { detail: message(), duration: 7000 });
          }
          if (!kept.length) return undefined;
          root.kruxTrainData = Object.assign({}, data, { exercises: kept });
        }
      }
      return open.apply(this, arguments);
    };
    gated.kruxAgeGate = true;
    root.openActiveSession = gated;
    return true;
  }

  if (root && root.document) {
    if (root.firebase && root.firebase.auth) root.firebase.auth().onAuthStateChanged(watch);
    install();
    root.document.addEventListener('DOMContentLoaded', install);
    if (root.addEventListener) root.addEventListener('load', install);
  }

  return Object.freeze({
    MIN_AGE, RESTRICTED_IDS, EXEMPT_IDS, HANG_GEAR, ageFrom, age, allowed, message, birthMonth, save, clear,
    isRestricted, isRestrictedItem, blocks, blocksItem, filterItems, safeCatalog, install,
    onChange(fn) { listeners.add(fn); return () => listeners.delete(fn); },
    setSource(fn) { source = typeof fn === 'function' ? fn : null; }   // solo para las pruebas
  });
}));
