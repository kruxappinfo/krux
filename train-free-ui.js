// ================== ENTRENA — SESIÓN LIBRE ==================
// Sesión hecha por la persona, sin plan: elige ejercicios de la biblioteca (modo «elegir»), ajusta series, repeticiones o tiempo,
// descanso y carga, los ordena y empieza. Se ejecuta con el mismo módulo de sesión guiada (app_3.js · openActiveSession) y se guarda
// igual que cualquier sesión (users/{uid}/training_sessions, sin planId; las reglas ya lo admiten). No cambia ningún plan.
// El borrador vive solo en este dispositivo (localStorage) para poder repetirlo; no es un dato que deba sincronizarse.
//
// Solo se activa con KRUX_COACH, igual que Hoy · Plan · Progreso (train-hub-ui.js).
(function () {
  'use strict';
  if (!window.KRUX_COACH) return;

  const $ = id => document.getElementById(id);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const svg = (body, size) => `<svg width="${size || 20}" height="${size || 20}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;
  const IC = {
    back: svg('<polyline points="15 18 9 12 15 6"/>'), plus: svg('<path d="M12 5v14M5 12h14"/>'), minus: svg('<path d="M5 12h14"/>'),
    up: svg('<polyline points="18 15 12 9 6 15"/>', 18), down: svg('<polyline points="6 9 12 15 18 9"/>', 18), trash: svg('<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>', 18),
    play: '<svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8 5.5v13a.8.8 0 0 0 1.2.7l10.4-6.5a.8.8 0 0 0 0-1.4L9.2 4.8A.8.8 0 0 0 8 5.5z"/></svg>',
    empty: svg('<path d="M6.5 6.5h11M6.5 17.5h11M4 9v6M20 9v6M2 11v2M22 11v2"/>', 32)
  };
  const MAX_ITEMS = 30;               // firestore.rules: training_sessions.exercises.size() <= 30
  const NAME_MAX = 80;                // firestore.rules: sessionName ≤ 80
  const DEFAULT_NAME = 'Sesión libre';
  // Pasos y límites de cada campo editable
  const FIELDS = {
    sets: { label: 'Series', step: 1, min: 1, max: 10, unit: '' },
    reps: { label: 'Reps', step: 1, min: 0, max: 50, unit: '' },
    workSec: { label: 'Tiempo', step: 5, min: 0, max: 3600, unit: 's' },
    restSec: { label: 'Descanso', step: 15, min: 0, max: 600, unit: 's' },
    weight: { label: 'Carga', step: 2.5, min: 0, max: 200, unit: 'kg' }
  };

  let draft = null;

  const storeKey = () => { let u = ''; try { u = (window.KruxTrainStore && KruxTrainStore.currentUid && KruxTrainStore.currentUid()) || ''; } catch (_) { /* sin cuenta */ } return 'krux.free.v1.' + (u || 'anon'); };
  function load() {
    try { const d = JSON.parse(localStorage.getItem(storeKey()) || 'null'); if (d && Array.isArray(d.items)) return { name: String(d.name || DEFAULT_NAME).slice(0, NAME_MAX), items: d.items.slice(0, MAX_ITEMS) }; } catch (_) { /* vacío */ }
    return { name: DEFAULT_NAME, items: [] };
  }
  function save() { try { localStorage.setItem(storeKey(), JSON.stringify(draft)); } catch (_) { /* sin almacenamiento: sigue en memoria */ } }
  const toast = (m, t) => { if (typeof showToast === 'function') showToast(m, t || 'info'); };
  const minutes = () => (typeof trEstimateMinutes === 'function' ? trEstimateMinutes(draft.items) : 0);
  // Tiempos de 1 min o más se leen en minutos (1800 s → 30 min); el paso crece con el valor para no pulsar cien veces
  const isTime = k => k === 'workSec' || k === 'restSec';
  const fmt = (k, v) => (k === 'weight' ? String(v).replace('.', ',') : isTime(k) && v >= 60 ? (v % 60 ? `${Math.floor(v / 60)}:${String(v % 60).padStart(2, '0')}` : String(v / 60)) : String(v));
  const unitOf = (k, v) => (isTime(k) ? (v >= 60 ? (v % 60 ? '' : 'min') : 's') : FIELDS[k].unit);
  const stepOf = (k, v, up) => { if (!isTime(k)) return FIELDS[k].step; const x = up ? v : v - 1; return x >= 600 ? 60 : x >= 60 ? 15 : FIELDS[k].step; };

  function modal() {
    let m = $('free-session-modal');
    if (!m) {
      m = document.createElement('div');
      m.id = 'free-session-modal'; m.className = 'fs-modal hidden';
      m.setAttribute('role', 'dialog'); m.setAttribute('aria-modal', 'true'); m.setAttribute('aria-labelledby', 'fs-title');
      document.body.appendChild(m);
      m.addEventListener('click', onClick);
      m.addEventListener('input', e => { if (e.target.id === 'fs-name') { draft.name = e.target.value.slice(0, NAME_MAX); save(); } });
      document.addEventListener('keydown', e => { if (e.key === 'Escape' && !m.classList.contains('hidden') && !document.querySelector('.xl-modal.pe-open, #ex-guide-sheet:not(.hidden)')) close(); });
    }
    return m;
  }

  function open() {
    draft = load();
    const m = modal();
    render();
    m.classList.remove('hidden');
    requestAnimationFrame(() => m.classList.add('is-open'));
    document.body.classList.add('fs-open');
    setTimeout(() => { const h = $('fs-title'); if (h) h.focus({ preventScroll: true }); }, 300);
  }
  function close() {
    const m = modal();
    m.classList.remove('is-open');
    document.body.classList.remove('fs-open');
    setTimeout(() => m.classList.add('hidden'), 260);
  }

  // Valor principal: repeticiones o tiempo según la ficha (lo que traiga el ejercicio); si no trae nada, repeticiones
  const mainKey = it => (it.workSec > 0 && !(it.reps > 0) ? 'workSec' : 'reps');
  function stepper(i, key, it) {
    const f = FIELDS[key], v = Number(it[key]) || 0;
    return `<div class="fs-step"><span class="fs-step-l">${f.label}</span><div class="fs-step-c">
      <button type="button" class="fs-step-b" data-fs="dec" data-i="${i}" data-k="${key}" aria-label="${esc(`Menos ${f.label.toLowerCase()} en ${it.name}`)}"${v <= f.min ? ' disabled' : ''}>${IC.minus}</button>
      <output class="fs-step-v" aria-live="polite">${fmt(key, v)}${unitOf(key, v) && v ? `<small>${unitOf(key, v)}</small>` : ''}</output>
      <button type="button" class="fs-step-b" data-fs="inc" data-i="${i}" data-k="${key}" aria-label="${esc(`Más ${f.label.toLowerCase()} en ${it.name}`)}"${v >= f.max ? ' disabled' : ''}>${IC.plus}</button></div></div>`;
  }

  // Barrera de edad (INC-01): no se borra nada del borrador; lo que no puede hacerse se marca y no entra en la sesión
  const catalogNow = () => (window.KruxLibrary && window.KruxLibrary.catalog ? window.KruxLibrary.catalog() : null);
  const ageBlocked = it => { const AG = window.KruxAgeGate; return !AG || AG.blocksItem(it, catalogNow()); };
  const noId = it => { const AG = window.KruxAgeGate; return !!AG && !AG.allowed() && AG.classify(it, catalogNow()) === 'unknown'; };
  const blockedText = it => { const AG = window.KruxAgeGate; return !AG ? '' : noId(it) ? AG.noIdMessage() : AG.message(); };

  function render() {
    const m = modal(), L = window.KruxLibrary, G = window.KruxGuide, n = draft.items.length;
    const rows = draft.items.map((it, i) => `<li class="fs-item">
        <div class="fs-item-h">${L && L.exArt ? L.exArt(it, { size: 22, cls: 'fs-art' }) : ''}
          <div class="fs-item-tx"><small>${i + 1} de ${n}</small><b>${esc(it.name)}</b></div>
          ${G && G.button ? G.button(G.idFor(it), 'xg-btn--icon fs-guide') : ''}</div>
        ${ageBlocked(it) ? `<p class="fs-hint fs-blocked" role="note">${noId(it) ? 'La sesión no puede empezar.' : 'No entrará en la sesión.'} ${esc(blockedText(it))}</p>` : ''}
        <div class="fs-steps">${stepper(i, 'sets', it)}${stepper(i, mainKey(it), it)}${stepper(i, 'restSec', it)}${stepper(i, 'weight', it)}</div>
        <div class="fs-item-tools"><button type="button" class="fs-ib" data-fs="up" data-i="${i}" aria-label="${esc(`Subir ${it.name}`)}"${i === 0 ? ' disabled' : ''}>${IC.up}</button>
          <button type="button" class="fs-ib" data-fs="down" data-i="${i}" aria-label="${esc(`Bajar ${it.name}`)}"${i === n - 1 ? ' disabled' : ''}>${IC.down}</button>
          <button type="button" class="fs-ib is-del" data-fs="del" data-i="${i}" aria-label="${esc(`Quitar ${it.name}`)}">${IC.trash}<span>Quitar</span></button></div></li>`).join('');
    m.innerHTML = `<div class="fs-screen">
      <header class="fs-top"><button type="button" class="fs-ib fs-back" data-fs="close" aria-label="Cerrar sesión libre">${IC.back}</button>
        <div class="fs-top-tx"><h2 id="fs-title" tabindex="-1">Sesión libre</h2><p>${n ? `${n} ${n === 1 ? 'ejercicio' : 'ejercicios'} · ~${minutes()} min` : 'Elige tus ejercicios'}</p></div>
        ${n ? '<button type="button" class="fs-clear" data-fs="clear">Vaciar</button>' : ''}</header>
      <div class="fs-body">
        <label class="fs-name"><span>Nombre</span><input id="fs-name" type="text" maxlength="${NAME_MAX}" value="${esc(draft.name)}" autocomplete="off" enterkeyhint="done"></label>
        ${n ? `<ol class="fs-list">${rows}</ol>` : `<div class="fs-empty"><span>${IC.empty}</span><b>Aún no hay ejercicios</b><p>Añádelos desde la biblioteca: puedes buscar y filtrar por tipo.</p></div>`}
        <button type="button" class="fs-add" data-fs="add"${n >= MAX_ITEMS ? ' disabled' : ''}>${IC.plus}<span>${n ? 'Añadir más ejercicios' : 'Añadir ejercicios'}</span></button>
        <p class="fs-hint">Se guarda en este móvil para que puedas repetirla. No cambia tu plan.</p>
      </div>
      <footer class="fs-foot"><button type="button" class="fs-start" data-fs="start"${n ? '' : ' disabled'}>${IC.play}<span>Empezar sesión</span></button></footer></div>`;
    if (L && L.hydrateArt) L.hydrateArt(m);
  }

  function addItems() {
    const L = window.KruxLibrary;
    if (!L || !L.open) { toast('La biblioteca no está disponible ahora mismo'); return; }
    L.open({
      mode: 'pick', title: 'Para tu sesión libre',
      onPick: item => {
        if (draft.items.length >= MAX_ITEMS) { toast(`Máximo ${MAX_ITEMS} ejercicios por sesión`); return false; }
        draft.items.push(Object.assign({}, item, { sets: item.sets || 3, restSec: item.restSec || 90 }));
        save(); render();
        return true;
      }
    });
  }

  function start() {
    if (!draft.items.length) return;
    if (window.KruxTrainSession && window.KruxTrainSession.isRunning()) { toast('Ya tienes un entrenamiento abierto'); return; }
    if (typeof window.openActiveSession !== 'function') { toast('No se ha podido empezar la sesión'); return; }
    if (draft.items.some(noId)) { toast(window.KruxAgeGate.noIdMessage()); return; }
    const exercises = draft.items.filter(it => !ageBlocked(it));
    if (!exercises.length) { toast(window.KruxAgeGate ? window.KruxAgeGate.message() : 'No se puede comprobar la sesión'); return; }
    const prev = window.kruxTrainData;
    // Sin planId: no toca el plan, no entra en el ajuste semana a semana y se registra como sesión libre
    window.kruxTrainData = { name: (draft.name || '').trim() || DEFAULT_NAME, exercises: JSON.parse(JSON.stringify(exercises)), demo: false };
    close();
    window.openActiveSession();
    // La sesión ya tiene su copia: Entrena vuelve a mostrar el día que estaba elegido
    if (typeof window.kruxRenderTrainExercises === 'function') window.kruxRenderTrainExercises(); else window.kruxTrainData = prev;
  }

  function onClick(e) {
    const b = e.target.closest('[data-fs]'); if (!b || b.disabled) return;
    const act = b.dataset.fs, i = Number(b.dataset.i);
    if (act === 'close') close();
    else if (act === 'add') addItems();
    else if (act === 'start') start();
    else if (act === 'clear') { if (window.kruxConfirm) window.kruxConfirm('Vaciar la sesión', 'Se quitarán todos los ejercicios.', () => { draft.items = []; save(); render(); }, 'Vaciar', true); }
    else if (act === 'del') { draft.items.splice(i, 1); save(); render(); }
    else if (act === 'up' || act === 'down') {
      const j = act === 'up' ? i - 1 : i + 1; if (j < 0 || j >= draft.items.length) return;
      [draft.items[i], draft.items[j]] = [draft.items[j], draft.items[i]]; save(); render();
      const tools = $('free-session-modal').querySelectorAll('.fs-item')[j]; const f = tools && tools.querySelector(`[data-fs="${act}"]:not([disabled])`) || (tools && tools.querySelector('[data-fs="del"]')); if (f) f.focus();
    } else if (act === 'inc' || act === 'dec') {
      const k = b.dataset.k, f = FIELDS[k], it = draft.items[i]; if (!f || !it) return;
      const cur = Number(it[k]) || 0, st = stepOf(k, cur, act === 'inc');
      const v = Math.round((cur + (act === 'inc' ? st : -st)) * 10) / 10;
      it[k] = Math.max(f.min, Math.min(f.max, v)); save(); render();
      const again = $('free-session-modal').querySelector(`[data-fs="${act}"][data-i="${i}"][data-k="${k}"]`); if (again && !again.disabled) again.focus();
    }
  }

  if (window.KruxAgeGate) window.KruxAgeGate.onChange(() => { const m = $('free-session-modal'); if (draft && m && m.classList.contains('is-open')) render(); });

  window.KruxFree = { open, close };
}());
