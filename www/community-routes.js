// ================== VÍAS PENDIENTES DE LA COMUNIDAD ==================
// Las vías que propone un spotter se ven en el mapa como «pendientes» y quien ha estado allí dice si están o no.
// Aquí solo se vota: el recuento y la decisión los hace el servidor (functions-push/community.js).

const KXC_SOURCE = 'kx-community-pending';
const KXC_LAYER = 'kx-community-pending-layer';
const KXC_THRESHOLD = 3;   // igual que en el servidor; solo para el texto

let _kxcSchool = null;      // escuela cuyas vías están cargadas
let _kxcRoutes = new Map(); // docId -> datos
let _kxcUnwatch = null;

// ============================================
// MAPA
// ============================================

function kxcFeatures() {
  return {
    type: 'FeatureCollection',
    features: [..._kxcRoutes].filter(([, r]) => Array.isArray(r.coordinates) && r.coordinates.length >= 2).map(([docId, r]) => ({
      type: 'Feature',
      properties: { docId },
      geometry: { type: 'Point', coordinates: [Number(r.coordinates[0]), Number(r.coordinates[1])] }
    }))
  };
}

/** Pinta la capa (también tras cambiar el estilo del mapa, que se lleva las capas añadidas) */
function kxcDraw() {
  const source = mlMap.getSource(KXC_SOURCE);
  if (source) { source.setData(kxcFeatures()); return; }
  if (!_kxcRoutes.size) return;
  const vias = mlMap.getLayer('vias-layer');
  mlMap.addSource(KXC_SOURCE, { type: 'geojson', data: kxcFeatures() });
  mlMap.addLayer({
    id: KXC_LAYER,
    type: 'circle',
    source: KXC_SOURCE,
    ...(vias && vias.minzoom ? { minzoom: vias.minzoom } : {}),
    // Hueca y con el borde de color: se distingue de una vía confirmada, que va rellena
    paint: {
      'circle-radius': 8,
      'circle-color': '#F7F6F0',
      'circle-opacity': 0.85,
      'circle-stroke-color': '#FF8D67',
      'circle-stroke-width': 3
    }
  });
}

/** Carga las pendientes de la escuela abierta. Las reglas solo las enseñan con sesión iniciada. */
async function kxcLoad(force = false) {
  const school = typeof mlCurrentSchool !== 'undefined' ? mlCurrentSchool : null;
  if (!force && school === _kxcSchool) return;
  _kxcSchool = school;
  _kxcRoutes = new Map();
  if (school && auth.currentUser) {
    try {
      const snap = await db.collection('pending_routes')
        .where('schoolId', '==', school).where('status', '==', 'pending').where('comunidad', '==', true).get();
      if (_kxcSchool !== school) return;   // se cambió de escuela mientras cargaba
      snap.forEach(doc => _kxcRoutes.set(doc.id, doc.data()));
    } catch (error) {
      console.warn('[Comunidad] No se cargaron las vías pendientes:', error);
    }
  }
  kxcDraw();
}

function kxcInit() {
  if (typeof mlMap === 'undefined' || !mlMap || mlMap._kxCommunity) return;
  mlMap._kxCommunity = true;
  mlMap.on('idle', () => {
    kxcLoad();
    if (_kxcRoutes.size && !mlMap.getSource(KXC_SOURCE)) kxcDraw();
  });
  mlMap.on('click', KXC_LAYER, e => {
    if (typeof devModeActive !== 'undefined' && devModeActive) return;   // colocando una vía nueva
    kxcOpen(e.features[0].properties.docId);
  });
  mlMap.on('mouseenter', KXC_LAYER, () => { mlMap.getCanvas().style.cursor = 'pointer'; });
  mlMap.on('mouseleave', KXC_LAYER, () => { mlMap.getCanvas().style.cursor = ''; });
}

// ============================================
// FICHA Y VOTO
// ============================================

function kxcEl(tag, className, text) {
  const el = document.createElement(tag);
  if (className) el.className = className;
  if (text !== undefined) el.textContent = text;
  return el;
}

function kxcClose() {
  if (_kxcUnwatch) { _kxcUnwatch(); _kxcUnwatch = null; }
  document.getElementById('kxc-sheet')?.remove();
}

/** Texto del estado. Función pura. */
function kxcSummary(route) {
  if (route.status === 'approved') return 'Confirmada: ya es una vía más del mapa';
  if (route.status === 'rejected') return 'Descartada: ya no aparece en el mapa';
  const net = (route.votesYes || 0) - (route.votesNo || 0);
  if (net > 0) return `Va hacia confirmada: ${net} de ${KXC_THRESHOLD} puntos`;
  if (net < 0) return `Va hacia descartada: ${-net} de ${KXC_THRESHOLD} puntos`;
  return 'Aún sin confirmar';
}

