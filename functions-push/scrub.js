// ================== SIN CORREOS EN LAS PROPUESTAS ==================
// Las aprobadas las lee cualquiera. Las apps ya instaladas todavía guardan el correo de quien envía o revisa: aquí se quita.
const FIELDS = ['createdByEmail', 'approvedBy', 'rejectedBy', 'editedBy'];
const COLLECTIONS = ['pending_routes', 'pending_poi', 'pending_sectors', 'pending_schools'];

/** Quita del documento los campos de autoría que lleven un correo; los identificadores se quedan. */
async function scrub(admin, after) {
  if (!after.exists) return 0;
  const found = FIELDS.filter(f => typeof after.get(f) === 'string' && after.get(f).includes('@'));
  if (!found.length) return 0;   // también corta aquí el aviso que provoca la propia limpieza
  const update = Object.fromEntries(found.map(f => [f, admin.firestore.FieldValue.delete()]));
  try {
    // Solo si sigue como en este aviso: si ha cambiado, ese cambio trae el suyo
    await after.ref.update(update, { lastUpdateTime: after.updateTime });
  } catch (error) {
    if (error.code === 5 || error.code === 9) return 0;   // ya no existe, o cambió
    throw error;
  }
  return found.length;
}

module.exports = { scrub, COLLECTIONS };
