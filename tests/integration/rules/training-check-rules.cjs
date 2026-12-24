// INC-01 · users/{uid}/training_check/current (mes de nacimiento declarado), contra el emulador local.
// Se evalúan las reglas que tenga cargadas el emulador (ver ../emulator.sh). No toca producción.
const path = require('node:path');
const ROOT = path.resolve(__dirname, '../../..');
const firebase = require(path.join(ROOT, 'node_modules/firebase/compat/app'));
require(path.join(ROOT, 'node_modules/firebase/compat/auth'));
require(path.join(ROOT, 'node_modules/firebase/compat/firestore'));

const app = name => {
  const a = firebase.initializeApp({ apiKey: 'fake', projectId: 'demo-krux-audit', authDomain: 'x' }, name);
  a.auth().useEmulator('http://127.0.0.1:9109', { disableWarnings: true });
  const db = a.firestore(); db.useEmulator('127.0.0.1', 8089);
  return { a, db };
};
const mk = async name => {
  const { a, db } = app(name);
  const id = `${name}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  const cred = await a.auth().createUserWithEmailAndPassword(`${id}${String.fromCharCode(64)}prueba.test`, 'password123');
  return { db, uid: cred.user.uid };
};
const FV = firebase.firestore.FieldValue;
const results = [];
const expect = async (label, promise, shouldPass) => {
  let ok, extra = '';
  try { await promise(); ok = true; } catch (e) { ok = false; if (!/permission|PERMISSION/i.test(String(e.code + e.message))) extra = ` (error inesperado: ${e.code})`; }
  results.push(ok === shouldPass && !extra);
  console.log(`${ok === shouldPass && !extra ? 'OK   ' : 'FALLA'} ${label} → ${ok ? 'permitido' : 'denegado'}${extra}`);
};

(async () => {
  const A = await mk('a'), B = await mk('b'), N = app('anonimo');
  const ref = (who, owner, id = 'current') => who.db.collection('users').doc(owner.uid).collection('training_check').doc(id);
  const doc = extra => Object.assign({ schemaVersion: 1, birthMonth: '1990-05', updatedAt: FV.serverTimestamp() }, extra);

  await expect('dueño guarda su fecha', () => ref(A, A).set(doc()), true);
  await expect('dueño la lee', () => ref(A, A).get(), true);
  await expect('dueño la corrige', () => ref(A, A).set(doc({ birthMonth: '1991-06' })), true);
  await expect('otro usuario NO la lee', () => ref(B, A).get(), false);
  await expect('otro usuario NO la escribe', () => ref(B, A).set(doc()), false);
  await expect('otro usuario NO la borra', () => ref(B, A).delete(), false);
  await expect('sin sesión NO se lee', () => ref(N, A).get(), false);
  await expect('sin sesión NO se escribe', () => ref(N, A).set(doc()), false);
  await expect('otro usuario NO lista la colección ajena', () => B.db.collection('users').doc(A.uid).collection('training_check').get(), false);
  await expect('NO hay consulta de grupo sobre las fechas', () => B.db.collectionGroup('training_check').get(), false);
  for (const [label, v] of [['mes 13', '1990-13'], ['mes 00', '1990-00'], ['sin mes', '1990'], ['con día', '1990-05-01'], ['texto', 'abcd-ef'], ['número', 199005], ['vacío', ''], ['nulo', null], ['año fuera de rango', '1800-05']]) {
    await expect(`formato rechazado: ${label}`, () => ref(A, A).set(doc({ birthMonth: v })), false);
  }
  await expect('campo de más rechazado', () => ref(A, A).set(doc({ adult: true })), false);
  await expect('sin birthMonth rechazado', () => ref(A, A).set({ schemaVersion: 1, updatedAt: FV.serverTimestamp() }), false);
  await expect('schemaVersion distinta rechazada', () => ref(A, A).set(doc({ schemaVersion: 2 })), false);
  await expect('fecha de escritura inventada rechazada', () => ref(A, A).set(doc({ updatedAt: new Date(2000, 0, 1) })), false);
  await expect('otro id de documento rechazado', () => ref(A, A, 'x').set(doc()), false);
  await expect('dueño la borra', () => ref(A, A).delete(), true);
  console.log(`\n${results.filter(Boolean).length}/${results.length}`);
  process.exit(results.every(Boolean) ? 0 : 1);
})().catch(e => { console.error(e); process.exit(2); });
