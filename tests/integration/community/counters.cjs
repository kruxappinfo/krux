// Recuento de comentarios y respuestas (counters.js) contra el emulador de Firestore. Con emu.sh (8089).
const path = require('node:path');
const R = path.resolve(__dirname, '../../..');
process.env.FIRESTORE_EMULATOR_HOST = '127.0.0.1:8089';
const admin = require(path.join(R, 'functions-push/node_modules/firebase-admin'));
admin.initializeApp({ projectId: 'demo-krux-audit' });
const { recount } = require(path.join(R, 'functions-push/counters.js'));
let ok = 0, bad = 0;
const check = (l, c) => { c ? ok++ : bad++; console.log(c ? 'PASS' : 'FAIL', l); };

(async () => {
  const db = admin.firestore(), P = db.doc('posts/cnt' + Date.now());
  const get = async (ref, f) => (await ref.get()).get(f);
  await P.set({ userId: 'a', commentsCount: 500 });
  await P.collection('comments').doc('c1').set({ userId: 'a', repliesCount: -4 });
  await P.collection('comments').doc('c2').set({ userId: 'b' });
  await recount(admin, P.path, 'comments', 'commentsCount');
  check('un contador inflado vuelve al número real', await get(P, 'commentsCount') === 2);
  const C = P.collection('comments').doc('c1');
  await C.collection('replies').doc('r1').set({ userId: 'b' });
  await recount(admin, C.path, 'replies', 'repliesCount');
  check('un contador negativo de respuestas se corrige', await get(C, 'repliesCount') === 1);
  await recount(admin, P.path, 'comments', 'commentsCount');
  check('las respuestas no cuentan en la publicación', await get(P, 'commentsCount') === 2);
  await C.collection('replies').doc('r1').delete(); await C.delete();
  await recount(admin, P.path, 'comments', 'commentsCount');
  check('al borrar baja', await get(P, 'commentsCount') === 1);
  await recount(admin, C.path, 'replies', 'repliesCount');
  check('un comentario ya borrado no resucita', !(await C.get()).exists);
  await P.collection('comments').doc('c3').set({ userId: 'a' });
  await P.update({ commentsCount: 77 });
  await recount(admin, P.path, 'comments', 'commentsCount', 2);
  check('al llegar al tope no se toca el contador', await get(P, 'commentsCount') === 77);
  await recount(admin, P.path, 'comments', 'commentsCount', 3);
  check('por debajo del tope sí', await get(P, 'commentsCount') === 2);
  console.log(`RESULTADO ${ok} ok, ${bad} fallos`); process.exit(bad ? 1 : 0);
})().catch(e => { console.log('FAIL fatal', e.message); process.exit(2); });
