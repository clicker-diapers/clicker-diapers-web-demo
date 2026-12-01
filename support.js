
import {
  db,
  collection,
  doc,
  addDoc,
  getDoc,
  query,
  where,
  onSnapshot,
  updateDoc,
  serverTimestamp
} from './firebase.js';

// ======================================================
// CONFIGURACIÓN
// ======================================================

const ADMIN_UID = 'N0AaYSauyiQRtBBxoDkzSCzIIHJ2';

let dbInstance = db;
let activeUser = null;

let userTicketsUnsubscribe = null;
let staffTicketsUnsubscribe = null;
let messagesUnsubscribe = null;

let currentTicketId = null;
let currentTicket = null;
let currentView = '';

// ======================================================
// UTILIDADES
// ======================================================

function isSupportStaff(user) {
  if (!user) return false;

  return user.uid === ADMIN_UID ||
    (
      user.role === 'staff' &&
      ['moderator', 'support'].includes(user.companyRole)
    );
}

function escapeHTML(value = '') {
  return String(value).replace(/[&<>"']/g, character => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#039;'
  })[character]);
}

function formatDate(timestamp) {
  if (!timestamp) return 'Fecha no disponible';

  const date = typeof timestamp.toDate === 'function'
    ? timestamp.toDate()
    : new Date(timestamp);

  if (Number.isNaN(date.getTime())) return 'Fecha no disponible';

  return date.toLocaleString('es-ES', {
    dateStyle: 'short',
    timeStyle: 'short'
  });
}

function statusLabel(status) {
  const labels = {
    open: 'Abierto',
    in_progress: 'En proceso',
    resolved: 'Resuelto',
    closed: 'Cerrado'
  };

  return labels[status] || status;
}

function categoryLabel(category) {
  return category === 'report' ? 'Denuncia' : 'Ayuda';
}

function getAppScreen() {
  return document.querySelector('#appScreen');
}

function stopUserTicketsListener() {
  if (userTicketsUnsubscribe) {
    userTicketsUnsubscribe();
    userTicketsUnsubscribe = null;
  }
}

function stopStaffTicketsListener() {
  if (staffTicketsUnsubscribe) {
    staffTicketsUnsubscribe();
    staffTicketsUnsubscribe = null;
  }
}

function stopMessagesListener() {
  if (messagesUnsubscribe) {
    messagesUnsubscribe();
    messagesUnsubscribe = null;
  }
}

// ======================================================
// ESTILOS
// ======================================================

