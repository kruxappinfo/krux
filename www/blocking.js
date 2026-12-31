// ================== BLOQUEO DE USUARIOS ==================
// Quién está bloqueado, los botones para bloquear y desbloquear, y ocultar su contenido.
// Lo que impide escribirse, seguirse o comentar son las reglas de Firestore; esto es lo que se ve.
(function () {
    'use strict';

    const mine = new Map();   // a quién he bloqueado: uid → nombre
    const by = new Set();     // quién me ha bloqueado
    let me = null, stop = [], chatId = null;

    const hidden = (uid) => !!uid && uid !== me && (mine.has(uid) || by.has(uid));

    // ============================================
    // OCULTAR: se filtra lo que llega de Firestore
    // ============================================
    function isHiddenDoc(doc) {
        const path = doc.ref && doc.ref.path;
        if (!path) return false;
        const data = () => doc.data() || {};
        if (/^posts\/[^/]+(\/comments\/[^/]+(\/replies\/[^/]+)?)?$/.test(path)) return hidden(data().userId);
        if (/^conversations\/[^/]+$/.test(path)) return (data().participants || []).some(hidden);
        if (/^users\/[^/]+\/notifications\/[^/]+$/.test(path)) return hidden(data().fromUserId);
        return false;
    }

    function filterSnapshot(snap) {
        // Sin nadie bloqueado, o si es un documento suelto, no se toca nada
        if ((!mine.size && !by.size) || !snap || !Array.isArray(snap.docs)) return snap;
        const docs = snap.docs.filter(d => !isHiddenDoc(d));
        const out = Object.create(snap);
        const set = (key, value) => Object.defineProperty(out, key, { value, enumerable: true });
        set('docs', docs);
        set('size', docs.length);
        set('empty', docs.length === 0);
        set('forEach', (fn, self) => docs.forEach(fn, self));
        set('docChanges', (opts) => snap.docChanges(opts).filter(c => !isHiddenDoc(c.doc)));
        return out;
    }

    function patchQueries() {
        const proto = firebase.firestore.Query && firebase.firestore.Query.prototype;
        if (!proto || proto.kxBlockPatched) return;
        proto.kxBlockPatched = true;
        const { get, onSnapshot } = proto;
        proto.get = function (...args) { return get.apply(this, args).then(filterSnapshot); };
        proto.onSnapshot = function (...args) {
            const wrapped = args.map(a => {
                if (typeof a === 'function') return a;
                if (a && typeof a.next === 'function') return { ...a, next: s => a.next(filterSnapshot(s)) };
                return a;
            });
            const next = wrapped.findIndex(a => typeof a === 'function');   // el primero es el de datos
            if (next !== -1) {
                const fn = wrapped[next];
                wrapped[next] = s => fn(filterSnapshot(s));
            }
            return onSnapshot.apply(this, wrapped);
        };
    }

    // ============================================
    // LISTAS
    // ============================================
    const key = () => `kx-blocked-${me}`;
    function remember() {
        try { localStorage.setItem(key(), JSON.stringify({ mine: [...mine], by: [...by] })); } catch (e) { /* sin almacenamiento */ }
    }
    function recall() {
        try {
            const saved = JSON.parse(localStorage.getItem(key()) || '{}');
            (saved.mine || []).forEach(([uid, name]) => mine.set(uid, name));
            (saved.by || []).forEach(uid => by.add(uid));
        } catch (e) { /* sin almacenamiento */ }
    }

    function watch(user) {
        stop.forEach(fn => fn());
        stop = [];
        mine.clear();
        by.clear();
        me = user ? user.uid : null;
        if (!me) return;
        recall();   // antes de que responda el servidor, para que el feed no los enseñe un momento
        const users = db.collection('users').doc(me);
        stop.push(users.collection('blocked').onSnapshot(s => {
            mine.clear();
            s.forEach(d => mine.set(d.id, (d.data() || {}).name || 'Usuario'));
            remember();
            paint();
        }, () => { }));
        stop.push(users.collection('blockedBy').onSnapshot(s => {
            by.clear();
            s.forEach(d => by.add(d.id));
            remember();
        }, () => { }));
    }

    // ============================================
    // BLOQUEAR Y DESBLOQUEAR
    // ============================================
    function pair(uid) {
        return [
            db.collection('users').doc(me).collection('blocked').doc(uid),
            db.collection('users').doc(uid).collection('blockedBy').doc(me),
        ];
    }

    // Deja de seguir en un sentido: borra las dos entradas y resta los contadores que las reglas me dejan tocar
    async function unfollow(from, to) {
        const users = db.collection('users');
        const following = users.doc(from).collection('following').doc(to);
        const follower = users.doc(to).collection('followers').doc(from);
        const less = firebase.firestore.FieldValue.increment(-1);
        // En transacción: si dos peticiones coinciden, solo una resta.
        // Cada contador baja junto a su propia entrada. El «siguiendo» de otra persona solo lo cambia ella
        // (la app lo recalcula al ver su perfil)
        await db.runTransaction(async tx => {
            const a = await tx.get(following);
            const b = await tx.get(follower);
            if (a.exists) {
                tx.delete(following);
                if (from === me) tx.update(users.doc(from), { 'stats.followingCount': less });
            }
            if (b.exists) {
                tx.delete(follower);
                tx.update(users.doc(to), { 'stats.followersCount': less });
            }
        });
    }

    async function block(uid, name) {
        if (!me || !uid || uid === me) return false;
        const data = { name: String(name || 'Usuario').slice(0, 100), createdAt: firebase.firestore.FieldValue.serverTimestamp() };
        const [own, mirror] = pair(uid);
        const batch = db.batch();
        batch.set(own, data);
        batch.set(mirror, { createdAt: data.createdAt });
        await batch.commit();
        mine.set(uid, data.name);
        remember();
        // El bloqueo ya está puesto; si cortar un seguimiento falla, no se deshace
        await Promise.all([unfollow(me, uid), unfollow(uid, me)].map(p => p.catch(e => console.warn('[bloqueo] seguimiento:', e))));
        return true;
    }

    async function unblock(uid) {
        const batch = db.batch();
        pair(uid).forEach(ref => batch.delete(ref));
        await batch.commit();
        mine.delete(uid);
        remember();
    }

    // ============================================
    // PANTALLA
    // ============================================
    const toast = (text, type) => { if (typeof window.showToast === 'function') window.showToast(text, type); };

    async function ask(uid, name) {
        if (!uid || !me) return;
        const blocked = mine.has(uid);
        const question = blocked
            ? `¿Desbloquear a ${name}?`
            : `¿Bloquear a ${name}? No podréis escribiros, seguiros ni ver las publicaciones del otro. No se le avisa.`;
        if (!window.confirm(question)) return;
        try {
            if (blocked) await unblock(uid);
            else await block(uid, name);
            toast(blocked ? 'Usuario desbloqueado' : 'Usuario bloqueado', 'success');
            setTimeout(() => window.location.reload(), 600);   // todo lo ya pintado se vuelve a pedir
        } catch (e) {
            console.error('[bloqueo]', e);
            toast('No se ha podido completar. Inténtalo de nuevo.', 'error');
        }
    }

    const profileUid = () => (typeof currentProfileUserId !== 'undefined' ? currentProfileUserId : null);
    const profileName = () => {
        const el = document.getElementById('profile-username') || document.getElementById('profile-name');
        return (el && el.textContent.trim()) || 'este usuario';
    };

    async function chatPartner() {
        if (!chatId) return null;
        const snap = await db.collection('conversations').doc(chatId).get();
        const data = snap.exists ? snap.data() : {};
        const uid = (data.participants || []).find(p => p !== me);
        const info = (data.participantInfo || {})[uid] || {};
        return uid ? { uid, name: info.displayName || 'este usuario' } : null;
    }

    function openList() {
        document.getElementById('kx-blocked-list')?.remove();
        const wrap = document.createElement('div');
        wrap.id = 'kx-blocked-list';
        wrap.className = 'kxbl';
        wrap.setAttribute('role', 'dialog');
        wrap.setAttribute('aria-modal', 'true');
        wrap.setAttribute('aria-label', 'Usuarios bloqueados');
        const card = document.createElement('div');
        card.className = 'kxbl-card';
        const add = (parent, tag, className, text) => {
            const el = document.createElement(tag);
            el.className = className;
            if (text) el.textContent = text;
            parent.appendChild(el);
            return el;
        };
        add(card, 'h2', 'kxbl-title', 'Usuarios bloqueados');
        if (!mine.size) add(card, 'p', 'kxbl-empty', 'No has bloqueado a nadie.');
        mine.forEach((name, uid) => {
            const row = add(card, 'div', 'kxbl-row');
            add(row, 'span', 'kxbl-name', name);
            const btn = add(row, 'button', 'profile-btn-ig', 'Desbloquear');
            btn.type = 'button';
            btn.addEventListener('click', () => ask(uid, name));
        });
        const close = add(card, 'button', 'profile-btn-ig kxbl-close', 'Cerrar');
        close.type = 'button';
        close.addEventListener('click', () => wrap.remove());
        wrap.appendChild(card);
        document.body.appendChild(wrap);
    }

    function paint() {
        const btn = document.getElementById('profile-block-btn');
        if (btn) btn.textContent = mine.has(profileUid()) ? 'Desbloquear' : 'Bloquear';
    }

    function mount() {
        const actions = document.getElementById('other-profile-actions');
        if (actions && !document.getElementById('profile-block-btn')) {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.id = 'profile-block-btn';
            btn.className = 'profile-btn-ig';
            btn.addEventListener('click', () => ask(profileUid(), profileName()));
            actions.appendChild(btn);
            // El perfil se reutiliza para cada persona: el texto se actualiza al mostrarse
            new MutationObserver(paint).observe(actions.parentElement || actions, { subtree: true, attributes: true, attributeFilter: ['class'] });
            paint();
        }

        const menu = document.getElementById('chat-menu');
        if (menu && !menu.querySelector('[data-kx-block]')) {
            const item = document.createElement('button');
            item.type = 'button';
            item.setAttribute('role', 'menuitem');
            item.className = 'chat-menu-item is-danger';
            item.dataset.kxBlock = '1';
            item.textContent = 'Bloquear usuario';
            item.addEventListener('click', async () => {
                menu.classList.add('hidden');
                const other = await chatPartner();
                if (other) ask(other.uid, other.name);
            });
            menu.appendChild(item);
        }

        const privacy = document.getElementById('settings-privacy');
        if (privacy && !document.getElementById('settings-blocked')) {
            const row = document.createElement('div');
            row.id = 'settings-blocked';
            row.className = 'settings-menu-item';
            row.setAttribute('role', 'button');
            row.tabIndex = 0;
            row.textContent = 'Usuarios bloqueados';
            row.addEventListener('click', openList);
            row.addEventListener('keydown', e => { if (e.key === 'Enter') openList(); });
            privacy.after(row);
        }

        // Para saber con quién es el chat abierto
        const service = window.MessagingService;
        if (service && !service.kxBlockPatched) {
            service.kxBlockPatched = true;
            const subscribe = service.subscribeToMessages;
            service.subscribeToMessages = function (conversationId, ...rest) {
                chatId = conversationId;
                return subscribe.call(this, conversationId, ...rest);
            };
        }
    }

    window.KxBlocking = { block, unblock, hidden, filterSnapshot, watch, openList };

    if (window.firebase && firebase.firestore && typeof db !== 'undefined') {
        patchQueries();
        mount();
        firebase.auth().onAuthStateChanged(watch);
    }
})();
