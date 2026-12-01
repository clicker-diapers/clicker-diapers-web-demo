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

import {
  initModeration,
  checkUserBan,
  updateModerationUser
} from './moderation.js';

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
// --------------------------------------------------
// CARGAR INSIGNIAS DEL PROPIO USUARIO
// --------------------------------------------------

async function loadOwnBadges(userId) {
  try {
    const snapshot = await getDoc(
      doc(db, 'publicProfiles', userId)
    );

    if (!snapshot.exists()) {
      console.warn('No existe el perfil público de este usuario.');
      return;
    }

    if (!currentUser || currentUser.id !== userId) return;

    const profile = snapshot.data();

    $('#profileName').innerHTML = `
      ${escapeHtml(currentUser.name || 'Tu perfil')}
      ${getBadgesHTML(profile)}
    `;

  } catch (error) {
    console.error('Error al cargar las insignias:', error);
  }
}

// --------------------------------------------------
// ENTRAR EN LA APLICACIÓN
// --------------------------------------------------

function enter(user) {
  currentUser = user;

  showScreen('appScreen');

  const name = user.name || 'Tu perfil';
  const initial = name.slice(0, 1).toUpperCase();

  $('#profileName').textContent = name;

  const roleLabel = user.role === 'family' ? 'Familia' : user.role === 'staff' ? 'STAFF' : 'Niñero/a';
  $('#profileMeta').textContent =
    roleLabel + ' · ' + (user.location || 'Localidad pendiente');

  $('#profileAvatar').textContent = initial;
  $('#composeAvatar').textContent = initial;
  $('#logout').textContent = initial;

  $('#searchNav').hidden = user.role !== 'family';
  $('#mobileSearchNav').hidden = user.role !== 'family';

  $('#editOwnProfile').hidden = user.role !== 'caregiver';
  $('#editProfileNav').hidden = user.role !== 'caregiver';
  if ($('#companyNav')) $('#companyNav').hidden = user.id !== ADMIN_UID;
  if ($('#staffAdminNav')) $('#staffAdminNav').hidden = !canAccessAdminPanel(user);

  $('#homeLayout').hidden = false;
  $('#searchPage').hidden = true;
  $('#caregiverProfilePage').hidden = true;
  $('#editProfilePage').hidden = true;

  $('#peopleList').innerHTML =
    '<div style="padding:22px;color:var(--muted);font-size:12px">El directorio de usuarios estará disponible próximamente.</div>';

  $('#inboxList').innerHTML =
    '<div style="padding:22px;color:var(--muted);font-size:12px">La mensajería estará disponible próximamente.</div>';

  $('#chatView').hidden = true;

  // Cargar las insignias del propio usuario.
  loadOwnBadges(user.id);
}

// --------------------------------------------------
// PERFILES PÚBLICOS
// --------------------------------------------------

async function loadProfiles() {
  if (!currentUser) return;

  try {
    const snapshot = await getDocs(collection(db, 'publicProfiles'));

    profiles = snapshot.docs
      .map(item => ({
        id: item.id,
        ...item.data()
      }))
      .filter(profile => profile.uid !== currentUser.id);

    renderPeople();

  } catch (error) {
    $('#peopleList').innerHTML =
      `<div style="padding:22px;color:#965448;font-size:12px">${escapeHtml(firebaseErrorMessage(error))}</div>`;
  }
}

function renderPeople() {
  const search = $('#searchInput').value.trim().toLowerCase();

  const filtered = profiles.filter(profile => {
    const name = (profile.displayName || '').toLowerCase();
    return name.includes(search);
  });

  $('#peopleTitle').textContent = search
    ? 'Resultados de búsqueda'
    : 'Personas que podrías conocer';

  const list = $('#peopleList');

  if (!filtered.length) {
    list.innerHTML =
      '<div style="padding:25px 16px;text-align:center;color:var(--muted);font-size:12px">Todavía no hay perfiles disponibles.</div>';
    return;
  }

  list.innerHTML = filtered.map(user => `
    <article class="person">
      <div class="person-avatar">
        ${escapeHtml((user.displayName || 'U').slice(0, 1).toUpperCase())}
      </div>
      <div>
        <h4>
          ${escapeHtml(user.displayName || 'Usuario')}
          ${getBadgesHTML(user)}
        </h4>
        <p>${user.role === 'family' ? 'Familia' : 'Niñero/a'}</p>
        <div class="tags">Miembro de Clicker Diapers</div>
      </div>
    </article>
  `).join('');
}

