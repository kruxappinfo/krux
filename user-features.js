// User Features Module
// Handles favorites and climbing log functionality

// ============================================
// TOASTS (aviso breve, un único componente para toda la app)
// ============================================
// showToast(mensaje, tipo, opciones)
//   tipo: 'success' | 'error' | 'info' | 'warning'. Sin tipo se deduce del texto: lo que empieza por
//   «Error» o «No se pudo/ha» es un error; el resto, información.
//   mensaje: la primera línea es el título; las siguientes (o opciones.detail) la indicación útil.
//   opciones: { detail, duration } en ms. Un toast sustituye al anterior (nunca se apilan).
const KX_TOAST_ICONS = {
    success: '<path d="M6 12.5l4 4 8-9" />',
    error: '<path d="M12 7v6" /><path d="M12 16.6v.1" />',
    info: '<path d="M12 11v5.5" /><path d="M12 7.6v.1" />',
    warning: '<path d="M12 8v5" /><path d="M12 16.4v.1" />'
};
const KX_TOAST_CLOSE = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M7 7l10 10M17 7L7 17" /></svg>';
let kxToastCurrent = null;

function kxToastType(type, message) {
    if (type === 'warn') return 'warning';
    if (KX_TOAST_ICONS[type]) return type;
    return /^\s*(error|no se (pudo|ha|han|puede)|fall)/i.test(message) ? 'error' : 'info';
}

// Hueco libre sobre la navegación inferior (si la hay y está a la vista) o sobre el área segura
function kxToastBottom() {
    const base = 16;
    try {
        const nav = document.querySelector('.bottom-nav');
        if (!nav || getComputedStyle(nav).display === 'none') return null;
        const r = nav.getBoundingClientRect();
        if (r.height < 10 || r.top >= window.innerHeight || r.bottom <= 0) return null;
        // Si un panel o modal tapa la navegación, el aviso no necesita subir
        const top = document.elementFromPoint(window.innerWidth / 2, r.top + r.height / 2);
        if (!top || !nav.contains(top)) return null;
        return Math.round(window.innerHeight - r.top + base - 4);
    } catch (_) {
        return null;
    }
}

// Indicación útil en español para un error de Firebase o de red (texto vacío si no hay nada que aconsejar)
function kxFriendlyError(err) {
    const code = String((err && err.code) || '');
    if (code === 'kx/offline') return 'Necesitas conexión para hacer esto.';
    if (code === 'kx/cancelled') return 'La acción se canceló porque no hubo respuesta. Inténtalo de nuevo.';
    if (code === 'kx/conflict') return 'Este plan se modificó en otro dispositivo. Ábrelo de nuevo para ver los cambios.';
    if (code === 'kx/plan-missing') return 'Este plan ya no existe.';
    if (code === 'kx/plan-trashed') return 'Este plan está en la papelera. Restáuralo para editarlo.';
    if (code === 'kx/not-allowed') return 'Esa acción no está permitida para este plan.';
    if (code === 'kx/migration-conflict') return 'Hay un plan con el mismo identificador. No se ha cambiado nada.';
    if (/network|unavailable|deadline|timeout|retry/i.test(code) || (typeof navigator !== 'undefined' && navigator.onLine === false)) {
        return 'Revisa tu conexión e inténtalo de nuevo.';
    }
    if (/wrong-password|invalid-credential|user-not-found|invalid-login/i.test(code)) return 'El email o la contraseña no son correctos.';
    if (/email-already-in-use/i.test(code)) return 'Ya existe una cuenta con ese email.';
    if (/weak-password/i.test(code)) return 'La contraseña es demasiado débil.';
    if (/invalid-email/i.test(code)) return 'El email no es válido.';
    if (/too-many-requests/i.test(code)) return 'Demasiados intentos. Espera un momento.';
    if (/requires-recent-login/i.test(code)) return 'Vuelve a iniciar sesión e inténtalo otra vez.';
    if (/permission-denied|unauthorized|unauthenticated/i.test(code)) return 'No tienes permiso para hacerlo.';
    if (/quota|resource-exhausted/i.test(code)) return 'Hay demasiadas peticiones. Inténtalo en un rato.';
    if (/not-found|object-not-found/i.test(code)) return 'Ya no existe. Recarga e inténtalo de nuevo.';
    if (/canceled|cancelled/i.test(code)) return 'Se canceló antes de terminar.';
    return 'Inténtalo de nuevo.';
}

function kxDismissToast(toast, instant) {
    if (!toast || toast._kxClosing) return;
    toast._kxClosing = true;
    clearTimeout(toast._kxTimer);
    if (kxToastCurrent === toast) kxToastCurrent = null;
    if (instant) { toast.remove(); return; }
    toast.classList.remove('is-in');
    toast.classList.add('is-out');
    setTimeout(() => toast.remove(), 220);
}

function showToast(message, type, opts) {
    const container = document.getElementById('toast-container');
    if (!container) return;
    const options = opts || {};
    const raw = String(message == null ? '' : message).trim();
    if (!raw) return;
    const kind = kxToastType(type, raw);
    const lines = raw.split('\n');
    const title = lines[0];
    const detail = (options.detail || lines.slice(1).join(' ')).trim();
    const duration = options.duration || (detail || kind === 'error' ? 4500 : 3000);

    // Mismo aviso repetido: se reinicia el tiempo en vez de duplicarlo
    if (kxToastCurrent && !kxToastCurrent._kxClosing && kxToastCurrent._kxKey === kind + '|' + raw) {
        kxToastCurrent._kxStart(duration);
        return;
    }
    if (kxToastCurrent) kxDismissToast(kxToastCurrent, true);

    if (!container.hasAttribute('role')) {
        container.setAttribute('role', 'region');
        container.setAttribute('aria-label', 'Avisos');
    }

    const toast = document.createElement('div');
    toast.className = `kx-toast kx-toast-${kind}`;
    toast.setAttribute('role', kind === 'error' ? 'alert' : 'status');
    toast._kxKey = kind + '|' + raw;

    const icon = document.createElement('span');
    icon.className = 'kx-toast-icon';
    icon.setAttribute('aria-hidden', 'true');
    icon.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">${KX_TOAST_ICONS[kind]}</svg>`;

    const body = document.createElement('span');
    body.className = 'kx-toast-body';
    const t = document.createElement('span');
    t.className = 'kx-toast-title';
    t.textContent = title;
    body.appendChild(t);
    if (detail) {
        const d = document.createElement('span');
        d.className = 'kx-toast-detail';
        d.textContent = detail;
        body.appendChild(d);
    }

    const close = document.createElement('button');
    close.type = 'button';
    close.className = 'kx-toast-close';
    close.setAttribute('aria-label', 'Cerrar aviso');
    close.innerHTML = KX_TOAST_CLOSE;
    close.addEventListener('click', () => kxDismissToast(toast));

    toast.append(icon, body, close);

    // Se coloca sobre la navegación inferior cuando está a la vista
    const bottom = kxToastBottom();
    container.style.bottom = bottom == null ? '' : bottom + 'px';
    container.appendChild(toast);
    kxToastCurrent = toast;
    requestAnimationFrame(() => requestAnimationFrame(() => toast.classList.add('is-in')));

    // Desaparece solo; se detiene mientras se mantiene el dedo o el cursor encima
    let paused = false;
    toast._kxStart = (ms) => {
        clearTimeout(toast._kxTimer);
        toast._kxTimer = setTimeout(() => { if (!paused) kxDismissToast(toast); }, ms);
        toast._kxMs = ms;
    };
    toast._kxStart(duration);
    const hold = () => { paused = true; clearTimeout(toast._kxTimer); };
    const release = () => { paused = false; toast._kxStart(1800); };
    toast.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') hold(); });
    toast.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') release(); });

    // Deslizar hacia abajo lo cierra
    let y0 = null, dy = 0;
    toast.addEventListener('touchstart', (e) => { y0 = e.touches[0].clientY; dy = 0; hold(); }, { passive: true });
    toast.addEventListener('touchmove', (e) => {
        if (y0 == null) return;
        dy = Math.max(0, e.touches[0].clientY - y0);
        toast.style.transition = 'none';
        toast.style.transform = `translateY(${dy}px)`;
        toast.style.opacity = String(Math.max(0.3, 1 - dy / 120));
    }, { passive: true });
    const endTouch = () => {
        if (y0 == null) return;
        y0 = null;
        toast.style.transition = '';
        if (dy > 36) { kxDismissToast(toast); return; }
        toast.style.transform = '';
        toast.style.opacity = '';
        release();
    };
    toast.addEventListener('touchend', endTouch);
    toast.addEventListener('touchcancel', endTouch);
}

// Custom confirmation dialog
function showConfirm(message, title = 'Confirmar', okLabel = 'Eliminar') {
    return new Promise((resolve) => {
        const modal = document.getElementById('confirm-modal');
        const titleEl = document.getElementById('confirm-title');
        const messageEl = document.getElementById('confirm-message');
        const cancelBtn = document.getElementById('confirm-cancel');
        const okBtn = document.getElementById('confirm-ok');

        if (!modal || !titleEl || !messageEl || !cancelBtn || !okBtn) {
            console.error('Confirm modal elements not found');
            resolve(false);
            return;
        }

        // Limpiar cualquier estado previo
        modal.classList.add('hidden');

        // Clonar botones para eliminar listeners anteriores
        const newCancelBtn = cancelBtn.cloneNode(true);
        const newOkBtn = okBtn.cloneNode(true);
        cancelBtn.parentNode.replaceChild(newCancelBtn, cancelBtn);
        okBtn.parentNode.replaceChild(newOkBtn, okBtn);

        titleEl.textContent = title;
        messageEl.textContent = message;
        newOkBtn.textContent = okLabel;

        let resolved = false;

        function cleanup() {
            if (resolved) return;
            resolved = true;
            modal.classList.add('hidden');
        }

        function handleCancel() {
            cleanup();
            resolve(false);
        }

        function handleOk() {
            cleanup();
            resolve(true);
        }

        newCancelBtn.addEventListener('click', handleCancel, { once: true });
        newOkBtn.addEventListener('click', handleOk, { once: true });

        // Close on outside click
        modal.addEventListener('click', (e) => {
            if (e.target === modal && !resolved) {
                handleCancel();
            }
        }, { once: true });

        // Mostrar modal después de configurar todo
        modal.classList.remove('hidden');
    });
}



// Global favorites cache
let userFavorites = new Map(); // Map of "type:id" -> timestamp

// Global projects cache
let userProjects = new Map(); // Map of "route_id" -> {name, grade, addedAt, notes}

// Global ascents cache - para mostrar check en vías completadas
let userAscentsCache = new Map(); // Map of "schoolId:routeId" -> {date, style, grade, sent}
let userAscentsCacheState = 'idle'; // idle | loading | ready | error (carga de los ascensos del usuario)

// Encadenada: cualquier estilo menos intento/proyecto (sector-progress.js)
function isSendAscentStyle(style) {
    return typeof kxIsSendStyle === 'function' ? kxIsSendStyle(style) : style !== 'project';
}

// Avisa a las fichas abiertas (progreso del sector) de que cambiaron los ascensos
function notifyAscentsChanged() {
    try { document.dispatchEvent(new CustomEvent('kx:ascents-changed')); } catch (_) {}
}

// ¿El usuario ha encadenado esta vía? (cualquier ascenso que no sea intento)
function hasUserSentRoute(schoolId, routeId) {
    const info = userAscentsCache.get(`${schoolId}:${routeId}`);
    return !!(info && info.sent);
}

// Copia local de la caché de ascensos: sin conexión se siguen viendo las vías hechas (ticks del mapa, progreso)
const KX_ASCENTS_SNAPSHOT_PREFIX = 'krux_asc_snap_';

function saveAscentsSnapshot() {
    if (!currentUser) return;
    try {
        const entries = [...userAscentsCache.entries()].map(([k, v]) => [k, { ...v, date: v.date ? new Date(v.date).getTime() : null }]);
        localStorage.setItem(KX_ASCENTS_SNAPSHOT_PREFIX + currentUser.uid, JSON.stringify(entries));
    } catch (_) { /* sin almacenamiento: solo se pierde la copia sin conexión */ }
}

function restoreAscentsSnapshot() {
    if (!currentUser) return false;
    try {
        const entries = JSON.parse(localStorage.getItem(KX_ASCENTS_SNAPSHOT_PREFIX + currentUser.uid) || 'null');
        if (!Array.isArray(entries)) return false;
        userAscentsCache.clear();
        entries.forEach(([k, v]) => userAscentsCache.set(k, { ...v, date: v.date ? new Date(v.date) : null }));
        return true;
    } catch (_) {
        return false;
    }
}

// Ascensos de la cola sin conexión: cuentan ya como hechos aunque aún no estén en Firestore
function addQueuedAscentsToCache() {
    kxOutbox.list().filter(i => i.kind === 'ascent').forEach(({ data }) => {
        const key = `${data.schoolId}:${data.routeId}`;
        const prev = userAscentsCache.get(key);
        userAscentsCache.set(key, {
            date: prev ? prev.date : new Date(data.date),
            style: prev ? prev.style : data.style,
            grade: prev ? prev.grade : data.grade,
            sent: !!(prev && prev.sent) || isSendAscentStyle(data.style)
        });
    });
}

function finishAscentsCacheLoad() {
    addQueuedAscentsToCache();
    userAscentsCacheState = 'ready';
    notifyAscentsChanged();
    if (typeof updateAscentTicksLayer === 'function') updateAscentTicksLayer();
}

// Load user ascents into cache
async function loadUserAscentsCache() {
    if (!currentUser) {
        userAscentsCache.clear();
        userAscentsCacheState = 'idle';
        notifyAscentsChanged();
        return;
    }

    userAscentsCacheState = 'loading';
    if (kxIsOffline() && restoreAscentsSnapshot()) {
        finishAscentsCacheLoad();
        return;
    }
    try {
        const ascents = await getUserAscentsByUserId(currentUser.uid, 500, true); // Cargar hasta 500 ascensos
        userAscentsCache.clear();

        ascents.forEach(ascent => {
            // Crear clave única: schoolId + routeId (fallback to routeName for old data)
            const id = ascent.routeId || ascent.routeName;
            const key = `${ascent.schoolId}:${id}`;
            const sent = isSendAscentStyle(ascent.style);
            // Solo guardar el primer ascenso de cada vía; «sent» se acumula: basta un encadenamiento
            if (!userAscentsCache.has(key)) {
                userAscentsCache.set(key, {
                    date: ascent.date,
                    style: ascent.style,
                    grade: ascent.grade,
                    sent
                });
            } else if (sent) {
                userAscentsCache.get(key).sent = true;
            }
        });
        saveAscentsSnapshot();
        console.log(`Ascents cache loaded: ${userAscentsCache.size} routes`);
        finishAscentsCacheLoad();
        kxOutbox.flush();
    } catch (error) {
        console.error('Error loading ascents cache:', error);
        // Sin red: la última copia guardada
        if (restoreAscentsSnapshot()) { finishAscentsCacheLoad(); return; }
        userAscentsCacheState = 'error';
        notifyAscentsChanged();
    }
}

// Check if user has ascent for a specific route
function hasUserAscent(schoolId, routeId) {
    const key = `${schoolId}:${routeId}`;
    return userAscentsCache.has(key);
}

// Get user ascent info for a route (returns null if no ascent)
function getUserAscentInfo(schoolId, routeId) {
    const key = `${schoolId}:${routeId}`;
    return userAscentsCache.get(key) || null;
}

// Get SVG icon for ascent style (inline, stroke-based, 24x24 viewBox)
function getAscentStyleSVG(style) {
    const svgs = {
        redpoint: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="4"/></svg>',
        onsight: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>',
        flash: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></svg>',
        toprope: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2v6"/><path d="M8 8h8"/><path d="M12 8v14"/><circle cx="12" cy="5" r="3"/></svg>',
        project: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>'
    };
    return svgs[style] || '';
}

// Add ascent to cache (called after successful logAscent)
function addAscentToCache(schoolId, routeId, ascentData) {
    const key = `${schoolId}:${routeId}`;
    const prev = userAscentsCache.get(key);
    userAscentsCache.set(key, {
        date: ascentData.date || new Date(),
        style: ascentData.style,
        grade: ascentData.grade,
        sent: !!(prev && prev.sent) || isSendAscentStyle(ascentData.style)
    });
    saveAscentsSnapshot();
    notifyAscentsChanged();

    // Actualizar ticks en el mapa inmediatamente
    if (typeof updateAscentTicksLayer === 'function') {
        updateAscentTicksLayer();
    }
}

// Remove ascent from cache and update map ticks (called after successful deleteAscent)
async function removeAscentFromCache(schoolId, routeId) {
    if (!schoolId || !routeId) return;

    const key = `${schoolId}:${routeId}`;

    // Check if there are other ascents for this same route
    try {
        const remaining = await db.collection('ascents')
            .where('userId', '==', currentUser.uid)
            .where('schoolId', '==', schoolId)
            .where('routeId', '==', routeId)
            .get();

        if (remaining.empty) {
            // No more ascents for this route - remove from cache
            userAscentsCache.delete(key);
        } else {
            // Still has ascents - update cache with the remaining one (sigue encadenada si alguno lo es)
            const data = remaining.docs[0].data();
            userAscentsCache.set(key, {
                date: data.date && data.date.toDate ? data.date.toDate() : new Date(data.date),
                style: data.style,
                grade: data.grade,
                sent: remaining.docs.some(d => isSendAscentStyle(d.data().style))
            });
        }
    } catch (error) {
        // On error, remove from cache to be safe and let next load fix it
        console.error('Error checking remaining ascents:', error);
        userAscentsCache.delete(key);
    }
    notifyAscentsChanged();

    // Actualizar ticks en el mapa inmediatamente
    if (typeof updateAscentTicksLayer === 'function') {
        updateAscentTicksLayer();
    }
}