/** Abre la ficha de una vía pendiente */
async function kxcOpen(docId) {
  const user = auth.currentUser;
  if (!user) return;
  kxcClose();

  const overlay = kxcEl('div', 'dev-route-modal-overlay');
  overlay.id = 'kxc-sheet';
  const sheet = kxcEl('div', 'dev-route-modal kxc-sheet');
  sheet.setAttribute('role', 'dialog');
  sheet.setAttribute('aria-modal', 'true');
  sheet.setAttribute('aria-labelledby', 'kxc-title');
  overlay.append(sheet);
  overlay.addEventListener('click', e => { if (e.target === overlay) kxcClose(); });
  overlay.addEventListener('keydown', e => { if (e.key === 'Escape') kxcClose(); });
  document.body.appendChild(overlay);

  const routeRef = db.collection('pending_routes').doc(docId);
  const voteRef = db.collection('route_votes').doc(`${docId}_${user.uid}`);
  const state = { route: _kxcRoutes.get(docId) || null, vote: null, busy: true, error: '' };
  const paint = () => { if (overlay.isConnected !== false) kxcRender(sheet, state, user.uid, vote => cast(vote)); };

  async function cast(vote) {
    const previous = state.vote;
    Object.assign(state, { vote, busy: true, error: '' });
    paint();
    try {
      await voteRef.set({ routeId: docId, uid: user.uid, vote, at: firebase.firestore.FieldValue.serverTimestamp() });
    } catch (error) {
      console.error('[Comunidad] Error votando:', error);
      Object.assign(state, { vote: previous, error: 'No se pudo guardar tu voto. Inténtalo otra vez.' });
    }
    state.busy = false;
    paint();
  }

  paint();
  // El resultado llega del servidor un momento después de votar
  _kxcUnwatch = routeRef.onSnapshot(snap => {
    if (!snap.exists) return;
    state.route = snap.data();
    if (state.route.status !== 'pending') kxcLoad(true);
    paint();
  }, () => {
    // Descartada: las reglas ya no dejan leerla
    if (state.route) state.route = { ...state.route, status: 'rejected' };
    kxcLoad(true);
    paint();
  });
  try {
    const mine = await voteRef.get();
    if (mine.exists) state.vote = mine.data().vote;
  } catch (error) { /* sin voto previo legible: se puede votar igual */ }
  state.busy = false;
  paint();
}

function kxcRender(sheet, state, uid, onVote) {
  const route = state.route;
  const header = kxcEl('div', 'dev-route-modal-header');
  const head = kxcEl('div', 'dev-sheet-head');
  const title = kxcEl('h3', '', route ? String(route.nombre || 'Sin nombre') : 'Cargando…');
  title.id = 'kxc-title';
  head.append(title);
  const close = kxcEl('button', 'dev-modal-close', '×');
  close.type = 'button';
  close.setAttribute('aria-label', 'Cerrar');
  close.addEventListener('click', kxcClose);
  header.append(head, close);
  if (!route) { sheet.replaceChildren(header); return; }

  head.append(kxcEl('p', '', [route.grado1, route.sector, route.exp1 ? `${route.exp1} expreses` : '', route.long1 ? `${route.long1} m` : '']
    .filter(Boolean).join(' · ')));

  const body = kxcEl('div', 'dev-route-modal-body');
  const pending = !route.status || route.status === 'pending';
  const status = kxcEl('p', 'kxc-status');
  status.setAttribute('role', 'status');
  status.append(kxcEl('strong', '', pending ? 'Vía pendiente' : route.status === 'approved' ? 'Vía confirmada' : 'Vía descartada'), kxcSummary(route));
  body.append(status);

  if (typeof window.openSectorImageViewer === 'function' && route.sector) {
    const photo = kxcEl('button', 'kxc-photo', 'Ver en la foto del sector');
    photo.type = 'button';
    photo.addEventListener('click', () => { kxcClose(); window.openSectorImageViewer(route.schoolId, route.sector); });
    body.append(photo);
  }

  const parts = [header, body];
  if (pending && route.createdBy === uid) {
    body.append(kxcEl('p', 'kxc-hint', 'La has propuesto tú: la confirmarán otras personas.'));
  } else if (pending) {
    body.append(kxcEl('p', 'kxc-hint', state.vote ? 'Gracias por votar. Puedes cambiar tu voto.' : '¿Has estado allí? Di si la vía existe y está donde pone.'));
    const footer = kxcEl('div', 'dev-route-modal-footer kxc-votes');
    [['no', 'No está'], ['yes', 'Sí está']].forEach(([value, label]) => {
      const button = kxcEl('button', `kxc-vote kxc-vote--${value}`, label);
      button.type = 'button';
      button.disabled = state.busy;
      button.setAttribute('aria-pressed', String(state.vote === value));
      button.addEventListener('click', () => { if (state.vote !== value) onVote(value); });
      footer.append(button);
    });
    parts.push(footer);
  }
  if (state.error) {
    const error = kxcEl('p', 'dev-form-error', state.error);
    error.setAttribute('role', 'alert');
    body.append(error);
  }
  sheet.replaceChildren(...parts);
}

window.kxcOpen = kxcOpen;

// El mapa se crea más tarde (y puede recrearse): se engancha cuando aparece
setInterval(kxcInit, 1500);
if (typeof auth !== 'undefined' && auth && auth.onAuthStateChanged) {
  // Al salir o cambiar de cuenta no queda nada de lo anterior en pantalla
  auth.onAuthStateChanged(() => {
    _kxcSchool = null;
    _kxcRoutes = new Map();
    kxcClose();
    if (typeof mlMap !== 'undefined' && mlMap && mlMap.getSource(KXC_SOURCE)) kxcDraw();
  });
}
