// Foto de la sesión (auth.js): se iguala a la del perfil y nunca se borra la guardada.
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const src = readFileSync(new URL('../auth.js', import.meta.url), 'utf8');
const block = src.slice(src.indexOf('function kxResolveUserPhoto'), src.indexOf('// Check if user is admin and show admin menu'));

async function login({ session, saved, failAuth = false }) {
  const out = { painted: [], updated: null };
  const user = {
    uid: 'u1', displayName: 'Ana', photoURL: session,
    async updateProfile(d) { if (failAuth) throw new Error('sin red'); user.photoURL = d.photoURL; },
  };
  const ref = { get: async () => ({ exists: true, data: () => ({ photoURL: saved }) }), update: async d => { out.updated = d; } };
  const ctx = vm.createContext({
    console: { warn() {}, error() {} }, currentUser: user,
    updateAuthUI: u => out.painted.push(u.photoURL),
    db: { collection: () => ({ doc: () => ref }) },
    firebase: { firestore: { FieldValue: { serverTimestamp: () => 'ahora' } } },
  });
  vm.runInContext(block, ctx);
  await ctx.createUserDocument(user);
  return { ...out, user };
}

const CUSTOM = 'https://x/profile-photos%2Fu1.jpg';

describe('foto de la sesión', () => {
  it('sesión sin foto y perfil con foto: se muestra la del perfil y no se borra', async () => {
    const r = await login({ session: null, saved: 'https://x/a.jpg' });
    expect(r.painted).toEqual(['https://x/a.jpg']);
    expect(r.updated.photoURL).toBe('https://x/a.jpg');
  });
  it('la foto subida por la persona manda sobre la de la sesión', async () => {
    const r = await login({ session: 'https://x/google.jpg', saved: CUSTOM });
    expect(r.painted).toEqual([CUSTOM]);
    expect(r.updated.photoURL).toBe(CUSTOM);
  });
  it('sin ninguna foto no repinta ni escribe la foto', async () => {
    const r = await login({ session: null, saved: null });
    expect(r.painted).toEqual([]);
    expect('photoURL' in r.updated).toBe(false);
  });
  it('si ya coinciden no toca la sesión', async () => {
    expect((await login({ session: 'https://x/a.jpg', saved: 'https://x/a.jpg' })).painted).toEqual([]);
  });
  it('si falla la sesión, el perfil se actualiza igual', async () => {
    const r = await login({ session: null, saved: CUSTOM, failAuth: true });
    expect(r.updated.photoURL).toBe(CUSTOM);
  });
});