function installSupportStyles() {
  if (document.querySelector('#supportStyles')) return;

  const style = document.createElement('style');
  style.id = 'supportStyles';

  style.textContent = `
    .support-container {
      width: 100%;
      max-width: 1000px;
      margin: 0 auto;
    }

    .support-header {
      margin-bottom: 22px;
    }

    .support-header h2 {
      margin-bottom: 6px;
    }

    .support-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
      gap: 16px;
      margin: 20px 0;
    }

    .support-option,
    .support-ticket-card {
      background: var(--card-bg, #fff);
      border: 1px solid var(--border-color, #ddd);
      border-radius: 12px;
      padding: 18px;
    }

    .support-option {
      cursor: pointer;
      text-align: left;
      color: inherit;
      font: inherit;
    }

    .support-option:hover,
    .support-ticket-card:hover {
      border-color: var(--primary-color, #3978e8);
    }

    .support-option h3 {
      margin-top: 0;
    }

    .support-form {
      display: grid;
      gap: 12px;
      margin-top: 18px;
    }

    .support-form input,
    .support-form textarea,
    .support-form select,
    .support-reply-form textarea,
    .support-reply-form input,
    .support-status-select {
      width: 100%;
      box-sizing: border-box;
      padding: 11px;
      border: 1px solid var(--border-color, #ccc);
      border-radius: 8px;
      font: inherit;
    }

    .support-form textarea,
    .support-reply-form textarea {
      min-height: 120px;
      resize: vertical;
    }

    .support-button {
      border: 0;
      border-radius: 8px;
      padding: 11px 16px;
      cursor: pointer;
      font: inherit;
      font-weight: 600;
      background: var(--primary-color, #3978e8);
      color: white;
    }

    .support-button.secondary {
      background: #e8e8e8;
      color: #222;
    }

    .support-button:disabled {
      opacity: .6;
      cursor: not-allowed;
    }

    .support-ticket-card {
      margin: 12px 0;
    }

    .support-ticket-meta {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
      font-size: 13px;
      opacity: .75;
      margin: 8px 0;
    }

    .support-status {
      display: inline-block;
      padding: 4px 9px;
      border-radius: 20px;
      background: #eee;
      font-size: 12px;
      font-weight: 700;
    }

    .support-conversation {
      display: flex;
      flex-direction: column;
      gap: 12px;
      margin: 20px 0;
    }

    .support-message {
      max-width: 85%;
      padding: 12px;
      border-radius: 12px;
      background: #eee;
      color: #222;
      overflow-wrap: anywhere;
    }

    .support-message.own {
      align-self: flex-end;
      background: #dceaff;
    }

    .support-message.staff {
      border-left: 4px solid #3978e8;
    }

    .support-message small {
      display: block;
      opacity: .7;
      margin-bottom: 6px;
    }

    .support-reply-form {
      display: grid;
      gap: 10px;
      margin-top: 16px;
    }

    .support-empty {
      padding: 20px;
      text-align: center;
      opacity: .7;
    }

    .support-toolbar {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 10px;
      margin: 15px 0;
    }

    .support-ticket-description {
      white-space: pre-wrap;
      overflow-wrap: anywhere;
      padding: 12px;
      background: rgba(128,128,128,.08);
      border-radius: 8px;
    }

    @media (max-width: 600px) {
      .support-message {
        max-width: 95%;
      }
    }
  `;

  document.head.appendChild(style);
}

// ======================================================
// INSTALAR CENTRO DE AYUDA
// ======================================================

function installSupportButton() {
  const sideLinks = document.querySelector('.side-links');
  if (!sideLinks || document.querySelector('#openSupportCenter')) return;

  const button = document.createElement('button');
  button.id = 'openSupportCenter';
  button.type = 'button';
  button.className = 'support-button secondary';
  button.textContent = 'Centro de ayuda';
  button.style.width = '100%';
  button.style.marginTop = '12px';

  button.addEventListener('click', () => {
    showSupportCenter();
  });

  sideLinks.appendChild(button);
}

// ======================================================
// PÁGINA DEL CENTRO DE AYUDA
// ======================================================

function ensureSupportPage() {
  const appScreen = getAppScreen();
  if (!appScreen) {
    console.error('No se encuentra #appScreen.');
    return null;
  }

  let page = document.querySelector('#supportCenterPage');

  if (!page) {
    page = document.createElement('section');
    page.id = 'supportCenterPage';
    page.style.display = 'none';
    page.innerHTML = `
      <div class="support-container">
        <div id="supportPageContent"></div>
      </div>
    `;
    appScreen.appendChild(page);
  }

  return page;
}

function showSupportPage() {
  const page = ensureSupportPage();
  if (!page) return;

  document.querySelectorAll('#appScreen > [data-page]').forEach(element => {
    element.style.display = 'none';
  });

  document.querySelectorAll('#appScreen > section').forEach(element => {
    if (element.id !== 'supportCenterPage') {
      element.style.display = 'none';
    }
  });

  page.style.display = 'block';
}

