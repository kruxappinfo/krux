// ================== KRUX — ESTADÍSTICAS DE ACTIVIDAD ==================
// Cálculos de Actividad (Global, Roca y Rocódromo): sesiones, días, metros, flash rate, rango de comodidad y pirámides.
// Lógica pura: no toca el DOM, no lee Firebase y no modifica los registros que recibe.
//
// Lo que vive en otros archivos se recibe como parámetro, no se da por supuesto:
//   isGym(ascenso)     → isGymAscent (módulo principal de la app; sin revisar)
//   gradeRank(grado)   → kxGradeRank de map-ui.js (posición entera = grado exacto; con decimales = dudoso, «7?»)
//   metersOf(registro) → longitud verificada en el mapa (kxsPickMeters de climb-session.js) o null
//
// PENDIENTE (depende del módulo principal, sin revisar): grado medio; no se calcula aquí.
// Boulder tiene su propia escala (boulderRank), con el orden de su notación y sin equivalencia con los grados de vía.
const KruxActivityStats = (() => {
  'use strict';

  const DAY_MS = 86400000;
  const MIN_FOR_RANGE = 4;   // vías distintas necesarias para dar cuartiles
  const FIRST_TRY = ['flash', 'onsight'];

  const pad = n => String(n).padStart(2, '0');
  const text = v => String(v == null ? '' : v).trim();
  const norm = v => text(v).toLowerCase();

  // ============================================
  // FECHAS: todo se compara por día 'AAAA-MM-DD'
  // ============================================
  function toMs(v) {
    if (v == null || v === '') return null;
    if (typeof v.toMillis === 'function') return v.toMillis();
    if (typeof v.toDate === 'function') return v.toDate().getTime();
    const ms = v instanceof Date ? v.getTime() : typeof v === 'number' ? v : new Date(v).getTime();
    return Number.isFinite(ms) ? ms : null;
  }
  const localDay = ms => { const d = new Date(ms); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
  const utcDay = ms => new Date(ms).toISOString().slice(0, 10);

  // Día del ascenso. El formulario guarda solo el día, como medianoche UTC: se lee en UTC para que no cambie con la zona.
  // Los de sesión guardan ese día calculado en UTC, y de madrugada sale el anterior: si loggedAt explica la fecha, manda la
  // hora real. Si no coincide es que la persona cambió la fecha a mano, y se respeta.
  function dayOf(a) {
    const date = toMs(a.date), logged = toMs(a.loggedAt);
    if (date == null) return logged == null ? null : localDay(logged);
    if (date % DAY_MS !== 0) return localDay(date);
    if (logged != null && utcDay(logged) === utcDay(date)) return localDay(logged);
    return utcDay(date);
  }

  // from / to: 'AAAA-MM-DD' incluidos, o null sin límite. Lo que no tiene fecha solo entra si no hay límites.
  function inPeriod(x, from, to) {
    if (!from && !to) return true;
    return !!x.day && (!from || x.day >= from) && (!to || x.day <= to);
  }

  // ============================================
  // REGISTROS
  // ============================================
  // Posición de un grado de vía. Entera = exacto. Con decimales es una familia sin letra («5») o un dudoso («7?»): el dudoso
  // nunca cuenta; el número solo, únicamente en rocódromo (plain), donde es un grado que se elige tal cual. Va antes de «5a».
  const exactRank = (gradeRank, grade, plain = false) => {
    const r = gradeRank ? gradeRank(grade) : null;
    if (typeof r !== 'number' || r < 0) return null;
    return Number.isInteger(r) || (plain && /^\d$/.test(grade)) ? r : null;
  };

  // Escala propia de Boulder: { scale, rank } o null. Solo ordena grados de la misma notación:
  //   'font' → 4 · 5 · 5A · 5A+ … 5+ · 6A · 6A+ …   (da igual mayúscula o minúscula; el número solo abre su familia)
  //   'v'    → VB · V0 · V1 …
  function boulderRank(grade) {
    const g = norm(grade);
    const f = g.match(/^([1-9])([abc]?)(\+?)$/);
    if (f) {
      const letter = f[2] ? 'abc'.indexOf(f[2]) * 2 + 1 : f[3] ? 7 : 0;   // «5+» cierra la familia, como en la escala de vías
      return { scale: 'font', rank: Number(f[1]) * 10 + letter + (f[2] && f[3] ? 1 : 0) };
    }
    const v = g.match(/^v(b|\d{1,2})([+-]?)$/);
    if (v) return { scale: 'v', rank: (v[1] === 'b' ? -1 : Number(v[1])) * 3 + (v[2] === '+' ? 1 : v[2] === '-' ? -1 : 0) };
    return null;
  }

  // kind: 'rock' | 'gym' | 'unknown' · type: 'route' | 'boulder' | 'unknown' (rocódromo antiguo sin climbType)
  function normalize(ascents, { isGym, gradeRank } = {}) {
    const seen = new Set();
    const out = [];
    (ascents || []).forEach((a, i) => {
      if (!a || (a.id && seen.has(a.id))) return;
      if (a.id) seen.add(a.id);
      const ct = norm(a.climbType);
      let kind;
      if (ct === 'indoor' || ct === 'boulder') kind = 'gym';
      else if (isGym) kind = isGym(a) ? 'gym' : 'rock';
      else kind = ct === 'outdoor' ? 'rock' : 'unknown';
      const type = ct === 'boulder' ? 'boulder' : ct === 'indoor' || kind === 'rock' ? 'route' : 'unknown';
      const style = norm(a.style);
      const grade = norm(a.grade);
      const b = type === 'boulder' ? boulderRank(grade) : null;
      out.push({
        a, id: a.id || `sin-id-${i}`, kind, type, style, grade,
        rank: type === 'route' ? exactRank(gradeRank, grade, kind === 'gym') : b ? b.rank : null,
        scale: type === 'route' ? 'route' : b ? b.scale : null,
        send: style !== 'project',   // misma regla que el resto de la app
        day: dayOf(a), at: toMs(a.loggedAt) ?? toMs(a.date),
        sessionId: a.sessionId || null,
        schoolId: text(a.schoolId), school: text(a.schoolName || a.school), sector: text(a.sectorName || a.sector)
      });
    });
    return out;
  }

  // Identidad de la vía. Solo es fiable en roca, con escuela e id del mapa. NUNCA se deduce por nombre y grado: sin id fiable
  // cada registro se conserva por separado. Pasa en todo el rocódromo (el id es el nombre que escribió la persona, o uno
  // nuevo por registro) y en los registros de roca antiguos sin id, o con el nombre guardado como id.
  // LIMITACIÓN: en esos casos repetir una vía cuenta más de una vez, y un intento no se da por resuelto al encadenarla.
  function hasReliableId(it) {
    const id = norm(it.a.routeId);
    return it.kind === 'rock' && !!it.schoolId && id !== '' && id !== norm(it.a.routeName);
  }
  const routeKey = it => (hasReliableId(it) ? `rock|${it.schoolId}|${norm(it.a.routeId)}` : `registro|${it.id}`);

  // ============================================
  // SESIONES
  // ============================================
  // clock: sesiones cronometradas (KruxSession.list). Se unen por sessionId; si el registro no lo trae, por ascentIds.
  // clockComplete: true solo si clock contiene TODAS las sesiones: entonces un sessionId desconocido es una sesión borrada y
  // sus ascensos se agrupan por día y lugar. Si no, siguen juntos por sessionId (puede faltar por cargar).
  function groupSessions(items, clock = [], { clockComplete = false } = {}) {
    const groups = new Map(), byAscent = new Map();
    clock.forEach(c => {
      if (!c || !c.id || (c.status && c.status !== 'finished') || groups.has(`s|${c.id}`)) return;
      const at = toMs(c.startedAt);
      groups.set(`s|${c.id}`, {
        key: `s|${c.id}`, sessionId: c.id, clock: c, kind: c.type === 'gym' ? 'gym' : 'rock',
        at, day: at == null ? null : localDay(at), schoolId: text(c.schoolId), school: text(c.schoolName), sector: '', items: []
      });
      (c.ascentIds || []).forEach(id => { if (!byAscent.has(id)) byAscent.set(id, `s|${c.id}`); });
    });
    (items || []).forEach(it => {
      let key = it.sessionId ? `s|${it.sessionId}` : byAscent.get(it.id);
      if (key && !groups.has(key) && clockComplete) key = null;
      if (!key) key = `d|${it.day || 'sin-fecha'}|${it.kind}|${it.schoolId || norm(it.school)}|${norm(it.sector)}`;
      if (!groups.has(key)) {
        groups.set(key, {
          key, sessionId: key.startsWith('s|') ? it.sessionId : null, clock: null, kind: it.kind,
          at: it.at, day: it.day, schoolId: it.schoolId, school: it.school, sector: it.sector, items: []
        });
      }
      groups.get(key).items.push(it);
    });
    const out = [...groups.values()];
    out.forEach(g => {
      g.items.sort((x, y) => (x.at || 0) - (y.at || 0));
      const first = g.items[0];
      // Lugar: el de la sesión cronometrada y, si falta, el de sus ascensos
      if (g.clock && !g.school && !g.schoolId && first) { g.school = first.school; g.schoolId = first.schoolId; }
      // La sesión pertenece al día en que empezó
      if (!g.day) {
        const dated = g.items.find(x => x.day);
        if (dated) { g.day = dated.day; g.at = dated.at; }
      } else if (!g.clock && first && first.day) { g.day = first.day; g.at = first.at; }
      // Sector solo si todos los ascensos comparten el mismo
      const sectors = new Set(g.items.map(x => x.sector));
      g.sector = sectors.size === 1 ? [...sectors][0] : '';
    });
    // De la más reciente a la más antigua; sin fecha, al final
    return out.sort((x, y) => (y.day || '').localeCompare(x.day || '') || (y.at || 0) - (x.at || 0));
  }

  // Días con actividad, sin repetir. → Map 'AAAA-MM-DD' → { sessions, ascents }
  function activeDays(sessions, { kind = null, from = null, to = null } = {}) {
    const days = new Map();
    (sessions || []).forEach(g => {
      if (!g.day || (kind && g.kind !== kind) || !inPeriod(g, from, to)) return;
      const d = days.get(g.day) || { sessions: 0, ascents: 0 };
      d.sessions++; d.ascents += g.items.length;
      days.set(g.day, d);
    });
    return days;
  }

  // ============================================
  // METROS
  // ============================================
  // Solo encadenadas (en cualquier estilo) con longitud verificada; las demás se cuentan en unknown, nunca se estiman.
  function meters(items, metersOf) {
    const out = { total: 0, known: 0, unknown: 0 };
    (items || []).forEach(it => {
      if (!it.send || it.type === 'boulder') return;
      const m = metersOf ? metersOf(it) : null;
      if (typeof m === 'number' && Number.isFinite(m) && m > 0) { out.total += m; out.known++; } else out.unknown++;
    });
    return out;
  }

  // ============================================
  // FLASH RATE
  // ============================================
  // (flash + a vista) / ascensos encadenados sin top rope. Sin estilo guardado no se puede saber: queda fuera (noStyle).
  // doubtful: flash o a vista con más de un intento anotado; cuentan, pero se informa.
  function flashRate(items) {
    let first = 0, sends = 0, noStyle = 0, doubtful = 0;
    (items || []).forEach(it => {
      if (!it.send || it.style === 'toprope') return;
      if (!it.style) { noStyle++; return; }
      sends++;
      if (!FIRST_TRY.includes(it.style)) return;
      first++;
      if (parseInt(it.a.tries, 10) > 1) doubtful++;
    });
    return { first, sends, noStyle, doubtful, pct: sends ? Math.round((first / sends) * 100) : null };
  }

  // ============================================
  // VÍAS ÚNICAS, PIRÁMIDE Y RANGO DE COMODIDAD
  // ============================================
  // Una entrada por vía, con el último grado válido que anotó la persona
  function uniqueRoutes(items) {
    const map = new Map();
    (items || []).forEach(it => {
      const key = routeKey(it);
      const r = map.get(key) || { key, identified: hasReliableId(it), items: [], sent: false, styles: new Set() };
      r.items.push(it);
      if (it.send) { r.sent = true; r.styles.add(it.style); }
      map.set(key, r);
    });
    map.forEach(r => {
      r.items.sort((x, y) => (y.at || 0) - (x.at || 0));
      const g = r.items.find(x => x.rank != null) || r.items.find(x => x.grade) || r.items[0];
      r.grade = g.grade; r.rank = g.rank; r.scale = g.scale;
      r.label = g.type === 'boulder' ? text(g.a.grade) : g.grade;   // Boulder se muestra como lo escribió la persona
      r.name = text(r.items[0].a.routeName);
    });
    return [...map.values()];
  }

  const onlyType = (items, type) => {
    if (type !== 'route' && type !== 'boulder') throw new Error('type debe ser route o boulder: no se mezclan escalas');
    return (items || []).filter(it => it.type === type);
  };

  // ¿Este proyecto guardado es esta vía? Los proyectos no guardan escuela, así que el id no basta: pide también el nombre.
  const isProjectOf = (p, r) => r.items.some(it => it.kind === 'rock' && norm(it.a.routeId) !== ''
    && norm(it.a.routeId) === norm(p.id) && norm(p.name) !== '' && norm(it.a.routeName) === norm(p.name));

  // items: registros del periodo · opciones:
  //   type 'route' | 'boulder' (obligatorio) · state 'sent' | 'tried' | 'project' · style: solo con 'sent'
  //   history: todos los registros, para saber si una vía se encadenó en otra fecha
  //   projects: getProjects() · gradeRank: para los proyectos sin ascensos
  // 'tried' = intentada y nunca encadenada; 'project' = guardada como proyecto y nunca encadenada (con o sin intentos).
  // Una vía puede estar en las dos. unidentified: registros sin id fiable, contados uno a uno.
  // → { rows: [{ grade, rank, count, routes }], total, ungraded, unidentified, ordered }
  function pyramid(items, { type, state = 'sent', style = null, history = null, projects = [], gradeRank = null } = {}) {
    const inScope = uniqueRoutes(onlyType(items, type));
    let routes;
    if (state === 'sent') {
      routes = inScope.filter(r => r.sent && (!style || r.styles.has(style)));
    } else if (state === 'tried' || state === 'project') {
      const all = uniqueRoutes(onlyType(history || items, type));
      const sentEver = new Set(all.filter(r => r.sent).map(r => r.key));
      if (state === 'tried') routes = inScope.filter(r => !sentEver.has(r.key));
      else if (type === 'boulder') routes = [];   // solo se guardan proyectos de vías del mapa
      else {
        routes = projects.map(p => ({ p, match: all.find(r => isProjectOf(p, r)) }))
          .filter(({ match }) => !match || !sentEver.has(match.key))
          .map(({ p, match }) => {
            if (match && match.rank != null) return match;
            const grade = norm(p.grade);
            return { key: `proyecto|${p.id}|${norm(p.name)}`, name: text(p.name), grade, rank: exactRank(gradeRank, grade), identified: false, items: match ? match.items : [], sent: false, styles: new Set() };
          });
      }
    } else throw new Error(`estado desconocido: ${state}`);

    const by = new Map();
    let ungraded = 0;
    routes.forEach(r => {
      if (type === 'route' ? r.rank == null : !r.grade || r.grade === '?') { ungraded++; return; }
      const row = by.get(r.grade) || { grade: r.grade, label: r.label || r.grade, rank: r.rank, scale: r.scale || null, count: 0, routes: [] };
      row.count++; row.routes.push(r);
      by.set(r.grade, row);
    });
    const rows = [...by.values()];
    // Del más difícil al más fácil. En Boulder, cada notación por separado y lo que no se reconoce al final.
    const block = r => (r.rank == null ? 2 : r.scale === 'v' ? 1 : 0);
    rows.sort((x, y) => block(x) - block(y) || (y.rank || 0) - (x.rank || 0));
    const ordered = rows.every(r => r.rank != null) && new Set(rows.map(r => r.scale)).size <= 1;
    return { type, state, rows, total: routes.length, ungraded, unidentified: routes.filter(r => !r.identified).length, ordered };
  }

  // Grado máximo encadenado en vías. Boulder no entra: otra escala.
  function maxGrade(items) {
    let best = null;
    (items || []).forEach(it => { if (it.send && it.type === 'route' && it.rank != null && (!best || it.rank > best.rank)) best = it; });
    return best ? best.grade : null;
  }

  // Intentos anotados: la suma del campo de cada registro (también los no encadenados). Sin dato, cuenta como uno.
  function attempts(items) {
    return (items || []).reduce((sum, it) => { const n = parseInt(it.a.tries, 10); return sum + (n > 0 ? n : 1); }, 0);
  }

  // Sesiones por semana entre dos días incluidos (mínimo, una semana)
  function perWeek(count, from, to) {
    const days = Math.round((Date.parse(to) - Date.parse(from)) / DAY_MS) + 1;
    return Number.isFinite(days) ? count / Math.max(1, days / 7) : null;
  }

  // Q1, mediana y Q3 de lo encadenado (vías distintas, o bloques registrados). Siempre un grado que la persona ha escalado
  // (rango más cercano), no una media. Vías y Boulder nunca se mezclan; si en Boulder hay dos notaciones, se usa la que tiene
  // más bloques y las demás se cuentan en other.
  function comfortRange(items, { type } = {}) {
    let s = uniqueRoutes(onlyType(items, type).filter(it => it.send)).filter(r => r.rank != null);
    let other = 0;
    if (type === 'boulder') {
      const by = k => s.filter(r => r.scale === k);
      const main = by('v').length > by('font').length ? by('v') : by('font');
      other = s.length - main.length; s = main;
    }
    s.sort((x, y) => x.rank - y.rank);
    const n = s.length;
    const base = { n, min: n ? s[0].label : null, max: n ? s[n - 1].label : null, ...(other ? { other } : {}) };
    if (n < MIN_FOR_RANGE) return { ...base, enough: false, reason: 'pocas-vias' };
    const q = p => s[Math.ceil(n * p) - 1].label;
    return { ...base, enough: true, q1: q(0.25), q2: q(0.5), q3: q(0.75) };
  }

  return { MIN_FOR_RANGE, dayOf, inPeriod, normalize, boulderRank, routeKey, groupSessions, activeDays, meters, flashRate, maxGrade, attempts, perWeek, uniqueRoutes, pyramid, comfortRange };
})();

if (typeof window !== 'undefined') window.KruxActivityStats = KruxActivityStats;
if (typeof module !== 'undefined' && module.exports) module.exports = KruxActivityStats;
