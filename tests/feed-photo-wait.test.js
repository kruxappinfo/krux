// Feed: se publica al momento y la revisión va por detrás; el autor solo se entera si una foto no pasa
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import vm from 'node:vm';

const grab = (file, name) => {
  const src = fs.readFileSync(file, 'utf8');
  const start = src.search(new RegExp(`^(async )?function ${name}\\(`, 'm'));
  return src.slice(start, src.indexOf('\n}\n', start) + 2);
};
const pause = ms => new Promise(r => setTimeout(r, ms));

async function publish(results) {
  const log = { posts: [], toasts: [], order: [], labels: [] };
  const names = Object.keys(results);
  const btn = { set textContent(t) { log.labels.push(t); }, classList: { add() {}, remove() {} } };
  const ctx = vm.createContext({
    console: { log() {}, warn() {}, error() {} }, log() {}, setTimeout: () => 0, clearTimeout() {}, Date, Promise,
    currentUser: { uid: 'u', displayName: 'Luz' }, KX_IMAGE_CACHE_CONTROL: 'x', postMentionAutocomplete: null,
    postData: { text: '', media: names.map(name => ({ kind: 'photo', file: { name, type: 'image/jpeg' } })), ascents: [] },
    document: { getElementById: () => btn }, showToast: (m, t) => log.toasts.push(`${t}: ${m}`),
    storage: { ref: p => ({ fullPath: p, put: async () => { log.order.push('sube'); }, getDownloadURL: async () => 'https://x/' + p }) },
    kxPrepareImageForUpload: async f => f, kxAuthorPhoto: async () => '', closeCreatePostModal() {}, updateSubmitButton() {},
    firebase: { firestore: { FieldValue: { serverTimestamp: () => 'ts' } } },
    db: { collection: () => ({ add: async d => { log.order.push('publica'); log.posts.push(d); return { id: 'p' }; } }) },
    kxWaitPhoto: async p => { await pause(40); log.order.push('revisa'); return results[names.find(n => p.endsWith(n))]; }
  });
  vm.runInContext([grab('photo-review.js', 'kxRequirePhoto'), grab('photo-review.js', 'kxWatchPostPhotos'),
    grab('app_3.js', 'kxStoragePut'), grab('app_3.js', 'submitPost')].join('\n'), ctx);
  await vm.runInContext('submitPost()', ctx);
  await pause(80);
  return log;
}

describe('publicar con fotos', () => {
  it('publica sin esperar a la revisión ni mencionarla', async () => {
    const r = await publish({ 'a.jpg': 'published', 'b.jpg': 'published' });
    expect(r.posts[0].photos).toHaveLength(2);
    expect(r.order.indexOf('publica')).toBeLessThan(r.order.indexOf('revisa'));
    expect(r.labels.join()).not.toMatch(/revisa/i);
    expect(r.toasts).toEqual(['success: Publicación creada']);
  });
  it.each([['blocked', 'no permitido'], ['review', 'administrador']])('con una foto en «%s» avisa al autor después', async (result, text) => {
    const r = await publish({ 'a.jpg': 'published', 'b.jpg': result });
    expect(r.posts).toHaveLength(1);
    expect(r.toasts).toHaveLength(2);
    expect(r.toasts[1]).toContain(text);
  });
  it('si la revisión tarda no molesta', async () => {
    expect((await publish({ 'a.jpg': 'timeout' })).toasts).toEqual(['success: Publicación creada']);
  });
});

describe('foto de un bloque de rocódromo', () => {
  it('dice al servidor de qué bloque es; las demás no llevan nada', async () => {
    const c = vm.createContext({ KX_IMAGE_CACHE_CONTROL: 'x', kxRequirePhoto: async () => {} });
    vm.runInContext(grab('app_3.js', 'kxStoragePut'), c);
    const sent = [];
    const ref = { fullPath: 'posts/u/1.jpg', put: async (f, meta) => { sent.push(meta.customMetadata); } };
    await c.kxStoragePut(ref, { type: 'image/jpeg' }, [], 'bloque1');
    await c.kxStoragePut(ref, { type: 'image/jpeg' }, [], undefined);
    expect(sent).toEqual([{ blockId: 'bloque1' }, undefined]);
  });
});

describe('foto retirada', () => {
  const run = (src, onLine = true) => {
    const c = vm.createContext({ navigator: { onLine }, KXPR_MISSING: 'hueco' });
    vm.runInContext(grab('photo-review.js', 'kxprMissingPhoto'), c);
    const img = { tagName: 'IMG', src, removeAttribute() {} };
    c.kxprMissingPhoto({ target: img });
    return img.src;
  };
  const post = 'https://firebasestorage.googleapis.com/v0/b/x/o/posts%2Fu%2F1.jpg?alt=media';
  it('deja un hueco neutro solo en fotos de publicaciones y con conexión', () => {
    expect(run(post)).toBe('hueco');
    expect(run(post, false)).toBe(post);
    const sector = post.replace('posts%2F', 'sector-images%2F');
    expect(run(sector)).toBe(sector);
  });
});
