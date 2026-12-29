// ================== MODERACIÓN DE FOTOS ==================
// Al llegar a Storage, las fotos de sectores, vías y rocódromos pasan por Google SafeSearch; las del feed y de perfil, por
// la moderación de OpenAI (gratuita). Explícita: se aparta. Dudosa: se aparta hasta que un admin decida.
// Apartar = moverla a quarantine/, que las reglas de Storage no dejan leer a nadie; el enlace para verla solo está en photo_checks. Al aprobarla vuelve a su ruta con su mismo enlace.
// Las de sector y rocódromo no se publican hasta pasar: la app solo sube el archivo y aquí se añade a su galería (publish).
// Quien la sube sigue el resultado en photo_status/{ruta}: published | review | blocked.
// Nada se borra. Resultado en photo_checks/{hash de la ruta}, que solo leen los admins.
const crypto = require('node:crypto');

// gym-blocks/ no se analiza: es privado de cada usuario.
const WATCHED = /^(sector-images|route-photos|gym-photos)\//;
const HELD = 'quarantine/';

const checkId = path => crypto.createHash('sha256').update(path).digest('hex').slice(0, 40);

/** ok | review | blocked. «racy» solo cuenta si es casi seguro: escalar sin camiseta es normal. */
function classify(s) {
  if (s.adult === 'VERY_LIKELY') return 'blocked';
  if (s.adult === 'LIKELY' || s.racy === 'VERY_LIKELY') return 'review';
  if (s.violence === 'LIKELY' || s.violence === 'VERY_LIKELY') return 'review';
  return 'ok';
}

/** Llama a SafeSearch con la identidad de la función: no hay ninguna clave que guardar */
async function safeSearch(gsUri) {
  const { GoogleAuth } = require('google-auth-library');
  const client = await new GoogleAuth({ scopes: 'https://www.googleapis.com/auth/cloud-platform' }).getClient();
  const { data } = await client.request({
    url: 'https://vision.googleapis.com/v1/images:annotate',
    method: 'POST',
    data: { requests: [{ image: { source: { gcsImageUri: gsUri } }, features: [{ type: 'SAFE_SEARCH_DETECTION' }] }] }
  });
  const r = data.responses && data.responses[0];
  if (!r || r.error || !r.safeSearchAnnotation) throw new Error('SafeSearch: ' + ((r && r.error && r.error.message) || 'sin respuesta'));
  return r.safeSearchAnnotation;
}

const metaOf = (m, token) => ({
  contentType: m.contentType,
  cacheControl: m.cacheControl,
  metadata: { ...(m.metadata || {}), firebaseStorageDownloadTokens: token }
});

const setStatus = (admin, path, status) => admin.firestore().collection('photo_status').doc(encodeURIComponent(path))
  .set({ status, at: admin.firestore.FieldValue.serverTimestamp() });

const urlOf = (bucketName, path, token) =>
  `https://firebasestorage.googleapis.com/v0/b/${bucketName}/o/${encodeURIComponent(path)}?alt=media&token=${token}`;

/** ok | review | blocked con las puntuaciones (0 a 1) de OpenAI. Los umbrales son nuestros; «flagged» es su propio criterio. */
function classifyFeed(r) {
  const score = k => (r.category_scores && r.category_scores[k]) || 0;
  if (score('sexual') >= 0.85) return 'blocked';
  if (r.flagged || score('sexual') >= 0.4) return 'review';
  return 'ok';
}

/** Moderación de OpenAI. Se envía la imagen y no su enlace, que es permanente. */
async function openaiModeration(gsUri, { admin, object }) {
  const [bytes] = await admin.storage().bucket(object.bucket).file(object.name, { generation: object.generation }).download();
  const res = await fetch('https://api.openai.com/v1/moderations', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${process.env.OPENAI_API_KEY}` },
    body: JSON.stringify({
      model: 'omni-moderation-latest',
      input: [{ type: 'image_url', image_url: { url: `data:${/^image\//.test(object.contentType || '') ? object.contentType : 'image/jpeg'};base64,${bytes.toString('base64')}` } }]
    })
  });
  if (!res.ok) throw new Error(`OpenAI: ${res.status}`);   // sin el cuerpo: podría repetir datos de la petición
  const r = ((await res.json()).results || [])[0];
  if (!r) throw new Error('OpenAI: sin respuesta');
  return r;
}

