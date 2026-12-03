
import {
  db,
  doc,
  collection,
  getDoc,
  getDocs,
  setDoc,
  updateDoc,
  addDoc,
  serverTimestamp
} from './firebase.js';

const ADMIN_UID = 'rcEbwxPBvbUr8RzkNGRrc59jyYl2';

let dbInstance = db;
let activeUser = null;
let profiles = [];
let bans = [];
let moderationLogs = [];
let userReports = [];
let moderationInitialized = false;
let loadingModeration = false;

const $ = (selector, root = document) => root.querySelector(selector);

function escapeHTML(value = '') {
  return String(value).replace(/[&<>"']/g, char => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#039;'
  })[char]);
}

function getUserId(user) {
  return user?.uid || user?.id || null;
}

function isModerator(user = activeUser) {
  if (!user) return false;

  const uid = getUserId(user);

  if (uid === ADMIN_UID) return true;

  return (
    user.role === 'staff' &&
    ['moderator', 'support'].includes(user.companyRole)
  );
}

function getStaffPage() {
  return $('#staffAdminPage');
}

function getProfileName(uid) {
  const profile = profiles.find(item => item.id === uid);

  return profile?.displayName ||
    profile?.name ||
    uid ||
    'Desconocido';
}

function getReportStatusLabel(status) {
  const labels = {
    pending: 'Pendiente',
    reviewing: 'En revisión',
    resolved: 'Resuelta',
    dismissed: 'Descartada'
  };

  return labels[status] || 'Estado desconocido';
}

function installModerationPanel() {
  const page = getStaffPage();

  if (!page) {
    console.error(
      'Moderation: no se encuentra #staffAdminPage. Debe crearse antes de initModeration().'
    );
    return false;
  }

  if ($('#moderationTools', page)) return true;

  const panel = document.createElement('section');
  panel.id = 'moderationTools';

  panel.innerHTML = `
    <div class="moderation-header">
      <h2>Panel de moderación</h2>
      <p>Gestión de usuarios, sanciones, denuncias e historial.</p>
      <button type="button" id="moderationRefresh">
        Actualizar datos
      </button>
    </div>

    <div class="moderation-stats" id="moderationStats">
      Cargando estadísticas...
    </div>

    <h3>Denuncias de usuarios</h3>

    <div class="moderation-table-wrapper">
      <table class="moderation-table">
        <thead>
          <tr>
            <th>Denunciante</th>
            <th>Usuario denunciado</th>
            <th>Motivo</th>
            <th>Descripción</th>
            <th>Estado</th>
            <th>Fecha</th>
            <th>Acciones</th>
          </tr>
        </thead>
        <tbody id="moderationReports">
          <tr><td colspan="7">Cargando denuncias...</td></tr>
        </tbody>
      </table>
    </div>

    <h3>Usuarios</h3>

    <div class="moderation-table-wrapper">
      <table class="moderation-table">
        <thead>
          <tr>
            <th>Usuario</th>
            <th>Correo</th>
            <th>Rol</th>
            <th>Estado</th>
            <th>Acciones</th>
          </tr>
        </thead>
        <tbody id="moderationUsers">
          <tr><td colspan="5">Cargando usuarios...</td></tr>
        </tbody>
      </table>
    </div>

    <h3>Historial de moderación</h3>

    <div class="moderation-table-wrapper">
      <table class="moderation-table">
        <thead>
          <tr>
            <th>Acción</th>
            <th>Usuario afectado</th>
            <th>Moderador</th>
            <th>Motivo</th>
            <th>Fecha</th>
          </tr>
        </thead>
        <tbody id="moderationHistory">
          <tr><td colspan="5">Cargando historial...</td></tr>
        </tbody>
      </table>
    </div>
  `;

  page.appendChild(panel);

  $('#moderationRefresh', panel)?.addEventListener('click', () => {
    loadModerationData();
  });

  $('#moderationUsers', panel)?.addEventListener('click', event => {
    const button = event.target.closest('button[data-action]');
    if (!button) return;

    const uid = button.dataset.uid;
    const action = button.dataset.action;

    if (action === 'ban') {
      banUser(uid);
    }

    if (action === 'unban') {
      unbanUser(uid);
    }
  });

  $('#moderationReports', panel)?.addEventListener('click', event => {
    const button = event.target.closest('button[data-report-action]');
    if (!button) return;

    const reportId = button.dataset.reportId;
    const action = button.dataset.reportAction;

    if (action === 'review') {
      updateReportStatus(reportId, 'reviewing');
    }

    if (action === 'resolve') {
      updateReportStatus(reportId, 'resolved');
    }

    if (action === 'dismiss') {
      updateReportStatus(reportId, 'dismissed');
    }
  });

  return true;
}

