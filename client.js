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
// IDIOMAS: CASTELLANO / CATALÀ
// --------------------------------------------------

const CD_TRANSLATIONS = {
  es: {},
  ca: {
    "Este correo ya está registrado.": "Aquest correu ja està registrat.",
    "El correo electrónico no es válido.": "L'adreça electrònica no és vàlida.",
    "La contraseña es demasiado débil.": "La contrasenya és massa feble.",
    "Correo o contraseña incorrectos.": "Correu o contrasenya incorrectes.",
    "No existe una cuenta con ese correo.": "No existeix cap compte amb aquest correu.",
    "La contraseña es incorrecta.": "La contrasenya és incorrecta.",
    "Demasiados intentos. Espera un poco.": "Massa intents. Espera una estona.",
    "Firebase ha bloqueado esta operación. Revisa las reglas de seguridad.": "Firebase ha bloquejat aquesta operació. Revisa les regles de seguretat.",
    "Usuario": "Usuari",
    "Acoso": "Assetjament",
    "Comportamiento inapropiado": "Comportament inadequat",
    "Fraude o engaño": "Frau o engany",
    "Perfil falso": "Perfil fals",
    "Problema de seguridad": "Problema de seguretat",
    "Otro motivo": "Un altre motiu",
    "Debes iniciar sesión para reportar a un usuario.": "Has d'iniciar la sessió per denunciar un usuari.",
    "No puedes reportar tu propia cuenta.": "No pots denunciar el teu propi compte.",
    "No puedes reportar una cuenta interna desde este formulario.": "No pots denunciar un compte intern des d'aquest formulari.",
    "El motivo seleccionado no es válido.": "El motiu seleccionat no és vàlid.",
    "Debes explicar el motivo del reporte.": "Has d'explicar el motiu de la denúncia.",
    "La descripción no puede superar los 2000 caracteres.": "La descripció no pot superar els 2.000 caràcters.",
    "Tu reporte se ha enviado correctamente. El equipo de moderación lo revisará.": "La teva denúncia s'ha enviat correctament. L'equip de moderació la revisarà.",
    "Reportar usuario": "Denunciar usuari",
    "Mostrar contraseña": "Mostra la contrasenya",
    "Ocultar contraseña": "Amaga la contrasenya",
    "Verificación parcial": "Verificació parcial",
    "Verificación completa": "Verificació completa",
    "Administrador": "Administrador",
    "Moderador": "Moderador",
    "Soporte": "Suport",
    "Familia": "Família",
    "Equipo Clicker Diapers": "Equip Clicker Diapers",
    "Niñero/a": "Cangur",
    "Completa todos los campos.": "Completa tots els camps.",
    "Para esta prueba solo se permiten cuentas ficticias de adultos.": "Per a aquesta prova només es permeten comptes ficticis d'adults.",
    "Preparando registro": "Preparant el registre",
    "Crear cuenta": "Crear compte",
    "Actualizar nombre": "Actualitzar el nom",
    "Guardar cuenta privada": "Desar el compte privat",
    "Crear perfil público": "Crear el perfil públic",
    "¡Cuenta creada! Comprueba tu correo para verificarlo.": "Compte creat! Comprova el teu correu per verificar-lo.",
    "No encontramos el perfil de esta cuenta.": "No hem trobat el perfil d'aquest compte.",
    "Escribe tu correo electrónico primero.": "Escriu primer la teva adreça electrònica.",
    "Si la cuenta existe, recibirás un correo para restablecer la contraseña.": "Si el compte existeix, rebràs un correu per restablir la contrasenya.",
    "Tu perfil": "El teu perfil",
    "Resultados de búsqueda": "Resultats de la cerca",
    "Personas que podrías conocer": "Persones que potser coneixes",
    "Todavía no hay perfiles disponibles.": "Encara no hi ha perfils disponibles.",
    "Localidad no indicada": "Localitat no indicada",
    "Buscando perfiles…": "S'estan cercant perfils…",
    "cuidador disponible": "cuidador disponible",
    "cuidadores disponibles": "cuidadors disponibles",
    "resultados": "resultats",
    "No se encontraron cuidadores": "No s'han trobat cuidadors",
    "Prueba a cambiar los filtros.": "Prova de canviar els filtres.",
    "Cuidador/a": "Cangur",
    "Sin descripción todavía.": "Encara no hi ha cap descripció.",
    "años de experiencia": "anys d'experiència",
    "Precio no indicado": "Preu no indicat",
    "Ver perfil": "Veure el perfil",
    "Perfil de familia": "Perfil de família",
    "Perfil de cuidador/a": "Perfil de cuidador/a",
    "Experiencia:": "Experiència:",
    "No indicada": "No indicada",
    "Formación:": "Formació:",
    "Idiomas:": "Idiomes:",
    "No indicados": "No indicats",
    "Contactar": "Contactar",
    "Vista previa de la foto": "Previsualització de la foto",
    "Perfil actualizado correctamente.": "Perfil actualitzat correctament.",
    "Escribe tu primer mensaje:": "Escriu el teu primer missatge:",
    "Escribe un mensaje.": "Escriu un missatge.",
    "Todavía no tienes conversaciones.": "Encara no tens converses.",
    "Conversación": "Conversa",
    "Panel de empresa": "Panell d'empresa",
    "Gestión de perfiles y permisos de Clicker Diapers.": "Gestió de perfils i permisos de Clicker Diapers.",
    "Empresa": "Empresa",
    "Sin verificar": "Sense verificar",
    "Verificado": "Verificat",
    "Sin cargo": "Sense càrrec",
    "Guardar": "Desar",
    "Estado de verificación no válido.": "L'estat de verificació no és vàlid.",
    "Cargo de empresa no válido.": "El càrrec de l'empresa no és vàlid.",
    "Perfil actualizado.": "Perfil actualitzat.",
    "Panel de administración": "Panell d'administració",
    "Herramientas internas de Clicker Diapers.": "Eines internes de Clicker Diapers.",
    "Moderación": "Moderació",
    "Las publicaciones estarán disponibles en una siguiente versión.": "Les publicacions estaran disponibles en una versió futura.",
    "Tu cuenta está suspendida. Motivo:": "El teu compte està suspès. Motiu:",
    "El bloqueo es permanente.": "El bloqueig és permanent.",
    "La cuenta tiene un bloqueo temporal.": "El compte té un bloqueig temporal."
  }
};