const GOOGLE = { watched: WATCHED, annotate: safeSearch, classify, pick: s => ({ adult: s.adult || null, racy: s.racy || null, violence: s.violence || null }) };
const OPENAI = { watched: /^(posts|profile-photos)\//, annotate: openaiModeration, classify: classifyFeed, pick: r => ({ flagged: !!r.flagged, ...(r.category_scores || {}) }) };

/**
 * Añade la foto a su galería si la app lo pidió (metadato publish). Las apps antiguas no lo piden: lo hacen ellas.
 * Quién puede subir a cada ruta ya lo deciden las reglas de Storage. Repetirlo no la duplica.
 */
async function publish(admin, path, bucketName, meta) {
  const m = meta.metadata || {};
  if (m.publish !== '1') return false;
  const token = String(m.firebaseStorageDownloadTokens || '').split(',')[0];
  if (!token) throw new Error('foto sin enlace');
  const db = admin.firestore();
  const { FieldValue } = admin.firestore;
  const url = urlOf(bucketName, path, token);
  const text = (v, max) => String(v || '').slice(0, max);

  const sector = /^sector-images\/([^/]+)\/([^/]+)\/(img_[^/]+)\.jpg$/.exec(path);
  if (sector) {
    const [, schoolId, normalizedName, id] = sector;
    const ref = db.collection('sector_images').doc(`${schoolId}_${normalizedName}`);
    await db.runTransaction(async tx => {
      const doc = await tx.get(ref);
      const data = doc.exists ? doc.data() : {};
      // Formato antiguo: una sola foto suelta en imageUrl
      const images = data.images || (data.imageUrl ? [{
        id: 'legacy_0', url: data.imageUrl, storagePath: data.storagePath || `sector-images/${schoolId}/${normalizedName}.jpg`,
        order: 0, uploadedAt: data.uploadedAt || null, uploadedBy: data.uploadedBy || null
      }] : []);
      if (images.some(i => i.id === id)) return;
      images.push({ id, url, storagePath: path, order: images.length, uploadedAt: new Date().toISOString(), uploadedBy: text(m.uid, 128) });
      const base = doc.exists ? {} : { schoolId, sectorName: text(m.sectorName, 200), normalizedName, createdAt: FieldValue.serverTimestamp() };
      tx.set(ref, { ...base, images, updatedAt: FieldValue.serverTimestamp() }, { merge: true });
    });
    return true;
  }

  const gym = /^gym-photos\/([^/]+)\/[^/]+$/.exec(path);
  if (gym && m.gymId) {
    const ref = db.collection('gym_info').doc('photo_' + checkId(path));
    if (!(await ref.get()).exists) {
      await ref.set({ gymId: text(m.gymId, 60), kind: 'photo', photoUrl: url, storagePath: path, authorId: gym[1],
        authorName: text(m.authorName, 80) || 'Usuario', createdAt: FieldValue.serverTimestamp() });
    }
    return true;
  }
  return false;
}

/** Foto recién subida. annotate se inyecta en las pruebas. */
async function checkPhoto(admin, object, annotate, service = GOOGLE) {
  const { name: path, bucket: bucketName, contentType } = object;
  if (!path || !service.watched.test(path) || /^video\//.test(contentType || '')) return null;   // un tipo raro no libra de la revisión
  const db = admin.firestore();
  const ref = db.collection('photo_checks').doc(checkId(path));
  const known = await ref.get();
  // La que un admin acaba de devolver a su sitio vuelve a disparar esto: es la misma imagen (md5), no se repite
  if (known.exists && known.get('status') === 'approved' && object.md5Hash && known.get('md5') === object.md5Hash) return 'approved';

  // Una imagen que un admin ya aprobó pasa directa aunque se suba otra vez (el autor de una publicación la reintenta)
  const sameApproved = object.md5Hash && !(await db.collection('photo_checks')
    .where('md5', '==', object.md5Hash).where('status', '==', 'approved').limit(1).get()).empty;
  if (sameApproved) return release(admin, object, known);

  const scores = await (annotate || service.annotate)(`gs://${bucketName}/${path}`, { admin, object });
  const status = service.classify(scores);
  if (status !== 'ok') return hold(admin, object, status, service.pick(scores));
  return release(admin, object, known);
}

/** Da por buena la foto: la publica (si toca) y avisa a quien la subió */
async function release(admin, { name: path, bucket: bucketName, generation }, known) {
  const [meta] = await admin.storage().bucket(bucketName).file(path).getMetadata();
  if (String(meta.generation) !== String(generation)) return null;
  await publish(admin, path, bucketName, meta);
  await setStatus(admin, path, 'published');
  if (known.exists) await known.ref.delete();   // sustituye a una apartada en la misma ruta
  return 'ok';
}

/** Aparta la foto. scores = null: no se pudo analizar y la mira un admin. */
async function hold(admin, { name: path, bucket: bucketName, generation, md5Hash }, status, scores) {
  const ref = admin.firestore().collection('photo_checks').doc(checkId(path));
  const file = admin.storage().bucket(bucketName).file(path);
  const [meta] = await file.getMetadata();
  if (String(meta.generation) !== String(generation)) return null;   // ya la han sustituido: la nueva tiene su propio aviso
  const token = (meta.metadata || {}).firebaseStorageDownloadTokens || '';
  const held = admin.storage().bucket(bucketName).file(HELD + ref.id);
  const preview = crypto.randomUUID();
  // Atado a la versión analizada: si la sustituyen ahora mismo, ni se copia ni se borra la nueva
  await admin.storage().bucket(bucketName).file(path, { generation }).copy(held, metaOf(meta, preview));   // enlace nuevo: el que ya circulaba no la abre
  // El registro va antes que el borrado: si algo falla en medio, la foto nunca queda sin rastro
  await ref.set({ path, status, scores: scores || {}, md5: md5Hash || null, token,
    preview: urlOf(bucketName, HELD + ref.id, preview), at: admin.firestore.FieldValue.serverTimestamp() });
  try {
    await file.delete({ ignoreNotFound: true, ifGenerationMatch: generation });
  } catch (error) {
    if (error.code !== 412) throw error;
  }
  await setStatus(admin, path, status);
  return status;
}

/** Hasta 3 intentos de toda la revisión (repetirla es inofensivo): un corte momentáneo no deja la foto sin revisar */
async function retry(fn, wait = 1500) {
  for (let i = 1; ; i++) {
    try { return await fn(); } catch (error) {
      if (i === 3) throw error;
      await new Promise(r => setTimeout(r, wait * i));
    }
  }
}

/** Revisión con reintentos. Si no hay manera de analizarla no se publica: la mira un admin */
async function moderate(admin, object, annotate, wait = 1500, service = GOOGLE) {
  try {
    return await retry(() => checkPhoto(admin, object, annotate, service), wait);
  } catch (error) {
    await hold(admin, object, 'review', null);
    throw error;
  }
}

/** Un admin decide sobre una apartada: 'approve' la devuelve a su ruta con su enlace; 'reject' la deja apartada. */
async function applyDecision(admin, id, before, after, bucketName) {
  if (before.decision || !after.decision || after.status !== 'review') return null;
  const ref = admin.firestore().collection('photo_checks').doc(id);
  const bucket = admin.storage().bucket(bucketName);
  const held = bucket.file(HELD + id);
  if (after.decision !== 'approve') {
    await held.setMetadata({ metadata: { firebaseStorageDownloadTokens: crypto.randomUUID() } });   // el enlace de revisión deja de valer
    await ref.update({ status: 'blocked', preview: null });
    await setStatus(admin, after.path, 'blocked');
    return 'blocked';
  }
  const target = bucket.file(after.path);
  const [meta] = await held.getMetadata();
  // En su ruta ya hay otra foto más nueva, que tuvo su propio análisis: se queda la nueva
  if ((await target.exists())[0]) {
    await ref.update({ status: 'replaced', preview: null });
    return 'replaced';
  }
  await ref.update({ status: 'approved', preview: null });   // antes de copiar: la copia dispara checkPhoto
  try {
    await held.copy(target, { ...metaOf(meta, after.token || crypto.randomUUID()), preconditionOpts: { ifGenerationMatch: 0 } });
  } catch (error) {
    if (error.code === 412) { await ref.update({ status: 'replaced' }); return 'replaced'; }
    // No se pudo devolver: vuelve a la lista del admin en vez de perderse
    await ref.update({ status: 'review', preview: after.preview, decision: admin.firestore.FieldValue.delete() });
    throw error;
  }
  await retry(() => publish(admin, after.path, bucket.name, metaOf(meta, after.token)));
  await setStatus(admin, after.path, 'published');
  await held.delete({ ignoreNotFound: true });
  return 'approved';
}

module.exports = { GOOGLE, OPENAI, classify, classifyFeed, checkPhoto, moderate, applyDecision, checkId, HELD };
