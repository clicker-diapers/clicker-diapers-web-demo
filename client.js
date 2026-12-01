import {
  auth,
  db,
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
  collection,
  getDocs,
  updateDoc,
  serverTimestamp
} from './firebase.js';

let currentUser = null;
let profiles = [];
let activeConversation = null;
let companyAccess = false;
let brandClicks = 0;
let brandTimer;
let pollTimer;
let searchTimer;

const ADMIN_UID = 'N0AaYSauyiQRtBBxoDkzSCzIIHJ2';
let companyProfiles = [];

const $ = selector => document.querySelector(selector);
const $$ = selector => Array.from(document.querySelectorAll(selector));

function alertBox(element, text, ok = false) {
  if (!element) return;
  element.textContent = text;
  element.className = 'notice show' + (ok ? ' ok' : '');
}

function showScreen(id) {
  $$('.screen').forEach(screen => {
    screen.classList.toggle('active', screen.id === id);
  });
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

  return messages[error.code] || error.message || 'No se pudo completar la operación.';
}

// --------------------------------------------------
// INSIGNIAS DE CLICKER DIAPERS
// --------------------------------------------------

function installBadgeStyles() {
  if (document.getElementById('cd-badge-styles')) return;

  const style = document.createElement('style');
  style.id = 'cd-badge-styles';

  style.textContent = `
    .cd-badges {
      display: inline-flex;
      align-items: center;
      gap: 5px;
      margin-left: 6px;
      vertical-align: middle;
    }

    .cd-badge {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 19px;
      height: 19px;
      border-radius: 50%;
      font-size: 12px;
      font-weight: 800;
      line-height: 1;
    }

    .cd-badge-partial {
      color: #fff;
      background: #2585e8;
    }

    .cd-badge-verified {
      color: #fff;
      background: #d6a52c;
    }

    .cd-company-badge {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 21px;
      height: 21px;
      border-radius: 6px;
      font-size: 13px;
      font-weight: 800;
    }

    .cd-company-admin {
      color: #fff;
      background: #c99a24;
    }

    .cd-company-moderator {
      color: #fff;
      background: #287bd8;
    }

    .cd-company-support {
      color: #fff;
      background: #8954bd;
    }
  `;

  document.head.appendChild(style);
}

function getBadgesHTML(profile) {
  const verification = profile?.verificationStatus;
  const companyRole = profile?.companyRole;

  let html = '<span class="cd-badges">';

  if (verification === 'partial') {
    html += `
      <span class="cd-badge cd-badge-partial"
        title="Verificación parcial"
        aria-label="Verificación parcial">✓</span>
    `;
  }

  if (verification === 'verified') {
    html += `
      <span class="cd-badge cd-badge-verified"
        title="Verificación completa"
        aria-label="Verificación completa">✓</span>
    `;
  }

  const companyBadges = {
    admin: {
      className: 'cd-company-admin',
      symbol: '★',
      title: 'Administrador'
    },
    moderator: {
      className: 'cd-company-moderator',
      symbol: '✓',
      title: 'Moderador'
    },
    support: {
      className: 'cd-company-support',
      symbol: '?',
      title: 'Soporte'
    }
  };

  const companyBadge = companyBadges[companyRole];

  if (companyBadge) {
    html += `
      <span class="cd-company-badge ${companyBadge.className}"
        title="${companyBadge.title}"
        aria-label="${companyBadge.title}">
        ${companyBadge.symbol}
      </span>
    `;
  }

  html += '</span>';

  return html;
}

installBadgeStyles();

// --------------------------------------------------
// SELECCIÓN DEL TIPO DE CUENTA
// --------------------------------------------------

let selectedRole = 'caregiver';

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

    $('#loginPane').hidden = registration;
    $('#registerPane').hidden = !registration;
  });
});

// --------------------------------------------------
// REGISTRO CON FIREBASE
// --------------------------------------------------

