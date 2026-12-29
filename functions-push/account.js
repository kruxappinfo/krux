// ================== BORRADO DE CUENTA ==================
// Al eliminarse una cuenta de Firebase Auth (desde cualquier versión de la app) el servidor borra lo que era de esa persona.
// Se puede repetir sin efectos: si se corta a medias, Google lo reintenta (failurePolicy en index.js).
//   Se borra      perfil y todo lo que cuelga (sesiones con GPS, entrenamientos, peso, tests…), publicaciones, comentarios, mensajes
//                 enviados, ascensos, avisos, seguimientos, fotos de vía y de rocódromo, votos sobre vías pendientes e incidencias.
//   Se conserva   sin nombre ni correo: vías, sectores y puntos aportados, fotos de sector (llevan los trazados), votos de grado, estado y aleje.
const crypto = require('node:crypto');
const { checkId, HELD } = require('./photos');

const PAGE = 200;
const GONE = { userId: 'eliminado', userName: 'Usuario eliminado' };
const SENT_PENDING = ['pending_routes', 'pending_poi', 'pending_sectors', 'pending_schools'];
const OPINIONS = ['aleje_votes', 'estado_votes', 'grade_votes'];

// Repite la consulta hasta vaciarla: cada documento tratado debe dejar de cumplirla
async function drain(query, handle) {
  for (;;) {
    const snap = await query.limit(PAGE).get();
    if (snap.empty) return;
    for (const doc of snap.docs) await handle(doc);
  }
}

// Recorre toda la consulta una vez, para documentos que la siguen cumpliendo después
async function walk(query, handle) {
  let last = null;
  for (;;) {
    const snap = await (last ? query.startAfter(last) : query).limit(PAGE).get();
    for (const doc of snap.docs) await handle(doc);
    if (snap.size < PAGE) return;
    last = snap.docs[snap.size - 1];
  }
}

/** Quita un comentario o respuesta y resta uno al contador de donde cuelga. Si otros le han respondido, queda vacío y sin autor. */
async function removeComment(db, FieldValue, doc, uid) {
  const parent = doc.ref.parent.parent;
  if (!parent) return doc.ref.delete();   // colección comments de la raíz: sin contador
  const isReply = doc.ref.parent.id === 'replies';
  if (!isReply) {
    const replies = await doc.ref.collection('replies').get();
    if (replies.docs.some(r => r.get('userId') !== uid)) {
      const clean = {};
      for (const k of ['timestamp', 'createdAt', 'likes', 'repliesCount']) if (doc.get(k) !== undefined) clean[k] = doc.get(k);
      return doc.ref.set({ ...clean, ...GONE, text: 'Comentario eliminado' });
    }
    for (const r of replies.docs) await r.ref.delete();
  }
  const counter = isReply ? 'repliesCount' : 'commentsCount';
  return db.runTransaction(async tx => {
    const [me, up] = await tx.getAll(doc.ref, parent);
    if (!me.exists) return;
    tx.delete(doc.ref);
    if (up.exists && up.get(counter) > 0) tx.update(parent, { [counter]: FieldValue.increment(-1) });
  });
}

/** Deshace un seguimiento en el perfil de la otra persona y le resta uno a su contador, solo si aún constaba. */
const unlink = (db, FieldValue, other, list, counter, uid) => db.runTransaction(async tx => {
  const profile = db.collection('users').doc(other), link = profile.collection(list).doc(uid);
  const [l, p] = await tx.getAll(link, profile);
  if (!l.exists) return;
  tx.delete(link);
  if (p.exists && ((p.get('stats') || {})[counter] || 0) > 0) tx.update(profile, { [`stats.${counter}`]: FieldValue.increment(-1) });
});

/** Borra un archivo y lo que la moderación guardó de él. */
async function removePhoto(db, bucket, path) {
  await bucket.file(path).delete({ ignoreNotFound: true });
  await bucket.file(HELD + checkId(path)).delete({ ignoreNotFound: true });
  await db.collection('photo_checks').doc(checkId(path)).delete();
  await db.collection('photo_status').doc(encodeURIComponent(path)).delete();
}

