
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

// ==================================================
// CLICKER DIAPERS — SISTEMA DE MODERACIÓN
// ==================================================

const ADMIN_UID = 'N0AaYSauyiQRtBBxoDkzSCzIIHJ';

let dbInstance = db;
let activeUser = null;
let profiles = [];
let bans = [];
let moderationInitialized = false;

const $ = selector => document.querySelector(selector);

// ==================================================
// UTILIDADES
// ==================================================

function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, char => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  }[char]));
}

function isModerator(user) {
  if (!user) return false;

  if (user.id === ADMIN_UID) return true;

  return user.role === 'staff' &&
    ['moderator', 'support'].includes(user.companyRole);
}

function showNotice(message, success = false) {
  const notice = $('#moderationNotice');
  if (!notice) return;

  notice.textContent = message;
  notice.className = 'notice show' + (success ? ' ok' : '');
}

function formatDate(value) {
  if (!value) return 'No disponible';

  const date = value.toDate
    ? value.toDate()
    : new Date(value);

  if (Number.isNaN(date.getTime())) {
    return 'No disponible';
  }

  return date.toLocaleString('es-ES');
}

function isBanActive(ban) {
  if (!ban || ban.active !== true) return false;

  if (ban.type === 'permanent') return true;

  if (ban.type !== 'temporary' || !ban.expiresAt) {
    return false;
  }

  const expiration = ban.expiresAt.toDate
    ? ban.expiresAt.toDate()
    : new Date(ban.expiresAt);

  return expiration.getTime() > Date.now();
}

function getBanStatus(ban) {
  if (!ban) return 'Activo';

  if (isBanActive(ban)) {
    return ban.type === 'permanent'
      ? 'Baneo permanente'
      : 'Baneo temporal';
  }

  if (ban.active === true) return 'Baneo expirado';

  return 'Baneo retirado';
}

// ==================================================
// INSTALAR PANEL
// ==================================================

function installModerationPanel() {
  if ($('#moderationTools')) return;

  const container = document.createElement('div');
  container.id = 'moderationTools';

  container.innerHTML = `
    <div class="admin-login" style="margin-top:20px">
      <h2>Gestión de baneos</h2>
      <p>Consulta, aplica y retira sanciones a los usuarios.</p>

      <div id="moderationNotice" class="notice" role="status"></div>

      <div style="display:grid;gap:12px;margin:16px 0">
        <label>
          Buscar usuario
          <input
            id="moderationSearch"
            type="search"
            placeholder="Nombre o UID"
          >
        </label>
      </div>

      <div style="overflow-x:auto">
        <table class="admin-table" style="width:100%;border-collapse:collapse">
          <thead>
            <tr>
              <th>Usuario</th>
              <th>Estado</th>
              <th>Motivo</th>
              <th>Expiración</th>
              <th>Acciones</th>
            </tr>
          </thead>
          <tbody id="moderationTableBody">
            <tr><td colspan="5">Cargando usuarios…</td></tr>
          </tbody>
        </table>
      </div>

      <div style="margin-top:24px">
        <h2>Historial de moderación</h2>
        <div style="overflow-x:auto">
          <table class="admin-table" style="width:100%;border-collapse:collapse">
            <thead>
              <tr>
                <th>Fecha</th>
                <th>Usuario afectado</th>
                <th>Acción</th>
                <th>Responsable</th>
                <th>Motivo</th>
              </tr>
            </thead>
            <tbody id="moderationHistoryBody">
              <tr><td colspan="5">Cargando historial…</td></tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>
  `;

  const panel = $('#staffAdminPage');

  if (!panel) {
    console.error('No se encuentra el Panel de administración.');
    return;
  }

  panel.appendChild(container);

  $('#moderationSearch').addEventListener(
    'input',
    renderModerationUsers
  );
}

// ==================================================
// CARGAR DATOS
// ==================================================

export async function loadModerationData() {
  if (!isModerator(activeUser)) {
    showNotice('No tienes permisos para acceder a la moderación.');
    return;
  }

  try {
    showNotice('Cargando información…');

    const [profileSnapshot, banSnapshot, historySnapshot] =
      await Promise.all([
        getDocs(collection(dbInstance, 'publicProfiles')),
        getDocs(collection(dbInstance, 'bans')),
        getDocs(collection(dbInstance, 'moderationLogs'))
      ]);

    profiles = profileSnapshot.docs.map(item => ({
      id: item.id,
      ...item.data()
    }));

    bans = banSnapshot.docs.map(item => ({
      id: item.id,
      ...item.data()
    }));

    renderModerationUsers();

    renderModerationHistory(
      historySnapshot.docs.map(item => ({
        id: item.id,
        ...item.data()
      }))
    );

    showNotice('Información actualizada correctamente.', true);

  } catch (error) {
    console.error('Error cargando moderación:', error);

    showNotice(
      'No se pudieron cargar los datos: ' + error.message
    );
  }
}

