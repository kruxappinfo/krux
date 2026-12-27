// ================== ACTIVIDAD — INTERFAZ (Global, Roca y Rocódromo) ==================
// Cada bloque tiene su propio periodo (S.periods); el calendario (S.cal) es común a las tres vistas. Los cálculos de sesiones,
// días y resúmenes están en activity-stats.js.
// Pinta las secciones de #activity-view a partir de las ascensiones que ya carga
// loadActivityData() en app_3.js (una sola lectura de Firestore: aquí no se pide nada nuevo
// salvo los GeoJSON estáticos de las escuelas para leer la longitud de las vías).
//
// Reutiliza de app_3.js: parseAscentDate, isGymAscent, calculateAndUpdateStats (+ spans stat-*),
// _rocoGradeIndex/_rocoMaxGrade/_rocoAvgGrade, GYM_ROCO_GRADE_SCALE, STYLE_LABELS,
// _navigateToGymOnMap, getProjects (user-features.js), getGradeColor (maplibre-config.js),
// getSectorGalleryImages (sector-images.js) y los datos de _gthDefs/_gthMeasures (tests físicos).
(function () {
  'use strict';

  const $ = id => document.getElementById(id);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const nf = { format: n => String(Math.round(Number(n))).replace(/\B(?=(\d{3})+(?!\d))/g, '.') };
  const nf1 = new Intl.NumberFormat('es-ES', { maximumFractionDigits: 1 });
  const pad = n => String(n).padStart(2, '0');
  const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
  const MONTHS = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
  const MONTHS_LONG = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];

  // ── Fechas ───────────────────────────────────────────────────────────
  const dkey = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const startOfDay = d => new Date(d.getFullYear(), d.getMonth(), d.getDate());
  const endOfDay = d => new Date(d.getFullYear(), d.getMonth(), d.getDate(), 23, 59, 59, 999);
  const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
  const mondayOf = d => addDays(startOfDay(d), -((d.getDay() + 6) % 7));
  const fmtDay = d => `${d.getDate()} ${MONTHS[d.getMonth()]}`;
  const fmtDayYear = d => `${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
  const fromInput = s => { const [y, m, d] = String(s).split('-').map(Number); return new Date(y, m - 1, d); };
  const relDays = d => {
    const n = Math.floor((startOfDay(new Date()) - startOfDay(d)) / 86400000);
    if (n <= 0) return 'Hoy';
    if (n === 1) return 'Ayer';
    if (n < 30) return `Hace ${n} días`;
    const mo = Math.floor(n / 30);
    return mo < 12 ? `Hace ${mo} ${mo === 1 ? 'mes' : 'meses'}` : `Hace ${Math.floor(n / 365)} ${Math.floor(n / 365) === 1 ? 'año' : 'años'}`;
  };

  // ── Iconos (trazo 1.75, como el resto de KRUX) ───────────────────────
  const ico = (body, s = 18) => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;
  const I = {
    chevron: ico('<path d="m9 18 6-6-6-6"/>', 18),
    down: ico('<path d="m6 9 6 6 6-6"/>', 16),
    close: ico('<path d="M18 6 6 18M6 6l12 12"/>', 20),
    route: ico('<path d="M3 17l5-5 4 4 8-8"/><path d="M15 8h5v5"/>'),
    peak: ico('<path d="m3 20 7-14 4 8 2-3 5 9z"/>'),
    gauge: ico('<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>'),
    calendar: ico('<rect x="4" y="5" width="16" height="15" rx="2"/><path d="M16 3v4M8 3v4M4 10h16"/><path d="m9.5 15 2 2 3.5-3.5"/>'),
    zap: ico('<path d="M13 2 3 14h9l-1 8 10-12h-9z"/>'),
    flame: ico('<path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.4-.5-2-1-3-1.1-2.2-.2-4.2 2-6 .5 2.5 2 4.1 4 6a7 7 0 1 1-14 2c0-1.2.4-2.3 1-3 .5 1 1 2 2.5 2.5z"/>'),
    star: ico('<path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z"/>'),
    trend: ico('<path d="M3 17l6-6 4 4 8-8"/><path d="M14 7h7v7"/>'),
    bars: ico('<path d="M5 20V10M10 20V4M15 20v-7M20 20v-11"/>'),
    target: ico('<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>'),
    pin: ico('<path d="M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 0 1 16 0z"/><circle cx="12" cy="10" r="3"/>', 15),
    ruler: ico('<path d="M21.3 8.7 8.7 21.3a1 1 0 0 1-1.4 0L2.7 16.7a1 1 0 0 1 0-1.4L15.3 2.7a1 1 0 0 1 1.4 0l4.6 4.6a1 1 0 0 1 0 1.4z"/><path d="m7.5 10.5 2 2M10.5 7.5l2 2M13.5 4.5l2 2M4.5 13.5l2 2"/>'),
    check: ico('<path d="m20 6-11 11-5-5"/>', 16),
    info: ico('<circle cx="12" cy="12" r="9"/><path d="M12 16v-4M12 8h.01"/>', 16),
    arrUp: ico('<path d="M12 19V5M6 11l6-6 6 6"/>', 13),
    arrDown: ico('<path d="M12 5v14M6 13l6 6 6-6"/>', 13),
  };

  // ── Hitos de altura (metros escalados) ──────────────────────────────
  // kind: estructura = altura total de la construcción (incluye antena, pedestal o chapitel)
  //       pared      = desnivel de la pared desde su base
  //       montana    = elevación sobre el nivel del mar (no es una altura de construcción)
  const KIND = {
    estructura: 'Altura total de la estructura',
    pared: 'Desnivel de la pared desde su base',
    montana: 'Elevación sobre el nivel del mar',
  };
  const MILESTONES = [
    { id: 'acueducto', name: 'el Acueducto de Segovia', short: 'Acueducto de Segovia', m: 28, kind: 'estructura', note: 'Altura máxima del puente, en la plaza del Azoguejo (28,1 m).' },
    { id: 'piramide', name: 'la Gran Pirámide de Guiza', short: 'Gran Pirámide', m: 139, kind: 'estructura', note: 'Altura actual (≈138,5 m); en origen medía unos 146 m.' },
    { id: 'cristal', name: 'la Torre de Cristal', short: 'Torre de Cristal', m: 249, kind: 'estructura', note: 'El rascacielos más alto de Madrid y de España.' },
    { id: 'cntower', name: 'la CN Tower', short: 'CN Tower', m: 553, kind: 'estructura', note: 'Torre de Toronto, con la antena.' },
    { id: 'montserrat', name: 'Montserrat', short: 'Montserrat', m: 1236, kind: 'montana', note: 'Cota de Sant Jeroni, la cima de Montserrat.' },
    { id: 'eiger', name: 'la cara norte del Eiger', short: 'Cara norte del Eiger', m: 1800, kind: 'pared', note: 'Unos 1.800 m de pared en los Alpes suizos.' },
    { id: 'estats', name: "la Pica d'Estats", short: "Pica d'Estats", m: 3143, kind: 'montana', note: 'Cota de la cima, la más alta de Cataluña.' },
    { id: 'cervino', name: 'el Cervino', short: 'Cervino', m: 4478, kind: 'montana', note: 'Cota de la cima del Matterhorn.' },
    { id: 'elbrus', name: 'el Elbrus', short: 'Elbrus', m: 5642, kind: 'montana', note: 'Cota de la cima, la más alta del Cáucaso.' },
    { id: 'denali', name: 'el Denali', short: 'Denali', m: 6190, kind: 'montana', note: 'Cota de la cima, la más alta de Norteamérica.' },
    { id: 'annapurna', name: 'el Annapurna', short: 'Annapurna', m: 8091, kind: 'montana', note: 'Cota de la cima sobre el nivel del mar.' },
    { id: 'pisa', name: 'la Torre de Pisa', short: 'Torre de Pisa', m: 57, kind: 'estructura', note: 'Altura aproximada (≈56–57 m según el lado que se mida).' },
    { id: 'libertad', name: 'la Estatua de la Libertad', short: 'Estatua de la Libertad', m: 93, kind: 'estructura', note: 'Del suelo a la antorcha, incluido el pedestal.' },
    { id: 'bigben', name: 'el Big Ben (Elizabeth Tower)', short: 'Big Ben', m: 96, kind: 'estructura', note: 'Altura total de la torre.' },
    { id: 'eiffel', name: 'la Torre Eiffel', short: 'Torre Eiffel', m: 330, kind: 'estructura', note: 'Con antenas (330 m); sin ellas mide unos 300 m.' },
    { id: 'empire', name: 'el Empire State Building', short: 'Empire State', m: 443, kind: 'estructura', note: 'Hasta la punta de la antena (443 m); el tejado está a 381 m.' },
    { id: 'burj', name: 'el Burj Khalifa', short: 'Burj Khalifa', m: 828, kind: 'estructura', note: 'Altura total con la aguja.' },
    { id: 'capitan', name: 'la pared de El Capitán', short: 'El Capitán', m: 900, kind: 'pared', note: 'Pared de Yosemite, unos 900 m desde la base.' },
    { id: 'naranjo', name: 'el Naranjo de Bulnes', short: 'Naranjo de Bulnes', m: 2519, kind: 'montana', note: 'Cota de la cima sobre el nivel del mar (2.519 m), no desnivel de la pared.' },
    { id: 'mulhacen', name: 'el Mulhacén', short: 'Mulhacén', m: 3479, kind: 'montana', note: 'Cota de la cima sobre el nivel del mar.' },
    { id: 'teide', name: 'el Teide', short: 'Teide', m: 3715, kind: 'montana', note: 'Cota de la cima sobre el nivel del mar (la base está bajo el mar).' },
    { id: 'montblanc', name: 'el Mont Blanc', short: 'Mont Blanc', m: 4806, kind: 'montana', note: 'Cota de la cima sobre el nivel del mar (varía con el hielo de la cumbre).' },
    { id: 'kili', name: 'el Kilimanjaro', short: 'Kilimanjaro', m: 5895, kind: 'montana', note: 'Cota de la cima sobre el nivel del mar.' },
    { id: 'aconcagua', name: 'el Aconcagua', short: 'Aconcagua', m: 6961, kind: 'montana', note: 'Cota de la cima sobre el nivel del mar.' },
    { id: 'k2', name: 'el K2', short: 'K2', m: 8611, kind: 'montana', note: 'Cota de la cima sobre el nivel del mar.' },
    { id: 'everest', name: 'el Everest', short: 'Everest', m: 8849, kind: 'montana', note: 'Cota de la cima sobre el nivel del mar (8.848,86 m).' },
  ].sort((a, b) => a.m - b.m);

  // ── Estado ───────────────────────────────────────────────────────────
  const S = {
    items: [], rock: [], sends: [], gym: [], gymSends: [],
    loaded: false,
    all: [], groups: [], itemOf: new Map(),   // registros y sesiones para activity-stats.js
    scope: 'global',                          // 'global' | 'rock' | 'gym'
    periods: {},                              // bloque → { p, custom }; sin tocar, «Este año»
    perfMore: false,
    metersById: new Map(), metersReady: false, metersToken: 0,
    viasIdx: new Map(),
    evoPeriod: 'month', evoCustom: null, evoView: 'vol', evoSel: null,
    pyrState: 'sent', pyrStyle: '',      // estado de la vía y modalidad: dos filtros distintos
    recMore: false,
    placesTab: 'school',
    gymType: 'route', gymState: 'sent', gymStyle: '', gymMore: false,   // vías indoor y boulder, siempre por separado
    page: null, pageScroll: 0, sessState: 'all', sessStyle: '', sessType: '', sessKind: '', sessShown: 20,   // page: null | 'global' | 'rock' | 'gym' | 'blocks'
    globalMore: false,
    thumbs: new Map(),
    climb: [], climbToken: 0,
    cal: { mode: 'month', y: new Date().getFullYear(), m: new Date().getMonth(), day: null },
  };

  // ── Helpers de datos ────────────────────────────────────────────────
  const rank = g => (typeof _rocoGradeIndex === 'function' ? _rocoGradeIndex(g) : -1);
  const scale = i => (typeof GYM_ROCO_GRADE_SCALE !== 'undefined' ? GYM_ROCO_GRADE_SCALE[i] : null);
  const gcolor = g => (typeof getGradeColor === 'function' ? getGradeColor(String(g || '').toLowerCase()) : '#888');
  const styleLabel = s => (typeof STYLE_LABELS !== 'undefined' && STYLE_LABELS[s]) || ({ flash: 'Flash', redpoint: 'Redpoint', onsight: 'A vista', project: 'Intento', toprope: 'Top rope' }[s]) || s || '';
  const isFlash = a => a.style === 'flash' || a.style === 'onsight';
  const place = a => ({ school: a.schoolName || a.school || '', sector: a.sectorName || a.sector || '' });
  const knownSchool = id => typeof MAPLIBRE_SCHOOLS !== 'undefined' && id && !!MAPLIBRE_SCHOOLS[id];
  const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;

  function gradeStats(list) {
    const r = list.map(i => rank(i.a.grade)).filter(x => x >= 0);
    if (!r.length) return { max: null, min: null, avg: null, maxI: -1, minI: -1, avgI: -1 };
    const maxI = Math.max(...r), minI = Math.min(...r), avgI = Math.round(r.reduce((s, x) => s + x, 0) / r.length);
    return { max: scale(maxI), min: scale(minI), avg: scale(avgI), maxI, minI, avgI };
  }

  const Stats = window.KruxActivityStats;
  const inRange = (it, from, to) => it.d && it.d >= from && it.d <= to;

  // Rango de un periodo y el inmediatamente anterior (misma duración)
  function periodRange(p, custom) {
    const now = new Date();
    let from, to;
    if (p === 'week') { from = mondayOf(now); to = endOfDay(addDays(from, 6)); }
    else if (p === 'month') { from = new Date(now.getFullYear(), now.getMonth(), 1); to = endOfDay(new Date(now.getFullYear(), now.getMonth() + 1, 0)); }
    else if (p === 'year') { from = new Date(now.getFullYear(), 0, 1); to = endOfDay(new Date(now.getFullYear(), 11, 31)); }
    else if (p === 'custom' && custom) { from = startOfDay(custom.from); to = endOfDay(custom.to); }
    else return null;
    let pf, pt;
    if (p === 'week') { pf = addDays(from, -7); pt = endOfDay(addDays(from, -1)); }
    else if (p === 'month') { pf = new Date(from.getFullYear(), from.getMonth() - 1, 1); pt = endOfDay(new Date(from.getFullYear(), from.getMonth(), 0)); }
    else if (p === 'year') { pf = new Date(from.getFullYear() - 1, 0, 1); pt = endOfDay(new Date(from.getFullYear() - 1, 11, 31)); }
    else { const days = Math.round((startOfDay(to) - from) / 86400000) + 1; pt = endOfDay(addDays(from, -1)); pf = addDays(from, -days); }
    return { from, to, pf, pt };
  }

  const PERIOD_TXT = { week: 'Esta semana', month: 'Este mes', year: 'Este año', todo: 'Todo', custom: 'Personalizado' };
  const PREV_TXT = { week: 'semana anterior', month: 'mes anterior', year: 'año anterior', custom: 'periodo anterior' };
  const shortDay = d => `${pad(d.getDate())}/${pad(d.getMonth() + 1)}`;
  const customTxt = c => (c ? `${shortDay(c.from)} - ${shortDay(c.to)}` : 'Personalizado');

  function delta(cur, prev) {
    if (!prev) return null;
    return Math.round(((cur - prev) / prev) * 100);
  }

  // Variación pequeña bajo una cifra (↑ +12% · = igual)
  function trend(pct, suffix = '') {
    if (pct == null) return '';
    if (pct === 0) return `<span class="ax-trend is-flat">= igual${suffix}</span>`;
    return `<span class="ax-trend ${pct > 0 ? 'is-up' : 'is-down'}">${pct > 0 ? I.arrUp : I.arrDown}${pct > 0 ? '+' : ''}${pct}%${suffix}</span>`;
  }
  function trendSteps(cur, prev, unitOne, unitMany) {
    if (cur < 0 || prev < 0) return '';
    const s = cur - prev;
    if (s === 0) return '<span class="ax-trend is-flat">= igual</span>';
    return `<span class="ax-trend ${s > 0 ? 'is-up' : 'is-down'}">${s > 0 ? I.arrUp : I.arrDown}${s > 0 ? '+' : ''}${s} ${Math.abs(s) === 1 ? unitOne : unitMany}</span>`;
  }

  // ── Piezas de interfaz ──────────────────────────────────────────────
  // Selector desplegable con aspecto de píldora (control nativo: accesible y sin dependencias)
  function select(action, current, opts, label) {
    return `<label class="ax-select"><select data-ax-change="${action}" aria-label="${esc(label)}">${opts.map(([v, l]) => `<option value="${v}"${v === current ? ' selected' : ''}>${esc(l)}</option>`).join('')}</select>${I.down}</label>`;
  }
  function seg(action, current, opts, label) {
    return `<div class="ax-seg" role="group" aria-label="${esc(label)}">${opts.map(([v, l]) => `<button type="button" class="ax-seg-btn${v === current ? ' is-active' : ''}" data-ax="${action}" data-v="${v}" aria-pressed="${v === current}">${l}</button>`).join('')}</div>`;
  }
  const panelHead = (title, right = '') => `<header class="ax-panel-head"><h2 class="ax-h2">${title}</h2>${right}</header>`;
  const moreBtn = (action, open, lessTxt = 'Ver menos', moreTxt = 'Ver todas') => `<button type="button" class="ax-head-link" data-ax="${action}" aria-expanded="${open}">${open ? lessTxt : moreTxt}${I.chevron}</button>`;

  // Periodo de cada bloque: cambiar uno no afecta a los demás
  const per = b => S.periods[b] || (S.periods[b] = { p: 'year', custom: null });
  const currentRange = b => periodRange(per(b).p, per(b).custom);   // null = todo
  const periodSelect = b => select('period', per(b).p, [['week', 'Esta semana'], ['month', 'Este mes'], ['year', 'Este año'], ['todo', 'Todo'], ['custom', per(b).p === 'custom' ? customTxt(per(b).custom) : 'Personalizado']], 'Periodo de este bloque')
    .replace('<select ', `<select data-block="${b}" `);
  const BLOCKS = () => ({
    'global-meters': renderGlobalMeters, 'global-summary': renderGlobalSummary, perf: renderPerf, comfort: renderComfort, pyramid: renderPyramid, meters: renderMeters,
    'gym-summary': renderGymSummary, 'gym-comfort': renderGymComfort, 'gym-pyramid': renderGymPyramid, 'page-global': renderPage, 'page-rock': renderPage, 'page-gym': renderPage,
  });
  const drawBlock = b => BLOCKS()[b]();
  function renderPeriod() { renderGlobalMeters(); renderGlobalSummary(); renderPerf(); renderComfort(); renderPyramid(); renderMeters(); renderGymSummary(); renderGymComfort(); renderGymPyramid(); renderPage(); }
  const dayRange = (from, to) => ({ from: from ? dkey(from) : null, to: to ? dkey(to) : null });
  const periodTxt = b => (per(b).p === 'custom' ? customTxt(per(b).custom) : per(b).p === 'todo' ? 'Todo tu historial' : PERIOD_TXT[per(b).p]);
  // Registros y sesiones de una modalidad (null = todas) entre dos días
  const pick = (kind, { from, to }) => ({
    items: S.all.filter(i => (!kind || i.kind === kind) && Stats.inPeriod(i, from, to)),
    groups: S.groups.filter(g => (!kind || g.kind === kind) && Stats.inPeriod(g, from, to)),
  });
  const pickPeriod = (kind, b) => { const r = currentRange(b); return pick(kind, r ? dayRange(r.from, r.to) : {}); };
  const oldItems = list => list.map(x => S.itemOf.get(x.a)).filter(Boolean);

  // ── Hoja inferior (detalles) ────────────────────────────────────────
  let sheetEl = null, sheetPrevFocus = null, sheetOnClose = null;
  function closeSheet(applied) {
    if (!sheetEl) return;
    sheetEl.remove();
    sheetEl = null;
    document.removeEventListener('keydown', onSheetKey);
    const cb = sheetOnClose; sheetOnClose = null;
    if (cb && !applied) cb();
    try { sheetPrevFocus?.focus({ preventScroll: true }); } catch (_) { /* sin foco */ }
  }
  function onSheetKey(e) { if (e.key === 'Escape') closeSheet(); }
  function openSheet({ title, subtitle = '', html, onClose }) {
    closeSheet(true);
    sheetPrevFocus = document.activeElement;
    sheetOnClose = onClose || null;
    const el = document.createElement('div');
    el.className = 'ax-sheet-overlay';
    el.innerHTML = `<div class="ax-sheet" role="dialog" aria-modal="true" aria-label="${esc(title)}">
      <div class="ax-sheet-grab" aria-hidden="true"></div>
      <header class="ax-sheet-head">
        <div><h2>${esc(title)}</h2>${subtitle ? `<p>${esc(subtitle)}</p>` : ''}</div>
        <button type="button" class="ax-icon-btn" data-ax-close aria-label="Cerrar">${I.close}</button>
      </header>
      <div class="ax-sheet-body">${html}</div>
    </div>`;
    el.addEventListener('click', e => { if (e.target === el || e.target.closest('[data-ax-close]')) closeSheet(); });
    document.body.appendChild(el);
    sheetEl = el;
    document.addEventListener('keydown', onSheetKey);
    el.querySelector('[data-ax-close]')?.focus({ preventScroll: true });
    hydrateThumbs(el);
    return el;
  }

  // ── Fotos reales de sector (si existen) ─────────────────────────────
  function thumbFor(schoolId, sector) {
    if (!schoolId || !sector || typeof getSectorGalleryImages !== 'function') return Promise.resolve(null);
    const k = `${schoolId}|${sector}`;
    if (!S.thumbs.has(k)) {
      S.thumbs.set(k, getSectorGalleryImages(schoolId, sector)
        .then(async imgs => {
          const url = (imgs && imgs[0] && imgs[0].url) || null;
          // Escuela descargada: la miniatura sale del dispositivo
          const local = url && typeof KxOffline !== 'undefined' ? await KxOffline.photoUrl(url) : null;
          return local || url;
        })
        .catch(() => null));
    }
    return S.thumbs.get(k);
  }
  function hydrateThumbs(root) {
    (root || document).querySelectorAll('[data-thumb-school]').forEach(el => {
      if (el.dataset.thumbDone || !el.dataset.thumbSchool || !el.dataset.thumbSector) return;
      el.dataset.thumbDone = '1';
      thumbFor(el.dataset.thumbSchool, el.dataset.thumbSector).then(url => {
        if (!url || !el.isConnected) return;
        el.style.setProperty('--ax-photo', `url("${String(url).replace(/"/g, '%22')}")`);
        el.classList.add('has-photo');
      });
    });
  }
  const photoAttr = (schoolId, sector) => (schoolId && sector ? ` data-thumb-school="${esc(schoolId)}" data-thumb-sector="${esc(sector)}"` : '');

  // ── Normalización de ascensiones ────────────────────────────────────
  function normalize(all) {
    S.items = (all || []).map(a => ({ a, d: parseAscentDate(a.date), gym: isGymAscent(a), send: a.style !== 'project', key: a.id || `${a.routeId}|${a.date}` }))
      .sort((x, y) => (y.d || 0) - (x.d || 0));
    S.rock = S.items.filter(i => !i.gym);
    S.sends = S.rock.filter(i => i.send);
    S.gym = S.items.filter(i => i.gym);
    S.gymSends = S.gym.filter(i => i.send);
    S.itemOf = new Map(S.items.map(i => [i.a, i]));
    S.all = Stats.normalize(all, { isGym: isGymAscent, gradeRank: typeof kxGradeRank === 'function' ? kxGradeRank : null });
    regroup();
  }
  // clockComplete no se usa: KruxSession.list solo trae las últimas sesiones y no avisa si falla la red
  function regroup() { S.groups = Stats.groupSessions(S.all, S.climb); }

  // ── Longitud real de las vías (GeoJSON de la escuela) ───────────────
  // La regla de longitudes (un largo, multilargo, variantes ambiguas) y el índice de vías viven en climb-session.js,
  // compartidos con las sesiones de escalada para que ambos cuenten los mismos metros.
  const lengthOf = p => kxsRouteLength(p);
  const loadViasIndex = schoolId => (knownSchool(schoolId) ? kxsLoadViasIndex(schoolId) : Promise.resolve(null));
  function metersFor(idx, a) {
    if (!idx || a.routeId == null || a.routeId === '') return null;
    return kxsPickMeters(idx.get(String(a.routeId)), a.routeName);
  }
  async function resolveMeters() {
    const token = ++S.metersToken;
    S.metersById = new Map();
    S.metersReady = false;
    const schools = [...new Set(S.sends.map(i => i.a.schoolId).filter(Boolean))];
    const idxs = await Promise.all(schools.map(async s => [s, await loadViasIndex(s)]));
    if (token !== S.metersToken) return;
    const by = new Map(idxs);
    S.sends.forEach(i => S.metersById.set(i.key, metersFor(by.get(i.a.schoolId), i.a)));
    S.metersReady = true;
    renderMeters();
    renderGlobalMeters();
    renderRecords();
  }
  const mOf = it => S.metersById.get(it.key);

  // ══════════════════════════════════════════════════════════════════
  // PROYECTO ACTIVO
  // ══════════════════════════════════════════════════════════════════
  function projectsList() {
    const list = typeof getProjects === 'function' ? getProjects() : [];
    const t = p => { const v = p.addedAt; const d = v && v.toDate ? v.toDate() : (v ? new Date(v) : null); return d && !isNaN(d) ? d.getTime() : 0; };
    return list.slice().sort((a, b) => t(b) - t(a));
  }

  function projectSlide(p, n, total) {
    // El id se repite entre escuelas y el proyecto no guarda la suya: si el nombre no coincide, es otra vía
    const nm = v => String(v || '').trim().toLowerCase();
    const tries = S.rock.filter(i => String(i.a.routeId) === String(p.id) && (!nm(p.name) || !nm(i.a.routeName) || nm(p.name) === nm(i.a.routeName)));
    const attempts = tries.reduce((s, i) => s + (parseInt(i.a.tries, 10) > 0 ? parseInt(i.a.tries, 10) : 1), 0);
    const sent = tries.some(i => i.send);
    const last = tries.find(i => i.d);
    const days = new Set(tries.filter(i => i.d).map(i => dkey(i.d))).size;
    const ref = tries[0] ? tries[0].a : null;
    const pl = ref ? place(ref) : { school: '', sector: '' };
    const placeTxt = [pl.school, pl.sector ? `Sector ${pl.sector}` : ''].filter(Boolean).join(' · ');
    const go = ref && knownSchool(ref.schoolId)
      ? `<button type="button" class="ax-project-go" data-ax="place-go" data-school="${esc(ref.schoolId)}" aria-label="Ver ${esc(p.name || 'la vía')} en el mapa">${I.chevron}</button>` : '';
    return `<article class="ax-project" role="group" aria-roledescription="proyecto" aria-label="${n + 1} de ${total}"${ref ? photoAttr(ref.schoolId, pl.sector) : ''}>
      <div class="ax-project-body">
        <span class="ax-project-eyebrow">Proyecto activo</span>
        ${total > 1 ? `<span class="ax-project-count">${n + 1} de ${total}</span>` : ''}
        <div class="ax-project-grade">${esc(p.grade || '?')}</div>
        <h2 class="ax-project-name">${esc(p.name || 'Vía sin nombre')}</h2>
        <p class="ax-project-place">${placeTxt ? `${I.pin}<span>${esc(placeTxt)}</span>` : '<span>Guardado en tus proyectos</span>'}</p>
        ${go}
      </div>
      <dl class="ax-project-stats">
        <div><dd>${tries.length ? attempts : '—'}</dd><dt>Intentos</dt></div>
        <div><dd>${tries.length ? days : '—'}</dd><dt>${days === 1 ? 'Sesión' : 'Sesiones'}</dt></div>
        <div><dd>${sent ? 'Encadenado' : (last ? relDays(last.d) : 'Sin intentos')}</dd><dt>${sent ? 'Estado' : 'Último intento'}</dt></div>
      </dl>
    </article>`;
  }

  function renderProject() {
    const el = $('ax-project');
    if (!el) return;
    const list = projectsList();
    if (!list.length) {
      el.innerHTML = `<div class="ax-project-empty">
          <span class="ax-eyebrow">Proyecto activo</span>
          <h2>Elige tu próximo objetivo</h2>
          <p>Guarda una vía como proyecto desde el mapa: aquí verás tus intentos, tus sesiones y cuándo la encadenas.</p>
          <button type="button" class="ax-btn" data-ax="goto-map">Buscar una vía en el mapa</button>
        </div>`;
      return;
    }
    el.innerHTML = `<div class="ax-project-track" data-ax-track tabindex="0" aria-label="Proyectos activos">${list.map((p, n) => projectSlide(p, n, list.length)).join('')}</div>
      ${list.length > 1 ? `<div class="ax-dots" aria-hidden="true">${list.map((_, n) => `<i class="${n === 0 ? 'is-on' : ''}"></i>`).join('')}</div>` : ''}`;
    const track = el.querySelector('[data-ax-track]');
    const dots = [...el.querySelectorAll('.ax-dots i')];
    if (dots.length) track.addEventListener('scroll', () => {
      const i = Math.round(track.scrollLeft / Math.max(1, track.clientWidth));
      dots.forEach((d, k) => d.classList.toggle('is-on', k === i));
    }, { passive: true });
    hydrateThumbs(el);
  }

  // ══════════════════════════════════════════════════════════════════
  // TU RENDIMIENTO
  // ══════════════════════════════════════════════════════════════════
  function renderPerf() {
    const el = $('ax-perf');
    if (!el) return;
    const rng = currentRange('perf');
    const now = pickPeriod('rock', 'perf'), before = rng ? pick('rock', dayRange(rng.pf, rng.pt)) : null;
    const curN = now.items.filter(i => i.send), prevN = before ? before.items.filter(i => i.send) : null;
    const cur = oldItems(curN), prev = prevN ? oldItems(prevN) : null;

    // El grado medio y parte de las secundarias siguen saliendo del cálculo original de la app (rellena los nodos stat-*):
    // su escala no se ha podido revisar, así que no se sustituye. Lo demás viene de activity-stats.js.
    calculateAndUpdateStats(cur.map(i => i.a));
    const g = id => (document.getElementById(id)?.innerHTML || '-');
    const cs = gradeStats(cur), ps = prev ? gradeStats(prev) : null;
    const days = Stats.activeDays(now.groups);
    const daysN = days.size, prevDays = before ? Stats.activeDays(before.groups).size : 0;
    const flash = Stats.flashRate(now.items).pct;
    const streak = bestStreak([...days.keys()].map(k => ({ d: fromInput(k) })));

    const metric = (val, label, extra) => `<div class="ax-metric"><strong class="ax-metric-val">${val}</strong><span class="ax-metric-lbl">${label}</span>${extra || '<span class="ax-trend is-flat"></span>'}</div>`;
    const secondary = [
      ['Flash rate', flash == null ? '—' : `${flash}%`], ['Mejor racha', plural(streak, 'día', 'días')],
      ['Intentos totales', Stats.attempts(now.items)], ['Intentos por vía', g('stat-avg-tries')],
      ['Vías valoradas', g('stat-rated-routes')], ['Valoración media', g('stat-avg-rating')], ['Escuelas visitadas', g('stat-schools-count')],
      ['Sectores visitados', g('stat-sectors-count')], ['Estilo predominante', g('stat-main-style')],
    ];
    el.innerHTML = `<article class="ax-panel">
      ${panelHead('Tu rendimiento', periodSelect('perf'))}
      <div class="ax-metrics">
        ${metric(cur.length, 'Vías encadenadas', prev ? trend(delta(cur.length, prev.length)) : '')}
        ${metric(Stats.maxGrade(now.items) || '—', 'Grado máximo', prev ? trendSteps(cs.maxI, ps.maxI, 'grado', 'grados') : '')}
        ${metric(g('stat-avg-grade'), 'Grado medio', prev ? trendSteps(cs.avgI, ps.avgI, 'grado', 'grados') : '')}
        ${metric(daysN, 'Días escalando', prev ? trend(delta(daysN, prevDays)) : '')}
      </div>
      <dl class="ax-kv-list" id="ax-perf-more"${S.perfMore ? '' : ' hidden'}>
        ${secondary.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}
      </dl>
      <button type="button" class="ax-link" data-ax="perf-more" aria-expanded="${S.perfMore}" aria-controls="ax-perf-more">${S.perfMore ? 'Menos estadísticas' : 'Más estadísticas'}${I.down}</button>
    </article>`;
  }

  // ══════════════════════════════════════════════════════════════════
  // RANGO DE COMODIDAD
  // ══════════════════════════════════════════════════════════════════
  function comfortPanel(items, type, block, tools = '') {
    const r = Stats.comfortRange(items, { type });
    const head = panelHead('Rango de comodidad', periodSelect(block)) + tools;
    const boulder = type === 'boulder', unit = n => (boulder ? plural(n, 'bloque', 'bloques') : plural(n, 'vía', 'vías'));
    if (!r.enough) {
      return `<article class="ax-panel">${head}<p class="ax-empty">Encadena al menos ${unit(Stats.MIN_FOR_RANGE)} con grado para ver tu rango. ${r.n ? `Llevas ${r.n} en este periodo.` : 'Aún no hay nada en este periodo.'}</p></article>`;
    }
    // Esquema: las posiciones son fijas y lo que cambia son los grados
    const stop = (q, v) => `<span class="ax-cft-q"><small>${q}</small><b>${esc(v)}</b></span>`;
    const end = (l, v) => `<span class="ax-cft-end"><small>${l}</small><b>${esc(v)}</b></span>`;
    return `<article class="ax-panel">${head}
      <div class="ax-cft" role="img" aria-label="Mínimo ${esc(r.min)}, primer cuartil ${esc(r.q1)}, mediana ${esc(r.q2)}, tercer cuartil ${esc(r.q3)}, máximo ${esc(r.max)}">
        ${end('Mín', r.min)}
        <div class="ax-cft-mid"><div class="ax-cft-qs">${stop('Q1', r.q1)}${stop('Q2', r.q2)}${stop('Q3', r.q3)}</div><div class="ax-cft-line"><i></i></div></div>
        ${end('Máx', r.max)}
      </div>
      <p class="ax-caption"><span>${r.q1 === r.q3 ? `La mayoría de lo que encadenas es <strong>${esc(r.q1)}</strong>` : `Te mueves cómodamente entre <strong>${esc(r.q1)}</strong> y <strong>${esc(r.q3)}</strong>`} · ${unit(r.n)}</span></p>
      ${r.other ? `<p class="ax-caption ax-caption--muted"><span>${unit(r.other)} con otra notación de grados no ${r.other === 1 ? 'cuenta' : 'cuentan'} aquí.</span></p>` : ''}
    </article>`;
  }
  function renderComfort() { const el = $('ax-comfort'); if (el) el.innerHTML = comfortPanel(pickPeriod('rock', 'comfort').items, 'route', 'comfort'); }

  // ══════════════════════════════════════════════════════════════════
  // METROS ESCALADOS
  // ══════════════════════════════════════════════════════════════════
  const fmtTimes = x => nf1.format(Math.round(x * 10) / 10);

  function metersIn(rng) {
    const { items } = pick('rock', rng ? dayRange(rng.from, rng.to) : {});
    return Stats.meters(items, it => mOf(S.itemOf.get(it.a)));
  }

  function milestoneState(meters) {
    let idx = -1;
    MILESTONES.forEach((m, i) => { if (meters >= m.m) idx = i; });
    const cur = idx >= 0 ? MILESTONES[idx] : null;
    const next = MILESTONES[idx + 1] || null;
    const base = cur ? cur.m : 0;
    const pct = next ? Math.max(0, Math.min(100, ((meters - base) / (next.m - base)) * 100)) : 100;
    return { idx, cur, next, base, pct, missing: next ? Math.max(0, Math.ceil(next.m - meters)) : 0 };
  }

  // Fotos de los hitos: recortes con fondo transparente en assets/activity/hitos/<id>.webp.
  // Se añade el id aquí al incorporar una foto nueva; sin foto (hoy, el Everest), la tarjeta es solo tipográfica.
  const HITO_PHOTOS = new Set(['pisa', 'libertad', 'bigben', 'eiffel', 'empire', 'burj', 'capitan', 'naranjo', 'mulhacen', 'teide', 'montblanc', 'kili', 'aconcagua', 'k2', 'acueducto', 'piramide', 'cristal', 'cntower', 'montserrat', 'eiger', 'estats', 'cervino', 'elbrus', 'denali', 'annapurna']);
  // Fotos apaisadas (el resto de estructuras son torres verticales)
  const HITO_WIDE = new Set(['capitan', 'acueducto', 'piramide', 'eiger']);
  const hitoIsWide = m => m.kind === 'montana' || HITO_WIDE.has(m.id);
  const hitoPhoto = m => (m && HITO_PHOTOS.has(m.id) ? `assets/activity/hitos/${m.id}.webp` : null);

  function celebrate(rng, st) {
    // Una vez por hito y periodo con fecha fija (no cada vez que se abre la pantalla).
    // La primera visita solo guarda el estado: no se celebran hitos antiguos.
    if (!rng || per('meters').p === 'custom' || !st.cur) return;
    let uid = 'x';
    try { uid = firebase.auth().currentUser?.uid || 'x'; } catch (_) { /* sin sesión */ }
    const key = `krux_act_ms_${uid}_${per('meters').p}_${dkey(rng.from)}`;
    let prev = null;
    try { prev = localStorage.getItem(key); } catch (_) { return; }
    try { if (prev === null || st.idx > parseInt(prev, 10)) localStorage.setItem(key, String(st.idx)); } catch (_) { /* sin almacenamiento */ }
    if (prev !== null && st.idx > parseInt(prev, 10)) {
      $('ax-meters')?.querySelector('.ax-panel')?.classList.add('is-celebrate');
      if (typeof showToast === 'function') showToast(`Nuevo hito: ya has escalado la altura de ${st.cur.name}`, 'success');
    }
  }

  // Cifra, ilustración del hito, equivalencia y progreso: igual en Roca y en Global
  function metersBody({ total, unknown, known, prevTotal, block }) {
    const p = per(block).p, meters = Math.round(total), st = milestoneState(meters);
    let eq;
    if (!known) eq = unknown ? 'Ninguna ascensión de este periodo tiene longitud verificada.' : 'Registra ascensiones para ver tus metros.';
    else if (st.cur) {
      const x = meters / st.cur.m;
      eq = `Equivale a ${Math.round(x * 10) === 10 ? '' : `<strong>${fmtTimes(x)} veces</strong> `}${esc(st.cur.name)}`;
    } else eq = `Camino a ${esc(MILESTONES[0].name)}`;
    const nextTxt = known && st.next
      ? `<strong>${Math.round(st.pct)}%</strong> hacia ${esc(st.next.name)} · faltan ${nf.format(st.missing)} m`
      : (known ? 'Has superado todos los hitos' : '');

    const hitosBtn = `<button type="button" class="ax-round" data-ax="meters-hitos" data-block="${block}" aria-label="Ver hitos y marcas de metros">${I.chevron}</button>`;
    // Sin metros no hay hito que ilustrar: solo la cifra, el motivo y el acceso a los hitos
    if (!known) return `<div class="ax-meters-top is-empty"><div class="ax-meters-num">0<span> m</span></div>${hitosBtn}<p class="ax-meters-eq">${eq}</p></div>`;

    const ref = st.cur || st.next;
    const photo = hitoPhoto(ref);
    return `<div class="ax-meters-top">
        <div class="ax-meters-body">
          <div class="ax-meters-num">${nf.format(meters)}<span> m</span></div>
          <p class="ax-meters-eq">${eq}</p>
          ${prevTotal > 0 && known ? trend(delta(total, prevTotal), ` vs ${PREV_TXT[p]}`) : ''}
        </div>
        ${photo ? `<img class="ax-meters-photo${hitoIsWide(ref) ? '' : ' is-tall'}" src="${photo}" alt="${esc(ref.short)}" width="${hitoIsWide(ref) ? 150 : 84}" height="120" decoding="async">` : ''}
      </div>
      <div class="ax-meters-row">
        <div class="ax-meters-prog">
          ${known && st.next ? `<div class="ax-bar" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.round(st.pct)}" aria-label="Progreso hacia ${esc(st.next.short)}"><i style="width:${st.pct.toFixed(1)}%"></i></div>` : ''}
          ${nextTxt ? `<p class="ax-caption">${nextTxt}</p>` : ''}
        </div>
        ${hitosBtn}
      </div>`;
  }

  function renderMeters() {
    const el = $('ax-meters');
    if (!el) return;
    const sel = periodSelect('meters');
    if (!S.metersReady) {
      el.innerHTML = `<article class="ax-panel ax-meters">${panelHead('Metros escalados', sel)}<div class="ax-skel" style="height:132px"></div></article>`;
      return;
    }
    const rng = currentRange('meters');
    const { total, unknown, known } = metersIn(rng);
    const st = milestoneState(Math.round(total));
    const prevR = rng ? metersIn({ from: rng.pf, to: rng.pt }) : { total: 0 };

    el.innerHTML = `<article class="ax-panel ax-meters">
      ${panelHead('Metros escalados', sel)}
      ${metersBody({ total, unknown, known, prevTotal: prevR.total, block: 'meters' })}
      ${unknown ? `<p class="ax-caption ax-caption--muted">${I.info}<span>${plural(unknown, 'ascensión', 'ascensiones')} sin longitud verificada: cuentan como ascensión pero no suman metros.</span></p>` : ''}
    </article>`;
    celebrate(rng, st);
  }

  function metersRecords() {
    const day = new Map(), month = new Map(), sess = new Map();
    S.sends.forEach(i => {
      const m = mOf(i);
      if (!(m > 0) || !i.d) return;
      const k = dkey(i.d);
      day.set(k, (day.get(k) || 0) + m);
      const mk = `${i.d.getFullYear()}-${pad(i.d.getMonth() + 1)}`;
      month.set(mk, (month.get(mk) || 0) + m);
      const pl = place(i.a);
      const sk = `${k}|${i.a.schoolId || pl.school}|${pl.sector}`;
      const cur = sess.get(sk) || { m: 0, label: `${fmtDayYear(i.d)}${pl.sector ? ' · ' + pl.sector : pl.school ? ' · ' + pl.school : ''}` };
      cur.m += m; sess.set(sk, cur);
    });
    const best = (map, lab) => { let b = null; map.forEach((v, k) => { const m = typeof v === 'number' ? v : v.m; if (!b || m > b.m) b = { m, label: typeof v === 'number' ? lab(k) : v.label }; }); return b; };
    return {
      day: best(day, k => fmtDayYear(fromInput(k))),
      month: best(month, k => { const [y, mo] = k.split('-').map(Number); return `${cap(MONTHS_LONG[mo - 1])} ${y}`; }),
      session: best(sess),
    };
  }

  function hitosSheet(block) {
    const rng = currentRange(block);
    const inPeriod = Math.round(metersIn(rng).total);
    const all = Math.round(metersIn(null).total);
    const rec = metersRecords();
    const rows = MILESTONES.map(m => {
      const reached = all >= m.m;
      return `<li class="ax-hito${reached ? ' is-reached' : ''}">
        <span class="ax-hito-mark">${reached ? I.check : ''}</span>
        ${hitoPhoto(m) ? `<img class="ax-hito-img" src="${hitoPhoto(m)}" alt="" loading="lazy" decoding="async">` : '<span class="ax-hito-img"></span>'}
        <div class="ax-hito-text"><strong>${esc(m.short)}</strong><span>${nf.format(m.m)} m · ${KIND[m.kind]}</span><small>${esc(m.note)}</small></div>
        <span class="ax-hito-x">${all > 0 ? fmtTimes(all / m.m) + '×' : ''}</span>
      </li>`;
    }).join('');
    openSheet({
      title: 'Hitos de altura',
      subtitle: `Total acumulado: ${nf.format(all)} m · ${per(block).p === 'custom' ? customTxt(per(block).custom) : PERIOD_TXT[per(block).p]}: ${nf.format(inPeriod)} m`,
      html: `<div class="ax-mini-grid">
          ${[['Mejor día', rec.day], ['Mejor sesión', rec.session], ['Mejor mes', rec.month]].map(([l, r]) => `<div class="ax-mini"><span>${l}</span><strong>${r ? nf.format(Math.round(r.m)) + ' m' : '—'}</strong><small>${r ? esc(r.label) : 'Sin datos'}</small></div>`).join('')}
        </div>
        <p class="ax-note">${I.info}<span>Solo suman las ascensiones encadenadas con longitud verificada en el mapa de Roka. Las referencias mezclan alturas de construcciones y cotas de montañas; cada una indica a cuál corresponde. El progreso se calcula entre el último hito alcanzado y el siguiente.</span></p>
        <ol class="ax-hitos">${rows}</ol>`,
    });
  }

  // ══════════════════════════════════════════════════════════════════
  // EVOLUCIÓN
  // ══════════════════════════════════════════════════════════════════
  function evoBuckets() {
    const now = new Date();
    const mk = (from, to, label, full) => {
      const all = S.rock.filter(i => inRange(i, from, endOfDay(to)));
      const items = all.filter(i => i.send);
      return { from, to: endOfDay(to), label, full, items, tries: all.length - items.length, count: items.length, g: gradeStats(items), future: from > now };
    };
    const out = [];
    const p = S.evoPeriod;
    if (p === 'week') {
      const m0 = mondayOf(now);
      for (let i = 7; i >= 0; i--) { const f = addDays(m0, -7 * i); out.push(mk(f, addDays(f, 6), `${f.getDate()}/${f.getMonth() + 1}`, `Semana del ${fmtDay(f)}`)); }
    } else if (p === 'month') {
      for (let m = 0; m < 12; m++) {
        const f = new Date(now.getFullYear(), m, 1);
        out.push(mk(f, new Date(f.getFullYear(), m + 1, 0), cap(MONTHS[m]), `${cap(MONTHS_LONG[m])} ${f.getFullYear()}`));
      }
    } else if (p === 'year') {
      const ys = S.sends.filter(i => i.d).map(i => i.d.getFullYear());
      const y0 = Math.max(ys.length ? Math.min(...ys) : now.getFullYear(), now.getFullYear() - 9);
      for (let y = y0; y <= now.getFullYear(); y++) out.push(mk(new Date(y, 0, 1), new Date(y, 11, 31), String(y), `Año ${y}`));
    } else if (p === 'custom' && S.evoCustom) {
      const f = startOfDay(S.evoCustom.from), t = startOfDay(S.evoCustom.to);
      const days = Math.round((t - f) / 86400000) + 1;
      if (days <= 14) { for (let i = 0; i < days; i++) { const d = addDays(f, i); out.push(mk(d, d, String(d.getDate()), fmtDayYear(d))); } }
      else if (days <= 120) { for (let w = mondayOf(f); w <= t; w = addDays(w, 7)) { const a = w < f ? f : w, to = addDays(w, 6); out.push(mk(a, to > t ? t : to, `${a.getDate()}/${a.getMonth() + 1}`, `Semana del ${fmtDay(a)}`)); } }
      else { for (let m = new Date(f.getFullYear(), f.getMonth(), 1); m <= t; m = new Date(m.getFullYear(), m.getMonth() + 1, 1)) { const a = m < f ? f : m, to = new Date(m.getFullYear(), m.getMonth() + 1, 0); out.push(mk(a, to > t ? t : to, cap(MONTHS[m.getMonth()]), `${cap(MONTHS_LONG[m.getMonth()])} ${m.getFullYear()}`)); } }
    }
    return out;
  }

  // Total del rango mostrado frente al rango anterior de la misma duración
  function evoCompare(b) {
    const now = new Date();
    const p = S.evoPeriod;
    let from, to, pf, pt, curTxt, prevTxt;
    if (p === 'month') { from = new Date(now.getFullYear(), 0, 1); to = now; pf = new Date(now.getFullYear() - 1, 0, 1); pt = new Date(now.getFullYear() - 1, now.getMonth(), now.getDate(), 23, 59, 59); curTxt = 'vías este año'; prevTxt = 'vs. mismo periodo de ' + (now.getFullYear() - 1); }
    else if (p === 'week') { from = b[0].from; to = b[b.length - 1].to; pt = addDays(from, -1); pf = addDays(from, -56); curTxt = 'vías en 8 semanas'; prevTxt = 'vs. 8 semanas anteriores'; }
    else if (p === 'year') { from = new Date(now.getFullYear(), 0, 1); to = now; pf = new Date(now.getFullYear() - 1, 0, 1); pt = new Date(now.getFullYear() - 1, now.getMonth(), now.getDate(), 23, 59, 59); curTxt = 'vías este año'; prevTxt = 'vs. mismo periodo de ' + (now.getFullYear() - 1); }
    else { from = b[0].from; to = b[b.length - 1].to; const days = Math.round((startOfDay(to) - from) / 86400000) + 1; pt = endOfDay(addDays(from, -1)); pf = addDays(from, -days); curTxt = 'vías en el periodo'; prevTxt = 'vs. periodo anterior'; }
    const cur = S.sends.filter(i => inRange(i, from, to)).length;
    const prev = S.sends.filter(i => inRange(i, pf, pt)).length;
    return { cur, prev, pct: delta(cur, prev), curTxt, prevTxt };
  }

  function renderEvolution() {
    const el = $('ax-evolution');
    if (!el) return;
    const sel = select('evo-period', S.evoPeriod, [['week', 'Últimas 8 semanas'], ['month', 'Este año'], ['year', 'Por años'], ['custom', S.evoPeriod === 'custom' ? customTxt(S.evoCustom) : 'Personalizado']], 'Periodo de la evolución');
    const tabs = seg('evo-view', S.evoView, [['vol', 'Vías'], ['avg', 'Grado medio'], ['max', 'Grado máximo']], 'Dato de la gráfica');
    const b = evoBuckets();
    if (!b.length || b.every(x => x.count === 0 && x.tries === 0)) {
      el.innerHTML = `<article class="ax-panel">${panelHead('Evolución', sel)}${tabs}<p class="ax-empty">Sin ascensiones en este periodo.</p></article>`;
      return;
    }
    if (S.evoSel == null || S.evoSel >= b.length || b[S.evoSel].future) {
      let last = b.length - 1;
      while (last > 0 && b[last].future) last--;
      S.evoSel = last;
    }
    const v = S.evoView;
    // Escala del eje Y
    let ticks, val, top;
    if (v === 'vol') {
      const mx = Math.max(...b.map(x => x.count + x.tries), 1);
      const step = mx <= 4 ? 1 : mx <= 10 ? 2 : mx <= 25 ? 5 : mx <= 50 ? 10 : Math.ceil(mx / 50) * 10;
      top = Math.ceil(mx / step) * step;
      ticks = []; for (let t = top; t >= 0; t -= step) ticks.push([t, String(t)]);
      val = x => x.count;
    } else {
      const key = v === 'avg' ? 'avgI' : 'maxI';
      const rs = b.map(x => x.g[key]).filter(r => r >= 0);
      const lo = Math.max(0, Math.min(...rs) - 2), hi = Math.max(...rs) + 1;
      top = hi - lo;
      const step = Math.max(1, Math.ceil(top / 4));
      ticks = []; for (let t = top; t >= 0; t -= step) ticks.push([t, scale(t + lo) || '']);
      val = x => (x.g[key] >= 0 ? x.g[key] - lo : 0);
    }
    const s = b[S.evoSel];
    const tipX = Math.max(14, Math.min(86, ((S.evoSel + 0.5) / b.length) * 100));
    const tipH = top ? (v === 'vol' ? (s.count + s.tries) : val(s)) / top * 100 : 0;
    const tip = `<div class="ax-tip" style="left:${tipX}%;bottom:calc(${Math.min(100, tipH)}% + 10px)"><strong>${esc(s.full)}</strong><span>${plural(s.count, 'vía', 'vías')}</span>${s.g.avg ? `<span>${v === 'max' ? s.g.max + ' máximo' : s.g.avg + ' medio'}</span>` : ''}</div>`;
    const chart = `<div class="ax-chart">
      <div class="ax-chart-y" aria-hidden="true">${ticks.map(([, l]) => `<span>${esc(l)}</span>`).join('')}</div>
      <div class="ax-chart-plot">
        <div class="ax-chart-grid" aria-hidden="true">${ticks.map(() => '<i></i>').join('')}</div>
        <div class="ax-chart-bars">${b.map((x, i) => {
          const h = top ? (val(x) / top) * 100 : 0;
          const h2 = v === 'vol' && top ? (x.tries / top) * 100 : 0;
          const lbl = `${x.full}: ${plural(x.count, 'vía encadenada', 'vías encadenadas')}${x.tries ? `, ${plural(x.tries, 'intento', 'intentos')}` : ''}${x.g.avg ? `, grado medio ${x.g.avg}, máximo ${x.g.max}` : ''}`;
          return `<button type="button" class="ax-col${i === S.evoSel ? ' is-sel' : ''}" data-ax="evo-bar" data-i="${i}" aria-pressed="${i === S.evoSel}" aria-label="${esc(lbl)}"${x.future ? ' disabled' : ''}>
            <span class="ax-col-stack">${h2 > 0 ? `<i class="ax-col-try" style="height:${h2}%"></i>` : ''}<i class="ax-col-main" style="height:${h}%"></i></span>
          </button>`;
        }).join('')}</div>
        ${tip}
      </div>
      <div class="ax-chart-x" aria-hidden="true">${b.map(x => `<span>${esc(x.label)}</span>`).join('')}</div>
    </div>`;
    const cmp = evoCompare(b);
    el.innerHTML = `<article class="ax-panel">
      ${panelHead('Evolución', sel)}
      ${tabs}
      ${chart}
      ${v === 'vol' ? '<div class="ax-legend"><span class="lg lg-main">Encadenadas</span><span class="lg lg-try">Intentos</span></div>' : ''}
      <p class="ax-evo-sum"><strong class="${cmp.pct > 0 ? 'is-up' : cmp.pct < 0 ? 'is-down' : ''}">${cmp.pct == null ? '—' : (cmp.pct > 0 ? '+' : '') + cmp.pct + '%'}</strong> ${esc(cmp.prevTxt)}<span class="ax-sep" aria-hidden="true">·</span><strong>${cmp.cur}</strong> ${esc(cmp.curTxt)}</p>
    </article>`;
  }

  // ══════════════════════════════════════════════════════════════════
  // PIRÁMIDE DE GRADOS
  // ══════════════════════════════════════════════════════════════════
  const PYR_STATES = [['sent', 'Encadenadas'], ['tried', 'Sin encadenar'], ['project', 'En proyecto']];
  const STYLES = [['', 'Todas'], ['flash', 'Flash'], ['onsight', 'A vista'], ['redpoint', 'Redpoint'], ['toprope', 'Top rope']];
  const chips = (action, current, opts, label) => seg(action, current, opts, label).replace('class="ax-seg"', 'class="ax-seg ax-seg--chips"');
  const pill = html => html.replace('class="ax-select"', 'class="ax-select ax-select--pill"');
  const rockHistory = () => S.all.filter(i => i.kind === 'rock');

  // Los proyectos son los guardados ahora, sin periodo
  function pyramidData() {
    const history = rockHistory();
    return Stats.pyramid(S.pyrState === 'project' ? history : pickPeriod('rock', 'pyramid').items, {
      type: 'route', state: S.pyrState, style: S.pyrState === 'sent' ? S.pyrStyle || null : null,
      history, projects: projectsList(), gradeRank: typeof kxGradeRank === 'function' ? kxGradeRank : null,
    });
  }
  const PYR_EMPTY = { sent: 'No hay vías encadenadas con estos filtros.', tried: 'No tienes vías intentadas pendientes de encadenar.', project: 'No tienes vías guardadas como proyecto.' };

  // Boulder va en verde de marca: los colores de grado son de la escala de vías
  function pyramidRows(rows, { kind, id = '', conso = null, boulder = false }) {
    const max = Math.max(1, ...rows.map(r => r.count));
    return `<div${id ? ` id="${id}"` : ''} class="ax-pyr">${rows.map(r => `<button type="button" class="ax-pyr-row${conso && r.grade === conso ? ' is-conso' : ''}" data-ax="pyr-row" data-kind="${kind}" data-g="${esc(r.grade)}" aria-label="${esc(r.label || r.grade)}: ${boulder ? plural(r.count, 'bloque', 'bloques') : plural(r.count, 'vía', 'vías')}"><span class="ax-pyr-g">${esc(r.label || r.grade)}</span><span class="ax-pyr-bar"><i style="width:${Math.max(3, Math.round((r.count / max) * 100))}%;--c:${boulder ? 'var(--ax-bar)' : gcolor(r.grade)}"></i></span><span class="ax-pyr-n">${r.count}</span></button>`).join('')}</div>`;
  }

  function renderPyramid() {
    const el = $('ax-pyramid');
    if (!el) return;
    const st = S.pyrState, p = pyramidData();
    // Grado consolidado: el más alto con al menos 5 vías encadenadas en todo el historial (regla original)
    const conso = Stats.pyramid(rockHistory(), { type: 'route' }).rows.find(r => r.count >= 5)?.grade || null;
    const notes = [
      p.ungraded ? `${plural(p.ungraded, 'vía', 'vías')} sin grado exacto no ${p.ungraded === 1 ? 'aparece' : 'aparecen'}.` : '',
      st !== 'project' && p.unidentified ? `${plural(p.unidentified, 'registro', 'registros')} sin identificador de vía ${p.unidentified === 1 ? 'cuenta' : 'cuentan'} por separado.` : '',
    ].filter(Boolean).join(' ');
    el.innerHTML = `<article class="ax-panel">
      ${panelHead('Pirámide de grados', st === 'project' ? '' : periodSelect('pyramid'))}
      <div class="ax-pyr-tools">${pill(select('pyr-state', st, PYR_STATES, 'Estado de las vías'))}</div>
      ${st === 'sent' ? chips('pyr-style', S.pyrStyle, STYLES, 'Modalidad de ascensión') : `<p class="ax-caption ax-pyr-hint">${st === 'project' ? 'Tus proyectos guardados que aún no has encadenado.' : 'Vías que has probado y nunca has encadenado. Los intentos no guardan modalidad.'}</p>`}
      ${p.rows.length ? pyramidRows(p.rows, { kind: 'rock', id: 'act-pyramid-roca', conso })
        : `<p class="ax-empty">${PYR_EMPTY[st]}</p>`}
      <p class="ax-caption ax-caption--muted">${st === 'project' ? 'Proyectos actuales' : `${esc(periodTxt('pyramid'))} · cada vía cuenta una vez`}${notes ? `. ${notes}` : ''}</p>
      <div class="ax-pyr-foot">
        <span>Grado consolidado: <strong id="act-consolidated-grade">${conso || '-'}</strong></span>
        <small>≥5 vías encadenadas en todo tu historial</small>
      </div>
    </article>`;
  }

  // ── Rocódromo ────────────────────────────────────────────────────────
  const gymTypeSeg = () => seg('gym-type', S.gymType, [['route', 'Vías indoor'], ['boulder', 'Boulder']], 'Vías indoor o Boulder');
  const gymStyles = () => STYLES.filter(([v]) => v !== 'toprope' || S.gymType === 'route');   // no hay top rope en boulder

  function gymPyramidData() {
    return Stats.pyramid(pickPeriod('gym', 'gym-pyramid').items, { type: S.gymType, state: S.gymState, style: S.gymState === 'sent' ? S.gymStyle || null : null });
  }

  function renderGymComfort() {
    const el = $('ax-gym-comfort');
    if (el) el.innerHTML = comfortPanel(pickPeriod('gym', 'gym-comfort').items, S.gymType, 'gym-comfort', gymTypeSeg());
  }

  function renderGymPyramid() {
    const el = $('ax-gym-pyramid');
    if (!el) return;
    const p = gymPyramidData(), boulder = S.gymType === 'boulder', sent = S.gymState === 'sent';
    const [one, many] = boulder ? ['bloque', 'bloques'] : ['vía', 'vías'];
    const untyped = pickPeriod('gym', 'gym-pyramid').items.filter(i => i.type === 'unknown' && i.send === sent && (!sent || !S.gymStyle || i.style === S.gymStyle)).length;
    // Misma regla que en Roca, solo para vías
    const conso = boulder ? null : Stats.pyramid(S.all.filter(i => i.kind === 'gym'), { type: 'route' }).rows.find(r => r.count >= 5)?.grade || null;
    const notes = [
      'cada registro cuenta por separado: en rocódromo no se guarda un identificador de vía.',
      boulder && p.rows.length && !p.ordered ? 'Hay grados de otra notación o sin reconocer: van al final.' : '',
      p.ungraded ? `${plural(p.ungraded, 'registro', 'registros')} sin grado exacto no ${p.ungraded === 1 ? 'aparece' : 'aparecen'}.` : '',
      untyped ? `${plural(untyped, 'registro antiguo', 'registros antiguos')} sin tipo (vía o bloque) no ${untyped === 1 ? 'aparece' : 'aparecen'}.` : '',
    ].filter(Boolean).join(' ');
    el.innerHTML = `<article class="ax-panel">
      ${panelHead('Pirámide de grados', periodSelect('gym-pyramid'))}
      <div class="ax-pyr-tools">${gymTypeSeg()}${pill(select('gym-state', S.gymState, [['sent', 'Encadenadas'], ['tried', 'Intentos']], 'Estado'))}</div>
      ${sent ? chips('gym-style', S.gymStyle, gymStyles(), 'Modalidad de ascensión') : '<p class="ax-caption ax-pyr-hint">Intentos sin encadenar, tal como los registraste. No guardan modalidad y no sabemos si después encadenaste la misma vía.</p>'}
      ${p.rows.length ? pyramidRows(p.rows, { kind: 'gym', conso, boulder }) : `<p class="ax-empty">${sent ? `No hay ${many} con estos filtros.` : `No hay intentos de ${one} en este periodo.`}</p>`}
      <p class="ax-caption ax-caption--muted">${esc(periodTxt('gym-pyramid'))} · ${notes}</p>
      ${boulder ? '' : `<div class="ax-pyr-foot"><span>Grado consolidado: <strong>${conso || '-'}</strong></span><small>≥5 vías indoor encadenadas en todo tu historial</small></div>`}
    </article>`;
  }

  function gymPyramidSheet(g) {
    const row = gymPyramidData().rows.find(r => r.grade === g);
    if (!row) return;
    const sent = S.gymState === 'sent', boulder = S.gymType === 'boulder';
    openSheet({
      title: `Grado ${row.label || g}`,
      subtitle: sent ? (boulder ? plural(row.count, 'bloque encadenado', 'bloques encadenados') : plural(row.count, 'vía encadenada', 'vías encadenadas')) : plural(row.count, 'intento', 'intentos'),
      html: ascentRows(oldItems(row.routes.flatMap(r => r.items))),
    });
  }

  function ascentRows(list) {
    return `<ul class="ax-asc-list">${list.map(i => {
      const a = i.a, pl = place(a);
      const m = mOf(i);
      return `<li class="ax-asc">
        <span class="ax-grade" style="--c:${gcolor(a.grade)}">${esc(a.grade || '?')}</span>
        <div class="ax-asc-text"><strong>${esc(a.routeName || 'Vía sin nombre')}</strong>
          <span>${[pl.school, pl.sector].filter(Boolean).map(esc).join(' · ') || '—'}</span>
          ${a.notes ? `<p class="ax-asc-note">${esc(a.notes)}</p>` : ''}</div>
        <div class="ax-asc-meta"><span class="ax-style is-${esc(a.style || 'x')}">${esc(styleLabel(a.style))}</span>
          <small>${i.d ? fmtDay(i.d) : ''}${a.tries > 1 ? ` · ${a.tries} int.` : ''}${m > 0 ? ` · ${nf.format(m)} m` : ''}</small></div>
      </li>`;
    }).join('')}</ul>`;
  }

  function pyramidSheet(g) {
    const row = pyramidData().rows.find(r => r.grade === g);
    if (!row) return;
    const sent = S.pyrState === 'sent';
    const items = row.routes.flatMap(r => r.items.filter(i => (sent ? i.send && (!S.pyrStyle || i.style === S.pyrStyle) : !i.send)));
    const untouched = row.routes.filter(r => !r.items.length);
    const label = { sent: ['vía encadenada', 'vías encadenadas'], tried: ['vía sin encadenar', 'vías sin encadenar'], project: ['proyecto', 'proyectos'] }[S.pyrState];
    openSheet({
      title: `Grado ${g}`,
      subtitle: `${plural(row.count, ...label)}${items.length !== row.count ? ` · ${plural(items.length, 'registro', 'registros')}` : ''}`,
      html: (items.length ? ascentRows(oldItems(items)) : '')
        + (untouched.length ? `<ul class="ax-asc-list">${untouched.map(r => `<li class="ax-asc"><span class="ax-grade" style="--c:${gcolor(r.grade)}">${esc(r.grade)}</span><div class="ax-asc-text"><strong>${esc(r.name || 'Vía sin nombre')}</strong><span>Sin intentos registrados</span></div></li>`).join('')}</ul>` : ''),
    });
  }

  // ══════════════════════════════════════════════════════════════════
  // CONSISTENCIA (calendario mensual o anual, el mismo en las tres vistas)
  // ══════════════════════════════════════════════════════════════════
  // Intensidad por ascensiones; una sesión sin ascensiones también es un día de actividad
  const heatLevel = d => { const n = d ? d.ascents : 0; return !d ? 0 : n <= 2 ? 1 : n <= 4 ? 2 : n <= 7 ? 3 : 4; };
  const dayTxt = d => (d ? `${plural(d.sessions, 'sesión', 'sesiones')}, ${plural(d.ascents, 'ascensión', 'ascensiones')}` : 'sin actividad');

  function heatHTML(days, year) {
    const today = startOfDay(new Date());
    // Cada bloque (columna de días y meses) mide exactamente sus semanas: así todas las celdas son iguales
    // y las letras de los días quedan alineadas con las filas
    const block = (w, total, gaps, html) => `<div class="ax-hm-month" style="width:calc((100% - ${gaps}px) * ${w} / ${total} + ${(w - 1) * 2}px)">${html}</div>`;
    const half = (m0, m1) => {
      const months = [];
      for (let m = m0; m <= m1; m++) {
        const first = new Date(year, m, 1);
        const dim = new Date(year, m + 1, 0).getDate();
        const lead = (first.getDay() + 6) % 7;
        const weeks = Math.ceil((lead + dim) / 7);
        let cells = '';
        for (let c = 0; c < weeks * 7; c++) {
          const day = c - lead + 1;
          if (day < 1 || day > dim) { cells += '<i class="ax-hm-cell is-void"></i>'; continue; }
          const date = new Date(year, m, day);
          if (date > today) { cells += '<i class="ax-hm-cell is-future"></i>'; continue; }
          const k = dkey(date), info = days.get(k);
          cells += info
            ? `<button type="button" class="ax-hm-cell lv-${heatLevel(info)}" data-ax="cal-day" data-k="${k}" aria-label="${fmtDayYear(date)}: ${dayTxt(info)}"></button>`
            : '<i class="ax-hm-cell lv-0"></i>';
        }
        months.push({ m, weeks, cells });
      }
      const total = 1 + months.reduce((s, x) => s + x.weeks, 0);
      const gaps = months.reduce((s, x) => s + (x.weeks - 1) * 2, 0) + months.length * 5;
      const letters = ['L', 'M', 'X', 'J', 'V', 'S', 'D'].map(l => `<i class="ax-hm-cell ax-hm-dl" data-l="${l}"></i>`).join('');
      return `<div class="ax-hm-row">${block(1, total, gaps, `<span class="ax-hm-mlabel"></span><div class="ax-hm-cells" style="grid-template-columns:1fr" aria-hidden="true">${letters}</div>`)}${months.map(x =>
        block(x.weeks, total, gaps, `<span class="ax-hm-mlabel">${cap(MONTHS[x.m])}</span><div class="ax-hm-cells" style="grid-template-columns:repeat(${x.weeks},1fr)">${x.cells}</div>`)).join('')}</div>`;
    };
    return `<div class="ax-hm">${half(0, 5)}${half(6, 11)}</div>`;
  }

  function monthHTML(days, y, m) {
    const today = startOfDay(new Date());
    const lead = (new Date(y, m, 1).getDay() + 6) % 7;   // la semana empieza en lunes
    const dim = new Date(y, m + 1, 0).getDate();
    let cells = '<span class="ax-day is-void" aria-hidden="true"></span>'.repeat(lead);
    for (let n = 1; n <= dim; n++) {
      const date = new Date(y, m, n), k = dkey(date), info = days.get(k);
      if (date > today) { cells += `<span class="ax-day is-future">${n}</span>`; continue; }
      const isToday = +date === +today;
      cells += `<button type="button" class="ax-day lv-${heatLevel(info)}${isToday ? ' is-today' : ''}" data-ax="cal-day" data-k="${k}"${isToday ? ' aria-current="date"' : ''} aria-label="${n} de ${MONTHS_LONG[m]}: ${dayTxt(info)}">${n}</button>`;
    }
    return `<div class="ax-days ax-days--head" aria-hidden="true">${['L', 'M', 'X', 'J', 'V', 'S', 'D'].map(l => `<span>${l}</span>`).join('')}</div><div class="ax-days">${cells}</div>`;
  }

  const heatLegend = '<div class="ax-hm-legend" aria-hidden="true"><span>Menos</span><i class="ax-hm-cell lv-0"></i><i class="ax-hm-cell lv-1"></i><i class="ax-hm-cell lv-2"></i><i class="ax-hm-cell lv-3"></i><i class="ax-hm-cell lv-4"></i><span>Más</span></div>';

  const scopeKind = () => (S.scope === 'global' ? null : S.scope);
  const SCOPE_DAYS = { global: 'escalando', rock: 'de roca', gym: 'de rocódromo' };

  // Límites de la navegación: del primer mes con actividad (en cualquier vista) al actual
  function calLimits() {
    const now = new Date();
    const dated = S.groups.filter(g => g.day);
    const first = dated.length ? fromInput(dated[dated.length - 1].day) : now;   // S.groups va del más reciente al más antiguo
    const min = first < now ? first : now;
    return { min: min.getFullYear() * 12 + min.getMonth(), max: now.getFullYear() * 12 + now.getMonth() };
  }
  function moveCal(step) {
    const C = S.cal, { min, max } = calLimits();
    const to = Math.max(min, Math.min(max, C.y * 12 + C.m + step * (C.mode === 'year' ? 12 : 1)));
    C.y = Math.floor(to / 12); C.m = to % 12;
    renderConsistency();
    // El botón pulsado se ha vuelto a dibujar: se le devuelve el foco (o al otro, si llegó al límite)
    const nav = [...document.querySelectorAll('#ax-consistency [data-ax="cal-move"]')];
    (nav.find(b => Number(b.dataset.v) === step && !b.disabled) || nav.find(b => !b.disabled))?.focus({ preventScroll: true });
  }

  function renderConsistency() {
    const el = $('ax-consistency');
    if (!el) return;
    const C = S.cal, year = C.mode === 'year', { min, max } = calLimits();
    const from = year ? `${C.y}-01-01` : `${C.y}-${pad(C.m + 1)}-01`, to = year ? `${C.y}-12-31` : `${C.y}-${pad(C.m + 1)}-31`;
    const days = Stats.activeDays(S.groups, { kind: scopeKind(), from, to });
    const canPrev = year ? C.y > Math.floor(min / 12) : C.y * 12 + C.m > min;
    const canNext = year ? C.y < Math.floor(max / 12) : C.y * 12 + C.m < max;
    const unit = year ? 'Año' : 'Mes';
    const nav = (v, on, icon, label) => `<button type="button" class="ax-icon-btn ax-cal-nav" data-ax="cal-move" data-v="${v}" aria-label="${label}"${on ? '' : ' disabled'}>${ico(icon, 20)}</button>`;
    el.innerHTML = `<article class="ax-panel ax-cons">
      ${panelHead('Consistencia', seg('cal-mode', C.mode, [['month', 'Mes'], ['year', 'Año']], 'Vista del calendario'))}
      <div class="ax-cons-nav">
        ${nav(-1, canPrev, '<path d="m15 18-6-6 6-6"/>', `${unit} anterior`)}
        <h3 aria-live="polite">${year ? C.y : `${cap(MONTHS[C.m])} ${C.y}`}</h3>
        ${nav(1, canNext, '<path d="m9 18 6-6-6-6"/>', `${unit} siguiente`)}
      </div>
      ${year ? heatHTML(days, C.y) : monthHTML(days, C.y, C.m)}
      <div class="ax-hm-foot"><span>${plural(days.size, 'día', 'días')} ${SCOPE_DAYS[S.scope]} en ${year ? C.y : cap(MONTHS[C.m])}</span>${heatLegend}</div>
    </article>`;
    markDay();
  }

  function markDay() {
    document.querySelectorAll('#ax-consistency [data-ax="cal-day"]').forEach(b => b.classList.toggle('is-sel', b.dataset.k === S.cal.day));
  }

  // Sesiones de un día en la vista abierta
  function daySheet(k) {
    const d = fromInput(k);
    const groups = S.groups.filter(g => g.day === k && (!scopeKind() || g.kind === scopeKind()));
    const nAsc = groups.reduce((s, g) => s + g.items.length, 0);
    S.cal.day = k; markDay();
    openSheet({
      title: `${d.getDate()} de ${MONTHS_LONG[d.getMonth()]} de ${d.getFullYear()}`,
      subtitle: groups.length ? `${plural(groups.length, 'sesión', 'sesiones')} · ${plural(nAsc, 'ascensión', 'ascensiones')}` : 'Sin actividad',
      onClose: () => { S.cal.day = null; markDay(); },
      html: groups.map(g => {
        const name = g.sector || g.school || 'Sesión';
        const i = g.clock ? S.climb.findIndex(c => c.id === g.clock.id) : -1;
        const sub = [S.scope === 'global' ? (g.kind === 'gym' ? 'Rocódromo' : 'Roca') : '', g.sector ? g.school : '', plural(g.items.length, 'ascensión', 'ascensiones')].filter(Boolean).join(' · ');
        // Con cronómetro, la tarjeta ya lleva el nombre: encima solo hace falta la modalidad, y solo en Global
        const head = i >= 0 ? (S.scope === 'global' ? `<h3>${g.kind === 'gym' ? 'Rocódromo' : 'Roca'}</h3>` : '') : `<h3>${esc(name)}</h3><p>${esc(sub)}</p>`;
        return `<section class="ax-day-sess">${head}
          ${i >= 0 ? climbCard(S.climb[i], i) : ''}
          ${g.items.length ? ascentRows(g.items.map(x => S.itemOf.get(x.a)).filter(Boolean)) : ''}</section>`;
      }).join('') || '<p class="ax-empty">No hay sesiones registradas este día.</p>',
    });
  }

  // ══════════════════════════════════════════════════════════════════
  // RESÚMENES (Global y Rocódromo) del periodo compartido
  // ══════════════════════════════════════════════════════════════════
  function summary(kind, block) {
    const rng = currentRange(block);
    const { from, to } = rng ? dayRange(rng.from, rng.to) : { from: null, to: null };
    const { items, groups } = pick(kind, { from, to });
    const today = dkey(new Date());
    const dated = groups.filter(g => g.day);
    const start = from || (dated.length ? dated[dated.length - 1].day : today);
    return {
      sends: items.filter(i => i.send).length, sessions: groups.length,
      days: Stats.activeDays(groups).size, max: Stats.maxGrade(items), flash: Stats.flashRate(items).pct,
      week: Stats.perWeek(groups.length, start, to && to < today ? to : today),
    };
  }
  const moreBar = (action, id, open, rows) => `<button type="button" class="ax-more-bar" data-ax="${action}" aria-expanded="${open}" aria-controls="${id}"><span>Estadísticas adicionales</span>${I.down}</button>
       <dl class="ax-kv-list ax-kv-more" id="${id}"${open ? '' : ' hidden'}>${rows.map(([k, v]) => `<div><dt>${k}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>`;
  const summaryPanel = (title, block, rows, extra = '') => `<article class="ax-panel">${panelHead(title, periodSelect(block))}
      <div class="ax-metrics">${rows.map(([v, l]) => `<div class="ax-metric"><strong class="ax-metric-val">${v}</strong><span class="ax-metric-lbl">${l}</span></div>`).join('')}</div>${extra}</article>`;

  // Grado medio: cálculo original de la app, solo con vías de grado exacto (su escala no se ha podido revisar)
  function routeAvg(items) {
    const grades = items.filter(i => i.send && i.type === 'route' && Number.isInteger(i.rank)).map(i => i.a.grade);
    return grades.length && typeof _rocoAvgGrade === 'function' ? _rocoAvgGrade(grades) : null;
  }
  const places = groups => new Set(groups.map(g => g.school.toLowerCase() || g.schoolId).filter(Boolean)).size;

  // Roca y vías indoor usan la misma graduación y se pueden juntar; Boulder no tiene equivalencia y va aparte.
  function renderGlobalSummary() {
    const el = $('ax-global-summary');
    if (!el) return;
    const rock = pickPeriod('rock', 'global-summary'), gym = pickPeriod('gym', 'global-summary'), items = [...rock.items, ...gym.items], groups = [...rock.groups, ...gym.groups];
    const routes = items.filter(i => i.type === 'route'), sent = t => items.filter(i => i.send && i.type === t).length;
    const max = Stats.maxGrade(items), maxR = Stats.maxGrade(rock.items), maxG = Stats.maxGrade(gym.items);
    const from = !max ? '' : [maxR === max ? 'Roca' : '', maxG === max ? 'Rocódromo' : ''].filter(Boolean).join(' y ');
    const flash = Stats.flashRate(items).pct;
    const days = g => Stats.activeDays(g).size;
    const boulders = sent('boulder'), untyped = sent('unknown');
    const more = [
      ['Sesiones', groups.length], ['Flash rate', flash == null ? '—' : `${flash}%`],
      ['Intentos totales', Stats.attempts(items)], ['Bloques encadenados', boulders],
      ['Vías en Roca', routes.filter(i => i.send && i.kind === 'rock').length], ['Vías en Rocódromo', routes.filter(i => i.send && i.kind === 'gym').length],
      ['Máximo en Roca', maxR || '—'], ['Máximo en Rocódromo', maxG || '—'],
      ['Días en Roca', days(rock.groups)], ['Días en Rocódromo', days(gym.groups)],
      ['Escuelas visitadas', places(rock.groups)], ['Rocódromos visitados', places(gym.groups)],
    ];
    const notes = [
      boulders ? `${plural(boulders, 'bloque va', 'bloques van')} aparte: Boulder no tiene equivalencia con los grados de vía.` : '',
      untyped ? `${plural(untyped, 'encadenada antigua', 'encadenadas antiguas')} sin tipo (vía o bloque) no ${untyped === 1 ? 'cuenta' : 'cuentan'} como vía.` : '',
    ].filter(Boolean).join(' ');
    el.innerHTML = summaryPanel('Rendimiento global', 'global-summary', [[sent('route'), 'Vías encadenadas'], [max || '—', `Grado máximo${from ? ` <small>(${from})</small>` : ''}`], [routeAvg(items) || '—', 'Grado medio <small>(vías)</small>'], [days(groups), 'Días activos']],
      `${notes ? `<p class="ax-caption ax-caption--muted"><span>${notes}</span></p>` : ''}${moreBar('global-more', 'ax-global-more', S.globalMore, more)}`);
  }

  // Suma de Roca y Rocódromo. El rocódromo no guarda longitudes: se dice, no se estima.
  function renderGlobalMeters() {
    const el = $('ax-global-meters');
    if (!el) return;
    const head = panelHead('Metros escalados', periodSelect('global-meters'));
    if (!S.metersReady) { el.innerHTML = `<article class="ax-panel">${head}<div class="ax-skel" style="height:180px"></div></article>`; return; }
    const of = kind => Stats.meters(pickPeriod(kind, 'global-meters').items, it => mOf(S.itemOf.get(it.a)));
    const rock = of('rock'), gym = of('gym');
    const rng = currentRange('global-meters'), prev = rng ? metersIn({ from: rng.pf, to: rng.pt }).total : 0;   // en rocódromo no hay longitudes
    const val = m => (m.known ? `${nf.format(m.total)} m` : '—');
    const notes = [
      rock.unknown ? `${plural(rock.unknown, 'vía', 'vías')} de roca sin longitud verificada no ${rock.unknown === 1 ? 'suma' : 'suman'}.` : '',
      gym.unknown ? 'En rocódromo la app no guarda la longitud de las vías.' : '',
    ].filter(Boolean).join(' ');
    el.innerHTML = `<article class="ax-panel">${head}
      ${metersBody({ total: rock.total + gym.total, known: rock.known + gym.known, unknown: rock.unknown + gym.unknown, prevTotal: prev, block: 'global-meters' })}
      <dl class="ax-gm-split"><div>${ico(SCOPES.rock[1], 18)}<dt>Roca</dt><dd>${val(rock)}</dd></div><div>${ico(SCOPES.gym[1], 18)}<dt>Rocódromo</dt><dd>${val(gym)}</dd></div></dl>
      ${notes ? `<p class="ax-caption ax-caption--muted"><span>${notes}</span></p>` : ''}
    </article>`;
  }

  function renderGymSummary() {
    const el = $('ax-gym-summary');
    if (!el) return;
    const s = summary('gym', 'gym-summary'), { items, groups } = pickPeriod('gym', 'gym-summary');
    const n = t => items.filter(i => i.type === t).length;
    const more = [
      ['Vías indoor', n('route')], ['Bloques', n('boulder')], ...(n('unknown') ? [['Sin tipo guardado', n('unknown')]] : []),
      ['Grado medio (vías)', routeAvg(items) || '—'], ['Días de rocódromo', s.days],
      ['Rocódromos visitados', places(groups)],
    ];
    el.innerHTML = summaryPanel('Resumen de entrenamiento', 'gym-summary', [[s.sessions, 'Sesiones'], [s.max || '—', 'Grado máximo <small>(vías)</small>'], [s.sessions ? nf1.format(s.week) : '—', 'Sesiones / semana'], [s.flash == null ? '—' : `${s.flash}%`, 'Flash rate']],
      moreBar('gym-more', 'ax-gym-more', S.gymMore, more));
  }

  // ══════════════════════════════════════════════════════════════════
  // SELECTOR GLOBAL / ROCA / ROCÓDROMO
  // ══════════════════════════════════════════════════════════════════
  const SCOPES = {
    global: ['Global', '<path d="m12 3 9 5-9 5-9-5z"/><path d="m3 12.5 9 5 9-5"/><path d="m3 17 9 5 9-5"/>', null],
    rock: ['Roca', '<path d="m3 19 6.5-11 4 6.5 2.5-3.5 5 8z"/>', 'btn-roca'],
    gym: ['Rocódromo', '<path d="M6.5 6.5v11M17.5 6.5v11M3.5 9v6M20.5 9v6M6.5 12h11"/>', 'btn-rocodromo'],
  };
  let scopeSync = false;
  function setScope(v) {
    if (!SCOPES[v]) return;
    const root = $('activity-view'), changed = S.scope !== v;
    const [label, icon, legacy] = SCOPES[v];
    S.scope = v;
    root.dataset.axScope = v;   // qué contenido se ve lo decide el CSS con este atributo
    $('ax-scope-label').textContent = label;
    $('ax-scope-ico').innerHTML = ico(icon, 20);
    $('ax-scope-select').value = v;
    if (legacy && !scopeSync) { scopeSync = true; try { $(legacy)?.click(); } finally { scopeSync = false; } }
    if (!S.loaded) return;
    if (changed) { closePage(); S.cal.day = null; [root, root.querySelector('.activity-scroll-container')].forEach(x => { if (x) x.scrollTop = 0; }); }
    renderConsistency();
  }

  // ══════════════════════════════════════════════════════════════════
  // RÉCORDS
  // ══════════════════════════════════════════════════════════════════
  function bestStreak(items) {
    const days = [...new Set(items.filter(i => i.d).map(i => dkey(i.d)))].sort();
    let best = 0, run = 0, prev = null;
    days.forEach(k => {
      const d = fromInput(k);
      run = prev && Math.round((d - prev) / 86400000) === 1 ? run + 1 : 1;
      if (run > best) best = run;
      prev = d;
    });
    return best;
  }

  function renderRecords() {
    const el = $('ax-records');
    if (!el) return;
    const sends = S.sends;
    if (!sends.length) { el.innerHTML = `<article class="ax-panel">${panelHead('Tus mejores marcas')}<p class="ax-empty">Tus récords aparecerán cuando registres ascensiones.</p></article>`; return; }
    const topOf = list => { let b = null; list.forEach(i => { const r = rank(i.a.grade); if (r >= 0 && (!b || r > b.r)) b = { r, i }; }); return b; };
    const maxG = topOf(sends), maxF = topOf(sends.filter(i => isFlash(i.a)));
    const dayMap = new Map(), monthMap = new Map(), monthDays = new Map();
    sends.forEach(i => {
      if (!i.d) return;
      const k = dkey(i.d), mk = `${i.d.getFullYear()}-${pad(i.d.getMonth() + 1)}`;
      dayMap.set(k, (dayMap.get(k) || 0) + 1);
      monthMap.set(mk, (monthMap.get(mk) || 0) + 1);
    });
    // Días escalando: los mismos que el calendario y «Tu rendimiento», también si ese día solo hubo intentos
    const climbDays = [...Stats.activeDays(S.groups, { kind: 'rock' }).keys()];
    climbDays.forEach(k => { const mk = k.slice(0, 7); if (!monthDays.has(mk)) monthDays.set(mk, new Set()); monthDays.get(mk).add(k); });
    const maxOf = map => { let b = null; map.forEach((v, k) => { const n = v instanceof Set ? v.size : v; if (!b || n > b.n) b = { n, k }; }); return b; };
    const bd = maxOf(dayMap), bm = maxOf(monthMap), bmd = maxOf(monthDays);
    const mLabel = k => { const [y, m] = k.split('-').map(Number); return `${cap(MONTHS_LONG[m - 1])} ${y}`; };
    const streak = bestStreak(climbDays.map(k => ({ d: fromInput(k) })));
    const rm = S.metersReady ? metersRecords() : { day: null, session: null };
    const route = i => [i.a.routeName, place(i.a).school].filter(Boolean).join(' · ');
    // [etiqueta, valor, detalle, icono, tono, id heredado]
    const cards = [
      maxG && ['Grado máximo', maxG.i.a.grade, route(maxG.i), I.peak, '', 'record-highest-grade'],
      maxF && ['Flash más alto', maxF.i.a.grade, route(maxF.i), I.zap, 'amber', 'record-highest-flash'],
      streak > 0 && ['Mejor racha', plural(streak, 'día', 'días'), 'seguidos escalando', I.flame, 'coral', 'record-streak'],
      bd && ['Más vías en un día', bd.n, fmtDayYear(fromInput(bd.k)), I.star, 'amber', 'record-most-day'],
      rm.day && ['Más metros en un día', `${nf.format(rm.day.m)} m`, rm.day.label, I.ruler, ''],
      rm.session && ['Más metros en una sesión', `${nf.format(rm.session.m)} m`, rm.session.label, I.ruler, ''],
      bm && ['Más vías en un mes', bm.n, mLabel(bm.k), I.bars, ''],
      bmd && ['Más días en un mes', bmd.n, mLabel(bmd.k), I.calendar, ''],
    ].filter(Boolean);
    const shown = S.recMore ? cards : cards.slice(0, 4);
    el.innerHTML = `<article class="ax-panel">
      ${panelHead('Tus mejores marcas', cards.length > 4 ? moreBtn('rec-more', S.recMore) : '')}
      <ul class="ax-rec-list">${shown.map(([l, v, s, ic, tone, id]) => `<li class="ax-rec-row">
        <span class="ax-rec-ico${tone ? ' is-' + tone : ''}">${ic}</span>
        <span class="ax-rec-text"><span class="ax-rec-lbl">${l}</span>${s ? `<span class="ax-rec-sub">${esc(s)}</span>` : ''}</span>
        <strong class="ax-rec-val"${id ? ` id="${id}"` : ''}>${esc(v)}</strong>
      </li>`).join('')}</ul>
    </article>`;
  }

  // ══════════════════════════════════════════════════════════════════
  // LUGARES FAVORITOS
  // ══════════════════════════════════════════════════════════════════
  function renderPlaces() {
    const el = $('ax-places');
    if (!el) return;
    const sel = select('places-tab', S.placesTab, [['school', 'Escuelas'], ['sector', 'Sectores']], 'Agrupar lugares por');
    const map = new Map();
    S.sends.forEach(i => {
      const pl = place(i.a);
      const name = S.placesTab === 'school' ? pl.school : pl.sector;
      if (!name) return;
      const k = S.placesTab === 'school' ? (i.a.schoolId || name) : `${i.a.schoolId || pl.school}|${name}`;
      const cur = map.get(k) || { name, schoolId: i.a.schoolId, school: pl.school, sectors: new Map(), n: 0, routes: new Set() };
      cur.n++; cur.routes.add(String(i.a.routeId ?? i.a.routeName));
      if (pl.sector) cur.sectors.set(pl.sector, (cur.sectors.get(pl.sector) || 0) + 1);
      map.set(k, cur);
    });
    const list = [...map.values()].sort((a, b) => b.n - a.n).slice(0, 5);
    if (!list.length) { el.innerHTML = `<article class="ax-panel">${panelHead('Tus lugares favoritos', sel)}<p class="ax-empty">Aparecerán con tus ascensiones.</p></article>`; return; }
    el.innerHTML = `<article class="ax-panel">
      ${panelHead('Tus lugares favoritos', sel)}
      <div class="ax-places">${list.map((p, idx) => {
        // Miniatura: el sector más visitado de la escuela (o el propio sector)
        const sector = S.placesTab === 'sector' ? p.name : [...p.sectors.entries()].sort((a, b) => b[1] - a[1])[0]?.[0];
        const known = knownSchool(p.schoolId);
        const tag = known ? `button type="button" data-ax="place-go" data-school="${esc(p.schoolId)}"` : 'div';
        return `<${tag} class="ax-place">
          <span class="ax-thumb ax-thumb--opt"${photoAttr(p.schoolId, sector)}></span>
          <span class="ax-place-text"><strong>${esc(p.name)}</strong><span>${S.placesTab === 'sector' && p.school ? esc(p.school) + ' · ' : ''}${plural(p.routes.size, 'vía', 'vías')} · ${plural(p.n, 'ascensión', 'ascensiones')}</span></span>
          <span class="ax-rank" aria-label="Puesto ${idx + 1}">${idx + 1}</span>
        </${known ? 'button' : 'div'}>`;
      }).join('')}</div>
    </article>`;
    hydrateThumbs(el);
  }

  // ══════════════════════════════════════════════════════════════════
  // SESIONES
  // ══════════════════════════════════════════════════════════════════
  // Sesión de activity-stats.js (cronometrada o agrupada por día y lugar) con lo que necesita la interfaz
  function sessionView(g) {
    const items = oldItems(g.items);
    // Máximo y medio, solo con vías: boulder usa otra escala
    const grades = g.items.filter(i => i.type === 'route').map(i => i.a.grade).filter(Boolean);
    const n = t => g.items.filter(i => i.type === t).length;
    const sector = g.sector || (items.find(i => place(i.a).sector) ? place(items.find(i => place(i.a).sector).a).sector : '');
    return {
      kind: g.kind, boulders: n('boulder'),
      count: [n('route') ? plural(n('route'), 'vía', 'vías') : '', n('boulder') ? plural(n('boulder'), 'bloque', 'bloques') : '', n('unknown') ? plural(n('unknown'), 'registro', 'registros') : ''].filter(Boolean).join(' · ') || 'Sin ascensiones',
      key: g.key, clock: g.clock, items, d: g.day ? fromInput(g.day) : null, schoolId: g.schoolId, photoSector: sector,
      name: [g.school, g.sector].filter(Boolean).join(' · ') || 'Sesión',
      title: g.sector || g.school || 'Sesión', subtitle: [g.day ? fmtDayYear(fromInput(g.day)) : '', g.sector ? g.school : ''].filter(Boolean).join(' · '),
      max: grades.length && typeof _rocoMaxGrade === 'function' ? _rocoMaxGrade(grades) : null,
      avg: grades.length && typeof _rocoAvgGrade === 'function' ? _rocoAvgGrade(grades) : null,
    };
  }

  // tag: antepone Roca o Rocódromo donde se mezclan
  const KIND_TXT = { rock: 'Roca', gym: 'Rocódromo' };
  function sessionCard(g, { face = false, tag = false } = {}) {
    const v = sessionView(g);
    const meta = [v.d ? fmtDayYear(v.d) : 'Sin fecha', v.count, v.avg ? `${v.avg} medio` : ''].filter(Boolean).join(' · ');
    const mood = face && g.clock && g.clock.mood && g.clock.mood.overall;
    return `<button type="button" class="ax-sess ax-sess--row" data-ax="sess-open" data-k="${esc(g.key)}">
      <span class="ax-thumb ax-datetile"${g.kind === 'rock' ? photoAttr(v.schoolId, v.photoSector) : ''}>${v.d ? `<b>${v.d.getDate()}</b><small>${MONTHS[v.d.getMonth()]}</small>` : ''}</span>
      <span class="ax-sess-text"><strong>${tag ? `${KIND_TXT[g.kind]} · ` : ''}${esc(v.name)}</strong><span class="ax-sess-meta">${esc(meta)}</span></span>
      ${mood && typeof kxsMoodFace === 'function' ? `<span class="ax-sess-mood" role="img" aria-label="Sensaciones: ${esc(KXS_MOOD_OVERALL[mood])}">${kxsMoodFace(mood, 28)}</span>` : ''}
      <span class="ax-sess-go">${I.chevron}</span>
    </button>`;
  }

  // Las dos más recientes, sin depender del periodo
  function renderSessions() {
    [['global', 'Registra tu primera ascensión y aparecerá aquí.'], ['rock', 'Registra tu primera ascensión desde el mapa y aparecerá aquí.'], ['gym', 'Empieza una sesión o registra una ascensión en un rocódromo y aparecerá aquí.']].forEach(([kind, empty]) => {
      const el = $(`ax-last-${kind}`);
      if (!el) return;
      const list = kind === 'global' ? S.groups : S.groups.filter(g => g.kind === kind);
      el.innerHTML = `<article class="ax-panel">${panelHead('Últimas sesiones')}${list.length
        ? `<div class="ax-sess-list">${list.slice(0, 2).map(g => sessionCard(g, { tag: kind === 'global' })).join('')}</div><button type="button" class="ax-btn ax-btn--soft" data-ax="page-open" data-kind="${kind}">Ver todas las sesiones</button>`
        : `<p class="ax-empty">${empty}</p>`}</article>`;
      hydrateThumbs(el);
    });
  }

  // ── Listado completo de sesiones ─────────────────────────────────────
  // Modalidad que se está listando: en Global la elige el filtro (null = las dos)
  const pageKind = () => (S.page === 'global' ? S.sessKind || null : S.page);
  function pageGroups() {
    const { groups } = pickPeriod(pageKind(), `page-${S.page}`);
    if (S.sessState === 'all' && !S.sessStyle && !S.sessType) return groups;
    // Con filtro, cada sesión muestra solo sus ascensiones que lo cumplen
    return groups.map(g => ({ ...g, items: g.items.filter(i => (S.sessState === 'all' || (S.sessState === 'sent') === i.send) && (!S.sessStyle || i.style === S.sessStyle) && (!S.sessType || i.type === S.sessType)) })).filter(g => g.items.length);
  }

  const pageHead = title => `<header class="ax-page-head">
        <button type="button" class="ax-icon-btn" data-ax="page-close" aria-label="Volver a Actividad">${ico('<path d="m15 18-6-6 6-6"/>', 24)}</button>
        <h1 tabindex="-1">${title}</h1>
      </header>`;

  function renderPage() {
    const el = $('ax-page');
    if (!el || !S.page) return;
    if (S.page === 'blocks') {
      // La galería la dibuja y la refresca gym-blocks.js; aquí solo su marco (sin repetirlo, para no perder el scroll)
      if (!$('kxb-all')) {
        el.innerHTML = `${pageHead('Mis bloques')}<div id="kxb-all"></div>`;
        if (window.KruxGymBlocks) KruxGymBlocks.renderAll();
      }
      return;
    }
    const list = pageGroups(), shown = list.slice(0, S.sessShown), kind = pageKind(), climb = climbOf(kind);
    const filtered = S.sessState !== 'all' || S.sessStyle || S.sessType;
    const undated = per(`page-${S.page}`).p !== 'todo' ? S.groups.filter(g => (!kind || g.kind === kind) && !g.day).length : 0;
    el.innerHTML = `${pageHead('Todas las sesiones')}
      ${moodTrendHTML(climb)}
      ${S.page === 'global' ? seg('sess-kind', S.sessKind, [['', 'Todos'], ['rock', 'Roca'], ['gym', 'Rocódromo']], 'Modalidad de las sesiones') : ''}
      <div class="ax-page-bar"><h2 class="ax-h2" aria-live="polite">${plural(list.length, 'sesión', 'sesiones')}</h2>${periodSelect(`page-${S.page}`)}</div>
      <div class="ax-page-filters">
        ${kind === 'gym' ? pill(select('sess-type', S.sessType, [['', 'Vías y bloques'], ['route', 'Vías indoor'], ['boulder', 'Boulder']], 'Tipo')) : ''}
        ${pill(select('sess-state', S.sessState, [['all', 'Todos los estados'], ['sent', 'Encadenadas'], ['tried', 'Intentos']], 'Estado'))}
        ${S.sessState === 'tried' ? '' : pill(select('sess-style', S.sessStyle, [['', 'Todas las modalidades'], ...STYLES.slice(1)], 'Modalidad de ascensión'))}
      </div>
      ${shown.length ? `<div class="ax-sess-list">${shown.map(g => sessionCard(g, { face: true, tag: S.page === 'global' && !kind })).join('')}</div>` : `<p class="ax-empty">${filtered ? 'Ninguna sesión con estos filtros.' : 'No hay sesiones en este periodo.'}</p>`}
      ${list.length > shown.length ? `<button type="button" class="ax-btn ax-btn--soft" data-ax="page-more">Mostrar más (${list.length - shown.length})</button>` : ''}
      ${undated ? `<p class="ax-note">${I.info}<span>${plural(undated, 'sesión', 'sesiones')} sin fecha: elige «Todo» para verlas.</span></p>` : ''}
      ${climb.length ? '<button type="button" class="ax-btn ax-btn--soft" data-ax="climb-export">Exportar mis sesiones</button>' : ''}`;
    hydrateThumbs(el);
  }

  const scrollers = () => [$('activity-view'), document.querySelector('#activity-view .activity-scroll-container')].filter(Boolean);
  function openPage(kind) {
    S.pageScroll = scrollers().map(x => x.scrollTop);
    S.page = kind; S.sessShown = 20; S.sessState = 'all'; S.sessStyle = ''; S.sessType = ''; S.sessKind = '';
    $('activity-view').dataset.axPage = 'sessions';
    $('ax-page').hidden = false;
    renderPage();
    scrollers().forEach(x => { x.scrollTop = 0; });
    $('ax-page').querySelector('h1')?.focus({ preventScroll: true });
  }
  function closePage() {
    if (!S.page) return;
    const kind = S.page;
    S.page = null;
    delete $('activity-view').dataset.axPage;
    $('ax-page').hidden = true;
    $('ax-page').innerHTML = '';
    scrollers().forEach((x, i) => { x.scrollTop = S.pageScroll[i] || 0; });
    document.querySelector(`[data-ax="page-open"][data-kind="${kind}"]`)?.focus({ preventScroll: true });
  }

  // ── Sesiones de escalada (reales, iniciadas desde el mapa) ───────────
  // Separadas de «Últimas sesiones», que agrupa ascensos por día y lugar: aquí cada tarjeta es una sesión con
  // cronómetro (climb-session.js) y su detalle es el mismo resumen que se ve al finalizarla.
  function climbCard(c, i) {
    const d = new Date(c.startedAt);
    const st = c.stats || {};
    // El máximo guardado en la sesión mezcla vías y bloques: si hay bloques no se muestra
    const mixed = S.groups.some(g => g.clock && g.clock.id === c.id && g.items.some(x => x.type === 'boulder'));
    const dur = typeof kxsFormatDuration === 'function' ? kxsFormatDuration(c.activeMs || 0) : '';
    const bits = [dur, c.type === 'gym' ? plural(st.routes || 0, 'registro', 'registros') : plural(st.routes || 0, 'vía', 'vías'), st.meters > 0 ? `${nf.format(st.meters)} m` : '', c.gps && c.gps.enabled && c.gps.distanceM > 0 && typeof kxsFormatDistance === 'function' ? kxsFormatDistance(c.gps.distanceM) : ''].filter(Boolean);
    return `<button type="button" class="ax-sess" data-ax="climb-open" data-i="${i}">
      <span class="ax-thumb ax-thumb--lg ax-datetile"><b>${d.getDate()}</b><small>${MONTHS[d.getMonth()]}</small></span>
      <span class="ax-sess-text">
        <small>${fmtDayYear(d)}</small>
        <strong>${esc(c.schoolName || 'Sesión de escalada')}</strong>
        <span class="ax-sess-chips">${bits.map(t => `<em>${esc(t)}</em>`).join('')}${st.maxGrade && !mixed ? `<em class="ax-chip-grade" style="--c:${gcolor(st.maxGrade)}">${esc(st.maxGrade)}</em>` : ''}</span>
      </span>
      <span class="ax-sess-go">${I.chevron}</span>
    </button>`;
  }

  // Cómo te sientes escalando: evolución de lo anotado al cerrar las sesiones de ese tipo (climb-session.js)
  function moodTrendHTML(list) {
    if (typeof kxsMoodTrend !== 'function' || typeof kxsMoodFace !== 'function') return '';
    const t = kxsMoodTrend(list.map(([c]) => c), 10);
    if (!t.count) return '';
    const pos = new Map(list.map(([c, i]) => [c.id, i]));
    const fmt = v => Number(v).toFixed(1).replace('.', ',');
    const faces = t.series.map(p => {
      const d = new Date(p.at);
      const label = `${fmtDayYear(d)}: ${p.overall ? KXS_MOOD_OVERALL[p.overall] : 'sin valoración general'}`;
      return `<button type="button" class="ax-mood-day" data-ax="climb-open" data-i="${pos.get(p.id)}" aria-label="${esc(label)}">${kxsMoodFace(p.overall, 26)}<small>${d.getDate()} ${MONTHS[d.getMonth()]}</small></button>`;
    }).join('');
    const bars = KXS_MOOD_SCALES.filter(s => t.avg[s.key] != null).map(s => `<div><dt>${esc(s.label)}</dt><dd>${kxsMoodMeterHTML(Math.round(t.avg[s.key]), s.label)}<b>${fmt(t.avg[s.key])}</b></dd></div>`).join('');
    return `<div class="ax-mood">
      <div class="ax-mood-head"><h3>Cómo te sientes escalando</h3><small>${t.count === 1 ? 'Tu última sesión con registro' : `Tus últimas ${t.count} sesiones con registro`}</small></div>
      <div class="ax-mood-days">${faces}</div>
      ${bars ? `<dl class="kxs-mood-bars ax-mood-bars">${bars}</dl>` : ''}
      ${t.tags.length ? `<p class="kxs-mood-chips">${t.tags.map(([k, n]) => `<span>${esc(KXS_MOOD_TAG_LABEL[k] || k)}${n > 1 ? ` <b>×${n}</b>` : ''}</span>`).join('')}</p>` : ''}
    </div>`;
  }

  // Sesiones cronometradas de roca o de rocódromo, con su posición en S.climb
  const climbOf = kind => S.climb.map((c, i) => [c, i]).filter(([c]) => !kind || (c.type === 'gym') === (kind === 'gym'));

  async function loadClimbSessions() {
    const token = ++S.climbToken;
    if (!window.KruxSession) return;
    try {
      const list = await KruxSession.list(50);
      if (token !== S.climbToken) return;
      S.climb = list;
    } catch (e) { return; }
    if (!S.loaded) return;
    regroup();
    renderConsistency(); renderPeriod(); renderSessions(); renderRecords();
  }

  async function openClimbSession(id) {
    let c = S.climb.find(x => x.id === id);
    if (!c) { await loadClimbSessions(); c = S.climb.find(x => x.id === id); }
    if (!c || !window.KruxSessionUI) return;
    let entries = [];
    try { entries = await KruxSession.ascentsOf(c.id); } catch (e) { /* se muestra el resumen guardado */ }
    KruxSessionUI.openSummary({ session: c, entries }, { history: true });
  }

  function openSessionSheet(key) {
    // Desde el listado con filtros se ve lo mismo que en su tarjeta
    const g = (S.page && pageGroups().find(x => x.key === key)) || S.groups.find(x => x.key === key);
    if (g) sessionSheet(sessionView(g));
  }

  function sessionSheet(g) {
    const rock = g.kind === 'rock';
    const clockI = g.clock ? S.climb.findIndex(c => c.id === g.clock.id) : -1;
    const sends = g.items.filter(x => x.send).length;
    const mTot = rock && S.metersReady ? g.items.reduce((s, x) => s + (mOf(x) > 0 ? mOf(x) : 0), 0) : 0;
    openSheet({
      title: g.title,
      subtitle: [S.scope === 'global' ? KIND_TXT[g.kind] : '', g.subtitle].filter(Boolean).join(' · '),
      html: `${clockI >= 0 ? climbCard(S.climb[clockI], clockI) : ''}<div class="ax-mini-grid ax-mini-grid--4">
          <div class="ax-mini"><span>${g.boulders ? 'Registros' : 'Vías'}</span><strong>${g.items.length}</strong></div>
          <div class="ax-mini"><span>Máximo</span><strong>${g.max || '—'}</strong></div>
          <div class="ax-mini"><span>Medio</span><strong>${g.avg || '—'}</strong></div>
          <div class="ax-mini"><span>${mTot > 0 ? 'Metros' : 'Encadenadas'}</span><strong>${mTot > 0 ? nf.format(mTot) + ' m' : sends}</strong></div>
        </div>
        ${g.boulders ? `<p class="ax-note">${I.info}<span>Máximo y medio cuentan solo las vías: Boulder va aparte.</span></p>` : ''}
        ${g.items.length ? ascentRows(g.items) : '<p class="ax-empty">Sin ascensiones anotadas en esta sesión.</p>'}
        ${knownSchool(g.schoolId) ? `<button type="button" class="ax-btn ax-btn--soft" data-ax="place-go" data-school="${esc(g.schoolId)}">Ver en el mapa</button>` : ''}`,
    });
  }

  // ══════════════════════════════════════════════════════════════════
  // ROCÓDROMO — evolución física (tests)
  // ══════════════════════════════════════════════════════════════════
  function testSeries(def) {
    return (typeof _gthMeasures !== 'undefined' ? _gthMeasures : []).filter(m => m.testId === def.id).map(m => {
      const d = m.measuredAt && m.measuredAt.toDate ? m.measuredAt.toDate() : new Date(m.measuredAt);
      return { v: def.unit === 'grade' ? rank(m.gradeValue) : m.value, d };
    }).filter(m => m.d && !isNaN(m.d) && m.v != null && m.v >= 0).sort((a, b) => a.d - b.d);
  }

  function renderPhysical() {
    const el = $('ax-physical');
    if (!el) return;
    const defs = (typeof _gthDefs !== 'undefined' ? _gthDefs : []).filter(d => d.pinned);
    const seen = new Set();
    const charts = defs.filter(d => { const k = d.templateKey || d.id; if (seen.has(k)) return false; seen.add(k); return true; })
      .map(d => ({ d, s: testSeries(d) })).filter(x => x.s.length >= 3);
    if (!charts.length) {
      el.innerHTML = '';   // los tests ya no están en esta vista: sin mediciones no hay nada que mostrar ni que pedir
      return;
    }
    el.innerHTML = `<article class="ax-panel">${panelHead('Evolución física')}<div class="ax-phys">${charts.map(({ d, s }) => {
      const vals = s.map(x => x.v), lo = Math.min(...vals), hi = Math.max(...vals), span = hi - lo || 1;
      const up = d.progressDirection === 'higher_is_better';
      // Arriba siempre es mejor: en los tests de «menos es mejor» se invierte el eje
      const yy = v => (up ? 88 - ((v - lo) / span) * 76 : 12 + ((v - lo) / span) * 76).toFixed(1);
      const pts = s.map((x, i) => `${(2 + (i / (s.length - 1)) * 96).toFixed(1)},${yy(x.v)}`).join(' ');
      const unit = typeof _gthUnitLabel === 'function' ? _gthUnitLabel(d) : '';
      const fv = x => d.unit === 'grade' ? (scale(x.v) || '') : `${nf1.format(x.v)} ${unit}`.trim();
      const better = up ? vals[vals.length - 1] - vals[0] : vals[0] - vals[vals.length - 1];
      return `<div class="ax-phys-row">
        <div class="ax-phys-head"><strong>${esc(d.name)}</strong><span class="ax-trend ${better > 0 ? 'is-up' : better < 0 ? 'is-down' : 'is-flat'}">${better > 0 ? 'Mejora' : better < 0 ? 'Empeora' : 'Igual'} desde ${fmtDay(s[0].d)}</span></div>
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" class="ax-phys-svg" role="img" aria-label="Evolución de ${esc(d.name)}: de ${esc(fv(s[0]))} a ${esc(fv(s[s.length - 1]))}"><polyline points="${pts}"/></svg>
        <div class="ax-phys-foot"><span>${fmtDay(s[0].d)} · ${esc(fv(s[0]))}</span><strong>${esc(fv(s[s.length - 1]))}</strong></div>
      </div>`;
    }).join('')}</div></article>`;
  }

  // ══════════════════════════════════════════════════════════════════
  // Rango personalizado
  // ══════════════════════════════════════════════════════════════════
  // target: 'evo' o el bloque cuyo periodo se elige
  function customRangeSheet(target) {
    const cur = target === 'evo' ? S.evoCustom : per(target).custom;
    const today = dkey(new Date());
    const from = cur ? dkey(cur.from) : dkey(addDays(new Date(), -30));
    const to = cur ? dkey(cur.to) : today;
    const sheet = openSheet({
      title: 'Rango personalizado',
      subtitle: 'Elige el periodo a analizar',
      // Al cancelar se vuelve a pintar la sección para que el selector recupere su valor anterior
      onClose: () => (target === 'evo' ? renderEvolution() : drawBlock(target)),
      html: `<div class="ax-presets">${[[7, 'Últimos 7 días'], [30, 'Últimos 30 días'], [90, 'Últimos 3 meses']].map(([n, l]) => `<button type="button" class="ax-seg-btn ax-preset" data-preset="${n}">${l}</button>`).join('')}</div>
        <div class="ax-date-row"><label>Desde<input type="date" id="ax-d-from" value="${from}" max="${today}"></label><label>Hasta<input type="date" id="ax-d-to" value="${to}" max="${today}"></label></div>
        <p class="ax-form-err" id="ax-d-err" role="alert" hidden>La fecha de inicio debe ser anterior a la de fin.</p>
        <div class="ax-actions"><button type="button" class="ax-btn ax-btn--soft" data-ax-close>Cancelar</button><button type="button" class="ax-btn" id="ax-d-apply">Aplicar</button></div>`,
    });
    sheet.querySelectorAll('[data-preset]').forEach(b => b.addEventListener('click', () => {
      sheet.querySelector('#ax-d-from').value = dkey(addDays(new Date(), -parseInt(b.dataset.preset, 10)));
      sheet.querySelector('#ax-d-to').value = today;
    }));
    sheet.querySelector('#ax-d-apply').addEventListener('click', () => {
      const f = sheet.querySelector('#ax-d-from').value, t = sheet.querySelector('#ax-d-to').value;
      if (!f || !t || f > t) { sheet.querySelector('#ax-d-err').hidden = false; return; }
      const range = { from: fromInput(f), to: fromInput(t) };
      closeSheet(true);
      if (target !== 'evo') { S.periods[target] = { p: 'custom', custom: range }; drawBlock(target); }
      else { S.evoCustom = range; S.evoPeriod = 'custom'; S.evoSel = null; renderEvolution(); }
    });
  }

  // ── Eventos ──────────────────────────────────────────────────────────
  // Tras volver a dibujar un bloque, el foco vuelve al mismo control
  const refocus = (box, action, v) => document.querySelector(`${box} [data-ax="${action}"]${v == null ? '' : `[data-v="${v}"]`}`)?.focus({ preventScroll: true });

  function onClick(e) {
    const t = e.target.closest('[data-ax]');
    if (!t || !t.closest('#activity-view, .ax-sheet-overlay')) return;
    const v = t.dataset.v;
    switch (t.dataset.ax) {
      case 'perf-more': S.perfMore = !S.perfMore; renderPerf(); break;
      case 'meters-hitos': hitosSheet(t.dataset.block); break;
      case 'evo-view': S.evoView = v; renderEvolution(); break;
      case 'evo-bar': S.evoSel = parseInt(t.dataset.i, 10); renderEvolution(); break;
      case 'pyr-row': (t.dataset.kind === 'gym' ? gymPyramidSheet : pyramidSheet)(t.dataset.g); break;
      case 'cal-mode': S.cal.mode = v; renderConsistency(); document.querySelector(`#ax-consistency [data-ax="cal-mode"][data-v="${v}"]`)?.focus({ preventScroll: true }); break;
      case 'cal-move': moveCal(parseInt(v, 10)); break;
      case 'cal-day': daySheet(t.dataset.k); break;
      case 'rec-more': S.recMore = !S.recMore; renderRecords(); break;
      case 'place-go': closeSheet(true); if (typeof _navigateToGymOnMap === 'function') _navigateToGymOnMap(t.dataset.school); break;
      case 'goto-map': if (typeof switchView === 'function') switchView('map-view'); break;
      case 'climb-export': if (window.KruxSessionUI) KruxSessionUI.openExport(); break;
      case 'sess-open': openSessionSheet(t.dataset.k); break;
      case 'global-more': S.globalMore = !S.globalMore; renderGlobalSummary(); refocus('#ax-global-summary', 'global-more'); break;
      case 'sess-kind': S.sessKind = v; S.sessType = ''; S.sessShown = 20; renderPage(); refocus('#ax-page', 'sess-kind', v); break;
      case 'gym-more': S.gymMore = !S.gymMore; renderGymSummary(); refocus('#ax-gym-summary', 'gym-more'); break;
      case 'gym-type': { const host = t.closest('.ax-sec'); S.gymType = v; if (v === 'boulder' && S.gymStyle === 'toprope') S.gymStyle = ''; renderGymComfort(); renderGymPyramid(); if (host) refocus(`#${host.id}`, 'gym-type', v); break; }
      case 'gym-style': S.gymStyle = v; renderGymPyramid(); refocus('#ax-gym-pyramid', 'gym-style', v); break;
      case 'pyr-style': S.pyrStyle = v; renderPyramid(); document.querySelector(`#ax-pyramid [data-ax="pyr-style"][data-v="${v}"]`)?.focus({ preventScroll: true }); break;
      case 'page-open': openPage(t.dataset.kind); break;
      case 'page-close': closePage(); break;
      case 'page-more': S.sessShown += 20; renderPage(); break;
      case 'climb-open': closeSheet(); openClimbSession(S.climb[parseInt(t.dataset.i, 10)] && S.climb[parseInt(t.dataset.i, 10)].id); break;
      case 'retry': if (typeof loadActivityData === 'function') { showLoading(); loadActivityData(); } break;
    }
  }

  function onChange(e) {
    const t = e.target.closest('[data-ax-change]');
    if (!t || !t.closest('#activity-view')) return;
    const v = t.value;
    switch (t.dataset.axChange) {
      case 'period': { const b = t.dataset.block; if (v === 'custom') customRangeSheet(b); else { per(b).p = v; drawBlock(b); } break; }
      case 'evo-period': if (v === 'custom') customRangeSheet('evo'); else { S.evoPeriod = v; S.evoSel = null; renderEvolution(); } break;
      case 'places-tab': S.placesTab = v; renderPlaces(); break;
      case 'pyr-state': S.pyrState = v; renderPyramid(); break;
      case 'gym-state': S.gymState = v; renderGymPyramid(); break;
      case 'sess-type': S.sessType = v; S.sessShown = 20; renderPage(); break;
      case 'sess-state': S.sessState = v; if (v === 'tried') S.sessStyle = ''; S.sessShown = 20; renderPage(); break;
      case 'sess-style': S.sessStyle = v; S.sessShown = 20; renderPage(); break;
    }
  }

  // ── Estados globales ────────────────────────────────────────────────
  const SECTIONS = ['ax-consistency', 'ax-global-meters', 'ax-global-summary', 'ax-last-global', 'ax-perf', 'ax-comfort', 'ax-pyramid', 'ax-meters', 'ax-last-rock', 'ax-project', 'ax-evolution', 'ax-records', 'ax-places', 'ax-gym-summary', 'ax-gym-comfort', 'ax-gym-pyramid', 'ax-last-gym', 'ax-physical'];

  function showLoading() {
    SECTIONS.forEach(id => { const el = $(id); if (el) el.innerHTML = `<div class="ax-panel"><div class="ax-skel" style="height:${id === 'ax-project' ? 220 : id === 'ax-consistency' ? 300 : 110}px"></div></div>`; });
  }

  function showError() {
    const el = $('ax-consistency');   // visible en las tres vistas
    if (el) el.innerHTML = '<div class="ax-panel ax-error" role="alert"><p>No se han podido cargar tus datos de actividad.</p><button type="button" class="ax-btn" data-ax="retry">Reintentar</button></div>';
    if (!S.loaded) SECTIONS.filter(id => id !== 'ax-consistency').forEach(id => { const x = $(id); if (x) x.innerHTML = ''; });
  }

  function render(all) {
    S.loaded = true;
    normalize(all);
    renderConsistency();
    renderProject();
    renderPeriod();
    renderEvolution();
    renderRecords();
    renderPlaces();
    loadClimbSessions();
    renderSessions();
    renderPhysical();
    resolveMeters();
  }

  // La llama el módulo principal al pulsar los filtros anteriores ('all' | 'flash' | 'redpoint' | 'project')
  function setSessionFilter(f) {
    if (S.page !== 'rock') return;
    S.sessState = f === 'project' ? 'tried' : 'all';
    S.sessStyle = f === 'flash' || f === 'redpoint' ? f : '';
    renderPage();
  }

  // Botón «atrás» de Android (capacitor-init.js): cierra la hoja o el listado si Actividad está a la vista
  function handleBack() {
    if (sheetEl) { closeSheet(); return true; }
    if (S.page && $('activity-view')?.classList.contains('active')) { closePage(); return true; }
    return false;
  }

  function init() {
    const root = $('activity-view');
    if (!root || root.dataset.axReady) return;
    root.dataset.axReady = '1';
    document.addEventListener('click', onClick);
    document.addEventListener('change', onChange);
    $('ax-scope-select')?.addEventListener('change', e => setScope(e.target.value));
    // Al terminar una sesión de rocódromo, climb-session-ui.js pulsa el botón anterior para ir a esa vista
    $('btn-rocodromo')?.addEventListener('click', () => {
      if (scopeSync) return;
      scopeSync = true; try { setScope('gym'); } finally { scopeSync = false; }
    });
    setScope(S.scope);
    if (!S.loaded) showLoading();   // si los datos ya llegaron no se tapan con el esqueleto
    // Al finalizar una sesión de escalada, su tarjeta aparece sin recargar la pestaña
    if (window.KruxSession) {
      let was = KruxSession.isActive();
      KruxSession.on((type) => { const now = KruxSession.isActive(); if ((was && !now) || type === 'deleted' || type === 'mood') loadClimbSessions(); was = now; });
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();

  window.KruxActivity = {
    render, showError, setSessionFilter, handleBack, renderPhysical, openClimbSession,
    // Funciones puras expuestas para las pruebas
    _test: { milestoneState, lengthOf, MILESTONES, periodRange, bestStreak, delta },
  };
})();
