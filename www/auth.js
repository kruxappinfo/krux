// Authentication Module
// Handles user authentication with Google Sign-In

// Detectar si estamos en Capacitor/app nativa
const isCapacitor = window.Capacitor !== undefined;

// Importar el plugin de Google Auth si estamos en Capacitor
let GoogleAuth = null;
if (isCapacitor && window.Capacitor.Plugins) {
    GoogleAuth = window.Capacitor.Plugins.GoogleAuth;
    // Inicializar el plugin
    if (GoogleAuth && GoogleAuth.initialize) {
        GoogleAuth.initialize({
            // Android valida contra el cliente web; con el de iOS devuelve el error 10
            clientId: window.Capacitor.getPlatform() === 'android'
                ? '627029956398-5a2lp12qs13fspuennpp7267stcqoe03.apps.googleusercontent.com'
                : '627029956398-56bejmgdu7vacv4foaqop0n2ogvgjbm7.apps.googleusercontent.com',
            scopes: ['profile', 'email'],
            grantOfflineAccess: true,
        });
    }
}

// Current user state
let currentUser = null;

// Auth state observer - inicializado de forma segura para Capacitor
function initAuthStateObserver() {
    try {
        auth.onAuthStateChanged((user) => {
            currentUser = user;
            updateAuthUI(user);

            if (user) {
                // User signed in - Create/update user document in Firestore
                // y, si la cuenta aún no tiene @usuario, se le pide que elija uno (usernames.js)
                createUserDocument(user).then(() => {
                    if (typeof KruxUsernamePrompt !== 'undefined') KruxUsernamePrompt.maybeShow(user);
                });

                // Seed default gym tests on first login (defined by src/boot/gymBoot.ts)
                window.__kruxSeedTests?.().catch(console.error);

                // Load user favorites
                if (typeof loadUserFavorites === 'function') {
                    loadUserFavorites();
                }

                // Load user projects
                if (typeof loadUserProjects === 'function') {
                    loadUserProjects();
                }

                // Load user ascents cache (para mostrar check en vías completadas)
                if (typeof loadUserAscentsCache === 'function') {
                    loadUserAscentsCache();
                }

                // Reload feed to show followed users' posts
                if (typeof loadFeed === 'function') {
                    loadFeed();
                }

                // Check admin status and show admin menu if applicable
                checkAndShowAdminMenu();
            } else {
                // User signed out - Hide admin menu
                const adminMenuItem = document.getElementById('admin-users-menu-item');
                if (adminMenuItem) {
                    adminMenuItem.classList.add('hidden');
                }
            }
        });
    } catch (error) {
        console.error('Error inicializando auth observer:', error);
        // En caso de error, mostrar landing page (solo en web)
        if (!isCapacitor) {
            const landingPage = document.getElementById('landing-page');
            if (landingPage) landingPage.classList.remove('hidden');
        }
    }
}

// Inicializar el observer cuando el documento esté listo
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initAuthStateObserver);
} else {
    // Pequeño delay para asegurar que Firebase Auth está completamente inicializado
    setTimeout(initAuthStateObserver, 100);
}

// Login Modal Elements (initialized lazily or in DOMContentLoaded)
let loginModal, closeLoginModalBtn, btnLoginNative, nativeLoginForm,
    btnLoginGoogle, btnLoginFacebook, btnLoginApple, nativeEmailInput, nativePasswordInput,
    btnSubmitNative, toggleRegisterBtn;

let isRegisterMode = false;

function initLoginElements() {
    // loginModal is now the landing page container
    loginModal = document.getElementById('landing-page');
    // No close button in landing page

    // btnLoginNative removed in new design, form is always visible
    nativeLoginForm = document.getElementById('native-login-form');
    btnLoginGoogle = document.getElementById('btn-login-google');
    btnLoginFacebook = document.getElementById('btn-login-facebook');
    btnLoginApple = document.getElementById('btn-login-apple');
    nativeEmailInput = document.getElementById('native-email');
    nativePasswordInput = document.getElementById('native-password');
    btnSubmitNative = document.getElementById('btn-submit-native');
    toggleRegisterBtn = document.getElementById('toggle-register');

    setupLoginEventListeners();
}

