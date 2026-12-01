
import {
  db,
  collection,
  doc,
  addDoc,
  getDocs,
  query,
  where,
  orderBy,
  onSnapshot,
  updateDoc,
  serverTimestamp
} from './firebase.js';

const ADMIN_UID = 'N0AaYSauyiQRtBBxoDkzSCzIIHJ2';

let dbInstance = db;
let activeUser = null;
let supportInitialized = false;
let isStaff = false;

let userTicketsUnsubscribe = null;
let staffTicketsUnsubscribe = null;
let messagesUnsubscribe = null;

let userTickets = [];
let staffTickets = [];
let activeTicketId = null;

const $ = (selector, root = document) =>
  root.querySelector(selector);

function escapeHTML(value = '') {
  return String(value).replace(/[&<>"']/g, char => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#039;'
  })[char]);
}

function getUid(user = activeUser) {
  return user?.uid || user?.id || null;
}

function canModerate(user = activeUser) {
  if (!user) return false;

  if (getUid(user) === ADMIN_UID) return true;

  return (
    user.role === 'staff' &&
    ['moderator', 'support'].includes(user.companyRole)
  );
}

function formatDate(timestamp) {
  const date = timestamp?.toDate?.();

  return date
    ? date.toLocaleString('es-ES')
    : 'Procesando fecha...';
}

function statusLabel(status) {
  const labels = {
    open: 'Abierto',
    in_progress: 'En proceso',
    resolved: 'Resuelto',
    closed: 'Cerrado'
  };

  return labels[status] || 'Desconocido';
}

function statusClass(status) {
  return `ticket-status ticket-status-${escapeHTML(status || 'open')}`;
}

function stopListener(listener) {
  if (typeof listener === 'function') listener();
}

function installStyles() {
  if ($('#supportStyles')) return;

  const style = document.createElement('style');
  style.id = 'supportStyles';

  style.textContent = `
    .support-page,
    .support-staff-section {
      color: var(--text, #222);
      width: 100%;
    }

    .support-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 12px;
      flex-wrap: wrap;
      margin-bottom: 20px;
    }

    .support-actions,
    .support-form,
    .support-conversation {
      display: grid;
      gap: 12px;
    }

    .support-card,
    .support-ticket,
    .support-message {
      border: 1px solid var(--border, #ddd);
      border-radius: 12px;
      padding: 14px;
      margin-bottom: 12px;
      background: var(--card, #fff);
    }

    .support-card h3,
    .support-ticket h4 {
      margin-top: 0;
    }

    .support-page button,
    .support-staff-section button {
      cursor: pointer;
      border: 0;
      border-radius: 8px;
      padding: 10px 14px;
      font: inherit;
    }

    .support-primary {
      background: var(--primary, #315efb);
      color: white;
    }

    .support-secondary {
      background: var(--secondary, #eee);
      color: inherit;
    }

    .support-form input,
    .support-form textarea,
    .support-reply textarea {
      width: 100%;
      box-sizing: border-box;
      padding: 11px;
      border: 1px solid var(--border, #ccc);
      border-radius: 8px;
      font: inherit;
      background: var(--input-bg, #fff);
      color: inherit;
    }

    .support-form textarea,
    .support-reply textarea {
      min-height: 110px;
      resize: vertical;
    }

    .support-ticket {
      cursor: pointer;
    }

    .support-ticket:hover {
      border-color: var(--primary, #315efb);
    }

    .ticket-status {
      display: inline-block;
      padding: 4px 9px;
      border-radius: 20px;
      font-size: 12px;
      font-weight: 600;
    }

    .ticket-status-open {
      background: #e4efff;
      color: #2456a6;
    }

    .ticket-status-in_progress {
      background: #fff0cf;
      color: #805500;
    }

    .ticket-status-resolved {
      background: #dff5e7;
      color: #176b36;
    }

    .ticket-status-closed {
      background: #eee;
      color: #555;
    }

    .support-message {
      max-width: 85%;
      white-space: pre-wrap;
      overflow-wrap: anywhere;
    }

    .support-message.own {
      margin-left: auto;
      background: var(--message-own, #e8efff);
    }

    .support-message small {
      display: block;
      opacity: .7;
      margin-top: 8px;
    }

    .support-empty {
      padding: 20px;
      text-align: center;
      opacity: .75;
    }

    .support-error {
      color: #c62828;
      padding: 10px 0;
    }

    .support-staff-ticket {
      display: grid;
      grid-template-columns: 1fr auto;
      gap: 12px;
      align-items: center;
    }

    .support-staff-ticket select {
      padding: 8px;
      border-radius: 8px;
    }

    .support-back {
      margin-bottom: 14px;
    }
  `;

  document.head.appendChild(style);
}