async function loadModerationData() {
  if (!isModerator()) {
    console.warn('Moderation: acceso denegado.');
    return;
  }

  if (loadingModeration) return;

  loadingModeration = true;

  const usersContainer = $('#moderationUsers');
  const historyContainer = $('#moderationHistory');
  const reportsContainer = $('#moderationReports');

  if (usersContainer) {
    usersContainer.innerHTML =
      '<tr><td colspan="5">Cargando usuarios...</td></tr>';
  }

  if (historyContainer) {
    historyContainer.innerHTML =
      '<tr><td colspan="5">Cargando historial...</td></tr>';
  }

  if (reportsContainer) {
    reportsContainer.innerHTML =
      '<tr><td colspan="7">Cargando denuncias...</td></tr>';
  }

  try {
    const [
      profilesSnapshot,
      bansSnapshot,
      logsSnapshot,
      reportsSnapshot
    ] = await Promise.all([
      getDocs(collection(dbInstance, 'publicProfiles')),
      getDocs(collection(dbInstance, 'bans')),
      getDocs(collection(dbInstance, 'moderationLogs')),
      getDocs(collection(dbInstance, 'userReports'))
    ]);

    profiles = profilesSnapshot.docs.map(item => ({
      id: item.id,
      ...item.data()
    }));

    bans = bansSnapshot.docs.map(item => ({
      id: item.id,
      ...item.data()
    }));

    moderationLogs = logsSnapshot.docs
      .map(item => ({
        id: item.id,
        ...item.data()
      }))
      .sort((a, b) => {
        const dateA = a.createdAt?.toMillis?.() || 0;
        const dateB = b.createdAt?.toMillis?.() || 0;
        return dateB - dateA;
      });

    userReports = reportsSnapshot.docs
      .map(item => ({
        id: item.id,
        ...item.data()
      }))
      .sort((a, b) => {
        const dateA = a.createdAt?.toMillis?.() || 0;
        const dateB = b.createdAt?.toMillis?.() || 0;
        return dateB - dateA;
      });

    renderModerationStats();
    renderModerationReports();
    renderModerationUsers();
    renderModerationHistory();

  } catch (error) {
    console.error(
      'Moderation: error cargando los datos:',
      error
    );

    if (usersContainer) {
      usersContainer.innerHTML =
        '<tr><td colspan="5">Error al cargar usuarios. Comprueba los permisos de Firestore.</td></tr>';
    }

    if (historyContainer) {
      historyContainer.innerHTML =
        '<tr><td colspan="5">Error al cargar el historial.</td></tr>';
    }

    if (reportsContainer) {
      reportsContainer.innerHTML =
        '<tr><td colspan="7">Error al cargar las denuncias. Comprueba las Rules de Firestore.</td></tr>';
    }

  } finally {
    loadingModeration = false;
  }
}