function cdLanguage() {
  return window.ClickerDiapersI18n?.getLanguage?.() === 'ca' ? 'ca' : 'es';
}

function cdT(value) {
  const language = cdLanguage();
  return CD_TRANSLATIONS[language]?.[String(value)] ?? value;
}

function cdTranslateDynamicDOM(root = document) {
  if (cdLanguage() !== 'ca' || !root) return;

  const walker = document.createTreeWalker(
    root,
    NodeFilter.SHOW_TEXT,
    {
      acceptNode(node) {
        if (!node.nodeValue?.trim()) return NodeFilter.FILTER_REJECT;
        if (node.parentElement?.closest('script,style,textarea,input,[contenteditable="true"]')) {
          return NodeFilter.FILTER_REJECT;
        }
        return NodeFilter.FILTER_ACCEPT;
      }
    }
  );

  const nodes = [];
  while (walker.nextNode()) nodes.push(walker.currentNode);

  nodes.forEach(node => {
    const original = node.nodeValue;
    const trimmed = original.trim();
    const translated = cdT(trimmed);
    if (translated !== trimmed) {
      node.nodeValue = original.replace(trimmed, translated);
    }
  });

  root.querySelectorAll?.('[title],[aria-label],[placeholder]').forEach(element => {
    ['title', 'aria-label', 'placeholder'].forEach(attribute => {
      const value = element.getAttribute(attribute);
      if (value) element.setAttribute(attribute, cdT(value));
    });
  });
}

let cdTranslationObserver = null;

function initClientTranslations() {
  cdTranslateDynamicDOM(document);

  if (cdTranslationObserver) cdTranslationObserver.disconnect();

  cdTranslationObserver = new MutationObserver(records => {
    records.forEach(record => {
      record.addedNodes.forEach(node => {
        if (node.nodeType === Node.ELEMENT_NODE) {
          cdTranslateDynamicDOM(node);
        } else if (node.nodeType === Node.TEXT_NODE) {
          const value = node.nodeValue?.trim();
          if (value) {
            const translated = cdT(value);
            if (translated !== value) node.nodeValue = node.nodeValue.replace(value, translated);
          }
        }
      });
    });
  });

  cdTranslationObserver.observe(document.body, {
    childList: true,
    subtree: true
  });
}

document.addEventListener('clicker-language-changed', initClientTranslations);
document.addEventListener('DOMContentLoaded', initClientTranslations);
if (document.readyState !== 'loading') initClientTranslations();

// --------------------------------------------------
// CONFIGURACIÓN
// --------------------------------------------------

const ADMIN_UID = 'rcEbwxPBvbUr8RzkNGRrc59jyYl2';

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
  element.textContent = cdT(message);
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

  return cdT(messages[error?.code] || error?.message || 'No se pudo completar la operación.');
}

function showScreen(id) {
  $$('.screen').forEach(screen => {
    screen.classList.toggle('active', screen.id === id);
  });
}

