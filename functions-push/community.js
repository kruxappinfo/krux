// ================== VOTOS DE LA COMUNIDAD ==================
// Una vía pendiente la confirman o la descartan quienes han estado allí. El recuento se hace aquí y no en la app:
// así nadie puede publicarse ni borrar una vía escribiendo el resultado.
// Voto: route_votes/{vía}_{uid} = { routeId, uid, vote: 'yes' | 'no', at }

const THRESHOLD = 3;                                    // puntos netos para publicar (+3) o descartar (−3)
const WEIGHTS = { user: 1, spotter: 2, admin: 3 };
const CREATOR_POINTS = 10;                              // los mismos que da un admin (spotter-approval.js)

const weightOf = role => WEIGHTS[role] || WEIGHTS.user;

/** Recuento. roles: { uid: 'spotter' | 'admin' }. Quien propone la vía no puntúa. */
function tally(votes, roles, creatorUid) {
  let yes = 0, no = 0;
  votes.forEach(v => {
    if (v.uid === creatorUid) return;
    if (v.vote === 'yes') yes += weightOf(roles[v.uid]);
    else if (v.vote === 'no') no += weightOf(roles[v.uid]);
  });
  const net = yes - no;
  return { yes, no, status: net >= THRESHOLD ? 'approved' : net <= -THRESHOLD ? 'rejected' : 'pending' };
}

/** Recalcula una vía desde cero en una transacción: dos votos a la vez no se pisan y repetirlo no suma dos veces. */
async function recount(admin, routeId) {
  const db = admin.firestore();
  const { FieldValue } = admin.firestore;
  const routeRef = db.collection('pending_routes').doc(routeId);
  return db.runTransaction(async tx => {
    const route = await tx.get(routeRef);
    if (!route.exists || route.get('status') !== 'pending') return null;   // ya decidida: los votos no la cambian
    const votes = (await tx.get(db.collection('route_votes').where('routeId', '==', routeId))).docs.map(d => d.data());
    const creator = route.get('createdBy') || null;
    const uids = [...new Set([...votes.map(v => v.uid), creator].filter(Boolean))];
    const roles = {};
    if (uids.length) {
      (await tx.getAll(...uids.map(u => db.collection('admins').doc(u)))).forEach(d => { if (d.exists) roles[d.id] = d.get('role'); });
    }
    const { yes, no, status } = tally(votes, roles, creator);
    const update = { votesYes: yes, votesNo: no };
    if (status === 'approved') {
      Object.assign(update, { status, approvedAt: FieldValue.serverTimestamp(), approvedBy: 'comunidad' });
      if (creator && roles[creator] === 'spotter' && !route.get('pointsAwarded')) {
        update.pointsAwarded = CREATOR_POINTS;
        tx.update(db.collection('admins').doc(creator), { points: FieldValue.increment(CREATOR_POINTS) });
      }
    } else if (status === 'rejected') {
      Object.assign(update, { status, rejectedAt: FieldValue.serverTimestamp(), rejectedBy: 'comunidad', rejectionReason: 'Votada como inexistente' });
    }
    tx.update(routeRef, update);
    return status;
  });
}

module.exports = { tally, recount, THRESHOLD };