function setupLoginEventListeners() {
    // No close button listener needed

    // Toggle Register/Login Mode
    if (toggleRegisterBtn) {
        toggleRegisterBtn.addEventListener('click', (e) => {
            e.preventDefault();
            isRegisterMode = !isRegisterMode;
            updateRegisterToggleText();
        });
    }

    // Submit Native Login/Register
    if (btnSubmitNative) {
        btnSubmitNative.addEventListener('click', () => {
            const email = nativeEmailInput.value;
            const password = nativePasswordInput.value;

            if (!email || !password) {
                showToast('Por favor introduce email y contraseña', 'error');
                return;
            }

            if (isRegisterMode) {
                signUpWithEmail(email, password);
            } else {
                signInWithEmail(email, password);
            }
        });
    }

    // Google Sign-In inside Modal
    if (btnLoginGoogle) {
        btnLoginGoogle.addEventListener('click', async () => {
            if (btnLoginGoogle.disabled) return;
            btnLoginGoogle.disabled = true;
            try {
                if (isCapacitor && GoogleAuth) {
                    // En Capacitor usamos el plugin nativo
                    console.log('Usando Google Auth nativo de Capacitor');
                    const googleUser = await GoogleAuth.signIn();
                    console.log('Google user:', googleUser);

                    // Crear credencial de Firebase con el ID token
                    const credential = firebase.auth.GoogleAuthProvider.credential(googleUser.authentication.idToken);

                    // Autenticar con Firebase
                    const result = await auth.signInWithCredential(credential);
                    closeLoginModal();
                    showToast('Sesión iniciada con Google', 'success');
                } else {
                    // En web usamos popup
                    const result = await auth.signInWithPopup(googleProvider);
                    closeLoginModal();
                    showToast('Sesión iniciada con Google', 'success');
                }
            } catch (error) {
                console.error('Sign-in error:', error);
                if (error.code === 'auth/cancelled-popup-request' || error.code === 'auth/popup-closed-by-user') {
                    // El usuario cerró el popup o se abrió otro — no mostrar error
                } else {
                    showToast('No se ha podido iniciar sesión', 'error', { detail: kxFriendlyError(error) });
                }
            } finally {
                btnLoginGoogle.disabled = false;
            }
        });
    }

    // Facebook Sign-In inside Modal
    if (btnLoginFacebook) {
        btnLoginFacebook.addEventListener('click', async () => {
            try {
                // Disable button during authentication
                btnLoginFacebook.disabled = true;
                const originalText = btnLoginFacebook.querySelector('span')?.textContent || 'Continuar con Facebook';
                if (btnLoginFacebook.querySelector('span')) {
                    btnLoginFacebook.querySelector('span').textContent = 'Conectando...';
                }

                if (isCapacitor) {
                    // Facebook en Capacitor - deshabilitado por ahora
                    showToast('Inicio de sesión con Facebook no disponible en la app. Usa Google o Email.', 'info');
                    btnLoginFacebook.disabled = false;
                    if (btnLoginFacebook.querySelector('span')) {
                        btnLoginFacebook.querySelector('span').textContent = 'Continuar con Facebook';
                    }
                    return;
                } else {
                    // En web usamos popup
                    const result = await auth.signInWithPopup(facebookProvider);

                    // Success
                    closeLoginModal();
                    showToast('Sesión iniciada con Facebook', 'success');
                }
            } catch (error) {
                console.error('Facebook Sign-in error:', error);

                // Re-enable button
                btnLoginFacebook.disabled = false;
                if (btnLoginFacebook.querySelector('span')) {
                    btnLoginFacebook.querySelector('span').textContent = 'Continuar con Facebook';
                }

                // Handle specific error cases
                let errorMessage = 'Error al iniciar sesión con Facebook';

                switch (error.code) {
                    case 'auth/account-exists-with-different-credential':
                        errorMessage = 'Ya existe una cuenta con este email. Usa Google o Email.';
                        showToast(errorMessage, 'warning');
                        break;
                    case 'auth/popup-closed-by-user':
                        errorMessage = 'Inicio de sesión cancelado';
                        showToast(errorMessage, 'info');
                        break;
                    case 'auth/popup-blocked':
                        errorMessage = 'El popup fue bloqueado. Por favor, permite popups para este sitio.';
                        showToast(errorMessage, 'error');
                        break;
                    case 'auth/unauthorized-domain':
                        errorMessage = 'Dominio no autorizado. Contacta al administrador.';
                        showToast(errorMessage, 'error');
                        break;
                    case 'auth/operation-not-allowed':
                        errorMessage = 'El inicio de sesión con Facebook no está habilitado. Contacta al administrador.';
                        showToast(errorMessage, 'error');
                        break;
                    default:
                        errorMessage = error.message || 'Error desconocido';
                        showToast('Error Facebook: ' + errorMessage, 'error');
                }
            }
        });
    }

    // Apple Sign-In (Visual only for now)
    if (btnLoginApple) {
        btnLoginApple.addEventListener('click', () => {
            showToast('Inicio de sesión con Apple próximamente', 'info');
        });
    }
}

