const path = require('node:path');
const ROOT = path.resolve(__dirname, '../../..');
// Bloques de la ficha del rocódromo (gym_blocks_public), contra el emulador local y firestore.rules: los lee cualquiera
// (también sin sesión), los escribe solo su autor y solo si su bloque privado existe; los borra su autor o un admin.
// Uso: tests/integration/emulator.sh start && node tests/integration/rules/gym-blocks-public-rules.cjs
const firebase = require(path.join(ROOT, 'node_modules/firebase/compat/app'));
require(path.join(ROOT, 'node_modules/firebase/compat/auth'));
require(path.join(ROOT, 'node_modules/firebase/compat/firestore'));

const mk = async (name, email) => {
  const app = firebase.initializeApp({ apiKey: 'fake', projectId: 'demo-krux-audit', authDomain: 'x' }, name);
  app.auth().useEmulator('http://127.0.0.1:9109', { disableWarnings: true });
  const db = app.firestore(); db.useEmulator('127.0.0.1', 8089);
  if (!email) return { db, uid: null };
  let cred;
  try { cred = await app.auth().createUserWithEmailAndPassword(email, 'password123'); }
  catch (e) { cred = await app.auth().signInWithEmailAndPassword(email, 'password123'); }
  return { db, uid: cred.user.uid };
};
const FV = firebase.firestore.FieldValue;

const results = [];
const expect = async (label, promise, shouldPass) => {
  let ok;
  try { await promise; ok = true; } catch (e) { ok = false; if (!/permission|PERMISSION|unauthorized/i.test(String(e.code + e.message))) label += ` (error inesperado: ${e.code})`; }
  results.push({ label, pass: ok === shouldPass, expected: shouldPass ? 'permitido' : 'denegado', got: ok ? 'permitido' : 'denegado' });
};

