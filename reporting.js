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
                if (target.type === 'message') offerBlock(target.targetUserId);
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

    function offerBlock(uid) {
        const blocking = window.KxBlocking;
        if (!blocking || blocking.hidden(uid)) return;
        const name = document.getElementById('chat-username')?.textContent.trim() || 'este usuario';
        const { wrap, body } = sheet(`¿Bloquear también a ${name}?`);
        el(body, 'p', 'kxbl-empty', 'No podréis escribiros, seguiros ni ver las publicaciones del otro. No se le avisa.');
        button(body, 'Bloquear usuario', async () => {
            wrap.remove();
            try {
                await blocking.block(uid, name);
                toast('Usuario bloqueado', 'success');
                setTimeout(() => window.location.reload(), 600);
            } catch (e) {
                console.error('[bloqueo]', e);
                toast('No se ha podido bloquear. Inténtalo de nuevo.', 'error');
            }
        });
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

    // La burbuja no lleva el id del mensaje: se busca por su texto, contando desde el final si hay varios iguales
    const plain = (text) => String(text || '').replace(/\s+/g, ' ').trim();

    async function findMessage(text, newerSame) {
        if (!chatId || !plain(text)) return null;
        const snap = await db.collection('conversations').doc(chatId).collection('messages')
            .orderBy('timestamp', 'desc').limit(200).get();
        const doc = snap.docs.filter(d => d.data().senderId !== me && plain(d.data().text) === plain(text))[newerSame];
        if (!doc) return null;
        const data = doc.data();
        return { type: 'message', targetUserId: data.senderId, conversationId: chatId, messageId: doc.id, text: data.text };
    }

    const bubbleText = (bubble) => bubble.querySelector('.chat-message-text')?.textContent || '';

    function messageMenu(bubble, list) {
        const text = bubbleText(bubble);
        const same = [...list.querySelectorAll('.chat-message.received')].filter(b => plain(bubbleText(b)) === plain(text));
        const newerSame = same.length - 1 - same.indexOf(bubble);
        const { wrap, body } = sheet('Mensaje');
        button(body, 'Denunciar mensaje', async () => {
            wrap.remove();
            try {
                const target = await findMessage(text, newerSame);
                if (target) askReason(target, 'Denunciar mensaje');
                else toast('Este mensaje no se puede denunciar.', 'info');
            } catch (e) {
                console.error('[denuncia]', e);
                toast('No se ha podido cargar. Inténtalo de nuevo.', 'error');
            }
        });
    }

    // Mantener pulsado (o clic derecho) un mensaje recibido
    function longPress(list) {
        let timer = null, start = null, fired = 0;
        const cancel = () => { clearTimeout(timer); timer = null; };
        const received = (e) => e.target.closest?.('.chat-message.received');
        const open = (bubble) => {
            cancel();
            if (Date.now() - fired < 1000) return;   // Android manda además «contextmenu»
            fired = Date.now();
            messageMenu(bubble, list);
        };
        list.addEventListener('pointerdown', e => {
            const bubble = received(e);
            cancel();
            if (!bubble || e.button) return;
            start = { x: e.clientX, y: e.clientY };
            timer = setTimeout(() => open(bubble), 500);
        });
        list.addEventListener('pointermove', e => {
            if (timer && Math.hypot(e.clientX - start.x, e.clientY - start.y) > 10) cancel();
        });
        ['pointerup', 'pointercancel', 'scroll'].forEach(type => list.addEventListener(type, cancel, true));
        list.addEventListener('contextmenu', e => {
            const bubble = received(e);
            if (bubble) { e.preventDefault(); open(bubble); }
        });
        // Al soltar después de mantener, que no cuente como toque (enlaces, doble toque)
        list.addEventListener('click', e => {
            if (Date.now() - fired < 700) { e.preventDefault(); e.stopPropagation(); }
        }, true);
    }

    // ============================================
    // REVISIÓN (solo equipo)
    // ============================================
    async function removeMessage(r) {
        const chat = db.collection('conversations').doc(r.conversationId);
        await chat.collection('messages').doc(r.messageId).delete();
        // La vista previa de la lista de chats, si todavía enseña ese texto
        await chat.update({ lastMessage: 'Mensaje eliminado', moderated: r.messageId })
            .catch(() => { /* ya había otro mensaje después */ });
    }

    function contentRef(r) {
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

    async function fillInbox(body) {
        body.textContent = '';
        const state = el(body, 'p', 'kxbl-empty', 'Cargando…');
        try {
            const snap = await db.collection('content_reports').where('status', '==', 'open').get();
            state.textContent = snap.empty ? 'No hay denuncias pendientes.' : `Pendientes: ${snap.docs.length}`;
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
                const remove = { comment: ['Borrar comentario', removeComment], message: ['Borrar mensaje', removeMessage] }[r.type];
                if (remove) button(row, remove[0], () => { if (window.confirm(`¿${remove[0]}?`)) run(() => remove[1](r)); });
                button(row, 'Marcar resuelta', () => run(async () => { }));
            }
        } catch (e) {
            console.error('[denuncia]', e);
            state.textContent = 'No se han podido cargar.';
        }
    }

    // El panel lo pinta la app: la sección se pone arriba y se repone si lo vuelve a pintar
    function adminSection() {
        const panel = document.getElementById('admin-panel-modal');
        const host = document.getElementById('admin-modal-body');
        if (!panel || !host || panel.classList.contains('hidden') || document.getElementById('kx-admin-reports')) return;
        const box = document.createElement('section');
        box.id = 'kx-admin-reports';
        box.className = 'kxbl-admin';
        el(box, 'h2', 'kxbl-title', 'Denuncias de usuarios');
        const body = el(box, 'div', 'kxbl-body');
        host.prepend(box);
        fillInbox(body);
    }

    function watchAdminPanel() {
        const panel = document.getElementById('admin-panel-modal');
        const host = document.getElementById('admin-modal-body');
        if (!panel || !host) return;
        new MutationObserver(adminSection).observe(host, { childList: true });
        new MutationObserver(() => {
            if (panel.classList.contains('hidden')) document.getElementById('kx-admin-reports')?.remove();   // al volver, se recarga
            else adminSection();
        }).observe(panel, { attributes: true, attributeFilter: ['class'] });
    }

    // ============================================
    // BOTONES
    // ============================================
    const profileUid = () => (typeof currentProfileUserId !== 'undefined' ? currentProfileUserId : null);

    function mount() {
        const actions = document.getElementById('other-profile-actions');
        if (actions && !document.getElementById('profile-report-btn')) {
            button(actions, 'Denunciar', () => {
                const uid = profileUid();
                if (uid) askReason({ type: 'user', targetUserId: uid, text: '' }, 'Denunciar usuario');
            }).id = 'profile-report-btn';
        }

        const list = document.getElementById('chat-messages');
        if (list) longPress(list);
        watchAdminPanel();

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

    function watch(user) {
        me = user ? user.uid : null;
        document.getElementById('kx-admin-reports')?.remove();
    }

    window.KxReporting = { openChat: id => { chatId = id; }, send, reportId, watch, loadComments, findMessage, remember };

    if (window.firebase && firebase.firestore && typeof db !== 'undefined') {
        patchQueries();
        mount();
        firebase.auth().onAuthStateChanged(watch);
    }
})();