// Load user favorites into cache
async function loadUserFavorites() {
    if (!currentUser) {
        userFavorites.clear();
        return;
    }

    try {
        const favoritesRef = db.collection('users').doc(currentUser.uid).collection('favorites');
        const snapshot = await favoritesRef.get();

        userFavorites.clear();
        snapshot.forEach(doc => {
            const data = doc.data();
            const key = `${data.type}:${data.id}`;
            userFavorites.set(key, data.addedAt);
        });

    } catch (error) {
        console.error('Error loading favorites:', error);
    }
}

// Toggle favorite status for routes, schools, or sectors
async function toggleFavorite(type, id, name = '') {
    if (!currentUser) {
        showToast('Debes iniciar sesión para guardar favoritos', 'info');
        return false;
    }

    const key = `${type}:${id}`;
    const isFav = userFavorites.has(key);

    try {
        const favoritesRef = db.collection('users').doc(currentUser.uid).collection('favorites');
        const docId = `${type}_${id.replace(/[^a-zA-Z0-9]/g, '_')}`;

        if (isFav) {
            // Remove from favorites
            await favoritesRef.doc(docId).delete();
            userFavorites.delete(key);
            showToast('Eliminado de favoritos', 'info');
            return false;
        } else {
            // Add to favorites
            await favoritesRef.doc(docId).set({
                type: type,
                id: id,
                name: name,
                addedAt: firebase.firestore.FieldValue.serverTimestamp()
            });
            userFavorites.set(key, new Date());
            showToast('Añadido a favoritos', 'success');
            return true;
        }
    } catch (error) {
        console.error('Error toggling favorite:', error);
        showToast('Error al guardar favorito', 'error');
        return false;
    }
}

// Check if item is favorited
function isFavorite(type, id) {
    const key = `${type}:${id}`;
    return userFavorites.has(key);
}

// Get all favorites as organized object
function getFavorites() {
    const favorites = {
        routes: [],
        schools: [],
        sectors: []
    };

    userFavorites.forEach((timestamp, key) => {
        const [type, id] = key.split(':');
        if (favorites[type + 's']) {
            favorites[type + 's'].push({ id, timestamp });
        }
    });

    return favorites;
}

// Get user's favorites (legacy function - redirects to new system)
async function getUserFavorites() {
    return getFavorites();
}

// ==================== ASCENSOS SIN CONEXIÓN ====================
// Cola persistente (localStorage, por usuario) de lo registrado sin cobertura: ascensos con id fijo y votos
// de la vía. Se sube sola al volver la red; reintentar es seguro (un ascenso con id ya existente no se repite
// y los votos se guardan por usuario con merge). Las sesiones de escalada tienen su propia cola (climb-session.js).
const KX_OUTBOX_PREFIX = 'krux_outbox_';
const KX_WRITE_TIMEOUT_MS = 8000;
const KX_OUTBOX_MAX_TRIES = 5;

// Sin conexión, Firestore deja las escrituras esperando sin fallar: se corta a los pocos segundos
function kxWithTimeout(promise, ms = KX_WRITE_TIMEOUT_MS) {
    let t;
    const timer = new Promise((_, reject) => {
        t = setTimeout(() => reject(Object.assign(new Error('Sin respuesta de la red'), { code: 'kx/timeout' })), ms);
    });
    return Promise.race([promise, timer]).finally(() => clearTimeout(t));
}

function kxIsNetworkError(err) {
    const code = String((err && err.code) || '');
    return code === 'kx/timeout' || code === 'unavailable' || code === 'deadline-exceeded' ||
        /offline|network|failed to fetch/i.test(String((err && err.message) || '')) || kxIsOffline();
}

const kxOutbox = {
    _busy: false,
    key() { return currentUser ? KX_OUTBOX_PREFIX + currentUser.uid : null; },
    list() {
        const key = this.key();
        if (!key) return [];
        try { return JSON.parse(localStorage.getItem(key) || '[]'); } catch (_) { return []; }
    },
    save(items) {
        const key = this.key();
        if (!key) return;
        try { localStorage.setItem(key, JSON.stringify(items)); } catch (e) { console.error('[Outbox] No se pudo guardar la cola:', e); }
    },
    push(item) {
        const items = this.list();
        const prev = items.find(i => i.id === item.id);
        // Votos repetidos de la misma vía: se suben los últimos, comparados con los que había antes del primero
        if (prev && item.kind === 'votes') item.initial = prev.initial;
        this.save([...items.filter(i => i.id !== item.id), item]);
    },
    remove(id) { this.save(this.list().filter(i => i.id !== id)); },
    count(kind) { return this.list().filter(i => !kind || i.kind === kind).length; },

    async flush() {
        if (this._busy || !currentUser || kxIsOffline() || !this.count()) return;
        this._busy = true;
        let sent = 0;
        try {
            for (const item of this.list()) {
                try {
                    if (item.kind === 'ascent') await kxWithTimeout(kxWriteAscent(item.data, true));
                    else if (item.kind === 'votes' && typeof kxSaveRouteVotes === 'function') {
                        await kxWithTimeout(kxSaveRouteVotes(item.schoolId, item.routeId, item.votes, item.initial));
                    }
                    this.remove(item.id);
                    if (item.kind === 'ascent') sent++;
                } catch (e) {
                    if (kxIsNetworkError(e)) break;   // se reintenta al volver la red
                    // Otro error (permisos, datos): se reintenta unas pocas veces y después se descarta
                    console.error('[Outbox] Error subiendo', item.kind, e);
                    item.tries = (item.tries || 0) + 1;
                    if (item.tries >= KX_OUTBOX_MAX_TRIES) this.remove(item.id);
                    else this.save(this.list().map(i => (i.id === item.id ? item : i)));
                }
            }
        } finally {
            this._busy = false;
        }
        if (sent) {
            showToast(sent === 1 ? 'Se ha subido el ascenso que tenías pendiente' : `Se han subido ${sent} ascensos que tenías pendientes`, 'success');
            notifyAscentsChanged();
            if (typeof loadActivityData === 'function') loadActivityData();
        }
    }
};

window.addEventListener('online', () => setTimeout(() => kxOutbox.flush(), 1500));
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') kxOutbox.flush(); });
setInterval(() => kxOutbox.flush(), 60000);

// Datos del ascenso tal como se guardan en Firestore
function kxAscentDoc(ascentData) {
    return {
        userId: currentUser.uid,
        userName: currentUser.displayName,
        schoolId: ascentData.schoolId,
        schoolName: ascentData.schoolName,
        routeId: ascentData.routeId,
        routeName: ascentData.routeName,
        grade: ascentData.grade,
        sector: ascentData.sector || '',
        style: ascentData.style,
        date: new Date(ascentData.date),
        tries: ascentData.tries || 1,
        rating: ascentData.rating || 0,
        createdAt: firebase.firestore.FieldValue.serverTimestamp(),
        notes: ascentData.notes || '',
        ...(ascentData.schoolCity ? { schoolCity: ascentData.schoolCity } : {}),
        ...(ascentData.climbType ? { climbType: ascentData.climbType } : {}),
        // Solo los ascensos registrados dentro de una sesión de escalada (climb-session.js)
        ...(ascentData.sessionId ? { sessionId: ascentData.sessionId } : {}),
        ...(ascentData.loggedAt ? { loggedAt: new Date(ascentData.loggedAt) } : {}),
        ...(Array.isArray(ascentData.companions) && ascentData.companions.length ? { companions: ascentData.companions.slice(0, 10) } : {}),
        // Ascenso confirmado desde una etiqueta de un compañero (ascent-partners.js)
        ...(ascentData.taggedBy ? { taggedBy: ascentData.taggedBy } : {}),
        ...(ascentData.sourceAscentId ? { sourceAscentId: ascentData.sourceAscentId } : {}),
        // Ascenso del compañero marcado desde el resumen de una sesión compartida (climb-session-ui.js)
        ...(ascentData.sourceSessionId ? { sourceSessionId: ascentData.sourceSessionId } : {}),
    };
}

// Escribe el ascenso con su id. checkExisting: si ya existe no se vuelve a crear ni a contar (reintentos)
async function kxWriteAscent(ascentData, checkExisting) {
    const ref = db.collection('ascents').doc(ascentData.id);
    if (checkExisting && (await ref.get()).exists) return;
    const doc = kxAscentDoc(ascentData);
    await ref.set(doc);
    // Aviso a los compañeros etiquetados (también en los ascensos de sesión y en los que esperaban en la cola);
    // no bloquea el registro ni lo hace fallar
    // Los de una sesión no avisan uno a uno: al finalizarla, cada compañero recibe un aviso con la sesión entera
    if (doc.companions && !doc.sessionId && window.KruxPartners) KruxPartners.notifyTagged(ascentData.id, doc).catch(() => {});
    // El contador del perfil no bloquea el registro: si no responde, Firestore lo sube al volver la red
    try {
        await kxWithTimeout(db.collection('users').doc(currentUser.uid).update({
            'stats.totalAscents': firebase.firestore.FieldValue.increment(1)
        }), 5000);
    } catch (e) {
        console.warn('[Ascensos] Contador del perfil pendiente:', e);
    }
}

// ==================== SESIÓN DE ROCÓDROMO EN TIEMPO REAL ====================
// Sesión de rocódromo activa a la que pertenece el formulario (abierto desde la sesión), o null
function kxGymSessionOf(form) {
    const sid = form && form.dataset.gymSession;
    const live = sid && window.KruxSession && KruxSession.get();
    return live && live.session.id === sid && live.session.type === 'gym' ? live : null;
}

// Guarda el registro del formulario en la sesión. Sin foto pasa por la cola de la sesión (funciona sin conexión);
// con foto, el bloque y su ascenso se suben al momento (como fuera de la sesión) y la sesión solo los anota.
// Devuelve false si hay que dejar el formulario abierto (ya avisa).
async function kxSaveGymSessionAscent(form, ascentData, submitBtn) {
    const live = kxGymSessionOf(form);
    const sid = live.session.id;
    const info = {
        schoolId: ascentData.schoolId, schoolName: ascentData.schoolName, schoolCity: ascentData.schoolCity,
        routeId: ascentData.routeId, routeName: ascentData.routeName, grade: ascentData.grade, style: ascentData.style,
        climbType: ascentData.climbType, tries: ascentData.tries, rating: ascentData.rating, notes: ascentData.notes,
        companions: ascentData.companions || []
    };
    const withBlock = window.KruxGymBlocks && KruxGymBlocks.hasPending();
    let nBlocks = 0;
    if (withBlock) {
        ascentData.sessionId = sid;
        ascentData.loggedAt = Date.now();
        submitBtn.textContent = 'Subiendo foto del bloque…';
        try {
            await KruxGymBlocks.beforeAscentSave(ascentData);
        } catch (err) {
            console.error('[Bloques] No se pudo guardar el bloque:', err);
            if (err.code === 'kxb/offline') showToast('Sin conexión: la foto del bloque necesita cobertura', 'warning', { detail: 'Usa «Sin foto» para anotarlo ahora; se subirá al volver la conexión.' });
            else showToast('No se pudo subir la foto del bloque', 'error', { detail: kxFriendlyError(err) });
            return false;
        }
        submitBtn.textContent = 'Guardando...';
        if (!await logAscent(ascentData)) {
            showToast('No se pudo guardar el ascenso del bloque', 'error', { detail: 'La foto ya está en «Mis bloques». Vuelve a pulsar Guardar.' });
            return false;
        }
        const saved = KruxGymBlocks.lastSaved();
        nBlocks = await KruxGymBlocks.afterAscentSave();
        for (const b of saved) {
            await KruxSession.addAscent({
                ...info, ascentId: b.ascentId, synced: true, routeId: b.routeId, routeName: b.name, grade: b.grade,
                thumbUrl: b.thumbUrl, blockId: b.blockId, color: b.color
            });
        }
    } else {
        await KruxSession.addAscent(info);
    }
    await kxAscentVotes.save();
    closeAscentModal();
    showToast(nBlocks > 1 ? `${nBlocks} bloques añadidos a la sesión` : withBlock ? 'Bloque añadido a la sesión' : 'Añadido a la sesión', 'success');
    if (window.KruxSessionUI) KruxSessionUI.openActive();
    // Los bloques con foto ya están subidos: Actividad se actualiza ya (los demás, cuando la sesión los suba)
    if (withBlock && typeof loadActivityData === 'function') loadActivityData();
    return true;
}

// Log an ascent. Devuelve true si se guardó, 'queued' si quedó en el móvil para subirse al volver la conexión
// y false si falló (ya avisa). Los de una sesión (sessionId) no se encolan aquí: la sesión gestiona sus reintentos.
async function logAscent(ascentData) {
    if (!currentUser) {
        showToast('Debes iniciar sesión para registrar ascensiones', 'info');
        return false;
    }

    // Id fijo desde el principio: así un reintento nunca duplica el ascenso
    const payload = { ...ascentData, id: ascentData.id || db.collection('ascents').doc().id };
    delete payload.timestamp;   // FieldValue: no se puede guardar en la cola (kxAscentDoc no lo usa)
    const fromSession = !!ascentData.sessionId;
    const markDone = () => addAscentToCache(payload.schoolId, payload.routeId, {
        date: new Date(payload.date),
        style: payload.style,
        grade: payload.grade
    });
    const queue = () => {
        kxOutbox.push({ id: payload.id, kind: 'ascent', data: payload, at: Date.now() });
        markDone();
        return 'queued';
    };

    if (!fromSession && kxIsOffline()) return queue();
    try {
        await kxWithTimeout(kxWriteAscent(payload, !!ascentData.id));
        // Actualizar caché de ascensos para mostrar check inmediatamente
        markDone();
        return true;
    } catch (error) {
        if (kxIsNetworkError(error)) {
            if (!fromSession) return queue();
            console.warn('[Ascensos] Sin red, la sesión lo reintentará:', error);
            return false;
        }
        console.error('Error logging ascent:', error);
        showToast('Error al registrar ascensión', 'error', { detail: kxFriendlyError(error) });
        return false;
    }
}

// ==================== PROJECTS SYSTEM ====================
// Load user projects into cache
async function loadUserProjects() {
    if (!currentUser) {
        userProjects.clear();
        return;
    }

    try {
        const projectsRef = db.collection('users').doc(currentUser.uid).collection('projects');
        const snapshot = await projectsRef.get();

        userProjects.clear();
        snapshot.forEach(doc => {
            const data = doc.data();
            const key = `route_${data.id}`;
            userProjects.set(key, {
                id: data.id,
                name: data.name,
                grade: data.grade,
                addedAt: data.addedAt,
                notes: data.notes || ''
            });
        });

    } catch (error) {
        console.error('Error loading projects:', error);
    }
}

// Toggle project status for routes
async function toggleProject(id, name, grade = '') {
    if (!currentUser) {
        showToast('Debes iniciar sesión para guardar proyectos', 'info');
        return false;
    }

    const key = `route_${id}`;
    const isProj = userProjects.has(key);

    try {
        const projectsRef = db.collection('users').doc(currentUser.uid).collection('projects');
        const docId = `route_${String(id).replace(/[^a-zA-Z0-9]/g, '_')}`;

        if (isProj) {
            // Remove from projects
            await projectsRef.doc(docId).delete();
            userProjects.delete(key);
            showToast('Eliminado de proyectos', 'info');
            return false;
        } else {
            // Add to projects
            await projectsRef.doc(docId).set({
                type: 'route',
                id: id,
                name: name,
                grade: grade,
                addedAt: firebase.firestore.FieldValue.serverTimestamp(),
                notes: ''
            });
            userProjects.set(key, { id, name, grade, addedAt: new Date(), notes: '' });
            showToast('Añadido a proyectos', 'success');
            return true;
        }
    } catch (error) {
        console.error('Error toggling project:', error);
        showToast('Error al guardar proyecto', 'error');
        return false;
    }
}

// Check if route is a project
function isProject(id) {
    const key = `route_${id}`;
    return userProjects.has(key);
}

// Get all projects as array
function getProjects() {
    const projects = [];
    userProjects.forEach((data, key) => {
        projects.push(data);
    });
    return projects;
}

// Get user's ascents
async function getUserAscents(limit = 50) {
    if (!currentUser) return [];
    return await getUserAscentsByUserId(currentUser.uid, limit);
}

