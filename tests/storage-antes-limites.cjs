// Deshace los límites de subida del 2026-12-29 (fotos de perfil y publicaciones) para comparar storage.rules con la propuesta 0c.
module.exports = (st) => st
  .replace(/\/\/ 1\. Fotos de perfil:[^\n]*\n[^\n]*\/\/[^\n]*octet-stream[^\n]*\n/, '// 1. Fotos de perfil: solo el dueño escribe. Sin límite de tamaño ni de tipo (igual que hoy: las apps antiguas suben el original sin reducir).\n')
  .replace(/(match \/(?:profile-photos|posts)\/\{userId\}\/\{allPaths=\*\*\} \{\n      allow read: if true;\n)      allow create, update:[\s\S]*?allow delete: [^\n]*\n/g,
    '$1      allow write: if signedIn() && request.auth.uid == userId;\n')
  .replace(/    \/\/ SVG queda fuera:[\s\S]*?(?=    function isImage\(\))/, '');
