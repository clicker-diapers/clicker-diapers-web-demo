let currentUser = null;
let profiles = [];
let activeConversation = null;
let companyAccess = false;
let brandClicks = 0;
let brandTimer;
let pollTimer;
let searchTimer;
const $ = selector => document.querySelector(selector);
const $$ = selector => Array.from(document.querySelectorAll(selector));

async function api(path, options = {}) {
  let response;
  try {
    response = await fetch(path, {
      credentials: 'same-origin',
      ...options,
      headers: { 'Content-Type': 'application/json', ...(options.headers || {}) }
    });
  } catch {
    throw new Error('No se puede conectar con Clicker Diapers. Abre run.bat y usa la dirección que se abra en el navegador.');
  }
  let data = {};
  try { data = await response.json(); } catch {}
  if (!response.ok) throw new Error(data.error || 'No se pudo completar la operación.');
  return data;
}

function alertBox(element, text, ok = false) {
  element.textContent = text;
  element.className = 'notice show' + (ok ? ' ok' : '');
}

function showScreen(id) {
  $$('.screen').forEach(screen => screen.classList.toggle('active', screen.id === id));
}

let selectedRole = 'caregiver';
$$('[data-role]').forEach(button => button.addEventListener('click', () => {
  selectedRole = button.dataset.role;
  $$('[data-role]').forEach(item => item.setAttribute('aria-pressed', String(item.dataset.role === selectedRole)));
}));

$$('[data-show]').forEach(button => button.addEventListener('click', () => {
  const registration = button.dataset.show === 'register';
  $('#loginPane').hidden = registration;
  $('#registerPane').hidden = !registration;
}));

function enter(user) {
  currentUser = user;
  showScreen('appScreen');
  const name = user.name || 'Tu perfil';
  $('#profileName').textContent = name;
  $('#profileMeta').textContent = (user.role === 'family' ? 'Familia' : 'Niñero/a') + ' · ' + user.location;
  $('#profileAvatar').textContent = name.slice(0, 1).toUpperCase();
  $('#composeAvatar').textContent = name.slice(0, 1).toUpperCase();
  $('#logout').textContent = name.slice(0, 1).toUpperCase();
  $('#searchNav').hidden = user.role !== 'family';
  $('#mobileSearchNav').hidden = user.role !== 'family';
  $('#editOwnProfile').hidden = user.role !== 'caregiver';
  $('#editProfileNav').hidden = user.role !== 'caregiver';
  $('#homeLayout').hidden = false;
  $('#searchPage').hidden = true;
  $('#caregiverProfilePage').hidden = true;
  $('#editProfilePage').hidden = true;
  loadProfiles();
  loadInbox();
  clearInterval(pollTimer);
  pollTimer = setInterval(() => {
    if (!currentUser) return;
    loadInbox();
    if (activeConversation) loadMessages(activeConversation.id);
  }, 4000);
}

$('#registerForm').addEventListener('submit', async event => {
  event.preventDefault();
  const form = event.currentTarget;
  if (!form.reportValidity()) return;
  try {
    const result = await api('/api/register', { method: 'POST', body: JSON.stringify({
      name: $('#fullName').value.trim(), age: Number($('#age').value),
      location: $('#location').value.trim(), email: $('#regEmail').value.trim(),
      password: $('#regPass').value, role: selectedRole
    }) });
    enter(result.user);
  } catch (error) { alertBox($('#registerNotice'), error.message); }
});

$('#loginForm').addEventListener('submit', async event => {
  event.preventDefault();
  try {
    const result = await api('/api/login', { method: 'POST', body: JSON.stringify({
      email: $('#loginEmail').value.trim(), password: $('#loginPass').value, role: selectedRole
    }) });
    enter(result.user);
  } catch (error) { alertBox($('#loginNotice'), error.message); }
});

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, char => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[char]));
}