// Helper function to get ascents for any user (for public profiles)
// strict: propaga el error en vez de devolver [] (la caché de ascensos distingue «sin red» de «sin ascensos»)
async function getUserAscentsByUserId(userId, limit = 100, strict = false) {
    if (!userId) return [];

    try {
        const ascentsRef = db.collection('ascents')
            .where('userId', '==', userId)
            .limit(limit);

        const snapshot = await ascentsRef.get();

        if (snapshot.empty) {
            return [];
        }

        const ascents = snapshot.docs.map(doc => {
            const data = doc.data();
            return {
                id: doc.id,
                ...data,
                ...(typeof kxGradeText === 'function' && data.grade ? { grade: kxGradeText(data.grade) } : {}),
                // Handle both Firestore Timestamp and regular Date strings/objects
                date: data.date && data.date.toDate ? data.date.toDate() : new Date(data.date)
            };
        });

        return ascents;
    } catch (error) {
        console.error('Error getting ascents:', error);
        if (strict) throw error;
        if (error.code === 'permission-denied') {
            console.warn('Error de permisos al leer datos de ascents');
        }
        return [];
    }
}

// Delete an ascent
async function deleteAscent(ascentId, schoolId, routeId) {
    if (!currentUser) return false;
    if (kxIsOffline()) {
        showToast('Necesitas conexión para eliminar el ascenso', 'info');
        return false;
    }

    try {
        await db.collection('ascents').doc(ascentId).delete();

        // Update user stats
        await db.collection('users').doc(currentUser.uid).update({
            'stats.totalAscents': firebase.firestore.FieldValue.increment(-1)
        });

        // Update cache and map ticks
        if (schoolId && routeId) {
            await removeAscentFromCache(schoolId, routeId);
        }

        showToast('Ascenso eliminado', 'success');
        return true;
    } catch (error) {
        console.error('Error deleting ascent:', error);
        showToast('Error al eliminar el ascenso', 'error');
        return false;
    }
}

// Update an ascent
async function updateAscent(ascentId, ascentData) {
    if (!currentUser) return false;

    try {
        const data = {
            schoolId: ascentData.schoolId,
            schoolName: ascentData.schoolName,
            routeId: ascentData.routeId,
            routeName: ascentData.routeName,
            grade: ascentData.grade,
            sector: ascentData.sector || '',
            style: ascentData.style,
            date: new Date(ascentData.date),
            notes: ascentData.notes || '',
            tries: ascentData.tries,
            rating: ascentData.rating,
            updatedAt: firebase.firestore.FieldValue.serverTimestamp()
        };
        if (Array.isArray(ascentData.companions)) data.companions = ascentData.companions.slice(0, 10);

        await db.collection('ascents').doc(ascentId).update(data);
        // Solo se avisa a los compañeros añadidos ahora: los de antes ya tienen su notificación
        if (ascentData.newCompanions && ascentData.newCompanions.length && window.KruxPartners) {
            KruxPartners.notifyTagged(ascentId, { ...data, date: data.date }, ascentData.newCompanions).catch(() => {});
        }
        return true;
    } catch (error) {
        console.error('Error updating ascent:', error);
        showToast('Error al actualizar el ascenso', 'error');
        return false;
    }
}


// Get user stats
async function getUserStats() {
    if (!currentUser) return null;

    try {
        const userRef = db.collection('users').doc(currentUser.uid);
        const doc = await userRef.get();
        return doc.data().stats || {
            totalAscents: 0,
            favoriteSchools: 0
        };
    } catch (error) {
        console.error('Error getting user stats:', error);
        return null;
    }
}
// ==================== VOTOS DE LA VÍA EN EL REGISTRO DE ASCENSO ====================
// Grado, aleje y estado se votan aquí; la ficha de vía solo los muestra (maplibre-map.js).
const KX_AVOTE_ALEJE = ['Muy pequeño', 'Pequeño', 'Normal', 'Expuesto', 'Muy expuesto'];

const kxAscentVotes = {
    ctx: null, // { schoolId, routeId, gradeOptions, initial, current, touched }
    root: null, // contenedor con [data-avote]: la hoja de la sesión de escalada; null = formulario de ascenso

    // Elementos del bloque: en el formulario por id; en otro contenedor por data-avote (sin ids repetidos)
    el(name) {
        if (this.root) return this.root.querySelector(`[data-avote="${name}"]`);
        return document.getElementById(name === 'box' ? 'ascent-votes' : `avote-${name}`);
    },

    available(routeId) {
        return Number.isFinite(Number(routeId)) && typeof kxSaveRouteVotes === 'function' &&
            typeof getGradeVotes === 'function' && typeof ALL_GRADES_ORDERED !== 'undefined';
    },

    async open(schoolId, routeId, grade, root = null) {
        this.reset();
        this.root = root;
        if (!this.available(routeId) || !schoolId) return;
        const rid = Number(routeId);
        const officialIdx = ALL_GRADES_ORDERED.indexOf(grade);
        const gradeOptions = [];
        if (officialIdx !== -1) {
            for (let i = Math.max(0, officialIdx - 2); i <= Math.min(ALL_GRADES_ORDERED.length - 1, officialIdx + 2); i++) gradeOptions.push(i);
        }
        const empty = { gradeIdx: null, aleje: null, estado: null };
        this.ctx = { schoolId, routeId: rid, gradeOptions, initial: { ...empty }, current: { ...empty }, touched: {} };
        this.el('box')?.classList.remove('hidden');
        this.render();

        // Votos que ya tenía el usuario
        const ctx = this.ctx;
        try {
            const [g, a, e] = await Promise.all([getGradeVotes(schoolId, rid), getAlejeVotes(schoolId, rid), getEstadoVotes(schoolId, rid)]);
            if (this.ctx !== ctx) return;
            ctx.initial = { gradeIdx: g.userVoteIdx ?? null, aleje: a.userVote ?? null, estado: e.userVote ?? null };
            Object.keys(ctx.initial).forEach(k => { if (!ctx.touched[k]) ctx.current[k] = ctx.initial[k]; });
            const own = ctx.initial.gradeIdx;
            if (own !== null && !ctx.gradeOptions.includes(own)) ctx.gradeOptions = [...ctx.gradeOptions, own].sort((x, y) => x - y);
            this.render();
        } catch (err) {
            console.warn('[AscentVotes] No se han podido cargar tus votos:', err);
        }
    },

    reset() {
        this.ctx = null;
        this.el('box')?.classList.add('hidden');
        ['grade', 'aleje', 'estado'].forEach(name => {
            const el = this.el(name);
            if (el) el.innerHTML = '';
        });
        this.root = null;
    },

    pick(key, value) {
        if (!this.ctx) return;
        this.ctx.current[key] = this.ctx.current[key] === value ? null : value;
        this.ctx.touched[key] = true;
        this.render();
    },

    render() {
        const ctx = this.ctx;
        if (!ctx) return;
        const opt = (key, value, label, extra = '') => {
            const on = ctx.current[key] === value;
            return `<button type="button" role="radio" aria-checked="${on}" class="kx-avote-opt${on ? ' is-on' : ''}${extra}" onclick="kxAscentVotes.pick('${key}', ${value})">${label}</button>`;
        };

        const gradeEl = this.el('grade');
        if (gradeEl) {
            gradeEl.closest('.kx-avote-row').hidden = ctx.gradeOptions.length === 0;
            gradeEl.innerHTML = ctx.gradeOptions.map(i => opt('gradeIdx', i, ALL_GRADES_ORDERED[i])).join('');
        }

        const alejeEl = this.el('aleje');
        if (alejeEl) {
            alejeEl.innerHTML = KX_AVOTE_ALEJE.map((name, i) =>
                opt('aleje', i + 1, `<span class="kx-avote-dot is-l${i + 1}" aria-hidden="true"></span>${name}`)).join('');
        }

        const estadoEl = this.el('estado');
        if (estadoEl) {
            const v = ctx.current.estado || 0;
            let html = '';
            for (let i = 1; i <= 5; i++) {
                html += `<button type="button" role="radio" aria-checked="${v === i}" aria-label="${i} de 5" class="kx-avote-star${i <= v ? ' is-on' : ''}" onclick="kxAscentVotes.pick('estado', ${i})"><svg width="28" height="28" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.6l2.9 6 6.5.8-4.8 4.5 1.2 6.5L12 17.3l-5.8 3.1 1.2-6.5L2.6 9.4l6.5-.8z"/></svg></button>`;
            }
            estadoEl.innerHTML = html;
        }
    },

    // Guarda los votos cambiados. No bloquea el registro del ascenso si falla.
    async save() {
        const ctx = this.ctx;
        const form = document.getElementById('ascent-form');
        if (!ctx || (!this.root && form && form.dataset.gymMode === 'true')) return;
        // Sin conexión los votos esperan en la cola junto al ascenso
        const job = { id: `votes_${ctx.schoolId}_${ctx.routeId}`, kind: 'votes', schoolId: ctx.schoolId, routeId: ctx.routeId, votes: { ...ctx.current }, initial: { ...ctx.initial } };
        const changed = ['gradeIdx', 'aleje', 'estado'].some(k => (job.votes[k] ?? null) !== (job.initial[k] ?? null));
        if (!changed) return;
        if (kxIsOffline()) { kxOutbox.push(job); return; }
        try {
            await kxWithTimeout(kxSaveRouteVotes(ctx.schoolId, ctx.routeId, ctx.current, ctx.initial));
        } catch (err) {
            if (kxIsNetworkError(err)) { kxOutbox.push(job); return; }
            console.error('[AscentVotes] Error guardando votos:', err);
            showToast('No se han podido guardar tus votos de la vía', 'error');
        }
    }
};

