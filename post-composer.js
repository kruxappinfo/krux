// ================== PUBLICAR: SUBIDA EN SEGUNDO PLANO, «FOTO O VÍDEO» Y RESPUESTAS ==================
// Se engancha a las funciones globales del módulo principal (se carga después de él):
//  - Una publicación nueva con fotos o vídeos cierra el editor y se sube por detrás, con una barra en el feed.
//  - Un solo botón para añadir fotos y vídeos, en la barra y en la cuadrícula del editor.
//  - El botón «Ver N respuestas» se actualiza al borrar una.

// ============================================
// SUBIDA EN SEGUNDO PLANO
// ============================================
const KXPC_PARALLEL_PHOTOS = 3;
const KXPC_SLOW_MS = 20000;
const KXPC_ERRORS = {
  'storage/unauthorized': 'No tienes permisos para subir archivos',
  'storage/quota-exceeded': 'Se ha excedido la cuota de almacenamiento',
  'storage/object-not-found': 'Una de las fotos no ha pasado la revisión',
  'storage/retry-limit-exceeded': 'No hay conexión suficiente',
  'permission-denied': 'No tienes permisos para publicar'
};
let kxpcJob = null;
const kxpcStale = new Set();   // archivos por borrar: sobreviven a la publicación que los dejó

/** Avance total (0-100), pesando cada archivo por su tamaño. Función pura. */
function kxpcPercent(items) {
  const total = items.reduce((sum, i) => sum + i.weight, 0);
  if (!total) return 0;
  return Math.floor(items.reduce((sum, i) => sum + i.weight * Math.min(1, i.done), 0) / total * 100);
}

/** Borra lo sobrante. Una ruta solo se olvida cuando consta que ya no está; si no, se vuelve a intentar después */
function kxpcClean() {
  kxpcStale.forEach(path => storage.ref(path).delete()
    .then(() => kxpcStale.delete(path), error => { if (error && error.code === 'storage/object-not-found') kxpcStale.delete(path); }));
}

/** Referencia que avisa del avance y apunta lo que sube, para poder borrarlo si se descarta */
function kxpcRef(job, state, slot, name, onFraction) {
  // Al reintentar, lo que quedó a medias en este hueco se borra: no quedan archivos sueltos
  if (state.paths[slot]) kxpcStale.add(state.paths[slot]);
  kxpcClean();
  const ref = storage.ref(`posts/${job.uid}/${Date.now()}_${name}`);
  state.paths[slot] = ref.fullPath;
  return {
    fullPath: ref.fullPath,
    getDownloadURL: () => ref.getDownloadURL(),
    put(file, meta) {
      const task = ref.put(file, meta);
      if (task.on) task.on('state_changed', s => { if (s.totalBytes) onFraction(s.bytesTransferred / s.totalBytes); }, () => {});
      return task;
    }
  };
}

async function kxpcUploadPhoto(job, state, index) {
  const item = state.item;
  const photo = await kxPrepareImageForUpload(item.file);
  const ref = kxpcRef(job, state, 'file', `${index}_${photo.name}`, f => kxpcProgress(job, state, f * 0.95));
  await kxStoragePut(ref, photo, job.checks, item.file.kxBlockId);
  const entry = { type: 'photo', url: await ref.getDownloadURL() };
  // Foto de bloque: también sin el dibujo (si se ha recortado ya no coincidiría, y no se sube)
  if (item.plain && !item.orig) {
    const plain = await kxPrepareImageForUpload(item.plain);
    const plainRef = kxpcRef(job, state, 'plain', `${index}_limpia_${plain.name || 'foto.jpg'}`, () => {});
    await kxStoragePut(plainRef, plain, job.checks, item.plain.kxBlockId);
    entry.plain = await plainRef.getDownloadURL();
  }
  return entry;
}

async function kxpcUploadVideo(job, state, index) {
  const item = state.item;
  // La versión reducida se guarda: al reintentar no se vuelve a recodificar
  if (!state.video) state.video = await kxPrepareVideoForUpload(item.file, pct => kxpcProgress(job, state, pct / 100 * 0.6));
  const video = state.video;
  const ref = kxpcRef(job, state, 'file', `${index}_${video.name}`, f => kxpcProgress(job, state, 0.6 + f * 0.35));
  await ref.put(video, { contentType: video.type || undefined, cacheControl: KX_IMAGE_CACHE_CONTROL });
  const entry = { type: 'video', url: await ref.getDownloadURL() };
  const cover = item.cover ? item.cover.file : await kxVideoPosterFromFile(video);
  if (cover) {
    const coverRef = kxpcRef(job, state, 'cover', `${index}_portada_${cover.name}`, () => {});
    await kxStoragePut(coverRef, cover, job.checks);
    entry.poster = await coverRef.getDownloadURL();
  }
  return entry;
}