async function loadProfiles() {
  if (!currentUser) return;
  try {
    const result = await api('/api/profiles?q=' + encodeURIComponent($('#searchInput').value.trim()));
    profiles = result.profiles;
    renderPeople();
  } catch (error) {
    $('#peopleList').innerHTML = `<div style="padding:22px;color:#965448;font-size:12px">${escapeHtml(error.message)}</div>`;
  }
}

function renderPeople() {
  const query = $('#searchInput').value.trim();
  $('#peopleTitle').textContent = query ? 'Resultados de búsqueda' : 'Personas que podrías conocer';
  const list = $('#peopleList');
  if (!profiles.length) {
    list.innerHTML = '<div style="padding:25px 16px;text-align:center;color:var(--muted);font-size:12px">Todavía no hay perfiles del otro tipo de cuenta. Cuando se registre alguien, aparecerá aquí.</div>';
    return;
  }
  list.innerHTML = profiles.map(user => `<article class="person"><div class="person-avatar">${escapeHtml(user.name.slice(0, 1).toUpperCase())}</div><div><h4>${escapeHtml(user.name)}</h4><p>${user.role === 'family' ? 'Padre/madre' : 'Niñero/a'} · ${escapeHtml(user.location)}</p><div class="tags">Miembro de Clicker Diapers</div><button data-contact="${user.id}">Enviar mensaje</button></div></article>`).join('');
  list.querySelectorAll('[data-contact]').forEach(button => button.onclick = () => openContact(Number(button.dataset.contact)));
}

function openContact(userId, name = '') {
  const person = profiles.find(user => user.id === userId);
  $('#contactUserId').value = userId;
  $('#contactDialogTitle').textContent = 'Escribe a ' + (name || person?.name || 'este perfil');
  $('#contactDialog').showModal();
  $('#firstMessage').focus();
}