// ==================================================
// TABLA DE USUARIOS Y BANEOS
// ==================================================

function renderModerationUsers() {
  const body = $('#moderationTableBody');
  if (!body) return;

  const search = ($('#moderationSearch')?.value || '')
    .trim()
    .toLowerCase();

  const filtered = profiles.filter(profile =>
    String(profile.displayName || '')
      .toLowerCase()
      .includes(search) ||
    String(profile.uid || profile.id)
      .toLowerCase()
      .includes(search)
  );

  if (!filtered.length) {
    body.innerHTML =
      '<tr><td colspan="5">No se encontraron usuarios.</td></tr>';
    return;
  }

  body.innerHTML = filtered.map(profile => {
    const ban = bans.find(item => item.id === profile.id);
    const active = isBanActive(ban);
    const status = getBanStatus(ban);

    let actionButton = '';

    if (active) {
      actionButton = `
        <button
          type="button"
          class="secondary moderation-unban"
          data-user-id="${escapeHtml(profile.id)}"
        >Desbanear</button>
      `;
    } else {
      actionButton = `
        <button
          type="button"
          class="primary moderation-ban"
          data-user-id="${escapeHtml(profile.id)}"
        >Banear</button>
      `;
    }

    return `
      <tr>
        <td>
          <strong>${escapeHtml(profile.displayName || 'Usuario')}</strong>
          <div style="font-size:10px;opacity:.7">
            ${escapeHtml(profile.id)}
          </div>
        </td>

        <td>${escapeHtml(status)}</td>

        <td>${escapeHtml(ban?.reason || '—')}</td>

        <td>
          ${ban?.type === 'permanent'
            ? 'Permanente'
            : ban?.expiresAt
              ? escapeHtml(formatDate(ban.expiresAt))
              : '—'}
        </td>

        <td>${actionButton}</td>
      </tr>
    `;
  }).join('');

  document.querySelectorAll('.moderation-ban').forEach(button => {
    button.addEventListener('click', () => {
      openBanDialog(button.dataset.userId);
    });
  });

  document.querySelectorAll('.moderation-unban').forEach(button => {
    button.addEventListener('click', () => {
      unbanUser(button.dataset.userId);
    });
  });
}

// ==================================================
// DIÁLOGO DE BANEO
// ==================================================

function openBanDialog(userId) {
  if (!isModerator(activeUser)) return;

  const profile = profiles.find(item => item.id === userId);
  if (!profile) return;

  if (userId === ADMIN_UID) {
    showNotice('No puedes banear la cuenta principal de administración.');
    return;
  }

  const reason = prompt(
    `Motivo del baneo de ${profile.displayName || userId}:`
  );

  if (reason === null) return;

  const cleanReason = reason.trim();

  if (!cleanReason || cleanReason.length > 1000) {
    showNotice(
      'El motivo es obligatorio y no puede superar 1000 caracteres.'
    );
    return;
  }

  const duration = prompt(
    'Escribe TEMPORAL o PERMANENTE.\n' +
    'Si eliges temporal, después tendrás que indicar los días.'
  );

  if (duration === null) return;

  const type = duration.trim().toLowerCase();

  if (!['temporal', 'permanente'].includes(type)) {
    showNotice('Tipo de baneo no válido.');
    return;
  }

  let expiresAt = null;

  if (type === 'temporal') {
    const daysText = prompt('¿Cuántos días durará el baneo?');

    if (daysText === null) return;

    const days = Number(daysText);

    if (!Number.isInteger(days) || days < 1 || days > 3650) {
      showNotice(
        'Indica un número entero de días entre 1 y 3650.'
      );
      return;
    }

    expiresAt = new Date(
      Date.now() + days * 24 * 60 * 60 * 1000
    );
  }

  banUser(userId, cleanReason, type, expiresAt);
}

// ==================================================
// APLICAR O REACTIVAR BANEO
// ==================================================

async function banUser(userId, reason, type, expiresAt) {
  if (!isModerator(activeUser)) {
    showNotice('No tienes permiso para banear usuarios.');
    return;
  }

  if (userId === ADMIN_UID) {
    showNotice('No puedes banear la cuenta principal de administración.');
    return;
  }

  const existing = bans.find(item => item.id === userId);

  if (existing && isBanActive(existing)) {
    showNotice('Este usuario ya tiene un baneo activo.');
    return;
  }

  try {
    showNotice('Registrando baneo…');

    const banData = {
      uid: userId,
      reason,
      type: type === 'permanente' ? 'permanent' : 'temporary',
      active: true,
      createdAt: serverTimestamp(),
      expiresAt,
      bannedBy: activeUser.id
    };

    // setDoc sin merge sustituye el registro anterior.
    // Permite reutilizar registros retirados o expirados.
    await setDoc(
      doc(dbInstance, 'bans', userId),
      banData
    );

    await addDoc(collection(dbInstance, 'moderationLogs'), {
      targetUid: userId,
      action: 'ban',
      reason,
      actorUid: activeUser.id,
      createdAt: serverTimestamp(),
      details: {
        type: banData.type,
        expiresAt
      }
    });

    showNotice('Baneo registrado correctamente.', true);

    await loadModerationData();

  } catch (error) {
    console.error('Error aplicando baneo:', error);

    showNotice(
      'No se pudo aplicar el baneo: ' + error.message
    );
  }
}