// Open Login Modal
function openLoginModal() {
    if (!loginModal) loginModal = document.getElementById('login-modal');
    if (loginModal) loginModal.classList.remove('hidden');
}

// Close Login Modal (Used when login succeeds)
function closeLoginModal() {
    if (!loginModal) loginModal = document.getElementById('landing-page');
    if (loginModal) loginModal.classList.add('hidden');
    // Reset form state
    isRegisterMode = false;
    updateRegisterToggleText();
}

// Toggle Register/Login Mode Helper
function updateRegisterToggleText() {
    if (!toggleRegisterBtn || !btnSubmitNative) return;
    const modalTitle = document.querySelector('.modal-header-modern h3');

    if (isRegisterMode) {
        btnSubmitNative.textContent = 'Registrarse';
        toggleRegisterBtn.innerHTML = '¿Ya tienes cuenta? <b>Inicia sesión</b>';
        if (modalTitle) modalTitle.textContent = 'Crear cuenta';
    } else {
        btnSubmitNative.textContent = 'Iniciar sesión';
        toggleRegisterBtn.innerHTML = 'Créate una cuenta nueva';
        if (modalTitle) modalTitle.textContent = 'Iniciar sesión';
    }
}

// Email/Password Sign-In
function signInWithEmail(email, password) {
    auth.signInWithEmailAndPassword(email, password)
        .then((userCredential) => {
            closeLoginModal();
            showToast('Sesión iniciada', 'success');
        })
        .catch((error) => {
            console.error('Email Sign-in error:', error);
            showToast('No se ha podido iniciar sesión', 'error', { detail: kxFriendlyError(error) });
        });
}

// Email/Password Sign-Up
function signUpWithEmail(email, password) {
    auth.createUserWithEmailAndPassword(email, password)
        .then((userCredential) => {
            closeLoginModal();
            showToast('Cuenta creada', 'success');
        })
        .catch((error) => {
            console.error('Registration error:', error);
            showToast('No se ha podido crear la cuenta', 'error', { detail: kxFriendlyError(error) });
        });
}

// Legacy function kept for compatibility if called elsewhere, but redirected to modal
function signInWithGoogle() {
    openLoginModal();
}

// Sign out
async function signOut() {
    if (window.KruxPush) await KruxPush.stop();   // este móvil deja de recibir los push de la cuenta
    auth.signOut()
        .then(() => {
            // Signed out successfully
        })
        .catch((error) => {
            console.error('Sign-out error:', error);
        });
}