function showSupportCenter() {
  if (!activeUser) {
    alert('Inicia sesión para acceder al centro de ayuda.');
    return;
  }

  currentView = 'home';
  currentTicketId = null;
  currentTicket = null;

  stopMessagesListener();

  showSupportPage();

  const content = document.querySelector('#supportPageContent');
  if (!content) return;

  content.innerHTML = `
    <div class="support-header">
      <h2>Centro de ayuda</h2>
      <p>¿En qué podemos ayudarte?</p>
    </div>

    <div class="support-grid">
      <button class="support-option" id="supportAskHelp" type="button">
        <h3>Solicitar ayuda</h3>
        <p>Haz una pregunta o cuéntanos si tienes algún problema con Clicker Diapers.</p>
      </button>

      <button class="support-option" id="supportMakeReport" type="button">
        <h3>Enviar una denuncia</h3>
        <p>Comunica un comportamiento inadecuado o una incidencia.</p>
      </button>
    </div>

    <div class="support-toolbar">
      <h3>Mis tickets</h3>
      <button class="support-button secondary" id="refreshMyTickets" type="button">
        Actualizar
      </button>
    </div>

    <div id="mySupportTickets">
      <p class="support-empty">Cargando tus tickets...</p>
    </div>
  `;

  document.querySelector('#supportAskHelp')?.addEventListener('click', () => {
    showCreateTicketForm('help');
  });

  document.querySelector('#supportMakeReport')?.addEventListener('click', () => {
    showCreateTicketForm('report');
  });

  document.querySelector('#refreshMyTickets')?.addEventListener('click', () => {
    loadMyTickets();
  });

  loadMyTickets();
}

// ======================================================
// FORMULARIO DE CREACIÓN DE TICKETS
// ======================================================

function showCreateTicketForm(category) {
  currentView = 'create';
  showSupportPage();

  const content = document.querySelector('#supportPageContent');
  if (!content) return;

  content.innerHTML = `
    <button class="support-button secondary" id="backToSupport" type="button">
      ← Volver
    </button>

    <div class="support-header">
      <h2>${category === 'report' ? 'Enviar una denuncia' : 'Solicitar ayuda'}</h2>
      <p>
        ${category === 'report'
          ? 'Describe lo sucedido con el mayor detalle posible.'
          : 'Explícanos qué necesitas y nuestro equipo te responderá.'}
      </p>
    </div>

    <form class="support-form" id="createSupportTicketForm">
      <label for="supportSubject">Asunto</label>
      <input
        id="supportSubject"
        type="text"
        maxlength="120"
        required
        placeholder="Escribe el asunto"
      >

      <label for="supportDescription">Descripción</label>
      <textarea
        id="supportDescription"
        maxlength="4000"
        required
        placeholder="Explica aquí tu consulta o denuncia..."
      ></textarea>

      <button class="support-button" id="submitSupportTicket" type="submit">
        Enviar ticket
      </button>
    </form>
  `;

  document.querySelector('#backToSupport')?.addEventListener('click', () => {
    showSupportCenter();
  });

  document.querySelector('#createSupportTicketForm')?.addEventListener('submit', async event => {
    event.preventDefault();

    const subject = document.querySelector('#supportSubject')?.value.trim();
    const description = document.querySelector('#supportDescription')?.value.trim();
    const submitButton = document.querySelector('#submitSupportTicket');

    if (!subject || !description) {
      alert('Completa todos los campos.');
      return;
    }

    if (!activeUser) {
      alert('Tu sesión ha caducado. Vuelve a iniciar sesión.');
      return;
    }

    submitButton.disabled = true;
    submitButton.textContent = 'Enviando...';

    try {
      await createSupportTicket(category, subject, description);
      alert('Tu ticket se ha enviado correctamente.');
      showSupportCenter();
    } catch (error) {
      console.error('Error creando el ticket:', error);
      alert('No se ha podido enviar el ticket. Comprueba tu conexión e inténtalo de nuevo.');
      submitButton.disabled = false;
      submitButton.textContent = 'Enviar ticket';
    }
  });
}

// ======================================================
// CREAR TICKET EN FIRESTORE
// ======================================================

