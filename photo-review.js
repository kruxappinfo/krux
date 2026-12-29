// ================== FOTOS POR REVISAR (ADMIN) ==================
// Las fotos que la moderación deja en duda (functions-push/photos.js) aparecen en el inicio del panel de admin.
// Se añade al panel cuando se abre; no depende del código del panel.

const _kxprEl = (tag, className, text) => {
  const el = document.createElement(tag);
  if (className) el.className = className;
  if (text !== undefined) el.textContent = text;
  return el;
};

const KXPR_WHERE = { 'sector-images': 'Foto de sector', 'route-photos': 'Foto de vía', posts: 'Publicación', 'gym-photos': 'Rocódromo', 'profile-photos': 'Foto de perfil' };

/**
 * Espera el resultado de la revisión de una foto recién subida. La publica el servidor, no la app.
 * @returns {Promise<'published'|'review'|'blocked'|'timeout'>}
 */
function kxWaitPhoto(path, ms = 45000) {
  return new Promise(resolve => {
    let stop = () => {};
    const end = result => { clearTimeout(timer); stop(); resolve(result); };
    const timer = setTimeout(() => end('timeout'), ms);
    stop = db.collection('photo_status').doc(encodeURIComponent(path)).onSnapshot(
      snap => { if (snap.exists) end(snap.data().status); }, () => end('timeout'));
  });
}

/** Foto de perfil (y base de la del feed): resuelve si la foto pasa la revisión; si no, falla con un texto para mostrar (error.kxPhoto) */
async function kxRequirePhoto(path) {
  if (!/^(posts|profile-photos)\//.test(path)) return;
  const result = await kxWaitPhoto(path);
  if (result === 'published') return;
  const text = {
    blocked: 'Una foto no se puede publicar: parece contenido no permitido. Quítala e inténtalo de nuevo.',
    review: 'Una foto necesita que la revise un administrador. Cuando la apruebe, vuelve a intentarlo.'
  }[result] || 'La revisión de la foto está tardando. Inténtalo de nuevo en un momento.';
  throw Object.assign(new Error(text), { kxPhoto: true, result });
}

/** Feed: la publicación ya ha salido. Solo se dice algo a su autor si una foto no ha pasado la revisión. */
async function kxWatchPostPhotos(checks) {
  const results = (await Promise.allSettled(checks)).map(c => c.reason && c.reason.result);
  if (results.includes('blocked')) showToast('Hemos retirado una foto de tu publicación\nParece contenido no permitido', 'error');
  else if (results.includes('review')) showToast('Una foto de tu publicación está pendiente de revisión\nSe verá cuando la apruebe un administrador', 'info');
}

// Foto de una publicación que ya no está (retirada o en revisión): un hueco neutro en vez de la imagen rota.
// «error» no burbujea: se escucha en captura. Sin conexión no se toca, porque la foto puede existir.
const KXPR_MISSING = 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300"><rect width="400" height="300" fill="#E4E8E1"/><text x="200" y="155" text-anchor="middle" font-family="system-ui,sans-serif" font-size="17" fill="#59635C">Foto no disponible</text></svg>');
function kxprMissingPhoto(e) {
  const img = e.target;
  if (!img || img.tagName !== 'IMG' || navigator.onLine === false) return;
  if (!/firebasestorage\.googleapis\.com\/.*\/o\/posts%2F/i.test(img.src)) return;
  img.removeAttribute('srcset');
  img.src = KXPR_MISSING;
  img.alt = 'Foto no disponible';
}
document.addEventListener('error', kxprMissingPhoto, true);

/** Aviso cuando la foto no se ha publicado al momento. Función pura. */
function kxPhotoMessage(result) {
  if (result === 'blocked') return 'La foto no se puede publicar: parece contenido no permitido';
  if (result === 'review') return 'Foto recibida\nUn administrador la revisará antes de publicarla';
  return 'Foto recibida\nSe publicará cuando termine la revisión';
}

/** Dónde se subió la foto, a partir de su ruta. Función pura. */
function kxprWhere(path) {
  return KXPR_WHERE[String(path || '').split('/')[0]] || 'Foto';
}

async function kxprLoad(box) {
  let snap;
  try {
    snap = await db.collection('photo_checks').where('status', '==', 'review').get();
  } catch (error) {
    box.hidden = true;   // quien no es admin no las ve
    return;
  }
  const docs = snap.docs.filter(d => !d.data().decision);
  box.hidden = !docs.length;
  box.replaceChildren(_kxprEl('h2', 'admin-subtitle', `Fotos por revisar (${docs.length})`), ...docs.map(doc => kxprCard(doc, box)));
}

function kxprCard(doc, box) {
  const data = doc.data();
  const card = _kxprEl('div', 'admin-route-card kxpr-card');
  const photo = _kxprEl('button', 'kxpr-photo', 'Toca para ver la foto');
  photo.type = 'button';
  // No se enseña de golpe: puede ser contenido desagradable
  photo.addEventListener('click', () => {
    const img = _kxprEl('img');
    img.alt = kxprWhere(data.path);
    img.onerror = () => { img.replaceWith(photo); photo.textContent = 'No se pudo abrir. Toca para reintentar'; };
    img.src = data.preview;
    photo.replaceWith(img);
  });
  const actions = _kxprEl('div', 'admin-route-actions');
  [['admin-btn-approve', 'Publicar', 'approve'], ['admin-btn-reject', 'No publicar', 'reject']].forEach(([cls, label, decision]) => {
    const button = _kxprEl('button', cls, label);
    button.type = 'button';
    button.addEventListener('click', async () => {
      actions.querySelectorAll('button').forEach(b => { b.disabled = true; });
      try {
        await doc.ref.update({ decision });
        showToast(decision === 'approve' ? 'Foto publicada' : 'Foto descartada', 'success');
      } catch (error) {
        console.error('[Fotos] Error al decidir:', error);
        showToast('No se pudo guardar la decisión', 'error');
      }
      kxprLoad(box);
    });
    actions.append(button);
  });
  card.append(_kxprEl('div', 'admin-route-name', kxprWhere(data.path)), photo, actions);
  return card;
}

function kxprMount() {
  const dashboard = document.getElementById('admin-section-dashboard');
  if (!dashboard || document.getElementById('kxpr-box')) return;
  const box = _kxprEl('div', 'kxpr-box');
  box.id = 'kxpr-box';
  box.hidden = true;
  const inbox = document.getElementById('admin-inbox-list');
  if (inbox) inbox.after(box); else dashboard.append(box);
  kxprLoad(box);
}

setInterval(kxprMount, 1500);
