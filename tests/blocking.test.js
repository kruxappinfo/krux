import { describe, it, expect, beforeEach } from 'vitest';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const SOURCE = readFileSync(new URL('../blocking.js', import.meta.url), 'utf8');

const doc = (path, data) => ({ id: path.split('/').pop(), ref: { path }, data: () => data });
const snap = docs => ({
  docs, size: docs.length, empty: !docs.length,
  forEach: fn => docs.forEach(fn),
  docChanges: () => docs.map(d => ({ type: 'added', doc: d })),
});

let api, lists, Query, data;
beforeEach(() => {
  lists = {};
  class Q {
    get() { return Promise.resolve(data); }
    onSnapshot(next) { next(data); return () => {}; }
  }
  Query = Q;
  const firestore = () => {};
  firestore.Query = Q;
  const ref = name => ({
    doc: () => ({ collection: sub => ref(sub) }),
    onSnapshot: fn => { lists[name] = fn; return () => {}; },
  });
  const window = {};
  const sandbox = {
    window, console,
    db: { collection: ref },
    firebase: { firestore, auth: () => ({ onAuthStateChanged: fn => fn({ uid: 'yo' }) }) },
    document: { getElementById: () => null },
    localStorage: { getItem: () => null, setItem: () => {} },
  };
  window.firebase = sandbox.firebase;
  vm.runInNewContext(SOURCE, sandbox);
  api = window.KxBlocking;
});

const posts = () => snap([doc('posts/1', { userId: 'ana' }), doc('posts/2', { userId: 'malo' }), doc('posts/3', { userId: 'yo' })]);

describe('bloqueo: qué se oculta', () => {
  it('sin nadie bloqueado devuelve lo mismo que llega', () => {
    const s = posts();
    expect(api.filterSnapshot(s)).toBe(s);
  });

  it('quita publicaciones de quien he bloqueado y de quien me ha bloqueado', () => {
    lists.blocked(snap([doc('users/yo/blocked/malo', { name: 'Malo' })]));
    lists.blockedBy(snap([doc('users/yo/blockedBy/ana', {})]));
    const out = api.filterSnapshot(posts());
    expect(out.docs.map(d => d.id)).toEqual(['3']);
    expect(out.size).toBe(1);
    expect(out.empty).toBe(false);
    expect(out.docChanges().map(c => c.doc.id)).toEqual(['3']);
    const seen = [];
    out.forEach(d => seen.push(d.id));
    expect(seen).toEqual(['3']);
  });

  it('quita comentarios, respuestas, chats y avisos, y nada más', () => {
    lists.blocked(snap([doc('users/yo/blocked/malo', {})]));
    const out = api.filterSnapshot(snap([
      doc('posts/1/comments/c', { userId: 'malo' }),
      doc('posts/1/comments/c/replies/r', { userId: 'malo' }),
      doc('conversations/dm', { participants: ['malo', 'yo'] }),
      doc('users/yo/notifications/n', { fromUserId: 'malo' }),
      doc('conversations/dm/messages/m', { senderId: 'malo' }),
      doc('ascents/a', { userId: 'malo' }),
    ]));
    expect(out.docs.map(d => d.ref.path)).toEqual(['conversations/dm/messages/m', 'ascents/a']);
  });

  it('las consultas de Firestore salen ya filtradas', async () => {
    lists.blocked(snap([doc('users/yo/blocked/malo', {})]));
    data = posts();
    expect((await new Query().get()).size).toBe(2);
    let live;
    new Query().onSnapshot(s => { live = s; });
    expect(live.size).toBe(2);
  });
});