function renderModerationStats() {
  const container = $('#moderationStats');
  if (!container) return;

  const activeBans = bans.filter(isBanActive).length;
  const pendingReports = userReports.filter(
    report => report.status === 'pending'
  ).length;

  container.innerHTML = `
    <div class="moderation-stat">
      <strong>${profiles.length}</strong>
      <span>Usuarios</span>
    </div>

    <div class="moderation-stat">
      <strong>${activeBans}</strong>
      <span>Baneos activos</span>
    </div>

    <div class="moderation-stat">
      <strong>${pendingReports}</strong>
      <span>Denuncias pendientes</span>
    </div>

    <div class="moderation-stat">
      <strong>${moderationLogs.length}</strong>
      <span>Registros</span>
    </div>
  `;
}

function isBanActive(ban) {
  if (!ban || ban.active !== true) return false;

  if (ban.type === 'permanent') return true;

  if (ban.type === 'temporary') {
    const expiration = ban.expiresAt?.toMillis?.();

    return typeof expiration === 'number' &&
      expiration > Date.now();
  }

  return false;
}

function renderModerationReports() {
  const container = $('#moderationReports');
  if (!container) return;

  if (!userReports.length) {
    container.innerHTML =
      '<tr><td colspan="7">Todavía no hay denuncias.</td></tr>';
    return;
  }

  container.innerHTML = userReports.map(report => {
    const date = report.createdAt?.toDate?.();

    const reporter = escapeHTML(
      getProfileName(report.reporterUid)
    );

    const target = escapeHTML(
      getProfileName(report.targetUid)
    );

    const reason = escapeHTML(report.reason || 'Sin motivo');
    const description = escapeHTML(
      report.description || 'Sin descripción'
    );

    const status = escapeHTML(
      getReportStatusLabel(report.status)
    );

    const dateText = date
      ? escapeHTML(date.toLocaleString('es-ES'))
      : 'Sin fecha';

    let actions = '';

    if (report.status === 'pending') {
      actions = `
        <button
          type="button"
          data-report-action="review"
          data-report-id="${escapeHTML(report.id)}">
          Revisar
        </button>
      `;
    } else if (report.status === 'reviewing') {
      actions = `
        <button
          type="button"
          data-report-action="resolve"
          data-report-id="${escapeHTML(report.id)}">
          Resolver
        </button>

        <button
          type="button"
          data-report-action="dismiss"
          data-report-id="${escapeHTML(report.id)}">
          Descartar
        </button>
      `;
    } else {
      actions = `
        <span>Sin acciones pendientes</span>
      `;
    }

    return `
      <tr>
        <td>${reporter}</td>
        <td>${target}</td>
        <td>${reason}</td>
        <td>${description}</td>
        <td>${status}</td>
        <td>${dateText}</td>
        <td>${actions}</td>
      </tr>
    `;
  }).join('');
}

async function updateReportStatus(reportId, newStatus) {
  if (!isModerator()) {
    alert('No tienes permisos para revisar denuncias.');
    return;
  }

  const allowedStatuses = [
    'reviewing',
    'resolved',
    'dismissed'
  ];

  if (!reportId || !allowedStatuses.includes(newStatus)) {
    alert('La acción solicitada no es válida.');
    return;
  }

  const report = userReports.find(item => item.id === reportId);

  if (!report) {
    alert('No se ha encontrado la denuncia.');
    return;
  }

  if (
    newStatus === 'reviewing' &&
    report.status !== 'pending'
  ) {
    alert('Esta denuncia ya no está pendiente.');
    return;
  }

  if (
    ['resolved', 'dismissed'].includes(newStatus) &&
    report.status !== 'reviewing'
  ) {
    alert('Primero debes poner la denuncia en revisión.');
    return;
  }

  let resolution = report.resolution || '';

  if (newStatus === 'resolved' || newStatus === 'dismissed') {
    const promptText = newStatus === 'resolved'
      ? 'Explica brevemente cómo se ha resuelto la denuncia:'
      : 'Explica por qué se ha descartado la denuncia:';

    resolution = prompt(promptText);

    if (!resolution || !resolution.trim()) {
      alert('Debes introducir una explicación.');
      return;
    }
  }

  const statusLabels = {
    reviewing: 'En revisión',
    resolved: 'Resuelta',
    dismissed: 'Descartada'
  };

  if (!confirm(
    `¿Confirmas cambiar el estado de la denuncia a "${statusLabels[newStatus]}"?`
  )) {
    return;
  }

  try {
    const reportRef = doc(dbInstance, 'userReports', reportId);

    const updateData = {
      status: newStatus,
      reviewedBy: getUserId(activeUser),
      reviewedAt: serverTimestamp()
    };

    if (newStatus === 'resolved' || newStatus === 'dismissed') {
      updateData.resolution = resolution.trim();
    }

    await updateDoc(reportRef, updateData);

    alert('La denuncia se ha actualizado correctamente.');

    await loadModerationData();

  } catch (error) {
    console.error(
      'Moderation: error actualizando la denuncia:',
      error
    );

    alert(
      `No se pudo actualizar la denuncia.\n${error.message || 'Comprueba las Rules de Firestore.'}`
    );
  }
}