const days = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'];
function showArea(area) {
  $('#homeLayout').hidden = area !== 'home';
  $('#searchPage').hidden = area !== 'search';
  $('#caregiverProfilePage').hidden = area !== 'profile';
  $('#editProfilePage').hidden = area !== 'editor';
}
function showSearchPage() {
  if (!currentUser || currentUser.role !== 'family') return;
  showArea('search');
  $$('[data-page]').forEach(item => item.classList.toggle('active', item.dataset.page === 'search'));
  $('#searchPage').scrollIntoView({ block: 'start' });
  searchCaregivers();
}
function listValue(id) {
  return $(id).value.split(',').map(part => part.trim()).filter(Boolean).slice(0, 20);
}
function availabilityText(items) { return items?.length ? items.join(', ') : 'No indicada'; }
function caregiverCard(person) {
  const photo = person.photo_data
    ? `<img src="${escapeHtml(person.photo_data)}" alt="Fotografía de ${escapeHtml(person.name)}">`
    : escapeHtml(person.name.slice(0, 1).toUpperCase());
  const price = person.hourly_rate == null ? 'Precio no indicado' : `${Number(person.hourly_rate).toLocaleString('es-ES')} €/h`;
  const years = person.experience_years == null ? 'Experiencia no indicada' : `${person.experience_years} ${person.experience_years === 1 ? 'año' : 'años'} de experiencia`;
  const tags = [...(person.languages || []).map(language => `Idioma: ${language}`), ...(person.services || []).slice(0, 2)];
  const rating = person.review_count > 0 && Number.isFinite(person.rating)
    ? `<span class="care-rating">★ ${Number(person.rating).toFixed(1)} · ${person.review_count} opiniones</span>`
    : '<span class="care-rating">Sin opiniones todavía</span>';
  const availability = person.availability?.length
    ? `<span class="available-chip">${escapeHtml(person.availability[0])}</span>`
    : '<span style="color:var(--muted);font-size:10px">Disponibilidad no indicada</span>';
  return `<article class="care-card"><div class="care-photo">${photo}</div><div class="care-card-body"><h3>${escapeHtml(person.name)}</h3><div class="care-meta">${escapeHtml(person.location)} · ${escapeHtml(years)}</div><p class="care-bio">${escapeHtml(person.bio || 'Este perfil todavía no tiene una presentación.')}</p><div class="care-tags">${tags.map(tag => `<span class="care-tag">${escapeHtml(tag)}</span>`).join('')}</div><div class="care-bottom"><span class="care-price">${escapeHtml(price)}</span>${rating}</div><div style="margin-top:9px">${availability}</div><button class="secondary" data-view-caregiver="${person.id}">Ver perfil</button></div></article>`;
}
function emptyCaregivers(total) {
  const title = total === 0 ? 'Aún no hay cuidadores registrados' : 'No encontramos perfiles con esos filtros';
  const message = total === 0
    ? 'Cuando un cuidador complete su perfil profesional, aparecerá aquí.'
    : 'Prueba con otra localidad, amplía el precio o limpia algunos filtros.';
  return `<div class="empty-state" style="grid-column:1/-1"><div class="empty-mark">⌕</div><h3>${title}</h3><p>${message}</p>${total ? '<button type="button" id="emptyReset" class="secondary" style="margin-top:14px">Limpiar filtros</button>' : ''}</div>`;
}
function currentCareSearchParams() {
  const params = new URLSearchParams();
  const fields = [
    ['location', $('#filterLocation').value.trim()], ['min_price', $('#filterMinPrice').value],
    ['max_price', $('#filterMaxPrice').value], ['availability', $('#filterAvailability').value],
    ['min_experience', $('#filterExperience').value], ['language', $('#filterLanguage').value.trim()],
    ['sort', $('#filterSort').value]
  ];
  for (const [key, value] of fields) if (value !== '') params.set(key, value);
  return params;
}
async function searchCaregivers() {
  if (!currentUser || currentUser.role !== 'family') return;
  const list = $('#caregiverResults');
  list.innerHTML = '<div style="grid-column:1/-1;padding:24px;text-align:center;color:var(--muted)">Buscando perfiles…</div>';
  try {
    const result = await api('/api/caregivers?' + currentCareSearchParams().toString());
    $('#caregiverCount').textContent = result.count === 1 ? '1 cuidador disponible' : `${result.count} cuidadores disponibles`;
    const activeFilters = [...currentCareSearchParams().entries()].filter(([key]) => key !== 'sort').length;
    $('#searchSummary').textContent = activeFilters ? `${activeFilters} filtro${activeFilters === 1 ? '' : 's'} aplicado${activeFilters === 1 ? '' : 's'}` : '';
    list.innerHTML = result.caregivers.length ? result.caregivers.map(caregiverCard).join('') : emptyCaregivers(result.total);
    list.querySelectorAll('[data-view-caregiver]').forEach(button => button.onclick = () => openCaregiver(Number(button.dataset.viewCaregiver)));
    const reset = $('#emptyReset'); if (reset) reset.onclick = resetCareFilters;
  } catch (error) {
    list.innerHTML = `<div class="empty-state" style="grid-column:1/-1"><h3>No se pudo cargar la búsqueda</h3><p>${escapeHtml(error.message)}</p></div>`;
  }
}
$('#careSearchForm').addEventListener('submit', event => { event.preventDefault(); searchCaregivers(); });
$('#careSearchForm').addEventListener('reset', () => setTimeout(searchCaregivers, 0));
function resetCareFilters() { $('#careSearchForm').reset(); searchCaregivers(); }
async function openCaregiver(id) {
  if (!currentUser || currentUser.role !== 'family') return;
  try {
    const { caregiver } = await api(`/api/caregivers/${id}`);
    $('#caregiverProfile').innerHTML = renderCaregiverDetail(caregiver);
    $('#profileContact').onclick = () => openContact(caregiver.id, caregiver.name);
    showArea('profile'); $('#caregiverProfilePage').scrollIntoView({ block: 'start' });
  } catch (error) {
    $('#caregiverProfile').innerHTML = `<div class="empty-state"><h3>No se pudo abrir el perfil</h3><p>${escapeHtml(error.message)}</p></div>`;
    showArea('profile');
  }
}
function renderCaregiverDetail(person) {
  const photo = person.photo_data ? `<img src="${escapeHtml(person.photo_data)}" alt="Fotografía de ${escapeHtml(person.name)}">` : escapeHtml(person.name.slice(0, 1).toUpperCase());
  const details = [
    ['Presentación', person.bio || 'Este perfil todavía no tiene presentación.'],
    ['Experiencia', person.experience_years == null ? 'No indicada' : `${person.experience_years} ${person.experience_years === 1 ? 'año' : 'años'}`],
    ['Formación', person.education || 'No indicada'],
    ['Idiomas', person.languages?.length ? person.languages.join(', ') : 'No indicados'],
    ['Servicios', person.services?.length ? person.services.join(', ') : 'No indicados'],
    ['Disponibilidad', availabilityText(person.availability)],
    ['Valoraciones', person.review_count ? `★ ${Number(person.rating).toFixed(1)} · ${person.review_count} opiniones` : 'Todavía no hay opiniones reales.'],
    ['Verificaciones', 'No hay verificaciones registradas.']
  ];
  const rate = person.hourly_rate == null ? 'Precio no indicado' : `${Number(person.hourly_rate).toLocaleString('es-ES')} € / hora`;
  return `<article class="detail-card"><div class="detail-hero"><div class="detail-photo">${photo}</div><div class="detail-title"><span class="eyebrow">Perfil de cuidador/a</span><h1>${escapeHtml(person.name)}</h1><p>${escapeHtml(person.location)}</p><div class="detail-rate">${escapeHtml(rate)}</div><p class="rating-empty">${person.review_count ? `★ ${Number(person.rating).toFixed(1)} · ${person.review_count} opiniones` : 'Sin opiniones todavía'}</p><button id="profileContact" class="primary contact-button">Contactar</button></div></div><div class="detail-sections">${details.map(([title, value]) => `<section class="detail-section"><h2>${title}</h2><p>${escapeHtml(value)}</p></section>`).join('')}</div></article>`;
}
$('#backToSearch').onclick = () => { showArea('search'); };

