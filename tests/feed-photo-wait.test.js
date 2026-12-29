// Feed: nada se publica hasta que todas las fotos pasan la revisión
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import vm from 'node:vm';

const grab = (file, name) => {
  const src = fs.readFileSync(file, 'utf8');
  const start = src.search(new RegExp(`^(async )?function ${name}\\(`, 'm'));
  return src.slice(start, src.indexOf('\n}\n', start) + 2);
};

async function publish(results) {
  const log = { posts: [], toasts: [], order: [] };
  const names = Object.keys(results);
  const btn = { classList: { add() {}, remove() {} } };
  const ctx = vm.createContext({
    console: { log() {}, warn() {}, error() {} }, log() {}, setTimeout: () => 0, clearTimeout() {}, Date, Promise,
    currentUser: { uid: 'u', displayName: 'Luz' }, KX_IMAGE_CACHE_CONTROL: 'x', postMentionAutocomplete: null,
    postData: { text: '', media: names.map(name => ({ kind: 'photo', file: { name, type: 'image/jpeg' } })), ascents: [] },
    document: { getElementById: () => btn }, showToast: (m, t) => log.toasts.push(`${t}: ${m}`),
    storage: { ref: p => ({ fullPath: p, put: async () => { log.order.push('sube'); }, getDownloadURL: async () => 'https://x/' + p }) },
    kxPrepareImageForUpload: async f => f, kxAuthorPhoto: async () => '', closeCreatePostModal() {}, updateSubmitButton() {},
    firebase: { firestore: { FieldValue: { serverTimestamp: () => 'ts' } } },
    db: { collection: () => ({ add: async d => { log.order.push('publica'); log.posts.push(d); return { id: 'p' }; } }) },
    kxWaitPhoto: async p => { await new Promise(r => setImmediate(r)); log.order.push('revisa'); return results[names.find(n => p.endsWith(n))]; }
  });
  vm.runInContext([grab('photo-review.js', 'kxRequirePhoto'), grab('app_3.js', 'kxStoragePut'), grab('app_3.js', 'submitPost')].join('\n'), ctx);
  await vm.runInContext('submitPost()', ctx);
  return log;
}

describe('publicar con fotos', () => {
  it('publica después de revisar todas', async () => {
    const r = await publish({ 'a.jpg': 'published', 'b.jpg': 'published' });
    expect(r.posts).toHaveLength(1);
    expect(r.posts[0].photos).toHaveLength(2);
    expect(r.order.filter(x => x === 'revisa')).toHaveLength(2);
    expect(r.order.at(-1)).toBe('publica');
  });
  it.each([['blocked', 'no permitido'], ['review', 'administrador'], ['timeout', 'tardando']])('con una foto en «%s» no publica nada y lo explica', async (result, text) => {
    const r = await publish({ 'a.jpg': 'published', 'b.jpg': result });
    expect(r.posts).toEqual([]);
    expect(r.toasts.at(-1)).toContain('error: ');
    expect(r.toasts.at(-1)).toContain(text);
  });
  it('lo que no es del feed ni del perfil no espera', async () => {
    const c = vm.createContext({ kxWaitPhoto: () => { throw new Error('no debía esperar'); } });
    vm.runInContext(grab('photo-review.js', 'kxRequirePhoto'), c);
    await expect(vm.runInContext("kxRequirePhoto('gym-blocks/u/1.jpg')", c)).resolves.toBeUndefined();
  });
});