$('#registerForm').addEventListener('submit', async event => {
  event.preventDefault();

  const form = event.currentTarget;
  if (!form.reportValidity()) return;

  const name = $('#fullName').value.trim();
  const email = $('#regEmail').value.trim();
  const password = $('#regPass').value;
  const age = Number($('#age').value);
  const location = $('#location').value.trim();

  if (!name || !email || !password || !location) {
    alertBox($('#registerNotice'), 'Completa todos los campos.');
    return;
  }

  if (age < 18) {
    alertBox($('#registerNotice'), 'Para esta prueba solo se permiten cuentas ficticias de adultos.');
    return;
  }

  let registerStage = 'Preparando registro';

  try {
    registerStage = 'Crear cuenta en Authentication';

    const credential = await createUserWithEmailAndPassword(
      auth,
      email,
      password
    );

    const user = credential.user;

    console.log('========== DIAGNÓSTICO FIREBASE ==========');
    console.log('Usuario UID:', user.uid);
    console.log('Usuario autenticado:', auth.currentUser?.uid);
    console.log('Proyecto Firebase:', db.app.options.projectId);
    console.log(
      'Coinciden los UID:',
      user.uid === auth.currentUser?.uid
    );
    console.log('Estado de autenticación:', auth.currentUser ? 'Autenticado' : 'No autenticado');
    console.log('==========================================');

    registerStage = 'Actualizar nombre de usuario';

    await updateProfile(user, {
      displayName: name
    });

    registerStage = 'Guardar documento users en Firestore';

    console.log('Intentando guardar users...');
    console.log('UID del documento:', user.uid);
    console.log('ANTES DE GUARDAR:', auth.currentUser?.uid);

    await setDoc(doc(db, 'users', user.uid), {
      uid: user.uid,
      email: user.email,
      role: selectedRole,
      verificationStatus: 'unverified',
      companyRole: null,
      createdAt: serverTimestamp()
    });

    console.log('DESPUÉS DE GUARDAR:', auth.currentUser?.uid);
    console.log('Documento users guardado correctamente.');

    registerStage = 'Guardar documento publicProfiles en Firestore';

    await setDoc(doc(db, 'publicProfiles', user.uid), {
      uid: user.uid,
      displayName: name,
      role: selectedRole,
      verificationStatus: 'unverified',
      companyRole: null
    });

    console.log('Documento publicProfiles guardado correctamente.');

    registerStage = 'Enviar correo de verificación';

    try {
      await sendEmailVerification(user);
    } catch (verificationError) {
      console.warn('No se pudo enviar el correo:', verificationError);
    }

    enter({
      id: user.uid,
      name,
      email: user.email,
      role: selectedRole,
      location
    });

    alertBox(
      $('#registerNotice'),
      '¡Cuenta creada! Comprueba tu correo para verificarlo.',
      true
    );

  } catch (error) {
    console.error('ERROR COMPLETO DEL REGISTRO:', error);
    console.error('FASE DEL REGISTRO:', registerStage);
    console.error('CÓDIGO:', error.code);
    console.error('MENSAJE:', error.message);
    console.error('PROYECTO FIREBASE:', db.app.options.projectId);
    console.error('USUARIO AUTENTICADO:', auth.currentUser?.uid || 'Ninguno');

    alertBox(
      $('#registerNotice'),
      `Fallo en: ${registerStage}\nCódigo: ${error.code || 'Desconocido'}\nMensaje: ${error.message || error}`
    );
  }
});

// --------------------------------------------------
// INICIO DE SESIÓN
// --------------------------------------------------

$('#loginForm').addEventListener('submit', async event => {
  event.preventDefault();

  const email = $('#loginEmail').value.trim();
  const password = $('#loginPass').value;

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

    const profile = snapshot.data();

    if (profile.role !== 'staff' && profile.role !== selectedRole) {
      await signOut(auth);
      throw new Error('El tipo de cuenta seleccionado no coincide con tu cuenta.');
    }

    enter({
      id: user.uid,
      name: user.displayName || 'Usuario',
      email: user.email,
      role: profile.role,
      companyRole: profile.companyRole || null,
      location: 'Localidad pendiente'
    });

  } catch (error) {
    alertBox($('#loginNotice'), firebaseErrorMessage(error));
  }
});