// ==================================================
// RETIRAR BANEO
// ==================================================

async function unbanUser(userId) {
  if (!isModerator(activeUser)) {
    showNotice('No tienes permiso para desbanear usuarios.');
    return;
  }

  if (!confirm('¿Seguro que quieres retirar el baneo de este usuario?')) {
    return;
  }

  try {
    const ban = bans.find(item => item.id === userId);

    if (!ban || !isBanActive(ban)) {
      showNotice('Este usuario no tiene un baneo activo.');
      return;
    }

    showNotice('Retirando baneo…');

    await updateDoc(
      doc(dbInstance, 'bans', userId),
      {
        active: false,
        unbannedAt: serverTimestamp(),
        unbannedBy: activeUser.id
      }
    );

    await addDoc(collection(dbInstance, 'moderationLogs'), {
      targetUid: userId,
      action: 'unban',
      actorUid: activeUser.id,
      createdAt: serverTimestamp(),
      reason: 'Baneo retirado por moderación'
    });

    showNotice('Baneo retirado correctamente.', true);

    await loadModerationData();

  } catch (error) {
    console.error('Error retirando baneo:', error);

    showNotice(
      'No se pudo retirar el baneo: ' + error.message
    );
  }
}

// ==================================================
// HISTORIAL DE MODERACIÓN
// ==================================================

function renderModerationHistory(history) {
  const body = $('#moderationHistoryBody');
  if (!body) return;

  history.sort((a, b) => {
    const dateA = a.createdAt?.toMillis?.() || 0;
    const dateB = b.createdAt?.toMillis?.() || 0;

    return dateB - dateA;
  });

  if (!history.length) {
    body.innerHTML =
      '<tr><td colspan="5">Todavía no hay acciones registradas.</td></tr>';
    return;
  }

  body.innerHTML = history.map(item => {
    const profile = profiles.find(
      person => person.id === item.targetUid
    );

    return `
      <tr>
        <td>${escapeHtml(formatDate(item.createdAt))}</td>

        <td>
          ${escapeHtml(profile?.displayName || item.targetUid || 'Usuario')}
        </td>

        <td>
          ${item.action === 'ban' ? 'Baneo' : 'Desbaneo'}
        </td>

        <td>${escapeHtml(item.actorUid || 'Desconocido')}</td>

        <td>${escapeHtml(item.reason || '—')}</td>
      </tr>
    `;
  }).join('');
}

// ==================================================
// COMPROBAR SI UN USUARIO ESTÁ BANEADO
// ==================================================

export async function checkUserBan(userId) {
  if (!userId) {
    return {
      banned: null,
      error: true
    };
  }

  try {
    // Utiliza la instancia principal de Firebase.
    // No depende de que el panel de moderación esté inicializado.
    const snapshot = await getDoc(
      doc(db, 'bans', userId)
    );

    if (!snapshot.exists()) {
      return {
        banned: false
      };
    }

    const ban = snapshot.data();

    if (!isBanActive(ban)) {
      return {
        banned: false
      };
    }

    return {
      banned: true,
      reason: ban.reason || 'Sin motivo indicado',
      type: ban.type,
      expiresAt: ban.expiresAt || null
    };

  } catch (error) {
    console.error(
      'No se pudo comprobar el estado del baneo:',
      error
    );

    return {
      banned: null,
      error: true
    };
  }
}

// ==================================================
// INICIALIZACIÓN
// ==================================================

export async function initModeration(database, user) {
  dbInstance = database || db;
  activeUser = user;

  if (!isModerator(user)) {
    console.warn('Usuario sin permisos de moderación.');
    return;
  }

  installModerationPanel();

  moderationInitialized = true;

  const panel = $('#moderationTools');

  if (panel) {
    panel.hidden = false;
  }

  await loadModerationData();
}

// ==================================================
// ACTUALIZAR USUARIO ACTIVO
// ==================================================

export function updateModerationUser(user) {
  activeUser = user;

  if (!isModerator(user)) {
    const panel = $('#moderationTools');

    if (panel) {
      panel.hidden = true;
    }

    return;
  }

  if (moderationInitialized) {
    const panel = $('#moderationTools');

    if (panel) {
      panel.hidden = false;
    }
  }
}