// --------------------------------------------------
// PANEL DE EMPRESA (SOLO ADMINISTRADOR AUTORIZADO)
// --------------------------------------------------

function installCompanyPanel() {
  if ($('#companyPage')) return;

  const page = document.createElement('section');
  page.id = 'companyPage';
  page.hidden = true;
  page.className = 'company-wrap';
  page.innerHTML = `
    <div class="company-head">
      <div>
        <span class="eyebrow">CLICKER DIAPERS</span>
        <h1>Panel de empresa</h1>
        <p>Gestión de perfiles, verificaciones e insignias.</p>
      </div>
      <button type="button" class="secondary" id="refreshCompany">Actualizar</button>
    </div>
    <div class="admin-login" style="margin:16px 0">
      <strong>Administración</strong>
      <p id="companySummary">Cargando perfiles…</p>
      <input id="companySearch" type="search" placeholder="Buscar por nombre o UID" aria-label="Buscar perfiles">
      <div id="companyNotice" class="notice" role="status"></div>
    </div>
    <div id="companyTableWrap" style="overflow-x:auto">
      <table class="admin-table" style="width:100%;border-collapse:collapse">
        <thead><tr><th>Perfil</th><th>Verificación</th><th>Rol de empresa</th><th>Acción</th></tr></thead>
        <tbody id="companyTableBody"><tr><td colspan="4">Cargando…</td></tr></tbody>
      </table>
    </div>
  `;

  const app = $('#appScreen');
  (app || document.body).appendChild(page);

  const nav = $('.nav');
  if (nav && !$('#companyNav')) {
    const button = document.createElement('button');
    button.type = 'button';
    button.id = 'companyNav';
    button.textContent = 'Empresa';
    button.hidden = true;
    button.addEventListener('click', showCompanyPage);
    nav.appendChild(button);
  }

  $('#refreshCompany').addEventListener('click', loadCompanyProfiles);
  $('#companySearch').addEventListener('input', renderCompanyProfiles);
}

function showCompanyPage() {
  if (!currentUser || currentUser.id !== ADMIN_UID) return;
  showArea('company');
  $$('[data-page]').forEach(item => item.classList.remove('active'));
  loadCompanyProfiles();
  $('#companyPage').scrollIntoView({ block: 'start' });
}

async function loadCompanyProfiles() {
  if (!currentUser || currentUser.id !== ADMIN_UID) return;
  const body = $('#companyTableBody');
  const notice = $('#companyNotice');
  body.innerHTML = '<tr><td colspan="4">Cargando perfiles…</td></tr>';
  alertBox(notice, '');

  try {
    const snapshot = await getDocs(collection(db, 'publicProfiles'));
    companyProfiles = snapshot.docs.map(item => ({ id: item.id, ...item.data() }));
    renderCompanyProfiles();
  } catch (error) {
    body.innerHTML = `<tr><td colspan="4">${escapeHtml(firebaseErrorMessage(error))}</td></tr>`;
    alertBox(notice, 'No se pudieron cargar los perfiles.');
    console.error('Error cargando el panel de empresa:', error);
  }
}