// Fecha de hoy en hora local (YYYY-MM-DD). toISOString() usa UTC: entre las 00:00 y las 02:00
// en España daba el día anterior y no dejaba elegir hoy.
function kxLocalISODate(d = new Date()) {
    const p = n => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

// Open ascent modal
// opts.fromTag: confirmar la etiqueta de un compañero (siempre en el formulario, aunque haya una sesión activa)
function openAscentModal(schoolId, schoolName, routeId, routeName, grade, sector, opts = {}) {
    if (!currentUser) {
        showToast('Inicia sesión para registrar tus ascensiones', 'info');
        return;
    }

    // Con una sesión de escalada activa, el registro pasa por la hoja de la sesión (mismo logAscent, con sessionId)
    // (solo en una sesión de roca: una de rocódromo no recoge vías del mapa)
    if (!opts.fromTag && routeId != null && schoolId && window.KruxSession && KruxSession.isActive() && KruxSession.get().session.type !== 'gym' && window.KruxSessionUI) {
        KruxSessionUI.openRegister({ schoolId, schoolName, routeId, routeName, grade, sector });
        return;
    }

    const modal = document.getElementById('ascent-modal');
    const form = document.getElementById('ascent-form');

    // Set hidden fields
    document.getElementById('ascent-school-id').value = schoolId;
    document.getElementById('ascent-school-name').value = schoolName;
    document.getElementById('ascent-route-name').value = routeName;
    document.getElementById('ascent-grade').value = grade;
    document.getElementById('ascent-sector').value = sector || '';

    // Store routeId in form dataset
    form.dataset.routeId = routeId;

    // Set display fields
    document.getElementById('display-route-name').textContent = `${routeName} (${grade})`;
    const todayStr = kxLocalISODate();
    const dateInput = document.getElementById('ascent-date');
    dateInput.max = todayStr;
    dateInput.value = todayStr;

    if (window.KruxPartners) KruxPartners.resetForm();
    kxAscentVotes.open(schoolId, routeId, grade);
    modal.classList.remove('hidden');
}

// Estilo del formulario de ascenso (campo oculto, desplegable y su etiqueta)
function kxSetAscentStyle(style) {
    const input = document.getElementById('ascent-style');
    if (input) input.value = style;
    document.querySelectorAll('.style-dropdown-menu .style-option').forEach(o => {
        const on = o.dataset.value === style;
        o.classList.toggle('selected', on);
        const toggle = document.getElementById('style-dropdown-toggle');
        if (on && toggle) {
            toggle.querySelector('.style-icon').dataset.style = style;
            toggle.querySelector('.style-dropdown-label').innerHTML = o.querySelector('.style-text').innerHTML;
        }
    });
}

// Close ascent modal
function closeAscentModal() {
    const modal = document.getElementById('ascent-modal');
    const form = document.getElementById('ascent-form');
    const modalTitle = document.getElementById('ascent-modal-title');

    modal.classList.add('hidden');
    form.reset();
    delete form.dataset.gymSession;
    kxAscentVotes.reset();
    if (window.KruxPartners) KruxPartners.resetForm();

    // Reset style dropdown to default (redpoint)
    document.getElementById('ascent-style').value = 'redpoint';
    document.querySelectorAll('.style-dropdown-menu .style-option').forEach(o => {
        o.classList.toggle('selected', o.dataset.value === 'redpoint');
    });
    const styleToggle = document.getElementById('style-dropdown-toggle');
    if (styleToggle) {
        styleToggle.querySelector('.style-icon').dataset.style = 'redpoint';
        styleToggle.querySelector('.style-dropdown-label').innerHTML = '<strong>Redpoint</strong> — Encadenada tras haberla probado antes';
    }
    const styleDropdown = document.querySelector('.style-dropdown');
    if (styleDropdown) styleDropdown.classList.remove('open');

    // Reset edit mode
    delete form.dataset.ascentId;
    delete form.dataset.editMode;
    delete form.dataset.routeId;

    // Reset gym mode
    delete form.dataset.gymMode;
    const schoolCityEl = document.getElementById('ascent-school-city');
    if (schoolCityEl) schoolCityEl.value = '';
    const climbTypeEl = document.getElementById('ascent-climb-type');
    if (climbTypeEl) climbTypeEl.value = 'outdoor';
    ['gm-gym-group', 'gm-type-group', 'gm-grade-group', 'gm-route-group'].forEach(id => {
        document.getElementById(id)?.classList.add('hidden');
    });
    if (window.KruxGymBlocks) KruxGymBlocks.detach();
    const routeDisplayGroup = document.getElementById('route-display-group');
    if (routeDisplayGroup) routeDisplayGroup.classList.remove('hidden');
    const gmLabel = document.getElementById('gm-gym-label');
    if (gmLabel) gmLabel.textContent = 'Selecciona un rocódromo';

    // Reset title and button text
    modalTitle.textContent = 'Registrar ascenso';
    const submitBtn = form.querySelector('.submit-btn');
    submitBtn.textContent = 'Registrar';
}

// Open ascent modal for editing
function openEditAscentModal(ascent) {
    if (!currentUser) return;

    const modal = document.getElementById('ascent-modal');
    const form = document.getElementById('ascent-form');

    // Close My Routes modal if it's open
    const myRoutesModal = document.getElementById('my-routes-modal');
    if (myRoutesModal) {
        myRoutesModal.classList.add('hidden');
    }

    // Set hidden fields
    document.getElementById('ascent-school-id').value = ascent.schoolId;
    document.getElementById('ascent-school-name').value = ascent.schoolName;
    document.getElementById('ascent-route-name').value = ascent.routeName;
    document.getElementById('ascent-grade').value = ascent.grade;

    // Store routeId in form dataset (fallback to routeName for old data)
    form.dataset.routeId = ascent.routeId || ascent.routeName;

    // Set display fields
    document.getElementById('display-route-name').textContent = `${ascent.routeName} (${ascent.grade})`;

    // Format date to YYYY-MM-DD for input
    const dateStr = ascent.date instanceof Date
        ? ascent.date.toISOString().split('T')[0]
        : new Date(ascent.date).toISOString().split('T')[0];

    const dateInputEdit = document.getElementById('ascent-date');
    dateInputEdit.max = kxLocalISODate();
    dateInputEdit.value = dateStr;
    document.getElementById('ascent-sector').value = ascent.sector || '';
    document.getElementById('ascent-style').value = ascent.style;
    document.querySelectorAll('.style-dropdown-menu .style-option').forEach(o => {
        o.classList.toggle('selected', o.dataset.value === ascent.style);
        if (o.dataset.value === ascent.style) {
            const toggle = document.getElementById('style-dropdown-toggle');
            if (toggle) {
                toggle.querySelector('.style-icon').dataset.style = o.dataset.value;
                toggle.querySelector('.style-dropdown-label').innerHTML = o.querySelector('.style-text').innerHTML;
            }
        }
    });
    document.getElementById('ascent-tries').value = ascent.tries || 1;
    document.getElementById('ascent-notes').value = ascent.notes || '';

    // Set rating
    if (ascent.rating) {
        const ratingInput = document.querySelector(`input[name="rating"][value="${ascent.rating}"]`);
        if (ratingInput) ratingInput.checked = true;
    }

    // Store ascent ID in form for update
    form.dataset.ascentId = ascent.id;
    form.dataset.editMode = 'true';
    if (window.KruxPartners) KruxPartners.resetForm(ascent.companions || []);

    // Change title and button text
    const modalTitle = document.getElementById('ascent-modal-title');
    modalTitle.textContent = 'Actualizar ascenso';

    const submitBtn = form.querySelector('.submit-btn');
    submitBtn.textContent = 'Actualizar';

    kxAscentVotes.open(ascent.schoolId, ascent.routeId, ascent.grade);
    modal.classList.remove('hidden');
}


// ==================== TAB NAVIGATION ====================
// Initialize tab navigation
function initTabs() {
    const tabButtons = document.querySelectorAll('.tab-btn');

    tabButtons.forEach(btn => {
        btn.addEventListener('click', () => {
            const tabName = btn.dataset.tab;
            switchTab(tabName);
        });
    });
}

// Switch between tabs
function switchTab(tabName) {
    // Update button states
    document.querySelectorAll('.tab-btn').forEach(btn => {
        btn.classList.toggle('active', btn.dataset.tab === tabName);
    });

    // Update content visibility
    document.querySelectorAll('.tab-content').forEach(content => {
        content.classList.toggle('active', content.dataset.tabContent === tabName);
    });

    // Load data for the selected tab
    if (tabName === 'routes') {
        // Routes are already loaded when modal opens
    } else if (tabName === 'favorites') {
        renderFavoritesList();
    } else if (tabName === 'projects') {
        renderProjectsList();
    } else if (tabName === 'following') {
        loadFollowing();
    } else if (tabName === 'followers') {
        loadFollowers();
    } else if (tabName === 'find-users') {
        // Focus search input
        setTimeout(() => document.getElementById('search-user-input').focus(), 100);
    }
}

// ==================== NETWORK SYSTEM ====================

async function showNetwork() {
    if (!currentUser) return;

    const modal = document.getElementById('network-modal');
    const userDropdown = document.getElementById('user-dropdown');

    // Close dropdown
    if (userDropdown) userDropdown.classList.add('hidden');

    modal.classList.remove('hidden');

    // Default to following tab
    switchTab('following');

    // Initialize search listener if not already
    const searchInput = document.getElementById('search-user-input');
    if (searchInput && !searchInput.dataset.listening) {
        searchInput.addEventListener('input', debounce((e) => searchUsers(e.target.value), 500));
        searchInput.dataset.listening = 'true';
    }
}

async function loadFollowing() {
    const container = document.getElementById('following-list');
    container.innerHTML = '<div class="loading-spinner">Cargando...</div>';

    if (!currentUser) return;

    try {
        const snapshot = await db.collection('users').doc(currentUser.uid).collection('following').get();

        if (snapshot.empty) {
            container.innerHTML = '<p class="empty-message">No sigues a nadie aún. ¡Busca escaladores!</p>';
            return;
        }

        const userIds = snapshot.docs.map(doc => doc.id);
        // Fetch user details for each ID
        // Note: In a real app with many users, you'd want to paginate or denormalize basic user info
        const users = await Promise.all(userIds.map(async (id) => {
            const userDoc = await db.collection('users').doc(id).get();
            return { id: userDoc.id, ...userDoc.data() };
        }));

        renderUserList(users, container, true); // true = isFollowing list
    } catch (error) {
        console.error('Error loading following:', error);
        container.innerHTML = '<p class="empty-message">Error al cargar.</p>';
    }
}

async function loadFollowers() {
    const container = document.getElementById('followers-list');
    container.innerHTML = '<div class="loading-spinner">Cargando...</div>';

    if (!currentUser) return;

    try {
        const snapshot = await db.collection('users').doc(currentUser.uid).collection('followers').get();

        if (snapshot.empty) {
            container.innerHTML = '<p class="empty-message">Aún no tienes seguidores.</p>';
            return;
        }

        const userIds = snapshot.docs.map(doc => doc.id);
        const users = await Promise.all(userIds.map(async (id) => {
            const userDoc = await db.collection('users').doc(id).get();
            return { id: userDoc.id, ...userDoc.data() };
        }));

        // Check if I follow them back to set button state correctly
        const usersWithStatus = await Promise.all(users.map(async (user) => {
            const isFollowing = await checkFollowStatus(user.id);
            return { ...user, isFollowing };
        }));

        renderUserList(usersWithStatus, container);
    } catch (error) {
        console.error('Error loading followers:', error);
        container.innerHTML = '<p class="empty-message">Error al cargar.</p>';
    }
}

async function searchUsers(query) {
    const container = document.getElementById('search-users-results');
    if (!query || query.length < 2) {
        container.innerHTML = '<p class="empty-message">Escribe al menos 2 caracteres.</p>';
        return;
    }

    container.innerHTML = '<div class="loading-spinner">Buscando...</div>';

    try {
        // Simple search by displayName (case-sensitive in Firestore unfortunately, but good enough for demo)
        // For production, use a normalized lowercase field
        const usersRef = db.collection('users')
            .where('displayName', '>=', query)
            .where('displayName', '<=', query + '\uf8ff')
            .limit(10);

        const snapshot = await usersRef.get();

        if (snapshot.empty) {
            container.innerHTML = '<p class="empty-message">No se encontraron usuarios.</p>';
            return;
        }

        const users = [];
        snapshot.forEach(doc => {
            if (doc.id !== currentUser.uid) { // Don't show self
                users.push({ id: doc.id, ...doc.data() });
            }
        });

        renderUserList(users, container);

    } catch (error) {
        console.error('Error searching users:', error);
        container.innerHTML = '<p class="empty-message">Error al buscar.</p>';
    }
}

function renderUserList(users, container, forceFollowing = false) {
    if (users.length === 0) {
        container.innerHTML = '<p class="empty-message">No se encontraron usuarios.</p>';
        return;
    }

    const html = users.map(user => {
        const photoUrl = user.photoURL || 'https://ui-avatars.com/api/?name=U&background=DCE9DF&color=153E35&size=40';
        // If forceFollowing is true, we know we follow them. Otherwise check property
        const isFollowing = forceFollowing || user.isFollowing;
        const btnClass = isFollowing ? 'follow-btn following' : 'follow-btn';
        const btnText = isFollowing ? 'Siguiendo' : 'Seguir';

        return `
            <div class="user-item">
                <img src="${typeof kxSafeUrl === 'function' ? kxSafeUrl(photoUrl) : ''}" alt="" class="user-item-avatar">
                <div class="user-item-info">
                    <div class="user-item-name">${escapeHtml(user.displayName || 'Usuario')}</div>
                    <div class="user-item-stats">${escapeHtml(user.bio || 'Escalador')}</div>
                </div>
                ${user.id !== currentUser?.uid ?
                `<button class="${btnClass}" onclick="toggleFollow('${typeof kxSafeId === 'function' ? kxSafeId(user.id) : ''}', this)">${btnText}</button>`
                : ''}
            </div>
        `;
    }).join('');

    container.innerHTML = html;
}

// Global function for onclick
// Global function for onclick
window.toggleFollow = async function (targetUserId, btn) {
    if (!currentUser) {
        showToast('Inicia sesión para seguir usuarios', 'info');
        return;
    }

    const isFollowing = btn.classList.contains('following');
    btn.disabled = true; // Prevent double clicks

    if (isFollowing) {
        const success = await unfollowUser(targetUserId);
        if (success) {
            btn.classList.remove('following');
            btn.textContent = 'Seguir';
            // Update stats if on profile
            updateLocalStats(-1);
        }
    } else {
        const success = await followUser(targetUserId);
        if (success) {
            btn.classList.add('following');
            btn.textContent = 'Siguiendo';
            // Update stats if on profile
            updateLocalStats(1);
        }
    }
    btn.disabled = false;
};

// Helper to update local stats UI immediately
function updateLocalStats(change) {
    // Solo en el perfil propio: en el de otra persona ese número es SU «siguiendo», no el mío
    if (typeof currentProfileUserId !== 'undefined' && currentProfileUserId) return;
    const profileView = document.getElementById('profile-view');
    if (!profileView || profileView.classList.contains('hidden')) return;
    const statFollowing = document.getElementById('stat-following');
    if (statFollowing) {
        let current = parseInt(statFollowing.textContent) || 0;
        statFollowing.textContent = Math.max(0, current + change);
    }
}

// Follow a user
async function followUser(targetUserId) {
    // Los contadores de las dos cuentas se vuelven a calcular la próxima vez
    if (typeof kxForgetSocialCounts === 'function') kxForgetSocialCounts(currentUser.uid, targetUserId);
    try {
        const batch = db.batch();

        // 1. Add to my 'following' collection
        const myFollowingRef = db.collection('users').doc(currentUser.uid).collection('following').doc(targetUserId);
        batch.set(myFollowingRef, {
            userId: targetUserId,
            followedAt: firebase.firestore.FieldValue.serverTimestamp()
        });

        // 2. Add to target's 'followers' collection
        const targetFollowerRef = db.collection('users').doc(targetUserId).collection('followers').doc(currentUser.uid);
        batch.set(targetFollowerRef, {
            userId: currentUser.uid,
            followedAt: firebase.firestore.FieldValue.serverTimestamp()
        });


        // 3. Increment my following count (use update with dot notation)
        const myRef = db.collection('users').doc(currentUser.uid);
        batch.update(myRef, {
            'stats.followingCount': firebase.firestore.FieldValue.increment(1)
        });

        // 4. Increment target's followers count (use update with dot notation)
        const targetRef = db.collection('users').doc(targetUserId);
        batch.update(targetRef, {
            'stats.followersCount': firebase.firestore.FieldValue.increment(1)
        });

        await batch.commit();

        // 5. Create notification for the target user
        if (typeof window.createNotification === 'function') {
            await window.createNotification(
                targetUserId,
                'follow',
                'ha empezado a seguirte'
            );
        }

        showToast('Usuario seguido', 'success');
        return true;
    } catch (error) {
        console.error('Error following user:', error);
        showToast('Error al seguir usuario', 'error', { detail: kxFriendlyError(error) });
        return false;
    }
}

// Unfollow a user
async function unfollowUser(targetUserId) {
    // Los contadores de las dos cuentas se vuelven a calcular la próxima vez
    if (typeof kxForgetSocialCounts === 'function') kxForgetSocialCounts(currentUser.uid, targetUserId);
    try {
        const batch = db.batch();

        // 1. Remove from my 'following' collection
        const myFollowingRef = db.collection('users').doc(currentUser.uid).collection('following').doc(targetUserId);
        batch.delete(myFollowingRef);

        // 2. Remove from target's 'followers' collection
        const targetFollowerRef = db.collection('users').doc(targetUserId).collection('followers').doc(currentUser.uid);
        batch.delete(targetFollowerRef);

        // 3. Decrement my following count (use update with dot notation)
        const myRef = db.collection('users').doc(currentUser.uid);
        batch.update(myRef, {
            'stats.followingCount': firebase.firestore.FieldValue.increment(-1)
        });

        // 4. Decrement target's followers count (use update with dot notation)
        const targetRef = db.collection('users').doc(targetUserId);
        batch.update(targetRef, {
            'stats.followersCount': firebase.firestore.FieldValue.increment(-1)
        });

        await batch.commit();

        // 5. Delete follow notification (idempotent cleanup)
        if (typeof window.deleteNotification === 'function') {
            window.deleteNotification(targetUserId, 'follow', '');
        }

        showToast('Dejaste de seguir al usuario', 'info');
        return true;
    } catch (error) {
        console.error('Error unfollowing user:', error);
        showToast('Error al dejar de seguir', 'error', { detail: kxFriendlyError(error) });
        return false;
    }
}

// Check if I follow a user
async function checkFollowStatus(targetUserId) {
    if (!currentUser) return false;
    try {
        const doc = await db.collection('users').doc(currentUser.uid).collection('following').doc(targetUserId).get();
        return doc.exists;
    } catch (error) {
        console.error('Error checking follow status:', error);
        return false;
    }
}

// Update Profile
async function updateUserProfile(profileData) {
    if (!currentUser) return false;
    try {
        const updateData = {
            displayName: profileData.displayName,
            bio: profileData.bio,
            location: profileData.location,
            updatedAt: firebase.firestore.FieldValue.serverTimestamp()
        };

        // Add photoURL if provided
        if (profileData.photoURL) {
            updateData.photoURL = profileData.photoURL;
        }

        await db.collection('users').doc(currentUser.uid).update(updateData);
        // Las publicaciones vuelven a leer la foto nueva (app_3.js: kxAuthorPhoto)
        if (typeof kxAuthorPhotoCache !== 'undefined') kxAuthorPhotoCache.delete(currentUser.uid);

        // Also update Firebase Auth profile (this makes it persist)
        const authUpdateData = {
            displayName: profileData.displayName
        };
        if (profileData.photoURL) {
            authUpdateData.photoURL = profileData.photoURL;
        }
        await currentUser.updateProfile(authUpdateData);

        // Update local UI
        document.getElementById('profile-name').textContent = profileData.displayName;
        document.getElementById('profile-bio').textContent = profileData.bio || '';

        // Update location if exists
        const locationEl = document.getElementById('profile-location');
        if (locationEl && profileData.location) {
            locationEl.textContent = profileData.location;
        }

        // Update profile avatar if photo changed
        if (profileData.photoURL) {
            const profileAvatar = document.getElementById('profile-avatar');
            if (profileAvatar) profileAvatar.src = profileData.photoURL;

            // Update all other instances of the user's avatar on the page
            const navAvatar = document.querySelector('.nav-avatar-img');
            if (navAvatar) navAvatar.src = profileData.photoURL;
        }

        // El compositor del feed ("¿Qué quieres compartir?") y su copia local para el arranque
        if (typeof updateFeedComposer === 'function') updateFeedComposer(currentUser);

        // Update header name if exists
        const headerName = document.getElementById('user-name');
        if (headerName) headerName.textContent = profileData.displayName;

        return true;
    } catch (error) {
        console.error('Error updating profile:', error);
        showToast('Error al actualizar perfil', 'error');
        return false;
    }
}

// Debounce helper
function debounce(func, wait) {
    let timeout;
    return function executedFunction(...args) {
        const later = () => {
            clearTimeout(timeout);
            func(...args);
        };
        clearTimeout(timeout);
        timeout = setTimeout(later, wait);
    };
}

// Helper to ensure school data is loaded for sector lookup
async function ensureSchoolDataLoaded(schoolId) {
    // Normalize school ID (simple version)
    const normalizedId = schoolId.toLowerCase().replace(/ /g, '');
    // Map known names to IDs if needed, or just use normalized
    // For now, we assume 'valeria' and 'sanmartin' are the keys
    let key = normalizedId;
    if (normalizedId.includes('valeria')) key = 'valeria';
    else if (normalizedId.includes('sanmartin') || normalizedId.includes('valdeiglesias')) key = 'sanmartin';

    const globalVarName = `${key}_vias`;

    // If already loaded, return
    if (window[globalVarName]) return;

    // Check if we have paths for this school
    if (!window.SCHOOL_PATHS || !window.SCHOOL_PATHS[key]) {
        console.warn(`No paths found for school: ${schoolId} (key: ${key})`);
        return;
    }

    try {
        const paths = window.SCHOOL_PATHS[key];
        const url = `${paths.folder}/${paths.vias}`;

        const response = await fetch(url);
        if (!response.ok) throw new Error(`HTTP error! status: ${response.status}`);

        const data = await response.json();
        window[globalVarName] = data;
    } catch (error) {
        console.error(`Error loading school data for ${schoolId}:`, error);
    }
}

// Show My Routes modal (with tabs)
async function showMyRoutes() {
    if (!currentUser) return;

    const modal = document.getElementById('my-routes-modal');
    const listContainer = document.getElementById('my-routes-list');
    const userDropdown = document.getElementById('user-dropdown');

    // Close dropdown
    if (userDropdown) userDropdown.classList.add('hidden');

    modal.classList.remove('hidden');

    // Switch to routes tab and load data
    switchTab('routes');

    listContainer.innerHTML = '<div class="loading-spinner">Cargando tus encadenes...</div>';

    try {
        const ascents = await getUserAscents(currentUser.uid);

        // Identify unique schools to load data for
        const schools = [...new Set(ascents.map(a => a.schoolId || a.schoolName || ''))].filter(s => s);

        // Load data for all schools in parallel
        await Promise.all(schools.map(school => ensureSchoolDataLoaded(school)));

        renderAscentsList(ascents);
    } catch (error) {
        console.error('Error loading ascents:', error);
        listContainer.innerHTML = '<div class="error-message">Error al cargar tus vías</div>';
    }
}

// Render ascents list
function renderAscentsList(ascents) {
    const listContainer = document.getElementById('my-routes-list');

    if (!ascents || ascents.length === 0) {
        listContainer.innerHTML = `
      <div class="empty-state">
        <span class="empty-state-icon">🧗‍♂️</span>
        <h3>Aún no has registrado vías</h3>
        <p>¡Sal a escalar y registra tus encadenes!</p>
      </div>
    `;
        return;
    }

    // Enrich ascents with sector data if missing
    ascents.forEach(ascent => {
        if (!ascent.sector) {
            const schoolId = ascent.schoolId || ascent.schoolName || '';
            const normalizedId = schoolId.toLowerCase().replace(/ /g, '');
            let key = normalizedId;
            if (normalizedId.includes('valeria')) key = 'valeria';
            else if (normalizedId.includes('sanmartin') || normalizedId.includes('valdeiglesias')) key = 'sanmartin';

            const globalVarName = `${key}_vias`;
            const geoJson = window[globalVarName];

            if (geoJson && geoJson.features) {
                // Find feature by name
                const feature = geoJson.features.find(f => {
                    const p = f.properties;
                    const name = p.nombre || p.Nombre || p.name;
                    return name && name.toLowerCase() === ascent.routeName.toLowerCase();
                });

                if (feature && feature.properties) {
                    ascent.sector = feature.properties.sector || feature.properties.Sector || 'Sin sector';
                }
            }
        }
    });

    // Group by school, then by sector
    const grouped = {};
    ascents.forEach(ascent => {
        const school = ascent.schoolName || 'Sin escuela';
        const sector = ascent.sector || 'Sin sector';

        if (!grouped[school]) {
            grouped[school] = {};
        }
        if (!grouped[school][sector]) {
            grouped[school][sector] = [];
        }
        grouped[school][sector].push(ascent);
    });

    // Sort ascents within each sector by date (newest first)
    Object.keys(grouped).forEach(school => {
        Object.keys(grouped[school]).forEach(sector => {
            grouped[school][sector].sort((a, b) => new Date(b.date) - new Date(a.date));
        });
    });

    const styleIcons = {
        'redpoint': '🔴',
        'onsight': '👁️',
        'flash': '⚡',
        'toprope': '🧗',
        'project': '🚧'
    };

    // Generate HTML
    let html = '';

    Object.keys(grouped).sort().forEach(school => {
        const schoolCount = Object.values(grouped[school]).flat().length;

        html += `
            <div class="school-group">
                <div class="school-header" data-school="${school}">
                    <div class="school-header-left">
                        <span class="expand-icon">▶</span>
                        <h3>🏔️ ${school}</h3>
                    </div>
                    <span class="school-count">${schoolCount} vía${schoolCount !== 1 ? 's' : ''}</span>
                </div>
                <div class="school-content">
        `;

        Object.keys(grouped[school]).sort().forEach(sector => {
            const routes = grouped[school][sector];

            // Group routes by routeId (fallback to routeName for old data)
            const routesByName = {};
            routes.forEach(ascent => {
                const groupKey = ascent.routeId || ascent.routeName;
                if (!routesByName[groupKey]) {
                    routesByName[groupKey] = [];
                }
                routesByName[groupKey].push(ascent);
            });

            html += `
                <div class="sector-group">
                    <div class="sector-header" data-sector="${sector}">
                        <div class="sector-header-left">
                            <span class="expand-icon">▶</span>
                            <h4>📍 ${sector}</h4>
                        </div>
                        <span class="sector-count">${routes.length} vía${routes.length !== 1 ? 's' : ''}</span>
                    </div>
                    <div class="sector-content">
            `;

            // Sort unique routes by most recent date
            Object.entries(routesByName).sort((a, b) => {
                const latestA = Math.max(...a[1].map(r => new Date(r.date)));
                const latestB = Math.max(...b[1].map(r => new Date(r.date)));
                return latestB - latestA;
            }).forEach(([groupKey, ascents]) => {
                const count = ascents.length;
                const latestAscent = ascents.reduce((a, b) =>
                    new Date(a.date) > new Date(b.date) ? a : b
                );
                const grade = latestAscent.grade;
                const routeName = latestAscent.routeName; // Display name from ascent data

                // Get best style (priority: onsight > flash > redpoint > toprope)
                const stylePriority = { 'onsight': 4, 'flash': 3, 'redpoint': 2, 'toprope': 1, 'project': 0 };
                const bestAscent = ascents.reduce((a, b) =>
                    (stylePriority[a.style] || 0) > (stylePriority[b.style] || 0) ? a : b
                );

                // Get average rating
                const ratingsSum = ascents.reduce((sum, a) => sum + (a.rating || 0), 0);
                const avgRating = Math.round(ratingsSum / ascents.length);

                html += `
                    <div class="route-card compact" data-route-id="${groupKey}" data-route-name="${routeName}">
                        <div class="route-card-main">
                            <div class="route-card-header">
                                <span class="route-card-title">
                                    ${routeName} <span class="route-card-grade-inline">${grade}</span>
                                    ${count > 1 ? `<span class="repeat-badge">×${count}</span>` : ''}
                                </span>
                            </div>
                            <div class="route-card-details">
                                <span class="route-card-style">${styleIcons[bestAscent.style] || '🧗'} ${bestAscent.style}</span>
                                <span class="route-card-date">${new Date(latestAscent.date).toLocaleDateString()}</span>
                                ${avgRating > 0 ? `<span class="route-card-rating-inline">${'★'.repeat(avgRating)}</span>` : ''}
                            </div>
                        </div>
                        <div class="route-card-actions">
                            <button class="view-ascents-btn" data-route-id="${groupKey}" data-count="${count}">
                                👁️ Ver ${count > 1 ? 'todos' : 'detalles'}
                            </button>
                        </div>
                    </div>
                `;
            });

            html += `
                    </div>
                </div>
            `;
        });

        html += `
                </div>
            </div>
        `;
    });

    listContainer.innerHTML = html;

    // Attach event listeners to school headers
    document.querySelectorAll('.school-header').forEach(header => {
        header.addEventListener('click', () => {
            const schoolGroup = header.parentElement;
            const schoolContent = schoolGroup.querySelector('.school-content');
            const expandIcon = header.querySelector('.expand-icon');

            if (schoolContent.classList.contains('expanded')) {
                schoolContent.classList.remove('expanded');
                expandIcon.textContent = '▶';
            } else {
                schoolContent.classList.add('expanded');
                expandIcon.textContent = '▼';
            }
        });
    });

    // Attach event listeners to sector headers
    document.querySelectorAll('.sector-header').forEach(header => {
        header.addEventListener('click', (e) => {
            e.stopPropagation(); // Prevent triggering school header
            const sectorGroup = header.parentElement;
            const sectorContent = sectorGroup.querySelector('.sector-content');
            const expandIcon = header.querySelector('.expand-icon');

            if (sectorContent.classList.contains('expanded')) {
                sectorContent.classList.remove('expanded');
                expandIcon.textContent = '▶';
            } else {
                sectorContent.classList.add('expanded');
                expandIcon.textContent = '▼';
            }
        });
    });

    // Attach event listeners to view-ascents buttons
    document.querySelectorAll('.view-ascents-btn').forEach(btn => {
        btn.addEventListener('click', (e) => {
            e.stopPropagation();
            const groupKey = btn.dataset.routeId;
            // Find all ascents for this route (match by routeId, fallback to routeName for old data)
            const routeAscents = ascents.filter(a => (a.routeId || a.routeName) === groupKey);
            showRouteDetailsModal(routeAscents);
        });
    });

    // Attach event listeners to delete buttons (if any remain)
    document.querySelectorAll('.delete-ascent-btn').forEach(btn => {
        btn.addEventListener('click', async () => {
            const ascentId = btn.dataset.id;
            const ascent = ascents.find(a => a.id === ascentId);
            const confirmed = await showConfirm('¿Seguro que quieres eliminar este ascenso?', 'Eliminar ascenso');
            if (confirmed) {
                const success = await deleteAscent(ascentId, ascent?.schoolId, ascent?.routeId || ascent?.routeName);
                if (success) {
                    showMyRoutes(); // Reload list
                }
            }
        });
    });

    // Attach event listeners to edit buttons (if any remain)
    document.querySelectorAll('.edit-ascent-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            const ascentId = btn.dataset.id;
            const ascent = ascents.find(a => a.id === ascentId);
            if (ascent) {
                openEditAscentModal(ascent);
            }
        });
    });

    // Render statistics chart
    renderAscentsStats(ascents);
}

