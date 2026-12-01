import {
  auth,
  db,
  storage,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
  onAuthStateChanged,
  updateProfile,
  sendEmailVerification,
  sendPasswordResetEmail,
  doc,
  setDoc,
  getDoc,
  updateDoc,
  collection,
  getDocs,
  addDoc,
  query,
  where,
  orderBy,
  onSnapshot,
  serverTimestamp,
  ref,
  uploadBytes,
  getDownloadURL,
  deleteObject
} from './firebase.js';

import {
  initModeration,
  checkUserBan,
  updateModerationUser
} from './moderation.js';

// --------------------------------------------------
// CONFIGURACIÓN
// --------------------------------------------------

const ADMIN_UID = 'N0AaYSauyiQRtBBxoDkzSCzIIHJ2';

let currentUser = null;
window.getCurrentUID = () => currentUser?.uid ?? null;

let profiles = [];
let activeConversation = null;
let messagesUnsubscribe = null;
let inboxUnsubscribe = null;
let searchTimer = null;
let pendingPhotoFile = null;
let clearExistingPhoto = false;
let enteringUid = null;
let authReady = false;

const $ = selector => document.querySelector(selector);
const $$ = selector => Array.from(document.querySelectorAll(selector));

function alertBox(element, message, ok = false) {
  if (!element) return;
  element.textContent = message;
  element.className = 'notice show' + (ok ? ' ok' : '');
}

function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, char => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  }[char]));
}

function firebaseErrorMessage(error) {
  const messages = {
    'auth/email-already-in-use': 'Este correo ya está registrado.',
    'auth/invalid-email': 'El correo electrónico no es válido.',
    'auth/weak-password': 'La contraseña es demasiado débil.',
    'auth/invalid-credential': 'Correo o contraseña incorrectos.',
    'auth/user-not-found': 'No existe una cuenta con ese correo.',
    'auth/wrong-password': 'La contraseña es incorrecta.',
    'auth/too-many-requests': 'Demasiados intentos. Espera un poco.',
    'permission-denied': 'Firebase ha bloqueado esta operación. Revisa las reglas de seguridad.'
  };

  return messages[error?.code] ||
    error?.message ||
    'No se pudo completar la operación.';
}

function showScreen(id) {
  $$('.screen').forEach(screen => {
    screen.classList.toggle('active', screen.id === id);
  });
}

function isAdmin(user = currentUser) {
  return user?.uid === ADMIN_UID || user?.id === ADMIN_UID;
}

// El rol interno se conserva; esta función solo determina la etiqueta pública.
function isStaffProfile(user) {
  const uid = user?.uid || user?.id;
  return uid === ADMIN_UID || (
    user?.role === 'staff' &&
    ['moderator', 'support'].includes(user?.companyRole)
  );
}

function getPublicRole(user) {
  if (!user) return 'Usuario';
  if (isStaffProfile(user)) return 'STAFF';
  if (user.role === 'caregiver') return 'Niñero/a';
  if (user.role === 'family') return 'Familia';
  return 'Usuario';
}

function canAccessAdminPanel(user = currentUser) {
  return isAdmin(user) ||
    (
      user?.role === 'staff' &&
      ['moderator', 'support'].includes(user?.companyRole)
    );
}

function normaliseUser(user, profile = {}) {
  return {
    id: user.uid,
    uid: user.uid,
    name: profile.name || profile.displayName || user.displayName || 'Usuario',
    displayName: profile.displayName || profile.name || user.displayName || 'Usuario',
    email: user.email || '',
    age: profile.age || null,
    role: profile.role || 'caregiver',
    location: profile.location || '',
    companyRole: profile.companyRole || null,
    verificationStatus: profile.verificationStatus || 'unverified',
    photoURL: profile.photoURL || '',
    bio: profile.bio || '',
    price: profile.price ?? '',
    experience: profile.experience || '',
    education: profile.education || '',
    languages: profile.languages || '',
    services: profile.services || '',
    availability: profile.availability || {}
  };
}

// --------------------------------------------------
// CONTENEDORES DE PÁGINAS Y NAVEGACIÓN
// --------------------------------------------------

function getPagesRoot() {
  const app = $('#appScreen');

  if (!app) {
    console.error('No se encuentra #appScreen.');
    return null;
  }

  let root = $('#cdAdminPages');

  if (!root) {
    root = document.createElement('div');
    root.id = 'cdAdminPages';
    app.appendChild(root);
  }

  return root;
}

function getNavigationRoot() {
  const firstNavItem = $('[data-page]');

  if (firstNavItem?.parentElement) {
    return firstNavItem.parentElement;
  }

  const app = $('#appScreen');

  if (app) return app;

  console.error('No se encuentra un contenedor de navegación.');
  return null;
}