function renderCompanyProfiles() {
  const body = $('#companyTableBody');
  if (!body) return;
  const query = ($('#companySearch')?.value || '').trim().toLowerCase();
  const filtered = companyProfiles.filter(profile =>
    String(profile.displayName || '').toLowerCase().includes(query) ||
    String(profile.uid || profile.id).toLowerCase().includes(query)
  );

  $('#companySummary').textContent = `${companyProfiles.length} perfiles registrados · ${filtered.length} visibles`;

  if (!filtered.length) {
    body.innerHTML = '<tr><td colspan="4">No hay perfiles que coincidan con la búsqueda.</td></tr>';
    return;
  }

  body.innerHTML = filtered.map(profile => `
    <tr data-profile-id="${escapeHtml(profile.id)}">
      <td>
        <strong>${escapeHtml(profile.displayName || 'Usuario')}</strong>
        <div style="font-size:11px;opacity:.7">${escapeHtml(profile.role === 'family' ? 'Familia' : 'Niñero/a')} · ${escapeHtml(profile.id)}</div>
      </td>
      <td>
        <select class="company-verification" aria-label="Verificación de ${escapeHtml(profile.displayName || 'usuario')}">
          <option value="unverified" ${profile.verificationStatus === 'unverified' ? 'selected' : ''}>Sin verificar</option>
          <option value="partial" ${profile.verificationStatus === 'partial' ? 'selected' : ''}>Parcial</option>
          <option value="verified" ${profile.verificationStatus === 'verified' ? 'selected' : ''}>Verificado</option>
        </select>
      </td>
      <td>
        <select class="company-role" aria-label="Rol de empresa de ${escapeHtml(profile.displayName || 'usuario')}">
          <option value="">Ninguno</option>
          <option value="admin" ${profile.companyRole === 'admin' ? 'selected' : ''}>Administrador</option>
          <option value="moderator" ${profile.companyRole === 'moderator' ? 'selected' : ''}>Moderador</option>
          <option value="support" ${profile.companyRole === 'support' ? 'selected' : ''}>Soporte</option>
        </select>
      </td>
      <td><button type="button" class="primary company-save">Guardar</button></td>
    </tr>
  `).join('');

  $$('.company-save').forEach(button => {
    button.addEventListener('click', saveCompanyProfile);
  });
}

async function saveCompanyProfile(event) {
  if (!currentUser || currentUser.id !== ADMIN_UID) {
    alertBox($('#companyNotice'), 'No tienes permiso para realizar esta acción.');
    return;
  }

  const button = event.currentTarget;
  const row = button.closest('tr');
  const userId = row?.dataset.profileId;
  if (!userId) return;

  const verificationStatus = row.querySelector('.company-verification').value;
  const companyRole = row.querySelector('.company-role').value || null;
  button.disabled = true;
  button.textContent = 'Guardando…';

  try {
    await updateDoc(doc(db, 'publicProfiles', userId), {
      verificationStatus,
      companyRole
    });

    const profile = companyProfiles.find(item => item.id === userId);
    if (profile) {
      profile.verificationStatus = verificationStatus;
      profile.companyRole = companyRole;
    }
    alertBox($('#companyNotice'), 'Cambios guardados correctamente.', true);
  } catch (error) {
    console.error('Error guardando perfil:', error);
    alertBox($('#companyNotice'), `No se pudieron guardar los cambios: ${firebaseErrorMessage(error)}`);
  } finally {
    button.disabled = false;
    button.textContent = 'Guardar';
  }
}

installCompanyPanel();

// --------------------------------------------------
// PANEL DE ADMINISTRACIÓN (ADMIN Y STAFF AUTORIZADO)
// --------------------------------------------------

let moderationProfiles = [];

function canAccessAdminPanel(user = currentUser) {
  if (!user) return false;
  if (user.id === ADMIN_UID) return true;
  return user.role === 'staff' &&
    ['moderator', 'support'].includes(user.companyRole);
}

function installStaffAdminPanel() {
  if ($('#staffAdminPage')) return;

  const page = document.createElement('section');
  page.id = 'staffAdminPage';
  page.hidden = true;
  page.className = 'company-wrap';
  page.innerHTML = `
    <div class="company-head">
      <div>
        <span class="eyebrow">CLICKER DIAPERS · STAFF</span>
        <h1>Panel de administración</h1>
        <p>Herramientas internas para moderación y soporte.</p>
      </div>
      <button type="button" class="secondary" id="refreshStaffAdmin">Actualizar</button>
    </div>
    <div class="admin-login" style="margin:16px 0">
      <strong>Área de trabajo STAFF</strong>
      <p id="staffAdminSummary">Cargando perfiles…</p>
      <input id="staffAdminSearch" type="search" placeholder="Buscar perfil por nombre o UID" aria-label="Buscar perfiles para moderación">
      <div id="staffAdminNotice" class="notice" role="status"></div>
    </div>
    <div class="admin-table" style="overflow-x:auto">
      <table style="width:100%;border-collapse:collapse">
        <thead><tr><th>Usuario</th><th>Tipo de cuenta</th><th>Verificación</th><th>Insignias</th></tr></thead>
        <tbody id="staffAdminTableBody"><tr><td colspan="4">Cargando…</td></tr></tbody>
      </table>
    </div>
    <div class="admin-login" style="margin-top:18px">
      <strong>Incidencias y denuncias</strong>
      <p>El sistema de denuncias todavía no está conectado. Cuando creemos la colección de incidencias, aparecerán aquí para que STAFF pueda revisarlas.</p>
    </div>
  `;

  ($('#appScreen') || document.body).appendChild(page);

  const nav = $('.nav');
  if (nav && !$('#staffAdminNav')) {
    const button = document.createElement('button');
    button.type = 'button';
    button.id = 'staffAdminNav';
    button.textContent = 'Administración';
    button.hidden = true;
    button.addEventListener('click', showStaffAdminPage);
    nav.appendChild(button);
  }

  $('#refreshStaffAdmin').addEventListener('click', loadModerationProfiles);
  $('#staffAdminSearch').addEventListener('input', renderModerationProfiles);
}