// Show detailed modal for a specific route's ascents
function showRouteDetailsModal(routeAscents) {
    const styleIcons = {
        'redpoint': '🔴',
        'onsight': '👁️',
        'flash': '⚡',
        'toprope': '🧗',
        'project': '🚧'
    };

    if (!routeAscents || routeAscents.length === 0) return;

    const routeName = routeAscents[0].routeName;
    const grade = routeAscents[0].grade;

    // Sort by date (newest first)
    routeAscents.sort((a, b) => new Date(b.date) - new Date(a.date));

    const detailsHtml = routeAscents.map((ascent, index) => `
        <div style="border-bottom: 1px solid #eee; padding: 12px 0; ${index === 0 ? 'border-top: 1px solid #eee;' : ''}">
            <div style="display: flex; justify-content: space-between; margin-bottom: 6px;">
                <span><strong>#${routeAscents.length - index}</strong> - ${new Date(ascent.date).toLocaleDateString()}</span>
                <span>${styleIcons[ascent.style] || '🧗'} ${ascent.style}</span>
            </div>
            ${ascent.sector ? `<div style="font-size: 13px; color: #666;">📍 ${ascent.sector}</div>` : ''}
            ${ascent.tries ? `<div style="font-size: 13px; color: #666;">Intentos: ${ascent.tries}</div>` : ''}
            ${ascent.rating ? `<div style="font-size: 13px;">Rating: ${'★'.repeat(ascent.rating)}${'☆'.repeat(5 - ascent.rating)}</div>` : ''}
            ${ascent.notes ? `<div style="font-size: 13px; font-style: italic; margin-top: 4px;">"${ascent.notes}"</div>` : ''}
            <div style="margin-top: 8px; display: flex; gap: 8px;">
                <button class="edit-ascent-detail-btn" data-id="${ascent.id}" style="background: #1a73e8; color: white; border: none; padding: 4px 12px; border-radius: 4px; font-size: 12px; cursor: pointer;">✏️ Editar</button>
                <button class="delete-ascent-detail-btn" data-id="${ascent.id}" style="background: #f44336; color: white; border: none; padding: 4px 12px; border-radius: 4px; font-size: 12px; cursor: pointer;">🗑️ Eliminar</button>
            </div>
        </div>
    `).join('');

    const modal = document.createElement('div');
    modal.className = 'modal';
    modal.style.display = 'flex';
    modal.innerHTML = `
        <div class="modal-content" style="max-width: 500px; max-height: 80vh; overflow-y: auto;">
            <div class="modal-header">
                <h3>${routeName} <span style="color: #666;">${grade}</span></h3>
                <button class="close-btn" id="close-route-details">×</button>
            </div>
            <div style="padding: 0 20px 20px;">
                <div style="margin-bottom: 12px; padding: 8px; background: #e3f2fd; border-radius: 6px;">
                    <strong>${routeAscents.length}</strong> ascenso${routeAscents.length !== 1 ? 's' : ''} registrado${routeAscents.length !== 1 ? 's' : ''}
                </div>
                ${detailsHtml}
            </div>
        </div>
    `;

    document.body.appendChild(modal);

    // Close button
    document.getElementById('close-route-details').addEventListener('click', () => {
        modal.remove();
    });

    // Click outside to close
    modal.addEventListener('click', (e) => {
        if (e.target === modal) {
            modal.remove();
        }
    });

    // Edit buttons
    modal.querySelectorAll('.edit-ascent-detail-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            const ascentId = btn.dataset.id;
            const ascent = routeAscents.find(a => a.id === ascentId);
            if (ascent) {
                modal.remove();
                openEditAscentModal(ascent);
            }
        });
    });

    // Delete buttons
    modal.querySelectorAll('.delete-ascent-detail-btn').forEach(btn => {
        btn.addEventListener('click', async () => {
            const ascentId = btn.dataset.id;
            const ascent = routeAscents.find(a => a.id === ascentId);
            const confirmed = await showConfirm('¿Eliminar este ascenso?', 'Eliminar');
            if (confirmed) {
                const success = await deleteAscent(ascentId, ascent?.schoolId, ascent?.routeId || ascent?.routeName);
                if (success) {
                    modal.remove();
                    showMyRoutes(); // Reload main list
                }
            }
        });
    });
}

// Render ascents statistics chart
function renderAscentsStats(ascents) {
    const statsContainer = document.getElementById('routes-stats');
    if (!statsContainer) return;

    // Count ascents by grade
    const gradeCount = {};
    ascents.forEach(ascent => {
        const grade = ascent.grade;
        gradeCount[grade] = (gradeCount[grade] || 0) + 1;
    });

    // Get grade order (use same order as map markers)
    const GRADE_ORDER = [
        "5a", "5b", "5c", "5c+",
        "6a", "6a+", "6b", "6b+", "6c", "6c+",
        "7a", "7a+", "7b", "7b+", "7c", "7c+",
        "8a", "8a+", "8b", "8b+", "9a"
    ];

    const GRADE_COLORS = {
        "5a": "#d7ffafff",
        "5b": "#9fde61ff",
        "5c": "#46923aff",
        "5c+": "#46923aff",
        "6a": "#fff48dff",
        "6a+": "#fff48dff",
        "6b": "#ede74bff",
        "6b+": "#ede74bff",
        "6c": "#ff9f40ff",
        "6c+": "#ff9f40ff",
        "7a": "#ff6600ff",
        "7a+": "#ff6600ff",
        "7b": "#ff0000ff",
        "7b+": "#ff0000ff",
        "7c": "#db0000ff",
        "7c+": "#db0000ff",
        "8a": "#ff00ddff",
        "8a+": "#ff00ddff",
        "8b": "#9d00ffff",
        "8b+": "#9d00ffff",
        "9a": "#000000ff"
    };

    // Filter and sort grades
    const sortedGrades = Object.keys(gradeCount).sort((a, b) => {
        const indexA = GRADE_ORDER.indexOf(a);
        const indexB = GRADE_ORDER.indexOf(b);
        return indexA - indexB;
    });

    if (sortedGrades.length === 0) {
        statsContainer.innerHTML = '';
        return;
    }

    // Calculate max count for scaling
    const maxCount = Math.max(...Object.values(gradeCount));
    const maxHeight = 120; // Maximum bar height in pixels

    // Generate bars HTML
    const barsHtml = sortedGrades.map(grade => {
        const count = gradeCount[grade];
        const height = (count / maxCount) * maxHeight;
        const color = GRADE_COLORS[grade] || "#999";
        const percentage = ((count / ascents.length) * 100).toFixed(0);

        return `
            <div class="grade-bar" data-grade="${grade}">
                <div class="grade-tooltip">
                    <span class="grade-tooltip-grade" style="background:${color};">${grade}</span>
                    <span class="grade-tooltip-count">${count} vía${count !== 1 ? 's' : ''} (${percentage}%)</span>
                </div>
                <div class="grade-bar-inner" style="height:${height}px; background:${color};"></div>
            </div>
        `;
    }).join('');

    statsContainer.innerHTML = `
        <div class="ascents-stats-header">
            <h4>📊 Resumen de tus vías</h4>
            <div class="ascents-stats-summary">
                <span><strong>${ascents.length}</strong> vías totales</span>
                <span><strong>${sortedGrades.length}</strong> grados diferentes</span>
            </div>
        </div>
        <div class="school-grade-chart">
            <div class="school-grade-chart-bars">
                ${barsHtml}
            </div>
        </div>
    `;
}

/**
 * Compare two climbing grades (helper function if not available globally)
 */
function compareGradesLocal(gradeA, gradeB) {
    // El orden común vive en map-ui.js; esta versión solo queda como respaldo si no se ha cargado
    if (typeof kxCompareGrades === 'function') return kxCompareGrades(gradeA, gradeB);
    const parseGrade = (grade) => {
        const match = grade.match(/(\d+)([a-c])?(\+)?/);
        if (!match) return { num: 0, letter: '', plus: false };
        return {
            num: parseInt(match[1]),
            letter: match[2] || '',
            plus: !!match[3]
        };
    };

    const a = parseGrade(gradeA);
    const b = parseGrade(gradeB);

    if (a.num !== b.num) return a.num - b.num;
    if (a.letter !== b.letter) return a.letter.localeCompare(b.letter);
    if (a.plus !== b.plus) return a.plus ? 1 : -1; // '+' comes after non-'+'
    return 0;
}

/**
 * Calculate climbing statistics from ascents array
 * Returns object with totalAscents, maxGrade, zonesVisited
 */
function calculateClimbingStats(ascents) {
    if (!ascents || ascents.length === 0) {
        return {
            totalAscents: 0,
            maxGrade: '-',
            zonesVisited: 0
        };
    }

    // Calculate max grade using compareGrades function if available
    let maxGrade = '-';
    if (ascents.length > 0) {
        const grades = ascents
            .map(a => a.grade)
            .filter(g => g && g.trim() !== '');
        
        if (grades.length > 0) {
            // Use compareGrades if available (from maplibre-map.js), otherwise use local version
            const compareFunc = typeof compareGrades === 'function' ? compareGrades : compareGradesLocal;
            maxGrade = grades.sort(compareFunc).reverse()[0];
        }
    }

    // Calculate unique zones/schools visited
    const zones = new Set(
        ascents
            .map(a => a.schoolName)
            .filter(z => z && z.trim() !== '')
    );

    return {
        totalAscents: ascents.length,
        maxGrade: maxGrade,
        zonesVisited: zones.size
    };
}

/**
 * Render climbing statistics in public profile modal
 * @param {Array} ascents - Array of ascent objects
 */
