// ================== CONTADORES DE COMENTARIOS ==================
// commentsCount (publicación: sus comentarios, sin respuestas) y repliesCount (comentario: sus respuestas) los mueve la app
// de uno en uno, y las reglas no pueden comprobar que haya un comentario detrás. Aquí se vuelven a contar cada vez que
// se crea o se borra uno, así que un número falseado se corrige solo. Las apps instaladas no cambian.
// Se cuenta como mucho hasta LIMIT: así cada recuento cuesta lo mismo (una lectura) haya los que haya. Por encima
// se deja el número que lleve la app.
const LIMIT = 1000;

async function recount(admin, parentPath, sub, field, limit = LIMIT) {
  const db = admin.firestore(), parent = db.doc(parentPath);
  return db.runTransaction(async tx => {
    const snap = await tx.get(parent);
    if (!snap.exists) return null;   // se ha borrado la publicación o el comentario entero
    const total = (await tx.get(parent.collection(sub).limit(limit).count())).data().count;
    if (total >= limit) return null;
    if (snap.get(field) !== total) tx.update(parent, { [field]: total });
    return total;
  });
}

module.exports = { recount };
