// ================== KRUX — SESIONES DE ESCALADA: INTERFAZ ==================
// Botón flotante, tarjeta de sesión activa, hoja de inicio, panel de sesión, registro de vías, resumen.
// Reutiliza los componentes compartidos de map-ui.js y la hoja inferior KXMapSheet (en escritorio, la misma
// hoja se muestra como modal centrado por CSS). La lógica y los datos están en climb-session.js.

Object.assign(KX_ICON_PATHS, {
  timer: '<line x1="10" x2="14" y1="2" y2="2"/><line x1="12" x2="15" y1="14" y2="11"/><circle cx="12" cy="14" r="8"/>',
  play: '<polygon points="6 3 20 12 6 21 6 3"/>',
  pause: '<rect x="14" y="4" width="4" height="16" rx="1"/><rect x="6" y="4" width="4" height="16" rx="1"/>',
  users: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
  circleCheck: '<circle cx="12" cy="12" r="10"/><path d="m9 12 2 2 4-4"/>',
  camera: '<path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z"/><circle cx="12" cy="13" r="3"/>',
  gym: '<path d="M6.5 6.5v11M17.5 6.5v11M3.5 9v6M20.5 9v6M6.5 12h11"/>',
  activity: '<path d="M22 12h-2.48a2 2 0 0 0-1.93 1.46l-2.35 8.36a.25.25 0 0 1-.48 0L9.24 2.18a.25.25 0 0 0-.48 0l-2.35 8.36A2 2 0 0 1 4.49 12H2"/>'
});

const KXS_STYLE_LABEL = { redpoint: 'Redpoint', onsight: 'A vista', flash: 'Flash', toprope: 'Top rope', project: 'Proyecto' };

// ============================================
// FORMATOS (puros)
// ============================================
const kxsPlural = (n, one, many) => `${n} ${n === 1 ? one : many}`;
const kxsTime = (ms) => new Date(ms).toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' });
const kxsDate = (ms) => new Date(ms).toLocaleDateString('es-ES', { day: 'numeric', month: 'short', year: 'numeric' }).replace('.', '');
function kxsFormatDistance(m) {
  return m >= 1000 ? `${(m / 1000).toFixed(1).replace('.', ',')} km` : `${Math.round(m)} m`;
}

// Aviso del GPS al iniciar: en la app nativa sigue grabando con el móvil bloqueado; en la web, solo con la app abierta
function kxsGpsNoteText() {
  const cap = window.Capacitor;
  const native = !!(cap && cap.isNativePlatform && cap.isNativePlatform() && cap.Plugins && cap.Plugins.BackgroundGeolocation);
  const android = native && cap.getPlatform && cap.getPlatform() === 'android';
  return native
    ? `Al iniciar, Roka te pedirá permiso de ubicación. Sigue registrando el recorrido con el móvil bloqueado hasta que pauses o finalices la sesión${android ? ' (verás una notificación mientras graba)' : ''}. Si lo deniegas, la sesión sigue igual con cronómetro y vías.`
    : 'Al iniciar, Roka te pedirá permiso de ubicación. En el navegador solo registra con la app abierta: con la pantalla bloqueada el recorrido sale en línea recta. Si lo deniegas, la sesión sigue igual con cronómetro y vías.';
}

// Comparte el texto como archivo (hoja del sistema en el móvil) o lo descarga
async function kxsShareText(text, filename) {
  const cap = window.Capacitor;
  const P = cap && cap.isNativePlatform && cap.isNativePlatform() ? cap.Plugins || {} : {};
  const title = 'Mi entrenamiento en Roka';
  const cancelled = (e) => e && (e.name === 'AbortError' || /cancel/i.test(e.message || ''));
  try {
    if (P.Filesystem && P.Share) {
      const res = await P.Filesystem.writeFile({ path: filename, data: text, directory: 'CACHE', encoding: 'utf8' });
      await P.Share.share({ title, files: [res.uri] });
      return 'shared';
    }
    const file = new File([text], filename, { type: 'text/plain' });
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      await navigator.share({ files: [file], title });
      return 'shared';
    }
  } catch (e) {
    if (cancelled(e)) return 'cancelled';
    console.warn('[sesión] compartir texto:', e);
  }
  const url = URL.createObjectURL(new Blob([text], { type: 'text/plain;charset=utf-8' }));
  const a = document.createElement('a');
  a.href = url; a.download = filename; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
  return 'saved';
}

// Valoración de 1 a 5 estrellas (mismo aspecto que el estado de la vía en «Tu opinión sobre la vía»)
function kxsStarsHTML(value) {
  let html = '';
  for (let i = 1; i <= 5; i++) {
    html += `<button type="button" role="radio" aria-checked="${value === i}" aria-label="${i} de 5" class="kx-avote-star${i <= value ? ' is-on' : ''}" data-kxs="rate" data-v="${i}"><svg width="28" height="28" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.6l2.9 6 6.5.8-4.8 4.5 1.2 6.5L12 17.3l-5.8 3.1 1.2-6.5L2.6 9.4l6.5-.8z"/></svg></button>`;
  }
  return html;
}

// Fila de una vía registrada (panel y resumen): grado, nombre, sector · hora y resultado
// Rocódromo: «Bloque» o «Vía» delante de la hora y, si se guardó con foto, su miniatura
const kxsGymKind = (e) => (e.climbType === 'boulder' ? 'Bloque' : e.climbType === 'indoor' ? 'Vía' : '');
// Estilo de un ascenso como desplegable con forma de etiqueta (al tocarlo se elige otro). none: añade «No la hice».
function kxsStyleSelectHTML(value, { ascentId, none = false, name = '' } = {}) {
  const tone = !value ? 'is-none' : value === 'project' ? 'is-project' : 'is-send';
  const opts = (none ? [['', 'No la hice']] : []).concat(KXS_STYLES.map(v => [v, KXS_STYLE_LABEL[v]]));
  return `<span class="kxs-style-pick ${tone}"><select data-kxs-style data-a="${kxEsc(ascentId)}" aria-label="${kxEsc(`Cómo hiciste ${name || 'la vía'}`)}">
      ${opts.map(([v, l]) => `<option value="${v}"${v === (value || '') ? ' selected' : ''}>${l}</option>`).join('')}</select>${kxIcon('chevronDown', { size: 14 })}</span>`;
}

// Fila de un ascenso. edit: el cuerpo abre la edición y el estilo es un desplegable. pick: fila de una sesión
// compartida (el estilo es el tuyo, con «No la hice»).
function kxsEntryRowHTML(e, { edit = false, pick = null } = {}) {
  const send = e.style !== 'project';
  const grade = e.grade && e.grade !== '?' ? kxsGrade(e.grade) : '';
  const sub = [kxsGymKind(e), e.sector, kxsTime(e.at), e.tries > 1 ? `${e.tries} intentos` : '', e.rating ? '★'.repeat(e.rating) : ''].filter(Boolean).join(' · ');
  const note = e.notes ? `<span class="kxs-entry-note">${kxEsc(e.notes)}</span>` : '';
  // La foto del bloque es un botón aparte: la abre en grande, con sus presas
  const thumb = e.thumbUrl && e.ascentId ? `<button type="button" class="kxs-entry-thumb" data-kxs="entry-photo" data-a="${kxEsc(e.ascentId)}" aria-label="${kxEsc(`Ver la foto de ${e.routeName || 'este registro'}`)}"><img src="${kxEsc(e.thumbUrl)}" alt="" loading="lazy"></button>` : '';
  const main = `<span class="kxs-grade${grade ? '' : ' is-none'}"${grade ? ` style="--c:${kxGradeColor(grade)}"` : ''}>${kxEsc(grade || '—')}</span>
    <span class="kxs-entry-text"><strong>${kxEsc(e.routeName || 'Vía')}</strong><small>${kxEsc(sub)}</small>${note}</span>`;
  if (pick && e.ascentId) return `<div class="kxs-entry kxs-entry--pick"><span class="kxs-entry-main">${main}${thumb}</span>${kxsStyleSelectHTML(pick.value, { ascentId: e.ascentId, none: true, name: e.routeName })}</div>`;
  if (edit && e.ascentId) {
    return `<div class="kxs-entry kxs-entry--edit"><button type="button" class="kxs-entry-main" data-kxs="edit-entry" data-a="${kxEsc(e.ascentId)}" aria-label="${kxEsc(`Editar ${e.routeName || 'ascenso'}`)}">${main}</button>${thumb}${kxsStyleSelectHTML(e.style, { ascentId: e.ascentId, name: e.routeName })}</div>`;
  }
  return `<div class="kxs-entry">${main}${thumb}${kxTagHTML({ text: KXS_STYLE_LABEL[e.style] || '', tone: send ? 'forest' : 'neutral' })}</div>`;
}

// Cuerpo del resumen de una sesión finalizada (también el detalle de Actividad)
function kxsSummaryBodyHTML(session, entries, opts = {}) {
  if (session.type === 'gym') return kxsGymSummaryBodyHTML(session, entries, opts);
  const st = session.stats || kxsStats(entries);
  const empty = (tile) => tile.replace('class="kx-stat"', 'class="kx-stat kxs-stat-empty"');
  const tile = (icon, value, label) => (value ? kxStatTileHTML({ icon, value, label }) : empty(kxStatTileHTML({ icon, value: 'Sin datos', label })));
  const gps = session.gps || {};
  // Desglose guardado al cerrar la sesión; las sesiones anteriores a este cálculo se estiman con lo que haya
  const kc = st.kcal && st.kcal.total != null
    ? st.kcal
    : kxsEstimateKcal({ entries, activeMs: session.activeMs || kxsActiveMs(session), track: session.track || [], kg: window.KruxWeight && KruxWeight.get() });
  const kcal = kc.total;
  const hasDist = gps.enabled && gps.distanceM > 0;
  const tiles = [
    kxStatTileHTML({ icon: 'clock', value: kxsFormatDuration(session.activeMs || kxsActiveMs(session)), label: 'Duración' }),
    kxStatTileHTML({ icon: 'mountain', value: String(st.routes), label: 'Vías registradas' }),
    tile('arrowUpDown', st.meters > 0 ? `${st.meters} m` : '', 'Metros escalados'),
    kxStatTileHTML({ icon: 'circleCheck', value: String(st.sends), label: 'Encadenadas' }),
    tile('flame', kcal > 0 ? `${kcal} kcal` : '', 'Calorías (est.)'),
    tile('route', hasDist ? kxsFormatDistance(gps.distanceM) : '', gps.enabled ? 'Recorrido (GPS)' : 'GPS no utilizado')
  ];
  const notes = [];
  if (kcal > 0) {
    const part = (kcalPart, ms, label) => (kcalPart > 0 ? `${label} ${kcalPart} kcal (${kxsFormatDuration(ms)})` : '');
    const parts = [part(kc.climb, kc.climbMs, 'escalando'), part(kc.walk, kc.walkMs, 'andando'), part(kc.rest, kc.restMs, 'parado o asegurando')].filter(Boolean);
    const kg = kc.kg || KXS_KCAL.kg;
    const who = kc.ownKg ? `con tu peso (${String(kg).replace('.', ',')} kg)` : `con un peso de referencia de ${kg} kg; indica el tuyo en Editar perfil`;
    notes.push(`Calorías estimadas ${who}, no es un dato medido: ${parts.join(' · ')}. Cada vía cuenta el tiempo que se tarda en escalarla según sus metros y su grado, el recorrido a pie sale del GPS y el resto del tiempo cuenta como descanso.`);
  }
  if (st.meters > 0) notes.push('Los metros suman la longitud de las vías encadenadas (también a vista, flash y top rope); los intentos no cuentan.');
  if (st.meters > 0 && st.metersUnknown > 0) notes.push(`${kxsPlural(st.metersUnknown, 'vía encadenada no tiene', 'vías encadenadas no tienen')} longitud registrada y no suma metros.`);
  const note = notes.map(n => `<p class="kxs-note">${kxEsc(n)}</p>`).join('');
  const chart = st.routes > 0
    ? `<section class="kxs-chart" id="kxs-chart">
        <div class="kxs-chart-head"><h3 class="kxs-chart-title">Vías de la sesión</h3>
          <button type="button" class="kxs-chart-more" data-kxs="to-list" aria-label="Ver la lista de vías">${st.routes}${kxIcon('chevronRight', { size: 18 })}</button></div>
        ${kxGradeChartHTML(kxGradeStats(st.gradeCounts, { ungraded: st.ungraded }), { id: 'kxs-gchart', title: 'Vías de la sesión' })}</section>` : '';
  const list = entries.length
    ? kxSectionHTML({ title: 'Lista de vías', meta: String(entries.length), id: 'kxs-list', body: `<div class="kxs-entries">${entries.map(e => kxsEntryRowHTML(e, opts)).join('')}</div>` })
    : `<p class="kxs-empty">No se registró ninguna vía en esta sesión.</p>`;
  return `<div class="kxs-stats kxs-stats--sum">${tiles.join('')}</div>${chart}${note}${list}`;
}

