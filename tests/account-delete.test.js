// Eliminar cuenta y correo del perfil (auth.js): la app solo elimina la cuenta; los datos los borra el servidor (functions-push/account.js).
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const read = f => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
const src = read('auth.js');

async function remove({ answers = [true, true], fail = null } = {}) {
  const log = [];
  const ctx = vm.createContext({
    console: { error() {} }, setTimeout() {}, kxFriendlyError: () => '',
    showConfirm: async () => answers.shift(), showToast: t => log.push(t),
    db: new Proxy({}, { get() { throw new Error('la app no debe tocar datos'); } }),
    firebase: { auth: () => ({ currentUser: { uid: 'u1', async delete() { if (fail) throw fail; log.push('cuenta'); } } }) },
  });
  vm.runInContext(src.slice(src.indexOf('async function deleteAccount'), src.indexOf('// SOLO LOCAL')), ctx);
  return { result: await ctx.deleteAccount(), log };
}

describe('eliminar cuenta', () => {
  it('elimina la cuenta sin tocar datos desde el móvil', async () => {
    expect(await remove()).toEqual({ result: true, log: ['cuenta', 'Cuenta eliminada'] });
  });
  it('sin las dos confirmaciones no hace nada', async () => {
    expect(await remove({ answers: [true, false] })).toEqual({ result: false, log: [] });
  });
  it('si Firebase pide entrar otra vez, lo explica', async () => {
    const r = await remove({ fail: Object.assign(new Error('x'), { code: 'auth/requires-recent-login' }) });
    expect(r.result).toBe(false);
    expect(r.log.join()).toMatch(/vuelve a iniciar/);
  });
});

describe('correos', () => {
  it('el perfil nuevo no lleva el correo', async () => {
    let saved;
    const ctx = vm.createContext({
      console, firebase: { firestore: { FieldValue: { serverTimestamp: () => 'ahora' } } },
      db: { collection: () => ({ doc: () => ({ get: async () => ({ exists: false }), set: async d => { saved = d; } }) }) },
    });
    vm.runInContext(src.slice(src.indexOf('async function createUserDocument'), src.indexOf('// Check if user is admin and show admin menu')), ctx);
    await ctx.createUserDocument({ uid: 'u1', displayName: 'Ana', email: 'ana@test.local', photoURL: null });
    expect(saved.displayName).toBe('Ana');
    expect(JSON.stringify(saved)).not.toContain('ana@test.local');
  });
  it('ni el generador de iniciales ni las propuestas los reciben', () => {
    expect(src).not.toMatch(/ui-avatars[^\n]*(email|userName)/);
    expect(read('dev-route-editor.js')).not.toMatch(/createdByEmail/);
    for (const f of ['admin.js', 'admin-routes.js', 'spotter-approval.js']) expect(read(f)).not.toMatch(/(approvedBy|rejectedBy|editedBy|resolvedBy): \w+\.email/);
  });
});