function isAdmin(user = currentUser) {
  return user?.uid === ADMIN_UID || user?.id === ADMIN_UID;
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
// SISTEMA DE REPORTES
// --------------------------------------------------

const REPORT_REASONS = {
  harassment: 'Acoso',
  inappropriate: 'Comportamiento inapropiado',
  fraud: 'Fraude o engaño',
  fake_profile: 'Perfil falso',
  safety: 'Problema de seguridad',
  other: 'Otro motivo'
};

async function reportUser(userId) {
  if (!currentUser) {
    alert('Debes iniciar sesión para reportar a un usuario.');
    return;
  }

  if (!userId || userId === currentUser.id) {
    alert('No puedes reportar tu propia cuenta.');
    return;
  }

  const reportedProfile = profiles.find(
    profile => profile.id === userId || profile.uid === userId
  );

  if (reportedProfile?.role === 'staff') {
    alert('No puedes reportar una cuenta interna desde este formulario.');
    return;
  }

  const reasonOptions = Object.entries(REPORT_REASONS)
    .map(([key, label]) => `${key}: ${label}`)
    .join('\n');

  const reason = prompt(
    `Selecciona el motivo escribiendo su código:\n\n${reasonOptions}`,
    'other'
  );

  if (reason === null) return;

  if (!Object.prototype.hasOwnProperty.call(REPORT_REASONS, reason)) {
    alert('El motivo seleccionado no es válido.');
    return;
  }

  const description = prompt(
    'Explica qué ha ocurrido. Incluye los detalles necesarios para que el equipo pueda revisar el caso:'
  );

  if (description === null) return;

  const cleanDescription = description.trim();

  if (!cleanDescription) {
    alert('Debes explicar el motivo del reporte.');
    return;
  }

  if (cleanDescription.length > 2000) {
    alert('La descripción no puede superar los 2000 caracteres.');
    return;
  }

  const confirmed = confirm(
    `Vas a reportar este perfil por: ${REPORT_REASONS[reason]}.\n\n¿Quieres enviar el reporte?`
  );

  if (!confirmed) return;

  try {
    await addDoc(collection(db, 'userReports'), {
      reporterUid: currentUser.uid,
      targetUid: userId,
      reason,
      description: cleanDescription,
      status: 'pending',
      createdAt: serverTimestamp()
    });

    alert('Tu reporte se ha enviado correctamente. El equipo de moderación lo revisará.');

  } catch (error) {
    console.error('Error enviando el reporte:', error);

    alert(
      `No se pudo enviar el reporte.\n${firebaseErrorMessage(error)}`
    );
  }
}

function installReportButtonStyles() {
  if ($('#cd-report-styles')) return;

  const style = document.createElement('style');
  style.id = 'cd-report-styles';

  style.textContent = `
    .cd-report-button {
      margin-top: 10px;
      padding: 9px 14px;
      border: 1px solid #d9534f;
      border-radius: 9px;
      background: transparent;
      color: #d9534f;
      cursor: pointer;
      font: inherit;
    }

    .cd-report-button:hover {
      background: rgba(217, 83, 79, 0.08);
    }
  `;

  document.head.appendChild(style);
}

function createReportButton(userId) {
  return `
    <button
      type="button"
      class="cd-report-button"
      data-report-user="${escapeHtml(userId)}">
      Reportar usuario
    </button>
  `;
}

installReportButtonStyles();

// --------------------------------------------------
// MOSTRAR / OCULTAR CONTRASEÑAS
// --------------------------------------------------

function installPasswordToggles() {
  const fields = [
    { id: 'loginPass', label: 'contraseña de inicio de sesión' },
    { id: 'regPass', label: 'contraseña de registro' }
  ];

  if (!$('#cd-password-toggle-styles')) {
    const style = document.createElement('style');
    style.id = 'cd-password-toggle-styles';

    style.textContent = `
      .cd-password-toggle {
        margin-top: 6px;
        padding: 6px 10px;
        border: 1px solid #888;
        border-radius: 7px;
        background: transparent;
        color: inherit;
        cursor: pointer;
        font: inherit;
        font-size: 13px;
      }

      .cd-password-toggle:hover {
        opacity: 0.8;
      }
    `;

    document.head.appendChild(style);
  }

  fields.forEach(({ id, label }) => {
    const input = document.getElementById(id);

    if (!input || input.dataset.toggleInstalled === 'true') {
      return;
    }

    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'cd-password-toggle';
    button.textContent = cdT('Mostrar contraseña');
    button.setAttribute('aria-controls', id);
    button.setAttribute('aria-label', `Mostrar ${label}`);
    button.setAttribute('aria-pressed', 'false');

    button.addEventListener('click', () => {
      const showing = input.type === 'text';

      input.type = showing ? 'password' : 'text';
      button.textContent = showing
        ? cdT('Mostrar contraseña')
        : cdT('Ocultar contraseña');

      button.setAttribute('aria-pressed', String(!showing));
      button.setAttribute(
        'aria-label',
        `${showing ? 'Mostrar' : 'Ocultar'} ${label}`
      );
    });

    input.insertAdjacentElement('afterend', button);
    input.dataset.toggleInstalled = 'true';
  });
}

installPasswordToggles();

// Delegación de eventos para todos los botones de reporte.
document.addEventListener('click', event => {
  const button = event.target.closest('[data-report-user]');
  if (!button) return;

  const userId = button.dataset.reportUser;

  reportUser(userId);
});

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
  button.textContent = cdT(label);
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

    if ($('#loginPane')) $('#loginPane').hidden = registration;
    if ($('#registerPane')) $('#registerPane').hidden = !registration;
  });
});

// --------------------------------------------------
// CONTROL DE ACCESO Y MODERACIÓN
// --------------------------------------------------

async function validateBan(uid) {
  const ban = await checkUserBan(uid);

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

  if ($('#profileMeta')) {
    $('#profileMeta').textContent =
      (user.role === 'family'
        ? 'Familia'
        : user.role === 'staff'
          ? 'Equipo Clicker Diapers'
          : 'Niñero/a') +
      (user.location ? ` · ${user.location}` : '');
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
  } catch (error) {
    console.error('Error al cargar insignias:', error);
  }
}

// --------------------------------------------------
// PERFILES PÚBLICOS
// --------------------------------------------------

async function loadProfiles() {
  if (!currentUser) return;

  try {
    const snapshot = await getDocs(
      collection(db, 'publicProfiles')
    );

    profiles = snapshot.docs
      .map(item => ({ id: item.id, ...item.data() }))
      .filter(profile =>
        profile.uid !== currentUser.id &&
        profile.role !== 'staff'
      );

    renderPeople();

  } catch (error) {
    if ($('#peopleList')) {
      $('#peopleList').innerHTML =
        `<div class="empty-state">${escapeHtml(firebaseErrorMessage(error))}</div>`;
    }
  }
}