function renderPublicProfileClimbingStats(ascents) {
    const container = document.getElementById('pp-climbing-stats');
    if (!container) return;

    const stats = calculateClimbingStats(ascents);

    container.innerHTML = `
        <div class="profile-card-ig">
            <div class="profile-card-header-ig">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                    <polyline points="22 12 18 12 15 21 9 3 6 12 2 12"></polyline>
                </svg>
                <span style="color: #2d2d2d;">Estadísticas de escalada</span>
            </div>
            <div class="profile-climbing-grid-ig">
                <div class="climbing-metric-ig">
                    <div class="climbing-metric-icon-ig">
                        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"
                            stroke-linecap="round" stroke-linejoin="round">
                            <path d="m8 3 4 8 5-5 5 15H2L8 3z" />
                        </svg>
                    </div>
                    <div class="climbing-metric-value-ig" style="color: #2d2d2d;">${stats.totalAscents}</div>
                    <div class="climbing-metric-label-ig">Ascensiones</div>
                </div>
                <div class="climbing-metric-ig">
                    <div class="climbing-metric-icon-ig">
                        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"
                            stroke-linecap="round" stroke-linejoin="round">
                            <path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z" />
                            <line x1="4" x2="4" y1="22" y2="15" />
                        </svg>
                    </div>
                    <div class="climbing-metric-value-ig" style="color: #2d2d2d;">${stats.maxGrade}</div>
                    <div class="climbing-metric-label-ig">Grado máximo</div>
                </div>
                <div class="climbing-metric-ig">
                    <div class="climbing-metric-icon-ig">
                        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"
                            stroke-linecap="round" stroke-linejoin="round">
                            <path d="M15 2H9a5 5 0 0 0-5 5v10a5 5 0 0 0 5 5h6a4 4 0 0 0 4-4V6a4 4 0 0 0-4-4z" />
                            <line x1="14" y1="6" x2="14" y2="18" />
                        </svg>
                    </div>
                    <div class="climbing-metric-value-ig" style="color: #2d2d2d;">${stats.zonesVisited}</div>
                    <div class="climbing-metric-label-ig">Escuelas visitadas</div>
                </div>
            </div>
        </div>
    `;
}

// Expose functions globally for use in app_3.js
window.renderPublicProfileClimbingStats = renderPublicProfileClimbingStats;
window.getUserAscentsByUserId = getUserAscentsByUserId;

// Show Favorites (now opens modal on Favorites tab)
async function showFavorites() {
    if (!currentUser) return;

    const modal = document.getElementById('my-routes-modal'); // Use same modal
    const userDropdown = document.getElementById('user-dropdown');

    // Close dropdown
    if (userDropdown) userDropdown.classList.add('hidden');

    modal.classList.remove('hidden');

    // Switch to favorites tab
    switchTab('favorites');
}

// Render favorites list
async function renderFavoritesList() {
    const listContainer = document.getElementById('favorites-list');

    if (!currentUser) {
        listContainer.innerHTML = '<div class="empty-state"><p>Inicia sesión para ver tus favoritos</p></div>';
        return;
    }

    const favoritesData = getFavorites();
    const hasAny = favoritesData.routes.length > 0 || favoritesData.schools.length > 0 || favoritesData.sectors.length > 0;

    if (!hasAny) {
        listContainer.innerHTML = `
            <div class="empty-state">
                <span class="empty-state-icon">❤️</span>
                <h3>Aún no tienes favoritos</h3>
                <p>Añade vías, escuelas o sectores a tus favoritos para acceder a ellos rápidamente</p>
            </div>
        `;
        return;
    }

    let html = '<div class="favorites-container">';

    // Routes
    if (favoritesData.routes.length > 0) {
        html += '<div class="favorites-section"><h4>🧗 Vías</h4><div class="favorites-items">';
        favoritesData.routes.forEach(fav => {
            html += `
                <div class="favorite-item" data-type="route" data-id="${fav.id}">
                    <span class="favorite-name">${fav.id}</span>
                    <button class="remove-favorite-btn" data-type="route" data-id="${fav.id}">×</button>
                </div>
            `;
        });
        html += '</div></div>';
    }

    // Schools
    if (favoritesData.schools.length > 0) {
        html += '<div class="favorites-section"><h4>🅿️ Escuelas</h4><div class="favorites-items">';
        favoritesData.schools.forEach(fav => {
            html += `
                <div class="favorite-item" data-type="school" data-id="${fav.id}">
                    <span class="favorite-name">${fav.id}</span>
                    <button class="remove-favorite-btn" data-type="school" data-id="${fav.id}">×</button>
                </div>
            `;
        });
        html += '</div></div>';
    }

    // Sectors
    if (favoritesData.sectors.length > 0) {
        html += '<div class="favorites-section"><h4>📐 Sectores</h4><div class="favorites-items">';
        favoritesData.sectors.forEach(fav => {
            html += `
                <div class="favorite-item" data-type="sector" data-id="${fav.id}">
                    <span class="favorite-name">${fav.id}</span>
                    <button class="remove-favorite-btn" data-type="sector" data-id="${fav.id}">×</button>
                </div>
            `;
        });
        html += '</div></div>';
    }

    html += '</div>';
    listContainer.innerHTML = html;

    // Attach event listeners to remove buttons
    document.querySelectorAll('.remove-favorite-btn').forEach(btn => {
        btn.addEventListener('click', async (e) => {
            e.stopPropagation();
            const type = btn.dataset.type;
            const id = btn.dataset.id;
            await toggleFavorite(type, id);
            renderFavoritesList(); // Reload list
        });
    });

    // Attach click listeners to favorite items (to navigate to them)
    document.querySelectorAll('.favorite-item').forEach(item => {
        item.addEventListener('click', () => {
            const type = item.dataset.type;
            const id = item.dataset.id;
            navigateToFavorite(type, id);
        });
    });
}

// Navigate to a favorite item on the map
function navigateToFavorite(type, id) {
    // Close the modal
    const modal = document.getElementById('my-routes-modal');
    if (modal) modal.classList.add('hidden');

    // Navigate based on type
    if (type === 'route') {
        showToast(`Buscando vía: ${id}`, 'info');
        // TODO: Implement route navigation
    } else if (type === 'school') {
        showToast(`Buscando escuela: ${id}`, 'info');
        // TODO: Implement school navigation
    } else if (type === 'sector') {
        showToast(`Buscando sector: ${id}`, 'info');
        // TODO: Implement sector navigation
    }
}

// ==================== COMMENTS SYSTEM ====================

// Open comments modal
async function openCommentsModal(schoolId, routeId, routeName) {
    const modal = document.getElementById('comments-modal');
    const listContainer = document.getElementById('comments-list');
    const form = document.getElementById('comment-form');
    const userPhoto = document.getElementById('comment-user-photo');
    const modalTitle = document.getElementById('comments-modal-title');

    // Set modal title (display routeName for user)
    if (modalTitle) modalTitle.textContent = 'Comentarios';
    const modalSub = document.getElementById('comments-modal-subtitle');
    if (modalSub) modalSub.textContent = routeName ? `Vía ${routeName}` : '';

    // Set current user photo if available
    if (currentUser && currentUser.photoURL) {
        userPhoto.src = currentUser.photoURL;
        userPhoto.classList.remove('hidden');
    } else {
        userPhoto.classList.add('hidden');
    }

    modal.classList.remove('hidden');
    listContainer.innerHTML = '<div class="kx-cm-state" role="status">Cargando comentarios…</div>';
    const input = document.getElementById('comment-input');
    if (input) input.value = '';
    const sendBtn = document.getElementById('send-comment-btn');
    if (sendBtn) sendBtn.disabled = true;

    // Store context in form
    form.dataset.schoolId = schoolId;
    form.dataset.routeId = routeId;
    form.dataset.routeName = routeName;

    // Load comments using routeId
    const commentRouteId = `${schoolId}_${routeId}`;
    await loadComments(commentRouteId);
}

// Load comments from Firestore
async function loadComments(routeId) {
    const listContainer = document.getElementById('comments-list');

    try {
        const commentsRef = db.collection('comments')
            .where('routeId', '==', routeId);

        // Escuela descargada: sin conexión se leen los comentarios guardados
        const snapshot = await kxGetQuery(commentsRef, `q/comments/${routeId}`);

        if (snapshot.empty) {
            listContainer.innerHTML = `<div class="kx-cm-empty">
                <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 11.5a8.4 8.4 0 0 1-9 8.4 8.6 8.6 0 0 1-3.8-.9L3 20.5l1.5-4.6A8.4 8.4 0 1 1 21 11.5z"/></svg>
                <p class="kx-cm-empty-title">Aún no hay comentarios</p>
                <p class="kx-cm-empty-text">Comparte la beta, el estado de la roca o cualquier aviso útil para quien venga detrás.</p>
            </div>`;
            return;
        }

        const comments = [];
        snapshot.forEach(doc => {
            comments.push({ id: doc.id, ...doc.data() });
        });

        // Sort in memory (oldest first)
        comments.sort((a, b) => {
            const dateA = a.createdAt ? a.createdAt.toDate() : new Date(0);
            const dateB = b.createdAt ? b.createdAt.toDate() : new Date(0);
            return dateA - dateB;
        });

        renderComments(comments);

        // Scroll to bottom
        listContainer.scrollTop = listContainer.scrollHeight;

    } catch (error) {
        console.error('Error loading comments:', error);
        listContainer.innerHTML = '<div class="kx-cm-state is-error" role="alert">No se han podido cargar los comentarios</div>';
    }
}

// Render comments list
function renderComments(comments) {
    const listContainer = document.getElementById('comments-list');

    const html = comments.map(comment => {
        const isOwn = currentUser && comment.userId === currentUser.uid;
        const date = comment.createdAt
            ? comment.createdAt.toDate().toLocaleDateString('es-ES', { day: 'numeric', month: 'short', year: 'numeric' })
            : 'Ahora';
        const photoUrl = escapeHtml(comment.userPhoto || 'https://ui-avatars.com/api/?name=U&background=DCE9DF&color=153E35&size=32').replace(/"/g, '&quot;');
        const userName = escapeHtml(comment.userName || 'Usuario');

        const deleteBtn = isOwn
            ? `<button type="button" class="delete-comment-btn" data-id="${escapeHtml(comment.id)}" aria-label="Eliminar comentario"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12M9 7V4h6v3"/></svg></button>`
            : '';

        return `
            <div class="comment-item ${isOwn ? 'own-comment' : ''}">
                <img src="${photoUrl}" alt="" class="comment-avatar" loading="lazy">
                <div class="comment-content">
                    <div class="comment-header">
                        <span class="comment-author">${isOwn ? 'Tú' : userName}</span>
                        <span class="comment-date">${date}</span>
                        ${deleteBtn}
                    </div>
                    <div class="comment-text">${typeof renderTextWithMentions === 'function' ? renderTextWithMentions(comment.text, comment.mentions) : escapeHtml(comment.text)}</div>
                </div>
            </div>
        `;
    }).join('');

    listContainer.innerHTML = html;

    // Attach delete listeners
    listContainer.querySelectorAll('.delete-comment-btn').forEach(btn => {
        btn.addEventListener('click', async () => {
            const confirmed = await showConfirm('¿Estás seguro de que quieres eliminar este comentario?', 'Eliminar Comentario');
            if (confirmed) {
                await deleteComment(btn.dataset.id);
                // Reload comments
                const form = document.getElementById('comment-form');
                const commentRouteId = `${form.dataset.schoolId}_${form.dataset.routeId}`;
                loadComments(commentRouteId);
            }
        });
    });
}

// Post a new comment
async function postComment(text) {
    if (!currentUser) {
        showToast('Inicia sesión para comentar', 'info');
        return;
    }

    const form = document.getElementById('comment-form');
    if (form.dataset.posting === 'true') return; // Enter repetido o doble toque: un solo comentario
    const schoolId = form.dataset.schoolId;
    const routeId = `${schoolId}_${form.dataset.routeId}`;
    const sendBtn = document.getElementById('send-comment-btn');
    form.dataset.posting = 'true';
    if (sendBtn) sendBtn.disabled = true;

    try {
        // Extract mentions from autocomplete
        const input = document.getElementById('comment-input');
        const mentionAC = input?._mentionAutocomplete;
        const mentions = mentionAC ? mentionAC.getMentions() : [];
        const validMentions = typeof extractMentionsFromText === 'function' ? extractMentionsFromText(text, mentions) : [];

        const commentData = {
            routeId: routeId,
            userId: currentUser.uid,
            userName: currentUser.displayName || 'Usuario',
            userPhoto: currentUser.photoURL,
            text: text,
            createdAt: firebase.firestore.FieldValue.serverTimestamp()
        };
        if (validMentions.length > 0) {
            commentData.mentions = validMentions;
        }

        await db.collection('comments').add(commentData);

        // Clear input and mentions
        input.value = '';
        document.getElementById('send-comment-btn').disabled = true;
        if (mentionAC) mentionAC.clearMentions();

        // Send mention notifications
        if (validMentions.length > 0 && typeof sendMentionNotifications === 'function') {
            sendMentionNotifications(validMentions, { type: 'comment', routeId });
        }

        // Reload comments
        await loadComments(routeId);

    } catch (error) {
        console.error('Error posting comment:', error);
        showToast('Error al publicar comentario', 'error');
    } finally {
        delete form.dataset.posting;
        const input = document.getElementById('comment-input');
        if (sendBtn) sendBtn.disabled = !(input && input.value.trim());
    }
}

// Delete comment
async function deleteComment(commentId) {
    try {
        await db.collection('comments').doc(commentId).delete();
        showToast('Comentario eliminado', 'success');
    } catch (error) {
        console.error('Error deleting comment:', error);
        showToast('Error al eliminar', 'error');
    }
}

// Helper to normalize IDs
function normalizeId(text) {
    return text.toLowerCase().replace(/[^a-z0-9]/g, '_');
}

// Helper to escape HTML
function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}
function renderProjectsList() {
    const listContainer = document.getElementById('projects-list');

    if (!currentUser) {
        listContainer.innerHTML = '<div class="empty-state"><p>Inicia sesión para ver tus proyectos</p></div>';
        return;
    }

    const projects = getProjects();

    if (projects.length === 0) {
        listContainer.innerHTML = `
            <p class="empty-message">No tienes proyectos aún. Marca vías como proyecto desde su InfoWindow.</p>
        `;
        return;
    }

    let html = '<div class="projects-container">';

    projects.forEach(project => {
        html += `
            <div class="project-item">
                <div class="project-info">
                    <span class="project-name">${project.name}</span>
                    <span class="project-grade">${project.grade}</span>
                </div>
                <button class="remove-project-btn" data-id="${project.id}">×</button>
            </div>
        `;
    });

    html += '</div>';
    listContainer.innerHTML = html;

    // Attach event listeners to remove buttons
    document.querySelectorAll('.remove-project-btn').forEach(btn => {
        btn.addEventListener('click', async (e) => {
            e.stopPropagation();
            const id = btn.dataset.id;
            await toggleProject(id, id); // Will remove it
            renderProjectsList(); // Reload list
        });
    });
}