function renderModerationUsers() {
  const container = $('#moderationUsers');
  if (!container) return;

  if (!profiles.length) {
    container.innerHTML =
      '<tr><td colspan="5">No hay usuarios registrados.</td></tr>';
    return;
  }

  container.innerHTML = profiles.map(user => {
    const uid = user.id;
    const ban = bans.find(item => item.id === uid);
    const banned = isBanActive(ban);

    const name = escapeHTML(
      user.displayName || user.name || 'Usuario sin nombre'
    );

    const email = escapeHTML(user.email || 'No disponible');
    const role = escapeHTML(user.role || 'family');

    return `
      <tr>
        <td>${name}</td>
        <td>${email}</td>
        <td>${role}</td>
        <td>
          <span class="${banned ? 'status-banned' : 'status-active'}">
            ${banned ? 'Baneado' : 'Activo'}
          </span>
        </td>
        <td>
          ${
            banned
              ? `<button type="button"
                    data-action="unban"
                    data-uid="${escapeHTML(uid)}">
                    Desbanear
                 </button>`
              : `<button type="button"
                    data-action="ban"
                    data-uid="${escapeHTML(uid)}">
                    Banear
                 </button>`
          }
        </td>
      </tr>
    `;
  }).join('');
}

function renderModerationHistory() {
  const container = $('#moderationHistory');
  if (!container) return;

  if (!moderationLogs.length) {
    container.innerHTML =
      '<tr><td colspan="5">Todavía no hay acciones registradas.</td></tr>';
    return;
  }

  container.innerHTML = moderationLogs.map(log => {
    const date = log.createdAt?.toDate?.();

    return `
      <tr>
        <td>${escapeHTML(log.action || 'Acción')}</td>
        <td>${escapeHTML(log.targetUid || 'Desconocido')}</td>
        <td>${escapeHTML(log.actorUid || 'Desconocido')}</td>
        <td>${escapeHTML(log.reason || 'Sin motivo')}</td>
        <td>
          ${date ? escapeHTML(date.toLocaleString('es-ES')) : 'Sin fecha'}
        </td>
      </tr>
    `;
  }).join('');
}