function renderPeople() {
  const list = $('#peopleList');
  if (!list) return;

  const search = ($('#searchInput')?.value || '')
    .trim()
    .toLowerCase();

  const filtered = profiles.filter(profile =>
    (profile.displayName || '').toLowerCase().includes(search) ||
    (profile.location || '').toLowerCase().includes(search)
  );

  if ($('#peopleTitle')) {
    $('#peopleTitle').textContent = search
      ? 'Resultados de búsqueda'
      : 'Personas que podrías conocer';
  }

  if (!filtered.length) {
    list.innerHTML =
      '<div class="empty-state">Todavía no hay perfiles disponibles.</div>';
    return;
  }

  list.innerHTML = filtered.map(user => `
    <article class="person">
      <div class="person-avatar">
        ${user.photoURL
          ? `<img src="${escapeHtml(user.photoURL)}" alt="">`
          : escapeHtml((user.displayName || 'U').slice(0, 1).toUpperCase())}
      </div>
      <div>
        <h4>${escapeHtml(user.displayName || 'Usuario')} ${getBadgesHTML(user)}</h4>
        <p>${user.role === 'family' ? 'Familia' : 'Niñero/a'}</p>
        <div class="tags">${escapeHtml(user.location || 'Localidad no indicada')}</div>
        ${createReportButton(user.id)}
      </div>
    </article>
  `).join('');
}

// --------------------------------------------------
// NAVEGACIÓN
// --------------------------------------------------

function showArea(area) {
  const pages = {
    home: '#homeLayout',
    search: '#searchPage',
    profile: '#caregiverProfilePage',
    editor: '#editProfilePage',
    company: '#companyPage',
    admin: '#staffAdminPage'
  };

  Object.entries(pages).forEach(([name, selector]) => {
    const page = $(selector);
    if (page) page.hidden = name !== area;
  });

  if (area !== 'home') {
    if ($('#feedPage')) $('#feedPage').hidden = true;
    if ($('#messagesPage')) $('#messagesPage').hidden = true;
  }
}

function showSearchPage() {
  if (!currentUser || currentUser.role !== 'family') return;

  showArea('search');

  $$('[data-page]').forEach(item => {
    item.classList.toggle(
      'active',
      item.dataset.page === 'search'
    );
  });

  $('#searchPage')?.scrollIntoView({ block: 'start' });

  searchCaregivers();
}

// --------------------------------------------------
// BUSCADOR DE CUIDADORES
// --------------------------------------------------

async function searchCaregivers() {
  if (!currentUser || currentUser.role !== 'family') return;

  const list = $('#caregiverResults');
  if (!list) return;

  list.innerHTML =
    '<div class="empty-state">Buscando perfiles…</div>';

  try {
    const snapshot = await getDocs(
      collection(db, 'publicProfiles')
    );

    let caregivers = snapshot.docs
      .map(item => ({ id: item.id, ...item.data() }))
      .filter(profile =>
        profile.role === 'caregiver' &&
        profile.uid !== currentUser.id
      );

    const location = ($('#filterLocation')?.value || '')
      .trim()
      .toLowerCase();

    const minPrice = Number($('#filterMinPrice')?.value || 0);
    const maxPrice = Number($('#filterMaxPrice')?.value || Infinity);
    const minExperience = Number($('#filterExperience')?.value || 0);

    const language = ($('#filterLanguage')?.value || '')
      .trim()
      .toLowerCase();

    if (location) {
      caregivers = caregivers.filter(person =>
        (person.location || '').toLowerCase().includes(location)
      );
    }

    caregivers = caregivers.filter(person => {
      const price = Number(person.price);

      if (person.price !== '' && !Number.isNaN(price)) {
        if (price < minPrice || price > maxPrice) return false;
      } else if (minPrice > 0 || maxPrice !== Infinity) {
        return false;
      }

      const experience = Number(person.experience || 0);

      if (experience < minExperience) return false;

      if (
        language &&
        !(person.languages || '').toLowerCase().includes(language)
      ) {
        return false;
      }

      return true;
    });

    const sort = $('#filterSort')?.value;

    if (sort === 'price') {
      caregivers.sort((a, b) =>
        Number(a.price || Infinity) - Number(b.price || Infinity)
      );
    } else if (sort === 'experience') {
      caregivers.sort((a, b) =>
        Number(b.experience || 0) - Number(a.experience || 0)
      );
    }

    profiles = caregivers;

    if ($('#caregiverCount')) {
      $('#caregiverCount').textContent =
        `${caregivers.length} ${caregivers.length === 1
          ? 'cuidador disponible'
          : 'cuidadores disponibles'}`;
    }

    if ($('#searchSummary')) {
      $('#searchSummary').textContent =
        `${caregivers.length} resultados`;
    }

    if (!caregivers.length) {
      list.innerHTML = `
        <div class="empty-state" style="grid-column:1/-1">
          <h3>No se encontraron cuidadores</h3>
          <p>Prueba a cambiar los filtros.</p>
        </div>`;
      return;
    }

    list.innerHTML = caregivers.map(person => `
      <article class="care-card">
        <div class="care-photo">
          ${person.photoURL
            ? `<img src="${escapeHtml(person.photoURL)}" alt="">`
            : escapeHtml((person.displayName || 'U').slice(0, 1).toUpperCase())}
        </div>
        <div class="care-card-body">
          <h3>${escapeHtml(person.displayName || 'Cuidador/a')} ${getBadgesHTML(person)}</h3>
          <div class="care-meta">${escapeHtml(person.location || 'Localidad no indicada')}</div>
          <p class="care-bio">${escapeHtml(person.bio || 'Sin descripción todavía.')}</p>
          <div class="care-tags">
            ${person.experience
              ? `<span class="care-tag">${escapeHtml(person.experience)} años de experiencia</span>`
              : ''}
            ${person.languages
              ? `<span class="care-tag">${escapeHtml(person.languages)}</span>`
              : ''}
          </div>
          <div class="care-bottom">
            <span class="care-price">
              ${person.price !== ''
                ? `${escapeHtml(person.price)} €/h`
                : 'Precio no indicado'}
            </span>
          </div>
          <button class="secondary"
            data-open-caregiver="${escapeHtml(person.id)}">
            Ver perfil
          </button>
          ${createReportButton(person.id)}
        </div>
      </article>
    `).join('');

    list.querySelectorAll('[data-open-caregiver]').forEach(button => {
      button.addEventListener('click', () => {
        openCaregiver(button.dataset.openCaregiver);
      });
    });

  } catch (error) {
    list.innerHTML =
      `<div class="empty-state">${escapeHtml(firebaseErrorMessage(error))}</div>`;
  }
}