// Delete user account with double confirmation
async function deleteAccount() {
    const user = firebase.auth().currentUser;

    if (!user) {
        showToast('No hay sesión activa', 'error');
        return false;
    }

    // Primera confirmación
    const firstConfirm = await showConfirm(
        '¿Estás seguro de que quieres eliminar tu cuenta? Esta acción es IRREVERSIBLE.',
        '⚠️ Eliminar cuenta'
    );

    if (!firstConfirm) return false;

    // Segunda confirmación (más explícita)
    const secondConfirm = await showConfirm(
        'ÚLTIMA ADVERTENCIA: Se eliminarán todos tus datos, favoritos, proyectos y ascensos. ¿Deseas continuar?',
        '🗑️ Confirmar eliminación'
    );

    if (!secondConfirm) return false;

    try {
        const uid = user.uid;

        // 1. Eliminar datos del usuario en Firestore
        const userRef = db.collection('users').doc(uid);

        // Eliminar subcolecciones (favorites, projects, ascents)
        const subCollections = ['favorites', 'projects', 'ascents'];
        for (const subCol of subCollections) {
            const snapshot = await userRef.collection(subCol).get();
            const batch = db.batch();
            snapshot.docs.forEach(doc => batch.delete(doc.ref));
            if (snapshot.docs.length > 0) {
                await batch.commit();
            }
        }

        // Sus publicaciones (con comentarios, avisos y archivos) y sus seguimientos: si no, quedan publicaciones
        // de una cuenta que ya no existe y seguidores fantasma en otros perfiles
        if (typeof kxDeletePostEverywhere === 'function') {
            const posts = await db.collection('posts').where('userId', '==', uid).get();
            for (const p of posts.docs) {
                try { await kxDeletePostEverywhere(p.id, p.data()); }
                catch (e) { console.warn('[Cuenta] Publicación sin borrar:', e); }
            }
        }
        const following = await userRef.collection('following').get();
        for (const f of following.docs) {
            // Me quito de sus seguidores y le resto uno, en el mismo lote (lo exige la regla del contador)
            const b = db.batch();
            b.delete(db.collection('users').doc(f.id).collection('followers').doc(uid));
            b.update(db.collection('users').doc(f.id), { 'stats.followersCount': firebase.firestore.FieldValue.increment(-1) });
            b.delete(f.ref);
            try { await b.commit(); } catch (e) { console.warn('[Cuenta] Seguimiento sin borrar:', e); }
        }

        // Eliminar documento principal del usuario
        await userRef.delete();

        // 2. Eliminar de la colección de admins si existe
        try {
            await db.collection('admins').doc(uid).delete();
        } catch (e) {
            // Ignorar si no existe
        }

        // 3. Eliminar la cuenta de Firebase Auth
        await user.delete();

        showToast('Cuenta eliminada', 'success');

        // Recargar la página para mostrar la pantalla de login
        setTimeout(() => {
            window.location.reload();
        }, 1500);

        return true;

    } catch (error) {
        console.error('Error eliminando cuenta:', error);

        // Si el error es que requiere re-autenticación
        if (error.code === 'auth/requires-recent-login') {
            showToast('Por seguridad, cierra sesión y vuelve a iniciar antes de eliminar la cuenta', 'error');
        } else {
            showToast('Error al eliminar la cuenta', 'error', { detail: kxFriendlyError(error) });
        }
        return false;
    }
}

// SOLO LOCAL: en un navegador sobre localhost no se muestra el login, para revisar la interfaz sin cuenta.
// La app nativa (Capacitor) también corre en localhost, por eso se excluye; en cualquier otro host no hace nada.
function isLocalDevPreview() {
    return !isCapacitor
        && window.location.protocol === 'http:'
        && ['localhost', '127.0.0.1'].includes(window.location.hostname);
}