/** Sube lo que falte: varias fotos a la vez y, al mismo tiempo, los vídeos de uno en uno */
async function kxpcUploadAll(job) {
  const lane = (kind, upload, width) => {
    const queue = job.items.map((state, index) => [state, index]).filter(([s]) => s.item.kind === kind && !s.entry);
    let failed = false;
    const worker = async () => {
      while (queue.length && !failed) {
        const [state, index] = queue.shift();
        try {
          state.entry = await upload(job, state, index);
          kxpcProgress(job, state, 1);
        } catch (error) {
          failed = true;
          throw error;
        }
      }
    };
    return Array.from({ length: Math.min(width, queue.length) }, worker);
  };
  // Se espera a todo antes de dar el error: al reintentar no quedan subidas a medias en marcha
  const results = await Promise.allSettled([...lane('video', kxpcUploadVideo, 1), ...lane('photo', kxpcUploadPhoto, KXPC_PARALLEL_PHOTOS)]);
  const error = results.find(r => r.status === 'rejected');
  if (error) throw error.reason;
}

async function kxpcSavePost(job) {
  if (!currentUser || currentUser.uid !== job.uid) throw new Error('Has cerrado la sesión antes de terminar');
  const media = job.items.map(s => s.entry);
  const photos = media.filter(m => m.type === 'photo').map(m => m.url);
  const videos = media.filter(m => m.type === 'video').map(m => m.url);
  const data = {
    type: photos.length ? 'photo' : 'video',
    userId: job.uid,
    userName: currentUser.displayName || 'Usuario',
    userPhoto: await kxAuthorPhoto(job.uid) || currentUser.photoURL || '',
    likes: [],
    commentsCount: 0,
    media,
    createdAt: firebase.firestore.FieldValue.serverTimestamp(),
    updatedAt: firebase.firestore.FieldValue.serverTimestamp()
  };
  if (job.text) data.content = job.text;
  if (job.mentions.length) {
    data.mentions = job.mentions;
    data.mentionedUserIds = job.mentions.map(m => m.uid);
  }
  if (photos.length) data.photos = photos;
  if (videos.length) { data.videos = videos; data.video = videos[0]; }   // `video` lo leen versiones anteriores
  if (job.location) data.location = job.location;
  if (job.ascents.length) data.ascents = job.ascents;
  // El mismo identificador en cada intento: si el anterior llegó a guardarse sin enterarnos, no se publica dos veces
  job.postRef = job.postRef || db.collection('posts').doc();
  if (job.tried && (await job.postRef.get()).exists) return job.postRef.id;
  job.tried = true;
  await job.postRef.set(data);
  return job.postRef.id;
}

async function kxpcRun(job) {
  job.failed = null;
  job.checks = job.checks || [];
  kxpcRender(job);
  kxpcWatchSlow(job);
  let postId;
  try {
    await kxpcUploadAll(job);
    postId = await kxpcSavePost(job);
  } catch (error) {
    clearTimeout(job.slowTimer);
    console.error('[Publicar] No se pudo publicar:', error.code || error.message);
    job.failed = KXPC_ERRORS[error.code] || (error.kxPhoto ? error.message : 'Revisa la conexión e inténtalo de nuevo');
    kxpcRender(job);
    showToast(`No se pudo publicar\n${job.failed}`, 'error');
    return;
  }
  clearTimeout(job.slowTimer);
  job.finished = true;
  kxpcRender(job);
  kxWatchPostPhotos(job.checks);   // sin esperar: ya está publicada y solo se avisa si alguna no pasa
  if (job.onPublished) { try { job.onPublished(postId); } catch (e) { console.warn('[Publicar] Aviso tras publicar:', e.message); } }
  if (job.mentions.length) sendMentionNotifications(job.mentions, { type: 'post', postId });
  showToast('Publicación creada', 'success');
  setTimeout(() => { if (kxpcJob === job) { kxpcJob = null; kxpcRender(null); } }, 1500);
  await loadFeed({ silent: true }).catch(() => loadFeed());
  const profile = document.getElementById('profile-view');
  if (profile && !profile.classList.contains('hidden')) {
    await renderProfileGrid();
    const stat = document.getElementById('stat-posts');
    if (stat) stat.textContent = await getUserPostsCount(job.uid);
  }
}