let pendingPhotoData = null;
let clearExistingPhoto = false;
function setPhotoPreview(data) {
  const preview = $('#photoPreview');
  if (data) { preview.innerHTML = `<img src="${escapeHtml(data)}" alt="Vista previa de la foto">`; $('#removePhoto').hidden = false; }
  else { preview.textContent = currentUser?.name?.slice(0, 1).toUpperCase() || 'CD'; $('#removePhoto').hidden = !pendingPhotoData && !clearExistingPhoto; }
}
async function openProfileEditor() {
  if (!currentUser || currentUser.role !== 'caregiver') return;
  try {
    const { profile } = await api('/api/me/profile');
    $('#profileBio').value = profile.bio || '';
    $('#profilePrice').value = profile.hourly_rate ?? '';
    $('#profileExperience').value = profile.experience_years ?? '';
    $('#profileEducation').value = profile.education || '';
    $('#profileLanguages').value = (profile.languages || []).join(', ');
    $('#profileServices').value = (profile.services || []).join(', ');
    $$('#caregiverProfileForm [type="checkbox"]').forEach(box => { box.checked = profile.availability?.includes(box.value) || false; });
    pendingPhotoData = null; clearExistingPhoto = false; setPhotoPreview(profile.photo_data);
    $('#profileSaveNotice').className = 'notice';
    showArea('editor');
    $$('[data-page]').forEach(item => item.classList.toggle('active', item.dataset.page === 'editProfile'));
    $('#editProfilePage').scrollIntoView({ block: 'start' });
  } catch (error) { alert(error.message); }
}
$('#editOwnProfile').onclick = openProfileEditor;
$('#editProfileNav').onclick = openProfileEditor;
$('#backFromEditor').onclick = () => { showArea('home'); };
$('#profilePhoto').addEventListener('change', event => {
  const file = event.target.files[0]; if (!file) return;
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 1_000_000) {
    event.target.value = ''; alertBox($('#profileSaveNotice'), 'Elige un JPG, PNG o WebP que pese menos de 1 MB.'); return;
  }
  const reader = new FileReader(); reader.onload = () => { pendingPhotoData = reader.result; clearExistingPhoto = false; setPhotoPreview(pendingPhotoData); };
  reader.readAsDataURL(file);
});
$('#removePhoto').onclick = () => { pendingPhotoData = null; clearExistingPhoto = true; $('#profilePhoto').value = ''; setPhotoPreview(null); };
$('#caregiverProfileForm').addEventListener('submit', async event => {
  event.preventDefault();
  const payload = {
    bio: $('#profileBio').value, hourly_rate: $('#profilePrice').value,
    experience_years: $('#profileExperience').value, education: $('#profileEducation').value,
    languages: listValue('#profileLanguages'), services: listValue('#profileServices'),
    availability: $$('#caregiverProfileForm .day-options input:checked').map(box => box.value),
    clear_photo: clearExistingPhoto
  };
  if (pendingPhotoData) payload.photo_data = pendingPhotoData;
  try {
    await api('/api/me/profile', { method: 'PUT', body: JSON.stringify(payload) });
    alertBox($('#profileSaveNotice'), 'Perfil guardado. Ya puede aparecer en la búsqueda de familias.', true);
    clearExistingPhoto = false; pendingPhotoData = null;
    const me = await api('/api/me'); if (me.user) currentUser = me.user;
    setTimeout(() => { showArea('home'); }, 650);
  } catch (error) { alertBox($('#profileSaveNotice'), error.message); }
});
$('#contactDialog').addEventListener('close', () => { $('#firstMessage').value = ''; });
$('#cancelContact').onclick = () => $('#contactDialog').close();
$('#contactForm').addEventListener('submit', async event => {
  event.preventDefault();
  try {
    const result = await api('/api/conversations', { method: 'POST', body: JSON.stringify({
      user_id: Number($('#contactUserId').value), message: $('#firstMessage').value.trim()
    }) });
    $('#contactDialog').close();
    await loadInbox();
    showMessages();
    activeConversation = { id: result.conversation_id };
    await loadMessages(activeConversation.id);
  } catch (error) { alertBox($('#contactNotice'), error.message); }
});

