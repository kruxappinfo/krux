// ================== PUSH DE KRUX ==================
// Cada notificación nueva de la app (users/{uid}/notifications/{id}, la campana) se envía también como push a los
// dispositivos del usuario (app nativa y web instalada): tokens de FCM en users/{uid}/push_tokens/{id} (los guarda push.js). Los tokens que FCM da por
// caducados se borran. Codebase «push»: se despliega aparte de las funciones que ya hay en el proyecto.
//   firebase deploy --only functions:push

const functions = require('firebase-functions/v1');
const admin = require('firebase-admin');
const community = require('./community');
const photos = require('./photos');
const account = require('./account');
const counters = require('./counters');
const { scrub, COLLECTIONS } = require('./scrub');

admin.initializeApp();

const MAX_BODY = 180;
const DEAD_TOKEN = new Set([
  'messaging/registration-token-not-registered',
  'messaging/invalid-registration-token',
  'messaging/invalid-argument'
]);

// Texto plano a partir del HTML de la notificación (la campana lo pinta como HTML; el push no admite marcado)
function plain(html) {
  return String(html || '')
    .replace(/<br\s*\/?>/gi, ' ')
    .replace(/<[^>]*>/g, '')
    .replace(/&nbsp;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ')
    .trim();
}

function message(n) {
  const from = plain(n.fromUserName) || 'Alguien';
  let body;
  if (n.type === 'ascent_tag' && n.tag) {
    const t = n.tag;
    body = `${from} te ha añadido como compañero en ${t.routeName || 'una vía'}${t.grade ? ` (${t.grade})` : ''}. Confírmalo para añadirlo a tu registro.`;
  } else {
    // Las notificaciones antiguas de seguimiento ya traen el nombre al principio del texto
    const text = plain(n.text);
    body = text.startsWith(from) ? text : `${from} ${text}`;
  }
  if (body.length > MAX_BODY) body = body.slice(0, MAX_BODY - 1).trimEnd() + '…';
  return { title: 'Roka', body };
}

exports.pushOnNotification = functions.firestore
  .document('users/{uid}/notifications/{notificationId}')
  .onCreate(async (snap, context) => {
    const n = snap.data() || {};
    const { uid, notificationId } = context.params;
    if (!n.type || n.fromUserId === uid) return null;

    const tokensSnap = await admin.firestore().collection('users').doc(uid).collection('push_tokens').get();
    if (tokensSnap.empty) return null;
    const docs = tokensSnap.docs.filter(d => typeof d.get('token') === 'string');
    if (!docs.length) return null;

    const { title, body } = message(n);
    const data = {
      notificationId: String(notificationId),
      type: String(n.type),
      fromUserId: String(n.fromUserId || ''),
      postId: String(n.postId || '')
    };
    const res = await admin.messaging().sendEachForMulticast({
      tokens: docs.map(d => d.get('token')),
      notification: { title, body },
      data,
      android: { priority: 'high', notification: { channelId: 'krux_default', sound: 'default' } },
      apns: { payload: { aps: { sound: 'default' } } },
      webpush: { headers: { Urgency: 'high', TTL: '86400' } }   // web instalada: lo muestra sw.js
    });

    const dead = [];
    res.responses.forEach((r, i) => {
      if (!r.success && r.error && DEAD_TOKEN.has(r.error.code)) dead.push(docs[i].ref.delete());
    });
    await Promise.all(dead);
    functions.logger.info('push', { type: n.type, sent: res.successCount, failed: res.failureCount, removed: dead.length });
    return null;
  });

// Voto sobre una vía pendiente: el servidor recuenta y decide (community.js)
exports.onRouteVote = functions.firestore
  .document('route_votes/{voteId}')
  .onWrite(async change => {
    const vote = change.after.exists ? change.after.data() : change.before.data();
    if (!vote || typeof vote.routeId !== 'string' || !vote.routeId) return null;
    const status = await community.recount(admin, vote.routeId);
    functions.logger.info('voto de vía', { routeId: vote.routeId, status });
    return null;
  });

// Foto nueva en Storage: la moderación decide si se queda, se aparta o espera a un admin (photos.js).
// La clave está en el almacén de secretos de Google (firebase functions:secrets:set OPENAI_API_KEY).
exports.onPhotoUpload = functions
  .runWith({ timeoutSeconds: 60, memory: '512MB', secrets: ['OPENAI_API_KEY'], failurePolicy: true })
  .storage.object()
  .onFinalize(async object => {
    let pending = null;
    try {
      const status = await photos.moderate(admin, object);   // repetirla en un reintento es inofensivo
      if (status) functions.logger.info('foto', { path: object.name, status });
    } catch (error) {
      functions.logger.error('foto sin revisar', { path: object.name, error: error.message });
      if (error.unheld) pending = error;
    }
    // Si esto falla, el error sale y Google lo reintenta: sin apuntarla, la foto podría quedarse
    if (await account.noteOrphan(admin, object)) functions.logger.info('foto de una cuenta eliminada');
    if (pending) throw pending;
    return null;
  });

exports.onPhotoDecision = functions.firestore
  .document('photo_checks/{id}')
  .onUpdate((change, context) => photos.applyDecision(admin, context.params.id, change.before.data(), change.after.data()));

// Cuenta eliminada: el servidor borra sus datos (account.js). Si algo falla, Google lo reintenta durante días.
exports.onAccountDeleted = functions
  .runWith({ timeoutSeconds: 540, memory: '512MB', failurePolicy: true })
  .auth.user()
  .onDelete(async user => {
    await account.erase(admin, user.uid, undefined, user.email);
    functions.logger.info('cuenta eliminada');
    return null;
  });

// Segunda pasada, cada hora: lo que se escribiera con la sesión aún abierta (account.js)
exports.sweepDeletedAccounts = functions
  .runWith({ timeoutSeconds: 540, memory: '512MB' })
  .pubsub.schedule('every 60 minutes')
  .onRun(async () => {
    const done = await account.sweep(admin);
    if (done) functions.logger.info('segunda pasada', { cuentas: done });
    return null;
  });

// El perfil lo puede leer cualquiera con sesión: el correo no se guarda en él. Las apps antiguas aún lo escriben al crearlo.
exports.onProfileCreated = functions.firestore
  .document('users/{uid}')
  .onCreate(snap => (snap.get('email') === undefined ? null
    : snap.ref.update({ email: admin.firestore.FieldValue.delete() })));

// Propuestas: las apps antiguas escriben el correo al enviarlas o revisarlas (scrub.js)
const scrubOn = collection => functions
  .runWith({ failurePolicy: true })
  .firestore.document(`${collection}/{id}`)
  .onWrite(change => scrub(admin, change.after).then(() => null));
const [routes, poi, sectors, schools] = COLLECTIONS.map(scrubOn);
Object.assign(exports, { onPendingRouteEmail: routes, onPendingPoiEmail: poi, onPendingSectorEmail: sectors, onPendingSchoolEmail: schools });

// Comentarios y respuestas creados o borrados: el contador se vuelve a contar (counters.js). Editar uno no cuenta.
const recountOn = (document, parentOf, sub, field) => functions
  .runWith({ failurePolicy: true, maxInstances: 5 })
  .firestore.document(document)
  .onWrite((change, context) => (change.before.exists === change.after.exists ? null
    : counters.recount(admin, parentOf(context.params), sub, field)));
exports.onPostComment = recountOn('posts/{postId}/comments/{commentId}',
  p => `posts/${p.postId}`, 'comments', 'commentsCount');
exports.onCommentReply = recountOn('posts/{postId}/comments/{commentId}/replies/{replyId}',
  p => `posts/${p.postId}/comments/${p.commentId}`, 'replies', 'repliesCount');

exports._test = { plain, message };