// Initialize event listeners
document.addEventListener('DOMContentLoaded', () => {
    // Close modal button
    const closeBtn = document.getElementById('close-ascent-modal');
    if (closeBtn) {
        closeBtn.addEventListener('click', closeAscentModal);
    }

    // Style dropdown toggle
    const styleDropdown = document.querySelector('.style-dropdown');
    const styleToggle = document.getElementById('style-dropdown-toggle');
    const styleMenu = document.getElementById('style-dropdown-menu');

    if (styleToggle) {
        styleToggle.addEventListener('click', (e) => {
            e.stopPropagation();
            styleDropdown.classList.toggle('open');
            // Dentro del modal con scroll: si el menú queda por debajo, se desplaza para verlo entero
            if (styleDropdown.classList.contains('open') && styleMenu) {
                requestAnimationFrame(() => styleMenu.scrollIntoView({ block: 'nearest', behavior: 'smooth' }));
            }
        });
    }

    // Style dropdown option selection
    document.querySelectorAll('.style-dropdown-menu .style-option').forEach(option => {
        option.addEventListener('click', (e) => {
            e.stopPropagation();
            document.querySelectorAll('.style-dropdown-menu .style-option').forEach(o => o.classList.remove('selected'));
            option.classList.add('selected');
            document.getElementById('ascent-style').value = option.dataset.value;

            // Update toggle display
            const icon = option.dataset.value;
            const text = option.querySelector('.style-text').innerHTML;
            styleToggle.querySelector('.style-icon').dataset.style = icon;
            styleToggle.querySelector('.style-dropdown-label').innerHTML = text;

            // Close dropdown
            styleDropdown.classList.remove('open');
        });
    });

    // Close dropdown when clicking outside
    document.addEventListener('click', () => {
        if (styleDropdown) styleDropdown.classList.remove('open');
    });

    // Close My Routes modal
    const closeRoutesBtn = document.getElementById('close-my-routes-modal');
    if (closeRoutesBtn) {
        closeRoutesBtn.addEventListener('click', () => {
            document.getElementById('my-routes-modal').classList.add('hidden');
        });
    }

    // My Routes button
    const myRoutesBtn = document.getElementById('my-routes-btn');
    if (myRoutesBtn) {
        myRoutesBtn.addEventListener('click', showMyRoutes);
    }

    // My Network button
    const myNetworkBtn = document.getElementById('my-network-btn');
    if (myNetworkBtn) {
        myNetworkBtn.addEventListener('click', showNetwork);
    }

    // Close Network modal
    const closeNetworkBtn = document.getElementById('close-network-modal');
    const networkModal = document.getElementById('network-modal');
    if (closeNetworkBtn) {
        closeNetworkBtn.addEventListener('click', () => {
            networkModal.classList.add('hidden');
        });
    }
    if (networkModal) {
        networkModal.addEventListener('click', (e) => {
            if (e.target === networkModal) {
                networkModal.classList.add('hidden');
            }
        });
    }

    // Initialize tab navigation
    initTabs();

    // Close modal on outside click
    const modal = document.getElementById('ascent-modal');
    if (modal) {
        modal.addEventListener('click', (e) => {
            if (e.target === modal) {
                closeAscentModal();
            }
        });
    }

    const routesModal = document.getElementById('my-routes-modal');
    if (routesModal) {
        routesModal.addEventListener('click', (e) => {
            if (e.target === routesModal) {
                routesModal.classList.add('hidden');
            }
        });
    }

    // Comments Modal Listeners
    const commentsModal = document.getElementById('comments-modal');
    const closeCommentsBtn = document.getElementById('close-comments-modal');
    const commentForm = document.getElementById('comment-form');
    const commentInput = document.getElementById('comment-input');
    const sendCommentBtn = document.getElementById('send-comment-btn');

    if (closeCommentsBtn) {
        closeCommentsBtn.addEventListener('click', () => {
            commentsModal.classList.add('hidden');
        });
    }

    if (commentsModal) {
        commentsModal.addEventListener('click', (e) => {
            if (e.target === commentsModal) {
                commentsModal.classList.add('hidden');
            }
        });
    }

    if (commentInput) {
        commentInput.addEventListener('input', (e) => {
            sendCommentBtn.disabled = !e.target.value.trim();
        });
        // Attach mention autocomplete
        if (typeof MentionAutocomplete !== 'undefined' && !commentInput._mentionAutocomplete) {
            new MentionAutocomplete(commentInput);
        }
    }

    if (commentForm) {
        commentForm.addEventListener('submit', (e) => {
            e.preventDefault();
            const text = commentInput.value.trim();
            if (text) {
                postComment(text);
            }
        });
    }

    // Form submission
    const form = document.getElementById('ascent-form');
    if (form) {
        form.addEventListener('submit', async (e) => {
            e.preventDefault();

            if (!currentUser) return;

            const submitBtn = form.querySelector('.submit-btn');
            const originalText = submitBtn.textContent;
            submitBtn.disabled = true;
            submitBtn.textContent = 'Guardando...';

            try {
                const selectedDate = document.getElementById('ascent-date').value;
                if (selectedDate && selectedDate > kxLocalISODate()) {
                    showToast('No puedes registrar vías con fecha futura', 'error');
                    submitBtn.disabled = false;
                    submitBtn.textContent = originalText;
                    return;
                }

                const isGymMode = form.dataset.gymMode === 'true';
                if (isGymMode && !document.getElementById('ascent-school-name').value.trim()) {
                    showToast('Elige un rocódromo', 'warning');
                    document.getElementById('gm-gym-trigger')?.scrollIntoView({ block: 'center', behavior: 'smooth' });
                    return;
                }
                const gmRouteName = isGymMode ? (document.getElementById('gm-route-input')?.value.trim() || '') : '';
                const ascentData = {
                    userId: currentUser.uid,
                    schoolId: document.getElementById('ascent-school-id').value,
                    schoolName: document.getElementById('ascent-school-name').value,
                    routeId: isGymMode
                        ? (gmRouteName || `gym_${Date.now()}`)
                        : (form.dataset.routeId || document.getElementById('ascent-route-name').value),
                    routeName: isGymMode
                        ? (gmRouteName || 'Vía sin nombre')
                        : document.getElementById('ascent-route-name').value,
                    grade: isGymMode
                        ? (document.getElementById('gm-grade-select')?.value || '')
                        : document.getElementById('ascent-grade').value,
                    schoolCity: document.getElementById('ascent-school-city')?.value || '',
                    climbType: document.getElementById('ascent-climb-type')?.value || 'outdoor',
                    sector: document.getElementById('ascent-sector').value,
                    date: document.getElementById('ascent-date').value,
                    style: document.getElementById('ascent-style').value,
                    tries: Math.max(1, parseInt(document.getElementById('ascent-tries').value, 10) || 1),
                    notes: document.getElementById('ascent-notes').value,
                    rating: parseInt(document.querySelector('input[name="rating"]:checked')?.value || 0),
                    timestamp: firebase.firestore.FieldValue.serverTimestamp(),
                    ...(window.KruxPartners ? KruxPartners.formExtras(form) : {})
                };

                // Check if we're in edit mode
                const isEditMode = form.dataset.editMode === 'true';
                const ascentId = form.dataset.ascentId;

                if (isEditMode && ascentId) {
                    // Update existing ascent
                    if (window.KruxPartners) ascentData.newCompanions = KruxPartners.addedSinceOpen();
                    if (!await updateAscent(ascentId, ascentData)) return; // ya avisa del error; el formulario sigue abierto
                    await kxAscentVotes.save();
                    closeAscentModal();
                    showToast('Ascenso actualizado', 'success');
                    // Reload and reopen My Routes list
                    showMyRoutes();
                } else if (isGymMode && kxGymSessionOf(form)) {
                    // Registro dentro de una sesión de rocódromo en tiempo real
                    if (!await kxSaveGymSessionAscent(form, ascentData, submitBtn)) return;
                } else {
                    // Foto del bloque con sus presas (gym-blocks.js): se sube antes que el ascenso y comparte su id
                    const withBlock = isGymMode && window.KruxGymBlocks && KruxGymBlocks.hasPending();
                    if (withBlock) {
                        submitBtn.textContent = 'Subiendo foto del bloque…';
                        try {
                            await KruxGymBlocks.beforeAscentSave(ascentData);
                        } catch (err) {
                            console.error('[Bloques] No se pudo guardar el bloque:', err);
                            if (err.code === 'kxb/offline') showToast('Sin conexión: la foto del bloque necesita cobertura', 'warning', { detail: 'Quita la foto para guardar solo el ascenso, o inténtalo con conexión.' });
                            else showToast('No se pudo subir la foto del bloque', 'error', { detail: kxFriendlyError(err) });
                            return;
                        }
                        submitBtn.textContent = 'Guardando...';
                    }
                    // Create new ascent
                    const saved = await logAscent(ascentData);
                    if (!saved) return; // ya avisa del error; el formulario sigue abierto
                    const nBlocks = withBlock ? await KruxGymBlocks.afterAscentSave() : 0;
                    const fromTag = !!form.dataset.tagNotification;
                    if (fromTag && window.KruxPartners) await KruxPartners.confirmed(form);
                    await kxAscentVotes.save();
                    closeAscentModal();
                    if (saved === 'queued') showToast('Ascenso guardado en el móvil', 'success', { detail: 'Se subirá solo cuando vuelvas a tener cobertura.' });
                    else showToast(fromTag ? 'Ascenso confirmado y añadido a tu registro' : nBlocks > 1 ? `${nBlocks} bloques guardados, cada uno con su ascenso` : withBlock ? 'Ascenso y bloque guardados' : 'Ascenso registrado', 'success');
                    if (typeof loadActivityData === 'function') loadActivityData();
                }

            } catch (error) {
                console.error('Error submitting ascent:', error);
                showToast('Error al guardar el ascenso', 'error');
            } finally {
                submitBtn.disabled = false;
                submitBtn.textContent = originalText;
            }
        });
    }
});

// ==================== MESSAGING SERVICE ====================

window.MessagingService = {
    /**
     * Get or create a conversation with another user
     * @param {string} otherUserId - The other user's ID
     * @param {object} otherUserInfo - Info about the other user (displayName, photoURL)
     * @returns {Promise<object>} - Conversation data with id
     */
    async getOrCreateConversation(otherUserId, otherUserInfo = {}) {
        const currentUser = firebase.auth().currentUser;
        if (!currentUser) throw new Error('Not authenticated');

        const participants = [currentUser.uid, otherUserId].sort();

        // Check if conversation already exists
        const existingQuery = await db.collection('conversations')
            .where('participants', '==', participants)
            .limit(1)
            .get();

        if (!existingQuery.empty) {
            const doc = existingQuery.docs[0];
            return { id: doc.id, ...doc.data() };
        }

        // Create new conversation
        const participantInfo = {
            [currentUser.uid]: {
                displayName: currentUser.displayName || 'Usuario',
                photoURL: currentUser.photoURL || ''
            },
            [otherUserId]: {
                displayName: otherUserInfo.displayName || 'Usuario',
                photoURL: otherUserInfo.photoURL || ''
            }
        };

        const newConversation = {
            participants: participants,
            participantInfo: participantInfo,
            lastMessage: '',
            lastMessageTime: firebase.firestore.FieldValue.serverTimestamp(),
            unreadCount: {
                [currentUser.uid]: 0,
                [otherUserId]: 0
            },
            createdAt: firebase.firestore.FieldValue.serverTimestamp()
        };

        // Id fijo para la pareja, creado en una transacción: si los dos escriben por primera vez a la vez
        // se usa la misma conversación (antes se creaban dos)
        const docRef = db.collection('conversations').doc(`dm_${participants.join('_')}`);
        const created = await db.runTransaction(async (tx) => {
            const snap = await tx.get(docRef);
            if (snap.exists) return { id: docRef.id, ...snap.data() };
            tx.set(docRef, newConversation);
            return { id: docRef.id, ...newConversation };
        });
        return created;
    },

    /**
     * Send a message in a conversation
     * @param {string} conversationId - The conversation ID
     * @param {string} text - Message text
     * @param {string} recipientId - The recipient's user ID
     * @param {object} [extra] - sharedPost: publicación compartida (el chat la pinta como tarjeta); preview: texto de la bandeja
     */
    async sendMessage(conversationId, text, recipientId, extra = {}) {
        const currentUser = firebase.auth().currentUser;
        if (!currentUser) throw new Error('Not authenticated');

        const message = {
            senderId: currentUser.uid,
            text: text.trim(),
            timestamp: firebase.firestore.FieldValue.serverTimestamp(),
            status: 'sent'
        };
        if (extra.sharedPost) message.sharedPost = extra.sharedPost;

        // Mensaje y datos de la conversación en el mismo lote: nunca un mensaje que no sube la bandeja ni el contador
        const convRef = db.collection('conversations').doc(conversationId);
        const batch = db.batch();
        batch.set(convRef.collection('messages').doc(), message);
        batch.update(convRef, {
            lastMessage: (extra.preview || text.trim()).substring(0, 50),
            lastMessageTime: firebase.firestore.FieldValue.serverTimestamp(),
            [`unreadCount.${recipientId}`]: firebase.firestore.FieldValue.increment(1)
        });
        await batch.commit();
    },

    /**
     * Subscribe to real-time updates for user's conversations
     * @param {function} callback - Called with array of conversations
     * @returns {function} - Unsubscribe function
     */
    subscribeToConversations(callback, onError) {
        const currentUser = firebase.auth().currentUser;
        if (!currentUser) return () => { };

        return db.collection('conversations')
            .where('participants', 'array-contains', currentUser.uid)
            .orderBy('lastMessageTime', 'desc')
            .onSnapshot(snapshot => {
                const conversations = [];
                snapshot.forEach(doc => {
                    const conv = { id: doc.id, ...doc.data() };
                    // Vaciada por mí y sin mensajes posteriores: no aparece en mi bandeja
                    const cut = MessagingService.clearedAtFor(conv);
                    const last = conv.lastMessageTime && conv.lastMessageTime.toMillis ? conv.lastMessageTime.toMillis() : Date.now();
                    if (cut && last <= cut) return;
                    conversations.push(conv);
                });
                callback(conversations);
            }, error => {
                console.error('Error subscribing to conversations:', error);
                if (typeof onError === 'function') onError(error);
            });
    },

    /**
     * Subscribe to real-time messages in a conversation
     * @param {string} conversationId - The conversation ID
     * @param {function} callback - Called with array of messages
     * @param {function} [onError] - Called if the subscription fails
     * @returns {function} - Unsubscribe function
     */
    subscribeToMessages(conversationId, callback, onError) {
        // Si la vacié, solo se ven los mensajes de después (lo lee de la propia conversación en cada cambio)
        let cut = 0, lastMessages = [], loaded = false;
        const visible = (list) => cut ? list.filter(m => !m.timestamp || !m.timestamp.toMillis || m.timestamp.toMillis() > cut) : list;
        const convUnsub = db.collection('conversations').doc(conversationId).onSnapshot(doc => {
            const next = doc.exists ? MessagingService.clearedAtFor(doc.data()) : 0;
            if (next !== cut) { cut = next; if (loaded) callback(visible(lastMessages)); }
        }, () => { });
        const msgUnsub = db.collection('conversations').doc(conversationId)
            .collection('messages')
            .orderBy('timestamp', 'asc')
            .onSnapshot(snapshot => {
                const messages = [];
                snapshot.forEach(doc => {
                    messages.push({ id: doc.id, ...doc.data() });
                });
                lastMessages = messages;
                loaded = true;
                callback(visible(messages));
            }, error => {
                console.error('Error subscribing to messages:', error);
                if (typeof onError === 'function') onError(error);
            });
        return () => { convUnsub(); msgUnsub(); };
    },

    /**
     * Mark a conversation as read
     * @param {string} conversationId - The conversation ID
     */
    async markAsRead(conversationId) {
        const currentUser = firebase.auth().currentUser;
        if (!currentUser) return;

        try {
            // Reset unread count for current user
            await db.collection('conversations').doc(conversationId).update({
                [`unreadCount.${currentUser.uid}`]: 0
            });

            // Con las confirmaciones de lectura desactivadas no se avisa al otro de que lo he leído
            if (!this.readReceiptsEnabled()) return;

            // Mark messages as read
            const messagesRef = db.collection('conversations').doc(conversationId).collection('messages');
            const unreadMessages = await messagesRef
                .where('status', '==', 'sent')
                .get();

            // Solo los que me enviaron a mí (las reglas no dejan marcar los propios); como mucho 400 por lote
            const mine = unreadMessages.docs.filter(doc => doc.data().senderId !== currentUser.uid).slice(0, 400);
            if (!mine.length) return;
            const batch = db.batch();
            mine.forEach(doc => batch.update(doc.ref, { status: 'read' }));
            await batch.commit();
        } catch (error) {
            console.error('Error marking as read:', error);
        }
    },

    /**
     * Like a un mensaje recibido (doble toque en el chat). Solo quien lo recibe pone o quita su like.
     * @param {string} conversationId - The conversation ID
     * @param {string} messageId - El mensaje
     * @param {boolean} like - true pone el like, false lo quita
     */
    async setMessageLike(conversationId, messageId, like) {
        const currentUser = firebase.auth().currentUser;
        if (!currentUser) throw new Error('Not authenticated');
        const FV = firebase.firestore.FieldValue;
        await db.collection('conversations').doc(conversationId).collection('messages').doc(messageId)
            .update({ likes: like ? FV.arrayUnion(currentUser.uid) : FV.arrayRemove(currentUser.uid) });
    },

    /**
     * Confirmaciones de lectura (Ajustes → Privacidad). Si las desactivo, nadie ve si he leído
     * sus mensajes y yo tampoco veo si los demás han leído los míos (sigue el doble tic de recibido).
     * Se guarda en users/{uid}/private/settings (solo su dueño) y en el móvil para tenerlo al abrir.
     */
    _readReceipts: true,
    readReceiptsEnabled() {
        return this._readReceipts !== false;
    },
    async loadPrivacy(uid) {
        if (!uid) return;
        const key = `krux_read_receipts_${uid}`;
        try { this._readReceipts = localStorage.getItem(key) !== 'off'; } catch (_) { this._readReceipts = true; }
        try {
            const doc = await db.collection('users').doc(uid).collection('private').doc('settings').get();
            const on = !(doc.exists && doc.data().readReceipts === false);
            this._readReceipts = on;
            try { on ? localStorage.removeItem(key) : localStorage.setItem(key, 'off'); } catch (_) { /* sin almacenamiento */ }
        } catch (_) { /* sin red: vale lo guardado en el móvil */ }
    },
    async setReadReceipts(uid, on) {
        const key = `krux_read_receipts_${uid}`;
        const remember = (v) => {
            this._readReceipts = v;
            try { v ? localStorage.removeItem(key) : localStorage.setItem(key, 'off'); } catch (_) { /* sin almacenamiento */ }
        };
        const before = this.readReceiptsEnabled();
        remember(!!on);
        try {
            await db.collection('users').doc(uid).collection('private').doc('settings')
                .set({ readReceipts: on ? firebase.firestore.FieldValue.delete() : false }, { merge: true });
        } catch (error) {
            remember(before);   // no se guardó en la cuenta: se queda como estaba
            throw error;
        }
    },

    /**
     * Doble tic: marca como recibidos (deliveredAt) los mensajes que me llegaron y aún no he leído.
     * Se llama desde la bandeja cada vez que una conversación trae mensajes sin leer para mí.
     * Campo aparte de status: las apps antiguas siguen marcando «leído» con status == 'sent'.
     * @param {string} conversationId - The conversation ID
     * @param {string} [key] - Lo que ya se procesó (hora del último mensaje): no se repite la consulta
     */
    async markAsDelivered(conversationId, key = '') {
        const currentUser = firebase.auth().currentUser;
        if (!currentUser || navigator.onLine === false) return;
        const done = this._delivered || (this._delivered = new Map());
        const doneKey = currentUser.uid + '|' + key;
        if (key && done.get(conversationId) === doneKey) return;
        done.set(conversationId, doneKey);

        try {
            const snap = await db.collection('conversations').doc(conversationId).collection('messages')
                .where('status', '==', 'sent')
                .get();
            const pending = snap.docs.filter(doc => {
                const m = doc.data();
                return m.senderId !== currentUser.uid && !m.deliveredAt;
            }).slice(0, 400);
            if (!pending.length) return;
            const batch = db.batch();
            pending.forEach(doc => batch.update(doc.ref, { deliveredAt: firebase.firestore.FieldValue.serverTimestamp() }));
            await batch.commit();
        } catch (error) {
            // Se reintenta con el siguiente cambio de la bandeja
            done.delete(conversationId);
            console.warn('No se pudieron marcar como recibidos:', error && error.code);
        }
    },

    /**
     * Get the other participant's info from a conversation
     * @param {object} conversation - The conversation object
     * @returns {object} - Other participant info {id, displayName, photoURL}
     */
    getOtherParticipant(conversation) {
        const currentUser = firebase.auth().currentUser;
        if (!currentUser || !conversation.participants) return null;

        const otherId = conversation.participants.find(id => id !== currentUser.uid);
        if (!otherId) return null;

        const info = conversation.participantInfo?.[otherId] || {};
        return {
            id: otherId,
            displayName: info.displayName || 'Usuario',
            photoURL: info.photoURL || ''
        };
    },

    /**
     * Get total unread count across all conversations
     * @returns {Promise<number>} - Total unread messages
     */
    async getTotalUnreadCount() {
        const currentUser = firebase.auth().currentUser;
        if (!currentUser) return 0;

        const snapshot = await db.collection('conversations')
            .where('participants', 'array-contains', currentUser.uid)
            .get();

        let total = 0;
        snapshot.forEach(doc => {
            const data = doc.data();
            total += data.unreadCount?.[currentUser.uid] || 0;
        });
        return total;
    },

    /**
     * «Eliminar» una conversación: desaparece solo para quien la elimina (clearedAt.{uid}).
     * Si la otra persona vuelve a escribir, reaparece solo con los mensajes nuevos. Antes se borraba para los dos.
     * @param {string} conversationId - The conversation ID
     * @returns {Promise<boolean>} - True if successful
     */
    async deleteConversation(conversationId) {
        const currentUser = firebase.auth().currentUser;
        if (!currentUser) return false;

        try {
            await db.collection('conversations').doc(conversationId).update({
                [`clearedAt.${currentUser.uid}`]: firebase.firestore.FieldValue.serverTimestamp(),
                [`unreadCount.${currentUser.uid}`]: 0
            });
            showToast('Conversación eliminada', 'success');
            return true;
        } catch (error) {
            console.error('Error deleting conversation:', error);
            showToast('Error al eliminar la conversación', 'error');
            return false;
        }
    },

    /**
     * Momento hasta el que esta cuenta vació la conversación (ms), o 0 si nunca.
     * Recién vaciada (marca del servidor aún pendiente) cuenta como «ahora».
     */
    clearedAtFor(conversation) {
        const uid = (firebase.auth().currentUser || {}).uid;
        const map = conversation && conversation.clearedAt;
        if (!uid || !map || !(uid in map)) return 0;
        const v = map[uid];
        return v && typeof v.toMillis === 'function' ? v.toMillis() : Date.now();
    }
};

