import { describe, it, expect, beforeEach } from 'vitest';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const SOURCE = readFileSync(new URL('../reporting.js', import.meta.url), 'utf8');

const doc = (id, data, subs = {}) => ({ id, data: () => data, ref: { path: `posts/p1/comments/${id}`, collection: n => query(subs[n] || []) } });
const query = docs => ({ get: () => Promise.resolve({ docs }), orderBy() { return this; }, limit() { return this; } });

let api, comments, written, modalHidden;
beforeEach(() => {
  comments = []; written = []; modalHidden = false;
  class Q { get() {} onSnapshot() {} }
  const firestore = () => {};
  firestore.Query = Q;
  firestore.FieldValue = { serverTimestamp: () => 'ahora' };
  const modal = { classList: { contains: () => modalHidden } };
  const window = {};
  const sandbox = {
    window, console,
    db: { collection: name => ({
      doc: id => ({
        set: data => { written.push([`${name}/${id}`, data]); return Promise.resolve(); },
        collection: () => query(comments),
      }),
      limit: () => ({ get: () => Promise.reject({ code: 'permission-denied' }) }),
    }) },
    firebase: { firestore, auth: () => ({ onAuthStateChanged: fn => fn({ uid: 'yo' }) }) },
    document: { getElementById: id => (id === 'comments-modal' ? modal : null) },
  };
  window.firebase = sandbox.firebase;
  vm.runInNewContext(SOURCE, sandbox);
  api = window.KxReporting;
});

describe('denuncias', () => {
  it('encuentra el mensaje por su texto, contando desde el más nuevo', async () => {
    api.openChat('dm_a_b');
    comments = [doc('m2', { senderId: 'otra', text: 'hola' }), doc('mm', { senderId: 'yo', text: 'hola' }), doc('m1', { senderId: 'otra', text: 'hola' })];
    expect((await api.findMessage(' hola ', 1)).messageId).toBe('m1');
    expect(await api.findMessage('otra cosa', 0)).toBeNull();
  });

  it('lista los comentarios y respuestas de otros, no los propios', async () => {
    comments = [
      doc('c1', { userId: 'otra', userName: 'Ana', text: 'uno', repliesCount: 1 },
        { replies: [doc('r1', { userId: 'otra', text: 'respuesta' })] }),
      doc('c2', { userId: 'yo', text: 'mío' }),
    ];
    api.remember({ docs: comments });
    const items = await api.loadComments();
    expect(items.map(i => [i.target.commentId, i.target.replyId, i.target.text]))
      .toEqual([['c1', '', 'uno'], ['c1', 'r1', 'respuesta']]);
  });

  it('con los comentarios cerrados no apunta ninguna publicación', async () => {
    modalHidden = true;
    api.remember({ docs: [doc('c1', { userId: 'otra', text: 'x' })] });
    expect(await api.loadComments()).toEqual([]);
  });

  it('guarda la denuncia con el id que piden las reglas', async () => {
    await api.send({ type: 'comment', targetUserId: 'otra', postId: 'p1', commentId: 'c1', replyId: 'r1', text: 'x' }, 'spam');
    expect(written[0][0]).toBe('content_reports/comment_r1__yo');
    expect(written[0][1]).toMatchObject({ reporterId: 'yo', status: 'open', reason: 'spam', createdAt: 'ahora' });
  });
});