function installUserPage() {
  const appScreen = $('#appScreen');

  if (!appScreen) {
    console.error('Support: no se encuentra #appScreen.');
    return false;
  }

  if (!$('#supportPage')) {
    const page = document.createElement('section');
    page.id = 'supportPage';
    page.className = 'support-page';
    page.dataset.page = 'support';
    page.style.display = 'none';

    page.innerHTML = `
      <div class="support-header">
        <div>
          <h2>Centro de ayuda</h2>
          <p>Estamos aquí para ayudarte.</p>
        </div>
        <button type="button" class="support-secondary" id="supportBackHome">
          Volver
        </button>
      </div>

      <div id="supportHome">
        <div class="support-card">
          <h3>¿En qué podemos ayudarte?</h3>
          <div class="support-actions">
            <button type="button" class="support-primary" id="createHelpTicket">
              Solicitar ayuda
            </button>
            <button type="button" class="support-secondary" id="createReportTicket">
              Enviar un informe
            </button>
          </div>
        </div>

        <h3>Mis tickets</h3>
        <div id="mySupportTickets">
          <p class="support-empty">Cargando tus tickets...</p>
        </div>
      </div>

      <div id="supportCreate" hidden>
        <button type="button" class="support-secondary support-back" id="supportCancelCreate">
          ← Volver a mis tickets
        </button>

        <h3 id="supportFormTitle">Nuevo ticket</h3>

        <form class="support-form" id="supportCreateForm">
          <label for="supportSubject">Asunto</label>
          <input
            id="supportSubject"
            maxlength="120"
            required
            placeholder="Escribe el asunto"
          >

          <label for="supportDescription">Descripción</label>
          <textarea
            id="supportDescription"
            maxlength="4000"
            required
            placeholder="Explica detalladamente qué ha ocurrido o qué necesitas."
          ></textarea>

          <p id="supportCreateError" class="support-error" hidden></p>

          <button type="submit" class="support-primary" id="supportSubmit">
            Crear ticket
          </button>
        </form>
      </div>

      <div id="supportConversation" hidden>
        <button type="button" class="support-secondary support-back" id="supportBackTickets">
          ← Volver a mis tickets
        </button>

        <div id="supportConversationHeader"></div>
        <div id="supportMessages" class="support-conversation"></div>

        <form id="supportReplyForm" class="support-reply">
          <textarea
            id="supportReplyText"
            maxlength="4000"
            required
            placeholder="Escribe tu respuesta..."
          ></textarea>
          <p id="supportReplyError" class="support-error" hidden></p>
          <button type="submit" class="support-primary">
            Enviar respuesta
          </button>
        </form>
      </div>
    `;

    appScreen.appendChild(page);
  }

  const sideLinks = $('.side-links');

  if (sideLinks && !$('#supportCenterButton')) {
    const button = document.createElement('button');
    button.id = 'supportCenterButton';
    button.type = 'button';
    button.className = 'support-secondary';
    button.textContent = 'Centro de ayuda';

    sideLinks.appendChild(button);

    button.addEventListener('click', openSupportCenter);
  }

  $('#supportBackHome')?.addEventListener('click', () => {
    closeSupportCenter();
  });

  $('#createHelpTicket')?.addEventListener('click', () => {
    showCreateForm('help');
  });

  $('#createReportTicket')?.addEventListener('click', () => {
    showCreateForm('report');
  });

  $('#supportCancelCreate')?.addEventListener('click', showSupportHome);
  $('#supportBackTickets')?.addEventListener('click', showSupportHome);

  $('#supportCreateForm')?.addEventListener('submit', createTicket);
  $('#supportReplyForm')?.addEventListener('submit', sendUserReply);

  return true;
}

function openSupportCenter() {
  const page = $('#supportPage');
  if (!page) return;

  // Oculta las demás páginas de la aplicación.
  document.querySelectorAll('#appScreen [data-page]').forEach(item => {
    item.style.display = 'none';
  });

  page.style.display = '';
  showSupportHome();
  loadUserTickets();
}