(async () => {
  const A = await mk('a', 'pubblocks-a@test.local');
  const B = await mk('b', 'pubblocks-b@test.local');
  const anon = await mk('anon', null);
  const colA = A.db.collection('users').doc(A.uid).collection('gym_blocks');
  const id = colA.doc().id, other = colA.doc().id;
  const URL = 'https://firebasestorage.googleapis.com/v0/b/x/o/gym-blocks%2Fa.jpg?alt=media&token=t';
  const priv = (over = {}) => ({
    userId: A.uid, gymId: 'roco-1', gymName: 'Sharma', ascentId: 'asc1', ascentRouteId: 'gym_1', type: 'boulder', grade: '6B',
    name: '', color: 'amarillo', date: '2026-11-26', style: 'flash',
    photoPath: `gym-blocks/${A.uid}/${id}.jpg`, photoUrl: URL, thumbUrl: URL, w: 1600, h: 1200,
    holds: [{ t: 'start', p: [0.1, 0.1, 0.2, 0.1, 0.2, 0.2], s: [0.15, 0.15] }],
    createdAt: FV.serverTimestamp(), updatedAt: FV.serverTimestamp(), ...over
  });
  const pub = (uid, over = {}) => ({
    userId: uid, authorName: 'Ana', gymId: 'roco-1', gymName: 'Sharma', type: 'boulder', grade: '6B', name: '', color: 'amarillo',
    date: '2026-11-26', photoUrl: URL, thumbUrl: URL, w: 1600, h: 1200, holds: [{ t: 'start', p: [0.1, 0.1, 0.2, 0.1, 0.2, 0.2] }],
    createdAt: FV.serverTimestamp(), updatedAt: FV.serverTimestamp(), ...over
  });
  const pubA = A.db.collection('gym_blocks_public'), pubB = B.db.collection('gym_blocks_public'), pubAnon = anon.db.collection('gym_blocks_public');

  // Bloque privado con la marca de compartir
  await expect('A crea su bloque marcado para la ficha', colA.doc(id).set(priv({ shared: true })), true);
  await expect('A cambia shared (merge)', colA.doc(id).set({ shared: false, updatedAt: FV.serverTimestamp() }, { merge: true }), true);
  await expect('A no pone shared que no sea sí/no', colA.doc(id).set({ shared: 'si', updatedAt: FV.serverTimestamp() }, { merge: true }), false);

  // Copia pública
  await expect('A publica su bloque en la ficha', pubA.doc(id).set(pub(A.uid)), true);
  await expect('A actualiza las presas de la copia', pubA.doc(id).set(pub(A.uid, { holds: [] })), true);
  await expect('A conserva la fecha de creación del original', pubA.doc(id).set(pub(A.uid, { createdAt: new Date(2026, 9, 1) })), true);
  await expect('A no publica un bloque que no existe', pubA.doc(other).set(pub(A.uid)), false);
  await expect('A no publica a nombre de B', pubA.doc(id).set(pub(B.uid)), false);
  await expect('A no guarda campos extra', pubA.doc(id).set(pub(A.uid, { style: 'flash' })), false);
  await expect('A no pone una foto fuera de Firebase Storage', pubA.doc(id).set(pub(A.uid, { photoUrl: 'https://malo.example/x.jpg' })), false);
  await expect('A no deja el rocódromo vacío', pubA.doc(id).set(pub(A.uid, { gymId: '' })), false);
  await expect('A no inventa la fecha de cambio', pubA.doc(id).set(pub(A.uid, { updatedAt: new Date(2000, 0, 1) })), false);
  await expect('A no guarda más de 60 presas', pubA.doc(id).set(pub(A.uid, { holds: Array.from({ length: 61 }, () => ({ t: 'hand' })) })), false);

  await expect('B lee los bloques del rocódromo', pubB.where('gymId', '==', 'roco-1').get(), true);
  await expect('Sin sesión se leen los bloques del rocódromo', pubAnon.where('gymId', '==', 'roco-1').get(), true);
  await expect('A lista sus copias públicas', pubA.where('userId', '==', A.uid).get(), true);
  await expect('B no modifica la copia de A', pubB.doc(id).set(pub(B.uid)), false);
  await expect('B no borra la copia de A', pubB.doc(id).delete(), false);
  await expect('Sin sesión no se publica', pubAnon.doc(id).set(pub(A.uid)), false);
  await expect('B sigue sin leer el bloque privado de A', B.db.collection('users').doc(A.uid).collection('gym_blocks').doc(id).get(), false);

  await expect('A guarda el ascenso del bloque en la copia', pubA.doc(id).set(pub(A.uid, { ascentId: 'asc1' })), true);
  await expect('A no pone un ascentId que no es texto', pubA.doc(id).set(pub(A.uid, { ascentId: 5 })), false);

  // Sesión compartida: A avisa a B una vez por sesión; B guarda SU ascenso marcado desde el resumen
  const notifB = (over = {}) => ({ type: 'session_shared', text: 'ha compartido contigo la sesión', fromUserId: A.uid, fromUserName: 'Ana', fromUserPhoto: '',
    read: false, createdAt: FV.serverTimestamp(), sessionId: 's1', sessionType: 'gym', schoolName: 'Sharma', startedAt: 1, ...over });
  const nB = A.db.collection('users').doc(B.uid).collection('notifications');
  await expect('A avisa a B de la sesión compartida', nB.doc(`session_shared_${A.uid}_s1`).set(notifB()), true);
  await expect('A no avisa con un id ajeno', nB.doc(`session_shared_${B.uid}_s1`).set(notifB()), false);
  await expect('A no avisa con un tipo inventado', nB.doc(`session_sharedx_${A.uid}_s1`).set(notifB({ type: 'session_sharedx' })), false);
  await expect('B lee su aviso', B.db.collection('users').doc(B.uid).collection('notifications').doc(`session_shared_${A.uid}_s1`).get(), true);
  const ascA = A.db.collection('ascents').doc(), ascB = B.db.collection('ascents').doc();
  await expect('A registra un ascenso de la sesión', ascA.set({ userId: A.uid, routeName: 'Boulder azul', grade: '6A', style: 'flash', sessionId: 's1', companions: [B.uid], date: new Date() }), true);
  await expect('B lee los ascensos de la sesión de A', B.db.collection('ascents').where('userId', '==', A.uid).where('sessionId', '==', 's1').get(), true);
  await expect('B guarda su propio ascenso desde el resumen', ascB.set({ userId: B.uid, routeName: 'Boulder azul', grade: '6A', style: 'redpoint', taggedBy: A.uid, sourceAscentId: ascA.id, sourceSessionId: 's1', date: new Date() }), true);
  await expect('B lista sus ascensos de esa sesión', B.db.collection('ascents').where('userId', '==', B.uid).where('sourceSessionId', '==', 's1').get(), true);
  await expect('B cambia su estilo', ascB.update({ style: 'onsight' }), true);
  await expect('B no cambia el ascenso de A', B.db.collection('ascents').doc(ascA.id).update({ style: 'onsight' }), false);
  await expect('B quita su ascenso («No la hice»)', ascB.delete(), true);
  await expect('A corrige su ascenso de la sesión', ascA.update({ style: 'onsight', grade: '6A+' }), true);
  await expect('A borra su ascenso de prueba', ascA.delete(), true);

  await expect('A deja de compartirlo (borra la copia)', pubA.doc(id).delete(), true);
  await expect('A borra una copia que ya no existe', pubA.doc(id).delete(), true);
  await expect('A borra su bloque', colA.doc(id).delete(), true);

  const failed = results.filter(r => !r.pass);
  results.forEach(r => console.log((r.pass ? 'OK  ' : 'FALLA') + ' ' + r.label + (r.pass ? '' : `  → esperado ${r.expected}, obtenido ${r.got}`)));
  console.log(`\n${results.length - failed.length}/${results.length} correctas`);
  process.exit(failed.length ? 1 : 0);
})().catch(e => { console.error('ERROR', e); process.exit(1); });