async function createSupportTicket(category, subject, description) {
  if (!activeUser) throw new Error('No hay ningún usuario conectado.');

  const ticketsRef = collection(dbInstance, 'supportTickets');

  const ticketData = {
    ownerUid: activeUser.uid,
    category,
    subject,
    description,
    status: 'open',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp()
  };

  const ticketRef = await addDoc(ticketsRef, ticketData);

  // Guardamos también el primer mensaje en la conversación.
  await addDoc(
    collection(dbInstance, 'supportTickets', ticketRef.id, 'messages'),
    {
      senderUid: activeUser.uid,
      text: description,
      createdAt: serverTimestamp()
    }
  );

  return ticketRef.id;
}

// ======================================================
// LISTA DE TICKETS DEL USUARIO
// ======================================================

function loadMyTickets() {
  if (!activeUser) return;

  stopUserTicketsListener();

  const ticketsRef = collection(dbInstance, 'supportTickets');
  const ticketsQuery = query(
    ticketsRef,
    where('ownerUid', '==', activeUser.uid)
  );

  userTicketsUnsubscribe = onSnapshot(ticketsQuery, snapshot => {
    const container = document.querySelector('#mySupportTickets');
    if (!container) return;

    if (snapshot.empty) {
      container.innerHTML = `
        <p class="support-empty">Todavía no has creado ningún ticket.</p>
      `;
      return;
    }

    const tickets = snapshot.docs
      .map(ticketDoc => ({
        id: ticketDoc.id,
        ...ticketDoc.data()
      }))
      .sort((a, b) => {
        const dateA = a.createdAt?.toMillis?.() || 0;
        const dateB = b.createdAt?.toMillis?.() || 0;
        return dateB - dateA;
      });

    container.innerHTML = tickets.map(ticket => `
      <article class="support-ticket-card">
        <h3>${escapeHTML(ticket.subject)}</h3>

        <div class="support-ticket-meta">
          <span>${categoryLabel(ticket.category)}</span>
          <span>${formatDate(ticket.createdAt)}</span>
          <span class="support-status">${statusLabel(ticket.status)}</span>
        </div>

        <button
          class="support-button"
          type="button"
          data-open-user-ticket="${escapeHTML(ticket.id)}"
        >
          Abrir conversación
        </button>
      </article>
    `).join('');

    container.querySelectorAll('[data-open-user-ticket]').forEach(button => {
      button.addEventListener('click', () => {
        openTicket(button.dataset.openUserTicket, false);
      });
    });
  }, error => {
    console.error('Error cargando los tickets del usuario:', error);
    const container = document.querySelector('#mySupportTickets');
    if (container) {
      container.innerHTML = '<p>No se han podido cargar tus tickets.</p>';
    }
  });
}

// ======================================================
// ABRIR TICKET
// ======================================================

async function openTicket(ticketId, staffMode = false) {
  if (!activeUser) return;

  stopMessagesListener();

  try {
    const ticketSnapshot = await getDoc(
      doc(dbInstance, 'supportTickets', ticketId)
    );

    if (!ticketSnapshot.exists()) {
      alert('No se ha encontrado el ticket.');
      return;
    }

    const ticket = {
      id: ticketSnapshot.id,
      ...ticketSnapshot.data()
    };

    if (!staffMode && ticket.ownerUid !== activeUser.uid) {
      alert('No tienes permiso para acceder a este ticket.');
      return;
    }

    if (staffMode && !isSupportStaff(activeUser)) {
      alert('No tienes permiso para gestionar este ticket.');
      return;
    }

    currentTicketId = ticketId;
    currentTicket = ticket;
    currentView = staffMode ? 'staff-ticket' : 'user-ticket';

    showSupportPage();
    renderTicketConversation(ticket, staffMode);
    listenToTicketMessages(ticketId, staffMode);

  } catch (error) {
    console.error('Error abriendo el ticket:', error);
    alert('No se ha podido abrir el ticket.');
  }
}