function closeSupportCenter() {
  const page = $('#supportPage');
  if (page) page.style.display = 'none';

  stopListener(messagesUnsubscribe);
  messagesUnsubscribe = null;
  activeTicketId = null;
}

function showSupportHome() {
  $('#supportHome').hidden = false;
  $('#supportCreate').hidden = true;
  $('#supportConversation').hidden = true;

  stopListener(messagesUnsubscribe);
  messagesUnsubscribe = null;
  activeTicketId = null;
}

function showCreateForm(category) {
  $('#supportHome').hidden = true;
  $('#supportCreate').hidden = false;
  $('#supportConversation').hidden = true;

  $('#supportFormTitle').textContent =
    category === 'report' ? 'Enviar un informe' : 'Solicitar ayuda';

  $('#supportCreateForm').dataset.category = category;
  $('#supportCreateError').hidden = true;
  $('#supportSubject').value = '';
  $('#supportDescription').value = '';
}

async function createTicket(event) {
  event.preventDefault();

  if (!activeUser || !getUid()) {
    alert('Debes iniciar sesión para crear un ticket.');
    return;
  }

  const form = event.currentTarget;
  const category = form.dataset.category;

  const subject = $('#supportSubject').value.trim();
  const description = $('#supportDescription').value.trim();
  const errorContainer = $('#supportCreateError');
  const submitButton = $('#supportSubmit');

  if (!['help', 'report'].includes(category)) return;

  if (!subject || !description) {
    errorContainer.textContent = 'Completa todos los campos.';
    errorContainer.hidden = false;
    return;
  }

  submitButton.disabled = true;
  submitButton.textContent = 'Creando...';
  errorContainer.hidden = true;

  try {
    const ticketRef = await addDoc(
      collection(dbInstance, 'supportTickets'),
      {
        ownerUid: getUid(),
        category,
        subject,
        description,
        status: 'open',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      }
    );

    showSupportHome();
    loadUserTickets();
    openTicket(ticketRef.id, false);

  } catch (error) {
    console.error('Support: error creando ticket:', error);

    errorContainer.textContent =
      'No se ha podido crear el ticket. Comprueba tu conexión y los permisos de Firestore.';
    errorContainer.hidden = false;

  } finally {
    submitButton.disabled = false;
    submitButton.textContent = 'Crear ticket';
  }
}

function loadUserTickets() {
  if (!activeUser) return;

  stopListener(userTicketsUnsubscribe);

  const container = $('#mySupportTickets');
  if (!container) return;

  container.innerHTML =
    '<p class="support-empty">Cargando tus tickets...</p>';

  const ticketsQuery = query(
    collection(dbInstance, 'supportTickets'),
    where('ownerUid', '==', getUid())
  );

  userTicketsUnsubscribe = onSnapshot(
    ticketsQuery,
    snapshot => {
      userTickets = snapshot.docs
        .map(item => ({
          id: item.id,
          ...item.data()
        }))
        .sort((a, b) => {
          const dateA = a.updatedAt?.toMillis?.() || 0;
          const dateB = b.updatedAt?.toMillis?.() || 0;
          return dateB - dateA;
        });

      renderUserTickets();
    },
    error => {
      console.error('Support: error cargando tickets:', error);

      container.innerHTML =
        '<p class="support-error">No se han podido cargar tus tickets. Comprueba los permisos de Firestore.</p>';
    }
  );
}

function renderUserTickets() {
  const container = $('#mySupportTickets');
  if (!container) return;

  if (!userTickets.length) {
    container.innerHTML =
      '<p class="support-empty">Todavía no has creado ningún ticket.</p>';
    return;
  }

  container.innerHTML = userTickets.map(ticket => `
    <article
      class="support-ticket"
      data-ticket-id="${escapeHTML(ticket.id)}"
      tabindex="0"
      role="button"
    >
      <div class="support-header">
        <strong>${escapeHTML(ticket.subject)}</strong>
        <span class="${statusClass(ticket.status)}">
          ${escapeHTML(statusLabel(ticket.status))}
        </span>
      </div>

      <small>
        ${ticket.category === 'report' ? 'Informe' : 'Ayuda'}
        · ${escapeHTML(formatDate(ticket.createdAt))}
      </small>
    </article>
  `).join('');

  container.querySelectorAll('[data-ticket-id]').forEach(ticket => {
    const open = () => openTicket(ticket.dataset.ticketId, false);

    ticket.addEventListener('click', open);
    ticket.addEventListener('keydown', event => {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        open();
      }
    });
  });
}