/** Quita la subida fallida y borra lo que llegó a subirse */
function kxpcDiscard(job) {
  if (kxpcJob !== job) return;
  if (!kxpcMine(job)) return;
  kxpcJob = null;
  kxpcRender(null);
  job.items.forEach(s => Object.values(s.paths).forEach(path => kxpcStale.add(path)));
  kxpcClean();
}

/** La subida es de quien la empezó: otra cuenta no la ve, no la reintenta ni la borra */
function kxpcMine(job) {
  return !!currentUser && currentUser.uid === job.uid;
}

// ============================================
// BARRA DEL FEED
// ============================================
function kxpcProgress(job, state, done) {
  if (done <= state.done) return;
  state.done = done;
  job.slow = false;
  kxpcWatchSlow(job);
  kxpcRender(job);
}

function kxpcWatchSlow(job) {
  clearTimeout(job.slowTimer);
  job.slowTimer = setTimeout(() => { job.slow = true; kxpcRender(job); }, KXPC_SLOW_MS);
}

function kxpcBar() {
  let bar = document.getElementById('kxpc-bar');
  if (bar) return bar;
  const composer = document.querySelector('.feed-composer-wrap');
  if (!composer) return null;
  bar = document.createElement('div');
  bar.id = 'kxpc-bar';
  bar.className = 'kxpc-bar';
  bar.hidden = true;
  bar.innerHTML = '<div class="kxpc-row"><span class="kxpc-label" role="status" aria-live="polite"></span><span class="kxpc-pct"></span></div>'
    + '<div class="kxpc-track" role="progressbar" aria-label="Subida de la publicación" aria-valuemin="0" aria-valuemax="100"><span class="kxpc-fill"></span></div>'
    + '<div class="kxpc-actions" hidden><button type="button" class="kxpc-retry">Reintentar</button><button type="button" class="kxpc-discard">Descartar</button></div>';
  bar.querySelector('.kxpc-retry').addEventListener('click', () => { if (kxpcJob && kxpcJob.failed && kxpcMine(kxpcJob)) kxpcRun(kxpcJob); });
  bar.querySelector('.kxpc-discard').addEventListener('click', () => { if (kxpcJob && kxpcJob.failed) kxpcDiscard(kxpcJob); });
  composer.after(bar);
  return bar;
}

function kxpcRender(job) {
  const bar = kxpcBar();
  if (!bar) return;
  bar.hidden = !job || !kxpcMine(job);
  if (bar.hidden) return;
  const percent = job.finished ? 100 : kxpcPercent(job.items);
  const label = job.failed ? `No se pudo publicar. ${job.failed}`
    : job.finished ? 'Publicado'
      : job.slow ? 'Conexión lenta, seguimos. No cierres Roka' : 'Publicando… No cierres Roka';
  const text = bar.querySelector('.kxpc-label');
  if (text.textContent !== label) text.textContent = label;
  bar.classList.toggle('is-failed', !!job.failed);
  bar.querySelector('.kxpc-pct').textContent = job.failed ? '' : `${percent} %`;
  bar.querySelector('.kxpc-track').setAttribute('aria-valuenow', String(percent));
  bar.querySelector('.kxpc-fill').style.width = `${percent}%`;
  bar.querySelector('.kxpc-actions').hidden = !job.failed;
}

// ============================================
// ENGANCHES
// ============================================
// Editar, o publicar solo texto o ascensiones, sigue como siempre
const kxpcSubmitNow = submitPost;
submitPost = async function () {
  if (!currentUser || !currentUser.uid || postData.editing || !postData.media.length) return kxpcSubmitNow();
  if (kxpcJob && !kxpcMine(kxpcJob) && kxpcJob.failed) kxpcJob = null;   // de una sesión anterior
  if (kxpcJob) {
    kxpcRender(kxpcJob);   // si se ocultó al cambiar de cuenta, vuelven sus botones
    showToast(kxpcJob.failed ? 'Antes reintenta o descarta la publicación que falló' : 'Espera a que termine la publicación anterior', 'info');
    return;
  }
  if (!kxpcBar()) return kxpcSubmitNow();
  const text = postData.text.trim();
  const job = kxpcJob = {
    uid: currentUser.uid,
    text,
    mentions: text && postMentionAutocomplete ? extractMentionsFromText(text, postMentionAutocomplete.getMentions()) : [],
    items: postData.media.map(item => ({ item, done: 0, weight: (item.file && item.file.size) || 1, paths: {} })),
    location: postData.location,
    ascents: postData.ascents,
    onPublished: postData.onPublished
  };
  closeCreatePostModal();
  kxpcRun(job);   // sin esperar: se puede seguir usando la app
};