async function banUser(uid) {
  if (!isModerator()) {
    alert('No tienes permisos para realizar esta acción.');
    return;
  }

  if (!uid || uid === getUserId(activeUser)) {
    alert('No puedes banearte a ti mismo.');
    return;
  }

  const reason = prompt('Introduce el motivo del baneo:');

  if (!reason || !reason.trim()) return;

  const type = prompt(
    'Tipo de baneo:\nEscribe "permanent" para permanente o "temporary" para temporal.',
    'temporary'
  );

  if (!['permanent', 'temporary'].includes(type)) {
    alert('Tipo de baneo no válido.');
    return;
  }

  let expiresAt = null;

  if (type === 'temporary') {
    const daysInput = prompt('¿Durante cuántos días?', '7');
    const days = Number(daysInput);

    if (!Number.isFinite(days) || days <= 0) {
      alert('Duración no válida.');
      return;
    }

    expiresAt = new Date(Date.now() + days * 86400000);
  }

  if (!confirm(
    `¿Confirmas el baneo de ${uid}?\nMotivo: ${reason.trim()}`
  )) return;

  try {
    const banRef = doc(dbInstance, 'bans', uid);

    const banData = {
      uid,
      reason: reason.trim(),
      type,
      active: true,
      createdAt: serverTimestamp(),
      expiresAt,
      bannedBy: getUserId(activeUser)
    };

    await setDoc(banRef, banData);

    await addDoc(collection(dbInstance, 'moderationLogs'), {
      action: 'ban',
      targetUid: uid,
      actorUid: getUserId(activeUser),
      reason: reason.trim(),
      details: type === 'temporary'
        ? `Baneo temporal hasta ${expiresAt.toLocaleString('es-ES')}`
        : 'Baneo permanente',
      createdAt: serverTimestamp()
    });

    alert('Baneo aplicado correctamente.');
    await loadModerationData();

  } catch (error) {
    console.error('Moderation: error aplicando el baneo:', error);
    alert(
      `No se pudo aplicar el baneo.\n${error.message || 'Comprueba las Rules de Firestore.'}`
    );
  }
}

async function unbanUser(uid) {
  if (!isModerator()) {
    alert('No tienes permisos para realizar esta acción.');
    return;
  }

  if (!uid) return;

  if (!confirm(`¿Seguro que quieres retirar el baneo de ${uid}?`)) {
    return;
  }

  try {
    const banRef = doc(dbInstance, 'bans', uid);
    const banSnapshot = await getDoc(banRef);

    if (!banSnapshot.exists()) {
      alert('No se ha encontrado el baneo.');
      return;
    }

    const banData = banSnapshot.data();

    await updateDoc(banRef, {
      active: false,
      unbannedAt: serverTimestamp(),
      unbannedBy: getUserId(activeUser)
    });

    await addDoc(collection(dbInstance, 'moderationLogs'), {
      action: 'unban',
      targetUid: uid,
      actorUid: getUserId(activeUser),
      reason: banData.reason || 'Baneo retirado',
      details: 'El usuario ha sido desbaneado.',
      createdAt: serverTimestamp()
    });

    alert('Baneo retirado correctamente.');
    await loadModerationData();

  } catch (error) {
    console.error('Moderation: error retirando el baneo:', error);
    alert(
      `No se pudo retirar el baneo.\n${error.message || 'Comprueba las Rules de Firestore.'}`
    );
  }
}

export async function checkUserBan(userId) {
  if (!userId) return null;

  try {
    const snapshot = await getDoc(
      doc(dbInstance, 'bans', userId)
    );

    if (!snapshot.exists()) return null;

    const ban = snapshot.data();

    if (!isBanActive(ban)) return null;

    return ban;

  } catch (error) {
    console.error('Moderation: error comprobando el baneo:', error);
    throw error;
  }
}

export async function initModeration(database, user) {
  dbInstance = database || db;
  activeUser = user || null;

  console.log(
    'Moderation: inicializando.',
    {
      uid: getUserId(activeUser),
      isAdmin: getUserId(activeUser) === ADMIN_UID,
      isModerator: isModerator(activeUser)
    }
  );

  if (!isModerator(activeUser)) {
    moderationInitialized = false;
    console.warn('Moderation: el usuario no tiene permisos.');
    return false;
  }

  const installed = installModerationPanel();

  if (!installed) {
    moderationInitialized = false;
    return false;
  }

  moderationInitialized = true;

  await loadModerationData();

  return true;
}

export function updateModerationUser(user) {
  activeUser = user || null;

  const page = getStaffPage();

  if (!isModerator(activeUser)) {
    if (page) page.style.display = 'none';
    return;
  }

  if (page && moderationInitialized) {
    page.style.display = '';
  }
}