// Resumen de una sesión de rocódromo: sin metros ni GPS; bloques y vías por separado
function kxsGymSummaryBodyHTML(session, entries, opts = {}) {
  const st = session.stats || kxsStats(entries);
  const kc = st.kcal && st.kcal.total != null
    ? st.kcal
    : kxsEstimateKcal({ entries, activeMs: session.activeMs || kxsActiveMs(session), kg: window.KruxWeight && KruxWeight.get() });
  const boulders = entries.filter(e => e.climbType === 'boulder').length;
  const routes = entries.length - boulders;
  const tiles = [
    kxStatTileHTML({ icon: 'clock', value: kxsFormatDuration(session.activeMs || kxsActiveMs(session)), label: 'Duración' }),
    kxStatTileHTML({ icon: 'gym', value: String(st.routes), label: boulders && routes ? `${kxsPlural(boulders, 'bloque', 'bloques')} · ${kxsPlural(routes, 'vía', 'vías')}` : routes ? (routes === 1 ? 'Vía' : 'Vías') : (boulders === 1 ? 'Bloque' : 'Bloques') }),
    kxStatTileHTML({ icon: 'circleCheck', value: String(st.sends), label: 'Encadenados' }),
    st.maxGrade ? kxStatTileHTML({ icon: 'arrowUpDown', value: st.maxGrade, label: 'Grado máximo' }) : '',
    kc.total > 0 ? kxStatTileHTML({ icon: 'flame', value: `${kc.total} kcal`, label: 'Calorías (est.)' }) : ''
  ].filter(Boolean);
  const kg = kc.kg || KXS_KCAL.kg;
  const note = kc.total > 0
    ? `<p class="kxs-note">${kxEsc(`Calorías estimadas ${kc.ownKg ? `con tu peso (${String(kg).replace('.', ',')} kg)` : `con un peso de referencia de ${kg} kg; indica el tuyo en Editar perfil`}, no es un dato medido. Cada bloque cuenta unos 1,5 minutos de esfuerzo por intento y cada vía unos 15 metros; el resto del tiempo, descanso.`)}</p>`
    : '';
  const chart = st.routes > 0
    ? `<section class="kxs-chart" id="kxs-chart">
        <div class="kxs-chart-head"><h3 class="kxs-chart-title">Grados de la sesión</h3>
          <button type="button" class="kxs-chart-more" data-kxs="to-list" aria-label="Ver la lista">${st.routes}${kxIcon('chevronRight', { size: 18 })}</button></div>
        ${kxGradeChartHTML(kxGradeStats(st.gradeCounts, { ungraded: st.ungraded }), { id: 'kxs-gchart', title: 'Grados de la sesión' })}</section>` : '';
  const list = entries.length
    ? kxSectionHTML({ title: 'Bloques y vías', meta: String(entries.length), id: 'kxs-list', body: `<div class="kxs-entries">${entries.map(e => kxsEntryRowHTML(e, opts)).join('')}</div>` })
    : `<p class="kxs-empty">No se registró ningún bloque en esta sesión.</p>`;
  return `<div class="kxs-stats kxs-stats--sum">${tiles.join('')}</div>${chart}${note}${list}`;
}

// ============================================
// CÓMO TE HAS SENTIDO (registro psicológico; datos y reglas en climb-session.js)
// ============================================
// Cara de 1 (muy mal) a 5 (genial), con el mismo trazo que kxIcon
function kxsMoodFace(level, size = 28) {
  const mouth = ['M8.5 15.5h7', 'M8 16.8c1.2-1.7 2.5-2.4 4-2.4s2.8.7 4 2.4', 'M8.5 16.2c1-.8 2.2-1.2 3.5-1.2s2.5.4 3.5 1.2',
    'M8.5 15.5h7', 'M8.5 14.6c1 .9 2.2 1.3 3.5 1.3s2.5-.4 3.5-1.3', 'M7.8 14c1.2 2 2.6 2.9 4.2 2.9s3-.9 4.2-2.9'][level] || 'M8.5 15.5h7';
  return `<svg class="kxs-face kxs-face--${level || 0}" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><path d="M9 9.6h.01M15 9.6h.01" stroke-width="2.6"/><path d="${mouth}"/></svg>`;
}

// Medidor de 5 segmentos (solo lectura)
function kxsMoodMeterHTML(v, label) {
  return `<span class="kxs-mood-meter" role="img" aria-label="${kxEsc(`${label}: ${v} de 5`)}">${[1, 2, 3, 4, 5].map(i => `<i${i <= v ? ' class="is-on"' : ''}></i>`).join('')}</span>`;
}

// Título del contenido de Entrena › Mental sugerido (si ese catálogo está cargado)
function kxsMentalTitle(id) {
  const D = window.KRUX_MENTAL_DATA;
  if (!id || !D || !window.KruxMentalUI) return '';
  const it = [...(D.lessons || []), ...(D.exercises || [])].find(x => x.id === id);
  return it ? it.title : '';
}

// Tarjeta del resumen: lo anotado o, si no hay nada, la invitación a anotarlo
function kxsMoodCardHTML(m) {
  if (!m) {
    return `<button type="button" class="kxs-mood-add" data-kxs="mood-edit">
      <span class="kxs-mood-add-ic">${kxsMoodFace(4, 26)}</span>
      <span class="kxs-type-text"><strong>¿Cómo te has sentido?</strong></span>
      ${kxIcon('chevronRight', { size: 20 })}</button>`;
  }
  const scales = KXS_MOOD_SCALES.filter(s => m[s.key] > 0);
  const tip = kxsMoodSuggestion(m);
  const tipTitle = kxsMentalTitle(tip);
  return `<section class="kxs-mood-card" aria-labelledby="kxs-mood-title">
    <div class="kxs-chart-head"><h3 class="kxs-chart-title" id="kxs-mood-title">Cómo te sentiste</h3>
      <button type="button" class="kxs-chart-more" data-kxs="mood-edit">Editar</button></div>
    ${m.overall ? `<p class="kxs-mood-overall">${kxsMoodFace(m.overall, 32)}<strong>${kxEsc(KXS_MOOD_OVERALL[m.overall])}</strong></p>` : ''}
    ${scales.length ? `<dl class="kxs-mood-bars">${scales.map(s => `<div><dt>${kxEsc(s.label)}</dt><dd>${kxsMoodMeterHTML(m[s.key], s.label)}</dd></div>`).join('')}</dl>` : ''}
    ${m.tags && m.tags.length ? `<p class="kxs-mood-chips">${m.tags.map(t => `<span>${kxEsc(KXS_MOOD_TAG_LABEL[t] || t)}</span>`).join('')}</p>` : ''}
    ${m.note ? `<p class="kxs-mood-note">${kxEsc(m.note)}</p>` : ''}
    ${tipTitle ? `<button type="button" class="kxs-mood-tip" data-kxs="mood-tip" data-id="${kxEsc(tip)}">
      <span class="kxs-type-text"><small>Para la próxima, en Entrena › Mental</small><strong>${kxEsc(tipTitle)}</strong></span>${kxIcon('chevronRight', { size: 18 })}</button>` : ''}
  </section>`;
}