// ======================================================
// VISTA DE CONVERSACIÓN
// ======================================================

function renderTicketConversation(ticket, staffMode) {
  const content = document.querySelector('#supportPageContent');
  if (!content) return;

  content.innerHTML = `
    <button class="support-button secondary" id="backFromTicket" type="button">
      ← Volver
    </button>

    <div class="support-header">
      <h2>${escapeHTML(ticket.subject)}</h2>

      <div class="support-ticket-meta">
        <span>ID: ${escapeHTML(ticket.id)}</span>
        <span>${categoryLabel(ticket.category)}</span>
        <span>${formatDate(ticket.createdAt)}</span>
        <span class="support-status">${statusLabel(ticket.status)}</span>
      </div>
    </div>

    <h3>Descripción inicial</h3>
    <div class="support-ticket-description">${escapeHTML(ticket.description)}</div>

    ${staffMode ? `
      <div class="support-toolbar">
        <label for="supportTicketStatus">Estado del ticket</label>
        <select id="supportTicketStatus" class="support-status-select">
          <option value="open" ${ticket.status === 'open' ? 'selected' : ''}>Abierto</option>
          <option value="in_progress" ${ticket.status === 'in_progress' ? 'selected' : ''}>En proceso</option>
          <option value="resolved" ${ticket.status === 'resolved' ? 'selected' : ''}>Resuelto</option>
          <option value="closed" ${ticket.status === 'closed' ? 'selected' : ''}>Cerrado</option>
        </select>
      </div>
    ` : ''}

    <h3>Conversación</h3>
    <div class="support-conversation" id="supportMessages">
      <p class="support-empty">Cargando mensajes...</p>
    </div>

    <form class="support-reply-form" id="supportReplyForm">
      <textarea
        id="supportReplyText"
        maxlength="4000"
        required
        placeholder="Escribe tu respuesta..."
      ></textarea>

      <button class="support-button" id="sendSupportReply" type="submit">
        Enviar respuesta
      </button>
    </form>
  `;

  document.querySelector('#backFromTicket')?.addEventListener('click', () => {
    if (staffMode) {
      showStaffSupportPanel();
    } else {
      showSupportCenter();
    }
  });

  if (staffMode) {
    document.querySelector('#supportTicketStatus')?.addEventListener('change', async event => {
      await changeTicketStatus(ticket.id, event.target.value);
    });
  }

  document.querySelector('#supportReplyForm')?.addEventListener('submit', async event => {
    event.preventDefault();

    const text = document.querySelector('#supportReplyText')?.value.trim();
    const button = document.querySelector('#sendSupportReply');

    if (!text) return;

    button.disabled = true;
    button.textContent = 'Enviando...';

    try {
      await sendTicketMessage(ticket.id, text);
      document.querySelector('#supportReplyText').value = '';
    } catch (error) {
      console.error('Error enviando mensaje:', error);
      alert('No se ha podido enviar el mensaje.');
    } finally {
      button.disabled = false;
      button.textContent = 'Enviar respuesta';
    }
  });
}

// ======================================================
// MENSAJES EN TIEMPO REAL
// ======================================================

