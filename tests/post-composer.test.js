// @vitest-environment node
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

const SRC = fs.readFileSync(path.join(__dirname, '..', 'post-composer.js'), 'utf8');
const tick = () => new Promise(r => setTimeout(r, 0));
const file = (name, type, size = 100) => ({ name, type, size });
const el = () => ({ hidden: false, textContent: '', style: {}, classList: { toggle() {} }, setAttribute() {}, addEventListener() {} });

function load({ failOnce, lostReply } = {}) {
  const log = { puts: [], posts: [], toasts: [], closed: 0, direct: 0, deleted: [] };
  let failed = false, lost = false;
  const storage = {
    ref: p => ({
      fullPath: p,
      put: async f => {
        if (failOnce === f.name && !failed) { failed = true; throw Object.assign(new Error('x'), { code: 'storage/retry-limit-exceeded' }); }
        log.puts.push(f.name);
      },
      getDownloadURL: async () => `https://x/${p.split('/').pop()}`,
      delete: async () => { log.deleted.push(p); }
    })
  };
  // Sin DOM: la barra es un objeto mínimo
  const parts = {};
  const bar = { ...el(), querySelector: s => (parts[s] ||= el()) };
  const ctx = vm.createContext({
    console: { error() {}, warn() {} }, setTimeout: () => 0, clearTimeout() {},
    window: { addEventListener() {} },
    document: { getElementById: id => (id === 'kxpc-bar' ? bar : null), querySelector: () => null, querySelectorAll: () => [] },
    storage, currentUser: { uid: 'u1' },
    firebase: { firestore: { FieldValue: { serverTimestamp: () => 'now' } } },
    db: { collection: () => ({ doc: () => ({
      id: 'p1',
      get: async () => ({ exists: log.posts.length > 0 }),
      set: async d => { log.posts.push(d); if (lostReply && !lost) { lost = true; throw new Error('sin respuesta'); } }
    }) }) },
    KX_IMAGE_CACHE_CONTROL: 'c', postMentionAutocomplete: null,
    kxPrepareImageForUpload: async f => f,
    kxPrepareVideoForUpload: async f => f,
    kxVideoPosterFromFile: async () => file('poster.jpg', 'image/jpeg'),
    kxStoragePut: async (ref, f) => { await ref.put(f, {}); },
    kxAuthorPhoto: async () => '', kxWatchPostPhotos() {}, sendMentionNotifications() {},
    showToast: m => log.toasts.push(m), loadFeed: async () => {},
    closeCreatePostModal: () => { log.closed++; ctx.postData = { text: '', media: [], ascents: [] }; },
    submitPost: async () => { log.direct++; },
    updatePreview() {}, updateActionStates() {}, deleteReply: async () => {}
  });
  vm.runInContext(SRC, ctx);
  ctx.postData = {
    text: ' Hola ', location: { name: 'Jérica' }, ascents: [],
    media: [
      { kind: 'photo', file: file('a.jpg', 'image/jpeg') },
      { kind: 'video', file: file('v.mp4', 'video/mp4', 900) },
      { kind: 'photo', file: file('b.jpg', 'image/jpeg') }
    ]
  };
  return { ctx, log };
}
const settle = async () => { for (let i = 0; i < 30; i++) await tick(); };

describe('publicar en segundo plano', () => {
  it('cierra el editor al momento y publica respetando el orden elegido', async () => {
    const { ctx, log } = load();
    await ctx.submitPost();
    expect(log.closed).toBe(1);
    expect(log.posts).toEqual([]);
    await settle();
    const post = log.posts[0];
    expect(post.media.map(m => m.type)).toEqual(['photo', 'video', 'photo']);
    expect(post.media[0].url).toContain('0_a.jpg');
    expect(post.media[1].poster).toContain('portada_poster.jpg');
    expect(post).toMatchObject({ type: 'photo', content: 'Hola', userId: 'u1', likes: [], commentsCount: 0, location: { name: 'Jérica' } });
    expect(post.videos).toHaveLength(1);
    expect(post.video).toBe(post.videos[0]);
  });

  it('si falla no publica, y al reintentar no vuelve a subir lo que ya subió', async () => {
    const { ctx, log } = load({ failOnce: 'b.jpg' });
    await ctx.submitPost();
    await settle();
    expect(log.posts).toEqual([]);
    expect(log.toasts.join()).toContain('No se pudo publicar');
    vm.runInContext('kxpcRun(kxpcJob)', ctx);
    await settle();
    expect(log.posts).toHaveLength(1);
    for (const name of ['a.jpg', 'v.mp4', 'b.jpg']) expect(log.puts.filter(n => n === name)).toHaveLength(1);
  });

  it('si la publicación se guardó pero se perdió la respuesta, reintentar no la duplica', async () => {
    const { ctx, log } = load({ lostReply: true });
    await ctx.submitPost();
    await settle();
    vm.runInContext('kxpcRun(kxpcJob)', ctx);
    await settle();
    expect(log.posts).toHaveLength(1);
    expect(log.toasts.join()).toContain('Publicación creada');
  });

  it('al reintentar borra lo que quedó a medias, y otra cuenta no puede tocar la subida', async () => {
    const { ctx, log } = load({ failOnce: 'b.jpg' });
    await ctx.submitPost();
    await settle();
    ctx.currentUser = { uid: 'u2' };
    vm.runInContext('kxpcDiscard(kxpcJob)', ctx);
    expect(log.deleted).toEqual([]);
    ctx.currentUser = { uid: 'u1' };
    vm.runInContext('kxpcRun(kxpcJob)', ctx);
    await settle();
    expect(log.deleted).toHaveLength(1);
    expect(log.deleted[0]).toContain('2_b.jpg');
  });

  it('fotos y vídeos elegidos a la vez quedan en el orden elegido', () => {
    const { ctx } = load();
    const [a, v, b] = [file('a', 'image/jpeg'), file('v', 'video/mp4'), file('b', 'image/jpeg')];
    const media = [{ file: file('antes') }, { file: a }, { file: b }, { file: v }];
    expect(ctx.kxpcKeepOrder(media, [a, v, b])).toBe(true);
    expect(media.map(m => m.file.name)).toEqual(['antes', 'a', 'v', 'b']);
  });

  it('solo texto o ascensiones, y editar, siguen el camino de siempre', async () => {
    const { ctx, log } = load();
    ctx.postData = { text: 'hola', media: [], ascents: [] };
    await ctx.submitPost();
    ctx.postData = { text: '', media: [{}], ascents: [], editing: {} };
    await ctx.submitPost();
    expect(log.direct).toBe(2);
  });

  it('el avance pesa por tamaño y los vídeos se separan de las fotos', () => {
    const { ctx } = load();
    expect(ctx.kxpcPercent([{ weight: 1, done: 1 }, { weight: 3, done: 0 }])).toBe(25);
    const split = ctx.kxpcSplitMedia([file('a', 'image/heic'), file('b', 'video/quicktime')]);
    expect([...split.photos.map(f => f.name), '|', ...split.videos.map(f => f.name)]).toEqual(['a', '|', 'b']);
  });
});