function showStaffAdminPage() {
  if (!canAccessAdminPanel()) return;
  showArea('staffAdmin');
  $$('[data-page]').forEach(item => item.classList.remove('active'));
  if ($('#companyNav')) $('#companyNav').classList.remove('active');
  loadModerationProfiles();
  $('#staffAdminPage').scrollIntoView({ block: 'start' });
}

async function loadModerationProfiles() {
  if (!canAccessAdminPanel()) return;

  const body = $('#staffAdminTableBody');
  body.innerHTML = '<tr><td colspan="4">Cargando perfiles…</td></tr>';
  alertBox($('#staffAdminNotice'), '');

  try {
    const snapshot = await getDocs(collection(db, 'publicProfiles'));
    moderationProfiles = snapshot.docs.map(item => ({ id: item.id, ...item.data() }));
    renderModerationProfiles();
  } catch (error) {
    body.innerHTML = `<tr><td colspan="4">${escapeHtml(firebaseErrorMessage(error))}</td></tr>`;
    alertBox($('#staffAdminNotice'), 'No se pudieron cargar los perfiles.');
    console.error('Error cargando el panel STAFF:', error);
  }
}

function renderModerationProfiles() {
  const body = $('#staffAdminTableBody');
  if (!body) return;

  const search = ($('#staffAdminSearch')?.value || '').trim().toLowerCase();
  const filtered = moderationProfiles.filter(profile =>
    String(profile.displayName || '').toLowerCase().includes(search) ||
    String(profile.uid || profile.id).toLowerCase().includes(search)
  );

  $('#staffAdminSummary').textContent = `${moderationProfiles.length} perfiles disponibles · ${filtered.length} resultados`;

  if (!filtered.length) {
    body.innerHTML = '<tr><td colspan="4">No se encontraron perfiles.</td></tr>';
    return;
  }

  body.innerHTML = filtered.map(profile => {
    const roleLabel = profile.role === 'family' ? 'Familia' : profile.role === 'staff' ? 'STAFF' : 'Niñero/a';
    const verificationLabel = profile.verificationStatus === 'verified'
      ? 'Verificado' : profile.verificationStatus === 'partial' ? 'Parcial' : 'Sin verificar';
    const badges = profile.verificationStatus === 'verified' ? 'Insignia dorada' : profile.verificationStatus === 'partial' ? 'Insignia azul' : 'Sin insignia de verificación';
    return `
      <tr>
        <td><strong>${escapeHtml(profile.displayName || 'Usuario')}</strong><div style="font-size:11px;opacity:.7">${escapeHtml(profile.id)}</div></td>
        <td>${roleLabel}</td>
        <td>${verificationLabel}</td>
        <td>${badges} ${getBadgesHTML(profile)}</td>
      </tr>
    `;
  }).join('');
}

installStaffAdminPanel();
// --------------------------------------------------
// NAVEGACIÓN
// --------------------------------------------------

function showArea(area) {
  $('#homeLayout').hidden = area !== 'home';
  $('#searchPage').hidden = area !== 'search';
  $('#caregiverProfilePage').hidden = area !== 'profile';
  $('#editProfilePage').hidden = area !== 'editor';
  if ($('#companyPage')) $('#companyPage').hidden = area !== 'company';
  if ($('#staffAdminPage')) $('#staffAdminPage').hidden = area !== 'staffAdmin';
}