function listenToTicketMessages(ticketId, staffMode) {
  stopMessagesListener();

  const messagesRef = collection(
    dbInstance,
    'supportTickets',
    ticketId,
    'messages'
  );

  messagesUnsubscribe = onSnapshot(messagesRef, snapshot => {
    const container = document.querySelector('#supportMessages');
    if (!container) return;

    if (snapshot.empty) {
      container.innerHTML = '<p class="support-empty">Todavía no hay respuestas.</p>';
      return;
    }

    const messages = snapshot.docs
      .map(messageDoc => ({
        id: messageDoc.id,
        ...messageDoc.data()
      }))
      .sort((a, b) => {
        const dateA = a.createdAt?.toMillis?.() || 0;
        const dateB = b.createdAt?.toMillis?.() || 0;
        return dateA - dateB;
      });

    container.innerHTML = messages.map(message => {
      const isOwn = message.senderUid === activeUser?.uid;

      return `
        <div class="support-message ${isOwn ? 'own' : ''} ${!isOwn && staffMode ? 'staff' : ''}">
          <small>
            ${isOwn ? 'Tú' : 'Equipo de soporte'}
            · ${formatDate(message.createdAt)}
          </small>
          <div>${escapeHTML(message.text)}</div>
        </div>
      `;
    }).join('');

    container.scrollTop = container.scrollHeight;
  }, error => {
    console.error('Error escuchando mensajes:', error);
    const container = document.querySelector('#supportMessages');
    if (container) {
      container.innerHTML = '<p>No se han podido cargar los mensajes.</p>';
    }
  });
}

// ======================================================
// ENVIAR RESPUESTA
// ======================================================

async function sendTicketMessage(ticketId, text) {
  if (!activeUser) throw new Error('No hay ningún usuario conectado.');

  const ticketRef = doc(dbInstance, 'supportTickets', ticketId);
  const ticketSnapshot = await getDoc(ticketRef);

  if (!ticketSnapshot.exists()) {
    throw new Error('El ticket no existe.');
  }

  const ticket = ticketSnapshot.data();

  if (
    ticket.ownerUid !== activeUser.uid &&
    !isSupportStaff(activeUser)
  ) {
    throw new Error('No tienes permiso para responder a este ticket.');
  }

  await addDoc(
    collection(dbInstance, 'supportTickets', ticketId, 'messages'),
    {
      senderUid: activeUser.uid,
      text,
      createdAt: serverTimestamp()
    }
  );

  await updateDoc(ticketRef, {
    updatedAt: serverTimestamp()
  });
}

// ======================================================
// CAMBIAR ESTADO
// ======================================================

async function changeTicketStatus(ticketId, status) {
  if (!isSupportStaff(activeUser)) {
    alert('No tienes permiso para cambiar el estado.');
    return;
  }

  const allowedStatuses = ['open', 'in_progress', 'resolved', 'closed'];

  if (!allowedStatuses.includes(status)) return;

  try {
    await updateDoc(
      doc(dbInstance, 'supportTickets', ticketId),
      {
        status,
        updatedAt: serverTimestamp()
      }
    );

    if (currentTicket && currentTicket.id === ticketId) {
      currentTicket.status = status;
    }
  } catch (error) {
    console.error('Error cambiando el estado:', error);
    alert('No se ha podido cambiar el estado del ticket.');
  }
}

// ======================================================
// PANEL DE MODERACIÓN: TICKETS DE SOPORTE
// ======================================================

function installStaffSupportPanel() {
  if (!isSupportStaff(activeUser)) return;

  const adminPage = document.querySelector('#staffAdminPage');
  if (!adminPage) return;

  if (document.querySelector('#staffSupportTicketsButton')) return;

  const button = document.createElement('button');
  button.id = 'staffSupportTicketsButton';
  button.type = 'button';
  button.className = 'support-button';
  button.textContent = 'Tickets de soporte';

  button.addEventListener('click', () => {
    showStaffSupportPanel();
  });

  const panel = adminPage.querySelector('#moderationTools') || adminPage;
  panel.appendChild(button);
}