$('#careSearchForm')?.addEventListener('submit', event => {
  event.preventDefault();
  searchCaregivers();
});

$('#careSearchForm')?.addEventListener('reset', () => {
  setTimeout(searchCaregivers, 0);
});

// --------------------------------------------------
// PERFIL DE CUIDADOR
// --------------------------------------------------

function openCaregiver(id) {
  const person = profiles.find(profile => profile.id === id);
  if (!person) return;

  const container = $('#caregiverProfile');
  if (!container) return;

  container.innerHTML = `
    <article class="detail-card">
      <div class="detail-hero">
        <div class="detail-photo">
          ${person.photoURL
            ? `<img src="${escapeHtml(person.photoURL)}" alt="">`
            : escapeHtml((person.displayName || 'U').slice(0, 1).toUpperCase())}
        </div>
        <div class="detail-title">
          <span class="eyebrow">Perfil de ${person.role === 'family' ? 'familia' : 'cuidador/a'}</span>
          <h1>${escapeHtml(person.displayName || 'Usuario')} ${getBadgesHTML(person)}</h1>
          <p>${escapeHtml(person.location || 'Localidad no indicada')}</p>
          ${
            person.role === 'caregiver'
              ? `
                <div class="detail-rate">
                  ${person.price !== ''
                    ? `${escapeHtml(person.price)} €/h`
                    : 'Precio no indicado'}
                </div>
                <p>${escapeHtml(person.bio || 'Sin descripción todavía.')}</p>
                <p>Experiencia: ${escapeHtml(person.experience || 'No indicada')}</p>
                <p>Formación: ${escapeHtml(person.education || 'No indicada')}</p>
                <p>Idiomas: ${escapeHtml(person.languages || 'No indicados')}</p>
                <button class="primary" id="startContact">Contactar</button>
              `
              : ''
          }
          ${createReportButton(person.id)}
        </div>
      </div>
    </article>
  `;

  $('#startContact')?.addEventListener('click', () => {
    openContactDialog(person.id);
  });

  showArea('profile');
  $('#caregiverProfilePage')?.scrollIntoView({ block: 'start' });
}

$('#backToSearch')?.addEventListener('click', showSearchPage);

// --------------------------------------------------
// EDITOR DE PERFIL
// --------------------------------------------------

function setPhotoPreview(data) {
  const preview = $('#photoPreview');
  if (!preview) return;

  if (data) {
    preview.innerHTML =
      `<img src="${escapeHtml(data)}" alt="Vista previa de la foto">`;
  } else {
    preview.textContent =
      currentUser?.name?.slice(0, 1).toUpperCase() || 'CD';
  }
}

async function openProfileEditor() {
  if (!currentUser || currentUser.role !== 'caregiver') return;

  try {
    const snapshot = await getDoc(
      doc(db, 'publicProfiles', currentUser.id)
    );

    const profile = snapshot.exists() ? snapshot.data() : {};

    if ($('#profileBio')) $('#profileBio').value = profile.bio || '';
    if ($('#profilePrice')) $('#profilePrice').value = profile.price ?? '';
    if ($('#profileExperience')) $('#profileExperience').value = profile.experience || '';
    if ($('#profileEducation')) $('#profileEducation').value = profile.education || '';
    if ($('#profileLanguages')) $('#profileLanguages').value = profile.languages || '';
    if ($('#profileServices')) $('#profileServices').value = profile.services || '';

    if ($('#profilePhoto')) $('#profilePhoto').value = '';

    pendingPhotoFile = null;
    clearExistingPhoto = false;

    setPhotoPreview(profile.photoURL || '');

    showArea('editor');
    $('#editProfilePage')?.scrollIntoView({ block: 'start' });

  } catch (error) {
    alert(firebaseErrorMessage(error));
  }
}

$('#editOwnProfile')?.addEventListener('click', openProfileEditor);
$('#editProfileNav')?.addEventListener('click', openProfileEditor);

$('#profilePhoto')?.addEventListener('change', event => {
  const file = event.target.files?.[0];
  if (!file) return;

  if (!file.type.startsWith('image/')) {
    alert('Selecciona un archivo de imagen.');
    return;
  }

  if (file.size > 5 * 1024 * 1024) {
    alert('La imagen no puede superar los 5 MB.');
    return;
  }

  pendingPhotoFile = file;
  clearExistingPhoto = false;

  setPhotoPreview(URL.createObjectURL(file));
});

$('#removePhoto')?.addEventListener('click', () => {
  pendingPhotoFile = null;
  clearExistingPhoto = true;

  if ($('#profilePhoto')) $('#profilePhoto').value = '';

  setPhotoPreview('');
});