function createNavigationButton(id, label, callback) {
  let button = document.getElementById(id);

  if (button) return button;

  const nav = getNavigationRoot();

  if (!nav) return null;

  button = document.createElement('button');
  button.type = 'button';
  button.id = id;
  button.textContent = label;
  button.addEventListener('click', callback);

  nav.appendChild(button);

  return button;
}

// --------------------------------------------------
// INSIGNIAS
// --------------------------------------------------

function installBadgeStyles() {
  if ($('#cd-badge-styles')) return;

  const style = document.createElement('style');
  style.id = 'cd-badge-styles';

  style.textContent = `
    .cd-badges {
      display:inline-flex;
      align-items:center;
      gap:5px;
      margin-left:6px;
      vertical-align:middle;
    }

    .cd-badge,.cd-company-badge {
      display:inline-flex;
      align-items:center;
      justify-content:center;
      color:#fff;
      font-weight:800;
    }

    .cd-badge {
      width:19px;
      height:19px;
      border-radius:50%;
      font-size:12px;
    }

    .cd-badge-partial { background:#2585e8; }
    .cd-badge-verified { background:#d6a52c; }

    .cd-company-badge {
      width:21px;
      height:21px;
      border-radius:6px;
      font-size:13px;
    }

    .cd-company-admin { background:#c99a24; }
    .cd-company-moderator { background:#287bd8; }
    .cd-company-support { background:#8954bd; }
  `;

  document.head.appendChild(style);
}

function getBadgesHTML(profile = {}) {
  let html = '<span class="cd-badges">';

  if (profile.verificationStatus === 'partial') {
    html += '<span class="cd-badge cd-badge-partial" title="Verificación parcial">✓</span>';
  }

  if (profile.verificationStatus === 'verified') {
    html += '<span class="cd-badge cd-badge-verified" title="Verificación completa">✓</span>';
  }

  const badges = {
    admin: ['cd-company-admin', '★', 'Administrador'],
    moderator: ['cd-company-moderator', '✓', 'Moderador'],
    support: ['cd-company-support', '?', 'Soporte']
  };

  const badge = badges[profile.companyRole];

  if (badge) {
    html += `<span class="cd-company-badge ${badge[0]}" title="${badge[2]}">${badge[1]}</span>`;
  }

  return html + '</span>';
}

installBadgeStyles();

// --------------------------------------------------
// TIPO DE CUENTA
// --------------------------------------------------

let selectedRole = 'staff';

$$('[data-role]').forEach(button => {
  button.addEventListener('click', () => {
    selectedRole = button.dataset.role;

    $$('[data-role]').forEach(item => {
      item.setAttribute(
        'aria-pressed',
        String(item.dataset.role === selectedRole)
      );
    });
  });
});

$$('[data-show]').forEach(button => {
  button.addEventListener('click', () => {
    const registration = button.dataset.show === 'register';

    if ($('#loginPane')) $('#loginPane').hidden = registration;
    if ($('#registerPane')) $('#registerPane').hidden = !registration;
  });
});

// --------------------------------------------------
// CONTROL DE ACCESO Y MODERACIÓN
// --------------------------------------------------

async function validateBan(uid) {
  const ban = await checkUserBan(uid);

  // checkUserBan devuelve el documento del baneo si está activo.
  if (!ban) return;

  await signOut(auth);

  const reason = ban.reason || 'Incumplimiento de las normas.';

  const expiry = ban.type === 'permanent'
    ? 'El bloqueo es permanente.'
    : 'La cuenta tiene un bloqueo temporal.';

  throw new Error(
    `Tu cuenta está suspendida. Motivo: ${reason}. ${expiry}`
  );
}

async function completeLogin(user, profile) {
  await validateBan(user.uid);

  const normalized = normaliseUser(user, profile);

  if (enteringUid === user.uid && currentUser) return;

  enteringUid = user.uid;

  enter(normalized);

  try {
    await initModeration(db, normalized);
    updateModerationUser(normalized);
  } catch (error) {
    console.error('Error al iniciar moderación:', error);
  }
}

// --------------------------------------------------
// REGISTRO
// --------------------------------------------------

