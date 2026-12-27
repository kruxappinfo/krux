// ================== ENTRENA — PERFIL DEL ESCALADOR: ONBOARDING Y EVALUACIÓN MENTAL ==================
// Interfaz y persistencia del perfil de entrenamiento (users/{uid}/training_profile/current) y de la evaluación
// mental inicial (users/{uid}/mental_profile/current). El modelo y la validación viven en train-profile.js.
//
// La tarjeta «Para ti», la bienvenida y el menú del perfil solo se activan con KRUX_COACH (desactivado por defecto; ?coach=1 lo enciende en
// este navegador y ?coach=0 lo apaga). El cuestionario como asistente de «Crear plan» (startAssistant) está disponible siempre.
// No bloquea Entrena: se puede saltar, completar más tarde y editar siempre. Los datos solo los lee su propietario.
//
// Persistencia: se guarda cada paso (guardado progresivo). Hay una copia en este dispositivo (localStorage, por usuario)
// y, si no hay conexión o el servidor no responde, el cambio queda pendiente y se reintenta al volver la conexión.
(function () {
  'use strict';

  // ============================================
  // INTERRUPTOR
  // ============================================
  window.KRUX_COACH = (() => {
    try {
      const q = new URLSearchParams(location.search).get('coach');
      if (q === '1') localStorage.setItem('krux.coach', '1');
      else if (q === '0') localStorage.removeItem('krux.coach');
      return q === '1' || (q !== '0' && localStorage.getItem('krux.coach') === '1');
    } catch (_) { return new URLSearchParams(location.search).get('coach') === '1'; }
  })();

  const PR = window.KruxProfile;
  if (!PR) return;

  const $ = id => document.getElementById(id);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const ENABLED = () => !!window.KRUX_COACH;
  const ACK_MS = 8000;
  const toast = (title, type, opts) => { if (typeof showToast === 'function') showToast(title, type || 'info', opts); };

  // ============================================
  // ICONOS
  // ============================================
  const svg = (body, size) => `<svg width="${size || 24}" height="${size || 24}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;
  const I = {
    back: svg('<polyline points="15 18 9 12 15 6"/>', 22),
    check: svg('<polyline points="20 6 9 17 4 12"/>', 14),
    close: svg('<line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>', 20),
    user: svg('<path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>', 18),
    goal: {
      grado: svg('<polyline points="3 17 9 11 13 15 21 7"/><polyline points="15 7 21 7 21 13"/>'),
      fuerza: svg('<path d="M6.5 6.5v11M17.5 6.5v11M3 9.5v5M21 9.5v5M6.5 12h11"/>'),
      resistencia: svg('<path d="M3 12h4l2-6 4 12 2-6h6"/>'),
      tecnica: svg('<circle cx="6" cy="18" r="2"/><circle cx="18" cy="6" r="2"/><path d="M8 18h5a4 4 0 0 0 0-8h-2a4 4 0 0 1 0-8h5"/>'),
      competicion: svg('<path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0z"/><path d="M17 5h3v2a3 3 0 0 1-3 3M7 5H4v2a3 3 0 0 0 3 3"/>'),
      forma: svg('<path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 0 0-7.8 7.8l1 1.1L12 21l7.8-7.5 1-1.1a5.5 5.5 0 0 0 0-7.8z"/>')
    },
    modality: {
      deportiva: svg('<path d="M12 2v6M9 8h6l-1 14h-4z"/>'),
      bloque: svg('<path d="M4 20 9 8l4 6 3-4 4 10z"/>'),
      ambas: svg('<path d="M3 20 9 8l4 6M13 14l3-4 5 10z"/>')
    },
    exp: {
      lt1: svg('<path d="m4 19 8-12 8 12z"/>'),
      '1-2': svg('<path d="m2 19 6-9 3 4 3-5 8 10z"/>'),
      '2-4': svg('<path d="m2 20 7-11 3 4 3-6 7 13z"/><path d="M15 7V3l4 1.5L15 6"/>'),
      gt4: svg('<path d="m2 20 6-10 3 5 4-9 7 14z"/><path d="M15 6V2l4 1.5L15 5"/>')
    },
    logbook: svg('<path d="M4 4.5A2.5 2.5 0 0 1 6.5 2H20v17H6.5A2.5 2.5 0 0 0 4 21.5z"/><path d="M4 21.5A2.5 2.5 0 0 1 6.5 19H20v3H6.5"/><polyline points="8 11 10.5 13.5 15.5 8.5"/>', 26),
    stopwatch: svg('<circle cx="12" cy="13.5" r="7"/><path d="M12 10v3.5l2 1.5M9.5 3h5M12 3v3.5"/>', 22),
    env: {
      rocodromo: svg('<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="1"/><circle cx="15" cy="9" r="1"/><circle cx="12" cy="15" r="1"/>'),
      roca: svg('<path d="m3 20 6-11 4 6 3-4 5 9z"/>'),
      ambos: svg('<path d="m2 20 5-9 3 5M10 16l3-5 4 6 5 3z"/>')
    }
  };

  // ============================================
  // ESTADO Y PERSISTENCIA
  // ============================================
  let uid = null;
  let profile = null;        // perfil normalizado (+ completedAtMs); null = sin empezar
  let mental = null;         // { schemaVersion, answers }; null = sin hacer
  let dirty = { profile: false, mental: false };
  // Las limitaciones declaradas se quitaron el 2026-12-04 (decisión del usuario, R12): el dolor se marca en la sesión («me duele»).
  let loaded = false;
  let loadFailed = false;
  let queue = Promise.resolve();

  const lsKey = () => 'krux.coach.v1.' + uid;
  function lsRead() { try { return JSON.parse(localStorage.getItem(lsKey()) || 'null'); } catch (_) { return null; } }
  function lsWrite() {
    if (!uid) return;
    try { localStorage.setItem(lsKey(), JSON.stringify({ profile, mental, dirty })); } catch (_) { /* cuota o modo privado: sigue en memoria */ }
  }
  // Grados de rocódromo cuando escala en ambos entornos: las reglas solo admiten grades.sport/boulder (los de roca), así que van en este dispositivo.
  const gymKey = () => 'krux.coach.gym.v1.' + uid;
  function gymRead() { try { const r = JSON.parse(localStorage.getItem(gymKey()) || 'null'); return r && typeof r === 'object' ? r : null; } catch (_) { return null; } }
  function gymWrite() {
    if (!uid || !profile) return;
    try { if (profile.gradesGym) localStorage.setItem(gymKey(), JSON.stringify(profile.gradesGym)); else localStorage.removeItem(gymKey()); } catch (_) { /* sigue en memoria */ }
  }
  // Solo lo que admite el servidor: sin gradesGym. Con rocódromo como único entorno, «grades» son los de rocódromo y no tienen objetivo:
  // un perfil completado exige uno, así que se guarda «No lo sé» (no se inventa ningún grado).
  function serverGrades(out) {
    delete out.gradesGym;
    if (out.status === 'completed' && out.environment === 'rocodromo' && out.grades) {
      ['sport', 'boulder'].forEach(sc => { if (out.grades[sc] && !out.grades[sc].target) out.grades[sc] = Object.assign({}, out.grades[sc], { target: PR.GRADE_UNKNOWN }); });
    }
    return out;
  }
  // Perfil guardado antes de separar los grados por entorno (sin copia local de rocódromo): los grados guardados se leen como de roca/rocódromo según su entorno; no se reescribe nada.
  function attachGym(p) {
    if (!p) return p;
    if (p.environment === 'ambos') { const g = gymRead(); if (g) { const n = PR.normalizeProfile(Object.assign({}, p, { gradesGym: g })); if (n.gradesGym) p.gradesGym = n.gradesGym; } }
    else delete p.gradesGym;
    return p;
  }
  const col = name => firebase.firestore().collection('users').doc(uid).collection(name).doc('current');
  const offline = () => navigator.onLine === false;
  function withTimeout(promise, ms) {
    return Promise.race([promise, new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), ms || ACK_MS))]);
  }

  function profilePayload() {
    const { completedAtMs, ...rest } = profile;
    const out = serverGrades({ ...PR.normalizeProfile(rest), updatedAt: firebase.firestore.FieldValue.serverTimestamp() });
    if (out.status === 'completed') out.completedAt = firebase.firestore.Timestamp.fromMillis(completedAtMs || Date.now());
    return out;
  }

  // Escribe lo pendiente con lo último que hay en memoria (idempotente: reintentar escribe lo mismo)
  async function writeDirty() {
    if (!uid || offline()) return false;
    if (dirty.profile && !profile) dirty.profile = false;
    try {
      if (dirty.profile && profile) { await withTimeout(col('training_profile').set(profilePayload())); dirty.profile = false; }
      if (dirty.mental) {
        if (mental) await withTimeout(col('mental_profile').set({ ...PR.normalizeMental(mental), updatedAt: firebase.firestore.FieldValue.serverTimestamp() }));
        else await withTimeout(col('mental_profile').delete());
        dirty.mental = false;
      }
      lsWrite();
      return !dirty.profile && !dirty.mental;
    } catch (_) { return false; }
  }

  // Cambio local inmediato + intento de envío (en serie para no cruzar escrituras)
  function persist(kind) {
    dirty[kind] = true;
    if (kind === 'profile') gymWrite();
    lsWrite();
    queue = queue.then(writeDirty, writeDirty);
    return queue.then(ok => { renderCard(); return ok; });
  }

  async function loadAll() {
    loaded = false; loadFailed = false;
    const local = lsRead();
    if (local) {
      profile = local.profile ? attachGym({ ...local.profile }) : null;
      mental = local.mental || null;
      dirty = { profile: !!(local.dirty && local.dirty.profile), mental: !!(local.dirty && local.dirty.mental) };
    } else { profile = null; mental = null; dirty = { profile: false, mental: false }; }
    renderCard();
    if (offline()) { loaded = true; loadFailed = !local; renderCard(); return; }
    try {
      const [pSnap, mSnap] = await Promise.all([withTimeout(col('training_profile').get()), withTimeout(col('mental_profile').get())]);
      if (!dirty.profile) {
        if (pSnap.exists) {
          const d = pSnap.data();
          profile = PR.normalizeProfile(d);
          if (d.completedAt && d.completedAt.toMillis) profile.completedAtMs = d.completedAt.toMillis();
          attachGym(profile);
        } else profile = null;
      }
      if (!dirty.mental) mental = mSnap.exists ? PR.normalizeMental(mSnap.data()) : null;
      lsWrite();
    } catch (_) { loadFailed = !local; }
    loaded = true;
    renderCard();
    maybeWelcome();
    // Los tests alimentan las sugerencias del día (nivel por dedos): se cargan sin bloquear la tarjeta
    if (KT && !testsLoaded) loadTests().then(() => { if (testsLoaded) renderCard(); });
    if (dirty.profile || dirty.mental) persist(dirty.profile ? 'profile' : 'mental');
  }

  function onUser(user) {
    if (uid && (!user || user.uid !== uid)) {
      // Cierre de sesión o cambio de cuenta: la copia local solo se conserva si hay algo sin enviar
      if (!dirty.profile && !dirty.mental) { try { localStorage.removeItem(lsKey()); } catch (_) { /* nada */ } }
      closeModal(true); hideWelcome(true);
    }
    uid = user ? user.uid : null;
    profile = null; mental = null; dirty = { profile: false, mental: false }; loaded = false;
    testResults = []; testsLoaded = false;
    const item = $('train-gear-profile');
    if (item) item.hidden = !(ENABLED() && uid);
    if (!uid || !ENABLED()) { renderCard(); return; }   // sin KRUX_COACH el perfil se carga al abrir el asistente (startAssistant)
    loadAll();
  }

  // ============================================
  // TARJETA «PARA TI» (pantalla principal de Entrena)
  // ============================================
  // ── Recomendaciones (train-recommender.js) ──
  let recs = null;
  const todayKey = () => (typeof trDateKey === 'function' ? trDateKey(new Date()) : new Date().toISOString().slice(0, 10));
  function computeRecs() {
    const RC = window.KruxRecommender, X = window.KruxExercises, lib = window.KruxLibrary;
    const cat = lib && lib.catalog && lib.catalog();
    if (!RC || !X || !cat || !profile) return null;
    const md = window.KRUX_MENTAL_DATA;
    try {
      return RC.recommend({
        catalog: cat, X, profile, mental, assessment: assessmentForPlan(), history: window.kruxTrainLog || [], today: todayKey(), equipment: PR.catalogEquipment(profile),
        scales: PR.SCALES, practices: PR.practices(profile).map(pr => { const g = PR.gradesFor(profile, pr.env, pr.scale) || {}; return { key: pr.key, label: pr.label, env: pr.env, scale: pr.scale, usual: g.usualFrom, max: g.max }; }),
        mentalItems: md ? md.exercises.map(e => ({ id: e.id, title: e.title, minutes: e.durationMin, categoryId: e.categoryId })) : []
      });
    } catch (e) { console.error('Recomendador:', e); return null; }
  }
  function recsHTML(r) {
    if (!r) return '<p class="cx-note">Las recomendaciones no están disponibles ahora mismo.</p>';
    const cards = r.items.map(i => recCard(i)).join('');
    return `${cards}${r.empty ? `<p class="cx-note">${esc(r.empty)}</p>` : ''}<p class="cx-note">${esc(r.note)}</p>`;
  }
  function startRecommendation(id) {
    const r = recs && recs.items.find(i => i.id === id);
    if (!r) return;
    if (r.kind === 'mental') { if (window.KruxMentalUI && window.KruxMentalUI.openItem) window.KruxMentalUI.openItem(r.mentalId); return; }
    if (window.KruxTrainSession && window.KruxTrainSession.isRunning()) { toast('Ya tienes un entrenamiento abierto', 'info'); return; }
    // Mismo flujo que una sesión de plan: el entrenamiento en curso y su registro final los gestiona app_3.js (sin plan asociado)
    window.kruxTrainData = {
      name: r.session.name, exercises: JSON.parse(JSON.stringify(r.session.exercises)).map(e => { delete e.why; return e; }), demo: false,
      planId: null, planName: '', planRevision: null, planSessionId: null
    };
    if (typeof window.openActiveSession === 'function') window.openActiveSession();
  }

  function renderCard() {
    const el = $('train-foryou');
    if (!el) return;
    if (!ENABLED() || !uid || !loaded) { el.classList.add('hidden'); el.innerHTML = ''; return; }
    const pending = (dirty.profile || dirty.mental) ? '<p class="cx-note" role="status">Guardado en este dispositivo. Se enviará cuando haya conexión.</p>' : '';
    const status = profile ? profile.status : null;
    let html = '';
    if (status === 'in_progress' || status === 'skipped') {
      // Sin perfil no hay tarjeta: la bienvenida es el modal. Aquí solo queda el acceso para retomar o empezar tras «Ahora no».
      const started = status === 'in_progress';
      html = `
        <p class="cx-kicker">Para ti</p>
        <h2 class="cx-card-title">${started ? 'Sigue donde lo dejaste' : 'Personaliza tu entrenamiento'}</h2>
        <p class="cx-card-text">${started ? 'Te quedan unas pocas preguntas para personalizar Entrena.' : 'Cuéntanos cómo escalas y Roka preparará entrenamientos adaptados a ti.'}</p>
        <div class="cx-card-actions">
          <button type="button" class="cx-btn cx-btn--primary" data-cx="start">${started ? 'Continuar' : 'Empezar'}</button>${started ? '\n          <button type="button" class="cx-btn cx-btn--ghost" data-cx="later">Ahora no</button>' : ''}
        </div>${pending}`;
    } else if (status === 'completed') {
      const rows = PR.summarize(profile).filter(r => ['goal', 'availability'].includes(r.key));
      const mentalLine = PR.mentalIsComplete(mental) ? '' : '<p class="cx-note">Evaluación mental pendiente · opcional</p>';
      recs = computeRecs();
      html = `
        <p class="cx-kicker">Para ti</p>
        <h2 class="cx-card-title">Entrenamientos recomendados</h2>
        ${recsHTML(recs)}
        <div class="cx-profile-line"><div><b>Tu perfil de escalador</b><span>${esc(rows.map(r => r.value).join(' · '))}</span></div>
          <button type="button" class="cx-btn cx-btn--secondary" data-cx="profile">Ver y editar</button></div>
        ${mentalLine}${pending}`;
    }
    el.innerHTML = html;
    el.classList.toggle('hidden', !html);
    document.dispatchEvent(new CustomEvent('krux:coach-change'));
  }

  document.addEventListener('click', e => {
    const go = e.target.closest && e.target.closest('#train-foryou [data-rec]');
    if (go) { startRecommendation(go.dataset.rec); return; }
    const op = e.target.closest && e.target.closest('#train-foryou [data-rec-open]');
    if (op) { openRec(op.dataset.recOpen, 'card'); return; }
    const b = e.target.closest && e.target.closest('#train-foryou [data-cx]');
    if (!b) return;
    const act = b.dataset.cx;
    if (act === 'start') openWizard(profile ? PR.firstIncompleteStep(profile) : 1);
    else if (act === 'profile') openHub();
    else if (act === 'later') {
      profile = Object.assign(PR.normalizeProfile(profile || {}), { status: 'skipped' });
      persist('profile');
      toast('Perfil pendiente', 'info', { detail: 'Lo encontrarás en el menú de Entrena cuando quieras.' });
    }
  });

  // ============================================
  // BIENVENIDA (popup de primera vez en Entrena)
  // ============================================
  // Aparece (también si la carga del servidor falla: el perfil queda en local y se reintenta) solo si no existe ningún perfil (ni en curso, ni saltado): «Ahora no» guarda el perfil como «skipped» (igual que «Ahora no» de la
  // tarjeta), y abandonar el cuestionario lo deja «en curso» (se retoma desde la tarjeta o el menú), así que no vuelve a salir.
  const reduceMotion = () => { try { return window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (_) { return false; } };
  let welcomeEl = null;
  const trainActive = () => { const v = $('train-view'); return !!v && v.classList.contains('active') && !v.classList.contains('hidden'); };
  function welcomeOpen() { return !!welcomeEl; }
  function maybeWelcome() {
    if (!ENABLED() || !uid || !loaded || profile || welcomeEl || view || !trainActive()) return;
    if (window.KruxTrainSession && window.KruxTrainSession.isRunning()) return;
    showWelcome();
  }
  function showWelcome() {
    const el = document.createElement('div');
    el.id = 'coach-welcome'; el.className = 'cw-backdrop';
    el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-labelledby', 'cw-title'); el.setAttribute('aria-describedby', 'cw-text');
    el.innerHTML = `<div class="cw-card">
      <div class="cw-hero" aria-hidden="true"><span class="cw-mark">${svg('<path d="m3 20 6-11 4 6 3-4 5 9z"/><path d="M14.5 5.5l1.2 2.3 2.3 1.2-2.3 1.2-1.2 2.3-1.2-2.3L11 9l2.3-1.2z" stroke-width="1.4"/>', 30)}</span></div>
      <h2 class="cw-title" id="cw-title">Entrena a tu manera.</h2>
      <p class="cw-text" id="cw-text">Un plan de entrenamiento que evoluciona contigo y con tu escalada.</p>
      <ul class="cw-points">
        <li><span class="cw-pt-ic">${svg('<path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>', 22)}</span><span class="cw-pt-tx"><b>Conoce tu nivel</b><small>Tu experiencia y modalidad.</small></span></li>
        <li><span class="cw-pt-ic">${svg('<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.2"/>', 22)}</span><span class="cw-pt-tx"><b>Define tus objetivos</b><small>Qué quieres mejorar.</small></span></li>
        <li><span class="cw-pt-ic">${svg('<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>', 22)}</span><span class="cw-pt-tx"><b>Adapta tu entrenamiento</b><small>Tu tiempo y disponibilidad.</small></span></li>
      </ul>
      <button type="button" class="pe-save-btn pe-save-btn--wide cw-go" data-cw="go"><span>Personalizar mi entrenamiento</span></button>
      <button type="button" class="cx-btn cx-btn--ghost cw-later" data-cw="later">Ahora no</button>
    </div>`;
    document.body.appendChild(el);
    document.documentElement.classList.add('cw-lock');
    welcomeEl = el;
    el.addEventListener('click', e => {
      const b = e.target.closest('[data-cw]');
      if (b) { b.dataset.cw === 'go' ? welcomeGo() : welcomeLater(); }
    });
    requestAnimationFrame(() => requestAnimationFrame(() => { el.classList.add('is-open'); const g = el.querySelector('.cw-go'); if (g) g.focus({ preventScroll: true }); }));
  }
  function hideWelcome(now) {
    const el = welcomeEl; if (!el) return;
    welcomeEl = null;
    document.documentElement.classList.remove('cw-lock');
    el.classList.remove('is-open');
    if (now || reduceMotion()) el.remove(); else setTimeout(() => el.remove(), 260);
  }
  function welcomeGo() { hideWelcome(); openWizard(1); }
  function welcomeLater() {
    hideWelcome();
    profile = Object.assign(PR.normalizeProfile(profile || {}), { status: 'skipped' });
    persist('profile');
    toast('Perfil pendiente', 'info', { detail: 'Lo encontrarás en el menú de Entrena cuando quieras.' });
  }

  // ============================================
  // MODAL
  // ============================================
  let view = null;   // { type:'wizard'|'summary'|'mental'|'mental-done'|'hub', step, q, steps, editing }
  const modal = () => $('coach-modal');

  function openModal() {
    const m = modal();
    if (!m) return;
    m.classList.remove('hidden');
    requestAnimationFrame(() => m.classList.add('pe-open'));
    document.body.classList.add('plan-editor-open');
  }
  function closeModal(now) {
    const m = modal();
    if (!m) return;
    view = null;
    if (typeof tkStop === 'function') tkStop();
    m.classList.remove('pe-open');
    document.body.classList.remove('plan-editor-open');
    if (now) { m.classList.add('hidden'); m.innerHTML = ''; } else setTimeout(() => { if (!view) { m.classList.add('hidden'); m.innerHTML = ''; } }, 280);
    renderCard();
  }

  function openWizard(step, editSteps) {
    if (!profile) profile = Object.assign(PR.normalizeProfile({}), { status: 'in_progress', step: 1 });
    view = { type: 'wizard', step: step || 1, steps: editSteps || null };
    render(); openModal();
  }
  function openHub() { view = { type: 'hub' }; render(); openModal(); }

  function shell(opts) {
    if (opts.wz) return wzShell(opts);
    const sub = opts.sub ? `<p class="pe-subtitle xl-step">${opts.sub}</p>` : '';
    const skip = opts.skip ? `<button type="button" class="cx-skip" data-cx="skip">${opts.skip}</button>` : '';
    return `
      <div class="pe-screen xl-screen">
        <header class="pe-topbar xl-topbar">
          <button type="button" class="pe-icon-btn pe-back-btn" data-cx="back" aria-label="${esc(opts.backLabel || 'Volver')}">${opts.close ? I.close : I.back}</button>
          <div class="pe-heading">${sub}<h2 class="pe-title xl-wz-title" id="cx-title" tabindex="-1">${opts.title}</h2></div>
          ${skip}
        </header>
        ${opts.progress != null ? `<div class="xl-progress" aria-hidden="true"><span style="width:${opts.progress}%;--from:${(view && view._prog) || 0}%"></span></div>` : ''}
        <div class="xl-scroll xl-wz-scroll" id="cx-scroll">${opts.body}</div>
        ${opts.footer ? `<div class="xl-pickbar cx-pickbar">${opts.footer}</div>` : ''}
      </div>`;
  }

  // Cabecera del cuestionario: volver + «Paso X de N» + Saltar, barra segmentada y título con texto de apoyo
  function wzShell(opts) {
    const segs = Array.from({ length: opts.total }, (_, i) => `<span class="cx-seg${i < opts.pos ? ' is-on' : ''}${i === opts.pos - 1 ? ' is-cur' : ''}"></span>`).join('');
    return `
      <div class="pe-screen xl-screen cx-wz">
        <header class="cx-wz-top">
          <button type="button" class="cx-wz-back" data-cx="back" aria-label="${esc(opts.backLabel || 'Volver')}">${I.back}</button>
          <span class="cx-wz-step" id="cx-step">${opts.sub}</span>
          ${opts.skip ? `<button type="button" class="cx-skip" data-cx="skip">${opts.skip}</button>` : ''}
        </header>
        <div class="cx-segs" role="progressbar" aria-valuemin="1" aria-valuemax="${opts.total}" aria-valuenow="${opts.pos}" aria-labelledby="cx-step">${segs}</div>
        <div class="xl-scroll xl-wz-scroll" id="cx-scroll">
          <div class="cx-wz-head"><h2 class="cx-wz-title" id="cx-title" tabindex="-1">${opts.title}</h2>${opts.lead ? `<p class="cx-wz-lead">${opts.lead}</p>` : ''}</div>
          ${opts.body}
        </div>
        ${opts.footer ? `<div class="xl-pickbar cx-pickbar">${opts.footer}</div>` : ''}
      </div>`;
  }

  function render(focusSel) {
    const m = modal();
    if (!m || !view) return;
    const scroll = $('cx-scroll');
    const keepTop = scroll ? scroll.scrollTop : 0;
    const prevLast = view._last || '';
    const keepType = prevLast === view.type + ':' + (view.step || view.q || '');
    let html = '';
    if (view.type === 'wizard') html = wizardScreen();
    else if (view.type === 'mental-ask') html = mentalAskScreen();
    else if (view.type === 'ready') html = readyScreen();
    else if (view.type === 'rec') html = recScreen();
    else if (view.type === 'summary') html = summaryScreen();
    else if (view.type === 'plan') html = planScreen();
    else if (view.type === 'mental') html = mentalScreen();
    else if (view.type === 'mental-done') html = mentalDoneScreen();
    else if (view.type === 'preparing') html = preparingScreen();
    else if (view.type === 'tk-tests') html = tkTestsScreen();
    else if (['tk-hang', 'tk-load', 'tk-pull'].includes(view.type) && !ageOk()) { tkStop(); view = { type: 'tk-tests', from: testsCtx.from, wantsMental: testsCtx.wantsMental }; html = tkTestsScreen(); }
    else if (view.type === 'tk-hang') html = tkHangScreen();
    else if (view.type === 'tk-load') html = tkLoadScreen();
    else if (view.type === 'tk-pull') html = tkPullScreen();
    else if (view.type === 'tk-flex') html = tkFlexScreen();
    else if (view.type === 'tk-result') html = tkResultScreen();
    else html = hubScreen();
    m.innerHTML = html;
    view._last = view.type + ':' + (view.step || view.q || '');
    const sc = $('cx-scroll');
    if (sc && keepType) sc.scrollTop = keepTop;
    // Transición entre preguntas: la nueva entra desde el lado de la dirección del avance (solo opacidad y transform)
    if (sc && !keepType && !reduceMotion()) {
      const cur = view.step || view.q || 0, prev = parseInt((prevLast.split(':')[1] || '0'), 10) || 0;
      const same = prevLast.split(':')[0] === view.type;
      if (view.type === 'summary') sc.classList.add('cx-reveal');
      else if (same && prev && cur) sc.classList.add(cur >= prev ? 'cx-in-fwd' : 'cx-in-back');
      else sc.classList.add('cx-in-up');
    }
    if (view.type === 'wizard' || view.type === 'mental') { const pr = document.querySelector('#coach-modal .xl-progress span'); view._prog = pr ? parseFloat(pr.style.width) : 0; }
    const keep = focusSel && m.querySelector(focusSel);
    const t = $('cx-title');
    if (keep) keep.focus({ preventScroll: true });
    else if (t && !keepType) t.focus({ preventScroll: true });
  }

  // ============================================
  // ONBOARDING (6 pasos)
  // ============================================
  const STEP_TITLES = {
    1: '¿Cuál es tu objetivo?', 2: '¿Cómo y dónde escalas?', 3: '¿Cuál es tu nivel?',
    4: '¿Cuál es tu grado objetivo?', 5: '¿Cuánto tiempo tienes?', 6: '¿Con qué material cuentas?'
  };
  const STEP_LEADS = {
    1: 'Elige lo que más quieres mejorar y, si quieres, hasta dos aspectos más.',
    2: 'Selecciona las opciones que practicas.',
    3: 'Así ajustaremos la intensidad y la progresión del plan.',
    4: 'Una aspiración personal, no una predicción de tu rendimiento.',
    5: 'Sé realista: así el plan será sostenible.',
    6: 'Solo te propondremos lo que puedas hacer con lo que marques.'
  };
  // Pasos que se recorren: el 4 (grado objetivo, solo roca) se omite si no escala en roca
  const flow = p => [1, 2, 3, 4, 5, 6].filter(n => n !== 4 || p.environment !== 'rocodromo');

  function gradeSelect(pr, key, label, opts) {
    const g = PR.gradesFor(profile, pr.env, pr.scale) || {};
    const list = PR.SCALES[pr.scale];
    const optional = opts && opts.optional;
    return `
      <label class="cx-field"><span class="pe-label">${esc(label)}</span>
        <select class="cx-select" data-grade="${pr.key}.${key}">
          <option value=""${g[key] ? '' : ' selected'}>${optional ? 'Sin indicar' : 'Elige un grado'}</option>
          ${list.map(x => `<option value="${esc(x)}"${g[key] === x ? ' selected' : ''}>${esc(x)}</option>`).join('')}
          <option value="unknown"${g[key] === 'unknown' ? ' selected' : ''}>No lo sé</option>
        </select></label>`;
  }

  function optList(items, current, attr, iconFn) {
    return `<div class="xl-opts" role="radiogroup">${items.map(o => `
      <button type="button" class="xl-opt${current === o.id ? ' is-on' : ''}" role="radio" aria-checked="${current === o.id}" data-${attr}="${o.id}">
        ${iconFn ? `<span class="xl-opt-icon">${iconFn(o.id) || ''}</span>` : ''}
        <span class="xl-opt-text"><b>${esc(o.label)}</b>${o.desc ? `<small>${esc(o.desc)}</small>` : ''}</span>
        <span class="xl-opt-check">${I.check}</span>
      </button>`).join('')}</div>`;
  }

  // Selector numérico: círculos (días) o tarjetas con cronómetro (minutos)
  function gridSeg(values, current, attr, unit, kind) {
    const cls = kind === 'time' ? 'cx-grid cx-grid--time' : 'cx-grid cx-grid--dots';
    return `<div class="${cls}" role="radiogroup" aria-labelledby="${attr === 'min' ? 'cx-min-label' : attr === 'days' ? 'cx-days-label' : 'cx-rock-label'}">${values.map(v => `<button type="button" class="xl-seg-btn${current === v ? ' is-on' : ''}" role="radio" aria-checked="${current === v}" data-${attr}="${v}">${kind === 'time' ? `<span class="cx-time-ic">${I.stopwatch}</span><b>${v}</b><small>min</small><span class="cx-badge">${I.check}</span>` : v}</button>`).join('')}</div>`;
  }

  function modTiles(current) {
    const tile = o => `<button type="button" class="cx-mod${current === o.id ? ' is-on' : ''}" role="radio" aria-checked="${current === o.id}" data-mod="${o.id}">
        <span class="cx-mod-art cx-mod-art--${esc(o.id)}" aria-hidden="true"></span>
        <span class="cx-mod-row"><span class="cx-mod-tx"><b>${esc(o.label)}</b><small>${esc(o.desc)}</small></span><span class="xl-opt-check">${I.check}</span></span>
      </button>`;
    const both = PR.MODALITY.filter(o => o.id === 'ambas'), two = PR.MODALITY.filter(o => o.id !== 'ambas');
    return `<div class="cx-mods" role="radiogroup" aria-labelledby="cx-mod-label">${two.map(tile).join('')}</div>${optList(both, current, 'mod', id => I.modality[id])}`;
  }

  function envTiles(current) {
    return `<div class="cx-tiles" role="radiogroup" aria-labelledby="cx-env-label">${PR.ENVIRONMENT.map(o => `
      <button type="button" class="cx-tile${current === o.id ? ' is-on' : ''}" role="radio" aria-checked="${current === o.id}" data-env="${o.id}">
        <span class="cx-tile-ic">${I.env[o.id]}</span><b>${esc(o.label)}</b><span class="cx-badge">${I.check}</span>
      </button>`).join('')}</div>`;
  }

  // Objetivos: principal (obligatorio) y hasta dos secundarios que no pueden repetir el principal
  function goalsBody(p) {
    const secondary = p.goalsSecondary || [];
    const name = id => PR.labelOf(PR.GOALS, id);
    const sel = p.goalPrimary ? `<div class="cx-sel" id="cx-sel" role="status" aria-live="polite">
        <div class="cx-sel-row"><span class="cx-sel-k">Principal</span><span class="cx-pill cx-pill--main">${esc(name(p.goalPrimary))}</span></div>
        <div class="cx-sel-row"><span class="cx-sel-k">Secundarios</span>${secondary.length
          ? secondary.map(id => `<button type="button" class="cx-pill" data-sec="${id}" aria-label="Quitar ${esc(name(id))}">${esc(name(id))}<span aria-hidden="true">${I.close}</span></button>`).join('')
          : '<span class="cx-sel-none">Ninguno</span>'}</div></div>` : '';
    return `${sel}
      <div class="pe-card"><h3 class="pe-label" id="cx-main-label">Objetivo principal</h3>
        <p class="pe-hint cx-sub">Lo que más quieres mejorar. Elige uno.</p>
        ${optList(PR.GOALS, p.goalPrimary, 'goal', id => I.goal[id])}</div>
      <div class="pe-card"><h3 class="pe-label" id="cx-sec-label">Objetivos secundarios <span class="cx-opt">(opcional, hasta 2)</span></h3>
        <p class="pe-hint cx-sub">Otros aspectos que también quieres trabajar.</p>
        <div class="xl-fchips" role="group" aria-labelledby="cx-sec-label">${PR.GOALS.map(g => {
          const isMain = g.id === p.goalPrimary, on = secondary.includes(g.id);
          return `<button type="button" class="xl-chip xl-chip--lg${on ? ' is-on' : ''}${isMain ? ' is-disabled' : ''}" aria-pressed="${on}"${isMain ? ' aria-disabled="true" data-sec-main="1" title="Ya es tu objetivo principal"' : ` data-sec="${g.id}"`}>${esc(g.label)}</button>`;
        }).join('')}</div>
        ${p.goalPrimary ? '<p class="pe-hint">El objetivo principal no puede ser también secundario.</p>' : ''}</div>`;
  }

  function gradeCards(p, withTarget) {
    return PR.practices(p).filter(x => !withTarget || x.target).map(pr => `
      <div class="pe-card cx-group">
        <h3 class="pe-label">${esc(pr.label)} <span class="cx-opt">(${esc(PR.SCALE_NAMES[pr.scale].replace(/^Escala /, '').replace(/ \(.*\)/, ''))})</span></h3>
        ${withTarget
          ? gradeSelect(pr, 'target', 'Grado objetivo')
          : `${gradeSelect(pr, 'usualFrom', 'Grado habitual (desde)')}${gradeSelect(pr, 'usualTo', 'Grado habitual (hasta)', { optional: true })}${gradeSelect(pr, 'max', 'Máximo encadenado')}`}
      </div>`).join('');
  }

  // Atajo de los pasos 2 y 3: rellena modalidad, entorno, experiencia y grados con el registro de ascensos (syncFromAscents)
  // Un solo botón: rellena todo de una vez y deja «Deshacer».
  function syncCard() {
    if (!uid) return '';
    const s = view.sync || {};
    const btn = (act, label, ghost) => `<button type="button" class="cx-sync-btn${ghost ? ' cx-sync-btn--ghost' : ''}" data-cx="${act}">${label}</button>`;
    let title = '¿Usamos tu registro de ascensos?', note = s.note, actions;
    if (s.busy) {
      title = 'Leyendo tu registro de ascensos…';
      actions = '<button type="button" class="cx-sync-btn" disabled>Leyendo…</button>';
    } else if (s.undo) {
      title = 'Rellenado con tu registro de ascensos';
      actions = btn('sync-undo', 'Deshacer', true);
    } else {
      actions = btn('sync', 'Usar mis ascensos');
    }
    return `<div class="pe-card cx-sync">${I.logbook}
      <div class="cx-sync-text"><b>${title}</b><small id="cx-sync-note" aria-live="polite"${note ? '' : ' hidden'}>${esc(note || '')}</small></div>
      <div class="cx-sync-actions">${actions}</div></div>`;
  }

  function stepBody(step) {
    const p = profile;
    if (step === 1) return goalsBody(p);
    if (step === 2) {
      let out = `${syncCard()}<div class="pe-card cx-group"><h3 class="pe-label cx-cap" id="cx-mod-label">¿Qué escalas?</h3>${modTiles(p.modality)}</div>
        <div class="pe-card cx-group"><h3 class="pe-label cx-cap" id="cx-env-label">¿Dónde sueles escalar?</h3>${envTiles(p.environment)}</div>`;
      if (PR.asksRock(p)) {
        out += `<div class="pe-card cx-group" id="cx-rock-card"><h3 class="pe-label" id="cx-rock-label">¿Cuántos días a la semana escalas en roca?</h3>${gridSeg([1, 2, 3, 4, 5, 6, 7], p.rockFrequency, 'rock')}
          <div class="pe-divider" aria-hidden="true"></div>
          <h3 class="pe-label" id="cx-prio-label">¿Qué quieres priorizar? <span class="cx-opt">(opcional)</span></h3>
          <div class="xl-fchips" role="radiogroup" aria-labelledby="cx-prio-label">${PR.ROCK_PRIORITY.map(o => `<button type="button" class="xl-chip xl-chip--lg${p.rockPriority === o.id ? ' is-on' : ''}" role="radio" aria-checked="${p.rockPriority === o.id}" data-prio="${o.id}">${esc(o.label)}</button>`).join('')}</div></div>`;
      }
      return out;
    }
    if (step === 3) {
      const cards = gradeCards(p, false);
      return `${syncCard()}<div class="pe-card"><h3 class="pe-label" id="cx-exp-label">¿Cuánto tiempo llevas escalando?</h3>
          ${optList(PR.EXPERIENCE, p.experience, 'exp', id => I.exp[id])}</div>
        ${cards}${cards ? '<p class="pe-hint">El grado habitual es con el que escalas con regularidad; el máximo es el más difícil que has encadenado. Los grados de roca y de rocódromo no son comparables, así que se piden por separado y Roka nunca los convierte.</p>' : ''}`;
    }
    if (step === 4) {
      return `${gradeCards(p, true)}<p class="pe-hint">Solo pedimos el grado objetivo en roca. Es una aspiración personal, no una predicción de tu rendimiento, y puedes cambiarla cuando quieras.</p>`;
    }
    if (step === 5) {
      return `<div class="pe-card">
        <h3 class="pe-label" id="cx-days-label">¿Cuántos días tienes disponibles para escalar a la semana?</h3>${gridSeg([1, 2, 3, 4, 5, 6, 7], p.daysPerWeek, 'days')}
        <p class="pe-hint">Cuenta los días en que podrías escalar, no los de entrenamiento complementario: Roka decide aparte cuánto entrenar fuera de la pared.</p>
        <div class="pe-divider" aria-hidden="true"></div>
        <h3 class="pe-label" id="cx-min-label">Duración de cada sesión</h3>${gridSeg(PR.MINUTES, p.minutesPerSession, 'min', '', 'time')}
        <p class="pe-hint">Podrás ajustarlo después. Sirve para proponerte entrenamientos que quepan en tu semana.</p></div>`;
    }
    const eq = p.equipment || [];
    return `<div class="pe-card"><div class="xl-fchips" role="group" aria-label="Material disponible">${PR.EQUIPMENT.map(o => `
      <button type="button" class="xl-chip xl-chip--lg${eq.includes(o.id) ? ' is-on' : ''}" aria-pressed="${eq.includes(o.id)}" data-eq="${o.id}">${esc(o.label)}</button>`).join('')}</div>
      ${eq.includes('otro') ? `<label class="cx-field"><span class="pe-label">¿Qué otro material?</span><input type="text" class="cx-input" id="cx-other" maxlength="60" value="${esc(p.equipmentOther || '')}" autocomplete="off"></label>` : ''}
      <p class="pe-hint">Solo se te propondrá lo que puedas hacer con lo que marques. El peso corporal siempre cuenta.</p></div>`;
  }

  function wizardScreen() {
    const editing = !!view.steps;
    const list = editing ? view.steps : flow(profile);
    const ask = askMental();
    const total = list.length + (ask ? 1 : 0);
    const pos = Math.max(1, list.indexOf(view.step) + 1);
    const last = pos === total;
    const ok = PR.stepIsValid(view.step, profile);
    return shell({
      wz: true, pos, total, lead: STEP_LEADS[view.step],
      title: STEP_TITLES[view.step],
      sub: editing ? `Editar perfil · ${pos} de ${total}` : `Paso ${pos} de ${total}`,
      backLabel: pos === 1 ? 'Cerrar' : 'Paso anterior',
      skip: (editing || view.adjust) ? '' : 'Saltar',
      body: stepBody(view.step),
      footer: `<button type="button" class="pe-save-btn pe-save-btn--wide" id="cx-next" data-cx="next"${ok ? '' : ' disabled'}><span>${last ? (editing ? 'Guardar' : 'Terminar') : 'Siguiente'}</span></button>`
    });
  }

  function refreshNext() {
    const b = $('cx-next');
    if (b && view && view.type === 'wizard') b.disabled = !PR.stepIsValid(view.step, profile);
  }

  function setGrade(path, value) {
    const [env, scale, key] = path.split('.');
    PR.setGradeFor(profile, env, scale, key, value);
  }

  // Lee los ascensos del usuario y rellena lo que se puede deducir (PR.fromAscents). Modalidad, entorno y experiencia solo si están
  // sin responder (el registro puede ser más corto que su trayectoria); los grados de cada modalidad que practica se sustituyen.
  // Campos que puede tocar el relleno (y que «Deshacer» devuelve a como estaban)
  const SYNC_FIELDS = ['modality', 'environment', 'experience', 'grades', 'gradesGym', 'rockFrequency', 'rockPriority'];
  function syncUndo() {
    const s = view && view.sync;
    if (!s || !s.undo || !profile) return;
    const hadRock = PR.asksRock(profile);
    SYNC_FIELDS.forEach(k => { if (k in s.undo) profile[k] = JSON.parse(JSON.stringify(s.undo[k])); else delete profile[k]; });
    gymWrite();
    view.sync = { note: 'Hemos dejado tus respuestas como estaban.' };
    render('[data-cx="sync"]');
    refreshNext();
    if (hadRock !== PR.asksRock(profile) && PR.asksRock(profile)) revealRock();
    toast('Cambios deshechos', 'info');
  }
  async function syncFromAscents() {
    const v = view;
    if (!uid || !profile || !v || v.type !== 'wizard' || (v.sync && v.sync.busy)) return;
    v.sync = { busy: true }; render('#cx-sync-note');
    let list;
    try {
      const snap = await withTimeout(firebase.firestore().collection('ascents').where('userId', '==', uid).get(), 12000);
      list = snap.docs.map(d => d.data());
    } catch (e) {
      console.error('Ascensos para el perfil:', e);
      v.sync = { note: 'No se han podido leer tus ascensos. Comprueba la conexión e inténtalo de nuevo.' };
      if (view === v) render('[data-cx="sync"]');
      return;
    }
    if (view !== v) return;
    const r = PR.fromAscents(list);
    if (!r.sends) { v.sync = { note: 'Todavía no tienes ascensos encadenados con grado. Rellena estos datos a mano.' }; render('[data-cx="sync"]'); return; }
    const hadRock = PR.asksRock(profile);
    const undo = {};
    SYNC_FIELDS.forEach(k => { if (profile[k] !== undefined) undo[k] = JSON.parse(JSON.stringify(profile[k])); });
    // Rellena todo con el registro: qué escala (vía, bloque), dónde (roca, rocódromo) y los grados de cada una. Solo la experiencia
    // respeta lo ya respondido (el registro puede ser más corto que su trayectoria). «Deshacer» lo devuelve todo.
    if (r.modality) profile.modality = r.modality;
    if (r.environment && r.environment !== profile.environment) {
      PR.withEnvironment(profile, r.environment);
      if (r.environment !== 'ambos') { delete profile.rockFrequency; delete profile.rockPriority; }
    }
    if (!profile.experience && r.experience) profile.experience = r.experience;
    const none = [];
    PR.practices(profile).forEach(pr => {
      const g = r.grades[pr.key];
      if (!g) { none.push(pr.label.toLowerCase()); return; }
      ['usualFrom', 'usualTo', 'max'].forEach(k => PR.setGradeFor(profile, pr.env, pr.scale, k, g[k] || ''));
    });
    const n = r.sends === 1 ? '1 ascenso' : `${r.sends} ascensos`;
    const hint = v.step === 3 ? '' : ' Los grados los verás en el paso «Nivel».';
    v.sync = { undo, note: `Calculado con ${n}.${hint}${none.length ? ` Sin datos de ${none.join(' ni ')}: elígelo a mano.` : ' Revisa que todo esté bien.'}` };
    render('[data-cx="sync-undo"]');
    if (!hadRock && PR.asksRock(profile)) revealRock();
    toast('Datos rellenados con tus ascensos', 'success');
  }

  // Al elegir «Ambos» aparecen las preguntas de roca debajo: la tarjeta entra con fundido y la pantalla baja suavemente hasta ella
  function revealRock() {
    const card = $('cx-rock-card'), sc = $('cx-scroll');
    if (!card || !sc) return;
    if (!reduceMotion()) card.classList.add('cx-rock-in');
    setTimeout(() => {
      const top = sc.scrollTop + card.getBoundingClientRect().top - sc.getBoundingClientRect().top - 12;
      try { sc.scrollTo({ top, behavior: reduceMotion() ? 'auto' : 'smooth' }); } catch (_) { sc.scrollTop = top; }
    }, reduceMotion() ? 0 : 220);
  }

  function onWizardClick(e) {
    const el = e.target.closest('[data-sec-main],[data-goal],[data-sec],[data-exp],[data-days],[data-min],[data-mod],[data-env],[data-rock],[data-prio],[data-eq]');
    if (!el) return false;
    const d = el.dataset;
    const hadRock = profile ? PR.asksRock(profile) : false;
    if (d.secMain) { toast('Ya es tu objetivo principal', 'info'); return true; }
    if (d.goal) { profile.goalPrimary = d.goal; profile.goalsSecondary = (profile.goalsSecondary || []).filter(x => x !== d.goal); if (!profile.goalsSecondary.length) delete profile.goalsSecondary; }
    else if (d.sec) {
      const cur = profile.goalsSecondary || [];
      const next = cur.includes(d.sec) ? cur.filter(x => x !== d.sec) : (cur.length < 2 ? cur.concat(d.sec) : cur);
      if (next.length === cur.length && !cur.includes(d.sec)) toast('Máximo dos objetivos secundarios', 'info');
      if (next.length) profile.goalsSecondary = next; else delete profile.goalsSecondary;
    }
    else if (d.exp) profile.experience = d.exp;
    else if (d.days) profile.daysPerWeek = parseInt(d.days, 10);
    else if (d.min) profile.minutesPerSession = parseInt(d.min, 10);
    else if (d.mod) profile.modality = d.mod;
    else if (d.env) {
      PR.withEnvironment(profile, d.env);           // los grados de cada entorno se conservan en su entorno
      if (d.env !== 'ambos') { delete profile.rockFrequency; delete profile.rockPriority; }
    }
    else if (d.rock) profile.rockFrequency = parseInt(d.rock, 10);
    else if (d.prio) profile.rockPriority = profile.rockPriority === d.prio ? undefined : d.prio;
    else if (d.eq) {
      let eq = profile.equipment || [];
      if (d.eq === 'ninguno') eq = eq.includes('ninguno') ? [] : ['ninguno'];
      else {
        eq = eq.filter(x => x !== 'ninguno');
        eq = eq.includes(d.eq) ? eq.filter(x => x !== d.eq) : eq.concat(d.eq);
      }
      if (eq.length) profile.equipment = eq; else delete profile.equipment;
      if (!eq.includes('otro')) delete profile.equipmentOther;
    }
    if (profile.rockPriority === undefined) delete profile.rockPriority;
    const attr = Object.keys(d)[0];
    render(`[data-${attr.replace(/[A-Z]/g, c => '-' + c.toLowerCase())}="${d[attr]}"]`);
    if (d.env && !hadRock && PR.asksRock(profile)) revealRock();
    return true;
  }

  // 2-4) breve transición de preparación y, después, el recomendador (el mismo de «Para ti», con sus filtros de seguridad)
  function goPreparing() {
    const token = view = { type: 'preparing', _prog: 100 }; render();
    setTimeout(() => { if (view === token) { view = { type: 'ready' }; render(); } }, reduceMotion() ? 250 : 1900);
  }

  // Última pantalla del cuestionario físico: ¿incluir entrenamiento mental? (no se guarda nada si responde que no)
  const askMental = () => ENABLED() && !!view && view.type === 'wizard' && !view.steps && !view.adjust && !PR.mentalAnswered(mental);
  function mentalAskScreen() {
    const total = flow(profile).length + 1, pick = view.pick;
    const card = (id, title, text, icon) => `<button type="button" class="xl-opt cx-ask${pick === id ? ' is-on' : ''}" role="radio" aria-checked="${pick === id}" data-mental-ask="${id}">
        <span class="xl-opt-icon">${icon}</span><span class="xl-opt-text"><b>${title}</b><small>${text}</small></span><span class="xl-opt-check">${I.check}</span></button>`;
    return wzShell({
      pos: total, total, sub: `Paso ${total} de ${total}`, skip: 'Saltar', backLabel: 'Paso anterior',
      title: '¿Quieres incluir entrenamiento mental?',
      lead: 'La escalada no es solo fuerza y técnica. También podemos ayudarte a trabajar la confianza, la concentración y la gestión del miedo.',
      body: `<div class="xl-opts" role="radiogroup" aria-label="Entrenamiento mental">
          ${card('yes', 'Sí, incluirlo', 'Quiero trabajar también mi preparación psicológica.', BRAIN)}
          ${card('no', 'No por ahora', 'Prefiero centrarme inicialmente en el entrenamiento físico.', svg('<path d="M6.5 6.5v11M17.5 6.5v11M3 9.5v5M21 9.5v5M6.5 12h11"/>', 26))}</div>
        <p class="cx-ask-note">${svg('<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/>', 20)}<span>Siempre podrás activar el entrenamiento mental más adelante desde tu plan.</span></p>
        <p class="pe-hint">Si lo incluyes, tus respuestas son privadas: solo las ves tú. Esto es contenido educativo y deportivo, no sustituye apoyo profesional.</p>`,
      footer: `<button type="button" class="pe-save-btn pe-save-btn--wide" id="cx-next" data-cx="next"${pick ? '' : ' disabled'}><span>${pick === 'yes' ? 'Continuar' : 'Crear mi plan'}</span></button>`
    });
  }

  async function wizardNext() {
    if (!PR.stepIsValid(view.step, profile)) return;
    const editing = !!view.steps;
    const lastEdit = editing && view.step === view.steps[view.steps.length - 1];
    const fl = flow(profile);
    const lastStep = !editing && view.step === fl[fl.length - 1];
    profile = Object.assign(PR.normalizeProfile(profile), { completedAtMs: profile.completedAtMs });
    if (editing) {
      // Guardar la edición no cambia el estado del perfil; si estaba completo, sigue completo
      if (profile.status !== 'completed') profile.step = Math.max(profile.step || 1, view.step);
      // Un cambio puede dejar el perfil incompleto (p. ej. pasar de solo deportiva a bloque): se pide lo que falta
      if (lastEdit && profile.status === 'completed' && !PR.isComplete(profile)) {
        profile.status = 'in_progress'; profile.step = PR.firstIncompleteStep(profile);
        persist('profile'); toast('Falta un dato', 'info', { detail: 'Completa lo que falta para terminar el perfil.' });
        openWizard(profile.step); return;
      }
      persist('profile');
      if (lastEdit) { view = { type: 'hub' }; render(); toast('Cambios guardados', 'success'); return; }
      view.step = view.steps[view.steps.indexOf(view.step) + 1];
      render(); return;
    }
    if (lastStep) {
      profile.status = 'completed'; profile.step = PR.STEPS; profile.completedAtMs = Date.now();
      persist('profile');                              // 1) se guarda el perfil
      // Antes del plan: tests de nivel (train-tests.js) y, después, se ofrece (sin obligar) el entrenamiento mental
      const wantsMental = askMental();
      if (window.KruxTests) { openTests('assistant', wantsMental); return; }
      if (wantsMental) { view = { type: 'mental-ask', pick: null }; render(); return; }
      goPreparing();
      return;
    }
    const nx = fl[fl.indexOf(view.step) + 1] || view.step + 1;
    if (!view.adjust) { profile.status = 'in_progress'; profile.step = nx; }   // al ajustar, el perfil sigue completo
    persist('profile');
    view.step = nx;
    render();
  }

  function wizardBack() {
    if (view.steps) {
      const i = view.steps.indexOf(view.step);
      if (i > 0) { view.step = view.steps[i - 1]; render(); } else { view = { type: 'hub' }; render(); }
      return;
    }
    const fl = flow(profile), i = fl.indexOf(view.step);
    if (i > 0) { view.step = fl[i - 1]; render(); return; }
    if (view.adjust && view.entry) { closeModal(); return; }
    if (view.adjust) { view = { type: 'ready' }; render(); return; }
    saveDraftAndClose();
  }

  // Cerrar a mitad: lo respondido ya está guardado (guardado progresivo); queda «en curso»
  function saveDraftAndClose() {
    if (profile && profile.status !== 'completed') { profile = Object.assign(PR.normalizeProfile(profile), { status: 'in_progress' }); persist('profile'); }
    closeModal();
  }

  // ============================================
  // RESUMEN
  // ============================================
  // Tarjeta resumida de una recomendación (Entrena y fin del onboarding): qué hacer de un vistazo. El porqué y el cómo, en su ficha.
  const libCat = () => { const l = window.KruxLibrary; return l && l.catalog ? l.catalog() : null; };
  const BRAIN = svg('<path d="M9.5 3.5a3 3 0 0 0-3 3 3 3 0 0 0-2.5 4.4A3.2 3.2 0 0 0 5.5 17a3 3 0 0 0 4 3.2V3.9a3 3 0 0 0 0-.4z"/><path d="M14.5 3.5a3 3 0 0 1 3 3 3 3 0 0 1 2.5 4.4 3.2 3.2 0 0 1-1.5 6.1 3 3 0 0 1-4 3.2V3.9"/>', 26);
  const CHEV = svg('<polyline points="9 18 15 12 9 6"/>', 20);
  function focusIcon(focus, size) {
    if (focus === 'mental') return BRAIN;
    const l = window.KruxLibrary, cat = focus === 'recuperacion' ? 'movilidad' : focus;
    return l && l.categoryIcon ? l.categoryIcon(cat, size || 26) : '';
  }
  const recFocus = i => (i.kind === 'mental' ? 'mental' : (i.soft ? 'recuperacion' : i.focus || 'general'));
  const recMeta = i => [`~${i.minutes} min`, i.kind === 'mental' ? '' : `Dificultad ${i.level.toLowerCase()}`, i.kind === 'mental' ? i.demand : `Exigencia ${i.demand.toLowerCase()}`].filter(Boolean);
  function recCard(i, o) {
    o = o || {};
    const f = recFocus(i);
    const act = i.kind === 'mental' ? `data-rec="${esc(i.id)}"` : `data-rec-open="${esc(i.id)}"`;
    return `<button type="button" class="cx-rec${i.soft ? ' is-soft' : ''}${o.featured ? ' is-featured' : ''}" data-rec-id="${esc(i.id)}" ${act} aria-label="${esc(`${i.title}. ${recMeta(i).join(', ')}. ${i.kind === 'mental' ? 'Abrir práctica' : 'Ver entrenamiento'}`)}">
      <span class="cx-rec-art cx-art--${esc(f)}" aria-hidden="true">${focusIcon(f, 28)}</span>
      <span class="cx-rec-body">
        ${o.featured ? '<span class="cx-rec-badge">Tu primer entrenamiento</span>' : ''}
        <b class="cx-rec-title">${esc(i.title)}</b>
        <span class="cx-rec-meta">${esc(recMeta(i).join(' · '))}</span>
        ${i.objective.toLowerCase() !== i.title.toLowerCase() ? `<small class="cx-rec-obj">${esc(i.objective)}</small>` : ''}
      </span>
      <span class="cx-rec-chev" aria-hidden="true">${CHEV}</span>
    </button>`;
  }

  // ============================================
  // FICHA DE UN ENTRENAMIENTO (Resumen · Ejercicios · Consejos)
  // ============================================
  // Bloques de la sesión según sus ejercicios: la movilidad del principio es el calentamiento y la del final, la vuelta a la calma
  // Sesiones por bloques (KruxRecommender: campo block de cada ejercicio) → sus cuatro partes. Sesiones sin block (planes
  // antiguos o hechos a mano): se deduce el calentamiento y la vuelta a la calma por los ejercicios de movilidad de los extremos.
  const BLOCK_PARTS = [['calentamiento', 'warm', 'Calentamiento'], ['fisico', 'main', 'Bloque físico'], ['escalada', 'wall', 'Bloque de escalada'], ['calma', 'cool', 'Vuelta a la calma']];
  const KIND_MAIN = { movilidad: 'Movilidad', flexibilidad: 'Flexibilidad', gimnasio: 'Gimnasio' };
  function sessionBlocks(exs, kind) {
    if (exs.length && exs.every(e => BLOCK_PARTS.some(p => p[0] === e.block))) {
      return BLOCK_PARTS.map(([id, key, name]) => ({ key, name: key === 'main' && KIND_MAIN[kind] ? KIND_MAIN[kind] : name, items: exs.filter(e => e.block === id) })).filter(x => x.items.length);
    }
    const cat = libCat();
    const catEx = it => { const g = window.KruxGuide ? window.KruxGuide.idFor(it) : null; return cat && g ? cat.byId.get(g) : null; };
    const mob = it => { const ex = catEx(it); return !!ex && ex.categoryIds.includes('movilidad'); };
    let a = 0; while (a < exs.length - 1 && mob(exs[a])) a++;
    let b = exs.length; while (b > a + 1 && mob(exs[b - 1])) b--;
    return [
      { key: 'warm', name: 'Calentamiento', items: exs.slice(0, a) },
      { key: 'main', name: 'Bloque principal', items: exs.slice(a, b) },
      { key: 'cool', name: 'Vuelta a la calma', items: exs.slice(b) }
    ].filter(x => x.items.length);
  }
  const BLOCK_ICON = {
    warm: svg('<circle cx="12" cy="13.5" r="7"/><path d="M12 10v3.5l2 1.5M9.5 3h5M12 3v3.5"/>', 22),
    main: svg('<path d="M6.5 6.5v11M17.5 6.5v11M3 9.5v5M21 9.5v5M6.5 12h11"/>', 22),
    wall: svg('<path d="m3 20 6-11 4 6 3-4 5 9z"/>', 22),
    cool: svg('<circle cx="13" cy="4.5" r="1.8"/><path d="M7 21l3-6 3 2v4M10 15l1-5 4 3 3-1M11 10l-3 1-2 3"/>', 22)
  };
  const minutesOf = items => { const X = window.KruxExercises; return X && X.estimateMinutes ? X.estimateMinutes(items, libCat()) : 0; };
  const workOf = ex => (typeof trFmtWork === 'function' ? trFmtWork(ex) : `${ex.sets} series`);
  const durOf = sec => (typeof trFmtDuration === 'function' ? trFmtDuration(sec) : `${sec} s`);

  // Foto del catálogo (solo si la ficha tiene una registrada y verificada); sin foto queda la imagen de la categoría
  function exImgStyle(id) {
    const L = window.KruxLibrary, u = L && L.thumbFor ? L.thumbFor(id) : '';
    return u ? ` style="--ex-img:url('${esc(u)}')"` : '';
  }

  function exCard(ex) {
    const cat = libCat(), gid = window.KruxGuide ? window.KruxGuide.idFor(ex) : null, c = cat && gid ? cat.byId.get(gid) : null;
    const parts = [workOf(ex), ex.weight > 0 ? `+${ex.weight} kg` : ''].filter(Boolean).join(' · ');
    const inner = `<span class="cx-ex-art cx-art--${esc(c ? c.primaryCategoryId : 'general')}"${gid ? exImgStyle(gid) : ''} aria-hidden="true">${focusIcon(c ? c.primaryCategoryId : 'general', 24)}</span>
      <span class="cx-ex-body"><b>${esc(ex.name)}</b><span class="cx-ex-spec">${esc(parts)}</span>${ex.restSec ? `<small>Descanso ${esc(durOf(ex.restSec))}</small>` : ''}</span>
      ${gid ? `<span class="cx-ex-how">Cómo hacerlo</span>` : ''}`;
    return gid
      ? `<button type="button" class="cx-ex" data-guide="${esc(gid)}" aria-label="${esc(`${ex.name}. ${parts}${ex.restSec ? `, descanso ${durOf(ex.restSec)}` : ''}. Ver instrucciones`)}">${inner}</button>`
      : `<div class="cx-ex">${inner}</div>`;
  }

  function openRec(id, from) {
    const i = recs && recs.items.find(x => x.id === id);
    if (!i || i.kind !== 'session') return;
    view = { type: 'rec', id, tab: 'resumen', from: from || 'card' };
    render();
    if (from !== 'summary') openModal();
  }

  // Ficha de una sesión del plan activo: misma pantalla que las recomendaciones, con los ejercicios reales del plan
  function planPseudoRec(sess, plan) {
    const cat = libCat(), G = window.KruxGuide;
    const exs = sess.exercises || [];
    const cx = exs.map(it => { const g = G ? G.idFor(it) : null; return cat && g ? cat.byId.get(g) : null; }).filter(Boolean);
    const count = {};
    cx.forEach(e => { if (e.primaryCategoryId !== 'movilidad') count[e.primaryCategoryId] = (count[e.primaryCategoryId] || 0) + 1; });
    const focus = Object.keys(count).sort((a, b) => count[b] - count[a])[0] || (cx[0] && cx[0].primaryCategoryId) || 'general';
    const fc = cat && cat.catById ? cat.catById.get(focus) : null, X = window.KruxExercises;
    const lvl = cx.length ? Math.max(...cx.map(e => e.technicalLevel)) : 0, dem = cx.length ? Math.max(...cx.map(e => e.physicalDemand)) : 0;
    const eq = [...new Set(cx.flatMap(e => (e.equipment && e.equipment.required) || []))].filter(id => id !== 'peso-corporal').map(id => (cat.eqById.get(id) || { name: id }).name.toLowerCase());
    const DAYS = { L: 'lunes', M: 'martes', X: 'miércoles', J: 'jueves', V: 'viernes', S: 'sábado', D: 'domingo' };
    return {
      pseudo: true, kind: 'session', id: 'plan-' + (sess.id || sess.name), focus, title: sess.name, objective: fc ? fc.name : (plan.name || 'Sesión'),
      minutes: typeof trEstimateMinutes === 'function' ? trEstimateMinutes(exs) : 0, level: X && lvl ? X.LEVEL_LABELS[lvl] : '', demand: X && dem ? X.DEMAND_LABELS[dem] : '',
      equipment: eq, reason: '', safety: null, soft: false, practice: null, dayName: DAYS[sess.day] || '',
      session: { name: sess.name, exercises: exs, kind: sess.kind }, _sess: sess, _plan: plan
    };
  }
  function openPlanSession(sessId) {
    const plan = window.kruxActivePlan;
    const sess = plan && (plan.sessions || []).find(x => (x.id || x.name) === sessId);
    if (!sess) return;
    view = { type: 'rec', id: 'plan-' + sessId, pseudo: planPseudoRec(sess, plan), tab: 'resumen', from: 'plan' };
    render(); openModal();
  }
  function startPlanSession() {
    const i = view && view.pseudo; if (!i) return;
    if (window.KruxTrainSession && window.KruxTrainSession.isRunning()) { toast('Ya tienes un entrenamiento abierto', 'info'); return; }
    const plan = i._plan, sess = i._sess;
    closeModal(true);
    // Mismo flujo que «Comenzar entrenamiento» de Entrena (app_3.js): el registro lo gestiona el módulo de sesión
    window.kruxTrainData = { name: sess.name, exercises: sess.exercises, demo: false, planId: plan.id || null, planName: plan.name || '', planRevision: plan.revision || null, planSessionId: sess.id || null };
    if (typeof window.openActiveSession === 'function') window.openActiveSession();
  }

  function recScreen() {
    const i = view.pseudo || (recs && recs.items.find(x => x.id === view.id));
    if (!i) return shell({ title: 'Entrenamiento', close: true, body: '<div class="pe-card"><p class="xl-text">Esta propuesta ya no está disponible.</p></div>' });
    const exs = i.session.exercises, blocks = sessionBlocks(exs, i.session.kind), tab = view.tab;
    const practice = i.practice && profile ? (PR.practices(profile).find(p => p.key === i.practice) || {}).label : '';
    const tabs = [['resumen', 'Resumen'], ['ejercicios', 'Ejercicios'], ['consejos', 'Consejos']];
    let body = '';
    if (tab === 'resumen') {
      const eq = i.equipment.length ? i.equipment.join(', ') : 'Sin material';
      const facts = [['Duración', `~${i.minutes} min`], i.level ? ['Dificultad', i.level] : null, i.demand ? ['Exigencia', i.demand] : null, practice ? ['Modalidad', practice] : null, ['Material', eq.charAt(0).toUpperCase() + eq.slice(1)]].filter(Boolean);
      const cat = libCat(), fc = cat && cat.catById ? cat.catById.get(i.focus) : null;
      const main = blocks.find(b => b.key === 'main') || blocks.find(b => b.key === 'wall');
      body = `<div class="cx-d-card cx-d-goal"><span class="cx-d-goal-ic">${svg('<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.2"/>', 26)}</span>
          <div><b>Objetivo</b><p>${esc(i.objective)}${fc && fc.description ? ` · ${esc(fc.description)}` : ''}${i.soft ? ' · sesión suave para recuperar' : ''}</p></div></div>
        <ul class="cx-d-facts">${facts.map(f => `<li><span>${esc(f[0])}</span><b>${esc(f[1])}</b></li>`).join('')}</ul>
        <section class="cx-d-card"><h3 class="cx-d-h">Estructura de la sesión</h3>
          <ul class="cx-blocks">${blocks.map(b => `<li class="cx-block cx-block--${b.key}"><span class="cx-block-ic">${BLOCK_ICON[b.key]}</span><b>${esc(b.name)}</b><span>~${minutesOf(b.items)} min</span></li>`).join('')}</ul></section>
        ${main ? `<section class="cx-d-card"><h3 class="cx-d-h">${main.key === 'main' && blocks.some(b => b.key === 'wall') ? 'Bloque físico' : main.key === 'main' && KIND_MAIN[i.session.kind] ? main.name : 'Ejercicios principales'}</h3><div class="cx-ex-list">${main.items.map(exCard).join('')}</div></section>` : ''}`;
    } else if (tab === 'ejercicios') {
      body = blocks.map(b => `<section class="cx-d-sec"><h3 class="cx-d-h">${esc(b.name)} <span>· ~${minutesOf(b.items)} min</span></h3><div class="cx-ex-list">${b.items.map(exCard).join('')}</div></section>`).join('')
        + '<p class="cx-d-foot">Pulsa un ejercicio para ver cómo se hace. La prescripción es la base del catálogo: subir la carga es decisión tuya.</p>';
    } else {
      const why = (i.reason || '').split('. ').map((t, k, a) => (k < a.length - 1 ? t + '.' : t)).filter(Boolean);
      const notes = i.pseudo ? exs.filter(e => e.notes || e.rpeTarget) : [];
      body = (why.length ? `<section class="cx-d-card"><h3 class="cx-d-h">Por qué te lo recomendamos</h3><ul class="cx-d-list">${why.map(t => `<li>${esc(t)}</li>`).join('')}</ul></section>` : '')
        + (notes.length ? `<section class="cx-d-card"><h3 class="cx-d-h">Notas de tu plan</h3><ul class="cx-d-list">${notes.map(e => `<li><b>${esc(e.name)}</b>${e.rpeTarget ? ` · RPE ${esc(e.rpeTarget)}` : ''}${e.notes ? `: ${esc(e.notes)}` : ''}</li>`).join('')}</ul></section>` : '')
        + (i.safety ? `<section class="cx-d-card cx-d-safe cx-rec-safety--${esc(i.safety.state)}"><h3 class="cx-d-h">Seguridad</h3><p>${esc(i.safety.text)}</p></section>` : '')
        + (!i.pseudo && recs && recs.note ? `<section class="cx-d-card"><h3 class="cx-d-h">Sobre estas propuestas</h3><p>${esc(recs.note)}</p></section>` : '');
      if (!body) body = '<section class="cx-d-card"><p>Esta sesión no tiene consejos propios. Pulsa un ejercicio en la pestaña Ejercicios para ver cómo se hace.</p></section>';
    }
    return `
      <div class="pe-screen xl-screen cx-d">
        <div class="xl-scroll cx-d-scroll" id="cx-scroll">
          <header class="cx-d-hero cx-art--${esc(recFocus(i))}">
            <button type="button" class="cx-d-back" data-cx="back" aria-label="${view.from === 'summary' ? 'Volver a las propuestas' : 'Volver a Entrena'}">${I.back}</button>
            <div class="cx-d-hero-tx">
              <p class="cx-d-kicker">${i.pseudo ? (i.dayName ? 'Tu plan · ' + esc(i.dayName) : 'Sesión de tu plan') : i.soft ? 'Recuperación' : 'Recomendado para ti'}</p>
              <h2 class="cx-d-title" id="cx-title" tabindex="-1">${esc(i.title)}</h2>
              <p class="cx-d-meta"><span>${BLOCK_ICON.warm} ~${i.minutes} min</span>${i.demand ? `<span>${svg('<path d="M5 20v-5M12 20v-9M19 20V5"/>', 20)} Exigencia ${esc(i.demand.toLowerCase())}</span>` : ''}</p>
            </div>
          </header>
          <div class="cx-d-tabs" role="tablist" aria-label="Secciones del entrenamiento">${tabs.map(t => `<button type="button" role="tab" class="cx-d-tab${tab === t[0] ? ' is-on' : ''}" aria-selected="${tab === t[0]}" data-cx-tab="${t[0]}">${t[1]}</button>`).join('')}</div>
          <div class="cx-d-body" role="tabpanel">${body}</div>
        </div>
        <div class="xl-pickbar cx-pickbar cx-d-foot-bar"><button type="button" class="pe-save-btn pe-save-btn--wide cx-d-start" ${i.pseudo ? 'data-plan-start="1"' : `data-rec="${esc(i.id)}"`}>${svg('<path d="M7 4.5v15l12-7.5z" fill="currentColor" stroke="none"/>', 18)}<span>Comenzar sesión</span></button></div>
      </div>`;
  }

  function preparingScreen() {
    const steps = ['Revisando tu perfil', 'Leyendo tus tests', 'Eligiendo los ejercicios'];
    return shell({
      title: 'Preparando tu entrenamiento', close: true, backLabel: 'Cerrar',
      body: `<div class="cx-prep" role="status" aria-live="polite">
        <div class="cx-prep-orb" aria-hidden="true"><span></span><span></span>${svg('<path d="m3 20 6-11 4 6 3-4 5 9z"/>', 34)}</div>
        <p class="cx-prep-title">Estamos preparando un entrenamiento para ti</p>
        <ul class="cx-prep-steps">${steps.map((t, i) => `<li style="--i:${i}">${esc(t)}</li>`).join('')}</ul></div>`
    });
  }

  // ============================================
  // PLAN LISTO
  // ============================================
  // Entre la preparación y las propuestas: resume lo que el usuario ha respondido (datos reales del perfil)
  function readyScreen() {
    const p = profile, total = flow(p).length;
    const names = [p.goalPrimary].concat(p.goalsSecondary || []).filter(Boolean).map(id => PR.labelOf(PR.GOALS, id));
    const rows = [
      [svg('<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>', 24), `${p.daysPerWeek} ${p.daysPerWeek === 1 ? 'día disponible' : 'días disponibles'} a la semana`],
      [I.stopwatch.replace('width="22" height="22"', 'width="24" height="24"'), `~${p.minutesPerSession} minutos por sesión`],
      [svg('<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.2"/>', 24), `Objetivo: ${names.join(', ')}`],
      [svg('<path d="m2 20 6-10 3 5 4-9 7 14z"/>', 24), `Experiencia: ${PR.labelOf(PR.EXPERIENCE, p.experience).toLowerCase()}`]
    ].filter(r => !/undefined|NaN|: $/.test(r[1]));
    const flag = `<svg class="cx-flag" viewBox="0 0 220 110" aria-hidden="true"><path d="M0 110c14-26 34-34 58-26 14-16 34-18 52-4 24-30 50-26 64 6 16-8 32-4 46 24z" fill="#E3ECE5"/><path d="M52 110 108 34l54 76z" fill="#8CB099"/><path d="M92 110l22-30 24 30z" fill="#6E9C80"/><path d="M60 110l26-34 16 22 8-12 14 24z" fill="#A9C5B2"/><path d="M108 34V8" stroke="#153E35" stroke-width="3" stroke-linecap="round"/><path d="M108 8l26 8-26 8z" fill="#153E35"/></svg>`;
    return `
      <div class="pe-screen xl-screen cx-wz cx-ready">
        <header class="cx-wz-top">
          <button type="button" class="cx-wz-back" data-cx="adjust" aria-label="Ajustar respuestas">${I.back}</button>
          <span class="cx-wz-step" id="cx-step">Paso ${total} de ${total}</span>
        </header>
        <div class="cx-segs" role="progressbar" aria-valuemin="1" aria-valuemax="${total}" aria-valuenow="${total}" aria-labelledby="cx-step">${Array.from({ length: total }, () => '<span class="cx-seg is-on"></span>').join('')}</div>
        <div class="xl-scroll xl-wz-scroll cx-reveal" id="cx-scroll">
          ${flag}
          <div class="cx-wz-head cx-wz-head--c"><h2 class="cx-wz-title" id="cx-title" tabindex="-1">¡Plan listo!</h2><p class="cx-wz-lead">Hemos preparado un plan de entrenamiento según tus respuestas.</p></div>
          <ul class="cx-facts">${rows.map(r => `<li><span class="cx-fact-ic">${r[0]}</span><b>${esc(r[1])}</b></li>`).join('')}</ul>
          ${dirty.profile ? '<p class="cx-note" role="status">Guardado en este dispositivo. Se enviará cuando haya conexión.</p>' : ''}
        </div>
        <div class="xl-pickbar cx-pickbar"><div class="cx-footer-stack">
          <button type="button" class="pe-save-btn pe-save-btn--wide" data-cx="to-plan"><span>Ver mi plan</span></button>
          <button type="button" class="cx-btn cx-btn--ghost cx-adjust" data-cx="adjust">Ajustar respuestas</button>
        </div></div>
      </div>`;
  }

  // Plan del asistente: semana tipo (KruxRecommender.recommendPlan) con el porqué de cada ejercicio. Se revisa y se guarda en el editor.
  function planDraft() {
    const RC = window.KruxRecommender, X = window.KruxExercises, lib = window.KruxLibrary;
    const cat = lib && lib.catalog && lib.catalog();
    if (!RC || !RC.recommendPlan || !X || !cat || !profile) return null;
    try {
      return RC.recommendPlan({
        catalog: cat, X, profile, equipment: PR.catalogEquipment(profile), fingers: fingersForPlan(), assessment: assessmentForPlan(),
        scales: PR.SCALES, practices: PR.practices(profile).map(pr => { const g = PR.gradesFor(profile, pr.env, pr.scale) || {}; return { key: pr.key, label: pr.label, env: pr.env, scale: pr.scale, usual: g.usualFrom, max: g.max }; })
      });
    } catch (e) { console.error('Plan del asistente:', e); return null; }
  }
  function planScreen() {
    const p = view.draft = view.draft || planDraft();
    const DAYS = [['L', 'Lunes'], ['M', 'Martes'], ['X', 'Miércoles'], ['J', 'Jueves'], ['V', 'Viernes'], ['S', 'Sábado'], ['D', 'Domingo']];
    const X = window.KruxExercises;
    const mins = items => (X ? X.estimateMinutes(items, libCat()) : 0);
    const BLOCK_NAME = { calentamiento: 'Calentamiento', fisico: 'Bloque físico', escalada: 'Bloque de escalada', calma: 'Vuelta a la calma' };
    // Ejercicios de una sesión con un subtítulo al empezar cada bloque (sesiones por bloques)
    const whyList = exs => exs.map((it, k) => `${it.block && BLOCK_NAME[it.block] && (k === 0 || exs[k - 1].block !== it.block) ? `<li class="xl-why-block">${esc(BLOCK_NAME[it.block])} · ≈ ${mins(exs.filter(e => e.block === it.block))} min</li>` : ''}<li><b>${esc(it.name)}</b><small>${esc(it.why || '')}${it.notes ? ` · ${esc(it.notes)}` : ''}</small></li>`).join('');
    const body = !p ? '<div class="pe-card"><p class="xl-text">No hemos podido preparar el plan ahora mismo. Tu perfil ya está guardado: inténtalo de nuevo en un momento.</p></div>'
      : `<div class="pe-card">
          <h3 class="xl-prop-name">${esc(p.name)}</h3>
          <p class="xl-text xl-text--muted">${esc([X && X.LEVEL_LABELS[p.level], `${p.weeks} semanas`, `${p.sessions.length} ${p.sessions.length === 1 ? 'sesión' : 'sesiones'} por semana`].filter(Boolean).join(' · '))}</p>
          <ul class="xl-week" aria-label="Semana tipo">${DAYS.map(([d, name]) => {
            const s = p.sessions.find(x => x.day === d);
            if (!s) return `<li class="xl-week-row is-rest"><span class="xl-week-day">${d}</span><span class="xl-week-name">Descanso o escalada</span></li>`;
            return `<li class="xl-week-row"><span class="xl-week-day is-on" title="${name}">${d}</span>
              <details class="xl-week-session"><summary><span class="xl-week-name">${esc(s.name)}</span><span class="xl-week-meta">${s.exercises.length} ${s.exercises.length === 1 ? 'ejercicio' : 'ejercicios'} · ≈ ${mins(s.exercises)} min</span></summary>
                <ul class="xl-why">${whyList(s.exercises)}</ul></details></li>`;
          }).join('')}</ul>
        </div>
        ${p.notes.length ? `<div class="xl-alert xl-alert--soft" role="note"><ul class="cx-plan-notes">${p.notes.slice(0, 2).map(n => `<li>${esc(n)}</li>`).join('')}</ul>
          ${p.notes.length > 2 ? `<details class="tk-more"><summary>Más notas (${p.notes.length - 2})</summary><ul class="cx-plan-notes">${p.notes.slice(2).map(n => `<li>${esc(n)}</li>`).join('')}</ul></details>` : ''}</div>` : ''}`;
    return shell({
      title: 'Tu plan', sub: 'Propuesta del asistente', close: true, backLabel: 'Cerrar', body,
      footer: `<div class="cx-footer-stack">${p && p.sessions.length ? '<button type="button" class="pe-save-btn pe-save-btn--wide" data-cx="plan-save"><span>Revisar y guardar</span></button>' : ''}
        <button type="button" class="cx-btn cx-btn--ghost cx-adjust" data-cx="adjust">Ajustar respuestas</button>
        ${ENABLED() ? '<button type="button" class="cx-btn cx-btn--ghost" data-cx="to-recs">Ver entrenamientos sueltos para hoy</button>' : ''}</div>`
    });
  }
  function savePlanDraft() {
    const p = view && view.draft;
    if (!p || !p.sessions.length || typeof window.openPlanEditor !== 'function') return;
    closeModal(true);
    window.openPlanEditor({ draft: p });
  }

  // Fin del onboarding: perfil guardado → recomendador (el mismo de «Para ti», con sus filtros de seguridad) → propuestas inmediatas
  function summaryScreen() {
    const r = recs = computeRecs();
    const main = r && r.items.find(i => i.kind === 'session');
    const rest = r ? r.items.filter(i => i !== main) : [];
    const warn = PR.gradeWarnings(profile).length
      ? '<p class="pe-hint">Tu grado habitual figura por encima de tu máximo encadenado. Si es correcto, no pasa nada: puedes corregirlo desde tu perfil.</p>' : '';
    const pendingSave = (dirty.profile) ? '<p class="cx-note" role="status">Guardado en este dispositivo. Se enviará cuando haya conexión.</p>' : '';
    let body;
    if (!r) body = '<div class="pe-card"><p class="xl-text">Las recomendaciones no están disponibles ahora mismo. Tu perfil ya está guardado.</p></div>';
    else {
      body = (main ? `<p class="cx-hero-k">Roka ha preparado esto para ti</p>${recCard(main, { featured: true, noButton: true })}` : `<div class="pe-card"><p class="xl-text">${esc(r.empty || 'Ahora mismo no hay entrenamientos compatibles que proponerte.')}</p></div>`)
        + (rest.length ? `<h3 class="cx-more">${main ? 'Otras propuestas' : 'Propuestas'}</h3>${rest.map(i => recCard(i)).join('')}` : '')
        + `<p class="cx-note">${esc(r.note)}</p>`;
    }
    const mentalDone = PR.mentalAnswered(mental) > 0;
    body += `${warn}${pendingSave}
      <div class="pe-card"><h3 class="pe-label">Entrenamiento mental <span class="cx-opt">(opcional)</span></h3>
        <p class="xl-text">Cinco preguntas breves para sugerirte lecciones y ejercicios de entrenamiento mental. No es un test ni un diagnóstico. Puedes saltarte cualquier pregunta.</p>
        <div class="cx-card-actions"><button type="button" class="cx-btn cx-btn--secondary" data-cx="mental-start">${mentalDone ? 'Revisar mis respuestas' : 'Hacer la evaluación'}</button></div></div>
      <div class="cx-card-actions cx-card-actions--end"><button type="button" class="cx-btn cx-btn--ghost" data-cx="to-hub">${main ? 'Revisar mi perfil' : 'Revisar mi perfil'}</button></div>`;
    return shell({
      title: 'Tu perfil está listo', sub: 'Perfil guardado', close: true, backLabel: 'Volver a Entrena',
      body,
      footer: `<div class="cx-footer-stack">${main ? `<button type="button" class="pe-save-btn pe-save-btn--wide" data-rec="${esc(main.id)}"><span>Empezar entrenamiento</span></button>` : ''}
        <button type="button" class="cx-btn cx-btn--ghost" data-cx="close">Volver a Entrena</button></div>`
    });
  }

  // ============================================
  // EVALUACIÓN MENTAL
  // ============================================
  function startMental(from) {
    mental = mental || { schemaVersion: 1, answers: {} };
    view = { type: 'mental', q: 0, from: from || 'summary' };
    render();
  }

  function mentalScreen() {
    const qn = PR.MENTAL_QUESTIONS[view.q];
    const cur = mental && mental.answers ? mental.answers[qn.id] : undefined;
    const levels = [1, 2, 3, 4, 5];
    const onb = view.from === 'onboard';
    const body = `<div class="pe-card">
        ${onb ? '' : `<h3 class="cx-question" id="cx-q">${esc(qn.text)}</h3>`}
        <div class="cx-scale" role="radiogroup" aria-labelledby="${onb ? 'cx-title' : 'cx-q'}">${levels.map(n => `<button type="button" class="xl-seg-btn${cur === n ? ' is-on' : ''}" role="radio" aria-checked="${cur === n}" data-ans="${n}">${n}</button>`).join('')}</div>
        <div class="cx-scale-ends" aria-hidden="true"><span>1 · ${esc(qn.low)}</span><span>5 · ${esc(qn.high)}</span></div>
        <div class="cx-special">
          <button type="button" class="cx-btn cx-btn--secondary${cur === 'unknown' ? ' is-on' : ''}" aria-pressed="${cur === 'unknown'}" data-ans="unknown">${esc(PR.MENTAL_SPECIAL.unknown)}</button>
          <button type="button" class="cx-btn cx-btn--secondary${cur === 'skip' ? ' is-on' : ''}" aria-pressed="${cur === 'skip'}" data-ans="skip">${esc(PR.MENTAL_SPECIAL.skip)}</button>
        </div></div>
        <p class="pe-hint">Tus respuestas son privadas: solo las ves tú. No se muestran en tu perfil público ni se comparan con nadie.</p>`;
    if (onb) return wzShell({ pos: view.q + 1, total: PR.MENTAL_QUESTIONS.length, sub: `Entrenamiento mental · pregunta ${view.q + 1} de ${PR.MENTAL_QUESTIONS.length}`, skip: 'Saltar evaluación', backLabel: view.q === 0 ? 'Paso anterior' : 'Pregunta anterior', title: esc(qn.text), body });
    return shell({
      title: view.from === 'tests' ? 'Test psicológico' : 'Evaluación mental', sub: `Pregunta ${view.q + 1} de ${PR.MENTAL_QUESTIONS.length}`,
      progress: Math.round(((view.q + 1) / PR.MENTAL_QUESTIONS.length) * 100),
      backLabel: view.q === 0 ? (view.from === 'tests' ? 'Volver' : 'Cerrar') : 'Pregunta anterior', skip: view.from === 'tests' ? 'Dejarlo para luego' : 'Saltar evaluación',
      body
    });
  }

  function answerMental(value) {
    const qn = PR.MENTAL_QUESTIONS[view.q];
    mental.answers = Object.assign({}, mental.answers, { [qn.id]: value });
    persist('mental');
    if (view.q < PR.MENTAL_QUESTIONS.length - 1) { view.q++; render(); }
    else { view = { type: 'mental-done', from: view.from }; render(); }
  }

  function mentalDoneScreen() {
    const onb = view.from === 'onboard';
    return shell({
      title: 'Gracias, ya está guardado', close: true, backLabel: 'Cerrar',
      body: `<div class="pe-card"><p class="xl-text">Las usaremos para sugerirte prácticas mentales y, si el miedo a caer es lo que más trabajar, caídas progresivas en tu plan.</p>
        <p class="pe-hint">Puedes cambiarlas o borrarlas desde tu perfil. No sustituye a un profesional.</p></div>`,
      footer: `<button type="button" class="pe-save-btn pe-save-btn--wide" data-cx="${onb ? 'prepare' : view.from === 'hub' ? 'to-hub' : view.from === 'tests' ? 'to-tests' : 'to-recs'}"><span>${onb ? 'Crear mi plan' : view.from === 'hub' ? 'Hecho' : view.from === 'tests' ? 'Volver a mis tests' : 'Ver mis recomendaciones'}</span></button>`
    });
  }

  // ============================================
  // PERFIL (consulta y edición)
  // ============================================
  const EDIT_STEPS = { goal: [1], experience: [3], availability: [5], where: [2], equipment: [6] };
  // Grados: habitual y máximo (paso 3) y, solo en roca, objetivo (paso 4)
  const editStepsFor = key => /^grade\.roca\./.test(key) ? [3, 4] : /^grade\./.test(key) ? [3] : EDIT_STEPS[key];

  function hubScreen() {
    const complete = profile && profile.status === 'completed';
    const rows = profile ? PR.summarize(profile) : [];
    const answered = PR.mentalAnswered(mental);
    const banner = !complete ? `<div class="xl-alert xl-alert--soft" role="note"><p class="xl-text">${profile ? 'Tu perfil está a medias.' : 'Todavía no has creado tu perfil.'}</p>
      <button type="button" class="cx-btn cx-btn--primary" data-cx="start-wizard">${profile ? 'Continuar' : 'Empezar'}</button></div>` : '';
    return shell({
      title: 'Mi perfil de escalador', close: true, backLabel: 'Cerrar',
      body: `${banner}
        ${rows.length ? `<div class="pe-card"><ul class="cx-rows cx-rows--edit">${rows.map(r => `<li><span>${esc(r.label)}</span><b>${esc(r.value)}</b>
          ${editStepsFor(r.key) ? `<button type="button" class="cx-edit" data-edit="${r.key}" aria-label="Editar ${esc(r.label.toLowerCase())}">Editar</button>` : ''}</li>`).join('')}</ul></div>` : ''}
        <div class="pe-card"><h3 class="pe-label">Entrenamiento mental</h3>
          <p class="xl-text">${answered ? `${answered} de ${PR.MENTAL_QUESTIONS.length} preguntas respondidas.` : 'Evaluación inicial sin hacer.'} Tus respuestas son privadas.</p>
          <div class="cx-card-actions">
            <button type="button" class="cx-btn cx-btn--secondary" data-cx="mental-hub">${answered ? 'Revisar o repetir' : 'Hacer la evaluación'}</button>
            ${mental ? '<button type="button" class="cx-btn cx-btn--ghost" data-cx="mental-delete">Borrar mis respuestas</button>' : ''}
          </div></div>
        ${profile ? `<div class="cx-card-actions cx-card-actions--end"><button type="button" class="cx-btn cx-btn--ghost" data-cx="restart">Volver a empezar el cuestionario</button></div>` : ''}
        <p class="pe-hint">Los datos de tu perfil solo los ves tú. Las copias de seguridad locales de Roka pueden incluirlos: no las compartas.</p>`
    });
  }

  function mentalDelete() {
    const run = () => { mental = null; persist('mental'); render(); toast('Respuestas borradas', 'success'); };
    if (typeof window.kruxConfirm === 'function') window.kruxConfirm('¿Borrar tus respuestas?', 'Se eliminará tu evaluación mental. Puedes volver a hacerla cuando quieras.', run, 'Borrar', true);
    else run();
  }

  function restart() {
    const run = () => { profile = Object.assign(PR.normalizeProfile(profile), { status: 'in_progress', step: 1 }); delete profile.completedAtMs; persist('profile'); openWizard(1); };
    if (typeof window.kruxConfirm === 'function') window.kruxConfirm('¿Volver a empezar?', 'Verás de nuevo las seis preguntas con tus respuestas actuales y podrás cambiarlas. No se borra nada hasta que las guardes.', run, 'Volver a empezar', false);
    else run();
  }

  // ============================================
  // TESTS DE NIVEL (antes del plan) — modelo en train-tests.js
  // ============================================
  // Desde 2026-12-04 (decisión del usuario, R12) no hay comprobación previa: ni edad, ni años escalando, ni molestias declaradas.
  // El plan sale de los tests: 1 tiempo colgado · 2 lastre máximo (si el 1 llega al mínimo) · 3 dominadas · 4 pie alto en pared ·
  // 5 test psicológico (la evaluación mental de train-profile.js). Se puede escribir un resultado que ya se conoce.
  // Datos: users/{uid}/training_tests (solo el propietario; ver firestore.rules) y users/{uid}/mental_profile/current.
  const KT = window.KruxTests;
  const KMD = window.KruxMethods;
  let testResults = [];      // resultados guardados (y los de esta sesión si no se pudieron enviar)
  let testsLoaded = false;
  let testsCtx = { from: 'menu', wantsMental: false };   // de dónde se abrieron los tests (para volver tras el test psicológico)
  let tkTimer = null;
  const tkStop = () => { if (tkTimer) { clearInterval(tkTimer); tkTimer = null; } };
  const testsCol = () => firebase.firestore().collection('users').doc(uid).collection('training_tests');

  async function loadTests() {
    if (!uid || !KT) return;
    try {
      const t = await withTimeout(testsCol().get());
      testResults = t.docs.map(d => Object.assign({ id: d.id }, d.data(), { _order: String((d.data().createdAt && d.data().createdAt.toMillis && d.data().createdAt.toMillis()) || '') }))
        .filter(KT.validResult);
      testsLoaded = true;
    } catch (_) { testsLoaded = false; }
  }

  const tkLatest = () => KT.latest(testResults, todayKey());
  const LV_TXT = { baja: 'Baja', media: 'Media', alta: 'Alta' };
  const AREA_TXT = { trabajar: 'A trabajar', medio: 'Bien', fuerte: 'Punto fuerte' };

  // ── Barrera de edad (INC-01, train-age-gate.js) ──
  // Colgado, lastre y dominadas son suspensiones: sin fecha válida o con menos de 18 no se hacen ni se anotan.
  const AGE_TESTS = ['hang', 'load', 'pull'];
  const AG = () => window.KruxAgeGate;
  const ageOk = () => !!AG() && AG().allowed();
  const ageMsg = () => (AG() ? AG().message() : 'No se puede comprobar tu edad.');
  const testBlocked = kind => AGE_TESTS.includes(kind) && !ageOk();
  function ageCard() {
    const v = (AG() && (AG().birthMonth() || AG().pendingMonth())) || '';
    const d = new Date(), max = `${d.getFullYear() - 5}-12`;
    return `<div class="pe-card tk-card"><h3 class="pe-label">Tu mes y año de nacimiento</h3>
        <p class="xl-text xl-text--muted">${ageOk() ? 'Roka reserva suspensiones, tracciones y colgados a mayores de 18 años como precaución interna.' : esc(ageMsg())} Es lo que tú declaras: Roka no puede comprobarlo. Solo lo ves tú.</p>
        <label class="cx-field"><span class="pe-label">Nacimiento</span>
          <input type="month" class="cx-input" id="tk-birth" min="1920-01" max="${max}" placeholder="AAAA-MM" value="${esc(v)}"></label>
        <div class="cx-card-actions"><button type="button" class="cx-btn cx-btn--secondary" data-cx="tk-birth-save">Guardar fecha</button>
          ${v ? '<button type="button" class="cx-btn cx-btn--ghost" data-cx="tk-birth-clear">Borrar</button>' : ''}</div></div>`;
  }
  // Sin conexión la escritura queda en cola y no responde: a los 6 s se avisa de que aún no cuenta
  const BIRTH_WAIT_MS = 6000;
  async function saveBirth() {
    const input = $('tk-birth');
    const failed = () => toast('No se pudo guardar la fecha', 'error', { detail: 'Inténtalo de nuevo cuando tengas conexión.' });
    try {
      if (!AG()) return;
      const write = AG().save(input ? input.value : '');
      const r = await Promise.race([write, new Promise(res => setTimeout(() => res('late'), BIRTH_WAIT_MS))]);
      if (r === 'late') { write.catch(failed); AG().notify('Fecha pendiente de confirmar', 'Se guardará cuando haya conexión. Hasta entonces sigue bloqueado.'); }
      else if (!r) toast('Escribe un mes y año válidos', 'info');
    } catch (_) { failed(); }
  }
  async function clearBirth() {
    try { if (AG()) await AG().clear(); } catch (_) { toast('No se pudo borrar la fecha', 'error'); }
  }
  // Si la fecha cambia con una pantalla de tests abierta, se vuelve a pintar (y render() saca de un test que ya no puede hacerse)
  if (window.KruxAgeGate) window.KruxAgeGate.onChange(() => { if (view && /^tk-/.test(view.type) && !view.run) render(); });

  // Bloque de dedos para el plan (recommendPlan · fingers). Sin tests de dedos: undefined (el plan no cambia).
  function fingersForPlan() {
    if (!KT) return undefined;
    const b = KT.fingerBlock({ results: testResults, today: todayKey(), goal: profile && profile.goalPrimary });
    if (b.mode !== 'method') return undefined;
    if (!ageOk()) return { mode: 'none', text: ageMsg() };
    const m = KMD && KMD.get(b.methodId);
    return Object.assign({}, b, { items: KT.planItems(b), why: `${m ? m.name : 'Bloque de dedos'} · según tus tests` });
  }
  // Lo que el plan usa del resto de tests (recommendPlan · assessment): nivel por dedos, tracción, flexibilidad y miedo a caer
  function assessmentForPlan() {
    if (!KT) return undefined;
    const a = KT.assessment(tkLatest());
    const fear = PR.mentalAreas ? PR.mentalAreas(mental).find(x => x.id === 'miedo') : null;
    a.fear = !!(fear && fear.state === 'trabajar');
    return a;
  }

  async function openTests(from, wantsMental) {
    if (!KT) { if (from === 'assistant') goPreparing(); return; }
    if (!testsLoaded) await loadTests();
    testsCtx = { from: from || 'menu', wantsMental: !!wantsMental };
    view = { type: 'tk-tests', from: testsCtx.from, wantsMental: testsCtx.wantsMental };
    render();
  }
  function backToTests() {
    tkStop();
    view = { type: 'tk-tests', from: testsCtx.from, wantsMental: testsCtx.wantsMental };
    render();
  }
  function afterTests() {
    tkStop();
    if (view && view.from === 'assistant') {
      // Si ya hizo el test psicológico aquí, no se vuelve a ofrecer el entrenamiento mental
      if (view.wantsMental && !PR.mentalIsComplete(mental)) { view = { type: 'mental-ask', pick: null }; render(); } else goPreparing();
    } else closeModal();
  }

  function tkTestsScreen() {
    const l = tkLatest();
    const fmtDate = d => d ? d.split('-').reverse().join('/') : '';
    const answered = PR.mentalAnswered(mental), nq = PR.MENTAL_QUESTIONS.length;
    // Una tarjeta por test: nombre, qué mide en una línea, tu último resultado y una sola acción principal
    const card = (n, title, what, val, kind, done) => `<div class="pe-card tk-card"><div class="tk-card-top"><h3 class="pe-label">${n} · ${title}</h3>${val ? `<span class="tk-val">${esc(val)}</span>` : '<span class="tk-val is-empty">Pendiente</span>'}</div>
        <p class="xl-text xl-text--muted">${what}</p>
        ${testBlocked(kind) ? '<p class="pe-hint" role="note">No disponible: es una precaución interna de Roka por edad.</p></div>' : `<div class="cx-card-actions"><button type="button" class="cx-btn cx-btn--primary" data-tk-run="${kind}">${done ? 'Repetir' : 'Hacer'}</button>
          <button type="button" class="cx-btn cx-btn--ghost" data-tk-manual="${kind}">Ya sé el resultado</button></div></div>`}`;
    const any = l.hang || l.load || l.pull || l.flex || answered;
    return shell({
      title: 'Tus tests', sub: l.due ? 'Toca repetirlos' : '', backLabel: view.from === 'assistant' ? 'Paso anterior' : 'Cerrar', close: view.from !== 'assistant',
      body: `${l.due ? `<div class="xl-alert xl-alert--soft" role="note"><p class="xl-text">Tienen más de ${KT.RETEST_WEEKS} semanas: repítelos.</p></div>` : ''}
        ${ageCard()}
        ${card(1, 'Colgado', 'Cuánto aguantas colgado de una regleta.', l.hang ? `${l.hang.seconds} s · ${l.hang.edgeMm} mm` : '', 'hang', l.hang)}
        ${card(2, 'Lastre', `Cuánto peso añades (o quitas) aguantando 5 s en ${KT.LOAD_EDGE} mm.`, l.load ? `${l.load.loadKg > 0 ? '+' : ''}${l.load.loadKg} kg` : '', 'load', l.load)}
        ${card(3, 'Dominadas', 'Cuántas haces seguidas.', l.pull ? String(l.pull.reps) : '', 'pull', l.pull)}
        ${card(4, 'Piernas abiertas', 'Cuánto abres las piernas sentado.', l.flex ? `${Math.round(KT.flexPct(l.flex))} % de tu estatura` : '', 'flex', l.flex)}
        <div class="pe-card tk-card"><div class="tk-card-top"><h3 class="pe-label">5 · Cabeza</h3>${answered ? `<span class="tk-val">${answered}/${nq}</span>` : '<span class="tk-val is-empty">Pendiente</span>'}</div>
          <p class="xl-text xl-text--muted">${nq} preguntas rápidas. No es un diagnóstico.</p>
          <div class="cx-card-actions"><button type="button" class="cx-btn cx-btn--primary" data-cx="tk-mental">${answered ? 'Repetir' : 'Hacer'}</button></div></div>`,
      footer: `<div class="cx-footer-stack"><button type="button" class="pe-save-btn pe-save-btn--wide" data-cx="tk-result"${any ? '' : ' disabled'}><span>Ver mi resultado</span></button>
        <button type="button" class="cx-btn cx-btn--ghost" data-cx="tk-later">${view.from === 'assistant' ? 'Más tarde y seguir' : 'Más tarde'}</button></div>`
    });
  }

  const fmtClock = s => (s < 60 ? s.toFixed(1) : `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`);
  function tkHangScreen() {
    const d = view.draft;
    const manual = view.manual;
    const edges = KT.HANG_EDGES.map(e => `<button type="button" class="xl-chip xl-chip--lg${d.edgeMm === e ? ' is-on' : ''}" aria-pressed="${d.edgeMm === e}" data-tk-edge="${e}">${e} mm</button>`).join('');
    const ok = d.seconds > 0 && d.seconds <= 600;
    return shell({
      title: 'Colgado', sub: manual ? 'Escribe tu resultado' : '', backLabel: 'Volver',
      body: `<div class="pe-card"><h3 class="pe-label">Regleta</h3><div class="xl-fchips" role="group" aria-label="Tamaño de la regleta">${edges}</div>
          <p class="pe-hint">Empieza por 20 mm. Si aguantas más de 30 s, prueba una menor.</p></div>
        ${manual ? '' : `<div class="pe-card"><p class="xl-text">Cuélgate con los brazos estirados y sin balancearte. Acaba cuando te sueltes o cambies la postura.</p>
          <details class="tk-more"><summary>Calentamiento antes del test</summary><ol class="tk-steps"><li>5–10 min de movilidad y escalada fácil.</li><li>3–5 suspensiones de 10–15 s, cada vez en un canto menor, con 2 min de pausa.</li><li>Descansa 10 min.</li></ol></details></div>
        <div class="pe-card tk-clock-card"><output class="tk-clock" id="tk-clock" aria-live="off">${fmtClock(view.run ? 0 : (d.seconds || 0))}</output>
          <button type="button" class="pe-save-btn pe-save-btn--wide" data-cx="${view.run ? 'tk-stop' : 'tk-start'}"><span>${view.run ? 'Me he soltado' : 'Empezar al colgarte'}</span></button></div>`}
        <div class="pe-card"><label class="cx-field"><span class="pe-label">Segundos aguantados</span>
          <input type="number" inputmode="decimal" min="1" max="600" step="0.1" class="cx-input" id="tk-seconds" value="${d.seconds || ''}"></label></div>`,
      footer: `<button type="button" class="pe-save-btn pe-save-btn--wide" data-cx="tk-save-hang"${ok ? '' : ' disabled'}><span>Guardar</span></button>`
    });
  }

  function tkLoadScreen() {
    const d = view.draft, a = view.att || (view.att = { list: [], phase: 'idle' });
    const manual = view.manual;
    const best = a.list.filter(x => x.ok).reduce((m, x) => (m == null || x.kg > m ? x.kg : m), null);
    if (!manual) d.loadKg = best;
    const okBody = d.bodyKg >= 25 && d.bodyKg <= 250;
    const ok = okBody && d.loadKg != null && d.loadKg >= -60 && d.loadKg <= 150;
    const done = a.list.length >= 5;
    const help = 'Si aún no aguantas 5 s con tu peso, usa una goma o polea que te quite peso y escribe el lastre en negativo (por ejemplo −10). Es un resultado válido.';
    const warm = ['Calienta con 1–3 suspensiones cómodas y descansa 10 min.', 'Primer intento con un peso que aguantarías 15–20 s, pero solo 5 s.'];
    const rules = ['Máximo 5 intentos, con 5 min de pausa.', 'Sube de 5 en 5 kg y afina al final.', 'Vale si aguantas 5 s sin cambiar la postura.'];
    let attempt = '';
    if (!manual) {
      const rows = a.list.map((x, i) => `<li><span>Intento ${i + 1}</span><b>${x.kg > 0 ? '+' : ''}${x.kg} kg · ${x.ok ? 'válido' : 'no válido'}</b></li>`).join('');
      let ctrl;
      if (done) ctrl = '<p class="xl-text">Has hecho los 5 intentos.</p>';
      else if (a.phase === 'count') ctrl = `<output class="tk-clock" id="tk-clock">5.0</output><p class="xl-text xl-text--muted">Aguanta…</p>`;
      else if (a.phase === 'judge') ctrl = `<p class="xl-text">¿Has aguantado los 5 s sin cambiar la postura?</p><div class="cx-card-actions"><button type="button" class="cx-btn cx-btn--primary" data-tk-judge="1">Sí, válido</button><button type="button" class="cx-btn cx-btn--secondary" data-tk-judge="0">No</button></div>`;
      else {
        const rest = a.phase === 'rest' ? `<output class="tk-clock tk-clock--rest" id="tk-clock">${fmtClock(Math.max(0, (a.restEnd - Date.now()) / 1000))}</output><p class="xl-text xl-text--muted">Descanso antes del siguiente intento</p>` : '';
        ctrl = `${rest}<label class="cx-field"><span class="pe-label">Lastre de este intento (kg)</span>
          <input type="number" inputmode="decimal" step="0.5" min="-60" max="150" class="cx-input" id="tk-kg" value="${a.next != null ? a.next : ''}"></label>
          <button type="button" class="pe-save-btn pe-save-btn--wide tk-go" data-cx="tk-attempt"${a.next == null ? ' disabled' : ''}><span>${a.phase === 'rest' ? 'Saltar descanso y colgarme' : 'Colgarme 5 s'}</span></button>`;
      }
      attempt = `<div class="pe-card"><p class="xl-text">${esc(help)}</p>
          <details class="tk-more"><summary>Cómo se hace</summary><ol class="tk-steps">${warm.map(t => `<li>${esc(t)}</li>`).join('')}</ol><ul class="tk-steps">${rules.map(t => `<li>${esc(t)}</li>`).join('')}</ul></details></div>
        <div class="pe-card tk-clock-card">${ctrl}${rows ? `<ul class="cx-rows">${rows}</ul>` : ''}
          ${best != null ? `<p class="xl-text"><b>Mejor intento válido: ${best > 0 ? '+' : ''}${best} kg</b></p>` : ''}</div>`;
    }
    return shell({
      title: 'Lastre', sub: manual ? 'Escribe tu resultado' : `Regleta de ${KT.LOAD_EDGE} mm · 5 s`, backLabel: 'Volver',
      body: `<div class="pe-card"><label class="cx-field"><span class="pe-label">Tu peso hoy (kg)</span>
          <input type="number" inputmode="decimal" min="25" max="250" step="0.5" class="cx-input" id="tk-body" value="${d.bodyKg || ''}"></label>
          <p class="pe-hint">Solo lo ves tú.</p></div>
        ${manual ? `<div class="pe-card"><label class="cx-field"><span class="pe-label">Lastre aguantando 5 s en ${KT.LOAD_EDGE} mm (kg)</span>
          <input type="number" inputmode="decimal" step="0.5" min="-60" max="150" class="cx-input" id="tk-manual-kg" value="${d.loadKg != null ? d.loadKg : ''}"></label>
          <p class="pe-hint">Negativo si usaste goma o polea.</p></div>` : attempt}`,
      footer: `<button type="button" class="pe-save-btn pe-save-btn--wide" data-cx="tk-save-load"${ok ? '' : ' disabled'}><span>Guardar</span></button>`
    });
  }

  function tkPullScreen() {
    const d = view.draft, manual = view.manual;
    const ok = Number.isInteger(d.reps) && d.reps >= 0 && d.reps <= 100;
    return shell({
      title: 'Dominadas', sub: manual ? 'Escribe tu resultado' : '', backLabel: 'Volver',
      body: `${manual ? '' : `<div class="pe-card"><p class="xl-text">Agarre con las palmas hacia delante. Cada una: brazos estirados abajo y barbilla sobre la barra, sin balanceo. Acaba cuando no completes una.</p>
          <details class="tk-more"><summary>Calentamiento antes del test</summary><ol class="tk-steps"><li>5 min de movilidad de hombros.</li><li>2 series de 3–4 dominadas fáciles (o con goma).</li><li>Descansa 3–5 min.</li></ol></details></div>`}
        <div class="pe-card"><label class="cx-field"><span class="pe-label">Dominadas seguidas</span>
          <input type="number" inputmode="numeric" min="0" max="100" step="1" class="cx-input" id="tk-reps" value="${d.reps != null ? d.reps : ''}"></label>
          <p class="pe-hint">Si no te sale ninguna, escribe 0.</p></div>`,
      footer: `<button type="button" class="pe-save-btn pe-save-btn--wide" data-cx="tk-save-pull"${ok ? '' : ' disabled'}><span>Guardar</span></button>`
    });
  }

  const flexOk = d => d.spreadCm >= 20 && d.spreadCm <= 250 && d.heightCm >= 100 && d.heightCm <= 230;
  const flexPctTxt = d => (flexOk(d) ? `${Math.round((d.spreadCm / d.heightCm) * 100)} % de tu estatura` : '');
  function tkFlexScreen() {
    const d = view.draft, manual = view.manual;
    return shell({
      title: 'Piernas abiertas', sub: manual ? 'Escribe tu resultado' : '', backLabel: 'Volver',
      body: `${manual ? '' : `<div class="pe-card"><p class="xl-text">Siéntate en el suelo con la espalda recta y abre las piernas todo lo que puedas, sin forzar. Mide la distancia entre los talones.</p>
          <details class="tk-more"><summary>Antes de hacerlo</summary><ol class="tk-steps"><li>Calienta 5 min (cadera y piernas).</li><li>Abre despacio y para si notas un pinchazo en la ingle o la cadera.</li></ol></details></div>`}
        <div class="pe-card"><label class="cx-field"><span class="pe-label">Distancia entre talones (cm)</span>
          <input type="number" inputmode="numeric" min="20" max="250" step="1" class="cx-input" id="tk-spread" value="${d.spreadCm || ''}"></label>
          <label class="cx-field"><span class="pe-label">Tu estatura (cm)</span>
          <input type="number" inputmode="numeric" min="100" max="230" step="1" class="cx-input" id="tk-height" value="${d.heightCm || ''}"></label>
          <p class="xl-text" id="tk-flex-pct" aria-live="polite">${flexPctTxt(d)}</p></div>`,
      footer: `<button type="button" class="pe-save-btn pe-save-btn--wide" data-cx="tk-save-flex"${flexOk(d) ? '' : ' disabled'}><span>Guardar</span></button>`
    });
  }

  function tkRun(kind, manual) {
    tkStop();
    if (testBlocked(kind)) { toast(ageMsg(), 'info', { duration: 7000 }); return; }
    const l = tkLatest();
    if (kind === 'hang') view = Object.assign({}, view, { type: 'tk-hang', manual, run: false, draft: { edgeMm: (l.hang && l.hang.edgeMm) || KT.HANG_EDGE_DEFAULT, seconds: null } });
    else if (kind === 'pull') view = Object.assign({}, view, { type: 'tk-pull', manual, draft: { reps: null } });
    else if (kind === 'flex') view = Object.assign({}, view, { type: 'tk-flex', manual, draft: { spreadCm: null, heightCm: l.flex ? l.flex.heightCm : null } });
    else view = Object.assign({}, view, { type: 'tk-load', manual, att: null, draft: { bodyKg: l.load ? l.load.bodyKg : null, loadKg: null } });
    render();
  }
  function tkStart() {
    if (!ageOk()) { backToTests(); return; }
    view.run = true; view.t0 = Date.now(); render();
    tkTimer = setInterval(() => { const el = $('tk-clock'); if (el) el.textContent = fmtClock((Date.now() - view.t0) / 1000); }, 100);
  }
  function tkStopClock() {
    tkStop();
    view.draft.seconds = Math.round((Date.now() - view.t0) / 100) / 10;
    view.run = false; render();
  }
  function tkAttempt() {
    if (!ageOk()) { backToTests(); return; }
    const a = view.att;
    if (a.next == null) return;
    tkStop();
    a.kg = a.next; a.phase = 'count'; render();
    const end = Date.now() + 5000;
    tkTimer = setInterval(() => {
      const left = (end - Date.now()) / 1000;
      const el = $('tk-clock'); if (el) el.textContent = Math.max(0, left).toFixed(1);
      if (left <= 0) { tkStop(); a.phase = 'judge'; render(); }
    }, 100);
  }
  function tkJudge(ok) {
    const a = view.att;
    a.list.push({ kg: a.kg, ok });
    a.phase = 'rest'; a.restEnd = Date.now() + 5 * 60 * 1000;
    render();
    tkTimer = setInterval(() => {
      const left = (a.restEnd - Date.now()) / 1000;
      const el = $('tk-clock'); if (el) el.textContent = fmtClock(Math.max(0, left));
      if (left <= 0) { tkStop(); if (typeof navigator.vibrate === 'function') try { navigator.vibrate(200); } catch (_) { /* nada */ } }
    }, 500);
  }

  async function tkSave(kind) {
    tkStop();
    if (testBlocked(kind)) { toast(ageMsg(), 'info', { duration: 7000 }); backToTests(); return; }
    const d = view.draft;
    const base = { dateKey: todayKey(), source: view.manual ? 'manual' : 'test' };
    const r = kind === 'hang' ? Object.assign(base, { kind: 'hang-time', edgeMm: d.edgeMm, seconds: d.seconds })
      : kind === 'pull' ? Object.assign(base, { kind: 'pullups', reps: d.reps })
      : kind === 'flex' ? Object.assign(base, { kind: 'leg-split', spreadCm: d.spreadCm, heightCm: d.heightCm })
      : Object.assign(base, { kind: 'max-load', edgeMm: KT.LOAD_EDGE, loadKg: d.loadKg, bodyKg: d.bodyKg });
    if (!KT.validResult(r)) return;
    const doc = KT.toDoc(r);
    const local = Object.assign({}, doc, { _order: String(Date.now()) });
    testResults.push(local);
    view = Object.assign({}, view, { type: 'tk-tests', draft: null, att: null });
    render();
    if (!uid || offline()) { toast('Resultado anotado', 'info', { detail: 'Sin conexión: lo usamos para tu plan, pero no se ha guardado.' }); return; }
    try {
      const ref = await withTimeout(testsCol().add(Object.assign({}, doc, { createdAt: firebase.firestore.FieldValue.serverTimestamp() })));
      local.id = ref.id;
      toast('Resultado guardado', 'success');
    } catch (_) { toast('No se pudo guardar el resultado', 'error', { detail: 'Lo usamos para tu plan; vuelve a anotarlo más tarde.' }); }
  }

  function tkResultScreen() {
    const l = tkLatest();
    const lv = KT.level(l), dx = KT.diagnose(l);
    const b = KT.fingerBlock({ latest: l, goal: profile && profile.goalPrimary });
    const LV = { inicial: 'Inicial', medio: 'Medio', alto: 'Alto' };
    // Sin edad válida no se enseña ninguna pauta de dedos, aunque haya resultados antiguos guardados
    const m = b.mode === 'method' && KMD && ageOk() ? KMD.get(b.methodId) : null;
    const s = b.start || {};
    const cfg = !m ? '' : b.methodId === 'int'
      ? `${s.sets} rondas de ${s.reps} × ${s.hangS} s · pausa ${s.restRepS} s`
      : `${s.sets} × ${s.hangS} s en ${s.edgeMm} mm · pausa ${Math.round(s.restSetS / 60)} min`;
    const pct = KT.loadPct(l.load);
    const pull = KT.pullLevel(l), flex = KT.flexLevel(l);
    const areas = PR.mentalAreas(mental).filter(a => a.state);
    const fear = areas.find(a => a.id === 'miedo' && a.state === 'trabajar');
    const otherMind = areas.filter(a => a.id !== 'miedo' && a.state === 'trabajar');
    // Qué cambia en el plan: una línea cada cosa
    const effects = [];
    if (pull === 'baja') effects.push('Un día fuerte será de tracción.');
    if (flex === 'baja') effects.push('El día de flexibilidad entra siempre.');
    if (fear) effects.push('Caídas progresivas en un día fuerte.');
    if (otherMind.length) effects.push(`Práctica mental: ${otherMind.map(a => a.name.toLowerCase()).join(', ')}.`);
    const rows = [
      l.hang ? ['Colgado', `${l.hang.seconds} s · ${l.hang.edgeMm} mm`] : null,
      l.load ? ['Lastre', `${l.load.loadKg > 0 ? '+' : ''}${l.load.loadKg} kg (${Math.round(pct)} % de tu peso)`] : null,
      l.hang || l.load ? ['Dedos', LV[lv]] : null,
      l.pull ? ['Dominadas', `${l.pull.reps} · ${LV_TXT[pull].toLowerCase()}`] : null,
      l.flex ? ['Piernas abiertas', `${Math.round(KT.flexPct(l.flex))} % · ${LV_TXT[flex].toLowerCase()}`] : null
    ].filter(Boolean);
    return shell({
      title: 'Tu resultado', sub: '', backLabel: 'Volver',
      body: `${rows.length ? `<div class="pe-card"><ul class="cx-rows">${rows.map(([k, v]) => `<li><span>${esc(k)}</span><b>${esc(v)}</b></li>`).join('')}</ul></div>` : ''}
        ${dx.need && ageOk() ? `<div class="pe-card"><p class="xl-text">${esc(KT.NEED_TEXT[dx.need])}</p></div>` : ''}
        ${m ? `<div class="pe-card"><h3 class="pe-label">Tu bloque de dedos · ${b.weeks} semanas</h3>
          <p class="xl-text"><b>${esc(m.name)}</b> · ${esc(cfg)}</p>
          ${b.notes.length ? `<details class="tk-more"><summary>Más detalles</summary><ul class="cx-plan-notes">${b.notes.map(n => `<li>${esc(n)}</li>`).join('')}</ul></details>` : ''}</div>` : ''}
        ${areas.length ? `<div class="pe-card"><h3 class="pe-label">Cabeza</h3><ul class="cx-rows">${areas.map(a => `<li><span>${esc(a.name)}</span><b>${AREA_TXT[a.state]}</b></li>`).join('')}</ul></div>` : ''}
        ${effects.length ? `<div class="pe-card"><h3 class="pe-label">En tu plan</h3><ul class="cx-plan-notes">${effects.map(t => `<li>${esc(t)}</li>`).join('')}</ul></div>` : ''}
        <p class="pe-hint">Cifras orientativas. Primero, tus sensaciones.</p>`,
      footer: `<div class="cx-footer-stack"><button type="button" class="pe-save-btn pe-save-btn--wide" data-cx="tk-done"><span>${view.from === 'assistant' ? 'Crear mi plan' : 'Hecho'}</span></button>
        <button type="button" class="cx-btn cx-btn--ghost" data-cx="tk-back-tests">Repetir o corregir un test</button></div>`
    });
  }

  // Clics de las pantallas de tests (devuelve true si lo ha gestionado)
  function onTestsClick(e) {
    const run = e.target.closest('[data-tk-run]');
    if (run) { tkRun(run.dataset.tkRun, false); return true; }
    const man = e.target.closest('[data-tk-manual]');
    if (man) { tkRun(man.dataset.tkManual, true); return true; }
    const ed = e.target.closest('[data-tk-edge]');
    if (ed) { view.draft.edgeMm = +ed.dataset.tkEdge; render('[data-tk-edge="' + ed.dataset.tkEdge + '"]'); return true; }
    const jg = e.target.closest('[data-tk-judge]');
    if (jg) { tkJudge(jg.dataset.tkJudge === '1'); return true; }
    const b = e.target.closest('[data-cx]');
    if (!b) return false;
    switch (b.dataset.cx) {
      case 'tk-mental': testsCtx = { from: view.from, wantsMental: view.wantsMental }; startMental('tests'); return true;
      case 'tk-later': case 'tk-done': afterTests(); return true;
      case 'tk-result': view = Object.assign({}, view, { type: 'tk-result' }); render(); return true;
      case 'tk-back-tests': view = Object.assign({}, view, { type: 'tk-tests' }); render(); return true;
      case 'tk-birth-save': saveBirth(); return true;
      case 'tk-birth-clear': clearBirth(); return true;
      case 'tk-start': tkStart(); return true;
      case 'tk-stop': tkStopClock(); return true;
      case 'tk-attempt': tkAttempt(); return true;
      case 'tk-save-hang': tkSave('hang'); return true;
      case 'tk-save-load': tkSave('load'); return true;
      case 'tk-save-pull': tkSave('pull'); return true;
      case 'tk-save-flex': tkSave('flex'); return true;
      case 'back':
        tkStop();
        if (view.type === 'tk-tests') { if (view.from === 'assistant') { view = { type: 'wizard', step: flow(profile)[flow(profile).length - 1] }; render(); } else closeModal(); }
        else { view = Object.assign({}, view, { type: 'tk-tests' }); render(); }
        return true;
    }
    return false;
  }
  function onTestsInput(e) {
    const id = e.target.id, v = e.target.value === '' ? null : parseFloat(String(e.target.value).replace(',', '.'));
    const val = v != null && isFinite(v) ? v : null;
    const btn = sel => { const el = modal().querySelector(sel); return el; };
    if (id === 'tk-seconds') { view.draft.seconds = val; const b = btn('[data-cx="tk-save-hang"]'); if (b) b.disabled = !(val > 0 && val <= 600); return true; }
    if (id === 'tk-body' || id === 'tk-manual-kg') {
      if (id === 'tk-body') view.draft.bodyKg = val; else view.draft.loadKg = val;
      const d = view.draft, b = btn('[data-cx="tk-save-load"]');
      if (b) b.disabled = !(d.bodyKg >= 25 && d.bodyKg <= 250 && d.loadKg != null && d.loadKg >= -60 && d.loadKg <= 150);
      return true;
    }
    if (id === 'tk-reps') {
      const r = val != null && Number.isInteger(val) ? val : null;
      view.draft.reps = r;
      const b = btn('[data-cx="tk-save-pull"]'); if (b) b.disabled = !(r != null && r >= 0 && r <= 100);
      return true;
    }
    if (id === 'tk-spread' || id === 'tk-height') {
      if (id === 'tk-spread') view.draft.spreadCm = val; else view.draft.heightCm = val;
      const b = btn('[data-cx="tk-save-flex"]'); if (b) b.disabled = !flexOk(view.draft);
      const o = modal().querySelector('#tk-flex-pct'); if (o) o.textContent = flexPctTxt(view.draft);
      return true;
    }
    if (id === 'tk-kg') { view.att.next = val; const b = btn('[data-cx="tk-attempt"]'); if (b) b.disabled = val == null || val < -60 || val > 150; return true; }
    return false;
  }
  // Los tests no tienen selects que escuchar
  function onTestsChange() { return false; }

  // ============================================
  // EVENTOS DEL MODAL
  // ============================================
  function bindModal() {
    const m = modal();
    if (!m || m._cxBound) return;
    m._cxBound = true;
    m.addEventListener('click', e => {
      if (!view) return;
      const rec = e.target.closest('[data-rec]');
      if (rec) { const id = rec.dataset.rec; closeModal(true); startRecommendation(id); return; }
      const ps = e.target.closest('[data-plan-start]');
      if (ps && view.type === 'rec') { startPlanSession(); return; }
      const ro = e.target.closest('[data-rec-open]');
      if (ro) { openRec(ro.dataset.recOpen, view.type === 'summary' ? 'summary' : 'card'); return; }
      const tb = e.target.closest('[data-cx-tab]');
      if (tb && view.type === 'rec') { view.tab = tb.dataset.cxTab; render('[data-cx-tab="' + view.tab + '"]'); const sc = $('cx-scroll'), tl = m.querySelector('.cx-d-tabs'); if (sc && tl && sc.scrollTop > tl.offsetTop) sc.scrollTop = tl.offsetTop; return; }
      const ma = e.target.closest('[data-mental-ask]');
      if (ma && view.type === 'mental-ask') { view.pick = ma.dataset.mentalAsk; render('[data-mental-ask="' + view.pick + '"]'); return; }
      if (view.type === 'wizard' && onWizardClick(e)) return;
      if (/^tk-/.test(view.type) && onTestsClick(e)) return;
      if (view.type === 'mental') { const a = e.target.closest('[data-ans]'); if (a) { const v = a.dataset.ans; answerMental(/^[1-5]$/.test(v) ? parseInt(v, 10) : v); return; } }
      const ed = e.target.closest('[data-edit]');
      if (ed) { const st = editStepsFor(ed.dataset.edit); openWizard(st[0], st); return; }
      const b = e.target.closest('[data-cx]');
      if (!b) return;
      switch (b.dataset.cx) {
        case 'next':
          if (view.type === 'mental-ask') { if (view.pick === 'yes') startMental('onboard'); else if (view.pick === 'no') goPreparing(); }
          else wizardNext();
          break;
        case 'prepare': goPreparing(); break;
        case 'sync': syncFromAscents(); break;
        case 'sync-undo': syncUndo(); break;
        case 'back':
          if (view.type === 'wizard') wizardBack();
          else if (view.type === 'mental-ask') { if (window.KruxTests) openTests('assistant', true); else { view = { type: 'wizard', step: flow(profile)[flow(profile).length - 1] }; render(); } }
          else if (view.type === 'mental') { if (view.q > 0) { view.q--; render(); } else if (view.from === 'tests') backToTests(); else if (view.from === 'hub') { view = { type: 'hub' }; render(); } else if (view.from === 'onboard') { view = { type: 'mental-ask', pick: 'yes' }; render(); } else { view = { type: 'summary' }; render(); } }
          else if (view.type === 'mental-done' && view.from === 'hub') { view = { type: 'hub' }; render(); }
          else if (view.type === 'mental-done' && view.from === 'tests') backToTests();
          else if (view.type === 'rec' && view.from === 'summary') { view = { type: 'summary' }; render(); }
          else closeModal();
          break;
        case 'skip':
          if (view.type === 'mental-ask') goPreparing();
          else if (view.type === 'mental' && view.from === 'onboard') goPreparing();
          else if (view.type === 'mental' && view.from === 'tests') backToTests();
          else if (view.type === 'mental') { view = { type: view.from === 'hub' ? 'hub' : 'summary' }; render(); }
          else { profile = Object.assign(PR.normalizeProfile(profile || {}), { status: 'skipped' }); persist('profile'); closeModal(); toast('Perfil pendiente', 'info', { detail: 'Lo encontrarás en el menú de Entrena cuando quieras.' }); }
          break;
        case 'close': closeModal(); break;
        case 'to-hub': view = { type: 'hub' }; render(); break;
        case 'to-tests': backToTests(); break;
        case 'adjust': view = { type: 'wizard', step: 1, adjust: true }; render(); break;
        case 'to-recs': view = { type: 'summary' }; render(); break;
        case 'to-plan': view = { type: 'plan' }; render(); break;
        case 'plan-save': savePlanDraft(); break;
        case 'mental-start': startMental('summary'); break;
        case 'mental-hub': startMental('hub'); break;
        case 'mental-delete': mentalDelete(); break;
        case 'start-wizard': openWizard(profile ? PR.firstIncompleteStep(profile) : 1); break;
        case 'restart': restart(); break;
      }
    });
    m.addEventListener('change', e => {
      if (view && /^tk-/.test(view.type) && onTestsChange(e)) return;
      const sel = e.target.closest('[data-grade]');
      if (!sel || !profile) return;
      setGrade(sel.dataset.grade, sel.value);
      refreshNext();
    });
    m.addEventListener('input', e => {
      if (view && /^tk-/.test(view.type) && onTestsInput(e)) return;
      if (e.target.id !== 'cx-other') return;
      profile.equipmentOther = e.target.value.slice(0, 60);
    });
    document.addEventListener('keydown', e => { if (e.key === 'Escape' && welcomeEl) { welcomeLater(); return; } if (e.key === 'Escape' && view) { if (view.type === 'wizard') saveDraftAndClose(); else closeModal(); } });
  }

  // ============================================
  // ARRANQUE
  // ============================================
  function init() {
    bindModal();
    const item = $('train-gear-profile');
    if (item && ENABLED()) {
      item.addEventListener('click', () => {
        const menu = $('train-gear-menu'); if (menu) menu.classList.add('hidden');
        const btn = $('train-new-plan-btn'); if (btn) btn.setAttribute('aria-expanded', 'false');
        if (!loaded) { toast('Cargando tu perfil…', 'info'); return; }
        if (!profile) openWizard(1); else openHub();
      });
    }
    const testsItem = $('train-gear-tests');
    if (testsItem) testsItem.addEventListener('click', () => {
      const menu = $('train-gear-menu'); if (menu) menu.classList.add('hidden');
      const btn = $('train-new-plan-btn'); if (btn) btn.setAttribute('aria-expanded', 'false');
      window.KruxCoach.openTests();
    });
    firebase.auth().onAuthStateChanged(onUser);
    const tv = $('train-view');
    if (tv && window.MutationObserver && ENABLED()) new MutationObserver(() => maybeWelcome()).observe(tv, { attributes: true, attributeFilter: ['class'] });
    document.addEventListener('krux:train-refresh', () => { if (ENABLED() && uid && loaded) renderCard(); });
    window.addEventListener('online', () => { if (uid && (dirty.profile || dirty.mental)) persist(dirty.profile ? 'profile' : 'mental'); });
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && uid && (dirty.profile || dirty.mental)) persist(dirty.profile ? 'profile' : 'mental'); });
  }

  // «Crear plan → Con asistente»: el cuestionario completo desde la primera pregunta, con lo ya respondido marcado, y al final el plan
  let starting = false;
  async function startAssistant() {
    if (!uid) { toast('Inicia sesión para usar el asistente', 'info'); return; }
    if (starting) return;
    if (!loaded) {
      starting = true;
      try { await loadAll(); } finally { starting = false; }
      if (!uid) return;
    }
    hideWelcome(true);
    if (profile && profile.status === 'completed') { view = { type: 'wizard', step: 1, adjust: true, entry: true }; render(); openModal(); }
    else openWizard(1);
  }

  window.KruxCoach = {
    enabled: ENABLED,
    startAssistant,
    state: () => ({ uid, profile, mental, dirty: { ...dirty }, loaded, loadFailed }),
    openProfile: () => { if (!profile) openWizard(1); else openHub(); },
    openMental: () => { if (!profile) { openWizard(1); return; } startMental('hub'); openModal(); },
    openPlanSession,
    openTests: async () => {
      if (!uid) { toast('Inicia sesión para hacer los tests', 'info'); return; }
      if (!loaded) await loadAll();
      await openTests('menu'); openModal();
    },
    fingersForPlan: () => fingersForPlan(),
    // Resultados de tests para Progreso (solo lectura; se cargan una vez si hace falta)
    testResults: async () => { if (uid && !testsLoaded) await loadTests(); return { loaded: testsLoaded, list: testResults.slice() }; },
    recommendations: () => recs,
    reload: loadAll,
    flush: () => persist(dirty.profile ? 'profile' : 'mental')
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
}());