$('#backFromEditor')?.addEventListener('click', () => {
  showArea('home');
});

$('#caregiverProfileForm')?.addEventListener('submit', async event => {
  event.preventDefault();

  if (!currentUser || currentUser.role !== 'caregiver') return;

  const button = event.currentTarget.querySelector(
    'button[type="submit"]'
  );

  if (button) button.disabled = true;

  try {
    const profileRef = doc(
      db,
      'publicProfiles',
      currentUser.id
    );

    const snapshot = await getDoc(profileRef);
    const oldProfile = snapshot.exists() ? snapshot.data() : {};

    let photoURL = oldProfile.photoURL || '';
    let photoPath = oldProfile.photoPath || '';

    if (pendingPhotoFile) {
      const photoRef = ref(
        storage,
        `profilePhotos/${currentUser.id}/${Date.now()}_${pendingPhotoFile.name}`
      );

      await uploadBytes(photoRef, pendingPhotoFile);

      photoURL = await getDownloadURL(photoRef);
      photoPath = photoRef.fullPath;

      if (oldProfile.photoPath) {
        try {
          await deleteObject(ref(storage, oldProfile.photoPath));
        } catch (error) {
          console.warn('No se pudo borrar la foto anterior:', error);
        }
      }

    } else if (clearExistingPhoto) {
      if (oldProfile.photoPath) {
        try {
          await deleteObject(ref(storage, oldProfile.photoPath));
        } catch (error) {
          console.warn('No se pudo borrar la foto:', error);
        }
      }

      photoURL = '';
      photoPath = '';
    }

    const updates = {
      bio: $('#profileBio')?.value.trim() || '',
      price: $('#profilePrice')?.value || '',
      experience: $('#profileExperience')?.value || '',
      education: $('#profileEducation')?.value.trim() || '',
      languages: $('#profileLanguages')?.value.trim() || '',
      services: $('#profileServices')?.value.trim() || '',
      photoURL,
      photoPath,
      updatedAt: serverTimestamp()
    };

    await updateDoc(profileRef, updates);

    Object.assign(currentUser, {
      ...updates,
      updatedAt: undefined
    });

    pendingPhotoFile = null;
    clearExistingPhoto = false;

    alertBox(
      $('#profileSaveNotice'),
      'Perfil actualizado correctamente.',
      true
    );

    enter(currentUser);

  } catch (error) {
    console.error('Error al guardar perfil:', error);

    alertBox(
      $('#profileSaveNotice'),
      firebaseErrorMessage(error)
    );

  } finally {
    if (button) button.disabled = false;
  }
});

// --------------------------------------------------
// MENSAJERÍA
// --------------------------------------------------

function conversationId(uidA, uidB) {
  return [uidA, uidB].sort().join('_');
}

async function openContactDialog(userId) {
  if (!currentUser || userId === currentUser.id) return;

  if ($('#contactUserId')) $('#contactUserId').value = userId;
  if ($('#firstMessage')) $('#firstMessage').value = '';
  if ($('#contactNotice')) $('#contactNotice').textContent = '';

  const dialog = $('#contactDialog');

  if (dialog?.showModal) {
    dialog.showModal();
  } else {
    const message = prompt('Escribe tu primer mensaje:');

    if (message) {
      await sendFirstMessage(userId, message);
    }
  }
}

async function sendFirstMessage(userId, message) {
  if (!currentUser || !message.trim()) return;

  const chatId = conversationId(currentUser.id, userId);
  const chatRef = doc(db, 'chats', chatId);
  const chatSnapshot = await getDoc(chatRef);

  if (!chatSnapshot.exists()) {
    await setDoc(chatRef, {
      participants: [currentUser.id, userId],
      createdAt: serverTimestamp(),
      lastMessage: message,
      lastMessageAt: serverTimestamp()
    });
  } else {
    await updateDoc(chatRef, {
      lastMessage: message,
      lastMessageAt: serverTimestamp()
    });
  }

  await addDoc(
    collection(db, 'chats', chatId, 'messages'),
    {
      senderId: currentUser.id,
      text: message,
      createdAt: serverTimestamp()
    }
  );

  if ($('#contactDialog')?.open) {
    $('#contactDialog').close();
  }

  openConversation(chatId, userId);
}

$('#contactForm')?.addEventListener('submit', async event => {
  event.preventDefault();

  const userId = $('#contactUserId')?.value;
  const message = $('#firstMessage')?.value.trim();

  if (!userId || !message) {
    alertBox($('#contactNotice'), 'Escribe un mensaje.');
    return;
  }

  try {
    await sendFirstMessage(userId, message);
  } catch (error) {
    alertBox($('#contactNotice'), firebaseErrorMessage(error));
  }
});

$('#cancelContact')?.addEventListener('click', () => {
  $('#contactDialog')?.close();
});

$('#contactDialog')?.addEventListener('close', () => {
  if ($('#firstMessage')) $('#firstMessage').value = '';
});