function showSearchPage() {
  if (!currentUser || currentUser.role !== 'family') return;

  showArea('search');

  $$('[data-page]').forEach(item => {
    item.classList.toggle('active', item.dataset.page === 'search');
  });

  $('#searchPage').scrollIntoView({ block: 'start' });

  searchCaregivers();
}

// --------------------------------------------------
// BUSCADOR DE CUIDADORES
// --------------------------------------------------

async function searchCaregivers() {
  if (!currentUser || currentUser.role !== 'family') return;

  const list = $('#caregiverResults');

  list.innerHTML =
    '<div style="grid-column:1/-1;padding:24px;text-align:center;color:var(--muted)">Buscando perfiles…</div>';

  try {
    const snapshot = await getDocs(collection(db, 'publicProfiles'));

    const caregivers = snapshot.docs
      .map(item => ({
        id: item.id,
        ...item.data()
      }))
      .filter(profile =>
        profile.role === 'caregiver' &&
        profile.uid !== currentUser.id
      );

    $('#caregiverCount').textContent =
      caregivers.length === 1
        ? '1 cuidador disponible'
        : `${caregivers.length} cuidadores disponibles`;

    $('#searchSummary').textContent = '';

    if (!caregivers.length) {
      list.innerHTML = `
        <div class="empty-state" style="grid-column:1/-1">
          <div class="empty-mark">⌕</div>
          <h3>Aún no hay cuidadores registrados</h3>
          <p>Cuando haya perfiles disponibles, aparecerán aquí.</p>
        </div>
      `;
      return;
    }

    list.innerHTML = caregivers.map(person => `
      <article class="care-card">
        <div class="care-photo">
          ${escapeHtml((person.displayName || 'U').slice(0, 1).toUpperCase())}
        </div>
        <div class="care-card-body">
          <h3>
            ${escapeHtml(person.displayName || 'Cuidador/a')}
            ${getBadgesHTML(person)}
          </h3>
          <div class="care-meta">Localidad pendiente</div>
          <p class="care-bio">Perfil de Clicker Diapers.</p>
          <div class="care-tags">
            <span class="care-tag">Nuevo perfil</span>
          </div>
          <div class="care-bottom">
            <span class="care-price">Precio no indicado</span>
          </div>
          <button class="secondary" disabled>Perfil completo próximamente</button>
        </div>
      </article>
    `).join('');

  } catch (error) {
    list.innerHTML = `
      <div class="empty-state" style="grid-column:1/-1">
        <h3>No se pudo cargar la búsqueda</h3>
        <p>${escapeHtml(firebaseErrorMessage(error))}</p>
      </div>
    `;
  }
}

$('#careSearchForm').addEventListener('submit', event => {
  event.preventDefault();
  searchCaregivers();
});

$('#careSearchForm').addEventListener('reset', () => {
  setTimeout(searchCaregivers, 0);
});

// --------------------------------------------------
// PERFIL DE CUIDADOR
// --------------------------------------------------

async function openCaregiver(id) {
  const person = profiles.find(profile => profile.id === id);

  if (!person) return;

  $('#caregiverProfile').innerHTML = `
    <article class="detail-card">
      <div class="detail-hero">
        <div class="detail-photo">
          ${escapeHtml((person.displayName || 'U').slice(0, 1).toUpperCase())}
        </div>
        <div class="detail-title">
          <span class="eyebrow">Perfil de cuidador/a</span>
          <h1>
            ${escapeHtml(person.displayName || 'Cuidador/a')}
            ${getBadgesHTML(person)}
          </h1>
          <p>Localidad pendiente</p>
          <div class="detail-rate">Precio no indicado</div>
          <p class="rating-empty">Sin opiniones todavía</p>
        </div>
      </div>
    </article>
  `;

  showArea('profile');
  $('#caregiverProfilePage').scrollIntoView({ block: 'start' });
}

$('#backToSearch').onclick = () => {
  showArea('search');
};

// --------------------------------------------------
// EDITOR DE PERFIL
// --------------------------------------------------

let pendingPhotoData = null;
let clearExistingPhoto = false;