// Al cambiar de cuenta la barra se oculta; al volver su dueño, reaparece
if (typeof firebase !== 'undefined' && firebase.auth) firebase.auth().onAuthStateChanged(() => setTimeout(() => { kxpcClean(); kxpcRender(kxpcJob); }, 0));

window.addEventListener('online', kxpcClean);   // lo que no se pudo borrar sin conexión

window.addEventListener('beforeunload', e => {
  if (kxpcJob && !kxpcJob.finished) { e.preventDefault(); e.returnValue = ''; }
});

// ---- Un solo botón «Foto o vídeo» ----
/** Lo elegido se reparte entre los campos de foto y de vídeo, para que valgan sus límites y avisos */
function kxpcSplitMedia(files) {
  const videos = files.filter(f => (f.type || '').startsWith('video/'));
  return { photos: files.filter(f => !videos.includes(f)), videos };
}

function kxpcPickMedia() {
  document.getElementById('create-post-media-input')?.click();
}

document.getElementById('add-media-btn')?.addEventListener('click', kxpcPickMedia);
document.getElementById('create-post-media-input')?.addEventListener('change', e => {
  const picked = Array.from(e.target.files || []);
  const { photos, videos } = kxpcSplitMedia(picked);
  e.target.value = '';
  kxpcOrder = photos.length && videos.length ? picked : null;
  [['create-post-photo-input', photos], ['create-post-video-input', videos]].forEach(([id, files]) => {
    if (!files.length) return;
    const input = document.getElementById(id);
    const transfer = new DataTransfer();
    files.forEach(f => transfer.items.add(f));
    input.files = transfer.files;
    input.dispatchEvent(new Event('change'));
  });
});

// Fotos y vídeos elegidos a la vez entran por separado: aquí vuelven al orden en que se eligieron
let kxpcOrder = null;
function kxpcKeepOrder(media, order) {
  const slots = [];
  media.forEach((m, i) => { if (order.includes(m.file)) slots.push(i); });
  const sorted = slots.map(i => media[i]).sort((a, b) => order.indexOf(a.file) - order.indexOf(b.file));
  slots.forEach((slot, i) => { media[slot] = sorted[i]; });
  return slots.length === order.length;   // ya están todos
}
// En cuanto se toca la cuadrícula manda la persona
['pointerdown', 'keydown'].forEach(type => document.getElementById('create-post-preview')?.addEventListener(type, () => { kxpcOrder = null; }, true));

const kxpcActionStates = updateActionStates;
updateActionStates = function () {
  kxpcActionStates();
  const button = document.getElementById('add-media-btn');
  if (!button) return;
  const on = postData.media.length > 0;
  button.classList.toggle('is-active', on);
  button.setAttribute('aria-pressed', String(on));
};

const kxpcPreview = updatePreview;
updatePreview = function () {
  if (kxpcOrder && kxpcKeepOrder(postData.media, kxpcOrder)) kxpcOrder = null;
  kxpcPreview();
  const tiles = document.querySelectorAll('#create-post-preview .create-post-add-more');
  if (!tiles.length) return;
  const tile = tiles[0].cloneNode(true);   // sin el escuchador de «solo fotos»
  tile.dataset.add = 'media';
  tile.setAttribute('aria-label', 'Añadir más fotos o vídeos');
  tile.querySelector('span').textContent = 'Foto o vídeo';
  tile.addEventListener('click', kxpcPickMedia);
  tiles[0].replaceWith(tile);
  Array.from(tiles).slice(1).forEach(other => other.remove());
};

// ---- Contador de respuestas ----
function kxpcSyncReplies(commentId) {
  document.querySelectorAll(`.feed-comment-item[data-comment-id="${CSS.escape(commentId)}"]`).forEach(comment => {
    const button = comment.querySelector('.feed-comment-view-replies');
    const label = button && button.querySelector('span');
    const before = label && parseInt((label.textContent.match(/\d+/) || [])[0], 10);
    if (!before) return;
    // Como mínimo las que se ven: el número puede haberse quedado corto al responder a una respuesta
    const count = Math.max(before - 1, comment.querySelectorAll('.feed-reply-item').length);
    if (count) label.textContent = label.textContent.replace(/\d+ respuestas?/, `${count} ${count === 1 ? 'respuesta' : 'respuestas'}`);
    else button.remove();
  });
}

const kxpcDeleteReply = deleteReply;
deleteReply = async function (postId, commentId, replyId, container) {
  const reply = container.querySelector(`.feed-reply-item[data-reply-id="${CSS.escape(replyId)}"]`);
  await kxpcDeleteReply(postId, commentId, replyId, container);
  if (reply && !reply.isConnected) kxpcSyncReplies(commentId);
};