async function openTicket(ticketId, staffMode) {
  if (!ticketId) return;

  try {
    const ticketSnapshot = await getDocs(
      query(
        collection(dbInstance, 'supportTickets'),
        where('__name__', '==', ticketId)
      )
    );

    if (ticketSnapshot.empty) {
      alert('No se ha encontrado el ticket.');
      return;
    }

    const ticket = {
      id: ticketSnapshot.docs[0].id,
      ...ticketSnapshot.docs[0].data()
    };

    if (!staffMode && ticket.ownerUid !== getUid()) {
      alert('No tienes permiso para consultar este ticket.');
      return;
    }

    if (staffMode && !canModerate()) {
      alert('No tienes permisos para consultar este ticket.');
      return;
    }

    activeTicketId = ticketId;

    const page = staffMode
      ? $('#staffTicketConversation')
      : $('#supportConversation');

    if (!page) return;

    if (!staffMode) {
      $('#supportHome').hidden = true;
      $('#supportCreate').hidden = true;
      $('#supportConversation').hidden = false;
    }

    const header = staffMode
      ? $('#staffTicketHeader')
      : $('#supportConversationHeader');

    header.innerHTML = `
      <h3>${escapeHTML(ticket.subject)}</h3>
      <p>
        ${ticket.category === 'report' ? 'Informe' : 'Ayuda'}
        · ${escapeHTML(formatDate(ticket.createdAt))}
      </p>
      <p>${escapeHTML(ticket.description)}</p>
      <span class="${statusClass(ticket.status)}">
        ${escapeHTML(statusLabel(ticket.status))}
      </span>
    `;

    if (staffMode) {
      const statusSelect = $('#staffTicketStatus');
      if (statusSelect) statusSelect.value = ticket.status || 'open';

      const owner = $('#staffTicketOwner');
      if (owner) owner.textContent = ticket.ownerUid;
    }

    listenToMessages(ticketId, staffMode);

  } catch (error) {
    console.error('Support: error abriendo ticket:', error);
    alert('No se ha podido abrir el ticket.');
  }
}

function listenToMessages(ticketId, staffMode) {
  stopListener(messagesUnsubscribe);

  const container = staffMode
    ? $('#staffTicketMessages')
    : $('#supportMessages');

  if (!container) return;

  container.innerHTML =
    '<p class="support-empty">Cargando conversación...</p>';

  const messagesQuery = query(
    collection(
      dbInstance,
      'supportTickets',
      ticketId,
      'messages'
    ),
    orderBy('createdAt', 'asc')
  );

  messagesUnsubscribe = onSnapshot(
    messagesQuery,
    snapshot => {
      if (activeTicketId !== ticketId) return;

      if (snapshot.empty) {
        container.innerHTML =
          '<p class="support-empty">Todavía no hay respuestas.</p>';
        return;
      }

      container.innerHTML = snapshot.docs.map(item => {
        const message = item.data();
        const own = message.senderUid === getUid();

        return `
          <article class="support-message ${own ? 'own' : ''}">
            ${escapeHTML(message.text)}
            <small>
              ${own ? 'Tú' : 'Equipo de soporte'}
              · ${escapeHTML(formatDate(message.createdAt))}
            </small>
          </article>
        `;
      }).join('');

      container.scrollTop = container.scrollHeight;
    },
    error => {
      console.error('Support: error escuchando mensajes:', error);

      container.innerHTML =
        '<p class="support-error">No se ha podido cargar la conversación.</p>';
    }
  );
}

async function sendMessage(ticketId, text) {
  const cleanText = text.trim();

  if (!cleanText || cleanText.length > 4000) {
    throw new Error('El mensaje debe tener entre 1 y 4000 caracteres.');
  }

  await addDoc(
    collection(
      dbInstance,
      'supportTickets',
      ticketId,
      'messages'
    ),
    {
      senderUid: getUid(),
      text: cleanText,
      createdAt: serverTimestamp()
    }
  );

  // Actualizar la fecha del ticket para ordenar la bandeja.
  // Las Firestore Rules deben permitir al propietario y al
  // personal autorizado actualizar únicamente updatedAt.
  await updateDoc(
    doc(dbInstance, 'supportTickets', ticketId),
    {
      updatedAt: serverTimestamp()
    }
  );
}