function showMessages() {
  showArea('home');
  $('#feedPage').hidden = true;
  $('#messagesPage').hidden = false;
  $$('[data-page]').forEach(item => item.classList.toggle('active', item.dataset.page === 'messages'));
}

async function loadInbox() {
  if (!currentUser) return;
  try {
    const result = await api('/api/conversations');
    const list = $('#inboxList');
    if (!result.conversations.length) {
      list.innerHTML = '<div style="padding:22px 16px;color:var(--muted);font-size:12px">Aún no tienes conversaciones. Busca un perfil y pulsa “Enviar mensaje”.</div>';
      $('#chatView').hidden = true;
      return;
    }
    list.innerHTML = result.conversations.map(conversation => {
      const label = conversation.status === 'pending'
        ? (conversation.initiator_id === currentUser.id ? 'Esperando respuesta' : 'Solicitud pendiente')
        : conversation.status === 'rejected' ? 'Solicitud rechazada' : 'Conversación';
      return `<button class="chat-row" data-thread="${conversation.id}" style="width:100%;text-align:left;border:0;background:white"><span class="person-avatar">${escapeHtml(conversation.other_name.slice(0, 1).toUpperCase())}</span><span><b>${escapeHtml(conversation.other_name)}</b><small>${escapeHtml(conversation.last_message || label)}</small></span><span style="margin-left:auto;color:var(--muted);font-size:10px">${label}</span></button>`;
    }).join('');
    list.querySelectorAll('[data-thread]').forEach(button => button.onclick = () => {
      activeConversation = { id: Number(button.dataset.thread) };
      loadMessages(activeConversation.id);
    });
  } catch (error) { $('#inboxList').textContent = error.message; }
}

