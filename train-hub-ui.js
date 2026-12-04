// ================== ENTRENA — HOY · PLAN · PROGRESO ==================
// Presentación de Entrena en tres apartados con los datos que ya existen (plan activo, historial de sesiones, tests y catálogo).
// No guarda nada ni cambia el flujo de sesiones (app_3.js) ni la lógica de planes (train-plans.js): solo lee y llama a lo de siempre.
//   · Hoy: el entrenamiento que toca, empezar, sesión libre (train-free-ui.js), la semana y un resumen del progreso.
//   · Plan: plan activo, ciclo 4+1, semana con el estado de cada sesión y edición.
//   · Progreso: resumen de 4 semanas, evolución de cargas, regularidad, tests e historial. Solo datos reales.
// La biblioteca de ejercicios es contextual (sesión libre, editor de plan, menú): ya no es un apartado propio.
//
// Solo se activa con KRUX_COACH (desactivado por defecto; ver train-coach-ui.js). Sin él, Entrena queda como estaba.
(function () {
  'use strict';
  if (!window.KRUX_COACH) return;

  const $ = id => document.getElementById(id);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const svg = (body, size, fill) => `<svg width="${size || 22}" height="${size || 22}" viewBox="0 0 24 24" fill="${fill || 'none'}" stroke="${fill ? 'none' : 'currentColor'}" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;
  const IC = {
    home: svg('<path d="M4 11.5 12 5l8 6.5V20a1 1 0 0 1-1 1h-4.5v-6h-5v6H5a1 1 0 0 1-1-1z"/>', 18),
    cal: svg('<rect x="3.5" y="5" width="17" height="15.5" rx="2.5"/><path d="M3.5 10h17M8 3v4M16 3v4M8 14h3"/>', 18),
    bars: svg('<path d="M5 20v-5M10 20v-9M15 20V7M20 20V4"/>', 18),
    clock: svg('<circle cx="12" cy="12.5" r="8"/><path d="M12 8.5v4l2.5 1.5"/>', 18),
    list: svg('<path d="M9 6h11M9 12h11M9 18h11"/><circle cx="4.5" cy="6" r="1"/><circle cx="4.5" cy="12" r="1"/><circle cx="4.5" cy="18" r="1"/>', 18),
    play: svg('<path d="M8 5.5v13a.8.8 0 0 0 1.2.7l10.4-6.5a.8.8 0 0 0 0-1.4L9.2 4.8A.8.8 0 0 0 8 5.5z"/>', 18, 'currentColor'),
    plus: svg('<path d="M12 5v14M5 12h14"/>', 18),
    check: svg('<polyline points="20 6 9 17 4 12"/>', 18),
    chev: svg('<polyline points="9 18 15 12 9 6"/>', 18),
    left: svg('<polyline points="15 18 9 12 15 6"/>', 18),
    pencil: svg('<path d="M4 20h4L19 9a2.1 2.1 0 0 0-4-4L4 16z"/><path d="m13.5 6.5 4 4"/>', 18),
    trend: svg('<polyline points="3 17 9 11 13 15 21 7"/><polyline points="15 7 21 7 21 13"/>', 22),
    flask: svg('<path d="M9 3h6M10 3v6L4.5 18.5A1.7 1.7 0 0 0 6 21h12a1.7 1.7 0 0 0 1.5-2.5L14 9V3"/><path d="M7.5 15h9"/>', 22),
    moon: svg('<path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/>', 26),
    brain: svg('<path d="M9.5 3.5a3 3 0 0 0-3 3 3 3 0 0 0-2.5 4.4A3.2 3.2 0 0 0 5.5 17a3 3 0 0 0 4 3.2V3.9a3 3 0 0 0 0-.4z"/><path d="M14.5 3.5a3 3 0 0 1 3 3 3 3 0 0 1 2.5 4.4 3.2 3.2 0 0 1-1.5 6.1 3 3 0 0 1-4 3.2V3.9"/>', 22),
    alert: svg('<circle cx="12" cy="12" r="9"/><path d="M12 7.5v5M12 16.2v.3"/>', 14),
    flag: svg('<path d="M5 21V4"/><path d="M5 4h11l-1.5 4L16 12H5"/>', 26)
  };
  const TABS = [['hoy', 'Hoy', IC.home], ['plan', 'Plan', IC.cal], ['progreso', 'Progreso', IC.bars]];
  const DAYS = [['L', 'Lunes'], ['M', 'Martes'], ['X', 'Miércoles'], ['J', 'Jueves'], ['V', 'Viernes'], ['S', 'Sábado'], ['D', 'Domingo']];
  const GOAL_NAME = { fuerza: 'Fuerza', resistencia: 'Resistencia', potencia: 'Potencia', tecnica: 'Técnica', general: 'Condición general' };
  const KIND_TAG = { fuerte: 'Día fuerte', gimnasio: 'Gimnasio', movilidad: 'Movilidad', flexibilidad: 'Flexibilidad' };
  const MONTHS = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
  const TEST_NAME = { 'hang-time': 'Tiempo colgado', 'max-load': 'Lastre máximo', pullups: 'Dominadas', 'leg-split': 'Apertura de piernas', 'foot-raise': 'Pie alto' };
  const RANGE = 28;                 // días del resumen de Progreso (4 semanas)
  const LOAD_FALLBACK_MS = 5000;    // si no llega ningún aviso de carga, se deja de mostrar «cargando»

  let tab = 'hoy', planWeek = 0, loadExName = '', ready = false, tests = null, testsAsked = false;
  const mountedAt = Date.now();

  const view = () => $('train-view');
  const catalog = () => { const l = window.KruxLibrary; return l && l.catalog ? l.catalog() : null; };
  const guideId = it => (window.KruxGuide ? window.KruxGuide.idFor(it) : null);
  const exOf = it => { const c = catalog(), g = guideId(it); return c && g ? c.byId.get(g) : null; };
  const plan = () => window.kruxActivePlan || null;
  const log = () => (window.kruxTrainLog || []).filter(e => e && !e.demo && e.dateKey);
  const coach = () => (window.KruxCoach ? window.KruxCoach.state() : null);
  const minutesOf = exs => (typeof trEstimateMinutes === 'function' ? trEstimateMinutes(exs || []) : 0);
  const plural = (n, a, b) => `${n} ${n === 1 ? a : b}`;
  const dayMs = 864e5;
  const midnight = d => { const x = new Date(d); x.setHours(0, 0, 0, 0); return x; };
  const keyOf = d => (typeof trDateKey === 'function' ? trDateKey(d) : `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`);
  const parseKey = k => new Date(k + 'T00:00');
  const mondayOf = d => { const x = midnight(d); x.setDate(x.getDate() - ((x.getDay() + 6) % 7)); return x; };
  const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
  const todayKey = () => keyOf(new Date());
  const shortDate = k => { const d = parseKey(k); return `${d.getDate()} ${MONTHS[d.getMonth()]}`; };
  const signedIn = () => !!(window.KruxTrainStore && KruxTrainStore.isSignedIn && KruxTrainStore.isSignedIn());
  const loading = () => signedIn() && !ready && window.kruxPlans === undefined && !log().length && Date.now() - mountedAt < LOAD_FALLBACK_MS;
  const offline = () => typeof navigator !== 'undefined' && navigator.onLine === false;

  // ── Datos derivados (sin inventar nada) ─────────────────────────────
  function programWeek(p) {
    if (!p || !p.startDate || !p.weeks) return null;
    const n = Math.floor((midnight(new Date()) - parseKey(p.startDate)) / (7 * dayMs)) + 1;
    return { n, total: p.weeks, state: n < 1 ? 'before' : n > p.weeks ? 'done' : 'on' };
  }
  const cycleOf = p => { const PLm = window.KruxPlans; try { return p && PLm && PLm.cycleInfo ? PLm.cycleInfo(p, todayKey()) : null; } catch (_) { return null; } };
  const sessionOn = (p, d) => { const k = DAYS[(d.getDay() + 6) % 7][0]; return p ? (p.sessions || []).find(s => s.day === k) || null : null; };
  // Registro de una sesión del plan en una fecha (mismo criterio que app_3.js: por id de sesión y, en registros antiguos, por nombre)
  function entryFor(dateKey, sess) {
    const L = log();
    for (let i = L.length - 1; i >= 0; i--) {
      const e = L[i];
      if (e.dateKey !== dateKey) continue;
      if (sess.id && e.planSessionId) { if (e.planSessionId === sess.id) return e; continue; }
      if (e.sessionName === sess.name) return e;
    }
    return null;
  }
  const doneSets = e => (e.exercises || []).reduce((n, x) => n + (x.sets || []).length, 0);
  const plannedSets = e => (e.exercises || []).reduce((n, x) => n + ((x.target && x.target.sets) || 0), 0);
  // Estado de una sesión registrada: completa, incompleta (se cortó antes) o con molestias
  function entryState(e) {
    const p = plannedSets(e), d = doneSets(e);
    return { partial: p > 0 && d < p, pain: (e.pain || []).length > 0 };
  }
  // Estado de un día del plan: hecha · incompleta · hoy · pendiente · omitida · descanso
  function dayState(p, d) {
    const sess = sessionOn(p, d), k = keyOf(d), today = todayKey();
    const free = log().filter(e => e.dateKey === k && !e.planSessionId && !e.planId);
    if (!sess) return { kind: free.length ? 'free' : 'rest', sess: null, entry: free[0] || null };
    const e = entryFor(k, sess);
    if (e) return { kind: entryState(e).partial ? 'partial' : 'done', sess, entry: e };
    if (k === today) return { kind: 'today', sess };
    return { kind: k < today ? 'missed' : 'pending', sess };
  }
  // Ejercicio que da imagen a la sesión: el principal (ni movilidad ni calentamiento) y, si no tiene foto, cualquiera de la sesión que la tenga
  const mainEx = sess => {
    const exs = (sess && sess.exercises) || [], L = window.KruxLibrary;
    const hasPhoto = it => { const g = guideId(it); return !!(g && L && L.thumbFor && L.thumbFor(g)); };
    const main = it => { const x = exOf(it); return x && x.primaryCategoryId !== 'movilidad' && it.block !== 'calentamiento'; };
    return exs.find(it => main(it) && hasPhoto(it)) || exs.find(hasPhoto) || exs.find(main) || exs[0] || null;
  };
  const art = (it, cls, size) => (window.KruxLibrary && window.KruxLibrary.exArt && it ? window.KruxLibrary.exArt(it, { size: size || 28, cls }) : `<span class="kx-art cx-art--general ${cls}" aria-hidden="true"></span>`);
  const hydrate = el => { if (el && window.KruxLibrary && window.KruxLibrary.hydrateArt) window.KruxLibrary.hydrateArt(el); };
  function firstName() {
    try { const u = firebase.auth().currentUser; const n = u && u.displayName ? u.displayName.trim().split(/\s+/)[0] : ''; return n; } catch (_) { return ''; }
  }

  // ── Montaje ─────────────────────────────────────────────────────────
  function mount() {
    const v = view(), wrap = v && v.querySelector('.train-wrap'), content = v && v.querySelector('.train-content');
    if (!wrap || !content) return false;
    if ($('cxh-tabs')) return true;
    const nav = document.createElement('nav');
    nav.id = 'cxh-tabs'; nav.className = 'cxh-tabs'; nav.setAttribute('aria-label', 'Secciones de Entrena');
    nav.innerHTML = TABS.map(t => `<button type="button" class="cxh-tab${t[0] === tab ? ' is-on' : ''}" data-cxh-tab="${t[0]}" aria-pressed="${t[0] === tab}">${t[2]}<span>${t[1]}</span></button>`).join('');
    wrap.insertBefore(nav, content);
    const before = $('train-lib-link') || null;
    ['hoy', 'plan', 'progreso'].forEach(t => { const el = document.createElement('section'); el.id = 'cxh-p-' + t; el.className = 'cxh-panel cxh-panel--' + t; el.setAttribute('aria-live', 'polite'); content.insertBefore(el, before); });
    v.classList.add('cxh-on'); v.dataset.cxh = tab;
    nav.addEventListener('click', e => { const b = e.target.closest('[data-cxh-tab]'); if (b) setTab(b.dataset.cxhTab); });
    content.addEventListener('click', onClick);
    content.addEventListener('change', e => { if (e.target.id === 'cxh-load-pick') { loadExName = e.target.value; renderProgreso(); } });
    return true;
  }

  function setTab(t) {
    tab = TABS.some(x => x[0] === t) ? t : 'hoy';
    const v = view(); if (v) v.dataset.cxh = tab;
    document.querySelectorAll('#cxh-tabs .cxh-tab').forEach(b => { const on = b.dataset.cxhTab === tab; b.classList.toggle('is-on', on); b.setAttribute('aria-pressed', on); });
    refresh();
    const c = v && v.querySelector('.train-content'); if (c) c.scrollTop = 0;
  }

  function startToday() {
    const p = plan(), sess = sessionOn(p, new Date());
    if (!p || !sess) return;
    if (window.KruxTrainSession && window.KruxTrainSession.isRunning()) return;
    // Igual que «Empezar entrenamiento» del calendario y que train-coach-ui.js: el módulo de sesión hace la copia y el registro
    window.kruxTrainData = { name: sess.name, exercises: sess.exercises, demo: false, planId: p.id || null, planName: p.name || '', planRevision: p.revision || null, planSessionId: sess.id || null };
    if (typeof window.openActiveSession === 'function') window.openActiveSession();
  }

  function onClick(e) {
    const sess = e.target.closest('[data-plan-sess]');
    if (sess) { if (window.KruxCoach) window.KruxCoach.openPlanSession(sess.dataset.planSess); return; }
    const a = e.target.closest('[data-cxh-act]');
    if (!a) return;
    const act = a.dataset.cxhAct;
    if (act === 'start') startToday();
    else if (act === 'free') { if (window.KruxFree) window.KruxFree.open(); }
    else if (act === 'create') { const b = $('train-hero-cta'); if (b) b.click(); else if (typeof window.openPlanEditor === 'function') window.openPlanEditor(); }
    else if (act === 'plans') { if (window.KruxPlansUI) window.KruxPlansUI.open(); }
    else if (act === 'edit') { if (typeof window.openPlanEditor === 'function') window.openPlanEditor({ edit: true }); }
    else if (act === 'tests') { if (window.KruxCoach) window.KruxCoach.openTests(); }
    else if (act === 'mental') { if (window.KruxMentalUI) window.KruxMentalUI.open(); }
    else if (act === 'mental-on') { if (window.KruxCoach) window.KruxCoach.openMental(); }
    else if (act === 'week-prev') { planWeek--; renderPlan(); }
    else if (act === 'week-next') { planWeek++; renderPlan(); }
    else if (act === 'week-now') { planWeek = 0; renderPlan(); }
    else if (act === 'go-plan') setTab('plan');
    else if (act === 'go-progreso') setTab('progreso');
    else if (act === 'go-hoy') setTab('hoy');
    else if (act === 'retry') { if (window.refreshTrainView) window.refreshTrainView(); }
  }

  // ── HOY ─────────────────────────────────────────────────────────────
  function weekStrip(p) {
    const monday = mondayOf(new Date()), today = todayKey();
    let planned = 0, done = 0;
    const cells = DAYS.map(([k, name], i) => {
      const d = addDays(monday, i), st = dayState(p, d), isToday = keyOf(d) === today;
      if (st.sess) { planned++; if (st.kind === 'done' || st.kind === 'partial') done++; }
      const mark = st.kind === 'done' || st.kind === 'partial' || st.kind === 'free' ? IC.check : st.kind === 'missed' ? '' : st.sess ? '<i></i>' : '';
      const label = { done: 'hecha', partial: 'incompleta', free: 'sesión libre', today: 'toca hoy', pending: 'pendiente', missed: 'omitida', rest: 'descanso' }[st.kind];
      return `<li class="cxh-wk is-${st.kind}${isToday ? ' is-today' : ''}"><span class="cxh-wk-d">${k}</span><span class="cxh-wk-m" title="${esc(`${name}: ${label}`)}">${mark}</span><span class="sr-only">${esc(`${name}: ${label}`)}</span></li>`;
    }).join('');
    return { html: `<ol class="cxh-wkrow" aria-label="Esta semana">${cells}</ol>`, planned, done };
  }

  function progressLine() {
    const L = log(); if (!L.length) return '';
    const from = keyOf(addDays(new Date(), -RANGE + 1)), recent = L.filter(e => e.dateKey >= from);
    const loads = loadSeries(), best = Object.keys(loads).map(n => ({ n, v: loads[n].map(x => x.w) })).filter(x => x.v.length >= 2 && x.v[x.v.length - 1] !== x.v[0])
      .sort((a, b) => Math.abs(b.v[b.v.length - 1] - b.v[0]) - Math.abs(a.v[a.v.length - 1] - a.v[0]))[0];
    if (best) { const d = best.v[best.v.length - 1] - best.v[0]; return `${d > 0 ? '+' : ''}${fmtKg(d)} kg en ${best.n}`; }
    return `${plural(recent.length, 'sesión', 'sesiones')} en las últimas 4 semanas`;
  }

  function renderHoy() {
    const el = $('cxh-p-hoy'); if (!el) return;
    const name = firstName(), p = plan();
    const hello = `<header class="cxh-hello"><h2>${name ? `Hola, ${esc(name)}` : 'Hola'}</h2><p>${p ? 'Tu entrenamiento de hoy' : 'Organiza tu entrenamiento'}</p></header>`;
    let card;
    if (loading()) {
      card = `<div class="cxh-today is-loading" aria-busy="true"><span class="cxh-today-art cxh-skel"></span><div class="cxh-today-body"><span class="cxh-skel cxh-skel--t"></span><span class="cxh-skel cxh-skel--s"></span><span class="cxh-skel cxh-skel--b"></span></div><span class="sr-only">Cargando tu plan…</span></div>`;
    } else if (!p) {
      const pick = (window.kruxPlans || []).some(x => x.status === 'ready');
      card = `<div class="cxh-today is-empty"><div class="cxh-today-body">
          <span class="cxh-empty-ic">${IC.flag}</span>
          <h3 class="cxh-today-title">${pick ? 'Elige un plan' : 'Crea tu primer plan'}</h3>
          <p class="cxh-today-meta">${pick ? 'Tienes planes guardados sin activar.' : 'KRUX te propone la semana según tus tests y tu tiempo.'}</p>
          <button type="button" class="cxh-cta" data-cxh-act="${pick ? 'plans' : 'create'}">${pick ? 'Mis planes' : 'Crear plan'}</button>
          <button type="button" class="cxh-cta2" data-cxh-act="free">${IC.plus}<span>Crear sesión libre</span></button></div></div>`;
    } else {
      const now = new Date(), st = dayState(p, now), pw = programWeek(p), ci = cycleOf(p);
      if (pw && pw.state === 'done') {
        card = `<div class="cxh-today is-empty"><div class="cxh-today-body"><span class="cxh-empty-ic">${IC.flag}</span><h3 class="cxh-today-title">Programa completado</h3>
          <p class="cxh-today-meta">Repite tus tests y crea el siguiente plan.</p><button type="button" class="cxh-cta" data-cxh-act="tests">Hacer los tests</button>
          <button type="button" class="cxh-cta2" data-cxh-act="free">${IC.plus}<span>Crear sesión libre</span></button></div></div>`;
      } else if (st.sess) {
        const exs = st.sess.exercises || [], done = st.kind === 'done' || st.kind === 'partial';
        const badge = done ? (st.kind === 'partial' ? 'Incompleta' : 'Hecha') : ci && ci.deload ? 'Hoy · descarga' : 'Hoy';
        const meta = done
          ? `${IC.clock}<span>${Math.max(1, Math.round((st.entry.durationSec || 0) / 60))} min</span><span aria-hidden="true">·</span><span>${plural(doneSets(st.entry), 'serie', 'series')}</span>`
          : `${IC.clock}<span>${minutesOf(exs)} min</span><span aria-hidden="true">·</span>${IC.list}<span>${plural(exs.length, 'ejercicio', 'ejercicios')}</span>`;
        card = `<article class="cxh-today${done ? ' is-done' : ''}">
          <div class="cxh-today-media">${art(mainEx(st.sess), 'cxh-today-art', 40)}<span class="cxh-today-badge">${done ? IC.check : ''}${esc(badge)}</span></div>
          <div class="cxh-today-body">
            <h3 class="cxh-today-title">${esc(st.sess.name)}</h3>
            <p class="cxh-today-meta">${meta}</p>
            ${done ? `<button type="button" class="cxh-cta cxh-cta--soft" data-cxh-act="go-progreso">Ver tu progreso</button>`
              : `<button type="button" class="cxh-cta" data-cxh-act="start">${IC.play}<span>Empezar entrenamiento</span></button>`}
            <button type="button" class="cxh-cta2" data-cxh-act="free">${IC.plus}<span>Crear sesión libre</span></button>
            <button type="button" class="cxh-link" data-plan-sess="${esc(st.sess.id || st.sess.name)}">Ver ejercicios</button>
          </div></article>`;
      } else {
        const next = (() => { for (let i = 1; i <= 7; i++) { const d = addDays(now, i), s = sessionOn(p, d); if (s) return { d, s }; } return null; })();
        card = `<article class="cxh-today is-rest"><div class="cxh-today-body">
          <span class="cxh-empty-ic">${IC.moon}</span>
          <h3 class="cxh-today-title">Hoy toca descansar</h3>
          <p class="cxh-today-meta">${next ? `Próxima: ${esc(DAYS[(next.d.getDay() + 6) % 7][1].toLowerCase())} · ${esc(next.s.name)}` : 'Descansar también es entrenar.'}</p>
          <button type="button" class="cxh-cta2" data-cxh-act="free">${IC.plus}<span>Crear sesión libre</span></button></div></article>`;
      }
    }
    let week = '';
    if (p && !loading()) {
      const w = weekStrip(p);
      week = `<section class="cxh-sec"><div class="cxh-sec-h"><h3 class="cxh-h">Esta semana</h3><span class="cxh-sec-aside">${w.done} de ${plural(w.planned, 'sesión', 'sesiones')}</span></div><div class="cxh-box">${w.html}</div></section>`;
    }
    const pl = progressLine();
    const prog = pl ? `<button type="button" class="cxh-row" data-cxh-act="go-progreso"><span class="cxh-row-ic">${IC.trend}</span><span class="cxh-row-tx"><b>Tu progreso</b><small>${esc(pl)}</small></span><span class="cxh-chev">${IC.chev}</span></button>` : '';
    el.innerHTML = hello + (offline() ? `<p class="cxh-offline" role="status">${IC.alert}<span>Sin conexión. Lo que registres se guarda en el móvil y se envía después.</span></p>` : '') + card + week + prog + mentalRow();
    hydrate(el);
  }

  function mentalRow() {
    const st = coach(), PR = window.KruxProfile;
    if (!st || !st.loaded || !PR) return '';
    if (PR.mentalAnswered(st.mental) > 0) return `<button type="button" class="cxh-row" data-cxh-act="mental"><span class="cxh-row-ic is-mental">${IC.brain}</span><span class="cxh-row-tx"><b>Entrenamiento mental</b><small>Confianza, concentración y miedo</small></span><span class="cxh-chev">${IC.chev}</span></button>`;
    if (st.profile && st.profile.status === 'completed') return `<button type="button" class="cxh-row" data-cxh-act="mental-on"><span class="cxh-row-ic is-mental">${IC.brain}</span><span class="cxh-row-tx"><b>Añadir entrenamiento mental</b><small>Opcional</small></span><span class="cxh-chev">${IC.chev}</span></button>`;
    return '';
  }

  // ── PLAN ────────────────────────────────────────────────────────────
  function renderPlan() {
    const el = $('cxh-p-plan'); if (!el) return;
    const p = plan();
    if (loading()) { el.innerHTML = '<div class="cxh-box cxh-skel-box" aria-busy="true"><span class="cxh-skel cxh-skel--t"></span><span class="cxh-skel cxh-skel--s"></span></div>'; return; }
    if (!p) {
      el.innerHTML = `<div class="cxh-empty"><span class="cxh-empty-ic">${IC.cal}</span><h2>Sin plan activo</h2><p>Crea un plan o elige uno de los tuyos para ver aquí tu semana.</p>
        <button type="button" class="cxh-cta" data-cxh-act="create">Crear plan</button>${window.KRUX_MULTIPLAN ? '<button type="button" class="cxh-cta2" data-cxh-act="plans">Mis planes</button>' : ''}</div>`;
      return;
    }
    const PLm = window.KruxPlans, pw = programWeek(p), ci = cycleOf(p), cyc = !!(PLm && PLm.hasCycles && PLm.hasCycles(p));
    const goal = p.goal && GOAL_NAME[p.goal] ? GOAL_NAME[p.goal] : '';
    const status = ci ? `Ciclo ${ci.cycle} · Semana ${ci.week} de ${PLm.CYCLE_WEEKS}${ci.deload ? ' · descarga' : ''}`
      : pw ? (pw.state === 'on' ? `Semana ${pw.n} de ${pw.total}` : pw.state === 'done' ? 'Programa completado' : `Empieza el ${shortDate(p.startDate)}`) : `${plural((p.sessions || []).length, 'sesión', 'sesiones')} por semana`;
    const firstSess = (p.sessions || []).find(s => s.kind === 'fuerte') || (p.sessions || [])[0];
    const head = `<button type="button" class="cxh-planhead" data-cxh-act="edit" aria-label="${esc(`Plan actual: ${p.name || 'Mi plan'}. Editar`)}">${art(mainEx(firstSess), 'cxh-planhead-art', 28)}
      <span class="cxh-planhead-tx"><small>Plan actual${goal ? ` · ${esc(goal)}` : ''}</small><b>${esc(p.name || 'Mi plan')}</b><small>${esc(status)}</small></span><span class="cxh-chev">${IC.chev}</span></button>`;
    const weeks = p.weeks && pw ? `<ol class="cxh-weeks" aria-label="Semanas del programa">${Array.from({ length: p.weeks }, (_, i) => {
      const n = i + 1, dl = cyc && PLm.isDeloadWeek(p, n);
      return `<li class="${pw.state !== 'before' && n < pw.n ? 'is-past' : ''}${pw.state === 'on' && n === pw.n ? ' is-now' : ''}${dl ? ' is-deload' : ''}" title="Semana ${n}${dl ? ' · descarga' : ''}">${n}</li>`;
    }).join('')}</ol>${cyc ? '<p class="cxh-note"><span class="cxh-dot is-deload"></span>Semana de descarga: la mitad de series. Buen momento para repetir los tests.</p>' : ''}` : '';
    const monday = addDays(mondayOf(new Date()), planWeek * 7), today = todayKey();
    const wkTitle = planWeek === 0 ? 'Esta semana' : planWeek === -1 ? 'Semana pasada' : planWeek === 1 ? 'Semana que viene' : `Semana del ${shortDate(keyOf(monday))}`;
    const rows = DAYS.map(([k, name], i) => {
      const d = addDays(monday, i), st = dayState(p, d), isToday = keyOf(d) === today;
      if (!st.sess) {
        return `<li class="cxh-pd is-rest${isToday ? ' is-today' : ''}"><span class="cxh-pd-n">${k}</span><span class="cxh-pd-body"><span class="cxh-pd-name">${st.kind === 'free' ? 'Sesión libre' : 'Descanso'}</span>${st.kind === 'free' ? `<span class="cxh-pd-st is-done">${IC.check}</span>` : ''}</span></li>`;
      }
      const tag = st.kind === 'partial' ? 'Incompleta' : st.kind === 'missed' ? 'Omitida' : KIND_TAG[st.sess.kind] || '';
      const icon = st.kind === 'done' || st.kind === 'partial' ? IC.check : st.kind === 'today' ? IC.play : st.kind === 'missed' ? '' : '';
      const pain = st.entry && (st.entry.pain || []).length ? `<span class="cxh-pd-pain" title="Con molestias">${IC.alert}</span>` : '';
      return `<li class="cxh-pd is-${st.kind}${isToday ? ' is-today' : ''}"><span class="cxh-pd-n">${k}</span>
        <button type="button" class="cxh-pd-body" data-plan-sess="${esc(st.sess.id || st.sess.name)}" aria-label="${esc(`${name}: ${st.sess.name}${tag ? ', ' + tag.toLowerCase() : ''}. Ver sesión`)}">
          <span class="cxh-pd-tx"><span class="cxh-pd-name">${esc(st.sess.name)}</span>${tag ? `<small>${esc(tag)} · ~${minutesOf(st.sess.exercises)} min</small>` : `<small>~${minutesOf(st.sess.exercises)} min</small>`}</span>${pain}
          <span class="cxh-pd-st is-${st.kind}">${icon}</span></button></li>`;
    }).join('');
    el.innerHTML = head + `<section class="cxh-sec"><div class="cxh-sec-h"><h3 class="cxh-h">${esc(wkTitle)}</h3>
        <span class="cxh-wknav">${planWeek ? '<button type="button" class="cxh-wknow" data-cxh-act="week-now">Hoy</button>' : ''}<button type="button" class="cxh-ib" data-cxh-act="week-prev" aria-label="Semana anterior">${IC.left}</button><button type="button" class="cxh-ib" data-cxh-act="week-next" aria-label="Semana siguiente">${IC.chev}</button></span></div>
        <ul class="cxh-pdays">${rows}</ul></section>
      ${weeks ? `<section class="cxh-sec"><h3 class="cxh-h">Programa</h3><div class="cxh-box">${weeks}</div></section>` : ''}
      <div class="cxh-actions"><button type="button" class="cxh-cta cxh-cta--soft" data-cxh-act="edit">${IC.pencil}<span>Editar plan</span></button>
        <button type="button" class="cxh-cta2" data-cxh-act="tests">Tests de nivel</button>${window.KRUX_MULTIPLAN ? '<button type="button" class="cxh-cta2" data-cxh-act="plans">Mis planes</button>' : ''}</div>`;
    hydrate(el);
  }

  // ── PROGRESO ────────────────────────────────────────────────────────
  const fmtKg = n => String(Math.round(n * 10) / 10).replace('.', ',');
  // Máxima carga registrada por sesión y ejercicio (lastre positivo); solo ejercicios con peso
  function loadSeries() {
    const by = {};
    log().slice().sort((a, b) => a.dateKey.localeCompare(b.dateKey)).forEach(e => (e.exercises || []).forEach(x => {
      const w = Math.max(0, ...(x.sets || []).map(s => Number(s.weight) || 0));
      if (w > 0) (by[x.name] = by[x.name] || []).push({ k: e.dateKey, w });
    }));
    return by;
  }
  function lineChart(points) {
    const W = 320, H = 150, pl = 34, pr = 10, pt = 12, pb = 26;
    const vals = points.map(p => p.w), lo = Math.min(...vals), hi = Math.max(...vals), pad = (hi - lo) * 0.15 || 2;
    const y0 = Math.max(0, lo - pad), y1 = hi + pad, n = points.length;
    const X = i => pl + (n === 1 ? (W - pl - pr) / 2 : i / (n - 1) * (W - pl - pr)), Y = v => pt + (1 - (v - y0) / (y1 - y0)) * (H - pt - pb);
    const ticks = [y0, (y0 + y1) / 2, y1];
    const line = points.map((p, i) => `${X(i).toFixed(1)},${Y(p.w).toFixed(1)}`).join(' ');
    const area = `M${X(0).toFixed(1)},${H - pb} L${line.replace(/ /g, ' L')} L${X(n - 1).toFixed(1)},${H - pb} Z`;
    const labels = [0, Math.floor((n - 1) / 2), n - 1].filter((v, i, a) => a.indexOf(v) === i);
    return `<svg class="cxh-chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(`Carga máxima por sesión: ${points.map(p => `${shortDate(p.k)} ${fmtKg(p.w)} kg`).join(', ')}`)}">
      ${ticks.map(t => `<line x1="${pl}" x2="${W - pr}" y1="${Y(t).toFixed(1)}" y2="${Y(t).toFixed(1)}" class="cxh-chart-grid"/><text x="${pl - 6}" y="${(Y(t) + 4).toFixed(1)}" text-anchor="end" class="cxh-chart-ax">${fmtKg(t)}</text>`).join('')}
      <path d="${area}" class="cxh-chart-area"/><polyline points="${line}" class="cxh-chart-line"/>
      ${points.map((p, i) => `<circle cx="${X(i).toFixed(1)}" cy="${Y(p.w).toFixed(1)}" r="4" class="cxh-chart-pt"><title>${esc(`${shortDate(p.k)}: ${fmtKg(p.w)} kg`)}</title></circle>`).join('')}
      ${labels.map(i => `<text x="${X(i).toFixed(1)}" y="${H - 6}" text-anchor="${n === 1 ? 'middle' : i === 0 ? 'start' : i === n - 1 ? 'end' : 'middle'}" class="cxh-chart-ax">${esc(shortDate(points[i].k))}</text>`).join('')}</svg>`;
  }
  const delta = (now, before) => { if (!before) return ''; const d = Math.round((now - before) / before * 100); return d ? `<em class="${d > 0 ? 'is-up' : 'is-down'}">${d > 0 ? '+' : ''}${d} %</em>` : ''; };

  function renderProgreso() {
    const el = $('cxh-p-progreso'); if (!el) return;
    if (loading()) { el.innerHTML = '<div class="cxh-box cxh-skel-box" aria-busy="true"><span class="cxh-skel cxh-skel--t"></span><span class="cxh-skel cxh-skel--s"></span></div>'; return; }
    const L = log();
    if (!L.length) {
      el.innerHTML = `<div class="cxh-empty"><span class="cxh-empty-ic">${IC.trend}</span><h2>Aún no hay datos</h2><p>Cuando registres sesiones verás aquí tu constancia, tus cargas y tu historial.</p>
        <button type="button" class="cxh-cta" data-cxh-act="go-hoy">Ir a hoy</button></div>${testsRow()}`;
      loadTests();
      return;
    }
    const today = new Date(), from = keyOf(addDays(today, -RANGE + 1)), prevFrom = keyOf(addDays(today, -2 * RANGE + 1));
    const cur = L.filter(e => e.dateKey >= from), prev = L.filter(e => e.dateKey >= prevFrom && e.dateKey < from);
    const mins = a => Math.round(a.reduce((n, e) => n + (e.durationSec || 0), 0) / 60);
    const hrs = m => (m >= 60 ? `${String(Math.round(m / 6) / 10).replace('.', ',')} h` : `${m} min`);
    // Constancia: sesiones hechas frente a las previstas por el plan activo en estas 4 semanas (solo si hay plan)
    const p = plan(); let plannedN = 0, doneN = 0;
    if (p) for (let i = 0; i < RANGE; i++) { const d = addDays(today, -i), st = dayState(p, d); if (st.sess && st.kind !== 'today' && st.kind !== 'pending') { plannedN++; if (st.kind === 'done' || st.kind === 'partial') doneN++; } }
    const tiles = [[cur.length, 'Sesiones', delta(cur.length, prev.length)], [hrs(mins(cur)), 'Entrenando', delta(mins(cur), mins(prev))]];
    if (plannedN) tiles.push([`${Math.round(doneN / plannedN * 100)} %`, 'Constancia', '']);
    const loads = loadSeries(), names = Object.keys(loads).filter(n => loads[n].length >= 2).sort((a, b) => loads[b].length - loads[a].length);
    if (!names.includes(loadExName)) loadExName = names[0] || '';
    const pts = loadExName ? loads[loadExName].slice(-12) : [];
    const chg = pts.length ? pts[pts.length - 1].w - pts[0].w : 0;
    const loadCard = names.length ? `<section class="cxh-sec"><h3 class="cxh-h">Evolución de cargas</h3><div class="cxh-box">
        <div class="cxh-chart-h">${names.length > 1 ? `<label class="cxh-select"><span class="sr-only">Ejercicio</span><select id="cxh-load-pick">${names.map(n => `<option value="${esc(n)}"${n === loadExName ? ' selected' : ''}>${esc(n)}</option>`).join('')}</select></label>` : `<b>${esc(loadExName)}</b>`}
        ${chg ? `<span class="cxh-pill${chg < 0 ? ' is-down' : ''}">${chg > 0 ? '+' : ''}${fmtKg(chg)} kg</span>` : ''}</div>${lineChart(pts)}</div></section>`
      : `<section class="cxh-sec"><h3 class="cxh-h">Evolución de cargas</h3><p class="cxh-note cxh-box">Registra el lastre de un ejercicio en dos sesiones y verás aquí cómo evoluciona.</p></section>`;
    // Regularidad: sesiones por semana de las últimas 8
    const N = 8, monday = mondayOf(today), perWeek = Array(N).fill(0);
    L.forEach(e => { const w = Math.floor((monday - mondayOf(parseKey(e.dateKey))) / (7 * dayMs)); if (w >= 0 && w < N) perWeek[N - 1 - w]++; });
    const maxW = Math.max(1, ...perWeek);
    const bars = `<section class="cxh-sec"><h3 class="cxh-h">Frecuencia semanal</h3><div class="cxh-box"><div class="cxh-bars" role="img" aria-label="Sesiones por semana, de la más antigua a la actual: ${perWeek.join(', ')}">${perWeek.map((n, i) => `<div class="cxh-bar${i === N - 1 ? ' is-now' : ''}"><span>${n || ''}</span><i style="height:${Math.round(n / maxW * 100)}%"></i><small>${i === N - 1 ? 'Esta' : `−${N - 1 - i}`}</small></div>`).join('')}</div></div></section>`;
    el.innerHTML = `<div class="cxh-sec-h"><h3 class="cxh-h">Resumen</h3><span class="cxh-sec-aside">4 semanas</span></div>
      <ul class="cxh-tiles">${tiles.map(t => `<li><b>${esc(t[0])}</b><span>${esc(t[1])}</span>${t[2]}</li>`).join('')}</ul>
      ${loadCard}${bars}${testsRow()}${historyCard(L)}`;
    loadTests();
  }

  function testsRow() {
    const list = tests && tests.list ? tests.list : [];
    const last = list.map(t => t.dateKey).filter(Boolean).sort().pop();
    const sub = !tests ? 'Fuerza de dedos, tracción, flexibilidad y cabeza' : last ? `Último: ${shortDate(last)} · ${plural(new Set(list.filter(t => t.dateKey === last).map(t => t.kind)).size, 'prueba', 'pruebas')}` : 'Aún no has hecho ninguno';
    const latest = {};
    list.forEach(t => { if (!latest[t.kind] || t.dateKey > latest[t.kind].dateKey) latest[t.kind] = t; });
    const val = t => (t.kind === 'hang-time' ? `${t.seconds} s · ${t.edgeMm} mm` : t.kind === 'max-load' ? `${t.loadKg > 0 ? '+' : ''}${fmtKg(t.loadKg)} kg · ${t.edgeMm} mm` : t.kind === 'pullups' ? plural(t.reps, 'rep.', 'reps.') : t.kind === 'leg-split' ? `${t.spreadCm} cm` : t.kind === 'foot-raise' ? `${t.footCm} cm` : '');
    const chips = Object.keys(latest).filter(k => TEST_NAME[k]).map(k => `<li><span>${esc(TEST_NAME[k])}</span><b>${esc(val(latest[k]))}</b></li>`).join('');
    return `<section class="cxh-sec"><button type="button" class="cxh-row" data-cxh-act="tests"><span class="cxh-row-ic">${IC.flask}</span><span class="cxh-row-tx"><b>Tests</b><small>${esc(sub)}</small></span><span class="cxh-chev">${IC.chev}</span></button>
      ${chips ? `<ul class="cxh-tests">${chips}</ul>` : ''}</section>`;
  }
  function loadTests() {
    if (testsAsked || !window.KruxCoach || !window.KruxCoach.testResults || !signedIn()) return;
    testsAsked = true;
    window.KruxCoach.testResults().then(r => { tests = r; if (tab === 'progreso') renderProgreso(); }).catch(() => { testsAsked = false; });
  }

  function historyCard(L) {
    const items = L.slice().sort((a, b) => b.dateKey.localeCompare(a.dateKey) || (b.startedAt || 0) - (a.startedAt || 0)).slice(0, 20);
    const FEEL = { beast: 'Muy fuerte', great: 'Bien', ok: 'Normal', bad: 'Cansado' };
    const row = e => {
      const s = entryState(e), tags = [];
      if (s.partial) tags.push('<span class="cxh-tag is-warn">Incompleta</span>');
      if (s.pain) tags.push(`<span class="cxh-tag is-pain">${IC.alert}Molestias</span>`);
      if ((e.exercises || []).some(x => x && x.swappedFrom)) tags.push('<span class="cxh-tag">Modificada</span>');
      if (!e.planId && !e.planSessionId) tags.push('<span class="cxh-tag">Libre</span>');
      if (e.syncState === 'pending' || e.logPending) tags.push('<span class="cxh-tag">Sin sincronizar</span>');
      const meta = [`${Math.max(1, Math.round((e.durationSec || 0) / 60))} min`, plural(doneSets(e), 'serie', 'series'), e.rpe ? `RPE ${e.rpe}` : '', FEEL[e.feel] || ''].filter(Boolean).join(' · ');
      const exs = (e.exercises || []).filter(x => (x.sets || []).length).map(x => {
        const w = Math.max(0, ...(x.sets || []).map(z => Number(z.weight) || 0));
        return `<li><span>${esc(x.name)}${x.swappedFrom ? `<small class="cxh-hist-swap"> · en lugar de ${esc(x.swappedFrom)}</small>` : ''}</span><b>${(x.sets || []).length}${x.target && x.target.sets ? `/${x.target.sets}` : ''}${w ? ` · ${fmtKg(w)} kg` : ''}</b></li>`;
      }).join('');
      return `<li><details class="cxh-hist"><summary><span class="cxh-hist-d"><b>${parseKey(e.dateKey).getDate()}</b><small>${MONTHS[parseKey(e.dateKey).getMonth()]}</small></span>
        <span class="cxh-hist-tx"><b>${esc(e.sessionName || 'Sesión')}</b><small>${esc(meta)}</small>${tags.length ? `<span class="cxh-tags">${tags.join('')}</span>` : ''}</span><span class="cxh-chev">${IC.chev}</span></summary>
        <div class="cxh-hist-body">${exs ? `<ul class="cxh-hist-ex">${exs}</ul>` : '<p class="cxh-note">Sin series registradas.</p>'}${e.notes ? `<p class="cxh-hist-notes">${esc(e.notes)}</p>` : ''}</div></details></li>`;
    };
    return `<section class="cxh-sec"><div class="cxh-sec-h"><h3 class="cxh-h">Historial de sesiones</h3><span class="cxh-sec-aside">${plural(L.length, 'sesión', 'sesiones')}</span></div>
      <ul class="cxh-hist-list">${items.map(row).join('')}</ul></section>`;
  }

  function refresh() {
    if (!mount()) return;
    if (tab === 'hoy') renderHoy();
    else if (tab === 'plan') renderPlan();
    else renderProgreso();
  }

  function init() {
    const v = view(); if (!v) return;
    refresh();
    const onData = () => { ready = true; refresh(); };
    document.addEventListener('krux:train-refresh', onData);
    document.addEventListener('krux:coach-change', refresh);
    window.addEventListener('krux-train-sync', onData);
    window.addEventListener('online', refresh); window.addEventListener('offline', refresh);
    setTimeout(refresh, LOAD_FALLBACK_MS + 100);
    new MutationObserver(() => { if (v.classList.contains('active')) refresh(); }).observe(v, { attributes: true, attributeFilter: ['class'] });
    window.KruxHub = { setTab, refresh, tab: () => tab };
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
}());