function setPhotoPreview(data) {
  const preview = $('#photoPreview');

  if (data) {
    preview.innerHTML =
      `<img src="${escapeHtml(data)}" alt="Vista previa de la foto">`;
  } else {
    preview.textContent = currentUser?.name?.slice(0, 1).toUpperCase() || 'CD';
  }
}

async function openProfileEditor() {
  if (!currentUser || currentUser.role !== 'caregiver') return;

  alert('El editor de perfiles se conectará a Firebase en la siguiente fase.');
}

$('#editOwnProfile').onclick = openProfileEditor;
$('#editProfileNav').onclick = openProfileEditor;

$('#backFromEditor').onclick = () => {
  showArea('home');
};

// --------------------------------------------------
// MENSAJERÍA
// --------------------------------------------------

function showMessages() {
  showArea('home');

  $('#feedPage').hidden = true;
  $('#messagesPage').hidden = false;

  $$('[data-page]').forEach(item => {
    item.classList.toggle('active', item.dataset.page === 'messages');
  });
}

$('#contactDialog').addEventListener('close', () => {
  $('#firstMessage').value = '';
});

$('#cancelContact').onclick = () => {
  $('#contactDialog').close();
};

$('#contactForm').addEventListener('submit', event => {
  event.preventDefault();

  alertBox(
    $('#contactNotice'),
    'La mensajería estará disponible en una próxima actualización.'
  );
});

// --------------------------------------------------
// NAVEGACIÓN ENTRE PANTALLAS
// --------------------------------------------------

$('#searchInput').addEventListener('input', () => {
  clearTimeout(searchTimer);
  searchTimer = setTimeout(renderPeople, 250);
});

$('#clearSearch').onclick = () => {
  $('#searchInput').value = '';
  renderPeople();
};

$$('[data-page]').forEach(button => {
  button.onclick = () => {
    const page = button.dataset.page;

    if (page === 'search') {
      showSearchPage();
      return;
    }

    if (page === 'editProfile') {
      openProfileEditor();
      return;
    }

    showArea('home');

    $('#feedPage').hidden = page === 'messages';
    $('#messagesPage').hidden = page !== 'messages';

    $$('[data-page]').forEach(item => {
      item.classList.toggle('active', item.dataset.page === page);
    });

    if (page === 'people') {
      loadProfiles();
      $('#searchInput').focus();
    }
  };
});

// --------------------------------------------------
// CIERRE DE SESIÓN
// --------------------------------------------------

$('#logout').onclick = logout;
$('#mobileLogout').onclick = logout;

async function logout() {
  clearInterval(pollTimer);

  try {
    await signOut(auth);
  } catch (error) {
    alert(error.message);
  }

  currentUser = null;
  profiles = [];
  activeConversation = null;

  showScreen('authScreen');

  $('#loginPane').hidden = false;
  $('#registerPane').hidden = true;
  if ($('#companyNav')) $('#companyNav').hidden = true;
  if ($('#staffAdminNav')) $('#staffAdminNav').hidden = true;
  if ($('#companyPage')) $('#companyPage').hidden = true;
}

// --------------------------------------------------
// RECUPERACIÓN DE CONTRASEÑA
// --------------------------------------------------

$('#forgot').onclick = async () => {
  const email = $('#loginEmail').value.trim();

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
};

// --------------------------------------------------
// PUBLICACIONES
// --------------------------------------------------

$('#composeButton').onclick = () => {
  alert('Las publicaciones estarán disponibles en una siguiente versión.');
};

// --------------------------------------------------
// RECUPERAR SESIÓN DE FIREBASE
// --------------------------------------------------

onAuthStateChanged(auth, async user => {
  if (!user) {
    currentUser = null;
    return;
  }

  try {
    const snapshot = await getDoc(doc(db, 'users', user.uid));

    if (!snapshot.exists()) {
      console.warn(
        'El usuario está autenticado, pero todavía no tiene perfil en Firestore.'
      );
      return;
    }

    const profile = snapshot.data();

    enter({
      id: user.uid,
      name: user.displayName || 'Usuario',
      email: user.email,
      role: profile.role,
      companyRole: profile.companyRole || null,
      location: 'Localidad pendiente'
    });

  } catch (error) {
    console.error('Error al recuperar la sesión:', error);
  }
});