async function loadMessages(id) {
  try {
    const data = await api(`/api/conversations/${id}/messages`);
    activeConversation = { id, status: data.status, initiator_id: data.initiator_id };
    $('#chatView').hidden = false;
    const conversation = (await api('/api/conversations')).conversations.find(item => item.id === id);
    $('#chatHeader').textContent = 'Conversación con ' + (conversation?.other_name || 'Usuario');
    $('#chatMessages').innerHTML = data.messages.map(message => `<div class="bubble ${message.sender_id === currentUser.id ? 'mine' : ''}">${escapeHtml(message.body)}<small style="display:block;color:var(--muted);font-size:9px;margin-top:4px">${escapeHtml(message.sender_id === currentUser.id ? 'Tú' : message.sender_name)}</small></div>`).join('');
    const recipient = data.initiator_id !== currentUser.id;
    const actions = $('#requestActions');
    if (data.status === 'pending' && recipient) {
      actions.style.display = 'block';
      actions.innerHTML = 'Esta persona quiere contactar contigo. <button id="acceptRequest" class="link">Aceptar</button> · <button id="rejectRequest" class="link">Rechazar</button>';
      $('#acceptRequest').onclick = () => respond(id, 'accept');
      $('#rejectRequest').onclick = () => respond(id, 'reject');
    } else if (data.status === 'pending') {
      actions.style.display = 'block'; actions.textContent = 'Solicitud enviada. Podrás seguir chateando cuando la otra persona la acepte.';
    } else if (data.status === 'rejected') {
      actions.style.display = 'block'; actions.textContent = 'Esta solicitud de contacto fue rechazada.';
    } else actions.style.display = 'none';
    const allowed = data.status === 'accepted' || (data.status === 'pending' && data.initiator_id === currentUser.id);
    $('#chatInput').disabled = !allowed;
    $('#chatForm').querySelector('button').disabled = !allowed;
    $('#chatInput').placeholder = allowed ? 'Escribe un mensaje…' : 'Espera a que la solicitud sea aceptada.';
  } catch (error) { $('#chatMessages').textContent = error.message; }
}

async function respond(id, action) {
  try {
    await api(`/api/conversations/${id}/${action}`, { method: 'POST', body: '{}' });
    await loadInbox(); await loadMessages(id);
  } catch (error) { alert(error.message); }
}

$('#chatForm').addEventListener('submit', async event => {
  event.preventDefault();
  const value = $('#chatInput').value.trim();
  if (!value || !activeConversation) return;
  try {
    await api(`/api/conversations/${activeConversation.id}/messages`, { method: 'POST', body: JSON.stringify({ message: value }) });
    $('#chatInput').value = '';
    await loadInbox(); await loadMessages(activeConversation.id);
  } catch (error) { alert(error.message); }
});

$('#searchInput').addEventListener('input', () => { clearTimeout(searchTimer); searchTimer = setTimeout(loadProfiles, 250); });
$('#clearSearch').onclick = () => { $('#searchInput').value = ''; loadProfiles(); };
$$('[data-page]').forEach(button => button.onclick = () => {
  const page = button.dataset.page;
  if (page === 'search') { showSearchPage(); return; }
  if (page === 'editProfile') { openProfileEditor(); return; }
  showArea('home');
  $('#feedPage').hidden = page === 'messages';
  $('#messagesPage').hidden = page !== 'messages';
  $$('[data-page]').forEach(item => item.classList.toggle('active', item.dataset.page === page));
  if (page === 'people') $('#searchInput').focus();
  if (page === 'messages') loadInbox();
});

$('#logout').onclick = logout;
$('#mobileLogout').onclick = logout;
async function logout() {
  clearInterval(pollTimer);
  try { await api('/api/logout', { method: 'POST', body: '{}' }); } catch {}
  currentUser = null; profiles = []; activeConversation = null;
  showScreen('authScreen'); $('#loginPane').hidden = false; $('#registerPane').hidden = true;
}

$('#forgot').onclick = () => alertBox($('#loginNotice'), 'La recuperación de contraseña estará disponible en una siguiente versión.');
$('#composeButton').onclick = () => alert('Las publicaciones estarán disponibles en una siguiente versión.');

api('/api/me').then(result => { if (result.user) enter(result.user); }).catch(() => {});