/** Borra los datos de una cuenta que ya no existe. Si una parte falla se intentan las demás, y al final avisa para reintentar. */
async function erase(admin, uid, bucketName) {
  if (typeof uid !== 'string' || !/^[A-Za-z0-9_-]{6,128}$/.test(uid)) throw new Error('uid no válido');
  const db = admin.firestore(), bucket = admin.storage().bucket(bucketName);
  const { FieldValue, FieldPath } = admin.firestore;
  const mine = (name, field) => db.collection(name).where(field, '==', uid);
  const failed = [];
  const step = async (name, run) => { try { await run(); } catch (error) { failed.push(`${name}: ${error.message}`); } };

  await step('publicaciones', () => drain(mine('posts', 'userId'), d => db.recursiveDelete(d.ref)));
  await step('comentarios', () => drain(db.collectionGroup('comments').where('userId', '==', uid), d => removeComment(db, FieldValue, d, uid)));
  await step('respuestas', () => drain(db.collectionGroup('replies').where('userId', '==', uid), d => removeComment(db, FieldValue, d, uid)));
  await step('me gusta', () => drain(db.collection('posts').where('likes', 'array-contains', uid), d => d.ref.update({ likes: FieldValue.arrayRemove(uid) })));
  await step('avisos enviados', () => drain(db.collectionGroup('notifications').where('fromUserId', '==', uid), d => d.ref.delete()));

  await step('mensajes', () => walk(db.collection('conversations').where('participants', 'array-contains', uid).orderBy(FieldPath.documentId()), async conv => {
    const messages = conv.ref.collection('messages');
    const latest = (await messages.orderBy('timestamp', 'desc').limit(1).get()).docs[0];
    // La lista de chats enseña el principio del último mensaje: se vacía antes de borrarlo
    if (latest && latest.get('senderId') === uid) await conv.ref.update({ lastMessage: '' });
    await drain(messages.where('senderId', '==', uid), m => m.ref.delete());
  }));

  for (const [name, field] of [['ascents', 'userId'], ['route_votes', 'uid'], ['route_incident_votes', 'uid'], ['gym_blocks_public', 'userId'], ['usernames', 'uid']]) {
    await step(name, () => drain(mine(name, field), d => d.ref.delete()));
  }

  await step('fotos de vía', () => drain(mine('route-photos', 'uploadedBy'), async d => {
    const path = d.get('storagePath');
    if (typeof path === 'string' && path.split('/')[0] === 'route-photos' && path.split('/')[2] === uid) await removePhoto(db, bucket, path);
    await db.collection('route-photo-tombstones').doc(d.id).set({ deletedBy: 'cuenta eliminada', deletedAt: FieldValue.serverTimestamp() });
    await d.ref.delete();
  }));
  // Horarios, precios o enlaces de un rocódromo se quedan sin autor; las fotos se borran
  await step('rocódromos', () => drain(mine('gym_info', 'authorId'), d => (d.get('kind') === 'photo'
    ? d.ref.delete() : d.ref.update({ authorId: 'eliminado', authorName: 'Usuario eliminado' }))));

  for (const name of SENT_PENDING) {
    await step(name, () => walk(mine(name, 'createdBy').orderBy(FieldPath.documentId()), async d => {
      if (d.get('createdByEmail') !== undefined) await d.ref.update({ createdByEmail: FieldValue.delete() });
    }));
  }
  await step('sugerencias', () => drain(mine('routeSuggestions', 'userId'), d => d.ref.update({
    userId: 'eliminado', userEmail: FieldValue.delete(), userName: FieldValue.delete() })));
  await step('denuncias', () => drain(mine('gym_reports', 'reporterId'), d => d.ref.update({ reporterId: 'eliminado', reporterName: 'Usuario eliminado' })));
  await step('denuncias de publicaciones', () => drain(mine('post_reports', 'reporterId'), d => d.ref.update({ reporterId: 'eliminado' })));

  // Cada voto está en votes.{uid}: el valor se queda, bajo un identificador al azar
  for (const name of OPINIONS) {
    const field = new FieldPath('votes', uid);
    await step(name, () => drain(db.collection(name).where(field, '>=', 0), d => d.ref.update(
      field, FieldValue.delete(), new FieldPath('votes', 'baja_' + crypto.randomBytes(9).toString('hex')), d.get(field))));
  }

  await step('seguidos', () => walk(db.collection('users').doc(uid).collection('following').orderBy(FieldPath.documentId()),
    d => unlink(db, FieldValue, d.id, 'followers', 'followersCount', uid)));
  await step('seguidores', () => walk(db.collection('users').doc(uid).collection('followers').orderBy(FieldPath.documentId()),
    d => unlink(db, FieldValue, d.id, 'following', 'followingCount', uid)));

  for (const folder of ['profile-photos', 'posts', 'gym-photos', 'gym-blocks']) {
    const prefix = `${folder}/${uid}/`;
    await step(prefix, async () => {
      await bucket.deleteFiles({ prefix });
      // Fotos que la moderación había apartado: ya no están en su carpeta
      await drain(db.collection('photo_checks').where('path', '>=', prefix).where('path', '<', prefix + '\uf8ff'), d => removePhoto(db, bucket, d.get('path')));
      const key = encodeURIComponent(prefix);
      await drain(db.collection('photo_status').where(FieldPath.documentId(), '>=', key).where(FieldPath.documentId(), '<', key + '\uf8ff'), d => d.ref.delete());
    });
  }

  await step('solicitud y permisos', async () => {
    await db.collection('spotter_requests').doc(uid).delete();
    await db.collection('admins').doc(uid).delete();
  });
  // El perfil, lo último: los seguidos y seguidores de los pasos anteriores salen de él
  if (!failed.length) await step('perfil', () => db.recursiveDelete(db.collection('users').doc(uid)));
  if (failed.length) throw new Error(failed.join(' | '));
}

module.exports = { erase };