$('#registerForm')?.addEventListener('submit', async event => {
  event.preventDefault();

  const form = event.currentTarget;
  if (!form.reportValidity()) return;

  const name = $('#fullName')?.value.trim();
  const email = $('#regEmail')?.value.trim();
  const password = $('#regPass')?.value;
  const age = Number($('#age')?.value);
  const location = $('#location')?.value.trim();

  if (!name || !email || !password || !location) {
    alertBox($('#registerNotice'), 'Completa todos los campos.');
    return;
  }

  if (age < 18) {
    alertBox(
      $('#registerNotice'),
      'Para esta prueba solo se permiten cuentas ficticias de adultos.'
    );
    return;
  }

  let stage = 'Preparando registro';

  try {
    stage = 'Crear cuenta';

    const credential = await createUserWithEmailAndPassword(
      auth,
      email,
      password
    );

    const user = credential.user;

    stage = 'Actualizar nombre';

    await updateProfile(user, { displayName: name });

    const userData = {
      uid: user.uid,
      name,
      displayName: name,
      email: user.email,
      age,
      location,
      role: selectedRole,
      verificationStatus: 'unverified',
      companyRole: null,
      createdAt: serverTimestamp()
    };

    stage = 'Guardar cuenta privada';

    await setDoc(doc(db, 'users', user.uid), userData);

    stage = 'Crear perfil público';

    await setDoc(doc(db, 'publicProfiles', user.uid), {
      uid: user.uid,
      name,
      displayName: name,
      location,
      role: selectedRole,
      verificationStatus: 'unverified',
      companyRole: null,
      photoURL: '',
      bio: '',
      price: '',
      experience: '',
      education: '',
      languages: '',
      services: '',
      availability: {},
      createdAt: serverTimestamp()
    });

    try {
      await sendEmailVerification(user);
    } catch (error) {
      console.warn('No se pudo enviar el correo de verificación:', error);
    }

    await completeLogin(user, userData);

    alertBox(
      $('#registerNotice'),
      '¡Cuenta creada! Comprueba tu correo para verificarlo.',
      true
    );

  } catch (error) {
    console.error('Error de registro:', stage, error);

    alertBox(
      $('#registerNotice'),
      `Fallo en: ${stage}. ${firebaseErrorMessage(error)}`
    );
  }
});

// --------------------------------------------------
// INICIO DE SESIÓN
// --------------------------------------------------

$('#loginForm')?.addEventListener('submit', async event => {
  event.preventDefault();

  const email = $('#loginEmail')?.value.trim();
  const password = $('#loginPass')?.value;

  try {
    const credential = await signInWithEmailAndPassword(
      auth,
      email,
      password
    );

    const user = credential.user;

    const snapshot = await getDoc(doc(db, 'users', user.uid));

    if (!snapshot.exists()) {
      await signOut(auth);
      throw new Error('No encontramos el perfil de esta cuenta.');
    }

    await completeLogin(user, snapshot.data());

  } catch (error) {
    alertBox($('#loginNotice'), firebaseErrorMessage(error));
  }
});

// --------------------------------------------------
// RECUPERACIÓN DE CONTRASEÑA
// --------------------------------------------------

$('#forgot')?.addEventListener('click', async () => {
  const email = $('#loginEmail')?.value.trim();

  if (!email) {
    alertBox($('#loginNotice'), 'Escribe tu correo electrónico primero.');
    return;
  }

  try {
    await sendPasswordResetEmail(auth, email);

    alertBox(
      $('#loginNotice'),
      'Si la cuenta existe, recibirás un correo para restablecer la contraseña.',
      true
    );
  } catch (error) {
    alertBox($('#loginNotice'), firebaseErrorMessage(error));
  }
});

// --------------------------------------------------
// ENTRAR EN LA APLICACIÓN
// --------------------------------------------------

function enter(user) {
  currentUser = user;

  showScreen('appScreen');

  const name = user.name || 'Tu perfil';
  const initial = name.slice(0, 1).toUpperCase();

  if ($('#profileName')) {
    $('#profileName').innerHTML =
      `${escapeHtml(name)} ${getBadgesHTML(user)}`;
  }

  if ($('#profileAvatar')) {
    $('#profileAvatar').innerHTML = user.photoURL
      ? `<img src="${escapeHtml(user.photoURL)}" alt="Foto de perfil">`
      : escapeHtml(initial);
  }

  if ($('#composeAvatar')) {
    $('#composeAvatar').textContent = initial;
  }

  if ($('#logout')) $('#logout').textContent = initial;

  if ($('#searchNav')) {
    $('#searchNav').hidden = user.role !== 'family';
  }

  if ($('#mobileSearchNav')) {
    $('#mobileSearchNav').hidden = user.role !== 'family';
  }

  if ($('#editOwnProfile')) {
    $('#editOwnProfile').hidden = user.role !== 'caregiver';
  }

  if ($('#editProfileNav')) {
    $('#editProfileNav').hidden = user.role !== 'caregiver';
  }

  showArea('home');

  if ($('#feedPage')) $('#feedPage').hidden = false;
  if ($('#messagesPage')) $('#messagesPage').hidden = true;
  if ($('#chatView')) $('#chatView').hidden = true;

  loadOwnBadges(user.id);
  loadProfiles();
  listenInbox();

  installCompanyPanel();
  installStaffAdminPanel();
}

// --------------------------------------------------
// INSIGNIAS DEL USUARIO
// --------------------------------------------------

async function loadOwnBadges(userId) {
  try {
    const snapshot = await getDoc(
      doc(db, 'publicProfiles', userId)
    );

    if (!snapshot.exists() || currentUser?.id !== userId) return;

    const profile = snapshot.data();

    if ($('#profileName')) {
      $('#profileName').innerHTML =
        `${escapeHtml(currentUser.name)} ${getBadgesHTML(profile)}`;
    }