// Export for global access
window.openChatWithConversation = async function (otherUserId, otherUserInfo) {
    try {
        const conversation = await window.MessagingService.getOrCreateConversation(otherUserId, otherUserInfo);

        const chatData = {
            id: conversation.id,
            sender: otherUserInfo.displayName || 'Usuario',
            avatar: otherUserInfo.photoURL || 'https://ui-avatars.com/api/?name=U&background=DCE9DF&color=153E35&size=40',
            recipientId: otherUserId,
            isRealConversation: true
        };

        if (window.openChatWithUser) {
            window.openChatWithUser(chatData);
        }
    } catch (error) {
        console.error('Error opening chat:', error);
        showToast('Error al abrir el chat', 'error');
    }
};

// ============================================
// SPOTTER SYSTEM
// ============================================

// Spotter status cache
let userSpotterStatus = null; // 'none', 'pending', 'approved', 'rejected'

// Check if ANY user is a verified spotter (for viewing other profiles)
async function checkSpotterStatusForUser(userId) {
    if (!userId) return 'none';

    try {
        // Check if user is an approved spotter in admins collection
        const adminDoc = await db.collection('admins').doc(userId).get();
        if (adminDoc.exists) {
            const adminData = adminDoc.data();
            if (adminData.role === 'spotter' || adminData.role === 'admin') {
                return 'approved';
            }
        }
        return 'none';
    } catch (error) {
        console.error('Error checking spotter status for user:', error);
        return 'none';
    }
}

// Update Spotter UI for a specific profile (own or other)
async function updateSpotterUIForProfile(profileUserId, isOwnProfile) {
    const becomeSpotterBtn = document.getElementById('become-spotter-btn');
    const spotterBadge = document.getElementById('spotter-badge');
    const profileBioSection = document.querySelector('.profile-bio-section');

    // Remove any existing pending badge
    const existingPendingBadge = document.querySelector('.spotter-pending-badge');
    if (existingPendingBadge) {
        existingPendingBadge.remove();
    }

    if (!isOwnProfile) {
        // VIEWING OTHER USER'S PROFILE
        // Hide own-profile-only elements
        if (becomeSpotterBtn) becomeSpotterBtn.classList.add('hidden');
        const spotterPoints = document.getElementById('spotter-points');
        if (spotterPoints) spotterPoints.classList.add('hidden');

        // Check if the profile owner is a verified spotter
        const profileUserSpotterStatus = await checkSpotterStatusForUser(profileUserId);

        if (profileUserSpotterStatus === 'approved') {
            // Show verified badge for the profile owner
            if (spotterBadge) spotterBadge.classList.remove('hidden');
        } else {
            // Hide badge - this user is not a verified spotter
            if (spotterBadge) spotterBadge.classList.add('hidden');
        }
    } else {
        // VIEWING OWN PROFILE - use the existing logic based on currentUser's status
        await checkSpotterStatus();
        updateSpotterUI();
    }
}

// Initialize Spotter UI on profile load
async function initSpotterUI() {
    if (!currentUser) return;

    const becomeSpotterBtn = document.getElementById('become-spotter-btn');
    const spotterBadge = document.getElementById('spotter-badge');
    const closeSpotterModal = document.getElementById('close-spotter-modal');
    const spotterForm = document.getElementById('spotter-form');
    const spotterTermsBox = document.getElementById('spotter-terms-box');
    const spotterScrollIndicator = document.getElementById('spotter-scroll-indicator');
    const spotterAcceptTerms = document.getElementById('spotter-accept-terms');
    const spotterSubmitBtn = document.getElementById('spotter-submit-btn');
    const spotterMessage = document.getElementById('spotter-message');
    const spotterMessageCount = document.getElementById('spotter-message-count');
    const spotterEmail = document.getElementById('spotter-email');

    // Check user's spotter status (for own profile)
    await checkSpotterStatus();

    // Update UI based on status (for own profile)
    updateSpotterUI();

    // Pre-fill email if available
    if (spotterEmail && currentUser.email) {
        spotterEmail.value = currentUser.email;
    }

    // Open modal on button click
    if (becomeSpotterBtn) {
        becomeSpotterBtn.addEventListener('click', openSpotterModal);
    }

    // Close modal
    if (closeSpotterModal) {
        closeSpotterModal.addEventListener('click', closeSpotterModalFn);
    }

    // Close on overlay click
    const spotterModal = document.getElementById('spotter-modal');
    if (spotterModal) {
        spotterModal.addEventListener('click', (e) => {
            if (e.target === spotterModal) {
                closeSpotterModalFn();
            }
        });
    }

    // Character count for message
    if (spotterMessage && spotterMessageCount) {
        spotterMessage.addEventListener('input', () => {
            spotterMessageCount.textContent = spotterMessage.value.length;
        });
    }

    // Terms scroll detection
    if (spotterTermsBox) {
        spotterTermsBox.addEventListener('scroll', () => {
            const { scrollTop, scrollHeight, clientHeight } = spotterTermsBox;
            const isAtBottom = scrollTop + clientHeight >= scrollHeight - 10;

            if (isAtBottom) {
                // Enable checkbox when scrolled to bottom
                if (spotterAcceptTerms) {
                    spotterAcceptTerms.disabled = false;
                }
                if (spotterScrollIndicator) {
                    spotterScrollIndicator.classList.add('hidden');
                }
            }
        });
    }

    // Checkbox change enables submit button
    if (spotterAcceptTerms) {
        spotterAcceptTerms.addEventListener('change', () => {
            if (spotterSubmitBtn) {
                spotterSubmitBtn.disabled = !spotterAcceptTerms.checked;
            }
        });
    }

    // Form submission
    if (spotterForm) {
        spotterForm.addEventListener('submit', handleSpotterSubmission);
    }
}

// Check user's current spotter status
async function checkSpotterStatus() {
    if (!currentUser) {
        userSpotterStatus = 'none';
        return;
    }

    try {
        // First check if user is already an approved spotter in admins collection
        const adminDoc = await db.collection('admins').doc(currentUser.uid).get();
        if (adminDoc.exists) {
            const adminData = adminDoc.data();
            if (adminData.role === 'spotter' || adminData.role === 'admin') {
                userSpotterStatus = 'approved';
                return;
            }
        }

        // Check for pending request
        const requestDoc = await db.collection('spotter_requests').doc(currentUser.uid).get();
        if (requestDoc.exists) {
            const requestData = requestDoc.data();
            userSpotterStatus = requestData.status || 'pending';
        } else {
            userSpotterStatus = 'none';
        }
    } catch (error) {
        console.error('Error checking spotter status:', error);
        userSpotterStatus = 'none';
    }
}

// Update UI based on spotter status
async function loadSpotterPoints() {
    const pointsEl = document.getElementById('spotter-points');
    const pointsValueEl = document.getElementById('spotter-points-value');
    if (!pointsEl || !pointsValueEl || !currentUser) return;
    try {
        const db = firebase.firestore();
        const doc = await db.collection('admins').doc(currentUser.uid).get();
        const points = (doc.exists && doc.data().points) ? doc.data().points : 0;
        pointsValueEl.textContent = points;
        pointsEl.classList.remove('hidden');
    } catch (e) {
        console.warn('[Spotter] No se pudieron cargar los puntos:', e);
    }
}

function updateSpotterUI() {
    const becomeSpotterBtn = document.getElementById('become-spotter-btn');
    const spotterBadge = document.getElementById('spotter-badge');
    const profileBioSection = document.querySelector('.profile-bio-section');

    // Remove any existing pending badge
    const existingPendingBadge = document.querySelector('.spotter-pending-badge');
    if (existingPendingBadge) {
        existingPendingBadge.remove();
    }

    switch (userSpotterStatus) {
        case 'approved':
            // Show spotter badge, hide button
            if (spotterBadge) spotterBadge.classList.remove('hidden');
            if (becomeSpotterBtn) becomeSpotterBtn.classList.add('hidden');
            loadSpotterPoints();
            break;

        case 'pending': {
            const _pts = document.getElementById('spotter-points');
            if (_pts) _pts.classList.add('hidden');
            // Show pending badge, hide button
            if (spotterBadge) spotterBadge.classList.add('hidden');
            if (becomeSpotterBtn) becomeSpotterBtn.classList.add('hidden');

            // Create and insert pending badge
            const pendingBadge = document.createElement('div');
            pendingBadge.className = 'spotter-pending-badge';
            pendingBadge.innerHTML = `
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                    <circle cx="12" cy="12" r="10"></circle>
                    <polyline points="12 6 12 12 16 14"></polyline>
                </svg>
                <span>Solicitud de Spotter pendiente</span>
            `;
            if (profileBioSection) {
                profileBioSection.after(pendingBadge);
            }
            break;
        }

        case 'rejected': {
            const _pts = document.getElementById('spotter-points');
            if (_pts) _pts.classList.add('hidden');
            if (spotterBadge) spotterBadge.classList.add('hidden');
            if (becomeSpotterBtn) becomeSpotterBtn.classList.remove('hidden');
            break;
        }

        default: {
            const _pts = document.getElementById('spotter-points');
            if (_pts) _pts.classList.add('hidden');
            if (spotterBadge) spotterBadge.classList.add('hidden');
            if (becomeSpotterBtn) becomeSpotterBtn.classList.remove('hidden');
            break;
        }
    }
}

// Open spotter modal
function openSpotterModal() {
    const modal = document.getElementById('spotter-modal');
    if (modal) {
        modal.classList.remove('hidden');
        document.body.style.overflow = 'hidden';

        // Reset form state
        resetSpotterForm();
    }
}

// Close spotter modal
function closeSpotterModalFn() {
    const modal = document.getElementById('spotter-modal');
    if (modal) {
        modal.classList.add('hidden');
        document.body.style.overflow = '';
    }
}

// Reset spotter form
function resetSpotterForm() {
    const form = document.getElementById('spotter-form');
    const termsBox = document.getElementById('spotter-terms-box');
    const scrollIndicator = document.getElementById('spotter-scroll-indicator');
    const acceptTerms = document.getElementById('spotter-accept-terms');
    const submitBtn = document.getElementById('spotter-submit-btn');
    const messageCount = document.getElementById('spotter-message-count');

    if (form) form.reset();
    if (termsBox) termsBox.scrollTop = 0;
    if (scrollIndicator) scrollIndicator.classList.remove('hidden');
    if (acceptTerms) {
        acceptTerms.disabled = true;
        acceptTerms.checked = false;
    }
    if (submitBtn) submitBtn.disabled = true;
    if (messageCount) messageCount.textContent = '0';

    // Pre-fill email
    const emailField = document.getElementById('spotter-email');
    if (emailField && currentUser && currentUser.email) {
        emailField.value = currentUser.email;
    }
}

// Handle form submission
async function handleSpotterSubmission(e) {
    e.preventDefault();

    if (!currentUser) {
        showToast('Debes iniciar sesión', 'error');
        return;
    }

    const firstname = document.getElementById('spotter-firstname').value.trim();
    const lastname = document.getElementById('spotter-lastname').value.trim();
    const email = document.getElementById('spotter-email').value.trim();
    const message = document.getElementById('spotter-message').value.trim();
    const acceptTerms = document.getElementById('spotter-accept-terms').checked;

    // Validation
    if (!firstname || !lastname || !email) {
        showToast('Por favor completa todos los campos obligatorios', 'error');
        return;
    }

    if (!acceptTerms) {
        showToast('Debes aceptar los términos y condiciones', 'error');
        return;
    }

    const submitBtn = document.getElementById('spotter-submit-btn');
    if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.innerHTML = `
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" class="animate-spin">
                <circle cx="12" cy="12" r="10"></circle>
                <path d="M12 6v6l4 2"></path>
            </svg>
            <span>Enviando...</span>
        `;
    }

    try {
        // Create spotter request document
        await db.collection('spotter_requests').doc(currentUser.uid).set({
            userId: currentUser.uid,
            firstname: firstname,
            lastname: lastname,
            email: email,
            message: message,
            userDisplayName: currentUser.displayName || '',
            userPhotoURL: currentUser.photoURL || '',
            status: 'pending',
            createdAt: firebase.firestore.FieldValue.serverTimestamp(),
            termsAcceptedAt: firebase.firestore.FieldValue.serverTimestamp()
        });

        // Update local status
        userSpotterStatus = 'pending';
        updateSpotterUI();

        // Close modal and show success
        closeSpotterModalFn();
        showToast('Solicitud enviada', 'success');

    } catch (error) {
        console.error('Error submitting spotter request:', error);
        showToast('Error al enviar la solicitud. Inténtalo de nuevo.', 'error');

        if (submitBtn) {
            submitBtn.disabled = false;
            submitBtn.innerHTML = `
                <span>Enviar solicitud</span>
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                    <line x1="22" y1="2" x2="11" y2="13"></line>
                    <polygon points="22 2 15 22 11 13 2 9 22 2"></polygon>
                </svg>
            `;
        }
    }
}

// Initialize spotter system when profile loads
document.addEventListener('DOMContentLoaded', () => {
    // Wait for auth state to be ready, then init spotter UI
    const checkAuthAndInit = () => {
        if (typeof currentUser !== 'undefined') {
            // Auth is ready, observe for profile view
            const profileView = document.getElementById('profile-view');
            if (profileView) {
                // Use MutationObserver to detect when profile view becomes visible
                const observer = new MutationObserver((mutations) => {
                    mutations.forEach((mutation) => {
                        if (mutation.type === 'attributes' && mutation.attributeName === 'class') {
                            if (!profileView.classList.contains('hidden')) {
                                // Profile view is now visible
                                if (currentUser) {
                                    initSpotterUI();
                                }
                            }
                        }
                    });
                });
                observer.observe(profileView, { attributes: true });
            }
        } else {
            // Wait and try again
            setTimeout(checkAuthAndInit, 100);
        }
    };

    checkAuthAndInit();
});

// Export for global access
window.initSpotterUI = initSpotterUI;
window.checkSpotterStatus = checkSpotterStatus;
window.updateSpotterUI = updateSpotterUI;
window.checkSpotterStatusForUser = checkSpotterStatusForUser;
window.updateSpotterUIForProfile = updateSpotterUIForProfile;