function showStaffSupportPanel() {
  if (!isSupportStaff(activeUser)) {
    alert('No tienes permiso para acceder a esta sección.');
    return;
  }

  currentView = 'staff-list';
  currentTicketId = null;
  currentTicket = null;

  stopMessagesListener();

  showSupportPage();

  const content = document.querySelector('#supportPageContent');
  if (!content) return;

  content.innerHTML = `
    <button class="support-button secondary" id="backToModeration" type="button">
      ← Volver a moderación
    </button>

    <div class="support-header">
      <h2>Tickets de soporte</h2>
      <p>Gestiona las consultas y denuncias enviadas por los usuarios.</p>
    </div>

    <div class="support-toolbar">
      <button class="support-button secondary" id="refreshStaffTickets" type="button">
        Actualizar tickets
      </button>
    </div>

    <div id="staffSupportTicketsList">
      <p class="support-empty">Cargando tickets...</p>
    </div>
  `;

  document.querySelector('#backToModeration')?.addEventListener('click', () => {
    const adminPage = document.querySelector('#staffAdminPage');
    if (adminPage) adminPage.style.display = 'block';

    const supportPage = document.querySelector('#supportCenterPage');
    if (supportPage) supportPage.style.display = 'none';
  });

  document.querySelector('#refreshStaffTickets')?.addEventListener('click', () => {
    loadStaffTickets();
  });

  loadStaffTickets();
}

// ======================================================
// CARGAR TODOS LOS TICKETS PARA MODERACIÓN
// ======================================================

function loadStaffTickets() {
  if (!isSupportStaff(activeUser)) return;

  stopStaffTicketsListener();

  const ticketsRef = collection(dbInstance, 'supportTickets');

  staffTicketsUnsubscribe = onSnapshot(ticketsRef, snapshot => {
    const container = document.querySelector('#staffSupportTicketsList');
    if (!container) return;

    if (snapshot.empty) {
      container.innerHTML = '<p class="support-empty">No hay tickets todavía.</p>';
      return;
    }

    const tickets = snapshot.docs
      .map(ticketDoc => ({
        id: ticketDoc.id,
        ...ticketDoc.data()
      }))
      .sort((a, b) => {
        const dateA = a.updatedAt?.toMillis?.() || a.createdAt?.toMillis?.() || 0;
        const dateB = b.updatedAt?.toMillis?.() || b.createdAt?.toMillis?.() || 0;
        return dateB - dateA;
      });

    container.innerHTML = tickets.map(ticket => `
      <article class="support-ticket-card">
        <h3>${escapeHTML(ticket.subject)}</h3>

        <div class="support-ticket-meta">
          <span>${categoryLabel(ticket.category)}</span>
          <span>ID: ${escapeHTML(ticket.id)}</span>
          <span>Usuario: ${escapeHTML(ticket.ownerUid)}</span>
          <span>${formatDate(ticket.createdAt)}</span>
          <span class="support-status">${statusLabel(ticket.status)}</span>
        </div>

        <p>${escapeHTML(ticket.description)}</p>

        <button
          class="support-button"
          type="button"
          data-open-staff-ticket="${escapeHTML(ticket.id)}"
        >
          Gestionar ticket
        </button>
      </article>
    `).join('');

    container.querySelectorAll('[data-open-staff-ticket]').forEach(button => {
      button.addEventListener('click', () => {
        openTicket(button.dataset.openStaffTicket, true);
      });
    });
  }, error => {
    console.error('Error cargando tickets para moderación:', error);
    const container = document.querySelector('#staffSupportTicketsList');
    if (container) {
      container.innerHTML = '<p>No se han podido cargar los tickets.</p>';
    }
  });
}

// ======================================================
// INICIALIZACIÓN Y ACTUALIZACIÓN DEL USUARIO
// ======================================================

export function initSupport(database, user) {
  dbInstance = database || db;
  activeUser = user || null;

  installSupportStyles();
  installSupportButton();
  installStaffSupportPanel();
}

export function updateSupportUser(user) {
  activeUser = user || null;

  if (!activeUser) {
    destroySupport();
    return;
  }

  installSupportButton();
  installStaffSupportPanel();
}

export function destroySupport() {
  stopUserTicketsListener();
  stopStaffTicketsListener();
  stopMessagesListener();

  activeUser = null;
  currentTicketId = null;
  currentTicket = null;
  currentView = '';

  const supportPage = document.querySelector('#supportCenterPage');
  if (supportPage) supportPage.style.display = 'none';
}