// Update UI based on auth state
// Foto de perfil en el botón Perfil de la barra inferior. El icono se queda hasta que la foto
// ha cargado, y vuelve si no hay foto o falla (sin red, enlace caducado)
function kxPaintNavPhoto(photo) {
    const box = document.querySelector('.bottom-nav .nav-avatar-placeholder');
    const img = box && box.querySelector('.nav-avatar-img');
    if (!img) return;
    if (!photo) {
        box.classList.remove('has-photo');
        img.removeAttribute('src');
        return;
    }
    if (img.getAttribute('src') === photo && box.classList.contains('has-photo')) return;
    img.onload = () => box.classList.add('has-photo');
    img.onerror = () => box.classList.remove('has-photo');
    img.referrerPolicy = 'no-referrer';
    img.src = photo;
}

function updateAuthUI(user) {
    kxPaintNavPhoto(user && user.photoURL);
    if (typeof updateFeedComposer === 'function') updateFeedComposer(user);
    const landingPage = document.getElementById('landing-page');
    const userProfileWrapper = document.getElementById('user-profile-wrapper');
    const userPhoto = document.getElementById('user-photo');
    const userPhotoDropdown = document.getElementById('user-photo-dropdown');
    const userName = document.getElementById('user-name');

    // Elements to hide/show when logged in/out
    // Assuming map container or main app wrapper needs to be hidden/shown?
    // For now, we just overlay the landing page, so map can stay underneath or be hidden.
    // Hiding map might save resources.
    const mapContainer = document.getElementById('map');
    const bottomNav = document.querySelector('.bottom-nav');

    // Check if elements exist
    if (!landingPage) {
        return;
    }

    if (user) {
        // Logged In
        landingPage.classList.add('hidden');
        if (userProfileWrapper) userProfileWrapper.classList.remove('hidden');

        // Update User Profile Info
        const photoUrl = user.photoURL;
        const userPhotoIcon = document.getElementById('user-photo-icon');

        const userName = user.displayName || user.email || 'Usuario';
        const fallbackAvatar = `https://ui-avatars.com/api/?name=${encodeURIComponent(userName)}&background=153E35&color=fff&size=200`;

        if (photoUrl) {
            if (userPhoto) {
                userPhoto.src = photoUrl;
                userPhoto.classList.remove('hidden');
                userPhoto.onerror = function () {
                    this.src = fallbackAvatar;
                    this.onerror = null;
                };
            }
            if (userPhotoDropdown) {
                userPhotoDropdown.src = photoUrl;
                userPhotoDropdown.onerror = function () {
                    this.src = fallbackAvatar;
                    this.onerror = null;
                };
            }

            // Hide fallback icon when photo is available
            if (userPhotoIcon) userPhotoIcon.style.display = 'none';
        } else {
            // No photo - show icon, hide photo
            if (userPhoto) {
                userPhoto.classList.add('hidden');
            }
            if (userPhotoIcon) userPhotoIcon.style.display = 'flex';
            if (userPhotoDropdown) {
                userPhotoDropdown.src = fallbackAvatar;
                userPhotoDropdown.onerror = null;
            }
        }

        if (userName) userName.textContent = user.displayName || user.email;

        // Show navigation
        if (bottomNav) bottomNav.style.display = 'flex';

    } else {
        // Logged Out
        // Solo mostrar landing-page en web, no en app nativa (que usa mobile-auth)
        const localPreview = isLocalDevPreview();
        if (!isCapacitor && !localPreview) {
            landingPage.classList.remove('hidden');
        }
        if (userProfileWrapper) userProfileWrapper.classList.add('hidden');

        // Hide navigation (en vista previa local se mantiene visible)
        if (bottomNav) bottomNav.style.display = localPreview ? 'flex' : 'none';
    }
}

// Foto que manda: la que subió la persona, luego la de la sesión, luego la guardada en su perfil.
// La sesión puede no traer foto (correo, Apple) aunque el perfil sí la tenga.
function kxResolveUserPhoto(authPhoto, savedPhoto) {
    if (savedPhoto && savedPhoto.includes('profile-photos')) return savedPhoto;
    return authPhoto || savedPhoto || null;
}