async function sendUserReply(event) {
  event.preventDefault();

  if (!activeTicketId) return;

  const textarea = $('#supportReplyText');
  const error = $('#supportReplyError');
  const button = event.currentTarget.querySelector('button');
  const text = textarea.value.trim();

  if (!text) return;

  button.disabled = true;
  error.hidden = true;

  try {
    await sendMessage(activeTicketId, text);
    textarea.value = '';

  } catch (err) {
    console.error('Support: error enviando respuesta:', err);

    error.textContent =
      'No se ha podido enviar la respuesta. Comprueba los permisos de Firestore.';
    error.hidden = false;

  } finally {
    button.disabled = false;
  }
}

// --------------------------------------------------
// PANEL DE MODERACIÓN
// --------------------------------------------------

export function installStaffSupportPanel() {
  if (!canModerate()) return false;

  const staffPage = $('#staffAdminPage');

  if (!staffPage) {
    console.error('Support: no se encuentra #staffAdminPage.');
    return false;
  }

  if ($('#staffSupportTools')) return true;

  const panel = document.createElement('section');
  panel.id = 'staffSupportTools';
  panel.className = 'support-staff-section';

  panel.innerHTML = `
    <hr>
    <h2>Tickets de soporte</h2>
    <p>Gestiona las solicitudes e informes de los usuarios.</p>

    <div id="staffSupportTickets">
      <p class="support-empty">Cargando tickets...</p>
    </div>

    <div id="staffTicketConversation" hidden>
      <button
        type="button"
        class="support-secondary support-back"
        id="staffBackTickets"
      >
        ← Volver a los tickets
      </button>

      <div id="staffTicketHeader"></div>
      <p>
        <strong>Usuario:</strong>
        <span id="staffTicketOwner"></span>
      </p>

      <label for="staffTicketStatus">Estado del ticket</label>
      <select id="staffTicketStatus">
        <option value="open">Abierto</option>
        <option value="in_progress">En proceso</option>
        <option value="resolved">Resuelto</option>
        <option value="closed">Cerrado</option>
      </select>

      <button type="button" class="support-primary" id="staffSaveStatus">
        Guardar estado
      </button>

      <h3>Conversación</h3>
      <div id="staffTicketMessages" class="support-conversation"></div>

      <form id="staffReplyForm" class="support-reply">
        <textarea
          id="staffReplyText"
          maxlength="4000"
          required
          placeholder="Escribe una respuesta para el usuario..."
        ></textarea>

        <p id="staffReplyError" class="support-error" hidden></p>

        <button type="submit" class="support-primary">
          Responder al usuario
        </button>
      </form>
    </div>
  `;

  staffPage.appendChild(panel);

  $('#staffBackTickets', panel)?.addEventListener('click', () => {
    $('#staffTicketConversation').hidden = true;
    $('#staffSupportTickets').hidden = false;

    stopListener(messagesUnsubscribe);
    messagesUnsubscribe = null;
    activeTicketId = null;
  });

  $('#staffSaveStatus', panel)?.addEventListener('click', saveTicketStatus);
  $('#staffReplyForm', panel)?.addEventListener('submit', sendStaffReply);

  loadStaffTickets();

  return true;
}

function loadStaffTickets() {
  if (!canModerate()) return;

  stopListener(staffTicketsUnsubscribe);

  const container = $('#staffSupportTickets');
  if (!container) return;

  container.innerHTML =
    '<p class="support-empty">Cargando tickets...</p>';

  const ticketsQuery = query(
    collection(dbInstance, 'supportTickets'),
    orderBy('createdAt', 'desc')
  );

  staffTicketsUnsubscribe = onSnapshot(
    ticketsQuery,
    snapshot => {
      staffTickets = snapshot.docs.map(item => ({
        id: item.id,
        ...item.data()
      }));

      renderStaffTickets();
    },
    error => {
      console.error('Support: error cargando bandeja:', error);

      container.innerHTML =
        '<p class="support-error">No se han podido cargar los tickets. Comprueba los permisos de Firestore.</p>';
    }
  );
}