// ============================================
// INTERFAZ
// ============================================
const KruxSessionUI = (() => {
  let el = null, sheet = null, view = null, ctx = {};
  let fab = null, card = null, tickTimer = 0, trackDrawn = 0;
  let followed = null;                      // [{ id, name }] (se carga al abrir el selector de compañeros)
  let gpsToggle = false;
  // Inicio: tipo de sesión y, en rocódromo, el rocódromo y los compañeros elegidos antes de empezar
  let startType = 'rock', startGym = null, startPeers = [];
  let startClimb = (() => { try { return localStorage.getItem('kxs-gym-climb') === 'via' ? 'via' : 'boulder'; } catch (_) { return 'boulder'; } })();
  let quiet = false;   // cambio que ya se ve en la hoja abierta (compañeros): no se vuelve a pintar
  const isGym = () => { const it = S() && S().get(); return !!(it && it.session.type === 'gym'); };

  const S = () => window.KruxSession;
  const toast = (msg, type = 'info') => { if (typeof showToast === 'function') showToast(msg, type); };
  const signedIn = () => !!(typeof firebase !== 'undefined' && firebase.auth && firebase.auth().currentUser);

  // ---------- Hoja ----------
  function ensureSheet() {
    if (el) return;
    el = document.createElement('div');
    el.id = 'kx-sess-sheet';
    el.className = 'bottom-sheet hidden';
    el.setAttribute('role', 'dialog');
    el.setAttribute('aria-modal', 'true');
    el.setAttribute('aria-labelledby', 'kx-sess-title');
    el.innerHTML = '<div class="kx-msheet-drag" id="kx-sess-drag"></div><div class="bottom-sheet-content kx-msheet-body" id="kx-sess-body"></div><div class="kx-msheet-foot" id="kx-sess-foot"></div>';
    document.body.appendChild(el);
    sheet = KXMapSheet.create(el, {
      snaps: ['expanded'],
      onStateChange: (s) => { document.body.classList.toggle('kx-sess-open', s !== 'hidden'); if (s === 'hidden') dropRouteMap(); }
    });
    el.addEventListener('click', onClick);
    el.addEventListener('change', onChange);
  }

  function isOpen() { return !!(sheet && sheet.state !== 'hidden'); }
  function close() { dropRouteMap(); if (sheet) sheet.close(); view = null; }

  // ---------- Mapa del recorrido (resumen de una sesión con GPS) ----------
  // Un mapa pequeño propio con la vista base que el usuario tiene elegida; se destruye al cambiar de vista
  // para no dejar contextos WebGL vivos. Sin MapLibre o sin WebGL se dibuja el recorrido en SVG.
  let routeMap = null;
  function dropRouteMap() {
    if (!routeMap) return;
    try { routeMap.remove(); } catch (e) { /* ya destruido */ }
    routeMap = null;
  }
  function routeSvgHTML(pts) {
    const fit = window.KruxSessionShare ? KruxSessionShare.fitTrack(pts, 320, 180, 18) : [];
    if (fit.length < 2) return '';
    const d = fit.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join(' ');
    const [sx, sy] = fit[0], [ex, ey] = fit[fit.length - 1];
    return `<svg class="kxs-routemap-svg" viewBox="0 0 320 180" preserveAspectRatio="xMidYMid meet" aria-hidden="true">
      <path class="kxs-fc-route" d="${d}"/><circle class="kxs-fc-start" cx="${sx.toFixed(1)}" cy="${sy.toFixed(1)}" r="6"/><circle class="kxs-fc-end" cx="${ex.toFixed(1)}" cy="${ey.toFixed(1)}" r="6"/></svg>`;
  }
  function mountRouteMap(box, pts) {
    dropRouteMap();
    const canMap = typeof maplibregl !== 'undefined' && typeof kxBaseStyle === 'function' && typeof MAPLIBRE_CONFIG !== 'undefined'
      && (!maplibregl.supported || maplibregl.supported());
    if (!canMap) { box.innerHTML = routeSvgHTML(pts); return; }
    const coords = pts.map(p => [p.lng, p.lat]);
    const bounds = coords.reduce((b, c) => b.extend(c), new maplibregl.LngLatBounds(coords[0], coords[0]));
    const offline = typeof kxIsOffline === 'function' && kxIsOffline();
    const base = offline ? 'sat' : (window.KxBaseMap ? KxBaseMap.stored() : undefined);
    try {
      routeMap = new maplibregl.Map({
        container: box, style: kxBaseStyle(MAPLIBRE_CONFIG.MAPTILER_KEY, base, { offline }),
        bounds, fitBoundsOptions: { padding: 32, maxZoom: 17 },
        cooperativeGestures: true, dragRotate: false, pitchWithRotate: false, attributionControl: { compact: true }
      });
    } catch (e) { routeMap = null; box.innerHTML = routeSvgHTML(pts); return; }
    const m = routeMap;
    m.on('load', () => {
      // La hoja aún se estaba abriendo al crear el mapa: se vuelve a medir y encuadrar con su tamaño final
      m.resize();
      m.fitBounds(bounds, { padding: 32, maxZoom: 17, duration: 0 });
      const attrib = box.querySelector('.maplibregl-ctrl-attrib');
      if (attrib) attrib.classList.remove('maplibregl-compact-show');   // la atribución empieza plegada (botón «i»)
      m.addSource('kxs-route', { type: 'geojson', data: { type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: coords } } });
      m.addLayer({ id: 'kxs-route-casing', type: 'line', source: 'kxs-route', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': '#F7F6F0', 'line-width': 7, 'line-opacity': 0.9 } });
      m.addLayer({ id: 'kxs-route-line', type: 'line', source: 'kxs-route', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': '#FF8D67', 'line-width': 4 } });
      m.addSource('kxs-route-ends', { type: 'geojson', data: { type: 'FeatureCollection', features: [
        { type: 'Feature', properties: { end: 0 }, geometry: { type: 'Point', coordinates: coords[0] } },
        { type: 'Feature', properties: { end: 1 }, geometry: { type: 'Point', coordinates: coords[coords.length - 1] } }] } });
      m.addLayer({ id: 'kxs-route-ends', type: 'circle', source: 'kxs-route-ends', paint: {
        'circle-radius': 6, 'circle-stroke-width': 2.5, 'circle-stroke-color': '#F7F6F0',
        'circle-color': ['case', ['==', ['get', 'end'], 1], '#FF8D67', '#153E35'] } });   // colores de marca (--kx-coral / --kx-forest)
    });
    m.on('error', (e) => { if (e && e.error && /webgl/i.test(String(e.error.message))) { dropRouteMap(); box.innerHTML = routeSvgHTML(pts); } });
  }

  // Huella de lo que pinta una vista, sin el cronómetro (cambia cada segundo y se actualiza aparte)
  const viewSig = v => [v.title, v.meta, v.head, v.aside, v.body, v.foot].join('\u0001').replace(/(data-kxs-clock[^>]*>)[^<]*/g, '$1');
  let activeSig = '';

  function setView(name, data = {}) {
    ensureSheet();
    dropRouteMap();
    view = name; ctx = data;
    const v = VIEWS[name](data);
    activeSig = name === 'active' ? viewSig(v) : '';
    const body = el.querySelector('#kx-sess-body');
    const keep = body.scrollTop;
    el.querySelector('#kx-sess-drag').innerHTML = v.head
      ? `<button type="button" class="kx-msheet-grip" aria-label="Ampliar ficha" aria-expanded="false"></button>${v.head}`
      : kxSheetDragHTML({ title: v.title, titleId: 'kx-sess-title', metaHTML: v.meta || '', asideHTML: v.aside || '' });
    el.dataset.view = name;   // la hoja reescribe sus clases al cambiar de altura: la vista va en un atributo
    body.innerHTML = v.body;
    el.querySelector('#kx-sess-foot').innerHTML = v.foot || '';
    el.querySelector('#kx-sess-foot').hidden = !v.foot;
    body.scrollTop = data.keepScroll ? keep : 0;
    if (v.after) v.after(el);
    if (!isOpen()) sheet.open('expanded'); else sheet.refresh();
    tick();
  }

  // ---------- Vistas ----------
  const VIEWS = {
    start() {
      const gps = gpsToggle;
      const gym = startType === 'gym';
      const typeBtn = (t, icon, title, sub) => `<button type="button" class="kxs-type kxs-type--pick${startType === t ? ' is-on' : ''}" data-kxs="type" data-type="${t}" aria-pressed="${startType === t}">
            <span class="kxs-type-ic">${kxIcon(icon, { size: 24 })}</span>
            <span class="kxs-type-text"><strong>${title}</strong><small>${sub}</small></span>
            <span class="kxs-type-ok">${kxIcon('check', { size: 16, stroke: 3 })}</span>
          </button>`;
      const peerLabel = startPeers.length ? kxsPlural(startPeers.length, 'compañero', 'compañeros') : 'Añadir compañeros (opcional)';
      return {
        title: 'Nueva sesión',
        body: `<p class="kxs-lead">${gym ? 'Cronometra tu entreno y ve registrando los bloques con su foto según los haces.' : 'Registra tu jornada de escalada y guarda tus ascensos sobre el mapa.'}</p>
          <div class="kxs-types" role="group" aria-label="Tipo de sesión">
            ${typeBtn('rock', 'mountain', 'Escalada en roca', 'Registra las vías que vas escalando en sectores reales.')}
            ${typeBtn('gym', 'gym', 'Rocódromo', 'Cronómetro, fotos y bloques en tiempo real. Sin GPS.')}
          </div>
          ${gym ? `<div class="kxs-field"><h3 class="kxs-label">¿Qué vas a escalar?</h3>
            ${kxSegmentedHTML({ items: [{ value: 'boulder', label: 'Boulder' }, { value: 'via', label: 'Vías' }], value: startClimb, label: 'Qué vas a escalar', attrs: { id: 'kxs-climb' } })}
            <p class="kxs-note">Se preselecciona al registrar cada ascensión; puedes cambiarlo durante la sesión.</p></div>
          <div class="kxs-field"><h3 class="kxs-label">¿En qué rocódromo estás?</h3>
            ${kxInfoRowHTML({ icon: 'mapPin', label: startGym ? startGym.name : 'Elige un rocódromo', action: true, attrs: { 'data-kxs': 'pick-gym' } })}</div>
          <div class="kxs-field"><h3 class="kxs-label">¿Con quién escalas?</h3>
            ${kxInfoRowHTML({ icon: 'users', label: peerLabel, action: true, attrs: { 'data-kxs': 'peers', 'aria-expanded': 'false' } })}
            <div class="kxs-peers" id="kxs-peers" hidden></div>
            <p class="kxs-note">Se añaden a cada bloque que registres; puedes cambiarlos durante la sesión.</p></div>` : `
          <div class="kxs-switchrow">
            <span class="kxs-switchrow-ic">${kxIcon('mapPin', { size: 22 })}</span>
            <span class="kxs-type-text"><strong id="kxs-gps-label">Seguimiento GPS</strong><small>Opcional. Guarda tu recorrido y calcula la distancia.</small></span>
            <button type="button" class="kxs-switch" role="switch" aria-checked="${gps}" aria-labelledby="kxs-gps-label" data-kxs="gps"><span></span></button>
          </div>
          <p class="kxs-note" id="kxs-gps-note"${gps ? '' : ' hidden'}>${kxsGpsNoteText()}</p>`}`,
        foot: kxButtonHTML({ icon: 'play', label: 'Iniciar sesión', size: 'lg', attrs: { 'data-kxs': 'start' } }),
        after(root) {
          const seg = root.querySelector('#kxs-climb');
          if (seg) kxBindSegmented(seg, (v) => { startClimb = v === 'via' ? 'via' : 'boulder'; try { localStorage.setItem('kxs-gym-climb', startClimb); } catch (_) {} });
        }
      };
    },

    active({ paused = S().isPaused() } = {}) {
      const item = S().get();
      if (!item) return VIEWS.start();
      if (item.session.type === 'gym') return VIEWS.gymActive({ paused });
      const s = item.session, st = S().stats();
      const school = s.schoolName || '';
      const gpsLine = s.gps.enabled
        ? (s.gps.status === 'denied' ? 'GPS sin permiso de ubicación'
          : s.gps.status === 'error' ? 'GPS no disponible'
          : `GPS activo${s.gps.distanceM > 0 ? ' · ' + kxsFormatDistance(s.gps.distanceM) : ''}`)
        : '';
      const entries = item.entries.slice().reverse();
      const pending = S().pendingCount();
      return {
        title: paused ? 'Sesión en pausa' : 'Sesión en curso',
        meta: `<span class="kxs-live${paused ? ' is-paused' : ''}"></span>${kxEsc(school || 'Escalada en roca')}`,
        body: `<div class="kxs-clock${paused ? ' is-paused' : ''}" data-kxs-clock aria-label="Tiempo transcurrido">${kxsFormatClock(S().elapsedMs())}</div>
          <div class="kxs-stats kxs-stats--3">
            ${kxStatTileHTML({ icon: 'mountain', value: String(st.routes), label: st.routes === 1 ? 'Vía' : 'Vías' })}
            ${st.meters > 0 ? kxStatTileHTML({ icon: 'ruler', value: `${st.meters} m`, label: 'Escalados' }) : kxStatTileHTML({ icon: 'circleCheck', value: String(st.sends), label: 'Encadenadas' })}
            ${st.meters > 0 ? kxStatTileHTML({ icon: 'circleCheck', value: String(st.sends), label: 'Encadenadas' }) : kxStatTileHTML({ icon: 'calendarClock', value: kxsTime(s.startedAt), label: 'Inicio' })}
          </div>
          ${gpsLine ? `<p class="kxs-gps${s.gps.status === 'denied' || s.gps.status === 'error' ? ' is-warn' : ''}">${kxIcon('mapPin', { size: 16 })}<span data-kxs-gps>${kxEsc(gpsLine)}</span></p>` : ''}
          ${pending ? `<p class="kxs-gps">${kxIcon('wifiOff', { size: 16 })}<span>${kxEsc(kxsPlural(pending, 'registro pendiente', 'registros pendientes'))} de sincronizar; se subirán al volver la conexión.</span></p>` : ''}
          ${kxSectionHTML({
            title: 'Vías registradas', meta: String(st.routes), cls: 'kxs-sec',
            body: entries.length
              ? `<div class="kxs-entries">${entries.map(e => kxsEntryRowHTML(e, { edit: true })).join('')}</div>`
              : '<p class="kxs-empty">Aún no has registrado ninguna vía. Abre una vía en el mapa y pulsa «Registrar ascenso».</p>'
          })}`,
        foot: kxButtonHTML({ icon: paused ? 'play' : 'pause', label: paused ? 'Reanudar' : 'Pausar', variant: 'secondary', size: 'lg', attrs: { 'data-kxs': 'toggle' } })
          + kxButtonHTML({ icon: 'circleCheck', label: 'Finalizar', size: 'lg', attrs: { 'data-kxs': 'confirm-finish' } })
      };
    },

    // «+» de Actividad › Rocódromo: registrar una ascensión suelta o empezar la sesión en tiempo real
    gymChoice() {
      const opt = (act, icon, title, sub) => `<button type="button" class="kxs-type kxs-type--pick" data-kxs="${act}">
            <span class="kxs-type-ic">${kxIcon(icon, { size: 24 })}</span>
            <span class="kxs-type-text"><strong>${title}</strong><small>${sub}</small></span>
            ${kxIcon('chevronRight', { size: 20 })}</button>`;
      return {
        title: 'Rocódromo',
        body: `<div class="kxs-types">
            ${opt('choose-live', 'timer', 'Sesión en tiempo real', 'Cronómetro y bloques con foto según los vas haciendo.')}
            ${opt('choose-log', 'plus', 'Registrar una ascensión', 'Anota un bloque o una vía que ya has hecho.')}
          </div>`
      };
    },

    gymActive({ paused }) {
      const item = S().get();
      const s = item.session, st = S().stats();
      const entries = item.entries.slice().reverse();
      const pending = S().pendingCount();
      const peers = s.companions || [];
      const peerLabel = peers.length ? `Con ${kxsPlural(peers.length, 'compañero', 'compañeros')}` : 'Añadir compañeros';
      return {
        title: paused ? 'Sesión en pausa' : 'Sesión en curso',
        meta: `<span class="kxs-live${paused ? ' is-paused' : ''}"></span>${kxEsc(s.schoolName || 'Rocódromo')}`,
        body: `<div class="kxs-clock${paused ? ' is-paused' : ''}" data-kxs-clock aria-label="Tiempo transcurrido">${kxsFormatClock(S().elapsedMs())}</div>
          <div class="kxs-stats kxs-stats--3">
            ${kxStatTileHTML({ icon: 'gym', value: String(st.routes), label: 'Registrados' })}
            ${kxStatTileHTML({ icon: 'circleCheck', value: String(st.sends), label: 'Encadenados' })}
            ${kxStatTileHTML({ icon: 'arrowUpDown', value: st.maxGrade || '—', label: 'Grado máx.' })}
          </div>
          ${kxSegmentedHTML({ items: [{ value: 'boulder', label: 'Boulder' }, { value: 'via', label: 'Vías' }], value: s.climb === 'via' ? 'via' : 'boulder', label: 'Qué estás escalando', attrs: { id: 'kxs-climb-live' } })}
          <div class="kxs-addrow">
            ${kxButtonHTML({ icon: 'camera', label: s.climb === 'via' ? 'Vía con foto' : 'Bloque con foto', size: 'lg', attrs: { 'data-kxs': 'add-block', 'data-photo': '1' } })}
            ${kxButtonHTML({ icon: 'plus', label: 'Sin foto', variant: 'secondary', size: 'lg', attrs: { 'data-kxs': 'add-block' } })}
          </div>
          <div class="kxs-field">
            ${kxInfoRowHTML({ icon: 'users', label: peerLabel, action: true, attrs: { 'data-kxs': 'peers', 'aria-expanded': 'false' } })}
            <div class="kxs-peers" id="kxs-peers" hidden></div></div>
          ${pending ? `<p class="kxs-gps">${kxIcon('wifiOff', { size: 16 })}<span>${kxEsc(kxsPlural(pending, 'registro pendiente', 'registros pendientes'))} de sincronizar; se subirán al volver la conexión.</span></p>` : ''}
          ${kxSectionHTML({
            title: 'Bloques y vías', meta: String(st.routes), cls: 'kxs-sec',
            body: entries.length
              ? `<div class="kxs-entries">${entries.map(e => kxsEntryRowHTML(e, { edit: true })).join('')}</div>`
              : '<p class="kxs-empty">Aún no has registrado nada. Pulsa «Bloque con foto» para hacer la foto y marcar las presas, o «Sin foto» para anotarlo rápido.</p>'
          })}`,
        foot: kxButtonHTML({ icon: paused ? 'play' : 'pause', label: paused ? 'Reanudar' : 'Pausar', variant: 'secondary', size: 'lg', attrs: { 'data-kxs': 'toggle' } })
          + kxButtonHTML({ icon: 'circleCheck', label: 'Finalizar', size: 'lg', attrs: { 'data-kxs': 'confirm-finish' } }),
        after(root) {
          const seg = root.querySelector('#kxs-climb-live');
          if (seg) kxBindSegmented(seg, (v) => { try { localStorage.setItem('kxs-gym-climb', v); } catch (_) {} S().setClimb(v); });
        }
      };
    },

    confirm() {
      const n = S().stats() ? S().stats().routes : 0;
      return {
        title: '¿Finalizar la sesión?',
        body: `<p class="kxs-lead">Se detendrá el cronómetro${S().get() && S().get().session.gps.enabled ? ' y el seguimiento GPS' : ''} y verás el resumen de la jornada.</p>
          <p class="kxs-note">${isGym()
            ? (n ? `Tus ${kxsPlural(n, 'registro ya está guardado', 'registros ya están guardados')} como ascensos y se conservan.` : 'No has registrado ningún bloque: la sesión se guardará igualmente en tu historial.')
            : (n ? `Tus ${kxsPlural(n, 'vía', 'vías')} ya están guardadas como ascensos y se conservan.` : 'No has registrado ninguna vía: la sesión se guardará igualmente en tu historial.')}</p>`,
        foot: kxButtonHTML({ label: 'Seguir en la sesión', variant: 'secondary', size: 'lg', attrs: { 'data-kxs': 'back' } })
          + kxButtonHTML({ label: 'Finalizar sesión', size: 'lg', attrs: { 'data-kxs': 'finish' } })
      };
    },

    // Mismos datos que el formulario de ascenso fuera de sesión (intentos, valoración, notas y opinión sobre la vía)
    // más el resultado y los compañeros de la sesión
    register({ info, result = 'send', style = 'redpoint', companions = [], rating = 0 }) {
      const grade = info.grade && info.grade !== '?' ? info.grade : '';
      const peerLabel = companions.length ? kxsPlural(companions.length, 'compañero', 'compañeros') : 'Añadir compañeros';
      return {
        title: info.routeName || 'Vía',
        meta: kxEsc([info.sector, info.schoolName].filter(Boolean).join(' · ')),
        aside: grade ? `<span class="kxs-grade kxs-grade--lg" style="--c:${kxGradeColor(grade)}">${kxEsc(grade)}</span>` : '',
        body: `<div class="kxs-field"><h3 class="kxs-label">Resultado</h3>
            ${kxSegmentedHTML({ items: [{ value: 'send', label: 'Encadenada' }, { value: 'project', label: 'Proyecto' }], value: result, label: 'Resultado', attrs: { id: 'kxs-result' } })}</div>
          <div class="kxs-field" id="kxs-style-field"${result === 'project' ? ' hidden' : ''}><h3 class="kxs-label">Estilo</h3>
            ${kxSegmentedHTML({ items: ['redpoint', 'onsight', 'flash', 'toprope'].map(v => ({ value: v, label: KXS_STYLE_LABEL[v] })), value: style, label: 'Estilo', attrs: { id: 'kxs-style' } })}</div>
          <div class="kxs-field">${kxFieldHTML({ id: 'kxs-tries', label: 'Intentos', type: 'number', value: '1', attrs: { min: '1', max: '999', inputmode: 'numeric' } })}</div>
          <div class="kxs-field"><h3 class="kxs-label">Compañeros</h3>
            ${kxInfoRowHTML({ icon: 'users', label: peerLabel, action: true, attrs: { 'data-kxs': 'peers', 'aria-expanded': 'false' } })}
            <div class="kxs-peers" id="kxs-peers" hidden></div></div>
          <div class="kxs-field"><h3 class="kxs-label" id="kxs-rating-label">Valoración <span class="kx-label-optional">(opcional)</span></h3>
            <div class="kx-avote-stars" role="radiogroup" aria-labelledby="kxs-rating-label" data-kxs-rating>${kxsStarsHTML(rating)}</div></div>
          <div class="kxs-field">${kxFieldHTML({ id: 'kxs-notes', label: 'Notas', type: 'textarea', optional: true, placeholder: 'Cómo fue, pasos clave, condiciones…', attrs: { maxlength: '1000', rows: '3' } })}</div>
          <fieldset class="kx-avote hidden" data-avote="box">
            <legend class="kx-avote-legend">Tu opinión sobre la vía <span>Opcional</span></legend>
            <div class="kx-avote-row"><span class="kx-avote-label" id="kxs-avote-grade-label">Grado</span>
              <div class="kx-avote-opts" data-avote="grade" role="radiogroup" aria-labelledby="kxs-avote-grade-label"></div></div>
            <div class="kx-avote-row"><span class="kx-avote-label" id="kxs-avote-aleje-label">Aleje</span>
              <div class="kx-avote-opts kx-avote-opts--aleje" data-avote="aleje" role="radiogroup" aria-labelledby="kxs-avote-aleje-label"></div></div>
            <div class="kx-avote-row"><span class="kx-avote-label" id="kxs-avote-estado-label">Estado de la vía <small>Seguros y roca</small></span>
              <div class="kx-avote-stars" data-avote="estado" role="radiogroup" aria-labelledby="kxs-avote-estado-label"></div></div>
          </fieldset>`,
        foot: kxButtonHTML({ icon: 'check', label: 'Registrar ascenso', size: 'lg', attrs: { 'data-kxs': 'register' } }),
        after(root) {
          kxBindSegmented(root.querySelector('#kxs-result'), (v) => {
            ctx.result = v;
            root.querySelector('#kxs-style-field').hidden = v === 'project';
            sheet.refresh();
          });
          kxBindSegmented(root.querySelector('#kxs-style'), (v) => { ctx.style = v; });
          // Votos de grado, aleje y estado: el mismo componente que el formulario de ascenso, dentro de esta hoja
          if (typeof kxAscentVotes !== 'undefined') kxAscentVotes.open(info.schoolId, info.routeId, info.grade, root).then(() => sheet.refresh());
        }
      };
    },

    // Tras finalizar (fresh) o desde «Editar» en el resumen. ctx.draft guarda lo elegido mientras se rellena.
    mood({ item, fresh = false, draft = {} }) {
      const s = item.session;
      const pick = (k, v, label, inner) => `<button type="button" role="radio" class="kxs-mood-opt" data-kxs="mood-pick" data-k="${k}" data-v="${v}" aria-checked="${draft[k] === v}" aria-label="${kxEsc(label)}">${inner}</button>`;
      const had = !!s.mood;
      return {
        title: '¿Cómo te has sentido?',
        meta: kxEsc([s.schoolName || (s.type === 'gym' ? 'Rocódromo' : 'Escalada en roca'), kxsDate(s.startedAt)].filter(Boolean).join(' · ')),
        body: `${fresh ? '<p class="kxs-lead">Un minuto para anotarlo. Con el tiempo verás qué te hace escalar mejor y qué te frena.</p>' : ''}
          <div class="kxs-field"><h3 class="kxs-label" id="kxs-mood-o">En general</h3>
            <div class="kxs-mood-faces" role="radiogroup" aria-labelledby="kxs-mood-o">
              ${[1, 2, 3, 4, 5].map(v => pick('overall', v, KXS_MOOD_OVERALL[v], `${kxsMoodFace(v, 30)}<span>${KXS_MOOD_OVERALL[v]}</span>`)).join('')}
            </div></div>
          ${KXS_MOOD_SCALES.map(sc => `<div class="kxs-field kxs-mood-scale">
            <h3 class="kxs-label" id="kxs-mood-${sc.key}">${sc.label}</h3>
            <div class="kxs-mood-dots" role="radiogroup" aria-labelledby="kxs-mood-${sc.key}">
              ${[1, 2, 3, 4, 5].map(v => pick(sc.key, v, `${sc.label}: ${v} de 5${v === 1 ? ` (${sc.low})` : v === 5 ? ` (${sc.high})` : ''}`, String(v))).join('')}
            </div>
            <div class="kxs-mood-ends" aria-hidden="true"><span>${sc.low}</span><span>${sc.high}</span></div></div>`).join('')}
          <div class="kxs-field"><h3 class="kxs-label">Emociones <span class="kx-label-optional">(las que hayas notado)</span></h3>
            <div class="kxs-mood-tags">${KXS_MOOD_TAGS.map(([k, label]) => `<button type="button" class="kxs-mood-tag" data-kxs="mood-tag" data-tag="${k}" aria-pressed="${(draft.tags || []).includes(k)}">${label}</button>`).join('')}</div></div>
          <div class="kxs-field">${kxFieldHTML({ id: 'kxs-mood-note', label: 'Notas', type: 'textarea', optional: true, value: draft.note || '', placeholder: '¿Qué te ha ayudado o frenado hoy?', attrs: { maxlength: '500', rows: '3' } })}</div>
          <p class="kxs-note">Solo lo ves tú: no aparece en el feed, en las historias ni en lo que compartes con tus compañeros. Es un diario personal, no una evaluación.</p>
          ${had && !fresh ? '<button type="button" class="kxs-delete-link" data-kxs="mood-clear">Borrar este registro</button>' : ''}`,
        foot: kxButtonHTML({ icon: 'check', label: 'Guardar', size: 'lg', attrs: { 'data-kxs': 'mood-save' } })
          + kxButtonHTML({ label: fresh ? 'Ahora no' : 'Cancelar', variant: 'secondary', size: 'lg', attrs: { 'data-kxs': 'to-summary' } })
      };
    },

    summary({ item, history = false }) {
      const s = item.session;
      const pts = (s.gps && s.gps.enabled) ? itemTrack(item) : [];
      const hasRoute = pts.length > 1;
      return {
        // Cabecera centrada con cierre a la izquierda y bloque de portada (icono, título, escuela · fecha)
        head: `<header class="kxs-sumhead"><button type="button" class="kx-close" data-kx-close aria-label="Cerrar">${kxIcon('x', { size: 20, stroke: 2 })}</button>
          <h2 class="kxs-sumhead-title" id="kx-sess-title">${s.type === 'gym' ? 'Sesión de rocódromo' : 'Sesión de roca'}</h2><span aria-hidden="true"></span></header>`,
        body: `<div class="kxs-hero"><h3 class="kxs-hero-title">${kxEsc(history ? (s.schoolName || 'Sesión de escalada') : 'Sesión completada')}</h3>
          <p class="kxs-hero-meta">${kxEsc([history ? '' : s.schoolName, kxsDate(s.startedAt)].filter(Boolean).join(' · '))}</p></div>
          ${hasRoute ? `<figure class="kxs-routemap"><div class="kxs-routemap-map" id="kxs-routemap" role="img" aria-label="Mapa del recorrido de la sesión"></div>
            <figcaption class="kxs-routemap-legend"><span><i class="is-start"></i>Inicio</span><span><i class="is-end"></i>Fin</span>${s.gps.distanceM > 0 ? `<span class="kxs-routemap-dist">${kxEsc(kxsFormatDistance(s.gps.distanceM))}</span>` : ''}</figcaption></figure>` : ''}
          ${window.KruxSessionShare ? `<div class="kxs-share-row">
            ${kxButtonHTML({ icon: 'instagram', label: 'Historia', variant: 'secondary', attrs: { 'data-kxs': 'story' } })}
            ${kxButtonHTML({ icon: s.postId ? 'check' : 'send', label: s.postId ? 'En el feed' : 'Publicar', variant: 'secondary', attrs: { 'data-kxs': 'publish' } })}
          </div>` : ''}
          <div class="kxs-export-row">${kxButtonHTML({ icon: 'send', label: 'Exportar entrenamiento', variant: 'secondary', attrs: { 'data-kxs': 'export' } })}</div>
          ${kxsMoodCardHTML(s.mood)}
          ${kxsSummaryBodyHTML(s, item.entries, { edit: true })}
          ${history ? '' : '<button type="button" class="kxs-delete-link" data-kxs="delete">Borrar sesión</button>'}`,
        // En el historial, borrar va en el pie a la vista; al acabar una sesión queda como enlace discreto
        foot: history
          ? `<div class="kxs-foot-row">${kxButtonHTML({ icon: 'trash', label: 'Borrar', variant: 'danger', size: 'lg', attrs: { 'data-kxs': 'delete' } })}
              ${kxButtonHTML({ label: 'Cerrar', variant: 'secondary', size: 'lg', attrs: { 'data-kx-close': true } })}</div>`
          : kxButtonHTML({ icon: 'chartBar', label: 'Ver en Actividad', size: 'lg', attrs: { 'data-kxs': 'to-activity' } })
            + kxButtonHTML({ label: 'Cerrar', variant: 'secondary', size: 'lg', attrs: { 'data-kx-close': true } }),
        after(root) {
          const chart = root.querySelector('#kxs-gchart');
          const st = s.stats || kxsStats(item.entries);
          if (chart) kxBindGradeChart(chart, kxGradeStats(st.gradeCounts, { ungraded: st.ungraded }), {});
          const box = root.querySelector('#kxs-routemap');
          if (box) mountRouteMap(box, pts);
          if (s.type === 'gym') hydrateGymThumbs(item);
        }
      };
    }
  };

  // Vistas que salen del resumen de una sesión finalizada (vuelven a él con «Volver»)
  const itemTrack = (item) => item.track || item.session.track || [];
  const withTrack = (item) => ({ ...item.session, track: itemTrack(item) });

  Object.assign(VIEWS, {
    // ctx: { item?, history?, loading, error, text, count }. Con item se puede volver al resumen.
    export({ item, loading, error, text = '', count = 0 }) {
      const back = item ? kxButtonHTML({ label: 'Volver', variant: 'secondary', size: 'lg', attrs: { 'data-kxs': 'to-summary' } })
        : kxButtonHTML({ label: 'Cerrar', variant: 'secondary', size: 'lg', attrs: { 'data-kx-close': true } });
      if (loading) return { title: 'Exportar', body: kxSkeletonHTML('rows'), foot: back };
      if (error) return { title: 'Exportar', body: `<p class="kxs-empty">${kxEsc(error)}</p>`, foot: back };
      return {
        title: 'Exportar',
        meta: kxEsc(item ? 'Esta sesión' : kxsPlural(count, 'sesión', 'sesiones')),
        body: `<p class="kxs-lead">Texto con todo lo registrado, incluidos tus apuntes. Cópialo y pégalo donde quieras analizarlo, o guárdalo como archivo.</p>
          <textarea class="kxs-export-text" readonly rows="12" aria-label="Texto exportado">${kxEsc(text)}</textarea>
          ${item ? `<div class="kxs-export-row">${kxButtonHTML({ label: 'Exportar todas mis sesiones', variant: 'secondary', attrs: { 'data-kxs': 'export-all' } })}</div>` : ''}`,
        foot: back
          + kxButtonHTML({ icon: 'send', label: 'Archivo', variant: 'secondary', size: 'lg', attrs: { 'data-kxs': 'export-file' } })
          + kxButtonHTML({ icon: 'check', label: 'Copiar', size: 'lg', attrs: { 'data-kxs': 'export-copy' } })
      };
    },

    story({ item, transparent = false }) {
      return {
        title: 'Compartir en historias',
        body: `<img class="kxs-story-preview${transparent ? ' is-transparent' : ''}" id="kxs-story-img" alt="Vista previa de la imagen de la sesión">
          ${kxSegmentedHTML({ items: [{ value: 'solid', label: 'Con fondo' }, { value: 'clear', label: 'Transparente' }], value: transparent ? 'clear' : 'solid', label: 'Fondo de la imagen', attrs: { id: 'kxs-story-bg' } })}
          <p class="kxs-note">Pulsa «Compartir» y elige Instagram › Historia. La versión transparente se coloca encima de una foto tuya, como en Strava.</p>`,
        foot: kxButtonHTML({ icon: 'share', label: 'Compartir', size: 'lg', attrs: { 'data-kxs': 'story-share' } })
          + kxButtonHTML({ label: 'Volver', variant: 'secondary', size: 'lg', attrs: { 'data-kxs': 'to-summary' } }),
        after(root) {
          kxBindSegmented(root.querySelector('#kxs-story-bg'), (v) => { ctx.transparent = v === 'clear'; renderStory(); });
          renderStory();
        }
      };
    },

    publish({ item }) {
      const posted = !!item.session.postId;
      const data = window.KruxSessionShare ? KruxSessionShare.postData(item.session, item.entries, itemTrack(item)) : null;
      return {
        title: posted ? 'Ya está en el feed' : 'Publicar en el feed',
        body: `${posted ? '<p class="kxs-note">Esta sesión ya está publicada en tu feed. Si la vuelves a publicar aparecerá dos veces.</p>' : ''}
          <div class="kxs-field">${kxFieldHTML({ id: 'kxs-post-text', label: 'Texto', type: 'textarea', optional: true, placeholder: '¿Qué tal la jornada?', attrs: { maxlength: '2000', rows: '3' } })}</div>
          <h3 class="kxs-label">Así se verá</h3>
          ${data ? KruxSessionShare.feedCardHTML(data) : ''}`,
        foot: kxButtonHTML({ icon: 'send', label: posted ? 'Publicar otra vez' : 'Publicar', size: 'lg', attrs: { 'data-kxs': 'publish-send' } })
          + kxButtonHTML({ label: 'Volver', variant: 'secondary', size: 'lg', attrs: { 'data-kxs': 'to-summary' } })
      };
    },

    delete({ item }) {
      const n = item.entries.length;
      return {
        title: '¿Borrar esta sesión?',
        body: `<p class="kxs-lead">Se borrará la sesión de ${kxEsc(item.session.schoolName || 'escalada')} del ${kxEsc(kxsDate(item.session.startedAt))}: su duración, recorrido y calorías. No se puede deshacer.</p>
          <p class="kxs-note">${n ? `Tus ${kxsPlural(n, 'vía registrada se conserva', 'vías registradas se conservan')} en tu historial de ascensos y en Actividad.` : 'No tenía vías registradas.'}</p>
          ${item.session.postId ? '<label class="kxs-check"><input type="checkbox" id="kxs-del-post" checked> Borrar también la publicación del feed</label>' : ''}`,
        foot: kxButtonHTML({ icon: 'trash', label: 'Borrar sesión', variant: 'danger', size: 'lg', attrs: { 'data-kxs': 'delete-confirm' } })
          + kxButtonHTML({ label: 'Cancelar', variant: 'secondary', size: 'lg', attrs: { 'data-kxs': 'to-summary' } })
      };
    }
  });

  async function renderStory() {
    const img = el && el.querySelector('#kxs-story-img');
    if (!img || !ctx.item) return;
    img.classList.toggle('is-transparent', !!ctx.transparent);
    try {
      const canvas = await KruxSessionShare.storyCanvas(withTrack(ctx.item), ctx.item.entries, { transparent: !!ctx.transparent });
      ctx.canvas = canvas;
      img.src = canvas.toDataURL('image/png');
      sheet.refresh();
    } catch (e) { console.warn('[sesión] imagen:', e); }
  }

  // ---------- Editar un ascenso de la sesión y resumen compartido por un compañero ----------
  const gymGrades = (e) => {
    const list = e.climbType === 'boulder' ? (typeof GYM_BOULDER_GRADES !== 'undefined' ? GYM_BOULDER_GRADES : [])
      : (typeof GYM_VIA_GRADES !== 'undefined' ? GYM_VIA_GRADES : []);
    const out = list.map(g => kxsGrade(typeof g === 'string' ? g : g.value || g.grade || g.label)).filter(Boolean);
    if (e.grade && !out.includes(kxsGrade(e.grade))) out.unshift(kxsGrade(e.grade));
    return out;
  };
  Object.assign(VIEWS, {
    // ctx: { item, entry, back: { view, data } }
    entry({ entry: e }) {
      const gym = !!e.climbType && e.climbType !== 'outdoor';
      const grades = gym ? gymGrades(e) : [];
      return {
        title: 'Editar ascenso',
        meta: kxEsc([e.schoolName, kxsTime(e.at)].filter(Boolean).join(' · ')),
        body: `${gym
            ? `<div class="kxs-field">${kxFieldHTML({ id: 'kxs-e-name', label: 'Nombre', value: e.routeName || '', attrs: { maxlength: '120', autocomplete: 'off' } })}</div>
               ${grades.length ? `<div class="kxs-field">${kxFieldHTML({ id: 'kxs-e-grade', label: 'Grado', type: 'select', value: kxsGrade(e.grade), options: grades.map(g => ({ value: g, label: g })) })}</div>` : ''}`
            : `<div class="kxs-field"><h3 class="kxs-label">Vía</h3><p class="kxs-lead">${kxEsc(e.routeName || 'Vía')}${e.grade ? ` · ${kxEsc(e.grade)}` : ''}</p></div>`}
          <div class="kxs-field"><h3 class="kxs-label">Cómo la hiciste</h3>
            ${kxSegmentedHTML({ items: KXS_STYLES.map(v => ({ value: v, label: KXS_STYLE_LABEL[v] })), value: e.style, label: 'Estilo', attrs: { id: 'kxs-e-style' } })}</div>
          <div class="kxs-field">${kxFieldHTML({ id: 'kxs-e-tries', label: 'Intentos', type: 'number', value: String(e.tries || 1), attrs: { min: '1', max: '999', inputmode: 'numeric' } })}</div>
          <div class="kxs-field">${kxFieldHTML({ id: 'kxs-e-notes', label: 'Notas', type: 'textarea', optional: true, value: e.notes || '', attrs: { maxlength: '1000', rows: '3' } })}</div>
          ${!gym && e.routeId != null ? `<button type="button" class="kxs-delete-link" data-kxs="goto-entry">Ver la vía en el mapa</button>` : ''}`,
        foot: kxButtonHTML({ label: 'Cancelar', variant: 'secondary', size: 'lg', attrs: { 'data-kxs': 'entry-back' } })
          + kxButtonHTML({ icon: 'check', label: 'Guardar', size: 'lg', attrs: { 'data-kxs': 'entry-save' } }),
        after(root) {
          const seg = root.querySelector('#kxs-e-style');
          if (seg) kxBindSegmented(seg, (v) => { ctx.style = v; });
        }
      };
    },

    // Sesión de un compañero en la que apareces: su lista entera y, en cada vía, cómo la hiciste tú
    shared({ loading, error, owner, info, entries = [], mine }) {
      if (loading) return { title: 'Sesión compartida', body: kxSkeletonHTML('rows') };
      if (error) return { title: 'Sesión compartida', body: `<p class="kxs-empty">${kxEsc(error)}</p>`, foot: kxButtonHTML({ label: 'Cerrar', variant: 'secondary', size: 'lg', attrs: { 'data-kx-close': true } }) };
      const done = entries.filter(e => mine.has(e.ascentId)).length;
      return {
        title: `Sesión de ${owner.name}`,
        meta: kxEsc([info.schoolName, info.startedAt ? kxsDate(info.startedAt) : ''].filter(Boolean).join(' · ')),
        body: `<p class="kxs-lead">Toca el estilo de cada vía para marcar cómo la hiciste tú: se guarda en tu registro. «No la hice» la quita.</p>
          ${kxSectionHTML({ title: 'Bloques y vías', meta: `${done}/${entries.length} en tu registro`, id: 'kxs-list',
            body: entries.length ? `<div class="kxs-entries">${entries.map(e => kxsEntryRowHTML(e, { pick: { value: (mine.get(e.ascentId) || {}).style || '' } })).join('')}</div>`
              : '<p class="kxs-empty">Esta sesión no tiene ascensos.</p>' })}`,
        foot: kxButtonHTML({ label: 'Cerrar', variant: 'secondary', size: 'lg', attrs: { 'data-kx-close': true } })
      };
    }
  });

  // Sesión y ascenso que se están editando según la vista
  const itemOfView = () => (view === 'active' ? S().get() : view === 'summary' || view === 'entry' ? ctx.item : null);
  function entryBack() {
    const b = ctx.back || { view: 'active', data: {} };
    if (b.view === 'active' && !S().isActive()) { close(); return; }
    setView(b.view, { ...b.data, keepScroll: true });
  }

  async function openShared({ ownerId, sessionId, ownerName = '' }) {
    if (!signedIn()) { toast('Inicia sesión para ver la sesión', 'info'); return; }
    const owner = { id: ownerId, name: ownerName || 'tu compañero' };
    setView('shared', { loading: true });
    const meUid = firebase.auth().currentUser.uid;
    try {
      const [own, mineSnap, blocks] = await Promise.all([
        db.collection('ascents').where('userId', '==', ownerId).where('sessionId', '==', sessionId).get(),
        db.collection('ascents').where('userId', '==', meUid).where('sourceSessionId', '==', sessionId).get(),
        db.collection('gym_blocks_public').where('userId', '==', ownerId).get().catch(() => null)
      ]);
      const thumbs = new Map();
      if (blocks) blocks.docs.forEach(d => { const b = d.data(); if (b.ascentId) thumbs.set(b.ascentId, b.thumbUrl || b.photoUrl); });
      const ms = v => (v && v.toMillis ? v.toMillis() : null);
      const entries = own.docs.map(d => {
        const a = d.data();
        return {
          ascentId: d.id, routeId: a.routeId, routeName: a.routeName, grade: kxsGrade(a.grade), style: a.style, sector: a.sector || '',
          schoolId: a.schoolId, schoolName: a.schoolName, schoolCity: a.schoolCity || '', climbType: a.climbType || '',
          at: ms(a.loggedAt) || ms(a.date) || 0, date: a.date && a.date.toDate ? a.date.toDate() : null, thumbUrl: thumbs.get(d.id) || ''
        };
      }).sort((x, y) => x.at - y.at);
      if (!owner.name || owner.name === 'tu compañero') { const n = own.docs[0] && own.docs[0].data().userName; if (n) owner.name = n; }
      const mine = new Map(mineSnap.docs.map(d => [d.data().sourceAscentId, { id: d.id, ...d.data() }]));
      const first = entries[0] || {};
      if (view !== 'shared') return;   // se cerró mientras cargaba
      setView('shared', { owner, sessionId, info: { schoolName: first.schoolName || '', startedAt: first.at || 0 }, entries, mine });
    } catch (e) {
      console.warn('[sesión] sesión compartida:', e);
      setView('shared', { error: navigator.onLine === false ? 'Sin conexión: ábrela cuando tengas cobertura.' : 'No se pudo cargar la sesión.' });
    }
  }

  // Compañero: marca cómo hizo una vía de la sesión compartida (crea, cambia o quita su propio ascenso)
  async function pickShared(sel) {
    const e = ctx.entries.find(x => x.ascentId === sel.dataset.a);
    if (!e) return;
    const v = sel.value, mine = ctx.mine.get(e.ascentId);
    sel.disabled = true;
    try {
      if (!v) {
        if (mine && typeof deleteAscent === 'function' && await deleteAscent(mine.id, e.schoolId, e.routeId)) ctx.mine.delete(e.ascentId);
      } else if (mine) {
        await db.collection('ascents').doc(mine.id).update({ style: v, updatedAt: firebase.firestore.FieldValue.serverTimestamp() });
        mine.style = v;
        toast('Estilo actualizado en tu registro', 'success');
      } else if (typeof logAscent === 'function') {
        const id = db.collection('ascents').doc().id;
        const day = e.date ? kxLocalISODate(e.date) : kxLocalISODate(new Date(e.at || Date.now()));
        const ok = await logAscent({
          id, schoolId: e.schoolId, schoolName: e.schoolName, routeId: e.routeId, routeName: e.routeName, grade: e.grade, sector: e.sector,
          style: v, date: day, tries: 1, rating: 0, notes: '', ...(e.climbType ? { climbType: e.climbType } : {}), ...(e.schoolCity ? { schoolCity: e.schoolCity } : {}),
          taggedBy: ctx.owner.id, sourceAscentId: e.ascentId, sourceSessionId: ctx.sessionId
        });
        if (ok) { ctx.mine.set(e.ascentId, { id, style: v }); toast(ok === 'queued' ? 'Guardado en el móvil: se subirá con cobertura' : 'Añadido a tu registro', 'success'); }
      }
    } catch (err) {
      console.error('[sesión] marcar ascenso compartido:', err);
      toast('No se pudo guardar', 'error');
    }
    if (view === 'shared') setView('shared', { ...ctx, keepScroll: true });
    if (typeof loadActivityData === 'function') loadActivityData();
  }

  // Autor: cambia el estilo desde el desplegable de la fila
  async function pickOwn(sel) {
    const item = itemOfView();
    if (!item) return;
    sel.disabled = true;
    try {
      await S().editEntry(item, sel.dataset.a, { style: sel.value });
      toast('Ascenso actualizado', 'success');
    } catch (err) {
      console.error('[sesión] editar estilo:', err);
      toast(navigator.onLine === false ? 'Sin conexión: inténtalo con cobertura' : 'No se pudo guardar', 'error');
    }
    if (view === 'summary') setView('summary', { item: ctx.item, history: ctx.history, keepScroll: true });
    else if (view === 'active' && S().isActive()) setView('active', { keepScroll: true });
  }

  function onChange(e) {
    const sel = e.target.closest('[data-kxs-style]');
    if (!sel) return;
    if (view === 'shared') pickShared(sel); else pickOwn(sel);
  }

  // ---------- Acciones ----------
  const ACTIONS = {
    async 'entry-photo'(btn) {
      const item = itemOfView();
      const entry = item && item.entries.find(x => x.ascentId === btn.dataset.a);
      if (!entry || !window.KruxGymBlocks) return;
      let block = null;
      try {
        const list = await KruxGymBlocksData.list(firebase.auth().currentUser.uid, { gymId: item.session.schoolId || null, limit: 500 });
        block = list.find(b => b.ascentId === entry.ascentId);
      } catch (e) { /* sin conexión */ }
      if (block) KruxGymBlocks.openViewer(block);
      else toast('No se ha podido abrir la foto', 'error');
    },
    'edit-entry'(btn) {
      const item = itemOfView();
      const entry = item && item.entries.find(x => x.ascentId === btn.dataset.a);
      if (!entry) return;
      const back = view === 'active' ? { view: 'active', data: {} } : { view: 'summary', data: { item, history: ctx.history } };
      setView('entry', { item, entry, back, style: entry.style });
    },
    'entry-back'() { entryBack(); },
    async 'entry-save'(btn) {
      if (btn.getAttribute('aria-busy') === 'true') return;
      btn.setAttribute('aria-busy', 'true');
      const val = id => { const f = el.querySelector(id); return f ? f.value : undefined; };
      const patch = { style: ctx.style, tries: val('#kxs-e-tries'), notes: val('#kxs-e-notes') };
      if (val('#kxs-e-name') !== undefined) patch.routeName = val('#kxs-e-name');
      if (val('#kxs-e-grade') !== undefined) patch.grade = val('#kxs-e-grade');
      try {
        await S().editEntry(ctx.item, ctx.entry.ascentId, patch);
        toast('Ascenso actualizado', 'success');
        entryBack();
      } catch (err) {
        console.error('[sesión] editar ascenso:', err);
        btn.removeAttribute('aria-busy');
        toast(navigator.onLine === false ? 'Sin conexión: inténtalo con cobertura' : 'No se pudo guardar', 'error');
      }
    },
    'goto-entry'() {
      const entry = ctx.entry;
      if (!entry) return;
      close();
      const prev = typeof mlCurrentSchool !== 'undefined' ? mlCurrentSchool : null;
      if (prev !== entry.schoolId) toast(`Abre ${entry.schoolName || 'la escuela'} en el mapa para ver la vía`, 'info');
      else if (typeof mlHighlightRouteOnMap === 'function') mlHighlightRouteOnMap(entry.routeId);
    },
    'choose-live'() { startType = 'gym'; setView('start', { companions: startPeers }); },
    'choose-log'() { close(); if (typeof openNewGymAscent === 'function') openNewGymAscent(); },
    type(btn) {
      startType = btn.dataset.type === 'gym' ? 'gym' : 'rock';
      setView('start', { companions: startPeers });
    },
    'pick-gym'() {
      if (typeof kxPickGym !== 'function') return;
      kxPickGym((g) => { startGym = g; if (view === 'start') setView('start', { companions: startPeers }); });
    },
    'add-block'(btn) {
      const item = S().get();
      if (!item || typeof openNewGymAscent !== 'function') return;
      const s = item.session;
      close();
      openNewGymAscent({ gymId: s.schoolId, gymName: s.schoolName, sessionId: s.id, companions: s.companions || [], gtype: s.climb === 'via' ? 'via' : 'boulder', pickPhoto: btn.dataset.photo === '1' });
    },
    gps(btn) {
      gpsToggle = btn.getAttribute('aria-checked') !== 'true';
      btn.setAttribute('aria-checked', String(gpsToggle));
      const note = el.querySelector('#kxs-gps-note');
      if (note) note.hidden = !gpsToggle;
      sheet.refresh();
    },

    async start(btn) {
      if (btn.getAttribute('aria-busy') === 'true') return;
      btn.setAttribute('aria-busy', 'true');
      try {
        const gym = startType === 'gym';
        if (gym && !startGym) { btn.removeAttribute('aria-busy'); toast('Elige el rocódromo en el que estás', 'warning'); return; }
        const session = await S().start(gym
          ? { type: 'gym', schoolId: startGym.id, schoolName: startGym.name, companions: startPeers, climb: startClimb }
          : { gps: gpsToggle });
        gpsToggle = false;
        if (gym) { startPeers = []; setView('active'); toast('Sesión de rocódromo iniciada', 'success'); refreshGymHub(); return; }
        close();
        if (session.gps.enabled && session.gps.status === 'denied') toast('Sin permiso de ubicación: la sesión sigue sin GPS.', 'info');
        else toast('Sesión iniciada', 'success');
      } catch (e) {
        btn.removeAttribute('aria-busy');
        if (e && e.code === 'exists') { setView('active'); return; }
        if (e && e.code === 'remote-active') {
          // Ya hay una sesión en curso en otro dispositivo: se continúa esa en lugar de crear otra
          await S().adopt();
          if (S().isActive()) { setView('active'); toast('Ya tenías una sesión en curso en otro dispositivo: la has retomado aquí.', 'info'); return; }
        }
        toast('Inicia sesión para registrar tus sesiones', 'info');
      }
    },

    toggle() { if (S().isPaused()) S().resume(); else S().pause(); },
    'confirm-finish'() { setView('confirm'); },
    back() { setView('active'); },

    async finish(btn) {
      if (btn.getAttribute('aria-busy') === 'true') return;
      btn.setAttribute('aria-busy', 'true');
      const item = await S().finish();
      if (!item) { close(); return; }
      setView('mood', { item, fresh: true, draft: {} });   // cómo te has sentido (se puede saltar)
    },

    async peers(btn) {
      if (!ctx.companions) ctx.companions = view === 'start' ? startPeers.slice() : isGym() ? [...(S().get().session.companions || [])] : [];
      const box = el.querySelector('#kxs-peers');
      const open = box.hidden;
      box.hidden = !open;
      btn.setAttribute('aria-expanded', String(open));
      if (open && !box.dataset.ready) {
        box.innerHTML = kxSkeletonHTML('rows');
        sheet.refresh();
        const list = await loadFollowed();
        box.dataset.ready = '1';
        box.innerHTML = list.length
          ? list.map(u => `<label class="kxs-peer kxs-peer--card">
              <span class="kxs-peer-av" aria-hidden="true">${u.photo ? `<img src="${kxEsc(u.photo)}" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.remove()">` : ''}${kxEsc(String(u.name).trim().charAt(0).toUpperCase() || 'U')}</span>
              <span class="kxs-peer-txt"><strong>${kxEsc(u.name)}</strong>${u.username ? `<small>@${kxEsc(u.username)}</small>` : ''}</span>
              <input type="checkbox" value="${kxEsc(u.id)}" data-kxs-peer ${ctx.companions.includes(u.id) ? 'checked' : ''}></label>`).join('')
          : '<p class="kxs-empty">Aún no sigues a nadie. Podrás elegir compañeros entre las personas que sigues.</p>';
      }
      sheet.refresh();
    },

    rate(btn) {
      const v = Number(btn.dataset.v);
      ctx.rating = ctx.rating === v ? 0 : v;   // pulsar la misma estrella la quita
      const box = el.querySelector('[data-kxs-rating]');
      if (box) box.innerHTML = kxsStarsHTML(ctx.rating);
    },

    async register(btn) {
      if (btn.getAttribute('aria-busy') === 'true') return;
      btn.setAttribute('aria-busy', 'true');
      const style = ctx.result === 'project' ? 'project' : (ctx.style || 'redpoint');
      const tries = el.querySelector('#kxs-tries') ? el.querySelector('#kxs-tries').value : 1;
      const notes = el.querySelector('#kxs-notes') ? el.querySelector('#kxs-notes').value.trim() : '';
      const entry = await S().addAscent({ ...ctx.info, style, companions: ctx.companions, tries, notes, rating: ctx.rating || 0 });
      close();
      if (!entry) { kxAscentVotes.reset(); toast('La sesión ya no está activa. El ascenso no se ha registrado.', 'error'); return; }
      toast('Ascenso registrado en la sesión', 'success');
      // Los votos se guardan aparte, como en el formulario (sin conexión esperan en la cola); un fallo no anula el ascenso
      if (typeof kxAscentVotes !== 'undefined') { try { await kxAscentVotes.save(); } finally { kxAscentVotes.reset(); } }
    },

    export() { setView('export', { item: ctx.item, history: ctx.history, text: kxsExportText([ctx.item]) }); },
    'export-all'() { openExport({ item: ctx.item, history: ctx.history }); },
    async 'export-copy'() {
      const box = el.querySelector('.kxs-export-text');
      try {
        await navigator.clipboard.writeText(ctx.text);
        toast('Copiado: ya puedes pegarlo', 'success');
      } catch (e) {
        if (box) { box.focus(); box.select(); }
        toast('No se pudo copiar solo: el texto queda seleccionado', 'info');
      }
    },
    async 'export-file'() {
      try {
        const r = await kxsShareText(ctx.text, `roka-entrenamiento-${kxLocalISODate(new Date())}.txt`);
        if (r === 'saved') toast('Archivo descargado', 'success');
      } catch (e) {
        console.warn('[sesión] exportar:', e);
        toast('No se pudo crear el archivo: usa «Copiar»', 'error');
      }
    },

    story() { setView('story', { item: ctx.item, history: ctx.history, transparent: false }); },
    publish() { setView('publish', { item: ctx.item, history: ctx.history }); },
    delete() { setView('delete', { item: ctx.item, history: ctx.history }); },
    'to-summary'() { setView('summary', { item: ctx.item, history: ctx.history }); },

    'mood-edit'() {
      const m = ctx.item.session.mood || {};
      setView('mood', { item: ctx.item, history: ctx.history, draft: { ...m, tags: [...(m.tags || [])] } });
    },
    'mood-pick'(btn) {
      const k = btn.dataset.k, v = Number(btn.dataset.v);
      ctx.draft[k] = ctx.draft[k] === v ? 0 : v;   // pulsar la misma opción la quita
      btn.parentElement.querySelectorAll('[data-kxs="mood-pick"]').forEach(b => b.setAttribute('aria-checked', String(Number(b.dataset.v) === ctx.draft[k])));
    },
    'mood-tag'(btn) {
      const set = new Set(ctx.draft.tags || []);
      const t = btn.dataset.tag;
      if (set.has(t)) set.delete(t); else set.add(t);
      ctx.draft.tags = [...set];
      btn.setAttribute('aria-pressed', String(set.has(t)));
    },
    'mood-save'() {
      const note = el.querySelector('#kxs-mood-note');
      const saved = S().setMood(ctx.item, { ...ctx.draft, note: note ? note.value : '' });
      if (saved) toast('Guardado en tu registro', 'success');
      setView('summary', { item: ctx.item, history: ctx.history });
    },
    'mood-clear'() {
      S().setMood(ctx.item, null);
      toast('Registro borrado', 'success');
      setView('summary', { item: ctx.item, history: ctx.history });
    },
    'mood-tip'(btn) {
      const id = btn.dataset.id;
      close();
      if (window.KruxMentalUI) setTimeout(() => KruxMentalUI.openItem(id), 250);
    },

    async 'story-share'(btn) {
      if (!ctx.canvas || btn.getAttribute('aria-busy') === 'true') return;
      btn.setAttribute('aria-busy', 'true');
      try {
        const name = `roka-sesion-${kxsDate(ctx.item.session.startedAt).replace(/\s+/g, '-')}${ctx.transparent ? '-transparente' : ''}.png`;
        const r = await KruxSessionShare.shareImage(ctx.canvas, { filename: name });
        if (r === 'saved') toast('Imagen guardada. Súbela a tu historia de Instagram desde la galería.', 'success');
      } catch (e) { toast('No se pudo preparar la imagen', 'error'); }
      btn.removeAttribute('aria-busy');
    },

    async 'publish-send'(btn) {
      if (btn.getAttribute('aria-busy') === 'true') return;
      btn.setAttribute('aria-busy', 'true');
      const item = ctx.item;
      try {
        const text = el.querySelector('#kxs-post-text') ? el.querySelector('#kxs-post-text').value : '';
        const postId = await KruxSessionShare.publish(item.session, item.entries, itemTrack(item), text);
        item.session.postId = postId;
        S().setPost(item.session.id, postId).catch(() => {});   // solo para recordarlo: la publicación ya existe
        toast('Sesión publicada en tu feed', 'success');
        if (typeof loadFeed === 'function') setTimeout(() => loadFeed({ silent: true }).catch(() => {}), 600);
        setView('summary', { item, history: ctx.history });
      } catch (e) {
        btn.removeAttribute('aria-busy');
        toast(navigator.onLine === false ? 'Sin conexión: publícala cuando vuelvas a tener cobertura' : 'No se pudo publicar la sesión', 'error');
      }
    },

    async 'delete-confirm'(btn) {
      if (btn.getAttribute('aria-busy') === 'true') return;
      btn.setAttribute('aria-busy', 'true');
      const item = ctx.item;
      const alsoPost = !!(el.querySelector('#kxs-del-post') && el.querySelector('#kxs-del-post').checked && item.session.postId);
      try {
        await S().remove(item.session.id);
        if (alsoPost) {
          try { await db.collection('posts').doc(item.session.postId).delete(); } catch (e) { toast('La sesión se ha borrado, pero no la publicación del feed. Bórrala desde el feed.', 'info'); }
        }
        close();
        toast('Sesión borrada', 'success');
      } catch (e) {
        btn.removeAttribute('aria-busy');
        toast(e && e.code === 'offline' ? 'Sin conexión: bórrala cuando vuelvas a tener cobertura' : 'No se pudo borrar la sesión', 'error');
      }
    },

    'to-list'() {
      const list = el.querySelector('#kxs-list');
      if (list) list.scrollIntoView({ behavior: 'smooth', block: 'start' });
    },
    'to-activity'() {
      close();
      const nav = document.getElementById('nav-activity-btn');
      if (nav) nav.click();
      if (ctx.item && ctx.item.session.type === 'gym') document.getElementById('btn-rocodromo')?.click();
      const id = ctx.item && ctx.item.session.id;
      if (id && window.KruxActivity && KruxActivity.openClimbSession) setTimeout(() => KruxActivity.openClimbSession(id), 350);
    }
  };

  function onClick(e) {
    const peer = e.target.closest('[data-kxs-peer]');
    if (peer) {
      const set = new Set(ctx.companions);
      if (peer.checked) { if (set.size >= 10) { peer.checked = false; toast('Máximo 10 compañeros', 'info'); return; } set.add(peer.value); } else set.delete(peer.value);
      ctx.companions = [...set];
      const n = ctx.companions.length;
      let text = n ? kxsPlural(n, 'compañero', 'compañeros') : 'Añadir compañeros';
      if (view === 'start') { startPeers = ctx.companions; if (!n) text = 'Añadir compañeros (opcional)'; }
      if (view === 'active' && isGym()) { quiet = true; try { S().setCompanions(ctx.companions); } finally { quiet = false; } if (n) text = `Con ${text}`; }
      const row = el.querySelector('[data-kxs="peers"] .kx-irow-label');
      if (row) row.textContent = text;
      if (view === 'active') activeSig = viewSig(VIEWS.active());   // la hoja ya muestra el cambio
      return;
    }
    const a = e.target.closest('[data-kxs]');
    if (a && ACTIONS[a.dataset.kxs]) { e.preventDefault(); ACTIONS[a.dataset.kxs](a); }
  }

  async function loadFollowed() {
    if (window.KruxPartners) return KruxPartners.loadFollowed();   // misma lista (con foto y @usuario) que el formulario
    if (followed) return followed;
    try {
      const uid = firebase.auth().currentUser.uid;
      const snap = await db.collection('users').doc(uid).collection('following').get();
      const docs = await Promise.all(snap.docs.slice(0, 60).map(d => db.collection('users').doc(d.id).get()));
      followed = docs.filter(d => d.exists).map(d => {
        const u = d.data();
        return { id: d.id, name: u.displayName || u.username || u.name || 'Usuario' };
      }).sort((a, b) => a.name.localeCompare(b.name, 'es'));
    } catch (e) { return []; }
    return followed;
  }

  // ---------- Entradas públicas ----------
  // type: 'gym' desde Actividad › Rocódromo (preselecciona el tipo); sin él se mantiene el último elegido
  function openStart({ type } = {}) {
    if (!signedIn()) { toast('Inicia sesión para registrar tus sesiones', 'info'); return; }
    if (S().isActive()) { setView('active'); return; }
    if (type) startType = type === 'gym' ? 'gym' : 'rock';
    setView('start', { companions: startPeers });
  }
  function openActive() { if (S().isActive()) setView('active'); }
  function openGymChoice() {
    if (!signedIn()) { toast('Inicia sesión para registrar tus ascensiones', 'info'); return; }
    setView('gymChoice');
  }

  // Miniaturas de los bloques con foto en el resumen (los ascensos no guardan la foto: se buscan en «Mis bloques»)
  async function hydrateGymThumbs(item) {
    if (typeof KruxGymBlocksData === 'undefined' || !item.entries.some(e => !e.thumbUrl)) return;
    try {
      const uid = firebase.auth().currentUser.uid;
      const blocks = await KruxGymBlocksData.list(uid, { gymId: item.session.schoolId || null, limit: 500 });
      const byAscent = new Map(blocks.filter(b => b.ascentId && b.thumbUrl).map(b => [b.ascentId, b]));
      let hit = false;
      item.entries.forEach(e => { const b = byAscent.get(e.ascentId); if (b && !e.thumbUrl) { e.thumbUrl = b.thumbUrl; hit = true; } });
      if (hit && view === 'summary' && ctx.item === item) setView('summary', { item, history: ctx.history, keepScroll: true });
    } catch (e) { /* sin miniaturas: la lista se ve igual */ }
  }

  // Actividad › Rocódromo: tarjeta para empezar una sesión en tiempo real o volver a la que está en curso
  function gymHubHTML() {
    const item = S() && S().get();
    if (item && item.session.type === 'gym') {
      const paused = item.session.status === 'paused';
      const n = item.entries.length;
      return `<button type="button" class="kxs-hub is-live${paused ? ' is-paused' : ''}" data-kxs-hub="open">
        <span class="kxs-hub-ic">${kxIcon('timer', { size: 24 })}</span>
        <span class="kxs-hub-text"><strong><span class="kxs-live${paused ? ' is-paused' : ''}"></span>${paused ? 'Sesión en pausa' : 'Sesión en curso'}</strong>
          <small>${kxEsc([item.session.schoolName, kxsPlural(n, 'registro', 'registros')].filter(Boolean).join(' · '))}</small></span>
        <span class="kxs-hub-clock" data-kxs-clock>${kxsFormatClock(S().elapsedMs())}</span></button>`;
    }
    if (item) {
      return `<button type="button" class="kxs-hub" data-kxs-hub="open">
        <span class="kxs-hub-ic">${kxIcon('timer', { size: 24 })}</span>
        <span class="kxs-hub-text"><strong>Tienes una sesión de roca en curso</strong><small>Finalízala para empezar una de rocódromo.</small></span>
        ${kxIcon('chevronRight', { size: 20 })}</button>`;
    }
    return `<button type="button" class="kxs-hub" data-kxs-hub="start">
      <span class="kxs-hub-ic">${kxIcon('play', { size: 22 })}</span>
      <span class="kxs-hub-text"><strong>Empezar sesión en tiempo real</strong><small>Cronómetro y bloques con foto según los vas haciendo.</small></span>
      ${kxIcon('chevronRight', { size: 20 })}</button>`;
  }
  function refreshGymHub() {
    const box = document.getElementById('ax-gym-live');
    if (!box) return;
    if (!signedIn()) { box.innerHTML = ''; box.dataset.sig = ''; return; }
    const html = gymHubHTML(), sig = viewSig({ body: html });
    if (box.dataset.sig !== sig || !box.firstElementChild) { box.innerHTML = html; box.dataset.sig = sig; }   // sin cambios no se sustituye el botón que se toca
    if (!box.dataset.bound) {
      box.dataset.bound = '1';
      box.addEventListener('click', (e) => {
        const b = e.target.closest('[data-kxs-hub]');
        if (!b) return;
        if (b.dataset.kxsHub === 'start') openStart({ type: 'gym' }); else setView('active');
      });
    }
    tick();
  }

  // Desde las fichas de vía: con sesión activa, «Registrar ascenso» abre esta hoja en lugar del formulario
  function openRegister(info) {
    setView('register', { info, result: 'send', style: 'redpoint', companions: [], rating: 0 });
  }

  // Todas las sesiones finalizadas. from: resumen desde el que se abre (para poder volver a él)
  async function openExport(from = {}) {
    const back = { history: from.history };   // sin item: el texto es de todas, «Volver» no aplica
    setView('export', { ...back, loading: true });
    try {
      const sessions = await S().list(50);
      const items = await Promise.all(sessions.map(async session => {
        let entries = [];
        try { entries = await S().ascentsOf(session.id); } catch (e) { /* el texto avisa de lo que falta */ }
        return { session, entries };
      }));
      if (view !== 'export') return;   // se cerró mientras cargaba
      if (!items.length) { setView('export', { ...back, error: navigator.onLine === false ? 'Sin conexión: inténtalo con cobertura.' : 'Todavía no hay sesiones terminadas que exportar.' }); return; }
      setView('export', { ...back, text: kxsExportText(items), count: items.length });
    } catch (e) {
      console.warn('[sesión] exportar todo:', e);
      if (view === 'export') setView('export', { ...back, error: 'No se pudieron leer tus sesiones.' });
    }
  }

  function openSummary(item, { history = false } = {}) {
    setView('summary', { item, history });
  }

  // ---------- Reloj, tarjeta y botón ----------
  function tick() {
    if (!S()) return;
    const active = S().isActive();
    if (!active) { clearInterval(tickTimer); tickTimer = 0; return; }
    if (!tickTimer) tickTimer = setInterval(tick, 1000);
    if (document.visibilityState === 'hidden') return;
    const txt = kxsFormatClock(S().elapsedMs());
    document.querySelectorAll('[data-kxs-clock]').forEach(n => { if (n.textContent !== txt) n.textContent = txt; });
  }

  function updateCard() {
    if (!card) return;
    const item = S().get();
    card.hidden = !item;
    if (fab) fab.classList.toggle('is-live', !!item);
    if (fab) fab.setAttribute('aria-label', item ? 'Abrir sesión en curso' : 'Iniciar una sesión de escalada');
    if (!item) return;
    const paused = item.session.status === 'paused';
    const st = S().stats();
    card.classList.toggle('is-paused', paused);
    card.querySelector('[data-kxs-title]').textContent = paused ? 'Sesión en pausa' : 'Sesión en curso';
    card.querySelector('[data-kxs-sub]').textContent = item.session.type === 'gym'
      ? [item.session.schoolName, kxsPlural(st.routes, 'registro', 'registros')].filter(Boolean).join(' · ')
      : [kxsPlural(st.routes, 'vía', 'vías'), st.meters > 0 ? `${st.meters} m` : ''].filter(Boolean).join(' · ');
    tick();
  }

  function mountMap(map) {
    const root = document.getElementById('map-view');
    if (!root || fab) return;
    // Botón flotante: al final de la columna inferior derecha, distinto de los controles cartográficos
    fab = document.createElement('button');
    fab.type = 'button';
    fab.id = 'btn-session';
    fab.className = 'kx-sess-fab maplibregl-ctrl';
    fab.setAttribute('aria-label', 'Iniciar una sesión de escalada');
    fab.title = 'Sesión de escalada';
    fab.innerHTML = kxIcon('timer', { size: 24, stroke: 1.75 }) + '<span class="kx-sess-fab-dot" aria-hidden="true"></span>';
    fab.addEventListener('click', (e) => { e.stopPropagation(); openStart(); });
    const stack = map.getContainer().querySelector('.maplibregl-ctrl-bottom-right');
    const geo = stack && stack.querySelector('.maplibregl-ctrl-geolocate');
    if (geo && geo.parentElement.parentElement === stack) stack.insertBefore(fab, geo.parentElement.nextSibling);   // justo bajo «Mi ubicación», encima de la atribución
    else (stack || root).appendChild(fab);

    // Tarjeta de sesión activa, bajo el buscador
    card = document.createElement('button');
    card.type = 'button';
    card.id = 'kx-sess-card';
    card.className = 'kx-sess-card';
    card.hidden = true;
    card.setAttribute('aria-label', 'Abrir el panel de la sesión en curso');
    card.innerHTML = `<span class="kx-sess-card-main"><span class="kx-sess-card-title"><span class="kxs-live"></span><span data-kxs-title>Sesión en curso</span></span><span class="kx-sess-card-sub" data-kxs-sub></span></span>
      <span class="kx-sess-card-clock" data-kxs-clock>00:00:00</span>${kxIcon('chevronDown', { size: 18, cls: 'kx-sess-card-chev' })}`;
    card.addEventListener('click', () => setView('active'));
    root.appendChild(card);
    updateCard();
    drawTrack(true);
  }

  // Línea del recorrido sobre el mapa (solo con GPS activo)
  function drawTrack(force) {
    if (typeof kxSessionDrawTrack !== 'function') return;
    const now = Date.now();
    if (!force && now - trackDrawn < 2000) return;
    trackDrawn = now;
    const item = S().get();
    const pts = item && item.session.gps.enabled && item.track.length > 1 ? item.track : [];
    kxSessionDrawTrack(pts);
  }

  // Actividad (estadísticas, pirámide, últimas sesiones) se recalcula cuando los ascensos de la sesión llegan a Firestore
  let activityT = 0;
  function refreshActivity() {
    clearTimeout(activityT);
    activityT = setTimeout(() => { if (typeof loadActivityData === 'function') loadActivityData(); }, 800);
  }

  function init() {
    if (!window.KruxSession) return;
    S().on((type) => {
      if (type === 'track') {
        drawTrack(false);
        const g = document.querySelector('[data-kxs-gps]');
        const item = S().get();
        if (g && item) g.textContent = `GPS activo${item.session.gps.distanceM > 0 ? ' · ' + kxsFormatDistance(item.session.gps.distanceM) : ''}`;
        return;
      }
      if (type === 'conflict') {
        toast('Tienes otra sesión de escalada en curso en otro dispositivo. Finaliza una de las dos para no duplicar tu actividad.', 'error');
        return;
      }
      if (type === 'synced') { refreshActivity(); return; }
      if (type === 'gps-error') { toast(S().gpsError() || 'No se pudo obtener la ubicación', 'info'); }
      updateCard();
      drawTrack(true);
      refreshGymHub();
      if (quiet) return;
      if (view === 'active' && isOpen()) {
        // Solo se repinta si cambia lo que se ve: al volver a la app llegan avisos sin cambios y repintar
        // sustituía el botón que se estaba tocando (el toque se perdía) y cerraba la lista de compañeros
        if (!S().isActive()) close();   // otro dispositivo la finalizó
        else if (viewSig(VIEWS.active()) !== activeSig) setView('active', { keepScroll: true });
      }
    });
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') tick(); });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();

  return { mountMap, openStart, openActive, openGymChoice, openRegister, openSummary, openExport, openShared, refreshGymHub, close, isOpen, _views: () => VIEWS };
})();

window.KruxSessionUI = KruxSessionUI;