// Iguala la foto de la sesión a la del perfil y repinta "¿Qué quieres compartir?" y el menú
async function kxSyncSessionPhoto(user, photo) {
    if (!photo || user.photoURL === photo) return;
    try {
        await user.updateProfile({ photoURL: photo });
        if (currentUser && currentUser.uid === user.uid) updateAuthUI(currentUser);
    } catch (error) {
        console.warn('[Cuenta] Foto de la sesión sin actualizar:', error);
    }
}

// Create or update user document
async function createUserDocument(user) {
    try {
        const userRef = db.collection('users').doc(user.uid);
        const doc = await userRef.get();

        if (!doc.exists) {
            // Create new user document
            await userRef.set({
                displayName: user.displayName,
                email: user.email,
                photoURL: user.photoURL,
                createdAt: firebase.firestore.FieldValue.serverTimestamp(),
                favorites: [],
                stats: {
                    totalAscents: 0,
                    favoriteSchools: 0
                }
            });
        } else {
            // Update user info
            const updateData = {
                displayName: user.displayName,
                lastLogin: firebase.firestore.FieldValue.serverTimestamp()
            };

            // No pisar una foto subida por el usuario (Storage: profile-photos/) con la de Auth:
            // si el guardado del perfil falló a medias, Auth aún podría tener la foto antigua
            // Y nunca borrarla porque la sesión venga sin foto
            const photo = kxResolveUserPhoto(user.photoURL, doc.data().photoURL);
            if (photo) updateData.photoURL = photo;

            await kxSyncSessionPhoto(user, photo);
            await userRef.update(updateData);
        }
    } catch (error) {
        console.error('Error creating/updating user document:', error);
    }
}

// Check if user is admin and show admin menu
async function checkAndShowAdminMenu() {
    if (!currentUser) return;

    try {
        const adminDoc = await db.collection('admins').doc(currentUser.uid).get();
        const adminMenuItem = document.getElementById('admin-users-menu-item');

        const adminData = adminDoc.exists ? adminDoc.data() : null;
        if (adminDoc.exists) {
            // User is admin - show menu item
            if (adminMenuItem) {
                adminMenuItem.classList.remove('hidden');
            }
        } else {
            // User is not admin - hide menu item
            if (adminMenuItem) {
                adminMenuItem.classList.add('hidden');
            }
        }
    } catch (error) {
        console.error('Error checking admin status:', error);
    }
}

// Event listeners
document.addEventListener('DOMContentLoaded', () => {
    // Initialize modal elements
    initLoginElements();

    const loginBtn = document.getElementById('login-btn');
    const logoutBtn = document.getElementById('logout-btn');
    const userPhoto = document.getElementById('user-photo');
    const userDropdown = document.getElementById('user-dropdown');

    // Update UI with current user (if already signed in)
    if (currentUser) {
        updateAuthUI(currentUser);
    }

    if (loginBtn) {
        loginBtn.addEventListener('click', signInWithGoogle);
    }

    if (logoutBtn) {
        logoutBtn.addEventListener('click', signOut);
    }

    // Toggle dropdown when clicking profile button
    const userPhotoBtnWrapper = document.getElementById('user-photo-btn-wrapper');
    if (userPhotoBtnWrapper) {
        userPhotoBtnWrapper.addEventListener('click', (e) => {
            e.stopPropagation();
            if (userDropdown) {
                userDropdown.classList.toggle('hidden');
            }
        });
    }

    // Close dropdown when clicking outside
    document.addEventListener('click', (e) => {
        if (userDropdown && !userDropdown.classList.contains('hidden')) {
            if (!e.target.closest('#user-profile-wrapper')) {
                userDropdown.classList.add('hidden');
            }
        }
    });

    // Admin users button
    const adminUsersBtn = document.getElementById('admin-users-btn');
    if (adminUsersBtn) {
        adminUsersBtn.addEventListener('click', () => {
            window.location.href = 'admin-users.html';
        });
    }
});