function renderStaffTickets() {
  const container = $('#staffSupportTickets');
  if (!container) return;

  if (!staffTickets.length) {
    container.innerHTML =
      '<p class="support-empty">No hay tickets registrados.</p>';
    return;
  }

  container.innerHTML = staffTickets.map(ticket => `
    <article class="support-ticket support-staff-ticket">
      <div>
        <h4>${escapeHTML(ticket.subject)}</h4>
        <p>
          ${ticket.category === 'report' ? 'Informe' : 'Ayuda'}
          · ${escapeHTML(formatDate(ticket.createdAt))}
        </p>
        <small>Usuario: ${escapeHTML(ticket.ownerUid)}</small>
        <br>
        <span class="${statusClass(ticket.status)}">
          ${escapeHTML(statusLabel(ticket.status))}
        </span>
      </div>

      <button
        type="button"
        class="support-primary"
        data-open-staff-ticket="${escapeHTML(ticket.id)}"
      >
        Abrir
      </button>
    </article>
  `).join('');

  container.querySelectorAll('[data-open-staff-ticket]').forEach(button => {
    button.addEventListener('click', () => {
      openStaffTicket(button.dataset.openStaffTicket);
    });
  });
}

async function openStaffTicket(ticketId) {
  $('#staffSupportTickets').hidden = true;
  $('#staffTicketConversation').hidden = false;

  await openTicket(ticketId, true);
}

async function saveTicketStatus() {
  if (!canModerate() || !activeTicketId) return;

  const status = $('#staffTicketStatus').value;

  if (!['open', 'in_progress', 'resolved', 'closed'].includes(status)) {
    alert('Estado no válido.');
    return;
  }

  try {
    await updateDoc(
      doc(dbInstance, 'supportTickets', activeTicketId),
      {
        status,
        updatedAt: serverTimestamp()
      }
    );

    alert('Estado actualizado correctamente.');

  } catch (error) {
    console.error('Support: error actualizando estado:', error);

    alert(
      'No se ha podido actualizar el estado. Comprueba los permisos de Firestore.'
    );
  }
}

async function sendStaffReply(event) {
  event.preventDefault();

  if (!canModerate() || !activeTicketId) return;

  const textarea = $('#staffReplyText');
  const error = $('#staffReplyError');
  const button = event.currentTarget.querySelector('button');

  const text = textarea.value.trim();
  if (!text) return;

  button.disabled = true;
  error.hidden = true;

  try {
    await sendMessage(activeTicketId, text);
    textarea.value = '';

  } catch (err) {
    console.error('Support: error enviando respuesta:', err);

    error.textContent =
      'No se ha podido enviar la respuesta. Comprueba los permisos de Firestore.';
    error.hidden = false;

  } finally {
    button.disabled = false;
  }
}

// --------------------------------------------------
// INICIALIZACIÓN Y CIERRE
// --------------------------------------------------

export async function initSupport(database, user) {
  dbInstance = database || db;
  activeUser = user || null;
  isStaff = canModerate(activeUser);

  if (!activeUser || !getUid(activeUser)) {
    return false;
  }

  installStyles();

  const installed = installUserPage();
  if (!installed) return false;

  if (isStaff) {
    installStaffSupportPanel();
  }

  supportInitialized = true;

  loadUserTickets();

  return true;
}

export function updateSupportUser(user) {
  activeUser = user || null;
  isStaff = canModerate(activeUser);

  if (!activeUser) {
    stopListener(userTicketsUnsubscribe);
    stopListener(staffTicketsUnsubscribe);
    stopListener(messagesUnsubscribe);

    userTicketsUnsubscribe = null;
    staffTicketsUnsubscribe = null;
    messagesUnsubscribe = null;

    userTickets = [];
    staffTickets = [];
    activeTicketId = null;
    supportInitialized = false;

    return;
  }

  if (supportInitialized) {
    loadUserTickets();

    if (isStaff) {
      installStaffSupportPanel();
      loadStaffTickets();
    }
  }
}

export function destroySupport() {
  stopListener(userTicketsUnsubscribe);
  stopListener(staffTicketsUnsubscribe);
  stopListener(messagesUnsubscribe);

  userTicketsUnsubscribe = null;
  staffTicketsUnsubscribe = null;
  messagesUnsubscribe = null;

  activeTicketId = null;
  userTickets = [];
  staffTickets = [];
  supportInitialized = false;
}