function listenInbox() {
  if (!currentUser) return;

  if (inboxUnsubscribe) {
    inboxUnsubscribe();
    inboxUnsubscribe = null;
  }

  const chatsQuery = query(
    collection(db, 'chats'),
    where('participants', 'array-contains', currentUser.id)
  );

  inboxUnsubscribe = onSnapshot(
    chatsQuery,
    async snapshot => {
      const list = $('#inboxList');
      if (!list) return;

      if (!snapshot.docs.length) {
        list.innerHTML =
          '<div class="empty-state">Todavía no tienes conversaciones.</div>';
        return;
      }

      const chats = await Promise.all(
        snapshot.docs.map(async chatDoc => {
          const chat = chatDoc.data();

          const otherId = chat.participants.find(
            id => id !== currentUser.id
          );

          const person = profiles.find(
            profile => profile.id === otherId
          );

          return {
            id: chatDoc.id,
            otherId,
            name: person?.displayName || 'Usuario',
            lastMessage: chat.lastMessage || ''
          };
        })
      );

      list.innerHTML = chats.map(chat => `
        <button class="inbox-item"
          data-chat-id="${escapeHtml(chat.id)}"
          data-other-id="${escapeHtml(chat.otherId)}">
          <strong>${escapeHtml(chat.name)}</strong>
          <span>${escapeHtml(chat.lastMessage)}</span>
        </button>
      `).join('');

      list.querySelectorAll('[data-chat-id]').forEach(button => {
        button.addEventListener('click', () => {
          openConversation(
            button.dataset.chatId,
            button.dataset.otherId
          );
        });
      });
    },
    error => {
      console.error('Error en bandeja de entrada:', error);
    }
  );
}

function openConversation(chatId, otherId) {
  activeConversation = {
    id: chatId,
    otherId
  };

  const person = profiles.find(
    profile => profile.id === otherId
  );

  if ($('#chatHeader')) {
    $('#chatHeader').textContent =
      person?.displayName || 'Conversación';
  }

  if ($('#chatView')) $('#chatView').hidden = false;

  if (messagesUnsubscribe) {
    messagesUnsubscribe();
    messagesUnsubscribe = null;
  }

  const messagesQuery = query(
    collection(db, 'chats', chatId, 'messages'),
    orderBy('createdAt', 'asc')
  );

  messagesUnsubscribe = onSnapshot(
    messagesQuery,
    snapshot => {
      const container = $('#chatMessages');
      if (!container) return;

      container.innerHTML = snapshot.docs.map(item => {
        const message = item.data();
        const own = message.senderId === currentUser.id;

        return `
          <div class="message ${own ? 'own' : ''}">
            <p>${escapeHtml(message.text)}</p>
          </div>
        `;
      }).join('');

      container.scrollTop = container.scrollHeight;
    },
    error => {
      console.error('Error cargando mensajes:', error);
    }
  );
}

$('#chatForm')?.addEventListener('submit', async event => {
  event.preventDefault();

  if (!activeConversation || !currentUser) return;

  const input = $('#chatInput');
  const message = input?.value.trim();

  if (!message) return;

  try {
    const chatId = activeConversation.id;

    await addDoc(
      collection(db, 'chats', chatId, 'messages'),
      {
        senderId: currentUser.id,
        text: message,
        createdAt: serverTimestamp()
      }
    );

    await updateDoc(doc(db, 'chats', chatId), {
      lastMessage: message,
      lastMessageAt: serverTimestamp()
    });

    input.value = '';

  } catch (error) {
    alert(firebaseErrorMessage(error));
  }
});

// --------------------------------------------------
// PANEL DE EMPRESA
// --------------------------------------------------

function installCompanyPanel() {
  if (!isAdmin()) return;

  const root = getPagesRoot();
  if (!root) return;

  if (!$('#companyPage')) {
    const page = document.createElement('section');

    page.id = 'companyPage';
    page.hidden = true;

    page.innerHTML = `
      <div class="card">
        <h2>Panel de empresa</h2>
        <p>Gestión de perfiles y permisos de Clicker Diapers.</p>
        <div id="companyProfiles"></div>
      </div>
    `;

    root.appendChild(page);
  }

  createNavigationButton(
    'companyNav',
    'Empresa',
    showCompanyPage
  );
}

async function showCompanyPage() {
  if (!isAdmin()) return;

  showArea('company');

  $$('[data-page]').forEach(item => {
    item.classList.remove('active');
  });

  await loadCompanyProfiles();
}

async function loadCompanyProfiles() {
  const container = $('#companyProfiles');
  if (!container) return;

  try {
    const snapshot = await getDocs(
      collection(db, 'publicProfiles')
    );

    const people = snapshot.docs.map(item => ({
      id: item.id,
      ...item.data()
    }));

    container.innerHTML = people.map(person => `
      <div class="company-user">
        <strong>${escapeHtml(person.displayName || 'Usuario')}</strong>
        <span>${escapeHtml(person.role || '')}</span>
        <span>${escapeHtml(person.verificationStatus || 'unverified')}</span>

        <select data-verification="${escapeHtml(person.id)}">
          <option value="unverified" ${person.verificationStatus === 'unverified' ? 'selected' : ''}>Sin verificar</option>
          <option value="partial" ${person.verificationStatus === 'partial' ? 'selected' : ''}>Verificación parcial</option>
          <option value="verified" ${person.verificationStatus === 'verified' ? 'selected' : ''}>Verificado</option>
        </select>

        <select data-company-role="${escapeHtml(person.id)}">
          <option value="">Sin cargo</option>
          <option value="moderator" ${person.companyRole === 'moderator' ? 'selected' : ''}>Moderador</option>
          <option value="support" ${person.companyRole === 'support' ? 'selected' : ''}>Soporte</option>
        </select>

        <button type="button" data-save-company="${escapeHtml(person.id)}">
          Guardar
        </button>
      </div>
    `).join('');

    container.querySelectorAll('[data-save-company]').forEach(button => {
      button.addEventListener('click', () => {
        saveCompanyProfile(button.dataset.saveCompany);
      });
    });

  } catch (error) {
    container.textContent = firebaseErrorMessage(error);
  }
}

