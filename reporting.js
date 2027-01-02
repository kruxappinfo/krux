// ================== DENUNCIAS DE USUARIOS, COMENTARIOS Y MENSAJES ==================
// Botones para denunciar y la lista que revisa el equipo. Las publicaciones y los rocódromos tienen sus propias denuncias.
// Las reglas exigen que el texto denunciado sea el original: aquí solo se copia.
(function () {
    'use strict';

    const REASONS = [['spam', 'Spam'], ['inappropriate', 'Contenido inapropiado'], ['harassment', 'Acoso o insultos'], ['other', 'Otro motivo']];
    let me = null, chatId = null, postId = null;

    // ============================================
    // ENVIAR
    // ============================================
    function reportId(target) {
        if (target.type === 'user') return `user_${target.targetUserId}__${me}`;
        if (target.type === 'message') return `message_${target.messageId}__${me}`;
        return `comment_${target.replyId || target.commentId}__${me}`;
    }

    async function send(target, reason) {
        await db.collection('content_reports').doc(reportId(target)).set({
            ...target,
            reason,
            reporterId: me,
            status: 'open',
            createdAt: firebase.firestore.FieldValue.serverTimestamp(),
        });
    }

    // ============================================
    // VENTANAS
    // ============================================
    const toast = (text, type) => { if (typeof window.showToast === 'function') window.showToast(text, type); };

    function el(parent, tag, className, text) {
        const node = document.createElement(tag);
        node.className = className;
        if (text) node.textContent = text;
        parent.appendChild(node);
        return node;
    }

    function button(parent, text, onClick, className = 'profile-btn-ig') {
        const node = el(parent, 'button', className, text);
        node.type = 'button';
        node.addEventListener('click', onClick);
        return node;
    }

    function sheet(title) {
        document.getElementById('kx-report')?.remove();
        const wrap = el(document.body, 'div', 'kxbl');
        wrap.id = 'kx-report';
        wrap.setAttribute('role', 'dialog');
        wrap.setAttribute('aria-modal', 'true');
        wrap.setAttribute('aria-label', title);
        const card = el(wrap, 'div', 'kxbl-card');
        el(card, 'h2', 'kxbl-title', title);
        const body = el(card, 'div', 'kxbl-body');
        button(card, 'Cerrar', () => wrap.remove(), 'profile-btn-ig kxbl-close');
        return { wrap, body };
    }

    function askReason(target, title) {
        if (!me || !target) return;
        const { wrap, body } = sheet(title);
        el(body, 'p', 'kxbl-empty', 'La revisa el equipo de Roka. No se avisa a la otra persona.');
        REASONS.forEach(([value, label]) => button(body, label, async () => {
            wrap.remove();
            try {
                await send(target, value);
                toast('Denuncia enviada. Gracias.', 'success');
            } catch (e) {
                // La segunda denuncia de lo mismo intenta sobrescribir la primera y las reglas no lo permiten
                if (e.code === 'permission-denied') toast('Ya lo habías denunciado.', 'info');
                else {
                    console.error('[denuncia]', e);
                    toast('No se ha podido enviar. Inténtalo de nuevo.', 'error');
                }
            }
        }));
    }

    // Elegir cuál de varios textos se denuncia
    async function pick(title, load) {
        const { body } = sheet(title);
        const state = el(body, 'p', 'kxbl-empty', 'Cargando…');
        try {
            const items = await load();
            state.textContent = items.length ? 'Toca el que quieres denunciar.' : 'No hay nada que denunciar aquí.';
            items.forEach(({ label, target }) => button(body, label, () => askReason(target, title), 'profile-btn-ig kxbl-pick'));
        } catch (e) {
            console.error('[denuncia]', e);
            state.textContent = 'No se ha podido cargar.';
        }
    }

    const short = (text) => (text.length > 120 ? `${text.slice(0, 120)}…` : text);

    async function loadComments() {
        const items = [];
        if (!postId) return items;
        const add = (doc, commentId, replyId) => {
            const d = doc.data();
            if (!d.userId || d.userId === me || typeof d.text !== 'string') return;
            items.push({
                label: `${d.userName || d.displayName || 'Usuario'}: ${short(d.text)}`,
                target: { type: 'comment', targetUserId: d.userId, postId, commentId, replyId, text: d.text },
            });
        };
        const comments = await db.collection('posts').doc(postId).collection('comments').get();
        for (const comment of comments.docs) {
            add(comment, comment.id, '');
            if (!(comment.data().repliesCount > 0)) continue;
            const replies = await comment.ref.collection('replies').get();
            replies.docs.forEach(reply => add(reply, comment.id, reply.id));
        }
        return items;
    }

    async function loadMessages() {
        if (!chatId) return [];
        const snap = await db.collection('conversations').doc(chatId).collection('messages')
            .orderBy('timestamp', 'desc').limit(100).get();
        return snap.docs.filter(d => d.data().senderId !== me && typeof d.data().text === 'string' && d.data().text)
            .map(d => {
                const data = d.data();
                return {
                    label: short(data.text),
                    target: { type: 'message', targetUserId: data.senderId, conversationId: chatId, messageId: d.id, text: data.text },
                };
            });
    }

    // ============================================
    // REVISIÓN (solo equipo)
    // ============================================
    function contentRef(r) {
        if (r.type === 'message' || r.type === 'user') return null;   // los chats son privados: queda la copia del texto
        const comment = db.collection('posts').doc(r.postId).collection('comments').doc(r.commentId);
        return r.replyId ? comment.collection('replies').doc(r.replyId) : comment;
    }

    async function removeComment(r) {
        const ref = contentRef(r);
        const snap = await ref.get();
        if (!snap.exists) return;
        await ref.delete();
        const counted = r.replyId ? ref.parent.parent : db.collection('posts').doc(r.postId);
        const field = r.replyId ? 'repliesCount' : 'commentsCount';
        // El comentario ya está borrado; si el contador no se deja tocar, no pasa nada grave
        await counted.update({ [field]: firebase.firestore.FieldValue.increment(-1) })
            .catch(e => console.warn('[denuncia] contador:', e));
    }

    async function openInbox() {
        const { body } = sheet('Denuncias de usuarios');
        const state = el(body, 'p', 'kxbl-empty', 'Cargando…');
        try {
            const snap = await db.collection('content_reports').where('status', '==', 'open').get();
            state.textContent = snap.empty ? 'No hay denuncias pendientes.' : '';
            const labels = Object.fromEntries(REASONS);
            const kinds = { user: 'Perfil', comment: 'Comentario', message: 'Mensaje' };
            const reports = snap.docs.sort((a, b) => (a.data().createdAt?.seconds || 0) - (b.data().createdAt?.seconds || 0));
            for (const doc of reports) {
                const r = doc.data();
                const user = await db.collection('users').doc(r.targetUserId).get().catch(() => null);
                const name = (user && user.exists && user.data().displayName) || r.targetUserId;
                const row = el(body, 'div', 'kxbl-report');
                el(row, 'strong', 'kxbl-name', `${kinds[r.type] || r.type} de ${name}`);
                el(row, 'span', 'kxbl-empty', `${labels[r.reason] || r.reason} · ${r.createdAt ? r.createdAt.toDate().toLocaleString('es-ES') : ''}`);
                if (r.text) el(row, 'p', 'kxbl-quote', r.text);
                const run = async (work) => {
                    try {
                        await work();
                        await doc.ref.update({ status: 'resolved' });
                        row.remove();
                    } catch (e) {
                        console.error('[denuncia]', e);
                        toast('No se ha podido completar.', 'error');
                    }
                };
                if (r.type === 'comment') button(row, 'Borrar comentario', () => { if (window.confirm('¿Borrar este comentario?')) run(() => removeComment(r)); });
                button(row, 'Marcar resuelta', () => run(async () => { }));
            }
        } catch (e) {
            console.error('[denuncia]', e);
            state.textContent = 'No se han podido cargar.';
        }
    }

    // ============================================
    // BOTONES
    // ============================================
    const profileUid = () => (typeof currentProfileUserId !== 'undefined' ? currentProfileUserId : null);

    function menuItem(menu, key, text, onClick) {
        if (menu.querySelector(`[${key}]`)) return;
        const item = button(menu, text, () => { menu.classList.add('hidden'); onClick(); }, 'chat-menu-item is-danger');
        item.setAttribute('role', 'menuitem');
        item.setAttribute(key, '1');
    }

    function mount() {
        const actions = document.getElementById('other-profile-actions');
        if (actions && !document.getElementById('profile-report-btn')) {
            button(actions, 'Denunciar', () => {
                const uid = profileUid();
                if (uid) askReason({ type: 'user', targetUserId: uid, text: '' }, 'Denunciar usuario');
            }).id = 'profile-report-btn';
        }

        const menu = document.getElementById('chat-menu');
        if (menu) menuItem(menu, 'data-kx-report', 'Denunciar mensaje', () => pick('Denunciar mensaje', loadMessages));

        const modal = document.getElementById('comments-modal');
        const form = document.getElementById('comment-form');
        if (modal && form && !document.getElementById('kx-report-comment')) {
            const link = button(document.createDocumentFragment(), 'Denunciar un comentario', () => pick('Denunciar comentario', loadComments), 'kxbl-link');
            link.id = 'kx-report-comment';
            form.before(link);
            new MutationObserver(() => { if (modal.classList.contains('hidden')) postId = null; })
                .observe(modal, { attributes: true, attributeFilter: ['class'] });
        }

        const service = window.MessagingService;
        if (service && !service.kxReportPatched) {
            service.kxReportPatched = true;
            const subscribe = service.subscribeToMessages;
            service.subscribeToMessages = function (conversationId, ...rest) {
                chatId = conversationId;
                return subscribe.call(this, conversationId, ...rest);
            };
        }
    }

    // Qué publicación tiene los comentarios abiertos: se ve en lo que llega de Firestore
    function remember(snap) {
        const modal = document.getElementById('comments-modal');
        if (!modal || modal.classList.contains('hidden') || !snap || !Array.isArray(snap.docs) || !snap.docs.length) return;
        const match = /^posts\/([^/]+)\/comments\/[^/]+$/.exec(snap.docs[0].ref?.path || '');
        if (match) postId = match[1];
    }

    function patchQueries() {
        const proto = firebase.firestore.Query && firebase.firestore.Query.prototype;
        if (!proto || proto.kxReportPatched) return;
        proto.kxReportPatched = true;
        const { get, onSnapshot } = proto;
        const seen = (snap) => { remember(snap); return snap; };
        proto.get = function (...args) { return get.apply(this, args).then(seen); };
        proto.onSnapshot = function (...args) {
            const next = args.findIndex(a => typeof a === 'function');
            if (next !== -1) {
                const fn = args[next];
                args[next] = s => fn(seen(s));
            }
            return onSnapshot.apply(this, args);
        };
    }

    async function watch(user) {
        me = user ? user.uid : null;
        document.getElementById('settings-reports')?.remove();
        if (!me) return;
        // Las reglas solo dejan listar denuncias al equipo: si la consulta pasa, se enseña la bandeja
        try {
            await db.collection('content_reports').limit(1).get();
        } catch (e) { return; }
        const privacy = document.getElementById('settings-privacy');
        if (!privacy || me !== user.uid || document.getElementById('settings-reports')) return;
        const row = document.createElement('div');
        row.id = 'settings-reports';
        row.className = 'settings-menu-item';
        row.setAttribute('role', 'button');
        row.tabIndex = 0;
        row.textContent = 'Denuncias de usuarios';
        row.addEventListener('click', openInbox);
        row.addEventListener('keydown', e => { if (e.key === 'Enter') openInbox(); });
        privacy.after(row);
    }

    window.KxReporting = { send, reportId, watch, loadComments, loadMessages, remember, openInbox };

    if (window.firebase && firebase.firestore && typeof db !== 'undefined') {
        patchQueries();
        mount();
        firebase.auth().onAuthStateChanged(watch);
    }
})();