async function saveCompanyProfile(uid) {
  if (!isAdmin()) return;

  const verificationStatus =
    $(`[data-verification="${uid}"]`)?.value;

  const companyRole =
    $(`[data-company-role="${uid}"]`)?.value || null;

  if (!['unverified', 'partial', 'verified'].includes(verificationStatus)) {
    alert('Estado de verificación no válido.');
    return;
  }

  if (![null, 'moderator', 'support'].includes(companyRole)) {
    alert('Cargo de empresa no válido.');
    return;
  }

  try {
    await updateDoc(
      doc(db, 'publicProfiles', uid),
      {
        verificationStatus,
        companyRole
      }
    );

    alert('Perfil actualizado.');

    await loadCompanyProfiles();

  } catch (error) {
    alert(firebaseErrorMessage(error));
  }
}

// --------------------------------------------------
// PANEL STAFF Y MODERACIÓN
// --------------------------------------------------

function installStaffAdminPanel() {
  if (!canAccessAdminPanel()) return;

  const root = getPagesRoot();
  if (!root) return;

  if (!$('#staffAdminPage')) {
    const page = document.createElement('section');

    page.id = 'staffAdminPage';
    page.hidden = true;

    page.innerHTML = `
      <div class="card">
        <h2>Panel de administración</h2>
        <p>Herramientas internas de Clicker Diapers.</p>
      </div>
    `;

    root.appendChild(page);
  }

  createNavigationButton(
    'staffAdminNav',
    'Moderación',
    showStaffAdminPage
  );
}

async function showStaffAdminPage() {
  if (!canAccessAdminPanel()) return;

  showArea('admin');

  $$('[data-page]').forEach(item => {
    item.classList.remove('active');
  });

  try {
    await initModeration(db, currentUser);
    updateModerationUser(currentUser);
  } catch (error) {
    console.error('No se pudo abrir el panel de moderación:', error);
  }
}

// --------------------------------------------------
// NAVEGACIÓN GENERAL
// --------------------------------------------------

$('#searchInput')?.addEventListener('input', () => {
  clearTimeout(searchTimer);
  searchTimer = setTimeout(renderPeople, 250);
});

$('#clearSearch')?.addEventListener('click', () => {
  if ($('#searchInput')) $('#searchInput').value = '';
  renderPeople();
});

$$('[data-page]').forEach(button => {
  button.addEventListener('click', () => {
    const page = button.dataset.page;

    if (page === 'search') {
      showSearchPage();
      return;
    }

    if (page === 'editProfile') {
      openProfileEditor();
      return;
    }

    if (page === 'messages') {
      showArea('home');

      if ($('#feedPage')) $('#feedPage').hidden = true;
      if ($('#messagesPage')) $('#messagesPage').hidden = false;

    } else {
      showArea('home');

      if ($('#feedPage')) $('#feedPage').hidden = false;
      if ($('#messagesPage')) $('#messagesPage').hidden = true;
    }

    $$('[data-page]').forEach(item => {
      item.classList.toggle(
        'active',
        item.dataset.page === page
      );
    });

    if (page === 'people') {
      loadProfiles();
      $('#searchInput')?.focus();
    }
  });
});

// --------------------------------------------------
// CIERRE DE SESIÓN
// --------------------------------------------------

async function logout() {
  if (messagesUnsubscribe) {
    messagesUnsubscribe();
    messagesUnsubscribe = null;
  }

  if (inboxUnsubscribe) {
    inboxUnsubscribe();
    inboxUnsubscribe = null;
  }

  if (enteringUid) {
    enteringUid = null;
  }

  try {
    await signOut(auth);
  } catch (error) {
    alert(firebaseErrorMessage(error));
    return;
  }

  currentUser = null;
  profiles = [];
  activeConversation = null;

  showScreen('authScreen');

  if ($('#loginPane')) $('#loginPane').hidden = false;
  if ($('#registerPane')) $('#registerPane').hidden = true;

  if ($('#companyPage')) $('#companyPage').hidden = true;
  if ($('#staffAdminPage')) $('#staffAdminPage').hidden = true;
}

$('#logout')?.addEventListener('click', logout);
$('#mobileLogout')?.addEventListener('click', logout);

// --------------------------------------------------
// PUBLICACIONES
// --------------------------------------------------

$('#composeButton')?.addEventListener('click', () => {
  alert('Las publicaciones estarán disponibles en una siguiente versión.');
});

// --------------------------------------------------
// RECUPERAR SESIÓN
// --------------------------------------------------

onAuthStateChanged(auth, async user => {
  authReady = true;

  if (!user) {
    currentUser = null;
    enteringUid = null;

    if (messagesUnsubscribe) {
      messagesUnsubscribe();
      messagesUnsubscribe = null;
    }

    if (inboxUnsubscribe) {
      inboxUnsubscribe();
      inboxUnsubscribe = null;
    }

    showScreen('authScreen');

    updateModerationUser(null);

    return;
  }

  try {
    const snapshot = await getDoc(
      doc(db, 'users', user.uid)
    );

    if (!snapshot.exists()) {
      console.warn(
        'La cuenta no tiene documento de usuario en Firestore.'
      );
      return;
    }

    await completeLogin(user, snapshot.data());

  } catch (error) {
    console.error('No se pudo recuperar la sesión:', error);

    if (error.message?.includes('suspendida')) {
      alert(error.message);
    }
  }
});
